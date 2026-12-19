// Q91 · wedding-seating — ivory, gold and blush: a planner balances a seating matrix (Sinkhorn) and adds a dustbin table.
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, glow } from '../lib/kit.js';

const IVORY = '#f6efe0', IVORY2 = '#ebe0c8', GOLD = '#b8892b', GOLD_L = '#e6c067', INK = '#3b2a1a', BLUSH = '#d9667d', SAGE = '#6f8f6a';
const CX = W / 2;
const SERIF = 'Georgia, "Times New Roman", serif';

function serif(ctx, str, x, y, { size = 48, color = INK, align = 'center', italic = false, weight = 700, alpha = 1, spacing = 0 } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${SERIF}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function heart(ctx, x, y, r, fill, alpha = 1) {
  if (r <= 0.5) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y + r * 0.1);
  ctx.beginPath();
  ctx.moveTo(0, r * 0.9);
  ctx.bezierCurveTo(-r * 1.3, r * 0.1, -r * 0.9, -r * 0.95, 0, -r * 0.4);
  ctx.bezierCurveTo(r * 0.9, -r * 0.95, r * 1.3, r * 0.1, 0, r * 0.9);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = GOLD;
  ctx.stroke();
  ctx.restore();
}

function background(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, IVORY);
  g.addColorStop(1, IVORY2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // damask-ish diamond lattice
  ctx.save();
  ctx.strokeStyle = 'rgba(184,137,43,0.10)';
  ctx.lineWidth = 2;
  for (let i = -4; i < 14; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 120, 0); ctx.lineTo(i * 120 + 960, H);
    ctx.moveTo(i * 120 + 960, 0); ctx.lineTo(i * 120, H);
    ctx.stroke();
  }
  ctx.restore();
  // wine velvet curtain for the lower third (keeps the caption band calm)
  const vg = ctx.createLinearGradient(0, 1130, 0, 1250);
  vg.addColorStop(0, 'rgba(38,18,30,0)');
  vg.addColorStop(1, 'rgba(38,18,30,1)');
  ctx.fillStyle = vg; ctx.fillRect(0, 1130, W, 120);
  ctx.fillStyle = '#261220'; ctx.fillRect(0, 1250, W, H - 1250);
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(90,40,60,0.35)' : 'rgba(60,24,40,0.35)';
    ctx.fillRect(i * 80, 1250, 80, H - 1250);
  }
  ctx.strokeStyle = 'rgba(184,137,43,0.6)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 1250); ctx.lineTo(W, 1250); ctx.stroke();
  // gold frame
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 6;
  ctx.strokeRect(36, 36, W - 72, 1214 - 36);
  ctx.lineWidth = 2;
  ctx.strokeRect(54, 54, W - 108, 1214 - 54);
  // string lights
  const r = rng(11);
  for (let i = 0; i < 12; i++) {
    const x = 90 + i * 85, y = 90 + Math.sin(i * 0.9) * 14 + 28;
    const tw = 0.6 + 0.4 * Math.sin(t * 2 + i * 1.7);
    ctx.fillStyle = `rgba(255,214,120,${0.35 + tw * 0.5})`;
    ctx.beginPath(); ctx.arc(x, y, 8 + tw * 3, 0, 7); ctx.fill();
  }
  r();
}

function confetti(ctx, t, t0, n = 70) {
  const lt = t - t0;
  if (lt < 0 || lt > 4) return;
  const r = rng(5);
  const cols = [GOLD_L, BLUSH, SAGE, '#ffffff', GOLD];
  for (let i = 0; i < n; i++) {
    const vx = (r() - 0.5) * 900, vy = -400 - r() * 700, rot = r() * 6;
    const x = CX + vx * lt * 0.6, y = 420 + vy * lt + 900 * lt * lt * 0.5;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot + lt * 6);
    ctx.globalAlpha = clamp(1 - lt / 4);
    ctx.fillStyle = cols[i % 5];
    ctx.fillRect(-9, -5, 18, 10);
    ctx.restore();
  }
}

const K = [[2, 1], [1, 2]];
const NAMES = ['Ava', 'Ben', 'Cal'];
const TABLES = ['Table 1', 'Table 2', 'Door'];

/** The seating matrix. a = row-normalise progress, d = dustbin progress. */
function matrix(ctx, t, { a = 0, d = 0, alpha = 1, showSums = true, sumsOne = false }) {
  const n = d > 0.01 ? 3 : 2;
  const s = lerp(270, 185, d);
  const x0 = lerp(310, 255, d), y0 = 500;
  const D3 = [[0.6, 0.3, 0.1], [0.3, 0.6, 0.1], [0.1, 0.1, 0.8]];
  ctx.save();
  ctx.globalAlpha *= alpha;
  // table headers
  for (let c = 0; c < n; c++) {
    const cx = x0 + c * s + s / 2;
    const isDust = c === 2;
    const k = isDust ? easeOutBack(clamp(d * 1.4 - 0.2)) : 1;
    ctx.save();
    ctx.globalAlpha *= clamp(k);
    ctx.beginPath(); ctx.arc(cx, y0 - 80, 50 * clamp(k), 0, 7);
    ctx.fillStyle = isDust ? '#d8d2c4' : '#fffaf0'; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = isDust ? '#8a8575' : GOLD; ctx.stroke();
    serif(ctx, isDust ? 'bin' : String(c + 1), cx, y0 - 66, { size: 44, color: isDust ? '#6b6759' : INK });
    ctx.restore();
  }
  for (let r = 0; r < n; r++) {
    const cy = y0 + r * s + s / 2;
    const isDust = r === 2;
    const k = isDust ? clamp(d * 1.4 - 0.2) : 1;
    ctx.save();
    ctx.globalAlpha *= k;
    ctx.beginPath();
    ctx.moveTo(x0 - 36, cy - 4); ctx.bezierCurveTo(x0 - 70, cy - 40, x0 - 80, cy + 10, x0 - 130, cy - 4);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fffaf0'; ctx.fillRect(x0 - 245, cy - 38, 120, 66);
    ctx.strokeStyle = GOLD; ctx.strokeRect(x0 - 245, cy - 38, 120, 66);
    serif(ctx, isDust ? 'Cal' : NAMES[r], x0 - 185, cy + 10, { size: 42 });
    ctx.restore();
  }
  // cells
  const vals = [];
  for (let r = 0; r < n; r++) {
    vals.push([]);
    for (let c = 0; c < n; c++) {
      let v;
      if (d > 0.01) v = lerp(r < 2 && c < 2 ? (K[r][c] / 3) : 0, D3[r][c], d);
      else v = K[r][c] / (1 + 2 * a);
      vals[r].push(v);
      const x = x0 + c * s, y = y0 + r * s;
      ctx.fillStyle = (r + c) % 2 ? 'rgba(255,250,235,0.9)' : 'rgba(255,243,214,0.9)';
      ctx.fillRect(x, y, s, s);
      ctx.strokeStyle = 'rgba(184,137,43,0.55)'; ctx.lineWidth = 2; ctx.strokeRect(x, y, s, s);
      const dust = r === 2 || c === 2;
      const rad = (d > 0.01 ? s * 0.42 * Math.sqrt(v / 0.8) : s * 0.4 * Math.sqrt(v / 2));
      const pulse = 1 + 0.04 * Math.sin(t * 4 + r * 2 + c);
      heart(ctx, x + s / 2, y + s / 2 - 12, rad * pulse, dust ? '#c9c2ae' : BLUSH);
      serif(ctx, v >= 1 ? v.toFixed(0) : (d > 0.01 ? v.toFixed(1) : (a > 0.95 ? ['2/3', '1/3'][r === c ? 0 : 1] : v.toFixed(2))), x + s / 2, y + s - 18, { size: 34, color: INK, weight: 700 });
    }
  }
  if (showSums) {
    for (let r = 0; r < n; r++) {
      const sum = vals[r].reduce((p, q) => p + q, 0);
      const cy = y0 + r * s + s / 2;
      const ok = Math.abs(sum - 1) < 0.02;
      serif(ctx, `Σ ${sumsOne || ok ? '1' : sum.toFixed(1)}`, x0 + n * s + 20, cy + 14, { size: 46, align: 'left', color: ok ? SAGE : BLUSH });
    }
    for (let c = 0; c < n; c++) {
      let sum = 0; for (let r = 0; r < n; r++) sum += vals[r][c];
      const ok = Math.abs(sum - 1) < 0.02;
      serif(ctx, `Σ ${sumsOne || ok ? '1' : sum.toFixed(1)}`, x0 + c * s + s / 2, y0 + n * s + 56, { size: 46, color: ok ? SAGE : BLUSH });
    }
  }
  ctx.restore();
}

function banner(ctx, str, y, p, sub) {
  ctx.save();
  ctx.globalAlpha *= clamp(p);
  ctx.translate(0, (1 - clamp(p)) * -30);
  serif(ctx, str, CX, y, { size: 74, italic: true, color: INK });
  if (sub) serif(ctx, sub, CX, y + 54, { size: 34, color: GOLD, spacing: 8, weight: 700 });
  ctx.restore();
}

function tableTop(ctx, x, y, r, seats, t, seed) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
  ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = GOLD; ctx.stroke();
  for (let i = 0; i < seats; i++) {
    const ang = (i / seats) * 6.283 + seed;
    ctx.beginPath(); ctx.arc(x + Math.cos(ang) * (r + 34), y + Math.sin(ang) * (r + 34), 22, 0, 7);
    ctx.fillStyle = '#e4d3b0'; ctx.fill(); ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.stroke();
  }
}

function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  tableTop(ctx, 300, 760, 120, 1, t, -1.2);
  tableTop(ctx, 760, 760, 120, 1, t, -1.9);
  ['Ava', 'Ben'].forEach((nm, i) => {
    const k = easeOutBack(clamp((ph.local - 0.2 - i * 0.3) / 0.6));
    const x = i ? 760 : 300;
    const sway = Math.sin(t * 2 + i) * 6 * (1 - clamp(ph.local / 3));
    ctx.save(); ctx.translate(x + sway, lerp(260, 560, k));
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -300); ctx.lineTo(0, -30); ctx.stroke();
    ctx.fillStyle = '#fffaf0'; ctx.fillRect(-90, -30, 180, 90);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.strokeRect(-90, -30, 180, 90);
    serif(ctx, nm, 0, 32, { size: 52 });
    ctx.restore();
  });
  banner(ctx, 'One guest. One seat.', 290, easeOut(clamp(ph.local / 0.6)), 'THE ONLY RULE');
  const hh = clamp((ph.local - 1.2) / 0.6);
  heart(ctx, CX, 1030, 70 * easeOutBack(hh), BLUSH, hh);
  serif(ctx, 'Sinkhorn', CX, 1140, { size: 56, italic: true, color: GOLD, alpha: hh });
}

function shotChart(ctx, t, env) {
  const ph = env.phase('chart');
  banner(ctx, 'The Seating Chart', 250, easeOut(clamp(ph.local / 0.5)), 'K = e^( −cost / ε )');
  matrix(ctx, t, { a: 0, alpha: easeOut(clamp(ph.local / 0.6)), showSums: ph.local > 3.5 });
}

function shotSqueeze(ctx, t, env) {
  const ph = env.phase('squeeze');
  banner(ctx, 'Squeeze, then squeeze', 250, 1, 'ROWS → COLUMNS → ROWS');
  matrix(ctx, t, { a: 0, showSums: true });
  // sweeping gold bars: rows then columns
  const cyc = (ph.local * 0.7) % 2;
  const s = 270, x0 = 310, y0 = 500;
  ctx.save();
  glow(ctx, GOLD_L, 24, () => {
    ctx.fillStyle = 'rgba(230,192,103,0.35)';
    if (cyc < 1) ctx.fillRect(x0 - 8, y0 + (cyc < 0.5 ? 0 : s) - 6, s * 2 + 16, s + 12);
    else ctx.fillRect(x0 + (cyc < 1.5 ? 0 : s) - 6, y0 - 8, s + 12, s * 2 + 16);
  });
  ctx.restore();
  serif(ctx, cyc < 1 ? 'rows ÷ their sum' : 'columns ÷ their sum', CX, 1150, { size: 44, italic: true, color: GOLD });
}

function shotNumbers(ctx, t, env) {
  const ph = env.phase('numbers');
  const a = easeInOut(clamp(env.cue('numbers', 'divide') / 1.2));
  banner(ctx, a > 0.5 ? 'Divide by three' : 'Every row says three', 250, 1, 'u ← 1 / (K v)');
  matrix(ctx, t, { a: Math.max(0, a) });
  if (a >= 1) confetti(ctx, t, env.phase('numbers').start + env.cue('numbers', 'divide') + 1.4, 30);
}

function shotResult(ctx, t, env) {
  const ph = env.phase('result');
  banner(ctx, 'Seated. Softly.', 250, 1, 'P = diag(u) K diag(v)');
  matrix(ctx, t, { a: 1, sumsOne: true });
  confetti(ctx, t, ph.start + 0.1, 80);
  const k = clamp(env.cue('result', 'doubly') / 0.5);
  if (k > 0) {
    ctx.save(); ctx.translate(CX, 1130); ctx.scale(easeOutBack(k), easeOutBack(k)); ctx.rotate(-0.04);
    ctx.fillStyle = GOLD; ctx.fillRect(-300, -50, 600, 84);
    serif(ctx, 'DOUBLY STOCHASTIC', 0, 12, { size: 44, color: IVORY, spacing: 3 });
    ctx.restore();
  }
}

function shotBride(ctx, t, env) {
  const ph = env.phase('bride');
  const shake = Math.sin(ph.local * 40) * 6 * (1 - clamp(ph.local / 1.2));
  ctx.save(); ctx.translate(shake, 0);
  matrix(ctx, t, { a: 1, sumsOne: true, alpha: 0.5 });
  ctx.restore();
  ctx.fillStyle = 'rgba(246,239,224,0.55)'; ctx.fillRect(0, 300, W, 800);
  // Cal's card dangling, nowhere to go
  const k = easeOutBack(clamp(ph.local / 0.5));
  ctx.save(); ctx.translate(CX + Math.sin(t * 3) * 30, 520 + Math.sin(t * 2) * 12); ctx.rotate(Math.sin(t * 3) * 0.12 * 1);
  ctx.scale(k, k);
  ctx.fillStyle = '#fffaf0'; ctx.fillRect(-190, -90, 380, 180); ctx.strokeStyle = BLUSH; ctx.lineWidth = 8; ctx.strokeRect(-190, -90, 380, 180);
  serif(ctx, 'Cousin Cal', 0, 22, { size: 70, italic: true });
  ctx.restore();
  serif(ctx, 'NO SEAT', CX, 800, { size: 120, color: BLUSH, spacing: 6, alpha: clamp((ph.local - 0.5) / 0.4) });
  serif(ctx, '?', CX - 280, 420, { size: 150, color: GOLD, alpha: clamp(ph.local - 0.3) });
  serif(ctx, '?', CX + 300, 940, { size: 120, color: GOLD, alpha: clamp(ph.local - 0.5) });
}

function shotDustbin(ctx, t, env) {
  const ph = env.phase('dustbin');
  const d = easeInOut(clamp((ph.local - 0.1) / 1.4));
  banner(ctx, 'The Dustbin Table', 250, 1, 'EXTRA ROW + EXTRA COLUMN');
  matrix(ctx, t, { a: 1, d, sumsOne: true });
  const k = clamp(env.cue('dustbin', 'occluded') / 0.5);
  if (k > 0) {
    ctx.save(); ctx.translate(CX, 1130); ctx.scale(easeOutBack(k), easeOutBack(k));
    ctx.fillStyle = '#4a4535'; ctx.fillRect(-300, -50, 600, 84);
    serif(ctx, 'bin = occlusion probability', 0, 8, { size: 38, color: IVORY });
    ctx.restore();
  }
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  matrix(ctx, t, { a: 1, d: 1, sumsOne: true, alpha: 0.35 });
  ctx.fillStyle = 'rgba(246,239,224,0.7)'; ctx.fillRect(0, 250, W, 900);
  const lines = [['Nudge the rows.', 'rows', INK], ['Nudge the columns.', 'columns', INK], ['Repeat.', 'repeat', GOLD], ['Everyone counted once.', 'once', BLUSH]];
  lines.forEach(([s, w, c], i) => {
    const k = clamp(env.cue('lock', w) / 0.5 + 0.3);
    if (env.cue('lock', w) < -0.3) return;
    ctx.save(); ctx.translate(0, (1 - easeOut(k)) * 30);
    serif(ctx, s, CX, 450 + i * 150, { size: i === 3 ? 76 : 84, italic: true, color: c, alpha: easeOut(k) });
    ctx.restore();
  });
  confetti(ctx, t, ph.start + 2.2, 40);
}

const SHOTS = { hook: shotHook, chart: shotChart, squeeze: shotSqueeze, numbers: shotNumbers, result: shotResult, bride: shotBride, dustbin: shotDustbin, lock: shotLock };

export default defineVideo({
  id: 91,
  backdrop: false,
  draw(ctx, t, env) {
    background(ctx, t);
    (SHOTS[env.key] || shotLock)(ctx, t, env);
  },
});
