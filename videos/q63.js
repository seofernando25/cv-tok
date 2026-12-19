// Q63 · "Develop the gradient" — format: darkroom. Red safelight, film strips; frames develop from negative to positive.
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rr, text, label, glow, grain, vignette, rng } from '../lib/kit.js';

const CX = W / 2;
const INK = '#ffe9de';
const DIM = '#b5766a';
const HOT = '#ff8a5c';
const GOLD = '#ffc27a';
const FILM = '#210707';

const XS = [2, 1, 3, 0, 1, 2];
const K = [1, 2, -1];
const D = [1, -1, 2, 1];
const Y = D.map((_, i) => K.reduce((s, k, u) => s + k * XS[i + u], 0));
const DK = K.map((_, u) => D.reduce((s, d, i) => s + d * XS[i + u], 0));
const DB = D.reduce((a, b) => a + b, 0);
const DX = XS.map((_, m) => D.reduce((s, d, i) => (m - i >= 0 && m - i < 3 ? s + d * K[m - i] : s), 0));
const sg = (n) => (n < 0 ? `−${-n}` : `${n}`);

const PX = 118;
const col = (c) => CX + (c - 3.5) * PX;

function paintBg(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2b0508');
  g.addColorStop(0.5, '#170305');
  g.addColorStop(1, '#0a0102');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // safelight bloom
  const l = ctx.createRadialGradient(W - 120, 90, 10, W - 120, 90, 900);
  l.addColorStop(0, 'rgba(255,60,40,0.42)'); l.addColorStop(0.4, 'rgba(255,40,30,0.12)'); l.addColorStop(1, 'rgba(255,40,30,0)');
  ctx.fillStyle = l; ctx.fillRect(0, 0, W, 1500);
  ctx.save();
  ctx.fillStyle = '#ff5030'; ctx.globalAlpha = 0.9;
  ctx.beginPath(); ctx.arc(W - 120, 90, 26, 0, 7); ctx.fill();
  ctx.restore();
}

function frame(ctx, cx, cy, val, { dev = 1, hot = false, neg = true, size = 52 } = {}) {
  const w = 104, h = 104;
  ctx.save();
  ctx.translate(cx, cy);
  const d = clamp(dev);
  // negative: dark window, light numbers; positive: warm window, dark numbers
  ctx.fillStyle = d < 0.5 ? `rgba(${lerp(70, 40, d * 2)},12,12,1)` : `rgb(${Math.round(lerp(40, 255, (d - 0.5) * 2))},${Math.round(lerp(12, 140, (d - 0.5) * 2))},${Math.round(lerp(12, 90, (d - 0.5) * 2))})`;
  rr(ctx, -w / 2, -h / 2, w, h, 8); ctx.fill();
  ctx.lineWidth = hot ? 6 : 2; ctx.strokeStyle = hot ? GOLD : 'rgba(255,120,100,0.3)'; ctx.stroke();
  if (val !== null) {
    const pos = d >= 0.5;
    text(ctx, sg(val), 0, 4, { size, weight: 800, family: 'mono', color: pos ? '#3b0a06' : '#ff9a85', align: 'center', baseline: 'middle', alpha: 0.35 + 0.65 * Math.abs(d - 0.5) * 2 });
  }
  ctx.restore();
}

/** A film strip: frames at columns (fractional allowed). items: [{c, v, dev, hot}] */
function strip(ctx, y, items, { name = '', c0 = null, c1 = null, alpha = 1, nameX = 72 } = {}) {
  if (!items.length) return;
  const a = c0 ?? Math.min(...items.map((i) => i.c));
  const b = c1 ?? Math.max(...items.map((i) => i.c));
  ctx.save();
  ctx.globalAlpha *= alpha;
  const x0 = col(a) - PX * 0.62, x1 = col(b) + PX * 0.62;
  ctx.fillStyle = FILM; rr(ctx, x0, y - 78, x1 - x0, 156, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,90,70,0.28)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#080102';
  for (let x = x0 + 14; x < x1 - 8; x += 26) { ctx.fillRect(x, y - 71, 12, 10); ctx.fillRect(x, y + 61, 12, 10); }
  items.forEach((it) => frame(ctx, col(it.c), y, it.v, { dev: it.dev ?? 1, hot: !!it.hot }));
  if (name) text(ctx, name, x0, y - 96, { size: 38, weight: 700, family: 'mono', color: DIM });
  ctx.restore();
}

function tray(ctx, t, y, h = 190) {
  ctx.save();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(130,20,20,0.7)'); g.addColorStop(1, 'rgba(60,6,8,0.9)');
  ctx.fillStyle = g; rr(ctx, 80, y, W - 160, h, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(255,120,100,0.35)'; ctx.lineWidth = 4; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,140,120,0.12)'; ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    for (let x = 110; x < W - 110; x += 16) { const yy = y + 36 + i * 34 + Math.sin(x * 0.02 + t * 1.4 + i) * 5; if (x === 110) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); }
    ctx.stroke();
  }
  ctx.restore();
}

function eq(ctx, str, y = 985, colour = GOLD, alpha = 1) {
  text(ctx, str, CX, y, { size: 46, weight: 800, family: 'mono', color: colour, align: 'center', alpha });
}

function hanging(ctx, t, n, develop, seed) {
  const r = rng(seed);
  ctx.save();
  ctx.strokeStyle = '#6b3b32'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, 250); ctx.quadraticCurveTo(CX, 300, W, 240); ctx.stroke();
  ctx.restore();
  for (let s = 0; s < n; s++) {
    const x = 180 + s * 360 / (n - 1 || 1) * (n > 1 ? (700 / 360) : 0) + (n === 1 ? 360 : 0);
    const sway = Math.sin(t * 1.1 + s * 1.7) * 0.03;
    ctx.save(); ctx.translate(x, 275); ctx.rotate(sway);
    ctx.fillStyle = '#d7a05a'; ctx.fillRect(-10, -14, 20, 30);
    for (let f = 0; f < 4; f++) {
      const v = Math.round(r() * 8 - 3);
      ctx.fillStyle = FILM; ctx.fillRect(-62, 20 + f * 140, 124, 140);
      ctx.fillStyle = '#080102';
      for (let k = 0; k < 4; k++) { ctx.fillRect(-56, 30 + f * 140 + k * 32, 10, 12); ctx.fillRect(46, 30 + f * 140 + k * 32, 10, 12); }
      const dv = clamp(develop * 5 - (f * 0.7 + s * 0.5) + 0.5);
      ctx.save(); ctx.translate(0, 90 + f * 140); ctx.scale(0.85, 0.85);
      frame(ctx, 0, 0, v, { dev: dv, size: 56 });
      ctx.restore();
    }
    ctx.restore();
  }
}

function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  hanging(ctx, t, 3, clamp(ph.local / 3.2), 7);
  const k = clamp(ph.local / 0.6);
  glow(ctx, '#ff5a3c', 26, () => text(ctx, 'DEVELOP', CX, 990, { size: 120, weight: 800, family: 'display', color: INK, align: 'center', alpha: k }));
  text(ctx, 'THE GRADIENT', CX, 1100, { size: 70, weight: 800, family: 'display', color: GOLD, align: 'center', alpha: clamp((ph.local - 1.4) / 0.6) });
}

function shotForward(ctx, t, env) {
  const ph = env.phase('forward');
  const pos = (ph.local - 0.7) / 1.25;
  const i = clamp(Math.floor(pos), 0, 3);
  const f = easeInOut(clamp(pos - i + 0.0));
  const cur = pos < 0 ? 0 : i;
  const kc = lerp(1 + (pos < 0 ? 0 : Math.max(0, i - 1 + 0)), 1 + i, 1);
  strip(ctx, 330, XS.map((v, j) => ({ c: 1 + j, v, hot: j >= cur && j < cur + 3 && pos >= 0 })), { name: 'x · input' });
  strip(ctx, 570, K.map((v, u) => ({ c: 1 + cur + u, v, hot: true })), { name: 'K · kernel', c0: 1 + cur, c1: 3 + cur });
  tray(ctx, t, 740, 200);
  strip(ctx, 840, Y.map((v, j) => ({ c: 2 + j, v, dev: pos < 0 ? 0 : j < cur ? 1 : j === cur ? clamp((pos - cur) * 2.5) : 0 })), { c0: 2, c1: 5, name: 'y · print' });
  if (pos >= 0) {
    const j = cur;
    eq(ctx, `y${j} = ${K.map((k, u) => `${sg(k)}×${sg(XS[j + u])}`).join(' + ')} = ${sg(Y[j])}`, 1040);
  }
}

function shotKernel(ctx, t, env) {
  const ph = env.phase('kernel');
  const t0 = 1.2, step = 2.5;
  const pos = (ph.local - t0) / step;
  const u = clamp(Math.floor(pos), 0, 2);
  const move = ph.local < t0 ? 0 : easeInOut(clamp((pos - u) * 3));
  const prev = Math.max(0, u - 1);
  const off = u === 0 ? 0 : lerp(prev, u, move);
  strip(ctx, 330, XS.map((v, j) => ({ c: 1 + j, v, hot: j >= Math.round(off) && j < Math.round(off) + 4 })), { name: 'x · input' });
  strip(ctx, 570, D.map((v, i) => ({ c: 1 + off + i, v, hot: true, dev: 0.15 })), { name: 'δ · error (the negative)', c0: 1 + off, c1: 4 + off });
  tray(ctx, t, 740, 200);
  strip(ctx, 840, DK.map((v, j) => ({ c: 2.5 + j, v, dev: j < u ? 1 : j === u ? clamp((pos - u - 0.45) * 1.8) : 0 })), { c0: 2.5, c1: 4.5, name: 'dK · kernel gradient' });
  if (ph.local > t0) {
    const parts = D.map((d, i) => `${sg(d)}×${sg(XS[i + u])}`).join(' + ');
    eq(ctx, `dK${u} = ${parts} = ${sg(DK[u])}`, 1040, GOLD, clamp((pos - u - 0.1) * 2));
  }
}

function shotBias(ctx, t, env) {
  const ph = env.phase('bias');
  const m = easeInOut(clamp((ph.local - 0.8) / 1.6));
  strip(ctx, 360, D.map((v, i) => ({ c: 2 + lerp(i, 1.5, m * 0.0) + 0, v, dev: 0.2 })), { name: 'δ · error', c0: 2, c1: 5 });
  tray(ctx, t, 640, 220);
  const dev = clamp((ph.local - 2.1) / 1.0);
  strip(ctx, 750, [{ c: 3.5, v: DB, dev }], { name: 'db · bias gradient', c0: 3.5, c1: 3.5 });
  if (m > 0) {
    D.forEach((d, i) => {
      ctx.save(); ctx.globalAlpha = m * (1 - dev * 0.6); ctx.strokeStyle = HOT; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(col(2 + i), 440); ctx.lineTo(lerp(col(2 + i), col(3.5), m), lerp(440, 660, m)); ctx.stroke(); ctx.restore();
    });
  }
  eq(ctx, `db = ${D.map(sg).join(' + ')} = ${sg(DB)}`, 1040, GOLD, clamp((ph.local - 1.6) / 0.6));
}

function shotInput(ctx, t, env) {
  const ph = env.phase('input');
  const fl = easeInOut(clamp((ph.local - 0.5) / 1.6));
  const sq = Math.cos(Math.PI * fl);
  const t0 = 2.6, step = 1.15;
  const pos = (ph.local - t0) / step;
  const m = clamp(Math.floor(pos), 0, 5);
  const mv = ph.local < t0 ? -2 : lerp(m - 1, m, easeInOut(clamp((pos - m) * 2.2)));
  strip(ctx, 300, D.map((v, i) => ({ c: 2 + i, v, dev: 0.2, hot: ph.local >= t0 && i + 2 >= m && i + 2 <= m + 2 })), { name: 'δ · error', c0: 2, c1: 5 });
  const start = ph.local < t0 ? 1 : mv;
  const mid = start + 1;
  strip(ctx, 520, K.map((v, u) => ({ c: mid + (u - 1) * sq, v, hot: true })), { name: fl < 0.5 ? 'K · kernel' : 'K flipped', c0: mid - 1, c1: mid + 1 });
  tray(ctx, t, 690, 200);
  strip(ctx, 790, DX.map((v, j) => ({ c: 1 + j, v, dev: ph.local < t0 ? 0 : j < m ? 1 : j === m ? clamp((pos - m - 0.4) * 2) : 0 })), { c0: 1, c1: 6, name: 'dx · input gradient' });
  if (ph.local >= t0) {
    const terms = [];
    for (let i = 0; i < 4; i++) if (m - i >= 0 && m - i < 3) terms.push(`${sg(D[i])}×${sg(K[m - i])}`);
    eq(ctx, `dx${m} = ${terms.join(' + ')} = ${sg(DX[m])}`, 1000, GOLD, clamp((pos - m + 0.2) * 2));
  }
}

function shotWhy(ctx, t, env) {
  const ph = env.phase('why');
  const m = 3;
  strip(ctx, 330, XS.map((v, j) => ({ c: 1 + j, v, hot: j === m, dev: j === m ? 1 : 0.55 })), { name: 'x · frame m = 3 is in the spotlight' });
  strip(ctx, 700, Y.map((v, j) => ({ c: 2 + j, v, dev: 0.6, hot: j >= 1 })), { c0: 2, c1: 5 });
  const labels = [['i = 1', 2], ['i = 2', 1], ['i = 3', 0]];
  labels.forEach(([lab, slot], n) => {
    const c = clamp((env.cue('why', 'goes') + 3.2 - n * 0.9 + (env.cue('why', 'goes') < 0 ? -9 : 0)) / 0.6);
    const kk = clamp((ph.local - 0.8 - n * 0.9) / 0.6);
    const j = 2 + (n + 1);
    ctx.save(); ctx.globalAlpha = kk; ctx.strokeStyle = HOT; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(col(1 + m), 410); ctx.lineTo(col(j), 620); ctx.stroke();
    ctx.restore();
    text(ctx, `K${slot}`, lerp(col(1 + m), col(j), 0.55) + (n - 1) * 42, 520, { size: 48, weight: 800, family: 'mono', color: GOLD, align: 'center', alpha: kk });
  });
  eq(ctx, 'slot  u = m − i', 920, GOLD, clamp((ph.local - 0.5) / 0.6));
  text(ctx, 'i up  →  slot down', CX, 1010, { size: 52, weight: 800, family: 'display', color: INK, align: 'center', alpha: clamp((env.cue('why', 'goes')) / 0.5) });
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  const rows = [
    ['dK', 'correlate the input', 'with the error', HOT, 'correlate'],
    ['dx', 'convolve the error', 'with the flipped kernel', GOLD, 'convolve'],
  ];
  rows.forEach(([big, a, b, c, cue], i) => {
    const k = easeOutBack(clamp((env.cue('lock', cue) + 0.4) / 0.5));
    if (i === 0 && ph.local < 0.2) return;
    ctx.save();
    ctx.translate(CX, 420 + i * 400); ctx.globalAlpha = clamp(k); ctx.scale(clamp(k, 0, 1.05), clamp(k, 0, 1.05));
    ctx.fillStyle = FILM; rr(ctx, -450, -150, 900, 300, 16); ctx.fill();
    ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#080102';
    for (let x = -430; x < 430; x += 40) { ctx.fillRect(x, -140, 18, 12); ctx.fillRect(x, 128, 18, 12); }
    glow(ctx, c, 24, () => text(ctx, big, -330, 18, { size: 150, weight: 800, family: 'display', color: c, align: 'center', baseline: 'middle' }));
    text(ctx, a, 110, -28, { size: 50, weight: 800, family: 'display', color: INK, align: 'center', baseline: 'middle', maxWidth: 560 });
    text(ctx, b, 110, 44, { size: 50, weight: 800, family: 'display', color: c, align: 'center', baseline: 'middle', maxWidth: 560 });
    ctx.restore();
  });
}

const SHOTS = { hook: shotHook, forward: shotForward, kernel: shotKernel, bias: shotBias, input: shotInput, why: shotWhy, lock: shotLock };

export default defineVideo({
  id: 63,
  accent: 'rose',
  backdrop: false,
  draw(ctx, t, env) {
    paintBg(ctx, t);
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    vignette(ctx, 0.7);
    grain(ctx, t, 0.07);
  },
});
