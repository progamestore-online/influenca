import {editorModes, editorControls} from './editor-groups.js';
import {createFrameBudget,createFrameQueue} from './frame-budget.js';
import { draw as drawFlat, clothes, defaultLook, defaultShot, shots, shopItems, shopPrice, itemKey, poseControls, neutralPose, motions, fashionPoses, clampPose, shapeControls, expressionControls, neutralShape, expressionFor, clampShape, storedPhotoLook } from './studio.js';
import {briefBadges, briefCameraSetup, matchedBriefCriteria, scoreBrief} from './briefs.js';
import { languageNames,resolveLanguage,translate } from './i18n.js';
import {brandWords,brandEndings,brandStyles,venueWords,venueEndings,venueOptions,defaultVenue,designSlots,optionsForDesign,designName,collectionLimit,designCategoryLabels,designColors} from './creations.js';
import { firstNames,lastNames,bioChoices,captionChoices,commentChoices,photoFilters,photoEffects,lightPresets,photoFinishes } from './safe-content.js';
import { releaseTouchSelect, restoreSelectFocus } from './select-focus.js';
import {createProfileEdits} from './profile-edits.js';
import {createProductThumbnails} from './product-thumbs.js';
import {directControl,lookChoiceButtons,updateLookChoices} from './profile-palette.js';
import {installPageZoomGuard} from './app-gestures.js';
import {defaultPetCapture,petCanSitOnLap,petChoices,petPoses,petPositions} from './pets.js';
import {defaultGrade,gradeKeys} from './photo-grade.js';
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
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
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
const initialPost=new URLSearchParams(location.search).get('post');
let page = initialPost!==null ? 'post' : location.hash==='#pet' ? 'pet' : 'home';
let profileId=initialPost??undefined;
let profileReturnPage;
let state;
let search = '';
const poseLabels={leftArm:'Left arm',rightArm:'Right arm',leftElbow:'Left elbow',rightElbow:'Right elbow',leftLeg:'Left leg',rightLeg:'Right leg',leftKnee:'Left knee',rightKnee:'Right knee',headTilt:'Head tilt',headTurn:'Head turn',waist:'Waist',leftArmForward:'Left arm forward',rightArmForward:'Right arm forward',leftElbowBend:'Left elbow bend',rightElbowBend:'Right elbow bend',leftWrist:'Left wrist',rightWrist:'Right wrist',leftLegForward:'Left leg forward',rightLegForward:'Right leg forward',headNod:'Head nod',waistTurn:'Waist turn',waistLean:'Waist lean'};
function applyLook(next){
  look=next;state.me.look={...next};
  if(state.creations)state.creations.worn=state.creations.worn.filter(item=>Object.entries(item.design).every(([key,value])=>next[key]===value));
}
const owned=(key,index)=>!shopPrice(key,index)||Boolean(state?.wardrobe?.owned?.includes(itemKey(key,index)));
let tryItem,profileTurn=0,dragPose,dragOrbit,profileDraft,previewFrame=0;
let discoverTab='Brands',selectedVenue,venueDraft,venueDraftId,designSlot='top',designDraft,brandPanel='collection',brandFilter='All';
let brandPage=1,brandSort='newest',showRetired=false,brandPageData={items:[],total:0,page:1,totalPages:0};
const catalog=()=>state.creations??{brands:[],venues:[],worn:[]};
const currentVenue=()=>catalog().venues.find(venue=>venue.id===selectedVenue);
let petProfile={pet:null,revision:0},includePet=false,petCapture={...defaultPetCapture};
const venueStyle=()=>({...photoStyle,...(currentVenue()?.asset?{venueAsset:currentVenue().asset}:currentVenue()?{venue:currentVenue().design}:{}),...(includePet&&petProfile.pet?{pet:petProfile.pet,petCapture:{...petCapture}}:{})});
const brandById=id=>catalog().brands.find(b=>b.id===id);
const itemById=id=>catalog().brands.flatMap(b=>b.items).find(i=>i.id===id)??catalog().collection?.find(i=>i.id===id)??state?.posts?.find(p=>p.kind==='brand'&&p.item.id===id)?.item;
const productThumbs=createProductThumbnails({lookup:itemById,render:drawBrandProduct});
const venueById=id=>catalog().venues.find(v=>v.id===id);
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
let closetItems=[],closetLoaded=false,closetError=false,closetOwner,closetFilter='Purchased',closetCategory='All';
const closetThumbs=createProductThumbnails({attribute:'data-closet-thumb',datasetKey:'closetThumb',lookup:id=>closetItems.find(item=>item.id===id&&!item.missing),render:drawBrandProduct});
async function loadCloset(){
 const owner=state.me.id;closetOwner=owner;closetLoaded=false;closetError=false;
 try{const result=await api('my-closet');if(state.me.id!==owner||closetOwner!==owner)return;closetItems=result.items;}
 catch{if(state.me.id!==owner||closetOwner!==owner)return;closetItems=[];closetError=true;}
 closetLoaded=true;if(page==='outfits'&&wardrobeView==='My items'&&!wardrobeDraft)renderOutfits();
}
function closetPanel(){
 const categories=[...new Set(closetItems.map(item=>item.slot))].sort();
 const filtered=closetItems.filter(item=>(closetFilter==='All owned'||(closetFilter==='Starter'?item.starter:!item.starter))&&(closetCategory==='All'||item.slot===closetCategory)&&`${item.name} ${item.slot} ${item.brand?.name??''} ${item.id}`.toLowerCase().includes(wardrobeSearch.toLowerCase()));
 return `<div class="closet-filters"><label>Search items <input type="search" data-wardrobe-search value="${esc(wardrobeSearch)}"></label><label>Category <select data-closet-category><option>All</option>${categories.map(category=>`<option value="${esc(category)}" ${closetCategory===category?'selected':''}>${esc(controlLabel(category))}</option>`).join('')}</select></label><div class="outfit-toolbar">${['Purchased','All owned','Starter'].map(filter=>`<button data-action="closet-filter" data-id="${filter}" aria-pressed="${closetFilter===filter}">${filter}</button>`).join('')}</div></div>${!closetLoaded?'<p>Loading your items...</p>':closetError?'<p role="alert">Could not load your closet. Please try again.</p><button data-action="closet-reload">Retry</button>':`<p role="status">${filtered.length} items</p><div class="closet-grid">${filtered.map(item=>`<article class="closet-card" data-closet-id="${esc(item.id)}"><button data-action="closet-item" data-id="${esc(item.id)}" aria-label="View ${esc(item.name)}">${item.missing?`<span class="closet-missing">Item unavailable<br>${esc(item.id)}</span>`:`<canvas data-closet-thumb="${esc(item.id)}" width="120" height="150" aria-label="${esc(item.name)}"></canvas><span class="closet-render-fallback">Preview unavailable ? ${esc(item.id)}</span>`}<strong>${esc(item.name)}</strong><small>${esc(controlLabel(item.slot))}${item.brand?` · ${esc(item.brand.name)}`:''}</small><small>${item.missing?'Owned · details unavailable':item.starter?'Starter':item.brand?'Owned brand item':`Owned · ${item.price} coins`}${item.retired?' · Retired':''}</small></button></article>`).join('')}</div>${filtered.length?'':'<p>No matching items.</p>'}`}`;
}
let closetViewer,closetViewerVersion=0;
function disposeClosetViewer(){closetViewerVersion++;closetViewer?.dispose();closetViewer=undefined;}
dialog.addEventListener('close',disposeClosetViewer);
function showClosetItem(id,preview=false){
 const item=closetItems.find(entry=>entry.id===id);if(!item)return;
 disposeClosetViewer();
 modal(esc(item.name),`<p>${esc(controlLabel(item.slot))}${item.brand?` ? ${esc(item.brand.name)}`:''} ? ${item.starter?'Starter':item.missing?'Owned ? details unavailable':'Owned'}${item.retired?' ? Retired':''}</p>${item.missing?`<p>Item details unavailable: ${esc(item.id)}</p>`:`<canvas id="closet-preview" class="closet-interactive" aria-label="Interactive ${preview?'try-on':'item'} preview"></canvas><p class="closet-viewer-error" role="alert" hidden></p><div class="outfit-toolbar"><button data-action="closet-reset">Reset view</button><button data-action="${preview?'closet-item':'closet-try'}" data-id="${esc(id)}">${preview?'View item':'Try on'}</button><button data-action="closet-add" data-id="${esc(id)}" ${outfitsOnline?'':'disabled'}>Add to outfit (private draft)</button></div><button data-action="${preview?'closet-try':'closet-item'}" data-id="${esc(id)}" data-viewer-retry hidden>Retry 3D preview</button>`}<button data-action="close">Cancel</button>`);
 const version=closetViewerVersion;
 if(!item.missing)void loadRenderer().then(()=>{const canvas=dialog.querySelector('#closet-preview');if(version!==closetViewerVersion||!dialog.open||!canvas)return;const fail=message=>{const error=dialog.querySelector('.closet-viewer-error');if(error){error.textContent=message;error.hidden=false;dialog.querySelector('[data-viewer-retry]').hidden=false;}};if(!rendererModule){fail('3D preview unavailable. Retry to reopen it.');return;}closetViewer=rendererModule.createClosetViewer(canvas,item.slot,preview?{...look,...item.design}:item.design,preview,fail);});
}

let draftShop=false,shopCategory='All',shopPage=1;
const shopCategories={Clothing:['top','bottom'],Shoes:['shoes'],Bags:['bag'],Accessories:['glasses','earrings','necklace','headwear','accessory']};
const shopCatalog=Object.values(shopCategories).flat().flatMap(key=>clothes[key].map((_,index)=>({key,index,price:shopPrice(key,index)})));
const shopWishlistKey=()=>`influenca.shop.wishlist.${state.me.id}`;
function shopWishlist(){try{const value=JSON.parse(localStorage.getItem(shopWishlistKey())||'[]');return new Set(Array.isArray(value)?value:[]);}catch{return new Set();}}
function shopRender(){const active=document.activeElement,action=active?.dataset?.action,id=active?.dataset?.id,key=active?.dataset?.key;if(page==='outfits'&&draftShop)renderWardrobeDraft();else if(editorActive())renderProfile();if(action){const match=[...main.querySelectorAll('[data-action]')].find(button=>button.dataset.action===action&&button.dataset.id===id&&button.dataset.key===key);match?.focus({preventScroll:true});}}
const shopThumbs=createProductThumbnails({attribute:'data-shop-thumb',datasetKey:'shopThumb',lookup:id=>{const item=shopCatalog.find(x=>itemKey(x.key,x.index)===id);return item?{slot:item.key,design:{[item.key]:item.index}}:undefined;},render:drawBrandProduct});
const wardrobeBrandItems=()=>catalog().wardrobeItems??[];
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
let refreshVersion = 0;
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
  const result=await api(action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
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
  const version = ++refreshVersion;
  const next = await api('state?' + params);
  if (version !== refreshVersion) return;
  if(page==='home'){
    const {posts,trendingPosts,newBrandPosts,nextCursor} = next.feed;
    delete next.feed;
    Object.assign(next,{feedFollowing:posts,trendingPosts,newBrandPosts,posts:[...posts,...trendingPosts,...newBrandPosts],nextPostCursor:nextCursor});
  }
  state = next;
  if(page==='studio'||page==='pet')petProfile=next.petProfile??{pet:null,revision:0};
  if(closetOwner&&closetOwner!==state.me.id){closetItems=[];closetLoaded=false;closetOwner=undefined;}
  if(outfitOwner&&outfitOwner!==state.me.id){outfitLoadVersion++;outfitLibrary=[];outfitSelected.clear();outfitsLoaded=false;outfitsOnline=false;outfitOwner=undefined;wardrobeDraft=undefined;}
  if(page==='brand'){
    const brand=profileId?brandById(profileId):ownBrand();
    if(brand){const params=new URLSearchParams({brand:brand.id,page:String(brandPage),limit:'12',category:brandFilter,sort:brandSort,retired:String(showRetired)});const result=await api('brand-items?'+params);if(version!==refreshVersion)return;brandPageData=result;brand.items=result.items;}
  }
  if (!lookWriting && !recording) look = { ...defaultLook, ...state.me.look };
  render();
}
window.addEventListener('online',()=>{if(page==='outfits')void loadOutfits().then(()=>{if(page==='outfits')renderOutfits();});if(editorActive()&&wardrobeGroup==='My looks')void loadOutfits().then(()=>{if(editorActive()&&wardrobeGroup==='My looks')renderProfile();});});
window.addEventListener('offline',()=>{outfitsOnline=false;outfitLoadError=false;if(page==='outfits')renderOutfits();});

const historySession=crypto.randomUUID();
let historyIndex=1,restoringHistory=false;
const historyEntry=(index,target,profile)=>({influencaSession:historySession,index,page:target,...(profile?{profile}:{})});
const postPath=id=>location.pathname+'?'+new URLSearchParams({post:id??''});
const pagePath=(target,profile)=>target==='post'?postPath(profile):location.pathname+'#'+target;
history.replaceState(historyEntry(0,page,profileId),'',pagePath(page,profileId));
history.pushState(historyEntry(historyIndex,page,profileId),'',pagePath(page,profileId));

async function navigate(target, profile, {fromHistory=false}={}) {
  if (recording) return false;
  if(page==='outfits'&&target!=='outfits'&&wardrobeDraft){if(!confirm('Discard your unsaved outfit draft?'))return false;wardrobeDraft=undefined;}
  if(!fromHistory&&(target!==page||profile!==profileId))history.pushState(historyEntry(++historyIndex,target,profile),'',pagePath(target,profile));
  profileReturnPage=undefined;
  if(target!==page){tryItem=undefined;draftShop=false;shopThumbs.stop();}
  if(target==='studio'){includePet=false;petCapture={...defaultPetCapture};}
  if(target!=='profile'){profileEditing=false;tryItem=undefined;profileTurn=0;profileResize?.disconnect();profileMcpInfo=null;}
  else if(!profile||profile===state?.me?.id){profileEditing=false;profileFraming='auto';profileZoom=1;profilePan={x:0,y:0};profileControlsVisible=true;}
  if(target==='brand'){brandPanel='collection';brandFilter='All';brandPage=1;brandSort='newest';showRetired=false;}
  page = target;
  profileId = profile;
  search = '';
  await refresh();
  if(target==='outfits' && page==='outfits'){if(wardrobeView==='My items')void loadCloset();outfitsLoaded=false;renderOutfits();await loadOutfits();if(page==='outfits')renderOutfits();}
  window.scrollTo(0, 0);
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
    if((draft?.wizard||dialog.querySelector('form'))&&!confirm('Discard unsaved changes and close this dialog?')){restore();return;}
    dialog.close();restore();return;
  }
  if(profileEdits.busy)await profileEdits.wait();
  try{
    if(await navigate(entry.page,entry.profile,{fromHistory:true}))historyIndex=entry.index;
    else restore();
  }catch(error){announce(error.message);restore();}
});

const profileFor = id => state.profiles.find(person => person.id === id);
const initials = name => name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('');
function avatar(person, extra = '') {
  if(person.profile_picture)return '<span class="avatar '+extra+'" data-avatar-post="'+esc(person.profile_picture)+'">'+esc(initials(person.name))+'</span>';
  const art = demoArt[person.id];
  if (art) return '<span class="avatar ' + extra + '"><img src="/art/' + art + '" alt=""></span>';
  return '<span class="avatar ' + extra + '">' + esc(initials(person.name)) + '</span>';
}

const avatarCache=new Map(),avatarPending=new Map(),pickerRecipes=new Map();let avatarObserver;
function avatarData(id,recipe){
 if(avatarCache.has(id))return Promise.resolve(avatarCache.get(id));if(avatarPending.has(id))return avatarPending.get(id);
 const task=(async()=>{const photo=recipe??(await api('avatar?post='+encodeURIComponent(id))).recipe;if(!photo?.look||!photo.shot)return null;
  await loadRenderer();
  const source=document.createElement('canvas');source.width=240;source.height=300;drawPhoto(source,storedPhotoLook(photo.look),0,photo.shot,photo.style);
  const out=document.createElement('canvas');out.width=out.height=144;const frame=photo.shot.frame??0,side=source.width*(frame===2?.88:frame===1?.48:.62),top=frame===2?5:frame===1?source.height*.15:source.height*.065;
  out.getContext('2d').drawImage(source,(source.width-side)/2,top,side,side,0,0,144,144);const value=out.toDataURL('image/webp',.85);avatarCache.set(id,value);if(avatarCache.size>96)avatarCache.delete(avatarCache.keys().next().value);return value;
 })().catch(()=>null).finally(()=>avatarPending.delete(id));avatarPending.set(id,task);return task;
}
async function showAvatar(el){const id=el.dataset.avatarPost;if(!id)return;const value=await avatarData(id,pickerRecipes.get(id));if(!value||!el.isConnected||el.dataset.avatarPost!==id)return;const image=document.createElement('img');image.alt='';image.src=value;el.replaceChildren(image);}
function paintAvatars(){avatarObserver?.disconnect();const elements=document.querySelectorAll('[data-avatar-post]');avatarObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){avatarObserver?.unobserve(e.target);void showAvatar(e.target);}}):null;for(const el of elements){if(avatarCache.has(el.dataset.avatarPost))void showAvatar(el);else if(avatarObserver)avatarObserver.observe(el);else void showAvatar(el);}}
let pictureOffset=0;
async function showProfilePictures(offset=0){
 const result=await api('own-post-pictures?offset='+offset);pictureOffset=offset;pickerRecipes.clear();for(const post of result.posts)pickerRecipes.set(post.id,post.recipe);
 const choices=result.posts.map(post=>`<button class="profile-picture-choice" data-action="use-profile-picture" data-id="${esc(post.id)}" aria-pressed="${state.me.profile_picture===post.id}" aria-label="${esc(t('Use as profile picture')+' '+post.caption)}"><span class="profile-picture-thumb" data-avatar-post="${esc(post.id)}"></span><small>${esc(post.caption)}</small></button>`).join('');
 modal('Profile picture',`<div class="picture-picker"><p class="muted">Choose one of your own photos or clips.</p>${choices?`<div class="picture-picker-grid">${choices}</div>`:'<p class="empty">Make a post in Studio first.</p>'}<div class="profile-picture-actions">${offset>0?`<button class="secondary" data-action="picture-more" data-id="${Math.max(0,offset-24)}">Previous</button>`:''}${result.next!==null?`<button class="secondary" data-action="picture-more" data-id="${result.next}">Next</button>`:''}${state.me.profile_picture?'<button class="secondary" data-action="clear-profile-picture">Remove profile picture</button>':''}</div></div>`);paintAvatars();
}
function followButton(person) {
  if (person.id === state.me.id) return '';
  return `<button class="follow ${person.followed ? 'following' : ''}" data-action="follow" data-id="${esc(person.id)}" aria-pressed="${Boolean(person.followed)}" aria-label="${t(person.followed?'Unfollow':'Follow')}">${person.followed ? '✓' : t('Follow')}</button>`;
}

function creatorRow(person) {
  return `<div class="creator-row"><button class="person" data-action="person" data-id="${esc(person.id)}">${avatar(person)}<span><strong>${esc(person.name)}</strong><small>@${esc(person.handle)}</small></span></button>${followButton(person)}</div>`;
}

function renderChrome() {
  navigation.innerHTML = `<div class="nav-inner">
    <button class="brand" data-action="page" data-id="home">${icon('star')}<span>influenca<span class="brand-dot">.</span></span></button>
    <div class="mobile-top-actions" aria-label="Top bar actions">${menu.filter(([key]) => ['star','heart','saved'].includes(key)).map(([key,title]) => `<button data-action="page" data-id="${key}" aria-label="${title}" ${key === page ? 'aria-current="page"' : ''}>${icon(key)}</button>`).join('')}</div>
    <nav aria-label="Main navigation">${menu.map(([key, title]) => `<button data-action="page" data-id="${key}" aria-label="${t(title)}" ${key === page ? 'aria-current="page"' : ''}>${icon(key)}<span>${title}</span></button>`).join('')}</nav>
    <button class="primary create" data-action="page" data-id="studio">${icon('plus')} Create a post</button>
    <button class="identity person" data-action="page" data-id="profile">${avatar(state.me)}<span><strong>${esc(state.me.name)}</strong><small>@${esc(state.me.handle)}</small></span></button>
  </div>`;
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
  const version = refreshVersion;
  const pager = button.parentElement;
  button.setAttribute('aria-disabled','true');
  button.textContent = t('Loading posts…');
  try {
    const next = page==='home' ? await api('feed?after='+encodeURIComponent(state.nextPostCursor)) : await api('posts?' + params);
    if(page==='home')next.nextPostCursor=next.nextCursor;
    if (version !== refreshVersion || !button.isConnected) return;
    const seen = new Set(state.posts.map(post=>post.id));
    const added = next.posts.filter(post=>!seen.has(post.id));
    state.posts.push(...added);
    if(page==='home')state.feedFollowing.push(...added);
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
    if (version === refreshVersion && button.isConnected) announce(error.message);
  } finally {
    if (button.isConnected) {
      button.removeAttribute('aria-disabled');
      button.textContent = t('Load more posts');
    }
  }
}

function postCard(post) {
  if(post.kind==='brand')return `<article class="post brand-feed-post" data-post="${esc(post.id)}"><div class="post-header"><strong>New from brand ? ${esc(post.brandName)}</strong></div><button class="brand-feed-link" data-action="brand" data-id="${esc(post.item.brand)}">${productThumb(post.item)}<strong>${esc(post.item.name)}</strong><span>View collection</span></button></article>`;
  const person = profileFor(post.author) ?? { id: post.author, name: post.name, handle: post.handle };
  const visual = post.artwork ? `<img src="/art/${esc(post.artwork)}" alt="Fashion editorial" loading="lazy">`
    : post.recipe ? `<div class="recipe-media"><canvas data-recipe="${esc(post.id)}" width="${post.recipe.style?.finish==='Magazine finish'?720:540}" height="${post.recipe.style?.finish==='Magazine finish'?896:672}" aria-label="${post.recipe.kind==='clip'?'Fashion clip':'Fashion photo'}"></canvas>${post.recipe.kind==='clip'?`<button class="recipe-play secondary" data-action="play-recipe" data-id="${esc(post.id)}">${icon('clip')} Play clip</button>`:''}</div>`
    : '<p class="empty">Photo unavailable.</p>';
  return `<article class="post" data-post="${esc(post.id)}">
    <div class="post-header">${post.suggested?'<span class="feed-attribution">Suggested</span>':''}<button class="person" data-action="person" data-id="${esc(post.author)}">${page==='home'?'':avatar(person)}<span><strong>${esc(post.name)}</strong><small>${esc(t(post.location || '@' + post.handle))}</small></span></button>
    ${post.brief_score !== null && post.brief_score !== undefined ? `<span class="score-chip">${post.brief_score}/100 · BRIEF</span>` : ''}${post.author === state.me.id ? `<button class="subtle" data-action="delete" data-id="${esc(post.id)}">Delete</button>` : ''}</div>
    <div class="post-media ${post.recipe?.photos?.length?'has-carousel':''}">${visual}${post.recipe?.photos?.length?`<div class="carousel-controls" aria-label="Photo navigation"><button data-action="carousel-previous" data-id="${esc(post.id)}" aria-label="${esc(t('Previous photo'))}">&lt;</button>${post.recipe.photos.map((_,index)=>`<button data-action="carousel-page" data-id="${esc(post.id)}" data-page="${index}" aria-label="${esc(t('Photo'))} ${index+1}" aria-pressed="${index===0}"><span aria-hidden="true"></span></button>`).join('')}<button data-action="carousel-next" data-id="${esc(post.id)}" aria-label="${esc(t('Next photo'))}">&gt;</button></div>`:''}</div>
    <div class="post-body">
      <div class="post-actions">
        <button class="icon-button like" data-action="like" data-id="${esc(post.id)}" aria-pressed="${Boolean(post.liked)}" aria-label="Like post">${icon('heart')}</button><b class="like-count">${post.likes}</b>
        <button class="icon-button" data-action="comments" data-id="${esc(post.id)}" aria-label="View comments">${icon('comment')}</button><span data-comment-count>${post.comments.length}</span>
        ${page==='post'&&post.id===profileId?`<button class="icon-button post-link" data-action="copy-post-link" data-id="${esc(post.id)}" aria-label="${t('Copy post link')}">${icon('link')}</button>`:`<a class="icon-button post-link" data-post-link="${esc(post.id)}" href="${esc(postPath(post.id))}" aria-label="${t('Open post')}">${icon('link')}</a>`}
        ${post.author===state.me.id&&post.recipe?`<button class="icon-button" data-action="use-profile-picture" data-id="${esc(post.id)}" aria-label="${t('Use as profile picture')}" title="${t('Use as profile picture')}" aria-pressed="${state.me.profile_picture===post.id}">${icon('profile')}</button>`:''}<button class="icon-button save" data-action="save" data-id="${esc(post.id)}" aria-pressed="${Boolean(post.saved)}" aria-label="Save post">${icon('saved')}</button>
      </div>
      ${post.caption ? `<p><strong>@${esc(post.handle)}</strong> ${esc(post.caption)}</p>` : ''}
      ${post.recipe?.tags?.length||post.recipe?.venue?`<div class="creation-tags">${(post.recipe.tags??[]).map(tag=>`<button data-action="brand" data-id="${esc(tag.brand)}">#${esc(tag.brandName)} · ${esc(tag.name)}</button>`).join('')}${post.recipe.venue?`<button data-action="venue" data-id="${esc(post.recipe.venue.id)}">📍 ${esc(post.recipe.venue.name)}</button>`:''}</div>`:''}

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
function setCarouselPage(id,index){const post=state.posts.find(p=>p.id===id),card=main.querySelector('[data-post="'+CSS.escape(id)+'"]'),canvas=card?.querySelector('canvas[data-recipe]'),count=post?.recipe?.photos?.length;if(!canvas||!count)return;const page=Math.max(0,Math.min(count-1,index));canvas.dataset.page=page;stopRecipePreview(canvas);showRecipe(canvas);for(const button of card.querySelectorAll('[data-action="carousel-page"]')){const selected=Number(button.dataset.page)===page;button.setAttribute('aria-pressed',String(selected));}canvas.setAttribute('aria-label',`Fashion photo ${page+1} of ${count}`);}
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
  productThumbs.stop();
  venueThumbs.stop();
  document.body.classList.toggle('editing-look',Boolean(editorActive()));
  queueMicrotask(paintRecipes);
  renderChrome();
  if (page === 'outfits') return renderOutfits();
  if (page === 'pet') return renderPetPage();
  if (page === 'studio') return renderStudio();
  if (page === 'star') return renderBrief();
  if (page === 'explore') return renderExplore();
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
  main.innerHTML = `<section aria-label="Following"><h2>Following</h2>${state.feedFollowing.map(postCard).join('') || '<p class="empty">Follow creators to see their posts here.</p>'}${postPager()}</section>${state.trendingPosts.length?`<section aria-label="Trending"><h2>Trending</h2>${state.trendingPosts.map(postCard).join('')}</section>`:''}${state.newBrandPosts.length?`<section aria-label="New brands"><h2>New brands</h2>${state.newBrandPosts.map(postCard).join('')}</section>`:''}`;
  productThumbs.start(main);

}

function renderPostDetail(){
  const post=state.posts.find(item=>item.id===profileId);
  if(!post){main.innerHTML=heading('','Post')+'<p class="empty">This post is unavailable.</p>';return;}
  const related=state.posts.filter(item=>item.id!==post.id);
  main.innerHTML=heading('','Post')+postCard(post)+(related.length?`<section aria-label="More from this creator"><h2>${t('More from this creator')}</h2>${related.map(postCard).join('')}</section>`:'');
}

const brandColors=['#ef9fc6','#bbaccf','#93bfaf','#c69f83','#9abbdf','#945f95','#b5b8bf'];
function productThumb(item){
 const colorKey=designColors[item.slot],color=item.design[colorKey]?clothes[colorKey][item.design[colorKey]][1]:clothes[item.slot][item.design[item.slot]][1];
 return `<canvas class="product-thumb" width="240" height="240" data-product-thumb="${esc(item.id)}" style="--product-color:${esc(color)}" aria-label="${esc(item.name)}"></canvas>`;
}
function productCard(item,showBrand=false,manage=false){
 return `<article class="product-card"><button class="product-view" data-action="try-brand-item" data-id="${esc(item.id)}">${productThumb(item)}<strong>${esc(item.name)}</strong><small>${esc(showBrand?(item.brandName??brandById(item.brand)?.name??''):(designCategoryLabels[item.slot]??item.slot))}</small></button><div class="product-actions"><button class="product-try" data-action="try-brand-item" data-id="${esc(item.id)}">${t('Try on')}</button><button class="product-collect" data-action="collect-brand-item" data-id="${esc(item.id)}" aria-pressed="${Boolean(item.collected)}" aria-label="${esc(t(item.collected?'Remove from collection':'Collect')+' '+item.name)}">${item.collected?'✓':icon('saved')}</button>${manage?`<details class="card-menu"><summary aria-label="Manage ${esc(item.name)}">&#8943;</summary><div><button data-action="retire-brand-item" data-id="${esc(item.id)}">${showRetired?'Restore':'Retire'}</button></div></details>`:''}</div></article>`;
}
function categoryChips(items){
 const slots=Object.keys(designCategoryLabels).filter(slot=>items.some(i=>i.slot===slot));
 return `<div class="brand-filters" aria-label="Collection categories">${['All',...slots].map(slot=>`<button data-action="brand-filter" data-id="${slot}" aria-pressed="${brandFilter===slot}">${t(slot==='All'?'All':designCategoryLabels[slot])}</button>`).join('')}</div>`;
}
function collectionGrid(items,showBrand=false){
 if(brandFilter!=='All'&&!items.some(i=>i.slot===brandFilter))brandFilter='All';
 const list=brandFilter==='All'?items:items.filter(i=>i.slot===brandFilter);
 return categoryChips(items)+`<div class="product-grid">${list.map(item=>productCard(item,showBrand)).join('')}</div>`+(list.length?'':`<p class="empty">${t('No items yet.')}</p>`);
}
function renderExplore() {
  const c=catalog(),tabs=['Brands','Collection','Venues','Creators'];
  const actions=`<div class="discover-tabs" aria-label="Discover sections">${tabs.map(tab=>`<button data-action="discover-tab" data-id="${tab}" aria-pressed="${discoverTab===tab}">${t(tab)}</button>`).join('')}</div>`;
  let contents;
  if(discoverTab==='Brands')contents=`<div class="discover-brand-tools"><button class="primary" data-action="my-brand">${t(ownBrand()?'My brand':'Create brand')}</button><button class="secondary" data-action="discover-tab" data-id="Collection">${t('My collection')}</button></div><div class="brand-directory">${c.brands.map(b=>`<button class="brand-directory-card" data-action="brand" data-id="${esc(b.id)}">${b.items.length?productThumb(b.items[0]):`<span class="brand-logo" style="--brand-color:${brandColors[b.style]??'#ef9fc6'}">${esc(initials(b.name))}</span>`}<strong>${esc(b.name)}</strong><small>${b.count} ${t('Items')} · ${t(brandStyles[b.style])}</small></button>`).join('')}</div>`;
  else if(discoverTab==='Collection')contents=`<div class="section-title"><h2>${t('My collection')}</h2><span>${c.collection?.length??0} ${t('Items')}</span></div>${collectionGrid(c.collection??[],true)}`;
  else if(discoverTab==='Venues')contents=venueCards(c.venues,'venue');
  else contents='<section class="creator-list" id="creator-list">'+state.profiles.filter(person=>person.id!==state.me.id).map(creatorRow).join('')+'</section>';
  main.innerHTML=heading('','Discover')+actions+contents;productThumbs.start(main);
  if(discoverTab==='Venues')venueThumbs.start(main);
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
 main.innerHTML=`<div class="brand-shop"><button class="subtle" data-action="page" data-id="explore">← ${t('Discover')}</button><header class="brand-hero" style="--brand-color:${brandColors[brand?.style]??'#ef9fc6'}"><span class="brand-monogram">${brand?esc(initials(brand.name)):'✦'}</span><div><h1>${title}</h1><p>${brand?`${t(brandStyles[brand.style])} · ${brand.count} ${t('Items')}`:t('Your fashion label')}</p></div></header>${ownerTools}
 ${mine&&(!brand||brandPanel==='edit')?`<form class="creation-form brand-edit-form" data-create="brand">${nameForm('brand',brand)}<button class="primary">${t(brand?'Save brand':'Create brand')}</button></form>`:''}
 ${brand&&brandPanel==='design'&&mine&&brand.count<collectionLimit?brandDesignForm():brand?`<div class="section-title"><h2>${t('Collection')}</h2><span>${mine?`${brand.count}/${collectionLimit}`:`${brand.count} ${t('Items')}`}</span></div>${brandCatalogGrid(brand,mine)}`:''}</div>`;
 localize(main);if(brandPanel==='design')drawDesign();else productThumbs.start(main);
}
const venueLighting = {'Art Deco':'Jewel-tone lighting',Japanese:'Soft window light',Parisian:'Open-air daylight',Victorian:'Warm chandelier light'};
function venueCards(venues, action){
 return `<div class="creative-grid venue-gallery">${venues.map(venue=>`<button type="button" class="creation-card" data-action="${action}" data-id="${esc(venue.id)}" ${action==='pick-venue'?`aria-pressed="${selectedVenue===venue.id}"`:''}>
  <canvas class="venue-thumb" data-venue-thumb="${esc(venue.id)}" width="216" height="152" aria-hidden="true"></canvas>
  <strong>${esc(venue.name)}</strong>
  ${venue.category?`<small>${esc(t(venue.category))}${venueLighting[venue.theme]?' · '+esc(t(venueLighting[venue.theme])):''}</small>`:''}
 </button>`).join('')}</div>`;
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
 main.innerHTML=heading('',venue?esc(venue.name):t('Venue unavailable'))+`<button class="subtle" data-action="page" data-id="explore">← ${t('Discover')}</button>
 <section class="wardrobe venue-builder"><canvas id="venue-preview" width="720" height="650" aria-label="Venue preview"></canvas>
 ${venue?`<button class="primary" data-action="visit-venue" data-id="${esc(venue.id)}">${t('Visit & take photos')}</button>`:''}
 ${mine?`<form class="creation-form" data-create="venue">${nameForm('venue',venue)}<div class="venue-controls">${Object.entries(venueOptions).map(([key,options])=>`<label>${t(venueLabels[key])}<select data-venue-key="${key}">${selectOptions(options,venueDraft[key])}</select></label>`).join('')}</div><button class="primary">${t(venue?'Save venue':'Publish venue')}</button></form>`:''}</section>`;
 drawVenuePreview();
}
const venueLabels={wall:'Walls',floor:'Floor',furniture:'Furniture',decor:'Decor',lighting:'Lighting',counter:'Counter',layout:'Layout'};
function showBrandTryOn(id){
 const item=itemById(id);if(!item)return;
 modal(esc(item.name),`<canvas class="preview" id="brand-try" width="540" height="672" aria-label="Try-on preview"></canvas><div class="brand-try-actions"><button class="primary" data-action="wear-brand-item" data-id="${esc(item.id)}">${t('Wear item')}</button><button class="secondary" data-action="collect-brand-item" data-id="${esc(item.id)}" aria-pressed="${Boolean(item.collected)}">${t(item.collected?'Remove from collection':'Collect')}</button></div>`);
 drawPhoto(dialog.querySelector('#brand-try'),{...look,...item.design,scene:0,car:0},0,defaultShot,{profileFocus:productFocus[item.slot]});
}

function renderProfile() {
  const person=profileFor(profileId??state.me.id);profileResize?.disconnect();
  if(!person){document.body.classList.remove('editing-look');main.innerHTML=heading('CREATORS','Profile unavailable');return;}
  const own=person.id===state.me.id;document.body.classList.toggle('editing-look',own&&profileEditing);
  if(own&&profileEditing){
    main.innerHTML=profileStyling();localize(main);updateProfileControls();const canvas=main.querySelector('#profile-avatar');
    if(typeof ResizeObserver==='function'){profileResize=new ResizeObserver(()=>queuePreview(drawProfileAvatar));profileResize.observe(canvas);}
    drawProfileAvatar();paintOutfitThumbnails();if(wardrobeGroup==='Shop')shopThumbs.start(main);void pollProfileMcp();return;
  }
  main.innerHTML=heading('CREATOR PROFILE',esc(person.name))+`<section class="profile-card">${avatar(person,'large')}<div><strong class="profile-name">${esc(person.name)}</strong><span class="muted">@${esc(person.handle)}</span><p>${esc(person.bio)}</p><p class="profile-tier">${esc(t(person.tier))} · ${person.points} ${t('career points')}</p><div class="stats"><span><b>${person.post_count}</b> posts</span><button data-action="connections" data-id="followers"><b>${person.followers}</b> followers</button><button data-action="connections" data-id="following"><b>${person.following}</b> following</button></div></div>${own?`<div class="profile-actions"><button class="primary" data-action="profile-open">Edit character</button><button class="follow" data-action="edit">Edit profile</button><button class="follow" data-action="profile-pictures">Profile picture</button><button class="follow" data-action="edit-pet">Pet</button>${languageControl()}</div>`:followButton(person)}</section>${own?`<div class="profile-creations"><button class="secondary" data-action="my-brand">${t(ownBrand()?'My brand':'Create brand')}</button></div>`:''}<h2 class="posts-title">Posts</h2>${state.posts.map(postCard).join('')||'<p class="empty">No posts yet.</p>'}${postPager()}`;
  queueMicrotask(paintRecipes);queueMicrotask(paintAvatars);localize(main);
}
function autoProfileFocus(){return wardrobeGroup==='Nails'?'hands':['Hair'].includes(wardrobeGroup)?'hair':['Face','Eyes','Brows','Lashes','Lower lashes','Nose','Mouth','Expression','Makeup','Eyeliner','Lips','Glasses','Jewelry'].includes(wardrobeGroup)?'face':wardrobeGroup==='Shoes'?'shoes':wardrobeGroup==='Bags'?'bag':wardrobeGroup==='Garments'||wardrobeGroup==='Details'?'upper':'full';}
function drawProfileAvatar(){
  const canvas=main.querySelector('#profile-avatar');if(!canvas||!editorActive())return;
  const actual=profileDraft??look,shown=tryItem?{...actual,[tryItem.key]:tryItem.index}:actual;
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
 const disabled=outfitsOnline?'':'disabled';
 if(wardrobeDraft||draftShop){renderWardrobeDraft();return;}
 draftChoiceThumbs.stop();
 const cards=outfitLibrary.map(item=>`<article class="outfit-card">${outfitSelectMode?`<label class="outfit-select"><input type="checkbox" data-outfit-select="${esc(item.id)}" ${outfitSelected.has(item.id)?'checked':''}> Select ${esc(item.name)}</label>`:''}<button class="outfit-thumb" data-action="preview-outfit" data-id="${esc(item.id)}" aria-label="Preview ${esc(item.name)}"><canvas data-outfit-thumb="${esc(item.id)}" width="120" height="150" aria-hidden="true"></canvas></button><strong>${esc(item.name)}</strong><div class="outfit-actions"><button data-action="edit-wardrobe-draft" data-id="${esc(item.id)}" ${disabled}>Edit</button><details class="card-menu"><summary aria-label="Manage ${esc(item.name)}">&#8943;</summary><div><button data-action="wear-outfit" data-id="${esc(item.id)}" ${disabled}>Wear outfit</button><button data-action="post-outfit" data-id="${esc(item.id)}" ${disabled}>Post this outfit</button><button data-action="edit-outfit-name" data-id="${esc(item.id)}" ${disabled}>Rename</button><button data-action="duplicate-outfit" data-id="${esc(item.id)}" ${disabled}>Duplicate</button><button data-action="preview-outfit" data-id="${esc(item.id)}">Full look&#8230;</button><button data-action="remove-outfit" data-id="${esc(item.id)}" ${disabled}>Remove</button></div></details></div></article>`).join('');
 const items=closetPanel();
 main.innerHTML=`<section class="outfit-library"><h1 class="sr-only">Wardrobe</h1><div class="outfit-toolbar"><button data-action="wardrobe-view" data-id="My items" aria-pressed="${wardrobeView==='My items'}">My items</button><button data-action="wardrobe-view" data-id="My outfits" aria-pressed="${wardrobeView==='My outfits'}">My outfits</button><button class="primary" data-action="create-wardrobe-draft" ${disabled}>Create outfit</button><button data-action="wardrobe-shop">Shop</button></div>${wardrobeView==='My items'?items:`<p>${outfitsLoaded?(outfitsOnline?`${outfitLibrary.length} outfits saved`:"Offline. Reconnect to make changes."):'Loading your looks...'}</p><div class="outfit-toolbar"><button class="secondary" data-action="save-outfit" ${disabled}>Save current look</button><button class="secondary" data-action="reload-outfits">Refresh</button><button class="secondary" data-action="select-outfits" aria-pressed="${outfitSelectMode}">${outfitSelectMode?'Done selecting':'Select'}</button>${outfitSelectMode?`<button class="secondary" data-action="remove-selected-outfits" ${outfitSelected.size&&outfitsOnline?'':'disabled'}>${t('Delete selected')} (${outfitSelected.size})</button>`:''}</div><div class="outfit-grid">${cards|| (outfitsLoaded&&!outfitLoadError?'<p>No saved looks yet.</p>':'')}</div>`}</section>`;
 if(outfitsLoaded&&outfitLoadError&&wardrobeView==='My outfits')main.querySelector('.outfit-library > p').textContent='Could not load your outfits. Showing cached looks; refresh to try again.';
 const legacy=localLooks().slice(0,6).filter(Boolean).length;
 if(wardrobeView==='My outfits'&&legacy)main.querySelector('[data-action=reload-outfits]').insertAdjacentHTML('beforebegin',`<button data-action="import-outfits" ${disabled}>Import ${legacy} device looks</button>`);

 localize(main);paintOutfitThumbnails();if(wardrobeView==='My items')closetThumbs.start(main);else closetThumbs.stop();
}
const draftChoiceThumbs=createProductThumbnails({attribute:'data-draft-thumb',datasetKey:'draftThumb',lookup:id=>{const [slot,value]=id.split(':');const index=Number(value);return clothes[slot]?.[index]?{slot,design:{[slot]:index}}:undefined;},render:drawBrandProduct});
function renderWardrobeDraft(){
 if(draftShop){draftChoiceThumbs.stop();main.innerHTML=`<section class="outfit-library"><h1>${t('Shop')}</h1><button data-action="shop-return">${t(wardrobeDraft?'Back to outfit':'Back to Wardrobe')}</button><canvas id="wardrobe-draft-preview" class="preview" width="360" height="450" aria-label="${esc(t('Try-on preview'))}"></canvas>${shopPanel()}</section>`;drawWardrobeDraft();localize(main);shopThumbs.start(main);return;}
 const keys=[...editorControls('Wardrobe',wardrobeCategory),...(wardrobeCategory==='Other'?['headwear']:[])];
 main.innerHTML=`<section class="outfit-library"><h1 class="sr-only">${wardrobeDraft.id?'Edit outfit':'Create outfit'}</h1><canvas id="wardrobe-draft-preview" class="preview" width="360" height="450" aria-label="Outfit draft preview"></canvas><div class="outfit-toolbar"><button data-action="wardrobe-zoom-out">Zoom out</button><button data-action="wardrobe-zoom-in">Zoom in</button></div><label>Category <select data-draft-category>${Object.keys(editorModes.Wardrobe).map(group=>`<option ${group===wardrobeCategory?'selected':''}>${esc(group)}</option>`).join('')}</select></label><div class="shape-sliders">${keys.map(key=>Object.hasOwn(shapeControls,key)?`<label>${esc(t(controlLabel(key)))} <input type="range" min="0" max="20" step="1" data-draft-key="${key}" value="${wardrobeDraft.look[key]}"></label>`:clothes[key]?`<label>${esc(t(controlLabel(key)))} <select data-draft-key="${key}">${clothes[key].map(([name],index)=>owned(key,index)?`<option value="${index}" ${wardrobeDraft.look[key]===index?'selected':''}>${esc(t(name))}</option>`:'').join('')}</select></label>`:'').join('')}</div><label>Name <select data-draft-name>${['My look','Everyday','Editorial','Party','Dreamy','Sporty'].map(name=>`<option ${name===wardrobeDraft.name?'selected':''}>${esc(name)}</option>`).join('')}</select></label><div class="outfit-toolbar"><button class="primary" data-action="save-wardrobe-draft">Save</button><button data-action="draft-shop">${t('Shop')}</button><button data-action="cancel-wardrobe-draft">Cancel</button></div></section>`;
 for(const select of main.querySelectorAll('select[data-draft-key]')){
  const key=select.dataset.draftKey;
  if(!['top','bottom','shoes','bag','glasses','earrings','necklace','headwear','accessory'].includes(key))continue;
  select.parentElement.insertAdjacentHTML('afterend',`<div class="draft-item-choices" role="group" aria-label="${esc(controlLabel(key))} choices">${[...select.options].map(option=>`<button type="button" data-action="draft-choice" data-key="${esc(key)}" data-id="${esc(option.value)}" aria-label="${esc(option.textContent)}" aria-pressed="${option.selected}"><canvas data-draft-thumb="${esc(key)}:${esc(option.value)}" width="80" height="100"></canvas><span>${esc(option.textContent)}</span></button>`).join('')}</div>`);
 }
 draftChoiceThumbs.start(main);
 const options=wardrobeBrandItems().filter(item=>keys.includes(item.slot));
 main.querySelector('.shape-sliders').insertAdjacentHTML('beforebegin',`<p data-draft-tag-notice ${wardrobeDraft.removedTags?'':'hidden'}>A brand tag was removed because its item no longer matches this draft or is no longer owned.</p>`);
 if(options.length)main.querySelector('.shape-sliders').insertAdjacentHTML('beforeend',`<label>Owned brand item <select data-draft-brand><option value="">Choose an item</option>${options.map(item=>`<option value="${esc(item.id)}">${esc(item.name)} · ${esc(item.brandName)}</option>`).join('')}</select></label>`);
 if(wardrobeDraft.id)main.querySelector('.outfit-toolbar:last-child').insertAdjacentHTML('beforeend','<button data-action="save-wardrobe-copy">Save as new</button>');
 if(!outfitsOnline){const message=outfitLoadError?'Your draft stays here. Refresh the wardrobe connection before saving.':'You are offline. Your draft stays here; reconnect before saving.';main.querySelector('.outfit-library h1').insertAdjacentHTML('afterend',`<p role="status">${esc(message)}</p>${outfitLoadError?'<button data-action="reload-outfits">Refresh</button>':''}`);for(const button of main.querySelectorAll('[data-action=save-wardrobe-draft],[data-action=save-wardrobe-copy]'))button.disabled=true;}
 drawWardrobeDraft();localize(main);
}
function drawWardrobeDraft(){const canvas=main.querySelector('#wardrobe-draft-preview');if(canvas)drawPhoto(canvas,{...(wardrobeDraft?.look??look),...(draftShop&&tryItem?{[tryItem.key]:tryItem.index}:{}),scene:0,car:0},0,defaultShot,{profileFocus:'full',profileZoom:wardrobeZoom});}
function tryOnItem(key,index){
  if(!shopCatalog.some(item=>item.key===key&&item.index===index))return false;
  tryItem={key,index};
  if(page==='outfits'&&draftShop)renderWardrobeDraft();
  else {editorMode='Wardrobe';wardrobeGroup='Shop';renderProfile();}
  return true;
}
function shopPanel(){
 const wishlist=shopWishlist(),credits=state.wardrobe?.coins??0;
 const filtered=shopCatalog.filter(item=>shopCategory==='All'||(shopCategory==='Wishlist'?wishlist.has(itemKey(item.key,item.index)):shopCategories[shopCategory]?.includes(item.key)));
 const pages=Math.max(1,Math.ceil(filtered.length/12));shopPage=Math.min(shopPage,pages);
 const cards=filtered.slice((shopPage-1)*12,shopPage*12).map(({key,index,price})=>{
  const [name,color]=clothes[key][index],have=owned(key,index),item=itemKey(key,index),saved=wishlist.has(item);
  return `<article class="shop-card"><canvas data-shop-thumb="${esc(item)}" width="120" height="150" aria-hidden="true" style="background:${esc(color)}"></canvas><strong>${esc(t(name))}</strong><span>${have?t('Owned'):`${price} ${t('Coins')}`}</span><div><button data-action="shop-item" data-key="${esc(key)}" data-id="${index}" aria-label="${esc(t('Try on')+' '+t(name))}" aria-pressed="${tryItem?.key===key&&tryItem?.index===index}">${t('Try on')}</button>${have?'':`<button data-action="shop-buy" data-key="${esc(key)}" data-id="${index}" aria-label="${esc(t('Buy')+' '+t(name))}">${t('Buy')}</button>`}<button data-action="shop-wishlist" data-key="${esc(key)}" data-id="${index}" aria-pressed="${saved}" aria-label="${esc(t(saved?'Remove from wishlist':'Add to wishlist')+' '+t(name))}">${saved?'&#9829;':'&#9825;'}</button></div></article>`;
 }).join('');
 return `<div class="shop-header"><b>${credits} ${t('Coins')}</b></div>
 ${tryItem?`<div class="try-controls"><strong>${t('Try-on preview')}</strong>${owned(tryItem.key,tryItem.index)?`<span>${t('Owned')}</span>`:`<button class="primary" data-action="confirm-shop-purchase">${t('Keep')}</button>`}<button class="secondary" data-action="cancel-try">${t('Discard')}</button></div>`:''}
 <div class="shop-filters" role="group" aria-label="${t('Category')}">${['All',...Object.keys(shopCategories),'Wishlist'].map(category=>`<button data-action="shop-category" data-id="${category}" aria-pressed="${shopCategory===category}">${t(category)}</button>`).join('')}</div>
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
  main.innerHTML = heading('THE COMPETITION', 'Daily briefs') + `<section class="brief-card">
    <div class="brief-meta"><span>${esc(t(state.brief.category??'Daily editorial'))}</span><time datetime="${new Date(state.brief.closes).toISOString()}">Closes at ${esc(close)}</time></div>
    <h2>${esc(state.brief.title)}</h2><p>${esc(state.brief.description)}</p>
    <ul>${state.brief.criteria.map(([, , label]) => `<li>${esc(label)} <b>25 pts</b></li>`).join('')}</ul>
    <p>${t('Each match earns 25 points and 25 coins. Enter once per day.')}</p>
    ${state.entered ? `<p class="brief-result">Submitted · ${state.entered.score}/100</p>` : '<button class="primary" data-action="brief-shoot">Shoot this brief ' + icon('arrow') + '</button>'}
    </section>${progressPanel}<section class="leaderboard"><div class="section-title"><h2>Today’s leaderboard</h2><span>${esc(state.me.tier)}</span></div>
    ${state.leaderboard.length ? '<ol>' + rankedEntries() + '</ol>' : '<p class="empty">The first entry takes the lead.</p>'}
    </section>`;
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
const openStudioPanels = new Set();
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
      <section class="wardrobe shoot-panel"><div class="wardrobe-header"><h2>Camera & set</h2></div>
      ${studioPetControls()}
      <div class="camera-controls">${Object.entries(shots).map(([key, options]) => `<label>${key==='pose'?'Pose':'Framing'}<select data-shot="${key}">${options.map((option,index) => `<option value="${index}" ${shot[key]===index?'selected':''}>${esc(option)}</option>`).join('')}</select></label>`).join('')}
      <label>Venue<select data-venue-select><option value="">${t('No venue')}</option>${catalog().venues.map(v=>`<option value="${esc(v.id)}" ${selectedVenue===v.id?'selected':''}>${esc(v.name)}</option>`).join('')}</select></label>
      <button type="button" class="secondary browse-venues" data-action="browse-venues">${t('Browse locations')}</button>
      ${(currentVenue()?[]:['scene','car']).map(key => `<label>${lookLabels[key]}<select data-set="${key}">${clothes[key].map(([name],index)=>`<option value="${index}" ${look[key]===index?'selected':''}>${esc(name)}</option>`).join('')}</select></label>`).join('')}
      <label>Lighting<select data-style="light">${lightPresets.map(v=>`<option value="${esc(v)}" ${photoStyle.light===v?'selected':''}>${esc(v)}</option>`).join('')}</select></label></div>
      <details class="expression-controls studio-panel" data-studio-panel="expression" ${studioPanelOpen('expression')}><summary>${t('Expression')}</summary>${shapeSliders(expressionControls,expressionFor(look,shot),'data-expression-key')}<button class="secondary" data-action="reset-expression">${t('Use profile expression')}</button></details>
      <details class="studio-panel" data-studio-panel="motion" ${studioPanelOpen('motion')}><summary>Motion</summary>
      <div class="pose-tools"><label>Clip motion<select data-motion>${motions.map((name,index)=>`<option value="${index}" ${shot.motion===index?'selected':''}>${name}</option>`).join('')}</select></label><button class="secondary" data-action="preview-motion">Preview motion</button></div></details>
      ${shot.pose===3?`<details class="manual-pose" open><summary>Pose editor</summary><p class="muted">Drag a joint to pose</p><label>Fashion pose<select data-fashion-pose><option value="">Choose a pose</option>${fashionPoses.map((p,i)=>`<option value="${i}">${esc(p.name)}</option>`).join('')}</select></label><div class="pose-sliders">${Object.entries(poseControls).map(([key,p])=>`<label>${poseLabels[key]}<input type="range" data-pose-key="${key}" aria-label="${t(poseLabels[key])}" min="${p.min}" max="${p.max}" step="1" value="${shot.manual?.[key]??0}"></label>`).join('')}</div><button class="secondary" data-action="reset-pose">Reset pose</button><div class="sequence-tools"><h3>Custom sequence</h3><label>Scrub preview<input type="range" data-sequence-scrub min="0" max="100" value="0" step="1"></label><label>Easing<select data-sequence-easing><option value="smooth" ${shot.easing!=='linear'?'selected':''}>Smooth</option><option value="linear" ${shot.easing==='linear'?'selected':''}>Linear</option></select></label><label><input type="checkbox" data-sequence-loop ${shot.loop?'checked':''}> Loop sequence</label><div class="sequence-steps">${[0,1,2].map(i=>`<button class="secondary" data-action="capture-pose" data-id="${i}" aria-pressed="${Boolean(shot.sequence?.[i])}">${t('Capture pose')} ${i+1}</button>`).join('')}</div><div class="sequence-steps">${(shot.sequence??[]).map((_,i)=>`<button class="secondary" data-action="recall-pose" data-id="${i}">${t('Edit pose')} ${i+1}</button>`).join('')}</div><button class="secondary" data-action="clear-sequence">Clear sequence</button></div></details>`:''}
      <details class="photo-tools studio-panel" data-studio-panel="finish" ${studioPanelOpen('finish')}><summary>Filters and effects</summary><h3>Filters</h3><div class="filter-strip">${photoFilters.map(v=>`<button class="filter-choice" data-action="filter" data-id="${esc(v)}" aria-pressed="${v===photoStyle.filter}"><span style="--filter-preview:${photoFilterPreview[v]??'#ddd3e0'}"></span>${esc(v)}</button>`).join('')}</div>
      <h3>Effects</h3><div class="effect-strip">${photoEffects.map(v=>`<button data-action="effect" data-id="${esc(v)}" aria-pressed="${v===photoStyle.effect}">${esc(v)}</button>`).join('')}</div></details>
      </section>
    </div>`;
  updateStage();
  localize(main);
}
const photoFilterPreview = { Original:'#f1d9e8', Gloss:'#ffaabd', Dream:'#dbc3ff', Editorial:'#8eb9d3', Sunset:'#eaae81', Noir:'#69636d', Vintage:'#d5b39a' };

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
 if(page!=='outfits'||!wardrobeDraft||!event.target.matches('input[type=range][data-draft-key]'))return;
 const key=event.target.dataset.draftKey,value=Number(event.target.value);
 if(Object.hasOwn(shapeControls,key)&&Number.isInteger(value)&&value>=0&&value<=20){wardrobeDraft.look[key]=value;retainDraftTags();drawWardrobeDraft();}
});
main.addEventListener('change', async event => {
  if(page==='outfits'&&event.target.matches('[data-closet-category]')){closetCategory=event.target.value;renderOutfits();return;}
  if(page==='outfits'&&event.target.matches('[data-wardrobe-search]')){wardrobeSearch=event.target.value;renderOutfits();return;}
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
  if(event.target.matches('select[data-motion]')){const next=Number(event.target.value);if(next===5&&(shot.sequence?.length??0)<2){announce('Capture at least two poses.');event.target.value=shot.motion;return;}shot.motion=next;return;}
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
  dialog.innerHTML = `<div class="modal-heading"><h2>${title}</h2><button class="icon-button" data-action="close" aria-label="Close dialog">${icon('x')}</button></div><p class="form-error" role="alert" hidden></p>${contents}`;
  localize(dialog);
  if (!dialog.open) dialog.showModal();
  queueMicrotask(paintAvatars);
}

let outfitWizardStage='Shoot',outfitWizardTab='Filter',outfitWizardAdjustment='brightness';
let studioDraftSession,studioDraftPending,studioDraftTimer,studioDraftEnabled=false,studioDraftWrites=Promise.resolve();
function studioDraftKey(){return draft?.outfitId??'current';}
function studioDraftRecipe(){return {...(draft.photos?.length?{photos:draft.photos,...(Number.isInteger(draft.photoIndex)?{photoIndex:draft.photoIndex}:{})}:{}),outfitId:studioDraftKey(),name:draft.outfitName,look:draft.look,shot:draft.shot,photoStyle:draft.style.filter,effect:draft.style.effect,light:draft.style.light,...(draft.style.finish?{finish:draft.style.finish}:{}),kind:draft.kind,requestId:draft.requestId,...(draft.petRevision?{petRevision:draft.petRevision,petCapture:draft.style.petCapture}:{}),grading:draft.style.grade,revisions:{outfit:draft.outfitRevision??0},outfitWizardStage,outfitWizardTab,outfitWizardAdjustment,venue:draft.venue??null};}
function validStudioRecovery(recipe){
 if(recipe?.photos&&(!Array.isArray(recipe.photos)||recipe.photos.length>4||recipe.photos.some(photo=>photo.photos||!validStudioRecovery(photo))))return false;
 if(!recipe||recipe.outfitId!==studioDraftKey()||!sameLook(recipe.look,draft.look)||recipe.revisions?.outfit!==(draft.outfitRevision??0))return false;
 const s=recipe.shot;
 if(!s||!Number.isInteger(s.pose)||!shots.pose[s.pose]||!Number.isInteger(s.frame)||!shots.frame[s.frame]||!Number.isInteger(s.motion)||!motions[s.motion])return false;
 if(Object.keys(s).some(key=>!['pose','frame','motion','manual','turn','sequence','expression','easing','loop'].includes(key))||(s.turn!==undefined&&(!Number.isInteger(s.turn)||Math.abs(s.turn)>180))||(s.easing!==undefined&&!['smooth','linear'].includes(s.easing))||(s.loop!==undefined&&typeof s.loop!=='boolean'))return false;
 if(!s.manual||Object.entries(poseControls).some(([key,p])=>!Number.isInteger(s.manual[key])||s.manual[key]<p.min||s.manual[key]>p.max))return false;
 if(s.sequence!==undefined&&(!Array.isArray(s.sequence)||s.sequence.length<2||s.sequence.length>3||s.sequence.some(frame=>!frame||Object.entries(poseControls).some(([key,p])=>!Number.isInteger(frame[key])||frame[key]<p.min||frame[key]>p.max))))return false;
 if(s.expression!==undefined&&(!s.expression||Object.keys(s.expression).some(key=>!Object.hasOwn(expressionControls,key))||Object.keys(expressionControls).some(key=>!Number.isInteger(s.expression[key])||s.expression[key]<0||s.expression[key]>20)))return false;
 if(!photoFilters.includes(recipe.photoStyle)||!recipe.grading||!gradeKeys.every(key=>Number.isInteger(recipe.grading[key])&&recipe.grading[key]>=(key==='intensity'?0:-100)&&recipe.grading[key]<=100)||![1,2].includes(recipe.grading.version))return false;
 if(!photoEffects.includes(recipe.effect)||!lightPresets.includes(recipe.light)||(recipe.finish!==undefined&&!photoFinishes.includes(recipe.finish))||!['photo','clip'].includes(recipe.kind)||typeof recipe.requestId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(recipe.requestId))return false;
 if(recipe.petRevision!==undefined&&(recipe.petRevision!==draft.petProfile?.revision||!draft.petProfile?.pet||!recipe.petCapture||!Object.hasOwn(petPositions,recipe.petCapture.position)||!Object.hasOwn(petPoses,recipe.petCapture.pose)||(recipe.petCapture.position==='lap'&&(recipe.petCapture.pose!=='sitting'||!petCanSitOnLap(s,recipe.kind)))))return false;
 return ['Shoot','Edit','Share'].includes(recipe.outfitWizardStage)&&['Filter','Adjust'].includes(recipe.outfitWizardTab)&&gradeKeys.includes(recipe.outfitWizardAdjustment)&&(!recipe.venue||!!venueById(recipe.venue));
}
async function loadStudioDraft(instance){
 try{const res=await fetch('/api/studio/draft');if(res.status===401)return;if(!res.ok)throw new Error('Draft unavailable');const data=await res.json();if(draft!==instance||!dialog.open)return;studioDraftEnabled=true;const match=data.drafts?.find(item=>item.outfitId===studioDraftKey());if(match&&validStudioRecovery(match.recipe)){studioDraftPending=match;renderOutfitWizard();}}catch(error){console.warn('Could not load Studio draft',error);}
}
function autosaveStudioDraft(){
 if(!draft?.wizard||!studioDraftEnabled||studioDraftPending)return;
 const instance=draft;clearTimeout(studioDraftTimer);
 studioDraftTimer=setTimeout(()=>{if(draft!==instance||!dialog.open)return;if(Number.isInteger(draft.photoIndex))saveEditorialPhoto();const recipe=studioDraftRecipe();studioDraftWrites=studioDraftWrites.then(async()=>{try{const res=await fetch('/api/studio/draft',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({recipe})});if(!res.ok&&res.status!==401)console.warn('Studio draft could not be saved',res.status);}catch(error){console.warn('Studio draft could not be saved',error);}});},1000);
}
async function deleteStudioDraft(key){await studioDraftWrites;try{await fetch('/api/studio/draft?outfitId='+encodeURIComponent(key),{method:'DELETE'});}catch(error){console.warn('Studio draft could not be deleted',error);}}
function captureEditorialPhoto(){const recipe=structuredClone(studioDraftRecipe());delete recipe.photos;delete recipe.photoIndex;return recipe;}
function saveEditorialPhoto(){if(Number.isInteger(draft.photoIndex))draft.photos[draft.photoIndex]=captureEditorialPhoto();}
function loadEditorialPhoto(index){const photo=draft.photos[index];if(!photo)return;draft.photoIndex=index;draft.shot=structuredClone(photo.shot);draft.style.filter=photo.photoStyle;draft.style.effect=photo.effect;draft.style.light=photo.light;draft.style.grade=structuredClone(photo.grading);if(photo.finish)draft.style.finish=photo.finish;else delete draft.style.finish;draft.venue=photo.venue??undefined;const venue=venueById(draft.venue);delete draft.style.venue;delete draft.style.venueAsset;if(venue?.asset)draft.style.venueAsset=venue.asset;else if(venue)draft.style.venue=venue.design;if(photo.petRevision){draft.petRevision=photo.petRevision;draft.style.pet=draft.petProfile.pet;draft.style.petCapture=structuredClone(photo.petCapture);}else{delete draft.petRevision;delete draft.style.pet;delete draft.style.petCapture;}}
function renderOutfitWizard(){
 if(!draft?.wizard)return;
 if(studioDraftSession!==draft){studioDraftSession=draft;studioDraftPending=undefined;studioDraftEnabled=false;void loadStudioDraft(draft);}
 const poseEditorOpen=Boolean(dialog.querySelector('[data-wizard-preset]')?.closest('details')?.open);
 const stage=outfitWizardStage,grade=draft.style.grade;
 const options=(list,value)=>list.map((label,index)=>`<option value="${index}" ${index===value?'selected':''}>${esc(label)}</option>`).join('');
 const controls=stage==='Shoot'?`<div class="wizard-controls"><label>Type <select data-wizard-kind><option value="photo" ${draft.kind==='photo'?'selected':''}>Photo</option><option value="clip" ${draft.kind==='clip'?'selected':''}>Clip</option></select></label><label>Pose <select data-wizard-shot="pose">${options(shots.pose,draft.shot.pose)}</select></label><label>Framing <select data-wizard-shot="frame">${options(shots.frame,draft.shot.frame)}</select></label><label>Venue <select data-wizard-venue><option value="">No venue</option>${catalog().venues.map(v=>`<option value="${esc(v.id)}" ${v.id===draft.venue?'selected':''}>${esc(v.name)}</option>`).join('')}</select></label>${draft.petProfile?.pet?`<label><input type="checkbox" data-wizard-pet ${draft.petRevision?'checked':''}> Include pet</label>`:''}</div>`:
 stage==='Edit'?`<div class="outfit-toolbar"><button data-action="wizard-tab" data-id="Filter" aria-pressed="${outfitWizardTab==='Filter'}">Filter</button><button data-action="wizard-tab" data-id="Adjust" aria-pressed="${outfitWizardTab==='Adjust'}">Adjust</button><button data-action="wizard-reset">Reset</button><button type="button" data-wizard-before>Hold for original</button></div>${outfitWizardTab==='Filter'?`<div class="filter-strip wizard-filters">${photoFilters.map((name,index)=>`<button data-action="wizard-filter" data-id="${esc(name)}" aria-pressed="${name===draft.style.filter}"><canvas data-wizard-thumb="${index}" width="90" height="112" aria-hidden="true"></canvas><span>${esc(name)}</span></button>`).join('')}</div><label>Intensity <input type="range" min="0" max="100" step="1" data-wizard-grade="intensity" value="${grade.intensity}"></label>`:`<label>Adjustment <select data-wizard-adjustment>${gradeKeys.filter(k=>k!=='intensity').map(key=>`<option value="${key}" ${outfitWizardAdjustment===key?'selected':''}>${esc(t(key))}${grade[key]?' •':''}</option>`).join('')}</select></label><label>${esc(t(outfitWizardAdjustment))} <input type="range" min="-100" max="100" step="1" data-wizard-grade="${outfitWizardAdjustment}" value="${grade[outfitWizardAdjustment]}"></label>`}`:
 `<form id="wizard-publish" data-submit="publish"><label>Caption <select name="caption">${captionChoices.map((text,i)=>`<option value="${i}">${esc(text)}</option>`).join('')}</select></label>${draft.outfitTags?.length?'<label><input type="checkbox" name="tagItems" checked> Tag brand items</label>':''}<p class="muted">${esc(draft.venue?venueById(draft.venue)?.name??'Venue':clothes.scene[draft.look.scene][0])}</p></form>`;
 modal(`${t(stage)} · ${esc(t(draft.outfitName))}`,`<p class="muted">Shoot / Edit / Share</p><canvas id="wizard-preview" class="preview recipe-preview" width="720" height="896" aria-label="Post preview"></canvas>${controls}<div class="outfit-toolbar wizard-footer">${stage!=='Shoot'?'<button data-action="wizard-back">Back</button>':''}${stage!=='Share'?`<button class="primary" data-action="wizard-next">${stage==='Shoot'?'Capture':'Next'}</button>`:`<button class="primary" type="submit" form="wizard-publish" value="post">Post</button>${draft.brief?'<button class="secondary" type="submit" form="wizard-publish" value="brief">Enter brief</button>':''}`}</div>`);
 if(draft.kind==='photo'&&draft.photos?.length)dialog.querySelector('.form-error').insertAdjacentHTML('afterend',`<div class="editorial-sheet" aria-label="Editorial photos">${draft.photos.map((photo,index)=>`<div><canvas data-editorial-thumb="${index}" width="72" height="90"></canvas><span>${esc(t('Photo'))} ${index+1}</span><div class="editorial-actions"><button data-action="editorial-edit" data-id="${index}" aria-label="${esc(t('Edit photo'))} ${index+1}">${icon('edit')}</button><button data-action="editorial-move" data-id="${index}" ${index===0?'disabled':''} aria-label="${esc(t('Move photo earlier'))} ${index+1}">&lt;</button><button data-action="editorial-remove" data-id="${index}" aria-label="${esc(t('Remove photo'))} ${index+1}">${icon('trash')}</button></div></div>`).join('')}</div>${stage==='Edit'&&draft.photos.length<4?'<button data-action="editorial-add">Add another photo</button>':''}`);
 if(studioDraftPending)dialog.querySelector('.form-error').insertAdjacentHTML('afterend',`<div class="outfit-toolbar" role="status"><span>Unsaved draft from ${esc(new Date(studioDraftPending.updatedAt).toLocaleDateString())}. Restore?</span><button data-action="studio-draft-restore">Restore</button><button data-action="studio-draft-discard">Discard</button></div>`);
 if(stage==='Shoot'){
  const extra=dialog.querySelector('.wizard-controls');
  if(!draft.lockedOutfit)extra.insertAdjacentHTML('afterbegin',`<label>Look <select data-wizard-outfit><option value="">Current look</option>${outfitsOnline?outfitLibrary.map(item=>`<option value="${esc(item.id)}" ${draft.outfitId===item.id?'selected':''}>${esc(item.name)}</option>`).join(''):''}</select></label>`);
  if(draft.kind==='photo')extra.insertAdjacentHTML('beforeend',`<label>Photo finish <select data-wizard-finish>${photoFinishes.map(name=>`<option value="${esc(name)}" ${name===(draft.style.finish??photoFinishes[0])?'selected':''}>${esc(name)}</option>`).join('')}</select></label>`);
  if(draft.kind==='clip')extra.insertAdjacentHTML('beforeend',`<label>Clip motion <select data-wizard-motion>${motions.map((name,index)=>index!==5||(draft.shot.sequence?.length??0)>=2?`<option value="${index}" ${draft.shot.motion===index?'selected':''}>${esc(name)}</option>`:'').join('')}</select></label>`);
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
dialog.addEventListener('click',event=>{if(event.target.closest('[data-action^="wizard-"]'))queueMicrotask(autosaveStudioDraft);});
dialog.addEventListener('input',event=>{
 if(!draft?.wizard)return;
 queueMicrotask(autosaveStudioDraft);
 const poseKey=event.target.dataset.wizardPose;
 if(Object.hasOwn(poseControls,poseKey)){const value=Number(event.target.value),bounds=poseControls[poseKey];if(Number.isInteger(value)&&value>=bounds.min&&value<=bounds.max){draft.shot.manual[poseKey]=value;if(draft.style.petCapture?.position==='lap'&&!petCanSitOnLap(draft.shot,draft.kind))draft.style.petCapture={...defaultPetCapture};drawWizardPreview();}return;}
 const key=event.target.dataset.wizardGrade;
 if(gradeKeys.includes(key)){draft.style.grade[key]=Number(event.target.value);drawWizardPreview();}
});
dialog.addEventListener('change',event=>{
 if(!draft?.wizard)return;
 queueMicrotask(autosaveStudioDraft);
 const el=event.target;
 if(el.matches('[data-wizard-outfit]')&&!draft.lockedOutfit){draft.photos=[];draft.photoIndex=undefined;const item=outfitLibrary.find(o=>o.id===el.value);if(el.value&&!item)return;if(item){draft.outfitId=item.id;draft.outfitRevision=item.revision;draft.outfitName=item.name;draft.look={...item.look};draft.outfitTags=item.preview?.tags??[];}else{delete draft.outfitId;delete draft.outfitRevision;draft.outfitName='Current look';draft.look={...draft.currentLook};draft.outfitTags=draft.currentTags;}renderOutfitWizard();return;}
 if(el.matches('[data-wizard-preset]')){const preset=fashionPoses[Number(el.value)];if(el.value!==''&&preset){draft.shot.manual={...neutralPose(),...preset.joints};renderOutfitWizard();}return;}
 if(el.matches('[data-wizard-adjustment]')){outfitWizardAdjustment=el.value;renderOutfitWizard();return;}
 if(el.matches('[data-wizard-kind]')){draft.kind=el.value;if(draft.kind==='clip')delete draft.style.finish;if(draft.style.petCapture?.position==='lap'&&!petCanSitOnLap(draft.shot,draft.kind))draft.style.petCapture={...defaultPetCapture};renderOutfitWizard();return;}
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
  outfitWizardStage='Shoot';outfitWizardTab='Filter';renderOutfitWizard();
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
  clearTimeout(studioDraftTimer);studioDraftSession=undefined;studioDraftPending=undefined;studioDraftEnabled=false;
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
document.addEventListener('click', async event => {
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
  button.disabled = true;
  try {
    switch (action) {
      case 'discover-tab': discoverTab=id;brandFilter='All';render();break;
      case 'brand-panel': if(page==='brand'&&ownBrand()?.id===(profileId??ownBrand()?.id)&&['collection','edit','design'].includes(id)){brandPanel=id;if(id==='collection'){brandFilter='All';brandPage=1;await refresh();}else renderBrand();}break;
      case 'brand-filter': if((page==='brand'||(page==='explore'&&discoverTab==='Collection'))&&(id==='All'||Object.hasOwn(designCategoryLabels,id))){brandFilter=id;if(page==='brand'){brandPage=1;await refresh();}else renderExplore();}break;
      case 'collect-brand-item': {const item=itemById(id);if(!item)break;const reopen=dialog.open&&!!dialog.querySelector('#brand-try');await write('collect-brand-item',{item:id,collect:!item.collected});await refresh();if(reopen){if(itemById(id))showBrandTryOn(id);else dialog.close();}break;}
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
      case 'try-brand-item': showBrandTryOn(id);break;
      case 'wear-brand-item': await write('wear-brand-item',{item:id});dialog.close();await navigate('profile');break;
      case 'page':
        if (id === 'studio') shootBrief = false;
        await navigate(id);
        break;
      case 'brief-shoot':
        shootBrief = true;
        await navigate('studio');
        break;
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
      case 'use-profile-picture': await write('profile-picture',{post:id});if(dialog.open)dialog.close();await refresh();announce('Profile picture updated.');break;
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
      case 'shop-wishlist': {const key=button.dataset.key,index=Number(id);if(!shopCatalog.some(item=>item.key===key&&item.index===index))break;const wishlist=shopWishlist(),item=itemKey(key,index);if(wishlist.has(item))wishlist.delete(item);else wishlist.add(item);try{localStorage.setItem(shopWishlistKey(),JSON.stringify([...wishlist]));}catch{announce(t('Wishlist could not be saved.'));}shopRender();break;}
      case 'shop-buy': {const key=button.dataset.key,index=Number(id);if(!shopCatalog.some(item=>item.key===key&&item.index===index)||owned(key,index))break;tryItem={key,index};shopRender();modal(t('Confirm purchase'),`<p>${esc(t(clothes[key][index][0]))} - ${shopPrice(key,index)} ${t('Coins')}</p><p>${t('Spend pretend game coins? (no real money)')}</p><button class="primary" data-action="buy-shop-item">${t('Confirm purchase')}</button><button data-action="close">${t('Cancel')}</button>`);break;}
      case 'wardrobe-view': wardrobeView=id;renderOutfits();if(id==='My items')void loadCloset();break;
      case 'closet-filter': closetFilter=id;renderOutfits();break;
      case 'closet-reload': void loadCloset();break;
      case 'closet-item': showClosetItem(id);break;
      case 'closet-try': showClosetItem(id,true);break;
      case 'closet-reset': closetViewer?.reset();break;
      case 'draft-choice': {const select=main.querySelector(`select[data-draft-key="${CSS.escape(button.dataset.key)}"]`);if(select){select.value=id;select.dispatchEvent(new Event('change',{bubbles:true}));for(const choice of select.parentElement.nextElementSibling?.querySelectorAll('[data-action=draft-choice]')??[])choice.setAttribute('aria-pressed',String(choice.dataset.id===id));}break;}
      case 'closet-add': {const item=closetItems.find(entry=>entry.id===id&&!entry.missing);if(!item||!outfitsOnline)break;wardrobeDraft={owner:state.me.id,name:'My look',look:{...look,...item.design},revision:0,tags:catalog().worn.filter(worn=>wardrobeBrandItems().some(ownedItem=>ownedItem.id===worn.id)).map(({id,slot})=>({id,slot}))};retainDraftTags();if(item.brand){wardrobeDraft.tags=wardrobeDraft.tags.filter(tag=>tag.slot!==item.slot);wardrobeDraft.tags.push({id:item.id,slot:item.slot});}wardrobeCategory='Outfit';wardrobeZoom=1;dialog.close();renderOutfits();break;}
      case 'post-outfit': {const item=outfitLibrary.find(o=>o.id===id);if(!item||!outfitsOnline)break;const owner=state.me.id;outfitBusy=true;try{const petState=await api('pet');if(page!=='outfits'||state.me.id!==owner)break;draft={wizard:true,lockedOutfit:true,outfitId:item.id,outfitRevision:item.revision,outfitName:item.name,outfitTags:item.preview?.tags??[],kind:'photo',requestId:crypto.randomUUID(),look:{...item.look},shot:{...defaultShot,manual:neutralPose(),turn:0},style:{filter:'Original',effect:'None',light:'Editorial',grade:{version:2,...defaultGrade}},petProfile:petState};outfitWizardStage='Shoot';outfitWizardTab='Filter';renderOutfitWizard();}finally{outfitBusy=false;}break;}
      case 'studio-draft-restore': if(draft?.wizard&&studioDraftPending&&validStudioRecovery(studioDraftPending.recipe)){const saved=studioDraftPending.recipe;draft.photos=saved.photos??[];draft.photoIndex=saved.photoIndex;draft.shot=saved.shot;draft.kind=saved.kind;draft.requestId=saved.requestId;draft.style.filter=saved.photoStyle;draft.style.effect=saved.effect;draft.style.light=saved.light;draft.style.grade=saved.grading;if(saved.finish)draft.style.finish=saved.finish;else delete draft.style.finish;if(saved.petRevision){draft.petRevision=saved.petRevision;draft.style.pet=draft.petProfile.pet;draft.style.petCapture=saved.petCapture;}else{delete draft.petRevision;delete draft.style.pet;delete draft.style.petCapture;}outfitWizardStage=saved.outfitWizardStage;outfitWizardTab=saved.outfitWizardTab;outfitWizardAdjustment=saved.outfitWizardAdjustment;draft.venue=saved.venue??undefined;const venue=venueById(draft.venue);delete draft.style.venue;delete draft.style.venueAsset;if(venue?.asset)draft.style.venueAsset=venue.asset;else if(venue)draft.style.venue=venue.design;studioDraftPending=undefined;renderOutfitWizard();}break;
      case 'studio-draft-discard': if(draft?.wizard){const key=studioDraftKey();await deleteStudioDraft(key);studioDraftPending=undefined;renderOutfitWizard();}break;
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
    announce(error.message);
  } finally {
    button.disabled = false;
  }
});

main.addEventListener('submit',async event=>{
 const form=event.target;if(!form.matches('form[data-create]'))return;
 event.preventDefault();if(creating||submitting||recording||lookWriting)return;creating=true;const values=Object.fromEntries(new FormData(form)),btn=event.submitter??form.querySelector('button');btn.disabled=true;
 try{
  const action=form.dataset.create;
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
      const result = await write('post', payload);
      clearTimeout(studioDraftTimer);if(studioDraftEnabled)void deleteStudioDraft(studioDraftKey());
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
      if (me.profile_picture===id) me.profile_picture=null;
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
