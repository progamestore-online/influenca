import assert from 'node:assert/strict';
import {once} from 'node:events';
import {test} from 'node:test';
import {createGame} from '../server.mjs';
import {defaultLook} from '../public/studio.js';
import {defaultVenue,designSlots} from '../public/creations.js';

test('Discover searches public catalogue records and pages active items using stable cursors',async()=>{
 const server=createGame(':memory:',{allowLegacyVenueAuthoring:true}).listen(0,'127.0.0.1');
 await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 const guest=async()=>{const response=await fetch(base+'/api/state');return response.headers.get('set-cookie').split(';')[0];};
 const call=async(cookie,path,data,status=200)=>{
  const response=await fetch(base+'/api/'+path,{method:data?'POST':'GET',headers:{Cookie:cookie,...(data?{Origin:base,'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined});
  assert.equal(response.status,status,path);
  return response.json();
 };
 try{
  const anonymous=await fetch(base+'/api/discover?category=creators');
  assert.equal(anonymous.status,200);
  assert.equal(anonymous.headers.get('set-cookie'),null);
  assert.ok((await anonymous.json()).records.length>0);
  const viewer=await guest(),alice=await guest(),other=await guest();
  await call(alice,'profile',{first:0,last:0,bio:0});
  await call(other,'profile',{first:1,last:1,bio:0});
  const moon=await call(alice,'save-brand',{first:2,last:2,style:1});
  const petal=await call(other,'save-brand',{first:1,last:1,style:0});
  const design={...Object.fromEntries(designSlots.top.map(key=>[key,defaultLook[key]])),topColor:3,topFabric:1};
  const put=async(owner,look=design)=>call(owner,'design-item',{slot:'top',design:look});
  const originals=[];
  for(let index=0;index<13;index++)originals.push(await put(alice));
  const rose=await put(other,{...design,topColor:2});
  await call(viewer,'collect-brand-item',{item:originals[0].id,collect:true});
  await call(alice,'retire-brand-item',{item:originals[0].id,retired:true});
  await call(other,'save-venue',{first:1,last:0,design:defaultVenue});
  const search=(query={},status=200)=>call(viewer,'discover?'+new URLSearchParams(query),null,status);

  const query={q:'lilac cotton',filter:'top',brand:'moon',limit:5};
  const first=await search(query);
  assert.equal(first.records.length,5);
  assert.ok(first.records.every(record=>record.name==='Lilac Cherry jacket'&&record.brand===moon.id&&!record.retired));
  assert.ok(first.nextCursor);
  await new Promise(resolve=>setTimeout(resolve,3));
  const newItem=await put(alice);
  const second=await search({...query,cursor:first.nextCursor});
  const last=await search({...query,cursor:second.nextCursor});
  assert.deepEqual([first.records.length,second.records.length,last.records.length,last.nextCursor],[5,5,2,null]);
  const ids=[...first.records,...second.records,...last.records].map(item=>item.id);
  assert.equal(new Set(ids).size,12);
  for(const id of [rose.id,originals[0].id,newItem.id])assert.ok(!ids.includes(id));
  await search({...query,brand:'petal',cursor:first.nextCursor},400);
  await search({category:'items',cursor:'invalid'},400);
  await search({q:'x'.repeat(81)},400);
  await search({q:'line\nbreak'},400);
  await search({category:'creators',filter:'top'},400);
  await search({limit:25},400);
  assert.deepEqual((await search({q:'%'})).records,[]);
  assert.deepEqual((await search({q:'lilac',filter:'bottom'})).records,[]);

  const [creator]=(await search({category:'creators',q:'@avery_bloom'})).records;
  assert.equal(creator.name,'Avery Bloom');
  assert.ok(!('look' in creator));
  const brands=(await search({category:'brands',q:'avery',sort:'name',filter:'Chic'})).records;
  assert.deepEqual(brands.map(brand=>brand.id),[moon.id]);
  assert.equal(brands[0].count,13);
  assert.equal(brands[0].item.brand,moon.id);
  assert.equal((await search({category:'brands',q:'petal label'})).records[0].id,petal.id);
  assert.deepEqual((await search({category:'venues',q:'rose cafe',filter:'Community'})).records.map(venue=>venue.name),['Rose Café']);
  const venues=(await search({category:'venues',q:'art deco',filter:'Art Deco'})).records;
  assert.ok(venues.length&&venues.every(venue=>venue.asset&&venue.theme==='Art Deco'));
  assert.equal((await call(viewer,`state?page=item&profile=${originals[0].id}`)).discoverItem,null);
  assert.equal((await call(viewer,`state?page=item&profile=${rose.id}`)).discoverItem.brand,petal.id);
  assert.ok((await call(viewer,'my-closet')).items.some(item=>item.id===originals[0].id&&item.retired));
  assert.deepEqual((await call(viewer,'state?page=home')).creations.brands,[]);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
