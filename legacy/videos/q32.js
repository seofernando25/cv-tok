// Q32 · Architectures & Training — Dropout turns off at inference; BatchNorm switches to running stats.
// Visual metaphor: a physical MODE SWITCH (TRAIN ↔ INFER) wired to two layer modules.
// Dropout panel: neuron grid, random mask greys units in TRAIN, all alive in INFER.
// BatchNorm panel: live batch-stat meter in TRAIN, dimmed + locked running-stat gauge in INFER.

import {
  defineVideo, PALETTE, color, soft, shade, withAlpha, mix, clamp, lerp, seg, segEase,
  easeInOut, easeOut, easeOutBack, pop, rng,
  text, wrapText, pill, fillRound, strokeRound, circle, line, arrow, flow, dot,
  choiceCard, answerBanner, questionCard, drawCheck, drawCross,
} from '../lib/kit.js';

const ACCENT = PALETTE.violet;
const TRAIN = PALETTE.amber;
const TRAIN_INK = '#B45309';
const INFER = PALETTE.violet;
const INFER_INK = '#5B21B6';

// ── Precomputed deterministic data ──────────────────────────────────────────

const rand = rng(32);

// Dropout mask: 12 neurons, ~42% dropped during training.
const NEURON_COLS = 4;
const NEURON_ROWS = 3;
const NEURON_COUNT = NEURON_COLS * NEURON_ROWS;
const DROPOUT_MASK = Array.from({ length: NEURON_COUNT }, () => rand() < 0.42);

// Batch dots for the BN live meter (training mode).
const BATCH_DOTS = Array.from({ length: 7 }, () => ({
  phase: rand(),
  yOff: (rand() - 0.5) * 1.6,
  size: 8 + rand() * 5,
}));

// Fixed running stats shown at inference.
const RUN_MEAN = 0.42;
const RUN_VAR = 1.37;

// ── Reusable components ─────────────────────────────────────────────────────

/**
 * Physical mode toggle switch. position: 0 = TRAIN (left), 1 = INFER (right).
 * Returns { trackX, trackY, trackW, trackH, knobX }.
 */
function drawToggle(ctx, { cx, cy, w = 480, h = 104, position = 0, alpha = 1, t = 0, showLabels = true }) {
  const p = clamp(position);
  const trackX = cx - w / 2;
  const trackY = cy - h / 2;
  const knobR = h * 0.38;
  const pad = 10;
  const knobMinX = trackX + pad + knobR;
  const knobMaxX = trackX + w - pad - knobR;
  const knobX = lerp(knobMinX, knobMaxX, p);

  ctx.save();
  ctx.globalAlpha *= clamp(alpha);

  // Track: two-tone (amber left = TRAIN, violet right = INFER)
  fillRound(ctx, trackX, trackY, w, h, h / 2, PALETTE.white, {
    stroke: withAlpha(PALETTE.ink, 0.14), strokeWidth: 3,
    shadow: { color: 'rgba(21,22,28,0.10)', blur: 24, y: 10 },
  });
  // Left half tint (TRAIN)
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(trackX, trackY, w / 2, h, [h / 2, 0, 0, h / 2]);
  ctx.fillStyle = withAlpha(TRAIN, 0.14 + 0.1 * (1 - p));
  ctx.fill();
  ctx.restore();
  // Right half tint (INFER)
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(trackX + w / 2, trackY, w / 2, h, [0, h / 2, h / 2, 0]);
  ctx.fillStyle = withAlpha(INFER, 0.14 + 0.1 * p);
  ctx.fill();
  ctx.restore();

  // Center divider line
  line(ctx, cx, trackY + 12, cx, trackY + h - 12, { color: withAlpha(PALETTE.ink, 0.12), width: 2, dash: [5, 7] });

  // Knob
  const knobColor = mix(TRAIN, INFER, p);
  circle(ctx, knobX, cy, knobR + 4, { fill: withAlpha(PALETTE.ink, 0.08) });
  circle(ctx, knobX, cy, knobR, {
    fill: knobColor,
    stroke: PALETTE.white, width: 4,
  });
  // Knob inner highlight
  circle(ctx, knobX - knobR * 0.25, cy - knobR * 0.25, knobR * 0.3, { fill: withAlpha(PALETTE.white, 0.35) });

  // Labels
  if (showLabels) {
    const labelY = trackY - 34;
    text(ctx, 'TRAIN', trackX + 24, labelY, {
      size: 30, weight: 800, family: 'display',
      color: p < 0.5 ? TRAIN_INK : withAlpha(TRAIN_INK, 0.45),
      align: 'left', baseline: 'middle',
    });
    text(ctx, 'INFER', trackX + w - 24, labelY, {
      size: 30, weight: 800, family: 'display',
      color: p > 0.5 ? INFER_INK : withAlpha(INFER_INK, 0.45),
      align: 'right', baseline: 'middle',
    });
  }

  ctx.restore();
  return { trackX, trackY, trackW: w, trackH: h, knobX, knobY: cy };
}

/**
 * Dropout neuron grid. flip: 0 = TRAIN (mask active), 1 = INFER (all alive).
 */
function drawNeuronGrid(ctx, { cx, cy, cellW = 150, cellH = 110, flip = 0, alpha = 1, t = 0 }) {
  const f = clamp(flip);
  const gridW = NEURON_COLS * cellW;
  const gridH = NEURON_ROWS * cellH;
  const x0 = cx - gridW / 2 + cellW / 2;
  const y0 = cy - gridH / 2 + cellH / 2;
  const r = 38;

  ctx.save();
  ctx.globalAlpha *= clamp(alpha);

  for (let row = 0; row < NEURON_ROWS; row++) {
    for (let col = 0; col < NEURON_COLS; col++) {
      const idx = row * NEURON_COLS + col;
      const nx = x0 + col * cellW;
      const ny = y0 + row * cellH;
      const dropped = DROPOUT_MASK[idx];
      // In TRAIN (f=0): dropped neurons are grey. In INFER (f=1): all vivid.
      const dropAlpha = dropped ? 1 - f : 0;
      const aliveAlpha = dropped ? f : 1;

      // Connection stubs (subtle wires between neurons)
      if (col < NEURON_COLS - 1) {
        line(ctx, nx + r, ny, nx + cellW - r, ny, {
          color: withAlpha(PALETTE.ink, 0.08 + 0.06 * aliveAlpha), width: 3,
        });
      }

      // Neuron body — color blends from amber (TRAIN) to violet (INFER)
      const neuronColor = mix(TRAIN, ACCENT, f);
      if (dropAlpha > 0.01) {
        // Dropped: grey, dashed outline, small X
        circle(ctx, nx, ny, r, {
          fill: withAlpha(PALETTE.paperDeep, 0.9 * dropAlpha),
          stroke: withAlpha(PALETTE.muted, 0.5 * dropAlpha), width: 3, dash: [6, 6],
        });
        drawCross(ctx, nx, ny, 14, { color: withAlpha(PALETTE.muted, 0.7 * dropAlpha), width: 5 });
      }
      if (aliveAlpha > 0.01) {
        const pulse = dropped ? 1 + 0.06 * Math.sin(t * 4 + idx) : 1;
        circle(ctx, nx, ny, r * pulse, {
          fill: withAlpha(neuronColor, 0.85 * aliveAlpha),
          stroke: withAlpha(PALETTE.white, aliveAlpha), width: 3,
        });
        // Inner glow dot
        circle(ctx, nx, ny, r * 0.35, { fill: withAlpha(PALETTE.white, 0.5 * aliveAlpha) });
      }
    }
  }
  ctx.restore();
}

/**
 * BatchNorm stats meter. flip: 0 = TRAIN (live batch stats), 1 = INFER (locked running stats).
 */
function drawBNMeter(ctx, { cx, cy, w = 640, h = 120, flip = 0, alpha = 1, t = 0 }) {
  const f = clamp(flip);
  const x0 = cx - w / 2;
  const y0 = cy - h / 2;

  ctx.save();
  ctx.globalAlpha *= clamp(alpha);

  // Meter track
  fillRound(ctx, x0, y0, w, h, h / 2, PALETTE.white, {
    stroke: withAlpha(PALETTE.ink, 0.12), strokeWidth: 3,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 18, y: 8 },
  });

  // ── TRAIN side: live batch stats ──────────────────────────────────
  const trainAlpha = 1 - f;
  if (trainAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha *= trainAlpha;

    // Batch dots flowing in from the left
    for (const d of BATCH_DOTS) {
      const frac = ((t * 0.5 + d.phase) % 1 + 1) % 1;
      const dx = lerp(x0 - 60, x0 + w * 0.3, frac);
      const dy = cy + d.yOff * 30;
      const fade = Math.sin(Math.PI * frac);
      dot(ctx, dx, dy, d.size, TRAIN, { alpha: 0.7 * fade });
    }

    // Live needle oscillating (batch stats change per batch)
    const needleX = x0 + w * (0.35 + 0.15 * Math.sin(t * 2.3) + 0.05 * Math.sin(t * 5.1));
    // Gauge fill up to needle
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x0 + 6, y0 + 6, needleX - x0 - 6, h - 12, (h - 12) / 2);
    ctx.fillStyle = withAlpha(TRAIN, 0.22);
    ctx.fill();
    ctx.restore();
    // Needle
    line(ctx, needleX, y0 + 10, needleX, y0 + h - 10, { color: TRAIN, width: 6 });
    circle(ctx, needleX, cy, 10, { fill: TRAIN, stroke: PALETTE.white, width: 3 });

    // Live label
    text(ctx, 'batch  μ, σ²', cx, y0 - 22, {
      size: 28, weight: 700, family: 'mono', color: TRAIN_INK, align: 'center', baseline: 'middle',
    });
    const liveMu = (0.3 + 0.2 * Math.sin(t * 1.7)).toFixed(2);
    const liveVar = (1.1 + 0.4 * Math.cos(t * 2.1)).toFixed(2);
    text(ctx, `μ=${liveMu}  σ²=${liveVar}`, cx, y0 + h + 28, {
      size: 26, weight: 600, family: 'mono', color: withAlpha(TRAIN_INK, 0.8), align: 'center', baseline: 'middle',
    });
    ctx.restore();
  }

  // ── INFER side: locked running stats ──────────────────────────────
  const inferAlpha = f;
  if (inferAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha *= inferAlpha;

    // Dimmed gauge (full, static)
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x0 + 6, y0 + 6, w - 12, h - 12, (h - 12) / 2);
    ctx.fillStyle = withAlpha(INFER, 0.16);
    ctx.fill();
    ctx.restore();

    // Lock icon in the center
    const lockX = cx;
    const lockY = cy;
    // Lock body
    fillRound(ctx, lockX - 22, lockY - 8, 44, 34, 8, INFER, {});
    // Lock shackle
    ctx.save();
    ctx.strokeStyle = INFER;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(lockX, lockY - 8, 16, Math.PI, 0);
    ctx.stroke();
    ctx.restore();
    // Keyhole
    circle(ctx, lockX, lockY + 6, 5, { fill: PALETTE.white });

    // Locked label
    text(ctx, 'running  μ, σ²', cx, y0 - 22, {
      size: 28, weight: 700, family: 'mono', color: INFER_INK, align: 'center', baseline: 'middle',
    });
    text(ctx, `μ=${RUN_MEAN}  σ²=${RUN_VAR}`, cx, y0 + h + 28, {
      size: 26, weight: 600, family: 'mono', color: withAlpha(INFER_INK, 0.85), align: 'center', baseline: 'middle',
    });
    ctx.restore();
  }

  ctx.restore();
}

/** Small padlock icon. */
function drawLock(ctx, x, y, size, col, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  const s = size / 44;
  // Body
  fillRound(ctx, x - 22 * s, y - 8 * s, 44 * s, 34 * s, 8 * s, col, {});
  // Shackle
  ctx.strokeStyle = color(col);
  ctx.lineWidth = 7 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y - 8 * s, 16 * s, Math.PI, 0);
  ctx.stroke();
  // Keyhole
  circle(ctx, x, y + 6 * s, 5 * s, { fill: PALETTE.white });
  ctx.restore();
}

// ── Beat: HOOK ──────────────────────────────────────────────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);

  const card = questionCard(ctx, {
    x: 72, y: 280, w: 936, text: env.entry.question, accent: ACCENT, size: 48, p: appear,
    kicker: 'THE QUESTION · Q32',
  });

  // Teaser: toggle mid-flip with two layer chips below
  const teaserY = card.y + card.h + 56;
  const teaserP = segEase(beat.local, 0.5, 1.3, easeOut);
  if (teaserP <= 0) return;

  ctx.save();
  ctx.globalAlpha *= teaserP;

  // Toggle caught mid-flip (oscillating gently) — larger and more prominent
  const midFlip = 0.5 + 0.15 * Math.sin(t * 1.8);
  drawToggle(ctx, { cx: 540, cy: teaserY + 72, w: 520, h: 120, position: midFlip, alpha: 1, t });

  // Two layer chips below the toggle — taller with richer detail
  const chipY = teaserY + 230;
  const chipH = 190;
  const chipW = 440;
  const chipGap = 24;
  const chipX0 = 540 - chipW - chipGap / 2;
  const chipX1 = 540 + chipGap / 2;

  // ── Dropout chip ──
  fillRound(ctx, chipX0, chipY, chipW, chipH, 30, PALETTE.white, {
    stroke: withAlpha(TRAIN, 0.3), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 24, y: 10 },
  });
  // 2×4 mini neuron grid (some greyed with X)
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const idx = row * 4 + col;
      const nx = chipX0 + 70 + col * 80;
      const ny = chipY + 55 + row * 55;
      const dropped = DROPOUT_MASK[idx];
      if (dropped) {
        circle(ctx, nx, ny, 18, {
          fill: withAlpha(PALETTE.paperDeep, 0.9),
          stroke: withAlpha(PALETTE.muted, 0.5), width: 2.5, dash: [4, 4],
        });
        drawCross(ctx, nx, ny, 8, { color: withAlpha(PALETTE.muted, 0.6), width: 3 });
      } else {
        circle(ctx, nx, ny, 18, {
          fill: withAlpha(TRAIN, 0.75),
          stroke: withAlpha(PALETTE.white, 0.9), width: 2.5,
        });
        circle(ctx, nx, ny, 6, { fill: withAlpha(PALETTE.white, 0.5) });
      }
    }
  }
  text(ctx, 'Dropout', chipX0 + chipW / 2, chipY + chipH - 32, {
    size: 34, weight: 800, family: 'display', color: TRAIN_INK, align: 'center', baseline: 'middle',
  });
  // Pulsing ? badge
  const qPulse1 = 1 + 0.1 * Math.sin(t * 3);
  circle(ctx, chipX0 + chipW - 42, chipY + 36, 22 * qPulse1, {
    fill: withAlpha(TRAIN, 0.15), stroke: withAlpha(TRAIN, 0.4), width: 2,
  });
  text(ctx, '?', chipX0 + chipW - 42, chipY + 36, {
    size: 30, weight: 800, family: 'display', color: TRAIN_INK, align: 'center', baseline: 'middle',
  });

  // ── BatchNorm chip ──
  fillRound(ctx, chipX1, chipY, chipW, chipH, 30, PALETTE.white, {
    stroke: withAlpha(INFER, 0.3), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 24, y: 10 },
  });
  // Mini gauge with needle + batch dots
  const gaugeX = chipX1 + 50;
  const gaugeY = chipY + 42;
  const gaugeW = chipW - 100;
  const gaugeH = 36;
  fillRound(ctx, gaugeX, gaugeY, gaugeW, gaugeH, gaugeH / 2, withAlpha(INFER, 0.12), {
    stroke: withAlpha(INFER, 0.25), strokeWidth: 2,
  });
  // Flowing batch dots inside gauge
  for (let i = 0; i < 5; i++) {
    const frac = ((t * 0.6 + i * 0.2) % 1 + 1) % 1;
    const dx = gaugeX + 20 + frac * (gaugeW - 40);
    dot(ctx, dx, gaugeY + gaugeH / 2, 6, INFER, { alpha: 0.5 * Math.sin(Math.PI * frac) });
  }
  // Needle
  const needleX = gaugeX + gaugeW * (0.4 + 0.2 * Math.sin(t * 2.2));
  line(ctx, needleX, gaugeY + 4, needleX, gaugeY + gaugeH - 4, { color: INFER, width: 4 });
  // Second row: mini stat readout
  text(ctx, 'μ · σ²', chipX1 + chipW / 2, chipY + 118, {
    size: 28, weight: 700, family: 'mono', color: withAlpha(INFER_INK, 0.7), align: 'center', baseline: 'middle',
  });
  text(ctx, 'BatchNorm', chipX1 + chipW / 2, chipY + chipH - 32, {
    size: 34, weight: 800, family: 'display', color: INFER_INK, align: 'center', baseline: 'middle',
  });
  // Pulsing ? badge
  const qPulse2 = 1 + 0.1 * Math.sin(t * 3 + 1.5);
  circle(ctx, chipX1 + chipW - 42, chipY + 36, 22 * qPulse2, {
    fill: withAlpha(INFER, 0.15), stroke: withAlpha(INFER, 0.4), width: 2,
  });
  text(ctx, '?', chipX1 + chipW - 42, chipY + 36, {
    size: 30, weight: 800, family: 'display', color: INFER_INK, align: 'center', baseline: 'middle',
  });

  // Bottom teaser pill
  const pillP = segEase(beat.local, 1.1, 1.7, easeOut);
  if (pillP > 0) {
    pill(ctx, 'same network · two personalities', 540, chipY + chipH + 40, {
      bg: PALETTE.ink, fg: PALETTE.paper, size: 30, padX: 30, padY: 16, align: 'center',
      alpha: pillP, letterSpacing: 0.5,
      shadow: { color: 'rgba(21,22,28,0.18)', blur: 20, y: 8 },
    });
  }

  ctx.restore();
}

// ── Beat: SEE ───────────────────────────────────────────────────────────────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;

  pill(ctx, 'PICTURE IT · THE MODE SWITCH', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 22, padY: 12, letterSpacing: 1.2,
    alpha: segEase(beat.local, 0, 0.5, easeOut),
  });

  // Toggle flips from TRAIN (0) to INFER (1) during the middle of the beat
  const flip = segEase(p, 0.38, 0.72, easeInOut);
  const toggleAlpha = segEase(beat.local, 0.1, 0.6, easeOut);

  drawToggle(ctx, { cx: 540, cy: 380, w: 480, h: 104, position: flip, alpha: toggleAlpha, t });

  // Mode label under toggle
  const modeLabel = flip < 0.5 ? 'TRAINING MODE' : 'INFERENCE MODE';
  const modeColor = flip < 0.5 ? TRAIN_INK : INFER_INK;
  text(ctx, modeLabel, 540, 460, {
    size: 30, weight: 800, family: 'display', color: modeColor, align: 'center', baseline: 'middle',
    alpha: toggleAlpha,
  });

  // ── Dropout panel ──────────────────────────────────────────────────
  const dropPanelY = 510;
  const dropPanelH = 350;
  const dropAlpha = segEase(beat.local, 0.15, 0.55, easeOut);

  ctx.save();
  ctx.globalAlpha *= dropAlpha;
  fillRound(ctx, 72, dropPanelY, 936, dropPanelH, 32, PALETTE.white, {
    stroke: withAlpha(flip < 0.5 ? TRAIN : INFER, 0.25), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 26, y: 12 },
  });
  // Panel header
  const headerColor = flip < 0.5 ? TRAIN_INK : INFER_INK;
  text(ctx, 'DROPOUT LAYER', 108, dropPanelY + 44, {
    size: 28, weight: 800, family: 'display', color: headerColor, letterSpacing: 1.5,
  });
  // State badge
  const dropState = flip < 0.5 ? 'random mask ON' : 'mask OFF · all alive';
  const dropStateBg = flip < 0.5 ? soft(TRAIN, 0.85) : soft(INFER, 0.85);
  pill(ctx, dropState, 972, dropPanelY + 26, {
    bg: dropStateBg, fg: headerColor, size: 24, padX: 18, padY: 10, align: 'right',
  });
  // Neuron grid
  drawNeuronGrid(ctx, { cx: 540, cy: dropPanelY + 200, cellW: 190, cellH: 105, flip, alpha: 1, t });
  ctx.restore();

  // ── BatchNorm panel ────────────────────────────────────────────────
  const bnPanelY = 900;
  const bnPanelH = 350;
  const bnAlpha = segEase(beat.local, 0.25, 0.65, easeOut);

  ctx.save();
  ctx.globalAlpha *= bnAlpha;
  fillRound(ctx, 72, bnPanelY, 936, bnPanelH, 32, PALETTE.white, {
    stroke: withAlpha(flip < 0.5 ? TRAIN : INFER, 0.25), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 26, y: 12 },
  });
  text(ctx, 'BATCHNORM LAYER', 108, bnPanelY + 44, {
    size: 28, weight: 800, family: 'display', color: headerColor, letterSpacing: 1.5,
  });
  const bnState = flip < 0.5 ? 'live batch stats' : 'running stats locked';
  const bnStateBg = flip < 0.5 ? soft(TRAIN, 0.85) : soft(INFER, 0.85);
  pill(ctx, bnState, 972, bnPanelY + 26, {
    bg: bnStateBg, fg: headerColor, size: 24, padX: 18, padY: 10, align: 'right',
  });
  // BN meter
  drawBNMeter(ctx, { cx: 540, cy: bnPanelY + 200, w: 640, h: 100, flip, alpha: 1, t });
  ctx.restore();
}

// ── Beat: TEST ──────────────────────────────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);

  pill(ctx, 'THE TRAP · RULE OUT THE WRONG ONES', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  // Trap notes for wrong options
  const traps = {
    A: 'inference has no noise injection',
    C: 'dropout stops; gamma & beta stay',
    D: 'one image is not a batch',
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

    // Trap note below wrong cards
    if (!isCorrect && ruledOut > 0.05) {
      ctx.save();
      ctx.globalAlpha *= clamp(ruledOut);
      const noteY = y + card.h + 6;
      fillRound(ctx, 72, noteY, 936, 42, 21, withAlpha(PALETTE.redSoft, 0.92), {
        stroke: withAlpha(PALETTE.red, 0.2), strokeWidth: 2,
      });
      text(ctx, `✕  ${traps[opt.letter]}`, 540, noteY + 22, {
        size: 25, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 48;
    }
    y += card.h + 16;
  });

  // Hint chip at the bottom
  const hintP = pop(beat.local, 2.4, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: test predictions must be deterministic', 540, Math.min(y + 10, 1280), {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 27, padX: 24, padY: 14, align: 'center', alpha: hintP,
    });
  }
}

// ── Beat: WHY ───────────────────────────────────────────────────────────────

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optB = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.5, easeOut);

  // Correct option card
  const card = choiceCard(ctx, {
    x: 72, y: 232, w: 936, letter: optB.letter, text: optB.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });

  // Answer banner
  const banner = answerBanner(ctx, {
    x: 72, y: 232 + card.h + 16, w: 936, letter: optB.letter,
    text: 'Dropout switches off for deterministic output. BatchNorm uses stored running mean and variance, not batch stats.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 30,
  });

  // ── Inference-mode dashboard below ─────────────────────────────────
  const dashY = 232 + card.h + 16 + banner.h + 40;
  const dashAlpha = segEase(beat.local, 0.5, 1.1, easeOut);
  if (dashAlpha <= 0) return;

  ctx.save();
  ctx.globalAlpha *= dashAlpha;

  // Section label
  pill(ctx, 'INFERENCE MODE · LOCKED', 540, dashY, {
    bg: soft(INFER, 0.88), fg: INFER_INK, size: 25, padX: 24, padY: 13, align: 'center', letterSpacing: 1.5,
  });

  // Toggle locked at INFER (positioned below the pill with clearance for labels)
  drawToggle(ctx, { cx: 540, cy: dashY + 160, w: 400, h: 88, position: 1, alpha: 1, t, showLabels: true });

  // Two status cards side by side
  const cardY = dashY + 260;
  const cardH = 280;
  const cardW = 440;
  const gap = 24;
  const cardX0 = 540 - cardW - gap / 2;
  const cardX1 = 540 + gap / 2;

  // Dropout status card
  fillRound(ctx, cardX0, cardY, cardW, cardH, 28, PALETTE.white, {
    stroke: withAlpha(INFER, 0.25), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 22, y: 10 },
  });
  text(ctx, 'DROPOUT', cardX0 + cardW / 2, cardY + 40, {
    size: 26, weight: 800, family: 'display', color: INFER_INK, align: 'center', letterSpacing: 1.5,
  });
  // Mini neuron grid — all alive
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const nx = cardX0 + 70 + col * 100;
      const ny = cardY + 100 + row * 70;
      const pulse = 1 + 0.05 * Math.sin(t * 3 + row * 4 + col);
      circle(ctx, nx, ny, 22 * pulse, {
        fill: withAlpha(ACCENT, 0.85), stroke: PALETTE.white, width: 2.5,
      });
      circle(ctx, nx, ny, 8, { fill: withAlpha(PALETTE.white, 0.5) });
    }
  }
  pill(ctx, 'OFF · deterministic', cardX0 + cardW / 2, cardY + cardH - 56, {
    bg: soft(PALETTE.green, 0.88), fg: PALETTE.greenInk, size: 24, padX: 18, padY: 10, align: 'center',
  });

  // BatchNorm status card
  fillRound(ctx, cardX1, cardY, cardW, cardH, 28, PALETTE.white, {
    stroke: withAlpha(INFER, 0.25), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 22, y: 10 },
  });
  text(ctx, 'BATCHNORM', cardX1 + cardW / 2, cardY + 40, {
    size: 26, weight: 800, family: 'display', color: INFER_INK, align: 'center', letterSpacing: 1.5,
  });
  // Mini locked gauge
  const gaugeX = cardX1 + 60;
  const gaugeY = cardY + 100;
  const gaugeW = cardW - 120;
  const gaugeH = 50;
  fillRound(ctx, gaugeX, gaugeY, gaugeW, gaugeH, gaugeH / 2, withAlpha(INFER, 0.14), {
    stroke: withAlpha(INFER, 0.3), strokeWidth: 2,
  });
  drawLock(ctx, cardX1 + cardW / 2, gaugeY + gaugeH / 2, 36, INFER, 1);
  text(ctx, `μ=${RUN_MEAN}  σ²=${RUN_VAR}`, cardX1 + cardW / 2, gaugeY + gaugeH + 36, {
    size: 28, weight: 700, family: 'mono', color: INFER_INK, align: 'center', baseline: 'middle',
  });
  pill(ctx, 'running stats', cardX1 + cardW / 2, cardY + cardH - 56, {
    bg: soft(INFER, 0.88), fg: INFER_INK, size: 24, padX: 18, padY: 10, align: 'center',
  });

  // ── Deterministic output strip ─────────────────────────────────────
  const stripY = cardY + cardH + 36;
  const stripP = segEase(beat.local, 1.0, 1.6, easeOut);
  if (stripP > 0) {
    ctx.save();
    ctx.globalAlpha *= stripP;

    const stripW = 936;
    const stripX = 72;
    const stripH = 120;
    fillRound(ctx, stripX, stripY, stripW, stripH, 28, PALETTE.white, {
      stroke: withAlpha(PALETTE.green, 0.25), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.06)', blur: 22, y: 10 },
    });

    // Label
    text(ctx, 'DETERMINISTIC OUTPUT', stripX + 36, stripY + 36, {
      size: 24, weight: 800, family: 'display', color: PALETTE.greenInk, letterSpacing: 1.5, baseline: 'middle',
    });

    // Two identical input→output pairs
    const pairY = stripY + 82;
    for (let i = 0; i < 2; i++) {
      const px = stripX + 200 + i * 380;
      // Input dot
      circle(ctx, px, pairY, 14, { fill: withAlpha(ACCENT, 0.7) });
      text(ctx, 'x', px, pairY, { size: 20, weight: 700, family: 'mono', color: PALETTE.white, align: 'center', baseline: 'middle' });
      // Arrow
      arrow(ctx, px + 24, pairY, px + 100, pairY, { color: withAlpha(PALETTE.ink, 0.3), width: 3, head: 10 });
      // Network chip
      fillRound(ctx, px + 110, pairY - 20, 80, 40, 12, withAlpha(ACCENT, 0.15), {
        stroke: withAlpha(ACCENT, 0.3), strokeWidth: 2,
      });
      text(ctx, 'f(x)', px + 150, pairY, { size: 22, weight: 700, family: 'mono', color: ACCENT, align: 'center', baseline: 'middle' });
      // Arrow
      arrow(ctx, px + 200, pairY, px + 276, pairY, { color: withAlpha(PALETTE.ink, 0.3), width: 3, head: 10 });
      // Output bar (identical height for both)
      fillRound(ctx, px + 286, pairY - 22, 60, 44, 10, withAlpha(PALETTE.green, 0.7), {});
      text(ctx, 'y', px + 316, pairY, { size: 22, weight: 700, family: 'mono', color: PALETTE.white, align: 'center', baseline: 'middle' });
    }

    // Equals sign between the two pairs
    text(ctx, '=', stripX + stripW / 2, pairY, {
      size: 40, weight: 800, family: 'display', color: PALETTE.greenInk, align: 'center', baseline: 'middle',
    });

    ctx.restore();
  }

  ctx.restore();
}

// ── Beat: RECAP ─────────────────────────────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);

  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 25, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big two-line takeaway
  const y0 = 480;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'Dropout OFF', 0, 0, {
    size: 104, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -3,
  });
  text(ctx, 'BN running stats', 0, 130, {
    size: 104, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -3,
  });
  // Accent underline sweep
  fillRound(ctx, -340, 172, 680 * segEase(beat.local, 0.3, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // Train vs Infer comparison chips
  const chipY = 780;
  const chipData = [
    { label: 'TRAIN', sub: 'noise ON · batch stats live', col: TRAIN, ink: TRAIN_INK },
    { label: 'INFER', sub: 'dropout OFF · running stats', col: INFER, ink: INFER_INK },
  ];
  chipData.forEach((chip, i) => {
    const a = segEase(beat.local, 0.5 + i * 0.2, 1.0 + i * 0.2, easeOut);
    if (a <= 0) return;
    const cx = i === 0 ? 300 : 780;
    ctx.save();
    ctx.globalAlpha *= a;
    const cw = 400;
    const chH = 150;
    fillRound(ctx, cx - cw / 2, chipY + (1 - a) * 20, cw, chH, 28, PALETTE.white, {
      stroke: withAlpha(chip.col, 0.3), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.06)', blur: 22, y: 10 },
    });
    pill(ctx, chip.label, cx, chipY + 20 + (1 - a) * 20, {
      bg: soft(chip.col, 0.85), fg: chip.ink, size: 28, padX: 22, padY: 12, align: 'center', letterSpacing: 2,
    });
    text(ctx, chip.sub, cx, chipY + 100 + (1 - a) * 20, {
      size: 26, weight: 600, family: 'body', color: PALETTE.inkSoft, align: 'center', baseline: 'middle',
    });
    ctx.restore();
  });

  // Bottom mnemonic
  const mP = segEase(beat.local, 1.2, 1.7, easeOut);
  if (mP > 0) {
    text(ctx, 'same weights · different behavior · deterministic output', 540, 1040, {
      size: 30, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: mP,
    });
  }

  // Toggle icon at the bottom, locked at INFER
  const toggleP = segEase(beat.local, 1.0, 1.5, easeOut);
  if (toggleP > 0) {
    ctx.save();
    ctx.globalAlpha *= toggleP;
    drawToggle(ctx, { cx: 540, cy: 1180, w: 360, h: 80, position: 1, alpha: 1, t, showLabels: false });
    ctx.restore();
  }

  ctx.restore();
}

// ── Scene definition ────────────────────────────────────────────────────────

export default defineVideo({
  id: 32,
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
