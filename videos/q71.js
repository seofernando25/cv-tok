// Q71 · "32x Off Doorbuster" — format: black-friday. Retail circular: starbursts, price tags, receipt total.
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, rr, text, grain, vignette, counter } from '../lib/kit.js';

const RED = '#E10E1E', DEEP = '#7A0710', YEL = '#FFE11A', INK = '#FFF8E0', BLK = '#1A0508';
const CX = W / 2;
const C = 96, K = 7;
const REG = K * K * C * C; // 451,584
const DW = K * K * C, PW = C * C;

function starburst(ctx, x, y, r1, r2, n, rot, fill, stroke) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i / (n * 2)) * Math.PI * 2;
    const r = i % 2 ? r1 : r2;
    ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.lineWidth = 8; ctx.strokeStyle = stroke; ctx.stroke(); }
}

function bg(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#D40D1C'); g.addColorStop(0.55, '#9C0A15'); g.addColorStop(0.64, '#2A0609'); g.addColorStop(1, '#12030 4'.replace(' ', ''));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // rotating sunburst rays behind everything
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, 1180); ctx.clip();
  ctx.translate(CX, 600); ctx.rotate(t * 0.05);
  for (let i = 0; i < 24; i++) {
    ctx.rotate(Math.PI / 12);
    ctx.fillStyle = 'rgba(255,225,26,0.07)';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1400, -120); ctx.lineTo(1400, 120); ctx.fill();
  }
  ctx.restore();
  // marquee bulbs along the top
  for (let i = 0; i < 14; i++) {
    const on = Math.floor(t * 4 + i) % 2;
    ctx.beginPath(); ctx.arc(40 + i * 77, 150, 9, 0, 7);
    ctx.fillStyle = on ? YEL : '#8A5A00'; ctx.fill();
  }
}

function tag(ctx, x, y, w, h, fill, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 50, -h / 2); ctx.lineTo(w / 2, -h / 2); ctx.lineTo(w / 2, h / 2); ctx.lineTo(-w / 2 + 50, h / 2); ctx.lineTo(-w / 2, 0); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = BLK; ctx.stroke();
  ctx.beginPath(); ctx.arc(-w / 2 + 52, 0, 11, 0, 7); ctx.fillStyle = BLK; ctx.fill();
  ctx.restore();
}

const T = (ctx, s, x, y, o = {}) => text(ctx, s, x, y, { family: 'display', weight: 800, align: 'center', color: INK, ...o });

function hook(ctx, t, env) {
  const l = env.phase('hook').local;
  const k = easeOutBack(clamp(l / 0.4));
  ctx.save();
  ctx.translate(CX, 560 + (l < 0.3 ? Math.sin(l * 90) * 10 * (1 - l / 0.3) : 0));
  ctx.rotate(-0.08); ctx.scale(k, k);
  starburst(ctx, 0, 0, 380, 480, 18, t * 0.3, YEL, BLK);
  starburst(ctx, 0, 0, 300, 360, 18, -t * 0.3, RED, null);
  T(ctx, '32×', 0, 60, { size: 300, color: INK, stroke: BLK, strokeWidth: 20, baseline: 'alphabetic' });
  T(ctx, 'OFF', 0, 190, { size: 150, color: YEL, stroke: BLK, strokeWidth: 16 });
  ctx.restore();
  const b = clamp((l - 0.5) / 0.3);
  T(ctx, 'CONVOLUTION DOORBUSTER', CX, 1080, { size: 58, color: YEL, alpha: b, letterSpacing: 4 });
  ctx.save(); ctx.translate(CX, 1150); ctx.rotate(0.03);
  rr(ctx, -380, -60, 760, 120, 18); ctx.fillStyle = BLK; ctx.fill();
  T(ctx, 'TODAY ONLY · WHILE CHANNELS LAST', 0, 14, { size: 38, color: YEL, alpha: b });
  ctx.restore();
}

function price(ctx, t, env) {
  const l = env.phase('price').local;
  const k = easeOutBack(clamp(l / 0.5));
  T(ctx, 'REGULAR PRICE', CX, 290, { size: 64, color: YEL });
  ctx.save(); ctx.translate(CX, 640); ctx.rotate(-0.04); ctx.scale(k, k);
  tag(ctx, 0, 0, 900, 460, INK, 0);
  T(ctx, 'STANDARD 7×7 CONV', 30, -120, { size: 44, color: BLK });
  T(ctx, 'k²·C² weights', 30, -50, { size: 52, color: DEEP, family: 'mono' });
  const n = Math.round(REG * easeOut(clamp((l - 0.3) / 1.6)));
  T(ctx, n.toLocaleString('en-US'), 30, 90, { size: 130, color: RED, family: 'display' });
  T(ctx, 'C = 96 · k = 7', 30, 165, { size: 40, color: BLK, family: 'mono' });
  ctx.restore();
  // little price-counter flicker
  T(ctx, '49 × 9,216', CX, 1000, { size: 60, color: INK, family: 'mono', alpha: clamp((l - 1) / 0.4) });
  T(ctx, 'ouch.', CX, 1090, { size: 70, color: YEL, alpha: clamp((l - 2.2) / 0.4) });
}

/** a 12 × 8 grid of 96 channel chips; mode picks what they carry */
function chips(ctx, t, l, mode, prog) {
  const cw = 70, ch = 70, gx = 12, gy = 8, x0 = CX - (gx * cw) / 2 + cw / 2, y0 = 380;
  const rg = rng(7);
  for (let i = 0; i < 96; i++) {
    const r = Math.floor(i / gx), c = i % gx;
    const d = clamp(prog * 1.6 - (i / 96) * 0.6);
    if (d <= 0) { rg(); continue; }
    const x = x0 + c * cw, y = y0 + r * ch;
    const hue = (i * 37) % 360;
    ctx.save(); ctx.translate(x, y); ctx.scale(d, d);
    rr(ctx, -30, -30, 60, 60, 10); ctx.fillStyle = `hsl(${hue} 80% 55%)`; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = BLK; ctx.stroke();
    if (mode === 'dw') {
      // own 7x7 filter: 3x3 hint of dots
      ctx.fillStyle = BLK;
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { ctx.beginPath(); ctx.arc(-14 + a * 14, -14 + b * 14, 3.5, 0, 7); ctx.fill(); }
    }
    ctx.restore();
    rg();
  }
}

function coupon1(ctx, t, env) {
  const l = env.phase('coupon-one').local;
  T(ctx, 'COUPON #1', CX, 240, { size: 90, color: YEL });
  T(ctx, 'DEPTHWISE', CX, 320, { size: 56, color: INK, letterSpacing: 8 });
  chips(ctx, t, l, 'dw', clamp(l / 1.2));
  // each chip gets own 7x7 stamp banner
  const k = easeOutBack(clamp((l - 1.2) / 0.5));
  ctx.save(); ctx.translate(CX, 1010); ctx.rotate(-0.03); ctx.scale(k, k);
  tag(ctx, 0, 0, 860, 170, YEL, 0);
  T(ctx, 'ONE 7×7 EACH · NO MIXING', 20, -8, { size: 46, color: BLK });
  T(ctx, `k²·C = ${DW.toLocaleString('en-US')}`, 20, 52, { size: 52, color: RED, family: 'mono' });
  ctx.restore();
}

function coupon2(ctx, t, env) {
  const l = env.phase('coupon-two').local;
  T(ctx, 'COUPON #2', CX, 240, { size: 90, color: YEL });
  T(ctx, 'POINTWISE · 1×1', CX, 320, { size: 56, color: INK, letterSpacing: 8 });
  // queue of channel customers merging in a funnel at the register
  const mix = easeInOut(clamp((l - 0.6) / 1.6));
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n);
    const sx = 120 + i * 76, sy = 460 + (i % 2) * 60;
    const x = lerp(sx, CX, mix), y = lerp(sy, 760, mix);
    const hue = (i * 61) % 360;
    ctx.beginPath(); ctx.arc(x, y, 34 - mix * 8, 0, 7); ctx.fillStyle = `hsl(${hue} 85% 55%)`; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = BLK; ctx.stroke();
    ctx.beginPath(); ctx.arc(x - 10, y - 6, 5, 0, 7); ctx.arc(x + 10, y - 6, 5, 0, 7); ctx.fillStyle = BLK; ctx.fill();
    if (mix > 0.1) { ctx.globalAlpha = mix; ctx.beginPath(); ctx.moveTo(CX, 780); ctx.lineTo(x, y); ctx.strokeStyle = 'rgba(255,225,26,0.4)'; ctx.lineWidth = 3; ctx.stroke(); ctx.globalAlpha = 1; }
    void a;
  }
  // register
  rr(ctx, CX - 190, 790, 380, 120, 20); ctx.fillStyle = YEL; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = BLK; ctx.stroke();
  T(ctx, 'ALL C IN → ALL C OUT', CX, 862, { size: 38, color: BLK });
  const k = easeOutBack(clamp((l - 1.8) / 0.5));
  ctx.save(); ctx.translate(CX, 1050); ctx.rotate(0.03); ctx.scale(k, k);
  tag(ctx, 0, 0, 820, 150, INK, 0);
  T(ctx, `C² = ${PW.toLocaleString('en-US')}`, 20, 26, { size: 76, color: RED, family: 'mono' });
  ctx.restore();
}

function total(ctx, t, env) {
  const l = env.phase('total').local;
  // receipt
  const k = easeOut(clamp(l / 0.5));
  ctx.save(); ctx.translate(CX, 140 + (1 - k) * 200); ctx.globalAlpha = k;
  ctx.fillStyle = INK; ctx.fillRect(-420, 0, 840, 760);
  ctx.fillStyle = INK; ctx.beginPath();
  for (let i = 0; i <= 28; i++) { const x = -420 + i * 30; ctx.lineTo(x, 760 + (i % 2 ? 24 : 0)); }
  ctx.lineTo(420, 760); ctx.fill();
  const mono = { family: 'mono', color: BLK, size: 44, align: 'left' };
  T(ctx, 'RECEIPT', 0, 80, { size: 60, color: BLK });
  const rows = [['Depthwise k²C', DW.toLocaleString('en-US')], ['Pointwise C²', PW.toLocaleString('en-US')]];
  rows.forEach(([a, b], i) => {
    const q = clamp((l - 0.3 - i * 0.4) / 0.3);
    text(ctx, a, -380, 180 + i * 70, { ...mono, alpha: q });
    text(ctx, b, 380, 180 + i * 70, { ...mono, align: 'right', alpha: q });
  });
  ctx.fillStyle = BLK; ctx.fillRect(-380, 340, 760, 5);
  const q3 = clamp((l - 1.2) / 0.4);
  text(ctx, 'TOTAL', -380, 410, { ...mono, alpha: q3, weight: 800 });
  text(ctx, (DW + PW).toLocaleString('en-US'), 380, 410, { ...mono, align: 'right', alpha: q3, weight: 800 });
  text(ctx, 'was ' + REG.toLocaleString('en-US'), 380, 470, { ...mono, align: 'right', color: '#777', size: 38, alpha: q3 });
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-60 + 20 - 320 + 300, 450, 0, 0);
  const r1 = clamp(env.cue('total', 'One') / 0.4), r2 = clamp(env.cue('total', 'Point') / 0.4);
  text(ctx, '1/C ≈ 0.0104', -380, 560, { ...mono, size: 46, alpha: r1, color: DEEP });
  text(ctx, '1/k² ≈ 0.0204', -380, 630, { ...mono, size: 46, alpha: r2, color: DEEP });
  ctx.restore();
  const s = easeOutBack(clamp(env.cue('total', 'Thirty-two') / 0.5 + (env.cue('total', 'Thirty-two') > -5 ? 0 : -1)));
  if (s > 0) {
    ctx.save(); ctx.translate(CX + 200, 930); ctx.rotate(-0.12); ctx.scale(s, s);
    starburst(ctx, 0, 0, 160, 215, 14, 0, YEL, BLK);
    T(ctx, '≈32×', 0, 30, { size: 112, color: RED, stroke: BLK, strokeWidth: 10 });
    T(ctx, 'CHEAPER', 0, 82, { size: 38, color: BLK });
    ctx.restore();
  }
  if (l > 1.3) T(ctx, `ratio ${(((DW + PW) / REG)).toFixed(4)}`, CX - 230, 1000, { size: 44, color: YEL, family: 'mono' });
}

function close(ctx, t, env) {
  const l = env.phase('close').local;
  ctx.save(); ctx.translate(CX, 560); ctx.rotate(-0.06);
  const k = easeOutBack(clamp(l / 0.5));
  ctx.scale(k, k);
  starburst(ctx, 0, 0, 400, 470, 22, t * 0.2, YEL, BLK);
  T(ctx, 'SPACE', 0, -40, { size: 130, color: RED, stroke: BLK, strokeWidth: 12 });
  T(ctx, '+ CHANNELS', 0, 90, { size: 112, color: BLK });
  ctx.restore();
  const q = clamp((l - 0.9) / 0.5);
  T(ctx, 'split them · save 32×', CX, 1060, { size: 64, color: YEL, alpha: q });
  // sold-out stamp
  if (l > 1.6) { ctx.save(); ctx.translate(CX, 1130); ctx.rotate(-0.03); T(ctx, '— NO COUPON STACKING LIMIT —', 0, 0, { size: 36, color: INK, alpha: 0.8 }); ctx.restore(); }
}

const SHOTS = { hook, price, 'coupon-one': coupon1, 'coupon-two': coupon2, total, close };

export default defineVideo({
  id: 71,
  backdrop: false,
  draw(ctx, t, env) {
    bg(ctx, t);
    (SHOTS[env.key] || close)(ctx, t, env);
    // countdown timer strip
    const left = Math.max(0, env.duration - t);
    rr(ctx, 40, 168, 250, 64, 14); ctx.fillStyle = BLK; ctx.fill();
    text(ctx, `00:${String(Math.floor(left)).padStart(2, '0')}`, 165, 216, { size: 44, family: 'mono', color: YEL, align: 'center', weight: 800 });
    vignette(ctx, 0.5); grain(ctx, t, 0.05);
  },
});
