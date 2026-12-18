// Canvas typography helpers: font setup, measuring, single-line and wrapped text.

import { FONTS, PALETTE, color, texToUnicode } from './tokens.js';
import { clamp } from './motion.js';

export function setFont(ctx, { size = 40, weight = 700, family = 'display', style = '' } = {}) {
  const stack = FONTS[family] || family;
  ctx.font = `${style ? `${style} ` : ''}${weight} ${size}px ${stack}`.trim();
}

export function measureText(ctx, str, opts = {}) {
  ctx.save();
  setFont(ctx, opts);
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${opts.letterSpacing || 0}px`;
  const width = ctx.measureText(texToUnicode(str)).width;
  ctx.restore();
  return width;
}

/**
 * Draw one line of text. (x, y) is the anchor; y follows `baseline` (alphabetic by default).
 * Options: size, weight, family, color, align, baseline, alpha, maxWidth,
 * letterSpacing, rotation, stroke, strokeWidth, shadow.
 */
export function text(ctx, str, x, y, opts = {}) {
  const {
    size = 40, weight = 700, family = 'display', color: col = PALETTE.ink, align = 'left',
    baseline = 'alphabetic', alpha = 1, maxWidth, letterSpacing = 0, rotation = 0,
    stroke = null, strokeWidth = 6, shadow = null, style = '',
  } = opts;
  const content = texToUnicode(str);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  if (rotation) ctx.rotate(rotation);
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  setFont(ctx, { size, weight, family, style });
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${letterSpacing}px`;
  if (shadow) {
    ctx.shadowColor = shadow.color || 'rgba(21,22,28,0.18)';
    ctx.shadowBlur = shadow.blur ?? 12;
    ctx.shadowOffsetX = shadow.x ?? 0;
    ctx.shadowOffsetY = shadow.y ?? 4;
  }
  if (stroke) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = strokeWidth;
    ctx.strokeStyle = color(stroke);
    ctx.strokeText(content, 0, 0, maxWidth);
    ctx.shadowColor = 'transparent';
  }
  ctx.fillStyle = color(col);
  ctx.fillText(content, 0, 0, maxWidth);
  ctx.restore();
  return measureText(ctx, str, { ...opts, family, size, weight, style });
}

/** Word-wrap into lines of at most maxWidth pixels. */
export function wrapLines(ctx, str, maxWidth, opts = {}) {
  const content = texToUnicode(str);
  ctx.save();
  setFont(ctx, opts);
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${opts.letterSpacing || 0}px`;
  const lines = [];
  for (const paragraph of content.split('\n')) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
  }
  ctx.restore();
  return lines.length ? lines : [''];
}

/**
 * Draw wrapped text. `y` is the TOP of the block.
 * Returns { lines, height, lastBaseline, lineHeight }.
 */
export function wrapText(ctx, str, x, y, maxWidth, opts = {}) {
  const {
    size = 40, weight = 700, family = 'display', color: col = PALETTE.ink, align = 'left',
    lineHeight = size * 1.2, alpha = 1, maxLines = 0, letterSpacing = 0, stroke = null,
    strokeWidth = 6, style = '',
  } = opts;
  let lines = wrapLines(ctx, str, maxWidth, { size, weight, family, letterSpacing, style });
  if (maxLines && lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[\s,.;:]+$/, '')}…`;
  }
  const firstBaseline = y + size * 0.82;
  lines.forEach((line, index) => {
    text(ctx, line, x, firstBaseline + index * lineHeight, {
      size, weight, family, color: col, align, alpha, letterSpacing, stroke, strokeWidth, style,
    });
  });
  return {
    lines,
    height: (lines.length - 1) * lineHeight + size,
    lastBaseline: firstBaseline + (lines.length - 1) * lineHeight,
    lineHeight,
  };
}

/** Fit a single line into maxWidth by shrinking font size; returns the size used. */
export function fitText(ctx, str, x, y, maxWidth, opts = {}) {
  const size = opts.size || 44;
  const min = opts.minSize || 22;
  let chosen = size;
  for (; chosen > min; chosen -= 2) {
    if (measureText(ctx, str, { ...opts, size: chosen }) <= maxWidth) break;
  }
  text(ctx, str, x, y, { ...opts, size: chosen });
  return chosen;
}

/** Small helper for rendering a stack of text lines with a shared style. */
export function textLines(ctx, lines, x, y, opts = {}) {
  const size = opts.size || 36;
  const lineHeight = opts.lineHeight || size * 1.24;
  lines.forEach((line, index) => {
    text(ctx, line, x, y + size * 0.82 + index * lineHeight, { ...opts, size });
  });
  return (lines.length - 1) * lineHeight + size;
}

/** Clamp helper re-exported for scenes that only import text utilities; keeps alpha math local. */
export const clampAlpha = (value) => clamp(value);
