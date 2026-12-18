// Client-side catalog loading, scene loading and local study state.

const pad = (id) => String(id).padStart(2, '0');

export async function fetchCatalog() {
  try {
    const response = await fetch('/api/catalog', { cache: 'no-store' });
    if (!response.ok) throw new Error(`catalog ${response.status}`);
    return await response.json();
  } catch (error) {
    const response = await fetch('data/catalog.json', { cache: 'no-store' });
    if (!response.ok) throw error;
    return await response.json();
  }
}

export async function loadScene(id) {
  return import(`../videos/q${pad(id)}.js`);
}

/** A representative moment for gallery posters / static thumbnails. */
export function posterTime(entry) {
  const beat = entry.beats.find((b) => b.key === entry.posterBeat) || entry.beats[Math.max(0, entry.beats.length - 2)] || entry.beats[0];
  return beat.start + beat.dur * (beat.key === 'recap' ? 0.78 : 0.62);
}

export function formatCount(value) {
  const n = Number(value) || 0;
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K`;
  return String(n);
}

export function formatTime(seconds) {
  const s = Math.max(0, seconds);
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

export function moduleHashtags(entry) {
  const fallback = {
    filtering: '#computervision #imageprocessing #examtok',
    learning: '#computervision #machinelearning #examtok',
    backprop: '#deeplearning #optimization #examtok',
    cnn: '#cnn #neuralnetworks #examtok',
    arch: '#deeplearning #architecture #examtok',
    detect: '#computervision #detection #examtok',
    transformers: '#transformers #ai #examtok',
    geometry: '#stereovision #3d #computervision',
  };
  return entry.content?.social?.hashtags || fallback[entry.module] || '#computervision #examtok';
}

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

// ── local state (watched / liked / saved / following) ──────────────────────
function readSet(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]');
    return new Set(Array.isArray(value) ? value : []);
  } catch (error) {
    return new Set();
  }
}
function writeSet(key, set) {
  try { localStorage.setItem(key, JSON.stringify([...set])); } catch (error) { /* storage unavailable */ }
}
export const state = {
  watched: readSet('gt.watched'),
  liked: readSet('gt.liked'),
  saved: readSet('gt.saved'),
  following: (() => { try { return localStorage.getItem('gt.following') === '1'; } catch (error) { return false; } })(),
  saveWatched(id) { this.watched.add(Number(id)); writeSet('gt.watched', this.watched); },
  toggle(kind, id) {
    const set = this[kind];
    const key = Number(id);
    const active = !set.has(key);
    if (active) set.add(key); else set.delete(key);
    writeSet(`gt.${kind}`, set);
    return active;
  },
  setFollowing(value) {
    this.following = value;
    try { localStorage.setItem('gt.following', value ? '1' : '0'); } catch (error) { /* ignore */ }
  },
};
