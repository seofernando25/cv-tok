// Q12 · "Transfer Learning Any%" — format: speedrun (split timer HUD, route map, frame callouts).
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  bigType, label, glass, glow, neonPath, particles, grain, vignette, transition, rr, text, clockHUD, withAlpha, rng,
} from '../lib/kit.js';

const CX = W / 2;
const LIME = NEON.lime, RED = NEON.rose, BLUE = NEON.sky, AMB = NEON.amber;
const SPLITS = [
  ['split-backbone', 'PRETRAINED BACKBONE', '-0.8'],
  ['split-head', 'DECAPITATE HEAD', '-1.2'],
  ['split-freeze', 'FREEZE BACKBONE', '-0.4'],
  ['split-new-head', 'NEW HEAD + TRAIN', '-2.1'],
];
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(2).padStart(5, '0')}`;

function hud(ctx, t, env, resetFlash) {
  glass(ctx, 60, 108, W - 120, 150, { r: 26, accent: resetFlash ? 'rose' : 'lime', rim: 0.5 });
  label(ctx, 'any% run', 100, 165, { size: 30, color: DARK.inkSoft });
  label(ctx, 'transfer learning', 100, 208, { size: 22, color: DARK.dim, spacing: 3 });
  clockHUD(ctx, env.t, W - 100, 218, { size: 92, colour: resetFlash ? RED : env.reached('pb') ? AMB : LIME });
  // split chips
  SPLITS.forEach(([k, name, delta], i) => {
    const x = 60 + i * 238, w = 224;
    const reached = env.reached(k);
    rr(ctx, x, 276, w, 64, 16);
    ctx.fillStyle = reached ? 'rgba(198,255,61,0.14)' : 'rgba(255,255,255,0.05)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = env.key === k ? LIME : 'rgba(255,255,255,0.1)';
    ctx.stroke();
    text(ctx, `S${i + 1}`, x + 18, 319, { size: 30, weight: 800, family: 'mono', color: reached ? LIME : DARK.faint });
    text(ctx, reached ? delta : '--', x + w - 18, 319, { size: 32, weight: 800, family: 'mono', color: reached ? LIME : DARK.faint, align: 'right' });
  });
}

/** The route map: backbone conv blocks + head. */
function net(ctx, t, env, { y = 330, headState = 'old', frozen = 0, scramble = 0, showHead = true, headX = 0, glowHead = 0 }) {
  const n = 5;
  const bw = 110, gap = 22;
  const x0 = 80;
  for (let i = 0; i < n; i++) {
    const x = x0 + i * (bw + gap);
    const h = 220 - i * 22;
    ctx.save();
    const sh = scramble ? Math.sin(t * 30 + i * 3) * 6 * scramble : 0;
    ctx.translate(sh, 0);
    rr(ctx, x, y + (220 - h) / 2, bw, h, 18);
    ctx.fillStyle = scramble ? withAlpha(RED, 0.35) : withAlpha(BLUE, 0.28);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = scramble ? RED : BLUE;
    ctx.stroke();
    // texture stripes
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo(x + 20, y + (220 - h) / 2 + 30 + k * 26 - (scramble ? 10 : 0) * (k % 2));
      ctx.lineTo(x + bw - 20, y + (220 - h) / 2 + 30 + k * 26 + (scramble ? 16 : 0) * (k % 2));
      ctx.stroke();
    }
    if (frozen > 0) {
      ctx.fillStyle = withAlpha(NEON.sky, 0.18 * frozen);
      rr(ctx, x, y + (220 - h) / 2, bw, h, 18); ctx.fill();
      ctx.save(); ctx.globalAlpha = frozen; ctx.strokeStyle = '#dff6ff'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (let a = 0; a < 3; a++) { const an = a * Math.PI / 3; ctx.beginPath(); ctx.moveTo(x + bw / 2 - Math.cos(an) * 26, y + 110 - Math.sin(an) * 26); ctx.lineTo(x + bw / 2 + Math.cos(an) * 26, y + 110 + Math.sin(an) * 26); ctx.stroke(); }
      ctx.restore();
    }
    ctx.restore();
  }
  if (showHead) {
    const hx = x0 + n * (bw + gap) + headX;
    const col = headState === 'old' ? RED : LIME;
    ctx.save();
    ctx.globalAlpha = headState === 'gone' ? 0 : 1;
    glow(ctx, col, 20 + glowHead * 20, () => {
      rr(ctx, hx, y + 50, 130, 120, 18);
      ctx.fillStyle = withAlpha(col, 0.25);
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = col;
      ctx.stroke();
    });
    label(ctx, headState === 'old' ? '1000' : 'new', hx + 65, y + 120, { align: 'center', color: col, size: 28, spacing: 1 });
    ctx.restore();
  }
}

function shotStart(ctx, t, env) {
  const ph = env.phase('start');
  const k = clamp(ph.local / 0.5);
  // GET READY / GO!
  const go = easeOutBack(clamp((ph.local - 0.1) / 0.35));
  glass(ctx, 60, 330, W - 120, 700, { r: 30, accent: 'lime', rim: 0.6 });
  label(ctx, 'category', CX, 430, { align: 'center', size: 26, color: DARK.dim });
  bigType(ctx, 'ANY %', CX, 600, { size: 190, p: clamp(ph.local / 0.5), glowColor: LIME });
  label(ctx, 'goal: classify new classes', CX, 690, { align: 'center', size: 30, color: LIME });
  label(ctx, 'with very little data', CX, 740, { align: 'center', size: 30, color: AMB });
  ctx.save();
  ctx.translate(CX, 900);
  ctx.scale(go, go);
  glow(ctx, LIME, 40, () => text(ctx, 'GO!', 0, 0, { size: 160, weight: 800, family: 'display', color: LIME, align: 'center' }));
  ctx.restore();
}

function shotBackbone(ctx, t, env) {
  const ph = env.phase('split-backbone');
  const k = easeOut(clamp(ph.local / 0.6));
  net(ctx, t, env, { y: 440, headState: 'old', showHead: true });
  ctx.save();
  ctx.globalAlpha = k;
  label(ctx, 'imagenet-pretrained', CX, 410, { align: 'center', color: BLUE, size: 28 });
  ctx.restore();
  const labels = [['edges', 'edges'], ['textures', 'textures'], ['shapes', 'shapes']];
  labels.forEach(([w, c], i) => {
    const q = easeOutBack(clamp(env.cue('split-backbone', c) / 0.4));
    if (q <= 0) return;
    ctx.save();
    ctx.translate(180 + i * 300, 700);
    ctx.scale(q, q);
    glass(ctx, -120, -45, 240, 90, { accent: 'sky', rim: 0.4 });
    text(ctx, w, 0, 15, { size: 40, weight: 800, family: 'display', color: BLUE, align: 'center' });
    ctx.restore();
  });
  const f = clamp(env.cue('split-backbone', 'free') / 0.4);
  if (f > 0) glow(ctx, LIME, 30, () => text(ctx, 'FREE.', CX, 900, { size: 130, weight: 800, family: 'display', color: LIME, align: 'center', alpha: f }));
}

function shotHead(ctx, t, env) {
  const ph = env.phase('split-head');
  const cut = clamp(env.cue('split-head', 'decapitate') / 0.4);
  const gone = clamp(env.cue('split-head', 'off') / 0.5);
  net(ctx, t, env, { y: 440, headState: 'old', headX: gone * 220, showHead: gone < 0.95 });
  // cut line
  const slash = clamp(cut * 2);
  if (slash > 0) {
    ctx.save();
    glow(ctx, '#fff', 30, () => { ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(790, 400); ctx.lineTo(790 + 100 * slash, 400 + 330 * slash); ctx.stroke(); });
    ctx.restore();
  }
  const m = clamp(ph.local / 0.5);
  label(ctx, 'old head → old classes (1000)', CX, 760, { align: 'center', color: RED, size: 28, alpha: m });
  ['cat', 'dog', 'zebra', 'pizza'].forEach((c, i) => {
    text(ctx, c, 210 + i * 220, 860 + (gone > 0 ? gone * 80 : 0), { size: 40, weight: 700, family: 'mono', color: RED, align: 'center', alpha: (1 - gone) * m });
  });
  if (gone > 0.6) glow(ctx, RED, 30, () => text(ctx, 'CUT.', CX, 900, { size: 120, weight: 800, family: 'display', color: RED, align: 'center', alpha: clamp((gone - 0.6) * 2.5) }));
}

function shotFreeze(ctx, t, env) {
  const ph = env.phase('split-freeze');
  const fr = easeOut(clamp(env.cue('split-freeze', 'freeze') / 0.8));
  net(ctx, t, env, { y: 440, headState: 'gone', showHead: false, frozen: fr });
  const ids = ['grads: 0', 'updates: 0', 'damage: 0'];
  ['gradients', 'updates', 'break'].forEach((c, i) => {
    const q = easeOutBack(clamp(env.cue('split-freeze', c) / 0.4));
    if (q <= 0) return;
    ctx.save();
    ctx.translate(CX, 720 + i * 120);
    ctx.scale(q, q);
    glass(ctx, -290, -50, 580, 100, { accent: 'sky', rim: 0.35 });
    text(ctx, ['no gradients', 'no updates', 'nothing to break'][i], 0, 16, { size: 46, weight: 800, family: 'mono', color: i === 2 ? LIME : BLUE, align: 'center' });
    ctx.restore();
  });
}

function shotReset(ctx, t, env) {
  const ph = env.phase('reset');
  const lr = easeOut(clamp(env.cue('reset', 'high') / 0.6));
  const boom = clamp(env.cue('reset', 'overwrite') / 0.5);
  net(ctx, t, env, { y: 440, headState: 'new', scramble: boom, showHead: true });
  // LR dial
  glass(ctx, 100, 640, W - 200, 150, { accent: 'rose', rim: 0.5 });
  label(ctx, 'learning rate · whole net', 140, 700, { color: DARK.dim, size: 24 });
  rr(ctx, 140, 730, W - 280, 22, 11);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fill();
  rr(ctx, 140, 730, Math.max(24, (W - 280) * 0.9 * lr), 22, 11);
  ctx.fillStyle = RED;
  glow(ctx, RED, 18, () => ctx.fill());
  const rs = clamp(env.cue('reset', 'reset') / 0.4);
  if (rs > 0) {
    ctx.save();
    ctx.translate(CX, 940);
    ctx.rotate(-0.06);
    ctx.scale(easeOutBack(rs), easeOutBack(rs));
    glow(ctx, RED, 40, () => text(ctx, 'RUN RESET', 0, 0, { size: 140, weight: 800, family: 'display', color: RED, align: 'center' }));
    ctx.restore();
  }
}

function shotSkip(ctx, t, env) {
  const ph = env.phase('skip');
  // route map: long red path (relearn) vs short lime skip
  glass(ctx, 60, 330, W - 120, 790, { r: 30 });
  label(ctx, 'route map', 100, 395, { color: DARK.dim, size: 26 });
  const A = [160, 940], B = [920, 460];
  const slow = [A, [160, 480], [520, 480], [520, 700], B];
  neonPath(ctx, slow, { colour: withAlpha(RED, 0.9), width: 8, p: easeOut(clamp(env.cue('skip', 'relearn') / 1.2)), dash: [18, 14] });
  label(ctx, 'relearn edges from scratch', 180, 540, { color: RED, size: 26, alpha: clamp(env.cue('skip', 'relearn') / 0.4) });
  const sk = clamp(env.cue('skip', 'reuse') / 0.9);
  neonPath(ctx, [A, B], { colour: LIME, width: 14, p: easeOut(sk) });
  glow(ctx, LIME, 24, () => { ctx.fillStyle = LIME; ctx.beginPath(); ctx.arc(...A, 22, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(...B, 22, 0, 7); ctx.fill(); });
  const g = clamp(env.cue('skip', 'glitch') / 0.4);
  if (g > 0) {
    ctx.save();
    ctx.translate(CX + 40, 760);
    ctx.rotate(-0.38);
    ctx.scale(easeOutBack(g), easeOutBack(g));
    glass(ctx, -230, -48, 460, 96, { accent: 'lime', rim: 0.8 });
    text(ctx, 'THE SKIP: REUSE', 0, 16, { size: 42, weight: 800, family: 'mono', color: LIME, align: 'center' });
    ctx.restore();
  }
  const r2 = clamp(env.cue('skip', 'twice') / 0.4);
  if (r2 > 0) text(ctx, '+ time  + data', 540, 1050, { size: 38, weight: 800, family: 'mono', color: RED, align: 'center', alpha: r2 });
}

function shotNewHead(ctx, t, env) {
  const ph = env.phase('split-new-head');
  const bolt = easeOutBack(clamp(env.cue('split-new-head', 'fresh') / 0.6));
  net(ctx, t, env, { y: 440, headState: 'new', frozen: 1, showHead: bolt > 0.05, headX: (1 - bolt) * 280, glowHead: 1 });
  const tr = clamp(env.cue('split-new-head', 'train') / 0.4);
  // training loss curve for head only
  glass(ctx, 100, 680, W - 200, 400, { accent: 'lime', rim: 0.4 });
  label(ctx, 'training · head only', 140, 735, { color: LIME, size: 26 });
  const pts = [];
  for (let i = 0; i <= 40; i++) pts.push([160 + (i / 40) * 760, 780 + 240 * (1 - Math.exp(-i / 9)) * 1.0 * 0.95]);
  neonPath(ctx, pts, { colour: LIME, width: 8, p: easeOut(tr * Math.min(1, ph.local)) });
  label(ctx, 'loss', 160, 1060, { color: DARK.dim, size: 22 });
}

function shotPB(ctx, t, env) {
  const ph = env.phase('pb');
  const k = easeOutBack(clamp(ph.local / 0.5));
  ctx.save();
  ctx.translate(CX, 560);
  ctx.scale(k, k);
  glow(ctx, AMB, 60, () => text(ctx, 'NEW PB', 0, 0, { size: 230, weight: 800, family: 'display', color: AMB, align: 'center' }));
  ctx.restore();
  const items = [['FREEZE', 'backbone'], ['REPLACE', 'head'], ['TRAIN', 'head only']];
  items.forEach(([a, b], i) => {
    const c = easeOutBack(clamp((ph.local - 0.5 - i * 0.35) / 0.4));
    if (c <= 0) return;
    ctx.save();
    ctx.translate(CX, 760 + i * 110);
    ctx.scale(c, c);
    glass(ctx, -330, -46, 660, 92, { accent: 'lime', rim: 0.4 });
    text(ctx, a, -290, 14, { size: 44, weight: 800, family: 'mono', color: LIME });
    text(ctx, b, 290, 14, { size: 40, weight: 700, family: 'mono', color: DARK.inkSoft, align: 'right' });
    ctx.restore();
  });
  const bn = clamp(env.cue('pb', 'unfreeze') / 0.4);
  if (bn > 0) label(ctx, 'bonus: unfreeze later · tiny LR', CX, 1130, { align: 'center', color: BLUE, size: 26, alpha: bn });
}

const SHOTS = { start: shotStart, 'split-backbone': shotBackbone, 'split-head': shotHead, 'split-freeze': shotFreeze, reset: shotReset, skip: shotSkip, 'split-new-head': shotNewHead, pb: shotPB };

export default defineVideo({
  id: 12,
  accent: 'lime',
  backdrop: { style: 'grid', glow: 0.5, glowAt: [W * 0.5, H * 0.4] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 28, colour: LIME, alpha: 0.2, speed: 30, size: 2, dir: [-1, 0] });
    const resetFlash = env.key === 'reset';
    hud(ctx, t, env, resetFlash);
    (SHOTS[env.key] || shotPB)(ctx, t, env);
    // splits panel sits in the stage only during split beats' lower area (y 1180+ is captions) so show compact version up top-right? skip
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.15) * 0.5, { kind: env.key === 'reset' ? 'glitch' : 'flash', colour: LIME, t });
    vignette(ctx, 0.6);
    grain(ctx, t, 0.05);
  },
});
