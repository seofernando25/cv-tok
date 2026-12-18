// Q02 · Filtering & Point Ops — the median filter is non-linear: order-statistic ranking breaks additivity.
// Visual arc: 3×3 neighborhood → sorting tower → median drops to center; then a split-view proof
// that med(x+y) ≠ med(x) + med(y) using two signals with outliers.

import {
  defineVideo, PALETTE, color, soft, shade, withAlpha, mix, clamp, lerp, segEase, easeInOut, easeOut, pop,
  text, pill, fillRound, circle, line, arrow,
  choiceCard, answerBanner, questionCard, View3D, drawCross,
} from '../lib/kit.js';

const ACCENT = PALETTE.indigo;
const ALT = PALETTE.amber;
const TEAL = PALETTE.teal;

// ── Precomputed data (deterministic, outside draw) ────────────────────────────

// 3×3 neighborhood: values 1–9 shuffled. Sorted median (5th of 9) = 5.
const HOOD = [3, 7, 1, 8, 5, 9, 2, 6, 4];
const HOOD_SORTED = [...HOOD].sort((a, b) => a - b); // [1,2,3,4,5,6,7,8,9]

// Split-view counterexample: med(x+y) ≠ med(x) + med(y)
// x = [1,2,100,4,5] → med 4;  y = [5,4,3,2,100] → med 4;  x+y = [6,6,103,6,105] → med 6.  4+4=8 ≠ 6.
const SIG_X = [1, 2, 100, 4, 5];
const SIG_Y = [5, 4, 3, 2, 100];
const SIG_SUM = SIG_X.map((v, i) => v + SIG_Y[i]);
const medianOf = (arr) => {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};
// Index (in original order) of the element that ends up at the median sorted position.
const medianIndexOf = (arr) => {
  const indexed = arr.map((v, i) => ({ v, i }));
  indexed.sort((a, b) => a.v - b.v || a.i - b.i);
  return indexed[Math.floor(indexed.length / 2)].i;
};
const MED_X = medianOf(SIG_X); // 4
const MED_Y = medianOf(SIG_Y); // 4
const MED_SUM = medianOf(SIG_SUM); // 6
const IDX_X = medianIndexOf(SIG_X); // 3 (value 4)
const IDX_Y = medianIndexOf(SIG_Y); // 1 (value 4)
const IDX_SUM = medianIndexOf(SIG_SUM); // 3 (value 6)
const SIG_MAX = 105;

// Bar height scale for split view: sqrt so small values stay visible next to 100+ outliers.
const barH = (v, maxH) => 24 + Math.sqrt(v / SIG_MAX) * (maxH - 24);

// ── Hook: question card + clean bar teaser ────────────────────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 280, w: 936, text: env.entry.question, accent: ACCENT, size: 50, p: appear,
    kicker: 'THE QUESTION · Q02',
  });

  // Teaser strip: 9 bars in original order, median (5) highlighted with a gentle pulse.
  const cy = card.y + card.h + 120;
  const reveal = segEase(beat.local, 0.5, 1.3, easeOut);
  ctx.save();
  ctx.globalAlpha *= reveal;

  const n = 9;
  const bw = 76;
  const gap = 20;
  const totalW = n * bw + (n - 1) * gap;
  const x0 = 540 - totalW / 2;
  const baseY = cy + 210;

  for (let i = 0; i < n; i++) {
    const val = HOOD[i];
    const h = 36 + val * 16;
    const x = x0 + i * (bw + gap);
    const isMed = val === 5;
    const enter = segEase(beat.local, 0.5 + i * 0.06, 1.0 + i * 0.06, easeOut);
    const hh = h * enter;
    fillRound(ctx, x, baseY - hh, bw, hh, 14, isMed ? ALT : soft(ACCENT, 0.72), {
      stroke: isMed ? PALETTE.white : null, strokeWidth: 3,
    });
    if (enter > 0.5) {
      text(ctx, String(val), x + bw / 2, baseY - hh - 14, {
        size: 26, weight: 700, family: 'mono', color: isMed ? ALT : PALETTE.muted, align: 'center',
        alpha: (enter - 0.5) * 2,
      });
    }
    // Pulsing ring around the median bar
    if (isMed && enter >= 1) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.5);
      circle(ctx, x + bw / 2, baseY - hh - 38, 14 + pulse * 4, {
        stroke: ALT, width: 4, alpha: 0.5 + pulse * 0.4,
      });
      text(ctx, 'median', x + bw / 2, baseY - hh - 72, {
        size: 24, weight: 800, family: 'mono', color: ALT, align: 'center',
      });
    }
  }
  // Baseline
  line(ctx, x0 - 20, baseY + 4, x0 + totalW + 20, baseY + 4, { color: PALETTE.hairline, width: 3 });
  text(ctx, 'sort the window → keep the middle', 540, baseY + 52, {
    size: 30, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
  });
  ctx.restore();
}

// ── See: 3×3 grid → sorting tower → median drops to center ────────────────────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;

  pill(ctx, 'PICTURE IT · THE SORTING TOWER', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 22, padY: 12, letterSpacing: 1.2,
    alpha: segEase(beat.local, 0, 0.5, easeOut),
  });

  const v = new View3D({
    cx: 540, cy: 900, scale: 112,
    yaw: -0.48 + Math.sin(t * 0.3) * 0.05,
    pitch: 0.52, dist: 12,
  });

  // Ground plane grid — wider spacing so the 3×3 reads clearly
  const GS = 1.35;
  v.grid(ctx, { plane: 'xz', at: 0, a: [-2.4, 2.4], b: [-2.4, 2.4], step: GS, color: PALETTE.ink, alpha: 0.07, width: 2 });

  // Phase timings within the beat (normalized 0→1)
  const rise = segEase(p, 0, 0.14, easeOut);
  const converge = segEase(p, 0.14, 0.40, easeInOut);
  const highlight = segEase(p, 0.66, 0.82, easeOut);
  const drop = segEase(p, 0.84, 1.0, easeInOut);

  const towerY = (r) => 0.55 + r * 0.38;
  // Center cell: on the ground in front of the tower, where the median lands
  const CC = { x: 0, y: 0.18, z: 1.9 };

  // Build bar draw list with interpolated positions
  const bars = [];
  for (let i = 0; i < 9; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const gx = (col - 1) * GS;
    const gz = (row - 1) * GS;
    const val = HOOD[i];
    // Moderate height variation so grid cells stay visually distinct
    const gh = 0.22 + val * 0.045;
    const origRank = i;
    const sortedRank = HOOD_SORTED.indexOf(val);
    const isMedian = sortedRank === 4;

    // Staggered sort: bars closer to their sorted slot move first
    const sortStart = 0.40 + Math.abs(origRank - sortedRank) * 0.012 + sortedRank * 0.018;
    const sortP = segEase(p, sortStart, sortStart + 0.16, easeInOut);

    let x, y, z, w, h, d;
    if (converge < 1) {
      const tyOrig = towerY(origRank);
      x = lerp(gx, 0, converge);
      z = lerp(gz, 0, converge);
      y = lerp((gh / 2) * rise, tyOrig, converge);
      w = lerp(0.55, 1.5, converge);
      h = lerp(gh * rise, 0.24, converge);
      d = lerp(0.55, 0.55, converge);
    } else {
      const tyOrig = towerY(origRank);
      const tySorted = towerY(sortedRank);
      x = 0; z = 0;
      y = lerp(tyOrig, tySorted, sortP);
      w = 1.5; h = 0.24; d = 0.55;
    }

    // Median drop: after highlight, the median slab glides down to the center cell
    if (isMedian && drop > 0) {
      const tySorted = towerY(sortedRank);
      x = lerp(0, CC.x, drop);
      y = lerp(tySorted, CC.y, drop);
      z = lerp(0, CC.z, drop);
      w = lerp(1.5, 0.8, drop);
      h = lerp(0.24, 0.32, drop);
      d = lerp(0.55, 0.8, drop);
    }

    let fill = soft(ACCENT, 0.38);
    if (isMedian && highlight > 0) fill = mix(soft(ACCENT, 0.38), ALT, highlight);

    bars.push({ x, y, z, w, h, d, fill, val, isMedian, sortedRank, highlight, converge, drop });
  }

  // Painter's order: farthest first
  bars.sort((a, b) => {
    const da = v.project([a.x, a.y, a.z]).z;
    const db = v.project([b.x, b.y, b.z]).z;
    return db - da;
  });

  for (const bar of bars) {
    v.box(ctx, {
      x: bar.x, y: bar.y, z: bar.z, w: bar.w, h: bar.h, d: bar.d,
      fill: bar.fill,
      stroke: bar.isMedian && bar.highlight > 0.3 ? PALETTE.white : withAlpha(PALETTE.white, 0.5),
      strokeWidth: bar.isMedian && bar.highlight > 0.3 ? 3 : 2,
    });
    // Value labels: visible during grid phase and tower phase (not mid-converge)
    const showLabel = bar.converge < 0.25 || bar.converge > 0.8 || bar.drop > 0.3;
    if (showLabel) {
      const lbl = v.project([bar.x, bar.y + bar.h / 2 + 0.15, bar.z + bar.d / 2 + 0.12]);
      if (lbl.visible) {
        text(ctx, String(bar.val), lbl.x, lbl.y, {
          size: 28, weight: 800, family: 'mono',
          color: bar.isMedian && bar.highlight > 0.3 ? ALT : PALETTE.inkSoft,
          align: 'center', baseline: 'middle',
        });
      }
    }
  }

  // Center cell target marker on the ground (fades in as the median drops)
  if (drop > 0.05) {
    const cp = v.project([CC.x, 0.01, CC.z]);
    if (cp.visible) {
      ctx.save();
      ctx.globalAlpha *= clamp(drop * 1.5);
      const pulse = 1 + 0.06 * Math.sin(t * 5);
      const sw = 56 * pulse;
      fillRound(ctx, cp.x - sw / 2, cp.y - sw / 4, sw, sw / 2, 10, withAlpha(ALT, 0.18), {
        stroke: withAlpha(ALT, 0.7), strokeWidth: 3,
      });
      text(ctx, 'center cell', cp.x, cp.y + 34, {
        size: 26, weight: 700, family: 'body', color: '#B45309', align: 'center',
      });
      ctx.restore();
    }
  }

  // Stage labels
  const lblAlpha = segEase(beat.local, 0.3, 0.8, easeOut);
  ctx.save();
  ctx.globalAlpha *= lblAlpha;
  if (converge < 0.5) {
    v.label(ctx, '3×3 neighborhood', [-2.0, 0, 2.0], {
      dx: -10, dy: 30, size: 28, color: PALETTE.inkSoft, align: 'left',
      bg: withAlpha(PALETTE.paper, 0.85),
    });
  }
  if (converge > 0.3 && drop < 0.3) {
    v.label(ctx, 'sorting tower', [0, towerY(8) + 0.5, 0], {
      dx: 0, dy: -20, size: 28, color: PALETTE.inkSoft,
      bg: withAlpha(PALETTE.paper, 0.85),
    });
  }
  ctx.restore();

  // Median callout — points at the median slab while it's still in the tower
  if (highlight > 0.2 && drop < 0.6) {
    const medY = towerY(4);
    const mp = v.project([0.8, medY, 0]);
    if (mp.visible) {
      ctx.save();
      ctx.globalAlpha *= highlight * (1 - drop);
      const pulse = 1 + 0.08 * Math.sin(t * 5);
      circle(ctx, mp.x, mp.y, 26 * pulse, { stroke: ALT, width: 5, alpha: 0.9 });
      arrow(ctx, mp.x + 34, mp.y, mp.x + 100, mp.y, { color: ALT, width: 5, head: 16 });
      text(ctx, 'median = 5th', mp.x + 112, mp.y - 14, {
        size: 28, weight: 800, family: 'display', color: ALT, align: 'left', baseline: 'middle',
      });
      text(ctx, 'drops to center', mp.x + 112, mp.y + 22, {
        size: 24, weight: 600, family: 'body', color: PALETTE.inkSoft, align: 'left', baseline: 'middle',
      });
      ctx.restore();
    }
  }
}

// ── Test: options with traps ruled out ────────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'WHY IS MEDIAN NON-LINEAR?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  // Trap notes for the three wrong options
  const traps = {
    B: 'border shifts don\u2019t decide linearity',
    C: 'fixed weights still satisfy superposition',
    D: 'low-pass filtering is linear',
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

    // Trap note below the card (in the gap), not overlapping the text
    if (!isCorrect && ruledOut > 0.05) {
      ctx.save();
      ctx.globalAlpha *= clamp(ruledOut);
      const noteY = y + card.h + 6;
      fillRound(ctx, 72, noteY, 936, 40, 20, withAlpha(PALETTE.redSoft, 0.92), {
        stroke: withAlpha(PALETTE.red, 0.2), strokeWidth: 2,
      });
      text(ctx, `✕  ${traps[opt.letter]}`, 540, noteY + 21, {
        size: 24, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 46; // extra gap for the note
    }
    y += card.h + 16;
  });

  // Hint chip at the bottom
  const hintP = pop(beat.local, 2.4, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: does med(x+y) = med(x) + med(y)?', 540, Math.min(y + 10, 1280), {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 27, padX: 24, padY: 14, align: 'center', alpha: hintP,
    });
  }
}

// ── Why: answer banner + split-view additivity counterexample ─────────────────

function drawSignalRow(ctx, { x, y, label, labelColor, values, medianIndex, barColor, maxH, appear, highlightMedian }) {
  ctx.save();
  ctx.globalAlpha *= clamp(appear);

  // Row label
  text(ctx, label, x, y + maxH / 2, {
    size: 30, weight: 800, family: 'display', color: labelColor, align: 'left', baseline: 'middle',
  });

  const bx0 = x + 170;
  const bw = 96;
  const gap = 20;
  const baseY = y + maxH;

  // Baseline
  line(ctx, bx0 - 12, baseY + 4, bx0 + 5 * (bw + gap) + 12, baseY + 4, { color: PALETTE.hairline, width: 3 });

  values.forEach((val, i) => {
    const h = barH(val, maxH) * appear;
    const bx = bx0 + i * (bw + gap);
    const isMed = i === medianIndex;
    const showMed = isMed && highlightMedian > 0.3;
    // Only the single median-position bar is solid amber; others are soft tint.
    fillRound(ctx, bx, baseY - h, bw, h, 12, showMed ? ALT : soft(barColor, 0.55), {
      stroke: showMed ? PALETTE.white : withAlpha(barColor, 0.25), strokeWidth: showMed ? 3 : 2,
    });
    // Value label above bar
    text(ctx, String(val), bx + bw / 2, baseY - h - 12, {
      size: 24, weight: 700, family: 'mono',
      color: showMed ? ALT : PALETTE.muted, align: 'center',
    });
  });
  ctx.restore();
}

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optA = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.5, easeOut);

  // Correct option card
  const card = choiceCard(ctx, {
    x: 72, y: 232, w: 936, letter: optA.letter, text: optA.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });

  // Answer banner
  const banner = answerBanner(ctx, {
    x: 72, y: 232 + card.h + 16, w: 936, letter: optA.letter,
    text: 'Order-statistic ranking does not obey F(a·x1 + b·x2) = a·F(x1) + b·F(x2).',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 28,
  });

  // Split-view counterexample below
  const top = 232 + card.h + 16 + banner.h + 30;
  const splitAppear = segEase(beat.local, 0.5, 1.1, easeOut);
  const medHighlight = segEase(beat.local, 1.0, 1.5, easeOut);

  ctx.save();
  ctx.globalAlpha *= splitAppear;

  // Section header + legend
  pill(ctx, 'THE PROOF', 72, top, {
    bg: soft(ALT, 0.88), fg: '#B45309', size: 25, padX: 20, padY: 12, letterSpacing: 1,
  });
  // Legend: solid amber = median
  const legX = 260;
  fillRound(ctx, legX, top + 8, 36, 36, 10, ALT, { stroke: PALETTE.white, strokeWidth: 2 });
  text(ctx, '= median value', legX + 48, top + 26, {
    size: 26, weight: 700, family: 'body', color: PALETTE.inkSoft, baseline: 'middle',
  });

  const rowH = 130;
  const rowGap = 34;
  const rowX = 72;
  let ry = top + 64;

  drawSignalRow(ctx, {
    x: rowX, y: ry, label: 'signal x', labelColor: ACCENT,
    values: SIG_X, medianIndex: IDX_X, barColor: ACCENT, maxH: rowH,
    appear: segEase(beat.local, 0.6, 1.0, easeOut), highlightMedian: medHighlight,
  });
  ry += rowH + rowGap;

  drawSignalRow(ctx, {
    x: rowX, y: ry, label: 'signal y', labelColor: TEAL,
    values: SIG_Y, medianIndex: IDX_Y, barColor: TEAL, maxH: rowH,
    appear: segEase(beat.local, 0.75, 1.15, easeOut), highlightMedian: medHighlight,
  });
  ry += rowH + rowGap;

  drawSignalRow(ctx, {
    x: rowX, y: ry, label: 'x + y', labelColor: ALT,
    values: SIG_SUM, medianIndex: IDX_SUM, barColor: ALT, maxH: rowH,
    appear: segEase(beat.local, 0.9, 1.3, easeOut), highlightMedian: medHighlight,
  });
  ry += rowH + 36;

  // The punchline equation — three zones, no overlap
  const eqP = pop(beat.local, 1.6, 0.5);
  if (eqP > 0) {
    ctx.save();
    ctx.globalAlpha *= eqP;
    const eqY = Math.min(ry, 1160);
    const eqH = 140;
    fillRound(ctx, 72, eqY, 936, eqH, 24, PALETTE.white, {
      stroke: withAlpha(PALETTE.red, 0.3), strokeWidth: 3,
      shadow: { color: 'rgba(220,38,38,0.1)', blur: 24, y: 10 },
    });
    // Left zone: sum of medians
    text(ctx, 'med(x) + med(y)', 300, eqY + 44, {
      size: 30, weight: 700, family: 'mono', color: PALETTE.inkSoft, align: 'center', baseline: 'middle',
    });
    text(ctx, '= 4 + 4 = 8', 300, eqY + 96, {
      size: 36, weight: 800, family: 'mono', color: PALETTE.ink, align: 'center', baseline: 'middle',
    });
    // Center: big not-equal
    text(ctx, '≠', 540, eqY + eqH / 2, {
      size: 52, weight: 800, family: 'display', color: PALETTE.red, align: 'center', baseline: 'middle',
    });
    // Right zone: median of sum
    text(ctx, 'med(x+y)', 780, eqY + 44, {
      size: 30, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
    });
    text(ctx, '= 6', 780, eqY + 96, {
      size: 36, weight: 800, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
    });
    drawCross(ctx, 955, eqY + eqH / 2, 22, { color: PALETTE.red, width: 9 });
    ctx.restore();
  }

  ctx.restore();
}

// ── Recap: big takeaway + formula + chips ─────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 25, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big rule
  const y0 = 480;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'ranking breaks', 0, 0, {
    size: 110, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -3,
  });
  text(ctx, 'additivity', 0, 130, {
    size: 110, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -3,
  });
  // Accent underline sweep
  fillRound(ctx, -280, 170, 560 * segEase(beat.local, 0.3, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // Formula card
  const fP = segEase(beat.local, 0.5, 1.1, easeOut);
  ctx.save();
  ctx.globalAlpha *= fP;
  const fy = 780;
  fillRound(ctx, 152, fy, 776, 130, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.2), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
  });
  text(ctx, 'med(x + y)  ≠  med(x) + med(y)', 540, fy + 65, {
    size: 44, weight: 700, family: 'mono', color: PALETTE.ink, align: 'center', baseline: 'middle',
  });
  ctx.restore();

  // Supporting chips
  const chips = [
    { label: 'order-statistic filter', col: ACCENT },
    { label: 'superposition fails', col: PALETTE.red },
    { label: 'non-linear spatial filter', col: ALT },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.8 + i * 0.18, 1.3 + i * 0.18, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 980 + i * 76, {
      bg: soft(chip.col, 0.88), fg: chip.col === PALETTE.red ? PALETTE.redInk : shade(chip.col, -0.15),
      size: 30, padX: 28, padY: 16, align: 'center', alpha: a,
    });
  });

  // Bottom mnemonic
  const mP = segEase(beat.local, 1.3, 1.8, easeOut);
  if (mP > 0) {
    text(ctx, 'linear: add first, then filter  ·  median: filter first, then rank', 540, 1290, {
      size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: mP,
    });
  }

  ctx.restore();
}

// ── Scene definition ──────────────────────────────────────────────────────────

export default defineVideo({
  id: 2,
  accent: 'indigo',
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
