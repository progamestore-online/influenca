import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {makeTop,makeSleeve,makeSkirt} from '../src/garments.js';
import {topHem} from '../src/clothing-coverage.js';
import {designSlots,normalizeDesign} from '../public/creations.js';
import {shapeControls} from '../public/studio.js';
test('garment meshes contain finite vertices and change cut and drape with poses',()=>{
 const a=new THREE.Group(),mat=new THREE.MeshStandardMaterial({color:'#ad4975'}),trim=new THREE.MeshStandardMaterial({color:'#f9c9dd'});
 const top=makeTop(a,mat,trim,{kind:1,fit:-.5,length:0}),wide=makeTop(a,mat,trim,{kind:1,fit:1,length:1});
 assert.ok(top.geometry.attributes.position.count>1000);
 top.geometry.computeBoundingBox();wide.geometry.computeBoundingBox();
 assert.ok(wide.geometry.boundingBox.max.x>top.geometry.boundingBox.max.x);
 assert.ok(wide.geometry.boundingBox.min.y<top.geometry.boundingBox.min.y);
 const sleeve=makeSleeve(a,mat,trim,[0,2,0],[.3,1.5,.2],{cuff:true,fit:1});
 assert.ok(sleeve.geometry.attributes.position.count>500);
 const skirt=makeSkirt(a,mat,trim,{length:.75,flare:.3,kind:5});const positions=skirt.mesh.geometry.attributes.position;
 const base=Array.from(positions.array);skirt.update(new THREE.Vector3(-.38,.91,.25),new THREE.Vector3(.45,.91,.15));
 assert.notDeepEqual(Array.from(positions.array),base);
 assert.ok(Array.from(positions.array).every(Number.isFinite));
 assert.deepEqual(Array.from(positions.array.slice(0,97*3)),base.slice(0,97*3),'waistband stays anchored');
});
test('top cuts keep the crop coverage and put details above the shortest jacket hem',()=>{
 const cloth=new THREE.MeshStandardMaterial(),trim=new THREE.MeshStandardMaterial();
 const hem=(top,fit,waist)=>{
  const parent=new THREE.Group();
  const mesh=makeTop(parent,cloth,trim,{kind:top,fit,waist,length:-1});
  const p=mesh.geometry.attributes.position,side=30*73+18,front=30*73;
  assert.ok(Math.abs(p.getY(front)-topHem({top,topLengthMorph:0}))<.007);
  for(const detail of parent.children.slice(3)){
   detail.geometry.computeBoundingBox();
   assert.ok(detail.geometry.boundingBox.min.y+detail.position.y>p.getY(front)-.009);
  }
  return {width:p.getX(side),depth:p.getZ(front)};
 };
 const hoodie=hem(6,-1,1.31);
 assert.ok(hoodie.width>.195*1.31,'cropped hem overlaps the midriff across wide-waist, close-fit shapes');
 assert.ok(hoodie.depth>.145);
 assert.ok(hem(8,1,1).width-hem(1,0,1).width>.02);
});
test('skirt cuts have distinct hems and flex to both sides of the pose without a UV seam crease',()=>{
 const cloth=new THREE.MeshStandardMaterial(),trim=new THREE.MeshStandardMaterial();
 const shapes=[3,4,5,6].map(kind=>makeSkirt(new THREE.Group(),cloth,trim,{kind,length:.70}));
 const hem=34*97, side=hem+24;
 const widths=shapes.map(skirt=>skirt.mesh.geometry.attributes.position.getX(side));
 assert.ok(widths[1]<widths[0]&&widths[0]<widths[2]&&widths[2]<widths[3]);
 const skirt=shapes[1],{position,normal}=skirt.mesh.geometry.attributes;
 const neutral=[new THREE.Vector3(-.14,.91,-.024),new THREE.Vector3(.14,.91,.024)];
 skirt.update(...neutral);
 const baseline=new Float32Array(position.array);
 skirt.update(new THREE.Vector3(-.37,1.13,-.34),new THREE.Vector3(.43,1.09,.40));
 assert.ok(position.getX(side)>baseline[side*3]+.20,'right side releases toward raised knee');
 assert.ok(position.getZ(hem)>baseline[hem*3+2]+.25);
 assert.ok(position.getZ(hem+48)<baseline[(hem+48)*3+2]-.19);
 const diagonal=hem+12;
 assert.ok((position.getX(diagonal)+position.getZ(diagonal))*Math.SQRT1_2>.60,'the front-side panel clears the raised knee');
 assert.deepEqual(Array.from(position.array.slice(0,97*3)),Array.from(baseline.slice(0,97*3)));
 for(let row=0;row<=34;row++){
  const first=row*97,last=first+96;
  assert.deepEqual(Array.from(normal.array.slice(first*3,first*3+3)),Array.from(normal.array.slice(last*3,last*3+3)));
 }
 skirt.update(...neutral);
 assert.deepEqual(position.array,baseline);
});
test('skirt hem follows the deformed cloth and returns with the pose',()=>{
 const parent=new THREE.Group(),material=new THREE.MeshStandardMaterial();
 const skirt=makeSkirt(parent,material,material,{kind:5,length:.7});
 const hem=parent.getObjectByName('skirt-hem'),p=hem.geometry.attributes.position;
 const neutral=[new THREE.Vector3(-.14,.91,-.024),new THREE.Vector3(.14,.91,.024)];
 skirt.update(...neutral);const baseline=new Float32Array(p.array);
 skirt.update(new THREE.Vector3(-.37,1.13,-.34),new THREE.Vector3(.43,1.09,.40));
 assert.notDeepEqual(p.array,baseline);
 const cloth=skirt.mesh.geometry.attributes.position;
 for(let col=0;col<=96;col++){
  const h=97+col,c=34*97+col;
  assert.ok(Math.abs(p.getY(h)-cloth.getY(c))<1e-6);
  assert.ok(Math.hypot(p.getX(h)-cloth.getX(c),p.getZ(h)-cloth.getZ(c))<.002);
 }
 assert.ok(Array.from(p.array).every(Number.isFinite));
 skirt.update(...neutral);assert.deepEqual(p.array,baseline);
});
test('brand garment shaping is finite validated and old designs gain neutral defaults',()=>{
 const old=Object.fromEntries(designSlots.top.filter(key=>!Object.hasOwn(shapeControls,key)).map(key=>[key,0]));
 const next=normalizeDesign('top',old);assert.equal(next.topFitMorph,10);
 assert.equal(normalizeDesign('top',{...old,topFitMorph:21}),null);
 assert.equal(normalizeDesign('top',{...old,topFitMorph:'20'}),null);
 assert.equal(normalizeDesign('top',{...old,topFitMorph:20}).topFitMorph,20);
 assert.equal(normalizeDesign('top',{...old,freeText:'not allowed'}),null);
});
