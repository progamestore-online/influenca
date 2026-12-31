import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {smoothPhotoMesh} from '../src/photo-mesh.js';
import {renderAuthoredLongHair} from '../src/editorial-hair.js';
import {defaultLook,clothes} from '../public/studio.js';
test('photo-only subdivision preserves authored source, finite geometry, UV seams and a bounded triangle budget',()=>{
 for(let hairstyle=0;hairstyle<clothes.hairstyle.length;hairstyle++){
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
