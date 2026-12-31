import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {smoothPhotoMesh} from '../src/photo-mesh.js';
import {renderAuthoredLongHair} from '../src/editorial-hair.js';
import {defaultLook,clothes} from '../public/studio.js';
test('photo-only subdivision preserves authored source, finite geometry, UV seams and a bounded triangle budget',()=>{
 for(let hairstyle=0;hairstyle<9;hairstyle++){
  const root=new THREE.Group(),m=renderAuthoredLongHair(root,{...defaultLook,hairstyle}),g=m.geometry;
  const before=g.attributes.position.array.slice(),triangles=g.index.count/3,refined=smoothPhotoMesh(g);
  assert.ok(refined,'supported hair '+hairstyle);assert.equal(refined.index.count/3,triangles*4);
  assert.deepEqual(g.attributes.position.array,before);
  assert.ok(refined.attributes.position.array.every(Number.isFinite));
  assert.ok(refined.attributes.normal.array.every(Number.isFinite));
  assert.equal(refined.attributes.uv.count,refined.attributes.position.count);
  g.computeBoundingBox();refined.computeBoundingBox();
  assert.ok(g.boundingBox.getSize(new THREE.Vector3()).distanceTo(refined.boundingBox.getSize(new THREE.Vector3()))<.15);
  assert.equal(smoothPhotoMesh(g,0),null);
  g.dispose();refined.dispose();m.material.map.dispose();m.material.dispose();
 }
});

test('new licensed couture hairstyles are pre-smoothed and keep all mobile shapes bounded',()=>{
 assert.equal(clothes.hairstyle.length>=13,true);
 for(let hairstyle=9;hairstyle<=12;hairstyle++){
  const root=new THREE.Group(),look={...defaultLook,hairstyle,hairVolumeMorph:20,hairLengthMorph:20,hairShineMorph:20};
  renderAuthoredLongHair(root,look,1.38,.94);let triangles=0;
  for(const m of root.children){assert.ok(m.userData.liveHairSubdivided);triangles+=m.geometry.index.count/3;assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));assert.ok(m.geometry.attributes.normal.array.every(Number.isFinite));assert.equal(m.geometry.attributes.position.count,m.geometry.attributes.uv.count);m.geometry.dispose();m.material.map.dispose();m.material.dispose();}
  assert.ok(triangles<58000,'bounded complete coiffure '+hairstyle+' '+triangles);
 }
});
