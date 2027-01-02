import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {existsSync,readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {createGame} from '../server.mjs';
import {translate} from '../public/i18n.js';

test('repaired translations contain no replacement question marks',()=>{
 for(const key of ['Ankle-strap pumps','Platform buckle boots','Contrast high-top trainers','Shoe arch','Clothing','Wishlist','Add to wishlist','Remove from wishlist','Wishlist could not be saved.','Keep','Discard','Back to outfit','Confirm purchase','Item purchased.','Page']) for(const lang of ['zh','ja','ko']) assert.doesNotMatch(translate(key,lang),/\?/);
 const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.match(app,/Try on'\)} →/);assert.match(app,/Trending creator'\)} ·/);
});
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
test('mobile feed, studio and profile polish', {skip:!existsSync(chrome),timeout:120000},async()=>{
 const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');
 const browser=await chromium.launch({executablePath:chrome,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try {for(const [width,height] of [[390,844],[320,568]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});const errors=[];page.on('response',r=>{if(r.status()===404)errors.push(r.url())});
  await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.waitForSelector('nav');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.equal(await page.locator('.post-header small').evaluateAll(es=>es.some(e=>/ \? /.test(e.textContent))),false);
  await page.locator('nav button[data-id=studio]').click();await page.locator('[data-dock-tab=Motion]').click();
  const data=await page.evaluate(()=>{const rect=s=>document.querySelector(s).getBoundingClientRect(),a=rect('[data-studio-panel=motion] .studio-choice-chips'),b=rect('[data-action=preview-motion]'),v=rect('.viewfinder span');return {overlap:a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom,badge:Number(getComputedStyle(document.querySelector('.viewfinder')).zIndex)>0 && v.left>=rect('.stage').left && v.right<=rect('.stage').right,overflow:document.documentElement.scrollWidth>innerWidth,small:[...document.querySelectorAll('nav button, .studio-dock-tabs button, .studio-choice-chips button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&(r.width<44||r.height<44)}).length};});
  assert.deepEqual(data,{overlap:false,badge:true,overflow:false,small:0});
  await page.locator('nav button[data-id=profile]').click();const settings=page.locator('[data-action=profile-settings]');await settings.waitFor();assert.equal(await settings.evaluate(e=>getComputedStyle(e).gridColumnEnd),'-1');
  assert.deepEqual(errors,[]);await page.close();
 }}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
});

