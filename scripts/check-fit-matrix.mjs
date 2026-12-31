// The after sheet was rendered from working changes based on 080606c.
// Render synthetic fit comparisons using the same photo renderer as the app.
import {spawn} from 'node:child_process';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {createGame} from '../server.mjs';

const browser=process.env.CHROME_PATH??'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const dir=await mkdtemp(join(tmpdir(),'influenca-fit-'));
const server=createGame(':memory:').listen(0,'127.0.0.1');
await once(server,'listening');
const child=spawn(browser,['--headless=new','--no-first-run','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--remote-debugging-port=0',`--user-data-dir=${dir}`,'about:blank'],{stdio:['ignore','ignore','pipe']});
let stderr='';child.stderr.on('data',chunk=>stderr+=chunk);
const pause=ms=>new Promise(r=>setTimeout(r,ms));
let ws;
try{
 for(let i=0;i<100&&!/DevTools listening on/.test(stderr);i++)await pause(100);
 const port=Number(stderr.match(/DevTools listening on ws:\/\/[^:]+:(\d+)/)?.[1]);
 if(!port)throw Error('Chrome did not start');
 const target=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();
 ws=new WebSocket(target.webSocketDebuggerUrl);await once(ws,'open');
 let id=0;const pending=new Map();
 ws.addEventListener('message',event=>{const msg=JSON.parse(event.data);if(msg.id){const p=pending.get(msg.id);pending.delete(msg.id);msg.error?p.reject(Error(msg.error.message)):p.resolve(msg.result);}});
 const send=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
 await send('Page.enable');await send('Runtime.enable');
 await send('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/`});
 await pause(2000);
 const expression=`(async()=>{
  const {drawPhoto}=await import('/render3d.js');
  const {defaultLook,defaultShot,neutralPose,fashionPoses}=await import('/studio.js');
  const look={...defaultLook,top:6,bottom:4,shoes:3,bootHeightMorph:20,hairstyle:9,bag:1,accessory:5,phone:1};
  const poses=[['Sitting',fashionPoses[0].joints],['Leaning',{waistLean:20,waist:12}],['Walking',fashionPoses[3].joints],['Phone',fashionPoses[5].joints]];
  const views=[['Front',0],['Side',90],['Back',180]];
  const sheet=document.createElement('canvas');sheet.width=390*3;sheet.height=844*4;
  const ctx=sheet.getContext('2d'),frame=document.createElement('canvas');frame.width=390;frame.height=844;
  for(let row=0;row<poses.length;row++)for(let col=0;col<views.length;col++){
   const [label,joints]=poses[row],[view,turn]=views[col];
   const shot={...defaultShot,pose:3,motion:0,manual:{...neutralPose(),...joints},turn};
   if(!drawPhoto(frame,look,0,shot,{profileFocus:'full'}))throw Error('3D render failed: '+label+' '+view);
   ctx.drawImage(frame,col*390,row*844);ctx.fillStyle='rgba(0,0,0,.72)';ctx.fillRect(col*390,row*844,390,32);ctx.fillStyle='white';ctx.font='18px sans-serif';ctx.fillText(label+' / '+view,col*390+10,row*844+22);
  }
  return sheet.toDataURL('image/png');
 })()`;
 const result=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
 if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description??result.exceptionDetails.text);
 const data=result.result.value;if(!data?.startsWith('data:image/png;base64,'))throw Error('No PNG returned');
 await writeFile('docs/visual-matrix-after.png',Buffer.from(data.split(',')[1],'base64'));
 console.log('Rendered 12 synthetic 390x844 frames to docs/visual-matrix-after.png');
}finally{
 ws?.close();child.kill();await new Promise(resolve=>server.close(resolve));await pause(500);await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:100});
}
