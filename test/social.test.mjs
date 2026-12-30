import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createGame } from '../server.mjs';

test('creators share posts, follows and reactions across sessions and server restarts', async () => {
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
    assert.equal((await alter(alice, 'profile', { name: 'Alice', handle: 'alice', bio: 'Studio days' })).status, 200);
    assert.equal((await alter(bob, 'profile', { name: 'Bob', handle: 'alice', bio: '' })).status, 409);

    const clip = Buffer.alloc(600_000);
    clip.set([0x1a, 0x45, 0xdf, 0xa3]);
    clip.set([42, 24], 524_287);
    const creation = await request('/api/post?caption=Studio%20day', { cookie: alice.cookie, type: 'video/webm', body: clip });
    assert.equal(creation.status, 201);
    const { id } = await creation.json();

    assert.equal((await alter(bob, 'follow', { target: alice.id, active: true })).status, 200);
    for (const kind of ['like', 'save']) {
      assert.equal((await alter(bob, kind, { post: id, active: true })).status, 200);
      assert.equal((await alter(bob, kind, { post: id, active: true })).status, 200);
    }
    assert.equal((await alter(bob, 'comment', { post: id, text: 'Great look!' })).status, 200);
    assert.equal((await alter(bob, 'delete', { post: id })).status, 403);
    assert.equal((await request('/api/like', { cookie: bob.cookie, body: { post: id, active: false }, headers: { Origin: 'http://example.test' } })).status, 403);

    await close();
    base = await open();
    const following = await (await request('/api/state?page=following', bob)).json();
    assert.equal(following.me.id, bob.id);
    assert.deepEqual(following.posts.map(post => post.id), [id]);
    assert.equal(following.posts[0].likes, 1);
    assert.equal(following.posts[0].saved, 1);
    assert.equal(following.posts[0].comments[0].text, 'Great look!');
    const owner = await (await request('/api/state', alice)).json();
    assert.deepEqual(owner.activity.map(item => item.kind).sort(), ['comment', 'follow', 'like']);

    const media = await request('/media/' + id, { headers: { Range: 'bytes=524287-524288' } });
    assert.equal(media.status, 206);
    assert.deepEqual([...new Uint8Array(await media.arrayBuffer())], [42, 24]);
    assert.equal((await alter(alice, 'delete', { post: id })).status, 200);
    assert.equal((await request('/media/' + id)).status, 404);
  } finally {
    await close();
    await rm(directory, { recursive: true, force: true });
  }
});
