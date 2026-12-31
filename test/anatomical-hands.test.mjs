import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {makeAnatomicalHand} from '../src/anatomical-hands.js';
import {makeDetailedHandbag} from '../src/bag-detail.js';
import {clothes,shapeControls,defaultLook} from '../public/studio.js';
import donor from '../src/character-data/vroid-hand.js';
const skin=new THREE.MeshPhysicalMaterial({color:'#cb967b'});
const look={...defaultLook,nails:1};
const create=(side=1,size=1,held='none',changes={})=>{
 const parent=new THREE.Group();
 const r=makeAnatomicalHand(parent,skin,[0,0,0],[0,.4,0],side,{...look,...changes},size,held);
 return {...r,parent,body:r.group.children[0],nails:r.group.children.slice(1)};
};
const position=m=>m.geometry.getAttribute('position');
const extent=m=>{m.geometry.computeBoundingBox();return m.geometry.boundingBox.getSize(new THREE.Vector3())};
const boxWorld=m=>new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
const asArray=p=>Array.from(p.array);
test('verified connected hand donor keeps five anatomical fingers, ten separate fitted plates and mirror winding',()=>{
 assert.equal(donor.count,790);assert.equal(donor.bones.length,21);assert.equal(donor.sha,'1995f174f6c8f2211f3c56c9e5fe4f9daf27ee5e648f129479582a259238149b');
 const l=create(-1),r=create(1);
 assert.equal(l.body.geometry.index.count/3,1151);
 for(const h of [l,r]){
  assert.equal(h.nails.length,5);assert.equal(new Set(h.nails.map(n=>n.name)).size,5);
  assert.ok(h.nails.some(n=>n.name==='manicure-thumb'));
  const p=position(h.body),idx=h.body.geometry.index.array,key=i=>[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e5)).join(',');
  const edges=new Map();
  for(let i=0;i<idx.length;i+=3)for(let j=0;j<3;j++){const k=[key(idx[i+j]),key(idx[i+(j+1)%3])].sort().join('|');edges.set(k,(edges.get(k)||0)+1);}
  const boundary=[...edges].filter(([,v])=>v===1);
  assert.equal(boundary.length,13);assert.ok(boundary.every(([k])=>k.split('|').every(v=>Number(v.split(',')[1])>2000)));
  assert.ok([...edges.values()].every(n=>n<=2));
 }
 const a=position(l.body),b=position(r.body);for(let i=0;i<a.count;i++){
  assert.ok(Math.abs(a.getX(i)+b.getX(i))<1e-6);
  assert.ok(Math.abs(a.getY(i)-b.getY(i))<1e-6&&Math.abs(a.getZ(i)-b.getZ(i))<1e-6);
 }
 const li=l.body.geometry.index.array,ri=r.body.geometry.index.array;
 assert.deepEqual(Array.from(li.slice(0,3)),[ri[0],ri[2],ri[1]]);
});
test('legacy manicure IDs remain stable, added appearance style/finish/color and length/width affect only real nail plates',()=>{
 assert.deepEqual(clothes.nails.map(x=>x[0]),['Natural','Cherry gloss','Chrome','Black lacquer','French tips']);
 assert.equal(clothes.nailShape.length,6);assert.equal(clothes.nailFinish.length,6);assert.ok(clothes.nailColor.length>8);
 assert.equal(shapeControls.nailLengthMorph,'Nail length');assert.equal(shapeControls.nailWidthMorph,'Nail width');
 const short=create(1,1,'none',{nailLengthMorph:0,nailShape:2,nailWidthMorph:0}),long=create(1,1,'none',{nailLengthMorph:20,nailShape:5,nailWidthMorph:20,nailColor:4,nailFinish:3});
 assert.deepEqual(asArray(position(short.body)),asArray(position(long.body)));
 assert.ok(extent(long.nails[0]).y>extent(short.nails[0]).y*1.35);
 assert.ok(extent(long.nails[0]).x>extent(short.nails[0]).x);
 assert.ok(long.nails[0].material.roughness>.7);
 assert.notDeepEqual(asArray(short.nails[0].geometry.getAttribute('color')),asArray(long.nails[0].geometry.getAttribute('color')));
 const french=create(1,1,'none',{nails:4}),colors=french.nails[0].geometry.getAttribute('color');
 assert.ok(new Set([...colors.array].map(v=>v.toFixed(4))).size>=5);
});
test('hand geometry and all nail extrema remain bounded; wrist cuff stays on forearm during manual ±70°',()=>{
 for(const side of [-1,1])for(const held of ['none','bag','phone'])for(const size of [.76,1.15]){
  const h=create(side,size,held,{nailLengthMorph:20,nailWidthMorph:20,nailShape:4});
  let triangles=0;for(const mesh of h.group.children){triangles+=mesh.geometry.index.count/3;assert.ok(asArray(position(mesh)).every(Number.isFinite));assert.ok(extent(mesh).length()<.5);}
  assert.ok(triangles<3000);
  const p=position(h.body),original=new Float32Array(p.array),nail=asArray(position(h.nails[0]));
  for(const deg of [-70,70,0]){
   const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),THREE.MathUtils.degToRad(deg));
   h.updateWrist(q);
   const inverse=h.group.quaternion.clone().invert(),local=inverse.clone().multiply(q).multiply(h.group.quaternion);
   for(let i=0;i<p.count;i++){
    assert.ok(Number.isFinite(p.getX(i))&&Number.isFinite(p.getY(i))&&Number.isFinite(p.getZ(i)));
    const a=new THREE.Vector3().fromBufferAttribute(p,i),b=new THREE.Vector3().fromArray(original,3*i);
    if(b.y>.020)assert.ok(a.applyQuaternion(local).distanceTo(b)<1e-5,'proximal hand cuff remains anchored');
    if(b.y<-.035)assert.ok(a.distanceTo(b)<1e-5,'fingers unaffected by wrist seam correction');
   }
   assert.deepEqual(asArray(position(h.nails[0])),nail);
  }
 }
});
test('bag/phone grip positions follow the hand without inheriting hand scale',()=>{
 const a=create(-1,.76,'bag'),b=create(-1,1.15,'bag');
 const bagLook={...defaultLook,bag:6};
 const ga=makeDetailedHandbag(a.parent,a.grip,bagLook),gb=makeDetailedHandbag(b.parent,b.grip,bagLook);
 assert.ok(ga.parent===a.parent&&gb.parent===b.parent);
 assert.ok(boxWorld(ga).distanceTo(boxWorld(gb))<1e-6);
 assert.notDeepEqual(a.grip,b.grip);
 const phoneA=create(1,.76,'phone'),phoneB=create(1,1.15,'phone');
 for(const h of [phoneA,phoneB]){const phone=new THREE.Mesh(new THREE.BoxGeometry(.126,.206,.022),skin);phone.position.set(...h.grip);h.parent.add(phone);assert.ok(boxWorld(phone).distanceTo(new THREE.Vector3(.126,.206,.022))<1e-6);}
 assert.notDeepEqual(phoneA.grip,phoneB.grip);
});
test('distal finger vertex groups retain lateral separation in relaxed and held poses',()=>{
 const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const joints=bytes(donor.joints),weights=bytes(donor.weights),starts=[1,5,9,13];
 for(const side of [-1,1])for(const held of ['none','bag','phone']){
  const p=position(create(side,1,held).body),boxes=starts.map(()=>new THREE.Box3());
  for(let i=0;i<p.count;i++){
   let strongest=0;for(let k=1;k<4;k++)if(weights[4*i+k]>weights[4*i+strongest])strongest=k;
   const joint=joints[4*i+strongest],finger=starts.findIndex(start=>joint>=start+1&&joint<=start+3);
   if(finger>=0)boxes[finger].expandByPoint(new THREE.Vector3().fromBufferAttribute(p,i));
  }
  boxes.sort((a,b)=>a.min.x-b.min.x);
  for(let i=1;i<boxes.length;i++)assert.ok(boxes[i].min.x-boxes[i-1].max.x>.004,`${held}, side ${side}: distal finger separation`);
 }
});
