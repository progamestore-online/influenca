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
 await send('Network.enable');
 for(const width of [320,390,1280]){
  await send('Network.clearBrowserCookies');
  await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:width<1280});
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  await send('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/`});
  await waitFor("Boolean(document.querySelector('nav button[data-id=outfits]'))");
  await tap('nav button[data-id=outfits]');
  await waitFor("Boolean(document.querySelector('[data-action=create-wardrobe-draft]:not(:disabled)'))");
  const before=await evaluate("fetch('/api/state').then(r=>r.json()).then(s=>JSON.stringify(s.me.look))");
  await tap('[data-action=create-wardrobe-draft]');
  await waitFor("Boolean(document.querySelector('[data-draft-key=top]'))");
  const original=await evaluate("document.querySelector('[data-draft-key=top]').value");
  await tap('[data-action=draft-shop]');
  await waitFor("Boolean(document.querySelector('[data-action=shop-item][data-key=top][data-id=\"6\"]'))");
  await tap('[data-action=shop-wishlist][data-key=top][data-id="6"]');
  await tap('[data-action=shop-category][data-id=Wishlist]');
  if(!await evaluate("Boolean(document.querySelector('[data-action=shop-item][data-key=top][data-id=\"6\"]'))"))throw Error('Wishlist filter failed');
  await tap('[data-action=shop-item][data-key=top][data-id="6"]');
  await tap('[data-action=cancel-try]');
  await tap('[data-action=shop-item][data-key=top][data-id="6"]');
  await tap('[data-action=confirm-shop-purchase]');
  await waitFor("Boolean(document.querySelector('dialog[open] [data-action=buy-shop-item]'))");
  await tap('dialog [data-action=buy-shop-item]');
  await waitFor("!document.querySelector('dialog[open]')");
  if(await evaluate("Boolean(document.querySelector('[data-action=shop-buy][data-key=top][data-id=\"6\"]'))"))throw Error('Purchased item still has buy action');
  const after=await evaluate("fetch('/api/state').then(r=>r.json()).then(s=>({look:JSON.stringify(s.me.look),coins:s.wardrobe.coins,owned:s.wardrobe.owned}))");
  if(after.look!==before||after.coins!==205||!after.owned.includes('top:6'))throw Error('Purchase changed look or wallet incorrectly');
  await tap('[data-action=shop-return]');
  if(await evaluate("document.querySelector('[data-draft-key=top]').value")!==original)throw Error('Shop changed draft');
  if(await evaluate('document.documentElement.scrollWidth>innerWidth'))throw Error('Horizontal page overflow');
  if(errors.length)throw Error(`Browser exceptions: ${errors.join(', ')}`);
  console.log(`${width}px: wishlist, try/discard, purchase once, draft and live look preserved`);
 }
}finally{
 ws?.close();child.kill();await new Promise(resolve=>server.close(resolve));await pause(500);await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:100});
}
