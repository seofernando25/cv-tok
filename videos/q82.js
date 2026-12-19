// Q82 · "Dear B, Love A" — format: pen-pals. Cross-attention as letters between two cities.
// World: a sepia night-map, airmail envelopes, postage-stamp grid, sky-blue watercolour ink, handwritten type.
import { defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng, rr, text, grain, vignette, glow } from '../lib/kit.js';

const HAND = "'Bradley Hand', 'Segoe Script', 'Snell Roundhand', 'Brush Script MT', cursive";
const TYPE = "'American Typewriter', 'Courier New', Courier, monospace";
const INK = '#F3E6C8';
const SKY = '#8FD0F0';
const SEPIA = '#D9A066';
const WAX = '#E0583F';
const CX = W / 2;
const A = [250, 330];
const B = [820, 900];

const softmax = (v) => { const e = v.map(Math.exp); const s = e.reduce((a, b) => a + b, 0); return e.map((x) => x / s); };
// 3 questions × 4 letters: real row-softmax scores
const SCORES = [[0.2, 2.2, 0.9, -0.3], [1.9, 0.1, 0.0, 1.0], [-0.2, 0.3, 2.3, 0.4]];
const ATT = SCORES.map(softmax);
const VALUE_COLS = ['#E0583F', '#5DB6E8', '#E8C55D', '#7DD19C'];

function bez(p0, p1, p2, p3, u) {
  const m = 1 - u;
  return [m * m * m * p0[0] + 3 * m * m * u * p1[0] + 3 * m * u * u * p2[0] + u * u * u * p3[0],
    m * m * m * p0[1] + 3 * m * m * u * p1[1] + 3 * m * u * u * p2[1] + u * u * u * p3[1]];
}
const ROUTE = [A, [250, 700], [700, 560], B];

function parchment(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#3a2b1d');
  g.addColorStop(0.5, '#2c2016');
  g.addColorStop(1, '#16100b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // watercolour blooms
  const r = rng(9);
  for (let i = 0; i < 16; i++) {
    const x = r() * W, y = r() * H * 0.78, rad = 160 + r() * 260;
    const gr = ctx.createRadialGradient(x, y, 0, x, y, rad);
    const sky = i % 3 === 0;
    gr.addColorStop(0, sky ? 'rgba(100,170,210,0.13)' : 'rgba(210,150,90,0.10)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // paper fibre
  ctx.fillStyle = 'rgba(255,235,200,0.03)';
  for (let i = 0; i < 700; i++) ctx.fillRect(r() * W, r() * H, 6 + r() * 14, 1.4);
  // map graticule
  ctx.strokeStyle = 'rgba(243,230,200,0.07)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(0, i * 220); ctx.quadraticCurveTo(W / 2, i * 220 + 40, W, i * 220); ctx.stroke(); }
  for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(i * 216, 0); ctx.quadraticCurveTo(i * 216 + 30, 600, i * 216, 1300); ctx.stroke(); }
}

function coast(ctx, a = 1) {
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.fillStyle = 'rgba(120,90,55,0.35)';
  ctx.strokeStyle = 'rgba(243,230,200,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(60, 230); ctx.bezierCurveTo(300, 130, 520, 330, 640, 280); ctx.bezierCurveTo(760, 220, 980, 330, 1010, 500);
  ctx.bezierCurveTo(900, 640, 700, 520, 560, 640); ctx.bezierCurveTo(420, 760, 90, 700, 70, 540); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(120,90,55,0.35)';
  ctx.beginPath();
  ctx.moveTo(300, 860); ctx.bezierCurveTo(500, 760, 760, 800, 1010, 800); ctx.lineTo(1010, 1180); ctx.bezierCurveTo(800, 1130, 500, 1180, 280, 1100); ctx.bezierCurveTo(200, 1000, 220, 920, 300, 860);
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

function city(ctx, p, name, col, a = 1, r = 26) {
  ctx.save();
  ctx.globalAlpha *= a;
  glow(ctx, col, 24, () => { ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); });
  ctx.beginPath(); ctx.arc(p[0], p[1], r + 14, 0, Math.PI * 2); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, name, p[0], p[1] + 12, { size: 34, weight: 800, family: TYPE, color: '#1b130c', align: 'center' });
  ctx.restore();
}

function envelope(ctx, x, y, w, rot = 0, fill = '#F3E6C8', seal = null, a = 1, air = true) {
  const h = w * 0.64;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.translate(x, y); ctx.rotate(rot);
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
  rr(ctx, -w / 2, -h / 2, w, h, 6);
  ctx.fillStyle = fill; ctx.fill();
  ctx.shadowColor = 'transparent';
  if (air) {
    ctx.save();
    rr(ctx, -w / 2, -h / 2, w, h, 6); ctx.clip();
    const st = w / 10;
    for (let i = -2; i < 14; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(224,88,63,0.9)' : 'rgba(70,140,200,0.9)';
      ctx.beginPath(); ctx.moveTo(-w / 2 + i * st, -h / 2); ctx.lineTo(-w / 2 + i * st + st, -h / 2); ctx.lineTo(-w / 2 + i * st + st - h * 0.25, -h / 2 + h * 0.12); ctx.lineTo(-w / 2 + i * st - h * 0.25, -h / 2 + h * 0.12); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-w / 2 + i * st, h / 2); ctx.lineTo(-w / 2 + i * st + st, h / 2); ctx.lineTo(-w / 2 + i * st + st - h * 0.25, h / 2 - h * 0.12); ctx.lineTo(-w / 2 + i * st - h * 0.25, h / 2 - h * 0.12); ctx.fill();
    }
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(60,40,20,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-w / 2 + 2, -h / 2 + 2); ctx.lineTo(0, h * 0.08); ctx.lineTo(w / 2 - 2, -h / 2 + 2); ctx.stroke();
  if (seal) { ctx.beginPath(); ctx.arc(0, h * 0.08, w * 0.09, 0, Math.PI * 2); ctx.fillStyle = seal; ctx.fill(); }
  ctx.restore();
}

function stamp(ctx, x, y, w, h, col, a = 1, num = null, hot = 0) {
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.translate(x, y);
  ctx.fillStyle = '#F3E6C8';
  ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.fill();
  // perforation (scalloped bites)
  ctx.globalCompositeOperation = 'destination-out';
  const step = 18;
  for (let i = 0; i <= w; i += step) { ctx.beginPath(); ctx.arc(i, 0, 5.5, 0, 6.3); ctx.arc(i, h, 5.5, 0, 6.3); ctx.fill(); }
  for (let j = 0; j <= h; j += step) { ctx.beginPath(); ctx.arc(0, j, 5.5, 0, 6.3); ctx.arc(w, j, 5.5, 0, 6.3); ctx.fill(); }
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = col;
  ctx.fillRect(14, 14, w - 28, h - 28);
  if (hot) { glow(ctx, SKY, 30, () => { ctx.strokeStyle = SKY; ctx.lineWidth = 6; ctx.strokeRect(8, 8, w - 16, h - 16); }); }
  if (num !== null) text(ctx, num, w / 2, h / 2 + 14, { size: 44, weight: 800, family: TYPE, color: '#1b130c', align: 'center' });
  ctx.restore();
}

const hand = (ctx, str, x, y, o = {}) => text(ctx, str, x, y, { size: 54, weight: 700, family: HAND, color: INK, align: 'center', ...o });
const typ = (ctx, str, x, y, o = {}) => text(ctx, str, x, y, { size: 36, weight: 700, family: TYPE, color: SEPIA, align: 'center', ...o });

// ── shots ────────────────────────────────────────────────────────────────────
function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  coast(ctx);
  ctx.setLineDash([4, 18]); ctx.strokeStyle = 'rgba(143,208,240,0.8)'; ctx.lineWidth = 6; ctx.lineDashOffset = -t * 30;
  ctx.beginPath(); ctx.moveTo(...ROUTE[0]); ctx.bezierCurveTo(...ROUTE[1], ...ROUTE[2], ...ROUTE[3]); ctx.stroke(); ctx.setLineDash([]);
  city(ctx, A, 'A', SKY); city(ctx, B, 'B', SEPIA);
  const u = ((ph.local * 0.35) % 1);
  const p = bez(...ROUTE, easeInOut(u)), q = bez(...ROUTE, Math.min(1, easeInOut(u) + 0.01));
  envelope(ctx, p[0], p[1], 130, Math.atan2(q[1] - p[1], q[0] - p[0]) * 0.5, '#F3E6C8', WAX);
  const k = easeOutBack(clamp(ph.local / 0.6));
  ctx.save(); ctx.translate(CX, 1060); ctx.scale(k, k); ctx.rotate(-0.03);
  hand(ctx, 'Dear B,', 0, 0, { size: 120, color: SKY });
  ctx.restore();
}

function shotQueries(ctx, t, env) {
  const ph = env.phase('queries');
  city(ctx, [CX, 280], 'A', SKY, 1, 34);
  typ(ctx, 'sequence A · 3 tokens', CX, 400, { color: SKY });
  for (let i = 0; i < 3; i++) {
    const k = easeOutBack(clamp((ph.local - 0.7 - i * 0.4) / 0.5));
    if (k <= 0) continue;
    const x = 210 + i * 330, y = 700;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    envelope(ctx, 0, 0, 280, (i - 1) * 0.08, '#F3E6C8', WAX);
    text(ctx, '?', 0, 90, { size: 140, weight: 800, family: HAND, color: SKY, align: 'center' });
    ctx.restore();
    typ(ctx, `q${i + 1}`, x, 900, { size: 52, color: SKY, alpha: k });
  }
  const f = clamp((env.cue('queries', 'queries') + 0.2) / 0.5);
  glow(ctx, SKY, 26, () => text(ctx, 'Q = X_A · W_Q', CX, 1040, { size: 66, weight: 800, family: TYPE, color: INK, align: 'center', alpha: f }));
}

function shotKeys(ctx, t, env) {
  const ph = env.phase('keys');
  city(ctx, [CX, 270], 'B', SEPIA, 1, 34);
  typ(ctx, 'sequence B · 4 letters', CX, 390, { color: SEPIA });
  const kc = clamp((env.cue('keys', 'keys') + 0.1) / 0.5);
  const vc = clamp((env.cue('keys', 'value') + 0.1) / 0.5);
  const tags = ['sky', 'tree', 'road', 'dog'];
  for (let i = 0; i < 4; i++) {
    const k = easeOutBack(clamp((ph.local - 0.3 - i * 0.25) / 0.5));
    if (k <= 0) continue;
    const x = 70 + i * 245, y = 480;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    // file card: subject tab (key) over content (value)
    rr(ctx, 0, 60, 220, 380, 16); ctx.fillStyle = '#F3E6C8'; ctx.fill();
    rr(ctx, 10, 0, 130, 70, 14); ctx.fillStyle = '#E8CFA0'; ctx.fill();
    text(ctx, tags[i], 75, 48, { size: 38, weight: 800, family: TYPE, color: '#3b2a18', align: 'center' });
    // key highlight
    if (kc > 0) { glow(ctx, SKY, 24, () => { rr(ctx, 10, 0, 130, 70, 14); ctx.strokeStyle = SKY; ctx.lineWidth = 6 * kc; ctx.stroke(); }); }
    // value: content swatch + scribbles
    rr(ctx, 24, 110, 172, 170, 10); ctx.fillStyle = VALUE_COLS[i]; ctx.globalAlpha *= 0.5 + 0.5 * vc; ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(60,40,20,0.35)';
    for (let r = 0; r < 4; r++) ctx.fillRect(24, 310 + r * 28, 182 - (r % 2) * 40, 8);
    ctx.restore();
  }
  hand(ctx, 'subject line = key', 300, 1000, { size: 56, color: SKY, alpha: kc });
  hand(ctx, 'contents = value', 770, 1000, { size: 56, color: SEPIA, alpha: vc });
  typ(ctx, 'K = X_B · W_K      V = X_B · W_V', CX, 1090, { size: 36, color: INK, alpha: vc });
}

function shotMatch(ctx, t, env) {
  const ph = env.phase('match');
  const row = 1; // follow question 2
  const w = ATT[row];
  const qx = 190, qy = 620;
  const lk = clamp((ph.local - 0.4) / 1.4);
  const back = easeInOut(clamp((env.cue('match', 'blend') + 0.3) / 1.6));
  // key cards on right
  for (let i = 0; i < 4; i++) {
    const y = 270 + i * 210;
    rr(ctx, 700, y, 290, 160, 16); ctx.fillStyle = 'rgba(243,230,200,0.92)'; ctx.fill();
    rr(ctx, 716, y + 18, 120, 56, 10); ctx.fillStyle = '#E8CFA0'; ctx.fill();
    text(ctx, ['sky', 'tree', 'road', 'dog'][i], 776, y + 58, { size: 34, weight: 800, family: TYPE, color: '#3b2a18', align: 'center' });
    rr(ctx, 850, y + 18, 120, 124, 8); ctx.fillStyle = VALUE_COLS[i]; ctx.fill();
    // beam
    const wi = w[i];
    ctx.strokeStyle = `rgba(143,208,240,${0.25 + 0.7 * wi})`;
    ctx.lineWidth = 3 + wi * 30 * lk;
    ctx.beginPath(); ctx.moveTo(qx + 100, qy); ctx.quadraticCurveTo(450, lerp(qy, y + 80, 0.5), 700, y + 80); ctx.stroke();
    text(ctx, (wi * lk).toFixed(2), 500, lerp(qy, y + 80, 0.55) - 20 * (i - 1.5) / 1.5 - 6, { size: 38, weight: 800, family: TYPE, color: INK, align: 'center', alpha: lk });
    // value swatch flying back, scale ~ weight
    if (back > 0) {
      const px = lerp(850, qx + 120, back), py = lerp(y + 80, qy + 70, back);
      const s = 22 + wi * 90;
      rr(ctx, px - s / 2, py - s / 2, s, s, 6); ctx.fillStyle = VALUE_COLS[i]; ctx.globalAlpha = 1 - back * 0.25; ctx.fill(); ctx.globalAlpha = 1;
    }
  }
  envelope(ctx, qx, qy, 220, -0.05, '#F3E6C8', WAX);
  text(ctx, '?', qx, qy + 70, { size: 100, weight: 800, family: HAND, color: SKY, align: 'center' });
  typ(ctx, 'q2', qx, qy + 150, { color: SKY, size: 44 });
  // blended reply: colour is the real weighted mix of the four values
  const mix = [0, 0, 0];
  VALUE_COLS.forEach((c, i) => { const n = parseInt(c.slice(1), 16); [n >> 16, (n >> 8) & 255, n & 255].forEach((v, k) => { mix[k] += v * w[i]; }); });
  const f = clamp((env.cue('match', 'blend') + 1.3) / 0.6);
  rr(ctx, 80, 860, 220, 160, 16); ctx.fillStyle = `rgb(${mix.map((v) => Math.round(v)).join(',')})`; ctx.globalAlpha = f; ctx.fill(); ctx.globalAlpha = 1;
  hand(ctx, 'reply = Σ weight × value', 80, 1080, { size: 46, color: INK, alpha: f, align: 'left' });
  typ(ctx, 'softmax(q · keys)', 470, 205, { color: SKY, size: 36, alpha: lk });
}

function shotGrid(ctx, t, env) {
  const ph = env.phase('grid');
  const cw = 190, ch = 150, x0 = 210, y0 = 430;
  // column heads (B letters)
  for (let j = 0; j < 4; j++) {
    const a = clamp((ph.local - 0.2 - j * 0.12) / 0.4);
    rr(ctx, x0 + j * cw + 20, 300, cw - 40, 70, 12); ctx.fillStyle = '#E8CFA0'; ctx.globalAlpha = a; ctx.fill(); ctx.globalAlpha = 1;
    text(ctx, ['sky', 'tree', 'road', 'dog'][j], x0 + j * cw + cw / 2, 348, { size: 34, weight: 800, family: TYPE, color: '#3b2a18', align: 'center', alpha: a });
  }
  typ(ctx, 'n_B = 4 columns', x0 + 2 * cw, 260, { color: SEPIA, alpha: clamp(env.cue('grid', 'column') / 0.5 + 0.2) });
  for (let i = 0; i < 3; i++) {
    const a = clamp((ph.local - 0.1 - i * 0.2) / 0.4);
    envelope(ctx, 110, y0 + i * ch + ch / 2, 120, -0.05, '#F3E6C8', WAX, a);
    for (let j = 0; j < 4; j++) {
      const v = ATT[i][j];
      const cell = clamp((ph.local - 0.5 - (i * 4 + j) * 0.07) / 0.35);
      if (cell <= 0) continue;
      ctx.save(); ctx.translate(x0 + j * cw + cw / 2, y0 + i * ch + ch / 2); ctx.scale(easeOutBack(cell), easeOutBack(cell)); ctx.translate(-cw / 2 + 8, -ch / 2 + 8);
      stamp(ctx, 0, 0, cw - 16, ch - 16, `rgba(${Math.round(lerp(60, 120, v))},${Math.round(lerp(60, 200, v))},${Math.round(lerp(70, 240, v))},1)`, 1, v.toFixed(2), v > 0.4 ? 1 : 0);
      ctx.restore();
    }
    const out = clamp((env.cue('grid', 'answer') + 0.1 + i * 0.25) / 0.5);
    ctx.save(); ctx.globalAlpha = out;
    envelope(ctx, 1000, y0 + i * ch + ch / 2, 110, 0.06, '#BFE6F8', SKY, 1);
    ctx.restore();
  }
  typ(ctx, 'n_A = 3 rows', 120, y0 + 3 * ch + 56, { color: SKY, align: 'left', alpha: clamp(env.cue('grid', 'row') / 0.5 + 0.2) });
  hand(ctx, '3 × 4 grid · 3 answers out', CX, 1080, { size: 60, color: INK, alpha: clamp((env.cue('grid', 'answer') + 0.2) / 0.5) });
}

function shotSelf(ctx, t, env) {
  const ph = env.phase('self');
  const merge = easeInOut(clamp((env.cue('self', 'equals') + 0.2) / 1.0));
  const ax = lerp(250, CX, merge), bx = lerp(830, CX, merge);
  city(ctx, [ax, 330], 'A', SKY, 1, 34);
  city(ctx, [bx, 330], 'B', SEPIA, merge < 0.98 ? 1 : 0, 34);
  // a letter circling back to its sender
  const u = (t * 0.5) % 1, ang = u * Math.PI * 2;
  envelope(ctx, CX + Math.cos(ang) * 160 * merge, 330 + Math.sin(ang) * 160 * merge - 10 + (1 - merge) * 400, 110, ang + Math.PI / 2, '#F3E6C8', WAX, merge);
  ctx.strokeStyle = 'rgba(143,208,240,0.6)'; ctx.lineWidth = 4; ctx.setLineDash([4, 14]);
  ctx.beginPath(); ctx.arc(CX, 330, 160, 0, 6.3); ctx.globalAlpha = merge; ctx.stroke(); ctx.globalAlpha = 1; ctx.setLineDash([]);
  // square grid A × A
  const n = 4, cw = 150, x0 = CX - 2 * cw, y0 = 640;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const v = softmax(Array.from({ length: n }, (_, k) => (k === i ? 1.4 : 0) + (Math.abs(k - i) === 1 ? 0.6 : 0) + 0.2 * Math.sin(i + 2 * k)))[j];
    const a = clamp((ph.local - 0.3 - (i * n + j) * 0.04) / 0.3);
    stamp(ctx, x0 + j * cw + 6, y0 + i * 125 + 6, cw - 12, 113, `rgb(${Math.round(lerp(60, 120, v))},${Math.round(lerp(70, 200, v))},${Math.round(lerp(80, 240, v))})`, a, null, v > 0.4 ? 1 : 0);
  }
  hand(ctx, 'A = B', CX, 600, { size: 100, color: SKY, alpha: clamp((env.cue('self', 'equals') + 0.2) / 0.4) });
}

function postcard(ctx, y, a, leftName, rightName, c1, c2, note) {
  const k = easeOutBack(clamp(a));
  if (k <= 0) return;
  ctx.save(); ctx.translate(CX, y); ctx.scale(k, k);
  rr(ctx, -420, -110, 840, 220, 18); ctx.fillStyle = 'rgba(243,230,200,0.95)'; ctx.fill();
  ctx.strokeStyle = 'rgba(70,45,20,0.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(120, -80); ctx.lineTo(120, 80); ctx.stroke();
  text(ctx, leftName, -150, -10, { size: 50, weight: 800, family: HAND, color: '#2d5f86', align: 'center' });
  text(ctx, 'asks', -150, 40, { size: 32, weight: 700, family: TYPE, color: '#6b4a2a', align: 'center' });
  text(ctx, '→', -10, 12, { size: 70, weight: 800, family: TYPE, color: '#6b4a2a', align: 'center' });
  text(ctx, rightName, 270, -10, { size: 48, weight: 800, family: HAND, color: '#8a4e1e', align: 'center' });
  text(ctx, 'answers', 270, 40, { size: 32, weight: 700, family: TYPE, color: '#6b4a2a', align: 'center' });
  stamp(ctx, -410, -100, 70, 56, c1, 1); stamp(ctx, 330, -100, 70, 56, c2, 1);
  ctx.restore();
}

function shotUses(ctx, t, env) {
  const ph = env.phase('uses');
  postcard(ctx, 330, (env.cue('uses', 'decoder') + 0.2) / 0.5, 'decoder', 'encoder', '#5DB6E8', '#E0583F');
  postcard(ctx, 640, (env.cue('uses', 'prompts') + 0.5) / 0.5, 'SAM prompts', 'image', '#E8C55D', '#5DB6E8');
  postcard(ctx, 950, (env.cue('uses', 'STTR') + 0.3) / 0.5, 'left pixels', 'right photo', '#7DD19C', '#E0583F');
  void ph;
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  coast(ctx, 0.7);
  city(ctx, A, 'A', SKY); city(ctx, B, 'B', SEPIA);
  for (let k = 0; k < 3; k++) {
    const u = ((t * 0.3 + k / 3) % 1);
    const p = bez(...ROUTE, easeInOut(u));
    envelope(ctx, p[0], p[1], 96, 0.1, '#F3E6C8', WAX, 1);
    const v = ((t * 0.3 + k / 3 + 0.5) % 1);
    const q = bez(...ROUTE, 1 - easeInOut(v));
    envelope(ctx, q[0] + 30, q[1] + 20, 96, -0.1, '#BFE6F8', SKY, 1);
  }
  const a = clamp(ph.local / 0.5), b = clamp((env.cue('lock', 'questions') + 0.2) / 0.6);
  hand(ctx, 'Same machine.', CX, 1010, { size: 84, color: INK, alpha: a });
  hand(ctx, 'Different mailbox.', CX, 1100, { size: 84, color: SKY, alpha: b });
}

const SHOTS = { hook: shotHook, queries: shotQueries, keys: shotKeys, match: shotMatch, grid: shotGrid, self: shotSelf, uses: shotUses, lock: shotLock };

export default defineVideo({
  id: 82,
  accent: 'sky',
  posterBeat: 'grid',
  backdrop: false,
  draw(ctx, t, env) {
    parchment(ctx, t);
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    vignette(ctx, 0.75);
    grain(ctx, t, 0.05);
  },
});
