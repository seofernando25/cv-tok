// Q154 · "Two Mics, Two Gains" — xavier-vs-he. A dark studio init console: two channel
// strips (MIC A tanh, MIC B ReLU) with gain faders, particle signal flowing down a pipe
// through four layer gates, and variance meters. ReLU vents half the particles at every
// gate (variance halves per layer); He doubles the input gain and the meter holds.
// Xavier: Var(w) = 2/(n_in+n_out) for tanh/sigmoid. He: Var(w) = 2/n_in for ReLU.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, text, line, circle, rr,
  vignette, grain, withAlpha,
} from '../lib/kit.js';

const MONO = '"JetBrains Mono", Menlo, Consolas, monospace';
const SANS = 'Inter, Helvetica, Arial, sans-serif';
const BG = '#07090d';
const PANEL = '#0e1319';
const LINE = '#1c2530';
const AMBER = '#ffb23e';
const CYAN = '#4fd8ff';
const GREEN = '#35d07f';
const RED = '#ff4d5e';
const INK = '#e6ebf2';
const DIM = '#78828f';

const PT = 600, PB = 860;            // pipe top / bottom
const GY = [640, 700, 760, 820];     // layer gates L1..L4
const STRIPS = [
  { cx: 320, x: 150, col: AMBER, name: 'MIC A | TANH', meterX: 96 },
  { cx: 760, x: 590, col: CYAN, name: 'MIC B | RELU', meterX: 944 },
];
const rand = rng(11);
const JIT = Array.from({ length: 96 }, () => (rand() * 2 - 1) * 46);

// ── state ────────────────────────────────────────────────────────────────────
function stripAlpha(env, which) {
  const k = env.key;
  if (k === 'hook') return which === 'A' ? 0.22 : 1;
  if (k === 'goal') return 1;
  if (k === 'xavier') return which === 'A' ? 1 : 0.3;
  if (k === 'relu') return which === 'A' ? 0.3 : 1;
  if (k === 'he') return which === 'A' ? 0.5 : 1;
  if (k === 'math') return 1;
  if (k === 'bias') return 0.8;
  return 0.25;
}

function gainB(env) {
  const k = env.key;
  if (k === 'he') {
    const ph = env.phase('he');
    return lerp(1, 2, easeInOut(clamp(ph.local / (ph.dur * 0.35))));
  }
  if (k === 'math' || k === 'bias' || k === 'close') return 2;
  return 1;
}

const DYING = [1, 0.5, 0.25, 0.125];

function meterA(env) {
  const k = env.key;
  const local = Math.max(0, env.phase(k).local);
  if (k === 'hook') return [0, 0, 0, 0];
  if (k === 'goal') return [1, 0, 0, 0];
  if (k === 'xavier') return [0, 1, 2, 3].map((i) => easeOut(clamp((local - 0.3 - i * 0.3) / 0.35)));
  return [1, 1, 1, 1];
}

function meterB(env) {
  const k = env.key;
  const ph = env.phase(k);
  const local = Math.max(0, ph.local);
  const dur = Math.max(0.01, ph.dur);
  if (k === 'hook') return DYING.map((v, i) => lerp(1, v, easeOut(clamp((local - 0.2 - i * 0.3) / 0.4))));
  if (k === 'goal') return [1, 0, 0, 0];
  if (k === 'xavier') return DYING;
  if (k === 'relu') return DYING.map((v, i) => lerp(1, v, easeOut(clamp((local - 0.3 - i * 0.35) / 0.4))));
  if (k === 'he') return DYING.map((v, i) => lerp(v, 1, easeOut(clamp((local - dur * 0.35 - i * 0.25) / 0.4))));
  return [1, 1, 1, 1];
}

// ── background + header ──────────────────────────────────────────────────────
function drawBG(ctx, t) {
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(540, 100, 40, 540, 100, 900);
  g.addColorStop(0, 'rgba(255,190,110,0.07)');
  g.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 1000);
  ctx.strokeStyle = 'rgba(255,255,255,0.018)';
  ctx.lineWidth = 1;
  for (let y = 130; y < 1150; y += 9) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
}

function drawHeader(ctx, env) {
  const tags = {
    hook: 'CH B | RELU', goal: 'BOTH CHANNELS', xavier: 'CH A | TANH', relu: 'CH B | RELU',
    he: 'CH B | GAIN x2', math: 'VARIANCE MATH', bias: 'SYMMETRY', close: '',
  };
  text(ctx, 'STUDIO B | INIT CONSOLE', 64, 166, { size: 40, weight: 800, family: MONO, color: AMBER });
  text(ctx, 'GAIN STAGING FOR GRADIENTS', 64, 208, { size: 36, family: MONO, color: DIM });
  const tag = tags[env.key] || '';
  if (tag) text(ctx, tag, 1016, 208, { size: 36, weight: 700, family: MONO, color: CYAN, align: 'right' });
  line(ctx, 64, 226, 1016, 226, { color: LINE, width: 2 });
}

// ── particles ────────────────────────────────────────────────────────────────
function drawParticles(ctx, t, env, strip, which) {
  const { cx, col } = strip;
  const isB = which === 'B';
  const g = isB ? gainB(env) : 1;
  const N = isB ? Math.min(96, Math.round(48 * g)) : 48;
  const bright = isB ? 0.6 + 0.4 * (g / 2) : 1;
  const rad = 6 + (isB ? (g - 1) * 2 : 0);
  for (let i = 0; i < N; i++) {
    const ph = (t * 0.4 + i / 96) % 1;
    const y = PT + ph * (PB - PT);
    let x = cx + JIT[i];
    let a = bright;
    if (isB) {
      let fail = -1;
      for (let k = 0; k < 4; k++) {
        if (Math.floor(i / 2 ** k) % 2 === 1) { fail = k; break; }
      }
      if (fail >= 0 && y > GY[fail]) {
        const d = y - GY[fail];
        const dir = i % 4 < 2 ? -1 : 1;
        x += dir * d * 1.3;
        a *= clamp(1 - d / 70);
      }
    } else {
      let passed = 0;
      for (const gy of GY) if (y > gy) passed++;
      x = cx + JIT[i] * 0.88 ** passed;
    }
    if (a <= 0.03) continue;
    circle(ctx, x, y, rad, { fill: withAlpha(col, a) });
  }
}

// ── meter ────────────────────────────────────────────────────────────────────
function drawMeter(ctx, x, vals) {
  text(ctx, 'VAR', x + 20, 582, { size: 36, family: MONO, color: DIM, align: 'center' });
  for (let k = 0; k < 4; k++) {
    const y = 600 + k * 65;
    rr(ctx, x, y, 40, 55, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill();
    const v = clamp(vals[k]);
    if (v > 0.02) {
      const col = v >= 0.9 ? GREEN : v >= 0.4 ? AMBER : RED;
      const hh = Math.max(4, 55 * v);
      rr(ctx, x, y + 55 - hh, 40, hh, 6);
      ctx.fillStyle = withAlpha(col, 0.9); ctx.fill();
    }
  }
}

// ── channel strip ────────────────────────────────────────────────────────────
function drawStrip(ctx, t, env, strip, which) {
  const a = stripAlpha(env, which);
  if (a <= 0.02) return;
  const { cx, x, col, name } = strip;
  ctx.save();
  ctx.globalAlpha *= a;
  rr(ctx, x, 240, 340, 640, 18);
  ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.stroke();
  // mic jack + label
  circle(ctx, cx, 300, 24, { stroke: withAlpha(col, 0.8), width: 3 });
  circle(ctx, cx, 300, 9, { fill: withAlpha(col, 0.9) });
  text(ctx, name, cx, 358, { size: 36, weight: 700, family: MONO, color: col, align: 'center' });
  // fader
  const g = which === 'B' ? gainB(env) : 1;
  const ky = 560 - (0.35 + (g - 1) * 0.45) * 160;
  line(ctx, cx, 400, cx, 560, { color: 'rgba(255,255,255,0.15)', width: 6 });
  for (let i = 0; i <= 4; i++) line(ctx, cx - 14, 400 + i * 40, cx + 14, 400 + i * 40, { color: 'rgba(255,255,255,0.12)', width: 2 });
  rr(ctx, cx - 36, ky - 18, 72, 36, 8);
  ctx.fillStyle = '#1a2230'; ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke();
  line(ctx, cx - 20, ky, cx + 20, ky, { color: withAlpha(col, 0.9), width: 4 });
  text(ctx, 'GAIN', cx - 52, 486, { size: 36, family: MONO, color: DIM, align: 'right' });
  text(ctx, `x${g.toFixed(1)}`, cx + 52, 486, { size: 36, weight: 700, family: MONO, color: col });
  // pipe + gates
  line(ctx, cx - 70, PT, cx - 70, PB, { color: 'rgba(255,255,255,0.18)', width: 3 });
  line(ctx, cx + 70, PT, cx + 70, PB, { color: 'rgba(255,255,255,0.18)', width: 3 });
  GY.forEach((gy, i) => {
    rr(ctx, cx - 70, gy - 5, 140, 10, 3);
    ctx.fillStyle = withAlpha(col, 0.3); ctx.fill();
    text(ctx, `L${i + 1}`, cx - 80, gy + 12, { size: 36, family: MONO, color: DIM, align: 'right' });
  });
  drawParticles(ctx, t, env, strip, which);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha *= a;
  drawMeter(ctx, strip.meterX, which === 'A' ? meterA(env) : meterB(env));
  ctx.restore();
}

// ── LCD formula panel ────────────────────────────────────────────────────────
function drawLCD(ctx, env, local) {
  const k = env.key;
  rr(ctx, 64, 910, 952, 220, 18);
  ctx.fillStyle = 'rgba(10,14,20,0.92)'; ctx.fill();
  ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.stroke();
  const sets = {
    hook: [
      ['RELU EATS HALF THE SIGNAL', RED, 44, 800, 0.1],
      ['VAR: 1 -> 0.5 -> 0.25 -> 0.125', RED, 40, 700, 0.7],
      ['WATCH THE METER DIE', DIM, 36, 400, 1.4],
    ],
    goal: [
      ['THE JOB OF WEIGHT INIT:', DIM, 36, 400, 0.1],
      ['KEEP THE VARIANCE ALIVE', INK, 48, 800, 0.6],
      ['THROUGH EVERY LAYER', DIM, 36, 400, 1.3],
    ],
    xavier: [
      ['XAVIER / GLOROT | TANH, SIGMOID', AMBER, 40, 800, 0.1],
      ['Var(w) = 2 / (n_in + n_out)', INK, 48, 800, 0.8],
      ['limit: +/- sqrt(6/(n_in+n_out))', DIM, 36, 400, 1.6],
    ],
    relu: [
      ['RELU ZEROES HALF ITS INPUTS', RED, 40, 800, 0.1],
      ['VARIANCE HALVES EVERY LAYER', INK, 40, 800, 0.7],
      ['1 -> 0.5 -> 0.25 -> 0.125', RED, 44, 800, 1.4],
    ],
    he: [
      ['HE / KAIMING | RELU FAMILY', CYAN, 40, 800, 0.1],
      ['Var(w) = 2 / n_in', INK, 48, 800, 0.9],
      ['FACTOR 2 PAYS BACK THE HALVING', DIM, 36, 400, 1.8],
    ],
    math: [
      ['Var(z) ~ n_in x Var(w) x Var(a)', INK, 44, 800, 0.1],
      ['RELU HALVES IT | HE DOUBLES THE INPUT', DIM, 36, 400, 1.2],
    ],
    bias: [
      ['BIAS: INIT TO ZERO (OFTEN FINE)', INK, 40, 800, 0.1],
      ['SAME WEIGHTS -> SAME NEURON', RED, 36, 700, 0.9],
      ['DISTINCT WEIGHTS BREAK SYMMETRY', GREEN, 36, 700, 1.9],
    ],
  };
  const lines = sets[k] || [];
  const ys = lines.length === 3 ? [978, 1046, 1102] : [1000, 1078];
  lines.forEach(([str, col, size, weight, delay], i) => {
    const p = easeOut(clamp((local - delay) / 0.35));
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha *= p;
    text(ctx, str, 540, ys[i], { size, weight, family: MONO, color: col, align: 'center' });
    ctx.restore();
  });
}

// ── close overlay ────────────────────────────────────────────────────────────
function drawCloseOverlay(ctx, env, local) {
  const scrim = easeOut(clamp(local / 0.4));
  ctx.save();
  ctx.globalAlpha *= scrim * 0.82;
  rr(ctx, 64, 370, 952, 500, 24);
  ctx.fillStyle = 'rgba(5,7,11,0.88)'; ctx.fill();
  ctx.strokeStyle = withAlpha(AMBER, 0.35); ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  const lines = [
    ['xavier', 'SYMMETRIC -> XAVIER', AMBER, 72, 430, 0.2],
    ['he', 'RELU -> HE', CYAN, 72, 540, 1.1],
    ['match', 'MATCH THE GAIN', INK, 84, 690, 2.0],
    ['gate', 'TO THE GATE', INK, 84, 790, 2.7],
  ];
  for (const [word, str, col, size, y, fallback] of lines) {
    const c = env.cue('close', word);
    const p = c >= 0 ? easeOutBack(clamp(c / 0.4)) : easeOut(clamp((local - fallback) / 0.4));
    if (p <= 0) continue;
    ctx.save();
    ctx.globalAlpha *= clamp(p * 1.3);
    ctx.translate(540, y);
    ctx.scale(Math.max(0.01, p), Math.max(0.01, p));
    text(ctx, str, 0, 0, { size, weight: 800, family: SANS, color: col, align: 'center', baseline: 'middle' });
    ctx.restore();
  }
}

// ── main ─────────────────────────────────────────────────────────────────────
export default defineVideo({
  id: 154,
  backdrop: false,
  draw(ctx, t, env) {
    const k = env.key;
    const ph = env.phase(k);
    const local = Math.max(0, ph.local);
    drawBG(ctx, t);
    drawHeader(ctx, env);
    ctx.save();
    ctx.globalAlpha *= easeOut(clamp(local / 0.3));
    drawStrip(ctx, t, env, STRIPS[0], 'A');
    drawStrip(ctx, t, env, STRIPS[1], 'B');
    if (k === 'close') drawCloseOverlay(ctx, env, local);
    else drawLCD(ctx, env, local);
    ctx.restore();
    vignette(ctx, 0.5);
    grain(ctx, t, 0.03);
  },
});
