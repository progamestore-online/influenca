import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../server.mjs';
import {defaultGrade} from '../public/photo-grade.js';
import {defaultLook,defaultShot} from '../public/studio.js';

test('linked owners have isolated bounded draft collections and saving never posts',async()=>{
 const server=createGame(':memory:');await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 const call=async(cookie,path,method='GET',data)=>{const r=await fetch(base+'/api/'+path,{method,headers:{...(cookie?{cookie}:{}),...(method==='GET'?{}:{origin:base,'content-type':'application/json'})},...(data?{body:JSON.stringify(data)}:{})});return {status:r.status,data:r.status===204?null:await r.json()};};
 const guest=async()=>{const r=await fetch(base+'/api/state');return {cookie:r.headers.get('set-cookie').split(';')[0],state:await r.json()};};
 const link=async(person,owner)=>{const id=person.state.me.handle,receipt=server.characterAction(owner,{category:'character-link',action:'save',id,expected_revision:0,asset:{schema:1,id,revision:1}});const token=new URL(receipt.link_url).hash.slice(1);return call(person.cookie,'character-connect','POST',{action:'link',token:new URLSearchParams(token).get('token')});};
 try{
  const a=await guest(),b=await guest();assert.equal((await call(a.cookie,'studio/draft')).status,401);
  assert.equal((await call(null,'studio/draft')).status,401);
  assert.equal((await call(null,'studio/draft','POST',{recipe:{outfitId:'one'}})).status,401);
  assert.equal((await call(null,'studio/draft?outfitId=one','DELETE')).status,401);
  assert.equal((await link(a,'draft-owner-a')).status,200);assert.equal((await link(b,'draft-owner-b')).status,200);
  const recipe={outfitId:'one',name:'My look',tags:[],look:defaultLook,shot:defaultShot,photoStyle:'Original',effect:'None',light:'Editorial',kind:'photo',requestId:'b74f4374-fcf8-44f5-94f0-76e2fbc23455',grading:{version:2,...defaultGrade,brightness:12},revisions:{outfit:1},outfitWizardStage:'Edit',outfitWizardTab:'Adjust',outfitWizardAdjustment:'brightness'};
  const editorial={...recipe,photos:[{...recipe},{...recipe,shot:{...defaultShot,frame:1}}],photoIndex:1};
  assert.equal((await call(a.cookie,'studio/draft','POST',{recipe:editorial})).status,204);
  assert.deepEqual((await call(a.cookie,'studio/draft')).data.drafts[0].recipe,editorial);
  assert.equal((await call(a.cookie,'studio/draft','POST',{recipe:{...editorial,photos:Array(5).fill(recipe)}})).status,400);
  assert.equal((await call(a.cookie,'studio/draft','POST',{recipe:{...editorial,photos:[recipe,{...recipe,photoStyle:'invalid'}]}})).status,400);
  assert.equal((await call(a.cookie,'studio/draft','POST',{recipe})).status,204);
  const saved=(await call(a.cookie,'studio/draft')).data.drafts;
  assert.equal(saved.length,1);assert.deepEqual(saved[0].recipe,recipe);assert.equal(saved[0].outfitId,recipe.outfitId);assert.equal(saved[0].name,recipe.name);assert.ok(Number.isSafeInteger(saved[0].updatedAt));
  assert.deepEqual((await call(b.cookie,'studio/draft')).data.drafts,[]);
  assert.equal((await call(a.cookie,'studio/draft','POST',{recipe:{name:'bad'}})).status,400);
  assert.equal((await call(a.cookie,'studio/draft','POST',{recipe:{...recipe,unknown:true}})).status,400);
  assert.deepEqual((await call(a.cookie,'studio/draft')).data.drafts[0].recipe,recipe);
  assert.equal((await call(a.cookie,'studio/draft','POST',{recipe:{...recipe,name:'Everyday',outfitWizardStage:'Share'}})).status,204);
  const updated=(await call(a.cookie,'studio/draft')).data.drafts;assert.equal(updated.length,1);assert.equal(updated[0].recipe.name,'Everyday');
  for(let i=1;i<20;i++)assert.equal((await call(a.cookie,'studio/draft','POST',{recipe:{outfitId:'id'+i}})).status,204);
  assert.equal((await call(a.cookie,'studio/draft','POST',{recipe:{outfitId:'overflow'}})).status,400);
  assert.equal((await call(a.cookie,'studio/draft','POST',{recipe:{...recipe,name:'Party'}})).status,204);
  assert.deepEqual((await call(a.cookie,'state')).data.posts,a.state.posts);
  assert.equal((await call(a.cookie,'studio/draft?outfitId=one','DELETE')).status,204);
  assert.equal((await call(a.cookie,'studio/draft')).data.drafts.length,19);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
