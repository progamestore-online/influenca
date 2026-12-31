import assert from 'node:assert/strict';import {once} from 'node:events';import {test} from 'node:test';import {randomUUID} from 'node:crypto';import {createGame} from '../server.mjs';import {defaultLook,defaultShot,shapeControls,expressionFor,neutralPose,legacyPoseKeys,fashionPoses,poseControls,sequencePose,fashionMotion,motions} from '../public/studio.js';
test('custom face and body sliders persist, expressions and choreography are bounded immutable shot recipes',async()=>{
const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
const r=await fetch(base+'/api/state'),cookie=r.headers.get('set-cookie').split(';')[0];
async function call(action,data,status=200){const r=await fetch(base+'/api/'+action,{method:data?'POST':'GET',headers:{Cookie:cookie,...(data?{Origin:base,'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined});assert.equal(r.status,status,action);return r.json()}
try{
const look={...defaultLook,faceWidthMorph:20,noseWidthMorph:0,shoulderMorph:18,smileMorph:12};
await call('look',{...look,noseWidthMorph:21},400);await call('look',look);
let state=await call('state');assert.equal(state.me.look.faceWidthMorph,20);assert.equal(state.me.look.noseWidthMorph,0);
const expression={...expressionFor(look),smileMorph:20,mouthOpenMorph:17},manual={...neutralPose(),rightWrist:55,rightArmForward:90};
const shot={...defaultShot,pose:3,manual,expression,turn:110,motion:5,sequence:[manual,{...manual,rightArmForward:10}]};
const payload={kind:'clip',look,shot,filter:0,effect:0,light:0,caption:0,requestId:randomUUID()};
await call('post',{...payload,shot:{...shot,turn:181}},400);
await call('post',{...payload,shot:{...shot,easing:'bounce'}},400);
await call('post',{...payload,shot:{...shot,loop:'true'}},400);
await call('post',{...payload,shot:{...shot,sequence:[manual]}},400);
await call('post',{...payload,shot:{...shot,sequence:[manual,manual,manual,manual]}},400);
await call('post',{...payload,shot:{...shot,sequence:[manual,{...manual,rightWrist:71}]}},400);
await call('post',{...payload,shot:{...shot,sequence:[manual,{...manual,rightWrist:null}]}},400);
await call('post',{...payload,shot:{...shot,sequence:[manual,{...manual,unknownJoint:0}]}},400);
await call('post',{...payload,shot:{...shot,sequence:[manual,[]]}},400);
await call('post',{...payload,shot:{...shot,expression:{...expression,smileMorph:40}}},400);
const posted=await call('post',{...payload,shot:{...shot,easing:'linear',loop:true}},201);await call('look',{...look,faceWidthMorph:10,smileMorph:10});
state=await call('state');const recipe=state.posts.find(p=>p.id===posted.id).recipe;
assert.equal(recipe.shot.easing,'linear');assert.equal(recipe.shot.loop,true);assert.equal(recipe.look.faceWidthMorph,20);assert.equal(recipe.shot.turn,110);assert.deepEqual(recipe.shot.expression,expression);assert.deepEqual(recipe.shot.sequence,shot.sequence);assert.equal(state.me.look.smileMorph,10);
const legacy=Object.fromEntries(legacyPoseKeys.map(key=>[key,0]));
const legacyLook=Object.fromEntries(Object.entries(defaultLook).filter(([key])=>!Object.hasOwn(shapeControls,key)));
await call('look',defaultLook);
await call('post',{kind:'photo',look:legacyLook,shot:{pose:3,frame:0,manual:legacy},filter:0,effect:0,light:0,caption:0},201);
}finally{await new Promise(r=>server.close(r))}
});

test('fashion presets and bounded timeline interpolation use finite joint values and legacy defaults',()=>{
 assert.equal(fashionPoses.length,7);
 for(const preset of fashionPoses)for(const [key,value] of Object.entries(preset.joints)){
   assert.ok(Object.hasOwn(poseControls,key));assert.ok(Number.isInteger(value));
   assert.ok(value>=poseControls[key].min&&value<=poseControls[key].max);
 }
 const a=neutralPose(),b={...a,rightArm:100};
 assert.equal(sequencePose([a,b],.25).rightArm,15.625);
 assert.equal(sequencePose([a,b],.25,'linear').rightArm,25);
 assert.equal(sequencePose([a,b],1,'linear',true).rightArm,0);
 assert.equal(sequencePose([a,b],1,'smooth',false).rightArm,100);
 assert.ok(Object.values(sequencePose([a,{...b,rightArm:Infinity}],.5)).every(Number.isFinite));
});

test('new motion loops are finite and return to their starting pose',()=>{
 assert.deepEqual(motions.slice(0,6),['Still','Wave','Runway turn','Peace pose','Fashion sway','Custom sequence']);
 for(const id of [6,7]){
  const start=fashionMotion(id,0),end=fashionMotion(id,2.6);
  assert.ok(Object.keys(start).length>0);
  for(const key of Object.keys(start)){assert.ok(Math.abs(start[key]-end[key])<1e-9);assert.ok(Object.hasOwn(poseControls,key));}
  for(let step=0;step<=100;step++)for(const value of Object.values(fashionMotion(id,step*2.6/100)))assert.ok(Number.isFinite(value));
 }
});
