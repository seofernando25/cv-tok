// Explore grid: live catalog, module filters, search, live poster canvases and hover previews.

import { fetchCatalog, posterTime, formatTime, state, escapeHtml } from './catalog.js';
import { makeEnv } from '../lib/timeline.js';
import { renderVideo } from '../lib/kit.js';

const pad = (id) => String(id).padStart(2, '0');
const $ = (sel) => document.querySelector(sel);
const ACCENTS = { indigo: '#4F46E5', teal: '#0D9488', coral: '#EA580C', blue: '#2563EB', violet: '#7C3AED', rose: '#E11D48', amber: '#D97706', emerald: '#059669', slate: '#64748B' };

const view = { catalog: null, filter: new URLSearchParams(location.search).get('module') || 'all', query: '', known: new Set(), modules: new Map(), posters: new Map(), hover: null, heroId: null, observers: new Map() };

function accentColor(entry) { return ACCENTS[entry.accent] || ACCENTS.indigo; }

function toastNew(entries, readyCount) {
  if (!entries.length) return;
  const last = entries[entries.length - 1];
  const host = $('#toasts');
  const el = document.createElement('div');
  el.className = 'toast toast-new';
  el.innerHTML = `<span class="toast-kicker">NEW FROM THE SWARM</span><strong>Q${pad(last.id)} · ${escapeHtml(last.title)}</strong><span class="toast-sub">${entries.length > 1 ? `+${entries.length - 1} more just landed · ` : ''}${readyCount}/50 live</span>`;
  host.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 320); }, 4200);
}

async function refresh({ initial = false } = {}) {
  let data;
  try { data = await fetchCatalog(); } catch (error) { return; }
  view.catalog = data;
  view.modules = new Map(Object.entries(data.modules || {}));
  const fresh = data.videos.filter((v) => !view.known.has(v.id));
  data.videos.forEach((v) => view.known.add(v.id));
  updateStats();
  renderStrip();
  renderChips();
  renderGrid();
  pickHero(fresh);
  if (!initial && fresh.length) toastNew(fresh, data.ready);
}

function updateStats() {
  const c = view.catalog;
  if (!c) return;
  const pill = $('#live-pill');
  pill.innerHTML = `<i class="live-dot"></i> LIVE · ${c.ready}/50 built · ${c.withAudio}/50 voiced`;
  pill.classList.toggle('all-ready', c.ready === 50);
  $('#stat-live').textContent = `${c.ready} / 50`;
  $('#stat-voiced').textContent = `${c.withAudio} / 50`;
  $('#stat-watched').textContent = `${[...state.watched].filter((id) => id <= 50).length} / 50`;
  const next = nextWatch();
  const btn = $('#continue-btn');
  if (next) {
    btn.href = `watch.html?v=${pad(next.id)}`;
    btn.textContent = `Continue · Q${pad(next.id)}`;
  }
}

function nextWatch() {
  const videos = view.catalog?.videos || [];
  return videos.find((v) => !state.watched.has(v.id)) || videos[0] || null;
}

function renderStrip() {
  const host = $('#module-strip');
  const c = view.catalog;
  if (!host || !c) return;
  host.innerHTML = `<span class="module-strip-label">THE 50 · 8 MODULES</span>` + Object.entries(c.modules || {}).map(([key, meta]) => `<a class="module-dot-link" href="#explore" data-module-link="${key}"><i style="background:${ACCENTS[meta.accent] || ACCENTS.indigo}"></i>${escapeHtml(meta.label)}</a>`).join('');
  host.querySelectorAll('[data-module-link]').forEach((link) => link.addEventListener('click', (event) => {
    event.preventDefault();
    setFilter(link.dataset.moduleLink);
    $('#explore')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
}

function filterCounts() {
  const counts = new Map();
  for (const video of view.catalog?.videos || []) counts.set(video.module, (counts.get(video.module) || 0) + 1);
  return counts;
}

function renderChips() {
  const host = $('#filter-chips');
  if (!host || !view.catalog) return;
  const counts = filterCounts();
  const total = view.catalog.videos.length;
  const chips = [{ key: 'all', label: 'All', count: total, color: '#15161C' }].concat(Object.entries(view.catalog.modules || {}).map(([key, meta]) => ({ key, label: meta.label, count: counts.get(key) || 0, color: ACCENTS[meta.accent] || ACCENTS.indigo })));
  if (!chips.some((c) => c.key === view.filter)) view.filter = 'all';
  host.innerHTML = chips.map((chip) => `<button type="button" class="filter-chip ${view.filter === chip.key ? 'active' : ''}" data-filter="${chip.key}" role="tab" aria-selected="${view.filter === chip.key}"><i class="chip-dot" style="background:${chip.color}"></i>${escapeHtml(chip.label)} <span class="count">${chip.count}</span></button>`).join('');
  host.querySelectorAll('[data-filter]').forEach((btn) => btn.addEventListener('click', () => setFilter(btn.dataset.filter)));
}

function setFilter(key) {
  view.filter = key;
  const url = new URL(location.href);
  if (key === 'all') url.searchParams.delete('module'); else url.searchParams.set('module', key);
  history.replaceState(null, '', `${url.pathname}${url.search}#explore`);
  renderChips();
  renderGrid();
}

function matches(video) {
  if (view.filter !== 'all' && video.module !== view.filter) return false;
  const q = view.query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [video.title, video.question, video.moduleLabel, video.answer, ...(video.options || []).map((o) => o.text)].join(' ').toLowerCase();
  return q.split(/\s+/).every((word) => haystack.includes(word));
}

function cardHtml(video) {
  const watched = state.watched.has(video.id);
  return `
    <a class="card" data-id="${video.id}" href="watch.html?v=${pad(video.id)}" aria-label="Play Q${pad(video.id)}: ${escapeHtml(video.title)}">
      <div class="poster-wrap">
        <canvas width="270" height="480" data-poster="${video.id}" aria-hidden="true"></canvas>
        <div class="poster-badges"><span class="poster-num">Q${pad(video.id)}</span><span class="poster-time">${formatTime(video.duration)}</span></div>
        <div class="poster-play"><span><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8A.8.8 0 0 0 8 5.2Z" fill="currentColor"/></svg></span></div>
        ${watched ? '<span class="watched-tick">✓ WATCHED</span>' : ''}
      </div>
      <div class="card-body">
        <span class="card-module"><i style="background:${accentColor(video)}"></i>${escapeHtml(video.moduleLabel || video.module)}</span>
        <h3 class="card-title">${escapeHtml(video.title)}</h3>
        <p class="card-question">${escapeHtml(video.question)}</p>
      </div>
    </a>`;
}

function skeletonHtml(id) {
  return `
    <div class="card skeleton" aria-hidden="true">
      <div class="poster-skeleton"><span class="sk-num">Q${pad(id)}</span><span class="sk-label">Agent building…</span><span class="sk-sub">appears here live</span></div>
      <div class="card-body"><span class="sk-line short"></span><span class="sk-line"></span><span class="sk-line short"></span></div>
    </div>`;
}

function renderGrid() {
  const host = $('#gallery');
  const c = view.catalog;
  if (!host || !c) return;
  if (view.hover) { cancelAnimationFrame(view.hover.raf); view.hover = null; }
  view.posters.clear();
  if (view.observer) { view.observer.disconnect(); view.observer = null; }

  const visible = c.videos.filter(matches);
  const showPending = !view.query.trim() && (view.filter === 'all' || view.filter !== 'all');
  const pendingIds = showPending ? c.pending : [];
  host.innerHTML = visible.map(cardHtml).join('') + pendingIds.map(skeletonHtml).join('');
  $('#gallery-empty').classList.toggle('hidden', visible.length > 0 || pendingIds.length > 0);
  $('#explore-sub').textContent = `Every card is a live canvas poster. Hover to preview the motion; click to open it in the feed. · ${visible.length} live${pendingIds.length ? ` · ${pendingIds.length} still being built` : ''}`;

  const canvases = [...host.querySelectorAll('canvas[data-poster]')];
  if (!('IntersectionObserver' in window)) { canvases.forEach((canvas) => loadPoster(Number(canvas.dataset.poster))); return; }
  view.observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const id = Number(entry.target.dataset.poster);
      view.observer?.unobserve(entry.target);
      loadPoster(id);
    });
  }, { rootMargin: '240px 0px' });
  canvases.forEach((canvas) => view.observer.observe(canvas));
  host.querySelectorAll('.card[data-id]').forEach((card) => {
    const id = Number(card.dataset.id);
    card.addEventListener('mouseenter', () => startHover(id));
    card.addEventListener('mouseleave', () => stopHover(id));
    card.addEventListener('focus', () => startHover(id));
    card.addEventListener('blur', () => stopHover(id));
  });
}

async function moduleFor(id) {
  if (view.posters.has(id)) return view.posters.get(id);
  const video = view.catalog?.videos.find((v) => v.id === id);
  if (!video) return null;
  try {
    const mod = await import(`../videos/q${pad(id)}.js?v=${video.rev}`);
    view.posters.set(id, mod.default);
    return mod.default;
  } catch (error) {
    return null;
  }
}

function drawInto(canvas, def, video, time) {
  const ctx = canvas.getContext('2d');
  const scale = canvas.width / 1080;
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  try {
    const env = makeEnv(video, def, Math.min(time, video.duration));
    renderVideo(ctx, def, env.t, env);
  } catch (error) {
    ctx.fillStyle = '#FAF7F2'; ctx.fillRect(0, 0, 1080, 1920);
    ctx.fillStyle = '#777886'; ctx.font = '600 52px sans-serif'; ctx.fillText('Preview unavailable', 110, 900);
  } finally {
    ctx.restore();
  }
}

async function loadPoster(id) {
  const canvas = document.querySelector(`canvas[data-poster="${id}"]`);
  const video = view.catalog?.videos.find((v) => v.id === id);
  if (!canvas || !video) return;
  const def = await moduleFor(id);
  if (!def) return;
  drawInto(canvas, def, video, posterTime(video));
  canvas.dataset.ready = '1';
}

function startHover(id) {
  if (view.hover?.id === id) return;
  stopHover(view.hover?.id);
  const canvas = document.querySelector(`canvas[data-poster="${id}"]`);
  const video = view.catalog?.videos.find((v) => v.id === id);
  if (!canvas || !video) return;
  const hover = { id, raf: 0, start: 0 };
  view.hover = hover;
  const step = async (ts) => {
    if (view.hover !== hover) return;
    if (!hover.start) hover.start = ts;
    const def = await moduleFor(id);
    if (view.hover !== hover) return;
    if (def) {
      const base = posterTime(video);
      const span = Math.min(2.2, Math.max(0.8, video.duration - base - 0.15));
      const phase = ((ts - hover.start) / 1000) % (span + 0.5);
      drawInto(canvas, def, video, base + Math.min(span, phase));
    }
    hover.raf = requestAnimationFrame(step);
  };
  hover.raf = requestAnimationFrame(step);
}

function stopHover(id) {
  if (!view.hover) return;
  if (id !== undefined && view.hover.id !== id) return;
  const canvas = document.querySelector(`canvas[data-poster="${view.hover.id}"]`);
  const video = view.catalog?.videos.find((v) => v.id === view.hover.id);
  if (canvas && canvas.dataset.ready === '1' && video) moduleFor(view.hover.id).then((def) => { if (def) drawInto(canvas, def, video, posterTime(video)); });
  cancelAnimationFrame(view.hover.raf);
  view.hover = null;
}

async function pickHero(fresh = []) {
  const videos = view.catalog?.videos || [];
  if (!videos.length) return;
  let choice;
  if (fresh.length && !view.heroId) choice = fresh[fresh.length - 1];
  else if (!view.heroId) choice = nextWatch();
  else {
    const watchedStateChanged = view.heroId && state.watched.has(view.heroId.id);
    choice = watchedStateChanged || fresh.length ? (nextWatch() || view.heroId) : null;
  }
  if (!choice) return;
  if (view.heroId && choice.id === view.heroId.id && !fresh.length) return;
  view.heroId = choice;
  const canvas = $('#hero-canvas');
  const def = await moduleFor(choice.id);
  if (def) drawInto(canvas, def, choice, posterTime(choice));
  const link = $('#hero-poster');
  link.href = `watch.html?v=${pad(choice.id)}`;
  link.setAttribute('aria-label', `Open Q${pad(choice.id)}: ${choice.title}`);
  const wrap = document.querySelector('.hero-art');
  wrap?.classList.remove('pop'); void wrap?.offsetWidth; wrap?.classList.add('pop');
}

function subscribe() {
  if (!('EventSource' in window)) return;
  const es = new EventSource('/api/events');
  es.addEventListener('catalog', () => refresh());
  setInterval(() => { if (!es || es.readyState !== 1) refresh(); }, 3500);
}

function bind() {
  $('#search').addEventListener('input', (event) => { view.query = event.target.value; renderGrid(); });
  window.addEventListener('storage', updateStats);
  // Any click into the feed is a user gesture: let the player start with sound immediately.
  document.addEventListener('click', (event) => {
    const link = event.target.closest?.('a[href*="watch.html"]');
    if (link) sessionStorage.setItem('gt.autoplay', '1');
  });
}

async function boot() {
  bind();
  $('#gallery').innerHTML = Array.from({ length: 10 }, (_, i) => skeletonHtml(i + 1)).join('');
  refresh({ initial: true });
  subscribe();
  document.fonts?.ready.then(() => {
    // Fonts settled after the first paint: refresh poster canvases so type is crisp.
    const hero = view.heroId;
    view.heroId = null;
    const saved = hero;
    if (saved && view.catalog) {
      const video = view.catalog.videos.find((v) => v.id === saved.id);
      if (video) moduleFor(video.id).then((def) => { if (def) drawInto($('#hero-canvas'), def, video, posterTime(video)); });
    }
    document.querySelectorAll('canvas[data-poster][data-ready="1"]').forEach((canvas) => { const id = Number(canvas.dataset.poster); const v = view.catalog?.videos.find((x) => x.id === id); if (v) moduleFor(id).then((def) => { if (def) drawInto(canvas, def, v, posterTime(v)); }); });
  }).catch(() => {});
}

boot();
