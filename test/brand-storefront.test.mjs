import assert from 'node:assert/strict';
import {once} from 'node:events';
import {test} from 'node:test';
import {randomUUID} from 'node:crypto';
import {createGame} from '../server.mjs';
import {defaultLook} from '../public/studio.js';
import {designSlots,normalizeDesign,collectionLimit,optionsForDesign} from '../public/creations.js';
test('all fashion slots can be designed by the linked owner, collected privately and tried on without changing coins',async()=>{
 const s=createGame(':memory:').listen(0,'127.0.0.1');await once(s,'listening');const url='http://127.0.0.1:'+s.address().port;
 const guest=async()=>{const r=await fetch(url+'/api/state');return {cookie:r.headers.get('set-cookie').split(';')[0],state:await r.json()};};
 const api=async(g,path,body,status=200)=>{const r=await fetch(url+'/api/'+path,{method:body?'POST':'GET',headers:{Cookie:g.cookie,...(body?{Origin:url,'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});assert.equal(r.status,status,path);return r.json();};
 const a=await guest(),b=await guest(),c=await guest(),owner='fashion-owner';
 try{
  const brand=await api(a,'save-brand',{first:0,last:0,style:1}),{code,handle}=await api(a,'character-connect',{action:'pair-code'});
  assert.equal(s.characterAction(owner,{category:'character-link',action:'save',id:handle,expected_revision:0,asset:{schema:1,id:handle,revision:1,code}}).linked,true);
  const schema=s.characterAction(owner,{category:'brand-item',action:'schema'});assert.deepEqual(Object.keys(schema.slots),Object.keys(designSlots));assert.equal(schema.collectionLimit,collectionLimit);
  const defaults={top:5,bottom:4,shoes:3,bag:1,glasses:5,earrings:3,necklace:2};
  const items=[];
  for(const [slot,kind] of Object.entries(defaults)){
   const design=Object.fromEntries(designSlots[slot].map(k=>[k,defaultLook[k]]));design[slot]=kind;
   const id=randomUUID(),asset={schema:1,id,revision:1,brand:brand.id,slot,design};
   assert.ok(normalizeDesign(slot,design));assert.equal(s.characterAction(owner,{category:'brand-item',action:'validate',id,asset,expected_revision:0}).valid,true);
   const result=s.characterAction(owner,{category:'brand-item',action:'save',id,asset,expected_revision:0});assert.equal(result.asset.id,id);items.push(result.asset);
  }
  assert.ok(!optionsForDesign('earrings').some(x=>[0,5].includes(x.index)));assert.ok(!optionsForDesign('necklace').some(x=>[0,4].includes(x.index)));
  const first=items.find(x=>x.slot==='earrings');assert.equal((await api(b,'state')).creations.collection.length,0);
  await api(b,'collect-brand-item',{item:first.id,collect:true});await api(b,'collect-brand-item',{item:first.id,collect:true});await api(b,'collect-brand-item',{item:first.id,collect:'yes'},400);await api(b,'collect-brand-item',{item:randomUUID(),collect:true},404);
  const saved=await api(b,'state');assert.equal(saved.creations.collection.length,1);assert.equal(saved.creations.collection[0].id,first.id);assert.equal((await api(b,'brand-items?brand='+brand.id)).items.find(x=>x.id===first.id).collected,true);
  assert.equal((await api(a,'state')).creations.collection.length,0);assert.equal((await api(c,'state')).creations.collection.length,0);
  assert.equal(saved.wardrobe.coins,b.state.wardrobe.coins);assert.deepEqual(saved.me.look,b.state.me.look);
  let equipped={look:saved.me.look,worn:saved.creations.worn};
  for(const item of items){
   await api(b,'collect-brand-item',{item:item.id,collect:true});
   equipped=await api(b,'wear-brand-item',{item:item.id,expectedLook:equipped.look,expectedWorn:equipped.worn.map(item=>item.id)});
  }
  const worn=await api(b,'state');assert.equal(worn.me.look.earrings,3);assert.equal(worn.me.look.necklace,2);assert.equal(worn.creations.worn.length,7);assert.equal(worn.wardrobe.coins,b.state.wardrobe.coins);
  await api(b,'collect-brand-item',{item:first.id,collect:false});assert.equal((await api(b,'state')).creations.collection.length,6);assert.equal((await api(b,'state')).me.look.earrings,3);
 }finally{await new Promise(r=>s.close(r));}
});
