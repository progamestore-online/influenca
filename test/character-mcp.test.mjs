import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../server.mjs';
const owner='verified-pgs-owner',other='different-owner';
test('character MCP requires session possession, single-use consent, isolation, ownership and fresh revisions',async()=>{
 const s=createGame(':memory:');await new Promise(r=>s.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+s.address().port;
 const state=async cookie=>{const r=await fetch(url+'/api/state',{headers:cookie?{Cookie:cookie}:{}});return {cookie:r.headers.get('set-cookie')?.split(';')[0]??cookie,data:await r.json()};};
 const post=async (cookie,body,origin=url,path='/api/character-connect')=>{const r=await fetch(url+path,{method:'POST',headers:{Cookie:cookie,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:r.status,data:await r.json()};};
 try{const a=await state(),b=await state(),id=a.data.me.handle,action=s.characterAction,read=(who,id)=>action(who,{category:'character',action:'get',id});
  assert.equal(read(owner,id).status,404);assert.equal(action(owner,{category:'character',action:'list'}).drafts.length,0);
  const link={category:'character-link',action:'save',id,expected_revision:0,asset:{schema:1,id,revision:1}};
  const receipt=action(owner,link),token=new URLSearchParams(new URL(receipt.link_url).hash.slice(1)).get('token');
  assert.equal((await post(b.cookie,{action:'link',token})).status,403,'wrong profile cannot claim');
  assert.equal((await post(a.cookie,{action:'link',token},'https://evil.example')).status,403,'cross-origin claim denied');
  assert.equal((await post(a.cookie,{action:'link',token})).status,200);assert.equal((await post(a.cookie,{action:'link',token})).status,410,'token consumed');
  assert.equal(read(other,id).status,404);const current=read(owner,id);assert.equal(current.revision,1);
  const write={category:'character',action:'save',id,expected_revision:1,asset:{...current.asset,revision:2,look:{...current.asset.look,top:5,shoes:3,bag:4,glasses:2}}};
  assert.equal(action(other,write).status,404);assert.equal(action(owner,{...write,asset:{...write.asset,look:{...write.asset.look,top:6}}}).status,403,'no purchases');
  assert.equal(action(owner,{...write,action:'validate'}).valid,true);assert.equal(read(owner,id).revision,1);assert.equal(action(owner,write).revision,2);
  assert.equal((await state(a.cookie)).data.me.look.top,5);assert.equal((await state(b.cookie)).data.me.look.top,0);assert.equal(action(owner,write).status,409);
  const browserUpdate={...(await state(a.cookie)).data.me.look,hair:2};assert.equal((await post(a.cookie,browserUpdate,url,'/api/look')).status,200);assert.equal(read(owner,id).revision,3);
  const rival=action(other,link);const rivalToken=new URLSearchParams(new URL(rival.link_url).hash.slice(1)).get('token');assert.equal((await post(a.cookie,{action:'link',token:rivalToken})).status,409);
  assert.equal((await post(a.cookie,{action:'unlink'})).status,200);assert.equal(read(owner,id).status,404);
 }finally{await new Promise(r=>s.close(r));}
});

test('in-editor code requires the original session, matches the handle, and prevents stale browser writes',async()=>{
 const s=createGame(':memory:');await new Promise(r=>s.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+s.address().port;
 const guest=async()=>{const r=await fetch(url+'/api/state');return {cookie:r.headers.get('set-cookie').split(';')[0],me:(await r.json()).me};};
 const post=async(cookie,body,path='/api/character-connect',origin=url)=>{const r=await fetch(url+path,{method:'POST',headers:{Cookie:cookie,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:r.status,data:await r.json()};};
 try{const a=await guest(),b=await guest(),act=s.characterAction;assert.equal((await post(a.cookie,{action:'pair-code'},'/api/character-connect','https://wrong.example')).status,403);
 const first=await post(a.cookie,{action:'pair-code'}),second=await post(a.cookie,{action:'pair-code'});assert.equal(first.status,200);assert.notEqual(first.data.code,second.data.code);
 const req=(id,code,action='save')=>({category:'character-link',action,id,expected_revision:0,asset:{schema:1,id,revision:1,code}});
 assert.equal(act(owner,req(a.me.handle,first.data.code)).status,410);assert.equal(act(owner,req(b.me.handle,second.data.code)).status,410);
 assert.equal(act(owner,req(a.me.handle,second.data.code,'validate')).valid,true);assert.equal(act(owner,{category:'character-link',action:'list'}).linked,null);
 assert.equal(act(owner,req(a.me.handle,second.data.code)).linked,true);assert.equal(act(other,req(a.me.handle,second.data.code)).status,410);
 const current=act(owner,{category:'character',action:'get',id:a.me.handle});const edit={category:'character',action:'save',id:a.me.handle,expected_revision:1,asset:{...current.asset,revision:2,look:{...current.asset.look,hair:3}}};assert.equal(act(owner,edit).revision,2);
 assert.equal((await post(a.cookie,{...current.asset.look,top:5,expected_character_revision:1},'/api/look')).status,409);
 const saved=await post(a.cookie,{...edit.asset.look,top:5,expected_character_revision:2},'/api/look');assert.equal(saved.status,200);assert.equal(saved.data.revision,3);
 const read=act(owner,{category:'character',action:'get',id:a.me.handle});assert.equal(read.asset.look.hair,3);assert.equal(read.asset.look.top,5);assert.equal(read.revision,3);
 assert.equal((await post(a.cookie,{action:'unlink'})).status,200);assert.equal(act(owner,{category:'character',action:'get',id:a.me.handle}).status,404);
 }finally{await new Promise(r=>s.close(r));}
});

test('legacy profile stored handles and names use the exact public canonical handle for both pairing directions',async()=>{
 const {DatabaseSync}=await import('node:sqlite'),{characterMcp}=await import('../character-mcp.mjs'),{defaultLook}=await import('../public/studio.js'),{fallbackName,handleFor}=await import('../public/safe-content.js');
 const sql=new DatabaseSync(':memory:');const db={exec:q=>sql.exec(q),prepare:q=>sql.prepare(q),transaction:fn=>{sql.exec('BEGIN');try{fn();sql.exec('COMMIT');}catch(e){sql.exec('ROLLBACK');throw e;}}};
 db.exec('CREATE TABLE profiles(id TEXT PRIMARY KEY,handle TEXT,name TEXT,look TEXT,npc INTEGER);CREATE TABLE sessions(token TEXT PRIMARY KEY,player TEXT);CREATE TABLE wardrobe_purchases(player TEXT,slot TEXT,item INTEGER)');
 const player='9495f293-0000-4000-8000-000000000000',token='a'.repeat(64),handle=handleFor(fallbackName(player),player);db.prepare('INSERT INTO profiles VALUES(?,?,?,?,?)').run(player,'old-guest-handle','Legacy guest',JSON.stringify(defaultLook),0);db.prepare('INSERT INTO sessions VALUES(?,?)').run(token,player);
 const m=characterMcp(db),request=body=>new Request('https://influenca.progamestore.online/api/character-connect',{method:body?'POST':'GET',headers:{cookie:'influenca='+token,origin:'https://influenca.progamestore.online'},body:body?JSON.stringify(body):undefined});
 try{const code=await (await m.browser(request({action:'pair-code'}))).json();assert.equal(code.handle,handle);const input={category:'character-link',action:'save',id:handle,expected_revision:0,asset:{schema:1,id:handle,revision:1,code:code.code}};assert.equal(m.action(owner,{...input,id:'old_guest_handle',asset:{...input.asset,id:'old_guest_handle'}}).status,410);assert.equal(m.action(owner,{...input,action:'validate'}).valid,true);assert.equal(m.action(owner,input).linked,true);assert.equal(m.action(owner,{category:'character',action:'get',id:handle}).asset.id,handle);await m.browser(request({action:'unlink'}));const link=m.action(owner,{category:'character-link',action:'save',id:handle,expected_revision:0,asset:{schema:1,id:handle,revision:1}}),secret=new URLSearchParams(new URL(link.link_url).hash.slice(1)).get('token');assert.equal((await m.browser(request({action:'link',token:secret}))).status,200);assert.equal(m.action(owner,{category:'character-link',action:'list'}).linked.id,handle);}
 finally{sql.close();}
});
