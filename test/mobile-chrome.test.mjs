import assert from 'node:assert/strict';
import {test} from 'node:test';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {createGame} from '../server.mjs';

const executable = [process.env.CHROMIUM_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'].find(p=>p && existsSync(p));
test('mobile chrome has labeled touch targets and no horizontal overflow', {skip:!executable}, async t=>{
 const server=createGame(':memory:'); await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 const browser=await chromium.launch({executablePath:executable,headless:true,args:['--no-sandbox']});
 t.after(()=>browser.close());
 for(const [width,height] of [[390,844],[320,568]]){
  const page=await browser.newPage({viewport:{width,height}});
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.locator('nav button[data-id=home]').waitFor();
  const nav=page.locator('nav button:visible');
  assert.deepEqual(await nav.allTextContents(),['Feed','Discover','Studio','Wardrobe','Profile']);
  for(const button of await nav.all()){
   const box=await button.boundingBox(); assert.ok(box.height>=44 && box.width>=44);
   assert.ok(parseFloat(await button.locator('span').evaluate(el=>getComputedStyle(el).fontSize))>=11);
  }
  for(const selector of ['.brand','.header-refresh']) assert.ok((await page.locator(selector).boundingBox()).height>=44);
  assert.equal(await page.locator('.feed-tools button[data-action=feed-refresh]').count(),0);
  for(const id of ['home','explore','studio','outfits','profile']){
   await page.locator(`nav button[data-id=${id}]`).click();
   await page.waitForTimeout(300);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${width}px ${id} overflow`);
   for(const tab of await page.locator('#context-tabs button:visible').all()) assert.ok((await tab.boundingBox()).height>=44);
  }
  await page.close();
 }
});
