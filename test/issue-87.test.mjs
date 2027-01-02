import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {clothes,shopPrice} from '../public/studio.js';

test('Contrast high-top trainers exist in the catalogue',()=>{assert.ok(clothes.shoes.some(([name])=>name==='Contrast high-top trainers'));});
test('Mary Janes are a priced catalogue item',()=>{assert.equal(clothes.shoes[4][0],'Mary Janes');assert.equal(shopPrice('shoes',4),35);});

const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const section=(start,end)=>{const a=app.indexOf(start),b=app.indexOf(end,a);assert.ok(a>=0&&b>a);return app.slice(a,b);};
const implementation=section('function closetWearButton(item){','let closetViewer,')+'\n'+
 section('function showClosetItem(id,','async function openWardrobeItem(')+'\n'+
 section('async function addWardrobeItem(item){','let draftShop=');
const collect=section("      case 'wardrobe-collect': {","      case 'page':").replace("      case 'wardrobe-collect': {",'{').replace(/\bbreak;/g,'return;');

for(const [width,height] of [[390,844],[320,568]])test(`closet add and stale wear use mocked API at ${width}x${height}`,{skip:!existsSync(chrome),timeout:30000},async()=>{
 const browser=await chromium.launch({executablePath:chrome,headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
  await page.setContent('<style>button{min-height:44px} .outfit-toolbar{display:flex;flex-wrap:wrap;gap:6px} dialog{max-width:90vw;box-sizing:border-box}</style><main></main><dialog></dialog>');
  await page.evaluate(({implementation,collect})=>{
   const setup=`
    let state={me:{id:'owner'},wardrobe:{coins:100,owned:[]},creations:{worn:[],wardrobeItems:[]},petProfile:{pet:null}};
    let look={shoes:0,top:0},defaultLook={shoes:0,top:0},page='home',closetContext,closetItems=[],closetViewerVersion=0,rendererModule=null,outfitBusy=false,closetOwner,closetLoaded,closetError,wardrobeView;
    const dialog=document.querySelector('dialog'),main=document.querySelector('main');
    const requests=[],messages=[];let conflicts=0,serverLook={shoes:1,top:2};
    let item={id:'shoes:4',slot:'shoes',index:4,name:'Mary Janes',price:35,brand:null,owned:false,design:{shoes:4}};
    const t=x=>x,esc=x=>String(x),controlLabel=x=>x,catalog=()=>state.creations,itemKey=(k,i)=>k+':'+i;
    const releaseCurrentLookViewer=()=>{},loadRenderer=async()=>null,modal=(title,body)=>{dialog.innerHTML='<h2>'+title+'</h2>'+body;if(!dialog.open)dialog.showModal()},announce=x=>messages.push(x);
    const write=async(action,data)=>{requests.push({action,data:structuredClone(data)});if(action==='buy')return {coins:65,owned:[item.id]};if(action==='collect-brand-item')return {collected:true};if(action==='wear-item'){if(!conflicts++){const e=new Error('stale');e.status=409;throw e;}return {look:{...serverLook,shoes:4},worn:[]};}throw Error(action)};
    const api=async(path)=>{requests.push({action:path});if(path==='state?page=outfits')return {me:{look:serverLook},creations:{worn:[]}};if(path==='my-closet')return {items:[{...item,owned:true}]};throw Error(path)};
    const applyLook=value=>{look=value},renderOutfits=()=>{},navigate=async()=>true;
    ${implementation}
    document.addEventListener('click',async event=>{const button=event.target.closest('button');if(!button)return;const id=button.dataset.id;if(['wardrobe-collect','wardrobe-buy'].includes(button.dataset.action)){${collect}}else if(button.dataset.action==='closet-wear')await wearClosetItem(id)});
    window.fixture={openBrand(){item={id:'brand-item',slot:'shoes',index:4,name:'Brand shoes',price:0,brand:{id:'brand',name:'Label'},owned:false,design:{shoes:4}};closetContext={id:item.id,item};showClosetItem(item.id,true,closetContext)},open(){closetContext={id:item.id,item};showClosetItem(item.id,true,closetContext)},read(){return {state,look,requests,messages,item}}};
   `;
   (0,eval)(setup);
  },{implementation,collect});
  await page.evaluate(()=>window.fixture.open());
  const add=page.locator('dialog [data-action=wardrobe-buy]');assert.match(await add.innerText(),/Buy/);await page.waitForFunction(()=>document.querySelector('dialog [data-action=wardrobe-buy]')?.getBoundingClientRect().height>=44);await add.click();
  await page.locator('dialog [data-action=closet-wear]').waitFor();
  let result=await page.evaluate(()=>window.fixture.read());assert.deepEqual(result.look,{shoes:0,top:0});assert.deepEqual(result.requests[0],{action:'buy',data:{key:'shoes',index:4}});assert.equal(result.item.owned,true);assert.ok(result.messages.includes('Added to your wardrobe'));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.locator('dialog [data-action=closet-wear]').click();await page.waitForFunction(()=>window.fixture.read().messages.includes('Look updated'));
  result=await page.evaluate(()=>window.fixture.read());const wears=result.requests.filter(x=>x.action==='wear-item');assert.equal(wears.length,2);assert.deepEqual(wears[0].data.expectedLook,{shoes:0,top:0});assert.deepEqual(wears[1].data.expectedLook,{shoes:1,top:2});assert.deepEqual(result.look,{shoes:4,top:2});
  await page.evaluate(()=>window.fixture.openBrand());await page.locator('dialog [data-action=wardrobe-collect]').click();await page.locator('dialog [data-action=closet-wear]').waitFor();result=await page.evaluate(()=>window.fixture.read());assert.equal(result.item.owned,true);assert.ok(result.requests.some(x=>x.action==='collect-brand-item'&&x.data.item==='brand-item'&&x.data.collect===true));assert.deepEqual(result.look,{shoes:4,top:2});
 }finally{await browser.close();}
});
