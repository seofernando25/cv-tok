// Q65 · "Go, no-go: one neuron" — format: mission-control. Green-phosphor CRT consoles, GO/NO-GO callouts, mission clock.
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rr, text, label, glow, grain, vignette, waveform, counter } from '../lib/kit.js';

const CX = W / 2;
const GRN = '#5dff9a';
const AMB = '#ffb347';
const RED = '#ff4a4a';
const DIMG = '#2f7a4d';
const SCR = '#031109';

const ROWS = [
  { tag: 'FWD', eq: 'z = w·x + b = 3·2 + 1', val: '7', col: GRN },
  { tag: 'FWD', eq: 'a = ReLU(z) = ReLU(7)', val: '7', col: GRN },
  { tag: 'FWD', eq: 'L = (a − y)² = (7−10)²', val: '9', col: AMB },
  { tag: 'BWD', eq: 'dL/da = 2(a − y) = 2(−3)', val: '−6', col: AMB },
  { tag: 'BWD', eq: 'da/dz = 1 (z>0) → dL/dz', val: '−6', col: AMB },
  { tag: 'BWD', eq: 'dL/dw = dL/dz · x = −6·2', val: '−12', col: RED },
  { tag: 'BWD', eq: 'dL/db = dL/dz · 1', val: '−6', col: AMB },
  { tag: 'BWD', eq: 'dL/dx = dL/dz · w = −6·3', val: '−18', col: RED },
];
const RY = (i) => 340 + i * 106;

function paintBg(ctx, t) {
  ctx.fillStyle = '#010503'; ctx.fillRect(0, 0, W, H);
  // CRT screen
  const g = ctx.createRadialGradient(CX, 640, 100, CX, 700, 1100);
  g.addColorStop(0, '#07341c'); g.addColorStop(0.6, SCR); g.addColorStop(1, '#010503');
  ctx.fillStyle = g; rr(ctx, 30, 90, W - 60, 1130, 70); ctx.fill();
  ctx.strokeStyle = '#143d27'; ctx.lineWidth = 10; ctx.stroke();
  ctx.save();
  rr(ctx, 30, 90, W - 60, 1130, 70); ctx.clip();
  ctx.fillStyle = 'rgba(93,255,154,0.05)';
  for (let y = 94; y < 1220; y += 6) ctx.fillRect(30, y, W - 60, 2);
  const sy = ((t * 180) % 1300) + 40;
  const sg = ctx.createLinearGradient(0, sy - 200, 0, sy);
  sg.addColorStop(0, 'rgba(93,255,154,0)'); sg.addColorStop(1, 'rgba(93,255,154,0.07)');
  ctx.fillStyle = sg; ctx.fillRect(30, sy - 200, W - 60, 200);
  ctx.restore();
}

function header(ctx, t, env, clockText, status, statusCol) {
  glow(ctx, GRN, 18, () => text(ctx, clockText, 90, 245, { size: 96, weight: 800, family: 'mono', color: GRN }));
  label(ctx, 'MISSION CLOCK', 90, 150, { color: DIMG, size: 28 });
  const sp = env.speaker || '';
  label(ctx, status, W - 90, 150, { align: 'right', color: statusCol, size: 30 });
  waveform(ctx, t, { x: 600, y: 180, w: 380, h: 80, colour: statusCol, bars: 26, level: 0.8, seed: String(sp).length + 3 });
}

function light(ctx, x, y, colour, on, t) {
  ctx.save();
  ctx.fillStyle = on ? colour : '#10281a';
  if (on) { ctx.shadowColor = colour; ctx.shadowBlur = 26; }
  ctx.beginPath(); ctx.arc(x, y, 18, 0, 7); ctx.fill();
  ctx.restore();
}

function row(ctx, t, i, k, hotAlpha = 1) {
  const r = ROWS[i];
  if (k <= 0) return;
  const y = RY(i);
  const slide = easeOut(clamp(k));
  ctx.save();
  ctx.globalAlpha *= clamp(k * 2) * hotAlpha;
  ctx.translate((1 - slide) * -80, 0);
  ctx.fillStyle = 'rgba(93,255,154,0.07)'; rr(ctx, 70, y - 42, W - 140, 90, 14); ctx.fill();
  ctx.strokeStyle = r.col; ctx.lineWidth = 2; ctx.globalAlpha *= 0.5; ctx.stroke(); ctx.globalAlpha = clamp(k * 2) * hotAlpha;
  light(ctx, 112, y + 3, r.col, k > 0.4, t);
  text(ctx, r.tag, 150, y + 14, { size: 30, weight: 800, family: 'mono', color: DIMG });
  text(ctx, r.eq, 235, y + 14, { size: 36, weight: 700, family: 'mono', color: '#c8ffe0', maxWidth: 560 });
  glow(ctx, r.col, 20, () => text(ctx, r.val, W - 100, y + 18, { size: 60, weight: 800, family: 'mono', color: r.col, align: 'right' }));
  ctx.restore();
}

function callout(ctx, t, str, k, colour = GRN) {
  if (k <= 0) return;
  ctx.save();
  ctx.translate(CX, 1150); ctx.scale(lerp(1.5, 1, easeOut(clamp(k * 2))), lerp(1.5, 1, easeOut(clamp(k * 2))));
  ctx.globalAlpha = clamp(k * 3) * (1 - clamp((k - 2.2) * 2));
  glow(ctx, colour, 24, () => text(ctx, str, 0, 0, { size: 52, weight: 800, family: 'mono', color: colour, align: 'center', baseline: 'middle' }));
  ctx.restore();
}

function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  header(ctx, t, env, 'T−00:07', 'ALL STATIONS', AMB);
  const tiles = [['PREDICTION', '7', GRN, 0.3], ['TARGET', '10', AMB, 1.2], ['LOSS', '9', RED, 2.1]];
  tiles.forEach(([name, v, c, at], i) => {
    const k = easeOutBack(clamp((ph.local - at) / 0.4));
    if (k <= 0) return;
    const y = 400 + i * 230;
    ctx.save(); ctx.translate(CX, y); ctx.scale(k, k);
    ctx.fillStyle = 'rgba(93,255,154,0.06)'; rr(ctx, -430, -90, 860, 180, 20); ctx.fill();
    ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.stroke();
    text(ctx, name, -390, 14, { size: 44, weight: 700, family: 'mono', color: '#a8ffc9' });
    glow(ctx, c, 30, () => text(ctx, v, 390, 30, { size: 150, weight: 800, family: 'mono', color: c, align: 'right', baseline: 'middle' }));
    ctx.restore();
  });
  const blink = Math.sin(t * 9) > 0 ? 1 : 0.25;
  glow(ctx, AMB, 20, () => text(ctx, 'GO / NO-GO ?', CX, 1130, { size: 70, weight: 800, family: 'mono', color: AMB, align: 'center', alpha: clamp((ph.local - 2.4) * 2) * blink }));
}

function shotForward(ctx, t, env) {
  const ph = env.phase('forward');
  const sec = Math.max(0, 3 - ph.local * 0.7);
  header(ctx, t, env, `T−00:0${Math.ceil(sec)}`, 'FORWARD SEQUENCE', GRN);
  [0.06, 0.34, 0.62].forEach((at, i) => row(ctx, t, i, (ph.p - at) / 0.1));
  callout(ctx, t, ph.p < 0.3 ? '' : ph.p < 0.58 ? 'GO' : ph.p < 0.84 ? 'GO' : 'LOSS 9 · LOGGED', clamp((ph.p % 0.28) * 6) + 0.1, ph.p > 0.84 ? AMB : GRN);
}

function shotBack1(ctx, t, env) {
  const ph = env.phase('back1');
  header(ctx, t, env, 'T+00:01', 'POST-FLIGHT ANALYSIS', AMB);
  [0, 1, 2].forEach((i) => row(ctx, t, i, 1, 0.35));
  [0.1, 0.5].forEach((at, n) => row(ctx, t, 3 + n, (ph.p - at) / 0.12));
  if (ph.p > 0.5) {
    ctx.save(); ctx.strokeStyle = AMB; ctx.globalAlpha = 0.9; ctx.lineWidth = 5; ctx.setLineDash([16, 10]); ctx.lineDashOffset = -t * 40;
    ctx.beginPath(); ctx.moveTo(60, RY(5) - 20); ctx.lineTo(60, RY(3) + 20); ctx.stroke(); ctx.restore();
    glow(ctx, AMB, 18, () => text(ctx, '▲ gradient flows backward', CX, 1010, { size: 40, weight: 700, family: 'mono', color: AMB, align: 'center', alpha: clamp((ph.p - 0.5) * 4) }));
  }
}

function shotBack2(ctx, t, env) {
  const ph = env.phase('back2');
  header(ctx, t, env, 'T+00:05', 'POST-FLIGHT ANALYSIS', AMB);
  [0, 1, 2, 3, 4].forEach((i) => row(ctx, t, i, 1, 0.3));
  [0.08, 0.38, 0.64].forEach((at, n) => row(ctx, t, 5 + n, (ph.p - at) / 0.1));
  const flash = (at) => 1 - clamp((ph.p - at) / 0.12);
  [[0.08, RED], [0.38, AMB], [0.64, RED]].forEach(([at, c]) => {
    if (ph.p > at && ph.p < at + 0.12) { ctx.save(); ctx.globalAlpha = 0.18 * flash(at); ctx.fillStyle = c; ctx.fillRect(30, 90, W - 60, 1130); ctx.restore(); }
  });
}

const PX = (w) => 130 + ((w - 2) / 3) * 800;
const PY = (L) => 980 - (L / 25) * 540;
const LOSS = (w) => (2 * w - 9) ** 2;
function plot(ctx, t, upto = 1) {
  ctx.save();
  ctx.strokeStyle = 'rgba(93,255,154,0.18)'; ctx.lineWidth = 2;
  for (let w = 2; w <= 5; w += 0.5) { ctx.beginPath(); ctx.moveTo(PX(w), 420); ctx.lineTo(PX(w), 990); ctx.stroke(); }
  for (let L = 0; L <= 25; L += 5) { ctx.beginPath(); ctx.moveTo(110, PY(L)); ctx.lineTo(950, PY(L)); ctx.stroke(); }
  ctx.restore();
  ctx.save(); ctx.strokeStyle = GRN; ctx.lineWidth = 8; ctx.lineCap = 'round';
  glow(ctx, GRN, 20, () => {
    ctx.beginPath();
    const n = Math.round(90 * upto);
    for (let i = 0; i <= n; i++) { const w = 2 + (i / 90) * 3; const x = PX(w), y = PY(LOSS(w)); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
  });
  ctx.restore();
  text(ctx, 'w', 950, 1030, { size: 36, weight: 700, family: 'mono', color: DIMG });
  text(ctx, 'L', 100, 440, { size: 36, weight: 700, family: 'mono', color: DIMG });
  [2, 3, 4, 5].forEach((w) => text(ctx, String(w), PX(w), 1030, { size: 32, weight: 700, family: 'mono', color: DIMG, align: 'center' }));
}

function shotCheck(ctx, t, env) {
  const ph = env.phase('check');
  header(ctx, t, env, 'T+00:09', 'VERIFICATION BURN', AMB);
  plot(ctx, t, easeOut(clamp(ph.local / 1.0)));
  const a = clamp((ph.local - 0.9) / 0.4);
  const bk = easeOutBack(clamp(env.cue('check', 'three') / 0.4));
  // tangent at w=3 (slope -12)
  if (a > 0) {
    ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = AMB; ctx.lineWidth = 5;
    const w0 = 2.6, w1 = 3.35;
    ctx.beginPath(); ctx.moveTo(PX(w0), PY(9 - 12 * (w0 - 3))); ctx.lineTo(PX(w1), PY(9 - 12 * (w1 - 3))); ctx.stroke();
    ctx.restore();
    glow(ctx, AMB, 18, () => { ctx.fillStyle = AMB; ctx.beginPath(); ctx.arc(PX(3), PY(9), 16, 0, 7); ctx.fill(); });
    text(ctx, 'slope −12', PX(3) + 120, PY(9) - 70, { size: 38, weight: 800, family: 'mono', color: AMB, alpha: a });
    text(ctx, 'w=3 · L=9', PX(3) + 28, PY(9) + 60, { size: 36, weight: 700, family: 'mono', color: '#c8ffe0', alpha: a });
  }
  if (env.cue('check', 'three') > -0.3 || env.cue('check', 'point') > -0.3) {
    glow(ctx, GRN, 16, () => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(PX(3.01), PY(LOSS(3.01)), 10 * Math.max(0.1, bk), 0, 7); ctx.fill(); });
  }
  glow(ctx, GRN, 12, () => {
    const k0 = clamp(env.cue('check', 'weight') / 0.5);
    text(ctx, 'w 3 → 3.01', 520, 500, { size: 40, weight: 800, family: 'mono', color: GRN, alpha: k0 });
    text(ctx, 'L 9 → 8.8804', 520, 552, { size: 40, weight: 800, family: 'mono', color: GRN, alpha: clamp(env.cue('check', 'loss') / 0.4) });
    text(ctx, 'ΔL ≈ −0.1196', 520, 604, { size: 40, weight: 800, family: 'mono', color: AMB, alpha: clamp(env.cue('check', 'down') / 0.4) });
  });
  const m = clamp(env.cue('check', 'twelve') / 0.5);
  callout(ctx, t, m > 0 ? '−12 × 0.01 = −0.12 ✔ GO' : '', m + 0.01, GRN);
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  header(ctx, t, env, 'T+00:14', 'DESCENT CONFIRMED', GRN);
  plot(ctx, t, 1);
  const k = easeInOut(clamp((env.cue('lock', 'raise') - 0.1) / 2.6));
  const w = lerp(3, 4.5, clamp((ph.local - 0.8) / 2.6, 0, 1) ** 1.4);
  const x = PX(w), y = PY(LOSS(w));
  ctx.save(); ctx.strokeStyle = AMB; ctx.lineWidth = 6; ctx.setLineDash([14, 12]); ctx.lineDashOffset = -t * 40;
  ctx.beginPath(); ctx.moveTo(PX(3), PY(9)); ctx.lineTo(x, y); ctx.stroke(); ctx.restore();
  glow(ctx, AMB, 26, () => { ctx.fillStyle = AMB; ctx.beginPath(); ctx.arc(x, y, 20, 0, 7); ctx.fill(); });
  const a = easeOutBack(clamp(ph.local / 0.5));
  ctx.save(); ctx.translate(CX, 360); ctx.scale(a, a);
  glow(ctx, GRN, 28, () => text(ctx, 'GRADIENT < 0  →  RAISE w', 0, 0, { size: 54, weight: 800, family: 'mono', color: '#d9ffe8', align: 'center', baseline: 'middle' }));
  ctx.restore();
  callout(ctx, t, 'LOSS 9 → 0 · ALL GO', clamp((ph.local - 2) / 0.6) + (ph.local > 2 ? 0.2 : 0), GRN);
}

const SHOTS = { hook: shotHook, forward: shotForward, back1: shotBack1, back2: shotBack2, check: shotCheck, lock: shotLock };

export default defineVideo({
  id: 65,
  accent: 'emerald',
  backdrop: false,
  draw(ctx, t, env) {
    paintBg(ctx, t);
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    vignette(ctx, 0.75);
    grain(ctx, t, 0.06);
  },
});
