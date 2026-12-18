// Q18 · Backprop & Optimization — Nesterov momentum evaluates the gradient at a
// lookahead point θ + μv instead of the current weights θ. A ghost ball peeks ahead
// along the velocity vector; the gradient tangent there is steeper, so the update
// brakes earlier and overshoots less than classical momentum.

import {
  defineVideo, PALETTE, soft, shade, withAlpha, clamp, lerp, segEase,
  easeInOut, easeOut, pop,
  text, pill, fillRound, circle, line, arrow, polyline, dot,
  choiceCard, answerBanner, questionCard, View3D, drawCross,
} from '../lib/kit.js';

const ACCENT = PALETTE.coral;      // Nesterov / primary accent
const CLASSICAL = PALETTE.slate;   // classical momentum
const GHOST = PALETTE.amber;       // lookahead / ghost ball
const INK = PALETTE.ink;
const MUTED = PALETTE.muted;

// ── Loss landscape & optimizer simulation (precomputed, deterministic) ────────

const QUAD = 0.25;
const f = (x) => QUAD * x * x;
const grad = (x) => 2 * QUAD * x;

const MU = 0.9;
const LR = 0.4;
const X_MIN = -3.6;
const X_MAX = 3.6;

function simulate(nesterov, theta0, v0, steps) {
  const pts = [];
  let theta = theta0;
  let v = v0;
  for (let i = 0; i < steps; i++) {
    const look = nesterov ? theta + MU * v : theta;
    pts.push({ theta, v, look, g: grad(look) });
    v = MU * v - LR * grad(look);
    theta = theta + v;
  }
  return pts;
}

const STEPS = 22;
const TRAJ_CLASSICAL = simulate(false, 3.0, 0, STEPS);
const TRAJ_NESTEROV = simulate(true, 3.0, 0, STEPS);

const VALLEY_PTS = [];
for (let i = 0; i <= 48; i++) {
  const x = lerp(X_MIN, X_MAX, i / 48);
  VALLEY_PTS.push([x, f(x), 0]);
}

// ── Shared 3D valley renderer ─────────────────────────────────────────────────

function drawValley3D(ctx, v, { progress = 1, alpha = 1, gridAlpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);

  v.grid(ctx, {
    plane: 'xz', at: -0.02, a: [X_MIN, X_MAX], b: [-1.4, 1.4],
    step: 0.9, color: INK, alpha: 0.1 * gridAlpha, width: 2,
  });

  for (const z of [-0.75, 0.75]) {
    const rail = VALLEY_PTS.map(([x, y]) => [x, y, z]);
    v.path(ctx, rail, { color: INK, width: 2, alpha: 0.12, progress });
  }

  for (let i = 4; i < VALLEY_PTS.length; i += 8) {
    const [x, y] = VALLEY_PTS[i];
    v.line(ctx, [x, y, -0.75], [x, y, 0.75], { color: INK, width: 1.5, alpha: 0.08 * progress });
  }

  // Valley curve in soft coral so the bold Nesterov tangent pops against it.
  v.path(ctx, VALLEY_PTS, { color: soft(ACCENT, 0.45), width: 6, alpha: 0.9, progress });

  ctx.restore();
}

function drawTangent3D(ctx, v, x, { color: col, width = 8, alpha = 1, halfLen = 1.0, progress = 1 } = {}) {
  const slope = grad(x);
  const len = Math.hypot(1, slope);
  const tx = 1 / len;
  const ty = slope / len;
  const y = f(x);
  const a = [x - halfLen * tx, y - halfLen * ty, 0];
  const b = [x + halfLen * tx, y + halfLen * ty, 0];
  v.line(ctx, a, b, { color: PALETTE.white, width: width + 6, alpha: alpha * 0.9, progress });
  v.line(ctx, a, b, { color: col, width, alpha, progress });
  return { a: v.project(a), b: v.project(b) };
}

function drawBall(ctx, proj, r, fill, { alpha = 1, stroke = PALETTE.white, strokeWidth = 3, ghost = false } = {}) {
  if (!proj.visible) return;
  const rr = r * proj.k;
  if (ghost) {
    circle(ctx, proj.x, proj.y, rr, { stroke: fill, width: 5, alpha: alpha * 0.95, dash: [8, 6] });
    circle(ctx, proj.x, proj.y, rr * 0.35, { fill, alpha: alpha * 0.55 });
  } else {
    circle(ctx, proj.x, proj.y, rr, { fill, stroke, width: strokeWidth, alpha });
    circle(ctx, proj.x - rr * 0.3, proj.y - rr * 0.3, rr * 0.28, { fill: withAlpha(PALETTE.white, 0.55), alpha });
  }
}

// ── Hook: question card + "sample here… or here?" teaser ──────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 280, w: 936, text: env.entry.question, accent: ACCENT, size: 44, p: appear,
    kicker: 'THE QUESTION · Q18',
  });

  const top = card.y + card.h + 60;
  const reveal = segEase(beat.local, 0.6, 1.4, easeOut);
  if (reveal <= 0) return;

  ctx.save();
  ctx.globalAlpha *= reveal;

  const panelX = 92;
  const panelW = 896;
  const panelH = 440;
  fillRound(ctx, panelX, top, panelW, panelH, 32, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.14), strokeWidth: 2,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 26, y: 12 },
  });

  const HX_MIN = -2.9;
  const HX_MAX = 2.9;
  const px0 = panelX + 50;
  const px1 = panelX + panelW - 50;
  const pyBase = top + panelH - 50;
  const pyTop = top + 70;
  const fMax = f(HX_MAX);
  const PX = (x) => lerp(px0, px1, (x - HX_MIN) / (HX_MAX - HX_MIN));
  const PY = (y) => lerp(pyBase, pyTop, y / fMax);

  const curvePts = [];
  for (let i = 0; i <= 48; i++) {
    const x = lerp(HX_MIN, HX_MAX, i / 48);
    curvePts.push([PX(x), PY(f(x))]);
  }
  const drawP = segEase(beat.local, 0.7, 1.5, easeOut);
  polyline(ctx, curvePts, { color: withAlpha(ACCENT, 0.45), width: 5, progress: drawP });

  const minP = segEase(beat.local, 1.1, 1.5, easeOut);
  if (minP > 0) {
    line(ctx, PX(0), PY(0) - 4, PX(0), pyBase + 8, { color: MUTED, width: 2, dash: [5, 7], alpha: 0.5 * minP });
    text(ctx, 'minimum', PX(0), pyBase + 34, { size: 26, weight: 600, family: 'body', color: MUTED, align: 'center', alpha: minP });
  }

  const bx = 0.75;
  const bvx = 2.1;
  const ghostX = bx + MU * bvx; // ≈ 2.64
  const ballP = segEase(beat.local, 1.0, 1.5, easeOut);
  const ghostP = segEase(beat.local, 1.5, 2.1, easeOut);

  const bxp = PX(bx);
  const byp = PY(f(bx));
  const gxp = PX(ghostX);
  const gyp = PY(f(ghostX));

  if (ballP > 0) {
    const arrP = segEase(beat.local, 1.2, 1.7, easeOut);
    if (arrP > 0) {
      const arrY = byp - 56;
      arrow(ctx, bxp, arrY, bxp + 150 * arrP, arrY, { color: INK, width: 6, head: 20, alpha: 0.85 });
      text(ctx, 'v', bxp + 75, arrY - 24, { size: 32, weight: 800, family: 'mono', color: INK, align: 'center', alpha: arrP });
    }
    circle(ctx, bxp, byp, 22 * ballP, { fill: CLASSICAL, stroke: PALETTE.white, width: 4, alpha: ballP });
    // White-backed pill so the label stays legible over the curve.
    pill(ctx, 'θ', bxp - 34, byp - 23, {
      align: 'right', bg: withAlpha(PALETTE.white, 0.92), fg: shade(CLASSICAL, -0.2),
      size: 30, padX: 14, padY: 8, alpha: ballP,
    });

    const lblP = segEase(beat.local, 1.6, 2.0, easeOut);
    if (lblP > 0) {
      pill(ctx, 'sample here?', bxp - 30, byp - 130, {
        bg: soft(CLASSICAL, 0.88), fg: shade(CLASSICAL, -0.2), size: 26, padX: 18, padY: 10,
        align: 'right', alpha: lblP,
      });
    }
  }

  if (ghostP > 0) {
    const connP = segEase(beat.local, 1.5, 2.0, easeOut);
    if (connP > 0 && ballP > 0) {
      line(ctx, bxp, byp, lerp(bxp, gxp, connP), lerp(byp, gyp, connP), {
        color: GHOST, width: 3, dash: [8, 8], alpha: 0.7,
      });
    }
    circle(ctx, gxp, gyp, 22 * ghostP, { stroke: GHOST, width: 5, alpha: ghostP, dash: [8, 6] });
    circle(ctx, gxp, gyp, 8 * ghostP, { fill: GHOST, alpha: ghostP * 0.6 });
    pill(ctx, 'θ + μv', gxp, gyp + 44, {
      align: 'center', bg: withAlpha(PALETTE.white, 0.92), fg: shade(GHOST, -0.15),
      size: 30, padX: 14, padY: 8, alpha: ghostP,
    });

    // "or here?" — positioned above-LEFT of the ghost to stay inside the panel.
    const lblP = segEase(beat.local, 2.0, 2.4, easeOut);
    if (lblP > 0) {
      pill(ctx, 'or here?', gxp - 20, gyp - 110, {
        bg: soft(GHOST, 0.88), fg: shade(GHOST, -0.2), size: 26, padX: 18, padY: 10,
        align: 'right', alpha: lblP,
      });
    }
  }

  ctx.restore();
}

// ── See: sample-point inset + 3D valley with ball, ghost and two tangents ─────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;

  pill(ctx, 'PICTURE IT · THE LOOKAHEAD GRADIENT', 72, 220, {
    bg: INK, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, letterSpacing: 1.2,
    alpha: segEase(beat.local, 0, 0.5, easeOut),
  });

  // ── Inset: parameter axis with the two candidate sample points ──
  const cardP = segEase(p, 0.0, 0.1, easeOut);
  if (cardP > 0) {
    ctx.save();
    ctx.globalAlpha *= cardP;
    fillRound(ctx, 92, 296, 896, 310, 28, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.14), strokeWidth: 2,
      shadow: { color: 'rgba(21,22,28,0.06)', blur: 24, y: 10 },
    });
    pill(ctx, 'the peek, up close', 124, 316, {
      bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15), size: 26, padX: 18, padY: 10,
    });

    const axisY = 446;
    const axisP = segEase(p, 0.06, 0.18, easeOut);
    const ballP = segEase(p, 0.14, 0.26, easeOut);
    const velP = segEase(p, 0.2, 0.32, easeOut);
    const ghostP = segEase(p, 0.28, 0.4, easeOut);
    const pillP1 = segEase(p, 0.36, 0.48, easeOut);
    const pillP2 = segEase(p, 0.42, 0.54, easeOut);

    // Parameter axis.
    arrow(ctx, 160, axisY, 900, axisY, { color: withAlpha(INK, 0.5), width: 3, head: 16, progress: axisP });
    text(ctx, 'parameter space', 168, axisY - 22, {
      size: 26, weight: 600, family: 'body', color: MUTED, align: 'left', alpha: axisP,
    });

    // Ball at θ, ghost at θ + μv (screen x chosen to match the valley story).
    const bxS = 629;
    const gxS = 778;

    // Velocity arrow above the axis + lookahead connector on the axis.
    if (velP > 0 && ballP > 0) {
      arrow(ctx, bxS, axisY - 52, bxS + 110 * velP, axisY - 52, { color: INK, width: 5, head: 18, alpha: 0.85 });
      text(ctx, 'v', bxS + 55 * velP, axisY - 80, {
        size: 32, weight: 800, family: 'mono', color: INK, align: 'center', alpha: velP,
      });
    }
    if (ghostP > 0 && ballP > 0) {
      line(ctx, bxS, axisY, lerp(bxS, gxS, ghostP), axisY, { color: GHOST, width: 4, dash: [8, 7], alpha: 0.8 });
    }

    if (ballP > 0) {
      circle(ctx, bxS, axisY, 15 * ballP, { fill: CLASSICAL, stroke: PALETTE.white, width: 3, alpha: ballP });
    }
    if (ghostP > 0) {
      circle(ctx, gxS, axisY, 15 * ghostP, { stroke: GHOST, width: 4, dash: [6, 5], alpha: ghostP });
      circle(ctx, gxS, axisY, 5 * ghostP, { fill: GHOST, alpha: ghostP * 0.6 });
    }

    // Sample-point labels, staggered rows so they never collide.
    if (pillP1 > 0) {
      pill(ctx, 'classical samples here', bxS, axisY + 34, {
        align: 'center', bg: soft(CLASSICAL, 0.88), fg: shade(CLASSICAL, -0.2),
        size: 26, padX: 18, padY: 10, alpha: pillP1,
      });
    }
    if (pillP2 > 0) {
      pill(ctx, 'nesterov samples ahead', gxS, axisY + 90, {
        align: 'center', bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15),
        size: 26, padX: 18, padY: 10, alpha: pillP2,
      });
    }
    ctx.restore();
  }

  // ── 3D valley: ball on the wall, ghost peeks ahead, two gradient tangents ──
  const v = new View3D({
    cx: 540, cy: 980, scale: 92,
    yaw: -0.18 + Math.sin(t * 0.25) * 0.04,
    pitch: 0.42, dist: 13,
  });

  const gridP = segEase(p, 0.1, 0.22, easeOut);
  const curveP = segEase(p, 0.16, 0.36, easeOut);
  const ballP = segEase(p, 0.34, 0.46, easeOut);
  const velP = segEase(p, 0.42, 0.54, easeOut);
  const ghostP = segEase(p, 0.52, 0.64, easeOut);
  const tanClassicalP = segEase(p, 0.64, 0.78, easeOut);
  const tanNesterovP = segEase(p, 0.76, 0.9, easeOut);
  const labelP = segEase(p, 0.86, 0.97, easeOut);
  const legendP = segEase(p, 0.88, 0.99, easeOut);

  drawValley3D(ctx, v, { progress: curveP, alpha: 1, gridAlpha: gridP });

  // Ball sits partway up the right wall (it overshot the minimum); the ghost
  // peeks further along the velocity vector.
  const bx = 1.1;
  const bv = 1.6;
  const gx = bx + MU * bv; // ≈ 2.54

  const ballWorld = [bx, f(bx), 0];
  const ghostWorld = [gx, f(gx), 0];
  const ballProj = v.project(ballWorld);
  const ghostProj = v.project(ghostWorld);

  if (ghostP > 0 && ballP > 0) {
    v.line(ctx, ballWorld, ghostWorld, {
      color: GHOST, width: 4, dash: [10, 8], alpha: 0.75 * ghostP, progress: ghostP,
    });
  }

  // Velocity arrow floats above the surface so it never collides with the tangent.
  if (velP > 0 && ballP > 0) {
    const vStart = [bx, f(bx) + 0.3, 0];
    const vEnd = [bx + bv * 0.55 * velP, f(bx) + 0.3, 0];
    v.arrow(ctx, vStart, vEnd, { color: INK, width: 7, head: 24, alpha: 0.9, label: 'v', labelDy: -40, labelSize: 34 });
  }

  if (tanClassicalP > 0 && ballP > 0) {
    drawTangent3D(ctx, v, bx, { color: CLASSICAL, width: 8, alpha: 0.95, halfLen: 1.1, progress: tanClassicalP });
  }

  if (tanNesterovP > 0 && ghostP > 0) {
    drawTangent3D(ctx, v, gx, { color: ACCENT, width: 9, alpha: 1, halfLen: 1.1, progress: tanNesterovP });
  }

  if (ghostP > 0) {
    drawBall(ctx, ghostProj, 24, GHOST, { alpha: ghostP, ghost: true });
  }

  if (ballP > 0) {
    drawBall(ctx, ballProj, 24, CLASSICAL, { alpha: ballP });
  }

  if (labelP > 0) {
    ctx.save();
    ctx.globalAlpha *= labelP;

    if (ballProj.visible) {
      v.label(ctx, 'θ', [bx, f(bx) - 0.25, 0], {
        dx: 0, dy: 44, size: 34, color: CLASSICAL, weight: 800, family: 'mono',
        bg: withAlpha(PALETTE.paper, 0.9),
      });
    }
    if (ghostProj.visible) {
      v.label(ctx, 'θ + μv', ghostWorld, {
        dx: -60, dy: -56, size: 32, color: shade(GHOST, -0.15), weight: 800, family: 'mono',
        bg: withAlpha(PALETTE.paper, 0.9),
      });
    }

    ctx.restore();
  }

  if (legendP > 0) {
    ctx.save();
    ctx.globalAlpha *= legendP;
    pill(ctx, 'classical: grad at θ', 290, 1140, {
      bg: soft(CLASSICAL, 0.88), fg: shade(CLASSICAL, -0.2), size: 27, padX: 20, padY: 12,
      align: 'center',
    });
    pill(ctx, 'nesterov: grad at θ + μv', 770, 1140, {
      bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15), size: 27, padX: 20, padY: 12,
      align: 'center',
    });
    ctx.restore();
  }
}

// ── Test: options with traps ruled out ────────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'WHERE IS THE GRADIENT MEASURED?', 72, 220, {
    bg: INK, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    A: 'first-order only — no Hessian',
    B: 'velocity carries across updates',
    C: 'that is RMSProp / Adam',
  };

  let y = 330;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.1 + i * 0.14, 0.6 + i * 0.14, easeOut);
    const isCorrect = opt.correct;
    const ruledOut = !isCorrect ? segEase(beat.local, 1.0 + i * 0.22, 1.5 + i * 0.22, easeInOut) : 0;
    const state = isCorrect ? 'focus' : ruledOut > 0.5 ? 'wrong' : 'idle';

    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 32, alpha: enter, appear: enter,
    });

    if (!isCorrect && ruledOut > 0.05) {
      ctx.save();
      ctx.globalAlpha *= clamp(ruledOut);
      const noteY = y + card.h + 8;
      fillRound(ctx, 72, noteY, 936, 48, 24, withAlpha(PALETTE.redSoft, 0.92), {
        stroke: withAlpha(PALETTE.red, 0.2), strokeWidth: 2,
      });
      drawCross(ctx, 118, noteY + 24, 11, { color: PALETTE.red, width: 5 });
      text(ctx, traps[opt.letter], 152, noteY + 24, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, baseline: 'middle',
      });
      ctx.restore();
      y += 56;
    }
    y += card.h + 26;
  });

  const hintP = pop(beat.local, 2.4, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: current weights, or down the velocity path?', 540, 1230, {
      bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15), size: 28, padX: 24, padY: 14,
      align: 'center', alpha: hintP,
    });
  }
}

// ── Why: answer banner + overlaid two-trajectory race on one valley ───────────

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optD = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.5, easeOut);

  const card = choiceCard(ctx, {
    x: 72, y: 232, w: 936, letter: optD.letter, text: optD.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });

  const banner = answerBanner(ctx, {
    x: 72, y: 232 + card.h + 14, w: 936, letter: optD.letter,
    text: 'By peeking ahead along the momentum vector first, Nesterov corrects overshoots earlier.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 28,
  });

  // One large panel with both trajectories overlaid.
  const panelX = 72;
  const panelY = 232 + card.h + 14 + banner.h + 24;
  const panelW = 936;
  const panelH = 640;

  const raceP = segEase(beat.local, 0.5, 0.9, easeOut);
  const animP = segEase(beat.local, 0.7, 3.6, easeInOut);

  ctx.save();
  ctx.globalAlpha *= clamp(raceP);

  fillRound(ctx, panelX, panelY, panelW, panelH, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.16), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 22, y: 10 },
  });

  // Legend at the top of the panel.
  const legY = panelY + 36;
  circle(ctx, panelX + 50, legY, 10, { fill: CLASSICAL });
  text(ctx, 'classical · grad at θ', panelX + 70, legY + 2, {
    size: 26, weight: 700, family: 'body', color: shade(CLASSICAL, -0.15), baseline: 'middle',
  });
  circle(ctx, panelX + 400, legY, 10, { fill: ACCENT });
  text(ctx, 'nesterov · grad at θ + μv', panelX + 420, legY + 2, {
    size: 26, weight: 700, family: 'body', color: shade(ACCENT, -0.15), baseline: 'middle',
  });

  // Plot area.
  const PX_MIN = -3.4;
  const PX_MAX = 3.4;
  const px0 = panelX + 50;
  const px1 = panelX + panelW - 50;
  const pyBase = panelY + panelH - 44;
  const pyTop = panelY + 90;
  const fMax = f(PX_MAX);
  const PX = (wx) => lerp(px0, px1, (wx - PX_MIN) / (PX_MAX - PX_MIN));
  const PY = (wy) => lerp(pyBase, pyTop, wy / fMax);

  // Valley curve — nearly invisible so both trajectories pop.
  const curvePts = [];
  for (let i = 0; i <= 40; i++) {
    const wx = lerp(PX_MIN, PX_MAX, i / 40);
    curvePts.push([PX(wx), PY(f(wx))]);
  }
  polyline(ctx, curvePts, { color: withAlpha(INK, 0.08), width: 3 });

  // Minimum marker: full-height guide with the label parked at the top,
  // clear of the balls that converge on the baseline.
  line(ctx, PX(0), pyTop + 50, PX(0), pyBase, { color: MUTED, width: 2, dash: [4, 6], alpha: 0.3 });
  pill(ctx, 'minimum', PX(0), pyTop + 2, {
    align: 'center', bg: withAlpha(PALETTE.white, 0.9), fg: MUTED, size: 26, padX: 14, padY: 8,
  });

  // Shared playhead.
  const playhead = clamp(animP) * (STEPS - 1);
  const fullIdx = Math.floor(playhead);
  const frac = playhead - fullIdx;

  // Draw one trajectory (trail + ball + sample indicator).
  function drawTraj(traj, col, isNesterov) {
    const allPts = traj.map((s) => [PX(s.theta), PY(f(s.theta))]);

    // Faint full path.
    polyline(ctx, allPts, { color: withAlpha(col, 0.1), width: 3, dash: [5, 7] });

    // Solid trail up to playhead — bold with strong white underlay.
    if (fullIdx > 0) {
      const trailPts = allPts.slice(0, fullIdx + 1);
      if (frac > 0 && fullIdx + 1 < allPts.length) {
        const a = allPts[fullIdx];
        const b = allPts[fullIdx + 1];
        trailPts.push([lerp(a[0], b[0], frac), lerp(a[1], b[1], frac)]);
      }
      polyline(ctx, trailPts, { color: PALETTE.white, width: 14, alpha: 0.9 });
      polyline(ctx, trailPts, { color: col, width: 8, alpha: 1 });
    }

    // Step dots.
    for (let i = 0; i <= fullIdx; i++) {
      dot(ctx, allPts[i][0], allPts[i][1], 7, withAlpha(col, 0.75));
    }

    // Current position.
    const cur = traj[Math.min(fullIdx, traj.length - 1)];
    const next = traj[Math.min(fullIdx + 1, traj.length - 1)];
    const curTheta = lerp(cur.theta, next.theta, frac);
    const curV = lerp(cur.v, next.v, frac);
    const curLook = isNesterov ? curTheta + MU * curV : curTheta;
    const ballX = PX(curTheta);
    const ballY = PY(f(curTheta));

    // Sample point + tangent — dashed so it reads distinct from the solid trail.
    const sampleX = isNesterov ? curLook : curTheta;
    const samplePx = PX(sampleX);
    const samplePy = PY(f(sampleX));
    const slope = grad(sampleX);
    const tlen = Math.hypot(1, slope);
    const tx = 1 / tlen;
    const ty = slope / tlen;
    const halfL = 72;

    line(ctx, samplePx - halfL * tx, samplePy + halfL * ty, samplePx + halfL * tx, samplePy - halfL * ty, {
      color: col, width: 5, alpha: 0.9, dash: [12, 8],
    });

    // For Nesterov: ghost connector.
    if (isNesterov) {
      line(ctx, ballX, ballY, samplePx, samplePy, { color: GHOST, width: 3, dash: [6, 6], alpha: 0.85 });
      circle(ctx, samplePx, samplePy, 13, { stroke: GHOST, width: 4, dash: [5, 5], alpha: 0.95 });
      circle(ctx, samplePx, samplePy, 5, { fill: GHOST, alpha: 0.8 });
    }

    // Ball — larger for phone readability.
    circle(ctx, ballX, ballY, 20, { fill: col, stroke: PALETTE.white, width: 5 });

    // θ value label on a white pill, placed on the side away from the baseline.
    const thetaLabel = `θ=${curTheta.toFixed(1)}`;
    const nearBottom = ballY > pyBase - 90;
    const labelY = nearBottom ? ballY - 44 : ballY + 50;
    pill(ctx, thetaLabel, ballX, labelY - 19, {
      align: 'center', bg: withAlpha(PALETTE.white, 0.88), fg: shade(col, -0.15),
      size: 26, padX: 10, padY: 6,
    });
  }

  drawTraj(TRAJ_CLASSICAL, CLASSICAL, false);
  drawTraj(TRAJ_NESTEROV, ACCENT, true);

  ctx.restore();
}

// ── Recap: big takeaway + formula + chips ─────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: INK, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  const y0 = 470;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'Peek ahead', 0, 0, {
    size: 108, weight: 800, family: 'display', color: INK, align: 'center', letterSpacing: -3,
  });
  text(ctx, 'first', 0, 126, {
    size: 108, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -3,
  });
  fillRound(ctx, -220, 166, 440 * segEase(beat.local, 0.3, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  const fP = segEase(beat.local, 0.5, 1.1, easeOut);
  ctx.save();
  ctx.globalAlpha *= fP;
  const fy = 780;
  fillRound(ctx, 152, fy, 776, 130, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.22), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
  });
  text(ctx, 'grad at  θ + μv', 540, fy + 65, {
    size: 48, weight: 700, family: 'mono', color: INK, align: 'center', baseline: 'middle',
  });
  ctx.restore();

  const chips = [
    { label: 'lookahead gradient', col: ACCENT },
    { label: 'brakes earlier', col: GHOST },
    { label: 'less overshoot', col: CLASSICAL },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.8 + i * 0.18, 1.3 + i * 0.18, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 970 + i * 76, {
      bg: soft(chip.col, 0.88), fg: shade(chip.col, -0.18),
      size: 30, padX: 28, padY: 16, align: 'center', alpha: a,
    });
  });

  const mP = segEase(beat.local, 1.3, 1.8, easeOut);
  if (mP > 0) {
    text(ctx, 'sample the slope where you are about to be', 540, 1270, {
      size: 28, weight: 600, family: 'body', color: MUTED, align: 'center', alpha: mP,
    });
  }

  ctx.restore();
}

// ── Scene definition ──────────────────────────────────────────────────────────

export default defineVideo({
  id: 18,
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
