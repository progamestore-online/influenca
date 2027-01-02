import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { Readable } from 'node:stream';
import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gameApi } from './game.mjs';
import {characterMcp} from './character-mcp.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const files = new Map([
  ['/', ['index.html', 'text/html']],
  ['/style.css', ['style.css', 'text/css']],
  ['/connect-character', ['connect-character.html', 'text/html']],
  ['/connect-character.html', ['connect-character.html', 'text/html']],
  ['/connect-character.js', ['connect-character.js', 'text/javascript']],
  ['/creative.css', ['creative.css', 'text/css']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/community-thumbnail.js', ['community-thumbnail.js', 'text/javascript']],
  ['/community-recommendations.js', ['community-recommendations.js', 'text/javascript']],
  ['/frame-budget.js', ['frame-budget.js', 'text/javascript']],
  ['/select-focus.js', ['select-focus.js', 'text/javascript']],
  ['/editor-groups.js', ['editor-groups.js', 'text/javascript']],
  ['/profile-edits.js', ['profile-edits.js', 'text/javascript']],
  ['/profile-palette.js', ['profile-palette.js', 'text/javascript']],
  ['/app-gestures.js', ['app-gestures.js', 'text/javascript']],
  ['/product-thumbs.js', ['product-thumbs.js', 'text/javascript']],
  ['/i18n.js', ['i18n.js', 'text/javascript']],
  ['/creations.js', ['creations.js', 'text/javascript']],
  ['/venue-assets.js', ['venue-assets.js', 'text/javascript']],
  ['/briefs.js', ['briefs.js', 'text/javascript']],
  ['/studio.js', ['studio.js', 'text/javascript']],
  ['/photo-grade.js', ['photo-grade.js', 'text/javascript']],
  ['/studio-draft-recipe.js', ['studio-draft-recipe.js', 'text/javascript']],
  ['/studio-draft-buffer.js', ['studio-draft-buffer.js', 'text/javascript']],
  ['/pets.js', ['pets.js', 'text/javascript']],
  ['/safe-content.js', ['safe-content.js', 'text/javascript']],
  ['/render3d.js', ['render3d.js', 'text/javascript']],
  ['/manifest.webmanifest', ['manifest.webmanifest', 'application/manifest+json']],
  ['/icon.svg', ['icon.svg', 'image/svg+xml']],
  ...['cherry.jpg', 'gallery.jpg', 'studio.jpg'].map(name => ['/art/' + name, ['art/' + name, 'image/jpeg']]),
]);

export function createGame(filename = resolve(root, 'data/game.sqlite'),options={}) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const adapter = {
    prepare: query => db.prepare(query),
    exec: query => db.exec(query),
    transaction(run) {
      db.exec('BEGIN');
      try {
        run();
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
  const handle=gameApi(adapter,options),characters=characterMcp(adapter);
  async function serve(req, res) {
    const url = new URL(req.url, 'http://' + req.headers.host);
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/media/')) {
      const options = { method: req.method, headers: req.headers };
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        options.body = Readable.toWeb(req);
        options.duplex = 'half';
      }
      const request = new Request(url,options);
      const reply = await (url.pathname==='/api/character-connect'?characters.browser(request):handle(request));
      res.writeHead(reply.status, Object.fromEntries(reply.headers));
      return res.end(Buffer.from(await reply.arrayBuffer()));
    }
    const file = req.method === 'GET' && files.get(url.pathname);
    if (!file) {
      res.writeHead(404);
      return res.end('Page unavailable.');
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; frame-ancestors 'none'");
    const content = await readFile(resolve(root, 'public', file[0]));
    res.setHeader('Content-Type', file[1] + (file[1].startsWith('text/') ? '; charset=utf-8' : ''));
    return res.end(content);
  }
  const server = createServer((req, res) => {
    void serve(req, res).catch(error => {
      console.error(error);
      if (!res.destroyed && !res.headersSent) {
        res.writeHead(500);
        res.end('Something went wrong.');
      }
    });
  });
  server.characterAction=characters.action; // Node integration tests; never an HTTP route.
  server.on('close', () => db.close());
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4173);
  createGame(process.env.INFLUENCA_DB).listen(port, '127.0.0.1', () => console.log(`Influenca is running at http://127.0.0.1:${port}`));
}
