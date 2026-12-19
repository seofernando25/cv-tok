// Q120 · "The recipe that gives ranges" — recipe-card (VAE).
// A cozy kitchen counter. A recipe card box sits on the shelf; the active card is drawn
// on in the center. The card shows a Gaussian distribution instead of exact measurements.
// The reparameterization trick is a dice roll on a number line: z = mu + sigma * eps.
// Two loss meters (reconstruction + KL) balance during training. Sampling rolls dice on
// the latent distribution and decodes new dish variations.
import { defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng, rr, text, setFont, vignette, grain, glow, withAlpha, mix } from '../lib/kit.js';

const TAU = Math.PI * 2;

// ── palette: warm cream, terracotta, deep kitchen brown ──
const BG_DEEP = '#140D09';
const COUNTER = '#2E1F16';
const COUNTER_HI = '#4A3324';
const CARD = '#FAF0E0';
const CARD_EDGE = '#E8D8C0';
const CARD_SHADOW = 'rgba(0,0,0,0.4)';
const INK = '#3D2B1F';
const INK_SOFT = '#6B5240';
const TERRA = '#C67B5C';
const TERRA_DK = '#A05A40';
const CORAL = '#FF7A45';
const CREAM = '#F5E6D3';
const SAGE = '#8BA888';
const POT = '#2A1A12';
const STEAM = 'rgba(255,240,220,0.12)';

// ── layout ──
const CARD_RECT = { x: 90, y: 280, w: 900, h: 560 };
const BOX_RECT = { x: 340, y: 130, w: 400, h: 120 };
const COUNTER_Y = 900;

// ── Gaussian curve helper ──
function gauss(x, mu, sigma) {
  return Math.exp(-0.5 * ((x - mu) / sigma) ** 2);
}

// ── draw a recipe card with optional content ──
function drawCard(ctx, x, y, w, h, rot, { alpha = 1, scale = 1 } = {}) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.translate(-w / 2, -h / 2);

  // shadow
  ctx.fillStyle = CARD_SHADOW;
  rr(ctx, 8, 10, w, h, 12);
  ctx.fill();

  // card body
  const cg = ctx.createLinearGradient(0, 0, 0, h);
  cg.addColorStop(0, '#FDF6EA');
  cg.addColorStop(1, CARD);
  ctx.fillStyle = cg;
  rr(ctx, 0, 0, w, h, 12);
  ctx.fill();

  // edge
  ctx.strokeStyle = CARD_EDGE;
  ctx.lineWidth = 2;
  ctx.stroke();

  // ruled lines (like an index card)
  ctx.strokeStyle = 'rgba(180,150,120,0.15)';
  ctx.lineWidth = 1;
  for (let ly = 60; ly < h - 20; ly += 44) {
    ctx.beginPath();
    ctx.moveTo(20, ly);
    ctx.lineTo(w - 20, ly);
    ctx.stroke();
  }
  // red margin line
  ctx.strokeStyle = 'rgba(200,100,80,0.2)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(60, 10);
  ctx.lineTo(60, h - 10);
  ctx.stroke();

  ctx.restore();
}

// ── recipe card box on shelf ──
function drawCardBox(ctx, t, env) {
  const { x, y, w, h } = BOX_RECT;

  // shelf
  ctx.fillStyle = COUNTER_HI;
  ctx.fillRect(0, y + h + 8, W, 16);
  ctx.fillStyle = 'rgba(255,220,180,0.06)';
  ctx.fillRect(0, y + h + 8, W, 3);

  // box body (wooden index card box)
  ctx.fillStyle = '#3D2B1F';
  rr(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = '#5C4033';
  ctx.lineWidth = 3;
  ctx.stroke();

  // box lid (slightly open)
  ctx.save();
  ctx.translate(x + w / 2, y);
  ctx.rotate(-0.08);
  ctx.fillStyle = '#4A3324';
  rr(ctx, -w / 2, -24, w, 28, 6);
  ctx.fill();
  ctx.strokeStyle = '#5C4033';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // cards peeking out
  const r = rng(5);
  for (let i = 0; i < 6; i++) {
    const cx = x + 30 + i * 60 + r() * 10;
    const cy = y + 10 + r() * 8;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((r() - 0.5) * 0.15);
    ctx.fillStyle = i % 2 === 0 ? CARD : CREAM;
    rr(ctx, 0, 0, 50, 70, 4);
    ctx.fill();
    ctx.strokeStyle = CARD_EDGE;
    ctx.lineWidth = 1;
    ctx.stroke();
    // tab
    ctx.fillStyle = [TERRA, SAGE, CORAL, '#D4A05A', '#9B7BB8', '#6B9BB8'][i];
    rr(ctx, 8, -6, 34, 12, 3);
    ctx.fill();
    ctx.restore();
  }

  // label on box front
  text(ctx, 'RECIPES', x + w / 2, y + h - 20, { size: 28, family: 'mono', weight: 700, color: withAlpha(CREAM, 0.5), align: 'center', letterSpacing: 6 });
}

// ── kitchen counter background ──
function drawKitchen(ctx, t) {
  ctx.fillStyle = BG_DEEP;
  ctx.fillRect(0, 0, W, H);

  // back wall
  const wg = ctx.createLinearGradient(0, 0, 0, 300);
  wg.addColorStop(0, '#1E140D');
  wg.addColorStop(1, '#2A1C12');
  ctx.fillStyle = wg;
  ctx.fillRect(0, 0, W, 300);

  // tile pattern on wall
  ctx.strokeStyle = 'rgba(255,220,180,0.03)';
  ctx.lineWidth = 1;
  for (let tx = 0; tx < W; tx += 80) {
    ctx.beginPath(); ctx.moveTo(tx, 0); ctx.lineTo(tx, 280); ctx.stroke();
  }
  for (let ty = 0; ty < 280; ty += 80) {
    ctx.beginPath(); ctx.moveTo(0, ty); ctx.lineTo(W, ty); ctx.stroke();
  }

  // counter surface
  const cg = ctx.createLinearGradient(0, COUNTER_Y, 0, H);
  cg.addColorStop(0, COUNTER_HI);
  cg.addColorStop(0.3, COUNTER);
  cg.addColorStop(1, '#1A0F0A');
  ctx.fillStyle = cg;
  ctx.fillRect(0, COUNTER_Y, W, H - COUNTER_Y);

  // wood grain on counter
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 1.5;
  for (let y = COUNTER_Y + 20; y < H; y += 30) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(W * 0.3, y + 6, W * 0.7, y - 6, W, y);
    ctx.stroke();
  }

  // counter front edge
  ctx.fillStyle = '#0E0805';
  ctx.fillRect(0, 1150, W, 60);
  ctx.fillStyle = 'rgba(255,200,140,0.05)';
  ctx.fillRect(0, 1150, W, 3);

  // warm overhead light
  const lg = ctx.createRadialGradient(W / 2, 100, 30, W / 2, 400, 700);
  lg.addColorStop(0, 'rgba(255,200,130,0.07)');
  lg.addColorStop(1, 'rgba(255,200,130,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(0, 0, W, 900);
}

// ── pot with steam (bottom left) ──
function drawPot(ctx, t) {
  const px = 180;
  const py = COUNTER_Y + 80;

  // pot body
  ctx.fillStyle = POT;
  rr(ctx, px - 70, py - 40, 140, 100, 12);
  ctx.fill();
  ctx.strokeStyle = '#3D2B1F';
  ctx.lineWidth = 3;
  ctx.stroke();

  // pot rim
  ctx.fillStyle = '#4A3324';
  rr(ctx, px - 80, py - 50, 160, 20, 6);
  ctx.fill();

  // handles
  ctx.strokeStyle = '#3D2B1F';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(px - 85, py, 20, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
  ctx.beginPath(); ctx.arc(px + 85, py, 20, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();

  // steam particles
  const r = rng(31);
  for (let i = 0; i < 12; i++) {
    const phase = r() * TAU;
    const speed = 0.3 + r() * 0.4;
    const sy = py - 60 - ((t * 30 * speed + r() * 200) % 200);
    const sx = px + Math.sin(t * speed + phase) * 30 + (r() - 0.5) * 40;
    const a = STEAM * (1 - (py - 60 - sy) / 200) * (0.5 + 0.5 * Math.sin(t * 2 + phase));
    if (a <= 0) continue;
    ctx.fillStyle = `rgba(255,240,220,${a})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 8 + r() * 12, 0, TAU);
    ctx.fill();
  }
}

// ── measuring cups (bottom right) ──
function drawMeasuringCups(ctx, t, env) {
  const baseX = 850;
  const baseY = COUNTER_Y + 60;

  // three nested measuring cups with range markings
  const cups = [
    { w: 120, h: 80, label: '1 cup', color: TERRA },
    { w: 90, h: 60, label: '1/2', color: SAGE },
    { w: 60, h: 40, label: '1/4', color: CORAL },
  ];

  cups.forEach((cup, i) => {
    const cx = baseX - i * 30;
    const cy = baseY - i * 25;
    ctx.save();
    ctx.translate(cx, cy);

    // cup body (trapezoid)
    ctx.fillStyle = withAlpha(cup.color, 0.25);
    ctx.beginPath();
    ctx.moveTo(-cup.w / 2, 0);
    ctx.lineTo(cup.w / 2, 0);
    ctx.lineTo(cup.w / 2 - 10, -cup.h);
    ctx.lineTo(-cup.w / 2 + 10, -cup.h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = withAlpha(cup.color, 0.6);
    ctx.lineWidth = 2;
    ctx.stroke();

    // range markings (not exact lines — wavy bands)
    ctx.strokeStyle = withAlpha(cup.color, 0.4);
    ctx.lineWidth = 1.5;
    for (let m = 1; m <= 3; m++) {
      const my = -cup.h * (m / 4);
      ctx.beginPath();
      ctx.moveTo(-cup.w / 2 + 12, my);
      ctx.quadraticCurveTo(0, my + 3, cup.w / 2 - 12, my);
      ctx.stroke();
    }

    // handle
    ctx.strokeStyle = withAlpha(cup.color, 0.5);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cup.w / 2 + 8, -cup.h / 2, 16, -Math.PI * 0.4, Math.PI * 0.4);
    ctx.stroke();

    ctx.restore();
  });
}

// ── hook: card with "ranges" ──
function drawHookCard(ctx, t, env) {
  if (!env.is('hook')) return;
  const p = env.phase('hook');
  const cp = easeOutBack(clamp(p.local / 0.5));
  const outP = 1 - easeInOut(clamp((p.local - p.dur * 0.75) / (p.dur * 0.25)));

  drawCard(ctx, CARD_RECT.x, CARD_RECT.y, CARD_RECT.w, CARD_RECT.h, -0.02, { alpha: cp * outP, scale: cp });

  ctx.save();
  ctx.globalAlpha = cp * outP;
  ctx.translate(CARD_RECT.x, CARD_RECT.y);

  text(ctx, 'Secret Sauce', 90, 80, { size: 48, family: 'display', weight: 800, color: INK });
  text(ctx, '— a range, not a number —', 90, 130, { size: 32, family: 'body', weight: 600, color: INK_SOFT, style: 'italic' });

  // wavy "range" measurement lines instead of exact amounts
  const items = ['2-3 cups flour', 'a pinch of salt', 'simmer 20-30 min'];
  items.forEach((item, i) => {
    const iy = 220 + i * 80;
    const ip = easeOut(clamp((p.local - 0.3 - i * 0.2) / 0.4));
    if (ip <= 0) return;
    ctx.globalAlpha = cp * outP * ip;
    // wavy underline (range, not exact)
    ctx.strokeStyle = withAlpha(TERRA, 0.6);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(90, iy + 12);
    for (let x = 0; x <= 400 * ip; x += 10) {
      ctx.lineTo(90 + x, iy + 12 + Math.sin(x * 0.05) * 4);
    }
    ctx.stroke();
    text(ctx, item, 90, iy, { size: 36, family: 'body', weight: 600, color: INK });
  });

  ctx.restore();
}

// ── deterministic AE: exact measurements + holes ──
function drawDeterministic(ctx, t, env) {
  if (!env.is('deterministic', 'gaps')) return;
  const isGaps = env.is('gaps');
  const p = env.phase(isGaps ? 'gaps' : 'deterministic');
  const cp = isGaps ? 1 : easeOut(clamp(p.local / 0.5));

  drawCard(ctx, CARD_RECT.x, CARD_RECT.y, CARD_RECT.w, CARD_RECT.h, 0.01, { alpha: cp });

  ctx.save();
  ctx.globalAlpha = cp;
  ctx.translate(CARD_RECT.x, CARD_RECT.y);

  text(ctx, 'Plain Autoencoder', 90, 80, { size: 44, family: 'display', weight: 800, color: INK });
  text(ctx, 'exact measurements only', 90, 125, { size: 30, family: 'body', weight: 600, color: INK_SOFT, style: 'italic' });

  // exact measurement lines (rigid, straight)
  const items = ['1.000 cup flour', '0.500 tsp salt', '20.0 min simmer'];
  items.forEach((item, i) => {
    const iy = 200 + i * 70;
    ctx.strokeStyle = withAlpha(INK_SOFT, 0.4);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(90, iy + 10);
    ctx.lineTo(490, iy + 10);
    ctx.stroke();
    text(ctx, item, 90, iy, { size: 34, family: 'mono', weight: 600, color: INK });
  });

  // latent space with holes (right side of card)
  const lx = 620;
  const ly = 200;
  text(ctx, 'latent space', lx, ly - 20, { size: 28, family: 'mono', weight: 700, color: INK_SOFT });

  // grid of trained points
  const points = [[0, 0], [1, 0], [0, 1], [1, 1], [2, 0], [2, 1]];
  const cell = 50;
  points.forEach(([gx, gy], i) => {
    const px = lx + gx * cell;
    const py = ly + gy * cell;
    ctx.fillStyle = withAlpha(SAGE, 0.7);
    ctx.beginPath();
    ctx.arc(px, py, 10, 0, TAU);
    ctx.fill();
  });

  // holes between points (red X marks)
  const holes = [[0.5, 0.5], [1.5, 0.5], [0.5, -0.5], [1.5, -0.5]];
  const holeP = isGaps ? easeOut(clamp(p.local / 0.6)) : 0;
  holes.forEach(([hx, hy], i) => {
    const px = lx + hx * cell;
    const py = ly + hy * cell;
    const hp = clamp(holeP * 4 - i * 0.3);
    if (hp <= 0) return;
    ctx.globalAlpha = cp * hp;
    ctx.strokeStyle = withAlpha(CORAL, 0.8);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px - 8, py - 8); ctx.lineTo(px + 8, py + 8);
    ctx.moveTo(px + 8, py - 8); ctx.lineTo(px - 8, py + 8);
    ctx.stroke();
    ctx.globalAlpha = cp;
  });

  if (isGaps && holeP > 0.5) {
    text(ctx, 'gaps → garbage', lx + cell, ly + cell * 2 + 20, { size: 30, family: 'mono', weight: 700, color: CORAL, align: 'center', alpha: (holeP - 0.5) * 2 });
  }

  ctx.restore();
}

// ── distribution card: Gaussian curve ──
function drawDistribution(ctx, t, env) {
  if (!env.is('distribution', 'encoder')) return;
  const isEnc = env.is('encoder');
  const p = env.phase(isEnc ? 'encoder' : 'distribution');
  const cp = isEnc ? 1 : easeOut(clamp(p.local / 0.5));

  drawCard(ctx, CARD_RECT.x, CARD_RECT.y, CARD_RECT.w, CARD_RECT.h, -0.01, { alpha: cp });

  ctx.save();
  ctx.globalAlpha = cp;
  ctx.translate(CARD_RECT.x, CARD_RECT.y);

  text(ctx, 'VAE Recipe', 90, 80, { size: 44, family: 'display', weight: 800, color: INK });
  text(ctx, 'a distribution, not a point', 90, 125, { size: 30, family: 'body', weight: 600, color: INK_SOFT, style: 'italic' });

  // Gaussian curve drawing area
  const gx = 120;
  const gy = 380;  // baseline
  const gw = 660;
  const gh = 200;

  // axes
  ctx.strokeStyle = withAlpha(INK_SOFT, 0.3);
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + gw, gy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx, gy - gh - 20); ctx.stroke();

  // draw Gaussian curve progressively
  const curveP = isEnc ? 1 : easeInOut(clamp((p.local - 0.3) / 1.2));
  if (curveP > 0) {
    const mu = 0.5;  // normalized
    const sigma = 0.15;
    ctx.strokeStyle = TERRA;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const steps = 120;
    for (let i = 0; i <= steps * curveP; i++) {
      const nx = i / steps;
      const px = gx + nx * gw;
      const py = gy - gauss(nx, mu, sigma) * gh;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // fill under curve
    if (curveP >= 1) {
      ctx.fillStyle = withAlpha(TERRA, 0.12);
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      for (let i = 0; i <= steps; i++) {
        const nx = i / steps;
        ctx.lineTo(gx + nx * gw, gy - gauss(nx, mu, sigma) * gh);
      }
      ctx.lineTo(gx + gw, gy);
      ctx.closePath();
      ctx.fill();
    }

    // mu marker
    if (curveP > 0.5) {
      const mx = gx + mu * gw;
      ctx.strokeStyle = withAlpha(INK, 0.5);
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(mx, gy); ctx.lineTo(mx, gy - gh - 10); ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, 'mu', mx, gy + 36, { size: 32, family: 'mono', weight: 700, color: INK, align: 'center' });
    }

    // sigma range markers
    if (curveP > 0.7) {
      const s1 = gx + (mu - sigma) * gw;
      const s2 = gx + (mu + sigma) * gw;
      ctx.strokeStyle = withAlpha(CORAL, 0.6);
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(s1, gy); ctx.lineTo(s1, gy - gh * 0.6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s2, gy); ctx.lineTo(s2, gy - gh * 0.6); ctx.stroke();
      ctx.setLineDash([]);
      // sigma bracket
      ctx.strokeStyle = withAlpha(CORAL, 0.8);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(s1, gy - gh * 0.6 - 10);
      ctx.lineTo(s2, gy - gh * 0.6 - 10);
      ctx.stroke();
      text(ctx, 'sigma', (s1 + s2) / 2, gy - gh * 0.6 - 20, { size: 28, family: 'mono', weight: 700, color: CORAL, align: 'center' });
    }
  }

  // encoder beat: show dish → mu, log-variance
  if (isEnc) {
    const ep = easeOut(clamp(p.local / 0.8));
    // dish icon (left)
    ctx.globalAlpha = cp * ep;
    ctx.fillStyle = withAlpha(TERRA, 0.3);
    ctx.beginPath();
    ctx.arc(180, 250, 50, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = TERRA;
    ctx.lineWidth = 3;
    ctx.stroke();
    // steam on dish
    ctx.strokeStyle = withAlpha(INK_SOFT, 0.3);
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(160 + i * 20, 200);
      ctx.quadraticCurveTo(165 + i * 20 + Math.sin(t * 2 + i) * 5, 180, 160 + i * 20, 160);
      ctx.stroke();
    }
    text(ctx, 'dish', 180, 330, { size: 28, family: 'mono', weight: 700, color: INK_SOFT, align: 'center' });

    // arrow to encoder
    ctx.strokeStyle = withAlpha(INK, 0.4 * ep);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(240, 250);
    ctx.lineTo(340, 250);
    ctx.stroke();
    // arrowhead
    ctx.fillStyle = withAlpha(INK, 0.4 * ep);
    ctx.beginPath();
    ctx.moveTo(340, 250); ctx.lineTo(325, 242); ctx.lineTo(325, 258); ctx.closePath(); ctx.fill();

    // encoder box
    ctx.strokeStyle = withAlpha(SAGE, 0.7 * ep);
    ctx.lineWidth = 3;
    rr(ctx, 350, 220, 120, 60, 8);
    ctx.stroke();
    text(ctx, 'encoder', 410, 258, { size: 28, family: 'mono', weight: 700, color: SAGE, align: 'center' });

    // outputs: mu and log-var
    const op = easeOut(clamp((p.local - 0.5) / 0.6));
    if (op > 0) {
      ctx.globalAlpha = cp * op;
      text(ctx, 'mu = 0.5', 520, 240, { size: 36, family: 'mono', weight: 700, color: INK });
      text(ctx, 'log-var = -1.2', 520, 290, { size: 36, family: 'mono', weight: 700, color: CORAL });
    }
  }

  ctx.restore();
}

// ── reparameterization: dice + number line ──
function drawReparam(ctx, t, env) {
  if (!env.is('reparam', 'differentiable')) return;
  const isDiff = env.is('differentiable');
  const p = env.phase(isDiff ? 'differentiable' : 'reparam');
  const cp = isDiff ? 1 : easeOut(clamp(p.local / 0.5));

  drawCard(ctx, CARD_RECT.x, CARD_RECT.y, CARD_RECT.w, CARD_RECT.h, 0.015, { alpha: cp });

  ctx.save();
  ctx.globalAlpha = cp;
  ctx.translate(CARD_RECT.x, CARD_RECT.y);

  text(ctx, 'The Secret Technique', 90, 80, { size: 44, family: 'display', weight: 800, color: INK });
  text(ctx, 'reparameterization trick', 90, 125, { size: 30, family: 'body', weight: 600, color: CORAL, style: 'italic' });

  // the formula
  const fp = easeOut(clamp((p.local - 0.2) / 0.6));
  if (fp > 0) {
    ctx.globalAlpha = cp * fp;
    text(ctx, 'z = mu + sigma * eps', 90, 200, { size: 48, family: 'mono', weight: 700, color: INK });
    ctx.globalAlpha = cp;
  }

  // number line
  const nlY = 380;
  const nlX0 = 120;
  const nlX1 = 780;
  ctx.strokeStyle = withAlpha(INK_SOFT, 0.4);
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(nlX0, nlY); ctx.lineTo(nlX1, nlY); ctx.stroke();

  // tick marks
  for (let i = 0; i <= 10; i++) {
    const tx = nlX0 + (i / 10) * (nlX1 - nlX0);
    ctx.beginPath(); ctx.moveTo(tx, nlY - 8); ctx.lineTo(tx, nlY + 8); ctx.stroke();
  }

  // mu marker (fixed)
  const muX = nlX0 + 0.5 * (nlX1 - nlX0);
  const muP = easeOut(clamp((p.local - 0.5) / 0.4));
  if (muP > 0) {
    ctx.globalAlpha = cp * muP;
    ctx.fillStyle = SAGE;
    ctx.beginPath(); ctx.arc(muX, nlY, 12, 0, TAU); ctx.fill();
    text(ctx, 'mu', muX, nlY + 40, { size: 32, family: 'mono', weight: 700, color: SAGE, align: 'center' });
    ctx.globalAlpha = cp;
  }

  // dice roll for epsilon
  const diceP = easeOut(clamp((p.local - 0.8) / 0.8));
  if (diceP > 0) {
    // dice position (tumbles then lands)
    const tumble = clamp(diceP * 1.5);
    const landP = clamp((diceP - 0.6) / 0.4);
    const diceX = lerp(nlX0 + 100, nlX0 + 0.3 * (nlX1 - nlX0), easeOut(tumble));
    const diceY = nlY - 80 - Math.abs(Math.sin(tumble * Math.PI * 3)) * 60 * (1 - landP);
    const diceRot = tumble * TAU * 2 * (1 - landP);

    ctx.save();
    ctx.translate(diceX, diceY);
    ctx.rotate(diceRot);
    // dice body
    ctx.fillStyle = CREAM;
    rr(ctx, -25, -25, 50, 50, 8);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();
    // pips (showing a 3)
    ctx.fillStyle = INK;
    [[-12, -12], [0, 0], [12, 12]].forEach(([px, py]) => {
      ctx.beginPath(); ctx.arc(px, py, 5, 0, TAU); ctx.fill();
    });
    ctx.restore();

    // epsilon label
    if (landP > 0.5) {
      ctx.globalAlpha = cp * (landP - 0.5) * 2;
      text(ctx, 'eps ~ N(0,1)', diceX, diceY - 50, { size: 28, family: 'mono', weight: 700, color: CORAL, align: 'center' });
      ctx.globalAlpha = cp;
    }

    // sigma * eps arrow (from mu, scaled by sigma)
    const seP = easeOut(clamp((p.local - 1.5) / 0.6));
    if (seP > 0) {
      const epsVal = 0.3; // deterministic "roll"
      const sigma = 0.2;
      const offset = epsVal * sigma * (nlX1 - nlX0);
      const zX = muX + offset;
      ctx.globalAlpha = cp * seP;
      // arrow from mu to z
      ctx.strokeStyle = CORAL;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(muX, nlY - 20);
      ctx.lineTo(lerp(muX, zX, seP), nlY - 20);
      ctx.stroke();
      // z marker
      if (seP >= 1) {
        ctx.fillStyle = CORAL;
        ctx.beginPath(); ctx.arc(zX, nlY, 14, 0, TAU); ctx.fill();
        ctx.fillStyle = CREAM;
        ctx.beginPath(); ctx.arc(zX, nlY, 6, 0, TAU); ctx.fill();
        text(ctx, 'z', zX, nlY + 44, { size: 36, family: 'mono', weight: 800, color: CORAL, align: 'center' });
        text(ctx, 'sigma * eps', (muX + zX) / 2, nlY - 40, { size: 26, family: 'mono', weight: 700, color: CORAL, align: 'center' });
      }
      ctx.globalAlpha = cp;
    }
  }

  // differentiable beat: gradient arrows flowing through
  if (isDiff) {
    const gp = easeOut(clamp(p.local / 0.8));
    ctx.globalAlpha = cp * gp;
    // gradient flowing backward (right to left)
    for (let i = 0; i < 3; i++) {
      const gx = nlX1 - 100 - i * 80 - ((t * 40) % 80);
      ctx.fillStyle = withAlpha(SAGE, 0.6);
      ctx.beginPath();
      ctx.moveTo(gx, nlY - 60);
      ctx.lineTo(gx - 16, nlY - 70);
      ctx.lineTo(gx - 16, nlY - 50);
      ctx.closePath();
      ctx.fill();
    }
    text(ctx, 'gradients flow through', 450, nlY - 100, { size: 32, family: 'mono', weight: 700, color: SAGE, align: 'center' });
    text(ctx, 'taste-test during training', 450, nlY + 100, { size: 30, family: 'body', weight: 600, color: INK_SOFT, align: 'center', style: 'italic' });
    ctx.globalAlpha = cp;
  }

  ctx.restore();
}

// ── loss: two meters ──
function drawLoss(ctx, t, env) {
  if (!env.is('loss')) return;
  const p = env.phase('loss');
  const cp = easeOut(clamp(p.local / 0.5));

  drawCard(ctx, CARD_RECT.x, CARD_RECT.y, CARD_RECT.w, CARD_RECT.h, -0.015, { alpha: cp });

  ctx.save();
  ctx.globalAlpha = cp;
  ctx.translate(CARD_RECT.x, CARD_RECT.y);

  text(ctx, 'Training Balance', 90, 80, { size: 44, family: 'display', weight: 800, color: INK });
  text(ctx, 'two losses, one goal', 90, 125, { size: 30, family: 'body', weight: 600, color: INK_SOFT, style: 'italic' });

  // reconstruction loss meter (left)
  const meterW = 80;
  const meterH = 300;
  const m1X = 200;
  const m2X = 620;
  const mY = 200;

  // meter 1: reconstruction
  const rP = easeOut(clamp((p.local - 0.3) / 1.0));
  ctx.strokeStyle = withAlpha(INK_SOFT, 0.3);
  ctx.lineWidth = 3;
  rr(ctx, m1X - meterW / 2, mY, meterW, meterH, 8);
  ctx.stroke();
  // fill (drains down as training progresses = loss decreases)
  const rLevel = 1 - rP * 0.7;
  ctx.fillStyle = withAlpha(SAGE, 0.5);
  rr(ctx, m1X - meterW / 2 + 4, mY + meterH * (1 - rLevel) + 4, meterW - 8, meterH * rLevel - 8, 6);
  ctx.fill();
  text(ctx, 'reconstruction', m1X, mY + meterH + 40, { size: 28, family: 'mono', weight: 700, color: SAGE, align: 'center' });
  text(ctx, 'keeps dish recognizable', m1X, mY + meterH + 80, { size: 24, family: 'body', weight: 600, color: INK_SOFT, align: 'center' });

  // meter 2: KL divergence
  const kP = easeOut(clamp((p.local - 0.6) / 1.0));
  ctx.strokeStyle = withAlpha(INK_SOFT, 0.3);
  ctx.lineWidth = 3;
  rr(ctx, m2X - meterW / 2, mY, meterW, meterH, 8);
  ctx.stroke();
  const kLevel = 1 - kP * 0.6;
  ctx.fillStyle = withAlpha(CORAL, 0.5);
  rr(ctx, m2X - meterW / 2 + 4, mY + meterH * (1 - kLevel) + 4, meterW - 8, meterH * kLevel - 8, 6);
  ctx.fill();
  text(ctx, 'KL divergence', m2X, mY + meterH + 40, { size: 28, family: 'mono', weight: 700, color: CORAL, align: 'center' });
  text(ctx, 'pulls toward unit Gaussian', m2X, mY + meterH + 80, { size: 24, family: 'body', weight: 600, color: INK_SOFT, align: 'center' });

  // balance scale icon between meters
  const bP = easeOut(clamp((p.local - 1.0) / 0.6));
  if (bP > 0) {
    ctx.globalAlpha = cp * bP;
    const bx = 450;
    const by = mY + meterH / 2;
    // scale beam
    ctx.strokeStyle = withAlpha(INK, 0.5);
    ctx.lineWidth = 4;
    const tilt = Math.sin(t * 2) * 0.05 * (1 - bP);
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(tilt);
    ctx.beginPath(); ctx.moveTo(-80, 0); ctx.lineTo(80, 0); ctx.stroke();
    // pans
    ctx.beginPath(); ctx.arc(-80, 20, 20, 0, Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(80, 20, 20, 0, Math.PI); ctx.stroke();
    ctx.restore();
    // base
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by + 60); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx - 30, by + 60); ctx.lineTo(bx + 30, by + 60); ctx.stroke();
    ctx.globalAlpha = cp;
  }

  ctx.restore();
}

// ── sampling: dice on distribution → new dishes ──
function drawSampling(ctx, t, env) {
  if (!env.is('sampling', 'lock')) return;
  const isLock = env.is('lock');
  const p = env.phase(isLock ? 'lock' : 'sampling');
  const cp = isLock ? 1 : easeOut(clamp(p.local / 0.5));

  drawCard(ctx, CARD_RECT.x, CARD_RECT.y, CARD_RECT.w, CARD_RECT.h, 0.01, { alpha: cp });

  ctx.save();
  ctx.globalAlpha = cp;
  ctx.translate(CARD_RECT.x, CARD_RECT.y);

  if (isLock) {
    text(ctx, 'Continuous + Complete', 90, 80, { size: 48, family: 'display', weight: 800, color: INK });
    text(ctx, 'a useful latent space', 90, 135, { size: 32, family: 'body', weight: 600, color: TERRA, style: 'italic' });

    // smooth continuous curve filling the card
    const gw = 720;
    const gh = 300;
    const gx = 90;
    const gy = 480;
    ctx.strokeStyle = TERRA;
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const nx = i / 120;
      const px = gx + nx * gw;
      const py = gy - gauss(nx, 0.5, 0.2) * gh;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = withAlpha(TERRA, 0.1);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    for (let i = 0; i <= 120; i++) {
      const nx = i / 120;
      ctx.lineTo(gx + nx * gw, gy - gauss(nx, 0.5, 0.2) * gh);
    }
    ctx.lineTo(gx + gw, gy);
    ctx.closePath();
    ctx.fill();

    // sample points scattered under the curve (complete coverage)
    const r = rng(77);
    for (let i = 0; i < 20; i++) {
      const nx = r();
      const px = gx + nx * gw;
      const py = gy - r() * gauss(nx, 0.5, 0.2) * gh * 0.8;
      ctx.fillStyle = withAlpha(CORAL, 0.5);
      ctx.beginPath(); ctx.arc(px, py, 6, 0, TAU); ctx.fill();
    }
  } else {
    text(ctx, 'Sampling New Variations', 90, 80, { size: 44, family: 'display', weight: 800, color: INK });
    text(ctx, 'roll the dice on latent space', 90, 125, { size: 30, family: 'body', weight: 600, color: INK_SOFT, style: 'italic' });

    // distribution curve
    const gw = 660;
    const gh = 180;
    const gx = 120;
    const gy = 380;
    ctx.strokeStyle = withAlpha(INK_SOFT, 0.3);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + gw, gy); ctx.stroke();

    ctx.strokeStyle = TERRA;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const nx = i / 120;
      const px = gx + nx * gw;
      const py = gy - gauss(nx, 0.5, 0.18) * gh;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // dice rolls landing on the curve → sample points → decoded dishes
    const rollP = easeOut(clamp((p.local - 0.3) / 1.5));
    const samples = [0.3, 0.5, 0.7];
    samples.forEach((sx, i) => {
      const sp = clamp(rollP * 3 - i * 0.5);
      if (sp <= 0) return;
      const px = gx + sx * gw;
      const py = gy - gauss(sx, 0.5, 0.18) * gh;

      // sample dot on curve
      ctx.globalAlpha = cp * sp;
      ctx.fillStyle = CORAL;
      ctx.beginPath(); ctx.arc(px, py, 10, 0, TAU); ctx.fill();

      // arrow down to decoded dish
      const dp = clamp((sp - 0.5) * 2);
      if (dp > 0) {
        ctx.strokeStyle = withAlpha(CORAL, 0.5 * dp);
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(px, py + 15); ctx.lineTo(px, py + 80); ctx.stroke();
        ctx.setLineDash([]);

        // decoded dish (small circle with variation)
        const dishY = py + 120;
        const variation = i * 0.3;
        ctx.fillStyle = withAlpha([TERRA, SAGE, CORAL][i], 0.4 * dp);
        ctx.beginPath(); ctx.arc(px, dishY, 30, 0, TAU); ctx.fill();
        ctx.strokeStyle = withAlpha([TERRA, SAGE, CORAL][i], 0.7 * dp);
        ctx.lineWidth = 2;
        ctx.stroke();
        // variation marker
        ctx.fillStyle = withAlpha(INK, 0.5 * dp);
        ctx.beginPath(); ctx.arc(px + Math.cos(variation * TAU) * 15, dishY + Math.sin(variation * TAU) * 15, 6, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = cp;
    });
  }

  ctx.restore();
}

// ── main draw ──
export default defineVideo({
  id: 120,
  backdrop: false,
  draw(ctx, t, env) {
    drawKitchen(ctx, t);
    drawCardBox(ctx, t, env);
    drawPot(ctx, t);
    drawMeasuringCups(ctx, t, env);

    // active card content per beat
    drawHookCard(ctx, t, env);
    drawDeterministic(ctx, t, env);
    drawDistribution(ctx, t, env);
    drawReparam(ctx, t, env);
    drawLoss(ctx, t, env);
    drawSampling(ctx, t, env);

    // ambient dust
    const r = rng(17);
    ctx.save();
    for (let i = 0; i < 25; i++) {
      const x = r() * W;
      const y0 = r() * 900;
      const y = (y0 + t * 5) % 900;
      const a = 0.03 + 0.03 * Math.sin(t * 1.5 + i);
      ctx.fillStyle = `rgba(255,230,200,${a})`;
      ctx.beginPath();
      ctx.arc(x + Math.sin(t * 0.3 + i) * 15, y + 80, 1 + r() * 1.5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    vignette(ctx, 0.5);
    grain(ctx, t, 0.02);
  },
});
