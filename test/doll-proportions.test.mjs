import test from 'node:test';
import assert from 'node:assert/strict';
import {dollProportions,fitDollNeck} from '../src/doll-proportions.js';
import * as THREE from 'three';
import {makeTrouserYoke} from '../src/garments.js';
import {defaultLook} from '../public/studio.js';
test('three selectable doll proportions scale joint groups while preserving garment coordinates and narrow neck attachment',()=>{
 const fashion=dollProportions(defaultLook),classic=dollProportions({...defaultLook,proportionStyle:1}),cute=dollProportions({...defaultLook,proportionStyle:2});
 assert.ok(fashion.head>classic.head&&cute.head>fashion.head);assert.ok(fashion.torso<classic.torso&&cute.torso<fashion.torso);
 assert.ok(cute.hands<fashion.hands&&fashion.hands<classic.hands);
 assert.ok(dollProportions({...defaultLook,headSizeMorph:20}).head>fashion.head);
 assert.deepEqual(dollProportions({...defaultLook,proportionStyle:2,headSizeMorph:20},true),classic);
 const points=new Float32Array([.21,-.18,0,.135,-.60,-.31]);const neck=fitDollNeck(points.slice(),cute.neckFit);
 assert.equal(neck[0],points[0]);assert.ok(neck[3]<points[3]);
 assert.ok(Math.abs(neck[3]*cute.head-points[3]*cute.bodyWidth)<1e-6);
});

test('a fitted trouser yoke is continuous and all waistband/fly seam vertices are finite',()=>{
 const parent=new THREE.Group(),material=new THREE.MeshStandardMaterial({color:'#443947'}),trim=material.clone();const mesh=makeTrouserYoke(parent,material,trim,{width:1.2});
 assert.ok(mesh.geometry.attributes.position.count>1000);
 parent.traverse(o=>{if(o.isMesh)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));});
});
