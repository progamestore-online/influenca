// Optional browser integration check: CHROME_BIN may point to Chromium or Chrome.
import {createGame} from '../server.mjs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:net';
const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port,dir=await mkdtemp(join(tmpdir(),'influenca-browser-'));
const probe=createServer().listen(0,'127.0.0.1');await once(probe,'listening');const port=probe.address().port;await new Promise(r=>probe.close(r));
const binary=process.env.CHROME_BIN??(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':'chromium');
const chrome=spawn(binary,['--headless=new','--no-sandbox','--disable-gpu','--remote-debugging-port='+port,'--user-data-dir='+dir,'about:blank'],{stdio:'ignore'});
let ws;
try{
 let pages;for(let i=0;i<100;i++){try{pages=await (await fetch('http://127.0.0.1:'+port+'/json')).json();break;}catch{await new Promise(r=>setTimeout(r,100));}}
 if(!pages)throw Error('Browser failed to start');
 ws=new WebSocket(pages[0].webSocketDebuggerUrl);await once(ws,'open');let id=0;const pending=new Map();
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}});
 const send=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
 const evalJs=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
 const wait=async expression=>{for(let i=0;i<100;i++){if(await evalJs(expression))return;await new Promise(r=>setTimeout(r,100));}throw Error('Timed out: '+expression);};
 for(const width of [320,390]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:800,deviceScaleFactor:1,mobile:true});await send('Page.navigate',{url});
  await wait("!!document.querySelector('[data-action=page][data-id=profile]')");
  if(width===320)await evalJs("(async()=>{const s=await (await fetch('/api/state')).json();localStorage.setItem('influenca.looks.'+s.me.id,JSON.stringify([{...s.me.look,top:1}]));})()");
  await evalJs("document.querySelector('[data-action=page][data-id=profile]').click()");
  await wait("!!document.querySelector('[data-wardrobe-group]')");
  await evalJs("(()=>{const s=document.querySelector('[data-wardrobe-group]');s.value='My looks';s.dispatchEvent(new Event('change',{bubbles:true}));})()");
  await wait("!!document.querySelector('[data-action=save-outfit]:not(:disabled)')");
  if(await evalJs('document.documentElement.scrollWidth>innerWidth'))throw Error('Horizontal overflow at '+width);
  if(width===320){
   await evalJs("document.querySelector('[data-action=import-outfits]').click()");await wait("document.querySelectorAll('.outfit-card').length===1");
   await evalJs("document.querySelector('[data-action=import-outfits]').click()");await new Promise(r=>setTimeout(r,500));if(await evalJs("document.querySelectorAll('.outfit-card').length")!==1)throw Error('Repeated import duplicated a look');
   const before=await evalJs("(async()=>(await (await fetch('/api/state')).json()).me.look.top)()");
   await evalJs("document.querySelector('[data-action=preview-outfit]').click()");await wait("!!document.querySelector('#outfit-preview')");
   if(await evalJs("(async()=>(await (await fetch('/api/state')).json()).me.look.top)()")!==before)throw Error('Preview changed the wardrobe');
   await evalJs("document.querySelector('[data-action=apply-outfit]').click()");await wait("!document.querySelector('#dialog').open");
   if(await evalJs("(async()=>(await (await fetch('/api/state')).json()).me.look.top)()")!==1)throw Error('Apply did not update wardrobe');
   await evalJs("document.querySelector('[data-action=duplicate-outfit]').click()");await wait("document.querySelectorAll('.outfit-card').length===2");
   await evalJs("document.querySelector('[data-action=remove-outfit]').click()");await wait("!!document.querySelector('[data-action=confirm-remove-outfit]')");
   await evalJs("document.querySelector('[data-action=confirm-remove-outfit]').click()");await wait("document.querySelectorAll('.outfit-card').length===1");
   await send('Network.enable');await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
   await evalJs("document.querySelector('[data-action=reload-outfits]').click()");await wait("document.querySelector('[data-action=save-outfit]').disabled");
   if(await evalJs("document.querySelectorAll('.outfit-card').length")!==1)throw Error('Offline cache unavailable');
   await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});await evalJs("window.dispatchEvent(new Event('online'))");await wait("!document.querySelector('[data-action=save-outfit]').disabled");
   await evalJs("document.querySelector('[data-action=save-outfit]').click()");await wait("document.querySelectorAll('.outfit-card').length===2");
  }
  console.log('Browser gallery passed at '+width+'px');
 }
}finally{ws?.close();chrome.kill();await new Promise(r=>server.close(r));}
