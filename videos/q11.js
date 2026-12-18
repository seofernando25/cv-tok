// Q11 · "The Violin Problem" — format: podcast-clip (two mic cards, live waveforms, ep. bar).
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  bigType, label, glass, glow, neonPath, particles, grain, vignette, transition, rr, text, waveform, withAlpha,
} from '../lib/kit.js';

const CX = W / 2;
const HOSTC = NEON.amber;
const GUESTC = NEON.teal;

function chrome(ctx, t, env) {
  // episode bar
  rr(ctx, 60, 112, W - 120, 74, 37);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fill();
  ctx.fillStyle = NEON.rose;
  ctx.beginPath();
  ctx.arc(110, 149, 11 + Math.sin(t * 5) * 2, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, 'rec', 138, 160, { size: 26, color: NEON.rose });
  label(ctx, 'ep 112 · the loud loss', CX + 60, 160, { align: 'center', size: 28, color: DARK.inkSoft, spacing: 3 });
  const mm = Math.floor(env.t / 60), ss = Math.floor(env.t % 60);
  label(ctx, `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`, W - 100, 160, { align: 'right', size: 28, color: DARK.dim });
  // mic cards
  [['HOST', 'ACHIRD', 90, HOSTC], ['GUEST', 'SADALTAGER', 560, GUESTC]].forEach(([who, name, x, col]) => {
    const on = env.speaker === who;
    glass(ctx, x, 214, 430, 190, { r: 30, accent: on ? (who === 'HOST' ? 'amber' : 'teal') : null, rim: on ? 1 : 0, alpha: on ? 1 : 0.7 });
    ctx.fillStyle = withAlpha(col, on ? 0.95 : 0.3);
    ctx.beginPath();
    ctx.arc(x + 70, 289, 38, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, who[0], x + 70, 303, { size: 44, weight: 800, family: 'display', color: '#0b0d14', align: 'center' });
    label(ctx, who, x + 126, 280, { size: 28, color: on ? col : DARK.dim });
    label(ctx, name, x + 126, 318, { size: 20, color: DARK.faint, spacing: 3 });
    waveform(ctx, t + (who === 'HOST' ? 0 : 3), { x: x + 30, y: 336, w: 370, h: 52, colour: col, bars: 30, level: on ? 1 : 0.06, seed: who === 'HOST' ? 5 : 9 });
  });
}

/** vertical VU meter */
function vu(ctx, x, y, w, h, level, col, name, big = false) {
  rr(ctx, x, y, w, h, 20);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fill();
  const segs = 16;
  const sh = (h - 24) / segs;
  const on = Math.round(clamp(level) * segs);
  for (let i = 0; i < segs; i++) {
    const lit = i < on;
    const hot = i > segs * 0.75;
    rr(ctx, x + 12, y + h - 12 - (i + 1) * sh + 3, w - 24, sh - 6, 6);
    ctx.fillStyle = lit ? (hot ? NEON.rose : col) : 'rgba(255,255,255,0.05)';
    ctx.fill();
  }
  label(ctx, name, x + w / 2, y + h + 48, { align: 'center', color: col, size: big ? 32 : 28 });
}

function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  const k = easeOut(clamp(ph.local / 0.5));
  // two lanes: CLS loud, BOX nearly flat
  [['cls loss', NEON.rose, 640, 1.0], ['box loss', HOSTC, 900, 0.035]].forEach(([n, col, y, lvl], i) => {
    glass(ctx, 70, y - 130, W - 140, 250, { accent: i ? 'amber' : 'rose', rim: 0.5, alpha: k });
    label(ctx, n, 110, y - 80, { color: col, size: 28 });
    waveform(ctx, t * 1.2 + i * 2, { x: 110, y: y - 56, w: W - 220, h: 150, colour: col, bars: 52, level: lvl * k, seed: 11 + i });
  });
  const c = clamp(env.cue('hook', 'whispering') / 0.5);
  if (c > 0) {
    glow(ctx, HOSTC, 24, () => text(ctx, 'can you hear it?', CX, 1090, { size: 56, weight: 700, family: 'display', color: HOSTC, align: 'center', alpha: c }));
  }
}

function shotSetup(ctx, t, env) {
  const ph = env.phase('setup');
  const a = clamp(ph.local / 0.5);
  label(ctx, 'assignment 3 · multi-task loss', CX, 540, { align: 'center', color: NEON.amber, alpha: a });
  const parts = [['L', 170, DARK.ink, 150], ['=', 260, DARK.dim, 120], ['L', 360, NEON.rose, 150], ['+', 470, DARK.dim, 120], ['λ', 570, NEON.amber, 170], ['·', 650, DARK.dim, 120], ['L', 750, NEON.sky, 150]];
  const subs = [['total', 205], null, ['cls', 395], null, null, null, ['box', 785]];
  parts.forEach(([s, x, col, size], i) => {
    const lam = i === 4;
    const kk = lam ? 1 + 0.18 * clamp(Math.sin(clamp(env.cue('setup', 'lambda') / 0.8) * Math.PI)) : 1;
    ctx.save();
    ctx.translate(x + 40, 850);
    ctx.scale(kk, kk);
    glow(ctx, col, lam ? 40 : 16, () => text(ctx, s, 0, 0, { size, weight: 800, family: 'display', color: col, align: 'center', alpha: easeOut(clamp(ph.local * 3 - i * 0.2)) }));
    ctx.restore();
    if (subs[i]) text(ctx, subs[i][0], x + 40 + 52, 890, { size: 44, weight: 700, family: 'mono', color: col, alpha: a, align: 'center' });
  });
  const q = clamp(env.cue('setup', 'why') / 0.5);
  if (q > 0) {
    ctx.save();
    ctx.translate(570 + 40, 650);
    ctx.scale(easeOutBack(q), easeOutBack(q));
    glow(ctx, NEON.amber, 30, () => text(ctx, '?', 0, 0, { size: 150, weight: 800, family: 'display', color: NEON.amber, align: 'center' }));
    ctx.restore();
  }
}

function shotBand(ctx, t, env) {
  const ph = env.phase('band');
  const dr = clamp(env.cue('band', 'drummer') / 0.4);
  const vi = clamp(env.cue('band', 'violinist') / 0.4);
  const bounceD = 0.8 + 0.2 * Math.abs(Math.sin(t * 7));
  const bounceV = 0.14 + 0.05 * Math.abs(Math.sin(t * 4.3));
  vu(ctx, 170, 470, 190, 560, dr * bounceD, NEON.rose, 'drummer', true);
  vu(ctx, 720, 470, 190, 560, vi * bounceV, HOSTC, 'violinist', true);
  // the mic in the middle
  const pulse = 1 + 0.04 * Math.sin(t * 6);
  ctx.save();
  ctx.translate(CX, 740);
  ctx.scale(pulse, pulse);
  glow(ctx, NEON.sky, 30, () => {
    rr(ctx, -42, -110, 84, 150, 42);
    ctx.fillStyle = '#e9eef7';
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#e9eef7';
    ctx.beginPath();
    ctx.arc(0, -10, 80, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 70); ctx.lineTo(0, 130); ctx.moveTo(-50, 130); ctx.lineTo(50, 130);
    ctx.stroke();
  });
  ctx.restore();
  const r = clamp(env.cue('band', 'recording') / 0.5);
  if (r > 0) {
    ctx.save();
    ctx.globalAlpha = r;
    label(ctx, 'the recording', CX, 1110, { align: 'center', color: NEON.sky, size: 26 });
    ctx.restore();
  }
}

function shotNumbers(ctx, t, env) {
  const ph = env.phase('numbers');
  const g1 = easeOut(clamp(env.cue('numbers', 'drummer') / 0.9));
  const g2 = easeOut(clamp(env.cue('numbers', 'violin') / 0.7));
  const x0 = 110, bw = 860;
  // cross entropy bar
  label(ctx, 'cross-entropy · 43 classes · untrained', x0, 520, { color: NEON.rose, size: 26 });
  rr(ctx, x0, 550, bw, 90, 20);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fill();
  rr(ctx, x0, 550, Math.max(20, bw * g1), 90, 20);
  ctx.fillStyle = NEON.rose;
  glow(ctx, NEON.rose, 24, () => ctx.fill());
  text(ctx, (3.76 * g1).toFixed(2), x0 + 28, 618, { size: 62, weight: 800, family: 'mono', color: '#0b0d14' });
  const ln = clamp(env.cue('numbers', 'natural') / 0.5);
  text(ctx, '= ln 43', x0 + bw, 700, { size: 52, weight: 700, family: 'mono', color: NEON.rose, align: 'right', alpha: ln });
  // box bar
  label(ctx, 'box residual · normalized', x0, 820, { color: HOSTC, size: 26 });
  rr(ctx, x0, 850, bw, 90, 20);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fill();
  rr(ctx, x0, 850, Math.max(8, bw * (0.01 / 3.76) * 40 * 0 + 8 * g2), 90, 4);
  ctx.fillStyle = HOSTC;
  glow(ctx, HOSTC, 24, () => ctx.fill());
  text(ctx, `≈ ${(0.01 * g2).toFixed(2)}`, x0 + 60, 918, { size: 62, weight: 800, family: 'mono', color: HOSTC, alpha: g2 });
  const ratio = clamp(env.cue('numbers', 'around') / 0.6);
  if (ratio > 0) {
    glass(ctx, CX - 340, 1010, 680, 100, { accent: 'amber', alpha: ratio });
    text(ctx, 'hundreds of times quieter', CX, 1080, { size: 44, weight: 800, family: 'display', color: DARK.ink, align: 'center', alpha: ratio });
  }
}

/** smooth L1 curve drawn in a panel. zoom focuses on [0,0.3]. */
function plotSmooth(ctx, { x, y, w, h, xmax, ymax, p = 1, col = NEON.violet }) {
  glass(ctx, x - 40, y - 60, w + 80, h + 130, { r: 28 });
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x, y + h); ctx.lineTo(x + w, y + h);
  ctx.stroke();
  const f = (r) => (Math.abs(r) < 1 ? 0.5 * r * r : Math.abs(r) - 0.5);
  const pts = [];
  for (let i = 0; i <= 60; i++) {
    const r = (i / 60) * xmax;
    pts.push([x + (r / xmax) * w, y + h - clamp(f(r) / ymax, 0, 1.02) * h]);
  }
  neonPath(ctx, pts, { colour: col, width: 8, p });
  return { X: (r) => x + (r / xmax) * w, Y: (v) => y + h - (v / ymax) * h, f };
}

function shotPushback(ctx, t, env) {
  const ph = env.phase('pushback');
  const p = easeOut(clamp(ph.local / 1.5));
  const pl = plotSmooth(ctx, { x: 190, y: 560, w: 700, h: 400, xmax: 3, ymax: 2.5, p });
  label(ctx, 'smooth l1', CX, 1060, { align: 'center', color: NEON.violet, size: 30 });
  const s = clamp(env.cue('pushback', 'scale') / 0.4);
  if (s > 0) {
    ctx.save();
    ctx.translate(CX, 480);
    ctx.scale(easeOutBack(s), easeOutBack(s));
    glass(ctx, -250, -50, 500, 100, { accent: 'amber' });
    text(ctx, "isn't that scaled?", 0, 18, { size: 44, weight: 700, family: 'body', color: HOSTC, align: 'center' });
    ctx.restore();
  }
}

function shotSmooth(ctx, t, env) {
  const ph = env.phase('smooth');
  const zoom = easeInOut(clamp((ph.local - 0.4) / 1.4));
  const xmax = lerp(3, 0.3, zoom);
  const ymax = lerp(2.5, 0.045, zoom);
  const pl = plotSmooth(ctx, { x: 190, y: 540, w: 700, h: 420, xmax, ymax, p: 1 });
  label(ctx, zoom > 0.5 ? 'zoomed in on 0 to 0.3' : 'smooth l1', CX, 1060, { align: 'center', color: NEON.violet, size: 30 });
  const c = clamp(env.cue('smooth', 'point') / 0.5);
  if (c > 0 && zoom > 0.9) {
    const px = pl.X(0.1), py = pl.Y(0.005);
    ctx.save();
    ctx.strokeStyle = HOSTC;
    ctx.setLineDash([10, 10]);
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(px, 960); ctx.lineTo(px, py); ctx.lineTo(190, py); ctx.stroke();
    ctx.restore();
    glow(ctx, HOSTC, 30, () => { ctx.fillStyle = HOSTC; ctx.beginPath(); ctx.arc(px, py, 16 * easeOutBack(c), 0, 7); ctx.fill(); });
    text(ctx, 'off by 0.1 → 0.005', 540, 880, { size: 44, weight: 800, family: 'mono', color: HOSTC, align: 'center', alpha: c });
  }
  const sq = clamp(env.cue('smooth', 'squared') / 0.4);
  if (sq > 0) text(ctx, '½ r²', 330, 640, { size: 80, weight: 800, family: 'display', color: NEON.violet, alpha: sq * (1 - zoom * 0.0) });
}

function shotGrad(ctx, t, env) {
  const ph = env.phase('grad');
  const flow = (t * 0.8) % 1;
  const bb = { x: CX - 230, y: 820, w: 460, h: 150 };
  glass(ctx, bb.x, bb.y, bb.w, bb.h, { accent: 'sky', rim: 0.6 });
  label(ctx, 'shared backbone', CX, bb.y + 88, { align: 'center', color: NEON.sky, size: 30 });
  const heads = [['cls head', 250, NEON.rose, 34], ['box head', 830, HOSTC, 4]];
  heads.forEach(([n, hx, col, wd], i) => {
    const k = easeOutBack(clamp((ph.local - i * 0.3) / 0.5));
    ctx.save();
    ctx.globalAlpha = clamp(k);
    glass(ctx, hx - 150, 470, 300, 130, { accent: i ? 'amber' : 'rose', rim: 0.5 });
    label(ctx, n, hx, 545, { align: 'center', color: col, size: 28 });
    ctx.restore();
    const a = [hx, 600], b = [CX + (i ? 100 : -100), 820];
    const prog = easeOut(clamp((ph.local - 0.4 - i * 0.3) / 0.8));
    neonPath(ctx, [a, [hx, 700], b], { colour: col, width: wd, p: prog, blur: i ? 6 : 26 });
    // moving gradient dots (travelling toward the backbone)
    for (let d = 0; d < 3; d++) {
      const f = (flow + d / 3) % 1;
      const px = lerp(a[0], b[0], f), py = lerp(a[1], b[1], f);
      if (prog > 0.95) { ctx.fillStyle = col; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(px, py, i ? 4 : 14, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    }
  });
  const sum = clamp(env.cue('grad', 'add') / 0.5);
  if (sum > 0) {
    glow(ctx, NEON.rose, 30, () => text(ctx, 'sum → loud head steers', CX, 1090, { size: 46, weight: 800, family: 'display', color: DARK.ink, align: 'center', alpha: sum }));
  }
  label(ctx, 'big gradients', 250, 1030 - 10, { align: 'center', color: NEON.rose, size: 24, alpha: clamp(ph.local) });
  label(ctx, 'tiny gradients', 830, 1030 - 10, { align: 'center', color: HOSTC, size: 24, alpha: clamp(ph.local) });
}

function knob(ctx, x, y, r, angle, col) {
  glow(ctx, col, 36, () => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = '#1b1e2c'; ctx.fill();
    ctx.lineWidth = 8; ctx.strokeStyle = col; ctx.stroke();
  });
  for (let i = 0; i <= 10; i++) {
    const a = lerp(-2.4, 2.4, i / 10) - Math.PI / 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (r + 20), y + Math.sin(a) * (r + 20)); ctx.lineTo(x + Math.cos(a) * (r + 40), y + Math.sin(a) * (r + 40)); ctx.stroke();
  }
  const a = angle - Math.PI / 2;
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 12; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.25, y + Math.sin(a) * r * 0.25); ctx.lineTo(x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85); ctx.stroke();
}

function shotKnob(ctx, t, env) {
  const ph = env.phase('knob');
  const turn = easeInOut(clamp(ph.local / 1.4));
  knob(ctx, CX, 780, 200, lerp(-2.2, 1.4, turn), HOSTC);
  text(ctx, 'λ', CX, 1110, { size: 100, weight: 800, family: 'display', color: HOSTC, align: 'center' });
}

function shotKnob2(ctx, t, env) {
  const ph = env.phase('knob2');
  const turn = easeInOut(clamp(ph.local / 1.0));
  vu(ctx, 200, 480, 180, 460, 0.82 * (0.9 + 0.1 * Math.abs(Math.sin(t * 7))), NEON.rose, 'cls', false);
  vu(ctx, 700, 480, 180, 460, lerp(0.1, 0.78, turn) * (0.92 + 0.08 * Math.abs(Math.sin(t * 5))), HOSTC, 'box x lambda', false);
  knob(ctx, CX, 640, 90, lerp(-2.2, 1.0, turn), HOSTC);
  const c1 = clamp(env.cue('knob2', 'twenty') / 0.4);
  if (c1 > 0) {
    glass(ctx, 100, 1010, 400, 100, { accent: 'amber', alpha: c1 });
    text(ctx, 'λ = 20', 300, 1080, { size: 56, weight: 800, family: 'mono', color: HOSTC, align: 'center', alpha: c1 });
  }
  const c2 = clamp(env.cue('knob2', 'sigmoid') / 0.4);
  if (c2 > 0) {
    glass(ctx, 560, 1010, 420, 100, { accent: 'teal', alpha: c2 });
    text(ctx, 'sigmoid → [0, 1]', 770, 1080, { size: 44, weight: 800, family: 'mono', color: GUESTC, align: 'center', alpha: c2 });
  }
}

function shotClose(ctx, t, env) {
  const ph = env.phase('close');
  bigType(ctx, 'BALANCE', CX, 640, { size: 150, p: clamp(ph.local / 0.5), glowColor: NEON.amber, glowBlur: 30 });
  bigType(ctx, 'THE MIX.', CX, 800, { size: 150, p: clamp((ph.local - 0.3) / 0.5), glowColor: NEON.amber, glowBlur: 30, color: NEON.amber });
  waveform(ctx, t, { x: 160, y: 900, w: 760, h: 120, colour: NEON.teal, bars: 44, level: clamp(ph.local) });
}

const SHOTS = { hook: shotHook, setup: shotSetup, band: shotBand, numbers: shotNumbers, pushback: shotPushback, smooth: shotSmooth, grad: shotGrad, knob: shotKnob, knob2: shotKnob2, close: shotClose };

export default defineVideo({
  id: 11,
  accent: 'amber',
  backdrop: { style: 'dots', glow: 0.5, glowAt: [W * 0.5, H * 0.35] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 30, colour: NEON.amber, alpha: 0.18, speed: 10, size: 2.5 });
    chrome(ctx, t, env);
    (SHOTS[env.key] || shotClose)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.2) * 0.5, { kind: 'flash', colour: '#fff3d0' });
    vignette(ctx, 0.6);
    grain(ctx, t, 0.05);
  },
});
