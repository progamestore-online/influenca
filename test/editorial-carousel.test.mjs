import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {createGame} from '../server.mjs';
import {defaultLook} from '../public/studio.js';

test('editorial photos are bounded, canonical, immutable and preserve single-photo posts',async()=>{
 const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 const guest=async()=>{const r=await fetch(base+'/api/state');return {cookie:r.headers.get('set-cookie').split(';')[0],state:await r.json()};};
 const call=async(cookie,path,data)=>{const r=await fetch(base+'/api/'+path,{method:data?'POST':'GET',headers:{cookie,...(data?{origin:base,'content-type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});return {status:r.status,data:await r.json()};};
 try{
  const a=await guest(),b=await guest(),id=randomUUID(),look={...defaultLook,top:2};
  assert.equal((await call(a.cookie,'outfits',{id,name:'My look',look,revision:0})).status,200);
  const photo={look,shot:{pose:0,frame:0},filter:0,effect:0,light:0,outfitId:id,outfitRevision:1};
  const second={...photo,shot:{pose:1,frame:1}};
  const post={...photo,kind:'photo',caption:0,requestId:randomUUID()};
  for(const photos of [[],[photo],Array(5).fill(photo),[photo,{...second,filter:999}],[photo,{...second,look:{...look,top:3}}]])assert.notEqual((await call(a.cookie,'post',{...post,photos})).status,201);
  assert.notEqual((await call(b.cookie,'post',{...post,photos:[photo,second]})).status,201);
  const result=await call(a.cookie,'post',{...post,photos:[photo,second]});assert.equal(result.status,201);
  assert.equal((await call(a.cookie,'post',{...post,photos:[photo,second]})).data.id,result.data.id);
  const saved=(await call(a.cookie,'state')).data.posts.find(p=>p.id===result.data.id).recipe;
  assert.equal(saved.photos.length,2);assert.equal(saved.photos[1].shot.pose,1);assert.deepEqual(saved.look,saved.photos[0].look);
  const four=await call(a.cookie,'post',{...post,requestId:randomUUID(),photos:[photo,second,photo,second]});assert.equal(four.status,201);
  assert.equal((await call(a.cookie,'state')).data.posts.find(p=>p.id===four.data.id).recipe.photos.length,4);
  const legacy=await call(a.cookie,'post',{...post,requestId:randomUUID()});assert.equal(legacy.status,201);
  assert.equal((await call(a.cookie,'state')).data.posts.find(p=>p.id===legacy.data.id).recipe.photos,undefined);
 }finally{await new Promise(done=>server.close(done));}
});
