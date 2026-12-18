// Q24 · CNN Building Blocks — three stacked 3×3 convs beat one 7×7:
// same 7×7 receptive field, 27C² weights instead of 49C², and three ReLUs instead of one.

import {
  defineVideo, PALETTE, color, soft, shade, withAlpha, clamp, segEase,
  easeInOut, easeOut, easeOutBack, pop, rng,
  text, pill, fillRound, circle, line, flow,
  choiceCard, answerBanner, questionCard, View3D,
} from '../lib/kit.js';

const ACCENT = PALETTE.blue;
const HEAVY = PALETTE.amber;
const GOOD = PALETTE.green;

// ── Precomputed geometry ──────────────────────────────────────────────────────

// See-beat pyramid: one output cell traced back down through three 3×3 convs.
// Feature maps shrink 7×7 → 5×5 → 3×3 → 1 while that cell's receptive field on
// the input grows 3×3 → 5×5 → 7×7 (the narration's "three, five, then seven").
const SEE_CELL = 0.5;
const SEE_LEVELS = [
  { n: 7, y: 0.0, main: '7×7 input', sub: 'raw pixels' },
  { n: 5, y: 2.4, main: 'conv 1 out · 5×5', sub: 'each sees 3×3' },
  { n: 3, y: 4.8, main: 'conv 2 out · 3×3', sub: 'each sees 5×5' },
  { n: 1, y: 7.2, main: 'output · 1 cell', sub: 'sees all 7×7' },
];

// Input grid cells (7×7) for the bottom level — drawn as individual tiles.
const INPUT_CELLS = [];
for (let r = 0; r < 7; r++) {
  for (let c = 0; c < 7; c++) {
    INPUT_CELLS.push({
      x: (c - 3) * SEE_CELL,
      z: (r - 3) * SEE_CELL,
      r, c,
    });
  }
}

// Deterministic slight height variation for input cells (looks like an image).
const rand = rng(24);
const INPUT_HEIGHTS = INPUT_CELLS.map(() => 0.06 + rand() * 0.14);

// ── Shared drawing helpers ────────────────────────────────────────────────────

// Draw a flat grid level (translucent square with grid lines) in 3D.
function drawGridLevel(ctx, v, { n, y, alpha = 1, fill = null, stroke = null, cellFill = null }) {
  const half = (n * SEE_CELL) / 2;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  // Base square
  const corners = [
    v.project([-half, y, -half]), v.project([half, y, -half]),
    v.project([half, y, half]), v.project([-half, y, half]),
  ];
  if (corners.every((p) => p.visible)) {
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = color(fill); ctx.fill(); }
    if (stroke) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = color(stroke);
      ctx.stroke();
    }
  }
  // Grid lines
  if (n > 1) {
    for (let i = 1; i < n; i++) {
      const t = -half + (i * 2 * half) / n;
      v.line(ctx, [t, y, -half], [t, y, half], { color: stroke || PALETTE.ink, width: 1.5, alpha: 0.25 * alpha });
      v.line(ctx, [-half, y, t], [half, y, t], { color: stroke || PALETTE.ink, width: 1.5, alpha: 0.25 * alpha });
    }
  }
  ctx.restore();
}

// Draw a small filled 3×3 kernel plane (solid accent with white grid) at a 3D height.
function drawKernelPlane(ctx, v, { y, size = 0.62, alpha = 1 }) {
  const h = size / 2;
  const corners = [[-h, y, -h], [h, y, -h], [h, y, h], [-h, y, h]];
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  v.path(ctx, corners, { closed: true, fill: withAlpha(ACCENT, 0.8), color: ACCENT, width: 2.5, alpha });
  for (let i = 1; i <= 2; i++) {
    const t = -h + (i * size) / 3;
    v.line(ctx, [t, y, -h], [t, y, h], { color: PALETTE.white, width: 2, alpha: 0.85 * alpha });
    v.line(ctx, [-h, y, t], [h, y, t], { color: PALETTE.white, width: 2, alpha: 0.85 * alpha });
  }
  ctx.restore();
}

// Draw a ReLU activation icon: a mini function plot — axes, flat along the
// x-axis, then a ramp from the knee. The axes keep it from reading as a check mark.
function drawReluBend(ctx, x, y, size, { alpha = 1, color: col = ACCENT, lit = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  const s = size;
  const axisY = y + s * 0.8;
  const axisX = x - s * 1.25;
  line(ctx, axisX, axisY, x + s * 1.25, axisY, { color: PALETTE.muted, width: 2.5, alpha: 0.55 });
  line(ctx, axisX, axisY, axisX, y - s * 0.95, { color: PALETTE.muted, width: 2.5, alpha: 0.55 });
  // ReLU curve: flat on the axis, then a ramp from the knee.
  ctx.beginPath();
  ctx.moveTo(x - s * 1.1, axisY);
  ctx.lineTo(x, axisY);
  ctx.lineTo(x + s * 0.95, axisY - s * 1.5);
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color(col);
  ctx.globalAlpha *= 0.3 + 0.7 * lit;
  ctx.stroke();
  // Glow dot at the knee.
  if (lit > 0.3) {
    circle(ctx, x, axisY, 5 + 4 * lit, { fill: col, alpha: lit });
  }
  ctx.restore();
}

// ── Hook ──────────────────────────────────────────────────────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 280, w: 936, text: env.entry.question, accent: ACCENT, size: 50, p: appear,
    kicker: 'THE QUESTION · Q24',
  });

  // Teaser: three thin 3×3 slabs stacked (left) vs one thick 7×7 slab (right).
  const cy = card.y + card.h + 80;
  const reveal = segEase(beat.local, 0.5, 1.3, easeOut);
  ctx.save();
  ctx.globalAlpha *= reveal;

  const midY = cy + 190;

  // Left: three horizontal 3×3 slabs stacked like network layers.
  const leftX = 290;
  const slabW = 240;
  const slabH = 72;
  const slabGap = 20;
  const stackTop = midY - 50;
  for (let i = 0; i < 3; i++) {
    const enter = segEase(beat.local, 0.6 + i * 0.15, 1.1 + i * 0.15, easeOutBack);
    if (enter <= 0) continue;
    const sy = stackTop + i * (slabH + slabGap) + (1 - enter) * 30;
    ctx.save();
    ctx.globalAlpha *= clamp(enter);
    const sx = leftX - slabW / 2;
    fillRound(ctx, sx, sy, slabW, slabH, 14, soft(ACCENT, 0.4), {
      stroke: withAlpha(ACCENT, 0.55), strokeWidth: 2.5,
    });
    // 3×3 grid pattern on the slab face.
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const gx = sx + 14 + c * ((slabW - 28) / 3);
        const gy = sy + 10 + r * ((slabH - 20) / 3);
        fillRound(ctx, gx, gy, (slabW - 28) / 3 - 5, (slabH - 20) / 3 - 4, 4, withAlpha(ACCENT, 0.3), {});
      }
    }
    text(ctx, '3×3', leftX, sy + slabH / 2 + 2, {
      size: 26, weight: 800, family: 'mono', color: ACCENT, align: 'center', baseline: 'middle',
    });
    ctx.restore();
  }
  // Weight label under left stack.
  const lw = pop(beat.local, 1.3, 0.5);
  if (lw > 0) {
    const ly = stackTop + 3 * (slabH + slabGap) + 4;
    pill(ctx, '27C²', leftX, ly, {
      bg: ACCENT, fg: PALETTE.white, size: 36, padX: 24, padY: 12, align: 'center', alpha: lw,
      shadow: { color: withAlpha(ACCENT, 0.3), blur: 16, y: 6 },
    });
    text(ctx, 'three 3×3 convs', leftX, ly + 72, {
      size: 26, weight: 700, family: 'body', color: PALETTE.inkSoft, align: 'center', alpha: lw,
    });
  }

  // Right: one thick 7×7 slab.
  const rightX = 790;
  const rEnter = segEase(beat.local, 0.7, 1.3, easeOutBack);
  if (rEnter > 0) {
    ctx.save();
    ctx.globalAlpha *= clamp(rEnter);
    const bw = 260;
    const bh = 240;
    const bx = rightX - bw / 2;
    const by = stackTop + 10 + (1 - rEnter) * 30;
    // Thick bottom edge for depth.
    fillRound(ctx, bx, by + 18, bw, bh, 18, shade(HEAVY, -0.3), {});
    fillRound(ctx, bx, by, bw, bh, 18, soft(HEAVY, 0.35), {
      stroke: withAlpha(HEAVY, 0.65), strokeWidth: 4,
    });
    // 7×7 grid pattern.
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const gx = bx + 14 + c * ((bw - 28) / 7);
        const gy = by + 14 + r * ((bh - 28) / 7);
        fillRound(ctx, gx, gy, (bw - 28) / 7 - 3, (bh - 28) / 7 - 3, 3, withAlpha(HEAVY, 0.2), {});
      }
    }
    text(ctx, '7×7', rightX, by + bh / 2 + 2, {
      size: 36, weight: 800, family: 'mono', color: shade(HEAVY, -0.35), align: 'center', baseline: 'middle',
    });
    ctx.restore();
  }
  const rw = pop(beat.local, 1.5, 0.5);
  if (rw > 0) {
    const ly = stackTop + 3 * (slabH + slabGap) + 4;
    pill(ctx, '49C²', rightX, ly, {
      bg: HEAVY, fg: PALETTE.white, size: 36, padX: 24, padY: 12, align: 'center', alpha: rw,
      shadow: { color: withAlpha(HEAVY, 0.3), blur: 16, y: 6 },
    });
    text(ctx, 'one 7×7 conv', rightX, ly + 72, {
      size: 26, weight: 700, family: 'body', color: PALETTE.inkSoft, align: 'center', alpha: rw,
    });
  }

  // VS badge in the middle.
  const vsP = pop(beat.local, 1.7, 0.4);
  if (vsP > 0) {
    circle(ctx, 540, midY + 60, 48 * vsP, { fill: PALETTE.ink, alpha: vsP });
    text(ctx, 'VS', 540, midY + 62, {
      size: 30, weight: 800, family: 'display', color: PALETTE.paper, align: 'center', baseline: 'middle', alpha: vsP,
    });
  }

  ctx.restore();
}

// ── See: the receptive-field pyramid ─────────────────────────────────────────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;

  pill(ctx, 'PICTURE IT · RECEPTIVE FIELD', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, letterSpacing: 1.2,
    alpha: segEase(beat.local, 0, 0.5, easeOut),
  });

  const v = new View3D({
    cx: 400, cy: 1130, scale: 106,
    yaw: -0.5 + Math.sin(t * 0.3) * 0.05,
    pitch: 0.43, dist: 21,
  });

  // Soft floor grid under the input.
  v.grid(ctx, { plane: 'xz', at: -0.05, a: [-2.3, 2.3], b: [-2.3, 2.3], step: SEE_CELL, color: PALETTE.ink, alpha: 0.06, width: 1.5 });

  // Build progress per level: input first, then each conv map rises into place.
  const levelP = SEE_LEVELS.map((_, i) =>
    i === 0
      ? segEase(p, 0, 0.12, easeOut)
      : segEase(p, 0.08 + (i - 1) * 0.22, 0.08 + (i - 1) * 0.22 + 0.28, easeOut));

  // Cone beams: corresponding corners of adjacent levels (straight 3D lines,
  // because the level half-widths shrink linearly with height).
  const CORNERS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let i = 0; i < SEE_LEVELS.length - 1; i++) {
    const beamP = segEase(p, 0.12 + i * 0.22, 0.12 + i * 0.22 + 0.22, easeOut);
    if (beamP <= 0) continue;
    const lo = SEE_LEVELS[i], hi = SEE_LEVELS[i + 1];
    const loHalf = (lo.n * SEE_CELL) / 2, hiHalf = (hi.n * SEE_CELL) / 2;
    const loY = lo.y * levelP[i], hiY = hi.y * levelP[i + 1];
    for (const [sx, sz] of CORNERS) {
      v.line(ctx, [sx * hiHalf, hiY, sz * hiHalf], [sx * loHalf, loY, sz * loHalf], {
        color: withAlpha(ACCENT, 0.4), width: 2.5, alpha: beamP, dash: [7, 7],
      });
    }
  }

  // Levels, bottom to top.
  for (let i = 0; i < SEE_LEVELS.length; i++) {
    const level = SEE_LEVELS[i];
    const lp = levelP[i];
    if (lp <= 0) continue;
    const riseY = level.y * lp;

    if (i === 0) {
      // Input: individual tiles with slight height variation (looks like an image).
      for (let k = 0; k < INPUT_CELLS.length; k++) {
        const cell = INPUT_CELLS[k];
        const h = INPUT_HEIGHTS[k] * lp;
        v.box(ctx, {
          x: cell.x, y: riseY + h / 2, z: cell.z,
          w: SEE_CELL * 0.88, h, d: SEE_CELL * 0.88,
          fill: soft(ACCENT, 0.55), stroke: withAlpha(ACCENT, 0.3), strokeWidth: 1.5,
          alpha: lp,
        });
      }
    } else {
      drawGridLevel(ctx, v, {
        n: level.n, y: riseY, alpha: lp,
        fill: withAlpha(soft(ACCENT, 0.7), 0.45),
        stroke: withAlpha(ACCENT, 0.6),
      });
    }

    // Filled 3×3 kernel plane between this level and the one above.
    if (i < SEE_LEVELS.length - 1) {
      const kp = segEase(p, 0.16 + i * 0.22, 0.16 + i * 0.22 + 0.2, easeOut);
      if (kp > 0) {
        const midY = ((level.y + SEE_LEVELS[i + 1].y) / 2) * Math.min(lp, levelP[i + 1]);
        drawKernelPlane(ctx, v, { y: midY, alpha: kp });
      }
    }
  }

  // Particles rising up the cone edges once the stack is built.
  const flowP = segEase(p, 0.72, 0.9, easeOut);
  if (flowP > 0) {
    const inHalf = (SEE_LEVELS[0].n * SEE_CELL) / 2;
    const outHalf = (SEE_LEVELS[3].n * SEE_CELL) / 2;
    const topY = SEE_LEVELS[3].y;
    for (const [sx, sz] of CORNERS) {
      const a = v.project([sx * inHalf, 0, sz * inHalf]);
      const b = v.project([sx * outHalf, topY, sz * outHalf]);
      if (a.visible && b.visible) {
        flow(ctx, [[a.x, a.y], [b.x, b.y]], {
          t, count: 3, color: ACCENT, size: 6, speed: 0.22,
          alpha: 0.55 * flowP, phase: sx * 0.13 + sz * 0.07,
        });
      }
    }
  }

  // Level labels anchored to each level's back-right corner, with a leader line.
  const LABEL_X = 700;
  for (let i = 0; i < SEE_LEVELS.length; i++) {
    const level = SEE_LEVELS[i];
    const a = segEase(beat.local, 0.55 + i * 0.14, 1.05 + i * 0.14, easeOut);
    if (a <= 0) continue;
    const half = (level.n * SEE_CELL) / 2;
    const anchor = v.project([half, level.y * levelP[i], -half]);
    if (!anchor.visible) continue;
    ctx.save();
    ctx.globalAlpha *= a;
    line(ctx, anchor.x + 10, anchor.y, LABEL_X - 16, anchor.y, {
      color: withAlpha(PALETTE.ink, 0.3), width: 2, dash: [5, 6],
    });
    circle(ctx, anchor.x, anchor.y, 5, { fill: ACCENT });
    text(ctx, level.main, LABEL_X, anchor.y + 2, {
      size: 28, weight: 800, family: 'display', color: PALETTE.ink,
    });
    text(ctx, level.sub, LABEL_X, anchor.y + 36, {
      size: 26, weight: 600, family: 'body', color: PALETTE.muted,
    });
    ctx.restore();
  }

  // Bottom annotation.
  const noteP = segEase(beat.local, 1.5, 2.1, easeOut);
  if (noteP > 0) {
    pill(ctx, 'three 3×3 convs  →  one 7×7 field', 540, 1288, {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 30, padX: 28, padY: 14, align: 'center', alpha: noteP,
      shadow: { color: withAlpha(ACCENT, 0.15), blur: 20, y: 8 },
    });
  }
}

// ── Test: rule out the traps ─────────────────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'WHY THREE 3×3 INSTEAD OF ONE 7×7?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    A: 'VGG has no skips — that is ResNet',
    B: 'weights drop; activations grow',
    D: 'stride stays 1; pooling downsamples',
  };

  let y = 330;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.1 + i * 0.14, 0.6 + i * 0.14, easeOut);
    const isCorrect = opt.correct;
    const ruledOut = !isCorrect ? segEase(beat.local, 1.0 + i * 0.22, 1.5 + i * 0.22, easeInOut) : 0;
    const state = isCorrect ? 'focus' : ruledOut > 0.5 ? 'wrong' : 'idle';

    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 32, alpha: enter, appear: enter,
    });

    if (!isCorrect && ruledOut > 0.05) {
      ctx.save();
      ctx.globalAlpha *= clamp(ruledOut);
      const noteY = y + card.h + 8;
      fillRound(ctx, 72, noteY, 936, 46, 23, withAlpha(PALETTE.redSoft, 0.92), {
        stroke: withAlpha(PALETTE.red, 0.2), strokeWidth: 2,
      });
      text(ctx, `✕  ${traps[opt.letter]}`, 540, noteY + 24, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 54;
    }
    y += card.h + 26;
  });

  // Hint chip at the bottom.
  const hintP = pop(beat.local, 2.4, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: count weights, field size, ReLUs', 540, Math.min(y + 10, 1280), {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 27, padX: 24, padY: 14, align: 'center', alpha: hintP,
    });
  }
}

// ── Why: answer + weight/ReLU comparison ─────────────────────────────────────

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optC = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.5, easeOut);

  // Correct option card.
  const card = choiceCard(ctx, {
    x: 72, y: 232, w: 936, letter: optC.letter, text: optC.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });

  // Answer banner.
  const banner = answerBanner(ctx, {
    x: 72, y: 232 + card.h + 16, w: 936, letter: optC.letter,
    text: 'Three 3×3 layers cover the same 7×7 field with 27C² weights instead of 49C², plus two extra ReLUs.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 28,
  });

  // Side-by-side comparison below.
  const top = 232 + card.h + 16 + banner.h + 36;
  const cmpP = segEase(beat.local, 0.5, 1.1, easeOut);
  ctx.save();
  ctx.globalAlpha *= cmpP;

  const colW = 440;
  const leftX = 72;
  const rightX = 1080 - 72 - colW;
  const panelY = top;
  const panelH = 480;

  // Left panel: three stacked 3×3 (the VGG way).
  fillRound(ctx, leftX, panelY, colW, panelH, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 24, y: 10 },
  });
  pill(ctx, 'VGG STACK', leftX + colW / 2, panelY + 20, {
    bg: soft(ACCENT, 0.86), fg: ACCENT, size: 26, padX: 18, padY: 10, align: 'center', letterSpacing: 1,
  });

  // Three small slabs stacked vertically.
  const slabW = 200;
  const slabH = 56;
  const slabGap = 14;
  const stackTop = panelY + 90;
  for (let i = 0; i < 3; i++) {
    const sp = segEase(beat.local, 0.6 + i * 0.15, 1.1 + i * 0.15, easeOutBack);
    if (sp <= 0) continue;
    const sy = stackTop + i * (slabH + slabGap) + (1 - sp) * 30;
    ctx.save();
    ctx.globalAlpha *= clamp(sp);
    // 3×3 grid on the slab face
    fillRound(ctx, leftX + (colW - slabW) / 2, sy, slabW, slabH, 12, soft(ACCENT, 0.45), {
      stroke: withAlpha(ACCENT, 0.5), strokeWidth: 2,
    });
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const gx = leftX + (colW - slabW) / 2 + 12 + c * ((slabW - 24) / 3);
        const gy = sy + 8 + r * ((slabH - 16) / 3);
        fillRound(ctx, gx, gy, (slabW - 24) / 3 - 4, (slabH - 16) / 3 - 4, 4, withAlpha(ACCENT, 0.25), {});
      }
    }
    text(ctx, '3×3', leftX + colW / 2, sy + slabH / 2 + 2, {
      size: 24, weight: 800, family: 'mono', color: ACCENT, align: 'center', baseline: 'middle',
    });
    // ReLU bend to the right of each slab.
    drawReluBend(ctx, leftX + colW - 48, sy + slabH / 2, 20, {
      alpha: sp, color: ACCENT, lit: segEase(beat.local, 1.2 + i * 0.15, 1.6 + i * 0.15, easeOut),
    });
    ctx.restore();
  }

  // Weight total for the stack.
  const wP = pop(beat.local, 1.5, 0.5);
  if (wP > 0) {
    const wy = stackTop + 3 * (slabH + slabGap) + 8;
    pill(ctx, '27C² weights', leftX + colW / 2, wy, {
      bg: ACCENT, fg: PALETTE.white, size: 30, padX: 22, padY: 12, align: 'center', alpha: wP,
      shadow: { color: withAlpha(ACCENT, 0.3), blur: 18, y: 8 },
    });
    text(ctx, '3 ReLUs', leftX + colW / 2, wy + 86, {
      size: 28, weight: 800, family: 'display', color: ACCENT, align: 'center', alpha: wP,
    });
  }

  // Right panel: one 7×7 slab (the heavy way).
  fillRound(ctx, rightX, panelY, colW, panelH, 28, PALETTE.white, {
    stroke: withAlpha(HEAVY, 0.3), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 24, y: 10 },
  });
  pill(ctx, 'ONE 7×7', rightX + colW / 2, panelY + 20, {
    bg: soft(HEAVY, 0.86), fg: shade(HEAVY, -0.2), size: 24, padX: 18, padY: 10, align: 'center', letterSpacing: 1,
  });

  // One big thick slab.
  const bigP = segEase(beat.local, 0.8, 1.4, easeOutBack);
  if (bigP > 0) {
    const bw = 260;
    const bh = 200;
    const bx = rightX + (colW - bw) / 2;
    const by = panelY + 100 + (1 - bigP) * 30;
    ctx.save();
    ctx.globalAlpha *= clamp(bigP);
    // Thick 3D-ish slab: draw a darker bottom edge for depth.
    fillRound(ctx, bx, by + 12, bw, bh, 16, shade(HEAVY, -0.25), {});
    fillRound(ctx, bx, by, bw, bh, 16, soft(HEAVY, 0.4), {
      stroke: withAlpha(HEAVY, 0.6), strokeWidth: 3,
    });
    // 7×7 grid on the face.
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const gx = bx + 14 + c * ((bw - 28) / 7);
        const gy = by + 14 + r * ((bh - 28) / 7);
        fillRound(ctx, gx, gy, (bw - 28) / 7 - 3, (bh - 28) / 7 - 3, 3, withAlpha(HEAVY, 0.22), {});
      }
    }
    text(ctx, '7×7', rightX + colW / 2, by + bh / 2 + 2, {
      size: 34, weight: 800, family: 'mono', color: shade(HEAVY, -0.3), align: 'center', baseline: 'middle',
    });
    // Single ReLU bend.
    drawReluBend(ctx, rightX + colW - 48, by + bh / 2, 20, {
      alpha: bigP, color: HEAVY, lit: segEase(beat.local, 1.4, 1.8, easeOut),
    });
    ctx.restore();
  }

  // Weight total for the single slab.
  const w2P = pop(beat.local, 1.6, 0.5);
  if (w2P > 0) {
    const wy = panelY + 340;
    pill(ctx, '49C² weights', rightX + colW / 2, wy, {
      bg: HEAVY, fg: PALETTE.white, size: 30, padX: 22, padY: 12, align: 'center', alpha: w2P,
      shadow: { color: withAlpha(HEAVY, 0.3), blur: 18, y: 8 },
    });
    text(ctx, '1 ReLU', rightX + colW / 2, wy + 86, {
      size: 28, weight: 800, family: 'display', color: shade(HEAVY, -0.2), align: 'center', alpha: w2P,
    });
  }

  ctx.restore();

  // Bottom verdict bar.
  const vP = pop(beat.local, 2.0, 0.5);
  if (vP > 0) {
    const vy = Math.min(top + panelH + 24, 1310);
    fillRound(ctx, 72, vy, 936, 64, 22, withAlpha(GOOD, 0.1), {
      stroke: withAlpha(GOOD, 0.35), strokeWidth: 2.5, alpha: vP,
    });
    text(ctx, '45% fewer weights  ·  same 7×7 field  ·  3× the non-linearity', 540, vy + 33, {
      size: 28, weight: 700, family: 'body', color: PALETTE.greenInk, align: 'center', baseline: 'middle', alpha: vP,
    });
  }
}

// ── Recap ────────────────────────────────────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 25, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big inequality.
  const y0 = 480;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, '27C²', -180, 0, {
    size: 130, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -3,
  });
  text(ctx, '<', 0, 0, {
    size: 130, weight: 800, family: 'display', color: PALETTE.ink, align: 'center',
  });
  text(ctx, '49C²', 200, 0, {
    size: 130, weight: 800, family: 'display', color: HEAVY, align: 'center', letterSpacing: -3,
  });
  // Underline sweep.
  fillRound(ctx, -320, 40, 640 * segEase(beat.local, 0.25, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  text(ctx, 'same 7×7 receptive field', 540, y0 + 110, {
    size: 36, weight: 700, family: 'body', color: PALETTE.inkSoft, align: 'center',
    alpha: segEase(beat.local, 0.4, 0.9, easeOut),
  });

  // Formula card.
  const fP = segEase(beat.local, 0.5, 1.1, easeOut);
  ctx.save();
  ctx.globalAlpha *= fP;
  const fy = 720;
  fillRound(ctx, 152, fy, 776, 130, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.2), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
  });
  text(ctx, '3 × (3×3·C²)  =  27C²   vs   7×7·C²  =  49C²', 540, fy + 65, {
    size: 34, weight: 700, family: 'mono', color: PALETTE.ink, align: 'center', baseline: 'middle',
  });
  ctx.restore();

  // Supporting chips.
  const chips = [
    { label: 'same 7×7 field', col: ACCENT },
    { label: '45% fewer weights', col: GOOD },
    { label: '3 ReLUs vs 1', col: ACCENT },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.8 + i * 0.18, 1.3 + i * 0.18, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 920 + i * 76, {
      bg: soft(chip.col, 0.88), fg: chip.col === GOOD ? PALETTE.greenInk : shade(chip.col, -0.15),
      size: 30, padX: 28, padY: 16, align: 'center', alpha: a,
    });
  });

  // Bottom mnemonic.
  const mP = segEase(beat.local, 1.3, 1.8, easeOut);
  if (mP > 0) {
    text(ctx, 'stack small, see big, spend less', 540, 1220, {
      size: 32, weight: 700, family: 'display', color: PALETTE.muted, align: 'center', alpha: mP,
    });
  }

  ctx.restore();
}

// ── Scene definition ──────────────────────────────────────────────────────────

export default defineVideo({
  id: 24,
  accent: 'blue',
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
