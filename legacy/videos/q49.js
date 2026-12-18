// Q49 · Transformers & Self-Supervision — DINO prevents collapse with teacher centering + sharpening via EMA.
// Visual arc: two opposite collapse modes (winner-take-all vs flat-uniform), two opposite fixes
// (centering subtracts running mean, sharpening applies low temperature), EMA teacher sync beam.

import {
  defineVideo, PALETTE, color, soft, shade, withAlpha, mix, clamp, lerp, seg, segEase, easeInOut, easeOut, easeOutBack, pop, rng,
  text, wrapText, pill, fillRound, strokeRound, circle, line, arrow, flow, polyline, bezier,
  choiceCard, answerBanner, questionCard, drawCheck, drawCross, View3D,
} from '../lib/kit.js';

const ACCENT = PALETTE.amber;
const ACCENT_DARK = shade(ACCENT, -0.25);
const TEAL = PALETTE.teal;
const RED = PALETTE.red;
const GREEN = PALETTE.green;
const INK = PALETTE.ink;
const MUTED = PALETTE.muted;

// ── Precomputed distribution data (K output dimensions) ──────────────────────
const K = 6;
// Winner-take-all collapse: one dimension eats everything.
const COLLAPSE_WINNER = [0.02, 0.03, 0.88, 0.02, 0.03, 0.02];
// Uniform collapse: every dimension equal (trivial flat output).
const COLLAPSE_UNIFORM = [0.167, 0.167, 0.166, 0.167, 0.167, 0.166];
// Healthy sharp distribution after centering + sharpening.
const HEALTHY = [0.04, 0.10, 0.40, 0.28, 0.12, 0.06];
// Healthy but flatter (centered, before sharpening).
const CENTERED_ONLY = [0.10, 0.16, 0.24, 0.22, 0.16, 0.12];

// ── Helper: 2D distribution bar row ──────────────────────────────────────────
// Draws K vertical bars in a bounded box. `values` are probabilities 0..1.
// opts: { barW, gap, accent, alpha, highlight (index), label, labelColor, baseY, maxH, showValues }
function drawDistBars2D(ctx, cx, baseY, values, {
  barW = 56, gap = 18, maxH = 220, accent = ACCENT, alpha = 1,
  highlight = -1, dimOthers = false, valueLabels = false, barRadius = 10,
} = {}) {
  const n = values.length;
  const totalW = n * barW + (n - 1) * gap;
  const x0 = cx - totalW / 2;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  for (let i = 0; i < n; i++) {
    const v = clamp(values[i], 0, 1);
    const h = Math.max(8, v * maxH);
    const bx = x0 + i * (barW + gap);
    const isHi = i === highlight;
    const a = dimOthers && !isHi ? 0.3 : 1;
    const col = isHi ? accent : soft(accent, 0.55);
    ctx.save();
    ctx.globalAlpha *= a;
    fillRound(ctx, bx, baseY - h, barW, h, barRadius, col, {
      stroke: isHi ? withAlpha(ACCENT_DARK, 0.5) : null,
      strokeWidth: 2.5,
    });
    if (valueLabels && v > 0.05) {
      text(ctx, v.toFixed(2), bx + barW / 2, baseY - h - 14, {
        size: 26, weight: 700, family: 'mono', color: isHi ? ACCENT_DARK : MUTED, align: 'center',
      });
    }
    ctx.restore();
  }
  // Baseline
  line(ctx, x0 - 12, baseY, x0 + totalW + 12, baseY, { color: withAlpha(INK, 0.25), width: 3 });
  ctx.restore();
  return { x0, totalW, baseY };
}

// ── Helper: mini network node (student/teacher box) ──────────────────────────
function drawNetNode(ctx, cx, cy, w, h, label, sublabel, {
  accent = ACCENT, alpha = 1, glow = 0, dashed = false,
} = {}) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  // Outer glow
  if (glow > 0) {
    ctx.save();
    ctx.shadowColor = withAlpha(accent, 0.5 * glow);
    ctx.shadowBlur = 40 * glow;
    fillRound(ctx, cx - w / 2, cy - h / 2, w, h, 24, withAlpha(accent, 0.08), {});
    ctx.restore();
  }
  fillRound(ctx, cx - w / 2, cy - h / 2, w, h, 24, PALETTE.white, {
    stroke: withAlpha(accent, 0.55), strokeWidth: 3.5,
    shadow: { color: 'rgba(21,22,28,0.08)', blur: 24, y: 10 },
  });
  // Inner accent bar
  fillRound(ctx, cx - w / 2 + 14, cy - h / 2 + 14, 8, h - 28, 4, accent, {});
  text(ctx, label, cx + 8, cy - 8, { size: 34, weight: 800, family: 'display', color: INK, align: 'center' });
  text(ctx, sublabel, cx + 8, cy + 30, { size: 26, weight: 600, family: 'mono', color: accent, align: 'center' });
  ctx.restore();
}

// ── Helper: small crop thumbnail (augmented view) ────────────────────────────
function drawCropThumb(ctx, cx, cy, size, seed, { alpha = 1, accent = ACCENT, rot = 0 } = {}) {
  const rand = rng(seed);
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  const half = size / 2;
  fillRound(ctx, -half, -half, size, size, 12, PALETTE.white, {
    stroke: withAlpha(accent, 0.4), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.1)', blur: 12, y: 6 },
  });
  // Deterministic pseudo-image: colored blocks
  const cells = 4;
  const cs = (size - 16) / cells;
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const v = rand();
      const col = mix(soft(accent, 0.9), accent, v * 0.7);
      fillRound(ctx, -half + 8 + c * cs, -half + 8 + r * cs, cs - 3, cs - 3, 4, col, {});
    }
  }
  ctx.restore();
}

// ── HOOK ─────────────────────────────────────────────────────────────────────
function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 260, w: 936, text: env.entry.question, accent: ACCENT, size: 46, p: appear,
    kicker: 'THE QUESTION · Q49',
  });

  // Two collapse-mode teasers side by side below the card.
  const topY = card.y + card.h + 70;
  const reveal = segEase(beat.local, 0.6, 1.4, easeOut);
  if (reveal <= 0) return;

  const panelW = 440;
  const panelH = 340;
  const gapX = 56;
  const leftX = 540 - panelW - gapX / 2;
  const rightX = 540 + gapX / 2;

  ctx.save();
  ctx.globalAlpha *= reveal;

  // Left panel: winner-take-all collapse
  fillRound(ctx, leftX, topY, panelW, panelH, 28, PALETTE.white, {
    stroke: withAlpha(RED, 0.25), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 20, y: 8 },
  });
  pill(ctx, 'COLLAPSE MODE 1', leftX + panelW / 2, topY + 20, {
    bg: soft(RED, 0.88), fg: PALETTE.redInk, size: 26, padX: 16, padY: 8, align: 'center', letterSpacing: 1,
  });
  const pulse1 = 0.5 + 0.5 * Math.sin(t * 3.2);
  drawDistBars2D(ctx, leftX + panelW / 2, topY + panelH - 60, COLLAPSE_WINNER, {
    barW: 44, gap: 14, maxH: 180, accent: RED, highlight: 2,
  });
  // Pulsing ring on the dominant bar
  const winX = leftX + panelW / 2 - (K * 44 + (K - 1) * 14) / 2 + 2 * (44 + 14) + 22;
  const winH = COLLAPSE_WINNER[2] * 180;
  const winTopY = topY + panelH - 60 - winH;
  circle(ctx, winX, winTopY - 24, 22 + pulse1 * 8, {
    stroke: RED, width: 4, alpha: 0.7 + pulse1 * 0.3,
  });
  circle(ctx, winX, winTopY - 24, 8, { fill: RED, alpha: 0.9 });
  text(ctx, 'one dimension wins all', leftX + panelW / 2, topY + panelH - 18, {
    size: 26, weight: 700, family: 'body', color: PALETTE.redInk, align: 'center',
  });

  // Right panel: uniform collapse
  fillRound(ctx, rightX, topY, panelW, panelH, 28, PALETTE.white, {
    stroke: withAlpha(RED, 0.25), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 20, y: 8 },
  });
  pill(ctx, 'COLLAPSE MODE 2', rightX + panelW / 2, topY + 20, {
    bg: soft(RED, 0.88), fg: PALETTE.redInk, size: 26, padX: 16, padY: 8, align: 'center', letterSpacing: 1,
  });
  drawDistBars2D(ctx, rightX + panelW / 2, topY + panelH - 60, COLLAPSE_UNIFORM, {
    barW: 44, gap: 14, maxH: 180, accent: MUTED,
  });
  // Flat line across the tops
  const flatY = topY + panelH - 60 - 0.167 * 180;
  line(ctx, rightX + 30, flatY, rightX + panelW - 30, flatY, {
    color: withAlpha(RED, 0.6), width: 3, dash: [8, 6],
  });
  text(ctx, 'every dimension equal', rightX + panelW / 2, topY + panelH - 18, {
    size: 26, weight: 700, family: 'body', color: PALETTE.redInk, align: 'center',
  });

  ctx.restore();

  // Big question mark between the panels
  const qPulse = 0.5 + 0.5 * Math.sin(t * 2.4);
  text(ctx, '?', 540, topY + panelH / 2 + 20, {
    size: 120 + qPulse * 20, weight: 800, family: 'display', color: withAlpha(ACCENT, 0.85), align: 'center', baseline: 'middle',
  });
}

// ── SEE ──────────────────────────────────────────────────────────────────────
function drawSee(ctx, t, env) {
  const beat = env.phase('see');

  // ── Top: Student + Teacher network diagram ──
  const nodeW = 270;
  const nodeH = 110;
  const studentX = 310;
  const teacherX = 770;
  const nodeCY = 390;

  // Student node
  const sAppear = segEase(beat.local, 0.1, 0.7, easeOut);
  drawNetNode(ctx, studentX, nodeCY, nodeW, nodeH, 'STUDENT', 'gradient updates', {
    accent: ACCENT, alpha: sAppear, glow: 0.6 + 0.4 * Math.sin(t * 2.5),
  });

  // Teacher node
  const tAppear = segEase(beat.local, 0.35, 0.95, easeOut);
  drawNetNode(ctx, teacherX, nodeCY, nodeW, nodeH, 'TEACHER', 'EMA · no grad', {
    accent: TEAL, alpha: tAppear, glow: 0.4 + 0.3 * Math.sin(t * 2.5 + 1),
  });

  // EMA sync beam between the nodes (dotted, traveling pulses)
  const beamAppear = segEase(beat.local, 0.6, 1.2, easeOut);
  if (beamAppear > 0) {
    const beamY = nodeCY;
    const beamX0 = studentX + nodeW / 2 + 8;
    const beamX1 = teacherX - nodeW / 2 - 8;
    ctx.save();
    ctx.globalAlpha *= beamAppear;
    line(ctx, beamX0, beamY, beamX1, beamY, {
      color: withAlpha(TEAL, 0.7), width: 4, dash: [4, 10],
    });
    const beamLen = beamX1 - beamX0;
    for (let i = 0; i < 3; i++) {
      const frac = ((t * 0.3 + i / 3) % 1);
      const px = beamX0 + frac * beamLen;
      circle(ctx, px, beamY, 7, { fill: TEAL, alpha: 0.9 * Math.sin(frac * Math.PI) });
    }
    text(ctx, 'EMA', (beamX0 + beamX1) / 2, beamY - 26, {
      size: 26, weight: 800, family: 'mono', color: shade(TEAL, -0.2), align: 'center', letterSpacing: 2,
    });
    ctx.restore();
  }

  // Two crop inputs above student
  const cropAppear = segEase(beat.local, 0.2, 0.8, easeOut);
  if (cropAppear > 0) {
    const cropY = 245;
    drawCropThumb(ctx, studentX - 55, cropY, 64, 4901, { alpha: cropAppear, accent: ACCENT, rot: -0.08 });
    drawCropThumb(ctx, studentX + 55, cropY, 64, 4902, { alpha: cropAppear, accent: ACCENT, rot: 0.06 });
    arrow(ctx, studentX - 55, cropY + 36, studentX - 25, nodeCY - nodeH / 2 - 4, {
      color: withAlpha(ACCENT, 0.6), width: 3, head: 14, alpha: cropAppear,
    });
    arrow(ctx, studentX + 55, cropY + 36, studentX + 25, nodeCY - nodeH / 2 - 4, {
      color: withAlpha(ACCENT, 0.6), width: 3, head: 14, alpha: cropAppear,
    });
    text(ctx, '2 crops', studentX, cropY - 48, {
      size: 26, weight: 700, family: 'body', color: MUTED, align: 'center', alpha: cropAppear,
    });
  }

  // One crop above teacher
  const tCropAppear = segEase(beat.local, 0.5, 1.1, easeOut);
  if (tCropAppear > 0) {
    const cropY = 245;
    drawCropThumb(ctx, teacherX, cropY, 64, 4903, { alpha: tCropAppear, accent: TEAL, rot: 0.04 });
    arrow(ctx, teacherX, cropY + 36, teacherX, nodeCY - nodeH / 2 - 4, {
      color: withAlpha(TEAL, 0.6), width: 3, head: 14, alpha: tCropAppear,
    });
  }

  // ── Bottom: output distribution with centering + sharpening animation ──
  const distTop = 560;
  const panelH = 640;
  const distAppear = segEase(beat.local, 0.8, 1.5, easeOut);
  if (distAppear <= 0) return;

  ctx.save();
  ctx.globalAlpha *= distAppear;

  // Panel background
  fillRound(ctx, 92, distTop, 896, panelH, 32, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.15), strokeWidth: 2,
    shadow: { color: 'rgba(21,22,28,0.05)', blur: 24, y: 10 },
  });

  // Static title
  pill(ctx, 'OUTPUT DISTRIBUTION', 540, distTop + 20, {
    bg: soft(ACCENT, 0.86), fg: ACCENT_DARK, size: 26, padX: 20, padY: 8, align: 'center', letterSpacing: 1.5,
  });

  // Phase logic
  const p = beat.p;
  const baseY = distTop + 470;
  const maxH = 250;

  let values;
  let phaseLabel;
  let phaseColor;

  if (p < 0.35) {
    const q = segEase(p, 0, 0.35, easeInOut);
    values = COLLAPSE_WINNER.map((v, i) => lerp(1 / K, v, q));
    phaseLabel = 'raw output → one bar eats all';
    phaseColor = RED;
  } else if (p < 0.65) {
    const q = segEase(p, 0.35, 0.65, easeInOut);
    values = COLLAPSE_WINNER.map((v, i) => lerp(v, CENTERED_ONLY[i], q));
    phaseLabel = 'centering: subtract running mean';
    phaseColor = ACCENT;
  } else {
    const q = segEase(p, 0.65, 1.0, easeInOut);
    values = CENTERED_ONLY.map((v, i) => lerp(v, HEALTHY[i], q));
    phaseLabel = 'sharpening: low temperature';
    phaseColor = TEAL;
  }

  // Phase label as colored text (no pill, saves vertical space)
  text(ctx, phaseLabel, 540, distTop + 92, {
    size: 30, weight: 800, family: 'display', color: shade(phaseColor, -0.15), align: 'center',
  });

  // Draw the bars
  const highlightIdx = p < 0.35 ? 2 : (p < 0.65 ? -1 : 2);
  drawDistBars2D(ctx, 540, baseY, values, {
    barW: 80, gap: 28, maxH, accent: phaseColor, highlight: highlightIdx,
    dimOthers: p < 0.35, valueLabels: true,
  });

  // Annotation for centering phase: down arrow + "− mean" on dominant bar
  if (p >= 0.35 && p < 0.65) {
    const q = segEase(p, 0.35, 0.55, easeOut);
    ctx.save();
    ctx.globalAlpha *= q;
    const barX = 540 - (K * 80 + (K - 1) * 28) / 2 + 2 * (80 + 28) + 40;
    const barTop = baseY - COLLAPSE_WINNER[2] * maxH;
    arrow(ctx, barX, barTop - 50, barX, barTop - 8, {
      color: ACCENT, width: 5, head: 18,
    });
    text(ctx, '− mean', barX + 90, barTop - 30, {
      size: 26, weight: 800, family: 'mono', color: ACCENT_DARK, align: 'left',
    });
    ctx.restore();
  }

  // Annotation for sharpening phase: up arrow + "low T" on peak bar
  if (p >= 0.65) {
    const q = segEase(p, 0.65, 0.85, easeOut);
    ctx.save();
    ctx.globalAlpha *= q;
    const barX = 540 - (K * 80 + (K - 1) * 28) / 2 + 2 * (80 + 28) + 40;
    const barTop = baseY - HEALTHY[2] * maxH;
    arrow(ctx, barX, barTop + 36, barX, barTop - 24, {
      color: TEAL, width: 5, head: 18,
    });
    text(ctx, 'low T', barX + 90, barTop - 10, {
      size: 26, weight: 800, family: 'mono', color: shade(TEAL, -0.2), align: 'left',
    });
    ctx.restore();
  }

  // Bottom annotation
  text(ctx, 'no negative queue  ·  no predictor head', 540, distTop + panelH - 40, {
    size: 28, weight: 600, family: 'body', color: MUTED, align: 'center',
  });

  ctx.restore();
}

// ── TEST ─────────────────────────────────────────────────────────────────────
function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.6, easeOut);
  pill(ctx, 'WHICH ONE PREVENTS COLLAPSE?', 72, 220, {
    bg: INK, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  // A=SimCLR/MoCo+BYOL, B=MAE, C=correct (DINO), D=supervised
  const traps = [
    { state: 'wrong', note: 'SimCLR/MoCo + BYOL' },
    { state: 'wrong', note: 'that is MAE' },
    { state: 'focus', note: null },
    { state: 'wrong', note: 'DINO has no labels' },
  ];

  let y = 310;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.15 + i * 0.14, 0.65 + i * 0.14, easeOut);
    const settled = segEase(beat.local, 1.0 + i * 0.25, 1.5 + i * 0.25, easeInOut);
    const trap = traps[i];
    const useState = trap.state === 'focus' ? 'focus' : (settled > 0.4 ? 'wrong' : 'idle');
    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: 936, letter: opt.letter, text: opt.text,
      state: useState, accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });
    // Reason tag below eliminated options (in the gap, right-aligned)
    if (trap.note && settled > 0.05) {
      ctx.save();
      ctx.globalAlpha *= clamp(settled);
      const tagW = 320;
      const tagY = y + card.h + 6;
      fillRound(ctx, 1004 - tagW, tagY, tagW, 34, 17, withAlpha(PALETTE.redSoft, 0.96), {
        stroke: withAlpha(RED, 0.25), strokeWidth: 2,
      });
      text(ctx, `✕  ${trap.note}`, 1004 - tagW / 2, tagY + 17, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
    }
    y += card.h + (trap.note ? 52 : 18);
  });

  // Keep C warm with a pulse
  const cPulse = pop(beat.local, 2.0, 0.5);
  if (cPulse > 0) {
    pill(ctx, 'centering + sharpening + EMA', 1004, y - 8, {
      bg: soft(ACCENT, 0.9), fg: ACCENT_DARK, size: 26, padX: 20, padY: 12, align: 'right',
      alpha: cPulse, shadow: { color: withAlpha(ACCENT, 0.2), blur: 18, y: 8 },
    });
  }
}

// ── WHY ──────────────────────────────────────────────────────────────────────
function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optC = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.55, easeOut);

  // Answer banner
  choiceCard(ctx, {
    x: 72, y: 230, w: 936, letter: optC.letter, text: optC.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });
  const banner = answerBanner(ctx, {
    x: 72, y: 340, w: 936, letter: optC.letter,
    text: 'Centering stops one dimension from dominating. Sharpening stops flat uniform outputs. EMA teacher, no negatives needed.',
    accent: ACCENT, appear: segEase(beat.local, 0.25, 0.9, easeOut), size: 30,
  });

  // Two side-by-side fix panels below
  const panelTop = 340 + banner.h + 40;
  const panelH = 620;
  const panelW = 440;
  const gapX = 56;
  const leftX = 540 - panelW - gapX / 2;
  const rightX = 540 + gapX / 2;

  const panelAppear = segEase(beat.local, 0.5, 1.1, easeOut);
  if (panelAppear <= 0) return;

  ctx.save();
  ctx.globalAlpha *= panelAppear;

  // ── Left panel: CENTERING fixes winner-take-all ──
  fillRound(ctx, leftX, panelTop, panelW, panelH, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.3), strokeWidth: 3,
    shadow: { color: withAlpha(ACCENT, 0.1), blur: 24, y: 10 },
  });
  pill(ctx, 'CENTERING', leftX + panelW / 2, panelTop + 20, {
    bg: ACCENT, fg: PALETTE.white, size: 26, padX: 22, padY: 10, align: 'center', letterSpacing: 2,
  });
  text(ctx, 'subtract running mean', leftX + panelW / 2, panelTop + 104, {
    size: 26, weight: 600, family: 'mono', color: ACCENT_DARK, align: 'center',
  });

  // Before: winner-take-all (small, top)
  text(ctx, 'before', leftX + 30, panelTop + 156, { size: 26, weight: 700, family: 'mono', color: RED, align: 'left' });
  drawDistBars2D(ctx, leftX + panelW / 2, panelTop + 310, COLLAPSE_WINNER, {
    barW: 40, gap: 12, maxH: 120, accent: RED, highlight: 2, dimOthers: true,
  });

  // Arrow down
  const arrProg = segEase(beat.local, 0.8, 1.3, easeOut);
  arrow(ctx, leftX + panelW / 2, panelTop + 330, leftX + panelW / 2, panelTop + 380, {
    color: ACCENT, width: 5, head: 18, progress: arrProg,
  });

  // After: centered (balanced)
  text(ctx, 'after', leftX + 30, panelTop + 416, { size: 26, weight: 700, family: 'mono', color: GREEN, align: 'left' });
  drawDistBars2D(ctx, leftX + panelW / 2, panelTop + 570, CENTERED_ONLY, {
    barW: 40, gap: 12, maxH: 120, accent: GREEN,
  });

  // ── Right panel: SHARPENING fixes uniform ──
  fillRound(ctx, rightX, panelTop, panelW, panelH, 28, PALETTE.white, {
    stroke: withAlpha(TEAL, 0.3), strokeWidth: 3,
    shadow: { color: withAlpha(TEAL, 0.1), blur: 24, y: 10 },
  });
  pill(ctx, 'SHARPENING', rightX + panelW / 2, panelTop + 20, {
    bg: TEAL, fg: PALETTE.white, size: 26, padX: 22, padY: 10, align: 'center', letterSpacing: 2,
  });
  text(ctx, 'low temperature', rightX + panelW / 2, panelTop + 104, {
    size: 26, weight: 600, family: 'mono', color: shade(TEAL, -0.2), align: 'center',
  });

  // Before: uniform (flat)
  text(ctx, 'before', rightX + 30, panelTop + 156, { size: 26, weight: 700, family: 'mono', color: RED, align: 'left' });
  drawDistBars2D(ctx, rightX + panelW / 2, panelTop + 310, COLLAPSE_UNIFORM, {
    barW: 40, gap: 12, maxH: 120, accent: MUTED,
  });
  // Flat dashed line
  const flatY = panelTop + 310 - 0.167 * 120;
  line(ctx, rightX + 30, flatY, rightX + panelW - 30, flatY, {
    color: withAlpha(RED, 0.5), width: 2.5, dash: [6, 6],
  });

  // Arrow down
  arrow(ctx, rightX + panelW / 2, panelTop + 330, rightX + panelW / 2, panelTop + 380, {
    color: TEAL, width: 5, head: 18, progress: arrProg,
  });

  // After: sharpened (peaked)
  text(ctx, 'after', rightX + 30, panelTop + 416, { size: 26, weight: 700, family: 'mono', color: GREEN, align: 'left' });
  drawDistBars2D(ctx, rightX + panelW / 2, panelTop + 570, HEALTHY, {
    barW: 40, gap: 12, maxH: 120, accent: GREEN, highlight: 2,
  });

  ctx.restore();

  // Bottom strip: EMA teacher reminder
  const emaAppear = segEase(beat.local, 1.2, 1.8, easeOut);
  if (emaAppear > 0) {
    ctx.save();
    ctx.globalAlpha *= emaAppear;
    const stripY = panelTop + panelH + 30;
    fillRound(ctx, 192, stripY, 696, 70, 35, soft(TEAL, 0.9), {
      stroke: withAlpha(TEAL, 0.3), strokeWidth: 2,
    });
    // Mini student → teacher icons with dotted beam
    circle(ctx, 260, stripY + 35, 18, { fill: ACCENT });
    text(ctx, 'S', 260, stripY + 35, { size: 26, weight: 800, family: 'display', color: PALETTE.white, align: 'center', baseline: 'middle' });
    line(ctx, 290, stripY + 35, 450, stripY + 35, { color: withAlpha(TEAL, 0.7), width: 3, dash: [4, 8] });
    circle(ctx, 480, stripY + 35, 18, { fill: TEAL });
    text(ctx, 'T', 480, stripY + 35, { size: 26, weight: 800, family: 'display', color: PALETTE.white, align: 'center', baseline: 'middle' });
    text(ctx, 'EMA teacher · slow sync · no gradients', 560, stripY + 35, {
      size: 26, weight: 600, family: 'body', color: shade(TEAL, -0.25), align: 'left', baseline: 'middle',
    });
    ctx.restore();
  }
}

// ── RECAP ────────────────────────────────────────────────────────────────────
function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: INK, fg: PALETTE.paper, size: 25, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big formula: CENTER + SHARPEN
  const y0 = 480;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'CENTER', 0, 0, { size: 120, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -2 });
  text(ctx, '+', 0, 110, { size: 80, weight: 800, family: 'display', color: MUTED, align: 'center' });
  text(ctx, 'SHARPEN', 0, 230, { size: 120, weight: 800, family: 'display', color: TEAL, align: 'center', letterSpacing: -2 });
  // Accent underline sweeps
  const sweep1 = segEase(beat.local, 0.3, 0.9, easeOut);
  fillRound(ctx, -260, 30, 520 * sweep1, 10, 5, ACCENT, {});
  const sweep2 = segEase(beat.local, 0.5, 1.1, easeOut);
  fillRound(ctx, -290, 260, 580 * sweep2, 10, 5, TEAL, {});
  ctx.restore();

  // EMA chip
  const emaPop = pop(beat.local, 0.8, 0.5);
  if (emaPop > 0) {
    pill(ctx, '+ EMA teacher sync', 540, 820, {
      bg: soft(TEAL, 0.86), fg: shade(TEAL, -0.2), size: 34, padX: 28, padY: 14, align: 'center',
      alpha: emaPop, shadow: { color: withAlpha(TEAL, 0.15), blur: 20, y: 8 },
    });
  }

  // Supporting chips
  const chips = [
    { label: 'no negative pairs', color: ACCENT, delay: 1.1 },
    { label: 'no predictor head', color: ACCENT, delay: 1.25 },
    { label: 'self-supervised', color: TEAL, delay: 1.4 },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, chip.delay, chip.delay + 0.5, easeOut);
    if (a <= 0) return;
    const chipY = 940 + i * 80;
    pill(ctx, chip.label, 540, chipY, {
      bg: PALETTE.white, fg: shade(chip.color, -0.15), size: 30, padX: 28, padY: 14, align: 'center',
      alpha: a, stroke: withAlpha(chip.color, 0.3), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.06)', blur: 16, y: 6 },
    });
  });

  // Bottom mnemonic
  const mnemAppear = segEase(beat.local, 1.6, 2.2, easeOut);
  if (mnemAppear > 0) {
    ctx.save();
    ctx.globalAlpha *= mnemAppear;
    fillRound(ctx, 172, 1220, 736, 90, 45, soft(ACCENT, 0.92), {
      stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2,
    });
    text(ctx, 'one trick stops a winner,', 540, 1255, {
      size: 30, weight: 700, family: 'body', color: ACCENT_DARK, align: 'center',
    });
    text(ctx, 'the other stops a flatline', 540, 1295, {
      size: 30, weight: 700, family: 'body', color: ACCENT_DARK, align: 'center',
    });
    ctx.restore();
  }

  ctx.restore();
}

// ── Export ───────────────────────────────────────────────────────────────────
export default defineVideo({
  id: 49,
  accent: 'amber',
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
