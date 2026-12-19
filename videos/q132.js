// Q132 · "Poke one pixel" — format: smooth-jello.
// A glass bowl of pastel jello on a lofi lab bench. The jello surface is a real height
// field: pokes launch damped ripples whose reach is set by the wall alpha dial — the
// global smoothness term made edible. Motion vectors embedded in the surface blur across
// the motion boundary as alpha grows. The wave field is analytic in t; all timing keys
// off env cues, never absolute seconds.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  text, rr, bigType, typed, vignette,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const WALL_TOP = '#F4EFE6';
const WALL_BOT = '#E2DACB';
const BENCH_TOP = '#D8CFBD';
const BENCH_FRONT = '#B0A68F';
const INK = '#3B2F2A';
const ROSE = '#C2436B';
const ROSE_DEEP = '#8E2F4F';
const SLATE = '#2F3B35';
const CHALK = '#F5F2E8';
const BRASS = '#B98A3E';
const NIGHT = '#0B0A08';

const CX = 500, RIM_Y = 640, RX = 380, RY = 112;
const BASE_Y = 930, BASE_RX = 280, BASE_RY = 52;
const BENCH_Y = 960;

const smoothstep = (x) => { const k = clamp(x); return k * k * (3 - 2 * k); };

const POKES = [
  { beat: 'hook', word: 'poke', u: -0.35, v: 0.15, amp: 38 },
  { beat: 'alpha-up', word: 'low', u: -0.30, v: 0.10, amp: 26 },
  { beat: 'boundary', word: 'blurs', u: 0.05, v: 0.35, amp: 26 },
];

// ── alpha (the smoothness weight) as a function of the beat timeline ──
function alphaAt(env) {
  let a = 0.6;
  if (env.reached('alpha-up')) {
    const ph = env.phase('alpha-up');
    if (ph.p < 0.25) a = lerp(0.6, 0.15, easeInOut(ph.p / 0.25));
    else a = lerp(0.15, 0.95, easeInOut((ph.p - 0.25) / 0.75));
  }
  if (env.reached('boundary')) a = 0.95;
  if (env.reached('lock')) a = lerp(0.95, 0.5, easeInOut(clamp(env.phase('lock').p * 1.4)));
  return a;
}

// ── analytic damped-ripple height field; lambda (reach) grows with alpha ──
function waveH(u, v, t, env, alpha) {
  const lambda = lerp(70, 950, alpha);
  let h = 5 * Math.sin(u * 3.1 + t * 1.1) * Math.cos(v * 2.7 - t * 0.8);
  const add = (pu, pv, amp, age) => {
    if (age < 0) return;
    const dx = (u - pu) * RX;
    const dy = (v - pv) * RY * 2.4;
    const d = Math.hypot(dx, dy);
    const onset = clamp(age / 0.12);
    h += amp * onset * Math.exp(-d / lambda) * Math.sin(d * 0.05 - age * 8.5) * Math.exp(-age / 2.2);
  };
  for (const p of POKES) add(p.u, p.v, p.amp, env.cue(p.beat, p.word));
  const stir = env.cue('alpha-up', 'turn');
  if (stir > 0 && !env.reached('boundary')) add(0.1, -0.1, 24, stir % 1.0);
  return h;
}

function surf(u, v, h) {
  const dome = 44 * Math.sqrt(Math.max(0, 1 - u * u - v * v));
  return [CX + u * RX, RIM_Y + v * RY - dome - h];
}

// ── flow field: two regions, boundary half-width grows with alpha ──
function hash2(u, v) {
  const r = rng((Math.round((u + 2) * 997) * 31 + Math.round((v + 2) * 991)) >>> 0);
  return [r() * 2 - 1, r() * 2 - 1];
}
function flowAt(u, v, alpha, relax) {
  const w = lerp(0.04, 0.55, alpha);
  const s = smoothstep((u - (0.15 - w)) / (2 * w));
  let fx = lerp(0.95, -0.75, s);
  let fy = lerp(0.30, -0.30, s);
  if (relax < 1) {
    const n = hash2(u, v);
    fx = lerp(n[0] * 1.2, fx, relax);
    fy = lerp(n[1] * 1.2, fy, relax);
  }
  return [fx, fy];
}

// ── set pieces ──
function drawWall(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, BENCH_Y);
  g.addColorStop(0, WALL_TOP);
  g.addColorStop(1, WALL_BOT);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, BENCH_Y + 40);
  const rg = ctx.createRadialGradient(540, 180, 60, 540, 180, 900);
  rg.addColorStop(0, 'rgba(255,255,255,0.5)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, BENCH_Y);
  // faint wainscot line
  ctx.strokeStyle = 'rgba(120,105,85,0.18)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 880);
  ctx.lineTo(W, 880);
  ctx.stroke();
}

function drawBench(ctx) {
  // shadow under the bowl
  ctx.save();
  ctx.fillStyle = 'rgba(70,58,44,0.20)';
  ctx.beginPath();
  ctx.ellipse(CX, BASE_Y + 26, BASE_RX + 40, BASE_RY + 14, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  // bench top
  const tg = ctx.createLinearGradient(0, BENCH_Y - 16, 0, BENCH_Y + 30);
  tg.addColorStop(0, BENCH_TOP);
  tg.addColorStop(1, '#C4BAA6');
  ctx.fillStyle = tg;
  ctx.fillRect(0, BENCH_Y - 16, W, 46);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(0, BENCH_Y - 16, W, 4);
  // bench front face
  const fg = ctx.createLinearGradient(0, BENCH_Y + 30, 0, 1160);
  fg.addColorStop(0, BENCH_FRONT);
  fg.addColorStop(1, '#8E8570');
  ctx.fillStyle = fg;
  ctx.fillRect(0, BENCH_Y + 30, W, 1160 - BENCH_Y - 30);
  ctx.strokeStyle = 'rgba(90,80,64,0.25)';
  ctx.lineWidth = 2;
  for (let x = 40; x < W; x += 88) {
    ctx.beginPath();
    ctx.moveTo(x, BENCH_Y + 34);
    ctx.lineTo(x, 1160);
    ctx.stroke();
  }
}

function drawTitleTag(ctx, env) {
  const p = clamp(env.cue('name', 'horn') / 0.35);
  if (p <= 0) return;
  const s = easeOutBack(p);
  ctx.save();
  ctx.translate(96, 162);
  ctx.scale(s, s);
  ctx.rotate(-0.02);
  rr(ctx, 0, -36, 430, 72, 10);
  ctx.fillStyle = '#F9F3E6';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, 'HORN-SCHUNCK 1981', 215, 15, { size: 40, weight: 800, family: 'display', color: INK, align: 'center' });
  ctx.restore();
}

function drawSlate(ctx, env) {
  if (!env.reached('energy')) return;
  const fade = env.reached('lock') ? 1 - clamp(env.phase('lock').p * 6) : 1;
  if (fade <= 0) return;
  const appear = easeOutBack(clamp(env.cue('energy', 'energy') / 0.4 + 0.25));
  ctx.save();
  ctx.globalAlpha *= fade;
  ctx.translate(540, 305);
  ctx.scale(0.92 + 0.08 * appear, 0.92 + 0.08 * appear);
  ctx.translate(-540, -305);
  rr(ctx, 110, 210, 860, 190, 18);
  ctx.fillStyle = SLATE;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 3;
  ctx.stroke();
  const lines = [
    { str: 'E = brightness error', word: 'brightness', y: 268, size: 40 },
    { str: '+ alpha squared times smoothness', word: 'alpha', y: 326, size: 38 },
    { str: 'summed over the whole image', word: 'whole', y: 382, size: 36 },
  ];
  for (const ln of lines) {
    const p = clamp(env.cue('energy', ln.word) / 0.35);
    if (p <= 0) continue;
    text(ctx, typed(ln.str, p), 540, ln.y, { size: ln.size, weight: 700, family: 'mono', color: CHALK, align: 'center' });
  }
  ctx.restore();
}

function drawIterCounter(ctx, env) {
  if (!env.reached('update') || env.reached('lock')) return;
  const done = env.reached('alpha-up');
  const ph = env.phase('update');
  const k = done ? 6 : 1 + Math.floor(clamp(ph.p) * 5.99);
  const x = 76, y = 415;
  rr(ctx, x, y, 400, 64, 12);
  ctx.fillStyle = 'rgba(47,59,53,0.92)';
  ctx.fill();
  text(ctx, done ? 'ITERATION 6 · DONE' : `ITERATION ${k}`, x + 200, y + 44, {
    size: 36, weight: 700, family: 'mono', color: CHALK, align: 'center',
  });
}

function drawDial(ctx, t, env, alpha) {
  const x = 920, y = 560, r = 58;
  // pipe from dial to the bowl rim
  ctx.save();
  ctx.strokeStyle = 'rgba(130,118,98,0.6)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 24, y + r - 4);
  ctx.bezierCurveTo(x - 70, y + 130, CX + RX - 30, RIM_Y - 120, CX + RX - 6, RIM_Y - 26);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
  // brass body
  const bg = ctx.createRadialGradient(x - 18, y - 18, 8, x, y, r + 12);
  bg.addColorStop(0, '#E4C87E');
  bg.addColorStop(0.6, BRASS);
  bg.addColorStop(1, '#8A6428');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(x, y, r + 10, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#F6EFDD';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,40,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // ticks
  for (let i = 0; i <= 10; i++) {
    const a = lerp(-2.2, 2.2, i / 10);
    const r0 = i % 5 === 0 ? r - 20 : r - 12;
    ctx.strokeStyle = i % 5 === 0 ? INK : 'rgba(59,47,42,0.45)';
    ctx.lineWidth = i % 5 === 0 ? 4 : 2.5;
    ctx.beginPath();
    ctx.moveTo(x + Math.sin(a) * r0, y - Math.cos(a) * r0);
    ctx.lineTo(x + Math.sin(a) * (r - 5), y - Math.cos(a) * (r - 5));
    ctx.stroke();
  }
  // needle
  const na = lerp(-2.2, 2.2, alpha);
  ctx.strokeStyle = ROSE_DEEP;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - Math.sin(na) * 12, y + Math.cos(na) * 12);
  ctx.lineTo(x + Math.sin(na) * (r - 16), y - Math.cos(na) * (r - 16));
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, TAU);
  ctx.fill();
  // labels
  text(ctx, 'ALPHA', x, y - r - 30, { size: 36, weight: 800, family: 'mono', color: INK, align: 'center' });
  text(ctx, alpha.toFixed(2), x, y + r + 52, { size: 40, weight: 700, family: 'mono', color: ROSE_DEEP, align: 'center' });
}

function drawBowl(ctx, t, env, alpha) {
  // back rim
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(CX, RIM_Y, RX, RY, 0, Math.PI, TAU);
  ctx.stroke();
  ctx.restore();

  // glass body path (front wall of the bowl)
  const bodyPath = () => {
    ctx.beginPath();
    ctx.moveTo(CX - RX, RIM_Y);
    ctx.ellipse(CX, RIM_Y, RX, RY, 0, Math.PI, 0, true);
    ctx.lineTo(CX + BASE_RX, BASE_Y);
    ctx.ellipse(CX, BASE_Y, BASE_RX, BASE_RY, 0, 0, Math.PI, false);
    ctx.lineTo(CX - RX, RIM_Y);
    ctx.closePath();
  };

  // jello layers seen through the glass
  ctx.save();
  bodyPath();
  ctx.clip();
  const layers = [
    { y0: 668, col: '#FF9EB5', col2: '#FF7FA0' },
    { y0: 762, col: '#CDE8A8', col2: '#B4D98A' },
    { y0: 852, col: '#A8D4F0', col2: '#8FC2E8' },
  ];
  layers.forEach((L, li) => {
    const y1 = li < layers.length - 1 ? layers[li + 1].y0 : BASE_Y + BASE_RY;
    ctx.beginPath();
    ctx.moveTo(CX - RX - 20, L.y0 + 40);
    for (let i = 0; i <= 24; i++) {
      const u = -1 + (i / 24) * 2;
      const x = CX + u * RX;
      const wob = li === 0 ? waveH(u, 0.92, t, env, alpha) * 0.55 : waveH(u, 0.92, t, env, alpha) * 0.3;
      ctx.lineTo(x, L.y0 + wob + Math.sin(u * 4 + li * 2) * 4);
    }
    ctx.lineTo(CX + RX + 20, y1 + 60);
    ctx.lineTo(CX - RX - 20, y1 + 60);
    ctx.closePath();
    const lg = ctx.createLinearGradient(0, L.y0, 0, y1);
    lg.addColorStop(0, L.col);
    lg.addColorStop(1, L.col2);
    ctx.fillStyle = lg;
    ctx.globalAlpha = 0.92;
    ctx.fill();
    ctx.globalAlpha = 1;
  });
  // glass sheen over the layers
  const sg = ctx.createLinearGradient(CX - RX, 0, CX + RX, 0);
  sg.addColorStop(0, 'rgba(255,255,255,0.30)');
  sg.addColorStop(0.25, 'rgba(255,255,255,0.05)');
  sg.addColorStop(0.7, 'rgba(255,255,255,0.02)');
  sg.addColorStop(1, 'rgba(255,255,255,0.22)');
  ctx.fillStyle = sg;
  ctx.fillRect(CX - RX - 20, RIM_Y - 40, 2 * RX + 40, BASE_Y - RIM_Y + 140);
  ctx.restore();

  // glass outline
  ctx.save();
  bodyPath();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(150,130,110,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // ── the jello surface ──
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(CX, RIM_Y, RX + 26, RY + 84, 0, 0, TAU);
  ctx.clip();
  // surface fill
  const fg = ctx.createRadialGradient(CX - 110, RIM_Y - 46, 30, CX, RIM_Y, RX + 40);
  fg.addColorStop(0, '#FFC2D2');
  fg.addColorStop(0.55, '#FF9EB5');
  fg.addColorStop(1, '#F27A99');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.ellipse(CX, RIM_Y, RX, RY, 0, 0, TAU);
  ctx.fill();

  // mesh: the pixel grid, really displaced by the wave field
  ctx.strokeStyle = 'rgba(150,42,74,0.32)';
  ctx.lineWidth = 2.5;
  const N = 12;
  for (let i = 0; i <= N; i++) {
    const u = -1 + (i / N) * 2;
    const vmax = Math.sqrt(Math.max(0, 1 - u * u));
    ctx.beginPath();
    for (let j = 0; j <= 20; j++) {
      const v = -vmax + (j / 20) * 2 * vmax;
      const [x, y] = surf(u, v, waveH(u, v, t, env, alpha));
      if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let j = 0; j <= N; j++) {
    const v = -1 + (j / N) * 2;
    const umax = Math.sqrt(Math.max(0, 1 - v * v));
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const u = -umax + (i / 20) * 2 * umax;
      const [x, y] = surf(u, v, waveH(u, v, t, env, alpha));
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // motion vectors embedded in the surface
  if (env.reached('update')) {
    const ph = env.phase('update');
    const relax = env.reached('alpha-up') ? 1 : easeOut(clamp(ph.p * 1.25));
    for (let i = -3; i <= 3; i++) {
      for (let j = -3; j <= 3; j++) {
        const u = i * 0.25, v = j * 0.25;
        if (u * u + v * v > 0.8) continue;
        const [x, y] = surf(u, v, waveH(u, v, t, env, alpha));
        const [fx, fy] = flowAt(u, v, alpha, relax);
        const ex = x + fx * 36;
        const ey = y + fy * 20 - 8;
        ctx.strokeStyle = 'rgba(90,32,52,0.9)';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y - 8);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        const ang = Math.atan2(ey - (y - 8), ex - x);
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - Math.cos(ang - 0.5) * 13, ey - Math.sin(ang - 0.5) * 13);
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - Math.cos(ang + 0.5) * 13, ey - Math.sin(ang + 0.5) * 13);
        ctx.stroke();
      }
    }
  }

  // specular highlight
  ctx.fillStyle = 'rgba(255,255,255,0.30)';
  ctx.beginPath();
  ctx.ellipse(CX - 130, RIM_Y - 44, 120, 30, -0.18, 0, TAU);
  ctx.fill();
  ctx.restore();

  // front rim highlight
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(CX, RIM_Y, RX, RY, 0, 0, Math.PI, false);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(142,47,79,0.35)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(CX, RIM_Y + 4, RX - 6, RY - 4, 0, 0, Math.PI, false);
  ctx.stroke();
  ctx.restore();
}

function drawPokeRod(ctx, env, alpha, poke) {
  const age = env.cue(poke.beat, poke.word);
  if (age < -0.55 || age > 1.6) return;
  const [px, py] = surf(poke.u, poke.v, 0);
  const targetY = py - 4;
  let tipY;
  if (age < 0) tipY = lerp(-90, targetY, easeOut(clamp((age + 0.55) / 0.5)));
  else tipY = targetY - Math.max(0, age - 0.22) * 500;
  if (tipY < -40) return;
  const g = ctx.createLinearGradient(px - 14, 0, px + 14, 0);
  g.addColorStop(0, 'rgba(255,255,255,0.25)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.8)');
  g.addColorStop(1, 'rgba(255,255,255,0.25)');
  ctx.fillStyle = g;
  rr(ctx, px - 13, -60, 26, Math.max(0, tipY + 60), 13);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,120,110,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // rose stripe so the rod reads against the pale wall
  ctx.fillStyle = 'rgba(194,67,107,0.55)';
  rr(ctx, px - 4, -60, 8, Math.max(0, tipY + 60), 4);
  ctx.fill();
  ctx.fillStyle = ROSE;
  ctx.beginPath();
  ctx.arc(px, tipY, 15, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.arc(px - 5, tipY - 5, 5, 0, TAU);
  ctx.fill();
  // impact ticks
  if (age >= 0 && age < 0.35) {
    const k = 1 - age / 0.35;
    ctx.strokeStyle = `rgba(194,67,107,${0.8 * k})`;
    ctx.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(a) * 24, tipY + Math.sin(a) * 24);
      ctx.lineTo(px + Math.cos(a) * (24 + 26 * k), tipY + Math.sin(a) * (24 + 26 * k));
      ctx.stroke();
    }
  }
}

function drawBoundary(ctx, t, env, alpha) {
  if (!env.reached('boundary')) return;
  const w = lerp(0.04, 0.55, alpha);
  const x0 = CX + (0.15 - w) * RX;
  const x1 = CX + (0.15 + w) * RX;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(CX, RIM_Y, RX, RY, 0, 0, TAU);
  ctx.clip();
  const pulse = 0.13 + 0.05 * Math.sin(t * 3);
  ctx.fillStyle = `rgba(255,255,255,${pulse})`;
  ctx.fillRect(x0, RIM_Y - RY - 60, x1 - x0, 2 * RY + 120);
  ctx.strokeStyle = 'rgba(142,47,79,0.85)';
  ctx.lineWidth = 4;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.moveTo(CX + 0.15 * RX, RIM_Y - RY - 40);
  ctx.lineTo(CX + 0.15 * RX, RIM_Y + RY + 40);
  ctx.stroke();
  ctx.restore();
  const p = clamp(env.cue('boundary', 'blurs') / 0.4);
  if (p > 0) {
    text(ctx, 'BOUNDARY BLUR', 300, 1035, { size: 36, weight: 800, family: 'mono', color: INK, align: 'center', alpha: p });
    // width indicator riding the front of the surface
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.strokeStyle = ROSE_DEEP;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    const ay = RIM_Y + RY + 22;
    ctx.beginPath();
    ctx.moveTo(x0, ay);
    ctx.lineTo(x1, ay);
    ctx.moveTo(x0, ay - 12);
    ctx.lineTo(x0, ay + 12);
    ctx.moveTo(x1, ay - 12);
    ctx.lineTo(x1, ay + 12);
    ctx.stroke();
    ctx.restore();
  }
}

function drawClosing(ctx, env) {
  if (!env.reached('lock')) return;
  const p1 = clamp(env.cue('lock', 'every') / 0.5);
  const p2 = clamp(env.cue('lock', 'tugs') / 0.5);
  bigType(ctx, 'every pixel tugs', 540, 312, { size: 62, weight: 800, family: 'display', color: INK, p: p1, mode: 'rise' });
  bigType(ctx, 'on every other', 540, 396, { size: 62, weight: 800, family: 'display', color: ROSE_DEEP, p: p2, mode: 'rise' });
  const p3 = clamp(env.cue('lock', 'dense') / 0.5);
  if (p3 > 0) {
    text(ctx, 'DENSE FLOW · MIND THE BOUNDARIES', 455, 468, { size: 36, weight: 700, family: 'mono', color: INK, align: 'center', alpha: p3 });
  }
}

export default defineVideo({
  id: 132,
  accent: 'pink',
  backdrop: false,
  draw(ctx, t, env) {
    const alpha = alphaAt(env);
    drawWall(ctx, t);
    drawTitleTag(ctx, env);
    drawSlate(ctx, env);
    drawIterCounter(ctx, env);
    drawDial(ctx, t, env, alpha);
    drawBench(ctx);
    drawBowl(ctx, t, env, alpha);
    for (const p of POKES) drawPokeRod(ctx, env, alpha, p);
    drawBoundary(ctx, t, env, alpha);
    drawClosing(ctx, env);
    // night falls below the bench: caption + meta bands stay dark
    const g = ctx.createLinearGradient(0, 1060, 0, 1210);
    g.addColorStop(0, 'rgba(11,10,8,0)');
    g.addColorStop(1, 'rgba(11,10,8,1)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 1060, W, 150);
    ctx.fillStyle = NIGHT;
    ctx.fillRect(0, 1210, W, H - 1210);
    vignette(ctx, 0.32);
  },
});
