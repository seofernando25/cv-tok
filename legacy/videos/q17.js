// Q17 · Backprop & Optimization — Newton's method uses Hessian curvature to converge
// fastest near a smooth quadratic minimum when curvature varies sharply across axes.
// Visual arc: an elongated 3D quadratic bowl; GD zig-zags, momentum overshoots,
// Newton rescales each axis via the Hessian and leaps straight to the minimum.

import {
  defineVideo, PALETTE, color, soft, shade, withAlpha, mix, clamp, lerp, seg, segEase,
  easeInOut, easeOut, easeOutBack, pop,
  text, wrapText, pill, fillRound, strokeRound, circle, line, arrow, polyline, polygon, drawMatrix,
  choiceCard, answerBanner, questionCard, View3D, drawCheck, drawCross,
} from '../lib/kit.js';

const ACCENT = PALETTE.coral;
const GD_COL = PALETTE.slate;
const MOM_COL = PALETTE.amber;
const NEWTON_COL = PALETTE.coral;
const INK = PALETTE.ink;

// ── Bowl geometry ──────────────────────────────────────────────────────────────
// Elongated quadratic bowl: f(x,z) = 0.5*(A*x² + B*z²). Steep in x (A large),
// shallow in z (B small). Contours are ellipses stretched along z.
const A = 2.8;
const B = 0.45;
const HS = 0.24;   // height scale for 3D projection
const EXT = 2.5;   // bowl half-extent in x and z

const bowlF = (x, z) => 0.5 * (A * x * x + B * z * z);
const bowlGrad = (x, z) => [A * x, B * z];
const to3d = (x, z, lift = 0.04) => [x, bowlF(x, z) * HS + lift, z];

// ── Precomputed optimization paths (2D opt space: [x, z]) ─────────────────────

const START = [2.1, 1.7];

// GD: fixed learning rate too large for the steep axis → zig-zag across x,
// slow crawl along z. 8 steps.
const GD_PATH = (() => {
  const lr = 0.48;
  const pts = [START];
  let [x, z] = START;
  for (let i = 0; i < 8; i++) {
    const [gx, gz] = bowlGrad(x, z);
    x -= lr * gx;
    z -= lr * gz;
    pts.push([x, z]);
  }
  return pts;
})();

// Momentum: velocity accumulates, overshoots the minimum, oscillates with damping. 6 steps.
const MOM_PATH = (() => {
  const lr = 0.16, mu = 0.78;
  const pts = [START];
  let [x, z] = START;
  let [vx, vz] = [0, 0];
  for (let i = 0; i < 6; i++) {
    const [gx, gz] = bowlGrad(x, z);
    vx = mu * vx - lr * gx;
    vz = mu * vz - lr * gz;
    x += vx;
    z += vz;
    pts.push([x, z]);
  }
  return pts;
})();

// Newton: H⁻¹∇f rescales each axis by its curvature → 2 direct steps to the minimum.
const NEWTON_PATH = [START, [0.32, 0.26], [0, 0]];

// ── Precomputed bowl mesh & contours (world space) ─────────────────────────────

const MESH_LINES = [];
for (let gx = -EXT; gx <= EXT + 0.01; gx += 0.625) {
  const pts = [];
  for (let gz = -EXT; gz <= EXT + 0.01; gz += 0.25) pts.push([gx, bowlF(gx, gz) * HS, gz]);
  MESH_LINES.push(pts);
}
for (let gz = -EXT; gz <= EXT + 0.01; gz += 0.625) {
  const pts = [];
  for (let gx = -EXT; gx <= EXT + 0.01; gx += 0.25) pts.push([gx, bowlF(gx, gz) * HS, gz]);
  MESH_LINES.push(pts);
}

const CONTOUR_LEVELS = [0.4, 1.0, 1.8];
const CONTOURS = CONTOUR_LEVELS.map((h) => {
  const rx = Math.sqrt((2 * h) / A);
  const rz = Math.sqrt((2 * h) / B);
  const pts = [];
  for (let i = 0; i <= 56; i++) {
    const a = (i / 56) * Math.PI * 2;
    pts.push([Math.cos(a) * rx, h * HS, Math.sin(a) * rz]);
  }
  return { h, pts };
});

// Ground-plane projection of contours (for the "ellipse → circle" Newton visual)
const GROUND_CONTOURS = CONTOUR_LEVELS.map((h) => {
  const rx = Math.sqrt((2 * h) / A);
  const rz = Math.sqrt((2 * h) / B);
  const pts = [];
  for (let i = 0; i <= 56; i++) {
    const a = (i / 56) * Math.PI * 2;
    pts.push([Math.cos(a) * rx, 0.01, Math.sin(a) * rz]);
  }
  return { h, pts };
});

// Hessian matrix values for display
const HESSIAN = [[A, 0], [0, B]];

// ── Helpers ────────────────────────────────────────────────────────────────────

/** Draw the wireframe bowl surface + contour rings. */
function drawBowl(ctx, v, { meshAlpha = 0.22, contourAlpha = 0.7, groundAlpha = 0 } = {}) {
  // Ground-plane contours (ellipses showing elongation)
  if (groundAlpha > 0) {
    for (const c of GROUND_CONTOURS) {
      v.path(ctx, c.pts, { color: withAlpha(ACCENT, 0.4), width: 3, alpha: groundAlpha, closed: true });
    }
  }
  // Wireframe mesh
  if (meshAlpha > 0) {
    for (const pts of MESH_LINES) {
      v.path(ctx, pts, { color: PALETTE.ink, width: 2, alpha: meshAlpha });
    }
  }
  // Contour rings on the bowl surface — draw outer (high) first, inner (low) last
  if (contourAlpha > 0) {
    for (let i = CONTOURS.length - 1; i >= 0; i--) {
      const c = CONTOURS[i];
      v.path(ctx, c.pts, { color: withAlpha(ACCENT, 0.7), width: 4, alpha: contourAlpha, closed: true });
    }
    // Fill the innermost contour with a soft tint to suggest the bowl bottom
    const inner = CONTOURS[0];
    v.path(ctx, inner.pts, { color: withAlpha(ACCENT, 0.08), width: 0, alpha: contourAlpha, closed: true, fill: withAlpha(ACCENT, 0.1) });
  }
}

/** Draw a 3D path along the bowl surface with step dots. */
function drawPath3D(ctx, v, path2d, {
  col = ACCENT, width = 5, alpha = 1, progress = 1, dotR = 9,
  showDots = true, dotProgress = 1, lift = 0.06, dash = null,
} = {}) {
  const pts3d = path2d.map(([x, z]) => to3d(x, z, lift));
  v.path(ctx, pts3d, { color: col, width, alpha, progress, dash });
  if (showDots && dotProgress > 0) {
    const n = path2d.length;
    for (let i = 0; i < n; i++) {
      const dp = clamp(dotProgress * n - i);
      if (dp <= 0) continue;
      const [x, z] = path2d[i];
      const p = v.project(to3d(x, z, lift + 0.02));
      if (!p.visible) continue;
      const isLast = i === n - 1;
      circle(ctx, p.x, p.y, (isLast ? dotR + 3 : dotR) * p.k * dp, {
        fill: isLast ? PALETTE.white : col,
        stroke: col,
        width: isLast ? 4 : 2.5,
        alpha: alpha * dp,
      });
    }
  }
}

/** 2D race lane for the hook: a horizontal track with a path and step dots. */
function drawRaceLane(ctx, { x, y, w, pathPts, col, label, stepCount, progress = 1, alpha = 1 }) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  const laneH = 72;
  // Track background
  fillRound(ctx, x, y, w, laneH, 18, withAlpha(PALETTE.white, 0.8), {
    stroke: withAlpha(col, 0.22), strokeWidth: 2.5,
  });
  // Start dot
  circle(ctx, x + 28, y + laneH / 2, 9, { fill: col, alpha: 0.5 });
  // Finish flag
  const fx = x + w - 28;
  line(ctx, fx, y + 12, fx, y + laneH - 12, { color: PALETTE.ink, width: 3, alpha: 0.4 });
  polygonFlag(ctx, fx, y + 12, col);
  // Path polyline
  const pts = pathPts.map(([px, py]) => [x + 28 + px * (w - 56), y + laneH / 2 + py * (laneH / 2 - 10)]);
  polyline(ctx, pts, { color: col, width: 5, alpha: 0.95, progress });
  // Step dots
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const dp = clamp(progress * n - i);
    if (dp <= 0) continue;
    circle(ctx, pts[i][0], pts[i][1], 7 * dp, { fill: col, stroke: PALETTE.white, width: 2.5, alpha: dp });
  }
  // Label + step count (above the lane, clear of the pill)
  text(ctx, label, x + 4, y - 12, { size: 28, weight: 800, family: 'display', color: col, baseline: 'alphabetic' });
  text(ctx, `${stepCount} steps`, x + w - 4, y - 12, {
    size: 26, weight: 700, family: 'mono', color: shade(col, -0.15), align: 'right', baseline: 'alphabetic',
  });
  ctx.restore();
}

function polygonFlag(ctx, x, y, col) {
  ctx.save();
  ctx.fillStyle = color(col);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + 22, y + 8);
  ctx.lineTo(x, y + 16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ── Beat: hook ─────────────────────────────────────────────────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 280, w: 936, text: env.entry.question, accent: ACCENT, size: 48, p: appear,
    kicker: 'THE QUESTION · Q17',
  });

  // Race track teaser below the card
  const top = card.y + card.h + 90;
  const reveal = segEase(beat.local, 0.6, 1.4, easeOut);
  if (reveal <= 0) return;

  ctx.save();
  ctx.globalAlpha *= reveal;

  pill(ctx, 'SAME START · SAME BOWL · WHO FINISHES FIRST?', 540, top, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 24, padY: 12, align: 'center', letterSpacing: 1.2,
  });

  const laneX = 96, laneW = 888, laneGap = 130;
  let ly = top + 90;

  // GD lane: dramatic zig-zag pattern (alternating y offsets, decaying)
  const gdPts = GD_PATH.map((_, i) => {
    const f = i / (GD_PATH.length - 1);
    return [f, (i % 2 === 0 ? -1 : 1) * 0.9 * (1 - f * 0.6)];
  });
  drawRaceLane(ctx, {
    x: laneX, y: ly, w: laneW, pathPts: gdPts, col: GD_COL, label: 'GD',
    stepCount: GD_PATH.length - 1, progress: segEase(beat.local, 0.8, 2.0, easeInOut), alpha: reveal,
  });
  ly += laneGap;

  // Momentum lane: overshooting wave
  const momPts = MOM_PATH.map((_, i) => {
    const f = i / (MOM_PATH.length - 1);
    return [f, Math.sin(f * Math.PI * 3.5) * 0.85 * (1 - f * 0.4)];
  });
  drawRaceLane(ctx, {
    x: laneX, y: ly, w: laneW, pathPts: momPts, col: MOM_COL, label: 'Momentum',
    stepCount: MOM_PATH.length - 1, progress: segEase(beat.local, 1.1, 2.2, easeInOut), alpha: reveal,
  });
  ly += laneGap;

  // Newton lane: near-straight line, 2 steps
  const newtonPts = NEWTON_PATH.map((_, i) => [i / (NEWTON_PATH.length - 1), 0]);
  drawRaceLane(ctx, {
    x: laneX, y: ly, w: laneW, pathPts: newtonPts, col: NEWTON_COL, label: 'Newton',
    stepCount: NEWTON_PATH.length - 1, progress: segEase(beat.local, 1.4, 2.0, easeOut), alpha: reveal,
  });

  ctx.restore();
}

// ── Beat: see ──────────────────────────────────────────────────────────────────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;

  pill(ctx, 'PICTURE IT · THREE PATHS DOWN THE BOWL', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 22, padY: 12, letterSpacing: 1.2,
  });

  const v = new View3D({
    cx: 540, cy: 880, scale: 165,
    yaw: -0.52 + Math.sin(t * 0.3) * 0.06,
    pitch: 0.52, dist: 10,
  });

  // Bowl visible from frame 0
  const bowlIn = segEase(beat.local, 0, 0.3, easeOut);
  drawBowl(ctx, v, {
    meshAlpha: 0.22 * bowlIn,
    contourAlpha: 0.8 * bowlIn,
    groundAlpha: 0.5 * bowlIn,
  });

  // GD path draws on first (zig-zag) — lowest lift
  const gdP = segEase(p, 0.1, 0.4, easeInOut);
  if (gdP > 0) {
    drawPath3D(ctx, v, GD_PATH, {
      col: GD_COL, width: 7, progress: gdP, dotProgress: segEase(p, 0.1, 0.45, easeOut), dotR: 11, lift: 0.04,
    });
  }

  // Momentum path draws on second (overshoot) — middle lift
  const momP = segEase(p, 0.35, 0.6, easeInOut);
  if (momP > 0) {
    drawPath3D(ctx, v, MOM_PATH, {
      col: MOM_COL, width: 7, progress: momP, dotProgress: segEase(p, 0.35, 0.65, easeOut), dotR: 11, lift: 0.12,
    });
  }

  // Newton path draws on last (direct leap) — highest lift
  const newtonP = segEase(p, 0.55, 0.8, easeOut);
  if (newtonP > 0) {
    drawPath3D(ctx, v, NEWTON_PATH, {
      col: NEWTON_COL, width: 9, progress: newtonP, dotProgress: segEase(p, 0.55, 0.85, easeOut), dotR: 14, lift: 0.2,
    });
  }

  // Start dot (shared) — lifted above all paths
  const startP = v.project(to3d(START[0], START[1], 0.28));
  if (startP.visible && bowlIn > 0.2) {
    circle(ctx, startP.x, startP.y, 16 * startP.k, {
      fill: PALETTE.white, stroke: INK, width: 4, alpha: bowlIn,
    });
    circle(ctx, startP.x, startP.y, 9 * startP.k, { fill: INK, alpha: bowlIn });
    v.label(ctx, 'start', [START[0], bowlF(START[0], START[1]) * HS + 0.42, START[1]], {
      dx: 0, dy: -10, size: 26, color: PALETTE.inkSoft, bg: withAlpha(PALETTE.paper, 0.85),
    });
  }

  // Minimum marker at origin
  const minP = v.project([0, 0.02, 0]);
  if (minP.visible && bowlIn > 0.2) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 3);
    circle(ctx, minP.x, minP.y, (20 + pulse * 7) * minP.k, {
      stroke: ACCENT, width: 5, alpha: 0.85 * bowlIn,
    });
    circle(ctx, minP.x, minP.y, 10 * minP.k, { fill: ACCENT, alpha: bowlIn });
  }

  // Legend / scoreboard row at the bottom — color dot + label + step count
  const legAlpha = segEase(beat.local, 0.6, 1.0, easeOut);
  if (legAlpha > 0) {
    ctx.save();
    ctx.globalAlpha *= legAlpha;
    const legY = 1280;
    const items = [
      { col: GD_COL, label: 'GD', desc: 'zig-zag', steps: GD_PATH.length - 1 },
      { col: MOM_COL, label: 'Momentum', desc: 'overshoot', steps: MOM_PATH.length - 1 },
      { col: NEWTON_COL, label: 'Newton', desc: 'direct', steps: NEWTON_PATH.length - 1 },
    ];
    const colW = 312;
    const startX = 540 - (colW * 3) / 2 + colW / 2;
    items.forEach((item, i) => {
      const cx = startX + i * colW;
      const a = segEase(beat.local, 0.6 + i * 0.12, 1.0 + i * 0.12, easeOut);
      ctx.save();
      ctx.globalAlpha *= a;
      circle(ctx, cx - 110, legY, 10, { fill: item.col });
      text(ctx, item.label, cx - 90, legY + 2, {
        size: 30, weight: 800, family: 'display', color: item.col, baseline: 'middle',
      });
      text(ctx, `${item.steps} steps · ${item.desc}`, cx - 90, legY + 38, {
        size: 25, weight: 600, family: 'body', color: PALETTE.muted, baseline: 'middle',
      });
      ctx.restore();
    });
    ctx.restore();
  }
}

// ── Beat: test ─────────────────────────────────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  pill(ctx, 'WHY NOT THE OTHERS?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 22, padY: 12, letterSpacing: 1.2,
  });

  const traps = {
    A: 'diagonal scaling only · misses off-diagonal curvature',
    B: 'no curvature info · zig-zags across steep valleys',
    D: 'first-order only · dampens but cannot rescale axes',
  };

  let y = 310;
  env.entry.options.forEach((opt, i) => {
    // Cards are always visible; `enter` only drives the slide-up offset so the
    // beat is never blank on its first sampled frame.
    const enter = segEase(beat.local, i * 0.06, 0.2 + i * 0.06, easeOut);
    const isCorrect = opt.correct;
    const ruledOut = !isCorrect ? segEase(beat.local, 0.8 + i * 0.2, 1.2 + i * 0.2, easeInOut) : 0;
    const state = isCorrect ? 'focus' : ruledOut > 0.5 ? 'wrong' : 'idle';

    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 30, alpha: 1, appear: 1,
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
      y += 48;
    }
    y += card.h + 16;
  });

  // Hint chip
  const hintP = pop(beat.local, 2.0, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: slope only vs full curvature matrix', 540, Math.min(y + 10, 1280), {
      bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15), size: 27, padX: 24, padY: 14,
      align: 'center', alpha: hintP,
    });
  }
}

// ── Beat: why ──────────────────────────────────────────────────────────────────

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optC = env.entry.options.find((o) => o.correct);
  // Card is always visible; `enter` only drives a subtle slide so frame 0 is never blank.
  const enter = segEase(beat.local, 0, 0.18, easeOut);

  // Correct option card
  const card = choiceCard(ctx, {
    x: 72, y: 232 + (1 - enter) * 20, w: 936, letter: optC.letter, text: optC.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: 1, appear: 1,
  });

  // Answer banner — fully visible from frame 0; the bowl + Hessian provide the motion.
  const banner = answerBanner(ctx, {
    x: 72, y: 232 + card.h + 16, w: 936, letter: optC.letter,
    text: 'Second-order curvature rescaling points directly toward a quadratic minimum in dramatically fewer steps.',
    accent: ACCENT, appear: 1, size: 30,
  });

  // 3D bowl below, focused on Newton's path
  const top = 232 + card.h + 16 + banner.h + 30;
  const bowlAlpha = segEase(beat.local, 0, 0.35, easeOut);
  if (bowlAlpha <= 0) return;

  ctx.save();
  ctx.globalAlpha *= bowlAlpha;

  const v = new View3D({
    cx: 330, cy: top + 360, scale: 145,
    yaw: -0.48 + Math.sin(t * 0.3) * 0.05,
    pitch: 0.5, dist: 10,
  });

  // Dimmed bowl
  drawBowl(ctx, v, { meshAlpha: 0.14, contourAlpha: 0.45, groundAlpha: 0.35 });

  // Dimmed GD and momentum paths (ghosts)
  drawPath3D(ctx, v, GD_PATH, { col: GD_COL, width: 3, alpha: 0.22, showDots: false, lift: 0.04 });
  drawPath3D(ctx, v, MOM_PATH, { col: MOM_COL, width: 3, alpha: 0.22, showDots: false, lift: 0.12 });

  // Bright Newton path
  const newtonP = segEase(beat.local, 0.3, 0.9, easeOut);
  drawPath3D(ctx, v, NEWTON_PATH, {
    col: NEWTON_COL, width: 10, progress: newtonP,
    dotProgress: segEase(beat.local, 0.3, 1.0, easeOut), dotR: 15, lift: 0.2,
  });

  // Start + minimum markers
  const startP = v.project(to3d(START[0], START[1], 0.28));
  if (startP.visible) {
    circle(ctx, startP.x, startP.y, 14 * startP.k, { fill: PALETTE.white, stroke: INK, width: 3 });
    circle(ctx, startP.x, startP.y, 8 * startP.k, { fill: INK });
  }
  const minP = v.project([0, 0.02, 0]);
  if (minP.visible) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    circle(ctx, minP.x, minP.y, (22 + pulse * 8) * minP.k, { stroke: ACCENT, width: 5, alpha: 0.9 });
    circle(ctx, minP.x, minP.y, 11 * minP.k, { fill: ACCENT });
  }

  ctx.restore();

  // Hessian matrix panel on the right
  const hessAlpha = segEase(beat.local, 0.15, 0.6, easeOut);
  if (hessAlpha > 0) {
    ctx.save();
    ctx.globalAlpha *= hessAlpha;
    const hx = 700, hy = top + 60;
    const panelW = 340, panelH = 420;
    fillRound(ctx, hx - 20, hy - 50, panelW, panelH, 28, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2.5,
      shadow: { color: withAlpha(ACCENT, 0.12), blur: 30, y: 12 },
    });
    text(ctx, 'Hessian H', hx + panelW / 2 - 20, hy - 12, {
      size: 32, weight: 800, family: 'display', color: ACCENT, align: 'center',
    });
    drawMatrix(ctx, hx + 40, hy + 30, {
      values: HESSIAN, cell: 110, gap: 14, accent: 'coral', radius: 18,
      appear: hessAlpha, fontSize: 40,
      fmtFn: (v) => (v === 0 ? '0' : v.toFixed(1)),
    });
    // Axis labels below the matrix, clear of the cells
    text(ctx, 'steep →', hx + 95, hy + 290, {
      size: 26, weight: 700, family: 'body', color: PALETTE.inkSoft, align: 'center',
    });
    text(ctx, 'shallow →', hx + 225, hy + 290, {
      size: 26, weight: 700, family: 'body', color: PALETTE.inkSoft, align: 'center',
    });
    text(ctx, 'H⁻¹ rescales each axis', hx + panelW / 2 - 20, hy + 340, {
      size: 26, weight: 600, family: 'body', color: ACCENT, align: 'center',
    });
    // Glow pulse around the matrix
    const glow = 0.5 + 0.5 * Math.sin(t * 3);
    strokeRound(ctx, hx - 20, hy - 50, panelW, panelH, 28, withAlpha(ACCENT, 0.3 + glow * 0.3), 3, { alpha: hessAlpha });
    ctx.restore();
  }

  // Step comparison chips at the bottom
  const chipAlpha = segEase(beat.local, 0.8, 1.3, easeOut);
  if (chipAlpha > 0) {
    ctx.save();
    ctx.globalAlpha *= chipAlpha;
    const cy2 = Math.min(top + 660, 1290);
    pill(ctx, 'GD · 8 steps', 220, cy2, {
      bg: soft(GD_COL, 0.88), fg: shade(GD_COL, -0.2), size: 28, padX: 22, padY: 14, align: 'center',
    });
    pill(ctx, 'Momentum · 6 steps', 540, cy2, {
      bg: soft(MOM_COL, 0.88), fg: shade(MOM_COL, -0.2), size: 28, padX: 22, padY: 14, align: 'center',
    });
    pill(ctx, 'Newton · 2 steps', 860, cy2, {
      bg: soft(NEWTON_COL, 0.88), fg: shade(NEWTON_COL, -0.2), size: 28, padX: 22, padY: 14, align: 'center',
      stroke: withAlpha(NEWTON_COL, 0.4), strokeWidth: 3,
      shadow: { color: withAlpha(NEWTON_COL, 0.2), blur: 20, y: 8 },
    });
    ctx.restore();
  }
}

// ── Beat: recap ────────────────────────────────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 25, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big two-line rule
  const y0 = 480;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'Know the slope,', 0, 0, {
    size: 92, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -2,
  });
  text(ctx, 'you crawl.', 0, 110, {
    size: 92, weight: 800, family: 'display', color: GD_COL, align: 'center', letterSpacing: -2,
  });
  ctx.restore();

  const y1 = 720;
  const enter2 = segEase(beat.local, 0.3, 0.9, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter2;
  ctx.translate(540, y1 + (1 - enter2) * 30);
  text(ctx, 'Know the curvature,', 0, 0, {
    size: 92, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -2,
  });
  text(ctx, 'you leap.', 0, 110, {
    size: 92, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -2,
  });
  // Accent underline sweep
  fillRound(ctx, -200, 150, 400 * segEase(beat.local, 0.5, 1.1, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // Formula card
  const fP = segEase(beat.local, 0.7, 1.3, easeOut);
  if (fP > 0) {
    ctx.save();
    ctx.globalAlpha *= fP;
    const fy = 1020;
    fillRound(ctx, 152, fy, 776, 120, 28, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
    });
    text(ctx, 'θ ⁺ = θ − H⁻¹ ∇f', 540, fy + 60, {
      size: 52, weight: 700, family: 'mono', color: PALETTE.ink, align: 'center', baseline: 'middle',
    });
    ctx.restore();
  }

  // Supporting chips (stacked vertically)
  const chips = [
    { label: 'second-order method', col: ACCENT },
    { label: 'Hessian rescales each axis', col: PALETTE.amber },
    { label: 'fast near quadratic minima', col: PALETTE.teal },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 1.0 + i * 0.18, 1.5 + i * 0.18, easeOut);
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha *= a;
    pill(ctx, chip.label, 540, 1180 + i * 70, {
      bg: soft(chip.col, 0.88), fg: shade(chip.col, -0.15),
      size: 28, padX: 26, padY: 14, align: 'center',
    });
    ctx.restore();
  });

  ctx.restore();
}

// ── Scene definition ───────────────────────────────────────────────────────────

export default defineVideo({
  id: 17,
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
