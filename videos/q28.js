// Q28 · "Squeeze, then convolve" — format: cheat-code. 8-bit HUD, button combo, boss HP bar.
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  label, glow, particles, grain, vignette, transition, text, bigType,
} from '../lib/kit.js';

const AC = NEON.lime, SQ = NEON.sky, BIG = NEON.rose, HOT = NEON.amber;
const CX = W / 2;
const px = (ctx, x, y, w, h, c, a = 1) => { ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); ctx.restore(); };
function pxBox(ctx, x, y, w, h, fill, edge, a = 1, b = 6) {
  px(ctx, x, y, w, h, edge, a); px(ctx, x + b, y + b, w - 2 * b, h - 2 * b, fill, a);
}
function bitmap(ctx, rows, x, y, s, c, a = 1) {
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === '#') px(ctx, x + i * s, y + j * s, s, s, c, a); }));
}
/** Pseudo-3D stack of channel layers. */
function slab(ctx, x, y, w, h, layers, c, a = 1) {
  const n = Math.max(1, layers);
  for (let i = n - 1; i >= 0; i--) {
    const ox = i * 7, oy = -i * 7;
    px(ctx, x + ox, y + oy, w, h, 'rgba(8,10,16,0.9)', a);
    px(ctx, x + ox, y + oy, w, 4, c, a * 0.9); px(ctx, x + ox, y + oy, 4, h, c, a * 0.9);
    px(ctx, x + ox, y + oy + h - 4, w, 4, c, a * 0.5); px(ctx, x + ox + w - 4, y + oy, 4, h, c, a * 0.5);
  }
}
function hp(ctx, x, y, w, h, segs, a = 1) {
  px(ctx, x - 6, y - 6, w + 12, h + 12, '#222638', a);
  px(ctx, x, y, w, h, '#05060A', a);
  let acc = 0;
  segs.forEach(([f, c]) => { px(ctx, x + acc, y, w * f, h, c, a); acc += w * f; });
  for (let i = 1; i < 20; i++) px(ctx, x + (w * i) / 20, y, 3, h, 'rgba(0,0,0,0.5)', a);
}
const INVADER = ['..#.....#..', '...#...#...', '..#######..', '.##.###.##.', '###########', '#.#######.#', '#.#.....#.#', '...##.##...'];
const LOCK = ['....######....', '...##....##...', '...#......#...', '...#......#...', '..##########..', '..##########..', '..####..####..', '..####..####..', '..#####.#####.', '..#####.#####.', '..##########..'];

function shotUnlock(ctx, t, env) {
  const ph = env.phase('unlock');
  const pop = easeOutBack(clamp(ph.local / 0.5));
  const lift = easeOut(clamp((ph.local - 0.5) / 0.5));
  ctx.save();
  ctx.translate(CX, 470); ctx.scale(pop, pop);
  const s = 20, ox = -7 * s;
  glow(ctx, AC, 40, () => {
    bitmap(ctx, LOCK.slice(4), ox, -2 * s + 4 * s * 0, s, AC);
    bitmap(ctx, LOCK.slice(0, 4), ox, -6 * s - lift * 70, s, AC, 1 - lift * 0.3);
  });
  ctx.restore();
  const k = clamp((ph.local - 0.6) / 0.5);
  glow(ctx, AC, 30, () => bigType(ctx, 'CHEAT CODE', CX, 800, { size: 120, p: k, mode: 'type', color: AC, letterSpacing: 4 }));
  bigType(ctx, 'UNLOCKED', CX, 940, { size: 120, p: clamp((ph.local - 0.9) / 0.6), mode: 'type', color: DARK.ink, letterSpacing: 4 });
  const blink = Math.floor(t * 3) % 2;
  if (ph.local > 1.4) label(ctx, blink ? '★ NEW SECRET · +1 ★' : '', CX, 1040, { align: 'center', color: HOT, size: 34 });
  // XP bar
  hp(ctx, 140, 200, 800, 30, [[0.62 + 0.3 * easeOut(clamp(ph.local / 1.5)), AC]]);
  label(ctx, 'XP', 140, 180, { color: DARK.dim });
}

function chip(ctx, x, y, str, sub, c, press) {
  const dy = press * 14;
  px(ctx, x - 150, y + 150, 300, 24, 'rgba(0,0,0,0.6)');
  glow(ctx, c, 30 * press, () => pxBox(ctx, x - 150, y + dy, 300, 160 - dy, '#0B0D14', c));
  text(ctx, str, x, y + dy + 105, { size: 90, weight: 800, family: 'mono', color: c, align: 'center' });
  label(ctx, sub, x, y + 230, { align: 'center', color: c, size: 32 });
}
function shotCode(ctx, t, env) {
  const ph = env.phase('code');
  label(ctx, 'ENTER COMBO', CX, 250, { align: 'center', color: DARK.dim, size: 34 });
  const c1 = env.cue('code', 'one'), c2 = env.cue('code', 'five');
  const p1 = c1 > 0 && c1 < 0.3 ? 1 : 0, p2 = c2 > 0 && c2 < 0.3 ? 1 : 0;
  const k1 = easeOutBack(clamp(ph.local / 0.4)), k2 = easeOutBack(clamp((ph.local - 0.25) / 0.4));
  ctx.save(); ctx.translate(CX - 230, 0); ctx.globalAlpha = clamp(k1); chip(ctx, 0, 430, '1×1', 'SQUEEZE', SQ, p1); ctx.restore();
  text(ctx, '→', CX, 560, { size: 90, weight: 800, color: DARK.dim, align: 'center', family: 'mono' });
  ctx.save(); ctx.translate(CX + 230, 0); ctx.globalAlpha = clamp(k2); chip(ctx, 0, 430, '5×5', 'SPEND', BIG, p2); ctx.restore();
  // combo inputs filling
  for (let i = 0; i < 2; i++) {
    const on = i === 0 ? c1 > 0 : c2 > 0;
    px(ctx, CX - 110 + i * 130, 800, 90, 16, on ? (i ? BIG : SQ) : '#262a3a');
  }
  const ok = easeOutBack(clamp((c2 - 0.3) / 0.4));
  if (ok > 0) {
    ctx.save(); ctx.translate(CX, 930); ctx.scale(ok, ok);
    glow(ctx, AC, 30, () => text(ctx, 'COMBO OK!', 0, 0, { size: 90, weight: 800, family: 'mono', color: AC, align: 'center', baseline: 'middle' }));
    ctx.restore();
  }
}

function shotBoss(ctx, t, env) {
  const ph = env.phase('boss');
  const a = clamp(ph.local / 0.4);
  // input slab + kernel
  slab(ctx, 120, 500, 230, 230, 12, SQ, a);
  label(ctx, '28×28×192', 120, 780, { color: SQ, size: 30, alpha: a });
  const kn = easeOutBack(clamp((ph.local - 0.5) / 0.5));
  ctx.save(); ctx.translate(255, 615 - 0); ctx.scale(kn, kn);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) px(ctx, -50 + i * 20, -50 + j * 20, 17, 17, BIG);
  ctx.restore();
  label(ctx, '5×5 × 192', 255, 860, { align: 'center', color: BIG, size: 30, alpha: kn });
  text(ctx, '→', 440, 640, { size: 80, weight: 800, color: DARK.dim, family: 'mono', align: 'center' });
  // boss
  const bs = easeOutBack(clamp((ph.local - 0.2) / 0.6));
  const bob = Math.sin(t * 5) * 8;
  ctx.save(); ctx.translate(730, 470 + bob); ctx.scale(bs, bs);
  glow(ctx, BIG, 30, () => bitmap(ctx, INVADER, -110, -80, 20, BIG));
  px(ctx, -70, -22, 30, 30, '#05060A'); px(ctx, 40, -22, 30, 30, '#05060A');
  ctx.restore();
  // HP
  const cue = env.cue('boss', 'hundred');
  const val = 120.4 * easeOut(clamp((cue + 0.2) / 1.0));
  label(ctx, 'BOSS · MULTIPLICATIONS', 90, 220, { color: BIG, size: 30 });
  hp(ctx, 90, 240, 900, 56, [[(val / 120.4), BIG]], clamp(ph.local / 0.5));
  text(ctx, `${val.toFixed(1)} M`, 990, 420, { size: 100, weight: 800, family: 'mono', color: DARK.ink, align: 'right' });
  const sh = clamp((env.cue('boss', 'brutal') + 0.1) / 0.3);
  if (sh > 0) glow(ctx, BIG, 40, () => text(ctx, 'BRUTAL', CX, 990, { size: 110, weight: 800, family: 'mono', color: BIG, align: 'center', alpha: Math.min(1, sh) }));
  label(ctx, '28 × 28 × 32 × 25 × 192', CX, 940, { align: 'center', color: DARK.dim, size: 30 });
}

function shotProof(ctx, t, env) {
  const ph = env.phase('proof');
  const a = clamp(ph.local / 0.4);
  // pipeline
  slab(ctx, 80, 390, 170, 170, 10, SQ, a);
  label(ctx, '192', 120, 610, { color: SQ, size: 30, alpha: a });
  const sq = easeInOut(clamp((env.cue('proof', 'sixteen') + 0.1) / 0.8));
  const neckX = 340;
  px(ctx, neckX, 450, 18, 60, SQ, a); px(ctx, neckX + 30, 450, 18, 60, SQ, a * clamp(sq * 3));
  label(ctx, '1×1', neckX + 28, 430, { align: 'center', color: SQ, size: 30 });
  text(ctx, '→', 300, 495, { size: 50, weight: 800, family: 'mono', color: DARK.dim, align: 'center' });
  slab(ctx, 440, lerp(390, 450, sq), 60, lerp(170, 60, sq), 2, AC, a);
  label(ctx, '16', 440, 610, { color: AC, size: 30, alpha: a });
  text(ctx, '→', 560, 495, { size: 50, weight: 800, family: 'mono', color: DARK.dim, align: 'center' });
  const kn = clamp((env.cue('proof', 'ten') + 0.1) / 0.4);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) px(ctx, 610 + i * 12, 465 + j * 12, 10, 10, BIG, kn > 0 ? 1 : 0.5);
  label(ctx, '5×5', 640, 430, { align: 'center', color: BIG, size: 30 });
  text(ctx, '→', 720, 495, { size: 50, weight: 800, family: 'mono', color: DARK.dim, align: 'center' });
  slab(ctx, 780, 420, 120, 120, 4, HOT, a);
  label(ctx, '32', 780, 600, { color: HOT, size: 30, alpha: a });
  // HP comparison
  label(ctx, 'DIRECT 5×5', 90, 725, { color: BIG, size: 28 });
  hp(ctx, 90, 745, 900, 40, [[1, 'rgba(255,79,139,0.45)']]);
  text(ctx, '120.4 M', 990, 720, { size: 40, weight: 800, family: 'mono', color: DARK.dim, align: 'right' });
  const sw = easeOut(clamp((env.cue('proof', 'point') + 0.2) / 0.7));
  const sw2 = easeOut(clamp((env.cue('proof', 'ten') + 0.2) / 0.7));
  label(ctx, 'SQUEEZE FIRST', 90, 860, { color: AC, size: 28 });
  hp(ctx, 90, 880, 900, 40, [[(2.4 / 120.4) * sw, SQ], [(10.0 / 120.4) * sw2, AC]]);
  text(ctx, `${(2.4 * sw + 10.0 * sw2).toFixed(1)} M`, 990, 855, { size: 40, weight: 800, family: 'mono', color: DARK.ink, align: 'right' });
  const big = easeOutBack(clamp((env.cue('proof', 'cheaper') + 0.2) / 0.5));
  if (big > 0) {
    ctx.save(); ctx.translate(CX, 1020); ctx.scale(big, big);
    glow(ctx, AC, 50, () => text(ctx, '≈ 10× CHEAPER', 0, 0, { size: 100, weight: 800, family: 'mono', color: AC, align: 'center', baseline: 'middle' }));
    ctx.restore();
  }
}

function shotUse(ctx, t, env) {
  const ph = env.phase('use');
  const colX = [150, 400, 650, 900].map((x) => x - 20);
  px(ctx, 340, 230, 400, 70, '#222638'); px(ctx, 346, 236, 388, 58, '#0B0D14');
  text(ctx, 'INPUT', CX, 280, { size: 40, weight: 800, family: 'mono', color: DARK.ink, align: 'center' });
  const rows = [
    [['1×1', SQ]],
    [['1×1', SQ], ['3×3', BIG]],
    [['1×1', SQ], ['5×5', BIG]],
    [['POOL', DARK.dim], ['1×1', SQ]],
  ];
  const neckGlow = 0.6 + 0.4 * Math.sin(t * 6);
  rows.forEach((col, i) => {
    const k = easeOutBack(clamp((ph.local - 0.2 - i * 0.2) / 0.5));
    if (k <= 0) return;
    const x = colX[i];
    px(ctx, x + 60 - 3, 300, 6, 70 * k, 'rgba(255,255,255,0.25)');
    col.forEach(([nm, c], j) => {
      const first = col.length === 2 ? j === 0 : i === 0;
      const y = (col.length === 1 ? 560 : 380 + j * 180);
      const neckish = nm === '1×1' && col.length === 2 && j === 0;
      glow(ctx, c, neckish ? 22 * neckGlow : 0, () => pxBox(ctx, x, y, 120, 110, '#0B0D14', c, k));
      text(ctx, nm, x + 60, y + 72, { size: 40, weight: 800, family: 'mono', color: c, align: 'center', alpha: k });
      if (neckish) label(ctx, 'NECK', x + 60, y - 14, { align: 'center', color: SQ, size: 24, alpha: k });
    });
    px(ctx, x + 60 - 3, i === 0 ? 670 : 670, 6, 130 * k, 'rgba(255,255,255,0.25)');
  });
  const wide = clamp((env.cue('use', 'branch') + 0.2) / 0.5);
  pxBox(ctx, 120, 800, 840, 80, '#0B0D14', AC, clamp(ph.local - 0.8));
  text(ctx, 'CONCAT  (same height and width)', CX, 852, { size: 36, weight: 800, family: 'mono', color: AC, align: 'center', alpha: clamp(ph.local - 0.8) });
  label(ctx, 'every conv followed by ReLU', CX, 925, { align: 'center', color: DARK.dim, size: 26, alpha: wide * 0 + clamp((env.cue('use', 'relu') + 0.2) / 0.4) });
  const lv = easeOutBack(clamp((env.cue('use', 'narrow') + 0.2) / 0.5));
  if (lv > 0) {
    ctx.save(); ctx.translate(CX, 990); ctx.scale(lv, lv);
    glow(ctx, HOT, 40, () => text(ctx, 'LEVEL UP: NARROW FIRST', 0, 0, { size: 62, weight: 800, family: 'mono', color: HOT, align: 'center', baseline: 'middle' }));
    ctx.restore();
  }
}

const SHOTS = { unlock: shotUnlock, code: shotCode, boss: shotBoss, proof: shotProof, use: shotUse };

export default defineVideo({
  id: 28,
  accent: 'lime',
  backdrop: { style: 'scan', glow: 0.6, glowAt: [W * 0.5, H * 0.3] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 30, colour: AC, alpha: 0.2, speed: 22, size: 6 });
    (SHOTS[env.key] || shotUse)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.25) * 0.5, { kind: 'glitch', colour: AC, t });
    vignette(ctx, 0.65);
    grain(ctx, t, 0.05);
  },
});
