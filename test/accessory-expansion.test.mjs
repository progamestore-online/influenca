import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {build} from 'esbuild';
import {writeFile,unlink} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
const output=new URL('../.accessory-test-'+randomUUID()+'.mjs',import.meta.url);
const bundle=await build({entryPoints:['src/render3d.js'],bundle:true,platform:'node',format:'esm',packages:'external',write:false,logLevel:'silent'});
await writeFile(output,bundle.outputFiles[0].contents);
globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}})})};
const {createCharacter}=await import(output.href);
await unlink(output);
import {clothes,defaultLook,defaultShot} from '../public/studio.js';
import {normalizeDesign} from '../public/creations.js';

function product(slot,style,extra={}) {
 const scene=new THREE.Scene();
 createCharacter(scene,{...defaultLook,[slot]:style,...extra},defaultShot,slot);
 const result=[]; scene.traverse(o=>{if(o.isMesh&&o.userData.productSlot===slot)result.push(o)});
 return result;
}
test('new jewelry preserves legacy IDs and works in brand designs',()=>{
 assert.equal(clothes.earrings[5][0],'None'); assert.equal(clothes.necklace[4][0],'None');
 for(const [slot,ids] of [['earrings',[6,7]],['necklace',[5,6]]]) for(const id of ids){
  assert.equal(normalizeDesign(slot,{[slot]:id,[slot==='earrings'?'earringColor':'necklaceColor']:0})[slot],id);
  const meshes=product(slot,id); assert.ok(meshes.length>0);
  for(const mesh of meshes) for(const value of mesh.geometry.attributes.position.array) assert.ok(Number.isFinite(value));
 }
 assert.notEqual(product('earrings',6).length,product('earrings',7).length);
 assert.notDeepEqual(product('necklace',5).map(m=>m.geometry.type),product('necklace',6).map(m=>m.geometry.type));
});
test('hair accessory IDs append after the existing none choice',()=>{
 assert.deepEqual(clothes.headwear.slice(6).map(x=>x[0]),['None','Pearl hair pins','Star hair clip']);
 for(const headwear of [7,8]) assert.doesNotThrow(()=>createCharacter(new THREE.Scene(),{...defaultLook,headwear},defaultShot));
});


