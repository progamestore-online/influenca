import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {build} from 'esbuild';
import {writeFile,unlink} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {defaultLook,defaultShot,neutralPose,fashionPoses,fashionMotion} from '../public/studio.js';
import {fitHairCollar} from '../src/couture-hair.js';

test('collar clearance moves low locks while preserving the fitted hairline',()=>{
 const positions=new Float32Array([.14,-.18,-.28,-.14,-.64,-.30,.35,-.58,.10]);
 const original=positions.slice();
 fitHairCollar(positions,{...defaultLook,top:0,hairstyle:9});
 assert.deepEqual(positions.slice(0,3),original.slice(0,3));
 assert.ok(positions[3]<original[3]&&positions[4]>original[4]&&positions[5]<original[5]);
 assert.ok(positions[6]>original[6]);
});

// This checks rig connectivity and projected extents; it does not detect mesh intersections.
test('fashion poses keep the articulated rig connected and bounded in three views',async()=>{
 const output=new URL('../.rig-test-'+randomUUID()+'.mjs',import.meta.url);
 const result=await build({entryPoints:['src/render3d.js'],bundle:true,platform:'node',format:'esm',packages:'external',write:false,logLevel:'silent'});
 await writeFile(output,result.outputFiles[0].contents);
 const originalDocument=globalThis.document;
 try{
  globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}})})};
  const {createCharacter,animateDoll}=await import(output.href);
  for(const hairstyle of [0,2,5,6,8,9,11,12,1,3]){
   const doll=createCharacter(new THREE.Scene(),{...defaultLook,hairstyle},defaultShot);
   const hair=doll.getObjectByName('collar-clearance-hair');
   assert.equal(hair.position.y,0,'hairline stays attached to the head');
   assert.ok(hair.children.length>0);
  }
  {
   for(const bottom of [3,4,5,6]){
    const shot={...defaultShot,pose:3,motion:0,manual:{...neutralPose(),...fashionPoses[0].joints}};
    const look={...defaultLook,bottom,skirtLength:3,skirtFlareMorph:20,bag:1};
    const doll=createCharacter(new THREE.Scene(),look,shot);
    const bag=doll.userData.handbag,{grasp,handleTop}=bag.userData.skirtFit;
    animateDoll({doll,base:0},shot,0,0);
    const contact=bag.localToWorld(handleTop.clone());
    assert.ok(contact.distanceTo(bag.parent.localToWorld(grasp.clone()))<1e-6,'posed bag handle stays in the hand');
    assert.ok(bag.rotation.z<0&&bag.rotation.z>=-.48,'bag swings out beside a wide skirt');
   }
  }
  {
   const shot={...defaultShot,pose:3,motion:6,manual:neutralPose()};
   const doll=createCharacter(new THREE.Scene(),defaultLook,shot),time=.65;
   animateDoll({doll,base:0},shot,time,0);
   assert.ok(Math.abs(doll.userData.rig.leftLeg.rotation.x+THREE.MathUtils.degToRad(fashionMotion(6,time).leftLegForward))<1e-10,'motion offset is applied once');
  }
  {
   const doll=createCharacter(new THREE.Scene(),{...defaultLook,top:3,sleeveCut:0},defaultShot);
   const elbow=doll.getObjectByName('left-elbow-cover');
   assert.equal(elbow.material,doll.getObjectByName('licensed-five-finger-hand').material,'bare short-sleeved elbow uses skin material');
  }
  {
   const doll=createCharacter(new THREE.Scene(),{...defaultLook,top:6,accessory:5},defaultShot);
   const sleeve=doll.getObjectByName('left-forearm-sleeve'),wrist=doll.userData.rig.leftWrist;
   const bracelet=doll.getObjectByName('wrist-bracelet');
   const {radius,tube}=bracelet.geometry.parameters;
   const inner=(radius-tube)*bracelet.scale.x;
   // At 0.035 from the wrist, the 0.085-long exposed segment tapers
   // from 0.043 to 0.057; the torus must clear that interpolated radius.
   const armRadius=.043+(.057-.043)*(.035/.085);
   assert.ok(inner-armRadius>.005,'bracelet inner edge clears forearm');
   sleeve.geometry.computeBoundingBox();doll.updateMatrixWorld(true);
   const end=sleeve.localToWorld(new THREE.Vector3(0,sleeve.geometry.boundingBox.max.y,0));
   assert.ok(end.distanceTo(wrist.getWorldPosition(new THREE.Vector3()))>.075,'sleeve ends clear of wrist bracelet');
  }
  {
   const doll=createCharacter(new THREE.Scene(),{...defaultLook,top:6,sleeveWidthMorph:0,accessory:5},defaultShot);
   for(const side of ['left','right']){
    const p=doll.getObjectByName(side+'-forearm-sleeve').geometry.attributes.position;
    const radius=side==='left'?.057:.043;
    for(let i=p.count-41;i<p.count;i++)assert.ok(Math.hypot(p.getX(i),p.getZ(i))>radius,'narrow sleeve rim clears exposed arm');
   }
  }
  {
   const shot={...defaultShot,pose:3,motion:6,manual:neutralPose()};
   const doll=createCharacter(new THREE.Scene(),{...defaultLook,shoes:3,bootHeightMorph:20,bottom:4},shot);
   const rig=doll.userData.rig,boots=[];
   doll.traverse(o=>{if(o.name==='articulated-upper-boot')boots.push(o);});
   assert.equal(boots.length,2);
   for(const boot of boots){let parent=boot.parent;while(parent&&parent!==rig.leftLeg&&parent!==rig.rightLeg)parent=parent.parent;assert.ok(parent,'upper shaft follows a thigh');}
   animateDoll({doll,base:0},shot,.65,0);doll.updateMatrixWorld(true);
   for(const boot of boots){const knee=boot.parent.children.find(o=>o===rig.leftKnee||o===rig.rightKnee);assert.ok(knee);assert.ok(boot.getWorldPosition(new THREE.Vector3()).distanceTo(knee.getWorldPosition(new THREE.Vector3()))<1e-6,'upper boot remains anchored at the knee');}
  }
  const views=[0,45,90];
  for(const preset of fashionPoses){
   const shot={...defaultShot,pose:3,motion:0,manual:{...neutralPose(),...preset.joints}};
   const scene=new THREE.Scene(),doll=createCharacter(scene,{...defaultLook,bag:1,phone:1,shoes:1,bottom:3,accessory:5},shot);
   const rig=doll.userData.rig;
   const bracelet=doll.getObjectByName('wrist-bracelet');
   assert.ok(bracelet,`${preset.name}: bracelet exists`);
   let ancestor=bracelet.parent;
   while(ancestor&&ancestor!==rig.leftWrist)ancestor=ancestor.parent;
   assert.equal(ancestor,rig.leftWrist,`${preset.name}: bracelet follows wrist`);
   for(const side of ['left','right']){
    let parent=rig[side+'Wrist'].parent,found=false;
    while(parent){if(parent===rig[side+'Elbow'])found=true;parent=parent.parent;}
    assert.ok(found,`${preset.name}: wrist follows elbow`);
   }
   for(const degrees of views){
    assert.ok(Number.isFinite(degrees)&&degrees>=0&&degrees<=90);
    animateDoll({doll,base:0},shot,0,degrees*Math.PI/180);
    doll.updateMatrixWorld(true);
    const wristPosition=rig.leftWrist.getWorldPosition(new THREE.Vector3());
    assert.ok(bracelet.getWorldPosition(new THREE.Vector3()).distanceTo(wristPosition)<.09,`${preset.name}: bracelet stays near wrist`);
    const box=new THREE.Box3().setFromObject(doll),size=box.getSize(new THREE.Vector3());
    assert.ok([box.min.x,box.min.y,box.min.z,box.max.x,box.max.y,box.max.z].every(Number.isFinite),`${preset.name}: finite bounds at ${degrees}`);
    assert.ok(size.x>0.3&&size.x<4&&size.y>1&&size.y<5&&size.z<4,`${preset.name}: unexpected bounds at ${degrees}`);
   }
  }
 }finally{globalThis.document=originalDocument;await unlink(output);}
});
