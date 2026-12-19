// Q121 · "Every painting in this room is fake" — art-forger (GAN).
// A 1920s film-noir detective office. Venetian blind shadows rake across the wall.
// An easel holds a painting that emerges from noise (the generator). A detective's
// magnifying glass scans it (the discriminator). REAL/FAKE stamps slam down.
// Training rounds show the painting sharpening as the detective sharpens.
// Monochrome with a single crimson accent. Smoke, grain, hard shadows.
import { defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng, rr, text, setFont, vignette, grain, glow, withAlpha, mix } from '../lib/kit.js';

const TAU = Math.PI * 2;

// ── palette: monochrome noir + single crimson accent ──
const BG = '#08080A';
const WALL_DK = '#0E0E12';
const WALL_MID = '#16161C';
const SHADOW = 'rgba(0,0,0,0.55)';
const LIGHT = 'rgba(230,230,240,0.08)';
const SMOKE = 0.04;
const INK = '#E8E8F0';
const DIM = '#6A6A78';
const FAINT = '#3A3A48';
const CRIMSON = '#C41E3A';
const CRIMSON_BR = '#E83A4A';
const PAPER = '#D8D8E0';
const EASEL_WOOD = '#1A1410';

// ── layout ──
const EASEL = { x: 340, y: 380, w: 400, h: 340 };
const PAINTING = { x: 370, y: 410, w: 340, h: 280 };
const DESK_Y = 850;
const STAMP_Y = 1000;

// ── deterministic noise field for the "painting" ──
function noiseVal(x, y, seed) {
  const r = rng(seed + Math.floor(x * 13.7) * 31 + Math.floor(y * 7.3) * 17);
  return r();
}

// ── draw the painting on the easel ──
// quality 0..1: 0 = pure noise, 1 = clear image
function drawPainting(ctx, t, env, quality, { highlight = false } = {}) {
  const { x, y, w, h } = PAINTING;

  ctx.save();
  // painting canvas
  ctx.fillStyle = '#1C1C22';
  ctx.fillRect(x, y, w, h);

  // clip to painting area
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // the "image" — a simple landscape that emerges from noise
  // sky gradient
  const skyG = ctx.createLinearGradient(0, y, 0, y + h * 0.6);
  skyG.addColorStop(0, mix('#1C1C22', '#3A3A4A', quality));
  skyG.addColorStop(1, mix('#1C1C22', '#5A4A3A', quality));
  ctx.fillStyle = skyG;
  ctx.fillRect(x, y, w, h * 0.6);

  // ground
  ctx.fillStyle = mix('#1C1C22', '#2A2018', quality);
  ctx.fillRect(x, y + h * 0.6, w, h * 0.4);

  // a tree silhouette (emerges with quality)
  if (quality > 0.3) {
    const tq = (quality - 0.3) / 0.7;
    ctx.fillStyle = mix('#1C1C22', '#0A0A0C', tq);
    // trunk
    ctx.fillRect(x + w * 0.3, y + h * 0.35, w * 0.04, h * 0.3);
    // canopy
    ctx.beginPath();
    ctx.arc(x + w * 0.32, y + h * 0.3, w * 0.12 * tq, 0, TAU);
    ctx.fill();
  }

  // a moon/sun (emerges with quality)
  if (quality > 0.5) {
    const mq = (quality - 0.5) / 0.5;
    ctx.fillStyle = withAlpha(PAPER, 0.6 * mq);
    ctx.beginPath();
    ctx.arc(x + w * 0.75, y + h * 0.2, w * 0.06 * mq, 0, TAU);
    ctx.fill();
  }

  // noise overlay — decreases as quality increases
  const noiseAmt = 1 - quality;
  if (noiseAmt > 0.01) {
    const r = rng(Math.floor(t * 8) + 42);
    const cell = 8;
    for (let nx = 0; nx < w; nx += cell) {
      for (let ny = 0; ny < h; ny += cell) {
        const v = r();
        if (v < noiseAmt * 0.5) {
          const gray = Math.floor(v * 255);
          ctx.fillStyle = `rgba(${gray},${gray},${gray + 10},${noiseAmt * 0.6})`;
          ctx.fillRect(x + nx, y + ny, cell, cell);
        }
      }
    }
  }

  // brushstroke texture (emerges with quality)
  if (quality > 0.6) {
    const bq = (quality - 0.6) / 0.4;
    ctx.strokeStyle = withAlpha(PAPER, 0.04 * bq);
    ctx.lineWidth = 2;
    const r = rng(99);
    for (let i = 0; i < 30; i++) {
      const bx = x + r() * w;
      const by = y + r() * h;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + 20, by + (r() - 0.5) * 10, bx + 40, by + (r() - 0.5) * 6);
      ctx.stroke();
    }
  }

  ctx.restore();

  // canvas edge
  ctx.strokeStyle = '#2A2A32';
  ctx.lineWidth = 4;
  ctx.strokeRect(x, y, w, h);

  // highlight glow
  if (highlight) {
    ctx.save();
    ctx.shadowColor = CRIMSON;
    ctx.shadowBlur = 30;
    ctx.strokeStyle = withAlpha(CRIMSON, 0.6);
    ctx.lineWidth = 3;
    ctx.strokeRect(x - 4, y - 4, w + 8, h + 8);
    ctx.restore();
  }
}

// ── draw the easel ──
function drawEasel(ctx, t) {
  const { x, y, w, h } = EASEL;

  // easel legs (A-frame)
  ctx.strokeStyle = EASEL_WOOD;
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  // left leg
  ctx.beginPath();
  ctx.moveTo(x + 40, y + h + 120);
  ctx.lineTo(x + w / 2 - 20, y - 20);
  ctx.stroke();
  // right leg
  ctx.beginPath();
  ctx.moveTo(x + w - 40, y + h + 120);
  ctx.lineTo(x + w / 2 + 20, y - 20);
  ctx.stroke();
  // cross bar
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(x + 60, y + h + 40);
  ctx.lineTo(x + w - 60, y + h + 40);
  ctx.stroke();
  // top clamp
  ctx.fillStyle = EASEL_WOOD;
  rr(ctx, x + w / 2 - 30, y - 30, 60, 20, 4);
  ctx.fill();

  ctx.strokeStyle = 'rgba(200,180,150,0.06)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 40, y + h + 120);
  ctx.lineTo(x + w / 2 - 20, y - 20);
  ctx.stroke();
}

// ── venetian blind shadows on the wall ──
function drawBlinds(ctx, t) {
  ctx.save();
  // light source from upper right
  const lx = W * 0.85;
  const ly = -100;

  // diagonal light beams through blinds
  ctx.fillStyle = LIGHT;
  const slatH = 36;
  const gapH = 24;
  const angle = 0.35;

  ctx.save();
  ctx.translate(lx, ly);
  ctx.rotate(angle);
  for (let i = -20; i < 40; i++) {
    const sy = i * (slatH + gapH);
    // light band
    ctx.fillStyle = `rgba(230,230,240,${0.03 + 0.02 * Math.sin(t * 0.5 + i * 0.3)})`;
    ctx.fillRect(-W * 2, sy, W * 4, slatH);
  }
  ctx.restore();

  // dark slat shadows
  ctx.save();
  ctx.translate(lx, ly);
  ctx.rotate(angle);
  for (let i = -20; i < 40; i++) {
    const sy = i * (slatH + gapH) + slatH;
    ctx.fillStyle = SHADOW;
    ctx.fillRect(-W * 2, sy, W * 4, gapH);
  }
  ctx.restore();

  ctx.restore();
}

// ── smoke drifting ──
function drawSmoke(ctx, t) {
  const r = rng(55);
  ctx.save();
  for (let i = 0; i < 8; i++) {
    const x0 = r() * W;
    const y0 = 200 + r() * 400;
    const speed = 8 + r() * 12;
    const drift = Math.sin(t * 0.3 + i) * 40;
    const y = y0 - ((t * speed) % 400);
    const x = x0 + drift;
    const size = 60 + r() * 80;
    const a = SMOKE * (0.5 + 0.5 * Math.sin(t * 0.8 + i * 2));
    if (a <= 0 || y < 100) continue;
    const sg = ctx.createRadialGradient(x, y, 0, x, y, size);
    sg.addColorStop(0, `rgba(200,200,215,${a})`);
    sg.addColorStop(1, 'rgba(200,200,215,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// ── noise vector z visualization ──
function drawNoiseVector(ctx, t, env) {
  if (!env.is('noise', 'generator')) return;
  const p = env.phase(env.is('noise') ? 'noise' : 'generator');
  const vp = easeOut(clamp(p.local / 0.6));
  if (vp <= 0) return;

  const nx = 120;
  const ny = 780;
  const nw = 200;
  const nh = 60;

  ctx.save();
  ctx.globalAlpha = vp;

  // label
  text(ctx, 'noise z', nx + nw / 2, ny - 16, { size: 28, family: 'mono', weight: 700, color: withAlpha(DIM, 0.9), align: 'center', letterSpacing: 4 });

  // static box
  ctx.fillStyle = '#0E0E12';
  rr(ctx, nx, ny, nw, nh, 6);
  ctx.fill();
  ctx.strokeStyle = withAlpha(DIM, 0.4);
  ctx.lineWidth = 2;
  ctx.stroke();

  // static noise inside
  ctx.save();
  rr(ctx, nx, ny, nw, nh, 6);
  ctx.clip();
  const r = rng(Math.floor(t * 12) + 7);
  const cell = 6;
  for (let sx = 0; sx < nw; sx += cell) {
    for (let sy = 0; sy < nh; sy += cell) {
      const v = r();
      const gray = Math.floor(v * 200 + 30);
      ctx.fillStyle = `rgba(${gray},${gray},${gray + 15},0.7)`;
      ctx.fillRect(nx + sx, ny + sy, cell, cell);
    }
  }
  ctx.restore();

  ctx.restore();
}

// ── generator pipeline arrow: noise → painting ──
function drawGeneratorArrow(ctx, t, env) {
  if (!env.reached('generator')) return;
  const p = env.reached('discriminator') ? 1 : easeOut(clamp(env.phase('generator').local / 1.0));

  const x0 = 320;  // right edge of noise box
  const y0 = 810;
  const x1 = PAINTING.x - 20;
  const y1 = PAINTING.y + PAINTING.h / 2;

  ctx.save();
  ctx.strokeStyle = withAlpha(CRIMSON, 0.5 * p);
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2, y0 - 80, lerp(x0, x1, p), lerp(y0, y1, p));
  ctx.stroke();
  ctx.setLineDash([]);

  // label
  if (p > 0.5) {
    text(ctx, 'G', (x0 + x1) / 2 - 20, (y0 + y1) / 2 - 60, { size: 36, family: 'display', weight: 800, color: withAlpha(CRIMSON, (p - 0.5) * 2), align: 'center' });
  }
  ctx.restore();
}

// ── detective's magnifying glass ──
function drawMagnifier(ctx, t, env) {
  if (!env.reached('discriminator')) return;

  // magnifier position — scans across the painting
  const scanP = env.is('discriminator')
    ? easeInOut(clamp(env.phase('discriminator').local / 2.0))
    : env.is('round-one')
      ? 0.3
      : env.is('round-two')
        ? 0.7
        : 0.5;

  const mx = lerp(PAINTING.x + 40, PAINTING.x + PAINTING.w - 40, scanP);
  const my = PAINTING.y + PAINTING.h * 0.4 + Math.sin(t * 1.5) * 20;
  const mr = 70;

  ctx.save();

  // magnifier lens
  ctx.fillStyle = 'rgba(200,210,230,0.06)';
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, TAU);
  ctx.fill();

  // lens rim
  ctx.strokeStyle = '#3A3A48';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(230,230,240,0.15)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(mx, my, mr - 4, 0, TAU);
  ctx.stroke();

  // lens glare
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.beginPath();
  ctx.arc(mx - mr * 0.3, my - mr * 0.3, mr * 0.3, 0, TAU);
  ctx.fill();

  // handle
  ctx.strokeStyle = '#1A1A20';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(mx + mr * 0.7, my + mr * 0.7);
  ctx.lineTo(mx + mr * 1.3, my + mr * 1.3);
  ctx.stroke();

  // zoomed detail inside lens (brushstrokes)
  ctx.save();
  ctx.beginPath();
  ctx.arc(mx, my, mr - 6, 0, TAU);
  ctx.clip();
  // magnified brushstroke pattern
  ctx.strokeStyle = withAlpha(PAPER, 0.15);
  ctx.lineWidth = 3;
  const r = rng(42);
  for (let i = 0; i < 8; i++) {
    const bx = mx - mr + r() * mr * 2;
    const by = my - mr + r() * mr * 2;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + 15, by + (r() - 0.5) * 8, bx + 30, by + (r() - 0.5) * 4);
    ctx.stroke();
  }
  ctx.restore();

  // "D" label
  text(ctx, 'D', mx + mr + 30, my - mr - 10, { size: 36, family: 'display', weight: 800, color: withAlpha(INK, 0.7), align: 'center' });

  ctx.restore();
}

// ── REAL / FAKE stamp ──
function drawStamp(ctx, t, env, label, color, slamP) {
  if (slamP <= 0) return;

  const cx = W / 2;
  const cy = STAMP_Y;
  const scale = easeOutBack(clamp(slamP * 1.5));
  const rot = -0.08;
  const alpha = clamp(slamP * 2);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  // stamp border
  ctx.strokeStyle = color;
  ctx.lineWidth = 8;
  rr(ctx, -200, -60, 400, 120, 12);
  ctx.stroke();
  ctx.lineWidth = 3;
  rr(ctx, -190, -50, 380, 100, 8);
  ctx.stroke();

  // stamp text
  text(ctx, label, 0, 20, { size: 72, family: 'display', weight: 800, color, align: 'center', letterSpacing: 8 });

  ctx.restore();

  // impact lines
  if (slamP > 0.3 && slamP < 0.8) {
    const ip = (slamP - 0.3) / 0.5;
    ctx.save();
    ctx.globalAlpha = (1 - ip) * 0.6;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const r0 = 220 + ip * 40;
      const r1 = 260 + ip * 60;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.4);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.4);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ── forger silhouette (left) ──
function drawForger(ctx, t, env) {
  const x = 160;
  const baseY = 780;
  const bob = Math.sin(t * 0.9) * 2;

  ctx.save();
  ctx.translate(x, baseY + bob);
  ctx.fillStyle = '#0A0A0C';

  // body — slim, elegant, holding a brush
  ctx.beginPath();
  ctx.moveTo(-30, 0);
  ctx.quadraticCurveTo(-40, -120, -20, -180);
  ctx.lineTo(20, -180);
  ctx.quadraticCurveTo(40, -120, 30, 0);
  ctx.closePath();
  ctx.fill();

  // head with fedora
  ctx.beginPath();
  ctx.arc(0, -210, 24, 0, TAU);
  ctx.fill();
  // fedora brim
  ctx.fillStyle = '#0E0E12';
  ctx.beginPath();
  ctx.ellipse(0, -225, 40, 8, 0, 0, TAU);
  ctx.fill();
  // fedora crown
  rr(ctx, -20, -260, 40, 40, 6);
  ctx.fill();

  // arm holding brush toward easel
  const armSwing = Math.sin(t * 1.8) * 0.08;
  ctx.save();
  ctx.translate(20, -150);
  ctx.rotate(-0.5 + armSwing);
  ctx.strokeStyle = '#0A0A0C';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(60, -20);
  ctx.stroke();
  // brush
  ctx.strokeStyle = '#3A2A1A';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(60, -20);
  ctx.lineTo(90, -30);
  ctx.stroke();
  // brush tip (crimson paint)
  ctx.fillStyle = withAlpha(CRIMSON, 0.7);
  ctx.beginPath();
  ctx.arc(92, -31, 5, 0, TAU);
  ctx.fill();
  ctx.restore();

  // rim light
  ctx.strokeStyle = 'rgba(200,200,220,0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, -180);
  ctx.quadraticCurveTo(40, -120, 30, 0);
  ctx.stroke();

  ctx.restore();
}

// ── detective silhouette (right) ──
function drawDetective(ctx, t, env) {
  const x = 920;
  const baseY = 780;
  const bob = Math.sin(t * 0.7 + 1) * 2;

  ctx.save();
  ctx.translate(x, baseY + bob);
  ctx.fillStyle = '#0A0A0C';

  // body — broad shoulders, trench coat
  ctx.beginPath();
  ctx.moveTo(-45, 0);
  ctx.quadraticCurveTo(-55, -120, -30, -180);
  ctx.lineTo(30, -180);
  ctx.quadraticCurveTo(55, -120, 45, 0);
  ctx.closePath();
  ctx.fill();

  // head with fedora
  ctx.beginPath();
  ctx.arc(0, -210, 26, 0, TAU);
  ctx.fill();
  // fedora brim
  ctx.fillStyle = '#0E0E12';
  ctx.beginPath();
  ctx.ellipse(0, -228, 44, 9, 0, 0, TAU);
  ctx.fill();
  // fedora crown
  rr(ctx, -22, -265, 44, 42, 6);
  ctx.fill();
  // hat band
  ctx.fillStyle = '#1A1A20';
  ctx.fillRect(-22, -235, 44, 6);

  // trench coat collar
  ctx.fillStyle = '#0E0E12';
  ctx.beginPath();
  ctx.moveTo(-30, -180);
  ctx.lineTo(0, -160);
  ctx.lineTo(30, -180);
  ctx.lineTo(20, -140);
  ctx.lineTo(-20, -140);
  ctx.closePath();
  ctx.fill();

  // rim light
  ctx.strokeStyle = 'rgba(200,200,220,0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-30, -180);
  ctx.quadraticCurveTo(-55, -120, -45, 0);
  ctx.stroke();

  ctx.restore();
}

// ── desk with case files ──
function drawDesk(ctx, t) {
  const y = DESK_Y;

  // desk surface
  const dg = ctx.createLinearGradient(0, y, 0, y + 60);
  dg.addColorStop(0, '#1A1410');
  dg.addColorStop(1, '#0E0A08');
  ctx.fillStyle = dg;
  ctx.fillRect(0, y, W, 60);
  ctx.fillStyle = 'rgba(200,180,150,0.04)';
  ctx.fillRect(0, y, W, 2);

  // case files (stacked papers)
  ctx.save();
  ctx.translate(140, y - 10);
  ctx.rotate(-0.05);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = withAlpha(PAPER, 0.15 - i * 0.03);
    rr(ctx, i * 4, -i * 4, 120, 80, 4);
    ctx.fill();
    ctx.strokeStyle = withAlpha(DIM, 0.2);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // "CASE FILE" text on top paper
  text(ctx, 'CASE FILE', 60, 30, { size: 20, family: 'mono', weight: 700, color: withAlpha(DIM, 0.5), align: 'center', letterSpacing: 2 });
  ctx.restore();

  // desk lamp glow (right side)
  const lg = ctx.createRadialGradient(900, y - 40, 10, 900, y + 20, 200);
  lg.addColorStop(0, 'rgba(255,220,150,0.06)');
  lg.addColorStop(1, 'rgba(255,220,150,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(700, y - 200, 400, 300);
}

// ── training round indicator ──
function drawRoundIndicator(ctx, t, env) {
  if (!env.is('round-one', 'round-two')) return;

  const isR2 = env.is('round-two');
  const p = env.phase(isR2 ? 'round-two' : 'round-one');
  const rp = easeOut(clamp(p.local / 0.5));

  const cx = W / 2;
  const cy = 200;

  ctx.save();
  ctx.globalAlpha = rp;

  text(ctx, isR2 ? 'ROUND 2' : 'ROUND 1', cx, cy, { size: 48, family: 'display', weight: 800, color: withAlpha(INK, 0.8), align: 'center', letterSpacing: 12 });

  // training progress bars
  const barY = cy + 40;
  const barW = 300;

  // forger skill bar
  const fSkill = isR2 ? 0.7 : 0.2;
  text(ctx, 'forger', cx - barW / 2 - 20, barY + 8, { size: 24, family: 'mono', weight: 700, color: withAlpha(CRIMSON, 0.8), align: 'right' });
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  rr(ctx, cx - barW / 2, barY, barW / 2 - 10, 16, 4);
  ctx.fill();
  ctx.fillStyle = withAlpha(CRIMSON, 0.6);
  rr(ctx, cx - barW / 2, barY, (barW / 2 - 10) * fSkill * rp, 16, 4);
  ctx.fill();

  // detective skill bar
  const dSkill = isR2 ? 0.8 : 0.9;
  text(ctx, 'detective', cx + barW / 2 + 20, barY + 8, { size: 24, family: 'mono', weight: 700, color: withAlpha(INK, 0.6), align: 'left' });
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  rr(ctx, cx + 10, barY, barW / 2 - 10, 16, 4);
  ctx.fill();
  ctx.fillStyle = withAlpha(INK, 0.4);
  rr(ctx, cx + 10, barY, (barW / 2 - 10) * dSkill * rp, 16, 4);
  ctx.fill();

  ctx.restore();
}

// ── feedback loop arrow (detective → forger) ──
function drawFeedbackLoop(ctx, t, env) {
  if (!env.is('feedback')) return;
  const p = env.phase('feedback');
  const fp = easeInOut(clamp(p.local / 1.2));
  if (fp <= 0) return;

  // curved arrow from detective (right) back to forger (left)
  const x0 = 880;
  const y0 = 700;
  const x1 = 200;
  const y1 = 700;
  const midY = 580;

  ctx.save();
  ctx.strokeStyle = withAlpha(CRIMSON, 0.6);
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -t * 30;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(W / 2, midY - 40, lerp(x0, x1, fp), lerp(y0, y1, fp));
  ctx.stroke();
  ctx.setLineDash([]);

  // arrowhead
  if (fp >= 1) {
    ctx.fillStyle = withAlpha(CRIMSON, 0.8);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 + 20, y1 - 10);
    ctx.lineTo(x1 + 20, y1 + 10);
    ctx.closePath();
    ctx.fill();
  }

  // label
  if (fp > 0.3) {
    text(ctx, 'only feedback', W / 2, midY - 60, { size: 28, family: 'mono', weight: 700, color: withAlpha(CRIMSON, (fp - 0.3) / 0.7), align: 'center', letterSpacing: 4 });
  }

  ctx.restore();
}

// ── instability visualization ──
function drawInstability(ctx, t, env) {
  if (!env.is('instability')) return;
  const p = env.phase('instability');
  const ip = easeOut(clamp(p.local / 0.8));
  if (ip <= 0) return;

  const cx = W / 2;
  const cy = 950;

  ctx.save();
  ctx.globalAlpha = ip;

  // two opposing spirals
  ctx.strokeStyle = withAlpha(CRIMSON, 0.4);
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 60 * ip; i++) {
    const a = i * 0.2 + t * 2;
    const r = 10 + i * 1.5;
    const x = cx - 100 + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r * 0.5;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.strokeStyle = withAlpha(INK, 0.3);
  ctx.beginPath();
  for (let i = 0; i < 60 * ip; i++) {
    const a = -i * 0.2 - t * 2;
    const r = 10 + i * 1.5;
    const x = cx + 100 + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r * 0.5;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  text(ctx, 'unstable', cx, cy + 80, { size: 32, family: 'mono', weight: 700, color: withAlpha(CRIMSON, 0.7), align: 'center', letterSpacing: 6 });

  ctx.restore();
}

// ── context: discriminative vs generative ──
function drawContext(ctx, t, env) {
  if (!env.is('context')) return;
  const p = env.phase('context');
  const cp = easeOut(clamp(p.local / 0.6));
  if (cp <= 0) return;

  const cx = W / 2;
  const cy = 950;

  ctx.save();
  ctx.globalAlpha = cp;

  // two panels
  const pw = 380;
  const ph = 120;

  // discriminative (left)
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  rr(ctx, cx - pw - 20, cy - ph / 2, pw, ph, 12);
  ctx.fill();
  ctx.strokeStyle = withAlpha(DIM, 0.3);
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'discriminative', cx - pw / 2 - 20, cy - 20, { size: 28, family: 'mono', weight: 700, color: withAlpha(INK, 0.7), align: 'center' });
  text(ctx, 'input → label', cx - pw / 2 - 20, cy + 20, { size: 24, family: 'mono', color: withAlpha(DIM, 0.8), align: 'center' });

  // generative (right)
  ctx.fillStyle = withAlpha(CRIMSON, 0.04);
  rr(ctx, cx + 20, cy - ph / 2, pw, ph, 12);
  ctx.fill();
  ctx.strokeStyle = withAlpha(CRIMSON, 0.4);
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'generative', cx + pw / 2 + 20, cy - 20, { size: 28, family: 'mono', weight: 700, color: withAlpha(CRIMSON, 0.8), align: 'center' });
  text(ctx, 'models the data itself', cx + pw / 2 + 20, cy + 20, { size: 24, family: 'mono', color: withAlpha(CRIMSON, 0.6), align: 'center' });

  ctx.restore();
}

// ── background ──
function drawBackground(ctx, t) {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);

  // wall gradient
  const wg = ctx.createLinearGradient(0, 0, 0, 900);
  wg.addColorStop(0, WALL_DK);
  wg.addColorStop(0.5, WALL_MID);
  wg.addColorStop(1, BG);
  ctx.fillStyle = wg;
  ctx.fillRect(0, 0, W, 900);

  // floor
  ctx.fillStyle = '#060608';
  ctx.fillRect(0, 1150, W, H - 1150);
}

// ── hook overlay ──
function drawHook(ctx, t, env) {
  if (!env.is('hook')) return;
  const p = env.phase('hook');
  const tp = easeOut(clamp(p.local / 0.5));
  const outP = 1 - easeInOut(clamp((p.local - p.dur * 0.75) / (p.dur * 0.25)));

  ctx.save();
  ctx.globalAlpha = tp * outP;
  ctx.fillStyle = 'rgba(5,5,8,0.85)';
  rr(ctx, 60, 950, W - 120, 160, 16);
  ctx.fill();
  text(ctx, 'Every painting is fake.', W / 2, 1020, { size: 52, family: 'display', weight: 800, color: INK, align: 'center' });
  text(ctx, 'Every single one.', W / 2, 1085, { size: 52, family: 'display', weight: 800, color: CRIMSON, align: 'center' });
  ctx.restore();
}

// ── lock overlay ──
function drawLock(ctx, t, env) {
  if (!env.is('lock')) return;
  const p = env.phase('lock');
  const tp = easeOut(clamp(p.local / 0.6));

  ctx.save();
  ctx.globalAlpha = tp;
  ctx.fillStyle = 'rgba(5,5,8,0.88)';
  rr(ctx, 60, 920, W - 120, 200, 20);
  ctx.fill();
  ctx.strokeStyle = withAlpha(CRIMSON, 0.3);
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'One creates from noise.', W / 2, 990, { size: 44, family: 'display', weight: 800, color: INK, align: 'center' });
  text(ctx, 'One judges.', W / 2, 1050, { size: 44, family: 'display', weight: 800, color: INK, align: 'center' });
  text(ctx, 'Neither wins. Both improve.', W / 2, 1110, { size: 44, family: 'display', weight: 800, color: CRIMSON, align: 'center' });
  ctx.restore();
}

// ── main draw ──
export default defineVideo({
  id: 121,
  backdrop: false,
  draw(ctx, t, env) {
    drawBackground(ctx, t);
    drawBlinds(ctx, t);
    drawSmoke(ctx, t);

    // determine painting quality based on beat
    let quality = 0.1;
    if (env.reached('generator')) quality = 0.2;
    if (env.reached('discriminator')) quality = 0.25;
    if (env.reached('round-one')) quality = 0.15;
    if (env.reached('round-two')) {
      const rp = env.phase('round-two').p;
      quality = lerp(0.15, 0.85, easeInOut(rp));
    }
    if (env.reached('feedback')) quality = 0.85;
    if (env.reached('context')) quality = 0.9;
    if (env.reached('instability')) quality = 0.9;
    if (env.reached('lock')) quality = 0.95;

    drawEasel(ctx, t);
    drawPainting(ctx, t, env, quality, { highlight: env.is('round-two') });
    drawForger(ctx, t, env);
    drawDetective(ctx, t, env);
    drawDesk(ctx, t);
    drawNoiseVector(ctx, t, env);
    drawGeneratorArrow(ctx, t, env);
    drawMagnifier(ctx, t, env);
    drawRoundIndicator(ctx, t, env);
    drawFeedbackLoop(ctx, t, env);
    drawContext(ctx, t, env);
    drawInstability(ctx, t, env);

    // stamps
    if (env.is('round-one')) {
      const sp = clamp((env.phase('round-one').local - 1.0) / 0.4);
      drawStamp(ctx, t, env, 'FAKE', CRIMSON, sp);
    }
    if (env.is('round-two')) {
      const sp = clamp((env.phase('round-two').local - 2.0) / 0.4);
      drawStamp(ctx, t, env, 'FAKE?', CRIMSON_BR, sp * 0.7);
    }

    drawHook(ctx, t, env);
    drawLock(ctx, t, env);

    // heavy film grain for noir
    grain(ctx, t, 0.05);
    vignette(ctx, 0.7);
  },
});
