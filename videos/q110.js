// Q110 · "One pass, two thousand answers" — format: assembly-line.
// A warm sepia factory floor. The OLD line (left): Selective Search hopper, workers hand-carrying
// warped region crops to separate AlexNet machines, a pass counter racing to 2000, sprawl everywhere.
// Then a riveted steel divider slams down and the NEW line (right) slides in: one shared conveyor,
// one VGG-16 pass, proposals projected onto one feature map, RoI pooling stamps, two heads.
// All reveals key off env cues; ambient motion (belts, streams, gears) runs off t.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  rr, text, glow, vignette, grain, withAlpha, mix,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
// sepia (old line) vs steel blue (new line)
const SEP_L = '#E8CFA3', SEP_M = '#B08D5F', SEP_D = '#5E4630', CREAM = '#F5EBD8';
const STL_L = '#9CC3E0', STL_M = '#4E7396', STL_D = '#16283A', ICE = '#E3F0FA';
const RED = '#C4452F';
const AMBER = '#FFC23D';
const MONO = 'mono';

// ── deterministic props ──
const R = rng(110);
const SQ = Array.from({ length: 20 }, (_, i) => ({
  off: R() * 6,
  mach: i % 4, // 0,1 = left machines; 2,3 = sprawl machines
  asp: 0.55 + R() * 1.1,
  hue: R(),
  spin: R() * TAU,
}));
const HEAP = Array.from({ length: 34 }, (_, i) => ({
  x: 600 + R() * 380,
  y: 950 + R() * 170,
  s: 26 + R() * 22,
  rot: (R() - 0.5) * 0.8,
  hue: R(),
  at: R(), // appear threshold 0..1
}));
const TRAY = Array.from({ length: 12 }, (_, i) => ({
  x: 96 + (i % 4) * 108 + R() * 14,
  y: 975 + Math.floor(i / 4) * 52 + R() * 8,
  hue: R(),
  at: i / 12,
}));
const TRAY_COLS = [AMBER, '#2EE6C8', '#FF4F8B', '#5CD6FF'];
const MAPC = Array.from({ length: 24 }, (_, i) => {
  const k = R();
  if (k > 0.88) return mix(STL_M, AMBER, 0.55);
  if (k > 0.74) return mix(STL_M, '#2EE6C8', 0.5);
  return mix(STL_D, STL_L, 0.18 + 0.62 * R());
});
const PROPS = [
  { c: 0.4, r: 0.3, w: 2.3, h: 1.7 },
  { c: 3.1, r: 0.9, w: 1.5, h: 2.3 },
  { c: 1.3, r: 2.1, w: 2.7, h: 1.3 },
  { c: 4.2, r: 2.5, w: 1.3, h: 1.2 },
];

// feature map geometry (right panel)
const MX = 575, MY = 700, MC = 6, MR = 4, MCW = 60, MCH = 46, MGAP = 6;
const cellX = (c) => MX + c * (MCW + MGAP);
const cellY = (r) => MY + r * (MCH + MGAP);
const propRect = (p) => ({
  x: cellX(p.c), y: cellY(p.r),
  w: p.w * (MCW + MGAP) - MGAP, h: p.h * (MCH + MGAP) - MGAP,
});

// ── small helpers ──
function pillBox(ctx, x, y, w, h, fill, stroke, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.restore();
}
function tagText(ctx, str, x, y, col, size = 36, align = 'left', alpha = 1, weight = 700) {
  text(ctx, str, x, y, { size, weight, family: MONO, color: col, align, alpha, letterSpacing: 1 });
}
function regionSquare(ctx, x, y, s, asp, hue, alpha = 1, rot = 0) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  const w = s * asp, h = s / asp;
  const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  g.addColorStop(0, mix(SEP_D, SEP_L, 0.25 + hue * 0.5));
  g.addColorStop(1, mix(SEP_D, SEP_M, 0.3 + hue * 0.4));
  rr(ctx, -w / 2, -h / 2, w, h, 5);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = withAlpha(CREAM, 0.5);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}
function worker(ctx, x, y, col, carry) {
  // y = feet
  ctx.save();
  ctx.fillStyle = col;
  rr(ctx, x - 13, y - 48, 26, 36, 10);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y - 60, 12, 0, TAU);
  ctx.fill();
  ctx.fillRect(x - 10, y - 14, 7, 14);
  ctx.fillRect(x + 3, y - 14, 7, 14);
  ctx.restore();
  if (carry) carry(x, y - 92);
}
function machine(ctx, x, y, w, h, o) {
  const { col = SEP_M, flash = 0, label = 'ALEXNET', pass = '', scoreP = 0 } = o;
  ctx.save();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, mix('#1A120C', col, 0.14));
  g.addColorStop(1, '#0D0906');
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = withAlpha(col, 0.75);
  ctx.lineWidth = 3;
  ctx.stroke();
  // vent slats
  ctx.strokeStyle = withAlpha(col, 0.3);
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 18, y + 16 + i * 9);
    ctx.lineTo(x + 74, y + 16 + i * 9);
    ctx.stroke();
  }
  // input port
  ctx.fillStyle = withAlpha(col, 0.9);
  rr(ctx, x - 8, y + h / 2 - 16, 14, 32, 5);
  ctx.fill();
  tagText(ctx, label, x + 92, y + 44, withAlpha(CREAM, 0.92), 36);
  if (pass) tagText(ctx, pass, x + w - 18, y + 44, withAlpha(col, 0.95), 36, 'right');
  // score strip (SVM + box regression) during the score beat
  if (scoreP > 0) {
    ctx.save();
    ctx.globalAlpha *= scoreP;
    rr(ctx, x + 14, y + h - 52, w - 28, 40, 8);
    ctx.fillStyle = withAlpha(col, 0.12);
    ctx.fill();
    tagText(ctx, 'SVM', x + 26, y + h - 24, col, 36);
    // refined box nudging tighter
    const k = easeOut(scoreP);
    const bx = x + w - 130, by = y + h - 46;
    ctx.strokeStyle = withAlpha(AMBER, 0.55);
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.strokeRect(bx - 6 * (1 - k), by - 4 * (1 - k), 78 + 12 * (1 - k), 30 + 8 * (1 - k));
    ctx.setLineDash([]);
    ctx.strokeStyle = withAlpha(AMBER, 0.95);
    ctx.strokeRect(bx + 10, by + 4, 44, 18);
    ctx.restore();
  }
  if (flash > 0) {
    // no shadowBlur here: the validator renderer saturates translucent fills with shadows
    ctx.save();
    ctx.globalAlpha *= flash;
    rr(ctx, x, y, w, h, 14);
    ctx.fillStyle = withAlpha(col, 0.13);
    ctx.fill();
    ctx.strokeStyle = withAlpha(col, 0.95);
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
function gear(ctx, x, y, r, rot, col) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = col;
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i / 8) * TAU);
    rr(ctx, -r * 0.16, -r - r * 0.28, r * 0.32, r * 0.34, 3);
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.82, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#0D0906';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.34, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ── background ──
function drawBg(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#100B07');
  g.addColorStop(0.55, '#0B0806');
  g.addColorStop(0.62, '#080605');
  g.addColorStop(1, '#040302');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // back-wall window, warm sepia
  const wg = ctx.createLinearGradient(0, 140, 0, 280);
  wg.addColorStop(0, withAlpha(SEP_M, 0.4));
  wg.addColorStop(1, withAlpha(SEP_M, 0.05));
  ctx.fillStyle = wg;
  ctx.fillRect(70, 140, 120, 140);
  ctx.strokeStyle = withAlpha(SEP_M, 0.35);
  ctx.lineWidth = 3;
  ctx.strokeRect(70, 140, 120, 140);
  ctx.beginPath();
  ctx.moveTo(130, 140);
  ctx.lineTo(130, 280);
  ctx.moveTo(70, 210);
  ctx.lineTo(190, 210);
  ctx.stroke();
  // floor line + dark below (caption band stays calm)
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(0, 1148, W, 3);
  const fg = ctx.createLinearGradient(0, 1151, 0, H);
  fg.addColorStop(0, '#0A0705');
  fg.addColorStop(1, '#030202');
  ctx.fillStyle = fg;
  ctx.fillRect(0, 1151, W, H - 1151);
}

// ── OLD line (left panel, always x 64..516) + pre-split sprawl (x 560..1016) ──
const MACH = [
  { x: 100, y: 620, w: 380, h: 120, port: [100, 680] },
  { x: 100, y: 800, w: 380, h: 120, port: [100, 860] },
  { x: 600, y: 620, w: 380, h: 120, port: [600, 680] },
  { x: 600, y: 800, w: 380, h: 120, port: [600, 860] },
];

function squareState(sq, t, warpP) {
  // 6s loop: fall, carry, absorb
  const local = ((t + sq.off) % 6) / 6;
  const m = MACH[sq.mach];
  const asp = lerp(sq.asp, 1, warpP);
  if (local < 0.12) {
    const k = local / 0.12;
    return { x: 290, y: lerp(516, 562, k), s: 30, asp, alpha: 1, mode: 'fall', m };
  }
  if (local < 0.8) {
    const k = (local - 0.12) / 0.68;
    const e = easeInOut(k);
    // quadratic path hopper mouth -> machine port
    const x0 = 290, y0 = 562, x1 = m.port[0] - 26, y1 = m.port[1];
    const cx = (x0 + x1) / 2, cy = Math.min(y0, y1) - 90;
    const x = (1 - e) * (1 - e) * x0 + 2 * (1 - e) * e * cx + e * e * x1;
    const y = (1 - e) * (1 - e) * y0 + 2 * (1 - e) * e * cy + e * e * y1;
    return { x, y, s: 30, asp, alpha: 1, mode: 'carry', m, k };
  }
  if (local < 0.88) {
    const k = (local - 0.8) / 0.08;
    return { x: m.port[0] - 26, y: m.port[1], s: 30 * (1 - k * 0.7), asp, alpha: 1 - k, mode: 'absorb', m, k };
  }
  return null;
}

function drawOldLine(ctx, t, env) {
  const warpP = env.reached('oldline') ? clamp(env.phase('oldline').p * 1.6) : 0;
  const scoreP = env.reached('score') ? easeOut(clamp(env.phase('score').p * 1.4)) : 0;
  const dimOld = env.reached('conveyor') ? 0.55 : 1;

  // hopper
  ctx.save();
  ctx.globalAlpha *= dimOld;
  tagText(ctx, 'SELECTIVE SEARCH', 290, 336, withAlpha(SEP_L, 0.95), 36, 'center');
  pillBox(ctx, 125, 352, 330, 52, withAlpha(SEP_D, 0.5), withAlpha(SEP_M, 0.7));
  tagText(ctx, '~2000 REGIONS', 290, 388, SEP_L, 36, 'center');
  ctx.beginPath();
  ctx.moveTo(130, 420);
  ctx.lineTo(450, 420);
  ctx.lineTo(330, 516);
  ctx.lineTo(250, 516);
  ctx.closePath();
  const hg = ctx.createLinearGradient(0, 420, 0, 516);
  hg.addColorStop(0, mix(SEP_D, SEP_M, 0.45));
  hg.addColorStop(1, '#171009');
  ctx.fillStyle = hg;
  ctx.fill();
  ctx.strokeStyle = withAlpha(SEP_M, 0.8);
  ctx.lineWidth = 3;
  ctx.stroke();
  // region squares rattling inside the hopper
  for (let i = 0; i < 7; i++) {
    const rx = 165 + ((i * 53 + t * 40) % 250);
    const ry = 440 + ((i * 31 + t * 55) % 56);
    regionSquare(ctx, rx, ry, 20, 0.7 + (i % 3) * 0.3, (i * 0.37) % 1, 0.8, Math.sin(t * 3 + i) * 0.3);
  }
  ctx.restore();

  // machines + flashes
  const states = SQ.map((sq) => squareState(sq, t, warpP));
  const flashes = [0, 0, 0, 0];
  states.forEach((st, i) => {
    if (st && st.mode === 'absorb') {
      const mi = MACH.indexOf(st.m);
      flashes[mi] = Math.max(flashes[mi], Math.max(0, 1 - st.k * 2.2));
    }
  });
  MACH.forEach((m, i) => {
    machine(ctx, m.x, m.y, m.w, m.h, {
      col: i >= 2 ? SEP_M : SEP_L,
      flash: flashes[i] * dimOld,
      label: 'ALEXNET',
      pass: `#${Math.floor((t * 137 + i * 613) % 2000)}`,
      scoreP: i >= 2 ? 0 : scoreP * dimOld,
    });
  });
  // dim the old line after the split (overlay, keeps animation running underneath)
  if (dimOld < 1) {
    ctx.save();
    ctx.globalAlpha *= 1 - dimOld;
    ctx.fillStyle = '#070504';
    ctx.fillRect(0, 0, W, 1150);
    ctx.restore();
  }

  // workers + carried squares
  states.forEach((st, i) => {
    if (!st) return;
    if (st.mode === 'carry' || st.mode === 'absorb') {
      worker(ctx, st.x, st.y + 46, mix(SEP_D, '#000000', 0.25), (wx, wy) => {
        if (st.mode === 'carry') regionSquare(ctx, wx, wy, st.s, st.asp, SQ[i].hue, dimOld, Math.sin(t * 6 + SQ[i].spin) * 0.12);
      });
    } else if (st.mode === 'fall') {
      regionSquare(ctx, st.x, st.y, st.s, st.asp, SQ[i].hue, dimOld * st.alpha);
    }
  });

  // output tray: processed crops, later scored + box-refined
  const trayP = env.reached('oldline') ? clamp(env.phase('oldline').p * 1.3) : 0;
  TRAY.forEach((c, i) => {
    const a = clamp(trayP * 1.4 - c.at) * dimOld;
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha *= a;
    rr(ctx, c.x, c.y, 92, 40, 8);
    ctx.fillStyle = withAlpha(SEP_D, 0.35);
    ctx.fill();
    ctx.strokeStyle = withAlpha(SEP_M, 0.6);
    ctx.lineWidth = 2;
    ctx.stroke();
    if (scoreP > 0) {
      ctx.globalAlpha *= scoreP;
      ctx.fillStyle = TRAY_COLS[i % 4];
      ctx.beginPath();
      ctx.arc(c.x + 20, c.y + 20, 9, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = withAlpha(AMBER, 0.9);
      ctx.lineWidth = 2.5;
      ctx.strokeRect(c.x + 40, c.y + 10, 42, 20);
    }
    ctx.restore();
  });

  // NO SHARING stamp (left panel, between the machines)
  const nsP = env.reached('noshare') ? easeOutBack(clamp(env.cue('noshare', 'sharing') / 0.45)) : 0;
  if (nsP > 0) {
    ctx.save();
    ctx.globalAlpha *= clamp(nsP) * dimOld;
    ctx.translate(290, 770);
    ctx.scale(lerp(1.6, 1, clamp(nsP)), lerp(1.6, 1, clamp(nsP)));
    ctx.strokeStyle = withAlpha(RED, 0.9);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-200, -26);
    ctx.lineTo(200, 26);
    ctx.moveTo(200, -26);
    ctx.lineTo(-200, 26);
    ctx.stroke();
    tagText(ctx, 'NO SHARED FEATURES', 0, 13, RED, 36, 'center');
    ctx.restore();
  }

  // pre-split sprawl (right half): SLOW stamp, message, growing heap.
  // The new panel slides over it opaquely; clip to the right half so nothing peeks out.
  ctx.save();
  ctx.beginPath();
  ctx.rect(560, 0, 520, 1200);
  ctx.clip();
  const slowP = env.reached('hook') ? easeOutBack(clamp(env.cue('hook', 'slow') / 0.4)) : 0;
  if (slowP > 0) {
    ctx.save();
    ctx.translate(788, 520);
    const k = lerp(2.2, 1, clamp(slowP));
    ctx.scale(k, k);
    ctx.rotate(-0.06);
    text(ctx, 'SLOW.', 0, 0, { size: 130, weight: 800, family: 'display', color: RED, align: 'center', alpha: clamp(slowP) });
    ctx.strokeStyle = withAlpha(RED, 0.85);
    ctx.lineWidth = 6;
    ctx.strokeRect(-190, -108, 380, 140);
    ctx.restore();
  }
  const oprP = env.reached('noshare') ? easeOut(clamp(env.cue('noshare', 'full') / 0.5)) : 0;
  if (oprP > 0) tagText(ctx, 'ONE PASS PER REGION', 788, 592, withAlpha(SEP_L, 0.9 * oprP), 36, 'center');
  const heapP = clamp(env.span('hook', 'score').p * 1.15);
  HEAP.forEach((h) => {
    if (h.at > heapP) return;
    regionSquare(ctx, h.x, h.y, h.s, 0.8 + h.hue * 0.5, h.hue, 0.9, h.rot);
  });
  ctx.restore();
}

// ── NEW line (right panel; slides in from the right at the conveyor beat) ──
function drawNewPanel(ctx, t, env, slideP) {
  if (slideP <= 0) return;
  const px = (1 - slideP) * 560; // panel translate
  ctx.save();
  ctx.translate(px, 0);
  // panel body (opaque) + riveted divider beam on its left edge
  const bg = ctx.createLinearGradient(0, 120, 0, 1150);
  bg.addColorStop(0, '#0E1826');
  bg.addColorStop(0.85, '#0A121D');
  bg.addColorStop(1, '#060A10');
  ctx.fillStyle = bg;
  ctx.fillRect(540, 120, 540, 1030);
  const beam = ctx.createLinearGradient(540, 0, 576, 0);
  beam.addColorStop(0, '#3A5A78');
  beam.addColorStop(0.5, '#22384E');
  beam.addColorStop(1, '#16283A');
  ctx.fillStyle = beam;
  ctx.fillRect(540, 120, 36, 1030);
  ctx.fillStyle = withAlpha(STL_L, 0.5);
  for (let y = 150; y < 1140; y += 56) {
    ctx.beginPath();
    ctx.arc(558, y, 5, 0, TAU);
    ctx.fill();
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(576, 120, 504, 1030);
  ctx.clip();

  const oncePhase = env.phase('once');
  const onceP = env.reached('once') ? easeInOut(clamp(oncePhase.local / (oncePhase.dur * 0.75))) : 0;
  const chassisX = env.reached('once') ? lerp(670, 820, onceP) : 670;
  const litFrac = env.reached('once') ? clamp((chassisX - 670) / 150) : 0;

  // proposals / RPN strip
  const fasterP = env.reached('faster') ? clamp(env.phase('faster').local / 0.8) : 0;
  const xP = env.reached('faster') ? easeOut(clamp(env.cue('faster', 'replaced') / 0.4)) : 0;
  pillBox(ctx, 590, 295, 210, 56, withAlpha(STL_D, 0.85), withAlpha(STL_M, 0.8), 1 - xP * 0.55);
  tagText(ctx, 'PROPOSALS', 610, 333, withAlpha(ICE, 0.95 * (1 - xP * 0.55)), 36);
  if (xP > 0) {
    ctx.save();
    ctx.globalAlpha *= xP;
    ctx.strokeStyle = RED;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(596, 301);
    ctx.lineTo(794, 345);
    ctx.moveTo(794, 301);
    ctx.lineTo(596, 345);
    ctx.stroke();
    ctx.restore();
  }
  if (fasterP > 0) {
    const k = easeOutBack(fasterP);
    ctx.save();
    ctx.globalAlpha *= clamp(fasterP * 1.5);
    ctx.translate(lerp(1120, 0, k), 0);
    pillBox(ctx, 820, 295, 240, 56, withAlpha(STL_D, 0.9), withAlpha(AMBER, 0.85));
    gear(ctx, 852, 323, 17, t * 2.2, AMBER);
    tagText(ctx, 'LEARNED RPN', 880, 333, AMBER, 36);
    ctx.restore();
  }

  // arch: shared conv VGG-16 (beam 360-440, pillars 440-560, opening 656-924)
  const archGlow = env.reached('once') ? clamp(1 - Math.abs(chassisX - 790) / 60) : 0;
  ctx.save();
  if (archGlow > 0) {
    ctx.shadowColor = withAlpha(STL_L, 0.9);
    ctx.shadowBlur = 30 * archGlow;
  }
  ctx.fillStyle = mix('#0C1622', STL_M, 0.3 + 0.45 * archGlow);
  ctx.fillRect(620, 360, 340, 80); // beam
  ctx.fillRect(620, 440, 36, 120); // left pillar
  ctx.fillRect(924, 440, 36, 120); // right pillar
  ctx.strokeStyle = withAlpha(STL_L, 0.7);
  ctx.lineWidth = 3;
  ctx.strokeRect(620, 360, 340, 80);
  ctx.strokeRect(620, 440, 36, 120);
  ctx.strokeRect(924, 440, 36, 120);
  ctx.restore();
  tagText(ctx, 'SHARED CONV', 790, 398, ICE, 36, 'center');
  tagText(ctx, 'VGG-16', 790, 434, withAlpha(STL_L, 0.95), 36, 'center');

  // conveyor belt
  ctx.fillStyle = '#0C1620';
  ctx.fillRect(576, 560, 504, 90);
  ctx.save();
  ctx.beginPath();
  ctx.rect(576, 560, 504, 56);
  ctx.clip();
  ctx.strokeStyle = withAlpha(STL_M, 0.55);
  ctx.lineWidth = 5;
  const off = (t * 90) % 44;
  for (let x = 576 - 44; x < 1080 + 44; x += 44) {
    ctx.beginPath();
    ctx.moveTo(x + off, 560);
    ctx.lineTo(x + off - 18, 616);
    ctx.stroke();
  }
  ctx.restore();
  [596, 1052].forEach((x) => {
    ctx.fillStyle = withAlpha(STL_M, 0.8);
    ctx.beginPath();
    ctx.arc(x, 636, 15, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#0C1620';
    ctx.beginPath();
    ctx.arc(x, 636, 6, 0, TAU);
    ctx.fill();
  });

  // the whole-image chassis riding the belt (y 440-560, w 170)
  ctx.save();
  ctx.translate(chassisX, 0);
  rr(ctx, -85, 440, 170, 120, 12);
  const cg = ctx.createLinearGradient(0, 440, 0, 560);
  cg.addColorStop(0, '#7FB4D8');
  cg.addColorStop(0.6, '#C9E4F5');
  cg.addColorStop(0.61, '#5E8F6E');
  cg.addColorStop(1, '#2E4A38');
  ctx.fillStyle = cg;
  ctx.fill();
  ctx.fillStyle = '#F5D97A';
  ctx.beginPath();
  ctx.arc(45, 474, 17, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#3E5E48';
  ctx.beginPath();
  ctx.ellipse(-25, 562, 85, 30, 0, Math.PI, TAU);
  ctx.fill();
  ctx.strokeStyle = withAlpha(ICE, 0.9);
  ctx.lineWidth = 4;
  rr(ctx, -85, 440, 170, 120, 12);
  ctx.stroke();
  tagText(ctx, 'ONE IMAGE', 0, 546, ICE, 36, 'center');
  ctx.restore();

  // feature map
  tagText(ctx, 'FEATURE MAP', 575, 692, withAlpha(STL_L, 0.95), 36);
  for (let r = 0; r < MR; r++) {
    for (let c = 0; c < MC; c++) {
      const i = r * MC + c;
      const lit = clamp(litFrac * MC - c + 0.35);
      const x = cellX(c), y = cellY(r);
      rr(ctx, x, y, MCW, MCH, 7);
      ctx.fillStyle = lit > 0 ? withAlpha(MAPC[i], 0.25 + 0.75 * lit) : 'rgba(255,255,255,0.045)';
      ctx.fill();
      ctx.strokeStyle = withAlpha(STL_M, 0.4);
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // proposals projected onto the map
  const projP = env.reached('project') ? clamp(env.phase('project').local / 0.9) : 0;
  const roiLocal = env.reached('roi') ? env.phase('roi').local : -1;
  PROPS.forEach((p, i) => {
    const appear = clamp(projP * 1.6 - i * 0.18);
    if (appear <= 0) return;
    const rc = propRect(p);
    const morph = roiLocal >= 0 && i < 3 ? clamp((roiLocal - 0.25 - i * 0.4) / 0.7) : 0;
    ctx.save();
    ctx.globalAlpha *= appear * (1 - morph);
    ctx.strokeStyle = withAlpha(AMBER, 0.95);
    ctx.lineWidth = 3.5;
    ctx.setLineDash([9, 7]);
    ctx.strokeRect(rc.x, rc.y, rc.w, rc.h);
    ctx.setLineDash([]);
    // projection line from the proposals strip
    ctx.strokeStyle = withAlpha(AMBER, 0.35);
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 8]);
    ctx.beginPath();
    ctx.moveTo(rc.x + rc.w / 2, 351);
    ctx.lineTo(rc.x + rc.w / 2, rc.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  });

  // RoI pooling stamps: variable rect -> fixed 3x3 grid, cells sampled from the map
  tagText(ctx, 'RoI POOLING', 575, 940, withAlpha(STL_L, 0.95 * clamp(projP * 2)), 36);
  const SX = [575, 675, 775], SY = 948, SC = 22, SG = 3;
  for (let i = 0; i < 3; i++) {
    const morph = roiLocal >= 0 ? clamp((roiLocal - 0.25 - i * 0.4) / 0.7) : 0;
    if (morph <= 0) continue;
    const rc = propRect(PROPS[i]);
    const bx = SX[i], by = SY;
    ctx.save();
    ctx.globalAlpha *= morph;
    rr(ctx, bx - 6, by - 6, 3 * SC + 2 * SG + 12, 3 * SC + 2 * SG + 12, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fill();
    ctx.strokeStyle = withAlpha(AMBER, 0.9);
    ctx.lineWidth = 2.5;
    ctx.stroke();
    for (let rr2 = 0; rr2 < 3; rr2++) {
      for (let cc = 0; cc < 3; cc++) {
        // sample the proposal region on the feature map (nearest cell)
        const sx = rc.x + ((cc + 0.5) / 3) * rc.w;
        const sy = rc.y + ((rr2 + 0.5) / 3) * rc.h;
        const mc = clamp(Math.floor((sx - MX) / (MCW + MGAP)), 0, MC - 1);
        const mr = clamp(Math.floor((sy - MY) / (MCH + MGAP)), 0, MR - 1);
        const col = MAPC[mr * MC + mc];
        rr(ctx, bx + cc * (SC + SG), by + rr2 * (SC + SG), SC, SC, 4);
        ctx.fillStyle = withAlpha(col, 0.95);
        ctx.fill();
      }
    }
    ctx.restore();
    // morph trail: the rect shrinking toward the stamp
    if (morph < 1) {
      ctx.save();
      ctx.globalAlpha *= (1 - morph) * 0.8;
      ctx.strokeStyle = withAlpha(AMBER, 0.8);
      ctx.lineWidth = 3;
      const k = easeInOut(morph);
      const cx0 = lerp(rc.x + rc.w / 2, bx + 39, k);
      const cy0 = lerp(rc.y + rc.h / 2, by + 39, k);
      const w0 = lerp(rc.w, 78, k), h0 = lerp(rc.h, 78, k);
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(cx0 - w0 / 2, cy0 - h0 / 2, w0, h0);
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  // heads: shared FC -> class softmax + box regression, multi-task loss
  const headsP = env.reached('heads') ? clamp(env.phase('heads').local / 0.8) : 0;
  if (headsP > 0) {
    const c1 = easeOutBack(clamp(env.cue('heads', 'class') / 0.4));
    const c2 = easeOutBack(clamp(env.cue('heads', 'box') / 0.4));
    const mt = easeOut(clamp(env.cue('heads', 'multi') / 0.5));
    ctx.save();
    ctx.globalAlpha *= headsP;
    // bracket from stamps down to the heads
    ctx.strokeStyle = withAlpha(STL_L, 0.6);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(640, 1032);
    ctx.lineTo(640, 1044);
    ctx.moveTo(630, 1044);
    ctx.lineTo(750, 1044);
    ctx.stroke();
    const chip = (x, y, w, label, k, col) => {
      if (k <= 0) return;
      ctx.save();
      ctx.translate(x + w / 2, y + 22);
      ctx.scale(lerp(0.6, 1, clamp(k)), lerp(0.6, 1, clamp(k)));
      pillBox(ctx, -w / 2, -22, w, 44, withAlpha(col, 0.16), withAlpha(col, 0.9), clamp(k * 1.4));
      tagText(ctx, label, 0, 9, col, 36, 'center', clamp(k * 1.4));
      ctx.restore();
    };
    chip(575, 1044, 110, 'CLASS', c1, AMBER);
    chip(695, 1044, 110, 'BOX', c2, '#2EE6C8');
    if (mt > 0) tagText(ctx, 'MULTI-TASK LOSS', 750, 1126, withAlpha(ICE, 0.95 * mt), 36, 'center', mt);
    ctx.restore();
  }
  // bottom fade into the dark floor
  const fade = ctx.createLinearGradient(0, 1130, 0, 1150);
  fade.addColorStop(0, 'rgba(4,3,2,0)');
  fade.addColorStop(1, 'rgba(4,3,2,0.9)');
  ctx.fillStyle = fade;
  ctx.fillRect(576, 1130, 504, 20);
  ctx.restore(); // panel clip
  ctx.restore(); // panel translate
}

// ── HUD counter (screen space) ──
function drawHud(ctx, t, env, split) {
  const x0 = 240, y0 = 115, w = 600, h = 170;
  ctx.save();
  rr(ctx, x0, y0, w, h, 20);
  ctx.fillStyle = 'rgba(8,6,4,0.85)';
  ctx.fill();
  ctx.strokeStyle = withAlpha(split > 0.5 ? STL_M : SEP_M, 0.55);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  if (split < 0.5) {
    tagText(ctx, 'CNN PASSES PER IMAGE', 540, y0 + 44, withAlpha(SEP_L, 0.9), 36, 'center');
    const total = Math.floor(2000 * clamp(env.span('hook', 'noshare').p));
    text(ctx, String(total), 540, y0 + 138, { size: 92, weight: 700, family: MONO, color: CREAM, align: 'center' });
  } else {
    tagText(ctx, 'CNN PASSES PER IMAGE', 540, y0 + 36, withAlpha(ICE, 0.75), 36, 'center');
    // row A: R-CNN
    tagText(ctx, 'R-CNN', x0 + 36, y0 + 88, SEP_L, 40);
    text(ctx, '2000', x0 + w - 36, y0 + 92, { size: 56, weight: 700, family: MONO, color: CREAM, align: 'right' });
    // row B: Fast R-CNN
    const oneP = env.reached('once') ? easeOutBack(clamp(env.cue('once', 'once') / 0.4)) : 0;
    tagText(ctx, 'FAST R-CNN', x0 + 36, y0 + 146, STL_L, 40);
    ctx.save();
    ctx.translate(x0 + w - 36, y0 + 150);
    const k = env.reached('counter') ? 1 + 0.25 * Math.sin(clamp(env.phase('counter').p) * Math.PI) : 1;
    ctx.scale(k, k);
    text(ctx, env.reached('once') ? '1' : '0', 0, 0, { size: 56, weight: 700, family: MONO, color: oneP > 0 ? AMBER : withAlpha(STL_L, 0.5), align: 'right' });
    ctx.restore();
  }
  ctx.restore();
}

// ── counter-beat overlay: 2000 becomes 1 ──
function drawCounterOverlay(ctx, env) {
  if (!env.reached('counter') || env.reached('faster')) return;
  const p = env.phase('counter');
  const a = clamp(p.local / 0.35) * (1 - clamp((p.local - p.dur + 0.4) / 0.4));
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha *= a * 0.55;
  ctx.fillStyle = '#050403';
  ctx.fillRect(0, 300, W, 850);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha *= a;
  const k1 = easeOutBack(clamp(env.cue('counter', 'thousand') / 0.4));
  const k2 = easeOutBack(clamp(env.cue('counter', 'one') / 0.4));
  ctx.save();
  ctx.translate(300, 560);
  ctx.scale(lerp(1.5, 1, clamp(k1)), lerp(1.5, 1, clamp(k1)));
  text(ctx, '2000', 0, 0, { size: 120, weight: 700, family: MONO, color: SEP_L, align: 'center', alpha: clamp(k1) });
  ctx.restore();
  // drawn arrow
  const kA = easeOut(clamp((env.cue('counter', 'became') + 0.1) / 0.5));
  if (kA > 0) {
    ctx.save();
    ctx.globalAlpha *= kA;
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(430, 515);
    ctx.lineTo(lerp(430, 620, kA), 515);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(600, 490);
    ctx.lineTo(632, 515);
    ctx.lineTo(600, 540);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(800, 560);
  const k2s = lerp(2, 1, clamp(k2));
  ctx.scale(k2s, k2s);
  glow(ctx, AMBER, 40, () => {
    text(ctx, '1', 0, 0, { size: 170, weight: 800, family: MONO, color: AMBER, align: 'center', alpha: clamp(k2) });
  });
  ctx.restore();
  tagText(ctx, 'PASSES', 800, 640, withAlpha(ICE, 0.85 * clamp(k2)), 36, 'center');
  ctx.restore();
}

// ── lock: closing type ──
function drawLock(ctx, env) {
  if (!env.reached('lock')) return;
  const p = env.phase('lock');
  const a = clamp(p.local / 0.4);
  ctx.save();
  ctx.globalAlpha *= a * 0.62;
  ctx.fillStyle = '#050403';
  ctx.fillRect(0, 300, W, 850);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha *= a;
  const l1 = easeOut(clamp(env.cue('lock', 'image') / 0.45));
  const l2 = easeOut(clamp(env.cue('lock', 'pass') / 0.45));
  const l3 = easeOut(clamp(env.cue('lock', 'thousand') / 0.45));
  const l4 = easeOut(clamp(env.cue('lock', 'share') / 0.5));
  text(ctx, 'ONE IMAGE. ONE PASS.', 540, 560, { size: 76, weight: 800, family: 'display', color: CREAM, align: 'center', alpha: Math.max(l1, l2) });
  text(ctx, '2000 ANSWERS.', 540, 680, { size: 76, weight: 800, family: 'display', color: AMBER, align: 'center', alpha: l3 });
  // underline stroke
  if (l3 > 0) {
    ctx.save();
    ctx.globalAlpha *= l3;
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(240, 712);
    ctx.lineTo(lerp(240, 840, easeOut(l3)), 712);
    ctx.stroke();
    ctx.restore();
  }
  tagText(ctx, 'SHARE THE FEATURES', 540, 800, withAlpha(STL_L, 0.95 * l4), 40, 'center', l4);
  ctx.restore();
}

export default defineVideo({
  id: 110,
  accent: 'amber',
  backdrop: false,
  draw(ctx, t, env) {
    const convP = env.reached('conveyor') ? easeInOut(clamp(env.phase('conveyor').local / 1.1)) : 0;
    drawBg(ctx, t);
    drawOldLine(ctx, t, env);
    drawNewPanel(ctx, t, env, convP);
    drawHud(ctx, t, env, convP);
    drawCounterOverlay(ctx, env);
    drawLock(ctx, env);
    grain(ctx, t, 0.05);
    vignette(ctx, 0.5);
  },
});
