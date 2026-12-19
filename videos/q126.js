// Q126 · "Pseudo-labels teach depth" — format: teacher-student-depth.
// A dusk print studio: photo prints hang on two wires, a warm lamp burns top-left,
// a frozen DINOv2 bust keeps watch from a pedestal at back left. The maths is real:
// every depth wash is computed from a ground-plane perspective (Z ~ 1/(y - horizon)),
// the CutMix patch flies into the photo and its pseudo-label in perfect sync,
// and the student's noisy wash really converges to the teacher's. All timing key off env cues.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng, mix, withAlpha,
  rr, text, glow, vignette, grain, flow, sampleBezier, polyline, arrow, commas,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const INK_D = '#191531';
const AMBER = '#FFC23D';
const VIOLET = '#B983FF';
const NEAR = '#FFB03A';
const MID = '#B983FF';
const FAR = '#2A2350';

// ── deterministic scatter (precomputed once, never per frame) ──
const DUST = (() => {
  const r = rng(126);
  return Array.from({ length: 40 }, () => ({ x: 60 + r() * 960, y: 140 + r() * 980, r: 1.5 + r() * 2.5, ph: r() * TAU, sp: 6 + r() * 14 }));
})();
const NOISE_COLORS = (() => {
  const r = rng(899);
  const base = ['#FF7AD9', '#5CD6FF', '#C6FF3D', '#FFC23D', '#FF7A45', '#B983FF', '#3DF29A'];
  return Array.from({ length: 48 }, (_, i) => mix(base[i % base.length], r() > 0.5 ? '#FFFFFF' : '#101018', r() * 0.5));
})();
const NOISE_Z = (() => {
  const r = rng(1777);
  return Array.from({ length: 48 }, () => r() - 0.5);
})();
const SHIMMER = (() => {
  const r = rng(126 * 13);
  return Array.from({ length: 36 }, () => ({ u: r(), v: r(), ph: r() * TAU }));
})();

/** Depth colour ramp: 0 = near (warm amber), 1 = far (deep indigo). */
function ramp(z) {
  const k = clamp(z);
  return k < 0.5 ? mix(NEAR, MID, k * 2) : mix(MID, FAR, (k - 0.5) * 2);
}

const wireY = (x, base, sag) => base + sag * Math.sin(Math.PI * clamp((x - 70) / 940));

// ── the procedural street scene + real ground-plane depth wash ──
function drawStreet(ctx, x, y, w, h, o = {}) {
  const { washP = 0, washA = 0.82, noisy = 0, fine = false, alpha = 1, dim = 0 } = o;
  if (alpha <= 0 || w < 8 || h < 8) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, x, y, w, h, 10);
  ctx.clip();
  const hy = y + h * 0.45;
  const sg = ctx.createLinearGradient(0, y, 0, hy);
  sg.addColorStop(0, '#2A2350');
  sg.addColorStop(1, '#E8906A');
  ctx.fillStyle = sg;
  ctx.fillRect(x, y, w, hy - y);
  ctx.fillStyle = '#FFD9A0';
  ctx.beginPath();
  ctx.arc(x + w * 0.68, hy - h * 0.13, Math.max(2, h * 0.085), 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#3A2E4E';
  ctx.fillRect(x, hy, w, y + h - hy);
  ctx.fillStyle = '#241C38';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.44, hy);
  ctx.lineTo(x + w * 0.56, hy);
  ctx.lineTo(x + w * 0.88, y + h);
  ctx.lineTo(x + w * 0.12, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(240,230,210,0.5)';
  for (let k = 0; k < 3; k++) {
    const f = (k + 1) / 4;
    const dy = hy + (y + h - hy) * f * f;
    const dw = Math.max(2, w * 0.012 * (0.4 + f));
    const dh = Math.max(2, h * 0.03 * (0.3 + f));
    ctx.fillRect(x + w * 0.5 - dw / 2, dy, dw, dh);
  }
  ctx.strokeStyle = '#171226';
  ctx.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    const f = [0.3, 0.6, 0.92][k];
    const by = hy + (y + h - hy) * f;
    const bx = x + w * 0.5 + w * 0.36 * f;
    const ph2 = (by - hy) * 0.85;
    ctx.lineWidth = Math.max(2, w * 0.014 * (0.5 + f));
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx, by - ph2);
    ctx.stroke();
    ctx.lineWidth = Math.max(1.5, w * 0.01);
    ctx.beginPath();
    ctx.moveTo(bx - ph2 * 0.18, by - ph2 * 0.82);
    ctx.lineTo(bx + ph2 * 0.18, by - ph2 * 0.82);
    ctx.stroke();
  }
  if (washP > 0) {
    const N = fine ? 40 : 24;
    for (let i = 0; i < N; i++) {
      const y0 = y + (h * i) / N;
      const y1 = y + (h * (i + 1)) / N;
      const mid = (y0 + y1) / 2;
      let z = mid < hy ? 1 : 1 - (mid - hy) / (y + h - hy);
      if (noisy > 0) z = clamp(z + NOISE_Z[i % 48] * noisy * 0.7);
      const rel = clamp((mid - y) / h);
      const appear = clamp((washP - (1 - rel) * 0.45) * 3);
      if (appear <= 0) continue;
      let col = ramp(z);
      if (noisy > 0) col = mix(col, NOISE_COLORS[i % 48], noisy * 0.8);
      ctx.globalAlpha = alpha * appear * washA * (mid < hy ? 0.55 : 1);
      ctx.fillStyle = col;
      ctx.fillRect(x, y0, w, y1 - y0 + 0.5);
    }
    ctx.globalAlpha = alpha;
  }
  if (dim > 0) {
    ctx.fillStyle = `rgba(10,8,20,${dim})`;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, x, y, w, h, 10);
  ctx.strokeStyle = 'rgba(240,230,210,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

// ── a print hanging on a wire (sway, clothespins, tag sticker) ──
function drawPrint(ctx, cx, topY, w, h, t, o = {}) {
  const { alpha = 1, tag = null, tagCol = AMBER, tagP = 0, blank = false, washP = 0, noisy = 0, fine = false } = o;
  if (alpha <= 0) return;
  const ang = Math.sin(t * 0.9 + cx * 0.013) * 0.018;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, topY - 6);
  ctx.rotate(ang);
  ctx.translate(-cx, -(topY - 6));
  ctx.fillStyle = '#8A6A4A';
  for (const s of [-1, 1]) {
    rr(ctx, cx + s * w * 0.3 - 5, topY - 16, 10, 24, 3);
    ctx.fill();
  }
  drawStreet(ctx, cx - w / 2, topY, w, h, { washP, noisy, fine });
  if (blank) {
    ctx.save();
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = 'rgba(240,230,210,0.4)';
    ctx.lineWidth = 2;
    rr(ctx, cx - 95, topY - 34, 190, 44, 10);
    ctx.stroke();
    ctx.restore();
  }
  if (tag && tagP > 0) {
    const k = easeOutBack(clamp(tagP));
    ctx.save();
    ctx.translate(cx, topY - 12);
    ctx.scale(k, k);
    rr(ctx, -95, -22, 190, 44, 10);
    ctx.fillStyle = tagCol;
    ctx.fill();
    text(ctx, tag, 0, 13, { size: 36, weight: 700, family: 'mono', color: '#1A1428', align: 'center' });
    ctx.restore();
  }
  ctx.restore();
}

// ── room, lamp, dust, wires ──
function drawRoom(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#151029');
  g.addColorStop(0.55, '#0C0918');
  g.addColorStop(1, '#06040D');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 2;
  for (let x = 90; x < W; x += 150) {
    ctx.beginPath();
    ctx.moveTo(x, 120);
    ctx.lineTo(x, 1140);
    ctx.stroke();
  }
  const fg = ctx.createLinearGradient(0, 1130, 0, H);
  fg.addColorStop(0, '#0A0714');
  fg.addColorStop(1, '#05030A');
  ctx.fillStyle = fg;
  ctx.fillRect(0, 1130, W, H - 1130);
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(60, 1130);
  ctx.lineTo(1020, 1130);
  ctx.stroke();
}

function drawLamp(ctx, t, env) {
  const on = clamp(env.t / 1.2);
  const flick = 0.92 + 0.08 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1.7);
  const g = ctx.createRadialGradient(220, 300, 30, 220, 300, 620);
  g.addColorStop(0, withAlpha(AMBER, 0.26 * on * flick));
  g.addColorStop(0.5, withAlpha(AMBER, 0.09 * on * flick));
  g.addColorStop(1, withAlpha(AMBER, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 1250);
  // warm pool of light on the floor
  const fg = ctx.createRadialGradient(430, 1120, 20, 430, 1120, 420);
  fg.addColorStop(0, withAlpha(AMBER, 0.1 * on * flick));
  fg.addColorStop(1, withAlpha(AMBER, 0));
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.ellipse(430, 1120, 420, 70, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#3A3350';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(220, 120);
  ctx.lineTo(220, 196);
  ctx.stroke();
  ctx.fillStyle = '#2A2138';
  ctx.beginPath();
  ctx.moveTo(192, 196);
  ctx.lineTo(248, 196);
  ctx.lineTo(272, 252);
  ctx.lineTo(168, 252);
  ctx.closePath();
  ctx.fill();
  glow(ctx, AMBER, 30, () => {
    ctx.fillStyle = withAlpha('#FFE9B8', on * flick);
    ctx.beginPath();
    ctx.arc(220, 262, 14, 0, TAU);
    ctx.fill();
  });
}

function drawDust(ctx, t, env) {
  const on = clamp(env.t / 1.5);
  if (on <= 0) return;
  for (const d of DUST) {
    const yy = 140 + ((((d.y - 140 - t * d.sp) % 980) + 980) % 980);
    const a = on * (0.1 + 0.16 * (0.5 + 0.5 * Math.sin(t * 1.7 + d.ph)));
    ctx.fillStyle = withAlpha('#FFD9A0', a);
    ctx.beginPath();
    ctx.arc(d.x + Math.sin(t * 0.5 + d.ph) * 12, yy, d.r, 0, TAU);
    ctx.fill();
  }
}

function drawWire(ctx, base, sag) {
  const pts = [];
  for (let x = 70; x <= 1010; x += 40) pts.push([x, wireY(x, base, sag)]);
  polyline(ctx, pts, { color: 'rgba(210,200,240,0.28)', width: 2.5 });
}

// ── the frozen DINOv2 bust on its pedestal (back left) ──
function drawStatue(ctx, t, env) {
  const speaking = env.speaker === 'CRITIC' ? 0.5 + 0.5 * Math.sin(env.phase('statue').local * 3.2) : 0.12;
  ctx.fillStyle = '#2E2A45';
  rr(ctx, 78, 786, 124, 342, 6);
  ctx.fill();
  rr(ctx, 64, 762, 152, 26, 6);
  ctx.fill();
  rr(ctx, 58, 1104, 164, 26, 6);
  ctx.fill();
  rr(ctx, 58, 800, 146, 88, 8);
  ctx.fillStyle = '#14101F';
  ctx.fill();
  ctx.strokeStyle = withAlpha(VIOLET, 0.35 + 0.5 * speaking);
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'DINOv2', 131, 836, { size: 36, weight: 700, family: 'mono', color: '#C9C2E8', align: 'center' });
  text(ctx, 'FROZEN', 131, 876, { size: 36, weight: 700, family: 'mono', color: withAlpha('#C9C2E8', 0.75), align: 'center', letterSpacing: 4 });
  const bg = ctx.createLinearGradient(90, 640, 200, 780);
  bg.addColorStop(0, '#8A84A8');
  bg.addColorStop(1, '#5A5478');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.ellipse(140, 748, 52, 22, 0, 0, TAU);
  ctx.fill();
  rr(ctx, 126, 716, 28, 30, 8);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(140, 692, 32, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = withAlpha(AMBER, 0.45);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(140, 692, 32, Math.PI * 0.55, Math.PI * 1.45);
  ctx.stroke();
}

// ── figures ──
function drawTeacher(ctx, tip, alpha) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(240, 1128, 72, 12, 0, 0, TAU);
  ctx.fill();
  // body + head as one readable silhouette with a faint edge
  ctx.fillStyle = INK_D;
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 2;
  rr(ctx, 198, 905, 84, 218, 30);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(240, 862, 33, 0, TAU);
  ctx.fill();
  ctx.stroke();
  rr(ctx, 228, 888, 24, 26, 8);
  ctx.fill();
  // hair bun
  ctx.beginPath();
  ctx.arc(240, 826, 12, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = withAlpha(AMBER, 0.5);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(240, 862, 33, Math.PI * 0.55, Math.PI * 1.45);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(200, 930);
  ctx.lineTo(199, 1115);
  ctx.stroke();
  const shoulder = [275, 932];
  const dx = tip[0] - shoulder[0];
  const dy = tip[1] - shoulder[1];
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const reach = clamp(dist - 240, 70, 210);
  const hand = [shoulder[0] + ux * reach, shoulder[1] + uy * reach];
  const elbow = [(shoulder[0] + hand[0]) / 2 - uy * 26, (shoulder[1] + hand[1]) / 2 + ux * 26];
  ctx.strokeStyle = INK_D;
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(shoulder[0], shoulder[1]);
  ctx.lineTo(elbow[0], elbow[1]);
  ctx.lineTo(hand[0], hand[1]);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(shoulder[0], shoulder[1] - 8);
  ctx.lineTo(elbow[0], elbow[1] - 8);
  ctx.lineTo(hand[0], hand[1] - 8);
  ctx.stroke();
  // hand
  ctx.fillStyle = '#241E3F';
  ctx.beginPath();
  ctx.arc(hand[0], hand[1], 11, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = withAlpha(AMBER, 0.6);
  ctx.lineWidth = 2;
  ctx.stroke();
  // pointer stick: grip near the hand, pale wood toward the tip
  const stickLen = Math.max(40, dist - reach);
  const sx = hand[0] + ux * stickLen;
  const sy = hand[1] + uy * stickLen;
  ctx.strokeStyle = '#6B4F2E';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(hand[0], hand[1]);
  ctx.lineTo(hand[0] + ux * stickLen * 0.3, hand[1] + uy * stickLen * 0.3);
  ctx.stroke();
  ctx.strokeStyle = '#D8B98A';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(hand[0] + ux * stickLen * 0.3, hand[1] + uy * stickLen * 0.3);
  ctx.lineTo(sx, sy);
  ctx.stroke();
  glow(ctx, AMBER, 14, () => {
    ctx.fillStyle = AMBER;
    ctx.beginPath();
    ctx.arc(sx, sy, 6, 0, TAU);
    ctx.fill();
  });
  ctx.restore();
}

function drawStudent(ctx, alpha) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(905, 1128, 56, 10, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#1D1836';
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 2;
  rr(ctx, 872, 952, 66, 172, 26);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(905, 914, 26, 0, TAU);
  ctx.fill();
  ctx.stroke();
  rr(ctx, 893, 936, 24, 22, 8);
  ctx.fill();
  ctx.strokeStyle = withAlpha(AMBER, 0.4);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(905, 914, 26, Math.PI * 0.55, Math.PI * 1.45);
  ctx.stroke();
  ctx.save();
  ctx.translate(836, 1016);
  ctx.rotate(-0.18);
  rr(ctx, 0, 0, 86, 112, 8);
  ctx.fillStyle = '#2A2440';
  ctx.fill();
  ctx.strokeStyle = '#4A3F6E';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = '#8A7FB8';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(12, 26 + i * 20);
    ctx.lineTo(74, 26 + i * 20);
    ctx.stroke();
  }
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(66, 96);
  ctx.lineTo(92, 128);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

// ── pointer schedule ──
const TIPS = {
  hook: [340, 990],
  labeled: [420, 400],
  pseudo: [640, 640],
  normalize: [540, 815],
  cutmix: [540, 890],
  learn: [540, 870],
  statue: [540, 585],
  result: [540, 870],
  lock: [340, 990],
};
function tipAt(env) {
  const key = env.current.key;
  const cur = TIPS[key] || TIPS.lock;
  const i = env.beatIndex;
  const prev = i > 0 ? TIPS[env.beats[i - 1].key] || cur : cur;
  const k = easeInOut(clamp(env.phase(key).local / 0.6));
  if (key === 'labeled') {
    const p = env.phase('labeled').p;
    return [lerp(170, 720, easeInOut(p)), 400];
  }
  if (key === 'pseudo') {
    const p = env.phase('pseudo').p;
    return [lerp(320, 940, easeInOut(p)), 640];
  }
  return [lerp(prev[0], cur[0], k), lerp(prev[1], cur[1], k)];
}

// ── beat-scoped alpha helper ──
function beatA(env, key, fi = 0.3, fo = 0.3) {
  if (env.current.key !== key) return 0;
  const ph = env.phase(key);
  return clamp(ph.local / fi) * clamp((ph.dur - ph.local) / fo);
}

// ── wire-2 streams: blank prints (hook/labeled), pseudo-labeled stream (pseudo) ──
function simFlow(ctx, t, env) {
  // blank stream during hook + labeled
  const blankA = clamp(env.t / 0.8) * (1 - clamp(env.phase('pseudo').local / 0.4));
  if (blankA > 0) {
    ctx.save();
    ctx.globalAlpha *= blankA;
    for (let i = 0; i < 4; i++) {
      const x = 1140 - ((env.t * 55 + i * 300) % 1300);
      if (x < -90 || x > 1120) continue;
      drawPrint(ctx, x, wireY(clamp(x, 70, 1010), 560, 22) + 12, 170, 130, t, { blank: true });
    }
    ctx.restore();
  }
  // pseudo stream
  if (!env.reached('pseudo')) return;
  const ph = env.phase('pseudo');
  const during = env.current.key === 'pseudo';
  const fadeOut = during ? 1 : clamp(1 - env.phase('normalize').local / 0.5);
  const a = clamp(ph.local / 0.3) * fadeOut;
  const p = during ? ph.p : 1;
  const tipX = lerp(320, 940, easeInOut(p));
  if (a > 0) {
    ctx.save();
    ctx.globalAlpha *= a;
    for (let i = 0; i < 6; i++) {
      const x = 1140 - ((ph.local * 160 + i * 210) % 1300);
      if (x < -90 || x > 1120) continue;
      const washP = clamp((tipX - x) / 120);
      const tagP = clamp((washP - 0.55) / 0.3);
      drawPrint(ctx, x, wireY(clamp(x, 70, 1010), 560, 22) + 12, 170, 130, t, {
        washP,
        tag: tagP > 0 ? 'PSEUDO' : null,
        tagCol: VIOLET,
        tagP,
      });
    }
    ctx.restore();
  }
  // counter
  const ca = clamp(ph.local / 0.4) * clamp(1 - env.phase('normalize').local / 0.6);
  if (ca > 0) {
    const val = Math.floor(1000000 * easeOut(clamp(p * 1.05)));
    ctx.save();
    ctx.globalAlpha *= ca;
    text(ctx, 'PSEUDO-LABELS', 1010, 190, { size: 36, weight: 700, family: 'mono', color: '#8A84A8', align: 'right', letterSpacing: 3 });
    text(ctx, commas(val), 1010, 262, { size: 64, weight: 800, family: 'display', color: AMBER, align: 'right' });
    ctx.restore();
  }
}

// ── feature-alignment threads: student to the frozen statue ──
function drawThreads(ctx, t, env) {
  if (!env.reached('statue')) return;
  const a = clamp(env.phase('statue').local / 0.5) * (1 - clamp(env.phase('result').local / 0.5));
  if (a <= 0) return;
  const from = [905, 914];
  const to = [140, 692];
  for (let k = 0; k < 3; k++) {
    const lift = (k - 1) * 90;
    const flat = sampleBezier([from, [700, 820 + lift], [400, 620 + lift * 0.6], to], 40);
    polyline(ctx, flat, { color: VIOLET, width: 2.5, alpha: 0.4 * a });
    flow(ctx, flat, { t, count: 3, color: '#E8DDFF', size: 5, speed: 0.25, alpha: 0.8 * a, phase: k / 3 });
  }
}

// ── center-stage simulations ──
function simNormalize(ctx, t, env) {
  const a = beatA(env, 'normalize');
  if (a <= 0) return;
  const ph = env.phase('normalize');
  const m = easeInOut(clamp((ph.local - 0.4) / Math.max(0.8, ph.dur * 0.45)));
  const X = 260;
  const Y = 800;
  const Wd = 560;
  const Hd = 46;
  ctx.save();
  ctx.globalAlpha *= a;
  text(ctx, 'raw guess', X, Y - 24, { size: 36, weight: 700, family: 'mono', color: withAlpha('#C9C2E8', 1 - m) });
  text(ctx, 'normalized', X, Y - 24, { size: 36, weight: 700, family: 'mono', color: withAlpha(AMBER, m) });
  ctx.save();
  ctx.setLineDash([8, 7]);
  ctx.strokeStyle = 'rgba(240,230,210,0.35)';
  ctx.lineWidth = 2;
  rr(ctx, X, Y, Wd, Hd, 8);
  ctx.stroke();
  ctx.restore();
  for (let i = 0; i < 40; i++) {
    const u = (i + 0.5) / 40;
    ctx.fillStyle = withAlpha(ramp(u), 0.18);
    ctx.fillRect(X + (Wd * i) / 40, Y, Wd / 40 + 0.5, Hd);
  }
  const slices = 48;
  for (let i = 0; i < slices; i++) {
    const u = (i + 0.5) / slices;
    const zw = clamp((u - 0.28) * 0.55);
    ctx.fillStyle = ramp(lerp(zw, u, m));
    ctx.fillRect(X + (Wd * i) / slices, Y, Wd / slices + 0.5, Hd);
  }
  if (m > 0.9) {
    const fl = (m - 0.9) / 0.1;
    glow(ctx, AMBER, 24 * fl, () => {
      rr(ctx, X, Y, Wd, Hd, 8);
      ctx.strokeStyle = withAlpha(AMBER, 0.8 * fl);
      ctx.lineWidth = 3;
      ctx.stroke();
    });
  }
  const bp = clamp((ph.local - 0.2) / 0.5) * (1 - m);
  if (bp > 0) {
    arrow(ctx, X + Wd * 0.28, Y + Hd + 26, X + 6, Y + Hd + 26, { color: '#C9C2E8', width: 3, head: 12, alpha: 0.7 * bp });
    text(ctx, 'shift + rescale', X + Wd * 0.5, Y + Hd + 66, { size: 36, weight: 700, family: 'mono', color: withAlpha('#C9C2E8', 0.8 * bp), align: 'center' });
  }
  text(ctx, 'near', X, Y + Hd + 106, { size: 36, weight: 700, family: 'mono', color: withAlpha(NEAR, 0.9) });
  text(ctx, 'far', X + Wd, Y + Hd + 106, { size: 36, weight: 700, family: 'mono', color: withAlpha('#8A84A8', 0.9), align: 'right' });
  ctx.restore();
}

function simCutmix(ctx, t, env) {
  const a = beatA(env, 'cutmix');
  if (a <= 0) return;
  const ph = env.phase('cutmix');
  const flyDur = Math.max(0.9, ph.dur * 0.4);
  const flyP = easeInOut(clamp((ph.local - 0.6) / flyDur));
  const landP = clamp((ph.local - 0.6 - flyDur) / 0.3);
  ctx.save();
  ctx.globalAlpha *= a;
  // donor strip: photo half + pseudo-label half
  const DX = 290;
  const DY = 730;
  const DW = 540;
  const DH = 56;
  ctx.save();
  rr(ctx, DX, DY, DW, DH, 8);
  ctx.clip();
  drawStreet(ctx, DX, DY, DW / 2, DH, {});
  for (let i = 0; i < 27; i++) {
    ctx.fillStyle = ramp((i + 0.5) / 27);
    ctx.fillRect(DX + DW / 2 + (DW / 2) * (i / 27), DY, DW / 54 + 0.5, DH);
  }
  ctx.restore();
  rr(ctx, DX, DY, DW, DH, 8);
  ctx.strokeStyle = 'rgba(240,230,210,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'donor', DX + 8, DY - 14, { size: 36, weight: 700, family: 'mono', color: '#C9C2E8' });
  // target panels
  const P1 = [270, 830, 270, 200];
  const P2 = [560, 830, 270, 200];
  text(ctx, 'photo', P1[0] + P1[2] / 2, P1[1] - 22, { size: 36, weight: 700, family: 'mono', color: '#C9C2E8', align: 'center' });
  text(ctx, 'pseudo-label', P2[0] + P2[2] / 2, P2[1] - 22, { size: 36, weight: 700, family: 'mono', color: VIOLET, align: 'center' });
  drawStreet(ctx, P1[0], P1[1], P1[2], P1[3], {});
  drawStreet(ctx, P2[0], P2[1], P2[2], P2[3], { washP: 1, washA: 0.85 });
  const PW = 130;
  const PH = 44;
  const srcPhoto = [DX + 90, DY + 6, PW, PH];
  const srcLabel = [DX + DW / 2 + 90, DY + 6, PW, PH];
  const tgtPhoto = [P1[0] + 90, P1[1] + 78, PW, PH];
  const tgtLabel = [P2[0] + 90, P2[1] + 78, PW, PH];
  ctx.save();
  ctx.setLineDash([7, 6]);
  ctx.strokeStyle = withAlpha(AMBER, 0.55 * (1 - landP));
  ctx.lineWidth = 2.5;
  rr(ctx, ...tgtPhoto, 6);
  ctx.stroke();
  rr(ctx, ...tgtLabel, 6);
  ctx.stroke();
  ctx.restore();
  const lerpRect = (s, e, k) => [lerp(s[0], e[0], k), lerp(s[1], e[1], k), lerp(s[2], e[2], k), lerp(s[3], e[3], k)];
  const fp = lerpRect(srcPhoto, tgtPhoto, flyP);
  const fl = lerpRect(srcLabel, tgtLabel, flyP);
  if (flyP > 0.05 && flyP < 0.95) {
    ctx.save();
    ctx.setLineDash([5, 8]);
    ctx.strokeStyle = withAlpha('#FFFFFF', 0.25);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fp[0] + fp[2] / 2, fp[1] + fp[3]);
    ctx.lineTo(fl[0] + fl[2] / 2, fl[1]);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  rr(ctx, fp[0], fp[1], fp[2], fp[3], 6);
  ctx.clip();
  drawStreet(ctx, fp[0] - 40, fp[1] - 30, fp[2] + 80, fp[3] + 60, {});
  ctx.restore();
  ctx.save();
  rr(ctx, fl[0], fl[1], fl[2], fl[3], 6);
  ctx.clip();
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = ramp((i + 0.5) / 14);
    ctx.fillRect(fl[0] + (fl[2] * i) / 14, fl[1], fl[2] / 14 + 0.5, fl[3]);
  }
  ctx.restore();
  rr(ctx, fp[0], fp[1], fp[2], fp[3], 6);
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 3;
  ctx.stroke();
  rr(ctx, fl[0], fl[1], fl[2], fl[3], 6);
  ctx.strokeStyle = VIOLET;
  ctx.lineWidth = 3;
  ctx.stroke();
  if (landP > 0 && landP < 1) {
    ctx.fillStyle = withAlpha('#FFFFFF', 0.5 * (1 - landP));
    rr(ctx, ...tgtPhoto, 6);
    ctx.fill();
    rr(ctx, ...tgtLabel, 6);
    ctx.fill();
  }
  ctx.restore();
}

function simLearn(ctx, t, env) {
  const a = beatA(env, 'learn');
  if (a <= 0) return;
  const ph = env.phase('learn');
  const lp = easeInOut(clamp(ph.local / Math.max(1, ph.dur * 0.7)));
  const X = 380;
  const Y = 740;
  const Wd = 320;
  const Hd = 240;
  ctx.save();
  ctx.globalAlpha *= a;
  drawStreet(ctx, X, Y, Wd, Hd, { washP: 1, noisy: 1 - lp, washA: 0.85 });
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(X + (Wd * i) / 4, Y);
    ctx.lineTo(X + (Wd * i) / 4, Y + Hd);
    ctx.stroke();
  }
  for (let j = 1; j < 3; j++) {
    ctx.beginPath();
    ctx.moveTo(X, Y + (Hd * j) / 3);
    ctx.lineTo(X + Wd, Y + (Hd * j) / 3);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const cp = clamp((lp - i / 12) * 6);
    if (cp <= 0) continue;
    ctx.fillStyle = withAlpha('#FFFFFF', 0.1 * cp * (0.6 + 0.4 * Math.sin(t * 5 + i)));
    ctx.fillRect(X + (Wd * (i % 4)) / 4, Y + (Hd * Math.floor(i / 4)) / 3, Wd / 4, Hd / 3);
  }
  const err = 1 - lp;
  const BX = 380;
  const BY = 1010;
  const BW = 320;
  const BH = 22;
  rr(ctx, BX, BY, BW, BH, 11);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fill();
  if (err > 0.01) {
    rr(ctx, BX, BY, Math.max(BH, BW * err), BH, 11);
    ctx.fillStyle = mix('#FF4D6A', '#3DFFA2', 1 - err);
    ctx.fill();
  }
  text(ctx, 'loss', BX, BY + 62, { size: 36, weight: 700, family: 'mono', color: '#C9C2E8' });
  text(ctx, lerp(0.84, 0.03, lp).toFixed(2), BX + BW, BY + 62, { size: 40, weight: 700, family: 'mono', color: mix('#FF4D6A', '#3DFFA2', lp), align: 'right' });
  ctx.restore();
}

function simResult(ctx, t, env) {
  const a = beatA(env, 'result', 0.3, 0.35);
  if (a <= 0) return;
  const ph = env.phase('result');
  const g = easeInOut(clamp(ph.local / 0.6));
  const X = lerp(380, 300, g);
  const Y = lerp(740, 700, g);
  const Wd = lerp(320, 480, g);
  const Hd = lerp(240, 330, g);
  ctx.save();
  ctx.globalAlpha *= a;
  drawStreet(ctx, X, Y, Wd, Hd, { washP: 1, fine: true, washA: 0.88 });
  for (const s of SHIMMER) {
    const tw = 0.5 + 0.5 * Math.sin(t * 3 + s.ph);
    ctx.fillStyle = withAlpha('#FFFFFF', 0.25 * tw * g);
    ctx.fillRect(X + s.u * Wd, Y + s.v * Hd, 3, 3);
  }
  text(ctx, 'dense depth - every pixel', 540, Y + Hd + 42, { size: 36, weight: 700, family: 'mono', color: '#E8DDFF', align: 'center' });
  text(ctx, 'relative - scale ambiguous', 540, Y + Hd + 86, { size: 36, weight: 700, family: 'mono', color: AMBER, align: 'center' });
  ctx.restore();
}

function simLock(ctx, t, env) {
  const a = beatA(env, 'lock', 0.25, 0.01);
  if (a <= 0) return;
  const ph = env.phase('lock');
  const dev = easeOut(clamp(ph.local / Math.max(1.2, ph.dur * 0.5)));
  const X = 290;
  const Y = 720;
  const Wd = 500;
  const Hd = 360;
  ctx.save();
  ctx.globalAlpha *= a;
  rr(ctx, X, Y, Wd, Hd, 12);
  ctx.fillStyle = '#E9E0CC';
  ctx.fill();
  ctx.save();
  rr(ctx, X, Y, Wd, Hd, 12);
  ctx.clip();
  ctx.beginPath();
  ctx.arc(X + Wd / 2, Y + Hd * 0.42, dev * 620, 0, TAU);
  ctx.clip();
  drawStreet(ctx, X + 20, Y + 20, Wd - 40, 170, { washP: 1, fine: true, washA: 0.85 });
  const l1 = clamp(env.cue('lock', 'label') / 0.35);
  const l2 = clamp(env.cue('lock', 'pseudo') / 0.35);
  const l3 = clamp(env.cue('lock', 'depth') / 0.35);
  text(ctx, 'label a little.', X + Wd / 2, Y + 252, { size: 44, weight: 800, family: 'display', color: '#241E3A', align: 'center', alpha: l1 });
  text(ctx, 'pseudo-label the rest.', X + Wd / 2, Y + 306, { size: 40, weight: 800, family: 'display', color: '#241E3A', align: 'center', alpha: l2 });
  text(ctx, 'DEPTH ANYTHING', X + Wd / 2, Y + 348, { size: 36, weight: 700, family: 'mono', color: '#7A5AF8', align: 'center', alpha: l3, letterSpacing: 6 });
  ctx.restore();
  if (dev < 1) {
    const sx = X - 200 + dev * (Wd + 400);
    const sg = ctx.createLinearGradient(sx - 120, 0, sx + 120, 0);
    sg.addColorStop(0, 'rgba(255,210,140,0)');
    sg.addColorStop(0.5, 'rgba(255,210,140,0.35)');
    sg.addColorStop(1, 'rgba(255,210,140,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(X, Y, Wd, Hd);
  }
  rr(ctx, X, Y, Wd, Hd, 12);
  ctx.strokeStyle = 'rgba(240,230,210,0.5)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

// ── scene ──
export default defineVideo({
  id: 126,
  accent: 'indigo',
  backdrop: false,
  draw(ctx, t, env) {
    drawRoom(ctx);
    drawLamp(ctx, t, env);
    drawDust(ctx, t, env);
    drawWire(ctx, 310, 36);
    drawWire(ctx, 560, 22);
    drawStatue(ctx, t, env);
    const fa = clamp((env.t - 0.1) / 0.8);
    const fixed = [
      { cx: 170, labeled: true, i: 0 },
      { cx: 360, labeled: true, i: 1 },
      { cx: 720, labeled: true, i: 2 },
      { cx: 910, labeled: false, i: 3 },
    ];
    for (const f of fixed) {
      const topY = wireY(f.cx, 310, 36) + 12;
      let washP = 0;
      let tag = null;
      let tagP = 0;
      let blank = false;
      if (f.labeled) {
        const lp = env.reached('labeled') ? clamp((env.phase('labeled').local - 0.3 - f.i * 0.45) / 0.5) : 0;
        washP = lp;
        tag = 'LABELED';
        tagP = lp;
      } else {
        blank = true;
      }
      drawPrint(ctx, f.cx, topY, 180, 138, t, { alpha: fa, washP, tag, tagP, blank });
    }
    simFlow(ctx, t, env);
    drawThreads(ctx, t, env);
    simNormalize(ctx, t, env);
    simCutmix(ctx, t, env);
    simLearn(ctx, t, env);
    simResult(ctx, t, env);
    simLock(ctx, t, env);
    drawTeacher(ctx, tipAt(env), fa);
    drawStudent(ctx, fa);
    vignette(ctx, 0.5);
    grain(ctx, t, 0.05);
  },
});
