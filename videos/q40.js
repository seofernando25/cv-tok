// Q40 · "Who sees it all first?" — format: street-interview (city-night bokeh, mic flag, name tags).
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut, rng,
  bigType, label, glass, glow, neonPath, particles, camera, grain, vignette, transition, rr, text, withAlpha, stage, lowerThird,
} from '../lib/kit.js';

const CX = W / 2;
const PINK = NEON.pink, AMB = NEON.amber, ROSE = NEON.rose, TEAL = NEON.teal, SKY = NEON.sky, LIM = NEON.lime, BAD = NEON.coral, VIO = NEON.violet;

function bokeh(ctx, t) {
  const r = rng(21);
  const cols = [PINK, AMB, SKY, VIO, ROSE];
  for (let i = 0; i < 26; i++) {
    const x = r() * W, y = 120 + r() * 1300, s = 40 + r() * 90, c = cols[i % 5], ph = r() * 6.28;
    const a = 0.10 + 0.06 * Math.sin(t * 0.8 + ph);
    const g = ctx.createRadialGradient(x, y, 0, x, y, s);
    g.addColorStop(0, withAlpha(c, a * 1.8)); g.addColorStop(0.8, withAlpha(c, a)); g.addColorStop(1, withAlpha(c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + Math.sin(t * 0.2 + ph) * 12, y, s, 0, 7); ctx.fill();
  }
}

/** The person on the street with the mic flag. */
function person(ctx, t, env, { shirt, skin = '#e8b894', hair = '#2a1d17', who, speaking, beard = false, cap = false, bun = false, y = 880, scale = 1, tag, tagCol }) {
  const mouth = speaking ? 0.25 + 0.75 * Math.abs(Math.sin(t * 13)) : 0.1;
  const bob = Math.sin(t * 1.6) * 5;
  ctx.save(); ctx.translate(CX, y + bob); ctx.scale(scale, scale);
  // shoulders
  rr(ctx, -250, 120, 500, 360, 140); ctx.fillStyle = shirt; ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(-250, 330, 500, 150);
  // neck + head
  ctx.fillStyle = skin; ctx.fillRect(-36, 70, 72, 80);
  ctx.beginPath(); ctx.ellipse(0, 0, 105, 120, 0, 0, 7); ctx.fill();
  // hair / accessories
  ctx.fillStyle = hair; ctx.beginPath(); ctx.ellipse(0, -62, 108, 66, 0, Math.PI, 0); ctx.fill();
  if (bun) { ctx.beginPath(); ctx.arc(0, -150, 42, 0, 7); ctx.fill(); }
  if (cap) { ctx.fillStyle = tagCol; ctx.beginPath(); ctx.ellipse(0, -66, 112, 50, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(-20, -70, 150, 18); }
  if (beard) { ctx.fillStyle = '#9a9a9a'; ctx.beginPath(); ctx.ellipse(0, 62, 88, 62, 0, 0, Math.PI); ctx.fill(); }
  // face
  ctx.fillStyle = '#17141a';
  ctx.beginPath(); ctx.ellipse(-38, -6, 10, 14, 0, 0, 7); ctx.ellipse(38, -6, 10, 14, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 50, 28, 10 + mouth * 22, 0, 0, 7); ctx.fillStyle = beard ? '#3a1f1f' : '#7a2e3a'; ctx.fill();
  // mic: arm + flag
  ctx.save(); ctx.translate(170, 190); ctx.rotate(-0.25);
  ctx.fillStyle = '#d8d8e0'; rr(ctx, -16, -120, 32, 150, 12); ctx.fill();
  ctx.fillStyle = '#2b2d38'; ctx.beginPath(); ctx.arc(0, -138, 38, 0, 7); ctx.fill();
  ctx.strokeStyle = '#555'; ctx.lineWidth = 3; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(-34, -138 + i * 10); ctx.lineTo(34, -138 + i * 10); ctx.stroke(); }
  ctx.fillStyle = PINK; rr(ctx, -52, -60, 104, 56, 8); ctx.fill();
  text(ctx, 'cv·tok', 0, -22, { size: 26, weight: 800, family: 'mono', color: '#111', align: 'center' });
  ctx.restore();
  ctx.restore();
  if (tag) lowerThird(ctx, tag[0], tag[1], { x: 72, y: 1060, p: clamp(env.phase(env.key).local / 0.4), accent: tagCol === AMB ? 'amber' : tagCol === ROSE ? 'rose' : tagCol === TEAL ? 'teal' : 'sky' });
}

function stamp(ctx, str, x, y, col, p, rot = -0.1) {
  if (p <= 0) return;
  const k = easeOutBack(clamp(p));
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(k, k);
  ctx.lineWidth = 8; ctx.strokeStyle = col; rr(ctx, -200, -60, 400, 120, 16); ctx.stroke();
  glow(ctx, col, 18, () => text(ctx, str, 0, 26, { size: 80, weight: 800, family: 'display', color: col, align: 'center', letterSpacing: 6 }));
  ctx.restore();
}

function grid(ctx, x, y, n, s, fn) { for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) fn(i, j, x + i * s, y + j * s); }

// ── interviews ──
function shotHook(ctx, t, env) {
  const L = env.phase('hook').local;
  const k = easeOutBack(clamp(L / 0.5));
  ctx.save(); ctx.translate(CX, 600); ctx.scale(k, k);
  // giant mic
  ctx.fillStyle = '#2b2d38'; ctx.beginPath(); ctx.arc(0, -120, 190, 0, 7); ctx.fill();
  ctx.strokeStyle = '#575a6c'; ctx.lineWidth = 6; for (let i = -5; i <= 5; i++) { ctx.beginPath(); ctx.moveTo(-180, -120 + i * 30); ctx.lineTo(180, -120 + i * 30); ctx.stroke(); }
  ctx.fillStyle = '#d8d8e0'; rr(ctx, -40, 60, 80, 360, 30); ctx.fill();
  ctx.fillStyle = PINK; rr(ctx, -170, 120, 340, 130, 18); ctx.fill();
  text(ctx, 'cv·tok', 0, 205, { size: 76, weight: 800, family: 'display', color: '#111', align: 'center' });
  ctx.restore();
  label(ctx, 'live from the sidewalk', CX, 270, { align: 'center', color: PINK });
  const q = clamp(env.cue('hook', 'whole') / 0.4);
  glow(ctx, PINK, 30, () => text(ctx, '?', CX + 230, 460, { size: 220, weight: 800, family: 'display', color: DARK.ink, align: 'center', alpha: q }));
}
function shotAsk(ctx, t, env) {
  const L = env.phase('ask').local;
  // VS card
  const a = clamp(env.cue('ask', 'transformer') / 0.5), b = clamp(env.cue('ask', 'cnn') / 0.5);
  ctx.save(); ctx.globalAlpha = a;
  glass(ctx, 100, 330, 880, 300, { accent: 'pink', rim: 0.6 });
  grid(ctx, 190, 380, 4, 50, (i, j, x, y) => { ctx.strokeStyle = PINK; ctx.lineWidth = 3; ctx.strokeRect(x, y, 44, 44); });
  text(ctx, 'VISION TRANSFORMER', 450, 500, { size: 46, weight: 800, family: 'display', color: DARK.ink }); label(ctx, 'ViT', 450, 550, { color: PINK });
  ctx.restore();
  text(ctx, 'vs', CX, 700, { size: 60, weight: 700, family: 'body', color: DARK.dim, align: 'center', alpha: b });
  ctx.save(); ctx.globalAlpha = b;
  glass(ctx, 100, 760, 880, 300, { accent: 'amber', rim: 0.6 });
  ctx.strokeStyle = AMB; ctx.lineWidth = 4; ctx.fillStyle = withAlpha(AMB, 0.25); ctx.fillRect(250, 850, 70, 70); ctx.strokeRect(215, 815, 140, 140);
  text(ctx, 'CNN', 450, 905, { size: 56, weight: 800, family: 'display', color: DARK.ink }); label(ctx, 'convolutional', 450, 955, { color: AMB });
  ctx.restore();
  label(ctx, 'we asked the street', CX, 1140, { align: 'center', color: PINK, alpha: clamp(env.cue('ask', 'street') / 0.4) });
}

function shotP1(ctx, t, env) {
  const L = env.phase('p1').local;
  glass(ctx, 190, 230, 700, 500, { accent: 'amber', rim: 0.5 });
  label(ctx, 'his mental model · CNN layer 1', CX, 275, { align: 'center', color: AMB, size: 24 });
  const lit = clamp(env.cue('p1', 'everything') / 0.8);
  grid(ctx, 250, 310, 7, 82, (i, j, x, y) => { const d = Math.hypot(i - 3, j - 3); ctx.fillStyle = withAlpha(AMB, 0.1 + 0.6 * lit * (1 - d * 0.04)); ctx.fillRect(x + 2, y + 2, 78, 78); });
  ctx.strokeStyle = AMB; ctx.lineWidth = 4; ctx.strokeRect(250, 310, 574, 574 - 0); 
  stamp(ctx, 'WRONG', CX + 10, 600, BAD, clamp(env.cue('p1', 'think') / 0.4));
  person(ctx, t, env, { shirt: '#c98a1d', who: 'p1', speaking: env.speaker === 'P1', cap: true, tagCol: AMB, tag: ['Kernel, 3×3', 'passer-by'], y: 960, scale: 0.78 });
}
function shotP2(ctx, t, env) {
  glass(ctx, 120, 230, 840, 460, { accent: 'rose', rim: 0.5 });
  const c1 = clamp(env.cue('p2', 'local') / 0.4), c2 = clamp(env.cue('p2', 'sure') / 0.4), c3 = clamp(env.cue('p2', 'strong') / 0.4), c4 = clamp(env.cue('p2', 'priors') / 0.5);
  text(ctx, 'CNN starts local', 170, 350, { size: 52, weight: 700, family: 'body', color: DARK.ink, alpha: c1 });
  glow(ctx, LIM, 16, () => text(ctx, '✓', 880, 352, { size: 80, weight: 800, family: 'display', color: LIM, align: 'center', alpha: c2 }));
  text(ctx, 'ViT has strong priors', 170, 520, { size: 52, weight: 700, family: 'body', color: DARK.ink, alpha: c3 });
  glow(ctx, BAD, 16, () => text(ctx, '✗', 880, 522, { size: 80, weight: 800, family: 'display', color: BAD, align: 'center', alpha: clamp(c4) }));
  label(ctx, 'half right', CX, 640, { align: 'center', color: ROSE, size: 28, alpha: c4 });
  person(ctx, t, env, { shirt: '#c43a63', who: 'p2', speaking: env.speaker === 'P2', bun: true, hair: '#4a2a1c', tagCol: ROSE, tag: ['Patch, 16×16', 'student'], y: 960, scale: 0.78 });
}
function shotP3(ctx, t, env) {
  glass(ctx, 160, 230, 760, 440, { accent: 'teal', rim: 0.5 });
  const c1 = clamp(env.cue('p3', 'hard') / 0.4);
  ctx.save(); ctx.globalAlpha = c1;
  rr(ctx, 260, 290, 560, 120, 20); ctx.fillStyle = withAlpha(TEAL, 0.15); ctx.fill(); ctx.strokeStyle = TEAL; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, 'ViT', CX, 370, { size: 70, weight: 800, family: 'display', color: DARK.ink, align: 'center' });
  ctx.restore();
  label(ctx, '+ translation equivariance', CX, 470, { align: 'center', color: TEAL, size: 30, alpha: clamp(env.cue('p3', 'equivariance') / 0.4) });
  label(ctx, '+ weight sharing', CX, 520, { align: 'center', color: TEAL, size: 30, alpha: clamp(env.cue('p3', 'weight') / 0.4) });
  stamp(ctx, 'NOPE', CX, 610, BAD, clamp(env.cue('p3', 'everybody') / 0.4));
  person(ctx, t, env, { shirt: '#2f7f7a', who: 'p3', speaking: env.speaker === 'P3', beard: true, hair: '#6a6a6a', skin: '#d6a58a', tagCol: TEAL, tag: ['Softmax, age unknown', 'bystander'], y: 960, scale: 0.78 });
}
function shotHostTurn(ctx, t, env) {
  const L = env.phase('host-turn').local;
  // scoreboard of wrong answers sliding away, expert door
  const items = [['KERNEL', AMB], ['PATCH', ROSE], ['SOFTMAX', TEAL]];
  items.forEach(([n, c], i) => {
    const a = clamp(L / 0.4 - i * 0.2);
    ctx.save(); ctx.globalAlpha = a; glass(ctx, 160, 300 + i * 150, 760, 120, { accent: null, rim: 0.2 });
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(230, 360 + i * 150, 26, 0, 7); ctx.fill();
    text(ctx, n, 290, 375 + i * 150, { size: 50, weight: 800, family: 'mono', color: DARK.ink });
    glow(ctx, BAD, 14, () => text(ctx, '✗', 860, 378 + i * 150, { size: 70, weight: 800, family: 'display', color: BAD, align: 'center' }));
    ctx.restore();
  });
  const k = easeOutBack(clamp(env.cue('host-turn', 'paper') / 0.5));
  ctx.save(); ctx.translate(CX, 930); ctx.scale(k, k);
  glass(ctx, -300, -80, 600, 160, { accent: 'sky', rim: 0.8 });
  text(ctx, 'ASK THE EXPERT', 0, 20, { size: 54, weight: 800, family: 'mono', color: SKY, align: 'center', letterSpacing: 4 });
  ctx.restore();
}

// ── expert ──
function expertFrame(ctx, t, env, lbl) {
  person(ctx, t, env, { shirt: '#3b6fa8', who: 'ex', speaking: true, hair: '#d0d0d8', skin: '#e0b08c', tagCol: SKY, tag: ['The Expert', 'has read the paper'], y: 1050, scale: 0.55 });
}
function shotCnn(ctx, t, env) {
  const L = env.phase('expert-cnn').local;
  const s = 76, x0 = CX - 4.5 * s, y0 = 260;
  grid(ctx, x0, y0, 9, s, (i, j, x, y) => { ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(x + 2, y + 2, s - 4, s - 4); });
  const steps = [[3, 'three', AMB, 'layer 1'], [5, 'five', ROSE, 'layer 2'], [7, 'widens', VIO, 'layer 3']];
  steps.forEach(([n, cue, col, name], i) => {
    const k = easeOutBack(clamp(env.cue('expert-cnn', cue) / 0.45)); if (k <= 0) return;
    const half = n * s / 2;
    ctx.save(); ctx.translate(CX, y0 + 4.5 * s); ctx.scale(k, k);
    ctx.fillStyle = withAlpha(col, 0.12); ctx.fillRect(-half, -half, n * s, n * s);
    glow(ctx, col, 20, () => { ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.strokeRect(-half + 3, -half + 3, n * s - 6, n * s - 6); });
    ctx.restore();
    label(ctx, name, x0 + 9 * s + 4, y0 + 4.5 * s - half + 28 + i * 0, { color: col, size: 24, align: 'right', alpha: k, spacing: 2 });
  });
  glow(ctx, '#fff', 20, () => { ctx.fillStyle = '#fff'; ctx.fillRect(CX - 18, y0 + 4.5 * s - 18, 36, 36); });
  label(ctx, 'CNN · locality bias', CX, 215, { align: 'center', color: AMB, size: 28 });
  expertFrame(ctx, t, env);
}
function shotVit(ctx, t, env) {
  const L = env.phase('expert-vit').local;
  const n = 6, s = 118, x0 = CX - n * s / 2, y0 = 260;
  const cut = clamp(env.cue('expert-vit', 'patches') / 0.8);
  grid(ctx, x0, y0, n, s, (i, j, x, y) => {
    const gap = cut * 6;
    ctx.fillStyle = withAlpha(PINK, 0.1 + 0.12 * ((i + j) % 2)); ctx.fillRect(x + gap, y + gap, s - gap * 2, s - gap * 2);
    ctx.strokeStyle = withAlpha(PINK, 0.5 * cut); ctx.lineWidth = 2; ctx.strokeRect(x + gap, y + gap, s - gap * 2, s - gap * 2);
  });
  const att = easeOut(clamp(env.cue('expert-vit', 'attention') / 0.9 + 0.0));
  const cxp = x0 + 2.5 * s + s / 2 - s / 2 + s * 0.0, cyp = y0 + 2 * s + s / 2;
  const src = [x0 + 2.5 * s, y0 + 2.5 * s];
  // arcs from the central patch to all others
  if (att > 0) {
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      if (i === 2 && j === 2) continue;
      const tx = x0 + i * s + s / 2, ty = y0 + j * s + s / 2, sx = x0 + 2 * s + s / 2, sy = y0 + 2 * s + s / 2;
      const d = Math.hypot(tx - sx, ty - sy);
      ctx.strokeStyle = withAlpha(AMB, 0.55 * clamp(att * 1.5 - d / 900)); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + tx) / 2, (sy + ty) / 2 - 60 - d * 0.1, tx, ty); ctx.stroke();
      ctx.fillStyle = withAlpha(AMB, 0.8 * clamp(att * 1.5 - d / 900)); ctx.beginPath(); ctx.arc(tx, ty, 8, 0, 7); ctx.fill();
    }
    glow(ctx, '#fff', 20, () => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x0 + 2 * s + s / 2, y0 + 2 * s + s / 2, 18, 0, 7); ctx.fill(); });
  }
  label(ctx, 'ViT · every patch ↔ every patch', 330, 215, { align: 'center', color: PINK, size: 28 });
  const g = clamp(env.cue('expert-vit', 'global') / 0.4);
  stamp(ctx, 'LAYER 1', 800, 205, LIM, g, -0.04);
  expertFrame(ctx, t, env);
}
function shotPrice(ctx, t, env) {
  const L = env.phase('expert-price').local;
  const rows = [['spatial prior', 0.92, 0.18, 'priors'], ['data it wants', 0.25, 0.9, 'data']];
  rows.forEach(([name, a, b, cue], i) => {
    const y = 330 + i * 330;
    label(ctx, name, 120, y - 30, { color: DARK.ink, size: 32 });
    const k = easeOut(clamp(env.cue('expert-price', i === 0 ? 'weaker' : 'more') / 0.9));
    [['CNN', a, AMB, 60], ['ViT', b, PINK, 170]].forEach(([n, v, c, dy]) => {
      ctx.fillStyle = 'rgba(255,255,255,0.07)'; rr(ctx, 120, y + dy - 38, 760, 56, 14); ctx.fill();
      ctx.fillStyle = c; rr(ctx, 120, y + dy - 38, Math.max(20, 760 * v * k), 56, 14); ctx.fill();
      text(ctx, n, 140, y + dy + 2, { size: 38, weight: 800, family: 'mono', color: '#101010' });
    });
  });
  const c = clamp(env.cue('expert-price', 'pretraining') / 0.5);
  label(ctx, '→ more data  or  heavy pretraining', CX, 1030, { align: 'center', color: LIM, size: 28, alpha: c });
  expertFrame(ctx, t, env);
}
function shotLock(ctx, t, env) {
  const a = clamp(env.cue('lock', 'global') / 0.5 + 0.2), b = clamp(env.cue('lock', 'locality') / 0.5 + 0.2);
  bigType(ctx, 'GLOBAL', CX, 480, { size: 190, p: a, glowColor: PINK, glowBlur: 26, color: PINK });
  bigType(ctx, 'FROM LAYER ONE.', CX, 640, { size: 88, p: clamp(a * 1.2), color: DARK.ink });
  if (env.cue('lock', 'locality') > -0.3) { bigType(ctx, 'LOCALITY', CX, 880, { size: 150, p: b, glowColor: AMB, glowBlur: 26, color: AMB }); bigType(ctx, 'HAS TO BE EARNED.', CX, 1010, { size: 70, p: clamp(b * 1.2), color: DARK.ink }); }
}

const SHOTS = { hook: shotHook, ask: shotAsk, p1: shotP1, p2: shotP2, p3: shotP3, 'host-turn': shotHostTurn, 'expert-cnn': shotCnn, 'expert-vit': shotVit, 'expert-price': shotPrice, lock: shotLock };

export default defineVideo({
  id: 40,
  accent: 'pink',
  backdrop: false,
  draw(ctx, t, env) {
    stage(ctx, t, { accent: 'pink', style: 'void', tint: '#0d0a16', glow: 0.5, glowAt: [W / 2, 700] });
    bokeh(ctx, t);
    ctx.save();
    camera(ctx, { zoom: 1 + 0.012 * Math.sin(t * 0.5), x: W / 2 + Math.sin(t * 0.3) * 6, t });
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    ctx.restore();
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.2) * 0.5, { kind: 'flash', colour: PINK });
    vignette(ctx, 0.7);
    grain(ctx, t, 0.06);
  },
});
