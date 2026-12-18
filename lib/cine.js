// cv-tok cinematic kit: dark stages, light, grain, camera moves, kinetic type and social-video props.
// Everything is deterministic in t. Import through '../lib/kit.js'.

import { W, H, DARK, NEON, neon, color, withAlpha, mix } from './tokens.js';
import { clamp, lerp, easeOut, easeOutBack, rng, smooth } from './motion.js';
import { text, setFont, wrapLines, measureText } from './type.js';

const TAU = Math.PI * 2;

function strokeLine(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function dotGrid(ctx, step, radius) {
  for (let y = 30; y < H; y += step) {
    for (let x = 30; x < W; x += step) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TAU);
      ctx.fill();
    }
  }
}

// ── stage ────────────────────────────────────────────────────────────────────

/**
 * Paint a full-bleed dark stage. style: 'void' | 'grid' | 'stars' | 'scan' | 'dots' | 'horizon' | 'paper-night'
 * accent: accent name or colour for the glow. glow: 0..1 strength. glowAt: [x, y].
 */
export function stage(ctx, t, opts = {}) {
  const { accent = 'indigo', style = 'void', glow = 0.55, tint = DARK.bg } = opts;
  const glowAt = opts.glowAt || [W * 0.5, H * 0.38];
  const ac = neon(accent);
  ctx.save();
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(glowAt[0], glowAt[1], 20, glowAt[0], glowAt[1], 1100);
  g.addColorStop(0, withAlpha(ac, 0.22 * glow));
  g.addColorStop(0.45, withAlpha(ac, 0.07 * glow));
  g.addColorStop(1, withAlpha(ac, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  if (style === 'grid' || style === 'horizon') {
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 1.5;
    const step = 72;
    const off = (t * 10) % step;
    for (let x = -step; x < W + step; x += step) strokeLine(ctx, x + off * 0.2, 0, x + off * 0.2, H);
    for (let y = -step; y < H + step; y += step) strokeLine(ctx, 0, y + off, W, y + off);
  }
  if (style === 'horizon') {
    const hy = H * 0.62;
    ctx.strokeStyle = withAlpha(ac, 0.35);
    ctx.lineWidth = 2;
    for (let i = 0; i < 18; i++) {
      const z = ((i + (t * 0.6) % 1) / 18);
      const y = hy + Math.pow(z, 2.2) * (H - hy);
      ctx.globalAlpha = z * 0.8;
      strokeLine(ctx, 0, y, W, y);
    }
    ctx.globalAlpha = 0.5;
    for (let i = -10; i <= 10; i++) strokeLine(ctx, W / 2 + i * 30, hy, W / 2 + i * 260, H);
    ctx.globalAlpha = 1;
  }
  if (style === 'stars') {
    const r = rng(11);
    for (let i = 0; i < 220; i++) {
      const x = r() * W, y = r() * H, s = r() * 2.2 + 0.4, ph = r() * TAU;
      ctx.fillStyle = `rgba(255,255,255,${0.15 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.3 + ph))})`;
      ctx.fillRect(x, y, s, s);
    }
  }
  if (style === 'dots') {
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    dotGrid(ctx, 48, 1.6);
  }
  if (style === 'scan') {
    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    for (let y = 0; y < H; y += 6) ctx.fillRect(0, y, W, 2);
    const sy = (t * 260) % (H + 400) - 200;
    const sg = ctx.createLinearGradient(0, sy - 160, 0, sy);
    sg.addColorStop(0, withAlpha(ac, 0));
    sg.addColorStop(1, withAlpha(ac, 0.08));
    ctx.fillStyle = sg;
    ctx.fillRect(0, sy - 160, W, 160);
  }
  if (style === 'paper-night') {
    const r = rng(5);
    ctx.fillStyle = 'rgba(255,255,255,0.018)';
    for (let i = 0; i < 1600; i++) ctx.fillRect(r() * W, r() * H, 2, 2);
  }
  ctx.restore();
}

/** Film grain: cheap deterministic speckle that changes ~12 times a second. */
export function grain(ctx, t, amount = 0.06) {
  const r = rng(1 + Math.floor(t * 12));
  ctx.save();
  for (let i = 0; i < 900; i++) {
    const v = r() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${amount * r()})`;
    ctx.fillRect(r() * W, r() * H, 2.4, 2.4);
  }
  ctx.restore();
}

/** Edge darkening. strength 0..1. */
export function vignette(ctx, strength = 0.6) {
  ctx.save();
  const g = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.25, W / 2, H * 0.45, H * 0.78);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

/** Darken everything except a soft circle (for "look here" moments). */
export function spotlight(ctx, x, y, r, alpha = 0.7) {
  if (alpha <= 0) return;
  ctx.save();
  const g = ctx.createRadialGradient(x, y, r * 0.65, x, y, r * 1.35);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${alpha})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

/** Run fn with a neon glow (shadowBlur) applied. */
export function glow(ctx, colour, blur, fn) {
  ctx.save();
  ctx.shadowColor = color(colour);
  ctx.shadowBlur = blur;
  try { fn(); } finally { ctx.restore(); }
}

/**
 * Camera move around a focus point. Call inside save/restore.
 * { zoom=1, x=W/2, y=H/2 (point that ends up centred), rot=0, shake=0, t }
 */
export function camera(ctx, { zoom = 1, x = W / 2, y = H / 2, rot = 0, shake = 0, t = 0 } = {}) {
  const sx = shake ? Math.sin(t * 47.3) * shake + Math.sin(t * 23.1) * shake * 0.6 : 0;
  const sy = shake ? Math.cos(t * 41.7) * shake + Math.sin(t * 19.9) * shake * 0.5 : 0;
  ctx.translate(W / 2 + sx, H / 2 + sy);
  if (rot) ctx.rotate(rot);
  ctx.scale(zoom, zoom);
  ctx.translate(-x, -y);
}

/** Slow ken-burns drift value for "nothing is ever frozen" motion. */
export const drift = (t, amp = 1, speed = 0.12, phase = 0) => Math.sin(t * speed * TAU + phase) * amp;

// ── type ─────────────────────────────────────────────────────────────────────

/**
 * Big display type with a per-character reveal. p 0..1 reveals characters; mode: 'rise' | 'type' | 'blur' | 'scale'.
 * Returns the measured width.
 */
export function bigType(ctx, str, x, y, { size = 120, weight = 800, family = 'display', color: col = DARK.ink, align = 'center', p = 1, mode = 'rise', glowColor = null, glowBlur = 30, letterSpacing = -2, alpha = 1 } = {}) {
  const s = String(str);
  const width = [...s].reduce((sum, ch) => sum + (ch === ' ' ? size * 0.28 : measureText(ctx, ch, { size, weight, family, letterSpacing })), 0);
  let cx = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
  const n = s.length;
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (glowColor) { ctx.shadowColor = color(glowColor); ctx.shadowBlur = glowBlur; }
  for (let i = 0; i < n; i++) {
    const ch = s[i];
    const cw = ch === ' ' ? size * 0.28 : measureText(ctx, ch, { size, weight, family, letterSpacing });
    const local = clamp(p * (n + 4) - i, 0, 4) / 4;
    if (local > 0) {
      let dy = 0, sc = 1, a = local;
      if (mode === 'rise') { dy = (1 - easeOut(local)) * size * 0.45; }
      if (mode === 'type') { a = local > 0 ? 1 : 0; }
      if (mode === 'scale') { sc = easeOutBack(local); }
      if (mode === 'blur') { a = local * local; }
      ctx.save();
      ctx.translate(cx + cw / 2, y + dy);
      ctx.scale(sc, sc);
      text(ctx, ch, 0, 0, { size, weight, family, color: col, align: 'center', alpha: a, letterSpacing });
      ctx.restore();
    }
    cx += cw;
  }
  ctx.restore();
  return width;
}

/** Characters of str visible at progress p (typewriter). */
export const typed = (str, p) => String(str).slice(0, Math.round(String(str).length * clamp(p)));

/**
 * Wrapped paragraph whose words light up as they are spoken.
 * words: [{w, s, e}] timings (env.current.words) — or pass str and p for even reveal.
 * Returns { height }.
 */
export function karaoke(ctx, { words, str, p = 1, t = 0, x, y, maxW = 900, size = 56, weight = 800, family = 'display', align = 'center', color: col = DARK.ink, hot = NEON.amber, lineH = 1.18, dimAlpha = 0.28 }) {
  const list = words || String(str || '').split(/\s+/).filter(Boolean).map((w, i, arr) => ({ w, s: i / arr.length, e: (i + 1) / arr.length }));
  const clock = words ? t : p;
  setFont(ctx, { size, weight, family });
  const space = ctx.measureText(' ').width;
  const lines = [[]];
  let lineW = 0;
  for (const item of list) {
    const ww = ctx.measureText(item.w).width;
    if (lineW + ww > maxW && lines[lines.length - 1].length) { lines.push([]); lineW = 0; }
    lines[lines.length - 1].push({ ...item, ww });
    lineW += ww + space;
  }
  lines.forEach((line, li) => {
    const lw = line.reduce((s, it) => s + it.ww, 0) + space * (line.length - 1);
    let cx = align === 'center' ? x - lw / 2 : align === 'right' ? x - lw : x;
    const ly = y + li * size * lineH;
    for (const it of line) {
      const on = clock >= it.s;
      const k = on ? clamp((clock - it.s) / Math.max(0.05, (it.e - it.s) * 0.6)) : 0;
      const live = on && clock < it.e;
      text(ctx, it.w, cx, ly - (on ? (1 - easeOut(k)) * 10 : 0), { size, weight, family, color: live ? hot : col, alpha: on ? lerp(dimAlpha, 1, easeOut(k)) : dimAlpha });
      cx += it.ww + space;
    }
  });
  return { height: lines.length * size * lineH };
}

/** Odometer-style number between a and b at progress p. */
export const counter = (a, b, p, digits = 0) => Number(lerp(a, b, easeOut(clamp(p)))).toFixed(digits);

/** Small uppercase mono label, e.g. chapter cards and HUD text. */
export function label(ctx, str, x, y, { size = 26, color: col = DARK.dim, align = 'left', alpha = 1, spacing = 4, weight = 700 } = {}) {
  return text(ctx, String(str).toUpperCase(), x, y, { size, weight, family: 'mono', color: col, align, alpha, letterSpacing: spacing });
}

// ── surfaces & props ─────────────────────────────────────────────────────────

/** Rounded-rect path. */
export function rr(ctx, x, y, w, h, r = 24) {
  const k = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}

/** Dark frosted-glass panel with a hairline edge and optional accent rim. */
export function glass(ctx, x, y, w, h, { r = 32, accent = null, alpha = 1, fill = 'rgba(255,255,255,0.055)', edge = 'rgba(255,255,255,0.12)', rim = 0.5 } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = 'rgba(8,9,14,0.72)';
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = edge;
  ctx.stroke();
  if (accent) {
    ctx.shadowColor = neon(accent);
    ctx.shadowBlur = 24 * rim;
    ctx.strokeStyle = withAlpha(neon(accent), 0.55 * rim + 0.2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Neon line/curve through points [[x,y],...]; p trims the drawn length. */
export function neonPath(ctx, pts, { colour = NEON.teal, width = 6, p = 1, blur = 22, dash = null } = {}) {
  if (pts.length < 2 || p <= 0) return;
  const lens = [0];
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const target = lens[lens.length - 1] * clamp(p);
  ctx.save();
  ctx.strokeStyle = color(colour);
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = color(colour);
  ctx.shadowBlur = blur;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    if (lens[i] <= target) ctx.lineTo(pts[i][0], pts[i][1]);
    else {
      const k = (target - lens[i - 1]) / Math.max(1e-6, lens[i] - lens[i - 1]);
      ctx.lineTo(lerp(pts[i - 1][0], pts[i][0], k), lerp(pts[i - 1][1], pts[i][1], k));
      break;
    }
  }
  ctx.stroke();
  ctx.restore();
}

/** Drifting particles inside a box. */
export function particles(ctx, t, { n = 60, seed = 3, colour = NEON.white, area = [0, 0, W, H], speed = 20, size = 3, alpha = 0.5, dir = [0, -1] } = {}) {
  const r = rng(seed);
  const [ax, ay, aw, ah] = area;
  ctx.save();
  ctx.fillStyle = color(colour);
  for (let i = 0; i < n; i++) {
    const x0 = r() * aw, y0 = r() * ah, sp = (0.4 + r()) * speed, ph = r() * TAU, s = size * (0.4 + r());
    const x = ax + ((x0 + dir[0] * sp * t + Math.sin(t + ph) * 8) % aw + aw) % aw;
    const y = ay + ((y0 + dir[1] * sp * t) % ah + ah) % ah;
    ctx.globalAlpha = alpha * (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 2 + ph)));
    ctx.beginPath();
    ctx.arc(x, y, s, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Messaging bubble (group chats, DMs, comments). side 'left'|'right'. Returns { h }.
 * p 0..1 pop-in. typing=true shows the three-dot indicator instead of text.
 */
export function chatBubble(ctx, { x, y, w = 700, str = '', side = 'left', name = '', fill = '#1F2230', ink = DARK.ink, nameColour = NEON.teal, p = 1, typing = false, t = 0, size = 38 }) {
  if (p <= 0) return { h: 0 };
  const lines = typing ? ['   '] : wrapLines(ctx, str, w - 64, { size, weight: 600, family: 'body' });
  const bw = typing ? 150 : Math.min(w, Math.max(...lines.map((l) => measureText(ctx, l, { size, weight: 600, family: 'body' }))) + 64);
  const nameH = name ? 40 : 0;
  const bh = lines.length * size * 1.28 + 40;
  const bx = side === 'right' ? x + w - bw : x;
  const s = easeOutBack(clamp(p));
  ctx.save();
  ctx.translate(side === 'right' ? bx + bw : bx, y + nameH + bh);
  ctx.scale(s, s);
  ctx.translate(-(side === 'right' ? bx + bw : bx), -(y + nameH + bh));
  if (name) text(ctx, name, side === 'right' ? bx + bw - 8 : bx + 8, y + 28, { size: 24, weight: 700, family: 'body', color: nameColour, align: side === 'right' ? 'right' : 'left' });
  rr(ctx, bx, y + nameH, bw, bh, 34);
  ctx.fillStyle = color(fill);
  ctx.fill();
  if (typing) {
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = withAlpha(ink, 0.35 + 0.6 * clamp(Math.sin(t * 6 - i * 0.7)));
      ctx.beginPath(); ctx.arc(bx + 45 + i * 30, y + nameH + bh / 2, 9, 0, TAU); ctx.fill();
    }
  } else {
    lines.forEach((line, i) => text(ctx, line, bx + 32, y + nameH + 20 + size * 0.95 + i * size * 1.28, { size, weight: 600, family: 'body', color: ink }));
  }
  ctx.restore();
  return { h: nameH + bh + 18 };
}

/** Animated audio waveform bars (podcasts, voice notes). level 0..1. */
export function waveform(ctx, t, { x, y, w, h, colour = NEON.teal, bars = 40, level = 1, seed = 2 }) {
  const r = rng(seed);
  const bw = w / bars;
  ctx.save();
  ctx.fillStyle = color(colour);
  for (let i = 0; i < bars; i++) {
    const ph = r() * TAU, f = 3 + r() * 5;
    const amp = (0.15 + 0.85 * Math.abs(Math.sin(t * f + ph)) * (0.5 + 0.5 * Math.sin(i * 0.4 + t))) * level;
    const bh = Math.max(6, h * amp);
    rr(ctx, x + i * bw + bw * 0.2, y + (h - bh) / 2, bw * 0.6, bh, bw * 0.3);
    ctx.fill();
  }
  ctx.restore();
}

/** Broadcast lower-third: name + role tag that slides in. */
export function lowerThird(ctx, name, role, { x = 72, y = 1180, p = 1, accent = 'amber' } = {}) {
  if (p <= 0) return;
  const k = easeOut(clamp(p));
  ctx.save();
  ctx.globalAlpha *= k;
  ctx.translate((1 - k) * -60, 0);
  const nw = measureText(ctx, name, { size: 44, weight: 800, family: 'display' }) + 56;
  ctx.fillStyle = neon(accent);
  ctx.fillRect(x, y, 10, 112);
  glass(ctx, x + 18, y, Math.max(nw, 300), 64, { r: 12 });
  text(ctx, name, x + 44, y + 47, { size: 44, weight: 800, family: 'display', color: DARK.ink });
  label(ctx, role, x + 44, y + 100, { size: 24, color: neon(accent) });
  ctx.restore();
}

/** Big speedrun / countdown clock. */
export function clockHUD(ctx, seconds, x, y, { size = 72, colour = NEON.lime, align = 'right' } = {}) {
  const s = Math.max(0, seconds);
  const str = `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(2).padStart(5, '0')}`;
  glow(ctx, colour, 18, () => text(ctx, str, x, y, { size, weight: 700, family: 'mono', color: colour, align }));
}

/** Full-screen transition overlay. kind: 'flash' | 'wipe' | 'iris' | 'glitch'. p 0..1 (peak at 0.5). */
export function transition(ctx, p, { kind = 'flash', colour = '#000', t = 0 } = {}) {
  if (p <= 0 || p >= 1) return;
  const k = 1 - Math.abs(p * 2 - 1);
  ctx.save();
  if (kind === 'flash') { ctx.fillStyle = color(colour); ctx.globalAlpha = k; ctx.fillRect(0, 0, W, H); }
  if (kind === 'wipe') { ctx.fillStyle = color(colour); const x = lerp(-W, W, smooth(p)); ctx.fillRect(x, 0, W, H); }
  if (kind === 'iris') { ctx.fillStyle = color(colour); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(W / 2, H / 2, (1 - k) * H, 0, TAU, true); ctx.fill(); }
  if (kind === 'glitch') {
    const r = rng(Math.floor(t * 30));
    for (let i = 0; i < 14; i++) { ctx.fillStyle = withAlpha(i % 2 ? NEON.rose : NEON.sky, 0.35 * k); ctx.fillRect(0, r() * H, W, 6 + r() * 40 * k); }
  }
  ctx.restore();
}

/** Chapter card: "PART 2 — THE TRAP" style slate. */
export function chapter(ctx, kicker, title, { p = 1, y = H * 0.42, accent = 'amber', size = 96 } = {}) {
  if (p <= 0) return;
  label(ctx, kicker, W / 2, y - size * 0.9, { align: 'center', color: neon(accent), alpha: clamp(p * 2), size: 28, spacing: 8 });
  bigType(ctx, title, W / 2, y + size * 0.3, { size, p, glowColor: neon(accent), glowBlur: 26 });
}

/** Mix a colour toward black (for depth fog). */
export const fog = (c, k) => mix(color(c), DARK.bg, clamp(k));
