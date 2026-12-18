// Q08 · Learning & Metrics — lowering the positive threshold raises (or holds) recall and usually lowers precision.
// Visual arc: 1D score axis with overlapping teal/slate histograms → threshold gate slides left →
// 2×2 confusion matrix fills live (TP↑ FP↑ FN↓ TN↓) → gauges show recall climbing, precision slipping → recap.

import {
  defineVideo, PALETTE, soft, shade, withAlpha, mix, clamp, lerp, segEase, easeInOut, easeOut, pop, rng,
  text, pill, fillRound, roundRectPath, circle, line, arrow,
  choiceCard, answerBanner, questionCard,
} from '../lib/kit.js';

const ACCENT = PALETTE.teal;
const POS_COL = PALETTE.teal;
const NEG_COL = PALETTE.slate;
const FP_COL = PALETTE.coral;
const FN_COL = PALETTE.amber;
const TN_COL = PALETTE.slate;

// ── Precomputed sample data (deterministic, outside draw) ────────────────────

const rand = rng(808);

// Actual positives: a few hard low-scorers + a triangular cluster peaking ~0.68.
const POS = [
  0.12, 0.22, 0.30, // hard positives — ensure FN > 0 even at low thresholds
  ...Array.from({ length: 33 }, () => {
    const r = (rand() + rand()) / 2;
    return clamp(0.38 + r * 0.57, 0.03, 0.97);
  }),
];

// Actual negatives: a few hard high-scorers + a triangular cluster peaking ~0.35.
const NEG = [
  0.88, 0.80, 0.75, 0.82, // hard negatives — ensure FP > 0 even at high thresholds
  ...Array.from({ length: 50 }, () => {
    const r = (rand() + rand()) / 2;
    return clamp(0.04 + r * 0.62, 0.03, 0.97);
  }),
];

const N_POS = POS.length;
const N_NEG = NEG.length;

// Histogram bins for the score axis.
const BINS = 24;
function binScores(scores) {
  const bins = new Array(BINS).fill(0);
  for (const s of scores) bins[Math.min(BINS - 1, Math.floor(s * BINS))]++;
  return bins;
}
const POS_BINS = binScores(POS);
const NEG_BINS = binScores(NEG);
const MAX_BIN = Math.max(1, ...POS_BINS, ...NEG_BINS);

// Confusion counts at a given threshold.
function countsAt(tau) {
  let tp = 0, fn = 0, fp = 0, tn = 0;
  for (const s of POS) { if (s >= tau) tp++; else fn++; }
  for (const s of NEG) { if (s >= tau) fp++; else tn++; }
  return {
    tp, fn, fp, tn,
    recall: tp / (tp + fn || 1),
    precision: tp / (tp + fp || 1),
  };
}

// Reference thresholds for the why-beat comparison.
const TAU_HIGH = 0.72;
const TAU_LOW = 0.32;
const COUNTS_HIGH = countsAt(TAU_HIGH);
const COUNTS_LOW = countsAt(TAU_LOW);

// ── Shared visual: 1D score axis with histograms + threshold gate ────────────

// Draws a self-contained score-axis panel. Returns the gate's screen X.
function drawScoreAxis(ctx, {
  x, y, w, h,
  threshold,
  t = 0,
  appear = 1,
  showHist = true,
  showGate = true,
  showZone = true,
  showTicks = true,
  gateLabel = null,
  gateLabelInside = false,
  labelSize = 26,
}) {
  if (appear <= 0.001) return x + w / 2;
  const padX = 56;
  const axisY = y + h / 2;
  const innerW = w - padX * 2;
  const scoreToX = (s) => x + padX + s * innerW;
  const maxBarH = h / 2 - 64;
  const gateX = scoreToX(clamp(threshold));

  ctx.save();
  ctx.globalAlpha *= clamp(appear);

  // Panel card
  fillRound(ctx, x, y, w, h, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.14),
    strokeWidth: 2,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 24, y: 10 },
  });

  // "Predicted positive" zone — right of the gate gets a teal wash
  if (showZone && gateX < x + w - 12) {
    ctx.save();
    roundRectPath(ctx, gateX, y + 10, x + w - 10 - gateX, h - 20, 18);
    ctx.fillStyle = withAlpha(ACCENT, 0.07);
    ctx.fill();
    ctx.restore();
    // Zone label — only when the zone is wide enough to fit it clear of the gate
    const zoneW = x + w - 10 - gateX;
    if (w > 500 && zoneW > 220) {
      text(ctx, 'predicted +', gateX + zoneW / 2, y + 34, {
        size: labelSize, weight: 700, family: 'mono', color: withAlpha(ACCENT, 0.7), align: 'center',
      });
    }
  }

  // Histograms — teal bars up (positives), slate bars down (negatives)
  if (showHist) {
    const binW = innerW / BINS;
    for (let i = 0; i < BINS; i++) {
      const bx = x + padX + i * binW;
      const binCenter = (i + 0.5) / BINS;
      const inZone = binCenter >= threshold;

      const posH = (POS_BINS[i] / MAX_BIN) * maxBarH;
      if (posH > 1.5) {
        fillRound(ctx, bx + 1, axisY - posH, binW - 2, posH, 3,
          inZone ? withAlpha(POS_COL, 0.82) : withAlpha(POS_COL, 0.28), {});
      }
      const negH = (NEG_BINS[i] / MAX_BIN) * maxBarH;
      if (negH > 1.5) {
        fillRound(ctx, bx + 1, axisY, binW - 2, negH, 3,
          inZone ? withAlpha(NEG_COL, 0.55) : withAlpha(NEG_COL, 0.22), {});
      }
    }
  }

  // Axis line
  line(ctx, x + padX - 12, axisY, x + w - padX + 12, axisY, { color: PALETTE.ink, width: 3, alpha: 0.65 });

  // Tick labels
  if (showTicks) {
    text(ctx, '0', x + padX, axisY + 36, { size: labelSize, weight: 600, family: 'mono', color: PALETTE.muted, align: 'center' });
    text(ctx, '1', x + w - padX, axisY + 36, { size: labelSize, weight: 600, family: 'mono', color: PALETTE.muted, align: 'center' });
    text(ctx, 'classifier score', x + w / 2, y + h - 16, { size: labelSize, weight: 600, family: 'body', color: PALETTE.muted, align: 'center' });
  }

  // Legend (only on larger panels)
  if (showHist && h > 300) {
    const legY = y + 20;
    circle(ctx, x + 30, legY + 10, 8, { fill: POS_COL });
    text(ctx, 'actual +', x + 46, legY + 10, { size: labelSize, weight: 600, family: 'body', color: PALETTE.inkSoft, baseline: 'middle' });
    circle(ctx, x + 185, legY + 10, 8, { fill: NEG_COL });
    text(ctx, 'actual -', x + 201, legY + 10, { size: labelSize, weight: 600, family: 'body', color: PALETTE.inkSoft, baseline: 'middle' });
  }

  // Threshold gate
  if (showGate) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
    // Gate line
    line(ctx, gateX, y + 14, gateX, y + h - 14, { color: PALETTE.ink, width: 5, alpha: 0.85 });
    // Glowing handle
    circle(ctx, gateX, y + 14, 26 + pulse * 3, { fill: withAlpha(ACCENT, 0.15) });
    circle(ctx, gateX, y + 14, 20, { fill: PALETTE.ink, stroke: PALETTE.white, width: 3 });
    // Threshold value label
    const lbl = gateLabel || threshold.toFixed(2);
    if (gateLabelInside) {
      // Draw inside the panel — flip to the left of the handle when near the right edge
      const lblW = lbl.length * labelSize * 0.62 + 24;
      const roomRight = x + w - 16 - (gateX + 34);
      const lx = roomRight >= lblW ? gateX + 34 : Math.max(x + 16, gateX - 34 - lblW);
      fillRound(ctx, lx, y + 14 - 20, lblW, 40, 20, withAlpha(PALETTE.paper, 0.94), {
        stroke: withAlpha(PALETTE.ink, 0.15), strokeWidth: 1.5,
      });
      text(ctx, lbl, lx + lblW / 2, y + 14 + 2, {
        size: labelSize, weight: 700, family: 'mono', color: PALETTE.ink, align: 'center', baseline: 'middle',
      });
    } else {
      pill(ctx, lbl, gateX, y - 46, {
        bg: PALETTE.ink, fg: PALETTE.paper, size: labelSize, padX: 18, padY: 9, align: 'center',
        shadow: { color: 'rgba(21,22,28,0.2)', blur: 12, y: 4 },
      });
    }
  }

  ctx.restore();
  return gateX;
}

// ── Shared visual: 2×2 confusion matrix ──────────────────────────────────────

function drawConfusionMatrix(ctx, { x, y, w, h, counts, appear = 1, t = 0 }) {
  if (appear <= 0.001) return;
  ctx.save();
  ctx.globalAlpha *= clamp(appear);

  const headerH = 44;
  const rowHeadW = 130;
  const gap = 14;
  const gridX = x + rowHeadW;
  const gridY = y + headerH;
  const gridW = w - rowHeadW;
  const gridH = h - headerH;
  const cellW = (gridW - gap) / 2;
  const cellH = (gridH - gap) / 2;

  // Column headers
  text(ctx, 'PREDICTED +', gridX + cellW / 2, y + headerH / 2 + 4, {
    size: 26, weight: 700, family: 'mono', color: POS_COL, align: 'center', baseline: 'middle', letterSpacing: 1,
  });
  text(ctx, 'PREDICTED -', gridX + cellW + gap + cellW / 2, y + headerH / 2 + 4, {
    size: 26, weight: 700, family: 'mono', color: NEG_COL, align: 'center', baseline: 'middle', letterSpacing: 1,
  });

  // Row headers — right-aligned so they stay inside the safe area
  text(ctx, 'ACTUAL +', x + rowHeadW - 14, gridY + cellH / 2, {
    size: 26, weight: 700, family: 'mono', color: POS_COL, align: 'right', baseline: 'middle', letterSpacing: 1,
  });
  text(ctx, 'ACTUAL -', x + rowHeadW - 14, gridY + cellH + gap + cellH / 2, {
    size: 26, weight: 700, family: 'mono', color: NEG_COL, align: 'right', baseline: 'middle', letterSpacing: 1,
  });

  const tiles = [
    { label: 'TP', sub: 'caught', col: POS_COL, count: counts.tp, cx: 0, cy: 0, max: N_POS },
    { label: 'FN', sub: 'missed', col: FN_COL, count: counts.fn, cx: 1, cy: 0, max: N_POS },
    { label: 'FP', sub: 'false alarm', col: FP_COL, count: counts.fp, cx: 0, cy: 1, max: N_NEG },
    { label: 'TN', sub: 'rejected', col: TN_COL, count: counts.tn, cx: 1, cy: 1, max: N_NEG },
  ];

  for (const tile of tiles) {
    const tx = gridX + tile.cx * (cellW + gap);
    const ty = gridY + tile.cy * (cellH + gap);
    const intensity = clamp(tile.count / tile.max);
    const bg = mix(soft(tile.col, 0.94), soft(tile.col, 0.62), intensity);
    const popScale = 1 + 0.04 * Math.sin(t * 4 + tile.cx * 2 + tile.cy);

    ctx.save();
    ctx.translate(tx + cellW / 2, ty + cellH / 2);
    ctx.scale(popScale, popScale);
    ctx.translate(-(tx + cellW / 2), -(ty + cellH / 2));

    fillRound(ctx, tx, ty, cellW, cellH, 22, bg, {
      stroke: withAlpha(tile.col, 0.35),
      strokeWidth: 2.5,
    });

    // Big count
    text(ctx, String(tile.count), tx + cellW / 2, ty + cellH / 2 - 16, {
      size: 72, weight: 800, family: 'display', color: shade(tile.col, -0.15), align: 'center', baseline: 'middle',
    });
    // Label + sub
    text(ctx, tile.label, tx + cellW / 2, ty + cellH / 2 + 34, {
      size: 30, weight: 800, family: 'mono', color: shade(tile.col, -0.25), align: 'center', baseline: 'middle',
    });
    text(ctx, tile.sub, tx + cellW / 2, ty + cellH / 2 + 66, {
      size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', baseline: 'middle',
    });
    ctx.restore();
  }

  ctx.restore();
}

// ── Shared visual: horizontal gauge bar ──────────────────────────────────────

function drawGauge(ctx, { x, y, w, h, value, label, col, arrowDir, appear = 1, valueText = null }) {
  if (appear <= 0.001) return;
  ctx.save();
  ctx.globalAlpha *= clamp(appear);

  const labelW = 200;
  const barX = x + labelW;
  const barW = w - labelW - 120;
  const barH = 36;
  const barY = y + (h - barH) / 2;

  // Label
  text(ctx, label, x, y + h / 2, {
    size: 32, weight: 800, family: 'display', color: shade(col, -0.2), baseline: 'middle',
  });

  // Track
  fillRound(ctx, barX, barY, barW, barH, barH / 2, withAlpha(PALETTE.ink, 0.07), {});

  // Fill
  const fillW = Math.max(barH, barW * clamp(value));
  fillRound(ctx, barX, barY, fillW, barH, barH / 2, col, {
    shadow: { color: withAlpha(col, 0.3), blur: 12, y: 4 },
  });

  // Percentage
  const pct = valueText || `${Math.round(value * 100)}%`;
  text(ctx, pct, barX + barW + 20, y + h / 2, {
    size: 36, weight: 800, family: 'mono', color: shade(col, -0.2), baseline: 'middle',
  });

  // Direction arrow
  if (arrowDir === 'up') {
    arrow(ctx, x + w - 30, y + h / 2 + 16, x + w - 30, y + h / 2 - 16, { color: col, width: 5, head: 14 });
  } else if (arrowDir === 'down') {
    arrow(ctx, x + w - 30, y + h / 2 - 16, x + w - 30, y + h / 2 + 16, { color: col, width: 5, head: 14 });
  }

  ctx.restore();
}

// ── Beat: hook ───────────────────────────────────────────────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 280, w: 936, text: env.entry.question, accent: ACCENT, size: 48, p: appear,
    kicker: 'THE QUESTION · Q08',
  });

  // Teaser: mini score axis with a pulsing gate
  const teaserY = card.y + card.h + 80;
  const reveal = segEase(beat.local, 0.6, 1.4, easeOut);
  if (reveal > 0) {
    // Gentle idle slide to hint at motion
    const idleTau = 0.55 + 0.08 * Math.sin(t * 1.1);
    drawScoreAxis(ctx, {
      x: 92, y: teaserY, w: 896, h: 340,
      threshold: idleTau, t, appear: reveal,
      showHist: true, showGate: true, showZone: true, showTicks: true,
      gateLabel: 'the bar', labelSize: 26,
    });
    // Caption below
    text(ctx, 'every sample gets a score. the bar decides who passes.', 540, teaserY + 340 + 50, {
      size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: reveal,
    });
  }
}

// ── Beat: see ────────────────────────────────────────────────────────────────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const intro = segEase(beat.local, 0, 0.6, easeOut);

  pill(ctx, 'PICTURE IT · SLIDE THE GATE LEFT', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  // Threshold slides from high to low over the beat
  const slideP = segEase(beat.local, 0.5, beat.dur * 0.82, easeInOut);
  const threshold = lerp(0.78, 0.22, slideP);
  const counts = countsAt(threshold);

  // Score axis panel (top half)
  drawScoreAxis(ctx, {
    x: 72, y: 290, w: 936, h: 400,
    threshold, t, appear: intro,
    showHist: true, showGate: true, showZone: true, showTicks: true,
    gateLabelInside: true, labelSize: 26,
  });

  // Confusion matrix (bottom half) — fills live
  const cmAppear = segEase(beat.local, 0.3, 0.9, easeOut);
  pill(ctx, 'CONFUSION MATRIX · LIVE', 72, 730, {
    bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15), size: 26, padX: 20, padY: 11, alpha: cmAppear, letterSpacing: 1,
  });
  drawConfusionMatrix(ctx, {
    x: 72, y: 790, w: 936, h: 540,
    counts, appear: cmAppear, t,
  });
}

// ── Beat: test ───────────────────────────────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'THE TRAP · WHICH SHIFT IS RIGHT?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    A: 'that is what RAISING the bar does',
    B: 'lowering cannot create new false negatives',
    C: 'TPR equals recall - it moves with the gate',
  };

  let y = 310;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.1 + i * 0.14, 0.6 + i * 0.14, easeOut);
    const isCorrect = opt.correct;
    const ruledOut = !isCorrect ? segEase(beat.local, 1.0 + i * 0.25, 1.5 + i * 0.25, easeInOut) : 0;
    const state = isCorrect ? 'focus' : ruledOut > 0.5 ? 'wrong' : 'idle';

    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });

    if (!isCorrect && ruledOut > 0.05) {
      ctx.save();
      ctx.globalAlpha *= clamp(ruledOut);
      const noteY = y + card.h + 6;
      fillRound(ctx, 72, noteY, 936, 42, 21, withAlpha(PALETTE.redSoft, 0.94), {
        stroke: withAlpha(PALETTE.red, 0.22), strokeWidth: 2,
      });
      text(ctx, `X  ${traps[opt.letter]}`, 540, noteY + 23, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 48;
    }
    y += card.h + 18;
  });

  // Hint chip at the bottom
  const hintP = pop(beat.local, 2.5, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: what happens to TP and FP when the bar is easier to clear?', 540, Math.min(y + 12, 1280), {
      bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15), size: 26, padX: 24, padY: 14, align: 'center', alpha: hintP,
    });
  }
}

// ── Beat: why ────────────────────────────────────────────────────────────────

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optD = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.55, easeOut);

  // Correct option card
  const card = choiceCard(ctx, {
    x: 72, y: 232, w: 936, letter: optD.letter, text: optD.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });

  // Answer banner
  const banner = answerBanner(ctx, {
    x: 72, y: 232 + card.h + 16, w: 936, letter: optD.letter,
    text: 'More samples pass the gate. True positives grow or hold; false positives usually grow too.',
    accent: ACCENT, appear: segEase(beat.local, 0.25, 0.85, easeOut), size: 30,
  });

  // Mechanism: score axis with gate low + two gauges
  const mechY = 232 + card.h + 16 + banner.h + 40;
  const mechAppear = segEase(beat.local, 0.5, 1.1, easeOut);

  // Animate threshold from high to low during this beat
  const slideP = segEase(beat.local, 0.6, beat.dur * 0.75, easeInOut);
  const threshold = lerp(TAU_HIGH, TAU_LOW, slideP);
  const counts = countsAt(threshold);

  // Compact score axis
  drawScoreAxis(ctx, {
    x: 72, y: mechY, w: 936, h: 260,
    threshold, t, appear: mechAppear,
    showHist: true, showGate: true, showZone: true, showTicks: false,
    gateLabelInside: true, labelSize: 22,
  });

  // Gauges below the axis
  const gaugeY = mechY + 260 + 30;
  const gaugeAppear = segEase(beat.local, 0.8, 1.3, easeOut);

  // Recall gauge — climbs as threshold drops
  const recallVal = lerp(COUNTS_HIGH.recall, counts.recall, slideP);
  drawGauge(ctx, {
    x: 72, y: gaugeY, w: 936, h: 70,
    value: recallVal, label: 'RECALL', col: POS_COL, arrowDir: 'up',
    appear: gaugeAppear, valueText: `${Math.round(recallVal * 100)}%`,
  });

  // Precision gauge — slips as threshold drops
  const precVal = lerp(COUNTS_HIGH.precision, counts.precision, slideP);
  drawGauge(ctx, {
    x: 72, y: gaugeY + 90, w: 936, h: 70,
    value: precVal, label: 'PRECISION', col: FP_COL, arrowDir: 'down',
    appear: gaugeAppear, valueText: `${Math.round(precVal * 100)}%`,
  });

  // Bottom summary note
  const noteP = segEase(beat.local, 1.3, 1.8, easeOut);
  if (noteP > 0) {
    text(ctx, 'wider net catches more positives - and more false alarms', 540, gaugeY + 200, {
      size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: noteP,
    });
  }
}

// ── Beat: recap ──────────────────────────────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 25, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big takeaway
  const y0 = 470;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'Lower bar,', 0, 0, {
    size: 104, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -3,
  });
  text(ctx, 'wider net.', 0, 124, {
    size: 104, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -3,
  });
  fillRound(ctx, -260, 164, 520 * segEase(beat.local, 0.3, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // Formula card
  const fP = segEase(beat.local, 0.5, 1.1, easeOut);
  ctx.save();
  ctx.globalAlpha *= fP;
  const fy = 780;
  fillRound(ctx, 112, fy, 856, 220, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.2), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
  });
  // Recall row
  circle(ctx, 160, fy + 62, 10, { fill: POS_COL });
  text(ctx, 'recall = TP / (TP + FN)', 190, fy + 62, {
    size: 34, weight: 700, family: 'mono', color: PALETTE.ink, baseline: 'middle',
  });
  text(ctx, 'rises or holds', 920, fy + 62, {
    size: 28, weight: 700, family: 'body', color: POS_COL, align: 'right', baseline: 'middle',
  });
  // Divider
  line(ctx, 140, fy + 110, 940, fy + 110, { color: PALETTE.hairline, width: 2 });
  // Precision row
  circle(ctx, 160, fy + 162, 10, { fill: FP_COL });
  text(ctx, 'precision = TP / (TP + FP)', 190, fy + 162, {
    size: 34, weight: 700, family: 'mono', color: PALETTE.ink, baseline: 'middle',
  });
  text(ctx, 'usually falls', 920, fy + 162, {
    size: 28, weight: 700, family: 'body', color: FP_COL, align: 'right', baseline: 'middle',
  });
  ctx.restore();

  // Supporting chips
  const chips = [
    { label: 'easier gate, more positives predicted', col: ACCENT },
    { label: 'TP can only grow, FN can only shrink', col: POS_COL },
    { label: 'FP typically grows, precision slips', col: FP_COL },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.9 + i * 0.2, 1.4 + i * 0.2, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 1080 + i * 76, {
      bg: soft(chip.col, 0.9), fg: shade(chip.col, -0.2),
      size: 28, padX: 26, padY: 15, align: 'center', alpha: a,
    });
  });

  ctx.restore();
}

// ── Scene definition ──────────────────────────────────────────────────────────

export default defineVideo({
  id: 8,
  accent: 'teal',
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
