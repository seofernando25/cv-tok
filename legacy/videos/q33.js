// Q33 · Architectures & Training — both losses plateau high = underfitting.
// Visual arc: stuck-lines teaser → loss plot with both curves flatlining high + U-cloud
// → options with mini sparklines, traps ruled out → answer A + residual proof → recap rule.

import {
  defineVideo, PALETTE, color, soft, shade, withAlpha, mix, clamp, lerp, seg, segEase,
  easeInOut, easeOut, easeOutBack, pop, rng,
  text, wrapText, pill, fillRound, circle, line, arrow, polyline,
  choiceCard, answerBanner, questionCard, makePlot, drawCheck, drawCross,
} from '../lib/kit.js';

const ACCENT = PALETTE.violet;
const INK = PALETTE.ink;

// ── Precomputed curve data (deterministic, outside draw) ────────────────────

// Underfitting: both losses drop fast then flatline HIGH above zero.
const underTrain = (e) => 0.52 + 0.42 * Math.exp(-e * 16);
const underVal = (e) => 0.60 + 0.38 * Math.exp(-e * 13);

// Overfitting: train drops toward zero, validation climbs back up.
const overTrain = (e) => 0.02 + 0.90 * Math.exp(-e * 5.5);
const overVal = (e) => 0.28 + 0.68 * Math.pow(e, 2.4);

// U-shaped point cloud with deterministic noise (a parabola no straight line can fit).
const rand = rng(33);
const U_POINTS = Array.from({ length: 22 }, (_, i) => {
  const x = 0.04 + (i / 21) * 0.92;
  const y = 4 * Math.pow(x - 0.5, 2) + (rand() - 0.5) * 0.10;
  return [x, clamp(y, 0.02, 0.98)];
});
// Best linear fit for a symmetric U is a horizontal line near the mean (~0.33).
const U_LINE_Y = 0.34;

// ── Sparkline helper: mini curve pattern inside a small box ─────────────────
// kind: 'under' | 'valBelow' | 'over' | 'diverge'

function drawSparkline(ctx, x, y, w, h, kind, alpha = 1) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);

  line(ctx, x, y + h, x + w, y + h, { color: PALETTE.hairline, width: 2 });
  line(ctx, x, y + h, x, y, { color: PALETTE.hairline, width: 2 });

  const px = (ex) => x + ex * w;
  const py = (loss) => y + h - loss * h;
  const N = 24;
  const pts = (fn) => Array.from({ length: N + 1 }, (_, i) => {
    const e = i / N;
    return [px(e), py(clamp(fn(e), 0, 1))];
  });

  if (kind === 'under') {
    polyline(ctx, pts(underTrain), { color: INK, width: 4 });
    polyline(ctx, pts(underVal), { color: ACCENT, width: 4 });
  } else if (kind === 'valBelow') {
    polyline(ctx, pts((e) => 0.55 + 0.35 * Math.exp(-e * 8)), { color: INK, width: 4 });
    polyline(ctx, pts((e) => 0.28 + 0.28 * Math.exp(-e * 8)), { color: ACCENT, width: 4 });
  } else if (kind === 'over') {
    polyline(ctx, pts(overTrain), { color: INK, width: 4 });
    polyline(ctx, pts(overVal), { color: ACCENT, width: 4 });
  } else if (kind === 'diverge') {
    polyline(ctx, pts((e) => 0.25 + 0.75 * Math.pow(e, 1.6)), { color: INK, width: 4 });
    polyline(ctx, pts((e) => 0.45 * Math.exp(-e * 12)), { color: ACCENT, width: 4 });
  }

  ctx.restore();
}

// ── U-cloud helper: scatter + best-fit line + residual sticks ───────────────

function drawUCloud(ctx, x, y, w, h, { appear = 1, showResiduals = 0, lineProgress = 1, dotProgress = 1 } = {}) {
  if (appear <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= clamp(appear);

  fillRound(ctx, x - 24, y - 24, w + 48, h + 48, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.14), strokeWidth: 2,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 22, y: 10 },
  });

  const px = (dx) => x + dx * w;
  const py = (dy) => y + h - dy * h;

  line(ctx, x, y + h, x + w, y + h, { color: PALETTE.ink, width: 3, alpha: 0.22 });
  line(ctx, x, y + h, x, y, { color: PALETTE.ink, width: 3, alpha: 0.22 });

  const ly = py(U_LINE_Y);
  if (lineProgress > 0) {
    line(ctx, x, ly, x + w * clamp(lineProgress), ly, { color: INK, width: 5, alpha: 0.85 });
  }

  U_POINTS.forEach(([dx, dy], i) => {
    const da = clamp(dotProgress * 1.6 - i * 0.04);
    if (da <= 0) return;
    const cx = px(dx);
    const cy = py(dy);
    if (showResiduals > 0) {
      line(ctx, cx, cy, cx, ly, {
        color: withAlpha(PALETTE.red, 0.30 * showResiduals * da),
        width: 3, dash: [4, 6],
      });
    }
    circle(ctx, cx, cy, 9, { fill: ACCENT, stroke: PALETTE.white, width: 3, alpha: da });
  });

  ctx.restore();
}

// ── Hook: question card + stuck-lines teaser ────────────────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 280, w: 936, text: env.entry.question, accent: ACCENT, size: 50, p: appear,
    kicker: 'THE QUESTION · Q33',
  });

  const reveal = segEase(beat.local, 0.25, 0.9, easeOut);
  if (reveal <= 0) return;

  const px0 = 172;
  const pw = 736;
  const ph = 340;
  const py0 = card.y + card.h + 70;

  ctx.save();
  ctx.globalAlpha *= reveal;

  fillRound(ctx, px0 - 24, py0 - 24, pw + 48, ph + 48, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.12), strokeWidth: 2,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 20, y: 8 },
  });

  line(ctx, px0, py0 + ph, px0 + pw, py0 + ph, { color: PALETTE.ink, width: 3, alpha: 0.22 });
  line(ctx, px0, py0 + ph, px0, py0, { color: PALETTE.ink, width: 3, alpha: 0.22 });

  const draw = segEase(beat.local, 0.35, 1.6, easeInOut);
  const N = 40;
  const mkPts = (fn) => Array.from({ length: N + 1 }, (_, i) => {
    const e = (i / N) * draw;
    return [px0 + e * pw, py0 + ph - fn(e) * ph];
  });

  if (draw > 0) {
    polyline(ctx, mkPts(underTrain), { color: INK, width: 6 });
    polyline(ctx, mkPts(underVal), { color: ACCENT, width: 6 });
  }

  if (draw > 0.65) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    const sx = px0 + pw * 0.78;
    const syT = py0 + ph - underTrain(0.78) * ph;
    const syV = py0 + ph - underVal(0.78) * ph;
    circle(ctx, sx, syT, 15 + pulse * 6, { stroke: INK, width: 3, alpha: 0.45 });
    circle(ctx, sx, syV, 15 + pulse * 6, { stroke: ACCENT, width: 3, alpha: 0.45 });
    text(ctx, 'stuck high?', px0 + pw / 2, py0 + ph + 60, {
      size: 34, weight: 700, family: 'display', color: PALETTE.muted, align: 'center',
      alpha: segEase(beat.local, 1.1, 1.7, easeOut),
    });
  }

  ctx.restore();
}

// ── See: loss plot with both curves plateauing high + U-cloud ───────────────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const intro = segEase(beat.local, 0, 0.6, easeOut);

  pill(ctx, 'PICTURE IT · LOSS VS EPOCH', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 22, padY: 12,
    alpha: intro, letterSpacing: 1.2,
  });

  const plot = makePlot(ctx, {
    x: 192, y: 310, w: 700, h: 370,
    xmin: 0, xmax: 1, ymin: 0, ymax: 1, accent: ACCENT,
  });

  ctx.save();
  ctx.globalAlpha *= intro;

  fillRound(ctx, 88, 272, 860, 550, 32, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.12), strokeWidth: 2,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 24, y: 10 },
  });

  plot.axes({
    ticks: true, labels: true, grid: true,
    xLabel: 'epoch', yLabel: 'loss',
    xticks: [0, 0.5, 1], yticks: [0, 0.5, 1],
  });

  // Plateau zone shading
  const zoneP = segEase(beat.local, 0.8, 1.4, easeOut);
  if (zoneP > 0) {
    const zy0 = plot.Y(0.74);
    const zy1 = plot.Y(0.46);
    ctx.save();
    ctx.globalAlpha *= zoneP;
    fillRound(ctx, plot.x, zy0, plot.w, zy1 - zy0, 12, withAlpha(PALETTE.red, 0.07), {});
    text(ctx, 'plateau zone', plot.x + plot.w - 16, zy0 + 32, {
      size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'right', alpha: zoneP,
    });
    ctx.restore();
  }

  // Curves animate on left-to-right
  const curveP = segEase(beat.local, 0.3, 1.8, easeInOut);
  plot.curve(underTrain, { color: INK, width: 7, progress: curveP, tip: true });
  plot.curve(underVal, { color: ACCENT, width: 7, progress: curveP, tip: true });

  // Legend
  const legP = segEase(beat.local, 1.2, 1.7, easeOut);
  if (legP > 0) {
    ctx.save();
    ctx.globalAlpha *= legP;
    const lx = plot.x + 24;
    const ly = plot.y + plot.h - 34;
    circle(ctx, lx, ly, 9, { fill: INK });
    text(ctx, 'train', lx + 20, ly, { size: 28, weight: 700, family: 'body', color: PALETTE.ink, baseline: 'middle' });
    circle(ctx, lx + 140, ly, 9, { fill: ACCENT });
    text(ctx, 'validation', lx + 160, ly, { size: 28, weight: 700, family: 'body', color: ACCENT, baseline: 'middle' });
    ctx.restore();
  }

  ctx.restore();

  // U-cloud below the plot
  const uP = segEase(beat.local, 0.9, 1.25, easeOut);
  if (uP > 0) {
    drawUCloud(ctx, 192, 930, 700, 300, {
      appear: uP,
      showResiduals: segEase(beat.local, 1.8, 2.4, easeOut),
      lineProgress: segEase(beat.local, 1.2, 1.8, easeOut),
      dotProgress: segEase(beat.local, 1.0, 1.7, easeOut),
    });
    text(ctx, 'a straight line can\u2019t bend to fit a U', 540, 1300, {
      size: 30, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
      alpha: segEase(beat.local, 1.8, 2.4, easeOut),
    });
  }
}

// ── Test: options with mini sparklines, traps ruled out ─────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);

  pill(ctx, 'WHICH PATTERN SIGNALS UNDERFITTING?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 22, padY: 12,
    alpha: intro, letterSpacing: 1.2,
  });

  const sparkKinds = { A: 'under', B: 'valBelow', C: 'over', D: 'diverge' };
  const traps = {
    B: 'dropout artifact, not underfitting',
    C: 'that\u2019s overfitting',
    D: 'unrealistic pattern',
  };

  let y = 300;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.1 + i * 0.14, 0.6 + i * 0.14, easeOut);
    const isCorrect = opt.correct;
    const ruledOut = !isCorrect ? segEase(beat.local, 1.0 + i * 0.25, 1.5 + i * 0.25, easeInOut) : 0;
    const state = isCorrect ? 'focus' : ruledOut > 0.5 ? 'wrong' : 'idle';

    const cardW = 680;
    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: cardW, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 28, alpha: enter, appear: enter,
    });

    // Sparkline panel to the right of the card
    const sparkX = 72 + cardW + 24;
    const sparkW = 1008 - sparkX;
    const sparkH = Math.min(card.h - 20, 96);
    const sparkY = y + (card.h - sparkH) / 2;

    ctx.save();
    ctx.globalAlpha *= enter;
    fillRound(ctx, sparkX, sparkY, sparkW, sparkH, 16, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.15), strokeWidth: 2,
    });
    drawSparkline(ctx, sparkX + 14, sparkY + 12, sparkW - 28, sparkH - 24, sparkKinds[opt.letter], enter);
    ctx.restore();

    y += card.h + 16;

    // Trap note below wrong cards. Space is always reserved so the cards below
    // never jump mid-beat; the note itself fades in as the option is ruled out.
    if (!isCorrect) {
      const noteY = y - 10;
      if (ruledOut > 0.01) {
        ctx.save();
        ctx.globalAlpha *= clamp(ruledOut);
        fillRound(ctx, 72, noteY, 936, 40, 20, withAlpha(PALETTE.redSoft, 0.92), {
          stroke: withAlpha(PALETTE.red, 0.2), strokeWidth: 2,
        });
        text(ctx, `\u2715  ${traps[opt.letter]}`, 540, noteY + 21, {
          size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
        });
        ctx.restore();
      }
      y += 46;
    }
  });
}

// ── Why: answer A + U-cloud residual proof ──────────────────────────────────

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optA = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.5, easeOut);

  const card = choiceCard(ctx, {
    x: 72, y: 232, w: 936, letter: optA.letter, text: optA.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });

  const banner = answerBanner(ctx, {
    x: 72, y: 232 + card.h + 16, w: 936, letter: optA.letter,
    text: 'Both losses plateau high: the model lacks capacity to fit even the training data.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 30,
  });

  const top = 232 + card.h + 16 + banner.h + 36;
  const uP = segEase(beat.local, 0.5, 1.1, easeOut);

  if (uP > 0) {
    pill(ctx, 'WHY THIS MEANS UNDERFITTING', 72, top, {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 25, padX: 20, padY: 12,
      alpha: uP, letterSpacing: 1,
    });

    drawUCloud(ctx, 192, top + 74, 700, 320, {
      appear: uP,
      showResiduals: segEase(beat.local, 1.0, 1.6, easeOut),
      lineProgress: segEase(beat.local, 0.7, 1.3, easeOut),
      dotProgress: segEase(beat.local, 0.5, 1.1, easeOut),
    });

    const callP = clamp(pop(beat.local, 1.4, 0.5));
    if (callP > 0) {
      text(ctx, 'big residuals on training data = high loss = underfitting', 540, top + 460, {
        size: 30, weight: 700, family: 'display', color: PALETTE.redInk, align: 'center', alpha: callP,
      });
    }
  }
}

// ── Recap: big rule + mini curve icon + chips ───────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);

  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 25, padX: 24, padY: 13,
    align: 'center', letterSpacing: 2,
  });

  const y0 = 470;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'both high', 0, 0, {
    size: 124, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -3,
  });
  text(ctx, '= underfit', 0, 142, {
    size: 124, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -3,
  });
  fillRound(ctx, -300, 194, 600 * segEase(beat.local, 0.3, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // Mini curve icon: two flat lines stuck high
  const iconP = segEase(beat.local, 0.5, 1.1, easeOut);
  if (iconP > 0) {
    ctx.save();
    ctx.globalAlpha *= iconP;
    const iw = 380;
    const ih = 190;
    const ix = 540 - iw / 2;
    const iy = 780;
    fillRound(ctx, ix - 24, iy - 24, iw + 48, ih + 48, 24, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.15), strokeWidth: 2,
      shadow: { color: 'rgba(21,22,28,0.06)', blur: 20, y: 8 },
    });
    line(ctx, ix, iy + ih, ix + iw, iy + ih, { color: PALETTE.hairline, width: 2 });
    line(ctx, ix, iy + ih, ix, iy, { color: PALETTE.hairline, width: 2 });
    // Both curves drop a little then flatline HIGH, validation just above train —
    // matching the main plot, never the val-below-train trap pattern.
    const lyTrain = iy + ih * 0.46;
    const lyVal = iy + ih * 0.34;
    const lineEnd = ix + iw - 90;
    polyline(ctx, [[ix + 8, iy + ih * 0.08], [ix + 54, lyTrain], [lineEnd, lyTrain]], { color: INK, width: 6 });
    polyline(ctx, [[ix + 8, iy + ih * 0.03], [ix + 54, lyVal], [lineEnd, lyVal]], { color: ACCENT, width: 6 });
    circle(ctx, ix + 8, iy + ih * 0.08, 7, { fill: INK });
    circle(ctx, ix + 8, iy + ih * 0.03, 7, { fill: ACCENT });
    text(ctx, 'train', lineEnd + 14, lyTrain, { size: 26, weight: 700, family: 'body', color: PALETTE.ink, baseline: 'middle' });
    text(ctx, 'val', lineEnd + 14, lyVal, { size: 26, weight: 700, family: 'body', color: ACCENT, baseline: 'middle' });
    ctx.restore();
  }

  const chips = [
    { label: 'low capacity', col: ACCENT },
    { label: 'can\u2019t fit train', col: PALETTE.red },
    { label: 'add layers or train longer', col: PALETTE.teal },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.8 + i * 0.18, 1.3 + i * 0.18, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 1090 + i * 76, {
      bg: soft(chip.col, 0.88),
      fg: chip.col === PALETTE.red ? PALETTE.redInk : shade(chip.col, -0.15),
      size: 30, padX: 28, padY: 16, align: 'center', alpha: a,
    });
  });

  ctx.restore();
}

// ── Scene definition ────────────────────────────────────────────────────────

export default defineVideo({
  id: 33,
  accent: 'violet',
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
