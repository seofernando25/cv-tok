// Q11 · Learning & Metrics — why λ is needed alongside Smooth L1 in L_cls + λ·L_box.
// Visual arc: two loss scales (CE ≈ 3.76 vs box ≈ 0.01) → λ dial boosts the tiny box stream →
// streams merge into the total loss. Accent: teal (box stream + λ). CE stream: coral.

import {
  defineVideo, PALETTE, soft, shade, withAlpha, clamp, lerp, segEase,
  easeInOut, easeOut, pop,
  text, pill, fillRound, circle, line, arrow, flow,
  choiceCard, answerBanner, questionCard,
} from '../lib/kit.js';

const ACCENT = PALETTE.teal;       // box stream, λ dial
const CE_COL = PALETTE.coral;      // classification cross-entropy stream
const ALT = PALETTE.amber;         // λ highlight
const INK = PALETTE.ink;

// ── Precomputed constants ────────────────────────────────────────────────────
const LAMBDA_MAX = 20;   // assignment value

// ── Local helpers ────────────────────────────────────────────────────────────

/** Strip LaTeX from the raw question so canvas fonts render clean text (no tofu ℒ). */
function cleanQuestion(q) {
  return String(q)
    .replace(/\\mathcal\{L\}/g, 'L')
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\\lambda/g, 'λ')
    .replace(/_\{([^}]*)\}/g, ' $1')
    .replace(/\\[a-zA-Z]+/g, '')
    .replace(/[$_{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Circular λ dial (volume-knob style). value 0..1 maps needle from -120° to +120°.
 */
function drawLambdaDial(ctx, cx, cy, r, value, alpha = 1, label = 'λ') {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);

  const startAngle = -Math.PI * 2 / 3; // -120°
  const endAngle = Math.PI * 2 / 3;    // +120°
  const needleAngle = lerp(startAngle, endAngle, clamp(value));

  // Outer ring track
  circle(ctx, cx, cy, r, { stroke: withAlpha(INK, 0.12), width: 10 });
  // Active arc from start to needle
  const steps = 40;
  for (let i = 0; i < steps; i++) {
    const a0 = lerp(startAngle, needleAngle, i / steps);
    const a1 = lerp(startAngle, needleAngle, (i + 1) / steps);
    if (a1 <= a0) continue;
    line(ctx,
      cx + Math.cos(a0) * r, cy + Math.sin(a0) * r,
      cx + Math.cos(a1) * r, cy + Math.sin(a1) * r,
      { color: ACCENT, width: 10, cap: 'round' });
  }
  // Tick marks
  for (let i = 0; i <= 4; i++) {
    const a = lerp(startAngle, endAngle, i / 4);
    line(ctx,
      cx + Math.cos(a) * (r - 22), cy + Math.sin(a) * (r - 22),
      cx + Math.cos(a) * (r - 10), cy + Math.sin(a) * (r - 10),
      { color: withAlpha(INK, 0.3), width: 3 });
  }
  // Needle
  const nx = cx + Math.cos(needleAngle) * (r - 18);
  const ny = cy + Math.sin(needleAngle) * (r - 18);
  line(ctx, cx, cy, nx, ny, { color: ACCENT, width: 6, cap: 'round' });
  circle(ctx, nx, ny, 8, { fill: ACCENT, stroke: PALETTE.white, width: 3 });
  // Center hub
  circle(ctx, cx, cy, 14, { fill: PALETTE.white, stroke: withAlpha(ACCENT, 0.4), width: 3 });
  circle(ctx, cx, cy, 6, { fill: ACCENT });
  // Label below
  text(ctx, label, cx, cy + r + 34, {
    size: 36, weight: 800, family: 'display', color: ACCENT, align: 'center', baseline: 'middle',
  });
  ctx.restore();
}

/**
 * Vertical loss bar with rounded top, value label above, name below baseline.
 */
function drawLossBar(ctx, { x, baselineY, w, h, fill, valueLabel, nameLabel, subLabel, alpha = 1, labelAlpha = 1 }) {
  if (alpha <= 0.01 || h <= 0) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  const topY = baselineY - h;
  fillRound(ctx, x, topY, w, h, Math.min(20, h / 2), fill, {
    shadow: { color: withAlpha(fill, 0.2), blur: 20, y: 8 },
  });
  if (h > 30) {
    fillRound(ctx, x + 8, topY + 6, w - 16, Math.min(20, h * 0.15), 10, withAlpha(PALETTE.white, 0.35), {});
  }
  ctx.restore();

  if (valueLabel && labelAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha *= clamp(labelAlpha);
    text(ctx, valueLabel, x + w / 2, topY - 18, {
      size: 44, weight: 800, family: 'mono', color: fill, align: 'center',
    });
    ctx.restore();
  }
  if (nameLabel && labelAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha *= clamp(labelAlpha);
    text(ctx, nameLabel, x + w / 2, baselineY + 40, {
      size: 30, weight: 700, family: 'body', color: PALETTE.inkSoft, align: 'center',
    });
    if (subLabel) {
      text(ctx, subLabel, x + w / 2, baselineY + 78, {
        size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
      });
    }
    ctx.restore();
  }
}

/**
 * Horizontal pipe with flowing particles. thickness in px.
 */
function drawPipe(ctx, { x1, y, x2, thickness, fill, t, alpha = 1, flowCount = 6 }) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  line(ctx, x1, y, x2, y, { color: fill, width: thickness, cap: 'round' });
  line(ctx, x1 + thickness / 2, y - thickness * 0.18, x2 - thickness / 2, y - thickness * 0.18, {
    color: withAlpha(PALETTE.white, 0.25), width: Math.max(2, thickness * 0.12), cap: 'round',
  });
  ctx.restore();
  if (flowCount > 0 && thickness > 8) {
    flow(ctx, [[x1 + 20, y], [x2 - 20, y]], {
      t, count: flowCount, color: PALETTE.white, size: Math.max(5, thickness * 0.18), speed: 0.5, alpha: alpha * 0.9,
    });
  }
}

// ── HOOK ─────────────────────────────────────────────────────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 260, w: 936, text: cleanQuestion(env.entry.question), accent: ACCENT, size: 40, p: appear,
    kicker: 'THE QUESTION · Q11',
  });

  const cy = card.y + card.h + 80;
  const reveal = segEase(beat.local, 0.6, 1.4, easeOut);
  if (reveal <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= reveal;

  const baseY = cy + 340;
  const barW = 200;

  // CE bar (tall, coral)
  const ceH = 300 * segEase(beat.local, 0.6, 1.2, easeOut);
  drawLossBar(ctx, {
    x: 200, baselineY: baseY, w: barW, h: ceH, fill: CE_COL,
    valueLabel: '≈ 3.76', nameLabel: 'cross-entropy', subLabel: '43 classes',
    labelAlpha: segEase(beat.local, 1.0, 1.5, easeOut),
  });

  // Box bar (tiny, teal) — minimum 20px so it reads as "present but tiny"
  const boxH = Math.max(20, 22 * segEase(beat.local, 0.8, 1.3, easeOut));
  drawLossBar(ctx, {
    x: 680, baselineY: baseY, w: barW, h: boxH, fill: ACCENT,
    valueLabel: '≈ 0.01', nameLabel: 'smooth L1', subLabel: 'box coords',
    labelAlpha: segEase(beat.local, 1.1, 1.6, easeOut),
  });

  // λ dial with question mark between them
  const dialP = pop(beat.local, 1.3, 0.5);
  if (dialP > 0) {
    ctx.save();
    ctx.globalAlpha *= dialP;
    drawLambdaDial(ctx, 540, baseY - 130, 56, 0.15 + 0.1 * Math.sin(t * 2), 1, '?');
    ctx.restore();
  }

  line(ctx, 140, baseY + 4, 940, baseY + 4, { color: PALETTE.hairline, width: 3 });

  text(ctx, 'one shouts  ·  one whispers', 540, baseY + 130, {
    size: 32, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
    alpha: segEase(beat.local, 1.5, 2.0, easeOut),
  });

  ctx.restore();
}

// ── SEE ──────────────────────────────────────────────────────────────────────
// Build the picture: two loss scales, wildly different. λ dial teases at the end.

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;

  pill(ctx, 'PICTURE IT · TWO LOSS SCALES', 72, 220, {
    bg: INK, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, letterSpacing: 1.2,
    alpha: segEase(beat.local, 0, 0.5, easeOut),
  });

  const baseY = 950;
  const barW = 280;

  const barsRise = segEase(p, 0.05, 0.30, easeOut);
  const labelsIn = segEase(p, 0.25, 0.45, easeOut);
  const gapShow = segEase(p, 0.40, 0.60, easeOut);
  const dialTease = segEase(p, 0.70, 0.90, easeOut);

  // CE bar: tall
  const ceH = 520 * barsRise;
  drawLossBar(ctx, {
    x: 160, baselineY: baseY, w: barW, h: ceH, fill: CE_COL,
    valueLabel: '≈ 3.76', nameLabel: 'cross-entropy', subLabel: '43 classes',
    labelAlpha: labelsIn,
  });

  // Box bar: tiny sliver
  const boxH = Math.max(16, 18 * barsRise);
  drawLossBar(ctx, {
    x: 640, baselineY: baseY, w: barW, h: boxH, fill: ACCENT,
    valueLabel: '≈ 0.01', nameLabel: 'smooth L1', subLabel: 'normalized coords',
    labelAlpha: labelsIn,
  });

  // Gap annotation between bars
  if (gapShow > 0.01) {
    ctx.save();
    ctx.globalAlpha *= gapShow;
    const gapX = 540;
    const gapTop = baseY - 520;
    const gapBot = baseY - 18;
    line(ctx, gapX, gapTop, gapX, gapBot, { color: withAlpha(PALETTE.red, 0.4), width: 3, dash: [8, 10] });
    arrow(ctx, gapX, gapTop + 30, gapX, gapTop, { color: PALETTE.red, width: 3, head: 14 });
    arrow(ctx, gapX, gapBot - 30, gapX, gapBot, { color: PALETTE.red, width: 3, head: 14 });
    pill(ctx, '~376× gap', gapX, (gapTop + gapBot) / 2 - 24, {
      bg: PALETTE.redSoft, fg: PALETTE.redInk, size: 28, padX: 20, padY: 12, align: 'center',
      stroke: withAlpha(PALETTE.red, 0.25),
    });
    ctx.restore();
  }

  // λ dial teaser at the bottom (needle at rest — the fix comes in the answer beat)
  if (dialTease > 0.01) {
    ctx.save();
    ctx.globalAlpha *= dialTease;
    drawLambdaDial(ctx, 540, baseY + 190, 56, 0.08, 1, '');
    text(ctx, 'λ  ·  turn to balance', 540, baseY + 310, {
      size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
    });
    ctx.restore();
  }

  line(ctx, 100, baseY + 4, 980, baseY + 4, { color: PALETTE.hairline, width: 3, alpha: barsRise });
}

// ── TEST ─────────────────────────────────────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'WHY NOT THE OTHERS?', 72, 220, {
    bg: INK, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    B: 'heads stay separate · λ only weights',
    C: 'Smooth L1 is already ≥ 0',
    D: 'sigmoid bounds [0,1], not λ',
  };

  let y = 330;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.1 + i * 0.14, 0.6 + i * 0.14, easeOut);
    const isCorrect = opt.correct;
    const ruledOut = !isCorrect ? segEase(beat.local, 1.0 + i * 0.22, 1.5 + i * 0.22, easeInOut) : 0;
    const state = isCorrect ? 'focus' : ruledOut > 0.5 ? 'wrong' : 'idle';

    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });

    if (!isCorrect) {
      // Reserve the note strip's space up front so cards never jump mid-beat.
      const noteY = y + card.h + 10;
      if (ruledOut > 0.01) {
        ctx.save();
        ctx.globalAlpha *= clamp(ruledOut);
        fillRound(ctx, 72, noteY, 936, 50, 25, withAlpha(PALETTE.redSoft, 0.92), {
          stroke: withAlpha(PALETTE.red, 0.2), strokeWidth: 2,
        });
        text(ctx, `✕  ${traps[opt.letter]}`, 540, noteY + 26, {
          size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
        });
        ctx.restore();
      }
      y += 60;
    }
    y += card.h + 26;
  });

  const hintP = pop(beat.local, 2.4, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: compare ln 43 ≈ 3.76 with box error ≈ 0.01', 540, Math.min(y + 14, 1230), {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 26, padX: 24, padY: 14, align: 'center', alpha: hintP,
    });
  }

  const sumP = segEase(beat.local, 2.8, 3.3, easeOut);
  if (sumP > 0) {
    pill(ctx, 'λ only scales the box loss · nothing else', 540, Math.min(y + 88, 1310), {
      bg: INK, fg: PALETTE.paper, size: 28, padX: 26, padY: 15, align: 'center', alpha: sumP,
      shadow: { color: 'rgba(21,22,28,0.18)', blur: 18, y: 8 },
    });
  }
}

// ── WHY ──────────────────────────────────────────────────────────────────────
// Answer reveal + the mechanism: λ turns up, the box stream widens, both merge into L total.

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
    text: 'Tiny box residuals sit next to large log-loss values, so λ balances their gradient magnitudes.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 28,
  });

  const top = 232 + card.h + 16 + banner.h + 70;
  const mixIn = segEase(beat.local, 0.5, 1.0, easeOut);
  const lambdaTurn = segEase(beat.local, 0.9, 1.6, easeInOut);

  if (mixIn <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= mixIn;

  const streamX1 = 120;
  const streamX2 = 420;
  const mergeX = 540;
  const mergeR = 44;
  const outX2 = 860;

  const ceY = top + 80;
  const boxY = top + 320;
  const mergeY = (ceY + boxY) / 2;
  const boxThickness = lerp(14, 50, lambdaTurn);

  // ── CE stream (top, thick coral) ──
  drawPipe(ctx, { x1: streamX1, y: ceY, x2: streamX2, thickness: 50, fill: CE_COL, t, flowCount: 6 });
  text(ctx, 'L cls', streamX1, ceY - 58, {
    size: 34, weight: 800, family: 'mono', color: CE_COL, align: 'left', baseline: 'middle',
  });
  text(ctx, 'cross-entropy · strong', streamX1, ceY + 56, {
    size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'left', baseline: 'middle',
  });

  // ── Box stream (bottom, thin → thick with λ) ──
  drawPipe(ctx, { x1: streamX1, y: boxY, x2: streamX2, thickness: boxThickness, fill: ACCENT, t, flowCount: Math.round(lerp(2, 6, lambdaTurn)) });
  text(ctx, 'λ · L box', streamX1, boxY + 62, {
    size: 34, weight: 800, family: 'mono', color: ACCENT, align: 'left', baseline: 'middle',
  });
  text(ctx, lambdaTurn > 0.3 ? 'smooth L1 · audible now' : 'smooth L1 · drowned out', streamX1, boxY - 56, {
    size: 26, weight: 600, family: 'body', color: lambdaTurn > 0.3 ? ACCENT : PALETTE.red, align: 'left', baseline: 'middle',
  });

  // ── Merge connectors (straight diagonal lines) ──
  line(ctx, streamX2, ceY, mergeX - mergeR + 4, mergeY - 14, { color: CE_COL, width: 50, cap: 'round' });
  line(ctx, streamX2, boxY, mergeX - mergeR + 4, mergeY + 14, { color: ACCENT, width: boxThickness, cap: 'round' });

  // ── Merge node ──
  circle(ctx, mergeX, mergeY, mergeR, { fill: PALETTE.white, stroke: withAlpha(INK, 0.2), width: 4, alpha: 1 });
  text(ctx, '+', mergeX, mergeY + 2, {
    size: 54, weight: 800, family: 'display', color: INK, align: 'center', baseline: 'middle',
  });

  // ── Output pipe ──
  drawPipe(ctx, {
    x1: mergeX + mergeR, y: mergeY, x2: outX2, thickness: 58,
    fill: shade(ACCENT, -0.25), t, flowCount: 7,
  });
  // Label ABOVE the output pipe (no overlap)
  text(ctx, 'L total', (mergeX + mergeR + outX2) / 2, mergeY - 54, {
    size: 32, weight: 800, family: 'mono', color: INK, align: 'center', baseline: 'middle',
  });

  // ── λ dial below the box stream ──
  const dialX = 270;
  const dialY = boxY + 150;
  drawLambdaDial(ctx, dialX, dialY, 52, lambdaTurn, segEase(beat.local, 0.7, 1.0, easeOut), '');
  if (lambdaTurn > 0.05) {
    text(ctx, `λ = ${Math.round(lerp(1, LAMBDA_MAX, lambdaTurn))}`, dialX + 90, dialY, {
      size: 34, weight: 800, family: 'mono', color: ACCENT, align: 'left', baseline: 'middle',
      alpha: segEase(beat.local, 0.7, 1.0, easeOut),
    });
  }

  ctx.restore();
}

// ── RECAP ────────────────────────────────────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: INK, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big formula
  const y0 = 480;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'L', -270, 0, { size: 120, weight: 800, family: 'mono', color: CE_COL, align: 'center' });
  text(ctx, 'cls', -195, 38, { size: 48, weight: 700, family: 'mono', color: CE_COL, align: 'center' });
  text(ctx, '+', -110, 0, { size: 100, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center' });
  text(ctx, 'λ', 0, 0, { size: 130, weight: 800, family: 'display', color: ACCENT, align: 'center' });
  text(ctx, '×', 90, 0, { size: 100, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center' });
  text(ctx, 'L', 200, 0, { size: 120, weight: 800, family: 'mono', color: ACCENT, align: 'center' });
  text(ctx, 'box', 285, 38, { size: 48, weight: 700, family: 'mono', color: ACCENT, align: 'center' });
  fillRound(ctx, -340, 90, 680 * segEase(beat.local, 0.25, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // Supporting chips
  const chips = [
    { label: 'CE ≈ 3.76', col: CE_COL },
    { label: 'box ≈ 0.01', col: ACCENT },
    { label: 'λ = 20', col: ALT },
    { label: 'match gradient scales', col: INK },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.5 + i * 0.15, 1.0 + i * 0.15, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 720 + i * 80, {
      bg: chip.col === INK ? PALETTE.white : soft(chip.col, 0.88),
      fg: chip.col === INK ? PALETTE.inkSoft : shade(chip.col, -0.15),
      size: 32, padX: 30, padY: 16, align: 'center', alpha: a,
      stroke: chip.col === INK ? withAlpha(INK, 0.15) : null,
    });
  });

  const mP = segEase(beat.local, 1.2, 1.7, easeOut);
  if (mP > 0) {
    text(ctx, 'same scale  ·  same voice  ·  both losses heard', 540, 1120, {
      size: 30, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: mP,
    });
  }

  ctx.restore();
}

// ── Scene definition ──────────────────────────────────────────────────────────

export default defineVideo({
  id: 11,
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
