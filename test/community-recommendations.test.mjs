import assert from 'node:assert/strict';
import {test} from 'node:test';
import {CommunityRecommendations,communityRecommendationsConfig,useCommunityRecommendations,validateRecommendation,readRecommendations,renderExternalRecommendation} from '../public/community-recommendations.js';
import {DatabaseSync} from 'node:sqlite';
import {gameApi} from '../game.mjs';
import {createGame} from '../server.mjs';
import {once} from 'node:events';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright-core';

// Synthetic contract-shaped data is not consumed before the platform contract exists.
const fixture={sourceRoute:'/synthetic/post/example',sourceIdentity:'synthetic:example',audienceApproved:true,reviewedCaption:'Example',reviewedAlias:'Example artist',withdrawn:false};

test('recommendations remain hidden at mobile widths while the contract is pending',()=>{
 for(const width of [320,390]){
  for(const enabled of [false,true]){
   assert.equal(CommunityRecommendations({enabled,viewportWidth:width,items:[fixture]}),'');
   assert.deepEqual(useCommunityRecommendations({enabled}),{items:[],status:'pending-platform-contract'});
  }
 }
 assert.deepEqual(useCommunityRecommendations(),{items:[],status:'pending-platform-contract'});
 assert.equal(CommunityRecommendations(),'');
});

test('recommendations config documents the platform blocker',()=>{
 assert.deepEqual(communityRecommendationsConfig,{enabled:false,blockedReason:'platform-issue-47'});
 assert.equal(Object.isFrozen(communityRecommendationsConfig),true);
});

const approved=(id='00000000-0000-4000-8000-000000000001')=>({sourceGame:'canvas-club',sourcePostId:id,sourcePostRoute:'https://canvas-club.progamestore.online/?drawing='+id,approvalToken:'synthetic',withdrawalSignal:false,reviewedCaption:'Reviewed art',reviewedAlias:'Approved character',contentClass:'character-content-object',eligible:true});

test('shape validation fails closed for missing or unsafe fields',()=>{
 const valid=approved();assert.equal(validateRecommendation(valid).eligible,true);
 for(const change of [{approvalToken:null},{reviewedCaption:''},{reviewedAlias:''},{contentClass:'public-post'},{withdrawalSignal:true},{withdrawalSignal:null},{eligible:false},{sourcePostRoute:'https://evil.example/'},{sourcePostRoute:'https://canvas-club.progamestore.online/'}])assert.equal(validateRecommendation({...valid,...change}).eligible,false,JSON.stringify(change));
});

test('injected reader is disabled by default, fails closed and handles timeout',async()=>{
 let calls=0,warnings=0;const reader=()=>{calls++;throw Error('offline');};
 assert.deepEqual(await readRecommendations({reader,verify:()=>true}),[]);assert.equal(calls,0);
 assert.deepEqual(await readRecommendations({enabled:true,reader,verify:()=>true,warn:()=>warnings++}),[]);assert.equal(warnings,1);
 assert.deepEqual(await readRecommendations({enabled:true,reader:()=>new Promise(()=>{}),verify:()=>true,timeoutMs:10,warn:()=>warnings++}),[]);assert.equal(warnings,2);
 assert.deepEqual(await readRecommendations({enabled:true,reader:()=>[approved()],verify:()=>false}),[]);
 const id='canvas-club:'+approved().sourcePostId;
 assert.deepEqual(await readRecommendations({enabled:true,reader:()=>[approved()],verify:()=>true,seenExternalIds:[id]}),[]);
});

test('external card uses reviewed fields and no local actions',async()=>{
 const [item]=await readRecommendations({enabled:true,reader:()=>[approved()],verify:()=>true});
 for(const width of [320,390]){
  const html=renderExternalRecommendation(item,{viewportWidth:width});
  for(const value of ['rec-card--external','Canvas Club',item.sourcePostRoute,'Reviewed art','Approved character'])assert.ok(html.includes(value));
  assert.doesNotMatch(html,/data-action="(?:like|comment|follow)/);
 }
 assert.equal(renderExternalRecommendation({...item,sourcePostRoute:'https://evil.example'}),'');
});

test('home feed mixes verified external cards at six local cards and deduplicates pages',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const recs=Array.from({length:8},(_,index)=>approved(`00000000-0000-4000-8000-${String(index+1).padStart(12,'0')}`));
 const handle=gameApi({exec:s=>db.exec(s),prepare:s=>db.prepare(s),transaction:f=>f()},{now:()=>1800000000000,recommendations:{enabled:true,reader:()=>recs,verify:()=>true}});
 const request=(path,cookie)=>handle(new Request('http://local/api/'+path,{headers:cookie?{cookie}:{}}));
 const session=await request('state'),cookie=session.headers.get('set-cookie').split(';')[0],player=(await session.json()).me.id;
 const insert=db.prepare("INSERT INTO posts(id,author,caption,location,type,artwork,created) VALUES (?,?,'','Studio','image/jpeg','studio.jpg',?)");
 for(let i=0;i<50;i++)insert.run('local-'+i,player,1800000000000-i);
 const first=await (await request('feed',cookie)).json();assert.equal(first.posts[6].kind,'external');
 const second=await (await request('feed?after='+encodeURIComponent(first.nextCursor),cookie)).json();
 const external=[...first.posts,...second.posts].filter(p=>p.kind==='external');
 assert.ok(external.length>3);assert.equal(new Set(external.map(p=>p.id)).size,external.length);
 assert.ok(!JSON.stringify(external).includes('approvalToken'));
});

const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
test('synthetic external card renders without local controls on mobile',{skip:!existsSync(chrome),timeout:120000},async()=>{
 const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');
 const browser=await chromium.launch({executablePath:chrome,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const [item]=await readRecommendations({enabled:true,reader:()=>[approved()],verify:()=>true});
 try{
  for(const [width,height] of [[320,568],[390,844]]){
   const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true});const page=await context.newPage();
   await page.route('**/api/state?page=home',async route=>{const response=await route.fetch(),data=await response.json();data.feed.posts.unshift(item);await route.fulfill({response,json:data});});
   await page.goto(`http://127.0.0.1:${server.address().port}/`);
   const card=page.locator('.rec-card--external');await card.waitFor();
   assert.equal(await card.locator('a').getAttribute('href'),item.sourcePostRoute);
   assert.equal(await card.locator('button').count(),0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   const box=await card.locator('a').boundingBox();assert.ok(box.width>=44&&box.height>=44);
   await context.close();
  }
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
});
