import {styles,kinds,shapes,finishes,validateVenueAsset,sceneName} from './public/venue-assets.js';
const error=(status,message)=>({status,error:message});
const validId=id=>typeof id==='string'&&/^venue-[a-z0-9-]{3,60}$/.test(id);
const validUser=id=>typeof id==='string'&&id.length>0&&id.length<=128;
const maxBytes=400000;
export const creativeSchema={category:'venue',version:1,description:'Create or replace a private 3D venue draft, then view live in Influenca. The asset id remains constant; revision increments on each edit. Drafts cannot be posted or published.',
 themes:styles,kinds,shapes,finishes,limits:{objects:240,lights:6,vertices:8000,faces:12000,bytes:maxBytes},example:{schema:1,id:'venue-midcentury-lobby',revision:1,theme:'Mid-century',kind:'Hotel lobby',background:'#e5d5bd',objects:[{shape:'box',at:[0,-.05,0],size:[10,.1,10],color:'#bdab92',finish:'wood'}],lighting:[]}};
export function creativeStore(db){
 db.exec(`CREATE TABLE IF NOT EXISTS creator_drafts(owner TEXT NOT NULL, category TEXT NOT NULL,id TEXT NOT NULL,revision INTEGER NOT NULL,asset TEXT NOT NULL,updated INTEGER NOT NULL,PRIMARY KEY(owner,category,id))`);
 const rowFor=(owner,id)=>db.prepare('SELECT revision,asset,updated FROM creator_drafts WHERE owner=? AND category=? AND id=?').get(owner,'venue',id);
 const stub=(row)=>({id:row.id,revision:row.revision,name:sceneName(JSON.parse(row.asset)),updated:row.updated});
 return (owner,input)=>{
   if(!validUser(owner))return error(401,'Authentication required');
   if(!input||typeof input!=='object'||Array.isArray(input)||input.category!=='venue')return error(400,'Unsupported asset category');
   const {action,id,asset,expected_revision}=input;
   if(action==='schema')return creativeSchema;
   if(action==='list')return {drafts:db.prepare('SELECT id,revision,asset,updated FROM creator_drafts WHERE owner=? AND category=? ORDER BY updated DESC LIMIT 30').all(owner,'venue').map(stub)};
   if(!validId(id))return error(400,'Invalid asset id');
   const current=rowFor(owner,id);
   if(action==='get')return current?{asset:JSON.parse(current.asset),revision:current.revision,updated:current.updated}:error(404,'Draft not found');
   if(!['validate','save'].includes(action)||!Number.isInteger(expected_revision)||expected_revision<0||expected_revision>999999)return error(400,'Specify the expected revision (0 for new drafts)');
   if(!validateVenueAsset(asset)||asset.id!==id||asset.revision!==expected_revision+1)return error(400,'Invalid venue asset or revision');
   const serialized=JSON.stringify(asset);if(new TextEncoder().encode(serialized).length>maxBytes)return error(413,'Asset exceeds size limit');
   if((current?.revision??0)!==expected_revision)return error(409,'Draft changed; retrieve latest revision');
   if(!current&&db.prepare('SELECT COUNT(*) as total FROM creator_drafts WHERE owner=?').get(owner).total>=30)return error(409,'Draft limit reached');
   if(action==='validate')return {valid:true,revision:asset.revision,bytes:serialized.length};
   const updated=Date.now();
   if(current)db.prepare('UPDATE creator_drafts SET revision=?,asset=?,updated=? WHERE owner=? AND category=? AND id=? AND revision=?').run(asset.revision,serialized,updated,owner,'venue',id,expected_revision);
   else db.prepare('INSERT INTO creator_drafts VALUES (?,?,?,?,?,?)').run(owner,'venue',id,asset.revision,serialized,updated);
   return {id,revision:asset.revision,updated,visibility:'private',preview_url:'https://influenca.progamestore.online/creative.html?asset='+encodeURIComponent(id)};
 };
}
export async function browserCreator(request,auth){
 const token=/(?:^|;\s*)pgs_token=([^;\s]+)/.exec(request.headers.get('cookie')??'')?.[1];
 if(!token||!auth)return null;
 try{
 const result=await auth.fetch('https://auth.progamestore.online/me',{headers:{Cookie:'pgs_token='+token},redirect:'error'});
 if(!result.ok)return null;
 const identity=await result.json();return validUser(identity.id)?identity.id:null;
 }catch{return null;}
}
