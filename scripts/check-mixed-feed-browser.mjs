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
const origin=`http://127.0.0.1:${server.address().port}`;
const response=await fetch(origin+'/api/state');const cookie=response.headers.get('set-cookie').split(';')[0];const viewer=(await response.json()).me.id;
const db=new DatabaseSync(filename),now=Date.now();
const profile=db.prepare('INSERT INTO profiles VALUES (?,?,?,?,?,1)');
const insert=db.prepare("INSERT INTO posts(id,author,caption,location,type,artwork,created) VALUES (?,?,'','Studio','image/jpeg','studio.jpg',?)");
for(let i=0;i<30;i++){const id='synthetic-followed-'+i;profile.run(id,id,id,'',JSON.stringify(defaultLook));db.prepare('INSERT INTO follows VALUES (?,?)').run(viewer,id);insert.run('synthetic-post-'+i,id,now-i*1000);}
insert.run('synthetic-own',viewer,now-500);
profile.run('synthetic-trending','synthetic-trending','Trending Creator','',JSON.stringify(defaultLook));insert.run('synthetic-trending-post','synthetic-trending',now-1000);
profile.run('synthetic-owner','synthetic-owner','Synthetic Owner','',JSON.stringify(defaultLook));
db.prepare('INSERT INTO fashion_brands VALUES (?,?,?,?,?,?)').run('synthetic-brand','synthetic-owner',0,0,0,now);
const design=Object.fromEntries(designSlots.top.map(k=>[k,defaultLook[k]]));
db.prepare('INSERT INTO brand_items(id,brand,slot,design,created,retired) VALUES (?,?,?,?,?,0)').run('synthetic-item','synthetic-brand','top',JSON.stringify(design),now);db.close();
function insertAnchor(db,id,created){const n=Number(id.replace('synthetic-post-',''));db.prepare("INSERT INTO posts(id,author,caption,location,type,artwork,created) VALUES (?,?,'','Studio','image/jpeg','studio.jpg',?)").run(id,'synthetic-followed-'+n,created);}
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
 await send('Runtime.enable');await send('Page.enable');await send('Network.enable');
 const split=cookie.indexOf('=');await send('Network.setCookie',{name:cookie.slice(0,split),value:cookie.slice(split+1),url:origin});
 for(const width of [320,390,1280]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:width<1280});
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  await send('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/`});
  await waitFor("Boolean(document.querySelector('[data-post=\"synthetic-own\"]'))");
  const audit=await evaluate(`({brand:!!document.querySelector('[data-product-thumb="synthetic-item"]'),trending:!!document.querySelector('[data-post="synthetic-trending-post"] .feed-attribution'),avatars:document.querySelectorAll('main article.post .person .avatar').length,overflow:document.documentElement.scrollWidth>innerWidth,posts:document.querySelectorAll('main article.post').length,sections:document.querySelectorAll('main section').length})`);
  if(!audit.brand||!audit.trending||!audit.avatars||audit.overflow||audit.posts<3||audit.sections!==1)throw Error(`Home audit ${width}: ${JSON.stringify(audit)}`);
  const before=await evaluate(`Array.from(document.querySelectorAll('main article[data-post]'),e=>e.dataset.post)`);
  const cursor=await evaluate(`fetch('/api/feed').then(r=>r.json()).then(r=>r.nextCursor)`);
  const decoded=JSON.parse(Buffer.from(cursor,'base64url').toString());
  const deletionDb=new DatabaseSync(filename);deletionDb.prepare('DELETE FROM posts WHERE id=?').run(decoded.anchor[1]);deletionDb.close();
  const next=await evaluate(`fetch('/api/feed?after='+encodeURIComponent(${JSON.stringify(cursor)})).then(r=>r.json())`);
  if(!next.posts.length||next.posts.some(p=>before.includes(p.id)))throw Error(`Pagination audit ${width}`);
  await tap('main [data-action=more-posts]');await waitFor(`Boolean(document.querySelector('[data-post=\"'+${JSON.stringify(next.posts[0].id)}+'\"]'))`);
  // Restore the synthetic anchor so the same fixture is available at every width.
  const restoreDb=new DatabaseSync(filename);insertAnchor(restoreDb,decoded.anchor[1],decoded.anchor[0]);restoreDb.close();
  console.log(`Home feed journey passed at ${width}px`);
 }

 if(errors.length)throw Error(`Browser exceptions: ${errors.join(', ')}`);
}finally{if(ws)ws.close();child.kill();server.close();await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:200});}
