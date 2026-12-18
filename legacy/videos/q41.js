// Q41 · Transformers & Self-Supervision — Swin alternates W-MSA and SW-MSA:
// fixed windows keep attention linear in image size; shifting the partition by half a
// window lets tokens that were trapped in separate windows finally exchange context.
//
// Visual arc: an 8×8 token grid in 3D. Layer L partitions it into four amber 4×4 windows
// and attention arcs stay inside each tile. Layer L+1 slides a teal partition in by half
// a window, so new tiles straddle the old boundaries and arcs cross between old windows.

import {
  defineVideo, PALETTE, soft, withAlpha, mix, clamp, lerp, segEase, easeOut, easeInOut,
  text, measureText, wrapText, pill, fillRound, strokeRound, circle, line,
  choiceCard, answerBanner, questionCard, View3D, drawCross,
} from '../lib/kit.js';

const ACCENT = PALETTE.amber;
const AMBER_INK = '#B45309';
const SHIFT = PALETTE.teal;
const TEAL_INK = '#0F766E';

// ── Grid geometry (precomputed, deterministic) ────────────────────────────────
const N = 8;             // tokens per side
const SP = 0.62;         // world spacing between token centres
const HALF_W = 2 * SP;   // half a window in world units — the SW-MSA shift distance
const TILE = 0.23;       // token tile half-size
const world = (g) => (g - N / 2) * SP;      // gap index → world coordinate
const tx = (i) => (i - (N - 1) / 2) * SP;  // token index → world coordinate

const FIXED_GAPS = [0, 4, 8];        // W-MSA partition boundaries (gap indices)
const SHIFT_GAPS = [0, 2, 6, 8];     // SW-MSA partition, shifted by half a window

const rectsFromGaps = (gaps) => {
  const rects = [];
  for (let a = 0; a < gaps.length - 1; a++) {
    for (let b = 0; b < gaps.length - 1; b++) {
      rects.push({ x0: world(gaps[a]), x1: world(gaps[a + 1]), z0: world(gaps[b]), z1: world(gaps[b + 1]) });
    }
  }
  return rects;
};
const FIXED_RECTS = rectsFromGaps(FIXED_GAPS);   // 4 windows of 4×4 tokens
const SHIFT_RECTS = rectsFromGaps(SHIFT_GAPS);   // 9 windows (edge ones partial)

// Fixed windows with their token lists, for the W-MSA spotlight cycle.
const FIXED_WINDOWS = [];
for (let fj = 0; fj < 2; fj++) {
  for (let fi = 0; fi < 2; fi++) {
    const tokens = [];
    const keys = new Set();
    for (let i = fi * 4; i < fi * 4 + 4; i++) {
      for (let j = fj * 4; j < fj * 4 + 4; j++) {
        tokens.push({ i, j });
        keys.add(`${i},${j}`);
      }
    }
    const query = { i: fi * 4 + 1, j: fj * 4 + 1 };
    FIXED_WINDOWS.push({
      keys,
      query,
      mates: tokens.filter((tk) => !(tk.i === query.i && tk.j === query.j)),
    });
  }
}

// The SW-MSA money shot: query token (3,3) sits in the old top-left window; its shifted
// window (tokens 2..5 on both axes) pulls in tokens from all four old windows.
const Q = { i: 3, j: 3 };
const SW_KEYS = new Set();
const SW_MATES = [];
for (let i = 2; i <= 5; i++) {
  for (let j = 2; j <= 5; j++) {
    SW_KEYS.add(`${i},${j}`);
    if (i === Q.i && j === Q.j) continue;
    SW_MATES.push({ i, j, crosses: i >= 4 || j >= 4 });
  }
}
const OLD_KEYS = FIXED_WINDOWS[0].keys; // old window that contains Q

// ── Shared drawing helpers ─────────────────────────────────────────────────────
const tokenTop = (i, j) => [tx(i), 0.14, tx(j)];

function arcPoints(a, b, lift = 0.5, steps = 18) {
  const pts = [];
  for (let s = 0; s <= steps; s++) {
    const u = s / steps;
    pts.push([
      lerp(a[0], b[0], u),
      lerp(a[1], b[1], u) + lift * Math.sin(Math.PI * u),
      lerp(a[2], b[2], u),
    ]);
  }
  return pts;
}

// Window rectangle on the grid plane. `color` is the outline (v.poly strokes with `color`).
function drawWindowRect(v, ctx, r, { fill, color, width = 4, dash = null, dx = 0, dz = 0, y = 0.04 }) {
  v.poly(ctx, [
    [r.x0 + dx, y, r.z0 + dz], [r.x1 + dx, y, r.z0 + dz],
    [r.x1 + dx, y, r.z1 + dz], [r.x0 + dx, y, r.z1 + dz],
  ], { fill, color, width, dash, closed: true });
}

function drawTokens(ctx, v, { appear, tint }) {
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const a = appear(i, j);
      if (a <= 0.001) continue;
      const x = tx(i);
      const z = tx(j);
      const tn = tint ? tint(i, j) : null;
      v.poly(ctx, [
        [x - TILE, 0.06, z - TILE], [x + TILE, 0.06, z - TILE],
        [x + TILE, 0.06, z + TILE], [x - TILE, 0.06, z + TILE],
      ], {
        fill: tn ? tn.fill : PALETTE.white,
        color: tn ? tn.stroke : withAlpha(PALETTE.ink, 0.22),
        width: tn ? 3 : 2,
        alpha: a,
        closed: true,
      });
    }
  }
}

function drawMateArcs(ctx, v, query, mates, { progress, style }) {
  const a = tokenTop(query.i, query.j);
  mates.forEach((m, k) => {
    const st = style(m, k);
    if (!st || st.alpha <= 0.001) return;
    const b = tokenTop(m.i, m.j);
    const dist = Math.hypot(b[0] - a[0], b[2] - a[2]);
    v.path(ctx, arcPoints(a, b, 0.28 + dist * 0.2), {
      color: st.color, width: st.width, alpha: st.alpha, progress: progress(m, k),
    });
  });
}

function queryRing(ctx, v, i, j, t, col, alpha = 1) {
  if (alpha <= 0.001) return;
  const p = v.project([tx(i), 0.16, tx(j)]);
  if (!p.visible) return;
  const pulse = 0.5 + 0.5 * Math.sin(t * 5);
  circle(ctx, p.x, p.y, (15 + pulse * 5) * p.k, { stroke: col, width: 4, alpha: 0.9 * alpha });
  circle(ctx, p.x, p.y, 6 * p.k, { fill: col, alpha });
}

// Flat 2D partition icon (hook teaser + recap end card). mode: 'fixed' | 'shift'.
function drawPartitionIcon(ctx, x, y, cell, gap, mode, col, alpha = 1) {
  if (alpha <= 0.001) return;
  const pitch = cell + gap;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      fillRound(ctx, x + i * pitch, y + j * pitch, cell, cell, Math.max(3, cell * 0.2), PALETTE.white, {
        stroke: withAlpha(PALETTE.ink, 0.14), strokeWidth: 1.5,
      });
    }
  }
  const gaps = mode === 'fixed' ? FIXED_GAPS : SHIFT_GAPS;
  const inset = gap / 2 + 2;
  for (let a = 0; a < gaps.length - 1; a++) {
    for (let b = 0; b < gaps.length - 1; b++) {
      const left = x + gaps[a] * pitch - gap / 2 + inset;
      const top = y + gaps[b] * pitch - gap / 2 + inset;
      const w = (gaps[a + 1] - gaps[a]) * pitch - inset * 2;
      const h = (gaps[b + 1] - gaps[b]) * pitch - inset * 2;
      fillRound(ctx, left, top, w, h, 10, withAlpha(col, 0.1), {});
      strokeRound(ctx, left, top, w, h, 10, withAlpha(col, 0.85), 3, { dash: mode === 'shift' ? [9, 7] : null });
    }
  }
  ctx.restore();
}

// ── Beat: hook ─────────────────────────────────────────────────────────────────
function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const D = beat.dur;
  const L = beat.local;
  const at = (f) => f * D;

  const appear = segEase(L, 0, at(0.14), easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 256, w: 936, text: env.entry.question, accent: ACCENT, size: 50, p: appear,
    kicker: 'THE QUESTION · Q41',
  });

  const reveal = segEase(L, at(0.3), at(0.46), easeOut);
  if (reveal <= 0.001) return;

  const cell = 44;
  const gap = 6;
  const pitch = cell + gap;
  const gx = 540 - (N * pitch - gap) / 2;
  const gy = card.y + card.h + 88;

  ctx.save();
  ctx.globalAlpha *= reveal;
  pill(ctx, 'W-MSA · fixed windows', 540, gy - 62, {
    bg: soft(ACCENT, 0.85), fg: AMBER_INK, size: 26, padX: 20, padY: 12, align: 'center',
  });
  drawPartitionIcon(ctx, gx, gy, cell, gap, 'fixed', ACCENT, 1);

  // A token tries to reach its neighbour across the window wall — and cannot.
  const qx = gx + 3 * pitch + cell / 2;
  const qy = gy + 3 * pitch + cell / 2;
  const wallX = gx + 4 * pitch - gap / 2;
  const pulse = 0.5 + 0.5 * Math.sin(t * 5);
  circle(ctx, qx, qy, 17 + pulse * 4, { stroke: ACCENT, width: 4 });
  circle(ctx, qx, qy, 7, { fill: ACCENT });
  // The attempt arcs up toward the neighbour and is stopped dead at the wall.
  line(ctx, qx + 14, qy - 12, wallX - 3, qy - 40, { color: PALETTE.muted, width: 4, dash: [7, 7] });
  drawCross(ctx, wallX + 1, qy - 44, 13, { color: PALETTE.red, width: 6 });
  fillRound(ctx, gx + 4 * pitch, gy + 3 * pitch, cell, cell, 9, withAlpha(PALETTE.paperDeep, 0.92), {
    stroke: withAlpha(PALETTE.ink, 0.15), strokeWidth: 1.5,
  });
  text(ctx, 'attention stops at the window wall', 540, gy + N * pitch + 44, {
    size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
  });
  ctx.restore();
}

// ── Beat: see ──────────────────────────────────────────────────────────────────
function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const D = beat.dur;
  const L = beat.local;
  const at = (f) => f * D;

  pill(ctx, 'layer L · W-MSA', 350, 222, {
    bg: soft(ACCENT, 0.85), fg: AMBER_INK, size: 26, padX: 20, padY: 12, align: 'center',
    alpha: segEase(L, 0, at(0.06), easeOut),
  });
  pill(ctx, 'layer L+1 · SW-MSA', 730, 222, {
    bg: soft(SHIFT, 0.85), fg: TEAL_INK, size: 26, padX: 20, padY: 12, align: 'center',
    alpha: segEase(L, at(0.56), at(0.66), easeOut),
  });

  const v = new View3D({
    cx: 540, cy: 775, scale: 110,
    yaw: -0.45 + Math.sin(t * 0.25) * 0.05, pitch: 0.85, dist: 12,
  });

  // W-MSA spotlight: cycle the active window, arcs fire inside it only.
  // The amber act holds until the teal partition is already sliding in, so the
  // crossfade never leaves a near-empty grid mid-beat.
  const wFade = 1 - segEase(L, at(0.56), at(0.66), easeInOut);
  const wStart = at(0.2);
  const cycleLen = at(0.12);
  const wIdx = clamp(Math.floor((L - wStart) / cycleLen), 0, FIXED_WINDOWS.length - 1);
  const inCycle = L - wStart - wIdx * cycleLen;
  const wActive = L >= wStart && L < at(0.6) ? FIXED_WINDOWS[wIdx] : null;
  const swTint = segEase(L, at(0.64), at(0.74), easeOut);

  // Fixed partition (amber); dims to a dashed ghost once the shift begins, but the old
  // boundaries stay legible — the SW arcs visibly cross them.
  const fixedDim = 1 - 0.4 * segEase(L, at(0.58), at(0.7), easeInOut);
  FIXED_RECTS.forEach((r, k) => {
    const a = segEase(L, at(0.08) + k * at(0.02), at(0.16) + k * at(0.02), easeOut) * fixedDim;
    if (a <= 0.001) return;
    drawWindowRect(v, ctx, r, {
      fill: withAlpha(ACCENT, 0.07 * a),
      color: withAlpha(ACCENT, 0.7 * a),
      width: 4,
      dash: L > at(0.58) ? [10, 8] : null,
    });
  });

  drawTokens(ctx, v, {
    appear: (i, j) => segEase(L, at(0.01) + (i + j) * at(0.005), at(0.07) + (i + j) * at(0.005), easeOut),
    tint: (i, j) => {
      const key = `${i},${j}`;
      if (swTint > 0.01 && SW_KEYS.has(key)) {
        return { fill: mix(PALETTE.white, soft(SHIFT, 0.72), swTint), stroke: withAlpha(SHIFT, 0.6 * swTint) };
      }
      if (wActive && wActive.keys.has(key)) {
        return { fill: soft(ACCENT, 0.72), stroke: withAlpha(ACCENT, 0.6) };
      }
      return null;
    },
  });

  if (wActive && wFade > 0.01) {
    drawMateArcs(ctx, v, wActive.query, wActive.mates, {
      progress: (m, k) => segEase(inCycle, k * at(0.004), at(0.05) + k * at(0.004), easeOut),
      style: () => ({ color: ACCENT, width: 4, alpha: 0.75 * wFade }),
    });
    queryRing(ctx, v, wActive.query.i, wActive.query.j, t, ACCENT, wFade);
  }

  // The shift: teal partition slides in by half a window and locks into place.
  // It starts appearing while the amber spotlight is still fading, so the two
  // partitions crossfade instead of leaving a gap.
  const shiftEase = segEase(L, at(0.52), at(0.66), easeInOut);
  const off = HALF_W * (1 - shiftEase);
  const shiftA = segEase(L, at(0.54), at(0.62), easeOut);
  if (shiftA > 0.001) {
    SHIFT_RECTS.forEach((r) => drawWindowRect(v, ctx, r, {
      dx: off, dz: off,
      fill: withAlpha(SHIFT, 0.06 * shiftA),
      color: withAlpha(SHIFT, 0.75 * shiftA),
      width: 4, dash: [12, 8],
    }));
  }

  // SW-MSA: arcs from Q now cross the old (dashed amber) boundaries.
  const swArcA = segEase(L, at(0.66), at(0.74), easeOut);
  if (swArcA > 0.01) {
    drawMateArcs(ctx, v, Q, SW_MATES, {
      progress: (m, k) => segEase(L, at(0.66) + k * at(0.006), at(0.74) + k * at(0.006), easeOut),
      style: (m) => (m.crosses
        ? { color: SHIFT, width: 5, alpha: 0.9 * swArcA }
        : { color: ACCENT, width: 3, alpha: 0.3 * swArcA }),
    });
    queryRing(ctx, v, Q.i, Q.j, t, SHIFT, swArcA);
  }

  pill(ctx, 'arcs stay inside each window', 540, 1138, {
    bg: soft(ACCENT, 0.85), fg: AMBER_INK, size: 27, padX: 24, padY: 13, align: 'center',
    alpha: segEase(L, at(0.18), at(0.26), easeOut) * (1 - segEase(L, at(0.56), at(0.64), easeInOut)),
  });
  pill(ctx, 'shifted grid · arcs cross old boundaries', 540, 1138, {
    bg: soft(SHIFT, 0.85), fg: TEAL_INK, size: 27, padX: 24, padY: 13, align: 'center',
    alpha: segEase(L, at(0.7), at(0.8), easeOut),
  });
}

// ── Beat: test ─────────────────────────────────────────────────────────────────
function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const D = beat.dur;
  const L = beat.local;
  const at = (f) => f * D;

  pill(ctx, 'THE TRAP · THREE WRONG TURNS', 72, 218, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12,
    alpha: segEase(L, 0, at(0.08), easeOut), letterSpacing: 1.2,
  });

  const notes = [
    'cost is linear, not exponential',
    'still self-attention, just shifted',
    'relative position bias stays',
  ];
  let y = 296;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(L, at(0.06) + i * at(0.05), at(0.16) + i * at(0.05), easeOut);
    const wrong = !opt.correct;
    const settled = wrong ? segEase(L, at(0.3) + i * at(0.06), at(0.42) + i * at(0.06), easeInOut) : 0;
    const state = wrong ? (settled > 0.5 ? 'dim' : 'idle') : 'focus';
    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 24, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 31, alpha: enter, appear: enter,
    });
    if (wrong) {
      if (settled > 0.02) {
        ctx.save();
        ctx.globalAlpha *= clamp(settled);
        drawCross(ctx, 100, y + card.h + 26, 11, { color: PALETTE.red, width: 5, progress: settled });
        text(ctx, notes[i], 124, y + card.h + 34, {
          size: 26, weight: 600, family: 'mono', color: PALETTE.redInk,
        });
        ctx.restore();
      }
      y += card.h + 56;
    } else {
      y += card.h + 18;
    }
  });

  const hintA = segEase(L, at(0.55), at(0.68), easeOut);
  if (hintA > 0.001) {
    ctx.save();
    ctx.globalAlpha *= hintA;
    const hy = y + 14;
    fillRound(ctx, 72, hy, 936, 176, 26, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.06)', blur: 20, y: 8 },
    });
    pill(ctx, 'QUIZ HINT', 100, hy + 20, {
      bg: soft(ACCENT, 0.86), fg: AMBER_INK, size: 26, padX: 16, padY: 8, letterSpacing: 1.2,
    });
    wrapText(ctx, env.entry.hint, 100, hy + 72, 840, {
      size: 29, weight: 600, family: 'body', color: PALETTE.inkSoft, lineHeight: 38,
    });
    ctx.restore();
  }
}

// ── Beat: why ──────────────────────────────────────────────────────────────────
function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const D = beat.dur;
  const L = beat.local;
  const at = (f) => f * D;

  const optD = env.entry.options.find((o) => o.correct);
  answerBanner(ctx, {
    x: 72, y: 234, w: 936, letter: optD.letter, text: optD.text, accent: ACCENT,
    appear: segEase(L, 0, at(0.1), easeOut), size: 40,
  });

  const v = new View3D({
    cx: 540, cy: 820, scale: 98,
    yaw: -0.45 + Math.sin(t * 0.22) * 0.05, pitch: 0.85, dist: 12,
  });
  const sceneA = segEase(L, at(0.06), at(0.18), easeOut);

  // Both partitions overlaid: amber = layer L windows, dashed teal = layer L+1.
  FIXED_RECTS.forEach((r) => drawWindowRect(v, ctx, r, {
    fill: withAlpha(ACCENT, 0.06 * sceneA), color: withAlpha(ACCENT, 0.55 * sceneA), width: 4,
  }));
  SHIFT_RECTS.forEach((r) => drawWindowRect(v, ctx, r, {
    fill: withAlpha(SHIFT, 0.05 * sceneA), color: withAlpha(SHIFT, 0.8 * sceneA), width: 4, dash: [12, 8],
  }));

  drawTokens(ctx, v, {
    appear: () => sceneA,
    tint: (i, j) => {
      const key = `${i},${j}`;
      if (SW_KEYS.has(key)) return { fill: soft(SHIFT, 0.72), stroke: withAlpha(SHIFT, 0.6) };
      if (OLD_KEYS.has(key)) return { fill: soft(ACCENT, 0.75), stroke: withAlpha(ACCENT, 0.6) };
      return null;
    },
  });

  const arcA = segEase(L, at(0.16), at(0.24), easeOut);
  drawMateArcs(ctx, v, Q, SW_MATES, {
    progress: (m, k) => segEase(L, at(0.16) + k * at(0.008), at(0.26) + k * at(0.008), easeOut),
    style: (m) => (m.crosses
      ? { color: SHIFT, width: 5, alpha: 0.9 * arcA }
      : { color: ACCENT, width: 3, alpha: 0.35 * arcA }),
  });
  queryRing(ctx, v, Q.i, Q.j, t, SHIFT, arcA);

  const chipA = segEase(L, at(0.34), at(0.46), easeOut);
  const c1 = 'cost: linear in pixels';
  const c2 = 'context: crosses windows';
  const s = 26;
  const padX = 20;
  const w1 = measureText(ctx, c1, { size: s, weight: 700, family: 'mono' }) + padX * 2;
  const w2 = measureText(ctx, c2, { size: s, weight: 700, family: 'mono' }) + padX * 2;
  let cx = 540 - (w1 + w2 + 24) / 2;
  pill(ctx, c1, cx, 1146, { bg: soft(ACCENT, 0.85), fg: AMBER_INK, size: s, padX, padY: 12, alpha: chipA });
  cx += w1 + 24;
  pill(ctx, c2, cx, 1146, { bg: soft(SHIFT, 0.85), fg: TEAL_INK, size: s, padX, padY: 12, alpha: chipA });
}

// ── Beat: recap ────────────────────────────────────────────────────────────────
function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const D = beat.dur;
  const L = beat.local;
  const at = (f) => f * D;

  const enter = segEase(L, 0, at(0.12), easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 262, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big alternation line, colour-coded per layer type.
  const y0 = 470;
  const size = 92;
  const wA = measureText(ctx, 'W-MSA', { size, weight: 800, family: 'display' });
  const wArr = measureText(ctx, '→', { size, weight: 800, family: 'display' });
  const wB = measureText(ctx, 'SW-MSA', { size, weight: 800, family: 'display' });
  const gapW = 28;
  const total = wA + gapW + wArr + gapW + wB;
  const slide = (1 - enter) * 30;
  let x = 540 - total / 2;
  text(ctx, 'W-MSA', x, y0 + slide, { size, weight: 800, family: 'display', color: AMBER_INK });
  x += wA + gapW;
  text(ctx, '→', x, y0 + slide, { size, weight: 800, family: 'display', color: PALETTE.ink });
  x += wArr + gapW;
  text(ctx, 'SW-MSA', x, y0 + slide, { size, weight: 800, family: 'display', color: TEAL_INK });
  fillRound(ctx, 540 - total / 2, y0 + 26, total * segEase(L, at(0.1), at(0.3), easeOut), 10, 5, withAlpha(ACCENT, 0.85), {});
  text(ctx, 'alternate across consecutive blocks', 540, 556, {
    size: 30, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
    alpha: segEase(L, at(0.14), at(0.26), easeOut),
  });

  // Two partition icons: fixed vs shifted.
  const iconA = segEase(L, at(0.18), at(0.32), easeOut);
  const cell = 26;
  const gap = 3;
  const pitch = cell + gap;
  const isize = N * pitch - gap;
  const iy = 640;
  const ixA = 540 - isize - 40;
  const ixB = 540 + 40;
  drawPartitionIcon(ctx, ixA, iy, cell, gap, 'fixed', ACCENT, iconA);
  drawPartitionIcon(ctx, ixB, iy, cell, gap, 'shift', SHIFT, iconA);
  text(ctx, 'W-MSA · fixed', ixA + isize / 2, iy + isize + 44, {
    size: 27, weight: 700, family: 'body', color: AMBER_INK, align: 'center', alpha: iconA,
  });
  text(ctx, 'SW-MSA · shifted', ixB + isize / 2, iy + isize + 44, {
    size: 27, weight: 700, family: 'body', color: TEAL_INK, align: 'center', alpha: iconA,
  });

  // Chips row.
  const chipA = segEase(L, at(0.34), at(0.48), easeOut);
  const chips = [
    { label: 'linear cost', bg: soft(ACCENT, 0.85), fg: AMBER_INK },
    { label: 'windows linked', bg: soft(SHIFT, 0.85), fg: TEAL_INK },
    { label: 'repeat every block', bg: PALETTE.ink, fg: PALETTE.paper },
  ];
  const cs = 26;
  const cpad = 20;
  const widths = chips.map((c) => measureText(ctx, c.label, { size: cs, weight: 700, family: 'mono' }) + cpad * 2);
  const totalW = widths.reduce((a, b) => a + b, 0) + 20 * (chips.length - 1);
  let cx = 540 - totalW / 2;
  chips.forEach((c, i) => {
    pill(ctx, c.label, cx, 1000, { bg: c.bg, fg: c.fg, size: cs, padX: cpad, padY: 13, alpha: chipA });
    cx += widths[i] + 20;
  });

  text(ctx, 'local windows stay cheap · shifting lets them talk', 540, 1130, {
    size: 30, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
    alpha: segEase(L, at(0.5), at(0.64), easeOut),
  });
  ctx.restore();
}

// ── Scene export ───────────────────────────────────────────────────────────────
export default defineVideo({
  id: 41,
  accent: 'amber',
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
