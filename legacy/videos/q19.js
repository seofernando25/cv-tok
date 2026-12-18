// Q19 · CNN Building Blocks — convolution = sparse local connectivity + shared weights.
// Visual arc: dense all-to-all web (FC) vs a single 3×3 colored stamp that slides and reuses
// the same 9 weights everywhere. Most possible connections are forced to zero.

import {
  defineVideo, PALETTE, soft, shade, withAlpha, mix, clamp, lerp, segEase,
  easeInOut, easeOut, easeOutBack, pop, rng,
  text, pill, fillRound, circle, line, arrow,
  choiceCard, answerBanner, questionCard, View3D,
} from '../lib/kit.js';

const ACCENT = PALETTE.blue;
const DENSE = PALETTE.red;
const DENSE_INK = PALETTE.redInk;

// ── Precomputed data (deterministic, outside draw) ────────────────────────────

// 9 distinct kernel colors for the 3×3 stamp — same colors repeat at every position.
const KERNEL_COLORS = [
  '#2563EB', '#0284C7', '#0D9488',
  '#4F46E5', '#7C3AED', '#D97706',
  '#EA580C', '#E11D48', '#059669',
];

// FC web: 6 input nodes → 4 output nodes = 24 edges.
const FC_IN = 6;
const FC_OUT = 4;
const FC_EDGES = FC_IN * FC_OUT; // 24

// Conv: 5×5 input, 3×3 kernel, stride 1 → 3×3 output.
const CONV_IN = 5;
const CONV_K = 3;
const CONV_OUT = CONV_IN - CONV_K + 1; // 3
const CONV_WEIGHTS = CONV_K * CONV_K; // 9 unique
const FC_EQUIV_WEIGHTS = CONV_IN * CONV_IN * CONV_OUT * CONV_OUT; // 225 if fully connected

// Input grid cell values (deterministic pseudo-random intensities for visual texture).
const rand = rng(1919);
const INPUT_VALS = Array.from({ length: CONV_IN }, () =>
  Array.from({ length: CONV_IN }, () => 0.15 + rand() * 0.85),
);

// ── Shared drawing helpers ────────────────────────────────────────────────────

/** Draw a single node (circle) in 3D via View3D projection. */
function node3d(ctx, v, pos, r, fill, opts = {}) {
  const p = v.project(pos);
  if (!p.visible) return null;
  circle(ctx, p.x, p.y, Math.max(3, r * p.scale), {
    fill,
    stroke: opts.stroke || null,
    width: opts.width || 3,
    alpha: opts.alpha ?? 1,
  });
  return p;
}

/** 2D grid cell rect helper. */
function cellRect(gridX, gridY, cell, gap, col, row) {
  const x = gridX + col * (cell + gap);
  const y = gridY + row * (cell + gap);
  return { x, y, w: cell, h: cell, cx: x + cell / 2, cy: y + cell / 2 };
}

// ── Hook: question card + dense-web-collapses-to-stamp teaser ─────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 280, w: 936, text: env.entry.question, accent: ACCENT, size: 50,
    p: appear, kicker: 'THE QUESTION · Q19',
  });

  // Teaser: 6 input dots on top, 4 output dots below. Dense red web builds, then
  // collapses to a sparse blue local stamp. Uses the full lower stage.
  const cy = card.y + card.h + 70;
  const reveal = segEase(beat.local, 0.5, 1.3, easeOut);
  const collapse = segEase(beat.local, 2.4, 3.6, easeInOut);
  if (reveal <= 0) return;

  ctx.save();
  ctx.globalAlpha *= reveal;

  const inY = cy + 60;
  const outY = cy + 440;
  const inXs = Array.from({ length: FC_IN }, (_, i) => 150 + i * 156);
  const outXs = Array.from({ length: FC_OUT }, (_, i) => 240 + i * 200);

  // Edges: dense first (thick red), then fade non-local ones to faint dashed.
  for (let i = 0; i < FC_IN; i++) {
    for (let j = 0; j < FC_OUT; j++) {
      const localOut = Math.min(FC_OUT - 1, Math.floor((i * FC_OUT) / FC_IN));
      const isLocal = j === localOut;
      const edgeP = segEase(beat.local, 0.6 + (i * FC_OUT + j) * 0.03, 1.0 + (i * FC_OUT + j) * 0.03, easeOut);
      if (edgeP <= 0) continue;
      const alpha = isLocal
        ? lerp(0.55, 0.95, collapse)
        : lerp(0.45, 0.06, collapse);
      const col = isLocal ? ACCENT : DENSE;
      const w = isLocal ? lerp(3, 6, collapse) : lerp(3.5, 1.5, collapse);
      line(ctx, inXs[i], inY + 26, outXs[j], outY - 26, {
        color: col, width: w, alpha: alpha * edgeP,
        dash: !isLocal && collapse > 0.5 ? [6, 8] : null,
      });
    }
  }

  // Input nodes (blue = data).
  inXs.forEach((x, i) => {
    const np = segEase(beat.local, 0.4 + i * 0.06, 0.8 + i * 0.06, easeOutBack);
    if (np <= 0) return;
    circle(ctx, x, inY, 24 * np, { fill: soft(ACCENT, 0.25), stroke: ACCENT, width: 4, alpha: clamp(np) });
  });
  // Output nodes (red = dense layer).
  outXs.forEach((x, j) => {
    const np = segEase(beat.local, 0.5 + j * 0.06, 0.9 + j * 0.06, easeOutBack);
    if (np <= 0) return;
    circle(ctx, x, outY, 24 * np, { fill: soft(DENSE, 0.2), stroke: DENSE, width: 4, alpha: clamp(np) });
  });

  // Labels that crossfade with the collapse.
  const labelY = outY + 70;
  const denseLabelA = 1 - collapse;
  const sparseLabelA = collapse;
  if (denseLabelA > 0.02) {
    text(ctx, 'every input → every output', 540, labelY, {
      size: 34, weight: 700, family: 'body', color: DENSE_INK, align: 'center', alpha: denseLabelA,
    });
    pill(ctx, `${FC_EDGES} weights · no sharing`, 540, labelY + 24, {
      bg: soft(DENSE, 0.88), fg: DENSE_INK, size: 30, padX: 26, padY: 14, align: 'center', alpha: denseLabelA,
    });
  }
  if (sparseLabelA > 0.02) {
    text(ctx, 'only local neighbors, same weights reused', 540, labelY, {
      size: 34, weight: 700, family: 'body', color: ACCENT, align: 'center', alpha: sparseLabelA,
    });
    pill(ctx, 'few weights, shared everywhere', 540, labelY + 24, {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 30, padX: 26, padY: 14, align: 'center', alpha: sparseLabelA,
    });
  }

  ctx.restore();
}

// ── See: split panel — FC dense web (3D, top) vs conv stamp grid (2D, bottom) ──

function drawSeeFC(ctx, t, env, beat, topY, height) {
  const v = new View3D({
    cx: 540, cy: topY + height * 0.55, scale: 78,
    yaw: -0.32 + Math.sin(t * 0.3) * 0.06,
    pitch: 0.42, dist: 10,
  });

  const inZ = 1.8;
  const outZ = -1.8;
  const inXs = Array.from({ length: FC_IN }, (_, i) => (i - (FC_IN - 1) / 2) * 0.95);
  const outXs = Array.from({ length: FC_OUT }, (_, i) => (i - (FC_OUT - 1) / 2) * 1.15);

  // Floor grid.
  v.grid(ctx, { plane: 'xz', at: -0.01, a: [-3.2, 3.2], b: [-2.6, 2.6], step: 0.8, color: PALETTE.ink, alpha: 0.06, width: 2 });

  // Edges — draw far-to-near for correct overlap. Stagger the draw-on.
  const edgeList = [];
  for (let i = 0; i < FC_IN; i++) {
    for (let j = 0; j < FC_OUT; j++) {
      edgeList.push({ i, j });
    }
  }
  edgeList.sort((a, b) => {
    const da = v.project([inXs[a.i], 0, inZ]).z + v.project([outXs[a.j], 0, outZ]).z;
    const db = v.project([inXs[b.i], 0, inZ]).z + v.project([outXs[b.j], 0, outZ]).z;
    return db - da;
  });

  const buildP = segEase(beat.local, 0.3, 2.0, easeOut);
  edgeList.forEach(({ i, j }, idx) => {
    const ep = clamp(buildP * FC_EDGES - idx);
    if (ep <= 0) return;
    v.line(ctx, [inXs[i], 0, inZ], [outXs[j], 0, outZ], {
      color: DENSE, width: 3, alpha: 0.38 * ep,
    });
  });

  // Nodes.
  inXs.forEach((x, i) => {
    const np = segEase(beat.local, 0.1 + i * 0.05, 0.5 + i * 0.05, easeOutBack);
    if (np <= 0) return;
    node3d(ctx, v, [x, 0, inZ], 0.2 * clamp(np), soft(ACCENT, 0.25), { stroke: ACCENT, width: 4 });
  });
  outXs.forEach((x, j) => {
    const np = segEase(beat.local, 0.15 + j * 0.05, 0.55 + j * 0.05, easeOutBack);
    if (np <= 0) return;
    node3d(ctx, v, [x, 0, outZ], 0.22 * clamp(np), soft(DENSE, 0.2), { stroke: DENSE, width: 4 });
  });

  // Edge counter — ticks up as edges build.
  const countP = segEase(beat.local, 0.3, 2.0, easeOut);
  const shown = Math.round(countP * FC_EDGES);
  const counterA = segEase(beat.local, 0.2, 0.6, easeOut);
  ctx.save();
  ctx.globalAlpha *= counterA;
  pill(ctx, `${shown} / ${FC_EDGES} weights`, 1004, topY + 4, {
    bg: soft(DENSE, 0.9), fg: DENSE_INK, size: 26, padX: 20, padY: 11, align: 'right',
  });
  ctx.restore();
}

function drawSeeConv(ctx, t, env, beat, topY) {
  const cell = 52;
  const gap = 5;
  const inGridW = CONV_IN * cell + (CONV_IN - 1) * gap; // 280
  const inX0 = 540 - inGridW / 2;
  const inY0 = topY + 56;

  const outCell = 52;
  const outGap = 5;
  const outGridW = CONV_OUT * outCell + (CONV_OUT - 1) * outGap; // 166
  const outX0 = 540 - outGridW / 2;
  const outY0 = inY0 + inGridW + 44;

  const gridA = segEase(beat.local, 0.2, 0.8, easeOut);
  if (gridA <= 0) return;

  ctx.save();
  ctx.globalAlpha *= gridA;

  // ── Input grid (5×5) ──
  for (let r = 0; r < CONV_IN; r++) {
    for (let c = 0; c < CONV_IN; c++) {
      const rect = cellRect(inX0, inY0, cell, gap, c, r);
      const enter = segEase(beat.local, 0.2 + (r * CONV_IN + c) * 0.025, 0.6 + (r * CONV_IN + c) * 0.025, easeOut);
      if (enter <= 0) continue;
      const val = INPUT_VALS[r][c];
      const bg = mix(soft(ACCENT, 0.92), soft(ACCENT, 0.5), val);
      fillRound(ctx, rect.x, rect.y + (1 - enter) * 16, cell, cell, 10, bg, {
        stroke: withAlpha(ACCENT, 0.2), strokeWidth: 1.5, alpha: enter,
      });
    }
  }

  // ── Output grid (3×3) — light blue tint so they read against paper ──
  for (let r = 0; r < CONV_OUT; r++) {
    for (let c = 0; c < CONV_OUT; c++) {
      const rect = cellRect(outX0, outY0, outCell, outGap, c, r);
      const enter = segEase(beat.local, 0.5 + (r * CONV_OUT + c) * 0.04, 0.9 + (r * CONV_OUT + c) * 0.04, easeOut);
      if (enter <= 0) continue;
      fillRound(ctx, rect.x, rect.y + (1 - enter) * 16, outCell, outCell, 10, soft(ACCENT, 0.93), {
        stroke: withAlpha(ACCENT, 0.35), strokeWidth: 2, alpha: enter,
        shadow: { color: 'rgba(21,22,28,0.06)', blur: 10, y: 4 },
      });
    }
  }

  // ── Sliding 3×3 window + connection lines ──
  const slideP = segEase(beat.local, 1.0, beat.dur - 0.3, easeInOut);
  const totalPositions = CONV_OUT * CONV_OUT; // 9
  const posFloat = slideP * (totalPositions - 1);
  const posIdx = Math.min(totalPositions - 1, Math.floor(posFloat));
  const posFrac = posFloat - posIdx;
  const curR = Math.floor(posIdx / CONV_OUT);
  const curC = posIdx % CONV_OUT;
  const nextIdx = Math.min(totalPositions - 1, posIdx + 1);
  const nextR = Math.floor(nextIdx / CONV_OUT);
  const nextC = nextIdx % CONV_OUT;
  const winR = lerp(curR, nextR, posFrac);
  const winC = lerp(curC, nextC, posFrac);

  const winA = segEase(beat.local, 0.9, 1.3, easeOut);
  if (winA > 0) {
    ctx.save();
    ctx.globalAlpha *= winA;

    const wr = Math.round(winR);
    const wc = Math.round(winC);

    // Highlight the 3×3 window on the input grid with kernel colors.
    for (let kr = 0; kr < CONV_K; kr++) {
      for (let kc = 0; kc < CONV_K; kc++) {
        const gr = wr + kr;
        const gc = wc + kc;
        if (gr >= CONV_IN || gc >= CONV_IN) continue;
        const rect = cellRect(inX0, inY0, cell, gap, gc, gr);
        const kIdx = kr * CONV_K + kc;
        const kCol = KERNEL_COLORS[kIdx];
        const pulse = 0.5 + 0.5 * Math.sin(t * 3 + kIdx * 0.7);
        fillRound(ctx, rect.x - 2, rect.y - 2, cell + 4, cell + 4, 12, withAlpha(kCol, 0.85), {
          stroke: PALETTE.white, strokeWidth: 2.5,
        });
        circle(ctx, rect.cx, rect.cy, 5 + pulse * 2, { fill: PALETTE.white, alpha: 0.9 });
      }
    }

    // Connection lines from window cells to the current output cell.
    const outRect = cellRect(outX0, outY0, outCell, outGap, wc, wr);
    for (let kr = 0; kr < CONV_K; kr++) {
      for (let kc = 0; kc < CONV_K; kc++) {
        const gr = wr + kr;
        const gc = wc + kc;
        if (gr >= CONV_IN || gc >= CONV_IN) continue;
        const inRect = cellRect(inX0, inY0, cell, gap, gc, gr);
        const kIdx = kr * CONV_K + kc;
        const kCol = KERNEL_COLORS[kIdx];
        const lp = segEase(beat.local, 1.1 + kIdx * 0.04, 1.5 + kIdx * 0.04, easeOut);
        if (lp <= 0) continue;
        const x1 = inRect.cx;
        const y1 = inRect.y + cell;
        const x2 = outRect.cx;
        const y2 = outRect.y;
        const midY = (y1 + y2) / 2;
        ctx.save();
        ctx.globalAlpha *= lp * 0.8;
        ctx.strokeStyle = kCol;
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.bezierCurveTo(x1, midY, x2, midY, x2, y2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Highlight the active output cell.
    const activeOutA = segEase(beat.local, 1.3, 1.7, easeOut);
    if (activeOutA > 0) {
      fillRound(ctx, outRect.x - 3, outRect.y - 3, outCell + 6, outCell + 6, 12, null, {
        stroke: ACCENT, strokeWidth: 4, alpha: activeOutA,
      });
    }

    ctx.restore();
  }

  // ── Weight counter (positioned well above caption zone) ──
  const counterA = segEase(beat.local, 1.0, 1.5, easeOut);
  if (counterA > 0) {
    ctx.save();
    ctx.globalAlpha *= counterA;
    const counterY = outY0 + outGridW + 16;
    pill(ctx, `${CONV_WEIGHTS} weights · shared`, 76, counterY, {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 26, padX: 20, padY: 11, align: 'left',
    });
    pill(ctx, `vs ${FC_EQUIV_WEIGHTS} dense`, 1004, counterY, {
      bg: soft(DENSE, 0.88), fg: DENSE_INK, size: 26, padX: 20, padY: 11, align: 'right',
    });
    ctx.restore();
  }

  ctx.restore();
}

function drawSee(ctx, t, env) {
  const beat = env.phase('see');

  // Section labels.
  const labelA = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'FULLY CONNECTED · dense all-to-all', 72, 224, {
    bg: soft(DENSE, 0.9), fg: DENSE_INK, size: 26, padX: 20, padY: 11, alpha: labelA, letterSpacing: 0.8,
  });

  // Top panel: FC 3D web.
  drawSeeFC(ctx, t, env, beat, 272, 340);

  // Divider.
  const divA = segEase(beat.local, 0.5, 1.0, easeOut);
  ctx.save();
  ctx.globalAlpha *= divA;
  line(ctx, 72, 648, 1008, 648, { color: PALETTE.hairline, width: 2, dash: [8, 8] });
  ctx.restore();

  pill(ctx, 'CONVOLUTION · one 3×3 stamp, reused', 72, 672, {
    bg: soft(ACCENT, 0.9), fg: ACCENT, size: 26, padX: 20, padY: 11,
    alpha: segEase(beat.local, 0.6, 1.1, easeOut), letterSpacing: 0.8,
  });

  // Bottom panel: conv 2D grid. topY=724 → counters land ~1210, safely above captions.
  drawSeeConv(ctx, t, env, beat, 724);
}

// ── Test: options with traps ruled out ────────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'WHICH PRIOR IS CONV?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    A: 'self-attention, not conv',
    B: 'that is the FC layer itself',
    C: 'locally connected, unshared',
  };

  let y = 300;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.1 + i * 0.14, 0.6 + i * 0.14, easeOut);
    const isCorrect = opt.correct;
    const ruledOut = !isCorrect ? segEase(beat.local, 0.9 + i * 0.25, 1.4 + i * 0.25, easeInOut) : 0;
    const state = isCorrect ? 'focus' : ruledOut > 0.5 ? 'wrong' : 'idle';

    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });

    if (!isCorrect && ruledOut > 0.05) {
      ctx.save();
      ctx.globalAlpha *= clamp(ruledOut);
      const noteY = y + card.h + 6;
      fillRound(ctx, 72, noteY, 936, 40, 20, withAlpha(PALETTE.redSoft, 0.92), {
        stroke: withAlpha(PALETTE.red, 0.2), strokeWidth: 2,
      });
      text(ctx, `✕  ${traps[opt.letter]}`, 540, noteY + 21, {
        size: 26, weight: 700, family: 'mono', color: DENSE_INK, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 46;
    }
    y += card.h + 16;
  });

  // Hint chip at the bottom.
  const hintP = pop(beat.local, 2.2, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: what is forced to zero or repeated?', 540, Math.min(y + 10, 1250), {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 27, padX: 24, padY: 14, align: 'center', alpha: hintP,
    });
  }
}

// ── Why: answer banner + big stamp mechanism + equivariance demo ──────────────

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optD = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.5, easeOut);

  // Correct option card.
  const card = choiceCard(ctx, {
    x: 72, y: 232, w: 936, letter: optD.letter, text: optD.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });

  // Answer banner.
  const banner = answerBanner(ctx, {
    x: 72, y: 232 + card.h + 16, w: 936, letter: optD.letter,
    text: 'Zero weights outside the kernel, same weights tied across every position. Shift the input, the output shifts with it.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 30,
  });

  // Below: big mechanism — a horizontal strip with a sliding 3-cell stamp (1D
  // analogy of the 3×3 kernel) showing same colors reused + equivariance.
  const top = 232 + card.h + 16 + banner.h + 30;
  const mechA = segEase(beat.local, 0.5, 1.1, easeOut);
  if (mechA <= 0) return;

  ctx.save();
  ctx.globalAlpha *= mechA;

  pill(ctx, 'THE MECHANISM', 72, top, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 20, padY: 11, letterSpacing: 1.2,
  });

  // Big horizontal strip: 7 input cells, 3-cell stamp slides, 5 output cells below.
  const stripY = top + 64;
  const stripCell = 100;
  const stripGap = 8;
  const stripN = 7;
  const stripW = stripN * stripCell + (stripN - 1) * stripGap; // 748
  const stripX0 = 540 - stripW / 2;

  // Input cells.
  for (let i = 0; i < stripN; i++) {
    const rect = cellRect(stripX0, stripY, stripCell, stripGap, i, 0);
    const enterI = segEase(beat.local, 0.6 + i * 0.05, 1.0 + i * 0.05, easeOut);
    if (enterI <= 0) continue;
    const val = 0.2 + 0.8 * Math.abs(Math.sin(i * 1.7 + 0.5));
    fillRound(ctx, rect.x, rect.y, stripCell, stripCell, 16, mix(soft(ACCENT, 0.92), soft(ACCENT, 0.45), val), {
      stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2, alpha: enterI,
    });
  }

  // Output cells (5 = 7 - 3 + 1).
  const outN = stripN - CONV_K + 1;
  const outStripW = outN * stripCell + (outN - 1) * stripGap;
  const outStripX0 = 540 - outStripW / 2;
  const outStripY = stripY + stripCell + 150;

  for (let i = 0; i < outN; i++) {
    const rect = cellRect(outStripX0, outStripY, stripCell, stripGap, i, 0);
    const enterO = segEase(beat.local, 0.8 + i * 0.05, 1.2 + i * 0.05, easeOut);
    if (enterO <= 0) continue;
    fillRound(ctx, rect.x, rect.y, stripCell, stripCell, 16, soft(ACCENT, 0.93), {
      stroke: withAlpha(ACCENT, 0.35), strokeWidth: 2.5, alpha: enterO,
      shadow: { color: 'rgba(21,22,28,0.07)', blur: 12, y: 5 },
    });
  }

  // The sliding stamp: 3 color-coded cells (1D kernel) that stay identical.
  const slideP = segEase(beat.local, 1.2, beat.dur - 0.4, easeInOut);
  const maxPos = outN - 1; // 4
  const posFloat = slideP * maxPos;
  const winPos = Math.round(posFloat);
  const stampA = segEase(beat.local, 1.0, 1.4, easeOut);

  if (stampA > 0) {
    ctx.save();
    ctx.globalAlpha *= stampA;

    const stripColors = [KERNEL_COLORS[0], KERNEL_COLORS[4], KERNEL_COLORS[8]];

    // Faint dashed "zero" lines from input cells OUTSIDE the window to the output.
    // These reinforce the sparse prior: most possible connections are forced to zero.
    const zeroA = segEase(beat.local, 1.5, 2.0, easeOut);
    if (zeroA > 0) {
      const outRect = cellRect(outStripX0, outStripY, stripCell, stripGap, winPos, 0);
      ctx.save();
      ctx.globalAlpha *= zeroA * 0.22;
      ctx.strokeStyle = PALETTE.muted;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.lineCap = 'round';
      for (let i = 0; i < stripN; i++) {
        if (i >= winPos && i < winPos + 3) continue; // skip cells inside the window
        const rect = cellRect(stripX0, stripY, stripCell, stripGap, i, 0);
        ctx.beginPath();
        ctx.moveTo(rect.cx, rect.y + stripCell + 4);
        ctx.bezierCurveTo(rect.cx, rect.y + stripCell + 70, outRect.cx, outRect.y - 70, outRect.cx, outRect.y - 4);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (let k = 0; k < 3; k++) {
      const rect = cellRect(stripX0, stripY, stripCell, stripGap, winPos + k, 0);
      const kCol = stripColors[k];
      const pulse = 0.5 + 0.5 * Math.sin(t * 3 + k * 1.2);
      fillRound(ctx, rect.x - 4, rect.y - 4, stripCell + 8, stripCell + 8, 18, withAlpha(kCol, 0.88), {
        stroke: PALETTE.white, strokeWidth: 3.5,
        shadow: { color: withAlpha(kCol, 0.35), blur: 16, y: 6 },
      });
      circle(ctx, rect.cx, rect.cy, 9 + pulse * 3, { fill: PALETTE.white, alpha: 0.95 });

      // Thick connection line from kernel cell to current output cell.
      const outRect = cellRect(outStripX0, outStripY, stripCell, stripGap, winPos, 0);
      const lp = segEase(beat.local, 1.3 + k * 0.08, 1.7 + k * 0.08, easeOut);
      if (lp > 0) {
        ctx.save();
        ctx.globalAlpha *= lp * 0.75;
        ctx.strokeStyle = kCol;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(rect.cx, rect.y + stripCell + 4);
        ctx.bezierCurveTo(rect.cx, rect.y + stripCell + 60, outRect.cx, outRect.y - 60, outRect.cx, outRect.y - 4);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Highlight the active output cell.
    const outRect = cellRect(outStripX0, outStripY, stripCell, stripGap, winPos, 0);
    fillRound(ctx, outRect.x - 4, outRect.y - 4, stripCell + 8, stripCell + 8, 18, null, {
      stroke: ACCENT, strokeWidth: 5,
    });

    ctx.restore();
  }

  // Equivariance annotation below the output strip — prominent card.
  const eqA = segEase(beat.local, 1.8, 2.3, easeOut);
  if (eqA > 0) {
    ctx.save();
    ctx.globalAlpha *= eqA;
    const eqY = outStripY + stripCell + 40;
    const cardW = 720;
    const cardH = 130;
    const cardX = 540 - cardW / 2;
    fillRound(ctx, cardX, eqY, cardW, cardH, 24, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2.5,
      shadow: { color: withAlpha(ACCENT, 0.1), blur: 20, y: 8 },
    });
    // Arrow showing the shift direction.
    arrow(ctx, cardX + 60, eqY + 42, cardX + 200, eqY + 42, {
      color: ACCENT, width: 5, head: 18,
    });
    text(ctx, 'shift input → shift output', cardX + 230, eqY + 42, {
      size: 32, weight: 700, family: 'body', color: ACCENT, align: 'left', baseline: 'middle',
    });
    pill(ctx, '= translation equivariance', 540, eqY + 70, {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 30, padX: 28, padY: 14, align: 'center',
    });
    ctx.restore();
  }

  ctx.restore();
}

// ── Recap: big takeaway + stamp + chips ───────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big rule.
  const y0 = 460;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'local + shared', 0, 0, {
    size: 130, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -3,
  });
  fillRound(ctx, -350, 46, 700 * segEase(beat.local, 0.25, 1.0, easeOut), 14, 7, ACCENT, {});
  ctx.restore();

  // Sub-line.
  const subA = segEase(beat.local, 0.4, 0.9, easeOut);
  text(ctx, 'that is the conv prior', 540, y0 + 116, {
    size: 42, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: subA,
  });

  // Mini stamp visual: 3×3 grid of the 9 kernel colors. Appears early and strong.
  const stampA = segEase(beat.local, 0.4, 0.9, easeOut);
  if (stampA > 0) {
    ctx.save();
    ctx.globalAlpha *= stampA;
    const sc = 76;
    const sg = 8;
    const sw = 3 * sc + 2 * sg; // 244
    const sx = 540 - sw / 2;
    const sy = 680;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const kIdx = r * 3 + c;
        const rect = cellRect(sx, sy, sc, sg, c, r);
        const enterC = segEase(beat.local, 0.4 + kIdx * 0.06, 0.8 + kIdx * 0.06, easeOutBack);
        if (enterC <= 0) continue;
        const pulse = 0.5 + 0.5 * Math.sin(t * 2.5 + kIdx * 0.6);
        fillRound(ctx, rect.x, rect.y, sc, sc, 16, withAlpha(KERNEL_COLORS[kIdx], 0.88), {
          stroke: PALETTE.white, strokeWidth: 3, alpha: clamp(enterC),
          shadow: { color: withAlpha(KERNEL_COLORS[kIdx], 0.35), blur: 14 + pulse * 8, y: 5 },
        });
      }
    }
    text(ctx, '9 weights · reused everywhere', 540, sy + sw + 50, {
      size: 30, weight: 700, family: 'mono', color: ACCENT, align: 'center',
    });
    ctx.restore();
  }

  // Supporting chips — 2×2 grid, well-spaced.
  const chips = [
    { label: 'sparse local connectivity', col: ACCENT },
    { label: 'shared weights', col: PALETTE.teal },
    { label: 'translation equivariance', col: PALETTE.violet },
    { label: 'few parameters', col: PALETTE.amber },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.9 + i * 0.15, 1.4 + i * 0.15, easeOut);
    if (a <= 0) return;
    const col = i % 2;
    const row = Math.floor(i / 2);
    pill(ctx, chip.label, col === 0 ? 310 : 770, 1060 + row * 84, {
      bg: soft(chip.col, 0.88), fg: shade(chip.col, -0.15),
      size: 30, padX: 26, padY: 16, align: 'center', alpha: a,
    });
  });

  ctx.restore();
}

// ── Scene definition ──────────────────────────────────────────────────────────

export default defineVideo({
  id: 19,
  accent: 'blue',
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
