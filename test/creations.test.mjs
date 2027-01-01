import assert from 'node:assert/strict';import {once} from 'node:events';import {test} from 'node:test';
import {createGame} from '../server.mjs';
import {defaultLook,defaultShot} from '../public/studio.js';
import {defaultVenue,designSlots} from '../public/creations.js';
test('two guest-created brands and photo venues are discoverable but only contain approved recipes',async()=>{
 const server=createGame(':memory:',{allowLegacyVenueAuthoring:true}).listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 const guest=async()=>{const r=await fetch(base+'/api/state');return{cookie:r.headers.get('set-cookie').split(';')[0],state:await r.json()};};
 async function call(g,action,payload){return fetch(base+'/api/'+action,{method:payload?'POST':'GET',headers:{Cookie:g.cookie,...(payload?{Origin:base,'Content-Type':'application/json'}:{})},body:payload?JSON.stringify(payload):undefined});}
 const data=async(g,action,payload,status=200)=>{const r=await call(g,action,payload);assert.equal(r.status,status);return r.json();};
 try{
 const a=await guest(),b=await guest();
 assert.equal((await call(a,'save-brand',{first:'a real name',last:0,style:0})).status,400);
 const brand=await data(a,'save-brand',{first:0,last:0,style:0});
 const design=Object.fromEntries(designSlots.top.map(key=>[key,0]));design.topColor=2;design.topFabric=2;design.topPrint=3;
 assert.equal((await call(a,'design-item',{slot:'top',design:{...design,freeText:'not allowed'}})).status,400);
 assert.equal((await call(a,'design-item',{slot:'top',design:{...design,top:99}})).status,400);
 assert.equal((await call(b,'design-item',{slot:'top',design})).status,403,'visitor cannot add to other brand');
 const item=await data(a,'design-item',{slot:'top',design});
 const recipe={...defaultVenue,wall:2,floor:2,furniture:1,decor:1};
 const venue=await data(a,'save-venue',{first:2,last:0,design:recipe});
 assert.equal((await call(a,'save-venue',{first:0,last:0,design:{...recipe,wall:999}})).status,400);
 let state=await data(b,'state');assert.equal(state.creations.brands.find(x=>x.id===brand.id).mine,false);assert.equal(state.creations.venues.find(x=>x.id===venue.id).mine,false);
 assert.ok(!('owner' in state.creations.brands[0]));assert.equal((await data(b,'brand-items?brand='+brand.id)).items[0].id,item.id);
 await data(b,'collect-brand-item',{item:item.id,collect:true});
 await data(b,'wear-brand-item',{item:item.id,expectedLook:state.me.look,expectedWorn:[]});state=await data(b,'state');assert.equal(state.me.look.topColor,2);assert.equal(state.creations.worn[0].id,item.id);
 const post=await data(b,'post',{kind:'photo',look:state.me.look,shot:defaultShot,filter:0,effect:0,light:0,caption:0,venue:venue.id,tagItems:true,tags:[{name:'forged free text'}]},201);
 state=await data(b,'state');const captured=state.posts.find(p=>p.id===post.id);
 assert.deepEqual(captured.recipe.style.venue,recipe);assert.equal(captured.recipe.venue.id,venue.id);assert.equal(captured.recipe.tags.length,1);assert.equal(captured.recipe.tags[0].id,item.id);assert.equal(captured.recipe.tags[0].brand,brand.id);assert.ok(!JSON.stringify(captured).includes('forged free text'));
 await data(a,'save-venue',{first:2,last:0,design:{...recipe,wall:4}});
 await data(b,'look',{...state.me.look,topColor:1});
 state=await data(b,'state');assert.equal(state.creations.worn.length,0);
 assert.deepEqual(state.posts.find(p=>p.id===post.id).recipe.style.venue,recipe,'venue snapshot is immutable');
 assert.equal(state.posts.find(p=>p.id===post.id).recipe.tags[0].id,item.id,'captured tags remain after changing look');
 assert.equal((await call(b,'post',{kind:'photo',look:state.me.look,shot:defaultShot,filter:0,effect:0,light:0,caption:0,venue:'fake'})).status,404);
 }finally{await new Promise(r=>server.close(r));}
});

