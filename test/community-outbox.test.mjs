import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { gameApi } from '../game.mjs';
import { flushCommunity, nextCommunityDelivery } from '../community-outbox.mjs';

test('eligible explicit posts reach Community once and deletion wins pending delivery',async t=>{
 const storage=new DatabaseSync(':memory:');
 t.after(()=>storage.close());
 const db={exec:sql=>storage.exec(sql),prepare:sql=>storage.prepare(sql),transaction:run=>run()};
 let now=Date.now();
 const handle=gameApi(db,{now:()=>now,communityEnabled:true});
 const base='http://localhost';
 let cookie;
 async function call(path,body){
  return handle(new Request(base+'/api/'+path,{
   method:body?'POST':'GET',
   headers:{...(cookie?{cookie}:{}),...(body?{origin:base,'content-type':'application/json'}:{})},
   body:body&&JSON.stringify(body),
  }));
 }
 const landing=await call('state');
 cookie=landing.headers.get('set-cookie').split(';')[0];
 const {me}=await landing.json();
 assert.equal(nextCommunityDelivery(db),null);
 const draft={kind:'photo',look:me.look,shot:{pose:0,frame:1},filter:0,effect:0,light:0,caption:0,
  requestId:'a455545d-8e85-4891-a2f2-64b4691101d0'};
 const publish=await call('post',draft);
 assert.equal(publish.status,201);
 const {id}=await publish.json();
 assert.equal((await (await call('post',draft)).json()).id,id);
 const entries=db.prepare('SELECT * FROM community_outbox').all();
 assert.equal(entries.length,1);
 assert.equal(JSON.parse(entries[0].payload).sourceId,id);
 assert.equal(JSON.parse(entries[0].payload).author,me.name);
 assert.equal((await (await call('state?page=post&profile='+id)).json()).posts[0].id,id);
 const central=new Map(),retired=new Set();
 const service={
  async publish(entry){if(!retired.has(entry.sourceId))central.set(entry.sourceId,entry);return {ok:true};},
  async remove(sourceId){central.delete(sourceId);retired.add(sourceId);return {ok:true};},
 };
 await flushCommunity(db,{...service,publish:async()=>({ok:false,retry:true})},()=>now);
 assert.ok(nextCommunityDelivery(db)>now);
 now=nextCommunityDelivery(db);
 await flushCommunity(db,service,()=>now);
 assert.equal(central.size,1);
 assert.equal(nextCommunityDelivery(db),null);
 assert.equal((await call('delete',{post:id})).status,200);
 await flushCommunity(db,service,()=>now);
 assert.equal(central.size,0);

 const later=await call('post',{...draft,requestId:'a455545d-8e85-4891-a2f2-64b4691101d1'});
 const next=(await later.json()).id;
 await flushCommunity(db,{...service,publish:async entry=>{
  await call('delete',{post:next});
  return service.publish(entry);
 }},()=>now);
 assert.equal(db.prepare('SELECT operation FROM community_outbox WHERE post=?').get(next).operation,'remove');
 await flushCommunity(db,service,()=>now);
 assert.equal(central.size,0);
 assert.equal(nextCommunityDelivery(db),null);
});
