import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {createGame} from '../server.mjs';
import {defaultLook,defaultShot} from '../public/studio.js';
import {designSlots} from '../public/creations.js';

const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
test('lookbook ownership, bounded recipes, counters and public listings',async()=>{
 const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');const url='http://127.0.0.1:'+server.address().port;
 const guest=async()=>{const r=await fetch(url+'/api/state');return r.headers.get('set-cookie').split(';')[0];};
 const api=async(cookie,path,data,status=200)=>{const r=await fetch(url+'/api/'+path,{method:data?'POST':'GET',headers:{Cookie:cookie,...(data?{Origin:url,'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined});assert.equal(r.status,status,`${path}: ${await r.clone().text()}`);return r.json();};
 try{
  const owner=await guest(),viewer=await guest(),other=await guest();
  const brand=await api(owner,'save-brand',{first:0,last:0,style:0});
  const items=[];for(const slot of ['top','bottom']){const design=Object.fromEntries(designSlots[slot].map(k=>[k,defaultLook[k]]));items.push((await api(owner,'design-item',{slot,design})).id);}
  const data={season:0,theme:0,ending:0,items,cover:items};
  await api(owner,'save-lookbook',{...data,season:'Spring'},400);
  await api(owner,'save-lookbook',{...data,items:[items[0]]},400);
  await api(owner,'save-lookbook',{...data,items:[items[0],items[0]]},400);
  await api(owner,'save-lookbook',{...data,items:Array.from({length:9},(_,i)=>String(i))},400);
  await api(owner,'save-lookbook',{...data,cover:[]},400);
  await api(owner,'save-lookbook',{...data,title:'free text'},400);
  await api(other,'save-lookbook',data,403);
  await api(other,'save-brand',{first:1,last:1,style:0});
  const foreign=await api(other,'design-item',{slot:'top',design:Object.fromEntries(designSlots.top.map(k=>[k,defaultLook[k]]))});
  await api(owner,'save-lookbook',{...data,items:[items[0],foreign.id]},400);
  const book=await api(owner,'save-lookbook',data);
  await api(other,'retire-lookbook',{id:book.id,retired:true},404);
  assert.equal((await api(viewer,'lookbooks')).lookbooks[0].title,'Spring Velvet Capsule');
  assert.equal((await api(viewer,'lookbooks?brand='+brand.id)).lookbooks[0].items.length,2);
  await api(viewer,'try-lookbook',{id:book.id});await api(viewer,'try-brand-item',{item:items[0]});await api(viewer,'collect-brand-item',{item:items[0],collect:true});
  const state=await api(viewer,'state');await api(viewer,'wear-brand-item',{item:items[0],expectedLook:state.me.look,expectedWorn:[]});
  const worn=await api(viewer,'state');await api(viewer,'post',{kind:'photo',look:worn.me.look,shot:defaultShot,light:0,filter:0,effect:0,caption:0,tagItems:true},201);
  const insights=await api(owner,'brand-insights');assert.equal(insights.lookbooks[0].stats.posts,1);assert.equal(insights.items.find(i=>i.id===items[0]).stats.posts,1);assert.equal(insights.lookbooks[0].stats.tryons,1);assert.equal(insights.items.find(i=>i.id===items[0]).stats.tryons,2);assert.equal(insights.totals.collects,1);assert.equal(insights.totals.wears,1);
  await api(viewer,'brand-insights',undefined,403);
  await api(owner,'save-lookbook',{...data,id:book.id,theme:1});assert.equal((await api(viewer,'lookbooks')).lookbooks[0].title,'Spring Pearl Capsule');
  await api(other,'collect-lookbook',{id:book.id});await api(other,'collect-lookbook',{id:book.id});assert.equal((await api(other,'state')).creations.collection.length,2);assert.equal((await api(owner,'brand-insights')).lookbooks[0].stats.collects,1);
  await api(owner,'retire-lookbook',{id:book.id,retired:true});assert.equal((await api(viewer,'lookbooks')).lookbooks.length,0);
  await api(owner,'retire-lookbook',{id:book.id,retired:false});assert.equal((await api(viewer,'lookbooks')).lookbooks.length,1);
 }finally{await new Promise(r=>server.close(r));}
});

test('lookbook controls in mobile Chromium', {skip:!existsSync(chrome),timeout:120000},async()=>{
 const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');const browser=await chromium.launch({executablePath:chrome,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{for(const [width,height] of [[390,844],[320,568]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.evaluate(async()=>{const post=(path,data)=>fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}).then(r=>r.json());const {defaultLook}=await import('/studio.js'),{designSlots}=await import('/creations.js');await post('save-brand',{first:0,last:0,style:0});for(const slot of ['top','bottom'])await post('design-item',{slot,design:Object.fromEntries(designSlots[slot].map(k=>[k,defaultLook[k]]))});});
  await page.locator('nav button[data-id=profile]').click();await page.locator('[data-action=my-brand]').click();await page.locator('form[data-create=lookbook]').waitFor();
  await page.locator('[name=items]').nth(0).check();await page.locator('[name=items]').nth(1).check();await page.locator('[name=cover]').nth(0).check();await page.locator('form[data-create=lookbook] button[type=submit],form[data-create=lookbook] button.primary').click();
  await page.waitForFunction(async()=>{const r=await fetch('/api/lookbooks');return (await r.json()).lookbooks.length===1});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.equal(await page.locator('.lookbook-section button,.lookbook-section select').evaluateAll(es=>es.filter(e=>e.getClientRects().length).every(e=>e.getBoundingClientRect().height>=44)),true);
  await page.locator('nav button[data-id=explore]').click();await page.locator('[data-action=discover-tab][data-id=brands]').first().click();await page.locator('[data-action=try-lookbook]').first().click();await page.locator('#lookbook-preview').waitFor();await page.locator('dialog [data-action=close]').last().click();await page.locator('nav button[data-id=outfits]').click();await page.locator('[data-action=wardrobe-shop]:visible').first().click();await page.locator('.wardrobe-shop [data-action=view-lookbook]').first().click();await page.locator('dialog [data-action=collect-lookbook]').waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);await page.close();
 }}finally{await browser.close();await new Promise(r=>server.close(r));}
});
