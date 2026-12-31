import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {makeEditorialHead} from '../src/editorial-face.js';
import {defaultLook,defaultShot,storedPhotoLook} from '../public/studio.js';
import donor from '../src/character-data/anime-head-delta.js';
test('licensed anime donor is compact, bounded, selectable and preserves every existing facial mesh and custom control',()=>{
 const delta=new Int16Array(Uint8Array.from(atob(donor.z),c=>c.charCodeAt(0)).buffer);
 assert.equal(delta.length,donor.count);assert.ok(delta.filter(v=>v!==0).length>1500);assert.ok(delta.every(v=>Math.abs(v)<=220));
 const build=look=>{const root=new THREE.Group(),face=makeEditorialHead(root,{...defaultLook,...look},defaultShot,.8);return {root,face};};
 const anime=build({faceModel:0}),editorial=build({faceModel:1}),modified=build({faceModel:0,eyeWidthMorph:20,lipGlossMorph:20,noseWidthMorph:0,lashStyle:2});
 assert.equal(anime.face.p.length,editorial.face.p.length);assert.notDeepEqual(anime.face.p,editorial.face.p);assert.notDeepEqual(anime.face.p,modified.face.p);
 for(const {root} of [anime,editorial,modified]){for(const name of ['fashion-eye-0','fashion-eye-1','editorial-eyelashes','editorial-lower-lashes'])assert.ok(root.getObjectByName(name));root.traverse(m=>{if(m.isMesh)assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));});}
});

test('legacy photo recipes keep the prior face and classic proportions when new controls are absent',()=>{const old={top:0,hairstyle:0};assert.deepEqual(storedPhotoLook(old),{...old,proportionStyle:1,faceModel:1});assert.equal(storedPhotoLook({proportionStyle:0,faceModel:0}).faceModel,0);assert.equal(old.faceModel,undefined);});
