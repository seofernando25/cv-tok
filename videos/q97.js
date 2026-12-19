// Q97 · "Final Wager" — format: final-wager. Royal blue and brass game-show set, slab serif.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, rr, text, label, bigType, grain, vignette, glow, spotlight, particles,
} from '../lib/kit.js';

const CX = W / 2;
const SLAB = "Rockwell, 'Roboto Slab', 'Courier New', Georgia, serif";
const BRASS = '#E2B24A';
const BRASS_D = '#8A6420';
const ROYAL = '#123A9C';
const ALPHA = 0.2;
const pen = (C, l) => C * l - ALPHA * Math.log(C);
const f2 = (v) => (Math.abs(v) < 0.005 ? '0.00' : v.toFixed(2));

function set(ctx, t, env) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0B2A78');
  g.addColorStop(0.55, '#071A4F');
  g.addColorStop(1, '#030A22');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // sweeping spotlights
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  [0, 1, 2].forEach((i) => {
    const ang = Math.sin(t * 0.5 + i * 2.1) * 0.35;
    const x0 = 180 + i * 360;
    const gr = ctx.createLinearGradient(x0, 0, x0 + Math.sin(ang) * 900, 1200);
    gr.addColorStop(0, 'rgba(255,230,160,0.22)');
    gr.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(x0 - 30, 0); ctx.lineTo(x0 + 30, 0);
    ctx.lineTo(x0 + Math.sin(ang) * 900 + 260, 1250); ctx.lineTo(x0 + Math.sin(ang) * 900 - 260, 1250);
    ctx.fill();
  });
  ctx.restore();
  // marquee bulbs top
  for (let i = 0; i < 20; i++) {
    const on = (i + Math.floor(t * 4)) % 3 === 0;
    ctx.fillStyle = on ? '#FFE9A8' : '#7A5A1E';
    ctx.beginPath(); ctx.arc(40 + i * 53, 110, on ? 9 : 7, 0, 7); ctx.fill();
  }
  // dust motes
  const r = rng(5);
  ctx.fillStyle = 'rgba(255,240,200,0.5)';
  for (let i = 0; i < 70; i++) {
    const x = (r() * W + t * 8 * (r() - 0.3)) % W, y = (r() * 1300 - t * (6 + r() * 10) + 4000) % 1300 + 100;
    ctx.fillRect(x, y, 3, 3);
  }
  // audience silhouettes
  ctx.fillStyle = '#02061A';
  const a = rng(7);
  for (let i = 0; i < 18; i++) { const x = i * 64 + a() * 20; const h = 60 + a() * 40; ctx.beginPath(); ctx.arc(x + 30, 1500 - h + 20, 28, 0, 7); ctx.fill(); ctx.fillRect(x - 6, 1520 - h + 20, 72, 300); }
}

/** brass-trimmed podium with an LED score. */
function podium(ctx, x, y, w, h, name, led, ledCol = '#7CFFB2', lit = 1) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 14;
  const g = ctx.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, '#0E3FB5'); g.addColorStop(0.5, '#2563EB'); g.addColorStop(1, '#0C2F86');
  rr(ctx, x, y, w, h, 18); ctx.fillStyle = g; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = BRASS; ctx.lineWidth = 6; ctx.stroke();
  rr(ctx, x + 18, y + 20, w - 36, 92, 12); ctx.fillStyle = '#05101F'; ctx.fill();
  ctx.strokeStyle = BRASS_D; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
  glow(ctx, ledCol, 20, () => text(ctx, led, x + w / 2, y + 92, { size: 70, weight: 800, family: 'mono', color: ledCol, align: 'center', alpha: lit }));
  text(ctx, name, x + w / 2, y + h - 30, { size: 38, weight: 800, family: SLAB, color: '#FFF1C7', align: 'center' });
}

function screen(ctx, x, y, w, h, title) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 30;
  rr(ctx, x, y, w, h, 28); ctx.fillStyle = '#040B26'; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 10; ctx.strokeStyle = BRASS; ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = BRASS_D; rr(ctx, x + 12, y + 12, w - 24, h - 24, 20); ctx.stroke();
  ctx.restore();
  if (title) label(ctx, title, x + 36, y + 56, { color: BRASS, size: 30 });
}

/** penalty curve for error l over C in [1, 6], with a marker at C. */
function curve(ctx, l, x, y, w, h, { p = 1, marks = [], showMin = false } = {}) {
  const N = 60;
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i <= N; i++) { const v = pen(1 + (i / N) * 5, l); lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const pad = (hi - lo) * 0.18 || 0.1;
  lo -= pad; hi += pad;
  const X = (C) => x + ((C - 1) / 5) * w;
  const Y = (v) => y + h - ((v - lo) / (hi - lo)) * h;
  // zero line
  if (lo < 0 && hi > 0) { ctx.strokeStyle = 'rgba(255,241,199,0.35)'; ctx.setLineDash([10, 10]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, Y(0)); ctx.lineTo(x + w, Y(0)); ctx.stroke(); ctx.setLineDash([]); }
  ctx.strokeStyle = 'rgba(255,241,199,0.7)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + h); ctx.lineTo(x + w, y + h); ctx.stroke();
  for (let C = 1; C <= 6; C++) { text(ctx, `${C}`, X(C), y + h + 46, { size: 38, weight: 700, family: 'mono', color: '#FFF1C7', align: 'center' }); }
  text(ctx, 'C', x + w + 30, y + h + 46, { size: 42, weight: 800, family: SLAB, color: BRASS });
  text(ctx, 'penalty', x - 10, y - 18, { size: 38, weight: 700, family: SLAB, color: BRASS });
  glow(ctx, '#7CC8FF', 18, () => {
    ctx.strokeStyle = '#7CC8FF'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath();
    const n = Math.floor(N * p);
    for (let i = 0; i <= n; i++) { const C = 1 + (i / N) * 5; const px = X(C), py = Y(pen(C, l)); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke();
  });
  if (showMin) {
    const Cs = Math.max(1, ALPHA / l);
    if (Cs <= 6) { ctx.fillStyle = '#7CFFB2'; ctx.beginPath(); ctx.arc(X(Cs), Y(pen(Cs, l)), 14, 0, 7); ctx.fill(); }
  }
  marks.forEach(({ C, k, col, name }) => {
    if (k <= 0) return;
    const px = X(C), py = Y(pen(C, l));
    ctx.save(); ctx.globalAlpha = clamp(k);
    ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.moveTo(px, y + h); ctx.lineTo(px, py); ctx.stroke(); ctx.setLineDash([]);
    glow(ctx, col, 22, () => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(px, py, 20 * easeOutBack(clamp(k)), 0, 7); ctx.fill(); });
    const up = py > y + h * 0.5;
    text(ctx, name, px, up ? py - 40 : py + 66, { size: 44, weight: 800, family: 'mono', color: col, align: 'center', stroke: '#040B26', strokeWidth: 10 });
    ctx.restore();
  });
  return { X, Y };
}

function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  const k = easeOutBack(clamp(ph.local / 0.7));
  [['PIXEL 1', '?', 90], ['PIXEL 2', '?', 410], ['PIXEL 3', '?', 730]].forEach(([n, led, x], i) => {
    podium(ctx, x, 780 + (1 - clamp(k)) * 300, 260, 300, n, led, '#FFD25E', 0.7 + 0.3 * Math.sin(t * 5 + i));
  });
  ctx.save(); ctx.translate(CX, 380); ctx.scale(k, k);
  glow(ctx, BRASS, 40, () => text(ctx, 'FINAL', 0, 0, { size: 230, weight: 900, family: SLAB, color: '#FFF1C7', align: 'center', stroke: BRASS_D, strokeWidth: 14 }));
  glow(ctx, BRASS, 40, () => text(ctx, 'WAGER', 0, 220, { size: 230, weight: 900, family: SLAB, color: BRASS, align: 'center', stroke: '#4A3208', strokeWidth: 14 }));
  ctx.restore();
}

function shotRules(ctx, t, env) {
  const ph = env.phase('rules');
  podium(ctx, CX - 150, 760, 300, 300, 'PIXEL 7', 'C=1', '#7CFFB2');
  // slider
  const sx = 120, sw = 840, sy = 520;
  rr(ctx, sx, sy - 14, sw, 28, 14); ctx.fillStyle = '#05101F'; ctx.fill(); ctx.strokeStyle = BRASS; ctx.lineWidth = 4; ctx.stroke();
  // forbidden zone <1
  ctx.fillStyle = 'rgba(255,80,80,0.45)'; rr(ctx, sx, sy - 14, 70, 28, 14); ctx.fill();
  for (let C = 1; C <= 6; C++) { const x = sx + 70 + ((C - 1) / 5) * (sw - 90); ctx.fillStyle = BRASS; ctx.fillRect(x - 2, sy + 22, 4, 20); text(ctx, `${C}`, x, sy + 86, { size: 40, weight: 700, family: 'mono', color: '#FFF1C7', align: 'center' }); }
  const sweep = easeInOut(clamp((ph.local - 0.5) / 2.5));
  const C = 1 + 4 * (0.5 - 0.5 * Math.cos(sweep * Math.PI * 2)) * 0.9 + 0;
  const kx = sx + 70 + ((C - 1) / 5) * (sw - 90);
  glow(ctx, BRASS, 24, () => { ctx.fillStyle = '#FFF1C7'; rr(ctx, kx - 26, sy - 46, 52, 92, 14); ctx.fill(); });
  text(ctx, 'WAGER  C ≥ 1', CX, 400, { size: 80, weight: 900, family: SLAB, color: BRASS, align: 'center' });
  text(ctx, 'not allowed', sx + 35, sy - 60, { size: 34, weight: 700, family: SLAB, color: '#FF8A8A', align: 'center', alpha: clamp(env.cue('rules', 'below') + 1) * 0 + 0.9 });
  const pred = clamp(env.cue('rules', 'predicts') / 0.5);
  text(ctx, 'predicts a 3D point', CX, 250, { size: 62, weight: 800, family: SLAB, color: '#FFF1C7', align: 'center', alpha: pred });
  ctx.save(); ctx.globalAlpha = pred; glow(ctx, '#7CC8FF', 20, () => { ctx.fillStyle = '#7CC8FF'; ctx.beginPath(); ctx.arc(CX, 320, 14, 0, 7); ctx.fill(); }); ctx.restore();
  const sn = clamp(env.cue('rules', 'normalised') / 0.5);
  text(ctx, 'errors ÷ scale', CX, 700, { size: 50, weight: 800, family: SLAB, color: '#9ED0FF', align: 'center', alpha: sn });
  void ph;
}

function shotScore(ctx, t, env) {
  const ph = env.phase('score');
  screen(ctx, 70, 250, 940, 700, 'THE SCORING RULE');
  const parts = [
    ['penalty =', 'penalty', '#FFF1C7'],
    ['C × error', 'times', '#7CC8FF'],
    ['− 0.2 · ln C', 'natural', '#FF9ECF'],
  ];
  parts.forEach(([s, cue, col], i) => {
    const k = clamp(env.cue('score', cue) / 0.4);
    const kk = i === 0 ? clamp(ph.local / 0.4) : k;
    if (kk <= 0) return;
    glow(ctx, col, 18, () => text(ctx, s, CX, 480 + i * 140, { size: i === 0 ? 80 : 104, weight: 900, family: SLAB, color: col, align: 'center', alpha: kk }));
  });
  const lw = clamp(env.cue('score', 'lowest') / 0.5);
  if (lw > 0) { rr(ctx, 200, 840, 680, 80, 16); ctx.fillStyle = `rgba(226,178,74,${0.9 * lw})`; ctx.fill(); text(ctx, 'LOWEST PENALTY WINS', CX, 898, { size: 46, weight: 900, family: SLAB, color: '#2A1B02', align: 'center', alpha: lw }); }
}

function shotBrag(ctx, t, env) {
  const ph = env.phase('brag');
  const k = easeOutBack(clamp(ph.local / 0.6));
  podium(ctx, CX - 170, 700, 340, 340, 'PIXEL 7', 'l=.05', '#7CFFB2');
  // paper-corner texture patch above (the confident pixel's view)
  ctx.save(); ctx.translate(CX, 420); ctx.scale(k, k);
  rr(ctx, -230, -190, 460, 380, 24); ctx.fillStyle = '#0A1E52'; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = BRASS; ctx.stroke();
  ctx.save(); rr(ctx, -214, -174, 428, 348, 16); ctx.clip();
  for (let i = 0; i < 9; i++) for (let j = 0; j < 8; j++) { ctx.fillStyle = (i + j) % 2 ? '#DCE8FF' : '#2B3F7A'; ctx.fillRect(-214 + i * 48, -174 + j * 44, 48, 44); }
  ctx.restore();
  ctx.strokeStyle = '#7CFFB2'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(10, 0, 40 + Math.sin(t * 6) * 4, 0, 7); ctx.stroke();
  ctx.restore();
  const bet = easeOutBack(clamp(env.cue('brag', 'betting') / 0.4));
  ctx.save(); ctx.translate(CX, 1130); ctx.scale(bet, bet);
  text(ctx, 'ALL IN', 0, 0, { size: 110, weight: 900, family: SLAB, color: BRASS, align: 'center', stroke: '#4A3208', strokeWidth: 12, rotation: -0.05 });
  ctx.restore();
}

function shotWin(ctx, t, env) {
  const l = 0.05;
  screen(ctx, 50, 170, 980, 860, 'ERROR l = 0.05');
  const draw = easeOut(clamp(env.phase('win').local / 1.2));
  const mk = (C, cue, col) => ({ C, k: clamp(env.cue('win', cue) / 0.35), col, name: f2(pen(C, l)) });
  curve(ctx, l, 150, 320, 780, 540, {
    p: draw,
    marks: [mk(1, 'one', '#FFF1C7'), mk(2, 'two', '#7CC8FF'), mk(4, 'four', '#7CFFB2')],
  });
  const k = clamp(env.cue('win', 'bigger') / 0.4);
  if (k > 0) glow(ctx, '#7CFFB2', 26, () => text(ctx, 'BIG BET PAYS', CX, 1110, { size: 84, weight: 900, family: SLAB, color: '#7CFFB2', align: 'center', alpha: k }));
}

function shotLose(ctx, t, env) {
  const l = 3;
  const buzz = clamp(env.cue('lose', 'multiplier') / 0.2);
  ctx.save();
  ctx.fillStyle = `rgba(160,10,30,${0.25 + buzz * 0.2 * (0.5 + 0.5 * Math.sin(t * 20))})`;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  screen(ctx, 50, 170, 980, 860, 'ERROR l = 3');
  const mk = (C, cue, col) => ({ C, k: clamp(env.cue('lose', cue) / 0.35), col, name: f2(pen(C, l)) });
  curve(ctx, l, 150, 320, 780, 540, { p: easeOut(clamp(env.phase('lose').local / 1.0)), marks: [mk(1, 'one', '#FFF1C7'), mk(2, 'two', '#FF7A7A')] });
  if (buzz > 0) text(ctx, 'BZZZT', CX, 1110, { size: 130, weight: 900, family: SLAB, color: '#FF5C6C', align: 'center', stroke: '#1A0308', strokeWidth: 14, rotation: Math.sin(t * 30) * 0.03 * (1 - clamp(env.cue('lose', 'multiplier') / 1.2)) });
}

function shotMiddle(ctx, t, env) {
  // two LED bars comparing C=1 and C=2 at l=0.5
  const l = 0.5;
  text(ctx, 'ERROR 0.5', CX, 260, { size: 90, weight: 900, family: SLAB, color: BRASS, align: 'center' });
  [[1, 'one', '#FFF1C7', 330], [2, 'two', '#7CC8FF', 330 + 360]].forEach(([C, cue, col], i) => {
    const k = easeOut(clamp(env.cue('middle', cue) / 0.8));
    const v = pen(C, l);
    const bw = 820 * (v / 1.0) * k;
    const y = 360 + i * 300;
    text(ctx, `C = ${C}`, 110, y + 40, { size: 56, weight: 900, family: SLAB, color: col });
    rr(ctx, 110, y + 80, 820, 110, 20); ctx.fillStyle = '#05101F'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = BRASS_D; ctx.stroke();
    if (bw > 4) { glow(ctx, col, 24, () => { rr(ctx, 118, y + 88, Math.max(10, bw - 16), 94, 14); ctx.fillStyle = col; ctx.fill(); }); }
    if (k > 0.05) text(ctx, f2(v * (i === 1 ? 1 : 1)).replace(/^0\.86$/, '0.861'), 110 + Math.min(bw, 760) + 20, y + 160, { size: 60, weight: 900, family: 'mono', color: i ? '#040B26' : '#040B26', align: bw > 400 ? 'right' : 'left', alpha: 1 });
  });
  const h = clamp(env.cue('middle', 'humble') / 0.5);
  if (h > 0) text(ctx, 'stay humble', CX, 1060, { size: 96, weight: 900, family: SLAB, color: '#9ED0FF', align: 'center', alpha: h });
}

function shotSky(ctx, t, env) {
  const ph = env.phase('sky');
  // sky contestant drifting in clouds
  const g = ctx.createLinearGradient(0, 200, 0, 900);
  g.addColorStop(0, '#2C6BD8'); g.addColorStop(1, '#9ED0FF');
  rr(ctx, 90, 200, 900, 640, 36); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 10; ctx.strokeStyle = BRASS; ctx.stroke();
  ctx.save(); rr(ctx, 90, 200, 900, 640, 36); ctx.clip();
  for (let i = 0; i < 5; i++) { const x = ((i * 260 + t * 22) % 1200) - 120; const y = 300 + (i % 3) * 150; ctx.fillStyle = 'rgba(255,255,255,0.85)'; [0, 60, 120].forEach((o, j) => { ctx.beginPath(); ctx.arc(x + o, y - (j === 1 ? 30 : 0), 50 + (j === 1 ? 14 : 0), 0, 7); ctx.fill(); }); }
  ctx.restore();
  glow(ctx, '#FFFFFF', 20, () => text(ctx, '?', CX, 640, { size: 300, weight: 900, family: SLAB, color: '#FFFFFF', align: 'center', alpha: 0.5 + 0.2 * Math.sin(t * 2) }));
  podium(ctx, CX - 170, 890, 340, 260, 'SKY', 'C=1', '#9ED0FF');
  const k = clamp(env.cue('sky', 'sitting') / 0.4);
  if (k > 0) text(ctx, 'SITTING OUT', CX, 300, { size: 80, weight: 900, family: SLAB, color: BRASS, align: 'center', stroke: '#4A3208', strokeWidth: 10, alpha: k, rotation: -0.04 });
}

function shotSitout(ctx, t, env) {
  const ph = env.phase('sitout');
  const items = [['SKY', '#9ED0FF', 'cloud'], ['MIRROR', '#FFD25E', 'mirror'], ['BLUR', '#FF9ECF', 'blur']];
  items.forEach(([n, col, kind], i) => {
    const x = 90 + i * 310;
    const k = easeOutBack(clamp((ph.local - 0.2 - i * 0.6) / 0.5));
    ctx.save(); ctx.translate(x + 140, 640); ctx.scale(k, k);
    rr(ctx, -140, -300, 280, 420, 24); ctx.fillStyle = '#0A1E52'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = col; ctx.stroke();
    ctx.save(); rr(ctx, -130, -290, 260, 300, 18); ctx.clip();
    if (kind === 'cloud') { ctx.fillStyle = '#9ED0FF'; ctx.fillRect(-130, -290, 260, 300); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-20, -150, 60, 0, 7); ctx.arc(40, -160, 70, 0, 7); ctx.fill(); }
    if (kind === 'mirror') { const gr = ctx.createLinearGradient(-130, -290, 130, 10); gr.addColorStop(0, '#fff'); gr.addColorStop(0.5, '#6A8CC8'); gr.addColorStop(1, '#fff'); ctx.fillStyle = gr; ctx.fillRect(-130, -290, 260, 300); }
    if (kind === 'blur') { ctx.filter = 'blur(10px)'; for (let a = 0; a < 6; a++) { ctx.fillStyle = a % 2 ? '#FF9ECF' : '#FFE0F0'; ctx.fillRect(-130 + a * 44, -290, 44, 300); } ctx.filter = 'none'; }
    ctx.restore();
    text(ctx, n, 0, 56, { size: 44, weight: 900, family: SLAB, color: col, align: 'center' });
    text(ctx, 'C ≈ 1', 0, 104, { size: 40, weight: 800, family: 'mono', color: '#FFF1C7', align: 'center' });
    ctx.restore();
  });
  const k = clamp(env.cue('sitout', 'ambiguous') / 0.5);
  text(ctx, 'low confidence = ambiguous', CX, 1110, { size: 56, weight: 900, family: SLAB, color: BRASS, align: 'center', alpha: k });
}

function shotWhyLog(ctx, t, env) {
  const ph = env.phase('why-log');
  const gone = clamp(env.cue('why-log', 'without') / 0.4);
  const bonus = clamp(env.cue('why-log', 'bonus') / 0.5);
  // grid of pixel contestants with C dials
  const cols = 6, rows = 5, s = 150;
  const x0 = CX - (cols * s) / 2, y0 = 260;
  const floorK = easeInOut(clamp(env.cue('why-log', 'floor') / 1.0));
  const r = rng(3);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const own = 1 + r() * 3;
    const C = bonus > 0.5 ? lerp(1, own, easeOut(bonus)) * (1 - floorK * 0) : lerp(own, 1, floorK * gone);
    const x = x0 + i * s, y = y0 + j * (s - 8);
    const hot = clamp((C - 1) / 3);
    rr(ctx, x + 10, y + 10, s - 20, s - 30, 18);
    ctx.fillStyle = `rgba(${Math.round(lerp(20, 60, hot))},${Math.round(lerp(40, 220, hot))},${Math.round(lerp(110, 160, hot))},0.9)`;
    ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = BRASS; ctx.stroke();
    text(ctx, C.toFixed(1), x + s / 2, y + s / 2 + 16, { size: 52, weight: 900, family: 'mono', color: '#FFF1C7', align: 'center' });
  }
  const title = bonus > 0 ? 'WITH LOG BONUS' : gone > 0 ? 'NO LOG TERM' : 'C VALUES';
  text(ctx, title, CX, 200, { size: 64, weight: 900, family: SLAB, color: bonus > 0 ? '#7CFFB2' : gone > 0 ? '#FF7A7A' : BRASS, align: 'center' });
  if (gone > 0 && bonus <= 0 && floorK > 0.6) text(ctx, 'everyone drops to 1', CX, 1100, { size: 64, weight: 900, family: SLAB, color: '#FF7A7A', align: 'center' });
  if (bonus > 0) text(ctx, '− α ln C  pays the confident', CX, 1100, { size: 56, weight: 900, family: SLAB, color: '#7CFFB2', align: 'center', alpha: bonus });
  void ph;
}

function shotSweet(ctx, t, env) {
  const ph = env.phase('sweet');
  const k = easeInOut(clamp(ph.local / (ph.dur * 0.85)));
  const l = lerp(1.2, 0.04, k);
  screen(ctx, 50, 170, 980, 860, `ERROR l = ${l.toFixed(2)}`);
  curve(ctx, l, 150, 330, 780, 500, { showMin: true });
  const Cs = Math.max(1, ALPHA / l);
  text(ctx, `best bet  C = max(1, 0.2 ÷ l) = ${Cs.toFixed(1)}`, CX, 960, { size: 46, weight: 900, family: SLAB, color: '#7CFFB2', align: 'center' });
  const hot = clamp(env.cue('sweet', 'tiny') / 0.4);
  if (hot > 0) text(ctx, 'tiny error → big wager', CX, 1110, { size: 56, weight: 900, family: SLAB, color: BRASS, align: 'center', alpha: hot });
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  const lines = [['CONFIDENT WHERE', '#FFF1C7'], ['IT IS RIGHT.', '#7CFFB2'], ['HUMBLE WHERE', '#FFF1C7'], ['IT IS NOT.', '#FF9ECF']];
  lines.forEach(([s, c], i) => bigType(ctx, s, CX, 300 + i * 150, { size: 80, p: clamp((ph.local - i * 0.55) / 0.7 + 0.1), mode: 'rise', family: SLAB, color: c, glowColor: c, glowBlur: 20, letterSpacing: -1 }));
  podium(ctx, CX - 150, 880, 300, 260, 'WINNER', '0.00', BRASS);
}

const SHOTS = { hook: shotHook, rules: shotRules, score: shotScore, brag: shotBrag, win: shotWin, lose: shotLose, middle: shotMiddle, sky: shotSky, sitout: shotSitout, 'why-log': shotWhyLog, sweet: shotSweet, lock: shotLock };

export default defineVideo({
  id: 97,
  backdrop: false,
  draw(ctx, t, env) {
    set(ctx, t, env);
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    vignette(ctx, 0.55);
    grain(ctx, t, 0.04);
  },
});
