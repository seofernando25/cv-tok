// Q100 · "Enhance? No. Divide." — format: csi-enhance. Phosphor-green CRT at an operator desk.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, rr, text, label, glow, grain, vignette,
} from '../lib/kit.js';

const CX = W / 2;
const MONO = "'Courier New', Menlo, monospace";
const G = '#3DFF7A';
const G2 = '#1FAF52';
const GD = '#0A3A1A';
const AMB = '#FFC24A';
const SX = 90, SY = 170, SW = 900, SH = 960;

const typed = (s, k) => s.slice(0, Math.floor(s.length * clamp(k)));

function desk(ctx, t) {
  ctx.fillStyle = '#0B0D0C'; ctx.fillRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, 1100, 0, H); g.addColorStop(0, '#171A18'); g.addColorStop(1, '#050605');
  ctx.fillStyle = g; ctx.fillRect(0, 1100, W, H - 1100);
  // bezel
  ctx.save();
  ctx.shadowColor = 'rgba(61,255,122,0.18)'; ctx.shadowBlur = 90;
  rr(ctx, SX - 46, SY - 46, SW + 92, SH + 92, 56);
  const bg = ctx.createLinearGradient(0, SY, 0, SY + SH); bg.addColorStop(0, '#3A3E3B'); bg.addColorStop(1, '#1E211F');
  ctx.fillStyle = bg; ctx.fill();
  ctx.restore();
  rr(ctx, SX - 14, SY - 14, SW + 28, SH + 28, 40); ctx.fillStyle = '#000'; ctx.fill();
  // power LED
  ctx.fillStyle = G; glow(ctx, G, 14, () => { ctx.beginPath(); ctx.arc(SX + SW - 20, SY + SH + 28, 8, 0, 7); ctx.fill(); });
}

function crtOpen(ctx) { ctx.save(); rr(ctx, SX, SY, SW, SH, 34); ctx.clip(); ctx.fillStyle = '#031008'; ctx.fillRect(SX, SY, SW, SH); }
function crtClose(ctx, t) {
  // scanlines, glow, curvature vignette, flicker
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = SY; y < SY + SH; y += 5) ctx.fillRect(SX, y, SW, 2);
  const roll = ((t * 120) % (SH + 200)) - 100;
  const rg = ctx.createLinearGradient(0, SY + roll - 80, 0, SY + roll + 80); rg.addColorStop(0, 'rgba(61,255,122,0)'); rg.addColorStop(0.5, 'rgba(61,255,122,0.06)'); rg.addColorStop(1, 'rgba(61,255,122,0)');
  ctx.fillStyle = rg; ctx.fillRect(SX, SY + roll - 80, SW, 160);
  const cv = ctx.createRadialGradient(CX, SY + SH / 2, SW * 0.3, CX, SY + SH / 2, SW * 0.85);
  cv.addColorStop(0, 'rgba(0,0,0,0)'); cv.addColorStop(1, 'rgba(0,0,0,0.65)');
  ctx.fillStyle = cv; ctx.fillRect(SX, SY, SW, SH);
  ctx.fillStyle = `rgba(61,255,122,${0.02 + 0.015 * Math.sin(t * 40)})`; ctx.fillRect(SX, SY, SW, SH);
  // glare
  const gl = ctx.createLinearGradient(SX, SY, SX + SW * 0.6, SY + SH * 0.4); gl.addColorStop(0, 'rgba(255,255,255,0.07)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gl; ctx.beginPath(); ctx.moveTo(SX, SY); ctx.lineTo(SX + SW * 0.7, SY); ctx.lineTo(SX, SY + SH * 0.5); ctx.fill();
  ctx.restore();
}

const gtxt = (ctx, s, x, y, o = {}) => glow(ctx, o.color || G, 12, () => text(ctx, s, x, y, { family: MONO, weight: 700, color: G, ...o }));

/** the "grainy photo": a street scene with a car and plate, drawn at low resolution. */
function photo(ctx, x, y, w, h, block) {
  const off = Math.max(1, Math.floor(w / block));
  const N = off, M = Math.round((off * h) / w);
  const r = rng(12);
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / M;
    let g = 18 + (v > 0.55 ? 18 : 0) + r() * 16;
    if (v > 0.35 && v < 0.75 && u > 0.25 && u < 0.78) g += 70; // car body
    if (v > 0.52 && v < 0.62 && u > 0.4 && u < 0.62) g += 90; // plate
    if (v > 0.75 && v < 0.85 && ((u > 0.3 && u < 0.4) || (u > 0.64 && u < 0.74))) g = 8;
    ctx.fillStyle = `rgb(${Math.round(g * 0.25)},${Math.min(255, Math.round(g * 1.5))},${Math.round(g * 0.4)})`;
    ctx.fillRect(x + (i * w) / N, y + (j * h) / M, w / N + 1, h / M + 1);
  }
}

function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  crtOpen(ctx);
  gtxt(ctx, 'CAM-07  PARKING  03:14:07', SX + 30, SY + 60, { size: 38 });
  gtxt(ctx, '● REC', SX + SW - 30, SY + 60, { size: 38, align: 'right', alpha: 0.5 + 0.5 * Math.sin(t * 6) > 0.5 ? 1 : 0.3 });
  const z = easeInOut(clamp((ph.local - 0.5) / 1.1));
  ctx.save();
  ctx.translate(CX, SY + 470);
  ctx.scale(lerp(1, 2.6, z), lerp(1, 2.6, z));
  ctx.translate(-CX, -(SY + 470));
  photo(ctx, SX + 40, SY + 130, SW - 80, 680, 36);
  ctx.restore();
  // zoom box snapping to grid
  const b = easeOutBack(clamp((ph.local - 0.15) / 0.4));
  ctx.strokeStyle = AMB; ctx.lineWidth = 6; ctx.setLineDash([20, 10]); ctx.lineDashOffset = -t * 40;
  const bw = lerp(700, 300, b), bh = lerp(520, 190, b);
  ctx.strokeRect(CX - bw / 2 + 40, SY + 470 - bh / 2 + 60, bw, bh);
  ctx.setLineDash([]);
  gtxt(ctx, 'ENHANCE', CX, SY + SH - 70, { size: 92, align: 'center', color: AMB, alpha: clamp((ph.local - 0.3) / 0.2) });
  crtClose(ctx, t);
}

function shotNope(ctx, t, env) {
  const ph = env.phase('nope');
  crtOpen(ctx);
  // same blocky photo, zoomed; blocks get bigger, not sharper
  const k = easeOut(clamp(ph.local / 1.2));
  photo(ctx, SX + 40, SY + 90, SW - 80, 520, 14 + k * 0);
  ctx.strokeStyle = G2; ctx.lineWidth = 2;
  for (let i = 0; i <= 14; i++) { ctx.beginPath(); ctx.moveTo(SX + 40 + (i * (SW - 80)) / 14, SY + 90); ctx.lineTo(SX + 40 + (i * (SW - 80)) / 14, SY + 610); ctx.stroke(); }
  gtxt(ctx, '> add_pixels --new', SX + 40, SY + 700, { size: 42 });
  gtxt(ctx, typed('ERR: 0 new pixels', clamp(env.cue('nope', 'add') / 0.5)), SX + 40, SY + 760, { size: 42, color: '#FF6B5A' });
  const hid = clamp(env.cue('nope', 'hides') / 0.4);
  gtxt(ctx, 'pointmap: (X, Y, Z) per pixel', SX + 40, SY + 840, { size: 40, alpha: hid });
  gtxt(ctx, '→ camera hidden inside', SX + 40, SY + 900, { size: 40, alpha: hid, color: AMB });
  crtClose(ctx, t);
}

function shotFocal(ctx, t, env) {
  const ph = env.phase('focal');
  crtOpen(ctx);
  // pinhole geometry, to scale: f=500 units, offset 50, X/Z = 0.1
  const ox = SX + 120, oy = SY + 330;
  const sc = 0.82;
  const Zp = 640, Xp = 64;  // scene point
  const f = 250; const off = 25; // image plane at 250 with offset 25 (ratio 0.1)
  ctx.save();
  ctx.translate(ox, oy);
  // optical axis
  ctx.strokeStyle = G2; ctx.setLineDash([12, 10]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Zp + 60, 0); ctx.stroke(); ctx.setLineDash([]);
  // image plane
  ctx.strokeStyle = G; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(f, -120); ctx.lineTo(f, 120); ctx.stroke();
  // ray
  const rk = easeOut(clamp(ph.local / 1.0));
  ctx.strokeStyle = AMB; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Zp * rk, -Xp * rk); ctx.stroke();
  ctx.fillStyle = AMB; glow(ctx, AMB, 16, () => { ctx.beginPath(); ctx.arc(Zp * rk, -Xp * rk, 12, 0, 7); ctx.fill(); });
  // pixel mark on plane
  ctx.fillStyle = G; ctx.beginPath(); ctx.arc(f, -off, 9, 0, 7); ctx.fill();
  // measures
  const a = clamp(env.cue('focal', 'fifty') / 0.4);
  ctx.strokeStyle = G; ctx.lineWidth = 3; ctx.globalAlpha = a; ctx.beginPath(); ctx.moveTo(f + 24, 0); ctx.lineTo(f + 24, -off); ctx.stroke(); ctx.globalAlpha = 1;
  ctx.restore();
  gtxt(ctx, 'u − cx = 50 px', ox + f + 40, oy + 130, { size: 40, alpha: a });
  gtxt(ctx, 'f', ox + f / 2, oy + 52, { size: 50, color: AMB, alpha: clamp(env.cue('focal', 'division') / 0.4 + 0.2) });
  gtxt(ctx, 'Z', ox + Zp / 2 + 120, oy + 52, { size: 46, color: G2 });
  gtxt(ctx, 'X', ox + Zp + 30, oy - Xp / 2, { size: 46, color: G2, alpha: clamp(rk) });
  // terminal
  const ty = SY + 600;
  rr(ctx, SX + 30, ty, SW - 60, 330, 14); ctx.fillStyle = 'rgba(0,30,10,0.9)'; ctx.fill(); ctx.strokeStyle = G2; ctx.lineWidth = 3; ctx.stroke();
  const L = [
    ['$ u - cx = f * X / Z', 0],
    [`$ X/Z = 0.1`, clamp(env.cue('focal', 'point') / 0.5)],
    [`$ f = 50 / 0.1`, clamp(env.cue('focal', 'divided') / 0.5)],
  ];
  L.forEach(([s, k], i) => { if (k > 0 || i === 0) gtxt(ctx, i === 0 ? s : typed(s, k), SX + 56, ty + 70 + i * 64, { size: 42 }); });
  const out = clamp(env.cue('focal', 'Five') / 0.5);
  if (out > 0) { gtxt(ctx, 'f = 500 px', SX + 56, ty + 290, { size: 96, color: AMB, alpha: out }); }
  crtClose(ctx, t);
}

const CLOUD = (() => {
  const r = rng(21); const pts = [];
  for (let i = 0; i < 46; i++) { const a = r() * 6.28; const rad = 40 + r() * 90; pts.push([Math.cos(a) * rad * 1.3 * (r() > 0.5 ? 1 : 0.6), Math.sin(a) * rad * 0.8 * (i % 3 ? 1 : 0.5)]); }
  for (let i = 0; i < 14; i++) pts.push([-120 + i * 18, -40]);
  return pts.map(([x, y]) => [x * 1.6, y * 1.6]);
})();

function cloud(ctx, cx, cy, rot, scl, col, alpha = 1, size = 7) {
  const c = Math.cos(rot), s = Math.sin(rot);
  ctx.fillStyle = col; ctx.globalAlpha = alpha;
  CLOUD.forEach(([x, y]) => { ctx.beginPath(); ctx.arc(cx + (x * c - y * s) * scl, cy + (x * s + y * c) * scl, size, 0, 7); ctx.fill(); });
  ctx.globalAlpha = 1;
}

function shotPose(ctx, t, env) {
  const ph = env.phase('pose');
  crtOpen(ctx);
  const k = easeInOut(clamp(env.cue('pose', 'rigid') / 1.4 + 0.0));
  const kk = env.cue('pose', 'rigid') < 0 ? 0 : k;
  const cx = CX, cy = SY + 420;
  cloud(ctx, cx, cy, 0, 1.45, G, 1, 8);
  const rot = lerp(0.9, 0, kk), dx = lerp(240, 0, kk), dy = lerp(-170, 0, kk), sc = lerp(1.1, 1.45, kk);
  cloud(ctx, cx + dx, cy + dy, rot, sc * (1.45 / 1.45), AMB, 0.9, 6);
  // correspondence lines shrinking
  ctx.strokeStyle = 'rgba(255,194,74,0.35)'; ctx.lineWidth = 2; ctx.beginPath();
  for (let i = 0; i < CLOUD.length; i += 3) {
    const [x, y] = CLOUD[i]; const c = Math.cos(rot), s = Math.sin(rot);
    ctx.moveTo(cx + x * 1.45, cy + y * 1.45); ctx.lineTo(cx + dx + (x * c - y * s) * sc, cy + dy + (x * s + y * c) * sc);
  }
  ctx.stroke();
  gtxt(ctx, 'pointmap 1', SX + 40, SY + 70, { size: 40 });
  gtxt(ctx, 'pointmap 2', SX + SW - 40, SY + 70, { size: 40, align: 'right', color: AMB });
  const rm = Math.max(0, (1 - kk)) * 1.0;
  rr(ctx, SX + 30, SY + 700, SW - 60, 240, 14); ctx.fillStyle = 'rgba(0,30,10,0.9)'; ctx.fill(); ctx.strokeStyle = G2; ctx.lineWidth = 3; ctx.stroke();
  gtxt(ctx, '> procrustes | pnp+ransac', SX + 56, SY + 770, { size: 42, alpha: clamp(ph.local / 0.4) });
  gtxt(ctx, `residual = ${(rm * 3.2).toFixed(2)}`, SX + 56, SY + 840, { size: 42, color: kk > 0.98 ? G : AMB });
  gtxt(ctx, kk > 0.98 ? 'R, t  LOCKED' : 'fitting R, t …', SX + 56, SY + 910, { size: 42, color: kk > 0.98 ? G : '#7FB894' });
  crtClose(ctx, t);
}

function shotMany(ctx, t, env) {
  const ph = env.phase('many');
  crtOpen(ctx);
  const k = easeInOut(clamp(env.cue('many', 'global') / 1.8));
  const kk = env.cue('many', 'global') < 0 ? 0 : k;
  const N = 5;
  const cols = [G, AMB, '#6CF0FF', '#FF8AD0', '#B5FF6C'];
  const home = [[CX, SY + 330]];
  const centres = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * 6.28 - 1.2;
    const sx = CX + Math.cos(a) * 300, sy = SY + 400 + Math.sin(a) * 210;
    const hx = CX + (i - 2) * 22, hy = SY + 400 + (i % 2) * 8;
    centres.push([lerp(sx, hx, kk), lerp(sy, hy, kk)]);
    cloud(ctx, lerp(sx, hx, kk), lerp(sy, hy, kk), lerp((i - 2) * 0.7, 0, kk), lerp(0.55, 0.9, kk), cols[i], 0.85, 5);
  }
  // pair edges
  ctx.strokeStyle = `rgba(61,255,122,${0.5 * (1 - kk) + 0.1})`; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.beginPath();
  for (let i = 0; i < N; i++) { const a = centres[i], b = centres[(i + 1) % N]; ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
  ctx.stroke(); ctx.setLineDash([]);
  gtxt(ctx, 'P_e , σ_e  per pair', SX + 40, SY + 70, { size: 44 });
  gtxt(ctx, '× confidence', SX + 40, SY + 130, { size: 40, color: AMB, alpha: clamp(env.cue('many', 'confidence') / 0.4) });
  rr(ctx, SX + 30, SY + 660, SW - 60, 270, 14); ctx.fillStyle = 'rgba(0,30,10,0.9)'; ctx.fill(); ctx.strokeStyle = G2; ctx.lineWidth = 3; ctx.stroke();
  gtxt(ctx, 'minimise 3D disagreement', SX + 56, SY + 740, { size: 44 });
  gtxt(ctx, 'not reprojection error', SX + 56, SY + 810, { size: 44, color: AMB, alpha: clamp(env.cue('many', 'cousin') / 0.5 + 0.3) });
  gtxt(ctx, kk > 0.98 ? 'ONE WORLD FRAME' : 'aligning …', SX + 56, SY + 900, { size: 54, color: kk > 0.98 ? G : '#7FB894' });
  crtClose(ctx, t);
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  crtOpen(ctx);
  const k = clamp(ph.local / 0.6);
  gtxt(ctx, '> enhance', SX + 50, SY + 300, { size: 64, alpha: k });
  gtxt(ctx, 'ERROR: no such operation', SX + 50, SY + 390, { size: 48, color: '#FF6B5A', alpha: clamp((ph.local - 0.7) / 0.3) });
  gtxt(ctx, '> divide', SX + 50, SY + 560, { size: 64, alpha: clamp((env.cue('lock', 'Divide') + 0.1) / 0.3) });
  const o = clamp(env.cue('lock', 'Divide') / 0.4);
  gtxt(ctx, 'f = 500 px', SX + 50, SY + 690, { size: 110, color: AMB, alpha: o });
  gtxt(ctx, 'R , t   ✓', SX + 50, SY + 800, { size: 72, alpha: o });
  if (Math.floor(t * 2) % 2 === 0) { ctx.fillStyle = G; ctx.fillRect(SX + 50, SY + 860, 36, 60); }
  crtClose(ctx, t);
}

const SHOTS = { hook: shotHook, nope: shotNope, focal: shotFocal, pose: shotPose, many: shotMany, lock: shotLock };

export default defineVideo({
  id: 100,
  backdrop: false,
  draw(ctx, t, env) {
    desk(ctx, t);
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    vignette(ctx, 0.5);
    grain(ctx, t, 0.05);
  },
});
