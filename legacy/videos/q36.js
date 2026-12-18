// Q36 · Detection & Segmentation — CornerNet detects objects as paired corner keypoints,
// no anchor boxes. Visual arc: ghost anchors crossed out → 3D image plane with two corner
// heatmap peaks (coral top-left, blue bottom-right) → corner pooling beams converge →
// embedding thread ties the pair into one crisp box.

import {
  defineVideo, PALETTE, soft, shade, withAlpha, clamp, lerp, segEase,
  easeInOut, easeOut, easeOutBack, pop,
  text, pill, fillRound, strokeRound, circle, line, arrow, flow, bezier,
  choiceCard, answerBanner, questionCard, View3D, drawCross,
} from '../lib/kit.js';

const ACCENT = PALETTE.rose;
const TL_COL = PALETTE.coral;   // top-left corner peak
const BR_COL = PALETTE.blue;    // bottom-right corner peak

// ── World layout (shared by see + why) ────────────────────────────────────────
// Image plane on xz (y=0). Object box corners:
const TL = [-1.8, 0, -1.4];   // top-left: far-left on screen
const TR = [1.8, 0, -1.4];    // top-right: far-right
const BR = [1.8, 0, 1.4];     // bottom-right: near-right
const BL = [-1.8, 0, 1.4];    // bottom-left: near-left
const PEAK_H = 2.1;           // heatmap peak height in world units

// Deterministic ghost anchor offsets for the hook teaser.
const GHOSTS = [
  { dx: -70, dy: -40, w: 380, h: 240 },
  { dx: 60, dy: 50, w: 460, h: 300 },
  { dx: -30, dy: 80, w: 320, h: 200 },
  { dx: 90, dy: -60, w: 280, h: 360 },
];

// ── Shared 3D corner scene ────────────────────────────────────────────────────
// Draws the image plane, object box, two heatmap peaks, corner pooling beams,
// and the embedding thread. All progress values are 0..1.

function drawCornerScene(ctx, v, t, o) {
  const {
    gridA = 1,
    objA = 1,        // object fill + box outline on the ground
    tlPeak = 1,      // TL peak rise 0..1
    brPeak = 1,      // BR peak rise 0..1
    poolA = 1,       // corner pooling beams 0..1
    embedA = 1,      // embedding thread 0..1
    snapA = 1,       // crisp final box 0..1
    labelA = 1,
  } = o;

  // Ground grid — the image plane.
  if (gridA > 0.01) {
    ctx.save();
    ctx.globalAlpha *= clamp(gridA);
    v.grid(ctx, { plane: 'xz', at: 0, a: [-2.9, 2.9], b: [-2.4, 2.4], step: 0.8, color: PALETTE.ink, alpha: 0.08, width: 2 });
    ctx.restore();
  }

  // Object silhouette + box outline on the ground.
  if (objA > 0.01) {
    ctx.save();
    ctx.globalAlpha *= clamp(objA);
    // Soft fill inside the box (the "object").
    v.path(ctx, [TL, TR, BR, BL], { closed: true, fill: withAlpha(ACCENT, 0.07), width: 0 });
    // Dashed box outline.
    v.path(ctx, [TL, TR, BR, BL], { closed: true, color: withAlpha(PALETTE.ink, 0.35), width: 3, dash: [10, 8] });
    ctx.restore();
  }

  // Corner pooling beams — trace the box edges toward each corner.
  if (poolA > 0.01) {
    ctx.save();
    ctx.globalAlpha *= clamp(poolA);
    const beamY = 0.06;
    const beams = [
      // TL corner pooling: horizontal along top edge (TR→TL), vertical along left edge (BL→TL)
      { a: [TR[0], beamY, TR[2]], b: [TL[0], beamY, TL[2]], col: TL_COL },
      { a: [BL[0], beamY, BL[2]], b: [TL[0], beamY, TL[2]], col: TL_COL },
      // BR corner pooling: horizontal along bottom edge (BL→BR), vertical along right edge (TR→BR)
      { a: [BL[0], beamY, BL[2]], b: [BR[0], beamY, BR[2]], col: BR_COL },
      { a: [TR[0], beamY, TR[2]], b: [BR[0], beamY, BR[2]], col: BR_COL },
    ];
    beams.forEach((beam, i) => {
      const local = clamp(poolA * 1.4 - i * 0.1);
      if (local <= 0.01) return;
      const A = v.project(beam.a);
      const B = v.project(beam.b);
      if (!A.visible || !B.visible) return;
      // Beam shaft with a soft glow underlay.
      line(ctx, A.x, A.y, B.x, B.y, { color: withAlpha(beam.col, 0.18), width: 14, alpha: local });
      arrow(ctx, A.x, A.y, B.x, B.y, { color: beam.col, width: 5, head: 18, alpha: local, progress: local });
      // Flow dots traveling toward the corner.
      flow(ctx, [[A.x, A.y], [B.x, B.y]], { t, count: 3, color: beam.col, size: 6, speed: 0.8, alpha: local * 0.9 });
    });
    ctx.restore();
  }

  // Heatmap ground rings (footprint) + rising peak columns.
  const peaks = [
    { pos: TL, col: TL_COL, rise: tlPeak, label: 'top-left' },
    { pos: BR, col: BR_COL, rise: brPeak, label: 'bottom-right' },
  ];

  // Ground rings first (they're on the floor).
  peaks.forEach((pk) => {
    if (pk.rise <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= clamp(pk.rise);
    for (let r = 0; r < 3; r++) {
      const rad = 0.35 + r * 0.28;
      v.ring(ctx, { cx: pk.pos[0], cy: 0.02, cz: pk.pos[2], r: rad, plane: 'xz', color: pk.col, width: 3, alpha: 0.35 - r * 0.09 });
    }
    ctx.restore();
  });

  // Peak columns — painter-sorted by depth (far first).
  const peakBoxes = peaks
    .filter((pk) => pk.rise > 0.01)
    .map((pk) => ({ ...pk, depth: v.project([pk.pos[0], PEAK_H * pk.rise * 0.5, pk.pos[2]]).z }))
    .sort((a, b) => b.depth - a.depth);

  peakBoxes.forEach((pk) => {
    const h = PEAK_H * pk.rise;
    ctx.save();
    ctx.globalAlpha *= clamp(pk.rise * 1.2);
    // Main column.
    v.box(ctx, {
      x: pk.pos[0], y: h / 2, z: pk.pos[2], w: 0.42, h, d: 0.42,
      fill: soft(pk.col, 0.30), stroke: withAlpha(pk.col, 0.6), strokeWidth: 2.5,
    });
    // Brighter core column.
    v.box(ctx, {
      x: pk.pos[0], y: h / 2, z: pk.pos[2], w: 0.20, h: h * 0.96, d: 0.20,
      fill: pk.col, stroke: null,
    });
    ctx.restore();
    // Glowing top orb.
    const top = v.project([pk.pos[0], h + 0.08, pk.pos[2]]);
    if (top.visible) {
      const pulse = 1 + 0.12 * Math.sin(t * 4 + (pk.col === TL_COL ? 0 : 1.5));
      ctx.save();
      ctx.globalAlpha *= clamp(pk.rise);
      circle(ctx, top.x, top.y, 22 * pulse * top.k, { fill: withAlpha(pk.col, 0.22) });
      circle(ctx, top.x, top.y, 12 * pulse * top.k, { fill: pk.col, stroke: PALETTE.white, width: 3 });
      ctx.restore();
    }
  });

  // Embedding thread — a curved arc tying the two peak tops together.
  if (embedA > 0.01 && tlPeak > 0.5 && brPeak > 0.5) {
    const tlTop = [TL[0], PEAK_H * tlPeak + 0.08, TL[2]];
    const brTop = [BR[0], PEAK_H * brPeak + 0.08, BR[2]];
    const mid = [(TL[0] + BR[0]) / 2, Math.max(tlTop[1], brTop[1]) + 1.1, (TL[2] + BR[2]) / 2];
    // Sample a quadratic bezier in 3D.
    const pts = [];
    const steps = 32;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const iu = 1 - u;
      pts.push([
        iu * iu * tlTop[0] + 2 * iu * u * mid[0] + u * u * brTop[0],
        iu * iu * tlTop[1] + 2 * iu * u * mid[1] + u * u * brTop[1],
        iu * iu * tlTop[2] + 2 * iu * u * mid[2] + u * u * brTop[2],
      ]);
    }
    ctx.save();
    ctx.globalAlpha *= clamp(embedA);
    // Glow underlay.
    v.path(ctx, pts, { color: withAlpha(ACCENT, 0.15), width: 16, progress: embedA });
    // Main thread — gradient from coral to blue via rose.
    v.path(ctx, pts, { color: ACCENT, width: 5, progress: embedA });
    // Flow dots along the thread.
    const flat = pts.map((p) => v.project(p)).filter((p) => p.visible).map((p) => [p.x, p.y]);
    if (flat.length > 2) {
      flow(ctx, flat, { t, count: 5, color: PALETTE.white, size: 5, speed: 0.5, alpha: embedA * 0.9 });
    }
    ctx.restore();
    // "same object" tag at the arc midpoint.
    if (embedA > 0.6 && labelA > 0.01) {
      const mp = v.project(mid);
      if (mp.visible) {
        ctx.save();
        ctx.globalAlpha *= clamp((embedA - 0.6) / 0.4) * clamp(labelA);
        pill(ctx, 'same object', mp.x, mp.y - 58, {
          bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 18, padY: 10, align: 'center',
          shadow: { color: 'rgba(21,22,28,0.2)', blur: 16, y: 6 },
        });
        ctx.restore();
      }
    }
  }

  // Crisp final box — snaps into place connecting the two corners.
  if (snapA > 0.01) {
    ctx.save();
    ctx.globalAlpha *= clamp(snapA);
    const grow = easeOutBack(clamp(snapA));
    // Draw the box edges as thick colored lines (coral top+left, blue bottom+right).
    const corners = [TL, TR, BR, BL];
    const edgeCols = [TL_COL, BR_COL, BR_COL, TL_COL];
    for (let i = 0; i < 4; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % 4];
      const A = v.project([a[0], 0.04, a[2]]);
      const B = v.project([b[0], 0.04, b[2]]);
      if (!A.visible || !B.visible) continue;
      const ex = lerp(A.x, B.x, grow);
      const ey = lerp(A.y, B.y, grow);
      line(ctx, A.x, A.y, ex, ey, { color: edgeCols[i], width: 7, alpha: 0.95 });
    }
    // Corner dots at TL and BR.
    [TL, BR].forEach((c, i) => {
      const P = v.project([c[0], 0.04, c[2]]);
      if (P.visible) {
        const col = i === 0 ? TL_COL : BR_COL;
        circle(ctx, P.x, P.y, 14 * grow, { fill: col, stroke: PALETTE.white, width: 3 });
      }
    });
    ctx.restore();
  }

  // Labels.
  if (labelA > 0.01) {
    ctx.save();
    ctx.globalAlpha *= clamp(labelA);
    if (tlPeak > 0.3) {
      v.label(ctx, 'top-left corner', [TL[0] - 0.3, PEAK_H * tlPeak + 0.45, TL[2]], {
        dx: -20, dy: -14, size: 27, color: shade(TL_COL, -0.2), align: 'right',
        bg: withAlpha(PALETTE.paper, 0.88),
      });
    }
    if (brPeak > 0.3) {
      v.label(ctx, 'bottom-right corner', [BR[0] + 0.3, PEAK_H * brPeak + 0.45, BR[2]], {
        dx: 20, dy: -14, size: 27, color: shade(BR_COL, -0.15), align: 'left',
        bg: withAlpha(PALETTE.paper, 0.88),
      });
    }
    ctx.restore();
  }
}

// ── Hook: question card + ghost anchors crossed out, then two corners ─────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 280, w: 936, text: env.entry.question, accent: ACCENT, size: 50, p: appear,
    kicker: 'THE QUESTION · Q36',
  });

  const cy = card.y + card.h + 100;
  const cx = 540;
  const boxW = 440;
  const boxH = 280;
  const bx = cx - boxW / 2;
  const by = cy + 30;

  // Phase 1: ghost anchors appear, get crossed out, then fade away.
  const ghostIn = segEase(beat.local, 0.4, 0.9, easeOut);
  const crossP = segEase(beat.local, 0.9, 1.4, easeInOut);
  const ghostOut = segEase(beat.local, 1.6, 2.1, easeInOut);
  const ghostA = ghostIn * (1 - ghostOut);

  // Phase 2: the clean two-corner detection fades in.
  const cornersP = segEase(beat.local, 1.7, 2.3, easeOut);

  if (ghostA > 0.01) {
    ctx.save();
    ctx.globalAlpha *= ghostA;
    GHOSTS.forEach((g, i) => {
      const ga = segEase(beat.local, 0.4 + i * 0.08, 0.8 + i * 0.08, easeOut);
      if (ga <= 0.01) return;
      ctx.save();
      ctx.globalAlpha *= ga;
      strokeRound(ctx, cx + g.dx - g.w / 2, by + boxH / 2 + g.dy - g.h / 2, g.w, g.h, 16,
        withAlpha(PALETTE.muted, 0.45), 3, { dash: [8, 8] });
      ctx.restore();
    });
    // Red cross over the anchor mess.
    if (crossP > 0.01) {
      ctx.save();
      ctx.globalAlpha *= crossP;
      drawCross(ctx, cx, by + boxH / 2, 110, { color: PALETTE.red, width: 12, progress: crossP });
      ctx.restore();
    }
    ctx.restore();
  }

  // The real detection: one clean box with two glowing corners.
  if (cornersP > 0.01) {
    ctx.save();
    ctx.globalAlpha *= cornersP;
    const rise = (1 - cornersP) * 24;
    // Clean box outline.
    strokeRound(ctx, bx, by + rise, boxW, boxH, 20, withAlpha(PALETTE.ink, 0.7), 5);
    // Soft fill.
    fillRound(ctx, bx, by + rise, boxW, boxH, 20, withAlpha(ACCENT, 0.05), {});
    // TL corner dot (coral).
    const tlx = bx, tly = by + rise;
    const brx = bx + boxW, bry = by + boxH + rise;
    const pulse = 1 + 0.15 * Math.sin(t * 4);
    circle(ctx, tlx, tly, 20 * pulse, { fill: withAlpha(TL_COL, 0.2) });
    circle(ctx, tlx, tly, 11, { fill: TL_COL, stroke: PALETTE.white, width: 3 });
    // BR corner dot (blue).
    circle(ctx, brx, bry, 20 * pulse, { fill: withAlpha(BR_COL, 0.2) });
    circle(ctx, brx, bry, 11, { fill: BR_COL, stroke: PALETTE.white, width: 3 });
    // Embedding thread (curved dashed line between corners).
    bezier(ctx, [[tlx, tly], [cx - 80, by - 50 + rise], [cx + 80, by + boxH + 50 + rise], [brx, bry]], {
      color: ACCENT, width: 4, dash: [8, 6], progress: cornersP,
    });
    // Labels.
    text(ctx, 'top-left', tlx - 16, tly - 22, { size: 26, weight: 700, family: 'mono', color: shade(TL_COL, -0.2), align: 'right' });
    text(ctx, 'bottom-right', brx + 16, bry + 38, { size: 26, weight: 700, family: 'mono', color: shade(BR_COL, -0.15), align: 'left' });
    ctx.restore();
  }

  // Caption pill — single line, no overlap.
  const capP = segEase(beat.local, 2.1, 2.6, easeOut);
  if (capP > 0.01) {
    ctx.save();
    ctx.globalAlpha *= capP;
    pill(ctx, 'zero anchors  ·  just two corners', cx, by + boxH + 80, {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 30, padX: 28, padY: 15, align: 'center',
      stroke: withAlpha(ACCENT, 0.2),
    });
    ctx.restore();
  }
}

// ── See: build the 3D mechanism step by step ──────────────────────────────────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;

  pill(ctx, 'PICTURE IT · TWO CORNERS, ONE BOX', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, letterSpacing: 1.2,
    alpha: segEase(beat.local, 0, 0.5, easeOut),
  });
  pill(ctx, 'beams = corner pooling · thread = embedding pairing', 72, 284, {
    bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.1), size: 26, padX: 20, padY: 10,
    alpha: segEase(beat.local, 0.15, 0.6, easeOut),
  });

  const v = new View3D({
    cx: 540, cy: 880, scale: 115,
    yaw: -0.52 + Math.sin(t * 0.3) * 0.06,
    pitch: 0.54, dist: 11,
  });

  const gridA = segEase(p, 0, 0.08, easeOut);
  const objA = segEase(p, 0.03, 0.15, easeOut);
  const tlPeak = segEase(p, 0.12, 0.30, easeOutBack);
  const brPeak = segEase(p, 0.20, 0.38, easeOutBack);
  const poolA = segEase(p, 0.38, 0.58, easeInOut);
  const embedA = segEase(p, 0.55, 0.75, easeInOut);
  const snapA = segEase(p, 0.72, 0.90, easeOut);
  const labelA = segEase(p, 0.18, 0.36, easeOut);

  drawCornerScene(ctx, v, t, {
    gridA, objA, tlPeak, brPeak, poolA, embedA, snapA, labelA,
  });
}

// ── Test: options with traps ruled out ────────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'WHICH ONE IS ANCHOR-FREE?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    A: 'dense anchors — that is SSD or RetinaNet',
    B: 'motion across frames — that is optical flow',
    C: 'per-pixel masks — that is segmentation',
  };

  let y = 310;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.1 + i * 0.14, 0.6 + i * 0.14, easeOut);
    const isCorrect = opt.correct;
    const ruledOut = !isCorrect ? segEase(beat.local, 1.0 + i * 0.25, 1.5 + i * 0.25, easeInOut) : 0;
    const state = isCorrect ? 'focus' : ruledOut > 0.5 ? 'wrong' : ruledOut > 0.05 ? 'dim' : 'idle';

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
        size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 50;
    }
    y += card.h + 16;
  });

  // Hint chip at the bottom.
  const hintP = pop(beat.local, 2.5, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: two prediction heads leave the hourglass', 540, Math.min(y + 12, 1290), {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 27, padX: 24, padY: 14, align: 'center', alpha: hintP,
    });
  }
}

// ── Why: answer banner + clean 3D mechanism ───────────────────────────────────

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optD = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.5, easeOut);

  const card = choiceCard(ctx, {
    x: 72, y: 232, w: 936, letter: optD.letter, text: optD.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });

  const banner = answerBanner(ctx, {
    x: 72, y: 232 + card.h + 16, w: 936, letter: optD.letter,
    text: 'Predicts top-left and bottom-right corner heatmaps, offsets, and embeddings to group each object — no anchors.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 30,
  });

  // 3D scene below the banner — the cleanest view of the mechanism.
  const top = 232 + card.h + 16 + banner.h + 20;
  const sceneA = segEase(beat.local, 0.4, 1.0, easeOut);
  if (sceneA > 0.01) {
    ctx.save();
    ctx.globalAlpha *= sceneA;
    const v = new View3D({
      cx: 540, cy: top + 400, scale: 100,
      yaw: -0.52 + Math.sin(t * 0.3) * 0.05,
      pitch: 0.54, dist: 11,
    });
    // Everything mostly settled; gentle continuous motion on the peaks and thread.
    const breathe = 0.92 + 0.08 * Math.sin(t * 2.2);
    drawCornerScene(ctx, v, t, {
      gridA: 1, objA: 1,
      tlPeak: breathe, brPeak: breathe,
      poolA: 1, embedA: 1, snapA: 1,
      labelA: segEase(beat.local, 0.6, 1.1, easeOut),
    });
    ctx.restore();
  }
}

// ── Recap: big takeaway + chips ───────────────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big rule: two corners make one box.
  const y0 = 480;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'two corners', 0, 0, {
    size: 104, weight: 800, family: 'display', color: TL_COL, align: 'center', letterSpacing: -3,
  });
  text(ctx, 'one box', 0, 124, {
    size: 104, weight: 800, family: 'display', color: BR_COL, align: 'center', letterSpacing: -3,
  });
  // Accent underline sweep.
  fillRound(ctx, -260, 162, 520 * segEase(beat.local, 0.3, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // Mini diagram: two dots connected by a thread, forming a box diagonal.
  const dP = segEase(beat.local, 0.5, 1.1, easeOut);
  if (dP > 0.01) {
    ctx.save();
    ctx.globalAlpha *= dP;
    const dx = 540, dy = 770;
    const bw = 300, bh = 200;
    const tlx = dx - bw / 2, tly = dy - bh / 2;
    const brx = dx + bw / 2, bry = dy + bh / 2;
    // Box outline.
    strokeRound(ctx, tlx, tly, bw, bh, 18, withAlpha(PALETTE.ink, 0.5), 4, { dash: [10, 8] });
    // Corner dots.
    const pulse = 1 + 0.12 * Math.sin(t * 4);
    circle(ctx, tlx, tly, 18 * pulse, { fill: withAlpha(TL_COL, 0.2) });
    circle(ctx, tlx, tly, 10, { fill: TL_COL, stroke: PALETTE.white, width: 3 });
    circle(ctx, brx, bry, 18 * pulse, { fill: withAlpha(BR_COL, 0.2) });
    circle(ctx, brx, bry, 10, { fill: BR_COL, stroke: PALETTE.white, width: 3 });
    // Embedding thread.
    bezier(ctx, [[tlx, tly], [dx - 60, tly - 50], [dx + 60, bry + 50], [brx, bry]], {
      color: ACCENT, width: 4, dash: [8, 6], progress: dP,
    });
    ctx.restore();
  }

  // Supporting chips.
  const chips = [
    { label: 'corner pooling', col: ACCENT },
    { label: 'embedding pairing', col: PALETTE.violet },
    { label: 'zero anchors', col: PALETTE.green },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.8 + i * 0.18, 1.3 + i * 0.18, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 1020 + i * 72, {
      bg: soft(chip.col, 0.88), fg: shade(chip.col, -0.15),
      size: 30, padX: 28, padY: 16, align: 'center', alpha: a,
    });
  });

  // Bottom mnemonic.
  const mP = segEase(beat.local, 1.3, 1.8, easeOut);
  if (mP > 0) {
    text(ctx, 'heatmaps find the corners  ·  embeddings pair them up', 540, 1310, {
      size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: mP,
    });
  }

  ctx.restore();
}

// ── Scene definition ──────────────────────────────────────────────────────────

export default defineVideo({
  id: 36,
  accent: 'rose',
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
