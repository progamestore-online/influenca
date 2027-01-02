import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {createGame} from '../server.mjs';

test('runway entries, votes, standings and rewards survive database reopen',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'runway-')),file=join(dir,'game.sqlite');
 let server,base;
 const start=async()=>{server=createGame(file,{now:()=>Date.UTC(2027,0,2)}).listen(0,'127.0.0.1');await once(server,'listening');base='http://127.0.0.1:'+server.address().port;};
 const get=(cookie,path)=>fetch(base+'/api/'+path,{headers:{Cookie:cookie}});
 const post=(cookie,path)=>fetch(base+'/api/'+path,{method:'POST',headers:{Cookie:cookie,Origin:base,'Content-Type':'application/json'},body:JSON.stringify(path==='runway/enter'?{}:{entry_id:id})});
 let id;
 try{
  await start();
  const guest=async()=>{const r=await fetch(base+'/api/state?page=star');return {cookie:r.headers.get('set-cookie').split(';')[0],state:await r.json()};};
  const a=await guest(),b=await guest();
  assert.deepEqual((await (await get(a.cookie,'runway/leaderboard')).json()).entries,[]);
  id=(await (await post(a.cookie,'runway/enter')).json()).entry_id;
  assert.equal((await post(b.cookie,'runway/vote')).status,200);
  const beforeA=await (await get(a.cookie,'state?page=star')).json(),beforeB=await (await get(b.cookie,'state?page=star')).json();
  const ranking=await (await get(a.cookie,'runway/leaderboard')).json();
  await new Promise(resolve=>server.close(resolve));server=null;
  await start();
  assert.deepEqual(await (await get(a.cookie,'runway/leaderboard')).json(),ranking);
  const entries=await (await get(b.cookie,'runway/entries')).json();
  assert.equal(entries.voted,true);assert.equal(entries.entries[0].id,id);assert.equal(entries.entries[0].votes,1);
  assert.equal((await post(a.cookie,'runway/enter')).status,409);
  assert.equal((await post(b.cookie,'runway/vote')).status,409);
  const afterA=await (await get(a.cookie,'state?page=star')).json(),afterB=await (await get(b.cookie,'state?page=star')).json();
  for(const [before,after] of [[beforeA,afterA],[beforeB,afterB]]){assert.equal(after.wardrobe.coins,before.wardrobe.coins);assert.equal(after.me.points,before.me.points);}
 }finally{if(server)await new Promise(resolve=>server.close(resolve));rmSync(dir,{recursive:true,force:true});}
});
