// Q08 · Catch More, Trust Less — format: paradox (mirror composition, dreamy).
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut, rng,
  bigType, label, glass, glow, particles, grain, vignette, transition, rr, text, spotlight,
} from '../lib/kit.js';

const REC = NEON.teal;
const PRE = NEON.rose;
const AC = NEON.violet;
const CX = W / 2;
const MIRROR_Y = 640;
// descending-score order; 1 = real positive
const SEQ = [1, 1, 1, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0];
const TOTAL_P = SEQ.reduce((a, b) => a + b, 0);
const tp = (k) => SEQ.slice(0, Math.round(k)).reduce((a, b) => a + b, 0);

/** Draw fn upright, then flipped below the mirror line with a fade. */
function mirrored(ctx, fn, { y = MIRROR_Y, refl = 0.28, fade = 420 } = {}) {
  fn();
  ctx.save();
  ctx.translate(0, y * 2);
  ctx.scale(1, -1);
  ctx.globalAlpha *= refl;
  fn();
  ctx.restore();
}
function mirrorLine(ctx, a = 1, y = MIRROR_Y) {
  const g = ctx.createLinearGradient(80, 0, W - 80, 0);
  g.addColorStop(0, 'rgba(185,131,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${0.7 * a})`); g.addColorStop(1, 'rgba(185,131,255,0)');
  ctx.fillStyle = g; ctx.fillRect(80, y - 2, W - 160, 4);
}

function statement(ctx, t, env, key, top, bottom, col) {
  const l = env.phase(key).local;
  const p = clamp(l / 0.8);
  spotlight(ctx, CX, MIRROR_Y - 140, 600, 0.25);
  mirrored(ctx, () => {
    label(ctx, top, CX, MIRROR_Y - 330, { align: 'center', color: DARK.dim, size: 28, spacing: 8, alpha: p });
    bigType(ctx, bottom[0], CX, MIRROR_Y - 190, { size: 128, p, mode: 'blur', color: DARK.ink, glowColor: col });
    bigType(ctx, bottom[1], CX, MIRROR_Y - 50, { size: 128, p: clamp((l - 0.25) / 0.8), mode: 'blur', color: col, glowColor: col });
  }, { refl: 0.35 });
  mirrorLine(ctx, p);
}

function shotOne(ctx, t, env) {
  statement(ctx, t, env, 'one', 'statement one', ['CATCH MORE', 'OF THE REAL'], REC);
}
function shotTwo(ctx, t, env) {
  statement(ctx, t, env, 'two', 'statement two', ['MORE ALARMS', 'ARE FALSE'], PRE);
}

function seal(ctx, t, x, y, r, a = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(t * 0.25); ctx.globalAlpha *= a;
  glow(ctx, REC, 22, () => { ctx.beginPath(); ctx.arc(0, 0, r, Math.PI / 2, Math.PI * 1.5); ctx.fillStyle = REC + '44'; ctx.fill(); ctx.strokeStyle = REC; ctx.lineWidth = 6; ctx.stroke(); });
  glow(ctx, PRE, 22, () => { ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); ctx.fillStyle = PRE + '44'; ctx.fill(); ctx.strokeStyle = PRE; ctx.lineWidth = 6; ctx.stroke(); });
  ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
  // interlocking dots
  ctx.beginPath(); ctx.arc(0, -r / 2, r / 6, 0, 7); ctx.fillStyle = PRE; ctx.fill();
  ctx.beginPath(); ctx.arc(0, r / 2, r / 6, 0, 7); ctx.fillStyle = REC; ctx.fill();
  ctx.restore();
}

function shotBoth(ctx, t, env) {
  const l = env.phase('both').local;
  const k = easeOutBack(clamp(l / 0.9));
  seal(ctx, t, CX, 560, 210 * k, 1);
  mirrored(ctx, () => {
    text(ctx, 'catch more', CX - 250, 790, { size: 50, weight: 800, family: 'display', color: REC, align: 'center', alpha: clamp(l / 0.5) });
    text(ctx, 'trust less', CX + 250, 790, { size: 50, weight: 800, family: 'display', color: PRE, align: 'center', alpha: clamp(l / 0.5) });
  }, { y: 840, refl: 0.3 });
  const a = clamp(env.cue('both', 'how') / 0.4);
  bigType(ctx, 'HOW?', CX, 1110, { size: 140, p: a, mode: 'scale', color: DARK.ink, glowColor: AC });
}

/** The ranked strip + threshold. k = number of items flagged positive (float). */
function strip(ctx, t, o) {
  const { k = 5, reveal = 1, hiP = 0, hiFlag = 0, mark = 1 } = o;
  const x0 = 118, step = 56, y = MIRROR_Y;
  // flagged-zone shade
  const cutX = x0 + (k - 0.5) * step + step / 2 - step / 2;
  ctx.fillStyle = AC + '20';
  ctx.fillRect(x0 - step / 2, y - 70, (cutX + step / 2 - (x0 - step / 2)) - step / 2 + step / 2 - step / 2, 140);
  SEQ.forEach((v, i) => {
    const q = easeOutBack(clamp(reveal * 2.4 - i * 0.07));
    if (q <= 0) return;
    const x = x0 + i * step;
    const flagged = i < Math.round(k) - 0 && i + 0.5 < k + 0.0;
    const crossing = Math.abs(i + 0.5 - k) < 0.6;
    const r = 22 * q * (crossing ? 1.15 : 1);
    const dim = flagged ? 1 : 0.4;
    ctx.save(); ctx.globalAlpha = dim;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
    if (v) { ctx.fillStyle = REC; ctx.fill(); }
    else { ctx.lineWidth = 6; ctx.strokeStyle = PRE; ctx.stroke(); }
    ctx.restore();
    if (hiP > 0 && v) { ctx.save(); ctx.globalAlpha = hiP * 0.8; ctx.beginPath(); ctx.arc(x, y, 34, 0, 7); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore(); }
  });
  // threshold line
  const tx = x0 + (k - 0.5) * step + 0; // between item k-1 and k
  const lx = x0 + (k - 1) * step + step / 2;
  glow(ctx, '#fff', 20, () => { ctx.fillStyle = '#fff'; ctx.fillRect(lx - 3, y - 92, 6, 184); });
  label(ctx, 'threshold', lx, y - 106, { align: 'center', size: 22, color: '#fff' });
  label(ctx, 'high score', x0 - 28, y + 78, { size: 20, color: DARK.dim });
  label(ctx, 'low score', x0 + 15 * step + 28, y + 78, { size: 20, color: DARK.dim, align: 'right' });
  // mirror-ghost below
}

function meters(ctx, k, { fix = 0, mv = 0 } = {}) {
  const t1 = tp(k);
  const recall = t1 / TOTAL_P;
  const prec = k > 0 ? t1 / Math.round(k) : 1;
  const bw = 640, bx = 110;
  // recall above
  label(ctx, 'recall', bx, MIRROR_Y - 232, { color: REC, size: 30 });
  rr(ctx, bx, MIRROR_Y - 210, bw, 46, 23); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
  glow(ctx, REC, 16, () => { rr(ctx, bx, MIRROR_Y - 210, Math.max(30, bw * recall), 46, 23); ctx.fillStyle = REC; ctx.fill(); });
  text(ctx, recall.toFixed(2), bx + bw + 30, MIRROR_Y - 166, { size: 70, weight: 800, family: 'mono', color: REC });
  // precision below
  label(ctx, 'precision', bx, MIRROR_Y + 196, { color: PRE, size: 30 });
  rr(ctx, bx, MIRROR_Y + 214, bw, 46, 23); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
  glow(ctx, PRE, 16, () => { rr(ctx, bx, MIRROR_Y + 214, Math.max(30, bw * prec), 46, 23); ctx.fillStyle = PRE; ctx.fill(); });
  text(ctx, prec.toFixed(2), bx + bw + 30, MIRROR_Y + 260, { size: 70, weight: 800, family: 'mono', color: PRE });
  return { recall, prec, t1 };
}

function shotLine(ctx, t, env) {
  const l = env.phase('line').local;
  strip(ctx, t, { k: 4, reveal: clamp(l / 1.4) });
  mirrorLine(ctx, 0.4, MIRROR_Y + 108);
  const a = clamp(env.cue('line', 'positive') / 0.4);
  label(ctx, 'predicted positive', 118 - 28, MIRROR_Y + 135, { color: AC, size: 24, alpha: a });
  label(ctx, 'ranked by model score', CX, 330, { align: 'center', color: DARK.dim, size: 28, spacing: 6, alpha: clamp(l / 0.5) });
}

function shotSlide(ctx, t, env) {
  const ph = env.phase('slide');
  const cue = env.cue('slide', 'slide');
  const k = lerp(4, 12, easeInOut(clamp((cue + 0.2) / (ph.dur - 1.0))));
  strip(ctx, t, { k });
  const m = meters(ctx, k);
  label(ctx, `flagged ${Math.round(k)}  ·  real ${m.t1}  ·  impostors ${Math.round(k) - m.t1}`, CX, 1000, { align: 'center', color: DARK.ink, size: 26, spacing: 3 });
}

function shotRecall(ctx, t, env) {
  const ph = env.phase('recall');
  const k = lerp(5, 11, easeInOut(clamp(ph.local / ph.dur)));
  const hi = easeOut(clamp(env.cue('recall', 'real') / 0.6));
  strip(ctx, t, { k, hiP: hi });
  const m = meters(ctx, k);
  // fraction
  const fx = CX, fy = 270;
  const fixed = easeOut(clamp(env.cue('recall', 'changes') / 0.6));
  text(ctx, 'recall  =', fx - 200, fy + 20, { size: 54, weight: 800, family: 'display', color: REC, align: 'center' });
  text(ctx, `${m.t1}`, fx + 80, fy - 12, { size: 80, weight: 800, family: 'mono', color: DARK.ink, align: 'center' });
  ctx.fillStyle = '#fff'; ctx.fillRect(fx + 20, fy + 8, 120, 5);
  glow(ctx, REC, 20 * (0.5 + 0.5 * fixed), () => text(ctx, `${TOTAL_P}`, fx + 80, fy + 90, { size: 80, weight: 800, family: 'mono', color: REC, align: 'center' }));
  label(ctx, 'fixed', fx + 170, fy + 80, { color: REC, size: 26, alpha: fixed });
}

function shotPrecision(ctx, t, env) {
  const ph = env.phase('precision');
  const k = lerp(11, 5, easeInOut(clamp(ph.local / ph.dur)));
  const hi = easeOut(clamp(env.cue('precision', 'flagged') / 0.6));
  strip(ctx, t, { k });
  const m = meters(ctx, k);
  const fx = CX, fy = 270;
  const grow = easeOut(clamp(env.cue('precision', 'grows') / 0.6));
  text(ctx, 'precision =', fx - 210, fy + 20, { size: 50, weight: 800, family: 'display', color: PRE, align: 'center' });
  text(ctx, `${m.t1}`, fx + 100, fy - 12, { size: 80, weight: 800, family: 'mono', color: DARK.ink, align: 'center' });
  ctx.fillStyle = '#fff'; ctx.fillRect(fx + 40, fy + 8, 120, 5);
  glow(ctx, PRE, 20 * (0.5 + 0.5 * grow), () => text(ctx, `${Math.round(k)}`, fx + 100, fy + 90, { size: 80, weight: 800, family: 'mono', color: PRE, align: 'center' }));
  label(ctx, 'moving', fx + 190, fy + 80, { color: PRE, size: 26, alpha: grow });
  // bracket over flagged
  const x0 = 118, step = 56;
  const bx1 = x0 - 28, bx2 = x0 + (Math.round(k) - 1) * step + 28;
  ctx.save(); ctx.globalAlpha = hi; ctx.strokeStyle = PRE; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(bx1, MIRROR_Y - 60); ctx.lineTo(bx1, MIRROR_Y - 78); ctx.lineTo(bx2, MIRROR_Y - 78); ctx.lineTo(bx2, MIRROR_Y - 60); ctx.stroke(); ctx.restore();
}

function shotHidden(ctx, t, env) {
  const l = env.phase('hidden').local;
  const a = easeOutBack(clamp(env.cue('hidden', 'fixed') / 0.5));
  const b = easeOutBack(clamp(env.cue('hidden', 'moving') / 0.5));
  const frac = (x, top, bot, col, k, moving) => {
    if (k <= 0) return;
    ctx.save(); ctx.translate(x, 560); ctx.scale(k, k);
    glass(ctx, -220, -190, 440, 480, { accent: moving ? 'rose' : 'teal', rim: 0.7 });
    text(ctx, top, 0, -50, { size: 80, weight: 800, family: 'mono', color: DARK.ink, align: 'center' });
    ctx.fillStyle = '#fff'; ctx.fillRect(-130, -22, 260, 6);
    const wob = moving ? Math.sin(t * 2.5) * 26 : 0;
    glow(ctx, col, 24, () => text(ctx, bot, 0, 80, { size: 76, weight: 800, family: 'mono', color: col, align: 'center' }));
    // lock or arrows
    if (!moving) { ctx.fillStyle = col; rr(ctx, -30, 150, 60, 50, 8); ctx.fill(); ctx.beginPath(); ctx.arc(0, 150, 24, Math.PI, 0); ctx.lineWidth = 8; ctx.strokeStyle = col; ctx.stroke(); }
    else { ctx.strokeStyle = col; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-50, 170 + wob * 0.2); ctx.lineTo(50, 170 - wob * 0.2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(50, 170); ctx.lineTo(30, 150); ctx.moveTo(50, 170); ctx.lineTo(30, 190); ctx.stroke(); }
    ctx.restore();
    label(ctx, moving ? 'precision' : 'recall', x, 400 - 10, { align: 'center', color: col, size: 30 });
  };
  frac(CX - 260, 'TP', 'all real', REC, a, false);
  frac(CX + 260, 'TP', 'flagged', PRE, b, true);
  mirrorLine(ctx, 0.4, 920);
}

function shotRule(ctx, t, env) {
  const l = env.phase('rule').local;
  const k = lerp(4, 13, easeInOut(clamp(l / (env.phase('rule').dur * 0.9))));
  strip(ctx, t, { k });
  const m = meters(ctx, k);
  const rc = env.cue('rule', 'recall'), pr = env.cue('rule', 'precision');
  if (rc > -0.2) bigType(ctx, 'RECALL ↑ OR HOLDS', CX, 320, { size: 78, p: clamp(rc / 0.5 + 0.4), mode: 'rise', color: REC, glowColor: REC });
  if (pr > -0.2) bigType(ctx, 'PRECISION USUALLY ↓', CX, 1090, { size: 70, p: clamp(pr / 0.5 + 0.4), mode: 'rise', color: PRE, glowColor: PRE });
}

const SHOTS = { one: shotOne, two: shotTwo, both: shotBoth, line: shotLine, slide: shotSlide, recall: shotRecall, precision: shotPrecision, hidden: shotHidden, rule: shotRule };

export default defineVideo({
  id: 8,
  accent: 'violet',
  backdrop: { style: 'stars', glow: 0.9, glowAt: [W * 0.5, MIRROR_Y] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 40, colour: NEON.violet, alpha: 0.25, speed: 8, size: 2.5 });
    (SHOTS[env.key] || shotRule)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.6 + clamp(ph.local / 0.3) * 0.4, { kind: 'flash', colour: '#0b0620' });
    vignette(ctx, 0.65);
    grain(ctx, t, 0.04);
  },
});
