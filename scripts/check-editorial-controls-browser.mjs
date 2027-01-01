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
  await waitFor("Boolean(document.querySelector('nav button[data-id=outfits]'))");
  await tap('nav button[data-id=outfits]');
  await waitFor("Boolean(document.querySelector('[data-action=create-wardrobe-draft]:not(:disabled)'))");
  await tap('[data-action=create-wardrobe-draft]');
  await waitFor("Boolean(document.querySelector('[data-action=save-wardrobe-draft]'))");
  await tap('[data-action=save-wardrobe-draft]');
  await waitFor("Boolean(document.querySelector('[data-action=post-outfit]'))");
  await tap('[data-action=post-outfit]');
  await waitFor("Boolean(document.querySelector('[data-action=wizard-next]'))");
  for(let i=0;i<4;i++){
   await tap('[data-action=wizard-next]');
   await waitFor(`document.querySelectorAll('[data-editorial-thumb]').length===${i+1}`);
   if(i<3){await tap('[data-action=editorial-add]');await waitFor("Boolean(document.querySelector('[data-wizard-kind]'))");}
  }
  const audit=await evaluate(`(()=>{const buttons=[...document.querySelectorAll('.editorial-actions button')];return {count:buttons.length,contents:buttons.map(b=>({action:b.dataset.action,text:b.textContent.trim(),svg:!!b.querySelector('svg'),label:b.getAttribute('aria-label')})),width:innerWidth,scrollWidth:document.documentElement.scrollWidth}})()`);
  if(audit.count!==12||audit.scrollWidth>audit.width||audit.contents.some(b=>b.text.includes('?')||b.label.includes('?')||!b.label||(b.action==='editorial-move'?b.text!=='<':!b.svg)))throw Error(`Control audit ${width}: ${JSON.stringify(audit)}`);
  await tap('[data-action=wizard-next]');await waitFor("Boolean(document.querySelector('#wizard-publish'))");
  const share=await evaluate(`(()=>{const b=document.querySelector('.wizard-footer button[value=post]'),f=document.querySelector('#wizard-publish'),footer=b.closest('.wizard-footer');footer.scrollIntoView({block:'end'});const r=b.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);let submitted=false;f.addEventListener('submit',e=>{submitted=e.submitter===b;e.preventDefault()},{once:true,capture:true});b.click();return {associated:b.form===f,submitted,sticky:getComputedStyle(footer).position,visible:r.top>=0&&r.bottom<=innerHeight,hit:hit===b||b.contains(hit),width:innerWidth,scrollWidth:document.documentElement.scrollWidth}})()`);
  if(!share.associated||!share.submitted||share.sticky!=='sticky'||!share.visible||!share.hit||share.scrollWidth>share.width)throw Error(`Share audit ${width}: ${JSON.stringify(share)}`);
  const translations=await evaluate(`import('/i18n.js').then(({translate})=>['zh','ja','ko'].flatMap(lang=>['Previous photo','Next photo','Edit photo','Move photo earlier','Remove photo','Photo'].map(key=>translate(key,lang))))`);
  if(translations.some(value=>!value||value.includes('?')))throw Error(`Carousel translation audit ${width}: ${JSON.stringify(translations)}`);
  await tap('.wizard-footer button[value=post]');
  await waitFor("Boolean(document.querySelector('.carousel-controls'))");
  const feed=await evaluate(`Array.from(document.querySelectorAll('.carousel-controls button')).map(b=>({text:b.textContent,label:b.getAttribute('aria-label')}))`);
  if(feed.length<6||feed.some(b=>b.text.includes('?')||!b.label||b.label.includes('?')))throw Error(`Feed carousel audit ${width}: ${JSON.stringify(feed)}`);
  console.log(JSON.stringify({width,controls:audit.count,feedButtons:feed.length,share}));
 }
 if(errors.length)throw Error(`Browser exceptions: ${errors.join(', ')}`);
}finally{if(ws)ws.close();child.kill();server.close();await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:200});}
