// Q90 · "Zip the Two Rows Together" — format: zipper. Black and silver macro metalwork with one copper/amber accent.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rr, text, label, glow, vignette, grain,
} from '../lib/kit.js';

const AMB = '#ffb347', CU = '#d9803a', SIL = '#c9d1d9', DIM = '#59626c', INK = '#f4f1ea';
const N = 8;
const TX0 = 110, TDX = 123;               // teeth x positions
const YL = 250, YR = 420;                  // left row bottom, right row top (tooth tips meet around 335)
const MX = 90, MY = 690, MC = 58;          // matrix origin and cell size
const WGT = [0.8, 0.1, 0.1];
const step = (c, d = 0.3) => easeOut(clamp(c / d));

function bg(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0c0d10'); g.addColorStop(1, '#050506');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // brushed texture
  ctx.save(); ctx.globalAlpha = 0.05; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1;
  for (let y = 0; y < 1230; y += 5) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.restore();
}

function tooth(ctx, x, y, dir, state) {
  // dir=+1 tooth hangs down from the left row, -1 rises from the right row
  const w = 86, h = 96;
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  const lit = state === 'hot';
  g.addColorStop(0, lit ? '#8a5a1f' : '#4a5058'); g.addColorStop(0.5, lit ? AMB : '#dfe5ea'); g.addColorStop(1, lit ? '#8a5a1f' : '#4a5058');
  ctx.save();
  if (lit) { ctx.shadowColor = AMB; ctx.shadowBlur = 24; }
  ctx.fillStyle = g;
  rr(ctx, x - w / 2, dir > 0 ? y : y - h, w, h, 14); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2;
  rr(ctx, x - w / 2, dir > 0 ? y : y - h, w, h, 14); ctx.stroke();
}

function zipper(ctx, t, o) {
  const { match = null, closed = 0, hot = -1, hotR = [], bin = [] } = o;
  // tapes
  for (const [yy, hh] of [[YL - 160, 70], [YR + 96, 70]]) {
    const g = ctx.createLinearGradient(0, yy, 0, yy + hh);
    g.addColorStop(0, '#2a2f36'); g.addColorStop(0.5, '#3b424b'); g.addColorStop(1, '#22262c');
    ctx.fillStyle = g; ctx.fillRect(0, yy, W, hh);
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(0, yy + 6, W, 3);
  }
  const off = closed * 125;
  for (let i = 0; i < N; i++) {
    const x = TX0 + i * TDX;
    const shift = closed * 0;
    tooth(ctx, x, YL - 90 + off, 1, hot === i ? 'hot' : 'n');
    tooth(ctx, x, YR + 96 - off, -1, hotR.includes(i) ? 'hot' : 'n');
    label(ctx, `${i}`, x, YL - 98 - 0, { align: 'center', size: 34, color: hot === i ? AMB : DIM, spacing: 2 });
    label(ctx, `${i}`, x, YR + 150, { align: 'center', size: 34, color: hotR.includes(i) ? AMB : DIM, spacing: 2 });
  }
  label(ctx, 'LEFT ROW', 36, YL - 138, { size: 30, color: SIL, spacing: 6 });
  label(ctx, 'RIGHT ROW', 36, YR + 218, { size: 30, color: SIL, spacing: 6 });
}

function matrix(ctx, t, o) {
  const { rowHi = -1, mask = 0, vals = null, dust = 0, a = 1, colHi = [] } = o;
  const n = dust ? N + 1 : N;
  const cs = dust ? 52 : MC;
  ctx.save(); ctx.globalAlpha = a;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const x = MX + c * cs, y = MY + r * cs;
    const isDust = dust && (r === N || c === N);
    const masked = !isDust && c > r && mask > 0;
    let v = vals ? vals[r][c] : 0;
    ctx.fillStyle = masked ? `rgba(30,34,40,${0.35 + 0.6 * mask})` : isDust ? `rgba(120,80,30,0.45)` : `rgba(${60 + 180 * v},${70 + 110 * v},${80 - 20 * v},${0.25 + 0.75 * v})`;
    ctx.fillRect(x + 2, y + 2, cs - 4, cs - 4);
    if (r === rowHi && !masked) { ctx.strokeStyle = AMB; ctx.lineWidth = 3; ctx.strokeRect(x + 2, y + 2, cs - 4, cs - 4); }
    if (masked && mask > 0.6) { ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.moveTo(x + 10, y + 10); ctx.lineTo(x + cs - 10, y + cs - 10); ctx.stroke(); }
  }
  if (rowHi >= 0) { ctx.strokeStyle = AMB; ctx.lineWidth = 5; ctx.shadowColor = AMB; ctx.shadowBlur = 14; ctx.strokeRect(MX, MY + rowHi * cs, n * cs, cs); }
  ctx.restore();
  label(ctx, 'RIGHT x', MX, MY - 14, { size: 28, color: SIL, spacing: 5, alpha: a });
  text(ctx, 'LEFT', MX - 12, MY + n * cs / 2, { size: 28, weight: 700, family: 'mono', color: SIL, align: 'center', rotation: -Math.PI / 2, alpha: a });
  if (dust) {
    label(ctx, 'DUSTBIN', MX + N * cs + cs / 2, MY + n * cs + 40, { size: 26, color: CU, spacing: 3, align: 'center', alpha: a });
  }
}

function softmaxRows() {
  const m = [];
  for (let r = 0; r < N; r++) {
    const row = [];
    let s = 0;
    for (let c = 0; c < N; c++) { const v = Math.exp(-Math.pow((c - (r - 0.7)) * 0.85, 2)); row.push(v); s += v; }
    m.push(row.map((x) => x / s));
  }
  return m;
}
const SM = softmaxRows();
const MASKED = SM.map((row, r) => { const rr_ = row.map((v, c) => (c > r ? 0 : v)); const s = rr_.reduce((p, q) => p + q, 0); return rr_.map((v) => v / s); });

function weightBars(ctx, t, o) {
  const { p = 1, shown = 3, expShow = 0, needle = 0, x0 = 640, y0 = 740 } = o;
  ctx.save(); ctx.globalAlpha = p;
  rr(ctx, x0 - 20, y0 - 70, 400, 520, 18); ctx.fillStyle = 'rgba(20,22,26,0.9)'; ctx.fill(); ctx.strokeStyle = 'rgba(200,209,217,0.3)'; ctx.lineWidth = 2; ctx.stroke();
  label(ctx, 'LEFT COLUMN 2', x0, y0 - 24, { size: 28, color: SIL, spacing: 5 });
  for (let i = 0; i < 3; i++) {
    const a = i < shown ? 1 : 0.25;
    const bx = x0 + 30 + i * 112, bh = WGT[i] * 220;
    ctx.fillStyle = `rgba(255,179,71,${a})`; ctx.fillRect(bx, y0 + 270 - bh, 80, bh);
    text(ctx, WGT[i].toFixed(1), bx + 40, y0 + 270 - bh - 16, { size: 40, weight: 800, family: 'mono', color: INK, align: 'center', alpha: a });
    text(ctx, `x=${i}`, bx + 40, y0 + 318, { size: 36, weight: 700, family: 'mono', color: SIL, align: 'center' });
  }
  ctx.restore();
  return { x0, y0 };
}

export default defineVideo({
  id: 90,
  accent: 'amber',
  posterBeat: 'expected',
  backdrop: false,
  draw(ctx, t, env) {
    const k = env.key;
    bg(ctx);
    const ph = env.phase(k).local;
    const hot = (k === 'teeth' || k === 'matrix') ? 3 : -1;
    const closeP = k === 'lock' ? easeInOut(clamp(ph / 3)) : k === 'hook' ? 0.5 + 0.5 * Math.sin(t * 2.2) : 0;
    let hotR = [];
    if (k === 'teeth') hotR = env.cue('teeth', 'somewhere') >= 0 ? [1, 2, 3] : [];
    if (k === 'expected') hotR = [0, 1, 2];
    zipper(ctx, t, { closed: closeP * 0.6, hot: k === 'expected' ? 2 : hot, hotR });

    // sliding attention band along the right row
    if (k === 'teeth' || k === 'hook') {
      const bx = TX0 + ((k === 'hook' ? 0.5 + 0.5 * Math.sin(t * 1.6) : 0.5 + 0.5 * Math.sin(t * 1.2)) * 7) * TDX;
      ctx.save(); ctx.globalAlpha = 0.55;
      const g = ctx.createLinearGradient(bx - 100, 0, bx + 100, 0);
      g.addColorStop(0, 'rgba(255,179,71,0)'); g.addColorStop(0.5, 'rgba(255,179,71,0.8)'); g.addColorStop(1, 'rgba(255,179,71,0)');
      ctx.fillStyle = g; ctx.fillRect(bx - 100, YR - 30, 200, 160);
      ctx.restore();
    }

    if (k === 'hook') {
      glow(ctx, AMB, 20, () => text(ctx, 'MATCHING = ZIPPING', W / 2, 760, { size: 74, weight: 800, family: 'mono', color: INK, align: 'center', alpha: step(ph, 0.6) }));
      label(ctx, 'left image  ·  right image', W / 2, 830, { align: 'center', size: 34, color: SIL, spacing: 5, alpha: step(ph - 0.4, 0.5) });
    }
    if (k === 'teeth') {
      glow(ctx, AMB, 18, () => text(ctx, 'tooth 3  →  ?', W / 2, 760, { size: 72, weight: 800, family: 'mono', color: INK, align: 'center', alpha: step(ph, 0.4) }));
      label(ctx, 'one tooth = one pixel on a scanline', W / 2, 840, { align: 'center', size: 34, color: SIL, spacing: 4, alpha: step(ph - 0.8, 0.5) });
    }
    if (k === 'matrix') {
      matrix(ctx, t, { a: step(ph, 0.5), rowHi: 3 });
      glow(ctx, AMB, 18, () => text(ctx, 'CROSS ATTENTION', 640, 760, { size: 40, weight: 800, family: 'mono', color: INK, alpha: step(ph - 0.5, 0.4) }));
      text(ctx, 'every left pixel', 640, 830, { size: 38, weight: 600, family: 'mono', color: SIL, alpha: step(ph - 1.0, 0.4) });
      text(ctx, 'asks every right', 640, 880, { size: 38, weight: 600, family: 'mono', color: SIL, alpha: step(ph - 1.0, 0.4) });
      text(ctx, 'pixel on its row', 640, 930, { size: 38, weight: 600, family: 'mono', color: SIL, alpha: step(ph - 1.0, 0.4) });
    }
    if (k === 'attention') {
      const sm = step(env.cue('attention', 'softmax'), 0.6);
      const vals = SM.map((row, r) => row.map((v, c) => lerp(0.15 + 0.2 * ((r * 5 + c * 3) % 7) / 7, v * 2.2, sm)));
      matrix(ctx, t, { rowHi: Math.floor(t * 1.5) % N, vals: vals.map((rw) => rw.map((v) => clamp(v))) });
      text(ctx, '8 × 8', 650, 700, { size: 76, weight: 800, family: 'mono', color: AMB, alpha: step(env.cue('attention', 'eight'), 0.4) });
      text(ctx, 'scores', 650, 765, { size: 40, weight: 600, family: 'mono', color: SIL, alpha: step(env.cue('attention', 'eight'), 0.4) });
      glow(ctx, AMB, 16, () => text(ctx, 'softmax', 650, 880, { size: 52, weight: 800, family: 'mono', color: INK, alpha: sm }));
      text(ctx, 'each row sums to 1', 650, 940, { size: 36, weight: 600, family: 'mono', color: SIL, alpha: sm });
    }
    if (k === 'mask') {
      const m = step(env.cue('mask', 'trims'), 0.8);
      const mm = easeInOut(m);
      const vals = SM.map((row, r) => row.map((v, c) => clamp(lerp(v * 2.2, MASKED[r][c] * 2.2, mm))));
      matrix(ctx, t, { mask: m, vals });
      glow(ctx, AMB, 16, () => text(ctx, 'x\u2032 ≤ x', 650, 760, { size: 90, weight: 800, family: 'mono', color: INK, alpha: step(env.cue('mask', 'left'), 0.4) }));
      text(ctx, 'match sits left', 650, 840, { size: 38, weight: 600, family: 'mono', color: SIL, alpha: step(env.cue('mask', 'left'), 0.4) });
      text(ctx, 'of the pixel', 650, 890, { size: 38, weight: 600, family: 'mono', color: SIL, alpha: step(env.cue('mask', 'left'), 0.4) });
      text(ctx, 'half masked off', 650, 980, { size: 40, weight: 800, family: 'mono', color: CU, alpha: step(env.cue('mask', 'half'), 0.4) });
    }
    if (k === 'needle') {
      matrix(ctx, t, { mask: 1, vals: MASKED.map((r) => r.map((v) => clamp(v * 2.2))), rowHi: 2 });
      glow(ctx, AMB, 18, () => text(ctx, 'between teeth?', 790, 960, { size: 42, weight: 800, family: 'mono', color: INK, align: 'center', alpha: step(ph, 0.4) }));
      // needle wobbling between teeth
      const nx = TX0 + (1.5 + 0.5 * Math.sin(t * 3)) * TDX;
      ctx.save(); ctx.strokeStyle = AMB; ctx.lineWidth = 5; ctx.shadowColor = AMB; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.moveTo(nx, 160); ctx.lineTo(nx, 490); ctx.stroke(); ctx.restore();
    }
    if (k === 'expected') {
      matrix(ctx, t, { mask: 1, vals: MASKED.map((r, i) => r.map((v, c) => (i === 2 ? WGT[c] : clamp(v * 1.2)))), rowHi: 2, a: 0.9 });
      const sh = [env.cue('expected', 'eight') >= 0 ? 1 : 0, env.cue('expected', 'one') >= 0 ? 2 : 1, 3];
      const s3 = env.cue('expected', 'two') >= 0 ? 3 : env.cue('expected', 'one') >= 0 ? 2 : env.cue('expected', 'eight') >= 0 ? 1 : 0;
      weightBars(ctx, t, { shown: s3, x0: 640, y0: 730 });
      const eP = step(env.cue('expected', 'expected'), 0.4);
      const dP = step(env.cue('expected', 'disparity'), 0.4);
      const ex = TX0 + 0.3 * TDX;
      ctx.save(); ctx.globalAlpha = eP; ctx.strokeStyle = AMB; ctx.lineWidth = 6; ctx.shadowColor = AMB; ctx.shadowBlur = 20;
      ctx.beginPath(); ctx.moveTo(ex, 170); ctx.lineTo(ex, 500); ctx.stroke(); ctx.restore();
      glow(ctx, AMB, 16, () => text(ctx, '0.3', ex, 540, { size: 52, weight: 800, family: 'mono', color: INK, align: 'center', alpha: eP }));
      text(ctx, 'x̂ = 0.3', 660, 1128, { size: 42, weight: 800, family: 'mono', color: AMB, alpha: eP });
      glow(ctx, AMB, 18, () => text(ctx, 'd = 2 - 0.3 = 1.7', 610, 1180, { size: 40, weight: 800, family: 'mono', color: INK, alpha: dP }));
    }
    if (k === 'dustbin') {
      matrix(ctx, t, { mask: 1, dust: 1, vals: MASKED.concat([new Array(N).fill(0)]).map((r) => r.concat([0]).map((v) => clamp(v * 2.2))), a: 1 });
      // unmatched teeth drop in
      const drop = step(env.cue('dustbin', 'dustbin'), 0.5);
      glow(ctx, CU, 18, () => text(ctx, 'unmatched → bin', 700, 760, { size: 44, weight: 800, family: 'mono', color: INK, align: 'center', alpha: drop }));
      const cf = step(env.cue('dustbin', 'confidence'), 0.5);
      text(ctx, 'confidence', 700, 860, { size: 44, weight: 700, family: 'mono', color: SIL, align: 'center', alpha: cf });
      rr(ctx, 560, 890, 280, 34, 17); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
      rr(ctx, 560, 890, 280 * 0.72 * cf, 34, 17); ctx.fillStyle = AMB; ctx.fill();
    }
    if (k === 'cost') {
      glow(ctx, AMB, 18, () => text(ctx, 'COST?', W / 2, 760, { size: 120, weight: 800, family: 'mono', color: INK, align: 'center', alpha: step(ph, 0.4) }));
      label(ctx, 'the whole zipper, every row', W / 2, 840, { align: 'center', size: 34, color: SIL, spacing: 4, alpha: step(ph - 0.4, 0.4) });
    }
    if (k === 'memory') {
      // 540 stacked matrices
      const nst = Math.floor(lerp(1, 18, step(env.cue('memory', 'five'), 1.2)));
      for (let i = nst - 1; i >= 0; i--) {
        ctx.save(); ctx.translate(120 + i * 6, 700 + i * -3);
        ctx.fillStyle = i === 0 ? 'rgba(255,179,71,0.35)' : 'rgba(200,209,217,0.10)'; ctx.strokeStyle = i === 0 ? AMB : 'rgba(200,209,217,0.45)'; ctx.lineWidth = 2;
        ctx.fillRect(0, 0, 320, 320); ctx.strokeRect(0, 0, 320, 320); ctx.restore();
      }
      label(ctx, '960 × 960', 280, 1090, { size: 34, color: SIL, spacing: 3, align: 'center' });
      text(ctx, '× 540 rows', 280, 1142, { size: 40, weight: 700, family: 'mono', color: SIL, align: 'center', alpha: step(env.cue('memory', 'five'), 0.4) });
      glow(ctx, AMB, 20, () => text(ctx, '5 × 10^8', 690, 740, { size: 88, weight: 800, family: 'mono', color: INK, align: 'center', alpha: step(env.cue('memory', 'million'), 0.4) }));
      text(ctx, 'per head, per layer', 690, 806, { size: 36, weight: 600, family: 'mono', color: SIL, align: 'center', alpha: step(env.cue('memory', 'million'), 0.4) });
      text(ctx, 'but no D max', 690, 900, { size: 46, weight: 800, family: 'mono', color: AMB, align: 'center', alpha: step(env.cue('memory', 'max'), 0.4) });
      text(ctx, 'no 3D convolutions', 690, 960, { size: 40, weight: 700, family: 'mono', color: AMB, align: 'center', alpha: step(env.cue('memory', 'convolutions') + 0.1, 0.4) });
    }
    if (k === 'lock') {
      [['NO FIXED RANGE', 'fixed'], ['OCCLUSION + CONFIDENCE', 'occlusions'], ['ONE TOOTH, ONE PARTNER', 'tooth']].forEach(([s, c], i) => {
        const a = step(env.cue('lock', c) + 0.15, 0.3);
        glow(ctx, AMB, 16, () => text(ctx, s, W / 2, 700 + i * 100, { size: i === 1 ? 46 : 54, weight: 800, family: 'mono', color: INK, align: 'center', alpha: a }));
      });
      const z = step(env.cue('lock', 'closes'), 0.5);
      if (z > 0) glow(ctx, AMB, 40, () => text(ctx, 'ZIPPED', W / 2, 1080, { size: 120, weight: 800, family: 'mono', color: AMB, align: 'center', alpha: z, letterSpacing: 6 }));
    }
    vignette(ctx, 0.65);
    grain(ctx, t, 0.03);
  },
});
