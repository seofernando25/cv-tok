// Q14 · Backprop & Optimization — forward-mode vs reverse-mode autodiff.
// Push vs pull: forward mode cost scales with input count, reverse mode cost scales with output count.
// Visual arc: 2→6 graph (forward wins with 2 sweeps vs 6) → neural net many→1 (reverse wins with 1 sweep vs millions).

import {
  defineVideo, PALETTE, color, soft, shade, withAlpha, mix, clamp, lerp, seg, segEase, easeInOut, easeOut, easeOutBack, pop, rng,
  text, wrapText, pill, fillRound, circle, line, arrow, flow, polyline,
  choiceCard, answerBanner, questionCard, View3D, drawCheck, drawCross,
} from '../lib/kit.js';

const ACCENT = PALETTE.coral;
const PULL = PALETTE.ink;
const CORRECT = PALETTE.green;
const WRONG = PALETTE.red;

// ── Precomputed graph layout (deterministic, outside draw) ──────────────────

// Small graph: 2 inputs → f → 6 outputs
const GRAPH_INPUTS = [
  { pos: [-2.9, 0.75, 0.35], label: 'x1' },
  { pos: [-2.9, -0.75, 0.35], label: 'x2' },
];
const GRAPH_OUTPUTS = [
  { pos: [2.9, 1.8, 0.35], label: 'y1' },
  { pos: [2.9, 1.08, 0.35], label: 'y2' },
  { pos: [2.9, 0.36, 0.35], label: 'y3' },
  { pos: [2.9, -0.36, 0.35], label: 'y4' },
  { pos: [2.9, -1.08, 0.35], label: 'y5' },
  { pos: [2.9, -1.8, 0.35], label: 'y6' },
];
const F_POS = [0, 0, 0];
const F_SIZE = { w: 1.15, h: 1.9, d: 1.15 };

// Neural-net regime: many weight inputs (dense dot cluster) → 1 scalar loss
const NN_DOTS = [];
for (let r = 0; r < 6; r++) {
  for (let c = 0; c < 4; c++) {
    NN_DOTS.push([-3.3 + c * 0.32, 1.5 - r * 0.6, 0.15 + (c % 2) * 0.35]);
  }
}
const NN_LOSS_POS = [2.9, 0, 0.35];
const NN_F_POS = [0, 0, 0];
const NN_F_SIZE = { w: 1.0, h: 2.2, d: 1.0 };

// ── Shared 3D graph renderer ────────────────────────────────────────────────

/**
 * Draw the computational graph: input nodes → f block → output nodes.
 * opts: {
 *   inputs, outputs, fPos, fSize,
 *   activeInput (index or -1), activeOutput (index or -1),
 *   forwardProgress (0..1 for current sweep), sweepIndex, totalSweeps,
 *   mode: 'forward' | 'reverse' | 'idle',
 *   reverseProgress (0..1 for backward sweep from loss),
 *   nodeAlpha, edgeAlpha, t (for flow animation),
 *   showLabels, inputColor, outputColor,
 * }
 */
function drawGraph(ctx, v, opts) {
  const {
    inputs, outputs, fPos, fSize,
    activeInput = -1, activeOutput = -1,
    forwardProgress = 0, mode = 'idle', reverseProgress = 0,
    nodeAlpha = 1, edgeAlpha = 1, t = 0,
    showLabels = true, compact = false,
  } = opts;

  const fLeft = fPos[0] - fSize.w / 2;
  const fRight = fPos[0] + fSize.w / 2;
  const fTop = fPos[1] + fSize.h / 2;
  const fBot = fPos[1] - fSize.h / 2;

  // Floor grid
  v.grid(ctx, {
    plane: 'xz', at: -1.3,
    a: [-4.2, 4.2], b: [-1.8, 1.8], step: 0.7,
    color: PALETTE.ink, alpha: 0.06 * nodeAlpha, width: 2,
  });

  // ── Edges: inputs → f ──
  inputs.forEach((inp, i) => {
    const isActive = i === activeInput && mode === 'forward';
    const entryY = clamp(inp.pos[1], fBot + 0.2, fTop - 0.2);
    const a = inp.pos;
    const b = [fLeft, entryY, fPos[2]];
    const col = isActive ? ACCENT : PALETTE.ink;
    const w = isActive ? 6 : 2.5;
    const al = isActive ? 0.95 : 0.18 * edgeAlpha;
    v.line(ctx, a, b, { color: col, width: w, alpha: al * nodeAlpha, progress: isActive ? forwardProgress : 1 });
    if (isActive && forwardProgress > 0.1) {
      const pa = v.project(a), pb = v.project(b);
      if (pa.visible && pb.visible) {
        flow(ctx, [[pa.x, pa.y], [pb.x, pb.y]], { t, count: 3, color: ACCENT, size: 7, speed: 1.2, alpha: forwardProgress });
      }
    }
  });

  // ── Edges: f → outputs ──
  outputs.forEach((out, i) => {
    const isActive = mode === 'forward' && activeInput >= 0;
    const isRevActive = mode === 'reverse' && i === activeOutput;
    const exitY = clamp(out.pos[1], fBot + 0.2, fTop - 0.2);
    const a = [fRight, exitY, fPos[2]];
    const b = out.pos;
    let col = PALETTE.ink, w = 2.5, al = 0.18 * edgeAlpha, prog = 1;
    if (isActive) { col = ACCENT; w = 5; al = 0.85; prog = forwardProgress; }
    if (isRevActive) { col = CORRECT; w = 6; al = 0.95; prog = reverseProgress; }
    v.line(ctx, a, b, { color: col, width: w, alpha: al * nodeAlpha, progress: prog });
    if ((isActive || isRevActive) && prog > 0.1) {
      const pa = v.project(a), pb = v.project(b);
      if (pa.visible && pb.visible) {
        flow(ctx, [[pa.x, pa.y], [pb.x, pb.y]], {
          t, count: 3, color: isRevActive ? CORRECT : ACCENT, size: 7, speed: 1.2, alpha: prog,
        });
      }
    }
  });

  // ── Reverse-mode backward edges: outputs → f (when in reverse mode) ──
  if (mode === 'reverse') {
    outputs.forEach((out, i) => {
      const isActive = i === activeOutput;
      const exitY = clamp(out.pos[1], fBot + 0.2, fTop - 0.2);
      const a = out.pos;
      const b = [fRight, exitY, fPos[2]];
      v.line(ctx, a, b, {
        color: isActive ? CORRECT : PALETTE.ink,
        width: isActive ? 6 : 2,
        alpha: isActive ? 0.95 * nodeAlpha : 0.1 * edgeAlpha * nodeAlpha,
        progress: isActive ? reverseProgress : 1,
        dash: isActive ? null : [4, 8],
      });
    });
    // f → inputs (backward)
    inputs.forEach((inp, i) => {
      const entryY = clamp(inp.pos[1], fBot + 0.2, fTop - 0.2);
      const a = [fLeft, entryY, fPos[2]];
      const b = inp.pos;
      const allActive = activeOutput >= 0;
      v.line(ctx, a, b, {
        color: allActive ? CORRECT : PALETTE.ink,
        width: allActive ? 5 : 2,
        alpha: allActive ? 0.85 * nodeAlpha * reverseProgress : 0.1 * edgeAlpha * nodeAlpha,
        progress: allActive ? reverseProgress : 1,
        dash: allActive ? null : [4, 8],
      });
      if (allActive && reverseProgress > 0.1) {
        const pa = v.project(a), pb = v.project(b);
        if (pa.visible && pb.visible) {
          flow(ctx, [[pa.x, pa.y], [pb.x, pb.y]], { t, count: 3, color: CORRECT, size: 7, speed: 1.2, alpha: reverseProgress });
        }
      }
    });
  }

  // ── f block ──
  v.box(ctx, {
    x: fPos[0], y: fPos[1], z: fPos[2],
    w: fSize.w, h: fSize.h, d: fSize.d,
    fill: soft(PALETTE.ink, 0.88),
    stroke: withAlpha(PALETTE.ink, 0.3),
    strokeWidth: 2.5,
    alpha: nodeAlpha,
  });
  // f label on the front face
  const fLabelPos = v.project([fPos[0], fPos[1], fPos[2] + fSize.d / 2 + 0.05]);
  if (fLabelPos.visible) {
    text(ctx, 'f', fLabelPos.x, fLabelPos.y, {
      size: compact ? 36 : 44, weight: 800, family: 'display',
      color: PALETTE.ink, align: 'center', baseline: 'middle', alpha: nodeAlpha,
    });
  }

  // ── Input nodes ──
  inputs.forEach((inp, i) => {
    const isActive = i === activeInput && mode === 'forward';
    const isRevHit = mode === 'reverse' && activeOutput >= 0 && reverseProgress > 0.5;
    const p = v.project(inp.pos);
    if (!p.visible) return;
    const r = (isActive ? 22 : 16) * p.k;
    const pulse = isActive ? 1 + 0.15 * Math.sin(t * 8) : 1;
    if (isActive) {
      circle(ctx, p.x, p.y, r * 1.6 * pulse, { fill: withAlpha(ACCENT, 0.2), alpha: nodeAlpha });
    }
    circle(ctx, p.x, p.y, r * pulse, {
      fill: isActive ? ACCENT : isRevHit ? CORRECT : soft(ACCENT, 0.55),
      stroke: PALETTE.white, width: 3, alpha: nodeAlpha,
    });
    if (showLabels) {
      text(ctx, inp.label, p.x, p.y + r + 22, {
        size: 26, weight: 700, family: 'mono',
        color: isActive ? ACCENT : PALETTE.inkSoft, align: 'center', baseline: 'middle', alpha: nodeAlpha,
      });
    }
  });

  // ── Output nodes ──
  outputs.forEach((out, i) => {
    const isFwdHit = mode === 'forward' && activeInput >= 0 && forwardProgress > 0.6;
    const isRevActive = mode === 'reverse' && i === activeOutput;
    const p = v.project(out.pos);
    if (!p.visible) return;
    const r = (isRevActive ? 22 : 16) * p.k;
    const pulse = isRevActive ? 1 + 0.15 * Math.sin(t * 8) : 1;
    if (isRevActive) {
      circle(ctx, p.x, p.y, r * 1.6 * pulse, { fill: withAlpha(CORRECT, 0.2), alpha: nodeAlpha });
    }
    circle(ctx, p.x, p.y, r * pulse, {
      fill: isRevActive ? CORRECT : isFwdHit ? ACCENT : soft(PALETTE.ink, 0.75),
      stroke: PALETTE.white, width: 3, alpha: nodeAlpha,
    });
    if (showLabels) {
      text(ctx, out.label, p.x + r + 14, p.y, {
        size: 26, weight: 700, family: 'mono',
        color: isRevActive ? CORRECT : isFwdHit ? ACCENT : PALETTE.inkSoft,
        align: 'left', baseline: 'middle', alpha: nodeAlpha,
      });
    }
  });
}

// ── Hook: question card + push/pull teaser ──────────────────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 280, w: 936, text: env.entry.question, accent: ACCENT, size: 46, p: appear,
    kicker: 'THE QUESTION · Q14',
  });

  // Push vs pull teaser below the card
  const cy = card.y + card.h + 90;
  const reveal = segEase(beat.local, 0.6, 1.4, easeOut);
  ctx.save();
  ctx.globalAlpha *= reveal;

  const midY = cy + 120;
  const boxW = 420;
  const boxH = 200;
  const leftX = 540 - boxW - 20;
  const rightX = 540 + 20;

  // PUSH side (forward mode, coral)
  const pushP = segEase(beat.local, 0.7, 1.3, easeOut);
  ctx.save();
  ctx.globalAlpha *= pushP;
  fillRound(ctx, leftX, midY - boxH / 2, boxW, boxH, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.35), strokeWidth: 3,
    shadow: { color: withAlpha(ACCENT, 0.12), blur: 28, y: 12 },
  });
  text(ctx, 'PUSH', leftX + boxW / 2, midY - 30, {
    size: 56, weight: 800, family: 'display', color: ACCENT, align: 'center', baseline: 'middle', letterSpacing: 2,
  });
  // Right-pointing arrow
  arrow(ctx, leftX + 80, midY + 30, leftX + boxW - 60, midY + 30, { color: ACCENT, width: 8, head: 24, progress: pushP });
  text(ctx, 'forward mode', leftX + boxW / 2, midY + 75, {
    size: 28, weight: 600, family: 'body', color: PALETTE.inkSoft, align: 'center', baseline: 'middle',
  });
  ctx.restore();

  // PULL side (reverse mode, ink)
  const pullP = segEase(beat.local, 0.9, 1.5, easeOut);
  ctx.save();
  ctx.globalAlpha *= pullP;
  fillRound(ctx, rightX, midY - boxH / 2, boxW, boxH, 28, PALETTE.white, {
    stroke: withAlpha(PULL, 0.25), strokeWidth: 3,
    shadow: { color: 'rgba(21,22,28,0.08)', blur: 28, y: 12 },
  });
  text(ctx, 'PULL', rightX + boxW / 2, midY - 30, {
    size: 56, weight: 800, family: 'display', color: PULL, align: 'center', baseline: 'middle', letterSpacing: 2,
  });
  // Left-pointing arrow
  arrow(ctx, rightX + boxW - 60, midY + 30, rightX + 80, midY + 30, { color: PULL, width: 8, head: 24, progress: pullP });
  text(ctx, 'reverse mode', rightX + boxW / 2, midY + 75, {
    size: 28, weight: 600, family: 'body', color: PALETTE.inkSoft, align: 'center', baseline: 'middle',
  });
  ctx.restore();

  // Dimension tags below
  const tagP = segEase(beat.local, 1.3, 1.8, easeOut);
  ctx.save();
  ctx.globalAlpha *= tagP;
  pill(ctx, 'scales with inputs', leftX + boxW / 2, midY + boxH / 2 + 24, {
    bg: soft(ACCENT, 0.88), fg: ACCENT, size: 26, padX: 20, padY: 12, align: 'center',
  });
  pill(ctx, 'scales with outputs', rightX + boxW / 2, midY + boxH / 2 + 24, {
    bg: PULL, fg: PALETTE.paper, size: 26, padX: 20, padY: 12, align: 'center',
  });
  ctx.restore();

  // Dimension preview strip: 2→6 (forward wins) vs many→1 (reverse wins)
  const previewP = segEase(beat.local, 1.6, 2.2, easeOut);
  if (previewP > 0) {
    ctx.save();
    ctx.globalAlpha *= previewP;
    const py = midY + boxH / 2 + 100;
    const ph = 210;

    // Left: 2 inputs → 6 outputs (forward wins)
    const lx = 72;
    const lw = 440;
    fillRound(ctx, lx, py, lw, ph, 22, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2.5,
    });
    // 2 input dots (vertical pair)
    circle(ctx, lx + 46, py + 42, 12, { fill: ACCENT });
    circle(ctx, lx + 46, py + 82, 12, { fill: ACCENT });
    text(ctx, '2 in', lx + 46, py + 122, { size: 26, weight: 700, family: 'mono', color: ACCENT, align: 'center' });
    arrow(ctx, lx + 82, py + 62, lx + 152, py + 62, { color: ACCENT, width: 5, head: 16 });
    // f block mini
    fillRound(ctx, lx + 162, py + 34, 56, 56, 12, soft(PALETTE.ink, 0.85), {});
    text(ctx, 'f', lx + 190, py + 64, { size: 30, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', baseline: 'middle' });
    arrow(ctx, lx + 228, py + 62, lx + 298, py + 62, { color: ACCENT, width: 5, head: 16 });
    // 6 output dots (2 cols × 3 rows)
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 2; c++) {
        circle(ctx, lx + 322 + c * 30, py + 30 + r * 32, 10, { fill: ACCENT });
      }
    }
    text(ctx, '6 out', lx + 337, py + 122, { size: 26, weight: 700, family: 'mono', color: ACCENT, align: 'center' });
    text(ctx, 'forward: 2 sweeps wins', lx + lw / 2, py + 178, { size: 26, weight: 700, family: 'body', color: ACCENT, align: 'center' });

    // Right: many inputs → 1 output (reverse wins)
    const rx = 1008 - lw;
    fillRound(ctx, rx, py, lw, ph, 22, PALETTE.white, {
      stroke: withAlpha(PULL, 0.2), strokeWidth: 2.5,
    });
    // many input dots (4 cols × 3 rows)
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        circle(ctx, rx + 30 + c * 24, py + 30 + r * 32, 8, { fill: PULL });
      }
    }
    text(ctx, 'many in', rx + 66, py + 122, { size: 26, weight: 700, family: 'mono', color: PULL, align: 'center' });
    arrow(ctx, rx + 140, py + 62, rx + 205, py + 62, { color: PULL, width: 5, head: 16 });
    fillRound(ctx, rx + 215, py + 34, 56, 56, 12, soft(PALETTE.ink, 0.85), {});
    text(ctx, 'f', rx + 243, py + 64, { size: 30, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', baseline: 'middle' });
    arrow(ctx, rx + 281, py + 62, rx + 346, py + 62, { color: PULL, width: 5, head: 16 });
    circle(ctx, rx + 380, py + 62, 20, { fill: PULL });
    text(ctx, 'L', rx + 380, py + 64, { size: 26, weight: 800, family: 'display', color: PALETTE.white, align: 'center', baseline: 'middle' });
    text(ctx, '1 out', rx + 380, py + 122, { size: 26, weight: 700, family: 'mono', color: PULL, align: 'center' });
    text(ctx, 'reverse: 1 sweep wins', rx + lw / 2, py + 178, { size: 26, weight: 700, family: 'body', color: PULL, align: 'center' });

    ctx.restore();
  }

  ctx.restore();
}

// ── See: 2→6 graph, forward sweeps vs reverse sweeps ────────────────────────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;

  pill(ctx, 'PICTURE IT · COUNT THE SWEEPS', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, letterSpacing: 1.2,
    alpha: segEase(beat.local, 0, 0.5, easeOut),
  });

  const v = new View3D({
    cx: 540, cy: 820, scale: 125,
    yaw: -0.28 + Math.sin(t * 0.3) * 0.04,
    pitch: 0.38, dist: 12,
  });

  const graphIn = segEase(p, 0, 0.15, easeOut);

  // Determine animation phase
  // p 0.15-0.40: forward sweep on input 0
  // p 0.40-0.65: forward sweep on input 1
  // p 0.65-1.0: comparison — forward done (2 sweeps), reverse would need 6
  let activeInput = -1;
  let forwardProgress = 0;
  let mode = 'idle';
  let sweepLabel = '';
  let sweepSublabel = '';

  if (p >= 0.15 && p < 0.40) {
    activeInput = 0;
    forwardProgress = segEase(p, 0.15, 0.38, easeInOut);
    mode = 'forward';
    sweepLabel = 'forward sweep 1 of 2';
    sweepSublabel = 'perturb x1, all 6 outputs';
  } else if (p >= 0.40 && p < 0.65) {
    activeInput = 1;
    forwardProgress = segEase(p, 0.40, 0.63, easeInOut);
    mode = 'forward';
    sweepLabel = 'forward sweep 2 of 2';
    sweepSublabel = 'perturb x2, all 6 outputs';
  } else if (p >= 0.65) {
    mode = 'idle';
  }

  drawGraph(ctx, v, {
    inputs: GRAPH_INPUTS, outputs: GRAPH_OUTPUTS, fPos: F_POS, fSize: F_SIZE,
    activeInput, forwardProgress, mode,
    nodeAlpha: graphIn, edgeAlpha: graphIn, t,
    showLabels: true,
  });

  // Sweep counter (top-right of stage)
  if (sweepLabel) {
    const counterA = segEase(beat.local, 0.3, 0.6, easeOut);
    ctx.save();
    ctx.globalAlpha *= counterA;
    const cw = 360;
    const cx = 1008 - cw;
    fillRound(ctx, cx, 280, cw, 110, 24, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.3), strokeWidth: 3,
      shadow: { color: withAlpha(ACCENT, 0.1), blur: 20, y: 8 },
    });
    text(ctx, sweepLabel, cx + cw / 2, 315, {
      size: 30, weight: 800, family: 'display', color: ACCENT, align: 'center', baseline: 'middle',
    });
    text(ctx, sweepSublabel, cx + cw / 2, 355, {
      size: 26, weight: 600, family: 'body', color: PALETTE.inkSoft, align: 'center', baseline: 'middle',
    });
    ctx.restore();
  }

  // Comparison phase: forward done (2 sweeps) vs reverse (6 sweeps)
  if (p >= 0.65) {
    const cmpA = segEase(p, 0.65, 0.8, easeOut);
    ctx.save();
    ctx.globalAlpha *= cmpA;

    const cy = 1180;
    const boxW = 420;
    const boxH = 130;

    // Forward result: 2 sweeps (coral, winner)
    fillRound(ctx, 72, cy, boxW, boxH, 24, soft(ACCENT, 0.92), {
      stroke: withAlpha(ACCENT, 0.4), strokeWidth: 3,
    });
    text(ctx, 'forward: 2 sweeps', 72 + boxW / 2, cy + 45, {
      size: 34, weight: 800, family: 'display', color: ACCENT, align: 'center', baseline: 'middle',
    });
    text(ctx, 'one per input', 72 + boxW / 2, cy + 90, {
      size: 26, weight: 600, family: 'body', color: PALETTE.inkSoft, align: 'center', baseline: 'middle',
    });
    drawCheck(ctx, 72 + boxW - 40, cy + boxH / 2, 20, { color: ACCENT, width: 7, progress: cmpA });

    // Reverse result: 6 sweeps (red, loser)
    fillRound(ctx, 1008 - boxW, cy, boxW, boxH, 24, soft(WRONG, 0.94), {
      stroke: withAlpha(WRONG, 0.3), strokeWidth: 3,
    });
    text(ctx, 'reverse: 6 sweeps', 1008 - boxW / 2, cy + 45, {
      size: 34, weight: 800, family: 'display', color: WRONG, align: 'center', baseline: 'middle',
    });
    text(ctx, 'one per output', 1008 - boxW / 2, cy + 90, {
      size: 26, weight: 600, family: 'body', color: PALETTE.inkSoft, align: 'center', baseline: 'middle',
    });
    drawCross(ctx, 1008 - 40, cy + boxH / 2, 16, { color: WRONG, width: 7, progress: cmpA });

    // Verdict chip
    const verdictP = pop(beat.local, 1.8, 0.5);
    if (verdictP > 0) {
      pill(ctx, '2 less than 6: forward wins here', 540, cy + boxH + 24, {
        bg: PALETTE.ink, fg: PALETTE.paper, size: 30, padX: 28, padY: 14, align: 'center', alpha: verdictP,
        shadow: { color: 'rgba(21,22,28,0.2)', blur: 20, y: 8 },
      });
    }
    ctx.restore();
  }
}

// ── Test: options with traps ruled out ──────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'WHEN DOES FORWARD MODE WIN?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    B: 'smoothness is not the issue',
    C: 'that regime favors REVERSE mode',
    D: 'skips still feed many weights to 1 loss',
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
      fillRound(ctx, 72, noteY, 936, 48, 24, withAlpha(PALETTE.redSoft, 0.92), {
        stroke: withAlpha(WRONG, 0.2), strokeWidth: 2,
      });
      drawCross(ctx, 120, noteY + 24, 12, { color: WRONG, width: 5, progress: clamp(ruledOut) });
      text(ctx, traps[opt.letter], 540, noteY + 25, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 54;
    }
    y += card.h + 16;
  });

  // Hint chip
  const hintP = pop(beat.local, 2.2, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: count inputs vs outputs', 540, Math.min(y + 8, 1280), {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 27, padX: 24, padY: 14, align: 'center', alpha: hintP,
    });
  }
}

// ── Why: answer A + neural-net regime where reverse wins ────────────────────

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
    text: 'Forward mode computes one Jacobian column per input in a single forward sweep.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 30,
  });

  // Neural-net regime visual below
  const top = 232 + card.h + 16 + banner.h + 30;
  const nnAppear = segEase(beat.local, 0.5, 1.1, easeOut);

  ctx.save();
  ctx.globalAlpha *= nnAppear;

  pill(ctx, 'FLIP THE REGIME · NEURAL NET', 72, top, {
    bg: PULL, fg: PALETTE.paper, size: 26, padX: 20, padY: 12, letterSpacing: 1,
  });

  const v = new View3D({
    cx: 540, cy: top + 380, scale: 110,
    yaw: -0.25 + Math.sin(t * 0.3) * 0.04,
    pitch: 0.35, dist: 12,
  });

  // Reverse sweep animation: starts partway through the beat
  const revP = segEase(beat.local, 1.0, 2.0, easeInOut);
  const revActive = revP > 0 && revP < 1;

  // Draw many input dots
  NN_DOTS.forEach((dot, i) => {
    const p = v.project(dot);
    if (!p.visible) return;
    const isHit = revP > 0.7;
    const r = 8 * p.k;
    circle(ctx, p.x, p.y, r, {
      fill: isHit ? CORRECT : soft(PULL, 0.6),
      stroke: PALETTE.white, width: 2, alpha: nnAppear,
    });
  });

  // Edges from dots to f (backward, green when reverse sweep hits)
  NN_DOTS.forEach((dot) => {
    const entryY = clamp(dot[1], -NN_F_SIZE.h / 2 + 0.2, NN_F_SIZE.h / 2 - 0.2);
    const a = [NN_F_POS[0] - NN_F_SIZE.w / 2, entryY, NN_F_POS[2]];
    const b = dot;
    const isHit = revP > 0.5;
    v.line(ctx, a, b, {
      color: isHit ? CORRECT : PALETTE.ink,
      width: isHit ? 3 : 1.5,
      alpha: isHit ? 0.6 * revP * nnAppear : 0.08 * nnAppear,
      progress: isHit ? revP : 1,
    });
  });

  // f block
  v.box(ctx, {
    x: NN_F_POS[0], y: NN_F_POS[1], z: NN_F_POS[2],
    w: NN_F_SIZE.w, h: NN_F_SIZE.h, d: NN_F_SIZE.d,
    fill: soft(PALETTE.ink, 0.88),
    stroke: withAlpha(PALETTE.ink, 0.3), strokeWidth: 2.5,
    alpha: nnAppear,
  });
  const fLbl = v.project([NN_F_POS[0], NN_F_POS[1], NN_F_POS[2] + NN_F_SIZE.d / 2 + 0.05]);
  if (fLbl.visible) {
    text(ctx, 'f', fLbl.x, fLbl.y, {
      size: 40, weight: 800, family: 'display', color: PALETTE.ink,
      align: 'center', baseline: 'middle', alpha: nnAppear,
    });
  }

  // Edge from f to loss
  const lossEntryY = 0;
  v.line(ctx, [NN_F_POS[0] + NN_F_SIZE.w / 2, lossEntryY, NN_F_POS[2]], NN_LOSS_POS, {
    color: revP > 0 ? CORRECT : PALETTE.ink,
    width: revP > 0 ? 7 : 3,
    alpha: (revP > 0 ? 0.95 : 0.2) * nnAppear,
    progress: revP > 0 ? revP : 1,
  });
  if (revP > 0.1) {
    const pa = v.project([NN_F_POS[0] + NN_F_SIZE.w / 2, lossEntryY, NN_F_POS[2]]);
    const pb = v.project(NN_LOSS_POS);
    if (pa.visible && pb.visible) {
      flow(ctx, [[pb.x, pb.y], [pa.x, pa.y]], { t, count: 4, color: CORRECT, size: 8, speed: 1.0, alpha: revP * nnAppear });
    }
  }

  // Loss node (big, single)
  const lp = v.project(NN_LOSS_POS);
  if (lp.visible) {
    const pulse = revP > 0 && revP < 1 ? 1 + 0.12 * Math.sin(t * 8) : 1;
    const r = 30 * lp.k * pulse;
    if (revP > 0) {
      circle(ctx, lp.x, lp.y, r * 1.5, { fill: withAlpha(CORRECT, 0.18), alpha: nnAppear });
    }
    circle(ctx, lp.x, lp.y, r, {
      fill: revP > 0 ? CORRECT : soft(PULL, 0.7),
      stroke: PALETTE.white, width: 4, alpha: nnAppear,
    });
    text(ctx, 'L', lp.x, lp.y + 2, {
      size: 32, weight: 800, family: 'display', color: PALETTE.white,
      align: 'center', baseline: 'middle', alpha: nnAppear,
    });
    text(ctx, 'scalar loss', lp.x, lp.y + r + 26, {
      size: 26, weight: 700, family: 'body', color: revP > 0 ? CORRECT : PALETTE.inkSoft,
      align: 'center', baseline: 'middle', alpha: nnAppear,
    });
  }

  // Labels for input cluster
  const clusterLbl = v.project([-3.3, -1.8, 0.3]);
  if (clusterLbl.visible) {
    text(ctx, 'millions of weights', clusterLbl.x, clusterLbl.y + 20, {
      size: 26, weight: 700, family: 'body', color: PALETTE.inkSoft,
      align: 'center', baseline: 'middle', alpha: nnAppear,
    });
  }

  ctx.restore();

  // Sweep count comparison below the 3D scene
  const countY = top + 680;
  const countA = segEase(beat.local, 1.5, 2.0, easeOut);
  if (countA > 0) {
    ctx.save();
    ctx.globalAlpha *= countA;
    const boxW = 420;
    const boxH = 110;

    // Reverse: 1 sweep (green, winner here)
    fillRound(ctx, 72, countY, boxW, boxH, 22, PALETTE.greenSoft, {
      stroke: withAlpha(CORRECT, 0.4), strokeWidth: 3,
    });
    text(ctx, 'reverse: 1 sweep', 72 + boxW / 2, countY + 40, {
      size: 32, weight: 800, family: 'display', color: PALETTE.greenInk, align: 'center', baseline: 'middle',
    });
    text(ctx, 'all gradients at once', 72 + boxW / 2, countY + 80, {
      size: 26, weight: 600, family: 'body', color: PALETTE.inkSoft, align: 'center', baseline: 'middle',
    });
    drawCheck(ctx, 72 + boxW - 36, countY + boxH / 2, 18, { color: CORRECT, width: 7, progress: countA });

    // Forward: millions of sweeps (red, loser here)
    fillRound(ctx, 1008 - boxW, countY, boxW, boxH, 22, soft(WRONG, 0.94), {
      stroke: withAlpha(WRONG, 0.3), strokeWidth: 3,
    });
    text(ctx, 'forward: millions', 1008 - boxW / 2, countY + 40, {
      size: 32, weight: 800, family: 'display', color: WRONG, align: 'center', baseline: 'middle',
    });
    text(ctx, 'one per weight', 1008 - boxW / 2, countY + 80, {
      size: 26, weight: 600, family: 'body', color: PALETTE.inkSoft, align: 'center', baseline: 'middle',
    });
    drawCross(ctx, 1008 - 36, countY + boxH / 2, 15, { color: WRONG, width: 7, progress: countA });
    ctx.restore();
  }
}

// ── Recap: big rule + chips ─────────────────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big rule: two lines
  const y0 = 440;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);

  // Line 1: few in, many out → push
  text(ctx, 'few in, many out', 0, 0, {
    size: 72, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -2,
  });
  text(ctx, 'PUSH forward', 0, 90, {
    size: 72, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -2,
  });
  // Underline sweep
  fillRound(ctx, -260, 120, 520 * segEase(beat.local, 0.3, 0.9, easeOut), 10, 5, ACCENT, {});

  // Divider
  line(ctx, -300, 190, 300, 190, { color: PALETTE.hairline, width: 3 });

  // Line 2: many in, one out → pull
  text(ctx, 'many in, one out', 0, 280, {
    size: 72, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -2,
  });
  text(ctx, 'PULL back', 0, 370, {
    size: 72, weight: 800, family: 'display', color: PULL, align: 'center', letterSpacing: -2,
  });
  fillRound(ctx, -220, 400, 440 * segEase(beat.local, 0.5, 1.1, easeOut), 10, 5, PULL, {});

  ctx.restore();

  // Supporting chips
  const chips = [
    { label: 'forward scales with inputs', col: ACCENT },
    { label: 'reverse scales with outputs', col: PULL },
    { label: 'backprop = reverse mode', col: PALETTE.teal },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.8 + i * 0.18, 1.3 + i * 0.18, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 1000 + i * 76, {
      bg: chip.col === PULL ? PULL : soft(chip.col, 0.88),
      fg: chip.col === PULL ? PALETTE.paper : shade(chip.col, -0.15),
      size: 30, padX: 28, padY: 16, align: 'center', alpha: a,
    });
  });

  // Bottom mnemonic
  const mP = segEase(beat.local, 1.4, 1.9, easeOut);
  if (mP > 0) {
    text(ctx, 'count dimensions, not layers', 540, 1290, {
      size: 30, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: mP,
    });
  }

  ctx.restore();
}

// ── Scene definition ────────────────────────────────────────────────────────

export default defineVideo({
  id: 14,
  accent: 'coral',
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
