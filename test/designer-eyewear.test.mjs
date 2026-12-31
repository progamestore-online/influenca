import assert from 'node:assert/strict';import test from 'node:test';
import * as THREE from 'three';import {createHash} from 'node:crypto';
import {makeEyewear} from '../src/accessories.js';
import {measureEyewearFit} from '../src/designer-eyewear.js';
import {faceSurface} from '../src/editorial-brows.js';
import {makeVroidHead} from '../src/vroid-face.js';
import {makeEditorialHead} from '../src/editorial-face.js';
import {clothes,defaultLook,defaultShot} from '../public/studio.js';
import {normalizeDesign} from '../public/creations.js';
function find(g,name){return g.children.find(o=>o.name===name);}
function head(model,look){const h=new THREE.Group();(model===2?makeVroidHead:makeEditorialHead)(h,{...defaultLook,...look,faceModel:model},defaultShot);return h;}
function digest(g){const p=find(g,'eyewear-lens-1').geometry.attributes.position.array;return createHash('sha256').update(Buffer.from(p.buffer,p.byteOffset,p.byteLength)).digest('hex');}
function count(g,stem){return g.children.filter(o=>o.name.startsWith(stem)).length;}
function box(g){g.updateMatrixWorld(true);return new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());}
test('designer choices append exact stable IDs and remain valid immutable brand designs',()=>{
 const labels=['Original','Round glasses','Heart shades','Black shades','None','Cat-eye glasses','Rectangular glasses','Aviator glasses','Oval glasses','Oversized shades','Crystal butterfly','Pearl cat-eye','Sculpted hexagon','Double-bridge aviator','Marquise rimless'];
 assert.deepEqual(clothes.glasses.map(x=>x[0]),labels);
 const hashes=[];
 for(const k of [1,2,3,5,6,7,8,9,10,11,12,13,14]){
  const parent=new THREE.Group();assert.equal(makeEyewear(parent,{...defaultLook,glasses:k}),true);
  const g=parent.children[0];assert.equal(count(g,'eyewear-lens-'),2);assert.equal(count(g,'eyewear-nose-pad-'),2);assert.equal(count(g,'eyewear-temple-'),2);assert.equal(count(g,'eyewear-hinge-'),2);hashes.push(digest(g));
  assert.equal(normalizeDesign('glasses',{glasses:k,glassesColor:3,glassesLens:1}).glasses,k);
  if(k===10)assert.ok(count(g,'eyewear-crystal-')>=6);
  if(k===11)assert.ok(count(g,'eyewear-pearl-')>=4);
  if(k===13)assert.ok(find(g,'eyewear-double-bridge'));
  if(k===14)assert.equal(count(g,'eyewear-rimless-mount-'),4);
  g.traverse(o=>{if(o.isMesh){
   assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
   assert.ok(o.geometry.attributes.normal.array.every(Number.isFinite));
   assert.ok(!Array.isArray(o.material));
  }});
 }
 assert.equal(new Set(hashes).size,hashes.length);
 assert.equal(makeEyewear(new THREE.Group(),{...defaultLook,glasses:0}),false);
 assert.equal(makeEyewear(new THREE.Group(),{...defaultLook,glasses:4}),false);
 assert.equal(normalizeDesign('glasses',{glasses:15,glassesLens:1}),null);
});
test('curved lens clearance follows authored skin and eye geometry at morph extremes on both head rigs',()=>{
 for(const model of [0,2])for(const value of [0,10,20]){
  const look={...defaultLook,faceModel:model,eyeWidthMorph:value,eyeSpacingMorph:value,eyeHeightMorph:value,eyeTiltMorph:value,lashLengthMorph:value,frameWidthMorph:value,frameSizeMorph:value,frameThicknessMorph:value,templeLengthMorph:value};
  const h=head(model,look),fit=measureEyewearFit(h);assert.ok(fit.eyePts.length>0&&fit.skin.length>0&&fit.lashes.length>0);
  for(const style of [10,11,12,13,14]){
   assert.equal(makeEyewear(h,{...look,glasses:style,glassesLens:1}),true);
   const g=h.children.at(-1);
   for(const o of g.children.filter(o=>o.name.startsWith('eyewear-lens-'))){
    const p=o.geometry.attributes.position;let compared=0,zMin=Infinity,zMax=-Infinity;
    for(let i=0;i<p.count;i++){
     const x=p.getX(i),y=p.getY(i),z=p.getZ(i),s=fit.surface(x,y);if(Number.isFinite(s)){assert.ok(z>s-.002,'skin intersection at model '+model+' style '+style);compared++;}
     zMin=Math.min(zMin,z);zMax=Math.max(zMax,z);
    }
    const lens=faceSurface(p.array,o.geometry.index.array);let eyeHits=0;
    for(const q of [...fit.eyePts,...fit.lashes]){const zz=lens(q.x,q.y,-Infinity);if(Number.isFinite(zz)){eyeHits++;assert.ok(zz>q.z-.002,'eye or lash intersection');}}
    assert.ok(compared+eyeHits>0,'insufficient actual surface checks '+model+' '+value+' '+style+' '+compared+' '+eyeHits);assert.ok(zMax-zMin>.05,'flat lens');
   }
   for(const side of [-1,1]){
    const e=fit.ear(side),templeMesh=find(g,'eyewear-temple-'+side),p=templeMesh.geometry.attributes.position;
    let near=Infinity;
    for(let i=0;i<p.count;i++)near=Math.min(near,e.distanceTo(new THREE.Vector3().fromBufferAttribute(p,i)));
    assert.ok(near<.017,'ear hook is not fitted');
   }
   h.remove(g);
  }
 }
});
test('all eyewear sliders and color/tint update their own geometry or material',()=>{
 const base={...defaultLook,glasses:11,glassesLens:1};const get=x=>{let root=new THREE.Group();makeEyewear(root,{...base,...x});return root.children[0];};
 const small=get({frameSizeMorph:0}),large=get({frameSizeMorph:20}),narrow=get({frameWidthMorph:0}),wide=get({frameWidthMorph:20}),thin=get({frameThicknessMorph:0}),thick=get({frameThicknessMorph:20}),short=get({templeLengthMorph:0}),long=get({templeLengthMorph:20}),a=get({glassesColor:3}),b=get({glassesColor:8}),dark=get({glassesLens:3});
 assert.ok(box(large).y>box(small).y);
 assert.ok(wide.userData.eyewear.rx>narrow.userData.eyewear.rx);
 assert.ok(box(find(thick,'eyewear-rim-1')).z>box(find(thin,'eyewear-rim-1')).z);
 assert.ok(box(find(long,'eyewear-temple-1')).z>box(find(short,'eyewear-temple-1')).z);
 assert.notEqual(find(a,'eyewear-rim-1').material.color.getHex(),find(b,'eyewear-rim-1').material.color.getHex());
 assert.ok(find(dark,'eyewear-lens-1').material.opacity>find(a,'eyewear-lens-1').material.opacity);
});
