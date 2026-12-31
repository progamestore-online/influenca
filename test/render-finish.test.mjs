import test from 'node:test';
import assert from 'node:assert/strict';
import {renderFinish} from '../src/render-finish.js';

test('finish status distinguishes successful magazine renders and fallback',()=>{
 assert.equal(renderFinish(true,true,true),'magazine');
 assert.equal(renderFinish(true,true,false),'fallback');
 assert.equal(renderFinish(false,true,false),'natural');
 assert.equal(renderFinish(true,false,false),'natural');
});
