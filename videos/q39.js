// Q39 · "Encode once, prompt fast" — format: eli5-levels (crayon → diagram → blueprint, one thread).
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut, rng,
  bigType, label, glass, glow, neonPath, particles, camera, grain, vignette, transition, rr, text, withAlpha, stage, chapter,
} from '../lib/kit.js';

const CX = W / 2;
const AMB = NEON.amber, EME = NEON.emerald, SKY = NEON.sky, ROSE = NEON.rose, VIO = NEON.violet, LIM = NEON.lime, TEAL = NEON.teal;

// ── crayon helpers ──
function crayon(ctx, pts, col, w = 10, seed = 1, close = false) {
  const r = rng(seed);
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = col; ctx.globalAlpha *= pass ? 0.55 : 0.9; ctx.lineWidth = w * (pass ? 0.7 : 1);
    ctx.beginPath();
    pts.forEach(([x, y], i) => { const jx = (r() - 0.5) * 5, jy = (r() - 0.5) * 5; if (i) ctx.lineTo(x + jx, y + jy); else ctx.moveTo(x + jx, y + jy); });
    if (close) ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}
function crayonCircle(ctx, x, y, r, col, w = 10, seed = 1, p = 1) {
  const n = 28, pts = [];
  for (let i = 0; i <= n * p; i++) { const a = i / n * Math.PI * 2 - 1.2; pts.push([x + Math.cos(a) * r * (1 + 0.03 * Math.sin(i * 1.7 + seed)), y + Math.sin(a) * r * (1 + 0.03 * Math.cos(i * 1.3 + seed))]); }
  crayon(ctx, pts, col, w, seed);
}
function crayonRect(ctx, x, y, w, h, col, lw = 9, seed = 1) { crayon(ctx, [[x, y], [x + w, y + 2], [x + w - 2, y + h], [x + 3, y + h - 2], [x, y]], col, lw, seed); }

// ── the photo with a cat and a ball ──
function catPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.ellipse(x, y + s * 0.55, s * 0.62, s * 0.5, 0, 0, Math.PI * 2);
  ctx.moveTo(x + s * 0.42, y - s * 0.1); ctx.arc(x, y - s * 0.1, s * 0.42, 0, Math.PI * 2);
  ctx.moveTo(x - s * 0.38, y - s * 0.3); ctx.lineTo(x - s * 0.36, y - s * 0.78); ctx.lineTo(x - s * 0.08, y - s * 0.5); ctx.closePath();
  ctx.moveTo(x + s * 0.38, y - s * 0.3); ctx.lineTo(x + s * 0.36, y - s * 0.78); ctx.lineTo(x + s * 0.08, y - s * 0.5); ctx.closePath();
}
function photo(ctx, x, y, w, h, { mask = 0, maskCol = SKY, ball = 0, ring = 'rgba(255,255,255,0.35)' } = {}) {
  ctx.save();
  rr(ctx, x, y, w, h, 20); ctx.clip();
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#41577e'); g.addColorStop(0.62, '#8aa1b8'); g.addColorStop(0.62, '#6b5a4a'); g.addColorStop(1, '#4a3d33');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  const cx = x + w * 0.4, cy = y + h * 0.52, s = w * 0.28;
  ctx.fillStyle = '#d98a3d'; catPath(ctx, cx, cy, s); ctx.fill('nonzero');
  ctx.fillStyle = '#1b1b1f'; ctx.beginPath(); ctx.arc(cx - s * 0.16, cy - s * 0.15, s * 0.05, 0, 7); ctx.arc(cx + s * 0.16, cy - s * 0.15, s * 0.05, 0, 7); ctx.fill();
  ctx.fillStyle = '#e04f5f'; ctx.beginPath(); ctx.arc(x + w * 0.82, y + h * 0.76, w * 0.07, 0, 7); ctx.fill();
  if (mask > 0) { ctx.globalAlpha = mask * 0.55; ctx.fillStyle = maskCol; catPath(ctx, cx, cy, s); ctx.fill('nonzero'); ctx.globalAlpha = mask; ctx.lineWidth = 6; ctx.strokeStyle = maskCol; ctx.stroke(); }
  if (ball > 0) { ctx.globalAlpha = ball * 0.6; ctx.fillStyle = LIM; ctx.beginPath(); ctx.arc(x + w * 0.82, y + h * 0.76, w * 0.07, 0, 7); ctx.fill(); }
  ctx.restore();
  ctx.save(); rr(ctx, x, y, w, h, 20); ctx.lineWidth = 3; ctx.strokeStyle = ring; ctx.stroke(); ctx.restore();
  return { cx, cy, s, ex: x + w * 0.4, ey: y + h * 0.52 };
}
function pointer(ctx, x, y, p, col = '#fff') {
  if (p <= 0) return;
  ctx.save(); ctx.globalAlpha = Math.min(1, p * 3);
  for (let i = 0; i < 2; i++) { const k = clamp(p * 1.2 - i * 0.25); ctx.beginPath(); ctx.arc(x, y, 14 + k * 70, 0, 7); ctx.strokeStyle = col; ctx.globalAlpha = (1 - k) * 0.8; ctx.lineWidth = 5; ctx.stroke(); }
  ctx.globalAlpha = 1; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); ctx.fill();
  ctx.restore();
}

// ── level chrome ──
function levelPill(ctx, lvl, env) {
  const k = easeOutBack(clamp(env.phase(env.key).local / 0.4));
  const cols = [AMB, EME, SKY];
  ctx.save(); ctx.translate(72, 150); ctx.scale(k, k);
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(30 + i * 50, 0, 18, 0, 7); ctx.fillStyle = i < lvl ? cols[lvl - 1] : 'rgba(255,255,255,0.12)'; ctx.fill(); text(ctx, `${i + 1}`, 30 + i * 50, 9, { size: 24, weight: 800, family: 'mono', color: i < lvl ? '#0b0e14' : DARK.dim, align: 'center' }); }
  label(ctx, ['kid', 'student', 'expert'][lvl - 1], 190, 9, { color: cols[lvl - 1], size: 28 });
  ctx.restore();
}
const LEVEL = { hook: 0, level1: 1, 'kid-look': 1, 'kid-rule': 1, level2: 2, 'student-split': 2, 'student-light': 2, 'student-clicks': 2, level3: 3, 'expert-encoder': 3, 'expert-decoder': 3, 'expert-frozen': 3, thread: 0, lock: 0 };
const STYLE = {
  1: { style: 'paper-night', tint: '#16241f', accent: 'amber', glow: 0.35 },
  2: { style: 'grid', tint: '#0b1220', accent: 'emerald', glow: 0.7 },
  3: { style: 'scan', tint: '#060a14', accent: 'sky', glow: 0.8 },
  0: { style: 'void', tint: '#0a0d14', accent: 'emerald', glow: 0.6 },
};

// ── shots ──
function shotHook(ctx, t, env) {
  const L = env.phase('hook').local;
  const p = photo(ctx, 150, 300, 780, 640, { mask: easeOut(clamp(env.cue('hook', 'instant') / 0.3)), maskCol: SKY });
  pointer(ctx, p.ex, p.ey - 20, clamp(env.cue('hook', 'cat') / 0.7), '#fff');
  const k = clamp(env.cue('hook', 'fast') / 0.4);
  glow(ctx, SKY, 30, () => text(ctx, 'click → mask', CX, 1060, { size: 80, weight: 800, family: 'display', color: DARK.ink, align: 'center', alpha: clamp(env.cue('hook', 'instant') / 0.4) }));
  label(ctx, 'segment anything', CX, 250, { align: 'center', color: SKY });
  if (k > 0) label(ctx, 'but the model is enormous', CX, 1130, { align: 'center', color: AMB, size: 30, alpha: k });
}
function shotLevel(ctx, t, env) {
  const key = env.key; const n = key === 'level1' ? 1 : key === 'level2' ? 2 : 3;
  const L = env.phase(key).local;
  const names = ['LEVEL ONE', 'LEVEL TWO', 'LEVEL THREE']; const subs = ['explain it to a five year old', 'explain it to a student', 'explain it to an expert'];
  const cols = [AMB, EME, SKY]; const col = cols[n - 1];
  const k = easeOutBack(clamp(L / 0.5));
  ctx.save(); ctx.translate(CX, 640); ctx.scale(k, k);
  if (n === 1) { crayonCircle(ctx, 0, 0, 230, col, 14, 4); text(ctx, '1', 0, 110, { size: 320, weight: 800, family: 'display', color: col, align: 'center' }); }
  if (n === 2) { rr(ctx, -230, -230, 460, 460, 30); ctx.strokeStyle = col; ctx.lineWidth = 8; ctx.stroke(); text(ctx, '2', 0, 110, { size: 320, weight: 800, family: 'display', color: col, align: 'center' }); }
  if (n === 3) { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.strokeRect(-230, -230, 460, 460); for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-250, -230 + i * 153); ctx.lineTo(-210, -230 + i * 153); ctx.stroke(); } text(ctx, '3', 0, 110, { size: 320, weight: 300, family: 'mono', color: col, align: 'center' }); }
  ctx.restore();
  label(ctx, names[n - 1], CX, 1000, { align: 'center', color: col, size: 40, alpha: clamp((L - 0.2) / 0.4) });
  text(ctx, subs[n - 1], CX, 1070, { size: 44, weight: 600, family: 'body', color: DARK.dim, align: 'center', alpha: clamp((L - 0.4) / 0.4) });
}

function shotKidLook(ctx, t, env) {
  const L = env.phase('kid-look').local;
  const pointT = clamp(env.cue('kid-look', 'point') / 0.5);
  const p = photo(ctx, 190, 640, 700, 460, { mask: 0, ring: AMB });
  crayonRect(ctx, 188, 638, 704, 464, AMB, 9, 3);
  // big crayon eye
  const blink = 1 - 0.9 * Math.max(0, Math.sin(t * 2.2 + 1) > 0.97 ? 1 : 0);
  const ex = CX, ey = 380;
  crayon(ctx, [[ex - 240, ey], [ex - 120, ey - 90 * blink], [ex, ey - 120 * blink], [ex + 120, ey - 90 * blink], [ex + 240, ey], [ex + 120, ey + 90 * blink], [ex, ey + 120 * blink], [ex - 120, ey + 90 * blink], [ex - 240, ey]], '#fff', 12, 6);
  const dx = Math.sin(t * 0.6) * 22;
  crayonCircle(ctx, ex + dx, ey, 62, AMB, 14, 8);
  ctx.beginPath(); ctx.arc(ex + dx, ey, 24, 0, 7); ctx.fillStyle = '#fff'; ctx.fill();
  // looking beam
  ctx.save(); ctx.globalAlpha = 0.25 * (1 - pointT); ctx.fillStyle = AMB; ctx.beginPath(); ctx.moveTo(ex - 60, ey + 100); ctx.lineTo(ex + 60, ey + 100); ctx.lineTo(890, 640); ctx.lineTo(190, 640); ctx.fill(); ctx.restore();
  // slow bar
  const look = clamp(env.cue('kid-look', 'point') > -1 ? 1 : L / 6);
  rr(ctx, 190, 1160 - 24, 700, 34, 17); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
  rr(ctx, 190, 1160 - 24, 700 * look, 34, 17); ctx.fillStyle = AMB; ctx.fill();
  label(ctx, 'looking…', 190, 1200, { color: AMB, size: 28 });
  if (pointT > 0) {
    pointer(ctx, p.ex, p.ey - 20, pointT, '#fff');
    const k = easeOutBack(clamp(env.cue('kid-look', 'that') / 0.4));
    ctx.save(); ctx.translate(780, 590); ctx.rotate(-0.08); ctx.scale(k, k);
    crayonRect(ctx, -170, -50, 340, 90, LIM, 8, 11); text(ctx, 'THAT ONE!', 0, 20, { size: 54, weight: 800, family: 'display', color: LIM, align: 'center' });
    ctx.restore();
    // crayon scribble over the cat
    const sc = clamp(env.cue('kid-look', 'that') / 0.8);
    ctx.save(); ctx.globalAlpha = 0.55 * sc; ctx.fillStyle = LIM; catPath(ctx, p.cx, p.cy, p.s); ctx.fill('nonzero'); ctx.restore();
  }
}
function shotKidRule(ctx, t, env) {
  const L = env.phase('kid-rule').local;
  const a = clamp(env.cue('kid-rule', 'looking') / 0.5), b = clamp(env.cue('kid-rule', 'pointing') / 0.5), c = clamp(env.cue('kid-rule', 'once') / 0.5);
  // LOOK: huge slow eye block; POINT: tiny
  ctx.save(); ctx.globalAlpha = a;
  crayonRect(ctx, 130, 330, 820 * easeOut(a), 180, ROSE, 10, 5);
  text(ctx, 'LOOK', 160, 440, { size: 90, weight: 800, family: 'display', color: ROSE });
  text(ctx, 'slow', 920, 440, { size: 60, weight: 700, family: 'body', color: ROSE, align: 'right' });
  ctx.restore();
  ctx.save(); ctx.globalAlpha = b;
  crayonRect(ctx, 130, 600, 130 * easeOut(b), 180, LIM, 10, 6);
  text(ctx, 'POINT', 290, 710, { size: 90, weight: 800, family: 'display', color: LIM });
  text(ctx, 'quick', 920, 710, { size: 60, weight: 700, family: 'body', color: LIM, align: 'right' });
  ctx.restore();
  if (c > 0) {
    ctx.save(); ctx.globalAlpha = c; ctx.translate(CX, 1000); ctx.scale(easeOutBack(c), easeOutBack(c)); ctx.rotate(-0.03);
    crayonRect(ctx, -330, -90, 660, 180, AMB, 10, 9);
    text(ctx, 'look ONCE', 0, 28, { size: 100, weight: 800, family: 'display', color: AMB, align: 'center' });
    ctx.restore();
  }
}

// block helper for diagrams
function block(ctx, x, y, w, h, name, col, { a = 1, sub = '', fill = 0.12, nameSize = 38 } = {}) {
  ctx.save(); ctx.globalAlpha *= a;
  rr(ctx, x, y, w, h, 22); ctx.fillStyle = withAlpha(col, fill); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = col; ctx.stroke();
  text(ctx, name, x + w / 2, y + h / 2 + (sub ? -4 : 14), { size: nameSize, weight: 800, family: 'display', color: DARK.ink, align: 'center' });
  if (sub) label(ctx, sub, x + w / 2, y + h / 2 + 34, { align: 'center', size: 24, color: col, spacing: 2 });
  ctx.restore();
}
function embedStack(ctx, x, y, s, col, a = 1) {
  ctx.save(); ctx.globalAlpha *= a;
  for (let i = 4; i >= 0; i--) { ctx.save(); ctx.translate(x + i * 14, y - i * 14); rr(ctx, 0, 0, s, s, 8); ctx.fillStyle = withAlpha(col, 0.18 + 0.1 * (4 - i)); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke(); ctx.restore(); }
  ctx.restore();
}

function shotSplit(ctx, t, env) {
  const L = env.phase(env.key).local;
  const c1 = clamp(env.cue('student-split', 'encoder') / 0.5), c2 = clamp(env.cue('student-split', 'embedding') / 0.5), c3 = clamp(env.cue('student-light', 'prompt') / 0.5), c4 = clamp(env.cue('student-light', 'decoder') / 0.5), c5 = clamp(env.cue('student-light', 'return') / 0.5);
  photo(ctx, 90, 250, 260, 200, { mask: 0 });
  neonPath(ctx, [[220, 460], [220, 520]], { colour: EME, width: 6, p: c1 });
  // heavy block
  const k = easeOutBack(c1);
  ctx.save(); ctx.translate(220, 650); ctx.scale(k, k); ctx.translate(-220, -650); block(ctx, 70, 530, 300, 240, 'IMAGE ENCODER', AMB, { sub: 'big ViT · once', fill: 0.18, nameSize: 34 }); ctx.restore();
  neonPath(ctx, [[370, 650], [470, 650]], { colour: EME, width: 6, p: c2 });
  embedStack(ctx, 480, 700, 150, EME, c2);
  label(ctx, 'embedding', 560, 770, { align: 'center', color: EME, size: 26, alpha: c2 });
  if (c2 > 0.5) label(ctx, 'stored', 560, 840, { align: 'center', color: DARK.dim, size: 24, alpha: c2 });
  // light side
  block(ctx, 700, 290, 290, 120, 'PROMPT ENC', SKY, { a: c3, sub: 'clicks · boxes', nameSize: 32 });
  [[760, 440], [850, 460], [920, 430]].forEach(([x, y], i) => { const a = clamp(c3 * 2 - i * 0.3); if (a > 0) pointer(ctx, x, y - 30, a * 0.9, i === 1 ? ROSE : SKY); });
  neonPath(ctx, [[845, 410], [845, 520]], { colour: SKY, width: 5, p: c3 });
  block(ctx, 700, 540, 290, 150, 'MASK DECODER', SKY, { a: c4, sub: 'small · fast', nameSize: 32 });
  neonPath(ctx, [[630, 740], [700, 640]], { colour: EME, width: 5, p: c4 });
  if (c5 > 0) {
    const p = easeOut(c5);
    photo(ctx, 640, 780, 350, 270, { mask: p, maskCol: SKY });
    neonPath(ctx, [[845, 690], [845, 780]], { colour: SKY, width: 5, p: c5 });
  }
  label(ctx, 'heavy · once', 220, 820, { align: 'center', color: AMB, alpha: c1, size: 26 });
  label(ctx, 'light · every click', 845, 270, { align: 'center', color: SKY, alpha: c3, size: 26 });
}

function shotClicks(ctx, t, env) {
  const p = env.phase('student-clicks');
  const L = p.local;
  const cx = env.cue('student-clicks', 'another');
  // big encoder greyed + cached embedding
  block(ctx, 90, 280, 360, 180, 'IMAGE ENCODER', AMB, { sub: 'ran once', fill: 0.05, nameSize: 30, a: 0.45 });
  ctx.save(); ctx.globalAlpha = 0.9; embedStack(ctx, 160, 760, 170, EME); ctx.restore();
  label(ctx, 'cached', 245, 840, { align: 'center', color: EME, size: 28 });
  // lock
  text(ctx, '🔒', 440, 420, { size: 0, family: 'body' });
  // clicks flurry with mask results
  const N = 6; let n = 0;
  const base = Math.max(0, L - 0.2);
  const pic = photo(ctx, 500, 260, 480, 400, { mask: clamp(base * 2), maskCol: SKY });
  const spots = [[0.4, 0.4], [0.35, 0.6], [0.55, 0.5], [0.8, 0.76], [0.28, 0.45], [0.5, 0.3]];
  spots.forEach(([fx, fy], i) => { const at = 0.8 + i * 0.9; const k = clamp((L - at) / 0.6); if (k > 0) { n++; pointer(ctx, 500 + fx * 480, 260 + fy * 400, k, i % 2 ? ROSE : '#fff'); } });
  // decoder pulses
  const pulse = (Math.sin(t * 9) * 0.5 + 0.5);
  block(ctx, 520, 730, 440, 120, 'MASK DECODER', SKY, { sub: 'runs per click', nameSize: 32, fill: 0.12 + 0.12 * pulse * (n > 0 ? 1 : 0) });
  neonPath(ctx, [[330, 820], [520, 800]], { colour: EME, width: 5, p: clamp(L / 0.8) });
  // counters
  glass(ctx, 90, 940, 400, 170, { accent: 'amber', rim: 0.4 });
  label(ctx, 'encoder runs', 120, 990, { color: AMB, size: 24 }); text(ctx, '1', 460, 1080, { size: 100, weight: 800, family: 'mono', color: DARK.ink, align: 'right' });
  glass(ctx, 590, 940, 400, 170, { accent: 'sky', rim: 0.8 });
  label(ctx, 'decoder runs', 620, 990, { color: SKY, size: 24 }); text(ctx, `${Math.max(1, n)}`, 960, 1080, { size: 100, weight: 800, family: 'mono', color: SKY, align: 'right' });
}

function shotExpEnc(ctx, t, env) {
  const L = env.phase('expert-encoder').local;
  const c1 = clamp(env.cue('expert-encoder', 'encoder') / 0.5), c2 = clamp(env.cue('expert-encoder', 'sixty') / 0.5), c3 = clamp(env.cue('expert-encoder', 'channel') / 0.5);
  // input tensor
  ctx.save(); ctx.translate(90, 360);
  ctx.strokeStyle = SKY; ctx.lineWidth = 2; ctx.fillStyle = withAlpha(SKY, 0.1);
  ctx.beginPath(); ctx.rect(0, 0, 230, 230); ctx.fill(); ctx.stroke(); text(ctx, '1024 × 1024 × 3', 115, 280, { size: 28, weight: 600, family: 'mono', color: SKY, align: 'center' });
  ctx.restore();
  neonPath(ctx, [[330, 475], [410, 475]], { colour: SKY, width: 3, p: c1, blur: 8 });
  ctx.save(); ctx.globalAlpha = c1; ctx.strokeStyle = AMB; ctx.lineWidth = 3; ctx.fillStyle = withAlpha(AMB, 0.1); rr(ctx, 410, 360, 210, 230, 14); ctx.fill(); ctx.stroke();
  text(ctx, 'ViT', 515, 460, { size: 54, weight: 300, family: 'mono', color: AMB, align: 'center' }); text(ctx, 'MAE pretrained', 515, 510, { size: 26, weight: 600, family: 'mono', color: DARK.dim, align: 'center' }); text(ctx, 'once / image', 515, 548, { size: 24, weight: 600, family: 'mono', color: DARK.dim, align: 'center' });
  ctx.restore();
  neonPath(ctx, [[620, 475], [700, 475]], { colour: AMB, width: 3, p: c2, blur: 8 });
  // 64x64 grid
  const gs = 210;
  ctx.save(); ctx.translate(710, 370); ctx.globalAlpha = c2;
  ctx.strokeStyle = withAlpha(EME, 0.7); ctx.lineWidth = 1;
  for (let i = 0; i <= 16; i++) { ctx.beginPath(); ctx.moveTo(i * gs / 16, 0); ctx.lineTo(i * gs / 16, gs); ctx.moveTo(0, i * gs / 16); ctx.lineTo(gs, i * gs / 16); ctx.stroke(); }
  ctx.restore();
  // channel stack depth
  for (let i = 0; i < 6 * c3; i++) { ctx.save(); ctx.globalAlpha = 0.5; ctx.translate(710 + 12 + i * 10, 370 - 12 - i * 10); ctx.strokeStyle = withAlpha(EME, 0.5); ctx.strokeRect(0, 0, gs, gs); ctx.restore(); }
  text(ctx, '64 × 64 × 256', 810, 650, { size: 32, weight: 600, family: 'mono', color: EME, align: 'center', alpha: c2 });
  // formula strip
  glass(ctx, 90, 780, 900, 300, { accent: 'sky', rim: 0.3 });
  const lines = [['input', '1024² × 3'], ['patch', '16 × 16  →  64² tokens'], ['output', 'C = 256 per location']];
  lines.forEach(([a, b], i) => { const at = clamp((L - 2.5 - i * 0.9) / 0.4); label(ctx, a, 130, 860 + i * 80, { color: DARK.dim, alpha: at, size: 26 }); text(ctx, b, 310, 868 + i * 80, { size: 38, weight: 600, family: 'mono', color: DARK.ink, alpha: at }); });
}

function shotExpDec(ctx, t, env) {
  const L = env.phase('expert-decoder').local;
  const c1 = clamp(env.cue('expert-decoder', 'small') / 0.5), c2 = clamp(env.cue('expert-decoder', 'attend') / 0.5), c3 = clamp(env.cue('expert-decoder', 'candidate') / 0.5), c4 = clamp(env.cue('expert-decoder', 'ambiguity') / 0.5), c5 = clamp(env.cue('expert-decoder', 'fifty') / 0.5);
  // two layers
  ['layer 1', 'layer 2'].forEach((n, i) => {
    const y = 280 + i * 220; const a = clamp(c1 * 2 - i * 0.6);
    ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = SKY; ctx.lineWidth = 2; rr(ctx, 90, y, 900, 170, 14); ctx.fillStyle = withAlpha(SKY, 0.07); ctx.fill(); ctx.stroke();
    label(ctx, n, 120, y + 40, { color: SKY, size: 24 });
    // tokens
    for (let j = 0; j < 5; j++) { rr(ctx, 130 + j * 56, y + 80, 40, 60, 6); ctx.fillStyle = withAlpha(ROSE, 0.6); ctx.fill(); }
    label(ctx, 'prompt tokens', 130, y + 165, { size: 20, color: ROSE, spacing: 1 });
    for (let j = 0; j < 8; j++) for (let k = 0; k < 3; k++) { ctx.fillStyle = withAlpha(EME, 0.5); ctx.fillRect(560 + j * 50, y + 70 + k * 30, 42, 22); }
    label(ctx, 'image features', 560, y + 165, { size: 20, color: EME, spacing: 1 });
    // attention arcs both ways
    if (c2 > 0) for (let j = 0; j < 5; j++) { ctx.strokeStyle = withAlpha(AMB, 0.55 * c2); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(150 + j * 56, y + 80); ctx.quadraticCurveTo(450, y + 10 - j * 3, 580 + ((j * 3 + i) % 8) * 50, y + 70); ctx.stroke(); }
    ctx.restore();
  });
  // three masks with scores
  const scores = [0.93, 0.81, 0.46];
  const names = ['part', 'object', 'group'];
  for (let i = 0; i < 3; i++) {
    const a = easeOutBack(clamp(c3 * 1.5 - i * 0.25)); if (a <= 0) continue;
    const x = 110 + i * 300; ctx.save(); ctx.translate(x + 120, 840); ctx.scale(a, a); ctx.translate(-120, -90);
    const p = photo(ctx, 0, 0, 240, 190, { mask: 0.9, maskCol: [SKY, VIO, LIM][i] });
    ctx.restore();
    text(ctx, scores[i].toFixed(2), x + 120, 1010, { size: 44, weight: 800, family: 'mono', color: DARK.ink, align: 'center', alpha: clamp(a) });
    label(ctx, names[i], x + 120, 1050, { align: 'center', size: 22, color: DARK.dim, alpha: c4 });
  }
  glass(ctx, 560, 1075, 430, 84, { accent: 'lime', alpha: c5 });
  text(ctx, '≈ 50 ms · browser CPU', 775, 1130, { size: 34, weight: 700, family: 'mono', color: LIM, align: 'center', alpha: c5 });
}

function shotFrozen(ctx, t, env) {
  const L = env.phase('expert-frozen').local;
  const c1 = clamp(env.cue('expert-frozen', 'frozen') / 0.4), c2 = clamp(env.cue('expert-frozen', 'zero') / 0.5), c3 = clamp(env.cue('expert-frozen', 'nothing') / 0.5);
  // weight matrix with lock
  const s = 40, x0 = CX - 4 * s, y0 = 360;
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const v = (Math.sin(i * 1.7 + j * 2.3) + 1) / 2; ctx.fillStyle = withAlpha(SKY, 0.15 + 0.6 * v); ctx.fillRect(x0 + i * s + 2, y0 + j * s + 2, s - 4, s - 4); }
  ctx.save(); ctx.strokeStyle = SKY; ctx.lineWidth = 3; ctx.strokeRect(x0, y0, 8 * s, 8 * s); ctx.restore();
  // ice shimmer
  ctx.save(); ctx.globalAlpha = 0.45 * c1; const g = ctx.createLinearGradient(x0, y0, x0 + 8 * s, y0 + 8 * s); g.addColorStop(0, '#bfe9ff'); g.addColorStop(1, '#4da8ff'); ctx.fillStyle = g; ctx.fillRect(x0, y0, 8 * s, 8 * s); ctx.restore();
  glow(ctx, SKY, 30, () => text(ctx, 'FROZEN', CX, 300, { size: 64, weight: 800, family: 'mono', color: DARK.ink, align: 'center', alpha: c1, letterSpacing: 8 }));
  // three users, same model
  for (let i = 0; i < 3; i++) {
    const a = clamp(c3 * 1.6 - i * 0.3); const x = 250 + i * 290;
    ctx.save(); ctx.globalAlpha = a; neonPath(ctx, [[x, 880], [CX, 700]], { colour: 'rgba(120,200,255,0.5)', width: 4, blur: 6 });
    ctx.beginPath(); ctx.arc(x, 930, 44, 0, 7); ctx.fillStyle = withAlpha([AMB, ROSE, LIM][i], 0.8); ctx.fill();
    label(ctx, `user ${i + 1}`, x, 1030, { align: 'center', size: 24, color: DARK.dim });
    ctx.restore();
  }
  label(ctx, 'zero-shot · no per-user retraining', CX, 1130, { align: 'center', color: SKY, size: 28, alpha: c2 });
}

function shotThread(ctx, t, env) {
  const L = env.phase('thread').local;
  const rows = [['CRAYON', AMB, 300], ['DIAGRAM', EME, 590], ['BLUEPRINT', SKY, 880]];
  rows.forEach(([nm, col, y], i) => {
    const a = easeOutBack(clamp(env.cue('thread', 'same') / 0.4 - i * 0.25 + 0.2 * (i === 0 ? 1 : 0)));
    const k = clamp(a); if (k <= 0) return;
    ctx.save(); ctx.translate(CX, y + 110); ctx.scale(k, k); ctx.translate(-CX, -y - 110);
    if (i === 0) { crayonRect(ctx, 100, y, 880, 220, col, 8, 4 + i); }
    if (i === 1) { rr(ctx, 100, y, 880, 220, 22); ctx.fillStyle = withAlpha(col, 0.1); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.stroke(); }
    if (i === 2) { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.strokeRect(100, y, 880, 220); ctx.setLineDash([6, 8]); ctx.strokeRect(112, y + 12, 856, 196); ctx.setLineDash([]); }
    // mini heavy-once / many-light
    const heavy = (x) => { if (i === 0) crayonCircle(ctx, x, y + 110, 52, col, 8, 7 + i); else { ctx.fillStyle = withAlpha(col, 0.3); ctx.fillRect(x - 55, y + 55, 110, 110); ctx.strokeStyle = col; ctx.lineWidth = i === 2 ? 2 : 4; ctx.strokeRect(x - 55, y + 55, 110, 110); } };
    heavy(220);
    for (let j = 0; j < 4; j++) { const px = 470 + j * 120; ctx.beginPath(); ctx.arc(px, y + 110, 18, 0, 7); ctx.fillStyle = col; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 - j * 0.8) ** 2; ctx.fill(); ctx.globalAlpha = 1; }
    ctx.strokeStyle = withAlpha(col, 0.6); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(290, y + 110); ctx.lineTo(430, y + 110); ctx.stroke();
    label(ctx, nm, 130, y + 40, { color: col, size: 26 });
    label(ctx, 'once', 220, y + 200, { color: DARK.dim, size: 22, align: 'center' }); label(ctx, 'many · cheap', 650, y + 200, { color: DARK.dim, size: 22, align: 'center' });
    ctx.restore();
  });
}

function shotLock(ctx, t, env) {
  const a = clamp(env.cue('lock', 'encode') / 0.5 + 0.3), b = clamp(env.cue('lock', 'prompt') / 0.5 + 0.2);
  bigType(ctx, 'ENCODE ONCE.', CX, 560, { size: 130, p: a, glowColor: AMB, glowBlur: 24, color: AMB });
  if (env.cue('lock', 'prompt') > -0.3) bigType(ctx, 'PROMPT', CX, 760, { size: 150, p: b, glowColor: SKY, glowBlur: 24, color: SKY });
  if (env.cue('lock', 'forever') > -0.3) bigType(ctx, 'FOREVER.', CX, 910, { size: 150, p: clamp(env.cue('lock', 'forever') / 0.6 + 0.3), glowColor: LIM, glowBlur: 24, color: LIM });
}

const SHOTS = { hook: shotHook, level1: shotLevel, 'kid-look': shotKidLook, 'kid-rule': shotKidRule, level2: shotLevel, 'student-split': shotSplit, 'student-light': shotSplit, 'student-clicks': shotClicks, level3: shotLevel, 'expert-encoder': shotExpEnc, 'expert-decoder': shotExpDec, 'expert-frozen': shotFrozen, thread: shotThread, lock: shotLock };

export default defineVideo({
  id: 39,
  accent: 'emerald',
  backdrop: false,
  draw(ctx, t, env) {
    const lvl = LEVEL[env.key] ?? 0;
    const S = STYLE[lvl];
    stage(ctx, t, S);
    if (lvl === 1) particles(ctx, t, { n: 16, colour: AMB, alpha: 0.18, speed: 8, size: 3 });
    ctx.save();
    camera(ctx, { zoom: 1 + 0.01 * Math.sin(t * 0.4), t });
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    ctx.restore();
    if (lvl > 0 && !/^level/.test(env.key)) levelPill(ctx, lvl, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.25) * 0.5, { kind: /^level/.test(env.key) ? 'wipe' : 'flash', colour: '#0a0d14' });
    vignette(ctx, 0.6);
    grain(ctx, t, lvl === 1 ? 0.09 : 0.04);
  },
});
