// Q50 · "Why hide 75%?" — format: pause-predict. Freeze-frame, countdown, reveal.
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  glow, camera, grain, vignette, transition, rr, text, label, rng, bigType, spotlight,
} from '../lib/kit.js';

const CX = W / 2;
const SKY = NEON.sky || '#4DB8FF';
const AMB = NEON.amber;
const ROSE = NEON.rose;
const LIME = NEON.lime || '#B6F24D';
const N = 8, PS = 92, PX = CX - (N * PS) / 2, PY = 300; // patch grid origin (736 px square)

// a small procedural photo
function photo(ctx, x, y, s, t) {
  ctx.save();
  ctx.beginPath(); rr(ctx, x, y, s, s, 14); ctx.clip();
  const g = ctx.createLinearGradient(0, y, 0, y + s);
  g.addColorStop(0, '#2A5BD7'); g.addColorStop(0.55, '#F0A06A'); g.addColorStop(1, '#1D2A3A');
  ctx.fillStyle = g; ctx.fillRect(x, y, s, s);
  ctx.fillStyle = '#FFE9A8'; ctx.beginPath(); ctx.arc(x + s * 0.72, y + s * 0.3, s * 0.09, 0, 7); ctx.fill();
  ctx.fillStyle = '#2B4A3B'; ctx.beginPath(); ctx.moveTo(x, y + s * 0.75); ctx.quadraticCurveTo(x + s * 0.3, y + s * 0.45, x + s * 0.65, y + s * 0.78); ctx.lineTo(x + s * 0.65, y + s); ctx.lineTo(x, y + s); ctx.fill();
  ctx.fillStyle = '#1F3328'; ctx.beginPath(); ctx.moveTo(x + s * 0.4, y + s * 0.85); ctx.quadraticCurveTo(x + s * 0.8, y + s * 0.55, x + s, y + s * 0.8); ctx.lineTo(x + s, y + s); ctx.lineTo(x + s * 0.4, y + s); ctx.fill();
  // house
  ctx.fillStyle = '#E8DCC8'; ctx.fillRect(x + s * 0.52, y + s * 0.62, s * 0.2, s * 0.15);
  ctx.fillStyle = '#B44B3C'; ctx.beginPath(); ctx.moveTo(x + s * 0.5, y + s * 0.62); ctx.lineTo(x + s * 0.62, y + s * 0.52); ctx.lineTo(x + s * 0.74, y + s * 0.62); ctx.fill();
  // tree
  ctx.fillStyle = '#5B3A29'; ctx.fillRect(x + s * 0.17, y + s * 0.6, s * 0.03, s * 0.16);
  ctx.fillStyle = '#3F8F4F'; ctx.beginPath(); ctx.arc(x + s * 0.185, y + s * 0.55, s * 0.09, 0, 7); ctx.fill();
  ctx.restore();
}

// deterministic mask order (random permutation of 64 patches)
const ORDER = (() => { const r = rng(50); const a = Array.from({ length: 64 }, (_, i) => i); for (let i = 63; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; })();
const RANK = (() => { const m = new Array(64); ORDER.forEach((p, i) => { m[p] = i; }); return m; })();

/** Draw the photo with `count` patches (by ORDER) masked. */
function maskedPhoto(ctx, t, count, { x = PX, y = PY, ps = PS, blurFill = 0, tokenCol = '#0B1220', grid = true, hl = -1 } = {}) {
  const s = ps * N;
  photo(ctx, x, y, s, t);
  for (let p = 0; p < 64; p++) {
    const c = p % N, r = Math.floor(p / N);
    const px = x + c * ps, py = y + r * ps;
    const masked = RANK[p] < count;
    if (masked) {
      ctx.fillStyle = tokenCol; ctx.fillRect(px + 1, py + 1, ps - 2, ps - 2);
      if (blurFill > 0) { ctx.globalAlpha = blurFill; ctx.fillStyle = 'rgba(180,150,120,0.8)'; ctx.fillRect(px + 1, py + 1, ps - 2, ps - 2); ctx.globalAlpha = 1; }
      else { ctx.strokeStyle = 'rgba(77,184,255,0.35)'; ctx.lineWidth = 2; ctx.strokeRect(px + 8, py + 8, ps - 16, ps - 16); }
    }
  }
  if (grid) {
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.5;
    for (let i = 0; i <= N; i++) { ctx.beginPath(); ctx.moveTo(x + i * ps, y); ctx.lineTo(x + i * ps, y + s); ctx.moveTo(x, y + i * ps); ctx.lineTo(x + s, y + i * ps); ctx.stroke(); }
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 4; rr(ctx, x, y, s, s, 14); ctx.stroke();
}

function pctBadge(ctx, pct, x, y, col = SKY, size = 120) {
  glow(ctx, col, 30, () => text(ctx, `${Math.round(pct)}%`, x, y, { size, weight: 800, color: DARK.ink, align: 'center', baseline: 'middle' }));
}

// ── beats ────────────────────────────────────────────────────────────────────

function hook(ctx, t, env) {
  const ph = env.phase('hook');
  const k = clamp((ph.local - 0.15) / Math.max(0.5, ph.dur - 0.6));
  const count = Math.round(easeOut(k) * 48);
  ctx.save();
  camera(ctx, { zoom: lerp(1.1, 1, easeOut(clamp(ph.local / 1.5))), t });
  maskedPhoto(ctx, t, count);
  pctBadge(ctx, (count / 64) * 100, CX, 1130, SKY, 110);
  ctx.restore();
  label(ctx, 'hidden', CX, 1215, { align: 'center', color: DARK.dim });
}

function setup(ctx, t, env) {
  const ph = env.phase('setup');
  maskedPhoto(ctx, t, 48, { x: CX - 270, y: 240, ps: 68 });
  const paint = easeOut(clamp(env.cue('setup', 'paint') / 1.2));
  // image vs text masking rates
  const bw = 800, bx = CX - bw / 2;
  const rows = [['IMAGES · MAE', 75, SKY, 880, 'hide'], ['TEXT · BERT-style', 15, AMB, 1010, 'fifteen']];
  rows.forEach(([name, pct, col, y, cue]) => {
    const p = easeOut(clamp(env.cue('setup', cue === 'hide' ? 'hide' : 'fifteen') / 0.9));
    label(ctx, name, bx, y - 18, { color: col, size: 28 });
    rr(ctx, bx, y, bw, 46, 14); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
    rr(ctx, bx, y, Math.max(8, bw * (pct / 100) * p), 46, 14); ctx.fillStyle = col; ctx.fill();
    text(ctx, `${Math.round(pct * p)}%`, bx + bw * (pct / 100) * p + 14, y + 38, { size: 40, weight: 800, family: 'mono', color: DARK.ink, alpha: p });
  });
  // arrow "paint back"
  if (paint > 0) {
    ctx.save(); ctx.globalAlpha = paint;
    text(ctx, 'paint it back', CX, 810, { size: 44, weight: 800, family: 'mono', color: SKY, align: 'center' });
    ctx.restore();
  }
}

function question(ctx, t, env) {
  const ph = env.phase('question');
  ctx.save();
  camera(ctx, { zoom: lerp(1, 1.04, clamp(ph.p)), t });
  maskedPhoto(ctx, t, 16, { y: 280 });
  ctx.restore();
  glow(ctx, SKY, 30, () => text(ctx, '25% hidden', CX, 1085, { size: 84, weight: 800, color: DARK.ink, align: 'center' }));
  const pw = env.cue('question', 'pause');
  if (pw > -0.2) {
    const k = easeOutBack(clamp((pw + 0.2) / 0.4));
    ctx.save(); ctx.translate(CX, 1170); ctx.scale(k, k);
    ctx.fillStyle = AMB; rr(ctx, -70, -34, 40, 68, 8); ctx.fill(); rr(ctx, 30, -34, 40, 68, 8); ctx.fill();
    ctx.restore();
  }
  // better / worse as a see-saw
  const b = easeOut(clamp(env.cue('question', 'better') / 0.4));
  const w = easeOut(clamp(env.cue('question', 'worse') / 0.4));
  const tilt = Math.sin(t * 2.2) * 0.07;
  ctx.save(); ctx.translate(CX, 205); ctx.rotate(tilt);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-330, 0); ctx.lineTo(330, 0); ctx.stroke();
  text(ctx, 'LEARNS BETTER?', -190, -26, { size: 34, weight: 800, family: 'mono', color: LIME, align: 'center', alpha: b });
  text(ctx, 'WORSE?', 220, -26, { size: 34, weight: 800, family: 'mono', color: ROSE, align: 'center', alpha: w });
  ctx.restore();
}

function count(ctx, t, env) {
  const ph = env.phase('count');
  const k = ph.local / ph.dur;
  // desaturated freeze-frame look: the photo, dimmed, with pause bars
  ctx.save();
  ctx.globalAlpha = 0.45;
  maskedPhoto(ctx, t, 16, { y: 280, grid: false });
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(8,12,22,0.62)'; ctx.fillRect(0, 0, W, H);
  ctx.restore();
  const step = Math.min(2, Math.floor(k * 3));
  const digit = 3 - step;
  const local = (k * 3) % 1;
  const sc = lerp(1.35, 0.9, easeOut(local));
  // ring
  ctx.save(); ctx.translate(CX, 700);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 16; ctx.beginPath(); ctx.arc(0, 0, 330, 0, 7); ctx.stroke();
  ctx.strokeStyle = SKY; ctx.lineCap = 'round'; ctx.lineWidth = 16; ctx.beginPath(); ctx.arc(0, 0, 330, -Math.PI / 2, -Math.PI / 2 + (1 - local) * Math.PI * 2); ctx.stroke();
  ctx.scale(sc, sc);
  ctx.globalAlpha = clamp(1.2 - local * 0.5);
  glow(ctx, SKY, 70, () => text(ctx, String(digit), 0, 0, { size: 620, weight: 800, color: DARK.ink, align: 'center', baseline: 'middle' }));
  ctx.restore();
  // paused marker + prompt
  ctx.fillStyle = AMB; rr(ctx, 70, 160, 20, 56, 6); ctx.fill(); rr(ctx, 104, 160, 20, 56, 6); ctx.fill();
  label(ctx, 'paused · make your guess', 150, 200, { color: AMB, size: 30 });
  label(ctx, 'better or worse?', CX, 1130, { align: 'center', color: DARK.ink, size: 40, alpha: 0.9 });
}

function reveal(ctx, t, env) {
  const ph = env.phase('reveal');
  maskedPhoto(ctx, t, 16, { y: 300, blurFill: easeOut(clamp(ph.local / 1.4)) });
  const k = clamp(ph.local / 0.3);
  ctx.save(); ctx.translate(CX, 200); ctx.scale(lerp(1.8, 1, easeOut(k)), lerp(1.8, 1, easeOut(k))); ctx.globalAlpha = clamp(k * 3);
  glow(ctx, ROSE, 50, () => text(ctx, 'WORSE.', 0, 0, { size: 190, weight: 800, color: ROSE, align: 'center', baseline: 'middle' }));
  ctx.restore();
  const tr = env.cue('reveal', 'trivial');
  if (tr > -0.1) text(ctx, 'trivial', CX, 1110, { size: 90, weight: 800, color: AMB, align: 'center', alpha: clamp((tr + 0.1) / 0.3) });
}

function why(ctx, t, env) {
  const ph = env.phase('why');
  // zoom into one masked patch and its 8 neighbours
  const s = 250, x0 = CX - 1.5 * s, y0 = 320;
  const cols = [['#6C86D8', '#7D92DC', '#8E9ADA'], ['#6F88D4', null, '#9097D6'], ['#7490D0', '#8296D2', '#9298D0']];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const colr = cols[r][c];
    const x = x0 + c * s, y = y0 + r * s;
    if (colr) { ctx.fillStyle = colr; ctx.fillRect(x, y, s - 6, s - 6); }
    else {
      ctx.fillStyle = '#0B1220'; ctx.fillRect(x, y, s - 6, s - 6);
      const fillP = easeOut(clamp(env.cue('why', 'blur') / 1.0));
      ctx.globalAlpha = fillP; ctx.fillStyle = '#8090D4'; ctx.fillRect(x, y, s - 6, s - 6); ctx.globalAlpha = 1;
      text(ctx, fillP > 0.7 ? 'avg' : '?', x + s / 2, y + s / 2, { size: 100, weight: 800, family: 'mono', color: DARK.ink, align: 'center', baseline: 'middle' });
    }
  }
  // arrows from neighbours inward
  const a = easeOut(clamp(env.cue('why', 'neighbors') / 0.8));
  ctx.strokeStyle = SKY; ctx.lineWidth = 7; ctx.lineCap = 'round';
  [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]].forEach(([c, r]) => {
    const fx = x0 + c * s + s / 2, fy = y0 + r * s + s / 2, tx = x0 + s * 1.5, ty = y0 + s * 1.5;
    ctx.globalAlpha = a; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(lerp(fx, tx, 0.55 * a), lerp(fy, ty, 0.55 * a)); ctx.stroke();
  });
  ctx.globalAlpha = 1;
  label(ctx, 'neighbours ≈ identical', CX, 270, { align: 'center', color: SKY, size: 34 });
  const n = env.cue('why', 'nothing');
  if (n > -0.1) text(ctx, 'nothing learned', CX, 1130, { size: 80, weight: 800, color: ROSE, align: 'center', alpha: clamp((n + 0.1) / 0.3) });
}

function mask(ctx, t, env) {
  const ph = env.phase('mask');
  const k = easeOut(clamp((ph.local - 0.1) / 1.2));
  const count = Math.round(lerp(16, 48, k));
  maskedPhoto(ctx, t, count, { x: CX - 230, y: 230, ps: 57.5, grid: true });
  // encoder sees only visible patches
  const ey = 800;
  const e = easeOut(clamp(env.cue('mask', 'encoder') / 0.6));
  text(ctx, 'visible 25% → encoder', CX, ey - 20, { size: 38, weight: 800, family: 'mono', color: SKY, align: 'center', alpha: clamp(e + (env.cue('mask', 'understand') > 0 ? 1 : 0)) });
  const vis = ORDER.slice(48);
  vis.forEach((p, i) => {
    const x = CX - 8 * 48 + i * 96 * 0.5 * 2 / 2 + 0;
    const px = CX - 8 * 62 + i * 62 + 4;
    const py = lerp(ey, ey + 150, e);
    ctx.save(); ctx.globalAlpha = e;
    rr(ctx, px, py, 54, 54, 10); ctx.fillStyle = `hsl(${(p * 17) % 360},55%,52%)`; ctx.fill();
    ctx.restore();
  });
  const bx = CX - 450;
  rr(ctx, bx, 1000 + 0, 900, 100, 22); ctx.fillStyle = 'rgba(77,184,255,0.12)'; ctx.fill(); ctx.strokeStyle = SKY; ctx.lineWidth = 4; ctx.globalAlpha = e; ctx.stroke(); ctx.globalAlpha = 1;
  text(ctx, 'ENCODER · only 16 of 64 patches', CX, 1066, { size: 40, weight: 800, family: 'mono', color: DARK.ink, align: 'center', alpha: e, maxWidth: 860 });
  pctBadge(ctx, 75, CX + 360, 190, SKY, 90);
}

function tally(ctx, t, env) {
  const ph = env.phase('tally');
  const k = easeOutBack(clamp(ph.local / 0.5));
  ctx.save(); ctx.translate(CX, 300); ctx.scale(k, k);
  text(ctx, 'DID YOU GET IT?', 0, 0, { size: 112, weight: 800, color: DARK.ink, align: 'center', baseline: 'middle', maxWidth: 960 });
  ctx.restore();
  const rows = [
    ['small gaps', 'easy: copy the neighbours', ROSE, 'images are redundant', 'redundant'],
    ['big gaps', 'hard: must understand', LIME, 'so hide a lot', 'hide'],
  ];
  rows.forEach(([a, b, col, tail, cue], i) => {
    const y = 480 + i * 270;
    const p = easeOutBack(clamp(env.cue('tally', i ? 'small' : 'redundant') / 0.5));
    const q = i === 0 ? clamp(ph.local / 0.5 - 0.5) : clamp((ph.local / ph.dur - 0.3) / 0.2);
    const kk = i === 0 ? clamp((ph.local - 0.5) / 0.4) : q;
    ctx.save(); ctx.globalAlpha = kk; ctx.translate(0, (1 - kk) * 60);
    rr(ctx, 90, y, W - 180, 220, 28); ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.stroke();
    text(ctx, a.toUpperCase(), 140, y + 90, { size: 62, weight: 800, color: col });
    text(ctx, b, 140, y + 160, { size: 40, weight: 700, family: 'mono', color: DARK.dim, maxWidth: 780 });
    // tick / cross
    ctx.strokeStyle = col; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.beginPath();
    if (i === 0) { ctx.moveTo(880, y + 70); ctx.lineTo(960, y + 150); ctx.moveTo(960, y + 70); ctx.lineTo(880, y + 150); }
    else { ctx.moveTo(870, y + 110); ctx.lineTo(910, y + 150); ctx.lineTo(970, y + 70); }
    ctx.stroke();
    ctx.restore();
  });
}

function lock(ctx, t, env) {
  const ph = env.phase('lock');
  ctx.save();
  camera(ctx, { zoom: lerp(1.08, 1, easeOut(clamp(ph.local / 1.4))), t });
  maskedPhoto(ctx, t, 48, { x: CX - 230, y: 700, ps: 57.5, grid: false });
  bigType(ctx, 'EASY PUZZLES', CX, 300, { size: 128, p: clamp(ph.local / 0.7), glowColor: SKY });
  bigType(ctx, 'TEACH NOTHING.', CX, 450, { size: 128, p: clamp((ph.local - 0.1) / 0.8), color: 'rgba(255,255,255,0.65)' });
  const h = env.cue('lock', 'hide');
  if (h > -0.5) bigType(ctx, 'HIDE MORE.', CX, 600, { size: 150, p: clamp(h / 0.5 + 0.5), color: AMB, glowColor: AMB, mode: 'scale' });
  ctx.restore();
}

const SHOTS = { hook, setup, question, count, reveal, why, mask, tally, lock };

export default defineVideo({
  id: 50,
  accent: 'sky',
  backdrop: { style: 'void', glow: 0.5, glowAt: [W * 0.5, H * 0.3] },
  draw(ctx, t, env) {
    (SHOTS[env.key] || lock)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.2) * 0.5, { kind: 'flash', colour: '#BFE6FF' });
    vignette(ctx, env.is('count') ? 0.95 : 0.55);
    grain(ctx, t, env.is('count') ? 0.16 : 0.05);
  },
});
