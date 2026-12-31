import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createPet} from '../src/render-pet.js';

test('procedural pets are finite, bounded and species distinct',()=>{
 const base={species:'Cat',breed:'Shorthair',name:'Mochi',coat:'Cream',pattern:'Solid',size:'Small',accessory:'Collar'};
 const cat=createPet(base),dog=createPet({...base,species:'Dog',breed:'Pug'});
 assert.ok(cat&&dog);
 for(const pet of [cat,dog]){
  const box=new THREE.Box3().setFromObject(pet);
  assert.ok(box.min.toArray().concat(box.max.toArray()).every(Number.isFinite));
  assert.ok(box.getSize(new THREE.Vector3()).length()<2);
 }
 assert.notDeepEqual(cat.children.map(x=>x.geometry?.type),dog.children.map(x=>x.geometry?.type));
 assert.equal(createPet({...base,name:'not allowed'}),null);
});
