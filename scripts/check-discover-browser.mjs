// Synthetic local-account browser smoke test. No production data is touched.
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {createGame} from '../server.mjs';
import {DatabaseSync} from 'node:sqlite';
import {defaultLook} from '../public/studio.js';
import {designSlots} from '../public/creations.js';

const browser=process.env.CHROME_PATH??'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const dir=await mkdtemp(join(tmpdir(),'influenca-browser-'));
const filename=join(dir,'synthetic.sqlite');const server=createGame(filename).listen(0,'127.0.0.1');await once(server,'listening');
const db=new DatabaseSync(filename),now=Date.now();
for(let i=0;i<12;i++)db.prepare("INSERT INTO posts(id,author,caption,location,type,artwork,created) VALUES (?,?,'','Studio','image/jpeg','studio.jpg',?)").run('synthetic-'+i,['mila','jules','nia'][i%3],now-i*1000);
db.prepare('INSERT INTO profiles VALUES (?,?,?,?,?,1)').run('synthetic-owner','synthetic-owner','Synthetic Owner','',JSON.stringify(defaultLook));
db.prepare("INSERT INTO posts(id,author,caption,location,type,artwork,created) VALUES ('synthetic-brand-post','synthetic-owner','','Studio','image/jpeg','studio.jpg',?)").run(now-100000);
db.prepare('INSERT INTO fashion_brands VALUES (?,?,?,?,?,?)').run('synthetic-brand','synthetic-owner',0,0,0,now);
const design=Object.fromEntries(designSlots.top.map(k=>[k,defaultLook[k]]));
db.prepare('INSERT INTO brand_items(id,brand,slot,design,created,retired) VALUES (?,?,?,?,?,0)').run('synthetic-item','synthetic-brand','top',JSON.stringify(design),now);db.close();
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
  await send('Emulation.setDeviceMetricsOverride',{width,height:width===320?568:844,deviceScaleFactor:1,mobile:width<1280});
  await send('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/?category=items&q=cherry#explore`});
  await waitFor("Boolean(document.querySelector('[data-discover-results] a'))");
  const audit=await evaluate(`({overflow:document.documentElement.scrollWidth>innerWidth,query:document.querySelector('[name=q]').value,card:!!document.querySelector('[data-discover-target=item]')})`);
  if(audit.overflow||audit.query!=='cherry'||!audit.card)throw Error(`Discover audit ${width}: ${JSON.stringify(audit)}`);
  if(width<620){
   if(await evaluate("getComputedStyle(document.querySelector('#discover-filters')).display!=='none'"))throw Error('Filters should start collapsed');
   await tap('[data-action=discover-filters]');
   if(!await evaluate("document.querySelector('[data-action=discover-filters]').getAttribute('aria-expanded')==='true' && getComputedStyle(document.querySelector('#discover-filters')).display!=='none'"))throw Error('Filters did not expand');
   await evaluate("(()=>{const s=document.querySelector('[name=filter]');s.selectedIndex=1;s.dispatchEvent(new Event('change',{bubbles:true}))})()");
   if(await evaluate("document.querySelector('[data-filter-count]').textContent")!=='1')throw Error('Filter count did not update');
   await evaluate("(()=>{const s=document.querySelector('[name=filter]');s.selectedIndex=0;s.dispatchEvent(new Event('change',{bubbles:true}))})()");
   await waitFor("Boolean(document.querySelector('[data-discover-target=item]'))");
  }
  await evaluate("document.querySelector('[data-discover-target=item]').focus();document.activeElement.click()");
  await waitFor("Boolean(document.querySelector('.discover-item-detail'))");
  await evaluate('history.back()');
  await waitFor("Boolean(document.querySelector('[data-discover-search]'))");
  if(!await evaluate("document.querySelector('[name=q]').value==='cherry' && new URLSearchParams(location.search).get('q')==='cherry'"))throw Error('Discover back state lost');
  await evaluate("document.querySelector('[name=q]').value='no matches';document.querySelector('[data-discover-search]').requestSubmit()");
  await waitFor("document.querySelector('[data-discover-results]')?.textContent.includes('No results')");
  if(!await evaluate("new URLSearchParams(location.search).get('q')==='no matches'"))throw Error('Discover URL state lost');
  console.log(`Discover journey passed at ${width}px`);
 }

 if(errors.length)throw Error(`Browser exceptions: ${errors.join(', ')}`);
}finally{if(ws)ws.close();child.kill();server.close();await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:200});}
