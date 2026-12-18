// Q01 · "A pixel's day" — format: day-in-the-life (vlog UI, handheld camera, a pixel with a face).
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  label, glow, particles, camera, grain, vignette, transition, rr, text, neonPath, glass,
} from '../lib/kit.js';

const CX = W / 2;
const AMB = NEON.amber;
const gray = (v) => `rgb(${Math.round(v)},${Math.round(v)},${Math.round(v)})`;
const G = 6, CELL = 130, GX = CX - (G * CELL) / 2, GY = 330;
const OURS = [3, 2]; // row 3, col 4 (zero-based: row 2, col 3) -> stored as [row, col]
const R0 = 2, C0 = 3;
// deterministic neighbour brightness
const GRID = Array.from({ length: G * G }, (_, i) => 30 + ((i * 53 + 17) % 190));

function face(ctx, x, y, s, { look = 0, blink = 0, mood = 'smile', bright = 64, shades = false } = {}) {
  ctx.save();
  ctx.translate(x, y);
  glow(ctx, AMB, 26, () => {
    rr(ctx, -s / 2, -s / 2, s, s, s * 0.14);
    ctx.fillStyle = gray(bright);
    ctx.fill();
  });
  rr(ctx, -s / 2, -s / 2, s, s, s * 0.14);
  ctx.lineWidth = 6;
  ctx.strokeStyle = AMB;
  ctx.stroke();
  const ink = bright > 120 ? '#14151c' : '#ffffff';
  const ey = -s * 0.1, ex = s * 0.2;
  if (shades) {
    ctx.fillStyle = '#000';
    rr(ctx, -ex - s * 0.15, ey - s * 0.08, s * 0.3, s * 0.16, 8); ctx.fill();
    rr(ctx, ex - s * 0.15, ey - s * 0.08, s * 0.3, s * 0.16, 8); ctx.fill();
    ctx.fillRect(-ex, ey - s * 0.04, ex * 2, s * 0.03);
  } else {
    ctx.fillStyle = ink;
    for (const sx of [-ex, ex]) {
      ctx.beginPath();
      ctx.ellipse(sx + look * s * 0.05, ey, s * 0.055, s * 0.075 * (1 - blink), 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = ink;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (mood === 'smile') ctx.arc(0, s * 0.08, s * 0.17, 0.2, Math.PI - 0.2);
  else if (mood === 'flat') { ctx.moveTo(-s * 0.12, s * 0.22); ctx.lineTo(s * 0.12, s * 0.22); }
  else if (mood === 'wow') ctx.arc(0, s * 0.2, s * 0.06, 0, Math.PI * 2);
  else if (mood === 'hmm') { ctx.moveTo(-s * 0.12, s * 0.24); ctx.quadraticCurveTo(0, s * 0.16, s * 0.12, s * 0.24); }
  ctx.stroke();
  ctx.restore();
}

function hud(ctx, t, time, env) {
  const on = Math.floor(t * 1.6) % 2 === 0;
  ctx.fillStyle = '#ff3b4e';
  ctx.globalAlpha = on ? 1 : 0.25;
  ctx.beginPath(); ctx.arc(96, 150, 14, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  label(ctx, 'REC', 128, 160, { color: '#ff3b4e', size: 30 });
  label(ctx, time, W - 90, 160, { color: DARK.ink, align: 'right', size: 34 });
  label(ctx, 'a day in the life', CX, 160, { color: DARK.dim, align: 'center', size: 24, spacing: 5 });
  // viewfinder corners
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 4;
  const m = 64, L = 56, top = 110, bot = 1180;
  for (const [x, y, dx, dy] of [[m, top, 1, 1], [W - m, top, -1, 1], [m, bot, 1, -1], [W - m, bot, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(x, y + dy * L); ctx.lineTo(x, y); ctx.lineTo(x + dx * L, y); ctx.stroke();
  }
}

function drawGrid(ctx, { dim = 1, brightOurs = 64, pulse = 0, hideOurs = false, ownLines = 0 } = {}) {
  for (let r = 0; r < G; r++) for (let c = 0; c < G; c++) {
    const i = r * G + c;
    const ours = r === R0 && c === C0;
    if (ours && hideOurs) continue;
    ctx.save();
    ctx.globalAlpha = ours ? 1 : dim;
    rr(ctx, GX + c * CELL + 5, GY + r * CELL + 5, CELL - 10, CELL - 10, 16);
    ctx.fillStyle = gray(ours ? brightOurs : GRID[i]);
    ctx.fill();
    if (ours) { ctx.lineWidth = 6; ctx.strokeStyle = AMB; ctx.stroke(); }
    ctx.restore();
  }
}

function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  const k = easeOutBack(clamp(ph.local / 0.6));
  const wave = Math.sin(clamp((ph.local - 0.5) / 1.2) * Math.PI * 4) * (1 - clamp((ph.local - 0.5) / 1.2)) * 0.25;
  ctx.save();
  ctx.translate(CX, 680);
  ctx.rotate(wave);
  ctx.scale(k, k);
  face(ctx, 0, 0, 440, { bright: 64, mood: 'smile', blink: Math.max(0, Math.sin(t * 2.3) * 4 - 3.2) });
  ctx.restore();
  const b = clamp(env.cue('hook', 'sixty') / 0.35);
  if (b > 0) {
    glass(ctx, CX - 270, 990, 540, 120, { accent: 'amber', alpha: b });
    text(ctx, 'brightness = 64', CX, 1070, { size: 58, weight: 800, family: 'mono', color: DARK.ink, align: 'center', alpha: b });
  }
  label(ctx, 'pixel · vlog #1', CX, 340, { align: 'center', color: AMB, alpha: clamp(ph.local * 2), spacing: 8 });
}

function shotMorning(ctx, t, env) {
  const ph = env.phase('morning');
  const zoom = lerp(1.04, 1, easeOut(clamp(ph.local / 1.6)));
  ctx.save();
  camera(ctx, { zoom, x: CX, y: GY + 3 * CELL, t });
  ctx.translate(0, -130);
  const dim = lerp(0.35, 0.85, clamp(env.cue('morning', 'thirty') / 0.8));
  drawGrid(ctx, { dim, hideOurs: true });
  const gx = GX + C0 * CELL + CELL / 2, gy = GY + R0 * CELL + CELL / 2;
  face(ctx, gx, gy, CELL - 10, { bright: 64, mood: 'smile', blink: Math.max(0, Math.sin(t * 2.3) * 4 - 3.2) });
  const a = clamp(env.cue('morning', 'row') / 0.4);
  if (a > 0) {
    label(ctx, 'row 3', GX - 20, gy + 8, { align: 'right', color: AMB, alpha: a, size: 30 });
    label(ctx, 'col 4', gx, GY - 22, { align: 'center', color: AMB, alpha: a, size: 30 });
  }
  ctx.restore();
  const cz = clamp(env.cue('morning', 'cozy') / 0.4);
  if (cz > 0) text(ctx, 'cozy ♡', CX, 1080, { size: 54, weight: 800, family: 'display', color: AMB, align: 'center', alpha: cz });
}

function shotCommute(ctx, t, env) {
  const ph = env.phase('commute');
  const go = easeInOut(clamp((ph.local - 0.3) / 2.6));
  // road
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 8;
  ctx.setLineDash([36, 28]);
  ctx.lineDashOffset = -t * 90;
  ctx.beginPath(); ctx.moveTo(120, 800); ctx.lineTo(700, 800); ctx.stroke();
  ctx.setLineDash([]);
  // crowd of pixels
  for (let i = 0; i < 6; i++) {
    const x = lerp(130 + i * 70, 760 + i * 10, clamp(go * 1.25 - i * 0.04));
    const y = 800 + Math.sin(t * 6 + i) * 8;
    const s = 70;
    if (x > 760) continue;
    rr(ctx, x - s / 2, y - s / 2 - 120, s, s, 12);
    ctx.fillStyle = gray(GRID[i * 5]);
    ctx.fill();
  }
  // hero
  const hx = lerp(150, 700, go);
  const hy = 800 + Math.abs(Math.sin(t * 7)) * -26;
  face(ctx, hx, hy - 0, 150, { bright: 64, mood: 'smile', look: 1 });
  // T portal
  const pulse = 0.7 + 0.3 * Math.sin(t * 4);
  glow(ctx, NEON.teal, 44, () => {
    rr(ctx, 760, 560, 230, 480, 40);
    ctx.lineWidth = 8; ctx.strokeStyle = NEON.teal; ctx.globalAlpha = pulse; ctx.stroke(); ctx.globalAlpha = 1;
  });
  ctx.fillStyle = 'rgba(77,230,208,0.08)';
  rr(ctx, 760, 560, 230, 480, 40); ctx.fill();
  const k = easeOutBack(clamp(env.cue('commute', 'function') / 0.5));
  text(ctx, 'T', 875, 860, { size: 230 * Math.max(k, 0.01), weight: 800, family: 'display', color: NEON.teal, align: 'center', baseline: 'middle', alpha: clamp(k) });
  label(ctx, 'the function', 875, 1100, { align: 'center', color: NEON.teal, alpha: clamp(k), size: 26 });
}

function shotMain(ctx, t, env) {
  const ph = env.phase('main');
  // graph s = 255 * (r/255)^0.5
  const px = 150, py = 1080, S = 780;
  const X = (r) => px + (r / 255) * S, Y = (s) => py - (s / 255) * S;
  glass(ctx, 90, 300, 900, 840, { accent: 'amber', rim: 0.25 });
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + S, py); ctx.moveTo(px, py); ctx.lineTo(px, py - S); ctx.stroke();
  ctx.setLineDash([10, 12]); ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + S, py - S); ctx.stroke(); ctx.setLineDash([]);
  label(ctx, 'in  r', px + S, py + 46, { align: 'right', size: 26 });
  label(ctx, 'out  s', px + 10, py - S - 18, { size: 26 });
  const cp = clamp(env.cue('main', 'gamma') / 1.2);
  const pts = [];
  for (let i = 0; i <= 40; i++) { const r = (i / 40) * 255; pts.push([X(r), Y(255 * Math.sqrt(r / 255))]); }
  neonPath(ctx, pts, { colour: AMB, width: 9, p: cp });
  if (cp > 0.5) label(ctx, 's = T(r) = √r', X(150), Y(255 * Math.sqrt(150 / 255)) + 90, { color: AMB, size: 30, alpha: clamp((cp - 0.5) * 2) });
  // the dot ride
  const a = clamp(env.cue('main', 'sixty') / 0.3);
  const ride = easeInOut(clamp(env.cue('main', 'becomes') / 0.9));
  const rr0 = 64, ss = 255 * Math.sqrt(64 / 255);
  if (a > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3; ctx.setLineDash([8, 10]);
    ctx.beginPath(); ctx.moveTo(X(rr0), py); ctx.lineTo(X(rr0), lerp(py, Y(ss), ride)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px, Y(ss)); ctx.lineTo(lerp(px, X(rr0), 1 - 0), Y(ss)); ctx.globalAlpha = ride; ctx.stroke(); ctx.globalAlpha = 1; ctx.setLineDash([]);
    glow(ctx, AMB, 30, () => { ctx.beginPath(); ctx.arc(X(rr0), lerp(py, Y(ss), ride), 20, 0, Math.PI * 2); ctx.fillStyle = AMB; ctx.fill(); });
    label(ctx, '64', X(rr0), py + 46, { align: 'center', color: DARK.ink, size: 30 });
    if (ride > 0.8) label(ctx, '128', px - 14, Y(ss) + 10, { align: 'right', color: DARK.ink, size: 30 });
  }
  // the pixel, upper-left of the graph, brightening
  const bright = lerp(64, 128, ride);
  face(ctx, 270, 450, 200, { bright, mood: ride > 0.6 ? 'wow' : 'smile' });
  if (ride > 0.9) {
    glow(ctx, AMB, 40, () => text(ctx, '64 → 128', 700, 470, { size: 80, weight: 800, family: 'mono', color: DARK.ink, align: 'center', alpha: clamp((ride - 0.9) * 10) }));
  }
}

function shotTwist(ctx, t, env) {
  const ph = env.phase('twist');
  const zoomOut = easeOut(clamp(ph.local / 1.2));
  ctx.save();
  camera(ctx, { zoom: lerp(1.0, 0.98, zoomOut), t });
  // each cell has a private arrow to a private output; no lines between cells
  const S = 3, cs = 190, x0 = CX - (S * cs) / 2 - 60, y0 = 360;
  const look = Math.sin(t * 3) ; // eyes dart
  const dartL = clamp(env.cue('twist', 'left') / 0.3), dartR = clamp(env.cue('twist', 'right') / 0.3);
  for (let r = 0; r < S; r++) for (let c = 0; c < S; c++) {
    const mid = r === 1 && c === 1;
    const x = x0 + c * cs, y = y0 + r * cs;
    ctx.save();
    ctx.globalAlpha = 1;
    rr(ctx, x + 8, y + 8, cs - 16, cs - 16, 20);
    ctx.fillStyle = gray(mid ? 64 : GRID[r * 3 + c + 3]);
    ctx.fill();
    ctx.lineWidth = mid ? 6 : 2; ctx.strokeStyle = mid ? AMB : 'rgba(255,255,255,0.2)'; ctx.stroke();
    ctx.restore();
    // private output stub
    const ox = x0 + S * cs + 40 + c * 0, oy = y + cs / 2;
    ctx.strokeStyle = mid ? AMB : 'rgba(255,255,255,0.18)'; ctx.lineWidth = mid ? 6 : 3;
    if (c === S - 1) { ctx.beginPath(); ctx.moveTo(x + cs - 8, oy); ctx.lineTo(ox + 40, oy); ctx.stroke(); }
    if (c === S - 1) {
      rr(ctx, ox + 40, oy - 36, 74, 72, 14); ctx.fillStyle = gray(mid ? 128 : Math.min(255, Math.sqrt(GRID[r * 3 + c + 3] / 255) * 255)); ctx.fill();
    }
  }
  face(ctx, x0 + 1.5 * cs, y0 + 1.5 * cs, cs - 16, { bright: 64, mood: 'hmm', look: dartL > 0 && dartR <= 0 ? -1.4 : dartR > 0 ? 1.4 : look * 0.4 });
  // forbidden lookup lines
  const x = clamp(env.cue('twist', 'never') / 0.5);
  if (x > 0) {
    const cx = x0 + 1.5 * cs, cy = y0 + 1.5 * cs;
    ctx.save(); ctx.globalAlpha = x; ctx.strokeStyle = '#ff3b4e'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const bx = cx + dx * cs * 0.98, by = cy + dy * cs * 0.98;
      ctx.beginPath(); ctx.moveTo(bx - 20, by - 20); ctx.lineTo(bx + 20, by + 20); ctx.moveTo(bx + 20, by - 20); ctx.lineTo(bx - 20, by + 20); ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
  label(ctx, 'noon · the twist', CX, 300, { align: 'center', color: AMB, size: 28, spacing: 8 });
  const k = clamp(env.cue('twist', 'appointments') / 0.4);
  if (k > 0) label(ctx, 'every pixel: its own appointment', CX, 1150, { align: 'center', color: NEON.teal, alpha: k, size: 28, spacing: 3 });
}

function shotAlt(ctx, t, env) {
  const ph = env.phase('alt');
  const px = 150, py = 1040, S = 700;
  const X = (r) => px + (r / 255) * S, Y = (s) => py - (s / 255) * S;
  glass(ctx, 90, 300, 900, 780, { accent: 'rose', rim: 0.3 });
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + S, py); ctx.moveTo(px, py); ctx.lineTo(px, py - S); ctx.stroke();
  const cp = clamp(ph.local / 1.0);
  neonPath(ctx, [[X(0), Y(0)], [X(128), Y(0)], [X(128), Y(255)], [X(255), Y(255)]], { colour: NEON.rose, width: 9, p: cp });
  label(ctx, 'threshold at 128', X(150), Y(255) - 24, { color: NEON.rose, size: 28 });
  const slide = easeInOut(clamp(env.cue('alt', 'black') / 0.8 + 0.0));
  const sx = X(64);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3; ctx.setLineDash([8, 10]);
  ctx.beginPath(); ctx.moveTo(sx, py); ctx.lineTo(sx, Y(0)); ctx.stroke(); ctx.setLineDash([]);
  glow(ctx, NEON.rose, 30, () => { ctx.beginPath(); ctx.arc(sx, Y(0), 20, 0, Math.PI * 2); ctx.fillStyle = NEON.rose; ctx.fill(); });
  const dark = easeOut(clamp(env.cue('alt', 'black') / 0.5));
  face(ctx, 700, 520, 220, { bright: lerp(64, 0, dark), mood: dark > 0.5 ? 'flat' : 'smile', shades: dark > 0.8 });
  label(ctx, 'same rule', CX, 1150, { align: 'center', color: DARK.ink, alpha: clamp(env.cue('alt', 'same') / 0.4), size: 34 });
}

function shotNight(ctx, t, env) {
  const ph = env.phase('night');
  // dim, moonlit journal
  const g = ctx.createRadialGradient(CX, 560, 20, CX, 560, 700);
  g.addColorStop(0, 'rgba(120,130,255,0.18)'); g.addColorStop(1, 'rgba(120,130,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.beginPath(); ctx.arc(860, 300, 70, 0, Math.PI * 2); ctx.fillStyle = '#f3efd9'; ctx.fill();
  ctx.beginPath(); ctx.arc(890, 280, 62, 0, Math.PI * 2); ctx.fillStyle = DARK.bg; ctx.fill();
  glass(ctx, 110, 420, 860, 600, { accent: 'amber', rim: 0.3 });
  label(ctx, 'dear diary,', 160, 500, { color: DARK.dim, size: 30 });
  const l1 = clamp(env.cue('night', 'output') / 1.4);
  text(ctx, 'output = T( my input )', 160, 640, { size: 52, weight: 800, family: 'mono', color: DARK.ink });
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W * l1 * 0 + 160 + 860 * clamp(env.cue('night', 'output') / 1.0 + 0.0), H); ctx.restore();
  const under = clamp(env.cue('night', 'own') / 0.6);
  if (under > 0) { ctx.strokeStyle = AMB; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(400, 665); ctx.lineTo(400 + 300 * under, 665); ctx.stroke(); }
  const l2 = clamp(env.cue('night', 'one') / 0.4);
  if (l2 > 0) {
    text(ctx, '1 pixel in  →  1 pixel out', CX, 880, { size: 54, weight: 800, family: 'display', color: AMB, align: 'center', alpha: l2 });
  }
  face(ctx, CX, 1100, 120, { bright: 128, mood: 'smile', blink: 0.8 });
  label(ctx, 'zzz', CX + 120, 1060, { color: DARK.dim, size: 34, alpha: 0.6 + 0.4 * Math.sin(t * 2) });
}

const SHOTS = { hook: shotHook, morning: shotMorning, commute: shotCommute, main: shotMain, twist: shotTwist, alt: shotAlt, night: shotNight };
const TIMES = { hook: '7:00 AM', morning: '7:02 AM', commute: '8:10 AM', main: '9:00 AM', twist: '12:00 PM', alt: '3:30 PM', night: '11:48 PM' };

export default defineVideo({
  id: 1,
  accent: 'amber',
  backdrop: { style: 'dots', glow: 0.8, glowAt: [W * 0.5, H * 0.3] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 24, colour: AMB, alpha: 0.18, speed: 10, size: 2.5 });
    const key = env.key;
    ctx.save();
    // handheld wobble
    camera(ctx, { rot: Math.sin(t * 0.9) * 0.006, x: CX + Math.sin(t * 0.7) * 5, y: H / 2 + Math.cos(t * 0.8) * 5, t });
    (SHOTS[key] || shotNight)(ctx, t, env);
    ctx.restore();
    hud(ctx, t, TIMES[key] || '', env);
    const ph = env.phase(key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.25) * 0.5, { kind: 'flash', colour: '#ffcf70' });
    vignette(ctx, 0.65);
    grain(ctx, t, 0.05);
  },
});
