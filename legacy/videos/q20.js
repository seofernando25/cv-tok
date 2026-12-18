// Q20 · CNN Building Blocks — tiled convolution vs locally connected (unshared) layers.
// Core visual: a 3D row of spatial positions, each with a kernel chip floating above.
// Locally connected: every chip a unique color (noisy, no repeats).
// Tiled conv (t=3): chips cycle through a bank of 3 colors, repeating modulo t.
// Standard conv (t=1): every chip the same color — the fully-shared special case.

import {
  defineVideo, PALETTE, color, soft, shade, withAlpha, mix, clamp, lerp, seg, segEase,
  easeInOut, easeOut, easeOutBack, pop, rng, text, wrapText, pill, fillRound, circle, line, arrow,
  choiceCard, answerBanner, questionCard, View3D, drawCross, drawCheck,
} from '../lib/kit.js';

const ACCENT = PALETTE.blue;

// ── Constants ──────────────────────────────────────────────────────────────────

const N = 6;            // number of spatial positions in the row
const T = 3;            // tiled period: kernels repeat every t positions
const SPACING = 1.15;   // world-unit gap between adjacent positions

// The small kernel bank for tiled conv: K0, K1, K2.
const BANK = [PALETTE.blue, PALETTE.amber, PALETTE.teal];
const BANK_LABELS = ['K0', 'K1', 'K2'];

// Unique colors for the locally connected (unshared) layer — every position different.
const UNIQUE = [PALETTE.coral, PALETTE.violet, PALETTE.rose, PALETTE.emerald, PALETTE.sky, PALETTE.green];

// Precomputed per-position data (deterministic, outside draw).
const POSITIONS = Array.from({ length: N }, (_, i) => ({
  i,
  x: (i - (N - 1) / 2) * SPACING,
  uniqueColor: UNIQUE[i % UNIQUE.length],
  bankIndex: i % T,
  bankColor: BANK[i % T],
}));

// ── Shared 3D row renderer ─────────────────────────────────────────────────────

/**
 * Draw the row of positions with kernel chips. All animation params are 0..1.
 * opts:
 *   chipColor(i)     → color for chip at position i
 *   stalkRise        → 0..1 how far stalks have grown from the pad
 *   chipDrop(i)      → 0..1 how far chip i has dropped into place (staggered)
 *   chipAlpha(i)     → 0..1 opacity of chip i
 *   padAlpha         → 0..1 opacity of ground pads
 *   highlight        → index to pulse-ring, or -1
 *   t                → seconds, for continuous motion
 */
function drawKernelRow(ctx, v, opts) {
  const {
    chipColor, stalkRise = 1, chipDrop = () => 1, chipAlpha = () => 1,
    padAlpha = 1, highlight = -1, t = 0,
  } = opts;

  // Ground grid for spatial reference.
  v.grid(ctx, {
    plane: 'xz', at: -0.02,
    a: [-3.6, 3.6], b: [-1.4, 1.4], step: SPACING,
    color: PALETTE.ink, alpha: 0.07 * padAlpha, width: 2,
  });

  // Draw far-to-near (left to right with our camera yaw).
  for (let i = 0; i < N; i++) {
    const pos = POSITIONS[i];
    const ca = clamp(chipAlpha(i));
    if (ca <= 0.01 && stalkRise <= 0.01) continue;

    // Ground pad.
    if (padAlpha > 0.01) {
      v.box(ctx, {
        x: pos.x, y: 0.05, z: 0, w: 0.82, h: 0.1, d: 0.82,
        fill: soft(PALETTE.ink, 0.88), stroke: withAlpha(PALETTE.ink, 0.12),
        strokeWidth: 1.5, alpha: padAlpha,
      });
    }

    // Stalk rising from the pad.
    const sh = 0.92 * clamp(stalkRise);
    if (sh > 0.02) {
      v.box(ctx, {
        x: pos.x, y: 0.1 + sh / 2, z: 0, w: 0.14, h: sh, d: 0.14,
        fill: soft(PALETTE.inkSoft, 0.72), alpha: padAlpha,
      });
    }

    // Kernel chip floating above the stalk.
    const drop = clamp(chipDrop(i));
    if (drop > 0.01 && ca > 0.01) {
      const chipY = lerp(2.3, 1.18, easeOutBack(drop));
      const col = chipColor(i);
      const isHi = i === highlight;
      v.box(ctx, {
        x: pos.x, y: chipY, z: 0, w: 0.78, h: 0.16, d: 0.78,
        fill: col,
        stroke: isHi ? PALETTE.white : withAlpha(PALETTE.white, 0.55),
        strokeWidth: isHi ? 4 : 2.5,
        alpha: ca,
      });
      // Pulsing ring around the highlighted chip.
      if (isHi) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 5.5);
        const p = v.project([pos.x, chipY + 0.1, 0]);
        if (p.visible) {
          circle(ctx, p.x, p.y, 30 + pulse * 8, {
            stroke: PALETTE.white, width: 4, alpha: 0.7 + pulse * 0.3,
          });
        }
      }
    }
  }
}

// ── Hook: question card + 2D teaser strip ─────────────────────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 260, w: 936, text: env.entry.question, accent: ACCENT, size: 46, p: appear,
    kicker: 'THE QUESTION · Q20',
  });

  // Teaser: two rows of colored squares showing the contrast, labels above each row.
  const stripTop = card.y + card.h + 52;
  const reveal = segEase(beat.local, 0.6, 1.4, easeOut);
  if (reveal <= 0.01) return;

  ctx.save();
  ctx.globalAlpha *= reveal;

  const sq = 96;
  const gap = 18;
  const rowW = N * sq + (N - 1) * gap;
  const x0 = 540 - rowW / 2;

  // Row 1: locally connected — all unique (noisy). Label above, left-aligned.
  const row1LabelY = stripTop;
  const row1Y = stripTop + 46;
  const label1Alpha = segEase(beat.local, 0.7, 1.1, easeOut);
  text(ctx, 'locally connected', x0, row1LabelY, {
    size: 32, weight: 700, family: 'body', color: shade(PALETTE.coral, -0.15), align: 'left', baseline: 'bottom',
    alpha: label1Alpha,
  });
  text(ctx, 'every position unique', x0 + rowW, row1LabelY, {
    size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'right', baseline: 'bottom',
    alpha: label1Alpha,
  });
  for (let i = 0; i < N; i++) {
    const enter = segEase(beat.local, 0.8 + i * 0.06, 1.2 + i * 0.06, easeOut);
    if (enter <= 0.01) continue;
    const x = x0 + i * (sq + gap);
    const slide = (1 - enter) * 24;
    fillRound(ctx, x, row1Y + slide, sq, sq, 20, UNIQUE[i], {
      stroke: withAlpha(PALETTE.white, 0.6), strokeWidth: 2.5, alpha: enter,
    });
  }

  // VS divider between the two rows.
  const vsCy = row1Y + sq + 40;
  const vsAlpha = segEase(beat.local, 1.3, 1.7, easeOut);
  if (vsAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha *= vsAlpha;
    circle(ctx, 540, vsCy, 30, { fill: PALETTE.ink });
    text(ctx, 'VS', 540, vsCy + 1, { size: 26, weight: 800, family: 'display', color: PALETTE.paper, align: 'center', baseline: 'middle' });
    ctx.restore();
  }

  // Row 2: tiled conv — cycling bank colors (clean pattern). Label above.
  const row2LabelY = vsCy + 52;
  const row2Y = row2LabelY + 46;
  const reveal2 = segEase(beat.local, 1.2, 1.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= reveal2;
  text(ctx, 'tiled conv  t = 3', x0, row2LabelY, {
    size: 32, weight: 700, family: 'body', color: ACCENT, align: 'left', baseline: 'bottom',
  });
  text(ctx, 'repeats modulo t', x0 + rowW, row2LabelY, {
    size: 28, weight: 600, family: 'body', color: ACCENT, align: 'right', baseline: 'bottom',
  });
  for (let i = 0; i < N; i++) {
    const enter = segEase(beat.local, 1.3 + i * 0.06, 1.7 + i * 0.06, easeOut);
    if (enter <= 0.01) continue;
    const x = x0 + i * (sq + gap);
    const slide = (1 - enter) * 24;
    fillRound(ctx, x, row2Y + slide, sq, sq, 20, BANK[i % T], {
      stroke: withAlpha(PALETTE.white, 0.6), strokeWidth: 2.5, alpha: enter,
    });
    text(ctx, BANK_LABELS[i % T], x + sq / 2, row2Y + slide + sq / 2 + 2, {
      size: 32, weight: 800, family: 'mono', color: PALETTE.white, align: 'center', baseline: 'middle',
      alpha: enter,
    });
  }
  ctx.restore();

  // Bottom takeaway pill.
  const bottomAlpha = segEase(beat.local, 1.8, 2.3, easeOut);
  if (bottomAlpha > 0.01) {
    pill(ctx, 'same layer family · different sharing rules', 540, row2Y + sq + 36, {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 28, padX: 26, padY: 14, align: 'center', alpha: bottomAlpha,
    });
  }

  ctx.restore();
}

// ── See: build the 3D picture, morph locally-connected → tiled ────────────────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;

  pill(ctx, 'PICTURE IT · KERNELS ABOVE EACH POSITION', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, letterSpacing: 1.2,
    alpha: segEase(beat.local, 0, 0.5, easeOut),
  });

  const v = new View3D({
    cx: 540, cy: 900, scale: 142,
    yaw: -0.38 + Math.sin(t * 0.3) * 0.06,
    pitch: 0.45, dist: 12,
  });

  // Phase timings within the beat.
  const stalkRise = segEase(p, 0.0, 0.22, easeOut);
  const morph = segEase(p, 0.48, 0.72, easeInOut);   // unique → bank colors
  const bracketP = segEase(p, 0.78, 0.95, easeOut);   // period bracket appears

  // Chip colors: start unique, morph to bank cycle.
  const chipColor = (i) => mix(UNIQUE[i % UNIQUE.length], BANK[i % T], morph);

  // Staggered chip drop-in.
  const chipDrop = (i) => segEase(p, 0.08 + i * 0.04, 0.30 + i * 0.04, easeOut);
  const chipAlpha = (i) => segEase(p, 0.08 + i * 0.04, 0.22 + i * 0.04, easeOut);

  drawKernelRow(ctx, v, {
    chipColor, stalkRise, chipDrop, chipAlpha,
    padAlpha: segEase(p, 0, 0.15, easeOut),
    highlight: morph > 0.5 && morph < 0.9 ? Math.floor((p - 0.48) / 0.08) % N : -1,
    t,
  });

  // Stage label: switches from "locally connected" to "tiled conv" at the morph.
  // First label fades in early and holds until the morph; second takes over cleanly.
  const labelSwap = segEase(p, 0.44, 0.56, easeInOut);
  const labelY = 1230;
  if (labelSwap < 0.5) {
    const a = segEase(p, 0.05, 0.18, easeOut) * (1 - labelSwap * 2);
    if (a > 0.01) {
      pill(ctx, 'locally connected · every chip unique', 540, labelY, {
        bg: soft(PALETTE.coral, 0.88), fg: shade(PALETTE.coral, -0.2),
        size: 30, padX: 28, padY: 15, align: 'center', alpha: a,
      });
    }
  } else {
    const a = segEase(p, 0.50, 0.62, easeOut);
    if (a > 0.01) {
      pill(ctx, 'tiled conv · kernels cycle modulo t', 540, labelY, {
        bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15),
        size: 30, padX: 28, padY: 15, align: 'center', alpha: a,
      });
    }
  }

  // Period bracket + K-labels above the chips (appears after morph).
  if (bracketP > 0.01) {
    ctx.save();
    ctx.globalAlpha *= bracketP;

    // K0/K1/K2 labels above the first period (positions 0,1,2).
    for (let k = 0; k < T; k++) {
      const pos = POSITIONS[k];
      const lp = v.project([pos.x, 1.55, 0]);
      if (!lp.visible) continue;
      pill(ctx, BANK_LABELS[k], lp.x, lp.y - 22, {
        bg: BANK[k], fg: PALETTE.white, size: 26, padX: 16, padY: 8, align: 'center',
      });
    }

    // Bracket over the first period (positions 0..T-1).
    const a = v.project([POSITIONS[0].x - 0.5, 1.75, 0]);
    const b = v.project([POSITIONS[T - 1].x + 0.5, 1.75, 0]);
    if (a.visible && b.visible) {
      line(ctx, a.x, a.y, b.x, b.y, { color: ACCENT, width: 4, alpha: 0.8 });
      line(ctx, a.x, a.y, a.x, a.y + 16, { color: ACCENT, width: 4, alpha: 0.8 });
      line(ctx, b.x, b.y, b.x, b.y + 16, { color: ACCENT, width: 4, alpha: 0.8 });
      text(ctx, 'one period · t = 3', (a.x + b.x) / 2, a.y - 16, {
        size: 26, weight: 700, family: 'mono', color: ACCENT, align: 'center', baseline: 'bottom',
      });
    }

    // Arrow showing the repeat to the second period.
    const c = v.project([POSITIONS[T].x - 0.5, 1.75, 0]);
    const d = v.project([POSITIONS[N - 1].x + 0.5, 1.75, 0]);
    if (c.visible && d.visible) {
      arrow(ctx, c.x, c.y, d.x, d.y, { color: ACCENT, width: 3, head: 14, alpha: 0.55, dash: [8, 8] });
      text(ctx, 'repeats', (c.x + d.x) / 2, c.y - 16, {
        size: 26, weight: 600, family: 'body', color: ACCENT, align: 'center', baseline: 'bottom',
        alpha: 0.75,
      });
    }

    ctx.restore();
  }
}

// ── Test: options with traps ruled out ────────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'WHICH ONE DESCRIBES TILED CONV?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    A: 'no sharing → shift equivariance lost',
    B: 'opposite: every position holds unique weights',
    D: 'flipping = conv vs cross-correlation, not tiling',
  };

  let y = 300;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.1 + i * 0.14, 0.6 + i * 0.14, easeOut);
    const isCorrect = opt.correct;
    const ruledOut = !isCorrect ? segEase(beat.local, 0.9 + i * 0.2, 1.4 + i * 0.2, easeInOut) : 0;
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
      text(ctx, `✕  ${traps[opt.letter]}`, 540, noteY + 22, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 50;
    }
    y += card.h + 16;
  });

  // Hint chip pointing at C.
  const hintP = pop(beat.local, 2.2, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: the compromise between full sharing and zero sharing', 540, Math.min(y + 8, 1190), {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 26, padX: 24, padY: 14, align: 'center', alpha: hintP,
    });
  }
}

// ── Why: answer banner + clean tiled mechanism ────────────────────────────────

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
    text: 'Neighbors use distinct filters, but the kernel bank repeats periodically — t kernels reused modulo t.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 28,
  });

  // 3D scene below: the clean tiled pattern.
  const sceneTop = 232 + card.h + 16 + banner.h + 20;
  const sceneAlpha = segEase(beat.local, 0.5, 1.0, easeOut);
  if (sceneAlpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha *= sceneAlpha;

  const v = new View3D({
    cx: 540, cy: sceneTop + 330, scale: 142,
    yaw: -0.38 + Math.sin(t * 0.3) * 0.05,
    pitch: 0.45, dist: 12,
  });

  // All chips use bank colors from the start — this is the answer.
  const chipColor = (i) => BANK[i % T];
  const highlightCycle = Math.floor(beat.local / 0.5) % N;

  drawKernelRow(ctx, v, {
    chipColor,
    stalkRise: 1,
    chipDrop: () => 1,
    chipAlpha: () => 1,
    padAlpha: 1,
    highlight: highlightCycle,
    t,
  });

  // K-labels above each chip.
  for (let i = 0; i < N; i++) {
    const pos = POSITIONS[i];
    const lp = v.project([pos.x, 1.55, 0]);
    if (!lp.visible) continue;
    pill(ctx, BANK_LABELS[i % T], lp.x, lp.y - 20, {
      bg: BANK[i % T], fg: PALETTE.white, size: 26, padX: 14, padY: 7, align: 'center',
    });
  }

  // Period bracket over first t positions.
  const a = v.project([POSITIONS[0].x - 0.5, 1.82, 0]);
  const b = v.project([POSITIONS[T - 1].x + 0.5, 1.82, 0]);
  if (a.visible && b.visible) {
    line(ctx, a.x, a.y, b.x, b.y, { color: ACCENT, width: 4, alpha: 0.85 });
    line(ctx, a.x, a.y, a.x, a.y + 14, { color: ACCENT, width: 4, alpha: 0.85 });
    line(ctx, b.x, b.y, b.x, b.y + 14, { color: ACCENT, width: 4, alpha: 0.85 });
    text(ctx, 'period = t', (a.x + b.x) / 2, a.y - 14, {
      size: 26, weight: 700, family: 'mono', color: ACCENT, align: 'center', baseline: 'bottom',
    });
  }

  ctx.restore();

  // Legend pills below the scene.
  const legendY = Math.min(sceneTop + 500, 1130);
  const legendAlpha = segEase(beat.local, 0.9, 1.4, easeOut);
  if (legendAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha *= legendAlpha;
    const legendItems = [
      { label: 'K0', col: BANK[0] },
      { label: 'K1', col: BANK[1] },
      { label: 'K2', col: BANK[2] },
    ];
    const lw = 130;
    const lgap = 20;
    const totalW = legendItems.length * lw + (legendItems.length - 1) * lgap;
    const lx0 = 540 - totalW / 2;
    legendItems.forEach((item, i) => {
      const x = lx0 + i * (lw + lgap);
      fillRound(ctx, x, legendY, lw, 56, 16, item.col, {
        stroke: withAlpha(PALETTE.white, 0.6), strokeWidth: 2.5,
      });
      text(ctx, item.label, x + lw / 2, legendY + 30, {
        size: 28, weight: 800, family: 'mono', color: PALETTE.white, align: 'center', baseline: 'middle',
      });
    });
    text(ctx, 'a bank of t = 3 kernels, reused across all positions', 540, legendY + 88, {
      size: 28, weight: 600, family: 'body', color: PALETTE.inkSoft, align: 'center',
    });
    ctx.restore();
  }
}

// ── Recap: big formula + spectrum chips ───────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big rule.
  const y0 = 440;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'Tiles, not', 0, 0, {
    size: 96, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -3,
  });
  text(ctx, 'snowflakes', 0, 116, {
    size: 96, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -3,
  });
  fillRound(ctx, -260, 152, 520 * segEase(beat.local, 0.25, 0.9, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // Formula card.
  const fP = segEase(beat.local, 0.45, 1.0, easeOut);
  ctx.save();
  ctx.globalAlpha *= fP;
  const fy = 680;
  fillRound(ctx, 152, fy, 776, 120, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.22), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
  });
  text(ctx, 'kernel(p) = K[p mod t]', 540, fy + 62, {
    size: 46, weight: 700, family: 'mono', color: PALETTE.ink, align: 'center', baseline: 'middle',
  });
  ctx.restore();

  // Spectrum: three mini strips showing t=1, t=3, t=6.
  const spectrum = [
    { label: 't = 1', sub: 'shared', colors: Array(N).fill(BANK[0]) },
    { label: 't = 3', sub: 'tiled', colors: POSITIONS.map((p) => p.bankColor) },
    { label: 't = 6', sub: 'unshared', colors: UNIQUE },
  ];
  const stripY = 850;
  const sq = 44;
  const sgap = 8;
  const stripW = N * sq + (N - 1) * sgap;

  spectrum.forEach((row, ri) => {
    const a = segEase(beat.local, 0.7 + ri * 0.2, 1.2 + ri * 0.2, easeOut);
    if (a <= 0.01) return;
    const ry = stripY + ri * 118;
    ctx.save();
    ctx.globalAlpha *= a;
    const slide = (1 - a) * 30;

    // Label on the left.
    text(ctx, row.label, 200, ry + sq / 2 + slide, {
      size: 32, weight: 800, family: 'mono', color: ri === 1 ? ACCENT : PALETTE.inkSoft,
      align: 'right', baseline: 'middle',
    });
    text(ctx, row.sub, 200, ry + sq / 2 + 30 + slide, {
      size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'right', baseline: 'middle',
    });

    // Color strip.
    const sx0 = 240;
    for (let i = 0; i < N; i++) {
      fillRound(ctx, sx0 + i * (sq + sgap), ry + slide, sq, sq, 10, row.colors[i % row.colors.length], {
        stroke: withAlpha(PALETTE.white, 0.5), strokeWidth: 2,
      });
    }
    ctx.restore();
  });

  // Bottom mnemonic.
  const mP = segEase(beat.local, 1.4, 1.9, easeOut);
  if (mP > 0) {
    text(ctx, 'full sharing  ←  t  →  zero sharing', 540, 1225, {
      size: 30, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: mP,
    });
  }

  ctx.restore();
}

// ── Scene definition ──────────────────────────────────────────────────────────

export default defineVideo({
  id: 20,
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
