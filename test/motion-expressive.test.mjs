import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {writeFile,unlink} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import * as THREE from 'three';
import {build} from 'esbuild';
import {createGame} from '../server.mjs';
import {motions,fashionMotion,fashionRootMotion,defaultLook,defaultShot,draw} from '../public/studio.js';
import {translate,hasTranslation} from '../public/i18n.js';

test('expressive motion registration, loops and translations',()=>{
 assert.deepEqual(motions.slice(0,8),['Still','Wave','Runway turn','Peace pose','Fashion sway','Custom sequence','Runway stroll','Editorial glance']);
 assert.equal(motions.length,12);
 for(let i=8;i<12;i++){
  for(const lang of ['en','zh','ja','ko']){assert.ok(hasTranslation(`motion${i}`,lang));assert.ok(translate(`motion${i}`,lang));}
  for(let t=0;t<=2.6;t+=.013){const r=fashionRootMotion(i,t),pose=fashionMotion(i,t);for(const n of [...Object.values(r),...Object.values(pose)])assert.ok(Number.isFinite(n));assert.ok(Math.abs(r.x)<=.17&&r.y>=0&&r.y<=.071&&Math.abs(r.z)<=.36);}
  const start=fashionRootMotion(i,0),end=fashionRootMotion(i,2.6-1e-7);
  for(const k of ['x','y','z'])assert.ok(Math.abs(start[k]-end[k])<1e-4);
  assert.ok(Math.abs(Math.sin((end.yaw-start.yaw)/2))<1e-4);
  for(const v of Object.values(fashionMotion(i,2.6-1e-7)))assert.ok(Math.abs(v)<.001);
 }
});

test('expressive motions pose finite 3D joints and restore legacy root',async()=>{
 const file=new URL('../.motion-test-'+randomUUID()+'.mjs',import.meta.url);
 const bundle=await build({entryPoints:['src/render3d.js'],bundle:true,platform:'node',format:'esm',packages:'external',write:false,logLevel:'silent'});await writeFile(file,bundle.outputFiles[0].contents);
 const old=globalThis.document;
 try{
  globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}})})};
  const {createCharacter,animateDoll}=await import(file.href),doll=createCharacter(new THREE.Scene(),defaultLook,defaultShot),b={doll,base:0};
  for(let i=8;i<12;i++)for(const time of [0,.5,1,2]){animateDoll(b,{...defaultShot,motion:i},time,0);doll.updateMatrixWorld(true);doll.traverse(o=>{assert.ok(o.matrixWorld.elements.every(Number.isFinite));});assert.ok(Math.abs(doll.position.x)<=.17&&Math.abs(doll.position.z)<=.36);}
  animateDoll(b,{...defaultShot,motion:0},1,0);assert.deepEqual(doll.position.toArray(),[0,0,0]);
  // Frozen equations from the original 0..7 animation at t=1, in degrees.
  const wave=Math.sin(Math.PI/2.6),beat=Math.sin(7),s=Math.sin(2*Math.PI/2.6),shift=(1-Math.cos(2*Math.PI/2.6))/2;
  const expected=[
   [0,0,0,3],[0,80*wave,0,3],[12*wave,15*wave,0,3],[0,60*wave,12*wave,3],
   [wave*(15+beat*9),wave*(15-beat*9),0,3+8*wave*beat],[0,0,0,3],[0,0,5*s,3+4*s],[7*shift,9*shift,-12*s,3+5*s]
  ];
  for(let i=0;i<8;i++){animateDoll(b,{...defaultShot,motion:i},1,0);const rig=doll.userData.rig,actual=[-rig.leftArm.rotation.z,rig.rightArm.rotation.z,rig.headTurn.rotation.y,rig.waist.rotation.z].map(THREE.MathUtils.radToDeg);for(let j=0;j<actual.length;j++)assert.ok(Math.abs(actual[j]-expected[i][j])<1e-8,`legacy motion ${i} joint ${j}`);}
 }finally{globalThis.document=old;await unlink(file);}
});

test('2D fallbacks draw each expressive motion',()=>{
 const old=globalThis.Path2D;globalThis.Path2D=class{constructor(path){assert.ok(path)}};
 let calls=0;const gradient={addColorStop(){}};const ctx=new Proxy({createLinearGradient:()=>gradient},{get:(o,k)=>k in o?o[k]:(...args)=>{calls++;for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n));},set:(o,k,v)=>(o[k]=v,true)});
 try{for(let i=8;i<12;i++){const before=calls;draw({width:450,height:560,getContext:()=>ctx},defaultLook,1,{...defaultShot,motion:i});assert.ok(calls>before);}}finally{globalThis.Path2D=old;}
});

test('server accepts the new clip recipes',async()=>{
 const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 try{const initial=await fetch(base+'/api/state'),cookie=initial.headers.get('set-cookie').split(';')[0];for(let i=8;i<12;i++){const r=await fetch(base+'/api/post',{method:'POST',headers:{Cookie:cookie,Origin:base,'Content-Type':'application/json'},body:JSON.stringify({kind:'clip',look:defaultLook,shot:{...defaultShot,motion:i},filter:0,effect:0,light:0,caption:0})});assert.equal(r.status,201,await r.text());}}
 finally{await new Promise(resolve=>server.close(resolve));}
});
