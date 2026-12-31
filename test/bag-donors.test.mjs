import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {makeHandbag} from '../src/accessories.js';import {clothes,defaultLook} from '../public/studio.js';import {normalizeDesign} from '../public/creations.js';
const grip=[-.3,1.45,.1],bag=(id,patch={})=>{const parent=new THREE.Group();const g=makeHandbag(parent,grip,{...defaultLook,bag:id,...patch});g.updateMatrixWorld(true);return g;};
const size=g=>new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());
const material=(g)=>g.getObjectByName('licensed-bag-body')?.material||g.getObjectByName('cherry-purse-shell')?.material||g.getObjectByName('padded-envelope-shell')?.material;
test('actual licensed bag donors preserve stable style IDs, controls and bounded geometry through brand validation',()=>{
 assert.deepEqual(clothes.bag.slice(0,5).map(x=>x[0]),['None','Saddle bag','Silver mini bag','Quilted tote','Cherry clutch']);
 assert.deepEqual(clothes.bag.slice(5).map(x=>x[0]),['Pearl evening clutch','Couture top handle','Chain shoulder bag']);
 for(let id=1;id<=7;id++){
  assert.equal(normalizeDesign('bag',{bag:id,bagColor:0,bagLock:4,bagPrint:2,bagHandleMorph:20})?.bag,id);
  for(const val of [0,10,20]){const g=bag(id,{bagWidthMorph:val,bagHeightMorph:val,bagDepthMorph:val,bagHandleMorph:val,bagShapeMorph:val,bagLock:val===20?4:2,bagPrint:val===0?1:2});let tris=0;
   g.traverse(m=>{if(m.isMesh){assert.ok(!Array.isArray(m.material));assert.ok([...m.geometry.attributes.position.array].every(Number.isFinite));tris+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3;}});
   assert.ok(tris<14500,`bag ${id} too dense: ${tris}`);
   if(id!==4&&id!==5)assert.ok(g.getObjectByName('licensed-bag-body'));
   if(val===20)for(const name of ['round-clasp','square-clasp','turn-lock'])assert.ok(!g.getObjectByName(name));else assert.ok(g.getObjectByName('round-clasp'));
  }
  assert.ok(size(bag(id,{bagWidthMorph:20})).x>size(bag(id,{bagWidthMorph:0})).x*1.25);
  assert.ok(size(bag(id,{bagDepthMorph:20})).z>size(bag(id,{bagDepthMorph:0})).z);
  const short=bag(id,{bagHandleMorph:0}),long=bag(id,{bagHandleMorph:20});
  assert.ok(size(long).y>size(short).y);assert.ok(Math.abs(new THREE.Box3().setFromObject(long).max.y-new THREE.Box3().setFromObject(short).max.y)<.035);
  assert.notEqual(material(bag(id,{bagMaterial:3})).roughness,material(bag(id,{bagMaterial:2})).roughness);
 }
 const a=bag(2,{bagPrint:1,bagShapeMorph:0}),b=bag(2,{bagPrint:2,bagShapeMorph:20});
 assert.ok(a.getObjectByName('licensed-bag-body').geometry.attributes.position.array.some((x,i)=>x!==b.getObjectByName('licensed-bag-body').geometry.attributes.position.array[i]));
 assert.equal(normalizeDesign('bag',{bag:8,bagColor:0}),null);
});

test('double ring clasp is selectable and remains compatible with brand designs',()=>{
 assert.equal(clothes.bagLock[4][0],'No clasp');
 assert.equal(normalizeDesign('bag',{bag:1,bagColor:0,bagLock:5}).bagLock,5);
 const g=bag(1,{bagLock:5});let rings=0;g.traverse(o=>{if(o.name==='double-ring-clasp')rings++});assert.equal(rings,2);
});
