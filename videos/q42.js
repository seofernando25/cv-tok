// Q42 · "Delete the position tags" — format: counterfactual (what if we deleted it?)
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  bigType, label, glass, glow, neonPath, particles, grain, vignette, transition, rr, text,
} from '../lib/kit.js';

const CX = W / 2;
const AMBER = NEON.amber, ROSE = NEON.rose, LIME = NEON.lime, TEAL = NEON.teal;
const RED = '#E5384F', PAPER = '#F4F1EA';

// ---- the stop sign as a 9x9 token grid --------------------------------------
const N = 9;
const inside = (r, c) => r >= 0 && c >= 0 && r < N && c < N && r + c >= 2 && r + (N - 1 - c) >= 2 && (N - 1 - r) + c >= 2 && (N - 1 - r) + (N - 1 - c) >= 2;
const isEdge = (r, c) => inside(r, c) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !inside(r + a, c + b));
const isPicto = (r, c) => inside(r, c) && !isEdge(r, c) && ((r === 4 && c >= 2 && c <= 6) || (c === 4 && r >= 2 && r <= 6));
const kindOf = (r, c) => (!inside(r, c) ? 'none' : isEdge(r, c) ? 'edge' : isPicto(r, c) ? 'picto' : 'body');
const TOKENS = Array.from({ length: N * N }, (_, i) => ({ i, r: Math.floor(i / N), c: i % N, kind: kindOf(Math.floor(i / N), i % N) }));
// deterministic scramble: token i lands in slot PERM[i]
const PERM = (() => { const R = rng(11); const a = TOKENS.map((_, i) => i); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; })();
const hash = (i) => ((i * 2654435761) >>> 0) / 4294967296;

const fillOf = (k) => (k === 'edge' ? PAPER : k === 'picto' ? PAPER : k === 'body' ? RED : 'rgba(255,255,255,0.07)');

/**
 * Draw the token grid. o: s, x0, y0, shuf 0..1, tags (0..1 present), tagFall 0..1 (tags flying away),
 * pop (reveal 0..1), glowKind, dim (kinds to dim), blurEdge.
 */
function grid(ctx, o) {
  const { s, x0, y0, shuf = 0, tags = 1, tagFall = 0, reveal = 1, glowKind = null, dimKinds = [], blurEdge = 0, t = 0 } = o;
  const pos = (i, k) => { const slot = lerp(i, PERM[i], 0); const j = PERM[i]; const a = [x0 + (i % N) * s, y0 + Math.floor(i / N) * s]; const b = [x0 + (j % N) * s, y0 + Math.floor(j / N) * s]; return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), slot]; };
  for (const tk of TOKENS) {
    const rv = clamp(reveal * 1.6 - hash(tk.i) * 0.6);
    if (rv <= 0) continue;
    const e = easeInOut(clamp(shuf * 1.25 - hash(tk.i + 5) * 0.25));
    const [x, y] = pos(tk.i, e);
    const dim = dimKinds.includes(tk.kind);
    const lit = glowKind && tk.kind === glowKind;
    ctx.save();
    ctx.globalAlpha *= rv * (dim ? 0.25 : 1);
    ctx.translate(x + s / 2, y + s / 2);
    ctx.scale(0.5 + 0.5 * easeOutBack(rv), 0.5 + 0.5 * easeOutBack(rv));
    ctx.translate(-s / 2, -s / 2);
    if (lit) { ctx.shadowColor = LIME; ctx.shadowBlur = 26 + 10 * Math.sin(t * 8 + tk.i); }
    if (blurEdge && tk.kind === 'edge') { ctx.shadowColor = ROSE; ctx.shadowBlur = 30 * blurEdge; }
    rr(ctx, 4, 4, s - 8, s - 8, s * 0.16);
    ctx.fillStyle = fillOf(tk.kind);
    ctx.fill();
    if (lit) { ctx.lineWidth = 4; ctx.strokeStyle = LIME; ctx.stroke(); }
    ctx.restore();
    // position tag chip (amber), flies away when deleted
    if (tags > 0 && tk.kind !== 'none') {
      const fall = clamp(tagFall * 1.5 - hash(tk.i + 9) * 0.5);
      if (fall < 1) {
        ctx.save();
        ctx.globalAlpha *= rv * tags * (1 - fall);
        ctx.translate(x + s * 0.16 + (hash(tk.i) - 0.5) * 200 * fall, y + s * 0.16 - fall * 420);
        ctx.rotate((hash(tk.i + 2) - 0.5) * 3 * fall);
        ctx.shadowColor = AMBER; ctx.shadowBlur = 12;
        rr(ctx, 0, 0, s * 0.34, s * 0.2, 4);
        ctx.fillStyle = AMBER;
        ctx.fill();
        ctx.restore();
      }
    }
  }
}

const BOX = (s, x0, y0) => ({ x: x0 + 0.5 * s, y: y0 + 0.5 * s, w: 8 * s, h: 8 * s });

function frameBox(ctx, b, colour, { width = 6, dash = null, alpha = 1, blur = 18 } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.shadowColor = colour; ctx.shadowBlur = blur;
  if (dash) ctx.setLineDash(dash);
  rr(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.stroke();
  ctx.restore();
}

function hud(ctx, str, colour, p = 1, y = 190) {
  glass(ctx, CX - 330, y - 56, 660, 84, { accent: null, alpha: p, rim: 0.2 });
  ctx.save(); ctx.globalAlpha *= p;
  ctx.fillStyle = colour; ctx.shadowColor = colour; ctx.shadowBlur = 14;
  ctx.beginPath(); ctx.arc(CX - 280, y - 14, 10, 0, 7); ctx.fill();
  ctx.restore();
  label(ctx, str, CX - 250, y - 2, { color: colour, size: 30, alpha: p, spacing: 3 });
}

// ---- shots ----------------------------------------------------------------
function shotCold(ctx, t, env) {
  const ph = env.phase('cold-open');
  const s = 80, x0 = CX - 4.5 * s, y0 = 300;
  grid(ctx, { s, x0, y0, reveal: clamp(ph.local / 0.9), t });
  hud(ctx, 'POSITION TAGS · ON', LIME, clamp(ph.local * 2));
  // the forbidden key
  const press = easeOut(clamp((env.cue('cold-open', 'delete') + 0.1) / 0.25));
  const kx = CX, ky = 1090 + press * 14;
  ctx.save();
  glow(ctx, ROSE, 40 + 30 * press, () => { rr(ctx, kx - 190, ky - 62, 380, 124, 26); ctx.fillStyle = '#1B0F18'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = ROSE; ctx.stroke(); });
  text(ctx, 'DELETE', kx, ky + 18, { size: 66, weight: 800, family: 'mono', color: ROSE, align: 'center' });
  ctx.restore();
  // cursor
  const cx = lerp(CX + 300, CX + 60, easeOut(clamp(ph.local / 1.2)));
  const cy = lerp(1300, ky + 34, easeOut(clamp(ph.local / 1.2)));
  ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = PAPER; ctx.shadowColor = '#000'; ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 62); ctx.lineTo(16, 48); ctx.lineTo(30, 78); ctx.lineTo(42, 72); ctx.lineTo(28, 44); ctx.lineTo(50, 44); ctx.closePath(); ctx.fill(); ctx.restore();
}

function shotWorking(ctx, t, env) {
  const ph = env.phase('working');
  const s = 100, x0 = CX - 4.5 * s, y0 = 250;
  grid(ctx, { s, x0, y0, reveal: 1, t });
  hud(ctx, 'WITH POSITION TAGS', LIME, 1);
  // attention arcs from one token to several, drawn after "attention"
  const k = clamp(env.cue('working', 'Attention') / 0.9);
  const from = [x0 + 1.5 * s + s / 2, y0 + 4.5 * s];
  const targets = [[7, 1], [7, 7], [4, 4], [1, 4], [4, 7], [6, 6]];
  targets.forEach(([r, c], n) => {
    const to = [x0 + c * s + s / 2, y0 + r * s + s / 2];
    const mx = (from[0] + to[0]) / 2, my = (from[1] + to[1]) / 2 - 140 - n * 8;
    neonPath(ctx, sampleQuad(from, [mx, my], to), { colour: TEAL, width: 4, p: clamp(k * 1.6 - n * 0.12), blur: 12 });
  });
  const bk = clamp(env.cue('working', 'boxes') / 0.5);
  const b = BOX(s, x0, y0);
  if (bk > 0) frameBox(ctx, b, LIME, { width: 7, alpha: bk });
  if (bk > 0.2) label(ctx, 'tight box', b.x + b.w - 8, b.y + b.h + 44, { color: LIME, align: 'right', size: 32, alpha: bk });
}
function sampleQuad(a, m, b, n = 18) {
  return Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [(1 - u) * (1 - u) * a[0] + 2 * (1 - u) * u * m[0] + u * u * b[0], (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * m[1] + u * u * b[1]]; });
}

function shotDelete(ctx, t, env) {
  const ph = env.phase('delete');
  const s = 84, x0 = CX - 4.5 * s, y0 = 250;
  const fall = clamp(ph.local / 1.2);
  grid(ctx, { s, x0, y0, tagFall: fall, t });
  hud(ctx, fall > 0.05 ? 'POSITION TAGS · DELETED' : 'POSITION TAGS · ON', fall > 0.05 ? ROSE : LIME, 1);
  // red scan glitch
  if (ph.local < 0.7) transition(ctx, ph.local / 0.7, { kind: 'glitch', t });
  // big red X flashes over the sign
  const x = clamp((ph.local - 0.1) / 0.3) * (1 - clamp((ph.local - 0.9) / 0.5));
  if (x > 0) { ctx.save(); ctx.globalAlpha = x * 0.9; ctx.strokeStyle = ROSE; ctx.lineWidth = 26; ctx.lineCap = 'round'; ctx.shadowColor = ROSE; ctx.shadowBlur = 40; ctx.beginPath(); ctx.moveTo(CX - 280, y0 + 120); ctx.lineTo(CX + 280, y0 + 636); ctx.moveTo(CX + 280, y0 + 120); ctx.lineTo(CX - 280, y0 + 636); ctx.stroke(); ctx.restore(); }
  // calm loss curve: nothing crashes
  const cp = clamp(env.cue('delete', 'loss') / 1.4);
  glass(ctx, 120, 1030, 840, 150, { accent: null, rim: 0.2 });
  label(ctx, 'training loss', 150, 1076, { size: 28, color: DARK.dim });
  const pts = Array.from({ length: 20 }, (_, i) => [150 + i * 38, 1160 - 70 * (1 - Math.exp(-i / 6)) - 0]).map(([x2, y2], i) => [x2 + 0, 1090 + 60 * (1 - Math.exp(-i / 5)) + 3 * Math.sin(i * 2.2)]);
  neonPath(ctx, pts, { colour: LIME, width: 6, p: cp, blur: 10 });
  if (cp > 0.9) label(ctx, 'no error', 940, 1076, { align: 'right', size: 28, color: LIME });
}

function shotShuffle(ctx, t, env) {
  const ph = env.phase('shuffle');
  const s = 84, x0 = CX - 4.5 * s, y0 = 250;
  const sk = easeInOut(clamp((env.cue('shuffle', 'Scramble') + 0.1) / 1.6));
  grid(ctx, { s, x0, y0, shuf: sk, tags: 0, t });
  hud(ctx, sk > 0.05 ? 'TOKENS · SHUFFLED' : 'NO TAGS', sk > 0.05 ? AMBER : ROSE, 1);
  // the pooled output: identical before and after
  const gp = clamp(env.cue('shuffle', 'same') / 0.5);
  glass(ctx, 120, 1030, 840, 160, { accent: null, rim: 0.2, alpha: 1 });
  const heights = [0.35, 0.9, 0.5, 0.7, 0.25];
  [['before', 190], ['after', 590]].forEach(([nm, bx], gi) => {
    const a = gi === 0 ? 1 : clamp(gp * 1.4);
    label(ctx, nm, bx, 1076, { size: 28, alpha: a, color: DARK.dim });
    heights.forEach((h, i) => { ctx.save(); ctx.globalAlpha = a; rr(ctx, bx + i * 56, 1170 - 70 * h, 40, 70 * h, 8); ctx.fillStyle = TEAL; ctx.fill(); ctx.restore(); });
  });
  text(ctx, '=', CX + 10, 1150, { size: 90, weight: 800, family: 'display', color: LIME, align: 'center', alpha: gp });
}

function shotClass(ctx, t, env) {
  const s = 84, x0 = CX - 4.5 * s, y0 = 250;
  const lit = clamp(env.cue('class-good', 'pictogram') / 0.4);
  grid(ctx, { s, x0, y0, shuf: 1, tags: 0, glowKind: lit > 0 ? 'picto' : null, dimKinds: lit > 0 ? ['edge', 'body', 'none'] : [], t });
  hud(ctx, 'JOB · WHAT IS IT?', TEAL, 1);
  const mp = easeOut(clamp(env.cue('class-good', 'Mix') / 1.6));
  glass(ctx, 120, 1030, 840, 150, { accent: null, rim: 0.2 });
  label(ctx, 'class: stop sign', 150, 1078, { size: 30, color: LIME });
  rr(ctx, 150, 1100, 780, 44, 12); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
  glow(ctx, LIME, 20, () => { rr(ctx, 150, 1100, Math.max(16, 780 * 0.93 * mp), 44, 12); ctx.fillStyle = LIME; ctx.fill(); });
  const up = clamp(env.cue('class-good', 'Accuracy') / 0.4);
  if (up > 0) text(ctx, 'ACCURACY ▲', 930, 1078, { size: 34, weight: 800, family: 'mono', color: LIME, align: 'right', alpha: up });
}

function shotBox(ctx, t, env) {
  const ph = env.phase('box-bad');
  const s = 84, x0 = CX - 4.5 * s, y0 = 250;
  const blur = easeOut(clamp(env.cue('box-bad', 'blurs') + 1) / 1);
  grid(ctx, { s, x0, y0, shuf: 0, tags: 0, blurEdge: 1, t });
  hud(ctx, 'JOB · WHERE EXACTLY?', ROSE, 1);
  const b = BOX(s, x0, y0);
  frameBox(ctx, b, LIME, { width: 5, dash: [18, 14], alpha: 0.9, blur: 8 });
  // the predicted box: many jittery, too-fat candidates
  const spread = clamp(env.cue('box-bad', 'edge') / 1.2 + 0.1);
  for (let k = 0; k < 6; k++) {
    const jx = Math.sin(t * 3 + k * 1.9) * 26 * spread, jy = Math.cos(t * 2.6 + k * 2.3) * 26 * spread;
    const g = 22 * spread * (1 + (k % 3) * 0.4);
    frameBox(ctx, { x: b.x - g + jx, y: b.y - g + jy, w: b.w + g * 2 - jx * 0.4, h: b.h + g * 2 - jy * 0.4 }, ROSE, { width: 5, alpha: 0.42, blur: 14 });
  }
  glass(ctx, 120, 1030, 840, 150, { accent: null, rim: 0.2 });
  label(ctx, 'box IoU', 150, 1078, { size: 30, color: ROSE });
  const iou = lerp(1, 0.52, easeOut(clamp(env.cue('box-bad', 'slips') / 0.8 + 0.0)));
  rr(ctx, 150, 1100, 780, 44, 12); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
  glow(ctx, ROSE, 16, () => { rr(ctx, 150, 1100, 780 * (env.cue('box-bad', 'slips') < -1 ? 1 : iou), 44, 12); ctx.fillStyle = ROSE; ctx.fill(); });
  const dn = clamp(env.cue('box-bad', 'slips') / 0.4);
  if (dn > 0) text(ctx, 'IoU ▼', 930, 1078, { size: 34, weight: 800, family: 'mono', color: ROSE, align: 'right', alpha: dn });
}

function shotRestore(ctx, t, env) {
  const ph = env.phase('restore');
  const s = 84, x0 = CX - 4.5 * s, y0 = 250;
  const back = easeOut(clamp(env.cue('restore', 'tags') / 0.9 + 0.15));
  grid(ctx, { s, x0, y0, shuf: 1 - easeInOut(clamp(env.cue('restore', 'Order') / 1.2 + 0.0)) * (env.cue('restore', 'Order') < -9 ? 0 : 1), tags: back, t });
  hud(ctx, 'POSITION TAGS · RESTORED', LIME, 1);
  const snap = easeOutBack(clamp(env.cue('restore', 'snaps') / 0.5));
  const b = BOX(s, x0, y0);
  const fat = (1 - clamp(snap)) * 26;
  frameBox(ctx, { x: b.x - fat, y: b.y - fat, w: b.w + fat * 2, h: b.h + fat * 2 }, LIME, { width: 7, alpha: 1, blur: 24 });
  glass(ctx, 120, 1030, 840, 150, { accent: null, rim: 0.2 });
  label(ctx, 'box IoU', 150, 1078, { size: 30, color: LIME });
  const iou = lerp(0.52, 1, easeOut(clamp(env.cue('restore', 'sharp') / 0.8 + 0.2)));
  rr(ctx, 150, 1100, 780, 44, 12); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
  glow(ctx, LIME, 16, () => { rr(ctx, 150, 1100, 780 * iou, 44, 12); ctx.fillStyle = LIME; ctx.fill(); });
  // number chips for a few tokens
  [[0, 2], [4, 4], [8, 6]].forEach(([r, c], n) => {
    const a = clamp((back - 0.5) * 2);
    if (a > 0) text(ctx, `${r + 1}·${c + 1}`, x0 + c * s + s * 0.5, y0 + r * s + s * 0.62, { size: 30, weight: 800, family: 'mono', color: '#000', align: 'center', alpha: a });
  });
}

function shotRole(ctx, t, env) {
  const ph = env.phase('role');
  const k = easeOutBack(clamp(ph.local / 0.6));
  // one token, enlarged
  ctx.save(); ctx.translate(CX, 560); ctx.scale(k, k);
  glow(ctx, RED, 50, () => { rr(ctx, -190, -190, 380, 380, 56); ctx.fillStyle = RED; ctx.fill(); });
  ctx.restore();
  // its tag lifts off it
  const tg = easeOutBack(clamp(env.cue('role', 'tell') / 0.5 + 0.0));
  const ty = lerp(560, 360, tg);
  const tagA = clamp(env.cue('role', 'tells') / 0.3);
  glow(ctx, AMBER, 30, () => { rr(ctx, CX - 260, ty - 160 - 20, 520, 110, 22); ctx.fillStyle = AMBER; ctx.fill(); });
  text(ctx, 'row 3 · col 7', CX, ty - 160 + 55, { size: 62, weight: 800, family: 'mono', color: '#1A1200', align: 'center' });
  // mini map showing where the token sits
  const ms = 54, mx = CX - 4.5 * ms, my = 900;
  TOKENS.forEach((tk) => {
    const hot = tk.r === 2 && tk.c === 6;
    ctx.save();
    if (hot) { ctx.shadowColor = AMBER; ctx.shadowBlur = 24 + 10 * Math.sin(t * 7); }
    rr(ctx, mx + tk.c * ms + 3, my + tk.r * ms + 3, ms - 6, ms - 6, 8);
    ctx.fillStyle = hot ? AMBER : 'rgba(255,255,255,0.12)'; ctx.fill(); ctx.restore();
  });
  label(ctx, 'where it sits in the picture', CX, my + 9 * ms + 54, { align: 'center', size: 30, color: DARK.dim });
}

function shotLock(ctx, t, env) {
  ctx.save(); ctx.globalAlpha = 0.13;
  const s = 84; grid(ctx, { s, x0: CX - 4.5 * s, y0: 520, tags: 1, t }); ctx.restore();
  bigType(ctx, 'ATTENTION', CX, 480, { size: 130, p: clamp(env.phase('lock').local / 0.5), glowColor: TEAL, glowBlur: 24 });
  bigType(ctx, 'SEES WHAT.', CX, 640, { size: 130, p: clamp(env.phase('lock').local / 0.8), color: TEAL, glowColor: TEAL, glowBlur: 24 });
  const w = clamp(env.cue('lock', 'Position') / 0.4 + 0.0);
  if (env.cue('lock', 'Position') > -0.1) {
    bigType(ctx, 'POSITION', CX, 930, { size: 130, p: clamp(env.cue('lock', 'Position') / 0.5 + 0.2), glowColor: AMBER, glowBlur: 24 });
    bigType(ctx, 'SAYS WHERE.', CX, 1090, { size: 130, p: clamp(env.cue('lock', 'says') / 0.6 + 0.3), color: AMBER, glowColor: AMBER, glowBlur: 24 });
  }
}

const SHOTS = {
  'cold-open': shotCold, working: shotWorking, delete: shotDelete, shuffle: shotShuffle,
  'class-good': shotClass, 'box-bad': shotBox, restore: shotRestore, role: shotRole, lock: shotLock,
};

export default defineVideo({
  id: 42,
  accent: 'rose',
  backdrop: { style: 'scan', glow: 0.6, glowAt: [W * 0.5, H * 0.28] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 30, colour: ROSE, alpha: 0.18, speed: 12, size: 2.5 });
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.22) * 0.5, { kind: 'flash', colour: env.key === 'delete' ? '#FF4F8B' : '#ffffff' });
    vignette(ctx, 0.7);
    grain(ctx, t, 0.05);
  },
});
