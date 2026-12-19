// Q114 · "Five Focal Lengths, One Sharp Mask" — format: zoom-lens.
// A giant chrome lens barrel seen head-on. The iris really opens, five rim viewfinders
// show the same scene at five ASPP scales (1x1, 3x3, rate 6, rate 12, global pool),
// and the decoder beat really morphs the label-map boundary from a blocky heptagon
// to a smooth 64-gon. All timings key off env cues, never absolute seconds.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  rr, text, vignette, grain,
} from '../lib/kit.js';

const TAU = Math.PI * 2;

const CX = 540, CY = 620;          // lens centre
const R_OUT = 490;                  // outer barrel radius
const R_IRIS = 300;                 // max iris opening
const MONO = 'mono';
const CYAN = '#3fe8ff';
const ICE = '#9df4ff';
const GOLD = '#ffd23e';
const VIOLET = '#8b7bff';
const BG = '#04070b';

const BRANCHES = [
  { key: '1x1', label: '1x1', angle: -90, segs: 48, col: '#7df9ff', word: 'one' },
  { key: '3x3', label: '3x3', angle: -18, segs: 20, col: CYAN, word: 'three' },
  { key: 'r6', label: 'RATE 6', angle: 54, segs: 10, col: '#2fb8ff', word: 'six' },
  { key: 'r12', label: 'RATE 12', angle: 126, segs: 5, col: VIOLET, word: 'twelve' },
  { key: 'pool', label: 'POOL', angle: 198, segs: 0, col: GOLD, word: 'global' },
];
const VF_R = 400, VF_RAD = 84;
const vfPos = (b) => {
  const a = (b.angle * Math.PI) / 180;
  return { x: CX + VF_R * Math.cos(a), y: CY + VF_R * Math.sin(a) };
};

// per-beat camera + iris targets
const OPEN = { hook: 0.1, enter: 1, atrous: 0.86, aspp: 1, concat: 1, coarse: 0.92, decoder: 0.96, refine: 1, history: 0.8, v3plus: 0.9, lock: 1 };
const ZOOM = { hook: 1.0, enter: 1.0, atrous: 1.12, aspp: 1.0, concat: 1.0, coarse: 1.45, decoder: 1.55, refine: 1.65, history: 1.0, v3plus: 1.04, lock: 1.0 };

function beatLerp(env, table, dur = 0.6) {
  const i = env.beatIndex;
  const cur = table[env.current.key] ?? 1;
  const prev = i > 0 ? table[env.beats[i - 1].key] ?? cur : cur;
  const k = easeInOut(clamp(env.phase(env.current.key).local / dur));
  return lerp(prev, cur, k);
}

// ── static jitter (deterministic) ──
const R = rng(114);
const TICKS = Array.from({ length: 72 }, (_, i) => ({ a: (i / 72) * TAU, len: 10 + R() * 16, w: 1.5 + R() * 2 }));
const DUST = Array.from({ length: 40 }, () => ({ x: R() * W, y: 120 + R() * 1000, r: 1 + R() * 2.5, ph: R() * TAU }));

// ── chrome helpers ──
function annulus(ctx, r0, r1, c0, c1) {
  const g = ctx.createLinearGradient(CX - r1, CY - r1, CX + r1, CY + r1);
  g.addColorStop(0, c0);
  g.addColorStop(0.5, c1);
  g.addColorStop(1, c0);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(CX, CY, r1, 0, TAU);
  ctx.arc(CX, CY, r0, 0, TAU, true);
  ctx.fill();
}
function hairline(ctx, r, col, w = 2, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.arc(CX, CY, r, 0, TAU);
  ctx.stroke();
  ctx.restore();
}
function glowDot(ctx, x, y, r, col, alpha = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ── the scene inside the glass ──
// mode 'image': smooth input photo. mode 'map': label map, object as an N-gon.
function drawGlassScene(ctx, t, env, irisR, mode, segs, blur) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(CX, CY, irisR, 0, TAU);
  ctx.clip();
  // sky
  const sky = ctx.createLinearGradient(0, CY - irisR, 0, CY + irisR);
  if (mode === 'image') {
    sky.addColorStop(0, '#0a1c33');
    sky.addColorStop(0.55, '#0e2c4a');
    sky.addColorStop(1, '#071019');
  } else {
    sky.addColorStop(0, '#060d18');
    sky.addColorStop(1, '#03070d');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(CX - irisR, CY - irisR, irisR * 2, irisR * 2);
  // ground band
  ctx.fillStyle = mode === 'image' ? '#0a2a2e' : '#04121a';
  ctx.fillRect(CX - irisR, CY + irisR * 0.42, irisR * 2, irisR);
  // faint sensor grid
  ctx.strokeStyle = mode === 'image' ? 'rgba(120,200,255,0.07)' : 'rgba(120,200,255,0.10)';
  ctx.lineWidth = 1.5;
  const cell = 44;
  ctx.beginPath();
  for (let x = CX - irisR; x <= CX + irisR; x += cell) { ctx.moveTo(x, CY - irisR); ctx.lineTo(x, CY + irisR); }
  for (let y = CY - irisR; y <= CY + irisR; y += cell) { ctx.moveTo(CX - irisR, y); ctx.lineTo(CX + irisR, y); }
  ctx.stroke();
  // the object: a drifting disc, drawn as an N-gon in map mode
  const ox = CX + Math.sin(t * 0.25) * 70;
  const oy = CY - 40 + Math.sin(t * 0.17) * 26;
  const rad = irisR * 0.52;
  if (mode === 'image') {
    const g = ctx.createRadialGradient(ox - rad * 0.3, oy - rad * 0.3, rad * 0.1, ox, oy, rad);
    g.addColorStop(0, '#eafcff');
    g.addColorStop(0.4, CYAN);
    g.addColorStop(1, '#0e5f7a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ox, oy, rad, 0, TAU);
    ctx.fill();
  } else {
    const n = Math.max(3, Math.round(segs));
    ctx.save();
    if (blur > 0) { ctx.shadowColor = CYAN; ctx.shadowBlur = blur; }
    const g = ctx.createRadialGradient(ox, oy, rad * 0.2, ox, oy, rad);
    g.addColorStop(0, ICE);
    g.addColorStop(1, '#1a7f9c');
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU - Math.PI / 2;
      const px = ox + Math.cos(a) * rad, py = oy + Math.sin(a) * rad;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // boundary stroke
    ctx.save();
    ctx.strokeStyle = withA(CYAN, 0.9);
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU - Math.PI / 2;
      const px = ox + Math.cos(a) * rad, py = oy + Math.sin(a) * rad;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  return { ox, oy, rad };
}
function withA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// ── aperture blades ──
function drawIris(ctx, openR) {
  const blades = 8;
  const outer = 336;
  for (let i = 0; i < blades; i++) {
    const a0 = (i / blades) * TAU + 0.12;
    const a1 = a0 + TAU / blades + 0.34;
    const skew = 0.42;
    ctx.beginPath();
    ctx.arc(CX, CY, outer, a0, a1);
    ctx.lineTo(CX + Math.cos(a1 + skew) * openR, CY + Math.sin(a1 + skew) * openR);
    ctx.lineTo(CX + Math.cos(a0 + skew) * openR, CY + Math.sin(a0 + skew) * openR);
    ctx.closePath();
    const g = ctx.createLinearGradient(CX - outer, CY - outer, CX + outer, CY + outer);
    g.addColorStop(0, '#39454f');
    g.addColorStop(0.5, '#1b242c');
    g.addColorStop(1, '#0c1116');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,220,255,0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  hairline(ctx, openR, withA(CYAN, 0.5), 3);
}

// ── rim viewfinders (the five ASPP branches) ──
function branchLit(env, b, i) {
  if (env.reached('concat')) return 1;
  if (!env.reached('aspp')) return 0;
  const c = env.cue('aspp', b.word);
  if (c < 0) return 0;
  return easeOutBack(clamp(c / 0.4));
}
function drawViewfinder(ctx, t, env, b, i) {
  const { x, y } = vfPos(b);
  const lit = branchLit(env, b, i);
  const fade = env.reached('coarse') ? 1 - clamp(env.phase('coarse').local / 0.5) : 1;
  const a = lit * (env.is('lock') ? 0.25 : 1) * fade;
  if (a <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= a;
  // housing
  ctx.beginPath();
  ctx.arc(x, y, VF_RAD + 12, 0, TAU);
  const hg = ctx.createLinearGradient(x - VF_RAD, y - VF_RAD, x + VF_RAD, y + VF_RAD);
  hg.addColorStop(0, '#2c3841');
  hg.addColorStop(1, '#0b1015');
  ctx.fillStyle = hg;
  ctx.fill();
  ctx.strokeStyle = withA(b.col, 0.8);
  ctx.lineWidth = 3;
  ctx.stroke();
  // glass
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, VF_RAD, 0, TAU);
  ctx.clip();
  const g = ctx.createLinearGradient(x, y - VF_RAD, x, y + VF_RAD);
  g.addColorStop(0, '#0a1c33');
  g.addColorStop(1, '#071019');
  ctx.fillStyle = g;
  ctx.fillRect(x - VF_RAD, y - VF_RAD, VF_RAD * 2, VF_RAD * 2);
  const ox = x + Math.sin(t * 0.25) * 16, oy = y - 8 + Math.sin(t * 0.17) * 6;
  const rad = VF_RAD * 0.5;
  if (b.segs === 0) {
    // global average pool: one flat average colour
    ctx.fillStyle = withA(b.col, 0.55);
    ctx.fillRect(x - VF_RAD, y - VF_RAD, VF_RAD * 2, VF_RAD * 2);
    glowDot(ctx, x, y, VF_RAD, withA(b.col, 0.5), 0.8);
  } else {
    const n = b.segs;
    ctx.fillStyle = withA(b.col, 0.85);
    ctx.beginPath();
    for (let k = 0; k <= n; k++) {
      const ang = (k / n) * TAU - Math.PI / 2;
      const px = ox + Math.cos(ang) * rad, py = oy + Math.sin(ang) * rad;
      k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // label chip
  const lw = b.label.length * 21 + 26;
  rr(ctx, x - lw / 2, y + VF_RAD - 44, lw, 44, 10);
  ctx.fillStyle = 'rgba(4,8,12,0.88)';
  ctx.fill();
  ctx.strokeStyle = withA(b.col, 0.9);
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, b.label, x, y + VF_RAD - 12, { size: 36, family: MONO, weight: 700, color: b.col, align: 'center' });
  ctx.restore();
}

// ── main draw ──
export default defineVideo({
  id: 114,
  backdrop: false,
  draw(ctx, t, env) {
    // background
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#050a10');
    bg.addColorStop(0.55, BG);
    bg.addColorStop(1, '#020406');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // dust motes
    for (const d of DUST) {
      const y = d.y + Math.sin(t * 0.3 + d.ph) * 14;
      glowDot(ctx, d.x, y, d.r * 3, 'rgba(120,220,255,0.5)', 0.25);
    }

    // camera zoom about the lens centre
    const zoom = beatLerp(env, ZOOM, 0.7);
    const openTarget = beatLerp(env, OPEN, 0.6);
    let open = openTarget;
    if (env.is('hook')) {
      const snap = easeOutBack(clamp(env.cue('hook', 'five') / 0.5));
      open = lerp(0.1, 1, snap);
    }
    const irisR = Math.max(24, open * R_IRIS);

    ctx.save();
    ctx.translate(CX, CY);
    ctx.scale(zoom, zoom);
    ctx.translate(-CX, -CY);

    // barrel rings
    annulus(ctx, 470, R_OUT, '#1a232b', '#0a0f14');
    annulus(ctx, 440, 470, '#2b3742', '#101820');
    annulus(ctx, 400, 440, '#141c23', '#070b0f');
    annulus(ctx, 336, 400, '#232e38', '#0d1319');
    hairline(ctx, R_OUT - 2, 'rgba(150,220,255,0.25)', 3);
    hairline(ctx, 470, 'rgba(150,220,255,0.18)', 2);
    hairline(ctx, 440, 'rgba(150,220,255,0.14)', 2);
    hairline(ctx, 400, 'rgba(150,220,255,0.12)', 2);
    hairline(ctx, 336, 'rgba(150,220,255,0.2)', 2);

    // rotating tick ring
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(t * 0.05);
    for (const tk of TICKS) {
      ctx.strokeStyle = 'rgba(160,225,255,0.30)';
      ctx.lineWidth = tk.w;
      ctx.beginPath();
      ctx.moveTo(Math.cos(tk.a) * 472, Math.sin(tk.a) * 472);
      ctx.lineTo(Math.cos(tk.a) * (472 + tk.len), Math.sin(tk.a) * (472 + tk.len));
      ctx.stroke();
    }
    ctx.restore();

    // engraved rim labels (fade when zoomed in)
    const rimA = clamp(1 - (zoom - 1.15) / 0.35) * (env.reached('history') ? 0.22 : 1);
    if (rimA > 0.02) {
      ctx.save();
      ctx.globalAlpha *= rimA;
      BRANCHES.forEach((b, i) => {
        const a = (b.angle * Math.PI) / 180;
        const lx = CX + Math.cos(a) * 452, ly = CY + Math.sin(a) * 452;
        const lit = branchLit(env, b, i);
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(a + Math.PI / 2);
        text(ctx, b.label, 0, 12, { size: 36, family: MONO, weight: 700, color: withA(b.col, 0.35 + 0.65 * lit), align: 'center' });
        ctx.restore();
      });
      ctx.restore();
    }

    // light rays entering from the top
    const rayA = env.is('hook') ? 0.25 + 0.75 * clamp(env.cue('hook', 'five') / 0.5) : env.reached('enter') ? 1 : 0.3;
    ctx.save();
    ctx.globalAlpha *= 0.16 * rayA;
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 22]);
    ctx.lineDashOffset = -t * 90;
    for (let i = 0; i < 6; i++) {
      const x0 = 170 + i * 148;
      ctx.beginPath();
      ctx.moveTo(x0, 118);
      ctx.lineTo(CX + (x0 - CX) * 0.18, CY - irisR * 0.9);
      ctx.stroke();
    }
    ctx.restore();

    // glass scene inside the iris
    const inMap = env.reached('coarse');
    let segs = 48, blur = 0, mode = inMap ? 'map' : 'image';
    if (env.is('coarse')) { segs = 7; blur = 26; }
    if (env.is('decoder')) {
      // split: coarse left, refined right, wipe sweeps across
      const wp = easeInOut(clamp(env.phase('decoder').local / (env.phase('decoder').dur * 0.95)));
      const wipeX = CX - irisR + 2 * irisR * wp;
      ctx.save();
      ctx.beginPath(); ctx.rect(CX - irisR, CY - irisR, wipeX - (CX - irisR), irisR * 2); ctx.clip();
      drawGlassScene(ctx, t, env, irisR, 'map', 7, 26);
      ctx.restore();
      ctx.save();
      ctx.beginPath(); ctx.rect(wipeX, CY - irisR, CX + irisR - wipeX, irisR * 2); ctx.clip();
      const fine = drawGlassScene(ctx, t, env, irisR, 'map', 48, 0);
      // low-level edge lines on the refined side
      ctx.save();
      ctx.beginPath(); ctx.arc(CX, CY, irisR, 0, TAU); ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = 0; k <= 64; k++) {
        const a = (k / 64) * TAU - Math.PI / 2;
        const px = fine.ox + Math.cos(a) * fine.rad, py = fine.oy + Math.sin(a) * fine.rad;
        k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
      ctx.restore();
      // wipe line
      ctx.save();
      ctx.strokeStyle = ICE;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(wipeX, CY - irisR);
      ctx.lineTo(wipeX, CY + irisR);
      ctx.stroke();
      glowDot(ctx, wipeX, CY, 60, withA(CYAN, 0.5), 0.8);
      ctx.restore();
    } else if (env.is('refine')) {
      const p = easeInOut(clamp(env.phase('refine').local / (env.phase('refine').dur * 0.75)));
      segs = lerp(7, 64, p);
      const fine = drawGlassScene(ctx, t, env, irisR, 'map', segs, lerp(26, 0, p));
      // sweep dot travelling the boundary
      const a = p * TAU * 1.5 - Math.PI / 2;
      glowDot(ctx, fine.ox + Math.cos(a) * fine.rad, fine.oy + Math.sin(a) * fine.rad, 46, withA(ICE, 0.9), 1);
    } else {
      drawGlassScene(ctx, t, env, irisR, mode, segs, blur);
    }

    // aperture blades over the glass edge
    drawIris(ctx, irisR);

    // decoder half labels (on top of the blades)
    if (env.is('decoder')) {
      const ly = CY - irisR * 0.52;
      [['COARSE', CX - irisR * 0.42, '#ff9d5c'], ['SHARP', CX + irisR * 0.42, CYAN]].forEach(([lab, lx, col]) => {
        const lw = lab.length * 22 + 28;
        rr(ctx, lx - lw / 2, ly - 40, lw, 52, 12);
        ctx.fillStyle = 'rgba(4,8,12,0.9)';
        ctx.fill();
        ctx.strokeStyle = withA(col, 0.9);
        ctx.lineWidth = 2.5;
        ctx.stroke();
        text(ctx, lab, lx, ly - 2, { size: 36, family: MONO, weight: 700, color: col, align: 'center' });
      });
    }

    // atrous overlay: spaced taps + receptive field
    if (env.is('atrous')) {
      const p = easeOut(clamp(env.phase('atrous').local / 0.8));
      const sp = 96;
      const ox = CX, oy = CY;
      ctx.save();
      ctx.globalAlpha *= p;
      // receptive field square
      ctx.strokeStyle = withA(GOLD, 0.9);
      ctx.lineWidth = 4;
      ctx.setLineDash([14, 10]);
      ctx.strokeRect(ox - sp * 2 - 30, oy - sp * 2 - 30, sp * 4 + 60, sp * 4 + 60);
      ctx.setLineDash([]);
      // 9 taps, spaced apart
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        const px = ox + (c - 1) * sp, py = oy + (r - 1) * sp;
        glowDot(ctx, px, py, 30, withA(CYAN, 0.55), 1);
        ctx.fillStyle = ICE;
        ctx.beginPath();
        ctx.arc(px, py, 11, 0, TAU);
        ctx.fill();
      }
      // kernel chip: same nine weights
      const kx = 820, ky = 262;
      rr(ctx, kx - 78, ky - 78, 156, 156, 16);
      ctx.fillStyle = 'rgba(6,12,18,0.92)';
      ctx.fill();
      ctx.strokeStyle = withA(CYAN, 0.8);
      ctx.lineWidth = 3;
      ctx.stroke();
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        ctx.fillStyle = CYAN;
        ctx.beginPath();
        ctx.arc(kx + (c - 1) * 44, ky + (r - 1) * 44, 10, 0, TAU);
        ctx.fill();
      }
      text(ctx, 'SAME WEIGHTS', kx, ky + 122, { size: 36, family: MONO, weight: 700, color: ICE, align: 'center' });
      text(ctx, 'BIGGER REACH', ox, oy + 168, { size: 36, family: MONO, weight: 700, color: GOLD, align: 'center' });
      ctx.restore();
    }

    // viewfinders + concat particles
    BRANCHES.forEach((b, i) => drawViewfinder(ctx, t, env, b, i));
    if (env.is('concat') || (env.is('aspp') && env.phase('aspp').p > 0.75)) {
      BRANCHES.forEach((b, i) => {
        const { x, y } = vfPos(b);
        for (let j = 0; j < 5; j++) {
          const f = (t * 0.55 + j / 5 + i * 0.17) % 1;
          const px = lerp(x, CX, f), py = lerp(y, CY, f);
          glowDot(ctx, px, py, 16, withA(b.col, 0.8 * Math.sin(f * Math.PI)), 1);
        }
      });
    }

    // history plaques
    if (env.reached('history') && !env.reached('v3plus')) {
      const out = 1 - clamp(env.phase('v3plus').local / 0.4);
      const plaques = [
        { label: 'V1 + CRF', word: 'one', x: 96 },
        { label: 'V2 ASPP', word: 'two', x: 396 },
        { label: 'V3 NO CRF', word: 'three', x: 696 },
      ];
      plaques.forEach((pl) => {
        const c = env.cue('history', pl.word);
        const lit = c < 0 ? 0.25 : 0.25 + 0.75 * easeOutBack(clamp(c / 0.4));
        ctx.save();
        ctx.globalAlpha *= lit * out;
        rr(ctx, pl.x, 984, 288, 92, 14);
        ctx.fillStyle = 'rgba(8,14,20,0.94)';
        ctx.fill();
        ctx.strokeStyle = withA(CYAN, 0.85);
        ctx.lineWidth = 3;
        ctx.stroke();
        text(ctx, pl.label, pl.x + 144, 1044, { size: 36, family: MONO, weight: 700, color: ICE, align: 'center' });
        ctx.restore();
      });
    }

    // v3+ pipeline engraving with the low-level skip arc
    if (env.reached('v3plus')) {
      const pin = easeOut(clamp(env.phase('v3plus').local / 0.5));
      const lockFade = 1 - clamp(env.phase('lock').local / 0.35);
      if (lockFade > 0.02) {
        const nodes = [
          { label: ['IMAGE'], x: 71, cue: null },
          { label: ['ASPP', 'ENCODER'], x: 317, cue: 'aspp' },
          { label: ['DECODER'], x: 563, cue: 'decoder' },
          { label: ['LABELS'], x: 809, cue: 'skip' },
        ];
        ctx.save();
        ctx.globalAlpha *= pin * lockFade;
        nodes.forEach((n, i) => {
          const c = n.cue ? env.cue('v3plus', n.cue) : 0;
          const lit = n.cue ? (c < 0 ? 0.3 : 0.3 + 0.7 * easeOut(clamp(c / 0.35))) : 1;
          ctx.save();
          ctx.globalAlpha *= lit;
          rr(ctx, n.x, 976, 200, 104, 14);
          ctx.fillStyle = 'rgba(8,14,20,0.94)';
          ctx.fill();
          ctx.strokeStyle = withA(CYAN, 0.9);
          ctx.lineWidth = 3;
          ctx.stroke();
          n.label.forEach((ln, li) => {
            text(ctx, ln, n.x + 100, 976 + 46 + li * 44, { size: 36, family: MONO, weight: 700, color: ICE, align: 'center' });
          });
          ctx.restore();
          if (i < nodes.length - 1) {
            const ax = n.x + 200, bx = nodes[i + 1].x;
            ctx.strokeStyle = withA(CYAN, 0.8);
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(ax + 6, 1028);
            ctx.lineTo(bx - 14, 1028);
            ctx.stroke();
            ctx.fillStyle = withA(CYAN, 0.9);
            ctx.beginPath();
            ctx.moveTo(bx - 4, 1028);
            ctx.lineTo(bx - 22, 1016);
            ctx.lineTo(bx - 22, 1040);
            ctx.closePath();
            ctx.fill();
          }
        });
        // low-level skip arc from IMAGE over the top into DECODER
        const sc = env.cue('v3plus', 'skip');
        if (sc > 0) {
          const sp = easeOut(clamp(sc / 0.6));
          ctx.save();
          ctx.strokeStyle = withA(GOLD, 0.95);
          ctx.lineWidth = 5;
          ctx.setLineDash([16, 12]);
          ctx.lineDashOffset = -t * 60;
          ctx.beginPath();
          ctx.moveTo(171, 976);
          ctx.quadraticCurveTo(430, 830, 663, 976);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = withA(GOLD, 0.95 * sp);
          ctx.beginPath();
          ctx.moveTo(663, 976);
          ctx.lineTo(640, 952);
          ctx.lineTo(652, 992);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          text(ctx, 'LOW-LEVEL SKIP', 417, 872, { size: 36, family: MONO, weight: 700, color: withA(GOLD, sp), align: 'center' });
        }
        ctx.restore();
      }
    }

    // lock engraving
    if (env.is('lock')) {
      const p = easeOutBack(clamp(env.phase('lock').local / 0.6));
      ctx.save();
      ctx.globalAlpha *= clamp(p);
      ctx.translate(CX, 940);
      ctx.scale(Math.max(0.01, p), Math.max(0.01, p));
      text(ctx, 'DEEPLAB V3+', 0, 0, { size: 84, family: 'display', weight: 800, color: ICE, align: 'center' });
      text(ctx, 'MULTI-SCALE CONTEXT + SHARP BOUNDARIES', 0, 76, { size: 40, family: MONO, weight: 700, color: withA(CYAN, 0.95), align: 'center' });
      ctx.restore();
      // rim glow sweep
      const g = 0.5 + 0.5 * Math.sin(t * 3);
      hairline(ctx, R_OUT - 6, withA(CYAN, 0.25 + 0.35 * g), 8);
    }

    ctx.restore(); // camera

    // keep the caption + meta bands dark
    const fade = ctx.createLinearGradient(0, 1060, 0, 1260);
    fade.addColorStop(0, 'rgba(4,7,11,0)');
    fade.addColorStop(1, 'rgba(4,7,11,1)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 1060, W, 200);
    ctx.fillStyle = BG;
    ctx.fillRect(0, 1260, W, H - 1260);

    vignette(ctx, 0.5);
    grain(ctx, t, 0.03);
  },
});
