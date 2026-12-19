// Q99 · "The 3D Tech Tree" — format: tech-tree. Dark brushed metal, amber hologram, RTS HUD.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, rr, text, label, glow, grain, vignette,
} from '../lib/kit.js';

const CX = W / 2;
const HUD = "'Arial Narrow', 'Helvetica Neue', Impact, 'Arial Black', sans-serif";
const AMBER = '#FFB21E';
const HOLO = '#5CE8D6';
const RED = '#FF6B5A';
const GREEN = '#8DFF7A';
const STEEL = '#1A1F28';

const NODES = [
  { key: 'stereo', name: 'STEREO', sub: 'calibrated pair', x: 60, y: 190, col: '#9CB3D6',
    pros: ['depth from a rectified pair'], cons: ['needs calibration', 'needs rectified pairs'] },
  { key: 'colmap', name: 'COLMAP', sub: 'SIFT · RANSAC · BA', x: 540, y: 330, col: AMBER,
    pros: ['metrically precise', 'makes ground truth'], cons: ['slow', 'needs good overlap'] },
  { key: 'dust3r', name: 'DUSt3R', sub: 'pairwise pointmaps', x: 60, y: 470, col: HOLO,
    pros: ['no calibration needed', 'frame of image one'], cons: ['>2 images: global alignment'] },
  { key: 'vggt', name: 'VGGT', sub: 'many views · 1 pass', x: 540, y: 610, col: '#B98CFF',
    pros: ['one forward pass', 'no global alignment'], cons: ['global attention memory'] },
];
const NW = 470, NH = 130;

function backdrop(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#222833'); g.addColorStop(1, '#0B0E13');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // brushed-metal streaks
  const r = rng(4);
  ctx.strokeStyle = 'rgba(255,255,255,0.03)'; ctx.lineWidth = 2;
  ctx.beginPath(); for (let i = 0; i < 160; i++) { const y = r() * H, x = r() * W; ctx.moveTo(x, y); ctx.lineTo(x + 200 + r() * 400, y); } ctx.stroke();
  // hex lattice
  ctx.strokeStyle = 'rgba(255,178,30,0.07)'; ctx.lineWidth = 2;
  const s = 54; ctx.beginPath();
  for (let row = 0; row < 26; row++) for (let col = 0; col < 14; col++) {
    const cx = col * s * 1.732 + (row % 2) * s * 0.866, cy = row * s * 1.5;
    for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; const px = cx + Math.cos(a) * s * 0.95, py = cy + Math.sin(a) * s * 0.95; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.closePath();
  }
  ctx.stroke();
  // holo scan line
  const sy = (t * 160) % 1500;
  const sg = ctx.createLinearGradient(0, sy - 120, 0, sy);
  sg.addColorStop(0, 'rgba(92,232,214,0)'); sg.addColorStop(1, 'rgba(92,232,214,0.07)');
  ctx.fillStyle = sg; ctx.fillRect(0, sy - 120, W, 120);
}

/** state: 0 locked, 0..1 researching (value = progress), 'done' */
function nodeCard(ctx, n, state, focus, t) {
  const done = state === 'done';
  const prog = done ? 1 : typeof state === 'number' ? state : 0;
  const locked = !done && prog === 0;
  ctx.save();
  ctx.translate(n.x, n.y);
  ctx.shadowColor = focus ? n.col : 'rgba(0,0,0,0.6)'; ctx.shadowBlur = focus ? 36 : 14; ctx.shadowOffsetY = focus ? 0 : 8;
  rr(ctx, 0, 0, NW, NH, 14);
  const g = ctx.createLinearGradient(0, 0, 0, NH); g.addColorStop(0, locked ? '#232932' : '#2B323E'); g.addColorStop(1, locked ? '#14181F' : '#171C24');
  ctx.fillStyle = g; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = focus ? 6 : 3; ctx.strokeStyle = locked ? '#4A5260' : n.col; ctx.stroke();
  // corner brackets
  ctx.strokeStyle = locked ? '#4A5260' : n.col; ctx.lineWidth = 6;
  [[0, 0, 1, 1], [NW, 0, -1, 1], [0, NH, 1, -1], [NW, NH, -1, -1]].forEach(([x, y, dx, dy]) => { ctx.beginPath(); ctx.moveTo(x + dx * 28, y); ctx.lineTo(x, y); ctx.lineTo(x, y + dy * 28); ctx.stroke(); });
  // icon
  ctx.fillStyle = locked ? '#3A424F' : n.col;
  ctx.beginPath(); ctx.moveTo(26, 90); ctx.lineTo(56, 36); ctx.lineTo(86, 90); ctx.closePath(); ctx.fill();
  text(ctx, n.name, 110, 62, { size: 44, weight: 800, family: HUD, color: locked ? '#6C7686' : '#FFF4DC', letterSpacing: 1 });
  text(ctx, n.sub, 110, 100, { size: 32, weight: 700, family: HUD, color: locked ? '#566070' : n.col });
  // progress
  rr(ctx, 24, NH - 18, NW - 48, 8, 4); ctx.fillStyle = '#0B0E13'; ctx.fill();
  if (prog > 0) { rr(ctx, 24, NH - 18, Math.max(10, (NW - 48) * prog), 8, 4); ctx.fillStyle = done ? GREEN : n.col; ctx.fill(); }
  if (locked) {
    ctx.fillStyle = '#6C7686'; rr(ctx, NW - 70, 30, 36, 30, 6); ctx.fill(); ctx.strokeStyle = '#6C7686'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(NW - 52, 30, 12, Math.PI, 0); ctx.stroke();
  } else if (done) {
    ctx.strokeStyle = GREEN; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(NW - 74, 46); ctx.lineTo(NW - 56, 64); ctx.lineTo(NW - 28, 28); ctx.stroke();
  } else {
    text(ctx, `${Math.round(prog * 100)}%`, NW - 24, 62, { size: 40, weight: 800, family: HUD, color: n.col, align: 'right' });
  }
  ctx.restore();
}

function link(ctx, a, b, k, t, col) {
  const x0 = a.x + NW / 2, y0 = a.y + NH, x1 = b.x + NW / 2, y1 = b.y;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(120,130,150,0.45)'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.bezierCurveTo(x0, y0 + 60, x1, y1 - 60, x1, y1); ctx.stroke();
  if (k > 0) {
    ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 8; ctx.setLineDash([26, 14]); ctx.lineDashOffset = -t * 70;
    ctx.shadowColor = col; ctx.shadowBlur = 22;
    ctx.globalAlpha = clamp(k);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.bezierCurveTo(x0, y0 + 60, x1, y1 - 60, x1, y1); ctx.stroke(); ctx.restore();
  }
  ctx.restore();
}

function topbar(ctx, label1, t) {
  rr(ctx, 60, 130, 900, 34, 8); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
  text(ctx, label1, 76, 156, { size: 30, weight: 800, family: HUD, color: AMBER, letterSpacing: 4 });
}

function tooltip(ctx, n, k, y = 790, h = 360, t = 0) {
  if (!n || k <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp(k * 1.5);
  ctx.translate(0, (1 - easeOut(clamp(k))) * 40);
  rr(ctx, 60, y, 960, h, 18); ctx.fillStyle = 'rgba(10,13,18,0.94)'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = n.col; ctx.stroke();
  text(ctx, n.name === 'STEREO' ? 'CALIBRATED STEREO' : n.name, 90, y + 66, { size: 54, weight: 800, family: HUD, color: n.col, letterSpacing: 2 });
  text(ctx, 'UNLOCKS', 740, y + 62, { size: 32, weight: 800, family: HUD, color: '#7A8496', align: 'right' });
  let yy = y + 130;
  n.pros.forEach((s, i) => { const a = clamp((k * 4 - i) / 1); text(ctx, `+  ${s}`, 90, yy, { size: 42, weight: 700, family: HUD, color: GREEN, alpha: a }); yy += 62; });
  n.cons.forEach((s, i) => { const a = clamp((k * 4 - 1 - i) / 1); text(ctx, `−  ${s}`, 90, yy, { size: 42, weight: 700, family: HUD, color: RED, alpha: a }); yy += 62; });
  // minimap
  const mx = 790, my = y + 120;
  rr(ctx, mx, my, 200, 200, 10); ctx.fillStyle = '#05070A'; ctx.fill(); ctx.strokeStyle = '#3A424F'; ctx.lineWidth = 3; ctx.stroke();
  NODES.forEach((m, i) => { const px = mx + 40 + (i % 2) * 110, py = my + 30 + i * 46; ctx.fillStyle = m === n ? m.col : '#3A424F'; ctx.beginPath(); ctx.arc(px, py, m === n ? 13 : 8, 0, 7); ctx.fill(); if (i) { ctx.strokeStyle = '#3A424F'; ctx.lineWidth = 3; ctx.beginPath(); const q = NODES[i - 1]; ctx.moveTo(mx + 40 + ((i - 1) % 2) * 110, my + 30 + (i - 1) * 46); ctx.lineTo(px, py); ctx.stroke(); } });
  ctx.restore();
}

function stateFor(env, i) {
  const keys = ['stereo', 'colmap', 'dust3r', 'vggt'];
  const cur = keys.indexOf(env.key);
  if (env.key === 'done') return 'done';
  if (env.key === 'hook') return 0;
  if (i < cur) return 'done';
  if (i === cur) return clamp(env.phase(env.key).local / (env.phase(env.key).dur * 0.8));
  return 0;
}

function scene(ctx, t, env) {
  const keys = ['stereo', 'colmap', 'dust3r', 'vggt'];
  const cur = keys.indexOf(env.key);
  const ph = env.phase(env.key);
  const hookIn = env.key === 'hook' ? easeOut(clamp(ph.local / 1.0)) : 1;
  ctx.save();
  ctx.globalAlpha = hookIn;
  NODES.forEach((n, i) => { if (i) link(ctx, NODES[i - 1], n, stateFor(env, i) !== 0 ? 1 : 0, t, n.col); });
  NODES.forEach((n, i) => {
    const sh = env.key === 'hook' ? clamp((ph.local - i * 0.55) / 0.5) : 1;
    ctx.save(); ctx.globalAlpha *= sh; ctx.translate(0, (1 - sh) * 30); nodeCard(ctx, n, stateFor(env, i), i === cur, t); ctx.restore();
  });
  ctx.restore();
  if (cur >= 0) tooltip(ctx, NODES[cur], clamp(ph.local / 1.6), 790, 360, t);
  topbar(ctx, env.key === 'done' ? 'RESEARCH COMPLETE' : env.key === 'hook' ? 'TECH TREE · 3D RECONSTRUCTION' : `RESEARCHING · TIER ${cur + 1} / 4`, t);
}

function shotHook(ctx, t, env) {
  scene(ctx, t, env);
  const ph = env.phase('hook');
  const k = clamp((ph.local - 0.6) / 0.6);
  const tag = clamp(env.cue('hook', 'catch') / 0.4);
  rr(ctx, 60, 790, 960, 260, 18); ctx.fillStyle = 'rgba(10,13,18,0.94)'; ctx.fill(); ctx.strokeStyle = AMBER; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, 'EVERY TECH HAS A CATCH', CX, 920, { size: 62, weight: 900, family: HUD, color: AMBER, align: 'center', alpha: Math.max(k * 0.5, tag), letterSpacing: 2 });
  text(ctx, '+ unlocks   − costs', CX, 1000, { size: 46, weight: 700, family: HUD, color: '#C9D2E3', align: 'center', alpha: tag });
}

function shotDone(ctx, t, env) {
  scene(ctx, t, env);
  const ph = env.phase('done');
  const k = easeOutBack(clamp(ph.local / 0.6));
  ctx.save(); ctx.translate(CX, 930); ctx.scale(k, k);
  rr(ctx, -470, -130, 940, 300, 18); ctx.fillStyle = 'rgba(10,13,18,0.95)'; ctx.fill(); ctx.strokeStyle = GREEN; ctx.lineWidth = 5; ctx.stroke();
  glow(ctx, GREEN, 24, () => text(ctx, 'RESEARCH COMPLETE', 0, -40, { size: 62, weight: 900, family: HUD, color: GREEN, align: 'center', letterSpacing: 3 }));
  const a = clamp(env.cue('done', 'COLMAP') / 0.5), b = clamp(env.cue('done', 'forward') / 0.5);
  text(ctx, 'search + optimisation', 0, 36, { size: 46, weight: 700, family: HUD, color: AMBER, align: 'center', alpha: a });
  text(ctx, '→ one forward pass', 0, 104, { size: 54, weight: 900, family: HUD, color: '#B98CFF', align: 'center', alpha: b });
  ctx.restore();
}

export default defineVideo({
  id: 99,
  backdrop: false,
  draw(ctx, t, env) {
    backdrop(ctx, t);
    if (env.key === 'hook') shotHook(ctx, t, env);
    else if (env.key === 'done') shotDone(ctx, t, env);
    else scene(ctx, t, env);
    vignette(ctx, 0.5);
    grain(ctx, t, 0.04);
  },
});
