import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createProfileEdits} from '../public/profile-edits.js';
const deferred=()=>{let resolve,reject;const promise=new Promise((r,j)=>{resolve=r;reject=j;});return {promise,resolve,reject};};
test('rapid profile edits coalesce, queue during slow save and preserve newer preview and unrelated fields',async()=>{
 let look={a:10,b:10,c:10,d:10},draft;const writes=[],busy=[],gates=[];
 const q=createProfileEdits({read:()=>look,save:async v=>{writes.push(v);const gate=deferred();gates.push(gate);await gate.promise;look=v;},onDraft:v=>draft=v,onBusy:v=>busy.push(v),onError:e=>{throw e;},onSettled:()=>{}});
 q.preview('a',17);assert.equal(draft.a,17);q.commit('a',17);await Promise.resolve();assert.equal(writes.length,1);assert.equal(q.busy,true);
 q.commit('b',4);q.commit('c',6);q.preview('d',18);assert.deepEqual(draft,{a:17,b:4,c:6,d:18});
 gates[0].resolve();await new Promise(r=>setImmediate(r));assert.deepEqual(writes[1],{a:17,b:4,c:6,d:10});assert.equal(draft.d,18);
 q.commit('d',18);gates[1].resolve();await new Promise(r=>setImmediate(r));assert.deepEqual(writes[2],{a:17,b:4,c:6,d:18});
 gates[2].resolve();await q.wait();assert.deepEqual(look,{a:17,b:4,c:6,d:18});assert.equal(draft,undefined);assert.deepEqual(busy,[true,false]);assert.equal(q.busy,false);
});
test('failed save does not blindly replay stale queued look; later deliberate edits can proceed',async()=>{
 let look={a:10,b:10},draft;const first=deferred(),writes=[],errors=[];
 const q=createProfileEdits({read:()=>look,save:async v=>{writes.push(v);if(writes.length===1)await first.promise;look=v;},onDraft:v=>draft=v,onBusy:()=>{},onError:e=>errors.push(e.message),onSettled:()=>{}});
 q.commit('a',2);await Promise.resolve();q.commit('b',4);first.reject(new Error('Character changed'));await q.wait();assert.deepEqual(errors,['Character changed']);assert.equal(writes.length,1);assert.equal(draft,undefined);assert.deepEqual(look,{a:10,b:10});
 look={a:20,b:10};await q.commit('b',4);assert.deepEqual(look,{a:20,b:4});
});
