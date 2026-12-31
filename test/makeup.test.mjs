import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {makeEditorialHead} from '../src/editorial-face.js';
import {defaultLook,defaultShot} from '../public/studio.js';
import {createGame} from '../server.mjs';
test('fitted doll eyes, winged liner and vertex lip gloss remain finite under face morphs and can be removed independently',()=>{
 const build=edits=>{const group=new THREE.Group();makeEditorialHead(group,{...defaultLook,...edits},defaultShot);return group;};
 const a=build({}),b=build({eyeWidthMorph:20,eyeTiltMorph:0,noseWidthMorph:0,upperLipMorph:20,lipGlossMorph:0,eyeLiner:3,eyeShadow:5,blush:4}),c=build({eyeWidthMorph:0,eyeTiltMorph:20,lipGlossMorph:20,eyeLiner:2});
 for(const g of [a,b,c]){
  for(const name of ['fashion-eye-0','fashion-eye-1']){const mesh=g.getObjectByName(name);assert.ok(mesh);assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));assert.ok(mesh.geometry.index.count>1000);}
  const skin=g.children.find(o=>o.userData.photoRetouch==='skin');assert.ok(skin.geometry.attributes.lipGloss.array.every(Number.isFinite));
 }
 const gloss=g=>g.children.find(o=>o.userData.photoRetouch==='skin').geometry.attributes.lipGloss.array;
 assert.ok(gloss(a).some(x=>x>0));assert.ok(gloss(b).every(x=>x===0));assert.ok(Math.max(...gloss(c))>Math.max(...gloss(a)));
 assert.ok(a.getObjectByName('editorial-eyeliner-0'));assert.equal(b.getObjectByName('editorial-eyeliner-0'),undefined);
 assert.notDeepEqual(a.getObjectByName('fashion-eye-0').geometry.attributes.position.array,c.getObjectByName('fashion-eye-0').geometry.attributes.position.array);
});
test('makeup controls use safe inherited defaults, persist and reject invalid options in browser and linked MCP',async()=>{
 const s=createGame(':memory:');await new Promise(r=>s.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+s.address().port;
 const r=await fetch(base+'/api/state'),cookie=r.headers.get('set-cookie').split(';')[0],initial=(await r.json()).me.look;
 const post=async(path,data)=>{const r=await fetch(base+'/api/'+path,{method:'POST',headers:{Cookie:cookie,Origin:base,'Content-Type':'application/json'},body:JSON.stringify(data)});return {status:r.status,data:await r.json()};};
 try{
  assert.equal(initial.eyeShadow,0);assert.equal(initial.eyeLiner,0);assert.equal(initial.lipGlossMorph,10);
  const look={...initial,eyeShadow:3,eyeLiner:2,lipGlossMorph:20,blushStrengthMorph:12};
  assert.equal((await post('look',look)).status,200);
  for(const change of [{eyeShadow:60},{eyeLiner:99},{lipGlossMorph:21}])assert.equal((await post('look',{...look,...change})).status,400);
  const user='makeup-test-owner';const pair=await post('character-connect',{action:'pair-code'}),{code,handle}=pair.data;
  const linked=s.characterAction(user,{category:'character-link',action:'save',id:handle,expected_revision:0,asset:{schema:1,id:handle,revision:1,code}});assert.equal(linked.linked,true);
  const d=s.characterAction(user,{category:'character',action:'get',id:handle});assert.equal(d.asset.look.eyeShadow,3);assert.equal(d.asset.look.lipGlossMorph,20);
  const schema=s.characterAction(user,{category:'character',action:'schema'});assert.ok(schema.options.eyeLiner);assert.ok(schema.sliders.lipGlossMorph);
 }finally{await new Promise(r=>s.close(r));}
});
