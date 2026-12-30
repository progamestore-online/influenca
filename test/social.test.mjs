import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createGame } from '../server.mjs';
import { defaultLook,defaultShot } from '../public/studio.js';
import { commentChoices,captionChoices,nameFor,photoFilters } from '../public/safe-content.js';

test('curated profiles, following-only game recipes and friendly reactions survive restarts without uploads or free text', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'influenca-test-'));
  const filename = join(directory, 'game.sqlite');
  let server;
  const open = async () => {
    server = createGame(filename).listen(0, '127.0.0.1');
    await once(server, 'listening');
    return 'http://127.0.0.1:' + server.address().port;
  };
  const close = () => new Promise(resolve => server.close(resolve));
  let base = await open();
  async function request(path, { cookie, type, body, headers } = {}) {
    return fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(cookie && { Cookie: cookie }),
        ...(body && { Origin: base, 'Content-Type': type ?? 'application/json' }),
        ...headers,
      },
      body: type ? body : body && JSON.stringify(body),
    });
  }
  async function player() {
    const response = await request('/api/state');
    return { cookie: response.headers.get('set-cookie').split(';')[0], id: (await response.json()).me.id };
  }
  try {
    const alice = await player();
    const bob = await player();
    const alter = (person, action, body) => request('/api/' + action, { cookie: person.cookie, body });
    assert.notEqual(alice.id, bob.id);
    assert.equal((await alter(alice,'profile',{first:3,last:4,bio:2})).status,200);
    assert.equal((await alter(bob,'profile',{first:3,last:4,bio:2})).status,200);
    assert.equal((await alter(bob,'profile',{name:'arbitrary name',handle:'privatecontact',bio:'free text'})).status,400);
    const stateA=await (await request('/api/state',alice)).json();
    const stateB=await (await request('/api/state',bob)).json();
    assert.equal(stateA.me.name,nameFor(3,4));
    assert.notEqual(stateA.me.handle,stateB.me.handle);
    assert.equal(stateA.posts.length,0,'following-only feed starts empty');
    const couture={...defaultLook,top:5,bottom:4,shoes:3,accessory:6,bag:4,car:5};
    assert.equal((await alter(alice,'look',couture)).status,200);
    const recipe={kind:'clip',look:couture,shot:defaultShot,filter:1,effect:1,light:0,caption:3};
    assert.equal((await alter(alice,'post',{...recipe,caption:'arbitrary free text'})).status,400);
    assert.equal((await alter(alice,'post',{...recipe,look:{...defaultLook,skin:'not safe'}})).status,400);
    const clip=Buffer.from([0x1a,0x45,0xdf,0xa3]);
    assert.equal((await request('/api/post?caption=arbitrary',{cookie:alice.cookie,type:'video/webm',body:clip})).status,415);
    const creation=await alter(alice,'post',recipe);
    assert.equal(creation.status,201);
    const {id}=await creation.json();
    assert.equal((await (await request('/api/state?page=all',bob)).json()).posts.length,0,'all/for-you unavailable');
    assert.equal((await alter(bob, 'follow', { target: alice.id, active: true })).status, 200);
    for (const kind of ['like', 'save']) {
      assert.equal((await alter(bob, kind, { post: id, active: true })).status, 200);
      assert.equal((await alter(bob, kind, { post: id, active: true })).status, 200);
    }
    assert.equal((await alter(bob,'comment',{post:id,text:'arbitrary message'})).status,400);
    assert.equal((await alter(bob,'comment',{post:id,choice:999})).status,400);
    assert.equal((await alter(bob,'comment',{post:id,choice:0})).status,200);
    assert.equal((await alter(bob, 'delete', { post: id })).status, 403);
    assert.equal((await request('/api/like', { cookie: bob.cookie, body: { post: id, active: false }, headers: { Origin: 'http://example.test' } })).status, 403);

    await close();
    base = await open();
    const following = await (await request('/api/state?page=following', bob)).json();
    assert.equal(following.me.id, bob.id);
    assert.deepEqual(following.posts.map(post => post.id), [id]);
    assert.equal(following.posts[0].likes, 1);
    assert.equal(following.posts[0].saved, 1);
    assert.equal(following.posts[0].comments[0].text,commentChoices[0]);
    assert.equal(following.posts[0].caption,captionChoices[3]);
    assert.equal(following.posts[0].recipe.style.filter,photoFilters[1]);
    assert.equal(following.posts[0].recipe.kind,'clip');
    assert.deepEqual(following.posts[0].recipe.look,couture);
    const owner = await (await request('/api/state', alice)).json();
    assert.deepEqual(owner.activity.map(item => item.kind).sort(), ['comment', 'follow', 'like']);

    assert.equal((await request('/media/'+id)).status,404,'arbitrary media endpoint is disabled');
    assert.equal((await alter(alice, 'delete', { post: id })).status, 200);
    assert.equal((await request('/media/' + id)).status, 404);
  } finally {
    await close();
    await rm(directory, { recursive: true, force: true });
  }
});
