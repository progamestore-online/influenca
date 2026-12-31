import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';import {makeFootwear} from '../src/accessories.js';import {defaultLook} from '../public/studio.js';
const ankle=[.19,.29,.1],hip=[.118,1.58,0],knee=[.14,.91,.015],skin=new THREE.MeshPhysicalMaterial({color:'#ca8e72'});
const bounds=g=>new THREE.Box3().setFromObject(g);
const make=(shoes,varied={},worn=false)=>{const g=new THREE.Group(),upper=new THREE.Group();g.add(upper);const shoe=makeFootwear(g,ankle,1,{...defaultLook,shoes,...varied},{knee,hip,upper,skin:worn?skin:null});g.updateMatrixWorld(true);return {g,shoe,upper}};
test('boot shaft crossing the knee attaches its upper portion to the thigh even just above the joint',()=>{
 const r=make(3,{bootHeightMorph:13});
 const upper=r.upper.getObjectByName('articulated-upper-boot');
 assert.ok(upper,'shaft above knee must follow the upper leg');
 const box=bounds(upper);
 assert.ok(box.max.y>knee[1]);
 assert.ok(box.min.y<knee[1]);
});
test('downloaded shoe shape donors have a mobile triangle budget, independent materials and finite morphed geometry',()=>{
 for(const style of [0,1,2,3,4,5,6,7,8,9]){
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


test('new footwear preserves IDs, validates recipes and has distinct fitted adjustable shapes',async()=>{
 const {clothes}=await import('../public/studio.js');
 const {normalizeDesign}=await import('../public/creations.js');
 const {bootShaftHeight}=await import('../src/clothing-coverage.js');
 assert.deepEqual(clothes.shoes.slice(0,7).map(x=>x[0]),['Black boots','White sneakers','Red flats','Pink platform boots','Mary Janes','Silver heels','Pastel trainers']);
 assert.deepEqual(clothes.shoes.slice(7).map(x=>x[0]),['Ankle-strap pumps','Platform buckle boots','Contrast high-top trainers']);
 for(const shoes of [7,8,9]){
  const recipe=normalizeDesign('shoes',{shoes,shoeColor:0,shoeArchMorph:20});
  assert.equal(recipe.shoeArchMorph,20);
  assert.equal(normalizeDesign('shoes',{...recipe,shoeArchMorph:21}),null);
 }
 const low=make(7,{shoeArchMorph:0},true).shoe,high=make(7,{shoeArchMorph:20},true).shoe;
 assert.ok(low.getObjectByName('fitted-foot'));
 assert.ok(low.getObjectByName('mary-jane-strap'));
 assert.notDeepEqual([...low.getObjectByName('licensed-pump-upper').geometry.attributes.position.array],[...high.getObjectByName('licensed-pump-upper').geometry.attributes.position.array]);
 assert.notDeepEqual([...low.getObjectByName('fitted-foot').geometry.attributes.position.array],[...high.getObjectByName('fitted-foot').geometry.attributes.position.array]);
 assert.ok(make(9).shoe.getObjectByName('trainer-side-stripe'));
 assert.ok(bootShaftHeight({...defaultLook,shoes:8,bootHeightMorph:20})>bootShaftHeight({...defaultLook,shoes:8,bootHeightMorph:0}));
 assert.equal(bootShaftHeight({...defaultLook,shoes:7}),0);
});
