import { captureClip, clothes, defaultLook, defaultShot, draw, shots } from './studio.js';
import { scoreBrief } from './briefs.js';

const main = document.querySelector('#main');
const right = document.querySelector('#right');
const navigation = document.querySelector('#navigation');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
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
const lookLabels = { top: 'Tops', bottom: 'Bottoms', shoes: 'Shoes', accessory: 'Jewelry', nails: 'Nails', phone: 'Phones', bag: 'Bags', car: 'Cars', hairstyle: 'Hairstyle', hair: 'Hair color', skin: 'Skin tone', scene: 'Location' };
let page = 'home';
let feed = 'all';
let profileId;
let state;
let search = '';
const wardrobeGroups = {
  Outfit: ['top', 'bottom', 'shoes', 'accessory', 'bag'],
  Beauty: ['nails', 'hairstyle', 'hair', 'skin'],
  Set: ['scene', 'car', 'phone'],
};
let wardrobeGroup = 'Outfit';
let lookCategory = 'top';
let shot = { ...defaultShot };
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
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3500);
}

async function refresh() {
  const params = new URLSearchParams({ page: page === 'home' ? feed : page });
  if (profileId) params.set('profile', profileId);
  const version = ++refreshVersion;
  const next = await api('state?' + params);
  if (version !== refreshVersion) return;
  state = next;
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
  return `<button class="follow ${person.followed ? 'following' : ''}" data-action="follow" data-id="${esc(person.id)}" aria-pressed="${Boolean(person.followed)}">${person.followed ? 'Following' : 'Follow'}</button>`;
}

function creatorRow(person) {
  return `<div class="creator-row"><button class="person" data-action="person" data-id="${esc(person.id)}">${avatar(person)}<span><strong>${esc(person.name)}</strong><small>@${esc(person.handle)}</small></span></button>${followButton(person)}</div>`;
}

function renderChrome() {
  navigation.innerHTML = `<div class="nav-inner">
    <button class="brand" data-action="page" data-id="home">${icon('star')}<span>influenca<span class="brand-dot">.</span></span></button>
    <nav aria-label="Main navigation">${menu.map(([key, title]) => `<button data-action="page" data-id="${key}" ${key === page ? 'aria-current="page"' : ''}>${icon(key)}<span>${title}</span></button>`).join('')}</nav>
    <button class="primary create" data-action="page" data-id="studio">${icon('plus')} Create a post</button>
    <button class="identity person" data-action="page" data-id="profile">${avatar(state.me)}<span><strong>${esc(state.me.name)}</strong><small>@${esc(state.me.handle)}</small></span></button>
  </div>`;
  const suggestions = state.profiles.filter(person => person.id !== state.me.id && !person.followed).slice(0, 3);
  right.innerHTML = `<div class="right-inner">
    <section class="prompt"><span class="eyebrow">${icon('star')} DAILY BRIEF</span><h2>${esc(state.brief.title)}</h2><p>${esc(state.brief.description)}</p><button data-action="page" data-id="star">View the brief ${icon('arrow')}</button></section>
    <section class="career-mini"><span>${esc(state.me.tier)}</span><b>${state.me.points} <small>career points</small></b></section>
    <section class="suggested"><div class="section-title"><h2>Find your people</h2><button data-action="page" data-id="explore">See all</button></div>
    ${suggestions.length ? suggestions.map(creatorRow).join('') : '<p class="muted">You’re following everyone here.</p>'}</section>
  </div>`;
}

function postCard(post) {
  const person = profileFor(post.author) ?? { id: post.author, name: post.name, handle: post.handle };
  const source = post.artwork ? '/art/' + esc(post.artwork) : '/media/' + esc(post.id);
  const visual = post.type.startsWith('video/')
    ? `<video src="${source}" controls playsinline preload="metadata"></video>`
    : `<img src="${source}" alt="Outfit photographed by ${esc(post.name)}" loading="lazy">`;
  return `<article class="post" data-post="${esc(post.id)}">
    <div class="post-header"><button class="person" data-action="person" data-id="${esc(post.author)}">${avatar(person)}<span><strong>${esc(post.name)}</strong><small>${esc(post.location || '@' + post.handle)}</small></span></button>
    ${post.brief_score !== null && post.brief_score !== undefined ? `<span class="score-chip">${post.brief_score}/100 · BRIEF</span>` : ''}${post.author === state.me.id ? `<button class="subtle" data-action="delete" data-id="${esc(post.id)}">Delete</button>` : '<span class="post-tag">STYLE DIARY</span>'}</div>
    <div class="post-media">${visual}</div>
    <div class="post-body">
      <div class="post-actions">
        <button class="icon-button like" data-action="like" data-id="${esc(post.id)}" aria-pressed="${Boolean(post.liked)}" aria-label="Like post">${icon('heart')}</button><b class="like-count">${post.likes}</b>
        <button class="icon-button" data-action="comments" data-id="${esc(post.id)}" aria-label="View comments">${icon('comment')}</button><span>${post.comments.length}</span>
        <button class="icon-button save" data-action="save" data-id="${esc(post.id)}" aria-pressed="${Boolean(post.saved)}" aria-label="Save post">${icon('saved')}</button>
      </div>
      ${post.caption ? `<p><strong>@${esc(post.handle)}</strong> ${esc(post.caption)}</p>` : ''}
      ${post.comments.length ? `<button class="subtle" data-action="comments" data-id="${esc(post.id)}">View comments</button>` : ''}
    </div>
  </article>`;
}

function heading(kicker, title, description = '') {
  return `<header class="page-heading"><span class="eyebrow">${kicker}</span><h1>${title}</h1>${description ? `<p>${description}</p>` : ''}</header>`;
}

function render() {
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
  main.innerHTML = heading('THE STYLE SOCIAL', 'The feed', 'Get dressed, get creative, get seen.') + `<div class="feed-tabs" aria-label="Feed filter"><button data-action="feed" data-id="all" aria-pressed="${feed === 'all'}">For you</button><button data-action="feed" data-id="following" aria-pressed="${feed === 'following'}">Following</button></div>
    <section class="creators-strip" aria-label="Creator profiles"><button data-action="page" data-id="studio"><span class="avatar plus-avatar">${icon('plus')}</span><span>Your studio</span></button>${creators.map(person => `<button data-action="person" data-id="${esc(person.id)}">${avatar(person, 'ring')}<span>${esc(person.name.split(' ')[0])}</span></button>`).join('')}</section>
    ${state.posts.map(postCard).join('') || '<p class="empty">Follow some creators to see their posts here.</p>'}`;
}

function renderExplore() {
  main.innerHTML = heading('THE COMMUNITY', 'Discover') + '<label class="search">Find a creator<input type="search" id="search" placeholder="Search by name or handle" maxlength="60"></label><section class="creator-list" id="creator-list"></section>';
  const input = document.querySelector('#search');
  input.value = search;
  input.oninput = () => { search = input.value; showResults(); };
  showResults();
}

function showResults() {
  const term = search.trim().toLowerCase();
  const people = state.profiles.filter(person => person.id !== state.me.id && (person.name + ' ' + person.handle).toLowerCase().includes(term));
  document.querySelector('#creator-list').innerHTML = people.map(creatorRow).join('') || '<p class="empty">No creators found.</p>';
}

function renderProfile() {
  const person = profileFor(profileId ?? state.me.id);
  if (!person) {
    main.innerHTML = heading('CREATORS', 'Profile unavailable');
    return;
  }
  const own = person.id === state.me.id;
  main.innerHTML = heading('CREATOR PROFILE', esc(person.name)) + `<section class="profile-card">
    ${avatar(person, 'large')}<div><span class="muted">@${esc(person.handle)}</span><p>${esc(person.bio)}</p><p class="profile-tier">${esc(person.tier)} · ${person.points} career points</p><div class="stats">
    <span><b>${person.post_count}</b> posts</span><button data-action="connections" data-id="followers"><b>${person.followers}</b> followers</button><button data-action="connections" data-id="following"><b>${person.following}</b> following</button></div></div>
    ${own ? '<button class="follow" data-action="edit">Edit profile</button>' : followButton(person)}
    </section><h2 class="posts-title">Posts</h2>${state.posts.map(postCard).join('') || '<p class="empty">No posts yet.</p>'}`;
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
  const close = new Date(state.brief.closes).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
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
  main.innerHTML = heading('YOUR CREATOR STUDIO', 'Style & shoot', 'A wardrobe, a set, and a camera. Make it yours.') + `
    ${shooting ? `<section class="shoot-brief"><div><strong>${esc(state.brief.title)}</strong><span>${briefScore}/100 matched</span></div><ul>${state.brief.criteria.map(([key, value, label]) => `<li class="${(shot[key] ?? look[key]) === value ? 'done' : ''}">${esc(label)}</li>`).join('')}</ul><button data-action="regular-shoot">Switch to a regular post</button></section>` : ''}
    <div class="studio-grid">
      <div class="stage"><div class="viewfinder"><span>INFLUENCA STUDIO</span><span>${esc(shots.frame[shot.frame])}</span></div><canvas id="stage" width="450" height="560" aria-label="Your character wearing the selected outfit"></canvas></div>
      <section class="wardrobe"><div class="wardrobe-header"><h2>Styling room</h2><span>All items free</span></div>
      <div class="wardrobe-groups">${Object.keys(wardrobeGroups).map(group => `<button data-action="group" data-id="${group}" aria-pressed="${wardrobeGroup === group}">${group}</button>`).join('')}</div>
      <div class="categories">${wardrobeGroups[wardrobeGroup].map(key => `<button data-action="category" data-id="${key}" aria-pressed="${lookCategory === key}">${lookLabels[key]}</button>`).join('')}</div>
      <div class="outfits">${clothes[lookCategory].map(([name, color], index) => `<button data-action="outfit" data-id="${index}" aria-pressed="${look[lookCategory] === index}"><i style="--swatch:${color}"></i>${name}</button>`).join('')}</div>
      </section>
    </div>
    <div class="camera-controls">${Object.entries(shots).map(([key, options]) => `<label>${key === 'pose' ? 'Pose' : 'Framing'}<select data-shot="${key}">${options.map((option, index) => `<option value="${index}" ${shot[key] === index ? 'selected' : ''}>${esc(option)}</option>`).join('')}</select></label>`).join('')}<label class="extra-control">Extra <output id="extra-label">${clothes.extra[look.extra][0]}</output><input type="range" data-extra min="0" max="3" step="1" value="${look.extra}" aria-label="Extra" aria-valuetext="${clothes.extra[look.extra][0]}"></label></div>
    <div class="capture-actions"><button class="primary" data-action="photo">${icon('studio')} Take photo</button><button class="secondary" data-action="clip">${icon('clip')} Record clip</button></div>`;
  updateStage();
}

function updateStage() {
  draw(document.querySelector('#stage'), look, 0, shot);
}

main.addEventListener('input', event => {
  if (!event.target.matches('[data-extra]') || recording || lookWriting) return;
  const extra = Number(event.target.value);
  const label = clothes.extra[extra][0];
  event.target.setAttribute('aria-valuetext', label);
  main.querySelector('#extra-label').value = label;
  draw(document.querySelector('#stage'), { ...look, extra }, 0, shot);
});

main.addEventListener('change', async event => {
  if (event.target.matches('[data-extra]')) {
    if (recording || lookWriting) return;
    const next = { ...look, extra: Number(event.target.value) };
    lookWriting = true;
    event.target.disabled = true;
    try {
      await write('look', next);
      look = next;
    } catch (error) {
      announce(error.message);
    } finally {
      lookWriting = false;
      if (page === 'studio') {
        renderStudio();
        main.querySelector('[data-extra]').focus();
      }
    }
    return;
  }
  const key = event.target.dataset.shot;
  if (!Object.hasOwn(shots, key) || recording) return;
  const focus = 'select[data-shot="' + key + '"]';
  shot[key] = Number(event.target.value);
  renderStudio();
  main.querySelector(focus).focus();
});

function modal(title, contents) {
  dialog.innerHTML = `<div class="modal-heading"><h2>${title}</h2><button class="icon-button" data-action="close" aria-label="Close dialog">${icon('x')}</button></div><p class="form-error" role="alert" hidden></p>${contents}`;
  if (!dialog.open) dialog.showModal();
}

function composer(blob) {
  const url = URL.createObjectURL(blob);
  const brief = shootBrief && !state.entered ? state.brief.id : undefined;
  draft = { blob, url, brief, shot: { ...shot } };
  const preview = blob.type.startsWith('video/')
    ? `<video class="preview" src="${url}" controls playsinline></video>`
    : `<img class="preview" src="${url}" alt="Post preview">`;
  modal(brief ? 'Submit editorial' : 'New post', `${preview}<form data-submit="publish">
    <label>Caption<textarea name="caption" maxlength="500" placeholder="Tell us about the look"></textarea></label>
    <label>Location<input name="location" maxlength="60" value="${clothes.scene[look.scene][0]}"></label>
    <button class="primary">${brief ? 'Enter daily brief' : 'Publish post'}</button></form>`);
}

function commentDialog(id) {
  const post = state.posts.find(item => item.id === id);
  if (!post) return;
  modal('Comments', `<div class="comments">${post.comments.map(comment => `<p><b>@${esc(comment.handle)}</b> ${esc(comment.text)}</p>`).join('') || '<p class="muted">Be the first to comment.</p>'}</div><form data-submit="comment" data-id="${esc(id)}"><label>Add a comment<input name="text" required maxlength="360"></label><button class="primary">Post comment</button></form>`);
}

dialog.addEventListener('close', () => {
  if (draft) URL.revokeObjectURL(draft.url);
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
      case 'feed': feed = id; await refresh(); break;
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
      case 'edit':
        modal('Edit profile', `<form data-submit="profile"><label>Name<input name="name" maxlength="36" value="${esc(state.me.name)}" required></label><label>Handle<input name="handle" minlength="3" maxlength="24" value="${esc(state.me.handle)}" required></label><label>Bio<textarea name="bio" maxlength="160">${esc(state.me.bio)}</textarea></label><button class="primary">Save profile</button></form>`);
        break;
      case 'group': wardrobeGroup = id; [lookCategory] = wardrobeGroups[id]; renderStudio(); break;
      case 'category': lookCategory = id; renderStudio(); break;
      case 'outfit': {
        const nextLook = { ...look, [lookCategory]: Number(id) };
        recording = true;
        try {
          await write('look', nextLook);
          look = nextLook;
          renderStudio();
          main.querySelector('[data-action=outfit][data-id="' + id + '"]').focus();
        } finally {
          recording = false;
        }
        break;
      }
      case 'photo': {
        const image = await new Promise(resolve => document.querySelector('#stage').toBlob(resolve, 'image/png'));
        if (!image) throw new Error('Could not capture your photo.');
        composer(image);
        break;
      }
      case 'clip': {
        recording = true;
        button.textContent = 'Recording…';
        try {
          const video = await captureClip(document.querySelector('#stage'), look, shot);
          if (!video.size) throw new Error('No frames were recorded. Try again.');
          composer(video);
        } finally {
          recording = false;
          renderStudio();
        }
        break;
      }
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
  const button = form.querySelector('button');
  const errorBox = dialog.querySelector('.form-error');
  errorBox.hidden = true;
  button.disabled = true;
  try {
    if (form.dataset.submit === 'publish') {
      if (draft.brief) Object.assign(data, { brief: draft.brief, ...draft.shot });
      const result = await api('post?' + new URLSearchParams(data), { method: 'POST', headers: { 'Content-Type': draft.blob.type }, body: draft.blob });
      dialog.close();
      feed = 'all';
      await navigate(result.score === undefined ? 'home' : 'star');
      announce(result.score === undefined ? 'Post published.' : 'Editorial submitted · ' + result.score + '/100');
    } else if (form.dataset.submit === 'comment') {
      await write('comment', { post: form.dataset.id, text: data.text });
      await refresh();
      commentDialog(form.dataset.id);
    } else {
      await write(form.dataset.submit, form.dataset.submit === 'delete' ? { post: form.dataset.id } : data);
      dialog.close();
      await refresh();
    }
  } catch (error) {
    if (dialog.open && errorBox.isConnected) {
      errorBox.textContent = error.message;
      errorBox.hidden = false;
    } else {
      announce(error.message);
    }
  } finally {
    button.disabled = false;
  }
});

refresh().catch(error => { main.textContent = error.message; });
