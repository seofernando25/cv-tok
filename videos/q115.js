// Q115 · "The Scene Is a Function" — format: hologram-booth.
// A science-fair booth in a dark hall. A volumetric hologram (sphere + ring) sits on a
// pedestal; the viewer's eye really orbits it, camera rays really fan out, sample points
// along the hero ray really light up one by one as the MLP is queried, and the
// front-to-back accumulation bar really grows. Deep violet + cyan, dreamy.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  rr, text, vignette, grain,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const MONO = 'mono';
const BG = '#05030c';
const VIOLET = '#8b5cf6';
const VIOLET_L = '#c4b5fd';
const CYAN = '#22d3ee';
const CYAN_L = '#a5f3fc';
const GOLD = '#ffd23e';

const HC = { x: 540, y: 620 };        // hologram centre
const SR = 170;                        // sphere radius
const PED = { x: 540, y: 1000, rx: 330, ry: 76 };

const R = rng(115);
const BOKEH = Array.from({ length: 14 }, () => ({ x: R() * W, y: 180 + R() * 760, r: 18 + R() * 46, ph: R() * TAU, a: 0.04 + R() * 0.05 }));
const DUST = Array.from({ length: 30 }, () => ({ x: R() * W, y: 150 + R() * 950, r: 1 + R() * 2.2, sp: 6 + R() * 14, ph: R() * TAU }));
const CLOUD = Array.from({ length: 36 }, () => ({ x: 120 + R() * 260, y: 520 + R() * 240, r: 3 + R() * 4 }));
const LIGHTS = Array.from({ length: 19 }, (_, i) => ({ x: (i / 18) * W, ph: R() * TAU }));

function withA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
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

// orbit angle: continuous through the whole video, extra sweep during viewdep
function orbitAngle(env) {
  let th = 0.5 + env.progress * 6.2;
  if (env.reached('viewdep')) th += 1.4 * (env.is('viewdep') ? env.phase('viewdep').p : 1);
  return th;
}
const eyePos = (th) => ({ x: PED.x + 430 * Math.cos(th), y: PED.y + 88 * Math.sin(th) });

// predicted colour/density at parameter s along the hero ray (the "function")
function sampleAt(s) {
  const h = Math.sin(s * Math.PI);
  const col = h > 0.55 ? CYAN : VIOLET;
  return { col, a: 0.3 + 0.6 * h };
}

// ── booth ──
function drawBooth(ctx, t, env) {
  const bg = ctx.createRadialGradient(540, 620, 80, 540, 700, 1100);
  bg.addColorStop(0, '#150a2e');
  bg.addColorStop(0.55, '#0a0518');
  bg.addColorStop(1, BG);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  for (const b of BOKEH) {
    glowDot(ctx, b.x + Math.sin(t * 0.2 + b.ph) * 20, b.y + Math.cos(t * 0.16 + b.ph) * 14, b.r, withA(VIOLET, b.a), 1);
  }
  for (const d of DUST) {
    const y = ((d.y - t * d.sp) % 1100 + 1100) % 1100 + 120;
    glowDot(ctx, d.x + Math.sin(t * 0.5 + d.ph) * 10, y, d.r * 3, withA(CYAN_L, 0.5), 0.3);
  }
  // string lights
  ctx.save();
  ctx.strokeStyle = 'rgba(255,210,62,0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 150);
  ctx.quadraticCurveTo(540, 260, W, 150);
  ctx.stroke();
  LIGHTS.forEach((l, i) => {
    const k = l.x / W;
    const y = 150 + 4 * 110 * k * (1 - k) * 0.5 + 55 * k * (1 - k);
    const tw = 0.45 + 0.35 * Math.sin(t * 2 + l.ph);
    glowDot(ctx, l.x, y + 8, 16, withA(GOLD, 0.8), tw);
  });
  ctx.restore();
  // pedestal
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(PED.x - PED.rx, PED.y);
  ctx.lineTo(PED.x - PED.rx + 26, PED.y + 92);
  ctx.quadraticCurveTo(PED.x, PED.y + 130, PED.x + PED.rx - 26, PED.y + 92);
  ctx.lineTo(PED.x + PED.rx, PED.y);
  ctx.closePath();
  const side = ctx.createLinearGradient(0, PED.y, 0, PED.y + 130);
  side.addColorStop(0, '#1d1136');
  side.addColorStop(1, '#070312');
  ctx.fillStyle = side;
  ctx.fill();
  const top = ctx.createRadialGradient(PED.x, PED.y - 10, 20, PED.x, PED.y, PED.rx);
  top.addColorStop(0, '#33205c');
  top.addColorStop(1, '#120a24');
  ctx.beginPath();
  ctx.ellipse(PED.x, PED.y, PED.rx, PED.ry, 0, 0, TAU);
  ctx.fillStyle = top;
  ctx.fill();
  ctx.strokeStyle = withA(CYAN, 0.5);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(PED.x, PED.y, PED.rx - 40, PED.ry - 14, 0, 0, TAU);
  ctx.strokeStyle = withA(VIOLET, 0.35);
  ctx.lineWidth = 2;
  ctx.stroke();
  // base glow of the hologram on the pedestal
  const bg2 = ctx.createRadialGradient(PED.x, PED.y - 6, 10, PED.x, PED.y - 6, 210);
  bg2.addColorStop(0, withA(VIOLET, 0.4));
  bg2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bg2;
  ctx.beginPath();
  ctx.ellipse(PED.x, PED.y - 6, 210, 46, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ── hologram ──
function drawHologram(ctx, t, env, th, boost) {
  const flick = 0.94 + 0.06 * Math.sin(t * 13.7);
  ctx.save();
  ctx.globalAlpha *= flick;
  // outer glow
  glowDot(ctx, HC.x, HC.y, SR * 1.7, withA(VIOLET, 0.22 + 0.2 * boost), 1);
  // ring, back half
  ctx.save();
  ctx.translate(HC.x, HC.y);
  ctx.rotate(-0.32 + 0.08 * Math.sin(th));
  ctx.strokeStyle = withA(VIOLET_L, 0.28);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 0, SR * 1.5, SR * 0.36, 0, Math.PI, TAU);
  ctx.stroke();
  ctx.restore();
  // sphere body
  const sx = HC.x + Math.cos(th) * 36, sy = HC.y + Math.sin(th) * 16 - 20;
  const g = ctx.createRadialGradient(sx, sy, SR * 0.08, HC.x, HC.y, SR);
  g.addColorStop(0, '#e9e4ff');
  g.addColorStop(0.35, VIOLET_L);
  g.addColorStop(0.75, VIOLET);
  g.addColorStop(1, '#241a4d');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(HC.x, HC.y, SR, 0, TAU);
  ctx.fill();
  // scanlines + moving scan band, clipped to the sphere
  ctx.save();
  ctx.beginPath();
  ctx.arc(HC.x, HC.y, SR, 0, TAU);
  ctx.clip();
  ctx.strokeStyle = withA(CYAN, 0.10);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let y = HC.y - SR; y < HC.y + SR; y += 7) { ctx.moveTo(HC.x - SR, y); ctx.lineTo(HC.x + SR, y); }
  ctx.stroke();
  const bandY = HC.y - SR + ((t * 46) % (SR * 2));
  const band = ctx.createLinearGradient(0, bandY - 26, 0, bandY + 26);
  band.addColorStop(0, 'rgba(34,211,238,0)');
  band.addColorStop(0.5, withA(CYAN, 0.22));
  band.addColorStop(1, 'rgba(34,211,238,0)');
  ctx.fillStyle = band;
  ctx.fillRect(HC.x - SR, bandY - 26, SR * 2, 52);
  ctx.restore();
  // latitude contours
  ctx.save();
  ctx.strokeStyle = withA(CYAN, 0.20);
  ctx.lineWidth = 2;
  for (const k of [-0.55, 0, 0.55]) {
    const rx = SR * Math.sqrt(1 - k * k);
    ctx.beginPath();
    ctx.ellipse(HC.x, HC.y + k * SR, rx, rx * 0.26, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
  // specular highlight: glued to the surface, moves as the viewer orbits
  const hx = HC.x + Math.cos(th) * SR * 0.55;
  const hy = HC.y + Math.sin(th) * SR * 0.22 - SR * 0.3;
  glowDot(ctx, hx, hy, 46, 'rgba(255,255,255,0.85)', 0.9);
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.ellipse(hx, hy, 26, 14, -0.5, 0, TAU);
  ctx.fill();
  ctx.restore();
  // ring, front half
  ctx.save();
  ctx.translate(HC.x, HC.y);
  ctx.rotate(-0.32 + 0.08 * Math.sin(th));
  const rg = ctx.createLinearGradient(-SR * 1.5, 0, SR * 1.5, 0);
  rg.addColorStop(0, withA(VIOLET, 0.9));
  rg.addColorStop(0.5, withA(CYAN, 0.95));
  rg.addColorStop(1, withA(VIOLET, 0.9));
  ctx.strokeStyle = rg;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(0, 0, SR * 1.5, SR * 0.36, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
  // orbiting moon
  const ma = th * 1.7 + t * 0.4;
  glowDot(ctx, HC.x + Math.cos(ma) * SR * 1.35, HC.y + Math.sin(ma) * SR * 0.4 - 40, 26, withA(GOLD, 0.9), 0.9);
  ctx.restore();
}

// ── eye, rays, samples, accumulation ──
function drawRays(ctx, t, env, th) {
  const E = eyePos(th);
  const showRays = env.reached('rays') ? 1 : 0;
  const rayA = showRays * (env.reached('lock') ? 0.5 : 1);
  // eye glyph
  ctx.save();
  ctx.globalAlpha *= env.reached('hook') ? 1 : 0;
  glowDot(ctx, E.x, E.y, 44, withA(CYAN, 0.35), 1);
  ctx.fillStyle = '#0b0618';
  ctx.strokeStyle = withA(CYAN, 0.9);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(E.x, E.y, 15, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = CYAN_L;
  ctx.beginPath();
  ctx.arc(E.x, E.y, 5, 0, TAU);
  ctx.fill();
  ctx.restore();
  if (rayA <= 0.01) return { E, lit: [] };
  const dir = Math.atan2(HC.y - E.y, HC.x - E.x);
  // fan of rays
  ctx.save();
  ctx.globalAlpha *= rayA;
  ctx.setLineDash([10, 14]);
  ctx.lineDashOffset = -t * 46;
  for (let k = -2; k <= 2; k++) {
    if (k === 0) continue;
    const a = dir + k * 0.32;
    ctx.strokeStyle = withA(CYAN, 0.20);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(E.x, E.y);
    ctx.lineTo(HC.x + Math.cos(a) * SR * 1.1, HC.y + Math.sin(a) * SR * 0.95);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // hero ray
  const ux = Math.cos(dir), uy = Math.sin(dir);
  const F = { x: HC.x + ux * 300, y: HC.y + uy * 300 };
  ctx.strokeStyle = withA(CYAN_L, 0.55);
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(E.x, E.y);
  ctx.lineTo(F.x, F.y);
  ctx.stroke();
  ctx.restore();
  // sample points along the hero ray
  const N = 12;
  const pFire = env.is('rayfire') ? env.phase('rayfire').p : env.reached('rayfire') ? 1 : 0;
  const lit = [];
  for (let i = 0; i < N; i++) {
    const s = 0.30 + (0.56 * i) / (N - 1);
    const px = lerp(E.x, F.x, s), py = lerp(E.y, F.y, s);
    let a = clamp((pFire * 1.35 - i / N) * 7);
    if (env.reached('accumulate')) a = Math.max(a, 0.75);
    if (env.reached('lock')) a *= 0.5;
    lit.push(a);
    if (a <= 0.02) continue;
    const smp = sampleAt(s);
    const pulse = env.is('accumulate') ? 0.75 + 0.25 * Math.sin(t * 6 - i * 0.7) : 1;
    glowDot(ctx, px, py, 22, withA(smp.col, 0.5 * a * pulse), 1);
    ctx.save();
    ctx.globalAlpha *= a * pulse;
    ctx.fillStyle = smp.col;
    ctx.beginPath();
    ctx.arc(px, py, 6.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // front-to-back accumulation bar
  if (env.reached('accumulate')) {
    const acc = env.is('accumulate') ? easeInOut(env.phase('accumulate').p) : 1;
    const dist = Math.hypot(HC.x - E.x, HC.y - E.y);
    const L = acc * dist * 0.88;
    const ex = E.x + ux * L, ey = E.y + uy * L;
    ctx.save();
    ctx.globalAlpha *= env.reached('lock') ? 0.45 : 0.9;
    const ag = ctx.createLinearGradient(E.x, E.y, ex, ey);
    ag.addColorStop(0, withA(VIOLET, 0.9));
    ag.addColorStop(1, withA(CYAN, 0.95));
    ctx.strokeStyle = ag;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(E.x, E.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    glowDot(ctx, ex, ey, 40, withA(CYAN_L, 0.7), 1);
    ctx.restore();
  }
  return { E, lit };
}

// ── MLP panel ──
const MLP = { x: 60, y: 170, w: 420, h: 300 };
const LAYERS = [
  { x: 130, ys: [300, 360] },
  { x: 230, ys: [258, 310, 362, 414] },
  { x: 330, ys: [258, 310, 362, 414] },
  { x: 425, ys: [300, 360] },
];
function drawMLP(ctx, t, env, alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, MLP.x, MLP.y, MLP.w, MLP.h, 18);
  ctx.fillStyle = 'rgba(10,6,24,0.88)';
  ctx.fill();
  ctx.strokeStyle = withA(VIOLET, 0.7);
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, 'MLP', MLP.x + 24, MLP.y + 48, { size: 40, family: MONO, weight: 700, color: VIOLET_L });
  text(ctx, 'x, d', MLP.x + 10, MLP.y - 14, { size: 36, family: MONO, weight: 700, color: GOLD });
  text(ctx, 'sigma, c', MLP.x + MLP.w - 10, MLP.y - 14, { size: 36, family: MONO, weight: 700, color: CYAN, align: 'right' });
  // edges
  const pMlp = env.is('mlp') ? env.phase('mlp').p : env.reached('mlp') ? 1 : 0;
  for (let l = 0; l < LAYERS.length - 1; l++) {
    const A = LAYERS[l], B = LAYERS[l + 1];
    const lit = clamp(pMlp * 3.2 - l * 0.9);
    for (const ya of A.ys) for (const yb of B.ys) {
      ctx.strokeStyle = lit > 0.05 ? withA(CYAN, 0.12 + 0.5 * lit) : 'rgba(139,92,246,0.14)';
      ctx.lineWidth = lit > 0.05 ? 2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(A.x, ya);
      ctx.lineTo(B.x, yb);
      ctx.stroke();
    }
    // travelling pulse
    if (lit > 0.05 && lit < 1.2) {
      const f = (t * 1.4 + l * 0.3) % 1;
      const ya = A.ys[0], yb = B.ys[0];
      glowDot(ctx, lerp(A.x, B.x, f), lerp(ya, yb, f), 14, withA(CYAN_L, 0.9), lit);
    }
  }
  // nodes
  LAYERS.forEach((L, li) => {
    const lit = clamp(pMlp * 3.2 - (li - 1) * 0.9);
    L.ys.forEach((y) => {
      ctx.fillStyle = lit > 0.05 ? withA(CYAN_L, 0.95) : withA(VIOLET, 0.8);
      ctx.beginPath();
      ctx.arc(L.x, y, 11, 0, TAU);
      ctx.fill();
      if (lit > 0.05) glowDot(ctx, L.x, y, 26, withA(CYAN, 0.5), lit);
    });
  });
  // positional-encoding strips between input and layer 1
  if (env.reached('encode')) {
    const c = env.cue('encode', 'positional');
    const p = c < 0 ? (env.reached('mlp') ? 1 : 0) : easeOut(clamp(c / 0.5));
    if (p > 0.02) {
      for (let k = 0; k < 3; k++) {
        const pk = clamp(p * 1.6 - k * 0.25);
        if (pk <= 0.02) continue;
        ctx.save();
        ctx.globalAlpha *= pk;
        ctx.strokeStyle = withA(GOLD, 0.9);
        ctx.lineWidth = 3;
        ctx.beginPath();
        const x0 = 152, x1 = 208, yc = 288 + k * 52;
        for (let i = 0; i <= 24; i++) {
          const f = i / 24;
          const y = yc + Math.sin(f * Math.PI * (2 + k * 3) * 2) * 9;
          i ? ctx.lineTo(lerp(x0, x1, f), y) : ctx.moveTo(x0, y);
        }
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  ctx.restore();
}

// ── loss panel ──
function drawLoss(ctx, t, env, alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const bx = 620, by = 170, bw = 380, bh = 230;
  rr(ctx, bx, by, bw, bh, 18);
  ctx.fillStyle = 'rgba(10,6,24,0.88)';
  ctx.fill();
  ctx.strokeStyle = withA(CYAN, 0.6);
  ctx.lineWidth = 3;
  ctx.stroke();
  // rendered swatch
  const g1 = ctx.createLinearGradient(bx + 30, by + 40, bx + 170, by + 140);
  g1.addColorStop(0, VIOLET_L);
  g1.addColorStop(1, CYAN);
  rr(ctx, bx + 30, by + 40, 140, 100, 12);
  ctx.fillStyle = g1;
  ctx.fill();
  text(ctx, 'RENDERED', bx + 100, by + 186, { size: 36, family: MONO, weight: 700, color: VIOLET_L, align: 'center' });
  // photo swatch (slightly off)
  const g2 = ctx.createLinearGradient(bx + 210, by + 40, bx + 350, by + 140);
  g2.addColorStop(0, '#d8ccff');
  g2.addColorStop(1, '#67e8f9');
  rr(ctx, bx + 210, by + 40, 140, 100, 12);
  ctx.fillStyle = g2;
  ctx.fill();
  text(ctx, 'PHOTO', bx + 280, by + 186, { size: 36, family: MONO, weight: 700, color: CYAN_L, align: 'center' });
  // diff ticks between swatches
  const span = env.span('train', 'novel');
  const loss = env.reached('train') ? lerp(0.83, 0.04, easeInOut(span.p)) : 0.83;
  ctx.strokeStyle = withA(GOLD, 0.9);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(bx + 176, by + 90);
  ctx.lineTo(bx + 204, by + 90);
  ctx.stroke();
  text(ctx, `LOSS ${loss.toFixed(2)}`, bx + bw / 2, by + bh + 52, { size: 44, family: MONO, weight: 700, color: GOLD, align: 'center' });
  ctx.restore();
}

// ── known camera poses (train beat) ──
function drawPoses(ctx, t, env, alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  for (const a of [0.8, 2.2, 3.9, 5.3]) {
    const px = PED.x + 430 * Math.cos(a), py = PED.y + 88 * Math.sin(a);
    const dir = Math.atan2(HC.y - py, HC.x - px);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(dir);
    ctx.fillStyle = withA(GOLD, 0.9);
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = withA(GOLD, 0.25);
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(HC.x + Math.cos(dir) * SR, HC.y + Math.sin(dir) * SR * 0.9);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  text(ctx, 'KNOWN POSES', PED.x, 872, { size: 36, family: MONO, weight: 700, color: withA(GOLD, 0.95), align: 'center' });
  ctx.restore();
}

// ── cost: sample counter + slow clock ──
function drawCost(ctx, t, env, alpha) {
  if (alpha <= 0.02) return;
  const p = env.is('cost') ? easeOut(env.phase('cost').p) : 1;
  const n = Math.round(lerp(8, 128, p));
  ctx.save();
  ctx.globalAlpha *= alpha;
  const bx = 660, by = 480, bw = 340, bh = 170;
  rr(ctx, bx, by, bw, bh, 18);
  ctx.fillStyle = 'rgba(10,6,24,0.88)';
  ctx.fill();
  ctx.strokeStyle = withA(GOLD, 0.7);
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, String(n), bx + bw / 2, by + 84, { size: 72, family: MONO, weight: 800, color: GOLD, align: 'center' });
  text(ctx, 'SAMPLES PER RAY', bx + bw / 2, by + 140, { size: 36, family: MONO, weight: 700, color: VIOLET_L, align: 'center' });
  // slow clock
  const cx = bx + bw / 2, cy = by + bh + 110;
  ctx.strokeStyle = withA(VIOLET_L, 0.8);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, TAU);
  ctx.stroke();
  const ha = t * 0.35 - Math.PI / 2;
  ctx.strokeStyle = withA(GOLD, 0.95);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(ha) * 32, cy + Math.sin(ha) * 32);
  ctx.stroke();
  text(ctx, 'SLOW', cx, cy + 92, { size: 36, family: MONO, weight: 700, color: withA(GOLD, 0.95), align: 'center' });
  ctx.restore();
}

// ── implicit: point cloud dissolving into the continuous field ──
function drawImplicit(ctx, t, env, alpha) {
  if (alpha <= 0.02) return;
  const p = env.is('implicit') ? easeInOut(env.phase('implicit').p) : env.reached('implicit') ? 1 : 0;
  ctx.save();
  ctx.globalAlpha *= alpha;
  CLOUD.forEach((c, i) => {
    const dx = c.x - HC.x, dy = c.y - HC.y;
    const d = Math.hypot(dx, dy) || 1;
    const tx = HC.x + (dx / d) * SR * 1.05, ty = HC.y + (dy / d) * SR * 1.05;
    const k = clamp(p * 1.3 - (i % 7) * 0.05);
    const x = lerp(c.x, tx, k), y = lerp(c.y, ty, k);
    const a = (1 - k) * 0.9;
    if (a <= 0.02) return;
    ctx.fillStyle = withA(VIOLET_L, a);
    ctx.beginPath();
    ctx.arc(x, y, c.r, 0, TAU);
    ctx.fill();
  });
  text(ctx, 'POINT CLOUD', 250, 800, { size: 36, family: MONO, weight: 700, color: withA(VIOLET_L, 1 - p), align: 'center' });
  text(ctx, 'CONTINUOUS FUNCTION', 250, 852, { size: 36, family: MONO, weight: 700, color: withA(CYAN, p), align: 'center' });
  ctx.restore();
}

// ── novel view viewport ──
function drawNewView(ctx, t, env, th, alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const bx = 700, by = 490, bw = 280, bh = 220;
  rr(ctx, bx, by, bw, bh, 16);
  ctx.fillStyle = 'rgba(10,6,24,0.9)';
  ctx.fill();
  ctx.strokeStyle = withA(CYAN, 0.8);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.save();
  rr(ctx, bx, by, bw, bh, 16);
  ctx.clip();
  const cx = bx + bw / 2, cy = by + bh / 2 - 10;
  const g = ctx.createRadialGradient(cx - 20, cy - 20, 6, cx, cy, 62);
  g.addColorStop(0, '#e9e4ff');
  g.addColorStop(0.5, VIOLET);
  g.addColorStop(1, '#241a4d');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 62, 0, TAU);
  ctx.fill();
  // highlight from a different angle
  const ha = th + 2.2;
  glowDot(ctx, cx + Math.cos(ha) * 34, cy + Math.sin(ha) * 14 - 18, 26, 'rgba(255,255,255,0.85)', 0.9);
  ctx.restore();
  text(ctx, 'NEW VIEW', bx + bw / 2, by + bh + 46, { size: 36, family: MONO, weight: 700, color: CYAN_L, align: 'center' });
  ctx.restore();
}

// ── main ──
export default defineVideo({
  id: 115,
  backdrop: false,
  draw(ctx, t, env) {
    const th = orbitAngle(env);
    const lockFade = 1 - clamp(env.phase('lock').local / 0.4);
    const boost = env.is('lock') ? clamp(env.phase('lock').local / 0.8) : 0;

    drawBooth(ctx, t, env);

    // booth sign
    const signA = env.reached('booth') && !env.reached('mlp') ? 1 : env.reached('mlp') ? 1 - clamp(env.phase('mlp').local / 0.4) : 0;
    if (signA > 0.02) {
      ctx.save();
      ctx.globalAlpha *= signA;
      ctx.strokeStyle = 'rgba(255,210,62,0.4)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(470, 118); ctx.lineTo(470, 152);
      ctx.moveTo(610, 118); ctx.lineTo(610, 152);
      ctx.stroke();
      rr(ctx, 430, 152, 220, 64, 12);
      ctx.fillStyle = 'rgba(20,10,40,0.95)';
      ctx.fill();
      ctx.strokeStyle = withA(GOLD, 0.8);
      ctx.lineWidth = 3;
      ctx.stroke();
      text(ctx, 'BOOTH 9', 540, 196, { size: 36, family: MONO, weight: 700, color: GOLD, align: 'center' });
      ctx.restore();
    }

    drawHologram(ctx, t, env, th, boost);

    // query point on the surface (ask / answer beats)
    if (env.is('ask') || env.is('answer')) {
      const qx = HC.x + Math.cos(th) * SR * 0.92, qy = HC.y + Math.sin(th) * SR * 0.42;
      const pulse = 0.6 + 0.4 * Math.sin(t * 5);
      ctx.save();
      ctx.strokeStyle = withA(GOLD, pulse);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(qx, qy, 20 + 6 * Math.sin(t * 5), 0, TAU);
      ctx.stroke();
      ctx.setLineDash([10, 10]);
      ctx.lineDashOffset = -t * 40;
      ctx.strokeStyle = withA(GOLD, 0.5);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(qx, qy);
      ctx.lineTo(MLP.x + MLP.w, 320);
      ctx.stroke();
      ctx.restore();
    }

    const rays = drawRays(ctx, t, env, th);

    // panels
    const mlpA = (env.reached('ask') ? 1 : 0) * lockFade;
    drawMLP(ctx, t, env, mlpA);
    const lossA = (env.reached('learnq') ? 1 : 0) * (env.reached('implicit') ? 1 - clamp(env.phase('implicit').local / 0.5) : 1) * lockFade;
    drawLoss(ctx, t, env, lossA);
    // gradient flow back into the MLP (train beat)
    if (env.is('train') || env.is('learnq')) {
      const ga = env.is('train') ? clamp(env.phase('train').local / 0.5) : 0.4;
      ctx.save();
      ctx.globalAlpha *= ga * lockFade;
      for (let k = 0; k < 3; k++) {
        const y = 260 + k * 46;
        ctx.strokeStyle = withA(GOLD, 0.35);
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 10]);
        ctx.beginPath();
        ctx.moveTo(620, y);
        ctx.lineTo(480, y);
        ctx.stroke();
        ctx.setLineDash([]);
        const f = 1 - ((t * 0.7 + k * 0.33) % 1);
        glowDot(ctx, lerp(620, 480, f), y, 14, withA(GOLD, 0.9), 1);
      }
      text(ctx, 'GRADIENT', 550, 218, { size: 36, family: MONO, weight: 700, color: withA(GOLD, 0.95), align: 'center' });
      ctx.restore();
    }
    const poseA = (env.is('train') ? clamp(env.phase('train').local / 0.6) : env.reached('train') && !env.reached('viewq') ? 1 - clamp(env.phase('viewq').local / 0.4) : 0) * lockFade;
    drawPoses(ctx, t, env, poseA);
    const costA = (env.reached('cost') ? 1 : 0) * (env.reached('implicit') ? 1 - clamp(env.phase('implicit').local / 0.5) : 1) * lockFade;
    drawCost(ctx, t, env, costA);
    // dense ray fan during cost
    if (env.is('cost') || env.is('costq')) {
      const E = eyePos(th);
      const dir = Math.atan2(HC.y - E.y, HC.x - E.x);
      ctx.save();
      ctx.globalAlpha *= 0.5 * lockFade;
      ctx.strokeStyle = withA(CYAN, 0.16);
      ctx.lineWidth = 1.5;
      for (let k = -6; k <= 6; k++) {
        if (k === 0) continue;
        const a = dir + k * 0.13;
        ctx.beginPath();
        ctx.moveTo(E.x, E.y);
        ctx.lineTo(HC.x + Math.cos(a) * SR * 1.15, HC.y + Math.sin(a) * SR);
        ctx.stroke();
      }
      ctx.restore();
    }
    const impA = (env.reached('implicit') ? 1 : 0) * lockFade;
    drawImplicit(ctx, t, env, impA);
    const nvA = (env.reached('novel') ? easeOutBack(clamp(env.cue('novel', 'novel') / 0.5)) : 0) * (env.reached('costq') ? 1 - clamp(env.phase('costq').local / 0.4) : 1) * lockFade;
    drawNewView(ctx, t, env, th, nvA);

    // view-dependent label
    if (env.is('viewdep')) {
      const a = clamp(env.phase('viewdep').local / 0.5);
      text(ctx, 'VIEW-DEPENDENT COLOR', HC.x, 846, { size: 36, family: MONO, weight: 700, color: withA(CYAN_L, a), align: 'center' });
    }

    // lock type
    if (env.is('lock')) {
      const p = easeOutBack(clamp(env.phase('lock').local / 0.6));
      ctx.save();
      ctx.globalAlpha *= clamp(p);
      ctx.translate(540, 250);
      ctx.scale(Math.max(0.01, p), Math.max(0.01, p));
      text(ctx, 'THE SCENE IS A FUNCTION', 0, 0, { size: 64, family: 'display', weight: 800, color: '#efeaff', align: 'center' });
      text(ctx, 'NeRF - Mildenhall 2020', 0, 70, { size: 40, family: MONO, weight: 700, color: withA(CYAN, 0.95), align: 'center' });
      ctx.restore();
    }

    // keep caption + meta bands dark
    const fade = ctx.createLinearGradient(0, 1100, 0, 1280);
    fade.addColorStop(0, 'rgba(5,3,12,0)');
    fade.addColorStop(1, 'rgba(5,3,12,1)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 1100, W, 180);
    ctx.fillStyle = BG;
    ctx.fillRect(0, 1280, W, H - 1280);

    vignette(ctx, 0.55);
    grain(ctx, t, 0.03);
  },
});
