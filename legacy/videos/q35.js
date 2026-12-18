// Q35 · Detection & Segmentation — SSD detects small and large objects in one pass
// by scoring default anchors across multi-scale feature maps.
// Visual arc: input image (tiny car + big bus) → 3D pyramid of shrinking feature-map
// slabs (8×8 → 4×4 → 2×2 → 1×1) with anchor boxes on every level → highlighted matching
// cells (small→fine teal, large→coarse amber) → all levels funnel into one detection list.

import {
  defineVideo, PALETTE, color, soft, shade, withAlpha, mix, clamp, segEase,
  easeInOut, easeOut, pop,
  text, pill, fillRound, circle, line,
  choiceCard, answerBanner, questionCard, View3D,
} from '../lib/kit.js';

const ACCENT = PALETTE.rose;
const ALT = PALETTE.amber;
const TEAL = PALETTE.teal;

// ── Precomputed geometry (deterministic, outside draw) ──────────────────────

// Feature-map pyramid: each level is a thin square slab, shrinking as we go up.
// n = grid cells per side, size = world-unit width, y = height above input plane.
// col = slab tint: fine levels lean teal, coarse levels lean amber, middle is rose.
const LEVELS = [
  { n: 8, size: 3.4, y: 1.15, label: '8×8',  tint: TEAL,  tintAmt: 0.55, tag: 'fine' },
  { n: 4, size: 2.55, y: 2.15, label: '4×4', tint: ACCENT, tintAmt: 0.35, tag: '' },
  { n: 2, size: 1.7, y: 2.95, label: '2×2', tint: ACCENT, tintAmt: 0.55, tag: '' },
  { n: 1, size: 0.85, y: 3.55, label: '1×1', tint: ALT,   tintAmt: 0.55, tag: 'coarse' },
];

const SLAB_H = 0.14; // slab thickness in world units

// Anchor box specs per level: [cellCol, cellRow, aspectW, aspectH, colorIdx]
// aspect ratios vary: square (1:1), tall (1:2), wide (2:1)
const ANCHORS = [
  // Level 0 (8×8, fine): small anchors, several aspect ratios
  { level: 0, col: 1, row: 2, aw: 0.28, ah: 0.28, ci: 0 },
  { level: 0, col: 3, row: 5, aw: 0.22, ah: 0.40, ci: 1 },
  { level: 0, col: 5, row: 1, aw: 0.40, ah: 0.22, ci: 2 },
  { level: 0, col: 6, row: 6, aw: 0.28, ah: 0.28, ci: 0 },
  // Level 1 (4×4): medium anchors
  { level: 1, col: 1, row: 1, aw: 0.42, ah: 0.42, ci: 1 },
  { level: 1, col: 2, row: 3, aw: 0.34, ah: 0.58, ci: 2 },
  // Level 2 (2×2): larger anchors
  { level: 2, col: 0, row: 1, aw: 0.62, ah: 0.62, ci: 0 },
  { level: 2, col: 1, row: 0, aw: 0.50, ah: 0.80, ci: 1 },
  // Level 3 (1×1): one big anchor covering the whole map
  { level: 3, col: 0, row: 0, aw: 0.72, ah: 0.72, ci: 2 },
];

const ANCHOR_COLORS = [ACCENT, ALT, TEAL];

// Car and bus positions on the input plane (world coords, y=0 plane).
// Car is small and toward the front-left; bus is large and toward the back-right.
const CAR = { x: -1.55, z: 1.30, w: 0.70, h: 0.34, d: 0.38 };
const BUS = { x: 1.55, z: -0.30, w: 1.80, h: 0.62, d: 0.55 };

// Which level each object matches to, and which cell on that level.
// Chosen to avoid overlapping with anchor box positions.
const CAR_MATCH = { level: 0, col: 2, row: 5 };  // small car → fine 8×8 map, front-left cell
const BUS_MATCH = { level: 2, col: 0, row: 0 };  // large bus → coarse 2×2 map, back-left cell

// Input plane half-size
const INPUT_HALF = 2.6;

// ── Helpers ─────────────────────────────────────────────────────────────────

/** World position of a cell centre on a given level's slab top. */
function cellCenter(level, col, row) {
  const L = LEVELS[level];
  const step = L.size / L.n;
  const x = -L.size / 2 + step * (col + 0.5);
  const z = -L.size / 2 + step * (row + 0.5);
  return [x, L.y + SLAB_H / 2 + 0.02, z];
}

/** Draw one feature-map slab with grid lines on its top face. */
function drawSlab(ctx, v, level, { alpha = 1, highlight = 0 } = {}) {
  const L = LEVELS[level];
  const baseFill = soft(L.tint, 0.88 - L.tintAmt * 0.5);
  const fillCol = highlight > 0 ? mix(baseFill, L.tint, highlight * 0.45) : baseFill;

  // The slab body
  v.box(ctx, {
    x: 0, y: L.y, z: 0,
    w: L.size, h: SLAB_H, d: L.size,
    fill: fillCol,
    stroke: withAlpha(PALETTE.white, 0.75),
    strokeWidth: 2,
    alpha,
  });

  // Grid lines on the top face
  if (L.n > 1) {
    const top = L.y + SLAB_H / 2 + 0.005;
    const half = L.size / 2;
    const step = L.size / L.n;
    ctx.save();
    ctx.globalAlpha *= alpha * 0.22;
    for (let i = 1; i < L.n; i++) {
      const offset = -half + step * i;
      v.line(ctx, [offset, top, -half], [offset, top, half], { color: PALETTE.ink, width: 1.5, alpha: 1 });
      v.line(ctx, [-half, top, offset], [half, top, offset], { color: PALETTE.ink, width: 1.5, alpha: 1 });
    }
    ctx.restore();
  }
}

/** Draw an anchor box (wireframe rectangle) hovering above a slab cell. */
function drawAnchor(ctx, v, spec, { alpha = 1, scale = 1, highlight = 0 } = {}) {
  const L = LEVELS[spec.level];
  const [cx, cy, cz] = cellCenter(spec.level, spec.col, spec.row);
  const hw = (spec.aw * scale) / 2;
  const hh = (spec.ah * scale) / 2;
  const lift = 0.10 + highlight * 0.08;
  const y = cy + lift;
  const col = ANCHOR_COLORS[spec.ci];
  const pts = [
    [cx - hw, y, cz - hh],
    [cx + hw, y, cz - hh],
    [cx + hw, y, cz + hh],
    [cx - hw, y, cz + hh],
  ];
  // Slight vertical drop lines to show it hovers
  const dropAlpha = alpha * 0.25;
  v.line(ctx, [cx - hw, cy, cz - hh], [cx - hw, y, cz - hh], { color: col, width: 1.5, alpha: dropAlpha });
  v.line(ctx, [cx + hw, cy, cz + hh], [cx + hw, y, cz + hh], { color: col, width: 1.5, alpha: dropAlpha });
  v.poly(ctx, pts, {
    stroke: col,
    width: highlight > 0.3 ? 4 : 2.5,
    alpha: alpha * (0.65 + highlight * 0.35),
    fill: highlight > 0.3 ? withAlpha(col, 0.12 * highlight) : null,
  });
}

/** Draw the input image plane with a subtle border. */
function drawInputPlane(ctx, v, { alpha = 1 } = {}) {
  const half = INPUT_HALF;
  v.poly(ctx, [
    [-half, 0, -half],
    [half, 0, -half],
    [half, 0, half],
    [-half, 0, half],
  ], {
    stroke: withAlpha(PALETTE.ink, 0.22),
    width: 3,
    alpha,
    fill: withAlpha(PALETTE.white, 0.5),
  });
  // Corner ticks in accent
  const tick = 0.28;
  const corners = [[-half, -half], [half, -half], [half, half], [-half, half]];
  corners.forEach(([cx, cz]) => {
    const dx = cx > 0 ? -tick : tick;
    const dz = cz > 0 ? -tick : tick;
    v.line(ctx, [cx, 0.01, cz], [cx + dx, 0.01, cz], { color: ACCENT, width: 3, alpha: alpha * 0.55 });
    v.line(ctx, [cx, 0.01, cz], [cx, 0.01, cz + dz], { color: ACCENT, width: 3, alpha: alpha * 0.55 });
  });
}

/** Draw a simple car as a 3D box with a cabin. */
function drawCar(ctx, v, { alpha = 1, highlight = 0, t = 0 } = {}) {
  const col = TEAL;
  v.box(ctx, {
    x: CAR.x, y: CAR.h / 2, z: CAR.z,
    w: CAR.w, h: CAR.h, d: CAR.d,
    fill: col,
    stroke: withAlpha(PALETTE.white, 0.8),
    strokeWidth: 2,
    alpha,
  });
  v.box(ctx, {
    x: CAR.x - CAR.w * 0.08, y: CAR.h + 0.11, z: CAR.z,
    w: CAR.w * 0.52, h: 0.22, d: CAR.d * 0.82,
    fill: shade(col, 0.22),
    stroke: withAlpha(PALETTE.white, 0.6),
    strokeWidth: 1.5,
    alpha,
  });
  // Pulsing highlight ring when active
  if (highlight > 0.05) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 5);
    const rp = v.project([CAR.x, CAR.h + 0.35, CAR.z]);
    if (rp.visible) {
      circle(ctx, rp.x, rp.y, (28 + pulse * 8) * rp.k, {
        stroke: ACCENT, width: 4, alpha: alpha * highlight * (0.6 + pulse * 0.4),
      });
    }
  }
}

/** Draw a simple bus as a large 3D box with a window strip. */
function drawBus(ctx, v, { alpha = 1, highlight = 0, t = 0 } = {}) {
  const col = ALT;
  v.box(ctx, {
    x: BUS.x, y: BUS.h / 2, z: BUS.z,
    w: BUS.w, h: BUS.h, d: BUS.d,
    fill: col,
    stroke: withAlpha(PALETTE.white, 0.8),
    strokeWidth: 2,
    alpha,
  });
  v.box(ctx, {
    x: BUS.x, y: BUS.h * 0.70, z: BUS.z + BUS.d / 2 + 0.01,
    w: BUS.w * 0.86, h: BUS.h * 0.24, d: 0.02,
    fill: withAlpha(PALETTE.white, 0.6),
    stroke: null,
    alpha,
  });
  // Pulsing highlight ring when active
  if (highlight > 0.05) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 5 + 1);
    const rp = v.project([BUS.x, BUS.h + 0.35, BUS.z]);
    if (rp.visible) {
      circle(ctx, rp.x, rp.y, (36 + pulse * 10) * rp.k, {
        stroke: ACCENT, width: 4, alpha: alpha * highlight * (0.6 + pulse * 0.4),
      });
    }
  }
}

/**
 * Draw a "match" indicator: a pulsing ring around a target cell on a slab,
 * plus a dashed leader line from the source object, plus a side label pill.
 */
function drawMatch(ctx, v, {
  from,        // world [x,y,z] of the source object top
  level, col, row, // target cell on the slab
  color: col2,     // match color
  label,           // label text
  labelSide,       // 'left' | 'right'
  alpha = 1,
  progress = 1,
  t = 0,
}) {
  if (progress <= 0 || alpha <= 0) return;
  const [tx, ty, tz] = cellCenter(level, col, row);
  const L = LEVELS[level];
  const cellStep = L.size / L.n;

  const A = v.project(from);
  const B = v.project([tx, ty + 0.05, tz]);
  if (!A.visible || !B.visible) return;

  const p = clamp(progress);

  // Dashed leader line from object to target cell
  ctx.save();
  ctx.globalAlpha *= alpha * p;
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 3;
  ctx.strokeStyle = color(col2);
  ctx.beginPath();
  ctx.moveTo(A.x, A.y);
  ctx.lineTo(B.x, B.y);
  ctx.stroke();
  ctx.restore();

  // Pulsing ring around the target cell (projected as a diamond on the slab)
  if (p > 0.3) {
    const ringP = clamp((p - 0.3) / 0.7);
    const pulse = 0.5 + 0.5 * Math.sin(t * 5);
    const hw = cellStep * 0.42;
    const hh = cellStep * 0.42;
    const ry = ty + 0.03;
    const ringPts = [
      [tx - hw, ry, tz - hh],
      [tx + hw, ry, tz - hh],
      [tx + hw, ry, tz + hh],
      [tx - hw, ry, tz + hh],
    ];
    v.poly(ctx, ringPts, {
      stroke: col2,
      width: 4 + pulse * 2,
      alpha: alpha * ringP * (0.7 + pulse * 0.3),
      fill: withAlpha(col2, 0.15 * ringP),
    });
  }

  // Label pill to the side of the target slab
  if (p > 0.5 && label) {
    const lblP = clamp((p - 0.5) / 0.5);
    const side = labelSide === 'left' ? -1 : 1;
    const slabEdge = v.project([side * (L.size / 2 + 0.15), L.y + SLAB_H / 2, 0]);
    if (slabEdge.visible) {
      const lx = slabEdge.x + side * 12;
      const ly = slabEdge.y;
      pill(ctx, label, lx, ly - 22, {
        bg: withAlpha(PALETTE.white, 0.94),
        fg: col2,
        size: 26,
        padX: 16,
        padY: 10,
        align: labelSide === 'left' ? 'right' : 'left',
        alpha: alpha * lblP,
        stroke: withAlpha(col2, 0.35),
        strokeWidth: 2,
        shadow: { color: 'rgba(21,22,28,0.10)', blur: 12, y: 4 },
      });
    }
  }
}

/** Draw the full pyramid scene. Used by both 'see' and 'why' beats. */
function drawPyramidScene(ctx, t, env, {
  beatLocal = 0,
  showInput = true,
  showAnchors = true,
  showMatches = false,
  matchProgress = 0,
  highlightCar = 0,
  highlightBus = 0,
  cy = 980,
  scale = 118,
  labelAlpha = 1,
} = {}) {
  const v = new View3D({
    cx: 540, cy,
    scale,
    yaw: -0.38 + Math.sin(t * 0.28) * 0.06,
    pitch: 0.46,
    dist: 13,
  });

  // Ground grid under the input plane
  v.grid(ctx, {
    plane: 'xz', at: -0.02,
    a: [-3.3, 3.3], b: [-3.3, 3.3], step: 0.82,
    color: PALETTE.ink, alpha: 0.055, width: 1.5,
  });

  // Input plane + objects
  if (showInput) {
    const inAlpha = segEase(beatLocal, 0, 0.5, easeOut);
    drawInputPlane(ctx, v, { alpha: inAlpha });
    const carA = segEase(beatLocal, 0.15, 0.55, easeOut);
    const busA = segEase(beatLocal, 0.25, 0.65, easeOut);
    if (carA > 0) drawCar(ctx, v, { alpha: carA, highlight: highlightCar, t });
    if (busA > 0) drawBus(ctx, v, { alpha: busA, highlight: highlightBus, t });
  }

  // Slabs from top to bottom (painter's order: higher y = farther, draw first)
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    const appear = segEase(beatLocal, 0.3 + (LEVELS.length - 1 - i) * 0.12, 0.7 + (LEVELS.length - 1 - i) * 0.12, easeOut);
    if (appear <= 0) continue;
    const rise = (1 - appear) * 0.5;
    const L = LEVELS[i];
    const origY = L.y;
    L.y = origY - rise;
    drawSlab(ctx, v, i, { alpha: appear });
    L.y = origY;

    // Level label to the upper-right of each slab, clear of match pills and object rings
    if (labelAlpha > 0 && appear > 0.5) {
      const lblA = (appear - 0.5) * 2 * labelAlpha;
      const lp = v.project([L.size / 2 + 0.48, L.y + 0.18, 0]);
      if (lp.visible) {
        text(ctx, L.label, lp.x + 6, lp.y, {
          size: 28, weight: 800, family: 'mono',
          color: PALETTE.inkSoft,
          align: 'left', baseline: 'middle', alpha: lblA,
        });
      }
    }
  }

  // Anchor boxes
  if (showAnchors) {
    ANCHORS.forEach((spec, idx) => {
      const appear = segEase(beatLocal, 0.55 + idx * 0.04, 0.85 + idx * 0.04, easeOut);
      if (appear <= 0) return;
      drawAnchor(ctx, v, spec, {
        alpha: appear,
        scale: 0.6 + 0.4 * appear,
      });
    });
  }

  // Match indicators (highlighted cells + leader lines + side labels)
  if (showMatches && matchProgress > 0) {
    const carTop = [CAR.x, CAR.h + 0.30, CAR.z];
    const busTop = [BUS.x, BUS.h + 0.30, BUS.z];
    drawMatch(ctx, v, {
      from: carTop,
      level: CAR_MATCH.level, col: CAR_MATCH.col, row: CAR_MATCH.row,
      color: TEAL,
      label: 'small → fine map',
      labelSide: 'left',
      alpha: 1,
      progress: clamp(matchProgress * 1.5),
      t,
    });
    drawMatch(ctx, v, {
      from: busTop,
      level: BUS_MATCH.level, col: BUS_MATCH.col, row: BUS_MATCH.row,
      color: ALT,
      label: 'large → coarse map',
      labelSide: 'left',
      alpha: 1,
      progress: clamp(matchProgress * 1.5 - 0.35),
      t,
    });
  }

  return v;
}

// ── Beat: hook ──────────────────────────────────────────────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 280, w: 936, text: env.entry.question, accent: ACCENT, size: 50, p: appear,
    kicker: 'THE QUESTION · Q35',
  });

  // Teaser: a wide "image" strip with a tiny car and a huge bus, and a big ? between them.
  const cy = card.y + card.h + 100;
  const reveal = segEase(beat.local, 0.6, 1.4, easeOut);
  if (reveal <= 0) return;

  ctx.save();
  ctx.globalAlpha *= reveal;

  const stripX = 112, stripY = cy, stripW = 856, stripH = 280;
  fillRound(ctx, stripX, stripY, stripW, stripH, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.18), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
  });

  // Road line
  line(ctx, stripX + 30, stripY + stripH - 50, stripX + stripW - 30, stripY + stripH - 50, {
    color: PALETTE.hairline, width: 4, dash: [20, 16],
  });

  // Tiny car (left)
  const carX = stripX + 130, carY = stripY + stripH - 50;
  const carBounce = Math.sin(t * 3) * 3;
  fillRound(ctx, carX - 45, carY - 42 + carBounce, 90, 36, 10, TEAL, { stroke: PALETTE.white, strokeWidth: 2.5 });
  fillRound(ctx, carX - 25, carY - 62 + carBounce, 50, 24, 8, shade(TEAL, 0.25), { stroke: PALETTE.white, strokeWidth: 2 });
  circle(ctx, carX - 28, carY - 4 + carBounce, 10, { fill: PALETTE.ink });
  circle(ctx, carX + 28, carY - 4 + carBounce, 10, { fill: PALETTE.ink });
  text(ctx, 'tiny', carX, carY + 36, { size: 26, weight: 700, family: 'body', color: TEAL, align: 'center' });

  // Big bus (right)
  const busX = stripX + stripW - 200, busY = stripY + stripH - 50;
  const busBounce = Math.sin(t * 2.2 + 1) * 2;
  fillRound(ctx, busX - 130, busY - 110 + busBounce, 260, 100, 14, ALT, { stroke: PALETTE.white, strokeWidth: 2.5 });
  for (let i = 0; i < 4; i++) {
    fillRound(ctx, busX - 110 + i * 58, busY - 95 + busBounce, 44, 30, 6, withAlpha(PALETTE.white, 0.65), {});
  }
  circle(ctx, busX - 80, busY - 4 + busBounce, 14, { fill: PALETTE.ink });
  circle(ctx, busX + 80, busY - 4 + busBounce, 14, { fill: PALETTE.ink });
  text(ctx, 'giant', busX, busY + 36, { size: 26, weight: 700, family: 'body', color: ALT, align: 'center' });

  // Big ? in the middle
  const qPulse = 1 + 0.08 * Math.sin(t * 4);
  ctx.save();
  ctx.translate(stripX + stripW / 2, stripY + stripH / 2 - 10);
  ctx.scale(qPulse, qPulse);
  text(ctx, '?', 0, 0, { size: 120, weight: 800, family: 'display', color: ACCENT, align: 'center', baseline: 'middle' });
  ctx.restore();

  text(ctx, 'one forward pass must catch both', stripX + stripW / 2, stripY + stripH + 44, {
    size: 30, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
  });

  ctx.restore();
}

// ── Beat: see ───────────────────────────────────────────────────────────────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const intro = segEase(beat.local, 0, 0.5, easeOut);

  pill(ctx, 'PICTURE IT · THE FEATURE PYRAMID', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, letterSpacing: 1.2, alpha: intro,
  });

  const matchP = segEase(beat.local, 2.0, 3.0, easeInOut);
  drawPyramidScene(ctx, t, env, {
    beatLocal: beat.local,
    showInput: true,
    showAnchors: true,
    showMatches: matchP > 0,
    matchProgress: matchP,
    cy: 1000,
    scale: 115,
    labelAlpha: segEase(beat.local, 0.8, 1.3, easeOut),
  });

  // Bottom caption chip
  const chipA = segEase(beat.local, 2.4, 3.0, easeOut);
  if (chipA > 0) {
    pill(ctx, 'every level scores its own default anchors', 540, 1300, {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 28, padX: 26, padY: 14, align: 'center', alpha: chipA,
    });
  }
}

// ── Beat: test ──────────────────────────────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'WHY NOT THE OTHERS?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    A: 'one 1×1 map loses the fine grid',
    B: 'that is DETR, not SSD',
    D: 'that is original R-CNN',
  };

  let y = 300;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.1 + i * 0.14, 0.6 + i * 0.14, easeOut);
    const isCorrect = opt.correct;
    const ruledOut = !isCorrect ? segEase(beat.local, 1.0 + i * 0.25, 1.5 + i * 0.25, easeInOut) : 0;
    const state = isCorrect ? 'focus' : ruledOut > 0.5 ? 'wrong' : 'idle';

    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });

    if (!isCorrect && ruledOut > 0.05) {
      ctx.save();
      ctx.globalAlpha *= clamp(ruledOut);
      const noteY = y + card.h + 6;
      fillRound(ctx, 72, noteY, 936, 42, 21, withAlpha(PALETTE.redSoft, 0.92), {
        stroke: withAlpha(PALETTE.red, 0.2), strokeWidth: 2,
      });
      text(ctx, `✕  ${traps[opt.letter]}`, 540, noteY + 22, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 48;
    }
    y += card.h + 16;
  });

  const hintP = pop(beat.local, 2.5, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: maps shrink 8×8 → 1×1', 540, Math.min(y + 8, 1290), {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 27, padX: 24, padY: 14, align: 'center', alpha: hintP,
    });
  }
}

// ── Beat: why ───────────────────────────────────────────────────────────────

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optC = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.5, easeOut);

  // Correct option card
  const card = choiceCard(ctx, {
    x: 72, y: 232, w: 936, letter: optC.letter, text: optC.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });

  // Answer banner
  const banner = answerBanner(ctx, {
    x: 72, y: 232 + card.h + 14, w: 936, letter: optC.letter,
    text: 'Fine maps catch small objects. Coarse maps catch large ones. All in one pass.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 30,
  });

  // Pyramid below with match indicators
  const top = 232 + card.h + 14 + banner.h + 16;
  const availH = 1340 - top;
  const matchP = segEase(beat.local, 0.7, 1.7, easeInOut);
  const carHi = segEase(beat.local, 1.1, 1.6, easeOut);
  const busHi = segEase(beat.local, 1.3, 1.8, easeOut);

  drawPyramidScene(ctx, t, env, {
    beatLocal: beat.local + 1.2, // skip the slow build
    showInput: true,
    showAnchors: true,
    showMatches: matchP > 0,
    matchProgress: matchP,
    highlightCar: carHi,
    highlightBus: busHi,
    cy: top + availH * 0.60,
    scale: Math.min(105, availH * 0.145),
    labelAlpha: 1,
  });
}

// ── Beat: recap ─────────────────────────────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big two-line rule
  const y0 = 470;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'many scales,', 0, 0, {
    size: 100, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -3,
  });
  text(ctx, 'one pass', 0, 120, {
    size: 100, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -3,
  });
  fillRound(ctx, -240, 158, 480 * segEase(beat.local, 0.3, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // Mini pyramid diagram (2D, clean)
  const diagA = segEase(beat.local, 0.5, 1.1, easeOut);
  if (diagA > 0) {
    ctx.save();
    ctx.globalAlpha *= diagA;
    const dx = 540, dy = 760;
    const slabs = [
      { w: 300, label: '8×8', sub: 'small objects', col: TEAL, subCol: TEAL },
      { w: 225, label: '4×4', sub: '', col: soft(ACCENT, 0.55), subCol: ACCENT },
      { w: 150, label: '2×2', sub: '', col: soft(ACCENT, 0.40), subCol: ACCENT },
      { w: 85, label: '1×1', sub: 'large objects', col: ALT, subCol: ALT },
    ];
    slabs.forEach((s, i) => {
      const sy = dy + i * 76;
      const sa = segEase(beat.local, 0.6 + i * 0.12, 1.0 + i * 0.12, easeOut);
      if (sa <= 0) return;
      ctx.save();
      ctx.globalAlpha *= sa;
      const sw = s.w * sa;
      fillRound(ctx, dx - sw / 2, sy, sw, 56, 14, s.col, {
        stroke: withAlpha(PALETTE.white, 0.7), strokeWidth: 2,
      });
      const labelCol = (i === 0 || i === 3) ? PALETTE.white : PALETTE.inkSoft;
      text(ctx, s.label, dx, sy + 28, {
        size: 28, weight: 800, family: 'mono', color: labelCol, align: 'center', baseline: 'middle',
      });
      if (s.sub) {
        text(ctx, s.sub, dx + sw / 2 + 22, sy + 28, {
          size: 26, weight: 700, family: 'body', color: s.subCol, align: 'left', baseline: 'middle',
        });
      }
      ctx.restore();
    });
    ctx.restore();
  }

  // Supporting chips
  const chips = [
    { label: 'fine maps → small objects', col: TEAL },
    { label: 'coarse maps → large objects', col: ALT },
    { label: 'single forward pass', col: ACCENT },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 1.1 + i * 0.18, 1.6 + i * 0.18, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 1150 + i * 74, {
      bg: soft(chip.col, 0.88), fg: shade(chip.col, -0.15),
      size: 30, padX: 28, padY: 15, align: 'center', alpha: a,
    });
  });

  ctx.restore();
}

// ── Scene definition ────────────────────────────────────────────────────────

export default defineVideo({
  id: 35,
  accent: 'rose',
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
