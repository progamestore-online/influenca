import { DurableObject } from 'cloudflare:workers';
import { gameApi } from './game.mjs';

export class InfluencaWorld extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const storage = ctx.storage;
    const sql = storage.sql;
    this.handle = gameApi({
      exec: query => sql.exec(query),
      prepare: query => ({
        run: (...args) => sql.exec(query, ...args).toArray(),
        all: (...args) => sql.exec(query, ...args).toArray(),
        get: (...args) => sql.exec(query, ...args).toArray()[0],
      }),
      transaction: run => storage.transactionSync(run),
    });
  }

  fetch(request) {
    return this.handle(request);
  }
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/api/') || pathname.startsWith('/media/')) {
      return env.WORLD.getByName('influenca').fetch(request);
    }
    const response = await env.ASSETS.fetch(request);
    const headers = new Headers(response.headers);
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('Content-Security-Policy', "default-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; frame-ancestors 'none'");
    return new Response(response.body, { status: response.status, headers });
  },
};
