import test from 'node:test';
import assert from 'node:assert/strict';
import {applyEditorialPreset,defaultGrade,gradePixels,validGrade} from '../public/photo-grade.js';
import {photoFilters} from '../public/safe-content.js';

test('versioned presets are deterministic and intensity zero restores the original pixels',()=>{
 const original=new Uint8ClampedArray([30,60,90,255,120,90,70,255,230,210,190,255,5,8,12,255]);
 for(const preset of photoFilters){
  const a=new Uint8ClampedArray(original),b=new Uint8ClampedArray(original);
  applyEditorialPreset(a,preset);applyEditorialPreset(b,preset);assert.deepEqual(a,b,preset);
  gradePixels(a,original,2,2,{version:2,...defaultGrade,intensity:0});
  assert.deepEqual(a,original,`${preset} at zero intensity`);
 }
 const noir=new Uint8ClampedArray(original);applyEditorialPreset(noir,'Ink');
 assert.equal(noir[0],noir[1]);assert.equal(noir[1],noir[2]);
});

test('adjustment recipe rejects invalid versions, unknown keys and non-finite values',()=>{
 assert.ok(validGrade({version:1,...defaultGrade}));
 assert.ok(validGrade({version:2,...defaultGrade}));
 assert.equal(validGrade({version:3,...defaultGrade}),false);
 assert.equal(validGrade({version:1,...defaultGrade,brightness:NaN}),false);
 assert.equal(validGrade({version:1,...defaultGrade,unknown:1}),false);
});

test('version-one adjustment output remains stable for previously published recipes',()=>{
 const original=new Uint8ClampedArray([30,60,90,255,120,90,70,255,230,210,190,255,5,8,12,255]);
 const image=new Uint8ClampedArray(original);image[0]=120;
 gradePixels(image,original,2,2,{version:1,...defaultGrade,intensity:70,brightness:20,focus:20,sharpen:15});
 assert.deepEqual([...image],[104,72,98,255,123,94,79,255,209,190,173,255,23,24,26,255]);
});
