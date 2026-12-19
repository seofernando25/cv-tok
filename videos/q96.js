// Q96 · "Two photos, one room" — format: pop-up-book (papercraft diorama on a plum desk).
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, rr, text, label, bigType, grain, vignette, glow,
} from '../lib/kit.js';

const CX = W / 2;
const SERIF = "Georgia, 'Times New Roman', serif";
const INK = '#2E2236';
const PAPER = { peach: '#FFC9A8', mint: '#B8E6CF', sky: '#A9D4F5', lemon: '#FFE8A0', lilac: '#D4C1F0', rose: '#FFB3C7', cream: '#FFF4E0' };
const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.round(clamp(v * k, 0, 255));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};

/** Plum felt desk with paper fibres. */
function desk(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#3B2B4D');
  g.addColorStop(1, '#1D1428');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const r = rng(9);
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 260; i++) {
    const x = r() * W, y = r() * H, a = r() * 6.28, l = 10 + r() * 24;
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
  }
  ctx.stroke();
  const lg = ctx.createRadialGradient(W * 0.35, 260, 40, W * 0.35, 260, 1100);
  lg.addColorStop(0, 'rgba(255,214,170,0.20)');
  lg.addColorStop(1, 'rgba(255,214,170,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(0, 0, W, H);
}

/** A sheet of paper with a soft shadow and a glue-tab edge. */
function sheet(ctx, x, y, w, h, fill, { rot = 0, lift = 0, tab = false, r = 14 } = {}) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(rot);
  ctx.translate(-w / 2, -h / 2);
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 18 + lift * 26;
  ctx.shadowOffsetY = 8 + lift * 30;
  rr(ctx, 0, 0, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  if (tab) {
    ctx.fillStyle = shade(typeof fill === 'string' && fill[0] === '#' ? fill : '#ffffff', 0.86);
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let i = 0; i < 6; i++) ctx.lineTo((w * (i + 0.5)) / 6, h + 22), ctx.lineTo((w * (i + 1)) / 6, h);
    ctx.fill();
  }
  ctx.restore();
}

/** Layered cut-out "photo" that pops up: lift 0 flat -> 1 fully standing, layers separate in depth. */
function popPhoto(ctx, x, y, w, h, lift, { palette = 0, label: lab = '' } = {}) {
  const cols = palette === 0
    ? [PAPER.sky, PAPER.mint, PAPER.lemon, PAPER.peach, PAPER.rose]
    : [PAPER.lilac, PAPER.sky, PAPER.rose, PAPER.lemon, PAPER.mint];
  sheet(ctx, x, y, w, h, cols[0], { lift: lift * 0.3 });
  ctx.save();
  rr(ctx, x, y, w, h, 14);
  ctx.clip();
  const L = [
    { d: 0.2, f: () => { ctx.fillStyle = PAPER.cream; ctx.beginPath(); ctx.arc(x + w * 0.74, y + h * 0.26, w * 0.1, 0, 7); ctx.fill(); } },
    { d: 0.45, f: () => { ctx.fillStyle = cols[1]; ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + h * 0.55); ctx.quadraticCurveTo(x + w * 0.3, y + h * 0.28, x + w * 0.62, y + h * 0.6); ctx.lineTo(x + w, y + h); ctx.fill(); } },
    { d: 0.7, f: () => { ctx.fillStyle = cols[3]; ctx.fillRect(x + w * 0.2, y + h * 0.5, w * 0.34, h * 0.3); ctx.fillStyle = cols[4]; ctx.beginPath(); ctx.moveTo(x + w * 0.16, y + h * 0.5); ctx.lineTo(x + w * 0.37, y + h * 0.32); ctx.lineTo(x + w * 0.58, y + h * 0.5); ctx.fill(); } },
    { d: 1, f: () => { ctx.fillStyle = cols[2]; ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + h * 0.82); ctx.quadraticCurveTo(x + w * 0.5, y + h * 0.7, x + w, y + h * 0.84); ctx.lineTo(x + w, y + h); ctx.fill(); } },
  ];
  L.forEach((l) => {
    ctx.save();
    ctx.translate(0, -lift * l.d * 70);
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = 8 + lift * 12;
    ctx.shadowOffsetY = 4 + lift * 8;
    l.f();
    ctx.restore();
  });
  ctx.restore();
  if (lab) label(ctx, lab, x + 18, y - 16, { color: PAPER.cream, size: 30 });
}

/** Isometric projection around (ox, oy). */
const iso = (ox, oy, s) => (x, y, z) => [ox + (x - y) * 0.866 * s, oy + (x + y) * 0.5 * s - z * s];
function isoBox(ctx, P, x, y, z0, z1, fill) {
  const a = P(x, y, z1), b = P(x + 1, y, z1), c = P(x + 1, y + 1, z1), d = P(x, y + 1, z1);
  const b0 = P(x + 1, y, z0), c0 = P(x + 1, y + 1, z0), d0 = P(x, y + 1, z0);
  const poly = (pts, f) => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fillStyle = f; ctx.fill(); ctx.strokeStyle = 'rgba(46,34,54,0.35)'; ctx.lineWidth = 2; ctx.stroke(); };
  poly([d, c, c0, d0], shade(fill, 0.78));
  poly([b, c, c0, b0], shade(fill, 0.62));
  poly([a, b, c, d], fill);
}

const depthColour = (u, v) => {
  const cs = [PAPER.sky, PAPER.mint, PAPER.lemon, PAPER.peach, PAPER.rose, PAPER.lilac];
  return cs[(Math.floor(u * 1.7 + v * 1.3) + (u > 3 ? 1 : 0)) % cs.length];
};
const heightAt = (u, v) => 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(u * 0.9 + 0.6)) * (0.5 + 0.5 * Math.cos(v * 1.1)) + (u > 2 && u < 5 && v > 0 && v < 3 ? 0.7 : 0);

function pointGrid(ctx, ox, oy, s, lift, N = 6, M = 5, stamp = 1) {
  const P = iso(ox, oy, s);
  // card base
  ctx.save();
  const c = [P(-0.2, -0.2, 0), P(N + 0.2, -0.2, 0), P(N + 0.2, M + 0.2, 0), P(-0.2, M + 0.2, 0)];
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 14;
  ctx.beginPath(); c.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
  ctx.fillStyle = PAPER.cream; ctx.fill();
  ctx.restore();
  for (let v = 0; v < M; v++) for (let u = 0; u < N; u++) {
    const k = clamp(lift * 1.6 - (u + v) * 0.07);
    isoBox(ctx, P, u, v, 0, 0.03 + heightAt(u, v) * easeOut(k) * stamp, depthColour(u, v));
  }
  return P;
}

function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  const open = easeInOut(clamp((ph.local - 0.5) / 1.6));
  sheet(ctx, 90, 220, 900, 560, PAPER.rose, { rot: -0.02, lift: 0.1, tab: true });
  sheet(ctx, 90, 820, 900, 330, PAPER.lemon, { rot: 0.012, tab: true });
  popPhoto(ctx, 150, 280, 360, 300, open, { palette: 0, label: 'photo 1' });
  popPhoto(ctx, 570, 280, 360, 300, open, { palette: 1, label: 'photo 2' });
  text(ctx, 'no ruler', 190, 960, { size: 76, weight: 800, family: SERIF, color: INK, alpha: clamp((ph.local - 0.2) / 0.4), rotation: -0.03 });
  text(ctx, 'no calibration', 380, 1070, { size: 76, weight: 800, family: SERIF, color: INK, alpha: clamp((ph.local - 1.0) / 0.4), rotation: 0.02 });
  text(ctx, 'pop up!', 540, 700, { size: 96, weight: 800, family: SERIF, color: PAPER.cream, align: 'center', alpha: clamp((ph.local - 2.0) / 0.4), rotation: -0.04, stroke: INK, strokeWidth: 12 });
}

function shotPointmap(ctx, t, env) {
  const ph = env.phase('pointmap');
  const lift = easeOut(clamp((ph.local - 0.4) / 2.2));
  // flat image card on the left top fades into a column map
  pointGrid(ctx, CX, 440, 98, lift, 6, 5);
  const xyz = clamp(env.cue('pointmap', 'x') / 0.4);
  text(ctx, 'x , y , z', CX, 210, { size: 110, weight: 800, family: SERIF, color: PAPER.cream, align: 'center', alpha: xyz, stroke: INK, strokeWidth: 14 });
  const tag = clamp(env.cue('pointmap', 'image-shaped') / 0.5);
  sheet(ctx, 150, 1000, 780, 130, PAPER.lemon, { rot: -0.015, lift: 0.1 });
  text(ctx, 'H × W × 3', CX, 1085, { size: 72, weight: 800, family: SERIF, color: INK, align: 'center', alpha: Math.max(0.0, tag) , rotation: -0.015 });
}

function shotFold(ctx, t, env) {
  const ph = env.phase('fold');
  // a flat photo folds up into the column map, then a predicting arrow
  const k = easeInOut(clamp(ph.local / 3));
  popPhoto(ctx, 120, 220, 420, 340, 1 - k * 0.0, { palette: 0, label: 'image' });
  const arrow = clamp((ph.local - 0.5) / 0.6);
  ctx.save();
  ctx.globalAlpha = arrow;
  ctx.strokeStyle = PAPER.lemon; ctx.lineWidth = 12; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(300, 620); ctx.quadraticCurveTo(360, 720, 480, 700); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(460, 668); ctx.lineTo(500, 702); ctx.lineTo(452, 728); ctx.stroke();
  ctx.restore();
  text(ctx, 'network', 300, 640, { size: 56, weight: 800, family: SERIF, color: PAPER.cream, align: 'right', alpha: arrow, rotation: -0.1 });
  pointGrid(ctx, 700, 640, 82, easeOut(clamp((ph.local - 0.9) / 2.2)), 6, 5);
  const c = clamp(env.cue('fold', 'predict') / 0.4);
  text(ctx, 'just predict it', CX, 1140, { size: 78, weight: 800, family: SERIF, color: PAPER.cream, align: 'center', alpha: c, stroke: INK, strokeWidth: 12 });
}

function shotFrame(ctx, t, env) {
  const ph = env.phase('frame');
  const P = iso(CX, 560, 52);
  // floor tile
  ctx.save();
  const c = [P(-4, -4, 0), P(6, -4, 0), P(6, 6, 0), P(-4, 6, 0)];
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 12;
  ctx.beginPath(); c.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
  ctx.fillStyle = '#5B466E'; ctx.fill();
  ctx.restore();
  const arr = (a, b, col, wd = 8) => { ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); };
  const ax = clamp(ph.local / 0.6);
  arr(P(0, 0, 0), P(3.2 * ax, 0, 0), PAPER.rose);
  arr(P(0, 0, 0), P(0, 3.2 * ax, 0), PAPER.mint);
  arr(P(0, 0, 0), P(0, 0, 3.2 * ax), PAPER.sky);
  // camera 1 (cube) and camera 2
  const cam = (x, y, col, name, k) => {
    const k2 = easeOutBack(clamp(k));
    isoBox(ctx, P, x - 0.4, y - 0.4, 0, 0.8 * k2, col);
    const p = P(x, y, 1.1);
    text(ctx, name, p[0], p[1] - 24, { size: 44, weight: 800, family: SERIF, color: PAPER.cream, align: 'center', alpha: clamp(k * 2), stroke: INK, strokeWidth: 10 });
  };
  cam(0, 0, PAPER.lemon, 'camera 1', (ph.local - 0.6) / 0.5);
  // photo pop-ups standing in the room
  const lift = easeOut(clamp((ph.local - 1.2) / 1.4));
  const p1 = P(0.5, 1.9, 0.0);
  popPhoto(ctx, p1[0] - 330, p1[1] + 10, 260, 210, lift, { palette: 0 });
  const k2 = clamp(env.cue('frame', 'camera') / 0.5);
  const camTwo = clamp((ph.local - 3.6) / 0.6);
  if (camTwo > 0) cam(3.2, 2.4, PAPER.lilac, 'camera 2', camTwo);
  const p2 = P(3.6, 3.2, 0);
  popPhoto(ctx, p2[0] - 20, p2[1] - 20, 260, 210, easeOut(clamp((ph.local - 3.0) / 1.2)), { palette: 1 });
  void k2;
  text(ctx, 'one shared room', CX, 1130, { size: 76, weight: 800, family: SERIF, color: PAPER.cream, align: 'center', alpha: clamp((ph.local - 2.2) / 0.5), stroke: INK, strokeWidth: 12 });
}

function tower(ctx, x, y, w, layers, col, k, t, name) {
  for (let i = 0; i < layers; i++) {
    const kk = easeOutBack(clamp(k * (layers + 1) - i));
    const yy = y - i * 78 - (1 - kk) * 120;
    ctx.save();
    ctx.globalAlpha = clamp(kk);
    sheet(ctx, x - w / 2 + Math.sin(t * 1.5 + i) * 3, yy, w, 62, col, { lift: 0.1, r: 20, tab: false });
    ctx.restore();
  }
  if (name) text(ctx, name, x, y + 120, { size: 44, weight: 800, family: SERIF, color: PAPER.cream, align: 'center', alpha: clamp(k * 2) });
}

function shotTwins(ctx, t, env) {
  const ph = env.phase('twins');
  const k = clamp(ph.local / 1.6);
  popPhoto(ctx, 120, 220, 300, 230, 0.4, { palette: 0 });
  popPhoto(ctx, 660, 220, 300, 230, 0.4, { palette: 1 });
  // arrows down
  [270, 810].forEach((x) => { ctx.strokeStyle = PAPER.cream; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, 520); ctx.lineTo(x, 600); ctx.moveTo(x - 20, 575); ctx.lineTo(x, 600); ctx.lineTo(x + 20, 575); ctx.stroke(); });
  tower(ctx, 270, 950, 300, 4, PAPER.mint, k, t, 'ViT encoder');
  tower(ctx, 810, 950, 300, 4, PAPER.mint, k, t, 'ViT encoder');
  // shared weights ribbon
  const sw = clamp(env.cue('twins', 'sharing') / 0.5);
  if (sw > 0) {
    ctx.save();
    ctx.globalAlpha = sw;
    ctx.strokeStyle = PAPER.lemon; ctx.lineWidth = 14; ctx.setLineDash([26, 14]); ctx.lineDashOffset = -t * 40;
    ctx.beginPath(); ctx.moveTo(430, 800); ctx.lineTo(650, 800); ctx.stroke();
    ctx.restore();
    sheet(ctx, CX - 130, 735, 260, 120, PAPER.lemon, { rot: -0.03, lift: 0.2 });
    text(ctx, 'same weights', CX, 810, { size: 38, weight: 800, family: SERIF, color: INK, align: 'center', rotation: -0.03 });
  }
  // tokens
  const tk = clamp(env.cue('twins', 'tokens') / 0.5);
  [270, 810].forEach((x) => { for (let i = 0; i < 6; i++) { sheet(ctx, x - 135 + i * 46, 560 + (1 - easeOut(tk)) * 30, 38, 38, [PAPER.peach, PAPER.rose, PAPER.lemon][i % 3], { r: 8 }); } });
  void tk;
}

function shotAsk(ctx, t, env) {
  const ph = env.phase('ask');
  popPhoto(ctx, 120, 420, 340, 260, 0.6, { palette: 0, label: 'photo 1' });
  popPhoto(ctx, 620, 740, 340, 260, 0.6, { palette: 1, label: 'photo 2' });
  ctx.save();
  ctx.setLineDash([22, 16]); ctx.lineDashOffset = -t * 30; ctx.strokeStyle = PAPER.lemon; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(300, 700); ctx.bezierCurveTo(300, 900, 420, 900, 620, 880); ctx.stroke();
  ctx.restore();
  const b = easeOutBack(clamp(ph.local / 0.5));
  ctx.save();
  ctx.translate(CX, 250); ctx.scale(b, b);
  sheet(ctx, -400, -90, 800, 190, PAPER.cream, { rot: 0.01, lift: 0.2, r: 50 });
  text(ctx, 'where is photo one?', 0, 28, { size: 70, weight: 800, family: SERIF, color: INK, align: 'center' });
  ctx.restore();
  text(ctx, '?', 540, 1000, { size: 220, weight: 800, family: SERIF, color: PAPER.rose, align: 'center', alpha: 0.9 + 0.1 * Math.sin(t * 6) });
}

function shotCross(ctx, t, env) {
  const ph = env.phase('cross');
  const k = clamp(ph.local / 1.2);
  tower(ctx, 270, 640, 300, 3, PAPER.sky, k, t, '');
  tower(ctx, 810, 640, 300, 3, PAPER.lilac, k, t, '');
  text(ctx, 'decoder 1', 270, 740, { size: 40, weight: 800, family: SERIF, color: PAPER.cream, align: 'center' });
  text(ctx, 'decoder 2', 810, 740, { size: 40, weight: 800, family: SERIF, color: PAPER.cream, align: 'center' });
  // self-attention loops, then cross arrows
  const selfA = clamp(env.cue('cross', 'self') / 0.5);
  [270, 810].forEach((x) => {
    ctx.save(); ctx.globalAlpha = selfA; ctx.strokeStyle = PAPER.mint; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x + (x < 500 ? -170 : 170), 520, 46, 0, 5.4); ctx.stroke(); ctx.restore();
  });
  text(ctx, 'self', 100, 420, { size: 40, weight: 800, family: SERIF, color: PAPER.mint, alpha: selfA });
  const cr = clamp(env.cue('cross', 'cross') / 0.6);
  ctx.save(); ctx.globalAlpha = cr; ctx.strokeStyle = PAPER.lemon; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.setLineDash([24, 12]); ctx.lineDashOffset = -t * 50;
  ctx.beginPath(); ctx.moveTo(430, 500); ctx.lineTo(650, 540); ctx.moveTo(650, 440); ctx.lineTo(430, 480); ctx.stroke(); ctx.restore();
  text(ctx, 'cross', CX, 390, { size: 48, weight: 800, family: SERIF, color: PAPER.lemon, align: 'center', alpha: cr });
  // outputs
  const out = easeOut(clamp(env.cue('cross', 'pointmap') / 0.8));
  if (out > 0) {
    [270, 810].forEach((x, i) => {
      const y = 840 + (1 - out) * 60;
      ctx.save(); ctx.globalAlpha = out;
      sheet(ctx, x - 220, y, 200, 180, PAPER.mint, { r: 16, lift: 0.1 });
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { ctx.fillStyle = depthColour(a * 2, b * 2 + i); ctx.fillRect(x - 210 + a * 60, y + 10 + b * 56, 56, 52); }
      sheet(ctx, x + 20, y, 200, 180, '#8E8AA0', { r: 16, lift: 0.1 });
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const g = 120 + ((a * 3 + b + i) % 5) * 28; ctx.fillStyle = `rgb(${g},${g},${g})`; ctx.fillRect(x + 30 + a * 60, y + 10 + b * 56, 56, 52); }
      ctx.restore();
    });
    text(ctx, 'pointmap', 270 - 120, 1080, { size: 40, weight: 800, family: SERIF, color: PAPER.cream, align: 'center', alpha: out });
    text(ctx, 'confidence', 270 + 120, 1080, { size: 40, weight: 800, family: SERIF, color: PAPER.cream, align: 'center', alpha: out });
  }
}

function shotChain(ctx, t, env) {
  const ph = env.phase('chain');
  const names = ['features', 'matching', 'pose', 'triangulate'];
  const snap = clamp(env.cue('chain', 'snaps') / 0.5);
  names.forEach((n, i) => {
    const k = easeOutBack(clamp((ph.local - i * 0.35) / 0.4));
    const broken = i >= 2 ? snap : 0;
    const y = 280 + i * 190 + broken * (i - 2) * 70;
    const x = CX + broken * (i === 2 ? -120 : 140);
    ctx.save();
    ctx.globalAlpha = clamp(k) * (1 - broken * 0.25);
    sheet(ctx, x - 330, y, 660, 140, [PAPER.sky, PAPER.mint, PAPER.peach, PAPER.rose][i], { rot: broken * (i === 2 ? -0.35 : 0.3), lift: 0.15 + broken, r: 70 });
    text(ctx, n, x, y + 92, { size: 62, weight: 800, family: SERIF, color: INK, align: 'center', rotation: broken * (i === 2 ? -0.35 : 0.3) });
    ctx.restore();
    if (i < 3 && broken < 0.2) { ctx.fillStyle = PAPER.lemon; ctx.fillRect(CX - 8, y + 140, 16, 50); }
  });
  if (snap > 0) text(ctx, 'SNAP', CX, 640, { size: 150, weight: 800, family: SERIF, color: PAPER.rose, align: 'center', stroke: INK, strokeWidth: 16, alpha: snap, rotation: -0.06 });
}

function shotClose(ctx, t, env) {
  const ph = env.phase('close');
  popPhoto(ctx, 90, 260, 300, 240, 0.5, { palette: 0 });
  popPhoto(ctx, 90, 560, 300, 240, 0.5, { palette: 1 });
  const k = easeOut(clamp(ph.local / 1.2));
  ctx.save(); ctx.strokeStyle = PAPER.lemon; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.globalAlpha = k;
  ctx.beginPath(); ctx.moveTo(420, 520); ctx.lineTo(420 + 120 * k, 520); ctx.moveTo(530, 490); ctx.lineTo(560, 520); ctx.lineTo(530, 550); ctx.stroke(); ctx.restore();
  pointGrid(ctx, 770, 360, 60, easeOut(clamp((ph.local - 0.8) / 1.6)), 6, 5);
  const tags = [['intrinsics', 'cue-intrinsics', PAPER.sky], ['pose', 'pose', PAPER.mint], ['depth', 'depth', PAPER.peach]];
  tags.forEach(([n, , col], i) => {
    const kk = easeOutBack(clamp(env.cue('close', ['intrinsics', 'pose', 'depth'][i]) / 0.5));
    if (kk <= 0) return;
    ctx.save(); ctx.translate(CX, 930 + i * 0); ctx.restore();
    ctx.save(); ctx.translate(180 + i * 300, 960); ctx.scale(kk, kk);
    sheet(ctx, -140, -60, 280, 120, col, { rot: (i - 1) * 0.05, lift: 0.2, r: 22 });
    text(ctx, n, 0, 18, { size: 50, weight: 800, family: SERIF, color: INK, align: 'center' });
    ctx.restore();
  });
  const ns = clamp(env.cue('close', 'unlike') / 0.5);
  text(ctx, 'not stereo: no rectified pair', 90, 880, { size: 44, weight: 800, family: SERIF, color: PAPER.cream, alpha: ns });
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  const open = easeOut(clamp(ph.local / 1.2));
  popPhoto(ctx, 130, 800, 360, 290, open, { palette: 0 });
  popPhoto(ctx, 590, 800, 360, 290, open, { palette: 1 });
  const lines = [['TWO PHOTOS IN.', PAPER.cream], ['ONE SHARED', PAPER.lemon], ['ROOM OUT.', PAPER.mint]];
  lines.forEach(([s, c], i) => bigType(ctx, s, CX, 300 + i * 150, { size: 92, p: clamp(ph.local / 1.0 - i * 0.25 + 0.2), mode: 'rise', family: SERIF, color: c, letterSpacing: -2 }));
}

const SHOTS = { hook: shotHook, pointmap: shotPointmap, fold: shotFold, frame: shotFrame, twins: shotTwins, ask: shotAsk, cross: shotCross, chain: shotChain, close: shotClose, lock: shotLock };

export default defineVideo({
  id: 96,
  backdrop: false,
  draw(ctx, t, env) {
    desk(ctx, t);
    ctx.save();
    ctx.translate(0, Math.sin(t * 0.6) * 6);
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    ctx.restore();
    vignette(ctx, 0.5);
    grain(ctx, t, 0.04);
  },
});
