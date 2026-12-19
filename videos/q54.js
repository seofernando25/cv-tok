// Q54 · "Your Receipt, Sir" — the-receipt. A thermal printer itemises a conv layer; the receipt really feeds out and prints.
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, rr, text, rng, grain, vignette } from '../lib/kit.js';

const MONO = '"Courier New", Courier, Menlo, monospace';
const PAPER = '#efe9d9';
const INKC = '#2b2723';
const PX0 = 170, PW = 740, SLOT = 250;

// each line: beat key, offset seconds into the beat, y centre, render
const LINES = [
  { b: 'hook', at: 0.6, y: 336, str: 'CONV-MART', size: 66, align: 'c', bold: true },
  { b: 'hook', at: 1.5, y: 398, str: 'layer 1 \u00b7 conv 3x3', size: 40, align: 'c' },
  { b: 'hook', at: 2.2, y: 446, rule: true },
  { b: 'item', at: 0.5, y: 506, l: '3x3x3 weights', r: '27', size: 42 },
  { b: 'bias', at: 0.5, y: 568, l: 'bias (you forgot)', r: '+1', size: 42, hot: true },
  { b: 'bias', at: 1.8, y: 616, rule: true },
  { b: 'bias', at: 2.4, y: 676, l: 'PER FILTER', r: '28', size: 44, bold: true },
  { b: 'total', at: 0.5, y: 738, l: 'x 64 filters', r: '', size: 42 },
  { b: 'total', at: 2.4, y: 786, rule: true },
  { b: 'total', at: 3.0, y: 858, l: 'TOTAL', r: '1,792', size: 56, bold: true },
  { b: 'image', at: 0.4, y: 930, l: 'image size', r: '0', size: 42 },
  { b: 'image', at: 2.0, y: 1010, barcode: true },
];

function counterBg(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2a2420'); g.addColorStop(0.6, '#171310'); g.addColorStop(1, '#0b0908');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = rng(21);
  for (let i = 0; i < 90; i++) {
    const y = r() * 1300; ctx.strokeStyle = `rgba(255,220,170,${0.015 + r() * 0.03})`; ctx.lineWidth = 2 + r() * 3;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(300, y + r() * 18 - 9, 700, y + r() * 18 - 9, W, y + r() * 10); ctx.stroke();
  }
  const l = ctx.createRadialGradient(W / 2, 420, 60, W / 2, 620, 900);
  l.addColorStop(0, 'rgba(255,200,120,0.16)'); l.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = l; ctx.fillRect(0, 0, W, H);
}

function printer(ctx, t, printing) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 20;
  rr(ctx, 100, 110, W - 200, 150, 34); ctx.fillStyle = '#3a3d42'; ctx.fill();
  ctx.restore();
  const g = ctx.createLinearGradient(0, 110, 0, 260);
  g.addColorStop(0, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0.25)');
  rr(ctx, 100, 110, W - 200, 150, 34); ctx.fillStyle = g; ctx.fill();
  rr(ctx, PX0 - 20, SLOT - 18, PW + 40, 26, 10); ctx.fillStyle = '#08090a'; ctx.fill();
  // LED
  ctx.fillStyle = printing ? '#5cff8a' : '#2a6a3f'; ctx.beginPath(); ctx.arc(160, 150, 12, 0, 7); ctx.fill();
  text(ctx, 'THERMAL \u00b7 58mm', W - 150, 160, { size: 36, family: MONO, weight: 700, color: '#aeb4bb', align: 'right' });
}

function barcode(ctx, x, y, w, h, p) {
  const r = rng(77);
  let cx = x;
  ctx.fillStyle = INKC;
  const stop = x + w * p;
  while (cx < stop) {
    const bw = 3 + Math.floor(r() * 3) * 3;
    ctx.fillRect(cx, y, Math.min(bw, stop - cx), h);
    cx += bw + 3 + Math.floor(r() * 3) * 3;
  }
}

function drawLine(ctx, L, prog, t) {
  const p = clamp(prog);
  ctx.save();
  ctx.beginPath(); ctx.rect(PX0, L.y - 70, PW, 140 * 0 + 150); ctx.clip();
  const reveal = (L.y - 40) + p * 90; // head wipes downwards as line prints
  const col = L.hot ? '#b3261e' : INKC;
  if (L.rule) {
    ctx.strokeStyle = INKC; ctx.lineWidth = 4; ctx.setLineDash([10, 10]);
    ctx.beginPath(); ctx.moveTo(PX0 + 40, L.y); ctx.lineTo(PX0 + 40 + (PW - 80) * p, L.y); ctx.stroke();
  } else if (L.barcode) {
    barcode(ctx, PX0 + 70, L.y - 40, PW - 140, 100, p);
    if (p > 0.8) text(ctx, '0 1792 0027 28 64', W / 2, L.y + 92, { size: 36, family: MONO, weight: 700, color: INKC, align: 'center' });
  } else if (L.align === 'c') {
    const s = L.str.slice(0, Math.ceil(L.str.length * p));
    text(ctx, s, W / 2, L.y + L.size * 0.3, { size: L.size, family: MONO, weight: L.bold ? 800 : 700, color: col, align: 'center' });
  } else {
    const x0 = PX0 + 44, x1 = PX0 + PW - 44;
    const wt = L.bold ? 800 : 700;
    const lw = ctx.measureText ? 0 : 0;
    text(ctx, L.l.slice(0, Math.ceil(L.l.length * clamp(p * 2))), x0, L.y + L.size * 0.3, { size: L.size, family: MONO, weight: wt, color: col });
    if (L.r) {
      const lwid = L.l.length * L.size * 0.6;
      const rwid = L.r.length * L.size * 0.6;
      const ds = x0 + lwid + 14, de = x1 - rwid - 14;
      ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.setLineDash([3, 9]); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ds, L.y + L.size * 0.3 - 6); ctx.lineTo(lerp(ds, de, clamp((p - 0.3) / 0.4)), L.y + L.size * 0.3 - 6); ctx.stroke(); ctx.setLineDash([]);
      if (p > 0.7) text(ctx, L.r, x1, L.y + L.size * 0.3, { size: L.size, family: MONO, weight: wt, color: col, align: 'right' });
    }
  }
  ctx.restore();
}

export default defineVideo({
  id: 54,
  backdrop: false,
  draw(ctx, t, env) {
    counterBg(ctx, t);
    const idxOf = (k) => env.beats.findIndex((b) => b.key === k);
    const curI = env.beatIndex;
    // progress per line
    let bottom = SLOT, printing = false;
    const progs = LINES.map((L) => {
      const bi = idxOf(L.b);
      let p;
      if (curI > bi) p = 1;
      else if (curI < bi) p = 0;
      else p = clamp((env.phase(L.b).local - L.at) / (L.barcode ? 1.2 : 0.55));
      if (p > 0) bottom = Math.max(bottom, L.y + (L.barcode ? 130 : 56) * (0.4 + 0.6 * p));
      if (p > 0 && p < 1) printing = true;
      return p;
    });
    const jx = printing ? Math.sin(t * 95) * 1.6 : 0;
    ctx.save();
    ctx.translate(jx, 0);
    // paper
    const pb = Math.min(bottom + 30, 1100);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 36; ctx.shadowOffsetY = 14;
    ctx.beginPath(); ctx.moveTo(PX0, SLOT);
    ctx.lineTo(PX0 + PW, SLOT); ctx.lineTo(PX0 + PW, pb);
    for (let i = 0; i <= 18; i++) ctx.lineTo(PX0 + PW - (i * PW) / 18, pb + (i % 2 ? 14 : 0));
    ctx.closePath(); ctx.fillStyle = PAPER; ctx.fill();
    ctx.restore();
    const sh = ctx.createLinearGradient(PX0, 0, PX0 + PW, 0);
    sh.addColorStop(0, 'rgba(0,0,0,0.12)'); sh.addColorStop(0.12, 'rgba(0,0,0,0)'); sh.addColorStop(0.88, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = sh; ctx.fillRect(PX0, SLOT, PW, pb - SLOT);
    LINES.forEach((L, i) => { if (progs[i] > 0) drawLine(ctx, L, progs[i], t); });
    // PAID stamp
    if (env.is('lock')) {
      const l = env.phase('lock').local;
      const k = easeOutBack(clamp((l - 1.8) / 0.35));
      if (k > 0) {
        ctx.save(); ctx.translate(560, 1010); ctx.rotate(-0.18); ctx.scale(k * 1.0, k * 1.0);
        ctx.strokeStyle = '#c4332b'; ctx.lineWidth = 10; ctx.globalAlpha = 0.9;
        rr(ctx, -270, -70, 540, 140, 16); ctx.fillStyle = 'rgba(239,233,217,0.93)'; ctx.fill(); ctx.stroke();
        text(ctx, 'PAID IN FULL', 0, 24, { size: 68, family: MONO, weight: 800, color: '#c4332b', align: 'center' });
        ctx.restore();
      }
    }
    ctx.restore();
    printer(ctx, t, printing);
    // formula ticket (lock)
    if (env.is('lock')) {
      const k = easeOut(clamp(env.phase('lock').local / 0.5));
      ctx.save(); ctx.globalAlpha = k;
      ctx.translate(0, (1 - k) * 40);
      rr(ctx, 90, 1118, W - 180, 70, 10); ctx.fillStyle = '#ffd166'; ctx.fill();
      text(ctx, 'P = C_out \u00b7 (k\u00b2 \u00b7 C_in + 1)', W / 2, 1168, { size: 44, family: MONO, weight: 800, color: '#2b2723', align: 'center' });
      ctx.restore();
    }
    // highlight bias line
    if (env.is('bias')) {
      const l = env.phase('bias').local;
      const a = easeOut(clamp((l - 0.9) / 0.4)) * (0.6 + 0.4 * Math.sin(t * 8));
      ctx.strokeStyle = `rgba(179,38,30,${a})`; ctx.lineWidth = 6; rr(ctx, PX0 + 20, 538, PW - 40, 60, 10); ctx.stroke();
    }
    vignette(ctx, 0.55);
    grain(ctx, t, 0.05);
  },
});
