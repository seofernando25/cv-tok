// Q25 local helpers — 4×4 activation grid, 2×2 pooling windows, switch tokens, unpooling beams.
// Shared across beats; everything deterministic, no DOM/timers/random.

import { PALETTE, soft, withAlpha, mix, clamp, lerp } from '../lib/kit.js';
import { text, fillRound, circle, line, pill } from '../lib/kit.js';

export const ACCENT = PALETTE.blue;
export const SWITCH_COL = PALETTE.amber;
export const SHARP_COL = PALETTE.green;
export const BLUR_COL = PALETTE.red;

// ── Data: 4×4 activation map, deterministic ──────────────────────────────────
// Windows are 2×2. Switch positions numbered 1=TL, 2=TR, 3=BL, 4=BR within each window.
export const GRID = [
  [3, 7, 2, 5],
  [5, 1, 8, 4],
  [9, 6, 7, 3],
  [1, 4, 2, 8],
];

// For each of the four 2×2 windows (indexed [winRow][winCol]), the argmax cell
// within that window: 0=TL, 1=TR, 2=BL, 3=BR (0-indexed internally, displayed as 1-4).
export const SWITCHES = [
  [1, 2], // window (0,0): max=7 at TR → switch 2 ; window (0,1): max=8 at BL → switch 3
  [0, 3], // window (1,0): max=9 at TL → switch 1 ; window (1,1): max=8 at BR → switch 4
];

// Pooled 2×2 result (max of each window).
export const POOLED = [
  [7, 8],
  [9, 8],
];

export const MAX_VAL = 9;

// ── Geometry ──────────────────────────────────────────────────────────────────
export const CELL = 130;
export const GAP = 16;

/** Pixel rect for cell (col, row) in a 4×4 grid whose top-left is (x0, y0). */
export function cellRect(x0, y0, col, row, cell = CELL, gap = GAP) {
  return {
    x: x0 + col * (cell + gap),
    y: y0 + row * (cell + gap),
    w: cell,
    h: cell,
    cx: x0 + col * (cell + gap) + cell / 2,
    cy: y0 + row * (cell + gap) + cell / 2,
  };
}

/** Total pixel width/height of an n×n grid. */
export function gridSize(n, cell = CELL, gap = GAP) {
  return n * cell + (n - 1) * gap;
}

/** Map a 0-indexed switch position (0=TL,1=TR,2=BL,3=BR) to [dCol, dRow] offset within a 2×2 window. */
export function switchOffset(sw) {
  return [[0, 0], [1, 0], [0, 1], [1, 1]][sw] || [0, 0];
}

/** For window (wr, wc) in the 4×4 grid, return the absolute (col, row) of its winning cell. */
export function winnerCell(wr, wc) {
  const sw = SWITCHES[wr][wc];
  const [dc, dr] = switchOffset(sw);
  return { col: wc * 2 + dc, row: wr * 2 + dr, sw: sw + 1 }; // sw displayed as 1-4
}

// ── Drawing primitives ────────────────────────────────────────────────────────

/**
 * Draw one cell of the activation grid.
 * opts: { fill, stroke, strokeWidth, alpha, value, valueColor, glow, scale }
 */
export function drawCell(ctx, rect, opts = {}) {
  const {
    fill = PALETTE.white, stroke = withAlpha(ACCENT, 0.18), strokeWidth = 2.5,
    alpha = 1, value = null, valueColor = PALETTE.ink, valueSize = 36,
    glow = 0, scale = 1,
  } = opts;
  if (alpha <= 0.001) return;
  const cx = rect.cx;
  const cy = rect.cy;
  const w = rect.w * scale;
  const h = rect.h * scale;
  const x = cx - w / 2;
  const y = cy - h / 2;

  ctx.save();
  ctx.globalAlpha *= clamp(alpha);

  if (glow > 0) {
    ctx.shadowColor = withAlpha(ACCENT, 0.5 * glow);
    ctx.shadowBlur = 30 * glow;
    ctx.shadowOffsetY = 6;
  }

  fillRound(ctx, x, y, w, h, 20, fill, { stroke, strokeWidth });
  ctx.shadowColor = 'transparent';

  if (value !== null) {
    text(ctx, String(value), cx, cy + 2, {
      size: valueSize, weight: 800, family: 'mono',
      color: valueColor, align: 'center', baseline: 'middle',
    });
  }
  ctx.restore();
}

/**
 * Draw a switch token — a small amber pill with the position number (1-4).
 * Positioned at the corner of the winning cell. Returns the pill rect.
 */
export function drawSwitchToken(ctx, x, y, num, opts = {}) {
  const { alpha = 1, scale = 1, pulse = 0 } = opts;
  if (alpha <= 0.001) return null;
  const size = 44 * scale;
  const r = size / 2 + pulse * 4;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  // Outer glow ring
  if (pulse > 0) {
    circle(ctx, x, y, r + 6, { stroke: withAlpha(SWITCH_COL, 0.35 * pulse), width: 3 });
  }
  circle(ctx, x, y, r, { fill: SWITCH_COL, stroke: PALETTE.white, width: 3 });
  text(ctx, String(num), x, y + 1, {
    size: Math.max(26, 30 * scale), weight: 800, family: 'mono',
    color: PALETTE.white, align: 'center', baseline: 'middle',
  });
  ctx.restore();
  return { x: x - r, y: y - r, w: r * 2, h: r * 2, cx: x, cy: y };
}

/**
 * Draw a dashed window outline around a 2×2 block of cells.
 */
export function drawWindowOutline(ctx, x0, y0, wr, wc, opts = {}) {
  const { alpha = 1, color = ACCENT, width = 3, dash = [10, 8], progress = 1 } = opts;
  if (alpha <= 0.001 || progress <= 0) return;
  const pad = 8;
  const x = x0 + wc * 2 * (CELL + GAP) - pad;
  const y = y0 + wr * 2 * (CELL + GAP) - pad;
  const w = 2 * CELL + GAP + pad * 2;
  const h = 2 * CELL + GAP + pad * 2;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.setLineDash(dash);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  // Draw perimeter with progress
  const perim = 2 * (w + h);
  const target = perim * clamp(progress);
  ctx.beginPath();
  let drawn = 0;
  const corners = [
    [x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y],
  ];
  ctx.moveTo(corners[0][0], corners[0][1]);
  for (let i = 1; i < corners.length; i++) {
    const segLen = Math.hypot(corners[i][0] - corners[i - 1][0], corners[i][1] - corners[i - 1][1]);
    if (drawn + segLen <= target) {
      ctx.lineTo(corners[i][0], corners[i][1]);
      drawn += segLen;
    } else {
      const frac = (target - drawn) / segLen;
      ctx.lineTo(
        lerp(corners[i - 1][0], corners[i][0], frac),
        lerp(corners[i - 1][1], corners[i][1], frac),
      );
      break;
    }
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Draw an animated beam (dashed line with flowing dots) from point A to point B.
 * Used for unpooling: pooled value → switch token → winning cell.
 */
export function drawBeam(ctx, ax, ay, bx, by, opts = {}) {
  const {
    t = 0, color = ACCENT, width = 5, alpha = 1, progress = 1,
    dash = [12, 10], flowDots = true, dotCount = 3, dotSize = 7,
  } = opts;
  if (alpha <= 0.001 || progress <= 0) return;
  const p = clamp(progress);
  const ex = lerp(ax, bx, p);
  const ey = lerp(ay, by, p);

  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.setLineDash(dash);
  ctx.lineDashOffset = -t * 40; // animate dash march
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Flowing dots along the beam
  if (flowDots && p > 0.1) {
    for (let i = 0; i < dotCount; i++) {
      const frac = ((t * 0.8 + i / dotCount) % 1 + 1) % 1;
      if (frac > p) continue;
      const dx = lerp(ax, bx, frac);
      const dy = lerp(ay, by, frac);
      const fade = Math.sin(Math.PI * clamp(frac / Math.max(p, 0.01)));
      circle(ctx, dx, dy, dotSize, { fill: color, alpha: alpha * (0.3 + 0.7 * fade) });
    }
  }
}

/**
 * Draw a small "blur cloud" — scattered semi-transparent dots representing
 * a random/blurred unpool destination.
 */
export function drawBlurCloud(ctx, cx, cy, radius, opts = {}) {
  const { alpha = 1, color = BLUR_COL, count = 12, seed = 0 } = opts;
  if (alpha <= 0.001) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  // Deterministic scatter using angle offsets
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + seed * 0.7;
    const r = radius * (0.3 + 0.7 * ((i * 37 + seed * 13) % 10) / 10);
    const dx = cx + Math.cos(angle) * r;
    const dy = cy + Math.sin(angle) * r;
    circle(ctx, dx, dy, 8 + (i % 3) * 3, { fill: withAlpha(color, 0.18 + (i % 4) * 0.06) });
  }
  ctx.restore();
}

/** Draw a downward arrow from the 4×4 grid to the pooled 2×2 grid. */
export function drawPoolArrow(ctx, x, y0, y1, opts = {}) {
  const { alpha = 1, color = PALETTE.muted, progress = 1, label = null } = opts;
  if (alpha <= 0.001 || progress <= 0) return;
  const p = clamp(progress);
  const ey = lerp(y0, y1, p);
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(x, y0);
  ctx.lineTo(x, ey - 14);
  ctx.stroke();
  ctx.setLineDash([]);
  // Arrowhead
  if (p > 0.85) {
    ctx.beginPath();
    ctx.moveTo(x, ey);
    ctx.lineTo(x - 10, ey - 18);
    ctx.lineTo(x + 10, ey - 18);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.restore();
  if (label && p > 0.5) {
    text(ctx, label, x + 20, (y0 + y1) / 2, {
      size: 26, weight: 700, family: 'mono', color,
      align: 'left', baseline: 'middle', alpha: alpha * (p - 0.5) * 2,
    });
  }
}
