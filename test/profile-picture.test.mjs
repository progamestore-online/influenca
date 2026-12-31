import test from 'node:test';import assert from 'node:assert/strict';import {createGame} from '../server.mjs';import {defaultShot} from '../public/studio.js';
test('a profile picture is an owned immutable game post, visible to others and removed if its source is deleted',async()=>{
 const s=createGame(':memory:');await new Promise(r=>s.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+s.address().port;
 const guest=async()=>{const r=await fetch(base+'/api/state');return {cookie:r.headers.get('set-cookie').split(';')[0],me:(await r.json()).me};};
 const get=async(g,path)=>{const r=await fetch(base+'/api/'+path,{headers:{Cookie:g.cookie}});return {status:r.status,data:await r.json()};};
 const post=async(g,path,data)=>{const r=await fetch(base+'/api/'+path,{method:'POST',headers:{Cookie:g.cookie,Origin:base,'Content-Type':'application/json'},body:JSON.stringify(data)});return {status:r.status,data:await r.json()};};
 try{const a=await guest(),b=await guest();const recipe={kind:'photo',look:a.me.look,shot:defaultShot,filter:0,effect:0,light:0,caption:0};const made=await post(a,'post',recipe);assert.equal(made.status,201);const id=made.data.id;
 assert.equal((await get(b,'own-post-pictures')).data.posts.length,0);assert.equal((await get(a,'own-post-pictures')).data.posts[0].id,id);assert.equal((await get(b,'avatar?post='+id)).status,404);
 assert.equal((await post(b,'profile-picture',{post:id})).status,403);assert.equal((await post(a,'profile-picture',{post:'seed-mila'})).status,404);assert.equal((await post(a,'profile-picture',{post:id})).status,200);
 assert.equal((await get(a,'state')).data.me.profile_picture,id);assert.equal((await get(b,'state')).data.profiles.find(p=>p.id===a.me.id).profile_picture,id);const avatar=await get(b,'avatar?post='+id);assert.equal(avatar.status,200);assert.deepEqual(avatar.data.recipe.look,a.me.look);
 assert.equal((await post(a,'look',{...a.me.look,hair:3})).status,200);assert.deepEqual((await get(b,'avatar?post='+id)).data.recipe.look,a.me.look,'avatar is from the original post');
 assert.equal((await post(a,'profile-picture',{post:null})).status,200);assert.equal((await get(b,'avatar?post='+id)).status,404);assert.equal((await post(a,'profile-picture',{post:id})).status,200);
 assert.equal((await post(a,'delete',{post:id})).status,200);assert.equal((await get(a,'state')).data.me.profile_picture,null);assert.equal((await get(b,'avatar?post='+id)).status,404);
 }finally{await new Promise(r=>s.close(r));}
});
