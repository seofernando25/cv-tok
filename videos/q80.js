// Q80 · Attention by hand — bartender. World: moody bar, teal neon, amber liquids, chalkboard menu, shaker and glasses.
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, rr, text, withAlpha, grain, vignette, glow } from '../lib/kit.js';

const CX = W / 2;
const TEAL = '#35e0d0', AMB = '#ffb02e', ROSE = '#ff5c7a', CHALK = '#f2efe4';
const CH = "'Bradley Hand', 'Chalkboard SE', 'Marker Felt', 'Comic Sans MS', cursive";
const Q = [[1, 0], [0, 1]], K = [[1, 0], [1, 1]], V = [[1, 2], [3, 4]];
const S = Q.map((q) => K.map((k) => q[0] * k[0] + q[1] * k[1]));
const SS = S.map((r) => r.map((x) => x / Math.SQRT2));
const SM = SS.map((r) => { const e = r.map(Math.exp); const s = e.reduce((a, b) => a + b); return e.map((x) => x / s); });
const OUT = SM.map((w) => [0, 1].map((d) => w[0] * V[0][d] + w[1] * V[1][d]));
const f4 = (x) => x.toFixed(4);
const chalk = (ctx, s, x, y, o = {}) => text(ctx, s, x, y, { family: CH, weight: 700, color: CHALK, align: 'center', ...o });
const mixc = (a, b, w) => { const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16)); return `rgb(${pa.map((v, i) => Math.round(v * w + pb[i] * (1 - w))).join(',')})`; };

function bar(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#071f24'); g.addColorStop(0.6, '#04131a'); g.addColorStop(1, '#020709');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // back bar: shelves with bottle silhouettes + bokeh
  const r = rng(8);
  for (let sh = 0; sh < 3; sh++) {
    const y = 330 + sh * 300;
    ctx.fillStyle = '#10343a'; ctx.fillRect(0, y, W, 10);
    for (let i = 0; i < 12; i++) {
      const x = 40 + i * 90 + r() * 20, h = 90 + r() * 110, w = 36 + r() * 20;
      const col = [AMB, TEAL, ROSE, '#8c6bff'][Math.floor(r() * 4)];
      ctx.globalAlpha = 0.28; ctx.fillStyle = col; rr(ctx, x, y - h, w, h, 12); ctx.fill();
      ctx.fillRect(x + w / 2 - 7, y - h - 34, 14, 36);
      ctx.globalAlpha = 0.09; ctx.beginPath(); ctx.arc(x + w / 2, y - h / 2, 70, 0, 6.3); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // teal light cone
  const lg = ctx.createRadialGradient(CX, 120, 10, CX, 120, 900);
  lg.addColorStop(0, 'rgba(53,224,208,0.30)'); lg.addColorStop(1, 'rgba(53,224,208,0)');
  ctx.fillStyle = lg; ctx.fillRect(0, 0, W, 1300);
  // counter at bottom of main area
  const cg = ctx.createLinearGradient(0, 1130, 0, 1260);
  cg.addColorStop(0, '#3a2412'); cg.addColorStop(1, '#0d0704');
  ctx.fillStyle = cg; ctx.fillRect(0, 1130, W, 140);
  ctx.fillStyle = 'rgba(255,180,90,0.4)'; ctx.fillRect(0, 1128, W, 4);
  const dk = ctx.createLinearGradient(0, 1180, 0, 1330);
  dk.addColorStop(0, 'rgba(2,6,8,0)'); dk.addColorStop(1, 'rgba(2,6,8,1)');
  ctx.fillStyle = dk; ctx.fillRect(0, 1180, W, H - 1180);
  // neon sign
  const flick = Math.sin(t * 31) > 0.96 ? 0.55 : 1;
  ctx.save(); ctx.globalAlpha = 0.9 * flick;
  glow(ctx, TEAL, 26, () => text(ctx, 'THE SOFTMAX', CX, 205, { size: 82, weight: 800, family: 'display', color: '#c9fff9', align: 'center', letterSpacing: 8 }));
  ctx.restore();
}

function board(ctx, x, y, w, h, alpha = 1) {
  ctx.save(); ctx.globalAlpha *= alpha;
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 14;
  rr(ctx, x, y, w, h, 18); ctx.fillStyle = '#16302c'; ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.lineWidth = 16; ctx.strokeStyle = '#5a3a1d'; rr(ctx, x, y, w, h, 18); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  const r = rng(4); for (let i = 0; i < 30; i++) ctx.fillRect(x + r() * w, y + r() * h, 90 + r() * 140, 5);
  ctx.restore();
}

function bottle(ctx, x, y, col, label, { s = 1, tilt = 0, alpha = 1 } = {}) {
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(s, s);
  ctx.shadowColor = col; ctx.shadowBlur = 30;
  rr(ctx, -62, -90, 124, 230, 26); ctx.fillStyle = withAlpha(col, 0.85); ctx.fill();
  rr(ctx, -26, -190, 52, 110, 14); ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#f6ecd3'; ctx.fillRect(-52, -10, 104, 80);
  text(ctx, label, 0, 45, { size: 40, weight: 800, family: 'mono', color: '#2a1804', align: 'center' });
  ctx.restore();
}

function glass(ctx, x, y, w, h, fills, { level = 1 } = {}) {
  // tumbler, fills: [{col, frac}] bottom to top
  ctx.save();
  ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x + w / 2, y); ctx.lineTo(x + w / 2 - 22, y + h); ctx.lineTo(x - w / 2 + 22, y + h); ctx.closePath();
  ctx.fillStyle = 'rgba(190,240,240,0.08)'; ctx.fill();
  ctx.save(); ctx.clip();
  let yy = y + h;
  fills.forEach((f) => { const fh = h * 0.82 * f.frac * level; ctx.fillStyle = f.col; ctx.fillRect(x - w, yy - fh, w * 2, fh); yy -= fh; });
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x - w / 2 + 14, y, 12, h);
  ctx.restore();
  ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(200,250,250,0.75)';
  ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w / 2 + 22, y + h); ctx.lineTo(x + w / 2 - 22, y + h); ctx.lineTo(x + w / 2, y); ctx.stroke();
  ctx.restore();
}

function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  bottle(ctx, 250, 800, AMB, '(1,2)', { s: 1.45, alpha: easeOut(clamp(ph.local / 0.5)) });
  bottle(ctx, 830, 800, ROSE, '(3,4)', { s: 1.45, alpha: easeOut(clamp((ph.local - 0.3) / 0.5)) });
  // shaker
  const k = easeOutBack(clamp((ph.local - 0.6) / 0.5));
  ctx.save(); ctx.translate(CX, 880); ctx.scale(k, k); ctx.rotate(Math.sin(t * 10) * 0.03);
  rr(ctx, -90, -190, 180, 330, 36); const sg = ctx.createLinearGradient(-90, 0, 90, 0); sg.addColorStop(0, '#8a9ba0'); sg.addColorStop(0.5, '#e8f4f4'); sg.addColorStop(1, '#6a7b80'); ctx.fillStyle = sg; ctx.fill();
  rr(ctx, -66, -270, 132, 100, 30); ctx.fill();
  ctx.restore();
  // guests
  [[200, 'guest 1', '(1, 0)'], [W - 200, 'guest 2', '(0, 1)']].forEach(([x, n, q], i) => {
    const a = easeOut(clamp((ph.local - 0.2 - i * 0.2) / 0.5));
    chalk(ctx, n, x, 395, { size: 56, alpha: a });
    chalk(ctx, 'asks ' + q, x, 455, { size: 44, color: TEAL, alpha: a });
  });
}

function shotMenu(ctx, t, env) {
  const ph = env.phase('menu');
  board(ctx, 90, 270, W - 180, 800);
  chalk(ctx, 'tonight\u2019s scores', CX, 370, { size: 66 });
  chalk(ctx, 'Q K transpose', 330, 540, { size: 78, color: TEAL });
  const rows = [['guest 1', S[0], 'one'], ['guest 2', S[1], 'two']];
  rows.forEach(([n, r, cue], i) => {
    const k = easeOutBack(clamp((ph.local - 0.5 - i * 1.7) / 0.5));
    if (k <= 0) return;
    ctx.save(); ctx.translate(CX, 690 + i * 190); ctx.scale(k, k);
    chalk(ctx, n, -300, 20, { size: 52, align: 'left' });
    r.forEach((v, j) => {
      ctx.strokeStyle = CHALK; ctx.lineWidth = 5; rr(ctx, 40 + j * 200, -60, 160, 110, 22); ctx.stroke();
      chalk(ctx, String(v), 120 + j * 200, 22, { size: 84, color: j === 0 && i === 0 ? AMB : ROSE });
    });
    ctx.restore();
  });
  chalk(ctx, 'ingredient 1       ingredient 2', CX + 160, 600, { size: 34, color: '#b9c9c4', alpha: 0.9 });
}

function shotScale(ctx, t, env) {
  const ph = env.phase('scale');
  const k = easeInOut(clamp((ph.local - 0.3) / 1.2));
  board(ctx, 90, 270, W - 180, 800);
  chalk(ctx, 'divide by root 2', CX, 370, { size: 66, color: TEAL });
  chalk(ctx, '(1.4142)', CX, 440, { size: 46, color: '#b9c9c4' });
  [0, 1].forEach((i) => {
    chalk(ctx, i === 0 ? 'guest 1' : 'guest 2', 200, 650 + i * 200, { size: 50, align: 'left' });
    [0, 1].forEach((j) => {
      const x = 480 + j * 260, y = 650 + i * 200;
      const old = String(S[i][j]), nw = f4(SS[i][j]).replace(/\.?0+$/, (m) => (SS[i][j] === 0 ? '' : m));
      const val = SS[i][j] === 0 ? '0' : f4(SS[i][j]);
      chalk(ctx, old, x, y, { size: 84, alpha: 1 - k, color: j === 0 && i === 0 ? AMB : ROSE });
      chalk(ctx, val, x, y, { size: 64, alpha: k, color: CHALK });
      ctx.strokeStyle = TEAL; ctx.lineWidth = 6; ctx.globalAlpha = (1 - k) * clamp((ph.local - 0.1) / 0.3);
      ctx.beginPath(); ctx.moveTo(x - 60, y - 28); ctx.lineTo(x + 60, y - 28); ctx.stroke(); ctx.globalAlpha = 1;
    });
  });
}

function jigger(ctx, x, y, frac, col, name) {
  rr(ctx, x - 70, y, 140, 300, 20); ctx.fillStyle = 'rgba(190,240,240,0.08)'; ctx.fill();
  ctx.save(); rr(ctx, x - 70, y, 140, 300, 20); ctx.clip();
  ctx.fillStyle = col; ctx.fillRect(x - 70, y + 300 * (1 - frac), 140, 300 * frac); ctx.restore();
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(200,250,250,0.7)'; rr(ctx, x - 70, y, 140, 300, 20); ctx.stroke();
  chalk(ctx, name, x, y - 28, { size: 44, color: CHALK });
}

function shotShake(ctx, t, env) {
  const ph = env.phase('shake');
  const shaking = clamp((ph.local - 0.2) / 0.5) * (1 - clamp((env.cue('shake', 'Guest') - 0.3) / 0.6 + 0.0) * (env.cue('shake', 'Guest') > 0 ? 1 : 0));
  const sx = Math.sin(t * 38) * 14 * shaking, sy = Math.cos(t * 33) * 10 * shaking;
  ctx.save(); ctx.translate(CX + sx, 480 + sy); ctx.rotate(Math.sin(t * 38) * 0.12 * shaking);
  rr(ctx, -80, -130, 160, 270, 34); const sg = ctx.createLinearGradient(-80, 0, 80, 0); sg.addColorStop(0, '#8a9ba0'); sg.addColorStop(0.5, '#e8f4f4'); sg.addColorStop(1, '#6a7b80'); ctx.fillStyle = sg; ctx.fill();
  rr(ctx, -58, -205, 116, 90, 28); ctx.fill();
  text(ctx, 'softmax', 0, 30, { size: 40, weight: 800, family: 'mono', color: '#0c2a2a', align: 'center' });
  ctx.restore();
  // measured pours (jiggers) for both guests
  const k = easeOut(clamp(env.cue('shake', 'fifty') / 0.8 + 0.1));
  const k2 = easeOut(clamp(env.cue('shake', 'one') / 0.8));
  jigger(ctx, 230, 760, 0.5 * k, AMB, 'guest 1');
  jigger(ctx, 370, 760, 0.5 * k, ROSE, '');
  jigger(ctx, 670, 760, SM[1][0] * k2, AMB, 'guest 2');
  jigger(ctx, 810, 760, SM[1][1] * k2, ROSE, '');
  chalk(ctx, '0.50 / 0.50', 300, 1120, { size: 52, alpha: k, color: CHALK });
  chalk(ctx, `${SM[1][0].toFixed(2)} / ${SM[1][1].toFixed(2)}`, 740, 1100, { size: 52, alpha: k2, color: CHALK });
  chalk(ctx, '1 : 2.03', 740, 1150, { size: 40, alpha: k2, color: TEAL });
}

function pourShot(ctx, t, env, key, gi) {
  const ph = env.phase(key);
  const w = SM[gi];
  const pour = easeInOut(clamp((ph.local - 0.4) / 2.4));
  const x = CX, gy = 770, gh = 270;
  // two bottles tilting in
  const b1 = clamp(pour * 2), b2 = clamp(pour * 2 - 1);
  bottle(ctx, 210, 610, AMB, '(1,2)', { s: 1.0, tilt: 0.9 * clamp(b1 * 4) * (1 - clamp((pour - 0.48) * 6)) });
  bottle(ctx, 870, 610, ROSE, '(3,4)', { s: 1.0, tilt: -0.9 * clamp(b2 * 4) * (1 - clamp((pour - 0.98) * 6)) });
  // streams
  const stream = (x0, col, on) => { if (on <= 0.01 || on >= 0.99) return; ctx.strokeStyle = col; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, 690); ctx.quadraticCurveTo((x0 + x) / 2, 690, x, gy + 20); ctx.stroke(); };
  stream(330, AMB, b1 < 1 && b1 > 0.05 ? 0.5 : 0); stream(750, ROSE, b2 > 0.02 && b2 < 1 ? 0.5 : 0);
  const f1 = w[0] * clamp(pour * 2), f2 = w[1] * clamp(pour * 2 - 1);
  glass(ctx, x, gy, 330, gh, [{ col: ROSE, frac: f2 }, { col: AMB, frac: f1 }]);
  // mixed colour swatch after both poured
  const mixk = clamp((pour - 0.98) * 20 + (env.reached(key) && ph.local > 3.2 ? 1 : 0));
  const mc = mixc(AMB, ROSE, w[0]);
  if (mixk > 0) { ctx.globalAlpha = mixk; glass(ctx, x, gy, 330, gh, [{ col: mc, frac: w[0] + w[1] }]); ctx.globalAlpha = 1; }
  // chalk ticket
  board(ctx, 90, 1010 - 0, W - 180, 0.1);
  const a = easeOut(clamp((ph.local - 0.2) / 0.6));
  chalk(ctx, `guest ${gi + 1}`, 200, 300, { size: 62, color: TEAL, alpha: a });
  chalk(ctx, `${w[0].toFixed(2)} x (1, 2)   +   ${w[1].toFixed(2)} x (3, 4)`, CX, 380, { size: 44, alpha: a });
  const done = easeOutBack(clamp((pour - 0.95) / 0.1));
  const out = gi === 0 ? '(2, 3)' : `(${OUT[1][0].toFixed(2)}, ${OUT[1][1].toFixed(2)})`;
  ctx.save(); ctx.translate(CX, 1105); ctx.scale(done, done);
  glow(ctx, mc, 30, () => chalk(ctx, '= ' + out, 0, 0, { size: 96, color: CHALK }));
  ctx.restore();
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  [0, 1].forEach((gi) => {
    const k = easeOutBack(clamp((ph.local - gi * 0.35) / 0.5));
    const w = SM[gi]; const x = 300 + gi * 480;
    ctx.save(); ctx.translate(x, 700); ctx.scale(k, k); ctx.translate(-x, -700);
    glass(ctx, x, 560, 330, 320, [{ col: mixc(AMB, ROSE, w[0]), frac: 1 }]);
    chalk(ctx, `guest ${gi + 1}`, x, 480, { size: 54, color: TEAL });
    chalk(ctx, gi === 0 ? '(2, 3)' : '(2.34, 3.34)', x, 960, { size: 66 });
    chalk(ctx, `${Math.round(w[0] * 100)} / ${Math.round(w[1] * 100)}`, x, 1030, { size: 48, color: '#b9c9c4' });
    ctx.restore();
  });
  const p = clamp(env.cue('lock', 'mixing') / 0.6);
  glow(ctx, TEAL, 26, () => chalk(ctx, 'attention = mixing ratio', CX, 330, { size: 74, alpha: 0.4 + 0.6 * p }));
}

const SHOTS = { hook: shotHook, menu: shotMenu, scale: shotScale, shake: shotShake, pour1: (c, t, e) => pourShot(c, t, e, 'pour1', 0), pour2: (c, t, e) => pourShot(c, t, e, 'pour2', 1), lock: shotLock };

export default defineVideo({
  id: 80,
  accent: 'teal',
  posterBeat: 'shake',
  backdrop: false,
  draw(ctx, t, env) {
    bar(ctx, t);
    const ph = env.phase(env.key);
    ctx.save(); ctx.globalAlpha = clamp(ph.local / 0.3);
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    ctx.restore();
    vignette(ctx, 0.65);
    grain(ctx, t, 0.05);
  },
});
