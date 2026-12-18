// Rounded cards, pills, check/check marks and the three standard quiz cards.

import { PALETTE, color, soft, withAlpha } from './tokens.js';
import { clamp, easeOut, lerp } from './motion.js';
import { measureText, text, wrapLines, wrapText } from './type.js';

export function group(ctx, { x = 0, y = 0, scale = 1, rotate = 0, alpha = 1 } = {}, fn) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.translate(x, y);
  if (rotate) ctx.rotate(rotate);
  if (scale !== 1) ctx.scale(scale, scale);
  try {
    fn();
  } finally {
    ctx.restore();
  }
}

export function withAlphaGroup(ctx, alpha, fn) {
  return group(ctx, { alpha }, fn);
}

export function shadowed(ctx, { color: shadowColor = 'rgba(21,22,28,0.14)', blur = 30, x = 0, y = 14 } = {}, fn) {
  ctx.save();
  ctx.shadowColor = shadowColor;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetX = x;
  ctx.shadowOffsetY = y;
  try {
    fn();
  } finally {
    ctx.restore();
  }
}

export function roundRectPath(ctx, x, y, w, h, r = 24) {
  const radius = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

export function fillRound(ctx, x, y, w, h, r, fill, opts = {}) {
  const { alpha = 1, stroke = null, strokeWidth = 3, shadow = null } = opts;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  if (shadow) {
    ctx.shadowColor = shadow.color || 'rgba(21,22,28,0.14)';
    ctx.shadowBlur = shadow.blur ?? 30;
    ctx.shadowOffsetX = shadow.x ?? 0;
    ctx.shadowOffsetY = shadow.y ?? 14;
  }
  roundRectPath(ctx, x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = color(fill);
    ctx.fill();
  }
  ctx.shadowColor = 'transparent';
  if (stroke) {
    ctx.lineWidth = strokeWidth;
    ctx.strokeStyle = color(stroke);
    ctx.stroke();
  }
  ctx.restore();
}

export function strokeRound(ctx, x, y, w, h, r, stroke, width = 3, opts = {}) {
  ctx.save();
  ctx.globalAlpha *= clamp(opts.alpha ?? 1);
  if (opts.dash) ctx.setLineDash(opts.dash);
  roundRectPath(ctx, x, y, w, h, r);
  ctx.lineWidth = width;
  ctx.strokeStyle = color(stroke);
  ctx.stroke();
  ctx.restore();
}

/**
 * Rounded label pill. `y` is the top edge; `align` controls how x is used.
 * Returns { x, y, w, h, cx, cy }.
 */
export function pill(ctx, label, x, y, opts = {}) {
  const {
    bg = PALETTE.white, fg = PALETTE.ink, size = 28, weight = 700, family = 'mono',
    padX = 22, padY = 12, align = 'left', alpha = 1, stroke = null, strokeWidth = 2.5,
    letterSpacing = 0, radius = null, shadow = null,
  } = opts;
  const labelWidth = measureText(ctx, label, { size, weight, family, letterSpacing });
  const width = labelWidth + padX * 2;
  const height = size + padY * 2;
  const left = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
  fillRound(ctx, left, y, width, height, radius ?? height / 2, bg, { alpha, stroke, strokeWidth, shadow });
  text(ctx, label, left + width / 2, y + height / 2 + size * 0.02, {
    size, weight, family, color: fg, align: 'center', baseline: 'middle', alpha, letterSpacing,
  });
  return { x: left, y, w: width, h: height, cx: left + width / 2, cy: y + height / 2 };
}

/** Check mark centred at (x, y); progress draws it on. */
export function drawCheck(ctx, x, y, s = 20, { color: markColor = PALETTE.green, width = 8, alpha = 1, progress = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color(markColor);
  const start = [x - s * 0.85, y + s * 0.05];
  const corner = [x - s * 0.2, y + s * 0.68];
  const end = [x + s * 0.9, y - s * 0.62];
  const p = clamp(progress);
  ctx.beginPath();
  if (p <= 0.45) {
    const q = p / 0.45;
    ctx.moveTo(start[0], start[1]);
    ctx.lineTo(lerp(start[0], corner[0], q), lerp(start[1], corner[1], q));
  } else {
    const q = (p - 0.45) / 0.55;
    ctx.moveTo(start[0], start[1]);
    ctx.lineTo(corner[0], corner[1]);
    ctx.lineTo(lerp(corner[0], end[0], q), lerp(corner[1], end[1], q));
  }
  ctx.stroke();
  ctx.restore();
}

/** Cross centred at (x, y); progress draws it on. */
export function drawCross(ctx, x, y, s = 18, { color: crossColor = PALETTE.red, width = 8, alpha = 1, progress = 1 } = {}) {
  const p = clamp(progress);
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.strokeStyle = color(crossColor);
  ctx.beginPath();
  if (p > 0) {
    const q = Math.min(1, p / 0.5);
    ctx.moveTo(x - s, y - s);
    ctx.lineTo(lerp(x - s, x + s, q), lerp(y - s, y + s, q));
  }
  if (p > 0.5) {
    const q = (p - 0.5) / 0.5;
    ctx.moveTo(x + s, y - s);
    ctx.lineTo(lerp(x + s, x - s, q), lerp(y - s, y + s, q));
  }
  ctx.stroke();
  ctx.restore();
}

/** Standard white question card. Returns { x, y, w, h }. */
export function questionCard(ctx, { x = 72, y = 300, w = 936, text: question, accent = 'indigo', alpha = 1, size = 56, kicker = 'THE QUESTION', p = 1 } = {}) {
  const ac = color(accent);
  const padX = 46;
  const padTop = 44;
  const lineHeight = size * 1.18;
  const lines = wrapLines(ctx, question, w - padX * 2, { size, weight: 700, family: 'display' });
  const height = padTop + 64 + lines.length * lineHeight + 24;
  const drop = (1 - easeOut(clamp(p))) * 36;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha * clamp(p));
  fillRound(ctx, x, y + drop, w, height, 36, PALETTE.white, {
    shadow: { color: withAlpha(ac, 0.16), blur: 44, y: 18 },
    stroke: withAlpha(ac, 0.16),
    strokeWidth: 2,
  });
  pill(ctx, kicker, x + padX, y + drop + padTop, {
    bg: soft(ac, 0.86), fg: ac, size: 24, weight: 700, padX: 18, padY: 10, letterSpacing: 1.5,
  });
  wrapText(ctx, question, x + padX, y + drop + padTop + 64, w - padX * 2, {
    size, weight: 700, family: 'display', color: PALETTE.ink, lineHeight,
  });
  ctx.restore();
  return { x, y, w, h: height };
}

/**
 * Multiple-choice option card. state: 'idle' | 'focus' | 'correct' | 'wrong' | 'dim'.
 * Returns { h }.
 */
export function choiceCard(ctx, { x, y, w = 936, letter = 'A', text: option, state = 'idle', accent = 'indigo', size = 34, alpha = 1, appear = 1, shadow = true } = {}) {
  const ac = color(accent);
  const padX = 28;
  const padY = 24;
  const gap = 20;
  const chip = 58;
  const textX = x + padX + chip + gap;
  const maxWidth = w - padX * 2 - chip - gap - 66;
  const lineHeight = size * 1.3;
  const lines = wrapLines(ctx, option, maxWidth, { size, weight: 600, family: 'body' });
  const height = Math.max(92, lines.length * lineHeight + padY * 2 - (lineHeight - size) + 4);
  const visible = clamp(alpha * appear);
  if (visible <= 0.001) return { h: height };

  const look = {
    idle: { border: PALETTE.hairline, borderW: 2.5, bg: PALETTE.white, chipBg: soft(ac, 0.86), chipFg: ac, fg: PALETTE.ink, badge: null },
    focus: { border: withAlpha(ac, 0.75), borderW: 4, bg: PALETTE.white, chipBg: soft(ac, 0.86), chipFg: ac, fg: PALETTE.ink, badge: null },
    correct: { border: PALETTE.green, borderW: 4, bg: PALETTE.greenSoft, chipBg: PALETTE.green, chipFg: PALETTE.white, fg: '#0F2A1C', badge: 'correct' },
    wrong: { border: withAlpha(PALETTE.red, 0.55), borderW: 3, bg: PALETTE.redSoft, chipBg: PALETTE.red, chipFg: PALETTE.white, fg: PALETTE.redInk, badge: 'wrong' },
    dim: { border: withAlpha(PALETTE.hairline, 0.8), borderW: 2.5, bg: withAlpha(PALETTE.white, 0.72), chipBg: PALETTE.paperDeep, chipFg: PALETTE.muted, fg: PALETTE.muted, badge: null },
  }[state] || null;
  const style = look || { border: PALETTE.hairline, borderW: 2.5, bg: PALETTE.white, chipBg: soft(ac, 0.86), chipFg: ac, fg: PALETTE.ink, badge: null };

  ctx.save();
  ctx.globalAlpha *= state === 'dim' ? visible * 0.8 : visible;
  const shadowStyle = state === 'correct'
    ? { color: withAlpha(PALETTE.green, 0.18), blur: 32, y: 12 }
    : shadow ? { color: 'rgba(21,22,28,0.07)', blur: 24, y: 10 } : null;
  fillRound(ctx, x, y, w, height, 26, style.bg, { stroke: style.border, strokeWidth: style.borderW, shadow: shadowStyle });
  fillRound(ctx, x + padX, y + (height - chip) / 2, chip, chip, 17, style.chipBg, {});
  text(ctx, letter, x + padX + chip / 2, y + height / 2 + 2, { size: 32, weight: 800, color: style.chipFg, align: 'center', baseline: 'middle' });
  const blockHeight = lines.length * lineHeight - (lineHeight - size);
  const firstBaseline = y + (height - blockHeight) / 2 + size * 0.86;
  lines.forEach((line, index) => {
    text(ctx, line, textX, firstBaseline + index * lineHeight, { size, weight: 600, family: 'body', color: style.fg });
  });
  if (style.badge === 'correct') drawCheck(ctx, x + w - padX - 26, y + height / 2, 21, { color: PALETTE.greenInk, width: 9 });
  if (style.badge === 'wrong') drawCross(ctx, x + w - padX - 26, y + height / 2, 16, { color: PALETTE.red, width: 8 });
  ctx.restore();
  return { h: height };
}

/** Standard answer-reveal card. (x, y) is top-left; returns { h }. */
export function answerBanner(ctx, { x = 72, y = 1100, w = 936, letter = '', text: answer, accent = 'indigo', appear = 1, size = 40, kicker = null } = {}) {
  const visible = clamp(appear);
  if (visible <= 0.001) return { h: 0 };
  const padX = 40;
  const padY = 30;
  const lineHeight = size * 1.24;
  const plain = measureText(ctx, answer, { size, weight: 700, family: 'display' });
  const lines = plain <= w - padX * 2 ? [String(answer).replace(/\$/g, '')] : wrapLines(ctx, answer, w - padX * 2, { size, weight: 700, family: 'display' });
  const height = padY + 46 + 14 + lines.length * lineHeight + padY - (lineHeight - size) - 4;
  const drop = (1 - easeOut(visible)) * 42;
  ctx.save();
  ctx.globalAlpha *= visible;
  fillRound(ctx, x, y + drop, w, height, 32, PALETTE.white, {
    stroke: withAlpha(PALETTE.green, 0.5),
    strokeWidth: 3,
    shadow: { color: 'rgba(22,163,74,0.18)', blur: 40, y: 16 },
  });
  fillRound(ctx, x, y + drop + 26, 10, height - 52, 5, PALETTE.green, {});
  const label = kicker || `CORRECT ANSWER${letter ? ` · ${letter}` : ''}`;
  ctx.save();
  ctx.fillStyle = PALETTE.green;
  ctx.beginPath();
  ctx.arc(x + padX + 17, y + drop + padY + 17, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  drawCheck(ctx, x + padX + 17, y + drop + padY + 18, 10, { color: PALETTE.white, width: 5 });
  text(ctx, label, x + padX + 48, y + drop + padY + 25, { size: 25, weight: 700, family: 'mono', color: PALETTE.greenInk, letterSpacing: 1.4 });
  const firstBaseline = y + drop + padY + 46 + 14 + size * 0.82;
  lines.forEach((line, index) => {
    text(ctx, line, x + padX + 4, firstBaseline + index * lineHeight, { size, weight: 700, family: 'display', color: PALETTE.ink });
  });
  ctx.restore();
  return { h: height };
}

/** Leader-line callout on the 2D canvas. */
export function callout(ctx, label, x, y, targetX, targetY, opts = {}) {
  const { color: col = PALETTE.ink, size = 28, font = 'body', weight = 600, alpha = 1, align = 'left', dotColor = null } = opts;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.strokeStyle = withAlpha(col, 0.45);
  ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(targetX, targetY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = color(dotColor || col);
  ctx.beginPath();
  ctx.arc(targetX, targetY, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  text(ctx, label, x, y, { size, weight, family: font, color: col, align, baseline: 'middle', alpha });
  return { x, y };
}
