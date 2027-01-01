import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createGame } from '../server.mjs';
import { defaultLook, defaultShot, advancedLookKeys, poseControls, neutralPose } from '../public/studio.js';
test('wardrobe purchases use earned game coins, manual poses are bounded, and published snapshots are immutable',async()=>{
 const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 async function guest(){const r=await fetch(base+'/api/state');return {cookie:r.headers.get('set-cookie').split(';')[0],state:await r.json()};}
 async function call(g,action,payload){return fetch(base+'/api/'+action,{method:payload?'POST':'GET',headers:{Cookie:g.cookie,...(payload?{Origin:base,'Content-Type':'application/json'}:{})},body:payload?JSON.stringify(payload):undefined});}
 try{
  const a=await guest(),b=await guest();assert.equal(a.state.wardrobe.coins,250);assert.deepEqual(a.state.wardrobe.owned,[]);
  const legacy=Object.fromEntries(Object.entries(defaultLook).filter(([key])=>!advancedLookKeys.includes(key)));
  assert.equal((await call(a,'look',legacy)).status,200,'old clients omit new choices without failing');
  const photo={kind:'photo',look:legacy,shot:{pose:0,frame:0},filter:0,effect:0,light:0,caption:0};
  assert.equal((await call(a,'post',photo)).status,201,'old recipe can still be posted with default advanced choices');
  assert.equal((await call(a,'look',{...defaultLook,top:6})).status,403,'unowned clothing cannot be equipped');
  assert.equal((await call(a,'buy',{key:'top',index:999,price:0})).status,400);
  let bought=await call(a,'buy',{key:'top',index:6,price:0});assert.equal(bought.status,200);assert.deepEqual(await bought.json(),{coins:205,owned:['top:6']});
  bought=await call(a,'buy',{key:'top',index:6});assert.deepEqual(await bought.json(),{coins:205,owned:['top:6']},'repeat buy is idempotent');
  assert.equal((await call(b,'look',{...defaultLook,top:6})).status,403,'ownership is isolated by guest');
  const look={...defaultLook,top:6,eyeColor:4,topFabric:2,topPrint:3,hairstyle:5};
  assert.equal((await call(a,'look',look)).status,200);
  const shot={...defaultShot,pose:3,manual:{...neutralPose(),rightArm:80},motion:1};
  const clip={kind:'clip',look,shot,filter:0,effect:0,light:0,caption:1};
  assert.equal((await call(a,'post',{...clip,shot:{...shot,manual:{...shot.manual,rightArm:poseControls.rightArm.max+1}}})).status,400);
  assert.equal((await call(a,'post',{...clip,shot:{...shot,motion:'custom'}})).status,400);
  const created=await call(a,'post',clip);assert.equal(created.status,201);const id=(await created.json()).id;
  assert.equal((await call(a,'look',defaultLook)).status,200);
  const state=await(await call(a,'state')).json();const saved=state.posts.find(p=>p.id===id);
  assert.deepEqual(saved.recipe.look,look);assert.deepEqual(saved.recipe.shot.manual,shot.manual);assert.equal(saved.recipe.shot.motion,1);
  for(const [key,index] of [['top',7],['top',8],['top',9]])assert.equal((await call(a,'buy',{key,index})).status,200);
  assert.equal((await call(a,'buy',{key:'bottom',index:6})).status,400,'coins cannot go below zero');
 }finally{await new Promise(r=>server.close(r));}
});


 test('closet reconciles purchased and missing IDs without exposing another player or changing the look',async()=>{
 const {mkdtemp,rm}=await import('node:fs/promises');const {tmpdir}=await import('node:os');const {join}=await import('node:path');const {DatabaseSync}=await import('node:sqlite');
 const dir=await mkdtemp(join(tmpdir(),'closet-test-')),file=join(dir,'game.sqlite');const server=createGame(file).listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 try{
  const initial=await fetch(base+'/api/state'),cookie=initial.headers.get('set-cookie').split(';')[0],state=await initial.json();
  const other=await fetch(base+'/api/state'),otherCookie=other.headers.get('set-cookie').split(';')[0];
  const db=new DatabaseSync(file);db.prepare('INSERT INTO wardrobe_purchases VALUES (?,?,?,?)').run(state.me.id,'top',6,45);db.prepare('INSERT INTO wardrobe_purchases VALUES (?,?,?,?)').run(state.me.id,'retired',999,17);db.close();
  const get=async(path,c=cookie)=>(await fetch(base+'/api/'+path,{headers:{Cookie:c}})).json();
  const closet=await get('my-closet'), ids=closet.items.map(i=>i.id);assert.equal(new Set(ids).size,ids.length);assert.ok(ids.includes('top:6'));assert.ok(ids.includes('retired:999'));assert.equal(closet.items.find(i=>i.id==='retired:999').missing,true);assert.equal(closet.items.find(i=>i.id==='top:6').price,45);assert.ok(closet.items.some(i=>i.starter));assert.ok(!(await get('my-closet',otherCookie)).items.some(i=>i.id==='top:6'));assert.deepEqual((await get('state')).me.look,state.me.look);
 }finally{await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true});}
});
