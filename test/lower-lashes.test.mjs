import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {makeEditorialHead} from '../src/editorial-face.js';
import {defaultLook,defaultShot,shapeGroups,clothes} from '../public/studio.js';
test('lower lashes have independently fitted material, density, style, curl, length, fan and liner',()=>{
 const build=edits=>{const root=new THREE.Group();makeEditorialHead(root,{...defaultLook,...edits},defaultShot);return root;};
 const a=build({lowerLashMorph:3,lowerLashDensityMorph:3}),b=build({lowerLashMorph:20,lowerLashDensityMorph:20,lowerLashStyle:3,lowerLashColor:4,lowerLashCurlMorph:20}),c=build({lashStyle:6,lowerLashStyle:3}),d=build({lowerLashStyle:5}),e=build({lashStyle:6});
 const upper=g=>g.getObjectByName('editorial-eyelashes'),lower=g=>g.getObjectByName('editorial-lower-lashes');
 assert.deepEqual(upper(a).geometry.attributes.position.array,upper(b).geometry.attributes.position.array);
 assert.notDeepEqual(lower(a).geometry.attributes.position.array,lower(b).geometry.attributes.position.array);
 assert.ok(lower(b).geometry.attributes.position.count>lower(a).geometry.attributes.position.count);
 assert.notEqual(lower(a).material.color.getHex(),lower(b).material.color.getHex());
 assert.ok(lower(c));assert.equal(upper(c),undefined);assert.ok(upper(d));assert.equal(lower(d),undefined);assert.equal(lower(e),undefined);
 for(const root of [a,b,c])assert.ok(lower(root).geometry.attributes.position.array.every(Number.isFinite));
 assert.equal(Object.keys(shapeGroups['Lower lashes']).length,6);assert.equal(clothes.lowerLashStyle.length,6);
});
