import assert from 'node:assert/strict';
import { test } from 'node:test';
import { releaseTouchSelect, restoreSelectFocus } from '../public/select-focus.js';
test('touch dropdown selection dismisses the old picker without focusing the replacement; desktop retains keyboard focus',()=>{
 const calls=[],previous={blur:()=>calls.push('blur')},replacement={focus:options=>calls.push(options)};
 releaseTouchSelect(previous,true);
 restoreSelectFocus(replacement,true);
 assert.deepEqual(calls,['blur']);
 releaseTouchSelect(previous,false);
 restoreSelectFocus(replacement,false);
 assert.deepEqual(calls,['blur',{preventScroll:true}]);
 restoreSelectFocus(null,false);
});
