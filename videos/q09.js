// Q09 · 98% accurate, totally useless — format: myth-buster (lab bench, stamps, before/after meters).
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut, rng,
  bigType, label, glass, glow, particles, camera, grain, vignette, transition, counter, rr, text, spotlight,
} from '../lib/kit.js';

const AC = NEON.coral;
const GOOD = NEON.emerald;
const BAD = NEON.rose;
const ORG = NEON.amber;
const SKY = NEON.sky;
const CX = W / 2;
const N = 20, S = 34, GX = (W - N * S) / 2, GY = 250;
const OBJ = new Set();
for (let c = 9; c <= 12; c++) { OBJ.add(8 * N + c); OBJ.add(9 * N + c); }
const FP = new Set([7 * N + 10, 7 * N + 11]);
const TP = new Set([8 * N + 9, 8 * N + 10, 8 * N + 11, 8 * N + 12, 9 * N + 9, 9 * N + 10]);
const FN = new Set([9 * N + 11, 9 * N + 12]);
const order = (() => { const r = rng(8); return Array.from({ length: N * N }, () => r()); })();

/** Pixel grid. mode: plain | lazy | good | sea. p: sweep progress for 'correct' colouring. */
function grid(ctx, t, { mode = 'plain', p = 1, pulse = 0, seaGlow = 0, x = GX, y = GY, s = S } = {}) {
  ctx.save();
  rr(ctx, x - 24, y - 24, N * s + 48, N * s + 48, 28); ctx.fillStyle = 'rgba(12,13,20,0.9)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 2; ctx.stroke();
  for (let i = 0; i < N * N; i++) {
    const r = Math.floor(i / N), c = i % N;
    const isObj = OBJ.has(i);
    let col = 'rgba(255,255,255,0.08)';
    if (mode === 'plain') { if (isObj) col = ORG; }
    if (mode === 'lazy') {
      if (isObj) col = order[i] < 2 ? BAD : BAD;
      else col = order[i] < p ? GOOD + 'aa' : 'rgba(255,255,255,0.08)';
    }
    if (mode === 'good' || mode === 'sea') {
      if (TP.has(i)) col = GOOD;
      else if (FP.has(i)) col = ORG;
      else if (FN.has(i)) col = BAD;
      else col = mode === 'sea' ? SKY + Math.round(60 + 90 * seaGlow * (0.6 + 0.4 * Math.sin(t * 4 + order[i] * 9))).toString(16).padStart(2, '0') : 'rgba(77,168,255,0.22)';
    }
    ctx.fillStyle = col;
    ctx.fillRect(x + c * s + 1, y + r * s + 1, s - 2, s - 2);
  }
  // object outline
  if (mode === 'plain' || mode === 'lazy') {
    ctx.strokeStyle = ORG; ctx.lineWidth = 4;
    ctx.strokeRect(x + 9 * s - 2, y + 8 * s - 2, 4 * s + 4, 2 * s + 4);
  }
  ctx.restore();
}

function meters(ctx, t, acc, iou, a = 1, accHot = 0, iouHot = 0) {
  const x = 90, w = 620, y = 1055;
  ctx.save(); ctx.globalAlpha = a;
  label(ctx, 'pixel accuracy', x, y - 10, { color: SKY, size: 24 });
  rr(ctx, x, y, w, 30, 15); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
  glow(ctx, SKY, 10 + 14 * accHot, () => { rr(ctx, x, y, Math.max(24, w * acc), 30, 15); ctx.fillStyle = SKY; ctx.fill(); });
  text(ctx, `${Math.round(acc * 100)}%`, x + w + 28, y + 28, { size: 56, weight: 800, family: 'mono', color: SKY });
  label(ctx, 'IoU of the object', x, y + 72, { color: GOOD, size: 24 });
  rr(ctx, x, y + 82, w, 30, 15); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
  if (iou > 0.005) glow(ctx, GOOD, 10 + 14 * iouHot, () => { rr(ctx, x, y + 82, Math.max(24, w * iou), 30, 15); ctx.fillStyle = GOOD; ctx.fill(); });
  text(ctx, iou.toFixed(2), x + w + 28, y + 110, { size: 56, weight: 800, family: 'mono', color: iou < 0.05 ? BAD : GOOD });
  ctx.restore();
}

function stamp(ctx, str, x, y, col, k, rot = -0.14, size = 150) {
  if (k <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); const sc = lerp(2.4, 1, easeOut(clamp(k))); ctx.scale(sc, sc); ctx.globalAlpha = clamp(k * 2);
  const w = str.length * size * 0.62 + 80;
  ctx.lineWidth = 14; ctx.strokeStyle = col; rr(ctx, -w / 2, -size * 0.75, w, size * 1.5, 18); ctx.stroke();
  glow(ctx, col, 24, () => text(ctx, str, 0, size * 0.36, { size, weight: 800, family: 'display', color: col, align: 'center', letterSpacing: 8 }));
  ctx.restore();
}

function bench(ctx, t, env) {
  label(ctx, 'lab bench · test 01', 72, 156, { color: DARK.dim, size: 24, spacing: 6 });
  const k = Math.sin(t * 6) > 0;
  glow(ctx, AC, 10, () => { ctx.beginPath(); ctx.arc(W - 90, 146, 9, 0, 7); ctx.fillStyle = k ? AC : AC + '55'; ctx.fill(); });
  label(ctx, 'rec', W - 112, 156, { color: AC, size: 22, align: 'right' });
}

function shotMyth(ctx, t, env) {
  const l = env.phase('myth').local;
  const n = Math.round(98 * easeOut(clamp(l / 1.0)));
  glow(ctx, GOOD, 40, () => text(ctx, `${n}%`, CX, 640, { size: 360, weight: 800, family: 'display', color: DARK.ink, align: 'center', letterSpacing: -12 }));
  label(ctx, 'pixel accuracy', CX, 290, { align: 'center', color: SKY, size: 32, spacing: 8 });
  const c = easeOutBack(clamp((l - 0.9) / 0.5));
  if (c > 0) { ctx.save(); ctx.translate(CX, 800); ctx.scale(c, c); text(ctx, '✓ GREAT SEGMENTATION', 0, 0, { size: 58, weight: 800, family: 'display', color: GOOD, align: 'center' }); ctx.restore(); }
  const s = clamp((env.cue('myth', 'right') + 0.3) / 0.35);
  stamp(ctx, 'MYTH?', CX, 1000, ORG, s, -0.1, 130);
}

function shotWhy(ctx, t, env) {
  const l = env.phase('why').local;
  const p = clamp(env.cue('why', 'count') / 2.2);
  grid(ctx, t, { mode: 'lazy', p: 0 });
  // lit "correct" sweep using good-mode style with all green
  ctx.save();
  for (let i = 0; i < N * N; i++) {
    if (order[i] < p) { const r = Math.floor(i / N), c = i % N; ctx.fillStyle = GOOD + 'cc'; ctx.fillRect(GX + c * S + 1, GY + r * S + 1, S - 2, S - 2); }
  }
  ctx.restore();
  const f = clamp(env.cue('why', 'divide') / 0.4);
  glass(ctx, 150, 1015, 780, 130, { accent: 'emerald', alpha: clamp(l / 0.4) });
  text(ctx, 'accuracy = correct pixels ÷ all pixels', CX, 1095, { size: 40, weight: 700, family: 'mono', color: DARK.ink, align: 'center', alpha: clamp(l / 0.4) });
}

function shotSetup(ctx, t, env) {
  const l = env.phase('setup').local;
  grid(ctx, t, { mode: 'plain' });
  const a = clamp(env.cue('setup', 'four') / 0.4), b = clamp(env.cue('setup', 'eight') / 0.4), c = clamp(env.cue('setup', 'background') / 0.4);
  // callouts
  glass(ctx, 90, 1000, 270, 120, { accent: 'sky', alpha: a, r: 20 });
  text(ctx, '400', 225, 1075, { size: 70, weight: 800, family: 'mono', color: SKY, align: 'center', alpha: a });
  label(ctx, 'pixels', 225, 1105, { color: SKY, size: 20, align: 'center', alpha: a });
  glass(ctx, 405, 1000, 270, 120, { accent: 'amber', alpha: b, r: 20 });
  text(ctx, '8', 540, 1075, { size: 70, weight: 800, family: 'mono', color: ORG, align: 'center', alpha: b });
  label(ctx, 'object (2%)', 540, 1105, { color: ORG, size: 20, align: 'center', alpha: b });
  glass(ctx, 720, 1000, 270, 120, { accent: null, alpha: c, r: 20 });
  text(ctx, '392', 855, 1075, { size: 70, weight: 800, family: 'mono', color: DARK.dim, align: 'center', alpha: c });
  label(ctx, 'background', 855, 1105, { color: DARK.dim, size: 20, align: 'center', alpha: c });
  // arrow pulse on object
  const pl = 0.5 + 0.5 * Math.sin(t * 6);
  ctx.strokeStyle = ORG; ctx.globalAlpha = b * pl; ctx.lineWidth = 6; ctx.strokeRect(GX + 9 * S - 12, GY + 8 * S - 12, 4 * S + 24, 2 * S + 24); ctx.globalAlpha = 1;
}

function shotLazy(ctx, t, env) {
  const p = clamp(env.cue('lazy', 'background') / 1.6);
  grid(ctx, t, { mode: 'lazy', p: easeOut(p) });
  const m = clamp(env.cue('lazy', 'never') / 0.4);
  if (m > 0) {
    ctx.save(); ctx.globalAlpha = m; ctx.strokeStyle = BAD; ctx.lineWidth = 9; ctx.lineCap = 'round';
    for (const i of OBJ) { const r = Math.floor(i / N), c = i % N; const cx = GX + c * S + S / 2, cy = GY + r * S + S / 2; ctx.beginPath(); ctx.moveTo(cx - 8, cy - 8); ctx.lineTo(cx + 8, cy + 8); ctx.moveTo(cx + 8, cy - 8); ctx.lineTo(cx - 8, cy + 8); ctx.stroke(); }
    ctx.restore();
  }
  glass(ctx, 220, 1015, 640, 110, { accent: 'sky' });
  text(ctx, 'prediction: BACKGROUND', CX, 1085, { size: 46, weight: 800, family: 'mono', color: SKY, align: 'center' });
}

function shotAcc(ctx, t, env) {
  const l = env.phase('acc').local;
  grid(ctx, t, { mode: 'lazy', p: 1 });
  const ca = clamp(env.cue('acc', 'ninety') / 1.0);
  meters(ctx, t, 0.98 * easeOut(clamp(l / 1.6)), 0, 1, 0.5 + 0.5 * Math.sin(t * 5), 0);
  const n = Math.round(392 * easeOut(clamp(l / 1.4)));
  text(ctx, `${n} / 400`, CX, 212, { size: 48, weight: 800, family: 'mono', color: GOOD, align: 'center' });
  const k = easeOutBack(clamp(env.cue('acc', 'masterpiece') / 0.5));
  if (k > 0) { ctx.save(); ctx.translate(CX, 640); ctx.rotate(-0.12); ctx.scale(k, k); glow(ctx, '#fff', 30, () => text(ctx, 'A+', 0, 90, { size: 300, weight: 800, family: 'display', color: '#fff', align: 'center' })); ctx.restore(); }
}

function shotIou(ctx, t, env) {
  const l = env.phase('iou').local;
  ctx.save(); ctx.globalAlpha = 0.35; grid(ctx, t, { mode: 'lazy', p: 1 }); ctx.restore();
  meters(ctx, t, 0.98, 0, 1, 0, 0);
  const k1 = easeOutBack(clamp(env.cue('iou', 'positives') / 0.4));
  const k2 = easeOutBack(clamp(env.cue('iou', 'plus') / 0.4));
  const z = easeOutBack(clamp(env.cue('iou', 'zero') / 0.4));
  glass(ctx, 60, 190, W - 120, 330, { accent: 'emerald', rim: 0.6, alpha: clamp(l / 0.3) });
  text(ctx, 'IoU =', 160, 370, { size: 64, weight: 800, family: 'display', color: GOOD, align: 'center', alpha: clamp(l / 0.3) });
  text(ctx, 'TP', 520, 300, { size: 76, weight: 800, family: 'mono', color: GOOD, align: 'center', alpha: k1 });
  ctx.fillStyle = '#fff'; ctx.fillRect(290, 330, 700, 6);
  text(ctx, 'TP + FP + FN', 640, 430, { size: 66, weight: 800, family: 'mono', color: DARK.ink, align: 'center', alpha: k2 });
  if (z > 0) {
    ctx.save(); ctx.translate(850, 290); ctx.scale(z, z);
    glow(ctx, BAD, 24, () => text(ctx, '0 / 8 = 0', 0, 0, { size: 52, weight: 800, family: 'mono', color: BAD, align: 'center' }));
    ctx.restore();
  }
}

function shotBusted(ctx, t, env) {
  const l = env.phase('busted').local;
  ctx.save();
  camera(ctx, { zoom: 1, shake: l < 0.4 ? 16 * (1 - l / 0.4) : 0, t });
  ctx.globalAlpha = 0.55;
  grid(ctx, t, { mode: 'lazy', p: 1 });
  meters(ctx, t, 0.98, 0, 1);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(5,6,10,0.5)'; ctx.fillRect(0, 0, W, H);
  stamp(ctx, 'BUSTED', CX, 640, BAD, easeOut(clamp(l / 0.25)), -0.12, 220);
  ctx.restore();
  ctx.save(); ctx.fillStyle = '#fff'; ctx.globalAlpha = Math.max(0, 0.5 - l * 3); ctx.fillRect(0, 0, W, H); ctx.restore();
}

function shotReal(ctx, t, env) {
  const l = env.phase('real').local;
  grid(ctx, t, { mode: 'good' });
  const a = easeOut(clamp(env.cue('real', 'barely') / 1.0));
  const i = easeOut(clamp(env.cue('real', 'point') / 0.8));
  meters(ctx, t, lerp(0.98, 0.99, a), lerp(0, 0.6, i), 1, a, i);
  const lg = (x, col, str) => { ctx.fillStyle = col; ctx.fillRect(x, 192, 26, 26); label(ctx, str, x + 40, 214, { size: 24, color: DARK.ink }); };
  lg(120, GOOD, 'TP 6'); lg(400, ORG, 'FP 2'); lg(680, BAD, 'FN 2');
}

function shotTruth(ctx, t, env) {
  const l = env.phase('truth').local;
  const sea = easeOut(clamp(env.cue('truth', 'flood') / 0.8));
  grid(ctx, t, { mode: 'sea', seaGlow: sea, s: 28, x: 262, y: 260 });
  const k = clamp(env.cue('truth', 'never') / 0.4);
  glass(ctx, 60, 880, W - 120, 250, { accent: 'emerald', alpha: clamp(l / 0.5), rim: 0.5 });
  text(ctx, 'IoU =', 150, 1030, { size: 54, weight: 800, family: 'display', color: GOOD, align: 'center' });
  text(ctx, 'TP', 520, 975, { size: 56, weight: 800, family: 'mono', color: GOOD, align: 'center' });
  ctx.fillStyle = '#fff'; ctx.fillRect(250, 995, 520, 5);
  text(ctx, 'TP + FP + FN', 520, 1068, { size: 52, weight: 800, family: 'mono', color: DARK.ink, align: 'center' });
  // TN ghost, struck
  if (k > 0) {
    ctx.save(); ctx.globalAlpha = k;
    text(ctx, '+ TN', 850, 1068, { size: 52, weight: 800, family: 'mono', color: SKY, align: 'center' });
    ctx.strokeStyle = BAD; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(780, 1075); ctx.lineTo(925, 1035); ctx.stroke();
    label(ctx, 'not in the formula', 850, 1110, { color: BAD, size: 22, align: 'center' });
    ctx.restore();
  }
  label(ctx, 'free wins for accuracy', CX, 230 - 10, { color: SKY, size: 26, align: 'center', alpha: sea });
}

function shotRule(ctx, t, env) {
  ctx.save(); ctx.globalAlpha = 0.25; grid(ctx, t, { mode: 'good' }); ctx.restore();
  const rows = [['ACCURACY', 'accuracy', SKY], ['REWARDS THE', 'rewards', DARK.ink], ['BACKGROUND.', 'background', SKY], ['IoU ONLY CARES', 'only', DARK.ink], ['ABOUT THE OBJECT.', 'object', GOOD]];
  rows.forEach(([s, cue, col], i) => {
    const c = env.cue('rule', cue);
    if (c < -0.3) return;
    bigType(ctx, s, CX, 400 + i * 150, { size: 104, p: clamp(c / 0.45 + 0.3), mode: 'rise', color: col, glowColor: col === DARK.ink ? null : col, glowBlur: 22 });
  });
}

const SHOTS = { myth: shotMyth, why: shotWhy, setup: shotSetup, lazy: shotLazy, acc: shotAcc, iou: shotIou, busted: shotBusted, real: shotReal, truth: shotTruth, rule: shotRule };

export default defineVideo({
  id: 9,
  accent: 'coral',
  backdrop: { style: 'grid', glow: 0.8, glowAt: [W * 0.5, H * 0.3] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 24, colour: AC, alpha: 0.2, speed: 12, size: 2.5 });
    bench(ctx, t, env);
    (SHOTS[env.key] || shotRule)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0 && env.key !== 'busted') transition(ctx, 0.55 + clamp(ph.local / 0.2) * 0.45, { kind: 'flash', colour: '#1a0a05' });
    vignette(ctx, 0.65);
    grain(ctx, t, 0.05);
  },
});
