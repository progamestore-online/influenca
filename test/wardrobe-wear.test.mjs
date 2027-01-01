import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {test} from 'node:test';
import {createGame} from '../server.mjs';
import {designSlots} from '../public/creations.js';
import {defaultLook,defaultShot} from '../public/studio.js';

test('wear rejects stale look and worn metadata without overwriting current changes',async()=>{
 const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');
 const origin='http://127.0.0.1:'+server.address().port;
 try{
  const cookie=(await fetch(origin+'/api/state')).headers.get('set-cookie').split(';')[0];
  const call=async(path,body,status=200)=>{const r=await fetch(origin+'/api/'+path,{method:body?'POST':'GET',headers:{cookie,origin,'content-type':'application/json'},body:body&&JSON.stringify(body)});assert.equal(r.status,status);return r.json();};
  await call('save-brand',{first:0,last:0,style:0});
  const design={...Object.fromEntries(designSlots.top.map(key=>[key,defaultLook[key]])),top:1};
  const {id}=await call('design-item',{slot:'top',design});
  const worn=await call('wear-item',{item:id,expectedLook:defaultLook,expectedWorn:[]});
  const stale=await call('wear-item',{item:'shoes:0',expectedLook:defaultLook,expectedWorn:[]},409);
  assert.doesNotMatch(stale.error,/another device/i);
  await call('wear-item',{item:'shoes:0',expectedLook:worn.look,expectedWorn:[]},409);
  const current=await call('state?page=outfits');
  assert.deepEqual(current.me.look,worn.look);assert.equal(current.creations.worn[0].id,id);
  const success=await call('wear-item',{item:'shoes:0',expectedLook:current.me.look,expectedWorn:[id]});
  assert.equal(success.look.top,design.top);assert.equal(success.worn[0].id,id);
 }finally{await new Promise(resolve=>server.close(resolve));}
});

test('exact post tags support private previews and explicit revision-checked wear for owned items',async()=>{
 const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');
 const origin='http://127.0.0.1:'+server.address().port;
 async function guest(){
  const response=await fetch(origin+'/api/state');
  return response.headers.get('set-cookie').split(';')[0];
 }
 async function api(cookie,path,body,status=200){
  const response=await fetch(origin+'/api/'+path,{method:body?'POST':'GET',headers:{cookie,...(body?{origin,'content-type':'application/json'}:{})},body:body&&JSON.stringify(body)});
  assert.equal(response.status,status,path);
  return response.json();
 }
 const equip=(cookie,item,expectedLook,expectedWorn=[],status=200)=>api(cookie,'wear-item',{item,expectedLook,expectedWorn},status);
 try{
  const author=await guest(),viewer=await guest();
  const brand=await api(author,'save-brand',{first:0,last:0,style:0});
  const design={...Object.fromEntries(designSlots.top.map(key=>[key,defaultLook[key]])),top:1,topColor:2,topFitMorph:13};
  const {id:item}=await api(author,'design-item',{slot:'top',design});
  const {look}=await equip(author,item,defaultLook);
  const {id:post}=await api(author,'post',{kind:'photo',look,shot:defaultShot,light:0,filter:0,effect:0,caption:0,tagItems:true},201);
  const readPost=()=>api(viewer,`state?page=post&profile=${post}`).then(result=>result.posts[0].recipe);
  const snapshot=await readPost();
  let duplicate;
  for(let count=0;count<13;count++)duplicate=(await api(author,'design-item',{slot:'top',design})).id;
  assert.ok(!(await api(viewer,`brand-items?brand=${brand.id}`)).items.some(entry=>entry.id===item));

  const active={...defaultLook,hairstyle:2,lipColor:3,headSizeMorph:15};
  const pet={species:'Cat',breed:'Shorthair',name:'Mochi',coat:'Cream',pattern:'Solid',size:'Small',accessory:'None'};
  await api(viewer,'look',active);await api(viewer,'pet',{pet,revision:0});
  const outfit=randomUUID();await api(viewer,'outfits',{id:outfit,name:'My look',look:active,revision:0});
  const before=(await api(viewer,'outfits')).outfits;
  const exact=`wardrobe-item?item=${item}&post=${post}`;
  const preview=await api(viewer,exact);
  assert.equal(preview.item.id,item);assert.deepEqual(preview.item.design,design);assert.equal(preview.item.owned,false);
  assert.deepEqual(preview.petProfile.pet,pet);
  await api(viewer,`wardrobe-item?item=${duplicate}&post=${post}`,null,404);
  await equip(viewer,item,active,[],403);
  await api(viewer,'wear-brand-item',{item,expectedLook:active,expectedWorn:[]},403);
  await equip(viewer,'top:6',active,[],403);
  assert.deepEqual((await api(viewer,'state')).me.look,active);

  await api(viewer,'collect-brand-item',{item,collect:true});await api(viewer,'collect-brand-item',{item,collect:true});
  assert.equal((await api(viewer,exact)).item.owned,true);
  await equip(viewer,item,defaultLook,[],409);
  await api(viewer,'wear-item',{item,expectedLook:active,expectedWorn:[],lipColor:0},400);
  const worn=await equip(viewer,item,active);
  assert.deepEqual(worn.look,{...active,...design});assert.deepEqual(worn.worn.map(entry=>entry.id),[item]);
  assert.equal((await api(viewer,'state')).wardrobe.coins,250);
  await equip(viewer,'top:0',worn.look,[],409);
  const standard=await equip(viewer,'top:0',worn.look,[item]);
  assert.deepEqual(standard.look,{...worn.look,top:0});assert.deepEqual(standard.worn,[]);
  await api(viewer,'buy',{key:'top',index:6});await api(viewer,'buy',{key:'top',index:6});
  const bought=await equip(viewer,'top:6',standard.look);
  assert.deepEqual(bought.look,{...standard.look,top:6});
  assert.equal((await api(viewer,'state')).wardrobe.coins,205);

  await api(author,'retire-brand-item',{item,retired:true});
  await api(viewer,exact,null,404);
  assert.equal((await api(viewer,`wardrobe-item?item=${item}`)).item.retired,true);
  const ownedRetired=await equip(viewer,item,bought.look);
  await api(viewer,'collect-brand-item',{item,collect:false});
  await equip(viewer,item,ownedRetired.look,[item],404);
  await api(viewer,'collect-brand-item',{item,collect:true},404);
  assert.deepEqual((await api(viewer,'state?page=outfits')).petProfile,{pet,revision:1});
  assert.deepEqual((await api(viewer,'outfits')).outfits,before);
  assert.deepEqual(await readPost(),snapshot);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
