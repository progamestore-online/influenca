import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import data from '../src/character-data/vroid-head.js';import {deformVroid,makeVroidHead} from '../src/vroid-face.js';import {clothes,defaultLook,storedPhotoLook} from '../public/studio.js';import {legSurface,fittedSkinLeg} from '../src/leg-mesh.js';
test('actual CC0 VRoid head is a separate authored model with expression targets and all existing options preserved',()=>{
 assert.equal(data.count,2054);assert.equal(clothes.faceModel[0][0],'Anime sculpt');assert.equal(clothes.faceModel[1][0],'Editorial sculpt');assert.equal(clothes.faceModel[2][0],'Anime rig');assert.equal(storedPhotoLook({}).faceModel,1);
 const a=deformVroid(defaultLook,{}),b=deformVroid({...defaultLook,smileMorph:20,eyeWidthMorph:20,mouthOpenMorph:20},{});assert.equal(a.length,2054*3);assert.notDeepEqual(a,b);
 for(const value of [0,10,20]){const look={...defaultLook,...Object.fromEntries(Object.keys(defaultLook).filter(k=>k.endsWith('Morph')).map(k=>[k,value])),faceModel:2};const root=new THREE.Group();makeVroidHead(root,look,{});for(const m of root.children){assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));assert.ok(m.geometry.attributes.normal.array.every(Number.isFinite));}assert.ok(root.getObjectByName('vroid-authored-5'));assert.ok(root.getObjectByName('vroid-independent-neck'));}
});
test('continuous exposed knee has normalized weights, connected ring topology and bends with the existing joint',()=>{
 const g=legSurface([0,1.58,0],[.03,.91,0],[.05,.29,.07],.125,.055),w=g.attributes.skinWeight;
 assert.equal(g.attributes.position.count,55*32);assert.equal(g.index.count,54*32*6);assert.ok(g.attributes.position.array.every(Number.isFinite));
 for(let i=0;i<w.count;i++)assert.ok(Math.abs(w.getX(i)+w.getY(i)-1)<1e-6);
 const root=new THREE.Group(),parent=new THREE.Group(),thigh=new THREE.Group(),knee=new THREE.Group();root.add(parent);parent.add(thigh);thigh.add(knee);knee.position.set(.03,.91,0);
 const mesh=fittedSkinLeg(parent,new THREE.MeshStandardMaterial(),root,thigh,knee,[0,1.58,0],[.03,.91,0],[.05,.29,.07],.125,.055),last=mesh.geometry.attributes.position.count-1;
 const rest=new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes.position,last);knee.rotation.x=.7;root.updateMatrixWorld(true);mesh.skeleton.update();const moved=mesh.applyBoneTransform(last,rest.clone());assert.ok(rest.distanceTo(moved)>.15);
});
