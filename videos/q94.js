// Q94 · lottery-draw — a TV lottery set: a real ball-physics drum, jackpot tickets and the RANSAC iteration formula.
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, text, rr, glow, counter } from '../lib/kit.js';

const EM = '#2bd98a', EM_D = '#0c5a3a', GOLD = '#ffc94d', GOLD_D = '#8a6410', RED = '#ff4d5e', INK = '#f4f1e6', DIM = '#98a39b';
const CX = W / 2;

// ---------------------------------------------------------------- ball physics (deterministic, cached per 1/60 s)
const NB = 30, DR = 300, BR = 33, SUB = 1 / 120;
const sim = { x: null, y: null, vx: null, vy: null, step: 0, frames: [], rnd: null };

function initSim() {
  const r = rng(77);
  sim.rnd = rng(1234);
  sim.x = new Float64Array(NB); sim.y = new Float64Array(NB); sim.vx = new Float64Array(NB); sim.vy = new Float64Array(NB);
  for (let i = 0; i < NB; i++) {
    const row = Math.floor(i / 6), col = i % 6;
    sim.x[i] = (col - 2.5) * 66 + (r() - 0.5) * 6;
    sim.y[i] = -120 + row * 66;
    sim.vx[i] = (r() - 0.5) * 200; sim.vy[i] = (r() - 0.5) * 200;
  }
  sim.step = 0; sim.frames = [];
}

function stepSim() {
  const { x, y, vx, vy } = sim;
  const dt = SUB, wDrum = 1.3, g = 1500;
  const fan = 0.5 + 0.5 * Math.sin(sim.step * dt * 2.2);
  for (let i = 0; i < NB; i++) {
    vy[i] += g * dt;
    if (y[i] > DR * 0.35 && Math.abs(x[i]) < 190) vy[i] -= (2600 + 1800 * sim.rnd()) * dt * fan;
    x[i] += vx[i] * dt; y[i] += vy[i] * dt;
  }
  for (let i = 0; i < NB; i++) for (let j = i + 1; j < NB; j++) {
    const dx = x[j] - x[i], dy = y[j] - y[i], d2 = dx * dx + dy * dy, m = BR * 2;
    if (d2 < m * m && d2 > 1e-6) {
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, ov = (m - d) / 2;
      x[i] -= nx * ov; y[i] -= ny * ov; x[j] += nx * ov; y[j] += ny * ov;
      const rv = (vx[j] - vx[i]) * nx + (vy[j] - vy[i]) * ny;
      if (rv < 0) { const jv = -(1 + 0.8) * rv / 2; vx[i] -= jv * nx; vy[i] -= jv * ny; vx[j] += jv * nx; vy[j] += jv * ny; }
    }
  }
  for (let i = 0; i < NB; i++) {
    const d = Math.hypot(x[i], y[i]);
    if (d > DR - BR) {
      const nx = x[i] / d, ny = y[i] / d;
      x[i] = nx * (DR - BR); y[i] = ny * (DR - BR);
      const vn = vx[i] * nx + vy[i] * ny;
      if (vn > 0) { vx[i] -= 1.55 * vn * nx; vy[i] -= 1.55 * vn * ny; }
      const wvx = -ny * wDrum * DR, wvy = nx * wDrum * DR;
      vx[i] += (wvx - vx[i]) * 0.04; vy[i] += (wvy - vy[i]) * 0.04;
    }
    vx[i] *= 0.9995; vy[i] *= 0.9995;
  }
  sim.step++;
}

function ballsAt(t) {
  if (!sim.x) initSim();
  const f = Math.max(0, Math.floor(t * 60));
  while (sim.frames.length <= f) {
    stepSim(); stepSim();
    const a = new Float32Array(NB * 2);
    for (let i = 0; i < NB; i++) { a[i * 2] = sim.x[i]; a[i * 2 + 1] = sim.y[i]; }
    sim.frames.push(a);
  }
  return sim.frames[f];
}

// ---------------------------------------------------------------- set dressing
function studio(ctx, t) {
  ctx.fillStyle = '#05080a'; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(CX, 520, 50, CX, 520, 900);
  g.addColorStop(0, 'rgba(18,110,72,0.55)'); g.addColorStop(0.6, 'rgba(8,40,30,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // marquee bulbs top edge
  for (let i = 0; i < 18; i++) {
    const on = (Math.floor(t * 4) + i) % 3 === 0;
    ctx.fillStyle = on ? GOLD : 'rgba(255,201,77,0.25)';
    ctx.beginPath(); ctx.arc(40 + i * 57, 112, 9, 0, 7); ctx.fill();
  }
  // stage rays
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const a = -0.5 + i * 0.25 + Math.sin(t * 0.5 + i) * 0.05;
    const gr = ctx.createLinearGradient(CX, 120, CX + Math.sin(a) * 900, 1100);
    gr.addColorStop(0, 'rgba(255,230,150,0.07)'); gr.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(CX - 16, 120); ctx.lineTo(CX + 16, 120); ctx.lineTo(CX + Math.sin(a) * 1000 + 160, 1150); ctx.lineTo(CX + Math.sin(a) * 1000 - 160, 1150); ctx.fill();
  }
  ctx.restore();
  // bottom dark desk (caption band stays dark)
  const dg = ctx.createLinearGradient(0, 1160, 0, 1260); dg.addColorStop(0, 'rgba(0,0,0,0)'); dg.addColorStop(1, '#050605');
  ctx.fillStyle = dg; ctx.fillRect(0, 1160, W, 100); ctx.fillStyle = '#050605'; ctx.fillRect(0, 1260, W, H - 1260);
  ctx.fillStyle = GOLD_D; ctx.fillRect(0, 1252, W, 4);
}

function ballDraw(ctx, x, y, r, green, n, alpha = 1) {
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y);
  const c0 = green ? '#6df5b2' : '#ff8a96', c1 = green ? '#0f8a52' : '#b01626';
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  g.addColorStop(0, c0); g.addColorStop(1, c1);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, 7); ctx.fill();
  text(ctx, String(n), 0, 0, { size: r * 0.7, weight: 800, family: 'display', color: '#0a1a12', align: 'center', baseline: 'middle' });
  ctx.restore();
}

const LAYOUT = {
  big: { cy: 520, s: 1.0 },
  small: { cy: 360, s: 0.55 },
};
const KEY_LAYOUT = { hook: 'big', setup: 'big', odds: 'small', fail: 'small', derive: 'small', plug: 'small', better: 'big', tickets: 'small', lock: 'big' };
const ORDER = ['hook', 'setup', 'odds', 'fail', 'derive', 'plug', 'better', 'tickets', 'lock'];

function layoutNow(env) {
  const key = env.key, i = ORDER.indexOf(key);
  const cur = LAYOUT[KEY_LAYOUT[key]];
  if (i <= 0) return cur;
  const prev = LAYOUT[KEY_LAYOUT[ORDER[i - 1]]];
  const k = easeInOut(clamp(env.phase(key).local / 0.7));
  return { cy: lerp(prev.cy, cur.cy, k), s: lerp(prev.s, cur.s, k) };
}

const PICKS_WIN = [3, 7, 1, 12, 9];
const PICKS_FAIL = [3, 7, 21, 12, 9];

function drum(ctx, t, env, { nGreen, hidden = [] }) {
  const L = layoutNow(env);
  const pos = ballsAt(t);
  ctx.save(); ctx.translate(CX, L.cy); ctx.scale(L.s, L.s);
  // drum body
  const gl = ctx.createRadialGradient(0, 0, DR * 0.2, 0, 0, DR);
  gl.addColorStop(0, 'rgba(255,255,255,0.03)'); gl.addColorStop(1, 'rgba(120,255,200,0.12)');
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, DR, 0, 7); ctx.fill();
  // spokes rotate
  ctx.save(); ctx.rotate(t * 1.3); ctx.strokeStyle = 'rgba(255,201,77,0.25)'; ctx.lineWidth = 6;
  for (let i = 0; i < 6; i++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(DR * 0.9, 0); ctx.lineTo(DR, 0); ctx.stroke(); }
  ctx.restore();
  for (let i = 0; i < NB; i++) {
    if (hidden.includes(i)) continue;
    ballDraw(ctx, pos[i * 2], pos[i * 2 + 1], BR, i < nGreen, i + 1);
  }
  // rim
  ctx.lineWidth = 14; ctx.strokeStyle = GOLD; ctx.beginPath(); ctx.arc(0, 0, DR + 8, 0, 7); ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(0, 0, DR - 4, -2.6, -1.4); ctx.stroke();
  ctx.restore();
  return L;
}

function ticketStrip(ctx, y, picks, nGreen, shown, { alpha = 1 } = {}) {
  ctx.save(); ctx.globalAlpha *= alpha;
  rr(ctx, 90, y, 900, 130, 20); ctx.fillStyle = '#101a14'; ctx.fill(); ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const cx = 90 + 90 + i * 180;
    ctx.beginPath(); ctx.arc(cx, y + 65, 46, 0, 7); ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 3; ctx.stroke();
    if (shown > i) {
      const k = easeOutBack(clamp(shown - i));
      ballDraw(ctx, cx, y + 65, 44 * k, picks[i] < nGreen, picks[i] + 1);
    }
  }
  ctx.restore();
}

function showLogo(ctx, t) {
  text(ctx, 'THE GOLDEN DRAW', 60, 190, { size: 40, weight: 800, family: 'display', color: GOLD, letterSpacing: 4 });
  rr(ctx, 780, 150, 240, 56, 28); ctx.fillStyle = RED; ctx.fill();
  const on = Math.sin(t * 8) > -0.3;
  text(ctx, '● LIVE', 900, 190, { size: 34, weight: 800, family: 'body', color: '#fff', align: 'center', alpha: on ? 1 : 0.6 });
}

function ticker(ctx, t, str) {
  const y = 1162;
  rr(ctx, 60, y, 960, 52, 12); ctx.fillStyle = '#0c1410'; ctx.fill(); ctx.strokeStyle = 'rgba(255,201,77,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.save(); rr(ctx, 60, y, 960, 52, 12); ctx.clip();
  ctx.font = '700 34px monospace';
  const w = Math.max(200, ctx.measureText(str).width + 40);
  const off = -((t * 90) % w);
  for (let i = 0; i < 3; i++) text(ctx, str, 70 + off + i * w, y + 38, { size: 34, weight: 700, family: 'mono', color: GOLD });
  ctx.restore();
}

function burst(ctx, t0, n = 60) {
  if (t0 < 0 || t0 > 2.5) return;
  const r = rng(21);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, v = 300 + r() * 700;
    const x = CX + Math.cos(a) * v * t0, y = 700 + Math.sin(a) * v * t0 + 500 * t0 * t0;
    ctx.globalAlpha = clamp(1 - t0 / 2.5); ctx.fillStyle = i % 2 ? GOLD : EM;
    ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function squares32(ctx, x, y, s, lit, failAlpha) {
  for (let i = 0; i < 32; i++) {
    const c = i % 8, r = Math.floor(i / 8);
    const win = i === 0;
    ctx.fillStyle = win ? GOLD : `rgba(255,77,94,${0.35 * failAlpha})`;
    if (win && lit) { ctx.save(); ctx.shadowColor = GOLD; ctx.shadowBlur = 24; }
    rr(ctx, x + c * s, y + r * s, s - 8, s - 8, 8); ctx.fill();
    if (win && lit) ctx.restore();
    if (!win) { ctx.fillStyle = 'rgba(255,255,255,0.06)'; rr(ctx, x + c * s, y + r * s, s - 8, s - 8, 8); ctx.fill(); }
  }
}

// ---------------------------------------------------------------- shots
function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  const shown = clamp((ph.local - 0.6) / 0.5);
  const n = Math.max(0, Math.min(5, Math.floor((ph.local - 0.6) / 0.45) + 1));
  const frac = n === 0 ? 0 : Math.min(5, (ph.local - 0.6) / 0.45 + 0.5);
  void shown;
  drum(ctx, t, env, { nGreen: 15, hidden: PICKS_WIN.slice(0, n) });
  ticketStrip(ctx, 905, PICKS_WIN, 15, frac);
  if (n >= 5) {
    const k = easeOutBack(clamp((ph.local - 2.9) / 0.4));
    burst(ctx, ph.local - 2.9);
    ctx.save(); ctx.translate(CX, 1085); ctx.scale(k, k);
    glow(ctx, GOLD, 40, () => text(ctx, 'JACKPOT', 0, 0, { size: 120, weight: 800, family: 'display', color: GOLD, align: 'center', baseline: 'middle', letterSpacing: 10 }));
    ctx.restore();
  } else text(ctx, 'draw five inliers', CX, 1085, { size: 46, weight: 700, family: 'mono', color: DIM, align: 'center', alpha: 0.9 });
}

function shotSetup(ctx, t, env) {
  const ph = env.phase('setup');
  drum(ctx, t, env, { nGreen: 15 });
  const items = [[EM, 'inlier  =  good match', 'green'], [RED, 'outlier  =  garbage', 'red']];
  items.forEach(([c, s, w], i) => {
    const k = easeOutBack(clamp(env.cue('setup', w) / 0.4));
    if (k <= 0) return;
    ctx.save(); ctx.translate(CX, 900 + i * 90); ctx.scale(k, k);
    ctx.beginPath(); ctx.arc(-300, 0, 26, 0, 7); ctx.fillStyle = c; ctx.fill();
    text(ctx, s, -250, 14, { size: 48, weight: 800, family: 'display', color: INK });
    ctx.restore();
  });
  const k2 = easeOut(clamp(env.cue('setup', 'five') / 0.4));
  if (k2 > 0) {
    ctx.save(); ctx.globalAlpha = k2;
    rr(ctx, 90, 1050, 900, 100, 18); ctx.fillStyle = 'rgba(255,201,77,0.12)'; ctx.fill(); ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, 'draw 5  →  fit E  →  count inliers', CX, 1117, { size: 44, weight: 800, family: 'mono', color: GOLD, align: 'center' });
    ctx.restore();
  }
}

function shotOdds(ctx, t, env) {
  const ph = env.phase('odds');
  drum(ctx, t, env, { nGreen: 15 });
  text(ctx, 'w = 0.5', CX, 690, { size: 64, weight: 800, family: 'mono', color: EM, align: 'center' });
  // five halves multiply
  for (let i = 0; i < 5; i++) {
    const k = easeOutBack(clamp((env.cue('odds', 'five') - i * 0.18) / 0.35));
    if (k <= 0) continue;
    ctx.save(); ctx.translate(120 + i * 190, 800); ctx.scale(k, k);
    ballDraw(ctx, 0, 0, 48, true, '½');
    ctx.restore();
    if (i < 4 && k > 0.5) text(ctx, '×', 215 + i * 190, 815, { size: 56, weight: 800, family: 'display', color: GOLD, align: 'center' });
  }
  const k = easeOut(clamp(env.cue('odds', 'thirty') / 0.5));
  if (k > 0) {
    ctx.save(); ctx.globalAlpha = k;
    text(ctx, 'w^5 = 1 / 32', CX, 960, { size: 86, weight: 800, family: 'display', color: INK, align: 'center' });
    squares32(ctx, 396, 1000, 36, true, 0.0);
    ctx.restore();
  }
  const k3 = easeOut(clamp(env.cue('odds', 'three') / 0.4));
  if (k3 > 0) { ctx.save(); ctx.translate(CX, 1130); ctx.scale(easeOutBack(k3), easeOutBack(k3)); text(ctx, '≈ 3 %', 0, 0, { size: 64, weight: 800, family: 'display', color: GOLD, align: 'center', baseline: 'middle' }); ctx.restore(); }
}

function shotFail(ctx, t, env) {
  const ph = env.phase('fail');
  drum(ctx, t, env, { nGreen: 15, hidden: PICKS_FAIL });
  const f = easeOut(clamp(env.cue('fail', 'ninety') / 0.6));
  squares32(ctx, 332, 700, 52, true, f);
  text(ctx, '97 % of draws fail', CX, 1020, { size: 62, weight: 800, family: 'display', color: RED, align: 'center', alpha: f });
  // stacked failed tickets
  const n = Math.floor(clamp(env.cue('fail', 'draws') / 1.5) * 12);
  for (let i = 0; i < n; i++) {
    const x = 120 + (i % 6) * 150, y = 1050 + Math.floor(i / 6) * 0;
    void x; void y;
  }
  const k = easeOut(clamp(env.cue('fail', 'power') / 0.5 + 0.0));
  const eq = easeOut(clamp(env.cue('fail', 'draws') / 0.5));
  if (eq > 0) {
    ctx.save(); ctx.globalAlpha = eq;
    rr(ctx, 120, 1050, 840, 100, 18); ctx.fillStyle = '#101a14'; ctx.fill(); ctx.strokeStyle = RED; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, 'all N fail:  (1 − w^s)^N', CX, 1116, { size: 52, weight: 800, family: 'mono', color: INK, align: 'center' });
    ctx.restore();
  }
  void k; void ph;
}

function shotDerive(ctx, t, env) {
  drum(ctx, t, env, { nGreen: 15 });
  const lines = [
    ['(1 − w^s)^N  =  1 − p', 'set', INK],
    ['N · ln(1 − w^s)  =  ln(1 − p)', 'logs', INK],
    ['N = ln(1 − p) / ln(1 − w^s)', 'solve', GOLD],
  ];
  text(ctx, 'want p = 0.99', CX, 690, { size: 54, weight: 800, family: 'mono', color: EM, align: 'center', alpha: easeOut(clamp(env.cue('derive', 'ninety') / 0.4)) });
  lines.forEach(([s, w, c], i) => {
    const k = easeOut(clamp(env.cue('derive', w) / 0.5 + (i === 0 ? 0.4 : 0.2)));
    if (env.cue('derive', w) < -0.4) return;
    ctx.save(); ctx.globalAlpha = k; ctx.translate(0, (1 - k) * 20);
    if (i === 2) { rr(ctx, 50, 940 + i * 80 - 10, 980, 110, 18); ctx.fillStyle = 'rgba(255,201,77,0.14)'; ctx.fill(); ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.stroke(); }
    text(ctx, s, CX, 800 + i * 140 + 36, { size: i === 2 ? 56 : 50, weight: 800, family: 'mono', color: c, align: 'center' });
    ctx.restore();
  });
}

function shotPlug(ctx, t, env) {
  drum(ctx, t, env, { nGreen: 15 });
  const a = easeOut(clamp(env.cue('plug', 'four') / 0.5)), b = easeOut(clamp(env.cue('plug', 'point') / 0.5 - 0.0));
  const rows = [['ln 0.01', '−4.605', a], ['ln(1 − 0.03125)', '−0.03175', clamp(env.cue('plug', 'nine') / 0.5)]];
  rows.forEach(([l, v, k], i) => {
    if (k <= 0) return;
    ctx.save(); ctx.globalAlpha = easeOut(k);
    text(ctx, l, 90, 740 + i * 84, { size: 54, weight: 800, family: 'mono', color: DIM });
    text(ctx, v, 990, 740 + i * 84, { size: 62, weight: 800, family: 'mono', color: INK, align: 'right' });
    ctx.restore();
  });
  void b;
  const d = clamp(env.cue('plug', 'forty') / 0.9);
  if (d > 0) {
    ctx.fillStyle = 'rgba(255,201,77,0.5)'; ctx.fillRect(90, 920, 900, 4);
    text(ctx, `${counter(0, 145.1, d, 1)}`, CX, 1040, { size: 130, weight: 800, family: 'display', color: INK, align: 'center', alpha: 1 - clamp(env.cue('plug', 'hundred') / 0.2) });
  }
  const r = clamp(env.cue('plug', 'hundred') / 0.5);
  if (r > 0) {
    ctx.save(); ctx.translate(CX, 1020); ctx.scale(easeOutBack(r), easeOutBack(r));
    rr(ctx, -440, -78, 880, 156, 26); ctx.fillStyle = '#0a0f0c'; ctx.fill(); ctx.strokeStyle = GOLD; ctx.lineWidth = 6; ctx.stroke();
    glow(ctx, GOLD, 40, () => text(ctx, '146 draws', 0, 14, { size: 112, weight: 800, family: 'display', color: GOLD, align: 'center', baseline: 'middle' }));
    ctx.restore();
    burst(ctx, env.cue('plug', 'hundred') - 0.2, 40);
  }
}

function shotBetter(ctx, t, env) {
  const ph = env.phase('better');
  const k = clamp(env.cue('better', 'seventy') / 0.6);
  drum(ctx, t, env, { nGreen: k > 0 ? 21 : 15 });
  text(ctx, k > 0 ? 'w = 0.7' : 'w = 0.5', CX, 880, { size: 80, weight: 800, family: 'mono', color: EM, align: 'center' });
  const a = easeOut(clamp(env.cue('better', 'point') / 0.5));
  if (a > 0) text(ctx, '0.7^5 = 0.168', CX, 975, { size: 60, weight: 800, family: 'mono', color: INK, align: 'center', alpha: a });
  const r = clamp(env.cue('better', 'twenty') / 0.5);
  if (r > 0) {
    ctx.save(); ctx.translate(CX, 1085); ctx.scale(easeOutBack(r), easeOutBack(r));
    glow(ctx, EM, 40, () => text(ctx, '26 draws', 0, 0, { size: 110, weight: 800, family: 'display', color: EM, align: 'center', baseline: 'middle' }));
    ctx.restore();
  }
  void ph;
}

function shotTickets(ctx, t, env) {
  drum(ctx, t, env, { nGreen: 15 });
  const rows = [['s = 5', 'essential matrix', 146, EM], ['s = 8', 'linear fundamental', 1177, RED]];
  rows.forEach(([a, b, n, c], i) => {
    const k = easeOut(clamp(env.cue('tickets', i ? 'eight' : 'five') / 0.5 + (i ? 0 : 1)));
    const grow = easeOut(clamp(env.cue('tickets', i ? 'hundred' : 'eight') / 1.0 + (i ? 0 : 1.2)));
    const y = 720 + i * 190;
    if (i === 1 && env.cue('tickets', 'eight') < -0.2) return;
    ctx.save(); ctx.globalAlpha = k;
    text(ctx, a, 90, y + 30, { size: 56, weight: 800, family: 'mono', color: c });
    text(ctx, b, 90, y + 76, { size: 34, weight: 600, family: 'body', color: DIM });
    const w = 600 * (n / 1177) * (i ? grow : Math.min(1, grow));
    rr(ctx, 330, y - 6, Math.max(14, w), 64, 14); ctx.fillStyle = c; ctx.fill();
    text(ctx, i ? `${counter(0, n, grow)}` : '146', 330 + Math.max(14, w) + 14, y + 44, { size: 48, weight: 800, family: 'mono', color: INK });
    ctx.restore();
  });
  const k = easeOut(clamp(env.cue('tickets', 'half') / 0.5));
  text(ctx, 'at w = 0.5, p = 0.99', CX, 1135, { size: 40, weight: 700, family: 'mono', color: GOLD, align: 'center', alpha: k });
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  drum(ctx, t, env, { nGreen: 15 });
  ctx.fillStyle = 'rgba(5,8,10,0.55)'; ctx.fillRect(0, 230, W, 920);
  const lines = [['Dirty matches', 'dirty', RED], ['cost draws.', 'draws', INK], ['Big tickets', 'big', GOLD], ['cost more.', 'more', INK], ['Keep s small.', 'small', EM]];
  lines.forEach(([s, w, c], i) => {
    const q = env.cue('lock', w);
    if (q < -0.2) return;
    const k = easeOut(clamp(q / 0.4 + 0.5));
    ctx.save(); ctx.globalAlpha = k; ctx.translate(0, (1 - k) * 24);
    glow(ctx, c, i === 4 ? 30 : 0, () => text(ctx, s, CX, 480 + i * 130, { size: i === 4 ? 118 : 96, weight: 800, family: 'display', color: c, align: 'center' }));
    ctx.restore();
  });
  burst(ctx, env.cue('lock', 'small') - 0.1, 50);
  void ph;
}

const SHOTS = { hook: shotHook, setup: shotSetup, odds: shotOdds, fail: shotFail, derive: shotDerive, plug: shotPlug, better: shotBetter, tickets: shotTickets, lock: shotLock };
const TICK = {
  hook: 'ALL FIVE GREEN WINS  ◆  ', setup: 'INLIERS GREEN  ◆  OUTLIERS RED  ◆  ',
  odds: 'ODDS 1 IN 32  ◆  ', fail: 'FAIL RATE 97%  ◆  ', derive: 'N = ln(1−p) / ln(1−w^s)  ◆  ',
  plug: 'p 0.99  ◆  w 0.5  ◆  s 5  ◆  146 DRAWS  ◆  ', better: 'p 0.99  ◆  w 0.7  ◆  s 5  ◆  26 DRAWS  ◆  ',
  tickets: 'BIGGER TICKET  ◆  MORE DRAWS  ◆  ', lock: 'KEEP THE TICKET SMALL  ◆  ',
};

export default defineVideo({
  id: 94,
  backdrop: false,
  draw(ctx, t, env) {
    studio(ctx, t);
    showLogo(ctx, t);
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    if (env.key !== 'lock') ticker(ctx, t, TICK[env.key] || '');
  },
});
