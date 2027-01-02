import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {createGame} from '../server.mjs';

const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
test('mobile studio and outfit wizard animate all expressive motions', {skip:!existsSync(chrome),timeout:300000}, async()=>{
 const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');
 const browser=await chromium.launch({executablePath:chrome,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  for(const [width,height] of [[390,844],[320,568]]){
   const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true});const page=await context.newPage();const errors=[],badResponses=[];page.on('response',r=>{if(r.status()>=400)badResponses.push(`${r.status()} ${r.url()}`)});
   await page.route('**/favicon.ico',route=>route.fulfill({status:204,body:''}));await page.route('**/api/studio/draft',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({owner:null,drafts:[]})}));
   page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
   await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.locator('nav button[data-id=studio]').click();
   await page.locator('[data-dock-tab=Motion]').click();
   for(let i=8;i<12;i++){
    const choice=page.locator(`[data-studio-panel=motion] [data-dock-choice="${i}"]`);await choice.scrollIntoViewIfNeeded();const box=await choice.boundingBox();assert.ok(box.width>=44&&box.height>=44);await choice.click();
    await page.waitForTimeout(500);assert.equal(await page.locator('[data-motion]').inputValue(),String(i));assert.equal(await page.locator('#stage').getAttribute('data-render-finish'),'natural');
   }
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await page.locator('nav button[data-id=outfits]').click();await page.locator('[data-action=create-wardrobe-draft]').click();await page.locator('[data-action=save-wardrobe-draft]').click();
   const post=page.locator('[data-action=post-outfit]').first();await post.waitFor({state:'attached'});await post.evaluate(e=>e.closest('details').open=true);await post.click();
   await page.locator('[data-wizard-kind]').selectOption('clip');
   for(let i=8;i<12;i++){
    const choice=page.locator(`[data-wizard-motion-choice="${i}"]`);await choice.scrollIntoViewIfNeeded();const box=await choice.boundingBox();assert.ok(box.width>=44&&box.height>=44);await choice.click();
    await page.waitForTimeout(500);assert.equal(await page.locator('[data-wizard-motion]').inputValue(),String(i));assert.equal(await page.locator('#wizard-preview').getAttribute('data-render-finish'),'natural');const first=await page.locator('#wizard-preview').evaluate(c=>c.toDataURL());await page.waitForTimeout(500);assert.notEqual(await page.locator('#wizard-preview').evaluate(c=>c.toDataURL()),first,'preview must animate');
   }
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[],JSON.stringify(badResponses));await context.close();
  }
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
});
