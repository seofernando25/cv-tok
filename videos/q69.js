// Q69 · "Follow the 138 Million" — format: follow-the-money (film-noir forensic ledger, treemap that morphs params -> FLOPs).
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rr, text, typed, glow, grain, vignette, rng } from '../lib/kit.js';

const PAPER = '#d9c9a2';
const INK = '#2a2014';
const RED = '#b3202a';
const AMBER = '#ffb347';
const SERIF = "Georgia, 'Times New Roman', serif";
const MONO = "'JetBrains Mono', ui-monospace, Menlo, monospace";

// layers: name, params, MACs (millions)
const L = {
  c11: ['conv1_1', 1792, 86.704], c12: ['conv1_2', 36928, 1849.688], c21: ['conv2_1', 73856, 924.844], c22: ['conv2_2', 147584, 1849.688],
  c31: ['conv3_1', 295168, 924.844], c32: ['conv3_2', 590080, 1849.688], c33: ['conv3_3', 590080, 1849.688],
  c41: ['conv4_1', 1180160, 924.844], c42: ['conv4_2', 2359808, 1849.688], c43: ['conv4_3', 2359808, 1849.688],
  c51: ['conv5_1', 2359808, 462.422], c52: ['conv5_2', 2359808, 462.422], c53: ['conv5_3', 2359808, 462.422],
  fc1: ['fc1', 102764544, 102.765], fc2: ['fc2', 16781312, 16.781], fc3: ['fc3', 4097000, 4.097],
};
const ROWS = [['fc1'], ['fc2', 'fc3'], ['c53', 'c52', 'c51', 'c43', 'c42', 'c41'], ['c33', 'c32', 'c31', 'c22', 'c21', 'c12', 'c11']];
const TOTP = Object.values(L).reduce((a, v) => a + v[1], 0);
const TOTF = Object.values(L).reduce((a, v) => a + v[2], 0);
const LEDGER_ORDER = ['c11', 'c12', 'c21', 'c22', 'c31', 'c32', 'c33', 'c41', 'c42', 'c43', 'c51', 'c52', 'c53', 'fc1', 'fc2', 'fc3'];
const TX = 92, TY = 372, TW = 896, TH = 640;

function cellColor(id) {
  if (id === 'fc1') return RED;
  if (id === 'fc2') return '#c9772b';
  if (id === 'fc3') return '#d6a23c';
  const b = id[1];
  return { 1: '#5f7a6c', 2: '#527a7a', 3: '#4b6b85', 4: '#5a5f87', 5: '#6e5a80' }[b];
}

function layout(m) {
  const val = (id) => lerp(L[id][1] / TOTP, L[id][2] / TOTF, m) + 0.004;
  const rowSums = ROWS.map((r) => r.reduce((a, id) => a + val(id), 0));
  const all = rowSums.reduce((a, b) => a + b, 0);
  const out = [];
  let y = TY;
  ROWS.forEach((r, ri) => {
    const h = (rowSums[ri] / all) * TH;
    let x = TX;
    r.forEach((id) => {
      const w = (val(id) / rowSums[ri]) * TW;
      out.push({ id, x, y, w, h });
      x += w;
    });
    y += h;
  });
  return out;
}

function drawCells(ctx, cells, env, o) {
  cells.forEach((c) => {
    const k = o.reveal ? o.reveal(c.id) : 1;
    if (k <= 0) return;
    const w = c.w - 5, h = c.h - 5;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.fillStyle = cellColor(c.id);
    ctx.fillRect(c.x + 2.5, c.y + 2.5, w, h);
    if (o.hot && o.hot(c.id)) {
      ctx.fillStyle = 'rgba(255,200,80,0.35)'; ctx.fillRect(c.x + 2.5, c.y + 2.5, w, h);
      ctx.lineWidth = 6; ctx.strokeStyle = AMBER; ctx.strokeRect(c.x + 5, c.y + 5, w - 5, h - 5);
    } else if (c.id === 'fc1') {
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.rect(c.x + 2.5, c.y + 2.5, w, h); ctx.clip();
      for (let k2 = -h; k2 < w; k2 += 26) { ctx.moveTo(c.x + k2, c.y + h); ctx.lineTo(c.x + k2 + h, c.y); }
      ctx.stroke();
    }
    ctx.restore();
    if (c.id === 'fc1' && c.h > 70) text(ctx, 'FC1', c.x + 18, c.y + 52, { size: 44, weight: 800, family: 'mono', color: '#fff', alpha: k });
    if ((c.id === 'fc2' || c.id === 'fc3') && c.w > 130 && c.h > 60) text(ctx, c.id.toUpperCase(), c.x + 14, c.y + 46, { size: 38, weight: 800, family: 'mono', color: '#1a120a', alpha: k });
  });
}

function paper(ctx, t, x, y, w, h) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#e2d4ad'); g.addColorStop(1, '#c9b78c');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.restore();
  ctx.strokeStyle = 'rgba(90,60,30,0.18)'; ctx.lineWidth = 2;
  for (let yy = y + 40; yy < y + h; yy += 40) { ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(180,40,40,0.4)'; ctx.beginPath(); ctx.moveTo(x + 62, y); ctx.lineTo(x + 62, y + h); ctx.stroke();
  const r = rng(2);
  for (let i = 0; i < 160; i++) { ctx.fillStyle = `rgba(80,50,20,${r() * 0.08})`; ctx.fillRect(x + r() * w, y + r() * h, 2 + r() * 3, 2 + r() * 3); }
}

function stamp(ctx, str, x, y, p, rot = -0.2, size = 96) {
  if (p <= 0) return;
  const s = lerp(2.2, 1, easeOut(clamp(p)));
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s); ctx.globalAlpha = clamp(p * 1.5) * 0.92;
  ctx.font = `800 ${size}px ${MONO}`;
  const w = ctx.measureText(str).width + 50;
  ctx.lineWidth = 10; ctx.strokeStyle = RED; ctx.strokeRect(-w / 2, -size * 0.75, w, size * 1.3);
  ctx.fillStyle = RED; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(str, 0, size * 0.25);
  ctx.restore();
}

function tabs(ctx, m, env) {
  [['PARAMS', 0], ['FLOPs', 1]].forEach(([n, i]) => {
    const on = Math.abs(m - i) < 0.5;
    rr(ctx, 120 + i * 270, 268, 250, 66, 12); ctx.fillStyle = on ? PAPER : '#2a241b'; ctx.fill();
    text(ctx, n, 245 + i * 270, 315, { size: 40, weight: 800, family: 'mono', color: on ? INK : '#8a7a5a', align: 'center', letterSpacing: 3 });
  });
}

function lamp(ctx, t) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(300, -40, 20, 300, 500, 1100);
  g.addColorStop(0, 'rgba(255,190,100,0.35)'); g.addColorStop(1, 'rgba(255,190,100,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 1250);
  ctx.restore();
  // smoke
  const r = rng(6);
  for (let i = 0; i < 14; i++) {
    const x = 700 + r() * 300 + Math.sin(t * 0.4 + i) * 40, y = ((r() * 1200 - t * (20 + r() * 20)) % 1200 + 1200) % 1200;
    ctx.fillStyle = 'rgba(255,255,255,0.025)'; ctx.beginPath(); ctx.arc(x, y, 60 + r() * 60, 0, Math.PI * 2); ctx.fill();
  }
}

function ledger(ctx, t, env, o) {
  paper(ctx, t, 70, 140, 940, 920);
  text(ctx, 'VGG-16 · ACCOUNT BOOK', 110, 205, { size: 44, weight: 800, family: 'mono', color: INK, letterSpacing: 3 });
  text(ctx, 'parameters', 980, 205, { size: 34, weight: 700, family: 'mono', color: '#6a5836', align: 'right' });
  LEDGER_ORDER.forEach((id, i) => {
    const y = 272 + i * 46;
    const a = clamp((o.p * 16 - i) / 1.2);
    const hotFc1 = id === 'fc1' && o.glowFc;
    text(ctx, L[id][0], 110, y, { size: 34, weight: 700, family: 'mono', color: hotFc1 ? RED : INK, alpha: a });
    text(ctx, L[id][1].toLocaleString('en-US'), 980, y, { size: 36, weight: hotFc1 ? 800 : 700, family: 'mono', color: hotFc1 ? RED : INK, align: 'right', alpha: a });
  });
  if (o.bracket) {
    const k = easeOut(clamp(o.bracket));
    ctx.strokeStyle = RED; ctx.lineWidth = 6; ctx.beginPath();
    ctx.moveTo(610, 272 - 28); ctx.lineTo(630, 272 - 28); ctx.lineTo(630, 272 + 12 * 46 + 12 * k - 12 * 1); ctx.lineTo(610, 272 + 12 * 46 + 12 * k - 12 * 1); ctx.stroke();
    text(ctx, '14,714,688', 330, 272 + 6 * 46 + 20, { size: 40, weight: 800, family: 'mono', color: RED, alpha: k });
    text(ctx, '"small change"', 330, 272 + 6 * 46 + 66, { size: 36, weight: 700, family: SERIF, color: RED, alpha: k });
  }
}

function drawMagnifier(ctx, t, env, cells, mx, my, o) {
  const R = 120;
  ctx.save();
  ctx.beginPath(); ctx.arc(mx, my, R, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = PAPER; ctx.fillRect(mx - R, my - R, 2 * R, 2 * R);
  ctx.translate(mx, my); ctx.scale(1.9, 1.9); ctx.translate(-mx, -my);
  drawCells(ctx, cells, env, o);
  ctx.restore();
  ctx.lineWidth = 14; ctx.strokeStyle = '#a8793a'; ctx.beginPath(); ctx.arc(mx, my, R, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = '#f6d9a0'; ctx.beginPath(); ctx.arc(mx, my, R - 6, 0, Math.PI * 2); ctx.stroke();
  ctx.save(); ctx.translate(mx + R * 0.7, my + R * 0.7); ctx.rotate(0.78);
  ctx.fillStyle = '#5a3a16'; ctx.fillRect(0, -14, 180, 28); ctx.restore();
}

function treemapScene(ctx, t, env, m, o = {}) {
  paper(ctx, t, 70, 340, 940, 700);
  tabs(ctx, m, env);
  const cells = layout(m);
  drawCells(ctx, cells, env, o);
  if (o.readout) {
    const fc1 = cells.find((c) => c.id === 'fc1');
    void fc1;
    const share = lerp(L.fc1[1] / TOTP, L.fc1[2] / TOTF, m);
    text(ctx, 'FC1 share of ' + (m < 0.5 ? 'params' : 'FLOPs'), 100, 1085, { size: 36, weight: 700, family: 'mono', color: '#c9b78c' });
    text(ctx, (share * 100).toFixed(1) + '%', 980, 1090, { size: 64, weight: 800, family: 'mono', color: m < 0.5 ? '#ff6a6a' : AMBER, align: 'right' });
  }
  return cells;
}

function drawHook(ctx, t, env) {
  const p = env.phase('hook');
  ledger(ctx, t, env, { p: clamp(p.local / 2.4) });
  const q = easeOutBack(clamp((p.local - 0.2) / 0.6));
  ctx.save(); ctx.translate(540, 1115); ctx.scale(clamp(q), clamp(q), 1);
  ctx.restore();
  glow(ctx, AMBER, 20, () => text(ctx, typed('138,357,544', clamp(p.local / 1.4)), 540, 1118, { size: 76, weight: 800, family: 'mono', color: AMBER, align: 'center' }));
  stamp(ctx, 'MISSING?', 700, 620, clamp((p.local - 2.4) / 0.4), -0.15, 100);
}

function drawLedgerBeat(ctx, t, env) {
  const p = env.phase('ledger');
  ledger(ctx, t, env, { p: 1, bracket: clamp((env.cue('ledger', 'convolutions') - 0.2) / 1.2) });
  glow(ctx, AMBER, 20, () => text(ctx, '138,357,544', 540, 1118, { size: 76, weight: 800, family: 'mono', color: AMBER, align: 'center' }));
  void p;
}

function drawFc1(ctx, t, env) {
  const p = env.phase('fc1');
  const k = easeOut(clamp(p.local / 1.2));
  const cells = treemapScene(ctx, t, env, 0, { reveal: (id) => (id === 'fc1' ? clamp(env.cue('fc1', 'found') / 0.3 + 0.2) * 0 + clamp(k * 2) : clamp(k * 2 - 0.5)), readout: true });
  const fc1 = cells.find((c) => c.id === 'fc1');
  const mp = easeInOut(clamp((p.local - 0.8) / 1.0));
  drawMagnifier(ctx, t, env, cells, lerp(780, fc1.x + fc1.w * 0.6, mp), lerp(1000, fc1.y + fc1.h * 0.5, mp), { reveal: () => 1 });
  stamp(ctx, 'FC1: 74%', 600, 560, clamp((env.cue('fc1', 'seventy') + 0.3) / 0.35), -0.12, 104);
}

function drawFc23(ctx, t, env) {
  const cells = treemapScene(ctx, t, env, 0, { hot: (id) => id === 'fc2' || id === 'fc3', readout: false });
  const a = clamp(env.cue('fc23', 'total') / 0.6);
  if (a > 0) text(ctx, '138,357,544', 540, 1118, { size: 72, weight: 800, family: 'mono', color: AMBER, align: 'center', alpha: a });
  void cells;
}

function drawTwist(ctx, t, env) {
  const p = env.phase('twist');
  const m = 0;
  treemapScene(ctx, t, env, m, { readout: false });
  const s = easeOut(clamp(p.local / 0.4));
  ctx.fillStyle = `rgba(5,4,3,${0.55 * s})`; ctx.fillRect(0, 0, W, 1200);
  stamp(ctx, 'CASE CLOSED', 540, 620, clamp(p.local / 0.4), -0.1, 100);
  const x = clamp((env.cue('twist', 'not') - 0.2) / 0.3);
  if (x > 0) {
    ctx.strokeStyle = AMBER; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(110, 600); ctx.lineTo(110 + 860 * x, 600 + 40 * x); ctx.stroke();
  }
  const e = easeOutBack(clamp(env.cue('twist', 'electricity') / 0.5));
  if (e > 0) glow(ctx, AMBER, 30, () => text(ctx, 'THE ELECTRICITY BILL', 540, 860, { size: 64, weight: 800, family: 'mono', color: AMBER, align: 'center', alpha: clamp(e) }));
}

function drawFlops(ctx, t, env) {
  const p = env.phase('flops');
  const m = easeInOut(clamp((p.local - 0.9) / 2.4));
  treemapScene(ctx, t, env, m, { readout: true });
}

function drawEarly(ctx, t, env) {
  const hot = (id) => id[0] === 'c';
  const cells = treemapScene(ctx, t, env, 1, { readout: true, hot: (id) => hot(id) && clamp(env.cue('early', 'early') + 0.5) > 0.3 });
  const mp = easeInOut(clamp(env.phase('early').local / 1.2));
  const c = cells.find((q) => q.id === 'c42');
  drawMagnifier(ctx, t, env, cells, lerp(200, c.x + c.w / 2, mp), lerp(1000, c.y + c.h / 2, mp), { hot });
  const b = clamp(env.cue('early', 'billion') / 0.5);
  if (b > 0) text(ctx, '≈ 15 billion multiply-adds', 540, 1135, { size: 44, weight: 800, family: 'mono', color: AMBER, align: 'center', alpha: b });
}

function drawWhy(ctx, t, env) {
  paper(ctx, t, 70, 190, 940, 900);
  const p = env.phase('why');
  // left: conv weight reused
  text(ctx, 'CONV WEIGHT', 300, 270, { size: 38, weight: 800, family: 'mono', color: INK, align: 'center' });
  text(ctx, 'FC WEIGHT', 780, 270, { size: 38, weight: 800, family: 'mono', color: INK, align: 'center' });
  const gx = 120, gy = 320, cs = 54;
  const reuse = Math.floor(clamp(env.cue('why', 'reused') / 2.0 + 0.05) * 25);
  for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) {
    const idx = j * 7 + i;
    ctx.strokeStyle = 'rgba(42,32,20,0.35)'; ctx.lineWidth = 2; ctx.strokeRect(gx + i * cs, gy + j * cs, cs, cs);
    if (idx < Math.min(49, reuse * 2)) { ctx.fillStyle = 'rgba(179,32,42,0.55)'; ctx.fillRect(gx + i * cs + 8, gy + j * cs + 8, cs - 16, cs - 16); }
  }
  const pos = Math.floor(clamp(p.local / 4) * 48.99);
  ctx.lineWidth = 6; ctx.strokeStyle = '#1b6e5f'; ctx.strokeRect(gx + (pos % 7) * cs - 6, gy + Math.floor(pos / 7) * cs - 6, cs * 1.6, cs * 1.6);
  text(ctx, 'reused everywhere', 300, 770, { size: 36, weight: 700, family: 'mono', color: INK, align: 'center' });
  text(ctx, 'e.g. 50,176 uses', 300, 830, { size: 44, weight: 800, family: 'mono', color: RED, align: 'center' });
  text(ctx, '(224×224 positions)', 300, 880, { size: 34, weight: 700, family: 'mono', color: '#6a5836', align: 'center' });
  // right: fc dense: each weight one edge
  const r = rng(3);
  const ins = [], outs = [];
  for (let i = 0; i < 7; i++) { ins.push([640, 350 + i * 62]); outs.push([920, 380 + i * 55]); }
  ctx.strokeStyle = 'rgba(42,32,20,0.35)'; ctx.lineWidth = 2;
  ins.forEach((a) => outs.forEach((b) => { ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }));
  const hi = Math.floor(env.t * 2) % 49;
  ctx.strokeStyle = RED; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(...ins[hi % 7]); ctx.lineTo(...outs[Math.floor(hi / 7)]); ctx.stroke();
  [...ins, ...outs].forEach(([x, y]) => { ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill(); });
  text(ctx, 'one per edge', 780, 770, { size: 36, weight: 700, family: 'mono', color: INK, align: 'center' });
  text(ctx, 'used once', 780, 830, { size: 44, weight: 800, family: 'mono', color: RED, align: 'center' });
  void r;
  const f = clamp(env.cue('why', 'few') / 0.5);
  if (f > 0) { text(ctx, 'many weights, few uses', 540, 960, { size: 38, weight: 800, family: 'mono', color: INK, align: 'center', alpha: f }); text(ctx, 'few weights, many uses', 540, 1015, { size: 38, weight: 800, family: 'mono', color: RED, align: 'center', alpha: f }); }
}

function drawLock(ctx, t, env) {
  const p = env.phase('lock');
  [['MEMORY', 'FC1', RED, 0, 'memory'], ['TIME', 'EARLY CONVS', AMBER, 1, 'time']].forEach(([a, b, col, i, cue]) => {
    const k = easeOutBack(clamp((env.cue('lock', cue) + 0.1) / 0.5));
    const y = 260 + i * 400;
    ctx.save(); ctx.translate(540, y + 150); ctx.scale(clamp(k), clamp(k), 1);
    paper(ctx, t, -440, -150, 880, 300);
    text(ctx, 'LEDGER · ' + a, -400, -60, { size: 42, weight: 700, family: 'mono', color: '#6a5836', letterSpacing: 3 });
    text(ctx, b, -400, 70, { size: 110, weight: 800, family: 'mono', color: col === AMBER ? '#9a5a00' : RED });
    ctx.restore();
    if (k > 0.7) stamp(ctx, i ? 'GUILTY' : 'GUILTY', 700, y + 270, clamp((k - 0.7) * 3), i ? 0.1 : -0.12, 56);
  });
  void p;
}

const SHOTS = { hook: drawHook, ledger: drawLedgerBeat, fc1: drawFc1, fc23: drawFc23, twist: drawTwist, flops: drawFlops, early: drawEarly, why: drawWhy, lock: drawLock };

export default defineVideo({
  id: 69,
  backdrop: false,
  draw(ctx, t, env) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#171310'); g.addColorStop(1, '#070605');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // venetian blind light
    ctx.fillStyle = 'rgba(255,190,100,0.035)';
    for (let i = 0; i < 12; i++) ctx.fillRect(0, 60 + i * 100 + Math.sin(t * 0.3) * 6, W, 42);
    (SHOTS[env.key] || drawLock)(ctx, t, env);
    lamp(ctx, t);
    const fade = ctx.createLinearGradient(0, 1150, 0, 1215);
    fade.addColorStop(0, 'rgba(7,6,5,0)'); fade.addColorStop(1, 'rgba(7,6,5,1)');
    ctx.fillStyle = fade; ctx.fillRect(0, 1150, W, 770);
    vignette(ctx, 0.7);
    grain(ctx, t, 0.09);
  },
});
