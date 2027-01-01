import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createGame} from '../server.mjs';
import {defaultGrade} from '../public/photo-grade.js';
import {defaultLook,defaultShot} from '../public/studio.js';
import {createStudioDraftBuffer} from '../public/studio-draft-buffer.js';

const draftRecipe=(look,extra={})=>({
 outfitId:'current',name:'Current look',look,shot:defaultShot,photoStyle:'Original',effect:'None',light:'Editorial',
 kind:'photo',requestId:randomUUID(),grading:{version:2,...defaultGrade,brightness:12},revisions:{outfit:0},
 outfitWizardStage:'Edit',outfitWizardTab:'Adjust',outfitWizardAdjustment:'brightness',...extra,
});
test('linked owners have versioned, bounded drafts and private retries never publish',async()=>{
 const server=createGame(':memory:');await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 const call=async(cookie,path,method='GET',data)=>{
  const response=await fetch(base+'/api/'+path,{method,headers:{...(cookie?{cookie}:{}),...(method==='GET'?{}:{origin:base,'content-type':'application/json'})},...(data?{body:JSON.stringify(data)}:{})});
  return {status:response.status,data:response.status===204?null:await response.json()};
 };
 const guest=async()=>{const r=await fetch(base+'/api/state');return {cookie:r.headers.get('set-cookie').split(';')[0],state:await r.json()};};
 const link=async(person,owner)=>{
  const id=person.state.me.handle;
  const receipt=server.characterAction(owner,{category:'character-link',action:'save',id,expected_revision:0,asset:{schema:1,id,revision:1}});
  const token=new URLSearchParams(new URL(receipt.link_url).hash.slice(1)).get('token');
  return call(person.cookie,'character-connect','POST',{action:'link',token});
 };
 const list=async(person)=>(await call(person.cookie,'studio/draft')).data.drafts;
 const save=(person,id,revision,recipe)=>call(person.cookie,'studio/draft','POST',{id,revision,recipe,owner:person.state.me.id});
 const discard=(person,id,revision)=>call(person.cookie,'studio/draft?'+new URLSearchParams({id,revision,owner:person.state.me.id}),'DELETE');
 try{
  const a=await guest(),b=await guest(),id=randomUUID(),copy=randomUUID();
  assert.equal((await call(a.cookie,'studio/draft')).status,401);
  assert.equal((await call(null,'studio/draft')).status,401);
  assert.equal((await save(a,id,0,draftRecipe(a.state.me.look))).status,401);
  assert.equal((await discard(a,id,1)).status,401);
  assert.equal((await link(a,'draft-owner-a')).status,200);
  assert.equal((await link(b,'draft-owner-b')).status,200);

  const old=draftRecipe(a.state.me.look);
  assert.equal((await call(a.cookie,'studio/draft','POST',{recipe:old})).status,204);
  const [legacy]=await list(a);
  assert.deepEqual(legacy.recipe,old);
  assert.equal(legacy.revision,1);
  assert.equal((await discard(a,legacy.id,1)).status,204);

  const recipe=draftRecipe(a.state.me.look,{caption:2,tagItems:false,outfitWizardStage:'Share'});
  const editorial={...recipe,photos:[{...recipe},{...recipe,shot:{...defaultShot,frame:1}}],photoIndex:1};
  const saved=await save(a,id,0,editorial);
  assert.equal(saved.status,200);
  assert.equal(saved.data.revision,1);
  assert.deepEqual((await save(a,id,0,editorial)).data,saved.data,'same operation is replayed when a reply is lost');
  assert.deepEqual((await list(a))[0].recipe,editorial);
  assert.equal((await save(a,id,0,recipe)).status,409,'an older revision cannot overwrite newer data');
  assert.deepEqual(await list(b),[]);
  assert.equal((await save(b,id,0,draftRecipe(b.state.me.look))).status,404);
  assert.equal((await discard(b,id,1)).status,404);
  assert.equal((await discard(a,id,0)).status,409);
  assert.equal((await save(a,id,1,{...editorial,photos:Array(5).fill(recipe)})).status,400);
  assert.equal((await save(a,id,1,{...editorial,photos:[recipe,{...recipe,photoStyle:'invalid'}]})).status,400);
  assert.equal((await save(a,id,1,{...recipe,caption:999})).status,400);
  assert.equal((await save(a,id,1,{...recipe,tagItems:'false'})).status,400);
  assert.equal((await save(a,id,1,{...recipe,shot:{...defaultShot,sequence:[{freeText:'x'}]}})).status,400);
  assert.equal((await save(a,id,1,{...recipe,outfitId:randomUUID(),revisions:{outfit:1}})).status,404);
  assert.equal((await save(a,id,1,{...recipe,petRevision:1,petCapture:{position:'beside',pose:'standing'}})).status,409);
  assert.equal((await save(a,id,1,{...recipe,venue:'unavailable-venue'})).status,409);

  const outfitId=randomUUID(),otherOutfit=randomUUID();
  const outfit={id:outfitId,name:'Everyday',look:a.state.me.look,revision:0};
  assert.equal((await call(a.cookie,'outfits','POST',outfit)).status,200);
  assert.equal((await call(b.cookie,'outfits','POST',{...outfit,id:otherOutfit,look:b.state.me.look})).status,200);
  const fromOutfit={...recipe,outfitId,name:'Everyday',revisions:{outfit:1}};
  assert.equal((await save(a,id,1,{...fromOutfit,outfitId:otherOutfit})).status,404);
  assert.equal((await save(a,id,1,fromOutfit)).data.revision,2);
  assert.equal((await call(a.cookie,'outfits','POST',{...outfit,revision:1,name:'Dreamy'})).status,200);
  assert.equal((await save(a,id,2,fromOutfit)).status,409,'an old outfit revision is preserved without silently replacing it');
  assert.equal((await save(a,copy,0,{...recipe,requestId:randomUUID()})).status,200);
  assert.equal((await list(a)).length,2);
  for(let i=2;i<20;i++)assert.equal((await save(a,randomUUID(),0,recipe)).status,200);
  assert.equal((await save(a,randomUUID(),0,recipe)).status,409);
  assert.equal((await save(a,copy,1,recipe)).data.revision,2);
  assert.deepEqual((await call(a.cookie,'state')).data.posts,a.state.posts);
  assert.deepEqual((await call(a.cookie,'state')).data.me.look,a.state.me.look);
  assert.equal((await discard(a,copy,2)).status,204);
  assert.equal((await list(a)).length,19);
  assert.deepEqual((await list(a)).find(item=>item.id===id).recipe,fromOutfit);
 }finally{await new Promise(resolve=>server.close(resolve));}
});

test('draft buffer restores latest edit after reload and resumes a write with lost acknowledgement',async()=>{
 const values=new Map();
 const storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
 const id=randomUUID();
 const recipe=draftRecipe(defaultLook);
 const latest={...recipe,caption:1,tagItems:false,grading:{...recipe.grading,brightness:30}};
 let player='a',first=true;
 const calls=[];
 const send=async entry=>{
  calls.push(structuredClone(entry));
  if(first){first=false;throw new Error('response interrupted');}
  return {id,revision:entry.revision+1};
 };
 const create=()=>createStudioDraftBuffer({storage,owner:()=>player,send});
 const original=create();
 assert.equal(original.put(player,id,0,recipe),true);
 await original.flush(player);
 assert.equal(original.put(player,id,0,latest),true);
 const reloaded=create();
 assert.equal(reloaded.pending(player)[0].recipe.grading.brightness,30);
 assert.equal(reloaded.pending('b').length,0);
 player='b';await reloaded.flush('a');assert.equal(calls.length,1);
 player='a';await reloaded.flush(player);
 assert.deepEqual(calls.map(call=>[call.revision,call.recipe.grading.brightness]),[[0,12],[0,12],[1,30]]);
 assert.equal(calls[2].recipe.tagItems,false);
 assert.equal(calls[2].recipe.caption,1);
 assert.equal(create().pending(player).length,0);
});
