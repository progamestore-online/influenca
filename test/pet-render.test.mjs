import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {animatePet,createLegacyPet,createPet} from '../src/render-pet.js';

test('authored pets have finite shape, small triangle budgets, and distinct breed and pose meshes',()=>{
 const base={species:'Cat',breed:'Shorthair',name:'Mochi',coat:'Cream',pattern:'Solid',size:'Small',accessory:'Collar'};
 const cat=createPet(base),dog=createPet({...base,species:'Dog',breed:'Pug'});
 assert.ok(cat&&dog);
 for(const pet of [cat,dog]){
  const box=new THREE.Box3().setFromObject(pet);
  assert.ok(box.min.toArray().concat(box.max.toArray()).every(Number.isFinite));
  assert.ok(box.getSize(new THREE.Vector3()).length()<2);
 }
 assert.equal(cat.children[0].geometry.index.count/3,2448);
 assert.equal(dog.children[0].geometry.index.count/3,3604);
 assert.notDeepEqual(new THREE.Box3().setFromObject(createPet(base,'sitting')),new THREE.Box3().setFromObject(cat));
 assert.notDeepEqual(new THREE.Box3().setFromObject(createPet({...base,breed:'Longhair'})),new THREE.Box3().setFromObject(cat));
 assert.ok(createLegacyPet(base).userData.tail);
 const doll=new THREE.Group();
 const joints=[[-.15,.7,.2],[.35,.7,.31],[0,1.6,0]].map(pos=>{
  const joint=new THREE.Group();joint.position.set(...pos);doll.add(joint);return joint;
 });
 doll.userData.rig={leftKnee:joints[0],rightKnee:joints[1],waist:joints[2]};
 const cam=new THREE.PerspectiveCamera();cam.position.set(.37,2.12,7.15);
 animatePet(cat,doll,cam,{position:'beside',pose:'standing'},.2);
 const beside=cat.position.clone();
 assert.ok(beside.x>.8);
 assert.ok(cat.userData.animal.morphTargetInfluences.some(value=>value>0));
 animatePet(cat,doll,cam,{position:'feet',pose:'camera'},0);
 assert.ok(cat.position.z>beside.z);
 assert.ok(cat.rotation.y<0);
 animatePet(cat,doll,cam,{position:'lap',pose:'sitting'},0);
 assert.ok(cat.position.y>.7&&cat.position.y<1.2);
 assert.equal(createPet({...base,name:'not allowed'}),null);
});
