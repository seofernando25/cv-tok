// Q64 · "The velvet rope" — format: velvet-rope. Rainy neon club exterior; the bouncer is the ReLU derivative.
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rr, text, label, glow, grain, vignette, rng } from '../lib/kit.js';

const CX = W / 2;
const MAG = '#ff3fb4';
const CYN = '#38e8ff';
const INK = '#fdf2ff';
const BRASS = '#e8c26a';

const RAIN = (() => { const r = rng(21); return Array.from({ length: 110 }, () => ({ x: r() * (W + 300), y: r() * H, v: 900 + r() * 700, l: 30 + r() * 40 })); })();
const FOOT = 1070;

function paintBg(ctx, t, flicker = 1) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0b0620'); g.addColorStop(0.5, '#180a33'); g.addColorStop(1, '#07030f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // facade
  ctx.fillStyle = '#120a2a'; ctx.fillRect(110, 360, 860, 640);
  ctx.strokeStyle = 'rgba(255,63,180,0.35)'; ctx.lineWidth = 3; ctx.strokeRect(110, 360, 860, 640);
  ctx.fillStyle = 'rgba(56,232,255,0.06)';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) if ((r + c) % 3) ctx.fillRect(150 + c * 135, 390 + r * 56, 90, 30);
  // door + inside glow
  const dg = ctx.createLinearGradient(0, 560, 0, 1000);
  dg.addColorStop(0, '#ff3fb4'); dg.addColorStop(1, '#5a1a8a');
  ctx.fillStyle = dg; ctx.globalAlpha = 0.9 * flicker; rr(ctx, 410, 560, 260, 440, 14); ctx.fill(); ctx.globalAlpha = 1;
  ctx.strokeStyle = BRASS; ctx.lineWidth = 8; rr(ctx, 410, 560, 260, 440, 14); ctx.stroke();
  const gl = ctx.createRadialGradient(CX, 800, 40, CX, 900, 700);
  gl.addColorStop(0, `rgba(255,63,180,${0.3 * flicker})`); gl.addColorStop(1, 'rgba(255,63,180,0)');
  ctx.fillStyle = gl; ctx.fillRect(0, 300, W, 1100);
  // wet pavement
  const pv = ctx.createLinearGradient(0, 1000, 0, H);
  pv.addColorStop(0, '#1b0f35'); pv.addColorStop(1, '#07030f');
  ctx.fillStyle = pv; ctx.fillRect(0, 1000, W, H - 1000);
  const rf = ctx.createLinearGradient(0, 1000, 0, 1400);
  rf.addColorStop(0, 'rgba(255,63,180,0.28)'); rf.addColorStop(1, 'rgba(255,63,180,0)');
  ctx.fillStyle = rf; ctx.fillRect(400, 1000, 280, 400);
  // neon sign
  const fl = 0.75 + 0.25 * Math.sin(t * 23) * (Math.sin(t * 3.1) > 0.9 ? 1 : 0.2);
  glow(ctx, MAG, 36, () => text(ctx, 'THE  RELU  CLUB', CX, 250, { size: 100, weight: 800, family: 'display', color: '#ffd5f1', align: 'center', alpha: clamp(fl * flicker) }));
  ctx.strokeStyle = CYN; ctx.lineWidth = 5; ctx.globalAlpha = 0.8;
  glow(ctx, CYN, 22, () => { rr(ctx, 130, 160, 820, 140, 70); ctx.stroke(); });
  ctx.globalAlpha = 1;
}

function rain(ctx, t) {
  ctx.save();
  ctx.strokeStyle = 'rgba(180,220,255,0.28)'; ctx.lineWidth = 2;
  ctx.beginPath();
  RAIN.forEach((d) => {
    const y = (d.y + t * d.v) % (H + 100) - 50;
    const x = d.x - y * 0.25 - 150;
    ctx.moveTo(x, y); ctx.lineTo(x - d.l * 0.25, y + d.l);
  });
  ctx.stroke();
  ctx.restore();
}

function posts(ctx, open = 0) {
  const ax = 300, bx = 780, y = 985;
  [ax, bx].forEach((x) => {
    ctx.fillStyle = BRASS; ctx.fillRect(x - 9, y - 10, 18, 100);
    ctx.beginPath(); ctx.arc(x, y - 14, 20, 0, 7); ctx.fill();
    ctx.fillStyle = '#7a5d1e'; ctx.fillRect(x - 36, y + 86, 72, 12);
  });
  ctx.save();
  ctx.strokeStyle = '#c4143c'; ctx.lineWidth = 14; ctx.lineCap = 'round';
  glow(ctx, '#ff2a55', 10, () => {
    ctx.beginPath(); ctx.moveTo(ax, y - 10);
    const ex = lerp(bx, bx - 90, open), ey = lerp(y - 10, y + 70, open);
    ctx.quadraticCurveTo((ax + ex) / 2, y + 56 + open * 40, ex, ey);
    ctx.stroke();
  });
  ctx.restore();
}

function person(ctx, x, y, str, { positive = true, alpha = 1, scale = 1, body = '#2b1a55', dim = false, size = 60 } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y); ctx.scale(scale, scale);
  const rim = positive ? CYN : MAG;
  ctx.fillStyle = body; rr(ctx, -44, -190, 88, 150, 34); ctx.fill();
  ctx.fillRect(-34, -50, 26, 50); ctx.fillRect(8, -50, 26, 50);
  ctx.beginPath(); ctx.arc(0, -226, 36, 0, 7); ctx.fill();
  ctx.strokeStyle = rim; ctx.lineWidth = 4; ctx.globalAlpha *= 0.9;
  ctx.beginPath(); ctx.arc(0, -226, 36, -2.4, -0.6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(42, -150); ctx.lineTo(42, -40); ctx.stroke();
  ctx.globalAlpha = alpha;
  // placard
  ctx.strokeStyle = '#6b5b8a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(60, -120); ctx.lineTo(60, -330); ctx.stroke();
  ctx.fillStyle = '#10062a'; rr(ctx, -60, -420, 240, 110, 14); ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = rim; ctx.stroke();
  glow(ctx, rim, 14, () => text(ctx, str, 60, -365, { size, weight: 800, family: 'mono', color: INK, align: 'center', baseline: 'middle' }));
  ctx.restore();
}

function bouncer(ctx, x, y, arm = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#05020c';
  rr(ctx, -80, -320, 160, 250, 50); ctx.fill();
  ctx.fillRect(-60, -80, 46, 80); ctx.fillRect(14, -80, 46, 80);
  ctx.beginPath(); ctx.arc(0, -370, 50, 0, 7); ctx.fill();
  ctx.strokeStyle = MAG; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, -370, 50, 2.5, 4.2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-80, -300); ctx.lineTo(-80, -100); ctx.stroke();
  // arm + clipboard
  ctx.save(); ctx.translate(-70, -250); ctx.rotate(lerp(0.9, 2.3, arm));
  ctx.fillStyle = '#05020c'; ctx.fillRect(0, -18, 130, 36); ctx.restore();
  ctx.fillStyle = '#1a0e3a'; ctx.strokeStyle = CYN; ctx.lineWidth = 4;
  rr(ctx, 40, -270, 96, 128, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = CYN; for (let i = 0; i < 4; i++) ctx.fillRect(54, -250 + i * 24, 66 - (i % 2) * 20, 5);
  ctx.restore();
}

function token(ctx, x, y, str, colour, a = 1, r = 40) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha *= a;
  glow(ctx, colour, 36, () => { ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); });
  text(ctx, str, x, y + 2, { size: 40, weight: 800, family: 'mono', color: '#12062a', align: 'center', baseline: 'middle' });
  ctx.restore();
}

function sparks(ctx, x, y, age, colour) {
  if (age < 0 || age > 1.2) return;
  const r = rng(5);
  ctx.save(); ctx.strokeStyle = colour; ctx.lineWidth = 4; ctx.globalAlpha = 1 - age / 1.2;
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI + r() * Math.PI, d = (30 + r() * 140) * easeOut(clamp(age / 0.9));
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * d * 0.5, y + Math.sin(a) * d * 0.5); ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); ctx.stroke();
  }
  ctx.restore();
}

function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  posts(ctx);
  bouncer(ctx, 880, FOOT, easeOut(clamp(ph.local / 0.5)));
  person(ctx, 90, FOOT, '+3', { positive: true });
  person(ctx, 340, FOOT, '+0.5', { positive: true, size: 54 });
  const x = lerp(-80, 560, easeOut(clamp(ph.local / 1.0)));
  const shake = ph.local > 1.1 ? Math.sin(ph.local * 70) * 6 * clamp(1 - (ph.local - 1.1) * 2) : 0;
  person(ctx, x + shake, FOOT + 0, '−2', { positive: false });
  if (ph.local > 1.1) text(ctx, '✕', CX, 790, { size: 130, weight: 800, family: 'display', color: '#ff2a55', align: 'center', alpha: clamp((ph.local - 1.1) * 4) });
}

function shotRule(ctx, t, env) {
  const ph = env.phase('rule');
  posts(ctx, clamp((ph.local - 1.0) / 0.4) * (1 - clamp((ph.local - 2.4) / 0.4)));
  bouncer(ctx, 880, FOOT, 0.5);
  glow(ctx, CYN, 18, () => text(ctx, 'ReLU(z) = max(0, z)', CX, 450, { size: 58, weight: 800, family: 'mono', color: INK, align: 'center', alpha: clamp(ph.local / 0.4) }));
  // +3 goes in
  const p1 = easeInOut(clamp((ph.local - 0.8) / 1.8));
  person(ctx, 200 + p1 * 340, FOOT - p1 * 210, '+3', { scale: 1 - p1 * 0.55, alpha: 1 - clamp((p1 - 0.8) * 5) });
  // −2 → 0
  const cue = env.cue('rule', 'negative');
  const turn = clamp(cue / 0.3);
  person(ctx, 560, FOOT, turn > 0.5 ? '0' : '−2', { positive: turn > 0.5 ? false : false, alpha: 0.6 + 0.4 * (1 - turn) });
  const pass = env.cue('rule', 'positive');
  if (pass > 0) text(ctx, '→ same', 200, 560, { size: 50, weight: 800, family: 'mono', color: CYN, align: 'center', alpha: clamp(pass / 0.3) * (1 - clamp((ph.local - 2.6) * 2)) });
}

function shotOpen(ctx, t, env) {
  const ph = env.phase('open');
  posts(ctx, 0.9);
  bouncer(ctx, 880, FOOT, 0.1);
  const px = 540;
  const entered = easeInOut(clamp((ph.local - 0.2) / 1.0));
  person(ctx, px - 250 + 250 * clamp(ph.local / 0.6), FOOT, '7', { positive: true, alpha: 1 - entered * 0.7, scale: 1 - entered * 0.3 });
  glow(ctx, CYN, 14, () => text(ctx, 'da/dz = 1', CX, 470, { size: 64, weight: 800, family: 'mono', color: INK, align: 'center', alpha: clamp((env.cue('open', 'slope') + 0.2) / 0.4) }));
  // gradient token travels back: door -> person -> weights
  const g = easeInOut(clamp((env.cue('open', 'gradient') + 0.3) / 2.0));
  const gx = lerp(CX, 200, g), gy = lerp(720, FOOT + 40, easeOut(g));
  const goes = clamp(env.cue('open', 'gradient') + 0.3);
  if (goes > 0) {
    ctx.save(); ctx.strokeStyle = CYN; ctx.globalAlpha = 0.45; ctx.lineWidth = 8; ctx.setLineDash([24, 14]); ctx.lineDashOffset = -t * 70;
    ctx.beginPath(); ctx.moveTo(CX, 720); ctx.lineTo(gx, gy); ctx.stroke(); ctx.restore();
    token(ctx, gx, gy, 'g', CYN, 1);
    text(ctx, 'unchanged', CX, 1165, { size: 52, weight: 800, family: 'display', color: CYN, align: 'center', alpha: g });
  }
  label(ctx, 'w', 200, FOOT + 110, { align: 'center', color: BRASS, size: 40, alpha: 0.9 });
}

function shotRefused(ctx, t, env) {
  const ph = env.phase('refused');
  posts(ctx, 0);
  bouncer(ctx, 880, FOOT, 0.9);
  person(ctx, 560, FOOT, '−2', { positive: false });
  glow(ctx, MAG, 14, () => text(ctx, 'da/dz = 0', CX, 470, { size: 64, weight: 800, family: 'mono', color: INK, align: 'center', alpha: clamp((env.cue('refused', 'slope') + 0.2) / 0.4) }));
  const c = env.cue('refused', 'gradient');
  const g = easeOut(clamp((c + 0.2) / 1.1));
  const tx = CX, ty = lerp(720, 950, g);
  if (c > -0.2) {
    token(ctx, tx, ty, 'g', CYN, c < 1.3 ? 1 : 0);
    if (c >= 0.9) {
      const age = c - 0.9;
      sparks(ctx, CX, 955, age, MAG);
      text(ctx, '× 0 = 0', CX, 880, { size: 80, weight: 800, family: 'mono', color: MAG, align: 'center', alpha: clamp(age * 3) });
    }
  }
  label(ctx, 'w', 200, FOOT + 110, { align: 'center', color: '#6a5a85', size: 40 });
  text(ctx, 'NOT TONIGHT', CX, 1165, { size: 76, weight: 800, family: 'display', color: '#ff2a55', align: 'center', alpha: clamp((env.cue('refused', 'rope') + 0.2) / 0.4) });
}

function shotDead(ctx, t, env) {
  const ph = env.phase('dead');
  posts(ctx, 0);
  bouncer(ctx, 880, FOOT, 0.9);
  person(ctx, 540, FOOT, '−2', { positive: false });
  // weight box, dim
  const k = easeOutBack(clamp(ph.local / 0.5));
  ctx.save(); ctx.translate(200, 700); ctx.scale(k, k);
  ctx.fillStyle = '#1a1030'; rr(ctx, -160, -90, 320, 190, 22); ctx.fill();
  ctx.strokeStyle = '#6a5a85'; ctx.lineWidth = 5; ctx.stroke();
  text(ctx, 'w', 0, -34, { size: 90, weight: 800, family: 'display', color: '#6a5a85', align: 'center', baseline: 'middle' });
  text(ctx, 'dL/dw = 0', 0, 48, { size: 42, weight: 800, family: 'mono', color: MAG, align: 'center', baseline: 'middle' });
  ctx.restore();
  const z = clamp(env.cue('dead', 'nothing') + 0.1);
  text(ctx, 'zzz', 200, 560 - Math.sin(t * 2) * 8, { size: 70, weight: 800, family: 'display', color: '#8f7fb0', align: 'center', alpha: clamp((ph.local - 1.4) / 0.6) });
  text(ctx, 'learns nothing tonight', CX, 1165, { size: 56, weight: 800, family: 'display', color: INK, align: 'center', alpha: clamp((env.cue('dead', 'learns') + 0.2) / 0.5) });
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  const a = easeOutBack(clamp(ph.local / 0.5));
  const b = easeOutBack(clamp((env.cue('lock', 'blame') + 0.4) / 0.5));
  ctx.save(); ctx.translate(CX, 470); ctx.scale(a, a);
  glow(ctx, CYN, 34, () => text(ctx, 'NO PASS', 0, 0, { size: 150, weight: 800, family: 'display', color: '#dffbff', align: 'center', baseline: 'middle' }));
  text(ctx, 'FORWARD', 0, 120, { size: 100, weight: 800, family: 'display', color: CYN, align: 'center', baseline: 'middle' });
  ctx.restore();
  ctx.save(); ctx.translate(CX, 820); ctx.scale(clamp(b, 0, 1.1), clamp(b, 0, 1.1)); ctx.globalAlpha = clamp(b);
  glow(ctx, MAG, 34, () => text(ctx, 'NO BLAME', 0, 0, { size: 140, weight: 800, family: 'display', color: '#ffe0f4', align: 'center', baseline: 'middle' }));
  text(ctx, 'BACK', 0, 110, { size: 100, weight: 800, family: 'display', color: MAG, align: 'center', baseline: 'middle' });
  ctx.restore();
}

const SHOTS = { hook: shotHook, rule: shotRule, open: shotOpen, refused: shotRefused, dead: shotDead, lock: shotLock };

export default defineVideo({
  id: 64,
  accent: 'pink',
  backdrop: false,
  draw(ctx, t, env) {
    paintBg(ctx, t, env.key === 'lock' ? 0.7 : 1);
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    rain(ctx, t);
    vignette(ctx, 0.6);
    grain(ctx, t, 0.05);
  },
});
