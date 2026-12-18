// Q42 · Transformers & Self-Supervision — without positional encodings, self-attention is
// permutation-invariant: interior class cues survive global mixing, but boundary coordinates blur.

import {
  defineVideo, PALETTE, color, soft, shade, withAlpha, mix, clamp, lerp, seg, segEase,
  easeInOut, easeOut, easeOutBack, pop, rng,
  text, wrapText, pill, fillRound, strokeRound, circle, line, arrow, bezier, polyline,
  choiceCard, answerBanner, questionCard, drawCheck, drawCross,
} from '../lib/kit.js';

const ACCENT = PALETTE.amber;        // #D97706
const ACCENT_DARK = '#B45309';
const ACCENT_DEEP = '#92400E';

// ── Precomputed data (deterministic, outside draw) ──────────────────────────

// 9×9 feature map heat: outer ring = sign border, inner disc = pictogram, corners = background.
const GRID = 9;
const rand = rng(42);
const HEAT = Array.from({ length: GRID }, (_, r) =>
  Array.from({ length: GRID }, (_, c) => {
    const dx = c - 4, dy = r - 4;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > 2.9 && d < 4.4) return 0.6 + rand() * 0.4;   // border ring
    if (d < 2.3) return 0.2 + rand() * 0.6;               // interior pictogram
    return rand() * 0.1;                                   // background
  })
);

// Token strip for the shuffle demo: 7 representative tokens.
const STRIP_N = 7;
const STRIP_HEAT = [0.92, 0.22, 0.78, 0.15, 0.88, 0.35, 0.68];
// Shuffle permutation: token i moves to slot SHUFFLE[i].
const SHUFFLE = [4, 0, 6, 2, 5, 1, 3];

function heatColor(v) {
  // Wider saturation range: low values stay visibly amber-tinted, not washed out.
  return mix(soft(ACCENT, 0.72), shade(ACCENT, -0.15), clamp(v));
}

// ── HOOK: the paradox — accuracy up, IoU down ───────────────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.7, easeOut);

  const card = questionCard(ctx, {
    x: 72, y: 270, w: 936, text: env.entry.question, accent: ACCENT, size: 40, p: appear,
    kicker: 'THE QUESTION · Q42',
  });

  const metricsY = card.y + card.h + 60;
  const mAppear = segEase(beat.local, 0.5, 1.1, easeOut);

  ctx.save();
  ctx.globalAlpha *= mAppear;

  // Left card: classification accuracy UP
  const lx = 300;
  fillRound(ctx, lx - 190, metricsY, 380, 210, 28, PALETTE.white, {
    stroke: withAlpha(PALETTE.green, 0.35), strokeWidth: 2.5,
    shadow: { color: 'rgba(22,163,74,0.10)', blur: 24, y: 10 },
  });
  text(ctx, 'classification', lx, metricsY + 46, { size: 27, weight: 700, family: 'body', color: PALETTE.inkSoft, align: 'center' });
  const upP = segEase(beat.local, 0.7, 1.3, easeOutBack);
  arrow(ctx, lx, metricsY + 165, lx, metricsY + 165 - 80 * upP, { color: PALETTE.green, width: 9, head: 26 });
  text(ctx, 'accuracy  ↑', lx, metricsY + 195, { size: 32, weight: 800, family: 'display', color: PALETTE.greenInk, align: 'center' });

  // Right card: bounding-box IoU DOWN
  const rx = 780;
  fillRound(ctx, rx - 190, metricsY, 380, 210, 28, PALETTE.white, {
    stroke: withAlpha(PALETTE.red, 0.35), strokeWidth: 2.5,
    shadow: { color: 'rgba(220,38,38,0.10)', blur: 24, y: 10 },
  });
  text(ctx, 'bounding box', rx, metricsY + 46, { size: 27, weight: 700, family: 'body', color: PALETTE.inkSoft, align: 'center' });
  const downP = segEase(beat.local, 0.7, 1.3, easeOutBack);
  arrow(ctx, rx, metricsY + 85, rx, metricsY + 85 + 80 * downP, { color: PALETTE.red, width: 9, head: 26 });
  text(ctx, 'IoU  ↓', rx, metricsY + 195, { size: 32, weight: 800, family: 'display', color: PALETTE.redInk, align: 'center' });

  ctx.restore();

  const whyP = pop(beat.local, 1.4, 0.5);
  if (whyP > 0) {
    text(ctx, 'what gives?', 540, metricsY + 300, {
      size: 56, weight: 800, family: 'display', color: ACCENT_DARK, align: 'center', alpha: whyP,
    });
  }
}

// ── SEE: 9×9 grid flattens to tokens, shuffle changes nothing ───────────────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;

  pill(ctx, 'PICTURE IT · THE SHUFFLE TEST', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 22, padY: 12, letterSpacing: 1.2,
    alpha: segEase(beat.local, 0, 0.5, easeOut),
  });

  // Phase timings within the beat
  const gridIn = segEase(p, 0.02, 0.22, easeOut);
  const gridOut = segEase(p, 0.34, 0.46, easeInOut);
  const stripIn = segEase(p, 0.50, 0.62, easeOut);
  const shuffleP = segEase(p, 0.64, 0.84, easeInOut);
  const arcsIn = segEase(p, 0.68, 0.86, easeOut);
  const outputIn = segEase(p, 0.72, 0.88, easeOut);

  // ── 9×9 grid (top) ──
  const gridSize = 380;
  const gridX = 540 - gridSize / 2;
  const gridY = 285;
  const cellGap = 5;
  const cellSize = (gridSize - cellGap * (GRID - 1)) / GRID;
  const gridAlpha = gridIn * (1 - gridOut);

  if (gridAlpha > 0.01) {
    for (let r = 0; r < GRID; r++) {
      for (let c = 0; c < GRID; c++) {
        const idx = r * GRID + c;
        const cellAppear = segEase(p, 0.02 + idx * 0.002, 0.14 + idx * 0.002, easeOut);
        const a = gridAlpha * cellAppear;
        if (a <= 0.01) continue;
        const cx = gridX + c * (cellSize + cellGap);
        const cy = gridY + r * (cellSize + cellGap);
        ctx.save();
        ctx.globalAlpha *= a;
        fillRound(ctx, cx, cy, cellSize, cellSize, cellSize * 0.2, heatColor(HEAT[r][c]), {
          stroke: withAlpha(ACCENT_DARK, 0.12), strokeWidth: 1.5,
        });
        ctx.restore();
      }
    }
    // Grid frame + label
    ctx.save();
    ctx.globalAlpha *= gridAlpha;
    strokeRound(ctx, gridX - 10, gridY - 10, gridSize + 20, gridSize + 20, 20, withAlpha(ACCENT_DARK, 0.25), 2.5);
    text(ctx, '9×9 feature map  →  81 tokens', 540, gridY + gridSize + 44, {
      size: 28, weight: 700, family: 'body', color: ACCENT_DARK, align: 'center',
    });
    ctx.restore();
  }

  // ── Flatten arrow (middle transition) ──
  const flatP = segEase(p, 0.34, 0.42, easeOut) * (1 - segEase(p, 0.42, 0.48, easeOut));
  if (flatP > 0.01) {
    ctx.save();
    ctx.globalAlpha *= flatP;
    arrow(ctx, 540, gridY + gridSize + 70, 540, gridY + gridSize + 130, { color: ACCENT, width: 6, head: 20 });
    text(ctx, 'flatten · no position tags', 540, gridY + gridSize + 165, {
      size: 30, weight: 800, family: 'display', color: ACCENT_DARK, align: 'center',
    });
    ctx.restore();
  }

  // ── Token strip (middle) ──
  const tokenSize = 84;
  const tokenGap = 22;
  const stripWidth = STRIP_N * tokenSize + (STRIP_N - 1) * tokenGap;
  const stripX = 540 - stripWidth / 2;
  const stripY = 800;

  if (stripIn > 0.01) {
    // Strip backing
    ctx.save();
    ctx.globalAlpha *= stripIn * 0.85;
    fillRound(ctx, stripX - 20, stripY - 16, stripWidth + 40, tokenSize + 32, 24, withAlpha(PALETTE.white, 0.9), {
      stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2.5,
    });
    ctx.restore();

    for (let i = 0; i < STRIP_N; i++) {
      const fromX = stripX + i * (tokenSize + tokenGap);
      const toX = stripX + SHUFFLE[i] * (tokenSize + tokenGap);
      const x = lerp(fromX, toX, shuffleP);
      // Arc upward during swap for visual clarity
      const arc = Math.sin(shuffleP * Math.PI) * 50 * (i % 2 === 0 ? 1 : -1);
      const y = stripY + arc;
      const a = stripIn * segEase(p, 0.50 + i * 0.02, 0.62 + i * 0.02, easeOut);

      ctx.save();
      ctx.globalAlpha *= a;
      // Token card
      fillRound(ctx, x, y, tokenSize, tokenSize, 20, heatColor(STRIP_HEAT[i]), {
        stroke: withAlpha(ACCENT_DEEP, 0.35), strokeWidth: 2.5,
        shadow: { color: withAlpha(ACCENT, 0.2), blur: 12, y: 6 },
      });
      // Token index label
      text(ctx, String(i + 1), x + tokenSize / 2, y + tokenSize / 2 + 2, {
        size: 30, weight: 800, family: 'mono',
        color: STRIP_HEAT[i] > 0.5 ? PALETTE.white : ACCENT_DEEP,
        align: 'center', baseline: 'middle',
      });
      ctx.restore();
    }

    // Strip label
    ctx.save();
    ctx.globalAlpha *= stripIn;
    text(ctx, '81 tokens · order unknown', 540, stripY + tokenSize + 42, {
      size: 27, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
    });
    ctx.restore();
  }

  // ── Attention arcs above the strip ──
  if (arcsIn > 0.01 && stripIn > 0.5) {
    ctx.save();
    ctx.globalAlpha *= arcsIn * 0.55;
    // Draw a fan of arcs from the leftmost token slot to others
    for (let j = 1; j < STRIP_N; j++) {
      const x0 = stripX + 0 * (tokenSize + tokenGap) + tokenSize / 2;
      const x1 = stripX + j * (tokenSize + tokenGap) + tokenSize / 2;
      const y0 = stripY + tokenSize / 2;
      const arcH = 60 + j * 14;
      bezier(ctx, [
        [x0, y0 - tokenSize / 2 - 4],
        [x0, y0 - tokenSize / 2 - arcH],
        [x1, y0 - tokenSize / 2 - arcH],
        [x1, y0 - tokenSize / 2 - 4],
      ], { color: ACCENT, width: 3, alpha: 0.5, progress: arcsIn });
    }
    ctx.restore();
  }

  // ── Output bars (bottom) — identical before and after shuffle ──
  if (outputIn > 0.01) {
    const outY = 990;
    ctx.save();
    ctx.globalAlpha *= outputIn;

    text(ctx, 'attention output', 72, outY - 16, { size: 26, weight: 700, family: 'body', color: PALETTE.inkSoft });

    // Token features bar
    fillRound(ctx, 72, outY + 10, 936, 56, 16, withAlpha(PALETTE.white, 0.85), {
      stroke: withAlpha(ACCENT, 0.2), strokeWidth: 2,
    });
    fillRound(ctx, 82, outY + 20, 700, 36, 10, soft(ACCENT, 0.55), {});
    text(ctx, 'token features', 96, outY + 38, { size: 26, weight: 700, family: 'mono', color: ACCENT_DEEP, baseline: 'middle' });
    drawCheck(ctx, 980, outY + 38, 16, { color: PALETTE.green, width: 7 });

    // Attention weights bar
    fillRound(ctx, 72, outY + 82, 936, 56, 16, withAlpha(PALETTE.white, 0.85), {
      stroke: withAlpha(ACCENT, 0.2), strokeWidth: 2,
    });
    fillRound(ctx, 82, outY + 92, 700, 36, 10, soft(ACCENT, 0.55), {});
    text(ctx, 'attention weights', 96, outY + 110, { size: 26, weight: 700, family: 'mono', color: ACCENT_DEEP, baseline: 'middle' });
    drawCheck(ctx, 980, outY + 110, 16, { color: PALETTE.green, width: 7 });

    // UNCHANGED stamp
    const stampP = pop(p, 0.78, 0.14);
    if (stampP > 0) {
      ctx.save();
      ctx.translate(540, outY + 190);
      ctx.rotate(-0.04);
      ctx.globalAlpha *= stampP;
      fillRound(ctx, -220, -34, 440, 68, 16, withAlpha(PALETTE.redSoft, 0.95), {
        stroke: withAlpha(PALETTE.red, 0.5), strokeWidth: 3,
      });
      text(ctx, 'IDENTICAL after shuffle', 0, 2, {
        size: 30, weight: 800, family: 'display', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
    }
    ctx.restore();
  }
}

// ── TEST: rule out the traps ────────────────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);

  pill(ctx, 'WHY DID IoU DROP?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    A: 'channels stay at 96 — nothing dropped',
    B: 'sigmoid still bounds outputs to [0, 1]',
    D: 'gradients flow through attention normally',
  };

  let y = 300;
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
      fillRound(ctx, 72, noteY, 936, 42, 21, withAlpha(PALETTE.redSoft, 0.92), {
        stroke: withAlpha(PALETTE.red, 0.2), strokeWidth: 2,
      });
      text(ctx, `✕  ${traps[opt.letter]}`, 540, noteY + 22, {
        size: 24, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 50;
    }
    y += card.h + 18;
  });

  // Hint chip
  const hintP = pop(beat.local, 2.5, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: what does attention ignore when tokens have no position?', 540, Math.min(y + 12, 1280), {
      bg: soft(ACCENT, 0.88), fg: ACCENT_DARK, size: 26, padX: 24, padY: 14, align: 'center', alpha: hintP,
    });
  }
}

// ── WHY: answer C + interior survives / boundary blurs / position fixes ─────

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optC = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.5, easeOut);

  // Correct option card
  const card = choiceCard(ctx, {
    x: 72, y: 232, w: 936, letter: optC.letter, text: optC.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });

  // Answer banner
  const banner = answerBanner(ctx, {
    x: 72, y: 232 + card.h + 14, w: 936, letter: optC.letter,
    text: 'Global token mixing recognizes interior pictograms but dilutes exact spatial coordinates.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 30,
  });

  // ── Visual: vertical stack — sign+box on top, position tags below ──
  const visTop = 232 + card.h + 14 + banner.h + 24;
  const visAppear = segEase(beat.local, 0.5, 1.0, easeOut);
  const blurP = segEase(beat.local, 0.8, 1.4, easeInOut);       // box blurs
  const fixP = segEase(beat.local, 1.8, 2.3, easeInOut);         // box sharpens

  if (visAppear <= 0.01) return;

  ctx.save();
  ctx.globalAlpha *= visAppear;

  const cx = 540;
  const signCY = visTop + 190;
  const signR = 105;

  // ── "interior: class ✓" pill above the sign ──
  const classLabelP = segEase(beat.local, 0.6, 1.0, easeOut);
  if (classLabelP > 0.01) {
    ctx.save();
    ctx.globalAlpha *= classLabelP;
    pill(ctx, 'interior cues: class ✓', cx, visTop - 8, {
      bg: soft(PALETTE.green, 0.88), fg: PALETTE.greenInk, size: 26, padX: 22, padY: 12, align: 'center',
    });
    ctx.restore();
  }

  // Sign body (circle)
  circle(ctx, cx, signCY, signR, { fill: soft(ACCENT, 0.82), stroke: withAlpha(ACCENT_DARK, 0.4), width: 3 });
  circle(ctx, cx, signCY, signR - 16, { fill: PALETTE.white, stroke: withAlpha(ACCENT_DARK, 0.2), width: 2 });

  // Interior pictogram: upward triangle
  const triR = 52;
  ctx.save();
  ctx.globalAlpha *= 0.9;
  ctx.beginPath();
  ctx.moveTo(cx, signCY - triR);
  ctx.lineTo(cx + triR * 0.87, signCY + triR * 0.5);
  ctx.lineTo(cx - triR * 0.87, signCY + triR * 0.5);
  ctx.closePath();
  ctx.fillStyle = withAlpha(ACCENT, 0.75);
  ctx.fill();
  ctx.strokeStyle = withAlpha(ACCENT_DEEP, 0.5);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Interior heat glow (pulsing)
  const glowPulse = 0.5 + 0.5 * Math.sin(t * 3);
  const glowR = signR * 0.75 + glowPulse * 8;
  const grad = ctx.createRadialGradient(cx, signCY, 10, cx, signCY, glowR);
  grad.addColorStop(0, withAlpha(ACCENT, 0.35 + glowPulse * 0.15));
  grad.addColorStop(1, withAlpha(ACCENT, 0));
  ctx.save();
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, signCY, glowR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Bounding box — sharp → blurred ghosts → sharp again
  const boxPad = 22;
  const boxX = cx - signR - boxPad;
  const boxY = signCY - signR - boxPad;
  const boxW = (signR + boxPad) * 2;
  const boxH = (signR + boxPad) * 2;

  const blurAmount = blurP * (1 - fixP);
  if (blurAmount < 0.05) {
    strokeRound(ctx, boxX, boxY, boxW, boxH, 16, withAlpha(fixP > 0.5 ? PALETTE.green : PALETTE.ink, 0.75), 4, { dash: [14, 8] });
  } else {
    // Blurred box: ghost copies fanning out with red tint
    for (let g = 0; g < 6; g++) {
      const off = (g - 2.5) * 16 * blurAmount;
      const a = (1 - blurAmount * 0.5) * (0.25 + 0.12 * g);
      strokeRound(ctx, boxX + off, boxY + off * 0.5, boxW, boxH, 16, withAlpha(PALETTE.red, a), 3, { dash: [14, 8] });
    }
  }

  // ── "boundary: IoU ↓/✓" pill below the box ──
  const boundaryY = boxY + boxH + 14;
  const iouDownP = segEase(beat.local, 0.9, 1.3, easeOut) * (1 - fixP);
  const iouUpP = segEase(beat.local, 2.0, 2.4, easeOut);
  if (iouDownP > 0.01) {
    ctx.save();
    ctx.globalAlpha *= iouDownP;
    pill(ctx, 'boundary: IoU ↓', cx, boundaryY, {
      bg: soft(PALETTE.red, 0.9), fg: PALETTE.redInk, size: 26, padX: 22, padY: 12, align: 'center',
    });
    ctx.restore();
  }
  if (iouUpP > 0.01) {
    ctx.save();
    ctx.globalAlpha *= iouUpP;
    pill(ctx, 'boundary: IoU ✓', cx, boundaryY, {
      bg: soft(PALETTE.green, 0.88), fg: PALETTE.greenInk, size: 26, padX: 22, padY: 12, align: 'center',
    });
    ctx.restore();
  }

  // ── Position tags section (below) ──
  const tagsLabelY = boundaryY + 70;
  const tagsLabelP = segEase(beat.local, 1.3, 1.7, easeOut);
  if (tagsLabelP > 0.01) {
    ctx.save();
    ctx.globalAlpha *= tagsLabelP;
    text(ctx, 'attach position tags  →  spatial order returns', cx, tagsLabelY, {
      size: 28, weight: 800, family: 'display', color: ACCENT_DARK, align: 'center',
    });
    ctx.restore();
  }

  // Mini 3×3 token grid with number tags
  const miniSize = 56;
  const miniGap = 8;
  const miniGridW = 3 * miniSize + 2 * miniGap;
  const miniX = cx - miniGridW / 2;
  const miniY = tagsLabelY + 20;

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const idx = r * 3 + c;
      const tagAppear = segEase(beat.local, 1.5 + idx * 0.06, 1.8 + idx * 0.06, easeOutBack);
      if (tagAppear <= 0.01) continue;
      const mx = miniX + c * (miniSize + miniGap);
      const my = miniY + r * (miniSize + miniGap);
      ctx.save();
      ctx.globalAlpha *= tagAppear;
      const slide = (1 - tagAppear) * -30;
      fillRound(ctx, mx, my + slide, miniSize, miniSize, 14, heatColor(0.3 + (idx % 3) * 0.25), {
        stroke: withAlpha(ACCENT_DEEP, 0.3), strokeWidth: 2,
      });
      // Position number tag (centered on the cell)
      text(ctx, String(idx + 1), mx + miniSize / 2, my + slide + miniSize / 2 + 2, {
        size: 24, weight: 800, family: 'mono',
        color: (0.3 + (idx % 3) * 0.25) > 0.5 ? PALETTE.white : ACCENT_DEEP,
        align: 'center', baseline: 'middle',
      });
      ctx.restore();
    }
  }

  ctx.restore();
}

// ── RECAP: no tags = no order ───────────────────────────────────────────────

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
  text(ctx, 'NO TAGS', 0, 0, {
    size: 120, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -3,
  });
  text(ctx, '= NO ORDER', 0, 140, {
    size: 120, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -3,
  });
  fillRound(ctx, -320, 185, 640 * segEase(beat.local, 0.3, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // Formula card
  const fP = segEase(beat.local, 0.5, 1.1, easeOut);
  if (fP > 0.01) {
    ctx.save();
    ctx.globalAlpha *= fP;
    const fy = 780;
    fillRound(ctx, 132, fy, 816, 120, 28, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
    });
    text(ctx, 'attention(X) = attention(shuffle(X))', 540, fy + 60, {
      size: 38, weight: 700, family: 'mono', color: PALETTE.ink, align: 'center', baseline: 'middle',
    });
    ctx.restore();
  }

  // Supporting chips
  const chips = [
    { label: 'permutation invariant', col: ACCENT },
    { label: 'class ✓  ·  boundary ✗', col: PALETTE.red },
    { label: 'add positional encodings', col: PALETTE.green },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.8 + i * 0.18, 1.3 + i * 0.18, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 970 + i * 76, {
      bg: soft(chip.col, 0.88),
      fg: chip.col === PALETTE.red ? PALETTE.redInk : chip.col === PALETTE.green ? PALETTE.greenInk : ACCENT_DARK,
      size: 30, padX: 28, padY: 16, align: 'center', alpha: a,
    });
  });

  // Bottom mnemonic
  const mP = segEase(beat.local, 1.3, 1.8, easeOut);
  if (mP > 0.01) {
    text(ctx, 'attention is global · position is local · you need both', 540, 1290, {
      size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: mP,
    });
  }

  ctx.restore();
}

// ── Scene definition ────────────────────────────────────────────────────────

export default defineVideo({
  id: 42,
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
