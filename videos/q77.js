// Q77 · Adam bias correction — calibration-lab. World: mint-and-white analogue lab, graph-paper bench, dial gauge, EMA plot, test tubes.
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  label, glow, vignette, grain, rr, text, withAlpha,
} from '../lib/kit.js';

const CX = W / 2;
const MINT = '#7DF2C9';
const INK = '#E9FFF6';
const AMBER = '#FFB84D';
const B1 = 0.9;
const m = (t) => 1 - Math.pow(B1, t);
const MONO = { family: 'mono' };

function bench(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0d2e2c'); g.addColorStop(0.7, '#071a19'); g.addColorStop(1, '#030c0c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(125,242,201,0.07)'; ctx.lineWidth = 1.5;
  for (let x = 0; x <= W; x += 54) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 54) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(125,242,201,0.14)'; ctx.lineWidth = 2.5;
  for (let x = 0; x <= W; x += 270) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 270) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
}

/** Analogue dial gauge, value v in kg (0..1.2). */
function dial(ctx, cx, cy, R, v, { target = null, shake = 0, t = 0 } = {}) {
  const a0 = Math.PI * 0.8, a1 = Math.PI * 2.2; // sweep 252deg
  const ang = (x) => lerp(a0, a1, clamp(x / 1.2));
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 20;
  ctx.fillStyle = '#c9d6d2'; ctx.beginPath(); ctx.arc(cx, cy, R + 34, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#f4fbf8'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
  const rg = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.4, 10, cx, cy, R);
  rg.addColorStop(0, 'rgba(255,255,255,0.9)'); rg.addColorStop(1, 'rgba(160,200,190,0.35)');
  ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
  // ticks
  for (let i = 0; i <= 24; i++) {
    const a = ang(i * 0.05), major = i % 2 === 0;
    const r1 = R - 16, r2 = R - (major ? 62 : 38);
    ctx.strokeStyle = '#10302c'; ctx.lineWidth = major ? 6 : 3;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); ctx.stroke();
    if (major) text(ctx, (i * 0.05).toFixed(1), cx + Math.cos(a) * (R - 104), cy + Math.sin(a) * (R - 104), { size: 38, weight: 800, family: 'mono', color: '#10302c', align: 'center', baseline: 'middle' });
  }
  text(ctx, 'kg', cx, cy + R * 0.42, { size: 44, weight: 800, family: 'mono', color: '#3a6b62', align: 'center' });
  if (target !== null) { // true-value marker
    const a = ang(target);
    ctx.fillStyle = '#e0453a'; ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * (R - 8), cy + Math.sin(a) * (R - 8), 13, 0, Math.PI * 2); ctx.fill();
  }
  const a = ang(v) + Math.sin(t * 40) * shake;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
  ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#d9322a'; ctx.beginPath(); ctx.moveTo(-40, -7); ctx.lineTo(R - 70, -3); ctx.lineTo(R - 70, 3); ctx.lineTo(-40, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#10302c'; ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2); ctx.fill();
}

function readout(ctx, x, y, w, str, col = MINT) {
  rr(ctx, x, y, w, 128, 18); ctx.fillStyle = '#02100e'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#2a5a52'; ctx.stroke();
  glow(ctx, col, 24, () => text(ctx, str, x + w - 30, y + 98, { size: 96, weight: 800, family: 'mono', color: col, align: 'right' }));
}

function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  const k = easeOut(clamp(ph.local / 0.9));
  const v = lerp(0, 0.1, k);
  // 1 kg mass on the plate
  const drop = easeOutBack(clamp(ph.local / 0.5));
  ctx.save(); ctx.translate(CX, 230 - (1 - drop) * 220);
  rr(ctx, -110, -60, 220, 130, 18);
  const mg = ctx.createLinearGradient(0, -60, 0, 70); mg.addColorStop(0, '#9fb0ad'); mg.addColorStop(1, '#55706b');
  ctx.fillStyle = mg; ctx.fill();
  text(ctx, '1 kg', 0, 28, { size: 64, weight: 900, family: 'mono', color: '#0b2420', align: 'center' });
  ctx.restore();
  dial(ctx, CX, 640, 330, v, { target: 1.0, shake: 0.01 * (1 - k), t });
  readout(ctx, CX - 250, 1010, 500, v.toFixed(2) + ' kg', AMBER);
  label(ctx, 'true value  ●  1.00', CX, 1170 - 0, { align: 'center', color: '#ff8a80', size: 34, alpha: 0 });
}

function shotWhy(ctx, t, env) {
  const ph = env.phase('why');
  const x0 = 110, w = W - 220, y0 = 330, h = 150;
  label(ctx, 'display = 0.9 x past + 0.1 x now', CX, 250, { align: 'center', color: MINT, size: 34 });
  const pastP = easeOut(clamp(env.cue('why', 'zero') / 0.8 + 0.3));
  const nowP = easeOut(clamp(env.cue('why', 'Only') / 0.6));
  // past (empty history)
  rr(ctx, x0, y0, w * 0.9 * pastP, h, 22);
  ctx.fillStyle = 'rgba(125,242,201,0.16)'; ctx.fill();
  ctx.save(); rr(ctx, x0, y0, w * 0.9 * pastP, h, 22); ctx.clip();
  ctx.strokeStyle = 'rgba(125,242,201,0.5)'; ctx.lineWidth = 3;
  for (let i = -h; i < w; i += 30) { ctx.beginPath(); ctx.moveTo(x0 + i, y0 + h); ctx.lineTo(x0 + i + h, y0); ctx.stroke(); }
  ctx.restore();
  text(ctx, '0.9', x0 + w * 0.45, y0 + 98, { size: 88, weight: 900, family: 'mono', color: INK, align: 'center', alpha: pastP });
  label(ctx, 'history: all zeros', x0, y0 - 24 + 140 + 70, { color: MINT, size: 32, alpha: pastP });
  // now
  rr(ctx, x0 + w * 0.9, y0, w * 0.1 * nowP, h, 22); ctx.fillStyle = AMBER; ctx.fill();
  text(ctx, '0.1', x0 + w * 0.95, y0 + 220, { size: 60, weight: 900, family: 'mono', color: AMBER, align: 'center', alpha: nowP });
  // equation tubes
  const eq = clamp(env.cue('why', 'Point') / 0.5);
  glass(ctx, 100, 640, W - 200, 380, eq);
  text(ctx, 'm = 0.9 · 0.0 + 0.1 · 1.0', CX, 760, { size: 56, weight: 800, family: 'mono', color: INK, align: 'center', alpha: eq });
  text(ctx, '= 0.1', CX, 900, { size: 150, weight: 900, family: 'mono', color: AMBER, align: 'center', alpha: eq });
  label(ctx, 'while the truth is 1.0', CX, 985, { align: 'center', color: '#ff8a80', size: 34, alpha: eq });
}

function glass(ctx, x, y, w, h, a) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; rr(ctx, x, y, w, h, 28);
  ctx.fillStyle = 'rgba(0,18,16,0.7)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(125,242,201,0.45)'; ctx.stroke(); ctx.restore();
}

/** EMA plot of m_t against the true value 1.0. */
function plot(ctx, tMax, shown, opts = {}) {
  const XM = opts.xmax || 20, px = (s) => 130 + (s / XM) * 800, py = (v) => 1000 - v * 600;
  ctx.save();
  glass(ctx, 70, 260, W - 140, 840, 1);
  ctx.strokeStyle = 'rgba(125,242,201,0.25)'; ctx.lineWidth = 2;
  for (let v = 0; v <= 1; v += 0.25) { ctx.beginPath(); ctx.moveTo(130, py(v)); ctx.lineTo(950, py(v)); ctx.stroke(); }
  for (let s = 0; s <= XM; s += (opts.xmax ? 1 : 5)) text(ctx, String(s), px(s), 1060, { size: 34, weight: 700, family: 'mono', color: MINT, align: 'center' });
  text(ctx, '1.0', 116, py(1) + 12, { size: 34, weight: 700, family: 'mono', color: '#ff8a80', align: 'right' });
  text(ctx, '0', 116, py(0) + 12, { size: 34, weight: 700, family: 'mono', color: MINT, align: 'right' });
  ctx.strokeStyle = '#ff8a80'; ctx.setLineDash([16, 12]); ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(130, py(1)); ctx.lineTo(950, py(1)); ctx.stroke(); ctx.setLineDash([]);
  const f = opts.corrected ? () => 1 : m;
  const n = shown;
  // shaded gap
  if (!opts.corrected) {
    ctx.beginPath(); ctx.moveTo(px(0), py(1));
    for (let s = 0; s <= n; s += 0.25) ctx.lineTo(px(s), py(1));
    for (let s = n; s >= 0; s -= 0.25) ctx.lineTo(px(s), py(m(s)));
    ctx.closePath(); ctx.fillStyle = 'rgba(255,138,128,0.2)'; ctx.fill();
  }
  ctx.strokeStyle = MINT; ctx.lineWidth = 8; ctx.shadowColor = MINT; ctx.shadowBlur = 18; ctx.lineCap = 'round';
  ctx.beginPath(); for (let s = 0; s <= n; s += 0.25) (s ? ctx.lineTo(px(s), py(f(s))) : ctx.moveTo(px(s), py(f(s)))); ctx.stroke();
  ctx.shadowBlur = 0;
  // tube ticks per integer step
  for (let s = 1; s <= Math.min(n, 20); s++) {
    ctx.fillStyle = AMBER;
    rr(ctx, px(s) - 7, py(f(s)) - 7, 14, 14, 7); ctx.fill();
  }
  ctx.restore();
  return { px, py };
}

function shotCreep(ctx, t, env) {
  const ph = env.phase('creep');
  const n = 1 + clamp(ph.local / (ph.dur * 0.8)) * 4;
  const { px, py } = plot(ctx, 5, n, { xmax: 6 });
  const i = Math.floor(n + 0.001);
  [[1, 0.1], [2, 0.19], [3, 0.271], [4, 0.344], [5, 0.41]].forEach(([s, val]) => {
    if (n < s - 0.01) return;
    const k = easeOutBack(clamp((n - s + 1) * 3));
    ctx.save(); ctx.translate(px(s), py(val) - 54); ctx.scale(k, k);
    text(ctx, ['0.10', '0.19', '0.271', '0.344', '0.410'][s - 1], 0, 0, { size: 40, weight: 800, family: 'mono', color: INK, align: 'center' });
    ctx.restore();
  });
  text(ctx, 'step t', CX, 1005 + 100, { size: 36, weight: 700, family: 'mono', color: MINT, align: 'center', alpha: 0 });
  label(ctx, 'reading vs truth · steps 1 to 5', CX, 330, { align: 'center', color: MINT, size: 32 });
}

function shotBias(ctx, t, env) {
  const ph = env.phase('bias');
  const n = clamp(ph.local / (ph.dur * 0.7)) * 20;
  const { px, py } = plot(ctx, 20, n);
  const kk = clamp(env.cue('bias', 'factor') / 0.5);
  glow(ctx, MINT, 20, () => text(ctx, 'm_t = 1 · (1 − 0.9^t)', CX, 215, { size: 56, weight: 800, family: 'mono', color: INK, align: 'center' }));
  if (n > 0.5) {
    const s = Math.min(Math.floor(n), 20), val = m(Math.max(s, 1));
    ctx.save(); ctx.translate(px(s), py(val));
    ctx.strokeStyle = AMBER; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    text(ctx, `t = ${s}   factor ${val.toFixed(2)}`, CX, 335, { size: 44, weight: 800, family: 'mono', color: AMBER, align: 'center' });
  }
  label(ctx, 'bias shrinks as t grows', CX, 1130, { align: 'center', color: MINT, size: 30, alpha: 0 });
}

function shotFix(ctx, t, env) {
  const ph = env.phase('fix');
  const k = easeInOut(clamp(env.cue('fix', 'divide') / 1.2 + 0.1));
  // dial snaps from 0.1 to 1.0 as division happens
  const stage2 = clamp(env.cue('fix', 'Step') / 1.0);
  const v = lerp(0.1, 1.0, easeOutBack(stage2));
  dial(ctx, CX, 470, 290, v, { target: 1.0, t });
  glass(ctx, 100, 840, W - 200, 270, 1);
  text(ctx, 'm_hat = m / (1 − 0.9^t)', CX, 930, { size: 52, weight: 800, family: 'mono', color: INK, align: 'center', alpha: clamp(k * 2) });
  text(ctx, '0.1 / 0.1 = 1.0', CX, 1050, { size: 84, weight: 900, family: 'mono', color: MINT, align: 'center', alpha: stage2 });
}

function tube(ctx, x, y, w, h, fillP, col, name, val, cp) {
  ctx.save(); ctx.globalAlpha = cp;
  ctx.fillStyle = 'rgba(255,255,255,0.06)'; rr(ctx, x - w / 2, y, w, h, w / 2); ctx.fill();
  ctx.save(); rr(ctx, x - w / 2, y, w, h, w / 2); ctx.clip();
  ctx.fillStyle = col; const fh = h * fillP; ctx.fillRect(x - w / 2, y + h - fh, w, fh); ctx.restore();
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(233,255,246,0.7)'; rr(ctx, x - w / 2, y, w, h, w / 2); ctx.stroke();
  text(ctx, name, x, y - 24, { size: 44, weight: 900, family: 'mono', color: col, align: 'center' });
  text(ctx, val, x, y + h + 56, { size: 44, weight: 800, family: 'mono', color: INK, align: 'center' });
  ctx.restore();
}

function shotAdam(ctx, t, env) {
  const c1 = clamp(env.cue('adam', 'Gradient') / 0.6 + 0.3);
  const c2 = clamp(env.cue('adam', 'Corrected') / 0.7);
  const c3 = clamp(env.cue('adam', 'step') / 0.7);
  label(ctx, 'g = 0.5 · eta = 0.001 · step 1', CX, 215, { align: 'center', color: MINT, size: 32 });
  const lift = easeInOut(c2);
  tube(ctx, 270, 300, 130, 520, lerp(0.1, 0.5 * 1, lift) * 1.6 * 0.625 + 0.0, AMBER, 'm', lift < 0.5 ? '0.05' : '0.5', c1);
  tube(ctx, 540, 300, 130, 520, lerp(0.00025 / 0.25, 1, lift) * 0.5, NEON.violet, 'v', lift < 0.5 ? '0.00025' : '0.25', c1);
  tube(ctx, 810, 300, 130, 520, c3 * 0.35, NEON.emerald, 'step', c3 > 0.1 ? '0.001' : '?', clamp(c1));
  text(ctx, lift > 0.5 ? '/ 0.1' : '', 270, 1000, { size: 44, weight: 800, family: 'mono', color: MINT, align: 'center' });
  text(ctx, lift > 0.5 ? '/ 0.001' : '', 540, 1000, { size: 44, weight: 800, family: 'mono', color: MINT, align: 'center' });
  glass(ctx, 100, 1040, W - 200, 110, c3);
  text(ctx, '0.001 · 0.5 / sqrt(0.25) = 0.001', CX, 1112, { size: 44, weight: 800, family: 'mono', color: INK, align: 'center', alpha: c3 });
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  dial(ctx, CX, 480, 330, 1.0, { target: 1.0, t });
  readout(ctx, CX - 250, 880, 500, '1.00 kg', MINT);
  const p = clamp(env.cue('lock', 'Divide') / 0.8);
  glow(ctx, MINT, 30, () => text(ctx, 'ZERO START = BIAS', CX, 1090, { size: 62, weight: 900, color: INK, align: 'center', alpha: clamp(ph.local / 0.5) }));
  text(ctx, 'divide it out', CX, 1150, { size: 44, weight: 700, family: 'mono', color: MINT, align: 'center', alpha: p });
}

const SHOTS = { hook: shotHook, why: shotWhy, creep: shotCreep, bias: shotBias, fix: shotFix, adam: shotAdam, lock: shotLock };

export default defineVideo({
  id: 77,
  accent: 'emerald',
  posterBeat: 'fix',
  backdrop: false,
  draw(ctx, t, env) {
    bench(ctx, t);
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0 && ph.local < 0.25) { ctx.fillStyle = `rgba(230,255,248,${0.22 * (1 - ph.local / 0.25)})`; ctx.fillRect(0, 0, W, H); }
    vignette(ctx, 0.55);
    grain(ctx, t, 0.03);
  },
});
