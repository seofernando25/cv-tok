// 2D drawing primitives: arrows, curves, flow dots, grids and matrices.

import { PALETTE, color, soft, mix, withAlpha } from './tokens.js';
import { clamp, lerp } from './motion.js';
import { text } from './type.js';
import { fillRound } from './shapes.js';

export function line(ctx, x1, y1, x2, y2, { color: col = PALETTE.ink, width = 4, alpha = 1, dash = null, cap = 'round' } = {}) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  if (dash) ctx.setLineDash(dash);
  ctx.lineCap = cap;
  ctx.lineWidth = width;
  ctx.strokeStyle = color(col);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

export function circle(ctx, x, y, r, { fill = null, stroke = null, width = 3, alpha = 1, dash = null } = {}) {
  if (r <= 0) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = color(fill);
    ctx.fill();
  }
  if (stroke) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color(stroke);
    ctx.stroke();
  }
  ctx.restore();
}

export function dot(ctx, x, y, r = 9, fill = PALETTE.ink, opts = {}) {
  circle(ctx, x, y, r, { fill, ...opts });
}

/** Fill and stroke a closed polygon from [x, y] points. */
export function polygon(ctx, points, { fill = null, stroke = null, width = 3, alpha = 1, dash = null } = {}) {
  if (!points.length) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  points.slice(1).forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = color(fill);
    ctx.fill();
  }
  if (stroke) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = width;
    ctx.strokeStyle = color(stroke);
    ctx.stroke();
  }
  ctx.restore();
}

/** Rounded rectangle shorthand that returns its own rect. */
export function box2d(ctx, x, y, w, h, { radius = 24, fill = PALETTE.white, stroke = null, strokeWidth = 3, alpha = 1, shadow = null } = {}) {
  fillRound(ctx, x, y, w, h, radius, fill, { stroke, strokeWidth, alpha, shadow });
  return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 };
}

/** Cumulative arc lengths for a polyline of [x, y] points. */
export function cumulative(points) {
  const totals = [0];
  for (let i = 1; i < points.length; i++) {
    totals.push(totals[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  return totals;
}

/** Point at fraction (0..1) of arc length along a polyline. */
export function pointAlong(points, fraction) {
  if (!points.length) return [0, 0];
  if (points.length === 1) return points[0];
  const totals = cumulative(points);
  const total = totals[totals.length - 1] || 1;
  const target = clamp(fraction) * total;
  let index = 1;
  while (index < points.length - 1 && totals[index] < target) index++;
  const segmentLength = totals[index] - totals[index - 1] || 1;
  const local = (target - totals[index - 1]) / segmentLength;
  return [lerp(points[index - 1][0], points[index][0], local), lerp(points[index - 1][1], points[index][1], local)];
}

/**
 * Draw a polyline of [x, y] points. progress draws it on by arc length.
 * opts: color, width, alpha, dash, progress, closed, cap, join, fill (closed only).
 */
export function polyline(ctx, points, opts = {}) {
  if (!points || points.length < 2) return points && points[0];
  const { color: col = PALETTE.ink, width = 4, alpha = 1, dash = null, progress = 1, closed = false, cap = 'round', join = 'round', fill = null } = opts;
  const p = clamp(progress);
  if (p <= 0) return points[0];
  let drawPoints = points;
  if (p < 1) {
    const totals = cumulative(points);
    const total = totals[totals.length - 1] || 1;
    const target = total * p;
    drawPoints = [points[0]];
    for (let i = 1; i < points.length; i++) {
      if (totals[i] <= target) drawPoints.push(points[i]);
      else {
        const local = (target - totals[i - 1]) / (totals[i] - totals[i - 1] || 1);
        drawPoints.push([lerp(points[i - 1][0], points[i][0], local), lerp(points[i - 1][1], points[i][1], local)]);
        break;
      }
    }
  }
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  if (dash) ctx.setLineDash(dash);
  ctx.lineCap = cap;
  ctx.lineJoin = join;
  ctx.beginPath();
  ctx.moveTo(drawPoints[0][0], drawPoints[0][1]);
  drawPoints.slice(1).forEach(([x, y]) => ctx.lineTo(x, y));
  if (closed && p >= 1) ctx.closePath();
  if (fill && closed && p >= 1) {
    ctx.fillStyle = color(fill);
    ctx.fill();
  }
  if (width > 0) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color(col);
    ctx.stroke();
  }
  ctx.restore();
  return drawPoints[drawPoints.length - 1];
}

/** Sample a quadratic (3 points) or cubic (4 points) Bezier into a polyline. */
export function sampleBezier(points, steps = 48, progress = 1) {
  const cubic = points.length === 4;
  const p = clamp(progress);
  const count = Math.max(1, Math.ceil(steps * p));
  const flat = [];
  for (let i = 0; i <= count; i++) {
    const t = (i / steps) * p;
    const u = 1 - t;
    if (cubic) {
      flat.push([
        u * u * u * points[0][0] + 3 * u * u * t * points[1][0] + 3 * u * t * t * points[2][0] + t * t * t * points[3][0],
        u * u * u * points[0][1] + 3 * u * u * t * points[1][1] + 3 * u * t * t * points[2][1] + t * t * t * points[3][1],
      ]);
    } else {
      flat.push([
        u * u * points[0][0] + 2 * u * t * points[1][0] + t * t * points[2][0],
        u * u * points[0][1] + 2 * u * t * points[1][1] + t * t * points[2][1],
      ]);
    }
  }
  return flat;
}

/** Draw a triangle arrow head from `from` to `to` (screen points). */
export function arrowHead(ctx, from, to, { size = 22, color: headColor = PALETTE.ink, alpha = 1 } = {}) {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const left = angle + Math.PI - 0.42;
  const right = angle + Math.PI + 0.42;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.fillStyle = color(headColor);
  ctx.beginPath();
  ctx.moveTo(to[0], to[1]);
  ctx.lineTo(to[0] + Math.cos(left) * size, to[1] + Math.sin(left) * size);
  ctx.lineTo(to[0] + Math.cos(angle) * size * 0.72, to[1] + Math.sin(angle) * size * 0.72);
  ctx.lineTo(to[0] + Math.cos(right) * size, to[1] + Math.sin(right) * size);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  return angle;
}

/** Bezier curve with optional arrow head. pts = [[x0,y0],[c1x,c1y],[c2x,c2y],[x1,y1]]. */
export function bezier(ctx, points, opts = {}) {
  const flat = sampleBezier(points, opts.steps || 48, clamp(opts.progress ?? 1));
  const end = polyline(ctx, flat, { ...opts, progress: 1 });
  if (opts.head && (opts.progress ?? 1) > 0.05 && flat.length > 1) {
    arrowHead(ctx, flat[flat.length - 2], flat[flat.length - 1], { size: opts.head, color: opts.color || PALETTE.ink, alpha: opts.alpha ?? 1 });
  }
  return end;
}

/**
 * 2D arrow. Options: color, width, head, alpha, dash, progress, curve (bend px),
 * doubleHead. Returns { x, y, angle } of the tip.
 */
export function arrow(ctx, x1, y1, x2, y2, opts = {}) {
  const { color: col = PALETTE.ink, width = 6, head = 26, alpha = 1, progress = 1, dash = null, curve = 0, doubleHead = false } = opts;
  const p = clamp(progress);
  if (p <= 0.001) return { x: x1, y: y1, angle: 0 };
  let points;
  if (curve) {
    const midX = (x1 + x2) / 2 - (y2 - y1) * curve;
    const midY = (y1 + y2) / 2 + (x2 - x1) * curve;
    const steps = 28;
    points = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      points.push([u * u * x1 + 2 * u * t * midX + t * t * x2, u * u * y1 + 2 * u * t * midY + t * t * y2]);
    }
  } else {
    points = [[x1, y1], [x2, y2]];
  }
  const totals = cumulative(points);
  const target = (totals[totals.length - 1] || 1) * p;
  const drawn = [points[0]];
  for (let i = 1; i < points.length; i++) {
    if (totals[i] <= target) drawn.push(points[i]);
    else {
      const local = (target - totals[i - 1]) / (totals[i] - totals[i - 1] || 1);
      drawn.push([lerp(points[i - 1][0], points[i][0], local), lerp(points[i - 1][1], points[i][1], local)]);
      break;
    }
  }
  const tip = drawn[drawn.length - 1];
  const beforeTip = drawn[Math.max(0, drawn.length - 2)];
  const angle = Math.atan2(tip[1] - beforeTip[1], tip[0] - beforeTip[0]);
  const shorten = Math.min(head * 0.7, target * 0.5);
  const lineEnd = [tip[0] - Math.cos(angle) * shorten, tip[1] - Math.sin(angle) * shorten];
  const shaft = drawn.slice(0, -1).concat([lineEnd]);
  if (shaft.length < 2) shaft.push([lerp(x1, tip[0], 0.1), lerp(y1, tip[1], 0.1)]);
  polyline(ctx, shaft, { color: col, width, alpha, dash, progress: 1 });
  arrowHead(ctx, beforeTip, tip, { size: head, color: col, alpha });
  if (doubleHead) arrowHead(ctx, drawn[1] || points[1], points[0], { size: head, color: col, alpha });
  return { x: tip[0], y: tip[1], angle };
}

/** Circular arc; angles in radians (0 = right, positive = clockwise on screen). */
export function arc(ctx, cx, cy, r, startAngle, endAngle, { color: col = PALETTE.ink, width = 4, alpha = 1, dash = null, head = 0, progress = 1 } = {}) {
  const p = clamp(progress);
  if (p <= 0 || r <= 0) return;
  const end = lerp(startAngle, endAngle, p);
  const steps = Math.max(2, Math.ceil(Math.abs(end - startAngle) / 0.08));
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const angle = lerp(startAngle, end, i / steps);
    points.push([cx + Math.cos(angle) * r, cy + Math.sin(angle) * r]);
  }
  polyline(ctx, points, { color: col, width, alpha, dash, progress: 1 });
  if (head) arrowHead(ctx, points[points.length - 2], points[points.length - 1], { size: head, color: col, alpha });
}

/** Dots flowing along a polyline. t in seconds, speed in loops per second. */
export function flow(ctx, points, { t = 0, count = 8, color: flowColor = PALETTE.white, size = 9, speed = 0.35, alpha = 1, min = 0, max = 1, phase = 0 } = {}) {
  for (let i = 0; i < count; i++) {
    const fraction = (((t * speed + phase + i / count) % 1) + 1) % 1;
    const [x, y] = pointAlong(points, lerp(min, max, fraction));
    const fade = Math.sin(Math.PI * clamp(fraction * 1.05));
    dot(ctx, x, y, size, flowColor, { alpha: alpha * (0.35 + 0.65 * fade) });
  }
}

/** Build a regular grid for matrices / feature maps. */
export function makeGrid({ x, y, w, h, cols = 4, rows = 4, gap = 12 }) {
  const cw = (w - gap * (cols - 1)) / cols;
  const ch = (h - gap * (rows - 1)) / rows;
  const cell = (col, row) => {
    const left = x + col * (cw + gap);
    const top = y + row * (ch + gap);
    return { x: left, y: top, w: cw, h: ch, cx: left + cw / 2, cy: top + ch / 2 };
  };
  const forEach = (fn) => {
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) fn(col, row, cell(col, row));
  };
  return { x, y, w, h, cols, rows, gap, cw, ch, cell, forEach };
}

/**
 * Numeric or text matrix with rounded cells and a heat tint.
 * Returns { w, h, rect(row, col), grid }.
 */
export function drawMatrix(ctx, x, y, { values, cell = 68, gap = 10, accent = 'indigo', radius = 14, alpha = 1, appear = 1, showValues = true, fontSize = null, fill = null, textColor = null, fmtFn = (v) => String(v) } = {}) {
  const rows = values.length;
  const cols = values[0]?.length || 0;
  const ac = color(accent);
  const flat = values.flat();
  const numeric = flat.length > 0 && flat.every((v) => typeof v === 'number');
  const min = numeric ? Math.min(...flat) : 0;
  const max = numeric ? Math.max(...flat) : 1;
  const grid = makeGrid({ x, y, w: cols * cell + (cols - 1) * gap, h: rows * cell + (rows - 1) * gap, cols, rows, gap });
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const visible = clamp(appear) * alpha;
      if (visible <= 0.001) continue;
      const rect = grid.cell(col, row);
      const value = values[row][col];
      const norm = numeric ? (value - min) / (max - min || 1) : 0.25;
      const bg = fill || (numeric ? mix(soft(ac, 0.92), ac, norm) : soft(ac, 0.86));
      ctx.save();
      ctx.globalAlpha *= visible;
      fillRound(ctx, rect.x, rect.y, cell, cell, radius, bg, { stroke: withAlpha(ac, 0.22), strokeWidth: 2 });
      if (showValues) {
        const size = fontSize || Math.max(16, Math.round(cell * 0.34));
        const fg = textColor || (numeric && norm > 0.56 ? PALETTE.white : PALETTE.ink);
        text(ctx, fmtFn(value), rect.cx, rect.cy + 2, { size, weight: 700, family: 'mono', color: fg, align: 'center', baseline: 'middle' });
      }
      ctx.restore();
    }
  }
  return { w: grid.w, h: grid.h, rect: (row, col) => grid.cell(col, row), grid };
}
