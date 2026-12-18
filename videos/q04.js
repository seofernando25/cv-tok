// Q04 · "Mix the kernels first" — format: recipe (top-down kitchen counter, ingredient cards, steam).
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  bigType, label, glass, glow, particles, grain, vignette, transition, rr, text, neonPath,
} from '../lib/kit.js';

const CX = W / 2;
const OR = '#ffb04a';
const SAGE = '#9fd8a4';
const CREAM = '#f6e9d0';
const BROWN = '#2a1c12';
const TINTS = ['#ff7a59', '#7ad9a6', '#6fb4ff'];

// ── a tiny 12×12 "photo", plus its blurred versions (precomputed, deterministic) ──
const N = 12;
const base = [];
for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
  const d = (r - 4) ** 2 + (c - 4) ** 2;
  let v = 0.12 + 0.75 * Math.exp(-d / 5);
  if (r >= 8) v = c % 2 ? 0.9 : 0.25;
  base.push(v);
}
const blur = (src) => src.map((_, i) => {
  const r = Math.floor(i / N), c = i % N;
  let s = 0;
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    s += src[Math.min(N - 1, Math.max(0, r + dr)) * N + Math.min(N - 1, Math.max(0, c + dc))];
  }
  return s / 9;
});
const P1 = blur(base), P2 = blur(P1), P3 = blur(P2);
const STAGES = [base, P1, P2, P3];

function counter(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#2b1d13'); g.addColorStop(1, '#17100b');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 150) {
    ctx.fillStyle = 'rgba(255,200,140,0.035)'; ctx.fillRect(0, y, W, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, y + 4, W, 2);
  }
  const lamp = ctx.createRadialGradient(CX, 560, 20, CX, 560, 900);
  lamp.addColorStop(0, 'rgba(255,190,110,0.20)'); lamp.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = lamp; ctx.fillRect(0, 0, W, H);
}

function photo(ctx, x, y, size, data, { alpha = 1, tint = null, sweep = -1 } = {}) {
  const cs = size / N;
  ctx.save(); ctx.globalAlpha *= alpha;
  for (let i = 0; i < data.length; i++) {
    const r = Math.floor(i / N), c = i % N, v = data[i];
    const R = Math.round(lerp(40, 255, v)), G = Math.round(lerp(34, 170, v)), B = Math.round(lerp(60, 90, v));
    ctx.fillStyle = `rgb(${R},${G},${B})`;
    ctx.fillRect(x + c * cs, y + r * cs, cs + 0.6, cs + 0.6);
  }
  if (sweep >= 0) {
    const sx = x + sweep * size;
    const g = ctx.createLinearGradient(sx - 90, 0, sx, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, tint || '#fff');
    ctx.globalAlpha *= 0.85; ctx.fillStyle = g; ctx.fillRect(Math.max(x, sx - 90), y, Math.min(90, sx - x), size);
  }
  ctx.restore();
}

function board(ctx, cx, cy, size, { alpha = 1 } = {}) {
  ctx.save(); ctx.globalAlpha *= alpha;
  rr(ctx, cx - size / 2 - 34, cy - size / 2 - 34, size + 68, size + 68, 36);
  ctx.fillStyle = '#c28a52'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#e8b887'; ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let i = 0; i < 6; i++) ctx.fillRect(cx - size / 2 - 20, cy - size / 2 - 20 + i * (size + 40) / 6, size + 40, 3);
  ctx.restore();
}

function kcard(ctx, x, y, vals, n, cs, col, name, a = 1) {
  const w = n * cs + (n - 1) * 6 + 40, h = n * cs + (n - 1) * 6 + 90;
  ctx.save(); ctx.globalAlpha *= a;
  rr(ctx, x - w / 2, y, w, h, 20); ctx.fillStyle = CREAM; ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = col; ctx.stroke();
  text(ctx, name, x, y + 44, { size: 32, weight: 800, family: 'display', color: BROWN, align: 'center' });
  vals.forEach((v, i) => {
    const r = Math.floor(i / n), c = i % n;
    const cx = x - w / 2 + 20 + c * (cs + 6), cy = y + 66 + r * (cs + 6);
    rr(ctx, cx, cy, cs, cs, 8); ctx.fillStyle = 'rgba(42,28,18,0.1)'; ctx.fill();
    text(ctx, `${v}`, cx + cs / 2, cy + cs / 2 + 2, { size: cs * 0.55, weight: 800, family: 'mono', color: BROWN, align: 'center', baseline: 'middle' });
  });
  ctx.restore();
  return { w, h };
}
const K3 = [1, 1, 1, 1, 1, 1, 1, 1, 1];

function bowl(ctx, x, y, r, a = 1) {
  ctx.save(); ctx.globalAlpha *= a;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = '#ece3d3'; ctx.fill();
  ctx.lineWidth = 10; ctx.strokeStyle = '#b9a98a'; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.82, 0, Math.PI * 2); ctx.fillStyle = '#d6c6a4'; ctx.fill();
  ctx.restore();
}

function steam(ctx, t, x, y) {
  for (let i = 0; i < 4; i++) {
    const p = ((t * 0.22 + i * 0.25) % 1);
    ctx.save(); ctx.globalAlpha = (1 - p) * 0.22; ctx.strokeStyle = '#fff'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + (i - 1.5) * 40, y - p * 160);
    ctx.bezierCurveTo(x + (i - 1.5) * 40 + 30, y - p * 160 - 40, x + (i - 1.5) * 40 - 30, y - p * 160 - 80, x + (i - 1.5) * 40, y - p * 160 - 120); ctx.stroke(); ctx.restore();
  }
}

function pips(ctx, x, y, n, total, colours) {
  for (let i = 0; i < total; i++) {
    ctx.beginPath(); ctx.arc(x + i * 70, y, 22, 0, Math.PI * 2);
    ctx.fillStyle = i < n ? colours[i] : 'rgba(255,255,255,0.1)'; ctx.fill();
  }
}

function shotIntro(ctx, t, env) {
  const ph = env.phase('intro');
  const k = easeOutBack(clamp(ph.local / 0.6));
  ctx.save(); ctx.translate(CX, 560); ctx.rotate(-0.03); ctx.scale(k, k);
  rr(ctx, -420, -330, 840, 660, 26); ctx.fillStyle = CREAM; ctx.fill();
  ctx.strokeStyle = OR; ctx.lineWidth = 8; ctx.setLineDash([22, 14]); rr(ctx, -396, -306, 792, 612, 18); ctx.stroke(); ctx.setLineDash([]);
  text(ctx, "TONIGHT'S RECIPE", 0, -190, { size: 36, weight: 700, family: 'mono', color: '#8a5a2a', align: 'center', letterSpacing: 8 });
  text(ctx, 'The Fused', 0, -60, { size: 120, weight: 800, family: 'display', color: BROWN, align: 'center' });
  text(ctx, 'Filter', 0, 70, { size: 120, weight: 800, family: 'display', color: '#c8461f', align: 'center' });
  text(ctx, 'serves: 1 image · prep: 3 kernels', 0, 200, { size: 34, weight: 700, family: 'mono', color: '#8a5a2a', align: 'center' });
  ctx.restore();
  steam(ctx, t, CX, 960);
  // three jars
  for (let i = 0; i < 3; i++) {
    const kk = easeOutBack(clamp((ph.local - 0.4 - i * 0.15) / 0.4));
    ctx.save(); ctx.translate(CX - 210 + i * 210, 1030); ctx.scale(kk, kk);
    rr(ctx, -62, -70, 124, 140, 24); ctx.fillStyle = TINTS[i]; ctx.globalAlpha = 0.9; ctx.fill(); ctx.globalAlpha = 1;
    rr(ctx, -50, -96, 100, 34, 10); ctx.fillStyle = CREAM; ctx.fill();
    text(ctx, `F${i + 1}`, 0, 14, { size: 58, weight: 800, family: 'display', color: BROWN, align: 'center', baseline: 'middle' });
    ctx.restore();
  }
}

function shotIngredients(ctx, t, env) {
  const ph = env.phase('ingredients');
  const kb = easeOutBack(clamp(env.cue('ingredients', 'image') / 0.5 + 0.3));
  ctx.save(); ctx.translate(CX, 480); ctx.scale(kb, kb);
  board(ctx, 0, 0, 480); photo(ctx, -240, -240, 480, base);
  ctx.restore();
  label(ctx, 'ingredient 1 · one huge image', CX, 810, { align: 'center', color: OR, size: 28, alpha: clamp(kb) });
  for (let i = 0; i < 3; i++) {
    const c = env.cue('ingredients', i === 0 ? 'three' : 'small') + (i === 0 ? 0 : 0);
    const k = easeOutBack(clamp((env.cue('ingredients', 'three') - i * 0.25) / 0.4));
    if (k <= 0) continue;
    ctx.save(); ctx.translate(CX - 290 + i * 290, 880 + (1 - k) * 60);
    ctx.globalAlpha = clamp(k);
    kcard(ctx, 0, 0, K3, 3, 54, TINTS[i], `F${i + 1}`);
    ctx.restore();
  }
}

function shotSlow(ctx, t, env) {
  const ph = env.phase('slow');
  const cs = [env.cue('slow', 'one'), env.cue('slow', 'two'), env.cue('slow', 'three')];
  const starts = [env.cue('slow', 'kernel'), env.cue('slow', 'two'), env.cue('slow', 'again') ];
  // three boards in a row pipeline
  const bx = [200, 540, 880], by = 520, S = 200;
  const T = [env.cue('slow', 'one') , nthWord(env, 'slow', 'whole', 1), nthWord(env, 'slow', 'again', 0)];
  for (let i = 0; i < 3; i++) {
    const a = easeOut(clamp((T[i] + 0.5) / 0.5)) ;
    const show = i === 0 ? 1 : (T[i] > -0.5 ? 1 : 0.18);
    ctx.save(); ctx.globalAlpha = show;
    board(ctx, bx[i], by, S);
    const sweep = clamp((T[i]) / 1.6);
    photo(ctx, bx[i] - S / 2, by - S / 2, S, STAGES[Math.min(3, i + (sweep >= 1 ? 1 : 0))], { sweep: T[i] > 0 && sweep < 1 ? sweep : -1, tint: TINTS[i] });
    label(ctx, `pass ${i + 1}`, bx[i], by + S / 2 + 90, { align: 'center', color: TINTS[i], size: 28 });
    ctx.restore();
    if (i < 2) {
      ctx.save(); ctx.globalAlpha = show; ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(bx[i] + S / 2 + 50, by); ctx.lineTo(bx[i + 1] - S / 2 - 50, by); ctx.stroke(); ctx.restore();
    }
  }
  // wasted-time bar
  const used = clamp((T[2] + 1) / 1.5);
  const msg = clamp(env.cue('slow', 'messy') / 0.4);
  const n = (T[0] > 0 ? 1 : 0) + (T[1] > 0 ? 1 : 0) + (T[2] > 0 ? 1 : 0);
  pips(ctx, CX - 70, 900, n, 3, TINTS);
  label(ctx, 'full passes over the image', CX, 970, { align: 'center', color: DARK.dim, size: 26 });
  if (msg > 0) glow(ctx, '#ff5a4d', 20, () => text(ctx, 'MESSY', CX, 1090, { size: 110, weight: 800, family: 'display', color: '#ff7058', align: 'center', alpha: msg }));
  label(ctx, '+ 2 intermediate copies', CX, 1140, { align: 'center', color: '#ff9a8a', size: 28, alpha: clamp(env.cue('slow', 'full') / 0.5) });
}
function nthWord(env, key, needle, n = 0) {
  const b = env.beats.find((x) => x.key === key);
  if (!b) return -1;
  const hits = b.words.filter((w) => w.w.toLowerCase().replace(/[^a-z0-9]/g, '').includes(needle));
  return hits[n] ? env.t - hits[n].s : -1;
}

function shotSecret(ctx, t, env) {
  const ph = env.phase('secret');
  const push = easeInOut(clamp(ph.local / 0.8));
  ctx.save(); ctx.globalAlpha = lerp(1, 0.4, push);
  const bs = lerp(340, 130, push), by = lerp(560, 330, push), bx = lerp(CX, 880, push);
  board(ctx, bx, by, bs); photo(ctx, bx - bs / 2, by - bs / 2, bs, base);
  ctx.restore();
  const bw = easeOutBack(clamp((ph.local - 0.4) / 0.6));
  ctx.save(); ctx.translate(CX, 840); ctx.scale(bw, bw); bowl(ctx, 0, 0, 230); ctx.restore();
  // kernels drop in
  for (let i = 0; i < 3; i++) {
    const c = env.cue('secret', 'mix') - i * 0.35;
    const p = easeInOut(clamp(c / 0.7));
    const sx = CX - 330 + i * 330, sy = 400;
    const x = lerp(sx, CX + (i - 1) * 40, p), y = lerp(sy, 830 + (i - 1) * 20, p);
    ctx.save(); ctx.translate(x, y); ctx.scale(lerp(1, 0.5, p), lerp(1, 0.5, p)); ctx.globalAlpha = clamp((ph.local - 0.3) / 0.3) * (1 - clamp((p - 0.8) * 5));
    kcard(ctx, 0, -70, K3, 3, 46, TINTS[i], `F${i + 1}`);
    ctx.restore();
  }
  const rb = easeOutBack(clamp(ph.local / 0.5));
  ctx.save(); ctx.translate(CX - 90, 200); ctx.rotate(-0.03); ctx.scale(rb, rb);
  rr(ctx, -330, -50, 660, 100, 16); ctx.fillStyle = '#c8461f'; ctx.fill();
  text(ctx, "CHEF'S SECRET", 0, 18, { size: 60, weight: 800, family: 'display', color: CREAM, align: 'center', letterSpacing: 5 });
  ctx.restore();
  steam(ctx, t, CX, 780);
}

function row1d(ctx, y, a, b, r, p, cs = 80) {
  const w = (n) => n * cs + (n - 1) * 8;
  const total = w(a.length) + w(b.length) + w(r.length) + 3 * 82;
  let x = CX - total / 2;
  const draw = (vals, colour, alpha) => {
    vals.forEach((v, i) => {
      ctx.save(); ctx.globalAlpha = alpha;
      rr(ctx, x + i * (cs + 8), y, cs, cs, 14); ctx.fillStyle = colour; ctx.fill();
      text(ctx, `${v}`, x + i * (cs + 8) + cs / 2, y + cs / 2 + 2, { size: cs * 0.55, weight: 800, family: 'mono', color: BROWN, align: 'center', baseline: 'middle' });
      ctx.restore();
    });
    x += w(vals.length);
  };
  draw(a, CREAM, 1);
  text(ctx, '*', x + 41, y + cs / 2 + 6, { size: 60, weight: 800, family: 'display', color: OR, align: 'center', baseline: 'middle' }); x += 82;
  draw(b, TINTS[1], 1);
  text(ctx, '=', x + 41, y + cs / 2 + 6, { size: 60, weight: 800, family: 'display', color: OR, align: 'center', baseline: 'middle', alpha: p }); x += 82;
  draw(r, OR, easeOut(clamp(p)));
}

function shotMix(ctx, t, env) {
  const ph = env.phase('mix');
  bowl(ctx, CX, 1050, 0, 0);
  label(ctx, 'one dimension', CX, 290, { align: 'center', color: OR, size: 28, spacing: 8 });
  const p1 = clamp(env.cue('mix', 'one') > 0 ? (env.cue('mix', 'makes') + 0.4) / 0.6 : 0);
  row1d(ctx, 380, [1, 1], [1, 1], [1, 2, 1], p1);
  const p2 = clamp((env.cue('mix', 'third') + 0.1) / 0.5);
  if (p2 > 0) {
    ctx.save(); ctx.globalAlpha = p2;
    row1d(ctx, 680, [1, 2, 1], [1, 1], [1, 3, 3, 1], clamp((nthWord(env, 'mix', 'three', 0) + 0.2) / 0.6));
    ctx.restore();
  }
  const pk = clamp(env.cue('mix', 'three') / 0.5);
  if (pk > 0) { glow(ctx, OR, 20, () => label(ctx, "pascal's triangle", CX, 900, { align: 'center', color: OR, size: 30, alpha: pk, spacing: 5 })); }
  const sum = clamp((nthWord(env, 'mix', 'three', 0) + 0.8) / 0.4);
  if (sum > 0) label(ctx, 'sum 2 × 2 × 2 = 8', CX, 960, { align: 'center', color: DARK.dim, size: 26, alpha: sum });
}

function shotGrow(ctx, t, env) {
  const ph = env.phase('grow');
  const cs = 64;
  for (let i = 0; i < 3; i++) {
    const k = easeOutBack(clamp((ph.local - 0.2 - i * 0.25) / 0.4));
    if (k <= 0) continue;
    ctx.save(); ctx.translate(180 + i * 360, 250); ctx.scale(k, k);
    kcard(ctx, 0, 0, K3, 3, cs * 0.55, TINTS[i], `F${i + 1}`, 1);
    ctx.restore();
    if (i < 2) text(ctx, '*', 360 + i * 360, 360, { size: 60, weight: 800, family: 'display', color: OR, align: 'center', baseline: 'middle', alpha: clamp(k) });
  }
  const g = easeOut(clamp(env.cue('grow', 'melt') / 0.8));
  if (g > 0) {
    const row = [1, 3, 6, 7, 6, 3, 1];
    const s = 62, x0 = CX - (7 * s) / 2, y0 = 560;
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
      const v = (row[r] * row[c]) / 49;
      ctx.save(); ctx.globalAlpha = g;
      rr(ctx, x0 + c * s + 2, y0 + r * s + 2, s - 4, s - 4, 8);
      ctx.fillStyle = `rgba(255,${Math.round(lerp(120, 200, v))},${Math.round(lerp(70, 60, v))},${0.18 + 0.82 * v})`; ctx.fill();
      ctx.restore();
    }
    glow(ctx, OR, 30, () => label(ctx, '7 × 7', CX, y0 - 22, { align: 'center', color: OR, size: 40, alpha: g, spacing: 8 }));
    label(ctx, '3 + 3 + 3 − 2 = 7', CX, y0 + 7 * s + 54, { align: 'center', color: DARK.dim, size: 28, alpha: g });
  }
}

function shotLaw(ctx, t, env) {
  const ph = env.phase('law');
  label(ctx, 'associativity', CX, 270, { align: 'center', color: OR, size: 32, spacing: 8 });
  const move = easeInOut(clamp(env.cue('law', 'move') / 1.2));
  // expression  ((I ∗ F1) ∗ F2) ∗ F3   →   I ∗ (F1 ∗ F2 ∗ F3)
  glass(ctx, 70, 360, 940, 300, { accent: 'amber', rim: 0.4 });
  const a = 1 - move;
  text(ctx, '( ( I ∗ F1 ) ∗ F2 ) ∗ F3', CX, 520, { size: 62, weight: 800, family: 'mono', color: DARK.ink, align: 'center', alpha: a });
  text(ctx, 'I  ∗  ( F1 ∗ F2 ∗ F3 )', CX, 520, { size: 62, weight: 800, family: 'mono', color: OR, align: 'center', alpha: move });
  label(ctx, move < 0.5 ? 'image touched three times' : 'image touched once', CX, 600, { align: 'center', color: move < 0.5 ? '#ff9a8a' : SAGE, size: 28 });
  // brackets glyph demo
  const k = clamp(env.cue('law', 'brackets') / 0.4);
  if (k > 0) {
    glow(ctx, OR, 30, () => text(ctx, '( )', CX + Math.sin(t * 3) * 14 * (1 - move), 880, { size: 220, weight: 800, family: 'display', color: OR, align: 'center', baseline: 'middle', alpha: k }));
  }
  const k2 = clamp(env.cue('law', 'change') / 0.4);
  if (k2 > 0) text(ctx, 'same dish', CX, 1100, { size: 72, weight: 800, family: 'display', color: CREAM, align: 'center', alpha: k2 });
}

function shotPour(ctx, t, env) {
  const ph = env.phase('pour');
  const pr = clamp(env.cue('pour', 'pour') / 1.8);
  board(ctx, CX, 640, 520);
  photo(ctx, CX - 260, 380, 520, pr < 1 ? STAGES[0] : P3, { sweep: pr > 0 && pr < 1 ? pr : -1, tint: OR });
  // fused kernel bowl on top-left
  bowl(ctx, 190, 220, 100); text(ctx, '7×7', 190, 226, { size: 44, weight: 800, family: 'display', color: BROWN, align: 'center', baseline: 'middle' });
  // pour stream
  if (pr > 0 && pr < 1) { ctx.strokeStyle = 'rgba(255,176,74,0.7)'; ctx.lineWidth = 10; ctx.setLineDash([16, 12]); ctx.lineDashOffset = -t * 90; ctx.beginPath(); ctx.moveTo(250, 290); ctx.quadraticCurveTo(CX - 100, 300, CX - 260 + pr * 520, 380); ctx.stroke(); ctx.setLineDash([]); }
  const one = clamp(env.cue('pour', 'one') / 0.4);
  pips(ctx, CX, 1010, pr >= 1 ? 1 : 0, 1, [OR]);
  label(ctx, '1 pass · 0 intermediate copies', CX, 1085, { align: 'center', color: SAGE, size: 28, alpha: clamp(pr) });
}

function shotReuse(ctx, t, env) {
  const ph = env.phase('reuse');
  bowl(ctx, CX, 330, 130, easeOut(clamp(ph.local / 0.4)));
  text(ctx, '7×7', CX, 336, { size: 70, weight: 800, family: 'display', color: BROWN, align: 'center', baseline: 'middle' });
  for (let i = 0; i < 5; i++) {
    const k = easeOutBack(clamp((env.cue('reuse', 'reuse') - 0.15 * i) / 0.4));
    if (k <= 0) continue;
    const x = 170 + i * 185, y = 760;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    board(ctx, 0, 0, 120); photo(ctx, -60, -60, 120, i % 2 ? P3 : base, { alpha: 1 });
    ctx.restore();
    ctx.save(); ctx.globalAlpha = k * 0.6; ctx.strokeStyle = OR; ctx.lineWidth = 4; ctx.setLineDash([10, 10]); ctx.beginPath(); ctx.moveTo(CX, 460); ctx.lineTo(x, y - 110); ctx.stroke(); ctx.restore();
  }
  label(ctx, 'mix once · cook everything', CX, 1000, { align: 'center', color: OR, size: 32, spacing: 4, alpha: clamp(env.cue('reuse', 'every') / 0.4) });
}

function shotTaste(ctx, t, env) {
  const ph = env.phase('taste');
  // two plates: three passes vs fused
  for (const [cx, data, name, col] of [[290, P3, 'three passes', TINTS[0]], [790, P3, 'fused, one pass', OR]]) {
    ctx.save(); ctx.beginPath(); ctx.arc(cx, 520, 220, 0, Math.PI * 2); ctx.fillStyle = '#ece3d3'; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = col; ctx.stroke(); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.arc(cx, 520, 190, 0, Math.PI * 2); ctx.clip(); photo(ctx, cx - 170, 350, 340, data); ctx.restore();
    label(ctx, name, cx, 800, { align: 'center', color: col, size: 28 });
  }
  const eq = easeOutBack(clamp(env.cue('taste', 'same') / 0.4));
  glow(ctx, SAGE, 30, () => text(ctx, '=', CX, 520, { size: 150 * Math.max(eq, 0.01), weight: 800, family: 'display', color: SAGE, align: 'center', baseline: 'middle', alpha: clamp(eq) }));
  const lock = clamp(env.cue('taste', 'combine') / 0.5);
  if (lock > 0) {
    ctx.save(); ctx.globalAlpha = lock; ctx.translate(CX, 1000);
    rr(ctx, -440, -80, 880, 200, 24); ctx.fillStyle = CREAM; ctx.fill();
    text(ctx, 'COMBINE FIRST.', 0, 0, { size: 70, weight: 800, family: 'display', color: BROWN, align: 'center' });
    text(ctx, 'TOUCH THE IMAGE ONCE.', 0, 80, { size: 58, weight: 800, family: 'display', color: '#c8461f', align: 'center' });
    ctx.restore();
  }
  steam(ctx, t, 290, 340); steam(ctx, t + 0.4, 790, 340);
}

const SHOTS = { intro: shotIntro, ingredients: shotIngredients, slow: shotSlow, secret: shotSecret, mix: shotMix, grow: shotGrow, law: shotLaw, pour: shotPour, reuse: shotReuse, taste: shotTaste };

export default defineVideo({
  id: 4,
  accent: 'amber',
  backdrop: false,
  draw(ctx, t, env) {
    counter(ctx, t);
    particles(ctx, t, { n: 22, colour: '#ffd7a0', alpha: 0.14, speed: 7, size: 2.5 });
    (SHOTS[env.key] || shotTaste)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.25) * 0.5, { kind: 'flash', colour: '#2a1608' });
    vignette(ctx, 0.7);
    grain(ctx, t, 0.05);
  },
});
