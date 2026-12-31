import { clothes, defaultLook, defaultShot, shots } from './studio.js';
import { drawPhoto, photoFilters, photoEffects, lightPresets } from './render3d.js';
import { scoreBrief } from './briefs.js';
import { languageNames,resolveLanguage,translate } from './i18n.js';
import { firstNames,lastNames,bioChoices,captionChoices,commentChoices } from './safe-content.js';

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
  return value.replace(/career points|Closes at|25 pts|\bmatched\b|Submitted(?= ·)|Editorial submitted(?= ·)|(?<= · )BRIEF/g,v=>t(v));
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
  main.querySelector('select[data-language]')?.focus();
}
const icons = {
  home: '<path d="m3 10 9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  explore: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  studio: '<path d="M4 8h4l2-3h4l2 3h4a1 1 0 0 1 1 1v10H3V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3"/>',
  saved: '<path d="M6 3h12v17l-6-4-6 4z"/>',
  profile: '<circle cx="12" cy="8" r="3.5"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2z"/>',
  heart: '<path d="M20.8 4.8a5.4 5.4 0 0 0-7.6 0L12 6l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 21l8.8-8.6a5.4 5.4 0 0 0 0-7.6Z"/>',
  comment: '<path d="M20 11.5a8 8 0 0 1-8 8 9 9 0 0 1-3.5-.7L4 20l1.2-4.5A8 8 0 1 1 20 11.5Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  clip: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  star: '<path d="M12 2c0 6.5 3.5 10 10 10-6.5 0-10 3.5-10 10 0-6.5-3.5-10-10-10 6.5 0 10-3.5 10-10Z"/>',
};
const icon = name => '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[name] + '</svg>';
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
const menu = [['home', 'Feed'], ['explore', 'Discover'], ['star', 'Briefs'], ['studio', 'Studio'], ['heart', 'Activity'], ['saved', 'Saved'], ['profile', 'Profile']];
const demoArt = { mila: 'cherry.jpg', jules: 'gallery.jpg', nia: 'studio.jpg' };
const lookLabels = { top: 'Tops', bottom: 'Bottoms', shoes: 'Shoes', accessory: 'Jewelry', nails: 'Nails', phone: 'Phones', bag: 'Bags', car: 'Cars', hairstyle: 'Hairstyle', hair: 'Hair color', skin: 'Skin tone', scene: 'Location', extra: 'Extra' };
let page = 'home';
let profileId;
let state;
let search = '';
const wardrobeGroups = {
  Outfit: ['top', 'bottom', 'shoes', 'accessory', 'bag'],
  Beauty: ['nails', 'hairstyle', 'hair', 'skin'],
  Accessories: ['phone', 'bag', 'accessory', 'extra'],
};
let wardrobeGroup = 'Outfit';
let lookCategory = 'top';
let shot = { ...defaultShot };
let photoStyle = { filter: 'Original', effect: 'None', light: 'Editorial' };
let shootBrief = false;
let refreshVersion = 0;
let lookWriting = false;
let look;
let draft;
let toastTimer;
let recording = false;

async function api(path, options) {
  const res = await fetch('/api/' + path, options);
  if (!res.ok) throw new Error((await res.json()).error ?? 'Try again in a moment.');
  return res.json();
}

function write(action, data) {
  return api(action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
}

function announce(message) {
  toast.textContent = localizedText(message);
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3500);
}

async function refresh() {
  const params = new URLSearchParams({ page: page === 'home' ? 'following' : page });
  if (profileId) params.set('profile', profileId);
  const version = ++refreshVersion;
  const next = await api('state?' + params);
  if (version !== refreshVersion) return;
  state = next;
  if (!lookWriting && !recording) look = { ...defaultLook, ...state.me.look };
  render();
}

async function navigate(target, profile) {
  if (recording) return;
  page = target;
  profileId = profile;
  search = '';
  await refresh();
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
}

const profileFor = id => state.profiles.find(person => person.id === id);
const initials = name => name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('');
function avatar(person, extra = '') {
  const art = demoArt[person.id];
  if (art) return '<span class="avatar ' + extra + '"><img src="/art/' + art + '" alt=""></span>';
  return '<span class="avatar ' + extra + '">' + esc(initials(person.name)) + '</span>';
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

function postCard(post) {
  const person = profileFor(post.author) ?? { id: post.author, name: post.name, handle: post.handle };
  const visual = post.artwork ? `<img src="/art/${esc(post.artwork)}" alt="Curated fashion editorial" loading="lazy">`
    : post.recipe ? `<div class="recipe-media"><canvas data-recipe="${esc(post.id)}" width="540" height="672" aria-label="In-game fashion ${post.recipe.kind}"></canvas>${post.recipe.kind==='clip'?`<button class="recipe-play secondary" data-action="play-recipe" data-id="${esc(post.id)}">${icon('clip')} Play clip</button>`:''}</div>`
    : '<p class="empty">Archived game photo.</p>';
  return `<article class="post" data-post="${esc(post.id)}">
    <div class="post-header"><button class="person" data-action="person" data-id="${esc(post.author)}">${avatar(person)}<span><strong>${esc(post.name)}</strong><small>${esc(t(post.location || '@' + post.handle))}</small></span></button>
    ${post.brief_score !== null && post.brief_score !== undefined ? `<span class="score-chip">${post.brief_score}/100 · BRIEF</span>` : ''}${post.author === state.me.id ? `<button class="subtle" data-action="delete" data-id="${esc(post.id)}">Delete</button>` : ''}</div>
    <div class="post-media">${visual}</div>
    <div class="post-body">
      <div class="post-actions">
        <button class="icon-button like" data-action="like" data-id="${esc(post.id)}" aria-pressed="${Boolean(post.liked)}" aria-label="Like post">${icon('heart')}</button><b class="like-count">${post.likes}</b>
        <button class="icon-button" data-action="comments" data-id="${esc(post.id)}" aria-label="View comments">${icon('comment')}</button><span>${post.comments.length}</span>
        <button class="icon-button save" data-action="save" data-id="${esc(post.id)}" aria-pressed="${Boolean(post.saved)}" aria-label="Save post">${icon('saved')}</button>
      </div>
      ${post.caption ? `<p><strong>@${esc(post.handle)}</strong> ${esc(post.caption)}</p>` : ''}

    </div>
  </article>`;
}

let recipeObserver;
function showRecipe(canvas,time=0) {
  const post=state.posts.find(p=>p.id===canvas.dataset.recipe);
  if(!post?.recipe)return;
  const {look,shot,style}=post.recipe;
  drawPhoto(canvas,look,time,shot,style);
}
function paintRecipes() {
  recipeObserver?.disconnect();
  recipeObserver = typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){showRecipe(entry.target);recipeObserver.unobserve(entry.target);}
  }, {rootMargin:'160px'}):null;
  for(const canvas of main.querySelectorAll('canvas[data-recipe]')) recipeObserver?recipeObserver.observe(canvas):showRecipe(canvas);
}
async function playRecipe(id) {
  const canvas=main.querySelector('canvas[data-recipe="'+CSS.escape(id)+'"]');
  if(!canvas)return;
  const start=performance.now();
  for(let time=0;time<2.6 && canvas.isConnected;) {
    time=await new Promise(resolve=>requestAnimationFrame(now=>resolve((now-start)/1000)));
    showRecipe(canvas,time);
  }
  if(canvas.isConnected) showRecipe(canvas,0);
}
function heading(kicker, title, description = '') {
  return `<header class="page-heading"><h1>${title}</h1></header>`;
}

function render() {
  renderPage();
  for(const root of [navigation,right,main])localize(root);
}
function renderPage() {
  queueMicrotask(paintRecipes);
  renderChrome();
  if (page === 'studio') return renderStudio();
  if (page === 'star') return renderBrief();
  if (page === 'explore') return renderExplore();
  if (page === 'profile') return renderProfile();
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
    main.innerHTML = heading('YOUR COLLECTION', 'Saved posts') + (state.posts.map(postCard).join('') || '<p class="empty">Save a photo or clip from your feed to find it here.</p>');
    return;
  }
  const creators = state.profiles.filter(person => person.npc || person.followed).slice(0, 7);
  main.innerHTML = `
    <section class="creators-strip" aria-label="Creator profiles"><button data-action="page" data-id="studio"><span class="avatar plus-avatar">${icon('plus')}</span><span>Your studio</span></button>${creators.filter(person=>person.followed).map(person=>`<button data-action="person" data-id="${esc(person.id)}">${avatar(person,'ring')}<span>${esc(person.name.split(' ')[0])}</span></button>`).join('')}</section>
    ${state.posts.map(postCard).join('') || '<section class="empty"><p>Follow creators to see their style here.</p><button class="primary" data-action="page" data-id="explore">Discover creators</button></section>'}`;

}

function renderExplore() {
  main.innerHTML = heading('CURATED GAME CREATORS', 'Discover', 'Find inspiration, then choose the creators you want to follow.') +
    '<section class="creator-list" id="creator-list">'+state.profiles.filter(person=>person.id!==state.me.id).map(creatorRow).join('')+'</section>';
}

function renderProfile() {
  const person = profileFor(profileId ?? state.me.id);
  if (!person) {
    main.innerHTML = heading('CREATORS', 'Profile unavailable');
    return;
  }
  const own = person.id === state.me.id;
  main.innerHTML = heading('CREATOR PROFILE', esc(person.name)) + `<section class="profile-card">
    ${avatar(person, 'large')}<div><span class="muted">@${esc(person.handle)}</span><p>${esc(person.bio)}</p><p class="profile-tier">${esc(t(person.tier))} · ${person.points} ${t('career points')}</p><div class="stats">
    <span><b>${person.post_count}</b> posts</span><button data-action="connections" data-id="followers"><b>${person.followers}</b> followers</button><button data-action="connections" data-id="following"><b>${person.following}</b> following</button></div></div>
    ${own ? `<div class="profile-actions"><button class="follow" data-action="edit">Edit profile</button>${languageControl()}</div>` : followButton(person)}
    </section>${own ? profileStyling() : ''}<h2 class="posts-title">Posts</h2>${state.posts.map(postCard).join('') || '<p class="empty">No posts yet.</p>'}`;
  queueMicrotask(paintRecipes);
  if (own) drawPhoto(main.querySelector('#profile-avatar'), { ...look, scene: 0, car: 0 }, 0, defaultShot, { filter:'Original', effect:'None', light:'Editorial' });
  localize(main);
}

function profileStyling() {
  return `<section class="wardrobe profile-styling"><div class="wardrobe-header"><div><h2>Personal style</h2></div></div>
    <div class="profile-editor"><div class="stage character-preview"><canvas id="profile-avatar" width="540" height="672" aria-label="Your 3D fashion character"></canvas></div><div>
    <button class="subtle editorial-look" data-action="editorial-look">Try cherry editorial look</button><div class="wardrobe-groups">${Object.keys(wardrobeGroups).map(group => `<button data-action="group" data-id="${group}" aria-pressed="${wardrobeGroup===group}">${group}</button>`).join('')}</div>
    <div class="categories">${wardrobeGroups[wardrobeGroup].map(key => `<button data-action="category" data-id="${key}" aria-pressed="${lookCategory===key}">${lookLabels[key]}</button>`).join('')}</div>
    <div class="outfits">${clothes[lookCategory].map(([name,color],index) => `<button data-action="outfit" data-id="${index}" aria-pressed="${look[lookCategory]===index}"><i style="--swatch:${color}"></i>${name}</button>`).join('')}</div>
    </div></div>
    <button class="primary" data-action="page" data-id="studio">${icon('studio')} Go to Studio</button></section>`;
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
  main.innerHTML = heading('THE COMPETITION', 'Daily briefs') + `<section class="brief-card">
    <div class="brief-meta"><span>DAILY EDITORIAL</span><time datetime="${new Date(state.brief.closes).toISOString()}">Closes at ${esc(close)}</time></div>
    <h2>${esc(state.brief.title)}</h2><p>${esc(state.brief.description)}</p>
    <ul>${state.brief.criteria.map(([, , label]) => `<li>${esc(label)} <b>25 pts</b></li>`).join('')}</ul>
    ${state.entered ? `<p class="brief-result">Submitted · ${state.entered.score}/100</p>` : '<button class="primary" data-action="brief-shoot">Shoot this brief ' + icon('arrow') + '</button>'}
    </section><section class="leaderboard"><div class="section-title"><h2>Today’s leaderboard</h2><span>${esc(state.me.tier)}</span></div>
    ${state.leaderboard.length ? '<ol>' + rankedEntries() + '</ol>' : '<p class="empty">The first entry takes the lead.</p>'}
    </section>`;
}

function renderStudio() {
  look ??= { ...defaultLook, ...state.me.look };
  const briefScore = scoreBrief(state.brief, look, shot);
  const shooting = shootBrief && !state.entered;
  main.innerHTML = heading('YOUR CREATOR STUDIO', 'Photo studio', 'Pose, light, filter and share your own character.') + `
    ${shooting ? `<section class="shoot-brief"><div><strong>${esc(state.brief.title)}</strong><span>${briefScore}/100 matched</span></div><ul>${state.brief.criteria.map(([key,value,label]) => `<li class="${(shot[key]??look[key])===value?'done':''}">${esc(label)}</li>`).join('')}</ul><button data-action="regular-shoot">Switch to a regular post</button></section>` : ''}
    <div class="studio-grid">
      <div class="stage"><div class="viewfinder"><span>${esc(shots.frame[shot.frame])}</span></div><canvas id="stage" width="900" height="1120" aria-label="Your 3D character in the photo studio"></canvas><p class="render-note" id="render-note" hidden>3D is unavailable on this browser; using the original drawing.</p></div>
      <section class="wardrobe shoot-panel"><div class="wardrobe-header"><h2>Camera & set</h2><button class="subtle" data-action="page" data-id="profile">Edit character in Profile</button></div>
      <div class="camera-controls">${Object.entries(shots).map(([key, options]) => `<label>${key==='pose'?'Pose':'Framing'}<select data-shot="${key}">${options.map((option,index) => `<option value="${index}" ${shot[key]===index?'selected':''}>${esc(option)}</option>`).join('')}</select></label>`).join('')}
      ${['scene','car'].map(key => `<label>${lookLabels[key]}<select data-set="${key}">${clothes[key].map(([name],index)=>`<option value="${index}" ${look[key]===index?'selected':''}>${esc(name)}</option>`).join('')}</select></label>`).join('')}
      <label>Lighting<select data-style="light">${lightPresets.map(v=>`<option value="${esc(v)}" ${photoStyle.light===v?'selected':''}>${esc(v)}</option>`).join('')}</select></label></div>
      <div class="photo-tools"><h3>Filters</h3><div class="filter-strip">${photoFilters.map(v=>`<button class="filter-choice" data-action="filter" data-id="${esc(v)}" aria-pressed="${v===photoStyle.filter}"><span style="--filter-preview:${photoFilterPreview[v]??'#ddd3e0'}"></span>${esc(v)}</button>`).join('')}</div>
      <h3>Effects</h3><div class="effect-strip">${photoEffects.map(v=>`<button data-action="effect" data-id="${esc(v)}" aria-pressed="${v===photoStyle.effect}">${esc(v)}</button>`).join('')}</div></div>
      </section>
    </div>
    <div class="capture-actions"><button class="primary" data-action="photo">${icon('studio')} Take photo</button><button class="secondary" data-action="clip">${icon('clip')} Record clip</button></div>`;
  updateStage();
  localize(main);
}
const photoFilterPreview = { Original:'#f1d9e8', Gloss:'#ffaabd', Dream:'#dbc3ff', Editorial:'#8eb9d3', Sunset:'#eaae81', Noir:'#69636d', Vintage:'#d5b39a' };

function updateStage() {
  const stage = main.querySelector('#stage');
  const rendered3d = drawPhoto(stage, look, 0, shot, photoStyle);
  const note = main.querySelector('#render-note');
  if (note) note.hidden = rendered3d;
}

main.addEventListener('change', async event => {
  if(event.target.matches('select[data-language]')){selectLanguage(event.target.value);return;}
  if (recording || lookWriting || page !== 'studio') return;
  const { shot: key, set, style } = event.target.dataset;
  if (Object.hasOwn(shots,key)) {
    shot[key] = Number(event.target.value);
    renderStudio();
    main.querySelector('select[data-shot="'+key+'"]')?.focus();
  } else if (set && ['scene','car'].includes(set)) {
    const next = { ...look, [set]:Number(event.target.value) };
    lookWriting=true;
    try { await write('look',next); look=next; }
    catch(error){ announce(error.message); }
    finally { lookWriting=false; renderStudio(); main.querySelector('select[data-set="'+set+'"]')?.focus(); }
  } else if (style === 'light' && lightPresets.includes(event.target.value)) {
    photoStyle.light=event.target.value; updateStage();
  }
});

function modal(title, contents) {
  dialog.innerHTML = `<div class="modal-heading"><h2>${title}</h2><button class="icon-button" data-action="close" aria-label="Close dialog">${icon('x')}</button></div><p class="form-error" role="alert" hidden></p>${contents}`;
  localize(dialog);
  if (!dialog.open) dialog.showModal();
}

function composer(kind) {
  const brief=shootBrief && !state.entered && scoreBrief(state.brief,look,shot)>0 ? state.brief.id : undefined;
  draft={kind,brief,look:{...look},shot:{...shot},style:{...photoStyle}};
  modal('New game post', `<canvas class="preview recipe-preview" id="draft-preview" width="900" height="1120" aria-label="Your in-game photo"></canvas>
    <form data-submit="publish"><label>Caption<select name="caption">${captionChoices.map((text,i)=>`<option value="${i}">${esc(text)}</option>`).join('')}</select></label>
    <p class="muted">${esc(t(clothes.scene[look.scene][0]))} · ${t(kind==='clip'?'Animated style clip':'Fashion photo')}</p><div class="publish-actions"><button class="primary" type="submit" value="post">Publish game post</button>${brief?'<button class="secondary" type="submit" value="brief">Enter daily brief</button>':''}</div></form>`);
  const canvas=dialog.querySelector('#draft-preview');
  drawPhoto(canvas,draft.look,0,draft.shot,draft.style);
  if(kind==='clip'){
    const current=draft,start=performance.now();
    const frame=now=>{if(draft!==current||!canvas.isConnected)return;drawPhoto(canvas,current.look,((now-start)%2600)/1000,current.shot,current.style);requestAnimationFrame(frame);};
    requestAnimationFrame(frame);
  }
}

function commentDialog(id) {
  const post = state.posts.find(item => item.id === id);
  if (!post) return;
  modal('Comments', `<div class="comments">${post.comments.map(comment=>`<p><b>@${esc(comment.handle)}</b> ${esc(comment.text)}</p>`).join('')||'<p class="muted">Be the first to send a kind comment.</p>'}</div><form data-submit="comment" data-id="${esc(id)}"><label>Choose a friendly comment<select name="choice">${commentChoices.map((text,i)=>`<option value="${i}">${esc(text)}</option>`).join('')}</select></label><button class="primary">Send comment</button></form>`);
}

dialog.addEventListener('close', () => {
  draft = undefined;
});

document.addEventListener('click', async event => {
  const button = event.target.closest('button[data-action]');
  if (!button || recording || lookWriting) return;
  const { action, id } = button.dataset;
  button.disabled = true;
  try {
    switch (action) {
      case 'page':
        if (id === 'studio') shootBrief = false;
        await navigate(id);
        break;
      case 'brief-shoot':
        shootBrief = true;
        await navigate('studio');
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
      case 'edit': {
        const [first,last]=state.me.name.split(' ');
        const options=(list,chosen)=>list.map((v,i)=>`<option value="${i}" ${v===chosen?'selected':''}>${esc(v)}</option>`).join('');
        modal('Create your character name', `<form data-submit="profile"><label>First name<select name="first">${options(firstNames,first)}</select></label><label>Last name<select name="last">${options(lastNames,last)}</select></label><label>About me<select name="bio">${options(bioChoices,state.me.bio)}</select></label><p class="muted">Your handle is automatically generated from your character name. No personal information is needed.</p><button class="primary">Save profile</button></form>`);
        break;
      }
      case 'play-recipe': await playRecipe(id); break;
      case 'group': if (page !== 'profile' || profileId && profileId !== state.me.id) break; wardrobeGroup = id; [lookCategory] = wardrobeGroups[id]; renderProfile(); break;
      case 'category': if (page !== 'profile' || profileId && profileId !== state.me.id) break; lookCategory = id; renderProfile(); break;
      case 'filter': if (page==='studio' && photoFilters.includes(id)) { photoStyle.filter=id; renderStudio(); main.querySelector('[data-action=filter][aria-pressed=true]')?.focus(); } break;
      case 'effect': if (page==='studio' && photoEffects.includes(id)) { photoStyle.effect=id; renderStudio(); main.querySelector('[data-action=effect][aria-pressed=true]')?.focus(); } break;
      case 'editorial-look':
      case 'outfit': {
        if (page !== 'profile' || profileId && profileId !== state.me.id) break;
        const nextLook = action==='editorial-look' ? { ...look, top:5, bottom:4, shoes:3, accessory:6, nails:1, bag:4, hairstyle:0, extra:2 } : { ...look, [lookCategory]: Number(id) };
        recording = true;
        try {
          await write('look', nextLook);
          look = nextLook;
          state.me.look = { ...nextLook };
          renderProfile();
          main.querySelector(action==='editorial-look'?'[data-action=editorial-look]':'[data-action=outfit][data-id="' + id + '"]')?.focus();
        } finally {
          recording = false;
        }
        break;
      }
      case 'photo': composer('photo'); break;
      case 'clip': composer('clip'); break;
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

dialog.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.target;
  const data = Object.fromEntries(new FormData(form));
  const button = event.submitter ?? form.querySelector('button');
  const errorBox = dialog.querySelector('.form-error');
  errorBox.hidden = true;
  button.disabled = true;
  try {
    if (form.dataset.submit === 'publish') {
      const payload = {caption:Number(data.caption),kind:draft.kind,look:draft.look,shot:draft.shot,filter:photoFilters.indexOf(draft.style.filter),effect:photoEffects.indexOf(draft.style.effect),light:lightPresets.indexOf(draft.style.light), ...(button.value==='brief'&&draft.brief?{brief:draft.brief}:{})};
      const result = await write('post', payload);
      dialog.close();
      shootBrief=false;
      await navigate(result.score === undefined ? 'home' : 'star');
      announce(result.score === undefined ? 'Post published.' : 'Editorial submitted · ' + result.score + '/100');
    } else if (form.dataset.submit === 'comment') {
      await write('comment', { post: form.dataset.id, choice:Number(data.choice) });
      await refresh();
      commentDialog(form.dataset.id);
    } else {
      await write(form.dataset.submit, form.dataset.submit === 'delete' ? { post: form.dataset.id } : form.dataset.submit==='profile'?{first:Number(data.first),last:Number(data.last),bio:Number(data.bio)}:data);
      dialog.close();
      await refresh();
    }
  } catch (error) {
    if (dialog.open && errorBox.isConnected) {
      errorBox.textContent = localizedText(error.message);
      errorBox.hidden = false;
    } else {
      announce(error.message);
    }
  } finally {
    button.disabled = false;
  }
});

localize(main);
refresh().catch(error => { main.textContent = localizedText(error.message); });
