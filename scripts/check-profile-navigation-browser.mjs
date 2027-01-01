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
  await evaluate(`(()=>{const original=fetch;window.writes=[];window.fetch=async(input,options)=>{if(options?.method==='POST'){window.writes.push(input);if(input==='/api/look')await new Promise(r=>setTimeout(r,500));}return original(input,options)}})()`);
  await tap('nav button[data-id=profile]');
  await waitFor("Boolean(document.querySelector('[data-action=profile-open]'))");
  if(!await evaluate("!!document.querySelector('.profile-card') && !!document.querySelector('.posts-title') && !document.querySelector('[data-action=profile-done]')"))throw Error('Normal profile missing');
  await tap('[data-action=profile-open]');await waitFor("Boolean(document.querySelector('[data-action=profile-done]'))");
  await tap('[data-action=profile-done]');await waitFor("Boolean(document.querySelector('[data-action=profile-open]'))");
  await tap('[data-action=profile-open]');await waitFor("Boolean(document.querySelector('[data-action=profile-done]'))");
  await evaluate("document.querySelector('nav button[data-id=profile]').click()");await waitFor("Boolean(document.querySelector('[data-action=profile-open]'))");
  await tap('nav button[data-id=studio]');await waitFor("Boolean(document.querySelector('[data-action=studio-edit-character]'))");
  await tap('[data-action=studio-edit-character]');await waitFor("Boolean(document.querySelector('[data-action=profile-done]'))");
  if(await evaluate('window.writes.length'))throw Error('Navigation mutated data');
  await evaluate("document.querySelector('nav button[data-id=profile]').click()");await waitFor("Boolean(document.querySelector('[data-action=profile-open]'))");
  await send('Page.reload');await waitFor("Boolean(document.querySelector('nav button[data-id=profile]'))");
  await tap('nav button[data-id=profile]');await waitFor("Boolean(document.querySelector('[data-action=profile-open]'))");
  await tap('nav button[data-id=explore]');await waitFor("Boolean(document.querySelector('[data-action=discover-tab][data-id=Creators]'))");await tap('[data-action=discover-tab][data-id=Creators]');await waitFor("Boolean(document.querySelector('main [data-action=person]'))");
  if(!await evaluate("document.querySelector('[data-action=discover-tab][data-id=Creators]').getAttribute('aria-pressed')==='true' && document.querySelector('nav [data-id=explore]').getAttribute('aria-current')==='page'"))throw Error('Discover selection is incorrect');
  await tap('main [data-action=person]');await waitFor("Boolean(document.querySelector('.profile-card'))");
  if(await evaluate("!!document.querySelector('[data-action=profile-open]') || !document.querySelector('.profile-card [data-action=follow]')"))throw Error('Other profile is not read-only');
  await tap('nav button[data-id=outfits]');await waitFor("Boolean(document.querySelector('[data-action=wardrobe-shop]'))");
  await tap('[data-action=wardrobe-view][data-id="My items"]');
  await tap('[data-action=wardrobe-shop]');await waitFor("Boolean(document.querySelector('[data-action=profile-done]'))");
  await tap('[data-action=profile-done]');await waitFor("Boolean(document.querySelector('[data-action=wardrobe-shop]'))");
  if(!await evaluate("document.querySelector('[data-action=wardrobe-view][data-id=\"My items\"]').getAttribute('aria-pressed')==='true' && document.querySelector('nav [data-id=outfits]').getAttribute('aria-current')==='page'"))throw Error('Wardrobe return or selection is incorrect');
  console.log(`Profile and Wardrobe journey passed at ${width}px`);
 }
 if(errors.length)throw Error(`Browser exceptions: ${errors.join(', ')}`);
}finally{if(ws)ws.close();child.kill();server.close();await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:200});}
