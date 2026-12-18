// Q23 · "Pool Less, See More" — format: before-after (vertical wipe slider, BEFORE/AFTER tags)
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  bigType, label, glass, glow, particles, grain, vignette, transition, rr, text, withAlpha,
} from '../lib/kit.js';

const CX = W / 2;
const AC = NEON.sky;
const HOT = NEON.amber;
const BAD = NEON.rose;
const GOOD = NEON.lime;
const FX = 90, FY = 160, FS = 900; // frame: 900×900 scene

const CLS = {
  person: NEON.amber, car: NEON.coral, tree: NEON.emerald, road: NEON.indigo,
};

/** class at scene point (0..900) */
function cls(x, y) {
  const inR = (a, b, c, d) => x >= a && x <= c && y >= b && y <= d;
  const inC = (cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
  if (inC(700, 430, 40) || inR(662, 470, 738, 640)) return 'person';
  if (inR(120, 470, 520, 640) || inR(210, 390, 440, 470) || inC(210, 655, 48) || inC(440, 655, 48)) return 'car';
  if (inC(815, 320, 95) || inR(800, 400, 832, 610)) return 'tree';
  if (y > 610) return 'road';
  return null;
}

function scenePath(ctx, c) {
  // vector drawing of each class (exact edges)
  const fill = (fn) => { ctx.beginPath(); fn(); ctx.fill(); };
  if (c === 'road') { ctx.fillRect(0, 610, 900, 290); }
  if (c === 'tree') { fill(() => ctx.arc(815, 320, 95, 0, 7)); ctx.fillRect(800, 400, 32, 210); }
  if (c === 'car') {
    ctx.fillRect(120, 470, 400, 170); ctx.fillRect(210, 390, 230, 80);
    fill(() => ctx.arc(210, 655, 48, 0, 7)); fill(() => ctx.arc(440, 655, 48, 0, 7));
  }
  if (c === 'person') { fill(() => ctx.arc(700, 430, 40, 0, 7)); ctx.fillRect(662, 470, 76, 170); }
}

function drawPhoto(ctx) {
  // muted "photo"
  const g = ctx.createLinearGradient(0, 0, 0, 900);
  g.addColorStop(0, '#2b3550'); g.addColorStop(0.68, '#3a4358'); g.addColorStop(0.681, '#2a2d36'); g.addColorStop(1, '#1d1f27');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 900, 900);
  ctx.fillStyle = '#3d4a45'; ctx.beginPath(); ctx.arc(815, 320, 95, 0, 7); ctx.fill(); ctx.fillRect(800, 400, 32, 210);
  ctx.fillStyle = '#6a6f80'; ctx.fillRect(120, 470, 400, 170); ctx.fillRect(210, 390, 230, 80);
  ctx.fillStyle = '#1a1c22'; ctx.beginPath(); ctx.arc(210, 655, 48, 0, 7); ctx.arc(440, 655, 48, 0, 7); ctx.fill();
  ctx.fillStyle = '#9aa0b4'; ctx.fillRect(228, 410, 90, 55); ctx.fillRect(330, 410, 90, 55);
  ctx.fillStyle = '#8b7a66'; ctx.beginPath(); ctx.arc(700, 430, 40, 0, 7); ctx.fill(); ctx.fillRect(662, 470, 76, 170);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.setLineDash([40, 34]); ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(0, 790); ctx.lineTo(900, 790); ctx.stroke(); ctx.setLineDash([]);
}

function blockMask(ctx, cell, a = 0.62) {
  for (let y = 0; y < 900; y += cell) for (let x = 0; x < 900; x += cell) {
    const c = cls(x + cell / 2, y + cell / 2);
    if (!c) continue;
    ctx.fillStyle = withAlpha(CLS[c], a); ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
  }
}
function sharpMask(ctx, a = 0.62) {
  ['road', 'tree', 'car', 'person'].forEach((c) => {
    ctx.fillStyle = withAlpha(CLS[c], a); scenePath(ctx, c);
  });
}

/** the wipe slider frame. s: handle position 0..1 (left of handle = BEFORE). */
function wipe(ctx, t, s, { cell = 60, zoom = 1, zx = 450, zy = 520, tags = true } = {}) {
  ctx.save();
  rr(ctx, FX, FY, FS, FS, 36); ctx.clip();
  ctx.translate(FX, FY);
  ctx.translate(zx, zy); ctx.scale(zoom, zoom); ctx.translate(-zx, -zy);
  drawPhoto(ctx);
  const hx = s * FS;
  ctx.save(); ctx.beginPath(); ctx.rect(-1000, -1000, hx + 1000, 3000); ctx.clip(); blockMask(ctx, cell); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.rect(hx, -1000, 3000, 3000); ctx.clip(); sharpMask(ctx); ctx.restore();
  ctx.restore();
  ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 3; rr(ctx, FX, FY, FS, FS, 36); ctx.stroke(); ctx.restore();
  const x = FX + s * FS;
  if (tags) {
    const pillTag = (str, px, col, a) => { glass(ctx, px - 110, FY + 28, 220, 64, { accent: null, r: 32, alpha: a }); text(ctx, str, px, FY + 72, { size: 34, weight: 800, family: 'display', color: col, align: 'center', alpha: a }); };
    pillTag('BEFORE', FX + 140, BAD, clamp((x - (FX + 140)) / 60 + 0.4));
    pillTag('AFTER', FX + FS - 140, GOOD, clamp(((FX + FS - 140) - x) / 60 + 0.4));
  }
  // handle
  ctx.save();
  glow(ctx, '#ffffff', 18, () => { ctx.fillStyle = '#fff'; ctx.fillRect(x - 3, FY, 6, FS); });
  ctx.translate(x, FY + FS / 2);
  glow(ctx, AC, 24, () => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 40, 0, 7); ctx.fill(); });
  ctx.fillStyle = '#10131c';
  ctx.beginPath(); ctx.moveTo(-8, -16); ctx.lineTo(-22, 0); ctx.lineTo(-8, 16); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(8, -16); ctx.lineTo(22, 0); ctx.lineTo(8, 16); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function shotBefore(ctx, t, env) {
  const ph = env.phase('before');
  const k = easeOutBack(clamp(ph.local / 0.5));
  ctx.save(); ctx.translate(CX, 600); ctx.scale(lerp(1.1, 1, k), lerp(1.1, 1, k)); ctx.translate(-CX, -600);
  wipe(ctx, t, 1.0 + 0 * k, { cell: 60 });
  ctx.restore();
  const a = easeOut(clamp((ph.local - 0.3) / 0.6));
  label(ctx, 'pooled ×4 · segmentation mask', CX, FY + FS + 60, { align: 'center', color: BAD, alpha: a, size: 30 });
}

function shotBlocky(ctx, t, env) {
  const ph = env.phase('blocky');
  const z = lerp(1, 2.6, easeInOut(clamp(ph.local / 2.2)));
  wipe(ctx, t, 1.0, { cell: 60, zoom: z, zx: 330, zy: 480, tags: false });
  const a = clamp(env.cue('blocky', 'sixteen') / 0.4);
  if (a > 0) {
    ctx.save(); ctx.translate(CX, FY + FS + 70); ctx.scale(easeOutBack(a), easeOutBack(a));
    glass(ctx, -330, -55, 660, 110, { accent: 'rose' });
    text(ctx, '1/16 resolution', 0, 20, { size: 60, weight: 800, family: 'display', color: BAD, align: 'center' });
    ctx.restore();
  }
  // resolution ladder top-right
  const lad = clamp(env.cue('blocky', 'halves') / 0.4);
  ['1×', '½', '¼', '⅛', '1/16'].forEach((s, i) => {
    const p = clamp(lad * 5 - i);
    if (p <= 0) return;
    text(ctx, s, FX + FS - 30, FY + 80 + i * 70, { size: 44, weight: 800, family: 'mono', color: i === 4 ? BAD : '#fff', align: 'right', alpha: p });
  });
}

function shotAfter(ctx, t, env) {
  const ph = env.phase('after');
  const s = lerp(1, 0, easeInOut(clamp((env.cue('after', 'dilated') + 0.3) / 1.6)));
  wipe(ctx, t, env.cue('after', 'dilated') < -0.3 ? 1 : s, { cell: 60 });
  label(ctx, 'dilated · same receptive field · full resolution', CX, FY + FS + 60, { align: 'center', color: GOOD, size: 28, alpha: clamp(1 - s * 1.3) });
}

function shotSweep(ctx, t, env) {
  const ph = env.phase('sweep');
  const s = 0.5 + 0.5 * Math.sin(ph.local * 2.4 + Math.PI / 2 * 3 + 0) * -1;
  const sm = clamp(0.5 - 0.5 * Math.cos(ph.local * 2.2));
  wipe(ctx, t, sm, { cell: 60 });
  const words = ['Blocky', 'Sharp'];
  const near = sm > 0.5 ? 0 : 1;
  bigType(ctx, sm > 0.5 ? 'BLOCKY' : 'SHARP', CX, FY + FS + 120, { size: 96, p: 1, mode: 'scale', color: sm > 0.5 ? BAD : GOOD, glowColor: sm > 0.5 ? BAD : GOOD, glowBlur: 22 });
}

function taps(ctx, x0, y0, cell, rate, colour, k = 1) {
  const n = 2 * rate + 1;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const tap = i % rate === 0 && j % rate === 0;
    rr(ctx, x0 + i * cell + 3, y0 + j * cell + 3, cell - 6, cell - 6, 10);
    ctx.fillStyle = tap ? withAlpha(colour, 0.9 * k) : 'rgba(255,255,255,0.05)'; ctx.fill();
    if (tap) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke(); }
  }
}

function shotHoles(ctx, t, env) {
  const ph = env.phase('holes');
  const r1 = 1, cell = 110;
  const sp = easeInOut(clamp(env.cue('holes', 'apart') / 1.2));
  // morph 3x3 tight (rate 1) → rate 2 : positions of 9 taps lerp from tight to spread in a 5x5 grid
  const x0 = CX - 2.5 * cell, y0 = 260;
  const R = 2;
  for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
    rr(ctx, x0 + i * cell + 3, y0 + j * cell + 3, cell - 6, cell - 6, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.045)'; ctx.fill();
  }
  const cols = [NEON.sky, NEON.teal, NEON.violet];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
    const tx = lerp(1 + i, i * R, sp), ty = lerp(1 + j, j * R, sp);
    const x = x0 + tx * cell, y = y0 + ty * cell;
    glow(ctx, AC, 16, () => { rr(ctx, x + 3, y + 3, cell - 6, cell - 6, 10); ctx.fillStyle = withAlpha(AC, 0.9); ctx.fill(); });
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
  }
  const f = clamp(env.cue('holes', 'five') / 0.5);
  ctx.save(); ctx.globalAlpha = f;
  glow(ctx, HOT, 22, () => { ctx.strokeStyle = HOT; ctx.lineWidth = 7; ctx.setLineDash([22, 14]); rr(ctx, x0 - 6, y0 - 6, 5 * cell + 12, 5 * cell + 12, 20); ctx.stroke(); ctx.setLineDash([]); });
  ctx.restore();
  label(ctx, 'atrous = “with holes”', CX, 190, { align: 'center', color: AC, size: 32, alpha: clamp(ph.local / 0.6) });
  label(ctx, '9 weights · rate 2 · 5×5 footprint', CX, y0 + 5 * cell + 70, { align: 'center', color: HOT, size: 30, alpha: f });
}

function shotGrow(ctx, t, env) {
  const ph = env.phase('grow');
  // 15-wide strip: show receptive field growing 3 → 7 → 15 along a 1D row, rates 1,2,4
  const n = 15, s = 62, x0 = CX - (n * s) / 2;
  const rows = [
    { name: 'rate 1', y: 330, rf: 3, cue: 'one', col: NEON.sky },
    { name: 'rate 2', y: 580, rf: 7, cue: 'two', col: NEON.teal },
    { name: 'rate 4', y: 830, rf: 15, cue: 'four', col: NEON.violet },
  ];
  rows.forEach((r, ri) => {
    const k = clamp(env.cue('grow', r.cue) / 0.4 + 0.1);
    label(ctx, `${r.name} → view ${r.rf}`, x0, r.y - 52, { color: r.col, size: 28, alpha: k });
    for (let i = 0; i < n; i++) {
      const inside = Math.abs(i - 7) <= (r.rf - 1) / 2;
      rr(ctx, x0 + i * s + 2, r.y, s - 4, s - 4, 10);
      ctx.fillStyle = inside ? withAlpha(r.col, 0.2 + 0.5 * k) : 'rgba(255,255,255,0.05)'; ctx.fill();
      if (inside && k > 0.5) { ctx.strokeStyle = withAlpha(r.col, 0.9); ctx.lineWidth = 2; ctx.stroke(); }
    }
    // taps
    const step = ri === 0 ? 1 : ri === 1 ? 2 : 4;
    for (const d of [-step, 0, step]) {
      const x = x0 + (7 + d) * s;
      glow(ctx, r.col, 14, () => { rr(ctx, x + 6, r.y + 6, s - 16, s - 16, 8); ctx.fillStyle = withAlpha('#fff', k); ctx.fill(); });
    }
  });
  const a = clamp(env.cue('grow', 'fifteen') / 0.4);
  if (a > 0) {
    ctx.save(); ctx.translate(CX, 1050); ctx.scale(easeOutBack(a), easeOutBack(a));
    glass(ctx, -330, -60, 660, 120, { accent: 'violet' });
    text(ctx, 'nothing shrank', 0, 20, { size: 64, weight: 800, family: 'display', color: GOOD, align: 'center' });
    ctx.restore();
  }
}

function shotRule(ctx, t, env) {
  const a = clamp(env.cue('rule', 'where') / 0.5 + 0.2), b = clamp(env.cue('rule', 'what') / 0.5);
  bigType(ctx, 'POOLING', CX, 400, { size: 108, p: clamp(ph(env) / 0.5), mode: 'rise', color: BAD, glowColor: BAD });
  bigType(ctx, 'trades WHERE for WHAT', CX, 540, { size: 64, p: a, mode: 'rise' });
  bigType(ctx, 'DILATION', CX, 780, { size: 108, p: clamp(env.cue('rule', 'dilation') / 0.5 + 0.2), mode: 'rise', color: GOOD, glowColor: GOOD });
  bigType(ctx, 'keeps both', CX, 920, { size: 80, p: clamp(env.cue('rule', 'keeps') / 0.5), mode: 'scale', color: AC, glowColor: AC });
}
const ph = (env) => env.phase('rule').local;

const SHOTS = { before: shotBefore, blocky: shotBlocky, after: shotAfter, sweep: shotSweep, holes: shotHoles, grow: shotGrow, rule: shotRule };

export default defineVideo({
  id: 23,
  accent: 'sky',
  backdrop: { style: 'void', glow: 0.55, glowAt: [W * 0.5, H * 0.3] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 24, colour: AC, alpha: 0.18, speed: 10, size: 2.5 });
    (SHOTS[env.key] || shotRule)(ctx, t, env);
    const p = env.phase(env.key);
    if (env.beatIndex > 0 && !env.is('after', 'sweep')) transition(ctx, 0.6 + clamp(p.local / 0.25) * 0.4, { kind: 'flash', colour: AC });
    vignette(ctx, 0.65);
    grain(ctx, t, 0.05);
  },
});
