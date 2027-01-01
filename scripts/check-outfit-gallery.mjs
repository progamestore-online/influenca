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
const chrome=spawn(binary,['--headless=new','--no-sandbox','--remote-debugging-port='+port,'--user-data-dir='+dir,'about:blank'],{stdio:'ignore'});
let ws;
try{
 let pages;for(let i=0;i<100;i++){try{pages=await (await fetch('http://127.0.0.1:'+port+'/json')).json();break;}catch{await new Promise(r=>setTimeout(r,100));}}
 if(!pages)throw Error('Browser failed to start');
 ws=new WebSocket(pages[0].webSocketDebuggerUrl);await once(ws,'open');let id=0;const pending=new Map();
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}});
 const send=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
 const evalJs=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
 const wait=async expression=>{for(let i=0;i<100;i++){if(await evalJs(expression))return;await new Promise(r=>setTimeout(r,100));}throw Error('Timed out: '+expression);};
 const select=async(selector,value)=>evalJs(`(()=>{const s=document.querySelector(${JSON.stringify(selector)});s.value=${JSON.stringify(value)};s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 const mode=name=>evalJs(`document.querySelector('[data-action=editor-mode][data-id="${name}"]').click()`);
 const focus=()=>evalJs("document.querySelector('#profile-avatar').dataset.focus");
 const expectFocus=async value=>{if(await focus()!==value)throw Error('Expected framing '+value);};
 await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
 for(const width of [320,390]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:800,deviceScaleFactor:1,mobile:true});await send('Page.navigate',{url});
  await wait("!!document.querySelector('[data-action=page][data-id=profile]')");
  if(width===320)await evalJs("(async()=>{const s=await (await fetch('/api/state')).json();localStorage.setItem('influenca.looks.'+s.me.id,JSON.stringify([{...s.me.look,top:1}]));})()");
  await evalJs("document.querySelector('[data-action=page][data-id=profile]').click()");
  await wait("!!document.querySelector('[data-action=profile-open]')");
  await evalJs("document.querySelector('[data-action=profile-open]').click()");
  await wait("!!document.querySelector('[data-wardrobe-group]')");
  await wait("document.querySelector('#profile-avatar')?.dataset.renderFinish==='natural'");
  await expectFocus('full');
  if(await evalJs("Math.min(...Array.from(document.querySelectorAll('.editor-modes button'), b=>b.getBoundingClientRect().height))")<44)throw Error('Editor mode target is under 44px');
  await evalJs(`(()=>{
   const original=window.fetch;window.lookWrites=0;
   window.fetch=async(input,options)=>{
    if(input==='/api/look'&&options?.method==='POST'){
     window.lookWrites++;
     if(window.lookWrites===1)await new Promise(resolve=>setTimeout(resolve,600));
    }
    return original(input,options);
   };
  })()`);
  await mode('Character');
  await select('[data-wardrobe-group]','Face');
  await expectFocus('face');
  if(await evalJs("document.activeElement.matches('[data-wardrobe-group]')"))throw Error('Mobile picker kept focus after selection');
  await evalJs("document.querySelector('details[data-fine-tuning] summary').click()");
  await select('[data-editor-control]','jawMorph');
  if(width===320){
   const points=await evalJs(`(()=>{const r=document.querySelector('#profile-avatar').getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};})()`);
   const touches=(distance,offset=0)=>[-1,1].map((side,id)=>({x:points.x+side*distance+offset,y:points.y,id}));
   await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:touches(26)});
   await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:touches(42,10)});
   await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await wait("Number(document.querySelector('#profile-avatar').dataset.zoom)>1 && Number(document.querySelector('#profile-avatar').dataset.panX)!==0");
  }
  if(await evalJs('window.lookWrites')!==0)throw Error('Editor navigation wrote the look');
  if(width===320){
   await evalJs("(()=>{const input=document.querySelector('[data-shape-key=jawMorph]');input.value='13';input.dispatchEvent(new Event('change',{bubbles:true}));})()");
  }
  await mode('Beauty');
  await expectFocus('hair');
  await select('[data-wardrobe-group]','Lips');
  await expectFocus('face');
  if(width===320){
   await evalJs(`document.querySelector('[data-look-choice=lipColor][data-look-index="2"]').click()`);
   await wait("window.lookWrites===2");
   await wait("(async()=>{const {me}=await (await fetch('/api/state')).json();return me.look.jawMorph===13&&me.look.lipColor===2;})()");
  }
  await select('[data-wardrobe-group]','Nails');
  await expectFocus('hands');
  await mode('Character');
  if(await evalJs("document.querySelector('[data-wardrobe-group]').value")!=='Face')throw Error('Character subgroup selection was forgotten');
  await mode('Wardrobe');
  await expectFocus('full');
  const result=await evalJs(`(()=>{const panel=document.querySelector('.look-control-panel').getBoundingClientRect();return {viewport:innerHeight,panel:panel.height,finish:document.querySelector('#profile-avatar').dataset.renderFinish};})()`);
  if(result.panel>result.viewport*.49||result.finish!=='natural')throw Error('Editor panel or render regression: '+JSON.stringify(result));
  await evalJs("document.querySelector('[data-action=group][data-id=\"My looks\"]').click()");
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
  await evalJs("document.querySelector('[data-action=profile-done]').click()");
  await evalJs("document.querySelector('[data-action=page][data-id=studio]').click()");
  await wait("document.querySelector('#stage')?.dataset.renderFinish==='natural'");
  await evalJs("document.querySelector('[data-action=browse-venues]').click()");
  await wait("document.querySelectorAll('canvas[data-venue-thumb][data-rendered=true]').length>=3");
  if(await evalJs("document.querySelector('#dialog').scrollWidth>document.querySelector('#dialog').clientWidth+2"))throw Error('Location picker overflow at '+width);
  const ids=['venue-art-deco-boutique','venue-japanese-cafe','venue-parisian-rooftop-garden'];
  for(const id of ids){
   const open=await evalJs("document.querySelector('#dialog').open");
   if(!open)await evalJs("document.querySelector('[data-action=browse-venues]').click()");
   await evalJs(`document.querySelector('[data-action=pick-venue][data-id="${id}"]').click()`);
   await wait(`document.querySelector('[data-venue-select]')?.value===${JSON.stringify(id)}`);
   for(const framing of ['1','2']){
    await select('[data-shot=frame]',framing);
    if(await evalJs("document.querySelector('#stage').dataset.renderFinish")!=='natural')throw Error('Invalid 3D location frame: '+id);
   }
  }
  console.log('Browser editor, outfits, and locations passed at '+width+'px');
 }
}finally{ws?.close();chrome.kill();await new Promise(r=>server.close(r));}
