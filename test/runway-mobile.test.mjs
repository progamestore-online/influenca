import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {createGame} from '../server.mjs';

const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
test('runway entry and vote controls fit mobile viewports',{skip:!existsSync(chrome),timeout:120000},async()=>{
 const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 const initial=await fetch(base+'/api/state?page=star'),cookie=initial.headers.get('set-cookie').split(';')[0];
 await fetch(base+'/api/runway/enter',{method:'POST',headers:{Cookie:cookie,Origin:base,'Content-Type':'application/json'},body:'{}'});
 const browser=await chromium.launch({executablePath:chrome,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  for(const [width,height] of [[390,844],[320,568]]){
   const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true});const page=await context.newPage();
   await page.goto(base);await page.locator('nav button[data-id=studio]').click();
   const tab=page.locator('#context-tabs [data-id=runway]');await tab.click();
   await page.locator('[data-action=runway-enter]').waitFor();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   const card=page.locator('.runway-card').first(),box=await card.boundingBox();assert.ok(box&&box.x>=0&&box.x+box.width<=width);
   const vote=card.locator('[data-action=runway-vote]');const button=await vote.boundingBox();assert.ok(button.width>=44&&button.height>=44);
   await vote.click();assert.equal(await page.locator('[data-action=runway-vote]').first().isDisabled(),true);
   await context.close();
  }
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
});
