import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { createGame } from '../server.mjs';
import { defaultLook, defaultShot } from '../public/studio.js';
import { defaultVenue } from '../public/creations.js';
import { briefs,scoreBrief } from '../public/briefs.js';
import { photoFilters,photoEffects,lightPresets } from '../public/safe-content.js';
test('deleting a daily post preserves its earned coins, career score and once-per-day entry; double submits are idempotent',async()=>{
 const server=createGame(':memory:',{allowLegacyVenueAuthoring:true}).listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 async function guest(){let r=await fetch(base+'/api/state');return {cookie:r.headers.get('set-cookie').split(';')[0],state:await r.json()};}
 async function call(g,action,data,status=200){let r=await fetch(base+'/api/'+action,{method:data?'POST':'GET',headers:{Cookie:g.cookie,...(data?{Origin:base,'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined});assert.equal(r.status,status,action);return r.json();}
 try{
  const a=await guest(),b=await guest();
  const look={...defaultLook},shot={...defaultShot};
  const style={filter:0,effect:0,light:0}, choices={filter:photoFilters,effect:photoEffects,light:lightPresets};
  for(const [key,value] of a.state.brief.criteria){if(key in choices)style[key]=choices[key].indexOf(value);else if(key in look)look[key]=value;else shot[key]=value}
  await call(a,'look',look);
  const payload={kind:'photo',look,shot,...style,caption:0,requestId:randomUUID(),brief:a.state.brief.id};
  const [p,q]=await Promise.all([call(a,'post',payload,201),call(a,'post',payload,201)]);
  assert.equal(p.id,q.id);assert.equal(p.score,100);
  for(const [key,index]of [['top',6],['top',7],['top',8],['top',9],['bottom',6]])await call(a,'buy',{key,index});
  let state=await call(a,'state');assert.equal(state.wardrobe.coins,70);
  await call(a,'delete',{post:p.id});state=await call(a,'state');
  assert.equal(state.wardrobe.coins,70);assert.equal(state.me.points,100);assert.equal(state.entered.score,100);
  assert.equal(state.posts.some(x=>x.id===p.id),false);
  await call(a,'post',payload,409);await call(a,'post',{...payload,requestId:randomUUID()},409);
  const ordinary={...payload,requestId:randomUUID()};delete ordinary.brief;
  const [x,y]=await Promise.all([call(a,'post',ordinary,201),call(a,'post',ordinary,201)]);
  assert.equal(x.id,y.id);assert.equal(x.score,undefined);
  const z=await call(b,'post',{...ordinary,look:defaultLook,shot:defaultShot},201);
  assert.notEqual(z.id,x.id,'request IDs scoped to player');
  await call(a,'post',{...ordinary,requestId:'not-a-uuid'},400);
 }finally{await new Promise(r=>server.close(r));}
});
test('older tagged venues stay selected in Studio; a venue change cannot replace the captured recipe',async()=>{
 const server=createGame(':memory:',{allowLegacyVenueAuthoring:true}).listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 async function guest(){let r=await fetch(base+'/api/state');return {cookie:r.headers.get('set-cookie').split(';')[0],state:await r.json()};}
 async function call(g,action,data,status=200){let r=await fetch(base+'/api/'+action,{method:data?'POST':'GET',headers:{Cookie:g.cookie,...(data?{Origin:base,'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined});assert.equal(r.status,status,action);return r.json();}
 try{
  const owner=await guest();const venue=await call(owner,'save-venue',{first:0,last:0,design:defaultVenue});
  for(let i=0;i<61;i++){const other=await guest();await call(other,'save-venue',{first:i%12,last:i%5,design:defaultVenue})}
  const visitor=await guest();assert.equal((await call(visitor,'state?page=studio')).creations.venues.some(v=>v.id===venue.id),false);
  const state=await call(visitor,'state?page=studio&venue='+venue.id);assert.equal(state.creations.venues[0].id,venue.id);
  const payload={kind:'photo',look:defaultLook,shot:defaultShot,filter:0,effect:0,light:0,caption:0,venue:venue.id,venueDesign:defaultVenue,requestId:randomUUID()};
  await call(owner,'save-venue',{first:0,last:0,design:{...defaultVenue,wall:3}});
  await call(visitor,'post',payload,409);
  await call(visitor,'post',{...payload,venueDesign:{...defaultVenue,wall:3}},201);
  const rooftop=briefs[0];const look={...defaultLook,scene:1,car:1,top:0},shot={...defaultShot,frame:1};
  assert.equal(scoreBrief(rooftop,look,shot),100);assert.equal(scoreBrief(rooftop,look,shot,true),50);
 }finally{await new Promise(r=>server.close(r));}
});
