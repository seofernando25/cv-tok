// Q95 · marionette-strings — noir puppet stage; a real spring simulation relaxes cameras and points together.
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, text, rr, glow, grain, vignette, mix } from '../lib/kit.js';

const RED = '#ff2a3a', COOL = '#7b93a8', PALE = '#e9e6df', DIM = '#8d8b86', CX = W / 2;
const MONO = '"Courier New", Courier, monospace';

// ------------------------------------------------------------------ simulation
const TRUE = [
  [230, 420], [540, 390], [850, 420],                      // 0-2 cameras (crossbars)
  [540, 630], [540, 740], [390, 820], [690, 820], [540, 880], [465, 1030], [615, 1030], // 3-9 joints
];
const NC = 3, NN = TRUE.length;
const SEES = [[3, 4, 5, 7, 8], [3, 4, 5, 6, 7, 8, 9], [3, 4, 6, 7, 9]];
const EDGES = [];
SEES.forEach((pts, c) => pts.forEach((p, k) => EDGES.push({ c, p, ox: ((k % 3) - 1) * 46 })));
const OUT = EDGES.findIndex((e) => e.c === 1 && e.p === 9); // the rotten observation
const BONES = [[3, 4], [4, 5], [4, 6], [4, 7], [7, 8], [7, 9]];
const restOf = (e, outlier) => {
  const a = TRUE[e.c], b = TRUE[e.p];
  const d = Math.hypot(b[0] - (a[0] + e.ox), b[1] - a[1]);
  return outlier ? d + 210 : d;
};

function makeSim({ perturb, outlier, robust, grab }) {
  const r = rng(5);
  const s = {
    x: new Float64Array(NN), y: new Float64Array(NN), vx: new Float64Array(NN), vy: new Float64Array(NN),
    rest: EDGES.map((e, i) => restOf(e, outlier && i === OUT)), step: 0, frames: [],
  };
  for (let i = 0; i < NN; i++) {
    const a = i < NC ? 44 : 78;
    s.x[i] = TRUE[i][0] + (perturb ? (r() - 0.5) * 2 * a : 0);
    s.y[i] = TRUE[i][1] + (perturb ? (r() - 0.5) * 2 * (i < NC ? 26 : a) : 0);
  }
  // robust (IRLS-style) weights from the initial residuals: w = 1 / (1 + (e / c)^2)
  s.w = EDGES.map((e, i) => {
    const d = Math.hypot(s.x[e.p] - (s.x[e.c] + e.ox), s.y[e.p] - s.y[e.c]);
    const er = d - s.rest[i];
    return 1 / (1 + (er * er) / (60 * 60));
  });
  const mass = (i) => (i < NC ? 5 : 1);
  const dt = 1 / 120, k = 70, damp = perturb ? 5.5 : 2.2;
  s.advance = () => {
    const fx = new Float64Array(NN), fy = new Float64Array(NN);
    EDGES.forEach((e, i) => {
      const ax = s.x[e.c] + e.ox, ay = s.y[e.c];
      const dx = s.x[e.p] - ax, dy = s.y[e.p] - ay, d = Math.hypot(dx, dy) || 1e-6;
      const err = d - s.rest[i];
      const f = k * (robust ? s.w[i] : 1) * err;
      const ux = dx / d, uy = dy / d;
      fx[e.c] += f * ux; fy[e.c] += f * uy; fx[e.p] -= f * ux; fy[e.p] -= f * uy;
    });
    for (let i = 0; i < NN; i++) {
      const m = mass(i);
      s.vx[i] += (fx[i] / m) * dt; s.vy[i] += (fy[i] / m) * dt;
      s.vx[i] *= Math.exp(-damp * dt); s.vy[i] *= Math.exp(-damp * dt);
      s.x[i] += s.vx[i] * dt; s.y[i] += s.vy[i] * dt;
    }
    s.step++;
    if (grab) { const g = grab(s.step * dt); s.x[grab.node] = g[0]; s.y[grab.node] = g[1]; s.vx[grab.node] = 0; s.vy[grab.node] = 0; }
  };
  s.at = (tau) => {
    const f = Math.max(0, Math.floor(tau * 60));
    while (s.frames.length <= f) {
      if (s.frames.length > 0) { s.advance(); s.advance(); }
      const a = new Float32Array(NN * 2);
      for (let i = 0; i < NN; i++) { a[i * 2] = s.x[i]; a[i * 2 + 1] = s.y[i]; }
      s.frames.push(a);
    }
    return s.frames[f];
  };
  return s;
}
let SIM_A = null, SIM_B = null;
function simA(tau) { if (!SIM_A) SIM_A = makeSim({ perturb: true, outlier: true, robust: true }); return SIM_A.at(tau); }
function simB(tau) {
  if (!SIM_B) {
    const grab = (t) => [TRUE[4][0] + 80 * Math.sin(t * 2.4) * Math.min(1, t / 0.6), TRUE[4][1] - 50 * Math.sin(t * 1.6 + 0.6) * Math.min(1, t / 0.6)];
    grab.node = 4;
    SIM_B = makeSim({ perturb: false, outlier: false, robust: false, grab });
  }
  return SIM_B.at(tau);
}
const edgeErr = (f, i, outlier) => {
  const e = EDGES[i];
  const d = Math.hypot(f[e.p * 2] - (f[e.c * 2] + e.ox), f[e.p * 2 + 1] - f[e.c * 2 + 1]);
  return d - restOf(e, outlier && i === OUT);
};
const stateFor = (env) => {
  const k = env.key;
  if (k === 'pull') return { f: simB(env.phase('pull').local), mode: 'B' };
  let tau = 0;
  if (env.reached('relax')) tau = k === 'relax' ? env.phase('relax').local * 1.5 : 9999;
  return { f: simA(Math.min(tau, 12)), mode: 'A', tau };
};

// ------------------------------------------------------------------ stage drawing
function stage(ctx, t, lit = 1) {
  ctx.fillStyle = '#050505'; ctx.fillRect(0, 0, W, H);
  // curtains
  for (const side of [0, 1]) {
    const x0 = side ? W - 150 : 0;
    const g = ctx.createLinearGradient(x0, 0, x0 + 150, 0);
    g.addColorStop(side ? 1 : 0, '#1a1a1a'); g.addColorStop(side ? 0 : 1, '#0a0a0a');
    ctx.fillStyle = g; ctx.fillRect(x0, 120, 150, 1100);
    ctx.strokeStyle = 'rgba(255,255,255,0.04)'; ctx.lineWidth = 6;
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x0 + i * 26 + 10, 120); ctx.lineTo(x0 + i * 26 + 10 + (side ? -12 : 12), 1220); ctx.stroke(); }
  }
  // back wall + floor
  const wg = ctx.createRadialGradient(CX, 700, 60, CX, 700, 760);
  wg.addColorStop(0, `rgba(210,210,205,${0.22 * lit})`); wg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = wg; ctx.fillRect(0, 120, W, 1100);
  ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) { const y = 1040 + i * i * 2.4 + i * 6; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  for (let i = -6; i < 7; i++) { ctx.beginPath(); ctx.moveTo(CX + i * 70, 1040); ctx.lineTo(CX + i * 280, 1250); ctx.stroke(); }
  // spotlight cones
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  [[160, 0.12], [920, -0.12]].forEach(([x, s]) => {
    const g = ctx.createLinearGradient(x, 120, CX, 1000);
    g.addColorStop(0, `rgba(255,255,245,${0.13 * lit})`); g.addColorStop(1, 'rgba(255,255,245,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 20, 120); ctx.lineTo(x + 20, 120); ctx.lineTo(CX + 330, 1060); ctx.lineTo(CX - 330, 1060); ctx.fill();
    void s;
  });
  ctx.restore();
  // proscenium top
  ctx.fillStyle = '#0d0d0d'; ctx.fillRect(0, 100, W, 36);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(0, 134, W, 2);
  // dark apron for captions
  const dg = ctx.createLinearGradient(0, 1170, 0, 1250); dg.addColorStop(0, 'rgba(5,5,5,0)'); dg.addColorStop(1, '#050505');
  ctx.fillStyle = dg; ctx.fillRect(0, 1170, W, 80); ctx.fillStyle = '#050505'; ctx.fillRect(0, 1250, W, H - 1250);
}

function tensionColor(e) {
  const k = clamp(Math.abs(e) / 55);
  return mix(COOL, RED, k);
}

function drawRig(ctx, t, f, { outlier = true, p = 1, hot = null, dimOthers = false, camsFocus = null } = {}) {
  // bones (faint)
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 3; ctx.setLineDash([8, 10]);
  BONES.forEach(([a, b]) => { ctx.beginPath(); ctx.moveTo(f[a * 2], f[a * 2 + 1]); ctx.lineTo(f[b * 2], f[b * 2 + 1]); ctx.stroke(); });
  ctx.setLineDash([]);
  // strings
  EDGES.forEach((e, i) => {
    const kk = clamp(p * EDGES.length - i * 0.6);
    if (kk <= 0) return;
    const ax = f[e.c * 2] + e.ox, ay = f[e.c * 2 + 1], bx = f[e.p * 2], by = f[e.p * 2 + 1];
    const err = edgeErr(f, i, outlier);
    const bx2 = lerp(ax, bx, easeOut(kk)), by2 = lerp(ay, by, easeOut(kk));
    const sag = err < 0 ? Math.min(46, -err * 0.8) : 0;
    const mx = (ax + bx2) / 2 + 0.15 * sag, my = (ay + by2) / 2 + sag;
    const isOut = outlier && i === OUT;
    const col = tensionColor(err);
    const fade = (dimOthers && !(hot && hot(e, i))) ? 0.18 : 1;
    ctx.save(); ctx.globalAlpha = 0.9 * fade;
    ctx.strokeStyle = col; ctx.lineWidth = 2.5 + clamp(Math.abs(err) / 55) * 3.5 + (isOut ? 1.5 : 0);
    if (hot && hot(e, i)) { ctx.shadowColor = col; ctx.shadowBlur = 14; }
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, bx2, by2); ctx.stroke();
    ctx.restore();
  });
  // crossbars + cameras
  for (let c = 0; c < NC; c++) {
    const x = f[c * 2], y = f[c * 2 + 1];
    const foc = camsFocus === null || camsFocus === c;
    ctx.save(); ctx.translate(x, y); ctx.globalAlpha = foc ? 1 : 0.45;
    ctx.strokeStyle = '#d8d5cc'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-84, 0); ctx.lineTo(84, 0); ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(216,213,204,0.6)';
    ctx.beginPath(); ctx.moveTo(-60, 0); ctx.lineTo(-20, -90); ctx.moveTo(60, 0); ctx.lineTo(20, -90); ctx.stroke();
    // camera box on the bar
    rr(ctx, -34, -46, 68, 44, 8); ctx.fillStyle = '#1c1c1c'; ctx.fill(); ctx.strokeStyle = '#d8d5cc'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -24, 12, 0, 7); ctx.fillStyle = '#8fb0c8'; ctx.fill();
    ctx.restore();
    text(ctx, `cam ${c + 1}`, x, y - 112, { size: 32, weight: 700, family: 'mono', color: DIM, align: 'center', alpha: foc ? 0.9 : 0.4 });
  }
  // joints
  for (let j = NC; j < NN; j++) {
    const x = f[j * 2], y = f[j * 2 + 1];
    ctx.beginPath(); ctx.arc(x, y, 17, 0, 7); ctx.fillStyle = '#efece4'; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#111'; ctx.stroke();
  }
}

function card(ctx, str, y, a = 1, size = 54, color = PALE, family = MONO) {
  ctx.save(); ctx.globalAlpha *= a; ctx.font = `700 ${size}px ${family}`; ctx.textAlign = 'center'; ctx.fillStyle = color; ctx.fillText(str, CX, y); ctx.restore();
}

// ------------------------------------------------------------------ shots
function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  stage(ctx, t, easeOut(clamp(ph.local / 1.2)));
  const { f } = stateFor(env);
  drawRig(ctx, t, f, { p: clamp(ph.local / 1.8) });
  card(ctx, 'EVERY STRING IS', 200, easeOut(clamp((ph.local - 0.2) / 0.6)), 60);
  card(ctx, 'A MEASUREMENT', 275, easeOut(clamp((ph.local - 0.8) / 0.6)), 72, RED);
}

function shotStage(ctx, t, env) {
  stage(ctx, t);
  const { f } = stateFor(env);
  const i = Math.floor(env.phase('stage').local * 2.2) % EDGES.length;
  drawRig(ctx, t, f, { hot: (e, k) => k === i && env.cue('stage', 'string') > -0.2 });
  const a = easeOut(clamp(env.cue('stage', 'crossbars') / 0.4));
  const b = easeOut(clamp(env.cue('stage', 'joints') / 0.4));
  const c = easeOut(clamp(env.cue('stage', 'observation') / 0.4));
  card(ctx, 'crossbar = camera', 220, a, 42, '#d8d5cc');
  card(ctx, 'joint = 3-D point', 1110, b, 42, '#efece4');
  card(ctx, 'string = observation (i, j)', 1160, c, 40, RED);
}

function shotTension(ctx, t, env) {
  stage(ctx, t, 0.4);
  const { f } = stateFor(env);
  ctx.save(); ctx.globalAlpha = 0.28; drawRig(ctx, t, f); ctx.restore();
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 140, W, 1030);
  // zoomed image-plane pixel grid
  const gx = 240, gy = 330, cell = 100, n = 6; // pixels 368..373 horizontally, 262..267 vertically (v increases downward)
  const pxX = (u) => gx + (u - 368) * cell, pxY = (v) => gy + (v - 262) * cell;
  const a = easeOut(clamp(env.phase('tension').local / 0.5));
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = '#0d0d0d'; ctx.fillRect(gx, gy, n * cell, n * cell);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2;
  for (let i = 0; i <= n; i++) { ctx.beginPath(); ctx.moveTo(gx + i * cell, gy); ctx.lineTo(gx + i * cell, gy + n * cell); ctx.moveTo(gx, gy + i * cell); ctx.lineTo(gx + n * cell, gy + i * cell); ctx.stroke(); }
  for (let i = 0; i < n; i++) {
    text(ctx, String(368 + i), gx + i * cell + cell / 2, gy - 18, { size: 32, weight: 700, family: 'mono', color: DIM, align: 'center' });
    text(ctx, String(262 + i), gx - 14, gy + i * cell + cell / 2 + 11, { size: 32, weight: 700, family: 'mono', color: DIM, align: 'right' });
  }
  text(ctx, 'image plane (u across, v down)', CX, gy + n * cell + 46, { size: 32, weight: 700, family: 'mono', color: DIM, align: 'center' });
  ctx.restore();
  const pu = pxX(370) + cell / 2 - cell / 2, pv = pxY(265);
  const ou = pxX(372), ov = pxY(264);
  const kp = easeOutBack(clamp(env.cue('tension', 'project') / 0.5));
  if (kp > 0) {
    ctx.save(); ctx.translate(pu, pv); ctx.scale(kp, kp);
    ctx.strokeStyle = '#8fb0c8'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, 28, 0, 7); ctx.stroke();
    ctx.restore();
    text(ctx, 'projected (370, 265)', pu - 20, pv + 82, { size: 34, weight: 700, family: 'mono', color: '#8fb0c8', align: 'center', alpha: kp });
  }
  const ko = easeOutBack(clamp(env.cue('tension', 'saw') / 0.5));
  if (ko > 0) {
    ctx.save(); ctx.translate(ou, ov); ctx.scale(ko, ko);
    glow(ctx, RED, 20, () => { ctx.beginPath(); ctx.arc(0, 0, 16, 0, 7); ctx.fillStyle = RED; ctx.fill(); });
    ctx.restore();
    text(ctx, 'observed (372, 264)', ou + 30, ov - 40, { size: 34, weight: 700, family: 'mono', color: RED, align: 'center', alpha: ko });
  }
  const kr = clamp(env.cue('tension', 'residual') / 0.6);
  if (kr > 0) {
    const x1 = lerp(pu, ou, kr), y1 = lerp(pv, ov, kr);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(pu, pv); ctx.lineTo(x1, y1); ctx.stroke();
    if (kr >= 1) { const ang = Math.atan2(ov - pv, ou - pu); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(ou, ov); ctx.lineTo(ou - 26 * Math.cos(ang - 0.4), ov - 26 * Math.sin(ang - 0.4)); ctx.lineTo(ou - 26 * Math.cos(ang + 0.4), ov - 26 * Math.sin(ang + 0.4)); ctx.fill(); }
  }
  const kq = easeOut(clamp(env.cue('tension', 'residual') / 0.5));
  card(ctx, 'X = (0.2, 0.1, 2.0)   f = 500', 222, a, 40, '#d8d5cc');
  card(ctx, 'u = 500·0.2/2 + 320 = 370', 1010, easeOut(clamp(env.cue('tension', 'project') / 0.5)), 38, '#8fb0c8');
  card(ctx, 'r = (2, −1)', 1075, kq, 54, '#ffffff');
  card(ctx, '‖r‖² = 5', 1140, easeOut(clamp(env.cue('tension', 'squared') / 0.4)), 60, RED);
}

function shotPull(ctx, t, env) {
  stage(ctx, t);
  const { f } = stateFor(env);
  const ph = env.phase('pull');
  drawRig(ctx, t, f, { outlier: false });
  // the pulling hand
  const x = f[8], y = f[9];
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = PALE; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(0, 0, 32, 0, 7); ctx.stroke(); ctx.restore();
  card(ctx, 'tug one joint…', 230, easeOut(clamp(ph.local / 0.4)), 48, PALE);
  card(ctx, '…everything shifts', 1130, easeOut(clamp(env.cue('pull', 'twitches') / 0.4)), 54, RED);
}

function shotRobust(ctx, t, env) {
  stage(ctx, t);
  const { f } = stateFor(env);
  const pulse = 0.5 + 0.5 * Math.sin(t * 7);
  drawRig(ctx, t, f, { hot: (e, i) => i === OUT, dimOthers: env.cue('robust', 'rotten') > -0.2 });
  const e = EDGES[OUT];
  const ax = f[e.c * 2] + e.ox, ay = f[e.c * 2 + 1], bx = f[e.p * 2], by = f[e.p * 2 + 1];
  ctx.strokeStyle = `rgba(255,42,58,${0.3 + 0.4 * pulse})`; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  text(ctx, 'rotten observation', (ax + bx) / 2 + 150, (ay + by) / 2, { size: 36, weight: 700, family: 'mono', color: RED, align: 'center', alpha: easeOut(clamp(env.cue('robust', 'rotten') / 0.4)) });
  // rho plot
  const px = 330, py = 1135, pw = 420, ph = 190;
  const k = easeOut(clamp(env.cue('robust', 'robust') / 0.5));
  ctx.save(); ctx.globalAlpha = k;
  ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(px - 30, py - ph - 26, pw + 60, ph + 40);
  ctx.strokeStyle = DIM; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px, py - ph); ctx.lineTo(px, py); ctx.lineTo(px + pw, py); ctx.stroke();
  ctx.strokeStyle = '#6b6b6b'; ctx.lineWidth = 5; ctx.beginPath();
  for (let i = 0; i <= 40; i++) { const x = i / 40, y = Math.min(1.25, x * x * 1.4); i ? ctx.lineTo(px + x * pw, py - y * ph * 0.8) : ctx.moveTo(px, py); } ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.beginPath();
  for (let i = 0; i <= 40; i++) { const x = i / 40, y = Math.log(1 + (x * 3) ** 2) / 2.5; i ? ctx.lineTo(px + x * pw, py - y * ph * 0.8) : ctx.moveTo(px, py); } ctx.stroke();
  text(ctx, 'ρ', px + pw + 8, py - ph * 0.55, { size: 54, weight: 700, family: 'mono', color: '#fff' });
  ctx.restore();
}

function shotRelax(ctx, t, env) {
  stage(ctx, t);
  const { f } = stateFor(env);
  drawRig(ctx, t, f);
  let E = 0; EDGES.forEach((e, i) => { if (i !== OUT) E += edgeErr(f, i, true) ** 2; });
  const f0 = simA(0); let E0 = 0; EDGES.forEach((e, i) => { if (i !== OUT) E0 += edgeErr(f0, i, true) ** 2; });
  const pr = E0 > 0 ? E / E0 : 0;
  rr(ctx, 90, 1140, 900, 56, 12); ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fill();
  rr(ctx, 98, 1148, Math.max(10, 884 * pr), 40, 8); ctx.fillStyle = tensionColor(pr * 55); ctx.fill();
  text(ctx, 'total tension', 110, 1126, { size: 32, weight: 700, family: 'mono', color: DIM });
  text(ctx, `${Math.round(pr * 100)} %`, 980, 1126, { size: 36, weight: 800, family: 'mono', color: PALE, align: 'right' });
  card(ctx, 'RELAX EVERYTHING', 230, easeOut(clamp(env.phase('relax').local / 0.5)), 56, PALE);
}

function shotWhy(ctx, t, env) {
  stage(ctx, t);
  const { f } = stateFor(env);
  const k1 = env.cue('why', 'point'), k2 = env.cue('why', 'camera');
  const camSel = k2 > -0.2 ? 1 : null;
  const ptSel = k1 > -0.2 && !(k2 > -0.2) ? 4 : null;
  drawRig(ctx, t, f, {
    camsFocus: camSel, dimOthers: camSel !== null || ptSel !== null,
    hot: (e) => (camSel !== null ? e.c === 1 : ptSel !== null ? e.p === ptSel : false),
  });
  const q = (t * 0.9) % 1;
  EDGES.forEach((e, i) => {
    const on = camSel !== null ? e.c === 1 : ptSel !== null ? e.p === ptSel : false;
    if (!on) return;
    const ax = f[e.c * 2] + e.ox, ay = f[e.c * 2 + 1], bx = f[e.p * 2], by = f[e.p * 2 + 1];
    const s = camSel !== null ? q : 1 - q;
    ctx.beginPath(); ctx.arc(lerp(ax, bx, s), lerp(ay, by, s), 8, 0, 7); ctx.fillStyle = camSel !== null ? '#8fb0c8' : '#ffd0d4'; ctx.fill();
    void i;
  });
  card(ctx, 'point ← the cameras that see it', 1085, easeOut(clamp(k1 / 0.4)), 36, '#efece4');
  card(ctx, 'camera ← the points it sees', 1130, easeOut(clamp(k2 / 0.4)), 36, '#8fb0c8');
  card(ctx, 'optimise both together', 1180, easeOut(clamp(env.cue('why', 'inherit') / 0.5)), 42, RED);
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  stage(ctx, t, 0.7);
  const { f } = stateFor(env);
  drawRig(ctx, t, f);
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, 150, W, 360);
  card(ctx, 'BUNDLE ADJUSTMENT', 230, easeOut(clamp(ph.local / 0.5)), 62, PALE);
  card(ctx, 'COLMAP · the final polish', 290, easeOut(clamp(env.cue('lock', 'colmap') / 0.4)), 38, DIM);
  card(ctx, 'PULL EVERYTHING', 400, easeOut(clamp(env.cue('lock', 'pull') / 0.4)), 66, RED);
  card(ctx, 'UNTIL NOTHING PULLS BACK', 465, easeOut(clamp(env.cue('lock', 'nothing') / 0.4)), 48, PALE);
}

const SHOTS = { hook: shotHook, stage: shotStage, tension: shotTension, pull: shotPull, robust: shotRobust, relax: shotRelax, why: shotWhy, lock: shotLock };

export default defineVideo({
  id: 95,
  backdrop: false,
  draw(ctx, t, env) {
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    vignette(ctx, 0.8);
    grain(ctx, t, 0.09);
  },
});
