// Q32 · group-chat — Dropout and BatchNorm text each other; train vs eval mode.
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut, rng,
  bigType, label, glass, glow, rr, text, wrapLines, chatBubble, transition, vignette, grain, particles, withAlpha,
} from '../lib/kit.js';

const COL = { DROPOUT: NEON.coral, BATCHNORM: NEON.teal, NARRATOR: NEON.violet };
const X0 = 60, XW = 870, TOP = 330, BOT = 1140, BW = 680;

// What each bubble shows (shorter than the spoken line) and which attachment rides under it.
const MSGS = {
  'hook': { sys: 'new group chat created', att: 'intro' },
  'dropout-brags': { who: 'DROPOUT', str: 'every batch i delete random neurons. different ones every time. so fun', att: 'drop-train' },
  'bn-sighs': { who: 'BATCHNORM', str: 'you are a menace. i normalize using the mean + variance of the batch', att: 'bn-train' },
  'mode-train': { sys: 'someone ran model.eval()', att: null },
  'dropout-wakes': { who: 'DROPOUT', str: 'wait why is everyone alive?? ok fine, at test time i switch off. no masks, no noise', att: 'drop-eval' },
  'bn-locks': { who: 'BATCHNORM', str: 'same. one image is not a batch. i use the running mean + var from training. frozen', att: 'bn-eval' },
  'dropout-stays': { who: 'DROPOUT', str: 'but what if i just stay on at test time? spicy', att: null },
  'runs': { sys: 'same photo, three runs', att: 'runs' },
  'bn-per-image': { who: 'BATCHNORM', str: 'or i could use stats of each image. then every picture gets normalized by itself', att: 'self' },
  'gamma': { who: 'BATCHNORM', str: 'btw i keep my learned gamma and beta', att: null },
  'rude': { who: 'DROPOUT', str: 'rude. respectfully.', att: null },
  'rule': { sys: 'train: random + batch-dependent', att: null },
};
const ATT_H = { 'drop-train': 300, 'bn-train': 300, 'drop-eval': 300, 'bn-eval': 300, runs: 280, self: 280, intro: 420 };

const hCache = new Map();
function itemH(ctx, key) {
  if (hCache.has(key)) return hCache.get(key);
  const m = MSGS[key];
  let h, bh = 0;
  if (m.sys) h = 96 + (m.att ? ATT_H[m.att] + 24 : 0);
  else {
    const lines = wrapLines(ctx, m.str, BW - 64, { size: 38, weight: 600, family: 'body' }).length;
    bh = 8 + 40 + lines * 38 * 1.28 + 40 + 12;
    h = bh + (m.att ? ATT_H[m.att] + 16 : 0) + 26;
  }
  hCache.set(key, { h, bh });
  return hCache.get(key);
}

// ── attachments ──────────────────────────────────────────────────────────────
function attDrop(ctx, x, y, w, h, t, train, ap) {
  glass(ctx, x, y, w, h, { r: 26, accent: train ? 'coral' : 'teal', rim: 0.5 });
  label(ctx, train ? 'DROPOUT · TRAIN · p = 0.5' : 'DROPOUT · EVAL · identity', x + 26, y + 46, { size: 24, color: train ? NEON.coral : NEON.teal });
  const seed = Math.floor(t * 2.6);
  const r = rng(seed * 97 + 13);
  const cols = 8, rows = 3, gx = 66, gy = 74;
  const x1 = x + (w - (cols - 1) * gx) / 2, y1 = y + 120;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const off = train && r() < 0.5;
    const cx = x1 + i * gx, cy = y1 + j * gy;
    ctx.beginPath(); ctx.arc(cx, cy, 24, 0, 7);
    if (off) { ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 2; ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx - 10, cy - 10); ctx.lineTo(cx + 10, cy + 10); ctx.moveTo(cx + 10, cy - 10); ctx.lineTo(cx - 10, cy + 10); ctx.stroke(); }
    else glow(ctx, train ? NEON.coral : NEON.teal, 14, () => { ctx.fillStyle = train ? NEON.coral : NEON.teal; ctx.fill(); });
  }
}
function attBN(ctx, x, y, w, h, t, train) {
  glass(ctx, x, y, w, h, { r: 26, accent: 'teal', rim: train ? 0.5 : 0.9 });
  label(ctx, train ? 'BATCHNORM · TRAIN · live batch stats' : 'BATCHNORM · EVAL · running stats', x + 26, y + 46, { size: 24, color: NEON.teal });
  const axisY = y + 200;
  ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 40, axisY); ctx.lineTo(x + w - 40, axisY); ctx.stroke();
  if (train) {
    const seed = Math.floor(t * 1.8); const r = rng(seed * 31 + 5);
    const shift = (r() - 0.5) * 160; let sum = 0;
    for (let i = 0; i < 14; i++) { const px = x + w / 2 + shift + (r() - 0.5) * 360; sum += px; ctx.fillStyle = withAlpha(NEON.teal, 0.85); ctx.beginPath(); ctx.arc(px, axisY - 34 - r() * 50, 11, 0, 7); ctx.fill(); }
    const mx = sum / 14;
    glow(ctx, NEON.amber, 16, () => { ctx.strokeStyle = NEON.amber; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(mx, y + 90); ctx.lineTo(mx, axisY + 14); ctx.stroke(); });
    text(ctx, 'mean jumps every batch', x + w / 2, y + h - 22, { size: 28, weight: 700, family: 'body', color: NEON.amber, align: 'center' });
  } else {
    const mx = x + w / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.arc(mx + Math.sin(i * 2.3) * 150, axisY - 40 - ((i * 37) % 50), 10, 0, 7); ctx.fill(); }
    glow(ctx, NEON.teal, 20, () => { ctx.strokeStyle = NEON.teal; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(mx, y + 90); ctx.lineTo(mx, axisY + 14); ctx.stroke(); });
    text(ctx, 'LOCKED · running mean / var', mx, y + h - 22, { size: 28, weight: 700, family: 'body', color: NEON.teal, align: 'center' });
  }
}
function attRuns(ctx, x, y, w, h, ap) {
  glass(ctx, x, y, w, h, { r: 26, accent: 'rose', rim: 0.6 });
  const vals = [71, 40, 90];
  vals.forEach((v, i) => {
    const k = easeOutBack(clamp((ap - 0.2 - i * 0.35) / 0.4));
    if (k <= 0) return;
    const bx = x + 40 + i * 290;
    label(ctx, `run ${i + 1}`, bx, y + 50, { size: 24 });
    rr(ctx, bx, y + 74, 250, 28, 14); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
    rr(ctx, bx, y + 74, Math.max(14, 250 * v / 100 * easeOut(k)), 28, 14); ctx.fillStyle = NEON.rose; ctx.fill();
    text(ctx, `${v}% cat`, bx, y + 180, { size: 54, weight: 800, family: 'display', color: DARK.ink, alpha: clamp(k) });
  });
}
function attSelf(ctx, x, y, w, h, t, ap) {
  glass(ctx, x, y, w, h, { r: 26, accent: 'amber', rim: 0.5 });
  label(ctx, 'normalize each image by itself', x + 26, y + 46, { size: 24, color: NEON.amber });
  [0.25, 0.8].forEach((lvl, i) => {
    const bx = x + 70 + i * 440;
    for (let k = 0; k < 6; k++) { ctx.fillStyle = `rgba(255,255,255,${lerp(lvl * 0.9, 0.5, ap) * (0.4 + 0.12 * k)})`; ctx.fillRect(bx + k * 52 - 0, y + 90, 46, 70); }
    text(ctx, i === 0 ? 'dark photo' : 'bright photo', bx, y + 205, { size: 28, family: 'body', color: DARK.dim });
  });
  const k = easeOut(clamp(ap));
  text(ctx, 'same look  ↔  info erased', x + w / 2, y + h - 24, { size: 30, weight: 700, family: 'body', color: NEON.amber, align: 'center', alpha: k });
}

function heart(ctx, x, y, s, col) {
  ctx.beginPath(); ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s, y - s * 0.5, x - s * 0.5, y - s, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.5, y - s, x + s, y - s * 0.5, x, y + s * 0.35);
  ctx.fillStyle = col; ctx.fill();
}
function attIntro(ctx, x, y, w, h, t, ap) {
  const k = easeOutBack(clamp(ap / 0.8));
  [['DROPOUT', 'D', x + w * 0.28, NEON.coral, 'p = 0.5'], ['BATCHNORM', 'B', x + w * 0.72, NEON.teal, 'mean, var']].forEach(([n, c, cx, col, tag], i) => {
    const bob = Math.sin(t * 2 + i * 2) * 8;
    ctx.save(); ctx.translate(cx, y + 150 + bob); ctx.scale(k, k);
    glow(ctx, col, 40, () => { ctx.beginPath(); ctx.arc(0, 0, 100, 0, 7); ctx.fillStyle = col; ctx.fill(); });
    text(ctx, c, 0, 36, { size: 110, weight: 800, family: 'display', color: '#05060A', align: 'center' });
    ctx.restore();
    text(ctx, n.toLowerCase(), cx, y + 330, { size: 40, weight: 800, family: 'display', color: col, align: 'center', alpha: clamp(k) });
    text(ctx, tag, cx, y + 380, { size: 28, weight: 600, family: 'mono', color: DARK.dim, align: 'center', alpha: clamp(k) });
  });
  text(ctx, 'vs', x + w / 2, y + 170, { size: 64, weight: 800, family: 'display', color: DARK.ink, align: 'center', alpha: clamp(k) });
}
function drawAtt(ctx, att, x, y, w, t, ap) {
  const h = ATT_H[att];
  if (att === 'drop-train') attDrop(ctx, x, y, w, h, t, true, ap);
  else if (att === 'drop-eval') attDrop(ctx, x, y, w, h, t, false, ap);
  else if (att === 'bn-train') attBN(ctx, x, y, w, h, t, true);
  else if (att === 'bn-eval') attBN(ctx, x, y, w, h, t, false);
  else if (att === 'runs') attRuns(ctx, x, y, w, h, ap);
  else if (att === 'self') attSelf(ctx, x, y, w, h, t, ap);
  else if (att === 'intro') attIntro(ctx, x, y, w, h, t, ap);
}

function header(ctx, t, env) {
  glass(ctx, 40, 110, W - 80, 190, { r: 40, rim: 0.2 });
  text(ctx, 'layers · gc', 90, 190, { size: 54, weight: 800, family: 'display', color: DARK.ink });
  label(ctx, '3 members · dropout, batchnorm, narrator', 90, 244, { size: 24, spacing: 2 });
  ['DROPOUT', 'BATCHNORM', 'NARRATOR'].forEach((n, i) => {
    const cx = 770 + i * 70;
    ctx.beginPath(); ctx.arc(cx, 180, 30, 0, 7); ctx.fillStyle = COL[n]; ctx.fill();
    text(ctx, n[0], cx, 192, { size: 34, weight: 800, family: 'display', color: '#05060A', align: 'center' });
  });
  const evalMode = env.reached('dropout-wakes') || env.is('mode-train') && env.phase('mode-train').p > 0.55;
  const col = evalMode ? NEON.teal : NEON.coral;
  const pop = env.is('mode-train') ? 1 + 0.12 * Math.max(0, Math.sin(env.phase('mode-train').p * 18)) * (1 - env.phase('mode-train').p) : 1;
  ctx.save(); ctx.translate(W - 190, 262); ctx.scale(pop, pop);
  glow(ctx, col, 18, () => { rr(ctx, -110, -22, 220, 44, 22); ctx.fillStyle = withAlpha(col, 0.2); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke(); });
  text(ctx, evalMode ? 'EVAL MODE' : 'TRAIN MODE', 0, 9, { size: 26, weight: 800, family: 'mono', color: col, align: 'center' });
  ctx.restore();
}

export default defineVideo({
  id: 32,
  accent: 'violet',
  backdrop: { style: 'dots', glow: 0.6, glowAt: [W * 0.5, H * 0.3] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 24, colour: NEON.violet, alpha: 0.18, speed: 10, size: 2.5 });
    const keys = env.beats.map((b) => b.key).filter((k) => MSGS[k]);
    const idx = Math.max(0, keys.indexOf(env.key));
    // scroll: bottom of the current item sits at BOT
    const cum = [0]; keys.forEach((k, i) => cum.push(cum[i] + itemH(ctx, k).h));
    const ph = env.phase(env.key);
    const prevBottom = cum[idx];
    const curBottom = cum[idx + 1];
    const settle = idx === 0 ? 1 : easeOut(clamp(ph.local / 0.5));
    const region = BOT - TOP;
    const scrollOf = (b) => Math.max(0, b - region);
    const scroll = lerp(scrollOf(prevBottom), scrollOf(curBottom), settle);
    ctx.save();
    if (env.is('rule')) ctx.globalAlpha = lerp(1, 0.18, easeOut(clamp(ph.local / 0.6)));
    ctx.beginPath(); ctx.rect(0, TOP - 10, W, BOT - TOP + 40); ctx.clip();
    keys.forEach((k, i) => {
      if (i > idx) return;
      const m = MSGS[k];
      const { h: hh, bh } = itemH(ctx, k);
      const top = TOP + cum[i] - scroll;
      const age = i === idx ? 1 : 1;
      const fade = clamp((top + hh - TOP - 20) / 120) * clamp((BOT + 60 - top) / 60);
      const local = i === idx ? ph.local : 99;
      const start = i === idx ? 0 : 99;
      const typing = i === idx && !m.sys && local < 0.6;
      const pop = i === idx ? (m.sys ? easeOut(clamp(local / 0.35)) : clamp((local - 0.5) / 0.35)) : 1;
      ctx.save();
      ctx.globalAlpha *= fade;
      if (m.sys) {
        const tw = 800;
        glass(ctx, W / 2 - tw / 2, top + 14, tw, 64, { r: 32, fill: 'rgba(185,131,255,0.1)', edge: 'rgba(185,131,255,0.35)' });
        text(ctx, m.sys, W / 2, top + 56, { size: 30, weight: 700, family: 'body', color: NEON.violet, align: 'center', alpha: pop });
        if (m.att) drawAtt(ctx, m.att, 150, top + 100, 780, t, i === idx ? clamp(local / 1.6) : 1);
      } else {
        const side = m.who === 'DROPOUT' ? 'left' : 'right';
        const bx = side === 'left' ? X0 : X0 + XW - BW;
        const chosen = typing ? { typing: true, p: 1 } : { str: m.str, p: pop };
        if (typing || pop > 0) {
          const r = chatBubble(ctx, { x: bx, y: top + 8, w: BW, side, name: m.who.toLowerCase(), nameColour: COL[m.who], fill: side === 'left' ? '#2A1B24' : '#13302F', t, ...chosen });
          if (m.att && !typing) drawAtt(ctx, m.att, side === 'left' ? X0 : X0 + XW - 780, top + bh + 6, 780, t, i === idx ? clamp((local - 0.5) / 1.5) : 1);
        }
      }
      ctx.restore();
    });
    ctx.restore();
    header(ctx, t, env);
    // reaction hearts for the closing rule
    if (env.is('rule')) {
      const p = env.phase('rule').local;
      for (let i = 0; i < 9; i++) {
        const a = clamp((p - 0.6 - i * 0.2) / 0.3) * (1 - clamp((p - 0.6 - i * 0.2) / 1.6));
        ctx.save(); ctx.globalAlpha = a; heart(ctx, 160 + ((i * 331) % 700), 1330 - ((p - 0.6 - i * 0.2) * 160), 34, i % 3 === 0 ? NEON.teal : NEON.violet); ctx.restore();
      }
      const L = [['TRAIN: RANDOM', NEON.coral, 0.2, 640], ['EVAL: SAME IN,', NEON.teal, 1.4, 840], ['SAME OUT.', NEON.teal, 1.9, 990]];
      L.forEach(([str, col, at, y]) => { const q = clamp((p - at) / 0.5); if (q > 0) bigType(ctx, str, W / 2, y, { size: 88, p: q, mode: 'rise', glowColor: col, glowBlur: 24, color: col === NEON.coral ? DARK.ink : col }); });
    }
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.2) * 0.5, { kind: 'flash', colour: '#B983FF' });
    vignette(ctx, 0.6);
    grain(ctx, t, 0.05);
  },
});
