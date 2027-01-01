import {Buffer} from 'node:buffer';
import {clothes} from './public/studio.js';
import {brandWords,brandEndings,brandStyles,designCategoryLabels,designColors,designSlots,venueWords,venueEndings,venueOptions} from './public/creations.js';
import {firstNames,lastNames} from './public/safe-content.js';
import {styles as venueStyles} from './public/venue-assets.js';

const categories = ['items', 'creators', 'brands', 'venues'];
const filters = {
  items: Object.keys(designSlots), creators: [], brands: brandStyles, venues: [...venueStyles, 'Community'],
};
const sqlText = text => `'${text.replaceAll("'", "''")}'`;
const choices = (list, index) => `CASE ${index} ${list.map((label,i)=>`WHEN ${i} THEN ${sqlText(Array.isArray(label)?label[0]:label)}`).join(' ')} ELSE '' END`;
const space = fields => fields.map(field=>`(${field})`).join(" || ' ' || ");
const ascii = expression => `replace(lower(${expression}), 'é', 'e')`;
const fold = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
const brandTitle = space([choices(brandWords,'b.first'), choices(brandEndings,'b.last')]);
const venueTitle = space([choices(venueWords,'v.first'), choices(venueEndings,'v.last')]);
const itemChoice = key => choices(clothes[key], `json_extract(i.design, '$.${key}')`);
const forSlot = field => `CASE i.slot ${Object.keys(designSlots).map(slot=>`WHEN ${sqlText(slot)} THEN (${field(slot)})`).join(' ')} ELSE '' END`;
const itemTitle = forSlot(slot=>`trim(replace(${space([itemChoice(designColors[slot]),itemChoice(slot)])}, 'Original ', ''))`);
const itemDetails = forSlot(slot=>space([sqlText(designCategoryLabels[slot]), ...designSlots[slot].filter(key=>clothes[key]&&key!==slot&&key!==designColors[slot]).map(key=>itemChoice(key))]));
const creatorName = `CASE WHEN p.npc=1 OR (substr(p.name,1,instr(p.name,' ')-1) IN (${firstNames.map(sqlText)})
  AND substr(p.name,instr(p.name,' ')+1) IN (${lastNames.map(sqlText)})) THEN p.name ELSE '' END`;
const creatorHandle = `CASE WHEN p.npc=1 THEN p.handle ELSE ${ascii(`replace((${creatorName}),' ','_')`)} || '_' || substr(replace(p.id,'-',''),1,8) END`;

function invalid(message) {
  throw Object.assign(new Error(message), {status:400});
}

function readOptions(params) {
  const category=params.get('category')??'items', sort=params.get('sort')??'recent', filter=params.get('filter')??'';
  const q=params.get('q')??'', brand=params.get('brand')??'', limit=Number(params.get('limit')??12);
  if(!categories.includes(category)||!['recent','name'].includes(sort)||(filter&&!filters[category].includes(filter))||
    !Number.isInteger(limit)||limit<1||limit>24||q.length>80||brand.length>80||category!=='items'&&brand||
    /[\p{Cc}]/u.test(q+brand)) invalid('Invalid Discover filters.');
  return {category,sort,filter,q:fold(q.trim()).replace(/(^|\s)@(?=[a-z0-9])/g,'$1'),brand:fold(brand.trim()),limit};
}

function readCursor(value, scope, sort) {
  if(!value||value.length>960||!/^[a-zA-Z0-9_-]+$/.test(value)) invalid('Invalid Discover cursor.');
  let cursor;
  try { cursor=JSON.parse(Buffer.from(value,'base64url').toString('utf8')); }
  catch { invalid('Invalid Discover cursor.'); }
  if(!Array.isArray(cursor)||cursor.length!==3||cursor[0]!==scope||typeof cursor[2]!=='string'||cursor[2].length>80||
    !(sort==='recent'?Number.isSafeInteger(cursor[1]):typeof cursor[1]==='string'&&cursor[1].length<=120)) invalid('Invalid Discover cursor.');
  return cursor.slice(1);
}

export function createDiscover(db,{publicBrand,publicItem,publicVenue,publicIdentity,venues}) {
  const itemFields = `i.*, ${brandTitle} AS brand_name,
    EXISTS(SELECT 1 FROM collected_brand_items c WHERE c.item=i.id AND c.player=?) AS collected`;
  const itemResult = row => ({...publicItem(row),brandName:row.brand_name,collected:Boolean(row.collected)});
  const findItem = db.prepare(`SELECT ${itemFields} FROM brand_items i JOIN fashion_brands b ON b.id=i.brand WHERE i.id=? AND i.retired=0`);
  const venuesById = new Map(venues.map(venue=>[venue.id,venue]));
  const authored = venues.length ? `UNION ALL SELECT column1,0,NULL,NULL,NULL,NULL,column2,column3,column4 FROM (VALUES ${venues.map(()=>'(?,?,?,?)').join(',')})` : '';
  const venueArgs = venues.flatMap(venue=>[venue.id,fold(venue.name),venue.theme,fold(`${venue.name} ${venue.category} ${venue.theme}`)]);

  function querySource(category,player) {
    if(category==='items') return {args:[player],sql:`SELECT ${itemFields}, ${ascii(itemTitle)} AS name_key, i.slot AS filter_key,
      ${ascii(brandTitle)} AS brand_key, ${ascii(space([itemTitle,itemDetails,brandTitle]))} AS search_text
      FROM brand_items i JOIN fashion_brands b ON b.id=i.brand WHERE i.retired=0`};
    if(category==='brands') return {args:[],sql:`SELECT b.*, ${ascii(brandTitle)} AS name_key, ${choices(brandStyles,'b.style')} AS filter_key,
      ${ascii(space([brandTitle,choices(brandStyles,'b.style'),creatorName,creatorHandle]))} AS search_text
      FROM fashion_brands b JOIN profiles p ON p.id=b.owner`};
    if(category==='creators') return {args:[player,player],sql:`SELECT p.id,p.name,p.handle,p.npc,p.rowid AS created,
      ${ascii(creatorName)} AS name_key, ${ascii(space([creatorName,creatorHandle]))} AS search_text,
      (SELECT post FROM profile_pictures WHERE player=p.id) AS profile_picture FROM profiles p WHERE (? IS NULL OR p.id<>?)`};
    const venueDetails=Object.entries(venueOptions).map(([key,options])=>choices(options,`json_extract(v.design, '$.${key}')`));
    return {args:venueArgs,sql:`SELECT v.id,v.created,v.owner,v.first,v.last,v.design, ${ascii(venueTitle)} AS name_key,
      'Community' AS filter_key, ${ascii(space([venueTitle,...venueDetails]))} AS search_text FROM photo_venues v ${authored}`};
  }

  function record(category,row,player) {
    if(category==='items') return itemResult(row);
    if(category==='venues') return venuesById.get(row.id)??publicVenue(row,player);
    if(category==='creators') return {id:row.id,...publicIdentity(row),profile_picture:row.profile_picture};
    const item=db.prepare('SELECT * FROM brand_items WHERE brand=? AND retired=0 ORDER BY created DESC,id DESC LIMIT 1').get(row.id);
    const count=db.prepare('SELECT COUNT(*) AS total FROM brand_items WHERE brand=? AND retired=0').get(row.id).total;
    return {...publicBrand(row,player),item:item?publicItem(item):null,count};
  }

  return {
    item(player,id) {const row=findItem.get(player,id??'');return row?itemResult(row):null;},
    search(player,params) {
      const {category,sort,filter,q,brand,limit}=readOptions(params);
      const scope=JSON.stringify([category,sort,filter,q,brand]);
      const cursor=params.has('cursor')?readCursor(params.get('cursor'),scope,sort):null;
      const terms=q.split(/\s+/).filter(Boolean);
      const {sql,args}=querySource(category,player);
      const order=sort==='recent'?{key:'created',direction:'DESC',comparison:'<'}:{key:'name_key',direction:'ASC',comparison:'>'};
      const conditions=[...terms.map(()=> 'instr(search_text,?)>0'), ...(filter?['filter_key=?']:[]),
        ...(brand?['instr(brand_key,?)>0']:[]), ...(cursor?[`(${order.key},id) ${order.comparison} (?,?)`]:[])];
      const rows=db.prepare(`SELECT * FROM (${sql}) AS catalogue ${conditions.length?'WHERE '+conditions.join(' AND '):''}
        ORDER BY ${order.key} ${order.direction},id ${order.direction} LIMIT ?`).all(...args,...terms,...(filter?[filter]:[]),...(brand?[brand]:[]),...(cursor??[]),limit+1);
      if(rows.length<=limit) return {records:rows.map(row=>record(category,row,player)),nextCursor:null};
      rows.pop();
      const last=rows.at(-1);
      return {records:rows.map(row=>record(category,row,player)),nextCursor:Buffer.from(JSON.stringify([scope,last[order.key],last.id])).toString('base64url')};
    },
  };
}
