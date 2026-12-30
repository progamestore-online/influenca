import { Buffer } from 'node:buffer';
import { randomBytes, randomUUID } from 'node:crypto';
import { clothes, defaultLook, shots } from './public/studio.js';
import { creatorTier, currentBrief, scoreBrief } from './public/briefs.js';

const maxMedia = 8 * 1024 * 1024;
const mediaTypes = new Set(['image/png', 'image/jpeg', 'image/webp', 'video/webm', 'video/mp4']);
const demoCreators = [
  ['mila', 'milavoss', 'Mila Voss', 'Color theory, city walks and a good coat.', 'Paris', 'The cherry coat made its first appearance in Paris today.', 'cherry.jpg', 128],
  ['jules', 'julespark', 'Jules Park', 'Dressing for the place I wish I was going.', 'The Gallery', 'An afternoon at the gallery. Wore a little piece of the sky.', 'gallery.jpg', 87],
  ['nia', 'niaafterfive', 'Nia Ellis', 'Finding an excuse to get dressed up.', 'Studio', 'A little studio time before the city wakes up.', 'studio.jpg', 43],
];

function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

async function body(req, limit = 16384) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req.body ?? []) {
    size += chunk.length;
    if (size > limit) fail(413, 'This file is too large.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function jsonBody(req) {
  if (req.headers['content-type'] !== 'application/json') fail(415, 'Expected JSON.');
  try {
    const data = JSON.parse(await body(req));
    if (data === null || typeof data !== 'object' || Array.isArray(data)) fail(400, 'Expected a JSON object.');
    return data;
  } catch (error) {
    if (error.status) throw error;
    fail(400, 'Invalid JSON.');
  }
}

function json(res, value, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  return res.end(JSON.stringify(value));
}

function field(value, length, required = false) {
  if (typeof value !== 'string' || value.length > length || (required && !value.trim())) fail(400, 'Check the length of your text.');
  return value.trim();
}

function matchesMedia(bytes, type) {
  if (type === 'image/png') return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (type === 'image/jpeg') return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (type === 'image/webp') return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  if (type === 'video/webm') return bytes.subarray(0, 4).equals(Buffer.from([26, 69, 223, 163]));
  return bytes.toString('ascii', 4, 8) === 'ftyp';
}

export function gameApi(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY, handle TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
      bio TEXT NOT NULL DEFAULT '', look TEXT NOT NULL, npc INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, player TEXT NOT NULL REFERENCES profiles(id));
    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY, author TEXT NOT NULL REFERENCES profiles(id), caption TEXT NOT NULL,
      location TEXT NOT NULL, type TEXT NOT NULL, media BLOB, artwork TEXT, created INTEGER NOT NULL,
      base_likes INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS brief_entries (
      day TEXT NOT NULL, player TEXT NOT NULL REFERENCES profiles(id),
      post TEXT NOT NULL UNIQUE REFERENCES posts(id) ON DELETE CASCADE,
      score INTEGER NOT NULL, submitted INTEGER NOT NULL,
      PRIMARY KEY(day, player)
    );
    CREATE TABLE IF NOT EXISTS activity_times (
      kind TEXT NOT NULL, player TEXT NOT NULL REFERENCES profiles(id),
      item TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(kind, player, item)
    );
    CREATE TABLE IF NOT EXISTS media_chunks (
      post TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, part INTEGER NOT NULL,
      bytes BLOB NOT NULL, PRIMARY KEY(post, part)
    );
    CREATE TABLE IF NOT EXISTS follows (
      player TEXT NOT NULL REFERENCES profiles(id), target TEXT NOT NULL REFERENCES profiles(id),
      PRIMARY KEY(player, target), CHECK(player <> target)
    );
    CREATE TABLE IF NOT EXISTS reactions (
      player TEXT NOT NULL REFERENCES profiles(id), post TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      kind TEXT NOT NULL CHECK(kind IN ('like', 'save')), PRIMARY KEY(player, post, kind)
    );
    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY, author TEXT NOT NULL REFERENCES profiles(id),
      post TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, text TEXT NOT NULL, created INTEGER NOT NULL
    );
  `);
  for (const [index, creator] of demoCreators.entries()) {
    const [id, handle, name, bio, location, caption, art, likes] = creator;
    db.prepare('INSERT OR IGNORE INTO profiles VALUES (?, ?, ?, ?, ?, 1)').run(id, handle, name, bio, JSON.stringify(defaultLook));
    db.prepare("INSERT OR IGNORE INTO posts VALUES (?, ?, ?, ?, 'image/jpeg', NULL, ?, ?, ?)").run(
      'seed-' + id, id, caption, location, art, 1798581600000 - index * 86400000, likes,
    );
  }

  function session(req, res, url) {
    const old = /(?:^|;\s*)influenca=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
    const existing = old && db.prepare('SELECT player FROM sessions WHERE token = ?').get(old);
    if (existing) return existing.player;
    const player = randomUUID();
    const token = randomBytes(32).toString('hex');
    db.transaction(() => {
      db.prepare('INSERT INTO profiles(id,handle,name,look) VALUES (?,?,?,?)').run(player, 'creator_' + player.replaceAll('-', '').slice(0, 12), 'New Creator', JSON.stringify(defaultLook));
      db.prepare('INSERT INTO sessions VALUES (?,?)').run(token, player);
    });
    res.setHeader('Set-Cookie', 'influenca=' + token + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000' + (url.protocol === 'https:' ? '; Secure' : ''));
    return player;
  }

  function snapshot(player, page, target) {
    const profiles = db.prepare(`
      SELECT id, handle, name, bio, look, npc,
        (SELECT COUNT(*) FROM follows WHERE target = profiles.id) AS followers,
        (SELECT COUNT(*) FROM follows WHERE player = profiles.id) AS following,
        (SELECT COUNT(*) FROM posts WHERE author = profiles.id) AS post_count,
        (SELECT COALESCE(SUM(score), 0) FROM brief_entries WHERE player = profiles.id) AS points,
        (SELECT COUNT(*) FROM brief_entries WHERE player = profiles.id) AS entries,
        EXISTS(SELECT 1 FROM follows WHERE player = ? AND target = profiles.id) AS followed
      FROM profiles ORDER BY npc DESC, name
    `).all(player);
    for (const profile of profiles) {
      profile.look = { ...defaultLook, ...JSON.parse(profile.look) };
      profile.tier = creatorTier(profile.points);
    }
    const filters = {
      following: 'p.author = viewer.id OR EXISTS(SELECT 1 FROM follows WHERE player = viewer.id AND target = p.author)',
      saved: "EXISTS(SELECT 1 FROM reactions WHERE post = p.id AND player = viewer.id AND kind = 'save')",
      profile: 'p.author = viewer.target',
    };
    const filter = Object.hasOwn(filters, page) ? filters[page] : '1';
    const posts = db.prepare(`
      WITH viewer AS (SELECT ? AS id, ? AS target)
      SELECT p.id, p.author, p.caption, p.location, p.type, p.artwork, p.created, profiles.name, profiles.handle,
        (SELECT score FROM brief_entries WHERE post = p.id) AS brief_score,
        p.base_likes + (SELECT COUNT(*) FROM reactions WHERE post = p.id AND kind = 'like') AS likes,
        EXISTS(SELECT 1 FROM reactions WHERE post = p.id AND player = viewer.id AND kind = 'like') AS liked,
        EXISTS(SELECT 1 FROM reactions WHERE post = p.id AND player = viewer.id AND kind = 'save') AS saved
      FROM posts p JOIN profiles ON profiles.id = p.author CROSS JOIN viewer
      WHERE ${filter}
      ORDER BY p.created DESC, p.id DESC LIMIT 60
    `).all(player, target ?? player);
    const comments = db.prepare('SELECT comments.id, profiles.name, profiles.handle, comments.text FROM comments JOIN profiles ON profiles.id = comments.author WHERE post = ? ORDER BY created DESC LIMIT 50');
    const targetId = target ?? player;
    const connections = {
      followers: db.prepare('SELECT player AS id FROM follows WHERE target = ?').all(targetId).map(row => row.id),
      following: db.prepare('SELECT target AS id FROM follows WHERE player = ?').all(targetId).map(row => row.id),
    };
    const activity = db.prepare(`
      SELECT 'follow' AS kind, follows.player AS actor, '' AS message, COALESCE(activity_times.created, 0) AS created
      FROM follows LEFT JOIN activity_times ON activity_times.kind = 'follow' AND activity_times.player = follows.player AND activity_times.item = follows.target
      WHERE follows.target = ?
      UNION ALL
      SELECT 'like', reactions.player, posts.caption, COALESCE(activity_times.created, 0)
      FROM reactions JOIN posts ON posts.id = reactions.post LEFT JOIN activity_times
        ON activity_times.kind = 'like' AND activity_times.player = reactions.player AND activity_times.item = reactions.post
      WHERE posts.author = ? AND reactions.player <> ? AND reactions.kind = 'like'
      UNION ALL
      SELECT 'comment', comments.author, comments.text, comments.created FROM comments JOIN posts ON posts.id = comments.post
      WHERE posts.author = ? AND comments.author <> ?
      ORDER BY created DESC LIMIT 60
    `).all(player, player, player, player, player);
    const brief = currentBrief();
    const entered = db.prepare('SELECT score, post FROM brief_entries WHERE day = ? AND player = ?').get(brief.id, player);
    const leaderboard = db.prepare('SELECT player, score FROM brief_entries WHERE day = ? ORDER BY score DESC, submitted ASC, player ASC LIMIT 20').all(brief.id);
    return {
      me: profiles.find(profile => profile.id === player), profiles, connections, activity, brief, entered, leaderboard,
      posts: posts.map(post => ({ ...post, comments: comments.all(post.id).reverse() })),
    };
  }

  function markActivity(kind, player, target) {
    db.prepare('INSERT OR IGNORE INTO activity_times VALUES (?,?,?,?)').run(kind, player, target, Date.now());
  }

  function removeActivity(kind, player, target) {
    db.prepare('DELETE FROM activity_times WHERE kind = ? AND player = ? AND item = ?').run(kind, player, target);
  }

  async function api(req, res, url) {
    if (req.method !== 'GET' && (!req.headers.origin || req.headers.origin !== url.origin)) fail(403, 'Open the game directly to make changes.');
    const player = session(req, res, url);
    const action = url.pathname.slice(5);
    if (req.method === 'GET' && action === 'state') return json(res, snapshot(player, url.searchParams.get('page'), url.searchParams.get('profile')));
    if (req.method === 'POST' && action === 'post') {
      const type = req.headers['content-type'];
      if (!mediaTypes.has(type)) fail(415, 'Use a PNG, JPEG, WebP, WebM or MP4 file.');
      const caption = field(url.searchParams.get('caption') ?? '', 500);
      const location = field(url.searchParams.get('location') ?? '', 60);
      const bytes = await body(req, maxMedia);
      if (!matchesMedia(bytes, type)) fail(415, 'The file does not match its media type.');
      const id = randomUUID();
      const requestedBrief = url.searchParams.get('brief');
      const brief = currentBrief();
      let score;
      if (requestedBrief !== null) {
        if (requestedBrief !== brief.id) fail(409, 'The brief has closed. Open today’s brief and try again.');
        const shot = Object.fromEntries(Object.entries(shots).map(([key, options]) => {
          const value = url.searchParams.get(key);
          if (value === null || !/^\d$/.test(value) || !options[Number(value)]) fail(400, 'Choose a pose and framing.');
          return [key, Number(value)];
        }));
        const look = JSON.parse(db.prepare('SELECT look FROM profiles WHERE id = ?').get(player).look);
        score = scoreBrief(brief, { ...defaultLook, ...look }, shot);
        if (score === 0) fail(400, 'Match at least one brief requirement to enter.');
      }
      db.transaction(() => {
        if (score !== undefined && db.prepare('SELECT 1 FROM brief_entries WHERE day = ? AND player = ?').get(brief.id, player)) fail(409, 'You’ve already entered today’s brief.');
        db.prepare('INSERT INTO posts(id,author,caption,location,type,created) VALUES (?,?,?,?,?,?)').run(id, player, caption, location, type, Date.now());
        if (score !== undefined) db.prepare('INSERT INTO brief_entries VALUES (?,?,?,?,?)').run(brief.id, player, id, score, Date.now());
        const insert = db.prepare('INSERT INTO media_chunks VALUES (?,?,?)');
        const chunkSize = 512 * 1024;
        for (let start = 0; start < bytes.length; start += chunkSize) {
          insert.run(id, start / chunkSize, Uint8Array.from(bytes.subarray(start, start + chunkSize)).buffer);
        }
      });
      return json(res, { id, score }, 201);
    }
    if (req.method !== 'POST') fail(404, 'Unknown action.');
    const data = await jsonBody(req);
    switch (action) {
      case 'profile': {
        const handle = field(data.handle, 24, true).toLowerCase();
        if (!/^[a-z0-9_]{3,24}$/.test(handle)) fail(400, 'Use 3–24 letters, numbers or underscores in your handle.');
        if (db.prepare('SELECT id FROM profiles WHERE handle = ? AND id <> ?').get(handle, player)) fail(409, 'That handle is taken.');
        db.prepare('UPDATE profiles SET handle = ?, name = ?, bio = ? WHERE id = ?').run(handle, field(data.name, 36, true), field(data.bio, 160), player);
        break;
      }
      case 'look': {
        const look = Object.fromEntries(Object.entries(clothes).map(([key, options]) => {
          const index = data[key];
          if (!Number.isInteger(index) || !options[index]) fail(400, 'Choose an item from the wardrobe.');
          return [key, index];
        }));
        db.prepare('UPDATE profiles SET look = ? WHERE id = ?').run(JSON.stringify(look), player);
        break;
      }
      case 'follow': {
        const target = field(data.target, 60, true);
        if (target === player || !db.prepare('SELECT 1 FROM profiles WHERE id = ?').get(target)) fail(404, 'Creator unavailable.');
        db.transaction(() => {
          if (data.active === true) {
            db.prepare('INSERT OR IGNORE INTO follows VALUES (?,?)').run(player, target);
            markActivity('follow', player, target);
          } else {
            db.prepare('DELETE FROM follows WHERE player = ? AND target = ?').run(player, target);
            removeActivity('follow', player, target);
          }
        });
        break;
      }
      case 'like':
      case 'save':
      case 'comment':
      case 'delete': {
        const id = field(data.post, 60, true);
        const post = db.prepare('SELECT author FROM posts WHERE id = ?').get(id);
        if (!post) fail(404, 'This post is unavailable.');
        if (action === 'comment') {
          db.prepare('INSERT INTO comments VALUES (?,?,?,?,?)').run(randomUUID(), player, id, field(data.text, 360, true), Date.now());
        } else if (action === 'delete') {
          if (post.author !== player) fail(403, 'Only the author can delete this post.');
          db.transaction(() => {
            db.prepare("DELETE FROM activity_times WHERE kind = 'like' AND item = ?").run(id);
            db.prepare('DELETE FROM posts WHERE id = ?').run(id);
          });
        } else {
          db.transaction(() => {
            if (data.active === true) {
              db.prepare('INSERT OR IGNORE INTO reactions VALUES (?,?,?)').run(player, id, action);
              if (action === 'like' && player !== post.author) markActivity('like', player, id);
            } else {
              db.prepare('DELETE FROM reactions WHERE player = ? AND post = ? AND kind = ?').run(player, id, action);
              if (action === 'like') removeActivity('like', player, id);
            }
          });
          const { likes } = db.prepare("SELECT base_likes + (SELECT COUNT(*) FROM reactions WHERE post = ? AND kind = 'like') AS likes FROM posts WHERE id = ?").get(id, id);
          return json(res, { active: data.active === true, likes });
        }
        break;
      }
      default: fail(404, 'Unknown action.');
    }
    return json(res, { ok: true });
  }

  function media(req, url, res) {
    if (url.pathname.startsWith('/media/')) {
      const id = url.pathname.slice(7);
      const post = db.prepare('SELECT type, media FROM posts WHERE id = ?').get(id);
      if (!post) fail(404, 'Media unavailable.');
      const chunks = db.prepare('SELECT bytes FROM media_chunks WHERE post = ? ORDER BY part').all(id);
      const bytes = chunks.length ? Buffer.concat(chunks.map(row => Buffer.from(row.bytes))) : Buffer.from(post.media ?? []);
      if (!bytes.length) fail(404, 'Media unavailable.');
      res.setHeader('Content-Type', post.type);
      res.setHeader('Accept-Ranges', 'bytes');
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
      if (range && (range[1] || range[2])) {
        const start = range[1] ? Number(range[1]) : Math.max(0, bytes.length - Number(range[2]));
        const end = range[1] && range[2] ? Math.min(bytes.length - 1, Number(range[2])) : bytes.length - 1;
        if (start > end || start >= bytes.length) {
          res.writeHead(416, { 'Content-Range': 'bytes */' + bytes.length });
          return res.end();
        }
        const chunk = bytes.subarray(start, end + 1);
        res.writeHead(206, { 'Content-Range': `bytes ${start}-${end}/${bytes.length}`, 'Content-Length': chunk.length });
        return res.end(chunk);
      }
      res.setHeader('Content-Length', bytes.length);
      return res.end(bytes);
    }
    fail(404, 'Page unavailable.');
  }

  return async function handle(request) {
    const headers = new Headers({
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    });
    const req = { method: request.method, headers: Object.fromEntries(request.headers), body: request.body };
    const res = {
      status: 200,
      setHeader: (key, value) => headers.set(key, value),
      writeHead(status, values = {}) {
        this.status = status;
        for (const [key, value] of Object.entries(values)) headers.set(key, value);
      },
      end(data) { return new Response(data, { status: this.status, headers }); },
    };
    try {
      const url = new URL(request.url);
      if (url.pathname.startsWith('/api/')) return await api(req, res, url);
      if (req.method === 'GET') return media(req, url, res);
      fail(405, 'Method unavailable.');
    } catch (error) {
      if (!error.status) console.error(error);
      return json(res, { error: error.status ? error.message : 'Something went wrong.' }, error.status ?? 500);
    }
  };
}
