import assert from 'node:assert/strict';
import {once} from 'node:events';
import {test} from 'node:test';
import {createGame} from '../server.mjs';
import manifest from '../public/creator-venues.json' with {type:'json'};
import {validateVenueAsset,validateVenueManifest,findVenueAsset,latestVenueAssets} from '../public/venue-assets.js';
import {defaultLook,defaultShot} from '../public/studio.js';
import {defaultVenue} from '../public/creations.js';
test('venue scene schema strictly bounds 3D geometry, preserves separate revisions and denies embedded executable content',()=>{
 assert.ok(validateVenueManifest(manifest));const a=manifest.assets[0];assert.equal(a.schema,1);
 assert.equal(validateVenueAsset({...a,schema:2}),false);
 assert.equal(validateVenueAsset({...a,script:'alert(1)'}),false);
 assert.equal(validateVenueAsset({...a,objects:[{...a.objects[0],url:'https://example.com'}]}),false);
 assert.equal(validateVenueAsset({...a,objects:[{...a.objects[0],at:[0,10000,0]}]}),false);
 assert.equal(validateVenueAsset({...a,objects:[{...a.objects[0],shape:'mesh',vertices:[0,0,0,1,0,0,0,1,0],triangles:[0,1,9]}]}),false);
 const rev2={...a,revision:2,background:'#ffffff'};
 const updated={schema:1,assets:[a,rev2]};
 assert.equal(findVenueAsset(updated,a.id,1).background,a.background);
 assert.equal(latestVenueAssets(updated)[0].revision,2);
 assert.equal(validateVenueManifest({schema:1,assets:[a,a]}),false);
});
test('players can visit and photograph owner-published model revisions, but cannot create or edit venues',async()=>{
 const server=createGame(':memory:').listen(0,'127.0.0.1');await once(server,'listening');const url='http://127.0.0.1:'+server.address().port;
 const r=await fetch(url+'/api/state'),cookie=r.headers.get('set-cookie').split(';')[0],state=await r.json();
 const call=async(action,data,status)=>{let r=await fetch(url+'/api/'+action,{method:'POST',headers:{Cookie:cookie,Origin:url,'Content-Type':'application/json'},body:JSON.stringify(data)});assert.equal(r.status,status,action);return r.json()};
 try{
 const venues=state.creations.venues.filter(venue=>venue.creator);
 assert.deepEqual(venues.map(venue=>venue.category),['Hotel lobby','Boutique','Café','Garden']);
 await call('save-venue',{first:0,last:0,design:defaultVenue},403);
 const published=new Map();
 for(const venue of venues){
   assert.equal(venue.mine,false);
   assert.equal(venue.asset.schema,1);
   const photo={kind:'photo',look:defaultLook,shot:defaultShot,filter:0,effect:0,light:0,caption:0,venue:venue.id,venueAsset:venue.asset};
   await call('post',{...photo,venueAsset:{...venue.asset,revision:999}},409);
   const {id}=await call('post',photo,201);
   published.set(id,venue.asset);
 }
 const refreshed=await(await fetch(url+'/api/state',{headers:{Cookie:cookie}})).json();
 for(const [id,asset] of published){
   assert.deepEqual(refreshed.posts.find(post=>post.id===id)?.recipe.style.venueAsset,asset);
 }
 }finally{await new Promise(r=>server.close(r))}
});
