import assert from 'node:assert/strict';
import {once} from 'node:events';
import {test} from 'node:test';
import {randomUUID} from 'node:crypto';
import {createGame} from '../server.mjs';
import {collectionLimit,normalizeDesign} from '../public/creations.js';
const design={glasses:5,glassesColor:2,glassesLens:1,frameSizeMorph:10,frameWidthMorph:10,frameThicknessMorph:10,templeLengthMorph:10};
test('linked creator can add distinct glasses to their own visible brand without altering any character; requests validate and remain immutable',async()=>{
 const s=createGame(':memory:').listen(0,'127.0.0.1');await once(s,'listening');const url='http://127.0.0.1:'+s.address().port;
 const guest=async()=>{const r=await fetch(url+'/api/state');return {cookie:r.headers.get('set-cookie').split(';')[0],state:await r.json()};};
 const api=async(g,path,body,status=200)=>{const r=await fetch(url+'/api/'+path,{method:body?'POST':'GET',headers:{Cookie:g.cookie,...(body?{Origin:url,'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});assert.equal(r.status,status,path);return r.json();};
 const call=(who,action,id,asset)=>s.characterAction(who,{category:'brand-item',action,id,asset,expected_revision:0});
 try{
  const a=await guest(),b=await guest(),owner='brand-owner',rival='brand-rival';
  const brand=await api(a,'save-brand',{first:0,last:0,style:1}),other=await api(b,'save-brand',{first:1,last:1,style:0});
  const link=async(g,who)=>{const {code,handle}=await api(g,'character-connect',{action:'pair-code'});assert.equal(s.characterAction(who,{category:'character-link',action:'save',id:handle,expected_revision:0,asset:{schema:1,id:handle,revision:1,code}}).linked,true);};
  assert.equal(call(owner,'list').status,403);await link(a,owner);await link(b,rival);
  for(const shoes of [7,8,9]){const shoeId=randomUUID(),shoe={schema:1,id:shoeId,revision:1,brand:brand.id,slot:'shoes',design:normalizeDesign('shoes',{shoes,shoeColor:0,shoeArchMorph:15})};assert.equal(call(owner,'validate',shoeId,shoe).valid,true);assert.equal(call(owner,'validate',shoeId,{...shoe,design:{...shoe.design,shoeArchMorph:21}}).status,400);}
  const before=call(owner,'list');assert.equal(before.brand.id,brand.id);assert.equal(before.remaining,collectionLimit);
  const id=randomUUID(),asset={schema:1,id,revision:1,brand:brand.id,slot:'glasses',design};
  assert.equal(call(rival,'validate',id,asset).status,400);
  assert.equal(call(owner,'validate',id,{...asset,brand:other.id}).status,400);
  for(const invalid of [{...design,glasses:0},{...design,glasses:4},{...design,frameSizeMorph:21},{...design,label:'unapproved'}])assert.equal(call(owner,'validate',id,{...asset,design:invalid}).status,400);
  assert.equal(call(owner,'validate',id,asset).valid,true);assert.equal(call(owner,'list').items.length,0);
  const saved=call(owner,'save',id,asset);assert.equal(saved.name,'Cherry red Cat-eye glasses');assert.equal(saved.visibility,'brand-collection');
  assert.equal(call(owner,'save',id,asset).asset.id,id);assert.equal(call(owner,'get',id).asset.id,id);assert.equal(call(rival,'get',id).status,404);
  assert.equal(call(owner,'save',id,{...asset,design:{...design,glasses:8}}).status,409);
  const duplicate=randomUUID();assert.equal(call(owner,'save',duplicate,{...asset,id:duplicate}).status,409);
  let aNow=await api(a,'state'),bNow=await api(b,'state');assert.deepEqual(aNow.me.look,a.state.me.look);assert.deepEqual(bNow.me.look,b.state.me.look);
  assert.equal((await api(a,'brand-items?brand='+brand.id)).items[0].id,id);assert.equal((await api(b,'brand-items?brand='+brand.id)).items[0].id,id);
  await api(b,'collect-brand-item',{item:id,collect:true});
  await api(b,'wear-brand-item',{item:id,expectedLook:bNow.me.look,expectedWorn:[]});bNow=await api(b,'state');assert.equal(bNow.me.look.glasses,5);assert.equal(bNow.me.look.glassesColor,2);assert.equal(bNow.creations.worn[0].id,id);
  await api(b,'look',{...bNow.me.look,glassesColor:3});assert.equal((await api(b,'state')).creations.worn.length,0);
  for(let i=0;i<collectionLimit-1;i++){const next=randomUUID(),item={...asset,id:next,design:{...design,frameSizeMorph:i%21,glassesColor:3+Math.floor(i/21)}};assert.equal(call(owner,'save',next,item).asset.id,next);}
  const firstPage=call(owner,'list'),secondPage=s.characterAction(owner,{category:'brand-item',action:'list',page:2,limit:50});assert.equal(firstPage.total,collectionLimit);assert.equal(firstPage.items.length,50);assert.equal(secondPage.items.length,50);assert.equal(new Set([...firstPage.items,...secondPage.items].map(x=>x.asset.id)).size,100);assert.equal(secondPage.totalPages,3);
  assert.equal(call(owner,'list').remaining,0);const extra=randomUUID();assert.equal(call(owner,'validate',extra,{...asset,id:extra,design:{...design,glasses:9}}).status,409);
  assert.equal((await api(a,'brand-items?brand='+brand.id)).total,collectionLimit);
  await api(a,'character-connect',{action:'unlink'});assert.equal(call(owner,'list').status,403);assert.equal(call(owner,'get',id).status,403);
 }finally{await new Promise(r=>s.close(r));}
});
