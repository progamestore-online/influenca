// Synthetic local-account browser smoke test. No production data is touched.
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {createGame} from '../server.mjs';

const browser=process.env.CHROME_PATH??(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':'google-chrome');
const dir=await mkdtemp(join(tmpdir(),'influenca-browser-'));
const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');
const child=spawn(browser,['--headless=new','--no-first-run','--proxy-bypass-list=localhost;127.0.0.1','--remote-debugging-port=0',`--user-data-dir=${dir}`,'about:blank'],{stdio:['ignore','ignore','pipe']});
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
 const tap=async selector=>{const p=await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,hit=document.elementFromPoint(x,y);return {x,y,hit:e.contains(hit),blocker:hit?.outerHTML.slice(0,180)}})()`);if(!p.hit)throw Error(`Touch target ${selector} is covered by ${p.blocker??'viewport boundary'}`);const {x,y}=p;await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});};
 const click=selector=>evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
 const input=async(selector,value,type='change')=>evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.value=${JSON.stringify(value)};e.dispatchEvent(new Event(${JSON.stringify(type)},{bubbles:true}));})()`);
 await send('Runtime.enable');await send('Page.enable');await send('Network.enable');
 for(const width of (process.env.STUDIO_QA_WIDTH?[Number(process.env.STUDIO_QA_WIDTH)]:[320,390,1280])){
  await send('Network.clearBrowserCookies');
  await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:width<1280});
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  await send('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/`});
  await waitFor("Boolean(document.querySelector('nav button[data-id=outfits]'))");
  await tap('nav button[data-id=outfits]');
  await waitFor("Boolean(document.querySelector('[data-action=create-wardrobe-draft]:not(:disabled)'))");
  await tap('[data-action=create-wardrobe-draft]');
  await waitFor("Boolean(document.querySelector('[data-action=save-wardrobe-draft]'))");
  await tap('[data-action=save-wardrobe-draft]');
  await waitFor("Boolean(document.querySelector('[data-action=post-outfit]'))");
  await tap('.outfit-card .card-menu summary');
  await waitFor("Boolean(document.querySelector('.outfit-card .card-menu[open] [data-action=post-outfit]'))");
  await tap('.outfit-card .card-menu[open] [data-action=post-outfit]');
  await waitFor("Boolean(document.querySelector('[data-action=wizard-next]'))");
  for(let i=0;i<4;i++){
   await input('[data-wizard-shot=frame]',i%3);
   await tap('[data-action=wizard-next]');
   await waitFor(`document.querySelectorAll('[data-editorial-thumb]').length===${i+1}`);
   if(i===0){
    await waitFor("document.querySelector('#wizard-preview')?.dataset.renderFinish==='natural' && [...document.querySelectorAll('[data-wizard-thumb]')].some(canvas=>canvas.getContext('2d')?.getImageData(45,56,1,1).data[3]===255)");
    await tap('[data-action=wizard-filter][data-id=Dream]');
    await input('[data-wizard-grade=intensity]',35,'input');
    await tap('[data-action=wizard-tab][data-id=Adjust]');
    await input('[data-wizard-grade=brightness]',25,'input');
    const grade=await evaluate("document.querySelector('[data-wizard-grade=brightness]').value");
    if(grade!=='25')throw Error('Brightness control did not update');
    const beforeAfter=await evaluate(`(()=>{
     const original=document.querySelector('[data-wizard-before]'),canvas=document.querySelector('#wizard-preview');
     const graded=canvas.toDataURL();
     original.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
     const before=canvas.toDataURL();
     original.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));
     return graded!==before&&canvas.toDataURL()===graded;
    })()`);
    if(!beforeAfter)throw Error('Original preview did not replace and restore the edited image');
    await tap('[data-action=wizard-reset]');
    const reset=await evaluate("document.querySelector('[data-wizard-grade=brightness]').value");
    if(reset!=='0')throw Error('Reset did not clear the photo adjustment');
   }
   if(i<3){await tap('[data-action=editorial-add]');await waitFor("Boolean(document.querySelector('[data-wizard-kind]'))");}
  }
  await tap('[data-action=editorial-move][data-id="1"]');
  const audit=await evaluate(`(()=>{const buttons=[...document.querySelectorAll('.editorial-actions button')];return {count:buttons.length,contents:buttons.map(b=>({action:b.dataset.action,text:b.textContent.trim(),svg:!!b.querySelector('svg'),label:b.getAttribute('aria-label')})),width:innerWidth,scrollWidth:document.documentElement.scrollWidth}})()`);
  if(audit.count!==12||audit.scrollWidth>audit.width||audit.contents.some(b=>b.text.includes('?')||b.label.includes('?')||!b.label||(b.action==='editorial-move'?b.text!=='<':!b.svg)))throw Error(`Control audit ${width}: ${JSON.stringify(audit)}`);
  await tap('[data-action=wizard-next]');await waitFor("Boolean(document.querySelector('#wizard-publish'))");
  const share=await evaluate(`(()=>{const b=document.querySelector('.wizard-footer button[value=post]'),f=document.querySelector('#wizard-publish'),footer=b.closest('.wizard-footer');footer.scrollIntoView({block:'end'});const r=b.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);let submitted=false;f.addEventListener('submit',e=>{submitted=e.submitter===b;e.preventDefault();e.stopImmediatePropagation()},{once:true,capture:true});b.click();return {associated:b.form===f,submitted,sticky:getComputedStyle(footer).position,visible:r.top>=0&&r.bottom<=innerHeight,hit:hit===b||b.contains(hit),width:innerWidth,scrollWidth:document.documentElement.scrollWidth}})()`);
  if(!share.associated||!share.submitted||share.sticky!=='sticky'||!share.visible||!share.hit||share.scrollWidth>share.width)throw Error(`Share audit ${width}: ${JSON.stringify(share)}`);
  const translations=await evaluate(`import('/i18n.js').then(({translate})=>['zh','ja','ko'].flatMap(lang=>['Previous photo','Next photo','Edit photo','Move photo earlier','Remove photo','Photo'].map(key=>translate(key,lang))))`);
  if(translations.some(value=>!value||value.includes('?')))throw Error(`Carousel translation audit ${width}: ${JSON.stringify(translations)}`);
  await tap('.wizard-footer button[value=post]');
  await waitFor("Boolean(document.querySelector('.has-carousel canvas[data-recipe]'))");
  const canvas='.has-carousel canvas[data-recipe]';
  const start=await evaluate(`(()=>{const e=document.querySelector('${canvas}');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width*.72,y:r.y+r.height*.5}})()`);
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});
  await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start.x-85,y:start.y}]});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await waitFor("document.querySelector('.has-carousel canvas[data-recipe]').dataset.page==='1'");
  const postId=await evaluate("document.querySelector('.has-carousel canvas[data-recipe]').dataset.recipe");
  await tap(`[data-post="${postId}"] [data-action=use-profile-picture]`);
  await waitFor(`fetch('/api/avatar?post=${postId}').then(r=>r.json()).then(result=>result.photo===1&&result.recipe.shot.frame===0)`);
  await click('nav [data-id=profile]');
  await waitFor("Boolean(document.querySelector('[data-action=profile-pictures]'))");
  await tap('[data-action=profile-pictures]');
  await waitFor(`Boolean(document.querySelector('[data-action=use-profile-picture][data-id="${postId}"][data-photo="2"]'))`);
  await tap(`[data-action=use-profile-picture][data-id="${postId}"][data-photo="2"]`);
  await waitFor(`fetch('/api/avatar?post=${postId}').then(r=>r.json()).then(result=>result.photo===2&&result.recipe.shot.frame===2)`);
  await waitFor(`Boolean(document.querySelector('.profile-card [data-avatar-photo="2"] img'))`);
  const feed=await evaluate(`Array.from(document.querySelectorAll('.carousel-controls button')).map(b=>({text:b.textContent,label:b.getAttribute('aria-label')}))`);
  if(feed.length<6||feed.some(b=>b.text.includes('?')||!b.label||b.label.includes('?')))throw Error(`Feed carousel audit ${width}: ${JSON.stringify(feed)}`);
  console.log(JSON.stringify({width,controls:audit.count,feedButtons:feed.length,share,swipe:true,profilePicturePhoto:2,grading:true}));
 }
 if(errors.length)throw Error(`Browser exceptions: ${errors.join(', ')}`);
}finally{if(ws)ws.close();child.kill();server.close();await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:200});}
