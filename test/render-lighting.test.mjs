import test from 'node:test';
import {strict as assert} from 'node:assert';
import {lightSettings} from '../src/render-lighting.js';
import {renderFinish} from '../src/render-finish.js';

test('editorial lights have valid colours and positive intensity',()=>{
 assert.deepEqual(Object.keys(lightSettings),['Editorial','Golden hour','Soft pink','Runway','Moody']);
 for(const [name,[key,rim,intensity]] of Object.entries(lightSettings)){
  assert.match(key,/^#[0-9a-f]{6}$/i,`${name}: key`);
  assert.match(rim,/^#[0-9a-f]{6}$/i,`${name}: rim`);
  assert.ok(Number.isFinite(intensity)&&intensity>0,`${name}: intensity`);
 }
});
test('finish status reports natural, magazine and fallback',()=>{
 assert.equal(renderFinish(false,false,false),'natural');
 assert.equal(renderFinish(true,true,true),'magazine');
 assert.equal(renderFinish(true,true,false),'fallback');
});
