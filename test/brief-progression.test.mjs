import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {test} from 'node:test';
import {briefCameraSetup, currentBrief, scoreBrief} from '../public/briefs.js';
import {photoEffects, photoFilters, lightPresets} from '../public/safe-content.js';
import {clothes, defaultLook, defaultShot, shopPrice, shots} from '../public/studio.js';
import {createGame} from '../server.mjs';

const rollover = Date.UTC(2027, 0, 1);
const day = 86400000;
const styleOptions = {filter:photoFilters, effect:photoEffects, light:lightPresets};

test('editorials rotate through five categories and each goal is attainable with the starter wardrobe', ()=>{
  const briefs = Array.from({length:10},(_, index)=>currentBrief(rollover + index * day));
  assert.equal(new Set(briefs.map(brief=>brief.title)).size,10);
  assert.equal(new Set(briefs.slice(0,5).map(brief=>brief.category)).size,5);
  assert.equal(briefs[9].category,'Location');
  assert.equal(briefs[0].title,currentBrief(rollover+10*day).title);
  assert.equal(currentBrief(rollover-1).closes,rollover);
  for (const brief of briefs) {
    const look={...defaultLook}, shot={...defaultShot}, style={};
    for (const [key,value] of brief.criteria) {
      const valid = styleOptions[key] ? styleOptions[key].includes(value) : Boolean((clothes[key]??shots[key])?.[value]);
      assert.ok(valid, `${brief.title}: ${key} ${value}`);
      assert.ok(!shopPrice(key,value), `${brief.title} requires a paid wardrobe item`);
      const target=key in look?look:key in shot?shot:style;
      target[key]=value;
    }
    assert.equal(scoreBrief(brief,look,shot,false,style),100,brief.title);
  }
});

test('brief camera setup applies shot and lighting goals while keeping styling choices with the player',()=>{
 const brief=currentBrief(rollover);
 assert.deepEqual(briefCameraSetup(brief),{shot:{},style:{light:'Soft pink'}});
 const photography=currentBrief(rollover+3*day);
 assert.deepEqual(briefCameraSetup(photography),{
  shot:{frame:2},style:{light:'Moody',filter:'Noir',effect:'Vignette'},
 });
 const location=currentBrief(rollover+4*day);
 assert.deepEqual(briefCameraSetup(location),{shot:{pose:1},style:{}});
});

test('only the player sees earned brief progress and rollover preserves historical rewards', async ()=>{
  let now=rollover;
  const server=createGame(':memory:',{now:()=>now}).listen(0,'127.0.0.1');
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  async function guest(){
    const res=await fetch(base+'/api/state?page=star');
    return {cookie:res.headers.get('set-cookie').split(';')[0],state:await res.json()};
  }
  async function state(guest,page='star'){
    return fetch(base+'/api/state?page='+page,{headers:{Cookie:guest.cookie}}).then(res=>res.json());
  }
  const post=(guest,action,payload)=>fetch(base+'/api/'+action,{
    method:'POST',headers:{Cookie:guest.cookie,Origin:base,'Content-Type':'application/json'},body:JSON.stringify(payload),
  });
  const submit=(guest,payload)=>post(guest,'post',payload);
  try{
    const a=await guest(), b=await guest();
    const payload={
      kind:'photo',look:{...defaultLook,topColor:5,bottomColor:6,bag:2},shot:defaultShot,
      filter:0,effect:0,light:2,caption:0,brief:a.state.brief.id,requestId:randomUUID(),
    };
    assert.equal((await post(a,'look',payload.look)).status,200);
    const first=await submit(a,payload);
    assert.equal(first.status,201);
    assert.equal((await first.json()).score,100);
    assert.equal((await submit(a,payload)).status,201);
    assert.equal((await submit(a,{...payload,requestId:randomUUID()})).status,409);
    assert.deepEqual((await state(a)).briefProgress,{entries:1,best:100,perfect:1});
    assert.deepEqual((await state(b)).briefProgress,{entries:0,best:0,perfect:0});
    assert.equal((await state(a,'profile')).briefProgress,undefined);
    now+=day;
    assert.equal((await submit(a,{...payload,requestId:randomUUID()})).status,409);
    const next=await state(a);
    assert.notEqual(next.brief.id,a.state.brief.id);
    assert.equal(next.entered,undefined);
    assert.deepEqual(next.briefProgress,{entries:1,best:100,perfect:1});
    assert.equal(next.wardrobe.coins,a.state.wardrobe.coins+100);
  }finally{
    await new Promise(resolve=>server.close(resolve));
  }
});
