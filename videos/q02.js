// Q02 · "The Median on Trial" — format: courtroom. Wood panelling, gavel, exhibit boards, stamps.
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  bigType, label, glass, glow, particles, camera, grain, vignette, transition, rr, text, spotlight,
} from '../lib/kit.js';

const CX = W / 2;
const GOLD = '#f2b45a';
const RED = '#ff4d5e';
const SKY = NEON.sky;
const PAPER = '#efe3c8';
const INK = '#2a1d10';

function courtroom(ctx, t) {
  ctx.fillStyle = '#120a06';
  ctx.fillRect(0, 0, W, H);
  // wood slats
  for (let x = 0; x < W; x += 120) {
    const g = ctx.createLinearGradient(x, 0, x + 120, 0);
    g.addColorStop(0, 'rgba(70,40,20,0.55)');
    g.addColorStop(0.5, 'rgba(95,56,28,0.35)');
    g.addColorStop(1, 'rgba(50,28,14,0.6)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 118, H);
  }
  // raised panels
  ctx.strokeStyle = 'rgba(255,200,130,0.10)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) rr(ctx, 70 + i * 330, 90, 300, 520, 10), ctx.stroke();
  const lamp = ctx.createRadialGradient(CX, 120, 10, CX, 520, 1100);
  lamp.addColorStop(0, 'rgba(255,200,120,0.28)');
  lamp.addColorStop(0.5, 'rgba(255,170,80,0.07)');
  lamp.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.fillRect(0, 0, W, H);
}

/** n-th occurrence of a word's cue in a beat (seconds since spoken, negative if not yet). */
function nth(env, key, needle, n = 0) {
  const b = env.beats.find((x) => x.key === key);
  if (!b) return -1;
  const hits = b.words.filter((w) => w.w.toLowerCase().replace(/[^a-z0-9]/g, '').includes(needle));
  return hits[n] ? env.t - hits[n].s : -1;
}

function bust(ctx, x, y, s, who) {
  ctx.save();
  ctx.translate(x, y);
  const col = who === 'JUDGE' ? GOLD : who === 'PROSECUTOR' ? RED : SKY;
  ctx.fillStyle = '#1a1210';
  ctx.strokeStyle = col;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-s * 0.9, s * 0.9); ctx.quadraticCurveTo(-s * 0.9, s * 0.35, 0, s * 0.3); ctx.quadraticCurveTo(s * 0.9, s * 0.35, s * 0.9, s * 0.9); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -s * 0.15, s * 0.42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (who === 'JUDGE') { // wig curls
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(sx * s * 0.5, -s * 0.3 + i * s * 0.2, s * 0.14, 0, Math.PI * 2); ctx.stroke(); }
  }
  if (who === 'PROSECUTOR') { ctx.beginPath(); ctx.moveTo(-s * 0.12, s * 0.32); ctx.lineTo(0, s * 0.7); ctx.lineTo(s * 0.12, s * 0.32); ctx.stroke(); }
  if (who === 'DEFENCE') { ctx.beginPath(); ctx.arc(0, s * 0.32, s * 0.12, 0, Math.PI); ctx.stroke(); }
  ctx.restore();
}

function gavel(ctx, x, y, s, lift) {
  // lift 0..1: 1 = raised
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lerp(0.15, -0.75, lift));
  ctx.fillStyle = '#7a4a22';
  rr(ctx, -s * 0.06, 0, s * 0.12, s, 8); ctx.fill();
  ctx.fillStyle = '#a2652d';
  rr(ctx, -s * 0.3, -s * 0.16, s * 0.6, s * 0.3, 14); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 5; ctx.stroke();
  ctx.restore();
}

function stamp(ctx, str, x, y, { angle = -0.12, colour = RED, p = 1, size = 110 }) {
  if (p <= 0) return;
  const k = 1 + (1 - easeOut(clamp(p))) * 1.2;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(k, k);
  ctx.globalAlpha = clamp(p * 4) * 0.95;
  text(ctx, str, 0, 0, { size, weight: 800, family: 'display', color: colour, align: 'center', baseline: 'middle', letterSpacing: 4 });
  ctx.font = `800 ${size}px sans-serif`;
  const w = str.length * size * 0.62;
  ctx.lineWidth = 10; ctx.strokeStyle = colour;
  rr(ctx, -w / 2 - 28, -size * 0.7, w + 56, size * 1.4, 18); ctx.stroke();
  ctx.restore();
}

function cells(ctx, x, y, vals, s, { colour = GOLD, alpha = 1, mark = -1 } = {}) {
  vals.forEach((v, i) => {
    ctx.save();
    ctx.globalAlpha *= alpha;
    rr(ctx, x + i * (s + 10), y, s, s, 14);
    ctx.fillStyle = v ? colour : 'rgba(255,255,255,0.06)';
    ctx.fill();
    ctx.lineWidth = i === mark ? 7 : 3; ctx.strokeStyle = i === mark ? '#fff' : 'rgba(255,255,255,0.3)'; ctx.stroke();
    text(ctx, `${v}`, x + i * (s + 10) + s / 2, y + s / 2 + 2, { size: s * 0.6, weight: 800, family: 'mono', color: v ? '#201407' : DARK.ink, align: 'center', baseline: 'middle' });
    ctx.restore();
  });
}

function slam(ctx, local, amt = 18) { // returns shake for camera
  return local < 0.4 ? amt * (1 - local / 0.4) : 0;
}

function shotGavel(ctx, t, env) {
  const ph = env.phase('gavel');
  const hit = clamp((ph.local - 0.7) / 0.12);
  const lift = ph.local < 0.7 ? easeOut(clamp(ph.local / 0.6)) : 1 - hit;
  ctx.save();
  camera(ctx, { shake: slam(ctx, ph.local - 0.7, 16), t });
  // bench
  const g = ctx.createLinearGradient(0, 860, 0, 1100);
  g.addColorStop(0, '#8a5226'); g.addColorStop(1, '#3a1f0e');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(60, 1100); ctx.lineTo(160, 880); ctx.lineTo(920, 880); ctx.lineTo(1020, 1100); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.stroke();
  // soundblock + gavel
  ctx.fillStyle = '#5b3416'; rr(ctx, CX - 130, 835, 260, 50, 12); ctx.fill();
  gavel(ctx, CX + 20, 800 - lift * 140 + 40, 330, lift);
  if (ph.local > 0.78) {
    const r = (ph.local - 0.78) * 900;
    ctx.strokeStyle = `rgba(255,210,140,${clamp(1 - (ph.local - 0.78) / 0.5)})`; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.ellipse(CX, 860, r, r * 0.22, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  bust(ctx, CX, 480, 170, 'JUDGE');
  const k = clamp((ph.local - 0.9) / 0.4);
  glass(ctx, 110, 130, 860, 150, { accent: 'amber', alpha: k });
  text(ctx, 'THE PEOPLE  v.  MEDIAN FILTER', CX, 225, { size: 52, weight: 800, family: 'display', color: GOLD, align: 'center', alpha: k });
}

function shotCharge(ctx, t, env) {
  const ph = env.phase('charge');
  const slide = easeOutBack(clamp(ph.local / 0.6));
  ctx.save();
  ctx.translate(0, (1 - slide) * 700);
  ctx.rotate(-0.02);
  ctx.fillStyle = PAPER;
  rr(ctx, 130, 230, 820, 880, 18); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.08)'; for (let y = 330; y < 1080; y += 56) ctx.fillRect(170, y, 740, 2);
  text(ctx, 'CHARGE SHEET', CX, 330, { size: 64, weight: 800, family: 'display', color: INK, align: 'center', letterSpacing: 6 });
  text(ctx, 'DEFENDANT', 180, 460, { size: 34, weight: 700, family: 'mono', color: '#7b6340' });
  text(ctx, 'the median filter', 180, 530, { size: 72, weight: 800, family: 'display', color: INK });
  text(ctx, 'CHARGE', 180, 660, { size: 34, weight: 700, family: 'mono', color: '#7b6340' });
  const c = clamp(env.cue('charge', 'posing') / 0.2);
  if (c > 0) {
    text(ctx, 'posing as a', 180, 740, { size: 66, weight: 800, family: 'display', color: INK, alpha: c });
    const l = clamp(env.cue('charge', 'linear') / 0.3);
    text(ctx, 'LINEAR filter', 180, 830, { size: 96, weight: 800, family: 'display', color: '#a31d2b', alpha: l });
  }
  ctx.restore();
  stamp(ctx, 'FILED', 770, 1010, { p: clamp((env.cue('charge', 'nothing') + 0.1) / 0.3), size: 90, angle: -0.2 });
  bust(ctx, 150, 135, 60, 'JUDGE');
}

function shotCase(ctx, t, env) {
  const ph = env.phase('case');
  bust(ctx, 170, 200, 80, 'PROSECUTOR');
  label(ctx, 'superposition', CX + 80, 230, { color: RED, align: 'center', alpha: clamp(env.cue('case', 'superposition') / 0.3), size: 34, spacing: 6 });
  const a = easeOutBack(clamp(env.cue('case', 'filter') / 0.5));
  const b = easeOutBack(clamp(env.cue('case', 'sum') / 0.5));
  const [x, w] = [100, 880];
  const row = (y, str1, str2, k, bad) => {
    if (k <= 0) return;
    ctx.save(); ctx.translate(0, (1 - k) * 60); ctx.globalAlpha = clamp(k);
    glass(ctx, x, y, w, 220, { accent: bad ? 'rose' : 'amber', rim: 0.7 });
    text(ctx, str1, CX, y + 140, { size: 84, align: 'center', weight: 800, family: 'mono', color: DARK.ink });
    ctx.restore();
  };
  row(380, 'F( A + B )', '', a);
  row(700, 'F(A) + F(B)', '', b);
  const eq = clamp(env.cue('case', 'sum') / 0.8);
  if (eq > 0) text(ctx, '=', CX, 660, { size: 120, weight: 800, family: 'display', color: GOLD, align: 'center', baseline: 'middle', alpha: eq });
  const med = clamp(env.cue('case', 'median') / 0.4);
  if (med > 0) {
    ctx.save(); ctx.globalAlpha = med; ctx.strokeStyle = RED; ctx.lineWidth = 16; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(CX - 90, 640); ctx.lineTo(CX + 90, 720); ctx.stroke();
    ctx.restore();
    stamp(ctx, 'THE MEDIAN:  ≠', CX, 1050, { p: clamp((env.cue('case', 'not') + 0.1) / 0.3), size: 70, angle: -0.05 });
  }
}

function exhibitBoard(ctx, env, { b }) {
  const dimA = b ? 0.45 : 1;
  const cs = 124;
  const rowsY = [320, 470];
  const kA = [
    { vals: [1, 0, 0], res: 0, y: 330, at: 'median', n: 0 },
    { vals: [0, 1, 0], res: 0, y: 510, at: 'median', n: 1 },
  ];
  const key = b ? 'exhibit-b' : 'exhibit-a';
  glass(ctx, 70, 230, 940, 960, { accent: 'amber', rim: 0.4 });
  label(ctx, b ? 'exhibit B' : 'exhibit A', 120, 285, { color: GOLD, size: 32, spacing: 8 });
  label(ctx, 'median · window of 3', W - 120, 285, { color: DARK.dim, size: 24, align: 'right' });
  kA.forEach((r, i) => {
    const k = b ? 1 : easeOutBack(clamp((i === 0 ? env.cue('exhibit-a', 'signal') : nth(env, 'exhibit-a', 'signal', 1)) / 0.4));
    const m = b ? 1 : easeOutBack(clamp(nth(env, 'exhibit-a', 'median', i) / 0.35));
    if (k <= 0) return;
    ctx.save(); ctx.globalAlpha = dimA * clamp(k);
    text(ctx, `signal ${i + 1}`, 120, r.y + cs / 2 + 10 - 0, { size: 1, color: DARK.dim });
    cells(ctx, 130, r.y + 20, r.vals, cs, { colour: GOLD, mark: 1 });
    // arrow
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(560, r.y + 20 + cs / 2); ctx.lineTo(650, r.y + 20 + cs / 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(636, r.y + 20 + cs / 2 - 14); ctx.lineTo(654, r.y + 20 + cs / 2); ctx.lineTo(636, r.y + 20 + cs / 2 + 14); ctx.stroke();
    if (m > 0) { ctx.save(); ctx.translate(790, r.y + 20 + cs / 2); ctx.scale(m, m); cells(ctx, -cs / 2, -cs / 2, [r.res], cs, { colour: SKY }); ctx.restore(); }
    ctx.restore();
  });
  // left sum
  const sumK = b ? 1 : clamp(nth(env, 'exhibit-a', 'zero', 4) / 0.4);
  if (sumK > 0) {
    ctx.save(); ctx.globalAlpha = dimA * sumK;
    text(ctx, '0 + 0  =  0', 540, 770, { size: 76, weight: 800, family: 'mono', color: SKY, align: 'center' });
    label(ctx, 'filter first, then add', 540, 825, { color: DARK.dim, align: 'center', size: 26 });
    ctx.restore();
  }
  if (b) {
    const p1 = clamp(env.cue('exhibit-b', 'add') / 0.4);
    const p2 = easeOutBack(clamp(env.cue('exhibit-b', 'median') / 0.4));
    const y = 880;
    if (p1 > 0) {
      ctx.save(); ctx.globalAlpha = p1;
      cells(ctx, 130, y + 20, [1, 1, 0], cs, { colour: NEON.rose, mark: 1 });
      text(ctx, '(1,0,0) + (0,1,0)', 130, y + 4, { size: 28, weight: 700, family: 'mono', color: DARK.dim });
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(560, y + 20 + cs / 2); ctx.lineTo(650, y + 20 + cs / 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(636, y + 20 + cs / 2 - 14); ctx.lineTo(654, y + 20 + cs / 2); ctx.lineTo(636, y + 20 + cs / 2 + 14); ctx.stroke();
      ctx.restore();
    }
    if (p2 > 0) { ctx.save(); ctx.translate(790, y + 20 + cs / 2); ctx.scale(p2, p2); cells(ctx, -cs / 2, -cs / 2, [1], cs, { colour: RED }); ctx.restore(); }
    label(ctx, 'add first, then filter', 540, y + 175, { color: DARK.dim, align: 'center', size: 26, alpha: p1 });
    const ne = clamp((env.cue('exhibit-b', 'not') + 0.1) / 0.3);
    stamp(ctx, '0  ≠  1', 790, 1125, { p: ne, size: 100, angle: -0.14 });
  }
}

function shotExA(ctx, t, env) { exhibitBoard(ctx, env, { b: false }); bust(ctx, 900, 150, 50, 'PROSECUTOR'); }
function shotExB(ctx, t, env) {
  const ph = env.phase('exhibit-b');
  ctx.save();
  camera(ctx, { shake: slam(ctx, env.cue('exhibit-b', 'not') + 0.1, 10), t });
  exhibitBoard(ctx, env, { b: true });
  ctx.restore();
  bust(ctx, 900, 150, 50, 'PROSECUTOR');
}

const CHIPS = [['SLIDES ACROSS THE IMAGE', 'slides'], ['SHIFT-INVARIANT', 'shift'], ['ERASES SALT & PEPPER', 'salt']];
function chips(ctx, env, key, struck) {
  CHIPS.forEach(([str, cue], i) => {
    const k = key === 'objection' ? easeOutBack(clamp(env.cue('objection', cue) / 0.35)) : 1;
    if (k <= 0) return;
    const y = 520 + i * 190;
    ctx.save(); ctx.translate(CX, y); ctx.scale(k, k); ctx.globalAlpha = clamp(k);
    glass(ctx, -420, -70, 840, 140, { accent: 'sky', rim: 0.7 });
    text(ctx, str, 0, 18, { size: 50, weight: 800, family: 'display', color: DARK.ink, align: 'center' });
    const s = struck ? clamp(env.cue('overruled', i === 0 ? 'sliding' : i === 1 ? 'sliding' : 'removes') / 0.35 + (i === 1 ? 0 : 0)) : 0;
    if (s > 0) { ctx.strokeStyle = RED; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-400, 0); ctx.lineTo(-400 + 800 * s, 0); ctx.stroke(); }
    ctx.restore();
  });
}

function shotObjection(ctx, t, env) {
  const ph = env.phase('objection');
  ctx.save(); camera(ctx, { shake: slam(ctx, ph.local, 14), t });
  bust(ctx, 170, 220, 90, 'DEFENCE');
  const k = easeOutBack(clamp(ph.local / 0.3));
  ctx.save(); ctx.translate(640, 230); ctx.scale(k, k); ctx.rotate(-0.05);
  glow(ctx, SKY, 30, () => text(ctx, 'OBJECTION!', 0, 0, { size: 118, weight: 800, family: 'display', color: SKY, align: 'center', baseline: 'middle', letterSpacing: 2 }));
  ctx.restore();
  ctx.restore();
  chips(ctx, env, 'objection', false);
  const sm = clamp(env.cue('objection', 'surely') / 0.3);
  if (sm > 0) text(ctx, 'therefore: linear?', CX, 1130, { size: 52, weight: 800, family: 'display', color: SKY, align: 'center', alpha: sm });
}

function shotOverruled(ctx, t, env) {
  const ph = env.phase('overruled');
  ctx.save(); camera(ctx, { shake: slam(ctx, ph.local - 0.0, 16), t }); ctx.restore();
  bust(ctx, 170, 220, 90, 'JUDGE');
  chips(ctx, env, 'overruled', true);
  ctx.save(); camera(ctx, { shake: slam(ctx, ph.local, 14), t });
  stamp(ctx, 'OVERRULED', 640, 230, { p: clamp(ph.local / 0.25), size: 92, angle: -0.06 });
  ctx.restore();
  const k = clamp(env.cue('overruled', 'additive') / 0.4);
  if (k > 0) text(ctx, 'linear = additive', CX, 1130, { size: 56, weight: 800, family: 'mono', color: GOLD, align: 'center', alpha: k });
}

function edgePlot(ctx, x, y, w, h, kind, p, title, colour) {
  glass(ctx, x, y, w, h, { accent: null, rim: 0.4 });
  label(ctx, title, x + 30, y + 60, { color: colour, size: 28 });
  const N = 12;
  const base = y + h - 70, top = y + 110, step = (w - 100) / N;
  const val = (i) => {
    const raw = i < 6 ? 0 : 1;
    if (kind === 'step') return raw;
    if (kind === 'blur') { const a = i < 5 ? 0 : i < 6 ? 0.33 : i < 7 ? 0.66 : 1; return i < 5 ? 0 : i === 5 ? 0.33 : i === 6 ? 0.66 : 1; }
    return raw;
  };
  ctx.strokeStyle = colour; ctx.lineWidth = 10; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath();
  const n = Math.max(1, Math.round(N * clamp(p)));
  for (let i = 0; i < n; i++) {
    const px = x + 50 + i * step, py = base - val(i) * (base - top);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
}
function shotEdges(ctx, t, env) {
  const ph = env.phase('edges');
  bust(ctx, 170, 200, 80, 'DEFENCE');
  label(ctx, 'an edge, in 1D', 640, 215, { color: SKY, align: 'center', size: 32, spacing: 6 });
  edgePlot(ctx, 90, 340, 900, 340, 'blur', clamp((env.cue('edges', 'blur') + 0.4) / 1.0), 'blur: smeared ramp', NEON.rose);
  edgePlot(ctx, 90, 740, 900, 340, 'step', clamp(env.cue('edges', 'sharp') / 0.9), 'median: crisp step', NEON.lime);
  edgePlot(ctx, 90, 340, 900, 340, 'step', 0, '', '#000');
}
function shotAdmirable(ctx, t, env) {
  const ph = env.phase('admirable');
  ctx.save(); ctx.globalAlpha = 0.45;
  edgePlot(ctx, 90, 340, 900, 340, 'blur', 1, 'blur: smeared ramp', NEON.rose);
  edgePlot(ctx, 90, 740, 900, 340, 'step', 1, 'median: crisp step', NEON.lime);
  ctx.restore();
  bust(ctx, 170, 200, 80, 'JUDGE');
  stamp(ctx, 'IRRELEVANT', CX, 700, { p: clamp((env.cue('admirable', 'irrelevant') + 0.05) / 0.25), size: 120, angle: -0.1 });
}

function shotVerdict(ctx, t, env) {
  const ph = env.phase('verdict');
  const hit = clamp(env.cue('verdict', 'finds') / 0.3);
  ctx.save(); camera(ctx, { shake: slam(ctx, env.cue('verdict', 'finds'), 14), t });
  // case file
  ctx.save(); ctx.translate(CX, 640); ctx.rotate(-0.025);
  ctx.fillStyle = '#c99f58'; rr(ctx, -420, -430, 840, 860, 20); ctx.fill();
  ctx.fillStyle = PAPER; rr(ctx, -390, -400, 780, 800, 12); ctx.fill();
  text(ctx, 'CASE FILE · FILTER v. LINEARITY', 0, -330, { size: 32, weight: 700, family: 'mono', color: '#7b6340', align: 'center' });
  text(ctx, 'median(A + B)', 0, -200, { size: 66, weight: 800, family: 'mono', color: INK, align: 'center' });
  text(ctx, '≠', 0, -100, { size: 110, weight: 800, family: 'display', color: '#a31d2b', align: 'center', alpha: clamp(env.cue('verdict', 'breaks') / 0.3) });
  text(ctx, 'median(A) + median(B)', 0, 20, { size: 58, weight: 800, family: 'mono', color: INK, align: 'center' });
  ctx.restore();
  stamp(ctx, 'NON-LINEAR', CX + 20, 820, { p: hit, size: 124, angle: -0.14 });
  ctx.restore();
  bust(ctx, 150, 140, 55, 'JUDGE');
  const k = clamp(env.cue('verdict', 'copy') / 0.4);
  if (k > 0) label(ctx, 'no kernel can copy it', CX, 1130, { align: 'center', color: GOLD, alpha: k, size: 32 });
}

function shotSentence(ctx, t, env) {
  const ph = env.phase('sentence');
  // scales of justice, tipped
  const tilt = lerp(0, -0.22, easeOut(clamp(env.cue('sentence', 'superposition') / 1.0)));
  ctx.save(); ctx.translate(CX, 470);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 12; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -150); ctx.lineTo(0, 260); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-130, 280); ctx.lineTo(130, 280); ctx.stroke();
  ctx.rotate(tilt);
  ctx.beginPath(); ctx.moveTo(-320, -150); ctx.lineTo(320, -150); ctx.stroke();
  for (const sx of [-1, 1]) {
    ctx.save(); ctx.translate(sx * 320, -150); ctx.rotate(-tilt);
    ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-80, 190); ctx.moveTo(0, 0); ctx.lineTo(80, 190); ctx.stroke();
    ctx.fillStyle = 'rgba(242,180,90,0.25)'; ctx.beginPath(); ctx.arc(0, 190, 90, 0, Math.PI); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  bigType(ctx, 'SORT THE VALUES.', CX, 900, { size: 92, p: clamp(env.cue('sentence', 'sort') / 0.4 + 0.3), glowColor: GOLD, glowBlur: 20 });
  bigType(ctx, 'LOSE LINEARITY.', CX, 1020, { size: 92, p: clamp(env.cue('sentence', 'superposition') / 0.4 + 0.2), glowColor: RED, glowBlur: 20, color: GOLD });
  const g = env.cue('sentence', 'adjourned');
  if (g > 0) { const lift = g < 0.2 ? 1 : 0; stamp(ctx, 'ADJOURNED', CX, 1150, { p: clamp(g / 0.2), size: 60, angle: 0 }); }
}

const SHOTS = { gavel: shotGavel, charge: shotCharge, case: shotCase, 'exhibit-a': shotExA, 'exhibit-b': shotExB, objection: shotObjection, overruled: shotOverruled, edges: shotEdges, admirable: shotAdmirable, verdict: shotVerdict, sentence: shotSentence };

export default defineVideo({
  id: 2,
  accent: 'amber',
  backdrop: false,
  draw(ctx, t, env) {
    courtroom(ctx, t);
    particles(ctx, t, { n: 30, colour: '#ffd9a0', alpha: 0.18, speed: 8, size: 2.5, dir: [0.2, -1] });
    (SHOTS[env.key] || shotSentence)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.2) * 0.5, { kind: 'flash', colour: '#2a1608' });
    vignette(ctx, 0.75);
    grain(ctx, t, 0.05);
  },
});
