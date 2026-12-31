import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createGame} from '../server.mjs';
import {defaultLook,defaultShot,fashionPoses,neutralPose} from '../public/studio.js';

test('pet profiles are optional, private, validated and revision protected',async()=>{
  const server=createGame(':memory:').listen(0,'127.0.0.1');
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  const guest=async()=>{const response=await fetch(base+'/api/state');return response.headers.get('set-cookie').split(';')[0];};
  const request=async(cookie,pet)=>{
    const response=await fetch(base+'/api/pet',{method:pet?'POST':'GET',headers:{cookie,...(pet?{origin:base,'content-type':'application/json'}:{})},...(pet?{body:JSON.stringify(pet)}:{})});
    return {status:response.status,body:await response.json()};
  };
  try{
    const alice=await guest(),bob=await guest();
    const pet={species:'Cat',breed:'Shorthair',name:'Mochi',coat:'Cream',pattern:'Solid',size:'Small',accessory:'Collar'};
    assert.deepEqual((await request(alice)).body,{pet:null,revision:0});
    assert.equal((await request(alice,{pet,revision:0})).status,200);
    assert.deepEqual((await request(alice)).body,{pet,revision:1});
    assert.deepEqual((await request(bob)).body,{pet:null,revision:0});
    assert.equal((await request(alice,{pet,revision:0})).status,409);
    assert.equal((await request(alice,{pet:{...pet,name:'arbitrary text'},revision:1})).status,400);
    assert.equal((await request(alice,{pet:{...pet,breed:'Pug'},revision:1})).status,400);
    assert.equal((await request(alice,{pet:null,revision:1})).status,200);
    assert.deepEqual((await request(alice)).body,{pet:null,revision:2});
    assert.equal((await request(alice,{pet,revision:0})).status,409);
  }finally{await new Promise(resolve=>server.close(resolve));}
});

test('pet snapshots are opt in, immutable, and reject stale revisions',async()=>{
 const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 try{
  const state=await fetch(base+'/api/state'),cookie=state.headers.get('set-cookie').split(';')[0];
  const call=async(path,data)=>{const r=await fetch(base+'/api/'+path,{method:data?'POST':'GET',headers:{cookie,...(data?{origin:base,'content-type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});return {status:r.status,data:await r.json()};};
  const pet={species:'Dog',breed:'Pug',name:'Coco',coat:'Brown',pattern:'Solid',size:'Small',accessory:'Bandana'};
  const recipe={kind:'photo',look:defaultLook,shot:defaultShot,filter:0,effect:0,light:0,caption:0};
  await call('pet',{pet,revision:0});
  const feet={position:'feet',pose:'camera'};
  const lap={position:'lap',pose:'sitting'};
  const seated={...defaultShot,pose:3,motion:0,manual:{...neutralPose(),...fashionPoses[0].joints}};
  assert.equal((await call('post',{...recipe,petCapture:feet})).status,400);
  assert.equal((await call('post',{...recipe,petRevision:1,petCapture:null})).status,400);
  assert.equal((await call('post',{...recipe,petRevision:1,petCapture:lap})).status,400);
  assert.equal((await call('post',{...recipe,petRevision:1,petCapture:feet})).status,201);
  assert.equal((await call('post',{...recipe,shot:seated,petRevision:1,petCapture:lap})).status,201);
  await call('pet',{pet:{...pet,coat:'Grey'},revision:1});
  assert.equal((await call('post',{...recipe,petRevision:1})).status,409);
  assert.equal((await call('post',recipe)).status,201);
  assert.equal((await call('post',{...recipe,shot:{...seated,motion:6},kind:'clip',petRevision:2,petCapture:lap})).status,400);
  assert.equal((await call('post',{...recipe,kind:'clip',petRevision:2})).status,201);
  await call('pet',{pet:null,revision:2});
  const posts=(await call('state?page=profile')).data.posts;
  assert.ok(posts.some(post=>post.recipe?.style?.pet?.coat==='Brown'&&post.recipe.style.petCapture.position==='feet'));
  assert.ok(posts.some(post=>post.recipe?.style?.petCapture?.position==='lap'&&post.recipe.style.petCapture.pose==='sitting'));
  assert.ok(posts.some(post=>post.recipe&&!post.recipe.style.pet));
  assert.ok(posts.some(post=>post.recipe?.kind==='clip'&&post.recipe.style.pet?.coat==='Grey'));
 }finally{await new Promise(resolve=>server.close(resolve));}
});

test('linked owner can set a validated pet without changing the character',async()=>{
 const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 try{
  const state=await fetch(base+'/api/state'),cookie=state.headers.get('set-cookie').split(';')[0],me=(await state.json()).me;
  const response=await fetch(base+'/api/character-connect',{method:'POST',headers:{cookie,origin:base,'content-type':'application/json'},body:JSON.stringify({action:'pair-code'})});
  const code=(await response.json()).code,owner='pet-owner',act=server.characterAction;
  assert.equal(act(owner,{category:'character-link',action:'save',id:me.handle,expected_revision:0,asset:{schema:1,id:me.handle,revision:1,code}}).linked,true);
  const pet={species:'Dog',breed:'Shiba',name:'Pip',coat:'Ginger',pattern:'Solid',size:'Small',accessory:'None'};
  const request={category:'pet',action:'set_pet',id:me.handle,expected_revision:0,asset:pet};
  assert.equal(act('other-owner',request).status,404);
  assert.equal(act(owner,{...request,asset:{...pet,name:'not allowed'}}).status,400);
  assert.deepEqual(act(owner,request),{pet,revision:1});
  assert.deepEqual(act(owner,{category:'pet',action:'get',id:me.handle}),{pet,revision:1});
  assert.equal(act(owner,request).status,409);
  assert.deepEqual(act(owner,{category:'character',action:'get',id:me.handle}).asset.look,me.look);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
