import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {makeTop,makeSleeve,makeSkirt} from '../src/garments.js';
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
test('brand garment shaping is finite validated and old designs gain neutral defaults',()=>{
 const old=Object.fromEntries(designSlots.top.filter(key=>!Object.hasOwn(shapeControls,key)).map(key=>[key,0]));
 const next=normalizeDesign('top',old);assert.equal(next.topFitMorph,10);
 assert.equal(normalizeDesign('top',{...old,topFitMorph:21}),null);
 assert.equal(normalizeDesign('top',{...old,topFitMorph:'20'}),null);
 assert.equal(normalizeDesign('top',{...old,topFitMorph:20}).topFitMorph,20);
 assert.equal(normalizeDesign('top',{...old,freeText:'not allowed'}),null);
});
