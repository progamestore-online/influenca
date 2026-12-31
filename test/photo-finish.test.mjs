import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../server.mjs';
import {defaultShot} from '../public/studio.js';

test('only approved still-photo finishes are persisted and original photo/clip recipes remain unchanged',async()=>{
 const s=createGame(':memory:');await new Promise(r=>s.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+s.address().port;
 const guest=async()=>{const r=await fetch(base+'/api/state');return {cookie:r.headers.get('set-cookie').split(';')[0],me:(await r.json()).me};};
 const get=async(g,path)=>{const r=await fetch(base+'/api/'+path,{headers:{Cookie:g.cookie}});return {status:r.status,data:await r.json()};};
 const post=async(g,path,data)=>{const r=await fetch(base+'/api/'+path,{method:'POST',headers:{Cookie:g.cookie,Origin:base,'Content-Type':'application/json'},body:JSON.stringify(data)});return {status:r.status,data:await r.json()};};
 try{
  const a=await guest(),b=await guest();
  const recipe={kind:'photo',look:a.me.look,shot:defaultShot,filter:0,effect:0,light:0,caption:0};
  for(const finish of ['Magazine finish',2,-1,null])assert.equal((await post(a,'post',{...recipe,finish})).status,400);
  assert.equal((await post(a,'post',{...recipe,kind:'clip',finish:1})).status,400);
  const old=await post(a,'post',recipe),natural=await post(a,'post',{...recipe,finish:0}),magazine=await post(a,'post',{...recipe,finish:1}),clip=await post(a,'post',{...recipe,kind:'clip'});
  for(const r of [old,natural,magazine,clip])assert.equal(r.status,201);
  assert.equal((await post(b,'follow',{target:a.me.id,active:true})).status,200);
  const recipes=new Map((await get(b,'state?page=following')).data.posts.map(p=>[p.id,p.recipe]));
  assert.equal(recipes.get(old.data.id).style.finish,undefined);
  assert.equal(recipes.get(natural.data.id).style.finish,'Natural photo');
  assert.equal(recipes.get(magazine.data.id).style.finish,'Magazine finish');
  assert.equal(recipes.get(clip.data.id).style.finish,undefined);
  assert.deepEqual(recipes.get(magazine.data.id).look,a.me.look);
 }finally{await new Promise(r=>s.close(r));}
});
