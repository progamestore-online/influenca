import {test} from 'node:test';import assert from 'node:assert/strict';
import {directControl,lookChoiceButtons,updateLookChoices} from '../public/profile-palette.js';
import {installPageZoomGuard,preventPageZoom} from '../public/app-gestures.js';
import {clothes,shapeControls} from '../public/studio.js';
import {editorModes,editorControls} from '../public/editor-groups.js';
import {hasTranslation} from '../public/i18n.js';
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

test('editor modes expose each active appearance setting once and keep category navigation localized',()=>{
 const controls=Object.entries(editorModes).flatMap(([mode,groups])=>Object.keys(groups).flatMap(group=>editorControls(mode,group)));
 const excluded=new Set(['car','scene','noseShape','mouthShape']); // Studio props and legacy stored presets without an editor control.
 const expected=[...Object.keys(clothes).filter(key=>!excluded.has(key)),...Object.keys(shapeControls)].sort();
 assert.deepEqual(controls.sort(),expected);
 assert.ok(editorControls('Character','Body').includes('skin'));
 assert.ok(editorControls('Beauty','Eyeliner').includes('eyeLiner'));
 assert.ok(editorControls('Beauty','Lips').includes('lipColor'));
 for(const language of ['zh','ja','ko'])for(const label of ['Character','Beauty','Wardrobe','Fine-tune','Apply full look']){
  assert.ok(hasTranslation(label,language),`missing ${language} translation for ${label}`);
 }
});
