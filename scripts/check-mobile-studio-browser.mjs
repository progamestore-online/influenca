// Local, in-memory mobile Studio and rendered Community thumbnail smoke test.
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {chromium} from 'playwright-core';
import {createGame} from '../server.mjs';
const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH??(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':'google-chrome'),args:['--use-angle=swiftshader']});
try{
 for(const [width,height] of [[390,844],[320,568]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.locator('nav [data-id=studio]').click();
  await page.waitForSelector('#stage[data-render-finish="natural"]',{timeout:30000});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.locator('[data-dock-group=Pose] .studio-choice-chips button').nth(1).click();
  assert.equal(await page.locator('select[data-shot=pose]').inputValue(),'1');
  await page.locator('[data-dock-tab=Lighting]').click();
  await page.locator('[data-dock-group=Lighting] .studio-choice-chips button').nth(1).click();
  assert.equal(await page.locator('[data-dock-group=Lighting] .studio-choice-chips button').nth(1).getAttribute('aria-pressed'),'true');
  for(const category of ['Pose','Set','Lighting','Face','FX']){
   await page.locator(`[data-dock-tab="${category}"]`).click();
   const result=await page.evaluate(()=>{const stage=document.querySelector('#stage').getBoundingClientRect();const panel=document.querySelector('.shoot-panel');panel.scrollTop=panel.scrollHeight;const controls=[...panel.querySelectorAll('button,select,summary')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');return {top:stage.top,bottom:stage.bottom,width:document.documentElement.scrollWidth,small:controls.filter(e=>{const r=e.getBoundingClientRect();return r.width<44||r.height<44}).map(e=>e.outerHTML.slice(0,100))};});
   assert.ok(result.top>=0&&result.bottom<=height,`${width} ${category}: stage ${JSON.stringify(result)}`);
   assert.ok(result.width<=width,`${width} ${category}: overflow ${result.width}`);
   assert.deepEqual(result.small,[],`${width} ${category}: small targets`);
  }
  assert.deepEqual(errors,[]);
  const thumbnail=await page.evaluate(async()=>{const [{captureCommunityThumbnail},{drawPhoto},{defaultLook,defaultShot}]=await Promise.all([import('/community-thumbnail.js'),import('/render3d.js'),import('/studio.js')]);const encoded=await captureCommunityThumbnail({look:defaultLook,shot:defaultShot,style:{}},drawPhoto,()=>({}));if(!encoded)return null;const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));const image=await createImageBitmap(new Blob([bytes],{type:'image/png'}));const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);const data=ctx.getImageData(0,0,c.width,c.height).data;return {size:bytes.length,signature:[...bytes.slice(0,8)],width:image.width,height:image.height,colors:new Set(Array.from({length:data.length/4},(_,i)=>`${data[i*4]},${data[i*4+1]},${data[i*4+2]}`)).size};});
  assert.ok(thumbnail&&thumbnail.size<=32768&&thumbnail.size>100&&thumbnail.colors>10,JSON.stringify(thumbnail));assert.deepEqual(thumbnail.signature,[137,80,78,71,13,10,26,10]);assert.equal(thumbnail.width,103);assert.equal(thumbnail.height,128);
  console.log(`${width}x${height}: dock and rendered PNG thumbnail passed (${thumbnail.size} bytes)`);await page.close();
 }
}finally{await browser.close();server.close();}
