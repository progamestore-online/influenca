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
 for(const width of [320,390]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  await send('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/`});
  await waitFor("Boolean(document.querySelector('nav button[data-id=outfits]'))");
  await tap('nav button[data-id=outfits]');
  await waitFor("Boolean(document.querySelector('[data-action=create-wardrobe-draft]:not(:disabled)'))");
  const initialLook=await evaluate("fetch('/api/state').then(r=>r.json()).then(s=>JSON.stringify(s.me.look))");
  await tap('[data-action=create-wardrobe-draft]');
  await waitFor("Boolean(document.querySelector('[data-draft-key=top]'))");
  await evaluate("(()=>{const e=document.querySelector('[data-draft-key=top]');e.value='2';e.dispatchEvent(new Event('change',{bubbles:true}))})()");
  await tap('[data-action=save-wardrobe-draft]');
  await waitFor("Boolean(document.querySelector('[data-action=post-outfit]'))");
  await tap('[data-action=post-outfit]');
  await waitFor("Boolean(document.querySelector('[data-action=wizard-next]'))");
  await tap('[data-action=wizard-next]');
  await waitFor("Boolean(document.querySelector('[data-wizard-grade=intensity]'))");
  await tap('[data-action=wizard-next]');
  await waitFor("Boolean(document.querySelector('form[data-submit=publish]'))");
  const metrics=await evaluate("(()=>({scrollWidth:document.documentElement.scrollWidth,width:innerWidth,buttons:[...document.querySelectorAll('dialog button')].filter(e=>e.getBoundingClientRect().height<44).map(e=>e.textContent.trim())}))()");
  if(metrics.scrollWidth>metrics.width)throw new Error(`Horizontal overflow at ${width}: ${JSON.stringify(metrics)}`);
  if(metrics.buttons.length)throw new Error(`Small dialog buttons at ${width}: ${JSON.stringify(metrics.buttons)}`);
  await tap('form[data-submit=publish] button[type=submit]');
  await waitFor("!document.querySelector('dialog').open");
  const finalLook=await evaluate("fetch('/api/state').then(r=>r.json()).then(s=>JSON.stringify(s.me.look))");
  if(initialLook!==finalLook)throw new Error('Posting changed the active look');
  console.log(`${width}px: touch-created and posted an outfit; active look unchanged; no page overflow; dialog buttons >= 44px`);
 }
 if(errors.length)throw new Error(`Browser exceptions: ${errors.join(', ')}`);
}finally{
 ws?.close();child.kill();await new Promise(resolve=>server.close(resolve));await pause(500);await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:100});
}
