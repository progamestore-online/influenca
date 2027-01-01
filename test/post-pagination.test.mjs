import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { gameApi } from '../game.mjs';
import { commentChoices } from '../public/safe-content.js';

test('post lists page through equal timestamps with stable filtering after inserts and deletes',async t=>{
  const db = new DatabaseSync(':memory:');
  t.after(()=>db.close());
  const handle = gameApi({
    exec:sql=>db.exec(sql),
    prepare:sql=>db.prepare(sql),
    transaction:run=>run(),
  });
  const base = 'http://localhost';
  function request(path,cookie,body) {
    const headers = cookie ? {cookie} : {};
    if (body) Object.assign(headers,{origin:base,'content-type':'application/json'});
    return handle(new Request(base+'/api/'+path,{
      method:body?'POST':'GET',headers,body:body&&JSON.stringify(body),
    }));
  }
  async function player() {
    const res = await request('state');
    return {id:(await res.json()).me.id,cookie:res.headers.get('set-cookie').split(';')[0]};
  }
  const viewer = await player(), author = await player(), other = await player();
  await request('follow',viewer.cookie,{target:author.id,active:true});
  const insert = db.prepare("INSERT INTO posts(id,author,caption,location,type,artwork,created) VALUES (?,?,'','Studio','image/jpeg',?,?)");
  const save = db.prepare("INSERT INTO reactions VALUES (?,?,'save')");
  const expected = Array.from({length:123},(_,i)=>'post-'+String(i).padStart(3,'0')).reverse();
  for (const id of expected) {
    insert.run(id,author.id,'studio.jpg',1000);
    save.run(viewer.id,id);
  }
  insert.run('unfollowed',other.id,'studio.jpg',1000);
  insert.run('unavailable',author.id,null,1000);
  const read = async (page,cursor,profile) => {
    const params = new URLSearchParams({page});
    if (profile) params.set('profile',profile);
    if (cursor) params.set('cursor',cursor);
    const res = await request((cursor?'posts?':'state?')+params,viewer.cookie);
    assert.equal(res.status,200);
    return res.json();
  };
  const ids = ({posts})=>posts.map(({id})=>id);
  const initial = await read('following');
  assert.deepEqual(ids(initial),expected.slice(0,60));

  insert.run('newer',author.id,'studio.jpg',2000);
  db.prepare('DELETE FROM reactions WHERE post=?').run(expected[59]);
  db.prepare('DELETE FROM posts WHERE id=?').run(expected[59]);
  const second = await read('following',initial.nextPostCursor);
  assert.deepEqual(ids(second),expected.slice(60,120));
  const third = await read('following',second.nextPostCursor);
  assert.deepEqual(ids(third),expected.slice(120));
  assert.equal(third.nextPostCursor,null);

  for (const [page,profile] of [['profile',author.id],['saved',undefined]]) {
    const first = await read(page,null,profile);
    const more = await read(page,first.nextPostCursor,profile);
    const last = await read(page,more.nextPostCursor,profile);
    const remaining = expected.filter(id=>id!==expected[59]);
    assert.deepEqual([...ids(first),...ids(more),...ids(last)],page==='profile'?['newer',...remaining]:remaining);
    assert.equal(last.nextPostCursor,null);
  }
  assert.equal((await request('posts?page=following&cursor=broken',viewer.cookie)).status,400);
  assert.equal((await request('posts?page=activity&cursor='+initial.nextPostCursor,viewer.cookie)).status,400);

  const olderId = expected.at(-1);
  const addComment = ()=>request('comment',viewer.cookie,{post:olderId,choice:0});
  const comment = (await (await addComment()).json()).comments;
  assert.equal(comment.length,1);
  assert.equal(comment[0].text,commentChoices[0]);
  assert.deepEqual((await (await addComment()).json()).comments,comment);
  assert.deepEqual((await read('following',second.nextPostCursor)).posts.at(-1).comments,comment);
  const linked = async id => (await (await request('state?'+new URLSearchParams({page:'post',profile:id}))).json()).posts;
  const exact = await linked(olderId);
  assert.equal(exact[0].id,olderId);
  assert.equal(exact.length,5);
  assert.ok(exact.every(post=>post.author===author.id));
  assert.deepEqual(await linked('unavailable'),[]);
  assert.deepEqual(await linked(expected[59]),[]);
  assert.deepEqual(await linked('../invalid'),[]);
});
