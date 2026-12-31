import {brandName,collectionLimit,designName,designSlots,normalizeDesign,optionsForDesign} from './public/creations.js';
import {shapeControls} from './public/studio.js';
const error=(status,message)=>({status,error:message});
const uuid=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);
const exact=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
const slots=Object.keys(designSlots);
const slotSchema=slot=>Object.fromEntries(designSlots[slot].map(key=>[key,Object.hasOwn(shapeControls,key)?{label:shapeControls[key],min:0,max:20,default:10}:optionsForDesign(key).map(({index,label})=>({index,name:label}))]));
const view=row=>({asset:{schema:1,id:row.id,revision:1,brand:row.brand,slot:row.slot,design:normalizeDesign(row.slot,JSON.parse(row.design))??JSON.parse(row.design)},revision:1,name:designName(row.slot,JSON.parse(row.design)),visibility:row.retired?'retired':'brand-collection'});
export function brandItemMcp(db,linked){
 return (owner,input)=>{
  const {action,id,asset,expected_revision}=input;
  if(action==='schema')return {category:'brand-item',version:1,description:'Add an immutable fashion design (clothes, shoes, bags, glasses or jewelry) directly to the existing brand collection of your explicitly linked Influenca character. Save adds the item to the visible in-game collection, not to the character outfit. No other brands, purchases, profile changes or posts. List first to find your brand ID and remaining capacity. Use a new UUID and expected_revision 0; entries cannot be overwritten.',slots:Object.fromEntries(slots.map(slot=>[slot,slotSchema(slot)])),collectionLimit,paging:{page:{default:1,min:1},limit:{default:50,min:1,max:50}},example:{schema:1,id:'00000000-0000-4000-8000-000000000001',revision:1,brand:'your-brand-uuid',slot:'glasses',design:{glasses:5,glassesColor:2,glassesLens:1,frameSizeMorph:10,frameWidthMorph:10,frameThicknessMorph:10,templeLengthMorph:10}}};
  const character=linked(owner);if(!character)return error(403,'Connect your Influenca character first.');
  const brand=db.prepare('SELECT * FROM fashion_brands WHERE owner=?').get(character.player);
  if(!brand)return action==='list'?{brand:null,items:[],remaining:0}:error(404,'Create a brand in Influenca first.');
  const rows=()=>db.prepare('SELECT * FROM brand_items WHERE brand=? ORDER BY created DESC,id').all(brand.id);
  if(action==='list'){
   const page=input.page??1,limit=input.limit??50;if(!Number.isInteger(page)||page<1||page>100000||!Number.isInteger(limit)||limit<1||limit>50)return error(400,'Invalid page.');
   const total=db.prepare('SELECT COUNT(*) AS n FROM brand_items WHERE brand=? AND retired=0').get(brand.id).n;
   const items=db.prepare('SELECT * FROM brand_items WHERE brand=? AND retired=0 ORDER BY created DESC,id DESC LIMIT ? OFFSET ?').all(brand.id,limit,(page-1)*limit).map(view);
   return {brand:{id:brand.id,name:brandName(brand.first,brand.last),character:character.handle},items,remaining:Math.max(0,collectionLimit-total),total,page,pageSize:limit,totalPages:Math.ceil(total/limit)};
  }
  if(!uuid(id))return error(400,'Use a UUID for the item ID.');
  const current=db.prepare('SELECT * FROM brand_items WHERE brand=? AND id=?').get(brand.id,id);
  if(action==='get')return current?view(current):error(404,'Item not found in your linked brand.');
  if(!['validate','save'].includes(action)||expected_revision!==0||!exact(asset,['schema','id','revision','brand','slot','design'])||asset.schema!==1||asset.id!==id||asset.revision!==1||asset.brand!==brand.id||!slots.includes(asset.slot)||!(exact(asset.design,designSlots[asset.slot])||(asset.slot==='shoes'&&exact(asset.design,designSlots.shoes.filter(key=>key!=='shoeArchMorph')))))return error(400,'Invalid fashion design, brand or new item revision.');
  const design=normalizeDesign(asset.slot,asset.design);if(!design)return error(400,'Choose valid design options and morphs.');
  const serialized=JSON.stringify(design);
  if(current){if(current.slot!==asset.slot||JSON.stringify(normalizeDesign(current.slot,JSON.parse(current.design)))!==serialized)return error(409,'This item is immutable. Use a new UUID.');return action==='validate'?{valid:true,revision:1,existing:true}:view(current);}
  const items=rows();
  if(items.filter(row=>!row.retired).length>=collectionLimit)return error(409,'Your collection is full.');
  if(items.some(row=>row.slot===asset.slot&&JSON.stringify(normalizeDesign(row.slot,JSON.parse(row.design)))===serialized))return error(409,'This exact design is already in your collection.');
  if(db.prepare('SELECT id FROM brand_items WHERE id=?').get(id))return error(409,'Item ID unavailable.');
  if(action==='validate')return {valid:true,revision:1,name:designName(asset.slot,design)};
  let full=false,duplicate=false;
  db.transaction(()=>{
   const currentRows=rows();full=currentRows.filter(row=>!row.retired).length>=collectionLimit;
   duplicate=currentRows.some(row=>row.slot===asset.slot&&JSON.stringify(normalizeDesign(row.slot,JSON.parse(row.design)))===serialized);
   if(!full&&!duplicate)db.prepare('INSERT INTO brand_items(id,brand,slot,design,created) VALUES (?,?,?,?,?)').run(id,brand.id,asset.slot,serialized,Date.now());
  });
  if(full)return error(409,'Your collection is full.');if(duplicate)return error(409,'This exact design is already in your collection.');
  return view(db.prepare('SELECT * FROM brand_items WHERE brand=? AND id=?').get(brand.id,id));
 };
}
