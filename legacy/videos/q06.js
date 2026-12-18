// Q06 · Learning & Metrics — the open half-space trap.
// A linear boundary w·x + b = 0 cuts feature space into two half-spaces. The positive one is
// unbounded, so unseen leaves far past the training cage still score positive and get flagged.

import {
  defineVideo, PALETTE, soft, withAlpha, shade, clamp, lerp, segEase, easeInOut, easeOut, easeOutBack, rng,
  text, pill, fillRound, strokeRound, circle, line, polygon, arrow,
  choiceCard, answerBanner, questionCard, View3D,
} from '../lib/kit.js';

const ACCENT = PALETTE.teal;
const ACCENT_DEEP = shade(PALETTE.teal, -0.28);
const NEG = PALETTE.slate;
const WARN = PALETTE.red;
const WARN_INK = PALETTE.redInk;

// --- feature-space model: the ground plane y = 0 is feature space; score s(x, z) = 0.6x - 0.8z ---
const NX = 0.6;
const NZ = -0.8;
const score = (x, z) => NX * x + NZ * z;
const G = 3.1; // grid half-extent
const B_A = [-G, 0, -G * 0.75]; // boundary endpoints on the grid (line z = 0.75x)
const B_B = [G, 0, G * 0.75];
const POS_POLY = [B_A, B_B, [G, 0, -G], [-G, 0, -G]]; // positive half of the grid square
const RAYS = [ // dashed "keeps going" rays past the grid edge, along the positive normal
  { from: [2.2, 0, -2.2], to: [3.16, 0, -3.48] },
  { from: [0.3, 0, -2.9], to: [1.26, 0, -4.18] },
];
const CAGE = { x: 0, y: 0.5, z: 0, w: 3.0, h: 1.0, d: 3.0 }; // the "closed world" wire cage
const arrowH = (s) => 0.15 + Math.max(0, s) * 0.62; // score arrow height grows linearly with s

// Deterministic training cloud: 7 positive + 7 negative leaves clustered near the origin.
const rand = rng(606);
function pickTrain(sign) {
  const out = [];
  let guard = 0;
  while (out.length < 7 && guard++ < 900) {
    const x = (rand() * 2 - 1) * 1.35;
    const z = (rand() * 2 - 1) * 1.35;
    const s = score(x, z);
    if (Math.sign(s) !== sign) continue;
    if (Math.abs(s) < 0.3 || Math.abs(s) > 1.2) continue;
    if (x * x + z * z > 1.9) continue;
    out.push({ x, z, s });
  }
  return out;
}
const TRAIN = [...pickTrain(1), ...pickTrain(-1)];

// Unseen species: far out on the positive side, well outside the cage.
const UNSEEN = [
  { x: 2.5, z: -1.8 },
  { x: 1.6, z: -2.6 },
  { x: 2.9, z: -0.5 },
  { x: 0.8, z: -2.9 },
].map((p) => ({ ...p, s: score(p.x, p.z) }));

function flyPos(p, a) {
  const k = lerp(1.75, 1, easeOut(clamp(a)));
  return { x: p.x * k, z: p.z * k };
}

// Draws the shared 3D world. All parts are driven by 0..1 progress values from the caller.
function drawWorld(ctx, v, t, o = {}) {
  const {
    gridA = 1, boundP = 1, fillA = 1, cageA = 1, raysA = 1,
    trainP = null, unseenP = null, arrowP = null, flagP = 0,
    labels = {}, labelText = {},
  } = o;

  if (gridA > 0.01) {
    v.grid(ctx, { plane: 'xz', at: 0, a: [-G, G], b: [-G, G], step: 0.78, color: PALETTE.ink, alpha: 0.13 * gridA, width: 2 });
  }
  if (fillA > 0.01) {
    v.poly(ctx, POS_POLY, { fill: withAlpha(ACCENT, 0.15 * fillA), width: 0 });
  }
  if (boundP > 0.01) {
    v.line(ctx, B_A, B_B, { color: PALETTE.ink, width: 6, alpha: 0.8, progress: boundP });
  }
  if (raysA > 0.01) {
    for (const r of RAYS) {
      v.arrow(ctx, r.from, r.to, { color: ACCENT, width: 4, head: 16, dash: [10, 9], alpha: 0.7 * raysA });
    }
  }
  if (cageA > 0.01) {
    v.box(ctx, { ...CAGE, wire: true, fill: PALETTE.inkSoft, strokeWidth: 2.5, alpha: 0.35 * cageA });
  }

  // Points, painter-sorted far to near by projected depth.
  const items = [];
  TRAIN.forEach((p, i) => {
    const a = trainP ? trainP[i] : 1;
    if (a > 0.01) items.push({ p, a, i, unseen: false });
  });
  if (unseenP) {
    UNSEEN.forEach((p, i) => {
      const a = unseenP[i];
      if (a > 0.01) items.push({ p, a, i, unseen: true });
    });
  }
  for (const it of items) {
    it.cur = it.unseen ? flyPos(it.p, it.a) : it.p;
    it.depth = v.project([it.cur.x, 0, it.cur.z]).z;
  }
  items.sort((a, b) => b.depth - a.depth);

  for (const it of items) {
    const { cur, a } = it;
    const s = score(cur.x, cur.z);
    const positive = s > 0;
    const col = positive ? ACCENT : NEG;
    if (positive) {
      const ap = it.unseen && arrowP ? arrowP[it.i] : a;
      const h = arrowH(s) * ap;
      if (h > 0.03) {
        v.arrow(ctx, [cur.x, 0.02, cur.z], [cur.x, h, cur.z], {
          color: col, width: it.unseen ? 7 : 5, head: it.unseen ? 20 : 14, alpha: 0.92 * a,
        });
      }
    }
    v.point(ctx, [cur.x, 0.03, cur.z], {
      r: it.unseen ? 13 : 10, color: col, stroke: PALETTE.white, strokeWidth: 2.5, alpha: a,
    });
    if (it.unseen && flagP > 0.01) {
      const tip = v.project([cur.x, arrowH(s), cur.z]);
      if (tip.visible) {
        circle(ctx, tip.x, tip.y, (20 + 3 * Math.sin(t * 5 + it.i * 1.7)) * flagP, { stroke: WARN, width: 4, alpha: 0.85 * flagP });
      }
    }
  }

  // In-world labels.
  const L = (key, str, pos, opts) => {
    const a = labels[key] || 0;
    if (a > 0.01) v.label(ctx, str, pos, { alpha: a, ...opts });
  };
  L('boundary', labelText.boundary || 'w·x + b = 0', [2.6, 0, 1.95], {
    dy: -18, size: 28, family: 'mono', color: PALETTE.ink, bg: withAlpha(PALETTE.paper, 0.9),
  });
  L('positive', labelText.positive || 'positive half-space', [0.2, 0, -2.8], {
    dy: -16, size: 28, color: ACCENT_DEEP, bg: withAlpha(PALETTE.white, 0.88),
  });
  L('cage', labelText.cage || 'the closed world', [-1.5, 1.0, 0], {
    dy: -16, size: 27, color: PALETTE.inkSoft, bg: withAlpha(PALETTE.paper, 0.9),
  });
}

function drawHook(ctx, t, env) {
  const p = env.phase('hook').p;
  const card = questionCard(ctx, {
    x: 72, y: 248, w: 936, text: env.entry.question, accent: ACCENT, size: 46,
    p: segEase(p, 0, 0.18, easeOut), kicker: 'THE QUESTION · Q06',
  });
  const sbIn = segEase(p, 0.12, 0.3, easeOut);
  if (sbIn > 0.01) {
    const y = card.y + card.h + 40 + (1 - sbIn) * 28;
    ctx.save();
    ctx.globalAlpha *= sbIn;
    fillRound(ctx, 72, y, 936, 232, 32, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.16), strokeWidth: 2,
      shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
    });
    line(ctx, 540, y + 34, 540, y + 198, { color: PALETTE.hairline, width: 2.5 });
    text(ctx, 'SEEN LEAVES · CLOSED WORLD', 306, y + 60, { size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center', letterSpacing: 1 });
    text(ctx, '98.67%', 306, y + 146, { size: 74, weight: 800, family: 'display', color: ACCENT_DEEP, align: 'center' });
    text(ctx, 'accuracy', 306, y + 194, { size: 28, weight: 600, family: 'body', color: PALETTE.inkSoft, align: 'center' });
    text(ctx, 'UNSEEN SPECIES', 774, y + 60, { size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center', letterSpacing: 1 });
    text(ctx, '48 / 50', 774, y + 146, { size: 74, weight: 800, family: 'display', color: WARN, align: 'center' });
    text(ctx, 'flagged positive', 774, y + 194, { size: 28, weight: 600, family: 'body', color: PALETTE.inkSoft, align: 'center' });
    ctx.restore();
    text(ctx, 'same frozen weights · brand-new leaves', 540, y + 232 + 54, {
      size: 30, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
      alpha: segEase(p, 0.32, 0.48, easeOut),
    });
  }
  drawHookTeaser(ctx, p);
}

// Provocative top-down teaser: the line, the cage of seen leaves, one far dot still positive.
function drawHookTeaser(ctx, p) {
  const tIn = segEase(p, 0.34, 0.52, easeOut);
  if (tIn <= 0.01) return;
  const x = 132, y = 955 + (1 - tIn) * 22, w = 816, h = 230;
  ctx.save();
  ctx.globalAlpha *= tIn;
  fillRound(ctx, x, y, w, h, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.16), strokeWidth: 2,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 22, y: 10 },
  });
  const mx = x + 40, my = y + 30, mw = w - 80, mh = 140;
  const L0 = [mx + 40, my + mh * 0.78];
  const L1 = [mx + mw - 40, my + mh * 0.22];
  const slope = (L1[1] - L0[1]) / (L1[0] - L0[0]);
  polygon(ctx, [L0, L1, [mx + mw, my + mh], [mx, my + mh]], { fill: withAlpha(ACCENT, 0.12 * segEase(p, 0.42, 0.56)) });
  line(ctx, L0[0], L0[1], L1[0], L1[1], { color: PALETTE.ink, width: 5, alpha: 0.8 * segEase(p, 0.38, 0.54, easeInOut) });
  const ccx = mx + mw * 0.38, ccy = my + mh * 0.57;
  strokeRound(ctx, ccx - 85, ccy - 48, 170, 96, 16, withAlpha(PALETTE.inkSoft, 0.5), 2.5, { dash: [7, 6], alpha: segEase(p, 0.46, 0.6) });
  const dotA = segEase(p, 0.5, 0.64);
  [[-60, -24], [-20, 10], [15, -30], [45, 15], [70, -12], [-45, 28]].forEach(([dx, dy]) => {
    const px = ccx + dx, py = ccy + dy;
    const lineY = L0[1] + slope * (px - L0[0]);
    circle(ctx, px, py, 8, { fill: py > lineY ? ACCENT : NEG, alpha: dotA });
  });
  const farA = segEase(p, 0.58, 0.72, easeOut);
  const fx = mx + mw * 0.8, fy = my + mh * 0.78;
  circle(ctx, fx, fy, 15 * farA, { stroke: WARN, width: 3.5, alpha: 0.9 * farA });
  circle(ctx, fx, fy, 8, { fill: ACCENT, alpha: farA });
  text(ctx, 'where does the boundary stop?', x + w / 2, y + h - 24, {
    size: 27, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
    alpha: segEase(p, 0.62, 0.78),
  });
  ctx.restore();
}

function drawSee(ctx, t, env) {
  const p = env.phase('see').p;
  const v = new View3D({ cx: 540, cy: 900, scale: 115, yaw: -0.38 + Math.sin(t * 0.3) * 0.06, pitch: 0.55, dist: 12.5 });
  pill(ctx, 'PICTURE IT · FEATURE SPACE', 540, 214, {
    align: 'center', bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, letterSpacing: 1.5,
    alpha: segEase(p, 0, 0.08),
  });
  const trainP = TRAIN.map((_, i) => segEase(p, 0.14 + i * 0.015, 0.26 + i * 0.015, easeOut));
  const unseenP = UNSEEN.map((_, i) => segEase(p, 0.56 + i * 0.03, 0.72 + i * 0.03, easeOut));
  const arrowP = UNSEEN.map((_, i) => segEase(p, 0.6 + i * 0.03, 0.76 + i * 0.03, easeOut));
  drawWorld(ctx, v, t, {
    gridA: segEase(p, 0, 0.06),
    boundP: segEase(p, 0.02, 0.16, easeInOut),
    fillA: segEase(p, 0.1, 0.24),
    trainP,
    cageA: segEase(p, 0.36, 0.5),
    raysA: segEase(p, 0.48, 0.64),
    unseenP,
    arrowP,
    labels: {
      boundary: segEase(p, 0.12, 0.22),
      positive: segEase(p, 0.2, 0.32) * (1 - segEase(p, 0.46, 0.58)),
      cage: segEase(p, 0.4, 0.52),
    },
  });
  const bp = segEase(p, 0.7, 0.84, easeOut);
  if (bp > 0.01) {
    pill(ctx, 'far inputs still score positive', 540, 1152, {
      align: 'center', bg: soft(ACCENT, 0.85), fg: ACCENT_DEEP, size: 30, padX: 26, padY: 14, alpha: bp,
    });
  }
}

// White inset card refuting option A: the score grows linearly with distance from the line.
function drawMarginInset(ctx, p, top) {
  const a = segEase(p, 0.42, 0.56, easeOut);
  if (a <= 0.01) return;
  const x = 72, y = top + 14, w = 936, h = 262;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.translate(0, (1 - a) * 18);
  fillRound(ctx, x, y, w, h, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.16), strokeWidth: 2,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 22, y: 10 },
  });
  text(ctx, 'far out, the score grows — it never collapses', x + 32, y + 50, { size: 29, weight: 700, family: 'display', color: PALETTE.ink });
  const bx = x + 168;
  text(ctx, 'boundary', bx, y + 88, { size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center' });
  line(ctx, bx, y + 98, bx, y + 238, { color: PALETTE.ink, width: 3, alpha: 0.35, dash: [7, 7] });
  const rows = [
    { label: 'near', len: 130, val: '+0.6' },
    { label: 'far', len: 300, val: '+1.9' },
    { label: 'far out', len: 520, val: '+3.4' },
  ];
  rows.forEach((r, i) => {
    const ry = y + 122 + i * 50;
    const grow = segEase(p, 0.48 + i * 0.05, 0.62 + i * 0.05, easeOut);
    text(ctx, r.label, bx - 16, ry + 8, { size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'right' });
    arrow(ctx, bx + 14, ry, bx + 14 + r.len, ry, { color: ACCENT, width: 6, head: 18, progress: grow, alpha: 0.9 });
    text(ctx, r.val, bx + 14 + r.len + 16, ry + 8, {
      size: 26, weight: 700, family: 'mono', color: ACCENT_DEEP,
      alpha: segEase(p, 0.56 + i * 0.05, 0.68 + i * 0.05),
    });
  });
  ctx.restore();
}

function drawTest(ctx, t, env) {
  const p = env.phase('test').p;
  const options = env.entry.options || [];
  pill(ctx, 'WHY NOT THE OTHER THREE?', 72, 212, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, letterSpacing: 1.2,
    alpha: segEase(p, 0, 0.06),
  });
  // Measure first (alpha 0 draws nothing) so note slots never shift the layout mid-beat.
  const heights = options.map((opt) => choiceCard(ctx, {
    x: 72, y: -9999, w: 936, letter: opt.letter, text: opt.text, state: 'idle',
    accent: ACCENT, size: 29, alpha: 0, appear: 0,
  }).h);
  const notes = [
    { text: 'margins grow with distance', ok: false },
    { text: 'the open half-space', ok: true },
    { text: 'weights frozen at test time', ok: false },
    { text: 'OOD accepted, not rejected', ok: false },
  ];
  let y = 286;
  const slots = options.map((opt, i) => {
    const slot = { y, h: heights[i] };
    y += heights[i] + 10 + 44 + 8;
    return slot;
  });
  options.forEach((opt, i) => {
    const enter = segEase(p, 0.02 + i * 0.04, 0.12 + i * 0.04, easeOut);
    const settle = segEase(p, 0.24 + i * 0.06, 0.36 + i * 0.06, easeInOut);
    const state = opt.correct ? (settle > 0.35 ? 'focus' : 'idle') : settle > 0.5 ? 'wrong' : 'idle';
    choiceCard(ctx, {
      x: 72, y: slots[i].y + (1 - enter) * 24, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 29, alpha: enter, appear: enter,
    });
    const noteIn = segEase(p, 0.3 + i * 0.06, 0.42 + i * 0.06, easeOut);
    if (noteIn > 0.01) {
      const n = notes[i] || { text: '', ok: false };
      pill(ctx, `${n.ok ? '✓' : '✕'}  ${n.text}`, 1004, slots[i].y + slots[i].h + 10, {
        align: 'right', bg: n.ok ? soft(ACCENT, 0.85) : PALETTE.redSoft,
        fg: n.ok ? ACCENT_DEEP : WARN_INK, size: 26, padX: 18, padY: 9, alpha: noteIn,
        stroke: withAlpha(n.ok ? ACCENT : WARN, 0.28),
      });
    }
  });
  drawMarginInset(ctx, p, y);
}

function drawWhy(ctx, t, env) {
  const p = env.phase('why').p;
  const optB = (env.entry.options || []).find((o) => o.correct) || { letter: 'B', text: '' };
  const banner = answerBanner(ctx, {
    x: 72, y: 212, w: 936, letter: optB.letter, text: optB.text, accent: ACCENT,
    appear: segEase(p, 0, 0.1, easeOut), size: 36,
  });
  text(ctx, 'past the boundary, the positive region never ends', 540, 212 + banner.h + 46, {
    size: 30, weight: 600, family: 'body', color: ACCENT_DEEP, align: 'center',
    alpha: segEase(p, 0.06, 0.18, easeOut),
  });

  const v = new View3D({ cx: 540, cy: 940, scale: 105, yaw: -0.45 + Math.sin(t * 0.25) * 0.05, pitch: 0.52, dist: 13 });
  const worldIn = segEase(p, 0.02, 0.12, easeOut);
  const unseenP = UNSEEN.map((_, i) => segEase(p, 0.12 + i * 0.04, 0.28 + i * 0.04, easeOut));
  const arrowP = UNSEEN.map((_, i) => segEase(p, 0.24 + i * 0.04, 0.4 + i * 0.04, easeOut));
  const flagP = segEase(p, 0.44, 0.58, easeOutBack);
  drawWorld(ctx, v, t, {
    gridA: worldIn, boundP: worldIn, fillA: worldIn, cageA: worldIn,
    raysA: segEase(p, 0.18, 0.34),
    trainP: TRAIN.map(() => worldIn),
    unseenP, arrowP, flagP,
    labels: { boundary: worldIn, cage: worldIn },
    labelText: { cage: 'the closed world' },
  });

  // Screen-space tags on the falsely flagged unseen inputs (rings mark all four tips).
  const tagA = segEase(p, 0.46, 0.6, easeOut);
  if (tagA > 0.01) {
    const u = UNSEEN[1];
    const tip = v.project([u.x, arrowH(u.s), u.z]);
    if (tip.visible) {
      pill(ctx, 'FALSE POSITIVE', clamp(tip.x, 210, 840), tip.y - 80, {
        align: 'center', bg: PALETTE.redSoft, fg: WARN_INK, size: 26, padX: 16, padY: 9,
        alpha: tagA, stroke: withAlpha(WARN, 0.3),
      });
    }
    const base = v.project([UNSEEN[2].x, 0, UNSEEN[2].z]);
    if (base.visible) {
      pill(ctx, 'unseen species', clamp(base.x, 210, 840), base.y + 30, {
        align: 'center', bg: PALETTE.white, fg: WARN, size: 26, padX: 16, padY: 9,
        alpha: tagA, stroke: withAlpha(WARN, 0.3),
      });
    }
  }
}

// Top-down mini map for the recap: line, teal half, dashed cage, one far dot still positive.
function drawMiniMap(ctx, x, y, w, h, p) {
  const lineA = segEase(p, 0.22, 0.36, easeInOut);
  const fillA = segEase(p, 0.26, 0.4);
  const cageA = segEase(p, 0.32, 0.44);
  const dotA = segEase(p, 0.36, 0.48);
  const farA = segEase(p, 0.44, 0.58, easeOut);
  const L0 = [x + 30, y + h * 0.72];
  const L1 = [x + w - 30, y + h * 0.28];
  if (fillA > 0.01) {
    polygon(ctx, [L0, L1, [x + w, y + h], [x, y + h]], { fill: withAlpha(ACCENT, 0.13 * fillA) });
  }
  if (lineA > 0.01) {
    line(ctx, L0[0], L0[1], L1[0], L1[1], { color: PALETTE.ink, width: 5, alpha: 0.8 * lineA });
    text(ctx, 'boundary', L1[0] - 6, L1[1] - 14, { size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'right', alpha: lineA });
  }
  const ccx = x + w * 0.4, ccy = y + h * 0.52;
  if (cageA > 0.01) {
    strokeRound(ctx, ccx - 105, ccy - 60, 210, 120, 18, withAlpha(PALETTE.inkSoft, 0.5), 2.5, { dash: [8, 7], alpha: cageA });
    text(ctx, 'closed world', ccx, ccy - 74, { size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center', alpha: cageA });
  }
  const DOTS = [[-72, -18, -1], [-34, 16, 1], [6, -26, -1], [42, 18, 1], [74, -8, -1], [-52, 32, 1]];
  if (dotA > 0.01) {
    DOTS.forEach(([dx, dy, sgn]) => {
      circle(ctx, ccx + dx, ccy + dy, 9, { fill: sgn > 0 ? ACCENT : NEG, alpha: dotA });
    });
  }
  if (farA > 0.01) {
    const fx = x + w * 0.78, fy = y + h * 0.7;
    circle(ctx, fx, fy, 20 * farA, { stroke: WARN, width: 3.5, alpha: 0.9 * farA });
    circle(ctx, fx, fy, 10, { fill: ACCENT, alpha: farA });
    text(ctx, 'still positive', fx, fy + 46, { size: 26, weight: 700, family: 'mono', color: WARN_INK, align: 'center', alpha: farA });
  }
  text(ctx, 'positive half-space', x + w * 0.22, y + h * 0.92, {
    size: 26, weight: 700, family: 'mono', color: ACCENT_DEEP, align: 'center',
    alpha: segEase(p, 0.4, 0.54),
  });
}

function drawRecap(ctx, t, env) {
  const p = env.phase('recap').p;
  pill(ctx, 'REMEMBER THIS', 540, 248, {
    align: 'center', bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, letterSpacing: 2,
    alpha: segEase(p, 0, 0.08),
  });
  const fIn = segEase(p, 0.03, 0.16, easeOut);
  if (fIn > 0.01) {
    ctx.save();
    ctx.globalAlpha *= fIn;
    ctx.translate(540, 468 + (1 - fIn) * 26);
    text(ctx, 'w·x + b > 0', 0, 0, { size: 130, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -2 });
    fillRound(ctx, -360, 36, 720 * segEase(p, 0.12, 0.28, easeInOut), 12, 6, ACCENT, {});
    ctx.restore();
  }
  text(ctx, 'positive, however far past the data', 540, 578, {
    size: 40, weight: 600, family: 'body', color: ACCENT_DEEP, align: 'center',
    alpha: segEase(p, 0.16, 0.3),
  });
  const dIn = segEase(p, 0.2, 0.34, easeOut);
  if (dIn > 0.01) {
    ctx.save();
    ctx.globalAlpha *= dIn;
    ctx.translate(0, (1 - dIn) * 24);
    fillRound(ctx, 132, 650, 816, 380, 32, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.18), strokeWidth: 2,
      shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
    });
    drawMiniMap(ctx, 172, 686, 736, 260, p);
    text(ctx, 'the line never stops at your test set', 540, 998, { size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center' });
    ctx.restore();
  }
  pill(ctx, 'closed world = inside the cage', 540, 1064, {
    align: 'center', bg: PALETTE.white, fg: PALETTE.inkSoft, size: 28, padX: 24, padY: 13,
    alpha: segEase(p, 0.4, 0.54), stroke: withAlpha(ACCENT, 0.22),
  });
  pill(ctx, 'open half-space = everything past the line', 540, 1136, {
    align: 'center', bg: soft(ACCENT, 0.85), fg: ACCENT_DEEP, size: 28, padX: 24, padY: 13,
    alpha: segEase(p, 0.5, 0.64),
  });
}

export default defineVideo({
  id: 6,
  accent: 'teal',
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
