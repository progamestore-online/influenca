import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {build} from 'esbuild';
import {writeFile,unlink} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {defaultLook,defaultShot,neutralPose,fashionPoses} from '../public/studio.js';

// This checks rig connectivity and projected extents; it does not detect mesh intersections.
test('fashion poses keep the articulated rig connected and bounded in three views',async()=>{
 const output=new URL('../.rig-test-'+randomUUID()+'.mjs',import.meta.url);
 const result=await build({entryPoints:['src/render3d.js'],bundle:true,platform:'node',format:'esm',packages:'external',write:false,logLevel:'silent'});
 await writeFile(output,result.outputFiles[0].contents);
 const originalDocument=globalThis.document;
 try{
  globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}})})};
  const {createCharacter,animateDoll}=await import(output.href);
  const views=[0,45,90];
  for(const preset of fashionPoses){
   const shot={...defaultShot,pose:3,motion:0,manual:{...neutralPose(),...preset.joints}};
   const scene=new THREE.Scene(),doll=createCharacter(scene,{...defaultLook,bag:1,phone:1,shoes:1,bottom:3},shot);
   const rig=doll.userData.rig;
   for(const side of ['left','right']){
    let parent=rig[side+'Wrist'].parent,found=false;
    while(parent){if(parent===rig[side+'Elbow'])found=true;parent=parent.parent;}
    assert.ok(found,`${preset.name}: wrist follows elbow`);
   }
   for(const degrees of views){
    assert.ok(Number.isFinite(degrees)&&degrees>=0&&degrees<=90);
    animateDoll({doll,base:0},shot,0,degrees*Math.PI/180);
    doll.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(doll),size=box.getSize(new THREE.Vector3());
    assert.ok([box.min.x,box.min.y,box.min.z,box.max.x,box.max.y,box.max.z].every(Number.isFinite),`${preset.name}: finite bounds at ${degrees}`);
    assert.ok(size.x>0.3&&size.x<4&&size.y>1&&size.y<5&&size.z<4,`${preset.name}: unexpected bounds at ${degrees}`);
   }
  }
 }finally{globalThis.document=originalDocument;await unlink(output);}
});
