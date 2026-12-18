// Q04 · Filtering & Point Ops — associativity: fuse the tiny kernels before touching the huge image.
// (I * F1) * F2 * F3 = I * (F1 * F2 * F3): kernel-kernel math is cheap, full-image passes are not.

import {
  defineVideo, PALETTE, soft, withAlpha, mix, clamp, lerp, segEase, easeInOut, easeOut, pop, rng,
  text, wrapText, measureText, pill, fillRound, arrow, group,
  choiceCard, answerBanner, questionCard, drawMatrix, drawCheck, drawCross, View3D,
} from '../lib/kit.js';

const ACCENT = PALETTE.indigo;
const AMBER = PALETTE.amber;
const AMBER_INK = '#B45309';

// --- Deterministic kernel math, precomputed once at module load -----------------------
// Three small 3×3 linear kernels (blur, sobel-x, laplacian); fusing them gives one 7×7 kernel.
const F1 = [[1, 2, 1], [2, 4, 2], [1, 2, 1]];
const F2 = [[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]];
const F3 = [[0, 1, 0], [1, -4, 1], [0, 1, 0]];
const KERNELS = [F1, F2, F3];

function conv2(a, b) {
  const ra = a.length, ca = a[0].length, rb = b.length, cb = b[0].length;
  const out = Array.from({ length: ra + rb - 1 }, () => Array(ca + cb - 1).fill(0));
  for (let i = 0; i < ra; i++) {
    for (let j = 0; j < ca; j++) {
      for (let k = 0; k < rb; k++) {
        for (let l = 0; l < cb; l++) out[i + k][j + l] += a[i][j] * b[k][l];
      }
    }
  }
  return out;
}
const FUSED = conv2(conv2(F1, F2), F3); // 7×7

// Deterministic intensity pattern for the "huge image" strip.
const rand = rng(404);
const IMG = Array.from({ length: 3 }, () => Array.from({ length: 14 }, () => rand()));

// Beat-local progress helper: P(a, b) eases from fraction a to fraction b of the beat duration,
// so every animation survives real voiceover timings replacing the estimated ones.
function beatProg(env, key) {
  const b = env.phase(key);
  const D = Math.max(0.001, b.dur);
  const L = b.local;
  return { L, D, frac: clamp(L / D), P: (a, c, fn = easeOut) => segEase(L, a * D, c * D, fn) };
}

// --- Shared little rigs ----------------------------------------------------------------

// Image plane on a pedestal, drawn in a View3D. Same rig for both paths: it is the same image.
function drawRig(ctx, v, alpha) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  v.box(ctx, { x: 0, y: -0.5, z: 0, w: 3.4, h: 0.84, d: 1.5, fill: PALETTE.paperDeep, stroke: PALETTE.hairline, strokeWidth: 2 });
  v.box(ctx, { x: 0, y: 0, z: 0, w: 4.8, h: 0.16, d: 2.2, fill: soft(ACCENT, 0.82), stroke: withAlpha(ACCENT, 0.35), strokeWidth: 2 });
  // Pixel dots on the plane top so it reads as an image, not an empty slab.
  for (let gi = 0; gi < 9; gi++) {
    for (let gj = 0; gj < 5; gj++) {
      const gx = -2.4 + gi * 0.6;
      const gz = -1.1 + gj * 0.55;
      const tone = IMG[gj % 3][(gi * 2 + gj) % 14];
      v.point(ctx, [gx, 0.09, gz], { r: 4.5, color: mix(soft(ACCENT, 0.75), ACCENT, tone), alpha: 0.5 });
    }
  }
  ctx.restore();
}

// A translucent stamp quad on the plane top, centred at world (x, z), half-size h.
function stampQuad(ctx, v, x, z, h, col, alpha) {
  v.poly(ctx, [
    [x - h, 0.1, z - h], [x + h, 0.1, z - h], [x + h, 0.1, z + h], [x - h, 0.1, z + h],
  ], { fill: col, alpha });
}

// Segmented pass-cost bar: `slots` segments, `done` fully filled, `partial` fills the next one.
function drawPassBar(ctx, x, y, w, h, slots, done, partial, col, alpha) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  const gap = 10;
  const sw = (w - gap * (slots - 1)) / slots;
  for (let i = 0; i < slots; i++) {
    const sx = x + i * (sw + gap);
    fillRound(ctx, sx, y, sw, h, h / 2, withAlpha(PALETTE.ink, 0.07), {});
    if (i < done) fillRound(ctx, sx, y, sw, h, h / 2, col, {});
    else if (i === done && partial > 0.01) fillRound(ctx, sx, y, Math.max(h, sw * clamp(partial)), h, h / 2, withAlpha(col, 0.55), {});
  }
  ctx.restore();
}

// One cost-comparison row: label left, bar middle, verdict right.
function drawCostRow(ctx, y, label, slots, total, col, value, good, alpha, fillP) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  text(ctx, label, 72, y + 24, { size: 27, weight: 600, family: 'body', color: PALETTE.inkSoft });
  const tx = 440, tw = 340, th = 28;
  fillRound(ctx, tx, y + 6, tw, th, th / 2, withAlpha(PALETTE.ink, 0.07), {});
  const fw = (tw / total) * slots * clamp(fillP);
  if (fw > 2) fillRound(ctx, tx, y + 6, Math.max(th, fw), th, th / 2, col, {});
  if (good) drawCheck(ctx, tx + tw + 34, y + 20, 13, { color: PALETTE.green, width: 6 });
  else drawCross(ctx, tx + tw + 34, y + 20, 11, { color: PALETTE.red, width: 6 });
  text(ctx, value, tx + tw + 56, y + 24, { size: 27, weight: 700, family: 'body', color: good ? PALETTE.greenInk : PALETTE.redInk });
  ctx.restore();
}

// --- Beat 1 · hook ---------------------------------------------------------------------

function drawHook(ctx, t, env) {
  const { L, P } = beatProg(env, 'hook');
  const card = questionCard(ctx, {
    x: 72, y: 260, w: 936, text: env.entry.question, accent: ACCENT, size: 46,
    p: P(0, 0.18), kicker: 'THE QUESTION · Q04',
  });
  const top = card.y + card.h + 40;

  // Three tiny kernels queue above the huge image, each ready to stamp it.
  const centers = [300, 540, 780];
  centers.forEach((cx, i) => {
    const a = P(0.15 + i * 0.07, 0.3 + i * 0.07);
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha *= a;
    text(ctx, `F${i + 1}`, cx, top - 2, { size: 28, weight: 700, family: 'mono', color: ACCENT, align: 'center' });
    drawMatrix(ctx, cx - 51, top + 14, { values: KERNELS[i], cell: 30, gap: 6, accent: ACCENT, showValues: false, radius: 8 });
    const ar = P(0.3 + i * 0.07, 0.45 + i * 0.07);
    arrow(ctx, cx, top + 124, cx, top + 124 + 36 * ar, { color: AMBER, width: 5, head: 15, alpha: ar });
    ctx.restore();
  });

  // The huge image: a wide panel of pixels with a slow scan band teasing the sweeps.
  const imgY = top + 172;
  const imgA = P(0.25, 0.42);
  ctx.save();
  ctx.globalAlpha *= imgA;
  fillRound(ctx, 132, imgY, 816, 220, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.18), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
  });
  ctx.save();
  ctx.beginPath();
  ctx.rect(132, imgY, 816, 220);
  ctx.clip();
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 16; c++) {
      const v = IMG[r % 3][c % 14];
      fillRound(ctx, 172 + c * 47, imgY + 40 + r * 39.3, 30, 30, 8, mix(soft(ACCENT, 0.93), soft(ACCENT, 0.5), v), {});
    }
  }
  const bandX = 132 + (((L * 0.22) % 1) * 900) - 60;
  fillRound(ctx, bandX, imgY, 90, 220, 20, withAlpha(AMBER, 0.12), {});
  ctx.restore();
  ctx.restore();

  const pulse = 0.78 + 0.22 * Math.sin(t * 3.4);
  pill(ctx, 'three full-image sweeps?', 540, imgY + 256, {
    bg: soft(AMBER, 0.84), fg: AMBER_INK, size: 32, padX: 26, padY: 14, align: 'center',
    alpha: P(0.45, 0.6) * pulse,
  });
}

// --- Beat 2 · see: the race between path A (3 passes) and path B (fuse, then 1 pass) -----

function drawSee(ctx, t, env) {
  const { L, D, frac, P } = beatProg(env, 'see');
  const intro = P(0, 0.1);

  // ---- Path A (top): three sequential full-image sweeps ----
  pill(ctx, 'PATH A · filter the image three times', 72, 222, {
    bg: soft(AMBER, 0.86), fg: AMBER_INK, size: 26, padX: 20, padY: 12, alpha: intro,
  });
  const winA = (i) => [0.16 + 0.21 * i, 0.16 + 0.21 * (i + 1)];
  const doneA = [0, 1, 2].filter((i) => frac >= winA(i)[1]).length;
  let partialA = 0;
  for (let i = 0; i < 3; i++) {
    const [a, b] = winA(i);
    if (frac >= a && frac < b) partialA = (frac - a) / (b - a);
  }
  pill(ctx, `passes ${doneA} / 3`, 1008, 222, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 20, padY: 12, align: 'right', alpha: intro,
  });

  const vA = new View3D({ cx: 540, cy: 462, scale: 78, yaw: -0.55 + Math.sin(t * 0.3) * 0.05, pitch: 0.5, dist: 10 });
  drawRig(ctx, vA, intro);
  vA.label(ctx, 'the huge image', [0, 0, 1.35], { dy: 36, size: 26, color: PALETTE.muted, bg: withAlpha(PALETTE.paper, 0.82), alpha: intro });
  for (let i = 0; i < 3; i++) {
    const [a, b] = winA(i);
    const lane = (i - 1) * 0.7; // each pass sweeps its own lane so chips never overlap
    const active = frac >= a && frac <= b;
    const done = frac > b;
    // Finished chips fade out (the pass bar keeps the score); waiting chips queue off the left edge.
    const fade = done ? clamp(1 - (frac - b) / 0.06) : 1;
    if (fade <= 0.01) continue;
    let x = -2.9;
    if (active) x = lerp(-2.05, 2.05, easeInOut((frac - a) / (b - a)));
    else if (done) x = 2.05;
    const dim = (active ? 1 : 0.4) * fade;
    if (active) stampQuad(ctx, vA, x, lane, 0.31, AMBER, 0.3 * intro);
    vA.box(ctx, {
      x, y: 1.05, z: lane, w: 0.62, h: 0.12, d: 0.62,
      fill: active ? AMBER : soft(AMBER, 0.55),
      stroke: active ? PALETTE.white : withAlpha(AMBER, 0.4), strokeWidth: 2,
      alpha: dim * intro,
    });
    if (active) vA.label(ctx, `F${i + 1}`, [x, 1.05, lane], { dy: -36, size: 26, color: AMBER_INK, bg: withAlpha(PALETTE.paper, 0.85) });
  }
  drawPassBar(ctx, 72, 606, 936, 30, 3, doneA, partialA, AMBER, intro);
  text(ctx, 'three sweeps of the whole image', 540, 678, {
    size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: intro,
  });

  // ---- Path B (bottom): the three kernels fuse into one 7×7, then a single sweep ----
  pill(ctx, 'PATH B · fuse the kernels first', 72, 712, {
    bg: soft(ACCENT, 0.86), fg: ACCENT, size: 26, padX: 20, padY: 12, alpha: intro,
  });
  const fuseWin = [0.16, 0.44];
  const sweepB = [0.56, 0.86];
  const doneB = frac >= sweepB[1] ? 1 : 0;
  const partialB = frac >= sweepB[0] && frac < sweepB[1] ? (frac - sweepB[0]) / (sweepB[1] - sweepB[0]) : 0;
  const bLabel = doneB ? 'passes 1 / 1'
    : frac >= sweepB[0] ? 'sweeping once…'
    : frac >= fuseWin[1] ? 'fused · ready'
    : frac >= fuseWin[0] ? 'fusing…'
    : 'passes 0 / 1';
  pill(ctx, bLabel, 1008, 712, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 20, padY: 12, align: 'right', alpha: intro,
  });

  const vB = new View3D({ cx: 540, cy: 975, scale: 78, yaw: -0.55 + Math.sin(t * 0.3 + 1.2) * 0.05, pitch: 0.5, dist: 10 });
  drawRig(ctx, vB, intro);

  // The three small kernels converge to the centre and dissolve into the fused kernel.
  const fp = clamp((frac - fuseWin[0]) / (fuseWin[1] - fuseWin[0]));
  const starts = [[-2.6, -0.7], [-2.6, 0], [-2.6, 0.7]];
  starts.forEach(([sx, sz], i) => {
    const e = easeInOut(clamp(fp * 1.2 - i * 0.06));
    const a = (1 - clamp((fp - 0.72) / 0.28)) * intro;
    if (a <= 0.01) return;
    vB.box(ctx, {
      x: lerp(sx, 0, e), y: 1.05, z: lerp(sz, 0, e), w: 0.62, h: 0.12, d: 0.62,
      fill: soft(ACCENT, 0.35), stroke: withAlpha(ACCENT, 0.5), strokeWidth: 2, alpha: a,
    });
  });

  // The fused 7×7 kernel pops into existence, slides to the start, then sweeps once.
  const fpop = pop(L, fuseWin[1] * D, 0.3 * D);
  if (fpop > 0) {
    let fx = 0;
    if (frac >= sweepB[0]) fx = lerp(-1.65, 1.65, easeInOut(clamp((frac - sweepB[0]) / (sweepB[1] - sweepB[0]))));
    else if (frac > fuseWin[1]) fx = lerp(0, -1.65, easeInOut(clamp((frac - fuseWin[1]) / (sweepB[0] - fuseWin[1]))));
    const fs = 0.55 + 0.45 * clamp(fpop);
    const sweeping = frac >= sweepB[0] && frac <= sweepB[1];
    if (sweeping) stampQuad(ctx, vB, fx, 0, 0.72, ACCENT, 0.26 * intro);
    vB.box(ctx, {
      x: fx, y: 1.05, z: 0, w: 1.45 * fs, h: 0.14, d: 1.45 * fs,
      fill: ACCENT, stroke: PALETTE.white, strokeWidth: 2.5, alpha: clamp(fpop * 1.4) * intro,
    });
    if (fpop > 0.6) {
      vB.label(ctx, 'fused kernel · 7×7', [fx, 1.05, 0], { dy: -44, size: 26, color: ACCENT, bg: withAlpha(PALETTE.paper, 0.85), alpha: intro });
    }
  }
  drawPassBar(ctx, 72, 1120, 936, 30, 3, doneB, partialB, ACCENT, intro);
  text(ctx, 'one sweep after fusing', 540, 1196, {
    size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: intro,
  });
}

// --- Beat 3 · test: the tempting traps, ruled out one by one -----------------------------

function drawTest(ctx, t, env) {
  const { P } = beatProg(env, 'test');
  pill(ctx, 'WHICH OPTION ACTUALLY SAVES WORK?', 72, 222, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: P(0, 0.08), letterSpacing: 1.2,
  });
  const whys = {
    A: 'Fusing merges weights into a bigger kernel. Nothing is removed.',
    B: 'Asymmetric kernels stay asymmetric. No symmetry is forced.',
    C: 'Still standing. This one is revealed next.',
    D: 'A bigger fused kernel still needs border handling.',
  };
  let y = 300;
  env.entry.options.forEach((opt, i) => {
    const enter = P(0.05 + i * 0.05, 0.15 + i * 0.05);
    const settled = P(0.3 + i * 0.07, 0.42 + i * 0.07, easeInOut);
    const isCorrect = !!opt.correct;
    const state = isCorrect ? 'focus' : settled > 0.5 ? 'wrong' : 'idle';
    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 24, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });
    y += card.h + 10;
    const wa = P(0.34 + i * 0.07, 0.46 + i * 0.07);
    if (wa > 0) {
      ctx.save();
      ctx.globalAlpha *= wa;
      if (isCorrect) drawCheck(ctx, 94, y + 13, 11, { color: ACCENT, width: 5 });
      else drawCross(ctx, 94, y + 13, 9, { color: PALETTE.red, width: 5 });
      const wr = wrapText(ctx, whys[opt.letter], 118, y, 870, {
        size: 26, weight: 600, family: 'body', color: isCorrect ? ACCENT : PALETTE.redInk, lineHeight: 34,
      });
      ctx.restore();
      y += wr.height + 8;
    }
    y += 20;
  });

  // The quiz's own hint, as a calm closing card.
  const ha = P(0.72, 0.88);
  if (ha > 0) {
    y += 12;
    const drop = (1 - ha) * 20;
    ctx.save();
    ctx.globalAlpha *= ha;
    fillRound(ctx, 72, y + drop, 936, 148, 28, soft(ACCENT, 0.9), { stroke: withAlpha(ACCENT, 0.2), strokeWidth: 2 });
    pill(ctx, 'QUIZ HINT', 100, y + drop + 22, { bg: ACCENT, fg: PALETTE.white, size: 26, padX: 16, padY: 9, letterSpacing: 1.5 });
    wrapText(ctx, 'Compare filtering the huge image three times against combining the filters first.', 100, y + drop + 70, 880, {
      size: 28, weight: 600, family: 'body', color: PALETTE.inkSoft, lineHeight: 36,
    });
    ctx.restore();
  }
}

// --- Beat 4 · why: answer C + the fusion equation + one pass vs three ---------------------

function drawWhy(ctx, t, env) {
  const { L, D, P } = beatProg(env, 'why');
  const optC = env.entry.options.find((o) => o.correct);
  const enter = P(0, 0.1);
  const card = choiceCard(ctx, {
    x: 72, y: 216, w: 936, letter: optC.letter, text: optC.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });
  const banner = answerBanner(ctx, {
    x: 72, y: 216 + card.h + 14, w: 936, letter: optC.letter,
    text: '(I * F1) * F2 * F3 = I * (F1 * F2 * F3). Fuse first, filter once.',
    accent: ACCENT, appear: P(0.06, 0.18), size: 29,
  });

  // Fusion row: F1 * F2 * F3 = one fused 7×7 kernel (real convolved values).
  let y = 216 + card.h + 14 + banner.h + 36;
  const cellS = 42, gapS = 6, small = 3 * cellS + 2 * gapS;
  const cellB = 26, gapB = 4, big = 7 * cellB + 6 * gapB;
  const opW = 44, eqW = 54;
  const totalW = small * 3 + opW * 2 + eqW + big;
  let x = 540 - totalW / 2;
  const rowY = y + (big - small) / 2;
  KERNELS.forEach((m, i) => {
    const a = P(0.08 + i * 0.05, 0.16 + i * 0.05);
    drawMatrix(ctx, x, rowY, { values: m, cell: cellS, gap: gapS, accent: ACCENT, showValues: false, appear: a, radius: 10 });
    text(ctx, `F${i + 1}`, x + small / 2, y + big + 30, { size: 26, weight: 700, family: 'mono', color: ACCENT, align: 'center', alpha: a });
    x += small;
    if (i < 2) {
      text(ctx, '*', x + opW / 2, rowY + small / 2 + 13, {
        size: 40, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center', alpha: P(0.13 + i * 0.05, 0.2 + i * 0.05),
      });
      x += opW;
    }
  });
  text(ctx, '=', x + eqW / 2, rowY + small / 2 + 13, {
    size: 40, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center', alpha: P(0.24, 0.3),
  });
  x += eqW;
  const fpop = pop(L, 0.28 * D, 0.22 * D);
  if (fpop > 0) {
    group(ctx, { x: x + big / 2, y: y + big / 2, scale: 0.6 + 0.4 * clamp(fpop, 0, 1.1), alpha: clamp(fpop * 1.5) }, () => {
      drawMatrix(ctx, -big / 2, -big / 2, { values: FUSED, cell: cellB, gap: gapB, accent: soft(ACCENT, 0.4), showValues: false, radius: 6 });
    });
    text(ctx, 'fused · 7×7', x + big / 2, y + big + 30, { size: 26, weight: 700, family: 'mono', color: ACCENT, align: 'center', alpha: clamp(fpop) });
  }
  y += big + 50;

  // The payoff: the huge image gets one sweep from the fused kernel.
  const stripA = P(0.34, 0.44);
  pill(ctx, 'one pass over the huge image', 540, y, {
    bg: soft(ACCENT, 0.86), fg: ACCENT, size: 27, padX: 22, padY: 12, align: 'center', alpha: stripA,
  });
  y += 74;
  const cols = 14, rows = 3, cellI = 44, gapI = 6;
  const stripW = cols * cellI + (cols - 1) * gapI;
  const stripH = rows * cellI + (rows - 1) * gapI;
  const sx0 = 540 - stripW / 2;
  ctx.save();
  ctx.globalAlpha *= stripA;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = IMG[r][c];
      fillRound(ctx, sx0 + c * (cellI + gapI), y + r * (cellI + gapI), cellI, cellI, 10,
        mix(soft(ACCENT, 0.93), soft(ACCENT, 0.5), v), { stroke: withAlpha(ACCENT, 0.15), strokeWidth: 1.5 });
    }
  }
  // A single sweep, driven by beat progress (not a loop): the fused kernel crosses once.
  const stampW = 3 * cellI + 2 * gapI;
  const sp = segEase(L, 0.4 * D, 0.85 * D, easeInOut);
  const stampX = sx0 + sp * (stripW - stampW);
  fillRound(ctx, stampX, y - 6, stampW, stripH + 12, 16, withAlpha(ACCENT, 0.14), { stroke: withAlpha(ACCENT, 0.55), strokeWidth: 3 });
  ctx.restore();
  y += stripH + 36;

  // Cost comparison on one shared scale: three passes vs one.
  const barA = P(0.48, 0.58);
  drawCostRow(ctx, y, 'filter three times', 3, 3, AMBER, '3 passes', false, barA, P(0.48, 0.78));
  drawCostRow(ctx, y + 62, 'fuse, then filter once', 1, 3, ACCENT, '1 pass', true, barA, P(0.54, 0.84));
}

// --- Beat 5 · recap: the rule, the formula, the chips -------------------------------------

function drawRecap(ctx, t, env) {
  const { P } = beatProg(env, 'recap');
  const enter = P(0, 0.12);
  pill(ctx, 'REMEMBER THIS', 540, 250, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2, alpha: enter,
  });

  const r1 = P(0.04, 0.16);
  ctx.save();
  ctx.globalAlpha *= r1;
  text(ctx, 'Fuse before', 540, 440 + (1 - r1) * 26, { size: 104, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -2 });
  text(ctx, 'you filter.', 540, 570 + (1 - r1) * 26, { size: 104, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -2 });
  ctx.restore();
  const uw = measureText(ctx, 'you filter.', { size: 104, weight: 800, family: 'display', letterSpacing: -2 });
  fillRound(ctx, 540 - uw / 2, 592, uw * P(0.14, 0.34), 12, 6, ACCENT, { alpha: enter });

  const fa = P(0.2, 0.34);
  if (fa > 0) {
    ctx.save();
    ctx.globalAlpha *= fa;
    const cy0 = 660 + (1 - fa) * 24;
    fillRound(ctx, 132, cy0, 816, 200, 30, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.22), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
    });
    text(ctx, '(I * F1) * F2 * F3', 540, cy0 + 82, { size: 44, weight: 700, family: 'mono', color: PALETTE.ink, align: 'center' });
    text(ctx, '= I * (F1 * F2 * F3)', 540, cy0 + 152, { size: 44, weight: 700, family: 'mono', color: ACCENT, align: 'center' });
    ctx.restore();
  }
  pill(ctx, 'convolution is associative', 540, 892, {
    bg: soft(ACCENT, 0.86), fg: ACCENT, size: 27, padX: 22, padY: 12, align: 'center', alpha: P(0.3, 0.42),
  });

  const chips = [
    'three 3×3 kernels  →  one 7×7 kernel',
    'kernel math is tiny  ·  image passes are huge',
    'same result  ·  one sweep instead of three',
  ];
  chips.forEach((c, i) => {
    pill(ctx, c, 540, 972 + i * 74, {
      bg: PALETTE.white, fg: PALETTE.inkSoft, size: 27, padX: 24, padY: 13, align: 'center',
      alpha: P(0.38 + i * 0.07, 0.5 + i * 0.07), stroke: withAlpha(ACCENT, 0.18),
    });
  });
}

// --- Scene --------------------------------------------------------------------------------

export default defineVideo({
  id: 4,
  accent: 'indigo',
  posterBeat: 'why',
  draw(ctx, t, env) {
    const key = env.current?.key;
    if (key === 'hook') drawHook(ctx, t, env);
    else if (key === 'see') drawSee(ctx, t, env);
    else if (key === 'test') drawTest(ctx, t, env);
    else if (key === 'why') drawWhy(ctx, t, env);
    else drawRecap(ctx, t, env);
  },
});
