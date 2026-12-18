// Q43 · Stereo, Geometry & Flow — rectified stereo with parallel optical axes:
// conjugate epipolar lines are the same horizontal scanline, so matching collapses
// from a 2D search to a 1D slide along one row.

import {
  defineVideo, PALETTE, soft, withAlpha, clamp, lerp, segEase, easeOut, easeInOut, pop,
  text, wrapText, wrapLines, pill, fillRound, circle, dot, line, arrow, bezier, flow,
  questionCard, choiceCard, answerBanner, drawCheck, drawCross, View3D,
} from '../lib/kit.js';

const ACCENT = PALETTE.emerald;
const ALT = PALETTE.amber;
const ALT_INK = '#B45309';

// ---------- shared rectified-stereo geometry (world units, y up) ----------
// Two pinhole cameras on a baseline along x, parallel optical axes pointing down (-y),
// coplanar image planes at PLANE_Y, one 3D point P in front. Both viewing rays pierce
// the shared image plane at the same z → the same scanline row.
const CAM_X = 1.4;
const CAM_Y = 2.4;
const C_L = [-CAM_X, CAM_Y, 0];
const C_R = [CAM_X, CAM_Y, 0];
const PLANE_Y = 0.5;
const PLANE_X = 2.5;
const PLANE_Z = 1.5;
const P = [0.6, -1.6, 0.9];
const S = (CAM_Y - PLANE_Y) / (CAM_Y - P[1]);
const IMG_L = [C_L[0] + S * (P[0] - C_L[0]), PLANE_Y, C_L[2] + S * (P[2] - C_L[2])];
const IMG_R = [C_R[0] + S * (P[0] - C_R[0]), PLANE_Y, C_R[2] + S * (P[2] - C_R[2])];
const ROW_Z = IMG_L[2];
const EPI_LABEL_PT = [C_L[0] + 0.3 * (P[0] - C_L[0]), C_L[1] + 0.3 * (P[1] - C_L[1]), C_L[2] + 0.3 * (P[2] - C_L[2])];

// ---------- 3D rig pieces ----------

function drawCamera(ctx, v, c, { alpha = 1, tag = '' } = {}) {
  v.box(ctx, {
    x: c[0], y: c[1], z: c[2], w: 0.66, h: 0.5, d: 0.54,
    fill: soft(ACCENT, 0.55), stroke: withAlpha(PALETTE.ink, 0.5), strokeWidth: 2.5, alpha,
  });
  v.point(ctx, [c[0], c[1] - 0.27, c[2]], { r: 11, color: PALETTE.ink, alpha });
  if (tag) {
    v.label(ctx, tag, [c[0], c[1] + 0.45, c[2]], {
      dy: -8, size: 26, color: PALETTE.inkSoft, bg: withAlpha(PALETTE.paper, 0.9), alpha,
    });
  }
}

function drawImagePlane(ctx, v, { alpha = 1 }) {
  const corners = [
    [-PLANE_X, PLANE_Y, -PLANE_Z], [PLANE_X, PLANE_Y, -PLANE_Z],
    [PLANE_X, PLANE_Y, PLANE_Z], [-PLANE_X, PLANE_Y, PLANE_Z],
  ];
  v.poly(ctx, corners, {
    fill: withAlpha(PALETTE.white, 0.75), color: withAlpha(ACCENT, 0.4), width: 3, alpha,
  });
  // scanlines (rows run along x) + column lines
  for (let z = -PLANE_Z + 0.5; z < PLANE_Z - 0.01; z += 0.5) {
    v.line(ctx, [-PLANE_X, PLANE_Y, z], [PLANE_X, PLANE_Y, z], { color: PALETTE.ink, width: 2, alpha: 0.1 * alpha });
  }
  for (let x = -PLANE_X + 0.625; x < PLANE_X - 0.01; x += 0.625) {
    v.line(ctx, [x, PLANE_Y, -PLANE_Z], [x, PLANE_Y, PLANE_Z], { color: PALETTE.ink, width: 2, alpha: 0.07 * alpha });
  }
}

function drawEpipolarPlane(ctx, v, { alpha = 1 }) {
  v.poly(ctx, [C_L, C_R, P], {
    fill: withAlpha(ACCENT, 0.1), color: withAlpha(ACCENT, 0.5), width: 3, alpha,
  });
}

function drawRowOverlay(ctx, v, t, { alpha = 1, progress = 1 }) {
  const pulse = 0.75 + 0.25 * Math.sin(t * 3.2);
  v.line(ctx, [-PLANE_X, PLANE_Y, ROW_Z], [PLANE_X, PLANE_Y, ROW_Z], {
    color: ACCENT, width: 8, alpha: alpha * pulse, progress,
  });
  if (progress < 0.99) return;
  v.point(ctx, IMG_L, { r: 12, color: ACCENT, stroke: PALETTE.white, strokeWidth: 3, alpha });
  v.point(ctx, IMG_R, { r: 12, color: ALT, stroke: PALETTE.white, strokeWidth: 3, alpha });
  // 1D slider token gliding along the shared row
  const glide = 0.5 + 0.5 * Math.sin(t * 1.3);
  const tx = lerp(-PLANE_X + 0.3, PLANE_X - 0.3, glide);
  v.point(ctx, [tx, PLANE_Y, ROW_Z], { r: 9, color: PALETTE.ink, alpha: 0.85 * alpha });
}

// ---------- hook ----------

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const L = beat.local;
  const appear = segEase(L, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 246, w: 936, text: env.entry.question, accent: ACCENT, size: 46,
    p: appear, kicker: 'THE QUESTION · Q43',
  });

  const tin = segEase(L, 0.55, 1.25, easeOut);
  if (tin <= 0) return;
  const ty = card.y + card.h + 52;
  const slide = (1 - tin) * 30;
  ctx.save();
  ctx.globalAlpha *= tin;

  fillRound(ctx, 72, ty + slide, 936, 466, 36, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.16), strokeWidth: 2,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 30, y: 12 },
  });
  pill(ctx, 'left image', 306, ty + slide + 30, { bg: soft(ACCENT, 0.86), fg: ACCENT, size: 26, padX: 18, padY: 10, align: 'center' });
  pill(ctx, 'right image', 774, ty + slide + 30, { bg: soft(ACCENT, 0.86), fg: ACCENT, size: 26, padX: 18, padY: 10, align: 'center' });

  const pw = 380, ph = 250, pad = 28, cols = 6, rows = 4;
  const cw = (pw - pad * 2) / cols, ch = (ph - pad * 2) / rows;
  const rowIdx = 1;
  [{ x: 116 }, { x: 584 }].forEach((pnl, pi) => {
    const py = ty + slide + 88;
    fillRound(ctx, pnl.x, py, pw, ph, 24, PALETTE.paper, { stroke: PALETTE.hairline, strokeWidth: 2.5 });
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        dot(ctx, pnl.x + pad + c * cw + cw / 2, py + pad + r * ch + ch / 2, 5, PALETTE.ink, { alpha: r === rowIdx ? 0.22 : 0.13 });
      }
    }
    const rowY = py + pad + rowIdx * ch + ch / 2;
    fillRound(ctx, pnl.x + 8, rowY - 19, pw - 16, 38, 19, withAlpha(ACCENT, 0.14 + 0.05 * Math.sin(t * 3)));
    line(ctx, pnl.x + 12, rowY, pnl.x + pw - 12, rowY, { color: withAlpha(ACCENT, 0.5), width: 3 });
    if (pi === 0) {
      circle(ctx, pnl.x + pad + cw + cw / 2, rowY, 12, { fill: ACCENT, stroke: PALETTE.white, width: 3 });
    } else {
      const tri = 0.5 + 0.5 * Math.sin(t * 1.7);
      circle(ctx, lerp(pnl.x + pad + 10, pnl.x + pw - pad - 10, tri), rowY, 13, { fill: ACCENT, stroke: PALETTE.white, width: 3 });
      circle(ctx, pnl.x + pad + 4 * cw + cw / 2, rowY, 13, { stroke: ALT, width: 3.5 });
    }
  });

  text(ctx, 'search everywhere… or slide along one row?', 540, ty + slide + 412, {
    size: 40, weight: 700, family: 'display', color: PALETTE.ink, align: 'center',
  });
  ctx.restore();
}

// ---------- see: the 3D epipolar construction ----------

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const L = beat.local;
  pill(ctx, 'THE GEOMETRY · RECTIFIED STEREO', 72, 222, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12,
    alpha: segEase(L, 0, 0.5, easeOut), letterSpacing: 1.2,
  });

  const v = new View3D({ cx: 540, cy: 872, scale: 142, yaw: -0.34 + Math.sin(t * 0.25) * 0.05, pitch: 0.52, dist: 14 });

  const camIn = segEase(L, 0.1, 0.8, easeOut);
  const planeIn = segEase(L, 0.45, 1.25, easeOut);
  const pointIn = clamp(pop(L, 1.1, 0.5));
  const rayIn = segEase(L, 1.2, 2.1, easeInOut);
  const epiIn = segEase(L, 1.9, 2.7, easeOut);
  const rowIn = segEase(L, 2.6, 3.4, easeInOut);

  if (planeIn > 0) drawImagePlane(ctx, v, { alpha: planeIn });
  if (epiIn > 0) drawEpipolarPlane(ctx, v, { alpha: epiIn });

  // viewing rays from each center through P
  if (rayIn > 0) {
    v.line(ctx, C_L, P, { color: PALETTE.inkSoft, width: 4, alpha: 0.8, progress: rayIn });
    v.line(ctx, C_R, P, { color: PALETTE.inkSoft, width: 4, alpha: 0.8, progress: rayIn });
    if (rayIn >= 0.99) {
      const a = v.project(C_L), b = v.project(P), c = v.project(C_R);
      if (a.visible && b.visible) flow(ctx, [[a.x, a.y], [b.x, b.y]], { t, count: 3, color: ACCENT, size: 6, speed: 0.45, alpha: 0.75 });
      if (c.visible && b.visible) flow(ctx, [[c.x, c.y], [b.x, b.y]], { t, count: 3, color: ACCENT, size: 6, speed: 0.45, alpha: 0.75, phase: 0.5 });
    }
  }

  if (rowIn > 0) drawRowOverlay(ctx, v, t, { alpha: rowIn, progress: rowIn });

  if (pointIn > 0) {
    v.point(ctx, P, { r: 14, color: PALETTE.ink, stroke: PALETTE.white, strokeWidth: 3, alpha: pointIn });
    v.label(ctx, '3D point P', P, { dx: 42, dy: 6, size: 28, color: PALETTE.ink, align: 'left', bg: withAlpha(PALETTE.paper, 0.88), alpha: pointIn });
  }

  // cameras, parallel axes, baseline (nearest to viewer → drawn last)
  if (camIn > 0) {
    drawCamera(ctx, v, C_L, { alpha: camIn, tag: 'L' });
    drawCamera(ctx, v, C_R, { alpha: camIn, tag: 'R' });
    v.arrow(ctx, [C_L[0], C_L[1] - 0.32, 0], [C_L[0], -0.9, 0], { color: PALETTE.inkSoft, width: 3, head: 16, dash: [10, 10], alpha: 0.5 * camIn, progress: camIn });
    v.arrow(ctx, [C_R[0], C_R[1] - 0.32, 0], [C_R[0], -0.9, 0], { color: PALETTE.inkSoft, width: 3, head: 16, dash: [10, 10], alpha: 0.5 * camIn, progress: camIn });
    v.arrow(ctx, [C_L[0], CAM_Y + 0.42, 0], [C_R[0], CAM_Y + 0.42, 0], { color: ACCENT, width: 5, head: 18, doubleHead: true, alpha: camIn, progress: camIn });
    v.label(ctx, 'baseline b', [0, CAM_Y + 0.42, 0], { dy: -32, size: 28, color: ACCENT, bg: withAlpha(PALETTE.paper, 0.88), alpha: camIn });
    v.label(ctx, 'parallel axes', [C_R[0], 1.2, 0], { dx: 34, dy: 0, size: 27, color: PALETTE.inkSoft, align: 'left', bg: withAlpha(PALETTE.paper, 0.88), alpha: camIn });
  }

  if (planeIn > 0.6) {
    v.label(ctx, 'coplanar image planes', [PLANE_X, PLANE_Y, PLANE_Z], {
      dx: 4, dy: 36, size: 27, color: PALETTE.inkSoft, align: 'right',
      bg: withAlpha(PALETTE.paper, 0.88), alpha: segEase(L, 1.0, 1.6, easeOut),
    });
  }
  if (epiIn > 0.5) {
    v.label(ctx, 'epipolar plane', EPI_LABEL_PT, {
      dx: -120, dy: -10, size: 27, color: ACCENT, align: 'right',
      bg: withAlpha(PALETTE.paper, 0.88), alpha: epiIn,
    });
  }
  if (rowIn > 0.5) {
    v.label(ctx, 'same row', [-PLANE_X, PLANE_Y, ROW_Z], {
      dx: 6, dy: 54, size: 28, color: ACCENT, align: 'left',
      bg: withAlpha(PALETTE.paper, 0.92), alpha: rowIn,
    });
  }
}

// ---------- test: rule out the traps ----------

function vignetteGlyph(ctx, kind, cx, cy) {
  if (kind === 'arc') {
    bezier(ctx, [[cx - 92, cy + 34], [cx - 34, cy - 66], [cx + 34, cy + 66], [cx + 92, cy - 34]], {
      color: PALETTE.muted, width: 6, dash: [12, 9],
    });
  } else if (kind === 'bands') {
    for (let k = -1; k <= 1; k++) {
      fillRound(ctx, cx + k * 56 - 17, cy - 58, 34, 116, 12, withAlpha(PALETTE.muted, 0.3), {
        stroke: withAlpha(PALETTE.muted, 0.55), strokeWidth: 2,
      });
    }
  } else {
    circle(ctx, cx, cy, 58, { stroke: PALETTE.muted, width: 6, dash: [12, 9] });
    circle(ctx, cx, cy, 26, { stroke: withAlpha(PALETTE.muted, 0.6), width: 4, dash: [8, 8] });
  }
}

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const L = beat.local;
  pill(ctx, 'WHICH ADVANTAGE IS REAL?', 72, 216, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12,
    alpha: segEase(L, 0, 0.5, easeOut), letterSpacing: 1.2,
  });

  let y = 290;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(L, 0.1 + i * 0.14, 0.6 + i * 0.14, easeOut);
    const ruled = i === 0 ? 0 : segEase(L, 1.1 + (i - 1) * 0.42, 1.65 + (i - 1) * 0.42, easeInOut);
    const state = i === 0 ? (L > 0.7 ? 'focus' : 'idle') : ruled > 0.5 ? 'dim' : 'idle';
    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 24, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });
    if (i > 0 && ruled > 0.05) {
      drawCross(ctx, 1008 - 54, y + card.h / 2, 15, { color: PALETTE.red, width: 7, alpha: clamp(ruled), progress: clamp(ruled) });
    }
    y += card.h + 18;
  });

  // the geometries B, C and D imagine — each crossed out, with its refutation
  const kinds = ['arc', 'bands', 'circle'];
  const labels = ['curved arcs', 'vertical bands', 'polar circles'];
  const reasons = ['needs calibration', 'stays on one row', 'lines are straight'];
  const vw = 300, vgap = 12;
  const vx0 = (1080 - (3 * vw + 2 * vgap)) / 2;
  const vy = y + 30;
  for (let i = 0; i < 3; i++) {
    const a = segEase(L, 1.25 + i * 0.42, 1.85 + i * 0.42, easeOut);
    if (a <= 0) continue;
    const vx = vx0 + i * (vw + vgap);
    const slide = (1 - a) * 26;
    ctx.save();
    ctx.globalAlpha *= a;
    fillRound(ctx, vx, vy + slide, vw, 224, 26, PALETTE.white, {
      stroke: PALETTE.hairline, strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.06)', blur: 20, y: 8 },
    });
    vignetteGlyph(ctx, kinds[i], vx + vw / 2, vy + slide + 78);
    drawCross(ctx, vx + vw / 2, vy + slide + 78, 28, {
      color: PALETTE.red, width: 8, progress: segEase(L, 1.5 + i * 0.42, 1.9 + i * 0.42, easeOut),
    });
    text(ctx, labels[i], vx + vw / 2, vy + slide + 148, {
      size: 27, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center',
    });
    text(ctx, reasons[i], vx + vw / 2, vy + slide + 188, {
      size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center',
    });
    ctx.restore();
  }
  const noteA = segEase(L, 2.7, 3.3, easeOut);
  if (noteA > 0) {
    pill(ctx, 'none of these survive rectification', 540, vy + 250, {
      bg: PALETTE.white, fg: PALETTE.inkSoft, size: 26, padX: 24, padY: 13, align: 'center',
      alpha: noteA, stroke: withAlpha(ACCENT, 0.25),
    });
  }
}

// ---------- why: answer A + the one-row search ----------

function bannerHeight(ctx, str, w, size) {
  const padX = 40, padY = 30;
  const lineHeight = size * 1.24;
  const lines = wrapLines(ctx, str, w - padX * 2, { size, weight: 700, family: 'display' });
  return padY + 46 + 14 + lines.length * lineHeight + padY - (lineHeight - size) - 4;
}

function drawRowSearch(ctx, t, L, top) {
  const pin = segEase(L, 0.2, 0.85, easeOut);
  if (pin <= 0) return;
  const pw = 430, ph = 330, pad = 26, cols = 8, rows = 6;
  const cw = (pw - pad * 2) / cols, ch = (ph - pad * 2) / rows;
  const rowIdx = 2;
  const slide = (1 - pin) * 36;
  const py = top + slide;

  [{ x: 92, label: 'left image' }, { x: 558, label: 'right image' }].forEach((pnl, pi) => {
    ctx.save();
    ctx.globalAlpha *= pin;
    pill(ctx, pnl.label, pnl.x + pw / 2, py - 52, { bg: soft(ACCENT, 0.86), fg: ACCENT, size: 26, padX: 18, padY: 10, align: 'center' });
    fillRound(ctx, pnl.x, py, pw, ph, 28, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.22), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.07)', blur: 24, y: 10 },
    });
    const fade2d = pi === 1 ? segEase(L, 1.7, 2.7, easeInOut) : 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const onRow = r === rowIdx;
        dot(ctx, pnl.x + pad + c * cw + cw / 2, py + pad + r * ch + ch / 2, 5, PALETTE.ink, {
          alpha: onRow ? 0.2 : lerp(0.16, 0.045, fade2d),
        });
      }
    }
    const rowY = py + pad + rowIdx * ch + ch / 2;
    fillRound(ctx, pnl.x + 10, rowY - 21, pw - 20, 42, 21, withAlpha(ACCENT, 0.12 + 0.05 * Math.sin(t * 3)));
    line(ctx, pnl.x + 14, rowY, pnl.x + pw - 14, rowY, { color: withAlpha(ACCENT, 0.55), width: 3 });
    ctx.restore();
  });

  const rowY = py + pad + rowIdx * ch + ch / 2;
  const leftX = 92 + pad + 2 * cw + cw / 2;
  const matchX = 558 + pad + 5 * cw + cw / 2;

  const pIn = clamp(pop(L, 1.2, 0.45));
  if (pIn > 0) circle(ctx, leftX, rowY, 13, { fill: ACCENT, stroke: PALETTE.white, width: 3.5, alpha: pIn });

  const mIn = clamp(pop(L, 1.5, 0.45));
  if (mIn > 0) {
    circle(ctx, matchX, rowY, 15, { stroke: ALT, width: 4, alpha: mIn });
    dot(ctx, matchX, rowY, 6, ALT, { alpha: mIn });
  }

  const tokIn = segEase(L, 1.7, 2.2, easeOut);
  if (tokIn > 0) {
    const tri = 0.5 + 0.5 * Math.sin(t * 1.5);
    const tx = lerp(558 + pad + 8, 558 + pw - pad - 8, tri);
    circle(ctx, tx, rowY, 15, { fill: ACCENT, stroke: PALETTE.white, width: 3.5, alpha: tokIn });
    const near = clamp(1 - Math.abs(tx - matchX) / 30);
    if (near > 0.02) {
      pill(ctx, 'match!', tx, rowY - 66, { bg: ACCENT, fg: PALETTE.white, size: 26, padX: 16, padY: 9, align: 'center', alpha: near * tokIn });
      drawCheck(ctx, matchX, rowY, 12, { color: PALETTE.greenInk, width: 6, alpha: near * tokIn });
    }
  }

  const dIn = segEase(L, 2.0, 2.6, easeOut);
  if (dIn > 0) {
    const yA = py + ph + 36;
    arrow(ctx, leftX, yA, matchX, yA, { color: ALT, width: 4, head: 16, doubleHead: true, alpha: dIn, progress: dIn });
    text(ctx, 'disparity d = xL − xR', (leftX + matchX) / 2, yA + 40, {
      size: 27, weight: 700, family: 'mono', color: ALT_INK, align: 'center', alpha: dIn,
    });
  }

  const yP = py + ph + 96;
  const p2 = segEase(L, 2.3, 2.9, easeOut);
  const p1 = segEase(L, 2.6, 3.2, easeOut);
  if (p2 > 0) {
    pill(ctx, '✕ 2D search: every pixel', 532, yP, {
      bg: PALETTE.redSoft, fg: PALETTE.redInk, size: 26, padX: 22, padY: 13, align: 'right',
      alpha: p2, stroke: withAlpha(PALETTE.red, 0.3),
    });
  }
  if (p1 > 0) {
    pill(ctx, '✓ 1D search: one row', 548, yP, {
      bg: soft(ACCENT, 0.86), fg: ACCENT, size: 26, padX: 22, padY: 13, align: 'left',
      alpha: p1, stroke: withAlpha(ACCENT, 0.3),
    });
  }
}

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const L = beat.local;
  const optA = env.entry.options.find((o) => o.correct) || env.entry.options[0];
  const enter = segEase(L, 0, 0.55, easeOut);
  const card = choiceCard(ctx, {
    x: 72, y: 230, w: 936, letter: optA.letter, text: optA.text,
    state: 'correct', accent: ACCENT, size: 31, alpha: enter, appear: enter,
  });
  const bannerText = 'Horizontal scanlines turn the 2D search into a 1D search along a single row.';
  const bannerY = 230 + card.h + 22;
  const bH = bannerHeight(ctx, bannerText, 936, 33);
  answerBanner(ctx, {
    x: 72, y: bannerY, w: 936, letter: optA.letter, text: bannerText,
    accent: ACCENT, appear: segEase(L, 0.25, 0.9, easeOut), size: 33,
  });
  drawRowSearch(ctx, t, L, bannerY + bH + 84);
}

// ---------- recap ----------

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const L = beat.local;
  const enter = segEase(L, 0, 0.7, easeOut);
  pill(ctx, 'REMEMBER THIS', 540, 250, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center',
    letterSpacing: 2, alpha: enter,
  });

  ctx.save();
  ctx.globalAlpha *= enter;
  ctx.translate(540, 548 + (1 - enter) * 30);
  text(ctx, '2D', -196, 0, { size: 166, weight: 800, family: 'display', color: PALETTE.ink, align: 'center' });
  text(ctx, '→', 0, -6, { size: 140, weight: 800, family: 'display', color: ACCENT, align: 'center' });
  text(ctx, '1D', 196, 0, { size: 166, weight: 800, family: 'display', color: ACCENT, align: 'center' });
  ctx.restore();
  fillRound(ctx, 240, 592, 600 * segEase(L, 0.3, 1.0, easeOut), 12, 6, ACCENT, { alpha: enter });

  // one scanline, one sliding token; the 2D cloud above and below is nearly gone
  const stripA = segEase(L, 0.55, 1.15, easeOut);
  if (stripA > 0) {
    ctx.save();
    ctx.globalAlpha *= stripA;
    for (let i = 0; i < 9; i++) {
      dot(ctx, 260 + i * 70, 652, 4, PALETTE.ink, { alpha: 0.07 });
      dot(ctx, 260 + i * 70, 728, 4, PALETTE.ink, { alpha: 0.07 });
    }
    line(ctx, 240, 690, 840, 690, { color: withAlpha(ACCENT, 0.6), width: 6 });
    const tri = 0.5 + 0.5 * Math.sin(t * 1.6);
    circle(ctx, lerp(262, 818, tri), 690, 14, { fill: ACCENT, stroke: PALETTE.white, width: 3.5 });
    ctx.restore();
  }

  wrapText(ctx, 'same row, one slide, match found', 540, 774, 936, {
    size: 50, weight: 700, family: 'display', color: PALETTE.ink, align: 'center',
    alpha: segEase(L, 0.7, 1.3, easeOut),
  });

  const chips = [
    'parallel axes → epipoles at infinity',
    'epipolar lines = horizontal scanlines',
    'disparity d = xL − xR → depth Z = b f / d',
  ];
  chips.forEach((c, i) => {
    const a = segEase(L, 0.95 + i * 0.22, 1.55 + i * 0.22, easeOut);
    if (a <= 0) return;
    pill(ctx, c, 540, 900 + i * 86 + (1 - a) * 18, {
      bg: i === 2 ? soft(ACCENT, 0.88) : PALETTE.white,
      fg: i === 2 ? ACCENT : PALETTE.inkSoft,
      size: 26, padX: 26, padY: 14, align: 'center', alpha: a,
      stroke: withAlpha(ACCENT, 0.22),
    });
  });
}

// ---------- scene ----------

export default defineVideo({
  id: 43,
  accent: 'emerald',
  posterBeat: 'why',
  draw(ctx, t, env) {
    const key = env.current?.key;
    if (key === 'hook') drawHook(ctx, t, env);
    else if (key === 'see') drawSee(ctx, t, env);
    else if (key === 'test') drawTest(ctx, t, env);
    else if (key === 'why') drawWhy(ctx, t, env);
    else drawRecap(ctx, t, env);
  },
});
