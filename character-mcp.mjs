import {createHash,randomBytes} from 'node:crypto';
import {clothes,defaultLook,shapeControls,shopItems,itemKey} from './public/studio.js';
import {normalizeDesign} from './public/creations.js';
import {brandItemMcp} from './brand-item-mcp.mjs';
import {safeName,fallbackName,handleFor} from './public/safe-content.js';
import {validPet,petChoices} from './public/pets.js';
const error=(status,message)=>({status,error:message});
const validOwner=owner=>typeof owner==='string'&&owner.length>0&&owner.length<=128;
const validHandle=id=>typeof id==='string'&&/^[a-z0-9_]{3,64}$/.test(id);
const digest=value=>createHash('sha256').update(value).digest('hex');
const exact=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
const ttl=10*60*1000;
// Match the canonical handle displayed by gameApi.snapshot, including legacy
// guests whose stored raw name/handle predates the curated names migration.
const canonical=row=>row?{...row,name:safeName(row.name)??fallbackName(row.player??row.id),handle:handleFor(safeName(row.name)??fallbackName(row.player??row.id),row.player??row.id)}:null;
export function characterMcp(db){
 db.exec(`CREATE TABLE IF NOT EXISTS character_links(owner TEXT PRIMARY KEY,player TEXT UNIQUE NOT NULL REFERENCES profiles(id),revision INTEGER NOT NULL,snapshot TEXT NOT NULL);CREATE TABLE IF NOT EXISTS character_link_challenges(owner TEXT PRIMARY KEY,handle TEXT NOT NULL,hash TEXT UNIQUE NOT NULL,expires INTEGER NOT NULL);CREATE TABLE IF NOT EXISTS character_pair_codes(player TEXT PRIMARY KEY REFERENCES profiles(id),hash TEXT UNIQUE NOT NULL,expires INTEGER NOT NULL);`);
 const linked=owner=>canonical(db.prepare('SELECT l.*,p.handle,p.name,p.look FROM character_links l JOIN profiles p ON p.id=l.player WHERE l.owner=? AND p.npc=0').get(owner));
 const brandItems=brandItemMcp(db,linked);
 const rowByPlayer=player=>canonical(db.prepare('SELECT l.*,p.handle,p.name,p.look FROM character_links l JOIN profiles p ON p.id=l.player WHERE l.player=? AND p.npc=0').get(player));
 const sync=row=>{if(!row)return null;if(row.snapshot!==row.look){const revision=row.revision+1;db.prepare('UPDATE character_links SET revision=?,snapshot=? WHERE owner=?').run(revision,row.look,row.owner);return {...row,revision,snapshot:row.look};}return row;};
 const owned=player=>new Set(db.prepare('SELECT slot,item FROM wardrobe_purchases WHERE player=?').all(player).map(x=>itemKey(x.slot,x.item)));
 const view=row=>({asset:{schema:1,id:row.handle,revision:row.revision,look:{...defaultLook,...JSON.parse(row.look)}},revision:row.revision,owned:[...owned(row.player)],preview_url:'https://influenca.progamestore.online/connect-character'});
 const tokenPlayer=cookie=>{const token=/(?:^|;\s*)influenca=([a-f0-9]{64})(?:;|$)/.exec(cookie??'')?.[1];return token?canonical(db.prepare('SELECT p.id,p.handle,p.name,p.look FROM sessions s JOIN profiles p ON p.id=s.player WHERE s.token=? AND p.npc=0').get(token)):null;};
 const validLook=look=>exact(look,Object.keys(defaultLook))&&Object.entries(clothes).every(([k,v])=>Number.isInteger(look[k])&&!!v[look[k]])&&Object.keys(shapeControls).every(k=>Number.isInteger(look[k])&&look[k]>=0&&look[k]<=20);
 function action(owner,input){
  if(!validOwner(owner))return error(401,'Authentication required');
  if(input?.category==='brand-item')return brandItems(owner,input);
  if(!input||!['character','character-link','pet'].includes(input.category))return error(400,'Unsupported character category');
  const {category,action,id,asset,expected_revision}=input;
  if(category==='pet'){
   if(action==='schema')return {category,version:1,options:petChoices,description:'Manage the pet of your linked character; pet revisions are separate from character look revisions.'};
   const row=linked(owner);if(!row||!validHandle(id)||id!==row.handle)return error(404,'No matching linked character.');
   const current=db.prepare('SELECT pet,revision FROM player_pets WHERE player=?').get(row.player),revision=current?.revision??0;
   if(action==='get')return {pet:current?JSON.parse(current.pet):null,revision};
   if(action!=='set_pet'||!Number.isInteger(expected_revision)||expected_revision!==revision)return error(409,'Pet changed; retrieve the latest revision.');
   if(asset!==null&&!validPet(asset))return error(400,'Invalid pet.');
   db.prepare('INSERT INTO player_pets(player,pet,revision) VALUES (?,?,?) ON CONFLICT(player) DO UPDATE SET pet=excluded.pet,revision=excluded.revision').run(row.player,JSON.stringify(asset),revision+1);
   return {pet:asset,revision:revision+1};
  }
  if(category==='character-link'){
   if(action==='schema')return {category,version:1,description:'Connect your own existing Influenca character. Either request the private link and confirm it in your game browser, or use a one-time code copied from Profile → Connect MCP (include code in asset). A public handle alone is never sufficient.',example:{schema:1,id:'zara_snow_12345678',revision:1},code_example:{schema:1,id:'zara_snow_12345678',revision:1,code:'32 hexadecimal characters copied from the game'},expires_in_seconds:600};
   if(action==='list'){const row=sync(linked(owner));return {linked:row?{id:row.handle,revision:row.revision}:null};}
   const byCode=exact(asset,['schema','id','revision','code']);
   if(!validHandle(id)||!['validate','save'].includes(action)||expected_revision!==0||(!byCode&&!exact(asset,['schema','id','revision']))||asset.schema!==1||asset.id!==id||asset.revision!==1)return error(400,'Invalid link request');
   const existing=linked(owner);if(existing&&existing.handle!==id)return error(409,'Disconnect the current character in the game before linking another.');
   if(existing)return {linked:true,id,revision:sync(existing).revision,preview_url:'https://influenca.progamestore.online/connect-character'};
   if(byCode){
    if(typeof asset.code!=='string'||!(/^[a-f0-9]{32}$/.test(asset.code)))return error(400,'Invalid pairing code.');
    const pair=canonical(db.prepare('SELECT c.player,c.expires,p.handle,p.name,p.look FROM character_pair_codes c JOIN profiles p ON p.id=c.player WHERE c.hash=? AND p.npc=0').get(digest(asset.code)));
    if(!pair||pair.expires<=Date.now())return error(410,'This code has expired or was replaced. Generate a new connection code.');
    if(pair.handle!==id)return error(410,'This code does not match the supplied profile handle.');
    if(rowByPlayer(pair.player))return error(409,'Disconnect the existing character link first.');
    if(action==='validate')return {valid:true,revision:1};
    db.transaction(()=>{db.prepare('INSERT INTO character_links VALUES (?,?,?,?)').run(owner,pair.player,1,pair.look);db.prepare('DELETE FROM character_pair_codes WHERE player=?').run(pair.player);db.prepare('DELETE FROM character_link_challenges WHERE owner=?').run(owner);});
    return {linked:true,id,revision:1,preview_url:'https://influenca.progamestore.online/connect-character'};
   }
   if(action==='validate')return {valid:true,revision:1};
   const secret=randomBytes(32).toString('hex'),expires=Date.now()+ttl;
   db.prepare('INSERT INTO character_link_challenges(owner,handle,hash,expires) VALUES (?,?,?,?) ON CONFLICT(owner) DO UPDATE SET handle=excluded.handle,hash=excluded.hash,expires=excluded.expires').run(owner,id,digest(secret),expires);
   return {id,expires,link_url:'https://influenca.progamestore.online/connect-character#token='+secret+'&handle='+encodeURIComponent(id),instructions:'Open in the same browser as your game and tap Connect.'};
  }
  if(action==='schema')return {category,version:1,description:'Read and update your explicitly linked character only. No purchase, posts, profile identity, other players, or other game data. Get the existing revision and full look, then save a validated complete look.',options:Object.fromEntries(Object.entries(clothes).map(([key,values])=>[key,values.map(([name],index)=>({index,name}))])),sliders:shapeControls,range:[0,20],example:{schema:1,id:'your_linked_handle',revision:2,look:defaultLook}};
  const row=sync(linked(owner));
  if(action==='list')return {drafts:row?[{id:row.handle,revision:row.revision,name:row.name}]:[]};
  if(!row||!validHandle(id)||id!==row.handle)return error(404,'No matching linked character. Connect your game session first.');
  if(action==='get')return view(row);
  if(!['validate','save'].includes(action)||!Number.isInteger(expected_revision)||expected_revision!==row.revision)return error(409,'Character changed; retrieve the latest revision.');
  if(!exact(asset,['schema','id','revision','look'])||asset.schema!==1||asset.id!==id||asset.revision!==expected_revision+1||!validLook(asset.look))return error(400,'Invalid character look or revision.');
  const purchases=owned(row.player);for(const {key,index} of shopItems)if(asset.look[key]===index&&!purchases.has(itemKey(key,index)))return error(403,'This item is not owned. Choose an available item; MCP cannot purchase wardrobe items.');
  if(action==='validate')return {valid:true,revision:asset.revision};
  const serialized=JSON.stringify(asset.look);
  db.transaction(()=>{db.prepare('UPDATE profiles SET look=? WHERE id=? AND npc=0').run(serialized,row.player);db.prepare('UPDATE character_links SET revision=?,snapshot=? WHERE owner=?').run(asset.revision,serialized,owner);
   for(const item of db.prepare('SELECT w.slot,i.design FROM worn_brand_items w JOIN brand_items i ON w.item=i.id WHERE w.player=?').all(row.player)){const design=normalizeDesign(item.slot,JSON.parse(item.design));if(!design||Object.entries(design).some(([k,v])=>asset.look[k]!==v))db.prepare('DELETE FROM worn_brand_items WHERE player=? AND slot=?').run(row.player,item.slot);}
  });return view(sync(linked(owner)));
 }
 async function browser(request){
  const reply=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
  const player=tokenPlayer(request.headers.get('cookie'));if(!player)return reply({error:'Open this page in the same browser and profile you play Influenca with.'},401);
  if(request.method==='GET'){const found=sync(rowByPlayer(player.id));return reply({handle:player.handle,linked:!!found,revision:found?.revision??0,look:{...defaultLook,...JSON.parse(player.look)}});}
  if(request.method!=='POST')return reply({error:'Method unavailable'},405);
  if(request.headers.get('origin')!==new URL(request.url).origin)return reply({error:'Open Influenca directly to connect.'},403);
  let data;try{const raw=await request.text();if(raw.length>1024)throw Error();data=JSON.parse(raw);}catch{return reply({error:'Invalid connection request'},400);}
  if(exact(data,['action'])&&data.action==='unlink'){db.transaction(()=>{db.prepare('DELETE FROM character_links WHERE player=?').run(player.id);db.prepare('DELETE FROM character_pair_codes WHERE player=?').run(player.id);});return reply({linked:false});}
  if(exact(data,['action'])&&data.action==='pair-code'){
   if(rowByPlayer(player.id))return reply({error:'This character is already connected.'},409);
   const code=randomBytes(16).toString('hex'),expires=Date.now()+ttl;
   db.prepare('INSERT INTO character_pair_codes(player,hash,expires) VALUES (?,?,?) ON CONFLICT(player) DO UPDATE SET hash=excluded.hash,expires=excluded.expires').run(player.id,digest(code),expires);
   return reply({code,expires,handle:player.handle});
  }
  if(!exact(data,['action','token'])||data.action!=='link'||typeof data.token!=='string'||!(/^[a-f0-9]{64}$/.test(data.token)))return reply({error:'Invalid connection request'},400);
  const challenge=db.prepare('SELECT owner,handle,expires FROM character_link_challenges WHERE hash=?').get(digest(data.token));
  if(!challenge||challenge.expires<Date.now())return reply({error:'This link has expired. Request a new one.'},410);
  if(challenge.handle!==player.handle)return reply({error:'This is not the expected Influenca profile. Open the link where you play as @'+challenge.handle+'.'},403);
  const old=rowByPlayer(player.id),owner=linked(challenge.owner);if(old&&old.owner!==challenge.owner||owner&&owner.player!==player.id)return reply({error:'Disconnect the existing character link first.'},409);
  db.transaction(()=>{if(!old)db.prepare('INSERT INTO character_links VALUES (?,?,?,?)').run(challenge.owner,player.id,1,player.look);db.prepare('DELETE FROM character_link_challenges WHERE owner=?').run(challenge.owner);db.prepare('DELETE FROM character_pair_codes WHERE player=?').run(player.id);});
  return reply({linked:true,handle:player.handle});
 }
 return {action,browser};
}
