// Q137 · "Near trees rush. Far mountains crawl." — format: drone-footage.
// World: an FPV drone camera at dusk. Dark terrain, bright HUD green. The landscape is a real
// pinhole projection (screen x = f·X/Z, ground y = horizon + f·h/Z) flowing forward at 6 m/s,
// and the HUD flow vectors are computed live from the ego-motion equations:
//   translational: u = (f·Tx − x·Tz)/Z, v = (f·Ty − y·Tz)/Z   (scales as 1/Z)
//   rotational (roll): u = y·wz, v = −x·wz                      (no Z anywhere)
// All timings key off env phases/cues, never absolute seconds.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, rng, text, rr, vignette, grain,
} from '../lib/kit.js';

const PP = { x: 540, y: 620 }; // principal point / horizon
const F = 500;                 // focal length, px
const CAMH = 2;                // camera height above ground, m
const TZ = 0.1;                // forward translation per frame, m
const SPEED = 6;               // m/s  (0.1 m/frame at 60 fps)
const VEC = 25;                // HUD vector magnification
const WZ = 0.006;              // roll rate per frame during the rotation demo
const HUD = '#3AFF9C';
const HUD_SOFT = 'rgba(58,255,156,0.40)';
const HUD_FAINT = 'rgba(58,255,156,0.16)';
const AMBER = '#FFC247';
const WHITE = '#EAFFF4';
const MINUS = '\u2212';

const groundY = (Z) => PP.y + (F * CAMH) / Z;
const depthAt = (py) => (py > PP.y + 8 ? clamp((F * CAMH) / (py - PP.y), 4, 4000) : 4000);

// ── deterministic world ──────────────────────────────────────────────────────
const R = rng(137);
const TREES = Array.from({ length: 34 }, () => ({
  X: (R() < 0.5 ? -1 : 1) * (7.5 + R() * 9.5),
  Z0: 5 + R() * 65,
  h: 3 + R() * 3.5,
  lean: (R() - 0.5) * 0.3,
}));
// one hero tree whooshes past the left edge inside the first two seconds
TREES[0] = { X: -9, Z0: 17, h: 5.5, lean: 0.1 };

const LAYERS = [
  { Z0: 2600, col: '#0E1D17', rim: 'rgba(140,220,180,0.20)', hMax: 430, n: 15, seed: 11 },
  { Z0: 1900, col: '#0A1511', rim: 'rgba(140,220,180,0.15)', hMax: 300, n: 13, seed: 22 },
  { Z0: 1400, col: '#070F0C', rim: 'rgba(140,220,180,0.10)', hMax: 210, n: 11, seed: 33 },
].map((L) => {
  const r = rng(L.seed);
  const peaks = [];
  for (let i = 0; i < L.n; i++) {
    peaks.push({ X: -3200 + (6400 * i) / (L.n - 1) + (r() - 0.5) * 260, h: L.hMax * (0.35 + r() * 0.65) });
  }
  return { ...L, peaks };
});

const STARS = (() => {
  const r = rng(77);
  return Array.from({ length: 90 }, () => ({ x: r() * W, y: r() * 560, s: 1 + r() * 2, ph: r() * 6.28 }));
})();

const treeZ = (tr, t) => {
  const span = 65;
  let z = tr.Z0 - SPEED * t;
  z = (((z - 5) % span) + span) % span + 5;
  return z;
};

// ── small helpers ────────────────────────────────────────────────────────────
function hudText(ctx, str, x, y, o = {}) {
  const { size = 36, col = HUD, align = 'left', alpha = 1, weight = 700, blur = 10 } = o;
  if (alpha <= 0) return;
  ctx.save();
  ctx.shadowColor = col;
  ctx.shadowBlur = blur;
  text(ctx, str, x, y, { size, family: 'mono', weight, color: col, align, alpha });
  ctx.restore();
}

function hudArrow(ctx, x0, y0, x1, y1, col, w = 4, alpha = 1, head = 15) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 3 || alpha <= 0) return;
  const a = Math.atan2(dy, dx);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1 - (dx / len) * head * 0.85, y1 - (dy / len) * head * 0.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - Math.cos(a - 0.42) * head, y1 - Math.sin(a - 0.42) * head);
  ctx.lineTo(x1 - Math.cos(a + 0.42) * head, y1 - Math.sin(a + 0.42) * head);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function bracket(ctx, x, y, w, h, len, col, alpha) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = col;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y + len); ctx.lineTo(x, y); ctx.lineTo(x + len, y);
  ctx.moveTo(x + w - len, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + len);
  ctx.moveTo(x + w, y + h - len); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - len, y + h);
  ctx.moveTo(x + len, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - len);
  ctx.stroke();
  ctx.restore();
}

// ── flow field (the maths, live) ─────────────────────────────────────────────
// mode: 'trans' | 'rot' | 'both'
function flowAt(ox, oy, py, mode) {
  let u = 0;
  let v = 0;
  if (mode !== 'rot') {
    const Z = depthAt(py);
    u += -ox * TZ / Z; // Tx = Ty = 0
    v += -oy * TZ / Z;
  }
  if (mode !== 'trans') {
    u += oy * WZ;      // pure roll wz: u = y·wz, v = −x·wz — no Z anywhere
    v += -ox * WZ;
  }
  return [u, v];
}

const FIELD_X = [120, 240, 360, 480, 600, 720, 840, 960];
const FIELD_Y = [220, 340, 460, 580, 700, 820, 940, 1060];

function modeAt(env) {
  if (env.is('rotation')) return 'rot';
  if (env.is('total')) return 'both';
  return 'trans';
}
function fieldAlpha(env) {
  if (env.is('hook')) return 0.95;
  if (env.is('lock')) return 0.22;
  if (env.is('rotation')) return 0.8;
  return 0.55;
}

function drawField(ctx, env) {
  const mode = modeAt(env);
  const alpha = fieldAlpha(env);
  const pulse = 0.75 + 0.25 * Math.sin(env.t * 3.1);
  for (const py of FIELD_Y) {
    for (const px of FIELD_X) {
      const ox = px - PP.x;
      const oy = py - PP.y;
      if (Math.hypot(ox, oy) < 70) continue;
      const [u, v] = flowAt(ox, oy, py, mode);
      let dx = u * VEC;
      let dy = v * VEC;
      const len = Math.hypot(dx, dy);
      const maxLen = 240;
      if (len > maxLen) { dx *= maxLen / len; dy *= maxLen / len; }
      if (len < 4) continue;
      const col = mode === 'rot' ? AMBER : HUD;
      hudArrow(ctx, px, py, px + dx, py + dy, col, 3.5, alpha * pulse * clamp(len / 30, 0.25, 1), 13);
    }
  }
}

// ── landscape ────────────────────────────────────────────────────────────────
function drawSky(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, PP.y + 40);
  g.addColorStop(0, '#03050A');
  g.addColorStop(0.7, '#071009');
  g.addColorStop(1, '#0C1A12');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, PP.y + 40);
  for (const s of STARS) {
    ctx.fillStyle = `rgba(200,255,225,${0.10 + 0.16 * (0.5 + 0.5 * Math.sin(t * 1.4 + s.ph))})`;
    ctx.fillRect(s.x, s.y, s.s, s.s);
  }
  const hg = ctx.createRadialGradient(PP.x, PP.y, 10, PP.x, PP.y, 620);
  hg.addColorStop(0, 'rgba(58,255,156,0.10)');
  hg.addColorStop(1, 'rgba(58,255,156,0)');
  ctx.fillStyle = hg;
  ctx.fillRect(0, PP.y - 620, W, 1240);
}

function drawMountains(ctx, t) {
  for (const L of LAYERS) {
    const Z = Math.max(700, L.Z0 - SPEED * t);
    ctx.beginPath();
    ctx.moveTo(-80, PP.y + 6);
    for (const p of L.peaks) {
      const sx = PP.x + (F * p.X) / Z;
      const sy = PP.y - (F * p.h) / Z;
      ctx.lineTo(sx, sy);
    }
    ctx.lineTo(W + 80, PP.y + 6);
    ctx.closePath();
    ctx.fillStyle = L.col;
    ctx.fill();
    ctx.strokeStyle = L.rim;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
}

function drawGround(ctx, t) {
  const g = ctx.createLinearGradient(0, PP.y, 0, H);
  g.addColorStop(0, '#0B1510');
  g.addColorStop(0.25, '#070D0A');
  g.addColorStop(1, '#030504');
  ctx.fillStyle = g;
  ctx.fillRect(0, PP.y, W, H - PP.y);
  // fog bands just under the horizon
  for (let i = 0; i < 4; i++) {
    const y = PP.y + 6 + i * 22;
    ctx.fillStyle = `rgba(120,200,160,${0.045 - i * 0.009})`;
    ctx.fillRect(0, y, W, 14);
  }
  // HUD terrain grid: world-Z lines sweep down with true 1/Z parallax
  ctx.save();
  ctx.strokeStyle = HUD;
  ctx.lineWidth = 2;
  let prevY = PP.y;
  for (let Zw = 4; Zw <= 404; Zw += 4) {
    let Z = Zw - SPEED * t;
    while (Z < 4) Z += 400;
    const y = groundY(Z);
    if (y - prevY < 4) continue;
    prevY = y;
    const a = clamp((Z - 4) / 6) * clamp((404 - Z) / 60) * 0.13;
    if (a <= 0.004) continue;
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // constant-X rays (static: camera travels along its own axis)
  ctx.globalAlpha = 0.05;
  for (let Xw = -0.8; Xw <= 0.81; Xw += 0.1) {
    ctx.beginPath();
    ctx.moveTo(PP.x, PP.y);
    ctx.lineTo(PP.x + 650 * Xw * 2, H);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTrees(ctx, t) {
  const list = TREES.map((tr) => ({ tr, Z: treeZ(tr, t) }))
    .filter(({ Z }) => Z < 90)
    .sort((a, b) => b.Z - a.Z);
  for (const { tr, Z } of list) {
    const bx = PP.x + (F * tr.X) / Z;
    const by = groundY(Z);
    const hpx = (F * tr.h) / Z;
    if (hpx < 6) continue;
    const wpx = hpx * 0.42;
    if (bx + wpx < -60 || bx - wpx > W + 60) continue;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(tr.lean * 0.12);
    ctx.fillStyle = '#030806';
    // trunk
    ctx.fillRect(-wpx * 0.09, -hpx * 0.42, wpx * 0.18, hpx * 0.42);
    // canopy: three stacked blobs
    for (let i = 0; i < 3; i++) {
      const cy = -hpx * (0.42 + i * 0.24);
      const cw = wpx * (1 - i * 0.22);
      ctx.beginPath();
      ctx.ellipse(0, cy, cw * 0.5, hpx * 0.17, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // faint rim light on the canopy edge
    ctx.strokeStyle = 'rgba(120,220,170,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -hpx * 0.9, wpx * 0.28, hpx * 0.14, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ctx.restore();
  }
}

function tiltAt(env) {
  if (env.reached('lock')) return 0;
  const rot = env.phase('rotation');
  const tot = env.phase('total');
  if (env.reached('total')) return 0.17 * (1 - easeInOut(clamp(tot.local / (tot.dur * 0.75))));
  if (env.reached('rotation')) {
    return 0.17 * easeInOut(clamp(rot.local / (rot.dur * 0.55))) + 0.012 * Math.sin(rot.local * 2.1);
  }
  return 0;
}

function drawLandscape(ctx, t, env) {
  const tilt = tiltAt(env);
  const shakeX = Math.sin(t * 13.1) * 1.6 + Math.sin(t * 7.3) * 1.1;
  const shakeY = Math.cos(t * 11.7) * 1.4;
  ctx.save();
  ctx.translate(PP.x + shakeX, PP.y + shakeY);
  ctx.rotate(tilt);
  ctx.translate(-PP.x, -PP.y);
  drawSky(ctx, t);
  drawMountains(ctx, t);
  drawGround(ctx, t);
  drawTrees(ctx, t);
  ctx.restore();
}

// ── HUD chrome ───────────────────────────────────────────────────────────────
function drawHudFrame(ctx, env) {
  bracket(ctx, 36, 116, W - 72, 1048, 64, HUD, 0.4);
  // telemetry refreshes (counts in) during the rig beat, holds full otherwise
  const rigP = env.is('rig') ? easeOut(clamp(env.phase('rig').local / 1.4)) : 1;
  const alt = (12 * rigP).toFixed(1);
  const spd = (6 * rigP).toFixed(1);
  const fTxt = rigP >= 1 ? '500' : String(Math.round(500 * rigP));
  // top-left block
  const blink = 0.55 + 0.45 * Math.sin(env.t * 4.2);
  ctx.save();
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#FF4D6A';
  ctx.beginPath();
  ctx.arc(80, 158, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  hudText(ctx, 'REC', 104, 170, { size: 36 });
  hudText(ctx, 'FPV-01', 190, 170, { size: 36, col: HUD_SOFT });
  hudText(ctx, `ALT ${alt} m`, 64, 228, { size: 36, col: HUD_SOFT });
  hudText(ctx, `SPD ${spd} m/s`, 64, 286, { size: 36, col: HUD_SOFT });
  // top-right block
  hudText(ctx, `f = ${fTxt} px`, W - 64, 170, { size: 36, align: 'right' });
  hudText(ctx, 'TZ = 0.1 m', W - 64, 228, { size: 36, align: 'right', col: HUD_SOFT });
  hudText(ctx, 'VEC x25', W - 64, 286, { size: 36, align: 'right', col: HUD_SOFT });
  // filter readout
  const mode = modeAt(env);
  const filter = mode === 'rot' ? 'FILTER: ROT ONLY' : mode === 'both' ? 'FILTER: TRANS + ROT' : 'FILTER: TRANS';
  hudText(ctx, filter, 64, 344, { size: 36, col: mode === 'trans' ? HUD_SOFT : AMBER });
  // crosshair at the principal point
  const cp = 0.6 + 0.4 * Math.sin(env.t * 2.6);
  ctx.save();
  ctx.globalAlpha = 0.5 + 0.3 * cp;
  ctx.strokeStyle = HUD;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(PP.x, PP.y, 24, 0, Math.PI * 2);
  ctx.moveTo(PP.x - 44, PP.y); ctx.lineTo(PP.x - 12, PP.y);
  ctx.moveTo(PP.x + 12, PP.y); ctx.lineTo(PP.x + 44, PP.y);
  ctx.moveTo(PP.x, PP.y - 44); ctx.lineTo(PP.x, PP.y - 12);
  ctx.moveTo(PP.x, PP.y + 12); ctx.lineTo(PP.x, PP.y + 44);
  ctx.stroke();
  ctx.restore();
}

function drawDepthLadder(ctx, env, alpha) {
  if (alpha <= 0) return;
  const x = 1004;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = HUD_SOFT;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x, groundY(50) - 8);
  ctx.lineTo(x, groundY(5) + 8);
  ctx.stroke();
  for (const Z of [5, 10, 20, 50]) {
    const y = groundY(Z);
    ctx.beginPath();
    ctx.moveTo(x - 12, y);
    ctx.lineTo(x + 12, y);
    ctx.stroke();
    hudText(ctx, `Z ${Z}`, x - 22, y + 12, { size: 36, align: 'right', col: HUD_SOFT, alpha });
  }
  ctx.restore();
}

// ── beat overlays ────────────────────────────────────────────────────────────
function drawEquationStrip(ctx, env) {
  const k = env.key;
  const y1 = 1052;
  const y2 = 1112;
  if (k === 'equation' || k === 'formula' || k === 'example' || k === 'focus' || k === 'half') {
    const p1 = k === 'equation' ? clamp(env.phase('equation').local / 1.1) : 1;
    const s1 = 'u = (f Tx \u2212 x Tz) / Z';
    hudText(ctx, s1.slice(0, Math.round(s1.length * p1)), W / 2, y1, { size: 44, align: 'center' });
    if (k !== 'equation') {
      const p2 = k === 'formula' ? clamp(env.phase('formula').local / 1.1) : 1;
      const s2 = 'v = (f Ty \u2212 y Tz) / Z';
      hudText(ctx, s2.slice(0, Math.round(s2.length * p2)), W / 2, y2, { size: 44, align: 'center' });
    }
    if (k === 'formula') {
      const p = easeOut(clamp((env.phase('formula').local - 1.4) / 0.6));
      hudText(ctx, 'SMALL Z = BIG FLOW', W / 2, 1160 - 8, { size: 40, align: 'center', col: AMBER, alpha: p });
    }
  }
  if (k === 'rotation') {
    const p = easeOut(clamp(env.phase('rotation').local / 0.8));
    hudText(ctx, 'u = y wz   v = \u2212x wz', W / 2, y1, { size: 44, align: 'center', col: AMBER, alpha: p });
    hudText(ctx, 'NO Z ANYWHERE', W / 2, y2, { size: 40, align: 'center', col: AMBER, alpha: p });
  }
  if (k === 'total') {
    const p = easeOut(clamp(env.phase('total').local / 0.8));
    hudText(ctx, 'flow = translational + rotational', W / 2, y1, { size: 44, align: 'center', alpha: p });
    hudText(ctx, 'ADD THEM PER PIXEL', W / 2, y2, { size: 40, align: 'center', col: HUD_SOFT, alpha: p });
  }
}

function drawExampleOverlay(ctx, env) {
  const k = env.key;
  const px = PP.x + 100;
  const py = PP.y + 50; // pixel offset (100, 50)
  if (k === 'example') {
    const p = easeOut(clamp(env.phase('example').local / 0.5));
    // dashed ray from the principal point through the pixel
    ctx.save();
    ctx.globalAlpha = 0.5 * p;
    ctx.strokeStyle = HUD;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(PP.x, PP.y);
    ctx.lineTo(px + 130, py + 65);
    ctx.stroke();
    ctx.restore();
    // the scene point at Z = 5 m
    ctx.save();
    ctx.globalAlpha = p;
    ctx.fillStyle = WHITE;
    ctx.shadowColor = HUD;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(px, py, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // magnified flow vector: u = −2, v = −1 (shown x30)
    const ap = easeOut(clamp((env.phase('example').local - 0.7) / 0.5));
    hudArrow(ctx, px, py, px - 2 * 30 * ap, py - 1 * 30 * ap, HUD, 6, ap, 20);
    const lp = easeOut(clamp((env.phase('example').local - 1.0) / 0.5));
    hudText(ctx, 'Z = 5 m', 720, 560, { size: 40, alpha: lp });
    hudText(ctx, 'u = \u22122 px', 720, 616, { size: 40, alpha: lp });
    hudText(ctx, 'v = \u22121 px', 720, 672, { size: 40, alpha: lp });
    hudText(ctx, 'VECTOR x30', 720, 728, { size: 36, col: HUD_SOFT, alpha: lp });
  }
  if (k === 'half') {
    const p = easeOut(clamp(env.phase('half').local / 0.5));
    // same pixel, two depths: filled dot (Z=5) inside a ring (Z=10)
    ctx.save();
    ctx.globalAlpha = p;
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 4;
    ctx.shadowColor = AMBER;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(px, py, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = WHITE;
    ctx.shadowColor = HUD;
    ctx.beginPath();
    ctx.arc(px, py, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    const ap = easeOut(clamp((env.phase('half').local - 0.6) / 0.5));
    hudArrow(ctx, px, py, px - 2 * 30 * ap, py - 1 * 30 * ap, HUD, 6, ap, 20);       // Z=5: u −2, v −1
    hudArrow(ctx, px, py, px - 1 * 30 * ap, py - 0.5 * 30 * ap, AMBER, 6, ap, 20);   // Z=10: u −1, v −0.5
    const lp = easeOut(clamp((env.phase('half').local - 0.9) / 0.5));
    hudText(ctx, 'SAME PIXEL', 64, 540, { size: 36, col: HUD_SOFT, alpha: lp });
    hudText(ctx, 'Z = 5 m:  u \u22122, v \u22121', 64, 596, { size: 38, alpha: lp });
    hudText(ctx, 'Z = 10 m: u \u22121, v \u22120.5', 64, 650, { size: 38, col: AMBER, alpha: lp });
    hudText(ctx, 'EXACTLY HALF', 64, 716, { size: 44, col: WHITE, alpha: lp });
  }
  if (k === 'focus') {
    const p = easeOut(clamp(env.phase('focus').local / 0.6));
    const ring = (env.phase('focus').local * 0.9) % 1;
    ctx.save();
    ctx.globalAlpha = (1 - ring) * 0.5 * p;
    ctx.strokeStyle = HUD;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(PP.x, PP.y, 30 + ring * 150, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    hudText(ctx, 'FOCUS OF EXPANSION', PP.x, PP.y - 92, { size: 44, align: 'center', alpha: p });
    hudText(ctx, 'ALL FLOW POINTS HERE', PP.x, PP.y + 108, { size: 36, align: 'center', col: HUD_SOFT, alpha: p });
  }
  if (k === 'rotation') {
    const p = easeOut(clamp((env.phase('rotation').local - 0.8) / 0.6));
    if (p <= 0) return;
    // two points at the SAME radius from the principal point: one near (ground), one far (sky)
    const r = 300;
    const near = { x: PP.x - r * 0.707, y: PP.y + r * 0.707, label: 'Z \u2248 5 m', above: true };
    const far = { x: PP.x + r * 0.707, y: PP.y - r * 0.707, label: 'Z = FAR', above: false };
    for (const pt of [near, far]) {
      const ox = pt.x - PP.x;
      const oy = pt.y - PP.y;
      const u = oy * WZ * VEC;
      const v = -ox * WZ * VEC;
      ctx.save();
      ctx.globalAlpha = p;
      ctx.fillStyle = AMBER;
      ctx.shadowColor = AMBER;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      hudArrow(ctx, pt.x, pt.y, pt.x + u * p, pt.y + v * p, AMBER, 6, p, 20);
      hudText(ctx, pt.label, pt.x, pt.y + (pt.above ? -46 : 60), { size: 38, align: 'center', col: AMBER, alpha: p });
    }
    hudText(ctx, 'SAME RADIUS = SAME FLOW', PP.x, 920, { size: 40, align: 'center', col: WHITE, alpha: p });
    hudText(ctx, 'DEPTH CANNOT CHANGE THIS', PP.x, 972, { size: 40, align: 'center', col: AMBER, alpha: p });
  }
}

function drawLock(ctx, env) {
  if (!env.is('lock')) return;
  const p = easeOut(clamp(env.phase('lock').local / 0.7));
  ctx.save();
  ctx.globalAlpha = 0.72 * p;
  ctx.fillStyle = '#02060A';
  rr(ctx, 90, 830, W - 180, 260, 28);
  ctx.fill();
  ctx.strokeStyle = HUD_FAINT;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
  hudText(ctx, 'TRANSLATION DIVIDES BY Z.', W / 2, 918, { size: 54, align: 'center', alpha: p, blur: 16 });
  hudText(ctx, 'ROTATION IGNORES IT.', W / 2, 992, { size: 54, align: 'center', col: AMBER, alpha: p, blur: 16 });
  hudText(ctx, 'THAT IS HOW ONE CAMERA READS DEPTH', W / 2, 1058, { size: 36, align: 'center', col: HUD_SOFT, alpha: p });
}

function drawHookTag(ctx, env) {
  if (!env.is('hook')) return;
  const p = easeOut(clamp(env.phase('hook').local / 0.5));
  hudText(ctx, 'EGO-MOTION FLOW · LIVE', W / 2, 1000, { size: 44, align: 'center', alpha: p });
  hudText(ctx, 'ONE CAMERA · TWO KINDS OF MOTION', W / 2, 1056, { size: 36, align: 'center', col: HUD_SOFT, alpha: p });
}

// ── scene ────────────────────────────────────────────────────────────────────
export default defineVideo({
  id: 137,
  backdrop: false,
  draw(ctx, t, env) {
    // full-bleed dark base (keeps the caption and meta bands calm)
    ctx.fillStyle = '#030504';
    ctx.fillRect(0, 0, W, H);
    drawLandscape(ctx, t, env);
    drawField(ctx, env);
    drawHudFrame(ctx, env);
    const ladderA = env.is('formula') || env.is('half') ? 1 : 0;
    drawDepthLadder(ctx, env, ladderA);
    drawEquationStrip(ctx, env);
    drawExampleOverlay(ctx, env);
    drawHookTag(ctx, env);
    drawLock(ctx, env);
    vignette(ctx, 0.5);
    grain(ctx, t, 0.03);
  },
});
