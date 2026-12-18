// For You feed: one live canvas video at a time with TikTok-style chrome, sound, comments and hot reload.

import { icon } from './icons.js';
import { fetchCatalog, formatCount, formatTime, moduleHashtags, state, escapeHtml } from './catalog.js';
import { makeEnv, beatIndexAt } from '../lib/timeline.js';
import { renderVideo } from '../lib/kit.js';

const pad = (id) => String(id).padStart(2, '0');
const $ = (sel) => document.querySelector(sel);
const canvas = $('#canvas');
const ctx = canvas.getContext('2d');
const RATES = [1, 1.25, 1.5, 0.75];

const app = {
  catalog: null, ready: [], byId: new Map(), known: null, modules: new Map(),
  current: null, def: null, env: null, t: 0, playing: false, muted: false, rate: 1, auto: true,
  audio: null, token: 0, dirty: true, lastTs: 0, lastDraw: 0, autoTimer: null, localComments: new Map(),
  commentsOpen: false, peek: false, es: null,
};

try { app.localComments = new Map(Object.entries(JSON.parse(localStorage.getItem('gt.myComments') || '{}'))); } catch (error) { /* ignore */ }

// ── toasts ──────────────────────────────────────────────────────────────────
function toast(html, { kind = 'info', ms = 3800 } = {}) {
  const host = $('#toasts');
  if (!host) return;
  const el = document.createElement('div');
  el.className = `toast toast-${kind}`;
  el.innerHTML = html;
  host.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 320); }, ms);
}

// ── catalog + SSE hot reload ────────────────────────────────────────────────
async function refreshCatalog({ initial = false } = {}) {
  let data;
  try { data = await fetchCatalog(); } catch (error) { return; }
  app.catalog = data;
  app.ready = data.videos.map((v) => v.id).sort((a, b) => a - b);
  app.byId = new Map(data.videos.map((v) => [v.id, v]));
  if (!app.known) app.known = new Set();
  const fresh = app.ready.filter((id) => !app.known.has(id));
  for (const id of app.ready) app.known.add(id);
  updateLivePill();

  if (initial) {
    const requested = Number(new URLSearchParams(location.search).get('v'));
    const startId = app.byId.has(requested) ? requested : app.ready[0];
    if (startId) await loadVideo(startId, { autoplay: sessionStorage.getItem('gt.autoplay') === '1' });
    sessionStorage.removeItem('gt.autoplay');
    return;
  }
  if (fresh.length) {
    const last = app.byId.get(fresh[fresh.length - 1]);
    toast(`<span class="toast-kicker">NEW VIDEO${fresh.length > 1 ? 'S' : ''} JUST LANDED</span><strong>Q${pad(last.id)} · ${escapeHtml(last.title)}</strong><span class="toast-sub">+${fresh.length} from the swarm · ${app.ready.length}/50 live</span>`, { kind: 'new', ms: 4600 });
  }
  if (app.current && !app.byId.has(app.current.id)) {
    // Current video was removed; move on.
    await go(1, { autoplay: app.playing });
    return;
  }
  if (app.current) {
    const freshEntry = app.byId.get(app.current.id);
    if (freshEntry.rev !== app.current.rev) await reloadCurrent(freshEntry);
  }
  renderDesk();
}

async function reloadCurrent(freshEntry) {
  const wasPlaying = app.playing;
  const position = app.t;
  app.current = freshEntry;
  const token = ++app.token;
  try {
    const mod = await import(`../videos/q${pad(freshEntry.id)}.js?v=${freshEntry.rev}`);
    if (token !== app.token) return;
    app.def = mod.default;
  } catch (error) {
    toast(`<strong>Hot reload failed for Q${pad(freshEntry.id)}</strong><span class="toast-sub">${escapeHtml(error.message)}</span>`, { kind: 'error' });
    return;
  }
  setupAudio(freshEntry);
  app.t = Math.min(position, freshEntry.duration - 0.02);
  app.dirty = true;
  renderMeta();
  renderDesk();
  if (wasPlaying) play();
}

function updateLivePill() {
  const pill = $('#live-pill');
  if (!pill || !app.catalog) return;
  const { ready, total, withAudio } = app.catalog;
  pill.innerHTML = `<i class="live-dot"></i> LIVE · ${ready}/${total} built · ${withAudio} voiced`;
  pill.classList.toggle('all-ready', ready === total);
}

// ── loading a video ─────────────────────────────────────────────────────────
async function loadVideo(id, { autoplay = false } = {}) {
  const entry = app.byId.get(id);
  if (!entry) return;
  clearTimeout(app.autoTimer);
  stopAudio();
  app.playing = false;
  const token = ++app.token;
  app.current = entry;
  app.t = 0;
  app.peek = false;
  app.dirty = true;
  closeComments();
  showEmpty(false);
  $('#play-gate')?.classList.remove('hidden');
  updateUrl(id);
  renderMeta();
  renderRail();
  renderDesk();
  updateScrub();
  try {
    const mod = await import(`../videos/q${pad(id)}.js?v=${entry.rev}`);
    if (token !== app.token) return;
    app.def = mod.default;
  } catch (error) {
    app.def = null;
    showEmpty(true, `Scene for Q${pad(id)} failed to load: ${error.message}`);
    return;
  }
  setupAudio(entry);
  drawFrame();
  if (autoplay) play();
}

function showEmpty(show, message = '') {
  const box = $('#empty-state');
  if (!box) return;
  box.classList.toggle('hidden', !show);
  if (message) box.querySelector('p').textContent = message;
}

function setupAudio(entry) {
  stopAudio();
  if (!entry.audio) return;
  const audio = new Audio(`${entry.audio}?v=${entry.rev}`);
  audio.preload = 'auto';
  audio.muted = app.muted;
  audio.playbackRate = app.rate;
  app.audio = audio;
}

function stopAudio() {
  if (app.audio) {
    app.audio.pause();
    app.audio.removeAttribute('src');
    app.audio.load?.();
    app.audio = null;
  }
}

// ── playback ────────────────────────────────────────────────────────────────
function play() {
  if (!app.current) return;
  if (app.t >= app.current.duration - 0.04) app.t = 0;
  app.playing = true;
  app.lastTs = 0;
  $('#play-gate')?.classList.add('hidden');
  if (app.audio) {
    try { app.audio.currentTime = Math.min(app.t, app.audio.duration || app.t); } catch (error) { /* not seekable yet */ }
    app.audio.muted = app.muted;
    app.audio.playbackRate = app.rate;
    app.audio.play().catch(() => {
      app.playing = false;
      $('#play-gate')?.classList.remove('hidden');
      if (!app.muted) toast('<strong>Tap play to start with sound</strong><span class="toast-sub">Your browser wants a gesture before audio.</span>', { kind: 'info' });
    });
  }
  updatePlayButton();
}

function pause() {
  app.playing = false;
  app.audio?.pause();
  $('#play-gate')?.classList.remove('hidden');
  updatePlayButton();
}

function togglePlay() { if (app.playing) pause(); else play(); }

function seek(to) {
  if (!app.current) return;
  app.t = Math.max(0, Math.min(app.current.duration - 0.02, to));
  if (app.audio) { try { app.audio.currentTime = app.t; } catch (error) { /* ignore */ } }
  app.dirty = true;
  drawFrame();
  updateScrub();
}

function onEnded() {
  app.playing = false;
  app.t = app.current.duration;
  app.audio?.pause();
  state.saveWatched(app.current.id);
  updatePlayButton();
  renderDesk();
  if (app.auto) {
    const gate = $('#play-gate');
    gate.classList.remove('hidden');
    gate.querySelector('.gate-sub').textContent = 'Up next…';
    app.autoTimer = setTimeout(() => go(1, { autoplay: true }), 850);
  } else {
    $('#play-gate').classList.remove('hidden');
    $('#play-gate .gate-sub').textContent = 'Tap to replay';
  }
}

async function go(delta, { autoplay = null } = {}) {
  const ids = app.ready;
  if (!ids.length) return;
  const currentId = app.current?.id;
  const index = Math.max(0, ids.indexOf(currentId));
  const nextId = ids[(index + delta + ids.length) % ids.length];
  if (nextId === currentId && ids.length > 1) return;
  const stage = $('#stage');
  stage.classList.remove('slide-next', 'slide-prev');
  void stage.offsetWidth;
  stage.classList.add(delta >= 0 ? 'slide-next' : 'slide-prev');
  await loadVideo(nextId, { autoplay: autoplay ?? app.playing });
}

function updateUrl(id) {
  const url = new URL(location.href);
  url.searchParams.set('v', pad(id));
  history.replaceState(null, '', url);
}

// ── render loop ─────────────────────────────────────────────────────────────
function drawFrame() {
  if (!app.current || !app.def) return;
  // While parked on frame 0 before first play, show a settled hook frame behind the play gate.
  const visualTime = app.t === 0 && !app.playing ? Math.min(1.15, app.current.duration * 0.25) : Math.min(app.t, app.current.duration);
  const env = makeEnv(app.current, app.def, visualTime);
  env.embedded = true; // site overlays the TikTok chrome; canvas hides its header/progress and lifts captions
  app.env = env;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  try {
    renderVideo(ctx, app.def, env.t, env);
  } catch (error) {
    drawError(error);
  }
  syncSubtitle(env);
  updateScrub();
  updateBeatHighlight();
}

/** The spoken beat is the TikTok-style subtitle under the handle; update it only on beat changes. */
function syncSubtitle(env) {
  const desc = $('#tk-desc');
  if (!desc || !env?.current) return;
  const stamp = `${app.current.id}:${env.beatIndex}`;
  if (app.subtitleStamp === stamp) return;
  app.subtitleStamp = stamp;
  const caption = env.current.caption || env.current.narration || '';
  desc.innerHTML = `<strong>${escapeHtml(caption)}</strong>`;
}

function drawError(error) {
  ctx.save();
  ctx.fillStyle = '#FAF7F2';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#B91C1C';
  ctx.font = '700 42px system-ui, sans-serif';
  ctx.fillText('This scene hit a runtime error.', 70, 180);
  ctx.fillStyle = '#3A3C47';
  ctx.font = '500 30px ui-monospace, monospace';
  ctx.fillText(String(error.message).slice(0, 70), 70, 250);
  ctx.restore();
}

function loop(ts) {
  requestAnimationFrame(loop);
  if (!app.current || !app.def) return;
  if (app.playing) {
    if (!app.lastTs) app.lastTs = ts;
    const dt = Math.min(0.12, (ts - app.lastTs) / 1000);
    app.lastTs = ts;
    const audio = app.audio;
    if (audio && !audio.paused && !audio.ended && audio.readyState >= 2 && Number.isFinite(audio.currentTime)) {
      app.t = audio.currentTime;
    } else {
      app.t += dt * app.rate;
    }
    if (app.t >= app.current.duration) { app.t = app.current.duration; onEnded(); }
    if (ts - app.lastDraw >= 30) { app.lastDraw = ts; drawFrame(); }
  } else if (app.dirty) {
    app.lastDraw = ts;
    app.dirty = false;
    drawFrame();
  }
}

// ── TikTok-style overlays ───────────────────────────────────────────────────
function socialOf(entry) {
  const social = entry.content?.social || {};
  const comments = Array.isArray(social.comments) ? social.comments : [];
  const replyCount = comments.reduce((sum, c) => sum + (Array.isArray(c.replies) ? c.replies.length : 0), 0);
  return {
    handle: social.handle || 'cv.gauntlet',
    caption: social.caption || entry.title,
    hashtags: moduleHashtags(entry),
    likes: Number(social.likes) || 0,
    saves: Number(social.saves) || 0,
    shares: Number(social.shares) || 0,
    commentCount: social.commentCount ?? (comments.length + replyCount),
    comments,
    sound: social.sound || 'original sound · Charon · Gemini 3.8 Flash Lite TTS',
  };
}

function renderMeta() {
  const entry = app.current;
  if (!entry) return;
  const social = socialOf(entry);
  app.subtitleStamp = null;
  $('#tk-user').innerHTML = `@${escapeHtml(social.handle)} <span class="tk-sep">·</span> <span class="tk-qnum">Q${pad(entry.id)} / 50</span>`;
  // The subtitle line itself is filled by syncSubtitle(env) from the active beat.
  $('#tk-tags').textContent = social.hashtags;
  $('#tk-sound').innerHTML = `<span class="tk-disc">${icon('music', 11)}</span><span class="tk-marquee"><span>${escapeHtml(social.sound)}&nbsp;&nbsp;·&nbsp;&nbsp;${escapeHtml(social.sound)}</span></span>`;
  $('#rail-avatar').style.background = accentGradient(entry);
  $('#rail-avatar').textContent = 'CV';
  $('#comments-title').textContent = `${formatCount(social.commentCount)} comments`;
  updateFollowBadge();
}

function accentGradient(entry) {
  const map = { indigo: '#4F46E5, #8B5CF6', teal: '#0D9488, #22D3EE', coral: '#EA580C, #FBBF24', blue: '#2563EB, #38BDF8', violet: '#7C3AED, #E879F9', rose: '#E11D48, #FB7185', amber: '#D97706, #FDE047', emerald: '#059669, #6EE7B7' };
  return `linear-gradient(140deg, ${map[entry.accent] || map.indigo})`;
}

function renderRail() {
  const entry = app.current;
  if (!entry) return;
  const social = socialOf(entry);
  const liked = state.liked.has(entry.id);
  const saved = state.saved.has(entry.id);
  $('#like-icon').innerHTML = icon(liked ? 'heart' : 'heartOutline', 27);
  $('#like-btn').classList.toggle('active-like', liked);
  $('#like-count').textContent = formatCount(social.likes + (liked ? 1 : 0));
  $('#comment-count').textContent = formatCount(social.commentCount + (app.localComments.get(entry.id)?.length || 0));
  $('#save-icon').innerHTML = icon(saved ? 'bookmarkFill' : 'bookmark', 25);
  $('#save-btn').classList.toggle('active-save', saved);
  $('#save-count').textContent = formatCount(social.saves + (saved ? 1 : 0));
  $('#share-count').textContent = formatCount(social.shares);
}

function updateFollowBadge() {
  const badge = $('#follow-badge');
  if (!badge) return;
  badge.innerHTML = icon(state.following ? 'check' : 'plus', 13);
  badge.classList.toggle('following', state.following);
  badge.title = state.following ? 'Following' : 'Follow';
}

function updatePlayButton() {
  const btn = $('#play-btn');
  if (btn) btn.innerHTML = icon(app.playing ? 'pause' : 'play', 20);
  $('#mute-btn')?.classList.toggle('is-off', app.muted);
  $('#mute-btn').innerHTML = icon(app.muted ? 'mute' : 'volume', 20);
  $('#speed-btn').textContent = `${app.rate === 1 ? '1' : app.rate}×`;
  $('#auto-btn')?.classList.toggle('is-on', app.auto);
  const gate = $('#play-gate');
  if (gate && app.playing) gate.classList.add('hidden');
  if (gate && !app.playing && $('#play-gate .gate-sub')) {
    if (!app.auto || app.playing) $('#play-gate .gate-sub').textContent = app.current?.estimated ? 'silent preview · tap to play' : 'tap to play with sound';
  }
}

function updateScrub() {
  const entry = app.current;
  if (!entry) return;
  const scrub = $('#scrub');
  if (scrub && document.activeElement !== scrub) scrub.value = String(Math.round((app.t / entry.duration) * 1000));
  $('#time').textContent = `${formatTime(app.t)} / ${formatTime(entry.duration)}`;
  const fill = (app.t / entry.duration) * 100;
  scrub?.style.setProperty('--fill', `${fill}%`);
  const rail = $('#tk-progress-fill');
  if (rail) rail.style.width = `${fill}%`;
}

function updateBeatHighlight() {
  const idx = app.current ? beatIndexAt(app.current.beats, app.t) : 0;
  document.querySelectorAll('.beat-row').forEach((row) => row.classList.toggle('active', Number(row.dataset.index) === idx));
}

// ── desk notes panel ────────────────────────────────────────────────────────
function renderDesk() {
  const host = $('#desk-body');
  if (!host || !app.catalog) return;
  const entry = app.current;
  const pending = app.catalog.pending || [];
  const liveLine = `<div class="desk-live"><i class="live-dot"></i><strong>${app.catalog.ready}/50</strong> live · <strong>${app.catalog.withAudio}/50</strong> voiced${pending.length ? ` · <span>${pending.length} still in the swarm</span>` : ' · complete 🎉'}</div>`;
  if (!entry) {
    host.innerHTML = `${liveLine}<div class="desk-empty"><h2>The swarm is spinning up.</h2><p>Your first video appears here automatically the moment an agent saves it.</p></div>`;
    return;
  }
  const answerOption = entry.options.find((o) => o.correct);
  const beats = entry.beats.map((beat, index) => `
    <button class="beat-row" data-index="${index}" data-seek="${beat.start}" type="button">
      <span class="beat-num">${String(index + 1).padStart(2, '0')}</span>
      <span class="beat-main"><span class="beat-label">${escapeHtml(beat.label)}</span><span class="beat-text">${escapeHtml(beat.caption || beat.narration)}</span></span>
      <span class="beat-time">${formatTime(beat.start)}</span>
    </button>`).join('');
  host.innerHTML = `
    ${liveLine}
    <div class="desk-head">
      <span class="module-chip accent-${entry.accent}">${escapeHtml(entry.moduleLabel)}</span>
      <span class="desk-num">Q${pad(entry.id)}</span>
    </div>
    <h2 class="desk-title">${escapeHtml(entry.title)}</h2>
    <div class="desk-question"><span class="mini-kicker">QUESTION</span><p>${escapeHtml(entry.question)}</p></div>
    <button class="peek-btn" id="peek-btn" type="button">${app.peek ? 'Hide answer key' : 'Reveal answer key'}</button>
    <div class="answer-zone ${app.peek ? '' : 'peeked'}">
      <div class="desk-answer"><span class="mini-kicker">CORRECT · ${escapeHtml(entry.answer)}</span><p>${escapeHtml(answerOption?.text || '')}</p></div>
      <div class="desk-section"><span class="mini-kicker">WHY IT'S RIGHT</span><p>${escapeHtml(answerOption?.why || '')}</p></div>
      <div class="desk-section"><span class="mini-kicker">HINT</span><p>${escapeHtml(entry.hint || '')}</p></div>
      <details class="wrong-drop"><summary>Why the other options fail</summary>${entry.options.filter((o) => !o.correct).map((o) => `<p><strong>${escapeHtml(o.letter)} · ${escapeHtml(o.text)}</strong><span>${escapeHtml(o.why)}</span></p>`).join('')}</details>
    </div>
    <div class="desk-section transcript-head"><span class="mini-kicker">TRANSCRIPT · TAP TO JUMP</span></div>
    <div class="transcript">${beats}</div>
    <div class="desk-foot">
      <span>Agent-built scene · edits hot-reload</span>
      <a href="index.html">Explore all 50 →</a>
    </div>`;
  const peek = $('#peek-btn');
  if (peek) peek.addEventListener('click', () => { app.peek = !app.peek; renderDesk(); });
  host.querySelectorAll('.beat-row').forEach((row) => row.addEventListener('click', () => {
    seek(Number(row.dataset.seek));
    if (!app.playing) { /* stay paused on the chosen beat */ }
  }));
  updateBeatHighlight();
}

// ── comments drawer ─────────────────────────────────────────────────────────
function myComments(id) { return app.localComments.get(Number(id)) || []; }
function saveMyComments(id) {
  const obj = Object.fromEntries(app.localComments.entries());
  try { localStorage.setItem('gt.myComments', JSON.stringify(obj)); } catch (error) { /* ignore */ }
  renderRail();
}

function openComments() {
  if (!app.current) return;
  app.commentsOpen = true;
  renderComments();
  $('#comments-sheet').classList.add('open');
  $('#comments-backdrop').classList.add('open');
  setTimeout(() => $('#comment-input')?.focus(), 200);
}
function closeComments() {
  app.commentsOpen = false;
  $('#comments-sheet')?.classList.remove('open');
  $('#comments-backdrop')?.classList.remove('open');
}

function avatarFor(name) {
  const palette = ['#4F46E5', '#0D9488', '#EA580C', '#D97706', '#E11D48', '#7C3AED', '#059669', '#2563EB'];
  let hash = 0;
  for (const ch of String(name)) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return palette[hash % palette.length];
}

function commentHtml(comment, mine = false) {
  const user = comment.user || 'viewer';
  const likes = comment.likes ?? 0;
  const replies = (comment.replies || []).map((reply) => commentHtml(reply, true)).join('');
  return `
    <div class="comment ${mine ? 'comment-reply' : ''}">
      <span class="comment-avatar" style="background:${avatarFor(user)}">${escapeHtml(user.slice(0, 1).toUpperCase())}</span>
      <div class="comment-body">
        <div class="comment-meta"><strong>@${escapeHtml(user)}</strong><span>${escapeHtml(comment.time || comment.ago || 'now')}</span></div>
        <p>${escapeHtml(comment.text || comment.body || '')}</p>
        <div class="comment-actions"><button type="button" class="reply-btn" data-user="${escapeHtml(user)}">Reply</button><span class="comment-likes">${icon('heartOutline', 13)} ${formatCount(likes)}</span></div>
        ${replies ? `<div class="comment-replies">${replies}</div>` : ''}
      </div>
    </div>`;
}

function renderComments() {
  const entry = app.current;
  if (!entry) return;
  const social = socialOf(entry);
  const mine = myComments(entry.id).map((c) => commentHtml(c, true)).join('');
  const seeded = social.comments.map((c) => commentHtml(c)).join('');
  const total = social.commentCount + myComments(entry.id).length;
  $('#comments-title').textContent = `${formatCount(total)} comments`;
  $('#comments-list').innerHTML = `${seeded}${mine}` || '<p class="comments-empty">No comments yet — be the first.</p>';
  $('#comments-list').querySelectorAll('.reply-btn').forEach((btn) => btn.addEventListener('click', () => {
    const input = $('#comment-input');
    input.value = `@${btn.dataset.user} `;
    input.focus();
  }));
}

function submitComment(event) {
  event.preventDefault();
  const input = $('#comment-input');
  const text = input.value.trim();
  if (!text || !app.current) return;
  const list = myComments(app.current.id);
  list.push({ user: 'you', text, time: 'now', likes: 0, replies: [] });
  app.localComments.set(Number(app.current.id), list);
  input.value = '';
  saveMyComments(app.current.id);
  renderComments();
  $('#comments-list').lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ── rail actions ────────────────────────────────────────────────────────────
function likeCurrent() {
  if (!app.current) return;
  if (!state.liked.has(app.current.id)) state.toggle('liked', app.current.id);
  renderRail();
  $('#like-btn')?.classList.add('pop');
  setTimeout(() => $('#like-btn')?.classList.remove('pop'), 280);
}

function burstHeart(x, y) {
  const host = $('#burst-layer');
  if (!host) return;
  const el = document.createElement('span');
  el.className = 'burst-heart';
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  el.innerHTML = icon('heart', 86);
  host.appendChild(el);
  setTimeout(() => el.remove(), 900);
}

function shareCurrent() {
  if (!app.current) return;
  const url = new URL(location.href);
  url.searchParams.set('v', pad(app.current.id));
  const share = async () => {
    try { await navigator.clipboard.writeText(url.toString()); toast('<strong>Link copied</strong><span class="toast-sub">Share this explainer with your study group.</span>', { kind: 'ok', ms: 2400 }); }
    catch (error) { toast(`<strong>Share link</strong><span class="toast-sub">${escapeHtml(url.toString())}</span>`, { kind: 'info', ms: 5000 }); }
  };
  if (navigator.share) navigator.share({ title: `Gauntlet Tok · Q${pad(app.current.id)}`, text: app.current.title, url: url.toString() }).catch(() => {});
  else share();
}

// ── events ──────────────────────────────────────────────────────────────────
function bindEvents() {
  $('#play-gate').addEventListener('click', (event) => { event.stopPropagation(); play(); });
  $('#play-btn').addEventListener('click', togglePlay);
  $('#prev-btn').addEventListener('click', () => go(-1));
  $('#next-btn').addEventListener('click', () => go(1));
  $('#scrub').addEventListener('input', (event) => seek((Number(event.target.value) / 1000) * app.current.duration));
  $('#speed-btn').addEventListener('click', () => { app.rate = RATES[(RATES.indexOf(app.rate) + 1) % RATES.length]; if (app.audio) app.audio.playbackRate = app.rate; updatePlayButton(); });
  $('#mute-btn').addEventListener('click', () => { app.muted = !app.muted; if (app.audio) app.audio.muted = app.muted; updatePlayButton(); });
  $('#auto-btn').addEventListener('click', () => { app.auto = !app.auto; updatePlayButton(); });

  $('#like-btn').addEventListener('click', (event) => { event.stopPropagation(); likeCurrent(); });
  $('#comment-btn').addEventListener('click', (event) => { event.stopPropagation(); openComments(); });
  $('#save-btn').addEventListener('click', (event) => {
    event.stopPropagation();
    if (!app.current) return;
    const active = state.toggle('saved', app.current.id);
    renderRail();
    toast(active ? '<strong>Saved to your study list</strong><span class="toast-sub">Find it again on this device.</span>' : '<strong>Removed from saved</strong>', { kind: 'ok', ms: 1800 });
  });
  $('#share-btn').addEventListener('click', (event) => { event.stopPropagation(); shareCurrent(); });
  $('#follow-badge').addEventListener('click', (event) => {
    event.stopPropagation();
    state.setFollowing(!state.following);
    updateFollowBadge();
    toast(state.following ? '<strong>Following @cv.gauntlet</strong><span class="toast-sub">50 theory shorts, one feed.</span>' : '<strong>Unfollowed</strong>', { kind: 'ok', ms: 1800 });
  });

  $('#comments-close').addEventListener('click', closeComments);
  $('#comments-backdrop').addEventListener('click', closeComments);
  $('#comment-form').addEventListener('submit', submitComment);

  $('#shuffle-btn').addEventListener('click', () => {
    const others = app.ready.filter((id) => id !== app.current?.id);
    if (!others.length) return;
    loadVideo(others[Math.floor(Math.random() * others.length)], { autoplay: app.playing || app.auto });
    toast('<strong>Shuffled the feed</strong><span class="toast-sub">A random question from the 50.</span>', { kind: 'ok', ms: 1800 });
  });

  // In-stage TikTok tabs + bottom navigation (cosmetic where noted, but every control responds).
  $('#nav-home')?.addEventListener('click', () => { if (app.current && !app.playing) play(); });
  $('#nav-friends')?.addEventListener('click', () => toast('<strong>Friends is quiet for now</strong><span class="toast-sub">Send this one to a study buddy with the share arrow.</span>', { kind: 'info', ms: 2600 }));
  $('#nav-inbox')?.addEventListener('click', () => toast(`<strong>Inbox · ${app.catalog?.ready || 0} new videos from the swarm</strong><span class="toast-sub">${app.catalog?.withAudio || 0} voiced with Charon so far. Keep watching — the rest land live.</span>`, { kind: 'new', ms: 3200 }));
  $('#nav-profile')?.addEventListener('click', () => {
    const count = state.watched.size;
    toast(`<strong>@cv.gauntlet · study profile</strong><span class="toast-sub">${count}/50 watched · ${state.liked.size} liked · ${state.saved.size} saved on this device.</span>`, { kind: 'info', ms: 2800 });
  });
  document.querySelectorAll('[data-tk-tab]').forEach((tab) => tab.addEventListener('click', (event) => {
    const name = tab.dataset.tkTab;
    if (name === 'For You') return;
    event.preventDefault();
    if (name === 'STEM') {
      const module = app.current?.module || 'cnn';
      location.href = `index.html?module=${encodeURIComponent(module)}#explore`;
    } else if (name === 'Community') {
      toast('<strong>Community · 2.4K learners revising right now</strong><span class="toast-sub">Every like, save and comment count on this feed is playful set-dressing.</span>', { kind: 'info', ms: 2800 });
    } else if (name === 'Following') {
      toast(`<strong>Following @cv.gauntlet${state.following ? '' : ' — tap the + on the avatar'}</strong><span class="toast-sub">50 quick theory explainers, one per question.</span>`, { kind: 'info', ms: 2600 });
    }
  }));

  // Tap to play, double-tap to like, swipe to move through the feed.
  const stage = $('#stage');
  let ptr = null;
  stage.addEventListener('pointerdown', (event) => {
    if (event.target.closest('button, a, input, .rail, .comments-sheet')) return;
    ptr = { x: event.clientX, y: event.clientY, time: performance.now(), moved: false };
  });
  stage.addEventListener('pointerup', (event) => {
    if (!ptr) return;
    const dx = event.clientX - ptr.x, dy = event.clientY - ptr.y;
    const dt = performance.now() - ptr.time;
    ptr = null;
    if (Math.abs(dy) > 56 && Math.abs(dy) > Math.abs(dx) * 1.3) { go(dy < 0 ? 1 : -1); return; }
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.3) return;
    if (Math.abs(dy) < 12 && Math.abs(dx) < 12 && dt < 450) {
      const rect = stage.getBoundingClientRect();
      const now = performance.now();
      if (now - (stage._lastTap || 0) < 300) {
        stage._lastTap = 0;
        burstHeart(event.clientX - rect.left, event.clientY - rect.top);
        if (!state.liked.has(app.current?.id)) likeCurrent(); else $('#like-btn')?.classList.add('pop');
        clearTimeout(stage._tapTimer);
      } else {
        stage._lastTap = now;
        stage._tapTimer = setTimeout(() => { if (app.current) togglePlay(); }, 280);
      }
    }
  });
  stage.addEventListener('pointercancel', () => { ptr = null; });

  let wheelLock = 0;
  stage.addEventListener('wheel', (event) => {
    if (Math.abs(event.deltaY) < 24) return;
    event.preventDefault();
    const now = Date.now();
    if (now - wheelLock < 650) return;
    wheelLock = now;
    go(event.deltaY > 0 ? 1 : -1);
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    if (event.code === 'Space') { event.preventDefault(); togglePlay(); }
    else if (event.key === 'ArrowDown' || event.key === 'ArrowRight') { event.preventDefault(); go(1); }
    else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') { event.preventDefault(); go(-1); }
    else if (event.key === 'm' || event.key === 'M') $('#mute-btn').click();
    else if (event.key === 'l' || event.key === 'L') likeCurrent();
    else if (event.key === 'b' || event.key === 'B') $('#save-btn').click();
    else if (event.key === 'Escape') { closeComments(); }
  });
}

function subscribe() {
  if (!('EventSource' in window)) return;
  const es = new EventSource('/api/events');
  app.es = es;
  es.addEventListener('catalog', (event) => {
    let data;
    try { data = JSON.parse(event.data); } catch (error) { return; }
    refreshCatalog();
    if (data.added?.length) {
      // Toast is emitted inside refreshCatalog via known-ready diff.
    }
  });
  es.onerror = () => { /* EventSource auto-reconnects; polling fallback below keeps things fresh. */ };
  setInterval(() => { if (!app.es || app.es.readyState !== 1) refreshCatalog(); }, 3500);
}

async function boot() {
  bindEvents();
  updatePlayButton();
  requestAnimationFrame(loop);
  refreshCatalog({ initial: true });
  subscribe();
  document.fonts?.ready.then(() => {
    app.dirty = true;
    if (app.current && !app.playing) drawFrame();
  }).catch(() => {});
}

boot();
