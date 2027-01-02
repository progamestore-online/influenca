import assert from 'node:assert/strict';
import {once} from 'node:events';
import {test} from 'node:test';
import {createGame} from '../server.mjs';
import {currentRunwayEvent} from '../public/briefs.js';

test('runway entries, voting and rewards use the player session', async()=>{
  let now=Date.UTC(2027,0,2);const server=createGame(':memory:',{now:()=>now}).listen(0,'127.0.0.1');
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  const guest=async()=>{const response=await fetch(base+'/api/state?page=star');return {cookie:response.headers.get('set-cookie').split(';')[0],state:await response.json()};};
  const get=(who,path)=>fetch(base+'/api/'+path,{headers:{Cookie:who.cookie}});
  const post=(who,path,data)=>fetch(base+'/api/'+path,{method:'POST',headers:{Cookie:who.cookie,Origin:base,'Content-Type':'application/json'},body:JSON.stringify(data)});
  try{
    const a=await guest(),b=await guest();
    assert.equal((await (await get(a,'runway/current')).json()).theme,currentRunwayEvent(now).theme);
    assert.equal((await post(a,'runway/enter',{motion:99})).status,400);
    const entered=await post(a,'runway/enter',{});assert.equal(entered.status,200);
    const {entry_id}=await entered.json();
    const enteredState=await (await get(a,'state?page=star')).json();
    assert.equal(enteredState.wardrobe.coins,a.state.wardrobe.coins+5);
    assert.equal(enteredState.me.points,a.state.me.points+5);
    assert.equal((await post(a,'runway/enter',{})).status,409);
    assert.equal((await post(a,'runway/vote',{entry_id})).status,403);
    assert.equal((await post(b,'runway/vote',{entry_id})).status,200);
    assert.equal((await post(b,'runway/vote',{entry_id})).status,409);
    const after=await (await get(a,'state?page=star')).json();
    assert.equal(after.wardrobe.coins,enteredState.wardrobe.coins+10);
    assert.equal(after.me.points,enteredState.me.points+5);
    const voter=await (await get(b,'state?page=star')).json();
    assert.equal(voter.wardrobe.coins,b.state.wardrobe.coins+5);
    assert.equal(voter.me.points,b.state.me.points+5);
    const leaderboard=await (await get(a,'runway/leaderboard')).json();
    assert.equal(leaderboard.entries[0].votes,1);
    assert.equal((await (await get(b,'runway/duel')).json()).done,true);
    now+=86400000;
    const next=await (await get(a,'state?page=profile')).json();
    assert.equal(next.me.runwayBadges[0].position,1);
    assert.equal(next.wardrobe.coins,after.wardrobe.coins);
  }finally{await new Promise(resolve=>server.close(resolve));}
});
