import test from 'node:test';
import assert from 'node:assert/strict';
import {createFrameBudget,createFrameQueue} from '../public/frame-budget.js';

test('preview frame budget limits rendering without accumulating missed frames', () => {
 const draw=createFrameBudget(32);
 assert.equal(draw(0),true);
 assert.equal(draw(16),false);
 assert.equal(draw(32),true);
 assert.equal(draw(NaN),false);
 assert.equal(draw(1000),true);
 assert.equal(draw(1001),false);
});

test('preview queue renders one item per frame and drops work for old views',()=>{
 const frames=new Map(),drawn=[];
 let nextFrame=0;
 const queue=createFrameQueue(item=>drawn.push(item),callback=>{
  frames.set(++nextFrame,callback);
  return nextFrame;
 },id=>frames.delete(id));
 const tick=()=>{
  assert.equal(frames.size,1);
  const [id,callback]=frames.entries().next().value;
  frames.delete(id);
  callback();
 };
 queue.add('first');
 queue.add('first');
 queue.add('offscreen');
 queue.add('next');
 queue.remove('offscreen');
 tick();
 assert.deepEqual(drawn,['first']);
 tick();
 assert.deepEqual(drawn,['first','next']);
 queue.add('old view');
 queue.clear();
 assert.equal(frames.size,0);
 queue.add('new view');
 tick();
 assert.deepEqual(drawn,['first','next','new view']);
});
