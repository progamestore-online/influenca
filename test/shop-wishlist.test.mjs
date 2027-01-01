import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {gameApi} from '../game.mjs';

test('wishlist persists for the player, isolates other players and preserves explicit removals',async t=>{
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 const handle=gameApi({exec:sql=>db.exec(sql),prepare:sql=>db.prepare(sql),transaction:run=>run()});
 const base='http://local';
 const request=(path,cookie,body)=>handle(new Request(base+'/api/'+path,{
  method:body?'POST':'GET',
  headers:{...(cookie?{cookie}:{}),...(body?{origin:base,'content-type':'application/json'}:{})},
  body:body&&JSON.stringify(body),
 }));
 const first=await request('state');
 const {me,wardrobe}=await first.json();
 const cookie=first.headers.get('set-cookie').split(';')[0];
 const token='a'.repeat(64);
 db.prepare('INSERT INTO sessions VALUES (?,?)').run(token,me.id);
 const second='influenca='+token;
 const update=async(body,session=cookie)=>await (await request('shop-wishlist',session,body)).json();
 assert.deepEqual(await update({item:'top:6',active:true,importItems:['shoes:3']}),{items:['shoes:3','top:6']});
 assert.deepEqual(await update(undefined,second),{items:['shoes:3','top:6']});
 assert.deepEqual(await update(undefined,''),{items:[]});
 assert.deepEqual(await update({item:'top:6',active:false},second),{items:['shoes:3']});
 assert.deepEqual(await update({item:'bottom:4',active:true,importItems:['top:6']}),{items:['bottom:4','shoes:3']});
 assert.equal((await request('shop-wishlist',cookie,{item:'top:999',active:true})).status,400);
 assert.deepEqual((await (await request('state',cookie)).json()).wardrobe,wardrobe);
});
