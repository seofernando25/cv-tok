// cv·tok feed: snap-scrolling slides, one live canvas per nearby slide, audio-clocked playback,
// word-synced DOM captions, ambient light, procedural music beds, comments and browse.

import { fetchCatalog, formatCount, formatTime, escapeHtml, state } from './catalog.js';
import { icon } from './icons.js';
import { createSoundbed } from './soundbed.js';
import { makeEnv, buildEntry } from '../lib/timeline.js';
import { renderVideo, NEON, neon } from '../lib/kit.js';

const $ = (sel, root = document) => root.querySelector(sel);
const pad = (id) => String(id).padStart(2, '0');
const feed = $('#feed');
const ambient = $('#ambient');
const actx = ambient.getContext('2d');
const bed = createSoundbed();

let catalog = null;
let slides = [];
let active = -1;
let started = false;
let muted = false;
let autoAdvance = true;
const scenes = new Map();

// Single shared Audio element — one user gesture unlocks it for the entire
// session. Swapping .src between slides avoids per-element autoplay blocks.
const audioEl = new Audio();
audioEl.preload = 'auto';
let audioSlideId = -1; // which slide's audio is currently loaded

// ── slides ──────────────────────────────────────────────────────────────────

function slideHtml(entry) {
  const social = entry.content.social || {};
  const fmt = catalog.formats?.[entry.format]?.name || entry.format;
  const a = neon(entry.accent);
  // Quiz detection: check content.type, format slug, or presence of quiz object
  const isQuiz = (entry.content.type === 'quiz' || entry.format === 'interview-quiz') && entry.content.quiz;
  const quizHtml = isQuiz ? `
    <div class="quiz-overlay" aria-hidden="true">
      <div class="quiz-prompt">${escapeHtml(entry.content.quiz.question || 'Pick one')}</div>
      <div class="quiz-options">
        ${(entry.content.quiz.options || []).map((o) => `
          <button class="quiz-opt" data-letter="${escapeHtml(o.letter)}" type="button">
            <span class="quiz-letter">${escapeHtml(o.letter)}</span>
            <span class="quiz-text">${escapeHtml(o.text)}</span>
          </button>
        `).join('')}
      </div>
    </div>` : '';
  return `
  <div class="player" style="--a:${a}">
    <div class="placeholder">${escapeHtml(entry.title)}<small>${escapeHtml(fmt)}</small></div>
    <div class="shade"></div>
    <div class="captions ${entry.captions === 'off' ? 'off' : entry.captions === 'top' ? 'top' : ''}" aria-live="off"></div>
    ${quizHtml}
    <div class="meta">
      <div class="handle">@${escapeHtml(social.handle || 'cv.tok')} <span class="fmt">${escapeHtml(fmt)}</span></div>
      <div class="cap">${escapeHtml(social.caption || entry.title)}</div>
      <div class="tags">${escapeHtml(social.hashtags || '#computervision')}</div>
      <div class="sound" role="button" tabindex="0" aria-label="Sound gallery">${icon('music', 14)}<div class="marq"><span>${escapeHtml(social.sound || `original sound · ${entry.title}`)}</span></div></div>
    </div>
    <div class="pause-icon"></div>
    <span class="time"></span>
    <div class="progress" role="slider" aria-label="Seek (drag or scroll)"><i><b></b><u></u></i><span class="tip"></span></div>
  </div>
  <aside class="rail" style="--a:${a}">
    <button class="like" type="button" aria-label="Like (L)"><span class="ico">${icon('heart', 26)}</span><span class="n">${formatCount(social.likes || 0)}</span></button>
    <button class="talk" type="button" aria-label="Comments (C)"><span class="ico">${icon('comment', 26)}</span><span>${formatCount(countComments(social.comments))}</span></button>
    <button class="saved" type="button" aria-label="Save"><span class="ico">${icon('bookmark', 24)}</span><span>${formatCount(social.saves || 0)}</span></button>
    <button class="share" type="button" aria-label="Share"><span class="ico">${icon('share', 24)}</span><span>${formatCount(social.shares || 0)}</span></button>
  </aside>`;
}

function countComments(list = []) {
  return list.reduce((n, c) => n + 1 + (c.replies?.length || 0), 0) * 37;
}

function buildSlides() {
  feed.innerHTML = '';
  slides = catalog.videos.map((entry, index) => {
    const el = document.createElement('section');
    el.className = 'slide';
    el.dataset.index = index;
    el.dataset.id = entry.id;
    el.innerHTML = slideHtml(entry);
    feed.appendChild(el);
    const slide = {
      el, entry, index,
      player: $('.player', el),
      captions: $('.captions', el),
      bar: $('.progress b', el),
      time: $('.time', el),
      canvas: null, ctx: null,
      t: 0, playing: false, clock0: 0, lastBeat: -1, captionKey: '',
      quizAnswer: null, quizPaused: false,
    };
    wireSlide(slide);
    wireQuiz(slide);
    if (state.liked.has(entry.id)) $('.like', el).classList.add('on');
    if (state.saved.has(entry.id)) $('.saved', el).classList.add('on');
    return slide;
  });
}

function wireSlide(slide) {
  const { el, player, entry } = slide;
  let lastTap = 0;
  player.addEventListener('click', (event) => {
    if (event.target.closest('.progress')) return;
    if (event.target.closest('.sound')) return;
    const now = performance.now();
    if (now - lastTap < 280) {
      like(slide, true, event);
      lastTap = 0;
      return;
    }
    lastTap = now;
    setTimeout(() => {
      if (lastTap && performance.now() - lastTap >= 270) togglePlay(slide);
    }, 290);
  });
  wireScrubber(slide);
  $('.like', el).addEventListener('click', () => like(slide));
  $('.saved', el).addEventListener('click', (e) => e.currentTarget.classList.toggle('on', state.toggle('saved', entry.id)));
  $('.talk', el).addEventListener('click', () => openComments(entry));
  $('.share', el).addEventListener('click', () => shareVideo(entry));
  $('.sound', el).addEventListener('click', (e) => { e.stopPropagation(); openSoundGallery(entry); });
}

/** Quiz videos: pause at the question beat, show option buttons, resume on pick. */
function wireQuiz(slide) {
  const overlay = $('.quiz-overlay', slide.el);
  if (!overlay) return;
  overlay.addEventListener('click', (e) => {
    const btn = e.target.closest('.quiz-opt');
    if (!btn || slide.quizAnswer) return;
    e.stopPropagation();
    slide.quizAnswer = btn.dataset.letter;
    slide.quizPaused = false;
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    // Mark the chosen option visually
    overlay.querySelectorAll('.quiz-opt').forEach((b) => {
      b.classList.toggle('picked', b.dataset.letter === slide.quizAnswer);
    });
    // Resume playback from where we paused
    play(slide);
  });
}
function checkQuizPause(slide, env) {
  const entry = slide.entry;
  const isQuiz = entry.content.type === 'quiz' || entry.format === 'interview-quiz';
  if (!isQuiz) return;
  if (slide.quizAnswer || slide.quizPaused) return;
  const beat = env.current;
  // Check quizPause flag OR beat key === 'question' as fallback
  const isQuestionBeat = beat.quizPause || beat.key === 'question';
  if (!isQuestionBeat) return;
  // Pause once the question's speech is done (+ small buffer for natural feel)
  if (env.t < beat.speechEnd + 0.3) return;
  slide.quizPaused = true;
  pause(slide);
  const overlay = $('.quiz-overlay', slide.el);
  if (overlay) {
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
  }
}

/** Timeline: click or drag to seek (with a time bubble), mouse wheel / trackpad to scrub. */
function wireScrubber(slide) {
  const bar = $('.progress', slide.el);
  const tip = $('.tip', bar);
  const ghost = $('u', bar);
  const fraction = (e) => {
    const r = bar.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  };
  const show = (f) => {
    tip.textContent = formatTime(f * slide.entry.duration);
    tip.style.left = `${f * 100}%`;
    ghost.style.width = `${f * 100}%`;
  };
  bar.addEventListener('pointermove', (e) => show(fraction(e)));
  bar.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    bar.setPointerCapture(e.pointerId);
    bar.classList.add('dragging');
    const wasPlaying = slide.playing;
    if (wasPlaying) pause(slide);
    const seek = (ev) => {
      const f = fraction(ev);
      show(f);
      setTime(slide, f * slide.entry.duration);
    };
    seek(e);
    const up = () => {
      bar.classList.remove('dragging');
      bar.removeEventListener('pointermove', seek);
      bar.removeEventListener('pointerup', up);
      bar.removeEventListener('pointercancel', up);
      if (wasPlaying) play(slide);
    };
    bar.addEventListener('pointermove', seek);
    bar.addEventListener('pointerup', up);
    bar.addEventListener('pointercancel', up);
  });
  let wheelTimer = 0;
  bar.addEventListener('wheel', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const step = slide.entry.duration / 400;
    const t = Math.max(0, Math.min(slide.entry.duration, now(slide) + delta * step * 0.25));
    setTime(slide, t);
    bar.classList.add('dragging');
    show(t / slide.entry.duration);
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => bar.classList.remove('dragging'), 700);
  }, { passive: false });
}

function like(slide, burst = false, event = null) {
  const btn = $('.like', slide.el);
  const on = burst ? true : state.toggle('liked', slide.entry.id);
  if (burst && !state.liked.has(slide.entry.id)) state.toggle('liked', slide.entry.id);
  btn.classList.toggle('on', on);
  if (burst && event) {
    const r = slide.player.getBoundingClientRect();
    const h = document.createElement('i');
    h.className = 'heart-burst';
    h.style.left = `${event.clientX - r.left}px`;
    h.style.top = `${event.clientY - r.top}px`;
    slide.player.appendChild(h);
    setTimeout(() => h.remove(), 950);
  }
}

// ── canvases & scenes (only near the active slide) ─────────────────────────

async function scene(entry) {
  const key = `${entry.id}:${entry.rev}`;
  if (!scenes.has(key)) scenes.set(key, import(`../videos/q${pad(entry.id)}.js?v=${entry.rev}`).then((m) => m.default));
  return scenes.get(key);
}

function attachCanvas(slide) {
  if (slide.canvas) return;
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1920;
  slide.player.prepend(c);
  slide.canvas = c;
  slide.ctx = c.getContext('2d');
}

function detachCanvas(slide) {
  if (!slide.canvas) return;
  slide.canvas.width = 0;
  slide.canvas.remove();
  slide.canvas = null;
  slide.ctx = null;
  slide.player.classList.remove('ready');
}

async function drawFrame(slide, t) {
  const def = await scene(slide.entry);
  if (!slide.ctx) return;
  const env = makeEnv(slide.entry, def, t);
  env.embedded = true;
  env.quizAnswer = slide.quizAnswer || null;
  slide.ctx.setTransform(1, 0, 0, 1, 0, 0);
  try {
    renderVideo(slide.ctx, def, t, env);
  } catch (error) {
    console.error(`Q${pad(slide.entry.id)} draw error`, error);
  }
  slide.player.classList.add('ready');
  return env;
}

function posterT(entry) {
  const beat = entry.beats.find((b) => b.key === entry.posterBeat) || entry.beats[1] || entry.beats[0];
  return beat.start + beat.dur * 0.6;
}

// ── playback ────────────────────────────────────────────────────────────────

/** Load a slide's audio into the shared element. Returns the element or null. */
function loadAudio(slide) {
  if (!slide.entry.audio) return null;
  const src = `${slide.entry.audio}?v=${slide.entry.rev}`;
  if (audioSlideId !== slide.entry.id || !audioEl.src) {
    audioEl.src = src;
    audioSlideId = slide.entry.id;
  }
  audioEl.muted = muted;
  return audioEl;
}

function now(slide) {
  if (audioSlideId === slide.entry.id && !audioEl.paused) return audioEl.currentTime;
  if (slide.playing) return (performance.now() - slide.clock0) / 1000;
  return slide.t;
}

function play(slide) {
  slide.playing = true;
  slide.player.classList.remove('paused');
  slide.clock0 = performance.now() - slide.t * 1000;
  const audio = loadAudio(slide);
  if (audio) {
    audio.currentTime = slide.t;
    audio.play().catch(() => { /* falls back to the wall clock */ });
  }
  bed.play(slide.entry.mood);
  bed.resume();
}

function pause(slide) {
  slide.t = now(slide);
  slide.playing = false;
  slide.player.classList.add('paused');
  if (audioSlideId === slide.entry.id) audioEl.pause();
  bed.pause();
}

function togglePlay(slide) {
  if (slide.playing) pause(slide); else play(slide);
}

function setTime(slide, t) {
  slide.t = t;
  slide.clock0 = performance.now() - t * 1000;
  if (audioSlideId === slide.entry.id) audioEl.currentTime = t;
  if (!slide.playing) drawFrame(slide, t).then((env) => env && updateOverlay(slide, env));
}

function updateOverlay(slide, env) {
  const { entry } = slide;
  slide.bar.style.width = `${(env.t / entry.duration) * 100}%`;
  slide.time.textContent = `${formatTime(env.t)} / ${formatTime(entry.duration)}`;
  renderCaptions(slide, env);
  // duck the music bed while words are being spoken
  const beat = env.current;
  const speaking = env.t >= beat.speechStart && env.t <= beat.speechEnd;
  bed.duck(speaking ? 0.45 : 1);
}

/** TikTok-style captions: the current beat's words in chunks of ~6, current word highlighted. */
function renderCaptions(slide, env) {
  const beat = env.current;
  if (slide.entry.captions === 'off' || beat.cap === 'off' || !beat.words.length) {
    if (slide.captionKey) { slide.captions.innerHTML = ''; slide.captionKey = ''; }
    return;
  }
  const words = beat.words;
  let idx = words.findIndex((w) => env.t < w.e);
  if (idx < 0) idx = words.length - 1;
  const CHUNK = 6;
  const chunks = [];
  for (let i = 0; i < words.length; i += CHUNK) chunks.push([i, Math.min(words.length, i + CHUNK)]);
  // rebalance a tiny last chunk
  if (chunks.length > 1 && chunks[chunks.length - 1][1] - chunks[chunks.length - 1][0] < 3) {
    chunks[chunks.length - 2][1] = words.length;
    chunks.pop();
  }
  const [a, b] = chunks.find(([s, e]) => idx >= s && idx < e) || chunks[chunks.length - 1];
  if (env.t < beat.speechStart - 0.05) {
    if (slide.captionKey) { slide.captions.innerHTML = ''; slide.captionKey = ''; }
    return;
  }
  const key = `${beat.key}:${a}`;
  if (slide.captionKey !== key) {
    slide.captionKey = key;
    const who = beat.speakerLabel ? `<span class="who" style="--spk:${speakerColour(slide.entry, beat.speaker)}">${escapeHtml(beat.speakerLabel)}</span>` : '';
    slide.captions.innerHTML = who + words.slice(a, b).map((w, i) => `<span class="w" data-i="${a + i}">${escapeHtml(w.w)}</span>`).join(' ');
  }
  for (const span of slide.captions.querySelectorAll('.w')) {
    const w = words[Number(span.dataset.i)];
    span.classList.toggle('on', env.t >= w.s);
    span.classList.toggle('now', env.t >= w.s && env.t < w.e + 0.05);
  }
}

function speakerColour(entry, speaker) {
  const cast = entry.content.cast || {};
  const names = Object.keys(cast);
  const c = cast[speaker]?.color;
  if (c) return neon(c);
  const ring = [neon(entry.accent), NEON.teal, NEON.amber, NEON.rose, NEON.sky];
  return ring[Math.max(0, names.indexOf(speaker)) % ring.length];
}

let ambientFrame = 0;
async function loop() {
  const slide = slides[active];
  if (slide && slide.canvas) {
    let t = now(slide);
    if (slide.playing && t >= slide.entry.duration) {
      if (autoAdvance && active < slides.length - 1) {
        pause(slide);
        slide.t = 0;
        const nextIndex = active + 1;
        go(nextIndex);
        // go() triggers async IntersectionObserver → activate() → play(), but
        // audio.play() may be blocked (not a user gesture). Directly play after
        // activation settles.
        setTimeout(() => {
          const next = slides[nextIndex];
          if (next && active === nextIndex && !next.playing) play(next);
        }, 350);
      } else {
        slide.t = 0;
        setTime(slide, 0);
        play(slide);
      }
      t = 0;
    }
    if (slide.playing) slide.t = t;
    const env = await drawFrame(slide, Math.min(t, slide.entry.duration));
    if (env) {
      updateOverlay(slide, env);
      checkQuizPause(slide, env);
    }
    if (++ambientFrame % 6 === 0 && slide.canvas) actx.drawImage(slide.canvas, 0, 0, ambient.width, ambient.height);
  }
  requestAnimationFrame(loop);
}

// ── activation ──────────────────────────────────────────────────────────────

function activate(index) {
  queueMicrotask(updateBrowseChip);
  if (index === active || !slides[index]) return;
  const prev = slides[active];
  if (prev) {
    pause(prev);
    prev.el.classList.remove('active');
  }
  active = index;
  const slide = slides[index];
  slide.el.classList.add('active');
  document.documentElement.style.setProperty('--accent', neon(slide.entry.accent));
  history.replaceState(null, '', `#q${pad(slide.entry.id)}`);
  state.saveWatched(slide.entry.id);
  // keep canvases only within ±2 slides; paint posters for neighbours
  slides.forEach((s, i) => {
    const near = Math.abs(i - index) <= 2;
    if (!near) {
      detachCanvas(s);
      return;
    }
    attachCanvas(s);
    if (i !== index) drawFrame(s, posterT(s.entry));
  });
  slide.t = 0;
  slide.captionKey = '';
  slide.quizAnswer = null;
  slide.quizPaused = false;
  const quizOverlay = $('.quiz-overlay', slide.el);
  if (quizOverlay) {
    quizOverlay.classList.remove('open');
    quizOverlay.setAttribute('aria-hidden', 'true');
    quizOverlay.querySelectorAll('.quiz-opt').forEach((b) => b.classList.remove('picked'));
  }
  if (started) {
    play(slide);
  } else {
    drawFrame(slide, posterT(slide.entry));
  }
}

function go(index) {
  const target = slides[Math.max(0, Math.min(slides.length - 1, index))];
  target?.el.scrollIntoView({ behavior: 'smooth' });
}

function observe() {
  const io = new IntersectionObserver((items) => {
    for (const item of items) {
      if (item.isIntersecting && item.intersectionRatio > 0.6) activate(Number(item.target.dataset.index));
    }
  }, { root: feed, threshold: [0.6] });
  slides.forEach((s) => io.observe(s.el));
}

// ── comments, browse, toast ─────────────────────────────────────────────────

const PFP = ['#8B8CFF', '#2EE6C8', '#FF7A45', '#FF4F8B', '#FFC23D', '#4DA8FF', '#3DF29A', '#B983FF'];
function pfp(user) {
  let h = 0;
  for (const ch of String(user)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `<span class="pfp" style="background:${PFP[h % PFP.length]}22;color:${PFP[h % PFP.length]}">${escapeHtml(String(user).slice(0, 2).toUpperCase())}</span>`;
}
function commentHtml(c, handle) {
  const replies = (c.replies || []).map((r) => commentHtml({ ...r, replies: [] }, handle)).join('');
  return `<li>${pfp(c.user)}<div><div class="u ${c.user === handle ? 'creator' : ''}">${escapeHtml(c.user)}</div><div class="tx">${escapeHtml(c.text)}</div><div class="sub">${escapeHtml(c.time || '')} · Reply</div></div><div class="lk">${icon('heartOutline', 16)}<br>${formatCount(c.likes || 0)}</div>${replies ? `<ol class="replies">${replies}</ol>` : ''}</li>`;
}
function openComments(entry) {
  const social = entry.content.social || {};
  $('#comments-count').textContent = `${formatCount(countComments(social.comments))} comments`;
  $('#comments-list').innerHTML = (social.comments || []).map((c) => commentHtml(c, social.handle)).join('');
  $('#comments').classList.add('open');
  $('#comments').setAttribute('aria-hidden', 'false');
}
function closeComments() {
  $('#comments').classList.remove('open');
  $('#comments').setAttribute('aria-hidden', 'true');
}

let browseTab = 'all';
function renderBrowse(q = '') {
  const needle = q.trim().toLowerCase();
  const rows = slides.filter(({ entry }) => (browseTab === 'all' || (browseTab === 'guide') === (entry.set === 'guide')) && (!needle || `${entry.title} ${entry.format} ${entry.moduleLabel}`.toLowerCase().includes(needle)));
  $('#browse-grid').innerHTML = rows.length ? rows.map(({ entry, index }) => {
    const fmt = catalog.formats?.[entry.format]?.name || entry.format;
    return `<button class="row ${index === active ? 'now' : ''} ${state.watched.has(entry.id) ? 'seen' : ''}" style="--a:${neon(entry.accent)}" data-index="${index}"><span class="n">${index + 1}</span><span class="m"><span class="t">${escapeHtml(entry.title)}</span><span class="d">${escapeHtml(fmt)} · ${escapeHtml(entry.moduleShort)} · ${formatTime(entry.duration)}</span></span><span class="s">${index === active ? 'playing' : state.watched.has(entry.id) ? '✓' : ''}</span></button>`;
  }).join('') : '<p class="none">No matches</p>';
  $('#browse-grid').querySelector('.now')?.scrollIntoView({ block: 'center' });
}
function toggleBrowse(open) {
  const el = $('#browse');
  const want = open ?? !el.classList.contains('open');
  el.classList.toggle('open', want);
  el.setAttribute('aria-hidden', String(!want));
  if (want) renderBrowse($('#browse-q').value);
}
function updateBrowseChip() { const b = $('#browse-btn'); if (b && slides.length) b.textContent = `${Math.max(active, 0) + 1} / ${slides.length} ☰`; }

// ── share, sound gallery, settings, notifications ──────────────────────────

function shareVideo(entry) {
  const url = `${location.origin}${location.pathname}#q${pad(entry.id)}`;
  const title = entry.title;
  if (navigator.share) {
    navigator.share({ title, url }).catch(() => {});
  } else {
    navigator.clipboard?.writeText(url);
    showModal('Share', `<p class="modal-url">${escapeHtml(url)}</p><p class="modal-hint">Link copied to clipboard</p>`);
  }
}

function openSoundGallery(entry) {
  const social = entry.content.social || {};
  const sound = social.sound || `original sound · ${entry.title}`;
  const voices = Object.values(entry.content.cast || {}).map((c) => c.voice).filter(Boolean);
  showModal('Sound', `
    <div class="sound-gallery">
      <div class="sound-disc" style="--a:${neon(entry.accent)}"></div>
      <p class="sound-name">${escapeHtml(sound)}</p>
      ${voices.length ? `<p class="sound-voices">Voices: ${voices.map(escapeHtml).join(', ')}</p>` : ''}
      <p class="sound-mood">Mood: ${escapeHtml(entry.mood || '—')}</p>
    </div>
  `);
}

function showModal(title, bodyHtml) {
  let overlay = $('#modal-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'modal-overlay';
    overlay.className = 'modal-overlay';
    overlay.innerHTML = '<div class="modal-box"><header><b></b><button type="button" aria-label="Close">×</button></header><div class="modal-body"></div></div>';
    document.body.appendChild(overlay);
    overlay.addEventListener('click', (e) => { if (e.target === overlay || e.target.closest('header button')) closeModal(); });
  }
  $('header b', overlay).textContent = title;
  $('.modal-body', overlay).innerHTML = bodyHtml;
  overlay.classList.add('open');
}

function closeModal() {
  $('#modal-overlay')?.classList.remove('open');
}

// Lightweight toast — replaces the old #live blinking indicator
let toastEl = null;
let toastTimer = 0;
function toast(msg) {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'toast';
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

// ── live reload ─────────────────────────────────────────────────────────────

function subscribe() {
  let es;
  try { es = new EventSource('/api/events'); } catch (error) { return; }
  es.addEventListener('catalog', async (event) => {
    const msg = JSON.parse(event.data);
    if (msg.type === 'hello' || (!msg.added.length && !msg.changed.length)) return;
    const fresh = await fetchCatalog();
    const byId = new Map(fresh.videos.map((v) => [v.id, v]));
    for (const slide of slides) {
      const next = byId.get(slide.entry.id);
      if (next && next.rev !== slide.entry.rev) {
        slide.entry = next;
        if (audioSlideId === slide.entry.id) { audioEl.pause(); audioSlideId = -1; }
        slide.captionKey = '';
        if (slide.index === active && slide.playing) { slide.t = now(slide); play(slide); }
      }
    }
    if (msg.added.length) toast(`${msg.added.length} new video${msg.added.length > 1 ? 's' : ''} · ${fresh.ready}/${msg.total || fresh.total || '?'}`);
    else toast(`updated Q${msg.changed.map(pad).join(', Q')}`);
  });
}

// ── boot ────────────────────────────────────────────────────────────────────

function keys(event) {
  if (event.target.matches('input')) { if (event.key === 'Escape') toggleBrowse(false); return; }
  const slide = slides[active];
  const k = event.key;
  if (k === 'ArrowDown' || k === 'j') { event.preventDefault(); go(active + 1); }
  else if (k === 'ArrowUp' || k === 'k') { event.preventDefault(); go(active - 1); }
  else if (k === ' ') { event.preventDefault(); if (!started) start(); else if (slide) togglePlay(slide); }
  else if (k === 'ArrowRight' && slide) setTime(slide, Math.min(slide.entry.duration, now(slide) + 5));
  else if (k === 'ArrowLeft' && slide) setTime(slide, Math.max(0, now(slide) - 5));
  else if (k === 'm') { muted = !muted; audioEl.muted = muted; toast(muted ? 'Muted' : 'Sound on'); }
  else if (k === 'a') { toggleAutoAdvance(); }
  else if (k === 'l' && slide) like(slide);
  else if (k === 'c' && slide) ($('#comments').classList.contains('open') ? closeComments() : openComments(slide.entry));
  else if (k === 'b') toggleBrowse();
  else if (k === 'Escape') { closeComments(); toggleBrowse(false); closeModal(); }
}

function toggleAutoAdvance() {
  autoAdvance = !autoAdvance;
  const btn = $('#auto-scroll-btn');
  if (btn) btn.classList.toggle('on', autoAdvance);
  toast(autoAdvance ? 'Auto-scroll on' : 'Auto-scroll off');
}

function start() {
  if (started) return;
  started = true;
  $('#gate').hidden = true;
  bed.unlock();
  // The shared audioEl is unlocked by this user gesture. Subsequent src swaps
  // and play() calls work without further gestures.
  audioEl.muted = muted;
  const slide = slides[active];
  if (slide) { slide.t = 0; play(slide); }
}

async function boot() {
  catalog = await fetchCatalog();
  if (!catalog.videos.length) {
    feed.innerHTML = '<section class="slide"><div class="player"><div class="placeholder">The swarm is still building.<small>videos appear here live</small></div></div></section>';
    subscribe();
    return;
  }
  buildSlides();
  observe();
  const hash = location.hash.match(/q(\d+)/);
  const startIndex = hash ? Math.max(0, slides.findIndex((s) => s.entry.id === Number(hash[1]))) : 0;
  slides[startIndex].el.scrollIntoView();
  activate(startIndex);
  $('#gate button').addEventListener('click', start);
  $('#prev').addEventListener('click', () => go(active - 1));
  $('#next').addEventListener('click', () => go(active + 1));
  $('#auto-scroll-btn')?.addEventListener('click', toggleAutoAdvance);
  $('#comments-close').addEventListener('click', closeComments);
  $('#browse-btn').addEventListener('click', () => toggleBrowse(true));
  $('#browse-close').addEventListener('click', () => toggleBrowse(false));
  $('#browse-q').addEventListener('input', (e) => renderBrowse(e.target.value));
  $('#browse-tabs').addEventListener('click', (e) => { const t = e.target.closest('[data-tab]'); if (!t) return; browseTab = t.dataset.tab; document.querySelectorAll('#browse-tabs button').forEach((x) => x.classList.toggle('on', x === t)); renderBrowse($('#browse-q').value); });
  $('#browse').addEventListener('click', (e) => { if (e.target.id === 'browse') toggleBrowse(false); });
  $('#browse-grid').addEventListener('click', (e) => {
    const card = e.target.closest('.row');
    if (!card) return;
    toggleBrowse(false);
    slides[Number(card.dataset.index)].el.scrollIntoView();
  });
  window.addEventListener('keydown', keys);
  // Audio rescue: on any user interaction, if the active slide should be playing
  // but the shared audio is paused (blocked by autoplay policy), retry.
  const rescueAudio = () => {
    if (!started) return;
    const slide = slides[active];
    if (slide?.playing && audioSlideId === slide.entry.id && audioEl.paused) {
      audioEl.play().catch(() => {});
    }
  };
  document.addEventListener('click', rescueAudio, { passive: true });
  document.addEventListener('touchstart', rescueAudio, { passive: true });
  document.addEventListener('keydown', rescueAudio, { passive: true });
  feed.addEventListener('scroll', rescueAudio, { passive: true });
  subscribe();
  requestAnimationFrame(loop);
}

boot();

// Exposed for debugging in the console.
window.cvtok = { get slides() { return slides; }, get active() { return active; }, buildEntry };
