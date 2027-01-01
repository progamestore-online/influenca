import assert from 'node:assert/strict';
import {test} from 'node:test';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createGame} from '../server.mjs';
import {designSlots,collectionLimit} from '../public/creations.js';
import {defaultLook} from '../public/studio.js';

test('catalog migrates old rows, pages a full collection and preserves retired saved recipes',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'influenca-catalog-')),file=join(dir,'game.sqlite');
 const legacy=new DatabaseSync(file);legacy.exec('CREATE TABLE brand_items(id TEXT PRIMARY KEY,brand TEXT NOT NULL,slot TEXT NOT NULL,design TEXT NOT NULL,created INTEGER NOT NULL)');legacy.close();
 const server=createGame(file).listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 const guest=async()=>{const r=await fetch(base+'/api/state');return r.headers.get('set-cookie').split(';')[0];};
 const call=async(cookie,path,data,status=200)=>{const r=await fetch(base+'/api/'+path,{method:data?'POST':'GET',headers:{Cookie:cookie,...(data?{Origin:base,'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined});assert.equal(r.status,status,path);return r.json();};
 try{
  const owner=await guest(),visitor=await guest(),brand=await call(owner,'save-brand',{first:0,last:0,style:0});
  const design=Object.fromEntries(designSlots.top.map(k=>[k,defaultLook[k]]));
  const responses=await Promise.all(Array.from({length:collectionLimit+1},()=>call(owner,'design-item',{slot:'top',design}).catch(e=>e)));
  const ids=responses.filter(x=>x.id).map(x=>x.id);assert.equal(ids.length,collectionLimit);assert.equal(responses.filter(x=>x instanceof Error).length,1);
  const page1=await call(visitor,`brand-items?brand=${brand.id}&page=1&limit=50`),page2=await call(visitor,`brand-items?brand=${brand.id}&page=2&limit=50`);
  assert.deepEqual([page1.total,page1.page,page1.pageSize,page1.totalPages,page1.items.length,page2.items.length],[120,1,50,3,50,50]);
  assert.equal(new Set([...page1.items,...page2.items].map(x=>x.id)).size,100);
  assert.equal((await call(visitor,`brand-items?brand=${brand.id}`)).pageSize,12);
  assert.equal((await call(visitor,`brand-items?brand=${brand.id}&category=shoes`)).total,0);
  assert.equal((await call(visitor,'state')).creations.brands.find(x=>x.id===brand.id).items.length,0);
  const id=page1.items[0].id;await call(visitor,'collect-brand-item',{item:id,collect:true});await call(visitor,'wear-brand-item',{item:id,expectedLook:defaultLook,expectedWorn:[]});
  await call(visitor,'retire-brand-item',{item:id,retired:true},404);await call(owner,'retire-brand-item',{item:id,retired:true});
  assert.equal((await call(visitor,`brand-items?brand=${brand.id}`)).total,119);
  await call(visitor,`brand-items?brand=${brand.id}&retired=true`,null,403);
  const retired=await call(owner,`brand-items?brand=${brand.id}&retired=true`);assert.equal(retired.items[0].id,id);assert.equal(retired.items[0].retired,true);
  const saved=await call(visitor,'state');assert.equal(saved.creations.collection[0].id,id);assert.equal(saved.creations.worn[0].id,id);
  const closet=(await call(visitor,'my-closet')).items.filter(item=>item.id===id);assert.equal(closet.length,1);assert.equal(closet[0].retired,true);assert.equal(closet[0].collected,true);assert.equal(closet[0].brand.id,brand.id);assert.deepEqual(closet[0].design,design);assert.deepEqual((await call(visitor,'state')).me.look,saved.me.look);
  await call(owner,'retire-brand-item',{item:id,retired:false});assert.equal((await call(visitor,`brand-items?brand=${brand.id}`)).total,120);
  const db=new DatabaseSync(file);assert.equal(db.prepare('SELECT retired FROM brand_items WHERE id=?').get(id).retired,0);db.close();
 }finally{await new Promise(r=>server.close(r));rmSync(dir,{recursive:true,force:true});}
});
