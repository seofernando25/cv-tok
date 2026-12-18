// Q01 · Filtering & Point Ops — point processing is s = T(r), one pixel at a time.
// A single column lifts through a glowing transfer curve while every neighbor stays flat.

import {
  defineVideo, PALETTE, color, soft, shade, withAlpha, clamp, lerp, seg, segEase, easeInOut, easeOut, easeOutBack, pop, rng,
  text, wrapText, pill, fillRound, circle, line, arrow, flow, dot,
  choiceCard, answerBanner, questionCard, makePlot, View3D,
} from '../lib/kit.js';

const ACCENT = PALETTE.indigo;
const ALT = PALETTE.amber;
const COLS = 8;
const ROWS = 3;

// Deterministic input heights for the pixel columns.
const rand = rng(101);
const INPUT = Array.from({ length: COLS }, () => Array.from({ length: ROWS }, () => 0.18 + rand() * 0.82));
const gamma = (r, g = 0.45) => Math.pow(clamp(r), g);

function slabWorld(c, r, zCenter, height) {
  const x = (c - (COLS - 1) / 2) * 0.78;
  const z = zCenter + (r - (ROWS - 1) / 2) * 0.72;
  return { x, y: height / 2, z, w: 0.6, h: height, d: 0.6 };
}

// Draw the two slabs + per-pixel mapping beams. `focus` is the highlighted pixel index (0..COLS*ROWS-1).
function drawSlabs(ctx, v, { t, focus = -1, beam = 1, dim = 0.35, showInput = true, showOutput = true }) {
  const inZ = 1.55, outZ = -1.55;
  // soft floor grid
  v.grid(ctx, { plane: 'xz', at: -0.02, a: [-3.5, 3.5], b: [-2.9, 2.9], step: 0.72, color: PALETTE.ink, alpha: 0.1, width: 2 });

  // Output slab (far, amber) first for painter's order.
  if (showOutput) {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const idx = r * COLS + c;
        const h = 0.12 + gamma(INPUT[c][r]) * 1.05;
        const box = slabWorld(c, r, outZ, h);
        const active = idx === focus;
        v.box(ctx, { ...box, fill: active ? ALT : soft(ALT, 0.42), stroke: active ? PALETTE.white : null, strokeWidth: 3, alpha: active ? 1 : lerp(1, 0.55, dim) });
      }
    }
  }

  // Mapping beams from each input top to its output top.
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const idx = r * COLS + c;
      const hi = INPUT[c][r];
      const ho = 0.12 + gamma(hi) * 1.05;
      const x = (c - (COLS - 1) / 2) * 0.78;
      const zi = inZ + (r - (ROWS - 1) / 2) * 0.72;
      const zo = outZ + (r - (ROWS - 1) / 2) * 0.72;
      const active = idx === focus;
      const local = active ? beam : 1;
      const ptsA = [x, hi + 0.03, zi];
      const ptsB = [x, ho + 0.03, zo];
      if (!showInput || !showOutput) continue;
      v.line(ctx, ptsA, ptsB, { color: active ? ACCENT : PALETTE.ink, width: active ? 5 : 2, alpha: active ? local : 0.16, dash: active ? null : [6, 8], progress: local });
      if (active) {
        const a = v.project(ptsA), b = v.project(ptsB);
        if (a.visible && b.visible) {
          flow(ctx, [[a.x, a.y], [b.x, b.y]], { t, count: 4, color: ACCENT, size: 7, speed: 0.9, alpha: local });
        }
      }
    }
  }

  // Input slab (near, indigo).
  if (showInput) {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const idx = r * COLS + c;
        const hi = INPUT[c][r];
        const box = slabWorld(c, r, inZ, hi);
        const active = idx === focus;
        v.box(ctx, { ...box, fill: active ? ACCENT : soft(ACCENT, 0.38), stroke: active ? PALETTE.white : null, strokeWidth: 3, alpha: active ? 1 : lerp(1, 0.62, dim) });
      }
    }
  }
}

function drawCurveInset(ctx, { x, y, w, h, kind = 'gamma', t = 0, alpha = 1, highlight = 0.7, accent = ACCENT }) {
  const plot = makePlot(ctx, { x, y, w, h, xmin: 0, xmax: 1, ymin: 0, ymax: 1, accent });
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  fillRound(ctx, x - 28, y - 54, w + 56, h + 112, 28, withAlpha(PALETTE.white, 0.86), { stroke: withAlpha(ACCENT, 0.14), strokeWidth: 2, shadow: { color: 'rgba(21,22,28,0.06)', blur: 22, y: 10 } });
  plot.axes({ ticks: false, labels: false, grid: false, xLabel: 'input r', yLabel: 'output s', alpha: 0.8 });
  const grow = segEase(t, 0, 1.1, easeOut);
  const fn = kind === 'gamma' ? (r) => Math.pow(clamp(r), 0.42) : (r) => (r >= 0.5 ? 1 : 0);
  if (kind === 'gamma') {
    plot.curve(fn, { color: accent, width: 9, progress: grow });
  } else {
    plot.curve([[0, 0], [0.5, 0], [0.5, 1], [1, 1]], { color: accent, width: 9, progress: grow });
  }
  // diagonal reference
  plot.curve((r) => r, { color: PALETTE.muted, width: 3, dash: [8, 10], alpha: 0.55, progress: grow });
  const r = clamp(highlight);
  const s = fn(r);
  plot.dot(r, s, { r: 11, color: accent, alpha: grow });
  plot.vline(r, { y1: s, color: accent, alpha: 0.35 * grow, dash: [5, 8], width: 3 });
  plot.hline(s, { x1: r, color: accent, alpha: 0.35 * grow, dash: [5, 8], width: 3 });
  ctx.restore();
}

// --- HOOK: question card + dramatic single-column lift teaser ---
function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, { x: 72, y: 280, w: 936, text: env.entry.question, accent: ACCENT, size: 50, p: appear, kicker: 'THE QUESTION · Q01' });

  // Below the card: a mini 3D stage where ONE column lifts through a curve, neighbors stay flat.
  const stageTop = card.y + card.h + 40;
  const reveal = segEase(beat.local, 0.5, 1.3, easeOut);
  if (reveal <= 0) return;

  ctx.save();
  ctx.globalAlpha *= reveal;

  const v = new View3D({ cx: 540, cy: stageTop + 310, scale: 150, yaw: -0.38 + Math.sin(t * 0.4) * 0.06, pitch: 0.42, dist: 9 });

  // Floor grid
  v.grid(ctx, { plane: 'xz', at: -0.02, a: [-2.5, 2.5], b: [-1.4, 1.4], step: 0.7, color: PALETTE.ink, alpha: 0.08, width: 2 });

  // 5 columns in a row; the center one (index 2) is the hero.
  const heroIdx = 2;
  const lift = segEase(beat.local, 0.8, 2.0, easeInOut);
  const nCols = 5;
  for (let i = 0; i < nCols; i++) {
    const x = (i - (nCols - 1) / 2) * 0.85;
    const isHero = i === heroIdx;
    const baseH = [0.5, 0.8, 0.65, 0.9, 0.55][i];
    const targetH = isHero ? 0.65 + gamma(0.65) * 1.5 * lift : baseH;
    const h = isHero ? lerp(baseH, targetH, lift) : baseH;
    const col = isHero ? ACCENT : soft(ACCENT, 0.55);
    v.box(ctx, { x, y: h / 2, z: 0, w: 0.55, h, d: 0.55, fill: col, stroke: isHero ? PALETTE.white : null, strokeWidth: 3, alpha: isHero ? 1 : 0.7 });

    // Hero column gets a glowing top dot and a curved trail
    if (isHero && lift > 0.05) {
      const top = v.project([x, h + 0.05, 0]);
      if (top.visible) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 5);
        circle(ctx, top.x, top.y, 18 + pulse * 6, { fill: ALT, alpha: 0.95 });
        circle(ctx, top.x, top.y, 28 + pulse * 10, { stroke: withAlpha(ALT, 0.5), width: 3 });
      }
      // Curved trail from base to top showing the mapping path
      const base = v.project([x, 0.05, 0]);
      if (base.visible && top.visible) {
        const midX = (base.x + top.x) / 2 + 80 * Math.sin(lift * Math.PI);
        const midY = (base.y + top.y) / 2;
        ctx.save();
        ctx.globalAlpha *= 0.6 * lift;
        ctx.strokeStyle = withAlpha(ACCENT, 0.7);
        ctx.lineWidth = 5;
        ctx.setLineDash([10, 12]);
        ctx.beginPath();
        ctx.moveTo(base.x, base.y);
        ctx.quadraticCurveTo(midX, midY, top.x, top.y);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // Label under the stage
  const labelY = stageTop + 580;
  pill(ctx, 'one pixel lifts · neighbors stay flat', 540, labelY, {
    bg: soft(ACCENT, 0.88), fg: ACCENT, size: 28, padX: 24, padY: 14, align: 'center',
    alpha: segEase(beat.local, 1.2, 1.8, easeOut),
  });

  ctx.restore();
}

// --- SEE: curve insets + full 3D slab with per-pixel mapping beams ---
function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const intro = segEase(beat.local, 0, 0.8, easeOut);

  // Two mini curve cards at top: gamma bending and a hard threshold stair.
  drawCurveInset(ctx, { x: 110, y: 285, w: 330, h: 185, kind: 'gamma', t: beat.local - 0.2, alpha: intro, highlight: 0.35 + 0.3 * (0.5 + 0.5 * Math.sin(t * 1.4)), accent: ACCENT });
  drawCurveInset(ctx, { x: 640, y: 285, w: 330, h: 185, kind: 'threshold', t: beat.local - 0.45, alpha: intro, highlight: 0.5 - 0.25 * Math.cos(t * 1.9), accent: ALT });
  pill(ctx, 'gamma  s = r^γ', 275, 238, { bg: soft(ACCENT, 0.86), fg: ACCENT, size: 26, padX: 18, padY: 10, align: 'center', alpha: intro });
  pill(ctx, 'threshold  s = step(r)', 805, 238, { bg: soft(ALT, 0.86), fg: shade(ALT, -0.2), size: 26, padX: 18, padY: 10, align: 'center', alpha: intro });

  // 3D columns in the middle of the stage — the hero visual.
  const v = new View3D({ cx: 540, cy: 920, scale: 105, yaw: -0.44 + Math.sin(t * 0.32) * 0.08, pitch: 0.5, dist: 11 });
  const total = COLS * ROWS;
  const cycle = Math.floor(beat.local / 0.38) % total;
  const focus = cycle;
  ctx.save();
  ctx.globalAlpha *= intro;
  drawSlabs(ctx, v, { t, focus, beam: clamp((beat.local % 0.38) / 0.22), dim: 0.45 });
  ctx.restore();

  ctx.save();
  ctx.globalAlpha *= intro;
  v.label(ctx, 'input r', [-2.9, 0, 2.5], { dx: 10, dy: 26, size: 30, color: PALETTE.inkSoft, align: 'left', bg: withAlpha(PALETTE.paper, 0.82) });
  v.label(ctx, 'output s = T(r)', [3.15, 0, -2.65], { dx: 18, dy: 10, size: 30, color: shade(ALT, -0.25), align: 'right', bg: withAlpha(PALETTE.paper, 0.82) });
  ctx.restore();
}

// --- TEST: options with trap icons on the right, no overlap ---
function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.6, easeOut);
  pill(ctx, 'WHICH ONE IS POINT PROCESSING?', 72, 220, { bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2 });

  // Trap metadata for each wrong option: short label + mini icon type.
  const traps = [
    { label: '3×3 patch', icon: 'grid', note: 'needs neighbors' },
    { label: 'global mix', icon: 'wave', note: 'whole image' },
    { label: 'window sort', icon: 'bars', note: 'ranks pixels' },
    { label: '1 pixel', icon: 'dot', note: 'self only' },
  ];

  const cardW = 700;
  const iconX = 800;
  const iconW = 208;
  let y = 310;

  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.15 + i * 0.16, 0.65 + i * 0.16, easeOut);
    const isCorrect = opt.correct;
    const settled = segEase(beat.local, 1.0 + i * 0.25, 1.5 + i * 0.25, easeInOut);
    const useState = !isCorrect && settled > 0.5 ? 'dim' : 'idle';

    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: cardW, letter: opt.letter, text: opt.text, state: useState,
      accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });

    // Trap icon pill to the right of each card.
    if (enter > 0.3) {
      const trap = traps[i];
      const iconAlpha = segEase(beat.local, 0.5 + i * 0.16, 1.0 + i * 0.16, easeOut);
      const isTrap = !isCorrect;
      const pillBg = isTrap ? withAlpha(PALETTE.redSoft, 0.95) : soft(ACCENT, 0.88);
      const pillFg = isTrap ? PALETTE.redInk : ACCENT;
      const pillStroke = isTrap ? withAlpha(PALETTE.red, 0.3) : withAlpha(ACCENT, 0.3);

      ctx.save();
      ctx.globalAlpha *= iconAlpha;
      const py = y + (card.h - 56) / 2;
      fillRound(ctx, iconX, py, iconW, 56, 28, pillBg, { stroke: pillStroke, strokeWidth: 2 });

      // Mini icon on the left side of the pill.
      const ix = iconX + 32;
      const iy = py + 28;
      if (trap.icon === 'grid') {
        // 3×3 mini grid
        for (let gx = 0; gx < 3; gx++) for (let gy = 0; gy < 3; gy++) {
          circle(ctx, ix - 12 + gx * 12, iy - 12 + gy * 12, 3.5, { fill: pillFg, alpha: 0.8 });
        }
      } else if (trap.icon === 'wave') {
        // Sine wave
        ctx.save();
        ctx.strokeStyle = pillFg;
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let k = 0; k <= 20; k++) {
          const wx = ix - 16 + (k / 20) * 32;
          const wy = iy + Math.sin((k / 20) * Math.PI * 2) * 8;
          if (k === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
        }
        ctx.stroke();
        ctx.restore();
      } else if (trap.icon === 'bars') {
        // Three bars of different heights (sorting)
        const heights = [8, 16, 12];
        heights.forEach((bh, bi) => {
          fillRound(ctx, ix - 14 + bi * 11, iy + 10 - bh, 8, bh, 3, pillFg, { alpha: 0.8 });
        });
      } else {
        // Single dot
        circle(ctx, ix, iy, 8, { fill: pillFg });
        circle(ctx, ix, iy, 14, { stroke: pillFg, width: 2, alpha: 0.4 });
      }

      text(ctx, trap.label, iconX + 56, py + 28, { size: 26, weight: 700, family: 'body', color: pillFg, baseline: 'middle' });
      ctx.restore();
    }

    y += card.h + 18;
  });

  // Bottom summary chip.
  const summaryAlpha = segEase(beat.local, 2.2, 2.8, easeOut);
  if (summaryAlpha > 0) {
    pill(ctx, 'point ops never leave their own pixel', 540, y + 12, {
      bg: PALETTE.ink, fg: PALETTE.paper, size: 27, padX: 26, padY: 14, align: 'center', alpha: summaryAlpha,
      shadow: { color: 'rgba(21,22,28,0.18)', blur: 18, y: 8 },
    });
  }

  // Pixel-count strip: how many input pixels feed one output (the quiz hint).
  const stripTop = y + 110;
  const clusters = [
    { letter: 'A', cx: 175, caption: '9 neighbors', kind: 'patch' },
    { letter: 'B', cx: 415, caption: 'all pixels', kind: 'global' },
    { letter: 'C', cx: 655, caption: '9 ranked', kind: 'window' },
    { letter: 'D', cx: 895, caption: 'just 1', kind: 'self' },
  ];
  clusters.forEach((cl, i) => {
    const a = segEase(beat.local, 2.4 + i * 0.14, 3.0 + i * 0.14, easeOut);
    if (a <= 0) return;
    const isSelf = cl.kind === 'self';
    const dotCol = isSelf ? ACCENT : withAlpha(PALETTE.red, 0.5);
    const chipBg = isSelf ? soft(ACCENT, 0.86) : withAlpha(PALETTE.redSoft, 0.95);
    const chipFg = isSelf ? ACCENT : PALETTE.redInk;
    ctx.save();
    ctx.globalAlpha *= a;
    fillRound(ctx, cl.cx - 23, stripTop, 46, 46, 14, chipBg, {});
    text(ctx, cl.letter, cl.cx, stripTop + 25, { size: 26, weight: 800, color: chipFg, align: 'center', baseline: 'middle' });
    const cy = stripTop + 126;
    if (cl.kind === 'patch' || cl.kind === 'window') {
      for (let gx = -1; gx <= 1; gx++) {
        for (let gy = -1; gy <= 1; gy++) {
          circle(ctx, cl.cx + gx * 34, cy + gy * 34, 9, { fill: dotCol });
        }
      }
      if (cl.kind === 'window') circle(ctx, cl.cx, cy, 17, { stroke: PALETTE.red, width: 3.5 });
    } else if (cl.kind === 'global') {
      for (let gx = -2; gx <= 2; gx++) {
        for (let gy = -2; gy <= 2; gy++) {
          circle(ctx, cl.cx + gx * 22, cy + gy * 22, 6.5, { fill: dotCol });
        }
      }
    } else {
      circle(ctx, cl.cx, cy, 17, { fill: dotCol, stroke: PALETTE.white, width: 4 });
      circle(ctx, cl.cx, cy, 28, { stroke: withAlpha(ACCENT, 0.45), width: 3.5 });
    }
    text(ctx, cl.caption, cl.cx, stripTop + 226, { size: 26, weight: 600, family: 'body', color: isSelf ? ACCENT : PALETTE.inkSoft, align: 'center' });
    ctx.restore();
  });
}

// --- WHY: answer reveal + cleanest mechanism shot ---
function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optD = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.55, easeOut);

  // Answer card + banner on top.
  choiceCard(ctx, { x: 72, y: 232, w: 936, letter: optD.letter, text: optD.text, state: 'correct', accent: ACCENT, size: 31, alpha: enter, appear: enter });
  const banner = answerBanner(ctx, {
    x: 72, y: 348, w: 936, letter: optD.letter, text: 'Point processing applies a mapping s = T(r) independently to every individual pixel intensity.',
    accent: ACCENT, appear: segEase(beat.local, 0.25, 0.9, easeOut), size: 32,
  });

  // Full 3D "one pixel at a time" map below.
  const top = 348 + banner.h + 40;
  const v = new View3D({ cx: 540, cy: top + 360, scale: 92, yaw: -0.46 + Math.sin(t * 0.3) * 0.05, pitch: 0.5, dist: 11 });
  const total = COLS * ROWS;
  const focus = Math.floor(beat.local / 0.26) % total;
  const beam = clamp((beat.local % 0.26) / 0.18);
  drawSlabs(ctx, v, { t, focus, beam, dim: 0.55 });

  ctx.save();
  ctx.globalAlpha *= enter;
  v.label(ctx, 'each column maps alone', [0, 0, 2.95], { dx: 0, dy: 20, size: 29, color: PALETTE.inkSoft, bg: withAlpha(PALETTE.paper, 0.86) });

  // A single glowing ring around the active input top & output top.
  const c = focus % COLS, r = Math.floor(focus / COLS);
  const x = (c - (COLS - 1) / 2) * 0.78;
  const zr = (r - (ROWS - 1) / 2) * 0.72;
  const hi = INPUT[c][r];
  const ho = 0.12 + gamma(hi) * 1.05;
  const ap = v.project([x, hi + 0.03, 1.55 + zr]);
  const bp = v.project([x, ho + 0.03, -1.55 + zr]);
  if (ap.visible) circle(ctx, ap.x, ap.y, 20 + 6 * Math.sin(t * 6), { stroke: ALT, width: 4, alpha: 0.95 * beam });
  if (bp.visible) circle(ctx, bp.x, bp.y, 20 + 6 * Math.sin(t * 6), { stroke: ALT, width: 4, alpha: 0.95 * beam });
  ctx.restore();
}

// --- RECAP: big formula + supporting chips ---
function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, { bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2 });

  // Big formula.
  const y0 = 520;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 's = T(r)', 0, 0, { size: 170, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -4 });
  // Accent underline sweep
  fillRound(ctx, -290, 52, 580 * segEase(beat.local, 0.25, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // Subtitle under formula.
  text(ctx, 'each output pixel reads only its own input pixel', 540, y0 + 130, {
    size: 32, weight: 600, family: 'body', color: PALETTE.inkSoft, align: 'center',
    alpha: segEase(beat.local, 0.4, 1.0, easeOut),
  });

  // Three little column vignettes: gamma, threshold, contrast.
  const cards = [
    { label: 'gamma', fn: (r) => Math.pow(r, 0.42), col: ACCENT },
    { label: 'threshold', fn: (r) => (r >= 0.5 ? 0.9 : 0.08), col: ALT },
    { label: 'contrast', fn: (r) => clamp(0.5 + (r - 0.5) * 1.7), col: PALETTE.teal },
  ];
  const startX = 124, cw = 264, gap = 18, top = 760, baseH = 220;
  cards.forEach((card, i) => {
    const a = segEase(beat.local, 0.55 + i * 0.22, 1.15 + i * 0.22, easeOut);
    if (a <= 0) return;
    const x = startX + i * (cw + gap);
    const slide = (1 - a) * 40;
    ctx.save();
    ctx.globalAlpha *= a;
    fillRound(ctx, x, top + slide, cw, 330, 30, PALETTE.white, { stroke: withAlpha(card.col, 0.22), strokeWidth: 2.5, shadow: { color: 'rgba(21,22,28,0.08)', blur: 26, y: 12 } });
    text(ctx, card.label, x + cw / 2, top + slide + 54, { size: 32, weight: 700, family: 'display', color: card.col, align: 'center' });
    for (let k = 0; k < 5; k++) {
      const r = 0.12 + k * 0.19;
      const h = 28 + card.fn(r) * 150;
      const bx = x + 32 + k * 42;
      fillRound(ctx, bx, top + slide + 292 - h, 30, h, 9, soft(card.col, 0.42), {});
      fillRound(ctx, bx + 6, top + slide + 292 - 22, 18, 16, 5, withAlpha(PALETTE.ink, 0.14), {});
    }
    ctx.restore();
  });

  // Bottom rule chip.
  pill(ctx, 'one pixel in  ·  one pixel out  ·  no neighbors', 540, 1180, {
    bg: soft(ACCENT, 0.86), fg: ACCENT, size: 31, padX: 28, padY: 16, align: 'center',
    alpha: segEase(beat.local, 1.3, 1.9, easeOut),
  });

  ctx.restore();
}

export default defineVideo({
  id: 1,
  accent: 'indigo',
  posterBeat: 'why',
  draw(ctx, t, env) {
    const current = env.current?.key;
    if (current === 'hook') drawHook(ctx, t, env);
    else if (current === 'see') drawSee(ctx, t, env);
    else if (current === 'test') drawTest(ctx, t, env);
    else if (current === 'why') drawWhy(ctx, t, env);
    else drawRecap(ctx, t, env);
  },
});
