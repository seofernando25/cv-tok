// Q29 · "When shapes refuse to add" — format: spot-the-bug. Dark IDE, stack trace, circled bug, diff-green fix.
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  measureText, label, glow, particles, camera, grain, vignette, transition, rr, text, typed, glass, bigType,
} from '../lib/kit.js';

const AC = NEON.emerald, ERR = '#FF5370', OK = '#3DFFA2', KW = NEON.violet, FN = NEON.sky, NUM = NEON.amber, DIM = '#6B7089';
const CX = W / 2;
const FS = 36, LH = 56;
const mw = (ctx, s, size = FS) => s.length * size * 0.6;
/** Monospace run placed on a strict character grid (independent of how spaces are measured). */
function mono(ctx, str, x, y, size, color) {
  const cw = size * 0.6;
  for (const m of str.matchAll(/\S+/g)) text(ctx, m[0], x + m.index * cw, y, { size, family: 'mono', weight: 500, color });
  return str.length * cw;
}

const CODE = [
  [['class ', KW], ['Block', FN], ['(nn.Module):', DIM]],
  [['  def ', KW], ['__init__', FN], ['(s, cin, cout, st):', DIM]],
  [['    s.f = ', DARK.ink], ['Sequential', FN], ['(', DIM]],
  [['      conv3', FN], ['(cin, cout, st), bn, relu,', DIM]],
  [['      conv3', FN], ['(cout, cout), bn)', DIM]],
  [['  def ', KW], ['forward', FN], ['(s, x):', DIM]],
  [['    return ', KW], ['relu', FN], ['(s.f(x) ', DARK.ink], ['+ x', DARK.ink], [')', DIM]],
];

/** IDE window chrome; returns content origin. */
function ide(ctx, x, y, w, h, title, { a = 1, status = 'main' } = {}) {
  ctx.save();
  ctx.globalAlpha *= a;
  rr(ctx, x, y, w, h, 26);
  ctx.fillStyle = '#0C0E15'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.save(); rr(ctx, x, y, w, 70, 26); ctx.clip();
  ctx.fillStyle = '#151824'; ctx.fillRect(x, y, w, 70); ctx.restore();
  [['#FF5F57', 0], ['#FEBC2E', 1], ['#28C840', 2]].forEach(([c, i]) => { ctx.beginPath(); ctx.arc(x + 40 + i * 36, y + 35, 11, 0, 7); ctx.fillStyle = c; ctx.fill(); });
  text(ctx, title, x + w / 2, y + 46, { size: 30, weight: 600, family: 'mono', color: DIM, align: 'center' });
  ctx.restore();
  return { x: x + 28, y: y + 70 };
}
function codeLines(ctx, ox, oy, lines, { from = 0, reveal = 1, hi = -1, fs = FS, lh = LH, numStart = 1 } = {}) {
  lines.forEach((segs, i) => {
    const y = oy + 60 + i * lh;
    const vis = clamp(reveal * lines.length - i);
    if (vis <= 0) return;
    ctx.save(); ctx.globalAlpha *= vis;
    if (hi === i) { ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(ox - 28, y - lh * 0.72, 960, lh); }
    text(ctx, String(i + numStart), ox + 20, y, { size: fs - 6, family: 'mono', color: '#3E4256', align: 'right' });
    let cx = ox + 50;
    segs.forEach(([s, c]) => { cx += mono(ctx, s, cx, y, fs, c); });
    ctx.restore();
  });
}
function tensor(ctx, cx, cy, sp, ch, c, a = 1, name = '', dims = '') {
  const f = sp * 6.5, d = ch / 128 * 90;
  const x = cx - f / 2 - d / 2, y = cy - f / 2 + d / 2;
  ctx.save(); ctx.globalAlpha *= a;
  glow(ctx, c, 18, () => {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + d, y - d); ctx.lineTo(x + d + f, y - d); ctx.lineTo(x + f, y); ctx.closePath();
    ctx.fillStyle = c + '55'; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + f, y); ctx.lineTo(x + f + d, y - d); ctx.lineTo(x + f + d, y - d + f); ctx.lineTo(x + f, y + f); ctx.closePath();
    ctx.fillStyle = c + '33'; ctx.fill(); ctx.stroke();
    rr(ctx, x, y, f, f, 4); ctx.fillStyle = c + '22'; ctx.fill(); ctx.stroke();
  });
  if (name) text(ctx, name, cx, y + f + 56, { size: 40, weight: 800, family: 'mono', color: c, align: 'center' });
  if (dims) label(ctx, dims, cx, y + f + 100, { align: 'center', color: DARK.inkSoft, size: 28 });
  ctx.restore();
}
function squiggle(ctx, x, y, w, c, p = 1) {
  ctx.save(); ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.beginPath();
  for (let i = 0; i <= w * p; i += 8) { const yy = y + (Math.floor(i / 8) % 2 ? 7 : 0); i ? ctx.lineTo(x + i, yy) : ctx.moveTo(x, yy); }
  ctx.stroke(); ctx.restore();
}

function shotCrash(ctx, t, env) {
  const ph = env.phase('crash');
  const o = ide(ctx, 60, 190, 960, 620, 'resnet.py — stage3', { a: clamp(ph.local * 4) });
  codeLines(ctx, o.x, o.y, CODE, { reveal: clamp((ph.local - 0.2) / 1.6) });
  const e = clamp((ph.local - 2.0) / 0.4);
  if (ph.local > 2.0) squiggle(ctx, o.x + 50 + mw(ctx, '    return relu(s.f(x) '), o.y + 60 + 6 * LH + 8, mw(ctx, '+ x'), ERR);
  rr(ctx, 60, 860, 960, 130, 24);
  ctx.fillStyle = '#1B0C12'; ctx.fill(); ctx.strokeStyle = ERR; ctx.lineWidth = 3; ctx.stroke();
  ctx.save(); ctx.globalAlpha = e;
  ctx.beginPath(); ctx.arc(130, 925, 24, 0, 7); ctx.fillStyle = Math.floor(t * 3) % 2 ? ERR : '#8A2F40'; ctx.fill();
  text(ctx, 'CRASHED · stage3.block1', 180, 910, { size: 42, weight: 800, family: 'mono', color: ERR });
  text(ctx, 'exit code 1', 180, 958, { size: 32, family: 'mono', color: DIM });
  ctx.restore();
}

function shotTrace(ctx, t, env) {
  const ph = env.phase('trace');
  const o = ide(ctx, 60, 200, 960, 560, 'terminal — python train.py', { a: clamp(ph.local * 4) });
  const lines = [
    ['Traceback (most recent call last):', DIM],
    ['  File "resnet.py", line 7, in forward', DIM],
    ['    return relu(s.f(x) + x)', DARK.ink],
    ['RuntimeError: The size of tensor a (128)', ERR],
    ['must match the size of tensor b (64)', ERR],
    ['at non-singleton dimension 1', ERR],
  ];
  const all = lines.reduce((n, l) => n + l[0].length, 0);
  let budget = Math.floor(clamp((ph.local - 0.2) / 2.2) * all);
  lines.forEach(([s, c], i) => {
    const n = Math.max(0, Math.min(s.length, budget)); budget -= s.length;
    text(ctx, s.slice(0, n), o.x + 6, o.y + 70 + i * 62, { size: 30, family: 'mono', weight: 500, color: c });
  });
  const k = easeOutBack(clamp((env.cue('trace', 'sixty') + 0.1) / 0.5));
  if (k > 0) {
    ctx.save(); ctx.translate(CX, 930); ctx.scale(k, k);
    glass(ctx, -420, -70, 840, 140, { accent: 'rose', rim: 0.8 });
    text(ctx, 'F(x): 128 ch   vs   x: 64 ch', 0, 14, { size: 46, weight: 800, family: 'mono', color: ERR, align: 'center' });
    ctx.restore();
  }
}

function shotClue(ctx, t, env) {
  const ph = env.phase('clue');
  const z = easeInOut(clamp(ph.local / 0.9));
  ctx.save();
  ctx.translate(CX, 640); ctx.scale(lerp(1, 1.12, z), lerp(1, 1.12, z)); ctx.translate(-CX, -(220 + 70 + 60 + 6 * LH));
  const o = ide(ctx, 60, 190, 960, 620, 'resnet.py — stage3');
  codeLines(ctx, o.x, o.y, CODE, { reveal: 1, hi: 6 });
  squiggle(ctx, o.x + 50 + mw(ctx, '    return relu(s.f(x) '), o.y + 60 + 6 * LH + 8, mw(ctx, '+ x'), ERR);
  ctx.restore();
  const k = easeOutBack(clamp((env.cue('clue', 'element') + 0.1) / 0.5));
  if (k > 0) {
    ctx.save(); ctx.translate(CX, 960); ctx.scale(k, k);
    glass(ctx, -430, -110, 860, 220, { accent: 'emerald', rim: 0.9 });
    text(ctx, 'F(x)  +  x', 0, -10, { size: 80, weight: 800, family: 'mono', color: AC, align: 'center' });
    label(ctx, 'element-wise · same shape or no deal', 0, 60, { align: 'center', color: DARK.inkSoft, size: 30 });
    ctx.restore();
  }
}

function shotBug(ctx, t, env) {
  const ph = env.phase('bug');
  glass(ctx, 70, 200, 940, 150, { accent: 'rose', rim: 0.4 });
  mono(ctx, 'return relu(s.f(x) ', 100, 295, 42, DARK.ink);
  const w1 = mw(ctx, 'return relu(s.f(x) ', 42);
  const cx0 = 100 + w1;
  const w2 = mw(ctx, '+ x', 42);
  // circle on '+ x'
  const cp = clamp((ph.local - 0.3) / 0.6);
  mono(ctx, '+ x)', cx0, 295, 42, DARK.ink);
  ctx.save(); ctx.strokeStyle = ERR; ctx.lineWidth = 6; ctx.shadowColor = ERR; ctx.shadowBlur = 20;
  ctx.beginPath(); ctx.ellipse(cx0 + w2 / 2, 282, w2 / 2 + 34, 40, -0.04, -Math.PI * 0.6, -Math.PI * 0.6 + Math.PI * 2 * cp); ctx.stroke(); ctx.restore();
  // tensors that refuse
  const a = easeOutBack(clamp((env.cue('bug', 'channels') + 0.2) / 0.6));
  const bounce = Math.sin(clamp((env.cue('bug', 'identity') + 0.1) / 0.8) * Math.PI * 3) * 10 * clamp(1 - (env.cue('bug', 'identity') / 1.2));
  tensor(ctx, 280, 760 + bounce, 14, 128, NEON.teal, clamp(a), 'F(x)', '128 × 14 × 14');
  tensor(ctx, 760, 760 - bounce, 28, 64, NEON.amber, clamp(clamp((env.cue('bug', 'shortcut') + 0.5) / 0.4) + (ph.local > 0.6 ? 0.4 : 0)), 'x', '64 × 28 × 28');
  const nx = clamp((env.cue('bug', 'identity') + 0.1) / 0.3);
  glow(ctx, ERR, 40, () => text(ctx, '≠', CX, 790, { size: 190, weight: 800, family: 'display', color: ERR, align: 'center', alpha: nx }));
  label(ctx, 'channels × 2   height ÷ 2   width ÷ 2', CX, 1040, { align: 'center', color: DARK.inkSoft, size: 30, alpha: clamp((env.cue('bug', 'doubles') + 0.2) / 0.5) });
}

function shotFix(ctx, t, env) {
  const ph = env.phase('fix');
  const k = clamp(ph.local / 0.5);
  glass(ctx, 70, 200, 940, 270, { accent: 'emerald', rim: 0.5, alpha: k });
  ctx.save(); ctx.globalAlpha = k;
  ctx.fillStyle = 'rgba(255,83,112,0.16)'; ctx.fillRect(86, 250, 908, 56);
  ctx.fillStyle = 'rgba(61,255,162,0.16)'; ctx.fillRect(86, 306, 908, 56); ctx.fillRect(86, 362, 908, 56);
  text(ctx, '-  return relu(s.f(x) + x)', 100, 292, { size: 34, family: 'mono', color: ERR });
  text(ctx, '+  s.proj = conv1(cin, cout, st)', 100, 348, { size: 34, family: 'mono', color: OK });
  text(ctx, '+  return relu(s.f(x) + s.proj(x))', 100, 404, { size: 34, family: 'mono', color: OK });
  ctx.restore();
  // diagram: x -> 1x1 s2 -> 128x14x14 -> add <- F(x)
  tensor(ctx, 170, 760, 28, 64, NEON.amber, easeOut(clamp(ph.local / 0.5)), 'x', '64×28×28');
  const sp = easeInOut(clamp((env.cue('fix', 'stride') + 0.1) / 0.9));
  glow(ctx, OK, 20, () => { rr(ctx, 360, 690, 170, 110, 18); ctx.strokeStyle = OK; ctx.lineWidth = 4; ctx.stroke(); });
  text(ctx, '1×1', 445, 738, { size: 40, weight: 800, family: 'mono', color: OK, align: 'center' });
  text(ctx, 'stride 2', 445, 782, { size: 28, family: 'mono', color: OK, align: 'center' });
  text(ctx, '→', 320, 760, { size: 56, color: DIM, family: 'mono', align: 'center' });
  tensor(ctx, 740, 740, lerp(28, 14, sp), lerp(64, 128, sp), lerp(0, 1, sp) > 0.5 ? NEON.teal : NEON.amber, 1, 'proj(x)', '128×14×14');
  text(ctx, '→', 600, 760, { size: 56, color: DIM, family: 'mono', align: 'center' });
  const ok = easeOutBack(clamp((env.cue('fix', 'add') + 0.1) / 0.5));
  if (ok > 0) glow(ctx, OK, 40, () => text(ctx, '⊕  shapes match', CX, 1030, { size: 70, weight: 800, family: 'mono', color: OK, align: 'center', alpha: clamp(ok) }));
}

function shotRule(ctx, t, env) {
  const ph = env.phase('rule');
  const rows = [
    ['SAME SHAPE', 'identity · 0 params', NEON.teal, 'F(x) + x', 0.1],
    ['SHAPE CHANGES', '1×1 stride 2 projection', NEON.amber, 'F(x) + W·x', 0.9],
  ];
  rows.forEach(([a, b, c, f, d], i) => {
    const y = 230 + i * 290;
    const k = easeOutBack(clamp((ph.local - d) / 0.5));
    if (k <= 0) return;
    ctx.save(); ctx.translate(CX, y + 110); ctx.scale(k, k); ctx.translate(-CX, -(y + 110));
    glass(ctx, 70, y, 940, 250, { accent: i ? 'amber' : 'teal', rim: 0.7 });
    text(ctx, a, 110, y + 80, { size: 56, weight: 800, family: 'display', color: c });
    label(ctx, b, 110, y + 130, { color: DARK.inkSoft, size: 30 });
    text(ctx, f, 110, y + 205, { size: 56, weight: 800, family: 'mono', color: DARK.ink });
    // little tensors
    tensor(ctx, 780, y + 130, i ? 14 : 14, i ? 128 : 128, i ? NEON.amber : NEON.teal, 0.9);
    if (i) { text(ctx, '→', 650, y + 140, { size: 50, color: DIM, family: 'mono', align: 'center' }); }
    ctx.restore();
  });
  const l = clamp((env.cue('rule', 'project') + 0.1) / 0.8);
  bigType(ctx, 'MATCH? SKIP.', CX, 900, { size: 100, p: clamp((ph.local - 1.6) / 0.8), mode: 'rise', color: DARK.ink, glowColor: NEON.teal });
  bigType(ctx, 'DON\'T? PROJECT.', CX, 1020, { size: 100, p: clamp((ph.local - 2.4) / 0.8), mode: 'rise', color: NEON.amber, glowColor: NEON.amber });
}

const SHOTS = { crash: shotCrash, trace: shotTrace, clue: shotClue, bug: shotBug, fix: shotFix, rule: shotRule };

export default defineVideo({
  id: 29,
  accent: 'emerald',
  backdrop: { style: 'dots', glow: 0.35, glowAt: [W * 0.5, H * 0.3] },
  draw(ctx, t, env) {
    (SHOTS[env.key] || shotRule)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.6 + clamp(ph.local / 0.2) * 0.4, { kind: 'wipe', colour: '#0C0E15' });
    vignette(ctx, 0.6);
    grain(ctx, t, 0.04);
  },
});
