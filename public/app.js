import {captureCommunityThumbnail} from './community-thumbnail.js';
import {renderExternalRecommendation} from './community-recommendations.js';
import {editorModes, editorControls} from './editor-groups.js';
import {createFrameBudget,createFrameQueue} from './frame-budget.js';
import { draw as drawFlat, clothes, defaultLook, defaultShot, shots, shopItems, shopPrice, itemKey, poseControls, neutralPose, motions, fashionPoses, clampPose, shapeControls, expressionControls, neutralShape, expressionFor, clampShape, storedPhotoLook } from './studio.js';
import {briefBadges, briefCameraSetup, matchedBriefCriteria, scoreBrief} from './briefs.js';
import { languageNames,resolveLanguage,translate } from './i18n.js';
import {brandWords,brandEndings,brandStyles,lookbookSeasons,lookbookThemes,lookbookEndings,lookbookLimit,venueWords,venueEndings,venueOptions,defaultVenue,designSlots,optionsForDesign,designName,collectionLimit,designCategoryLabels,designColors} from './creations.js';
import { firstNames,lastNames,bioChoices,captionChoices,commentChoices,photoFilters,photoEffects,lightPresets,photoFinishes } from './safe-content.js';
import { releaseTouchSelect, restoreSelectFocus } from './select-focus.js';
import {createProfileEdits} from './profile-edits.js';
import {createProductThumbnails} from './product-thumbs.js';
import {directControl,lookChoiceButtons,updateLookChoices} from './profile-palette.js';
import {installPageZoomGuard} from './app-gestures.js';
import {defaultPetCapture,petCanSitOnLap,petChoices,petPoses,petPositions} from './pets.js';
import {defaultGrade,gradeKeys} from './photo-grade.js';
import {styles as venueStyles} from './venue-assets.js';
import {validStudioDraftRecipe} from './studio-draft-recipe.js';
import {createStudioDraftBuffer} from './studio-draft-buffer.js';
installPageZoomGuard(document);
const appHost=document.querySelector('#app-host');
if(appHost)appHost.textContent=location.host;
document.documentElement.classList.toggle('ios-standalone',navigator.standalone===true);

let rendererModule,rendererRequest,rendererUnavailable=false;
const pendingPreviews=new WeakMap();
function loadRenderer(){
  return rendererRequest??=import('./render3d.js').then(module=>{rendererModule=module;}).catch(()=>{rendererUnavailable=true;});
}
function queueRendererPreview(canvas,render){
  if(pendingPreviews.has(canvas)){
    pendingPreviews.set(canvas,render);
    return;
  }
  pendingPreviews.set(canvas,render);
  void loadRenderer().then(()=>setTimeout(()=>{
    const latest=pendingPreviews.get(canvas);
    pendingPreviews.delete(canvas);
    if(!latest||!canvas.isConnected)return;
    latest();
    canvas.dispatchEvent(new Event('previewloaded',{bubbles:true}));
  },0));
}
function drawPhoto(canvas,look,time,shot,style){
  if(!canvas)return false;
  if(rendererModule){
    pendingPreviews.delete(canvas);
    return rendererModule.drawPhoto(canvas,look,time,shot,style);
  }
  if(rendererUnavailable){
    canvas.dataset.renderFinish='fallback';
    drawFlat(canvas,look,time,shot);
  }else{
    canvas.dataset.renderFinish='loading';
    queueRendererPreview(canvas,()=>{
      const rendered=drawPhoto(canvas,look,time,shot,style);
      if(canvas.hasAttribute('data-rendered'))canvas.dataset.rendered=String(rendered);
    });
  }
  return false;
}
function drawBrandProduct(canvas,slot,look){
  if(rendererModule){
    pendingPreviews.delete(canvas);
    return rendererModule.drawBrandProduct(canvas,slot,look);
  }
  if(!rendererUnavailable)queueRendererPreview(canvas,()=>{
    canvas.dataset.rendered=String(drawBrandProduct(canvas,slot,look));
  });
  return false;
}
const poseHandles=()=>rendererModule?.poseHandles()??{};

const main = document.querySelector('#main');
const right = document.querySelector('#right');
const navigation = document.querySelector('#navigation');
const mobileContext=matchMedia('(max-width:620px)');
mobileContext.addEventListener('change',()=>{renderContextTabs();updateNavigationSelection();});
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
const languageKey='influenca.language';
let languagePreference='auto';
try { languagePreference=localStorage.getItem(languageKey)||'auto'; } catch {}
if(languagePreference!=='auto'&&!Object.hasOwn(languageNames,languagePreference)) languagePreference='auto';
let language=resolveLanguage(languagePreference==='auto'?navigator.language:languagePreference);
const t=value=>translate(String(value??''),language);
function setDocumentLanguage(){
  document.documentElement.lang=language==='zh'?'zh-Hans':language;
  document.title='Influenca · '+t('The fashion game');
}
setDocumentLanguage();
function localizedText(value){
  const base=value.trim();
  if(!base)return value;
  const translated=t(base);
  if(translated!==base)return value.replace(base,translated);
  return value.replace(/career points|Closes at|25 pts|\bmatched\b|Submitted(?= ·)|Brief submitted(?= ·)|(?<= · )BRIEF/g,v=>t(v));
}
function localize(root){
  if(!root)return;
  for(const el of root.querySelectorAll('[aria-label],[title],[alt]')){
    for(const key of ['aria-label','title','alt'])if(el.hasAttribute(key))el.setAttribute(key,t(el.getAttribute(key)));
  }
  // Localized option labels are display-only; preserve each canonical option value.
  for(const option of root.querySelectorAll('option:not([value])'))option.value=option.value;
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  for(let node=walker.nextNode();node;node=walker.nextNode()){
    if(node.parentElement?.closest('[data-no-translate]'))continue;
    const value=localizedText(node.nodeValue);
    if(value!==node.nodeValue)node.nodeValue=value;
  }
}
function languageControl(){
  return `<label class="language-control"><span>${t('Language')}</span><select data-language aria-label="${t('Language')}"><option value="auto" ${languagePreference==='auto'?'selected':''}>${t('Device language')}</option>${Object.entries(languageNames).map(([code,label])=>`<option value="${code}" ${languagePreference===code?'selected':''} data-no-translate>${label}</option>`).join('')}</select></label>`;
}
function selectLanguage(preference){
  if(preference!=='auto'&&!Object.hasOwn(languageNames,preference))return;
  languagePreference=preference;
  try{localStorage.setItem(languageKey,preference);}catch{}
  language=resolveLanguage(preference==='auto'?navigator.language:preference);
  setDocumentLanguage();
  render();
  restoreSelectFocus(main.querySelector('select[data-language]'));
}
const icons = {
  home: '<path d="m3 10 9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  explore: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  studio: '<path d="M4 8h4l2-3h4l2 3h4a1 1 0 0 1 1 1v10H3V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3"/>',
  outfits: '<path d="M9 6a3 3 0 0 1 6 0c0 2-3 2-3 4L3 17c-1 1 0 2 1 2h16c1 0 2-1 1-2l-9-7"/>',
  saved: '<path d="M6 3h12v17l-6-4-6 4z"/>',
  profile: '<circle cx="12" cy="8" r="3.5"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2z"/>',
  heart: '<path d="M20.8 4.8a5.4 5.4 0 0 0-7.6 0L12 6l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 21l8.8-8.6a5.4 5.4 0 0 0 0-7.6Z"/>',
  comment: '<path d="M20 11.5a8 8 0 0 1-8 8 9 9 0 0 1-3.5-.7L4 20l1.2-4.5A8 8 0 1 1 20 11.5Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  clip: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
  play: '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>',
  edit: '<path d="M4 20l4-.8L19 8.2 15.8 5 4.8 16zM14.5 6.3l3.2 3.2"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>',
  link: '<path d="M10 13a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-6-6l-2 2m3 4a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 6 6l2-2"/>',
  star: '<path d="M12 2c0 6.5 3.5 10 10 10-6.5 0-10 3.5-10 10 0-6.5-3.5-10-10-10 6.5 0 10-3.5 10-10Z"/>',
};
const icon = name => '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[name] + '</svg>';
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
const menu = [['home', 'Feed'], ['explore', 'Discover'], ['star', 'Briefs'], ['studio', 'Studio'], ['outfits', 'Wardrobe'], ['heart', 'Activity'], ['saved', 'Saved'], ['profile', 'Profile']];
const demoArt = { mila: 'cherry.jpg', jules: 'gallery.jpg', nia: 'studio.jpg' };
const lookLabels = { bodyStyle:'Body style',proportionStyle:'Proportions',faceModel:'Face model',faceShape:'Face shape',eyeSize:'Eye size',eyeShape:'Eye shape',eyeSpacing:'Eye spacing',eyeColor:'Eye color',browShape:'Brow style',browColor:'Brow color',lashStyle:'Lash style',lashColor:'Lash color',lowerLashStyle:'Lower lash style',lowerLashColor:'Lower lash color',noseShape:'Nose',mouthShape:'Mouth',lipColor:'Lip color',eyeShadow:'Eyeshadow',eyeLiner:'Eyeliner style',eyeLinerColor:'Eyeliner color',lowerLiner:'Lower liner',lowerLinerColor:'Lower liner color',lipFinish:'Lip finish',lipLiner:'Lip outline',lipLinerColor:'Lip outline color',blush:'Blush',freckles:'Freckles',fringe:'Fringe',headwear:'Headwear',earrings:'Earrings',necklace:'Necklace',glasses:'Glasses',topColor:'Top color',bottomColor:'Bottom color',shoeColor:'Shoe color',bagColor:'Bag color',trimColor:'Trim color',topFabric:'Top fabric',bottomFabric:'Bottom fabric',topPrint:'Top print',bottomPrint:'Bottom print',sleeveCut:'Sleeves',neckline:'Neckline',skirtLength:'Skirt length',legFit:'Leg fit',top: 'Tops', bottom: 'Bottoms', shoes: 'Shoes', accessory: 'Jewelry', nails: 'Nails',nailColor:'Nail color',nailShape:'Nail shape',nailFinish:'Nail finish', phone: 'Phones', shoeMaterial:'Shoe material',shoeToe:'Toe shape',shoeHardware:'Shoe details',bagMaterial:'Bag material',bagPrint:'Bag pattern',bagLock:'Bag clasp',glassesColor:'Frame color',glassesLens:'Lens tint',earringColor:'Earring color',necklaceColor:'Necklace color', bag: 'Bags', car: 'Cars', hairstyle: 'Hairstyle', hair: 'Hair color', skin: 'Skin tone', scene: 'Location', extra: 'Extra' };
const detailParams={post:'post',brand:'brand',venue:'venue',item:'item',profile:'creator'};
const initialParams=new URLSearchParams(location.search);
const initialDetail=Object.entries(detailParams).find(([,param])=>initialParams.has(param));
let page = initialDetail?.[0]??({ '#pet':'pet','#explore':'explore' }[location.hash]??'home');
let profileId=initialDetail?initialParams.get(initialDetail[1]):undefined;
let profileReturnPage;
let state;
let runwayData;
let search = '';
const poseLabels={leftArm:'Left arm',rightArm:'Right arm',leftElbow:'Left elbow',rightElbow:'Right elbow',leftLeg:'Left leg',rightLeg:'Right leg',leftKnee:'Left knee',rightKnee:'Right knee',headTilt:'Head tilt',headTurn:'Head turn',waist:'Waist',leftArmForward:'Left arm forward',rightArmForward:'Right arm forward',leftElbowBend:'Left elbow bend',rightElbowBend:'Right elbow bend',leftWrist:'Left wrist',rightWrist:'Right wrist',leftLegForward:'Left leg forward',rightLegForward:'Right leg forward',headNod:'Head nod',waistTurn:'Waist turn',waistLean:'Waist lean'};
function applyLook(next){
  look=next;state.me.look={...next};
  if(state.creations)state.creations.worn=state.creations.worn.filter(item=>Object.entries(item.design).every(([key,value])=>next[key]===value));
}
const owned=(key,index)=>!shopPrice(key,index)||Boolean(state?.wardrobe?.owned?.includes(itemKey(key,index)));
let tryItem,profileTurn=0,dragPose,dragOrbit,profileDraft,previewFrame=0;
let selectedVenue,venueDraft,venueDraftId,designSlot='top',designDraft,brandPanel='collection',brandFilter='All';
const discover={category:'items',q:'',brand:'',sort:'recent',filter:'',records:[],loaded:false,loading:false,error:false,nextCursor:null,scroll:0};
if(page==='explore'){
  for(const key of ['category','q','brand','sort','filter'])if(initialParams.has(key))discover[key]=initialParams.get(key).slice(0,80);
  if(!['items','creators','brands','venues'].includes(discover.category))discover.category='items';
  if(!['recent','name'].includes(discover.sort))discover.sort='recent';
}
let discoverRequest;
let featuredLookbooks=[],brandInsights=null,lookbookItems=[],editingLookbook=null;
let brandPage=1,brandSort='newest',showRetired=false,brandPageData={items:[],total:0,page:1,totalPages:0};
const catalog=()=>state.creations??{brands:[],venues:[],worn:[]};
const currentVenue=()=>catalog().venues.find(venue=>venue.id===selectedVenue);
let petProfile={pet:null,revision:0},includePet=false,petCapture={...defaultPetCapture};
const venueStyle=()=>({...photoStyle,...(currentVenue()?.asset?{venueAsset:currentVenue().asset}:currentVenue()?{venue:currentVenue().design}:{}),...(includePet&&petProfile.pet?{pet:petProfile.pet,petCapture:{...petCapture}}:{})});
const brandById=id=>catalog().brands.find(b=>b.id===id);
const itemById=id=>catalog().brands.flatMap(b=>b.items).find(i=>i.id===id)??catalog().collection?.find(i=>i.id===id)??state?.posts?.find(p=>p.kind==='brand'&&p.item.id===id)?.item??(state?.discoverItem?.id===id?state.discoverItem:undefined)??discover.records.find(record=>record.id===id&&record.design&&record.slot)??discover.records.find(record=>record.item?.id===id)?.item??featuredLookbooks.flatMap(book=>book.items).find(item=>item.id===id);
const productThumbs=createProductThumbnails({lookup:itemById,render:drawBrandProduct});
const venueById=id=>catalog().venues.find(v=>v.id===id)??(discover.category==='venues'?discover.records.find(v=>v.id===id):undefined);
const ownBrand=()=>catalog().brands.find(b=>b.mine);
const venueThumbs=createProductThumbnails({
 attribute:'data-venue-thumb',datasetKey:'venueThumb',limit:16,
 lookup:id=>{const venue=venueById(id);return venue?{slot:venue.asset??null,design:venue.design}:undefined;},
 render:(canvas,asset,design)=>drawPhoto(canvas,defaultLook,0,{...defaultShot,frame:1},{...(asset?{venueAsset:asset}:{venue:design}),emptyVenue:true}),
});
const ownVenue=()=>catalog().venues.find(v=>v.mine);
const selectOptions=(list,value)=>list.map((label,index)=>`<option value="${index}" ${value===index?'selected':''}>${esc(Array.isArray(label)?t(label[0]):t(label))}</option>`).join('');

let editorMode = 'Character', wardrobeGroup = 'Body';
const lastEditorGroup = {Character:'Body', Beauty:'Hair', Wardrobe:'Outfit'};
const advancedControls = new Map(), openFineTuning = new Set();

async function selectEditorGroup(group) {
  if(group==='My looks'){await navigate('outfits');return;}
  const library = group === 'My looks';
  const shop = group === 'Shop';
  if (library || shop) editorMode = 'Wardrobe';
  else if (Object.hasOwn(editorModes[editorMode], group)) lastEditorGroup[editorMode] = group;
  else return;

  tryItem = undefined;
  wardrobeGroup = group;
  profileFraming = 'auto';
  profileZoom = 1;
  profilePan = {x:0,y:0};
  renderProfile();
  if (!library) return;
  await loadOutfits();
  if (editorActive() && wardrobeGroup === group) renderProfile();
}
let outfitLibrary=[],outfitsOnline=false,outfitsLoaded=false,outfitOwner,outfitLoadError=false;
let outfitSelectMode=false,outfitSelected=new Set(),outfitBusy=false,outfitLoadVersion=0;
let wardrobeDraft,wardrobeView='My outfits',wardrobeCategory='Outfit',wardrobeZoom=1,wardrobeSearch='';
let closetItems=[],closetLoaded=false,closetError=false,closetOwner,closetFilter='All owned',closetCategory='All',closetLoadVersion=0;
const closetThumbs=createProductThumbnails({attribute:'data-closet-thumb',datasetKey:'closetThumb',lookup:id=>closetItems.find(item=>item.id===id&&!item.missing),render:drawBrandProduct});
async function loadCloset(){
 const owner=state.me.id,version=++closetLoadVersion;closetOwner=owner;closetLoaded=false;closetError=false;
 const current=()=>state.me.id===owner&&version===closetLoadVersion;
 try{
  const result=await api('my-closet');if(!current())return;
  closetItems=result.items;
  state.creations.wardrobeItems=closetItems.filter(item=>item.brand&&!item.missing).map(item=>({...item,brand:item.brand.id,brandName:item.brand.name}));
 }catch{if(!current())return;closetItems=[];closetError=true;}
 closetLoaded=true;if(page==='outfits'&&wardrobeView==='My items'&&!wardrobeDraft)renderOutfits();
}
function closetPanel(){
 const categories=[...new Set(closetItems.map(item=>item.slot))].sort();
 const filtered=closetItems.filter(item=>(closetFilter==='All owned'||(closetFilter==='Starter'?item.starter:!item.starter))&&(closetCategory==='All'||item.slot===closetCategory)&&`${item.name} ${item.slot} ${item.brand?.name??''} ${item.id}`.toLowerCase().includes(wardrobeSearch.toLowerCase()));
 const filters=`<div class="closet-filters">
  <label>Search items <input type="search" data-wardrobe-search value="${esc(wardrobeSearch)}"></label>
  <label>Category <select data-closet-category><option>All</option>${categories.map(category=>`<option value="${esc(category)}" ${closetCategory===category?'selected':''}>${esc(controlLabel(category))}</option>`).join('')}</select></label>
  <div class="outfit-toolbar">${['Purchased','All owned','Starter'].map(filter=>`<button data-action="closet-filter" data-id="${filter}" aria-pressed="${closetFilter===filter}">${filter}</button>`).join('')}</div>
 </div>`;
 if(!closetLoaded)return filters+'<p>Loading your items...</p>';
 if(closetError)return filters+'<p role="alert">Could not load your closet. Please try again.</p><button data-action="closet-reload">Retry</button>';
 return `${filters}<p role="status">${filtered.length} ${t(filtered.length===1?'item':'items')}</p><div class="closet-grid">${filtered.map(closetCard).join('')}</div>${filtered.length?'':`<p>${t(closetFilter==='Purchased'&&!wardrobeSearch&&closetCategory==='All'&&closetItems.some(item=>item.starter)?'No purchased items yet. See All owned.':'No matching items.')}</p>`}`;
}
function closetCard(item){
 const id=esc(item.id),name=esc(item.missing?t('Item unavailable'):item.name);
 const preview=item.missing?`<span class="closet-missing">${t('Item unavailable')}</span>`:
  item.starter&&['bag','phone','glasses','earrings','headwear'].includes(item.slot)&&item.index===0?`<span class="closet-empty-preview">${t('None')}</span>`:`<canvas data-closet-thumb="${id}" width="120" height="150" aria-label="${name}"></canvas><span class="closet-render-fallback">${t('Preview unavailable')}</span>`;
 const source=item.missing?'Owned · details unavailable':item.starter?'Starter':item.brand?'Owned brand item':`Owned · ${item.price} coins`;
 return `<article class="closet-card" data-closet-id="${id}">
  <button data-action="closet-item" data-id="${id}" aria-label="View ${name}">${preview}<strong>${name}</strong>
   <small>${esc(controlLabel(item.slot))}${item.brand?` · ${esc(item.brand.name)}`:''}</small><small>${source}${item.retired?' · Retired':''}</small>
  </button>${closetWearButton(item)}
 </article>`;
}
function closetWearButton(item){
 if(!item.owned||item.missing)return '';
 const tagged=catalog().worn.find(entry=>entry.slot===item.slot);
 const wearing=item.brand?tagged?.id===item.id:!tagged&&look[item.slot]===item.index;
 return `<button class="secondary closet-wear" data-action="closet-wear" data-id="${esc(item.id)}" aria-label="${esc(t(wearing?'Wearing':'Wear')+' '+item.name)}" ${wearing?'disabled':''}>${t(wearing?'Wearing':'Wear')}</button>`;
}
let closetViewer,closetViewerVersion=0,closetContext;
let currentLookViewer,currentLookVersion=0,currentLookKey;
function disposeClosetViewer(){closetViewerVersion++;closetViewer?.dispose();closetViewer=undefined;}
dialog.addEventListener('close',()=>{
 if(dialog.open)return;
 disposeClosetViewer();closetContext=undefined;updateCurrentLookViewer();
});
function releaseCurrentLookViewer(){
 const canvas=main.querySelector('#current-look-preview');
 if(currentLookKey&&canvas){const clean=canvas.cloneNode();delete clean.dataset.camera;canvas.replaceWith(clean);}
 currentLookVersion++;currentLookViewer?.dispose();currentLookViewer=undefined;currentLookKey=undefined;
}
function updateCurrentLookViewer(){
 const canvas=main.querySelector('#current-look-preview');
 if(!canvas||!look||(dialog.open&&dialog.querySelector('#closet-preview')))return;
 const pet=state.petProfile?.pet??null,key=JSON.stringify([look,pet]);
 if(currentLookKey===key)return;
 currentLookKey=key;
 const fallback=canvas.parentElement.querySelector('[data-current-look-fallback]');
 const drawFallback=()=>drawFlat(fallback,{...look,scene:0,car:0},0,defaultShot);
 if(canvas.hidden){drawFallback();return;}
 const version=currentLookViewer?currentLookVersion:++currentLookVersion;
 const fail=message=>{
  if(version!==currentLookVersion||!canvas.isConnected||main.querySelector('#current-look-preview')!==canvas)return;
  const error=canvas.parentElement?.querySelector('[data-current-look-error]');
  if(!error)return;
  canvas.hidden=true;fallback.hidden=false;drawFallback();
  error.hidden=false;error.textContent=t(message);
  canvas.parentElement.querySelector('[data-action=current-look-retry]').hidden=false;
  canvas.parentElement.querySelector('[data-action=current-look-reset]').hidden=true;
 };
 if(currentLookViewer){currentLookViewer.update(look,pet);return;}
 void loadRenderer().then(()=>{
  if(version!==currentLookVersion||!canvas.isConnected)return;
  if(rendererModule)currentLookViewer=rendererModule.createClosetViewer(canvas,undefined,look,true,fail,pet);
  else fail('3D preview unavailable. Retry to reopen it.');
 });
}
function showClosetItem(id,preview=false,context=closetContext?.id===id?closetContext:undefined,current=false){
 const item=context?.item??closetItems.find(entry=>entry.id===id);if(!item)return;
 const mode=preview?'closet-item':'closet-try',privateDraft=page==='outfits'&&item.owned;
 if(!item.missing)releaseCurrentLookViewer();
 const brandLabel=context?.brandName??item.brand?.name;
 const safeId=esc(id),detail=item.missing?`<p>Item details unavailable: ${safeId}</p>`:`
  <canvas id="closet-preview" class="closet-interactive" aria-label="Interactive ${current?'current look':preview?'try-on':'item'} preview"></canvas>
  <p class="closet-viewer-error" role="alert" hidden></p>
  <div class="outfit-toolbar">
   ${closetWearButton(item)}
   ${!item.owned?`<button class="primary" data-action="${item.brand?'wardrobe-collect':'wardrobe-buy'}" data-id="${safeId}" ${!item.brand&&(state.wardrobe?.coins??0)<item.price?'disabled':''}>${t(!item.brand&&(state.wardrobe?.coins??0)<item.price?'Not enough coins':item.brand?'Add to wardrobe':'Buy')}${item.brand?'':` \u00b7 ${item.price} ${t('Coins')}`}</button>`:`<span>${t('Owned \u00b7 In wardrobe')}</span>`}
   ${page!=='outfits'?'<button data-action="wardrobe-context">Open Wardrobe</button>':''}
   <button data-action="${mode}" data-id="${safeId}">${preview?'View item':'Try on'}</button>
   <button data-action="closet-reset">Reset view</button>
   ${privateDraft?`<button data-action="closet-add" data-id="${safeId}" ${outfitsOnline?'':'disabled'}>Add to outfit (private draft)</button>`:''}
  </div>
  <button data-action="${preview?'closet-try':'closet-item'}" data-id="${safeId}" data-viewer-retry hidden>Retry 3D preview</button>`;
 modal(esc(context?.title??item.name),`<p>${esc(controlLabel(item.slot))}${brandLabel?` · ${esc(brandLabel)}`:''}${item.starter?' · Starter':item.owned?' · Owned':''}${item.retired?' · Retired':''}</p>${detail}<button data-action="close">Cancel</button>`);
 closetContext=context;
 const version=closetViewerVersion;
 if(item.missing)return;
 void loadRenderer().then(()=>{
  const canvas=dialog.querySelector('#closet-preview');if(version!==closetViewerVersion||!dialog.open||!canvas)return;
  const fail=message=>{
   const error=dialog.querySelector('.closet-viewer-error');
   if(error){error.textContent=t(message);error.hidden=false;dialog.querySelector('[data-viewer-retry]').hidden=false;}
  };
  if(!rendererModule){fail('3D preview unavailable. Retry to reopen it.');return;}
  closetViewer=rendererModule.createClosetViewer(canvas,item.slot,current?look:preview?{...look,...item.design}:item.design,current||preview,fail,context?.pet??state.petProfile?.pet);
 });
}
async function openWardrobeItem(id,{post,title,brandName}={}){
 const context={id,post,title,brandName},params=new URLSearchParams({item:id});
 if(post)params.set('post',post);
 modal(esc(title??t('Try on')),`<p role="status">${t('Loading item…')}</p><button data-action="close">Cancel</button>`);
 closetContext=context;
 try{
  const result=await api('wardrobe-item?'+params);
  if(closetContext!==context||!dialog.open)return;
  context.item=result.item;context.pet=result.petProfile.pet;
  showClosetItem(id,true,context);
 }catch(error){
  if(closetContext===context&&dialog.open)modal(esc(title??t('Try on')),`<p role="alert">${esc(t(error.message))}</p><button data-action="close">Close</button>`);
 }
}
async function addWardrobeItem(item){
 const owner=state.me.id;
 if(item.brand)await write('collect-brand-item',{item:item.id,collect:true});
 else {const wallet=await write('buy',{key:item.slot??item.key,index:item.index});if(state.me.id!==owner)throw new Error('Account changed. Please try again.');state.wardrobe=wallet;}
 if(state.me.id!==owner)throw new Error('Account changed. Please try again.');
 item.owned=true;
 const existing=closetItems.find(entry=>entry.id===item.id);
 if(existing)existing.owned=true;else closetItems.push({...item,slot:item.slot??item.key,key:item.id,owned:true});
 if(item.brand){const saved=state.creations.wardrobeItems??(state.creations.wardrobeItems=[]);if(!saved.some(entry=>entry.id===item.id))saved.push({...item,brand:item.brand.id??item.brand,brandName:item.brand.name??item.brandName});}
 announce(t('Added to your wardrobe'));
}
async function wearClosetItem(id){
 const item=closetContext?.id===id?closetContext.item:closetItems.find(entry=>entry.id===id);
 if(!item?.owned||item.missing)return;
 const inWardrobe=page==='outfits',scrollTop=window.scrollY;
 const owner=state.me.id, initialLook={...look},initialWorn=catalog().worn.map(entry=>({...entry}));
 outfitBusy=true;
 try{
  const attempt=(expectedLook,worn)=>write('wear-item',{item:id,expectedLook,expectedWorn:worn.map(entry=>entry.id)});
  const sync=async()=>{
   const [snapshot,closet]=await Promise.all([api('state?page=outfits'),api('my-closet')]);
   if(state.me.id!==owner)throw new Error('Account changed. Please try again.');
   applyLook({...defaultLook,...snapshot.me.look});state.creations.worn=snapshot.creations.worn;
   closetItems=closet.items;closetOwner=owner;closetLoaded=true;closetError=false;
   state.creations.wardrobeItems=closetItems.filter(entry=>entry.brand&&!entry.missing).map(entry=>({...entry,brand:entry.brand.id,brandName:entry.brand.name}));
   if(inWardrobe&&page==='outfits'){renderOutfits();window.scrollTo(0,scrollTop);}
   if(dialog.open&&dialog.querySelector('#closet-preview')){
    const latest=closetItems.find(entry=>entry.id===id);
    if(closetContext?.id===id&&latest)closetContext.item=latest;
    showClosetItem(id,false,closetContext?.id===id?closetContext:undefined,true);
   }
   return closetItems.find(entry=>entry.id===id);
  };
  let result;
  try{result=await attempt(initialLook,initialWorn);}
  catch(error){
   if(error.status!==409){
    if(error.status)throw error;
    const latest=await sync();
    const equipped=item.brand?catalog().worn.some(entry=>entry.slot===item.slot&&entry.id===id):
      !catalog().worn.some(entry=>entry.slot===item.slot)&&itemKey(item.slot,look[item.slot])===id;
    if(!latest?.owned||latest.missing||!equipped)throw new Error('Could not confirm whether Wear completed. Review the updated preview and try again.');
    result={look:{...look},worn:catalog().worn};
   } else {
   const latest=await sync();
   if(!latest?.owned||latest.missing)throw new Error('This item is no longer available in your wardrobe.');
   for(;;){
    try{result=await attempt({...look},catalog().worn);break;}
    catch(retryError){if(retryError.status!==409)throw retryError;const updated=await sync();if(!updated?.owned||updated.missing)throw new Error('This item is no longer available in your wardrobe.');}
   }
   }
  }
  applyLook(result.look);state.creations.worn=result.worn;
  if(dialog.open)dialog.close();
  if(inWardrobe){
   renderOutfits();
   main.querySelector(`[data-action=closet-item][data-id="${CSS.escape(id)}"]`)?.focus({preventScroll:true});
   window.scrollTo(0,scrollTop);
  }else{
   wardrobeView='My items';await navigate('outfits');
  }
  announce(t('Look updated'));
 }finally{outfitBusy=false;}
}

let draftShop=false,shopCategory='All',shopPage=1;
let shopWishlistOwner,serverWishlist=[];
let wishlistWrites=Promise.resolve(),wishlistVersion=0;
const pendingWishlist=new Map();
const shopFilters={ownership:'All',price:'All',color:'All',brand:'All'};
const shopCategories={Clothing:['top','bottom'],Shoes:['shoes'],Bags:['bag'],Accessories:['glasses','earrings','necklace','headwear','accessory']};
const shopCatalog=Object.values(shopCategories).flat().flatMap(key=>clothes[key].map(([name,color],index)=>({
 id:itemKey(key,index),key,index,name,color,price:shopPrice(key,index),design:{[key]:index},
})));
const wardrobeBrandItems=()=>catalog().wardrobeItems??[];
const shopWishlistKey=()=>`influenca.shop.wishlist.${state.me.id}`;
function olderWishlist(){
 try{
  const value=JSON.parse(localStorage.getItem(shopWishlistKey())||'[]');
  return Array.isArray(value)?value.filter(id=>shopCatalog.some(item=>item.id===id)):[];
 }catch{return [];}
}
function shopWishlist(){
 const items=new Set([...(shopWishlistOwner===state.me.id?serverWishlist:[]),...olderWishlist()]);
 for(const [id,{owner,active}] of pendingWishlist){if(owner===state.me.id){if(active)items.add(id);else items.delete(id);}}
 return items;
}
function ensureShopWishlist(){
 const owner=state.me.id;
 if(shopWishlistOwner===owner)return;
 shopWishlistOwner=owner;
 serverWishlist=[];
 const version=wishlistVersion;
 void api('shop-wishlist').then(({items})=>{
  if(state.me.id!==owner||shopWishlistOwner!==owner||version!==wishlistVersion)return;
  serverWishlist=items;
  if(main.querySelector('[data-shop-filters]'))shopRender();
 }).catch(()=>{});
}
function shopRender(){const active=document.activeElement,action=active?.dataset?.action,id=active?.dataset?.id,key=active?.dataset?.key,categoryScroll=main.querySelector('.shop-filters')?.scrollLeft??0;if(page==='outfits'&&draftShop)renderWardrobeDraft();else if(editorActive())renderProfile();const categories=main.querySelector('.shop-filters');if(categories)categories.scrollLeft=categoryScroll;if(action){const match=[...main.querySelectorAll('[data-action]')].find(button=>button.dataset.action===action&&button.dataset.id===id&&button.dataset.key===key);match?.focus({preventScroll:true});}}
function shopBrandProducts(){
 return wardrobeBrandItems().map(item=>({
  id:item.id,key:item.slot,index:item.design[item.slot],name:item.name,price:0,brand:item.brand,brandName:item.brandName,design:item.design,
  color:item.design[designColors[item.slot]]?clothes[designColors[item.slot]][item.design[designColors[item.slot]]][1]:clothes[item.slot][item.design[item.slot]][1],
 }));
}
const shopThumbs=createProductThumbnails({attribute:'data-shop-thumb',datasetKey:'shopThumb',lookup:id=>{
 const item=shopCatalog.find(item=>item.id===id)??shopBrandProducts().find(item=>item.id===id);
 return item?{slot:item.key,design:item.design}:undefined;
},render:drawBrandProduct});

function retainDraftTags(){if(wardrobeDraft){const before=wardrobeDraft.tags.length;wardrobeDraft.tags=wardrobeDraft.tags.filter(tag=>{const item=wardrobeBrandItems().find(i=>i.id===tag.id&&i.slot===tag.slot);return item&&Object.entries(item.design).every(([key,value])=>wardrobeDraft.look[key]===value);});if(wardrobeDraft.tags.length<before){wardrobeDraft.removedTags=true;const notice=main.querySelector('[data-draft-tag-notice]');if(notice)notice.hidden=false;}}}
const outfitThumbCache=new Map();let outfitThumbGeneration=0,outfitThumbObserver;
function paintOutfitThumbnails(){
 const generation=++outfitThumbGeneration;outfitThumbObserver?.disconnect();const queue=[];let scheduled=false;
 const pump=()=>{scheduled=false;if(generation!==outfitThumbGeneration)return;const canvas=queue.shift(),item=outfitLibrary.find(o=>o.id===canvas?.dataset.outfitThumb);
  if(canvas?.isConnected&&item){const key=JSON.stringify(item.look),cached=outfitThumbCache.get(key);if(cached){canvas.getContext('2d').drawImage(cached,0,0);outfitThumbCache.delete(key);outfitThumbCache.set(key,cached);}else{drawPhoto(canvas,{...item.look,scene:0,car:0},0,defaultShot,{profileFocus:'full'});if(canvas.dataset.renderFinish!=='loading'){const copy=document.createElement('canvas');copy.width=canvas.width;copy.height=canvas.height;copy.getContext('2d').drawImage(canvas,0,0);outfitThumbCache.set(key,copy);if(outfitThumbCache.size>60)outfitThumbCache.delete(outfitThumbCache.keys().next().value);}}canvas.classList.add('ready');}
  if(queue.length){scheduled=true;requestAnimationFrame(pump);}
 };
 const add=canvas=>{queue.push(canvas);if(!scheduled){scheduled=true;requestAnimationFrame(pump);}};
 const canvases=main.querySelectorAll('[data-outfit-thumb]');
 if(typeof IntersectionObserver==='function'){outfitThumbObserver=new IntersectionObserver(entries=>{if(generation!==outfitThumbGeneration)return;for(const entry of entries)if(entry.isIntersecting){outfitThumbObserver.unobserve(entry.target);add(entry.target);}},{rootMargin:'100px'});canvases.forEach(canvas=>outfitThumbObserver.observe(canvas));}else canvases.forEach(add);
}
let profileZoom=1,profilePan={x:0,y:0},profilePointers=new Map(),pinchStart,profileEditing=false,profileFraming='auto',profileControlsVisible=true,profileResize,profileMcpInfo=null,pairingCode=null,mcpReading=false,profileWriteEpoch=0;
const profileOwn=()=>page==='profile'&&state?.me&&(!profileId||profileId===state.me.id);
const editorActive=()=>profileOwn()&&profileEditing;
const controlLabel=key=>shapeControls[key]??lookLabels[key]??key;
const sameLook=(a,b)=>!!a&&!!b&&Object.keys(defaultLook).every(k=>a[k]===b[k]);
let shot = { ...defaultShot,manual:neutralPose(),turn:0 };
let photoStyle = { filter: 'Original', effect: 'None', light: 'Editorial' };
let shootBrief = false;
let refreshVersion = 0, mutationEpoch = 0, pendingWrites=0;
let feedRequest, feedPageRequest, feedVersion=0, feedUpdated=0, pendingFeed=null;
let writesSettled=[];
let lookWriting = false;
let look;
let draft;
let toastTimer;
let recording = false;
let submitting=false, creating=false;
const profileEdits=createProfileEdits({
 read:()=>look,
 save:async next=>{await write('look',next);applyLook(next);},
 onDraft:draft=>{profileDraft=draft;if(editorActive()){updateProfileControls();queuePreview(drawProfileAvatar);}},
 onBusy:busy=>{lookWriting=busy;main.querySelector('[data-action=profile-done]')?.setAttribute('aria-busy',String(busy));},
 onError:error=>announce(error.message),
 onSettled:()=>void pollProfileMcp()
});

async function api(path, options) {
  const res = await fetch('/api/' + path, options);
  if (!res.ok) {
    let detail;
    try { detail=(await res.json()).error; } catch {}
    throw Object.assign(new Error(detail??'Try again in a moment.'),{status:res.status});
  }
  return res.json();
}

async function write(action,data) {
  if(action==='look'&&editorActive()){profileWriteEpoch++;if(profileMcpInfo?.linked)data={...data,expected_character_revision:profileMcpInfo.revision};}
  mutationEpoch++; pendingWrites++;
  if(page==='home'){feedVersion++;feedRequest?.abort();feedPageRequest?.abort();pendingFeed=null;main.querySelector('[data-action=feed-new]')?.remove();}
  let result;
  try { result=await api(action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}); } finally { mutationEpoch++; pendingWrites--; if(!pendingWrites){for(const resolve of writesSettled)resolve();writesSettled=[];} }
  if(action==='look'&&editorActive()&&Number.isInteger(result.revision)&&profileMcpInfo?.linked)profileMcpInfo.revision=result.revision;
  return result;
}

function announce(message) {
  toast.textContent = localizedText(message);
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3500);
}

async function refresh() {
  const params = new URLSearchParams({ page });
  if (profileId!==undefined) params.set('profile', profileId);
  if(page==='studio'&&selectedVenue)params.set('venue',selectedVenue);
  const version = ++refreshVersion, epoch=mutationEpoch;
  feedRequest?.abort(); feedPageRequest?.abort(); feedVersion++; pendingFeed=null;
  const next = await api('state?' + params);
  if (version !== refreshVersion) return;
  if(epoch!==mutationEpoch || pendingWrites){if(pendingWrites)await new Promise(resolve=>writesSettled.push(resolve));if(version===refreshVersion)return refresh();return;}
  if(page==='home'){
    const {posts,nextCursor}=next.feed;
    delete next.feed;
    Object.assign(next,{posts,nextPostCursor:nextCursor});
    feedUpdated=Date.now();
  }
  state = next;
  if(page==='runway') { const result=await api('runway/entries'); if(version!==refreshVersion)return; runwayData=result; }
  if(page==='studio'||page==='pet')petProfile=next.petProfile??{pet:null,revision:0};
  if(closetOwner&&closetOwner!==state.me.id){closetItems=[];closetLoaded=false;closetOwner=undefined;}
  if(outfitOwner&&outfitOwner!==state.me.id){outfitLoadVersion++;outfitLibrary=[];outfitSelected.clear();outfitsLoaded=false;outfitsOnline=false;outfitOwner=undefined;wardrobeDraft=undefined;}
  if(['explore','profile','outfits'].includes(page)){const result=await api('lookbooks');if(version!==refreshVersion)return;featuredLookbooks=result.lookbooks;}
  if(page==='brand'){
    const brand=profileId?brandById(profileId):ownBrand();
    if(brand){const params=new URLSearchParams({brand:brand.id,page:String(brandPage),limit:'12',category:brandFilter,sort:brandSort,retired:String(showRetired)});const result=await api('brand-items?'+params);if(version!==refreshVersion)return;brandPageData=result;brand.items=result.items;
      const books=await api('lookbooks?brand='+encodeURIComponent(brand.id));if(version!==refreshVersion)return;featuredLookbooks=books.lookbooks;
      if(brand.mine){brandInsights=await api('brand-insights');if(version!==refreshVersion)return;const pages=await Promise.all([1,2,3].map(page=>api('brand-items?'+new URLSearchParams({brand:brand.id,page:String(page),limit:'50'}))));if(version!==refreshVersion)return;lookbookItems=pages.flatMap(x=>x.items);}
    }
  }
  if (!lookWriting && !recording) look = { ...defaultLook, ...state.me.look };
  render();
}
function applyHomeFeed(result){
  if(!result||page!=='home')return;
  const seen=new Set();
  state.posts=result.posts.filter(post=>!seen.has(post.id)&&seen.add(post.id));
  state.nextPostCursor=result.nextCursor;
  pendingFeed=null; feedUpdated=Date.now(); render();
}
async function refreshHome(){
  if(page!=='home'||!state||dialog.open||outfitBusy||submitting||creating||lookWriting||recording||pendingWrites)return;
  feedRequest?.abort(); feedPageRequest?.abort(); pendingFeed=null;
  main.querySelector('[data-action=feed-new]')?.remove();
  const controller=new AbortController(); feedRequest=controller;
  refreshVersion++;
  const version=++feedVersion, owner=state.me.id, epoch=mutationEpoch;
  const status=main.querySelector('[data-feed-status]');
  if(status)status.textContent=t('Refreshing...');
  try{
    const result=await api('feed',{signal:controller.signal});
    if(controller.signal.aborted||version!==feedVersion||epoch!==mutationEpoch||pendingWrites||page!=='home'||state.me.id!==owner)return;
    feedUpdated=Date.now();
    if(window.scrollY>80){
      pendingFeed=result;
      const tools=main.querySelector('.feed-tools');
      if(tools&&!tools.querySelector('[data-action=feed-new]'))tools.insertAdjacentHTML('beforeend','<button data-action="feed-new">Show new posts</button>');
      if(status)status.textContent=t('Feed updated.');
    }else{applyHomeFeed(result);}
  }catch(error){
    if(error.name!=='AbortError'&&version===feedVersion&&page==='home'){
      if(status)status.textContent=t('Could not refresh. Try again.');
    }
  }finally{if(feedRequest===controller)feedRequest=null;}
}
let feedTouch;
main.addEventListener('touchstart',event=>{
  if(page!=='home'||window.scrollY>0||event.touches.length!==1||dialog.open||event.target.closest('button,a,input,select,textarea,canvas,video,.post-media,[data-recipe]')){feedTouch=null;return;}
  const touch=event.touches[0];feedTouch={x:touch.clientX,y:touch.clientY,ready:false};
},{passive:true});
main.addEventListener('touchmove',event=>{
  if(!feedTouch)return;
  if(event.touches.length!==1){feedTouch=null;return;}
  const touch=event.touches[0],dx=touch.clientX-feedTouch.x,dy=touch.clientY-feedTouch.y;
  if(Math.abs(dx)>30||dy<0){feedTouch=null;return;}
  if(dy>65&&dy>Math.abs(dx)*1.5){feedTouch.ready=true;const status=main.querySelector('[data-feed-status]');if(status)status.textContent=t('Release to refresh');if(event.cancelable)event.preventDefault();}
},{passive:false});
main.addEventListener('touchend',()=>{if(feedTouch?.ready)void refreshHome();feedTouch=null;});
main.addEventListener('touchcancel',()=>{feedTouch=null;});
window.addEventListener('online',()=>{if(page==='outfits')void loadOutfits().then(()=>{if(page==='outfits')renderOutfits();});if(editorActive()&&wardrobeGroup==='My looks')void loadOutfits().then(()=>{if(editorActive()&&wardrobeGroup==='My looks')renderProfile();});});
window.addEventListener('offline',()=>{outfitsOnline=false;outfitLoadError=false;if(page==='outfits')renderOutfits();});

const historySession=crypto.randomUUID();
let historyIndex=1,restoringHistory=false;
const primaryPages=['home','explore','studio','outfits','profile'];
function parentPage(target,profile,origin){
  if(target==='profile'&&profile&&profile!==state?.me?.id)return origin??'profile';
  if(primaryPages.includes(target))return target;
  if(['saved','heart','pet'].includes(target))return 'profile';
  if(target==='star'||target==='runway')return 'studio';
  if(['item','brand','venue'].includes(target))return origin??'explore';
  return origin??'home';
}
let navigationParent=parentPage(page,profileId);
const historyEntry=(index,target,profile,parent)=>({influencaSession:historySession,index,page:target,parent,...(profile?{profile}:{})});
const detailPath=(target,id)=>location.pathname+'?'+new URLSearchParams({[detailParams[target]]:id??''});
const postPath=id=>detailPath('post',id);
const discoverPath=()=>{const params=new URLSearchParams(Object.fromEntries(['category','q','brand','sort','filter'].filter(key=>discover[key]&&(key!=='brand'||discover.category==='items')).map(key=>[key,discover[key]])));return location.pathname+'?'+params+'#explore';};
const pagePath=(target,profile)=>target==='post'||(profile&&Object.hasOwn(detailParams,target))?detailPath(target,profile):target==='explore'?discoverPath():location.pathname+'#'+target;
history.replaceState(historyEntry(0,page,profileId,navigationParent),'',pagePath(page,profileId));
history.pushState(historyEntry(historyIndex,page,profileId,navigationParent),'',pagePath(page,profileId));

async function navigate(target, profile, {fromHistory=false,parent}={}) {
  if (recording) return false;
  if(page==='outfits'&&target!=='outfits'&&wardrobeDraft){if(!confirm('Discard your unsaved outfit draft?'))return false;wardrobeDraft=undefined;}
  if(page==='explore'&&target!=='explore')discover.scroll=window.scrollY;
  const nextParent=fromHistory&&primaryPages.includes(parent)?parent:parentPage(target,profile,navigationParent);
  if(!fromHistory&&(target!==page||profile!==profileId))history.pushState(historyEntry(++historyIndex,target,profile,nextParent),'',pagePath(target,profile));
  navigationParent=nextParent;
  profileReturnPage=undefined;
  if(target!==page){tryItem=undefined;draftShop=false;shopThumbs.stop();}
  if(target==='studio'){includePet=false;petCapture={...defaultPetCapture};}
  if(target!=='profile'){profileEditing=false;tryItem=undefined;profileTurn=0;profileResize?.disconnect();profileMcpInfo=null;}
  else if(!profile||profile===state?.me?.id){profileEditing=false;profileFraming='auto';profileZoom=1;profilePan={x:0,y:0};profileControlsVisible=true;}
  if(target==='brand'){brandPanel='collection';brandFilter='All';brandPage=1;brandSort='newest';showRetired=false;}
  page = target;
  profileId = profile;
  search = '';
  if(target!=='explore')window.scrollTo(0,0);
  await refresh();
  if(target==='outfits' && page==='outfits'){if(wardrobeView==='My items')void loadCloset();outfitsLoaded=false;renderOutfits();await loadOutfits();if(page==='outfits')renderOutfits();}
  if(target==='explore')window.scrollTo(0,discover.scroll);
  main.focus({ preventScroll: true });
  return true;
}

window.addEventListener('popstate',async event=>{
  if(restoringHistory){restoringHistory=false;return;}
  const entry=event.state;
  if(entry?.influencaSession!==historySession)return;
  const restore=()=>{restoringHistory=true;history.go(historyIndex-entry.index);};
  if(recording||submitting||creating||outfitBusy||(lookWriting&&!profileEdits.busy)){restore();return;}
  if(dialog.open){
    if(!draft?.wizard&&dialog.querySelector('form')&&!confirm('Discard unsaved changes and close this dialog?')){restore();return;}
    dialog.close();restore();return;
  }
  if(profileEdits.busy)await profileEdits.wait();
  try{
    if(await navigate(entry.page,entry.profile,{fromHistory:true,parent:entry.parent}))historyIndex=entry.index;
    else restore();
  }catch(error){announce(error.message);restore();}
});

const profileFor = id => state.profiles.find(person => person.id === id);
const initials = name => name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('');
function avatar(person, extra = '') {
  if(person.profile_picture)return `<span class="avatar ${extra}" ${avatarAttributes(person.profile_picture,person.profile_picture_photo)}>${esc(initials(person.name))}</span>`;
  const art = demoArt[person.id];
  if (art) return '<span class="avatar ' + extra + '"><img src="/art/' + art + '" alt=""></span>';
  return '<span class="avatar ' + extra + '">' + esc(initials(person.name)) + '</span>';
}

const avatarCache=new Map(),avatarPending=new Map(),pickerRecipes=new Map();let avatarObserver;
const avatarKey=(id,photo)=>photo==null?id:id+':'+photo;
const avatarAttributes=(id,photo)=>`data-avatar-post="${esc(id)}"${photo==null?'':` data-avatar-photo="${photo}"`}`;
const avatarElementKey=el=>avatarKey(el.dataset.avatarPost,el.dataset.avatarPhoto);
const pictureSelected=(id,photo=null)=>state.me.profile_picture===id&&(state.me.profile_picture_photo??(photo===0?0:null))===photo;
function avatarData(id,photoIndex,recipe){
 const key=avatarKey(id,photoIndex);
 if(avatarCache.has(key))return Promise.resolve(avatarCache.get(key));if(avatarPending.has(key))return avatarPending.get(key);
 const task=(async()=>{
  let photo=recipe;
  if(!photo){
   const result=await api('avatar?post='+encodeURIComponent(id));
   if((result.photo??null)!==photoIndex)return null;
   photo=result.recipe;
  }
  if(!photo?.look||!photo.shot)return null;
  await loadRenderer();
  const source=document.createElement('canvas');source.width=240;source.height=300;drawPhoto(source,storedPhotoLook(photo.look),0,photo.shot,photo.style);
  const out=document.createElement('canvas');out.width=out.height=144;const frame=photo.shot.frame??0,side=source.width*(frame===2?.88:frame===1?.48:.62),top=frame===2?5:frame===1?source.height*.15:source.height*.065;
  out.getContext('2d').drawImage(source,(source.width-side)/2,top,side,side,0,0,144,144);const value=out.toDataURL('image/webp',.85);avatarCache.set(key,value);if(avatarCache.size>96)avatarCache.delete(avatarCache.keys().next().value);return value;
 })().catch(()=>null).finally(()=>avatarPending.delete(key));avatarPending.set(key,task);return task;
}
async function showAvatar(el){
 const id=el.dataset.avatarPost;
 if(!id)return;
 const photo=el.dataset.avatarPhoto===undefined?null:Number(el.dataset.avatarPhoto),key=avatarElementKey(el);
 const value=await avatarData(id,photo,pickerRecipes.get(key));
 if(!value||!el.isConnected||avatarElementKey(el)!==key)return;
 const image=document.createElement('img');image.alt='';image.src=value;el.replaceChildren(image);
}
function paintAvatars(){avatarObserver?.disconnect();const elements=document.querySelectorAll('[data-avatar-post]');avatarObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){avatarObserver?.unobserve(e.target);void showAvatar(e.target);}}):null;for(const el of elements){if(avatarCache.has(avatarElementKey(el)))void showAvatar(el);else if(avatarObserver)avatarObserver.observe(el);else void showAvatar(el);}}
let pictureOffset=0;
async function showProfilePictures(offset=0){
 const result=await api('own-post-pictures?offset='+offset);
 pictureOffset=offset;pickerRecipes.clear();
 const choices=result.posts.flatMap(post=>{
  const photos=post.recipe.photos??[post.recipe];
  return photos.map((recipe,index)=>{
   const photo=post.recipe.photos?index:null;
   pickerRecipes.set(avatarKey(post.id,photo),recipe);
   const title=photo===null?post.caption:post.caption+' · '+t('Photo')+' '+(photo+1);
   return `<button class="profile-picture-choice" data-action="use-profile-picture" data-id="${esc(post.id)}" ${photo===null?'':`data-photo="${photo}"`} aria-pressed="${pictureSelected(post.id,photo)}" aria-label="${esc(t('Use as profile picture')+' '+title)}"><span class="profile-picture-thumb" ${avatarAttributes(post.id,photo)}></span><small>${esc(title)}</small></button>`;
  });
 }).join('');
 modal('Profile picture',`<div class="picture-picker"><p class="muted">Choose one of your own photos or clips.</p>${choices?`<div class="picture-picker-grid">${choices}</div>`:'<p class="empty">Make a post in Studio first.</p>'}<div class="profile-picture-actions">${offset>0?`<button class="secondary" data-action="picture-more" data-id="${Math.max(0,offset-24)}">Previous</button>`:''}${result.next!==null?`<button class="secondary" data-action="picture-more" data-id="${result.next}">Next</button>`:''}${state.me.profile_picture?'<button class="secondary" data-action="clear-profile-picture">Remove profile picture</button>':''}</div></div>`);paintAvatars();
}
function followButton(person) {
  if (person.id === state.me.id) return '';
  return `<button class="follow ${person.followed ? 'following' : ''}" data-action="follow" data-id="${esc(person.id)}" aria-pressed="${Boolean(person.followed)}" aria-label="${t(person.followed?'Unfollow':'Follow')}">${person.followed ? '✓' : t('Follow')}</button>`;
}

function creatorRow(person) {
  return `<div class="creator-row"><button class="person" data-action="person" data-id="${esc(person.id)}">${avatar(person)}<span><strong>${esc(person.name)}</strong><small>@${esc(person.handle)}</small></span></button>${followButton(person)}</div>`;
}

function renderContextTabs(){
 const tabs=navigation.querySelector('#context-tabs');
 if(!tabs)return;
 let label,entries=[];
 if(page==='outfits'&&!wardrobeDraft){
  label='Wardrobe sections';
  entries=[['wardrobe-view','My items','Items',!draftShop&&wardrobeView==='My items'],
    ['wardrobe-view','My outfits','Outfits',!draftShop&&wardrobeView==='My outfits'],['wardrobe-shop','Shop','Shop',draftShop]];
 }else if(page==='explore'){
  label='Discover sections';
  entries=Object.entries(discoverCategories).map(([id,name])=>['discover-tab',id,name,discover.category===id]);
 }else if(page==='studio'||page==='star'||page==='runway'){
  label='Studio sections';
  entries=[['page','studio','Studio',page==='studio'],['page','star','Briefs',page==='star'],['page','runway','Runway',page==='runway'],['studio-drafts','drafts','Drafts',false]];
 }else if((page==='profile'&&profileOwn()&&!editorActive())||['saved','heart','pet'].includes(page)){
  label='Profile sections';
  entries=[['page','profile','Posts',page==='profile'],['page','saved','Saved',page==='saved'],['page','heart','Activity',page==='heart'],['page','pet','Pet',page==='pet']];
 }
 tabs.hidden=!mobileContext.matches||!entries.length;
 if(tabs.hidden){tabs.replaceChildren();return;}
 tabs.setAttribute('aria-label',t(label));
 const focused=tabs.contains(document.activeElement)?document.activeElement.dataset.id:null;
 tabs.innerHTML=entries.map(([action,id,name,active])=>`<button type="button" data-action="${action}" data-id="${esc(id)}" aria-pressed="${Boolean(active)}">${esc(t(name))}</button>`).join('');
 if(focused)tabs.querySelector('[data-id="'+CSS.escape(focused)+'"]')?.focus({preventScroll:true});
}

function updateNavigationSelection(){
  const selected=mobileContext.matches?navigationParent:page;
  for(const button of navigation.querySelectorAll('nav button[data-id]')){
    if(button.dataset.id===selected)button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  }
}
function renderChrome() {
  navigation.innerHTML = `<div class="nav-inner">
    <button class="brand" data-action="page" data-id="home">${icon('star')}<span>influenca<span class="brand-dot">.</span></span></button>
    <div id="context-tabs" role="group" hidden></div>
    ${page==='home'?'<button class="header-refresh" data-action="feed-refresh" aria-label="Refresh feed" title="Refresh feed">&#8635;</button>':''}
    <nav aria-label="Main navigation">${menu.map(([key, title]) => `<button data-action="page" data-id="${key}" aria-label="${t(title)}">${icon(key)}<span>${title}</span></button>`).join('')}</nav>
    <button class="primary create" data-action="page" data-id="studio">${icon('plus')} Create a post</button>
    <button class="identity person" data-action="page" data-id="profile">${avatar(state.me)}<span><strong>${esc(state.me.name)}</strong><small>@${esc(state.me.handle)}</small></span></button>
  </div>`;
  updateNavigationSelection();
  const suggestions = state.profiles.filter(person => person.id !== state.me.id && !person.followed).slice(0, 3);
  right.innerHTML = `<div class="right-inner">
    <section class="prompt"><h2>${esc(state.brief.title)}</h2><p>${esc(state.brief.description)}</p><button data-action="page" data-id="star">View the brief ${icon('arrow')}</button></section>
    <section class="career-mini"><span>${esc(state.me.tier)}</span><b>${state.me.points} <small>career points</small></b></section>
    <section class="suggested"><div class="section-title"><h2>Find your people</h2><button data-action="page" data-id="explore">See all</button></div>
    ${suggestions.length ? suggestions.map(creatorRow).join('') : '<p class="muted">You’re following everyone here.</p>'}</section>
  </div>`;
}

function postPager() {
  return state.nextPostCursor ? '<div class="post-pager"><button class="secondary" data-action="more-posts">Load more posts</button></div>' : '';
}

async function loadMorePosts(button) {
  if (button.getAttribute('aria-disabled') === 'true' || !state.nextPostCursor) return;
  const params = new URLSearchParams({page:page==='home'?'following':page,cursor:state.nextPostCursor});
  if (profileId) params.set('profile',profileId);
  const version = refreshVersion, feedGeneration=feedVersion;
  const pager = button.parentElement;
  const controller=page==='home'?new AbortController():null;
  if(controller)feedPageRequest=controller;
  button.setAttribute('aria-disabled','true');
  button.textContent = t('Loading posts…');
  try {
    const next = page==='home' ? await api('feed?after='+encodeURIComponent(state.nextPostCursor),{signal:controller.signal}) : await api('posts?' + params);
    if(page==='home')next.nextPostCursor=next.nextCursor;
    if (version !== refreshVersion || (page==='home' && feedGeneration!==feedVersion) || !button.isConnected) return;
    const seen = new Set(state.posts.map(post=>post.id));
    const added = next.posts.filter(post=>!seen.has(post.id)&&seen.add(post.id));
    state.posts.push(...added);
    state.nextPostCursor = next.nextPostCursor;
    const batch = document.createElement('div');
    batch.innerHTML = added.map(postCard).join('');
    localize(batch);
    const first = batch.firstElementChild;
    const canvases = batch.querySelectorAll('canvas[data-recipe]');
    pager.before(...batch.children);
    if (first && document.activeElement===button) {
      first.tabIndex = -1;
      first.focus({preventScroll:true});
      first.scrollIntoView({block:'nearest'});
    }
    if (!state.nextPostCursor) pager.remove();
    for (const canvas of canvases) observeRecipe(canvas);
    paintAvatars();
    if(page==='home')productThumbs.start(main);
  } catch (error) {
    if (error.name!=='AbortError' && version === refreshVersion && button.isConnected) announce(error.message);
  } finally {
    if(feedPageRequest===controller)feedPageRequest=null;
    if (button.isConnected) {
      button.removeAttribute('aria-disabled');
      button.textContent = t('Load more posts');
    }
  }
}

function postCard(post) {
  if(post.kind==='external')return renderExternalRecommendation(post);
  if(post.kind==='brand')return `<article class="post brand-feed-post" data-post="${esc(post.id)}"><div class="post-header"><button class="subtle" data-action="brand" data-id="${esc(post.item.brand)}">${esc(post.brandName)}</button><span class="feed-attribution">New release</span></div><button class="brand-feed-link" data-action="try-brand-item" data-id="${esc(post.item.id)}">${productThumb(post.item)}<strong>${esc(post.item.name)}</strong><span class="brand-feed-cta">${t('Try on')} →</span></button></article>`;
  const person = profileFor(post.author) ?? { id: post.author, name: post.name, handle: post.handle };
  const visual = post.artwork ? `<img src="/art/${esc(post.artwork)}" alt="Fashion editorial" loading="lazy">`
    : post.recipe ? `<div class="recipe-media"><canvas data-recipe="${esc(post.id)}" width="${post.recipe.style?.finish==='Magazine finish'?720:540}" height="${post.recipe.style?.finish==='Magazine finish'?896:672}" aria-label="${post.recipe.kind==='clip'?'Fashion clip':'Fashion photo'}"></canvas>${post.recipe.kind==='clip'?`<button class="recipe-play secondary" data-action="play-recipe" data-id="${esc(post.id)}" aria-label="${esc(t('Play clip'))}">${icon('play')}</button>`:''}</div>`
    : '<p class="empty">Photo unavailable.</p>';
  return `<article class="post" data-post="${esc(post.id)}">
    <div class="post-header"><button class="person" data-action="person" data-id="${esc(post.author)}">${avatar(person)}<span><strong>${esc(post.name)}</strong><small>${esc(t(post.location || '@' + post.handle))}${post.suggested?` · ${t('Trending creator')} · ${person.followers} ${t(person.followers===1?'follower':'followers')}`:''}</small></span></button>
    ${post.suggested?followButton(person):''}${post.brief_score !== null && post.brief_score !== undefined ? `<span class="score-chip">${post.brief_score}/100 · BRIEF</span>` : ''}${post.author === state.me.id ? `<button class="subtle" data-action="delete" data-id="${esc(post.id)}">Delete</button>` : ''}</div>
    <div class="post-media ${post.recipe?.photos?.length?'has-carousel':''}">${visual}${post.recipe?.photos?.length?`<div class="carousel-controls" aria-label="Photo navigation"><button data-action="carousel-previous" data-id="${esc(post.id)}" aria-label="${esc(t('Previous photo'))}">&lt;</button>${post.recipe.photos.map((_,index)=>`<button data-action="carousel-page" data-id="${esc(post.id)}" data-page="${index}" aria-label="${esc(t('Photo'))} ${index+1}" aria-pressed="${index===0}"><span aria-hidden="true"></span></button>`).join('')}<button data-action="carousel-next" data-id="${esc(post.id)}" aria-label="${esc(t('Next photo'))}">&gt;</button></div>`:''}</div>
    <div class="post-body">
      <div class="post-actions">
        <button class="icon-button like" data-action="like" data-id="${esc(post.id)}" aria-pressed="${Boolean(post.liked)}" aria-label="Like post">${icon('heart')}</button><b class="like-count">${post.likes}</b>
        <button class="icon-button" data-action="comments" data-id="${esc(post.id)}" aria-label="View comments">${icon('comment')}</button><span data-comment-count>${post.comments.length}</span>
        ${page==='post'&&post.id===profileId?`<button class="icon-button post-link" data-action="copy-post-link" data-id="${esc(post.id)}" aria-label="${t('Copy post link')}">${icon('link')}</button>`:`<a class="icon-button post-link" data-post-link="${esc(post.id)}" href="${esc(postPath(post.id))}" aria-label="${t('Open post')}">${icon('link')}</a>`}
        ${post.author===state.me.id&&post.recipe?`<button class="icon-button" data-action="use-profile-picture" data-id="${esc(post.id)}" aria-label="${t('Use as profile picture')}" title="${t('Use as profile picture')}" aria-pressed="${pictureSelected(post.id,post.recipe.photos?.length?0:null)}">${icon('profile')}</button>`:''}<button class="icon-button save" data-action="save" data-id="${esc(post.id)}" aria-pressed="${Boolean(post.saved)}" aria-label="Save post">${icon('saved')}</button>
      </div>
      ${post.caption ? `<p><strong>@${esc(post.handle)}</strong> ${esc(post.caption)}</p>` : ''}
      ${post.recipe?.tags?.length||post.recipe?.venue?`<div class="creation-tags">${(post.recipe.tags??[]).map(tag=>`<button data-action="tagged-wardrobe-item" data-id="${esc(tag.id)}" data-post-id="${esc(post.id)}" data-tag-title="${esc(tag.name)}" data-tag-brand="${esc(tag.brandName)}">#${esc(tag.brandName)} · ${esc(tag.name)}</button>`).join('')}${post.recipe.venue?`<button data-action="venue" data-id="${esc(post.recipe.venue.id)}">📍 ${esc(post.recipe.venue.name)}</button>`:''}</div>`:''}

    </div>
  </article>`;
}

let recipeObserver,recipePlayback=0;
const recipeThumbnails=new Map(),visibleRecipes=new Set();
const recipeFrames=createFrameQueue(canvas=>{
  visibleRecipes.delete(canvas);
  recipeObserver?.unobserve(canvas);
  if(canvas.isConnected)showRecipe(canvas);
});
function stopRecipePreview(canvas){
  recipeObserver?.unobserve(canvas);
  visibleRecipes.delete(canvas);
  recipeFrames.remove(canvas);
}
function showRecipe(canvas,time=0) {
  const post=state.posts.find(p=>p.id===canvas.dataset.recipe);
  if(!post?.recipe)return;
  const index=Number(canvas.dataset.page)||0;
  const recipe=post.recipe.photos?.[index]??post.recipe;
  const {look,shot,style}=recipe;
  const key=JSON.stringify([post.id,index,canvas.width,canvas.height]);
  const cached=time===0&&recipeThumbnails.get(key);
  if(cached){
    canvas.getContext('2d').drawImage(cached,0,0);
    canvas.dataset.renderFinish=cached.dataset.renderFinish;
    recipeThumbnails.delete(key);
    recipeThumbnails.set(key,cached);
    return;
  }
  if(drawPhoto(canvas,storedPhotoLook(look),time,shot,style)&&time===0){
    const copy=document.createElement('canvas');
    copy.width=canvas.width;copy.height=canvas.height;
    copy.getContext('2d').drawImage(canvas,0,0);
    copy.dataset.renderFinish=canvas.dataset.renderFinish;
    recipeThumbnails.set(key,copy);
    if(recipeThumbnails.size>8)recipeThumbnails.delete(recipeThumbnails.keys().next().value);
  }
}
function setCarouselPage(id,index){const post=state.posts.find(p=>p.id===id),card=main.querySelector('[data-post="'+CSS.escape(id)+'"]'),canvas=card?.querySelector('canvas[data-recipe]'),count=post?.recipe?.photos?.length;if(!canvas||!count)return;const page=Math.max(0,Math.min(count-1,index));canvas.dataset.page=page;stopRecipePreview(canvas);showRecipe(canvas);for(const button of card.querySelectorAll('[data-action="carousel-page"]')){const selected=Number(button.dataset.page)===page;button.setAttribute('aria-pressed',String(selected));}canvas.setAttribute('aria-label',`Fashion photo ${page+1} of ${count}`);card.querySelector('[data-action=use-profile-picture]')?.setAttribute('aria-pressed',String(pictureSelected(id,page)));}
let carouselTouch;
main.addEventListener('touchstart',event=>{const canvas=event.target.closest('canvas[data-recipe]');if(canvas&&event.touches.length===1)carouselTouch={canvas,x:event.touches[0].clientX,y:event.touches[0].clientY};},{passive:true});
main.addEventListener('touchend',event=>{if(!carouselTouch||!event.changedTouches.length)return;const {canvas,x,y}=carouselTouch;carouselTouch=undefined;const dx=event.changedTouches[0].clientX-x,dy=event.changedTouches[0].clientY-y;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy))setCarouselPage(canvas.dataset.recipe,(Number(canvas.dataset.page)||0)+(dx<0?1:-1));},{passive:true});
function observeRecipe(canvas) {
  if (recipeObserver) recipeObserver.observe(canvas);
  else enqueueRecipe(canvas);
}
function enqueueRecipe(canvas){
  visibleRecipes.add(canvas);
  if(rendererModule||rendererUnavailable)recipeFrames.add(canvas);
  else void loadRenderer().then(()=>{if(visibleRecipes.has(canvas))recipeFrames.add(canvas);});
}
function paintRecipes() {
  recipePlayback++;recipeObserver?.disconnect();
  recipeFrames.clear();visibleRecipes.clear();
  const observer = typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
    if(recipeObserver!==observer)return;
    for(const {target,isIntersecting} of entries){
      if(isIntersecting)enqueueRecipe(target);
      else{visibleRecipes.delete(target);recipeFrames.remove(target);}
    }
  }, {rootMargin:'160px'}):null;
  recipeObserver=observer;
  for(const canvas of main.querySelectorAll('canvas[data-recipe]')) observeRecipe(canvas);
}
async function playRecipe(id) {
  const canvas=main.querySelector('canvas[data-recipe="'+CSS.escape(id)+'"]');
  if(!canvas)return;
  stopRecipePreview(canvas);
  const playback=++recipePlayback,start=performance.now();
  const shouldDraw=createFrameBudget();
  for(let time=0;time<2.6 && canvas.isConnected && playback===recipePlayback;) {
    const now=await new Promise(requestAnimationFrame);
    time=(now-start)/1000;
    if(playback!==recipePlayback||!canvas.isConnected)return;
    if(shouldDraw(now))showRecipe(canvas,time);
  }
  if(canvas.isConnected && playback===recipePlayback) showRecipe(canvas,0);
}
function heading(kicker,title,description=''){return `<header class="page-heading ${['brand','venue'].includes(page)?'compact-heading':'sr-only'}"><h1>${title}</h1></header>`;}

function render() {
  renderPage();
  for(const root of [navigation,right,main])localize(root);
  queueMicrotask(paintAvatars);
}
function renderPage() {
  if(page!=='outfits')releaseCurrentLookViewer();
  productThumbs.stop();
  venueThumbs.stop();
  document.body.classList.toggle('editing-look',Boolean(editorActive()));
  queueMicrotask(paintRecipes);
  renderChrome();
  renderContextTabs();
  if (page === 'outfits') return renderOutfits();
  if (page === 'pet') return renderPetPage();
  if (page === 'studio') return renderStudio();
  if (page === 'star') return renderBrief();
  if (page === 'runway') return renderRunway();
  if (page === 'explore') return renderExplore();
  if (page === 'item') return renderDiscoverItem();
  if (page === 'brand') return renderBrand();
  if (page === 'venue') return renderVenue();
  if (page === 'profile') return renderProfile();
  if (page === 'post') return renderPostDetail();
  if (page === 'heart') {
    const verbs = { follow: 'followed you', like: 'liked your post', comment: 'commented on your post' };
    const activity = state.activity.map(item => {
      const actor = profileFor(item.actor);
      return `<div class="activity-row"><button class="person" data-action="person" data-id="${esc(actor.id)}">${avatar(actor)}<span><strong>${esc(actor.name)}</strong><small>@${esc(actor.handle)}</small></span></button><p>${verbs[item.kind]}${item.message ? ` <span class="muted">“${esc(item.message)}”</span>` : ''}</p></div>`;
    });
    main.innerHTML = heading('YOUR COMMUNITY', 'Activity') + (activity.length ? '<section class="creator-list">' + activity.join('') + '</section>' : '<p class="empty">New follows, likes and comments will appear here.</p>');
    return;
  }
  if (page === 'saved') {
    main.innerHTML = heading('YOUR COLLECTION', 'Saved posts') + (state.posts.map(postCard).join('') || '<p class="empty">Save a photo or clip from your feed to find it here.</p>') + postPager();
    return;
  }
  main.innerHTML = `<div class="feed-tools"><span role="status" data-feed-status></span>${pendingFeed?'<button data-action="feed-new">Show new posts</button>':''}</div><section aria-label="Feed">${state.posts.map(postCard).join('') || '<p class="empty">No posts yet.</p>'}${postPager()}</section>`;
  productThumbs.start(main);

}

function renderPostDetail(){
  const post=state.posts.find(item=>item.id===profileId);
  if(!post){main.innerHTML=heading('','Post')+'<p class="empty">This post is unavailable.</p>';return;}
  const related=state.posts.filter(item=>item.id!==post.id);
  main.innerHTML=heading('','Post')+postCard(post)+(related.length?`<section aria-label="More from this creator"><h2>${t('More from this creator')}</h2>${related.map(postCard).join('')}</section>`:'');
}

const brandColors=['#ef9fc6','#bbaccf','#93bfaf','#c69f83','#9abbdf','#945f95','#b5b8bf'];
function productThumb(item,decorative=false){
 const colorKey=designColors[item.slot],color=item.design[colorKey]?clothes[colorKey][item.design[colorKey]][1]:clothes[item.slot][item.design[item.slot]][1];
 return `<canvas class="product-thumb" width="240" height="240" data-product-thumb="${esc(item.id)}" style="--product-color:${esc(color)}" ${decorative?'aria-hidden="true"':`aria-label="${esc(item.name)}"`}></canvas>`;
}
function productCard(item,showBrand=false,manage=false){
 return `<article class="product-card"><button class="product-view" data-action="try-brand-item" data-id="${esc(item.id)}">${productThumb(item)}<strong>${esc(item.name)}</strong><small>${esc(showBrand?(item.brandName??brandById(item.brand)?.name??''):(designCategoryLabels[item.slot]??item.slot))}</small></button><div class="product-actions"><button class="product-try" data-action="try-brand-item" data-id="${esc(item.id)}">${t('Try on')}</button><button class="product-collect" data-action="collect-brand-item" data-id="${esc(item.id)}" aria-pressed="${Boolean(item.collected)}" aria-label="${esc(t(item.collected?'Remove from collection':'Collect')+' '+item.name)}">${item.collected?'✓':icon('saved')}</button>${manage?`<details class="card-menu"><summary aria-label="Manage ${esc(item.name)}">&#8943;</summary><div><button data-action="retire-brand-item" data-id="${esc(item.id)}">${showRetired?'Restore':'Retire'}</button></div></details>`:''}</div></article>`;
}
const discoverCategories={items:'Items',creators:'Creators',brands:'Brands',venues:'Venues'};
const discoverOptions={items:Object.entries(designCategoryLabels),brands:brandStyles.map(style=>[style,style]),venues:[...venueStyles,'Community'].map(style=>[style,style])};
const discoverFilterLabels={items:'Item type',brands:'Brand style',venues:'Venue style'};
const detailLink=(target,id)=>`href="${esc(detailPath(target,id))}" data-discover-target="${target}" data-id="${esc(id)}"`;

function dropTitle(book){return [lookbookSeasons[book.season],lookbookThemes[book.theme],lookbookEndings[book.ending]].map(t).join(' ');}
function dropCards(books){return books.length?`<section class="lookbook-section"><h2>${t('Featured drops')}</h2><div class="lookbook-grid">${books.map(book=>`<article class="lookbook-card"><strong>${esc(book.brandName)}</strong><h3>${esc(dropTitle(book))}</h3><p>${book.items.length} ${t('Items')}</p><div><button data-action="try-lookbook" data-id="${esc(book.id)}">${t('Try look')}</button><button data-action="view-lookbook" data-id="${esc(book.id)}">${t('View drop')}</button></div></article>`).join('')}</div></section>`:'';}
function statsText(stats){return `<span>${t('Try-ons')}: ${stats.tryons}</span><span>${t('Collects')}: ${stats.collects}</span><span>${t('Current wears')}: ${stats.wears}</span><span>${t('Tagged posts')}: ${stats.posts}</span>`;}
function brandLookbookTools(){
 const books=brandInsights?.lookbooks??[],book=books.find(x=>x.id===editingLookbook);
 return `<section class="lookbook-section"><h2>${t('Brand Insights')}</h2><div class="lookbook-stats">${statsText(brandInsights?.totals??{tryons:0,collects:0,wears:0,posts:0})}</div><details><summary>${t('Item insights')}</summary>${(brandInsights?.items??[]).map(i=>`<div class="lookbook-stats"><strong>${esc(i.name)}</strong>${statsText(i.stats)}</div>`).join('')}</details><details><summary>${t('Drop insights')}</summary>${books.map(b=>`<div class="lookbook-stats"><strong>${esc(dropTitle(b))}</strong>${statsText(b.stats)}<button data-action="edit-lookbook" data-id="${esc(b.id)}">${t('Edit drop')}</button><button data-action="retire-lookbook" data-id="${esc(b.id)}" data-retired="${b.retired}">${t(b.retired?'Restore drop':'Retire drop')}</button></div>`).join('')}</details></section>
 <section class="lookbook-section"><h2>${t(book?'Edit drop':'Create drop')}</h2><p>${t('Choose 2-8 active items and one cover item per category.')}</p><form class="creation-form lookbook-form" data-create="lookbook"><label>${t('Season')}<select name="season">${selectOptions(lookbookSeasons,book?.season??0)}</select></label><label>${t('Theme')}<select name="theme">${selectOptions(lookbookThemes,book?.theme??0)}</select></label><label>${t('Drop type')}<select name="ending">${selectOptions(lookbookEndings,book?.ending??0)}</select></label><fieldset><legend>${t('Drop items')}</legend>${lookbookItems.map(item=>`<label><input type="checkbox" name="items" value="${esc(item.id)}" ${book?.items.some(x=>x.id===item.id)?'checked':''}>${esc(item.name)} - ${esc(t(designCategoryLabels[item.slot]))}</label>`).join('')}</fieldset><fieldset><legend>${t('Cover look')}</legend>${lookbookItems.map(item=>`<label><input type="checkbox" name="cover" value="${esc(item.id)}" ${book?.cover.includes(item.id)?'checked':''}>${esc(item.name)} - ${esc(t(designCategoryLabels[item.slot]))}</label>`).join('')}</fieldset><button class="primary" ${lookbookItems.length<2||(!book&&books.length>=lookbookLimit)?'disabled':''}>${t('Save drop')}</button>${book?`<button type="button" data-action="cancel-lookbook">${t('Cancel')}</button>`:''}</form></section>`;
}
function renderExplore() {
  renderContextTabs();
  const {category,q,brand,sort,filter}=discover;
  const tabs=Object.entries(discoverCategories).map(([value,label])=>`<button type="button" data-action="discover-tab" data-id="${value}" aria-pressed="${value===category}">${t(label)}</button>`).join('');
  const options=discoverOptions[category];
  const filterControl=options?`<label>${t(discoverFilterLabels[category])}<select name="filter" data-discover-select><option value="">${t('All')}</option>${options.map(([value,label])=>`<option value="${esc(value)}" ${value===filter?'selected':''}>${esc(t(label))}</option>`).join('')}</select></label>`:'';
  main.innerHTML=heading('','Discover')+`<section class="discover-catalogue">
    <form role="search" data-discover-search aria-label="${t('Discover search')}">
      <div class="discover-search-row"><div class="discover-search-field"><label class="sr-only" for="discover-query">${t('Search Discover')}</label><input id="discover-query" type="search" name="q" value="${esc(q)}" maxlength="80" placeholder="${t('Search Discover')}" autocomplete="off" spellcheck="false"><button type="button" class="discover-clear" data-action="discover-clear" aria-label="${t('Clear search')}">${icon('x')}</button></div><button class="discover-submit" type="submit" aria-label="${t('Search')}">${icon('search')}</button></div>
      <div class="discover-tabs" aria-label="${t('Discover sections')}">${tabs}</div>
      <div class="discover-filter-strip"><button type="button" data-action="discover-filters" aria-expanded="false" aria-controls="discover-filters">${t('Filters')} <span data-filter-count>${Number(Boolean(filter))+Number(Boolean(category==='items'&&brand))}</span></button><label class="discover-sort"><span class="sr-only">${t('Sort by')}</span><select name="sort" data-discover-select><option value="recent" ${sort==='recent'?'selected':''}>${t('Recent')}</option><option value="name" ${sort==='name'?'selected':''}>${t('Name A–Z')}</option></select></label></div><div class="discover-filters" id="discover-filters">${filterControl}
      ${category==='items'?`<label>${t('Brand')}<input type="text" name="brand" value="${esc(brand)}" placeholder="${t('Any brand')}" maxlength="80" autocomplete="off"></label>`:''}</div>
    </form>
    ${category==='brands'?dropCards(featuredLookbooks):''}
    <p class="sr-only" role="status" data-discover-status></p><div data-discover-results></div>
  </section>`;
  if(!discover.loaded&&!discover.loading) void searchDiscover();
  else renderDiscoverResults();
}

function renderDiscoverResults() {
  const root=main.querySelector('[data-discover-results]');
  if(!root||page!=='explore')return;
  const {category,records,loading,error,nextCursor}=discover;
  const cards=records.map(record=>{
    if(category==='items')return `<article class="product-card"><a class="product-view" ${detailLink('item',record.id)}>${productThumb(record,true)}<strong>${esc(record.name)}</strong><small>${esc(record.brandName)}</small></a></article>`;
    if(category==='creators')return `<a class="discover-creator-card" ${detailLink('profile',record.id)}>${avatar(record,'large')}<strong>${esc(record.name)}</strong><small>@${esc(record.handle)}</small></a>`;
    if(category==='brands')return `<a class="brand-directory-card" ${detailLink('brand',record.id)}>${record.item?productThumb(record.item,true):`<span class="brand-logo" aria-hidden="true" style="--brand-color:${brandColors[record.style]??'#ef9fc6'}">${esc(initials(record.name))}</span>`}<strong>${esc(record.name)}</strong><small>${record.count} ${t('Items')} · ${t(brandStyles[record.style])}</small></a>`;
    return venueCard(record,`<a ${detailLink('venue',record.id)} class="creation-card">`,'</a>');
  }).join('');
  const className={items:'product-grid',creators:'discover-creator-grid',brands:'brand-directory',venues:'creative-grid venue-gallery'}[category];
  root.setAttribute('aria-busy',String(loading));
  root.innerHTML=(cards?`<div class="${className}">${cards}</div>`:'')+`
    ${loading?`<p class="${records.length?'discover-status':'empty'}">${t('Searching…')}</p>`:error?`<p class="empty">${t('Couldn’t load Discover results.')} <button type="button" class="secondary" data-action="discover-retry">${t('Try again')}</button></p>`:!records.length?`<p class="empty">${t('No results found.')}</p>`:''}
    ${nextCursor&&!loading&&!error?`<div class="discover-more"><button type="button" class="secondary" data-action="discover-more">${t('Show more')}</button></div>`:''}`;
  main.querySelector('[data-discover-status]').textContent=loading?t('Searching…'):error?t('Couldn’t load Discover results.'):!records.length?t('No results found.'):`${records.length} ${t('results shown')}`;
  productThumbs.start(root);
  venueThumbs.start(root);
  queueMicrotask(paintAvatars);
}

async function searchDiscover({append=false,focus=false}={}) {
  if(page==='explore')history.replaceState(history.state,'',discoverPath());
  const cursor=append?discover.nextCursor:null;
  if(append&&(!cursor||discover.loading))return;
  discoverRequest?.abort();
  const request=new AbortController(), previousLength=discover.records.length;
  discoverRequest=request;
  if(!append){discover.records=[];discover.nextCursor=null;}
  Object.assign(discover,{loading:true,error:false});
  renderDiscoverResults();
  const params=new URLSearchParams(Object.fromEntries(['category','q','brand','filter','sort'].filter(key=>discover[key]&&(key!=='brand'||discover.category==='items')).map(key=>[key,discover[key]])));
  if(cursor)params.set('cursor',cursor);
  try {
    const result=await api('discover?'+params,{signal:request.signal});
    if(request!==discoverRequest)return;
    const seen=new Set(discover.records.map(record=>record.id));
    discover.records.push(...result.records.filter(record=>!seen.has(record.id)));
    discover.nextCursor=result.nextCursor;
  } catch {
    if(request!==discoverRequest)return;
    discover.error=true;
  } finally {
    if(request===discoverRequest){
      Object.assign(discover,{loaded:true,loading:false});
      renderDiscoverResults();
      if(focus&&page==='explore'){
        const next=discover.error?main.querySelector('[data-action=discover-retry]'):main.querySelectorAll('[data-discover-results] a')[previousLength];
        next?.focus({preventScroll:true});
      }
    }
  }
}

function readDiscoverForm(form) {
  const values=new FormData(form);
  for(const key of ['q','brand','filter','sort'])if(values.has(key))discover[key]=values.get(key).trim();
  const count=form.querySelector('[data-filter-count]');if(count)count.textContent=Number(Boolean(discover.filter))+Number(Boolean(discover.category==='items'&&discover.brand));
}

function detailBack(){const target=navigationParent??'explore';const labels={home:'Feed',explore:'Discover',studio:'Studio',outfits:'Wardrobe',profile:'Profile'};return `<button class="subtle" data-action="page" data-id="${target}">&larr; ${t(labels[target]??'Discover')}</button>`;}
function renderDiscoverItem() {
  const item=state.discoverItem;
  const back=detailBack();
  if(!item){main.innerHTML=heading('','Item')+back+`<p class="empty">${t('Item unavailable.')}</p>`;return;}
  main.innerHTML=heading('',esc(item.name))+back+`<section class="discover-item-detail">
    ${productThumb(item,true)}<div><h2>${esc(item.name)}</h2><p><a ${detailLink('brand',item.brand)}>${esc(item.brandName)}</a></p>
      <div class="brand-try-actions"><button class="primary" data-action="try-brand-item" data-id="${esc(item.id)}">${t('Try on')}</button>
      <button class="secondary" data-action="collect-brand-item" data-id="${esc(item.id)}" aria-pressed="${Boolean(item.collected)}">${t(item.collected?'Remove from collection':'Collect')}</button></div></div>
  </section>`;
  productThumbs.start(main);

}
function nameForm(kind,value){
 const brand=kind==='brand',first=brand?brandWords:venueWords,last=brand?brandEndings:venueEndings;
 return `<div class="name-options"><label>First word<select name="first">${selectOptions(first,value?.first??0)}</select></label><label>Second word<select name="last">${selectOptions(last,value?.last??0)}</select></label>${brand?`<label>Collection style<select name="style">${selectOptions(brandStyles,value?.style??0)}</select></label>`:''}</div>`;
}
const productFocus={top:'upper',bottom:'full',shoes:'shoes',bag:'bag',glasses:'face',earrings:'face',necklace:'upper'};
function drawDesign(){
 const canvas=main.querySelector('#design-preview');if(!canvas||!designDraft)return;
 drawPhoto(canvas,{...look,...designDraft,scene:0,car:0},0,defaultShot,{previewTurn:profileTurn,profileFocus:productFocus[designSlot]});
}
function initDesign(slot){designSlot=slot;designDraft=Object.fromEntries(designSlots[slot].map(key=>[key,Object.hasOwn(shapeControls,key)?10:optionsForDesign(key)[0]?.index??0]));}
function brandDesignForm(){
 return `<section class="wardrobe design-section"><h2>${t('Design an item')}</h2><div class="profile-editor"><canvas id="design-preview" data-orbit="design" width="540" height="672" aria-label="Design preview"></canvas><form class="creation-form" data-create="item"><label>${t('Item')}<select data-design-slot>${Object.keys(designSlots).map(slot=>`<option value="${slot}" ${designSlot===slot?'selected':''}>${t(designCategoryLabels[slot])}</option>`).join('')}</select></label>${designSlots[designSlot].filter(key=>!Object.hasOwn(shapeControls,key)).map(key=>`<label>${t(lookLabels[key]??key)}<select data-design-key="${key}">${optionsForDesign(key).map(o=>`<option value="${o.index}" ${designDraft[key]===o.index?'selected':''}>${esc(t(o.label))}</option>`).join('')}</select></label>`).join('')}${shapeSliders(Object.fromEntries(designSlots[designSlot].filter(key=>Object.hasOwn(shapeControls,key)).map(key=>[key,shapeControls[key]])),designDraft,'data-design-range')}<button class="primary">${t('Publish item')}</button></form></div></section>`;
}
function brandCatalogGrid(brand,mine){
 const filters=`<div class="brand-filters" aria-label="Collection categories">${['All',...Object.keys(designCategoryLabels)].map(slot=>`<button data-action="brand-filter" data-id="${slot}" aria-pressed="${brandFilter===slot}">${t(slot==='All'?'All':designCategoryLabels[slot])}</button>`).join('')}</div>`;
 const sort=`<label>Sort <select data-brand-sort><option value="newest" ${brandSort==='newest'?'selected':''}>Newest</option><option value="oldest" ${brandSort==='oldest'?'selected':''}>Oldest</option><option value="category" ${brandSort==='category'?'selected':''}>Category</option></select></label>`;
 const toggle=mine?`<button class="secondary" data-action="brand-retired">${showRetired?'Show active':'Manage retired'}</button>`:'';
 const cards=brand.items.map(item=>productCard(item,false,mine)).join('');
 return `${filters}${sort}${toggle}<div class="product-grid">${cards}</div>${brand.items.length?'':`<p class="empty">${t('No items yet.')}</p>`}<div class="brand-owner-tools"><button class="secondary" data-action="brand-prev" ${brandPage<=1?'disabled':''}>Previous</button><span>Page ${brandPage} / ${Math.max(1,brandPageData.totalPages)}</span><button class="secondary" data-action="brand-next" ${brandPage>=brandPageData.totalPages?'disabled':''}>Next</button></div>`;
}
function renderBrand(){
 productThumbs.stop();const brand=profileId?brandById(profileId):ownBrand();
 if(profileId&&!brand){main.innerHTML=heading('','Brand unavailable');return;}
 const mine=!brand||brand.mine;if(!designDraft)initDesign('top');
 const title=brand?esc(brand.name):t('Create brand');
 const ownerTools=mine&&brand?`<div class="brand-owner-tools"><button class="secondary" data-action="brand-panel" data-id="${brandPanel==='edit'?'collection':'edit'}">${t(brandPanel==='edit'?'Back to collection':'Edit brand')}</button>${brand.count<collectionLimit?`<button class="primary" data-action="brand-panel" data-id="${brandPanel==='design'?'collection':'design'}">${t(brandPanel==='design'?'Back to collection':'Design item')}</button>`:''}</div>`:'';
 main.innerHTML=`<div class="brand-shop">${detailBack()}<header class="brand-hero" style="--brand-color:${brandColors[brand?.style]??'#ef9fc6'}"><span class="brand-monogram">${brand?esc(initials(brand.name)):'✦'}</span><div><h1>${title}</h1><p>${brand?`${t(brandStyles[brand.style])} · ${brand.count} ${t('Items')}`:t('Your fashion label')}</p></div></header>${ownerTools}
 ${brand&&mine?brandLookbookTools():brand?dropCards(featuredLookbooks):''}
 ${mine&&(!brand||brandPanel==='edit')?`<form class="creation-form brand-edit-form" data-create="brand">${nameForm('brand',brand)}<button class="primary">${t(brand?'Save brand':'Create brand')}</button></form>`:''}
 ${brand&&brandPanel==='design'&&mine&&brand.count<collectionLimit?brandDesignForm():brand?`<div class="section-title"><h2>${t('Collection')}</h2><span>${mine?`${brand.count}/${collectionLimit}`:`${brand.count} ${t('Items')}`}</span></div>${brandCatalogGrid(brand,mine)}`:''}</div>`;
 localize(main);if(brandPanel==='design')drawDesign();else productThumbs.start(main);
}
const venueLighting = {'Art Deco':'Jewel-tone lighting',Japanese:'Soft window light',Parisian:'Open-air daylight',Victorian:'Warm chandelier light'};
function venueCard(venue,open,close){
 return `${open}
  <canvas class="venue-thumb" data-venue-thumb="${esc(venue.id)}" width="216" height="152" aria-hidden="true"></canvas>
  <strong>${esc(venue.name)}</strong>
  ${venue.category?`<small>${esc(t(venue.category))}${venueLighting[venue.theme]?' · '+esc(t(venueLighting[venue.theme])):''}</small>`:''}
 ${close}`;
}
function venueCards(venues, action){
 return `<div class="creative-grid venue-gallery">${venues.map(venue=>venueCard(venue,`<button type="button" class="creation-card" data-action="${action}" data-id="${esc(venue.id)}" ${action==='pick-venue'?`aria-pressed="${selectedVenue===venue.id}"`:''}>`,'</button>')).join('')}</div>`;
}
function showVenuePicker(){
 modal(t('Photo locations'),`<div data-venue-picker>${venueCards(catalog().venues,'pick-venue')}</div>`);
 venueThumbs.start(dialog);
}
function drawVenuePreview(){const canvas=main.querySelector('#venue-preview'),venue=profileId?venueById(profileId):ownVenue();if(!canvas||!venueDraft)return;drawPhoto(canvas,defaultLook,0,{...defaultShot,frame:1},{...(venue?.asset?{venueAsset:venue.asset}:{venue:venueDraft}),emptyVenue:true});}
function renderVenue(){
 const venue=profileId?venueById(profileId):ownVenue();
 if(profileId&&!venue){main.innerHTML=heading('','Venue unavailable');return;}
 const key=venue?.id??'new';
 if(venueDraftId!==key||!venueDraft){venueDraft={...defaultVenue,...venue?.design};venueDraftId=key;}
 const mine=false;
 main.innerHTML=heading('',venue?esc(venue.name):t('Venue unavailable'))+`${detailBack()}
 <section class="wardrobe venue-builder"><canvas id="venue-preview" width="720" height="650" aria-label="Venue preview"></canvas>
 ${venue?`<button class="primary" data-action="visit-venue" data-id="${esc(venue.id)}">${t('Visit & take photos')}</button>`:''}
 ${mine?`<form class="creation-form" data-create="venue">${nameForm('venue',venue)}<div class="venue-controls">${Object.entries(venueOptions).map(([key,options])=>`<label>${t(venueLabels[key])}<select data-venue-key="${key}">${selectOptions(options,venueDraft[key])}</select></label>`).join('')}</div><button class="primary">${t(venue?'Save venue':'Publish venue')}</button></form>`:''}</section>`;
 drawVenuePreview();
}
const venueLabels={wall:'Walls',floor:'Floor',furniture:'Furniture',decor:'Decor',lighting:'Lighting',counter:'Counter',layout:'Layout'};

function renderProfile() {
  const person=profileFor(profileId??state.me.id);profileResize?.disconnect();
  if(!person){document.body.classList.remove('editing-look');main.innerHTML=heading('CREATORS','Profile unavailable');return;}
  const own=person.id===state.me.id;document.body.classList.toggle('editing-look',own&&profileEditing);
  if(own&&profileEditing){
    main.innerHTML=profileStyling();localize(main);updateProfileControls();const canvas=main.querySelector('#profile-avatar');
    if(typeof ResizeObserver==='function'){profileResize=new ResizeObserver(()=>queuePreview(drawProfileAvatar));profileResize.observe(canvas);}
    drawProfileAvatar();paintOutfitThumbnails();if(wardrobeGroup==='Shop')shopThumbs.start(main);void pollProfileMcp();return;
  }
  main.innerHTML=heading('CREATOR PROFILE',esc(person.name))+`<section class="profile-card">${avatar(person,'large')}<div><strong class="profile-name">${esc(person.name)}</strong><span class="profile-handle">@${esc(person.handle)}</span><p>${esc(person.bio)}</p><p class="profile-tier">${esc(t(person.tier))} · ${person.points} ${t('career points')}</p><div class="stats"><span><b>${person.post_count}</b> ${t(person.post_count===1?'post':'posts')}</span><button data-action="connections" data-id="followers"><b>${person.followers}</b> ${t(person.followers===1?'follower':'followers')}</button><button data-action="connections" data-id="following"><b>${person.following}</b> following</button></div></div>${own?`<div class="profile-actions"><button class="primary" data-action="profile-open">Edit character</button><button class="follow" data-action="edit">Edit profile</button><button class="follow" data-action="profile-pictures">Profile picture</button><button class="follow" data-action="edit-pet">Pet</button><button class="follow" data-action="profile-settings">${t('Settings')}</button></div>`:followButton(person)}</section>${own?`<div class="profile-creations"><button class="secondary" data-action="my-brand">${t(ownBrand()?'My brand':'Create brand')}</button></div>`:''}<h2 class="posts-title">Posts</h2>${state.posts.map(postCard).join('')||(own?`<div class="empty profile-empty"><p>${t('Your story starts here.')}</p><button class="secondary" data-action="profile-studio">${t('Open Studio')}</button></div>`:'<p class="empty">No posts yet.</p>')}${postPager()}`;
  if(person.runwayBadges?.length)main.querySelector('.profile-tier')?.insertAdjacentHTML('afterend',`<p>${person.runwayBadges.map(badge=>`🏆 ${esc(t(badge.position===1?'Runway winner':'Runway top three'))}`).join(' · ')}</p>`);
  queueMicrotask(paintRecipes);queueMicrotask(paintAvatars);localize(main);
}
function autoProfileFocus(){return wardrobeGroup==='Nails'?'hands':['Hair'].includes(wardrobeGroup)?'hair':['Face','Eyes','Brows','Lashes','Lower lashes','Nose','Mouth','Expression','Makeup','Eyeliner','Lips','Glasses','Jewelry'].includes(wardrobeGroup)?'face':wardrobeGroup==='Shoes'?'shoes':wardrobeGroup==='Bags'?'bag':wardrobeGroup==='Garments'||wardrobeGroup==='Details'?'upper':'full';}
function drawProfileAvatar(){
  const canvas=main.querySelector('#profile-avatar');if(!canvas||!editorActive())return;
  const actual=profileDraft??look,shown=tryItem?{...actual,...tryItem.design}:actual;
  const bounds=canvas.getBoundingClientRect(),ratio=Math.min(1.6,window.devicePixelRatio||1),w=Math.min(1400,Math.round(bounds.width*ratio)),h=Math.min(1400,Math.round(bounds.height*ratio));
  if(w>1&&h>1&&(canvas.width!==w||canvas.height!==h)){canvas.width=w;canvas.height=h;}
  const focus=profileFraming==='auto'?autoProfileFocus():profileFraming;
  drawPhoto(canvas,{...shown,scene:0,car:0},0,{...defaultShot},{filter:'Original',effect:'None',light:'Editorial',previewTurn:profileTurn,profileFocus:focus,profileZoom,profilePan});
  canvas.dataset.focus=focus;canvas.dataset.zoom=profileZoom.toFixed(2);canvas.dataset.panX=profilePan.x.toFixed(3);canvas.dataset.panY=profilePan.y.toFixed(3);
}
function nativePickerActive(){return matchMedia('(pointer: coarse)').matches&&document.activeElement?.matches('select')&&main.contains(document.activeElement);}
function updateProfileControls(){
 const shown=profileDraft??look;
 for(const slider of main.querySelectorAll('[data-shape-key]')){slider.value=shown[slider.dataset.shapeKey];slider.parentElement.querySelector('output').value=Number(slider.value)-10;}
 for(const option of main.querySelectorAll('[data-look-option]')){const key=option.dataset.lookKey;option.value=shown[key];}
 updateLookChoices(main,shown,clothes,t);
}
async function pollProfileMcp(){
 if(!editorActive()||document.hidden||mcpReading||lookWriting||recording||profileDraft||dragOrbit||profilePointers.size||nativePickerActive())return;
 mcpReading=true;const epoch=profileWriteEpoch,player=state.me.id;
 try{const next=await api('character-connect');if(!editorActive()||state.me.id!==player||epoch!==profileWriteEpoch||lookWriting||recording||profileDraft||dragOrbit||profilePointers.size||nativePickerActive())return;
 const linked=profileMcpInfo?.linked;profileMcpInfo=next;
 const button=main.querySelector('[data-action=mcp-panel]');if(button){button.textContent=t(next.linked?'MCP connected':'Connect MCP');button.classList.toggle('connected',next.linked);}
 if(next.linked&&!sameLook(next.look,look)){applyLook({...defaultLook,...next.look});updateProfileControls();drawProfileAvatar();}
 if(next.linked&&!linked&&dialog.open&&dialog.querySelector('[data-mcp-panel]'))showMcpPanel(next);
 }catch{}finally{mcpReading=false;}
}
function showMcpPanel(info=profileMcpInfo){
 const linked=!!info?.linked,code=pairingCode&&pairingCode.expires>Date.now()?pairingCode:null;
 modal('Connect MCP',`<div class="mcp-panel" data-mcp-panel><p class="muted">@${esc(state.me.handle)}</p>${linked?`<p>Connected to ChatGPT. Edits appear here live.</p><button class="secondary" data-action="mcp-disconnect">Disconnect MCP</button>`:code?`<p>Copy this one-time code into your ChatGPT conversation to connect your character.</p><textarea id="mcp-code" readonly aria-label="Connection code" data-no-translate>${esc(code.code)}</textarea><button class="primary" data-action="mcp-copy">Copy connection code</button><p class="muted">Expires in 10 minutes.</p><button class="secondary" data-action="mcp-code">Generate new code</button>`:`<p>Connect your own character so ChatGPT can adjust your look in real time. You can disconnect at any time.</p><button class="primary" data-action="mcp-code">Generate connection code</button>`}</div>`);
}
function localLooks(){
  try{const parsed=JSON.parse(localStorage.getItem('influenca.looks.'+state.me.id)||'[]');return Array.isArray(parsed)?parsed:[];}catch{return [];}
}
async function loadOutfits(){
 const owner=state.me.id,version=++outfitLoadVersion;outfitOwner=owner;
 try{const result=await api('outfits');if(state.me.id!==owner||version!==outfitLoadVersion)return;outfitLibrary=result.outfits;outfitsOnline=true;outfitLoadError=false;try{localStorage.setItem('influenca.outfits.cache.'+owner,JSON.stringify(outfitLibrary));}catch{}}
 catch(error){if(state.me.id!==owner||version!==outfitLoadVersion)return;try{const cached=JSON.parse(localStorage.getItem('influenca.outfits.cache.'+owner)||'[]');outfitLibrary=Array.isArray(cached)?cached:[];}catch{outfitLibrary=[];}outfitsOnline=false;outfitLoadError=Boolean(error.status)&&navigator.onLine;}
 outfitsLoaded=true;
}
async function saveOutfit(saved,extra={}){
 await write('outfits',{id:crypto.randomUUID(),name:'My look',look:saved,revision:0,...extra});
 await loadOutfits();
}
function showOutfit(id){
 const item=outfitLibrary.find(o=>o.id===id);if(!item)return;
 modal('Preview full look',`<canvas class="preview" id="outfit-preview" width="360" height="450" aria-label="Outfit preview"></canvas><p>Applying this look replaces your body, face, beauty and clothing settings.</p><button class="primary" data-action="apply-outfit" data-id="${esc(id)}" ${outfitsOnline?'':'disabled'}>Apply full look</button>`);
 drawPhoto(dialog.querySelector('#outfit-preview'),{...item.look,scene:0,car:0},0,defaultShot,{profileFocus:'full'});
}
function renderOutfits(){
 renderContextTabs();
 const disabled=outfitsOnline?'':'disabled';
 if(wardrobeDraft||draftShop){releaseCurrentLookViewer();renderWardrobeDraft();return;}
 const currentLook=main.querySelector('.wardrobe-current-look');
 const openOutfitMenu=main.querySelector('.outfit-card .card-menu[open] [data-action=post-outfit]')?.dataset.id;
 draftChoiceThumbs.stop();
 const cards=outfitLibrary.map(item=>`<article class="outfit-card">${outfitSelectMode?`<label class="outfit-select"><input type="checkbox" data-outfit-select="${esc(item.id)}" ${outfitSelected.has(item.id)?'checked':''}> Select ${esc(item.name)}</label>`:''}<button class="outfit-thumb" data-action="preview-outfit" data-id="${esc(item.id)}" aria-label="Preview ${esc(item.name)}"><canvas data-outfit-thumb="${esc(item.id)}" width="120" height="150" aria-hidden="true"></canvas></button><strong>${esc(item.name)}</strong><div class="outfit-actions"><button data-action="edit-wardrobe-draft" data-id="${esc(item.id)}" ${disabled}>Edit</button><details class="card-menu"><summary aria-label="Manage ${esc(item.name)}">&#8943;</summary><div><button data-action="wear-outfit" data-id="${esc(item.id)}" ${disabled}>Wear outfit</button><button data-action="post-outfit" data-id="${esc(item.id)}" ${disabled}>Post this outfit</button><button data-action="edit-outfit-name" data-id="${esc(item.id)}" ${disabled}>Rename</button><button data-action="duplicate-outfit" data-id="${esc(item.id)}" ${disabled}>Duplicate</button><button data-action="preview-outfit" data-id="${esc(item.id)}">Full look&#8230;</button><button data-action="remove-outfit" data-id="${esc(item.id)}" ${disabled}>Remove</button></div></details></div></article>`).join('');
 const items=closetPanel();
 main.innerHTML=`<section class="outfit-library"><h1 class="sr-only">Wardrobe</h1><div class="outfit-toolbar"><button data-action="wardrobe-view" data-id="My items" aria-pressed="${wardrobeView==='My items'}">My items</button><button data-action="wardrobe-view" data-id="My outfits" aria-pressed="${wardrobeView==='My outfits'}">My outfits</button><button class="primary" data-action="create-wardrobe-draft" ${disabled}>Create outfit</button><button data-action="wardrobe-shop">Shop</button></div><div class="wardrobe-layout"><section class="wardrobe-current-look"><h2>Current look</h2><canvas id="current-look-preview" aria-label="Your current character"></canvas><canvas data-current-look-fallback width="180" height="240" aria-label="Your current character in 2D" hidden></canvas><p data-current-look-error role="status" hidden></p><button data-action="current-look-retry" hidden>Retry 3D preview</button><button data-action="current-look-reset">Reset view</button></section><div class="wardrobe-items-panel">${wardrobeView==='My items'?items:`<p>${outfitsLoaded?(outfitsOnline?`${outfitLibrary.length} outfits saved`:"Offline. Reconnect to make changes."):'Loading your looks...'}</p><div class="outfit-toolbar"><button class="secondary" data-action="save-outfit" ${disabled}>Save current look</button><button class="secondary" data-action="reload-outfits">Refresh</button><button class="secondary" data-action="select-outfits" aria-pressed="${outfitSelectMode}">${outfitSelectMode?'Done selecting':'Select'}</button>${outfitSelectMode?`<button class="secondary" data-action="remove-selected-outfits" ${outfitSelected.size&&outfitsOnline?'':'disabled'}>${t('Delete selected')} (${outfitSelected.size})</button>`:''}</div><div class="outfit-grid">${cards|| (outfitsLoaded&&!outfitLoadError?'<p>No saved looks yet.</p>':'')}</div>`}</div></div></section>`;
 if(currentLook)main.querySelector('.wardrobe-current-look').replaceWith(currentLook);
 if(openOutfitMenu)main.querySelector(`[data-action=post-outfit][data-id="${CSS.escape(openOutfitMenu)}"]`)?.closest('.card-menu')?.setAttribute('open','');
 if(outfitsLoaded&&outfitLoadError&&wardrobeView==='My outfits')main.querySelector('.wardrobe-items-panel > p').textContent='Could not load your outfits. Showing cached looks; refresh to try again.';
 const legacy=localLooks().slice(0,6).filter(Boolean).length;
 if(wardrobeView==='My outfits'&&legacy)main.querySelector('[data-action=reload-outfits]').insertAdjacentHTML('beforebegin',`<button data-action="import-outfits" ${disabled}>Import ${legacy} device looks</button>`);

 localize(main);updateCurrentLookViewer();paintOutfitThumbnails();if(wardrobeView==='My items')closetThumbs.start(main);else closetThumbs.stop();
}
const draftChoiceThumbs=createProductThumbnails({attribute:'data-draft-thumb',datasetKey:'draftThumb',lookup:id=>{const [slot,value]=id.split(':');const index=Number(value);return clothes[slot]?.[index]?{slot,design:{[slot]:index}}:undefined;},render:drawBrandProduct});
function renderWardrobeDraft(){
 renderContextTabs();
 if(draftShop){draftChoiceThumbs.stop();main.innerHTML=`<section class="outfit-library wardrobe-shop"><h1>${t('Shop')}</h1><button data-action="shop-return" ${wardrobeDraft?'':'class="shop-back-wardrobe"'}>${t(wardrobeDraft?'Back to outfit':'Back to Wardrobe')}</button><canvas id="wardrobe-draft-preview" class="preview" width="360" height="450" aria-label="${esc(t('Try-on preview'))}"></canvas>${shopPanel()}</section>`;drawWardrobeDraft();localize(main);shopThumbs.start(main);return;}
 const keys=[...editorControls('Wardrobe',wardrobeCategory),...(wardrobeCategory==='Other'?['headwear']:[])];
 main.innerHTML=`<section class="outfit-library"><h1 class="sr-only">${wardrobeDraft.id?'Edit outfit':'Create outfit'}</h1><div class="draft-preview-sticky"><canvas id="wardrobe-draft-preview" class="preview" width="360" height="450" aria-label="Outfit draft preview"></canvas><div class="draft-zoom"><button data-action="wardrobe-zoom-out" aria-label="Zoom out">&#8722;</button><button data-action="wardrobe-zoom-in" aria-label="Zoom in">+</button></div></div><label>Category <select data-draft-category>${Object.keys(editorModes.Wardrobe).map(group=>`<option ${group===wardrobeCategory?'selected':''}>${esc(group)}</option>`).join('')}</select></label><div class="shape-sliders">${keys.map(key=>Object.hasOwn(shapeControls,key)?`<label>${esc(t(controlLabel(key)))} <input type="range" min="0" max="20" step="1" data-draft-key="${key}" value="${wardrobeDraft.look[key]}"></label>`:clothes[key]?`<label>${esc(t(controlLabel(key)))} <select data-draft-key="${key}">${clothes[key].map(([name],index)=>owned(key,index)?`<option value="${index}" ${wardrobeDraft.look[key]===index?'selected':''}>${esc(t(name))}</option>`:'').join('')}</select></label>`:'').join('')}</div><label>Name <select data-draft-name>${['My look','Everyday','Editorial','Party','Dreamy','Sporty'].map(name=>`<option ${name===wardrobeDraft.name?'selected':''}>${esc(name)}</option>`).join('')}</select></label><div class="outfit-toolbar draft-actions"><button data-action="cancel-wardrobe-draft">Cancel</button><button data-action="draft-shop">${t('Shop')}</button><button class="primary" data-action="save-wardrobe-draft">Save</button></div></section>`;
 for(const select of main.querySelectorAll('select[data-draft-key]')){
  const key=select.dataset.draftKey;
  const garment=['top','bottom','shoes','bag','glasses','earrings','necklace','headwear','accessory'].includes(key);
  const color=/Color$/.test(key);if(!garment&&!color)continue;
  select.parentElement.hidden=true;
  select.parentElement.insertAdjacentHTML('afterend',`<div class="draft-item-choices ${color?'draft-color-choices':''}" role="group" data-label="${esc(t(controlLabel(key)))}" aria-label="${esc(controlLabel(key))} choices">${[...select.options].map(option=>`<button type="button" data-action="draft-choice" data-key="${esc(key)}" data-id="${esc(option.value)}" aria-label="${esc(option.textContent)}" aria-pressed="${option.selected}">${garment?`<canvas data-draft-thumb="${esc(key)}:${esc(option.value)}" width="80" height="100"></canvas>`:`<i class="draft-swatch" style="background:${esc(clothes[key][Number(option.value)][1])}" aria-hidden="true"></i>`}<span>${esc(option.textContent)}</span></button>`).join('')}</div>`);
 }
 draftChoiceThumbs.start(main);
 const options=wardrobeBrandItems().filter(item=>keys.includes(item.slot));
 main.querySelector('.shape-sliders').insertAdjacentHTML('beforebegin',`<p data-draft-tag-notice ${wardrobeDraft.removedTags?'':'hidden'}>A brand tag was removed because its item no longer matches this draft or is no longer owned.</p>`);
 if(options.length)main.querySelector('.shape-sliders').insertAdjacentHTML('beforeend',`<label>Owned brand item <select data-draft-brand><option value="">Choose an item</option>${options.map(item=>`<option value="${esc(item.id)}">${esc(item.name)} · ${esc(item.brandName)}</option>`).join('')}</select></label>`);
 if(wardrobeDraft.id)main.querySelector('.outfit-toolbar:last-child').insertAdjacentHTML('beforeend','<button data-action="save-wardrobe-copy">Save as new</button>');
 if(!outfitsOnline){const message=outfitLoadError?'Your draft stays here. Refresh the wardrobe connection before saving.':'You are offline. Your draft stays here; reconnect before saving.';main.querySelector('.outfit-library h1').insertAdjacentHTML('afterend',`<p role="status">${esc(message)}</p>${outfitLoadError?'<button data-action="reload-outfits">Refresh</button>':''}`);for(const button of main.querySelectorAll('[data-action=save-wardrobe-draft],[data-action=save-wardrobe-copy]'))button.disabled=true;}
 drawWardrobeDraft();localize(main);
}
function drawWardrobeDraft(){const canvas=main.querySelector('#wardrobe-draft-preview');if(canvas)drawPhoto(canvas,{...(wardrobeDraft?.look??look),...(draftShop?tryItem?.design:{}),scene:0,car:0},0,defaultShot,{profileFocus:'full',profileZoom:wardrobeZoom});}
function tryOnItem(key,index){
  if(!shopCatalog.some(item=>item.key===key&&item.index===index))return false;
  tryItem=shopCatalog.find(item=>item.key===key&&item.index===index);
  if(page==='outfits'&&draftShop)renderWardrobeDraft();
  else {editorMode='Wardrobe';wardrobeGroup='Shop';renderProfile();}
  return true;
}
function shopColor(hex){
 if(!/^#[a-f0-9]{6}$/i.test(hex))return 'Neutral';
 const [r,g,b]=hex.slice(1).match(/../g).map(channel=>parseInt(channel,16)/255);
 const low=Math.min(r,g,b),high=Math.max(r,g,b),spread=high-low;
 if(spread<.12||high<.25||low>.88)return 'Neutral';
 const hue=(high===r?(g-b)/spread:high===g?(b-r)/spread+2:(r-g)/spread+4)*60;
 const h=(hue+360)%360;
 return h<25||h>=330?'Red and pink':h<75?'Warm':h<170?'Green':h<265?'Blue':'Purple';
}
let shopFiltersOpen=false;
main.addEventListener('toggle',event=>{if(event.target.matches('.shop-filter-panel'))shopFiltersOpen=event.target.open;},true);
function shopPanel(){
 ensureShopWishlist();
 const wishlist=shopWishlist(),credits=state.wardrobe?.coins??0,brands=shopBrandProducts();
 const have=item=>Boolean(item.brand)||owned(item.key,item.index);
 const filtered=[...shopCatalog,...brands].filter(item=>{
  if(shopCategory==='Wishlist'?!wishlist.has(item.id):shopCategory!=='All'&&!shopCategories[shopCategory]?.includes(item.key))return false;
  if(shopFilters.ownership!=='All'&&have(item)!==(shopFilters.ownership==='Owned'))return false;
  if(shopFilters.price!=='All'&&item.price>Number(shopFilters.price))return false;
  if(shopFilters.color!=='All'&&shopColor(item.color)!==shopFilters.color)return false;
  return shopFilters.brand==='All'||(item.brand??'game')===shopFilters.brand;
 });
 const pages=Math.max(1,Math.ceil(filtered.length/12));shopPage=Math.min(shopPage,pages);
 const cards=filtered.slice((shopPage-1)*12,shopPage*12).map(item=>{
  const {id,key,index,name,color,price,brand,brandName}=item,saved=wishlist.has(id),isOwned=have(item);
  const tryAction=brand?'shop-try-brand':'shop-item',tryId=brand?id:index;
  return `<article class="shop-card"><canvas data-shop-thumb="${esc(id)}" width="120" height="150" aria-hidden="true" style="background:${esc(color)}"></canvas><strong>${esc(t(name))}</strong><span>${brandName?esc(brandName)+' · ':''}${isOwned?t('Owned'):`${price} ${t('Coins')}`}</span><div><button data-action="${tryAction}" data-key="${esc(key)}" data-id="${esc(tryId)}" aria-label="${esc(t('Try on')+' '+t(name))}" aria-pressed="${tryItem?.id===id}">${t('Try on')}</button>${isOwned?`<span>${t('Owned \u00b7 In wardrobe')}</span>`:`<button data-action="shop-buy" data-id="${esc(id)}" ${!brand&&credits<price?'disabled':''}>${t(!brand&&credits<price?'Not enough coins':'Add to wardrobe')}${brand?'':` \u00b7 ${price} ${t('Coins')}`}</button>`}${brand?'':`<button data-action="shop-wishlist" data-key="${esc(key)}" data-id="${index}" aria-pressed="${saved}" aria-label="${esc(t(saved?'Remove from wishlist':'Add to wishlist')+' '+t(name))}">${saved?'&#9829;':'&#9825;'}</button>`}</div></article>`;
 }).join('');
 const filter=(key,label,options)=>`<label>${t(label)}<select data-shop-filter="${key}">${options.map(([value,title])=>`<option value="${esc(value)}" ${shopFilters[key]===value?'selected':''}>${esc(t(title))}</option>`).join('')}</select></label>`;
 const filters=filter('ownership','Availability',[['All','All'],['Owned','Owned'],['Available','Available to buy']])+
  filter('price','Max price',[['All','Any price'],['50','50'],['75','75'],['100','100']])+
  filter('color','Color family',['All','Neutral','Red and pink','Warm','Green','Blue','Purple'].map(color=>[color,color]))+
  filter('brand','Brand',[['All','All'],['game','Influenca'],...new Map(brands.map(item=>[item.brand,item.brandName]))]);
 return `${dropCards(featuredLookbooks)}<div class="shop-header"><b>${credits} ${t('Coins')}</b></div>
 ${tryItem?`<div class="try-controls"><strong>${t('Try-on preview')}</strong>${have(tryItem)?`<span>${t('Owned')}</span>`:`<button class="primary" data-action="confirm-shop-purchase">${t('Keep')}</button>`}<button class="secondary" data-action="cancel-try">${t('Discard')}</button></div>`:''}
 <div class="shop-filters" role="group" aria-label="${t('Category')}">${['All',...Object.keys(shopCategories),'Wishlist'].map(category=>`<button data-action="shop-category" data-id="${category}" aria-pressed="${shopCategory===category}">${t(category)}</button>`).join('')}</div>
 <details class="shop-filter-panel" ${shopFiltersOpen?'open':''}><summary>Filters</summary><div class="shop-refine" data-shop-filters>${filters}</div></details>
 <div class="shop-cards">${cards||`<p>${t('No matching items.')}</p>`}</div><div class="shop-pages"><button data-action="shop-previous" ${shopPage<=1?'disabled':''}>${t('Previous')}</button><span>${t('Page')} ${shopPage} / ${pages}</span><button data-action="shop-next" ${shopPage>=pages?'disabled':''}>${t('Next')}</button></div>`;
}
function savedLooksPanel(){
 const legacy=localLooks().slice(0,6).filter(Boolean).length;
 const color=(key,value)=>esc(clothes[key]?.[value]?.[1]??'#ddd');
 const cards=outfitLibrary.map(item=>`<article class="outfit-card"><button class="outfit-thumb" data-action="preview-outfit" data-id="${esc(item.id)}" aria-label="Preview ${esc(item.name)}"><span class="outfit-top" style="background:${color('top',item.look.top)}"></span><span class="outfit-bottom" style="background:${color('bottom',item.look.bottom)}"></span><canvas data-outfit-thumb="${esc(item.id)}" width="120" height="150" aria-hidden="true"></canvas></button><strong>${esc(item.name)}</strong><div class="outfit-actions"><button data-action="preview-outfit" data-id="${esc(item.id)}">Preview</button><button data-action="duplicate-outfit" data-id="${esc(item.id)}" ${outfitsOnline?'':'disabled'}>Duplicate</button><button data-action="remove-outfit" data-id="${esc(item.id)}" ${outfitsOnline?'':'disabled'}>Remove</button></div></article>`).join('');
 return `<div class="outfit-library"><p>${outfitsLoaded?(outfitsOnline?'Only you can see these looks.':'You’re offline. Reconnect to edit your saved looks.'):'Loading your looks…'}</p><div class="outfit-toolbar"><button class="secondary" data-action="save-outfit" ${outfitsOnline?'':'disabled'}>Save current look</button>${legacy?`<button class="secondary" data-action="import-outfits" ${outfitsOnline?'':'disabled'}>Import ${legacy} device looks</button>`:''}<button class="secondary" data-action="reload-outfits">Refresh</button></div><div class="outfit-grid">${cards||'<p>No saved looks yet.</p>'}</div></div>`;
}
function shapeSliders(controls,values,attribute){
 return '<div class="shape-sliders">'+Object.entries(controls).map(([key,label])=>`<label><span>${t(label)}</span><output>${(values[key]??10)-10}</output><input type="range" min="0" max="20" step="1" ${attribute}="${key}" aria-label="${esc(t(label))}" value="${values[key]??10}"></label>`).join('')+'</div>';
}
function profileStyling(){
 const [common, ...advanced] = editorControls(editorMode, wardrobeGroup);
 const fineSelection = advancedControls.get(wardrobeGroup);
 const fineControl = advanced.includes(fineSelection) ? fineSelection : advanced[0];
 const shown=profileDraft??look;
 const selectFor=key=>`<div class="look-option-control"><span>${esc(t(controlLabel(key)))}</span><select data-look-option data-look-key="${key}" aria-label="${esc(t(controlLabel(key)))}">${clothes[key].map(([name],index)=>`<option value="${index}" ${shown[key]===index?'selected':''}>${esc(t(name))}${owned(key,index)?'':` · ${t('Try on')} ${shopPrice(key,index)}`}</option>`).join('')}</select></div>`;
 const controlFor=key=>Object.hasOwn(shapeControls,key)
   ? shapeSliders({[key]:controlLabel(key)},shown,'data-shape-key')
   : directControl(key) ? lookChoiceButtons(key,clothes[key],shown[key],controlLabel(key),t,esc) : selectFor(key);
 const fineTuning = fineControl ? `<details class="editor-fine-tuning" data-fine-tuning="${esc(wardrobeGroup)}" ${openFineTuning.has(wardrobeGroup)?'open':''}>
  <summary>${t('Fine-tune')}</summary>
  ${advanced.length>1?`<select data-editor-control aria-label="${t('Fine-tuning control')}">${advanced.map(key=>`<option value="${key}" ${key===fineControl?'selected':''}>${esc(t(controlLabel(key)))}</option>`).join('')}</select>`:''}
  ${controlFor(fineControl)}
 </details>` : '';
 const more=`<select data-editor-action aria-label="More actions"><option value="">More actions</option>${[['editorial-look','Try cherry editorial look'],['random','Surprise me'],['reset-look','Reset'],['edit','Edit profile'],['profile-pictures','Profile picture'],['zoom-in','Zoom in'],['zoom-out','Zoom out'],['reset-zoom','Reset zoom']].map(([value,label])=>`<option value="${value}">${t(label)}</option>`).join('')}</select>`;
 const panel=wardrobeGroup==='Shop'?shopPanel():wardrobeGroup==='My looks'?savedLooksPanel():common?controlFor(common)+fineTuning:'';
 const subgroups=Object.keys(editorModes[editorMode]);
 return `<section class="look-editor-shell${profileControlsVisible?'':' controls-hidden'}" aria-label="Personal style">
 <header class="look-editor-header"><button class="editor-pill" data-action="profile-done" aria-busy="${lookWriting}">Done</button><span class="sr-only">Personal style</span><button class="editor-pill" data-action="edit-pet">Pet</button><button class="editor-pill ${profileMcpInfo?.linked?'connected':''}" data-action="mcp-panel">${profileMcpInfo?.linked?'MCP connected':'Connect MCP'}</button></header>
 <div class="look-stage"><canvas id="profile-avatar" data-orbit="profile" width="540" height="720" aria-label="Your 3D fashion character"></canvas>
 <div class="look-stage-tools"><button class="editor-pill" data-action="rotate">Rotate</button><label class="view-picker"><select data-profile-framing aria-label="Character view">${[['auto','Auto zoom'],['full','Full body'],['face','Close-up'],['hair','Hair'],['upper','Upper body'],['shoes','Shoes'],['bag','Bag'],['hands','Hands']].map(([value,label])=>`<option value="${value}" ${profileFraming===value?'selected':''}>${t(label)}</option>`).join('')}</select></label><button class="editor-pill" data-action="profile-toggle-controls" aria-pressed="${!profileControlsVisible}">${profileControlsVisible?'Hide controls':'Show controls'}</button></div></div>
 <div class="look-control-panel" ${profileControlsVisible?'':'hidden'}>
 <div class="look-control-heading">
  <div class="editor-modes" role="group" aria-label="${t('Editing mode')}">${['Character','Beauty'].map(mode=>`<button type="button" class="editor-pill" data-action="editor-mode" data-id="${mode}" aria-pressed="${editorMode===mode}">${t(mode)}</button>`).join('')}</div>
  <label class="editor-subgroup"><span class="sr-only">${t('Editing category')}</span><select data-wardrobe-group>${subgroups.includes(wardrobeGroup)?'':`<option value="" selected disabled>${esc(t(wardrobeGroup))}</option>`}${subgroups.map(group=>`<option value="${esc(group)}" ${wardrobeGroup===group?'selected':''}>${esc(t(group))}</option>`).join('')}</select></label>
 </div>
 <div class="look-control-content">${panel}</div>
 <div class="look-quick-actions">${more}<button class="editor-pill" data-action="group" data-id="Shop">${t('Shop')}</button><button class="editor-pill" data-action="group" data-id="My looks">${t('Wardrobe')}</button></div></div></section>`;

}
function rankedEntries() {
  return state.leaderboard.map((row, index) => {
    const creator = profileFor(row.player);
    return `<li><span class="position">${String(index + 1).padStart(2, '0')}</span>
      <button class="person" data-action="person" data-id="${esc(creator.id)}">${avatar(creator)}<span><strong>${esc(creator.name)}</strong><small>@${esc(creator.handle)}</small></span></button>
      <b>${row.score}<small>/100</small></b></li>`;
  }).join('');
}

function renderBrief() {
  const close = new Date(state.brief.closes).toLocaleTimeString(language==='zh'?'zh-Hans':language, { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
  const progress = state.briefProgress;
  const progressPanel = progress ? `<section class="brief-progress" aria-label="${t('Your brief progress')}">
    <h2>${t('Your brief progress')}</h2>
    <p>${t('Briefs entered')} <strong>${progress.entries}</strong> · ${t('Best score')} <strong>${progress.best}/100</strong></p>
    <ul>${briefBadges.map(badge=>`<li><strong>${t(badge.title)}</strong><small>${t(progress[badge.field] >= badge.target ? 'Earned' : badge.goal)}</small></li>`).join('')}</ul>
  </section>` : '';
  main.innerHTML = heading('THE COMPETITION', 'Daily briefs') + `<button class="secondary runway-link" data-action="page" data-id="runway">${esc(t('Runway'))}</button><section class="brief-card">
    <div class="brief-meta"><span>${esc(t(state.brief.category??'Daily editorial'))}</span><time datetime="${new Date(state.brief.closes).toISOString()}">Closes at ${esc(close)}</time></div>
    <h2>${esc(state.brief.title)}</h2><p>${esc(state.brief.description)}</p>
    <ul>${state.brief.criteria.map(([, , label]) => `<li>${esc(label)} <b>25 pts</b></li>`).join('')}</ul>
    <p>${t('Each match earns 25 points and 25 coins. Enter once per day.')}</p>
    ${state.entered ? `<p class="brief-result">Submitted · ${state.entered.score}/100</p>` : '<button class="primary" data-action="brief-shoot">Shoot this brief ' + icon('arrow') + '</button>'}
    </section>${progressPanel}<section class="leaderboard"><div class="section-title"><h2>Today’s leaderboard</h2><span>${esc(state.me.tier)}</span></div>
    ${state.leaderboard.length ? '<ol>' + rankedEntries() + '</ol>' : '<p class="empty">The first entry takes the lead.</p>'}
    </section>`;
}

function renderRunway(){
  if(!runwayData)return;
  const {event,entries,voted,entered}=runwayData;
  const ranked=[...entries].sort((a,b)=>b.votes-a.votes||b.score-a.score||a.id.localeCompare(b.id)).slice(0,10);
  main.innerHTML=heading('Runway','Runway')+`<section class="runway-banner"><h1>${esc(t('Runway'))}</h1><h2>${esc(t(event.theme))}</h2><p>${esc(motionLabel(event.motion,motions.indexOf(event.motion)))}</p><p>${esc(t('Closes at'))} <time datetime="${new Date(event.closes).toISOString()}">${esc(new Date(event.closes).toLocaleString(undefined,{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}))}</time></p><ul>${event.criteria.map(([, ,label])=>`<li>${esc(t(label))}</li>`).join('')}</ul><button class="primary" data-action="runway-enter" ${entered?'disabled':''}>${esc(t(entered?'Entered':'Enter Runway'))}</button></section><section class="runway-grid" aria-label="${esc(t('Runway entries'))}">${entries.length?entries.map(entry=>`<article class="runway-card"><canvas data-runway-preview="${esc(entry.id)}" width="270" height="336" aria-label="${esc(t('Fashion clip'))}"></canvas><strong>@${esc(entry.handle)}</strong><p>${entry.votes} ${esc(t('Votes'))} · ${entry.score}/100</p><button data-action="runway-vote" data-id="${esc(entry.id)}" ${voted||entry.player===state.me.id?'disabled':''}>${esc(t('Vote'))}</button></article>`).join(''):`<p>${esc(t('No runway entries yet.'))}</p>`}</section><section class="leaderboard"><h2>${esc(t('Runway leaderboard'))}</h2>${ranked.length?`<ol>${ranked.map(entry=>`<li><span>@${esc(entry.handle)}</span><b>${entry.votes} ${esc(t('Votes'))}</b></li>`).join('')}</ol>`:`<p class="empty">${esc(t('The first entry takes the lead.'))}</p>`}</section>`;
  const duel=entries.filter(entry=>entry.player!==state.me.id).slice(0,2);
  if(duel.length===2&&!voted)main.querySelector('.runway-banner').insertAdjacentHTML('afterend',`<section><h2>${esc(t('Styling duel'))}</h2><div class="runway-grid">${duel.map(entry=>`<article class="runway-card"><canvas data-runway-preview="${esc(entry.id)}" width="270" height="336" aria-label="${esc(t('Fashion clip'))}"></canvas><strong>@${esc(entry.handle)}</strong><button data-action="runway-vote" data-id="${esc(entry.id)}">${esc(t('Vote'))}</button></article>`).join('')}</div></section>`);
  if(!entered)main.querySelector('[data-action=runway-enter]').insertAdjacentHTML('beforebegin',`<label>${esc(t('Clip motion'))}<select data-runway-motion>${motions.slice(8,12).map((name,index)=>`<option value="${index+8}" ${name===event.motion?'selected':''}>${esc(motionLabel(name,index+8))}</option>`).join('')}</select></label>`);
  for(const canvas of main.querySelectorAll('[data-runway-preview]')){
    const entry=entries.find(item=>item.id===canvas.dataset.runwayPreview),start=performance.now(),budget=createFrameBudget();
    const frame=time=>{if(!canvas.isConnected||page!=='runway')return;if(!document.hidden&&budget(time))drawPhoto(canvas,entry.recipe.look,(time-start)/1000,entry.recipe.shot,entry.recipe.style);requestAnimationFrame(frame);};
    requestAnimationFrame(frame);
  }
  const banner=main.querySelector('.runway-banner'),countdown=document.createElement('p');banner.append(countdown);
  const updateCountdown=()=>{if(!countdown.isConnected){clearInterval(timer);return;}const seconds=Math.max(0,Math.floor((event.closes-Date.now())/1000));countdown.textContent=t('Time remaining')+': '+[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');};
  const timer=setInterval(updateCountdown,1000);updateCountdown();
}

function studioPetControls(){
  if(!petProfile.pet)return '';
  const lapAllowed=petCanSitOnLap(shot);
  if(petCapture.position==='lap'&&!lapAllowed)petCapture={...defaultPetCapture};
  const options=(options,current,include=()=>true)=>Object.entries(options).filter(([value])=>include(value))
    .map(([value,label])=>`<option value="${value}" ${value===current?'selected':''}>${esc(t(label))}</option>`).join('');
  return `<label class="studio-pet-toggle"><input type="checkbox" data-include-pet ${includePet?'checked':''}> ${t('Include pet')} · ${esc(petProfile.pet.name)}</label>
    <fieldset class="studio-pet-settings" data-pet-settings ${includePet?'':'hidden'}>
      <legend class="sr-only">${t('Pet capture settings')}</legend>
      <label>${t('Pet position')}<select data-pet-position>${options(petPositions,petCapture.position,value=>value!=='lap'||lapAllowed)}</select></label>
      <label>${t('Pet pose')}<select data-pet-pose>${options(petPoses,petCapture.pose,value=>petCapture.position!=='lap'||value==='sitting')}</select></label>
      <small>${t('Framing widens to fit both of you.')}</small>
    </fieldset>`;
}
let studioDockCategory='Pose';
const openStudioPanels = new Set();
const motionLabel=(name,index)=>index>=8?t(`motion${index}`):t(name);
const studioPanelOpen=panel=>openStudioPanels.has(panel)?'open':'';

function updateBriefChecklist(){
  const checklist=main.querySelector('[data-brief-checklist]');
  if(!checklist)return;
  const matches=matchedBriefCriteria(state.brief,look,shot,Boolean(currentVenue()),photoStyle);
  const score=checklist.querySelector('[data-brief-score]');
  const scoreText=localizedText(matches.filter(Boolean).length*25+'/100 matched');
  if(score.textContent!==scoreText)score.textContent=scoreText;
  for(const [index,goal] of checklist.querySelectorAll('[data-brief-goal]').entries()){
    goal.classList.toggle('done',matches[index]);
    const status=goal.querySelector('[data-goal-status]');
    const text=t(matches[index]?'Matched':'Not matched');
    if(status.textContent!==text)status.textContent=text;
  }
}

function renderStudio() {
  for(const panel of main.querySelectorAll('details[data-studio-panel]')) rememberStudioPanel(panel);
  look ??= { ...defaultLook, ...state.me.look };
  const shooting = shootBrief && !state.entered;
  const setup = shooting ? briefCameraSetup(state.brief) : null;
  const hasSetup = setup && (Object.keys(setup.shot).length || Object.keys(setup.style).length);
  const capture = `<div class="capture-actions" role="group" aria-label="${t('Capture')}">
    <button class="primary" data-action="photo">${icon('studio')} Take photo</button>
    <button class="secondary" data-action="clip">${icon('clip')} Record clip</button>
  </div>`;
  main.innerHTML = heading('YOUR CREATOR STUDIO', 'Photo studio', 'Pose, light, filter and share your own character.') + `
    ${shooting ? `<section class="shoot-brief" data-brief-checklist>
      <div><strong>${esc(state.brief.title)}</strong><output data-brief-score role="status"></output></div>
      <ul>${state.brief.criteria.map(([, ,label]) => `<li data-brief-goal><span aria-hidden="true" class="brief-goal-check">✓</span> ${esc(label)} <span class="sr-only" data-goal-status></span></li>`).join('')}</ul>
      <div class="brief-studio-actions">${hasSetup?'<button class="secondary" data-action="brief-camera">Set up camera</button>':''}
      <button data-action="regular-shoot">Skip this brief</button></div>
    </section>` : ''}
    <div class="studio-grid">
      <div class="studio-preview"><div class="stage"><div class="viewfinder"><span>${esc(shots.frame[shot.frame])}</span></div><div class="pose-canvas"><canvas id="stage" data-orbit="studio" width="540" height="672" aria-label="Your 3D character in the photo studio"></canvas><div id="pose-handles" aria-label="Pose editor"></div></div><p class="render-note" id="render-note" hidden>The 3D preview is unavailable. Showing the 2D preview.</p></div>${capture}</div>
      <section class="wardrobe shoot-panel"><div class="wardrobe-header"><h2>Camera & set</h2><button class="secondary studio-draft-entry" data-action="studio-drafts">Drafts</button></div>
      ${studioPetControls()}
      <div class="camera-controls">${Object.entries(shots).map(([key, options]) => `<label>${key==='pose'?'Pose':'Framing'}<select data-shot="${key}">${options.map((option,index) => `<option value="${index}" ${shot[key]===index?'selected':''}>${esc(option)}</option>`).join('')}</select></label>`).join('')}
      <label>Venue<select data-venue-select><option value="">${t('No venue')}</option>${catalog().venues.map(v=>`<option value="${esc(v.id)}" ${selectedVenue===v.id?'selected':''}>${esc(v.name)}</option>`).join('')}</select></label>
      <button type="button" class="secondary browse-venues" data-action="browse-venues">${t('Browse locations')}</button>
      ${(currentVenue()?[]:['scene','car']).map(key => `<label>${lookLabels[key]}<select data-set="${key}">${clothes[key].map(([name],index)=>`<option value="${index}" ${look[key]===index?'selected':''}>${esc(name)}</option>`).join('')}</select></label>`).join('')}
      <label>Lighting<select data-style="light">${lightPresets.map(v=>`<option value="${esc(v)}" ${photoStyle.light===v?'selected':''}>${esc(v)}</option>`).join('')}</select></label></div>
      <details class="expression-controls studio-panel" data-studio-panel="expression" ${studioPanelOpen('expression')}><summary>${t('Expression')}</summary>${shapeSliders(expressionControls,expressionFor(look,shot),'data-expression-key')}<button class="secondary" data-action="reset-expression">${t('Use profile expression')}</button></details>
      <details class="studio-panel" data-studio-panel="motion" ${studioPanelOpen('motion')}><summary>Motion</summary>
      <div class="pose-tools"><label>Clip motion<select data-motion>${motions.map((name,index)=>`<option value="${index}" ${shot.motion===index?'selected':''}>${esc(motionLabel(name,index))}</option>`).join('')}</select></label><button class="secondary" data-action="preview-motion">Preview motion</button></div></details>
      ${shot.pose===3?`<details class="manual-pose" open><summary>Pose editor</summary><p class="muted">Drag a joint to pose</p><label>Fashion pose<select data-fashion-pose><option value="">Choose a pose</option>${fashionPoses.map((p,i)=>`<option value="${i}">${esc(p.name)}</option>`).join('')}</select></label><div class="pose-sliders">${Object.entries(poseControls).map(([key,p])=>`<label>${poseLabels[key]}<input type="range" data-pose-key="${key}" aria-label="${t(poseLabels[key])}" min="${p.min}" max="${p.max}" step="1" value="${shot.manual?.[key]??0}"></label>`).join('')}</div><button class="secondary" data-action="reset-pose">Reset pose</button><div class="sequence-tools"><h3>Custom sequence</h3><label>Scrub preview<input type="range" data-sequence-scrub min="0" max="100" value="0" step="1"></label><label>Easing<select data-sequence-easing><option value="smooth" ${shot.easing!=='linear'?'selected':''}>Smooth</option><option value="linear" ${shot.easing==='linear'?'selected':''}>Linear</option></select></label><label><input type="checkbox" data-sequence-loop ${shot.loop?'checked':''}> Loop sequence</label><div class="sequence-steps">${[0,1,2].map(i=>`<button class="secondary" data-action="capture-pose" data-id="${i}" aria-pressed="${Boolean(shot.sequence?.[i])}">${t('Capture pose')} ${i+1}</button>`).join('')}</div><div class="sequence-steps">${(shot.sequence??[]).map((_,i)=>`<button class="secondary" data-action="recall-pose" data-id="${i}">${t('Edit pose')} ${i+1}</button>`).join('')}</div><button class="secondary" data-action="clear-sequence">Clear sequence</button></div></details>`:''}
      <details class="photo-tools studio-panel" data-studio-panel="finish" ${studioPanelOpen('finish')}><summary>Filters and effects</summary><h3>Filters</h3><div class="filter-strip">${photoFilters.map(v=>`<button class="filter-choice" data-action="filter" data-id="${esc(v)}" aria-pressed="${v===photoStyle.filter}"><span style="--filter-preview:${photoFilterPreview[v]??'#ddd3e0'}"></span>${esc(v)}</button>`).join('')}</div>
      <h3>Effects</h3><div class="effect-strip">${photoEffects.map(v=>`<button data-action="effect" data-id="${esc(v)}" aria-pressed="${v===photoStyle.effect}">${esc(v)}</button>`).join('')}</div></details>
      </section>
    </div>`;
  setupStudioDock();
  updateStage();
  localize(main);
}

function setupStudioDock(){
 const panel=main.querySelector('.shoot-panel');
 if(matchMedia('(max-width:620px)').matches)for(const detail of panel.querySelectorAll('details.studio-panel'))detail.open=true;
 const tabs=document.createElement('div');tabs.className='studio-dock-tabs';tabs.setAttribute('aria-label','Camera controls');
 for(const name of ['Pose','Motion','Set','Lighting','Face','FX']){const button=document.createElement('button');button.type='button';button.textContent=t(name);button.dataset.dockTab=name;button.setAttribute('aria-pressed',String(name===studioDockCategory));tabs.append(button);}
 panel.prepend(tabs);panel.dataset.dockCategory=studioDockCategory;
 const mark=(element,category)=>{if(element)element.dataset.dockGroup=category;};
 for(const select of panel.querySelectorAll('.camera-controls select, select[data-motion]')){const category=select.dataset.shot||select.hasAttribute('data-motion')?'Pose':select.dataset.style?'Lighting':'Set';if(!select.hasAttribute('data-motion'))mark(select.closest('label'),category);
  if(select.dataset.shot||select.dataset.style||select.hasAttribute('data-motion')){const chips=document.createElement('div');chips.className='studio-choice-chips';for(const option of select.options){const b=document.createElement('button');b.type='button';b.textContent=option.textContent;b.dataset.dockChoice=option.value;b.setAttribute('aria-pressed',String(option.selected));chips.append(b);}select.after(chips);select.classList.add('studio-chip-select');}
 }
 mark(panel.querySelector('.browse-venues'),'Set');mark(panel.querySelector('.studio-pet-toggle'),'Set');mark(panel.querySelector('.studio-pet-settings'),'Set');
 mark(panel.querySelector('[data-studio-panel=expression]'),'Face');mark(panel.querySelector('[data-studio-panel=motion]'),'Motion');mark(panel.querySelector('.manual-pose'),'Pose');mark(panel.querySelector('[data-studio-panel=finish]'),'FX');
}
main.addEventListener('click',event=>{
 const tab=event.target.closest('[data-dock-tab]');if(tab){studioDockCategory=tab.dataset.dockTab;const panel=tab.closest('.shoot-panel');panel.dataset.dockCategory=studioDockCategory;for(const b of panel.querySelectorAll('[data-dock-tab]'))b.setAttribute('aria-pressed',String(b===tab));return;}
 const choice=event.target.closest('[data-dock-choice]');if(choice){const choices=choice.parentElement,select=choices.previousElementSibling;select.value=choice.dataset.dockChoice;select.dispatchEvent(new Event('change',{bubbles:true}));for(const b of choices.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.dockChoice===select.value));}
});
const photoFilterPreview = { Original:'#f1d9e8', Gloss:'#ffaabd', Dream:'#dbc3ff', Editorial:'#8eb9d3', Sunset:'#eaae81', Noir:'#69636d', Vintage:'#d5b39a' };

let studioMotionPreviewToken=0;
function startStudioMotionPreview(){
 const canvas=main.querySelector('#stage'), token=++studioMotionPreviewToken, start=performance.now(), shouldDraw=createFrameBudget();
 const frame=now=>{if(token!==studioMotionPreviewToken||page!=='studio'||!canvas?.isConnected||dialog.open||recording)return;
  if(!document.hidden&&shouldDraw(now))drawPhoto(canvas,look,((now-start)%2600)/1000,shot,venueStyle());
  requestAnimationFrame(frame);
 };requestAnimationFrame(frame);
}
function updateStage() {
  updateBriefChecklist();
  const stage = main.querySelector('#stage');
  updateStageControls(drawPhoto(stage, look, 0, shot, venueStyle()));
}

function updateStageControls(rendered3d) {
  const note = main.querySelector('#render-note');
  if (note) note.hidden = rendered3d || main.querySelector('#stage')?.dataset.renderFinish === 'loading';
  const handles=main.querySelector('#pose-handles');
  if(handles){
   if(!rendered3d||shot.pose!==3){handles.innerHTML='';return;}
   const positions=poseHandles();
   if(!handles.children.length)handles.innerHTML=Object.keys(positions).map(key=>`<button type="button" class="joint-handle" data-joint="${key}" aria-label="${t(poseLabels[key])}" title="${t(poseLabels[key])}">+</button>`).join('');
   for(const el of handles.children){const at=positions[el.dataset.joint];if(at){el.style.left=at[0]+'%';el.style.top=at[1]+'%';}}
  }
}

function rememberStudioPanel(panel){
 const name=panel.dataset.studioPanel;
 if(panel.open)openStudioPanels.add(name);
 else openStudioPanels.delete(name);
}

main.addEventListener('toggle',event=>{
 if(event.target.matches('details[data-studio-panel]')) rememberStudioPanel(event.target);
},true);

main.addEventListener('previewrestored',event=>{
 if(event.target.id==='stage')updateStageControls(true);
});
main.addEventListener('previewloaded',event=>{
 if(event.target.id==='stage')updateStageControls(event.target.dataset.renderFinish!=='fallback');
});

function queuePreview(callback){if(previewFrame)cancelAnimationFrame(previewFrame);previewFrame=requestAnimationFrame(()=>{previewFrame=0;callback();});}
main.addEventListener('input',event=>{
 const input=event.target;
 if(page==='studio'&&input.matches('[data-include-pet]')){
   includePet=input.checked;
   main.querySelector('[data-pet-settings]').hidden=!includePet;
   queuePreview(updateStage);
   return;
 }
 if(page==='brand'&&Object.hasOwn(shapeControls,input.dataset.designRange)){const key=input.dataset.designRange,value=clampShape(input.value);designDraft[key]=value;input.parentElement.querySelector('output').value=value-10;queuePreview(drawDesign);return;}
 if(editorActive()&&!recording&&(!lookWriting||profileEdits.busy)&&Object.hasOwn(shapeControls,input.dataset.shapeKey)){
   profileEdits.preview(input.dataset.shapeKey,clampShape(input.value));return;
 }
 if(page==='studio'&&!recording&&!lookWriting&&Object.hasOwn(expressionControls,input.dataset.expressionKey)){
   const key=input.dataset.expressionKey,value=clampShape(input.value);shot.expression={...expressionFor(look,shot),[key]:value};input.parentElement.querySelector('output').value=value-10;queuePreview(updateStage);return;
 }
 if(page==='studio'&&input.matches('[data-sequence-scrub]')&&shot.sequence?.length>=2){
   drawPhoto(main.querySelector('#stage'),look,Math.max(.000001,Number(input.value)*.026),{...shot,motion:5},venueStyle());return;
 }
 const key=input.dataset.poseKey;
 if(page!=='studio'||shot.pose!==3||!Object.hasOwn(poseControls,key))return;
 shot.manual={...neutralPose(),...shot.manual,[key]:clampPose(key,event.target.value)};updateStage();
});
main.addEventListener('pointerdown',event=>{
 const orbit=event.target.closest('[data-orbit]');
 if(orbit?.dataset.orbit==='profile'&&editorActive()&&!recording){
   event.preventDefault();orbit.setPointerCapture(event.pointerId);profilePointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
   if(profilePointers.size===1){dragOrbit={id:event.pointerId,start:event.clientX,mode:'profile',angle:profileTurn};}
   else if(profilePointers.size===2){const [a,b]=[...profilePointers.values()];const rect=orbit.getBoundingClientRect();pinchStart={distance:Math.max(10,Math.hypot(a.x-b.x,a.y-b.y)),zoom:profileZoom,pan:{...profilePan},rect,center:{x:((a.x+b.x)/2-rect.left)/rect.width-.5,y:.5-((a.y+b.y)/2-rect.top)/rect.height}};dragOrbit=undefined;}
   return;
 }
 if(orbit&&!recording&&!lookWriting){
   event.preventDefault();dragOrbit={id:event.pointerId,start:event.clientX,mode:orbit.dataset.orbit,angle:orbit.dataset.orbit!=='studio'?profileTurn:(shot.turn??0)*Math.PI/180};
   orbit.setPointerCapture(event.pointerId);return;
 }
 const target=event.target.closest('[data-joint]');if(!target||shot.pose!==3)return;
 event.preventDefault();const key=target.dataset.joint;dragPose={key,id:event.pointerId,x:event.clientX,y:event.clientY,initial:shot.manual?.[key]??0};target.setPointerCapture(event.pointerId);
});
main.addEventListener('pointermove',event=>{
 if(profilePointers.has(event.pointerId)){profilePointers.set(event.pointerId,{x:event.clientX,y:event.clientY});if(profilePointers.size>=2&&pinchStart){event.preventDefault();const [a,b]=[...profilePointers.values()],dist=Math.hypot(a.x-b.x,a.y-b.y);profileZoom=Math.max(.65,Math.min(2.6,pinchStart.zoom*dist/pinchStart.distance));const r=pinchStart.rect,q={x:((a.x+b.x)/2-r.left)/r.width-.5,y:.5-((a.y+b.y)/2-r.top)/r.height};profilePan={x:Math.max(-.9,Math.min(.9,pinchStart.pan.x+pinchStart.center.x/pinchStart.zoom-q.x/profileZoom)),y:Math.max(-.9,Math.min(.9,pinchStart.pan.y+pinchStart.center.y/pinchStart.zoom-q.y/profileZoom))};queuePreview(drawProfileAvatar);return;}}
 if(dragOrbit?.id===event.pointerId){event.preventDefault();
   const angle=dragOrbit.angle+(event.clientX-dragOrbit.start)*.018;
   if(dragOrbit.mode==='profile'||dragOrbit.mode==='design'){profileTurn=angle;queuePreview(dragOrbit.mode==='design'?drawDesign:drawProfileAvatar);}
   else {shot.turn=Math.round(((angle*180/Math.PI+180)%360+360)%360-180);queuePreview(updateStage);}return;
 }
 if(!dragPose||dragPose.id!==event.pointerId)return;event.preventDefault();
 const {key,x,y,initial}=dragPose,side=key.startsWith('left')?-1:1;
 const amount=(event.clientX-x)*side*.6-(event.clientY-y)*.7;
 shot.manual={...neutralPose(),...shot.manual,[key]:clampPose(key,initial+amount)};
 const slider=main.querySelector('[data-pose-key="'+key+'"]');if(slider)slider.value=shot.manual[key];
 updateStage();
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])main.addEventListener(type,event=>{if(profilePointers.has(event.pointerId)){profilePointers.delete(event.pointerId);pinchStart=undefined;if(profilePointers.size===1){const [[id,p]]=profilePointers;dragOrbit={id,start:p.x,mode:'profile',angle:profileTurn};}else dragOrbit=undefined;return;}if(dragPose?.id===event.pointerId)dragPose=undefined;if(dragOrbit?.id===event.pointerId)dragOrbit=undefined;});
main.addEventListener('wheel',event=>{if(editorActive()&&event.target.id==='profile-avatar'){event.preventDefault();const before=profileZoom,r=event.target.getBoundingClientRect(),x=(event.clientX-r.left)/r.width-.5,y=.5-(event.clientY-r.top)/r.height;profileZoom=Math.max(.65,Math.min(2.6,profileZoom*Math.exp(-event.deltaY*.002)));profilePan={x:Math.max(-.9,Math.min(.9,profilePan.x+x/before-x/profileZoom)),y:Math.max(-.9,Math.min(.9,profilePan.y+y/before-y/profileZoom))};queuePreview(drawProfileAvatar);}},{passive:false});
main.addEventListener('dblclick',event=>{if(editorActive()&&event.target.id==='profile-avatar'){profileZoom=1;profilePan={x:0,y:0};drawProfileAvatar();}});
async function applyProfileChoice(key,index){
 if(!editorActive()||recording||submitting||creating||!Number.isInteger(index)||!clothes[key]?.[index])return;
 if(!owned(key,index)){if(lookWriting)await profileEdits.wait();if(editorActive())tryOnItem(key,index);return;}
 void profileEdits.commit(key,index);
}
main.addEventListener('click',event=>{
 const button=event.target.closest('button[data-look-choice]');if(!button||!main.contains(button))return;
 void applyProfileChoice(button.dataset.lookChoice,Number(button.dataset.lookIndex));
});
main.addEventListener('input',event=>{
 if(page==='outfits'&&event.target.matches('[data-wardrobe-search]')){const input=event.target,start=input.selectionStart,end=input.selectionEnd;wardrobeSearch=input.value;renderOutfits();const replacement=main.querySelector('[data-wardrobe-search]');replacement?.focus({preventScroll:true});if(start!==null)replacement?.setSelectionRange(start,end);return;}
 if(page!=='outfits'||!wardrobeDraft||!event.target.matches('input[type=range][data-draft-key]'))return;
 const key=event.target.dataset.draftKey,value=Number(event.target.value);
 if(Object.hasOwn(shapeControls,key)&&Number.isInteger(value)&&value>=0&&value<=20){wardrobeDraft.look[key]=value;retainDraftTags();drawWardrobeDraft();}
});
main.addEventListener('change', async event => {
  if(page==='explore'&&event.target.matches('[data-discover-select]')){releaseTouchSelect(event.target);readDiscoverForm(event.target.form);const count=main.querySelector('[data-filter-count]');if(count)count.textContent=Number(Boolean(discover.filter))+Number(Boolean(discover.category==='items'&&discover.brand));void searchDiscover();return;}
  if(page==='outfits'&&event.target.matches('[data-closet-category]')){closetCategory=event.target.value;renderOutfits();return;}
  if(event.target.matches('[data-shop-filter]')){
    const key=event.target.dataset.shopFilter;
    shopFilters[key]=event.target.value;shopPage=1;shopRender();
    main.querySelector('[data-shop-filter="'+CSS.escape(key)+'"]')?.focus({preventScroll:true});
    return;
  }
  if(page==='outfits'&&wardrobeDraft&&event.target.matches('[data-draft-category]')){wardrobeCategory=event.target.value;renderWardrobeDraft();return;}
  if(page==='outfits'&&wardrobeDraft&&event.target.matches('[data-draft-name]')){wardrobeDraft.name=event.target.value;return;}
  if(page==='outfits'&&wardrobeDraft&&event.target.matches('[data-draft-brand]')){const item=wardrobeBrandItems().find(i=>i.id===event.target.value);if(item){Object.assign(wardrobeDraft.look,item.design);retainDraftTags();wardrobeDraft.tags=wardrobeDraft.tags.filter(tag=>tag.slot!==item.slot);wardrobeDraft.tags.push({id:item.id,slot:item.slot});renderWardrobeDraft();}return;}
  if(page==='outfits'&&wardrobeDraft&&event.target.matches('[data-draft-key]')){const key=event.target.dataset.draftKey,value=Number(event.target.value);if((clothes[key]?.[value]&&owned(key,value))||(Object.hasOwn(shapeControls,key)&&Number.isInteger(value)&&value>=0&&value<=20)){wardrobeDraft.look[key]=value;retainDraftTags();drawWardrobeDraft();for(const choice of event.target.parentElement.nextElementSibling?.querySelectorAll('[data-action=draft-choice]')??[])choice.setAttribute('aria-pressed',String(Number(choice.dataset.id)===value));}return;}
  if(page==='outfits'&&event.target.matches('[data-outfit-select]')){if(event.target.checked)outfitSelected.add(event.target.dataset.outfitSelect);else outfitSelected.delete(event.target.dataset.outfitSelect);const remove=main.querySelector('[data-action=remove-selected-outfits]');if(remove){remove.textContent=`${t('Delete selected')} (${outfitSelected.size})`;remove.disabled=!outfitSelected.size||!outfitsOnline;}return;}
  if(event.target.matches('[data-brand-sort]')){brandSort=event.target.value;brandPage=1;await refresh();return;}
  if(event.target.matches('select'))releaseTouchSelect(event.target);
  if(recording||submitting||creating||(lookWriting&&!profileEdits.busy))return;
  if(editorActive()&&Object.hasOwn(shapeControls,event.target.dataset.shapeKey)){
    void profileEdits.commit(event.target.dataset.shapeKey,clampShape(event.target.value));return;
  }
  if(editorActive()&&event.target.matches('select[data-wardrobe-group]')){
    await selectEditorGroup(event.target.value);
    restoreSelectFocus(main.querySelector('[data-wardrobe-group]'));
    return;
  }
  if(editorActive()&&event.target.matches('select[data-editor-control]')){
    const key = event.target.value;
    if(editorControls(editorMode, wardrobeGroup).slice(1).includes(key)){
      advancedControls.set(wardrobeGroup,key);
      openFineTuning.add(wardrobeGroup);
      renderProfile();
      restoreSelectFocus(main.querySelector('[data-editor-control]'));
    }
    return;
  }
  if(editorActive()&&event.target.matches('select[data-profile-framing]')){profileFraming=event.target.value;profileZoom=1;profilePan={x:0,y:0};drawProfileAvatar();return;}
  if(editorActive()&&event.target.matches('select[data-editor-action]')){const action=event.target.value;event.target.value='';if(lookWriting)await profileEdits.wait();if(!editorActive())return;if(['editorial-look','random','reset-look','edit','profile-pictures','zoom-in','zoom-out','reset-zoom'].includes(action)){const button=document.createElement('button');button.dataset.action=action;button.hidden=true;main.append(button);button.click();button.remove();}return;}
  if(editorActive()&&event.target.matches('select[data-look-option]')){void applyProfileChoice(event.target.dataset.lookKey,Number(event.target.value));return;}
  if(lookWriting)return;
  if(event.target.matches('select[data-design-slot]')){initDesign(event.target.value);renderBrand();localize(main);return;}
  if(event.target.matches('select[data-design-key]')){designDraft[event.target.dataset.designKey]=Number(event.target.value);drawDesign();return;}
  if(event.target.matches('select[data-venue-key]')){venueDraft[event.target.dataset.venueKey]=Number(event.target.value);drawVenuePreview();return;}
  if(page==='studio'&&event.target.matches('select[data-pet-position]')){
    petCapture.position=event.target.value;
    if(petCapture.position==='lap')petCapture.pose='sitting';
    renderStudio();
    restoreSelectFocus(main.querySelector('[data-pet-position]'));
    return;
  }
  if(page==='studio'&&event.target.matches('select[data-pet-pose]')){
    petCapture.pose=event.target.value;
    updateStage();
    return;
  }
  if(event.target.matches('select[data-venue-select]')){selectedVenue=event.target.value||undefined;renderStudio();return;}
  if(event.target.matches('select[data-language]')){selectLanguage(event.target.value);return;}
  if(event.target.matches('[data-fashion-pose]')){const value=event.target.value,index=Number(value);if(value!==''&&fashionPoses[index]){shot.manual={...neutralPose(),...fashionPoses[index].joints};renderStudio();}return;}
  if(event.target.matches('[data-sequence-easing]')){if(['smooth','linear'].includes(event.target.value))shot.easing=event.target.value;return;}
  if(event.target.matches('[data-sequence-loop]')){shot.loop=event.target.checked;return;}
  if(event.target.matches('select[data-motion]')){const next=Number(event.target.value);if(next===5&&(shot.sequence?.length??0)<2){announce('Capture at least two poses.');event.target.value=shot.motion;return;}shot.motion=next;startStudioMotionPreview();return;}
  if (recording || lookWriting || page !== 'studio') return;
  const { shot: key, set, style } = event.target.dataset;
  if (Object.hasOwn(shots,key)) {
    shot[key] = Number(event.target.value);
    renderStudio();
    restoreSelectFocus(main.querySelector('select[data-shot="'+key+'"]'));
  } else if (set && ['scene','car'].includes(set)) {
    const next = { ...look, [set]:Number(event.target.value) };
    lookWriting=true;
    try { await write('look',next); applyLook(next); }
    catch(error){ announce(error.message); }
    finally { lookWriting=false; renderStudio(); restoreSelectFocus(main.querySelector('select[data-set="'+set+'"]')); }
  } else if (style === 'light' && lightPresets.includes(event.target.value)) {
    photoStyle.light=event.target.value; updateStage();
  }
});

function modal(title, contents) {
  disposeClosetViewer();
  closetContext=undefined;
  dialog.innerHTML = `<div class="modal-heading"><h2>${title}</h2><button class="icon-button" data-action="close" aria-label="Close dialog">${icon('x')}</button></div><p class="form-error" role="alert" hidden></p>${contents}`;
  localize(dialog);
  if (!dialog.open) dialog.showModal();
  queueMicrotask(paintAvatars);
}

let outfitWizardStage='Shoot',outfitWizardTab='Filter',outfitWizardAdjustment='brightness';
let studioDraftPending,studioDraftTimer,studioDraftAccess,studioDraftPreview,studioDraftPet;
const studioDraftRevisions=new Map();
const studioDraftBuffer=createStudioDraftBuffer({
 storage:{getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value),removeItem:key=>localStorage.removeItem(key)},
 owner:()=>state?.me?.id,
 send:(entry,keepalive)=>api('studio/draft',{method:'POST',keepalive,signal:AbortSignal.timeout?.(8000),headers:{'Content-Type':'application/json'},body:JSON.stringify(entry)}),
 onResult:(owner,id,result,error)=>{
  if(state?.me?.id!==owner)return;
  if(result){
   studioDraftRevisions.set(id,result.revision);
   if(draft?.studioId===id)draft.studioRevision=result.revision;
  }
  const note=dialog.querySelector('[data-studio-draft-status]');
  if(draft?.studioId!==id||!note)return;
  note.classList.toggle('sr-only',Boolean(result));
  note.textContent=localizedText(result?'Draft saved.':error?.status===409||error?.status===404?'Draft needs attention. Check Drafts before retrying.':'Draft saved on this device. It will sync when you reconnect.');
 },
});
function studioDraftKey(){return draft?.outfitId??'current';}
function studioDraftRecipe(){
 const {filter,effect,light,finish,petCapture,grade}=draft.style;
 return {
  ...(draft.photos?.length?{photos:draft.photos,...(Number.isInteger(draft.photoIndex)?{photoIndex:draft.photoIndex}:{})}:{}),
  outfitId:studioDraftKey(),name:draft.outfitName,look:draft.look,shot:draft.shot,photoStyle:filter,effect,light,
  ...(finish?{finish}:{}),kind:draft.kind,requestId:draft.requestId,caption:draft.caption??0,tagItems:draft.tagItems??true,
  ...(draft.petRevision?{petRevision:draft.petRevision,petCapture}:{}),grading:grade,
  revisions:{outfit:draft.outfitRevision??0},outfitWizardStage,outfitWizardTab,outfitWizardAdjustment,venue:draft.venue??null,
 };
}
function mergedStudioDrafts(owner,rows){
 const entries=new Map(rows.map(row=>[row.id,row]));
 for(const local of studioDraftBuffer.pending(owner)){
  const remote=entries.get(local.id);
  const conflict=remote&&remote.revision!==local.revision&&JSON.stringify(remote.recipe)!==JSON.stringify(local.attempt);
  entries.set(local.id,{...local,outfitId:local.recipe.outfitId,name:local.recipe.name,local:true,conflict:Boolean(conflict)});
 }
 return [...entries.values()].sort((a,b)=>b.updatedAt-a.updatedAt);
}
async function fetchStudioDrafts(owner){
 try{
  const data=await api('studio/draft');
  if(data.owner!==owner||state.me.id!==owner)return [];
  studioDraftAccess=owner;
  return mergedStudioDrafts(owner,data.drafts);
 }catch(error){
  if(error.status===401&&studioDraftAccess===owner)studioDraftAccess=undefined;
  if(state.me.id!==owner||error.status===401)throw error;
  // Cached private edits are visible only once this character is known.
  const local=mergedStudioDrafts(owner,[]);
  if(local.length){studioDraftAccess=owner;return local;}
  throw error;
 }
}
async function syncStudioDrafts(owner){
 const rows=await fetchStudioDrafts(owner);
 if(studioDraftAccess!==owner||!studioDraftBuffer.pending(owner).length)return rows;
 await flushStudioDrafts();
 return fetchStudioDrafts(owner);
}
async function loadStudioDraft(instance){
 const owner=instance.studioOwner;
 try{
  const rows=await syncStudioDrafts(owner);
  if(instance.unsentRecipe&&!instance.studioPublished&&studioDraftAccess===owner&&state.me.id===owner){
   studioDraftBuffer.put(owner,instance.studioId,instance.studioRevision,instance.unsentRecipe);
   delete instance.unsentRecipe;
   void studioDraftBuffer.flush(owner);
   return;
  }
  if(draft!==instance||!dialog.open||instance.studioRevision||studioDraftBuffer.pending(owner).some(item=>item.id===instance.studioId))return;
  const match=rows.find(item=>item.id!==instance.studioId&&item.outfitId===studioDraftKey()&&!studioDraftIssue(item,instance.petProfile));
  if(match){studioDraftPending=match;renderOutfitWizard();}
 }catch(error){
  if(error.status!==401&&draft===instance&&dialog.open)console.warn('Could not load Studio drafts',error);
 }
}
function autosaveStudioDraft(){
 if(!draft?.wizard||draft.studioPublished||studioDraftPending)return;
 const owner=draft.studioOwner;
 if(Number.isInteger(draft.photoIndex))saveEditorialPhoto();
 const recipe=structuredClone(studioDraftRecipe());
 if(studioDraftAccess!==owner){draft.unsentRecipe=recipe;return;}
 if(!studioDraftBuffer.put(owner,draft.studioId,draft.studioRevision,recipe))return;
 clearTimeout(studioDraftTimer);
 studioDraftTimer=setTimeout(()=>void studioDraftBuffer.flush(owner),400);
}
function flushStudioDrafts(){
 clearTimeout(studioDraftTimer);
 const owner=state?.me?.id;
 if(owner&&studioDraftAccess===owner)return studioDraftBuffer.flush(owner,{keepalive:true});
}
window.addEventListener('pagehide',flushStudioDrafts);
window.addEventListener('online',async()=>{
 const owner=state?.me?.id;
 if(!owner)return;
 try{await syncStudioDrafts(owner);}catch{}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)void flushStudioDrafts();else if(page==='home' && Date.now()-feedUpdated>60000 && !dialog.open && !outfitBusy && !submitting && !creating && !lookWriting && !recording)void refreshHome();});
async function discardStudioDraft(entry,{published=false}={}){
 const owner=state.me.id;
 if(entry.conflict){studioDraftBuffer.remove(owner,entry.id);return;}
 await studioDraftBuffer.flush(owner);
 if(state.me.id!==owner)return;
 const row=studioDraftBuffer.pending(owner).find(item=>item.id===entry.id);
 const revision=entry.local||published?studioDraftRevisions.get(entry.id)??entry.revision:entry.revision;
 if(row?.attempt&&!revision&&!published)throw new Error('Reconnect to discard this draft.');
 if(revision){
  const query=new URLSearchParams({id:entry.id,revision,owner});
  const response=await fetch('/api/studio/draft?'+query,{method:'DELETE'});
  if(!response.ok&&response.status!==404)throw new Error(response.status===409?'This draft changed on another device.':'Could not discard this draft.');
 }
 studioDraftBuffer.remove(owner,entry.id);
 studioDraftRevisions.delete(entry.id);
}
function studioDraftIssue(entry,petState){
 const recipe=entry.recipe;
 if(!validStudioDraftRecipe(recipe))return 'This older draft cannot be opened.';
 if(entry.conflict)return 'This draft changed on another device.';
 const item=outfitLibrary.find(item=>item.id===recipe.outfitId);
 const source=recipe.outfitId==='current'?{look,revision:0}:item;
 if(!source||source.revision!==recipe.revisions.outfit||!sameLook(source.look,recipe.look))return 'The look used in this draft changed.';
 for(const photo of [recipe,...(recipe.photos??[])]){
  if(photo.venue&&!venueById(photo.venue))return 'The location used in this draft is unavailable.';
  if(photo.petRevision&&(!petState?.pet||petState.revision!==photo.petRevision))return 'The pet used in this draft changed.';
 }
}
function studioRecipeStyle(recipe,petState){
 const venue=venueById(recipe.venue);
 return {filter:recipe.photoStyle,effect:recipe.effect,light:recipe.light,grade:structuredClone(recipe.grading),
  ...(recipe.finish?{finish:recipe.finish}:{}),...(venue?.asset?{venueAsset:venue.asset}:venue?{venue:venue.design}:{}),
  ...(recipe.petRevision&&petState?.pet&&recipe.petRevision===petState.revision?{pet:petState.pet,petCapture:{...recipe.petCapture}}:{}),
 };
}
function restoreStudioDraft(entry,{copy=false,recover=false}={}){
 const recipe=structuredClone(entry.recipe),petState=draft?.petProfile??studioDraftPet??petProfile;
 if(!validStudioDraftRecipe(recipe))return;
 const issue=studioDraftIssue(entry,petState);
 if(issue&&!recover)return;
 const currentLook={...look},currentTags=catalog().worn.map(({id,slot})=>({id,slot}));
 const outfit=outfitLibrary.find(item=>item.id===recipe.outfitId);
 const requestId=copy||recover?crypto.randomUUID():recipe.requestId;
 const studioId=copy||recover?crypto.randomUUID():entry.id;
 const upgrade=photo=>{
  photo.requestId=requestId;
  if(!recover)return;
  photo.outfitId=outfit?.id??'current';
  photo.revisions={outfit:outfit?.revision??0};
  photo.look={...(outfit?.look??currentLook)};
  photo.name=outfit?.name??'Current look';
  if(photo.venue&&!venueById(photo.venue))photo.venue=null;
  if(photo.petRevision&&(!petState?.pet||petState.revision!==photo.petRevision)){delete photo.petRevision;delete photo.petCapture;}
 };
 upgrade(recipe);
 for(const photo of recipe.photos??[])upgrade(photo);
 outfitWizardStage=recipe.outfitWizardStage;
 outfitWizardTab=recipe.outfitWizardTab;
 outfitWizardAdjustment=recipe.outfitWizardAdjustment;
 studioDraftPending=undefined;
 studioDraftPreview=undefined;
 draft={wizard:true,lockedOutfit:false,studioOwner:state.me.id,studioId,studioRevision:copy||recover?0:entry.revision,
  outfitId:recipe.outfitId==='current'?undefined:recipe.outfitId,outfitRevision:recipe.revisions.outfit||undefined,
  outfitName:recipe.name??'Current look',outfitTags:outfit?.preview?.tags??currentTags,kind:recipe.kind,requestId,
  currentLook,currentTags,look:recipe.look,shot:{...defaultShot,...recipe.shot,manual:{...neutralPose(),...recipe.shot.manual}},
  style:studioRecipeStyle(recipe,petState),petProfile:petState,petRevision:recipe.petRevision,venue:recipe.venue??undefined,
  photos:recipe.photos??[],photoIndex:recipe.photoIndex,caption:recipe.caption??0,tagItems:recipe.tagItems??true,
 };
 if(!state.entered&&scoreBrief(state.brief,draft.look,draft.shot,Boolean(draft.venue),draft.style)>0)draft.brief=state.brief.id;
 renderOutfitWizard();
 if(copy||recover)autosaveStudioDraft();
}
function renderStudioDrafts(rows,error){
 const content=rows.map(entry=>{
  const issue=studioDraftIssue(entry,studioDraftPet);
  const id=esc(entry.id);
  return `<li><strong>${esc(t(entry.name??'Current look'))}</strong> <time datetime="${new Date(entry.updatedAt).toISOString()}">${esc(new Date(entry.updatedAt).toLocaleString())}</time>
    ${entry.local?'<p>Saved on this device</p>':''}${issue?`<p>${esc(t(issue))}</p>`:''}
    <div class="outfit-toolbar">${validStudioDraftRecipe(entry.recipe)?`<button data-action="studio-draft-preview" data-id="${id}">Preview</button>${issue?`<button data-action="studio-draft-recover" data-id="${id}">Recover copy</button>`:`<button class="primary" data-action="studio-draft-resume" data-id="${id}">Resume</button><button data-action="studio-draft-duplicate" data-id="${id}">Duplicate</button>`}`:''}
    <button data-action="studio-draft-discard" data-id="${id}">Discard</button></div></li>`;
 }).join('');
 modal('Drafts',`<p>${esc(t('Drafts are private.'))}</p>${error?`<p role="status">${esc(t(error))}</p>`:content?`<ul class="studio-draft-list">${content}</ul>`:'<p>No drafts yet.</p>'}`);
}
async function openStudioDrafts(){
 const owner=state.me.id;
 const wasOpen=dialog.open;
 modal('Drafts','<p role="status">Loading drafts…</p>');
 const list=dialog.querySelector('[role=status]');
 let rows,error;
 const tasks=await Promise.allSettled([syncStudioDrafts(owner),loadOutfits(),api('pet')]);
 if(!list?.isConnected||!dialog.open||state.me.id!==owner||!['studio','star','runway'].includes(page))return;
 studioDraftPet=tasks[2].status==='fulfilled'?tasks[2].value:petProfile;
 if(tasks[0].status==='fulfilled')rows=tasks[0].value;
 else error=tasks[0].reason.status===401?'Link your character to use Studio drafts.':'Drafts are unavailable. Try again when you reconnect.';
 studioDraftPreview=rows??[];
 renderStudioDrafts(studioDraftPreview,error);
 if(wasOpen)dialog.querySelector('[data-action=close]')?.focus();
}
function captureEditorialPhoto(){const recipe=structuredClone(studioDraftRecipe());delete recipe.photos;delete recipe.photoIndex;return recipe;}
function saveEditorialPhoto(){if(Number.isInteger(draft.photoIndex))draft.photos[draft.photoIndex]=captureEditorialPhoto();}
function loadEditorialPhoto(index){const photo=draft.photos[index];if(!photo)return;draft.photoIndex=index;draft.shot=structuredClone(photo.shot);draft.style.filter=photo.photoStyle;draft.style.effect=photo.effect;draft.style.light=photo.light;draft.style.grade=structuredClone(photo.grading);if(photo.finish)draft.style.finish=photo.finish;else delete draft.style.finish;draft.venue=photo.venue??undefined;const venue=venueById(draft.venue);delete draft.style.venue;delete draft.style.venueAsset;if(venue?.asset)draft.style.venueAsset=venue.asset;else if(venue)draft.style.venue=venue.design;if(photo.petRevision){draft.petRevision=photo.petRevision;draft.style.pet=draft.petProfile.pet;draft.style.petCapture=structuredClone(photo.petCapture);}else{delete draft.petRevision;delete draft.style.pet;delete draft.style.petCapture;}}
function renderOutfitWizard(){
 if(!draft?.wizard)return;
 if(!draft.studioId){draft.studioId=crypto.randomUUID();draft.studioRevision=0;draft.studioOwner=state.me.id;studioDraftPending=undefined;void loadStudioDraft(draft);}
 const poseEditorOpen=Boolean(dialog.querySelector('[data-wizard-preset]')?.closest('details')?.open);
 const stage=outfitWizardStage,grade=draft.style.grade;
 const options=(list,value)=>list.map((label,index)=>`<option value="${index}" ${index===value?'selected':''}>${esc(label)}</option>`).join('');
 const controls=stage==='Shoot'?`<div class="wizard-controls"><label>Type <select data-wizard-kind><option value="photo" ${draft.kind==='photo'?'selected':''}>Photo</option><option value="clip" ${draft.kind==='clip'?'selected':''}>Clip</option></select></label><label>Pose <select data-wizard-shot="pose">${options(shots.pose,draft.shot.pose)}</select></label><label>Framing <select data-wizard-shot="frame">${options(shots.frame,draft.shot.frame)}</select></label><label>Venue <select data-wizard-venue><option value="">No venue</option>${catalog().venues.map(v=>`<option value="${esc(v.id)}" ${v.id===draft.venue?'selected':''}>${esc(v.name)}</option>`).join('')}</select></label>${draft.petProfile?.pet?`<label><input type="checkbox" data-wizard-pet ${draft.petRevision?'checked':''}> Include pet</label>`:''}</div>`:
 stage==='Edit'?`<div class="outfit-toolbar"><button data-action="wizard-tab" data-id="Filter" aria-pressed="${outfitWizardTab==='Filter'}">Filter</button><button data-action="wizard-tab" data-id="Adjust" aria-pressed="${outfitWizardTab==='Adjust'}">Adjust</button><button data-action="wizard-reset">Reset</button><button type="button" data-wizard-before>Hold for original</button></div>${outfitWizardTab==='Filter'?`<div class="filter-strip wizard-filters">${photoFilters.map((name,index)=>`<button data-action="wizard-filter" data-id="${esc(name)}" aria-pressed="${name===draft.style.filter}"><canvas data-wizard-thumb="${index}" width="90" height="112" aria-hidden="true"></canvas><span>${esc(name)}</span></button>`).join('')}</div><label>Intensity <input type="range" min="0" max="100" step="1" data-wizard-grade="intensity" value="${grade.intensity}"></label>`:`<label>Adjustment <select data-wizard-adjustment>${gradeKeys.filter(k=>k!=='intensity').map(key=>`<option value="${key}" ${outfitWizardAdjustment===key?'selected':''}>${esc(t(key))}${grade[key]?' •':''}</option>`).join('')}</select></label><label>${esc(t(outfitWizardAdjustment))} <input type="range" min="-100" max="100" step="1" data-wizard-grade="${outfitWizardAdjustment}" value="${grade[outfitWizardAdjustment]}"></label>`}`:
 `<form id="wizard-publish" data-submit="publish">${state.communityEnabled?'<p class="muted">Posts are also shared to PGS Community.</p>':''}<label>Caption <select name="caption">${captionChoices.map((text,i)=>`<option value="${i}" ${i===(draft.caption??0)?'selected':''}>${esc(text)}</option>`).join('')}</select></label>${draft.outfitTags?.length?`<label><input type="checkbox" name="tagItems" ${draft.tagItems===false?'':'checked'}> Tag brand items</label>`:''}<p class="muted">${esc(draft.venue?venueById(draft.venue)?.name??'Venue':clothes.scene[draft.look.scene][0])}</p></form>`;
 modal(`${t(stage)} · ${esc(t(draft.outfitName))}`,`<p class="muted">Shoot / Edit / Share</p><p class="sr-only" data-studio-draft-status role="status"></p><canvas id="wizard-preview" class="preview recipe-preview" width="720" height="896" aria-label="Post preview"></canvas>${controls}<div class="outfit-toolbar wizard-footer">${stage!=='Shoot'?'<button data-action="wizard-back">Back</button>':''}${stage!=='Share'?`<button class="primary" data-action="wizard-next">${stage==='Shoot'?'Capture':'Next'}</button>`:`<button class="primary" type="submit" form="wizard-publish" value="post">Post</button>${draft.brief?'<button class="secondary" type="submit" form="wizard-publish" value="brief">Enter brief</button>':''}`}</div>`);
 if(draft.kind==='photo'&&draft.photos?.length)dialog.querySelector('.form-error').insertAdjacentHTML('afterend',`<div class="editorial-sheet" aria-label="Editorial photos">${draft.photos.map((photo,index)=>`<div><canvas data-editorial-thumb="${index}" width="72" height="90"></canvas><span>${esc(t('Photo'))} ${index+1}</span><div class="editorial-actions"><button data-action="editorial-edit" data-id="${index}" aria-label="${esc(t('Edit photo'))} ${index+1}">${icon('edit')}</button><button data-action="editorial-move" data-id="${index}" ${index===0?'disabled':''} aria-label="${esc(t('Move photo earlier'))} ${index+1}">&lt;</button><button data-action="editorial-remove" data-id="${index}" aria-label="${esc(t('Remove photo'))} ${index+1}">${icon('trash')}</button></div></div>`).join('')}</div>${stage==='Edit'&&draft.photos.length<4?'<button data-action="editorial-add">Add another photo</button>':''}`);
 if(studioDraftPending)dialog.querySelector('.form-error').insertAdjacentHTML('afterend',`<div class="outfit-toolbar" role="status"><span>Unsaved draft from ${esc(new Date(studioDraftPending.updatedAt).toLocaleDateString())}. Restore?</span><button data-action="studio-draft-restore">Restore</button><button data-action="studio-draft-new">Start new</button><button data-action="studio-draft-discard">Discard</button></div>`);
 if(stage==='Shoot'){
  const extra=dialog.querySelector('.wizard-controls');
  if(!draft.lockedOutfit)extra.insertAdjacentHTML('afterbegin',`<label>Look <select data-wizard-outfit><option value="">Current look</option>${outfitsOnline?outfitLibrary.map(item=>`<option value="${esc(item.id)}" ${draft.outfitId===item.id?'selected':''}>${esc(item.name)}</option>`).join(''):''}</select></label>`);
  if(draft.kind==='photo')extra.insertAdjacentHTML('beforeend',`<label>Photo finish <select data-wizard-finish>${photoFinishes.map(name=>`<option value="${esc(name)}" ${name===(draft.style.finish??photoFinishes[0])?'selected':''}>${esc(name)}</option>`).join('')}</select></label>`);
  if(draft.kind==='clip')extra.insertAdjacentHTML('beforeend',`<div class="wizard-motion"><label>Clip motion <select data-wizard-motion>${motions.map((name,index)=>`<option value="${index}" ${index===5&&(draft.shot.sequence?.length??0)<2?'disabled':''} ${draft.shot.motion===index?'selected':''}>${esc(motionLabel(name,index))}</option>`).join('')}</select></label><div class="wizard-motion-chips" role="group" aria-label="${esc(t('Clip motion'))}">${motions.map((name,index)=>`<button type="button" data-wizard-motion-choice="${index}" ${index===5&&(draft.shot.sequence?.length??0)<2?'disabled':''} aria-pressed="${draft.shot.motion===index}">${esc(motionLabel(name,index))}</button>`).join('')}</div></div>`);
  if(draft.petRevision){const capture=draft.style.petCapture;extra.insertAdjacentHTML('beforeend',`<label>Pet position <select data-wizard-pet-position>${Object.entries(petPositions).filter(([key])=>key!=='lap'||petCanSitOnLap(draft.shot,draft.kind)).map(([key,label])=>`<option value="${key}" ${capture.position===key?'selected':''}>${esc(label)}</option>`).join('')}</select></label><label>Pet pose <select data-wizard-pet-pose>${Object.entries(petPoses).filter(([key])=>capture.position!=='lap'||key==='sitting').map(([key,label])=>`<option value="${key}" ${capture.pose===key?'selected':''}>${esc(label)}</option>`).join('')}</select></label>`);}
  if(draft.shot.pose===3)extra.insertAdjacentHTML('afterend',`<details><summary>Pose editor</summary><label>Fashion pose <select data-wizard-preset><option value="">Choose a pose</option>${fashionPoses.map((pose,index)=>`<option value="${index}">${esc(pose.name)}</option>`).join('')}</select></label><div class="pose-sliders">${Object.entries(poseControls).map(([key,p])=>`<label>${esc(t(poseLabels[key]))}<input type="range" data-wizard-pose="${key}" min="${p.min}" max="${p.max}" step="1" value="${draft.shot.manual?.[key]??0}"></label>`).join('')}</div>${draft.kind==='clip'?`<div class="outfit-toolbar">${[0,1,2].map(index=>`<button data-action="wizard-capture-pose" data-id="${index}">${t('Capture pose')} ${index+1}</button>`).join('')}<button data-action="wizard-clear-poses">Clear sequence</button></div>`:''}</details>`);
  if(draft.shot.pose===3&&draft.kind==='clip')dialog.querySelector('[data-wizard-preset]').closest('details').insertAdjacentHTML('beforeend',`<label>Easing <select data-wizard-easing><option value="smooth" ${draft.shot.easing!=='linear'?'selected':''}>Smooth</option><option value="linear" ${draft.shot.easing==='linear'?'selected':''}>Linear</option></select></label><label><input type="checkbox" data-wizard-loop ${draft.shot.loop?'checked':''}> Loop sequence</label><div class="outfit-toolbar">${(draft.shot.sequence??[]).map((_,index)=>`<button data-action="wizard-recall-pose" data-id="${index}">${t('Edit pose')} ${index+1}</button>`).join('')}</div>`);
  if(poseEditorOpen&&draft.shot.pose===3)dialog.querySelector('[data-wizard-preset]').closest('details').open=true;
 }
 localize(dialog);
 drawWizardPreview();
 for(const canvas of dialog.querySelectorAll('[data-editorial-thumb]')){const photo=draft.photos[Number(canvas.dataset.editorialThumb)],venue=venueById(photo.venue);drawPhoto(canvas,photo.look,0,photo.shot,{filter:photo.photoStyle,effect:photo.effect,light:photo.light,grade:photo.grading,...(photo.finish?{finish:photo.finish}:{}),...(photo.petRevision?{pet:draft.petProfile.pet,petCapture:photo.petCapture}:{}),...(venue?.asset?{venueAsset:venue.asset}:venue?{venue:venue.design}:{})});}
 if(draft.kind==='clip'&&stage!=='Edit'){
  const current=draft,canvas=dialog.querySelector('#wizard-preview'),start=performance.now(),shouldDraw=createFrameBudget();
  const frame=now=>{if(draft!==current||!canvas?.isConnected)return;if(!document.hidden&&shouldDraw(now)){const style={...current.style};delete style.grade;const elapsed=current.shot.motion===5&&current.shot.loop===false?Math.min(now-start,2600):(now-start)%2600;drawPhoto(canvas,current.look,elapsed/1000,current.shot,style);}requestAnimationFrame(frame);};requestAnimationFrame(frame);
 }
 if(stage==='Edit'&&outfitWizardTab==='Filter'){
  const previews=Array.from(dialog.querySelectorAll('[data-wizard-thumb]'),canvas=>({canvas,filter:photoFilters[Number(canvas.dataset.wizardThumb)]}));
  void loadRenderer().then(()=>requestAnimationFrame(()=>{
   if(!dialog.open||!previews[0]?.canvas.isConnected||!draft?.wizard)return;
   if(rendererModule)rendererModule.drawFilterPreviews(previews,draft.look,draft.shot,draft.style);
   else for(const {canvas,filter} of previews)drawPhoto(canvas,draft.look,0,draft.shot,{...draft.style,filter});
  }));
 }
}
function drawWizardPreview(before=false){if(!draft?.wizard)return;const canvas=dialog.querySelector('#wizard-preview');if(canvas){const style=before?{...draft.style,filter:'Original',grade:{version:2,...defaultGrade}}:{...draft.style};if(draft.kind==='clip')delete style.grade;drawPhoto(canvas,draft.look,0,draft.shot,style);}}
dialog.addEventListener('click',event=>{const choice=event.target.closest('[data-wizard-motion-choice]');if(!choice||!draft?.wizard)return;const select=dialog.querySelector('[data-wizard-motion]');select.value=choice.dataset.wizardMotionChoice;select.dispatchEvent(new Event('change',{bubbles:true}));});
dialog.addEventListener('click',event=>{if(event.target.closest('[data-action^="wizard-"]'))queueMicrotask(autosaveStudioDraft);});
dialog.addEventListener('input',event=>{
 if(!draft?.wizard)return;
 const el=event.target;
 if(el.matches('#wizard-publish [name=caption]')&&captionChoices[Number(el.value)]!==undefined){draft.caption=Number(el.value);autosaveStudioDraft();return;}
 if(el.matches('#wizard-publish [name=tagItems]')){draft.tagItems=el.checked;autosaveStudioDraft();return;}
 const poseKey=el.dataset.wizardPose;
 if(Object.hasOwn(poseControls,poseKey)){const value=Number(event.target.value),bounds=poseControls[poseKey];if(Number.isInteger(value)&&value>=bounds.min&&value<=bounds.max){draft.shot.manual[poseKey]=value;if(draft.style.petCapture?.position==='lap'&&!petCanSitOnLap(draft.shot,draft.kind))draft.style.petCapture={...defaultPetCapture};drawWizardPreview();autosaveStudioDraft();}return;}
 const key=el.dataset.wizardGrade;
 if(gradeKeys.includes(key)){draft.style.grade[key]=Number(el.value);drawWizardPreview();autosaveStudioDraft();}
});
dialog.addEventListener('change',event=>{
 if(event.target.matches('select[data-language]')){selectLanguage(event.target.value);localize(dialog);return;}
 if(!draft?.wizard)return;
 const el=event.target;
 if(el.matches('#wizard-publish [name=caption]')&&captionChoices[Number(el.value)]!==undefined){draft.caption=Number(el.value);autosaveStudioDraft();return;}
 if(el.matches('#wizard-publish [name=tagItems]')){draft.tagItems=el.checked;autosaveStudioDraft();return;}
 queueMicrotask(autosaveStudioDraft);
 if(el.matches('[data-wizard-outfit]')&&!draft.lockedOutfit){draft.photos=[];draft.photoIndex=undefined;const item=outfitLibrary.find(o=>o.id===el.value);if(el.value&&!item)return;if(item){draft.outfitId=item.id;draft.outfitRevision=item.revision;draft.outfitName=item.name;draft.look={...item.look};draft.outfitTags=item.preview?.tags??[];}else{delete draft.outfitId;delete draft.outfitRevision;draft.outfitName='Current look';draft.look={...draft.currentLook};draft.outfitTags=draft.currentTags;}renderOutfitWizard();return;}
 if(el.matches('[data-wizard-preset]')){const preset=fashionPoses[Number(el.value)];if(el.value!==''&&preset){draft.shot.manual={...neutralPose(),...preset.joints};renderOutfitWizard();}return;}
 if(el.matches('[data-wizard-adjustment]')){outfitWizardAdjustment=el.value;renderOutfitWizard();return;}
 if(el.matches('[data-wizard-kind]')){draft.kind=el.value;if(draft.kind==='clip'){delete draft.style.finish;draft.photos=[];draft.photoIndex=undefined;}if(draft.style.petCapture?.position==='lap'&&!petCanSitOnLap(draft.shot,draft.kind))draft.style.petCapture={...defaultPetCapture};renderOutfitWizard();return;}
 if(el.matches('[data-wizard-shot]')){draft.shot[el.dataset.wizardShot]=Number(el.value);if(draft.style.petCapture?.position==='lap'&&!petCanSitOnLap(draft.shot,draft.kind))draft.style.petCapture={...defaultPetCapture};renderOutfitWizard();return;}
 if(el.matches('[data-wizard-motion]')){draft.shot.motion=Number(el.value);renderOutfitWizard();return;}
 if(el.matches('[data-wizard-easing]')&&['smooth','linear'].includes(el.value)){draft.shot.easing=el.value;return;}
 if(el.matches('[data-wizard-loop]')){draft.shot.loop=el.checked;return;}
 if(el.matches('[data-wizard-finish]')&&photoFinishes.includes(el.value)){draft.style.finish=el.value;drawWizardPreview();return;}
 if(el.matches('[data-wizard-venue]')){const venue=venueById(el.value);draft.venue=venue?.id;delete draft.style.venue;delete draft.style.venueAsset;if(venue?.asset)draft.style.venueAsset=venue.asset;else if(venue)draft.style.venue=venue.design;drawWizardPreview();return;}
 if(el.matches('[data-wizard-pet]')){if(el.checked&&draft.petProfile?.pet){draft.petRevision=draft.petProfile.revision;draft.style.pet=draft.petProfile.pet;draft.style.petCapture={...defaultPetCapture};}else{delete draft.petRevision;delete draft.style.pet;delete draft.style.petCapture;}renderOutfitWizard();return;}
 if(el.matches('[data-wizard-pet-position]')){draft.style.petCapture.position=el.value;if(el.value==='lap')draft.style.petCapture.pose='sitting';renderOutfitWizard();return;}
 if(el.matches('[data-wizard-pet-pose]')){draft.style.petCapture.pose=el.value;drawWizardPreview();}
});
dialog.addEventListener('pointerdown',event=>{if(event.target.matches('[data-wizard-before]'))drawWizardPreview(true);});
for(const type of ['pointerup','pointercancel','pointerleave'])dialog.addEventListener(type,event=>{if(event.target.matches('[data-wizard-before]'))drawWizardPreview();},true);
dialog.addEventListener('keydown',event=>{if(event.target.matches('[data-wizard-before]')&&[' ','Enter'].includes(event.key))drawWizardPreview(true);});
dialog.addEventListener('keyup',event=>{if(event.target.matches('[data-wizard-before]')&&[' ','Enter'].includes(event.key))drawWizardPreview();});
dialog.addEventListener('focusout',event=>{if(event.target.matches('[data-wizard-before]'))drawWizardPreview();});

const petFields=['species','breed','name','coat','pattern','size','accessory'];
function petFormValue(form){
 return Object.fromEntries(petFields.map(key=>[key,form.elements[key].value]));
}
function renderPetPage(){
 const pet=petProfile.pet??{species:'Dog',breed:'Shiba',name:'Mochi',coat:'Cream',pattern:'Solid',size:'Small',accessory:'None'};
 const options=(values,selected)=>values.map(value=>`<option value="${esc(value)}" ${value===selected?'selected':''}>${esc(value)}</option>`).join('');
 const labels={species:'Species',breed:'Breed',name:'Name',coat:'Coat',pattern:'Pattern',size:'Size',accessory:'Accessory'};
 main.innerHTML=`<section class="pet-editor"><header><h1>Your pet</h1><button class="secondary" data-action="page" data-id="profile">Done</button></header>
 <canvas id="pet-preview" width="450" height="375" aria-label="Pet preview"></canvas>
 <form data-pet-editor><div class="pet-fields">${petFields.map(key=>`<label>${labels[key]}<select name="${key}">${options(key==='breed'?petChoices.breed[pet.species]:petChoices[key],pet[key])}</select></label>`).join('')}</div>
 <p data-pet-error role="alert" hidden></p><div class="outfit-toolbar"><button class="primary" value="save">Save pet</button>${petProfile.pet?'<button class="secondary" value="remove">Remove pet</button>':''}</div></form></section>`;
 localize(main);
 queuePreview(drawPetEditor);
}
function drawPetEditor(){
 const canvas=main.querySelector('#pet-preview'),form=main.querySelector('[data-pet-editor]');
 if(canvas&&form)drawPhoto(canvas,{...look,scene:0,car:0},0,{...defaultShot,frame:1},{
  pet:petFormValue(form),petCapture:{position:'beside',pose:'standing'},
 });
}
main.addEventListener('change',event=>{
 const form=event.target.closest('[data-pet-editor]');
 if(!form)return;
 if(event.target.name==='species'){
  form.elements.breed.innerHTML=petChoices.breed[event.target.value].map(value=>`<option value="${esc(value)}">${esc(t(value))}</option>`).join('');
 }
 queuePreview(drawPetEditor);
});
main.addEventListener('submit',async event=>{
 const form=event.target;
 if(!form.matches('[data-pet-editor]'))return;
 event.preventDefault();
 if(form.getAttribute('aria-busy')==='true')return;
 const pet=event.submitter?.value==='remove'?null:petFormValue(form);
 const controls=[...form.elements];
 form.setAttribute('aria-busy','true');
 controls.forEach(control=>control.disabled=true);
 try {
  petProfile=await write('pet',{pet,revision:petProfile.revision});
  if(!form.isConnected)return;
  renderPetPage();
  main.querySelector('[data-pet-editor] button')?.focus({preventScroll:true});
  announce(pet?'Pet saved.':'Pet removed.');
 }catch(error){
  const note=form.querySelector('[data-pet-error]');
  note.textContent=localizedText(error.message);
  note.hidden=false;
 }finally{
  form.removeAttribute('aria-busy');
  controls.forEach(control=>control.disabled=false);
 }
});

async function composer(kind) {
  if(includePet&&petCapture.position==='lap'&&!petCanSitOnLap(shot,kind)){
    announce(t('Use a still sitting pose or move the pet beside you.'));
    return;
  }
  const owner=state.me.id;
  outfitBusy=true;try{await loadOutfits();}finally{outfitBusy=false;}
  if(page!=='studio'||state.me.id!==owner)return;
  const baseLook={...look};
  draft={wizard:true,lockedOutfit:false,kind,requestId:crypto.randomUUID(),outfitName:'Current look',currentLook:baseLook,
    currentTags:catalog().worn.map(({id,slot})=>({id,slot})),outfitTags:catalog().worn.map(({id,slot})=>({id,slot})),
    venue:currentVenue()?.id,petProfile:{...petProfile},...(includePet&&petProfile.pet?{petRevision:petProfile.revision}:{}),
    look:{...baseLook},shot:{...shot,manual:{...neutralPose(),...shot.manual},...(shot.sequence?{sequence:shot.sequence.map(p=>({...p}))}:{})},
    style:{...venueStyle(),grade:{version:2,...defaultGrade},...(kind==='photo'?{finish:photoFinishes[1]}:{})}};
  outfitWizardStage='Shoot';outfitWizardTab='Filter';outfitWizardAdjustment='brightness';renderOutfitWizard();
}
function updatePhotoFinishNote(canvas){
 const note=dialog.querySelector('#photo-finish-note');if(!note)return;
 note.textContent=draft?.style.finish==='Magazine finish'&&canvas.dataset.renderFinish!=='loading'?(canvas.dataset.renderFinish==='magazine'?t('Studio retouch · soft background · refined lighting'):t('Magazine finish is unavailable.')):'';
}
for(const type of ['previewloaded','previewrestored'])dialog.addEventListener(type,event=>{
 if(event.target.id==='draft-preview')updatePhotoFinishNote(event.target);
});
dialog.addEventListener('change',event=>{
 if(!draft||draft.kind!=='photo'||!event.target.matches('select[data-photo-finish]')||!photoFinishes.includes(event.target.value))return;
 releaseTouchSelect(event.target);draft.style.finish=event.target.value;
 const canvas=dialog.querySelector('#draft-preview');drawPhoto(canvas,draft.look,0,draft.shot,draft.style);updatePhotoFinishNote(canvas);
});

function commentDialog(id) {
  const post = state.posts.find(item => item.id === id);
  if (!post) return;
  modal('Comments', `<div class="comments">${post.comments.map(comment=>`<p><b>@${esc(comment.handle)}</b> ${esc(comment.text)}</p>`).join('')||'<p class="muted">Be the first to comment.</p>'}</div><form data-submit="comment" data-id="${esc(id)}"><label>Choose a comment<select name="choice">${commentChoices.map((text,i)=>`<option value="${i}">${esc(text)}</option>`).join('')}</select></label><button class="primary">Comment</button></form>`);
}

dialog.addEventListener('cancel',event=>{if(submitting)event.preventDefault();});
dialog.addEventListener('close', () => {
  void flushStudioDrafts();studioDraftPending=undefined;studioDraftPreview=undefined;
  if(dialog.querySelector('[data-venue-picker]'))venueThumbs.stop();
  draft = undefined;
  if(page==='studio')updateStage();
});

main.addEventListener('toggle', event => {
  if (!event.target.matches('details[data-fine-tuning]')) return;
  const {fineTuning} = event.target.dataset;
  if (event.target.open) openFineTuning.add(fineTuning);
  else openFineTuning.delete(fineTuning);
}, true);

document.addEventListener('click', event=>{for(const menu of document.querySelectorAll('.card-menu[open]'))if(!menu.contains(event.target)||event.target.closest('button'))menu.open=false;});
document.addEventListener('keydown', event=>{if(event.key==='Escape'){const menu=document.querySelector('.card-menu[open]');if(menu){event.preventDefault();menu.open=false;menu.querySelector('summary').focus();}}});
main.addEventListener('submit',event=>{
  if(page!=='explore'||!event.target.matches('[data-discover-search]'))return;
  event.preventDefault();
  readDiscoverForm(event.target);
  void searchDiscover();
});
document.addEventListener('click', async event => {
  const discoverLink=event.target.closest('a[data-discover-target]');
  if(discoverLink&&event.button===0&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey){
    event.preventDefault();
    try{await navigate(discoverLink.dataset.discoverTarget,discoverLink.dataset.id);}catch(error){announce(error.message);}
    return;
  }
  const postLink=event.target.closest('a[data-post-link]');
  if(postLink&&event.button===0&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey){
    event.preventDefault();
    try{await navigate('post',postLink.dataset.postLink);}catch(error){announce(error.message);}
    return;
  }
  const button = event.target.closest('button[data-action]');
  if(!button)return;
  const viewOnly=editorActive()&&profileEdits.busy&&['rotate','profile-toggle-controls','zoom-in','zoom-out','reset-zoom','editor-mode','group'].includes(button.dataset.action);
  if(editorActive()&&profileEdits.busy&&!viewOnly)await profileEdits.wait();
  if (recording || (lookWriting&&!viewOnly) || submitting || creating || outfitBusy) return;
  const { action, id } = button.dataset;
  if (action === 'more-posts') return loadMorePosts(button);
  if (action === 'feed-refresh') return refreshHome();
  if (action === 'feed-new') { applyHomeFeed(pendingFeed); window.scrollTo(0,0); return; }
  button.disabled = true;
  try {
    switch (action) {
      case 'profile-settings': modal(t('Settings'),languageControl());break;
      case 'profile-studio': await navigate('studio');break;
      case 'discover-filters': {const panel=main.querySelector('#discover-filters');const open=button.getAttribute('aria-expanded')!=='true';button.setAttribute('aria-expanded',String(open));panel.classList.toggle('is-open',open);break;}
      case 'discover-tab':
        if(page!=='explore'||!Object.hasOwn(discoverCategories,id)||id===discover.category)break;
        readDiscoverForm(main.querySelector('[data-discover-search]'));
        Object.assign(discover,{category:id,filter:'',records:[],nextCursor:null,loaded:true});
        renderExplore();
        for(const tab of document.querySelectorAll('button[data-action=discover-tab]')){
          const active=tab.dataset.id===id;
          tab.setAttribute('aria-pressed',String(active));
          if(active&&tab.getClientRects().length)tab.focus({preventScroll:true});
        }
        void searchDiscover();break;
      case 'discover-clear': {
        if(page!=='explore')break;
        const form=main.querySelector('[data-discover-search]');
        form.elements.q.value='';
        if(form.elements.brand)form.elements.brand.value='';
        Object.assign(discover,{q:'',brand:''});
        form.elements.q.focus({preventScroll:true});
        void searchDiscover();break;
      }
      case 'discover-more': if(page==='explore')void searchDiscover({append:true,focus:true});break;
      case 'discover-retry': if(page==='explore')void searchDiscover({append:Boolean(discover.nextCursor),focus:Boolean(discover.nextCursor)});break;
      case 'brand-panel': if(page==='brand'&&ownBrand()?.id===(profileId??ownBrand()?.id)&&['collection','edit','design'].includes(id)){brandPanel=id;if(id==='collection'){brandFilter='All';brandPage=1;await refresh();}else renderBrand();}break;
      case 'brand-filter': if(page==='brand'&&(id==='All'||Object.hasOwn(designCategoryLabels,id))){brandFilter=id;brandPage=1;await refresh();}break;
      case 'collect-brand-item': {const item=itemById(id);if(!item)break;await write('collect-brand-item',{item:id,collect:!item.collected});await refresh();break;}
      case 'brand-prev': if(brandPage>1){brandPage--;await refresh();}break;
      case 'brand-next': if(brandPage<brandPageData.totalPages){brandPage++;await refresh();}break;
      case 'brand-retired': showRetired=!showRetired;brandPage=1;await refresh();break;
      case 'retire-brand-item': modal(showRetired?'Restore item?':'Retire item?',`<p>${showRetired?'Restore this item to the active collection?':'Retire this item? You can restore it later.'}</p><button data-action="confirm-retire-brand-item" data-id="${esc(id)}">${showRetired?'Restore':'Retire'}</button><button data-action="close">Cancel</button>`);break;
      case 'confirm-retire-brand-item': await write('retire-brand-item',{item:id,retired:!showRetired});dialog.close();brandPage=1;await refresh();break;
      case 'my-brand': await navigate('brand',ownBrand()?.id);break;
      case 'brand': await navigate('brand',id);break;
      case 'my-venue': venueDraftId=undefined;await navigate('venue',ownVenue()?.id);break;
      case 'venue': venueDraftId=undefined;await navigate('venue',id);break;
      case 'visit-venue': selectedVenue=id;shootBrief=false;await navigate('studio');break;
      case 'browse-venues': if(page==='studio')showVenuePicker();break;
      case 'pick-venue':
        if(page!=='studio'||!venueById(id))break;
        selectedVenue=id;
        dialog.close();
        renderStudio();
        main.querySelector('[data-action=browse-venues]')?.focus({preventScroll:true});
        break;
      case 'try-brand-item': await write('try-brand-item',{item:id});await openWardrobeItem(id,{title:itemById(id)?.name});break;
      case 'edit-lookbook': editingLookbook=id;renderBrand();break;
      case 'cancel-lookbook': editingLookbook=null;renderBrand();break;
      case 'retire-lookbook': await write('retire-lookbook',{id,retired:button.dataset.retired!=='true'});await refresh();break;
      case 'view-lookbook': {const book=featuredLookbooks.find(x=>x.id===id);if(!book)break;modal(esc(dropTitle(book)),`<p>${esc(book.brandName)}</p><button data-action="collect-lookbook" data-id="${esc(id)}">${t('Collect drop')}</button>${book.items.map(i=>`<p>${esc(i.name)} <button data-action="try-brand-item" data-id="${esc(i.id)}">${t('Try on')}</button><button data-action="collect-brand-item" data-id="${esc(i.id)}">${t('Collect')}</button></p>`).join('')}<button data-action="close">${t('Close')}</button>`);break;}
      case 'collect-lookbook': await write('collect-lookbook',{id});dialog.close();await refresh();announce(t('Drop collected.'));break;
      case 'try-lookbook': {const {lookbook:book}=await write('try-lookbook',{id});const design=Object.assign({},...book.cover.map(id=>book.items.find(item=>item.id===id).design));modal(esc(dropTitle(book)),`<canvas id="lookbook-preview" width="360" height="440" aria-label="${esc(t('Try look'))}"></canvas><button data-action="view-lookbook" data-id="${esc(id)}">${t('View drop')}</button><button data-action="close">${t('Close')}</button>`);drawPhoto(dialog.querySelector('#lookbook-preview'),{...look,...design,scene:0,car:0},0,defaultShot,{profileFocus:'full'});break;}
      case 'tagged-wardrobe-item': await openWardrobeItem(id,{post:button.dataset.postId,title:button.dataset.tagTitle,brandName:button.dataset.tagBrand});break;
      case 'wardrobe-context': {
        const context=closetContext;
        if(!context)break;
        wardrobeView='My items';
        modal(esc(context.title??context.item?.name??t('Try on')),`<p role="status">${t('Loading item…')}</p><button data-action="close">Cancel</button>`);
        closetContext=context;
        if(await navigate('outfits')&&dialog.open&&closetContext===context)showClosetItem(context.id,true,context);
        break;
      }
      case 'wardrobe-buy':
      case 'wardrobe-collect': {
        const context=closetContext, item=context?.item;
        if(context?.id!==id||!item||item.owned)break;
        await addWardrobeItem(item);
        if(closetContext===context&&dialog.open){item.owned=true;showClosetItem(id,true,context);}
        break;
      }
      case 'page':
        if (id === 'studio') shootBrief = false;
        await navigate(id);
        break;
      case 'brief-shoot':
        shootBrief = true;
        await navigate('studio');
        break;
      case 'runway-enter': await write('runway/enter',{motion:Number(main.querySelector('[data-runway-motion]').value)}); await refresh(); break;
      case 'runway-vote': await write('runway/vote',{entry_id:id}); await refresh(); break;
      case 'brief-camera':
        if(page==='studio'&&shootBrief&&!state.entered){
          const {shot:cameraShot,style:cameraStyle}=briefCameraSetup(state.brief);
          Object.assign(shot,cameraShot);
          Object.assign(photoStyle,cameraStyle);
          renderStudio();
          main.querySelector('[data-action=brief-camera]')?.focus({preventScroll:true});
        }
        break;
      case 'regular-shoot':
        shootBrief = false;
        renderStudio();
        break;
      case 'person':
        if (dialog.open) dialog.close();
        await navigate('profile', id);
        break;
      case 'connections': {
        const people = state.connections[id].map(profileFor);
        modal(id === 'followers' ? 'Followers' : 'Following', people.map(creatorRow).join('') || '<p class="muted">Nobody here yet.</p>');
        break;
      }
      case 'follow':
        await write('follow', { target: id, active: !profileFor(id).followed });
        if (dialog.open) dialog.close();
        await refresh();
        break;
      case 'like':
      case 'save': {
        const result = await write(action, { post: id, active: button.getAttribute('aria-pressed') !== 'true' });
        const post = state.posts.find(item => item.id === id);
        if (post) {
          post[action === 'like' ? 'liked' : 'saved'] = result.active;
          post.likes = result.likes;
        }
        if (page === 'saved' && action === 'save' && !result.active) {
          state.posts = state.posts.filter(item => item.id !== id);
          render();
        } else if (button.isConnected) {
          button.setAttribute('aria-pressed', String(result.active));
          button.closest('article').querySelector('.like-count').textContent = result.likes;
        }
        break;
      }
      case 'comments': commentDialog(id); break;
      case 'copy-post-link': {
        const url=new URL(postPath(id),location.origin).href;
        try{await navigator.clipboard.writeText(url);announce('Link copied.');}
        catch{modal('Post link',`<input aria-label="${t('Post link')}" value="${esc(url)}" readonly>`);dialog.querySelector('input').select();}
        break;
      }
      case 'profile-pictures': if(profileOwn())await showProfilePictures();break;
      case 'picture-more': if(profileOwn())await showProfilePictures(Number(id));break;
      case 'use-profile-picture': {
        const card=button.closest('[data-post]');
        const carousel=card?.querySelector('.has-carousel canvas[data-recipe]');
        const photo=button.dataset.photo===undefined?(carousel?Number(carousel.dataset.page??0):undefined):Number(button.dataset.photo);
        await write('profile-picture',{post:id,...(photo===undefined?{}:{photo})});
        if(dialog.open)dialog.close();
        await refresh();
        if(card&&photo!==undefined)setCarouselPage(id,photo);
        announce('Profile picture updated.');
        break;
      }
      case 'clear-profile-picture': await write('profile-picture',{post:null});if(dialog.open)dialog.close();await refresh();announce('Profile picture removed.');break;
      case 'zoom-in': case 'zoom-out': if(editorActive()){profileZoom=Math.max(.65,Math.min(2.6,profileZoom*(action==='zoom-in'?1.25:.8)));drawProfileAvatar();}break;
      case 'reset-zoom': if(editorActive()){profileZoom=1;profilePan={x:0,y:0};drawProfileAvatar();}break;
      case 'profile-open': if(profileOwn()){profileEditing=true;profileControlsVisible=true;renderProfile();}break;
      case 'profile-done': if(editorActive()){const returnPage=profileReturnPage;profileReturnPage=undefined;profileEditing=false;profileEdits.clearPreview();tryItem=undefined;if(returnPage)await navigate(returnPage);else{renderProfile();window.scrollTo(0,0);}}break;
      case 'profile-toggle-controls': if(editorActive()){profileControlsVisible=!profileControlsVisible;renderProfile();}break;
      case 'mcp-panel': if(editorActive()){profileMcpInfo=await api('character-connect');showMcpPanel();}break;
      case 'mcp-code': if(editorActive()){pairingCode=await write('character-connect',{action:'pair-code'});showMcpPanel();}break;
      case 'mcp-copy': if(pairingCode?.expires>Date.now()){const text='Connect my Influenca character @'+state.me.handle+' with code '+pairingCode.code;try{await navigator.clipboard.writeText(text);announce('Connection code copied.');}catch{const field=dialog.querySelector('#mcp-code');field?.focus();field?.select();announce('Copy the selected code.');}}break;
      case 'mcp-disconnect': if(editorActive()){await write('character-connect',{action:'unlink'});pairingCode=null;profileMcpInfo=await api('character-connect');renderProfile();showMcpPanel();}break;
      case 'edit-pet': await navigate('pet');break;
      case 'edit': {
        const [first,last]=state.me.name.split(' ');
        const options=(list,chosen)=>list.map((v,i)=>`<option value="${i}" ${v===chosen?'selected':''}>${esc(v)}</option>`).join('');
        modal('Edit profile', `<form data-submit="profile"><label>First name<select name="first">${options(firstNames,first)}</select></label><label>Last name<select name="last">${options(lastNames,last)}</select></label><label>About me<select name="bio">${options(bioChoices,state.me.bio)}</select></label><p class="muted">Your username is based on the name you choose.</p><button class="primary">Save profile</button></form>`);
        break;
      }
      case 'play-recipe': await playRecipe(id); break;
      case 'editor-mode':
        if (!editorActive() || !Object.hasOwn(editorModes,id)) break;
        if (editorMode!==id || !Object.hasOwn(editorModes[id],wardrobeGroup)) {
          editorMode=id;
          await selectEditorGroup(lastEditorGroup[id]);
          main.querySelector('[data-action=editor-mode][aria-pressed=true]')?.focus({preventScroll:true});
        }
        break;
      case 'group':
        if(editorActive()) await selectEditorGroup(id);
        break;
      case 'filter': if (page==='studio' && photoFilters.includes(id)) { photoStyle.filter=id; renderStudio(); main.querySelector('[data-action=filter][aria-pressed=true]')?.focus(); } break;
      case 'effect': if (page==='studio' && photoEffects.includes(id)) { photoStyle.effect=id; renderStudio(); main.querySelector('[data-action=effect][aria-pressed=true]')?.focus(); } break;
      case 'rotate': profileTurn+=Math.PI/2;drawProfileAvatar();break;
      case 'cancel-try': tryItem=undefined;shopRender();break;
      case 'draft-shop': if(page==='outfits'&&wardrobeDraft){draftShop=true;tryItem=undefined;renderWardrobeDraft();}break;
      case 'shop-return': if(page==='outfits'&&draftShop){tryItem=undefined;draftShop=false;shopThumbs.stop();renderOutfits();}break;
      case 'shop-category': if(['All',...Object.keys(shopCategories),'Wishlist'].includes(id)){shopCategory=id;shopPage=1;shopRender();}break;
      case 'shop-previous': shopPage=Math.max(1,shopPage-1);shopRender();break;
      case 'shop-next': shopPage++;shopRender();break;
      case 'shop-try-brand': {
        const item=shopBrandProducts().find(item=>item.id===id);
        if(item){await write('try-brand-item',{item:id});tryItem=item;shopRender();}
        break;
      }
      case 'shop-wishlist': {
        const key=button.dataset.key,index=Number(id),item=itemKey(key,index),owner=state.me.id;
        if(!shopCatalog.some(entry=>entry.id===item)||pendingWishlist.has(item))break;
        const active=!shopWishlist().has(item),importItems=olderWishlist();
        pendingWishlist.set(item,{owner,active});
        wishlistVersion++;
        shopRender();
        const request=wishlistWrites.then(()=>state.me.id===owner?write('shop-wishlist',{item,active,importItems}):null);
        wishlistWrites=request.catch(()=>{});
        try{
          const result=await request;
          if(result&&state.me.id===owner){
            shopWishlistOwner=owner;serverWishlist=result.items;
            try{localStorage.removeItem(shopWishlistKey());}catch{}
          }
        }finally{
          pendingWishlist.delete(item);
          if(state.me.id===owner&&main.querySelector('[data-shop-filters]'))shopRender();
        }
        break;
      }
      case 'shop-buy': {
        const item=shopCatalog.find(entry=>entry.id===id)??shopBrandProducts().find(entry=>entry.id===id);
        if(!item)break;
        await addWardrobeItem(item);shopRender();break;
      }
      case 'wardrobe-view':
        if(page==='outfits'&&!wardrobeDraft){
          wardrobeView=id;
          draftShop=false;tryItem=undefined;shopThumbs.stop();
          renderOutfits();
          if(id==='My items')void loadCloset();
        }
        break;
      case 'closet-filter': closetFilter=id;renderOutfits();break;
      case 'closet-reload': void loadCloset();break;
      case 'closet-item': showClosetItem(id);break;
      case 'closet-try': showClosetItem(id,true);break;
      case 'closet-reset': closetViewer?.reset();break;
      case 'closet-wear': await wearClosetItem(id);break;
      case 'current-look-reset': if(!currentLookViewer?.reset()){releaseCurrentLookViewer();updateCurrentLookViewer();}break;
      case 'current-look-retry': {
        releaseCurrentLookViewer();button.hidden=true;
        main.querySelector('[data-current-look-error]').hidden=true;
        main.querySelector('[data-current-look-fallback]').hidden=true;
        main.querySelector('#current-look-preview').hidden=false;
        main.querySelector('[data-action=current-look-reset]').hidden=false;
        updateCurrentLookViewer();break;
      }
      case 'draft-choice': {const select=main.querySelector(`select[data-draft-key="${CSS.escape(button.dataset.key)}"]`);if(select){select.value=id;select.dispatchEvent(new Event('change',{bubbles:true}));for(const choice of select.parentElement.nextElementSibling?.querySelectorAll('[data-action=draft-choice]')??[])choice.setAttribute('aria-pressed',String(choice.dataset.id===id));}break;}
      case 'closet-add': {const item=closetContext?.id===id?closetContext.item:closetItems.find(entry=>entry.id===id);if(!item?.owned||item.missing||!outfitsOnline)break;wardrobeDraft={owner:state.me.id,name:'My look',look:{...look,...item.design},revision:0,tags:catalog().worn.filter(worn=>wardrobeBrandItems().some(ownedItem=>ownedItem.id===worn.id)).map(({id,slot})=>({id,slot}))};retainDraftTags();if(item.brand){wardrobeDraft.tags=wardrobeDraft.tags.filter(tag=>tag.slot!==item.slot);wardrobeDraft.tags.push({id:item.id,slot:item.slot});}wardrobeCategory='Outfit';wardrobeZoom=1;dialog.close();renderOutfits();break;}
      case 'post-outfit': {const item=outfitLibrary.find(o=>o.id===id);if(!item||!outfitsOnline)break;const owner=state.me.id;outfitBusy=true;try{const petState=await api('pet');if(page!=='outfits'||state.me.id!==owner)break;draft={wizard:true,lockedOutfit:true,outfitId:item.id,outfitRevision:item.revision,outfitName:item.name,outfitTags:item.preview?.tags??[],kind:'photo',requestId:crypto.randomUUID(),look:{...item.look},shot:{...defaultShot,manual:neutralPose(),turn:0},style:{filter:'Original',effect:'None',light:'Editorial',grade:{version:2,...defaultGrade}},petProfile:petState};outfitWizardStage='Shoot';outfitWizardTab='Filter';outfitWizardAdjustment='brightness';renderOutfitWizard();}finally{outfitBusy=false;}break;}
      case 'studio-drafts': await openStudioDrafts();break;
      case 'studio-draft-preview': {
        const entry=studioDraftPreview?.find(item=>item.id===id),recipe=entry?.recipe;
        if(!validStudioDraftRecipe(recipe))break;
        modal(esc(t(entry.name??'Current look')),`<canvas id="studio-draft-preview" class="preview recipe-preview" width="540" height="672" aria-label="Draft preview"></canvas><button data-action="studio-drafts">Back to Drafts</button>`);
        const photo=recipe.photos?.[recipe.photoIndex??0]??recipe;
        drawPhoto(dialog.querySelector('#studio-draft-preview'),photo.look,0,photo.shot,studioRecipeStyle(photo,studioDraftPet));
        break;
      }
      case 'studio-draft-resume':
      case 'studio-draft-duplicate':
      case 'studio-draft-recover': {
        const entry=studioDraftPreview?.find(item=>item.id===id);
        if(entry)restoreStudioDraft(entry,{copy:action==='studio-draft-duplicate',recover:action==='studio-draft-recover'});
        break;
      }
      case 'studio-draft-restore': if(draft?.wizard&&studioDraftPending)restoreStudioDraft(studioDraftPending);break;
      case 'studio-draft-new': if(draft?.wizard){studioDraftPending=undefined;renderOutfitWizard();}break;
      case 'studio-draft-discard': {
        const entry=id?studioDraftPreview?.find(item=>item.id===id):studioDraftPending;
        if(!entry||!confirm(t('Discard this draft?')))break;
        await discardStudioDraft(entry);
        if(id)await openStudioDrafts();
        else{studioDraftPending=undefined;renderOutfitWizard();}
        break;
      }
      case 'carousel-previous': case 'carousel-next': {const canvas=button.closest('[data-post]')?.querySelector('canvas[data-recipe]');setCarouselPage(id,(Number(canvas?.dataset.page)||0)+(action==='carousel-next'?1:-1));break;}
      case 'carousel-page': setCarouselPage(id,Number(button.dataset.page));break;
      case 'wizard-next': if(draft?.wizard){if(outfitWizardStage==='Shoot'){if(draft.kind==='photo'){draft.photos??=[];if(!Number.isInteger(draft.photoIndex)){if(draft.photos.length>=4)break;draft.photoIndex=draft.photos.length;draft.photos.push(captureEditorialPhoto());}else saveEditorialPhoto();}draft.brief=!state.entered&&scoreBrief(state.brief,draft.look,draft.shot,Boolean(draft.venue),draft.style)>0?state.brief.id:undefined;outfitWizardStage=draft.kind==='clip'?'Share':'Edit';}else {if(draft.kind==='photo')saveEditorialPhoto();outfitWizardStage='Share';}renderOutfitWizard();}break;
      case 'editorial-add': if(draft?.wizard&&draft.kind==='photo'&&(draft.photos?.length??0)<4){saveEditorialPhoto();draft.photoIndex=undefined;outfitWizardStage='Shoot';renderOutfitWizard();autosaveStudioDraft();}break;
      case 'editorial-edit': if(draft?.photos?.[Number(id)]){saveEditorialPhoto();loadEditorialPhoto(Number(id));outfitWizardStage='Shoot';renderOutfitWizard();autosaveStudioDraft();}break;
      case 'editorial-move': if(draft?.photos?.[Number(id)]&&Number(id)>0){saveEditorialPhoto();const index=Number(id);[draft.photos[index-1],draft.photos[index]]=[draft.photos[index],draft.photos[index-1]];if(draft.photoIndex===index)draft.photoIndex--;else if(draft.photoIndex===index-1)draft.photoIndex++;renderOutfitWizard();autosaveStudioDraft();}break;
      case 'editorial-remove': if(draft?.photos?.[Number(id)]){const index=Number(id);draft.photos.splice(index,1);if(draft.photos.length){loadEditorialPhoto(Math.min(index,draft.photos.length-1));}else draft.photoIndex=undefined;outfitWizardStage='Shoot';renderOutfitWizard();autosaveStudioDraft();}break;
      case 'wizard-back': if(draft?.wizard){outfitWizardStage=outfitWizardStage==='Share'?(draft.kind==='clip'?'Shoot':'Edit'):'Shoot';renderOutfitWizard();}break;
      case 'wizard-tab': outfitWizardTab=id;renderOutfitWizard();break;
      case 'wizard-capture-pose': if(draft?.wizard&&draft.kind==='clip'){const index=Number(id),frames=draft.shot.sequence??[];if(!Number.isInteger(index)||index<0||index>2||index>frames.length){announce('Capture poses in order.');break;}frames[index]={...neutralPose(),...draft.shot.manual};draft.shot.sequence=frames;renderOutfitWizard();}break;
      case 'wizard-recall-pose': if(draft?.wizard&&draft.shot.sequence?.[Number(id)]){draft.shot.manual={...draft.shot.sequence[Number(id)]};renderOutfitWizard();}break;
      case 'wizard-clear-poses': if(draft?.wizard){delete draft.shot.sequence;if(draft.shot.motion===5)draft.shot.motion=1;renderOutfitWizard();}break;
      case 'wizard-filter':
        if(draft?.wizard&&photoFilters.includes(id)){
          draft.style.filter=id;
          for(const filter of dialog.querySelectorAll('[data-action="wizard-filter"]'))filter.setAttribute('aria-pressed',String(filter.dataset.id===id));
          drawWizardPreview();
        }
        break;
      case 'wizard-reset': if(draft?.wizard){draft.style.filter='Original';draft.style.grade={version:2,...defaultGrade};renderOutfitWizard();}break;
      case 'wardrobe-shop': if(page==='outfits'&&!wardrobeDraft){draftShop=true;tryItem=undefined;renderWardrobeDraft();}break;
      case 'create-wardrobe-draft': wardrobeDraft={owner:state.me.id,name:'My look',look:{...look},revision:0,tags:catalog().worn.filter(item=>wardrobeBrandItems().some(ownedItem=>ownedItem.id===item.id)).map(({id,slot})=>({id,slot}))};wardrobeCategory='Outfit';wardrobeZoom=1;renderOutfits();break;
      case 'edit-wardrobe-draft': {const item=outfitLibrary.find(o=>o.id===id);if(!item||!outfitsOnline)break;const fashion=new Set([...Object.values(designSlots).flat(),'accessory','phone','extra','headwear']);const next={...look};for(const key of fashion)if(Object.hasOwn(next,key))next[key]=item.look[key]??defaultLook[key];wardrobeDraft={owner:state.me.id,id:item.id,name:item.name,look:next,revision:item.revision,tags:(item.preview?.tags??[]).map(tag=>({...tag}))};retainDraftTags();wardrobeZoom=1;renderOutfits();break;}
      case 'wardrobe-zoom-in': wardrobeZoom=Math.min(2.6,wardrobeZoom+.2);drawWardrobeDraft();break;
      case 'wardrobe-zoom-out': wardrobeZoom=Math.max(.65,wardrobeZoom-.2);drawWardrobeDraft();break;
      case 'cancel-wardrobe-draft': wardrobeDraft=undefined;renderOutfits();break;
      case 'save-wardrobe-copy':
      case 'save-wardrobe-draft': {if(!wardrobeDraft||wardrobeDraft.owner!==state.me.id||!outfitsOnline)break;const saved=wardrobeDraft,copy=action==='save-wardrobe-copy';outfitBusy=true;try{await write('outfits',{id:copy?crypto.randomUUID():(saved.id??crypto.randomUUID()),name:saved.name,look:saved.look,revision:copy?0:saved.revision,tags:saved.tags,...(copy&&saved.id?{baseId:saved.id,baseRevision:saved.revision}:{})});wardrobeDraft=undefined;await loadOutfits();if(page==='outfits')renderOutfits();announce('Outfit saved.');}finally{outfitBusy=false;}break;}
      case 'wear-outfit': modal('Wear outfit?',`<p>Wear this saved outfit?</p><button data-action="confirm-wear-outfit" data-id="${esc(id)}">Wear outfit</button><button data-action="close">Cancel</button>`);break;
      case 'confirm-wear-outfit': {const item=outfitLibrary.find(o=>o.id===id);if(!item||!outfitsOnline)break;outfitBusy=true;try{await write('outfits/wear',{id,revision:item.revision,expectedLook:look});dialog.close();await refresh();announce('Outfit worn.');}finally{outfitBusy=false;}break;}
      case 'select-outfits': outfitSelectMode=!outfitSelectMode;outfitSelected.clear();renderOutfits();break;
      case 'edit-outfit-name': {const item=outfitLibrary.find(o=>o.id===id);if(page!=='outfits'||!item||!outfitsOnline)break;modal('Edit outfit name',`<label>Name <select id="outfit-name">${['My look','Everyday','Editorial','Party','Dreamy','Sporty'].map(name=>`<option ${name===item.name?'selected':''}>${esc(name)}</option>`).join('')}</select></label><button class="primary" data-action="save-outfit-name" data-id="${esc(id)}" data-revision="${item.revision}">Save</button><button class="secondary" data-action="close">Discard</button>`);break;}
      case 'save-outfit-name': {const item=outfitLibrary.find(o=>o.id===id);if(page!=='outfits'||!item||!outfitsOnline||outfitBusy)break;outfitBusy=true;try{await write('outfits',{id:item.id,name:dialog.querySelector('#outfit-name').value,look:item.look,revision:Number(button.dataset.revision)});dialog.close();await loadOutfits();renderOutfits();announce('Look saved.');}finally{outfitBusy=false;}break;}
      case 'remove-selected-outfits': if(page==='outfits'&&outfitSelected.size)modal('Remove selected looks?',`<p>Remove ${outfitSelected.size} selected looks?</p><button class="primary" data-action="confirm-remove-selected">Remove selected</button><button class="secondary" data-action="close">Cancel</button>`);break;
      case 'confirm-remove-selected': {if(page!=='outfits'||!outfitsOnline||outfitBusy)break;outfitBusy=true;let failed=0;try{for(const item of outfitLibrary.filter(o=>outfitSelected.has(o.id))){try{await api('outfits/'+encodeURIComponent(item.id)+'?revision='+item.revision,{method:'DELETE'});outfitSelected.delete(item.id);}catch{failed++;}}dialog.close();await loadOutfits();renderOutfits();announce(failed?`${failed} looks could not be removed. Refresh and try again.`:'Selected looks removed.');}finally{outfitBusy=false;}break;}
      case 'reload-outfits': if(editorActive()||page==='outfits'){await loadOutfits();if(page==='outfits')renderOutfits();else renderProfile();}break;
      case 'save-outfit': if((editorActive()||page==='outfits')&&outfitsOnline&&!outfitBusy){outfitBusy=true;try{await saveOutfit(look);if(page==='outfits')renderOutfits();else renderProfile();announce('Look saved.');}finally{outfitBusy=false;}}break;
      case 'import-outfits': {
        if((!editorActive()&&page!=='outfits')||!outfitsOnline)break;
        const entries=localLooks().slice(0,6).filter(Boolean);let failed=0;
        outfitBusy=true;try{for(const saved of entries){try{await saveOutfit(saved,{import:true});}catch{failed++;}}}finally{outfitBusy=false;}
        if(page==='outfits')renderOutfits();else renderProfile();announce(failed?`${failed} device looks could not be imported. They remain on this device.`:'Device looks imported.');break;
      }
      case 'preview-outfit': if(editorActive()||page==='outfits')showOutfit(id);break;
      case 'duplicate-outfit': modal('Duplicate look?',`<p>Create a copy of this saved look?</p><button data-action="confirm-duplicate-outfit" data-id="${esc(id)}">Duplicate</button><button data-action="close">Cancel</button>`);break;
      case 'confirm-duplicate-outfit': {
        const item=outfitLibrary.find(o=>o.id===id);if((!editorActive()&&page!=='outfits')||!outfitsOnline||!item||outfitBusy)break;
        outfitBusy=true;try{await saveOutfit(item.look,{name:item.name,source:id,sourceRevision:item.revision});dialog.close();}finally{outfitBusy=false;}if(page==='outfits')renderOutfits();else renderProfile();announce('Look duplicated.');break;
      }
      case 'remove-outfit': if((editorActive()||page==='outfits')&&outfitLibrary.some(o=>o.id===id))modal('Remove this look?',`<p>This removes the look from My Looks.</p><button class="primary" data-action="confirm-remove-outfit" data-id="${esc(id)}">Remove look</button>`);break;
      case 'confirm-remove-outfit': {
        const item=outfitLibrary.find(o=>o.id===id);if((!editorActive()&&page!=='outfits')||!outfitsOnline||!item)break;
        outfitBusy=true;try{await api('outfits/'+encodeURIComponent(id)+'?revision='+item.revision,{method:'DELETE'});dialog.close();outfitSelected.delete(id);await loadOutfits();if(page==='outfits')renderOutfits();else renderProfile();announce('Look removed.');}finally{outfitBusy=false;}break;
      }
      case 'apply-outfit': {
        const item=outfitLibrary.find(o=>o.id===id);if((!editorActive()&&page!=='outfits')||!outfitsOnline||!item)break;
        outfitBusy=true;try{await write('outfits/apply',{id,revision:item.revision,expectedLook:look});dialog.close();await refresh();announce('Look applied.');}finally{outfitBusy=false;}break;
      }
      case 'confirm-shop-purchase': {
        if(!tryItem || owned(tryItem.key,tryItem.index))break;
        const {key,index}=tryItem;
        modal(t('Confirm purchase'),`<p>${esc(t(clothes[key][index][0]))} - ${shopPrice(key,index)} ${t('Coins')}</p><p>${t('Spend pretend game coins? (no real money)')}</p><button class="primary" data-action="buy-shop-item">${t('Confirm purchase')}</button><button data-action="close">${t('Cancel')}</button>`);break;
      }
      case 'buy-shop-item': {
        if(!tryItem || owned(tryItem.key,tryItem.index))break;
        const {key,index}=tryItem;state.wardrobe=await write('buy',{key,index});dialog.close();tryItem=undefined;shopRender();announce(t('Item purchased.'));break;
      }
      case 'shop-item': {const key=button.dataset.key,index=Number(id);if((page==='outfits'&&draftShop)||editorActive())tryOnItem(key,index);break;}
      case 'random':
      case 'reset-look':
      case 'editorial-look': {
        if (page !== 'profile' || profileId && profileId !== state.me.id) break;
        let nextLook;
        if(action==='random'){
          nextLook={...look};for(const key of Object.keys(shapeControls))nextLook[key]=6+Math.floor(Math.random()*9);for(const key of ['bodyStyle','proportionStyle','faceShape','eyeShape','eyeSize','eyeColor','hairstyle','hair','lipColor','blush','top','bottom','shoes','topColor','bottomColor','topPrint','headwear','earrings','necklace']){
            const options=clothes[key].map((_,index)=>index).filter(index=>owned(key,index));nextLook[key]=options[Math.floor(Math.random()*options.length)];
          }
        } else if(action==='reset-look')nextLook={...defaultLook,scene:look.scene,car:look.car};
        else nextLook={...look,top:5,bottom:4,shoes:3,accessory:6,nails:1,bag:4,hairstyle:0,extra:2,headwear:0,glasses:0,earrings:0,necklace:0,topColor:0,bottomColor:0,topPrint:0,bottomPrint:0};
        tryItem=undefined;
        recording = true;
        try {
          await write('look', nextLook);
          applyLook(nextLook);
          renderProfile();
          main.querySelector(action==='editorial-look'?'[data-action=editorial-look]':'[data-action=outfit][data-id="' + id + '"]')?.focus();
        } finally {
          recording = false;
        }
        break;
      }
      case 'capture-pose': {
        const at=Number(id);shot.sequence??=[];
        if(at>shot.sequence.length){announce('Capture the earlier pose first.');break;}
        shot.sequence[at]={...neutralPose(),...shot.manual};
        if(shot.sequence.length>=2)shot.motion=5;
        renderStudio();break;
      }
      case 'recall-pose': if(shot.sequence?.[Number(id)]){shot.manual={...shot.sequence[Number(id)]};renderStudio();}break;
      case 'clear-sequence': delete shot.sequence;if(shot.motion===5)shot.motion=1;renderStudio();break;
      case 'reset-pose': shot.manual=neutralPose();renderStudio();break;
      case 'reset-expression': delete shot.expression;renderStudio();break;
      case 'preview-motion': {
        if(page!=='studio')break;const canvas=main.querySelector('#stage'),start=performance.now();recording=true;
        try{for(let seconds=0;seconds<2.6;){seconds=await new Promise(resolve=>requestAnimationFrame(now=>resolve((now-start)/1000)));drawPhoto(canvas,look,seconds,shot,venueStyle());}}
        finally{recording=false;updateStage();}break;
      }
      case 'photo': await composer('photo'); break;
      case 'clip': await composer('clip'); break;
      case 'delete':
        modal('Delete this post?', `<form data-submit="delete" data-id="${esc(id)}"><p>This removes the post and its comments from the feed.</p><button class="primary">Delete post</button></form>`);
        break;
      case 'close': dialog.close(); break;
    }
  } catch (error) {
    const feedback=dialog.open&&['closet-wear','wardrobe-buy','wardrobe-collect','wardrobe-context'].includes(action)?dialog.querySelector('.form-error'):null;
    if(feedback){feedback.textContent=t(error.message);feedback.hidden=false;}
    else announce(error.message);
  } finally {
    button.disabled = false;
  }
});

main.addEventListener('submit',async event=>{
 const form=event.target;if(!form.matches('form[data-create]'))return;
 event.preventDefault();if(creating||submitting||recording||lookWriting)return;creating=true;const values=Object.fromEntries(new FormData(form)),btn=event.submitter??form.querySelector('button');btn.disabled=true;
 try{
  const action=form.dataset.create;
  if(action==='lookbook'){const data=new FormData(form);await write('save-lookbook',{...(editingLookbook?{id:editingLookbook}:{}),season:Number(data.get('season')),theme:Number(data.get('theme')),ending:Number(data.get('ending')),items:data.getAll('items'),cover:data.getAll('cover')});editingLookbook=null;await refresh();announce(t('Drop saved.'));}
  if(action==='brand'){const result=await write('save-brand',{first:Number(values.first),last:Number(values.last),style:Number(values.style)});await navigate('brand',result.id);}
  if(action==='item'){await write('design-item',{slot:designSlot,design:{...designDraft}});brandPanel='collection';brandFilter=designSlot;brandPage=1;showRetired=false;await refresh();announce(t('Item published.'));}
  if(action==='venue'){const result=await write('save-venue',{first:Number(values.first),last:Number(values.last),design:{...venueDraft}});venueDraftId=undefined;await navigate('venue',result.id);}
 }catch(error){announce(error.message);}finally{btn.disabled=false;creating=false;}
});
dialog.addEventListener('submit', async event => {
  event.preventDefault();
  if(submitting||creating||recording||lookWriting)return;
  submitting=true;
  const form = event.target;
  const data = Object.fromEntries(new FormData(form));
  const button = event.submitter ?? form.querySelector('button');
  const errorBox = dialog.querySelector('.form-error');
  errorBox.hidden = true;
  const submittingButtons=[...form.querySelectorAll('button[type=submit],button:not([type])')];
  submittingButtons.forEach(b=>b.disabled=true);
  try {
    if (form.dataset.submit === 'publish') {
      if(!draft)throw new Error('Take another picture.');
      const payload = {requestId:draft.requestId,caption:Number(data.caption),kind:draft.kind,look:draft.look,shot:draft.shot,...(draft.outfitId?{outfitId:draft.outfitId,outfitRevision:draft.outfitRevision}:{}),...(draft.petRevision?{petRevision:draft.petRevision,petCapture:draft.style.petCapture}:{}),...(draft.venue?{venue:draft.venue,...(draft.style.venueAsset?{venueAsset:draft.style.venueAsset}:{venueDesign:draft.style.venue})}:{}),tagItems:data.tagItems==='on',filter:photoFilters.indexOf(draft.style.filter),effect:photoEffects.indexOf(draft.style.effect),light:lightPresets.indexOf(draft.style.light),...(draft.kind==='photo'&&draft.style.grade?{grade:draft.style.grade}:{}),...(draft.kind==='photo'&&draft.style.finish?{finish:photoFinishes.indexOf(draft.style.finish)}:{}), ...(button.value==='brief'&&draft.brief?{brief:draft.brief}:{})};
      if(draft.kind==='photo'&&(draft.photos?.length??0)>=2){saveEditorialPhoto();payload.photos=draft.photos.map(photo=>{const venue=venueById(photo.venue);return {look:photo.look,shot:photo.shot,...(draft.outfitId?{outfitId:draft.outfitId,outfitRevision:draft.outfitRevision}:{}),...(photo.petRevision?{petRevision:photo.petRevision,petCapture:photo.petCapture}:{}),...(photo.venue?{venue:photo.venue,...(venue?.asset?{venueAsset:venue.asset}:{venueDesign:venue?.design})}:{}),filter:photoFilters.indexOf(photo.photoStyle),effect:photoEffects.indexOf(photo.effect),light:lightPresets.indexOf(photo.light),grade:photo.grading,...(photo.finish?{finish:photoFinishes.indexOf(photo.finish)}:{})};});}
      if(state.communityEnabled){try{const thumbnail=await captureCommunityThumbnail(draft,drawPhoto,studioRecipeStyle);if(thumbnail)payload.thumbnail=thumbnail;}catch{ /* Preserve posting if capture is unavailable. */ }}
      autosaveStudioDraft();
      void flushStudioDrafts();
      const result = await write('post', payload);
      draft.studioPublished=true;
      if(studioDraftAccess===draft.studioOwner)void discardStudioDraft({id:draft.studioId,revision:draft.studioRevision},{published:true}).catch(error=>console.warn('Could not remove published draft',error));
      dialog.close();
      shootBrief=false;
      await navigate(result.score === undefined ? 'home' : 'star');
      announce(result.score === undefined ? 'Posted.' : 'Brief submitted · ' + result.score + '/100');
    } else if (form.dataset.submit === 'comment') {
      const id = form.dataset.id;
      const result = await write('comment', { post:id, choice:Number(data.choice) });
      const post = state.posts.find(item=>item.id===id);
      if (post && result.comments) {
        post.comments = result.comments;
        const count = main.querySelector('[data-post="'+CSS.escape(id)+'"] [data-comment-count]');
        if (count) count.textContent = post.comments.length;
      }
      if (form.isConnected && dialog.open) commentDialog(id);
    } else if (form.dataset.submit === 'delete') {
      const id = form.dataset.id;
      await write('delete',{post:id});
      state.posts = state.posts.filter(post=>post.id!==id);
      const me = profileFor(state.me.id);
      me.post_count = Math.max(0,me.post_count-1);
      if (me.profile_picture===id){me.profile_picture=null;me.profile_picture_photo=null;}
      dialog.close();
      render();
    } else {
      await write(form.dataset.submit, form.dataset.submit==='profile'?{first:Number(data.first),last:Number(data.last),bio:Number(data.bio)}:data);
      dialog.close();
      await refresh();
    }
  } catch (error) {
    // A photo must match the actual captured scene, not a newly edited venue or
    // outfit. Refresh Studio immediately so retaking fixes the conflict.
    if(form.dataset.submit==='publish'&&error.status===409&&['The venue changed; take another picture.','Your look changed; take another picture.'].includes(error.message)){
      dialog.close();
      try{await refresh();}catch{}
      announce(error.message);
    } else if (dialog.open && errorBox.isConnected) {
      errorBox.textContent = localizedText(error.message);
      errorBox.hidden = false;
    } else {
      announce(error.message);
    }
  } finally {
    submittingButtons.forEach(b=>b.disabled=false);
    submitting=false;
  }
});

setInterval(pollProfileMcp,1800);
localize(main);
refresh().catch(error => { main.textContent = localizedText(error.message); });
