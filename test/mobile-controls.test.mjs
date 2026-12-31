import {test} from 'node:test';import assert from 'node:assert/strict';
import {directControl,lookChoiceButtons,updateLookChoices} from '../public/profile-palette.js';
import {installPageZoomGuard,preventPageZoom} from '../public/app-gestures.js';
import {clothes} from '../public/studio.js';
test('colour swatches and eyeliner are standalone pressed buttons, not nested labels/selects',()=>{
 for(const key of ['eyeLiner','lipColor','eyeLinerColor','lashColor','nails','hair','skin','browColor'])assert.equal(directControl(key),true);
 assert.equal(directControl('hairstyle'),false);
 for(const key of ['lipColor','eyeLiner']){const html=lookChoiceButtons(key,clothes[key],2,key,x=>x,x=>x);assert.equal((html.match(/<button /g)||[]).length,clothes[key].length); assert.ok(!/<select|<label/.test(html));assert.equal((html.match(/aria-pressed="true"/g)||[]).length,1);assert.match(html,new RegExp(`data-look-choice="${key}" data-look-index="2"`));}
 const states=[0,1,2].map(i=>({dataset:{lookIndex:i},pressed:'',setAttribute(k,v){if(k==='aria-pressed')this.pressed=v}})),current={textContent:''},group={dataset:{lookChoiceGroup:'lipColor'},querySelector:()=>current,querySelectorAll:()=>states};
 updateLookChoices({querySelectorAll:()=>[group]},{lipColor:2},clothes,x=>x);assert.deepEqual(states.map(b=>b.pressed),['false','false','true']);assert.equal(current.textContent,clothes.lipColor[2][0]);
});
test('document gesture guard blocks pinch, not a tap or one-finger scrolling',()=>{
 let prevented=0;const event=(type,touches,cancelable=true)=>({type,touches,cancelable,preventDefault:()=>prevented++});
 preventPageZoom(event('touchmove',[{}]));preventPageZoom(event('touchstart',[{},{}]));assert.equal(prevented,0);
 preventPageZoom(event('touchmove',[{},{}]));preventPageZoom(event('gesturestart',[]));preventPageZoom(event('gesturechange',[],false));assert.equal(prevented,2);
 const calls=[];installPageZoomGuard({addEventListener:(...x)=>calls.push(x)});assert.equal(calls.length,4);assert.ok(calls.every(c=>c[2].passive===false&&c[2].capture===true));
});
