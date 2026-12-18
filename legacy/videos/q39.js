// Q39 · Detection & Segmentation — SAM splits a heavy image encoder from a light
// prompt-guided mask decoder: encode the image once, cache the embedding, then decode
// every new click or box against that cached embedding in milliseconds.

import {
  defineVideo, PALETTE, color, soft, shade, withAlpha, clamp, lerp, segEase, easeInOut, easeOut, pop, rng,
  text, wrapText, wrapLines, measureText, pill, fillRound, strokeRound, roundRectPath,
  circle, line, dot, polygon, polyline, arrow, flow, sampleBezier,
  choiceCard, answerBanner, questionCard,
} from '../lib/kit.js';

const ACCENT = PALETTE.rose;
const HEAVY = PALETTE.slate;
const SLOW = PALETTE.amber;
const LIGHT = PALETTE.teal;

/* ---------- deterministic blob outlines for the candidate masks ---------- */
function blobPoints(seed, n = 26) {
  const rand = rng(seed);
  const ph1 = rand() * Math.PI * 2;
  const ph2 = rand() * Math.PI * 2;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 1 + 0.15 * Math.sin(3 * a + ph1) + 0.08 * Math.sin(5 * a + ph2) + (rand() - 0.5) * 0.05;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}
const BLOBS = [blobPoints(11), blobPoints(29), blobPoints(47)];

/* ---------- local drawing helpers ---------- */

// Faux-3D cuboid: front rounded face + top and right parallelograms.
function isoBox(ctx, cx, cy, w, h, d, base, opts = {}) {
  const { alpha = 1, stroke = null, strokeWidth = 3, radius = 16 } = opts;
  const dx = d * 0.55;
  const dy = d * 0.36;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  polygon(ctx, [
    [cx - w / 2, cy - h / 2], [cx - w / 2 + dx, cy - h / 2 - dy],
    [cx + w / 2 + dx, cy - h / 2 - dy], [cx + w / 2, cy - h / 2],
  ], { fill: shade(base, 0.34), stroke, width: strokeWidth });
  polygon(ctx, [
    [cx + w / 2, cy - h / 2], [cx + w / 2 + dx, cy - h / 2 - dy],
    [cx + w / 2 + dx, cy + h / 2 - dy], [cx + w / 2, cy + h / 2],
  ], { fill: shade(base, -0.24), stroke, width: strokeWidth });
  fillRound(ctx, cx - w / 2, cy - h / 2, w, h, radius, base, { stroke, strokeWidth });
  ctx.restore();
}

// Thin glass plate (one embedding slice): large top parallelogram + front/right edges.
function isoPlate(ctx, cx, cy, w, d, thick, base, opts = {}) {
  const { alpha = 1, stroke = null } = opts;
  const dx = d * 0.5;
  const dy = d * 0.3;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  polygon(ctx, [
    [cx - w / 2, cy], [cx - w / 2 + dx, cy - dy], [cx + w / 2 + dx, cy - dy], [cx + w / 2, cy],
  ], { fill: shade(base, 0.38), stroke, width: 2.5 });
  polygon(ctx, [
    [cx - w / 2, cy], [cx + w / 2, cy], [cx + w / 2, cy + thick], [cx - w / 2, cy + thick],
  ], { fill: shade(base, 0.04), stroke, width: 2.5 });
  polygon(ctx, [
    [cx + w / 2, cy], [cx + w / 2 + dx, cy - dy], [cx + w / 2 + dx, cy - dy + thick], [cx + w / 2, cy + thick],
  ], { fill: shade(base, -0.22), stroke, width: 2.5 });
  ctx.restore();
}

// Stack of plates, bottom painted first so upper slices occlude correctly.
function embeddingStack(ctx, cx, cy, w, d, thick, gap, count, base, opts = {}) {
  const { alpha = 1, stroke = null, appear = 1 } = opts;
  for (let i = count - 1; i >= 0; i--) {
    const a = clamp(appear * 1.5 - i * 0.18);
    if (a <= 0.01) continue;
    isoPlate(ctx, cx, cy + i * gap, w, d, thick, base, { alpha: alpha * a, stroke });
  }
}

// Click crosshair prompt.
function crosshair(ctx, x, y, r, opts = {}) {
  const { col = ACCENT, alpha = 1, width = 5, spin = 0 } = opts;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  circle(ctx, x, y, r, { stroke: col, width });
  dot(ctx, x, y, Math.max(3, r * 0.16), col);
  for (let i = 0; i < 4; i++) {
    const a = spin + (i * Math.PI) / 2;
    line(ctx, x + Math.cos(a) * (r + 7), y + Math.sin(a) * (r + 7),
      x + Math.cos(a) * (r + 22), y + Math.sin(a) * (r + 22), { color: col, width: Math.max(3, width - 1) });
  }
  ctx.restore();
}

// Box prompt: dashed rounded rect with corner handles.
function boxPrompt(ctx, x, y, w, h, opts = {}) {
  const { col = ACCENT, alpha = 1 } = opts;
  strokeRound(ctx, x, y, w, h, 14, col, 4, { alpha, dash: [12, 9] });
  [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].forEach(([hx, hy]) => {
    fillRound(ctx, hx - 8, hy - 8, 16, 16, 5, PALETTE.white, { stroke: col, strokeWidth: 3, alpha });
  });
}

// Padlock glyph for "cached / frozen".
function lockIcon(ctx, x, y, s, opts = {}) {
  const { col = PALETTE.ink, alpha = 1 } = opts;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.strokeStyle = color(col);
  ctx.lineWidth = Math.max(3, s * 0.14);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y - s * 0.22, s * 0.28, Math.PI, 0);
  ctx.stroke();
  fillRound(ctx, x - s * 0.4, y - s * 0.02, s * 0.8, s * 0.56, s * 0.12, col, {});
  ctx.restore();
}

// Pill with a padlock hanging off its left edge.
function cachedChip(ctx, cx, y, label, opts = {}) {
  const { alpha = 1, bg = PALETTE.white, fg = PALETTE.ink, stroke = withAlpha(PALETTE.ink, 0.18) } = opts;
  const p = pill(ctx, label, cx + 16, y, { bg, fg, stroke, size: 26, padX: 20, padY: 11, align: 'center', alpha });
  lockIcon(ctx, p.x - 22, p.cy, 26, { col: fg, alpha });
  return p;
}

// Stopwatch with a spinning hand.
function stopwatch(ctx, x, y, r, t, opts = {}) {
  const { col = SLOW, alpha = 1 } = opts;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  fillRound(ctx, x - r * 0.16, y - r - 16, r * 0.32, 14, 5, col, {});
  circle(ctx, x, y, r, { stroke: col, width: 6 });
  const a = -Math.PI / 2 + t * 2.4;
  line(ctx, x, y, x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, { color: col, width: 6 });
  dot(ctx, x, y, 6, col);
  ctx.restore();
}

// Little photo thumbnail.
function imageCard(ctx, x, y, w, h, opts = {}) {
  const { alpha = 1 } = opts;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  fillRound(ctx, x, y, w, h, 18, PALETTE.white, {
    stroke: withAlpha(PALETTE.ink, 0.12), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.10)', blur: 18, y: 8 },
  });
  ctx.save();
  roundRectPath(ctx, x + 8, y + 8, w - 16, h - 16, 12);
  ctx.clip();
  ctx.fillStyle = soft(PALETTE.sky, 0.82);
  ctx.fillRect(x + 8, y + 8, w - 16, (h - 16) * 0.62);
  circle(ctx, x + w * 0.72, y + h * 0.3, w * 0.09, { fill: SLOW });
  polygon(ctx, [[x + 8, y + h - 8], [x + w * 0.42, y + h * 0.42], [x + w * 0.72, y + h - 8]], { fill: shade(LIGHT, 0.15) });
  polygon(ctx, [[x + w * 0.38, y + h - 8], [x + w * 0.68, y + h * 0.55], [x + w - 8, y + h - 8]], { fill: shade(HEAVY, 0.25) });
  ctx.fillStyle = soft(LIGHT, 0.55);
  ctx.fillRect(x + 8, y + h * 0.78, w - 16, h * 0.22);
  ctx.restore();
  ctx.restore();
}

// Organic mask blob.
function drawBlob(ctx, cx, cy, rx, ry, pts, opts = {}) {
  const { fill = soft(ACCENT, 0.55), stroke = ACCENT, width = 4, alpha = 1, scale = 1 } = opts;
  const scaled = pts.map(([px, py]) => [cx + px * rx * scale, cy + py * ry * scale]);
  polyline(ctx, scaled, { closed: true, fill, color: stroke, width, alpha, join: 'round' });
}

/* ---------- beats ---------- */

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const D = Math.max(0.001, beat.dur);
  const L = beat.local;
  const at = (a, b, fn = easeOut) => segEase(L, a * D, b * D, fn);

  const card = questionCard(ctx, {
    x: 72, y: 256, w: 936, text: env.entry.question, accent: ACCENT, size: 46,
    p: at(0, 0.14), kicker: 'THE QUESTION · Q39',
  });

  // Teaser: a flurry of clicks hammering one heavy encoder.
  const teaserTop = 256 + card.h + 34;
  const s = clamp((1216 - teaserTop) / 430, 0.68, 1.15);
  ctx.save();
  ctx.translate(540, teaserTop);
  ctx.scale(s, s);
  ctx.translate(-540, 0);

  const float = Math.sin(t * 1.2) * 4;
  const cubeA = at(0.10, 0.22);
  pill(ctx, 'heavy image encoder', 330, 6, {
    bg: soft(HEAVY, 0.86), fg: shade(HEAVY, -0.2), size: 26, padX: 20, padY: 11, align: 'center', alpha: cubeA,
  });
  isoBox(ctx, 330, 200 + float, 180, 180, 76, HEAVY, { alpha: cubeA, stroke: withAlpha(PALETTE.ink, 0.25) });
  text(ctx, 'ViT · slow', 330, 336 + float, { size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center', alpha: cubeA });
  stopwatch(ctx, 520, 96, 36, t, { alpha: at(0.16, 0.26) });

  const clicks = [[720, 92], [884, 200], [720, 380]];
  const active = ((Math.floor(L / 0.6) % 3) + 3) % 3;
  const prog = (L % 0.6) / 0.6;
  clicks.forEach(([cx, cy], i) => {
    const a = at(0.20 + i * 0.05, 0.30 + i * 0.05);
    const isActive = i === active && L > 0.3 * D;
    const r = isActive ? 30 + 5 * Math.sin(prog * Math.PI) : 30;
    crosshair(ctx, cx, cy + Math.sin(t * 1.7 + i * 2) * 5, r, { alpha: a * (isActive ? 1 : 0.45), spin: t * 0.5 });
    if (isActive) {
      arrow(ctx, cx, cy, 434, 200 + float, { color: PALETTE.red, width: 5, head: 20, progress: clamp(prog * 1.4), curve: 0.1, alpha: 0.9 });
      if (prog > 0.7) circle(ctx, 330, 200 + float, 132, { stroke: PALETTE.red, width: 5, alpha: (prog - 0.7) * 2.2 });
    }
  });
  pill(ctx, 're-run?', 520, 150, {
    bg: PALETTE.redSoft, fg: PALETTE.redInk, stroke: withAlpha(PALETTE.red, 0.4),
    size: 26, padX: 16, padY: 9, align: 'center', alpha: clamp(prog * 2) * (L > 0.3 * D ? 1 : 0),
  });

  pill(ctx, 'ten clicks · ten heavy encodes?', 540, 460, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 30, padX: 28, padY: 15, align: 'center',
    alpha: at(0.30, 0.42) * (0.82 + 0.18 * Math.sin(t * 3)),
  });
  ctx.restore();
}

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const D = Math.max(0.001, beat.dur);
  const L = beat.local;
  const at = (a, b, fn = easeOut) => segEase(L, a * D, b * D, fn);

  /* Row 1 — the one slow pass */
  const imgA = at(0.0, 0.10);
  imageCard(ctx, 84, 268, 150, 150, { alpha: imgA });
  text(ctx, 'image', 159, 452, { size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center', alpha: imgA });

  const encA = at(0.10, 0.20);
  const encFloat = Math.sin(t * 1.1) * 4;
  arrow(ctx, 244, 343, 332, 343, { color: PALETTE.ink, width: 5, head: 18, progress: at(0.08, 0.18), alpha: 0.75 });
  isoBox(ctx, 430, 360 + encFloat, 180, 180, 76, HEAVY, { alpha: encA, stroke: withAlpha(PALETTE.ink, 0.25) });
  pill(ctx, 'heavy image encoder', 430, 468, {
    bg: soft(HEAVY, 0.86), fg: shade(HEAVY, -0.2), size: 26, padX: 20, padY: 11, align: 'center', alpha: at(0.16, 0.26),
  });
  pill(ctx, 'runs ONCE', 430, 528, {
    bg: soft(SLOW, 0.84), fg: shade(SLOW, -0.25), size: 26, padX: 20, padY: 11, align: 'center', alpha: at(0.20, 0.30),
  });

  // The single slow pass bar.
  const barA = at(0.22, 0.28);
  const fill = segEase(L, 0.26 * D, 0.46 * D, easeInOut);
  fillRound(ctx, 340, 598, 180, 20, 10, withAlpha(PALETTE.ink, 0.08), { alpha: barA });
  if (fill > 0) fillRound(ctx, 340, 598, Math.max(20, 180 * fill), 20, 10, SLOW, { alpha: barA });
  text(ctx, 'one slow pass', 430, 656, { size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center', alpha: barA });

  // Embedding volume, computed once and cached.
  const embA = at(0.32, 0.44);
  arrow(ctx, 568, 352, 698, 334, { color: SLOW, width: 6, head: 20, progress: at(0.30, 0.40) });
  text(ctx, 'once', 633, 312, { size: 26, weight: 700, family: 'mono', color: shade(SLOW, -0.2), align: 'center', alpha: at(0.34, 0.42) });
  const plateFloat = Math.sin(t * 1.3 + 1) * 3;
  embeddingStack(ctx, 790, 300 + plateFloat, 170, 84, 16, 38, 3, soft(ACCENT, 0.55), { appear: embA, stroke: withAlpha(ACCENT, 0.35) });
  pill(ctx, 'image embedding', 790, 218, {
    bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15), size: 26, padX: 20, padY: 11, align: 'center', alpha: at(0.38, 0.48),
  });
  cachedChip(ctx, 790, 408, 'cached', { alpha: clamp(pop(L, 0.44 * D, 0.4)) });

  /* Row 2 — every new prompt, fast */

  const prompts = [
    { kind: 'click', x: 150, y: 800 },
    { kind: 'box', x: 96, y: 866, w: 108, h: 84 },
    { kind: 'click', x: 150, y: 1000 },
    { kind: 'click', x: 150, y: 1090 },
  ];
  prompts.forEach((p, i) => {
    const a = at(0.48 + i * 0.03, 0.58 + i * 0.03);
    const bob = Math.sin(t * 1.6 + i * 2.1) * 5;
    if (p.kind === 'click') crosshair(ctx, p.x, p.y + bob, 26, { alpha: a, spin: t * 0.6 });
    else boxPrompt(ctx, p.x, p.y + bob, p.w, p.h, { alpha: a });
  });

  // Prompt encoder (light).
  const peA = at(0.52, 0.62);
  isoBox(ctx, 410, 940, 120, 120, 48, LIGHT, { alpha: peA, stroke: withAlpha(PALETTE.ink, 0.2) });

  // Converging prompt arrows (under the labels).
  const conv = [[182, 800, 344, 902], [212, 908, 344, 928], [182, 1000, 344, 952], [182, 1090, 344, 976]];
  conv.forEach(([x1, y1, x2, y2], i) => {
    arrow(ctx, x1, y1, x2, y2, {
      color: ACCENT, width: 4, head: 14, progress: at(0.56 + i * 0.03, 0.66 + i * 0.03), alpha: 0.65, curve: 0.08,
    });
  });

  pill(ctx, 'prompt encoder', 410, 1016, {
    bg: soft(LIGHT, 0.86), fg: shade(LIGHT, -0.25), size: 26, padX: 18, padY: 11, align: 'center', alpha: at(0.58, 0.68),
  });
  text(ctx, 'lightweight', 410, 1096, { size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center', alpha: at(0.62, 0.72) });

  // Mask decoder (light, rose).
  const mdA = at(0.60, 0.70);
  isoBox(ctx, 660, 940, 120, 120, 48, ACCENT, { alpha: mdA, stroke: withAlpha(PALETTE.ink, 0.2) });
  pill(ctx, 'mask decoder', 660, 1016, {
    bg: soft(ACCENT, 0.86), fg: shade(ACCENT, -0.15), size: 26, padX: 18, padY: 11, align: 'center', alpha: at(0.66, 0.76),
  });
  text(ctx, 'lightweight', 660, 1096, { size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center', alpha: at(0.70, 0.80) });

  const peMd = at(0.64, 0.74);
  arrow(ctx, 500, 940, 592, 940, { color: ACCENT, width: 6, head: 20, progress: peMd });
  if (peMd > 0.9) flow(ctx, [[500, 940], [592, 940]], { t, count: 3, color: ACCENT, size: 7, speed: 0.8, alpha: 0.9 });

  // The cached embedding is reused by the decoder on every prompt.
  const reusePts = [[705, 396], [540, 580], [552, 762], [622, 870]];
  const reuseP = at(0.68, 0.80, easeInOut);
  polyline(ctx, sampleBezier(reusePts, 40, reuseP), { color: ACCENT, width: 4, dash: [10, 9], alpha: 0.8 });
  if (reuseP > 0.95) flow(ctx, sampleBezier(reusePts, 40, 1), { t, count: 4, color: ACCENT, size: 7, speed: 0.5, alpha: 0.85 });
  // Drawn after the reuse curve so the dashed wire passes behind the label.
  pill(ctx, 'EVERY NEW PROMPT · FAST LOOP', 540, 692, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 12, align: 'center', letterSpacing: 1.5, alpha: at(0.46, 0.54),
  });
  pill(ctx, 'cached · reused', 700, 616, {
    bg: PALETTE.white, fg: shade(ACCENT, -0.1), stroke: withAlpha(ACCENT, 0.35),
    size: 26, padX: 18, padY: 10, align: 'center', alpha: at(0.74, 0.84),
  });

  // Candidate masks pop out.
  const maskPos = [[845, 850, 58, 46], [888, 945, 52, 42], [845, 1040, 58, 46]];
  maskPos.forEach(([mx, my, rx, ry], i) => {
    const a = pop(L, (0.70 + i * 0.03) * D, 0.4);
    if (a <= 0.01) return;
    arrow(ctx, 728, 940, mx - rx - 12, my, { color: ACCENT, width: 4, head: 14, alpha: 0.55 * clamp(a), progress: clamp(a) });
    drawBlob(ctx, mx, my + Math.sin(t * 1.5 + i) * 4, rx, ry, BLOBS[i], { alpha: clamp(a * 1.2), scale: lerp(0.4, 1, clamp(a)) });
  });
  pill(ctx, '3 candidate masks', 800, 1116, {
    bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15), size: 26, padX: 20, padY: 11, align: 'center', alpha: at(0.72, 0.82),
  });
}

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const D = Math.max(0.001, beat.dur);
  const L = beat.local;
  const at = (a, b, fn = easeOut) => segEase(L, a * D, b * D, fn);

  pill(ctx, 'RULE OUT THE TRAPS', 72, 216, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, letterSpacing: 1.5, alpha: at(0, 0.08),
  });

  const ruleAt = { A: 0.30, C: 0.46, D: 0.62 };
  const notes = {
    A: 'decoder fuses spatial maps',
    C: 'weights frozen · zero-shot',
    D: 're-encode per click = slow',
  };
  let y = 288;
  env.entry.options.forEach((opt, i) => {
    const enter = at(0.05 + i * 0.05, 0.15 + i * 0.05);
    const isAnswer = !!opt.correct;
    const ruled = !isAnswer && L > (ruleAt[opt.letter] ?? 1) * D;
    const state = isAnswer ? (L > 0.72 * D ? 'focus' : 'idle') : ruled ? 'wrong' : 'idle';
    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 24, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 31, alpha: enter, appear: enter,
    });
    if (!isAnswer && notes[opt.letter]) {
      const tagA = clamp((L - ruleAt[opt.letter] * D) / (0.08 * D));
      if (tagA > 0.01) {
        const label = `✕  ${notes[opt.letter]}`;
        const tw = measureText(ctx, label, { size: 26, weight: 700, family: 'mono' }) + 32;
        fillRound(ctx, 1008 - tw, y + card.h + 8, tw, 42, 21, withAlpha(PALETTE.redSoft, 0.97), {
          stroke: withAlpha(PALETTE.red, 0.3), strokeWidth: 2, alpha: tagA,
        });
        text(ctx, label, 1008 - tw / 2, y + card.h + 29, {
          size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle', alpha: tagA,
        });
      }
    }
    y += card.h + (isAnswer ? 18 : 54);
  });

  // Hint card.
  const hintA = at(0.66, 0.80);
  if (hintA > 0.01) {
    const hint = env.entry.hint || '';
    const lines = wrapLines(ctx, hint, 836, { size: 28, weight: 600, family: 'body' });
    const hh = 76 + lines.length * 36 + 22;
    const hy = y + 14 + (1 - hintA) * 20;
    ctx.save();
    ctx.globalAlpha *= hintA;
    fillRound(ctx, 72, hy, 936, hh, 28, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.07)', blur: 24, y: 10 },
    });
    pill(ctx, 'HINT', 100, hy + 22, { bg: soft(ACCENT, 0.86), fg: shade(ACCENT, -0.15), size: 26, padX: 18, padY: 10, letterSpacing: 1.5 });
    wrapText(ctx, hint, 100, hy + 74, 836, { size: 28, weight: 600, family: 'body', color: PALETTE.inkSoft, lineHeight: 36 });
    ctx.restore();
  }
}

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const D = Math.max(0.001, beat.dur);
  const L = beat.local;
  const at = (a, b, fn = easeOut) => segEase(L, a * D, b * D, fn);

  const opt = env.entry.options.find((o) => o.correct) || env.entry.options[1];
  const cardA = at(0, 0.10);
  const card = choiceCard(ctx, {
    x: 72, y: 224, w: 936, letter: opt.letter, text: opt.text, state: 'correct',
    accent: ACCENT, size: 31, alpha: cardA, appear: cardA,
  });
  const bannerY = 224 + card.h + 16;
  const banner = answerBanner(ctx, {
    x: 72, y: bannerY, w: 936, letter: opt.letter,
    text: 'The heavy embedding is computed once, then reused for every new prompt.',
    accent: ACCENT, appear: at(0.08, 0.20), size: 32,
  });

  // Scene below the banner, scaled to fit the remaining stage.
  const sceneTop = bannerY + banner.h + 34;
  const s = clamp((1202 - sceneTop) / 600, 0.7, 1);
  ctx.save();
  ctx.translate(540, sceneTop);
  ctx.scale(s, s);
  ctx.translate(-540, 0);

  /* Row A — frozen encoder, cached embedding, fast decode loop */
  const rowA = at(0.14, 0.26);
  isoBox(ctx, 180, 150, 130, 130, 54, HEAVY, { alpha: rowA * 0.92, stroke: withAlpha(PALETTE.ink, 0.25) });
  lockIcon(ctx, 180, 152, 46, { col: PALETTE.white, alpha: rowA });
  pill(ctx, 'frozen', 180, 234, {
    bg: PALETTE.white, fg: PALETTE.inkSoft, stroke: withAlpha(PALETTE.ink, 0.2),
    size: 26, padX: 18, padY: 10, align: 'center', alpha: rowA,
  });
  arrow(ctx, 285, 150, 345, 150, { color: SLOW, width: 6, head: 18, progress: at(0.22, 0.32) });
  text(ctx, 'once', 315, 122, { size: 26, weight: 700, family: 'mono', color: shade(SLOW, -0.2), align: 'center', alpha: at(0.24, 0.34) });

  embeddingStack(ctx, 410, 122, 110, 52, 11, 30, 3, soft(ACCENT, 0.55), { appear: at(0.26, 0.38), stroke: withAlpha(ACCENT, 0.35) });
  pill(ctx, 'cached embedding', 410, 44, {
    bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15), size: 26, padX: 18, padY: 10, align: 'center', alpha: at(0.30, 0.40),
  });

  const reusePts = [[472, 168], [556, 236], [614, 240], [656, 180]];
  const reuseP = at(0.34, 0.46, easeInOut);
  polyline(ctx, sampleBezier(reusePts, 32, reuseP), { color: ACCENT, width: 4, dash: [9, 8], alpha: 0.85 });
  if (reuseP > 0.95) flow(ctx, sampleBezier(reusePts, 32, 1), { t, count: 3, color: ACCENT, size: 6, speed: 0.6, alpha: 0.9 });
  pill(ctx, 'reused', 560, 188, {
    bg: PALETTE.white, fg: shade(ACCENT, -0.1), stroke: withAlpha(ACCENT, 0.35),
    size: 26, padX: 16, padY: 9, align: 'center', alpha: at(0.40, 0.50),
  });

  isoBox(ctx, 680, 230, 100, 100, 40, ACCENT, { alpha: at(0.30, 0.40), stroke: withAlpha(PALETTE.ink, 0.2) });
  pill(ctx, 'decoder · light', 650, 296, {
    bg: soft(ACCENT, 0.86), fg: shade(ACCENT, -0.15), size: 26, padX: 18, padY: 10, align: 'center', alpha: at(0.34, 0.44),
  });

  // Clicks rain in, masks pop out, one cycle per prompt.
  const Lc = Math.max(0, L - 0.36 * D);
  const idx = Math.floor(Lc / 0.55);
  const frac = (Lc % 0.55) / 0.55;
  const active = ((idx % 3) + 3) % 3;
  const clickPos = [[598, 62], [692, 40], [786, 66]];
  clickPos.forEach(([cx, cy], i) => {
    const isActive = i === active;
    crosshair(ctx, cx, cy, isActive ? 22 + 4 * Math.sin(frac * Math.PI) : 22, {
      alpha: at(0.36, 0.46) * (isActive ? 1 : 0.35), spin: t * 0.7,
    });
    if (isActive) {
      arrow(ctx, cx, cy + 26, 672, 168, { color: ACCENT, width: 4, head: 14, progress: clamp(frac * 1.6), alpha: 0.8, curve: 0.06 });
    }
  });
  const maskPos = [[830, 150, 40, 32], [893, 216, 36, 30], [830, 282, 40, 32]];
  maskPos.forEach(([mx, my, rx, ry], i) => {
    const isActive = i === active;
    const a = at(0.40, 0.50) * (isActive ? 1 : 0.4);
    const sc = isActive ? lerp(0.5, 1, clamp(frac * 3)) : 1;
    drawBlob(ctx, mx, my, rx, ry, BLOBS[i], { alpha: a, scale: sc });
    arrow(ctx, 736, 230, mx - rx - 10, my, { color: ACCENT, width: 3.5, head: 12, alpha: 0.45 * at(0.40, 0.50), progress: at(0.42, 0.52) });
  });
  pill(ctx, 'masks', 862, 330, {
    bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15), size: 26, padX: 18, padY: 10, align: 'center', alpha: at(0.44, 0.54),
  });

  /* Row B — the counters: 1 encode vs N masks */
  const rowB = at(0.42, 0.54);
  const slideB = (1 - rowB) * 26;
  fillRound(ctx, 72, 400 + slideB, 448, 190, 28, PALETTE.white, {
    stroke: withAlpha(HEAVY, 0.4), strokeWidth: 3, alpha: rowB,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 24, y: 10 },
  });
  text(ctx, '1', 166, 495 + slideB, { size: 110, weight: 800, family: 'display', color: HEAVY, align: 'center', baseline: 'middle', alpha: rowB });
  text(ctx, 'ENCODER RUNS', 260, 470 + slideB, { size: 26, weight: 700, family: 'mono', color: PALETTE.muted, alpha: rowB, letterSpacing: 1 });
  text(ctx, 'once · then frozen', 260, 512 + slideB, { size: 26, weight: 600, family: 'body', color: PALETTE.muted, alpha: rowB });

  const N = Math.min(1 + idx, 99);
  const nScale = 1 + 0.16 * Math.max(0, 1 - frac * 5);
  fillRound(ctx, 560, 400 + slideB, 448, 190, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.5), strokeWidth: 3, alpha: rowB,
    shadow: { color: withAlpha(ACCENT, 0.12), blur: 26, y: 10 },
  });
  ctx.save();
  ctx.translate(640, 495 + slideB);
  ctx.scale(nScale, nScale);
  text(ctx, String(N), 0, 0, { size: 110, weight: 800, family: 'display', color: ACCENT, align: 'center', baseline: 'middle', alpha: rowB });
  ctx.restore();
  text(ctx, 'MASKS DECODED', 730, 470 + slideB, { size: 26, weight: 700, family: 'mono', color: shade(ACCENT, -0.1), alpha: rowB, letterSpacing: 1 });
  text(ctx, 'cached embedding', 730, 512 + slideB, { size: 26, weight: 600, family: 'body', color: PALETTE.muted, alpha: rowB });

  ctx.restore();
}

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const D = Math.max(0.001, beat.dur);
  const L = beat.local;
  const at = (a, b, fn = easeOut) => segEase(L, a * D, b * D, fn);

  pill(ctx, 'REMEMBER THIS', 540, 244, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2, alpha: at(0, 0.10),
  });

  const l1 = at(0.06, 0.20);
  text(ctx, 'encode once,', 540, 462 + (1 - l1) * 36, {
    size: 110, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', alpha: l1, letterSpacing: -2,
  });
  const l2 = at(0.16, 0.30);
  text(ctx, 'prompt fast.', 540, 606 + (1 - l2) * 36, {
    size: 110, weight: 800, family: 'display', color: ACCENT, align: 'center', alpha: l2, letterSpacing: -2,
  });
  const w2 = measureText(ctx, 'prompt fast.', { size: 110, weight: 800, family: 'display', letterSpacing: -2 });
  const ul = segEase(L, 0.28 * D, 0.48 * D, easeOut);
  if (ul > 0) fillRound(ctx, 540 - w2 / 2, 634, w2 * ul, 14, 7, ACCENT, { alpha: at(0.28, 0.34) });

  const chips = [
    { label: 'heavy encoder · runs once', bg: PALETTE.white, fg: PALETTE.inkSoft, stroke: withAlpha(HEAVY, 0.45) },
    { label: 'image embedding · cached', bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15), stroke: withAlpha(ACCENT, 0.3) },
    { label: 'light decoder · every prompt', bg: PALETTE.ink, fg: PALETTE.paper, stroke: null },
  ];
  chips.forEach((c, i) => {
    const a = at(0.34 + i * 0.07, 0.46 + i * 0.07);
    pill(ctx, c.label, 540 + (i % 2 === 0 ? -1 : 1) * (1 - a) * 40, 706 + i * 66, {
      bg: c.bg, fg: c.fg, stroke: c.stroke, size: 29, padX: 26, padY: 14, align: 'center', alpha: a,
    });
  });

  // Mini pipeline strip.
  const stripA = at(0.50, 0.62);
  const xs = [130, 290, 450, 600, 750, 910];
  const cy = 1150;
  for (let i = 0; i < xs.length - 1; i++) {
    arrow(ctx, xs[i] + 48, cy, xs[i + 1] - 48, cy, {
      color: PALETTE.ink, width: 4, head: 14, alpha: 0.3 * stripA, progress: at(0.52 + i * 0.03, 0.62 + i * 0.03),
    });
  }
  const nodeA = (i) => clamp(pop(L, (0.50 + i * 0.04) * D, 0.4) * 1.5);
  imageCard(ctx, xs[0] - 32, cy - 32, 64, 64, { alpha: nodeA(0) });
  isoBox(ctx, xs[1], cy, 60, 60, 26, HEAVY, { alpha: nodeA(1) });
  embeddingStack(ctx, xs[2], cy - 14, 64, 30, 8, 20, 2, soft(ACCENT, 0.55), { appear: nodeA(2), stroke: withAlpha(ACCENT, 0.35) });
  crosshair(ctx, xs[3], cy, 22, { alpha: nodeA(3), spin: t * 0.6 });
  isoBox(ctx, xs[4], cy, 52, 52, 22, ACCENT, { alpha: nodeA(4) });
  drawBlob(ctx, xs[5], cy, 34, 28, BLOBS[0], { alpha: nodeA(5), scale: lerp(0.5, 1, nodeA(5)) });
  const labels = ['image', '1 encode', 'cached', 'click', 'decode', 'mask'];
  labels.forEach((lb, i) => {
    text(ctx, lb, xs[i], cy + 76, { size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center', alpha: stripA });
  });
}

export default defineVideo({
  id: 39,
  accent: 'rose',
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
