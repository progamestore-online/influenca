import { Buffer } from 'node:buffer';
import creatorVenues from './public/creator-venues.json' with {type:'json'};
import {latestVenueAssets,sceneName,VENUE_SCHEMA,validateVenueManifest} from './public/venue-assets.js';
import { randomBytes, randomUUID } from 'node:crypto';
import { clothes, defaultLook, shots, advancedLookKeys, shapeControls, expressionControls, shapeNeutral, shopItems, shopPrice, itemKey, poseControls, legacyPoseKeys, neutralPose, motions } from './public/studio.js';
import { creatorTier, currentBrief, scoreBrief, currentRunwayEvent, scoreRunwayEntry } from './public/briefs.js';
import { brandWords,brandEndings,brandStyles,lookbookSeasons,lookbookThemes,lookbookEndings,lookbookLimit,venueWords,venueEndings,brandName,venueName,validIndex,normalizeDesign,normalizeVenue,designName,defaultVenue,collectionLimit,savedCollectionLimit,designSlots } from './public/creations.js';
import { firstNames,lastNames,bioChoices,captionChoices,commentChoices,photoFilters,photoEffects,lightPresets,photoFinishes,nameFor,safeName,fallbackName,handleFor } from './public/safe-content.js';
import {defaultPetCapture,validPet,validPetCapture} from './public/pets.js';
import {validGrade} from './public/photo-grade.js';
import {createDiscover} from './discover.mjs';
import {draftUuid,sameDraftLook,studioDraftLimit,validStudioDraftRecipe} from './public/studio-draft-recipe.js';
import {queueCommunityPost,queueCommunityRemoval} from './community-outbox.mjs';
import {communityRecommendationsConfig,readRecommendations} from './public/community-recommendations.js';

const demoCreators = [
  ['mila', 'milavoss', 'Mila Voss', 'Color theory, city walks and a good coat.', 'Paris', 'The cherry coat made its first appearance in Paris today.', 'cherry.jpg', 128],
  ['jules', 'julespark', 'Jules Park', 'Dressing for the place I wish I was going.', 'The Gallery', 'An afternoon at the gallery. Wore a little piece of the sky.', 'gallery.jpg', 87],
  ['nia', 'niaafterfive', 'Nia Ellis', 'Finding an excuse to get dressed up.', 'Studio', 'A little studio time before the city wakes up.', 'studio.jpg', 43],
];

const postsPageSize = 60;
const postFilters = Object.freeze({
  following: 'p.author = viewer.id OR EXISTS(SELECT 1 FROM follows WHERE player = viewer.id AND target = p.author)',
  saved: "EXISTS(SELECT 1 FROM reactions WHERE post = p.id AND player = viewer.id AND kind = 'save')",
  profile: 'p.author = viewer.target',
});

function readPostCursor(value) {
  if (!value || value.length > 120 || !/^[a-zA-Z0-9_-]+$/.test(value)) fail(400, 'Invalid post cursor.');
  let cursor;
  try { cursor = JSON.parse(Buffer.from(value,'base64url').toString('utf8')); }
  catch { fail(400, 'Invalid post cursor.'); }
  if (!Array.isArray(cursor) || cursor.length !== 2 || !Number.isSafeInteger(cursor[0]) ||
      typeof cursor[1] !== 'string' || !cursor[1] || cursor[1].length > 60) fail(400, 'Invalid post cursor.');
  return cursor;
}

function publicIdentity(row, id = row.id) {
  if (row.npc) return {name:row.name,handle:row.handle};
  const name = safeName(row.name) ?? fallbackName(id);
  return {name,handle:handleFor(name,id)};
}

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

async function jsonBody(req, limit) {
  if (req.headers['content-type'] !== 'application/json') fail(415, 'Expected JSON.');
  try {
    const data = JSON.parse(await body(req, limit));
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


// Raster bytes are supplied only with an explicit post, never with drafts.
function thumbnailBytes(value) {
  if(value===undefined)return null;
  if(typeof value!=='string'||value.length>43692)fail(413,'Thumbnail is too large.');
  if(!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value))fail(400,'Invalid thumbnail.');
  const bytes=Buffer.from(value,'base64');
  if(bytes.length>32768)fail(413,'Thumbnail is too large.');
  let width,height;
  if(bytes.length>=33&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.readUInt32BE(8)===13&&bytes.toString('ascii',12,16)==='IHDR'){
    width=bytes.readUInt32BE(16);height=bytes.readUInt32BE(20);
  }else if(bytes.length>=4&&bytes[0]===255&&bytes[1]===216&&bytes[bytes.length-2]===255&&bytes[bytes.length-1]===217){
    let i=2;
    while(i+4<=bytes.length){
      if(bytes[i++]!==255)break;
      while(bytes[i]===255)i++;
      const marker=bytes[i++];
      if(marker===218||marker===217)break;
      if(marker===1||(marker>=208&&marker<=215))continue;
      if(i+2>bytes.length)break;
      const length=bytes.readUInt16BE(i);
      if(length<2||i+length>bytes.length)break;
      if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)&&length>=8){height=bytes.readUInt16BE(i+3);width=bytes.readUInt16BE(i+5);break;}
      i+=length;
    }
  }
  if(!width||!height||width>128||height>128)fail(400,'Invalid thumbnail.');
  return bytes;
}
function thumbnailType(bytes){return bytes[0]===137?'image/png':'image/jpeg';}

export function gameApi(db,{allowLegacyVenueAuthoring=false,now=Date.now,communityEnabled=false,recommendations={}}={}) {
  const runwayReward = player => db.prepare('SELECT COALESCE(SUM(coins),0) AS coins, COALESCE(SUM(points),0) AS points FROM runway_rewards WHERE player=?').get(player);
  const addRunwayReward = (key,player,coins,points) => db.prepare('INSERT OR IGNORE INTO runway_rewards(id,player,coins,points) VALUES (?,?,?,?)').run(key,player,coins,points);
  const runwayEntry = row => row && ({id:row.id,eventId:row.event_id,player:row.player,recipe:JSON.parse(row.recipe),score:row.score});
  const runwayEntriesFor = event => db.prepare('SELECT * FROM runway_entries WHERE event_id=? ORDER BY rowid').all(event).map(runwayEntry);
  const runwayVoteCount = id => db.prepare('SELECT COUNT(*) AS count FROM runway_votes WHERE entry_id=?').get(id).count;
  const runwayVoted = (event,player) => !!db.prepare('SELECT 1 FROM runway_votes WHERE event_id=? AND voter=?').get(event,player);
  function runwayBadges(player){
    const current=Number(currentRunwayEvent(now()).id),days=new Set(db.prepare('SELECT DISTINCT event_id FROM runway_entries').all().map(row=>Number(row.event_id)).filter(day=>day<current));
    const badges=[];
    for(const day of days){
      const ranked=runwayEntriesFor(String(day)).map(entry=>({entry,votes:runwayVoteCount(entry.id)})).sort((a,b)=>b.votes-a.votes||b.entry.score-a.entry.score||a.entry.id.localeCompare(b.entry.id));
      const position=ranked.findIndex(row=>row.entry.player===player);
      if(position>=0&&position<3)badges.push({eventId:String(day),position:position+1});
    }
    return badges;
  }
  if(!validateVenueManifest(creatorVenues))throw new Error('Invalid creator venue manifest');
  const creatorAssets=latestVenueAssets(creatorVenues),creatorAssetById=new Map(creatorAssets.map(a=>[a.id,a]));
  db.exec(`
    CREATE TABLE IF NOT EXISTS wardrobe_purchases (
      player TEXT NOT NULL REFERENCES profiles(id), slot TEXT NOT NULL, item INTEGER NOT NULL, price INTEGER NOT NULL,
      PRIMARY KEY(player,slot,item)
    );
    CREATE TABLE IF NOT EXISTS shop_wishlist (
      player TEXT NOT NULL REFERENCES profiles(id), item TEXT NOT NULL, saved INTEGER NOT NULL,
      PRIMARY KEY(player,item)
    );
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY, handle TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
      bio TEXT NOT NULL DEFAULT '', look TEXT NOT NULL, npc INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS fashion_brands (
      id TEXT PRIMARY KEY, owner TEXT NOT NULL UNIQUE REFERENCES profiles(id), first INTEGER NOT NULL, last INTEGER NOT NULL, style INTEGER NOT NULL, created INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS brand_items (
      id TEXT PRIMARY KEY, brand TEXT NOT NULL REFERENCES fashion_brands(id), slot TEXT NOT NULL, design TEXT NOT NULL, created INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS brand_lookbooks (
      id TEXT PRIMARY KEY, brand TEXT NOT NULL REFERENCES fashion_brands(id), season INTEGER NOT NULL, theme INTEGER NOT NULL, ending INTEGER NOT NULL,
      cover TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL, retired INTEGER NOT NULL DEFAULT 0, tryons INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS brand_lookbook_items (
      lookbook TEXT NOT NULL REFERENCES brand_lookbooks(id), item TEXT NOT NULL REFERENCES brand_items(id), position INTEGER NOT NULL,
      PRIMARY KEY(lookbook,item)
    );
    CREATE TABLE IF NOT EXISTS brand_item_tryons (item TEXT PRIMARY KEY REFERENCES brand_items(id), count INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS collected_brand_items (
      player TEXT NOT NULL REFERENCES profiles(id), item TEXT NOT NULL REFERENCES brand_items(id), created INTEGER NOT NULL, PRIMARY KEY(player,item)
    );
    CREATE TABLE IF NOT EXISTS worn_brand_items (
      player TEXT NOT NULL REFERENCES profiles(id), slot TEXT NOT NULL, item TEXT NOT NULL REFERENCES brand_items(id), PRIMARY KEY(player,slot)
    );
    CREATE TABLE IF NOT EXISTS photo_venues (
      id TEXT PRIMARY KEY, owner TEXT NOT NULL UNIQUE REFERENCES profiles(id), first INTEGER NOT NULL, last INTEGER NOT NULL, design TEXT NOT NULL, created INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, player TEXT NOT NULL REFERENCES profiles(id));
    CREATE TABLE IF NOT EXISTS player_pets (
      player TEXT PRIMARY KEY REFERENCES profiles(id), pet TEXT NOT NULL, revision INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS outfit_library (
      player TEXT NOT NULL REFERENCES profiles(id), id TEXT NOT NULL, name TEXT NOT NULL,
      look TEXT NOT NULL, preview TEXT, created INTEGER NOT NULL, revision INTEGER NOT NULL,
      PRIMARY KEY(player,id)
    );
    CREATE TABLE IF NOT EXISTS studio_drafts (
      id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES profiles(id),
      created INTEGER NOT NULL, updated INTEGER NOT NULL, recipe TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1, versioned INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS studio_drafts_by_owner ON studio_drafts(owner,updated DESC);
    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY, author TEXT NOT NULL REFERENCES profiles(id), caption TEXT NOT NULL,
      location TEXT NOT NULL, type TEXT NOT NULL, media BLOB, artwork TEXT, created INTEGER NOT NULL,
      base_likes INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS post_recipes (
      post TEXT PRIMARY KEY REFERENCES posts(id) ON DELETE CASCADE, recipe TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS profile_pictures (
      player TEXT PRIMARY KEY REFERENCES profiles(id), post TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, photo_index INTEGER
    );
    CREATE TABLE IF NOT EXISTS runway_entries (
      id TEXT PRIMARY KEY, event_id TEXT NOT NULL, player TEXT NOT NULL REFERENCES profiles(id),
      recipe TEXT NOT NULL, score INTEGER NOT NULL, UNIQUE(event_id,player)
    );
    CREATE TABLE IF NOT EXISTS runway_votes (
      event_id TEXT NOT NULL, voter TEXT NOT NULL REFERENCES profiles(id),
      entry_id TEXT NOT NULL REFERENCES runway_entries(id), PRIMARY KEY(event_id,voter)
    );
    CREATE INDEX IF NOT EXISTS runway_votes_by_entry ON runway_votes(entry_id);
    CREATE TABLE IF NOT EXISTS runway_rewards (
      id TEXT PRIMARY KEY, player TEXT NOT NULL REFERENCES profiles(id), coins INTEGER NOT NULL, points INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS runway_rewards_by_player ON runway_rewards(player);
    CREATE TABLE IF NOT EXISTS brief_entries (
      day TEXT NOT NULL, player TEXT NOT NULL REFERENCES profiles(id),
      post TEXT NOT NULL UNIQUE REFERENCES posts(id) ON DELETE CASCADE,
      score INTEGER NOT NULL, submitted INTEGER NOT NULL,
      PRIMARY KEY(day, player)
    );
    -- Earned daily rewards outlive deleted pictures. Old entries are backfilled.
    CREATE TABLE IF NOT EXISTS brief_rewards (
      day TEXT NOT NULL, player TEXT NOT NULL REFERENCES profiles(id),
      post TEXT NOT NULL, score INTEGER NOT NULL, submitted INTEGER NOT NULL,
      PRIMARY KEY(day,player)
    );
    CREATE INDEX IF NOT EXISTS brief_rewards_by_player ON brief_rewards(player);
    INSERT OR IGNORE INTO brief_rewards(day,player,post,score,submitted)
      SELECT day,player,post,score,submitted FROM brief_entries;
    CREATE TABLE IF NOT EXISTS post_requests (
      player TEXT NOT NULL REFERENCES profiles(id), request_id TEXT NOT NULL,
      post TEXT NOT NULL, score INTEGER, PRIMARY KEY(player,request_id)
    );
    CREATE TABLE IF NOT EXISTS community_publications (
      post TEXT PRIMARY KEY
    );
    CREATE TABLE IF NOT EXISTS community_outbox (
      post TEXT PRIMARY KEY, operation TEXT NOT NULL, payload TEXT,
      due INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS community_outbox_due ON community_outbox(due,post);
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
  if(!db.prepare('PRAGMA table_info(posts)').all().some(column=>column.name==='thumbnail')) db.exec('ALTER TABLE posts ADD COLUMN thumbnail BLOB');
  if(!db.prepare('PRAGMA table_info(profile_pictures)').all().some(column=>column.name==='photo_index')) db.exec('ALTER TABLE profile_pictures ADD COLUMN photo_index INTEGER');
  const draftColumns=db.prepare('PRAGMA table_info(studio_drafts)').all().map(column=>column.name);
  if(!draftColumns.includes('revision')) db.exec('ALTER TABLE studio_drafts ADD COLUMN revision INTEGER NOT NULL DEFAULT 1');
  if(!draftColumns.includes('versioned')) db.exec('ALTER TABLE studio_drafts ADD COLUMN versioned INTEGER NOT NULL DEFAULT 0');
  if(!db.prepare('PRAGMA table_info(brand_items)').all().some(column=>column.name==='retired')) db.exec('ALTER TABLE brand_items ADD COLUMN retired INTEGER NOT NULL DEFAULT 0');
  if(!db.prepare('PRAGMA table_info(brand_lookbooks)').all().some(column=>column.name==='saves')) db.exec('ALTER TABLE brand_lookbooks ADD COLUMN saves INTEGER NOT NULL DEFAULT 0');
  db.exec('CREATE INDEX IF NOT EXISTS brand_items_catalog ON brand_items(brand,retired,created DESC,id DESC)');
  db.exec('CREATE INDEX IF NOT EXISTS public_items_by_created ON brand_items(retired,created DESC,id DESC)');
  db.exec('CREATE INDEX IF NOT EXISTS venues_by_created ON photo_venues(created DESC,id DESC)');
  db.exec('CREATE INDEX IF NOT EXISTS posts_timeline ON posts(created DESC,id DESC)');
  db.exec('CREATE INDEX IF NOT EXISTS posts_by_author ON posts(author,created DESC,id DESC)');
  db.exec('CREATE INDEX IF NOT EXISTS reactions_by_post_kind ON reactions(post,kind)');
  db.exec('CREATE INDEX IF NOT EXISTS brands_by_created ON fashion_brands(created DESC,id DESC)');
  for (const [index, creator] of demoCreators.entries()) {
    const [id, handle, name, bio, location, caption, art, likes] = creator;
    db.prepare('INSERT OR IGNORE INTO profiles VALUES (?, ?, ?, ?, ?, 1)').run(id, handle, name, bio, JSON.stringify(defaultLook));
    db.prepare("INSERT OR IGNORE INTO posts(id,author,caption,location,type,media,artwork,created,base_likes) VALUES (?, ?, ?, ?, 'image/jpeg', NULL, ?, ?, ?)").run(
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
      const name = fallbackName(player);
      db.prepare('INSERT INTO profiles(id,handle,name,bio,look) VALUES (?,?,?,?,?)').run(player, handleFor(name, player), name, bioChoices[0], JSON.stringify(defaultLook));
      db.prepare('INSERT INTO sessions VALUES (?,?)').run(token, player);
    });
    res.setHeader('Set-Cookie', 'influenca=' + token + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000' + (url.protocol === 'https:' ? '; Secure' : ''));
    return player;
  }

  function wallet(player){
    const purchases=db.prepare('SELECT slot,item,price FROM wardrobe_purchases WHERE player=?').all(player);
    const points=db.prepare('SELECT COALESCE(SUM(score),0) AS total FROM brief_rewards WHERE player=?').get(player).total;
    return {coins:Math.max(0,250+points+runwayReward(player).coins-purchases.reduce((sum,item)=>sum+item.price,0)),owned:purchases.map(item=>itemKey(item.slot,item.item))};
  }
  function shopWishlist(player){
    return db.prepare('SELECT item FROM shop_wishlist WHERE player=? AND saved=1 ORDER BY item').all(player).map(row=>row.item);
  }
  function validWishlistItem(id){
    if(typeof id!=='string')return false;
    const parts=id.split(':');
    const [slot,value]=parts,index=Number(value);
    return parts.length===2&&[...Object.keys(designSlots),'headwear','accessory'].includes(slot)&&
      validIndex(clothes[slot],index)&&itemKey(slot,index)===id;
  }
  function verifyOwned(player,look){
    const owned=new Set(wallet(player).owned);
    for(const {key,index} of shopItems)if(look[key]===index&&!owned.has(itemKey(key,index)))fail(403,'Try on or buy this item first.');
  }
  function publicBrand(row,player){
    if(!row)return null;
    return {id:row.id,name:brandName(row.first,row.last),first:row.first,last:row.last,style:row.style,mine:row.owner===player};
  }
  function publicCreatorVenue(asset){
    return {id:asset.id,name:sceneName(asset),category:asset.kind,theme:asset.theme,design:defaultVenue,mine:false,creator:true,asset:{schema:VENUE_SCHEMA,id:asset.id,revision:asset.revision}};
  }
  function publicVenue(row,player){
    if(!row)return null;
    return {id:row.id,name:venueName(row.first,row.last),first:row.first,last:row.last,design:JSON.parse(row.design),mine:allowLegacyVenueAuthoring&&row.owner===player};
  }
  function publicItem(row){
    const raw=JSON.parse(row.design),design=normalizeDesign(row.slot,raw)??raw;
    return {id:row.id,brand:row.brand,slot:row.slot,name:designName(row.slot,design),design,retired:Boolean(row.retired)};
  }
  function lookbookItems(id){return db.prepare('SELECT i.* FROM brand_lookbook_items li JOIN brand_items i ON i.id=li.item WHERE li.lookbook=? ORDER BY li.position').all(id).map(publicItem);}
  function publicLookbook(row){
    const items=lookbookItems(row.id);
    return {id:row.id,brand:row.brand,brandName:brandName(row.first,row.last),season:row.season,theme:row.theme,ending:row.ending,
      title:[lookbookSeasons[row.season],lookbookThemes[row.theme],lookbookEndings[row.ending]].join(' '),cover:JSON.parse(row.cover),retired:Boolean(row.retired),items};
  }
  const lookbookQuery=`SELECT l.*,b.first,b.last FROM brand_lookbooks l JOIN fashion_brands b ON b.id=l.brand`;
  function liveLookbooks(brand){
    const rows=brand?db.prepare(lookbookQuery+' WHERE l.brand=? AND l.retired=0 ORDER BY l.updated DESC,l.id DESC LIMIT 20').all(brand):db.prepare(lookbookQuery+' WHERE l.retired=0 ORDER BY l.updated DESC,l.id DESC LIMIT 24').all();
    return rows.map(publicLookbook).filter(book=>book.items.length>=2&&book.items.every(item=>!item.retired));
  }
  function itemStats(item){
    return {tryons:db.prepare('SELECT count FROM brand_item_tryons WHERE item=?').get(item)?.count??0,
      collects:db.prepare('SELECT COUNT(*) AS n FROM collected_brand_items WHERE item=?').get(item).n,
      wears:db.prepare('SELECT COUNT(*) AS n FROM worn_brand_items WHERE item=?').get(item).n,
      posts:db.prepare("SELECT COUNT(DISTINCT r.post) AS n FROM post_recipes r, json_each(CASE WHEN json_array_length(json_extract(r.recipe,'$.photos'))>0 THEN json_extract(r.recipe,'$.photos') ELSE json_array(r.recipe) END) photo, json_each(json_extract(photo.value,'$.tags')) tag WHERE json_extract(tag.value,'$.id')=?").get(item).n};
  }
  function postCountForItems(ids){
    if(!ids.length)return 0;
    return db.prepare(`SELECT COUNT(DISTINCT r.post) AS n FROM post_recipes r, json_each(CASE WHEN json_array_length(json_extract(r.recipe,'$.photos'))>0 THEN json_extract(r.recipe,'$.photos') ELSE json_array(r.recipe) END) photo, json_each(json_extract(photo.value,'$.tags')) tag WHERE json_extract(tag.value,'$.id') IN (${ids.map(()=>'?').join(',')})`).get(...ids).n;
  }
  function brandInsights(brand){
    const items=db.prepare('SELECT * FROM brand_items WHERE brand=? ORDER BY created DESC').all(brand).map(row=>({...publicItem(row),stats:itemStats(row.id)}));
    const lookbooks=db.prepare(lookbookQuery+' WHERE l.brand=? ORDER BY l.updated DESC').all(brand).map(row=>{
      const book=publicLookbook(row), ids=book.items.map(i=>i.id);
      const counts=ids.map(itemStats);
      return {...book,stats:{tryons:row.tryons,collects:row.saves,wears:counts.reduce((n,x)=>n+x.wears,0),posts:postCountForItems(ids)}};
    });
    const totals=items.reduce((a,i)=>({tryons:a.tryons+i.stats.tryons,collects:a.collects+i.stats.collects,wears:a.wears+i.stats.wears}),{tryons:0,collects:0,wears:0});
    totals.posts=postCountForItems(items.map(i=>i.id));return {items,lookbooks,totals};
  }
  const discover=createDiscover(db,{publicBrand,publicItem,publicVenue,publicIdentity,venues:creatorAssets.map(publicCreatorVenue)});
  const starterSlots=['top','bottom','shoes','bag','glasses','earrings','necklace','accessory','headwear','phone','extra','hairstyle'];
  function brandWardrobeItem(row,player){
    const item=publicItem(row);
    return {...item,key:item.id,index:null,thumbnail:null,price:null,brand:{id:item.brand,name:brandName(row.first,row.last)},
      collected:Boolean(row.collected_id),starter:false,owned:row.owner===player||Boolean(row.collected_id)};
  }
  function findWardrobeItem(player,id){
    if(id.includes(':')){
      const [slot,value]=id.split(':'),index=Number(value);
      if(!starterSlots.includes(slot)||!Number.isInteger(index)||id!==itemKey(slot,index)||!clothes[slot][index])return null;
      const price=shopPrice(slot,index),starter=index===defaultLook[slot];
      if(!starter&&!price)return null;
      const purchase=price?db.prepare('SELECT price FROM wardrobe_purchases WHERE player=? AND slot=? AND item=?').get(player,slot,index):null;
      return {id,key:id,slot,index,name:clothes[slot][index][0],thumbnail:null,price:purchase?.price??price,brand:null,
        collected:false,starter,owned:starter||Boolean(purchase),design:{[slot]:index}};
    }
    const row=db.prepare(`SELECT i.*,b.owner,b.first,b.last,c.item AS collected_id FROM brand_items i
      JOIN fashion_brands b ON i.brand=b.id LEFT JOIN collected_brand_items c ON c.item=i.id AND c.player=? WHERE i.id=?`).get(player,id);
    if(!row||!normalizeDesign(row.slot,JSON.parse(row.design)))return null;
    return brandWardrobeItem(row,player);
  }
  function wornItems(player,look){
    return db.prepare('SELECT i.*,b.first,b.last FROM worn_brand_items w JOIN brand_items i ON w.item=i.id JOIN fashion_brands b ON i.brand=b.id WHERE w.player=?').all(player)
      .map(row=>({...publicItem(row),brandName:brandName(row.first,row.last)}))
      .filter(item=>Object.entries(item.design).every(([key,value])=>look[key]===value));
  }
  // Fashion changes must never overwrite a character's anatomy or makeup.
  const fashionKeys=new Set([...Object.values(designSlots).flat(),'accessory','phone','extra','headwear']);
  function checkedOutfitTags(player,look,tags,{skipStale=false}={}){
    if(!Array.isArray(tags)||tags.length>Object.keys(designSlots).length)fail(400,'Choose owned brand items.');
    const slots=new Set();
    return tags.flatMap(tag=>{
      if(!tag||typeof tag.id!=='string'||typeof tag.slot!=='string'||slots.has(tag.slot))fail(400,'Choose owned brand items.');
      slots.add(tag.slot);
      const row=db.prepare(`SELECT i.*,b.first,b.last FROM brand_items i JOIN fashion_brands b ON b.id=i.brand
        WHERE i.id=? AND i.slot=? AND (b.owner=? OR EXISTS(SELECT 1 FROM collected_brand_items c WHERE c.player=? AND c.item=i.id))`).get(tag.id,tag.slot,player,player);
      if(!row){
        if(skipStale)return [];
        fail(403,'This brand item is not in your wardrobe.');
      }
      const item=publicItem(row);
      if(Object.entries(item.design).some(([key,value])=>look[key]!==value)){
        if(skipStale)return [];
        fail(400,'A brand item does not match this outfit.');
      }
      return [{...item,brandName:brandName(row.first,row.last)}];
    });
  }
  function catalogue(player,target,look,selectedVenue,page){
    if(['home','explore','item'].includes(page))return {brands:[],venues:[],collection:[],wardrobeItems:[],worn:[]};
    const brands=db.prepare('SELECT * FROM fashion_brands ORDER BY (owner=? OR id=?) DESC,created DESC LIMIT 60').all(player,target??'');
    const venues=db.prepare('SELECT * FROM photo_venues ORDER BY (id=?) DESC,(owner=? OR id=?) DESC,created DESC LIMIT 60').all(selectedVenue??'',player,target??'');
    const collected=db.prepare('SELECT i.*,b.first,b.last FROM collected_brand_items c JOIN brand_items i ON i.id=c.item JOIN fashion_brands b ON i.brand=b.id WHERE c.player=? ORDER BY c.created DESC LIMIT ?').all(player,savedCollectionLimit).map(row=>({...publicItem(row),brandName:brandName(row.first,row.last),collected:true}));
    const wardrobeItems=db.prepare(`SELECT DISTINCT i.*,b.first,b.last FROM brand_items i JOIN fashion_brands b ON b.id=i.brand
      LEFT JOIN collected_brand_items c ON c.item=i.id AND c.player=? WHERE b.owner=? OR c.item IS NOT NULL ORDER BY i.created DESC`).all(player,player)
      .map(row=>({...publicItem(row),brandName:brandName(row.first,row.last)}));
    return {brands:brands.map(row=>({...publicBrand(row,player),items:[],count:db.prepare('SELECT COUNT(*) AS n FROM brand_items WHERE brand=? AND retired=0').get(row.id).n})),venues:[...creatorAssets.map(publicCreatorVenue),...venues.map(row=>publicVenue(row,player))].sort((a,b)=>Number(b.id===selectedVenue)-Number(a.id===selectedVenue)),worn:wornItems(player,look),collection:collected,wardrobeItems};
  }
  function petProfile(player) {
    const row=db.prepare('SELECT pet,revision FROM player_pets WHERE player=?').get(player);
    return {pet:row?JSON.parse(row.pet):null,revision:row?.revision??0};
  }
  const commentsForPost = db.prepare(`
    SELECT c.id, c.author, p.name, p.handle, p.npc, c.text
    FROM comments c JOIN profiles p ON p.id=c.author
    WHERE c.post=? ORDER BY c.created DESC, c.id DESC LIMIT 50
  `);
  function postComments(id) {
    return commentsForPost.all(id).filter(c=>commentChoices.includes(c.text))
      .map(c=>({id:c.id,...publicIdentity(c,c.author),text:c.text})).reverse();
  }

  function postPage(player, page, target, cursor, {exact=false,omit,excluded=[],watermark,rowWatermark,limit=postsPageSize}={}) {
    const filter = exact ? 'p.id = viewer.target' : Object.hasOwn(postFilters,page) ? postFilters[page] : postFilters.following;
    const rows = db.prepare(`
      WITH viewer AS (SELECT ? AS id, ? AS target)
      SELECT p.id, p.author, p.caption, p.location, p.type, p.artwork, p.created, profiles.name, profiles.handle, profiles.npc, (SELECT recipe FROM post_recipes WHERE post=p.id) AS recipe,
        (SELECT score FROM brief_entries WHERE post = p.id) AS brief_score,
        p.base_likes + (SELECT COUNT(*) FROM reactions WHERE post = p.id AND kind = 'like') AS likes,
        EXISTS(SELECT 1 FROM reactions WHERE post = p.id AND player = viewer.id AND kind = 'like') AS liked,
        EXISTS(SELECT 1 FROM reactions WHERE post = p.id AND player = viewer.id AND kind = 'save') AS saved
      FROM posts p JOIN profiles ON profiles.id = p.author CROSS JOIN viewer
      WHERE (${filter}) AND (p.artwork IS NOT NULL OR EXISTS(SELECT 1 FROM post_recipes WHERE post=p.id))
      ${cursor ? 'AND (p.created, p.id) < (?, ?)' : ''}
      ${omit ? 'AND p.id <> ?' : ''}
      ${watermark===undefined ? '' : 'AND p.created <= ?'}
      ${rowWatermark===undefined ? '' : 'AND p.rowid <= ?'}
      ${excluded.length ? 'AND p.id NOT IN ('+excluded.map(()=>'?').join(',')+')' : ''}
      ORDER BY p.created DESC, p.id DESC LIMIT ?
    `).all(player, target ?? player, ...(cursor ?? []), ...(omit?[omit]:[]), ...(watermark===undefined?[]:[watermark]), ...(rowWatermark===undefined?[]:[rowWatermark]), ...excluded, limit+1);
    const hasMore = rows.length > limit;
    if (hasMore) rows.pop();
    const last = rows.at(-1);
    return {
      posts:rows.map(({npc,...post})=>({...post,...publicIdentity({...post,npc},post.author),
        recipe:post.recipe?JSON.parse(post.recipe):null,comments:postComments(post.id)})),
      nextPostCursor:hasMore?Buffer.from(JSON.stringify([last.created,last.id])).toString('base64url'):null,
    };
  }

  function postDetail(player,id){
    if(typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,60}$/.test(id))return {posts:[]};
    const [post]=postPage(player,'post',id,null,{exact:true,limit:1}).posts;
    if(!post)return {posts:[]};
    const related=postPage(player,'profile',post.author,null,{omit:id,limit:4}).posts;
    return {posts:[post,...related]};
  }

  const discoveryWindow = 30*86400000;
  const discoveryPoolSize = 12;

  function feedDiscovery(player,watermark){
    const entries=db.prepare(`SELECT p.id,p.author,p.created,
      (SELECT COUNT(*) FROM reactions r WHERE r.post=p.id AND r.kind IN ('like','save')) AS engagement,
      (SELECT COUNT(*) FROM posts recent WHERE recent.author=p.author AND recent.created BETWEEN ? AND ? AND (recent.artwork IS NOT NULL OR EXISTS(SELECT 1 FROM post_recipes r WHERE r.post=recent.id))) AS activity
      FROM posts p
      WHERE p.author<>? AND NOT EXISTS(SELECT 1 FROM follows WHERE player=? AND target=p.author)
      AND p.created BETWEEN ? AND ? AND (p.artwork IS NOT NULL OR EXISTS(SELECT 1 FROM post_recipes WHERE post=p.id))
      ORDER BY p.created DESC,p.id DESC LIMIT 400`).all(watermark-discoveryWindow,watermark,player,player,watermark-discoveryWindow,watermark);
    entries.sort((a,b)=>b.activity-a.activity||b.engagement-a.engagement||b.created-a.created||(a.id<b.id?1:-1));
    const authors=new Set(),posts=[];
    for(const {id,author} of entries){
      if(authors.has(author))continue;
      authors.add(author);posts.push(id);
      if(posts.length===discoveryPoolSize)break;
    }

    const brands=new Set(),items=[];
    for(const row of db.prepare(`SELECT i.id,i.brand FROM brand_items i
      JOIN fashion_brands b ON b.id=i.brand
      WHERE i.retired=0 AND i.created BETWEEN ? AND ? AND NOT EXISTS(SELECT 1 FROM collected_brand_items c WHERE c.player=? AND c.item=i.id)
      ORDER BY i.created DESC,i.id DESC LIMIT 100`).all(watermark-discoveryWindow,watermark,player)){
      if(brands.has(row.brand))continue;
      brands.add(row.brand);items.push(row.id);
      if(items.length===discoveryPoolSize)break;
    }

    const discovery=[];
    for(let i=0;i<Math.max(posts.length,items.length);i++){
      if(items[i])discovery.push(['brand',items[i]]);
      if(posts[i])discovery.push(['post',posts[i]]);
    }
    return discovery;
  }

  function decodeFeedCursor(after){
    const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,60}$/.test(id);
    if(after.length>40000||!/^[a-zA-Z0-9_-]+$/.test(after))fail(400,'Invalid feed cursor.');
    let decoded;
    try{decoded=JSON.parse(Buffer.from(after,'base64url').toString('utf8'));}
    catch{fail(400,'Invalid feed cursor.');}
    const {watermark,rowWatermark,anchor,discovery,offset,seenExternalIds=[],localSinceExternal=0}=decoded??{};
    if(!Number.isSafeInteger(watermark)||!Number.isSafeInteger(rowWatermark)||rowWatermark<0||!(anchor===null||Array.isArray(anchor)&&anchor.length===2&&
       Number.isSafeInteger(anchor[0])&&validId(anchor[1]))||!Array.isArray(discovery)||discovery.length>discoveryPoolSize*2||
       !discovery.every(entry=>Array.isArray(entry)&&entry.length===2&&['brand','post'].includes(entry[0])&&validId(entry[1]))||
       new Set(discovery.map(entry=>entry.join(':'))).size!==discovery.length||
       !Number.isInteger(offset)||offset<0||offset>discovery.length||!Array.isArray(seenExternalIds)||seenExternalIds.length>200||
       !seenExternalIds.every(id=>typeof id==='string'&&/^canvas-club:[0-9a-f-]{36}$/i.test(id))||new Set(seenExternalIds).size!==seenExternalIds.length||
       !Number.isInteger(localSinceExternal)||localSinceExternal<0||localSinceExternal>6)fail(400,'Invalid feed cursor.');
    return {watermark,rowWatermark,anchor,discovery,offset,seenExternalIds,localSinceExternal};
  }

  function feedBrandItem(player,id){
    const item=db.prepare(`SELECT i.*,b.first,b.last,
      EXISTS(SELECT 1 FROM collected_brand_items c WHERE c.item=i.id AND c.player=?) AS collected
      FROM brand_items i JOIN fashion_brands b ON b.id=i.brand WHERE i.id=? AND i.retired=0 AND NOT EXISTS(SELECT 1 FROM collected_brand_items c WHERE c.item=i.id AND c.player=?)`).get(player,id,player);
    return item?{id:'release:'+id,kind:'brand',brandName:brandName(item.first,item.last),
      item:{...publicItem(item),collected:Boolean(item.collected)}}:null;
  }

  async function homeFeed(player,after){
    const watermark=now();
    const cursor=after?decodeFeedCursor(after):{watermark,rowWatermark:db.prepare('SELECT COALESCE(MAX(rowid),0) AS n FROM posts').get().n,anchor:null,discovery:feedDiscovery(player,watermark),offset:0,seenExternalIds:[],localSinceExternal:0};
    const external=cursor.seenExternalIds.length>=200?[]:await readRecommendations({enabled:recommendations.enabled??communityRecommendationsConfig.enabled,reader:recommendations.reader,verify:recommendations.verify,seenExternalIds:cursor.seenExternalIds,watermark:cursor.watermark,warn:recommendations.warn});
    const limit=20,discoveryLimit=8;
    const excluded=cursor.discovery.filter(([kind])=>kind==='post').map(([,id])=>id);
    const primary=postPage(player,'following',null,cursor.anchor,{limit,watermark:cursor.watermark,rowWatermark:cursor.rowWatermark,excluded});
    const posts=[];
    let primaryIndex=0,discoveryCount=0;
    while(posts.length<limit){
      if(cursor.localSinceExternal>=6&&external.length&&cursor.seenExternalIds.length<200){
        const item=external.shift();posts.push(item);cursor.seenExternalIds.push(item.sourceGame+':'+item.sourcePostId);cursor.localSinceExternal=0;continue;
      }
      const main=primary.posts[primaryIndex];
      if(discoveryCount<discoveryLimit&&(!main||posts.length%4===3)){
        let added=false;
        while(cursor.offset<cursor.discovery.length){
          const [kind,id]=cursor.discovery[cursor.offset++];
          const item=kind==='brand'?feedBrandItem(player,id):postPage(player,'post',id,null,{exact:true,limit:1}).posts[0];
          if(!item)continue;
          posts.push(kind==='post'?{...item,suggested:true}:item);
          cursor.localSinceExternal=Math.min(6,cursor.localSinceExternal+1);
          discoveryCount++;
          added=true;
          break;
        }
        if(added)continue;
      }
      if(!main||posts.length>=limit)break;
      posts.push(main);primaryIndex++;cursor.localSinceExternal=Math.min(6,cursor.localSinceExternal+1);
    }
    const last=primary.posts[primaryIndex-1];
    if(last)cursor.anchor=[last.created,last.id];
    const hasMore=primaryIndex<primary.posts.length||primary.nextPostCursor||cursor.offset<cursor.discovery.length;
    return {posts,nextCursor:hasMore?Buffer.from(JSON.stringify(cursor)).toString('base64url'):null,trendingPosts:[],newBrandPosts:[]};
  }

  async function snapshot(player, page, target, selectedVenue) {
    const catalogueOnly=['explore','item'].includes(page);
    const profiles = db.prepare(`
      SELECT id, handle, name, bio, look, npc,
        (SELECT pp.post FROM profile_pictures pp JOIN posts ap ON ap.id=pp.post JOIN post_recipes ar ON ar.post=ap.id WHERE pp.player=profiles.id AND ap.author=profiles.id) AS profile_picture,
        (SELECT pp.photo_index FROM profile_pictures pp WHERE pp.player=profiles.id) AS profile_picture_photo,
        (SELECT COUNT(*) FROM follows WHERE target = profiles.id) AS followers,
        (SELECT COUNT(*) FROM follows WHERE player = profiles.id) AS following,
        (SELECT COUNT(*) FROM posts WHERE author = profiles.id AND (artwork IS NOT NULL OR EXISTS(SELECT 1 FROM post_recipes WHERE post=posts.id))) AS post_count,
        (SELECT COALESCE(SUM(score), 0) FROM brief_rewards WHERE player = profiles.id) AS points,
        (SELECT COUNT(*) FROM brief_rewards WHERE player = profiles.id) AS entries,
        EXISTS(SELECT 1 FROM follows WHERE player = ? AND target = profiles.id) AS followed
      FROM profiles ${catalogueOnly?'WHERE id=? OR id IN (SELECT id FROM profiles WHERE id<>? ORDER BY npc DESC,name,id LIMIT 3)':''}
      ORDER BY npc DESC,name
    `).all(player,...(catalogueOnly?[player,player]:[]));
    for (const profile of profiles) {
      profile.points += runwayReward(profile.id).points;
      profile.runwayBadges = runwayBadges(profile.id);
      profile.look = { ...defaultLook, ...JSON.parse(profile.look) };
      Object.assign(profile,publicIdentity(profile));
      if (!profile.npc) profile.bio = bioChoices.includes(profile.bio) ? profile.bio : bioChoices[0];
      profile.tier = creatorTier(profile.points);
    }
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
    const brief = currentBrief(now());
    const entered = db.prepare('SELECT score, post FROM brief_rewards WHERE day = ? AND player = ?').get(brief.id, player);
    const briefProgress = page === 'star' ? db.prepare(`
      SELECT COUNT(*) AS entries, COALESCE(MAX(score),0) AS best,
        COUNT(CASE WHEN score=100 THEN 1 END) AS perfect
      FROM brief_rewards WHERE player=?
    `).get(player) : undefined;
    const leaderboard = db.prepare('SELECT player, score FROM brief_rewards WHERE day = ? ORDER BY score DESC, submitted ASC, player ASC LIMIT 20').all(brief.id);
    const feed = page === 'home' ? await homeFeed(player) : null;
    return {
      communityEnabled,
      me: profiles.find(profile => profile.id === player), wardrobe:wallet(player), creations:catalogue(player,target,profiles.find(profile=>profile.id===player).look,selectedVenue,page), profiles, connections, activity:activity.filter(item=>item.kind!=='comment'||commentChoices.includes(item.message)).map(item=>({...item,message:item.kind==='like'&&!captionChoices.includes(item.message)?'':item.message})), brief, entered, leaderboard, ...(briefProgress ? {briefProgress} : {}), ...(['studio','pet','outfits'].includes(page)?{petProfile:petProfile(player)}:{}),
      ...(feed?{feed}:page==='post'?postDetail(player,target):catalogueOnly?{posts:[],nextPostCursor:null}:postPage(player,page,target)),
      ...(page==='item'?{discoverItem:discover.item(player,target)}:{}),
    };
  }

  function markActivity(kind, player, target) {
    db.prepare('INSERT OR IGNORE INTO activity_times VALUES (?,?,?,?)').run(kind, player, target, Date.now());
  }

  function removeActivity(kind, player, target) {
    db.prepare('DELETE FROM activity_times WHERE kind = ? AND player = ? AND item = ?').run(kind, player, target);
  }

  async function api(req, res, url) {
    if(url.pathname.startsWith('/api/preview/')){
      const id=url.pathname.slice('/api/preview/'.length);
      if(req.method!=='GET'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))fail(404,'Preview unavailable.');
      const row=db.prepare('SELECT p.thumbnail FROM posts p JOIN community_publications c ON c.post=p.id WHERE p.id=?').get(id);
      if(!row?.thumbnail)fail(404,'Preview unavailable.');
      const bytes=Buffer.from(row.thumbnail);
      res.writeHead(200,{'Content-Type':thumbnailType(bytes),'Content-Length':String(bytes.length),'Cache-Control':'no-store','Access-Control-Allow-Origin':'*'});
      return res.end(bytes);
    }
    if (req.method !== 'GET' && (!req.headers.origin || req.headers.origin !== url.origin)) fail(403, 'Open the game directly to make changes.');
    if (url.pathname === '/api/studio/draft') {
      const token=/(?:^|;\s*)influenca=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie??'')?.[1];
      const owner=token&&db.prepare('SELECT s.player FROM sessions s JOIN character_links l ON l.player=s.player WHERE s.token=?').get(token)?.player;
      if(!owner)fail(401,'Sign in and link your character to use drafts.');
      const rows=()=>db.prepare('SELECT id,recipe,updated,revision,versioned FROM studio_drafts WHERE owner=? ORDER BY updated DESC,id').all(owner);
      if(req.method==='GET'){
        return json(res,{owner,drafts:rows().map(row=>{
          const recipe=JSON.parse(row.recipe);
          return {id:row.id,revision:row.revision,outfitId:recipe.outfitId,name:recipe.name??'Current look',recipe,updatedAt:row.updated};
        })});
      }
      if(req.method==='DELETE'){
        const id=url.searchParams.get('id');
        if(id){
          if(!draftUuid(id)||url.searchParams.get('owner')!==owner)fail(404,'Draft unavailable.');
          const row=db.prepare('SELECT revision FROM studio_drafts WHERE owner=? AND id=?').get(owner,id);
          if(!row)fail(404,'Draft unavailable.');
          if(String(row.revision)!==url.searchParams.get('revision'))fail(409,'This draft changed on another device.');
          db.prepare('DELETE FROM studio_drafts WHERE owner=? AND id=?').run(owner,id);
        }else{
          // Keep the previous client's discard action compatible with old rows.
          const outfitId=url.searchParams.get('outfitId');
          if(outfitId!=='current'&&!draftUuid(outfitId))fail(400,'Choose an outfit.');
          const row=rows().find(row=>!row.versioned&&JSON.parse(row.recipe).outfitId===outfitId);
          if(row)db.prepare('DELETE FROM studio_drafts WHERE owner=? AND id=?').run(owner,row.id);
        }
        res.writeHead(204);return res.end(null);
      }
      if(req.method==='POST'){
        const data=await jsonBody(req,65536);
        const {id,revision,recipe}=data??{};
        const versioned=id!==undefined;
        if(!validStudioDraftRecipe(recipe))fail(400,'Choose valid draft settings.');
        if(versioned&&(!draftUuid(id)||!Number.isSafeInteger(revision)||revision<0||Object.keys(data).some(key=>!['id','revision','owner','recipe'].includes(key))))fail(400,'Choose valid draft settings.');
        if(versioned&&data.owner!==owner)fail(404,'Draft unavailable.');
        const serialized=JSON.stringify(recipe);
        const entries=rows();
        const previous=versioned?entries.find(row=>row.id===id):entries.find(row=>!row.versioned&&JSON.parse(row.recipe).outfitId===recipe.outfitId);
        if(versioned&&!previous&&db.prepare('SELECT 1 FROM studio_drafts WHERE id=?').get(id))fail(404,'Draft unavailable.');
        // Retrying a request after a response is lost does not advance the revision.
        if(versioned&&previous?.revision===revision+1&&previous.recipe===serialized)return json(res,{id,revision:previous.revision,updatedAt:previous.updated});
        if(versioned&&revision!==(previous?.revision??0))fail(409,'This draft changed on another device.');
        const source=recipe.outfitId==='current'?db.prepare('SELECT look,0 AS revision FROM profiles WHERE id=?').get(owner):
          db.prepare('SELECT look,revision FROM outfit_library WHERE player=? AND id=?').get(owner,recipe.outfitId);
        if(!source)fail(404,'Outfit unavailable.');
        if(source.revision!==recipe.revisions.outfit||!sameDraftLook({...defaultLook,...JSON.parse(source.look)},recipe.look))fail(409,'The look used in this draft changed.');
        const pet=petProfile(owner);
        for(const photo of [recipe,...(recipe.photos??[])]){
          if(photo.petRevision!==undefined&&(!pet.pet||pet.revision!==photo.petRevision))fail(409,'The pet used in this draft changed.');
          if(photo.venue&&!creatorAssetById.has(photo.venue)&&!db.prepare('SELECT 1 FROM photo_venues WHERE id=?').get(photo.venue))fail(409,'The location used in this draft is unavailable.');
        }
        if(!previous&&entries.length>=studioDraftLimit)fail(409,'Your drafts are full.');
        const timestamp=now(),nextRevision=(previous?.revision??0)+1,nextId=previous?.id??id??randomUUID();
        if(previous)db.prepare('UPDATE studio_drafts SET updated=?,recipe=?,revision=?,versioned=? WHERE owner=? AND id=?').run(timestamp,serialized,nextRevision,Number(versioned),owner,nextId);
        else db.prepare('INSERT INTO studio_drafts(id,owner,created,updated,recipe,revision,versioned) VALUES (?,?,?,?,?,?,?)').run(nextId,owner,timestamp,timestamp,serialized,nextRevision,Number(versioned));
        if(versioned)return json(res,{id:nextId,revision:nextRevision,updatedAt:timestamp});
        res.writeHead(204);return res.end(null);
      }
      fail(405,'Method unavailable.');
    }
    // Public catalogue reads must not create a guest profile or session.
    if(req.method==='GET'&&url.pathname==='/api/discover'){
      const token=/(?:^|;\s*)influenca=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie??'')?.[1];
      const viewer=token?db.prepare('SELECT player FROM sessions WHERE token=?').get(token)?.player:null;
      return json(res,discover.search(viewer??null,url.searchParams));
    }
    const player = session(req, res, url);
    const action = url.pathname.slice(5);
    if(action.startsWith('runway/')) {
      const event=currentRunwayEvent(now());
      const entries=()=>runwayEntriesFor(event.id);
      const publicEntry=entry=>{const profile=db.prepare('SELECT id,name,handle,npc FROM profiles WHERE id=?').get(entry.player);return {id:entry.id,player:entry.player,handle:publicIdentity(profile).handle,recipe:entry.recipe,look:entry.recipe.look,score:entry.score,votes:runwayVoteCount(entry.id)};};
      if(req.method==='GET'&&action==='runway/current')return json(res,event);
      if(req.method==='GET'&&action==='runway/entries')return json(res,{event,entries:entries().map(publicEntry),voted:runwayVoted(event.id,player),entered:entries().some(e=>e.player===player)});
      if(req.method==='GET'&&action==='runway/duel'){
        const candidates=entries().filter(entry=>entry.player!==player);
        if(runwayVoted(event.id,player)||candidates.length<2)return json(res,{done:true});
        return json(res,{a:publicEntry(candidates[0]),b:publicEntry(candidates[1])});
      }
      if(req.method==='GET'&&action==='runway/leaderboard')return json(res,{entries:entries().map(publicEntry).sort((a,b)=>b.votes-a.votes||b.score-a.score||a.id.localeCompare(b.id)).slice(0,10)});
      if(req.method==='POST'&&action==='runway/enter'){
        const data=await jsonBody(req);
        if(Object.keys(data).some(key=>key!=='motion')||(data.motion!==undefined&&(!Number.isInteger(data.motion)||data.motion<8||data.motion>11)))fail(400,'Choose an approved motion.');
        if(entries().some(entry=>entry.player===player))fail(409,'You have already entered this event.');
        const look={...defaultLook,...JSON.parse(db.prepare('SELECT look FROM profiles WHERE id=?').get(player).look)};
        const recipe={look,shot:{pose:0,frame:1,motion:data.motion??motions.indexOf(event.motion)},style:{filter:photoFilters[0],effect:photoEffects[0],light:lightPresets[0]}};
        const entry={id:randomUUID(),eventId:event.id,player,recipe,score:scoreRunwayEntry(recipe,event)};
        db.transaction(()=>{db.prepare('INSERT INTO runway_entries(id,event_id,player,recipe,score) VALUES (?,?,?,?,?)').run(entry.id,event.id,player,JSON.stringify(recipe),entry.score);addRunwayReward('entry:'+entry.id,player,5,5);});return json(res,{entry_id:entry.id,score:entry.score});
      }
      if(req.method==='POST'&&action==='runway/vote'){
        const data=await jsonBody(req),entry=typeof data.entry_id==='string'?runwayEntry(db.prepare('SELECT * FROM runway_entries WHERE id=?').get(data.entry_id)):null;
        if(Object.keys(data).length!==1||typeof data.entry_id!=='string'||!entry||entry.eventId!==event.id)fail(400,'Choose an entry.');
        if(entry.player===player)fail(403,'You cannot vote for your own entry.');
        if(runwayVoted(event.id,player))fail(409,'You have already voted in this event.');
        db.transaction(()=>{
          db.prepare('INSERT INTO runway_votes(event_id,voter,entry_id) VALUES (?,?,?)').run(event.id,player,entry.id);
          addRunwayReward('vote:'+event.id+':'+player,player,5,5);
          if(runwayVoteCount(entry.id)<=10)addRunwayReward('received:'+event.id+':'+player,entry.player,10,5);
        });
        return json(res,{ok:true});
      }
    }
    if(req.method==='GET'&&action==='shop-wishlist')return json(res,{items:shopWishlist(player)});
    if(req.method==='POST'&&action==='shop-wishlist'){
      const {item,active,importItems=[]}=await jsonBody(req);
      if(!validWishlistItem(item)||typeof active!=='boolean'||!Array.isArray(importItems)||importItems.length>180||!importItems.every(validWishlistItem))fail(400,'Choose an item from the wardrobe.');
      const add=db.prepare('INSERT OR IGNORE INTO shop_wishlist VALUES (?,?,1)');
      db.transaction(()=>{
        for(const id of importItems)add.run(player,id);
        db.prepare('INSERT INTO shop_wishlist VALUES (?,?,?) ON CONFLICT(player,item) DO UPDATE SET saved=excluded.saved').run(player,item,Number(active));
      });
      return json(res,{items:shopWishlist(player)});
    }
    if (req.method === 'GET' && action === 'my-closet') {
      const purchases=db.prepare('SELECT slot,item,price FROM wardrobe_purchases WHERE player=?').all(player);
      const items=purchases.map(row=>{
        const id=itemKey(row.slot,row.item), entry=clothes[row.slot]?.[row.item];
        const known=shopItems.some(item=>item.key===row.slot&&item.index===row.item);
        return {id,key:id,slot:row.slot,index:row.item,name:entry?.[0]??id,thumbnail:null,price:row.price,brand:null,collected:false,starter:false,owned:true,missing:!known||!entry,design:known&&entry?{[row.slot]:row.item}:null};
      });
      const purchased=new Set(items.map(item=>item.id));
      for(const slot of starterSlots){
        const index=defaultLook[slot],id=itemKey(slot,index),entry=clothes[slot]?.[index];
        if(entry&&!purchased.has(id))items.push({id,key:id,slot,index,name:entry[0],thumbnail:null,price:0,brand:null,collected:false,starter:true,owned:true,design:{[slot]:index}});
      }
      const brands=db.prepare(`SELECT DISTINCT i.*,b.owner,b.first,b.last,c.item AS collected_id FROM brand_items i JOIN fashion_brands b ON b.id=i.brand LEFT JOIN collected_brand_items c ON c.item=i.id AND c.player=? WHERE b.owner=? OR c.item IS NOT NULL`).all(player,player);
      for(const row of brands)items.push(brandWardrobeItem(row,player));
      return json(res,{items});
    }
    if(req.method==='GET'&&action==='wardrobe-item'){
      const id=field(url.searchParams.get('item'),60,true),item=findWardrobeItem(player,id),postId=url.searchParams.get('post');
      if(!item||(item.retired&&(postId!==null||!item.owned)))fail(404,'Item unavailable.');
      if(postId!==null){
        const post=postDetail(player,postId).posts[0];
        if(!item.brand||!post?.recipe?.tags?.some(tag=>tag.id===id&&tag.brand===item.brand.id)||
            Object.entries(item.design).some(([key,value])=>(post.recipe.look[key]??defaultLook[key])!==value))fail(404,'Item unavailable.');
      }
      return json(res,{item,petProfile:petProfile(player)});
    }
    if (req.method === 'GET' && action === 'pet') return json(res,petProfile(player));
    if (req.method === 'POST' && action === 'pet') {
      const data=await jsonBody(req);
      if(Object.keys(data).length!==2||!Object.hasOwn(data,'pet')||!Number.isInteger(data.revision)||data.revision<0||(data.pet!==null&&!validPet(data.pet)))fail(400,'Choose an approved pet.');
      const row=db.prepare('SELECT revision FROM player_pets WHERE player=?').get(player);
      if(data.revision!==(row?.revision??0))fail(409,'Your pet changed on another device. Refresh and try again.');
      const revision=data.revision+1;
      db.prepare('INSERT INTO player_pets(player,pet,revision) VALUES (?,?,?) ON CONFLICT(player) DO UPDATE SET pet=excluded.pet,revision=excluded.revision').run(player,JSON.stringify(data.pet),revision);
      return json(res,{pet:data.pet,revision});
    }
    if (req.method === 'GET' && action === 'outfits') {
      const outfits=db.prepare('SELECT id,name,look,preview,created,revision FROM outfit_library WHERE player=? ORDER BY created DESC,id').all(player)
        .map(row=>({...row,look:JSON.parse(row.look),preview:row.preview?JSON.parse(row.preview):null}));
      return json(res,{outfits});
    }
    if (req.method === 'POST' && action === 'outfits/wear') {
      const data=await jsonBody(req);
      const row=db.prepare('SELECT * FROM outfit_library WHERE player=? AND id=?').get(player,typeof data.id==='string'?data.id:'');
      if(!row)fail(404,'Outfit unavailable.');
      if(!Number.isInteger(data.revision)||data.revision!==row.revision)fail(409,'This outfit changed on another device. Refresh and try again.');
      const current={...defaultLook,...JSON.parse(db.prepare('SELECT look FROM profiles WHERE id=?').get(player).look)};
      if(!data.expectedLook||Object.keys(defaultLook).some(key=>data.expectedLook[key]!==current[key]))fail(409,'Your character changed on another device. Refresh and try again.');
      const saved={...defaultLook,...JSON.parse(row.look)}, next={...current};
      for(const key of fashionKeys)if(Object.hasOwn(defaultLook,key))next[key]=saved[key];
      verifyOwned(player,next);
      const tags=checkedOutfitTags(player,next,JSON.parse(row.preview??'{"tags":[]}').tags??[]);
      db.transaction(()=>{
        db.prepare('UPDATE profiles SET look=? WHERE id=?').run(JSON.stringify(next),player);
        db.prepare('DELETE FROM worn_brand_items WHERE player=?').run(player);
        for(const item of tags)db.prepare('INSERT INTO worn_brand_items(player,slot,item) VALUES (?,?,?)').run(player,item.slot,item.id);
      });
      return json(res,{ok:true});
    }
    if (req.method === 'POST' && action === 'outfits/apply') {
      const data=await jsonBody(req);
      const row=db.prepare('SELECT * FROM outfit_library WHERE player=? AND id=?').get(player,typeof data.id==='string'?data.id:'');
      if(!row)fail(404,'Outfit unavailable.');
      if(!Number.isInteger(data.revision)||data.revision!==row.revision)fail(409,'This outfit changed on another device. Refresh and try again.');
      const current={...defaultLook,...JSON.parse(db.prepare('SELECT look FROM profiles WHERE id=?').get(player).look)};
      if(!data.expectedLook||Object.keys(defaultLook).some(key=>data.expectedLook[key]!==current[key]))fail(409,'Your character changed on another device. Refresh and try again.');
      const look=JSON.parse(row.look),tags=JSON.parse(row.preview??'{"tags":[]}').tags??[];
      verifyOwned(player,look);
      const ownedTags=checkedOutfitTags(player,look,tags);
      db.transaction(()=>{
        db.prepare('UPDATE profiles SET look=? WHERE id=?').run(JSON.stringify(look),player);
        db.prepare('DELETE FROM worn_brand_items WHERE player=?').run(player);
        for(const item of ownedTags)db.prepare('INSERT INTO worn_brand_items(player,slot,item) VALUES (?,?,?)').run(player,item.slot,item.id);
      });
      return json(res,{ok:true});
    }
    if (req.method === 'POST' && action === 'outfits') {
      const data=await jsonBody(req);
      if(typeof data.id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(data.id)) fail(400,'Choose one of the available options.');
      if(!['My look','Everyday','Editorial','Party','Dreamy','Sporty'].includes(data.name)) fail(400,'Choose an approved name.');
      if(!data.look||typeof data.look!=='object'||Array.isArray(data.look)||Object.keys(data.look).some(k=>!Object.hasOwn(defaultLook,k))) fail(400,'Choose an approved look.');
      const look={...defaultLook,...data.look};
      for(const [key,options] of Object.entries(clothes)) if(!Number.isInteger(look[key])||!options[look[key]]) fail(400,'Choose an approved look.');
      for(const key of Object.keys(shapeControls)) if(!Number.isInteger(look[key])||look[key]<0||look[key]>20) fail(400,'Choose an approved look.');
      verifyOwned(player,look);
      const old=db.prepare('SELECT revision,preview FROM outfit_library WHERE player=? AND id=?').get(player,data.id);
      if(!Number.isInteger(data.revision)||data.revision!==(old?.revision??0)) fail(409,'This outfit changed on another device. Refresh and try again.');
      if(data.baseId!==undefined||data.baseRevision!==undefined){
        const base=db.prepare('SELECT revision FROM outfit_library WHERE player=? AND id=?').get(player,typeof data.baseId==='string'?data.baseId:'');
        if(!base||!Number.isInteger(data.baseRevision)||base.revision!==data.baseRevision)fail(409,'This outfit changed on another device. Refresh and try again.');
      }
      const serialized=JSON.stringify(look);
      if(data.import===true){
        const existing=db.prepare('SELECT id,revision FROM outfit_library WHERE player=? AND look=? LIMIT 1').get(player,serialized);
        if(existing)return json(res,{...existing,existing:true});
      }
      if(!old&&db.prepare('SELECT COUNT(*) AS n FROM outfit_library WHERE player=?').get(player).n>=60) fail(409,'Your outfit library is full.');
      // Preview is a game recipe, never an uploaded image. Brand tags come from the server.
      let preview=old ? old.preview : JSON.stringify({tags:wornItems(player,look).map(({id,slot})=>({id,slot}))});
      if(data.retainMatchingTags===true){
        const candidates=old ? JSON.parse(old.preview??'{"tags":[]}').tags??[] : [];
        const tags=[];
        for(const candidate of candidates){
          try{tags.push(...checkedOutfitTags(player,look,[candidate]));}catch(error){if(![400,403].includes(error.status))throw error;}
        }
        preview=JSON.stringify({tags:tags.map(({id,slot})=>({id,slot}))});
      }
      if(data.tags!==undefined){
        const tags=checkedOutfitTags(player,look,data.tags);
        preview=JSON.stringify({tags:tags.map(({id,slot})=>({id,slot}))});
      }
      if(data.source!==undefined){
        const source=db.prepare('SELECT look,preview,revision FROM outfit_library WHERE player=? AND id=?').get(player,typeof data.source==='string'?data.source:'');
        if(!source||source.revision!==data.sourceRevision||source.look!==serialized)fail(409,'This outfit changed on another device. Refresh and try again.');
        preview=source.preview;
      }
      const revision=data.revision+1;
      db.prepare('INSERT INTO outfit_library(player,id,name,look,preview,created,revision) VALUES (?,?,?,?,?,?,?) ON CONFLICT(player,id) DO UPDATE SET name=excluded.name,look=excluded.look,preview=excluded.preview,revision=excluded.revision').run(player,data.id,data.name,serialized,preview,Date.now(),revision);
      return json(res,{id:data.id,revision});
    }
    if (req.method === 'DELETE' && action.startsWith('outfits/')) {
      const id=action.slice(8),revision=Number(url.searchParams.get('revision'));
      const old=db.prepare('SELECT revision FROM outfit_library WHERE player=? AND id=?').get(player,id);
      if(!old)fail(404,'Outfit unavailable.');
      if(!Number.isInteger(revision)||revision!==old.revision)fail(409,'This outfit changed on another device. Refresh and try again.');
      db.prepare('DELETE FROM outfit_library WHERE player=? AND id=?').run(player,id);
      return json(res,{ok:true});
    }
    if (req.method === 'GET' && action === 'feed') return json(res,await homeFeed(player,url.searchParams.get('after')??url.searchParams.get('cursor')));
    if (req.method === 'GET' && action === 'posts') {
      const page = url.searchParams.get('page');
      if (!Object.hasOwn(postFilters,page)) fail(400,'Choose a post list.');
      const cursor = readPostCursor(url.searchParams.get('cursor'));
      return json(res,postPage(player,page,url.searchParams.get('profile'),cursor));
    }
    if (req.method === 'GET' && action === 'state') return json(res, await snapshot(player, url.searchParams.get('page'), url.searchParams.get('profile'), url.searchParams.get('venue')));
    if(req.method==='GET'&&action==='lookbooks')return json(res,{lookbooks:liveLookbooks(url.searchParams.get('brand')||null)});
    if(req.method==='GET'&&action==='brand-insights'){
      const brand=db.prepare('SELECT id FROM fashion_brands WHERE owner=?').get(player);
      if(!brand)fail(403,'Create your brand first.');
      return json(res,brandInsights(brand.id));
    }
    if(req.method==='GET'&&action==='brand-items'){
      const id=field(url.searchParams.get('brand'),60,true),brand=db.prepare('SELECT * FROM fashion_brands WHERE id=?').get(id);
      if(!brand)fail(404,'Brand unavailable.');
      const page=Number(url.searchParams.get('page')??1),limit=Number(url.searchParams.get('limit')??12),slot=url.searchParams.get('category')??'All',sort=url.searchParams.get('sort')??'newest',retired=url.searchParams.get('retired')==='true';
      if(!Number.isInteger(page)||page<1||page>100000||!Number.isInteger(limit)||limit<1||limit>50||!(slot==='All'||Object.hasOwn(designSlots,slot))||!['newest','oldest','category'].includes(sort))fail(400,'Invalid catalog options.');
      if(retired&&brand.owner!==player)fail(403,'Only the owner can manage retired items.');
      const where='brand=? AND retired=?'+(slot==='All'?'':' AND slot=?'),args=[id,retired?1:0,...(slot==='All'?[]:[slot])];
      const total=db.prepare('SELECT COUNT(*) AS n FROM brand_items WHERE '+where).get(...args).n;
      const order=sort==='oldest'?'created ASC,id ASC':sort==='category'?'slot ASC,created DESC,id DESC':'created DESC,id DESC';
      const items=db.prepare('SELECT * FROM brand_items WHERE '+where+' ORDER BY '+order+' LIMIT ? OFFSET ?').all(...args,limit,(page-1)*limit).map(row=>({...publicItem(row),collected:Boolean(db.prepare('SELECT 1 FROM collected_brand_items WHERE player=? AND item=?').get(player,row.id))}));
      return json(res,{items,total,page,pageSize:limit,totalPages:Math.ceil(total/limit)});
    }
    if(req.method==='GET'&&action==='own-post-pictures'){
      const offset=Number(url.searchParams.get('offset')??0);if(!Number.isInteger(offset)||offset<0||offset>100000)fail(400,'Invalid page.');
      const rows=db.prepare('SELECT p.id,p.caption,p.created,r.recipe FROM posts p JOIN post_recipes r ON r.post=p.id WHERE p.author=? ORDER BY p.created DESC,p.id DESC LIMIT 25 OFFSET ?').all(player,offset);
      return json(res,{posts:rows.slice(0,24).map(p=>({...p,recipe:JSON.parse(p.recipe)})),next:rows.length>24?offset+24:null});
    }
    if(req.method==='GET'&&action==='avatar'){
      const id=field(url.searchParams.get('post'),60,true),row=db.prepare('SELECT r.recipe,pp.photo_index FROM profile_pictures pp JOIN posts p ON p.id=pp.post AND p.author=pp.player JOIN post_recipes r ON r.post=p.id WHERE pp.post=?').get(id);
      if(!row)fail(404,'Profile picture unavailable.');
      const recipe=JSON.parse(row.recipe),photo=row.photo_index;
      if(photo===null)return json(res,{id,recipe});
      const selected=recipe.photos?.[photo];
      if(!selected)fail(404,'Profile picture unavailable.');
      return json(res,{id,photo,recipe:selected});
    }
    if (req.method === 'POST' && action === 'post') {
      const data = await jsonBody(req,110000);
      const thumbnail=thumbnailBytes(data.thumbnail);
      // A single browser capture gets a single receipt, even after retransmission.
      // Existing clients can omit requestId. It is a technical UUID, not user text.
      const requestId=data.requestId;
      if(requestId!==undefined){
        if(typeof requestId!=='string'||!(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i).test(requestId))fail(400,'Choose one of the available options.');
        const previous=db.prepare('SELECT post,score FROM post_requests WHERE player=? AND request_id=?').get(player,requestId);
        if(previous){
          if(!db.prepare('SELECT 1 FROM posts WHERE id=?').get(previous.post))fail(409,'This post is unavailable.');
          return json(res,{id:previous.post,...(previous.score===null?{}:{score:previous.score})},201);
        }
      }
      const choose = (list, value) => {
        if (!Number.isInteger(value) || value < 0 || value >= list.length) fail(400, 'Choose one of the available options.');
        return list[value];
      };
      const caption=choose(captionChoices,data.caption);
      if(data.photos!==undefined&&(!Array.isArray(data.photos)||data.photos.length<2||data.photos.length>4||data.kind!=='photo'))fail(400,'Choose two to four photos.');
      const canonicalPhoto=(data)=>{
      // Only a finite game recipe is accepted; no user-uploaded media, captions, location or free text.
      const look = Object.fromEntries(Object.entries(clothes).map(([key, options])=>{
        const value=advancedLookKeys.includes(key)&&data.look?.[key]===undefined?0:data.look?.[key];
        choose(options,value); return [key,value];
      }));
      for(const key of Object.keys(shapeControls)){
        const value=data.look?.[key]??shapeNeutral;
        if(!Number.isInteger(value)||value<0||value>20)fail(400,'Choose one of the available options.');
        look[key]=value;
      }
      verifyOwned(player,look);
      let outfitTags;
      let saved;
      if(data.outfitId!==undefined||data.outfitRevision!==undefined){
        if(typeof data.outfitId!=='string'||!Number.isInteger(data.outfitRevision)||data.outfitRevision<1)fail(400,'Choose a saved outfit.');
        const outfit=db.prepare('SELECT look,preview,revision FROM outfit_library WHERE player=? AND id=?').get(player,data.outfitId);
        if(!outfit)fail(404,'Outfit unavailable.');
        if(outfit.revision!==data.outfitRevision)fail(409,'This outfit changed on another device. Refresh and try again.');
        saved={...defaultLook,...JSON.parse(outfit.look)};
        // A saved outfit can outlive its brand tags. Resolve them only when
        // requested and keep the saved look usable if an item was uncollected.
        if(data.tagItems===true)outfitTags=checkedOutfitTags(player,saved,JSON.parse(outfit.preview??'{"tags":[]}').tags??[],{skipStale:true});
      }else saved = {...defaultLook,...JSON.parse(db.prepare('SELECT look FROM profiles WHERE id=?').get(player).look)};
      if (Object.keys(defaultLook).some(key=>saved[key]!==look[key])) fail(409,'Your look changed; take another picture.');
      const shot = Object.fromEntries(Object.entries(shots).map(([key,options])=>{
        choose(options,data.shot?.[key]);return [key,data.shot[key]];
      }));
      if(shot.pose===3){
        if(!data.shot?.manual||typeof data.shot.manual!=='object')fail(400,'Choose one of the available options.');
        shot.manual=Object.fromEntries(Object.entries(poseControls).map(([key,p])=>{
          const value=data.shot.manual[key]??(legacyPoseKeys.includes(key)?undefined:0);if(!Number.isInteger(value)||value<p.min||value>p.max)fail(400,'Choose one of the available options.');return [key,value];
        }));
      }
      if(data.shot?.turn!==undefined){
        if(!Number.isInteger(data.shot.turn)||data.shot.turn< -180||data.shot.turn>180)fail(400,'Choose one of the available options.');
        shot.turn=data.shot.turn;
      }
      if(data.shot?.expression!==undefined){
        if(!data.shot.expression||typeof data.shot.expression!=='object'||Array.isArray(data.shot.expression)||Object.keys(data.shot.expression).some(key=>!Object.hasOwn(expressionControls,key)))fail(400,'Choose one of the available options.');
        shot.expression=Object.fromEntries(Object.keys(expressionControls).map(key=>{
          const value=data.shot.expression[key];if(!Number.isInteger(value)||value<0||value>20)fail(400,'Choose one of the available options.');return [key,value];
        }));
      }
      if(data.kind==='clip'&&data.shot?.motion!==undefined){
        choose(motions,data.shot.motion);shot.motion=data.shot.motion;
        if(shot.motion===5){
          if(data.shot.easing!==undefined){if(!['smooth','linear'].includes(data.shot.easing))fail(400,'Choose one of the available options.');shot.easing=data.shot.easing;}
          if(data.shot.loop!==undefined){if(typeof data.shot.loop!=='boolean')fail(400,'Choose one of the available options.');shot.loop=data.shot.loop;}
          const frames=data.shot.sequence;
          if(!Array.isArray(frames)||frames.length<2||frames.length>3)fail(400,'Capture at least two poses.');
          shot.sequence=frames.map(frame=>{
            if(!frame||typeof frame!=='object'||Array.isArray(frame)||Object.keys(frame).some(key=>!Object.hasOwn(poseControls,key)))fail(400,'Choose one of the available options.');
            return Object.fromEntries(Object.entries(poseControls).map(([key,p])=>{
              const value=frame[key];if(!Number.isInteger(value)||value<p.min||value>p.max)fail(400,'Choose one of the available options.');return [key,value];
            }));
          });
        }
      }
      const style = {filter:choose(photoFilters,data.filter),effect:choose(photoEffects,data.effect),light:choose(lightPresets,data.light)};
      if (data.kind!=='photo' && data.kind!=='clip') fail(400,'Choose a photo or clip.');
      if(data.grade!==undefined){if(data.kind!=='photo'||!validGrade(data.grade))fail(400,'Choose valid photo adjustments.');style.grade={...data.grade};}
      if(data.finish!==undefined){
        if(data.kind!=='photo')fail(400,'Choose a photo for this finish.');
        style.finish=choose(photoFinishes,data.finish);
      }
      const creatorVenue=typeof data.venue==='string'?creatorAssetById.get(data.venue):undefined;
      const venue=creatorVenue||data.venue===undefined||data.venue===null?null:db.prepare('SELECT * FROM photo_venues WHERE id=?').get(typeof data.venue==='string'&&data.venue.length<=60?data.venue:'');
      if(data.venue!==undefined&&data.venue!==null&&!venue&&!creatorVenue)fail(404,'Venue unavailable.');
      if(creatorVenue){
        const expected=data.venueAsset;
        if(!expected||expected.id!==creatorVenue.id||expected.schema!==VENUE_SCHEMA||expected.revision!==creatorVenue.revision)fail(409,'The venue changed; take another picture.');
        style.venueAsset={schema:VENUE_SCHEMA,id:creatorVenue.id,revision:creatorVenue.revision};
      }
      // Freeze the chosen venue and actual equipped item tags. Never trust client tags or artwork.
      if(venue){
        const snapshot=publicVenue(venue,player);
        if(data.venueDesign!==undefined){
          const design=normalizeVenue(data.venueDesign);
          if(!design||JSON.stringify(design)!==JSON.stringify(snapshot.design))fail(409,'The venue changed; take another picture.');
        }
        style.venue=snapshot.design;
      }
      const tags=data.tagItems===true?(outfitTags??wornItems(player,look)).map(({id,brand,name,brandName})=>({id,brand,name,brandName})):[];
      if(data.petCapture!==undefined&&data.petRevision===undefined)fail(400,'Include a pet to place it in a capture.');
      if(data.petRevision!==undefined){
        const capture=data.petCapture===undefined?defaultPetCapture:data.petCapture;
        if(!validPetCapture(capture,shot,data.kind))fail(400,'Choose a pet placement that fits this pose.');
        if(!Number.isInteger(data.petRevision)||data.petRevision<1)fail(400,'Choose an approved pet.');
        const savedPet=db.prepare('SELECT pet,revision FROM player_pets WHERE player=?').get(player);
        if(!savedPet||savedPet.revision!==data.petRevision)fail(409,'Your pet changed; take another picture.');
        const pet=JSON.parse(savedPet.pet);if(!validPet(pet))fail(400,'Choose an approved pet.');
        style.pet=pet;
        style.petCapture={position:capture.position,pose:capture.pose};
      }
      const recipe={look,shot,style,kind:data.kind,...(creatorVenue?{venue:{id:creatorVenue.id,name:sceneName(creatorVenue)}}:venue?{venue:{id:venue.id,name:venueName(venue.first,venue.last)}}:{}),...(tags.length?{tags}:{})};
      return {recipe,look,shot,style,venue,creatorVenue};
      };
      let canonical=canonicalPhoto(data);
      let recipe=canonical.recipe;
      if(data.photos!==undefined){
        const photos=data.photos.map(photo=>{
          if(!photo||typeof photo!=='object'||Array.isArray(photo)||Object.keys(photo).some(key=>!['look','shot','outfitId','outfitRevision','petRevision','petCapture','venue','venueAsset','venueDesign','filter','effect','light','grade','finish'].includes(key)))fail(400,'Choose valid photos.');
          if(photo.outfitId!==data.outfitId||photo.outfitRevision!==data.outfitRevision)fail(400,'Choose one outfit for the editorial.');
          return canonicalPhoto({...photo,kind:'photo',tagItems:data.tagItems});
        });
        canonical=photos[0];
        recipe={...canonical.recipe,photos:photos.map(photo=>photo.recipe)};
      }
      const {look,shot,style,venue,creatorVenue}=canonical;
      const id=randomUUID();
      const brief=currentBrief(now());
      let score;
      if (data.brief!==undefined) {
        if(data.brief!==brief.id)fail(409,'The brief has closed. Open today’s brief and try again.');
        score=scoreBrief(brief,look,shot,Boolean(venue||creatorVenue),style);
        if(score===0)fail(400,'Match at least one goal to enter the brief.');
      }
      db.transaction(()=>{
        if(score!==undefined&&db.prepare('SELECT 1 FROM brief_rewards WHERE day=? AND player=?').get(brief.id,player))fail(409,'You’ve already entered today’s brief.');
        db.prepare('INSERT INTO posts(id,author,caption,location,type,created) VALUES (?,?,?,?,?,?)').run(id,player,caption,creatorVenue?sceneName(creatorVenue):venue?venueName(venue.first,venue.last):clothes.scene[look.scene][0],data.kind==='clip'?'video/game-recipe':'image/game-recipe',Date.now());
        db.prepare('INSERT INTO post_recipes(post,recipe) VALUES (?,?)').run(id,JSON.stringify(recipe));
        if(communityEnabled&&thumbnail)db.prepare('UPDATE posts SET thumbnail=? WHERE id=?').run(thumbnail,id);
        if(score!==undefined){
          const submitted=Date.now();
          db.prepare('INSERT INTO brief_entries VALUES (?,?,?,?,?)').run(brief.id,player,id,score,submitted);
          db.prepare('INSERT INTO brief_rewards VALUES (?,?,?,?,?)').run(brief.id,player,id,score,submitted);
        }
        if(requestId!==undefined)db.prepare('INSERT INTO post_requests VALUES (?,?,?,?)').run(player,requestId,id,score??null);
        if(communityEnabled){
          const author=db.prepare('SELECT id,name,handle,npc FROM profiles WHERE id=?').get(player);
          queueCommunityPost(db,id,{
            sourceId:id,topic:'fashion',text:caption||(data.kind==='clip'?'A new fashion clip':'A new fashion photo'),
            author:publicIdentity(author).name,previewPath:thumbnail?'/api/preview/'+id:'/icon.svg',
          },now());
        }
      });
      return json(res,{id,score},201);
    }
    if (req.method !== 'POST') fail(404, 'Unknown action.');
    const data = await jsonBody(req);
    switch (action) {
      case 'profile': {
        if (!Number.isInteger(data.first)||!firstNames[data.first]||!Number.isInteger(data.last)||!lastNames[data.last]||!Number.isInteger(data.bio)||!bioChoices[data.bio]) fail(400,'Choose a name and bio from the supplied lists.');
        const name=nameFor(data.first,data.last);
        db.prepare('UPDATE profiles SET handle=?,name=?,bio=? WHERE id=?').run(handleFor(name,player),name,bioChoices[data.bio],player);
        break;
      }
      case 'profile-picture':{
        if(data.post===null){db.prepare('DELETE FROM profile_pictures WHERE player=?').run(player);break;}
        const id=field(data.post,60,true),post=db.prepare('SELECT p.author,r.recipe FROM posts p JOIN post_recipes r ON r.post=p.id WHERE p.id=?').get(id);
        if(!post)fail(404,'This post is unavailable.');
        if(post.author!==player)fail(403,'Choose one of your own posts.');
        const photo=data.photo;
        if(photo!==undefined&&(!Number.isInteger(photo)||photo<0||photo>3||!JSON.parse(post.recipe).photos?.[photo]))fail(400,'Choose a photo from this post.');
        db.prepare('INSERT INTO profile_pictures(player,post,photo_index) VALUES (?,?,?) ON CONFLICT(player) DO UPDATE SET post=excluded.post,photo_index=excluded.photo_index').run(player,id,photo??null);break;
      }
      case 'look': {
        const savedRaw=db.prepare('SELECT look FROM profiles WHERE id=?').get(player).look;
        const saved={...defaultLook,...JSON.parse(savedRaw)};
        let revision;
        if(data.expected_character_revision!==undefined){
          const link=db.prepare('SELECT revision,snapshot FROM character_links WHERE player=?').get(player);
          const current=link?link.revision+(link.snapshot===savedRaw?0:1):null;
          if(!Number.isInteger(data.expected_character_revision)||current!==data.expected_character_revision)fail(409,'Your character changed in ChatGPT. Check the latest look.');
          revision=current+1;
        }
        const look = Object.fromEntries(Object.entries(clothes).map(([key, options]) => {
          const index = advancedLookKeys.includes(key)&&data[key]===undefined?saved[key]:data[key];
          if (!Number.isInteger(index) || !options[index]) fail(400, 'Choose an item from the wardrobe.');
          return [key, index];
        }));
        for(const key of Object.keys(shapeControls)){
          const value=data[key]??saved[key]??shapeNeutral;
          if(!Number.isInteger(value)||value<0||value>20)fail(400,'Choose one of the available options.');
          look[key]=value;
        }
        verifyOwned(player,look);
        db.transaction(()=>{
          const serialized=JSON.stringify(look);db.prepare('UPDATE profiles SET look = ? WHERE id = ?').run(serialized, player);
          if(revision!==undefined)db.prepare('UPDATE character_links SET revision=?,snapshot=? WHERE player=?').run(revision,serialized,player);
          // A changed garment cannot retain a misleading brand tag.
          for(const row of db.prepare('SELECT w.slot,i.design FROM worn_brand_items w JOIN brand_items i ON w.item=i.id WHERE w.player=?').all(player)){
            if(Object.entries(normalizeDesign(row.slot,JSON.parse(row.design))??JSON.parse(row.design)).some(([key,value])=>look[key]!==value))db.prepare('DELETE FROM worn_brand_items WHERE player=? AND slot=?').run(player,row.slot);
          }
        });
        if(revision!==undefined)return json(res,{ok:true,revision});
        break;
      }
      case 'save-lookbook': {
        if(Object.keys(data).some(key=>!['id','season','theme','ending','items','cover'].includes(key)))fail(400,'Choose one of the available options.');
        const brand=db.prepare('SELECT id FROM fashion_brands WHERE owner=?').get(player);
        if(!brand)fail(403,'Create your brand first.');
        if(!validIndex(lookbookSeasons,data.season)||!validIndex(lookbookThemes,data.theme)||!validIndex(lookbookEndings,data.ending)||!Array.isArray(data.items)||data.items.length<2||data.items.length>8||new Set(data.items).size!==data.items.length||data.items.some(id=>typeof id!=='string'||id.length>60)||!Array.isArray(data.cover)||!data.cover.length||data.cover.length>7||new Set(data.cover).size!==data.cover.length||data.cover.some(id=>!data.items.includes(id)))fail(400,'Choose one of the available options.');
        const items=data.items.map(id=>db.prepare('SELECT * FROM brand_items WHERE id=? AND brand=? AND retired=0').get(id,brand.id));
        if(items.some(i=>!i))fail(400,'Choose active items from your brand.');
        const coverItems=data.cover.map(id=>items.find(i=>i.id===id));
        if(new Set(coverItems.map(i=>i.slot)).size!==coverItems.length)fail(400,'Choose one cover item per slot.');
        const id=data.id===undefined?randomUUID():field(data.id,60,true);
        db.transaction(()=>{
          if(data.id!==undefined){if(!db.prepare('SELECT id FROM brand_lookbooks WHERE id=? AND brand=?').get(id,brand.id))fail(404,'Drop unavailable.');}
          else if(db.prepare('SELECT COUNT(*) AS n FROM brand_lookbooks WHERE brand=?').get(brand.id).n>=lookbookLimit)fail(400,'Your drops are full.');
          const time=Date.now(),cover=JSON.stringify(data.cover);
          if(data.id===undefined)db.prepare('INSERT INTO brand_lookbooks(id,brand,season,theme,ending,cover,created,updated) VALUES (?,?,?,?,?,?,?,?)').run(id,brand.id,data.season,data.theme,data.ending,cover,time,time);
          else db.prepare('UPDATE brand_lookbooks SET season=?,theme=?,ending=?,cover=?,updated=? WHERE id=?').run(data.season,data.theme,data.ending,cover,time,id);
          db.prepare('DELETE FROM brand_lookbook_items WHERE lookbook=?').run(id);
          data.items.forEach((item,position)=>db.prepare('INSERT INTO brand_lookbook_items VALUES (?,?,?)').run(id,item,position));
        });return json(res,{id});
      }
      case 'retire-lookbook': {
        const id=field(data.id,60,true);if(typeof data.retired!=='boolean')fail(400,'Choose a valid status.');
        const row=db.prepare('SELECT l.id FROM brand_lookbooks l JOIN fashion_brands b ON b.id=l.brand WHERE l.id=? AND b.owner=?').get(id,player);
        if(!row)fail(404,'Drop unavailable.');
        if(!data.retired&&lookbookItems(id).some(item=>item.retired))fail(409,'Choose active items before restoring this drop.');
        db.prepare('UPDATE brand_lookbooks SET retired=?,updated=? WHERE id=?').run(data.retired?1:0,Date.now(),id);return json(res,{retired:data.retired});
      }
      case 'try-lookbook': {
        const id=field(data.id,60,true),book=liveLookbooks(null).find(book=>book.id===id)??(()=>{const row=db.prepare(lookbookQuery+' WHERE l.id=? AND l.retired=0').get(id);if(!row)return null;const b=publicLookbook(row);return b.items.length>=2&&b.items.every(i=>!i.retired)?b:null;})();
        if(!book)fail(404,'Drop unavailable.');
        db.transaction(()=>{db.prepare('UPDATE brand_lookbooks SET tryons=tryons+1 WHERE id=?').run(id);for(const item of book.cover)db.prepare('INSERT INTO brand_item_tryons VALUES (?,1) ON CONFLICT(item) DO UPDATE SET count=count+1').run(item);});
        return json(res,{lookbook:book});
      }
      case 'collect-lookbook': {
        const id=field(data.id,60,true),row=db.prepare(lookbookQuery+' WHERE l.id=? AND l.retired=0').get(id);
        if(!row)fail(404,'Drop unavailable.');
        const book=publicLookbook(row);if(book.items.length<2||book.items.some(item=>item.retired))fail(404,'Drop unavailable.');
        db.transaction(()=>{
          const missing=book.items.filter(item=>!db.prepare('SELECT 1 FROM collected_brand_items WHERE player=? AND item=?').get(player,item.id));
          if(db.prepare('SELECT COUNT(*) AS n FROM collected_brand_items WHERE player=?').get(player).n+missing.length>savedCollectionLimit)fail(400,'Your saved collection is full.');
          for(const item of missing)db.prepare('INSERT INTO collected_brand_items VALUES (?,?,?)').run(player,item.id,Date.now());
          if(missing.length)db.prepare('UPDATE brand_lookbooks SET saves=saves+1 WHERE id=?').run(id);
        });return json(res,{ok:true});
      }
      case 'try-brand-item': {
        const id=field(data.item,60,true);if(!db.prepare('SELECT id FROM brand_items WHERE id=? AND retired=0').get(id))fail(404,'Item unavailable.');
        db.prepare('INSERT INTO brand_item_tryons VALUES (?,1) ON CONFLICT(item) DO UPDATE SET count=count+1').run(id);return json(res,{ok:true});
      }
      case 'save-brand': {
        const {first,last,style}=data;
        if(!validIndex(brandWords,first)||!validIndex(brandEndings,last)||!validIndex(brandStyles,style))fail(400,'Choose one of the available options.');
        const old=db.prepare('SELECT id FROM fashion_brands WHERE owner=?').get(player),id=old?.id??randomUUID();
        if(old)db.prepare('UPDATE fashion_brands SET first=?,last=?,style=? WHERE owner=?').run(first,last,style,player);
        else db.prepare('INSERT INTO fashion_brands VALUES (?,?,?,?,?,?)').run(id,player,first,last,style,Date.now());
        return json(res,{id});
      }
      case 'design-item': {
        const brand=db.prepare('SELECT * FROM fashion_brands WHERE owner=?').get(player);
        if(!brand)fail(403,'Create your brand first.');
        const design=normalizeDesign(data.slot,data.design);if(!design)fail(400,'Choose one of the available options.');
        const id=randomUUID();
        db.transaction(()=>{
          const count=db.prepare('SELECT COUNT(*) AS n FROM brand_items WHERE brand=? AND retired=0').get(brand.id).n;
          if(count>=collectionLimit)fail(400,'Your collection is full.');
          db.prepare('INSERT INTO brand_items(id,brand,slot,design,created) VALUES (?,?,?,?,?)').run(id,brand.id,data.slot,JSON.stringify(design),Date.now());
        });
        return json(res,{id});
      }
      case 'retire-brand-item': {
        const id=field(data.item,60,true);if(typeof data.retired!=='boolean')fail(400,'Choose a valid status.');
        db.transaction(()=>{
          const row=db.prepare('SELECT i.* FROM brand_items i JOIN fashion_brands b ON b.id=i.brand WHERE i.id=? AND b.owner=?').get(id,player);
          if(!row)fail(404,'Item unavailable.');
          if(!data.retired&&row.retired&&db.prepare('SELECT COUNT(*) AS n FROM brand_items WHERE brand=? AND retired=0').get(row.brand).n>=collectionLimit)fail(409,'Your collection is full.');
          db.prepare('UPDATE brand_items SET retired=? WHERE id=?').run(data.retired?1:0,id);
        });return json(res,{retired:data.retired});
      }
      case 'collect-brand-item': {
        const id=field(data.item,60,true),row=db.prepare('SELECT * FROM brand_items WHERE id=?').get(id);
        if(!row)fail(404,'Item unavailable.');
        if(typeof data.collect!=='boolean')fail(400,'Choose collect or remove.');
        db.transaction(()=>{
          if(data.collect){
            const existing=db.prepare('SELECT item FROM collected_brand_items WHERE player=? AND item=?').get(player,id);
            if(existing)return;
            if(row.retired)fail(404,'Item unavailable.');
            const count=db.prepare('SELECT COUNT(*) AS n FROM collected_brand_items WHERE player=?').get(player).n;
            if(count>=savedCollectionLimit)fail(400,'Your saved collection is full.');
            db.prepare('INSERT INTO collected_brand_items VALUES (?,?,?)').run(player,id,Date.now());
          }else db.prepare('DELETE FROM collected_brand_items WHERE player=? AND item=?').run(player,id);
        });
        return json(res,{collected:data.collect});
      }
      case 'wear-item': case 'wear-brand-item': {
        const id=field(data.item,60,true);
        if(Object.keys(data).some(key=>!['item','expectedLook','expectedWorn'].includes(key)))fail(400,'Choose an item from the wardrobe.');
        let look;
        db.transaction(()=>{
          const item=findWardrobeItem(player,id);
          if(!item||(action==='wear-brand-item'&&!item.brand)||(item.retired&&!item.owned))fail(404,'Item unavailable.');
          if(!item.owned)fail(403,'This item is not in your wardrobe.');
          const current={...defaultLook,...JSON.parse(db.prepare('SELECT look FROM profiles WHERE id=?').get(player).look)};
          if(!data.expectedLook||Object.keys(defaultLook).some(key=>data.expectedLook[key]!==current[key]))fail(409,'Your look changed. Refresh and try again.');
          const equipped=wornItems(player,current).map(entry=>entry.id);
          if(!Array.isArray(data.expectedWorn)||data.expectedWorn.length!==equipped.length||equipped.some(id=>!data.expectedWorn.includes(id)))fail(409,'Your look changed. Refresh and try again.');
          const next={...current,...item.design};verifyOwned(player,next);
          db.prepare('UPDATE profiles SET look=? WHERE id=?').run(JSON.stringify(next),player);
          if(item.brand)db.prepare('INSERT INTO worn_brand_items VALUES (?,?,?) ON CONFLICT(player,slot) DO UPDATE SET item=excluded.item').run(player,item.slot,item.id);
          else db.prepare('DELETE FROM worn_brand_items WHERE player=? AND slot=?').run(player,item.slot);
          // Shared options (for example trim) can affect a different previously tagged garment.
          for(const worn of db.prepare('SELECT w.slot,i.design FROM worn_brand_items w JOIN brand_items i ON w.item=i.id WHERE w.player=?').all(player)){
            if(Object.entries(normalizeDesign(worn.slot,JSON.parse(worn.design))??JSON.parse(worn.design)).some(([key,value])=>next[key]!==value))db.prepare('DELETE FROM worn_brand_items WHERE player=? AND slot=?').run(player,worn.slot);
          }
          look=next;
        });
        return json(res,{ok:true,look,worn:wornItems(player,look)});
      }
      case 'save-venue': {
        if(!allowLegacyVenueAuthoring)fail(403,'Venues are published by the game creator.');
        const {first,last}=data,design=normalizeVenue(data.design);
        if(!validIndex(venueWords,first)||!validIndex(venueEndings,last)||!design)fail(400,'Choose one of the available options.');
        const old=db.prepare('SELECT id FROM photo_venues WHERE owner=?').get(player),id=old?.id??randomUUID();
        if(old)db.prepare('UPDATE photo_venues SET first=?,last=?,design=? WHERE owner=?').run(first,last,JSON.stringify(design),player);
        else db.prepare('INSERT INTO photo_venues VALUES (?,?,?,?,?,?)').run(id,player,first,last,JSON.stringify(design),Date.now());
        return json(res,{id});
      }
      case 'buy': {
        const key=data.key,index=data.index,price=shopPrice(key,index);
        if(!price||!Number.isInteger(index))fail(400,'Choose one of the available options.');
        db.transaction(()=>{
          const current=wallet(player);
          if(current.owned.includes(itemKey(key,index)))return;
          if(current.coins<price)fail(400,'Not enough coins. Daily briefs earn more.');
          db.prepare('INSERT INTO wardrobe_purchases VALUES (?,?,?,?)').run(player,key,index,price);
        });
        return json(res,wallet(player));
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
        const post = db.prepare('SELECT author FROM posts WHERE id=? AND (artwork IS NOT NULL OR EXISTS(SELECT 1 FROM post_recipes WHERE post=posts.id))').get(id);
        if (!post) fail(404, 'This post is unavailable.');
        if (action === 'comment') {
          if (!Number.isInteger(data.choice) || !commentChoices[data.choice]) fail(400,'Choose a friendly comment from the list.');
          if (!db.prepare('SELECT 1 FROM comments WHERE author=? AND post=? AND text=?').get(player,id,commentChoices[data.choice])) {
            db.prepare('INSERT INTO comments VALUES (?,?,?,?,?)').run(randomUUID(), player, id, commentChoices[data.choice], Date.now());
          }
          return json(res,{ok:true,comments:postComments(id)});
        } else if (action === 'delete') {
          if (post.author !== player) fail(403, 'Only the author can delete this post.');
          db.transaction(() => {
            db.prepare("DELETE FROM activity_times WHERE kind = 'like' AND item = ?").run(id);
            db.prepare('DELETE FROM profile_pictures WHERE post=?').run(id);
            db.prepare('DELETE FROM posts WHERE id = ?').run(id);
            queueCommunityRemoval(db,id,now());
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

  function media() { fail(404, 'Game photos are rendered from approved in-game choices.'); }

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
