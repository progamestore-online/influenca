// Synthetic local-account browser smoke test. No production data is touched.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {designSlots} from '../public/creations.js';
import {defaultLook} from '../public/studio.js';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {createGame} from '../server.mjs';

const browser=process.env.CHROME_PATH??(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'google-chrome');
const dir=await mkdtemp(join(tmpdir(),'influenca-browser-'));
const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');
const child=spawn(browser,['--headless=new','--disable-gpu','--no-first-run','--proxy-bypass-list=localhost;127.0.0.1','--remote-debugging-port=0',`--user-data-dir=${dir}`,'about:blank'],{stdio:['ignore','ignore','pipe']});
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
 const waitFor=async expression=>{for(let i=0;i<120;i++){if(await evaluate(expression))return;await pause(100);}throw new Error(`Timed out: ${expression}; ${JSON.stringify(await evaluate("({href:location.href, text:document.body?.innerText.slice(0,400),nav:[...document.querySelectorAll('nav [data-id]')].map(x=>x.dataset.id)})"))}; ${errors.join(', ')}`);};
 const tap=async selector=>{const p=await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});};
 await send('Runtime.enable');await send('Page.enable');
 const base='http://127.0.0.1:'+server.address().port;
 async function player(width){
  const r=await fetch(base+'/api/state');
  const cookie=r.headers.get('set-cookie').split(';')[0];
  const state=await r.json();
  const call=async(path,body)=>{
   const response=await fetch(base+'/api/'+path,{method:body?'POST':'GET',headers:{cookie,...(body?{origin:base,'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
   assert.ok(response.ok,path+' '+response.status);
   return response.json();
  };
  const {code,handle}=await call('character-connect',{action:'pair-code'});
  const linked=server.characterAction('studio-draft-browser-'+width,{category:'character-link',action:'save',id:handle,expected_revision:0,asset:{schema:1,id:handle,revision:1,code}});
  assert.equal(linked.linked,true);
  await call('save-brand',{first:width===320?0:1,last:0,style:0});
  const design=Object.fromEntries(designSlots.top.map(key=>[key,defaultLook[key]]));
  design.top=2;
  const {id}=await call('design-item',{slot:'top',design});
  const beforeWear=await call('state');
  await call('wear-brand-item',{
   item:id,
   expectedLook:beforeWear.me.look,
   expectedWorn:beforeWear.creations.worn.map(item=>item.id),
  });
  const current=await call('state'),outfit=randomUUID();
  await call('outfits',{id:outfit,name:'Everyday',look:current.me.look,revision:0});
  const saved=await call('outfits');
  assert.equal(saved.outfits[0].preview.tags[0].id,id);
  return {call,cookie,state,current,outfit,saved};
 }
 async function poll(fn){
  for(let i=0;i<120;i++){const value=await fn();if(value)return value;await pause(100);}
  throw Error('Expected draft operation did not sync');
 }
 const click=selector=>evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
 const pick=(selector,value)=>evaluate(`(()=>{const input=document.querySelector(${JSON.stringify(selector)});input.value=${JSON.stringify(value)};input.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 const setSharing=(caption,tags)=>evaluate(`(()=>{const f=document.querySelector('#wizard-publish');f.elements.caption.value=${caption};f.elements.caption.dispatchEvent(new Event('change',{bubbles:true}));f.elements.tagItems.checked=${tags};f.elements.tagItems.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 const readSharing=()=>evaluate(`(()=>{const f=document.querySelector('#wizard-publish');return [f.elements.caption.value,f.elements.tagItems.checked];})()`);
 const button=action=>`button[data-action=${action}]`;
 async function studio(){
  await waitFor("Boolean(document.querySelector('nav [data-id=studio]'))");
  await click('nav [data-id=studio]');
  await waitFor(`Boolean(document.querySelector('${button('studio-drafts')}'))`);
 }
 await send('Network.enable');
 for(const width of (process.env.STUDIO_QA_WIDTH?[Number(process.env.STUDIO_QA_WIDTH)]:[320,390])){
  const playerInfo=await player(width);
  const {call,outfit}=playerInfo;
  await send('Network.clearBrowserCookies');
  await send('Network.setCookie',{name:'influenca',value:playerInfo.cookie.split('=')[1],url:base});
  await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  await send('Page.navigate',{url:base});
  await studio();
  await click(button('photo'));
  await waitFor("Boolean(document.querySelector('[data-wizard-outfit]'))");
  await pick('[data-wizard-outfit]',outfit);
  await click(button('wizard-next'));
  await waitFor("Boolean(document.querySelector('[data-id=Adjust]'))");
  await click('[data-action=wizard-tab][data-id=Adjust]');
  const changeBrightness=value=>evaluate(`(()=>{const el=document.querySelector('[data-wizard-grade=brightness]');el.value=${value};el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await changeBrightness(12);
  const first=await poll(async()=>(await call('studio/draft')).drafts.find(entry=>entry.recipe.grading.brightness===12));
  await evaluate("(()=>{const el=document.querySelector('[data-wizard-grade=brightness]');el.value=30;el.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('dialog').close();})()");
  await poll(async()=>(await call('studio/draft')).drafts.find(entry=>entry.id===first.id&&entry.recipe.grading.brightness===30));
  await send('Page.reload');
  await studio();
  await click(button('studio-drafts'));
  await waitFor(`Boolean(document.querySelector('${button('studio-draft-preview')}'))`);
  await click(button('studio-draft-preview'));
  await waitFor("Boolean(document.querySelector('#studio-draft-preview'))");
  await click(button('studio-drafts'));
  await waitFor(`Boolean(document.querySelector('${button('studio-draft-resume')}'))`);
  await click(button('studio-draft-resume'));
  assert.equal(await evaluate("document.querySelector('[data-wizard-grade=brightness]').value"),'30');
  await click(button('wizard-next'));
  await setSharing(1,false);
  await click(button('wizard-back'));
  await click(button('wizard-next'));
  assert.deepEqual(await readSharing(),['1',false]);
  // Keep the latest edit in the browser while the Drafts endpoint is unreachable.
  await evaluate(`(()=>{
   const realFetch=window.fetch.bind(window);
   window.fetch=(url,options)=>url==='/api/studio/draft'&&options?.method==='POST'?Promise.reject(new TypeError('Offline')):realFetch(url,options);
  })()`);
  await setSharing(2,false);
  await click("dialog [data-action=close]");
  await waitFor("!document.querySelector('dialog').open");
  assert.notEqual((await call('studio/draft')).drafts[0].recipe.caption,2);
  await send('Page.reload');
  await studio();
  await click(button('studio-drafts'));
  await waitFor(`Boolean(document.querySelector('${button('studio-draft-duplicate')}'))`);
  const before=await call('studio/draft');
  assert.equal(before.drafts[0].recipe.caption,2);
  assert.equal(before.drafts[0].recipe.tagItems,false);
  await click(button('studio-draft-duplicate'));
  assert.deepEqual(await readSharing(),['2',false]);
  const copy=await poll(async()=>(await call('studio/draft')).drafts.find(entry=>entry.id!==first.id));
  assert.notEqual(copy.recipe.requestId,first.recipe.requestId);
  assert.deepEqual((await call('state')).posts,playerInfo.state.posts);
  await evaluate("window.confirm=()=>false");
  await click("dialog [data-action=close]");
  await waitFor("!document.querySelector('dialog').open");
  await click(button('studio-drafts'));
  await waitFor(`Boolean(document.querySelector('${button('studio-draft-discard')}'))`);
  const discard=`[data-action=studio-draft-discard][data-id="${copy.id}"]`;
  await click(discard);
  assert.equal((await call('studio/draft')).drafts.length,2);
  await evaluate("window.confirm=()=>true");
  await click(discard);
  await poll(async()=>(await call('studio/draft')).drafts.length===1).catch(async error=>{
   throw new Error(error.message+' '+JSON.stringify({width,rows:(await call('studio/draft')).drafts.map(({id,revision})=>({id,revision})),copy:copy.id,dialog:await evaluate("document.querySelector('dialog').innerText")}));
  });
  await waitFor(`document.querySelectorAll('${button('studio-draft-resume')}').length===1`);
  assert.equal(await evaluate("document.documentElement.scrollWidth<=innerWidth"),true);
  await click(button('studio-draft-resume'));
  assert.deepEqual(await readSharing(),['2',false]);
  // The server commits the post, but the first response never reaches the wizard.
  await evaluate(`(()=>{
   const realFetch=window.fetch.bind(window);
   window.fetch=async(url,options)=>{
    const response=await realFetch(url,options);
    if(url==='/api/post'&&options?.method==='POST'&&response.ok)throw new TypeError('Lost post response');
    return response;
   };
  })()`);
  await tap('.wizard-footer button[value=post]');
  const posted=await poll(async()=>(await call('state')).posts.find(post=>post.author===playerInfo.state.me.id));
  await waitFor("document.querySelector('dialog .form-error')?.textContent==='Lost post response'");
  assert.equal((await call('studio/draft')).drafts.length,1);
  await send('Page.reload');
  await studio();
  await click(button('studio-drafts'));
  await waitFor(`Boolean(document.querySelector('${button('studio-draft-resume')}'))`);
  await click(button('studio-draft-resume'));
  await tap('.wizard-footer button[value=post]');
  await waitFor("!document.querySelector('dialog').open");
  assert.deepEqual((await call('state')).posts.filter(post=>post.author===playerInfo.state.me.id).map(post=>post.id),[posted.id]);
  assert.equal(posted.recipe.tagItems,undefined);
  assert.deepEqual(posted.recipe.tags??[],[]);
  assert.equal(posted.recipe.style.grade.brightness,30);
  assert.deepEqual((await call('state')).me.look,playerInfo.current.me.look);
  assert.deepEqual(await call('outfits'),playerInfo.saved);
  await poll(async()=>(await call('studio/draft')).drafts.length===0);
  console.log(JSON.stringify({width,rapidClose:30,caption:2,tagItems:false,preview:true,duplicate:true,confirmedDiscard:true,offlineRecovery:true,retriedAfterLostPostResponse:true,posts:1}));
 }
 if(errors.length)throw Error(`Browser exceptions: ${errors.join(', ')}`);
}finally{if(ws)ws.close();child.kill();server.close();await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:200});}
