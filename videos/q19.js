// Q19 · "The Night Inspector" — format: one-analogy. A lantern-carrying inspector walks a quilt; mapped to a banded, weight-shared matrix.
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut, rng,
  bigType, label, glass, glow, neonPath, particles, grain, vignette, transition, rr, text, camera, spotlight,
} from '../lib/kit.js';

const CX = W / 2;
const TEAL = NEON.teal, AMB = NEON.amber, ROSE = NEON.rose, VIO = NEON.violet;
const QC = 12, QR = 6, QS = 72, QX = (W - QC * QS) / 2, QY = 250;
const WC = [TEAL, AMB, ROSE];

// ── quilt ─────────────────────────────────────────────────────
const HUES = (() => { const r = rng(21); const a = []; for (let i = 0; i < QC * QR; i++) a.push([r() * 360, r()]); return a; })();
function patch(ctx, c, r, x, y, s, dim = 1) {
  const [h, k] = HUES[r * QC + c];
  ctx.fillStyle = `hsla(${h},55%,${30 + k * 22}%,${dim})`;
  rr(ctx, x + 2, y + 2, s - 4, s - 4, 8); ctx.fill();
  if ((c * 3 + r) % 5 === 0) {
    ctx.save(); rr(ctx, x + 2, y + 2, s - 4, s - 4, 8); ctx.clip(); ctx.strokeStyle = `rgba(255,255,255,${0.35 * dim})`; ctx.lineWidth = 5;
    for (let i = -s; i < s * 2; i += 16) { ctx.beginPath(); ctx.moveTo(x + i, y + s); ctx.lineTo(x + i + s, y); ctx.stroke(); }
    ctx.restore();
  }
}
function quilt(ctx, { dim = 1, x = QX, y = QY, s = QS } = {}) {
  for (let r = 0; r < QR; r++) for (let c = 0; c < QC; c++) patch(ctx, c, r, x + c * s, y + r * s, s, dim);
}
/** 3x3 lantern window centred on patch (cx, cy) in patch units, with scale/offset. */
function lantern(ctx, cx, cy, { x = QX, y = QY, s = QS, col = '#FFE7A8', strength = 1 } = {}) {
  const px = x + cx * s, py = y + cy * s;
  const g = ctx.createRadialGradient(px, py, 10, px, py, s * 3.2);
  g.addColorStop(0, `rgba(255,231,168,${0.4 * strength})`); g.addColorStop(1, 'rgba(255,231,168,0)');
  ctx.fillStyle = g; ctx.fillRect(px - s * 3.4, py - s * 3.4, s * 6.8, s * 6.8);
  glow(ctx, col, 26, () => { ctx.strokeStyle = col; ctx.lineWidth = 6; rr(ctx, px - s * 1.5, py - s * 1.5, s * 3, s * 3, 14); ctx.stroke(); });
}
const winPos = (t) => 1.5 + ((t * 1.6) % 9);

function inspector(ctx, x, y, k = 1, t = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  ctx.fillStyle = '#07080E';
  ctx.beginPath(); ctx.arc(0, -70, 22, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-26, 0); ctx.quadraticCurveTo(-30, -52, 0, -50); ctx.quadraticCurveTo(30, -52, 26, 0); ctx.closePath(); ctx.fill();
  glow(ctx, '#FFE7A8', 30, () => { ctx.beginPath(); ctx.arc(46, -22 + Math.sin(t * 3) * 3, 9, 0, 7); ctx.fillStyle = '#FFE7A8'; ctx.fill(); });
  ctx.restore();
}

// ── technical layer: weight matrix ─────────────────────────────
const NM = 8, MS = 58, MX = CX - (NM * MS) / 2, MY = 700;
function matrix(ctx, { rowsShown = NM, colour = true, hiRow = -1, alpha = 1, share = false, pop = 1 } = {}) {
  ctx.save(); ctx.globalAlpha *= alpha;
  for (let r = 0; r < NM; r++) for (let c = 0; c < NM; c++) {
    const d = c - r, on = d >= -1 && d <= 1;
    const x = MX + c * MS, y = MY + r * MS;
    const rowOn = r < rowsShown;
    if (!rowOn) continue;
    const col = on ? (share ? WC[d + 1] : (colour ? TEAL : '#444')) : null;
    if (on) {
      const hi = hiRow < 0 || hiRow === r;
      glow(ctx, col, hi ? 14 : 0, () => { rr(ctx, x + 3, y + 3, MS - 6, MS - 6, 10); ctx.fillStyle = col; ctx.globalAlpha = alpha * (hi ? 0.95 : 0.35); ctx.fill(); });
      ctx.globalAlpha = alpha;
      if (share) text(ctx, ['a', 'b', 'c'][d + 1], x + MS / 2, y + MS / 2 + 12, { size: 34, weight: 800, family: 'mono', color: '#06070B', align: 'center' });
    } else {
      rr(ctx, x + 3, y + 3, MS - 6, MS - 6, 10); ctx.fillStyle = 'rgba(255,255,255,0.045)'; ctx.fill();
      text(ctx, '0', x + MS / 2, y + MS / 2 + 10, { size: 26, weight: 600, family: 'mono', color: 'rgba(255,255,255,0.2)', align: 'center' });
    }
  }
  ctx.restore();
}

function scaledQuilt(ctx, t, { alpha = 1, win = true } = {}) {
  const s = 40, x = CX - (QC * s) / 2, y = 170;
  ctx.save(); ctx.globalAlpha *= alpha;
  quilt(ctx, { x, y, s, dim: 0.9 });
  if (win) lantern(ctx, 1.5 + ((t * 1.1) % 9), 2.5, { x, y, s });
  ctx.restore();
}

function shotNight(ctx, t, env) {
  const ph = env.phase('night');
  ctx.save(); const zz = lerp(1.5, 1, easeOut(clamp(ph.local / 2.5))); ctx.translate(CX, 470); ctx.scale(zz, zz); ctx.translate(-CX, -470);
  quilt(ctx, { dim: 0.55 });
  lantern(ctx, 1.5 + ((t * 1.0) % 9), 2.5, { strength: 0.7 });
  ctx.restore();
  // moon
  glow(ctx, '#BFD6FF', 50, () => { ctx.beginPath(); ctx.arc(900, 190, 46, 0, 7); ctx.fillStyle = '#E6EEFF'; ctx.fill(); });
  inspector(ctx, 160, 880, 2.2, t);
  bigType(ctx, 'ONE INSPECTOR', CX, 1020, { size: 92, p: clamp(ph.local / 1.2), glowColor: '#FFE7A8' });
}

function shotLantern(ctx, t, env) {
  const ph = env.phase('lantern');
  quilt(ctx, { dim: 0.18 });
  const cx = 5.5, cy = 2.5;
  // lit 3x3 window
  ctx.save(); ctx.beginPath();
  rr(ctx, QX + (cx - 1.5) * QS, QY + (cy - 1.5) * QS, QS * 3, QS * 3, 14); ctx.clip();
  quilt(ctx, { dim: 1 }); ctx.restore();
  lantern(ctx, cx, cy, {});
  const k = easeOutBack(clamp(env.cue('lantern', 'three') / 0.5));
  label(ctx, '3 × 3', CX, QY + (cy + 1.5) * QS + 70, { align: 'center', color: '#FFE7A8', size: 56, alpha: k });
  label(ctx, 'all she sees at once', CX, QY + (cy + 1.5) * QS + 130, { align: 'center', color: DARK.inkSoft, size: 30, alpha: clamp(env.cue('lantern', 'all') / 0.5) });
  inspector(ctx, 140, 1000, 1.4, t);
}

function shotChecklist(ctx, t, env) {
  const ph = env.phase('checklist');
  quilt(ctx, { dim: 0.28 });
  const x = 1.5 + easeInOut(clamp(ph.p * 1.05)) * 9;
  const cy = 2.5;
  lantern(ctx, x, cy, {});
  // scores above visited patches
  const r = rng(13);
  for (let c = 1; c < Math.min(11, Math.floor(x) + 1); c++) {
    const v = 0.1 + r() * 0.85;
    const px = QX + (c + 0.5) * QS;
    rr(ctx, px - 24, QY - 68, 48, 50, 10); ctx.fillStyle = 'rgba(46,230,200,0.2)'; ctx.fill();
    text(ctx, v.toFixed(1), px, QY - 32, { size: 26, weight: 700, family: 'mono', color: TEAL, align: 'center' });
  }
  // the checklist card
  glass(ctx, 150, 810, W - 300, 290, { accent: 'teal', rim: 0.5 });
  label(ctx, 'THE CHECKLIST · same every time', CX, 868, { align: 'center', color: TEAL, size: 28 });
  const items = [['stripes', 'stripes'], ['edges', 'edges'], ['loose stitches', 'stitches']];
  items.forEach(([s, c], i) => {
    const k = clamp(env.cue('checklist', c) / 0.4);
    ctx.save(); ctx.globalAlpha = 0.25 + 0.75 * k;
    ctx.fillStyle = WC[i]; rr(ctx, 210 + i * 270, 920, 240, 120, 18); ctx.fill();
    text(ctx, s, 330 + i * 270, 990, { size: s.length > 8 ? 30 : 40, weight: 700, color: '#06070B', align: 'center' });
    ctx.restore();
  });
}

function shotStare(ctx, t, env) {
  const ph = env.phase('stare');
  quilt(ctx, { dim: 0.5, s: 56, x: (W - 12 * 56) / 2, y: 190 });
  const sx = (W - 12 * 56) / 2, sy0 = 190;
  const target = [CX, 800];
  const p = easeOut(clamp(ph.local / 1.6));
  ctx.save(); ctx.lineWidth = 1.5;
  for (let r = 0; r < QR; r++) for (let c = 0; c < QC; c++) {
    const x = sx + (c + 0.5) * 56, y = sy0 + (r + 0.5) * 56 + 0;
    ctx.strokeStyle = `rgba(255,79,139,${0.35 * p})`;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(lerp(x, target[0], p), lerp(y, target[1], p)); ctx.stroke();
  }
  ctx.restore();
  glow(ctx, ROSE, 30, () => { ctx.beginPath(); ctx.arc(target[0], target[1], 44, 0, 7); ctx.fillStyle = ROSE; ctx.fill(); });
  text(ctx, '72', target[0], target[1] + 14, { size: 44, weight: 800, family: 'mono', color: '#06070B', align: 'center' });
  label(ctx, 'one weight per patch · no locality', CX, 930, { align: 'center', color: ROSE, size: 30 });
  label(ctx, 'FULLY CONNECTED', CX, 1020, { align: 'center', color: DARK.ink, size: 40, spacing: 8, alpha: clamp(ph.local - 0.8) });
}

function shotMany(ctx, t, env) {
  const ph = env.phase('many');
  quilt(ctx, { dim: 0.6 });
  const r = rng(33);
  for (let rw = 0; rw < QR; rw++) for (let c = 0; c < QC; c++) {
    const k = clamp((ph.local - 0.2 - (c + rw * 0.6) * 0.045) / 0.3);
    if (k <= 0) continue;
    const x = QX + c * QS + QS / 2, y = QY + rw * QS + QS / 2;
    const h = r() * 360;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.fillStyle = `hsl(${h},90%,62%)`; rr(ctx, -20, -26, 40, 52, 8); ctx.fill();
    ctx.fillStyle = 'rgba(6,7,11,0.6)'; for (let i = 0; i < 3; i++) ctx.fillRect(-12, -16 + i * 14, 24, 5);
    ctx.restore();
  }
  label(ctx, 'LOCALLY CONNECTED', CX, 800, { align: 'center', color: DARK.ink, size: 38, spacing: 8 });
  label(ctx, 'a different checklist at every spot', CX, 860, { align: 'center', color: AMB, size: 32 });
  const lost = clamp(env.cue('many', 'never') / 0.5);
  if (lost > 0) label(ctx, 'a corner stripe teaches the centre nothing', CX, 930, { align: 'center', color: ROSE, size: 30, alpha: lost });
}

function shotMatch(ctx, t, env) {
  const ph = env.phase('match');
  scaledQuilt(ctx, t);
  const k = clamp(ph.local / 0.8);
  const row = Math.floor((t * 1.1) % 6) + 1;
  matrix(ctx, { alpha: k, hiRow: -1 });
  // mapping line: lantern window -> band
  const hi = clamp(env.cue('match', 'sparse') / 0.5);
  if (hi > 0) { glow(ctx, '#FFE7A8', 16, () => { ctx.strokeStyle = '#FFE7A8'; ctx.lineWidth = 4; rr(ctx, MX - 8, MY + 2 * MS, NM * MS + 16, MS, 12); ctx.stroke(); }); }
  void row;
  const z = clamp(env.cue('match', 'zero') / 0.5);
  label(ctx, 'sparse local connectivity', CX, MY + NM * MS + 60, { align: 'center', color: '#FFE7A8', size: 32, alpha: hi });
  label(ctx, 'outside the band: zero', CX, MY + NM * MS + 108, { align: 'center', color: DARK.dim, size: 28, alpha: z });
  label(ctx, 'each output row = one inspector position', CX, MY - 24, { align: 'center', color: TEAL, size: 26, alpha: k });
}

function shotShare(ctx, t, env) {
  const ph = env.phase('share');
  scaledQuilt(ctx, t);
  const s = clamp(env.cue('share', 'sharing') / 0.6);
  matrix(ctx, { share: s > 0.2, hiRow: -1 });
  // checklist chips above
  ['a', 'b', 'c'].forEach((n, i) => {
    const k = clamp(env.cue('share', 'checklist') / 0.5);
    ctx.save(); ctx.globalAlpha = k; ctx.fillStyle = WC[i]; rr(ctx, CX - 190 + i * 130, 590, 110, 70, 16); ctx.fill();
    text(ctx, n, CX - 135 + i * 130, 640, { size: 44, weight: 800, family: 'mono', color: '#06070B', align: 'center' }); ctx.restore();
  });
  const sweep = clamp(env.cue('share', 'repeat') / 2.0);
  if (sweep > 0) {
    const row = Math.min(NM - 1, Math.floor(sweep * NM));
    glow(ctx, '#fff', 14, () => { ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; rr(ctx, MX - 8, MY + row * MS, NM * MS + 16, MS, 12); ctx.stroke(); });
  }
  label(ctx, 'same a, b, c on every row', CX, MY + NM * MS + 60, { align: 'center', color: DARK.ink, size: 32, alpha: s });
}

function shotEqui(ctx, t, env) {
  const ph = env.phase('equi');
  label(ctx, 'input', 120, 280, { color: DARK.dim, size: 28 });
  label(ctx, 'output (same a, b, c)', 120, 680, { color: TEAL, size: 28 });
  const s = 80, x0 = (W - 10 * s) / 2;
  const shift = Math.floor(clamp(env.cue('equi', 'moved') / 0.8) * 4);
  const pos = 2 + (env.reached('equi') ? shift : 0);
  const patt = [1, 0.4, 1];
  for (let c = 0; c < 10; c++) {
    const d = c - pos;
    const inV = d >= -1 && d <= 1 ? patt[d + 1] : 0;
    rr(ctx, x0 + c * s + 3, 320, s - 6, 120, 12); ctx.fillStyle = inV ? `rgba(255,194,61,${0.35 + inV * 0.6})` : 'rgba(255,255,255,0.05)'; ctx.fill();
    // output = conv response peak at pos
    const outV = Math.max(0, 1 - Math.abs(c - pos) * 0.45);
    const h = 40 + outV * 200;
    rr(ctx, x0 + c * s + 3, 960 - h, s - 6, h, 12); ctx.fillStyle = `rgba(46,230,200,${0.18 + outV * 0.75})`; ctx.fill();
  }
  // arrows between
  for (let c = 0; c < 10; c++) { ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0 + c * s + s / 2, 450); ctx.lineTo(x0 + c * s + s / 2, 700); ctx.stroke(); }
  glow(ctx, AMB, 20, () => { ctx.strokeStyle = AMB; ctx.lineWidth = 5; rr(ctx, x0 + (pos - 1) * s, 314, 3 * s, 132, 14); ctx.stroke(); });
  label(ctx, 'stripe', x0 + pos * s + s / 2, 290, { align: 'center', color: AMB, size: 28 });
  label(ctx, 'translation equivariance', CX, 1060, { align: 'center', color: DARK.ink, size: 36, spacing: 6, alpha: clamp(env.cue('equi', 'translation') / 0.5) });
}

function shotBreaks(ctx, t, env) {
  const ph = env.phase('breaks');
  const all = clamp(env.cue('breaks', 'once') / 0.5);
  quilt(ctx, { dim: lerp(0.6, 1, all) });
  // stack of checklists
  const n = clamp(env.cue('breaks', 'many') / 0.8);
  for (let i = 0; i < 4; i++) {
    const k = easeOutBack(clamp(n * 4 - i)); if (k <= 0) continue;
    ctx.save(); ctx.translate(CX - 150 + i * 70, 900 + i * -20); ctx.scale(k, k);
    ctx.fillStyle = [TEAL, AMB, ROSE, VIO][i]; ctx.globalAlpha = 0.9;
    rr(ctx, -110, -90, 220, 180, 18); ctx.fill(); ctx.globalAlpha = 1;
    text(ctx, `filter ${i + 1}`, 0, 12, { size: 34, weight: 700, color: '#06070B', align: 'center' });
    ctx.restore();
  }
  if (all > 0) {
    ctx.save(); ctx.globalAlpha = all * (0.4 + 0.3 * Math.sin(t * 6));
    for (let c = 0; c < QC; c++) for (let r = 0; r < QR; r++) { ctx.strokeStyle = TEAL; ctx.lineWidth = 3; rr(ctx, QX + c * QS + 5, QY + r * QS + 5, QS - 10, QS - 10, 8); ctx.stroke(); }
    ctx.restore();
  }
  label(ctx, 'all patches · in parallel · nobody walks', CX, 1100, { align: 'center', color: TEAL, size: 30, alpha: all });
  label(ctx, 'where the analogy breaks', CX, 175, { align: 'center', color: ROSE, size: 30, spacing: 6 });
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  quilt(ctx, { dim: 0.16 });
  const L = [['FEW CONNECTIONS.', 'connections', TEAL, 460], ['ONE SHARED CHECKLIST.', 'shared', AMB, 620], ['SAME STRIPE,', 'stripe', DARK.ink, 800], ['SAME ANSWER.', 'answer', '#FFE7A8', 930]];
  L.forEach(([s, c, col, y]) => {
    const e = env.cue('lock', c); if (e < -0.4) return;
    bigType(ctx, s, CX, y, { size: s.length > 16 ? 70 : 88, p: clamp(e / 0.6 + 0.35), glowColor: col, glowBlur: 20, color: col });
  });
}

const SHOTS = { night: shotNight, lantern: shotLantern, checklist: shotChecklist, stare: shotStare, many: shotMany, match: shotMatch, share: shotShare, equi: shotEqui, breaks: shotBreaks, lock: shotLock };

export default defineVideo({
  id: 19,
  accent: 'teal',
  backdrop: { style: 'stars', glow: 0.7, glowAt: [W * 0.5, H * 0.25] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 24, colour: '#FFE7A8', alpha: 0.35, speed: 8, size: 3 });
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.35) * 0.5, { kind: 'flash', colour: '#14202a' });
    vignette(ctx, 0.75);
    grain(ctx, t, 0.05);
  },
});
