// Q52 · "Count The Stamps" — stamp-the-ribbon. Top-down kraft desk, a rubber stamp walks along a paper ribbon.
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rr, text, rng, grain, vignette } from '../lib/kit.js';

const SERIF = 'Rockwell, "American Typewriter", Georgia, serif';
const TYPE = '"American Typewriter", "Courier New", monospace';
const INK = '#1d2a8f';
const RED = '#c4332b';
const CW = 80;
const RY = 640, RHT = 120;

function desk(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#8a6a45'); g.addColorStop(0.55, '#6e5233'); g.addColorStop(0.7, '#2a1f14'); g.addColorStop(1, '#17110b');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = rng(11);
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 160; i++) {
    const x = r() * W, y = r() * 1250, l = 20 + r() * 70, a = 0.04 + r() * 0.08;
    ctx.strokeStyle = r() > 0.5 ? `rgba(255,236,200,${a})` : `rgba(40,25,10,${a * 1.4})`;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l, y + (r() - 0.5) * 8); ctx.stroke();
  }
}

function cfgFor(env) {
  const k = env.key;
  if (k === 'hook' || k === 'plain') return { n: 9, p: 0, k: 3, s: 1 };
  if (k === 'pad') return { n: 9, p: 1, k: 3, s: 1 };
  return { n: 9, p: 1, k: 3, s: 2 };
}

function ribbon(ctx, cfg, padAnim) {
  const total = cfg.n + 2 * cfg.p;
  const full = (9 + 2) * CW;
  const x0 = (W - full) / 2 + (1 - 0) * 0;
  const base = x0 + CW; // original ribbon starts one cell in so padding has room
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 10;
  // blank tape (padding)
  if (cfg.p > 0 && padAnim > 0) {
    ctx.globalAlpha = padAnim;
    for (const side of [-1, 1]) {
      const x = side < 0 ? base - cfg.p * CW * padAnim : base + cfg.n * CW;
      ctx.fillStyle = '#d9d3c2'; ctx.fillRect(x, RY + 6, cfg.p * CW * padAnim, RHT - 12);
    }
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = '#f1e6c9'; ctx.fillRect(base, RY, cfg.n * CW, RHT);
  ctx.restore();
  ctx.strokeStyle = 'rgba(70,50,20,0.45)'; ctx.lineWidth = 2;
  const start = base - cfg.p * CW * padAnim, endc = base + (cfg.n + cfg.p * padAnim) * CW;
  for (let c = 0; c <= total; c++) {
    const x = base - cfg.p * CW + c * CW;
    if (x < start - 1 || x > endc + 1) continue;
    ctx.beginPath(); ctx.moveTo(x, RY + 4); ctx.lineTo(x, RY + RHT - 4); ctx.stroke();
  }
  // padding label
  if (cfg.p > 0 && padAnim > 0.6) {
    ctx.save(); ctx.globalAlpha = padAnim;
    text(ctx, 'blank', base - CW / 2, RY + 68, { size: 30, family: TYPE, color: '#6b6250', align: 'center', weight: 700 });
    text(ctx, 'blank', base + cfg.n * CW + CW / 2, RY + 68, { size: 30, family: TYPE, color: '#6b6250', align: 'center', weight: 700 });
    ctx.restore();
  }
  // ruler
  const ry = RY + RHT + 40;
  const rx0 = start, rw = endc - start;
  ctx.fillStyle = '#e9c46a'; ctx.fillRect(rx0, ry, rw, 70);
  ctx.strokeStyle = '#3a2a10'; ctx.lineWidth = 3;
  const cells = Math.round(rw / CW);
  for (let c = 0; c <= cells; c++) {
    ctx.beginPath(); ctx.moveTo(rx0 + c * CW, ry); ctx.lineTo(rx0 + c * CW, ry + (c % 1 === 0 ? 34 : 20)); ctx.stroke();
    if (c < cells) text(ctx, String(c), rx0 + c * CW + CW / 2, ry + 62, { size: 34, family: TYPE, weight: 700, color: '#3a2a10', align: 'center' });
  }
  return { base, start };
}

function stampTool(ctx, cx, topY, kw, squash) {
  const w = kw * CW;
  ctx.save();
  ctx.translate(cx, topY + 120); ctx.scale(1 + squash * 0.06, 1 - squash * 0.1); ctx.translate(-cx, -(topY + 120));
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 20;
  // handle
  rr(ctx, cx - 36, topY - 190, 72, 190, 30); ctx.fillStyle = '#b7743a'; ctx.fill();
  rr(ctx, cx - 70, topY - 230, 140, 70, 34); ctx.fillStyle = '#c9854a'; ctx.fill();
  ctx.shadowColor = 'transparent';
  // block
  rr(ctx, cx - w / 2 - 6, topY - 20, w + 12, 60, 12); ctx.fillStyle = '#9a5f2d'; ctx.fill();
  // rubber face
  rr(ctx, cx - w / 2, topY + 36, w, 54, 8); ctx.fillStyle = INK; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx - w / 2 + 8, topY + 42, w - 16, 8);
  ctx.restore();
}

function stampRun(ctx, t, env, cfg, base, padAnim, local, startAt) {
  const total = cfg.n + 2 * cfg.p;
  const N = Math.floor((total - cfg.k) / cfg.s) + 1;
  const cyc = cfg.s === 1 ? 0.36 : 0.52;
  const q = Math.max(0, (local - startAt) / cyc);
  const idx = Math.min(N - 1, Math.floor(q));
  const fr = q >= N ? 1 : q - Math.floor(q);
  const left = base - cfg.p * CW;
  const cxOf = (i) => left + (i * cfg.s + cfg.k / 2) * CW;
  const done = q >= N ? N : idx + (fr > 0.55 ? 1 : 0);
  // prints
  for (let i = 0; i < Math.min(N, done); i++) {
    const x = left + i * cfg.s * CW, w = cfg.k * CW;
    ctx.save();
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = INK; rr(ctx, x + 6, RY + 14, w - 12, RHT - 28, 8); ctx.fill();
    ctx.restore();
    text(ctx, String(i + 1), x + w / 2, RY + 76, { size: 56, family: SERIF, weight: 800, color: '#f4efe0', align: 'center' });
  }
  // stamp
  let cx, lift, sq = 0;
  if (q >= N) { cx = cxOf(N - 1); lift = 160 * easeOut(clamp((q - N) * 1.2)); }
  else {
    const prev = idx === 0 ? cxOf(0) : cxOf(idx - 1);
    const hop = easeInOut(clamp(fr / 0.5));
    cx = idx === 0 ? cxOf(0) : lerp(prev, cxOf(idx), hop);
    const arc = Math.sin(clamp(fr / 0.5) * Math.PI) * 70;
    const down = fr > 0.5 ? (fr < 0.62 ? (fr - 0.5) / 0.12 : 1 - (fr - 0.62) / 0.38) : 0;
    lift = idx === 0 && q < 0.01 ? 120 : lerp(120, 0, 1) * (1 - Math.max(0, down)) * (fr > 0.5 ? 1 : 0) + (fr <= 0.5 ? 120 : 0) + arc * 0;
    lift = fr <= 0.5 ? 110 + arc : 110 * (1 - Math.max(0, Math.min(1, (fr - 0.5) / 0.1))) + 0;
    sq = fr > 0.6 && fr < 0.8 ? Math.sin((fr - 0.6) / 0.2 * Math.PI) : 0;
    if (fr > 0.62) lift = 110 * Math.max(0, 1 - (fr - 0.62) * 4) * 0;
  }
  stampTool(ctx, cx, RY - 90 - lift, cfg.k, sq);
  return { N, done: Math.min(N, done) };
}

function counter(ctx, label, val, y, color = '#f4efe0') {
  text(ctx, label, W / 2, y - 150, { size: 38, family: TYPE, weight: 700, color: '#d9c7a0', align: 'center' });
  text(ctx, String(val), W / 2, y + 40, { size: 210, family: SERIF, weight: 800, color, align: 'center', shadow: { color: 'rgba(0,0,0,0.6)', blur: 20, y: 8 } });
}

function plaque(ctx, str, y, a = 1, size = 54) {
  ctx.save(); ctx.globalAlpha = a;
  rr(ctx, 70, y, 940, 120, 14); ctx.fillStyle = '#f1e6c9'; ctx.fill();
  ctx.strokeStyle = '#3a2a10'; ctx.lineWidth = 4; ctx.setLineDash([14, 10]); ctx.stroke(); ctx.setLineDash([]);
  text(ctx, str, W / 2, y + 78, { size, family: TYPE, weight: 800, color: '#2a1d0c', align: 'center' });
  ctx.restore();
}

function checkScene(ctx, t, env) {
  const l = env.phase('check').local;
  // mini ribbon with 36 cells and 16 prints
  const cw = 25, x0 = (W - 36 * cw) / 2, y = 400;
  ctx.fillStyle = '#f1e6c9'; ctx.fillRect(x0 + 2 * cw, y, 32 * cw, 90);
  ctx.fillStyle = '#d9d3c2'; ctx.fillRect(x0, y, 2 * cw, 90); ctx.fillRect(x0 + 34 * cw, y, 2 * cw, 90);
  const shown = Math.floor(clamp((l - 4.2) / 3) * 16);
  for (let i = 0; i < shown; i++) {
    ctx.fillStyle = INK; ctx.globalAlpha = 0.85; ctx.fillRect(x0 + (i * 2) * cw + 4, y + 20 + (i % 2) * 22, 5 * cw - 8, 28); ctx.globalAlpha = 1;
  }
  text(ctx, 'n 32 · k 5 · p 2 · s 2', W / 2, 340, { size: 44, family: TYPE, weight: 800, color: '#f4efe0', align: 'center' });
  const lines = [['32 + 4 \u2212 5 = 31', 0.2], ['31 \u00f7 2 = 15.5, floor 15', 1.8], ['15 + 1 = 16', 3.3]];
  lines.forEach(([s, at], i) => {
    const a = clamp((l - at) / 0.4);
    text(ctx, s, W / 2, 660 + i * 125, { size: 76, family: SERIF, weight: 800, color: i === 2 ? '#ffd166' : '#f4efe0', align: 'center', alpha: a });
  });
  const k = easeOutBack(clamp((l - 4.2) / 0.5));
  if (k > 0) { ctx.save(); ctx.translate(W / 2, 1060); ctx.scale(k, k); text(ctx, '16', 0, 70, { size: 240, family: SERIF, weight: 800, color: '#ffd166', align: 'center' }); ctx.restore(); }
}

export default defineVideo({
  id: 52,
  backdrop: false,
  draw(ctx, t, env) {
    desk(ctx, t);
    const key = env.key;
    const cfg = cfgFor(env);
    if (key === 'check') { checkScene(ctx, t, env); vignette(ctx, 0.6); grain(ctx, t, 0.04); return; }
    const ph = env.phase(key);
    const padAnim = key === 'pad' ? easeOut(clamp(ph.local / 0.9)) : (cfg.p > 0 ? 1 : 0);
    const { base } = ribbon(ctx, cfg, padAnim);
    const startAt = key === 'pad' ? 1.1 : (key === 'hook' ? 1.0 : 0.6);
    const out = stampRun(ctx, t, env, { ...cfg }, base, padAnim, key === 'formula' || key === 'lock' ? 99 : ph.local, startAt);
    if (key === 'hook') {
      text(ctx, 'ribbon n = 9 · stamp k = 3', W / 2, 920, { size: 56, family: TYPE, weight: 800, color: '#f4efe0', align: 'center', alpha: easeOut(clamp(ph.local / 0.4)) });
    }
    if (key === 'plain') {
      counter(ctx, 'prints', out.done, 1130);
      text(ctx, 'last start = 9 \u2212 3 = 6', W / 2, 920, { size: 54, family: TYPE, weight: 800, color: '#f4efe0', align: 'center', alpha: easeOut(clamp(ph.local / 0.6 - 1)) });
    }
    if (key === 'pad') { counter(ctx, 'prints', out.done, 1130); text(ctx, '9 + 2 = 11 wide', W / 2, 920, { size: 56, family: TYPE, weight: 800, color: '#f4efe0', align: 'center', alpha: padAnim }); }
    if (key === 'stride') { counter(ctx, 'prints', out.done, 1130); text(ctx, 'hop s = 2', W / 2, 920, { size: 60, family: TYPE, weight: 800, color: '#ffd166', align: 'center' }); }
    if (key === 'formula' || key === 'lock') {
      const f = easeOut(clamp(ph.local / 0.5));
      
      const lead = key === 'lock' ? 1 : f;
      plaque(ctx, 'n_out = floor( (n + 2p \u2212 k) / s ) + 1', key === 'lock' ? 930 : 990, lead, 48);
      if (key === 'lock') plaque(ctx, 'how many times does it fit?', 1070, easeOut(clamp(ph.local / 0.6)), 52);
    }
    vignette(ctx, 0.6);
    grain(ctx, t, 0.04);
  },
});
