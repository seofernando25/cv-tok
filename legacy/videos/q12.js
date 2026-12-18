// Q12 · Architectures & Training — the transfer-learning recipe.
// Freeze the pre-trained backbone, drop the old head, train a fresh task head.
// Visual arc: a 3D tower of cool-blue backbone blocks locked on a plinth; the grey old
// head unplugs (spark) and falls away; warm amber new-head blocks drop in and alone
// receive updates. Data (violet) rises through the whole tower; updates (amber) orbit
// only the new head.

import {
  defineVideo, PALETTE, soft, withAlpha, mix, clamp, lerp, segEase,
  easeIn, easeInOut, easeOut,
  text, pill, fillRound, circle, line, arrow,
  choiceCard, answerBanner, questionCard, View3D,
} from '../lib/kit.js';

const ACCENT = PALETTE.violet; // module accent — data flow, highlights
const FROZEN = PALETTE.blue; // cool blue — frozen backbone
const FROZEN_DEEP = '#1D4ED8';
const WARM = PALETTE.amber; // warm amber — trainable new head
const WARM_DEEP = '#B45309';
const OLD = PALETTE.slate; // grey — the old classification head

// ── Tower geometry (world units; y is up) ────────────────────────────────────
const PLINTH = { w: 3.5, h: 0.22, d: 3.5 };
const BB_N = 4;
const BB = { w: 2.3, h: 0.56, d: 2.3, gap: 0.08 };
const HD = { w: 1.7, h: 0.46, d: 1.7, gap: 0.08 };
const PLINTH_TOP = PLINTH.h;
const bbY = (i) => PLINTH_TOP + BB.h / 2 + i * (BB.h + BB.gap);
const BB_TOP = PLINTH_TOP + BB_N * (BB.h + BB.gap);
const hdY = (j) => BB_TOP + HD.h / 2 + j * (HD.h + HD.gap);
const TOWER_TOP = BB_TOP + 2 * (HD.h + HD.gap);
const HEAD_MID = (BB_TOP + TOWER_TOP) / 2;
const STREAM_X = -BB.w / 2 - 0.45;
const STREAM_Z = BB.d / 2 + 0.3;

// ── Small 2D glyphs ──────────────────────────────────────────────────────────

function drawLock(ctx, x, y, s, col, alpha = 1) {
  if (alpha <= 0.01 || s <= 0) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.strokeStyle = col;
  ctx.lineWidth = Math.max(2, s * 0.15);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y - s * 0.02, s * 0.3, Math.PI, 0);
  ctx.stroke();
  fillRound(ctx, x - s * 0.42, y - s * 0.08, s * 0.84, s * 0.6, s * 0.14, col, {});
  circle(ctx, x, y + s * 0.18, s * 0.09, { fill: PALETTE.white });
  ctx.restore();
}

function drawBolt(ctx, x, y, s, col, alpha = 1) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x + s * 0.14, y - s * 0.55);
  ctx.lineTo(x - s * 0.34, y + s * 0.1);
  ctx.lineTo(x - s * 0.04, y + s * 0.1);
  ctx.lineTo(x - s * 0.16, y + s * 0.55);
  ctx.lineTo(x + s * 0.36, y - s * 0.12);
  ctx.lineTo(x + s * 0.06, y - s * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSpark(ctx, x, y, r, col, alpha = 1) {
  if (alpha <= 0.01 || r <= 0) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.strokeStyle = col;
  ctx.lineWidth = Math.max(2, r * 0.12);
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.35;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4);
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    ctx.stroke();
  }
  circle(ctx, x, y, r * 0.26, { fill: col });
  ctx.restore();
}

// Label pill anchored to a projected 3D point; y is centered on the point.
function tagAt(ctx, v, str, world, opts = {}) {
  const { dx = 0, dy = 0, align = 'left', bg, fg, size = 26, alpha = 1, stroke = null } = opts;
  if (alpha <= 0.01) return null;
  const p = v.project(world);
  if (!p.visible) return null;
  const padY = 10;
  return pill(ctx, str, p.x + dx, p.y + dy - (size + padY * 2) / 2, {
    align, bg, fg, size, padX: 16, padY, alpha, stroke, strokeWidth: 2,
  });
}

// ── The tower ────────────────────────────────────────────────────────────────
// st: { bbAppear:[4], lockAlpha, oldShow, oldFall, plug, spark,
//       newAppear:[2], glow, dataAlpha, updateAlpha }
function drawTower(ctx, v, t, st) {
  v.grid(ctx, { plane: 'xz', at: 0, a: [-2.7, 2.7], b: [-2.7, 2.7], step: 0.675, color: PALETTE.ink, alpha: 0.055, width: 2 });

  // warm halo behind the trainable head
  if (st.glow > 0.01) {
    const c = v.project([0, HEAD_MID, 0]);
    if (c.visible) {
      const r = 170 * c.k * (0.94 + 0.06 * Math.sin(t * 3.1));
      const g = ctx.createRadialGradient(c.x, c.y, 8, c.x, c.y, r);
      g.addColorStop(0, withAlpha(WARM, 0.2 * st.glow));
      g.addColorStop(1, withAlpha(WARM, 0));
      ctx.save();
      ctx.fillStyle = g;
      ctx.fillRect(c.x - r, c.y - r, r * 2, r * 2);
      ctx.restore();
    }
  }

  // plinth
  v.box(ctx, {
    x: 0, y: PLINTH.h / 2, z: 0, w: PLINTH.w, h: PLINTH.h, d: PLINTH.d,
    fill: soft(PALETTE.ink, 0.9), stroke: withAlpha(PALETTE.ink, 0.16), strokeWidth: 2,
  });

  // backbone blocks, bottom to top (higher blocks sit closer to the camera)
  for (let i = 0; i < BB_N; i++) {
    const a = clamp(st.bbAppear[i] ?? 1);
    if (a <= 0.01) continue;
    const e = easeOut(a);
    v.box(ctx, {
      x: 0, y: bbY(i) - (1 - e) * 0.85, z: 0,
      w: BB.w * lerp(0.72, 1, e), h: BB.h, d: BB.d * lerp(0.72, 1, e),
      fill: i % 2 === 0 ? soft(FROZEN, 0.58) : soft(FROZEN, 0.74),
      stroke: withAlpha(FROZEN, 0.38), strokeWidth: 2.5,
      alpha: clamp(a * 1.6),
    });
  }

  // lock badges on the front face of each risen block
  if (st.lockAlpha > 0.01) {
    for (let i = 0; i < BB_N; i++) {
      const a = clamp(st.bbAppear[i] ?? 1);
      if (a < 0.55) continue;
      const p = v.project([0, bbY(i), BB.d / 2 + 0.02]);
      if (!p.visible) continue;
      drawLock(ctx, p.x, p.y, 30 * p.k, FROZEN_DEEP, st.lockAlpha * clamp((a - 0.55) / 0.45));
    }
  }

  // data stream rising along the front-left edge, through the whole tower
  if (st.dataAlpha > 0.01) {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const f = (((t * 0.2 + i / n) % 1) + 1) % 1;
      const p = v.project([STREAM_X, lerp(0.3, TOWER_TOP + 0.1, f), STREAM_Z]);
      if (!p.visible) continue;
      const fade = Math.sin(Math.PI * clamp(f * 1.06));
      circle(ctx, p.x, p.y, 7.5 * p.k, { fill: ACCENT, alpha: st.dataAlpha * (0.25 + 0.75 * fade) });
    }
  }

  // old head: sits plugged in, then unplugs and falls away
  if (st.oldShow > 0.01) {
    const f = clamp(st.oldFall || 0);
    if (f <= 0.001) {
      for (let j = 0; j < 2; j++) {
        v.box(ctx, {
          x: 0, y: hdY(j), z: 0, w: HD.w, h: HD.h, d: HD.d,
          fill: soft(OLD, 0.5), stroke: withAlpha(PALETTE.white, 0.9), strokeWidth: 2.5, alpha: st.oldShow,
        });
      }
      if (st.plug > 0.01) {
        const p = v.project([0, BB_TOP + 0.03, HD.d / 2 + 0.06]);
        if (p.visible) {
          ctx.save();
          ctx.globalAlpha *= st.oldShow * st.plug;
          fillRound(ctx, p.x - 20 * p.k, p.y - 7 * p.k, 40 * p.k, 14 * p.k, 6 * p.k, PALETTE.inkSoft, {});
          line(ctx, p.x, p.y - 7 * p.k, p.x, p.y - (7 + 22 * st.plug) * p.k, { color: PALETTE.inkSoft, width: 6 * p.k });
          ctx.restore();
        }
      }
    } else {
      const dx = f * 1.7;
      const dy = -f * 2.3;
      const dz = f * 2.4;
      const shrink = 1 - 0.3 * f;
      const alpha = st.oldShow * (1 - 0.9 * f);
      for (let j = 0; j < 2; j++) {
        v.box(ctx, {
          x: dx, y: hdY(j) + dy, z: dz,
          w: HD.w * shrink, h: HD.h * shrink, d: HD.d * shrink,
          fill: soft(OLD, 0.5), stroke: withAlpha(PALETTE.white, 0.7), strokeWidth: 2, alpha,
        });
      }
      const streak = clamp((f - 0.15) / 0.3);
      const c = v.project([dx, hdY(1) + dy + 0.4, dz]);
      if (c.visible && streak > 0.01 && alpha > 0.05) {
        ctx.save();
        ctx.globalAlpha *= alpha * 0.5 * streak;
        for (let k = -1; k <= 1; k++) {
          const len = (14 + 34 * f + 10 * Math.abs(k)) * c.k;
          line(ctx, c.x + k * 24 * c.k, c.y - 6 * c.k, c.x + k * 24 * c.k, c.y - 6 * c.k - len, { color: OLD, width: 5 * c.k });
        }
        ctx.restore();
      }
    }
    if (st.spark > 0.01) {
      const p = v.project([0, BB_TOP + 0.28, HD.d / 2 + 0.12]);
      if (p.visible) drawSpark(ctx, p.x, p.y, 36 * p.k * (0.7 + 0.3 * st.spark), WARM, st.spark);
    }
  }

  // new head blocks dropping into place
  for (let j = 0; j < 2; j++) {
    const a = clamp(st.newAppear[j] ?? 0);
    if (a <= 0.01) continue;
    const e = easeOut(a);
    const pulse = st.glow > 0.01 ? 0.5 + 0.5 * Math.sin(t * 4.5 + j * 1.3) : 0;
    v.box(ctx, {
      x: 0, y: hdY(j) + (1 - e) * 1.5, z: 0, w: HD.w, h: HD.h, d: HD.d,
      fill: mix(soft(WARM, 0.55), soft(WARM, 0.22), st.glow * 0.85),
      stroke: st.glow > 0.01 ? withAlpha(WARM, (0.3 + 0.45 * pulse) * st.glow) : withAlpha(PALETTE.white, 0.9),
      strokeWidth: st.glow > 0.01 ? 4 : 2.5,
      alpha: clamp(a * 1.6),
    });
  }

  // update particles orbiting only the new head (front half stays visible)
  if (st.updateAlpha > 0.01) {
    const n = 9;
    for (let i = 0; i < n; i++) {
      const ang = t * 1.7 + (i / n) * Math.PI * 2;
      if (Math.sin(ang) < -0.25) continue;
      const yy = lerp(BB_TOP + 0.2, TOWER_TOP - 0.12, (i % 3) / 2);
      const r = HD.w / 2 + 0.55;
      const p = v.project([Math.cos(ang) * r, yy + Math.sin(ang * 2 + i) * 0.07, Math.sin(ang) * r]);
      if (!p.visible) continue;
      const tw = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(ang * 3 + i * 1.7));
      circle(ctx, p.x, p.y, 7 * p.k, { fill: WARM, alpha: st.updateAlpha * tw });
    }
  }
}

// ── Hook: the question + a miniature of the whole recipe ─────────────────────

function drawHook(ctx, t, env) {
  const p = env.phase('hook').p;
  questionCard(ctx, {
    x: 72, y: 250, w: 936, text: env.entry.question, accent: ACCENT, size: 44,
    p: segEase(p, 0, 0.1, easeOut), kicker: 'THE QUESTION · Q12',
  });

  const v = new View3D({ cx: 540, cy: 1120, scale: 86, yaw: -0.5 + Math.sin(t * 0.25) * 0.05, pitch: 0.36, dist: 13 });
  drawTower(ctx, v, t, {
    bbAppear: [0, 1, 2, 3].map((i) => segEase(p, 0.02 + i * 0.04, 0.12 + i * 0.04, easeOut)),
    lockAlpha: segEase(p, 0.26, 0.34, easeOut),
    oldShow: segEase(p, 0.18, 0.26, easeOut) * (1 - segEase(p, 0.6, 0.68, easeInOut)),
    oldFall: segEase(p, 0.42, 0.56, easeIn),
    plug: 1 - segEase(p, 0.36, 0.42, easeInOut),
    spark: segEase(p, 0.38, 0.44, easeOut) * (1 - segEase(p, 0.5, 0.58, easeInOut)),
    newAppear: [0, 1].map((j) => segEase(p, 0.6 + j * 0.05, 0.72 + j * 0.05, easeOut)),
    glow: segEase(p, 0.74, 0.84, easeOut),
    dataAlpha: segEase(p, 0.14, 0.24, easeOut) * 0.85,
    updateAlpha: segEase(p, 0.78, 0.9, easeOut),
  });
  tagAt(ctx, v, 'frozen', [BB.w / 2, bbY(1.5), -BB.d / 2], { dx: 24, bg: soft(FROZEN, 0.85), fg: FROZEN_DEEP, size: 25, alpha: segEase(p, 0.28, 0.36, easeOut) });
  tagAt(ctx, v, 'trainable', [HD.w / 2, hdY(0.5), -HD.d / 2], { dx: 24, bg: soft(WARM, 0.85), fg: WARM_DEEP, size: 25, alpha: segEase(p, 0.76, 0.86, easeOut) });

  const capA = segEase(p, 0.1, 0.22, easeOut);
  if (capA > 0.01) {
    text(ctx, 'a pre-trained network gets a new job', 540, 1300, {
      size: 30, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: capA,
    });
  }
}

// ── See: build the recipe step by step ───────────────────────────────────────

function drawSee(ctx, t, env) {
  const p = env.phase('see').p;
  pill(ctx, 'PICTURE IT · THE RECIPE', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 22, padY: 12, letterSpacing: 1.2,
    alpha: segEase(p, 0, 0.06, easeOut),
  });

  const v = new View3D({ cx: 540, cy: 1150, scale: 118, yaw: -0.5 + Math.sin(t * 0.25) * 0.06, pitch: 0.38, dist: 13 });
  drawTower(ctx, v, t, {
    bbAppear: [0, 1, 2, 3].map((i) => segEase(p, 0.02 + i * 0.04, 0.12 + i * 0.04, easeOut)),
    lockAlpha: segEase(p, 0.24, 0.32, easeOut),
    oldShow: segEase(p, 0.18, 0.26, easeOut) * (1 - segEase(p, 0.56, 0.64, easeInOut)),
    oldFall: segEase(p, 0.42, 0.54, easeIn),
    plug: 1 - segEase(p, 0.36, 0.42, easeInOut),
    spark: segEase(p, 0.38, 0.44, easeOut) * (1 - segEase(p, 0.5, 0.58, easeInOut)),
    newAppear: [0, 1].map((j) => segEase(p, 0.58 + j * 0.05, 0.7 + j * 0.05, easeOut)),
    glow: segEase(p, 0.72, 0.82, easeOut),
    dataAlpha: segEase(p, 0.1, 0.2, easeOut),
    updateAlpha: segEase(p, 0.76, 0.88, easeOut),
  });

  // top tag swaps from the old head to the new head
  tagAt(ctx, v, 'old head · 1000 classes', [0, TOWER_TOP + 0.42, 0], {
    dy: -4, align: 'center', bg: soft(OLD, 0.72), fg: PALETTE.inkSoft, size: 25,
    alpha: segEase(p, 0.22, 0.3, easeOut) * (1 - segEase(p, 0.44, 0.52, easeInOut)),
  });
  tagAt(ctx, v, 'new head · your classes', [0, TOWER_TOP + 0.42, 0], {
    dy: -4, align: 'center', bg: soft(WARM, 0.85), fg: WARM_DEEP, size: 25,
    alpha: segEase(p, 0.74, 0.84, easeOut),
  });
  // side tags
  tagAt(ctx, v, 'FROZEN', [BB.w / 2, bbY(1.4), -BB.d / 2], { dx: 26, bg: soft(FROZEN, 0.85), fg: FROZEN_DEEP, size: 26, alpha: segEase(p, 0.26, 0.34, easeOut) });
  tagAt(ctx, v, 'TRAINABLE', [HD.w / 2, hdY(0.5), -HD.d / 2], { dx: 26, bg: soft(WARM, 0.85), fg: WARM_DEEP, size: 26, alpha: segEase(p, 0.74, 0.84, easeOut) });
  tagAt(ctx, v, 'data in', [STREAM_X, 0.95, STREAM_Z], { dx: -18, align: 'right', bg: soft(ACCENT, 0.88), fg: ACCENT, size: 25, alpha: segEase(p, 0.12, 0.2, easeOut) });
}

// ── Test: the tempting options, ruled out one by one ─────────────────────────

function drawTest(ctx, t, env) {
  const p = env.phase('test').p;
  pill(ctx, 'WHICH SEQUENCE WINS?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 22, padY: 12, letterSpacing: 1.2,
    alpha: segEase(p, 0, 0.06, easeOut),
  });

  const traps = {
    B: 'high rates overwrite pre-trained features',
    C: 'early layers hold reusable edges and textures',
    D: 'old logits stay locked to the old classes',
  };

  let y = 300;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(p, 0.03 + i * 0.045, 0.13 + i * 0.045, easeOut);
    const isCorrect = !!opt.correct;
    const ruled = isCorrect ? 0 : segEase(p, 0.34 + (i - 1) * 0.11, 0.48 + (i - 1) * 0.11, easeInOut);
    const state = isCorrect ? 'focus' : ruled > 0.5 ? 'wrong' : 'idle';
    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });
    y += card.h + 16;
    if (!isCorrect && ruled > 0.05) {
      ctx.save();
      ctx.globalAlpha *= clamp(ruled);
      fillRound(ctx, 72, y - 10, 936, 42, 21, withAlpha(PALETTE.redSoft, 0.95), { stroke: withAlpha(PALETTE.red, 0.22), strokeWidth: 2 });
      text(ctx, `✕  ${traps[opt.letter]}`, 540, y + 11, {
        size: 24, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 52;
    }
  });

  const hintA = segEase(p, 0.72, 0.82, easeOut);
  if (hintA > 0.01) {
    pill(ctx, 'hint: which parts hold reusable primitives?', 540, Math.min(y + 8, 1230), {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 27, padX: 24, padY: 14, align: 'center', alpha: hintA,
    });
  }
}

// ── Why: answer A + the live recipe ──────────────────────────────────────────

function drawWhy(ctx, t, env) {
  const p = env.phase('why').p;
  const optA = env.entry.options.find((o) => o.correct);
  const enter = segEase(p, 0, 0.1, easeOut);
  const card = choiceCard(ctx, {
    x: 72, y: 232, w: 936, letter: optA.letter, text: optA.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });
  const banner = answerBanner(ctx, {
    x: 72, y: 232 + card.h + 16, w: 936, letter: optA.letter,
    text: 'Features stay frozen. Only the new head trains.',
    accent: ACCENT, appear: segEase(p, 0.08, 0.22, easeOut), size: 34,
  });
  const mechA = segEase(p, 0.26, 0.38, easeOut);
  if (mechA > 0.01) {
    pill(ctx, 'updates flow through the new head only', 540, 232 + card.h + 16 + banner.h + 22, {
      bg: soft(WARM, 0.88), fg: WARM_DEEP, size: 27, padX: 24, padY: 13, align: 'center', alpha: mechA,
    });
  }

  const v = new View3D({ cx: 540, cy: 1120, scale: 116, yaw: -0.5 + Math.sin(t * 0.25) * 0.06, pitch: 0.38, dist: 13 });
  drawTower(ctx, v, t, {
    bbAppear: [1, 1, 1, 1], lockAlpha: 1,
    oldShow: 0, oldFall: 0, plug: 0, spark: 0,
    newAppear: [1, 1], glow: 1,
    dataAlpha: 0.9,
    updateAlpha: segEase(p, 0.3, 0.5, easeOut),
  });
  tagAt(ctx, v, 'FROZEN', [BB.w / 2, bbY(1.4), -BB.d / 2], { dx: 26, bg: soft(FROZEN, 0.85), fg: FROZEN_DEEP, size: 26, alpha: segEase(p, 0.34, 0.46, easeOut) });
  tagAt(ctx, v, 'TRAINABLE', [HD.w / 2, hdY(0.5), -HD.d / 2], { dx: 26, bg: soft(WARM, 0.85), fg: WARM_DEEP, size: 26, alpha: segEase(p, 0.4, 0.52, easeOut) });
  tagAt(ctx, v, 'data in', [STREAM_X, 0.95, STREAM_Z], { dx: -18, align: 'right', bg: soft(ACCENT, 0.88), fg: ACCENT, size: 25, alpha: segEase(p, 0.3, 0.42, easeOut) });
}

// ── Recap: the mnemonic ──────────────────────────────────────────────────────

function drawRecap(ctx, t, env) {
  const p = env.phase('recap').p;
  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 25, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
    alpha: segEase(p, 0, 0.1, easeOut),
  });

  const rows = [
    { word: 'FREEZE', sub: 'the backbone', col: PALETTE.ink, icon: 'lock', iconCol: FROZEN_DEEP },
    { word: 'DROP', sub: 'the old head', col: PALETTE.ink, icon: 'arrow', iconCol: PALETTE.muted },
    { word: 'TRAIN', sub: 'the new head', col: ACCENT, icon: 'bolt', iconCol: WARM },
  ];
  const baseY = [500, 640, 780];
  rows.forEach((row, i) => {
    const a = segEase(p, 0.02 + i * 0.07, 0.12 + i * 0.07, easeOut);
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.translate(0, (1 - a) * 30);
    const by = baseY[i];
    if (row.icon === 'lock') drawLock(ctx, 252, by - 34, 46, row.iconCol, 1);
    else if (row.icon === 'arrow') arrow(ctx, 252, by - 76, 252, by - 6, { color: row.iconCol, width: 10, head: 28 });
    else drawBolt(ctx, 252, by - 34, 46, row.iconCol, 1);
    text(ctx, row.word, 310, by, { size: 92, weight: 800, family: 'display', color: row.col, letterSpacing: -2 });
    text(ctx, row.sub, 768, by - 10, { size: 30, weight: 600, family: 'body', color: PALETTE.muted });
    ctx.restore();
  });

  const ul = segEase(p, 0.42, 0.58, easeOut);
  if (ul > 0.01) fillRound(ctx, 310, 802, 330 * ul, 10, 5, ACCENT, {});

  const chips = [
    { label: 'general features stay frozen', bg: soft(FROZEN, 0.88), fg: FROZEN_DEEP },
    { label: 'old classes get dropped', bg: PALETTE.paperDeep, fg: PALETTE.inkSoft },
    { label: 'the new head trains on your data', bg: soft(WARM, 0.88), fg: WARM_DEEP },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(p, 0.5 + i * 0.07, 0.62 + i * 0.07, easeOut);
    if (a <= 0.01) return;
    pill(ctx, chip.label, 540, 880 + i * 72 + (1 - a) * 20, {
      bg: chip.bg, fg: chip.fg, size: 28, padX: 26, padY: 14, align: 'center', alpha: a,
    });
  });

  const fA = segEase(p, 0.74, 0.86, easeOut);
  if (fA > 0.01) {
    pill(ctx, 'frozen backbone + fresh head = transfer learning', 540, 1112, {
      bg: PALETTE.white, fg: PALETTE.ink, size: 26, padX: 24, padY: 14, align: 'center',
      alpha: fA, stroke: withAlpha(ACCENT, 0.35), strokeWidth: 2.5,
    });
  }
}

// ── Scene definition ─────────────────────────────────────────────────────────

export default defineVideo({
  id: 12,
  accent: 'violet',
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
