// Q142 · "Attention, calculated live" — format: attention-calculator.
// TV game-show stage: two token podiums hold Q/K/V cards, the host works the steps on a
// giant LED wall that really computes QK^T, the root-2 scaling, both softmax rows and the
// weighted sum with the exact numbers. Dark stage, cyan + magenta displays, tense reveals.
// All motion keys off env phases/cues/spoken-word counts, never absolute seconds.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  setFont, text, rr, vignette, grain, withAlpha, mix,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const CYAN = '#35E0FF';
const MAG = '#FF4FD8';
const WHITE = '#EAF6FF';
const AMBER = '#FFC23D';
const INK = '#0B1420';
const SCREEN = { x: 104, y: 184, w: 872, h: 532 };
const fmt4 = (v) => Number(v).toFixed(4);

// ── primitives ──
function cellBox(ctx, x, y, w, h, str, o = {}) {
  const { fill = '#0E1622', stroke = withAlpha(CYAN, 0.55), col = WHITE, size = 44, alpha = 1, scale = 1, dashed = false, family = 'mono', weight = 700 } = o;
  if (alpha <= 0 || scale <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(scale, scale);
  rr(ctx, -w / 2, -h / 2, w, h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 3;
  if (dashed) ctx.setLineDash([10, 8]);
  ctx.stroke();
  ctx.setLineDash([]);
  if (str) {
    ctx.fillStyle = col;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    setFont(ctx, { size, weight, family });
    ctx.fillText(str, 0, 2);
  }
  ctx.restore();
}

function pill(ctx, str, cx, cy, o = {}) {
  const { size = 36, family = 'mono', weight = 700, bg = 'rgba(16,20,32,0.95)', col = WHITE, stroke = null, alpha = 1, scale = 1, padX = 22, h = 52 } = o;
  if (alpha <= 0 || scale <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  setFont(ctx, { size, weight, family });
  const w = ctx.measureText(str).width + padX * 2;
  rr(ctx, -w / 2, -h / 2, w, h, h / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.fillStyle = col;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, 0, 2);
  ctx.restore();
}

function arrowLine(ctx, x1, y1, x2, y2, p, col, w = 6, alpha = 1) {
  if (p <= 0 || alpha <= 0) return;
  const k = easeOut(clamp(p));
  const ex = lerp(x1, x2, k);
  const ey = lerp(y1, y2, k);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  if (k > 0.8) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    const hl = 20 * clamp((k - 0.8) / 0.2);
    ctx.beginPath();
    ctx.moveTo(ex - Math.cos(a - 0.5) * hl, ey - Math.sin(a - 0.5) * hl);
    ctx.lineTo(ex, ey);
    ctx.lineTo(ex - Math.cos(a + 0.5) * hl, ey - Math.sin(a + 0.5) * hl);
    ctx.stroke();
  }
  ctx.restore();
}

function flowDot(ctx, x1, y1, x2, y2, t, col, phase = 0, alpha = 1) {
  const k = ((t * 0.9 + phase) % 1 + 1) % 1;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(lerp(x1, x2, k), lerp(y1, y2, k), 7, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ── LED wall frame ──
function wallBase(ctx, t) {
  rr(ctx, 80, 160, 920, 580, 24);
  ctx.fillStyle = '#101018';
  ctx.fill();
  ctx.strokeStyle = '#2A2A3A';
  ctx.lineWidth = 3;
  ctx.stroke();
  rr(ctx, SCREEN.x, SCREEN.y, SCREEN.w, SCREEN.h, 12);
  ctx.fillStyle = '#070B12';
  ctx.fill();
  ctx.save();
  rr(ctx, SCREEN.x, SCREEN.y, SCREEN.w, SCREEN.h, 12);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = SCREEN.y; y < SCREEN.y + SCREEN.h; y += 6) ctx.fillRect(SCREEN.x, y, SCREEN.w, 2);
  ctx.restore();
}

function chaseLights(ctx, t, speed = 5) {
  const pts = [];
  for (let x = 110; x <= 970; x += 43) { pts.push([x, 172]); pts.push([x, 728]); }
  for (let y = 200; y <= 700; y += 43) { pts.push([92, y]); pts.push([988, y]); }
  pts.forEach(([x, y], i) => {
    const a = 0.2 + 0.8 * Math.max(0, Math.sin(t * speed - i * 0.55));
    ctx.fillStyle = withAlpha(i % 2 ? MAG : CYAN, a);
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, TAU);
    ctx.fill();
  });
}

// ── wall content per beat ──
function wallHook(ctx, env) {
  const L = env.phase('hook').local;
  text(ctx, 'ATTENTION', 540, 440, { size: 120, weight: 800, family: 'display', color: WHITE, align: 'center', alpha: clamp(L / 0.25), glowColor: CYAN });
  text(ctx, '2 TOKENS / 1 HEAD', 540, 540, { size: 40, weight: 700, family: 'mono', color: CYAN, align: 'center', alpha: clamp((L - 0.25) / 0.3) });
  text(ctx, 'EVERY NUMBER IS REAL', 540, 610, { size: 36, weight: 700, family: 'mono', color: withAlpha(MAG, 0.9), align: 'center', alpha: clamp((L - 0.5) / 0.3) });
}

function wallSetup(ctx, env) {
  const ph = env.phase('setup');
  const mats = [
    { label: 'Q', cx: 250, vals: [['1', '0'], ['0', '1']], col: CYAN },
    { label: 'K', cx: 540, vals: [['1', '0'], ['1', '1']], col: CYAN },
    { label: 'V', cx: 830, vals: [['1', '2'], ['3', '4']], col: MAG },
  ];
  mats.forEach((m, mi) => {
    text(ctx, m.label, m.cx, 272, { size: 48, weight: 800, family: 'display', color: m.col, align: 'center' });
    const cell = 96, gap = 10, total = 2 * cell + gap;
    const x0 = m.cx - total / 2, y0 = 300;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        const i = mi * 4 + r * 2 + c;
        const p = easeOutBack(clamp((ph.p - i * 0.045) / 0.3));
        cellBox(ctx, x0 + c * (cell + gap), y0 + r * (cell + gap), cell, cell, m.vals[r][c], { scale: p, alpha: clamp(p * 2), stroke: withAlpha(m.col, 0.55), size: 44 });
      }
    }
  });
  text(ctx, 'A', 138, 362, { size: 36, weight: 700, family: 'mono', color: withAlpha(WHITE, 0.6), align: 'right' });
  text(ctx, 'B', 138, 468, { size: 36, weight: 700, family: 'mono', color: withAlpha(WHITE, 0.6), align: 'right' });
  pill(ctx, 'KEY DIM 2', 540, 640, { alpha: clamp((ph.p - 0.5) / 0.3), scale: easeOutBack(clamp((ph.p - 0.5) / 0.3)), stroke: withAlpha(AMBER, 0.8), col: AMBER });
}

function wallDot(ctx, env) {
  const sp = env.spoken('dot').count;
  text(ctx, 'STEP 1 · QUERY DOT KEY', 540, 240, { size: 40, weight: 700, family: 'mono', color: CYAN, align: 'center' });
  const Q = [['1', '0'], ['0', '1']];
  const K = [['1', '0'], ['1', '1']];
  const R = [['1', '0'], ['1', '1']];
  const thresholds = [8, 11, 14, 17];
  const cells = [[0, 0], [0, 1], [1, 0], [1, 1]];
  let current = -1;
  cells.forEach(([r, c], i) => { if (sp >= thresholds[i]) current = i; });
  // Q matrix
  text(ctx, 'Q', 210, 282, { size: 36, weight: 700, family: 'mono', color: withAlpha(CYAN, 0.9), align: 'center' });
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const hl = current >= 0 && cells[current][0] === r;
      cellBox(ctx, 125 + c * 90, 315 + r * 90, 80, 80, Q[r][c], { size: 40, stroke: hl ? AMBER : withAlpha(CYAN, 0.45), fill: hl ? '#1A2030' : '#0E1622' });
    }
  }
  // K matrix
  text(ctx, 'K', 470, 282, { size: 36, weight: 700, family: 'mono', color: withAlpha(CYAN, 0.9), align: 'center' });
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const hl = current >= 0 && cells[current][1] === c;
      cellBox(ctx, 385 + c * 90, 315 + r * 90, 80, 80, K[r][c], { size: 40, stroke: hl ? AMBER : withAlpha(CYAN, 0.45), fill: hl ? '#1A2030' : '#0E1622' });
    }
  }
  // result matrix
  text(ctx, 'SCORES', 800, 282, { size: 36, weight: 700, family: 'mono', color: withAlpha(AMBER, 0.9), align: 'center' });
  cells.forEach(([r, c], i) => {
    const p = sp >= thresholds[i] ? easeOutBack(clamp((sp - thresholds[i]) / 2)) : 0;
    cellBox(ctx, 698 + c * 108, 298 + r * 108, 96, 96, R[r][c], { size: 44, scale: p, alpha: clamp(p * 2), stroke: withAlpha(AMBER, 0.7), col: AMBER });
  });
  arrowLine(ctx, 300, 400, 380, 400, 1, withAlpha(WHITE, 0.4), 5, 0.8);
  arrowLine(ctx, 560, 400, 690, 400, 1, withAlpha(WHITE, 0.4), 5, 0.8);
  const l1 = clamp((sp - 11) / 2);
  const l2 = clamp((sp - 17) / 2);
  text(ctx, 'row 1: 1x1+0x1 = 1    1x0+0x1 = 0', 540, 600, { size: 36, weight: 700, family: 'mono', color: withAlpha(WHITE, 0.85), align: 'center', alpha: l1 });
  text(ctx, 'row 2: 0x1+1x1 = 1    0x0+1x1 = 1', 540, 648, { size: 36, weight: 700, family: 'mono', color: withAlpha(WHITE, 0.85), align: 'center', alpha: l2 });
}

function wallScale(ctx, env) {
  const p = easeOut(clamp(env.cue('scale', 'becomes') / 0.6));
  text(ctx, 'STEP 2 · DIVIDE BY ROOT 2', 540, 240, { size: 40, weight: 700, family: 'mono', color: CYAN, align: 'center' });
  const orig = [[1, 0], [1, 1]];
  const cell = 160, gap = 14, total = 2 * cell + gap;
  const x0 = 540 - total / 2, y0 = 470 - total / 2;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const v = lerp(orig[r][c], orig[r][c] / 1.4142, p);
      cellBox(ctx, x0 + c * (cell + gap), y0 + r * (cell + gap), cell, cell, fmt4(v), { size: 42, stroke: withAlpha(AMBER, 0.6), col: AMBER });
    }
  }
  pill(ctx, 'ROOT 2 = 1.4142', 540, 680, { bg: AMBER, col: INK, alpha: clamp(env.phase('scale').local / 0.3) });
}

function wallSoft(ctx, env, row) {
  const key = row === 1 ? 'soft1' : 'soft2';
  const cue = (w) => env.cue(key, w);
  const inputs = row === 1 ? ['0.7071', '0.0000'] : ['0.7071', '0.7071'];
  const exps = row === 1 ? [2.0281, 1.0] : [2.0281, 2.0281];
  const sum = row === 1 ? 3.0281 : 4.0562;
  const weights = row === 1 ? [0.6698, 0.3302] : [0.5, 0.5];
  text(ctx, `STEP 3 · SOFTMAX ROW ${row}`, 540, 240, { size: 40, weight: 700, family: 'mono', color: row === 1 ? MAG : CYAN, align: 'center' });
  cellBox(ctx, 140, 300, 140, 110, inputs[0], { size: 36, stroke: withAlpha(WHITE, 0.5) });
  cellBox(ctx, 290, 300, 140, 110, inputs[1], { size: 36, stroke: withAlpha(WHITE, 0.5) });
  arrowLine(ctx, 435, 355, 478, 355, 1, withAlpha(WHITE, 0.5), 5, 0.9);
  const expP = easeOut(clamp(cue(row === 1 ? 'exponentials' : 'both') / 0.7));
  cellBox(ctx, 485, 300, 140, 110, fmt4(lerp(0, exps[0], expP)), { size: 36, stroke: withAlpha(CYAN, 0.6), col: CYAN });
  cellBox(ctx, 635, 300, 140, 110, fmt4(lerp(0, exps[1], expP)), { size: 36, stroke: withAlpha(CYAN, 0.6), col: CYAN });
  const sumP = easeOut(clamp(cue('sum') / 0.5));
  text(ctx, 'SUM', 880, 282, { size: 36, weight: 700, family: 'mono', color: withAlpha(AMBER, 0.9), align: 'center' });
  cellBox(ctx, 795, 300, 170, 110, fmt4(lerp(0, sum, sumP)), { size: 40, stroke: withAlpha(AMBER, 0.7), col: AMBER });
  const wP = easeOut(clamp(cue('weights') / 0.6));
  text(ctx, 'WEIGHTS', 140, 470, { size: 36, weight: 700, family: 'mono', color: withAlpha(WHITE, 0.8) });
  [[490, weights[0], CYAN], [560, weights[1], MAG]].forEach(([y, w, col]) => {
    rr(ctx, 140, y, 560, 44, 12);
    ctx.fillStyle = '#131A28';
    ctx.fill();
    const fw = 560 * lerp(0, w, wP);
    if (fw > 2) {
      rr(ctx, 140, y, fw, 44, 12);
      ctx.fillStyle = col;
      ctx.fill();
    }
    text(ctx, fmt4(lerp(0, w, wP)), 720, y + 34, { size: 36, weight: 700, family: 'mono', color: col });
  });
}

function mixBand(ctx, env, yY, o) {
  const { wA, wB, outText, outP, showOut, accentA, accentB, bandP } = o;
  if (bandP <= 0) return;
  const sc = easeOutBack(bandP);
  pill(ctx, 'vA (1,2)', 240, yY - 45, { scale: sc, alpha: clamp(bandP * 2), stroke: withAlpha(accentA, 0.8), col: accentA });
  pill(ctx, 'vB (3,4)', 240, yY + 45, { scale: sc, alpha: clamp(bandP * 2), stroke: withAlpha(accentB, 0.8), col: accentB });
  pill(ctx, wA, 540, yY - 45, { scale: sc, alpha: clamp(bandP * 2), bg: accentA, col: INK });
  pill(ctx, wB, 540, yY + 45, { scale: sc, alpha: clamp(bandP * 2), bg: accentB, col: INK });
  arrowLine(ctx, 350, yY - 45, 472, yY - 45, bandP, withAlpha(accentA, 0.7), 5, 0.9);
  arrowLine(ctx, 350, yY + 45, 472, yY + 45, bandP, withAlpha(accentB, 0.7), 5, 0.9);
  arrowLine(ctx, 608, yY - 45, 648, yY - 18, bandP, withAlpha(accentA, 0.7), 5, 0.9);
  arrowLine(ctx, 608, yY + 45, 648, yY + 18, bandP, withAlpha(accentB, 0.7), 5, 0.9);
  flowDot(ctx, 608, yY - 45, 648, yY - 18, env.t, accentA, 0, 0.9);
  flowDot(ctx, 608, yY + 45, 648, yY + 18, env.t, accentB, 0.5, 0.9);
  if (showOut) {
    cellBox(ctx, 650, yY - 45, 320, 90, outText, { size: 36, stroke: withAlpha(AMBER, 0.8), col: AMBER, dashed: outP < 1, alpha: clamp(bandP * 2) });
  } else {
    cellBox(ctx, 650, yY - 45, 320, 90, '?', { size: 44, stroke: withAlpha(WHITE, 0.4), col: withAlpha(WHITE, 0.6), dashed: true, alpha: clamp(bandP * 2) });
  }
}

function wallMix(ctx, env, phase2) {
  const cue = (w) => env.cue(phase2 ? 'mix2' : 'mix1', w);
  text(ctx, phase2 ? 'STEP 4 · WEIGHTED SUM · BOTH ROWS' : 'STEP 4 · WEIGHTED SUM · ROW 1', 540, 236, { size: 40, weight: 700, family: 'mono', color: CYAN, align: 'center' });
  text(ctx, 'row 1: 0.6698(1,2) + 0.3302(3,4)', 540, 288, { size: 36, weight: 700, family: 'mono', color: withAlpha(WHITE, 0.8), align: 'center', alpha: clamp(env.phase(phase2 ? 'mix2' : 'mix1').local / 0.3) });
  if (phase2) {
    text(ctx, 'row 2: 0.5(1,2) + 0.5(3,4)', 540, 328, { size: 36, weight: 700, family: 'mono', color: withAlpha(WHITE, 0.8), align: 'center', alpha: clamp(cue('half') / 0.4 + 0.001) });
  }
  if (!phase2) {
    const bandP = clamp(env.phase('mix1').local / 0.4);
    mixBand(ctx, env, 470, { wA: '0.6698', wB: '0.3302', outText: '', outP: 0, showOut: false, accentA: CYAN, accentB: MAG, bandP });
  } else {
    const outP1 = easeOut(clamp(cue('gives') / 0.7));
    const t1 = outP1 >= 1 ? '1.6604  2.6604' : `${fmt4(lerp(0, 1.6604, outP1))}  ${fmt4(lerp(0, 2.6604, outP1))}`;
    mixBand(ctx, env, 430, { wA: '0.6698', wB: '0.3302', outText: t1, outP: outP1, showOut: true, accentA: CYAN, accentB: MAG, bandP: 1 });
    const bandP2 = clamp(cue('half') / 0.5 + 0.001);
    const outP2 = easeOut(clamp(cue('three') / 0.5));
    const t2 = outP2 >= 1 ? '2      3' : `${fmt4(lerp(0, 2, outP2))}   ${fmt4(lerp(0, 3, outP2))}`;
    mixBand(ctx, env, 590, { wA: '0.5', wB: '0.5', outText: t2, outP: outP2, showOut: true, accentA: CYAN, accentB: MAG, bandP: bandP2 });
  }
}

function wallReveal(ctx, env) {
  const ph = env.phase('reveal');
  const cue = (w) => env.cue('reveal', w);
  text(ctx, 'FINAL OUTPUT', 540, 252, { size: 56, weight: 800, family: 'display', color: AMBER, align: 'center', alpha: clamp(cue('final') / 0.3) });
  const vals = [['1.6604', '2.6604'], ['2', '3']];
  const cell = 180, gap = 14, total = 2 * cell + gap;
  const x0 = 540 - total / 2, y0 = 460 - total / 2;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const i = r * 2 + c;
      const p = easeOutBack(clamp((ph.p - 0.05 - i * 0.1) / 0.3));
      cellBox(ctx, x0 + c * (cell + gap), y0 + r * (cell + gap), cell, cell, vals[r][c], { size: 48, scale: p, alpha: clamp(p * 2), stroke: withAlpha(AMBER, 0.85), col: AMBER, fill: '#1A1408' });
    }
  }
  pill(ctx, 'LOCK IT IN', 540, 690, { bg: AMBER, col: INK, alpha: clamp(cue('lock') / 0.3), scale: easeOutBack(clamp(cue('lock') / 0.3)) });
}

function wallScaleup(ctx, env) {
  const ph = env.phase('scaleup');
  text(ctx, 'SAME MATHS · SCALED UP', 540, 250, { size: 40, weight: 700, family: 'mono', color: CYAN, align: 'center' });
  const stats = [
    { s: '64 TOKENS', x: 330, y: 400 },
    { s: '4 HEADS', x: 750, y: 400 },
    { s: 'KEY DIM 32', x: 330, y: 560 },
    { s: '8 LAYERS', x: 750, y: 560 },
  ];
  stats.forEach((st, i) => {
    const p = easeOutBack(clamp((ph.p - 0.08 - i * 0.14) / 0.3));
    pill(ctx, st.s, st.x, st.y, { size: 44, h: 100, padX: 30, scale: p, alpha: clamp(p * 2), stroke: withAlpha(i % 2 ? MAG : CYAN, 0.8), col: i % 2 ? MAG : CYAN });
  });
  text(ctx, 'CIFAR-100 ViT NOTEBOOK', 540, 680, { size: 36, weight: 700, family: 'mono', color: withAlpha(WHITE, 0.7), align: 'center', alpha: clamp((ph.p - 0.6) / 0.3) });
}

function wallLock(ctx, env) {
  const cue = (w) => env.cue('lock', w);
  text(ctx, 'SAME 4 STEPS', 540, 400, { size: 76, weight: 800, family: 'display', color: WHITE, align: 'center', alpha: clamp(cue('four') / 0.3) });
  text(ctx, 'EVERY HEAD · EVERY LAYER', 540, 500, { size: 48, weight: 800, family: 'display', color: AMBER, align: 'center', alpha: clamp(cue('every') / 0.3) });
  text(ctx, 'THAT IS ATTENTION', 540, 590, { size: 40, weight: 700, family: 'mono', color: CYAN, align: 'center', alpha: clamp(cue('attention') / 0.3) });
}

// ── stage furniture ──
function card(ctx, x, y, angle, letter, vals, faceUp, popP, accent) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(Math.max(0.01, popP), Math.max(0.01, popP));
  rr(ctx, -38, -48, 76, 96, 10);
  ctx.fillStyle = '#1C1C2E';
  ctx.fill();
  ctx.strokeStyle = withAlpha(accent, 0.75);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (faceUp) {
    setFont(ctx, { size: 36, weight: 700, family: 'mono' });
    ctx.fillStyle = accent;
    ctx.fillText(letter, 0, -18);
    ctx.fillStyle = WHITE;
    ctx.fillText(vals, 0, 26);
  } else {
    setFont(ctx, { size: 40, weight: 800, family: 'display' });
    ctx.fillStyle = withAlpha(WHITE, 0.35);
    ctx.fillText('?', 0, 4);
  }
  ctx.restore();
}

function podium(ctx, t, env, cx, accent, tokenLabel, cards) {
  const faceUp = env.reached('setup');
  const popP = faceUp ? easeOutBack(clamp(env.phase('setup').local / 0.4)) : 1;
  const lit = env.is('reveal') ? (Math.sin(t * 10) > 0 ? 1 : 0.25) : env.reached('lock') ? 1 : 0;
  // front face
  ctx.fillStyle = '#12121E';
  ctx.beginPath();
  ctx.moveTo(cx - 110, 980); ctx.lineTo(cx + 110, 980); ctx.lineTo(cx + 140, 1150); ctx.lineTo(cx - 140, 1150);
  ctx.closePath();
  ctx.fill();
  // top surface
  ctx.fillStyle = '#1A1A2A';
  ctx.beginPath();
  ctx.moveTo(cx - 110, 980); ctx.lineTo(cx + 110, 980); ctx.lineTo(cx + 92, 944); ctx.lineTo(cx - 92, 944);
  ctx.closePath();
  ctx.fill();
  // rim light
  ctx.strokeStyle = withAlpha(accent, 0.85);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 110, 980); ctx.lineTo(cx - 140, 1150);
  ctx.moveTo(cx + 110, 980); ctx.lineTo(cx + 140, 1150);
  ctx.stroke();
  // buzzer
  ctx.fillStyle = lit > 0.5 ? '#FF4D6A' : '#3A1A24';
  ctx.beginPath();
  ctx.arc(cx, 1015, 20, 0, TAU);
  ctx.fill();
  if (lit > 0.5) {
    ctx.fillStyle = withAlpha('#FF4D6A', 0.25 * lit);
    ctx.beginPath();
    ctx.arc(cx, 1015, 34, 0, TAU);
    ctx.fill();
  }
  text(ctx, tokenLabel, cx, 1105, { size: 36, weight: 700, family: 'mono', color: accent, align: 'center' });
  // cards
  cards.forEach((c) => {
    card(ctx, cx + c.dx, 908 + c.dy, c.angle, c.letter, c.vals, faceUp, popP, accent);
  });
}

function hostFigure(ctx, t, env) {
  const lockA = env.reached('lock') ? clamp(env.phase('lock').local / 0.5) : 0;
  const pool = ctx.createRadialGradient(540, 1140, 20, 540, 1140, 200);
  pool.addColorStop(0, withAlpha('#FFE9C9', 0.10));
  pool.addColorStop(1, withAlpha('#FFE9C9', 0));
  ctx.fillStyle = pool;
  ctx.fillRect(340, 1000, 400, 160);
  const handX = lerp(655, 636, lockA);
  const handY = lerp(940, 828, lockA);
  ctx.save();
  // body silhouette
  ctx.fillStyle = '#0A0A14';
  ctx.beginPath();
  ctx.moveTo(468, 1150);
  ctx.lineTo(612, 1150);
  ctx.lineTo(588, 962);
  ctx.lineTo(492, 962);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(540, 908, 38, 0, TAU);
  ctx.fill();
  // rim light
  ctx.strokeStyle = withAlpha(CYAN, 0.55);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(540, 908, 38, Math.PI * 0.9, Math.PI * 1.9);
  ctx.stroke();
  // arm + remote
  ctx.strokeStyle = '#0A0A14';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(582, 975);
  ctx.lineTo(handX, handY);
  ctx.stroke();
  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(-0.5 - lockA * 0.5);
  rr(ctx, -14, -24, 28, 48, 6);
  ctx.fillStyle = '#1A1A28';
  ctx.fill();
  ctx.strokeStyle = withAlpha(WHITE, 0.3);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#FF4D6A';
  ctx.beginPath();
  ctx.arc(0, -14, 5, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function audience(ctx, t) {
  for (let i = 0; i < 9; i++) {
    const x = 60 + i * 120;
    const bob = Math.sin(t * 2 + i * 1.7) * 4;
    ctx.fillStyle = '#0D0D18';
    ctx.beginPath();
    ctx.arc(x, 1155 + bob, 24, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, 1218 + bob, 44, 34, 0, 0, TAU);
    ctx.fill();
  }
}

function confetti(ctx, env) {
  if (!env.is('reveal')) return;
  const age = env.cue('reveal', 'final');
  if (age <= 0) return;
  const r = rng(142);
  const cols = [CYAN, MAG, AMBER, '#FFFFFF'];
  for (let i = 0; i < 46; i++) {
    const x0 = r() * W;
    const vy = 120 + r() * 220;
    const ph = r() * TAU;
    const rot = r() * TAU;
    const yOff = r() * 600;
    const col = cols[i % 4];
    const y = 160 + ((age * vy + yOff) % 560);
    const x = x0 + Math.sin(age * 2.2 + ph) * 36;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot + age * 3);
    ctx.globalAlpha *= 0.9;
    ctx.fillStyle = col;
    ctx.fillRect(-5, -9, 10, 18);
    ctx.restore();
  }
}

// ── scene ──
export default defineVideo({
  id: 142,
  accent: 'sky',
  backdrop: false,
  draw(ctx, t, env) {
    const L = (k) => env.phase(k).local;
    const key = env.current.key;

    // stage background
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#08080F');
    bg.addColorStop(0.6, '#05050B');
    bg.addColorStop(1, '#030306');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const g1 = ctx.createRadialGradient(200, 480, 40, 200, 480, 520);
    g1.addColorStop(0, withAlpha(CYAN, 0.08));
    g1.addColorStop(1, withAlpha(CYAN, 0));
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, 1100);
    const g2 = ctx.createRadialGradient(880, 480, 40, 880, 480, 520);
    g2.addColorStop(0, withAlpha(MAG, 0.08));
    g2.addColorStop(1, withAlpha(MAG, 0));
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, 1100);
    // spotlight cones
    [[230, CYAN], [850, MAG], [540, '#FFE9C9']].forEach(([x, col], i) => {
      const cone = ctx.createLinearGradient(0, 0, 0, 1000);
      cone.addColorStop(0, withAlpha(col, i === 2 ? 0.05 : 0.07));
      cone.addColorStop(1, withAlpha(col, 0));
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(x - 30, 0);
      ctx.lineTo(x + 30, 0);
      ctx.lineTo(x + 220, 1000);
      ctx.lineTo(x - 220, 1000);
      ctx.closePath();
      ctx.fill();
    });

    // LED wall
    wallBase(ctx, t);
    ctx.save();
    rr(ctx, SCREEN.x, SCREEN.y, SCREEN.w, SCREEN.h, 12);
    ctx.clip();
    if (key === 'hook') wallHook(ctx, env);
    else if (key === 'setup') wallSetup(ctx, env);
    else if (key === 'dot') wallDot(ctx, env);
    else if (key === 'scale') wallScale(ctx, env);
    else if (key === 'soft1') wallSoft(ctx, env, 1);
    else if (key === 'soft2') wallSoft(ctx, env, 2);
    else if (key === 'mix1') wallMix(ctx, env, false);
    else if (key === 'mix2') wallMix(ctx, env, true);
    else if (key === 'reveal') wallReveal(ctx, env);
    else if (key === 'scaleup') wallScaleup(ctx, env);
    else if (key === 'lock') wallLock(ctx, env);
    // beat-cut flash
    const flashA = clamp(1 - L(key) / 0.15) * 0.22;
    if (flashA > 0) {
      ctx.fillStyle = `rgba(255,255,255,${flashA})`;
      ctx.fillRect(SCREEN.x, SCREEN.y, SCREEN.w, SCREEN.h);
    }
    ctx.restore();
    chaseLights(ctx, t, key === 'lock' ? 9 : 5);

    // podiums + host + audience
    podium(ctx, t, env, 230, CYAN, 'TOKEN A', [
      { dx: -86, dy: 10, angle: -0.14, letter: 'Q', vals: '1 0' },
      { dx: 0, dy: 0, angle: 0, letter: 'K', vals: '1 0' },
      { dx: 86, dy: 10, angle: 0.14, letter: 'V', vals: '1 2' },
    ]);
    podium(ctx, t, env, 850, MAG, 'TOKEN B', [
      { dx: -86, dy: 10, angle: -0.14, letter: 'Q', vals: '0 1' },
      { dx: 0, dy: 0, angle: 0, letter: 'K', vals: '1 1' },
      { dx: 86, dy: 10, angle: 0.14, letter: 'V', vals: '3 4' },
    ]);
    hostFigure(ctx, t, env);
    confetti(ctx, env);
    audience(ctx, t);

    // calm dark gradient over caption + meta bands
    const calm = ctx.createLinearGradient(0, 1150, 0, 1420);
    calm.addColorStop(0, 'rgba(3,3,6,0)');
    calm.addColorStop(1, 'rgba(3,3,6,0.92)');
    ctx.fillStyle = calm;
    ctx.fillRect(0, 1150, W, H - 1150);

    vignette(ctx, 0.55);
    grain(ctx, t, 0.05);
  },
});
