// Q21 · "Deconvolution Is a Lie" — format: stitch (reaction to a confidently wrong clip)
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  bigType, label, glass, glow, neonPath, particles, camera, grain, vignette, transition, rr, text, withAlpha,
} from '../lib/kit.js';

const CX = W / 2;
const BAD = NEON.rose;
const OK = NEON.teal;
const HOT = NEON.amber;

/** n×n little picture; blur 0 = sharp ring+bar, 1 = smooth blob. */
function pic(ctx, x, y, s, n, blur, { tint = '#ffffff', alpha = 1 } = {}) {
  const c = (n - 1) / 2, cell = s / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const d = Math.hypot(i - c, j - c);
    const sharp = (d > n * 0.22 && d < n * 0.38 ? 1 : 0) * 0.9 + (j === Math.round(c) && Math.abs(i - c) < n * 0.18 ? 0.8 : 0);
    const soft = Math.exp(-(d * d) / (n * n * 0.07)) * 0.7;
    const v = clamp(lerp(sharp, soft, blur));
    ctx.fillStyle = withAlpha(tint, (0.08 + v * 0.92) * alpha);
    ctx.fillRect(x + i * cell + 0.5, y + j * cell + 0.5, cell - 1, cell - 1);
  }
}

function pipFrame(ctx, x, y, w, h, { tag, k = 1, dead = 0 }) {
  ctx.save();
  ctx.globalAlpha *= k;
  glass(ctx, x, y, w, h, { accent: dead ? null : 'rose', rim: 0.7, r: 40 });
  ctx.fillStyle = withAlpha('#000', 0.35);
  rr(ctx, x + 24, y + 24, w - 48, 84, 28); ctx.fill();
  ctx.fillStyle = BAD; ctx.beginPath(); ctx.arc(x + 70, y + 66, 26, 0, 7); ctx.fill();
  text(ctx, tag, x + 112, y + 80, { size: 38, weight: 700, family: 'body', color: DARK.ink });
  label(ctx, 'stitched from', x + w - 40, y + 76, { align: 'right', size: 24, color: BAD });
  ctx.restore();
}

function shotClip(ctx, t, env) {
  const ph = env.phase('clip');
  const k = easeOutBack(clamp(ph.local / 0.5));
  ctx.save();
  ctx.translate(CX, 640); ctx.scale(k, k); ctx.translate(-CX, -640);
  pipFrame(ctx, 90, 150, 900, 980, { tag: '@pixel.guru' });
  const blurIn = 0.5 + 0.5 * Math.sin(t * 1.3);
  pic(ctx, 150, 380, 330, 11, 1, { tint: NEON.sky });
  pic(ctx, 600, 380, 330, 11, 0, { tint: NEON.lime });
  label(ctx, 'blurry', 315, 750, { align: 'center', color: DARK.dim, size: 30 });
  label(ctx, 'sharp!!', 765, 750, { align: 'center', color: NEON.lime, size: 30 });
  // arrow with the claim
  const a = clamp(env.cue('clip', 'transposed') / 0.4 + 0.3);
  glow(ctx, BAD, 20, () => neonPath(ctx, [[500, 545], [575, 545]], { colour: BAD, width: 10, p: a, blur: 0 }));
  bigType(ctx, 'UNDOES THE CONV', CX, 900, { size: 74, p: clamp(env.cue('clip', 'undoes') / 0.5 + 0.2), mode: 'scale' });
  // red underline sweep on the wrong claim
  const u = easeOut(clamp(env.cue('clip', 'undoes') / 0.7));
  ctx.strokeStyle = BAD; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(190, 935); ctx.lineTo(190 + 700 * u, 935 + Math.sin(u * 9) * 5); ctx.stroke();
  label(ctx, '2.1M views · 98% sure', CX, 1060, { align: 'center', color: DARK.dim, size: 28 });
  ctx.restore();
}

function shotFreeze(ctx, t, env) {
  const ph = env.phase('freeze');
  const f = clamp(ph.local / 0.25);
  ctx.save();
  camera(ctx, { zoom: lerp(1, 1.06, easeOut(clamp(ph.local / 2))), t });
  ctx.globalAlpha = lerp(1, 0.4, f);
  pipFrame(ctx, 90, 150, 900, 980, { tag: '@pixel.guru', dead: 1 });
  pic(ctx, 150, 380, 330, 11, 1, { tint: '#8a8f9c' });
  pic(ctx, 600, 380, 330, 11, 0, { tint: '#8a8f9c' });
  ctx.restore();
  // pause bars + big NO stamp
  ctx.fillStyle = withAlpha('#fff', 0.8 * f);
  rr(ctx, CX - 70, 250, 40, 110, 8); ctx.fill(); rr(ctx, CX + 30, 250, 40, 110, 8); ctx.fill();
  const s = easeOutBack(clamp((ph.local - 0.15) / 0.35));
  ctx.save(); ctx.translate(CX, 700); ctx.rotate(-0.12); ctx.scale(s, s);
  glow(ctx, BAD, 50, () => {
    ctx.lineWidth = 14; ctx.strokeStyle = BAD; rr(ctx, -330, -150, 660, 300, 36); ctx.stroke();
    text(ctx, 'NO.', 0, 80, { size: 270, weight: 800, family: 'display', color: BAD, align: 'center' });
  });
  ctx.restore();
}

function shotFourier(ctx, t, env) {
  const ph = env.phase('why-it-sounds-right');
  const k = clamp(ph.local / 0.5);
  label(ctx, 'real deconvolution · frequency domain', CX, 250, { align: 'center', color: OK, alpha: k, size: 30 });
  const g = easeOutBack(clamp(env.cue('why-it-sounds-right', 'divide') / 0.5 + 0.2));
  const items = [['F', 'sharp', 'F'], ['G', 'blurred', 'G'], ['H', 'blur filter', 'H']];
  const pos = [[250, 560], [CX, 560], [830, 560]];
  // F = G / H
  const eq = [['F', 200, OK], ['=', 330, DARK.dim], ['G', 470, NEON.sky], ['/', 600, HOT], ['H', 730, BAD]];
  eq.forEach(([s, x, c], i) => {
    const a = easeOutBack(clamp((env.cue('why-it-sounds-right', 'equals') - 0.1 * i + 0.6) / 0.4));
    ctx.save(); ctx.translate(x + 60, 520); ctx.scale(a, a);
    glow(ctx, c, 36, () => text(ctx, s, 0, 0, { size: 260, weight: 800, family: 'display', color: c, align: 'center', baseline: 'middle' }));
    ctx.restore();
  });
  const sub = [['sharp', 260, OK], ['blurred', 530, NEON.sky], ['filter', 790, BAD]];
  sub.forEach(([s, x, c]) => label(ctx, s, x, 700, { align: 'center', color: c, alpha: k, size: 30 }));
  // pictures
  pic(ctx, 140, 800, 220, 9, 0, { tint: OK, alpha: k });
  pic(ctx, 430, 800, 220, 9, 1, { tint: NEON.sky, alpha: k });
  const slide = easeInOut(clamp(env.cue('why-it-sounds-right', 'divide') / 1.2));
  ctx.save(); ctx.globalAlpha = k * 0.9;
  text(ctx, 'divide  =  un-blur', CX, 1090, { size: 54, weight: 800, family: 'display', color: DARK.ink, align: 'center', alpha: g });
  ctx.restore();
  ctx.strokeStyle = withAlpha(HOT, k); ctx.lineWidth = 6; ctx.setLineDash([14, 12]);
  ctx.beginPath(); ctx.moveTo(430 + 40, 1010); ctx.quadraticCurveTo(300, 1060 + 20 * Math.sin(t * 3), 360 - 40, 1010); ctx.stroke(); ctx.setLineDash([]);
  pic(ctx, 720, 800, 220, 9, 0, { tint: BAD, alpha: k * 0.5 });
}

function shotTranspose(ctx, t, env) {
  const ph = env.phase('transpose');
  const R = 4, Cn = 10, s = 62;
  const k = clamp(ph.local / 0.5);
  const flip = easeInOut(clamp(env.cue('transpose', 'transposes') / 1.2));
  const cx0 = CX - (Cn * s) / 2;
  const cy0 = 300;
  label(ctx, flip > 0.5 ? 'C transposed  ·  the decoder layer' : 'C  ·  the encoder conv as a matrix', CX, 240, { align: 'center', color: flip > 0.5 ? OK : NEON.sky, alpha: k, size: 30 });
  // banded matrix: row r has taps at cols 2r .. 2r+2
  const taps = [];
  for (let r = 0; r < R; r++) for (let q = 0; q < 3; q++) taps.push([r, 2 * r + q, q]);
  ctx.save(); ctx.globalAlpha = k;
  for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) {
    const x = flip < 0.01 ? cx0 + c * s : lerp(cx0 + c * s, CX - (R * s) / 2 + r * s, flip);
    const y = flip < 0.01 ? cy0 + r * s : lerp(cy0 + r * s, cy0 + c * s - 0, flip);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 2; rr(ctx, x + 3, y + 3, s - 6, s - 6, 10); ctx.stroke();
  }
  const col = [NEON.teal, NEON.violet, NEON.rose];
  taps.forEach(([r, c, q]) => {
    const x0 = cx0 + c * s, y0 = cy0 + r * s;
    const x1 = CX - (R * s) / 2 + r * s, y1 = cy0 + c * s;
    const x = lerp(x0, x1, flip), y = lerp(y0, y1, flip);
    ctx.save(); ctx.translate(x + s / 2, y + s / 2); ctx.rotate(flip * Math.PI * 0 );
    glow(ctx, col[q], 18, () => { rr(ctx, -s / 2 + 4, -s / 2 + 4, s - 8, s - 8, 12); ctx.fillStyle = col[q]; ctx.fill(); });
    text(ctx, 'w' + (q + 1), 0, 11, { size: 30, weight: 800, family: 'mono', color: '#06080d', align: 'center' });
    ctx.restore();
  });
  ctx.restore();
  // facts below
  const d = clamp(env.cue('transpose', 'shape') / 0.5);
  const e = clamp(env.cue('transpose', 'nothing') / 0.5);
  label(ctx, '4  →  10   the shape grows', CX, 1000, { align: 'center', color: OK, alpha: d, size: 34 });
  bigType(ctx, 'NO DIVISION. NO UNDO.', CX, 1110, { size: 62, p: e, mode: 'rise', glowColor: BAD, glowBlur: 20 });
}

function shotStamp(ctx, t, env) {
  const ph = env.phase('stamp');
  const s = 96;
  const ox = CX - (7 * s) / 2, oy = 780;
  // output row cells
  const stamps = [0, 1, 2];
  const col = [NEON.teal, NEON.violet, NEON.rose];
  const sum = new Array(7).fill(0);
  const prog = clamp(env.cue('stamp', 'stamps') / 3.2 + 0.05);
  stamps.forEach((i) => {
    const a = clamp(prog * 3 - i);
    if (a > 0) for (let q = 0; q < 3; q++) sum[i * 2 + q] += 1;
  });
  label(ctx, 'input', ox - 8, 330, { color: DARK.dim, size: 28 });
  label(ctx, 'output (bigger)', ox - 8, 740, { color: DARK.dim, size: 28 });
  for (let c = 0; c < 7; c++) {
    rr(ctx, ox + c * s + 4, oy + 4, s - 8, s - 8, 14);
    ctx.fillStyle = withAlpha('#fff', 0.05 + sum[c] * 0.12); ctx.fill();
    ctx.strokeStyle = sum[c] > 1 ? HOT : 'rgba(255,255,255,0.15)'; ctx.lineWidth = sum[c] > 1 ? 5 : 2; ctx.stroke();
    if (sum[c] > 1) text(ctx, '+', ox + c * s + s / 2, oy + s / 2 + 14, { size: 54, weight: 800, family: 'display', color: HOT, align: 'center' });
  }
  stamps.forEach((i) => {
    const a = clamp(prog * 3 - i);
    const ix = ox + i * 2 * s + s + 0 + 0; // input pixel above middle of its stamp
    const px = ox + (i * 2 + 1) * s + s / 2 - s / 2;
    rr(ctx, px + 8, 380, s - 16, s - 16, 16); ctx.fillStyle = withAlpha(col[i], 0.9); ctx.fill();
    text(ctx, 'x' + (i + 1), px + s / 2, 380 + s / 2 + 8, { size: 36, weight: 800, family: 'mono', color: '#06080d', align: 'center' });
    if (a > 0) {
      const fall = easeOut(clamp(a));
      // stamp: kernel shape drops onto output
      for (let q = 0; q < 3; q++) {
        const tx = ox + (i * 2 + q) * s;
        ctx.save(); ctx.globalAlpha = clamp(a * 2);
        glow(ctx, col[i], 20, () => { rr(ctx, tx + 12, lerp(560, oy + 12, fall), s - 24, s - 24, 12); ctx.fillStyle = withAlpha(col[i], 0.75); ctx.fill(); });
        ctx.restore();
      }
      ctx.strokeStyle = withAlpha(col[i], 0.5); ctx.lineWidth = 3; ctx.setLineDash([8, 10]);
      ctx.beginPath(); ctx.moveTo(px + s / 2, 380 + s - 16); ctx.lineTo(px + s / 2, oy); ctx.stroke(); ctx.setLineDash([]);
    }
  });
  const l = clamp(env.cue('stamp', 'learned') / 0.4);
  if (l > 0) {
    glass(ctx, CX - 300, 960, 600, 110, { accent: 'teal', alpha: l });
    text(ctx, 'weights = LEARNED', CX, 1032, { size: 50, weight: 800, family: 'display', color: OK, align: 'center', alpha: l });
  }
  const sh = clamp(env.cue('stamp', 'half') / 0.4);
  label(ctx, 'stride 1/2  ·  each pixel stamps a kernel', CX, 260, { align: 'center', color: NEON.violet, alpha: sh, size: 30 });
}

function shotLost(ctx, t, env) {
  const ph = env.phase('lost');
  const n = 12, bw = 56, x0 = CX - (n * bw) / 2;
  const sig = (i) => 0.5 + 0.38 * Math.sin(i * 1.3) * Math.cos(i * 0.55) + (i % 3 === 0 ? 0.1 : 0);
  const rowY = [450, 720, 990];
  label(ctx, 'original', x0, rowY[0] - 205, { color: NEON.lime, size: 28 });
  label(ctx, 'after forward pass', x0, rowY[1] - 205, { color: BAD, size: 28 });
  label(ctx, 'upsampled', x0, rowY[2] - 205, { color: HOT, size: 28 });
  const lose = easeOut(clamp(env.cue('lost', 'ReLU') / 0.8 + 0.1));
  const guess = easeOut(clamp(env.cue('lost', 'upsampling') / 0.8));
  for (let i = 0; i < n; i++) {
    const v = sig(i);
    const hh = (r, val) => { rr(ctx, x0 + i * bw + 6, rowY[r] - val * 180 + 0, bw - 12, val * 180, 8); };
    ctx.fillStyle = NEON.lime; hh(0, v); ctx.fill();
    // lossy: pooled pairs, negatives flattened
    const pooled = Math.max(sig(i - (i % 2)), sig(i - (i % 2) + 1));
    const kept = lerp(v, i % 2 ? 0 : pooled, lose);
    ctx.fillStyle = withAlpha(BAD, 1 - (i % 2) * lose * 0.9); hh(1, i % 2 && lose > 0.5 ? 0.03 : kept); ctx.fill();
    // guess: every pooled value copied
    const g = lerp(0, pooled, guess);
    ctx.fillStyle = withAlpha(HOT, 0.9); hh(2, g); ctx.fill();
    // ghost of truth
    ctx.strokeStyle = withAlpha('#fff', 0.7 * guess); ctx.lineWidth = 3; ctx.setLineDash([6, 6]);
    rr(ctx, x0 + i * bw + 6, rowY[2] - v * 180, bw - 12, v * 180, 8); ctx.stroke(); ctx.setLineDash([]);
  }
  const m = clamp(env.cue('lost', 'guess') / 0.4);
  bigType(ctx, 'A SMART GUESS', CX, 1130, { size: 78, p: m, mode: 'scale', glowColor: HOT, glowBlur: 22, color: HOT });
  label(ctx, 'dashed = what was really there', CX, 1175, { align: 'center', size: 26, alpha: guess });
}

function shotSign(ctx, t, env) {
  const lines = [['LEARNED UPSAMPLING.', 'learned', OK], ['NOT INVERSION.', 'inversion', BAD]];
  lines.forEach(([s, w, c], i) => {
    const p = clamp(env.cue('signoff', w) / 0.6 + 0.4);
    bigType(ctx, s, CX, 480 + i * 210, { size: 96, p, mode: 'rise', glowColor: c, glowBlur: 24, color: i ? c : DARK.ink });
  });
  const k = easeOutBack(clamp(env.cue('signoff', 'transposed') / 0.5));
  if (k > 0) {
    ctx.save(); ctx.translate(CX, 930); ctx.scale(k, k);
    glass(ctx, -420, -80, 840, 160, { accent: 'teal' });
    text(ctx, 'transposed convolution', 0, 20, { size: 56, weight: 800, family: 'mono', color: OK, align: 'center' });
    ctx.restore();
  }
  ctx.strokeStyle = BAD; ctx.lineWidth = 8; const sl = easeOut(clamp(env.cue('signoff', 'inversion') / 0.5));
  ctx.beginPath(); ctx.moveTo(170, 690); ctx.lineTo(170 + 740 * sl, 690); ctx.stroke();
}

const SHOTS = {
  clip: shotClip, freeze: shotFreeze, 'why-it-sounds-right': shotFourier, transpose: shotTranspose,
  stamp: shotStamp, lost: shotLost, signoff: shotSign,
};

export default defineVideo({
  id: 21,
  accent: 'rose',
  backdrop: { style: 'dots', glow: 0.6, glowAt: [W * 0.5, H * 0.3] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 30, colour: BAD, alpha: 0.2, speed: 12, size: 2.5 });
    (SHOTS[env.key] || shotSign)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.22) * 0.5, { kind: env.key === 'freeze' ? 'glitch' : 'flash', colour: BAD, t });
    vignette(ctx, 0.65);
    grain(ctx, t, 0.05);
  },
});
