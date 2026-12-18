// Q44 · Stereo, Geometry & Flow — disparity d = x_L − x_R is inversely proportional to depth Z.
// Visual arc: blink-test hook → 3D stereo rig with rays + image strips → trap options →
// answer A + Z vs d curve → recap formula "Z = b·f / d".

import {
  defineVideo, PALETTE, soft, shade, withAlpha, clamp, lerp, segEase,
  easeInOut, easeOut, pop,
  text, pill, fillRound, circle, line, arrow,
  choiceCard, answerBanner, questionCard, makePlot, View3D,
} from '../lib/kit.js';

const ACCENT = PALETTE.emerald;
const NEAR = PALETTE.coral;   // near scene point
const FAR = PALETTE.teal;     // far scene point

// ── Stereo rig world constants ────────────────────────────────────────────────
// View3D world: x right, y up, z toward viewer. Cameras sit at high z (near viewer),
// looking into −z. Image planes sit between cameras and scene.
const CAM_L = [-1.3, 0, 2.0];
const CAM_R = [1.3, 0, 2.0];
const PLANE_Z = 1.3;           // image planes at this world z
const PLANE_HW = 0.85;         // image plane half-width (x)
const PLANE_HH = 0.62;         // image plane half-height (y)
const NEAR_PT = [0, 0.5, 0.2]; // coral sphere, close
const FAR_PT = [0, 0.3, -2.5]; // teal sphere, far
const BASELINE = CAM_R[0] - CAM_L[0]; // 2.6
const FOCAL = CAM_L[2] - PLANE_Z;     // 0.7

// Project a world point onto a camera's image plane (z = planeZ).
function projectToPlane(cam, pt, planeZ) {
  const t = (cam[2] - planeZ) / (cam[2] - pt[2]);
  return [
    cam[0] + t * (pt[0] - cam[0]),
    cam[1] + t * (pt[1] - cam[1]),
    planeZ,
  ];
}

// Image x-coordinate relative to the camera's principal point.
function imageX(cam, pt, planeZ) {
  return projectToPlane(cam, pt, planeZ)[0] - cam[0];
}

// Precomputed projections and disparities.
const NEAR_L = projectToPlane(CAM_L, NEAR_PT, PLANE_Z);
const NEAR_R = projectToPlane(CAM_R, NEAR_PT, PLANE_Z);
const FAR_L = projectToPlane(CAM_L, FAR_PT, PLANE_Z);
const FAR_R = projectToPlane(CAM_R, FAR_PT, PLANE_Z);

const XL_NEAR = imageX(CAM_L, NEAR_PT, PLANE_Z); // +0.506
const XR_NEAR = imageX(CAM_R, NEAR_PT, PLANE_Z); // −0.506
const XL_FAR = imageX(CAM_L, FAR_PT, PLANE_Z);   // +0.202
const XR_FAR = imageX(CAM_R, FAR_PT, PLANE_Z);   // −0.202
const D_NEAR = XL_NEAR - XR_NEAR; // ≈ 1.01
const D_FAR = XL_FAR - XR_FAR;    // ≈ 0.40

// Depth of each point from the camera plane (along optical axis).
const Z_NEAR = CAM_L[2] - NEAR_PT[2]; // 1.8
const Z_FAR = CAM_L[2] - FAR_PT[2];   // 4.5
const BF = BASELINE * FOCAL;          // 1.82

// Image-plane corner helpers for frustum drawing.
function planeCorners(cx) {
  return [
    [cx - PLANE_HW, -PLANE_HH, PLANE_Z],
    [cx + PLANE_HW, -PLANE_HH, PLANE_Z],
    [cx + PLANE_HW, PLANE_HH, PLANE_Z],
    [cx - PLANE_HW, PLANE_HH, PLANE_Z],
  ];
}
const CORNERS_L = planeCorners(CAM_L[0]);
const CORNERS_R = planeCorners(CAM_R[0]);

// ── Shared 3D rig drawing ─────────────────────────────────────────────────────

function drawFrustum(ctx, v, cam, corners, col, alpha) {
  v.path(ctx, [...corners, corners[0]], { color: col, width: 2.5, alpha: alpha * 0.55 });
  for (const c of corners) {
    v.line(ctx, cam, c, { color: col, width: 2, alpha: alpha * 0.35, dash: [5, 7] });
  }
  // Camera body: a small filled box at the apex
  v.box(ctx, { x: cam[0], y: cam[1], z: cam[2], w: 0.22, h: 0.22, d: 0.3, fill: col, alpha: alpha * 0.9, shade: true });
}

function drawImagePlane(ctx, v, corners, col, alpha) {
  v.poly(ctx, corners, { fill: withAlpha(col, 0.08), stroke: withAlpha(col, 0.35), width: 2.5, alpha });
}

function drawRay(ctx, v, cam, planePt, scenePt, col, alpha, width) {
  v.line(ctx, cam, scenePt, { color: col, width, alpha: alpha * 0.85 });
  v.point(ctx, planePt, { r: 9, color: col, stroke: PALETTE.white, strokeWidth: 3, alpha });
}

function drawScenePoint(ctx, v, pt, col, alpha, label, labelSide = 1) {
  const P = v.project(pt);
  if (!P.visible) return;
  const r = 22 * P.k;
  circle(ctx, P.x, P.y, r * 1.6, { fill: withAlpha(col, 0.15 * alpha) });
  circle(ctx, P.x, P.y, r * 1.25, { fill: withAlpha(col, 0.25 * alpha) });
  circle(ctx, P.x, P.y, r, { fill: col, stroke: PALETTE.white, width: 3, alpha });
  if (label) {
    text(ctx, label, P.x + labelSide * (r + 16), P.y - 4, {
      size: 28, weight: 800, family: 'display', color: col,
      align: labelSide > 0 ? 'left' : 'right', baseline: 'middle', alpha,
    });
  }
}

// ── HOOK: the blink test ──────────────────────────────────────────────────────
// One comparison card with two rows. Near finger: two positions far apart.
// Far wall: two positions close together. The contrast IS the answer.

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 280, w: 936, text: env.entry.question, accent: ACCENT, size: 46, p: appear,
    kicker: 'THE QUESTION · Q44',
  });

  const top = card.y + card.h + 50;
  const reveal = segEase(beat.local, 0.5, 1.2, easeOut);
  const shift = segEase(beat.local, 1.0, 1.8, easeInOut);

  ctx.save();
  ctx.globalAlpha *= reveal;

  // Comparison card
  const cardX = 72, cardW = 936, cardH = 460;
  fillRound(ctx, cardX, top, cardW, cardH, 32, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.16), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 28, y: 12 },
  });

  pill(ctx, 'BLINK TEST · LEFT EYE vs RIGHT EYE', cardX + cardW / 2, top + 20, {
    bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15), size: 26, padX: 22, padY: 11,
    align: 'center', letterSpacing: 1.2,
  });

  // Row geometry
  const rowLabelW = 200;
  const trackX = cardX + rowLabelW + 20;
  const trackW = cardW - rowLabelW - 80;
  const nearRowY = top + 175;
  const farRowY = top + 355;

  // ── Near finger row ──
  const nearA = segEase(beat.local, 0.6, 1.1, easeOut);
  ctx.save();
  ctx.globalAlpha *= nearA;
  text(ctx, 'NEAR', trackX - 20, nearRowY - 30, {
    size: 30, weight: 800, family: 'display', color: NEAR, align: 'right',
  });
  text(ctx, 'finger', trackX - 20, nearRowY + 4, {
    size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'right',
  });

  // Track line
  line(ctx, trackX, nearRowY, trackX + trackW, nearRowY, { color: PALETTE.hairline, width: 3 });

  // Two finger positions: left-eye view and right-eye view, far apart
  const fingerLX = trackX + trackW * 0.22;
  const fingerRX = trackX + trackW * 0.78;
  const fingerR = 30;

  // Ghost trail showing the jump
  if (shift > 0) {
    const ghostX = lerp(fingerLX, fingerRX, shift);
    circle(ctx, ghostX, nearRowY, fingerR, { stroke: withAlpha(NEAR, 0.25), width: 3, dash: [6, 8] });
  }

  // Left-eye position (solid) and right-eye position (solid)
  circle(ctx, fingerLX, nearRowY, fingerR * 1.25, { fill: withAlpha(NEAR, 0.12) });
  circle(ctx, fingerLX, nearRowY, fingerR, { fill: NEAR, stroke: PALETTE.white, width: 3 });
  circle(ctx, fingerRX, nearRowY, fingerR * 1.25, { fill: withAlpha(NEAR, 0.12) });
  circle(ctx, fingerRX, nearRowY, fingerR, { fill: NEAR, stroke: PALETTE.white, width: 3 });

  text(ctx, 'left eye', fingerLX, nearRowY + fingerR + 30, {
    size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center',
  });
  text(ctx, 'right eye', fingerRX, nearRowY + fingerR + 30, {
    size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center',
  });

  // Big shift arrow between the two positions
  const arrA = segEase(beat.local, 1.2, 1.7, easeOut);
  if (arrA > 0) {
    ctx.save();
    ctx.globalAlpha *= arrA;
    const arrY = nearRowY - fingerR - 24;
    arrow(ctx, fingerLX, arrY, fingerRX, arrY, { color: NEAR, width: 5, head: 18, doubleHead: true });
    text(ctx, 'BIG shift', (fingerLX + fingerRX) / 2, arrY - 18, {
      size: 30, weight: 800, family: 'display', color: NEAR, align: 'center',
    });
    ctx.restore();
  }
  ctx.restore();

  // ── Far wall row ──
  const farA = segEase(beat.local, 0.8, 1.3, easeOut);
  ctx.save();
  ctx.globalAlpha *= farA;
  text(ctx, 'FAR', trackX - 20, farRowY - 30, {
    size: 30, weight: 800, family: 'display', color: FAR, align: 'right',
  });
  text(ctx, 'wall', trackX - 20, farRowY + 4, {
    size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'right',
  });

  line(ctx, trackX, farRowY, trackX + trackW, farRowY, { color: PALETTE.hairline, width: 3 });

  // Two wall positions: nearly the same spot
  const wallLX = trackX + trackW * 0.47;
  const wallRX = trackX + trackW * 0.53;
  const wallW = 80, wallH = 30;

  fillRound(ctx, wallLX - wallW / 2, farRowY - wallH / 2, wallW, wallH, 8, soft(FAR, 0.55), {
    stroke: withAlpha(FAR, 0.5), strokeWidth: 2.5,
  });
  fillRound(ctx, wallRX - wallW / 2, farRowY - wallH / 2, wallW, wallH, 8, soft(FAR, 0.55), {
    stroke: withAlpha(FAR, 0.5), strokeWidth: 2.5,
  });

  // Single label since the two positions nearly coincide
  text(ctx, 'same spot in both eyes', (wallLX + wallRX) / 2, farRowY + wallH / 2 + 30, {
    size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center',
  });

  // Tiny shift arrow
  const arr2A = segEase(beat.local, 1.4, 1.9, easeOut);
  if (arr2A > 0) {
    ctx.save();
    ctx.globalAlpha *= arr2A;
    const arrY = farRowY - wallH / 2 - 24;
    arrow(ctx, wallLX, arrY, wallRX, arrY, { color: FAR, width: 5, head: 14, doubleHead: true });
    text(ctx, 'tiny shift', (wallLX + wallRX) / 2, arrY - 18, {
      size: 26, weight: 700, family: 'display', color: FAR, align: 'center',
    });
    ctx.restore();
  }
  ctx.restore();

  ctx.restore();
}

// ── SEE: 3D stereo rig + image strips ─────────────────────────────────────────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const intro = segEase(beat.local, 0, 0.6, easeOut);

  pill(ctx, 'PICTURE IT · THE STEREO RIG', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12,
    alpha: intro, letterSpacing: 1.2,
  });

  // ── 3D scene ──
  const v = new View3D({
    cx: 540, cy: 560, scale: 155,
    yaw: -0.32 + Math.sin(t * 0.3) * 0.06,
    pitch: 0.52, dist: 11,
  });

  const rigA = segEase(beat.local, 0.1, 0.7, easeOut);
  const rayA = segEase(beat.local, 0.5, 1.2, easeOut);
  const dotA = segEase(beat.local, 0.9, 1.5, easeOut);

  ctx.save();
  ctx.globalAlpha *= rigA;

  v.grid(ctx, { plane: 'xz', at: -0.01, a: [-1.8, 2.4], b: [-2.8, 2.4], step: 0.6, color: PALETTE.ink, alpha: 0.06, width: 2 });

  drawImagePlane(ctx, v, CORNERS_L, ACCENT, rigA * 0.9);
  drawImagePlane(ctx, v, CORNERS_R, ACCENT, rigA * 0.9);

  drawFrustum(ctx, v, CAM_L, CORNERS_L, PALETTE.inkSoft, rigA);
  drawFrustum(ctx, v, CAM_R, CORNERS_R, PALETTE.inkSoft, rigA);

  ctx.restore();

  // Rays
  ctx.save();
  ctx.globalAlpha *= rayA;
  drawRay(ctx, v, CAM_L, FAR_L, FAR_PT, FAR, rayA * 0.7, 2.5);
  drawRay(ctx, v, CAM_R, FAR_R, FAR_PT, FAR, rayA * 0.7, 2.5);
  drawRay(ctx, v, CAM_L, NEAR_L, NEAR_PT, NEAR, rayA, 4);
  drawRay(ctx, v, CAM_R, NEAR_R, NEAR_PT, NEAR, rayA, 4);
  ctx.restore();

  // Scene points
  ctx.save();
  ctx.globalAlpha *= dotA;
  drawScenePoint(ctx, v, FAR_PT, FAR, dotA, 'far', 1);
  drawScenePoint(ctx, v, NEAR_PT, NEAR, dotA, 'near', -1);
  ctx.restore();

  // Labels
  ctx.save();
  ctx.globalAlpha *= rigA;
  const cl = v.project(CAM_L);
  const cr = v.project(CAM_R);
  if (cl.visible) {
    text(ctx, 'L', cl.x - 36, cl.y + 24, { size: 30, weight: 800, family: 'display', color: PALETTE.ink, align: 'right', baseline: 'middle' });
  }
  if (cr.visible) {
    text(ctx, 'R', cr.x + 36, cr.y + 24, { size: 30, weight: 800, family: 'display', color: PALETTE.ink, align: 'left', baseline: 'middle' });
  }
  const bl = v.project([CAM_L[0], -0.62, CAM_L[2]]);
  const br = v.project([CAM_R[0], -0.62, CAM_R[2]]);
  if (bl.visible && br.visible) {
    line(ctx, bl.x, bl.y, br.x, br.y, { color: PALETTE.inkSoft, width: 3, dash: [8, 6], alpha: 0.6 });
    line(ctx, bl.x, bl.y - 8, bl.x, bl.y + 8, { color: PALETTE.inkSoft, width: 3, alpha: 0.6 });
    line(ctx, br.x, br.y - 8, br.x, br.y + 8, { color: PALETTE.inkSoft, width: 3, alpha: 0.6 });
    text(ctx, 'baseline b', (bl.x + br.x) / 2, (bl.y + br.y) / 2 + 34, {
      size: 26, weight: 700, family: 'mono', color: PALETTE.inkSoft, align: 'center',
    });
  }
  ctx.restore();

  // ── Image strips ──
  const stripA = segEase(beat.local, 1.2, 1.8, easeOut);
  if (stripA > 0) {
    drawImageStrips(ctx, t, env, beat, stripA);
  }
}

function drawImageStrips(ctx, t, env, beat, alpha) {
  const stripX = 120;
  const stripW = 840;
  const stripH = 64;
  const topY = 920;
  const botY = 1090;
  const axisPad = 60;

  const mapX = (ix) => stripX + axisPad + ((ix + 0.8) / 1.6) * (stripW - axisPad * 2);

  ctx.save();
  ctx.globalAlpha *= alpha;

  // Left image strip
  fillRound(ctx, stripX, topY, stripW, stripH, 18, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.2), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 20, y: 8 },
  });
  pill(ctx, 'LEFT IMAGE', stripX + 16, topY + 11, {
    bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15), size: 26, padX: 16, padY: 8, letterSpacing: 1,
  });
  line(ctx, mapX(0), topY + 6, mapX(0), topY + stripH - 6, { color: PALETTE.hairline, width: 2, dash: [4, 6] });
  circle(ctx, mapX(XL_FAR), topY + stripH / 2, 13, { fill: FAR, stroke: PALETTE.white, width: 3 });
  circle(ctx, mapX(XL_NEAR), topY + stripH / 2, 15, { fill: NEAR, stroke: PALETTE.white, width: 3 });

  // Right image strip
  fillRound(ctx, stripX, botY, stripW, stripH, 18, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.2), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 20, y: 8 },
  });
  pill(ctx, 'RIGHT IMAGE', stripX + stripW - 16, botY + 11, {
    bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15), size: 26, padX: 16, padY: 8, letterSpacing: 1, align: 'right',
  });
  line(ctx, mapX(0), botY + 6, mapX(0), botY + stripH - 6, { color: PALETTE.hairline, width: 2, dash: [4, 6] });
  circle(ctx, mapX(XR_FAR), botY + stripH / 2, 13, { fill: FAR, stroke: PALETTE.white, width: 3 });
  circle(ctx, mapX(XR_NEAR), botY + stripH / 2, 15, { fill: NEAR, stroke: PALETTE.white, width: 3 });

  // Connectors + disparity brackets
  const connA = segEase(beat.local, 1.6, 2.2, easeOut);
  if (connA > 0) {
    ctx.save();
    ctx.globalAlpha *= connA;

    const midY = (topY + stripH + botY) / 2;

    // Vertical dashed connectors
    line(ctx, mapX(XL_NEAR), topY + stripH, mapX(XL_NEAR), midY - 8, { color: withAlpha(NEAR, 0.4), width: 2.5, dash: [5, 6] });
    line(ctx, mapX(XR_NEAR), midY + 8, mapX(XR_NEAR), botY, { color: withAlpha(NEAR, 0.4), width: 2.5, dash: [5, 6] });
    line(ctx, mapX(XL_FAR), topY + stripH, mapX(XL_FAR), midY - 8, { color: withAlpha(FAR, 0.4), width: 2.5, dash: [5, 6] });
    line(ctx, mapX(XR_FAR), midY + 8, mapX(XR_FAR), botY, { color: withAlpha(FAR, 0.4), width: 2.5, dash: [5, 6] });

    // Disparity bracket for NEAR (big)
    const nearBracketY = midY - 2;
    const nx1 = mapX(XL_NEAR);
    const nx2 = mapX(XR_NEAR);
    line(ctx, nx1, nearBracketY, nx2, nearBracketY, { color: NEAR, width: 5 });
    line(ctx, nx1, nearBracketY - 10, nx1, nearBracketY + 10, { color: NEAR, width: 5 });
    line(ctx, nx2, nearBracketY - 10, nx2, nearBracketY + 10, { color: NEAR, width: 5 });
    text(ctx, 'd(near) = BIG', (nx1 + nx2) / 2, nearBracketY - 20, {
      size: 26, weight: 800, family: 'display', color: NEAR, align: 'center',
    });

    // Disparity bracket for FAR (small)
    const farBracketY = midY + 30;
    const fx1 = mapX(XL_FAR);
    const fx2 = mapX(XR_FAR);
    line(ctx, fx1, farBracketY, fx2, farBracketY, { color: FAR, width: 5 });
    line(ctx, fx1, farBracketY - 8, fx1, farBracketY + 8, { color: FAR, width: 5 });
    line(ctx, fx2, farBracketY - 8, fx2, farBracketY + 8, { color: FAR, width: 5 });
    text(ctx, 'd(far) = small', (fx1 + fx2) / 2, farBracketY + 28, {
      size: 26, weight: 700, family: 'display', color: FAR, align: 'center',
    });

    ctx.restore();
  }

  ctx.restore();
}

// ── TEST: options with traps ruled out ────────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'HOW DOES DISPARITY CHANGE WITH DEPTH?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    B: 'inverse: far gives tiny d, not big',
    C: 'row index is irrelevant — horizontal only',
    D: 'constant d would make depth unreadable',
  };

  let y = 310;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.05 + i * 0.12, 0.5 + i * 0.12, easeOut);
    const isCorrect = opt.correct;
    const ruledOut = !isCorrect ? segEase(beat.local, 0.9 + i * 0.22, 1.4 + i * 0.22, easeInOut) : 0;
    const state = isCorrect ? 'focus' : ruledOut > 0.5 ? 'wrong' : 'idle';

    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });

    if (!isCorrect) {
      // Reserve the note slot up front so cards never jump when a note fades in.
      const noteY = y + card.h + 6;
      if (ruledOut > 0.05) {
        ctx.save();
        ctx.globalAlpha *= clamp(ruledOut);
        fillRound(ctx, 72, noteY, 936, 46, 23, withAlpha(PALETTE.redSoft, 0.92), {
          stroke: withAlpha(PALETTE.red, 0.2), strokeWidth: 2,
        });
        text(ctx, `✕  ${traps[opt.letter]}`, 540, noteY + 24, {
          size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
        });
        ctx.restore();
      }
      y += 52;
    }
    y += card.h + 16;
  });

  const hintP = pop(beat.local, 2.2, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: blink at your finger, then at a far wall', 540, Math.min(y + 10, 1280), {
      bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15), size: 26, padX: 24, padY: 14,
      align: 'center', alpha: hintP,
    });
  }
}

// ── WHY: answer A + Z vs d curve ──────────────────────────────────────────────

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
    text: 'd = x_L - x_R = b·f / Z. Small Z means large d.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 30,
  });

  // Z vs d curve below
  const plotTop = 232 + card.h + 16 + banner.h + 40;
  const plotA = segEase(beat.local, 0.5, 1.1, easeOut);
  if (plotA > 0) {
    ctx.save();
    ctx.globalAlpha *= plotA;

    const px = 180, py = plotTop, pw = 730, ph = 360;
    fillRound(ctx, px - 110, py - 50, pw + 140, ph + 170, 28, withAlpha(PALETTE.white, 0.9), {
      stroke: withAlpha(ACCENT, 0.14), strokeWidth: 2,
      shadow: { color: 'rgba(21,22,28,0.06)', blur: 22, y: 10 },
    });

    const plot = makePlot(ctx, {
      x: px, y: py, w: pw, h: ph,
      xmin: 0, xmax: 1.3, ymin: 0, ymax: 6,
      accent: ACCENT,
    });

    plot.axes({
      ticks: true, labels: true, grid: true,
      xLabel: 'disparity d', yLabel: 'depth Z',
      alpha: 0.85,
    });

    const grow = segEase(beat.local, 0.7, 1.5, easeOut);
    plot.curve((d) => BF / d, {
      color: ACCENT, width: 7, progress: grow, x0: 0.32, x1: 1.3,
    });

    const nearDotA = segEase(beat.local, 1.2, 1.6, easeOut);
    if (nearDotA > 0) {
      plot.dot(D_NEAR, Z_NEAR, { r: 14, color: NEAR, alpha: nearDotA, label: 'near', dy: -26, labelColor: NEAR, labelSize: 28 });
      plot.vline(D_NEAR, { y1: Z_NEAR, color: NEAR, alpha: 0.3 * nearDotA, dash: [5, 8], width: 3 });
      plot.hline(Z_NEAR, { x1: D_NEAR, color: NEAR, alpha: 0.3 * nearDotA, dash: [5, 8], width: 3 });
    }

    const farDotA = segEase(beat.local, 1.4, 1.8, easeOut);
    if (farDotA > 0) {
      plot.dot(D_FAR, Z_FAR, { r: 14, color: FAR, alpha: farDotA, label: 'far', dy: -26, labelColor: FAR, labelSize: 28 });
      plot.vline(D_FAR, { y1: Z_FAR, color: FAR, alpha: 0.3 * farDotA, dash: [5, 8], width: 3 });
      plot.hline(Z_FAR, { x1: D_FAR, color: FAR, alpha: 0.3 * farDotA, dash: [5, 8], width: 3 });
    }

    const formulaA = segEase(beat.local, 1.6, 2.0, easeOut);
    if (formulaA > 0) {
      text(ctx, 'Z = b·f / d', px + pw - 20, py + 40, {
        size: 36, weight: 800, family: 'mono', color: ACCENT, align: 'right', alpha: formulaA,
      });
    }

    ctx.restore();
  }
}

// ── RECAP: formula + rule + chips ─────────────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big rule
  const y0 = 480;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'NEAR', 0, 0, {
    size: 130, weight: 800, family: 'display', color: NEAR, align: 'center', letterSpacing: -3,
  });
  text(ctx, 'MOVES MORE', 0, 140, {
    size: 130, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -3,
  });
  fillRound(ctx, -340, 180, 680 * segEase(beat.local, 0.3, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // Formula card
  const fP = segEase(beat.local, 0.5, 1.1, easeOut);
  ctx.save();
  ctx.globalAlpha *= fP;
  const fy = 780;
  fillRound(ctx, 152, fy, 776, 130, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.2), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
  });
  text(ctx, 'Z = b·f / d', 540, fy + 65, {
    size: 56, weight: 700, family: 'mono', color: PALETTE.ink, align: 'center', baseline: 'middle',
  });
  ctx.restore();

  // Sub-formula
  const subP = segEase(beat.local, 0.8, 1.3, easeOut);
  if (subP > 0) {
    text(ctx, 'where d = x_L - x_R  (disparity)', 540, fy + 170, {
      size: 30, weight: 600, family: 'mono', color: PALETTE.muted, align: 'center', alpha: subP,
    });
  }

  // Supporting chips
  const chips = [
    { label: 'closer → larger d', col: NEAR },
    { label: 'farther → d → 0', col: FAR },
    { label: 'disparity is inverse depth', col: ACCENT },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 1.0 + i * 0.18, 1.5 + i * 0.18, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 1020 + i * 76, {
      bg: soft(chip.col, 0.88), fg: shade(chip.col, -0.15),
      size: 30, padX: 28, padY: 16, align: 'center', alpha: a,
    });
  });

  ctx.restore();
}

// ── Scene definition ──────────────────────────────────────────────────────────

export default defineVideo({
  id: 44,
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
