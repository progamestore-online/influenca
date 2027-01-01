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
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  await send('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/`});
  await waitFor("Boolean(document.querySelector('section[aria-label=\"Feed\"]'))");
  const audit=await evaluate(`({strip:!!document.querySelector('.creators-strip'),brand:!!document.querySelector('.brand-feed-post'),avatars:document.querySelectorAll('main .avatar').length,suggested:!!document.querySelector('.feed-attribution'),overflow:document.documentElement.scrollWidth>innerWidth,posts:document.querySelectorAll('main article.post').length})`);
  if(audit.strip||!audit.brand||!audit.suggested||!audit.avatars||audit.overflow||audit.posts<2)throw Error(`Home audit ${width}: ${JSON.stringify(audit)}`);
  if(width<620){
   await evaluate(`window.feedCalls=0;window.feedFetch=window.fetch;window.fetch=(...args)=>{if(String(args[0])==='/api/feed')window.feedCalls++;return window.feedFetch(...args)}`);
   // Use real touch input on the non-interactive header surface at the top.
   const point=await evaluate(`(()=>{const r=document.querySelector('.post-header').getBoundingClientRect();return {x:Math.min(innerWidth-5,r.right-5),y:r.top+5}})()`);
   await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
   await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:point.x,y:point.y+80}]});
   await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await waitFor('window.feedCalls===1');
   await waitFor("!document.querySelector('[data-feed-status]')?.textContent.includes('Refreshing')");
   await tap('[data-action=feed-refresh]'); await waitFor('window.feedCalls===2');
   await waitFor("!document.querySelector('[data-feed-status]')?.textContent.includes('Refreshing')");
   await evaluate(`Object.defineProperty(document,'hidden',{configurable:true,value:false}); document.dispatchEvent(new Event('visibilitychange'))`);
   await pause(200); if(await evaluate('window.feedCalls')!==2)throw Error('Fresh resume refreshed');
   await evaluate(`window.realNow=Date.now;Date.now=()=>window.realNow()+61000;document.dispatchEvent(new Event('visibilitychange'))`);
   await waitFor('window.feedCalls===3'); await evaluate('Date.now=window.realNow');
   await waitFor("!document.querySelector('[data-feed-status]')?.textContent.includes('Refreshing')");
   await evaluate(`window.fetch=(...args)=>String(args[0])==='/api/feed'?Promise.reject(new TypeError('offline')):window.feedFetch(...args)`);
   const count=await evaluate("document.querySelectorAll('main article.post').length");
   await tap('[data-action=feed-refresh]');await waitFor("document.querySelector('[data-feed-status]')?.textContent.includes('Could not refresh')");
   if(await evaluate("document.querySelectorAll('main article.post').length")!==count)throw Error('Offline refresh removed posts');
   await evaluate('window.fetch=window.feedFetch');await tap('[data-action=feed-refresh]');
   await waitFor("!document.querySelector('[data-feed-status]')?.textContent.includes('Refreshing')");
   // A delayed page response must never append after a new first page wins.
   await evaluate(`window.fetch=(...args)=>String(args[0])==='/api/feed'?window.feedFetch(...args).then(r=>r.json()).then(data=>new Response(JSON.stringify({...data,posts:[...data.posts,data.posts[0]],nextCursor:'synthetic-cursor'}),{headers:{'Content-Type':'application/json'}})):window.feedFetch(...args)`);
   await evaluate("document.querySelector('[data-action=feed-refresh]').click()");
   await waitFor("Boolean(document.querySelector('[data-action=more-posts]'))");
   const unique=await evaluate("Array.from(document.querySelectorAll('article.post'),e=>e.dataset.post)");
   if(new Set(unique).size!==unique.length)throw Error('First page duplicated posts');
   {
    await evaluate(`window.delayedPage=null;window.fetch=(...args)=>{if(String(args[0]).startsWith('/api/feed?after='))return new Promise(resolve=>window.delayedPage=()=>resolve(new Response(JSON.stringify({posts:[],nextCursor:null}),{headers:{'Content-Type':'application/json'}})));return window.feedFetch(...args)}`);
    await evaluate("document.querySelector('[data-action=more-posts]').click()");
    await waitFor('Boolean(window.delayedPage)');
    await evaluate("document.querySelector('[data-action=feed-refresh]').click()");
    await waitFor("!document.querySelector('[data-feed-status]')?.textContent.includes('Refreshing')");
    const ids=await evaluate("Array.from(document.querySelectorAll('article.post'),e=>e.dataset.post)");
    await evaluate('window.delayedPage()');await pause(200);
    const after=await evaluate("Array.from(document.querySelectorAll('article.post'),e=>e.dataset.post)");
    if(JSON.stringify(ids)!==JSON.stringify(after)||new Set(after).size!==after.length)throw Error('Stale pagination applied');
    await evaluate('window.fetch=window.feedFetch');
   }
   await evaluate('window.scrollTo(0,500)');await pause(100);
   const before=await evaluate('scrollY');
   await evaluate("document.querySelector('[data-action=feed-refresh]').click()");
   await waitFor("Boolean(document.querySelector('[data-action=feed-new]'))");
   if(Math.abs((await evaluate('scrollY'))-before)>2)throw Error('Refresh moved scroll position');
   await evaluate("document.querySelector('[data-action=feed-new]').click()");
   if(await evaluate('scrollY')>2)throw Error('Show new posts did not return to top');
  }
  await tap('main [data-action=person]');await waitFor(`document.querySelector('nav [data-id=${width<620?'home':'profile'}]')?.getAttribute('aria-current')==='page'`);
  await evaluate('history.back()');await waitFor("document.querySelector('nav [data-id=home]')?.getAttribute('aria-current')==='page'");
  if(width<1280){await tap('nav [data-id=profile]');await waitFor("Boolean(document.querySelector('#context-tabs [data-id=saved]'))");}
  await tap(width<620?'#context-tabs [data-id=saved]':'nav [data-id=saved]');await waitFor(`document.querySelector('nav [data-id=${width<620?'profile':'saved'}]')?.getAttribute('aria-current')==='page'`);
  await tap('nav [data-id=profile]');await waitFor("document.querySelector('nav [data-id=profile]')?.getAttribute('aria-current')==='page'");
  await waitFor("Boolean(document.querySelector('[data-action=profile-settings]'))");
  if(!await evaluate("document.documentElement.scrollWidth<=innerWidth && !document.querySelector('.profile-card [data-language]')"))throw Error('Profile overflow or language in hero');
  await tap('[data-action=profile-settings]');await waitFor("document.querySelector('dialog[open] [data-language]')");
  await evaluate("(()=>{const s=document.querySelector('dialog [data-language]');s.value='ja';s.dispatchEvent(new Event('change',{bubbles:true}))})()");
  if(await evaluate("document.documentElement.lang")!=='ja')throw Error('Language setting did not apply');
  await evaluate("(()=>{const s=document.querySelector('dialog [data-language]');s.value='auto';s.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('dialog').close()})()");
  console.log(`Home feed journey passed at ${width}px`);
 }

 if(errors.length)throw Error(`Browser exceptions: ${errors.join(', ')}`);
}finally{if(ws)ws.close();child.kill();server.close();await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:200});}
