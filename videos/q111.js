// Q111 · "Dimming the easy anchors" — format: spotlight-floor.
// A noir theater. The stage floor is crowded with silhouette actors = anchors, each with a fixed
// confidence p. A loss meter sums the REAL maths: weight * -log(p) per actor, where the weight is
// 1 under cross-entropy and (1 - p)^gamma under focal loss. The dimmer beat pulls the weights down,
// easy background actors fade to near dark, hard examples and the gold principals stay lit.
// A gold focusing-factor curve (1 - p)^gamma is plotted live in a HUD inset, markers at the
// worked values 0.01 / 0.25 / 0.81. All reveals key off env cues.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  rr, text, vignette, grain, withAlpha, mix,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const GOLD = '#E8B54A', GOLD_L = '#FFD97A', RED = '#C4452F', RED_D = '#7E2A33';
const CREAM = '#F5EBD8', INK = '#0B0608';
const MONO = 'mono';

// ── the cast of anchors (deterministic) ──
const R = rng(111);
const ACTORS = [];
for (let row = 0; row < 8; row++) {
  for (let col = 0; col < 12; col++) {
    const d = row / 7; // 0 back .. 1 front
    const halfW = lerp(270, 450, d);
    const x = 540 + (col / 11 - 0.5) * 2 * halfW + (R() - 0.5) * 36;
    const y = lerp(452, 952, d) + (R() - 0.5) * 18;
    const r = R();
    let p, gold = false;
    if (r < 0.8) p = 0.93 + R() * 0.06; // easy background
    else if (r < 0.93) p = 0.15 + R() * 0.4; // hard
    else { p = 0.2 + R() * 0.25; gold = true; } // principals (hard positives)
    ACTORS.push({ x, y, d, s: lerp(0.5, 1.1, d), p, gold, ph: R() * TAU, lum: 0.75 + R() * 0.25 });
  }
}
// three worked-example actors on the front row
const WORKED = [
  { idx: 7 * 12 + 3, p: 0.9, factor: '0.01' },
  { idx: 7 * 12 + 5, p: 0.5, factor: '0.25' },
  { idx: 7 * 12 + 7, p: 0.1, factor: '0.81' },
];
WORKED.forEach((w) => { ACTORS[w.idx].p = w.p; ACTORS[w.idx].worked = w; });
const CE_TOTAL = ACTORS.reduce((s, a) => s + -Math.log(a.p), 0);

// ── helpers ──
function tagText(ctx, str, x, y, col, size = 36, align = 'left', alpha = 1, weight = 700) {
  text(ctx, str, x, y, { size, weight, family: MONO, color: col, align, alpha, letterSpacing: 1 });
}
function pillBox(ctx, x, y, w, h, fill, stroke, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.restore();
}
// manual neon polyline (no shadowBlur: the validator renderer saturates translucent shadows)
function neonLine(ctx, pts, col, w, alpha) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = col;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [ww, aa] of [[w * 3.2, 0.1], [w * 1.8, 0.22], [w, 0.95]]) {
    ctx.globalAlpha = alpha * aa;
    ctx.lineWidth = ww;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  ctx.restore();
}

// ── state ──
function state(env) {
  const dimmerP = env.reached('dimmer') ? easeInOut(clamp(env.phase('dimmer').local / 1.4)) : 0;
  let g0 = env.reached('gamma0') ? clamp(env.phase('gamma0').local / 1.0) : 0;
  if (env.reached('arch')) g0 *= 1 - clamp(env.phase('arch').local / 0.6);
  const gamma = lerp(2, 0, g0);
  const effDimmer = dimmerP * (1 - g0 * 0.999);
  return { dimmerP, g0, gamma, effDimmer };
}
function weightOf(a, st) {
  const focal = Math.pow(1 - a.p, st.gamma);
  return lerp(1, focal, st.effDimmer);
}
function lossValue(st) {
  let total = 0;
  for (const a of ACTORS) total += weightOf(a, st) * -Math.log(a.p);
  return (100 * total) / CE_TOTAL;
}

// ── background: curtains, floor, front face ──
function drawTheater(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0D0709');
  g.addColorStop(0.5, '#0A0507');
  g.addColorStop(1, '#050203');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // back curtains
  for (let i = 0; i < 14; i++) {
    const x = i * 80 - 20;
    const sway = Math.sin(t * 0.6 + i * 0.9) * 4;
    ctx.fillStyle = i % 2 ? 'rgba(126,42,51,0.16)' : 'rgba(126,42,51,0.09)';
    ctx.beginPath();
    ctx.moveTo(x + sway, 300);
    ctx.lineTo(x + 80 + sway, 300);
    ctx.lineTo(x + 90, 430);
    ctx.lineTo(x - 10, 430);
    ctx.closePath();
    ctx.fill();
  }
  // stage floor (perspective trapezoid)
  ctx.beginPath();
  ctx.moveTo(180, 420);
  ctx.lineTo(900, 420);
  ctx.lineTo(1040, 1000);
  ctx.lineTo(40, 1000);
  ctx.closePath();
  const fg = ctx.createLinearGradient(0, 420, 0, 1000);
  fg.addColorStop(0, '#241216');
  fg.addColorStop(1, '#120A0D');
  ctx.fillStyle = fg;
  ctx.fill();
  // floorboards converging to the back
  ctx.strokeStyle = 'rgba(255,200,150,0.05)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 12; i++) {
    const bx = 180 + (i * 720) / 12;
    const fx = 40 + (i * 1000) / 12;
    ctx.beginPath();
    ctx.moveTo(bx, 420);
    ctx.lineTo(fx, 1000);
    ctx.stroke();
  }
  for (let k = 1; k < 6; k++) {
    const d = k / 6;
    const y = lerp(420, 1000, d);
    const x0 = lerp(180, 40, d), x1 = lerp(900, 1040, d);
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
  }
  // front face of the stage
  ctx.fillStyle = '#150A0D';
  ctx.fillRect(0, 1000, W, 150);
  ctx.fillStyle = withAlpha(GOLD, 0.18);
  ctx.fillRect(0, 1000, W, 3);
  // dark below (caption band stays calm)
  const bg2 = ctx.createLinearGradient(0, 1150, 0, H);
  bg2.addColorStop(0, '#080405');
  bg2.addColorStop(1, '#030202');
  ctx.fillStyle = bg2;
  ctx.fillRect(0, 1150, W, H - 1150);
}

// ── spotlight cone ──
function drawCone(ctx, t, env) {
  const hardP = env.reached('hard') && !env.reached('gamma0') ? easeInOut(clamp(env.phase('hard').local / 0.8)) : 0;
  const sweep = Math.sin(t * 0.35) * 190;
  const ax = 540 + sweep * (1 - hardP);
  const halfW = lerp(250, 130, hardP);
  const floorY = 960;
  ctx.save();
  const cg = ctx.createLinearGradient(0, 60, 0, floorY);
  cg.addColorStop(0, withAlpha(GOLD_L, 0.13));
  cg.addColorStop(1, withAlpha(GOLD_L, 0.03));
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(ax - 26, 60);
  ctx.lineTo(ax + 26, 60);
  ctx.lineTo(ax + halfW, floorY);
  ctx.lineTo(ax - halfW, floorY);
  ctx.closePath();
  ctx.fill();
  // pool on the floor
  const pg = ctx.createRadialGradient(ax, floorY, 10, ax, floorY, halfW);
  pg.addColorStop(0, withAlpha(GOLD_L, 0.1));
  pg.addColorStop(1, withAlpha(GOLD_L, 0));
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.ellipse(ax, floorY, halfW, 46, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ── actors ──
function drawActors(ctx, t, env, st) {
  const anchorP = env.reached('anchors') ? clamp(env.phase('anchors').local / 0.8) : 0;
  const anchorFade = env.reached('dimmer') ? 1 - clamp(env.phase('dimmer').local / 0.6) : 1;
  const numbersP = env.reached('numbers') && !env.reached('demo') ? clamp(env.phase('numbers').local / 0.5) : 0;
  // shadows first
  for (const a of ACTORS) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(a.x, a.y + 2, 16 * a.s, 5 * a.s, 0, 0, TAU);
    ctx.fill();
  }
  for (const a of ACTORS) {
    const w = weightOf(a, st);
    const flick = 0.92 + 0.08 * Math.sin(t * 2.5 + a.ph);
    const lum = clamp(w * a.lum * flick);
    const h = 60 * a.s;
    const bodyCol = a.gold ? mix('#1A0E12', GOLD_L, lum) : mix('#140A0E', '#E8A95C', lum * 0.9);
    // body
    ctx.fillStyle = bodyCol;
    rr(ctx, a.x - h * 0.24, a.y - h * 0.72, h * 0.48, h * 0.72, h * 0.14);
    ctx.fill();
    // head
    ctx.beginPath();
    ctx.arc(a.x, a.y - h * 0.86, h * 0.15, 0, TAU);
    ctx.fill();
    // rim light
    if (lum > 0.15) {
      ctx.strokeStyle = withAlpha(a.gold ? GOLD_L : '#E8B54A', 0.5 * lum);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(a.x, a.y - h * 0.86, h * 0.15, Math.PI * 0.9, Math.PI * 1.9);
      ctx.stroke();
    }
    // gold principals get a spike mark at their feet
    if (a.gold) {
      ctx.strokeStyle = withAlpha(GOLD, 0.35 + 0.4 * lum);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(a.x - 12 * a.s, a.y + 8 * a.s);
      ctx.lineTo(a.x + 12 * a.s, a.y + 8 * a.s);
      ctx.moveTo(a.x, a.y + 2 * a.s);
      ctx.lineTo(a.x, a.y + 14 * a.s);
      ctx.stroke();
    }
  }
  // anchor boxes around a sample of actors
  if (anchorP > 0 && anchorFade > 0) {
    ctx.save();
    ctx.globalAlpha *= anchorFade;
    ctx.strokeStyle = withAlpha(RED, 0.75);
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ACTORS.forEach((a, i) => {
      if (i % 9 !== 0) return;
      const k = clamp(anchorP * 1.5 - (i % 5) * 0.12);
      if (k <= 0) return;
      const w = 64 * a.s * k, h = 76 * a.s * k;
      ctx.strokeRect(a.x - w / 2, a.y - h + 6 * a.s, w, h);
    });
    ctx.setLineDash([]);
    ctx.restore();
    const a0 = ACTORS[7 * 12 + 1];
    pillBox(ctx, a0.x - 70, a0.y - 120 * a0.s, 140, 44, 'rgba(10,5,7,0.85)', withAlpha(RED, 0.8), anchorP * anchorFade);
    tagText(ctx, 'ANCHOR', a0.x, a0.y - 90 * a0.s, RED, 36, 'center', anchorP * anchorFade);
  }
  // worked-example rings + labels during the numbers beat
  if (numbersP > 0) {
    const PILL_X = [200, 540, 880];
    WORKED.forEach((wk, i) => {
      const a = ACTORS[wk.idx];
      const k = clamp(numbersP * 1.6 - i * 0.2);
      if (k <= 0) return;
      ctx.save();
      ctx.globalAlpha *= k;
      ctx.strokeStyle = withAlpha(GOLD_L, 0.95);
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(a.x, a.y - 26 * a.s, 40 * a.s, 52 * a.s, 0, 0, TAU);
      ctx.stroke();
      const lx = PILL_X[i];
      // leader line from pill to actor
      ctx.strokeStyle = withAlpha(GOLD_L, 0.5);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(lx, 866);
      ctx.lineTo(a.x, a.y - 70 * a.s);
      ctx.stroke();
      pillBox(ctx, lx - 105, 782, 210, 84, 'rgba(10,5,7,0.92)', withAlpha(GOLD, 0.8), k);
      tagText(ctx, `p ${wk.p.toFixed(2)}`, lx, 820, CREAM, 36, 'center', k);
      tagText(ctx, `factor ${wk.factor}`, lx, 860, GOLD_L, 36, 'center', k);
      ctx.restore();
    });
  }
}

// ── cross-entropy chips flying into the meter ──
function drawCeChips(ctx, t, env) {
  if (!env.reached('ce') || env.reached('dimmer')) return;
  const p = env.phase('ce');
  const a = clamp(p.local / 0.4) * (1 - clamp((p.local - p.dur + 0.3) / 0.3));
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha *= a;
  for (let i = 0; i < 9; i++) {
    const src = ACTORS[(i * 13 + 5) % ACTORS.length];
    const k = ((t * 0.55 + i * 0.17) % 1);
    const e = easeInOut(k);
    const x = lerp(src.x, 540, e);
    const y = lerp(src.y - 40, 300, e) - Math.sin(e * Math.PI) * 60;
    pillBox(ctx, x - 34, y - 20, 68, 40, withAlpha(RED_D, 0.9), withAlpha(RED, 0.9));
    tagText(ctx, '+1', x, y + 9, '#FF9A8A', 36, 'center');
  }
  ctx.restore();
}

// ── loss meter HUD ──
function drawMeter(ctx, t, env, st) {
  const val = lossValue(st);
  const x0 = 140, y0 = 130, w = 800, h = 180;
  ctx.save();
  rr(ctx, x0, y0, w, h, 20);
  ctx.fillStyle = 'rgba(10,5,7,0.88)';
  ctx.fill();
  ctx.strokeStyle = withAlpha(st.effDimmer > 0.5 ? GOLD : RED, 0.6);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  tagText(ctx, 'TOTAL LOSS', x0 + 30, y0 + 48, withAlpha(CREAM, 0.85), 36);
  // mode tag
  const focal = st.effDimmer > 0.5;
  pillBox(ctx, x0 + w - 300, y0 + 16, 280, 48, withAlpha(focal ? GOLD : RED, 0.14), withAlpha(focal ? GOLD : RED, 0.85));
  tagText(ctx, focal ? 'FOCAL LOSS' : 'CROSS-ENTROPY', x0 + w - 160, y0 + 50, focal ? GOLD_L : '#FF9A8A', 36, 'center');
  // bar
  const bx = x0 + 30, by = y0 + 80, bw = w - 60, bh = 34;
  rr(ctx, bx, by, bw, bh, 10);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fill();
  const frac = clamp(val / 110);
  const fillCol = mix(RED, GOLD, clamp(1 - val / 100));
  rr(ctx, bx, by, Math.max(10, bw * frac), bh, 10);
  ctx.fillStyle = withAlpha(fillCol, 0.85);
  ctx.fill();
  // ticks
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  for (const q of [0.25, 0.5, 0.75]) {
    ctx.beginPath();
    ctx.moveTo(bx + bw * q, by);
    ctx.lineTo(bx + bw * q, by + bh);
    ctx.stroke();
  }
  // dimmer knob riding the bar
  if (st.dimmerP > 0) {
    const kx = bx + bw * frac;
    ctx.fillStyle = GOLD_L;
    rr(ctx, kx - 9, by - 8, 18, bh + 16, 6);
    ctx.fill();
  }
  // number, bottom right under the bar
  const pulse = env.reached('hook') && !env.reached('anchors') ? 1 + 0.06 * Math.sin(t * 9) : 1;
  ctx.save();
  ctx.translate(x0 + w - 30, y0 + 164);
  ctx.scale(pulse, pulse);
  text(ctx, String(Math.round(val)), 0, 0, { size: 56, weight: 700, family: MONO, color: val > 60 ? '#FF9A8A' : GOLD_L, align: 'right' });
  ctx.restore();
  ctx.restore();
}

// ── focusing-factor curve inset ──
function drawCurve(ctx, t, env, st) {
  const show = env.reached('formula') && !env.reached('arch');
  if (!show) return;
  const a = env.reached('formula') ? clamp(env.phase('formula').local / 0.5) : 0;
  const px = 64, py = 580, pw = 406, ph = 340;
  ctx.save();
  ctx.globalAlpha *= a;
  rr(ctx, px, py, pw, ph, 18);
  ctx.fillStyle = 'rgba(10,5,7,0.88)';
  ctx.fill();
  ctx.strokeStyle = withAlpha(GOLD, 0.5);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  tagText(ctx, 'FOCUSING FACTOR', px + 20, py + 40, GOLD, 36);
  tagText(ctx, `gamma ${st.gamma.toFixed(1)}`, px + pw - 20, py + ph - 14, withAlpha(CREAM, 0.85), 36, 'right');
  // plot area
  const x0 = px + 36, x1 = px + pw - 30, y0 = py + 76, y1 = py + ph - 52;
  const X = (p) => lerp(x0, x1, p);
  const Y = (f) => lerp(y1, y0, f);
  // axes
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x0, y1);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  tagText(ctx, 'p', x1 - 6, y1 + 36, withAlpha(CREAM, 0.8), 36, 'right');
  tagText(ctx, '1', x0 - 14, y0 + 12, withAlpha(CREAM, 0.6), 36, 'right');
  // curve f(p) = (1 - p)^gamma, revealed left to right
  const reveal = env.reached('formula') ? clamp(env.phase('formula').local / 1.0) : 0;
  const pts = [];
  const N = 40;
  for (let i = 0; i <= N * reveal; i++) {
    const p = i / N;
    pts.push([X(p), Y(Math.pow(1 - p, st.gamma))]);
  }
  if (pts.length > 1) neonLine(ctx, pts, GOLD_L, 4, 1);
  // worked markers during the numbers beat
  const numbersP = env.reached('numbers') && !env.reached('demo') ? clamp(env.phase('numbers').local / 0.5) : 0;
  if (numbersP > 0) {
    WORKED.forEach((wk, i) => {
      const k = clamp(numbersP * 1.6 - i * 0.2);
      if (k <= 0) return;
      const f = Math.pow(1 - wk.p, 2);
      ctx.save();
      ctx.globalAlpha *= k;
      ctx.fillStyle = GOLD_L;
      ctx.beginPath();
      ctx.arc(X(wk.p), Y(f), 8, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = withAlpha(GOLD_L, 0.4);
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(X(wk.p), Y(f));
      ctx.lineTo(X(wk.p), y1);
      ctx.stroke();
      ctx.setLineDash([]);
      const ly = f > 0.5 ? Y(f) + 40 : Y(f) - 16;
      tagText(ctx, wk.factor, X(wk.p), ly, GOLD_L, 36, 'center', k);
      ctx.restore();
    });
  }
  // sliding marker during factor beat
  if (env.reached('factor') && !env.reached('numbers')) {
    const fp = env.phase('factor');
    const p = clamp(fp.local / Math.max(0.1, fp.dur * 0.8));
    const f = Math.pow(1 - p, st.gamma);
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.arc(X(p), Y(f), 9, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// ── formula overlay ──
function drawFormula(ctx, env) {
  if (!env.reached('formula') || env.reached('factor')) return;
  const p = env.phase('formula');
  const a = clamp(p.local / 0.35) * (1 - clamp((p.local - p.dur + 0.35) / 0.35));
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha *= a * 0.6;
  ctx.fillStyle = '#080405';
  ctx.fillRect(0, 300, W, 850);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha *= a;
  // FL = alpha x (1 - p)^gamma x -log(p), built from text + drawn times signs
  const y = 420;
  const times = (cx) => {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 11, y - 26);
    ctx.lineTo(cx + 11, y - 4);
    ctx.moveTo(cx + 11, y - 26);
    ctx.lineTo(cx - 11, y - 4);
    ctx.stroke();
  };
  tagText(ctx, 'FL =', 70, y, CREAM, 42);
  times(200);
  tagText(ctx, 'alpha', 230, y, GOLD_L, 42);
  times(385);
  tagText(ctx, '(1 - p)', 415, y, CREAM, 42);
  tagText(ctx, 'gamma', 600, y - 34, GOLD_L, 36);
  times(737);
  tagText(ctx, '-log(p)', 767, y, CREAM, 42);
  // pt beat lines
  const ptA = env.reached('pt') ? clamp(env.phase('pt').local / 0.4) : 0;
  if (ptA > 0) {
    tagText(ctx, 'p = probability of the correct class', 540, 500, withAlpha(CREAM, 0.9 * ptA), 36, 'center', ptA);
    const gA = clamp(env.cue('pt', 'gamma') / 0.4);
    if (gA > 0) tagText(ctx, 'gamma = the focusing knob', 540, 556, withAlpha(GOLD_L, 0.95 * gA), 36, 'center', gA);
  }
  ctx.restore();
}

// ── RetinaNet architecture overlay ──
function drawArch(ctx, env) {
  if (!env.reached('arch') || env.reached('alpha')) return;
  const p = env.phase('arch');
  const a = clamp(p.local / 0.35) * (1 - clamp((p.local - p.dur + 0.35) / 0.35));
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha *= a * 0.62;
  ctx.fillStyle = '#080405';
  ctx.fillRect(0, 300, W, 850);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha *= a;
  text(ctx, 'RETINANET', 540, 380, { size: 64, weight: 800, family: 'display', color: CREAM, align: 'center' });
  // FPN pyramid P3 (bottom, widest) .. P7 (top)
  const levels = [
    { label: 'P7', w: 200, y: 420 },
    { label: 'P6', w: 280, y: 500 },
    { label: 'P5', w: 360, y: 580 },
    { label: 'P4', w: 440, y: 660 },
    { label: 'P3', w: 520, y: 740 },
  ];
  levels.forEach((lv, i) => {
    const k = easeOutBack(clamp(p.local / 0.5 - i * 0.12));
    if (k <= 0) return;
    ctx.save();
    ctx.globalAlpha *= clamp(k);
    const x = 540 - lv.w / 2;
    rr(ctx, x, lv.y, lv.w, 56, 10);
    ctx.fillStyle = withAlpha(RED_D, 0.5);
    ctx.fill();
    ctx.strokeStyle = withAlpha(GOLD, 0.8);
    ctx.lineWidth = 2.5;
    ctx.stroke();
    tagText(ctx, lv.label, 540, lv.y + 40, GOLD_L, 36, 'center');
    // shared-weight bus to the CLS/BOX chips
    ctx.strokeStyle = withAlpha(GOLD, 0.45);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + lv.w, lv.y + 28);
    ctx.lineTo(830, lv.y + 28);
    ctx.stroke();
    ctx.restore();
  });
  // backbone feeding P3
  const bk = easeOut(clamp(env.cue('arch', 'resnet') / 0.4));
  if (bk > 0) {
    pillBox(ctx, 120, 830, 320, 56, withAlpha(RED_D, 0.6), withAlpha(GOLD, 0.8), bk);
    tagText(ctx, 'RESNET BACKBONE', 280, 868, GOLD_L, 36, 'center', bk);
    ctx.strokeStyle = withAlpha(GOLD, 0.6 * bk);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(440, 858);
    ctx.lineTo(540, 858);
    ctx.lineTo(540, 800);
    ctx.stroke();
  }
  // CLS / BOX chips on the shared bus
  const ck = easeOutBack(clamp(env.cue('arch', 'subnets') / 0.4));
  if (ck > 0) {
    ctx.save();
    ctx.globalAlpha *= clamp(ck);
    ctx.strokeStyle = withAlpha(GOLD, 0.7);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(830, 448);
    ctx.lineTo(830, 768);
    ctx.stroke();
    pillBox(ctx, 850, 560, 110, 48, withAlpha(GOLD, 0.15), withAlpha(GOLD, 0.9));
    tagText(ctx, 'CLS', 905, 594, GOLD_L, 36, 'center');
    pillBox(ctx, 850, 630, 110, 48, withAlpha(RED, 0.15), withAlpha(RED, 0.9));
    tagText(ctx, 'BOX', 905, 664, '#FF9A8A', 36, 'center');
    pillBox(ctx, 850, 700, 190, 44, 'rgba(10,5,7,0.9)', withAlpha(GOLD, 0.6));
    tagText(ctx, 'SHARED', 945, 732, withAlpha(CREAM, 0.9), 36, 'center');
    ctx.restore();
  }
  ctx.restore();
}

// ── alpha placards ──
function drawAlpha(ctx, env) {
  if (!env.reached('alpha') || env.reached('lock')) return;
  const p = env.phase('alpha');
  const a = clamp(p.local / 0.35) * (1 - clamp((p.local - p.dur + 0.35) / 0.35));
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha *= a * 0.6;
  ctx.fillStyle = '#080405';
  ctx.fillRect(0, 300, W, 850);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha *= a;
  const c1 = easeOutBack(clamp(env.cue('alpha', 'course') / 0.4));
  const c2 = easeOutBack(clamp(env.cue('alpha', 'paper') / 0.4));
  if (c1 > 0) {
    ctx.save();
    ctx.translate(540, 520);
    ctx.scale(lerp(0.7, 1, clamp(c1)), lerp(0.7, 1, clamp(c1)));
    pillBox(ctx, -330, -34, 660, 68, withAlpha(GOLD, 0.13), withAlpha(GOLD, 0.9), clamp(c1 * 1.4));
    tagText(ctx, 'COURSE: alpha 0.5, gamma 2', 0, 12, GOLD_L, 40, 'center', clamp(c1 * 1.4));
    ctx.restore();
  }
  if (c2 > 0) {
    ctx.save();
    ctx.translate(540, 640);
    ctx.scale(lerp(0.7, 1, clamp(c2)), lerp(0.7, 1, clamp(c2)));
    pillBox(ctx, -330, -34, 660, 68, withAlpha(RED, 0.13), withAlpha(RED, 0.9), clamp(c2 * 1.4));
    tagText(ctx, 'PAPER: alpha 0.25, gamma 2', 0, 12, '#FF9A8A', 40, 'center', clamp(c2 * 1.4));
    ctx.restore();
  }
  ctx.restore();
}

// ── hook stamp + lock ──
function drawHookStamp(ctx, env) {
  if (!env.reached('hook')) return;
  const k = easeOutBack(clamp(env.cue('hook', 'drowning') / 0.4));
  if (k <= 0) return;
  const fade = env.reached('anchors') ? 1 - clamp(env.phase('anchors').local / 0.4) : 1;
  if (fade <= 0) return;
  ctx.save();
  ctx.globalAlpha *= clamp(k) * fade;
  ctx.translate(540, 640);
  ctx.rotate(-0.05);
  const s = lerp(1.8, 1, clamp(k));
  ctx.scale(s, s);
  text(ctx, 'DROWNING', 0, 0, { size: 110, weight: 800, family: 'display', color: RED, align: 'center' });
  ctx.strokeStyle = withAlpha(RED, 0.85);
  ctx.lineWidth = 6;
  ctx.strokeRect(-330, -92, 660, 124);
  ctx.restore();
}
function drawLock(ctx, env) {
  if (!env.reached('lock')) return;
  const p = env.phase('lock');
  const a = clamp(p.local / 0.4);
  ctx.save();
  ctx.globalAlpha *= a * 0.66;
  ctx.fillStyle = '#080405';
  ctx.fillRect(0, 300, W, 850);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha *= a;
  const l1 = easeOut(clamp(env.cue('lock', 'reweight') / 0.45));
  const l2 = easeOut(clamp(env.cue('lock', 'remove') / 0.45));
  const l3 = easeOut(clamp(env.cue('lock', 'whispers') / 0.5));
  text(ctx, 'REWEIGHT.', 540, 560, { size: 92, weight: 800, family: 'display', color: GOLD_L, align: 'center', alpha: l1 });
  text(ctx, "DON'T REMOVE.", 540, 680, { size: 92, weight: 800, family: 'display', color: CREAM, align: 'center', alpha: l2 });
  if (l2 > 0) {
    ctx.save();
    ctx.globalAlpha *= l2;
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(200, 712);
    ctx.lineTo(lerp(200, 880, easeOut(l2)), 712);
    ctx.stroke();
    ctx.restore();
  }
  tagText(ctx, 'IT WHISPERS TO THE EASY ONES', 540, 790, withAlpha(GOLD, 0.95 * l3), 36, 'center', l3);
  ctx.restore();
}

// ── hard-examples tag ──
function drawHardTag(ctx, env) {
  if (!env.reached('hard') || env.reached('gamma0')) return;
  const k = easeOutBack(clamp(env.cue('hard', 'light') / 0.4));
  if (k <= 0) return;
  pillBox(ctx, 290, 1010, 500, 56, 'rgba(10,5,7,0.88)', withAlpha(GOLD, 0.85), clamp(k));
  tagText(ctx, 'HARD EXAMPLES STAY LIT', 540, 1048, GOLD_L, 36, 'center', clamp(k));
}

export default defineVideo({
  id: 111,
  accent: 'rose',
  backdrop: false,
  draw(ctx, t, env) {
    const st = state(env);
    drawTheater(ctx, t);
    drawCone(ctx, t, env);
    drawActors(ctx, t, env, st);
    drawCeChips(ctx, t, env);
    drawCurve(ctx, t, env, st);
    drawMeter(ctx, t, env, st);
    drawHookStamp(ctx, env);
    drawFormula(ctx, env);
    drawArch(ctx, env);
    drawAlpha(ctx, env);
    drawHardTag(ctx, env);
    drawLock(ctx, env);
    grain(ctx, t, 0.05);
    vignette(ctx, 0.55);
  },
});
