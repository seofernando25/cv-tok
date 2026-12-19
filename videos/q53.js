// Q53 · "Two Doors, One Image" — choose-your-path. Night-blue storybook, parchment page, ink; page-turn wipes between beats.
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rr, text, rng, grain, vignette } from '../lib/kit.js';

const SERIF = 'Palatino, "Palatino Linotype", "Book Antiqua", Georgia, serif';
const INK = '#2a1a0c';
const INK2 = '#5b3a1c';
const PAGE = '#d9c394';
const FOREST = '#2f6b3f';
const CASTLE = '#8b4a9c';
const MARK = '#ff9d1c';
const PAGES = { hook: 1, valid: 14, shrink: 15, vanish: 16, same: 17, castle: 18, catch: 19, stride: 20, lock: 21 };
const TURN = { hook: null, valid: 'turn to page 14', shrink: 'turn to page 15', vanish: 'turn to page 16', same: 'turn to page 17', castle: 'turn to page 18', catch: 'turn to page 19', stride: 'turn to page 20', lock: 'the end' };

function night(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0e1230'); g.addColorStop(1, '#05060f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = rng(5);
  for (let i = 0; i < 70; i++) {
    const x = r() * W, y = r() * H, s = 1 + r() * 2.2, tw = 0.4 + 0.6 * Math.abs(Math.sin(t * (0.6 + r()) + i));
    ctx.fillStyle = `rgba(210,220,255,${0.25 * tw + 0.1})`; ctx.fillRect(x, y, s, s);
  }
}

function page(ctx, key) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
  rr(ctx, 44, 104, W - 88, 1080, 18); ctx.fillStyle = PAGE; ctx.fill();
  ctx.restore();
  const g = ctx.createRadialGradient(W / 2, 640, 200, W / 2, 640, 760);
  g.addColorStop(0, 'rgba(255,240,200,0.18)'); g.addColorStop(1, 'rgba(90,50,10,0.38)');
  rr(ctx, 44, 104, W - 88, 1080, 18); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(42,26,12,0.55)'; ctx.lineWidth = 4; rr(ctx, 70, 130, W - 140, 1028, 8); ctx.stroke();
  ctx.lineWidth = 1.5; rr(ctx, 78, 138, W - 156, 1012, 6); ctx.stroke();
  text(ctx, `\u2014 ${PAGES[key]} \u2014`, W / 2, 196, { size: 44, family: SERIF, weight: 700, color: INK2, align: 'center', style: 'italic' });
  const tp = TURN[key];
  if (tp) text(ctx, tp, W / 2, 1120, { size: 40, family: SERIF, weight: 700, color: INK2, align: 'center', style: 'italic' });
}

function tile(ctx, cx, cy, n, sc, { ring = 0, tint = '#3b6fa8', label = true, alpha = 1, ringColor = '#1a1208' } = {}) {
  const s = n * sc;
  ctx.save(); ctx.globalAlpha *= alpha;
  const rs = ring * sc;
  if (ring) { ctx.fillStyle = ringColor; ctx.fillRect(cx - s / 2 - rs, cy - s / 2 - rs, s + 2 * rs, s + 2 * rs); }
  const g = ctx.createLinearGradient(cx - s / 2, cy - s / 2, cx + s / 2, cy + s / 2);
  g.addColorStop(0, '#e9a84c'); g.addColorStop(0.5, tint); g.addColorStop(1, '#2a3d6e');
  ctx.fillStyle = g; ctx.fillRect(cx - s / 2, cy - s / 2, s, s);
  // little pixel pattern: a moon
  const m = Math.max(4, s / 8);
  ctx.fillStyle = 'rgba(255,250,220,0.85)';
  ctx.beginPath(); ctx.arc(cx + s * 0.18, cy - s * 0.16, s * 0.12, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(20,24,50,0.8)'; ctx.fillRect(cx - s * 0.5, cy + s * 0.22, s, s * 0.28);
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeRect(cx - s / 2, cy - s / 2, s, s);
  ctx.restore();
  if (label && s > 70) text(ctx, `${n}\u00d7${n}`, cx, cy + s / 2 + 52 + rs, { size: 40, family: SERIF, weight: 800, color: INK, align: 'center', alpha });
}

function kernelBox(ctx, x, y, s, colour = MARK) {
  ctx.save(); ctx.shadowColor = colour; ctx.shadowBlur = 18;
  ctx.strokeStyle = colour; ctx.lineWidth = 6; ctx.strokeRect(x, y, s, s);
  ctx.fillStyle = 'rgba(255,157,28,0.25)'; ctx.fillRect(x, y, s, s);
  ctx.restore();
}

function forestIcon(ctx, x, y, s, a = 1) {
  ctx.save(); ctx.globalAlpha = a;
  [[0, 0, 1], [-0.7, 0.2, 0.75], [0.7, 0.25, 0.7]].forEach(([dx, dy, k]) => {
    const bx = x + dx * s, by = y + dy * s;
    ctx.fillStyle = FOREST; ctx.beginPath(); ctx.moveTo(bx, by - s * k); ctx.lineTo(bx - s * 0.45 * k, by); ctx.lineTo(bx + s * 0.45 * k, by); ctx.closePath(); ctx.fill();
    ctx.fillStyle = INK; ctx.fillRect(bx - 4, by, 8, s * 0.2 * k);
  });
  ctx.restore();
}
function castleIcon(ctx, x, y, s, a = 1) {
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = CASTLE; ctx.fillRect(x - s * 0.7, y - s * 0.5, s * 1.4, s * 0.9);
  for (let i = 0; i < 4; i++) ctx.fillRect(x - s * 0.7 + i * s * 0.4, y - s * 0.7, s * 0.2, s * 0.2);
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y + s * 0.4, s * 0.25, Math.PI, 0); ctx.fill(); ctx.fillRect(x - s * 0.25, y + s * 0.4, s * 0.5, 0.01);
  ctx.restore();
}

function signpost(ctx, x, y, str, colour, glowA = 0) {
  ctx.save();
  if (glowA > 0) { ctx.shadowColor = MARK; ctx.shadowBlur = 36 * glowA; }
  rr(ctx, x - 200, y - 54, 400, 108, 12); ctx.fillStyle = '#c4a46a'; ctx.fill();
  ctx.strokeStyle = glowA > 0.5 ? MARK : INK; ctx.lineWidth = 5; ctx.stroke();
  ctx.restore();
  text(ctx, str, x, y + 14, { size: 50, family: SERIF, weight: 800, color: colour, align: 'center' });
}

function inkPath(ctx, pts, p = 1, color = INK, w = 8) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.setLineDash([22, 12]);
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  const n = Math.max(1, Math.floor(p * (pts.length - 1)));
  for (let i = 1; i <= n; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke(); ctx.restore();
}

function sceneHook(ctx, t, env) {
  const l = env.phase('hook').local;
  tile(ctx, W / 2, 430, 32, 7, { label: true });
  text(ctx, 'You are this.', W / 2, 700, { size: 50, family: SERIF, weight: 700, color: INK, align: 'center', style: 'italic', alpha: clamp(l / 0.5) });
  const f = easeOut(clamp((l - 0.9) / 1.2));
  inkPath(ctx, [[W / 2, 760], [W / 2 - 120, 830], [290, 900]], f);
  inkPath(ctx, [[W / 2, 760], [W / 2 + 120, 830], [790, 900]], f);
  const gl = 0.5 + 0.5 * Math.sin(t * 5);
  if (f > 0.8) {
    signpost(ctx, 290, 960, 'VALID forest', FOREST, env.cue('hook', 'Two') > -1 ? gl : 0);
    signpost(ctx, 790, 960, 'SAME castle', CASTLE, env.cue('hook', 'Two') > -1 ? 1 - gl : 0);
    forestIcon(ctx, 290, 1060, 50); castleIcon(ctx, 790, 1060, 50);
  }
}

function sceneValid(ctx, t, env) {
  const l = env.phase('valid').local;
  const sc = 20, n = 32, cx = W / 2, cy = 610;
  const s = n * sc * 0.6; // 384
  const u = s / n;
  // tile
  tile(ctx, cx, cy, n, u, { label: false });
  // invalid edge zone
  const x0 = cx - s / 2, y0 = cy - s / 2;
  // valid centres: kernel top-left from 0..29 (30 positions)
  ctx.save(); ctx.strokeStyle = FOREST; ctx.lineWidth = 6; ctx.setLineDash([14, 8]);
  ctx.strokeRect(x0 + u, y0 + u, s - 2 * u, s - 2 * u); ctx.restore();
  // kernel sliding along the top edge
  const pos = Math.floor(easeInOut(clamp((l - 0.6) / 4)) * 29);
  kernelBox(ctx, x0 + pos * u, y0 + 0 * u + (pos % 2) * 0, 3 * u);
  forestIcon(ctx, 190, 380, 70); forestIcon(ctx, 890, 400, 80);
  text(ctx, 'only fully-inside positions', W / 2, 900, { size: 48, family: SERIF, weight: 700, color: FOREST, align: 'center', style: 'italic' });
  text(ctx, 'p = 0 \u00b7 output n \u2212 k + 1', W / 2, 980, { size: 52, family: SERIF, weight: 800, color: INK, align: 'center' });
  text(ctx, 'no fake border data', W / 2, 1050, { size: 44, family: SERIF, weight: 600, color: INK2, align: 'center', alpha: clamp((l - 1.8) / 0.5) });
}

function sceneShrink(ctx, t, env) {
  const l = env.phase('shrink').local;
  const sizes = [32, 30, 28, 26, 24, 22, 20];
  const sc = 4.2, gap = 22;
  const total = sizes.reduce((a, n) => a + n * sc, 0) + gap * (sizes.length - 1);
  let x = (W - total) / 2;
  sizes.forEach((n, i) => {
    const w = n * sc;
    const k = easeOutBack(clamp((l - 0.3 - i * 0.42) / 0.4));
    if (k > 0) {
      tile(ctx, x + w / 2, 520, n, sc * k, { label: false, alpha: clamp(k) });
      text(ctx, String(n), x + w / 2, 520 + 80 + 40, { size: 44, family: SERIF, weight: 800, color: INK, align: 'center', alpha: clamp(k) });
      if (i > 0) text(ctx, '\u22122', x - gap / 2 - 4, 480, { size: 36, family: SERIF, weight: 800, color: '#b3261e', align: 'center', alpha: clamp(k) });
    }
    x += w + gap;
  });
  text(ctx, 'each 3\u00d73 layer: 32, 30, 28, 26\u2026', W / 2, 800, { size: 50, family: SERIF, weight: 700, color: INK, align: 'center', style: 'italic' });
  forestIcon(ctx, 160, 1000, 60); forestIcon(ctx, 920, 1020, 70);
  text(ctx, 'width shrinks by k \u2212 1', W / 2, 960, { size: 56, family: SERIF, weight: 800, color: '#b3261e', align: 'center' });
}

function sceneVanish(ctx, t, env) {
  const l = env.phase('vanish').local, d = env.phase('vanish').dur;
  const layer = Math.floor(easeInOut(clamp((l - 0.3) / (d - 1.6))) * 15.99);
  const n = 32 - 2 * layer;
  const s = Math.max(n, 0) * 11;
  tile(ctx, W / 2, 520, n, 11, { label: false });
  text(ctx, `layer ${layer}`, W / 2, 920, { size: 52, family: SERIF, weight: 700, color: INK2, align: 'center', style: 'italic' });
  text(ctx, `${n}\u00d7${n}`, W / 2, 1040, { size: 120, family: SERIF, weight: 800, color: n <= 2 ? '#b3261e' : INK, align: 'center' });
  // faint outline of the original
  ctx.save(); ctx.strokeStyle = 'rgba(42,26,12,0.35)'; ctx.lineWidth = 3; ctx.setLineDash([10, 10]); ctx.strokeRect(W / 2 - 176, 520 - 176, 352, 352); ctx.restore();
  if (n <= 2) text(ctx, 'THE PATH ENDS', W / 2, 820, { size: 60, family: SERIF, weight: 800, color: '#b3261e', align: 'center' });
}

function sceneSame(ctx, t, env) {
  const l = env.phase('same').local;
  const u = 11.5;
  const ring = clamp((l - 0.6) / 1.2) > 0 ? 1 : 0;
  const ring2 = env.cue('same', 'five') > -0.2 ? 2 : ring;
  const r = ring2;
  const grow = easeOut(clamp((l - 0.5) / 0.8));
  tile(ctx, W / 2, 500, 32, u, { ring: r * grow, label: false });
  const kk = r === 2 ? 5 : 3;
  const x0 = W / 2 - 16 * u - r * u * grow, y0 = 500 - 16 * u - r * u * grow;
  kernelBox(ctx, x0, y0, kk * u);
  castleIcon(ctx, 170, 330, 80); castleIcon(ctx, 910, 340, 90);
  text(ctx, `${32 + 2 * r * 1}\u00d7${32 + 2 * r * 1} padded`, W / 2, 870, { size: 48, family: SERIF, weight: 700, color: INK2, align: 'center', style: 'italic', alpha: grow });
  text(ctx, `k = ${kk}, so p = ${r}`, W / 2, 960, { size: 72, family: SERIF, weight: 800, color: CASTLE, align: 'center' });
  text(ctx, 'p = (k \u2212 1) / 2', W / 2, 1050, { size: 56, family: SERIF, weight: 800, color: INK, align: 'center' });
}

function sceneCastle(ctx, t, env) {
  const l = env.phase('castle').local;
  const xs = [150, 330, 510, 690, 870];
  xs.forEach((x, i) => {
    const k = easeOutBack(clamp((l - 0.2 - i * 0.3) / 0.4));
    if (k > 0) tile(ctx, x, 560, 32, 4.6 * k, { label: false, alpha: clamp(k) });
  });
  text(ctx, '32', W / 2, 800, { size: 130, family: SERIF, weight: 800, color: CASTLE, align: 'center' });
  text(ctx, 'every layer', W / 2, 870, { size: 48, family: SERIF, weight: 700, color: INK2, align: 'center', style: 'italic' });
  // skip connection arc
  const sk = clamp((l - 1.6) / 1.0);
  if (sk > 0) {
    ctx.save(); ctx.strokeStyle = MARK; ctx.lineWidth = 8; ctx.shadowColor = MARK; ctx.shadowBlur = 16;
    ctx.beginPath(); const steps = Math.floor(sk * 40);
    for (let i = 0; i <= steps; i++) { const a = i / 40; const x = lerp(150, 870, a), y = 450 - Math.sin(a * Math.PI) * 150; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke(); ctx.restore();
    text(ctx, 'skip connection: sizes match', W / 2, 250 + 0, { size: 46, family: SERIF, weight: 800, color: '#7a3d00', align: 'center', alpha: sk });
  }
  castleIcon(ctx, W / 2, 1010, 70);
}

function sceneCatch(ctx, t, env) {
  const l = env.phase('catch').local;
  const u = 16;
  tile(ctx, W / 2, 520, 16, u, { ring: 2, label: false });
  // pulse border zeros
  const s = 16 * u, rs = 2 * u;
  const g = 0.5 + 0.5 * Math.sin(t * 6);
  ctx.save(); ctx.strokeStyle = `rgba(255,70,60,${0.5 + 0.5 * g})`; ctx.lineWidth = 8; ctx.shadowColor = '#ff463c'; ctx.shadowBlur = 20;
  ctx.strokeRect(W / 2 - s / 2 - rs, 520 - s / 2 - rs, s + 2 * rs, s + 2 * rs); ctx.restore();
  // zeros
  const pad = s + 2 * rs;
  for (let i = 0; i < 8; i++) text(ctx, '0', W / 2 - pad / 2 + rs / 2 + i * (pad - rs) / 7, 520 - pad / 2 + rs * 0.78, { size: 36, family: SERIF, weight: 800, color: '#ffb3ad', align: 'center', alpha: 0.9 });
  text(ctx, 'zeros that were never in the photo', W / 2, 880, { size: 48, family: SERIF, weight: 700, color: '#b3261e', align: 'center', style: 'italic' });
  const e = easeOut(clamp((l - 1.8) / 0.6));
  rr(ctx, 120, 940, W - 240, 110, 14); ctx.fillStyle = 'rgba(179,38,30,0.15)'; ctx.fill();
  text(ctx, 'the net can sense where the edge is', W / 2, 1010, { size: 46, family: SERIF, weight: 800, color: INK, align: 'center', alpha: e });
}

function sceneStride(ctx, t, env) {
  const l = env.phase('stride').local;
  const a = easeOut(clamp(l / 0.5));
  const rows = [
    ['Keras', 'same: n_out = ceil(n / s)', CASTLE, 0.2],
    ['', 'padding added for you, maybe uneven', INK2, 1.6],
    ['PyTorch', 'you choose the padding yourself', FOREST, 3.0],
    ['', "padding='same' only for stride 1", INK2, 4.2],
  ];
  // signposts
  signpost(ctx, W / 2, 420, 's > 1 ?', INK, 0.4 + 0.4 * Math.sin(t * 4));
  let y = 620;
  rows.forEach(([h, str, c, at]) => {
    const k = easeOut(clamp((l - at) / 0.5));
    if (h) text(ctx, h, 110, y, { size: 56, family: SERIF, weight: 800, color: c, alpha: k });
    else y += 0;
    text(ctx, str, h ? 360 : 110, h ? y : y, { size: h ? 40 : 40, family: SERIF, weight: h ? 700 : 600, color: h ? INK : INK2, alpha: k, style: h ? '' : 'italic' });
    y += h ? 70 : 150;
  });
  text(ctx, 'stride 2: 32 becomes 16', W / 2, 1040, { size: 60, family: SERIF, weight: 800, color: CASTLE, align: 'center', alpha: easeOut(clamp((l - 2) / 0.6)) });
}

function sceneLock(ctx, t, env) {
  const l = env.phase('lock').local;
  const k = easeOut(clamp(l / 0.8));
  tile(ctx, 290, 540, 12, 17 * k + 0.1, { label: false });
  tile(ctx, 790, 540, 32, 6.4 * k + 0.1, { label: false });
  signpost(ctx, 290, 340, 'VALID', FOREST); signpost(ctx, 790, 340, 'SAME', CASTLE);
  text(ctx, 'honest', 290, 790, { size: 54, family: SERIF, weight: 800, color: FOREST, align: 'center' });
  text(ctx, 'shrinks', 290, 850, { size: 54, family: SERIF, weight: 700, color: INK2, align: 'center', style: 'italic' });
  text(ctx, 'same size', 790, 790, { size: 54, family: SERIF, weight: 800, color: CASTLE, align: 'center' });
  text(ctx, 'fake edge', 790, 850, { size: 54, family: SERIF, weight: 700, color: INK2, align: 'center', style: 'italic' });
  text(ctx, 'choose.', W / 2, 1010, { size: 100, family: SERIF, weight: 800, color: INK, align: 'center', style: 'italic', alpha: easeOut(clamp((l - 1.2) / 0.6)) });
}

const SCENES = { hook: sceneHook, valid: sceneValid, shrink: sceneShrink, vanish: sceneVanish, same: sceneSame, castle: sceneCastle, catch: sceneCatch, stride: sceneStride, lock: sceneLock };

function pageTurn(ctx, p) {
  if (p >= 1) return;
  const e = easeInOut(p);
  const x = lerp(W + 40, -60, e);
  ctx.save();
  // old page (back side) covering the right-hand side beyond x, drawn as a page being peeled leftwards
  const g = ctx.createLinearGradient(x - 90, 0, x + 30, 0);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.6, 'rgba(0,0,0,0.4)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(x - 90, 104, 120, 1080);
  ctx.beginPath(); ctx.rect(x, 104, W - x, 1080); ctx.clip();
  const fg = ctx.createLinearGradient(x, 0, x + 140, 0);
  fg.addColorStop(0, '#a88e5a'); fg.addColorStop(0.2, '#c9b078'); fg.addColorStop(1, PAGE);
  ctx.fillStyle = fg; ctx.fillRect(x, 104, W - x, 1080);
  ctx.restore();
}

export default defineVideo({
  id: 53,
  backdrop: false,
  draw(ctx, t, env) {
    night(ctx, t);
    const key = env.key;
    page(ctx, key);
    ctx.save();
    rr(ctx, 70, 130, W - 140, 1028, 8); ctx.clip();
    (SCENES[key] || sceneLock)(ctx, t, env);
    ctx.restore();
    if (env.beatIndex > 0) pageTurn(ctx, clamp(env.phase(key).local / 0.55));
    vignette(ctx, 0.6);
    grain(ctx, t, 0.04);
  },
});
