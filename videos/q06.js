// Q06 · The open half-space trap — format: cold-open (red-alert HUD, rewind, replay).
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut, rng,
  bigType, label, glass, glow, neonPath, particles, camera, grain, vignette, transition, counter, rr, text, spotlight,
} from '../lib/kit.js';

const RED = NEON.rose;
const POS = NEON.teal;
const NEG = NEON.violet;
const STR = NEON.amber;
const CX = W / 2;

// ── world: a 2-D feature plane, y down. Positive cloud up-right, negative down-left. ──
const PANEL = { x: 70, y: 240, w: 940, h: 890 };
const OY = PANEL.y + PANEL.h / 2;
const gauss = (r) => (r() + r() + r() + r() - 2) * 0.5;
function cloud(seed, cx, cy, n) {
  const r = rng(seed);
  return Array.from({ length: n }, () => [cx + gauss(r) * 0.3, cy + gauss(r) * 0.3]);
}
const POS_PTS = cloud(7, 0.27, -0.22, 34);
const NEG_PTS = cloud(11, -0.27, 0.22, 34);
const dv = [0.54, -0.44];
const dl = Math.hypot(dv[0], dv[1]);
const N0 = [dv[0] / dl, dv[1] / dl];
const STRANGERS = (() => {
  const r = rng(23);
  const out = [];
  while (out.length < 50) {
    const a = r() * Math.PI * 2;
    const d = 0.55 + r() * 0.8;
    const p = [Math.cos(a) * d, Math.sin(a) * d];
    const s = p[0] * N0[0] + p[1] * N0[1];
    const needPos = out.length < 48;
    if (needPos ? s > 0.22 : s < -0.45) out.push(p);
  }
  // shuffle so the two negatives sit mid-way through the reveal order
  const a = out.splice(48, 1)[0]; out.splice(11, 0, a);
  const b = out.splice(49, 1)[0]; out.splice(33, 0, b);
  return out;
})();
const STRANGER_NEG = STRANGERS.map((p) => p[0] * N0[0] + p[1] * N0[1] < 0);

const sx = (x, sc) => CX + x * sc;
const sy = (y, sc) => OY + y * sc;

function leaf(ctx, x, y, r, fill, rot = 0, alpha = 1, stroke = 'rgba(255,255,255,0.35)') {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(-r * 1.2, 0);
  ctx.quadraticCurveTo(0, -r * 1.1, r * 1.2, 0);
  ctx.quadraticCurveTo(0, r * 1.1, -r * 1.2, 0);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = stroke;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-r * 1.2, 0);
  ctx.lineTo(r * 0.9, 0);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.stroke();
  ctx.restore();
}

/** The feature plane. o: sc, ang/off (boundary), line (0..1 draw), shade (0..1), clouds (0..1), extra(ctx,sc). */
function plane(ctx, t, o) {
  const { sc = 1000, ang = 0, off = 0, line = 1, shade = 0, shadeNeg = 0, clouds = 1, dim = 1 } = o;
  ctx.save();
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 36);
  ctx.fillStyle = 'rgba(9,10,16,0.85)';
  ctx.fill();
  ctx.clip();
  // grid
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1.5;
  const step = sc * 0.25;
  for (let gx = CX - Math.ceil(PANEL.w / 2 / step) * step; gx < PANEL.x + PANEL.w; gx += step) { ctx.beginPath(); ctx.moveTo(gx, PANEL.y); ctx.lineTo(gx, PANEL.y + PANEL.h); ctx.stroke(); }
  for (let gy = OY - Math.ceil(PANEL.h / 2 / step) * step; gy < PANEL.y + PANEL.h; gy += step) { ctx.beginPath(); ctx.moveTo(PANEL.x, gy); ctx.lineTo(PANEL.x + PANEL.w, gy); ctx.stroke(); }
  // rotated normal
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const n = [N0[0] * ca - N0[1] * sa, N0[0] * sa + N0[1] * ca];
  const tn = [-n[1], n[0]];
  const ox = CX + n[0] * off * sc, oy = OY + n[1] * off * sc;
  const L = 4000;
  if (shade > 0 || shadeNeg > 0) {
    for (const [sgn, colr, k] of [[1, POS, shade], [-1, NEG, shadeNeg]]) {
      if (k <= 0) continue;
      const far = 1400 * sgn;
      const g = ctx.createLinearGradient(ox, oy, ox + n[0] * far, oy + n[1] * far);
      g.addColorStop(0, colr + '10');
      g.addColorStop(1, colr + Math.round(120 * k).toString(16).padStart(2, '0'));
      ctx.globalAlpha = k;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(ox - tn[0] * L, oy - tn[1] * L);
      ctx.lineTo(ox + tn[0] * L, oy + tn[1] * L);
      ctx.lineTo(ox + tn[0] * L + n[0] * L * sgn, oy + tn[1] * L + n[1] * L * sgn);
      ctx.lineTo(ox - tn[0] * L + n[0] * L * sgn, oy - tn[1] * L + n[1] * L * sgn);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  if (clouds > 0) {
    POS_PTS.forEach(([x, y], i) => {
      const k = easeOutBack(clamp(clouds * 1.6 - (i / POS_PTS.length) * 0.6));
      if (k > 0) leaf(ctx, sx(x, sc), sy(y, sc), 9 * Math.min(1, sc / 700 + 0.35) * k, POS, i * 1.7, dim);
    });
    NEG_PTS.forEach(([x, y], i) => {
      const k = easeOutBack(clamp(clouds * 1.6 - (i / NEG_PTS.length) * 0.6 - 0.15));
      if (k > 0) leaf(ctx, sx(x, sc), sy(y, sc), 9 * Math.min(1, sc / 700 + 0.35) * k, NEG, i * 2.3 + 1, dim);
    });
  }
  if (line > 0) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.shadowColor = '#fff';
    ctx.shadowBlur = 24;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(ox - tn[0] * L * line, oy - tn[1] * L * line);
    ctx.lineTo(ox + tn[0] * L * line, oy + tn[1] * L * line);
    ctx.stroke();
    ctx.restore();
  }
  if (o.extra) o.extra(ctx, sc, { n, tn, ox, oy });
  ctx.restore();
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 36);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function hud(ctx, t, env) {
  const blink = Math.sin(t * 7) > 0;
  const k = env.key;
  const incident = ['impact', 'aced', 'replay', 'reject', 'fix', 'rule', 'frozen'].includes(k);
  let clock = 'T+00:00:00';
  let tag = 'INCIDENT';
  if (k === 'impact' || k === 'aced') { const s = Math.floor(env.t % 60); clock = `T+00:00:${String(s).padStart(2, '0')}`; }
  if (k === 'rewind') {
    const p = easeInOut(clamp(env.phase('rewind').local / 1.3));
    const sec = Math.floor(p * 43200);
    clock = `T−${String(Math.floor(sec / 3600)).padStart(2, '0')}:${String(Math.floor(sec / 60) % 60).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
    tag = '◄◄ REWIND';
  }
  if (env.reached('setup') && !env.reached('frozen')) {
    const sp = env.span('setup', 'land');
    const rem = Math.floor(43200 * Math.pow(1 - sp.p, 2));
    clock = `T−${String(Math.floor(rem / 3600)).padStart(2, '0')}:${String(Math.floor(rem / 60) % 60).padStart(2, '0')}:${String(rem % 60).padStart(2, '0')}`;
    tag = 'BEFORE';
  }
  if (k === 'frozen') { clock = 'T−00:00:00'; tag = 'TEST TIME'; }
  if (k === 'replay') tag = 'REPLAY';
  if (k === 'title') return;
  const col = incident && k !== 'replay' ? RED : k === 'rewind' ? NEON.sky : NEON.amber;
  if (incident && blink) glow(ctx, RED, 14, () => { ctx.beginPath(); ctx.arc(94, 142, 11, 0, 7); ctx.fillStyle = RED; ctx.fill(); });
  label(ctx, incident ? 'ALERT' : 'LOG', 122, 152, { color: RED, size: 28 });
  glow(ctx, col, 14, () => text(ctx, clock, W - 72, 154, { size: 46, weight: 700, family: 'mono', color: col, align: 'right' }));
  label(ctx, tag, W - 72, 190, { color: DARK.dim, size: 22, align: 'right', spacing: 5 });
  // corner brackets
  ctx.save();
  ctx.strokeStyle = withA(col, 0.5);
  ctx.lineWidth = 4;
  const m = 40, l = 60;
  for (const [x, y, dx, dy] of [[m, m + 40, 1, 1], [W - m, m + 40, -1, 1]]) {
    ctx.beginPath(); ctx.moveTo(x, y + dy * l); ctx.lineTo(x, y); ctx.lineTo(x + dx * l, y); ctx.stroke();
  }
  ctx.restore();
}
const withA = (hex, a) => hex + Math.round(a * 255).toString(16).padStart(2, '0');

function glassPanelLabel(ctx, str, x, y, colr, a = 1) { label(ctx, str, x, y, { color: colr, size: 26, alpha: a }); }

// ── shots ────────────────────────────────────────────────────────────────────
function shotImpact(ctx, t, env) {
  const ph = env.phase('impact');
  const l = ph.local;
  ctx.save();
  camera(ctx, { zoom: lerp(1.12, 1, easeOut(clamp(l / 1.2))), shake: l < 0.5 ? 14 * (1 - l / 0.5) : 0, t });
  const n = Math.round(clamp((l - 0.9) / 1.4) * 48);
  glow(ctx, RED, 50, () => text(ctx, `${n}`, CX - 70, 480, { size: 330, weight: 800, family: 'display', color: DARK.ink, align: 'right', letterSpacing: -10 }));
  text(ctx, '/ 50', CX - 40, 480, { size: 150, weight: 800, family: 'display', color: DARK.dim, align: 'left' });
  label(ctx, 'unseen leaf species · flagged positive', CX, 560, { align: 'center', color: RED, size: 28 });
  const s = 92, x0 = CX - 4.5 * s, y0 = 640;
  for (let i = 0; i < 50; i++) {
    const c = i % 10, r = Math.floor(i / 10);
    const appear = easeOutBack(clamp((l - 0.15 - i * 0.012) / 0.35));
    const flipAt = 0.9 + (i / 50) * 1.4;
    const flipped = l > flipAt && !STRANGER_NEG[i];
    const pulse = flipped ? 1 + 0.18 * Math.max(0, 1 - (l - flipAt) * 4) : 1;
    if (appear > 0) leaf(ctx, x0 + c * s + s / 2, y0 + r * s + s / 2, 25 * appear * pulse, flipped ? RED : 'rgba(255,255,255,0.22)', (i * 0.9) % 6, 1);
  }
  ctx.restore();
  ctx.save();
  ctx.fillStyle = RED;
  ctx.globalAlpha = (0.10 + 0.08 * Math.sin(t * 9)) * clamp(l / 0.4);
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function shotAced(ctx, t, env) {
  const ph = env.phase('aced');
  const l = ph.local;
  glass(ctx, 90, 300, W - 180, 330, { accent: 'teal', rim: 0.6 });
  label(ctx, 'closed-world accuracy', 140, 370, { color: POS, size: 30 });
  const fill = easeOut(clamp(l / 1.4));
  rr(ctx, 140, 430, W - 280, 70, 20);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fill();
  glow(ctx, POS, 26, () => { rr(ctx, 140, 430, (W - 280) * 0.97 * fill, 70, 20); ctx.fillStyle = POS; ctx.fill(); });
  text(ctx, 'NEAR-PERFECT', CX, 580, { size: 64, weight: 800, family: 'display', color: DARK.ink, align: 'center', alpha: clamp(fill * 1.4 - 0.3) });
  const lock = easeOutBack(clamp(env.cue('aced', 'touched') / 0.5));
  glass(ctx, 90, 720, W - 180, 400, { accent: 'rose', rim: 0.6 });
  label(ctx, 'weights', 140, 790, { color: RED, size: 30 });
  const ws = ['0.82', '−1.31', '0.07', '2.40', '−0.55', '1.12', '−0.93', '0.36'];
  ws.forEach((v, i) => text(ctx, v, 140 + (i % 4) * 215, 880 + Math.floor(i / 4) * 90, { size: 54, weight: 700, family: 'mono', color: DARK.ink, alpha: 0.85 }));
  if (lock > 0) {
    ctx.save();
    ctx.translate(W - 230, 1040);
    ctx.rotate(-0.12);
    ctx.scale(lock, lock);
    glow(ctx, RED, 30, () => {
      rr(ctx, -190, -48, 380, 96, 14);
      ctx.strokeStyle = RED; ctx.lineWidth = 8; ctx.stroke();
      text(ctx, 'FROZEN', 0, 24, { size: 70, weight: 800, family: 'display', color: RED, align: 'center', letterSpacing: 6 });
    });
    ctx.restore();
  }
}

function shotTitle(ctx, t, env) {
  const l = env.phase('title').local;
  spotlight(ctx, CX, 800, 760, 0.35);
  // giant half-plane glyph
  ctx.save();
  ctx.globalAlpha = 0.55 * clamp(l * 2);
  ctx.translate(CX, 820);
  ctx.rotate(-0.7);
  const g = ctx.createLinearGradient(0, 0, 0, -700);
  g.addColorStop(0, POS + '00'); g.addColorStop(1, POS + '55');
  ctx.fillStyle = g;
  ctx.fillRect(-900, -900, 1800, 900);
  glow(ctx, '#fff', 22, () => { ctx.fillStyle = '#fff'; ctx.fillRect(-900, -4, 1800, 8); });
  ctx.restore();
  const lines = ['THE OPEN', 'HALF-SPACE', 'TRAP'];
  lines.forEach((s, i) => {
    const p = clamp((l - i * 0.18) / 0.35);
    bigType(ctx, s, CX, 640 + i * 190, { size: i === 1 ? 150 : 170, p, mode: 'scale', glowColor: i === 2 ? RED : POS, glowBlur: 30, color: i === 2 ? RED : DARK.ink });
  });
  label(ctx, 'a cold open', CX, 420, { align: 'center', color: DARK.dim, spacing: 12, alpha: clamp(l * 2) });
}

function shotRewind(ctx, t, env) {
  const l = env.phase('rewind').local;
  const r = rng(Math.floor(t * 24));
  // VHS tracking bands
  for (let i = 0; i < 9; i++) {
    const y = ((r() * H) + t * 400 * (i % 2 ? 1 : -1) + H) % H;
    ctx.fillStyle = `rgba(92,214,255,${0.04 + r() * 0.07})`;
    ctx.fillRect(0, y, W, 10 + r() * 60);
  }
  ctx.save();
  ctx.globalAlpha = 0.5;
  const p = easeInOut(clamp(l / 1.3));
  plane(ctx, t, { sc: 1000, ang: lerp(0, 1.1, 1 - p), off: lerp(0, 0.35, 1 - p), clouds: p, dim: 0.6, line: 1 });
  ctx.restore();
  glow(ctx, NEON.sky, 24, () => bigType(ctx, 'TWELVE HOURS EARLIER', CX, 1030, { size: 78, p: clamp(l / 0.6), mode: 'rise', color: NEON.sky, glowColor: NEON.sky }));
  // rewind arrows
  const k = (t * 3) % 1;
  for (let i = 0; i < 3; i++) {
    const x = CX + 40 - i * 90 - k * 90;
    ctx.beginPath(); ctx.moveTo(x, 180); ctx.lineTo(x - 36, 205); ctx.lineTo(x, 230); ctx.closePath();
    ctx.fillStyle = withA(NEON.sky, 0.9 - i * 0.25); ctx.fill();
  }
}

const strangerDots = (reveal, o = {}) => (ctx, sc) => {
  STRANGERS.forEach(([x, y], i) => {
    const k = easeOutBack(clamp(reveal * 3 - (i / 50) * 2));
    if (k <= 0) return;
    const col = o.col ? o.col(i, x, y) : STR;
    leaf(ctx, sx(x, sc), sy(y, sc), 11 * k, col, i * 1.3, 1);
  });
};

function shotSetup(ctx, t, env) {
  const ph = env.phase('setup');
  const l = ph.local;
  plane(ctx, t, { sc: 1000, ang: 1.1, off: 0.35, line: 0, clouds: clamp(l / 1.8) });
  const a = clamp(env.cue('setup', 'positive') / 0.4);
  const b = clamp(env.cue('setup', 'negative') / 0.4);
  if (a > 0) { label(ctx, 'positive leaf', sx(0.27, 1000) + 30, sy(-0.22, 1000) - 150, { color: POS, align: 'center', alpha: a, size: 30 }); }
  if (b > 0) { label(ctx, 'negative leaf', sx(-0.27, 1000) - 20, sy(0.22, 1000) + 170, { color: NEG, align: 'center', alpha: b, size: 30 }); }
  label(ctx, 'feature plane', PANEL.x + 34, PANEL.y + 56, { color: DARK.dim, size: 26 });
}

function shotTrain(ctx, t, env) {
  const ph = env.phase('train');
  const p = easeInOut(clamp(ph.local / (ph.dur * 0.75)));
  const wob = (1 - p) * Math.sin(p * 18) * 0.15;
  plane(ctx, t, {
    sc: 1000, ang: lerp(1.1, 0, p) + wob, off: lerp(0.35, 0, p), line: 1, clouds: 1,
    extra: (c, sc, g) => {
      // ghost lines for earlier attempts
      for (let i = 1; i < 6; i++) {
        const q = Math.max(0, p - i * 0.07);
        const a = lerp(1.1, 0, q);
        const o = lerp(0.35, 0, q);
        const nx = N0[0] * Math.cos(a) - N0[1] * Math.sin(a), ny = N0[0] * Math.sin(a) + N0[1] * Math.cos(a);
        c.strokeStyle = `rgba(255,255,255,${0.2 - i * 0.03})`;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(CX + nx * o * sc + ny * 3000, OY + ny * o * sc - nx * 3000);
        c.lineTo(CX + nx * o * sc - ny * 3000, OY + ny * o * sc + nx * 3000);
        c.stroke();
      }
    },
  });
  label(ctx, 'train accuracy', PANEL.x + 34, PANEL.y + 56, { color: DARK.dim, size: 26 });
  const acc = lerp(0.52, 0.985, p);
  rr(ctx, PANEL.x + 34, PANEL.y + 80, 330, 22, 11); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
  glow(ctx, POS, 16, () => { rr(ctx, PANEL.x + 34, PANEL.y + 80, 330 * acc, 22, 11); ctx.fillStyle = POS; ctx.fill(); });
}

function shotClosed(ctx, t, env) {
  const ph = env.phase('closed');
  const l = ph.local;
  const sh = easeOut(clamp(env.cue('closed', 'cut') / 0.9));
  plane(ctx, t, { sc: 1000, line: 1, clouds: 1, shade: sh * 0.5, shadeNeg: sh * 0.5 });
  const k = easeOutBack(clamp(env.cue('closed', 'transpose') / 0.5));
  if (k > 0) {
    ctx.save();
    ctx.translate(CX, PANEL.y + 120);
    ctx.scale(k, k);
    glass(ctx, -330, -62, 660, 124, { accent: 'amber', rim: 0.8 });
    glow(ctx, STR, 18, () => text(ctx, 'wᵀx + b = 0', 0, 28, { size: 76, weight: 700, family: 'mono', color: DARK.ink, align: 'center' }));
    ctx.restore();
  }
  text(ctx, '+', sx(0.3, 1000), sy(-0.5, 1000), { size: 120, weight: 800, family: 'display', color: POS, align: 'center', alpha: sh * 0.9 });
  ctx.save(); ctx.globalAlpha = sh * 0.9; ctx.fillStyle = NEG; ctx.fillRect(sx(-0.3, 1000) - 36, sy(-0.05, 1000) - 40, 72, 14); ctx.restore();
}

const dotAt = (ctx, x, y, r, col) => glow(ctx, col, 18, () => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = col; ctx.fill(); });

function shotHalf(ctx, t, env) {
  const ph = env.phase('halfspace');
  const z = easeInOut(clamp((ph.local - 1.2) / 2.2));
  const sc = lerp(1000, 330, z);
  plane(ctx, t, {
    sc, line: 1, clouds: 1, shade: 0.9, shadeNeg: 0.5,
    extra: (c, s, g) => {
      const a = clamp(env.cue('halfspace', 'forever') / 0.6);
      if (a <= 0) return;
      for (let i = 0; i < 5; i++) {
        const off = (i - 2) * 150;
        const run = ((t * 0.5 + i * 0.2) % 1);
        const x0 = CX + g.n[0] * 300 + g.tn[0] * off + g.n[0] * run * 330;
        const y0 = OY + g.n[1] * 300 + g.tn[1] * off + g.n[1] * run * 330;
        c.save(); c.globalAlpha = a * (1 - run);
        c.strokeStyle = POS; c.lineWidth = 8; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + g.n[0] * 110, y0 + g.n[1] * 110); c.stroke();
        c.restore();
      }
    },
  });
  const a = clamp(env.cue('halfspace', 'forever') / 0.5);
  label(ctx, 'positive side · never ends  ∞', PANEL.x + PANEL.w - 34, PANEL.y + 60, { align: 'right', color: POS, size: 28, alpha: a });
  label(ctx, 'training data ends here', sx(0.0, sc), sy(0.55, sc) + 110 * (1 - z), { align: 'center', color: DARK.ink, size: 24, alpha: clamp(env.cue('halfspace', 'stop') / 0.4) * 0.8 });
}

function shotMargin(ctx, t, env) {
  const ph = env.phase('margin');
  const sc = 330;
  plane(ctx, t, {
    sc, line: 1, clouds: 1, shade: 0.9, shadeNeg: 0.5,
    extra: (c, s, g) => {
      const grow = easeOut(clamp(env.cue('margin', 'worse') / 1.2 + 0.1));
      const len = 1.4 * s * grow;
      c.strokeStyle = STR; c.lineWidth = 6; c.setLineDash([14, 12]);
      c.beginPath(); c.moveTo(CX, OY); c.lineTo(CX + g.n[0] * len, OY + g.n[1] * len); c.stroke();
      c.setLineDash([]);
      for (let i = 1; i <= 4; i++) {
        const d = i * 0.3 * s;
        const k = easeOutBack(clamp((grow * 1.4 - i * 0.28) / 0.4));
        if (k <= 0) continue;
        const px = CX + g.n[0] * d, py = OY + g.n[1] * d;
        glow(c, STR, 14, () => { c.beginPath(); c.arc(px, py, 9 + i * 3, 0, 7); c.fillStyle = STR; c.fill(); });
        c.save(); c.globalAlpha = k;
        rr(c, px + 22, py - 12 + i * 4, 120, 50, 14); c.fillStyle = 'rgba(5,6,10,0.85)'; c.fill();
        text(c, `${i}×`, px + 82, py + 25 + i * 4, { size: 40, weight: 800, family: 'mono', color: STR, align: 'center' });
        c.restore();
      }
    },
  });
  label(ctx, 'score  =  w·x + b', PANEL.x + 34, PANEL.y + 60, { color: STR, size: 28 });
  label(ctx, 'grows linearly with distance', PANEL.x + 34, PANEL.y + 100, { color: DARK.dim, size: 24, alpha: clamp(env.cue('margin', 'grows') / 0.4) });
}

function strangerPos(env, l) { return [0.9, -0.38]; }

function shotStranger(ctx, t, env) {
  const ph = env.phase('stranger');
  const sc = 330;
  const l = ph.local;
  const [wx, wy] = strangerPos();
  plane(ctx, t, {
    sc, line: 1, clouds: 1, shade: 0.7, shadeNeg: 0.4, dim: 0.7,
    extra: (c) => {
      const drop = easeOut(clamp(l / 0.9));
      const x = sx(wx, sc), y = sy(wy, sc) - (1 - drop) * 700;
      const pulse = 1 + 0.08 * Math.sin(t * 5);
      c.save();
      c.setLineDash([10, 10]);
      c.strokeStyle = STR; c.lineWidth = 4;
      c.beginPath(); c.arc(x, y, 62 * pulse, 0, 7); c.stroke();
      c.restore();
      glow(c, STR, 26, () => leaf(c, x, y, 28, STR, t * 1.2 + 0.6, 1, '#fff'));
      // distance to the nearest cloud
      const k = clamp(env.cue('stranger', 'nowhere') / 0.6);
      if (k > 0) {
        c.save(); c.globalAlpha = k; c.setLineDash([6, 10]); c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(x - 50, y + 30); c.lineTo(sx(0.4, sc), sy(-0.26, sc)); c.stroke();
        c.beginPath(); c.moveTo(x, y + 62); c.lineTo(sx(0.0, sc) + 50, sy(0.16, sc)); c.stroke();
        c.restore();
      }
      label(c, 'never seen', x, y - 98, { align: 'center', color: STR, size: 28, alpha: clamp(env.cue('stranger', 'never') / 0.3) });
    },
  });
}

function shotLand(ctx, t, env) {
  const sc = 330;
  const [wx, wy] = strangerPos();
  const l = env.phase('land').local;
  plane(ctx, t, { sc, line: 1, clouds: 1, shade: 0.9, shadeNeg: 0.5, dim: 0.6,
    extra: (c) => {
      const x = sx(wx, sc), y = sy(wy, sc);
      const flip = easeOutBack(clamp(env.cue('land', 'geometry') / 0.4));
      c.save(); c.strokeStyle = POS; c.lineWidth = 5; c.globalAlpha = flip * (0.5 + 0.5 * Math.sin(t * 6));
      c.beginPath(); c.arc(x, y, 70 + 12 * Math.sin(t * 6), 0, 7); c.stroke(); c.restore();
      glow(c, flip > 0.1 ? RED : STR, 26, () => leaf(c, x, y, 28, flip > 0.1 ? RED : STR, t * 1.2 + 0.6, 1, '#fff'));
    } });
  const k = easeOutBack(clamp(env.cue('land', 'geometry') / 0.5));
  if (k > 0) {
    ctx.save();
    ctx.translate(CX, 1000);
    ctx.scale(k, k);
    glass(ctx, -330, -70, 660, 140, { accent: 'rose', rim: 0.9 });
    text(ctx, 'POSITIVE', -60, 28, { size: 80, weight: 800, family: 'display', color: POS, align: 'center' });
    rr(ctx, 130, -34, 170, 22, 11); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
    rr(ctx, 130, -34, 170, 22, 11); ctx.fillStyle = POS; ctx.fill();
    label(ctx, 'sure', 215, 30, { align: 'center', size: 24, color: POS });
    ctx.restore();
  }
  const q = easeOutBack(clamp(env.cue('land', 'idea') / 0.5));
  if (q > 0) {
    ctx.save(); ctx.translate(CX + 330, 960); ctx.scale(q, q);
    glow(ctx, STR, 24, () => text(ctx, '?', 0, 60, { size: 180, weight: 800, family: 'display', color: STR, align: 'center' }));
    ctx.restore();
  }
}

function shotFrozen(ctx, t, env) {
  const ph = env.phase('frozen');
  const l = ph.local;
  glass(ctx, 70, 300, W - 140, 640, { accent: 'rose', rim: 0.5, r: 24 });
  for (const [i, x] of [[0, 110], [1, 150], [2, 190]]) { ctx.beginPath(); ctx.arc(x + 20, 340, 9, 0, 7); ctx.fillStyle = [RED, STR, POS][i]; ctx.fill(); }
  const lines = [
    ['$ train --epochs 40', DARK.dim, 0.1],
    ['epoch 40/40  loss 0.03  ✓ done', POS, 0.7],
    ['$ eval --split unseen-leaves', DARK.dim, 1.5],
    ['weights ........ FROZEN', RED, 2.3],
    ['gradient steps . 0', RED, 3.0],
    ['inputs ......... 50 strangers', STR, 3.7],
  ];
  lines.forEach(([s, col, at], i) => {
    const typedN = Math.round(clamp((l - at) / 0.7) * s.length);
    if (typedN <= 0) return;
    text(ctx, s.slice(0, typedN) + ((typedN < s.length && Math.sin(t * 12) > 0) ? '▌' : ''), 110, 440 + i * 76, { size: 40, weight: 700, family: 'mono', color: col });
  });
  const k = easeOutBack(clamp(env.cue('frozen', 'geometry') / 0.5));
  if (k > 0) {
    ctx.save(); ctx.translate(CX, 1060); ctx.scale(k, k);
    glow(ctx, POS, 30, () => text(ctx, 'PURE GEOMETRY', 0, 0, { size: 104, weight: 800, family: 'display', color: DARK.ink, align: 'center', letterSpacing: -2 }));
    ctx.restore();
  }
}

function shotReplay(ctx, t, env) {
  const sc = 330;
  const l = env.phase('replay').local;
  const reveal = clamp((l - 0.4) / 3.2);
  ctx.save();
  camera(ctx, { zoom: 1 + 0.03 * Math.sin(t * 2), t });
  plane(ctx, t, {
    sc, line: 1, clouds: 1, shade: 0.9, shadeNeg: 0.5, dim: 0.55,
    extra: strangerDots(reveal, { col: (i) => (STRANGER_NEG[i] ? STR : RED) }),
  });
  ctx.restore();
  const n = Math.min(48, Math.round(reveal * 50 * (48 / 50) + (reveal > 0.98 ? 1 : 0)));
  glow(ctx, RED, 30, () => text(ctx, `${Math.min(48, Math.round(reveal * 48))} / 50`, PANEL.x + PANEL.w - 40, PANEL.y + 110, { size: 90, weight: 800, family: 'display', color: DARK.ink, align: 'right' }));
  label(ctx, 'flagged positive', PANEL.x + PANEL.w - 40, PANEL.y + 160, { color: RED, align: 'right', size: 26 });
}

function shotReject(ctx, t, env) {
  const l = env.phase('reject').local;
  const pick = easeOut(clamp(env.cue('reject', 'picks') / 0.6));
  const btn = (y, str, col, a, lit) => {
    glass(ctx, 160, y, W - 320, 170, { accent: null, alpha: a, rim: 0.2 });
    ctx.save(); ctx.globalAlpha = a;
    rr(ctx, 160, y, W - 320, 170, 32);
    ctx.strokeStyle = col; ctx.lineWidth = lit ? 8 : 3; ctx.stroke();
    if (lit) { ctx.fillStyle = col + '33'; ctx.fill(); }
    ctx.restore();
    text(ctx, str, CX, y + 112, { size: 86, weight: 800, family: 'display', color: col, align: 'center', alpha: a });
  };
  btn(330, 'POSITIVE', POS, 1, pick > 0.5);
  btn(560, 'NEGATIVE', NEG, 1, false);
  // ghost option
  const g = easeOut(clamp((env.cue('reject', 'none') + 0.1) / 0.6));
  ctx.save();
  ctx.setLineDash([16, 14]);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 4;
  ctx.globalAlpha = 0.25 + 0.75 * g;
  rr(ctx, 160, 790, W - 320, 170, 32); ctx.stroke();
  ctx.restore();
  text(ctx, 'NONE OF THE ABOVE', CX, 902, { size: 62, weight: 800, family: 'display', color: DARK.dim, align: 'center', alpha: 0.3 + 0.4 * g });
  if (g > 0) {
    ctx.save(); ctx.globalAlpha = g; ctx.strokeStyle = RED; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(210, 790 + 40 + 90 * (1 - g)); ctx.lineTo(W - 210, 920 - 90 * (1 - g)); ctx.stroke(); ctx.restore();
    label(ctx, 'does not exist in the model', CX, 1020, { align: 'center', color: RED, size: 28, alpha: g });
  }
  // the stranger leaf drops into POSITIVE
  const k = easeOut(clamp(l / 1.6));
  leaf(ctx, lerp(CX, 160 + 60, pick), lerp(250, 415, Math.min(1, k + pick * 0.2)), 26, STR, t, 1, '#fff');
}

function shotFix(ctx, t, env) {
  const sc = 330;
  const l = env.phase('fix').local;
  const fence = easeOutBack(clamp(env.cue('fix', 'distance') / 0.7));
  const thresh = easeOut(clamp(env.cue('fix', 'threshold') / 0.5));
  plane(ctx, t, {
    sc, line: 1, clouds: 1, shade: 0.35, shadeNeg: 0.2, dim: 0.9,
    extra: (c) => {
      // fence ring around training data
      if (fence > 0) {
        c.save();
        c.setLineDash([16, 12]);
        glow(c, NEON.lime, 20, () => { c.strokeStyle = NEON.lime; c.lineWidth = 6; c.beginPath(); c.ellipse(CX, OY, 0.62 * sc * fence, 0.52 * sc * fence, -0.5, 0, 7); c.stroke(); });
        c.restore();
      }
      strangerDots(1, {
        col: (i, x, y) => {
          // distance from data centroid ellipse
          const inside = fence > 0.9 && Math.hypot(x, y) < 0.0;
          return thresh > 0.5 ? STR : RED;
        },
      })(c, sc);
      if (thresh > 0.3) {
        // REJECT stamps
        c.save(); c.globalAlpha = thresh; c.translate(CX + 250, OY + 240); c.rotate(-0.2);
        c.strokeStyle = STR; c.lineWidth = 8; rr(c, -190, -60, 380, 120, 12); c.stroke();
        text(c, 'REJECT', 0, 28, { size: 90, weight: 800, family: 'display', color: STR, align: 'center', letterSpacing: 6 });
        c.restore();
      }
    },
  });
  const o = clamp(env.cue('fix', 'other') / 0.5);
  label(ctx, 'check distance', PANEL.x + 34, PANEL.y + 60, { color: NEON.lime, size: 26, alpha: fence });
  label(ctx, '+ reject threshold', PANEL.x + 34, PANEL.y + 98, { color: STR, size: 26, alpha: thresh });
  label(ctx, '+ "other" class', PANEL.x + 34, PANEL.y + 136, { color: NEON.sky, size: 26, alpha: o });
}

function shotRule(ctx, t, env) {
  const l = env.phase('rule').local;
  ctx.save();
  ctx.globalAlpha = 0.35;
  plane(ctx, t, { sc: 330, line: 1, clouds: 1, shade: 0.5, shadeNeg: 0.3, dim: 0.5 });
  ctx.restore();
  const rows = [
    ['A STRAIGHT LINE', 'straight', DARK.ink], ['ANSWERS EVERY', 'answers', DARK.ink],
    ['QUESTION.', 'question', POS], ['EVEN THE ONES', 'even', DARK.ink], ['IT SHOULD REFUSE.', 'refuse', RED],
  ];
  rows.forEach(([s, cue, colr], i) => {
    const c = env.cue('rule', cue);
    const p = clamp(c / 0.45 + 0.3);
    if (c < -0.3) return;
    bigType(ctx, s, CX, 420 + i * 150, { size: i === 4 ? 100 : 112, p, mode: 'rise', color: colr, glowColor: colr === DARK.ink ? null : colr, glowBlur: 22 });
  });
}

const SHOTS = {
  impact: shotImpact, aced: shotAced, title: shotTitle, rewind: shotRewind, setup: shotSetup, train: shotTrain,
  closed: shotClosed, halfspace: shotHalf, margin: shotMargin, stranger: shotStranger, land: shotLand,
  frozen: shotFrozen, replay: shotReplay, reject: shotReject, fix: shotFix, rule: shotRule,
};

export default defineVideo({
  id: 6,
  accent: 'rose',
  backdrop: { style: 'scan', glow: 0.8, glowAt: [W * 0.5, H * 0.3] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 30, colour: RED, alpha: 0.2, speed: 12, size: 2.5 });
    hud(ctx, t, env);
    (SHOTS[env.key] || shotRule)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) {
      const kind = env.key === 'rewind' || env.key === 'setup' ? 'glitch' : 'flash';
      transition(ctx, 0.5 + clamp(ph.local / 0.25) * 0.5, { kind, colour: RED, t });
    }
    vignette(ctx, 0.7);
    grain(ctx, t, 0.06);
  },
});
