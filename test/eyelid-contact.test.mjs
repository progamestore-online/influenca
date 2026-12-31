import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {deformVroid,vroidEyelidRims,makeVroidHead} from '../src/vroid-face.js';import data from '../src/character-data/vroid-head.js';import {faceSurface} from '../src/editorial-brows.js';import {defaultLook} from '../public/studio.js';
const unpack=x=>Array.from(new Uint16Array(Uint8Array.from(atob(x),c=>c.charCodeAt(0)).buffer));const skinIndices=data.indices.filter(p=>p.material===7).flatMap(p=>unpack(p.indices));
test('VRoid lash roots follow the visible deformed lid on both sides and across eye shape and expressions',()=>{
 const looks=[defaultLook,{...defaultLook,eyeWidthMorph:20,eyeHeightMorph:0,eyeTiltMorph:20,eyeSpacingMorph:20},{...defaultLook,eyeWidthMorph:0,eyeHeightMorph:20,eyeTiltMorph:0,eyeSpacingMorph:0},{...defaultLook,squintMorph:20},{...defaultLook,squintMorph:0}];let prior;
 for(const look of looks){const p=deformVroid(look,{}),r=vroidEyelidRims(p),skin=faceSurface(p,skinIndices);assert.equal(r.length,2);
  for(const side of r)for(const part of ['upper','lower']){const points=side[part];assert.ok(points.length>10);assert.ok(points.every(q=>q.fitted&&q.p.every(Number.isFinite)));let hit=0;for(const q of points){const [x,y,z]=q.p,d=skin(x,y,-Infinity);if(Number.isFinite(d)){hit++;assert.ok(Math.abs(z-d)<.001);}}assert.ok(hit/points.length>.85,`${part}: skin contact ${hit}/${points.length}`);}
  if(prior)assert.notDeepEqual(r,prior);prior=r;
  const root=new THREE.Group();makeVroidHead(root,{...look,lashLengthMorph:20,lowerLashMorph:20},{});for(const key of ['editorial-eyelashes','editorial-lower-lashes'])assert.ok(root.getObjectByName(key).geometry.attributes.position.array.every(Number.isFinite));
 }
});
test('nail polish does not modify original lip materials on the Anime rig',()=>{const make=n=>{let root=new THREE.Group();makeVroidHead(root,{...defaultLook,nails:n,lipColor:0},{});return ['vroid-lip-upper','vroid-lip-lower'].map(k=>root.getObjectByName(k).material.color.getHex())};assert.deepEqual(make(0),make(3));});
