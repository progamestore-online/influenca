import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {makeEditorialHead} from '../src/editorial-face.js';
import {renderAuthoredLongHair} from '../src/editorial-hair.js';
import {editorialBodice,editorialCoat} from '../src/garments.js';
import {defaultLook,defaultShot} from '../public/studio.js';
test('authored face, eyes and hair render finite mesh topology and preserve continuous shape changes',()=>{
 const a=new THREE.Group(),b=new THREE.Group();const first=makeEditorialHead(a,defaultLook,defaultShot);const modified=makeEditorialHead(b,{...defaultLook,eyeWidthMorph:20,noseWidthMorph:0,mouthWidthMorph:0},defaultShot);
 assert.notDeepEqual(first.p,modified.p);assert.notDeepEqual(first.eyes,modified.eyes);assert.ok(first.p.length>1000);const mesh=a.children.find(x=>x.isMesh);let neckVerts=0;for(let i=0;i<mesh.geometry.attributes.position.count;i++){const p=mesh.geometry.attributes.position;if(p.getY(i)<-.60){neckVerts++;assert.ok(Math.abs(p.getX(i))<=.16,'neck must not flare into shoulder');}}assert.ok(neckVerts>20);
 const hair=renderAuthoredLongHair(a,defaultLook);assert.ok(hair.geometry.attributes.uv.count>1000);assert.ok(hair.material.map.image.data.length>0);
 for(const group of [a,b])group.traverse(x=>{if(x.isMesh)assert.ok(Array.from(x.geometry.attributes.position.array).every(Number.isFinite));});
});
test('couture bodice and open coat change fit without breaking topology',()=>{
 const parent=new THREE.Group(),mat=new THREE.MeshStandardMaterial({color:'#dc78a1'}),skin=mat.clone(),trim=mat.clone();
 const bodice=editorialBodice(parent,mat,trim,skin,{fit:0}),wide=editorialBodice(parent,mat,trim,skin,{fit:1});
 bodice.computeBoundingBox();wide.computeBoundingBox();assert.ok(wide.boundingBox.max.x>bodice.boundingBox.max.x);
 const coat=editorialCoat(parent,mat,trim,{fit:1,length:1});assert.ok(coat.geometry.attributes.position.count>2000);assert.ok(Array.from(coat.geometry.attributes.position.array).every(Number.isFinite));
});

test('lash length, density and brow thickness, fullness change independent 3D geometry',()=>{
 const build=look=>{const group=new THREE.Group();makeEditorialHead(group,{...defaultLook,...look},defaultShot);return group;};const a=build({lashLengthMorph:2,lashDensityMorph:2,browThicknessMorph:2,browDensityMorph:2}),b=build({lashLengthMorph:18,lashDensityMorph:18,browThicknessMorph:18,browDensityMorph:18});
 const find=(g,name)=>g.getObjectByName(name).geometry;const lashesA=find(a,'editorial-eyelashes'),lashesB=find(b,'editorial-eyelashes');assert.ok(lashesB.attributes.position.count>lashesA.attributes.position.count);lashesA.computeBoundingBox();lashesB.computeBoundingBox();assert.ok(lashesB.boundingBox.max.y>lashesA.boundingBox.max.y);assert.ok(find(b,'eyebrow-hairs').attributes.position.count>find(a,'eyebrow-hairs').attributes.position.count);assert.notDeepEqual(find(a,'eyebrow-shape').attributes.position.array,find(b,'eyebrow-shape').attributes.position.array);
 for(const name of ['editorial-eyelashes','eyebrow-hairs','eyebrow-shape'])assert.ok(Array.from(find(b,name).attributes.position.array).every(Number.isFinite));const none=build({lashStyle:6,browShape:7});assert.equal(none.getObjectByName('editorial-eyelashes'),undefined);assert.equal(none.getObjectByName('eyebrow-shape'),undefined);
});
