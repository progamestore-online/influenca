import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {createGame} from '../server.mjs';
import {defaultLook} from '../public/studio.js';
import {designSlots} from '../public/creations.js';
import {DatabaseSync} from 'node:sqlite';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import {defaultGrade} from '../public/photo-grade.js';

test('saved looks post with available tags after a brand item is removed from the collection',async()=>{
 const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 const guest=async()=>{const r=await fetch(base+'/api/state');return {cookie:r.headers.get('set-cookie').split(';')[0],state:await r.json()};};
 const call=async(cookie,path,data)=>{const r=await fetch(base+'/api/'+path,{method:data?'POST':'GET',headers:{cookie,...(data?{origin:base,'content-type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});return {status:r.status,data:await r.json()};};
 try{
  const a=await guest(),b=await guest();
  await call(a.cookie,'save-brand',{first:0,last:0,style:0});
  const design=Object.fromEntries(designSlots.top.map(key=>[key,defaultLook[key]]));design.top=2;
  const item=(await call(a.cookie,'design-item',{slot:'top',design})).data.id;
  const shoeDesign=Object.fromEntries(designSlots.shoes.map(key=>[key,defaultLook[key]]));shoeDesign.shoes=2;
  const shoes=(await call(a.cookie,'design-item',{slot:'shoes',design:shoeDesign})).data.id;
  const first=randomUUID(),second=randomUUID(),look={...defaultLook,...design,...shoeDesign,bottom:2};
  const payload={id:first,name:'My look',look,revision:0,tags:[{id:item,slot:'top'},{id:shoes,slot:'shoes'}]};
  assert.equal((await call(b.cookie,'outfits',payload)).status,403);
  assert.equal((await call(b.cookie,'collect-brand-item',{item,collect:true})).status,200);
  assert.equal((await call(b.cookie,'collect-brand-item',{item:shoes,collect:true})).status,200);
  assert.equal((await call(b.cookie,'outfits',payload)).status,200);
  assert.equal((await call(b.cookie,'outfits',{id:second,name:'Party',look:defaultLook,revision:0,tags:[]})).status,200);
  const edited={...look,bottom:3};
  assert.equal((await call(b.cookie,'outfits',{...payload,look:edited,revision:1})).status,200);
  const list=(await call(b.cookie,'outfits')).data.outfits;
  assert.deepEqual(list.find(o=>o.id===second).look,defaultLook);
  assert.deepEqual(list.find(o=>o.id===first).look,edited);
  assert.deepEqual((await call(b.cookie,'state')).data.me.look,b.state.me.look);
  assert.equal((await call(b.cookie,'collect-brand-item',{item,collect:false})).status,200);
  assert.equal((await call(b.cookie,'outfits/wear',{id:first,revision:2,expectedLook:b.state.me.look})).status,403);
  const photo={look:edited,shot:{pose:0,frame:0},filter:0,effect:0,light:0,outfitId:first,outfitRevision:2};
  const post={...photo,kind:'photo',caption:0};
  const tagged=await call(b.cookie,'post',{...post,tagItems:true,photos:[photo,{...photo,shot:{pose:0,frame:1}}]});
  assert.equal(tagged.status,201);
  const untagged=await call(b.cookie,'post',{...post,tagItems:false});
  assert.equal(untagged.status,201);
  const after=(await call(b.cookie,'state?page=profile')).data;
  const taggedRecipe=after.posts.find(p=>p.id===tagged.data.id).recipe;
  for(const recipe of [taggedRecipe,...taggedRecipe.photos]){
    assert.deepEqual(recipe.look,edited);
    assert.deepEqual(recipe.tags.map(tag=>tag.id),[shoes]);
  }
  assert.equal(after.posts.find(p=>p.id===untagged.data.id).recipe.tags,undefined);
  assert.deepEqual(after.me.look,b.state.me.look);
 }finally{await new Promise(done=>server.close(done));}
});

test('posting a saved outfit checks its owner, revision and exact snapshot without wearing it',async()=>{
 const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 const guest=async()=>{const r=await fetch(base+'/api/state');return {cookie:r.headers.get('set-cookie').split(';')[0],state:await r.json()};};
 const call=async(cookie,path,data)=>{const r=await fetch(base+'/api/'+path,{method:data?'POST':'GET',headers:{cookie,...(data?{origin:base,'content-type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});return {status:r.status,data:await r.json()};};
 try{
  const a=await guest(),b=await guest(),id=randomUUID(),look={...defaultLook,top:2,bottom:2};
  assert.equal((await call(a.cookie,'outfits',{id,name:'My look',look,revision:0})).status,200);
  const post={kind:'photo',look,shot:{pose:0,frame:0},filter:0,effect:0,light:0,caption:0,outfitId:id,outfitRevision:1,requestId:randomUUID()};
  assert.equal((await call(b.cookie,'post',post)).status,404);
  assert.equal((await call(a.cookie,'post',{...post,outfitRevision:2})).status,409);
  assert.equal((await call(a.cookie,'post',{...post,look:defaultLook})).status,409);
  assert.equal((await call(a.cookie,'post',{...post,grade:{version:1,...defaultGrade,brightness:101}})).status,400);
  assert.equal((await call(a.cookie,'post',{...post,grade:{version:1,...defaultGrade,unknown:1}})).status,400);
  const grade={version:1,...defaultGrade,brightness:20};
  const result=await call(a.cookie,'post',{...post,grade});assert.equal(result.status,201);
  assert.equal((await call(a.cookie,'post',post)).data.id,result.data.id);
  const after=(await call(a.cookie,'state')).data;
  assert.deepEqual(after.me.look,a.state.me.look);
  assert.deepEqual(after.posts.find(item=>item.id===result.data.id).recipe.look,look);
  assert.deepEqual(after.posts.find(item=>item.id===result.data.id).recipe.style.grade,grade);
  const grade2={version:2,...defaultGrade,warmth:15};
  const next=await call(a.cookie,'post',{...post,requestId:randomUUID(),grade:grade2});assert.equal(next.status,201);
  assert.deepEqual((await call(a.cookie,'state')).data.posts.find(item=>item.id===next.data.id).recipe.style.grade,grade2);
 }finally{await new Promise(done=>server.close(done));}
});

test('fashion-only wear protects the character, ownership and outfit revisions',async()=>{
 const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 const guest=async()=>{const r=await fetch(base+'/api/state');return {cookie:r.headers.get('set-cookie').split(';')[0],state:await r.json()};};
 const call=async(cookie,path,data)=>{const r=await fetch(base+'/api/'+path,{method:data?'POST':'GET',headers:{cookie,...(data?{origin:base,'content-type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});return {status:r.status,data:await r.json()};};
 try{
  const a=await guest(),b=await guest(),id=randomUUID(),other=randomUUID();
  const outfit={...defaultLook,top:2,bottom:2,shoes:2,bag:1};
  assert.equal((await call(a.cookie,'outfits',{id,name:'My look',look:outfit,revision:0})).status,200);
  assert.equal((await call(a.cookie,'outfits',{id:other,name:'Party',look:defaultLook,revision:0})).status,200);
  const current={...defaultLook,skin:2,hairstyle:2,eyeShadow:1};
  assert.equal((await call(a.cookie,'look',current)).status,200);
  const pet={species:'Cat',breed:'Shorthair',name:'Mochi',coat:'Cream',pattern:'Solid',size:'Small',accessory:'Collar'};
  assert.equal((await call(a.cookie,'pet',{pet,revision:0})).status,200);
  assert.equal((await call(b.cookie,'outfits/wear',{id,revision:1,expectedLook:defaultLook})).status,404);
  assert.equal((await call(a.cookie,'outfits/wear',{id,revision:0,expectedLook:current})).status,409);
  assert.equal((await call(a.cookie,'outfits/wear',{id,revision:1,expectedLook:defaultLook})).status,409);
  assert.equal((await call(a.cookie,'outfits/wear',{id,revision:1,expectedLook:current})).status,200);
  const after=(await call(a.cookie,'state')).data;
  for(const key of ['skin','hairstyle','eyeShadow'])assert.equal(after.me.look[key],current[key]);
  assert.deepEqual((await call(a.cookie,'state?page=studio')).data.petProfile,{pet,revision:1});
  for(const key of ['top','bottom','shoes','bag'])assert.equal(after.me.look[key],outfit[key]);
  assert.deepEqual((await call(a.cookie,'outfits')).data.outfits.find(item=>item.id===other).look,defaultLook);
  assert.equal((await call(a.cookie,'outfits',{id,name:'My look',look:{...outfit,top:6},revision:1,retainMatchingTags:true})).status,403);
  assert.equal((await call(a.cookie,'outfits',{id,name:'My look',look:outfit,revision:1,tags:[{id:'invented',slot:'top'}]})).status,403);
 }finally{await new Promise(done=>server.close(done));}
});

test('outfits are private, validated and protected from stale writes',async()=>{
 const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 const guest=async()=>{const r=await fetch(base+'/api/state');return r.headers.get('set-cookie').split(';')[0];};
 const request=async(cookie,path,method='GET',data)=>fetch(base+'/api/'+path,{method,headers:{cookie,...(method==='GET'?{}:{origin:base,'content-type':'application/json'})},...(data?{body:JSON.stringify(data)}:{})});
 try{
  const a=await guest(),b=await guest(),id=randomUUID(),outfit={id,name:'My look',look:defaultLook,revision:0};
  assert.equal((await request(a,'outfits','POST',outfit)).status,200);
  assert.equal((await (await request(a,'outfits')).json()).outfits.length,1);
  assert.equal((await (await request(b,'outfits')).json()).outfits.length,0);
  assert.equal((await request(b,`outfits/${id}?revision=1`,'DELETE')).status,404);
  assert.equal((await request(a,'outfits','POST',outfit)).status,409);
  assert.equal((await request(a,'outfits','POST',{...outfit,revision:1,name:'free text'})).status,400);
  assert.equal((await request(a,`outfits/${id}?revision=0`,'DELETE')).status,409);
  assert.equal((await request(a,`outfits/${id}?revision=1`,'DELETE')).status,200);
  assert.equal((await (await request(a,'outfits')).json()).outfits.length,0);
 }finally{await new Promise(resolve=>server.close(resolve));}
});

test('separate sessions for one player see the same library and reject stale changes',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'outfit-test-')),path=join(dir,'game.sqlite');
 const server=createGame(path).listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 try{
  const response=await fetch(base+'/api/state'),cookie=response.headers.get('set-cookie').split(';')[0],player=(await response.json()).me.id;
  const db=new DatabaseSync(path),token='a'.repeat(64);db.prepare('INSERT INTO sessions(token,player) VALUES (?,?)').run(token,player);db.close();
  const other='influenca='+token,id=randomUUID();
  const call=async(who,path,method='GET',data)=>{const r=await fetch(base+'/api/'+path,{method,headers:{cookie:who,...(method==='GET'?{}:{origin:base,'content-type':'application/json'})},...(data?{body:JSON.stringify(data)}:{})});return {status:r.status,data:await r.json()};};
  assert.equal((await call(cookie,'outfits','POST',{id,name:'My look',look:defaultLook,revision:0})).status,200);
  assert.equal((await call(other,'outfits')).data.outfits[0].id,id);
  assert.equal((await call(other,'outfits','POST',{id,name:'Dreamy',look:defaultLook,revision:1})).status,200);
  assert.equal((await call(cookie,'outfits','POST',{id,name:'Everyday',look:defaultLook,revision:1})).status,409);
  assert.equal((await call(cookie,`outfits/${id}?revision=1`,'DELETE')).status,409);
  assert.equal((await call(cookie,'outfits/apply','POST',{id,revision:1,expectedLook:defaultLook})).status,409);
  assert.equal((await call(cookie,'outfits')).data.outfits[0].name,'Dreamy');
 }finally{await new Promise(done=>server.close(done));assert.ok(resolve(dir).startsWith(resolve(tmpdir())+sep));await rm(dir,{recursive:true,force:true});}
});

test('import is repeatable and applying a saved look restores its brand tags without changing posts',async()=>{
 const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 const first=await fetch(base+'/api/state'),cookie=first.headers.get('set-cookie').split(';')[0];
 const call=async(path,data)=>{const r=await fetch(base+'/api/'+path,{method:data?'POST':'GET',headers:{cookie,...(data?{origin:base,'content-type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});return {status:r.status,data:await r.json()};};
 try{
  await call('save-brand',{first:0,last:0,style:0});
  const design=Object.fromEntries(designSlots.top.map(key=>[key,defaultLook[key]]));design.top=2;
  const item=(await call('design-item',{slot:'top',design})).data.id;
  assert.equal((await call('wear-brand-item',{item,expectedLook:defaultLook,expectedWorn:[]})).status,200);
  const original=(await call('state')).data,look=original.me.look,id=randomUUID();
  assert.equal(original.creations.worn[0].id,item);
  assert.equal((await call('outfits',{id,name:'My look',look,revision:0})).status,200);
  const list=(await call('outfits')).data.outfits;assert.deepEqual(list[0].preview.tags,[{id:item,slot:'top'}]);
  const taggedCopy=randomUUID();
  assert.equal((await call('outfits',{id:taggedCopy,name:'My look',look,revision:0,tags:[{id:item,slot:'top'}],baseId:id,baseRevision:0})).status,409);
  assert.equal((await call('outfits',{id:taggedCopy,name:'My look',look,revision:0,tags:[{id:item,slot:'top'}],baseId:id,baseRevision:1})).status,200);
  assert.deepEqual((await call('outfits')).data.outfits.find(o=>o.id===taggedCopy).preview.tags,[{id:item,slot:'top'}]);
  const imported=await call('outfits',{id:randomUUID(),name:'My look',look,revision:0,import:true});assert.equal(imported.data.existing,true);assert.ok([id,taggedCopy].includes(imported.data.id));
  const copy=randomUUID();assert.equal((await call('outfits',{id:copy,name:'My look',look,revision:0,source:id,sourceRevision:1})).status,200);
  assert.equal((await call('outfits',{id:randomUUID(),name:'My look',look,revision:0,source:id,sourceRevision:0})).status,409);
  const changed={...look,top:0};assert.equal((await call('look',changed)).status,200);
  const afterChange=(await call('state')).data;assert.equal(afterChange.creations.worn.length,0);
  assert.equal((await call('outfits',{id,name:'Dreamy',look:changed,revision:1})).status,200);
  const edited=(await call('outfits')).data.outfits.find(outfit=>outfit.id===id);
  assert.deepEqual(edited.preview.tags,[{id:item,slot:'top'}]);
  assert.deepEqual((await call('state')).data.me.look,changed);
  assert.equal((await call('outfits/apply',{id,revision:1,expectedLook:look})).status,409);
  assert.equal((await call('outfits/apply',{id:copy,revision:1,expectedLook:changed})).status,200);
  const applied=(await call('state')).data;assert.deepEqual(applied.me.look,look);assert.equal(applied.creations.worn[0].id,item);assert.deepEqual(applied.posts,original.posts);
 }finally{await new Promise(resolve=>server.close(resolve));}
});

test('rename and duplicate preserve snapshots and selected deletions leave other outfits intact',async()=>{
 const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 try{
  const initial=await fetch(base+'/api/state'),cookie=initial.headers.get('set-cookie').split(';')[0];
  const call=async(path,method='GET',data)=>{const response=await fetch(base+'/api/'+path,{method,headers:{cookie,...(method==='GET'?{}:{origin:base,'content-type':'application/json'})},...(data?{body:JSON.stringify(data)}:{})});return {status:response.status,data:await response.json()};};
  const id=randomUUID(),copy=randomUUID(),other=randomUUID();
  assert.equal((await call('outfits','POST',{id,name:'My look',look:defaultLook,revision:0})).status,200);
  const before=(await call('outfits')).data.outfits[0];
  assert.equal((await call('outfits','POST',{id,name:'Dreamy',look:before.look,revision:1})).status,200);
  let renamed=(await call('outfits')).data.outfits.find(item=>item.id===id);
  assert.equal(renamed.revision,2);assert.deepEqual(renamed.look,before.look);assert.deepEqual(renamed.preview,before.preview);
  assert.equal((await call('outfits','POST',{id,name:'Party',look:before.look,revision:1})).status,409);
  assert.equal((await call('outfits','POST',{id:copy,name:renamed.name,look:renamed.look,revision:0,source:id,sourceRevision:2})).status,200);
  assert.equal((await call('outfits','POST',{id:other,name:'Party',look:defaultLook,revision:0})).status,200);
  const duplicate=(await call('outfits')).data.outfits.find(item=>item.id===copy);
  assert.equal(duplicate.revision,1);assert.deepEqual(duplicate.look,renamed.look);assert.deepEqual(duplicate.preview,renamed.preview);
  assert.equal((await call(`outfits/${id}?revision=2`,'DELETE')).status,200);
  assert.equal((await call(`outfits/${copy}?revision=1`,'DELETE')).status,200);
  assert.deepEqual((await call('outfits')).data.outfits.map(item=>item.id),[other]);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
