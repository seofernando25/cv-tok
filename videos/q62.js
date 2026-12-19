// Q62 · "Return to sender" — format: return-to-sender. Navy sorting hall, yellow ink; stamps do the maths.
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rr, text, label, glow, grain, vignette, rng } from '../lib/kit.js';

const CX = W / 2;
const YEL = '#ffc933';
const CREAM = '#f6ecd2';
const RED = '#ff5d4a';
const NAVY = '#101a3a';
const SKY = '#7fb2ff';

const X = [1, 2, 3, -1];
const D = [2, -1, 3];
const WM = [[1, 2, 0, -1], [0, 1, 2, 1], [2, 2, 1, 0]];
const DW = D.map((d) => X.map((x) => d * x));
const DX = X.map((_, j) => D.reduce((s, d, i) => s + d * WM[i][j], 0));
const sg = (n) => (n < 0 ? `−${-n}` : `${n}`);

const GX = (j) => 330 + j * 145;
const GY = (i) => 600 + i * 132;
const CW = 130, CH = 116;

function paintBg(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#16224d');
  g.addColorStop(0.55, '#0c1330');
  g.addColorStop(1, '#070b1c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // brick-bond sorting wall
  ctx.save();
  ctx.strokeStyle = 'rgba(127,178,255,0.06)'; ctx.lineWidth = 2;
  for (let r = 0; r < 24; r++) {
    const y = r * 80;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    for (let x = (r % 2) * 80; x < W; x += 160) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 80); ctx.stroke(); }
  }
  ctx.restore();
  // hanging lamp light
  const l = ctx.createRadialGradient(CX, 120, 20, CX, 520, 820);
  l.addColorStop(0, 'rgba(255,201,51,0.22)'); l.addColorStop(1, 'rgba(255,201,51,0)');
  ctx.fillStyle = l; ctx.fillRect(0, 0, W, 1300);
}

function belt(ctx, t, y, h = 90, dir = 1) {
  ctx.save();
  ctx.fillStyle = '#1b2447'; ctx.fillRect(40, y, W - 80, h);
  ctx.strokeStyle = 'rgba(255,201,51,0.5)'; ctx.lineWidth = 6; ctx.setLineDash([36, 28]); ctx.lineDashOffset = -dir * t * 90;
  ctx.beginPath(); ctx.moveTo(40, y + h / 2); ctx.lineTo(W - 40, y + h / 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#2a3563'; ctx.fillRect(40, y - 8, W - 80, 8); ctx.fillRect(40, y + h, W - 80, 8);
  ctx.restore();
}

function parcel(ctx, x, y, w, h, str, { fill = CREAM, ink = NAVY, size = 52, rot = 0, alpha = 1, scale = 1, tag = null } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale);
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 8;
  ctx.fillStyle = fill; rr(ctx, -w / 2, -h / 2, w, h, 12); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(16,26,58,0.35)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(0, h * 0.08); ctx.lineTo(w / 2, -h / 2); ctx.stroke();
  text(ctx, str, 0, h * 0.18, { size, weight: 800, family: 'mono', color: ink, align: 'center', baseline: 'middle' });
  if (tag) label(ctx, tag, 0, -h / 2 - 12, { align: 'center', color: fill, size: 32 });
  ctx.restore();
}

function stampMark(ctx, x, y, str, { r = 150, rot = -0.2, p = 1, colour = RED } = {}) {
  if (p <= 0) return;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot); const s = lerp(1.7, 1, easeOut(clamp(p * 2))); ctx.scale(s, s);
  ctx.globalAlpha = clamp(p * 3) * 0.95;
  ctx.strokeStyle = colour; ctx.lineWidth = 10;
  rr(ctx, -r * 2.1, -r * 0.62, r * 4.2, r * 1.24, 18); ctx.stroke();
  ctx.lineWidth = 4; rr(ctx, -r * 2.1 + 14, -r * 0.62 + 14, r * 4.2 - 28, r * 1.24 - 28, 10); ctx.stroke();
  text(ctx, str, 0, 0, { size: Math.min(84, r * 0.46), weight: 800, family: 'display', color: colour, align: 'center', baseline: 'middle', letterSpacing: 2 });
  ctx.restore();
}

function headers(ctx, show, hot = -1) {
  X.forEach((x, j) => parcel(ctx, GX(j), 440, 118, 84, sg(x), { alpha: show, size: 46, fill: SKY, tag: `x${j + 1}` }));
  const ys = 0;
}

function grid(ctx, mode, p, extra = {}) {
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) {
    const x = GX(j), y = GY(i);
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.fillStyle = '#1a2551'; rr(ctx, x - CW / 2, y - CH / 2, CW, CH, 10); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = extra.hotCol === j ? YEL : '#3b4a8c'; ctx.stroke();
    if (mode === 'W') text(ctx, sg(WM[i][j]), x, y + 4, { size: 54, weight: 800, family: 'mono', color: '#b5c6ff', align: 'center', baseline: 'middle' });
    ctx.restore();
  }
}

function deltas(ctx, xs, a = 1) {
  D.forEach((d, i) => parcel(ctx, xs(i), GY(i), 130, 96, sg(d), { size: 56, alpha: a, tag: `δ${i + 1}` }));
}

function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  belt(ctx, t, 1100, 70);
  const k = easeOutBack(clamp(ph.local / 0.5));
  parcel(ctx, CX, 620, 700, 440, '', { scale: k, rot: -0.04 });
  ctx.save(); ctx.translate(CX, 620); ctx.rotate(-0.04); ctx.scale(k, k);
  text(ctx, 'ERROR', 0, -40, { size: 150, weight: 800, family: 'display', color: NAVY, align: 'center', baseline: 'middle' });
  text(ctx, 'dL/dy · from the layer above', 0, 80, { size: 36, weight: 700, family: 'mono', color: '#2a3563', align: 'center', baseline: 'middle' });
  ctx.restore();
  stampMark(ctx, CX + 30, 700, 'RETURN TO SENDER', { r: 150, rot: -0.2, p: clamp((ph.local - 0.8) / 0.5) });
  // postmark rings
  ctx.save(); ctx.strokeStyle = 'rgba(255,201,51,0.5)'; ctx.lineWidth = 5;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(190, 300, 60 + i * 0, 0, 7); ctx.stroke(); }
  ctx.restore();
}

function shotArrive(ctx, t, env) {
  const ph = env.phase('arrive');
  belt(ctx, t, 1100, 70);
  grid(ctx, 'W', clamp(ph.local / 0.6));
  headers(ctx, clamp(ph.local / 0.6));
  deltas(ctx, (i) => lerp(-100, 130, easeOut(clamp((ph.local - 0.3 - i * 0.5) / 1.0))));
  text(ctx, 'W · the pigeonholes', CX + 40, 1040, { size: 40, weight: 700, family: 'mono', color: '#8fa4ff', align: 'center', alpha: clamp(ph.local) });
}

function shotStamp(ctx, t, env) {
  const ph = env.phase('stamp');
  belt(ctx, t, 1100, 70);
  grid(ctx, 'none', 1);
  headers(ctx, 1);
  deltas(ctx, () => 130);
  const t0 = Math.max(0, env.cue('stamp', 'stamp'));
  const start = env.cue('stamp', 'stamp') < 0 ? 9999 : 0;
  for (let k = 0; k < 12; k++) {
    const i = Math.floor(k / 4), j = k % 4;
    const age = ph.local - (0.5 + k * 0.42);
    if (age < 0) continue;
    const pop = easeOut(clamp(age / 0.16));
    const x = GX(j), y = GY(i);
    ctx.save(); ctx.translate(x, y);
    ctx.scale(1 + 0.5 * (1 - pop), 1 + 0.5 * (1 - pop));
    ctx.fillStyle = YEL; rr(ctx, -CW / 2, -CH / 2, CW, CH, 10); ctx.fill();
    text(ctx, sg(DW[i][j]), 0, 4, { size: 58, weight: 800, family: 'mono', color: NAVY, align: 'center', baseline: 'middle' });
    ctx.restore();
    if (age < 0.4) { ctx.save(); ctx.globalAlpha = 0.6 * (1 - age / 0.4); ctx.strokeStyle = YEL; ctx.lineWidth = 6; rr(ctx, x - CW / 2 - age * 60, y - CH / 2 - age * 60, CW + age * 120, CH + age * 120, 16); ctx.stroke(); ctx.restore(); }
  }
  const k = Math.min(11, Math.max(0, Math.floor((ph.local - 0.5) / 0.42)));
  if (ph.local > 0.5) {
    const i = Math.floor(k / 4), j = k % 4;
    text(ctx, `δ${i + 1} × x${j + 1} = ${sg(D[i])} × ${sg(X[j])} = ${sg(DW[i][j])}`, CX, 990, { size: 44, weight: 800, family: 'mono', color: YEL, align: 'center' });
  }
  text(ctx, 'dL/dW = δ xᵀ', CX, 1060, { size: 52, weight: 800, family: 'mono', color: CREAM, align: 'center', alpha: clamp(ph.local - 1) });
}

function shotBias(ctx, t, env) {
  const ph = env.phase('bias');
  belt(ctx, t, 1100, 70);
  grid(ctx, 'none', 0.35);
  D.forEach((d, i) => {
    const k = easeInOut(clamp((ph.local - 0.4 - i * 0.25) / 1.4));
    const x = lerp(130, 880, k);
    parcel(ctx, x, GY(i), 130, 96, sg(d), { size: 56, tag: k > 0.95 ? `∂b${i + 1}` : `δ${i + 1}` });
    ctx.save(); ctx.strokeStyle = 'rgba(255,201,51,0.5)'; ctx.lineWidth = 4; ctx.setLineDash([18, 14]); ctx.lineDashOffset = -t * 50;
    ctx.beginPath(); ctx.moveTo(200, GY(i)); ctx.lineTo(820, GY(i)); ctx.stroke(); ctx.restore();
  });
  text(ctx, 'dL/db = δ', CX, 1060, { size: 56, weight: 800, family: 'mono', color: YEL, align: 'center', alpha: clamp(ph.local - 1) });
  text(ctx, 'b', 880, 440, { size: 70, weight: 800, family: 'display', color: CREAM, align: 'center' });
}

function shotBack(ctx, t, env) {
  const ph = env.phase('back');
  belt(ctx, t, 1100, 70, -1);
  const c = env.cue('back', 'transposed');
  const step = c < 0 ? -1 : Math.min(3, Math.floor(c / 0.95));
  grid(ctx, 'W', 1, { hotCol: step });
  deltas(ctx, () => 130);
  X.forEach((_, j) => parcel(ctx, GX(j), 440, 118, 84, '?', { size: 46, fill: '#2a3563', ink: '#8fa4ff', alpha: 0.9 }));
  for (let j = 0; j <= step; j++) {
    const age = c - j * 0.95;
    const k = easeOut(clamp(age / 0.5));
    parcel(ctx, GX(j), lerp(440, 440, k), 118, 84, sg(DX[j]), { size: 46, fill: YEL, scale: 1 + 0.2 * (1 - k), tag: `∂x${j + 1}` });
  }
  if (step >= 0) {
    const j = step;
    const parts = D.map((d, i) => `${sg(D[i])}·${sg(WM[i][j])}`).join(' + ');
    text(ctx, `${parts} = ${sg(DX[j])}`, CX, 990, { size: 44, weight: 800, family: 'mono', color: YEL, align: 'center' });
  }
  text(ctx, 'dL/dx = Wᵀ δ', CX, 1060, { size: 52, weight: 800, family: 'mono', color: CREAM, align: 'center', alpha: clamp(ph.local / 0.5) });
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  belt(ctx, t, 1100, 70);
  const a = easeOutBack(clamp(ph.local / 0.5));
  const b = easeOutBack(clamp(env.cue('lock', 'input') / 0.5 + 0.2));
  const row = (y, k, str, sub, col) => {
    ctx.save(); ctx.translate(CX, y); ctx.scale(k, k);
    ctx.fillStyle = col; rr(ctx, -440, -150, 880, 300, 20); ctx.fill();
    text(ctx, str, 0, -30, { size: 60, weight: 800, family: 'display', color: NAVY, align: 'center', baseline: 'middle' });
    text(ctx, sub, 0, 70, { size: 50, weight: 800, family: 'mono', color: '#2a3563', align: 'center', baseline: 'middle' });
    ctx.restore();
  };
  row(420, a, 'WEIGHTS: ERROR × INPUT', 'dL/dW = δ xᵀ', YEL);
  row(790, clamp(b, 0, 1.2), 'INPUT: ERROR, SENT BACK', 'dL/dx = Wᵀ δ', CREAM);
  stampMark(ctx, 700, 1010, 'RETURNED', { r: 120, rot: -0.12, p: clamp((ph.local - 1.6) / 0.5) });
}

const SHOTS = { hook: shotHook, arrive: shotArrive, stamp: shotStamp, bias: shotBias, back: shotBack, lock: shotLock };

export default defineVideo({
  id: 62,
  accent: 'amber',
  backdrop: false,
  draw(ctx, t, env) {
    paintBg(ctx, t);
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    vignette(ctx, 0.5);
    grain(ctx, t, 0.04);
  },
});
