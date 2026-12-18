// Q13 · Backprop & Optimization — stacked linear activations collapse into one linear map.
// Visual arc: a grid passes through three affine "gates" (W1,b1 → W2,b2 → W3,b3), each shearing it.
// In the answer beat the three gates telescope into a single W_eff gate, proving depth bought nothing.

import {
  defineVideo, PALETTE, soft, shade, withAlpha, clamp, lerp, segEase,
  easeInOut, easeOut, easeOutBack, pop,
  text, pill, fillRound, circle, line, flow,
  choiceCard, answerBanner, questionCard, View3D, drawCross,
} from '../lib/kit.js';

const ACCENT = PALETTE.coral;
const ALT = PALETTE.teal;
const INK = PALETTE.ink;

// ── Precomputed math (deterministic, outside draw) ─────────────────────────

// Three affine layers: z = W x + b, each W is 2×2, each b is 2D.
const W1 = [[1.18, 0.38], [0.12, 0.82]];
const W2 = [[0.72, -0.48], [0.58, 1.08]];
const W3 = [[1.08, 0.22], [-0.38, 0.78]];
const b1 = [0.28, -0.18];
const b2 = [-0.12, 0.38];
const b3 = [0.18, 0.12];

function matMul2(A, B) {
  return [
    [A[0][0] * B[0][0] + A[0][1] * B[1][0], A[0][0] * B[0][1] + A[0][1] * B[1][1]],
    [A[1][0] * B[0][0] + A[1][1] * B[1][0], A[1][0] * B[0][1] + A[1][1] * B[1][1]],
  ];
}
function matVec2(A, v) {
  return [A[0][0] * v[0] + A[0][1] * v[1], A[1][0] * v[0] + A[1][1] * v[1]];
}
function add2(a, b) {
  return [a[0] + b[0], a[1] + b[1]];
}

// W_eff = W3 W2 W1,  b_eff = W3 W2 b1 + W3 b2 + b3
const W_eff = matMul2(W3, matMul2(W2, W1));
const b_eff = add2(add2(matVec2(W3, matVec2(W2, b1)), matVec2(W3, b2)), b3);

// Grid of points; each stores its 2D position at every pipeline stage (0=input … 3=output).
const GRID_N = 6;
const GRID_EXT = 1.25;
const gridPoints = [];
for (let i = 0; i < GRID_N; i++) {
  for (let j = 0; j < GRID_N; j++) {
    const x0 = -GRID_EXT + (2 * GRID_EXT * i) / (GRID_N - 1);
    const y0 = -GRID_EXT + (2 * GRID_EXT * j) / (GRID_N - 1);
    const s1 = add2(matVec2(W1, [x0, y0]), b1);
    const s2 = add2(matVec2(W2, s1), b2);
    const s3 = add2(matVec2(W3, s2), b3);
    gridPoints.push({ stages: [[x0, y0], s1, s2, s3], row: j, col: i });
  }
}

// Gate z-positions along the pipeline, and grid travel range.
const GATE_Z = [2.4, -0.2, -2.8];
const GRID_Z_IN = 4.2;
const GRID_Z_OUT = -4.8;
const GATE_HALF = 1.55; // half-size of each gate frame in world units

// Keyframes for the "see" beat: grid z-position + transformation stage vs beat progress.
const SEE_KEYS = [
  { p: 0.00, z: GRID_Z_IN, stage: 0, blend: 0 },
  { p: 0.16, z: GATE_Z[0], stage: 0, blend: 0 },
  { p: 0.28, z: GATE_Z[0], stage: 0, blend: 1 },
  { p: 0.42, z: GATE_Z[1], stage: 1, blend: 0 },
  { p: 0.54, z: GATE_Z[1], stage: 1, blend: 1 },
  { p: 0.68, z: GATE_Z[2], stage: 2, blend: 0 },
  { p: 0.80, z: GATE_Z[2], stage: 2, blend: 1 },
  { p: 1.00, z: GRID_Z_OUT, stage: 3, blend: 0 },
];

// Sample the keyframe track at progress p → { z, stageA, stageB, blend }.
function sampleTrack(p) {
  const pp = clamp(p);
  for (let i = 0; i < SEE_KEYS.length - 1; i++) {
    const a = SEE_KEYS[i];
    const b = SEE_KEYS[i + 1];
    if (pp >= a.p && pp <= b.p) {
      const local = (pp - a.p) / (b.p - a.p || 1);
      const eased = easeInOut(local);
      return {
        z: lerp(a.z, b.z, eased),
        stageA: a.stage,
        stageB: b.stage,
        blend: lerp(a.blend, b.blend, eased),
      };
    }
  }
  const last = SEE_KEYS[SEE_KEYS.length - 1];
  return { z: last.z, stageA: last.stage, stageB: last.stage, blend: 0 };
}

// Resolve a grid point's current 2D position given the track sample.
function pointAt(point, track) {
  const A = point.stages[track.stageA];
  const B = point.stages[Math.min(track.stageB, 3)];
  return [lerp(A[0], B[0], track.blend), lerp(A[1], B[1], track.blend)];
}

// ── 3D drawing helpers ─────────────────────────────────────────────────────

// Draw the grid (lines + dots) at a given z-plane using current 2D positions.
function drawGrid(ctx, v, positions, z, { color: col = INK, alpha = 1, width = 2.5, dotR = 5, dotColor = null } = {}) {
  const proj = positions.map(([x, y]) => v.project([x, y, z]));
  // Horizontal lines (along rows)
  for (let j = 0; j < GRID_N; j++) {
    for (let i = 0; i < GRID_N - 1; i++) {
      const a = proj[j * GRID_N + i];
      const b = proj[j * GRID_N + i + 1];
      if (a.visible && b.visible) {
        line(ctx, a.x, a.y, b.x, b.y, { color: col, width, alpha: alpha * 0.55 });
      }
    }
  }
  // Vertical lines (along columns)
  for (let i = 0; i < GRID_N; i++) {
    for (let j = 0; j < GRID_N - 1; j++) {
      const a = proj[j * GRID_N + i];
      const b = proj[(j + 1) * GRID_N + i];
      if (a.visible && b.visible) {
        line(ctx, a.x, a.y, b.x, b.y, { color: col, width, alpha: alpha * 0.55 });
      }
    }
  }
  // Dots at intersections
  for (const p of proj) {
    if (p.visible) {
      circle(ctx, p.x, p.y, dotR * p.k, { fill: dotColor || col, alpha: alpha * 0.9 });
    }
  }
}

// Draw a rectangular gate frame at z, with optional label and glow.
function drawGate(ctx, v, z, { label = '', sublabel = '', alpha = 1, glow = 0, col = ACCENT, half = GATE_HALF, labelDx = 0, labelDy = 0 } = {}) {
  const corners = [
    [-half, -half, z], [half, -half, z], [half, half, z], [-half, half, z],
  ];
  const proj = corners.map((c) => v.project(c));
  if (proj.some((p) => !p.visible)) return;

  ctx.save();
  ctx.globalAlpha *= clamp(alpha);

  // Translucent panel fill — gives the gate visual weight as a "transform frame"
  ctx.beginPath();
  ctx.moveTo(proj[0].x, proj[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(proj[i].x, proj[i].y);
  ctx.closePath();
  ctx.fillStyle = withAlpha(col, 0.05 + 0.10 * glow);
  ctx.fill();

  // Frame edges — thick enough to read on a phone
  const edgeW = 7 + glow * 4;
  for (let i = 0; i < 4; i++) {
    const a = proj[i];
    const b = proj[(i + 1) % 4];
    line(ctx, a.x, a.y, b.x, b.y, { color: col, width: edgeW, alpha: 0.9 });
  }

  // Corner accents
  for (const p of proj) {
    circle(ctx, p.x, p.y, 9, { fill: col, alpha: 0.95 });
    circle(ctx, p.x, p.y, 14, { stroke: withAlpha(col, 0.35), width: 2.5 });
  }

  ctx.restore();

  // Label above the gate, offset to avoid collisions
  if (label) {
    const topMid = v.project([0, half + 0.15, z]);
    if (topMid.visible) {
      pill(ctx, label, topMid.x + labelDx, topMid.y - 48 + labelDy, {
        bg: withAlpha(PALETTE.paper, 0.95), fg: col, size: 28, padX: 20, padY: 11,
        align: 'center', alpha, stroke: withAlpha(col, 0.35), strokeWidth: 2.5,
      });
    }
  }
  if (sublabel) {
    const botMid = v.project([0, -half - 0.15, z]);
    if (botMid.visible) {
      text(ctx, sublabel, botMid.x, botMid.y + 36, {
        size: 26, weight: 600, family: 'mono', color: PALETTE.muted, align: 'center', alpha,
      });
    }
  }
}

// ── Hook ───────────────────────────────────────────────────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 280, w: 936, text: env.entry.question, accent: ACCENT, size: 48, p: appear,
    kicker: 'THE QUESTION · Q13',
  });

  // Teaser: three bold gates in a row with a grid, and a big "?" at the output.
  const cy = card.y + card.h + 60;
  const reveal = segEase(beat.local, 0.5, 1.3, easeOut);
  if (reveal <= 0) return;

  ctx.save();
  ctx.globalAlpha *= reveal;

  const v = new View3D({
    cx: 540, cy: cy + 280, scale: 130,
    yaw: -0.55 + Math.sin(t * 0.3) * 0.05, pitch: 0.35, dist: 12,
  });

  // Three mini gates, spread wide
  const miniZ = [2.2, 0, -2.2];
  const miniLabels = ['W1', 'W2', 'W3'];
  for (let i = 0; i < 3; i++) {
    const gp = segEase(beat.local, 0.5 + i * 0.15, 1.0 + i * 0.15, easeOutBack);
    drawGate(ctx, v, miniZ[i], {
      label: miniLabels[i], alpha: gp, half: 1.3, col: ACCENT,
      glow: 0.4 + 0.3 * Math.sin(t * 2 + i * 1.5),
      labelDx: (i - 1) * 30,
    });
  }

  // A grid passing through, growing more sheared at each stage
  const gridP = segEase(beat.local, 0.8, 2.2, easeInOut);
  const gz = lerp(3.4, -3.4, gridP);
  // Determine which stage we're at based on z
  let stage = 0;
  if (gz < miniZ[0]) stage = 1;
  if (gz < miniZ[1]) stage = 2;
  if (gz < miniZ[2]) stage = 3;
  const positions = gridPoints.map((pt) => pt.stages[Math.min(stage, 3)]);
  drawGrid(ctx, v, positions, gz, { color: ACCENT, alpha: 0.85, width: 3, dotR: 5, dotColor: ACCENT });

  // Big "?" at the output end
  const qP = pop(beat.local, 1.4, 0.6);
  if (qP > 0) {
    const qPos = v.project([0, 0, -3.8]);
    if (qPos.visible) {
      ctx.save();
      ctx.globalAlpha *= qP;
      // Glow circle behind ?
      circle(ctx, qPos.x, qPos.y, 70, { fill: withAlpha(ACCENT, 0.12) });
      circle(ctx, qPos.x, qPos.y, 70, { stroke: ACCENT, width: 4, alpha: 0.5 });
      text(ctx, '?', qPos.x, qPos.y + 8, {
        size: 130, weight: 800, family: 'display', color: ACCENT, align: 'center', baseline: 'middle',
      });
      ctx.restore();
    }
  }

  ctx.restore();

  // Caption below
  const capP = segEase(beat.local, 1.2, 1.8, easeOut);
  if (capP > 0) {
    text(ctx, 'three linear layers compose to… what?', 540, cy + 560, {
      size: 34, weight: 700, family: 'display', color: PALETTE.inkSoft, align: 'center', alpha: capP,
    });
  }
}

// ── See: grid passes through three gates ───────────────────────────────────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;
  const intro = segEase(beat.local, 0, 0.5, easeOut);

  pill(ctx, 'PICTURE IT · THREE LINEAR LAYERS', 72, 220, {
    bg: INK, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, letterSpacing: 1.2, alpha: intro,
  });

  const v = new View3D({
    cx: 540, cy: 760, scale: 115,
    yaw: -0.62 + Math.sin(t * 0.25) * 0.04, pitch: 0.38, dist: 13,
  });

  // Floor grid for depth reference
  v.grid(ctx, { plane: 'xz', at: -2.2, a: [-3.5, 3.5], b: [-6, 4], step: 1.2, color: INK, alpha: 0.05, width: 2 });

  const track = sampleTrack(p);

  // Draw the three gates with short labels to avoid overlap
  const gateLabels = ['W1', 'W2', 'W3'];
  const labelOffsets = [
    { dx: -80, dy: 0 },
    { dx: 0, dy: -30 },
    { dx: 80, dy: 0 },
  ];
  for (let i = 0; i < 3; i++) {
    const gp = segEase(beat.local, 0.1 + i * 0.12, 0.5 + i * 0.12, easeOut);
    // Glow when the grid is near this gate
    const dist = Math.abs(track.z - GATE_Z[i]);
    const glow = clamp(1 - dist / 1.5);
    drawGate(ctx, v, GATE_Z[i], {
      label: gateLabels[i], alpha: gp, col: ACCENT, glow,
      labelDx: labelOffsets[i].dx, labelDy: labelOffsets[i].dy,
    });
  }

  // Draw ghost grids at each stage (faint, static) so the viewer sees cumulative effect
  const ghostAlpha = segEase(beat.local, 0.3, 0.8, easeOut) * 0.22;
  if (ghostAlpha > 0.01) {
    for (let s = 0; s < 4; s++) {
      const gz = s === 0 ? GRID_Z_IN : s === 3 ? GRID_Z_OUT : GATE_Z[s - 1];
      const positions = gridPoints.map((pt) => pt.stages[s]);
      drawGrid(ctx, v, positions, gz, { color: PALETTE.muted, alpha: ghostAlpha, width: 1.5, dotR: 3 });
    }
  }

  // Draw the active moving grid
  const positions = gridPoints.map((pt) => pointAt(pt, track));
  const gridAlpha = segEase(beat.local, 0.05, 0.3, easeOut);
  drawGrid(ctx, v, positions, track.z, {
    color: ACCENT, alpha: gridAlpha, width: 3, dotR: 6, dotColor: ACCENT,
  });

  // Flow particles along the pipeline axis
  const flowA = v.project([0, -GATE_HALF - 0.3, GRID_Z_IN]);
  const flowB = v.project([0, -GATE_HALF - 0.3, GRID_Z_OUT]);
  if (flowA.visible && flowB.visible && gridAlpha > 0.5) {
    flow(ctx, [[flowA.x, flowA.y], [flowB.x, flowB.y]], {
      t, count: 6, color: ACCENT, size: 6, speed: 0.4, alpha: 0.5 * gridAlpha,
    });
  }

  // Stage label at a fixed position (top-right of 3D area) to avoid collisions
  const stageNames = ['input x', 'after W1', 'after W2', 'output y'];
  const currentStage = track.blend > 0.5 ? Math.min(track.stageB, 3) : track.stageA;
  if (gridAlpha > 0.3) {
    pill(ctx, stageNames[currentStage], 1008, 280, {
      bg: withAlpha(ACCENT, 0.9), fg: PALETTE.white, size: 26, padX: 18, padY: 10,
      align: 'right', alpha: gridAlpha,
    });
  }

  // Bottom formula strip
  const formulaP = segEase(beat.local, 0.5, 1.0, easeOut);
  if (formulaP > 0) {
    ctx.save();
    ctx.globalAlpha *= formulaP;
    const fy = 1180;
    fillRound(ctx, 112, fy, 856, 100, 24, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.2), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.06)', blur: 20, y: 8 },
    });
    text(ctx, 'z1 = W1x + b1   →   z2 = W2z1 + b2   →   y = W3z2 + b3', 540, fy + 50, {
      size: 28, weight: 700, family: 'mono', color: INK, align: 'center', baseline: 'middle',
    });
    ctx.restore();
  }
}

// ── Test: rule out the traps ───────────────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'WHICH ONE IS TRUE?', 72, 220, {
    bg: INK, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    A: 'biases sum into b_eff, not zero',
    C: 'squared loss stays convex · converges',
    D: 'gradients scale by singular values',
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
      fillRound(ctx, 72, noteY, 936, 46, 23, withAlpha(PALETTE.redSoft, 0.92), {
        stroke: withAlpha(PALETTE.red, 0.2), strokeWidth: 2,
      });
      drawCross(ctx, 120, noteY + 23, 12, { color: PALETTE.red, width: 5 });
      text(ctx, traps[opt.letter], 540, noteY + 24, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 52;
    }
    y += card.h + 16;
  });

  // Hint chip
  const hintP = pop(beat.local, 2.5, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: substitute z1 into z2 and factor', 540, Math.min(y + 10, 1290), {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 27, padX: 24, padY: 14, align: 'center', alpha: hintP,
    });
  }
}

// ── Why: telescoping gates + answer banner ─────────────────────────────────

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
    text: 'Composing affine maps yields W_eff x + b_eff — one linear mapping, no added capacity.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 27,
  });

  // 3D telescoping scene below
  const sceneTop = 232 + card.h + 16 + banner.h + 20;
  const teleP = segEase(beat.local, 0.6, 1.8, easeInOut);
  const mergeP = segEase(beat.local, 1.4, 2.2, easeInOut);

  const v = new View3D({
    cx: 540, cy: sceneTop + 330, scale: 108,
    yaw: -0.58 + Math.sin(t * 0.25) * 0.04, pitch: 0.36, dist: 13,
  });

  ctx.save();
  ctx.globalAlpha *= segEase(beat.local, 0.4, 0.9, easeOut);

  // Gates slide toward the middle gate's position as teleP goes 0→1
  const targetZ = GATE_Z[1]; // middle gate stays put
  const gateZs = GATE_Z.map((z, i) => lerp(z, targetZ, teleP));

  // Draw the three coral gates converging; outer two fade as they merge
  const gateLabels = ['W1', 'W2', 'W3'];
  for (let i = 0; i < 3; i++) {
    const isMiddle = i === 1;
    const fadeOut = isMiddle ? 0 : mergeP;
    if (fadeOut > 0.85) continue;
    drawGate(ctx, v, gateZs[i], {
      label: mergeP > 0.4 ? '' : gateLabels[i],
      alpha: (1 - fadeOut) * (isMiddle ? 1 : 1 - mergeP * 0.5),
      col: ACCENT,
      glow: 0.6,
      half: GATE_HALF * (1 - mergeP * 0.15),
      labelDx: (i - 1) * 40,
    });
  }

  // The merged W_eff gate appears in green as the coral gates fade
  if (mergeP > 0.25) {
    const effA = segEase(mergeP, 0.25, 0.75, easeOut);
    drawGate(ctx, v, targetZ, {
      label: 'W_eff · b_eff', alpha: effA, col: PALETTE.green, glow: 1.0,
      half: GATE_HALF * 1.08,
    });
  }

  // Output grid (after all three layers = after W_eff), shown in green
  const outP = segEase(beat.local, 1.0, 1.6, easeOut);
  if (outP > 0) {
    const outZ = lerp(GRID_Z_OUT, targetZ - 2.4, teleP);
    const positions = gridPoints.map((pt) => pt.stages[3]);
    drawGrid(ctx, v, positions, outZ, {
      color: PALETTE.green, alpha: outP, width: 3.5, dotR: 7, dotColor: PALETTE.green,
    });
    // Label
    const lblPos = v.project([0, -GATE_HALF - 0.5, outZ]);
    if (lblPos.visible) {
      pill(ctx, 'same result', lblPos.x, lblPos.y, {
        bg: withAlpha(PALETTE.green, 0.92), fg: PALETTE.white, size: 26, padX: 18, padY: 10,
        align: 'center', alpha: outP,
      });
    }
  }

  // Input grid (for comparison), shown faintly in muted grey
  const inP = segEase(beat.local, 0.8, 1.3, easeOut);
  if (inP > 0) {
    const inZ = lerp(GRID_Z_IN, targetZ + 2.4, teleP);
    const positions = gridPoints.map((pt) => pt.stages[0]);
    drawGrid(ctx, v, positions, inZ, {
      color: PALETTE.muted, alpha: inP * 0.45, width: 2, dotR: 4,
    });
  }

  ctx.restore();

  // The key equation at the bottom
  const eqP = pop(beat.local, 1.8, 0.5);
  if (eqP > 0) {
    ctx.save();
    ctx.globalAlpha *= eqP;
    const eqY = Math.min(sceneTop + 620, 1270);
    fillRound(ctx, 92, eqY, 896, 100, 24, PALETTE.white, {
      stroke: withAlpha(PALETTE.green, 0.35), strokeWidth: 3,
      shadow: { color: 'rgba(22,163,74,0.12)', blur: 24, y: 10 },
    });
    text(ctx, 'W3(W2(W1x + b1) + b2) + b3  =  W_eff x + b_eff', 540, eqY + 50, {
      size: 28, weight: 700, family: 'mono', color: INK, align: 'center', baseline: 'middle',
    });
    ctx.restore();
  }
}

// ── Recap: big formula + chips ─────────────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: INK, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big rule text
  const y0 = 440;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'depth without', 0, 0, {
    size: 92, weight: 800, family: 'display', color: INK, align: 'center', letterSpacing: -2,
  });
  text(ctx, 'non-linearity', 0, 110, {
    size: 92, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -2,
  });
  fillRound(ctx, -260, 145, 520 * segEase(beat.local, 0.3, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // Formula card
  const fP = segEase(beat.local, 0.5, 1.1, easeOut);
  ctx.save();
  ctx.globalAlpha *= fP;
  const fy = 720;
  fillRound(ctx, 132, fy, 816, 140, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
  });
  text(ctx, 'W_eff = W3 W2 W1', 540, fy + 52, {
    size: 52, weight: 800, family: 'mono', color: INK, align: 'center', baseline: 'middle',
  });
  text(ctx, 'b_eff = W3W2b1 + W3b2 + b3', 540, fy + 104, {
    size: 28, weight: 600, family: 'mono', color: PALETTE.muted, align: 'center', baseline: 'middle',
  });
  ctx.restore();

  // Supporting chips
  const chips = [
    { label: 'affine maps compose', col: ACCENT },
    { label: 'zero added capacity', col: PALETTE.red },
    { label: 'any depth = one matrix', col: ALT },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.8 + i * 0.18, 1.3 + i * 0.18, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 920 + i * 76, {
      bg: soft(chip.col, 0.88),
      fg: chip.col === PALETTE.red ? PALETTE.redInk : shade(chip.col, -0.15),
      size: 30, padX: 28, padY: 16, align: 'center', alpha: a,
    });
  });

  // Bottom mnemonic
  const mP = segEase(beat.local, 1.3, 1.8, easeOut);
  if (mP > 0) {
    text(ctx, 'non-linearity is what makes depth matter', 540, 1230, {
      size: 30, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: mP,
    });
  }

  ctx.restore();
}

// ── Scene definition ───────────────────────────────────────────────────────

export default defineVideo({
  id: 13,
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
