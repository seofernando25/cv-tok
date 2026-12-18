// Q45 · "Where stereo goes blind" — format: would-you-rather (RED vs BLUE, VS badge, live vote bar)
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeInOut, easeOutBack, easeOutElastic, rng,
  bigType, label, glass, glow, neonPath, particles, grain, vignette, transition, rr, text, counter,
} from '../lib/kit.js';

const CX = W / 2;
const RED = '#FF4F5E', BLUE = '#4DA8FF', LIME = NEON.lime, AMBER = NEON.amber;

// ---- a depth map with holes ------------------------------------------------------
const COLS = 12, ROWS = 8;
const R = rng(21);
const SPARK = new Set(Array.from({ length: 9 }, () => Math.floor(R() * COLS * ROWS)));
const kindAt = (r, c) => {
  if (r >= 1 && r <= 4 && c >= 7 && c <= 10) return 'mirror';
  if (c === 5 && r >= 2 && r <= 6) return 'edge';
  if (SPARK.has(r * COLS + c)) return 'noise';
  return 'ok';
};
const depthColor = (r, c) => { const d = 0.12 + 0.78 * (1 - r / (ROWS - 1)) * (0.7 + 0.3 * Math.sin(c * 0.5)); return `hsl(${Math.round(210 - 190 * (1 - d))}, 85%, ${52 + 8 * d}%)`; };

/**
 * Depth map. holes: 0..1 reveal of the invalid cells; mask: 0..1 mask overlay; fill: show colours in the invalid cells (the naive map)
 */
function depthMap(ctx, x0, y0, s, { holes = 1, mask = 0, fill = false, t = 0, cols = COLS, rows = ROWS } = {}) {
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const k = kindAt(r, c);
    const bad = k !== 'ok';
    const hk = bad ? clamp(holes * 1.8 - ((r * 7 + c * 3) % 10) / 14) : 0;
    ctx.save();
    ctx.translate(x0 + c * s + s / 2, y0 + r * s + s / 2);
    rr(ctx, -s / 2 + 2, -s / 2 + 2, s - 4, s - 4, s * 0.14);
    if (bad && hk > 0 && !fill) {
      ctx.fillStyle = '#050608'; ctx.fill();
      if (k === 'noise') { ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.35 * Math.sin(t * 30 + r * 5 + c)})`; ctx.fillRect(-s * 0.1, -s * 0.1, s * 0.2, s * 0.2); }
      ctx.lineWidth = 2; ctx.strokeStyle = `rgba(255,79,94,${0.5 * hk})`; ctx.stroke();
    } else { ctx.fillStyle = depthColor(r, c); ctx.fill(); }
    if (bad && mask > 0) {
      ctx.globalAlpha = mask; ctx.fillStyle = 'rgba(8,12,24,0.78)'; rr(ctx, -s / 2 + 2, -s / 2 + 2, s - 4, s - 4, s * 0.14); ctx.fill();
      ctx.strokeStyle = BLUE; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-s * 0.28, -s * 0.28); ctx.lineTo(s * 0.28, s * 0.28); ctx.moveTo(s * 0.28, -s * 0.28); ctx.lineTo(-s * 0.28, s * 0.28); ctx.stroke();
    }
    ctx.restore();
  }
}

// ---- poll bar (always on) ---------------------------------------------------------
const POLL = { hook: 0.5, setup: 0.62, 'cost-red': 0.67, 'cost-blue': 0.55, twist: 0.43, verdict: 0.21 };
function pollOf(env) {
  const keys = Object.keys(POLL);
  const i = keys.indexOf(env.key);
  const prev = i > 0 ? POLL[keys[i - 1]] : POLL.hook;
  return lerp(prev, POLL[env.key], easeInOut(clamp(env.phase(env.key).local / 1.4)));
}
function pollBar(ctx, env, t) {
  const p = pollOf(env), x = 72, w = 936, y = 130, h = 74;
  ctx.save();
  rr(ctx, x, y, w, h, 37); ctx.clip();
  ctx.fillStyle = RED; ctx.fillRect(x, y, w * p, h);
  ctx.fillStyle = BLUE; ctx.fillRect(x + w * p, y, w * (1 - p), h);
  ctx.fillStyle = '#fff'; ctx.fillRect(x + w * p - 3, y, 6, h);
  ctx.restore();
  text(ctx, `RED ${Math.round(p * 100)}%`, x + 28, y + 52, { size: 40, weight: 800, family: 'display', color: '#fff' });
  text(ctx, `${Math.round((1 - p) * 100)}% BLUE`, x + w - 28, y + 52, { size: 40, weight: 800, family: 'display', color: '#fff', align: 'right' });
}

function vsBadge(ctx, x, y, k, t) {
  if (k <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.rotate(-0.12 + Math.sin(t * 2) * 0.03);
  glow(ctx, '#fff', 40, () => { ctx.beginPath(); ctx.arc(0, 0, 66, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); });
  text(ctx, 'VS', 0, 22, { size: 64, weight: 900, family: 'display', color: '#111', align: 'center' });
  ctx.restore();
}

// ---- shots -----------------------------------------------------------------------
function halves(ctx, k) {
  // diagonal split: red left, blue right
  ctx.save();
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W * 0.56, 0); ctx.lineTo(W * 0.44, H); ctx.lineTo(0, H); ctx.closePath();
  ctx.fillStyle = 'rgba(255,79,94,0.20)'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(W * 0.56, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H); ctx.lineTo(W * 0.44, H); ctx.closePath();
  ctx.fillStyle = 'rgba(77,168,255,0.20)'; ctx.fill();
  ctx.restore();
}

function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  const k = easeOutBack(clamp(ph.local / 0.5));
  const slide = easeOut(clamp(ph.local / 0.5));
  const cards = [[-1, RED, 'TRUST', 'EVERY PIXEL', 0], [1, BLUE, 'MASK', 'THE SUSPICIOUS', 1]];
  cards.forEach(([dir, c, a, b, i]) => {
    ctx.save(); ctx.translate(dir * (1 - slide) * -600, 0);
    const x = i === 0 ? 60 : 580, w = 440;
    glass(ctx, x, 300, w, 700, { accent: i === 0 ? 'rose' : 'blue', rim: 0.8 });
    glow(ctx, c, 40, () => text(ctx, a, x + w / 2, 560, { size: 92, weight: 900, family: 'display', color: c, align: 'center' }));
    text(ctx, b, x + w / 2, 650, { size: 46, weight: 800, family: 'display', color: DARK.ink, align: 'center' });
    // mini depth map: red naive (fully filled), blue masked
    depthMap(ctx, x + w / 2 - 6 * 60 + 0, 740, 0, {});
    ctx.restore();
  });
  // mini maps (cols 6 shown)
  [[72 + 224 - 168, false], [560 + 224 - 168, true]].forEach(([mx, masked], i) => {
    ctx.save(); ctx.globalAlpha = slide;
    const s = 56;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
      const bad = (r === 1 && c >= 3 && c <= 4) || (r === 2 && c === 4) || (r === 3 && c === 0);
      rr(ctx, mx + c * s + 2, 720 + r * s + 2, s - 4, s - 4, 8);
      ctx.fillStyle = bad && masked ? '#0A0D16' : depthColor(r * 2, c * 2); ctx.fill();
      if (bad && masked) { ctx.strokeStyle = BLUE; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(mx + c * s + 16, 720 + r * s + 16); ctx.lineTo(mx + c * s + s - 16, 720 + r * s + s - 16); ctx.moveTo(mx + c * s + s - 16, 720 + r * s + 16); ctx.lineTo(mx + c * s + 16, 720 + r * s + s - 16); ctx.stroke(); }
    }
    ctx.restore();
  });
  label(ctx, 'would you rather…', CX, 262, { align: 'center', size: 34, color: DARK.ink, spacing: 8, alpha: clamp(ph.local * 3) });
  vsBadge(ctx, CX, 650, k, t);
}

function shotSetup(ctx, t, env) {
  halves(ctx, 1);
  const ph = env.phase('setup');
  const cards = [[72, RED, 'RED', 'every pixel is truth', false], [560, BLUE, 'BLUE', 'mask suspicious pixels', true]];
  cards.forEach(([x, c, nm, sub, masked], i) => {
    const w = 448, k = easeOutBack(clamp((env.cue('setup', i === 0 ? 'Red' : 'Blue') + 0.1) / 0.5));
    ctx.save(); ctx.globalAlpha = clamp(k * 2); ctx.translate(x + w / 2, 640); ctx.scale(0.7 + 0.3 * clamp(k), 0.7 + 0.3 * clamp(k)); ctx.translate(-(x + w / 2), -640);
    glass(ctx, x, 290, w, 700, { accent: i === 0 ? 'rose' : 'blue', rim: 0.8 });
    glow(ctx, c, 36, () => text(ctx, nm, x + w / 2, 410, { size: 110, weight: 900, family: 'display', color: c, align: 'center' }));
    text(ctx, sub, x + w / 2, 480, { size: 36, weight: 700, family: 'body', color: DARK.ink, align: 'center' });
    const s = 62, mx = x + (w - 6 * s) / 2;
    for (let r = 0; r < 8; r++) for (let cc = 0; cc < 6; cc++) {
      const bad = (r >= 1 && r <= 3 && cc >= 3 && cc <= 4) || (r === 5 && cc === 1) || (r === 6 && cc === 4);
      rr(ctx, mx + cc * s + 2, 520 + r * 56 + 2, s - 4, 52, 8);
      ctx.fillStyle = bad && masked ? '#0A0D16' : depthColor(r, cc * 2); ctx.fill();
      if (bad && masked) { ctx.strokeStyle = BLUE; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(mx + cc * s + 18, 520 + r * 56 + 14); ctx.lineTo(mx + cc * s + s - 18, 520 + r * 56 + 40); ctx.moveTo(mx + cc * s + s - 18, 520 + r * 56 + 14); ctx.lineTo(mx + cc * s + 18, 520 + r * 56 + 40); ctx.stroke(); }
    }
    ctx.restore();
  });
  vsBadge(ctx, CX, 640, 1, t);
}

function shotCostRed(ctx, t, env) {
  const ph = env.phase('cost-red');
  const s = 76, x0 = CX - 6 * s, y0 = 270;
  const holes = clamp(env.cue('cost-red', 'Hole') / 0.9 + 0.0) + (env.cue('cost-red', 'Hole') < -9 ? 0 : 0);
  depthMap(ctx, x0, y0, s, { holes: clamp(env.cue('cost-red', 'Hole') / 0.9), fill: env.cue('cost-red', 'Hole') < 0, t });
  // red frame
  rr(ctx, x0 - 12, y0 - 12, COLS * s + 24, ROWS * s + 24, 22); ctx.lineWidth = 6; ctx.strokeStyle = RED; ctx.save(); ctx.shadowColor = RED; ctx.shadowBlur = 22; ctx.stroke(); ctx.restore();
  label(ctx, 'RED · trust every pixel', x0, y0 - 28, { size: 30, color: RED });
  // mirror highlight
  const mp = clamp(env.cue('cost-red', 'mirror') / 0.5);
  if (mp > 0) { ctx.save(); ctx.globalAlpha = mp; ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.setLineDash([16, 10]); rr(ctx, x0 + 7 * s - 4, y0 + 1 * s - 4, 4 * s + 8, 4 * s + 8, 14); ctx.stroke(); ctx.restore(); label(ctx, 'glossy mirror', x0 + 9 * s, y0 + 5 * s + 40, { align: 'center', size: 30, color: '#fff', alpha: mp }); }
  // the matching score: flat, tied
  glass(ctx, 90, 980, 900, 190, { accent: 'rose', rim: 0.3 });
  label(ctx, 'match score along the row · mirror patch', 120, 1024, { size: 28, color: DARK.dim });
  const k = clamp((ph.local - 0.4) / 1.4);
  const pts = Array.from({ length: 44 }, (_, i) => [130 + i * 18.4, 1110 - 3 * Math.sin(i * 2.1)]);
  neonPath(ctx, pts, { colour: RED, width: 6, p: k, blur: 12 });
  const ties = clamp(env.cue('cost-red', 'unique') / 0.5);
  if (ties > 0) { [6, 15, 24, 33, 40].forEach((i, n) => { ctx.save(); ctx.globalAlpha = ties; ctx.fillStyle = AMBER; ctx.shadowColor = AMBER; ctx.shadowBlur = 16; ctx.beginPath(); ctx.arc(pts[i][0], pts[i][1], 11, 0, 7); ctx.fill(); ctx.restore(); }); label(ctx, 'many ties, no winner', 960, 1156, { align: 'right', size: 28, color: AMBER, alpha: ties }); }
}

function shotCostBlue(ctx, t, env) {
  const ph = env.phase('cost-blue');
  const s = 76, x0 = CX - 6 * s, y0 = 270;
  const m = clamp(ph.local / 0.9);
  depthMap(ctx, x0, y0, s, { holes: 1, mask: m, t });
  rr(ctx, x0 - 12, y0 - 12, COLS * s + 24, ROWS * s + 24, 22); ctx.lineWidth = 6; ctx.strokeStyle = BLUE; ctx.save(); ctx.shadowColor = BLUE; ctx.shadowBlur = 22; ctx.stroke(); ctx.restore();
  label(ctx, 'BLUE · mask the suspicious', x0, y0 - 28, { size: 30, color: BLUE });
  // three chips: what got dropped
  const chips = [['holes', 'holes', RED], ['sparkles', 'sparkles', AMBER], ['occlusion edges', 'edges', NEON.violet]];
  chips.forEach(([nm, cue, c], i) => {
    const k = easeOutBack(clamp(env.cue('cost-blue', cue) / 0.4));
    if (k <= 0) return;
    ctx.save(); ctx.translate(180 + i * 360, 1010); ctx.scale(k, k);
    glass(ctx, -150, -44, 300, 88, { accent: null, rim: 0.4 }); 
    ctx.shadowColor = c; ctx.shadowBlur = 16; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(-112, 0, 12, 0, 7); ctx.fill();
    ctx.shadowBlur = 0; text(ctx, nm, -88, 14, { size: 34, weight: 800, family: 'body', color: DARK.ink });
    ctx.restore();
  });
  const l = clamp(env.cue('cost-blue', 'Bad') / 0.4);
  label(ctx, 'loss only where depth is valid', CX, 1120, { align: 'center', size: 32, color: BLUE, alpha: clamp(ph.local - 1.2) });
}

function simPlot(ctx, x, y, w, h, kind, k, t, title, col) {
  glass(ctx, x, y, w, h, { accent: null, rim: 0.3 });
  label(ctx, title, x + 30, y + 46, { size: 28, color: col });
  // 5x5 patch icon
  const px = x + 36, py = y + 80, ps = 22;
  const Rn = rng(kind === 'wall' ? 7 : 3);
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    const v = kind === 'wall' ? Rn() : 0.42 + (r === 1 && c === 3 ? 0.4 : 0);
    ctx.fillStyle = `rgba(255,255,255,${0.15 + 0.8 * v})`; ctx.fillRect(px + c * ps, py + r * ps, ps - 2, ps - 2);
  }
  const ox = x + 220, ow = w - 260, oy = y + h - 50, oh = h - 140;
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + ow, oy); ctx.stroke();
  const pts = Array.from({ length: 50 }, (_, i) => { const u = i / 49; const v = kind === 'wall' ? 0.12 + 0.88 * Math.exp(-Math.pow((u - 0.42) / 0.05, 2)) + 0.05 * Math.sin(i * 1.9) : 0.35 + 0.04 * Math.sin(i * 1.3); return [ox + u * ow, oy - v * oh]; });
  neonPath(ctx, pts, { colour: col, width: 6, p: k, blur: 14 });
  if (kind === 'wall' && k > 0.55) { ctx.save(); ctx.fillStyle = LIME; ctx.shadowColor = LIME; ctx.shadowBlur = 24; ctx.beginPath(); ctx.arc(ox + 0.42 * ow, oy - 1.0 * oh, 14, 0, 7); ctx.fill(); ctx.restore(); label(ctx, 'one clear peak', ox + 0.42 * ow + 30, oy - oh + 12, { size: 28, color: LIME }); }
  if (kind === 'mirror' && k > 0.7) label(ctx, 'flat: everything ties', ox + ow / 2, oy - oh * 0.35 - 40, { align: 'center', size: 28, color: RED });
}

function shotTwist(ctx, t, env) {
  const ph = env.phase('twist');
  const a = clamp(ph.local / 1.4);
  const b = clamp(env.cue('twist', 'Same') < -9 ? 0 : (env.cue('twist', 'Same') + 1.5) / 1.4);
  simPlot(ctx, 72, 280, 936, 400, 'mirror', clamp((ph.local - 0.1) / 1.2), t, 'glossy mirror · uniform patch', RED);
  const wp = clamp((env.cue('twist', 'textured') + 0.3) / 1.2);
  if (wp > 0 || true) simPlot(ctx, 72, 730, 936, 400, 'wall', wp, t, 'textured wall · rich patch', LIME);
  const k = clamp(env.cue('twist', 'Plot') / 0.4);
  if (k > 0 && k < 1.01) { ctx.save(); ctx.globalAlpha = 1 - clamp((ph.local - 0.8) / 0.4); ctx.fillStyle = AMBER; ctx.restore(); }
}

function shotVerdict(ctx, t, env) {
  const ph = env.phase('verdict');
  halves(ctx, 1);
  // winner stamp
  const w = easeOutBack(clamp((ph.local - 0.6) / 0.5));
  ctx.save(); ctx.translate(CX, 420); ctx.scale(w, w); ctx.rotate(-0.06);
  glow(ctx, BLUE, 50, () => { rr(ctx, -380, -110, 760, 220, 30); ctx.fillStyle = 'rgba(77,168,255,0.18)'; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = BLUE; ctx.stroke(); });
  text(ctx, 'BLUE WINS…', 0, 28, { size: 120, weight: 900, family: 'display', color: BLUE, align: 'center' });
  ctx.restore();
  const k = clamp(env.cue('verdict', 'depends') / 0.5);
  if (k > 0) {
    text(ctx, '…WHEN TEXTURE IS MISSING', CX, 600, { size: 50, weight: 800, family: 'display', color: DARK.ink, align: 'center', alpha: k });
  }
  const lines = [['TRUST IT WHERE IT SEES.', 'Trust', LIME], ['MASK IT WHERE IT\'S BLIND.', 'Mask', BLUE]];
  lines.forEach(([s, cue, c], i) => {
    const q = env.cue('verdict', cue);
    if (q < -0.2) return;
    bigType(ctx, s, CX, 800 + i * 150, { size: 78, p: clamp(q / 0.6 + 0.3), glowColor: c, glowBlur: 24, color: c });
  });
}

const SHOTS = { hook: shotHook, setup: shotSetup, 'cost-red': shotCostRed, 'cost-blue': shotCostBlue, twist: shotTwist, verdict: shotVerdict };

export default defineVideo({
  id: 45,
  accent: 'coral',
  backdrop: { style: 'void', glow: 0.2 },
  draw(ctx, t, env) {
    if (env.key === 'hook') halves(ctx, 1);
    particles(ctx, t, { n: 24, colour: '#fff', alpha: 0.12, speed: 10, size: 2.5 });
    pollBar(ctx, env, t);
    (SHOTS[env.key] || shotVerdict)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.2) * 0.5, { kind: 'wipe', colour: env.key === 'cost-red' ? RED : env.key === 'cost-blue' ? BLUE : '#fff' });
    vignette(ctx, 0.6);
    grain(ctx, t, 0.04);
  },
});
