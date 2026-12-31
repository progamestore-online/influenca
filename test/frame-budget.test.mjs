import test from 'node:test';
import assert from 'node:assert/strict';
import {createFrameBudget} from '../public/frame-budget.js';

test('preview frame budget limits rendering without accumulating missed frames', () => {
 const draw=createFrameBudget(32);
 assert.equal(draw(0),true);
 assert.equal(draw(16),false);
 assert.equal(draw(32),true);
 assert.equal(draw(NaN),false);
 assert.equal(draw(1000),true);
 assert.equal(draw(1001),false);
});
