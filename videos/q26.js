// Q26 · "Twenty Layers, Half Gone" — format: slow-mo-replay (speed indicator, trails, telestrator)
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut, rng,
  bigType, label, glass, glow, particles, grain, vignette, transition, rr, text, withAlpha,
} from '../lib/kit.js';

const CX = W / 2;
const AC = NEON.coral;
const TELE = NEON.amber;
const GOOD = NEON.teal;
const BAD = NEON.rose;
const N = 20;

function speedHUD(ctx, speed, replay, tag) {
  glass(ctx, 70, 140, 270, 84, { accent: replay ? 'coral' : null, r: 24 });
  text(ctx, speed, 205, 200, { size: 54, weight: 800, family: 'mono', color: replay ? AC : DARK.ink, align: 'center' });
  ctx.fillStyle = replay ? AC : '#ff3b3b'; ctx.beginPath(); ctx.arc(104, 182, 10, 0, 7); ctx.fill();
  if (replay) { label(ctx, 'REPLAY', W - 80, 190, { align: 'right', color: AC, size: 30 }); }
  else label(ctx, 'LIVE', W - 80, 190, { align: 'right', color: '#ff5b5b', size: 30 });
  if (tag) label(ctx, tag, CX, 270, { align: 'center', color: DARK.dim, size: 26 });
}

function scrub(ctx, p, y = 1120) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; rr(ctx, 90, y, 900, 10, 5); ctx.fill();
  ctx.fillStyle = AC; rr(ctx, 90, y, Math.max(10, 900 * p), 10, 5); ctx.fill();
  glow(ctx, AC, 14, () => { ctx.beginPath(); ctx.arc(90 + 900 * p, y + 5, 14, 0, 7); ctx.fill(); });
}

/** hand-drawn telestrator ellipse, p 0..1 */
function teleCircle(ctx, cx, cy, rx, ry, p, col = TELE) {
  if (p <= 0) return;
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.shadowColor = col; ctx.shadowBlur = 18;
  ctx.beginPath();
  const n = 60, end = clamp(p) * 1.12 * Math.PI * 2;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * end - Math.PI / 2;
    const w = 1 + 0.05 * Math.sin(a * 3 + 1) + i / n * 0.05;
    const x = cx + Math.cos(a) * rx * w, y = cy + Math.sin(a) * ry * w;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.stroke(); ctx.restore();
}
function teleArrow(ctx, x0, y0, x1, y1, p, col = TELE) {
  if (p <= 0) return;
  const k = clamp(p), x = lerp(x0, x1, k), y = lerp(y0, y1, k);
  ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.shadowColor = col; ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke();
  if (k > 0.85) { const a = Math.atan2(y1 - y0, x1 - x0); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - 36 * Math.cos(a - 0.45), y1 - 36 * Math.sin(a - 0.45)); ctx.lineTo(x1 - 36 * Math.cos(a + 0.45), y1 - 36 * Math.sin(a + 0.45)); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}

/** Bell curve centred at cx; sigma in px; relu k 0..1 folds the negative half onto zero. */
function bell(ctx, cx, base, sigma, hgt, { relu = 0, colour = GOOD, alpha = 1, unit = 1 } = {}) {
  const span = sigma * 3.2;
  ctx.save(); ctx.globalAlpha *= alpha;
  const f = (x) => Math.exp(-(x * x) / (2 * sigma * sigma));
  // positive side
  ctx.beginPath(); ctx.moveTo(cx, base);
  for (let x = 0; x <= span; x += 6) ctx.lineTo(cx + x, base - hgt * f(x));
  ctx.lineTo(cx + span, base); ctx.closePath();
  ctx.fillStyle = withAlpha(colour, 0.35); ctx.fill(); ctx.strokeStyle = colour; ctx.lineWidth = 5; ctx.stroke();
  // negative side fades/flattens
  ctx.beginPath(); ctx.moveTo(cx, base);
  for (let x = 0; x >= -span; x -= 6) ctx.lineTo(cx + x, base - hgt * f(x) * (1 - relu));
  ctx.lineTo(cx - span, base); ctx.closePath();
  ctx.fillStyle = withAlpha(BAD, 0.35 * (1 - relu * 0.6)); ctx.fill(); ctx.strokeStyle = withAlpha(BAD, 1 - relu * 0.7); ctx.lineWidth = 5; ctx.stroke();
  // spike at zero holding the piled-up mass
  if (relu > 0) { glow(ctx, TELE, 18, () => { ctx.fillStyle = TELE; rr(ctx, cx - 7, base - hgt * 0.95 * relu * 0.9, 14, hgt * 0.95 * relu * 0.9, 6); ctx.fill(); }); }
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - span - 30, base); ctx.lineTo(cx + span + 30, base); ctx.stroke();
  ctx.restore();
}

const R = rng(11);
const SAMPLES = Array.from({ length: 70 }, () => { let u = R() || 0.5, v = R(); return Math.sqrt(-2 * Math.log(u || 0.01)) * Math.cos(2 * Math.PI * v); });

function dots(ctx, cx, y, sigma, relu, t) {
  SAMPLES.forEach((z, i) => {
    const x0 = cx + z * sigma, neg = z < 0;
    const x = neg ? lerp(x0, cx, easeInOut(relu)) : x0;
    const yy = y + (i % 5) * 20 + Math.sin(t * 1.2 + i) * 3;
    ctx.fillStyle = neg ? withAlpha(lerp(0, 1, 1 - relu) > 0.5 ? BAD : TELE, 0.95) : withAlpha(GOOD, 0.95);
    ctx.beginPath(); ctx.arc(x, yy, 9, 0, 7); ctx.fill();
  });
}

const std = (l) => Math.pow(2, -l / 2);

function barsRow(ctx, y, base, fn, head, colour, hMax = 170) {
  const x0 = 100, step = 44;
  for (let l = 0; l < N; l++) {
    const reach = clamp(head - l);   // pulse reached this layer
    if (reach <= 0) { rr(ctx, x0 + l * step, base - 6, 30, 6, 3); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill(); continue; }
    const h = Math.max(6, hMax * fn(l)) * easeOut(reach);
    const flash = clamp(1 - (head - l) * 0.35);
    ctx.save(); if (flash > 0.2) { ctx.shadowColor = colour; ctx.shadowBlur = 24 * flash; }
    rr(ctx, x0 + l * step, base - h, 30, h, 6); ctx.fillStyle = withAlpha(colour, 0.5 + 0.5 * flash); ctx.fill(); ctx.restore();
  }
}

function shotRealTime(ctx, t, env) {
  const ph = env.phase('real-time');
  speedHUD(ctx, '1×', false, 'FORWARD PASS · 20 ReLU LAYERS · XAVIER INIT');
  const head = clamp((ph.local - 0.3) / 1.2) * (N + 1);
  barsRow(ctx, 0, 840, std, head, AC, 400);
  // motion trail blur of the pulse
  const hx = 100 + head * 44;
  if (head < N) { const g = ctx.createLinearGradient(hx - 260, 0, hx, 0); g.addColorStop(0, withAlpha(AC, 0)); g.addColorStop(1, withAlpha(AC, 0.35)); ctx.fillStyle = g; ctx.fillRect(hx - 260, 440, 260, 400); }
  label(ctx, 'input', 100, 890, { size: 26, color: DARK.dim }); label(ctx, 'layer 20', 970, 890, { size: 26, color: DARK.dim, align: 'right' });
  const gone = clamp((ph.local - 1.7) / 0.5);
  bigType(ctx, 'SIGNAL: GONE', CX, 1030, { size: 96, p: gone, mode: 'scale', color: BAD, glowColor: BAD });
  scrub(ctx, clamp(ph.local / 2.4));
}

function shotReplay(ctx, t, env) {
  const ph = env.phase('replay');
  speedHUD(ctx, '0.25×', true, 'LAYER 1 · PRE-ACTIVATIONS');
  const base = 640, sig = 150;
  const k = easeOut(clamp(ph.local / 0.9));
  bell(ctx, CX, base, sig, 300 * k, { colour: GOOD });
  dots(ctx, CX, base + 70, sig, 0, t);
  const pos = clamp(env.cue('replay', 'positives') / 0.4), neg = clamp(env.cue('replay', 'negatives') / 0.4);
  label(ctx, 'positive', CX + 240, base - 25, { align: 'center', color: GOOD, size: 28, alpha: pos });
  label(ctx, 'negative', CX - 240, base - 25, { align: 'center', color: BAD, size: 28, alpha: neg });
  label(ctx, '0', CX, base + 52, { align: 'center', color: DARK.dim, size: 26 });
  scrub(ctx, 0.2 + 0.1 * clamp(ph.local / ph.dur));
}

function shotFreeze(ctx, t, env) {
  const ph = env.phase('freeze');
  speedHUD(ctx, 'PAUSED', true, 'FREEZE FRAME · RELU');
  const base = 640, sig = 150;
  const relu = easeInOut(clamp((env.cue('freeze', 'relu') + 0.2) / 1.2));
  bell(ctx, CX, base, sig, 300, { relu: env.cue('freeze', 'relu') > -0.2 ? relu : 0, colour: GOOD });
  dots(ctx, CX, base + 70, sig, env.cue('freeze', 'relu') > -0.2 ? relu : 0, t);
  teleCircle(ctx, CX - 190, base - 110, 210, 170, clamp(env.cue('freeze', 'negative') / 0.8));
  const z = clamp(env.cue('freeze', 'zero') / 0.5);
  if (z > 0) { ctx.save(); ctx.translate(CX + 10, base - 250); ctx.scale(easeOutBack(z), easeOutBack(z)); text(ctx, 'max(0, x)', 0, 0, { size: 76, weight: 800, family: 'mono', color: TELE, align: 'center' }); ctx.restore(); }
  teleArrow(ctx, CX - 80, base - 210, CX - 10, base - 150, clamp(env.cue('freeze', 'zero') / 0.5));
  const f = clamp(env.cue('freeze', 'half') / 0.5);
  bigType(ctx, 'HALF THE MASS: ZERO', CX, 1010, { size: 68, p: f, mode: 'rise', color: TELE, glowColor: TELE });
  scrub(ctx, 0.3);
}

function shotUltra(ctx, t, env) {
  const ph = env.phase('ultra-slow');
  speedHUD(ctx, '0.05×', true, 'VARIANCE · LAYER BY LAYER');
  const labels = ['1', '1/2', '1/4', '1/8'];
  const times = ['half', 'next', 'then', 'symmetric'];
  const w = 230, base = 640;
  for (let i = 0; i < 4; i++) {
    const cx = 190 + i * 232;
    const c = i === 0 ? 0 : env.cue('ultra-slow', ['half', 'next', 'then'][i - 1]);
    const k = i === 0 ? 1 : clamp(c / 0.5);
    if (k <= 0) { rr(ctx, cx - 55, base - 6, 110, 6, 3); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill(); continue; }
    const sig = 42 * Math.pow(2, -i / 2);
    bell(ctx, cx, base, sig, 260 * Math.pow(1.0, i) * 0.8 * k, { colour: GOOD, alpha: k, relu: 0 });
    const s = easeOutBack(k);
    ctx.save(); ctx.translate(cx, base + 130); ctx.scale(s, s);
    text(ctx, labels[i], 0, 0, { size: 70, weight: 800, family: 'display', color: i ? TELE : DARK.ink, align: 'center' });
    ctx.restore();
    if (i < 3 && clamp(env.cue('ultra-slow', ['half', 'next', 'then'][i]) / 0.5) > 0.2) text(ctx, '→', cx + 125, base - 40, { size: 50, color: DARK.dim, align: 'center' });
  }
  label(ctx, 'variance relative to layer 1', CX, base + 220, { align: 'center', size: 26, color: DARK.dim });
  const x = clamp(env.cue('ultra-slow', 'Xavier') / 0.5);
  if (x > 0) { glass(ctx, 140, 940, 800, 140, { accent: 'rose', alpha: x }); text(ctx, 'Xavier assumed: symmetric, zero-centred (tanh)', CX, 1030, { size: 40, weight: 700, family: 'body', color: BAD, align: 'center', alpha: x }); }
  scrub(ctx, 0.35 + 0.1 * clamp(ph.local / ph.dur));
}

function shotHe(ctx, t, env) {
  const ph = env.phase('he');
  speedHUD(ctx, '0.25×', true, 'FIX · WEIGHT VARIANCE');
  const a = clamp(ph.local / 0.5);
  text(ctx, 'Var(W) ≈ 1 / n', CX, 420, { size: 78, weight: 800, family: 'mono', color: BAD, align: 'center', alpha: a });
  ctx.save(); ctx.strokeStyle = TELE; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.shadowColor = TELE; ctx.shadowBlur = 16;
  const sl = easeOut(clamp(env.cue('he', 'doubles') / 0.5));
  ctx.beginPath(); ctx.moveTo(CX - 330, 410); ctx.lineTo(CX - 330 + 660 * sl, 410 - 12 * sl); ctx.stroke(); ctx.restore();
  const b = easeOutBack(clamp(env.cue('he', 'doubles') / 0.6));
  if (b > 0) { ctx.save(); ctx.translate(CX, 640); ctx.scale(b, b); glow(ctx, GOOD, 40, () => text(ctx, 'Var(W) = 2 / n', 0, 0, { size: 104, weight: 800, family: 'mono', color: GOOD, align: 'center' })); ctx.restore(); }
  label(ctx, 'He / Kaiming · n = fan-in', CX, 720, { align: 'center', size: 28, color: GOOD, alpha: b });
  // ×½ then ×2
  const c = clamp(env.cue("he", "cancel") / 0.1);
  if (c > 0) {
    ctx.save(); ctx.globalAlpha = c;
    text(ctx, 'ReLU  × ½', 300, 920, { size: 62, weight: 800, family: 'mono', color: BAD, align: 'center' });
    text(ctx, '·', CX, 920, { size: 62, family: 'mono', color: DARK.dim, align: 'center' });
    text(ctx, 'He  × 2', 790, 920, { size: 62, weight: 800, family: 'mono', color: GOOD, align: 'center' });
    ctx.restore();
    teleCircle(ctx, CX, 905, 460, 70, clamp((env.cue('he', 'cancel') - 0.3) / 0.8));
    bigType(ctx, '= 1', CX, 1060, { size: 90, p: clamp((env.cue('he', 'cancel') - 0.9) / 0.5), mode: 'scale', color: TELE, glowColor: TELE });
  }
  scrub(ctx, 0.6);
}

function shotRealAgain(ctx, t, env) {
  const ph = env.phase('real-again');
  speedHUD(ctx, '1×', false, 'XAVIER vs HE · 20 ReLU LAYERS');
  const head = clamp((ph.local - 0.5) / 1.4) * (N + 1);
  label(ctx, 'XAVIER', 100, 380, { color: BAD, size: 30 });
  barsRow(ctx, 0, 610, std, head, BAD);
  label(ctx, 'HE', 100, 720, { color: GOOD, size: 30 });
  barsRow(ctx, 0, 950, () => 0.62, head, GOOD);
  const a = clamp(env.cue('real-again', 'millionth') / 0.5), b = clamp(env.cue('real-again', 'steady') / 0.5);
  text(ctx, '÷ 1,000,000 variance', 980, 380, { size: 36, weight: 800, family: 'mono', color: BAD, align: 'right', alpha: a });
  text(ctx, 'stays ≈ 1', 980, 720, { size: 36, weight: 800, family: 'mono', color: GOOD, align: 'right', alpha: b });
  const s = clamp(env.cue('real-again', 'see') / 0.5);
  if (s > 0) teleCircle(ctx, 450, 790, 400, 190, s, GOOD);
  scrub(ctx, clamp(ph.local / ph.dur));
}

function shotRule(ctx, t, env) {
  const rows = [['ReLU', 'He', GOOD, 'use'], ['tanh', 'Xavier', TELE, 'xavier']];
  rows.forEach(([a, b, c], i) => {
    const k = clamp((env.cue('rule', i ? 'Xavier' : 'He') + 0.3) / 0.5);
    const y = 540 + i * 300;
    if (env.cue('rule', i ? 'Xavier' : 'He') < -0.3 && i) return;
    ctx.save(); ctx.globalAlpha = i ? k : 1;
    glass(ctx, 110, y - 120, 860, 220, { accent: i ? 'amber' : 'teal' });
    text(ctx, a, 190, y + 30, { size: 76, weight: 800, family: 'mono', color: DARK.ink });
    text(ctx, '→', 480, y + 30, { size: 76, color: DARK.dim });
    glow(ctx, c, 30, () => text(ctx, b, 930, y + 30, { size: 96, weight: 800, family: 'display', color: c, align: 'right' }));
    ctx.restore();
  });
  bigType(ctx, 'TRAINING WITH RELU?', CX, 340, { size: 66, p: clamp(env.phase('rule').local / 0.8), mode: 'rise', color: AC, glowColor: AC });
}

const SHOTS = { 'real-time': shotRealTime, replay: shotReplay, freeze: shotFreeze, 'ultra-slow': shotUltra, he: shotHe, 'real-again': shotRealAgain, rule: shotRule };

export default defineVideo({
  id: 26,
  accent: 'coral',
  backdrop: { style: 'scan', glow: 0.55, glowAt: [W * 0.5, H * 0.3] },
  draw(ctx, t, env) {
    (SHOTS[env.key] || shotRule)(ctx, t, env);
    const p = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.55 + clamp(p.local / 0.25) * 0.45, { kind: env.is('freeze') ? 'flash' : 'wipe', colour: AC, t });
    vignette(ctx, 0.7);
    grain(ctx, t, 0.05);
  },
});
