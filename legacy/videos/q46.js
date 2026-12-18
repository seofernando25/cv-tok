// Q46 · Stereo, Geometry & Flow — occluded pixels have no valid visible match,
// so they are masked out of the photometric warping loss. Don't punish the invisible.
//
// Visual arc: two frame planes (I0 near-left, I1 far-right) in 3D. A car slides across
// and hides the mailbox. Correspondence lines link visible pixels (green); the mailbox
// gets a broken red line (no match). The why beat shows the false error the warp would
// inject, then the occlusion mask zeroing it out before the loss is computed.

import {
  defineVideo, PALETTE, color, soft, shade, withAlpha, mix, clamp, lerp, seg, segEase,
  easeInOut, easeOut, easeOutBack, pop, rng,
  text, wrapText, pill, fillRound, strokeRound, circle, line, arrow, polygon, flow,
  choiceCard, answerBanner, questionCard, View3D, drawCheck, drawCross,
} from '../lib/kit.js';

const ACCENT = PALETTE.emerald;
const CAR_COL = '#334155';
const CAR_GLASS = '#94A3B8';
const SKY_COL = '#E0F2FE';
const ROAD_COL = '#D6D3D1';
const MAILBOX_COL = PALETTE.amber;

// ── Frame geometry (world units) ──────────────────────────────────────────────
const FRAME_W = 4.4;
const FRAME_H = 4.0;
const I0_C = [-2.6, 0, 0.5];   // near-left frame centre
const I1_C = [2.6, 0, -0.5];   // far-right frame centre

// ── Scene layout in normalized frame coords (u: 0=left..1=right, v: 0=top..1=bottom)
const SKY_V = 0.50;             // horizon line
// Mailbox (visible in I0, hidden in I1)
const MB_U0 = 0.66, MB_U1 = 0.80, MB_V0 = 0.34, MB_V1 = 0.46;  // box
const MB_POST_U = 0.73, MB_POST_V1 = 0.64;                       // post bottom
// Car positions — I1 car is tall enough to cover the mailbox
const CAR0 = { u0: 0.06, u1: 0.34, v0: 0.56, v1: 0.84 };  // I0: left, on road
const CAR1 = { u0: 0.54, u1: 0.88, v0: 0.32, v1: 0.86 };  // I1: right, covers mailbox

// Correspondence sample points (u,v) — same in both frames for static background
const BG_POINTS = [
  [0.18, 0.12], [0.42, 0.08], [0.88, 0.16], [0.12, 0.38], [0.38, 0.72], [0.92, 0.88],
];
// Car correspondence: centre of car in I0 → centre of car in I1
const CAR_PAIR = {
  from: [(CAR0.u0 + CAR0.u1) / 2, (CAR0.v0 + CAR0.v1) / 2],
  to: [(CAR1.u0 + CAR1.u1) / 2, (CAR1.v0 + CAR1.v1) / 2],
};
// Mailbox centre in I0 (no valid match in I1)
const MB_CENTRE = [(MB_U0 + MB_U1) / 2, (MB_V0 + MB_V1) / 2];

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Projector: normalized (u,v) on a frame plane → screen {x,y,visible}. */
function makeProjector(v, centre, w, h) {
  const [cx, cy, cz] = centre;
  return (u, vv) => {
    const wx = cx + (u - 0.5) * w;
    const wy = cy + (0.5 - vv) * h;
    return v.project([wx, wy, cz]);
  };
}

/** Draw a filled quad on a frame plane from normalized coords. */
function frameQuad(ctx, proj, u0, v0, u1, v1, fill, opts = {}) {
  const pts = [proj(u0, v0), proj(u1, v0), proj(u1, v1), proj(u0, v1)];
  if (pts.some((p) => !p.visible)) return;
  polygon(ctx, pts.map((p) => [p.x, p.y]), {
    fill, stroke: opts.stroke || null, width: opts.width || 2, alpha: opts.alpha ?? 1,
  });
}

/** Draw the frame border + sky + road background. */
function drawFrameBase(ctx, proj, alpha) {
  frameQuad(ctx, proj, 0, 0, 1, SKY_V, SKY_COL, { alpha });
  frameQuad(ctx, proj, 0, SKY_V, 1, 1, ROAD_COL, { alpha });
  const a = proj(0, SKY_V), b = proj(1, SKY_V);
  if (a.visible && b.visible) {
    line(ctx, a.x, a.y, b.x, b.y, { color: withAlpha(PALETTE.ink, 0.25), width: 2, alpha });
  }
  const corners = [proj(0, 0), proj(1, 0), proj(1, 1), proj(0, 1)];
  if (corners.every((c) => c.visible)) {
    polygon(ctx, corners.map((c) => [c.x, c.y]), {
      fill: null, stroke: withAlpha(PALETTE.ink, 0.35), width: 3, alpha,
    });
  }
}

/** Draw the mailbox on a frame (box + post + flag). */
function drawMailbox(ctx, proj, alpha) {
  frameQuad(ctx, proj, MB_POST_U - 0.012, MB_V1, MB_POST_U + 0.012, MB_POST_V1, '#78716C', { alpha });
  frameQuad(ctx, proj, MB_U0, MB_V0, MB_U1, MB_V1, MAILBOX_COL, {
    alpha, stroke: withAlpha(PALETTE.ink, 0.3), width: 2,
  });
  frameQuad(ctx, proj, MB_U1 - 0.02, MB_V0 + 0.02, MB_U1 + 0.04, MB_V0 + 0.07, PALETTE.red, { alpha });
}

/** Draw the car on a frame (body + window strip). */
function drawCar(ctx, proj, car, alpha) {
  frameQuad(ctx, proj, car.u0, car.v0, car.u1, car.v1, CAR_COL, {
    alpha, stroke: withAlpha(PALETTE.ink, 0.4), width: 2.5,
  });
  const wv0 = car.v0 + (car.v1 - car.v0) * 0.10;
  const wv1 = car.v0 + (car.v1 - car.v0) * 0.34;
  frameQuad(ctx, proj, car.u0 + 0.03, wv0, car.u1 - 0.03, wv1, CAR_GLASS, { alpha: alpha * 0.9 });
}

/** Draw a curved correspondence line between a point on I0 and a point on I1. */
function drawCorrespondence(ctx, proj0, proj1, uv0, uv1, opts = {}) {
  const a = proj0(uv0[0], uv0[1]);
  const b = proj1(uv1[0], uv1[1]);
  if (!a.visible || !b.visible) return;
  const col = opts.color || ACCENT;
  const prog = opts.progress ?? 1;
  const alpha = opts.alpha ?? 1;
  const midX = (a.x + b.x) / 2;
  const midY = (a.y + b.y) / 2 - 40;
  const steps = 24;
  const pts = [];
  for (let i = 0; i <= steps * prog; i++) {
    const tt = i / steps;
    const x = (1 - tt) * (1 - tt) * a.x + 2 * (1 - tt) * tt * midX + tt * tt * b.x;
    const y = (1 - tt) * (1 - tt) * a.y + 2 * (1 - tt) * tt * midY + tt * tt * b.y;
    pts.push([x, y]);
  }
  if (pts.length < 2) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.strokeStyle = color(col);
  ctx.lineWidth = opts.width || 4;
  ctx.lineCap = 'round';
  if (opts.dash) ctx.setLineDash(opts.dash);
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  pts.slice(1).forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.stroke();
  ctx.restore();
  if (prog > 0.95) {
    circle(ctx, a.x, a.y, 7, { fill: col, alpha });
    circle(ctx, b.x, b.y, 7, { fill: col, alpha });
  }
}

// ── Beat: hook ────────────────────────────────────────────────────────────────
function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 260, w: 936, text: env.entry.question, accent: ACCENT, size: 46, p: appear,
    kicker: 'THE QUESTION · Q46',
  });

  const cy = card.y + card.h + 90;
  const reveal = segEase(beat.local, 0.6, 1.4, easeOut);
  if (reveal <= 0) return;
  ctx.save();
  ctx.globalAlpha *= reveal;

  const mw = 380, mh = 240, gap = 60;
  const x0 = 540 - mw - gap / 2;
  const x1 = 540 + gap / 2;

  // Mini frame I0
  fillRound(ctx, x0, cy, mw, mh, 20, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.3), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.08)', blur: 20, y: 8 },
  });
  fillRound(ctx, x0 + 12, cy + 12, mw - 24, mh * 0.5, 12, SKY_COL, {});
  fillRound(ctx, x0 + 12, cy + 12 + mh * 0.5, mw - 24, mh * 0.5 - 24, 12, ROAD_COL, {});
  fillRound(ctx, x0 + mw * 0.66, cy + mh * 0.30, 40, 30, 6, MAILBOX_COL, {});
  fillRound(ctx, x0 + mw * 0.72, cy + mh * 0.30 + 30, 6, 44, 3, '#78716C', {});
  fillRound(ctx, x0 + mw * 0.08, cy + mh * 0.60, mw * 0.26, mh * 0.24, 10, CAR_COL, {});
  pill(ctx, 'I0', x0 + 16, cy + 10, { bg: ACCENT, fg: PALETTE.white, size: 26, padX: 14, padY: 6 });

  // Mini frame I1
  fillRound(ctx, x1, cy, mw, mh, 20, PALETTE.white, {
    stroke: withAlpha(PALETTE.ink, 0.2), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.08)', blur: 20, y: 8 },
  });
  fillRound(ctx, x1 + 12, cy + 12, mw - 24, mh * 0.5, 12, SKY_COL, {});
  fillRound(ctx, x1 + 12, cy + 12 + mh * 0.5, mw - 24, mh * 0.5 - 24, 12, ROAD_COL, {});
  fillRound(ctx, x1 + mw * 0.54, cy + mh * 0.32, mw * 0.32, mh * 0.48, 10, CAR_COL, {});
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);
  text(ctx, '?', x1 + mw * 0.72, cy + mh * 0.42, {
    size: 64 + pulse * 8, weight: 800, family: 'display', color: PALETTE.red, align: 'center', baseline: 'middle',
  });
  pill(ctx, 'I1', x1 + 16, cy + 10, { bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 14, padY: 6 });

  arrow(ctx, x0 + mw + 8, cy + mh / 2, x1 - 8, cy + mh / 2, {
    color: ACCENT, width: 5, head: 18, progress: segEase(beat.local, 1.0, 1.6, easeOut),
  });

  text(ctx, 'the mailbox vanished. should the loss care?', 540, cy + mh + 56, {
    size: 30, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
    alpha: segEase(beat.local, 1.2, 1.8, easeOut),
  });
  ctx.restore();
}

// ── Beat: see ─────────────────────────────────────────────────────────────────
function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const local = beat.local;

  const v = new View3D({
    cx: 540, cy: 720, scale: 105,
    yaw: -0.08 + Math.sin(t * 0.25) * 0.03,
    pitch: 0.15, dist: 16,
  });
  const proj0 = makeProjector(v, I0_C, FRAME_W, FRAME_H);
  const proj1 = makeProjector(v, I1_C, FRAME_W, FRAME_H);

  const framesIn = segEase(local, 0, 0.7, easeOut);
  const sceneIn = segEase(local, 0.5, 1.2, easeOut);
  const linesIn = segEase(local, 1.3, 2.5, easeOut);
  const mbIndicator = segEase(local, 2.3, 3.1, easeOut);

  ctx.save();
  ctx.globalAlpha *= framesIn;

  // ── I0 frame (left, near) ──
  drawFrameBase(ctx, proj0, 1);
  if (sceneIn > 0) {
    ctx.save();
    ctx.globalAlpha *= sceneIn;
    drawMailbox(ctx, proj0, 1);
    drawCar(ctx, proj0, CAR0, 1);
    ctx.restore();
  }
  const l0 = proj0(0.5, -0.07);
  if (l0.visible) {
    pill(ctx, 'I0 · reference', l0.x, l0.y - 22, {
      bg: ACCENT, fg: PALETTE.white, size: 26, padX: 18, padY: 9, align: 'center',
    });
  }

  // ── I1 frame (right, far) ──
  drawFrameBase(ctx, proj1, 1);
  if (sceneIn > 0) {
    ctx.save();
    ctx.globalAlpha *= sceneIn;
    drawCar(ctx, proj1, CAR1, 1);
    ctx.restore();
  }
  const l1 = proj1(0.5, -0.07);
  if (l1.visible) {
    pill(ctx, 'I1 · next frame', l1.x, l1.y - 22, {
      bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 18, padY: 9, align: 'center',
    });
  }

  // ── Correspondence lines ──
  if (linesIn > 0) {
    BG_POINTS.forEach((uv, i) => {
      const prog = segEase(local, 1.3 + i * 0.10, 1.9 + i * 0.10, easeOut);
      if (prog <= 0) return;
      drawCorrespondence(ctx, proj0, proj1, uv, uv, {
        color: ACCENT, progress: prog, width: 3.5, alpha: 0.65,
      });
    });
    const carProg = segEase(local, 1.9, 2.7, easeOut);
    if (carProg > 0) {
      drawCorrespondence(ctx, proj0, proj1, CAR_PAIR.from, CAR_PAIR.to, {
        color: ACCENT, progress: carProg, width: 6, alpha: 0.95,
      });
      if (carProg >= 1) {
        const a = proj0(CAR_PAIR.from[0], CAR_PAIR.from[1]);
        const b = proj1(CAR_PAIR.to[0], CAR_PAIR.to[1]);
        if (a.visible && b.visible) {
          flow(ctx, [[a.x, a.y], [b.x, b.y]], { t, count: 3, color: ACCENT, size: 9, speed: 0.5, alpha: 0.9 });
        }
      }
    }
  }

  // ── Mailbox "no match" indicator ──
  if (mbIndicator > 0) {
    const mbA = proj0(MB_CENTRE[0], MB_CENTRE[1]);
    const mbB = proj1(MB_CENTRE[0], MB_CENTRE[1]);
    if (mbA.visible && mbB.visible) {
      ctx.save();
      ctx.globalAlpha *= mbIndicator;
      // Broken red dashed line from mailbox toward I1
      ctx.strokeStyle = withAlpha(PALETTE.red, 0.75);
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 12]);
      ctx.beginPath();
      ctx.moveTo(mbA.x, mbA.y);
      const midX = (mbA.x + mbB.x) / 2;
      const midY = (mbA.y + mbB.y) / 2 - 30;
      ctx.quadraticCurveTo(midX, midY, lerp(mbA.x, mbB.x, 0.55), lerp(mbA.y, mbB.y, 0.55));
      ctx.stroke();
      ctx.setLineDash([]);
      // Red X where the match would be
      const xx = lerp(mbA.x, mbB.x, 0.60);
      const xy = lerp(mbA.y, mbB.y, 0.60) - 15;
      drawCross(ctx, xx, xy, 18, { color: PALETTE.red, width: 7, progress: mbIndicator });
      // "no match" label
      text(ctx, 'no match', (mbA.x + xx) / 2, (mbA.y + xy) / 2 - 55, {
        size: 30, weight: 700, family: 'body', color: PALETTE.red, align: 'center',
      });
      // Pulsing ring around mailbox in I0
      const pulse = 0.5 + 0.5 * Math.sin(t * 4);
      circle(ctx, mbA.x, mbA.y, 26 + pulse * 6, {
        stroke: PALETTE.red, width: 5, alpha: 0.85 * mbIndicator,
      });
      ctx.restore();
    }
  }

  ctx.restore();

  // ── Bottom legend ──
  const legendY = 1120;
  const legendIn = segEase(local, 2.7, 3.3, easeOut);
  if (legendIn > 0) {
    ctx.save();
    ctx.globalAlpha *= legendIn;
    circle(ctx, 200, legendY, 11, { fill: ACCENT });
    text(ctx, 'valid match · low error', 224, legendY + 2, {
      size: 28, weight: 600, family: 'body', color: PALETTE.inkSoft, baseline: 'middle',
    });
    circle(ctx, 580, legendY, 11, { fill: PALETTE.red });
    text(ctx, 'occluded · no match', 604, legendY + 2, {
      size: 28, weight: 600, family: 'body', color: PALETTE.inkSoft, baseline: 'middle',
    });
    ctx.restore();
  }
}

// ── Beat: test ────────────────────────────────────────────────────────────────
function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'WHY MASK OCCLUDED PIXELS?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = [
    'occlusion is about visibility, not infinite speed',
    'warping samples pixels; it never negates them',
    'loss stays differentiable; the match is invalid',
    '',
  ];

  let y = 310;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.10 + i * 0.14, 0.55 + i * 0.14, easeOut);
    const settled = segEase(beat.local, 1.1 + i * 0.25, 1.6 + i * 0.25, easeInOut);
    const isCorrect = opt.correct;
    const useState = isCorrect ? 'focus' : settled > 0.5 ? 'dim' : 'idle';
    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: 936, letter: opt.letter, text: opt.text,
      state: useState, accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });
    y += card.h + 12;

    if (!isCorrect && settled > 0.05) {
      ctx.save();
      ctx.globalAlpha *= clamp(settled);
      const tagH = 52;
      fillRound(ctx, 72, y, 936, tagH, 14, withAlpha(PALETTE.redSoft, 0.85), {
        stroke: withAlpha(PALETTE.red, 0.2), strokeWidth: 2,
      });
      fillRound(ctx, 72, y, 8, tagH, 4, PALETTE.red, {});
      drawCross(ctx, 116, y + tagH / 2, 14, { color: PALETTE.red, width: 5, progress: settled });
      text(ctx, traps[i], 148, y + tagH / 2, {
        size: 26, weight: 600, family: 'body', color: PALETTE.redInk, baseline: 'middle',
      });
      ctx.restore();
      y += tagH + 14;
    } else {
      y += 14;
    }
  });

  const hintIn = pop(beat.local, 2.5, 0.5);
  if (hintIn > 0) {
    pill(ctx, 'hint: a hidden pixel has no true correspondence', 540, y + 10, {
      bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.2), size: 26, padX: 24, padY: 13,
      align: 'center', alpha: hintIn,
    });
  }
}

// ── Beat: why ─────────────────────────────────────────────────────────────────
function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const local = beat.local;
  const optD = env.entry.options.find((o) => o.correct);
  const enter = segEase(local, 0, 0.55, easeOut);

  choiceCard(ctx, {
    x: 72, y: 225, w: 936, letter: optD.letter, text: optD.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });
  const banner = answerBanner(ctx, {
    x: 72, y: 335, w: 936, letter: optD.letter,
    text: 'A hidden pixel has no true correspondence, so penalizing its color mismatch injects false error.',
    accent: ACCENT, appear: segEase(local, 0.25, 0.9, easeOut), size: 31,
  });

  const mechTop = 335 + banner.h + 40;
  const mechIn = segEase(local, 0.7, 1.3, easeOut);
  if (mechIn <= 0) return;

  ctx.save();
  ctx.globalAlpha *= mechIn;

  const tileW = 170, tileH = 120;
  const cx = 540;

  // ── Row 1: the false error (y ~mechTop) ──
  const row1Y = mechTop + 30;
  const row1Label = segEase(local, 0.9, 1.4, easeOut);
  if (row1Label > 0) {
    text(ctx, 'Warping samples the wrong color:', cx, row1Y - 10, {
      size: 28, weight: 700, family: 'body', color: PALETTE.inkSoft, align: 'center', alpha: row1Label,
    });
  }

  const r1TileY = row1Y + 30;
  // I0 mailbox tile
  const t0x = cx - 340;
  const t0In = segEase(local, 1.0, 1.5, easeOut);
  if (t0In > 0) {
    ctx.save();
    ctx.globalAlpha *= t0In;
    fillRound(ctx, t0x, r1TileY, tileW, tileH, 18, MAILBOX_COL, {
      stroke: withAlpha(PALETTE.ink, 0.3), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.1)', blur: 16, y: 6 },
    });
    text(ctx, 'I0', t0x + tileW / 2, r1TileY + tileH / 2 - 8, {
      size: 34, weight: 800, family: 'display', color: PALETTE.white, align: 'center', baseline: 'middle',
    });
    text(ctx, 'mailbox', t0x + tileW / 2, r1TileY + tileH / 2 + 26, {
      size: 26, weight: 600, family: 'body', color: withAlpha(PALETTE.white, 0.9), align: 'center', baseline: 'middle',
    });
    ctx.restore();
  }

  // Arrow: warp
  const arr1In = segEase(local, 1.3, 1.8, easeOut);
  if (arr1In > 0) {
    arrow(ctx, t0x + tileW + 12, r1TileY + tileH / 2, t0x + tileW + 88, r1TileY + tileH / 2, {
      color: PALETTE.red, width: 5, head: 18, progress: arr1In,
    });
    text(ctx, 'warp', t0x + tileW + 50, r1TileY + tileH / 2 - 32, {
      size: 26, weight: 700, family: 'mono', color: PALETTE.red, align: 'center', alpha: arr1In,
    });
  }

  // I1 car tile (what the warp samples)
  const t1x = t0x + tileW + 100;
  const t1In = segEase(local, 1.5, 2.0, easeOut);
  if (t1In > 0) {
    ctx.save();
    ctx.globalAlpha *= t1In;
    fillRound(ctx, t1x, r1TileY, tileW, tileH, 18, CAR_COL, {
      stroke: withAlpha(PALETTE.ink, 0.3), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.1)', blur: 16, y: 6 },
    });
    text(ctx, 'I1', t1x + tileW / 2, r1TileY + tileH / 2 - 8, {
      size: 34, weight: 800, family: 'display', color: PALETTE.white, align: 'center', baseline: 'middle',
    });
    text(ctx, 'car', t1x + tileW / 2, r1TileY + tileH / 2 + 26, {
      size: 26, weight: 600, family: 'body', color: withAlpha(PALETTE.white, 0.9), align: 'center', baseline: 'middle',
    });
    ctx.restore();
  }

  // Arrow: compare
  const arr2In = segEase(local, 1.8, 2.3, easeOut);
  if (arr2In > 0) {
    arrow(ctx, t1x + tileW + 12, r1TileY + tileH / 2, t1x + tileW + 88, r1TileY + tileH / 2, {
      color: PALETTE.red, width: 5, head: 18, progress: arr2In,
    });
  }

  // False error bar (red, tall)
  const errX = t1x + tileW + 100;
  const errW = 110;
  const errIn = segEase(local, 2.0, 2.5, easeOut);
  if (errIn > 0) {
    ctx.save();
    ctx.globalAlpha *= errIn;
    const barH = 130 * errIn;
    fillRound(ctx, errX, r1TileY + tileH - barH, errW, barH, 12, PALETTE.red, {
      shadow: { color: withAlpha(PALETTE.red, 0.3), blur: 16, y: 6 },
    });
    text(ctx, 'FALSE', errX + errW / 2, r1TileY + tileH / 2 - 12, {
      size: 26, weight: 800, family: 'mono', color: PALETTE.white, align: 'center', baseline: 'middle',
    });
    text(ctx, 'ERROR', errX + errW / 2, r1TileY + tileH / 2 + 18, {
      size: 26, weight: 800, family: 'mono', color: PALETTE.white, align: 'center', baseline: 'middle',
    });
    text(ctx, 'high', errX + errW / 2, r1TileY + tileH + 34, {
      size: 26, weight: 800, family: 'mono', color: PALETTE.red, align: 'center',
    });
    ctx.restore();
  }

  // ── Row 2: the mask fixes it (y ~mechTop + 280) ──
  const row2Y = mechTop + 330;
  const row2In = segEase(local, 2.6, 3.2, easeOut);
  if (row2In > 0) {
    ctx.save();
    ctx.globalAlpha *= row2In;

    text(ctx, 'The occlusion mask drops it:', cx, row2Y - 10, {
      size: 28, weight: 700, family: 'body', color: ACCENT, align: 'center',
    });

    const r2TileY = row2Y + 30;
    // Masked I0 tile
    fillRound(ctx, t0x, r2TileY, tileW, tileH, 18, withAlpha(MAILBOX_COL, 0.35), {
      stroke: withAlpha(PALETTE.ink, 0.2), strokeWidth: 2.5,
    });
    // Diagonal mask stripes
    ctx.save();
    ctx.beginPath();
    ctx.rect(t0x, r2TileY, tileW, tileH);
    ctx.clip();
    ctx.strokeStyle = withAlpha(PALETTE.ink, 0.18);
    ctx.lineWidth = 5;
    for (let d = -tileH; d < tileW + tileH; d += 20) {
      ctx.beginPath();
      ctx.moveTo(t0x + d, r2TileY);
      ctx.lineTo(t0x + d + tileH, r2TileY + tileH);
      ctx.stroke();
    }
    ctx.restore();
    // MASK badge
    fillRound(ctx, t0x + tileW / 2 - 55, r2TileY + tileH / 2 - 22, 110, 44, 12, PALETTE.ink, {});
    text(ctx, 'MASK', t0x + tileW / 2, r2TileY + tileH / 2 + 2, {
      size: 26, weight: 800, family: 'mono', color: ACCENT, align: 'center', baseline: 'middle',
      letterSpacing: 2,
    });

    // Arrow
    arrow(ctx, t0x + tileW + 12, r2TileY + tileH / 2, t0x + tileW + 200, r2TileY + tileH / 2, {
      color: ACCENT, width: 5, head: 18, progress: segEase(local, 2.9, 3.4, easeOut),
    });

    // Zeroed error: green check + "0"
    const zeroX = t0x + tileW + 220;
    const zeroIn = segEase(local, 3.1, 3.6, easeOut);
    if (zeroIn > 0) {
      ctx.save();
      ctx.globalAlpha *= zeroIn;
      fillRound(ctx, zeroX, r2TileY, 140, tileH, 18, soft(ACCENT, 0.88), {
        stroke: withAlpha(ACCENT, 0.5), strokeWidth: 3,
        shadow: { color: withAlpha(ACCENT, 0.2), blur: 16, y: 6 },
      });
      drawCheck(ctx, zeroX + 70, r2TileY + tileH / 2, 30, {
        color: ACCENT, width: 10, progress: zeroIn,
      });
      text(ctx, 'error = 0', zeroX + 70, r2TileY + tileH + 34, {
        size: 28, weight: 800, family: 'mono', color: shade(ACCENT, -0.2), align: 'center',
      });
      ctx.restore();
    }

    ctx.restore();
  }

  // ── Bottom summary ──
  const summaryIn = segEase(local, 3.6, 4.2, easeOut);
  if (summaryIn > 0) {
    pill(ctx, 'loss = sum over visible pixels only', 540, mechTop + 560, {
      bg: PALETTE.ink, fg: PALETTE.paper, size: 28, padX: 28, padY: 14,
      align: 'center', alpha: summaryIn, letterSpacing: 0.5,
    });
  }

  ctx.restore();
}

// ── Beat: recap ───────────────────────────────────────────────────────────────
function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 280, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  const y0 = 480;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'No match →', 0, 0, {
    size: 92, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -2,
  });
  text(ctx, 'no penalty', 0, 110, {
    size: 92, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -2,
  });
  fillRound(ctx, -220, 140, 440 * segEase(beat.local, 0.3, 1.0, easeOut), 10, 5, ACCENT, {});
  ctx.restore();

  const chips = [
    { label: 'occlusion mask', col: ACCENT },
    { label: 'photometric loss', col: PALETTE.teal },
    { label: 'valid correspondence', col: PALETTE.amber },
  ];
  const chipY = 780;
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.5 + i * 0.18, 1.1 + i * 0.18, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, chipY + i * 72 + (1 - a) * 20, {
      bg: soft(chip.col, 0.86), fg: shade(chip.col, -0.15), size: 30, padX: 28, padY: 15,
      align: 'center', alpha: a,
    });
  });

  // Mini visual: mailbox with mask
  const miniY = 1090;
  const miniIn = segEase(beat.local, 1.2, 1.8, easeOut);
  if (miniIn > 0) {
    ctx.save();
    ctx.globalAlpha *= miniIn;
    const mw = 220, mh = 140;
    const mx = 540 - mw / 2;
    fillRound(ctx, mx, miniY, mw, mh, 16, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.3), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.08)', blur: 18, y: 8 },
    });
    fillRound(ctx, mx + 10, miniY + 10, mw - 20, mh * 0.5, 10, SKY_COL, {});
    fillRound(ctx, mx + 10, miniY + 10 + mh * 0.5, mw - 20, mh * 0.5 - 20, 10, ROAD_COL, {});
    fillRound(ctx, mx + mw * 0.60, miniY + mh * 0.28, 34, 26, 5, MAILBOX_COL, {});
    fillRound(ctx, mx + mw * 0.65, miniY + mh * 0.28 + 26, 5, 36, 2, '#78716C', {});
    // Mask overlay (diagonal stripes)
    ctx.save();
    ctx.beginPath();
    ctx.rect(mx + mw * 0.53, miniY + mh * 0.20, mw * 0.28, mh * 0.38);
    ctx.clip();
    ctx.strokeStyle = withAlpha(PALETTE.ink, 0.25);
    ctx.lineWidth = 4;
    for (let d = -mh; d < mw; d += 16) {
      ctx.beginPath();
      ctx.moveTo(mx + d, miniY);
      ctx.lineTo(mx + d + mh, miniY + mh);
      ctx.stroke();
    }
    ctx.restore();
    strokeRound(ctx, mx + mw * 0.53, miniY + mh * 0.20, mw * 0.28, mh * 0.38, 8, ACCENT, 3);
    text(ctx, 'masked', mx + mw * 0.67, miniY + mh + 32, {
      size: 26, weight: 700, family: 'mono', color: ACCENT, align: 'center',
    });
    ctx.restore();
  }

  ctx.restore();
}

// ── Main export ───────────────────────────────────────────────────────────────
export default defineVideo({
  id: 46,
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
