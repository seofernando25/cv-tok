// Q125 · "The Grid That Needs Hourglasses" — stereo-hourglass.
// A holographic stereo lab. Two rectified cameras feed a Siamese encoder, SPP fuses
// multi-scale context, and a real 3D cost volume (width x height x disparity) is built
// slab by slab. Stacked hourglass chambers regularize it (noise really decays), and
// soft argmin over the disparity axis regresses the output disparity map.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  text, rr, glow, vignette, grain, bigType,
} from '../lib/kit.js';

const INK = '#E8F0FA';
const DIM = '#8A9BB0';
const CYAN = '#5CD6FF';
const SILVER = '#9FB4CC';
const AMBER = '#FFC23D';
const RED = '#FF4D6A';
const GREEN = '#3DF29A';
const BLUE = '#2E6FD9';
const BG = '#050A14';

// ── cost volume data (deterministic) ──
const NX = 8, NZ = 5, ND = 6;
const rC = rng(125);
const NOISE = [];
for (let x = 0; x < NX; x++) {
  NOISE.push([]);
  for (let z = 0; z < NZ; z++) {
    NOISE[x].push([]);
    for (let d = 0; d < ND; d++) NOISE[x][z].push(rC());
  }
}
const DTRUE = (x, z) => clamp(2.2 + 1.8 * Math.sin(x * 0.55) + 0.5 * Math.cos(z * 0.9), 0, ND - 1);
function cost(x, z, d, regP) {
  return Math.abs(d - DTRUE(x, z)) * 0.35 + NOISE[x][z][d] * 0.9 * (1 - regP) + 0.05;
}
// soft argmin disparity per output column (real maths, used by the output strip)
function softArgmin(xf, regP) {
  const x = Math.round(xf * (NX - 1));
  const z = 2;
  let num = 0, den = 0;
  for (let d = 0; d < ND; d++) {
    const w = Math.exp(-cost(x, z, d, regP) * 3);
    num += w * d;
    den += w;
  }
  return num / den;
}

// ── iso projection of the volume ──
const ISO = { ox: 521, oy: 645, ex: [19, 11], ey: [-19, 11], ez: [0, -22] };
function proj(x, y, z) {
  return {
    x: ISO.ox + x * ISO.ex[0] + y * ISO.ey[0] + z * ISO.ez[0],
    y: ISO.oy + x * ISO.ex[1] + y * ISO.ey[1] + z * ISO.ez[1],
  };
}
function cellColor(c) {
  const k = clamp(c / 1.4);
  const r = Math.round(lerp(46, 255, k));
  const g = Math.round(lerp(111, 77, k));
  const b = Math.round(lerp(217, 106, k));
  return `rgb(${r},${g},${b})`;
}

// ── scene dots for the camera strips ──
const rS = rng(126);
const SCENE = Array.from({ length: 16 }, () => ({ u: rS(), v: rS(), r: 3 + rS() * 6, s: 0.3 + rS() * 0.7 }));
const NEAR_IDX = 3;
const FAR_IDX = 9;
SCENE[NEAR_IDX] = { u: 0.3, v: 0.45, r: 10, s: 0.95 };
SCENE[FAR_IDX] = { u: 0.75, v: 0.6, r: 5, s: 0.45 };

// ── hourglass particle seeds ──
const rH = rng(127);
const HGP = Array.from({ length: 30 }, () => ({ u: rH() * 2 - 1, ph: rH(), sp: 0.5 + rH() * 0.5 }));

const HG_CX = [260, 540, 820];
const HG = { top: 815, waist: 890, bot: 965, hw: 85 };

// ── state ──
function simState(env) {
  const key = env.current.key;
  const L = (k) => env.phase(k).local;
  const reached = (k) => env.reached(k);

  const camOn = key === 'hook' ? easeOut(clamp(L('hook') / 0.8)) : 1;
  const stripsA = reached('pair') ? (key === 'pair' ? easeOut(clamp(L('pair') / 0.6)) : 1) : 0;

  let shift = 26;
  let shiftMode = 'pair';
  if (key === 'pair') shift = 26 * easeInOut(clamp(L('pair') / 1.4));
  else if (key === 'shift') {
    shiftMode = L('shift') < env.phase('shift').dur * 0.5 ? 'near' : 'far';
    shift = shiftMode === 'near' ? 44 : 12;
  }

  const towersA = reached('encode') ? (key === 'encode' ? easeOut(clamp(L('encode') / 0.6)) : 1) : 0;
  const linkP = key === 'encode' ? easeOut(clamp((L('encode') - 0.4) / 1.0)) : reached('encode') ? 1 : 0;

  let sppA = 0;
  if (key === 'spp' || key === 'ambiguous') sppA = easeOut(clamp(L(key) / 0.6));
  else if (reached('volume')) sppA = clamp(1 - L('volume') / 0.6);

  // slabs build during the volume beat
  let slabs = 0;
  if (reached('volume')) {
    slabs = key === 'volume' ? Math.floor(clamp((L('volume') - 0.3) / 1.8) * ND + 0.001) : ND;
    if (key === 'volume') slabs = clamp(slabs, 0, ND);
  }

  let regP = 0;
  if (reached('hourglass')) regP = key === 'hourglass' ? 0.5 * easeInOut(clamp((L('hourglass') - 0.5) / 1.8)) : 0.5;
  if (reached('stack')) regP = key === 'stack' ? lerp(0.5, 1, easeInOut(clamp(L('stack') / 1.8))) : 1;

  const flowA = reached('hourglass') ? (key === 'hourglass' ? easeOut(clamp(L('hourglass') / 0.8)) : 1) : 0;
  const skipA = reached('stack') ? (key === 'stack' ? easeOut(clamp((L('stack') - 0.3) / 1.2)) : 1) : 0;
  const flagsA = reached('supervise') ? (key === 'supervise' ? 1 : 1) : 0;

  let stripFill = 0;
  if (reached('regress')) stripFill = key === 'regress' ? easeInOut(clamp((L('regress') - 0.4) / 2.0)) : 1;

  return { camOn, stripsA, shift, shiftMode, towersA, linkP, sppA, slabs, regP, flowA, skipA, flagsA, stripFill };
}

// ── cameras ──
function drawCamera(ctx, t, cx, label, on, beamA) {
  ctx.save();
  ctx.globalAlpha *= on;
  // beam
  if (beamA > 0) {
    const g = ctx.createLinearGradient(0, 296, 0, 540);
    g.addColorStop(0, `rgba(92,214,255,${0.10 * beamA})`);
    g.addColorStop(1, 'rgba(92,214,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - 22, 296);
    ctx.lineTo(cx + 22, 296);
    ctx.lineTo(cx + 130, 540);
    ctx.lineTo(cx - 130, 540);
    ctx.closePath();
    ctx.fill();
  }
  // body
  rr(ctx, cx - 75, 190, 150, 76, 14);
  ctx.fillStyle = '#1A2333';
  ctx.fill();
  ctx.strokeStyle = '#3A4A63';
  ctx.lineWidth = 3;
  ctx.stroke();
  // lens
  ctx.fillStyle = '#0A0F18';
  ctx.beginPath();
  ctx.arc(cx, 272, 30, 0, 7);
  ctx.fill();
  ctx.strokeStyle = CYAN;
  ctx.lineWidth = 3;
  ctx.stroke();
  const lg = ctx.createRadialGradient(cx - 8, 264, 4, cx, 272, 20);
  lg.addColorStop(0, 'rgba(92,214,255,0.9)');
  lg.addColorStop(1, 'rgba(92,214,255,0.15)');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.arc(cx, 272, 18, 0, 7);
  ctx.fill();
  // tally light
  const blink = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.5 + cx));
  ctx.fillStyle = `rgba(255,77,106,${blink})`;
  ctx.beginPath();
  ctx.arc(cx + 55, 208, 8, 0, 7);
  ctx.fill();
  text(ctx, label, cx, 340, { size: 36, weight: 800, family: 'mono', color: SILVER, align: 'center' });
  ctx.restore();
}

// ── image strips with disparity shift ──
function drawStrip(ctx, x, y, w, h, shift, alpha, highlight) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = '#0B1420';
  ctx.fill();
  ctx.strokeStyle = 'rgba(159,180,204,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.save();
  rr(ctx, x, y, w, h, 10);
  ctx.clip();
  // horizon
  ctx.fillStyle = 'rgba(92,214,255,0.07)';
  ctx.fillRect(x, y + h * 0.55, w, h * 0.45);
  for (let i = 0; i < SCENE.length; i++) {
    const d = SCENE[i];
    const dx = x + ((d.u * w + shift) % w + w) % w;
    const dy = y + d.v * h;
    const isHi = highlight && (i === NEAR_IDX || i === FAR_IDX);
    ctx.fillStyle = isHi ? (i === NEAR_IDX ? AMBER : CYAN) : `rgba(200,220,240,${0.25 + d.s * 0.5})`;
    ctx.beginPath();
    ctx.arc(dx, dy, d.r, 0, 7);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

// ── the cost volume ──
function drawVolume(ctx, t, env, st) {
  if (st.slabs <= 0) return;
  const key = env.key;
  // build progress per slab
  for (let d = 0; d < Math.min(st.slabs, ND); d++) {
    const slabA = key === 'volume' ? clamp((env.phase('volume').local - 0.3 - d * 0.28) / 0.3) : 1;
    if (slabA <= 0) continue;
    ctx.save();
    ctx.globalAlpha *= slabA;
    for (let x = 0; x < NX; x++) {
      for (let z = 0; z < NZ; z++) {
        const c = cost(x, z, d, st.regP);
        const p0 = proj(x, d, z);
        const p1 = proj(x + 1, d, z);
        const p2 = proj(x + 1, d, z + 1);
        const p3 = proj(x, d, z + 1);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.closePath();
        ctx.fillStyle = cellColor(c);
        ctx.globalAlpha = slabA * 0.5;
        ctx.fill();
        ctx.globalAlpha = slabA;
        ctx.strokeStyle = 'rgba(255,255,255,0.10)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  // axis tags
  if (st.slabs >= ND) {
    const a = proj(NX + 0.6, 0, 0);
    text(ctx, 'WIDTH', a.x + 10, a.y + 14, { size: 36, weight: 700, family: 'mono', color: DIM });
    const b = proj(0, 0, NZ + 0.7);
    text(ctx, 'HEIGHT', b.x - 20, b.y - 6, { size: 36, weight: 700, family: 'mono', color: DIM, align: 'right' });
    const c = proj(0, ND + 0.4, 0);
    text(ctx, 'DISPARITY', c.x - 30, c.y + 40, { size: 36, weight: 700, family: 'mono', color: CYAN, align: 'right', rotation: -0.52 });
  }
  // ambiguous beat: two candidate cells pulse, context resolves one
  if (key === 'ambiguous') {
    const local = env.phase('ambiguous').local;
    const pulse = 0.5 + 0.5 * Math.sin(local * 6);
    for (const [x, z, d] of [[3, 2, 2], [3, 2, 3]]) {
      const p = proj(x + 0.5, d + 0.5, z + 0.5);
      ctx.strokeStyle = `rgba(255,194,61,${0.4 + 0.5 * pulse})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 26, 0, 7);
      ctx.stroke();
    }
    if (local > env.phase('ambiguous').dur * 0.5) {
      const p = proj(3.5, 2.5, 2.5);
      ctx.strokeStyle = GREEN;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 30, 0, 7);
      ctx.stroke();
    }
  }
}

// ── hourglass chambers ──
function drawHourglasses(ctx, t, env, st) {
  const key = env.key;
  const showA = env.reached('hourglass') ? (key === 'hourglass' ? easeOut(clamp(env.phase('hourglass').local / 0.6)) : 1) : 0;
  if (showA <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= showA;

  HG_CX.forEach((cx, i) => {
    // chamber shape
    ctx.beginPath();
    ctx.moveTo(cx - HG.hw, HG.top);
    ctx.lineTo(cx + HG.hw, HG.top);
    ctx.lineTo(cx, HG.waist);
    ctx.lineTo(cx + HG.hw, HG.bot);
    ctx.lineTo(cx - HG.hw, HG.bot);
    ctx.closePath();
    ctx.fillStyle = 'rgba(92,214,255,0.06)';
    ctx.fill();
    ctx.strokeStyle = SILVER;
    ctx.lineWidth = 3;
    ctx.stroke();
    // waist ring
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 16, HG.waist);
    ctx.lineTo(cx + 16, HG.waist);
    ctx.stroke();
    // material flowing through
    if (st.flowA > 0) {
      for (let k = 0; k < HGP.length / 3; k++) {
        const seed = HGP[i * 10 + k];
        const q = (t * seed.sp * 0.5 + seed.ph + i * 0.17) % 1;
        let x, y;
        if (q < 0.5) {
          const f = q * 2;
          x = cx + seed.u * HG.hw * (1 - f);
          y = lerp(HG.top, HG.waist, f);
        } else {
          const f = (q - 0.5) * 2;
          x = cx + seed.u * HG.hw * f;
          y = lerp(HG.waist, HG.bot, f);
        }
        ctx.fillStyle = `rgba(92,214,255,${0.75 * st.flowA * Math.sin(Math.PI * q)})`;
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, 7);
        ctx.fill();
      }
    }
    // skip connection arc
    if (st.skipA > 0) {
      const p = clamp(st.skipA * 1.4 - i * 0.15);
      if (p > 0) {
        ctx.save();
        ctx.setLineDash([10, 8]);
        ctx.strokeStyle = `rgba(159,180,204,${0.8 * p})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - HG.hw, HG.top);
        ctx.quadraticCurveTo(cx, HG.top - 90, cx + HG.hw, HG.bot);
        ctx.stroke();
        ctx.restore();
      }
    }
    // label
    text(ctx, `HG ${i + 1}`, cx, 1000, { size: 36, weight: 800, family: 'mono', color: DIM, align: 'center' });
    // supervision flag
    if (st.flagsA > 0) {
      const fp = easeOutBack(clamp((env.phase('supervise').local - 0.3 - i * 0.25) / 0.5));
      if (fp > 0) {
        const fx = cx + 100;
        const fy = lerp(820, 880, fp);
        ctx.strokeStyle = AMBER;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx, fy + 44);
        ctx.stroke();
        ctx.fillStyle = AMBER;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + 34, fy + 10);
        ctx.lineTo(fx, fy + 22);
        ctx.closePath();
        ctx.fill();
        text(ctx, `L${i + 1}`, fx + 6, fy + 76, { size: 36, weight: 800, family: 'mono', color: AMBER });
      }
    }
  });

  // arrows between chambers
  if (st.flowA > 0) {
    for (let i = 0; i < 2; i++) {
      const x0 = HG_CX[i] + HG.hw + 6;
      const x1 = HG_CX[i + 1] - HG.hw - 6;
      const p = clamp(st.flowA * 1.5 - i * 0.3);
      if (p <= 0) continue;
      ctx.strokeStyle = CYAN;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x0, HG.waist);
      ctx.lineTo(lerp(x0, x1, p), HG.waist);
      ctx.stroke();
      if (p >= 1) {
        ctx.fillStyle = CYAN;
        ctx.beginPath();
        ctx.moveTo(x1, HG.waist);
        ctx.lineTo(x1 - 18, HG.waist - 10);
        ctx.lineTo(x1 - 18, HG.waist + 10);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  // feed pipe from the volume into HG1
  if (st.flowA > 0) {
    ctx.strokeStyle = `rgba(92,214,255,${0.5 * st.flowA})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(521, 800);
    ctx.quadraticCurveTo(400, 830, HG_CX[0], HG.top);
    ctx.stroke();
  }
  ctx.restore();
}

// ── output disparity strip ──
function drawOutput(ctx, env, st) {
  if (st.stripFill <= 0) return;
  const key = env.key;
  text(ctx, 'DISPARITY MAP', 96, 1050, { size: 36, weight: 800, family: 'mono', color: DIM });
  const bx = 96, by = 1062, bw = 888, bh = 56;
  rr(ctx, bx, by, bw, bh, 10);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fill();
  const cols = 24;
  const cw = bw / cols;
  for (let i = 0; i < cols; i++) {
    const p = clamp(st.stripFill * cols - i);
    if (p <= 0) continue;
    const d = softArgmin(i / (cols - 1), st.regP);
    const k = clamp(d / (ND - 1));
    const r = Math.round(lerp(46, 255, k));
    const g = Math.round(lerp(111, 77, k));
    const b = Math.round(lerp(217, 106, k));
    ctx.fillStyle = `rgba(${r},${g},${b},${0.85 * p})`;
    ctx.fillRect(bx + i * cw + 1, by + 2, cw - 2, bh - 4);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 2;
  rr(ctx, bx, by, bw, bh, 10);
  ctx.stroke();
  if (key === 'regress') {
    text(ctx, 'NEAR', bx, by + bh + 40, { size: 36, weight: 700, family: 'mono', color: CYAN });
    text(ctx, 'FAR', bx + bw, by + bh + 40, { size: 36, weight: 700, family: 'mono', color: RED, align: 'right' });
  }
}

// ── memory panel ──
function drawMemory(ctx, env) {
  const key = env.key;
  let a = 0;
  if (key === 'memory') a = easeOut(clamp(env.phase('memory').local / 0.5));
  else if (env.reached('hourglass')) a = clamp(1 - env.phase('hourglass').local / 0.6);
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= a;
  rr(ctx, 780, 560, 236, 170, 16);
  ctx.fillStyle = 'rgba(8,12,20,0.92)';
  ctx.fill();
  ctx.strokeStyle = RED;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  text(ctx, 'HEIGHT × WIDTH', 800, 606, { size: 36, weight: 700, family: 'mono', color: INK });
  text(ctx, '× DISPARITY', 800, 652, { size: 36, weight: 700, family: 'mono', color: INK });
  text(ctx, '× CHANNELS', 800, 698, { size: 36, weight: 700, family: 'mono', color: INK });
  // memory bar
  const fill = key === 'memory' ? easeInOut(clamp((env.phase('memory').local - 0.6) / 1.4)) : 1;
  rr(ctx, 800, 712, 196, 18, 9);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fill();
  rr(ctx, 800, 712, Math.max(18, 196 * fill * 0.92), 18, 9);
  ctx.fillStyle = RED;
  ctx.fill();
  ctx.restore();
  if (fill > 0.6) {
    text(ctx, 'MEMORY INTENSIVE', 898, 762, { size: 36, weight: 800, family: 'mono', color: RED, align: 'center', alpha: a * clamp((fill - 0.6) / 0.3) });
  }
}

// ── top pills per beat ──
function drawPills(ctx, env) {
  const key = env.key;
  const L = (k) => env.phase(k).local;
  if (key === 'encode') pill(ctx, 'SIAMESE CNN · SHARED WEIGHTS', W / 2, 150, CYAN, easeOut(clamp(L('encode') / 0.5)));
  if (key === 'spp') pill(ctx, 'SPATIAL PYRAMID POOLING', W / 2, 150, CYAN, easeOut(clamp(L('spp') / 0.5)));
  if (key === 'ambiguous') pill(ctx, 'SCENE CONTEXT BREAKS THE TIE', W / 2, 150, GREEN, easeOut(clamp(L('ambiguous') / 0.5)));
  if (key === 'volume') pill(ctx, '3D COST VOLUME', W / 2, 150, CYAN, easeOut(clamp(L('volume') / 0.5)));
  if (key === 'hourglass') pill(ctx, 'SQUEEZE · EXPAND · REPEAT', W / 2, 150, AMBER, easeOut(clamp(L('hourglass') / 0.5)));
  if (key === 'stack') pill(ctx, 'ENCODE DOWN · DECODE UP · SKIP ACROSS', W / 2, 150, SILVER, easeOut(clamp(L('stack') / 0.5)));
  if (key === 'regress') pill(ctx, 'SOFT ARGMIN OVER DISPARITY', W / 2, 150, GREEN, easeOut(clamp(L('regress') / 0.5)));
  if (key === 'caveat') {
    pill(ctx, 'RECTIFIED PAIRS · BOUNDED DISPARITY', W / 2, 150, AMBER, easeOut(clamp(L('caveat') / 0.5)));
    pill(ctx, 'THE PRICE IS MEMORY', W / 2, 220, RED, easeOut(clamp((L('caveat') - 0.6) / 0.5)));
  }
}

function pill(ctx, str, cx, cy, color, alpha = 1) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const size = 36;
  const w = str.length * size * 0.64 + 44;
  rr(ctx, cx - w / 2, cy - size * 0.85, w, size * 1.5, 14);
  ctx.fillStyle = 'rgba(8,12,20,0.9)';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  text(ctx, str, cx, cy + size * 0.35, { size, weight: 800, family: 'mono', color, align: 'center' });
  ctx.restore();
}

// ── SPP pyramid (spp / ambiguous beats) ──
function drawSPP(ctx, env, st) {
  if (st.sppA <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= st.sppA;
  const levels = [
    { n: 1, s: 34, y: 580 },
    { n: 2, s: 56, y: 626 },
    { n: 4, s: 84, y: 684 },
  ];
  levels.forEach((lv, li) => {
    const cell = lv.s / lv.n;
    for (let r = 0; r < lv.n; r++) {
      for (let c = 0; c < lv.n; c++) {
        const x = 540 - lv.s / 2 + c * cell;
        const y = lv.y - lv.s / 2 + r * cell;
        ctx.fillStyle = `rgba(92,214,255,${0.10 + 0.05 * li})`;
        ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
        ctx.strokeStyle = 'rgba(92,214,255,0.5)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 1, y + 1, cell - 2, cell - 2);
      }
    }
    // fuse arrow down
    ctx.strokeStyle = 'rgba(92,214,255,0.6)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(540, lv.y + lv.s / 2 + 4);
    ctx.lineTo(540, lv.y + lv.s / 2 + 16);
    ctx.stroke();
  });
  // fusion bar
  rr(ctx, 440, 736, 200, 22, 11);
  ctx.fillStyle = 'rgba(92,214,255,0.25)';
  ctx.fill();
  ctx.strokeStyle = CYAN;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'SPP', 660, 640, { size: 36, weight: 800, family: 'mono', color: CYAN });
  text(ctx, 'multi-scale context', 540, 790, { size: 36, weight: 700, family: 'mono', color: DIM, align: 'center' });
  ctx.restore();
}

// ── encoder towers ──
function drawEncoders(ctx, t, env, st) {
  if (st.towersA <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= st.towersA;
  for (const cx of [290, 790]) {
    rr(ctx, cx - 60, 465, 120, 80, 12);
    ctx.fillStyle = '#12202F';
    ctx.fill();
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // feature bars inside
    for (let i = 0; i < 5; i++) {
      const h = 14 + 40 * Math.abs(Math.sin(i * 1.7 + cx + t * (st.linkP > 0 ? 2 : 0)));
      ctx.fillStyle = 'rgba(92,214,255,0.5)';
      ctx.fillRect(cx - 44 + i * 20, 535 - h, 12, h);
    }
  }
  // shared weights link
  if (st.linkP > 0) {
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(350, 505);
    ctx.lineTo(lerp(350, 730, st.linkP), 505);
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const q = (t * 0.7 + i / 3) % 1;
      if (q > st.linkP) continue;
      ctx.fillStyle = AMBER;
      ctx.beginPath();
      ctx.arc(lerp(350, 730, q), 505, 7, 0, 7);
      ctx.fill();
    }
  }
  ctx.restore();
}

export default defineVideo({
  id: 125,
  backdrop: false,
  draw(ctx, t, env) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#081120');
    g.addColorStop(0.55, BG);
    g.addColorStop(1, '#03060C');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // faint lab grid floor
    ctx.strokeStyle = 'rgba(92,214,255,0.05)';
    ctx.lineWidth = 1.5;
    for (let y = 820; y < 1200; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    const st = simState(env);
    const key = env.key;

    // header
    text(ctx, 'STEREO LAB // PSMNet', 64, 158, { size: 36, weight: 700, family: 'mono', color: DIM });
    ctx.fillStyle = GREEN;
    ctx.beginPath();
    ctx.arc(872, 146, 9, 0, 7);
    ctx.fill();
    text(ctx, 'RIG ONLINE', 1016, 158, { size: 36, weight: 700, family: 'mono', color: GREEN, align: 'right' });

    // cameras + beams
    const beamA = key === 'hook' ? 0.5 + 0.5 * Math.sin(t * 3) : 1;
    drawCamera(ctx, t, 290, 'LEFT', st.camOn, beamA * st.camOn);
    drawCamera(ctx, t, 790, 'RIGHT', st.camOn, beamA * st.camOn);

    // image strips + disparity connector
    drawStrip(ctx, 170, 310, 240, 80, 0, st.stripsA, key === 'shift');
    drawStrip(ctx, 670, 310, 240, 80, st.shift, st.stripsA, key === 'shift');
    if (st.stripsA > 0.5 && (key === 'pair' || key === 'shift')) {
      const local = env.phase(key).local;
      const near = key === 'shift' ? st.shiftMode === 'near' : true;
      const u = near ? SCENE[NEAR_IDX].u : SCENE[FAR_IDX].u;
      const y = near ? 310 + SCENE[NEAR_IDX].v * 80 : 310 + SCENE[FAR_IDX].v * 80;
      const x0 = 170 + u * 240;
      const x1 = 670 + u * 240 + st.shift;
      ctx.save();
      ctx.globalAlpha *= st.stripsA;
      ctx.strokeStyle = near ? AMBER : CYAN;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
      ctx.stroke();
      for (const x of [x0, x1]) {
        ctx.beginPath();
        ctx.moveTo(x, y - 12);
        ctx.lineTo(x, y + 12);
        ctx.stroke();
      }
      ctx.restore();
      const label = key === 'pair' ? 'SHIFT = DISPARITY' : near ? 'NEAR - BIG SHIFT' : 'FAR - SMALL SHIFT';
      pill(ctx, label, 540, 430, near ? AMBER : CYAN, easeOut(clamp(local / 0.4)));
    }

    drawEncoders(ctx, t, env, st);
    drawSPP(ctx, env, st);
    drawVolume(ctx, t, env, st);
    drawMemory(ctx, env);
    drawHourglasses(ctx, t, env, st);
    drawOutput(ctx, env, st);
    drawPills(ctx, env);

    // lock slate
    if (key === 'lock') {
      const local = env.phase('lock').local;
      ctx.save();
      ctx.globalAlpha *= easeOut(clamp(local / 0.6));
      ctx.fillStyle = 'rgba(5,10,20,0.72)';
      ctx.fillRect(0, 120, W, 1030);
      ctx.restore();
      bigType(ctx, 'MATCH IN 3D.', W / 2, 560, { size: 84, weight: 800, p: clamp(local / 0.6), color: INK, glowColor: CYAN, glowBlur: 26 });
      bigType(ctx, 'REFINE. REGRESS.', W / 2, 660, { size: 84, weight: 800, p: clamp((local - 0.4) / 0.6), color: CYAN, glowColor: CYAN, glowBlur: 26 });
      text(ctx, 'PSMNet · Chang and Chen 2018', W / 2, 740, {
        size: 36, weight: 700, family: 'mono', color: DIM, align: 'center', alpha: easeOut(clamp((local - 0.9) / 0.5)),
      });
    }

    vignette(ctx, 0.5);
    grain(ctx, t, 0.03);
  },
});
