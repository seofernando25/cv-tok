// Q16 · "I Kill Neurons" — format: confession. ReLU confesses its dead-gradient secret; PReLU keeps a slope.
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut, rng,
  label, glass, glow, neonPath, camera, grain, vignette, transition, rr, text, bigType, waveform, typed,
} from '../lib/kit.js';

const CX = W / 2;
const WARM = '#FFB86B';
const COLD = NEON.sky;
const GOOD = NEON.teal;
const BAD = NEON.rose;

/** Rain streaks running down the glass. */
function rain(ctx, t, amount = 1) {
  const r = rng(7);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const x = r() * W, sp = 260 + r() * 260, off = r() * 3000, len = 50 + r() * 90;
    const y = ((off + t * sp * amount) % (H + 300)) - 150;
    ctx.strokeStyle = `rgba(190,210,255,${0.05 + r() * 0.1})`;
    ctx.lineWidth = 2 + r() * 2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + len); ctx.stroke();
  }
  ctx.restore();
}

/** Frosted booth with a backlit silhouette. clear 0..1 wipes the frost away. */
function booth(ctx, t, { clear = 0, light = 0.5, y = 640, scale = 1, sway = 1 } = {}) {
  const x0 = 150, w = W - 300, top = 150, h = 1000;
  ctx.save();
  rr(ctx, x0, top, w, h, 46); ctx.clip();
  const g = ctx.createRadialGradient(CX, y - 140, 20, CX, y - 140, 620);
  g.addColorStop(0, `rgba(255,190,110,${0.55 * light + 0.15})`);
  g.addColorStop(1, 'rgba(255,150,70,0.02)');
  ctx.fillStyle = g; ctx.fillRect(x0, top, w, h);
  // silhouette
  ctx.save();
  ctx.translate(CX + Math.sin(t * 0.7) * 6 * sway, y + Math.sin(t * 1.3) * 4 * sway);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#0A0709';
  ctx.beginPath(); ctx.arc(0, -120, 105, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-290, 420); ctx.quadraticCurveTo(-270, 90, -80, 60); ctx.lineTo(80, 60);
  ctx.quadraticCurveTo(270, 90, 290, 420); ctx.closePath(); ctx.fill();
  ctx.restore();
  // frost: reeded glass
  const f = 1 - clear;
  ctx.fillStyle = `rgba(255,226,190,${0.17 * f})`; ctx.fillRect(x0, top, w, h);
  for (let x = x0; x < x0 + w; x += 16) {
    ctx.fillStyle = `rgba(255,240,220,${(((x / 16) | 0) % 2 ? 0.06 : 0.015) * f})`;
    ctx.fillRect(x, top, 8, h);
  }
  ctx.restore();
  rr(ctx, x0, top, w, h, 46);
  ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,200,140,0.35)'; ctx.stroke();
}

/** Writing in the condensation. */
function etched(ctx, str, y, p, size = 120, col = '#FFE9CC') {
  if (p <= 0) return;
  ctx.save();
  ctx.shadowColor = 'rgba(255,230,200,0.6)'; ctx.shadowBlur = 18;
  text(ctx, typed(str, p), CX, y, { size, weight: 700, family: 'mono', color: col, align: 'center', alpha: 0.9 });
  ctx.restore();
}

const act = (v, a) => (v > 0 ? v : a * v);

/** Activation plot: origin (ox, oy), k px per unit. */
function plot(ctx, ox, oy, k, a, { col = BAD, p = 1, dot = null, deriv = false } = {}) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(ox - 3.1 * k, oy); ctx.lineTo(ox + 3.1 * k, oy); ctx.moveTo(ox, oy + 0.9 * k); ctx.lineTo(ox, oy - 3.3 * k); ctx.stroke();
  ctx.restore();
  const pts = deriv
    ? [[ox - 3 * k, oy - a * 1.6 * k], [ox, oy - a * 1.6 * k], [ox, oy - 1.6 * k], [ox + 3 * k, oy - 1.6 * k]]
    : [[ox - 3 * k, oy - act(-3, a) * k], [ox, oy], [ox + 3 * k, oy - 3 * k]];
  neonPath(ctx, pts, { colour: col, width: 12, p });
  if (dot !== null) {
    const v = dot, o = deriv ? (v > 0 ? 1.6 : a * 1.6) : act(v, a);
    glow(ctx, WARM, 36, () => { ctx.beginPath(); ctx.arc(ox + v * k, oy - o * k, 20, 0, 7); ctx.fillStyle = '#FFF3DD'; ctx.fill(); });
    ctx.save(); ctx.setLineDash([10, 12]); ctx.strokeStyle = 'rgba(255,220,170,0.4)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(ox + v * k, oy); ctx.lineTo(ox + v * k, oy - o * k); ctx.stroke(); ctx.restore();
  }
}

function shotSecret(ctx, t, env) {
  const ph = env.phase('secret');
  ctx.save();
  camera(ctx, { zoom: lerp(1.12, 1, easeOut(clamp(ph.local / 2))), t });
  booth(ctx, t, { light: 0.7 });
  ctx.restore();
  label(ctx, 'anonymous confession', CX, 215, { align: 'center', color: WARM, spacing: 9, size: 30 });
  glass(ctx, CX - 270, 1000, 540, 96, { accent: 'amber', rim: 0.5 });
  label(ctx, 'identity withheld · voice altered', CX, 1056, { align: 'center', size: 26, color: DARK.inkSoft, spacing: 3 });
  if (Math.floor(t * 1.2) % 2 === 0) { ctx.fillStyle = BAD; ctx.beginPath(); ctx.arc(190, 215, 12, 0, 7); ctx.fill(); }
}

function shotWho(ctx, t, env) {
  const ph = env.phase('who');
  ctx.save();
  camera(ctx, { zoom: lerp(1, 1.2, easeInOut(clamp(ph.local / 3))), y: 650, t });
  booth(ctx, t, { light: 0.55, scale: 1.05 });
  ctx.restore();
  etched(ctx, 'max(0, v)', 880, clamp((ph.local - 1.2) / 1.2), 96);
}

function shotRelu(ctx, t, env) {
  const ph = env.phase('relu');
  glass(ctx, 90, 180, W - 180, 880, { accent: 'amber', rim: 0.3 });
  label(ctx, 'ReLU · max(0, v)', 140, 250, { color: WARM, size: 30 });
  const v = lerp(2.4, -2.4, easeInOut(clamp(ph.p * 1.15)));
  plot(ctx, CX, 780, 150, 0, { col: WARM, p: easeOut(clamp(ph.local / 0.8)), dot: v });
  const out = act(v, 0);
  label(ctx, `in  ${v.toFixed(1)}`, 140, 330, { size: 40, color: DARK.ink });
  label(ctx, `out ${out.toFixed(1)}`, 140, 390, { size: 40, color: v > 0 ? GOOD : BAD });
  const z = clamp(env.cue('relu', 'zero') / 0.4);
  if (z > 0) text(ctx, 'FLAT', CX - 240, 740, { size: 64, weight: 800, color: BAD, align: 'center', alpha: z });
}

/** Chain loss → ReLU → weights with a travelling gradient packet. */
function chain(ctx, t, { prog, mult, dead, deriv, a = 0 }) {
  const ys = 560;
  const nodes = [[220, 'weights', 'W'], [CX, 'ReLU', 'f'], [860, 'loss', 'L']];
  nodes.forEach(([x, name, sym], i) => {
    const isDeadW = i === 0 && dead;
    const col = i === 1 ? WARM : isDeadW ? '#555866' : i === 0 ? GOOD : BAD;
    glow(ctx, col, isDeadW ? 0 : 26, () => { ctx.beginPath(); ctx.arc(x, ys, 92, 0, 7); ctx.fillStyle = 'rgba(10,10,16,0.9)'; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = col; ctx.stroke(); });
    text(ctx, sym, x, ys + 24, { size: 76, weight: 700, family: 'mono', color: col, align: 'center' });
    label(ctx, name, x, ys + 160, { align: 'center', color: col, size: 28 });
  });
  neonPath(ctx, [[770, ys], [310, ys]], { colour: 'rgba(255,255,255,0.18)', width: 4, blur: 0, dash: [4, 18] });
  // packet
  let px, size = 1, alpha = 1;
  if (prog < 0.5) { px = lerp(860, 540, prog * 2); }
  else { px = lerp(540, 220, (prog - 0.5) * 2); size = mult; alpha = lerp(1, Math.max(mult, dead ? 0 : 0.25), 1); }
  if (prog > 0) {
    const r = 26 * Math.max(size, 0.0001) + (size > 0.01 ? 6 : 0);
    if (alpha > 0.02 && r > 3) glow(ctx, '#FFD27A', 34, () => { ctx.beginPath(); ctx.arc(px, ys - 150, r, 0, 7); ctx.fillStyle = '#FFE7B0'; ctx.fill(); });
    ctx.save(); ctx.setLineDash([]); ctx.restore();
    label(ctx, 'error signal', px, ys - 210, { align: 'center', size: 26, color: '#FFD27A', alpha: 0.9 });
  }
  if (prog >= 0.5) text(ctx, `× ${deriv}`, CX, ys - 215 + 0, { size: 70, weight: 800, family: 'mono', color: mult < 0.01 ? BAD : GOOD, align: 'center', alpha: clamp((prog - 0.5) * 6) });
}

function shotBack(ctx, t, env) {
  const ph = env.phase('back');
  glass(ctx, 60, 230, W - 120, 640, { accent: 'amber', rim: 0.2 });
  chain(ctx, t, { prog: clamp(ph.local / 3.6), mult: 0, dead: false, deriv: '0' });
  // derivative plot
  glass(ctx, 160, 760, W - 320, 370, { accent: 'rose', rim: 0.2 });
  label(ctx, "ReLU's slope", 210, 818, { color: BAD, size: 28 });
  plot(ctx, CX, 1060, 90, 0, { col: BAD, deriv: true, p: clamp(env.cue('back', 'slope') / 0.8 + 0.01), dot: Math.sin(t * 0.8) * 2.2 });
}

function shotDead(ctx, t, env) {
  const ph = env.phase('dead');
  const k = clamp(env.cue('dead', 'dead') / 0.5);
  glass(ctx, 60, 230, W - 120, 640, { accent: 'rose', rim: 0.4 });
  chain(ctx, t, { prog: clamp(0.5 + ph.local / 2.4), mult: 0, dead: k > 0.2, deriv: '0' });
  label(ctx, 'weight update = 0', 220, 800, { size: 34, color: BAD, align: 'center', alpha: clamp(env.cue('dead', 'weights') / 0.5) });
  if (k > 0) {
    ctx.save(); ctx.translate(CX, 1030); ctx.scale(easeOutBack(k), easeOutBack(k));
    glow(ctx, BAD, 40, () => text(ctx, 'DEAD', 0, 0, { size: 220, weight: 800, color: BAD, align: 'center', baseline: 'middle', letterSpacing: 10 }));
    ctx.restore();
  }
}

function neuronGrid(ctx, t, { focus }) {
  const r = rng(5);
  const cols = 7, rows = 5, s = 118, x0 = CX - (cols * s) / 2 + s / 2, y0 = 560;
  for (let i = 0; i < cols * rows; i++) {
    const c = i % cols, rw = (i / cols) | 0;
    const dead = r() < 0.3;
    const x = x0 + c * s, y = y0 + rw * s;
    if (dead) {
      const pulse = focus ? 0.5 + 0.5 * Math.sin(t * 4 + i) : 0;
      ctx.beginPath(); ctx.arc(x, y, 44, 0, 7); ctx.fillStyle = '#11121A'; ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = focus ? `rgba(255,79,139,${0.5 + pulse * 0.5})` : '#3A3D4C'; ctx.stroke();
      text(ctx, '0', x, y + 14, { size: 40, weight: 700, family: 'mono', color: focus ? BAD : '#6B6E7E', align: 'center' });
    } else {
      const a = (focus ? 0.25 : 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 2 + i * 1.7))) ;
      glow(ctx, GOOD, focus ? 4 : 20, () => { ctx.beginPath(); ctx.arc(x, y, 44, 0, 7); ctx.fillStyle = `rgba(46,230,200,${a})`; ctx.fill(); });
    }
  }
}

function shotNoticed(ctx, t, env) {
  const ph = env.phase('noticed');
  glass(ctx, 90, 180, W - 180, 280, { accent: 'teal', rim: 0.25 });
  label(ctx, 'training loss', 140, 238, { color: GOOD, size: 28 });
  const pts = []; for (let i = 0; i <= 24; i++) pts.push([150 + i * 33, 420 - 160 * Math.exp(-i / 7) * 1 + Math.sin(i * 1.7) * 6 - 0]);
  const pts2 = pts.map(([x, y], i) => [x, 440 - (440 - y) * 1]); void pts2;
  neonPath(ctx, pts.map(([x, y], i) => [x, 270 + (y - 260) * 0.9 + i * 0]), { colour: GOOD, width: 8, p: easeOut(clamp(ph.local / 1.6)) });
  neuronGrid(ctx, t, { focus: false });
  label(ctx, 'everything looks fine', CX, 1120, { align: 'center', color: DARK.inkSoft, size: 30, alpha: clamp(ph.local - 1) });
}

function shotQuiet(ctx, t, env) {
  const ph = env.phase('quiet');
  glass(ctx, 90, 180, W - 180, 280, { accent: 'teal', rim: 0.15 });
  label(ctx, 'training loss', 140, 238, { color: GOOD, size: 28 });
  const pts = []; for (let i = 0; i <= 24; i++) pts.push([150 + i * 33, 420 - 160 * Math.exp(-i / 7) + Math.sin(i * 1.7) * 6 - 150 + 150 ]);
  neonPath(ctx, pts.map(([x, y]) => [x, 270 + (y - 260) * 0.9]), { colour: GOOD, width: 8, blur: 8 });
  neuronGrid(ctx, t, { focus: true });
  const n = clamp(ph.local / 1.2);
  label(ctx, 'dead units · outputting 0', CX, 1120, { align: 'center', color: BAD, size: 30, alpha: n });
}

function shotBetter(ctx, t, env) {
  const ph = env.phase('better');
  ctx.save();
  camera(ctx, { zoom: lerp(1.15, 1, easeOut(clamp(ph.local / 2))), t });
  booth(ctx, t, { light: lerp(0.5, 0.95, clamp(ph.local / 2)), clear: 0.15 });
  ctx.restore();
  etched(ctx, 'a · v', 880, clamp((ph.local - 0.8) / 1), 110);
}

function shotPrelu(ctx, t, env) {
  const ph = env.phase('prelu');
  glass(ctx, 90, 180, W - 180, 880, { accent: 'teal', rim: 0.4 });
  label(ctx, 'PReLU · max(a·v, v)', 140, 250, { color: GOOD, size: 30 });
  const grow = easeOut(clamp(env.cue('prelu', 'negative') / 1.0));
  // ghost ReLU
  plot(ctx, CX, 780, 150, 0, { col: 'rgba(255,194,61,0.35)', p: 1 });
  const a = 0.1 * grow;
  plot(ctx, CX, 780, 150, 0.1, { col: GOOD, p: easeOut(clamp(ph.local / 0.9)), dot: Math.sin(t * 0.9) * 2.4 });
  const s = clamp(env.cue('prelu', 'slope') / 0.5);
  if (s > 0) {
    ctx.save(); ctx.globalAlpha = s;
    glass(ctx, 150, 900, 380, 110, { accent: 'teal', rim: 0.6 });
    text(ctx, 'a = 0.1', 340, 975, { size: 66, weight: 800, family: 'mono', color: GOOD, align: 'center' });
    ctx.restore();
  }
  void a;
  const l = clamp(env.cue('prelu', 'learn') / 0.5);
  if (l > 0) label(ctx, 'learned by backprop', 800, 975, { color: WARM, align: 'center', alpha: l, size: 28 });
}

function shotAlive(ctx, t, env) {
  const ph = env.phase('alive');
  glass(ctx, 60, 230, W - 120, 640, { accent: 'teal', rim: 0.4 });
  chain(ctx, t, { prog: clamp(ph.local / 3), mult: 0.4, dead: false, deriv: '0.1' });
  glass(ctx, 160, 760, W - 320, 370, { accent: 'teal', rim: 0.3 });
  label(ctx, "PReLU's slope", 210, 818, { color: GOOD, size: 28 });
  plot(ctx, CX, 1060, 90, 0.1, { col: GOOD, deriv: true, dot: Math.sin(t * 0.8) * 2.2 });
  label(ctx, '1', CX + 270, 1060 - 160, { color: GOOD, size: 34 });
  label(ctx, 'small, never zero', CX - 270, 1060 - 100, { color: GOOD, size: 26, align: 'center' });
}

function shotMyths(ctx, t, env) {
  const ph = env.phase('myths');
  const rows = [['bounded outputs?', 'bound'], ['convex loss?', 'convex']];
  ctx.save();
  camera(ctx, { zoom: 1, t });
  rows.forEach(([q], i) => {
    const y = 240 + i * 380;
    const k = easeOutBack(clamp((ph.local - 0.3 - i * 1.1) / 0.5));
    ctx.save(); ctx.globalAlpha = clamp(k); ctx.translate(0, (1 - clamp(k)) * 40);
    glass(ctx, 100, y, W - 200, 320, { accent: i ? 'violet' : 'sky', rim: 0.3 });
    label(ctx, q, 150, y + 62, { color: DARK.inkSoft, size: 32 });
    ctx.restore();
  });
  const ok = (name) => clamp(env.cue('myths', name) / 0.5);
  // mini plot: unbounded identity
  neonPath(ctx, [[170, 480], [420, 480], [800, 290]], { colour: GOOD, width: 8, p: clamp(ph.local / 1.2) });
  text(ctx, '?', 930, 410, { size: 140, weight: 800, color: DARK.faint, align: 'center', alpha: ok('bounds') });
  // wavy non-convex curve
  const pts = []; for (let i = 0; i <= 30; i++) { const x = 170 + i * 25; pts.push([x, 800 + Math.sin(i * 0.55) * 60 + Math.sin(i * 0.23) * 50]); }
  neonPath(ctx, pts, { colour: NEON.violet, width: 8, p: clamp((ph.local - 1.3) / 1.2) });
  ctx.restore();
}

function cross(ctx, x, y, s, p) {
  neonPath(ctx, [[x - s, y - s], [x + s, y + s]], { colour: BAD, width: 16, p: clamp(p * 2) });
  neonPath(ctx, [[x + s, y - s], [x - s, y + s]], { colour: BAD, width: 16, p: clamp(p * 2 - 1) });
}

function shotNo(ctx, t, env) {
  const ph = env.phase('no');
  glass(ctx, 100, 240, W - 200, 320, { accent: 'sky', rim: 0.3 });
  glass(ctx, 100, 620, W - 200, 320, { accent: 'violet', rim: 0.3 });
  neonPath(ctx, [[170, 480], [420, 480], [800, 290]], { colour: GOOD, width: 8 });
  label(ctx, 'still unbounded', 150, 302, { color: DARK.inkSoft, size: 32 });
  const pts = []; for (let i = 0; i <= 30; i++) { const x = 170 + i * 25; pts.push([x, 860 + Math.sin(i * 0.55) * 60 + Math.sin(i * 0.23) * 50]); }
  neonPath(ctx, pts, { colour: NEON.violet, width: 8 });
  label(ctx, 'still non-convex', 150, 682, { color: DARK.inkSoft, size: 32 });
  cross(ctx, 900, 300, 44, clamp(env.cue('no', 'No') / 0.4 + 0.5));
  cross(ctx, 900, 680, 44, clamp(env.cue('no', 'non-convex') / 0.4));
  const s = clamp(env.cue('no', 'survives') / 0.5);
  if (s > 0) { glass(ctx, 160, 1000, W - 320, 110, { accent: 'teal', alpha: s }); label(ctx, 'the gradient survives', CX, 1068, { align: 'center', color: GOOD, size: 40, alpha: s }); }
}

function shotLesson(ctx, t, env) {
  const ph = env.phase('lesson');
  const clear = easeInOut(clamp(ph.local / 3));
  booth(ctx, t, { clear, light: 0.9 });
  rain(ctx, t, 0.4);
  const lines = [['LEAVE IT', 'leave', DARK.ink], ['A LITTLE SLOPE', 'slope', GOOD], ['TO COME BACK ON.', 'back', WARM]];
  lines.forEach(([s, c, col], i) => {
    const p = clamp(env.cue('lesson', c) / 0.6 + 0.3);
    if (env.cue('lesson', c) < -0.3) return;
    bigType(ctx, s, CX, 480 + i * 130, { size: i === 1 ? 92 : 104, p, glowColor: col, glowBlur: 20, color: col });
  });
}

const SHOTS = {
  secret: shotSecret, who: shotWho, relu: shotRelu, back: shotBack, dead: shotDead, noticed: shotNoticed,
  quiet: shotQuiet, better: shotBetter, prelu: shotPrelu, alive: shotAlive, myths: shotMyths, no: shotNo, lesson: shotLesson,
};

export default defineVideo({
  id: 16,
  accent: 'amber',
  backdrop: { style: 'void', glow: 0.9, glowAt: [W * 0.5, H * 0.3] },
  draw(ctx, t, env) {
    const k = env.key;
    (SHOTS[k] || shotLesson)(ctx, t, env);
    if (k !== 'lesson') rain(ctx, t, 1);
    const ph = env.phase(k);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.22) * 0.5, { kind: 'flash', colour: '#2a1608' });
    vignette(ctx, 0.75);
    grain(ctx, t, 0.06);
  },
});
