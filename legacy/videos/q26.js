// Q26 · CNN Building Blocks — Xavier vs He initialization in deep ReLU networks.
// Visual arc: symmetric pre-activation histogram → ReLU chops the negative half → variance
// halves per layer → side-by-side towers: Xavier shrinks to a sliver, He stays wide (×2 variance).

import {
  defineVideo, PALETTE, color, soft, shade, withAlpha, clamp, lerp, segEase,
  easeInOut, easeOut, pop,
  text, pill, fillRound, circle, line, arrow, makePlot,
  choiceCard, answerBanner, questionCard,
} from '../lib/kit.js';

const ACCENT = PALETTE.blue;
const XAVIER_COL = PALETTE.slate;
const HE_COL = PALETTE.blue;
const CHOP_COL = PALETTE.red;
const GOOD_COL = PALETTE.green;

// ── Precomputed histogram shape (standard normal, 21 bars from −3 to +3) ─────
const HIST_N = 21;
const HIST = Array.from({ length: HIST_N }, (_, i) => {
  const x = -3 + (i + 0.5) * (6 / HIST_N);
  return { x, h: Math.exp((-x * x) / 2), norm: (x + 3) / 6, neg: x < 0 };
});

// Layer spreads: variance halves per layer under Xavier → σ scales by 1/√2.
const INV_SQRT2 = 1 / Math.SQRT2;
const XAVIER_SPREADS = Array.from({ length: 5 }, (_, i) => Math.pow(INV_SQRT2, i));
const HE_SPREADS = Array.from({ length: 5 }, () => 1);

// ── Histogram drawing ────────────────────────────────────────────────────────

/**
 * Draw a bell-curve histogram centred at (cx, baseY).
 * spread: horizontal compression (1 = full ±3σ width, 0.5 = half width).
 * chopFront: 0..1 normalized x; bars left of this collapse to zero. −1 = no chop.
 * ghost: 0..1 alpha for dashed outlines of chopped-away bars.
 */
function drawHist(ctx, cx, baseY, w, h, {
  spread = 1, chopFront = -1, fill = ACCENT, alpha = 1, ghost = 0,
} = {}) {
  const totalW = w * spread;
  const barW = totalW / HIST_N;
  const x0 = cx - totalW / 2;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);

  // Ghost outlines of chopped bars (where the negative half used to be).
  if (ghost > 0.01 && chopFront > 0) {
    ctx.save();
    ctx.globalAlpha *= clamp(ghost);
    ctx.strokeStyle = withAlpha(CHOP_COL, 0.35);
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    for (let i = 0; i < HIST_N; i++) {
      const bar = HIST[i];
      if (bar.norm >= chopFront) continue;
      const bh = bar.h * h;
      if (bh < 2) continue;
      const bx = x0 + i * barW + barW * 0.1;
      ctx.rect(bx, baseY - bh, barW * 0.8, bh);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Solid bars.
  ctx.fillStyle = color(fill);
  ctx.beginPath();
  for (let i = 0; i < HIST_N; i++) {
    const bar = HIST[i];
    let bh = bar.h * h;
    if (chopFront >= 0 && bar.norm < chopFront) bh = 0;
    if (bh < 1.5) continue;
    const bx = x0 + i * barW + barW * 0.1;
    ctx.rect(bx, baseY - bh, barW * 0.8, bh);
  }
  ctx.fill();
  ctx.restore();
}

/** Red vertical chop-sweep line at normalized position `front` (0..1 across width). */
function drawChopLine(ctx, cx, baseY, w, h, spread, front, alpha = 1) {
  if (front < 0 || front > 0.6) return;
  const totalW = w * spread;
  const x = cx - totalW / 2 + totalW * front;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  line(ctx, x, baseY - h - 24, x, baseY + 10, { color: CHOP_COL, width: 5, alpha: 0.85 });
  // Small scissors glyph at the top of the line.
  circle(ctx, x, baseY - h - 34, 10, { fill: CHOP_COL, alpha: 0.9 });
  line(ctx, x - 5, baseY - h - 39, x + 5, baseY - h - 29, { color: PALETTE.white, width: 2.5 });
  line(ctx, x + 5, baseY - h - 39, x - 5, baseY - h - 29, { color: PALETTE.white, width: 2.5 });
  ctx.restore();
}

/** Horizontal double-headed bracket from x1 to x2 at height y, with a centred label. */
function widthBracket(ctx, x1, x2, y, label, { col = ACCENT, alpha = 1, labelDy = -18, size = 26 } = {}) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  const midX = (x1 + x2) / 2;
  line(ctx, x1, y, x2, y, { color: col, width: 3.5, alpha: 0.8 });
  // End ticks.
  line(ctx, x1, y - 10, x1, y + 10, { color: col, width: 3.5, alpha: 0.8 });
  line(ctx, x2, y - 10, x2, y + 10, { color: col, width: 3.5, alpha: 0.8 });
  // Arrowheads pointing outward.
  arrow(ctx, midX, y, x1, y, { color: col, width: 3.5, head: 14, alpha: 0.8 });
  arrow(ctx, midX, y, x2, y, { color: col, width: 3.5, head: 14, alpha: 0.8 });
  if (label) {
    text(ctx, label, midX, y + labelDy, {
      size, weight: 800, family: 'mono', color: col, align: 'center', baseline: 'middle',
    });
  }
  ctx.restore();
}

// ── Hook: question card + two-tower teaser ───────────────────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 280, w: 936, text: env.entry.question, accent: ACCENT, size: 46, p: appear,
    kicker: 'THE QUESTION · Q26',
  });

  // Teaser: two mini towers, Xavier shrinking vs He steady.
  const top = card.y + card.h + 60;
  const reveal = segEase(beat.local, 0.6, 1.4, easeOut);
  if (reveal <= 0) return;
  ctx.save();
  ctx.globalAlpha *= reveal;

  const towerW = 380;
  const histH = 70;
  const layerGap = 36;
  const layerStep = histH + layerGap;
  const baseY0 = top + 460;

  // Left tower: Xavier (shrinking).
  const lx = 300;
  pill(ctx, 'XAVIER', lx, top, { bg: soft(XAVIER_COL, 0.82), fg: shade(XAVIER_COL, -0.2), size: 28, padX: 22, padY: 12, align: 'center', letterSpacing: 1.5 });
  for (let i = 0; i < 4; i++) {
    const a = segEase(beat.local, 0.7 + i * 0.12, 1.2 + i * 0.12, easeOut);
    if (a <= 0) continue;
    const by = baseY0 - i * layerStep;
    drawHist(ctx, lx, by, towerW, histH, {
      spread: Math.pow(INV_SQRT2, i), chopFront: 0.5, fill: XAVIER_COL, alpha: a * 0.85,
    });
    line(ctx, lx - towerW / 2 - 8, by, lx + towerW / 2 + 8, by, { color: PALETTE.hairline, width: 2, alpha: a * 0.5 });
  }
  // Red down-arrow showing decay.
  const arrA = segEase(beat.local, 1.3, 1.8, easeOut);
  if (arrA > 0) {
    arrow(ctx, lx + towerW / 2 + 34, baseY0 - 10, lx + towerW / 2 + 34, baseY0 - 3 * layerStep - histH - 16, {
      color: CHOP_COL, width: 4, head: 16, alpha: arrA * 0.7, dash: [6, 8],
    });
  }

  // Right tower: He (steady).
  const rx = 780;
  pill(ctx, 'HE', rx, top, { bg: soft(HE_COL, 0.82), fg: shade(HE_COL, -0.15), size: 28, padX: 22, padY: 12, align: 'center', letterSpacing: 1.5 });
  for (let i = 0; i < 4; i++) {
    const a = segEase(beat.local, 0.8 + i * 0.12, 1.3 + i * 0.12, easeOut);
    if (a <= 0) continue;
    const by = baseY0 - i * layerStep;
    drawHist(ctx, rx, by, towerW, histH, {
      spread: 1, chopFront: 0.5, fill: HE_COL, alpha: a,
    });
    line(ctx, rx - towerW / 2 - 8, by, rx + towerW / 2 + 8, by, { color: PALETTE.hairline, width: 2, alpha: a * 0.5 });
  }
  // Green up-arrow showing signal preserved.
  const arrB = segEase(beat.local, 1.4, 1.9, easeOut);
  if (arrB > 0) {
    arrow(ctx, rx - towerW / 2 - 34, baseY0 - 3 * layerStep - histH - 16, rx - towerW / 2 - 34, baseY0 - 10, {
      color: GOOD_COL, width: 4, head: 16, alpha: arrB * 0.7,
    });
  }

  // VS badge in the centre.
  const vsP = pop(beat.local, 1.1, 0.5);
  if (vsP > 0) {
    const vsY = baseY0 - 1.5 * layerStep - histH / 2;
    ctx.save();
    ctx.globalAlpha *= vsP;
    circle(ctx, 540, vsY, 46, { fill: PALETTE.ink });
    text(ctx, 'VS', 540, vsY, { size: 36, weight: 800, family: 'display', color: PALETTE.paper, align: 'center', baseline: 'middle' });
    ctx.restore();
  }

  text(ctx, 'same deep network · two initializations', 540, baseY0 + 56, {
    size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
    alpha: segEase(beat.local, 1.5, 2.0, easeOut),
  });
  ctx.restore();
}

// ── See: one histogram chopped by ReLU, then compounding across layers ───────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;
  const intro = segEase(beat.local, 0, 0.5, easeOut);

  pill(ctx, 'PICTURE IT · ReLU CHOPS THE NEGATIVES', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  // ── Top: one big histogram, chopped live ──
  const cx = 540;
  const baseY = 680;
  const histW = 760;
  const histH = 250;

  text(ctx, 'pre-activations z  (one layer)', cx, 310, {
    size: 30, weight: 700, family: 'body', color: PALETTE.inkSoft, align: 'center', alpha: intro,
  });

  // Bars grow in.
  const grow = segEase(beat.local, 0.1, 0.7, easeOut);
  // Chop sweep: front moves from 0 (left edge) to 0.5 (centre).
  const chopP = segEase(beat.local, 0.8, 1.8, easeInOut);
  const chopFront = chopP > 0 ? chopP * 0.5 : -1;
  const chopped = chopP >= 1;

  // Baseline axis.
  line(ctx, cx - histW / 2 - 30, baseY, cx + histW / 2 + 30, baseY, {
    color: PALETTE.ink, width: 3, alpha: 0.35 * intro,
  });
  // Centre tick at z = 0.
  line(ctx, cx, baseY - 8, cx, baseY + 8, { color: PALETTE.ink, width: 3, alpha: 0.5 * intro });

  drawHist(ctx, cx, baseY, histW, histH * grow, {
    spread: 1, chopFront, fill: ACCENT, alpha: intro,
    ghost: chopped ? 0.5 : 0,
  });
  if (chopP > 0 && chopP < 1) {
    drawChopLine(ctx, cx, baseY, histW, histH * grow, 1, chopFront, 1);
  }

  // Axis labels.
  const axisA = segEase(beat.local, 0.4, 0.9, easeOut);
  text(ctx, '−3σ', cx - histW / 2, baseY + 36, { size: 26, weight: 600, family: 'mono', color: PALETTE.muted, align: 'center', alpha: axisA });
  text(ctx, '0', cx, baseY + 36, { size: 26, weight: 700, family: 'mono', color: PALETTE.ink, align: 'center', alpha: axisA });
  text(ctx, '+3σ', cx + histW / 2, baseY + 36, { size: 26, weight: 600, family: 'mono', color: PALETTE.muted, align: 'center', alpha: axisA });

  // ReLU label near the chop.
  const reluA = segEase(beat.local, 1.0, 1.5, easeOut);
  if (reluA > 0) {
    pill(ctx, 'ReLU:  max(0, z)', cx - histW / 4, baseY - histH - 70, {
      bg: soft(CHOP_COL, 0.88), fg: PALETTE.redInk, size: 28, padX: 20, padY: 12, align: 'center', alpha: reluA,
    });
  }

  // ── Middle: variance bracket shrinks ──
  const bracketA = segEase(beat.local, 1.9, 2.5, easeOut);
  if (bracketA > 0) {
    const fullW = histW * 0.92;
    const halfW = fullW * INV_SQRT2;
    const by = baseY + 90;
    // Full-width bracket (before ReLU).
    widthBracket(ctx, cx - fullW / 2, cx + fullW / 2, by, 'variance before', {
      col: PALETTE.muted, alpha: bracketA * 0.6, labelDy: 32, size: 26,
    });
    // Half-width bracket (after ReLU) — slides in.
    const shrink = segEase(beat.local, 2.2, 2.9, easeInOut);
    const curW = lerp(fullW, halfW, shrink);
    widthBracket(ctx, cx - curW / 2, cx + curW / 2, by + 64, shrink > 0.5 ? 'variance after  ÷2' : '', {
      col: CHOP_COL, alpha: bracketA, labelDy: 32, size: 26,
    });
  }

  // ── Bottom: compounding across layers (horizontal row) ──
  const stackA = segEase(beat.local, 2.8, 3.4, easeOut);
  if (stackA > 0) {
    text(ctx, 'stacked deep, the variance compounds:', cx, 950, {
      size: 28, weight: 700, family: 'body', color: PALETTE.inkSoft, align: 'center', alpha: stackA,
    });

    const rowY = 1100;
    const miniW = 160;
    const miniH = 110;
    const centers = [150, 345, 540, 735, 930];
    for (let i = 0; i < 5; i++) {
      const a = segEase(beat.local, 2.9 + i * 0.16, 3.4 + i * 0.16, easeOut);
      if (a <= 0) continue;
      const mx = centers[i];
      drawHist(ctx, mx, rowY, miniW, miniH, {
        spread: XAVIER_SPREADS[i], chopFront: 0.5, fill: i === 4 ? CHOP_COL : XAVIER_COL, alpha: a * 0.9,
      });
      // Baseline.
      line(ctx, mx - miniW / 2 - 8, rowY, mx + miniW / 2 + 8, rowY, { color: PALETTE.hairline, width: 2, alpha: a });
      text(ctx, `L${i + 1}`, mx, rowY + 34, {
        size: 26, weight: 700, family: 'mono', color: i === 4 ? CHOP_COL : PALETTE.muted, align: 'center', alpha: a,
      });
      // Arrow to next layer.
      if (i < 4) {
        const arrA2 = segEase(beat.local, 3.1 + i * 0.16, 3.5 + i * 0.16, easeOut);
        arrow(ctx, mx + miniW / 2 + 10, rowY - miniH / 2, centers[i + 1] - miniW / 2 - 10, rowY - miniH / 2, {
          color: CHOP_COL, width: 3, head: 12, alpha: arrA2 * 0.65, dash: [5, 6],
        });
      }
    }
    // Summary label.
    const sumA = segEase(beat.local, 3.8, 4.4, easeOut);
    if (sumA > 0) {
      pill(ctx, 'each layer:  variance × 0.5  →  signal fades to a sliver', cx, 1210, {
        bg: soft(CHOP_COL, 0.9), fg: PALETTE.redInk, size: 27, padX: 24, padY: 14, align: 'center', alpha: sumA,
      });
    }
  }
}

// ── Test: options with traps ruled out ───────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'WHY NOT THE OTHER OPTIONS?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    A: 'assumes symmetric activations, not positive inputs',
    C: 'mismatch lives in hidden ReLU layers, not softmax',
    D: 'targets weight variance; biases stay at zero',
  };

  let y = 310;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.1 + i * 0.14, 0.6 + i * 0.14, easeOut);
    const isCorrect = opt.correct;
    const ruledOut = !isCorrect ? segEase(beat.local, 1.0 + i * 0.22, 1.5 + i * 0.22, easeInOut) : 0;
    const state = isCorrect ? 'focus' : ruledOut > 0.5 ? 'wrong' : 'idle';

    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });

    if (!isCorrect && ruledOut > 0.05) {
      ctx.save();
      ctx.globalAlpha *= clamp(ruledOut);
      const noteY = y + card.h + 6;
      fillRound(ctx, 72, noteY, 936, 42, 21, withAlpha(PALETTE.redSoft, 0.92), {
        stroke: withAlpha(PALETTE.red, 0.2), strokeWidth: 2,
      });
      text(ctx, `✕  ${traps[opt.letter]}`, 540, noteY + 22, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 48;
    }
    y += card.h + 16;
  });

  // Hint chip.
  const hintTop = Math.min(y + 12, 1280);
  const hintP = pop(beat.local, 2.4, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: tanh is symmetric · ReLU clips negatives to zero', 540, hintTop, {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 26, padX: 24, padY: 14, align: 'center', alpha: hintP,
    });
  }

  // ── Inset: the hint drawn — symmetric tanh (Xavier's assumption) vs ReLU clip ──
  const insetA = segEase(beat.local, 2.0, 2.6, easeOut);
  if (insetA > 0 && hintTop + 54 + 16 <= 990) {
    ctx.save();
    ctx.globalAlpha *= insetA;
    const cardY = 990;
    fillRound(ctx, 152, cardY, 776, 330, 28, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.18), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.06)', blur: 22, y: 10 },
    });
    text(ctx, 'the hint, drawn', 540, cardY + 46, {
      size: 28, weight: 800, family: 'display', color: PALETTE.inkSoft, align: 'center',
    });

    const grow = segEase(beat.local, 2.3, 3.1, easeOut);
    const labA = segEase(beat.local, 2.6, 3.2, easeOut);

    // Left: tanh — symmetric around zero, Xavier's assumption.
    const tanhPlot = makePlot(ctx, { x: 222, y: cardY + 86, w: 250, h: 140, xmin: -1, xmax: 1, ymin: -1, ymax: 1, accent: XAVIER_COL });
    tanhPlot.axes({ grid: false, ticks: false, labels: false, alpha: 0.45 });
    tanhPlot.hline(0, { color: PALETTE.muted, width: 2, dash: [6, 8], alpha: 0.5 });
    tanhPlot.vline(0, { color: PALETTE.muted, width: 2, dash: [6, 8], alpha: 0.5 });
    tanhPlot.curve((v) => Math.tanh(2.4 * v), { color: XAVIER_COL, width: 8, progress: grow });
    text(ctx, 'tanh · symmetric', 347, cardY + 262, {
      size: 26, weight: 700, family: 'mono', color: shade(XAVIER_COL, -0.2), align: 'center', alpha: labA,
    });
    text(ctx, "Xavier's assumption", 347, cardY + 298, {
      size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: labA,
    });

    // Right: ReLU — negative half clipped to zero.
    const reluPlot = makePlot(ctx, { x: 608, y: cardY + 86, w: 250, h: 140, xmin: -1, xmax: 1, ymin: -0.25, ymax: 1, accent: CHOP_COL });
    reluPlot.axes({ grid: false, ticks: false, labels: false, alpha: 0.45 });
    reluPlot.hline(0, { color: PALETTE.muted, width: 2, dash: [6, 8], alpha: 0.5 });
    reluPlot.vline(0, { color: PALETTE.muted, width: 2, dash: [6, 8], alpha: 0.5 });
    reluPlot.curve((v) => Math.max(0, v), { color: CHOP_COL, width: 8, progress: grow, fill: CHOP_COL });
    text(ctx, 'ReLU · max(0, z)', 733, cardY + 262, {
      size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', alpha: labA,
    });
    text(ctx, 'clips negatives to zero', 733, cardY + 298, {
      size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: labA,
    });
    ctx.restore();
  }
}

// ── Why: answer banner + side-by-side Xavier vs He towers ────────────────────

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optB = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.5, easeOut);

  const card = choiceCard(ctx, {
    x: 72, y: 232, w: 936, letter: optB.letter, text: optB.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });

  const banner = answerBanner(ctx, {
    x: 72, y: 232 + card.h + 16, w: 936, letter: optB.letter,
    text: 'ReLU zeroes half the pre-activations, halving variance per layer. He scales weight variance ×2 to compensate.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 28,
  });

  // ── Side-by-side towers ──
  const top = 232 + card.h + 16 + banner.h + 36;
  const towerA = segEase(beat.local, 0.5, 1.1, easeOut);
  if (towerA <= 0) return;

  const towerW = 360;
  const histH = 64;
  const layerStep = 90;
  const baseY0 = top + 620; // L1 (bottom) base
  const lx = 290;
  const rx = 790;

  ctx.save();
  ctx.globalAlpha *= towerA;

  // Tower labels.
  pill(ctx, 'XAVIER', lx, top, { bg: soft(XAVIER_COL, 0.82), fg: shade(XAVIER_COL, -0.2), size: 28, padX: 24, padY: 12, align: 'center', letterSpacing: 2 });
  pill(ctx, 'HE  ✓', rx, top, { bg: soft(GOOD_COL, 0.85), fg: PALETTE.greenInk, size: 28, padX: 24, padY: 12, align: 'center', letterSpacing: 2 });

  // Sub-labels.
  text(ctx, 'variance halves per layer', lx, top + 62, { size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center' });
  text(ctx, '×2 variance holds the width', rx, top + 62, { size: 26, weight: 600, family: 'body', color: PALETTE.greenInk, align: 'center' });

  // Draw 5 layers per tower, bottom (L1) to top (L5).
  for (let i = 0; i < 5; i++) {
    const a = segEase(beat.local, 0.7 + i * 0.14, 1.2 + i * 0.14, easeOut);
    if (a <= 0) continue;
    const by = baseY0 - i * layerStep;

    // Xavier: shrinking spread, slate colour, fading alpha toward top.
    drawHist(ctx, lx, by, towerW, histH, {
      spread: XAVIER_SPREADS[i], chopFront: 0.5, fill: XAVIER_COL,
      alpha: a * lerp(0.95, 0.65, i / 4),
    });
    line(ctx, lx - towerW / 2 - 10, by, lx + towerW / 2 + 10, by, { color: PALETTE.hairline, width: 2, alpha: a * 0.6 });

    // He: constant spread, strong blue.
    drawHist(ctx, rx, by, towerW, histH, {
      spread: HE_SPREADS[i], chopFront: 0.5, fill: HE_COL, alpha: a,
    });
    line(ctx, rx - towerW / 2 - 10, by, rx + towerW / 2 + 10, by, { color: PALETTE.hairline, width: 2, alpha: a * 0.6 });

    // Layer tags centred in each tower's empty (chopped-away) left half.
    text(ctx, `L${i + 1}`, lx - towerW / 4, by - histH / 2, {
      size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center', baseline: 'middle', alpha: a * 0.8,
    });
    text(ctx, `L${i + 1}`, rx - towerW / 4, by - histH / 2, {
      size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center', baseline: 'middle', alpha: a * 0.8,
    });
  }

  // Width brackets + sliver/steady labels above the towers.
  const bracketA = segEase(beat.local, 1.8, 2.4, easeOut);
  if (bracketA > 0) {
    const l5Base = baseY0 - 4 * layerStep;
    const topBracketY = l5Base - histH - 34;
    const botBracketY = baseY0 + 26;
    // Xavier: top bracket tiny (sliver), bottom bracket full width.
    widthBracket(ctx, lx - (towerW * XAVIER_SPREADS[4]) / 2, lx + (towerW * XAVIER_SPREADS[4]) / 2, topBracketY, '', { col: CHOP_COL, alpha: bracketA * 0.85 });
    text(ctx, 'sliver', lx, topBracketY - 24, { size: 26, weight: 800, family: 'mono', color: CHOP_COL, align: 'center', alpha: bracketA });
    widthBracket(ctx, lx - towerW / 2, lx + towerW / 2, botBracketY, '', { col: XAVIER_COL, alpha: bracketA * 0.45 });
    // He: top and bottom brackets same width (steady).
    widthBracket(ctx, rx - towerW / 2, rx + towerW / 2, topBracketY, '', { col: GOOD_COL, alpha: bracketA * 0.85 });
    text(ctx, 'steady', rx, topBracketY - 24, { size: 26, weight: 800, family: 'mono', color: PALETTE.greenInk, align: 'center', alpha: bracketA });
    widthBracket(ctx, rx - towerW / 2, rx + towerW / 2, botBracketY, '', { col: GOOD_COL, alpha: bracketA * 0.45 });
  }

  ctx.restore();

  // ── Math strip at the bottom ──
  const mathA = segEase(beat.local, 2.2, 2.8, easeOut);
  if (mathA > 0) {
    const my = Math.min(baseY0 + 70, 1250);
    ctx.save();
    ctx.globalAlpha *= mathA;
    fillRound(ctx, 72, my, 936, 84, 24, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.2), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.06)', blur: 20, y: 8 },
    });
    text(ctx, 'Xavier:  2/(n_in+n_out)', 272, my + 42, {
      size: 26, weight: 700, family: 'mono', color: XAVIER_COL, align: 'center', baseline: 'middle',
    });
    text(ctx, 'vs', 540, my + 42, { size: 26, weight: 700, family: 'body', color: PALETTE.muted, align: 'center', baseline: 'middle' });
    text(ctx, 'He:  2/n_in  (×2)', 808, my + 42, {
      size: 26, weight: 800, family: 'mono', color: HE_COL, align: 'center', baseline: 'middle',
    });
    ctx.restore();
  }
}

// ── Recap: big takeaway + formula + chips ────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big two-line rule.
  const y0 = 440;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'Halved by ReLU.', 0, 0, {
    size: 92, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -2,
  });
  text(ctx, 'Doubled by He.', 0, 110, {
    size: 92, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -2,
  });
  fillRound(ctx, -300, 146, 600 * segEase(beat.local, 0.3, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // Formula card.
  const fP = segEase(beat.local, 0.5, 1.1, easeOut);
  if (fP > 0) {
    ctx.save();
    ctx.globalAlpha *= fP;
    const fy = 680;
    fillRound(ctx, 152, fy, 776, 120, 28, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.22), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
    });
    text(ctx, 'He:  Var(W) = 2 / n_in', 540, fy + 60, {
      size: 44, weight: 700, family: 'mono', color: PALETTE.ink, align: 'center', baseline: 'middle',
    });
    // ×2 badge.
    pill(ctx, '×2 variance vs Xavier', 540, fy + 130, {
      bg: soft(GOOD_COL, 0.86), fg: PALETTE.greenInk, size: 26, padX: 22, padY: 12, align: 'center',
      alpha: segEase(beat.local, 0.8, 1.3, easeOut),
    });
    ctx.restore();
  }

  // Supporting chips.
  const chips = [
    { label: 'ReLU zeroes all negatives', col: CHOP_COL, fg: PALETTE.redInk },
    { label: 'variance halves every layer', col: XAVIER_COL, fg: shade(XAVIER_COL, -0.2) },
    { label: 'He scales weights by √2', col: ACCENT, fg: shade(ACCENT, -0.15) },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 1.0 + i * 0.18, 1.5 + i * 0.18, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 920 + i * 76, {
      bg: soft(chip.col, 0.88), fg: chip.fg, size: 30, padX: 28, padY: 16, align: 'center', alpha: a,
    });
  });

  // Bottom mnemonic.
  const mP = segEase(beat.local, 1.6, 2.1, easeOut);
  if (mP > 0) {
    text(ctx, 'tanh keeps variance · ReLU halves it · He doubles it back', 540, 1230, {
      size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: mP,
    });
  }

  ctx.restore();
}

// ── Scene definition ──────────────────────────────────────────────────────────

export default defineVideo({
  id: 26,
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
