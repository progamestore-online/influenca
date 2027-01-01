import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {gameApi} from '../game.mjs';
import {defaultLook} from '../public/studio.js';
import {designSlots} from '../public/creations.js';

test('home interleaves own and followed posts with real releases and survives a deleted cursor row',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());const clock=1800000000000;
 const handle=gameApi({exec:s=>db.exec(s),prepare:s=>db.prepare(s),transaction:f=>f()},{now:()=>clock});
 const request=(path,cookie)=>handle(new Request('http://local/api/'+path,{headers:cookie?{cookie}:{}}));
 const player=async()=>{const r=await request('state');return {cookie:r.headers.get('set-cookie').split(';')[0],id:(await r.json()).me.id};};
 const viewer=await player(),followed=await player(),other=await player(),brandOwner=await player();
 db.prepare('INSERT INTO follows VALUES (?,?)').run(viewer.id,followed.id);
 const insert=db.prepare("INSERT INTO posts(id,author,caption,location,type,artwork,created) VALUES (?,?,'','Studio','image/jpeg','studio.jpg',?)");
 for(let i=0;i<45;i++)insert.run('follow-'+i,followed.id,clock-i*1000);
 for(let i=0;i<12;i++)insert.run('suggest-'+i,other.id,clock-i*1000);
 insert.run('own-post',viewer.id,clock);
 db.prepare('INSERT INTO fashion_brands VALUES (?,?,?,?,?,?)').run('brand',brandOwner.id,0,0,0,clock);
 const design=Object.fromEntries(designSlots.top.map(key=>[key,defaultLook[key]]));
 const brandItem=db.prepare('INSERT INTO brand_items(id,brand,slot,design,created,retired) VALUES (?,?,?,?,?,?)');
 brandItem.run('brand-release','brand','top',JSON.stringify(design),clock,0);
 brandItem.run('retired-release','brand','top',JSON.stringify(design),clock,1);
 brandItem.run('collected-release','brand','top',JSON.stringify(design),clock,0);
 db.prepare('INSERT INTO collected_brand_items VALUES (?,?,?)').run(viewer.id,'collected-release',clock);
 db.prepare("INSERT INTO reactions VALUES (?,?,'save')").run(viewer.id,'suggest-8');
 const read=async path=>{const r=await request(path,viewer.cookie);assert.equal(r.status,200);return r.json();};
 const first=await read('feed');
 assert.equal(first.posts.length,20);
 assert.ok(first.nextCursor);
 assert.ok(first.posts.some(p=>p.id==='own-post'));
 assert.ok(first.posts.slice(0,3).every(p=>p.author===viewer.id||p.author===followed.id));
 assert.equal(first.posts[3].item.id,'brand-release');
 assert.equal(first.posts[7].id,'suggest-8');
 assert.ok(!first.posts.some(p=>['retired-release','collected-release'].includes(p.item?.id)));
 assert.deepEqual(await read('feed'),first);
 const home=await read('state?page=home');
 assert.deepEqual(home.feed,first);
 assert.equal(home.posts,undefined);

 const lastPrimary=first.posts.findLast(p=>p.author===followed.id);
 db.prepare('DELETE FROM posts WHERE id=?').run(lastPrimary.id);
 insert.run('new-follow',followed.id,clock+1);
 insert.run('backdated-follow',followed.id,clock-25000);
 const seen=new Set(first.posts.map(post=>post.id));
 let cursor=first.nextCursor;
 while(cursor){
  const next=await read('feed?after='+encodeURIComponent(cursor));
  for(const post of next.posts){
   assert.ok(!seen.has(post.id),'duplicate timeline card');
   assert.notEqual(post.id,'new-follow');
   assert.notEqual(post.id,'backdated-follow');
   seen.add(post.id);
  }
  cursor=next.nextCursor;
 }
 assert.equal([...seen].filter(id=>id.startsWith('follow-')).length,45);
 const saved=await read('state?page=saved');assert.deepEqual(saved.posts.map(p=>p.id),['suggest-8']);
 const profile=await read('state?page=profile&profile='+other.id);assert.ok(profile.posts.every(p=>p.author===other.id));
 assert.equal((await request('feed?after=missing',viewer.cookie)).status,400);
 db.prepare('DELETE FROM follows WHERE player=? AND target=?').run(viewer.id,followed.id);
 const discovery=await read('feed');
 assert.ok(discovery.posts.some(post=>post.id==='own-post'));
 assert.ok(discovery.posts.some(post=>post.item?.id==='brand-release'));
 assert.ok(discovery.posts.length<=9);
});

test('mixed home feed includes own posts and catalog releases and survives deletion and insertion',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());const clock=1800000000000;
 const handle=gameApi({exec:s=>db.exec(s),prepare:s=>db.prepare(s),transaction:f=>f()},{now:()=>clock});
 const request=(path,cookie)=>handle(new Request('http://local/api/'+path,{headers:cookie?{cookie}:{}}));
 const r=await request('state'),cookie=r.headers.get('set-cookie').split(';')[0],viewer=(await r.json()).me.id;
 const profile=db.prepare('INSERT INTO profiles VALUES (?,?,?,?,?,1)');
 const insert=db.prepare("INSERT INTO posts(id,author,caption,location,type,artwork,created) VALUES (?,?,'','Studio','image/jpeg','studio.jpg',?)");
 for(let i=0;i<30;i++){const id='followed-'+i;profile.run(id,id,id,'',JSON.stringify(defaultLook));db.prepare('INSERT INTO follows VALUES (?,?)').run(viewer,id);insert.run('follow-post-'+i,id,clock-i*1000);}
 insert.run('own-post',viewer,clock-500);
 profile.run('creator','creator','Creator','',JSON.stringify(defaultLook));insert.run('trending-post','creator',clock-3000);
 profile.run('brand-owner','brand-owner','Brand Owner','',JSON.stringify(defaultLook));
 db.prepare('INSERT INTO fashion_brands VALUES (?,?,?,?,?,?)').run('brand','brand-owner',0,0,0,clock);
 const design=Object.fromEntries(designSlots.top.map(k=>[k,defaultLook[k]]));
 db.prepare('INSERT INTO brand_items(id,brand,slot,design,created,retired) VALUES (?,?,?,?,?,0)').run('new-item','brand','top',JSON.stringify(design),clock);
 const read=async path=>{const response=await request(path,cookie);assert.equal(response.status,200);return response.json();};
 const first=await read('feed');assert.ok(first.nextCursor);assert.ok(first.posts.some(p=>p.id==='own-post'));assert.ok(first.posts.some(p=>p.kind==='brand'&&p.item.id==='new-item'));assert.ok(first.posts.some(p=>p.id==='trending-post'&&p.suggested));
 assert.equal(first.posts.filter(p=>!p.kind&&!p.suggested).length,15);
 const primary=first.posts.filter(p=>!p.kind&&!p.suggested),anchor=primary.at(-1);db.prepare('DELETE FROM posts WHERE id=?').run(anchor.id);
 insert.run('inserted',viewer,clock-25000);
 const second=await read('feed?after='+encodeURIComponent(first.nextCursor));
 assert.ok(second.posts.length);assert.ok(!second.posts.some(p=>p.id==='inserted'));
 const ids=[...first.posts,...second.posts].map(p=>p.id);assert.equal(new Set(ids).size,ids.length);
 assert.deepEqual((await read('state?page=home')).feed.posts.map(p=>p.id).includes('own-post'),true);
 assert.equal((await request('feed?after=missing',cookie)).status,400);
});
