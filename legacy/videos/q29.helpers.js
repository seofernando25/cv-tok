// Q29 local helpers: glass tensor slabs, the ⊕ add node, conv sheets and the 1×1 projection bridge.
// Everything here is deterministic drawing code on the shared 1080×1920 logical canvas.

import {
  PALETTE, soft, shade, withAlpha, clamp, easeOutBack, measureText, text, fillRound, strokeRound,
  circle, line, dot, polygon, polyline, flow,
} from '../lib/kit.js';

export const VIOLET = PALETTE.violet;
export const AMBER = PALETTE.amber;

/**
 * Glass tensor slab centred at (cx, cy): front face + top + right side faces.
 * `label` is drawn inside the front face; `tagText`/`tagText2` render as a small mono tag
 * above or below the slab (crossfading by `tagMix`), which keeps shape labels >= 26 px
 * even when the slab itself is small.
 */
export function glassSlab(ctx, cx, cy, w, h, opts = {}) {
  const {
    fill = VIOLET, alpha = 1, label = '', labelSize = 34, labelColor = PALETTE.white,
    depth = 15, radius = 16, scale = 1, dashed = false,
    tagText = '', tagText2 = '', tagMix = 0, tagAlpha = 1, tagSide = 'above', tagColor = PALETTE.inkSoft,
  } = opts;
  const ww = w * scale;
  const hh = h * scale;
  if (alpha <= 0.001 || ww <= 2 || hh <= 2) return;
  const dx = depth * 0.85;
  const dy = -depth * 0.7;
  const x0 = cx - ww / 2;
  const y0 = cy - hh / 2;
  const x1 = cx + ww / 2;
  const y1 = cy + hh / 2;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  polygon(ctx, [[x1, y0], [x1 + dx, y0 + dy], [x1 + dx, y1 + dy], [x1, y1]], { fill: shade(fill, -0.24) });
  polygon(ctx, [[x0, y0], [x0 + dx, y0 + dy], [x1 + dx, y0 + dy], [x1, y0]], { fill: shade(fill, 0.3) });
  fillRound(ctx, x0, y0, ww, hh, radius, fill, {
    stroke: withAlpha(PALETTE.white, 0.4),
    strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.18)', blur: 22, y: 10 },
  });
  if (dashed) strokeRound(ctx, x0 - 9, y0 - 9, ww + 18, hh + 18, radius + 9, PALETTE.red, 4, { dash: [12, 9] });
  if (label) {
    text(ctx, label, cx, cy, {
      size: labelSize * scale, weight: 800, family: 'display', color: labelColor, align: 'center', baseline: 'middle',
    });
  }
  if (tagText || tagText2) {
    const size = 26;
    const style = { size, weight: 700, family: 'mono' };
    const wMax = Math.max(measureText(ctx, tagText || ' ', style), measureText(ctx, tagText2 || ' ', style));
    const tagY = tagSide === 'above' ? y0 + dy - 32 : y1 + 34;
    const bw = wMax + 24;
    const bh = 42;
    ctx.save();
    ctx.globalAlpha *= clamp(tagAlpha);
    fillRound(ctx, cx - bw / 2, tagY - bh / 2, bw, bh, 13, withAlpha(PALETTE.paper, 0.94), {
      stroke: withAlpha(PALETTE.hairline, 0.95), strokeWidth: 2,
    });
    if (tagText) {
      text(ctx, tagText, cx, tagY, { ...style, color: tagColor, align: 'center', baseline: 'middle', alpha: 1 - clamp(tagMix) });
    }
    if (tagText2) {
      text(ctx, tagText2, cx, tagY, { ...style, color: tagColor, align: 'center', baseline: 'middle', alpha: clamp(tagMix) });
    }
    ctx.restore();
  }
  ctx.restore();
}

/** The element-wise add node ⊕, with optional green glow, shake and red cross-out. */
export function oplusNode(ctx, cx, cy, r, opts = {}) {
  const { alpha = 1, glow = 0, col = PALETTE.ink, shake = 0, t = 0 } = opts;
  const sx = shake ? Math.sin(t * 47) * shake : 0;
  const sy = shake ? Math.cos(t * 41) * shake * 0.6 : 0;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.translate(sx, sy);
  if (glow > 0.001) {
    circle(ctx, cx, cy, r + 12 + glow * 16, { fill: withAlpha(PALETTE.green, 0.08 + 0.14 * glow) });
    circle(ctx, cx, cy, r + 5 + glow * 7, { stroke: withAlpha(PALETTE.green, 0.55 * glow), width: 4 });
  }
  circle(ctx, cx, cy, r, { fill: PALETTE.white, stroke: col, width: 5 });
  const a = r * 0.44;
  line(ctx, cx - a, cy, cx + a, cy, { color: col, width: 6 });
  line(ctx, cx, cy - a, cx, cy + a, { color: col, width: 6 });
  ctx.restore();
}

/** A 3×3 conv sheet sitting on a wire, with a stencil dot grid and a label above. */
export function convSheet(ctx, cx, cy, w, h, opts = {}) {
  const { label = '3×3 conv', alpha = 1, appear = 1, col = VIOLET } = opts;
  if (alpha <= 0.001) return;
  const s = 0.55 + 0.45 * clamp(appear);
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  fillRound(ctx, -w / 2, -h / 2, w, h, 14, soft(col, 0.8), {
    stroke: withAlpha(col, 0.55),
    strokeWidth: 3,
    shadow: { color: 'rgba(21,22,28,0.10)', blur: 16, y: 8 },
  });
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      dot(ctx, -w * 0.27 + c * w * 0.27, -h * 0.3 + r * h * 0.3, 5, withAlpha(col, 0.8));
    }
  }
  ctx.restore();
  if (label) {
    text(ctx, label, cx, cy - (h * s) / 2 - 20, {
      size: 26, weight: 700, family: 'mono', color: shade(col, -0.2), align: 'center', baseline: 'middle', alpha,
    });
  }
}

/** The 1×1 projection bridge that sits on the skip path and reshapes the skip tensor. */
export function projectionBridge(ctx, cx, cy, w, h, opts = {}) {
  const { alpha = 1, appear = 1, col = VIOLET, glow = 0, label = '1×1 conv', sub = 'stride 2' } = opts;
  if (alpha <= 0.001) return;
  const s = 0.5 + 0.5 * easeOutBack(clamp(appear));
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  if (glow > 0.001) {
    fillRound(ctx, -w / 2 - 12, -h / 2 - 12, w + 24, h + 24, 26, withAlpha(col, 0.07 + 0.11 * glow), {});
  }
  fillRound(ctx, -w / 2, -h / 2, w, h, 20, PALETTE.white, {
    stroke: withAlpha(col, 0.75),
    strokeWidth: 4,
    shadow: { color: withAlpha(col, 0.3), blur: 26, y: 10 },
  });
  dot(ctx, 0, -h * 0.3, 10, col);
  text(ctx, label, 0, h * 0.0, { size: 28, weight: 800, family: 'display', color: shade(col, -0.15), align: 'center', baseline: 'middle' });
  text(ctx, sub, 0, h * 0.28, { size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center', baseline: 'middle' });
  ctx.restore();
}

/** A wire polyline with draw-on progress and optional flowing dots. */
export function wire(ctx, points, opts = {}) {
  const { t = 0, progress = 1, col = PALETTE.inkSoft, width = 5, alpha = 1, dash = null, dots = 0, dotColor = null } = opts;
  if (alpha <= 0.001 || progress <= 0.001) return;
  polyline(ctx, points, { color: col, width, alpha, dash, progress });
  if (dots > 0 && progress > 0.98) {
    flow(ctx, points, { t, count: dots, color: dotColor || col, size: 7, speed: 0.45, alpha: alpha * 0.95 });
  }
}
