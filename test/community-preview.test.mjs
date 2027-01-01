import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {test} from 'node:test';
import {gameApi} from '../game.mjs';
import {queueCommunityRemoval} from '../community-outbox.mjs';

const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
test('explicit community thumbnails are bounded, revocable and compatible with older posts',async t=>{
 const storage=new DatabaseSync(':memory:');t.after(()=>storage.close());
 const db={exec:sql=>storage.exec(sql),prepare:sql=>storage.prepare(sql),transaction:run=>run()};
 const handle=gameApi(db,{communityEnabled:true});let cookie;
 const call=(path,data)=>handle(new Request('http://localhost/api/'+path,{method:data?'POST':'GET',headers:{...(cookie?{cookie}:{}),...(data?{origin:'http://localhost','content-type':'application/json'}:{})},body:data&&JSON.stringify(data)}));
 const landing=await call('state');cookie=landing.headers.get('set-cookie').split(';')[0];const {me}=await landing.json();
 const draft={kind:'photo',look:me.look,shot:{pose:0,frame:1},filter:0,effect:0,light:0,caption:0};
 const post=await call('post',{...draft,thumbnail:png.toString('base64')});assert.equal(post.status,201);const {id}=await post.json();
 const preview=await call('preview/'+id);assert.equal(preview.status,200);assert.equal(preview.headers.get('content-type'),'image/png');assert.equal(preview.headers.get('cache-control'),'no-store');assert.deepEqual(Buffer.from(await preview.arrayBuffer()),png);
 assert.equal(JSON.parse(db.prepare('SELECT payload FROM community_outbox WHERE post=?').get(id).payload).previewPath,'/api/preview/'+id);
 queueCommunityRemoval(db,id,Date.now());assert.equal((await call('preview/'+id)).status,404);assert.equal(db.prepare('SELECT thumbnail FROM posts WHERE id=?').get(id).thumbnail,null);
 const old=await call('post',draft);const oldId=(await old.json()).id;assert.equal((await call('preview/'+oldId)).status,404);assert.equal(JSON.parse(db.prepare('SELECT payload FROM community_outbox WHERE post=?').get(oldId).payload).previewPath,'/icon.svg');
 const removed=await call('post',{...draft,thumbnail:png.toString('base64')});const removedId=(await removed.json()).id;await call('delete',{post:removedId});assert.equal((await call('preview/'+removedId)).status,404);
 assert.equal((await call('preview/not-a-uuid')).status,404);
 assert.equal((await call('post',{...draft,thumbnail:Buffer.alloc(32769).toString('base64')})).status,413);
 assert.equal((await call('post',{...draft,thumbnail:Buffer.from('arbitrary').toString('base64')})).status,400);
 const huge=Buffer.from(png);huge.writeUInt32BE(129,16);assert.equal((await call('post',{...draft,thumbnail:huge.toString('base64')})).status,400);
});
import {captureCommunityThumbnail} from '../public/community-thumbnail.js';

test('mobile share capture renders the first carousel photo and encodes a bounded JPEG',async()=>{
 const original=globalThis.document;const canvases=[];let rendered;
 globalThis.document={createElement:()=>{const canvas={getContext:()=>({drawImage:(...args)=>{canvas.copy=args;}}),toBlob:(done,type,quality)=>{canvas.encoding=[type,quality];done(new Blob([new Uint8Array([255,216,255,217])],{type}));}};canvases.push(canvas);return canvas;}};
 try{
  const first={look:{id:'first'},shot:{id:1}},second={look:{id:'second'},shot:{id:2}};
  const draft={look:second.look,shot:second.shot,photos:[first,second],petProfile:{}};
  const result=await captureCommunityThumbnail(draft,(...args)=>{rendered=args;return true;},()=>({filter:'first'}));
  assert.equal(rendered[1],first.look);assert.equal(rendered[3],first.shot);assert.deepEqual(rendered[4],{filter:'first'});
  assert.equal(canvases[1].width,103);assert.equal(canvases[1].height,128);assert.deepEqual(canvases[1].encoding,['image/jpeg',0.7]);assert.equal(result,'/9j/2Q==');
 }finally{globalThis.document=original;}
});
