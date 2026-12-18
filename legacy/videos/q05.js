// Q05 · Filtering & Point Ops — NCC vs SSD in template matching: angle (cosine), not distance.
// Visual arc: patches flatten to arrows from the origin; a brightness slider stretches the image-patch
// arrow along its own ray (angle fixed → NCC unchanged, tip-to-tip distance grows → SSD explodes).
// Traps (raw errors, padding, rotations) get ruled out; answer B revealed with the cosine formula.

import {
  defineVideo, PALETTE, soft, withAlpha, mix, clamp, lerp, seg, segEase, easeInOut, easeOut, pop, pulse,
  text, wrapText, pill, fillRound, circle, line, arrow, polygon, drawCross,
  choiceCard, answerBanner, questionCard, View3D,
} from '../lib/kit.js';

const ACCENT = PALETTE.indigo;
const AMBER = PALETTE.amber;
const AMBER_INK = '#B45309';

// ── Vector model (precomputed, deterministic) ──────────────────────────────────
// A patch flattens to a vector of pixel intensities; global brightness scaling
// multiplies the vector's length while leaving its direction (the pattern) intact.
const unit = (a) => {
  const n = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const scale3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];

const T_DIR = unit([0.75, 0.55, 0.35]); // template patch direction
const I_DIR = unit([0.45, 0.85, 0.28]); // image patch direction
const LEN = 1.9; // patch vector length at ×1 brightness
const COS = dot3(T_DIR, I_DIR); // NCC = cos θ — invariant to brightness scaling
const THETA = Math.acos(clamp(COS, -1, 1));
const T_VEC = scale3(T_DIR, LEN);
const ssdAt = (k) => {
  const d = [T_VEC[0] - I_DIR[0] * LEN * k, T_VEC[1] - I_DIR[1] * LEN * k, T_VEC[2] - I_DIR[2] * LEN * k];
  return dot3(d, d);
};
const SSD1 = ssdAt(1);
const SSD2 = ssdAt(2);

// Screen-space diagram angles for the 2D beats: template at 64°, image patch THETA below it,
// so the drawn angle always matches the readout numbers.
const A_T = (64 * Math.PI) / 180;
const A_I = A_T - THETA;

// Arc points between two unit vectors (spherical lerp) at radius r, in world space.
function arcPoints(u, w, theta, r, steps = 26) {
  const pts = [];
  const sinT = Math.sin(theta) || 1e-6;
  for (let i = 0; i <= steps; i++) {
    const phi = (theta * i) / steps;
    const a = Math.sin(theta - phi) / sinT;
    const b = Math.sin(phi) / sinT;
    pts.push([(u[0] * a + w[0] * b) * r, (u[1] * a + w[1] * b) * r, (u[2] * a + w[2] * b) * r]);
  }
  return pts;
}

// ── Shared 2D bits ─────────────────────────────────────────────────────────────

// Live metric readout card (used in the see beat).
function metricCard(ctx, { x, y, w, label, value, delta, col, deltaCol, alpha }) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  fillRound(ctx, x, y, w, 112, 24, PALETTE.white, {
    stroke: withAlpha(col, 0.28), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 20, y: 8 },
  });
  text(ctx, label, x + 26, y + 38, { size: 26, weight: 700, family: 'mono', color: PALETTE.muted, letterSpacing: 0.5 });
  text(ctx, value, x + 26, y + 90, { size: 46, weight: 800, family: 'display', color: col });
  text(ctx, delta, x + w - 26, y + 88, { size: 26, weight: 700, family: 'body', color: deltaCol || PALETTE.muted, align: 'right' });
  ctx.restore();
}

// Patch-brightness slider. k ∈ [1, 2] maps across the track.
function brightnessSlider(ctx, { x, y, w, k, alpha }) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  const kx = x + (k - 1) * w;
  text(ctx, 'brightness', x - 148, y + 18, { size: 28, weight: 600, family: 'body', color: PALETTE.inkSoft });
  pill(ctx, `×${k.toFixed(2)}`, clamp(kx, x + 56, x + w - 56), y - 84, {
    align: 'center', bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 18, padY: 10,
  });
  fillRound(ctx, x, y, w, 16, 8, PALETTE.hairline, {});
  fillRound(ctx, x, y, Math.max(16, (k - 1) * w), 16, 8, ACCENT, {});
  circle(ctx, kx, y + 8, 23, { fill: PALETTE.white, stroke: ACCENT, width: 6 });
  circle(ctx, kx, y + 8, 8, { fill: ACCENT });
  text(ctx, '×1', x, y + 56, { size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center' });
  text(ctx, '×2', x + w, y + 56, { size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center' });
  ctx.restore();
}

// 2D vector diagram shared by the hook teaser and the why beat.
// origin (ox, oy); template arrow at A_T, image-patch arrow at A_I stretched by k.
function vectorDiagram2D(ctx, { ox, oy, len, k, alpha = 1, ghost = true, ssdLabel = 'SSD', arcLabel = 'θ', caption = null }) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  const tip = (ang, l) => [ox + Math.cos(ang) * l, oy - Math.sin(ang) * l];
  const tTip = tip(A_T, len);
  const iTip = tip(A_I, len * k);
  const iBase = tip(A_I, len);

  // the ray the image patch travels along when brightness scales
  const rayEnd = tip(A_I, len * 2.18);
  line(ctx, ox, oy, rayEnd[0], rayEnd[1], { color: AMBER, width: 3, dash: [8, 10], alpha: 0.35 });

  // ghost of the ×1 arrow once the patch has stretched
  if (ghost && k > 1.04) {
    arrow(ctx, ox, oy, iBase[0], iBase[1], { color: AMBER, width: 4, head: 18, alpha: 0.45, dash: [10, 8] });
    text(ctx, '×1', iBase[0], iBase[1] + 48, { size: 26, weight: 700, family: 'mono', color: AMBER_INK, align: 'center', alpha: 0.85 });
  }

  // angle wedge + arc between the two arrows
  const arcR = len * 0.42;
  const wedge = [[ox, oy]];
  for (let i = 0; i <= 20; i++) {
    const a = lerp(A_I, A_T, i / 20);
    wedge.push([ox + Math.cos(a) * arcR, oy - Math.sin(a) * arcR]);
  }
  polygon(ctx, wedge, { fill: withAlpha(ACCENT, 0.1), stroke: null });
  const midA = (A_I + A_T) / 2;
  text(ctx, arcLabel, ox + Math.cos(midA) * arcR * 1.15, oy - Math.sin(midA) * arcR * 1.15 + 10, {
    size: 36, weight: 800, family: 'display', color: PALETTE.ink, align: 'center',
  });

  // SSD: tip-to-tip distance between the two patch vectors; label parked well above the
  // (fixed) template tip so it never collides with the T label or the moving image-patch arrow
  line(ctx, tTip[0], tTip[1], iTip[0], iTip[1], { color: PALETTE.red, width: 5, dash: [12, 10], alpha: 0.85 });
  pill(ctx, ssdLabel, tTip[0], tTip[1] - 112, {
    align: 'center', bg: PALETTE.white, fg: PALETTE.redInk, size: 26, padX: 16, padY: 9,
    stroke: withAlpha(PALETTE.red, 0.35), strokeWidth: 2,
  });

  // the two patch arrows + origin
  arrow(ctx, ox, oy, tTip[0], tTip[1], { color: ACCENT, width: 9, head: 26 });
  arrow(ctx, ox, oy, iTip[0], iTip[1], { color: AMBER, width: 9, head: 26 });
  circle(ctx, ox, oy, 10, { fill: PALETTE.ink });

  text(ctx, 'T', tTip[0] - 38, tTip[1] + 18, { size: 42, weight: 800, family: 'display', color: ACCENT, align: 'right' });
  text(ctx, 'I', iTip[0] + 32, iTip[1] - 8, { size: 42, weight: 800, family: 'display', color: AMBER_INK, align: 'left' });
  text(ctx, `×${k.toFixed(1)}`, iTip[0] + 32, iTip[1] + 36, { size: 30, weight: 800, family: 'mono', color: AMBER_INK, align: 'left' });

  if (caption) {
    text(ctx, caption, ox, oy + 66, { size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center' });
  }
  ctx.restore();
}

// ── Beat: hook ─────────────────────────────────────────────────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 260, w: 936, text: env.entry.question, accent: ACCENT, size: 44, p: appear,
    kicker: 'THE QUESTION · Q05',
  });

  // the two metrics, previewed as chips
  const chips = segEase(beat.local, 0.45, 1.05, easeOut);
  pill(ctx, 'SSD = squared distance', 300, card.y + card.h + 36, {
    align: 'center', bg: soft(AMBER, 0.88), fg: AMBER_INK, size: 28, padX: 22, padY: 13, alpha: chips,
  });
  pill(ctx, 'NCC = cos of angle', 780, card.y + card.h + 36, {
    align: 'center', bg: soft(ACCENT, 0.88), fg: ACCENT, size: 28, padX: 22, padY: 13, alpha: chips,
  });

  // teaser: the image patch stretches along its ray, slowly and deterministically
  const k = pulse(t, 0.22, 1, 2);
  vectorDiagram2D(ctx, {
    ox: 400, oy: 1090, len: 310, k,
    alpha: segEase(beat.local, 0.65, 1.35, easeOut),
    ssdLabel: 'SSD',
    caption: 'same angle · longer distance',
  });
}

// ── Beat: see — 3D vector space + brightness slider ────────────────────────────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const intro = segEase(beat.local, 0, 0.7, easeOut);
  // brightness multiplier driven by normalized beat progress so it always completes in-beat
  const k = 1 + easeInOut(seg(beat.p, 0.22, 0.78));
  const iVec = scale3(I_DIR, LEN * k);

  pill(ctx, 'PICTURE IT · PATCHES AS ARROWS', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  // live readouts
  metricCard(ctx, {
    x: 72, y: 286, w: 452, label: 'NCC · COSINE OF ANGLE', value: COS.toFixed(2),
    delta: 'unchanged', col: ACCENT, deltaCol: PALETTE.greenInk, alpha: intro,
  });
  metricCard(ctx, {
    x: 556, y: 286, w: 452, label: 'SSD · SQUARED DISTANCE', value: ssdAt(k).toFixed(1),
    delta: k < 1.03 ? 'at ×1' : `was ${SSD1.toFixed(1)}`,
    col: mix(AMBER, PALETTE.red, seg(k, 1, 2)), alpha: intro,
  });

  // 3D scene: two patch vectors from the origin
  const v = new View3D({
    cx: 500, cy: 1060, scale: 180, dist: 13, pitch: 0.36,
    yaw: -0.52 + Math.sin(t * 0.3) * 0.05,
  });
  ctx.save();
  ctx.globalAlpha *= intro;

  v.grid(ctx, { plane: 'xz', at: 0, a: [-2.4, 2.4], b: [-2.4, 2.4], step: 0.6, color: PALETTE.ink, alpha: 0.07, width: 2 });

  // ray the image patch slides along + ghost of its ×1 self
  v.line(ctx, [0, 0, 0], scale3(I_DIR, LEN * 2.2), { color: AMBER, width: 3, dash: [8, 10], alpha: 0.3 });
  if (k > 1.04) {
    v.arrow(ctx, [0, 0, 0], scale3(I_DIR, LEN), { color: AMBER, width: 4, head: 18, alpha: 0.4, dash: [10, 8] });
  }

  // angle wedge + arc between the patch directions (fixed while brightness scales)
  const arc = arcPoints(T_DIR, I_DIR, THETA, 0.8);
  v.poly(ctx, [...arc, [0, 0, 0]], { fill: withAlpha(ACCENT, 0.1), closed: true });
  v.path(ctx, arc, { color: PALETTE.ink, width: 4, alpha: 0.75 });
  const midDir = unit([T_DIR[0] + I_DIR[0], T_DIR[1] + I_DIR[1], T_DIR[2] + I_DIR[2]]);
  v.label(ctx, 'θ', scale3(midDir, 1.25), { dx: 0, dy: 0, size: 38, color: PALETTE.ink, bg: withAlpha(PALETTE.paper, 0.85) });

  // SSD: dashed tip-to-tip line that stretches as k grows
  v.line(ctx, T_VEC, iVec, { color: PALETTE.red, width: 5, dash: [12, 10], alpha: 0.85 });
  const ssdMid = [(T_VEC[0] + iVec[0]) / 2, (T_VEC[1] + iVec[1]) / 2, (T_VEC[2] + iVec[2]) / 2];
  v.label(ctx, 'SSD', ssdMid, { dx: 56, dy: -6, size: 28, color: PALETTE.redInk, bg: withAlpha(PALETTE.paper, 0.88) });

  // the two patch arrows
  v.arrow(ctx, [0, 0, 0], T_VEC, { color: ACCENT, width: 9, head: 28 });
  v.arrow(ctx, [0, 0, 0], iVec, { color: AMBER, width: 9, head: 28 });
  v.point(ctx, [0, 0, 0], { r: 11, color: PALETTE.ink });

  v.label(ctx, 'template patch T', T_VEC, { dx: 34, dy: 40, size: 28, color: ACCENT, align: 'left', bg: withAlpha(PALETTE.paper, 0.88) });
  v.label(ctx, 'image patch I', iVec, { dx: 0, dy: -42, size: 28, color: AMBER_INK, align: 'center', bg: withAlpha(PALETTE.paper, 0.88) });
  ctx.restore();

  brightnessSlider(ctx, { x: 220, y: 1160, w: 640, k, alpha: intro });
}

// ── Beat: test — rule out the traps ────────────────────────────────────────────

const TRAP_NOTES = {
  A: '✕  raw errors are SSD’s job; NCC normalizes them away',
  C: '✕  identical valid placements for both metrics',
  D: '✕  not rotation-invariant without rotated templates',
};

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'THE TRAP · THREE WRONG TURNS', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  let y = 296;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.1 + i * 0.13, 0.55 + i * 0.13, easeOut);
    const ruledOut = opt.correct ? 0 : segEase(beat.local, 0.9 + i * 0.25, 1.4 + i * 0.25, easeInOut);
    const state = opt.correct ? 'focus' : ruledOut > 0.5 ? 'wrong' : 'idle';
    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });
    y += card.h + 14;

    if (!opt.correct && ruledOut > 0.05) {
      ctx.save();
      ctx.globalAlpha *= clamp(ruledOut);
      fillRound(ctx, 72, y, 936, 44, 22, withAlpha(PALETTE.redSoft, 0.94), {
        stroke: withAlpha(PALETTE.red, 0.22), strokeWidth: 2,
      });
      text(ctx, TRAP_NOTES[opt.letter], opt.letter === 'D' ? 460 : 540, y + 23, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      // D's trap gets a crossed-out rotation glyph
      if (opt.letter === 'D') {
        const gx = 950, gy = y + 22;
        ctx.save();
        ctx.strokeStyle = withAlpha(PALETTE.red, 0.8);
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(gx, gy, 15, -0.4, Math.PI * 1.35);
        ctx.stroke();
        arrow(ctx, gx + 15 * Math.cos(-0.4) - 6, gy + 15 * Math.sin(-0.4) - 2, gx + 15 * Math.cos(-0.4) + 4, gy + 15 * Math.sin(-0.4) + 8, { color: PALETTE.red, width: 4, head: 10, alpha: 0.8 });
        drawCross(ctx, gx, gy, 13, { color: PALETTE.red, width: 6 });
        ctx.restore();
      }
      ctx.restore();
      y += 44 + 14;
    }
  });

  // the quiz's own hint, as a cliffhanger into the answer
  const hintP = pop(beat.local, 2.3, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: what if every pixel doubles in brightness?', 540, Math.min(y + 8, 1150), {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 28, padX: 26, padY: 15, align: 'center', alpha: hintP,
    });
    text(ctx, 'one of these survives that test', 540, Math.min(y + 92, 1234), {
      size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: hintP,
    });
  }
}

// ── Beat: why — answer B + cosine formula + the invariance, frozen at ×2 ───────

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optB = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.55, easeOut);

  const banner = answerBanner(ctx, {
    x: 72, y: 236, w: 936, letter: optB.letter, text: optB.text,
    accent: ACCENT, appear: enter, size: 36,
  });

  // mechanism card: the exam's own explanation
  const mechY = 236 + banner.h + 20;
  const mechA = segEase(beat.local, 0.3, 0.9, easeOut);
  ctx.save();
  ctx.globalAlpha *= mechA;
  fillRound(ctx, 72, mechY, 936, 124, 26, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.2), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 22, y: 10 },
  });
  fillRound(ctx, 72, mechY + 22, 8, 80, 4, ACCENT, {});
  wrapText(ctx, optB.why, 104, mechY + 24, 872, {
    size: 30, weight: 600, family: 'body', color: PALETTE.inkSoft, lineHeight: 40,
  });
  ctx.restore();

  // the formula that says it all
  const formulaY = mechY + 124 + 20;
  const formulaA = segEase(beat.local, 0.5, 1.1, easeOut);
  ctx.save();
  ctx.globalAlpha *= formulaA;
  fillRound(ctx, 112, formulaY, 856, 104, 26, soft(ACCENT, 0.92), {
    stroke: withAlpha(ACCENT, 0.3), strokeWidth: 2.5,
  });
  text(ctx, 'NCC = (T·I) / (|T||I|) = cos θ', 540, formulaY + 66, {
    size: 40, weight: 700, family: 'mono', color: ACCENT, align: 'center',
  });
  ctx.restore();

  // legend pills for the diagram below
  const legA = segEase(beat.local, 0.7, 1.2, easeOut);
  pill(ctx, 'T = template patch', 72, formulaY + 124, {
    bg: soft(ACCENT, 0.88), fg: ACCENT, size: 26, padX: 18, padY: 11, alpha: legA,
  });
  pill(ctx, 'I = image patch', 400, formulaY + 124, {
    bg: soft(AMBER, 0.88), fg: AMBER_INK, size: 26, padX: 18, padY: 11, alpha: legA,
  });

  // the mechanism, frozen mid-stretch: brightness doubles, angle holds, SSD stretches
  const k = 1 + easeInOut(seg(beat.p, 0.18, 0.55));
  vectorDiagram2D(ctx, {
    ox: 380, oy: 1150, len: 290, k,
    alpha: segEase(beat.local, 0.6, 1.2, easeOut),
    ssdLabel: 'SSD grows',
    arcLabel: 'θ',
  });

  // readout pills, bottom right (clear of the right rail)
  const readA = segEase(beat.local, 1.0, 1.5, easeOut);
  pill(ctx, `NCC stays ${COS.toFixed(2)}`, 640, 1046, {
    bg: PALETTE.greenSoft, fg: PALETTE.greenInk, size: 28, padX: 20, padY: 13, alpha: readA,
    stroke: withAlpha(PALETTE.green, 0.4), strokeWidth: 2,
  });
  pill(ctx, `SSD ${SSD1.toFixed(1)} → ${SSD2.toFixed(1)}`, 640, 1122, {
    bg: PALETTE.redSoft, fg: PALETTE.redInk, size: 28, padX: 20, padY: 13, alpha: readA,
    stroke: withAlpha(PALETTE.red, 0.35), strokeWidth: 2,
  });
}

// ── Beat: recap — the one-line rule ────────────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // big rule
  ctx.save();
  ctx.translate(540, 470 + (1 - enter) * 30);
  text(ctx, 'angle,', 0, 0, { size: 124, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -3 });
  text(ctx, 'not distance.', 0, 148, { size: 124, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -3 });
  fillRound(ctx, -380, 178, 760 * segEase(beat.local, 0.3, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // formula card
  const fA = segEase(beat.local, 0.5, 1.1, easeOut);
  ctx.save();
  ctx.globalAlpha *= fA;
  fillRound(ctx, 112, 720, 856, 104, 26, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 24, y: 10 },
  });
  text(ctx, 'NCC = (T·I) / (|T||I|) = cos θ', 540, 786, {
    size: 40, weight: 700, family: 'mono', color: PALETTE.ink, align: 'center',
  });
  ctx.restore();

  // supporting chips
  const chips = [
    { label: '×2 brightness → angle unchanged', col: ACCENT, fg: ACCENT },
    { label: 'SSD grows with brightness', col: AMBER, fg: AMBER_INK },
    { label: 'NCC = cosine similarity in disguise', col: PALETTE.teal, fg: shadeTeal() },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.8 + i * 0.18, 1.3 + i * 0.18, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 880 + i * 78, {
      bg: soft(chip.col, 0.88), fg: chip.fg, size: 30, padX: 28, padY: 16, align: 'center', alpha: a,
    });
  });

  const mA = segEase(beat.local, 1.4, 1.9, easeOut);
  text(ctx, 'template matching that survives the lights turning on', 540, 1150, {
    size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: mA,
  });
  ctx.restore();
}

function shadeTeal() {
  return '#0F766E';
}

// ── Scene definition ───────────────────────────────────────────────────────────

export default defineVideo({
  id: 5,
  accent: 'indigo',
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
