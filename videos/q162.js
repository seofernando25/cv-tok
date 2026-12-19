// Q162 · "The Slide Misprint" — depthwise-count.
// World: a dark lecture hall. The professor catches the Lecture 06 p.28 misprint on
// the projection screen — the wrong "+ M" gets circled in red, crossed out, and the
// correct N*K^2 + M*N is derived live, then the parameter bars race (589,824 vs
// 67,840 = 2,304 + 65,536) and the 8.7x ratio badge slams. Not q101's whiteboard:
// everything happens on the projected slide, with a laser pointer and tiered seats.
// All motion keys off env phases/cues, never absolute seconds.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  text, measureText, rr, vignette, grain, withAlpha, mix, commas, counter,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const INK = '#191922';
const INK_SOFT = '#4A4438';
const SCREEN_BG = '#E9E4D8';
const TEAL = '#0F766E';
const AMBER = '#B45309';
const RED = '#B91C1C';
const CIRCLE = '#D92D20';
const GREEN = '#15803D';
const LASER = '#FF3B30';

const SCR = { x: 70, y: 160, w: 940, h: 800 };
const HEADER_H = 58;

// the real numbers
const K = 3, N = 256, M = 256;
const STD = M * K * K * N;            // 589,824
const DW = N * K * K;                 // 2,304
const PW = M * N;                     // 65,536
const SEP = DW + PW;                  // 67,840
const RATIO = STD / SEP;              // 8.69...

// rich text with sub/superscript runs (sizes clamped >= 36)
function rich(ctx, parts, x, y, o = {}) {
  const size = o.size || 36;
  const weight = o.weight || 700;
  const family = o.family || 'mono';
  const alpha = o.alpha ?? 1;
  const supSize = (s) => Math.max(36, Math.round(s * 0.62));
  let total = 0;
  const widths = parts.map((pt) => {
    const s = pt.size || size;
    const wMain = measureText(ctx, pt.t, { size: s, weight, family });
    const wSup = pt.sup ? measureText(ctx, pt.sup, { size: supSize(s), weight, family }) : 0;
    const wSub = pt.sub ? measureText(ctx, pt.sub, { size: supSize(s), weight, family }) : 0;
    const w = wMain + Math.max(wSup, wSub);
    total += w;
    return { wMain, w };
  });
  let cx = o.align === 'center' ? x - total / 2 : o.align === 'right' ? x - total : x;
  parts.forEach((pt, i) => {
    const s = pt.size || size;
    const col = pt.col || o.color || INK;
    text(ctx, pt.t, cx, y, { size: s, weight, family, color: col, alpha });
    if (pt.sup) text(ctx, pt.sup, cx + widths[i].wMain, y - s * 0.42, { size: supSize(s), weight, family, color: col, alpha });
    if (pt.sub) text(ctx, pt.sub, cx + widths[i].wMain, y + s * 0.26, { size: supSize(s), weight, family, color: col, alpha });
    cx += widths[i].w;
  });
  return total;
}

// ── hall ─────────────────────────────────────────────────────────────────────
function drawHall(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#120E1A');
  g.addColorStop(0.6, '#0D0A13');
  g.addColorStop(1, '#08060C');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // projector beam wedge above the screen + dust motes
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  ctx.beginPath();
  ctx.moveTo(1080, 30); ctx.lineTo(1010, SCR.y); ctx.lineTo(SCR.x, SCR.y);
  ctx.closePath(); ctx.fill();
  const r = rng(41);
  for (let i = 0; i < 26; i++) {
    const x = 120 + r() * 900;
    const y = 40 + ((r() * 120 + t * (6 + r() * 10)) % 120);
    ctx.fillStyle = `rgba(255,255,255,${0.05 + 0.08 * r()})`;
    ctx.beginPath(); ctx.arc(x, y, 1.5 + r() * 2, 0, TAU); ctx.fill();
  }
}

function drawScreen(ctx, t) {
  // bezel
  rr(ctx, SCR.x - 14, SCR.y - 14, SCR.w + 28, SCR.h + 28, 18);
  ctx.fillStyle = '#1A1620'; ctx.fill();
  // surface
  const g = ctx.createLinearGradient(0, SCR.y, 0, SCR.y + SCR.h);
  g.addColorStop(0, '#EFEADF');
  g.addColorStop(1, SCREEN_BG);
  ctx.fillStyle = g;
  ctx.fillRect(SCR.x, SCR.y, SCR.w, SCR.h);
  // scanlines + glare
  ctx.fillStyle = 'rgba(30,25,20,0.025)';
  for (let y = SCR.y; y < SCR.y + SCR.h; y += 6) ctx.fillRect(SCR.x, y, SCR.w, 2);
  const gl = ctx.createLinearGradient(SCR.x, SCR.y, SCR.x + SCR.w, SCR.y + SCR.h);
  gl.addColorStop(0, 'rgba(255,255,255,0.10)');
  gl.addColorStop(0.4, 'rgba(255,255,255,0)');
  ctx.fillStyle = gl;
  ctx.fillRect(SCR.x, SCR.y, SCR.w, SCR.h);
  // header strip
  ctx.fillStyle = '#D8D2C2';
  ctx.fillRect(SCR.x, SCR.y, SCR.w, HEADER_H);
  text(ctx, 'CSI 5341 - LECTURE 06', SCR.x + 28, SCR.y + 40, { size: 36, weight: 700, family: 'mono', color: INK_SOFT });
  text(ctx, 'SLIDE 28 - p.28', SCR.x + SCR.w - 28, SCR.y + 40, { size: 36, weight: 700, family: 'mono', color: INK_SOFT, align: 'right' });
}

function drawProfessor(ctx, env) {
  const k = env.key;
  const raised = k === 'lock';
  const hand = raised ? [300, 862] : [262, 942];
  // laser target per beat (on the screen)
  const targets = {
    hook: [655, 445], misprint: [655, 445], catch: [655, 445],
    correct: [713, 640], derive: [713, 566],
    nums: [500, 396], nums2: [780, 664], ratio: [540, 480], lock: [540, 634],
  };
  const tgt = targets[k] || [655, 445];
  const wob = Math.sin(env.t * 2.3) * 6;
  const dx = tgt[0] + wob, dy = tgt[1] + Math.cos(env.t * 1.7) * 5;
  // beam
  ctx.save();
  ctx.strokeStyle = withAlpha(LASER, 0.22);
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(hand[0], hand[1]); ctx.lineTo(dx, dy); ctx.stroke();
  ctx.restore();
  // dot
  ctx.save();
  ctx.shadowColor = LASER;
  ctx.shadowBlur = 18;
  ctx.beginPath(); ctx.arc(dx, dy, 7, 0, TAU);
  ctx.fillStyle = LASER; ctx.fill();
  ctx.restore();
  // figure silhouette
  ctx.fillStyle = '#151019';
  ctx.beginPath(); ctx.arc(150, 982, 34, 0, TAU); ctx.fill();
  rr(ctx, 92, 1012, 116, 140, 26);
  ctx.fill();
  // arm to the laser hand
  ctx.strokeStyle = '#151019';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(196, 1040);
  ctx.quadraticCurveTo(250, 1000, hand[0], hand[1]);
  ctx.stroke();
  // rim light
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(150, 982, 34, -2.4, -0.6); ctx.stroke();
  // podium in front
  rr(ctx, 30, 1096, 260, 84, 10);
  ctx.fillStyle = '#241A12'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,92,0.14)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawSeats(ctx) {
  const rows = [
    { y: 1180, x0: 20, n: 7 },
    { y: 1292, x0: 80, n: 6 },
    { y: 1404, x0: 20, n: 7 },
  ];
  for (const row of rows) {
    for (let i = 0; i < row.n; i++) {
      const x = row.x0 + i * 152;
      rr(ctx, x, row.y, 132, 84, 18);
      ctx.fillStyle = '#17121F'; ctx.fill();
      ctx.strokeStyle = '#241C2E';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#0A0810';
  ctx.fillRect(0, 1500, W, H - 1500);
}

// ── screen content per beat ──────────────────────────────────────────────────
// the misprinted formula, laid out in two parts so the "+ M" region is known:
// part 1 right-aligned at 520, part 2 left-aligned at 540 (baseline 480)
const P1_X = 520, P2_X = 540, F_Y = 480;

function misprintFormula(ctx, alpha) {
  rich(ctx, [{ t: 'N*K', sup: '2' }], P1_X, F_Y, { size: 96, align: 'right', color: INK, alpha });
  const w2 = rich(ctx, [{ t: ' + M' }], P2_X, F_Y, { size: 96, align: 'left', color: INK, alpha });
  return w2;
}

function redCircle(ctx, p, pulse) {
  if (p <= 0) return;
  const cx = 655, cy = 445, rx = 138, ry = 76;
  const len = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
  ctx.save();
  ctx.strokeStyle = withAlpha(CIRCLE, 0.85 + 0.15 * pulse);
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.setLineDash([len, len]);
  ctx.lineDashOffset = len * (1 - clamp(p));
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, -0.06, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function crossOut(ctx, p) {
  if (p <= 0) return;
  const k = easeOut(clamp(p));
  ctx.save();
  ctx.strokeStyle = CIRCLE;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(536, 396);
  ctx.lineTo(lerp(536, 782, k), lerp(396, 500, k));
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(782, 396);
  ctx.lineTo(lerp(782, 536, k), lerp(396, 500, k));
  ctx.stroke();
  ctx.restore();
}

// the slide's own two-stage breakdown (as printed): depthwise N*K^2 + pointwise M.
// in the correct beat the pointwise box is fixed live: M crossed out, M*N written in.
function stageBox(ctx, cx, y, label, formulaParts, sub, o = {}) {
  const w = 360, h = 170, x = cx - w / 2;
  const alpha = o.alpha ?? 1;
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = '#F5F0E4'; ctx.fill();
  ctx.strokeStyle = '#C9C2B0'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, label, cx, y + 42, { size: 36, weight: 800, family: 'mono', color: INK_SOFT, align: 'center' });
  rich(ctx, formulaParts, cx, y + 108, { size: 52, align: 'center' });
  text(ctx, sub, cx, y + 152, { size: 36, weight: 600, family: 'body', color: INK_SOFT, align: 'center', alpha: o.subAlpha ?? 1 });
  ctx.restore();
}

function drawStages(ctx, env, mode) {
  const p = env.phase(env.key).p;
  const appear = mode === 'hook' ? clamp((p - 0.35) / 0.3) : 1;
  // arrow + plus between the boxes
  ctx.save();
  ctx.globalAlpha = appear;
  ctx.strokeStyle = INK_SOFT;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(502, 775); ctx.lineTo(578, 775); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(562, 761); ctx.lineTo(578, 775); ctx.lineTo(562, 789); ctx.stroke();
  ctx.restore();
  text(ctx, '+', 540, 742, { size: 44, weight: 800, family: 'mono', color: INK, align: 'center', alpha: appear });
  stageBox(ctx, 310, 690, 'DEPTHWISE', [{ t: 'N*K', sup: '2', col: TEAL }], 'per-channel filters', { alpha: appear });
  if (mode !== 'correct') {
    stageBox(ctx, 770, 690, 'POINTWISE', [{ t: 'M' }], 'M filters', { alpha: appear });
    return;
  }
  // correct beat: the pointwise box is repaired live
  const cross = clamp((p - 0.05) / 0.2);
  const subSwap = clamp((p - 0.3) / 0.2);
  const fix = clamp((p - 0.55) / 0.25);
  stageBox(ctx, 770, 690, 'POINTWISE', [{ t: 'M', col: withAlpha(INK, 1 - fix) }], 'M filters', { subAlpha: 1 - subSwap });
  if (subSwap > 0) text(ctx, 'each spans N channels', 770, 842, { size: 36, weight: 600, family: 'body', color: INK_SOFT, align: 'center', alpha: subSwap });
  if (cross > 0) {
    const k = easeOut(cross);
    ctx.save();
    ctx.strokeStyle = CIRCLE;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(734, 762); ctx.lineTo(lerp(734, 806, k), lerp(762, 818, k)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(806, 762); ctx.lineTo(lerp(806, 734, k), lerp(762, 818, k)); ctx.stroke();
    ctx.restore();
  }
  if (fix > 0) {
    const s = easeOutBack(fix);
    ctx.save();
    ctx.translate(770, 798); ctx.scale(s, s); ctx.translate(-770, -798);
    rich(ctx, [{ t: 'M*N', col: AMBER }], 770, 808, { size: 52, align: 'center' });
    ctx.restore();
  }
}

function drawHookScreen(ctx, env) {
  text(ctx, 'DEPTHWISE-SEPARABLE CONV', 540, 292, { size: 48, weight: 800, family: 'display', color: INK, align: 'center' });
  text(ctx, 'parameter count, as printed', 540, 348, { size: 36, weight: 600, family: 'body', color: INK_SOFT, align: 'center' });
  misprintFormula(ctx, 1);
  drawStages(ctx, env, 'hook');
  const p = clamp((env.phase('hook').p - 0.55) / 0.4);
  redCircle(ctx, p, 0);
}

function drawMisprintScreen(ctx, env) {
  text(ctx, 'DEPTHWISE-SEPARABLE CONV', 540, 292, { size: 48, weight: 800, family: 'display', color: INK, align: 'center' });
  misprintFormula(ctx, 1);
  drawStages(ctx, env, 'misprint');
  const p = env.phase('misprint').p;
  redCircle(ctx, 1, 0.5 + 0.5 * Math.sin(env.t * 6));
  // TYPO? tag
  const tp = clamp((p - 0.25) / 0.25);
  if (tp > 0) {
    const s = easeOutBack(tp);
    ctx.save();
    ctx.translate(860, 360);
    ctx.rotate(-0.14);
    ctx.scale(s, s);
    rr(ctx, -90, -34, 180, 68, 10);
    ctx.fillStyle = withAlpha(CIRCLE, 0.12); ctx.fill();
    ctx.strokeStyle = CIRCLE; ctx.lineWidth = 4; ctx.stroke();
    text(ctx, 'TYPO?', 0, 14, { size: 44, weight: 800, family: 'display', color: CIRCLE, align: 'center' });
    ctx.restore();
  }
}

function studentBubble(ctx, str, p) {
  if (p <= 0) return;
  const s = easeOutBack(clamp(p));
  ctx.save();
  ctx.translate(660, 1036);
  ctx.scale(s, s);
  ctx.translate(-660, -1036);
  rr(ctx, 440, 990, 400, 92, 24);
  ctx.fillStyle = '#1B2436'; ctx.fill();
  ctx.strokeStyle = withAlpha('#7EC8FF', 0.7); ctx.lineWidth = 3; ctx.stroke();
  text(ctx, str, 640, 1048, { size: 36, weight: 700, family: 'display', color: '#EAF4FF', align: 'center' });
  ctx.beginPath(); ctx.arc(900, 1036, 36, 0, TAU);
  ctx.fillStyle = withAlpha('#7EC8FF', 0.2); ctx.fill();
  ctx.strokeStyle = '#7EC8FF'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, 'S', 900, 1050, { size: 40, weight: 800, family: 'display', color: '#7EC8FF', align: 'center' });
  ctx.restore();
}

function drawCatchScreen(ctx, env) {
  text(ctx, 'DEPTHWISE-SEPARABLE CONV', 540, 292, { size: 48, weight: 800, family: 'display', color: INK, align: 'center' });
  misprintFormula(ctx, 1);
  drawStages(ctx, env, 'catch');
  redCircle(ctx, 1, 0.5 + 0.5 * Math.sin(env.t * 6));
  // red underline under "+ M"
  ctx.save();
  ctx.strokeStyle = CIRCLE;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(540, 512); ctx.lineTo(776, 512); ctx.stroke();
  ctx.restore();
}

function drawCorrectScreen(ctx, env) {
  const p = env.phase('correct').p;
  text(ctx, 'THE POINTWISE STAGE', 540, 292, { size: 48, weight: 800, family: 'display', color: INK, align: 'center' });
  misprintFormula(ctx, 0.35);
  crossOut(ctx, clamp((p - 0.05) / 0.3));
  drawStages(ctx, env, 'correct');
}

function drawDeriveScreen(ctx, env) {
  const p = env.phase('derive').p;
  text(ctx, 'THE CORRECT COUNT', 540, 292, { size: 48, weight: 800, family: 'display', color: INK, align: 'center' });
  // corrected formula, color-coded, types in
  const a1 = clamp(p / 0.25);
  const a2 = clamp((p - 0.3) / 0.25);
  rich(ctx, [{ t: 'N*K', sup: '2', col: TEAL }], P1_X, 470, { size: 96, align: 'right', alpha: a1 });
  rich(ctx, [{ t: ' + M*N', col: AMBER }], P2_X, 470, { size: 96, align: 'left', alpha: a2 });
  text(ctx, 'depthwise', 415, 556, { size: 36, weight: 700, family: 'mono', color: TEAL, align: 'center', alpha: a1 });
  text(ctx, 'pointwise', 713, 556, { size: 36, weight: 700, family: 'mono', color: AMBER, align: 'center', alpha: a2 });
  // total line
  const a3 = clamp((p - 0.6) / 0.25);
  rich(ctx, [{ t: 'total = N*K', sup: '2' }, { t: ' + M*N', col: AMBER }], 540, 680, { size: 56, align: 'center', alpha: a3 });
  // green check
  const ck = clamp((p - 0.8) / 0.2);
  if (ck > 0) {
    ctx.save();
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(830, 640);
    ctx.lineTo(lerp(830, 852, ck), lerp(640, 664, ck));
    if (ck > 0.5) ctx.lineTo(lerp(852, 900, (ck - 0.5) * 2), lerp(664, 596, (ck - 0.5) * 2));
    ctx.stroke();
    ctx.restore();
  }
}

function bar(ctx, x, y, w, h, frac, col, label, value, p, valueCol) {
  text(ctx, label, x, y - 14, { size: 36, weight: 700, family: 'mono', color: INK });
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = '#D8D2C2'; ctx.fill();
  const fw = Math.max(h, w * frac * easeOut(clamp(p)));
  rr(ctx, x, y, fw, h, 10);
  ctx.fillStyle = col; ctx.fill();
  text(ctx, value, x + w, y - 14, { size: 40, weight: 800, family: 'mono', color: valueCol, align: 'right' });
}

function drawNumsScreen(ctx, env) {
  const p = env.phase('nums').p;
  text(ctx, 'PARAMETER COUNT - K=3, N=M=256', 540, 292, { size: 36, weight: 800, family: 'mono', color: INK, align: 'center' });
  const bw = 780, bx = 150;
  bar(ctx, bx, 380, bw, 52, 1, RED, 'STANDARD  M*K^2*N', commas(Math.round(STD * easeOut(clamp(p / 0.5)))), clamp(p / 0.5), RED);
  bar(ctx, bx, 500, bw, 52, SEP / STD, GREEN, 'SEPARABLE  N*K^2 + M*N', commas(Math.round(SEP * easeOut(clamp((p - 0.3) / 0.5)))), clamp((p - 0.3) / 0.5), GREEN);
  // ratio hint under the short bar
  const a = clamp((p - 0.8) / 0.2);
  text(ctx, 'same output. a fraction of the weights.', 540, 640, { size: 36, weight: 600, family: 'body', color: INK_SOFT, align: 'center', alpha: a });
}

function drawNums2Screen(ctx, env) {
  const p = env.phase('nums2').p;
  text(ctx, 'PARAMETER COUNT - K=3, N=M=256', 540, 292, { size: 36, weight: 800, family: 'mono', color: INK, align: 'center' });
  const bw = 780, bx = 150;
  bar(ctx, bx, 380, bw, 52, 1, RED, 'STANDARD  M*K^2*N', commas(STD), 1, RED);
  bar(ctx, bx, 500, bw, 52, SEP / STD, GREEN, 'SEPARABLE  N*K^2 + M*N', commas(SEP), 1, GREEN);
  // the separable total splits into its two stages
  const a1 = clamp(p / 0.25);
  const a2 = clamp((p - 0.3) / 0.25);
  const a3 = clamp((p - 0.6) / 0.25);
  rich(ctx, [{ t: commas(DW), col: TEAL }], 320, 680, { size: 72, align: 'center', alpha: a1 });
  text(ctx, 'depthwise N*K^2', 320, 736, { size: 36, weight: 700, family: 'mono', color: TEAL, align: 'center', alpha: a1 });
  text(ctx, '+', 540, 680, { size: 72, weight: 800, family: 'mono', color: INK, align: 'center', alpha: a2 });
  rich(ctx, [{ t: commas(PW), col: AMBER }], 760, 680, { size: 72, align: 'center', alpha: a2 });
  text(ctx, 'pointwise M*N', 760, 736, { size: 36, weight: 700, family: 'mono', color: AMBER, align: 'center', alpha: a2 });
  rich(ctx, [{ t: '= ' }, { t: commas(SEP), col: GREEN }], 540, 830, { size: 72, align: 'center', alpha: a3 });
}

function drawRatioScreen(ctx, env) {
  const p = env.phase('ratio').p;
  // star burst behind the badge
  const bp = clamp((p - 0.1) / 0.25);
  if (bp > 0) {
    ctx.save();
    ctx.translate(540, 470);
    ctx.strokeStyle = withAlpha(AMBER, 0.5);
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.2;
      const r1 = 150 + 30 * easeOut(bp);
      const r2 = r1 + 60 * easeOut(clamp(bp * 1.4 - 0.3));
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();
  }
  const s = easeOutBack(bp);
  ctx.save();
  ctx.translate(540, 470);
  ctx.scale(s, s);
  ctx.translate(-540, -470);
  text(ctx, RATIO.toFixed(1) + 'x', 540, 500, { size: 130, weight: 800, family: 'display', color: GREEN, align: 'center' });
  text(ctx, 'FEWER WEIGHTS', 540, 570, { size: 48, weight: 800, family: 'display', color: INK, align: 'center' });
  ctx.restore();
  const a = clamp((p - 0.45) / 0.25);
  rich(ctx, [{ t: 'ratio = 1/M + 1/K', sup: '2' }], 540, 700, { size: 56, align: 'center', alpha: a });
  text(ctx, 'K=3, N=M=256', 540, 760, { size: 36, weight: 600, family: 'mono', color: INK_SOFT, align: 'center', alpha: a });
}

function drawLockScreen(ctx, env) {
  const p = env.phase('lock').p;
  rich(ctx, [{ t: 'N*K', sup: '2', col: TEAL }], P1_X, 400, { size: 72, align: 'right' });
  rich(ctx, [{ t: ' + M*N', col: AMBER }], P2_X, 400, { size: 72, align: 'left' });
  const a1 = easeOutBack(clamp(p * 2.5));
  const a2 = easeOutBack(clamp(p * 2.5 - 0.6));
  ctx.save();
  ctx.translate(540, 560); ctx.scale(a1, a1); ctx.translate(-540, -560);
  text(ctx, 'KNOW THE FORMULA.', 540, 560, { size: 52, weight: 800, family: 'display', color: INK, align: 'center' });
  ctx.restore();
  ctx.save();
  ctx.translate(540, 634); ctx.scale(a2, a2); ctx.translate(-540, -634);
  text(ctx, 'SPOT THE MISPRINT.', 540, 634, { size: 52, weight: 800, family: 'display', color: CIRCLE, align: 'center' });
  ctx.restore();
  text(ctx, 'MobileNet - Xception', 540, 730, { size: 36, weight: 700, family: 'mono', color: INK_SOFT, align: 'center', alpha: clamp(p * 2 - 1.2) });
}

// ── main ─────────────────────────────────────────────────────────────────────

export default defineVideo({
  id: 162,
  backdrop: false,
  draw(ctx, t, env) {
    drawHall(ctx, t);
    drawScreen(ctx, t);
    // screen content is clipped to the screen surface
    ctx.save();
    ctx.beginPath();
    ctx.rect(SCR.x, SCR.y + HEADER_H, SCR.w, SCR.h - HEADER_H);
    ctx.clip();
    const k = env.key;
    if (k === 'hook') drawHookScreen(ctx, env);
    else if (k === 'misprint') drawMisprintScreen(ctx, env);
    else if (k === 'catch') drawCatchScreen(ctx, env);
    else if (k === 'correct') drawCorrectScreen(ctx, env);
    else if (k === 'derive') drawDeriveScreen(ctx, env);
    else if (k === 'nums') drawNumsScreen(ctx, env);
    else if (k === 'nums2') drawNums2Screen(ctx, env);
    else if (k === 'ratio') drawRatioScreen(ctx, env);
    else drawLockScreen(ctx, env);
    ctx.restore();
    if (env.key === 'catch') studentBubble(ctx, 'the slide says + M', clamp(env.phase('catch').p * 3));
    drawProfessor(ctx, env);
    drawSeats(ctx);
    vignette(ctx, 0.5);
    grain(ctx, t, 0.035);
  },
});
