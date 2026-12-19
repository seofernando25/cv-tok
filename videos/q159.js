// Q159 · "Count The Right Things" — attention-shapes.
// World: SHAPE QUEST, a glossy mobile puzzle-game board (candy gems on deep violet).
// A 64x4x4 feature map is disassembled into 16 gem tokens (spatial positions, NOT
// channels), a 16x16 attention matrix lights up cell by cell, a width-32 bar splits
// into 8 heads of width 4, and the cost grid doubles. All motion keys off env
// phases/cues, never absolute seconds.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  text, measureText, rr, vignette, grain, withAlpha, mix, commas,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const VIOLET = '#B983FF';
const PINK = '#FF5FA2';
const CYAN = '#4DE1FF';
const LIME = '#B6FF3D';
const AMBER = '#FFC23D';
const WHITE = '#F6F2FF';
const DIM = '#9A8FB8';
const RED = '#FF4D5E';
const GREEN = '#3DF29A';
const CANDY = [PINK, CYAN, LIME, AMBER, VIOLET, '#FF9E7A', '#7AF0FF', '#FFD97A'];

// ── helpers ──────────────────────────────────────────────────────────────────

function starPath(ctx, cx, cy, r, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = rot + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function star(ctx, cx, cy, r, col, alpha = 1, scale = 1, glow = 0) {
  if (alpha <= 0 || scale <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  if (glow > 0) { ctx.shadowColor = col; ctx.shadowBlur = glow; }
  starPath(ctx, 0, 0, r);
  ctx.fillStyle = col;
  ctx.fill();
  ctx.restore();
}

function gem(ctx, x, y, r, col, alpha = 1, scale = 1) {
  if (alpha <= 0 || scale <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
  g.addColorStop(0, mix(col, '#FFFFFF', 0.55));
  g.addColorStop(0.55, col);
  g.addColorStop(1, mix(col, '#000000', 0.35));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-r * 0.32, -r * 0.38, r * 0.22, r * 0.13, -0.6, 0, TAU); ctx.fill();
  ctx.restore();
}

// rich mono text with superscript / subscript runs (all sizes clamped >= 36)
function rich(ctx, parts, x, y, o = {}) {
  const size = o.size || 56;
  const weight = o.weight || 700;
  const family = o.family || 'mono';
  const alpha = o.alpha ?? 1;
  const supSize = (s) => Math.max(36, Math.round(s * 0.62));
  let total = 0;
  const widths = parts.map((pt) => {
    const s = pt.size || size;
    const wMain = measureText(ctx, pt.t, { size: s, weight, family });
    const wSup = pt.sup ? measureText(ctx, pt.sup, { size: supSize(s), weight, family }) : 0;
    const wSub = pt.sub ? measureText(ctx, pt.sub, { size: supSize(s), weight, family }) : 0;
    const w = wMain + Math.max(wSup, wSub);
    total += w;
    return { wMain, w };
  });
  let cx = o.align === 'center' ? x - total / 2 : o.align === 'right' ? x - total : x;
  parts.forEach((pt, i) => {
    const s = pt.size || size;
    const col = pt.col || o.color || WHITE;
    text(ctx, pt.t, cx, y, { size: s, weight, family, color: col, alpha });
    if (pt.sup) text(ctx, pt.sup, cx + widths[i].wMain, y - s * 0.42, { size: supSize(s), weight, family, color: col, alpha });
    if (pt.sub) text(ctx, pt.sub, cx + widths[i].wMain, y + s * 0.26, { size: supSize(s), weight, family, color: col, alpha });
    cx += widths[i].w;
  });
  return total;
}

function chip(ctx, str, x, y, w, h, o = {}) {
  const { fill = 'rgba(255,255,255,0.08)', stroke = null, col = WHITE, size = 36, family = 'mono', weight = 700, alpha = 1 } = o;
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke(); }
  text(ctx, str, x + w / 2, y + h / 2 + size * 0.35, { size, weight, family, color: col, align: 'center' });
  ctx.restore();
}

function playerBubble(ctx, str, x, y, p, col = CYAN) {
  if (p <= 0) return;
  const s = easeOutBack(clamp(p));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.translate(-x, -y);
  // avatar
  ctx.beginPath(); ctx.arc(x, y + 55, 46, 0, TAU);
  ctx.fillStyle = withAlpha(col, 0.25); ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, 'P', x, y + 72, { size: 48, weight: 800, family: 'display', color: col, align: 'center' });
  // bubble
  const bw = Math.max(240, measureText(ctx, str, { size: 56, weight: 800, family: 'display' }) + 70);
  rr(ctx, x + 66, y, bw, 110, 30);
  ctx.fillStyle = 'rgba(16,24,48,0.95)'; ctx.fill();
  ctx.strokeStyle = withAlpha(col, 0.7); ctx.lineWidth = 3; ctx.stroke();
  text(ctx, str, x + 66 + bw / 2, y + 74, { size: 56, weight: 800, family: 'display', color: WHITE, align: 'center' });
  ctx.restore();
}

// ── background + HUD ─────────────────────────────────────────────────────────

function drawBg(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1B0B36');
  g.addColorStop(0.55, '#120826');
  g.addColorStop(1, '#0A0518');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // candy dot field
  const r = rng(7);
  for (let i = 0; i < 90; i++) {
    const x = r() * W, y = r() * H, rad = 2 + r() * 3, ph = r() * TAU;
    ctx.fillStyle = `rgba(255,255,255,${0.03 + 0.03 * (0.5 + 0.5 * Math.sin(t * 1.2 + ph))})`;
    ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
  }
  // slow diagonal shine
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-0.5);
  const sx = ((t * 60) % 2400) - 1200;
  const sg = ctx.createLinearGradient(sx - 200, 0, sx + 200, 0);
  sg.addColorStop(0, 'rgba(255,255,255,0)');
  sg.addColorStop(0.5, 'rgba(255,255,255,0.035)');
  sg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(sx - 200, -1400, 400, 2800);
  ctx.restore();
}

function drawHUD(ctx, env) {
  // logo chip
  const lg = ctx.createLinearGradient(64, 0, 364, 0);
  lg.addColorStop(0, VIOLET);
  lg.addColorStop(1, PINK);
  rr(ctx, 64, 132, 300, 64, 20);
  ctx.fillStyle = lg; ctx.fill();
  text(ctx, 'SHAPE QUEST', 214, 176, { size: 38, weight: 800, family: 'display', color: '#FFFFFF', align: 'center' });
  // level chip
  chip(ctx, 'LEVEL 2', 816, 132, 200, 64, { col: DIM, size: 36 });
  // stars earned
  const lit = [env.reached('count'), env.reached('lastyear'), env.reached('playerget')];
  for (let i = 0; i < 3; i++) {
    const cx = 866 + i * 60;
    if (lit[i]) star(ctx, cx, 244, 24, AMBER, 1, 1, 18);
    else {
      starPath(ctx, cx, 244, 24);
      ctx.strokeStyle = withAlpha(DIM, 0.5); ctx.lineWidth = 3; ctx.stroke();
    }
  }
  // progress rail
  rr(ctx, 64, 286, 952, 10, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
  const pw = Math.max(10, 952 * clamp(env.t / Math.max(0.01, env.duration)));
  const pg = ctx.createLinearGradient(64, 0, 64 + pw, 0);
  pg.addColorStop(0, VIOLET); pg.addColorStop(1, PINK);
  rr(ctx, 64, 286, pw, 10, 5);
  ctx.fillStyle = pg; ctx.fill();
}

function floorShadow(ctx) {
  const g = ctx.createLinearGradient(0, 1100, 0, 1500);
  g.addColorStop(0, 'rgba(6,3,14,0)');
  g.addColorStop(0.5, 'rgba(6,3,14,0.75)');
  g.addColorStop(1, 'rgba(6,3,14,0.95)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 1100, W, H - 1100);
}

// ── beat scenes ──────────────────────────────────────────────────────────────

function drawHook(ctx, p, t) {
  ctx.save();
  ctx.globalAlpha = p;
  rr(ctx, 120, 380, 840, 400, 40);
  ctx.fillStyle = 'rgba(22,11,48,0.88)'; ctx.fill();
  ctx.strokeStyle = withAlpha(VIOLET, 0.55); ctx.lineWidth = 3; ctx.stroke();
  text(ctx, 'PUZZLE 1', 540, 442, { size: 36, weight: 700, family: 'mono', color: VIOLET, align: 'center' });
  // mini feature map with depth ghosts (64 channels deep)
  for (let d = 2; d >= 0; d--) {
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      rr(ctx, 168 + c * 34 + d * 9, 500 + r * 34 + d * 9, 28, 28, 7);
      ctx.fillStyle = withAlpha(VIOLET, d === 0 ? 0.5 : 0.14);
      ctx.fill();
    }
  }
  text(ctx, '4 x 4 x 64', 236, 680, { size: 36, weight: 700, family: 'mono', color: DIM, align: 'center' });
  text(ctx, '64 x 4 x 4', 620, 580, { size: 92, weight: 800, family: 'mono', color: WHITE, align: 'center' });
  text(ctx, 'feature map - 64 channels deep', 620, 646, { size: 36, weight: 600, family: 'body', color: DIM, align: 'center' });
  const qp = 0.75 + 0.25 * Math.sin(t * 4);
  text(ctx, 'HOW MANY TOKENS?', 540, 742, { size: 72, weight: 800, family: 'display', color: AMBER, align: 'center', alpha: qp });
  ctx.restore();
}

function drawTrap(ctx, env) {
  const ph = env.phase('trap');
  drawHook(ctx, 1, env.t); // keep the puzzle card on screen
  // ghost wrong answer top right
  text(ctx, '64', 880, 360, { size: 72, weight: 800, family: 'mono', color: DIM, align: 'center', alpha: 0.8 });
  text(ctx, 'tokens?', 880, 404, { size: 36, weight: 600, family: 'body', color: DIM, align: 'center', alpha: 0.8 });
  playerBubble(ctx, '64!', 150, 860, clamp(ph.p * 3));
  // buzzer slams after the player finishes
  const bz = clamp((ph.local - 1.7) / 0.35);
  if (bz > 0) {
    const s = easeOutBack(bz);
    const decay = Math.max(0, 1 - (ph.local - 1.7) / 0.6);
    ctx.save();
    ctx.translate(540 + Math.sin(ph.local * 90) * 16 * decay, 620 + Math.cos(ph.local * 77) * 12 * decay);
    ctx.rotate(-0.12);
    ctx.scale(s, s);
    ctx.shadowColor = RED; ctx.shadowBlur = 40;
    for (const rot of [Math.PI / 4, -Math.PI / 4]) {
      ctx.save();
      ctx.rotate(rot);
      rr(ctx, -190, -32, 380, 64, 32);
      ctx.fillStyle = RED; ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    text(ctx, 'WRONG', 540, 780, { size: 64, weight: 800, family: 'display', color: RED, align: 'center', alpha: clamp(bz * 2) });
    // strike the ghost 64
    ctx.save();
    ctx.strokeStyle = RED; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.globalAlpha = clamp(bz * 2);
    ctx.beginPath(); ctx.moveTo(836, 330); ctx.lineTo(924, 384); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = `rgba(255,77,94,${0.12 * decay})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function drawCount(ctx, env) {
  const ph = env.phase('count');
  const TL = { x: 120, y: 430, pitch: 106, tile: 92 };
  const TR = { x: 600, y: 430, pitch: 98, r: 33 };
  // ghost 64 crossed out
  text(ctx, '64 channels', 850, 350, { size: 40, weight: 700, family: 'mono', color: DIM, align: 'center', alpha: 0.7 });
  ctx.save();
  ctx.strokeStyle = withAlpha(RED, 0.8); ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(742, 332); ctx.lineTo(958, 368); ctx.stroke();
  ctx.restore();
  for (let i = 0; i < 16; i++) {
    const r = Math.floor(i / 4), c = i % 4;
    const fx = TL.x + c * TL.pitch + TL.tile / 2;
    const fy = TL.y + r * TL.pitch + TL.tile / 2;
    const tx = TR.x + c * TR.pitch + TR.pitch / 2;
    const ty = TR.y + r * TR.pitch + TR.pitch / 2;
    const gp = easeInOut(clamp((ph.p - i * 0.018) / 0.55));
    const x = lerp(fx, tx, gp);
    const y = lerp(fy, ty, gp) - Math.sin(gp * Math.PI) * 60;
    // tile fading out
    if (gp < 1) {
      ctx.save();
      ctx.globalAlpha = 1 - gp;
      rr(ctx, x - TL.tile / 2, y - TL.tile / 2, TL.tile, TL.tile, 18);
      ctx.fillStyle = withAlpha(VIOLET, 0.16); ctx.fill();
      ctx.strokeStyle = withAlpha(VIOLET, 0.6); ctx.lineWidth = 3; ctx.stroke();
      for (let k = 0; k < 4; k++) {
        ctx.fillStyle = withAlpha(VIOLET, 0.5);
        ctx.fillRect(x - 30, y - 24 + k * 14, 60, 5);
      }
      ctx.restore();
    }
    gem(ctx, x, y, TR.r, CANDY[i % CANDY.length], gp, 0.4 + 0.6 * gp);
  }
  text(ctx, '16 spatial positions', TR.x + 2 * TR.pitch, TR.y + 4 * TR.pitch + 44, { size: 40, weight: 700, family: 'display', color: LIME, align: 'center', alpha: clamp(ph.p * 2 - 0.6) });
  // equation builds with the words
  const eq1 = clamp(env.cue('count', 'four') / 0.3);
  const eq2 = clamp(env.cue('count', 'sixteen') / 0.3);
  if (eq1 > 0) rich(ctx, [{ t: 'N = 4 x 4 =' }], 470, 980, { size: 64, align: 'right', alpha: eq1 });
  if (eq2 > 0) {
    const s = easeOutBack(eq2);
    ctx.save();
    ctx.translate(500, 980); ctx.scale(s, s); ctx.translate(-500, -980);
    text(ctx, '16', 500, 980, { size: 96, weight: 800, family: 'mono', color: AMBER });
    ctx.restore();
  }
}

function drawMatrix(ctx, env) {
  const ph = env.phase('matrix');
  text(ctx, 'ATTENTION MATRIX - PER HEAD', 540, 330, { size: 36, weight: 700, family: 'mono', color: CYAN, align: 'center' });
  const x0 = 252, y0 = 380, pitch = 36, cell = 30;
  const wave = (ph.p * 2.4) % 1.6;
  for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) {
    const d = (r + c) / 30;
    const lit = clamp(1 - Math.abs(d - wave) * 3.2);
    const x = x0 + c * pitch, y = y0 + r * pitch;
    rr(ctx, x, y, cell, cell, 7);
    ctx.fillStyle = lit > 0.02 ? withAlpha(CYAN, 0.10 + 0.55 * lit) : 'rgba(77,225,255,0.05)';
    ctx.fill();
    ctx.strokeStyle = withAlpha(CYAN, 0.16 + 0.4 * lit);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  rich(ctx, [{ t: '16 x 16 = N x N' }], 540, 1030, { size: 48, align: 'center', color: WHITE });
  // scalar callout: a magnifier loupe over one cell, on the word "scalar"
  const sc = clamp(env.cue('matrix', 'scalar') / 0.35);
  if (sc > 0) {
    const cx = x0 + 9 * pitch + cell / 2;
    const cy = y0 + 5 * pitch + cell / 2;
    const mx = 540, my = 770, mr = 140;
    ctx.save();
    ctx.globalAlpha = sc;
    ctx.strokeStyle = withAlpha(AMBER, 0.8); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(mx - mr * 0.7, my - mr * 0.7); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 22, 0, TAU); ctx.stroke();
    // loupe
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU);
    ctx.fillStyle = 'rgba(10,5,24,0.96)'; ctx.fill();
    ctx.strokeStyle = AMBER; ctx.lineWidth = 6; ctx.stroke();
    ctx.beginPath(); ctx.arc(mx, my, mr - 14, 0, TAU);
    ctx.strokeStyle = withAlpha(AMBER, 0.35); ctx.lineWidth = 2; ctx.stroke();
    const s = easeOutBack(sc);
    ctx.translate(mx, my); ctx.scale(s, s); ctx.translate(-mx, -my);
    text(ctx, '0.73', mx, my - 6, { size: 72, weight: 800, family: 'mono', color: AMBER, align: 'center' });
    text(ctx, 'one scalar', mx, my + 56, { size: 36, weight: 700, family: 'body', color: WHITE, align: 'center' });
    ctx.restore();
  }
}

function drawLastyear(ctx, env) {
  const ph = env.phase('lastyear');
  // left: 8x8 feature map
  text(ctx, '8 x 8 MAP', 256, 396, { size: 36, weight: 700, family: 'mono', color: VIOLET, align: 'center' });
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const app = clamp(ph.p * 3 - (r + c) * 0.05);
    rr(ctx, 120 + c * 34, 420 + r * 34, 30, 30, 7);
    ctx.fillStyle = withAlpha(VIOLET, 0.10 + 0.25 * app);
    ctx.fill();
  }
  text(ctx, '64 tokens', 256, 740, { size: 44, weight: 800, family: 'display', color: LIME, align: 'center', alpha: clamp(ph.p * 2) });
  // arrow
  ctx.save();
  ctx.strokeStyle = withAlpha(WHITE, 0.5); ctx.lineWidth = 5; ctx.lineCap = 'round';
  const ap = easeOut(clamp(ph.p * 2.5));
  ctx.beginPath(); ctx.moveTo(410, 660); ctx.lineTo(410 + 60 * ap, 660); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(410 + 60 * ap - 14, 648); ctx.lineTo(410 + 60 * ap, 660); ctx.lineTo(410 + 60 * ap - 14, 672); ctx.stroke();
  ctx.restore();
  // right: 64x64 matrix as a line grid with a shimmer sweep
  const bx = 500, by = 420, bw = 460, bh = 460;
  text(ctx, '64 x 64 PER HEAD', bx + bw / 2, 396, { size: 36, weight: 700, family: 'mono', color: CYAN, align: 'center' });
  ctx.save();
  rr(ctx, bx, by, bw, bh, 16);
  ctx.fillStyle = 'rgba(77,225,255,0.04)'; ctx.fill();
  ctx.clip();
  ctx.strokeStyle = 'rgba(77,225,255,0.22)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 64; i++) {
    const x = bx + (i / 64) * bw;
    ctx.beginPath(); ctx.moveTo(x, by); ctx.lineTo(x, by + bh); ctx.stroke();
    const y = by + (i / 64) * bh;
    ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx + bw, y); ctx.stroke();
  }
  // diagonal shimmer bands
  ctx.translate(bx + bw / 2, by + bh / 2);
  ctx.rotate(Math.PI / 4);
  for (let k = 0; k < 5; k++) {
    const off = ((ph.p * 1.4 + k / 5) % 1) * 1500 - 750;
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.fillRect(off, -900, 70, 1800);
  }
  ctx.restore();
  ctx.save();
  rr(ctx, bx, by, bw, bh, 16);
  ctx.strokeStyle = withAlpha(CYAN, 0.5); ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
  text(ctx, 'N = 64', bx + bw / 2, 950, { size: 44, weight: 800, family: 'mono', color: WHITE, align: 'center', alpha: clamp(ph.p * 2 - 0.4) });
}

function headBar(ctx, gap, y, alpha, labelAlpha) {
  const segW = 96, h = 90;
  const total = 8 * segW + 7 * gap;
  const x0 = (W - total) / 2;
  for (let i = 0; i < 8; i++) {
    const x = x0 + i * (segW + gap);
    const col = CANDY[i % CANDY.length];
    ctx.save();
    ctx.globalAlpha *= alpha;
    rr(ctx, x, y, segW, h, 16);
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, mix(col, '#FFFFFF', 0.35));
    g.addColorStop(1, mix(col, '#000000', 0.25));
    ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    rr(ctx, x + 8, y + 8, segW - 16, 22, 10); ctx.fill();
    if (labelAlpha > 0) text(ctx, '4', x + segW / 2, y + h + 46, { size: 40, weight: 800, family: 'mono', color: WHITE, align: 'center', alpha: labelAlpha });
    ctx.restore();
  }
  return { x0, total, segW };
}

function drawHeads(ctx, p, eqCue) {
  text(ctx, 'SPLIT THE WIDTH', 540, 350, { size: 36, weight: 700, family: 'mono', color: VIOLET, align: 'center' });
  const eq = clamp(eqCue / 0.3);
  rich(ctx, [{ t: '32 / 8 =' }], 500, 480, { size: 72, align: 'right', color: WHITE });
  if (eq > 0) {
    const s = easeOutBack(eq);
    ctx.save();
    ctx.translate(530, 480); ctx.scale(s, s); ctx.translate(-530, -480);
    text(ctx, '4', 530, 480, { size: 110, weight: 800, family: 'mono', color: AMBER });
    ctx.restore();
  }
  const gap = 16 * easeInOut(clamp(p * 1.5));
  text(ctx, 'd_model = 32', 156, 596, { size: 36, weight: 600, family: 'mono', color: DIM });
  text(ctx, '8 heads', 924, 596, { size: 36, weight: 600, family: 'mono', color: DIM, align: 'right' });
  headBar(ctx, gap, 620, 1, clamp(p * 2 - 0.5));
  // bracket under the bar
  const bp = clamp(p * 2 - 0.8);
  if (bp > 0) {
    ctx.save();
    ctx.globalAlpha = bp;
    ctx.strokeStyle = withAlpha(WHITE, 0.6); ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(156, 790); ctx.lineTo(156, 812); ctx.lineTo(924, 812); ctx.lineTo(924, 790);
    ctx.stroke();
    ctx.restore();
    text(ctx, '8 heads x 4 wide = 32', 540, 866, { size: 40, weight: 700, family: 'mono', color: LIME, align: 'center', alpha: bp });
  }
}

function drawPlayerget(ctx, env) {
  const ph = env.phase('playerget');
  drawHeads(ctx, 1, 1);
  playerBubble(ctx, 'Four!', 150, 900, clamp(ph.p * 3), LIME);
  // third star pops
  const s = easeOutBack(clamp(ph.local / 0.5));
  star(ctx, 986, 244, 24, AMBER, 1, s, 26);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + ph.local;
    const d = 60 + 40 * clamp(ph.local / 0.6);
    gem(ctx, 986 + Math.cos(a) * d, 244 + Math.sin(a) * d, 10, CANDY[i % CANDY.length], clamp(ph.local * 2) * (1 - clamp((ph.local - 0.8) / 0.6)), 1);
  }
}

function drawMha(ctx, env) {
  const ph = env.phase('mha');
  text(ctx, 'MULTI-HEAD ATTENTION', 540, 350, { size: 36, weight: 700, family: 'mono', color: VIOLET, align: 'center' });
  const join = easeInOut(clamp(ph.p / 0.4));
  const gap = lerp(16, 4, join);
  const segW = 56, h = 80, y = 560;
  const total = 8 * segW + 7 * gap;
  const x0 = 80;
  for (let i = 0; i < 8; i++) {
    const x = x0 + i * (segW + gap);
    const col = CANDY[i % CANDY.length];
    rr(ctx, x, y, segW, h, 12);
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, mix(col, '#FFFFFF', 0.35));
    g.addColorStop(1, mix(col, '#000000', 0.25));
    ctx.fillStyle = g; ctx.fill();
  }
  text(ctx, 'concat', x0 + total / 2, y + h + 44, { size: 36, weight: 700, family: 'mono', color: DIM, align: 'center' });
  // arrow into W_O
  const a1 = easeOut(clamp((ph.p - 0.35) / 0.2));
  ctx.save();
  ctx.strokeStyle = withAlpha(WHITE, 0.6); ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x0 + total + 16, y + h / 2); ctx.lineTo(x0 + total + 16 + 44 * a1, y + h / 2); ctx.stroke();
  ctx.restore();
  // W_O block
  const wo = clamp((ph.p - 0.5) / 0.2);
  if (wo > 0) {
    const s = easeOutBack(wo);
    ctx.save();
    ctx.translate(700, y + h / 2); ctx.scale(s, s); ctx.translate(-700, -(y + h / 2));
    rr(ctx, 630, y - 10, 140, h + 20, 18);
    ctx.fillStyle = withAlpha(AMBER, 0.16); ctx.fill();
    ctx.strokeStyle = AMBER; ctx.lineWidth = 3; ctx.stroke();
    rich(ctx, [{ t: 'W', sub: 'O' }], 700, y + h / 2 + 20, { size: 56, align: 'center', color: AMBER });
    ctx.restore();
    text(ctx, 'output proj', 700, y + h + 44, { size: 36, weight: 600, family: 'body', color: DIM, align: 'center', alpha: wo });
  }
  // output bar
  const ob = clamp((ph.p - 0.7) / 0.25);
  if (ob > 0) {
    ctx.save();
    ctx.strokeStyle = withAlpha(WHITE, 0.6); ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(786, y + h / 2); ctx.lineTo(786 + 40 * ob, y + h / 2); ctx.stroke();
    ctx.restore();
    const g = ctx.createLinearGradient(840, 0, 1000, 0);
    g.addColorStop(0, VIOLET); g.addColorStop(1, PINK);
    rr(ctx, 840, y, 160 * easeOut(ob), h, 14);
    ctx.fillStyle = g; ctx.fill();
    text(ctx, 'out', 920, y + h + 44, { size: 36, weight: 700, family: 'mono', color: DIM, align: 'center', alpha: ob });
  }
}

function lineGrid(ctx, x, y, w, h, n, col, alpha) {
  ctx.save();
  ctx.strokeStyle = withAlpha(col, alpha);
  ctx.lineWidth = 1;
  for (let i = 0; i <= n; i++) {
    const gx = x + (i / n) * w;
    ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke();
    const gy = y + (i / n) * h;
    ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); ctx.stroke();
  }
  ctx.restore();
}

function drawCost(ctx, env) {
  const ph = env.phase('cost');
  text(ctx, 'THE BILL', 540, 350, { size: 36, weight: 700, family: 'mono', color: VIOLET, align: 'center' });
  // left: N=16
  lineGrid(ctx, 140, 420, 260, 260, 16, CYAN, 0.22);
  ctx.save(); rr(ctx, 140, 420, 260, 260, 14); ctx.strokeStyle = withAlpha(CYAN, 0.5); ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
  text(ctx, 'N = 16', 270, 736, { size: 40, weight: 800, family: 'mono', color: WHITE, align: 'center' });
  const c1 = commas(Math.round(1024 * easeOut(clamp(ph.p * 2))));
  text(ctx, c1, 270, 800, { size: 56, weight: 800, family: 'mono', color: AMBER, align: 'center' });
  text(ctx, 'per head', 270, 848, { size: 36, weight: 600, family: 'body', color: DIM, align: 'center' });
  // arrow: double the tokens
  const ap = easeOut(clamp(ph.p * 2.5));
  ctx.save();
  ctx.strokeStyle = withAlpha(WHITE, 0.6); ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(430, 550); ctx.lineTo(430 + 150 * ap, 550); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(430 + 150 * ap - 16, 536); ctx.lineTo(430 + 150 * ap, 550); ctx.lineTo(430 + 150 * ap - 16, 564); ctx.stroke();
  ctx.restore();
  text(ctx, '2x tokens', 505, 508, { size: 36, weight: 700, family: 'body', color: LIME, align: 'center', alpha: ap });
  // right: N=32
  const rp = clamp(ph.p * 2 - 0.5);
  ctx.save();
  ctx.globalAlpha = rp;
  lineGrid(ctx, 620, 420, 260, 260, 32, PINK, 0.16);
  rr(ctx, 620, 420, 260, 260, 14); ctx.strokeStyle = withAlpha(PINK, 0.5); ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
  text(ctx, 'N = 32', 750, 736, { size: 40, weight: 800, family: 'mono', color: WHITE, align: 'center', alpha: rp });
  const c2 = commas(Math.round(4096 * easeOut(clamp(ph.p * 2 - 0.5))));
  text(ctx, c2, 750, 800, { size: 56, weight: 800, family: 'mono', color: RED, align: 'center', alpha: rp });
  text(ctx, '4x the bill', 750, 848, { size: 36, weight: 700, family: 'body', color: RED, align: 'center', alpha: rp });
  rich(ctx, [{ t: 'cost = N', sup: '2' }, { t: ' x d' }], 540, 960, { size: 60, align: 'center', color: WHITE, alpha: clamp(ph.p * 2) });
  text(ctx, 'double N, quadruple the bill', 540, 1030, { size: 40, weight: 700, family: 'display', color: LIME, align: 'center', alpha: clamp(ph.p * 2 - 0.6) });
}

function drawLock(ctx, env) {
  const ph = env.phase('lock');
  // drifting gems behind
  const r = rng(21);
  for (let i = 0; i < 16; i++) {
    const bx = r() * W;
    const sp = 30 + r() * 40;
    const y = 200 + ((r() * 900 + env.t * sp) % 900);
    gem(ctx, bx, y, 14 + r() * 10, CANDY[i % CANDY.length], 0.22, 1);
  }
  const p1 = easeOutBack(clamp(ph.p * 2.5));
  const p2 = easeOutBack(clamp(ph.p * 2.5 - 0.5));
  ctx.save();
  ctx.translate(540, 560); ctx.scale(p1, p1); ctx.translate(-540, -560);
  text(ctx, 'COUNT POSITIONS.', 540, 560, { size: 88, weight: 800, family: 'display', color: WHITE, align: 'center' });
  ctx.restore();
  ctx.save();
  ctx.translate(540, 690); ctx.scale(p2, p2); ctx.translate(-540, -690);
  text(ctx, 'NOT CHANNELS.', 540, 690, { size: 88, weight: 800, family: 'display', color: AMBER, align: 'center' });
  ctx.restore();
  const ps = clamp(ph.p * 2 - 0.8);
  for (let i = 0; i < 3; i++) star(ctx, 440 + i * 100, 830, 40, AMBER, ps, easeOutBack(ps), 24);
  text(ctx, '3 STARS', 540, 920, { size: 36, weight: 700, family: 'mono', color: DIM, align: 'center', alpha: ps });
  text(ctx, 'N = spatial positions', 540, 1000, { size: 44, weight: 700, family: 'display', color: LIME, align: 'center', alpha: clamp(ph.p * 2 - 1.1) });
}

// ── main ─────────────────────────────────────────────────────────────────────

export default defineVideo({
  id: 159,
  backdrop: false,
  draw(ctx, t, env) {
    drawBg(ctx, t);
    drawHUD(ctx, env);
    const k = env.key;
    if (k === 'hook') drawHook(ctx, easeOut(clamp(env.phase('hook').p * 2.2)), t);
    else if (k === 'trap') drawTrap(ctx, env);
    else if (k === 'count') drawCount(ctx, env);
    else if (k === 'matrix') drawMatrix(ctx, env);
    else if (k === 'lastyear') drawLastyear(ctx, env);
    else if (k === 'heads') drawHeads(ctx, env.phase('heads').p, env.cue('heads', 'four'));
    else if (k === 'playerget') drawPlayerget(ctx, env);
    else if (k === 'mha') drawMha(ctx, env);
    else if (k === 'cost') drawCost(ctx, env);
    else drawLock(ctx, env);
    floorShadow(ctx);
    vignette(ctx, 0.5);
    grain(ctx, t, 0.035);
  },
});
