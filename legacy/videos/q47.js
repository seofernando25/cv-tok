// Q47 · Stereo, Geometry & Flow — MoGe depth reprojection assumes a static scene.
// Visual arc: image → 3D point cloud → camera moves → static flow matches → pedestrian breaks it.

import {
  defineVideo, PALETTE, color, soft, shade, withAlpha, mix, clamp, lerp, seg, segEase,
  easeInOut, easeOut, easeOutBack, pop, rng,
  text, wrapText, pill, fillRound, circle, line, arrow, flow, polyline,
  choiceCard, answerBanner, questionCard, makePlot, View3D, drawCheck, drawCross,
} from '../lib/kit.js';

const ACCENT = PALETTE.emerald;
const MOVER = PALETTE.coral;
const WARN = PALETTE.red;
const OK = PALETTE.green;

// ── Scene data (precomputed, deterministic) ─────────────────────────────────

const TREES = [
  { x: -2.2, z: -1.5, h: 1.6, w: 0.5 },
  { x: -1.4, z: -2.2, h: 1.2, w: 0.4 },
  { x: 2.0, z: -1.8, h: 1.8, w: 0.55 },
  { x: 2.6, z: -0.8, h: 1.0, w: 0.35 },
  { x: -2.5, z: 0.5, h: 1.4, w: 0.45 },
];

const PED_START = { x: 0.0, z: 1.0 };
const PED_END = { x: 1.6, z: 1.0 };

const CAM_A = { x: -0.5, y: 1.8, z: 3.5 };
const CAM_B = { x: 0.5, y: 1.8, z: 3.5 };

const rand = rng(4747);
const GROUND_PTS = Array.from({ length: 18 }, () => ({
  x: -3 + rand() * 6,
  z: -3 + rand() * 6,
}));

// ── Helpers ─────────────────────────────────────────────────────────────────

function drawPedestrian(ctx, v, x, z, { alpha = 1, hot = 0 } = {}) {
  const bodyCol = hot > 0.5 ? MOVER : soft(MOVER, 0.25);
  v.box(ctx, {
    x, y: 0.45, z, w: 0.28, h: 0.9, d: 0.22,
    fill: bodyCol, stroke: withAlpha(MOVER, 0.7), strokeWidth: 2.5, alpha,
  });
  const head = v.project([x, 1.08, z]);
  if (head.visible) {
    circle(ctx, head.x, head.y, Math.max(3, 13 * head.k), {
      fill: bodyCol, stroke: withAlpha(MOVER, 0.7), width: 2, alpha,
    });
  }
}

function drawCameraIcon(ctx, v, pos, alpha = 1) {
  v.box(ctx, { x: pos.x, y: pos.y, z: pos.z, w: 0.35, h: 0.25, d: 0.5, fill: PALETTE.ink, alpha: alpha * 0.92 });
  const lens = v.project([pos.x, pos.y, pos.z + 0.28]);
  if (lens.visible) {
    circle(ctx, lens.x, lens.y, Math.max(2, 9 * lens.k), { fill: ACCENT, stroke: PALETTE.white, width: 2, alpha });
  }
}

// ── Hook ────────────────────────────────────────────────────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 280, w: 936, text: env.entry.question, accent: ACCENT, size: 40, p: appear,
    kicker: 'THE QUESTION · Q47',
  });

  // Teaser strip: MoGe depth → camera motion → pedestrian with pulsing "?"
  const cy = card.y + card.h + 80;
  const reveal = segEase(beat.local, 0.5, 1.3, easeOut);
  ctx.save();
  ctx.globalAlpha *= reveal;

  const baseY = cy + 130;

  // MoGe depth card (left) — a mini image lifting into 3D
  const camX = 200;
  const mogeP = segEase(beat.local, 0.6, 1.2, easeOut);
  ctx.save();
  ctx.globalAlpha *= mogeP;
  // Mini image frame with depth gradient
  fillRound(ctx, camX - 75, baseY - 70, 150, 110, 20, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.08)', blur: 20, y: 8 },
  });
  // Depth gradient bars inside (near=bright, far=dim)
  for (let i = 0; i < 5; i++) {
    const bh = 20 + i * 14;
    fillRound(ctx, camX - 58 + i * 26, baseY + 28 - bh, 20, bh, 6, soft(ACCENT, 0.3 + i * 0.12), {});
  }
  text(ctx, 'MoGe depth', camX, baseY + 72, { size: 28, weight: 700, family: 'body', color: ACCENT, align: 'center' });
  ctx.restore();

  // Motion arrow (middle)
  const arrP = segEase(beat.local, 0.9, 1.5, easeOut);
  arrow(ctx, camX + 100, baseY - 15, 560, baseY - 15, { color: ACCENT, width: 7, head: 26, progress: arrP });
  text(ctx, 'known camera motion', 390, baseY - 58, { size: 28, weight: 700, family: 'mono', color: ACCENT, align: 'center', alpha: arrP });

  // Pedestrian (right) with pulsing "?"
  const pedX = 850;
  const pedP = segEase(beat.local, 1.1, 1.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= pedP;
  fillRound(ctx, pedX - 26, baseY - 20, 52, 100, 16, MOVER, {});
  circle(ctx, pedX, baseY - 52, 28, { fill: MOVER });
  const qPulse = 0.5 + 0.5 * Math.sin(t * 4);
  text(ctx, '?', pedX, baseY - 130 - qPulse * 12, { size: 96, weight: 800, family: 'display', color: WARN, align: 'center' });
  text(ctx, 'mover', pedX, baseY + 112, { size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center' });
  ctx.restore();

  ctx.restore();
}

// ── See: 3D point cloud → camera moves → static flow matches → mover breaks ─

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;

  pill(ctx, 'PICTURE IT · MoGe + REPROJECTION', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 22, padY: 12, letterSpacing: 1.2,
    alpha: segEase(beat.local, 0, 0.5, easeOut),
  });

  const v = new View3D({
    cx: 540, cy: 820, scale: 115,
    yaw: -0.5 + Math.sin(t * 0.3) * 0.05,
    pitch: 0.52, dist: 11,
  });

  // Phase timings (normalized within the beat)
  const liftP = segEase(p, 0.0, 0.28, easeOut);    // unprojection: points rise into 3D
  const camP = segEase(p, 0.28, 0.52, easeInOut);   // camera slides along known motion
  const flowP = segEase(p, 0.52, 0.76, easeOut);    // green flow arrows on static points
  const moverP = segEase(p, 0.78, 1.0, easeInOut);  // pedestrian steps sideways

  // Ground grid
  v.grid(ctx, { plane: 'xz', at: 0, a: [-3.5, 3.5], b: [-3.5, 3.5], step: 0.7, color: PALETTE.ink, alpha: 0.07, width: 2 });

  // Ground cloud points — lift from below (image plane) up to the ground
  GROUND_PTS.forEach((pt, i) => {
    const delay = i * 0.008;
    const lp = segEase(p, delay, 0.28 + delay, easeOut);
    if (lp <= 0) return;
    const y = lerp(-0.6, 0.06, lp);
    v.point(ctx, [pt.x, y, pt.z], { r: 5, color: withAlpha(ACCENT, 0.45), alpha: lp * 0.8 });
  });

  // Trees — grow from ground up
  TREES.forEach((tree, i) => {
    const delay = 0.04 + i * 0.025;
    const tp = segEase(p, delay, 0.3 + delay, easeOut);
    if (tp <= 0.01) return;
    const h = tree.h * tp;
    v.box(ctx, {
      x: tree.x, y: h / 2, z: tree.z,
      w: tree.w, h, d: tree.w,
      fill: soft(ACCENT, 0.5), stroke: withAlpha(ACCENT, 0.35), strokeWidth: 2,
      alpha: tp,
    });
  });

  // Pedestrian — appears during lift, slides sideways during moverP
  const pedAppear = segEase(p, 0.08, 0.32, easeOut);
  const pedX = lerp(PED_START.x, PED_END.x, moverP);
  if (pedAppear > 0) {
    drawPedestrian(ctx, v, pedX, PED_START.z, { alpha: pedAppear, hot: moverP });
  }

  // Camera motion path (dashed) + camera icon
  const camX = lerp(CAM_A.x, CAM_B.x, camP);
  const camPos = { x: camX, y: CAM_A.y, z: CAM_A.z };
  if (camP > 0.02 && camP < 0.98) {
    v.line(ctx, [CAM_A.x, CAM_A.y, CAM_A.z], [CAM_B.x, CAM_B.y, CAM_B.z], {
      color: ACCENT, width: 3, dash: [8, 8], alpha: 0.35,
    });
  }
  const camAppear = segEase(p, 0.2, 0.4, easeOut);
  if (camAppear > 0) drawCameraIcon(ctx, v, camPos, camAppear);

  // Green flow arrows on static tree tops (reprojection matches for static scene)
  if (flowP > 0) {
    TREES.forEach((tree) => {
      const top = [tree.x, tree.h + 0.15, tree.z];
      // Camera moved +x, so static points appear to flow -x (parallax)
      const end = [tree.x - 0.45, tree.h + 0.15, tree.z];
      v.arrow(ctx, top, end, {
        color: OK, width: 4, head: 14, alpha: flowP * 0.85, progress: flowP,
      });
    });
  }

  // Pedestrian breaks it: red arrow showing the missed independent motion
  if (moverP > 0.1) {
    const wrongP = segEase(p, 0.76, 0.92, easeOut);
    const pedTop = [pedX, 1.3, PED_START.z];
    // Reprojection predicts -x flow (same as static), but pedestrian moved +x
    // Draw the ACTUAL motion in red — this is what reprojection misses
    const actualEnd = [pedX + 1.0, 1.3, PED_START.z];
    v.arrow(ctx, pedTop, actualEnd, {
      color: WARN, width: 6, head: 20, alpha: wrongP, progress: wrongP,
    });
  }

  // Fixed-position callout pills below the 3D scene (no overlap with geometry)
  const calloutY = 1080;
  if (flowP > 0.3) {
    pill(ctx, 'static points: flow matches', 300, calloutY, {
      bg: soft(OK, 0.88), fg: shade(OK, -0.2), size: 26, padX: 20, padY: 12,
      align: 'center', alpha: segEase(p, 0.55, 0.75, easeOut),
    });
  }
  if (moverP > 0.15) {
    pill(ctx, 'mover: flow is wrong', 780, calloutY, {
      bg: soft(WARN, 0.88), fg: PALETTE.redInk, size: 26, padX: 20, padY: 12,
      align: 'center', alpha: segEase(p, 0.78, 0.92, easeOut),
      stroke: withAlpha(WARN, 0.3), strokeWidth: 2,
    });
  }

  // Residual bar at the bottom
  const residualY = 1210;
  const barAppear = segEase(p, 0.5, 0.7, easeOut);
  if (barAppear > 0) {
    ctx.save();
    ctx.globalAlpha *= barAppear;
    text(ctx, 'reprojection residual', 72, residualY - 14, {
      size: 26, weight: 700, family: 'body', color: PALETTE.inkSoft,
    });
    fillRound(ctx, 72, residualY, 936, 34, 17, withAlpha(PALETTE.ink, 0.08), {});
    const fillW = 936 * (0.08 + 0.87 * moverP);
    const barCol = moverP > 0.3 ? WARN : OK;
    fillRound(ctx, 72, residualY, Math.max(34, fillW), 34, 17, barCol, {});
    if (moverP > 0.5) {
      text(ctx, 'spike!', 72 + fillW + 20, residualY + 17, {
        size: 26, weight: 800, family: 'mono', color: WARN, baseline: 'middle',
        alpha: segEase(p, 0.85, 1.0, easeOut),
      });
    }
    ctx.restore();
  }
}

// ── Test: options with traps ruled out ──────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'WHICH LIMITATION IS THE KEY ONE?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    A: 'static scenes are exactly where it works',
    C: 'MoGe predicts focal length from one view',
    D: 'monocular — no stereo rig needed',
  };

  let y = 310;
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
      fillRound(ctx, 72, noteY, 936, 40, 20, withAlpha(PALETTE.redSoft, 0.92), {
        stroke: withAlpha(PALETTE.red, 0.2), strokeWidth: 2,
      });
      text(ctx, `✕  ${traps[opt.letter]}`, 540, noteY + 21, {
        size: 24, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 46;
    }
    y += card.h + 16;
  });
}

// ── Why: answer banner + clean 2D diagram of the failure ────────────────────

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optB = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.5, easeOut);

  const card = choiceCard(ctx, {
    x: 72, y: 232, w: 936, letter: optB.letter, text: optB.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });

  const banner = answerBanner(ctx, {
    x: 72, y: 232 + card.h + 16, w: 936, letter: optB.letter,
    text: 'Reprojection captures ego-motion only. Independently moving objects break it.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 30,
  });

  // 2D diagram card: camera motion vs pedestrian motion
  const diagY = 232 + card.h + 16 + banner.h + 30;
  const diagAppear = segEase(beat.local, 0.5, 1.1, easeOut);
  const moverP = segEase(beat.local, 0.9, 1.6, easeInOut);

  ctx.save();
  ctx.globalAlpha *= diagAppear;

  const dx = 72, dy = diagY, dw = 936, dh = 420;
  fillRound(ctx, dx, dy, dw, dh, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.15), strokeWidth: 2,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 24, y: 10 },
  });

  const midY = dy + dh / 2 + 30;

  // Camera (left) with motion arrow
  const camX = dx + 130;
  fillRound(ctx, camX - 48, midY - 36, 96, 72, 16, PALETTE.ink, {});
  circle(ctx, camX, midY, 22, { fill: ACCENT, stroke: PALETTE.white, width: 3 });
  circle(ctx, camX, midY, 9, { fill: PALETTE.ink });
  text(ctx, 'camera', camX, midY + 70, { size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center' });

  // Camera motion arrow (known ego-motion)
  const camArrP = segEase(beat.local, 0.7, 1.2, easeOut);
  arrow(ctx, camX + 65, midY, camX + 210, midY, { color: ACCENT, width: 6, head: 22, progress: camArrP });
  text(ctx, 'known motion', camX + 138, midY - 40, {
    size: 28, weight: 700, family: 'mono', color: ACCENT, align: 'center', alpha: camArrP,
  });

  // Pedestrian (center-right)
  const pedX = dx + 620;
  const pedSlide = moverP * 60;
  fillRound(ctx, pedX - 20 + pedSlide, midY - 10, 40, 80, 14, MOVER, {});
  circle(ctx, pedX + pedSlide, midY - 38, 22, { fill: MOVER });
  text(ctx, 'pedestrian', pedX + pedSlide, midY + 100, { size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center' });

  // Predicted flow arrow (green, dashed, pointing LEFT — what reprojection wrongly predicts)
  const predP = segEase(beat.local, 1.0, 1.5, easeOut);
  if (predP > 0) {
    const predLabelX = pedX + pedSlide - 210;
    text(ctx, 'reprojection predicts', predLabelX, midY - 110, {
      size: 28, weight: 700, family: 'mono', color: shade(OK, -0.1), align: 'center', alpha: predP,
    });
    arrow(ctx, pedX + pedSlide - 50, midY - 64, pedX + pedSlide - 240, midY - 64, {
      color: withAlpha(OK, 0.6), width: 5, head: 18, dash: [8, 6], progress: predP,
    });
  }

  // Actual motion arrow (red, solid, pointing RIGHT — the independent motion reprojection misses)
  const actP = segEase(beat.local, 1.2, 1.7, easeOut);
  if (actP > 0) {
    const actLabelX = pedX + pedSlide + 170;
    text(ctx, 'actual motion', actLabelX, midY - 110, {
      size: 28, weight: 800, family: 'mono', color: WARN, align: 'center', alpha: actP,
    });
    arrow(ctx, pedX + pedSlide + 50, midY - 64, pedX + pedSlide + 200, midY - 64, {
      color: WARN, width: 7, head: 22, progress: actP,
    });
  }

  ctx.restore();

  // Residual bar below the diagram
  const resY = diagY + dh + 36;
  const resAppear = segEase(beat.local, 0.8, 1.2, easeOut);
  if (resAppear > 0) {
    ctx.save();
    ctx.globalAlpha *= resAppear;
    text(ctx, 'reprojection residual', 72, resY - 16, {
      size: 28, weight: 700, family: 'body', color: PALETTE.inkSoft,
    });
    fillRound(ctx, 72, resY, 936, 40, 20, withAlpha(PALETTE.ink, 0.08), {});
    const fillW = 936 * (0.08 + 0.87 * moverP);
    fillRound(ctx, 72, resY, Math.max(40, fillW), 40, 20, moverP > 0.3 ? WARN : OK, {});
    ctx.restore();
  }

  // Tag pill
  const tagP = pop(beat.local, 1.6, 0.5);
  if (tagP > 0) {
    pill(ctx, 'static-scene assumption', 540, resY + 72, {
      bg: soft(WARN, 0.88), fg: PALETTE.redInk, size: 32, padX: 32, padY: 16,
      align: 'center', alpha: tagP,
    });
  }
}

// ── Recap: big takeaway + rule + chips ──────────────────────────────────────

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
  text(ctx, 'Static scene', 0, 0, {
    size: 104, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -3,
  });
  text(ctx, 'assumption', 0, 124, {
    size: 104, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -3,
  });
  fillRound(ctx, -260, 164, 520 * segEase(beat.local, 0.3, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // Rule card
  const fP = segEase(beat.local, 0.5, 1.1, easeOut);
  ctx.save();
  ctx.globalAlpha *= fP;
  const fy = 780;
  fillRound(ctx, 152, fy, 776, 120, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.2), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
  });
  text(ctx, 'reprojection flow = ego-motion only', 540, fy + 60, {
    size: 38, weight: 700, family: 'mono', color: PALETTE.ink, align: 'center', baseline: 'middle',
  });
  ctx.restore();

  // Supporting chips
  const chips = [
    { label: 'independent movers break it', col: MOVER, dark: false },
    { label: 'MoGe predicts depth + focal length', col: ACCENT, dark: false },
    { label: 'camera motion is not object motion', col: PALETTE.ink, dark: true },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.8 + i * 0.18, 1.3 + i * 0.18, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 960 + i * 76, {
      bg: chip.dark ? chip.col : soft(chip.col, 0.88),
      fg: chip.dark ? PALETTE.paper : shade(chip.col, -0.15),
      size: 28, padX: 26, padY: 15, align: 'center', alpha: a,
    });
  });

  ctx.restore();
}

// ── Scene definition ────────────────────────────────────────────────────────

export default defineVideo({
  id: 47,
  accent: 'emerald',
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
