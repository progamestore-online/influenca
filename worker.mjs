import { DurableObject, WorkerEntrypoint } from 'cloudflare:workers';
import { gameApi } from './game.mjs';
import { flushCommunity,nextCommunityDelivery } from './community-outbox.mjs';
import { creativeStore,browserCreator } from './creator-assets.mjs';
import { characterMcp } from './character-mcp.mjs';

export class InfluencaWorld extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const storage = ctx.storage;
    const sql = storage.sql;
    const db = {
      exec: query => sql.exec(query),
      prepare: query => ({
        run: (...args) => sql.exec(query, ...args).toArray(),
        all: (...args) => sql.exec(query, ...args).toArray(),
        get: (...args) => sql.exec(query, ...args).toArray()[0],
      }),
      transaction: run => storage.transactionSync(run),
    };
    this.db = db;
    this.handle = gameApi(db,{communityEnabled:Boolean(env.COMMUNITY)});
    if(env.COMMUNITY)ctx.blockConcurrencyWhile(()=>this.scheduleCommunity());
    this.design = creativeStore(db);
    this.characters = characterMcp(db);
  }

  creatorAction(owner,input){return ['character','character-link','brand-item','pet'].includes(input?.category)?this.characters.action(owner,input):this.design(owner,input); }

  async fetch(request) {
    const {pathname}=new URL(request.url);
    if(pathname==='/api/character-connect')return this.characters.browser(request);
    const response=await this.handle(request);
    if(this.env.COMMUNITY&&response.ok&&request.method==='POST'&&['/api/post','/api/delete'].includes(pathname)){
      this.ctx.waitUntil(this.scheduleCommunity());
    }
    return response;
  }

  async scheduleCommunity(){
    const due=nextCommunityDelivery(this.db);
    if(due===null)return;
    const alarm=await this.ctx.storage.getAlarm(),next=Math.max(Date.now()+250,due);
    if(alarm===null||alarm>next)await this.ctx.storage.setAlarm(next);
  }

  async alarm(){
    if(!this.env.COMMUNITY)return;
    await flushCommunity(this.db,this.env.COMMUNITY);
    await this.scheduleCommunity();
  }
}

// Named service-binding entrypoint, not accessible from an Internet request.
// PGS MCP authenticates the caller first and passes only the verified subject.
export class CreativeAssets extends WorkerEntrypoint {
  async execute(owner,input){
    return this.env.WORLD.getByName('influenca').creatorAction(owner,input);
  }
}
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if(pathname==='/api/community-status'&&request.method==='GET'){
      let ready=false;
      try{ready=Boolean((await env.COMMUNITY?.status())?.ok);}catch{}
      return Response.json({ready},{headers:{'Cache-Control':'no-store'}});
    }
    if(pathname === '/api/creative'){
      if(request.method!=='GET')return new Response(null,{status:405});
      const owner=await browserCreator(request,env.AUTH);
      const headers={'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
      if(!owner)return new Response(JSON.stringify({error:'Sign in to PGS'}),{status:401,headers});
      const url=new URL(request.url),id=url.searchParams.get('asset');
      const response=await env.WORLD.getByName('influenca').creatorAction(owner,{category:'venue',action:id?'get':'list',id});
      return new Response(JSON.stringify(response),{status:response.status??200,headers});
    }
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
