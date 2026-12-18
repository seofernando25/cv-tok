// Q34 · interview — the Region Proposal Network sits for a talk-show interview.
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut, rng,
  label, glass, glow, rr, text, neonPath, bigType, lowerThird, particles, spotlight, transition, vignette, grain, withAlpha,
} from '../lib/kit.js';

const AC = NEON.blue;
const GOLD = NEON.amber;
const SX = 70, SY = 140, SW = 940, SH = 600;

const SCREEN = {
  hook: ['title', 'hook'], intro: ['rpn', 'intro'], greet: ['rpn', 'intro'],
  'q1-before': ['ss', 'q1-before'], 'a1-before': ['ss', 'q1-before'],
  'q2-what': ['anchors', 'q2-what'], 'a2-anchors': ['anchors', 'q2-what'], 'a2-two': ['anchors', 'q2-what'],
  'q3-guess': ['refine', 'q3-guess'], 'a3-honest': ['refine', 'q3-guess'],
  'q4-cost': ['pipe', 'q4-cost'], 'a4-cost': ['pipe', 'q4-cost'], signoff: ['final', 'signoff'],
};

// a toy street image: sky, road, a car block and a bus block, in screen-local coordinates
const OBJ = { car: [120, 330, 250, 130], bus: [520, 220, 320, 240] };
function photo(ctx, x, y, w, h, alpha = 1) {
  ctx.save(); ctx.globalAlpha *= alpha;
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#1c2748'); g.addColorStop(1, '#10131f');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#0a0c14'; ctx.fillRect(x, y + h * 0.72, w, h * 0.28);
  [[OBJ.car, '#d4506a'], [OBJ.bus, '#e0a838']].forEach(([[ox, oy, ow, oh], c]) => { ctx.fillStyle = c; rr(ctx, x + ox, y + oy, ow, oh, 18); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + ox + 18, y + oy + 14, ow - 36, oh * 0.28); [0.22, 0.78].forEach((q) => { ctx.fillStyle = '#05060a'; ctx.beginPath(); ctx.arc(x + ox + ow * q, y + oy + oh, 24, 0, 7); ctx.fill(); }); });
  ctx.restore();
}
const px = (ox) => SX + 0 + ox, py = (oy) => SY + 0 + oy;

function scrTitle(ctx, ph, t) {
  const k = easeOutBack(clamp(ph.local / 0.6));
  photo(ctx, SX, SY, SW, SH, 0.5);
  // selective-search blobs, struck out
  const R = rng(5);
  for (let i = 0; i < 26; i++) { const x = SX + 40 + R() * 780, y = SY + 60 + R() * 420, w = 70 + R() * 160, h = 50 + R() * 110; ctx.strokeStyle = withAlpha(NEON.rose, 0.5); ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h); }
  ctx.save(); ctx.translate(SX + SW / 2, SY + SH / 2); ctx.rotate(-0.12); ctx.scale(k, k);
  glow(ctx, NEON.rose, 30, () => { ctx.strokeStyle = NEON.rose; ctx.lineWidth = 10; rr(ctx, -330, -90, 660, 180, 24); ctx.stroke(); text(ctx, 'FIRED', 0, 52, { size: 150, weight: 800, family: 'display', color: NEON.rose, align: 'center' }); });
  ctx.restore();
  label(ctx, 'selective search', SX + SW / 2, SY + 80, { align: 'center', color: DARK.ink, size: 34, alpha: 0.9 });
}
function scrRpn(ctx, ph, t) {
  const k = easeOutBack(clamp(ph.local / 0.7));
  const bob = Math.sin(t * 2) * 8;
  glow(ctx, AC, 50, () => text(ctx, 'RPN', SX + SW / 2, SY + 330 + bob, { size: 330 * k, weight: 800, family: 'display', color: DARK.ink, align: 'center', letterSpacing: -8 }));
  label(ctx, 'region proposal network', SX + SW / 2, SY + 430, { align: 'center', color: AC, size: 34, alpha: clamp(ph.local - 0.5) });
  for (let i = 0; i < 3; i++) { const q = clamp((ph.local - 0.8 - i * 0.2) / 0.4); label(ctx, ['learned', 'shares features', 'anchors'][i], SX + 160 + i * 310, SY + 520, { align: 'center', size: 26, color: NEON.sky, alpha: q }); }
}
function scrSS(ctx, ph, t) {
  photo(ctx, SX, SY, SW, SH);
  const R = rng(9);
  const k = ph.local;
  for (let i = 0; i < 36; i++) {
    const x = SX + 30 + R() * 700, y = SY + 40 + R() * 420, w = 60 + R() * 220, h = 50 + R() * 150, d = R() * 3;
    const a = clamp((k - d * 0.5) / 0.3) * (0.3 + 0.5 * (0.5 + 0.5 * Math.sin(t * 5 + i)));
    ctx.strokeStyle = withAlpha(NEON.rose, a); ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h);
  }
  // CPU timer outside the model
  glass(ctx, SX + 20, SY + SH - 140, 380, 110, { r: 24, accent: 'rose', rim: 0.8 });
  label(ctx, 'outside the network · CPU', SX + 40, SY + SH - 100, { size: 22, color: NEON.rose, spacing: 2 });
  text(ctx, `${(clamp(k / 6) * 2.0).toFixed(1)} s`, SX + 40, SY + SH - 44, { size: 66, weight: 800, family: 'mono', color: DARK.ink });
}
function scrAnchors(ctx, ph, t) {
  photo(ctx, SX, SY, SW, SH, 0.7);
  // feature-map grid overlay
  const gs = 94;
  for (let i = 0; i <= 10; i++) { ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.moveTo(SX + i * gs, SY); ctx.lineTo(SX + i * gs, SY + SH); ctx.stroke(); }
  for (let j = 0; j <= 6; j++) { ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.moveTo(SX, SY + j * gs); ctx.lineTo(SX + SW, SY + j * gs); ctx.stroke(); }
  // sliding window
  const wp = (ph.local * 0.35) % 1;
  const col = Math.floor(wp * 10) , row = 2;
  const cx = SX + (col + 0.5) * gs, cy = SY + (row + 0.5) * gs;
  glow(ctx, GOLD, 20, () => { ctx.strokeStyle = GOLD; ctx.lineWidth = 5; rr(ctx, cx - gs / 2, cy - gs / 2, gs, gs, 10); ctx.stroke(); });
  // 9 anchors fan out
  const sizes = [90, 170, 280], ratios = [[1, 1], [1.4, 0.7], [0.7, 1.4]];
  const colors = [NEON.teal, NEON.violet, NEON.pink];
  const fan = easeOut(clamp((ph.local - 0.6) / 1.2));
  let n = 0;
  ratios.forEach(([rw, rh], ri) => sizes.forEach((s, si) => {
    const a = clamp(fan * 9 - n);
    n++;
    if (a <= 0) return;
    const w = s * rw * 0.9 * a, h = s * rh * 0.9 * a;
    ctx.strokeStyle = withAlpha(colors[ri], 0.9); ctx.lineWidth = 3.5;
    ctx.strokeRect(cx - w / 2, cy - h / 2, w, h);
  }));
  glass(ctx, SX + 20, SY + SH - 90, 540, 70, { r: 20 });
  label(ctx, '9 anchors = 3 sizes × 3 shapes', SX + 40, SY + SH - 46, { size: 26, color: DARK.ink, spacing: 2 });
  // two outputs
  const o = clamp((ph.local - 3.2) / 0.6);
  if (o > 0) {
    glass(ctx, SX + SW - 440, SY + 20, 420, 140, { r: 24, accent: 'blue', alpha: o });
    text(ctx, 'object?  yes / no', SX + SW - 420, SY + 78, { size: 30, weight: 700, family: 'mono', color: NEON.lime, alpha: o });
    text(ctx, 'shift: dx dy dw dh', SX + SW - 420, SY + 132, { size: 30, weight: 700, family: 'mono', color: NEON.sky, alpha: o });
  }
}
function scrRefine(ctx, ph, t) {
  photo(ctx, SX, SY, SW, SH, 0.75);
  const [bx, by, bw, bh] = OBJ.bus;
  const nudge = easeInOut(clamp((ph.local - 0.8) / 1.2));
  // anchor -> refined
  const a0 = [bx - 40, by - 50, bw + 30, bh + 70];
  const a1 = [bx - 4, by - 4, bw + 8, bh + 8];
  const cur = a0.map((v, i) => lerp(v, a1[i], nudge));
  ctx.setLineDash([14, 10]); ctx.strokeStyle = NEON.pink; ctx.lineWidth = 4; ctx.strokeRect(SX + a0[0], SY + a0[1], a0[2], a0[3]); ctx.setLineDash([]);
  glow(ctx, NEON.lime, 20, () => { ctx.strokeStyle = NEON.lime; ctx.lineWidth = 6; ctx.strokeRect(SX + cur[0], SY + cur[1], cur[2], cur[3]); });
  label(ctx, 'anchor → nudged', SX + 40, SY + 50, { size: 28, color: NEON.lime, alpha: nudge });
  // duplicates collapsing (NMS)
  const nms = easeInOut(clamp((ph.local - 3.2) / 1.2));
  const R = rng(14);
  for (let i = 0; i < 7; i++) {
    const dx = (R() - 0.5) * 70, dy = (R() - 0.5) * 60;
    const a = (1 - nms) * 0.9;
    if (a <= 0.01) continue;
    ctx.strokeStyle = withAlpha(NEON.amber, a); ctx.lineWidth = 3; ctx.strokeRect(SX + a1[0] + dx * (1 - nms) + 380 - 380, SY + a1[1] + dy, a1[2] + dx, a1[3] + dy);
  }
  const f = clamp((ph.local - 4.6) / 0.5);
  if (f > 0) { glass(ctx, SX + 20, SY + SH - 100, 420, 76, { r: 20, accent: 'amber', alpha: f }); label(ctx, 'NMS → best ~300 → RoI pooling', SX + 36, SY + SH - 54, { size: 24, color: GOLD, alpha: f, spacing: 1 }); }
}
function scrPipe(ctx, ph, t) {
  const bx = SX + 30;
  const boxes = [['IMAGE', 0, NEON.sky], ['BACKBONE', 1, AC], ['FEATURE MAP', 2, NEON.violet]];
  boxes.forEach(([n, i, c]) => { const a = easeOut(clamp((ph.local - i * 0.35) / 0.4)); const x = bx + i * 300; glass(ctx, x, SY + 220, 260, 120, { r: 22, accent: null, alpha: a }); label(ctx, n, x + 130, SY + 290, { align: 'center', color: c, alpha: a, size: 26 }); if (i < 2) neonPath(ctx, [[x + 262, SY + 280], [x + 298, SY + 280]], { colour: c, width: 5, p: a, blur: 8 }); });
  // two heads from the feature map
  const rp = easeOut(clamp((ph.local - 1.4) / 0.5));
  neonPath(ctx, [[bx + 700, SY + 340], [bx + 700, SY + 410], [bx + 300, SY + 410], [bx + 300, SY + 450]], { colour: NEON.lime, width: 5, p: rp, blur: 10 });
  glass(ctx, bx + 170, SY + 450, 260, 110, { r: 22, accent: 'emerald', alpha: rp, rim: 0.9 });
  label(ctx, 'RPN', bx + 300, SY + 515, { align: 'center', color: NEON.lime, alpha: rp, size: 32 });
  const r2 = easeOut(clamp((ph.local - 2.2) / 0.5));
  neonPath(ctx, [[bx + 430, SY + 505], [bx + 490, SY + 505]], { colour: NEON.lime, width: 5, p: r2, blur: 8 });
  glass(ctx, bx + 490, SY + 450, 390, 110, { r: 22, alpha: r2 });
  label(ctx, 'proposals → RoI pool', bx + 685, SY + 515, { align: 'center', color: DARK.ink, alpha: r2, size: 24, spacing: 1 });
  // selective search greyed + removed
  const gone = easeOut(clamp((ph.local - 3.0) / 0.6));
  glass(ctx, bx + 520, SY + 40, 330, 90, { r: 22, alpha: 0.5 });
  label(ctx, 'selective search', bx + 685, SY + 94, { align: 'center', color: DARK.dim, size: 26, alpha: 0.7 });
  ctx.strokeStyle = withAlpha(NEON.rose, gone); ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(bx + 520, SY + 130); ctx.lineTo(bx + 850, SY + 40); ctx.stroke();
}
function scrFinal(ctx, ph, t) {
  const l1 = clamp(ph.local / 0.6), l2 = clamp((ph.local - 1.9) / 0.6);
  bigType(ctx, 'A STEP', SX + SW / 2, SY + 230, { size: 120, p: l1, mode: 'rise', color: DARK.dim });
  bigType(ctx, 'BECAME', SX + SW / 2, SY + 360, { size: 100, p: l1, mode: 'rise', color: DARK.dim });
  bigType(ctx, 'A LAYER.', SX + SW / 2, SY + 520, { size: 150, p: l2, mode: 'scale', glowColor: AC, color: DARK.ink });
}
const SCREENS = { title: scrTitle, rpn: scrRpn, ss: scrSS, anchors: scrAnchors, refine: scrRefine, pipe: scrPipe, final: scrFinal };

function chairs(ctx, t, env) {
  const host = env.speaker === 'HOST';
  // floor
  const g = ctx.createLinearGradient(0, 800, 0, 1180); g.addColorStop(0, 'rgba(20,24,40,0)'); g.addColorStop(1, 'rgba(40,50,90,0.35)');
  ctx.fillStyle = g; ctx.fillRect(0, 780, W, 420);
  // host: silhouette with mic
  const hx = 250, hy = 925;
  ctx.save();
  ctx.globalAlpha = host ? 1 : 0.6;
  ctx.fillStyle = withAlpha(GOLD, 0.2); rr(ctx, hx - 130, hy + 20, 260, 130, 30); ctx.fill();
  ctx.fillStyle = '#2b2233'; ctx.beginPath(); ctx.arc(hx, hy - 50, 56, 0, 7); ctx.fill();
  ctx.fillStyle = '#2b2233'; rr(ctx, hx - 85, hy + 14, 170, 110, 44); ctx.fill();
  glow(ctx, GOLD, host ? 24 : 6, () => { ctx.strokeStyle = GOLD; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(hx, hy - 50, 56, 0, 7); ctx.stroke(); });
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(hx + 92, hy + 34, 15, 0, 7); ctx.fill(); ctx.fillRect(hx + 88, hy + 40, 8, 40);
  if (host) for (let i = 0; i < 3; i++) { ctx.strokeStyle = withAlpha(GOLD, 0.5 - i * 0.14 - 0.1 * Math.sin(t * 9 + i)); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(hx + 92, hy + 34, 30 + i * 18 + Math.sin(t * 9) * 4, -0.9, 0.5); ctx.stroke(); }
  ctx.restore();
  // guest: glowing orb with a grid skin + face
  const gx = 780, gy = 890, speak = env.speaker === 'RPN';
  const lvl = speak ? 0.5 + 0.5 * Math.sin(t * 13) : 0;
  ctx.save(); ctx.globalAlpha = speak ? 1 : 0.65;
  ctx.fillStyle = withAlpha(AC, 0.18); rr(ctx, gx - 150, gy + 80, 300, 120, 30); ctx.fill();
  glow(ctx, AC, speak ? 55 : 20, () => { ctx.beginPath(); ctx.arc(gx, gy, 118, 0, 7); const gg = ctx.createRadialGradient(gx - 30, gy - 40, 10, gx, gy, 120); gg.addColorStop(0, '#9fd3ff'); gg.addColorStop(1, '#2a66c9'); ctx.fillStyle = gg; ctx.fill(); });
  ctx.save(); ctx.beginPath(); ctx.arc(gx, gy, 118, 0, 7); ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2;
  for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(gx + i * 38, gy - 120); ctx.lineTo(gx + i * 38, gy + 120); ctx.moveTo(gx - 120, gy + i * 38); ctx.lineTo(gx + 120, gy + i * 38); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.strokeRect(gx - 54, gy - 62, 108, 78); // anchor box "hat"
  ctx.fillStyle = '#05060a'; ctx.beginPath(); ctx.arc(gx - 36, gy - 16, 11, 0, 7); ctx.arc(gx + 36, gy - 16, 11, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(gx, gy + 40, 28, 6 + lvl * 16, 0, 0, 7); ctx.fill();
  ctx.restore();
}

export default defineVideo({
  id: 34,
  accent: 'blue',
  backdrop: { style: 'void', glow: 0.8, glowAt: [W * 0.5, 500] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 26, colour: AC, alpha: 0.16, speed: 8, size: 2.5 });
    const [scr, from] = SCREEN[env.key];
    // screen
    glass(ctx, SX - 24, SY - 24, SW + 48, SH + 48, { r: 44, accent: 'blue', rim: 0.7 });
    ctx.save(); rr(ctx, SX, SY, SW, SH, 28); ctx.clip();
    ctx.fillStyle = 'rgba(8,10,18,0.9)'; ctx.fillRect(SX, SY, SW, SH);
    SCREENS[scr](ctx, { local: Math.max(0, env.phase(from).local), p: 0 }, t);
    ctx.restore();
    // on-air lamp
    glow(ctx, NEON.rose, 18, () => { ctx.beginPath(); ctx.arc(W - 100, 100, 11, 0, 7); ctx.fillStyle = NEON.rose; ctx.fill(); });
    label(ctx, 'LIVE', W - 130, 108, { align: 'right', size: 26, color: NEON.rose, spacing: 6 });
    label(ctx, 'THE LATE LAYER SHOW', 70, 108, { size: 26, color: DARK.dim, spacing: 6 });
    chairs(ctx, t, env);
    // lower third follows the speaker
    const who = env.speaker === 'HOST';
    const swap = clamp(env.phase(env.key).local / 0.4);
    lowerThird(ctx, who ? 'The Host' : 'Region Proposal Network', who ? 'LATE LAYER SHOW' : 'FASTER R-CNN · GUEST', { x: who ? 72 : 72, y: 1085, p: swap, accent: who ? 'amber' : 'blue' });
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(env.phase(env.key).local / 0.18) * 0.5, { kind: 'flash', colour: '#4DA8FF' });
    vignette(ctx, 0.6);
    grain(ctx, t, 0.05);
  },
});
