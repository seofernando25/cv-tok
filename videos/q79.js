// Q79 · Why divide by sqrt(d_k) — mastering-studio. World: graphite DAW, clip-red waveform, VU meter, fader, live score histograms.
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, rr, text, withAlpha, grain, vignette } from '../lib/kit.js';

const CX = W / 2;
const OR = '#ff8a2a', RED = '#ff3b30', ICE = '#7fd6ff', GR = '#1d2025', GR2 = '#2a2e35', INK = '#eceff3';

// Real dot products of N(0,1) vectors for a few d_k.
function gauss(r) { return Math.sqrt(-2 * Math.log(1 - r() * 0.999999)) * Math.cos(2 * Math.PI * r()); }
function samples(dk, n, seed) {
  const r = rng(seed), out = [];
  for (let s = 0; s < n; s++) { let d = 0; for (let i = 0; i < dk; i++) d += gauss(r) * gauss(r); out.push(d); }
  return out;
}
const DKS = [4, 16, 64];
const SET = Object.fromEntries(DKS.map((dk, i) => [dk, samples(dk, 700, 30 + i)]));
const std = (a) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
function hist(arr, lo, hi, bins, scale = 1) {
  const h = new Array(bins).fill(0);
  arr.forEach((x) => { const b = Math.floor(((x * scale - lo) / (hi - lo)) * bins); if (b >= 0 && b < bins) h[b]++; });
  return h.map((c) => c / arr.length);
}
const softmax = (a) => { const m = Math.max(...a); const e = a.map((x) => Math.exp(x - m)); const s = e.reduce((p, q) => p + q); return e.map((x) => x / s); };
let WIN = 0;
for (let i = 0; i + 8 < 600; i += 8) { if (Math.max(...softmax(SET[64].slice(i, i + 8))) > 0.9 && Math.max(...softmax(SET[4].slice(i, i + 8))) < 0.6) { WIN = i; break; } }
const SIX = (dk, scale = 1) => softmax(SET[dk].slice(WIN, WIN + 8).map((x) => x * scale));

function room(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#202329'); g.addColorStop(1, '#0c0d10');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // brushed-metal rack rails
  for (let y = 0; y < H; y += 6) { ctx.fillStyle = `rgba(255,255,255,${0.012 + 0.012 * ((y / 6) % 2)})`; ctx.fillRect(0, y, W, 3); }
  [40, W - 40].forEach((x) => { for (let y = 120; y < 1200; y += 130) { ctx.fillStyle = '#3a3f48'; ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.3); ctx.fill(); ctx.fillStyle = '#111'; ctx.fillRect(x - 6, y - 1.5, 12, 3); } });
}
function panel(ctx, x, y, w, h, title) {
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
  rr(ctx, x, y, w, h, 18); ctx.fillStyle = GR; ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.lineWidth = 2; ctx.strokeStyle = '#3b414b'; ctx.stroke(); ctx.restore();
  if (title) text(ctx, title.toUpperCase(), x + 26, y + 42, { size: 30, weight: 700, family: 'mono', color: '#8d95a3', letterSpacing: 4 });
}
function led(ctx, x, y, on, col) {
  ctx.save(); ctx.fillStyle = on ? col : '#3a2420'; if (on) { ctx.shadowColor = col; ctx.shadowBlur = 30; }
  ctx.beginPath(); ctx.arc(x, y, 20, 0, 6.3); ctx.fill(); ctx.restore();
}
function vu(ctx, x, y, w, level, label2) {
  panel(ctx, x, y, w, 250, label2);
  const cx = x + w / 2, cy = y + 230, R = 190;
  ctx.fillStyle = '#e9d9a9'; ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI * 1.12, Math.PI * 1.88); ctx.lineTo(cx, cy); ctx.fill();
  ctx.strokeStyle = RED; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(cx, cy, R - 14, Math.PI * 1.65, Math.PI * 1.86); ctx.stroke();
  const a = Math.PI * lerp(1.14, 1.86, clamp(level));
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, 250); ctx.clip();
  ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * (R - 10), cy + Math.sin(a) * (R - 10)); ctx.stroke(); ctx.restore();
}
function histogram(ctx, x, y, w, h, bins, col, { lo, hi, stdv, hot = false }) {
  const n = bins.length, bw = w / n, mx = 0.16;
  for (let i = 0; i < n; i++) {
    const bh = Math.min(1, bins[i] / mx) * h;
    const xc = lo + ((i + 0.5) / n) * (hi - lo);
    ctx.fillStyle = hot && Math.abs(xc) > 3 * 1 ? RED : col;
    ctx.globalAlpha = 0.9; ctx.fillRect(x + i * bw + 1, y + h - bh, bw - 2, bh);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#59606c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + w, y + h); ctx.stroke();
  ctx.fillStyle = INK; ctx.fillRect(x + w / 2 - 1.5, y, 3, h);
  [-1, 1].forEach((s) => {
    const px = x + w / 2 + (s * stdv / (hi - lo)) * w;
    ctx.strokeStyle = OR; ctx.lineWidth = 5; ctx.setLineDash([12, 10]); ctx.beginPath(); ctx.moveTo(px, y); ctx.lineTo(px, y + h); ctx.stroke(); ctx.setLineDash([]);
  });
}
function bars(ctx, x, y, w, h, vals, col) {
  const n = vals.length, bw = w / n;
  vals.forEach((v, i) => {
    const bh = Math.max(4, v * h);
    const gr = ctx.createLinearGradient(0, y + h - bh, 0, y + h); gr.addColorStop(0, col); gr.addColorStop(1, withAlpha(col, 0.4));
    rr(ctx, x + i * bw + 8, y + h - bh, bw - 16, bh, 8); ctx.fillStyle = gr; ctx.fill();
    if (v > 0.5) text(ctx, v.toFixed(2), x + i * bw + bw / 2, y + h - bh - 14, { size: 36, weight: 800, family: 'mono', color: INK, align: 'center' });
  });
}

function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  panel(ctx, 70, 250, W - 140, 640, 'scores · track 1');
  const amp = lerp(0.2, 3.2, easeOut(clamp(ph.local / 1.6)));
  const mid = 580, A = 190;
  // unclipped (ghost) + clipped
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(100, mid - A); ctx.lineTo(980, mid - A); ctx.moveTo(100, mid + A); ctx.lineTo(980, mid + A); ctx.stroke();
  const f = (x) => Math.sin(x * 0.02 + t * 2) * 0.8 + Math.sin(x * 0.047 + t * 3.3) * 0.5 + Math.sin(x * 0.011) * 0.3;
  const pts = []; for (let x = 100; x <= 980; x += 4) pts.push([x, f(x) * amp]);
  ctx.strokeStyle = 'rgba(127,214,255,0.3)'; ctx.lineWidth = 3; ctx.beginPath(); pts.forEach(([x, v], i) => (i ? ctx.lineTo(x, mid - v * A * 0.6) : ctx.moveTo(x, mid - v * A * 0.6))); ctx.stroke();
  ctx.lineWidth = 7; ctx.beginPath(); let clipped = false;
  pts.forEach(([x, v], i) => { const c = Math.max(-1, Math.min(1, v)); if (Math.abs(v) > 1) clipped = true; (i ? ctx.lineTo(x, mid - c * A) : ctx.moveTo(x, mid - c * A)); });
  ctx.strokeStyle = ICE; ctx.stroke();
  // red clipped tops
  ctx.strokeStyle = RED; ctx.lineWidth = 12; ctx.lineCap = 'round';
  for (let i = 1; i < pts.length; i++) if (Math.abs(pts[i][1]) > 1 && Math.abs(pts[i - 1][1]) > 1) { ctx.beginPath(); ctx.moveTo(pts[i - 1][0], mid - Math.sign(pts[i - 1][1]) * A); ctx.lineTo(pts[i][0], mid - Math.sign(pts[i][1]) * A); ctx.stroke(); }
  led(ctx, 940, 300, clipped && Math.sin(t * 14) > -0.4, RED); text(ctx, 'CLIP', 870, 312, { size: 36, weight: 800, family: 'mono', color: RED, align: 'right', alpha: clipped ? 1 : 0.3 });
  vu(ctx, 70, 930, 450, clamp(amp / 3.2), 'level');
  vu(ctx, 560, 930, 450, clamp(amp / 3.2) * 0.98, 'softmax in');
}

function shotAdd(ctx, t, env) {
  const ph = env.phase('add');
  const dk = 8;
  panel(ctx, 70, 230, W - 140, 880, 'variance of q . k');
  const x0 = 130, base = 1040, bh = 82;
  const cue = (n) => easeOutBack(clamp((env.cue('add', 'term') - 0.15 - n * 0.38 + 0.6) / 0.35 * (env.cue('add', 'term') > -1 ? 1 : 0)));
  const start = 0.7;
  for (let i = 0; i < dk; i++) {
    const k = easeOutBack(clamp((ph.local - start - i * 0.32) / 0.35));
    if (k <= 0) continue;
    ctx.save(); ctx.translate(x0 + 120, base - i * (bh + 6) - bh / 2); ctx.scale(k, 1);
    rr(ctx, -110, -bh / 2, 220, bh, 12); ctx.fillStyle = withAlpha(OR, 0.9 - i * 0.04); ctx.fill();
    ctx.restore();
    text(ctx, `q${i + 1}k${i + 1}   var 1`, x0 + 120, base - i * (bh + 6) - bh / 2 + 14, { size: 36, weight: 700, family: 'mono', color: '#2a1405', align: 'center', alpha: k });
  }
  const n = Math.min(dk, Math.max(0, Math.floor((ph.local - start) / 0.32) + 1));
  const sum = n;
  // big total
  text(ctx, String(sum), 700, 600, { size: 340, weight: 900, family: 'mono', color: INK, align: 'center' });
  text(ctx, 'variance', 700, 690, { size: 52, weight: 700, family: 'mono', color: OR, align: 'center' });
  text(ctx, `d_k = ${dk}  ·  std = ${Math.sqrt(dk).toFixed(2)}`, 700, 780, { size: 38, weight: 700, family: 'mono', color: ICE, align: 'center', alpha: n >= dk ? 1 : 0.3 });
  text(ctx, '1 + 1 + ... + 1', 700, 880, { size: 46, weight: 700, family: 'mono', color: '#aab3c2', align: 'center' });
}

function shotGrow(ctx, t, env) {
  const ph = env.phase('grow');
  const seg = clamp(ph.p * 3, 0, 2.999);
  const idx = Math.floor(seg), fr = seg - idx;
  const mix = easeInOut(clamp((fr - 0.7) / 0.3));
  const a = DKS[idx], b = DKS[Math.min(2, idx + 1)];
  const lo = -30, hi = 30, bins = 60;
  const ha = hist(SET[a], lo, hi, bins), hb = hist(SET[b], lo, hi, bins);
  const h = ha.map((v, i) => lerp(v, hb[i], idx < 2 ? mix : 0));
  const dk = idx < 2 && mix > 0.5 ? b : a;
  const sd = lerp(Math.sqrt(a), Math.sqrt(b), idx < 2 ? mix : 0);
  panel(ctx, 70, 230, W - 140, 760, 'score histogram · 700 real dot products');
  histogram(ctx, 110, 330, W - 220, 500, h, ICE, { lo, hi, stdv: sd });
  ['-30', '0', '30'].forEach((s, i) => text(ctx, s, 110 + i * (W - 220) / 2, 880, { size: 36, weight: 700, family: 'mono', color: '#8d95a3', align: 'center' }));
  text(ctx, `d_k = ${dk}`, 140, 1090, { size: 100, weight: 900, family: 'mono', color: OR });
  text(ctx, `std ${sd.toFixed(1)}`, W - 140, 1090, { size: 80, weight: 800, family: 'mono', color: INK, align: 'right' });
}

function shotCrush(ctx, t, env) {
  const ph = env.phase('crush');
  const k = easeInOut(clamp((ph.local - 0.5) / 1.6));
  const a = SIX(4), b = SIX(64);
  const v = a.map((x, i) => lerp(x, b[i], k));
  panel(ctx, 70, 230, W - 140, 640, 'softmax weights · 8 keys');
  bars(ctx, 110, 310, W - 220, 470, v, k > 0.5 ? RED : OR);
  text(ctx, k > 0.5 ? 'd_k = 64 · unscaled' : 'd_k = 4', CX, 835, { size: 44, weight: 800, family: 'mono', color: k > 0.5 ? RED : OR, align: 'center' });
  vu(ctx, 70, 910, 450, 0.25 + 0.75 * k, 'saturation');
  panel(ctx, 560, 910, 450, 250, 'gradient');
  const g = Math.max(...v) * (1 - Math.max(...v)) * 4; // 0..1 measure of softmax slope
  text(ctx, (g * 0.25).toFixed(3), 785, 1070, { size: 96, weight: 900, family: 'mono', color: g < 0.3 ? RED : INK, align: 'center' });
  text(ctx, 'max slope p(1-p)', 785, 1130, { size: 32, weight: 700, family: 'mono', color: '#8d95a3', align: 'center' });
}

function shotFader(ctx, t, env) {
  const ph = env.phase('fader');
  const k = easeInOut(clamp(env.cue('fader', 'Divide') / 1.4));
  const scale = lerp(1, 1 / 8, k);
  panel(ctx, 70, 230, 250, 900, '1/root d_k');
  const fy0 = 330, fy1 = 1050, fy = lerp(fy0, fy1 - 300, k);
  rr(ctx, 186, fy0, 18, fy1 - fy0, 9); ctx.fillStyle = '#0a0b0d'; ctx.fill();
  for (let i = 0; i <= 8; i++) { ctx.fillStyle = '#59606c'; ctx.fillRect(140, fy0 + (i * (fy1 - fy0)) / 8, 30, 3); }
  ctx.save(); ctx.shadowColor = OR; ctx.shadowBlur = 24;
  rr(ctx, 130, fy - 36, 130, 72, 12); ctx.fillStyle = '#d9dde5'; ctx.fill(); ctx.fillStyle = OR; ctx.fillRect(130, fy - 6, 130, 12); ctx.restore();
  text(ctx, scale.toFixed(3), 195, 1100, { size: 40, weight: 800, family: 'mono', color: OR, align: 'center' });
  panel(ctx, 350, 230, 660, 520, 'scores · d_k = 64');
  const lo = -30, hi = 30;
  histogram(ctx, 380, 300, 600, 360, hist(SET[64], lo, hi, 60, scale), k > 0.5 ? ICE : RED, { lo, hi, stdv: 8 * scale, hot: false });
  text(ctx, `std ${(8 * scale).toFixed(1)}`, 980, 725, { size: 56, weight: 900, family: 'mono', color: INK, align: 'right' });
  panel(ctx, 350, 780, 660, 350, 'softmax weights');
  bars(ctx, 380, 830, 600, 220, SIX(64, scale), k > 0.5 ? OR : RED);
  led(ctx, 960, 810, k < 0.6, RED);
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  const k = easeOutBack(clamp(ph.local / 0.5));
  ctx.save(); ctx.translate(CX, 470); ctx.scale(k, k);
  text(ctx, 'QK', -300, -40, { size: 150, weight: 900, family: 'mono', color: INK, align: 'center' });
  text(ctx, '/ sqrt(d_k)', 130, -40, { size: 92, weight: 900, family: 'mono', color: OR, align: 'center' });
  ctx.restore();
  const p = clamp(env.cue('lock', 'softmax') / 0.8);
  bars(ctx, 110, 640, W - 220, 300, SIX(64, 1 / 8).map((v) => v), OR);
  text(ctx, 'variance  64  →  1', CX, 1060, { size: 64, weight: 900, family: 'mono', color: INK, align: 'center', alpha: clamp(env.cue('lock', 'one') / 0.4 + 0.2) });
}

const SHOTS = { hook: shotHook, add: shotAdd, grow: shotGrow, crush: shotCrush, fader: shotFader, lock: shotLock };

export default defineVideo({
  id: 79,
  accent: 'coral',
  posterBeat: 'fader',
  backdrop: false,
  draw(ctx, t, env) {
    room(ctx, t);
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    vignette(ctx, 0.5);
    grain(ctx, t, 0.04);
  },
});
