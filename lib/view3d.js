// Orbit/perspective camera and 3D primitives. World axes: x right, y up, z toward camera.

import { PALETTE, color, shade } from './tokens.js';
import { clamp, lerp } from './motion.js';
import { text } from './type.js';
import { arrow, arrowHead, circle, polyline } from './draw2d.js';
import { pill } from './shapes.js';

/**
 * Orbit/perspective camera for the 1080×1920 stage.
 * project([x, y, z]) → { x, y, z (depth), k (perspective factor), visible, scale (px per world unit) }.
 */
export class View3D {
  constructor(cfg = {}) {
    Object.assign(this, { cx: 540, cy: 880, scale: 220, yaw: -0.62, pitch: 0.42, dist: 9, roll: 0 }, cfg);
  }

  set(cfg = {}) {
    Object.assign(this, cfg);
    return this;
  }

  project([x, y, z]) {
    const cosYaw = Math.cos(this.yaw), sinYaw = Math.sin(this.yaw);
    const cosPitch = Math.cos(this.pitch), sinPitch = Math.sin(this.pitch);
    const x1 = x * cosYaw + z * sinYaw;
    const z1 = -x * sinYaw + z * cosYaw;
    const y2 = y * cosPitch - z1 * sinPitch;
    const z2 = y * sinPitch + z1 * cosPitch;
    const depth = this.dist - z2;
    if (depth <= 0.05) return { x: 0, y: 0, z: depth, k: 0, visible: false, scale: 0 };
    const k = this.dist / depth;
    let sx = x1 * this.scale * k;
    let sy = -y2 * this.scale * k;
    if (this.roll) {
      const cosRoll = Math.cos(this.roll), sinRoll = Math.sin(this.roll);
      [sx, sy] = [sx * cosRoll - sy * sinRoll, sx * sinRoll + sy * cosRoll];
    }
    return { x: this.cx + sx, y: this.cy + sy, z: depth, k, visible: true, scale: this.scale * k };
  }

  line(ctx, a, b, { color: col = PALETTE.ink, width = 4, alpha = 1, dash = null, progress = 1, cap = 'round' } = {}) {
    const A = this.project(a), B = this.project(b);
    if (!A.visible || !B.visible) return;
    polyline(ctx, [[A.x, A.y], [B.x, B.y]], { color: col, width, alpha, dash, progress, cap });
  }

  /** 3D polyline. opts: color, width, alpha, dash, progress, closed, fill. */
  path(ctx, points, opts = {}) {
    const flat = points.map((p) => this.project(p)).filter((p) => p.visible).map((p) => [p.x, p.y]);
    if (flat.length < 2) return;
    if (opts.closed && opts.fill) {
      ctx.save();
      ctx.globalAlpha *= clamp(opts.alpha ?? 1);
      ctx.beginPath();
      ctx.moveTo(flat[0][0], flat[0][1]);
      flat.slice(1).forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.closePath();
      ctx.fillStyle = color(opts.fill);
      ctx.fill();
      ctx.restore();
    }
    polyline(ctx, flat, { ...opts, fill: null });
  }

  poly(ctx, points, opts = {}) {
    return this.path(ctx, points, { ...opts, closed: true });
  }

  arrow(ctx, a, b, { color: col = PALETTE.ink, width = 5, head = 22, alpha = 1, dash = null, progress = 1, label = '', labelColor = null, labelSize = 28, labelDx = 0, labelDy = -18, labelFamily = 'body', doubleHead = false } = {}) {
    const A = this.project(a), B = this.project(b);
    if (!A.visible || !B.visible) return;
    const tip = lerp(0, 1, clamp(progress));
    const end = arrow(ctx, A.x, A.y, B.x, B.y, { color: col, width, head, alpha, dash, progress, doubleHead });
    if (label) {
      text(ctx, label, lerp(A.x, B.x, tip) + labelDx, lerp(A.y, B.y, tip) + labelDy, {
        size: labelSize, weight: 700, family: labelFamily, color: labelColor || color(col), align: 'center', baseline: 'middle', alpha,
      });
    }
    return end;
  }

  point(ctx, p, { r = 8, color: col = PALETTE.ink, stroke = null, strokeWidth = 3, alpha = 1 } = {}) {
    const P = this.project(p);
    if (!P.visible) return;
    circle(ctx, P.x, P.y, Math.max(2, r * P.k), { fill: col, stroke, width: strokeWidth, alpha });
  }

  label(ctx, str, p, { dx = 0, dy = -20, size = 30, color: col = PALETTE.ink, weight = 700, family = 'body', alpha = 1, align = 'center', bg = null, padX = 14, padY = 8 } = {}) {
    const P = this.project(p);
    if (!P.visible) return null;
    const x = P.x + dx, y = P.y + dy;
    if (bg) return pill(ctx, str, x, y - (size + padY * 2) / 2, { bg, fg: col, size, weight, family, padX, padY, align, alpha });
    return text(ctx, str, x, y, { size, weight, family, color: col, align, baseline: 'middle', alpha });
  }

  /** Perspective grid on a plane: 'xz' at y=at (a=x range, b=z range), 'xy' at z=at, 'yz' at x=at. */
  grid(ctx, { plane = 'xz', at = 0, a = [-2, 2], b = [-2, 2], step = 1, color: col = PALETTE.ink, alpha = 0.3, width = 2, dash = null } = {}) {
    const axisValues = (bounds) => {
      const values = [];
      const count = Math.max(1, Math.round((bounds[1] - bounds[0]) / step));
      for (let i = 0; i <= count; i++) values.push(bounds[0] + ((bounds[1] - bounds[0]) * i) / count);
      return values;
    };
    const first = axisValues(a), second = axisValues(b);
    const toWorld = (u, v) => {
      if (plane === 'xz') return [u, at, v];
      if (plane === 'xy') return [u, v, at];
      return [at, u, v];
    };
    for (const v of second) this.line(ctx, toWorld(a[0], v), toWorld(a[1], v), { color: col, alpha, width, dash });
    for (const u of first) this.line(ctx, toWorld(u, b[0]), toWorld(u, b[1]), { color: col, alpha, width, dash });
  }

  axes(ctx, { origin = [0, 0, 0], x = 2.4, y = 1.8, z = 2.4, labels = ['x', 'y', 'z'], color: col = PALETTE.ink, width = 4, head = 20, alpha = 0.8, labelSize = 30 } = {}) {
    const [ox, oy, oz] = origin;
    this.arrow(ctx, origin, [ox + x, oy, oz], { color: col, width, head, alpha, label: labels[0], labelDy: 26, labelSize });
    this.arrow(ctx, origin, [ox, oy + y, oz], { color: col, width, head, alpha, label: labels[1], labelDx: -24, labelDy: 0, labelSize });
    this.arrow(ctx, origin, [ox, oy, oz + z], { color: col, width, head, alpha, label: labels[2], labelDx: 32, labelDy: 12, labelSize });
  }

  ring(ctx, { cx = 0, cy = 0, cz = 0, r = 1, plane = 'xz', color: col = PALETTE.ink, width = 3, dash = null, alpha = 0.7, a0 = 0, a1 = Math.PI * 2, steps = 72, fill = null } = {}) {
    const points = [];
    for (let i = 0; i <= steps; i++) {
      const angle = lerp(a0, a1, i / steps);
      if (plane === 'xz') points.push([cx + Math.cos(angle) * r, cy, cz + Math.sin(angle) * r]);
      else if (plane === 'xy') points.push([cx + Math.cos(angle) * r, cy + Math.sin(angle) * r, cz]);
      else points.push([cx, cy + Math.cos(angle) * r, cz + Math.sin(angle) * r]);
    }
    return this.path(ctx, points, { color: col, width, dash, alpha, fill, closed: !!fill });
  }

  curve(ctx, fn, t0 = 0, t1 = 1, opts = {}) {
    const steps = opts.steps || 64;
    const points = [];
    for (let i = 0; i <= steps; i++) points.push(fn(lerp(t0, t1, i / steps)));
    return this.path(ctx, points, opts);
  }

  /**
   * Cuboid centred at (x, y, z), painter-sorted by face depth.
   * Options: w, h, d, fill, stroke, strokeWidth, alpha, wire, shade.
   */
  box(ctx, { x = 0, y = 0, z = 0, w = 1, h = 1, d = 1, fill = PALETTE.indigo, stroke = null, strokeWidth = 2.5, alpha = 1, wire = false, shade: doShade = true } = {}) {
    const hx = w / 2, hy = h / 2, hz = d / 2;
    const corners = [
      [x - hx, y - hy, z - hz], [x + hx, y - hy, z - hz], [x + hx, y + hy, z - hz], [x - hx, y + hy, z - hz],
      [x - hx, y - hy, z + hz], [x + hx, y - hy, z + hz], [x + hx, y + hy, z + hz], [x - hx, y + hy, z + hz],
    ];
    const projected = corners.map((p) => this.project(p));
    if (projected.some((p) => !p.visible)) return null;
    const faces = [
      { idx: [3, 2, 6, 7], amt: 0.36 },
      { idx: [0, 1, 5, 4], amt: -0.2 },
      { idx: [4, 5, 6, 7], amt: 0.12 },
      { idx: [1, 0, 3, 2], amt: -0.1 },
      { idx: [5, 1, 2, 6], amt: -0.03 },
      { idx: [0, 4, 7, 3], amt: -0.18 },
    ];
    const ordered = faces
      .map((face) => ({ ...face, depth: face.idx.reduce((sum, i) => sum + projected[i].z, 0) / 4 }))
      .sort((a, b) => b.depth - a.depth);
    ctx.save();
    ctx.globalAlpha *= clamp(alpha);
    for (const face of ordered) {
      const flat = face.idx.map((i) => [projected[i].x, projected[i].y]);
      ctx.beginPath();
      ctx.moveTo(flat[0][0], flat[0][1]);
      flat.slice(1).forEach(([px, py]) => ctx.lineTo(px, py));
      ctx.closePath();
      if (!wire && fill) {
        ctx.fillStyle = color(doShade ? shade(fill, face.amt) : fill);
        ctx.fill();
      }
      if (stroke || wire) {
        ctx.lineJoin = 'round';
        ctx.lineWidth = strokeWidth;
        ctx.strokeStyle = color(stroke || (wire ? fill : PALETTE.ink));
        ctx.stroke();
      }
    }
    ctx.restore();
    return { corners: projected };
  }
}

export function view3d(cfg) {
  return new View3D(cfg);
}

export { arrowHead };
