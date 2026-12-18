// Small data-plot helper: axes, ticks, curves with progress, dots and guides.

import { PALETTE, color } from './tokens.js';
import { clamp, lerp } from './motion.js';
import { text } from './type.js';
import { arrow, circle, dot, line, pointAlong, polyline } from './draw2d.js';

function defaultTick(value) {
  return Math.abs(value - Math.round(value)) < 1e-9 ? String(Math.round(value)) : String(+value.toFixed(2));
}

/**
 * Create a plot bound to ctx. Data coordinates map through plot.X(v) and plot.Y(v).
 *   const plot = makePlot(ctx, { x, y, w, h, xmin, xmax, ymin, ymax, accent });
 *   plot.axes({...}); plot.curve(fn, { progress }); plot.dot(...); plot.vline(...)
 * plot.axes({...}) draws grid + axes + ticks.
 * plot.curve(fnOrPoints, {progress}) draws a curve on by progress.
 */
export function makePlot(ctx, { x = 120, y = 420, w = 840, h = 560, xmin = 0, xmax = 1, ymin = 0, ymax = 1, xlabel = '', ylabel = '', xticks = null, yticks = null, accent = 'indigo', xFmt = defaultTick, yFmt = defaultTick } = {}) {
  const ac = color(accent);
  const X = (value) => x + ((value - xmin) / (xmax - xmin)) * w;
  const Y = (value) => y + h - ((value - ymin) / (ymax - ymin)) * h;
  const plot = { x, y, w, h, xmin, xmax, ymin, ymax, X, Y, accent: ac };

  plot.axes = ({ grid = true, color: lineColor = PALETTE.ink, alpha = 1, labels = true, ticks = true, xLabel = xlabel, yLabel = ylabel, gridColor = PALETTE.hairline } = {}) => {
    const xTicks = xticks || [xmin, (xmin + xmax) / 2, xmax];
    const yTicks = yticks || [ymin, (ymin + ymax) / 2, ymax];
    ctx.save();
    ctx.globalAlpha *= clamp(alpha);
    if (grid) {
      xTicks.forEach((v) => line(ctx, X(v), y, X(v), y + h, { color: gridColor, width: 2, dash: [2, 10], alpha: 0.9 }));
      yTicks.forEach((v) => line(ctx, x, Y(v), x + w, Y(v), { color: gridColor, width: 2, dash: [2, 10], alpha: 0.9 }));
    }
    arrow(ctx, x - 10, y + h, x + w + 30, y + h, { color: lineColor, width: 4, head: 20, alpha: 0.85 });
    arrow(ctx, x, y + h + 10, x, y - 26, { color: lineColor, width: 4, head: 20, alpha: 0.85 });
    if (ticks) {
      xTicks.forEach((v) => {
        line(ctx, X(v), y + h, X(v), y + h + 12, { color: lineColor, width: 3, alpha: 0.7 });
        if (labels) text(ctx, xFmt(v), X(v), y + h + 42, { size: 26, weight: 600, family: 'mono', color: PALETTE.muted, align: 'center' });
      });
      yTicks.forEach((v) => {
        line(ctx, x - 12, Y(v), x, Y(v), { color: lineColor, width: 3, alpha: 0.7 });
        if (labels) text(ctx, yFmt(v), x - 22, Y(v) + 2, { size: 26, weight: 600, family: 'mono', color: PALETTE.muted, align: 'right', baseline: 'middle' });
      });
    }
    if (labels && xLabel) text(ctx, xLabel, x + w / 2, y + h + 86, { size: 28, weight: 600, family: 'body', color: PALETTE.inkSoft, align: 'center' });
    if (labels && yLabel) {
      ctx.save();
      ctx.translate(x - 82, y + h / 2);
      ctx.rotate(-Math.PI / 2);
      text(ctx, yLabel, 0, 0, { size: 28, weight: 600, family: 'body', color: PALETTE.inkSoft, align: 'center' });
      ctx.restore();
    }
    ctx.restore();
  };

  plot.curve = (fnOrPoints, opts = {}) => {
    const { x0 = xmin, x1 = xmax, steps = 120, color: curveColor = ac, width = 7, dash = null, alpha = 1, progress = 1, tip = false, tipColor = null, fill = null } = opts;
    let points = [];
    if (typeof fnOrPoints === 'function') {
      for (let i = 0; i <= steps; i++) {
        const xv = lerp(x0, x1, i / steps);
        points.push([X(xv), Y(fnOrPoints(xv))]);
      }
    } else {
      points = fnOrPoints.map(([a, b]) => [X(a), Y(b)]);
    }
    if (fill && points.length > 1) {
      const baseY = Y(clamp(0, ymin, ymax));
      ctx.save();
      ctx.globalAlpha *= clamp(alpha) * 0.42;
      ctx.beginPath();
      ctx.moveTo(points[0][0], baseY);
      ctx.lineTo(points[0][0], points[0][1]);
      points.slice(1).forEach(([px, py]) => ctx.lineTo(px, py));
      ctx.lineTo(points[points.length - 1][0], baseY);
      ctx.closePath();
      ctx.fillStyle = color(fill);
      ctx.fill();
      ctx.restore();
    }
    const end = polyline(ctx, points, { color: curveColor, width, dash, alpha, progress });
    if (tip && progress > 0.02) {
      const along = pointAlong(points, clamp(progress));
      dot(ctx, along[0], along[1], width * 1.5, tipColor || curveColor, { stroke: PALETTE.white, width: 4, alpha });
    }
    return end;
  };

  plot.dot = (xv, yv, { r = 10, color: dotColor = ac, alpha = 1, stroke = PALETTE.white, strokeWidth = 4, label = '', dx = 0, dy = -20, labelColor = PALETTE.ink, labelSize = 28, weight = 700, align = 'center' } = {}) => {
    circle(ctx, X(xv), Y(yv), r, { fill: dotColor, stroke, width: strokeWidth, alpha });
    if (label) text(ctx, label, X(xv) + dx, Y(yv) + dy, { size: labelSize, weight, family: 'body', color: labelColor, align, alpha });
  };

  plot.vline = (xv, opts = {}) => line(ctx, X(xv), Y(opts.y0 ?? ymin), X(xv), Y(opts.y1 ?? ymax), { color: opts.color || ac, width: opts.width || 4, dash: opts.dash || [10, 10], alpha: opts.alpha ?? 0.7 });
  plot.hline = (yv, opts = {}) => line(ctx, X(opts.x0 ?? xmin), Y(yv), X(opts.x1 ?? xmax), Y(yv), { color: opts.color || ac, width: opts.width || 4, dash: opts.dash || [10, 10], alpha: opts.alpha ?? 0.7 });
  plot.line = (x1, y1, x2, y2, opts = {}) => line(ctx, X(x1), Y(y1), X(x2), Y(y2), { color: opts.color || ac, width: opts.width || 5, dash: opts.dash || null, alpha: opts.alpha ?? 1 });
  plot.arrow = (x1, y1, x2, y2, opts = {}) => arrow(ctx, X(x1), Y(y1), X(x2), Y(y2), { color: opts.color || ac, ...opts });
  plot.label = (xv, yv, str, opts = {}) => text(ctx, str, X(xv) + (opts.dx || 0), Y(yv) + (opts.dy || 0), { size: opts.size || 28, weight: opts.weight || 700, family: opts.family || 'body', color: opts.color || PALETTE.ink, align: opts.align || 'center', alpha: opts.alpha ?? 1 });
  return plot;
}
