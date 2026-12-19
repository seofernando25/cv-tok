// Q73 · "Plinko Softmax" — format: plinko. Game-show pegboard; chips are a deterministic particle sim.
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, rr, text, grain, vignette } from '../lib/kit.js';

const CX = W / 2;
const COLS = ['#FF3D9A', '#27D7FF', '#FFD21F'];
const INK = '#FFFFFF';
const Z = [2, 1, 0];
const EZ = Z.map(Math.exp);
const SUM = EZ.reduce((a, b) => a + b, 0);
const P = EZ.map((e) => e / SUM);
const BX0 = 90, BW = 900;
const PEG_TOP = 250, PEG_BOT = 790, BIN_TOP = 820, BIN_BOT = 1010;
const N = 36;
const ROWS = 8;
const FALL = 1.7;

function bg(ctx, t) {
  ctx.fillStyle = '#2A0B5E'; ctx.fillRect(0, 0, W, H);
  // rotating stage rays
  ctx.save(); ctx.translate(CX, 520); ctx.rotate(t * 0.08);
  for (let i = 0; i < 20; i++) { ctx.rotate(Math.PI / 10); ctx.fillStyle = i % 2 ? 'rgba(255,61,154,0.10)' : 'rgba(39,215,255,0.07)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1500, -160); ctx.lineTo(1500, 160); ctx.fill(); }
  ctx.restore();
  const g = ctx.createLinearGradient(0, 1100, 0, 1300); g.addColorStop(0, 'rgba(8,2,22,0)'); g.addColorStop(1, 'rgba(8,2,22,1)');
  ctx.fillStyle = g; ctx.fillRect(0, 1100, W, 820);
  // marquee frame
  for (let i = 0; i < 22; i++) {
    const on = (Math.floor(t * 5) + i) % 3 === 0;
    const x = 60 + (i * (W - 120)) / 21;
    ctx.beginPath(); ctx.arc(x, 160, 9, 0, 7); ctx.fillStyle = on ? '#FFE35A' : '#7A5C10'; ctx.fill();
  }
}

function fracsFor(env, t) {
  const hookL = env.phase('hook').local;
  let mor;
  if (env.is('hook')) mor = easeInOut(clamp((hookL - 0.5) / 1.2));
  else mor = 1;
  let f = P.map((p) => lerp(1 / 3, p, mor));
  if (env.reached('flat')) {
    const k = easeInOut(clamp(env.phase('flat').local / 1.0));
    f = [lerp(P[0], 0.5, k), lerp(P[1], 0.5, k), lerp(P[2], 0, k)];
  }
  return f;
}

function binEdges(f) {
  const e = [BX0];
  f.forEach((x) => e.push(e[e.length - 1] + x * BW));
  return e;
}

const hash = (i, s = 1) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };

/** which bin chip i falls into (low-discrepancy quantile) */
function binOf(i, f) {
  const q = (i * 0.6180339887 + 0.13) % 1;
  let a = 0;
  for (let k = 0; k < f.length; k++) { a += f[k]; if (q < a) return k; }
  return f.length - 1;
}

function chipPose(i, s, f, edges) {
  const b = binOf(i, f);
  const tx = lerp(edges[b] + 18, edges[b + 1] - 18, hash(i, 2));
  const x0 = CX + (hash(i, 1) - 0.5) * 220;
  const rp = s * ROWS;
  const row = Math.floor(rp);
  const frac = rp - row;
  const zig = (row % 2 ? 1 : -1) * (1 - s) * 70 * Math.sin(Math.PI * frac);
  const x = lerp(x0, tx, easeInOut(s)) + zig;
  const yBase = lerp(PEG_TOP - 40, PEG_BOT + 20, Math.pow(s, 1.25));
  const y = yBase - Math.abs(Math.sin(Math.PI * rp)) * 22;
  return { x, y, b };
}

function chip(ctx, x, y, r, col) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = col; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.stroke();
  ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.3, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
}

function board(ctx, t, env, f, binFill) {
  // panel
  rr(ctx, 60, 200, 960, 840, 36); ctx.fillStyle = '#150636'; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = '#FFE35A'; ctx.stroke();
  // pegs
  for (let r = 0; r < ROWS; r++) {
    const n = 9 + (r % 2 ? -1 : 0);
    for (let c = 0; c < n; c++) {
      const x = BX0 + 30 + ((c + (r % 2 ? 0.5 : 0)) * (BW - 60)) / 8;
      const y = lerp(PEG_TOP, PEG_BOT, r / (ROWS - 1));
      ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fillStyle = '#E9E2FF'; ctx.fill();
    }
  }
  const edges = binEdges(f);
  const nb = f[2] < 0.005 ? 2 : 3;
  for (let k = 0; k < nb; k++) {
    const x0 = edges[k], x1 = edges[k + 1];
    if (x1 - x0 < 4) continue;
    ctx.fillStyle = COLS[k] + '33'; ctx.fillRect(x0 + 2, BIN_TOP, x1 - x0 - 4, BIN_BOT - BIN_TOP);
    ctx.fillStyle = COLS[k]; ctx.fillRect(x0 - 3, BIN_TOP, 6, BIN_BOT - BIN_TOP); ctx.fillRect(x1 - 3, BIN_TOP, 6, BIN_BOT - BIN_TOP);
    ctx.fillRect(x0, BIN_BOT - 8, x1 - x0, 8);
  }
  return { edges, nb };
}

function labels(ctx, f, edges, mode, l) {
  const nb = f[2] < 0.005 ? 2 : 3;
  for (let k = 0; k < nb; k++) {
    const cx = (edges[k] + edges[k + 1]) / 2;
    const w = edges[k + 1] - edges[k];
    if (w < 30) continue;
    if (w < 110) { if (mode >= 1) text(ctx, 'z=' + Z[k], cx, BIN_TOP + 40, { size: 28, family: 'mono', weight: 800, color: INK, align: 'center', alpha: clamp(l) }); if (mode >= 2) text(ctx, '1.0', cx, BIN_TOP + 76, { size: 28, family: 'mono', weight: 700, color: COLS[k], align: 'center', alpha: clamp(l) }); continue; }
    if (mode >= 1) text(ctx, k === 0 ? 'z = 2' : k === 1 ? 'z = 1' : 'z = 0', cx, BIN_TOP + 44, { size: 38, family: 'mono', weight: 800, color: INK, align: 'center', alpha: clamp(l) });
    if (mode >= 2 && !(f[2] < 0.005)) text(ctx, k === 0 ? 'e² 7.39' : k === 1 ? 'e¹ 2.72' : 'e⁰ 1', cx, BIN_TOP + 90, { size: w > 140 ? 36 : 30, family: 'mono', weight: 700, color: COLS[k], align: 'center', alpha: clamp(l) });
  }
}

function restChips(ctx, f, edges, landed) {
  const cnt = [0, 0, 0];
  for (const i of landed) {
    const b = binOf(i, f);
    const w = edges[b + 1] - edges[b];
    const cols = Math.max(1, Math.floor((w - 12) / 30));
    const j = cnt[b]++;
    const cx = edges[b] + 6 + 15 + (j % cols) * ((w - 12 - 30) / Math.max(1, cols - 1 || 1)) * (cols > 1 ? 1 : 0) + (cols === 1 ? (w - 12 - 30) / 2 : 0);
    const cy = BIN_BOT - 22 - Math.floor(j / cols) * 28;
    chip(ctx, cx, cy, 13, COLS[b]);
  }
  return cnt;
}

function probBar(ctx, f, edges, reveal, y = 1070) {
  const nb = f[2] < 0.005 ? 2 : 3;
  for (let k = 0; k < nb; k++) {
    const x0 = edges[k], x1 = edges[k + 1];
    rr(ctx, x0 + 2, y, Math.max(2, x1 - x0 - 4), 64, 14); ctx.fillStyle = COLS[k]; ctx.fill();
    if (reveal > 0 && x1 - x0 <= 90 && x1 - x0 > 20) text(ctx, P[k].toFixed(3), (x0 + x1) / 2 - 10, y + 108, { size: 36, family: 'mono', weight: 800, color: COLS[k], align: 'center', alpha: reveal });
    if (reveal > 0 && x1 - x0 > 90) {
      const p = nb === 2 ? 0.5 : P[k];
      text(ctx, p.toFixed(nb === 2 ? 2 : 3), (x0 + x1) / 2, y + 46, { size: 40, family: 'mono', weight: 800, color: '#1B0A3A', align: 'center', alpha: reveal });
    }
  }
}

function surprise(ctx, val, max, x, y, w, a = 1) {
  ctx.save(); ctx.globalAlpha *= a;
  text(ctx, 'SURPRISE', x, y - 18, { size: 34, family: 'mono', weight: 800, color: '#FFE35A', align: 'left' });
  rr(ctx, x, y, w, 56, 28); ctx.fillStyle = '#150636'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#FFE35A'; ctx.stroke();
  const k = clamp(val / max);
  rr(ctx, x + 6, y + 6, Math.max(20, (w - 12) * k), 44, 22); ctx.fillStyle = k > 0.6 ? '#FF3D9A' : '#27D7FF'; ctx.fill();
  ctx.restore();
}

export default defineVideo({
  id: 73,
  backdrop: false,
  draw(ctx, t, env) {
    bg(ctx, t);
    const f = fracsFor(env, t);
    const { edges } = board(ctx, t, env, f);
    const key = env.key;
    const dropStart = env.beats.find((b) => b.key === 'drop').start;
    const idx = env.beats.findIndex((b) => b.key === key);
    const afterDrop = idx > env.beats.findIndex((b) => b.key === 'drop') ? 1 : 0;
    const l = env.phase(key).local;

    // chips
    const landed = [];
    const flying = [];
    if (t >= dropStart) {
      for (let i = 0; i < N; i++) {
        const tau = t - dropStart - i * 0.12;
        if (tau < 0) continue;
        if (tau >= FALL) landed.push(i); else flying.push([i, tau / FALL]);
      }
    } else {
      // ambient demo chips
      for (let k = 0; k < 5; k++) {
        const tau = ((t + k * 0.55) % 2.75);
        if (tau < FALL) flying.push([100 + k * 3, tau / FALL]);
      }
    }
    const cnt = restChips(ctx, f, edges, landed);
    flying.forEach(([i, s]) => { const p = chipPose(i, s, f, edges); chip(ctx, p.x, p.y, 15, COLS[p.b]); });

    const lblMode = key === 'hook' ? (l > 1.4 ? 1 : 0) : key === 'widths' ? (env.cue('widths', 'e') > -1 ? 2 : 1) : 2;
    labels(ctx, f, edges, lblMode, key === 'hook' ? (l - 1.4) / 0.4 : 1);
    if (afterDrop || key === 'drop') {
      const tot = cnt.reduce((a, b) => a + b, 0);
      if (!(env.reached('flat'))) {
        text(ctx, `${tot} chips`, 990, 238, { size: 36, family: 'mono', weight: 800, color: '#FFE35A', align: 'right' });
        cnt.forEach((c, k) => { const cx = (edges[k] + edges[k + 1]) / 2; if (edges[k + 1] - edges[k] > 60) text(ctx, String(c), cx, BIN_TOP - 12, { size: 38, family: 'mono', weight: 800, color: COLS[k], align: 'center' }); });
      }
    }

    // title ribbon
    if (key === 'hook') {
      const k = easeOutBack(clamp(l / 0.4));
      ctx.save(); ctx.translate(CX, 1130); ctx.scale(k, k);
      text(ctx, 'PLINKO!', 0, 0, { size: 110, family: 'display', weight: 800, color: '#FFE35A', align: 'center', stroke: '#150636', strokeWidth: 14 });
      ctx.restore();
    }
    if (key === 'widths') {
      text(ctx, 'width = e^z', CX, 1115, { size: 64, family: 'mono', weight: 800, color: '#FFE35A', align: 'center', alpha: clamp(l / 0.4) });
    }
    if (key === 'drop') {
      const q = clamp(env.cue('drop', 'Divide') / 0.4);
      text(ctx, q > 0 ? 'total = 11.107' : 'wider bin = more chips', CX, 1115, { size: 60, family: 'mono', weight: 800, color: '#FFE35A', align: 'center' });
    }
    if (key === 'probs') {
      const r = [clamp(env.cue('probs', 'six') / 0.3), clamp(env.cue('probs', 'two') / 0.3), clamp(env.cue('probs', 'oh') / 0.3)];
      probBar(ctx, f, edges, 1);
      // reveal labels staged by cue
      ctx.save();
      [0, 1, 2].forEach((k) => { if (r[k] < 1) { const x0 = edges[k], x1 = edges[k + 1]; rr(ctx, x0 + 2, 1070, Math.max(2, x1 - x0 - 4), 64, 14); ctx.fillStyle = COLS[k]; ctx.fill(); } });
      ctx.restore();
    } else if (key === 'surprise') {
      probBar(ctx, f, edges, 1, 1090);
      const v = (-Math.log(P[0])) * easeOut(clamp(l / 1.2));
      surprise(ctx, v, 1.4, 90, 1010 + 0 - 0, 900, 0);
    } else if (afterDrop && !env.is('flat')) {
      probBar(ctx, f, edges, 1);
    }
    if (key === 'surprise') {
      const q = easeOut(clamp(l / 1.5));
      const v = -Math.log(P[0]) * q;
      // star on the true bin
      text(ctx, '★ TRUE', (edges[0] + edges[1]) / 2, 765, { size: 38, family: 'display', weight: 800, color: '#FFE35A', align: 'center' });
      rr(ctx, 80, 225, 920, 235, 24); ctx.fillStyle = 'rgba(21,6,54,0.92)'; ctx.fill();
      surprise(ctx, v, 1.4, 110, 280, 860, 1);
      text(ctx, '−ln 0.665 = ' + (0.4076 * q).toFixed(4), CX, 410, { size: 56, family: 'mono', weight: 800, color: '#FFFFFF', align: 'center' });
    }
    if (key === 'flat') {
      const k = clamp(l / 1.0);
      probBar(ctx, f, edges, k > 0.9 ? 1 : 0, 1070);
      const q = easeOut(clamp(l / 1.5));
      rr(ctx, 80, 225, 920, 235, 24); ctx.fillStyle = 'rgba(21,6,54,0.92)'; ctx.fill();
      surprise(ctx, Math.log(2) * q, 1.4, 110, 280, 860, 1);
      text(ctx, 'ln 2 = ' + (0.6931 * q).toFixed(4), CX, 410, { size: 56, family: 'mono', weight: 800, color: '#FFFFFF', align: 'center' });
    }
    vignette(ctx, 0.45); grain(ctx, t, 0.04);
  },
});
