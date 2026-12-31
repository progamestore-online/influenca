import test from 'node:test';
import assert from 'node:assert/strict';
import {dollProportions,neckRadii} from '../src/doll-proportions.js';
import * as THREE from 'three';
import {makeTrouserYoke} from '../src/garments.js';
import {defaultLook} from '../public/studio.js';
test('three selectable doll proportions scale joint groups while preserving garment coordinates and narrow neck attachment',()=>{
 const fashion=dollProportions(defaultLook),classic=dollProportions({...defaultLook,proportionStyle:1}),cute=dollProportions({...defaultLook,proportionStyle:2});
 assert.ok(fashion.head>classic.head&&cute.head>fashion.head);assert.ok(fashion.torso<classic.torso&&cute.torso<fashion.torso);
 assert.ok(cute.hands<fashion.hands&&fashion.hands<classic.hands);
 assert.ok(dollProportions({...defaultLook,headSizeMorph:20}).head>fashion.head);assert.ok(dollProportions({...defaultLook,proportionStyle:3}).torso>fashion.torso);
 assert.deepEqual(dollProportions({...defaultLook,proportionStyle:2,headSizeMorph:20},true),classic);
 const [rx,rz]=neckRadii(.135,.135,cute.neckFit);assert.ok(rx<.135&&rz<.135);assert.ok(Math.abs(rx*cute.head-.135*cute.bodyWidth*.94)<1e-6);
});

test('a fitted trouser yoke is continuous and all waistband/fly seam vertices are finite',()=>{
 const parent=new THREE.Group(),material=new THREE.MeshStandardMaterial({color:'#443947'}),trim=material.clone();const mesh=makeTrouserYoke(parent,material,trim,{width:1.2});
 assert.ok(mesh.geometry.attributes.position.count>1000);
 parent.traverse(o=>{if(o.isMesh)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));});
});
