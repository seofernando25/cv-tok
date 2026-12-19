// Q78 · Self-attention Q/K/V — library-checkout. World: candlelit library, parchment index cards, serif type, books on shelves.
import { defineVideo, W, H, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, rr, text, withAlpha, grain, vignette, glow } from '../lib/kit.js';

const CX = W / 2;
const SERIF = "Georgia, 'Iowan Old Style', 'Times New Roman', serif";
const PARCH = '#f1dfb8', INK = '#3a2813', GOLD = '#ffbf5a', GREEN = '#2e8b62';
const TOKS = [
  { w: 'river', col: '#69b3e0', v: [1.0, 0.1] },
  { w: 'bank', col: '#ffb347', v: [0.4, 0.8] },
  { w: 'loan', col: '#59c98f', v: [0.0, 1.0] },
];
const Q = [[1.0, 0.2], [0.3, 1.2], [0.0, 1.3]];
const K = [[1.2, 0.0], [0.6, 0.6], [0.0, 1.4]];
const SC = Q.map((q) => K.map((k) => q[0] * k[0] + q[1] * k[1]));
const SCALED = SC.map((r) => r.map((x) => x / Math.SQRT2));
const SM = SCALED.map((r) => { const e = r.map(Math.exp); const s = e.reduce((a, b) => a + b); return e.map((x) => x / s); });
const OUT = SM.map((w) => [0, 1].map((d) => w.reduce((a, wi, j) => a + wi * TOKS[j].v[d], 0)));
const f2 = (x) => x.toFixed(2);
const serif = (ctx, s, x, y, o = {}) => text(ctx, s, x, y, { family: SERIF, weight: 700, color: PARCH, align: 'center', ...o });

function card(ctx, x, y, w, h, { fill = PARCH, rot = 0, alpha = 1, glowC = null } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot); ctx.translate(-w / 2, -h / 2);
  ctx.shadowColor = glowC || 'rgba(0,0,0,0.55)'; ctx.shadowBlur = glowC ? 36 : 26; ctx.shadowOffsetY = glowC ? 0 : 12;
  rr(ctx, 0, 0, w, h, 10); ctx.fillStyle = fill; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(90,55,20,0.3)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

function book(ctx, x, y, w, h, col, label, { alpha = 1, rot = 0 } = {}) {
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); ctx.rotate(rot);
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 10;
  rr(ctx, -w / 2, -h / 2, w, h, 8); ctx.fillStyle = col; ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(-w / 2, -h / 2, 16, h);
  ctx.fillStyle = 'rgba(255,240,200,0.6)'; ctx.fillRect(-w / 2 + 26, -h / 2 + 22, w - 52, 6); ctx.fillRect(-w / 2 + 26, h / 2 - 28, w - 52, 6);
  ctx.save(); ctx.rotate(-Math.PI / 2);
  text(ctx, label, 0, 14, { size: 46, family: SERIF, weight: 700, color: '#2a1a0a', align: 'center' });
  ctx.restore();
  ctx.restore();
}

function room(ctx, t, env) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2a1a0c'); g.addColorStop(0.55, '#14231b'); g.addColorStop(1, '#070d0a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // shelves with spines, slow parallax
  const r = rng(21);
  const sx = Math.sin(t * 0.08) * 14;
  for (let row = 0; row < 7; row++) {
    const y = 90 + row * 230;
    let x = -20 + sx * (row % 2 ? 1 : -1);
    while (x < W + 20) {
      const w = 26 + r() * 34, h = 120 + r() * 80, hue = r();
      const cols = ['#5a2e1c', '#2d4a3a', '#6b4a22', '#3a2a4a', '#7a3b2a', '#27403f'];
      ctx.fillStyle = cols[Math.floor(hue * cols.length)]; ctx.globalAlpha = 0.55;
      ctx.fillRect(x, y + 190 - h, w - 3, h);
      ctx.fillStyle = 'rgba(255,215,140,0.25)'; ctx.fillRect(x + 5, y + 190 - h + 18, w - 13, 4);
      x += w;
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#1a0f06'; ctx.fillRect(0, y + 190, W, 22);
  }
  // darken toward the caption + meta bands
  const dk = ctx.createLinearGradient(0, 1060, 0, 1300);
  dk.addColorStop(0, 'rgba(6,8,6,0)'); dk.addColorStop(1, 'rgba(6,8,6,0.96)');
  ctx.fillStyle = dk; ctx.fillRect(0, 1060, W, H - 1060);
  // candle glow
  const fl = 0.85 + 0.15 * Math.sin(t * 9) * Math.sin(t * 5.3);
  const cg = ctx.createRadialGradient(150, 260, 10, 150, 260, 760);
  cg.addColorStop(0, `rgba(255,170,70,${0.34 * fl})`); cg.addColorStop(1, 'rgba(255,170,70,0)');
  ctx.fillStyle = cg; ctx.fillRect(0, 0, W, 1250);
  // dust motes
  const d = rng(9);
  for (let i = 0; i < 46; i++) {
    const x = (d() * W + Math.sin(t * 0.3 + i) * 30) % W, y = ((d() * 1300 - t * (8 + d() * 14)) % 1300 + 1300) % 1300;
    ctx.fillStyle = `rgba(255,220,160,${0.12 + 0.3 * d()})`; ctx.beginPath(); ctx.arc(x, y, 2 + d() * 2.5, 0, 6.3); ctx.fill();
  }
}

function matrix(ctx, x, y, rows, cols, vals, { cell = 70, cellH = 0, col = GOLD, size = 34, alpha = 1, rowCols = null } = {}) {
  ctx.save(); ctx.globalAlpha *= alpha;
  const ch = cellH || cell; const w = cols * cell + 24, h = rows * ch + 12;
  ctx.strokeStyle = col; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x + 14, y); ctx.lineTo(x, y); ctx.lineTo(x, y + h); ctx.lineTo(x + 14, y + h); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + w - 14, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - 14, y + h); ctx.stroke();
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    text(ctx, vals ? vals[r][c] : '', x + 12 + c * cell + cell / 2, y + 6 + r * ch + ch / 2 + 12, { size, weight: 700, family: 'mono', color: rowCols ? rowCols[r] : PARCH, align: 'center' });
  }
  ctx.restore();
  return { w, h };
}

function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  // tokens enter as luggage-tagged books walking through the door
  const doorG = ctx.createLinearGradient(0, 350, 0, 1000);
  doorG.addColorStop(0, 'rgba(255,190,90,0.0)'); doorG.addColorStop(1, 'rgba(255,190,90,0.35)');
  ctx.fillStyle = doorG; rr(ctx, CX - 280, 260, 560, 860, 280); ctx.fill();
  ctx.strokeStyle = 'rgba(255,200,120,0.6)'; ctx.lineWidth = 8; rr(ctx, CX - 280, 260, 560, 860, 280); ctx.stroke();
  TOKS.forEach((tk, i) => {
    const k = clamp((ph.local - 0.15 - i * 0.4) / 0.9);
    const y = lerp(760, 940, easeOut(k)), sc = lerp(0.5, 1, easeOut(k));
    ctx.save(); ctx.translate(CX + (i - 1) * 270, y); ctx.scale(sc, sc);
    ctx.globalAlpha = clamp(k * 2);
    card(ctx, -120, -50, 240, 100, { fill: PARCH, rot: (i - 1) * 0.06 });
    ctx.fillStyle = tk.col; ctx.fillRect(-120, 40, 240, 10);
    serif(ctx, tk.w, 0, 20, { size: 62, color: INK });
    ctx.restore();
  });
  serif(ctx, 'THE READING ROOM', CX, 215, { size: 54, color: GOLD, letterSpacing: 8 });
}

function shotRoles(ctx, t, env) {
  card(ctx, CX - 190, 230, 380, 140, { glowC: 'rgba(255,190,90,0.7)' });
  serif(ctx, 'bank', CX, 330, { size: 96, color: INK });
  const items = [
    { w: 'reader', sub: 'Q · query', col: '#ff9a62', draw: (x, y) => { ctx.fillStyle = '#ff9a62'; ctx.beginPath(); ctx.arc(x - 30, y - 70, 40, 0, 6.3); ctx.fill(); rr(ctx, x - 80, y - 20, 100, 110, 30); ctx.fill(); ctx.strokeStyle = PARCH; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(x + 60, y - 30, 38, 0, 6.3); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x + 86, y - 4); ctx.lineTo(x + 130, y + 40); ctx.stroke(); } },
    { w: 'card', sub: 'K · key', col: GOLD, draw: (x, y) => { card(ctx, x - 110, y - 80, 220, 160, { fill: PARCH }); ctx.fillStyle = 'rgba(90,55,20,0.6)'; for (let i = 0; i < 4; i++) ctx.fillRect(x - 80, y - 40 + i * 28, i === 0 ? 120 : 160, 6); } },
    { w: 'book', sub: 'V · value', col: '#59c98f', draw: (x, y) => book(ctx, x, y, 130, 190, '#3c8f6a', '', {}) },
  ];
  items.forEach((it, i) => {
    const cue = env.cue('roles', it.w === 'card' ? 'card' : it.w);
    const k = easeOutBack(clamp(cue / 0.5));
    if (k <= 0) return;
    const x = 200 + i * 340, y = 760;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-x, -y);
    ctx.strokeStyle = withAlpha(it.col, 0.6); ctx.lineWidth = 4; ctx.setLineDash([10, 10]);
    ctx.beginPath(); ctx.moveTo(CX, 380); ctx.lineTo(x, y - 160); ctx.stroke(); ctx.setLineDash([]);
    it.draw(x, y);
    serif(ctx, it.sub, x, y + 170, { size: 46, color: it.col });
    ctx.restore();
  });
}

function shotProject(ctx, t, env) {
  const ph = env.phase('project');
  const xs = TOKS.map((tk) => tk.w);
  serif(ctx, 'X', 150, 250, { size: 70, color: GOLD });
  TOKS.forEach((tk, i) => { rr(ctx, 70, 290 + i * 150, 160, 120, 14); ctx.fillStyle = tk.col; ctx.fill(); serif(ctx, tk.w, 150, 365 + i * 150, { size: 42, color: '#2a1a0a' }); });
  const rowsDef = [['Q', 'W_Q', Q, '#ff9a62', 'queries', 'W Q'], ['K', 'W_K', K, GOLD, 'keys', 'W K'], ['V', 'W_V', TOKS.map((x) => x.v), '#59c98f', 'values', 'W V']];
  rowsDef.forEach(([n, w, M, col, nm], i) => {
    const k = easeOut(clamp((ph.local - 0.5 - i * 0.55) / 0.7));
    const y = 270 + i * 290;
    ctx.save(); ctx.globalAlpha = k;
    ctx.strokeStyle = col; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(250, 475); ctx.bezierCurveTo(330, 475, 300, y + 120, 380, y + 120); ctx.stroke();
    card(ctx, 380, y + 40, 150, 160, { fill: col });
    serif(ctx, w.replace('_', ' '), 455, y + 135, { size: 40, color: '#2a1a0a' });
    ctx.fillStyle = col; ctx.font = '60px serif';
    serif(ctx, '=', 585, y + 135, { size: 70, color: col });
    serif(ctx, n, 660, y + 135, { size: 80, color: col });
    matrix(ctx, 700, y + 8, 3, 2, M.map((r) => r.map(f2)), { cell: 140, cellH: 84, col, size: 40, rowCols: TOKS.map((x) => x.col) });
    serif(ctx, nm, 455, y + 235, { size: 36, color: col, alpha: 0.9 });
    ctx.restore();
  });
}

function shotMatch(ctx, t, env) {
  const ph = env.phase('match');
  const x0 = 290, y0 = 470, s = 210;
  serif(ctx, 'Q K^T', CX, 250, { size: 74, color: GOLD });
  serif(ctx, 'keys (cards)', x0 + 1.5 * s, 345, { size: 38, color: '#e5c788' });
  TOKS.forEach((tk, j) => { rr(ctx, x0 + j * s + 12, 370, s - 24, 70, 10); ctx.fillStyle = tk.col; ctx.fill(); serif(ctx, tk.w, x0 + j * s + s / 2, 420, { size: 40, color: '#2a1a0a' }); });
  TOKS.forEach((tk, i) => { rr(ctx, 70, y0 + i * s + 12, 190, s - 24, 10); ctx.fillStyle = tk.col; ctx.fill(); serif(ctx, tk.w, 165, y0 + i * s + s / 2 + 14, { size: 40, color: '#2a1a0a' }); });
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const k = easeOutBack(clamp((ph.local - 0.4 - (i * 3 + j) * 0.12) / 0.4));
    if (k <= 0) continue;
    const v = SC[i][j], x = x0 + j * s, y = y0 + i * s;
    ctx.save(); ctx.translate(x + s / 2, y + s / 2); ctx.scale(k, k);
    rr(ctx, -s / 2 + 8, -s / 2 + 8, s - 16, s - 16, 14);
    const hot = clamp(v / 1.9);
    ctx.fillStyle = `rgba(255,${Math.round(190 - 60 * hot)},${Math.round(90 - 40 * hot)},${0.18 + 0.7 * hot})`; ctx.fill();
    ctx.lineWidth = i === 1 ? 5 : 2; ctx.strokeStyle = i === 1 ? GOLD : 'rgba(255,220,160,0.4)'; ctx.stroke();
    text(ctx, f2(v), 0, 16, { size: 56, weight: 800, family: 'mono', color: '#fff6e0', align: 'center' });
    ctx.restore();
  }
  serif(ctx, 'bank asks everyone', CX + 110, 1140, { size: 40, color: GOLD, alpha: clamp(env.cue('match', 'checks') / 0.5) });
  serif(ctx, 'queries', 165, 440, { size: 34, color: '#e5c788' });
}

function shotSoftmax(ctx, t, env) {
  const ph = env.phase('softmax');
  const row = 1;
  const sc = easeInOut(clamp(env.cue('softmax', 'root') / 0.9));
  const sm = easeInOut(clamp(env.cue('softmax', 'softmax') / 1.0));
  serif(ctx, 'bank\u2019s row', CX, 235, { size: 56, color: TOKS[1].col });
  const bx = [190, 540, 890], base = 900, maxH = 520;
  TOKS.forEach((tk, j) => {
    const raw = SC[row][j], scaled = SCALED[row][j];
    const hRaw = raw / 1.9 * maxH, hSc = scaled / 1.9 * maxH, hSm = SM[row][j] * maxH * 1.2;
    const h = lerp(lerp(hRaw, hSc, sc), hSm, sm);
    const col = tk.col;
    const val = sm > 0.5 ? f2(SM[row][j]) : f2(sc > 0.5 ? scaled : raw);
    const g = ctx.createLinearGradient(0, base - h, 0, base); g.addColorStop(0, col); g.addColorStop(1, withAlpha(col, 0.35));
    rr(ctx, bx[j] - 85, base - h, 170, h, 14); ctx.fillStyle = g; ctx.fill();
    text(ctx, val, bx[j], base - h - 22, { size: 54, weight: 800, family: 'mono', color: '#fff6e0', align: 'center' });
    serif(ctx, tk.w, bx[j], base + 62, { size: 46, color: col });
  });
  ctx.strokeStyle = 'rgba(255,220,160,0.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(100, base); ctx.lineTo(980, base); ctx.stroke();
  const stage = sm > 0.5 ? 'softmax  ·  row sums to 1.00' : sc > 0.5 ? 'divided by root d_k  (1.41)' : 'raw scores';
  serif(ctx, stage, CX, 1075, { size: 46, color: GOLD });
}

function shotLend(ctx, t, env) {
  const ph = env.phase('lend');
  const row = 1;
  serif(ctx, 'the shelf', CX, 225, { size: 44, color: '#e5c788' });
  ctx.fillStyle = '#2a1608'; ctx.fillRect(70, 560, 940, 24);
  const go = easeInOut(clamp((ph.local - 0.4) / 1.6));
  TOKS.forEach((tk, j) => {
    const w = SM[row][j];
    const x = 230 + j * 310;
    const y = lerp(450, 450 + 420 * w * 1.7, go);
    book(ctx, x, y, 140, 200, tk.col, tk.w, { rot: -0.05 * go * (j - 1) });
    text(ctx, f2(w), x, 330, { size: 52, weight: 800, family: 'mono', color: '#fff6e0', align: 'center', alpha: go });
    // dotted pull line to reader
    ctx.strokeStyle = withAlpha(tk.col, 0.6 * go); ctx.lineWidth = 3 + 14 * w * go; ctx.setLineDash([2, 12]); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y + 90); ctx.lineTo(CX, 960); ctx.stroke(); ctx.setLineDash([]);
  });
  // output card with mixed colour
  const mix = TOKS.reduce((a, tk, j) => { const c = parseInt(tk.col.slice(1), 16); const w = SM[row][j]; return [a[0] + w * (c >> 16), a[1] + w * ((c >> 8) & 255), a[2] + w * (c & 255)]; }, [0, 0, 0]);
  const mc = `rgb(${mix.map(Math.round).join(',')})`;
  card(ctx, CX - 320, 940, 640, 190, { fill: PARCH, alpha: go, glowC: withAlpha(GOLD, 0.7) });
  ctx.fillStyle = mc; ctx.globalAlpha = go; rr(ctx, CX - 290, 970, 120, 130, 12); ctx.fill(); ctx.globalAlpha = 1;
  serif(ctx, `out = (${f2(OUT[row][0])}, ${f2(OUT[row][1])})`, CX + 90, 1050, { size: 54, color: INK, alpha: go });
}

function shotContrast(ctx, t, env) {
  const rows = [['convolution', 'fixed neighbours · fixed weights', 'local'], ['RNN', 'one token at a time', 'seq'], ['attention', 'whole shelf · weights from content · n squared', 'all']];
  rows.forEach(([nm, sub, kind], i) => {
    const y = 330 + i * 330;
    const k = easeOut(clamp((env.cue('contrast', i === 0 ? 'convolution' : i === 1 ? 'RNN' : 'Attention') + 0.15) / 0.5));
    ctx.save(); ctx.globalAlpha = k;
    card(ctx, 60, y - 130, 960, 280, { fill: 'rgba(30,22,10,0.78)' });
    serif(ctx, nm, 90, y - 70, { size: 54, color: i === 2 ? GOLD : '#e5c788', align: 'left' });
    serif(ctx, sub, 90, y + 125, { size: 34, color: '#d4b87a', align: 'left' });
    const xs = [0, 1, 2, 3, 4, 5, 6].map((n) => 150 + n * 130);
    xs.forEach((x, n) => { ctx.fillStyle = n === 3 ? GOLD : '#c9a463'; ctx.beginPath(); ctx.arc(x, y + 30, 26, 0, 6.3); ctx.fill(); });
    if (kind === 'local') { ctx.strokeStyle = '#ff9a62'; ctx.lineWidth = 7; rr(ctx, xs[2] - 44, y - 22, 264, 104, 26); ctx.stroke(); }
    if (kind === 'seq') {
      const a = (t * 1.6) % 7; ctx.strokeStyle = '#c9a463'; ctx.lineWidth = 5;
      for (let n = 0; n < 6; n++) { ctx.beginPath(); ctx.moveTo(xs[n] + 30, y + 30); ctx.lineTo(xs[n + 1] - 30, y + 30); ctx.stroke(); }
      ctx.fillStyle = '#ff9a62'; ctx.beginPath(); ctx.arc(150 + Math.min(a, 6) * 130, y + 30, 16, 0, 6.3); ctx.fill();
    }
    if (kind === 'all') {
      ctx.strokeStyle = withAlpha(GOLD, 0.5); ctx.lineWidth = 3;
      for (let a = 0; a < 7; a++) for (let b = a + 1; b < 7; b++) { ctx.beginPath(); ctx.moveTo(xs[a], y + 30); ctx.quadraticCurveTo((xs[a] + xs[b]) / 2, y - 40 - (b - a) * 12, xs[b], y + 30); ctx.stroke(); }
    }
    ctx.restore();
  });
}

function shotLock(ctx, t, env) {
  const lines = [['Ask.', 'Ask', '#ff9a62'], ['Match.', 'Match', GOLD], ['Borrow.', 'Borrow', '#59c98f']];
  lines.forEach(([s, cue, c], i) => {
    const k = easeOutBack(clamp((env.cue('lock', cue) + 0.1) / 0.5));
    if (k <= 0) return;
    ctx.save(); ctx.translate(CX, 340 + i * 190); ctx.scale(k, k);
    glow(ctx, c, 30, () => serif(ctx, s, 0, 0, { size: 170, color: c }));
    ctx.restore();
  });
  const k = clamp(env.cue('lock', 'Every') / 0.6);
  TOKS.forEach((tk, i) => {
    card(ctx, 90 + i * 300, 900, 270, 110, { alpha: k, rot: (i - 1) * 0.05 });
    ctx.globalAlpha = k; serif(ctx, tk.w, 225 + i * 300, 972, { size: 56, color: INK }); ctx.globalAlpha = 1;
  });
  serif(ctx, 'reader  +  book', CX, 1090, { size: 50, color: GOLD, alpha: k });
}

const SHOTS = { hook: shotHook, roles: shotRoles, project: shotProject, match: shotMatch, softmax: shotSoftmax, lend: shotLend, contrast: shotContrast, lock: shotLock };

export default defineVideo({
  id: 78,
  accent: 'amber',
  posterBeat: 'lend',
  backdrop: false,
  draw(ctx, t, env) {
    room(ctx, t, env);
    const ph = env.phase(env.key);
    const fade = clamp(ph.local / 0.35);
    ctx.save();
    ctx.globalAlpha = fade;
    const z = lerp(1.04, 1, easeOut(clamp(ph.local / 1.2)));
    ctx.translate(CX, 640); ctx.scale(z, z); ctx.translate(-CX, -640);
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    ctx.restore();
    vignette(ctx, 0.6);
    grain(ctx, t, 0.05);
  },
});
