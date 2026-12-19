// Q89 · "The Tower Never Stops" — format: tetris-stack. CRT arcade cabinet; the cost volume is the tower of disparity slabs.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, rr, text, label, glow, vignette, grain,
} from '../lib/kit.js';

const CYAN = '#2ef2ff', PINK = '#ff3ea5', INK = '#e8fbff', YEL = '#ffe14d';
const HH = 540, WW = 960, CC = 32, DMAX = 192;
const WX = 300, WY0 = 230, WY1 = 1112, WWID = 480;   // well frame
const BASE = 1100, DY = 4.2, SLAB_W = 380, SK = 70, SLAB_H = 56;
const CXS = 510;

const hue = (i) => `hsl(${lerp(188, 330, i / DMAX)}, 100%, 62%)`;
const commas = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const step = (c, d = 0.3) => easeOut(clamp(c / d));

function crt(ctx, t) {
  ctx.fillStyle = '#050816'; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W / 2, 640, 80, W / 2, 640, 1100);
  g.addColorStop(0, 'rgba(46,242,255,0.16)'); g.addColorStop(0.5, 'rgba(255,62,165,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // faint pixel grid
  ctx.strokeStyle = 'rgba(80,120,255,0.05)'; ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 36) { ctx.beginPath(); ctx.moveTo(x, 120); ctx.lineTo(x, 1230); ctx.stroke(); }
  for (let y = 120; y < 1230; y += 36) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
}

function scanlines(ctx, t) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = (t * 18) % 6; y < H; y += 6) ctx.fillRect(0, y, W, 2.4);
  // rolling bar
  const by = ((t * 140) % (H + 400)) - 200;
  const g = ctx.createLinearGradient(0, by, 0, by + 200);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(160,220,255,0.05)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, by, W, 200);
  ctx.restore();
}

function well(ctx, danger, t) {
  ctx.save();
  rr(ctx, WX - 12, WY0 - 20, WWID + 24, WY1 - WY0 + 40, 18);
  ctx.fillStyle = 'rgba(6,10,36,0.85)'; ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = CYAN; ctx.shadowColor = CYAN; ctx.shadowBlur = 18; ctx.stroke();
  ctx.restore();
  // danger line at the D max ceiling
  const y = BASE - DMAX * DY - 18;
  ctx.save();
  const f = danger > 0 ? 0.5 + 0.5 * Math.sin(t * 14) : 0;
  ctx.strokeStyle = danger > 0 ? `rgba(255,${60 + 80 * f},${70},1)` : 'rgba(255,62,100,0.8)';
  ctx.lineWidth = 5; ctx.setLineDash([22, 14]); ctx.shadowColor = '#ff3e64'; ctx.shadowBlur = danger > 0 ? 24 : 8;
  ctx.beginPath(); ctx.moveTo(WX, y); ctx.lineTo(WX + WWID, y); ctx.stroke();
  ctx.restore();
  label(ctx, `D MAX = ${DMAX}`, WX + 6, y - 14, { size: 28, color: '#ff6a85', spacing: 3 });
}

function slabShape(ctx, cx, y, w, sk, h, th) {
  ctx.beginPath();
  ctx.moveTo(cx - w / 2 + sk, y - h); ctx.lineTo(cx + w / 2 + sk, y - h); ctx.lineTo(cx + w / 2, y); ctx.lineTo(cx - w / 2, y); ctx.closePath();
}

function slab(ctx, i, y, a = 1, lit = false, spread = 1) {
  const c = hue(i);
  ctx.save();
  ctx.globalAlpha = a;
  // front edge
  ctx.fillStyle = c; ctx.globalAlpha = a * 0.85;
  ctx.fillRect(CXS - SLAB_W / 2, y, SLAB_W, Math.max(3, DY * spread - 0.5));
  // top face
  slabShape(ctx, CXS, y, SLAB_W, SK, SLAB_H, 0);
  ctx.globalAlpha = a * (lit ? 0.75 : 0.32); ctx.fillStyle = c; ctx.fill();
  ctx.globalAlpha = a; ctx.lineWidth = lit ? 3 : 1.4; ctx.strokeStyle = lit ? '#fff' : c; ctx.stroke();
  ctx.restore();
}

function tower(ctx, nf, { tint = 1, lift = 0 } = {}) {
  const n = Math.floor(nf);
  for (let i = 0; i < n; i++) slab(ctx, i, BASE - i * DY, tint, i === n - 1 && nf < DMAX);
  const fr = nf - n;
  if (fr > 0 && n < DMAX) slab(ctx, n, BASE - n * DY - (1 - easeOut(fr)) * 160, tint, true);
}

function hud(ctx, t, score, n, nextIdx) {
  label(ctx, 'SCORE', 70, 160, { size: 28, color: CYAN, spacing: 6 });
  glow(ctx, CYAN, 16, () => text(ctx, commas(score), 70, 224 - 4, { size: 60, weight: 800, family: 'mono', color: INK, letterSpacing: 0 }));
  label(ctx, 'd =', 40, 400, { size: 30, color: PINK, spacing: 4 });
  glow(ctx, PINK, 18, () => text(ctx, `${Math.max(0, Math.min(DMAX, n - 1)) | 0}`, 40, 480, { size: 88, weight: 800, family: 'mono', color: '#fff' }));
  // next box
  label(ctx, 'NEXT', 840, 400, { size: 28, color: PINK, spacing: 6 });
  rr(ctx, 830, 420, 200, 120, 14); ctx.strokeStyle = PINK; ctx.lineWidth = 4; ctx.stroke();
  ctx.save(); ctx.translate(-CXS + 925 - 20, 0);
  ctx.beginPath(); ctx.rect(CXS - 50, 0, 100 * 3, 2000); ctx.restore();
  ctx.save();
  const sx = 0.42;
  ctx.translate(925 - 45, 505); ctx.scale(sx, sx);
  ctx.translate(-CXS, 0);
  slab(ctx, nextIdx, 0, 1, true, 3);
  ctx.restore();
}

function bigSlab(ctx, t, p, env) {
  // one full score map seen from above: H x W grid of matching scores
  const x0 = 130, y0 = 420, w = 820, h = 460;
  const r = rng(9);
  ctx.save(); ctx.globalAlpha = p;
  rr(ctx, x0, y0, w, h, 14); ctx.fillStyle = 'rgba(10,20,60,0.9)'; ctx.fill(); ctx.save(); ctx.clip();
  const cols = 32, rows = 18, cw = w / cols, ch = h / rows;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const v = 0.5 + 0.5 * Math.sin(i * 0.5 + j * 0.31 + t * 0.8) * Math.cos(j * 0.4 - i * 0.2);
    ctx.fillStyle = `hsla(${lerp(190, 330, v)},100%,${40 + v * 25}%,${0.35 + 0.4 * v})`;
    ctx.fillRect(x0 + i * cw + 1, y0 + j * ch + 1, cw - 2, ch - 2);
  }
  ctx.restore();
  ctx.strokeStyle = CYAN; ctx.lineWidth = 6; ctx.shadowColor = CYAN; ctx.shadowBlur = 20; rr(ctx, x0, y0, w, h, 14); ctx.stroke();
  ctx.shadowBlur = 0;
  // dimension arrows
  const hP = step(env.cue('slab', 'height'), 0.4), wP = step(env.cue('slab', 'width'), 0.4);
  ctx.strokeStyle = YEL; ctx.fillStyle = YEL; ctx.lineWidth = 5;
  ctx.globalAlpha = p * hP;
  ctx.beginPath(); ctx.moveTo(x0 - 40, y0); ctx.lineTo(x0 - 40, y0 + h); ctx.stroke();
  text(ctx, 'H = 540', x0 - 56, y0 + h / 2, { size: 40, weight: 800, family: 'mono', color: YEL, align: 'center', rotation: -Math.PI / 2 });
  ctx.globalAlpha = p * wP;
  ctx.beginPath(); ctx.moveTo(x0, y0 + h + 40); ctx.lineTo(x0 + w, y0 + h + 40); ctx.stroke();
  text(ctx, 'W = 960', x0 + w / 2, y0 + h + 92, { size: 40, weight: 800, family: 'mono', color: YEL, align: 'center' });
  ctx.globalAlpha = p;
  label(ctx, 'ONE BLOCK = ONE d', W / 2, 360, { align: 'center', size: 30, color: PINK, spacing: 5 });
  ctx.restore();
}

export default defineVideo({
  id: 89,
  accent: 'pink',
  posterBeat: 'channels',
  backdrop: false,
  draw(ctx, t, env) {
    const k = env.key;
    crt(ctx, t);
    let nf = 0, C = 1;
    if (k === 'hook') nf = 4 + 60 * Math.pow(clamp(env.phase('hook').local / 3.2), 1.6);
    else if (k === 'slab') nf = 1;
    else if (k === 'stack') {
      const z = env.cue('stack', 'zero'), o = env.cue('stack', 'one'), tw = env.cue('stack', 'two');
      nf = z < 0 ? 0 : o < 0 ? 0.4 + easeOut(clamp(z / 0.5)) * 0.6 : tw < 0 ? 1 + easeOut(clamp(o / 0.5)) : 2 + easeOut(clamp(tw / 0.5));
      const go = env.cue('stack', 'going'), nn = env.cue('stack', 'ninety');
      const win = (env.beats.find((b) => b.key === 'stack').words.find((w) => w.w.toLowerCase().includes('ninety')).s - env.beats.find((b) => b.key === 'stack').words.find((w) => w.w.toLowerCase().includes('going')).s) + 0.9;
      if (go >= 0) nf = 3 + (DMAX - 3) * Math.pow(clamp(go / win), 1.8);
    } else {
      nf = DMAX;
      if (k === 'channels') C = lerp(1, CC, easeInOut(clamp(env.phase('channels').local / 4.0)));
      else C = CC;
    }
    if (k === 'channels' || k === 'danger' || k === 'more' || k === 'lock') C = k === 'channels' ? C : CC;
    if (k === 'hook' || k === 'slab' || k === 'stack') C = 1;
    const score = Math.floor(nf) * HH * WW * C;
    const nextIdx = Math.min(DMAX, Math.floor(nf) + 1);
    const danger = k === 'danger' ? clamp(env.cue('danger', 'needs') / 0.1) : 0;
    well(ctx, k === 'danger' && env.cue('danger', 'overflows') > -0.1 ? 1 : 0, t);
    hud(ctx, t, score, Math.floor(nf) + 1, nextIdx);

    if (k === 'slab') bigSlab(ctx, t, step(env.phase('slab').local, 0.4), env);
    else {
      const tint = k === 'lock' ? 0.6 : 1;
      tower(ctx, nf, { tint });
      // extra blocks (the scene needs more than D max)
      if (k === 'danger') {
        const e = env.cue('danger', 'overflows');
        const f0 = env.cue('danger', 'needs');
        if (f0 >= 0) {
          const dt = Math.max(0, e >= 0 ? e + 0.9 : f0 * 0.9);
          const ty = BASE - DMAX * DY - 30;
          let x = CXS, y = 150 + Math.min(1, f0 / 1.1) * (ty - 150), rot = 0, a = 1;
          if (e >= 0) { const q = e; x = CXS + q * q * 520 + q * 60; y = ty + q * 120 + q * q * 900; rot = q * 2.2; a = clamp(1 - q * 0.6); }
          ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.translate(-CXS, 0);
          ctx.globalAlpha = a; slab(ctx, DMAX, 0, 1, true, 3);
          ctx.restore();
          if (e >= -0.05) {
            const f = easeOutBack(clamp((e + 0.05) / 0.4));
            glow(ctx, '#ff3e64', 30, () => text(ctx, 'OUT OF RANGE', W / 2 - 0, 720, { size: 64, weight: 800, family: 'mono', color: '#fff', align: 'center', alpha: clamp(f), rotation: -0.05 }));
            label(ctx, 'd = 230 needed · D max = 192', W / 2, 780, { align: 'center', size: 30, color: '#ff8fa3', spacing: 3, alpha: clamp(f) });
          }
        }
      }
      if (k === 'more') {
        // the 3D conv window grinding up the tower
        const q = (t * 0.45) % 1;
        const y = BASE - (0.5 + 0.5 * Math.sin(t * 1.8)) * 700 - 50;
        ctx.save(); ctx.globalAlpha = 0.9;
        glow(ctx, PINK, 24, () => { ctx.strokeStyle = PINK; ctx.lineWidth = 6; ctx.strokeRect(CXS - 170, y - 70, 340, 120); });
        ctx.restore();
        label(ctx, '3D CNN', CXS - 170, y - 86, { size: 28, color: PINK, spacing: 4 });
      }
    }

    // bottom strip under the well (y 1130–1200)
    if (k === 'channels') {
      const parts = [['192', 'hundred', CYAN], ['540', 'five', '#fff'], ['960', 'nine', '#fff'], ['32', 'thirty', PINK]];
      let x = 70;
      parts.forEach(([s, w, c], i) => {
        const a = step(env.cue('channels', w), 0.25);
        text(ctx, s, x, 1180, { size: 54, weight: 800, family: 'mono', color: c, alpha: a });
        x += s.length * 33 + 20;
        if (i < 3) { text(ctx, '×', x - 8, 1178, { size: 46, weight: 700, family: 'mono', color: 'rgba(255,255,255,0.6)', alpha: a }); x += 56; }
      });
      text(ctx, '= 3.2 × 10^9'.replace('^9', ''), 700, 1180, { size: 54, weight: 800, family: 'mono', color: YEL, alpha: step(env.cue('channels', 'billion'), 0.3) });
    }
    if (k === 'more') {
      [['1-TO-1', 'one-to-one', 90], ['OCCLUSION', 'occlusion', 520]].forEach(([s, c, x], i) => {
        const a = step(env.cue('more', c) + 0.3, 0.3);
        ctx.save(); ctx.globalAlpha = a;
        rr(ctx, x, 1138, 440, 70, 14); ctx.fillStyle = 'rgba(255,62,100,0.15)'; ctx.fill(); ctx.strokeStyle = '#ff3e64'; ctx.lineWidth = 3; ctx.stroke();
        text(ctx, `${s}  ✗`.replace('✗', 'X'), x + 220, 1189, { size: 44, weight: 800, family: 'mono', color: '#ff8fa3', align: 'center' });
        ctx.restore();
      });
    }
    if (k === 'stack') {
      label(ctx, `${Math.min(DMAX, Math.floor(nf))} / ${DMAX} blocks`, W / 2, 1180, { align: 'center', size: 36, color: CYAN, spacing: 4 });
    }
    if (k === 'danger') {
      label(ctx, 'range fixed before training', W / 2, 1180, { align: 'center', size: 34, color: '#ff8fa3', spacing: 4, alpha: step(env.cue('danger', 'picked'), 0.4) });
    }
    if (k === 'lock') {
      const pa = step(env.cue('lock', 'game') + 0.1, 0.25);
      ['EXPENSIVE', 'CAPPED', 'CLUELESS'].forEach((s, i) => {
        const a = step(env.cue('lock', ['expensive', 'capped', 'clueless'][i]) + 0.2, 0.25);
        glow(ctx, i === 1 ? '#ff3e64' : CYAN, 16, () => text(ctx, s, W / 2, 330 + i * 90, { size: 56, weight: 800, family: 'mono', color: '#fff', alpha: a, align: 'center' }));
      });
      if (pa > 0) {
        ctx.save(); ctx.globalAlpha = 0.55 * pa; ctx.fillStyle = '#000'; ctx.fillRect(0, 560, W, 330); ctx.restore();
        const fl = 0.75 + 0.25 * Math.sin(t * 16);
        glow(ctx, PINK, 40, () => text(ctx, 'GAME OVER', W / 2, 760, { size: 150, weight: 800, family: 'mono', color: '#fff', align: 'center', alpha: pa * fl, letterSpacing: 2 }));
      }
    }
    scanlines(ctx, t);
    vignette(ctx, 0.7);
    grain(ctx, t, 0.035);
  },
});
