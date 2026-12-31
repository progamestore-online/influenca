import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {makeFootwear,makeHandbag,makeEyewear} from '../src/accessories.js';
import {defaultLook,shapeNeutral} from '../public/studio.js';
import {normalizeDesign} from '../public/creations.js';
const size=g=>{g.updateMatrixWorld(true);return new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());};
const check=g=>{g.traverse(o=>{if(o.isMesh){assert.ok(Array.from(o.geometry.attributes.position.array).every(Number.isFinite));}});};
test('independent shoe, bag and glasses styles create finite sculpted geometry and continuous sizing',()=>{
 const scene=new THREE.Group(),small={...defaultLook,shoes:5,shoeWidthMorph:0,bag:1,bagWidthMorph:0,glasses:5,frameSizeMorph:0},big={...small,shoeWidthMorph:20,bagWidthMorph:20,frameSizeMorph:20};
 const a=makeFootwear(scene,[0,.29,0],1,small),b=makeFootwear(scene,[0,.29,0],1,big);assert.ok(size(b).x>size(a).x);
 const c=makeHandbag(scene,[0,1.3,0],small),d=makeHandbag(scene,[0,1.3,0],big);assert.ok(size(d).x>size(c).x);
 const eyeA=new THREE.Group(),eyeB=new THREE.Group();assert.ok(makeEyewear(eyeA,small));assert.ok(makeEyewear(eyeB,big));assert.ok(size(eyeB).x>size(eyeA).x);check(scene);check(eyeA);check(eyeB);
 assert.equal(normalizeDesign('bag',{bag:1,bagColor:1}).bagWidthMorph,shapeNeutral);
 assert.equal(normalizeDesign('shoes',{shoes:1,shoeColor:2}).shoeMaterial,0);
 assert.equal(normalizeDesign('bag',{bag:1,bagColor:1,bagWidthMorph:21}),null);
});

test('round glasses honor a selected dark tint; aviators and ovals have distinct lens heights',()=>{
 const a=new THREE.Group(),b=new THREE.Group(),c=new THREE.Group(),d=new THREE.Group();
 for(const [root,glasses,glassesLens] of [[a,1,1],[b,1,3],[c,7,1],[d,8,1]])assert.ok(makeEyewear(root,{...defaultLook,glasses,glassesLens}));
 const lens=root=>root.children[0].children[0].material;
 assert.ok(lens(a).opacity<lens(b).opacity);
 assert.ok(size(c).y>size(d).y);
 for(const group of [a,b,c,d])check(group);
});
