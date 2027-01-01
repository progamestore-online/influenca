// Synthetic local-account browser smoke test. No production data is touched.
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {createGame} from '../server.mjs';

const browser=process.env.CHROME_PATH??'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const dir=await mkdtemp(join(tmpdir(),'influenca-browser-'));
const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');
const child=spawn(browser,['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port=0',`--user-data-dir=${dir}`,'about:blank'],{stdio:['ignore','ignore','pipe']});
let errorText='';child.stderr.on('data',chunk=>errorText+=chunk);
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let ws;
try{
 for(let i=0;i<100&&!/DevTools listening on (ws:\/\/\S+)/.test(errorText);i++)await pause(100);
 const port=Number(errorText.match(/DevTools listening on ws:\/\/[^:]+:(\d+)/)?.[1]);if(!port)throw new Error('Chrome did not start');
 const target=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();
 ws=new WebSocket(target.webSocketDebuggerUrl);await once(ws,'open');
 let id=0;const pending=new Map(),errors=[];
 ws.addEventListener('message',event=>{const msg=JSON.parse(event.data);if(msg.id){const p=pending.get(msg.id);pending.delete(msg.id);msg.error?p.reject(new Error(msg.error.message)):p.resolve(msg.result);}else if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails.text);});
 const send=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
 const evaluate=async expression=>{const result=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(result.exceptionDetails)throw new Error(result.exceptionDetails.text);return result.result.value;};
 const waitFor=async expression=>{for(let i=0;i<120;i++){if(await evaluate(expression))return;await pause(100);}throw new Error(`Timed out: ${expression}`);};
 const tap=async selector=>{const p=await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});};
 await send('Runtime.enable');await send('Page.enable');
 for(const width of [320,390,1280]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:width<1280});
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  await send('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/`});
  await waitFor("Boolean(document.querySelector('nav button[data-id=profile]'))");
  await tap('nav button[data-id=explore]');
  await waitFor("Boolean(document.querySelector('[data-action=discover-tab]'))");
  await evaluate('history.back()');
  await waitFor("document.querySelector('nav [data-id=home]')?.getAttribute('aria-current')==='page'");
  await evaluate('history.forward()');
  await waitFor("document.querySelector('nav [data-id=explore]')?.getAttribute('aria-current')==='page'");
  await evaluate('history.back()');
  await waitFor("document.querySelector('nav [data-id=home]')?.getAttribute('aria-current')==='page'");
  await evaluate(`(()=>{const original=fetch;window.writes=[];window.fetch=async(input,options)=>{if(options?.method==='POST'){window.writes.push(input);if(input==='/api/look')await new Promise(r=>setTimeout(r,500));}return original(input,options)}})()`);
  await tap('nav button[data-id=profile]');
  await waitFor("Boolean(document.querySelector('[data-action=profile-open]'))");
  if(width<620){
   for(const tab of ['saved','heart','pet']){
    await tap(`#context-tabs [data-id=${tab}]`);
    await waitFor(`history.state?.page==='${tab}' && document.querySelector('#context-tabs [data-id=${tab}]')?.getAttribute('aria-pressed')==='true' && document.querySelector('nav [data-id=profile]')?.getAttribute('aria-current')==='page'`);
    if(!await evaluate(`document.querySelector('#context-tabs [data-id=${tab}]').getAttribute('aria-pressed')==='true' && [...document.querySelectorAll('nav [aria-current=page]')].filter(e=>getComputedStyle(e).display!=='none').length===1`))throw Error(`Incorrect ${tab} selection`);
    await evaluate('history.back()');await waitFor("history.state?.page==='profile' && document.querySelector('nav [data-id=profile]')?.getAttribute('aria-current')==='page'");
   }
   await tap('nav [data-id=studio]');await waitFor("history.state?.page==='studio' && Boolean(document.querySelector('#context-tabs [data-id=star]'))");
   await tap('#context-tabs [data-id=star]');await waitFor("history.state?.page==='star' && document.querySelector('nav [data-id=studio]')?.getAttribute('aria-current')==='page'");
   await evaluate('history.back()');await waitFor("history.state?.page==='studio' && document.querySelector('nav [data-id=studio]')?.getAttribute('aria-current')==='page'");
   await tap('nav [data-id=profile]');await waitFor("document.querySelector('#context-tabs [data-id=profile]')?.getAttribute('aria-pressed')==='true' && Boolean(document.querySelector('[data-action=profile-open]'))");
  }
  await tap('main [data-action=edit]');await waitFor("document.querySelector('dialog').open");
  await evaluate('window.confirm=()=>true;history.back()');
  await waitFor("!document.querySelector('dialog').open && document.querySelector('nav [data-id=profile]')?.getAttribute('aria-current')==='page'");
  await waitFor("history.state?.page==='profile'");
  if(!await evaluate("!!document.querySelector('.profile-card') && !!document.querySelector('.posts-title') && !document.querySelector('[data-action=profile-done]')"))throw Error('Normal profile missing');
  await tap('[data-action=profile-open]');await waitFor("Boolean(document.querySelector('[data-action=profile-done]'))");
  await tap('[data-action=profile-done]');await waitFor("Boolean(document.querySelector('[data-action=profile-open]'))");
  await tap('[data-action=profile-open]');await waitFor("Boolean(document.querySelector('[data-action=profile-done]'))");
  await evaluate("document.querySelector('nav button[data-id=profile]').click()");await waitFor("Boolean(document.querySelector('[data-action=profile-open]'))");
  if(await evaluate("Boolean(document.querySelector('main .profile-creations [data-action=page][data-id=studio]'))"))throw Error('Redundant Profile shortcut remains');
  await tap('nav button[data-id=studio]');await waitFor("Boolean(document.querySelector('.shoot-panel'))");
  if(await evaluate("Boolean(document.querySelector('[data-action=studio-edit-character]'))"))throw Error('Redundant Studio shortcut remains');
  if(await evaluate('window.writes.length'))throw Error('Navigation mutated data');
  await evaluate("document.querySelector('nav button[data-id=profile]').click()");await waitFor("Boolean(document.querySelector('[data-action=profile-open]'))");
  await evaluate('window.beforeReload=true');await send('Page.reload');await pause(1000);await waitFor("!window.beforeReload && Boolean(document.querySelector('nav button[data-id=profile]'))");
  await tap('nav button[data-id=profile]');await waitFor("Boolean(document.querySelector('[data-action=profile-open]'))");
  await evaluate("document.querySelector('nav button[data-id=explore]').click()");await waitFor("Boolean(document.querySelector('[data-action=discover-tab][data-id=creators]'))");await tap('[data-action=discover-tab][data-id=creators]');await waitFor("Boolean(document.querySelector('main [data-discover-target=profile]'))");
  if(!await evaluate("document.querySelector('[data-action=discover-tab][data-id=creators]').getAttribute('aria-pressed')==='true' && document.querySelector('nav [data-id=explore]').getAttribute('aria-current')==='page'"))throw Error('Discover selection is incorrect');
  await tap('main [data-discover-target=profile]');await waitFor("Boolean(document.querySelector('.profile-card'))");
  if(width<620 && !await evaluate("document.querySelector('nav [data-id=explore]').getAttribute('aria-current')==='page' && document.querySelector('#context-tabs').hidden"))throw Error('Public profile lost Discover origin or exposes private tabs');
  if(width<620){await evaluate('history.back()');await waitFor("history.state?.page==='explore' && document.querySelector('nav [data-id=explore]').getAttribute('aria-current')==='page'");await evaluate('history.forward()');await waitFor("history.state?.page==='profile' && document.querySelector('nav [data-id=explore]').getAttribute('aria-current')==='page'");}
  if(await evaluate("!!document.querySelector('[data-action=profile-open]') || !document.querySelector('.profile-card [data-action=follow]')"))throw Error('Other profile is not read-only');
  await tap('nav button[data-id=outfits]');await waitFor("Boolean(document.querySelector('[data-action=wardrobe-shop]'))");
  await tap('[data-action=wardrobe-view][data-id="My items"]');
  if(!await evaluate("getComputedStyle(document.querySelector('.outfit-library h1')).position==='absolute'"))throw Error('Wardrobe heading is visible');
  if(width<620 && !await evaluate("[...document.querySelectorAll('nav button span')].every(e=>getComputedStyle(e).display==='none')"))throw Error('Mobile navigation label visible');
  const lookBefore=await evaluate("fetch('/api/state').then(r=>r.json()).then(s=>JSON.stringify(s.me.look))");
  await tap('[data-action=wardrobe-shop]');await waitFor("Boolean(document.querySelector('[data-action=shop-item]'))");
  if(await evaluate("document.body.classList.contains('editing-look') || document.querySelector('nav [data-id=outfits]').getAttribute('aria-current')!=='page'"))throw Error('Shop left Wardrobe');
  await tap('[data-action=shop-item]');await tap('[data-action=cancel-try]');
  await tap('[data-action=shop-return]');await waitFor("Boolean(document.querySelector('[data-action=wardrobe-shop]'))");
  if(await evaluate("fetch('/api/state').then(r=>r.json()).then(s=>JSON.stringify(s.me.look))")!==lookBefore)throw Error('Shop changed active look');
  if(await evaluate('document.documentElement.scrollWidth>innerWidth'))throw Error('Horizontal overflow');
  if(!await evaluate("document.querySelector('[data-action=wardrobe-view][data-id=\"My items\"]').getAttribute('aria-pressed')==='true' && document.querySelector('nav [data-id=outfits]').getAttribute('aria-current')==='page'"))throw Error('Wardrobe return or selection is incorrect');
  await waitFor("Boolean(document.querySelector('[data-action=create-wardrobe-draft]:not(:disabled)'))");
  await tap('[data-action=create-wardrobe-draft]');await waitFor("Boolean(document.querySelector('[data-draft-name]'))");
  await evaluate("(()=>{const e=document.querySelector('[data-draft-name]');e.value='Party';e.dispatchEvent(new Event('change',{bubbles:true}))})()");
  await tap('[data-action=draft-shop]');await waitFor("Boolean(document.querySelector('[data-action=shop-item]'))");await tap('[data-action=shop-item]');await tap('[data-action=cancel-try]');await tap('[data-action=shop-return]');
  if(!await evaluate("document.querySelector('[data-draft-name]')?.value==='Party'"))throw Error('Shop lost outfit draft');
  await evaluate('window.confirm=()=>false;history.back()');
  await pause(500);
  await waitFor("history.state?.page==='outfits'");
  if(!await evaluate("document.querySelector('[data-draft-name]')?.value==='Party' && document.querySelector('nav [data-id=outfits]')?.getAttribute('aria-current')==='page'"))throw Error('Declining Back lost the outfit draft');
  await tap('[data-action=cancel-wardrobe-draft]');
  console.log(`Profile and Wardrobe journey passed at ${width}px`);
 }
 if(errors.length)throw Error(`Browser exceptions: ${errors.join(', ')}`);
}finally{if(ws)ws.close();child.kill();server.close();await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:200});}
