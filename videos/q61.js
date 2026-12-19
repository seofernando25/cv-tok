// Q61 · "Moving day" — format: moving-day. Cardboard isometric warehouse; trips counted live.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rr, text, label, glow, grain, vignette, camera, commas, rng,
} from '../lib/kit.js';

const CX = W / 2;
const KRAFT = '#c8955a';
const TAPE = '#ecd9a6';
const INK = '#fff4dc';
const DIM = '#b59a78';
const FRED = '#ff7a3d';
const RITA = '#3fd0c0';
const NOTE = '#ffe66b';

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(clamp(v * k, 0, 255)));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function paintBg(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2a1c12');
  g.addColorStop(0.6, '#1b120b');
  g.addColorStop(1, '#0f0905');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // warehouse floor: isometric tile diagonals
  ctx.save();
  ctx.strokeStyle = 'rgba(255,214,150,0.07)';
  ctx.lineWidth = 2;
  for (let i = -20; i < 40; i++) {
    ctx.beginPath(); ctx.moveTo(i * 120, 940); ctx.lineTo(i * 120 + 1100, 1920); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i * 120 + 1100, 940); ctx.lineTo(i * 120, 1920); ctx.stroke();
  }
  const sp = ctx.createRadialGradient(CX, 520, 50, CX, 520, 900);
  sp.addColorStop(0, 'rgba(255,190,110,0.16)');
  sp.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = sp;
  ctx.fillRect(0, 0, W, 1400);
  ctx.restore();
}

/** Isometric cube; (cx, cy) is the bottom-centre corner. */
function isoBox(ctx, cx, cy, w, h, base = KRAFT, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  const poly = (pts, fill) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    ctx.strokeStyle = 'rgba(40,20,5,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  };
  const hw = w * 0.5;
  poly([[cx, cy - h - hw], [cx + w, cy - h], [cx, cy - h + hw], [cx - w, cy - h]], shade(base, 1.18));
  poly([[cx - w, cy - h], [cx, cy - h + hw], [cx, cy + hw], [cx - w, cy]], shade(base, 0.92));
  poly([[cx, cy - h + hw], [cx + w, cy - h], [cx + w, cy], [cx, cy + hw]], shade(base, 0.7));
  // tape
  ctx.fillStyle = TAPE;
  ctx.globalAlpha *= 0.85;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.14, cy - h - hw * 0.86); ctx.lineTo(cx + w * 0.14, cy - h - hw * 1.14 + hw);
  ctx.lineTo(cx + w * 0.14, cy - h + hw * 0.9); ctx.lineTo(cx - w * 0.14, cy - h + hw * 0.1);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function sticky(ctx, str, x, y, { rot = -0.05, size = 40, w = 330, h = 110, alpha = 1, color = NOTE, ink = '#3a2a05' } = {}) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
  ctx.fillStyle = color;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.shadowColor = 'transparent';
  text(ctx, str, 0, 0, { size, weight: 800, family: 'display', color: ink, align: 'center', baseline: 'middle' });
  ctx.restore();
}

// Pyramid of parameter boxes (left) and the loss room (right).
const BW = 40;
const BH = 46;
const PYR = [];
for (let r = 0; r < 8; r++) for (let c = 0; c < 8 - r; c++) PYR.push({ x: 150 + c * BW * 2 + r * BW, y: 960 - r * BH, r, c });
const DOOR = { x: 760, y: 900 };

function worldBoxes(ctx, shown, flash = 0, t = 0, tint = null) {
  PYR.forEach((b, i) => {
    const k = easeOutBack(clamp(shown * PYR.length - i, 0, 1) * 1);
    if (k <= 0) return;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(k, k);
    isoBox(ctx, 0, 0, BW, BH, tint && ((i * 7 + Math.floor(t * 6)) % 5 === 0) ? tint : KRAFT);
    ctx.restore();
  });
}

function room(ctx, k = 1, glowA = 0) {
  ctx.save();
  ctx.globalAlpha *= clamp(k);
  const x = 730, y = 560, w = 280, h = 400;
  ctx.fillStyle = '#34261a'; rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = '#7a5836'; ctx.stroke();
  // door
  const dg = ctx.createLinearGradient(0, y + 140, 0, y + h);
  dg.addColorStop(0, '#120b06'); dg.addColorStop(1, glowA > 0 ? `rgba(120,255,235,${0.25 + glowA * 0.5})` : '#2a1b10');
  ctx.fillStyle = dg; rr(ctx, x + 70, y + 150, 140, h - 150, 10); ctx.fill();
  label(ctx, 'THE ROOM', x + w / 2, y - 20, { align: 'center', color: INK, size: 32 });
  ctx.restore();
}

function worker(ctx, x, y, colour, carrying, bob) {
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = shade(colour.length === 7 ? colour : '#ff7a3d', 1);
  rr(ctx, -26, -118, 52, 78, 18); ctx.fill();
  ctx.fillStyle = '#ffd7a8'; ctx.beginPath(); ctx.arc(0, -138, 22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(0, -150, 24, Math.PI, 0); ctx.fill();
  ctx.fillRect(-30, -152, 60, 6);
  ctx.fillStyle = '#23160c'; ctx.fillRect(-20, -40, 14, 40); ctx.fillRect(6, -40, 14, 40);
  if (carrying) isoBox(ctx, 0, -86, 24, 26, KRAFT);
  ctx.restore();
}

function counterBig(ctx, name, value, x, y, colour, alpha = 1) {
  label(ctx, name, x, y - 112, { align: 'center', color: colour, size: 34, alpha });
  glow(ctx, colour, 24, () => text(ctx, commas(Math.round(value)), x, y, { size: 104, weight: 800, family: 'mono', color: INK, align: 'center', alpha }));
}

function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  worldBoxes(ctx, easeOut(clamp(ph.local / 1.4)));
  room(ctx, easeOut(clamp(ph.local / 0.6)));
  const n = easeOut(clamp(ph.local / 1.6)) * 1e7;
  counterBig(ctx, 'BOXES', n, CX, 340, NOTE);
  sticky(ctx, 'who wins?', 870, 1040, { rot: 0.08, alpha: clamp((ph.local - 2.2) * 2), w: 300, h: 100, size: 42 });
}

function shotSetup(ctx, t, env) {
  const ph = env.phase('setup');
  worldBoxes(ctx, 1);
  room(ctx, 1);
  const a = clamp(env.cue('setup', 'parameters') / 0.5 + 0.2);
  const b = clamp(env.cue('setup', 'loss') / 0.5 + 0.2);
  sticky(ctx, 'w = parameters', 330, 330, { rot: -0.06, alpha: a, w: 460, size: 46 });
  sticky(ctx, 'L = 1 number', 800, 330, { rot: 0.05, alpha: b, w: 420, size: 46 });
  const c = clamp(env.cue('setup', 'every') / 0.6);
  if (c > 0) {
    ctx.save();
    ctx.globalAlpha = c * 0.9;
    ctx.strokeStyle = NOTE; ctx.lineWidth = 6; ctx.setLineDash([22, 16]); ctx.lineDashOffset = -t * 60;
    ctx.beginPath(); ctx.moveTo(470, 1010); ctx.quadraticCurveTo(620, 1090, 800, 980); ctx.stroke();
    ctx.restore();
    label(ctx, 'effect of each box on the room', CX, 1110, { align: 'center', color: NOTE, size: 32, alpha: c });
  }
}

function shotCrewA(ctx, t, env) {
  const ph = env.phase('crewa');
  worldBoxes(ctx, 1);
  room(ctx, 1);
  const trip = (ph.local * 1.35) % 1;
  const go = trip < 0.5;
  const x = lerp(480, 720, go ? easeInOut(trip * 2) : 1 - easeInOut((trip - 0.5) * 2));
  const wx = x;
  worker(ctx, wx, 1000, FRED, go, Math.abs(Math.sin(ph.local * 12)) * -8);
  const n = Math.pow(clamp(ph.p), 2.4) * 1e7;
  counterBig(ctx, 'CREW A · TRIPS', Math.max(1, Math.floor(ph.local * 1.35)) * (ph.p < 0.55 ? 1 : 0) + (ph.p >= 0.55 ? n : 0), CX, 330, FRED);
  const z = clamp(env.cue('crewa', 'million') / 0.4);
  if (z > 0) sticky(ctx, '10,000,000 trips', 540, 1110, { rot: -0.03, w: 560, size: 52, alpha: z });
}

function shotCrewB(ctx, t, env) {
  const ph = env.phase('crewb');
  worldBoxes(ctx, 1, 0, t, RITA);
  room(ctx, 1, clamp(ph.local));
  worker(ctx, 700, 1010, RITA, false, 0);
  const sweep = easeInOut(clamp((ph.local - 0.6) / 1.8));
  PYR.forEach((b, i) => {
    if (i % 2) return;
    const px = lerp(b.x, DOOR.x, sweep), py = lerp(b.y - 30, DOOR.y - 20, sweep);
    ctx.save();
    ctx.globalAlpha = 0.65 * (1 - sweep * 0.7);
    ctx.strokeStyle = RITA; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(b.x, b.y - 30); ctx.lineTo(px, py); ctx.stroke();
    ctx.restore();
    glow(ctx, RITA, 18, () => { ctx.fillStyle = RITA; ctx.beginPath(); ctx.arc(px, py, 6, 0, 7); ctx.fill(); });
  });
  // frozen counter
  counterBig(ctx, 'CREW B · TRIPS', 1, CX + 160, 330, RITA);
  label(ctx, 'A: 10,000,000', 200, 330, { align: 'center', color: DIM, size: 34, alpha: 0.9 });
  const rr0 = clamp((ph.local - 2.2) * 2);
  sticky(ctx, 'one sweep', 540, 1110, { rot: 0.03, alpha: rr0, color: '#aef5ea', w: 360, size: 54 });
}

function shotJac(ctx, t, env) {
  const ph = env.phase('jacobian');
  const cols = 16, cw = 56, gap = 6, rh = 150;
  const x0 = CX - (cols * (cw + gap) - gap) / 2;
  const mat = (y, hot) => {
    for (let c = 0; c < cols; c++) {
      const on = hot(c);
      ctx.save();
      rr(ctx, x0 + c * (cw + gap), y, cw, rh, 10);
      ctx.fillStyle = on ? on : '#3a2a1a'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = on ? INK : '#6a4d2f'; ctx.stroke();
      ctx.restore();
    }
  };
  const a = clamp(ph.local / 0.5);
  sticky(ctx, 'J  =  1 row × 10,000,000 columns', CX, 250, { w: 900, size: 44, alpha: a, rot: -0.01 });
  // forward: one column per pass
  const fc = env.cue('jacobian', 'column');
  const fi = fc < 0 ? -1 : Math.min(cols - 1, Math.floor(fc * 4.5));
  label(ctx, 'FORWARD MODE · one column per pass', CX, 410, { align: 'center', color: FRED, size: 34 });
  mat(450, (c) => (c === fi ? FRED : (c < fi ? shade(FRED, 0.45) : null)));
  text(ctx, fi < 0 ? 'pass 0' : `pass ${fi + 1} …`, CX, 660, { size: 54, weight: 800, family: 'mono', color: FRED, align: 'center' });
  // reverse: whole row at once
  const rc = env.cue('jacobian', 'whole');
  label(ctx, 'REVERSE MODE · the whole row per pass', CX, 760, { align: 'center', color: RITA, size: 34 });
  mat(800, () => (rc > 0 ? RITA : null));
  glow(ctx, RITA, 30, () => text(ctx, rc > 0 ? 'pass 1. done.' : 'pass 0', CX, 1010, { size: 62, weight: 800, family: 'mono', color: rc > 0 ? RITA : DIM, align: 'center' }));
  if (rc > 0) {
    const s = easeOut(clamp(rc / 0.5));
    ctx.save(); ctx.globalAlpha = 0.5 * (1 - s); ctx.strokeStyle = RITA; ctx.lineWidth = 10;
    rr(ctx, x0 - 10 - s * 30, 790 - s * 30, cols * (cw + gap) + 14 + s * 60, rh + 20 + s * 60, 16); ctx.stroke();
    ctx.restore();
  }
}

function shotCost(ctx, t, env) {
  const ph = env.phase('cost');
  const mult = clamp(env.cue('cost', 'three') / 0.5 + 0.1);
  const fwd = easeOut(clamp(ph.local / 0.9));
  label(ctx, 'FORWARD PASS · 1×', 110, 300, { color: DIM, size: 32 });
  rr(ctx, 110, 330, 860 * 0.3 * fwd + 4, 70, 12); ctx.fillStyle = '#7a5836'; ctx.fill();
  label(ctx, 'BACKWARD PASS · ≈ 2–3×', 110, 470, { color: RITA, size: 32, alpha: mult });
  rr(ctx, 110, 500, 860 * 0.3 * 2.5 * mult + 4, 70, 12); ctx.fillStyle = RITA; ctx.globalAlpha = mult; ctx.fill(); ctx.globalAlpha = 1;
  // memory shelf: activations stored from the trip in
  const keep = env.cue('cost', 'memory');
  label(ctx, 'MEMORY · kept for the way back', 110, 700, { color: NOTE, size: 32, alpha: clamp(keep / 0.5 + 0.1) });
  for (let i = 0; i < 6; i++) {
    const k = easeOutBack(clamp((env.cue('cost', 'keep') - i * 0.22) / 0.4));
    if (k <= 0) continue;
    ctx.save(); ctx.translate(210 + i * 130, 1010 + (1 - k) * -40); ctx.scale(k, k);
    isoBox(ctx, 0, 0, 52, 70, i % 2 ? '#d9a468' : KRAFT);
    ctx.restore();
    text(ctx, `a${i + 1}`, 210 + i * 130 - 4, 982, { size: 40, weight: 800, family: 'mono', color: '#3a2205', align: 'center', alpha: k });
  }
  ctx.fillStyle = '#6b4a2a'; ctx.fillRect(90, 1020, 900, 16);
}

function shotNumeric(ctx, t, env) {
  const ph = env.phase('numeric');
  const n = 5, cols = 4;
  const start = env.cue('numeric', 'nudging');
  const idx = Math.floor(Math.max(0, ph.local) * 3.2);
  for (let i = 0; i < n * cols; i++) {
    const r = Math.floor(i / cols), c = i % cols;
    const x = 210 + c * 215 + (r % 2) * 40, y = 560 + r * 120;
    const hit = i < idx;
    const j = hit ? easeOut(clamp((ph.local * 3.2 - i) * 1.4)) : 0;
    isoBox(ctx, x, y - (j < 1 && hit ? 20 * (1 - j) : 0), 42, 48, hit ? '#e0b070' : KRAFT);
    if (hit) text(ctx, '+h', x + 54, y - 56, { size: 34, weight: 800, family: 'mono', color: NOTE, alpha: 1 - clamp((ph.local * 3.2 - i - 1) * 0.5) * 0.6 });
  }
  counterBig(ctx, 'EXTRA EVALUATIONS', idx * 480000, CX, 340, FRED, 1);
  sticky(ctx, 'one re-run per weight', CX, 1110, { w: 640, size: 48, alpha: clamp(env.cue('numeric', 'extra') / 0.4 + 0.1), rot: -0.02 });
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  const k = easeOutBack(clamp(ph.local / 0.6));
  ctx.save();
  camera(ctx, { zoom: lerp(1.15, 1, easeOut(clamp(ph.local / 1.5))), t });
  ctx.translate(CX, 600); ctx.scale(k, k); ctx.rotate(-0.025);
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 20;
  rr(ctx, -450, -300, 900, 650, 18); ctx.fillStyle = KRAFT; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = TAPE; ctx.fillRect(-450, -40, 900, 54);
  text(ctx, 'MANY INPUTS.', 0, -150, { size: 120, weight: 800, family: 'display', color: '#3a2205', align: 'center', baseline: 'middle' });
  text(ctx, 'ONE OUTPUT.', 0, -10, { size: 112, weight: 800, family: 'display', color: '#3a2205', align: 'center', baseline: 'middle' });
  const g = clamp(env.cue('lock', 'backward') / 0.4 + 0.3);
  text(ctx, 'GO BACKWARD.', 0, 200, { size: 124, weight: 800, family: 'display', color: '#b3340a', align: 'center', baseline: 'middle', alpha: g });
  ctx.restore();
  label(ctx, '10,000,000 trips   vs   1 trip', CX, 1090, { align: 'center', color: NOTE, size: 36, alpha: clamp((ph.local - 1.2) * 2) });
}

const SHOTS = { hook: shotHook, setup: shotSetup, crewa: shotCrewA, crewb: shotCrewB, jacobian: shotJac, cost: shotCost, numeric: shotNumeric, lock: shotLock };

export default defineVideo({
  id: 61,
  accent: 'amber',
  backdrop: false,
  draw(ctx, t, env) {
    paintBg(ctx, t);
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    vignette(ctx, 0.55);
    grain(ctx, t, 0.04);
  },
});
