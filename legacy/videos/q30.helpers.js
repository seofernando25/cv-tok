// Q30 local helpers: the morphing ResNet -> ConvNeXt block renderer and small icons.
// Block-local units: origin at the top-left of the block area, x right, y down.
// Total local width 936; slab band occupies y 0..150; tags hang below at y 176..222.

import {
  PALETTE, mix, soft, shade, withAlpha, clamp, lerp, seg,
  text, measureText, pill, fillRound, circle, line, polyline, arrow,
} from '../lib/kit.js';

export const VIOLET = PALETTE.violet;
export const OLD = PALETTE.slate;

const SLAB_H = 150;
const GAP = 76;
const IN_WIRE = 50;
const RES_W = [245, 110, 245]; // wide · narrow · wide
const CN_W = [130, 340, 130]; // narrow · wide · narrow (inverted)
const WIRE_Y = SLAB_H / 2;
const SLAB_RIGHT = IN_WIRE + 600 + GAP * 2; // 802, constant through the morph
const ADD_X = SLAB_RIGHT + 34;
const DOT3_X = SLAB_RIGHT + 96;

export function blockWidths(flip) {
  const f = clamp(flip);
  return RES_W.map((r, i) => lerp(r, CN_W[i], f));
}

function slabLefts(w) {
  return [IN_WIRE, IN_WIRE + w[0] + GAP, IN_WIRE + w[0] + GAP + w[1] + GAP];
}

/** Crossfade two labels with a quick swap around the midpoint. */
export function swapText(ctx, oldStr, newStr, x, y, swap, opts = {}) {
  const { oldColor, newColor, alpha = 1, ...rest } = opts;
  const s = clamp(swap);
  const aOut = (1 - seg(s, 0.25, 0.5)) * alpha;
  const aIn = seg(s, 0.5, 0.75) * alpha;
  const base = { size: 30, weight: 700, family: 'mono', align: 'center', baseline: 'middle', ...rest };
  if (aOut > 0.01 && oldStr) text(ctx, oldStr, x, y, { ...base, color: oldColor || PALETTE.ink, alpha: aOut });
  if (aIn > 0.01 && newStr) text(ctx, newStr, x, y, { ...base, color: newColor || PALETTE.ink, alpha: aIn });
}

const sigmoid = (z) => 1 / (1 + Math.exp(-z));

/** Shrink a font size until the string fits maxW (never below min). */
function fitSize(ctx, str, maxW, size, weight, family, min = 26) {
  const m = measureText(ctx, str, { size, weight, family });
  if (m <= maxW) return size;
  return Math.max(min, (size * maxW) / m);
}

/** Points of the activation glyph: a ReLU kink morphing into a smooth GELU curve. */
export function actGlyphPoints(hw, hh, morph, n = 16) {
  const m = clamp(morph);
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const u = -1 + (2 * i) / n;
    const reluY = hh - 2 * hh * Math.max(0, u);
    const geluY = hh - 2 * hh * ((u * sigmoid(1.702 * u) + 0.2) / 1.2);
    pts.push([u * hw, lerp(reluY, geluY, m)]);
  }
  return pts;
}

export function drawActGlyph(ctx, cx, cy, hw, hh, morph, col) {
  const pts = actGlyphPoints(hw, hh, morph).map(([x, y]) => [cx + x, cy + y]);
  polyline(ctx, pts, { color: col, width: 5 });
}

/** Mini plot icon for the activation swap card. */
export function drawActIcon(ctx, cx, cy, prog) {
  const hw = 66;
  const hh = 46;
  line(ctx, cx - hw - 16, cy + hh + 12, cx + hw + 16, cy + hh + 12, { color: withAlpha(PALETTE.inkSoft, 0.25), width: 2.5 });
  line(ctx, cx - hw - 16, cy - hh - 12, cx - hw - 16, cy + hh + 12, { color: withAlpha(PALETTE.inkSoft, 0.25), width: 2.5 });
  const col = mix(OLD, VIOLET, clamp(prog));
  const pts = actGlyphPoints(hw, hh, prog).map(([x, y]) => [cx + x, cy + y]);
  polyline(ctx, pts, { color: col, width: 6 });
}

/** Kernel icon: a 3x3 dot grid densifying into a 7x7 grid as k goes 0 -> 1. */
export function drawKernelGrid(ctx, cx, cy, k) {
  const kk = clamp(k);
  const cell = lerp(34, 15, kk);
  const col = mix(OLD, VIOLET, kk);
  const n = 7;
  const side = n * cell;
  fillRound(ctx, cx - side / 2 - 10, cy - side / 2 - 10, side + 20, side + 20, 18, withAlpha(PALETTE.white, 0.65), {
    stroke: withAlpha(col, 0.35),
    strokeWidth: 2.5,
  });
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const ring = Math.max(Math.abs(i - 3), Math.abs(j - 3));
      const a = ring <= 1 ? 1 : ring === 2 ? seg(kk, 0.1, 0.55) : seg(kk, 0.45, 1);
      if (a <= 0.01) continue;
      circle(ctx, cx - side / 2 + cell * (i + 0.5), cy - side / 2 + cell * (j + 0.5), Math.max(2.5, cell * 0.26), {
        fill: withAlpha(col, a),
      });
    }
  }
}

/** Norm icon: a tile that flips from BN (front) to LN (back) as norm goes 0 -> 1. */
export function drawFlipTile(ctx, cx, cy, size, norm) {
  const nn = clamp(norm);
  const sx = Math.cos(Math.PI * nn);
  const front = sx >= 0;
  const col = front ? OLD : VIOLET;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(Math.max(0.04, Math.abs(sx)), 1);
  const h = size / 2;
  fillRound(ctx, -h, -h, size, size, 22, soft(col, 0.82), { stroke: withAlpha(col, 0.6), strokeWidth: 3 });
  text(ctx, front ? 'BN' : 'LN', 0, 2, {
    size: size * 0.38, weight: 800, family: 'mono', color: shade(col, -0.25), align: 'center', baseline: 'middle',
  });
  ctx.restore();
}

/** A centered row of pills; returns the drawn pill rects. */
export function pillRow(ctx, labels, cx, y, opts = {}) {
  const { size = 27, padX = 20, padY = 12, gap = 14, family = 'mono', weight = 700, alphas = null, alpha = 1, ...rest } = opts;
  const widths = labels.map((l) => measureText(ctx, l, { size, weight, family }) + padX * 2);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (labels.length - 1);
  let x = cx - total / 2;
  const out = [];
  labels.forEach((l, i) => {
    const r = pill(ctx, l, x, y, { size, padX, padY, family, weight, align: 'left', ...rest, alpha: alphas ? alphas[i] * alpha : alpha });
    out.push(r);
    x += widths[i] + gap;
  });
  return out;
}

/**
 * The hero renderer: a residual block that morphs from a ResNet bottleneck
 * (wide-narrow-wide, 3x3 conv, ReLU x3, BatchNorm x3) into a ConvNeXt block
 * (narrow-wide-narrow inverted bottleneck, 7x7 depthwise, one GELU, LayerNorm).
 * The residual skip connection is kept throughout — that part never changes.
 *
 * flip/kernel/act/norm are independent 0..1 morph drivers so beats can
 * choreograph the changes one at a time.
 */
export function drawBlock(ctx, {
  x = 72, y = 380, s = 1,
  flip = 0, kernel = 0, act = 0, norm = 0,
  labels = true, dots = true, tags = true, skip = true,
  glow = 0, alpha = 1,
} = {}) {
  const f = clamp(flip);
  const k = clamp(kernel);
  const a = clamp(act);
  const n = clamp(norm);
  const w = blockWidths(f);
  const lefts = slabLefts(w);
  const slabCol = mix(OLD, VIOLET, f);
  const slabFill = mix(soft(OLD, 0.8), soft(VIOLET, 0.76), f);

  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.translate(x, y);
  ctx.scale(s, s);

  // Residual skip arc — kept by both architectures.
  if (skip) {
    ctx.save();
    ctx.strokeStyle = withAlpha(mix(PALETTE.inkSoft, VIOLET, f * 0.6), 0.55);
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 9]);
    ctx.beginPath();
    ctx.moveTo(25, WIRE_Y);
    ctx.bezierCurveTo(25, -170, ADD_X, -170, ADD_X, WIRE_Y - 19);
    ctx.stroke();
    ctx.restore();
    circle(ctx, 25, WIRE_Y, 7, { fill: withAlpha(PALETTE.inkSoft, 0.55) });
    if (labels) {
      pill(ctx, 'skip connection · kept', 430, -132, {
        align: 'center', bg: withAlpha(PALETTE.paper, 0.94), fg: PALETTE.inkSoft,
        size: 26, padX: 16, padY: 8, stroke: withAlpha(PALETTE.hairline, 0.9), strokeWidth: 2,
      });
    }
  }

  // Wires and the add node.
  const wireCol = withAlpha(mix(PALETTE.inkSoft, VIOLET, f * 0.5), 0.5);
  arrow(ctx, 0, WIRE_Y, IN_WIRE - 4, WIRE_Y, { color: wireCol, width: 4, head: 14 });
  for (let i = 0; i < 2; i++) {
    line(ctx, lefts[i] + w[i] + 4, WIRE_Y, lefts[i + 1] - 4, WIRE_Y, { color: wireCol, width: 4 });
  }
  arrow(ctx, SLAB_RIGHT + 4, WIRE_Y, 930, WIRE_Y, { color: wireCol, width: 4, head: 14 });
  circle(ctx, ADD_X, WIRE_Y, 19, { fill: PALETTE.white, stroke: withAlpha(PALETTE.inkSoft, 0.6), width: 3 });
  text(ctx, '+', ADD_X, WIRE_Y + 1, { size: 30, weight: 700, family: 'body', color: PALETTE.inkSoft, align: 'center', baseline: 'middle' });

  // Slabs.
  const slabLabels = [
    { old: '1×1', neu: '7×7 dw', swap: k, subOld: '256→64', subNew: '96 ch', subSwap: k },
    { old: '3×3', neu: '1×1 ×4', swap: f, subOld: '64→64', subNew: '96→384', subSwap: f },
    { old: '1×1', neu: '1×1', swap: 0, subOld: '64→256', subNew: '384→96', subSwap: f },
  ];
  for (let i = 0; i < 3; i++) {
    const lx = lefts[i];
    const shadow = glow > 0.01
      ? { color: withAlpha(VIOLET, 0.3 * glow), blur: 36, y: 10 }
      : { color: 'rgba(21,22,28,0.07)', blur: 20, y: 8 };
    fillRound(ctx, lx, 0, w[i], SLAB_H, 24, slabFill, { stroke: withAlpha(slabCol, 0.55), strokeWidth: 3, shadow });
    if (labels) {
      const cx = lx + w[i] / 2;
      const L = slabLabels[i];
      const mainSize = Math.min(
        fitSize(ctx, L.old, w[i] - 20, 36, 800, 'mono'),
        fitSize(ctx, L.neu, w[i] - 20, 36, 800, 'mono'),
      );
      swapText(ctx, L.old, L.neu, cx, WIRE_Y - 16, L.swap, {
        size: mainSize, weight: 800, oldColor: PALETTE.inkSoft, newColor: shade(VIOLET, -0.28),
      });
      const subSize = Math.min(
        fitSize(ctx, L.subOld, w[i] - 16, 26, 600, 'mono', 26),
        fitSize(ctx, L.subNew, w[i] - 16, 26, 600, 'mono', 26),
      );
      swapText(ctx, L.subOld, L.subNew, cx, WIRE_Y + 36, L.subSwap, {
        size: subSize, weight: 600, oldColor: PALETTE.muted, newColor: shade(VIOLET, -0.05),
      });
    }
  }

  // Activation dots on the wires: three ReLUs collapse to one GELU.
  if (dots) {
    const dotDefs = [
      { cx: lefts[0] + w[0] + GAP / 2, drop: a, morph: 0 },
      { cx: lefts[1] + w[1] + GAP / 2, drop: 0, morph: a },
      { cx: DOT3_X, drop: a, morph: 0 },
    ];
    dotDefs.forEach((d) => {
      const dy = d.drop * d.drop * 300;
      const da = 1 - seg(d.drop, 0.15, 0.7);
      if (da <= 0.01) return;
      const col = mix(OLD, VIOLET, d.morph);
      ctx.save();
      ctx.globalAlpha *= da;
      ctx.translate(d.cx, WIRE_Y + dy);
      ctx.rotate(d.drop * 0.45);
      circle(ctx, 0, 0, 27, { fill: PALETTE.white, stroke: withAlpha(col, 0.85), width: 4 });
      drawActGlyph(ctx, 0, 0, 15, 13, d.morph, col);
      ctx.restore();
      if (labels) {
        swapText(ctx, 'ReLU', d.morph > 0 ? 'GELU' : 'ReLU', d.cx, WIRE_Y + dy + 51, d.morph, {
          size: 26, weight: 700, oldColor: PALETTE.muted, newColor: shade(VIOLET, -0.15), alpha: da,
        });
      }
    });
  }

  // Norm tags under the slabs: BN x3 becomes a single LN.
  if (tags) {
    for (let i = 0; i < 3; i++) {
      const cx = lefts[i] + w[i] / 2;
      const tagW = clamp(w[i] - 24, 84, 132);
      const topY = SLAB_H + 26;
      if (i === 0) {
        fillRound(ctx, cx - tagW / 2, topY, tagW, 46, 23, mix(soft(OLD, 0.8), soft(VIOLET, 0.8), n), {
          stroke: withAlpha(mix(OLD, VIOLET, n), 0.5), strokeWidth: 2.5,
        });
        swapText(ctx, 'BN', 'LN', cx, topY + 24, n, {
          size: 27, weight: 800, oldColor: shade(OLD, -0.2), newColor: shade(VIOLET, -0.25),
        });
      } else {
        const dy = n * n * 260;
        const ta = 1 - seg(n, 0.05, 0.55);
        if (ta <= 0.01) continue;
        ctx.save();
        ctx.globalAlpha *= ta;
        ctx.translate(cx, topY + 23 + dy);
        ctx.rotate(n * 0.35 * (i === 1 ? 1 : -1));
        fillRound(ctx, -tagW / 2, -23, tagW, 46, 23, soft(OLD, 0.8), { stroke: withAlpha(OLD, 0.5), strokeWidth: 2.5 });
        text(ctx, 'BN', 0, 1, { size: 27, weight: 800, family: 'mono', color: shade(OLD, -0.2), align: 'center', baseline: 'middle' });
        ctx.restore();
      }
    }
  }

  ctx.restore();
}
