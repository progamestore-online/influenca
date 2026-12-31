import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';import {makeFootwear} from '../src/accessories.js';import {defaultLook} from '../public/studio.js';
const ankle=[.19,.29,.1],hip=[.118,1.58,0],knee=[.14,.91,.015],skin=new THREE.MeshPhysicalMaterial({color:'#ca8e72'});
const bounds=g=>new THREE.Box3().setFromObject(g);
const make=(shoes,varied={},worn=false)=>{const g=new THREE.Group(),upper=new THREE.Group();g.add(upper);const shoe=makeFootwear(g,ankle,1,{...defaultLook,shoes,...varied},{knee,hip,upper,skin:worn?skin:null});g.updateMatrixWorld(true);return {g,shoe,upper}};
test('downloaded shoe shape donors have a mobile triangle budget, independent materials and finite morphed geometry',()=>{
 for(const style of [0,1,2,3,4,5,6]){
  for(const v of [0,10,20]){
   const {g}=make(style,{shoeWidthMorph:v,shoeLengthMorph:v,heelHeightMorph:v,soleHeightMorph:v,bootHeightMorph:v,shoeToe:v===20?2:0},true);let tris=0,licensed=0;
   g.traverse(m=>{if(m.isMesh){assert.ok(!Array.isArray(m.material));assert.ok([...m.geometry.attributes.position.array].every(Number.isFinite));tris+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3;if(m.name.startsWith('licensed-'))licensed++}});
   assert.equal(licensed,3);assert.ok(tris<16000,`shoe ${style} exceeded mobile detail budget: ${tris}`);
  }
 }
 const narrow=bounds(make(1,{shoeWidthMorph:0}).shoe).getSize(new THREE.Vector3());const broad=bounds(make(1,{shoeWidthMorph:20}).shoe).getSize(new THREE.Vector3());assert.ok(broad.x>narrow.x*1.3);
 const a=make(5,{heelHeightMorph:0},true),b=make(5,{heelHeightMorph:20},true),low=a.shoe.getObjectByName('licensed-pump-upper'),high=b.shoe.getObjectByName('licensed-pump-upper');assert.ok(low.geometry.attributes.position.array.some((x,i)=>x!==high.geometry.attributes.position.array[i]));
 for(const r of [a,b]){const box=bounds(r.shoe);assert.ok(Math.abs(box.min.y-(ankle[1]-.235))<.018);assert.ok(box.max.y>=ankle[1]);assert.ok(r.shoe.getObjectByName('fitted-foot'));}
 assert.ok(!make(5).shoe.getObjectByName('fitted-foot'));
});
