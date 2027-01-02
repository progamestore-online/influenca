import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {existsSync,readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {createGame} from '../server.mjs';

const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
test('draft guard recognizes all shared Studio pages',()=>{
 const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.match(app,/\['studio','star','runway'\]\.includes\(page\)/);
 assert.match(app,/ranked\.length\?`<ol>/);
});
test('issue 73 mobile views', {skip:!existsSync(chrome),timeout:120000},async()=>{
 const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');
 const browser=await chromium.launch({executablePath:chrome,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try {for(const [width,height] of [[390,844],[320,568]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const chip=await page.evaluate(()=>{const container=document.createElement('div');container.className='creation-tags';container.innerHTML='<button>#Brand ? Item</button><button>?? Venue</button>';document.querySelector('#main').append(container);const heights=[...container.children].map(e=>e.getBoundingClientRect().height);container.remove();return heights});assert.ok(chip.every(h=>h>=44));
  await page.locator('nav button[data-id=studio]').click();
  for(const tab of ['runway','star']){
   await page.locator(`#context-tabs [data-id=${tab}]`).click();
   if(tab==='runway'){await page.locator('[data-action=runway-enter]').waitFor();assert.equal(await page.locator('.leaderboard ol').count(),0);assert.match(await page.locator('.leaderboard').innerText(),/first entry/i);}
   await page.locator('#context-tabs [data-action=studio-drafts]').click();
   await page.waitForFunction(()=>!document.querySelector('dialog')?.textContent.includes('Loading draftsâ€¦'));
   await page.locator('dialog [data-action=close]').click();
  }
  await page.locator('nav button[data-id=studio]').click();
  assert.equal(await page.locator('.capture-actions button').evaluateAll(es=>es.every(e=>getComputedStyle(e).whiteSpace==='nowrap')),true);
  await page.locator('nav button[data-id=outfits]').click();await page.locator('[data-action=create-wardrobe-draft]').click();
  assert.equal(await page.locator('.draft-actions').evaluate(e=>getComputedStyle(e).position),'fixed');
  const dock=await page.locator('.draft-actions').boundingBox(),nav=await page.locator('nav').boundingBox();assert.ok(dock.y+dock.height<=nav.y+2);
  await page.locator('[data-action=cancel-wardrobe-draft]').click();await page.locator('nav button[data-id=profile]').click();await page.locator('[data-action=profile-open]').click();
  const boxes=await page.locator('.look-editor-header button').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {top:r.top,right:r.right}}));assert.ok(boxes.every(b=>Math.abs(b.top-boxes[0].top)<2&&b.right<=width));
  await page.locator('.look-editor-header [data-action=edit-pet]').click();await page.locator('.pet-editor button[value=save]').waitFor();await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));await page.waitForFunction(()=>scrollY>0);
  const pet=await page.locator('.pet-editor button[value=save]').boundingBox(),nav2=await page.locator('nav').boundingBox();assert.ok(pet.y+pet.height<=nav2.y,JSON.stringify({pet,nav2,info:await page.evaluate(()=>({scrollY,body:document.body.scrollHeight,main:document.querySelector("#main").getBoundingClientRect().bottom,classes:document.body.className}))}));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);await page.close();
 }}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
});

