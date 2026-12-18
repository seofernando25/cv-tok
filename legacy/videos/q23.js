// Q23 · CNN Building Blocks — atrous (dilated) convolutions vs repeated pooling.
// A full-resolution pixel floor whose 3x3 kernel taps spread apart (rate 1 -> 2 -> 3),
// growing the footprint 3x3 -> 5x5 -> 7x7 while the grid never shrinks.

import {
  defineVideo, PALETTE, soft, withAlpha, clamp, seg, segEase, easeInOut, easeOut, easeOutBack,
  text, measureText, pill, fillRound, strokeRound, circle, group,
  choiceCard, answerBanner, questionCard, View3D,
} from '../lib/kit.js';

const ACCENT = PALETTE.blue;
const FLOOR_N = 9;
const FINE_N = 9;
const POOL_N = 4;

// ---------------------------------------------------------------------------
// Static precomputed data (deterministic, built once at module load).
// ---------------------------------------------------------------------------

// Segmentation-mask blob: 1 inside a circle, 0 outside (u, v in 0..1).
function blobAt(u, v) {
  const dx = (u - 0.5) / 0.36;
  const dy = (v - 0.5) / 0.36;
  return dx * dx + dy * dy <= 1 ? 1 : 0;
}

// Fine mask: one hard 0/1 value per pixel cell.
const FINE_MASK = Array.from({ length: FINE_N }, (_, j) =>
  Array.from({ length: FINE_N }, (_, i) => blobAt((i + 0.5) / FINE_N, (j + 0.5) / FINE_N)));

// Pooled mask: each coarse tile averages the 2x2 pixels it covers, so boundary
// tiles get partial coverage — the soft, blocky edge pooling produces.
const POOL_MASK = Array.from({ length: POOL_N }, (_, J) =>
  Array.from({ length: POOL_N }, (_, I) => {
    let sum = 0;
    for (let dj = 0; dj < 2; dj++) {
      for (let di = 0; di < 2; di++) {
        sum += blobAt((I + (di + 0.5) / 2) / POOL_N, (J + (dj + 0.5) / 2) / POOL_N);
      }
    }
    return sum / 4;
  }));

const FLOOR_TILES = [];
for (let i = 0; i < FLOOR_N; i++) {
  for (let j = 0; j < FLOOR_N; j++) {
    FLOOR_TILES.push({ i, j, x0: i - FLOOR_N / 2, z0: j - FLOOR_N / 2 });
  }
}

// ---------------------------------------------------------------------------
// Shared drawing helpers.
// ---------------------------------------------------------------------------

// n x n mask grid in a size x size square at (x, y). Coverage 0..1 per cell.
function drawMaskGrid(ctx, x, y, size, n, mask, alpha = 1) {
  const cell = size / n;
  const gap = Math.max(2, cell * 0.08);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const cov = mask[j][i];
      const cx = x + i * cell + gap / 2;
      const cy = y + j * cell + gap / 2;
      const cw = cell - gap;
      const r = Math.min(10, cw * 0.2);
      if (cov <= 0) {
        fillRound(ctx, cx, cy, cw, cw, r, withAlpha(PALETTE.white, 0.9 * alpha), {
          stroke: withAlpha(PALETTE.ink, 0.1 * alpha), strokeWidth: 1.5,
        });
      } else {
        fillRound(ctx, cx, cy, cw, cw, r, withAlpha(ACCENT, (0.1 + 0.7 * cov) * alpha), {
          stroke: withAlpha(ACCENT, 0.45 * alpha), strokeWidth: 1.5,
        });
      }
    }
  }
}

// 3x3 dilated kernel stencil overlaid on a 2D grid: spaced taps, lattice lines
// spanning the gaps, and the dashed (2r+1)-cell footprint.
function drawTapOverlay(ctx, x, y, size, n, rate, alpha, t = 0) {
  if (alpha <= 0.01) return;
  const cell = size / n;
  const c = (n - 1) / 2;
  const offs = [-rate, 0, rate];
  const ax = (g) => x + (g + 0.5) * cell;
  const ay = (g) => y + (g + 0.5) * cell;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.strokeStyle = withAlpha(ACCENT, 0.4);
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  for (const oz of offs) {
    ctx.moveTo(ax(c - rate), ay(c + oz));
    ctx.lineTo(ax(c + rate), ay(c + oz));
  }
  for (const ox of offs) {
    ctx.moveTo(ax(c + ox), ay(c - rate));
    ctx.lineTo(ax(c + ox), ay(c + rate));
  }
  ctx.stroke();
  ctx.setLineDash([]);
  const f0 = (c - rate) * cell;
  const f1 = (c + rate + 1) * cell;
  strokeRound(ctx, x + f0, y + f0, f1 - f0, f1 - f0, 16, withAlpha(ACCENT, 0.8), 3.5, { dash: [12, 9] });
  const r = Math.max(7, cell * 0.23) * (1 + 0.08 * Math.sin(t * 5));
  for (const oz of offs) {
    for (const ox of offs) {
      circle(ctx, ax(c + ox), ay(c + oz), r, { fill: ACCENT, stroke: PALETTE.white, width: 3 });
    }
  }
  ctx.restore();
}

// White panel card with a title pill, a mask grid, an optional mechanism pill
// and caption lines along the bottom.
function drawMaskPanel(ctx, opts) {
  const {
    x, y, w, h, title, titleBg, titleFg, n, mask, mech = null, mechBg = null, mechFg = null,
    captions = [], alpha = 1, stroke = null, overlay = null,
  } = opts;
  if (alpha <= 0.01) return;
  fillRound(ctx, x, y, w, h, 30, PALETTE.white, {
    alpha,
    stroke: stroke || withAlpha(PALETTE.ink, 0.08),
    strokeWidth: 2,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
  });
  pill(ctx, title, x + 24, y + 20, { bg: titleBg, fg: titleFg, size: 26, padX: 18, padY: 10, alpha, letterSpacing: 1 });
  const gridSize = w - 56;
  const gridX = x + 28;
  const gridY = y + 80;
  drawMaskGrid(ctx, gridX, gridY, gridSize, n, mask, alpha);
  if (overlay) overlay(gridX, gridY, gridSize, alpha);
  if (mech) {
    pill(ctx, mech, x + w / 2, y + 484, { bg: mechBg, fg: mechFg, size: 26, padX: 16, padY: 10, align: 'center', alpha });
  }
  captions.forEach((cap, i) => {
    text(ctx, cap, x + w / 2, y + h - 28 - (captions.length - 1 - i) * 36, {
      size: 26, weight: 600, family: 'body',
      color: i === 0 ? PALETTE.inkSoft : PALETTE.muted, align: 'center', alpha,
    });
  });
}

// ---------------------------------------------------------------------------
// 3D pixel floor + dilated stencil (the "see" beat).
// ---------------------------------------------------------------------------

function drawFloor(ctx, v, p) {
  const order = FLOOR_TILES
    .map((tile) => ({ tile, depth: v.project([tile.x0 + 0.5, 0, tile.z0 + 0.5]).z }))
    .sort((a, b) => b.depth - a.depth);
  for (const { tile } of order) {
    const { i, j, x0, z0 } = tile;
    const start = 0.02 + 0.05 * ((i + j) / (2 * (FLOOR_N - 1)));
    const a = segEase(p, start, start + 0.16, easeOut);
    if (a <= 0.01) continue;
    const lift = (1 - a) * 1.6;
    const fill = (i + j) % 2 === 0 ? PALETTE.white : soft(ACCENT, 0.86);
    v.poly(ctx, [[x0, lift, z0], [x0 + 1, lift, z0], [x0 + 1, lift, z0 + 1], [x0, lift, z0 + 1]], {
      fill, color: withAlpha(PALETTE.ink, 0.12), width: 1.5, alpha: a,
    });
  }
}

function drawStencil(ctx, v, rate, p) {
  const appear = segEase(p, 0.16, 0.3, easeOut);
  if (appear <= 0.01) return;
  const offs = [-rate, 0, rate];
  // Lattice lines between adjacent taps — they span the gaps.
  for (const oz of offs) {
    v.line(ctx, [-rate, 0.06, oz], [rate, 0.06, oz], { color: ACCENT, width: 3, alpha: 0.35 * appear, dash: [10, 10] });
  }
  for (const ox of offs) {
    v.line(ctx, [ox, 0.06, -rate], [ox, 0.06, rate], { color: ACCENT, width: 3, alpha: 0.35 * appear, dash: [10, 10] });
  }
  // Footprint outline: (2r + 1) tiles across.
  const f = rate + 0.5;
  v.path(ctx, [[-f, 0.05, -f], [f, 0.05, -f], [f, 0.05, f], [-f, 0.05, f]], {
    closed: true, color: ACCENT, width: 4.5, dash: [16, 12], alpha: 0.85 * appear,
  });
  // The nine taps as pins; they slide outward as the rate grows.
  let k = 0;
  for (const oz of offs) {
    for (const ox of offs) {
      const a = segEase(p, 0.16 + k * 0.012, 0.3 + k * 0.012, easeOutBack);
      k++;
      if (a <= 0.01) continue;
      const h = 0.5 * clamp(a);
      v.box(ctx, { x: ox, y: h / 2, z: oz, w: 0.36, h, d: 0.36, fill: ACCENT, stroke: PALETTE.white, strokeWidth: 2.5, alpha: appear });
      v.ring(ctx, { cx: ox, cy: 0.03, cz: oz, r: 0.38, plane: 'xz', color: ACCENT, width: 3, alpha: 0.4 * appear });
    }
  }
}

// ---------------------------------------------------------------------------
// Beats.
// ---------------------------------------------------------------------------

function drawHook(ctx, t, env) {
  const p = env.phase('hook').p;
  const card = questionCard(ctx, {
    x: 72, y: 258, w: 936, text: env.entry.question, accent: ACCENT, size: 46,
    p: segEase(p, 0, 0.22, easeOut), kicker: 'THE QUESTION · Q23',
  });
  const panelsY = card.y + card.h + 64;
  const panelW = 440;
  const panelH = 520;
  const leftIn = segEase(p, 0.06, 0.26, easeOut);
  const rightIn = segEase(p, 0.12, 0.32, easeOut);

  drawMaskPanel(ctx, {
    x: 72, y: panelsY + (1 - leftIn) * 30, w: panelW, h: panelH,
    title: 'REPEATED POOLING', titleBg: soft(PALETTE.slate, 0.86), titleFg: PALETTE.slate,
    n: POOL_N, mask: POOL_MASK, captions: ['wide context, coarse pixels'],
    alpha: leftIn, stroke: withAlpha(PALETTE.slate, 0.25),
  });
  drawMaskPanel(ctx, {
    x: 568, y: panelsY + (1 - rightIn) * 30, w: panelW, h: panelH,
    title: 'WHAT MASKS NEED', titleBg: soft(ACCENT, 0.86), titleFg: ACCENT,
    n: FINE_N, mask: FINE_MASK, captions: ['wide context, every pixel'],
    alpha: rightIn, stroke: withAlpha(ACCENT, 0.3),
    overlay: (gx, gy, gs, a) => {
      const cell = gs / FINE_N;
      strokeRound(ctx, gx + cell, gy + cell, gs - 2 * cell, gs - 2 * cell, 18, withAlpha(ACCENT, 0.75), 3.5, { dash: [12, 9], alpha: a });
    },
  });
  // Question badge on the "what masks need" panel.
  if (rightIn > 0.01) {
    const bx = 568 + panelW - 54;
    const by = panelsY + 44;
    const pulse = 1 + 0.07 * Math.sin(t * 4);
    circle(ctx, bx, by, 30 * pulse, { fill: ACCENT, stroke: PALETTE.white, width: 4, alpha: rightIn });
    text(ctx, '?', bx, by + 2, { size: 40, weight: 800, family: 'display', color: PALETTE.white, align: 'center', baseline: 'middle', alpha: rightIn });
  }
  const vsIn = easeOutBack(seg(p, 0.3, 0.44));
  if (vsIn > 0.01) {
    group(ctx, { x: 540, y: panelsY + panelH / 2, scale: clamp(vsIn, 0, 1.15) }, () => {
      pill(ctx, 'VS', 0, -25, { bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 20, padY: 12, align: 'center' });
    });
  }
  pill(ctx, 'how do you get both?', 540, panelsY + panelH + 44, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 30, padX: 28, padY: 14, align: 'center',
    alpha: segEase(p, 0.4, 0.58, easeOut),
  });
}

function drawSee(ctx, t, env) {
  const p = env.phase('see').p;
  const v = new View3D({
    cx: 540, cy: 800, scale: 88, dist: 13,
    yaw: -0.52 + Math.sin(t * 0.25) * 0.03,
    pitch: 0.58,
  });
  drawFloor(ctx, v, p);
  const rate = 1 + easeInOut(seg(p, 0.33, 0.55)) + easeInOut(seg(p, 0.62, 0.84));
  drawStencil(ctx, v, rate, p);
  v.label(ctx, 'full-resolution feature map', [-FLOOR_N / 2, 0, -FLOOR_N / 2], {
    dx: 0, dy: -34, size: 26, color: PALETTE.inkSoft, bg: withAlpha(PALETTE.paper, 0.9),
    alpha: segEase(p, 0.1, 0.3, easeOut),
  });
  const label = p < 0.44 ? 'rate 1 · footprint 3×3' : p < 0.73 ? 'rate 2 · footprint 5×5' : 'rate 3 · footprint 7×7';
  pill(ctx, label, 540, 236, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 27, padX: 26, padY: 13, align: 'center',
    alpha: segEase(p, 0.1, 0.18, easeOut),
  });
  pill(ctx, 'nine taps · nine weights', 540, 302, {
    bg: soft(ACCENT, 0.86), fg: ACCENT, size: 26, padX: 22, padY: 11, align: 'center',
    alpha: segEase(p, 0.2, 0.36, easeOut),
  });
  pill(ctx, 'feature map 9×9 → 9×9 · no downsampling', 540, 1252, {
    bg: PALETTE.white, fg: PALETTE.inkSoft, size: 26, padX: 24, padY: 12, align: 'center',
    stroke: withAlpha(ACCENT, 0.25), alpha: segEase(p, 0.3, 0.5, easeOut),
  });
}

function drawTest(ctx, t, env) {
  const p = env.phase('test').p;
  pill(ctx, 'RULE OUT THE TRAPS', 72, 222, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12,
    alpha: segEase(p, 0, 0.12, easeOut), letterSpacing: 1.5,
  });
  const elimAt = [0.3, 0.45, -1, 0.6];
  const tags = [
    '✕ same weight count as a plain 3×3',
    '✕ wider footprint needs more padding',
    null,
    '✕ spaced taps give no rotation invariance',
  ];
  let y = 296;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(p, 0.04 + i * 0.05, 0.22 + i * 0.05, easeOut);
    const el = elimAt[i] >= 0 ? segEase(p, elimAt[i], elimAt[i] + 0.1, easeOut) : 0;
    const isCorrect = !!opt.correct;
    const state = el > 0.4 ? 'wrong' : isCorrect ? 'focus' : 'idle';
    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 24, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });
    if (tags[i] && el > 0.02) {
      pill(ctx, tags[i], 1008, y + card.h + 8, {
        bg: PALETTE.redSoft, fg: PALETTE.redInk, size: 26, padX: 16, padY: 9, align: 'right',
        stroke: withAlpha(PALETTE.red, 0.3), alpha: el,
      });
    }
    if (isCorrect) {
      const keep = segEase(p, 0.74, 0.86, easeOut);
      if (keep > 0.02) {
        pill(ctx, '✓ still standing', 1008, y + card.h + 8, {
          bg: soft(ACCENT, 0.86), fg: ACCENT, size: 26, padX: 16, padY: 9, align: 'right', alpha: keep,
        });
      }
    }
    y += card.h + 60;
  });
  pill(ctx, 'ask: what does pooling throw away?', 540, y + 8, {
    bg: PALETTE.white, fg: PALETTE.muted, size: 26, padX: 22, padY: 11, align: 'center',
    stroke: withAlpha(PALETTE.ink, 0.12), alpha: segEase(p, 0.8, 0.94, easeOut),
  });
}

function drawWhy(ctx, t, env) {
  const p = env.phase('why').p;
  const opt = env.entry.options.find((o) => o.correct);
  const cardIn = segEase(p, 0, 0.14, easeOut);
  const card = choiceCard(ctx, {
    x: 72, y: 228, w: 936, letter: opt.letter, text: opt.text, state: 'correct',
    accent: ACCENT, size: 30, alpha: cardIn, appear: cardIn,
  });
  const banner = answerBanner(ctx, {
    x: 72, y: 228 + card.h + 24, w: 936, letter: opt.letter,
    text: 'Spaced taps gather wide context while every pixel keeps its coordinates.',
    accent: ACCENT, appear: segEase(p, 0.1, 0.28, easeOut), size: 31,
  });
  const panelsY = 228 + card.h + 24 + banner.h + 46;
  const panelW = 440;
  const panelH = 620;
  const leftIn = segEase(p, 0.24, 0.44, easeOut);
  const rightIn = segEase(p, 0.34, 0.54, easeOut);

  drawMaskPanel(ctx, {
    x: 72, y: panelsY + (1 - leftIn) * 26, w: panelW, h: panelH,
    title: 'ATROUS · RATE 2', titleBg: soft(ACCENT, 0.86), titleFg: ACCENT,
    n: FINE_N, mask: FINE_MASK,
    mech: '9 taps · 5×5 footprint', mechBg: soft(ACCENT, 0.86), mechFg: ACCENT,
    captions: ['grid 9×9 → 9×9', 'mask edge stays sharp'],
    alpha: leftIn, stroke: withAlpha(ACCENT, 0.35),
    overlay: (gx, gy, gs, a) => drawTapOverlay(ctx, gx, gy, gs, FINE_N, 2, a * segEase(p, 0.46, 0.66, easeOut), t),
  });
  drawMaskPanel(ctx, {
    x: 568, y: panelsY + (1 - rightIn) * 26, w: panelW, h: panelH,
    title: 'POOLING · 2×2', titleBg: soft(PALETTE.slate, 0.86), titleFg: PALETTE.slate,
    n: POOL_N, mask: POOL_MASK,
    mech: '2×2 pixels → 1 tile', mechBg: soft(PALETTE.slate, 0.86), mechFg: PALETTE.slate,
    captions: ['grid 9×9 → 4×4', 'mask edge turns blocky'],
    alpha: rightIn, stroke: withAlpha(PALETTE.slate, 0.3),
  });
  const vsIn = easeOutBack(seg(p, 0.5, 0.64));
  if (vsIn > 0.01) {
    group(ctx, { x: 540, y: panelsY + 300, scale: clamp(vsIn, 0, 1.15) }, () => {
      pill(ctx, 'VS', 0, -25, { bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 20, padY: 12, align: 'center' });
    });
  }
}

function drawRecap(ctx, t, env) {
  const p = env.phase('recap').p;
  pill(ctx, 'REMEMBER THIS', 540, 262, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center',
    letterSpacing: 2, alpha: segEase(p, 0, 0.14, easeOut),
  });
  const l1 = segEase(p, 0.08, 0.28, easeOut);
  const l2 = segEase(p, 0.18, 0.38, easeOut);
  text(ctx, 'See wider.', 540, 470 + (1 - l1) * 40, {
    size: 116, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', alpha: l1, letterSpacing: -2,
  });
  text(ctx, 'Stay sharp.', 540, 616 + (1 - l2) * 40, {
    size: 116, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', alpha: l2, letterSpacing: -2,
  });
  const w2 = measureText(ctx, 'Stay sharp.', { size: 116, weight: 800, family: 'display', letterSpacing: -2 });
  const sweep = segEase(p, 0.34, 0.56, easeOut);
  if (sweep > 0.01) fillRound(ctx, 540 - w2 / 2, 648, w2 * sweep, 14, 7, ACCENT, { alpha: l2 });

  const cardIn = segEase(p, 0.4, 0.6, easeOut);
  if (cardIn > 0.01) {
    const cy = 730 + (1 - cardIn) * 26;
    fillRound(ctx, 140, cy, 800, 156, 30, PALETTE.white, {
      alpha: cardIn, stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
    });
    text(ctx, 'a 3×3 kernel at dilation rate r', 540, cy + 52, {
      size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: cardIn,
    });
    text(ctx, 'sees (2r + 1) × (2r + 1)', 540, cy + 112, {
      size: 36, weight: 700, family: 'mono', color: ACCENT, align: 'center', alpha: cardIn,
    });
  }

  const chips = [
    { label: 'full resolution · no downsampling', bg: soft(ACCENT, 0.86), fg: ACCENT },
    { label: 'same nine weights', bg: PALETTE.white, fg: PALETTE.inkSoft },
    { label: 'sharp mask edges', bg: PALETTE.white, fg: PALETTE.inkSoft },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(p, 0.54 + i * 0.07, 0.72 + i * 0.07, easeOut);
    if (a <= 0.01) return;
    pill(ctx, chip.label, 540, 936 + i * 72 + (1 - a) * 20, {
      bg: chip.bg, fg: chip.fg, size: 28, padX: 26, padY: 13, align: 'center', alpha: a,
      stroke: withAlpha(ACCENT, 0.2),
    });
  });
  text(ctx, 'that is the DeepLab trick', 540, 1180, {
    size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
    alpha: segEase(p, 0.78, 0.92, easeOut),
  });
}

export default defineVideo({
  id: 23,
  accent: 'blue',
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
