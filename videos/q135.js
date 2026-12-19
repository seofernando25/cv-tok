// Q135 · "Look close, not everywhere" — format: recurrent-lookup.
// A noir detective office: two grids of evidence photos (frame 1 and frame 2) pinned to a
// corkboard, red string for every all-pairs correlation, and a magnifying glass that only
// ever inspects the neighborhood around the current flow estimate. The estimate really
// walks cell by cell to the true match as the GRU iterations advance. All timing keys off
// env cues, never absolute seconds.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  text, setFont, rr, bigType, vignette,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const CORK = '#6B4A2F';
const WOOD = '#2A1B12';
const CREAM = '#E8DCC0';
const RED = '#C0392B';
const DEEP_RED = '#8E1F1F';
const BRASS = '#B98A3E';
const STICKY = '#E8C872';
const INK = '#1A120C';
const LAMP = '#FFD9A0';
const NIGHT = '#0C0806';

// photo grids: 4x4 cells, 92x74 with 10px gaps
const CW = 92, CH = 74, GAP = 10;
const G1 = { x: 110, y: 260 };
const G2 = { x: 572, y: 260 };
const cellCenter = (g, c, r) => [g.x + c * (CW + GAP) + CW / 2, g.y + r * (CH + GAP) + CH / 2];

// the suspect (frame 1 cell) and the estimate path through frame 2 cells
const SUSPECT = [0, 3];
const PATH = [[0, 3], [1, 3], [1, 2], [2, 2]]; // ends on the true match: two right, one up
const TRUE_OFFSET = [2, -1];

function tag(ctx, str, x, y, o = {}) {
  const { size = 36, col = CREAM, bg = 'rgba(12,8,6,0.88)', align = 'center', padX = 16, padY = 9, edge = 'rgba(192,57,43,0.55)' } = o;
  setFont(ctx, { size, weight: 700, family: 'mono' });
  const w = ctx.measureText(str).width + padX * 2;
  const h = size + padY * 2;
  const bx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  rr(ctx, bx, y - h / 2, w, h, 8);
  ctx.fillStyle = bg;
  ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  text(ctx, str, bx + padX, y + size * 0.36, { size, weight: 700, family: 'mono', color: col });
}

// ── room ──
function drawRoom(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1A120C');
  g.addColorStop(0.6, '#120D0B');
  g.addColorStop(1, NIGHT);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function drawBoard(ctx, t) {
  // wood frame
  rr(ctx, 56, 136, 968, 858, 10);
  ctx.fillStyle = WOOD;
  ctx.fill();
  ctx.strokeStyle = '#0E0906';
  ctx.lineWidth = 4;
  ctx.stroke();
  // cork
  rr(ctx, 70, 150, 940, 830, 6);
  ctx.fillStyle = CORK;
  ctx.fill();
  const r = rng(31);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = `rgba(40,24,14,${0.05 + r() * 0.12})`;
    ctx.beginPath();
    ctx.arc(70 + r() * 940, 150 + r() * 830, 1 + r() * 3, 0, TAU);
    ctx.fill();
  }
  // inner shadow
  const sg = ctx.createLinearGradient(0, 150, 0, 260);
  sg.addColorStop(0, 'rgba(0,0,0,0.35)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(70, 150, 940, 110);
}

function drawPhoto(ctx, g, c, r, dim) {
  const [x, y] = cellCenter(g, c, r);
  const seed = (g === G1 ? 100 : 200) + c * 7 + r * 13;
  const rr2 = rng(seed);
  ctx.save();
  if (dim) ctx.globalAlpha *= dim;
  // card
  rr(ctx, x - CW / 2, y - CH / 2, CW, CH, 4);
  ctx.fillStyle = CREAM;
  ctx.fill();
  ctx.strokeStyle = 'rgba(26,18,12,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // image area
  const ix = x - CW / 2 + 8, iy = y - CH / 2 + 8, iw = CW - 16, ih = CH - 24;
  const ig = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih);
  const tone = 40 + Math.floor(rr2() * 60);
  ig.addColorStop(0, `rgb(${tone + 20},${tone + 10},${tone})`);
  ig.addColorStop(1, `rgb(${tone},${tone - 10},${tone - 16})`);
  ctx.fillStyle = ig;
  ctx.fillRect(ix, iy, iw, ih);
  // deterministic "scene" shapes inside the photo
  ctx.fillStyle = 'rgba(232,220,192,0.25)';
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.arc(ix + rr2() * iw, iy + rr2() * ih, 4 + rr2() * 10, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(10,7,5,0.35)';
  ctx.fillRect(ix, iy + ih * (0.4 + rr2() * 0.4), iw, ih * 0.25);
  // pin
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.arc(x, y - CH / 2 + 5, 5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.arc(x - 1.5, y - CH / 2 + 3.5, 1.8, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawGrids(ctx, env) {
  text(ctx, 'FRAME 1', G1.x + 2 * (CW + GAP) - GAP / 2, 252, { size: 36, weight: 800, family: 'mono', color: CREAM, align: 'center' });
  text(ctx, 'FRAME 2', G2.x + 2 * (CW + GAP) - GAP / 2, 252, { size: 36, weight: 800, family: 'mono', color: CREAM, align: 'center' });
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      drawPhoto(ctx, G1, c, r, 1);
      drawPhoto(ctx, G2, c, r, 1);
    }
  }
}

// ── all-pairs red string ──
function drawStrings(ctx, env) {
  if (!env.reached('allpairs')) return;
  const p = env.reached('memory') ? 1 : clamp(env.phase('allpairs').p * 1.25);
  const dim = env.reached('memory') && !env.reached('lookup') ? 0.55 : 1;
  for (let c1 = 0; c1 < 4; c1++) {
    for (let r1 = 0; r1 < 4; r1++) {
      const [x1, y1] = cellCenter(G1, c1, r1);
      for (let c2 = 0; c2 < 4; c2++) {
        for (let r2 = 0; r2 < 4; r2++) {
          const idx = ((c1 * 4 + r1) * 16 + (c2 * 4 + r2)) / 256;
          const ap = clamp((p - idx * 0.45) / 0.55);
          if (ap <= 0) continue;
          const isTrue = c2 === c1 + TRUE_OFFSET[0] && r2 === r1 + TRUE_OFFSET[1];
          const [x2, y2] = cellCenter(G2, c2, r2);
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2 + 26 + ((c1 * 7 + r1 * 13 + c2 * 3 + r2) % 5) * 8;
          ctx.strokeStyle = isTrue ? `rgba(192,57,43,${0.6 * ap * dim})` : `rgba(192,57,43,${0.13 * ap * dim})`;
          ctx.lineWidth = isTrue ? 3 : 1.5;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.quadraticCurveTo(mx, my, x2, y2);
          ctx.stroke();
        }
      }
    }
  }
}

// ── hook: the suspect and the empty slot he left ──
function drawHookMarks(ctx, env) {
  const fade = env.reached('allpairs') ? 1 - clamp(env.phase('allpairs').p * 3) : 1;
  if (fade <= 0) return;
  const [sx, sy] = cellCenter(G1, SUSPECT[0], SUSPECT[1]);
  const [ex, ey] = cellCenter(G2, SUSPECT[0], SUSPECT[1]);
  ctx.save();
  ctx.globalAlpha *= fade;
  // suspect circle
  ctx.strokeStyle = RED;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(sx, sy, CW / 2 + 10, CH / 2 + 10, 0, 0, TAU);
  ctx.stroke();
  tag(ctx, 'SUSPECT', sx, sy + CH / 2 + 44, { size: 36, col: '#FF8A7A' });
  // empty slot in frame 2
  ctx.setLineDash([10, 8]);
  ctx.strokeStyle = 'rgba(232,220,192,0.7)';
  ctx.lineWidth = 3;
  ctx.strokeRect(ex - CW / 2, ey - CH / 2, CW, CH);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(10,7,5,0.55)';
  ctx.fillRect(ex - CW / 2, ey - CH / 2, CW, CH);
  tag(ctx, 'GONE', ex, ey + CH / 2 + 44, { size: 36 });
  // dashed arrow between them
  ctx.strokeStyle = 'rgba(255,138,122,0.8)';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(sx + CW / 2 + 16, sy);
  ctx.lineTo(ex - CW / 2 - 16, ey);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

// ── estimate state ──
function estimatePos(env) {
  // continuous lens target in frame-2 grid coordinates
  if (env.reached('converge') || env.reached('contrast') || env.reached('lock')) return cellCenter(G2, PATH[3][0], PATH[3][1]);
  if (env.reached('iter')) {
    const p = clamp(env.phase('iter').p * 1.08);
    const q = Math.min(2.999, p * 3);
    const i = Math.floor(q);
    const f = easeInOut(q - i);
    const a = cellCenter(G2, PATH[i][0], PATH[i][1]);
    const b = cellCenter(G2, PATH[i + 1][0], PATH[i + 1][1]);
    return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)];
  }
  if (env.reached('lookup') || env.reached('gru')) return cellCenter(G2, PATH[0][0], PATH[0][1]);
  return null;
}

function iterationCount(env) {
  if (env.reached('contrast') || env.reached('lock')) return 12;
  if (env.reached('converge')) return Math.min(12, 4 + Math.floor(clamp(env.phase('converge').p) * 8.99));
  if (env.reached('iter')) return Math.min(4, 1 + Math.floor(clamp(env.phase('iter').p * 1.08) * 3.99));
  if (env.reached('gru') || env.reached('lookup')) return 1;
  return 0;
}

// ── lookup window, dimming, magnifier ──
function drawLookup(ctx, t, env) {
  const pos = estimatePos(env);
  if (!pos) return;
  const inLookup = env.reached('lookup');
  // slide the lens in from the right during the lookup beat
  let lx = pos[0], ly = pos[1];
  if (!env.reached('gru') && env.reached('lookup')) {
    const k = easeOut(clamp(env.phase('lookup').p * 2.2));
    lx = lerp(1180, pos[0], k);
    ly = lerp(pos[1] - 120, pos[1], k);
  }
  // dim everything outside the lookup neighborhood
  if (inLookup) {
    const c = Math.round((pos[0] - G2.x - CW / 2) / (CW + GAP));
    const r = Math.round((pos[1] - G2.y - CH / 2) / (CH + GAP));
    const c0 = Math.max(0, c - 1), c1 = Math.min(3, c + 1);
    const r0 = Math.max(0, r - 1), r1 = Math.min(3, r + 1);
    const wx = G2.x + c0 * (CW + GAP) - 8;
    const wy = G2.y + r0 * (CH + GAP) - 8;
    const ww = (c1 - c0 + 1) * (CW + GAP) - GAP + 16;
    const wh = (r1 - r0 + 1) * (CH + GAP) - GAP + 16;
    ctx.fillStyle = 'rgba(8,5,3,0.5)';
    ctx.fillRect(70, 150, 940, wy - 150);
    ctx.fillRect(70, wy + wh, 940, 980 - wy - wh);
    ctx.fillRect(70, wy, wx - 70, wh);
    ctx.fillRect(wx + ww, wy, 1010 - wx - ww, wh);
    // multi-scale lookup frames (pyramid levels)
    const scales = [[ww, wh, 4], [ww * 0.62, wh * 0.62, 3], [ww * 0.34, wh * 0.34, 2]];
    scales.forEach(([sw, sh, lw], i) => {
      ctx.strokeStyle = `rgba(232,220,192,${0.85 - i * 0.22})`;
      ctx.lineWidth = lw;
      ctx.setLineDash([12 - i * 3, 9]);
      ctx.strokeRect(pos[0] - sw / 2, pos[1] - sh / 2, sw, sh);
    });
    ctx.setLineDash([]);
    tag(ctx, 'LOCAL LOOKUP', pos[0], wy - 34, { size: 36, col: LAMP, edge: 'rgba(255,217,160,0.5)' });
  }
  // magnifying glass
  ctx.save();
  ctx.translate(lx, ly);
  // handle
  ctx.save();
  ctx.rotate(0.72);
  rr(ctx, 62, -13, 150, 26, 13);
  const hg = ctx.createLinearGradient(62, 0, 212, 0);
  hg.addColorStop(0, '#6B4A2F');
  hg.addColorStop(1, '#3A2417');
  ctx.fillStyle = hg;
  ctx.fill();
  ctx.strokeStyle = '#0E0906';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
  // lens glass
  ctx.fillStyle = 'rgba(255,235,190,0.10)';
  ctx.beginPath();
  ctx.arc(0, 0, 95, 0, TAU);
  ctx.fill();
  // rim
  const rg = ctx.createLinearGradient(-95, -95, 95, 95);
  rg.addColorStop(0, '#E8CE7A');
  rg.addColorStop(0.5, BRASS);
  rg.addColorStop(1, '#6B4A2F');
  ctx.strokeStyle = rg;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(0, 0, 95, 0, TAU);
  ctx.stroke();
  // glint
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 78, -2.5, -1.7);
  ctx.stroke();
  ctx.restore();
}

// ── sticky notes + case counter ──
function drawNotes(ctx, env) {
  const n = iterationCount(env);
  const fade = env.reached('contrast') ? 1 - clamp(env.phase('contrast').p * 3) : 1;
  if (fade <= 0 || n === 0) return;
  ctx.save();
  ctx.globalAlpha *= fade;
  for (let i = 0; i < Math.min(4, n); i++) {
    const cell = PATH[Math.min(i, 3)];
    const x = 320 + i * 160;
    const y = 630;
    const ap = easeOutBack(clamp((n - i) * 1.5));
    ctx.save();
    ctx.translate(x + 65, y + 55);
    ctx.rotate((i % 2 ? 1 : -1) * 0.04);
    ctx.scale(ap, ap);
    ctx.translate(-(x + 65), -(y + 55));
    rr(ctx, x, y, 130, 110, 4);
    ctx.fillStyle = STICKY;
    ctx.fill();
    ctx.strokeStyle = 'rgba(26,18,12,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // tape
    ctx.fillStyle = 'rgba(232,220,192,0.5)';
    ctx.fillRect(x + 40, y - 8, 50, 16);
    text(ctx, `IT ${i + 1}`, x + 65, y + 44, { size: 36, weight: 800, family: 'mono', color: INK, align: 'center' });
    text(ctx, `(${cell[0]},${cell[1]})`, x + 65, y + 88, { size: 36, weight: 700, family: 'mono', color: DEEP_RED, align: 'center' });
    ctx.restore();
  }
  ctx.restore();
}

function drawCounter(ctx, env) {
  let str = 'CASE FILE · OPEN';
  if (env.reached('lock')) str = 'CASE CLOSED';
  else if (env.reached('contrast')) str = 'ITERATION 12 · CONVERGED';
  else if (env.reached('converge')) str = `ITERATION ${iterationCount(env)} · WALKING`;
  else if (env.reached('iter')) str = `ITERATION ${iterationCount(env)} · UPDATE`;
  else if (env.reached('gru')) str = 'ITERATION 1 · GRU UPDATE';
  else if (env.reached('lookup')) str = 'ITERATION 1 · LOOKUP';
  else if (env.reached('memory')) str = 'VOLUME PINNED · FIXED';
  else if (env.reached('allpairs')) str = 'CORRELATING ALL PAIRS';
  tag(ctx, str, 540, 182, { size: 36, col: LAMP, edge: 'rgba(255,217,160,0.45)' });
}

// ── memory beat: fixed volume + padlock ──
function drawMemoryMarks(ctx, env) {
  if (!env.reached('memory') || env.reached('lookup')) return;
  const p = easeOutBack(clamp(env.phase('memory').p * 2.5));
  ctx.save();
  ctx.globalAlpha *= clamp(p);
  tag(ctx, 'ACCURATE · MEMORY-HUNGRY', 540, 700, { size: 36, col: '#FF8A7A' });
  // padlock
  const x = 920, y = 880;
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(x, y - 26, 20, Math.PI, 0);
  ctx.stroke();
  rr(ctx, x - 30, y - 26, 60, 48, 8);
  ctx.fillStyle = BRASS;
  ctx.fill();
  ctx.strokeStyle = '#0E0906';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y - 6, 6, 0, TAU);
  ctx.fill();
  ctx.fillRect(x - 3, y - 6, 6, 14);
  tag(ctx, 'FIXED', x, y + 52, { size: 36 });
  ctx.restore();
}

// ── GRU beat: the update box and its inputs ──
function drawGRU(ctx, env) {
  if (!env.reached('gru') || env.reached('iter')) return;
  const p = easeOutBack(clamp(env.phase('gru').p * 2.2));
  const fade = env.reached('iter') ? 0 : 1;
  ctx.save();
  ctx.globalAlpha *= clamp(p) * fade;
  const bx = 430, by = 810, bw = 220, bh = 90;
  rr(ctx, bx, by, bw, bh, 12);
  ctx.fillStyle = 'rgba(12,8,6,0.92)';
  ctx.fill();
  ctx.strokeStyle = RED;
  ctx.lineWidth = 4;
  ctx.stroke();
  text(ctx, 'GRU', bx + bw / 2, by + 58, { size: 44, weight: 800, family: 'display', color: CREAM, align: 'center' });
  const inputs = [['CONTEXT', 786], ['PREV FLOW', 836], ['LOOKUP', 886]];
  inputs.forEach(([label, y]) => {
    tag(ctx, label, 408, y, { size: 36, align: 'right' });
    ctx.strokeStyle = 'rgba(232,220,192,0.7)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(416, y);
    ctx.lineTo(bx - 6, by + bh / 2);
    ctx.stroke();
  });
  // output arrow toward the notes
  ctx.strokeStyle = ORANGE_OUT;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(bx + bw + 6, by + bh / 2);
  ctx.lineTo(760, 742);
  ctx.stroke();
  ctx.fillStyle = ORANGE_OUT;
  ctx.beginPath();
  ctx.moveTo(760, 742);
  ctx.lineTo(742, 748);
  ctx.lineTo(752, 762);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
const ORANGE_OUT = '#FF7A1A';

// ── converge: the string tightens ──
function drawConverge(ctx, env) {
  if (!env.reached('converge') || env.reached('contrast')) return;
  const p = easeInOut(clamp(env.phase('converge').p * 1.2));
  const [x1, y1] = cellCenter(G1, SUSPECT[0], SUSPECT[1]);
  const [x2, y2] = cellCenter(G2, PATH[3][0], PATH[3][1]);
  const sag = lerp(70, 6, p);
  ctx.strokeStyle = `rgba(255,90,60,${0.5 + 0.5 * p})`;
  ctx.lineWidth = 3 + 4 * p;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + sag, x2, y2);
  ctx.stroke();
  if (p > 0.6) {
    tag(ctx, 'CONVERGED · FLOW LOCKED', 540, 830, { size: 36, col: '#FF8A7A' });
  }
}

// ── contrast: one high-res field, no pyramid restart ──
function drawContrast(ctx, env) {
  if (!env.reached('contrast') || env.reached('lock')) return;
  const p = easeOutBack(clamp(env.phase('contrast').p * 2));
  ctx.save();
  ctx.globalAlpha *= clamp(p);
  rr(ctx, 140, 620, 800, 300, 14);
  ctx.fillStyle = 'rgba(10,7,5,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(192,57,43,0.7)';
  ctx.lineWidth = 4;
  ctx.stroke();
  tag(ctx, 'ONE FIELD · HIGH RES · REFINED IN PLACE', 540, 592, { size: 36, col: LAMP, edge: 'rgba(255,217,160,0.45)' });
  // uniform flow arrows
  const ang = Math.atan2(-1, 2);
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 3; j++) {
      const x = 210 + i * 62;
      const y = 680 + j * 80;
      const ex = x + Math.cos(ang) * 34;
      const ey = y + Math.sin(ang) * 34;
      ctx.strokeStyle = '#FF7A1A';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - Math.cos(ang - 0.5) * 12, ey - Math.sin(ang - 0.5) * 12);
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - Math.cos(ang + 0.5) * 12, ey - Math.sin(ang + 0.5) * 12);
      ctx.stroke();
    }
  }
  // crossed-out pyramid sketch
  const px = 830, py = 760;
  ctx.strokeStyle = 'rgba(232,220,192,0.6)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(px, py - 70);
  ctx.lineTo(px + 62, py + 40);
  ctx.lineTo(px - 62, py + 40);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(px - 34, py - 6);
  ctx.lineTo(px + 34, py - 6);
  ctx.moveTo(px - 16, py - 38);
  ctx.lineTo(px + 16, py - 38);
  ctx.stroke();
  ctx.strokeStyle = RED;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px - 46, py - 56);
  ctx.lineTo(px + 46, py + 30);
  ctx.moveTo(px + 46, py - 56);
  ctx.lineTo(px - 46, py + 30);
  ctx.stroke();
  ctx.restore();
}

// ── desk, lamp, closing ──
function drawDesk(ctx) {
  const g = ctx.createLinearGradient(0, 980, 0, 1160);
  g.addColorStop(0, '#2A1B12');
  g.addColorStop(1, '#170F0A');
  ctx.fillStyle = g;
  ctx.fillRect(0, 980, W, 180);
  ctx.fillStyle = 'rgba(255,217,160,0.08)';
  ctx.fillRect(0, 980, W, 4);
  // case folder
  ctx.save();
  ctx.translate(300, 1064);
  ctx.rotate(-0.03);
  rr(ctx, -130, -40, 260, 84, 6);
  ctx.fillStyle = '#C9A86A';
  ctx.fill();
  ctx.strokeStyle = 'rgba(26,18,12,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = CREAM;
  ctx.fillRect(-110, -52, 200, 20);
  ctx.fillStyle = 'rgba(26,18,12,0.55)';
  ctx.fillRect(-100, -46, 120, 4);
  ctx.fillRect(-100, -38, 90, 4);
  text(ctx, 'CASE 2020', 0, 16, { size: 36, weight: 800, family: 'mono', color: INK, align: 'center' });
  ctx.restore();
  // cold coffee
  ctx.save();
  ctx.translate(800, 1052);
  rr(ctx, -34, -40, 68, 80, 10);
  ctx.fillStyle = '#6E2B2B';
  ctx.fill();
  ctx.strokeStyle = '#0E0906';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = '#6E2B2B';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(40, 0, 20, -1.2, 1.2);
  ctx.stroke();
  ctx.fillStyle = '#2A170F';
  ctx.beginPath();
  ctx.ellipse(0, -38, 32, 8, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  // scattered prints
  [[560, 1080, 0.2], [640, 1100, -0.15], [950, 1070, 0.1]].forEach(([x, y, rot], i) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    rr(ctx, -40, -28, 80, 56, 3);
    ctx.fillStyle = CREAM;
    ctx.fill();
    ctx.fillStyle = 'rgba(40,30,20,0.5)';
    ctx.fillRect(-32, -20, 64, 36);
    ctx.restore();
  });
}

function drawLamp(ctx, t) {
  // arm + shade in the top-right corner
  ctx.strokeStyle = '#0E0906';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(1030, 96);
  ctx.lineTo(940, 128);
  ctx.stroke();
  ctx.fillStyle = '#1F2A1E';
  ctx.beginPath();
  ctx.moveTo(856, 176);
  ctx.lineTo(924, 176);
  ctx.lineTo(906, 122);
  ctx.lineTo(874, 122);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 3;
  ctx.stroke();
  // bulb glow
  ctx.save();
  ctx.shadowColor = LAMP;
  ctx.shadowBlur = 30;
  ctx.fillStyle = LAMP;
  ctx.beginPath();
  ctx.ellipse(890, 178, 26, 8, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  // light cone onto the board
  const cg = ctx.createLinearGradient(0, 180, 0, 980);
  cg.addColorStop(0, 'rgba(255,217,160,0.13)');
  cg.addColorStop(1, 'rgba(255,217,160,0.02)');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(862, 180);
  ctx.lineTo(918, 180);
  ctx.lineTo(820, 980);
  ctx.lineTo(260, 980);
  ctx.closePath();
  ctx.fill();
  // warm pool at board center
  const pg = ctx.createRadialGradient(540, 560, 60, 540, 560, 430);
  pg.addColorStop(0, 'rgba(255,220,160,0.10)');
  pg.addColorStop(1, 'rgba(255,220,160,0)');
  ctx.fillStyle = pg;
  ctx.fillRect(70, 150, 940, 830);
}

function drawClosing(ctx, env) {
  if (!env.reached('lock')) return;
  const p = clamp(env.cue('lock', 'correlate') / 0.45);
  if (p <= 0) return;
  const s = easeOutBack(p);
  ctx.save();
  ctx.translate(540, 500);
  ctx.scale(s, s);
  ctx.translate(-540, -500);
  rr(ctx, 140, 380, 800, 240, 16);
  ctx.fillStyle = 'rgba(10,7,5,0.94)';
  ctx.fill();
  ctx.strokeStyle = RED;
  ctx.lineWidth = 4;
  ctx.stroke();
  bigType(ctx, 'correlate once, everywhere', 540, 462, { size: 52, weight: 800, family: 'display', color: CREAM, p: clamp(env.cue('lock', 'once') / 0.5), mode: 'rise' });
  bigType(ctx, 'then look close', 540, 540, { size: 52, weight: 800, family: 'display', color: '#FF8A7A', p: clamp(env.cue('lock', 'look') / 0.5), mode: 'rise' });
  const p3 = clamp(env.cue('lock', 'around') / 0.5);
  if (p3 > 0) {
    text(ctx, 'ALL-PAIRS · RECURRENT REFINEMENT', 540, 592, { size: 36, weight: 700, family: 'mono', color: LAMP, align: 'center', alpha: p3 });
  }
  ctx.restore();
}

export default defineVideo({
  id: 135,
  accent: 'rose',
  backdrop: false,
  draw(ctx, t, env) {
    drawRoom(ctx, t);
    drawBoard(ctx, t);
    drawGrids(ctx, env);
    drawStrings(ctx, env);
    drawHookMarks(ctx, env);
    drawMemoryMarks(ctx, env);
    drawLookup(ctx, t, env);
    drawNotes(ctx, env);
    drawGRU(ctx, env);
    drawConverge(ctx, env);
    drawContrast(ctx, env);
    drawCounter(ctx, env);
    drawLamp(ctx, t);
    drawDesk(ctx);
    drawClosing(ctx, env);
    // night below the desk: caption + meta bands stay dark
    const g = ctx.createLinearGradient(0, 1100, 0, 1240);
    g.addColorStop(0, 'rgba(12,8,6,0)');
    g.addColorStop(1, 'rgba(12,8,6,1)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 1100, W, 140);
    ctx.fillStyle = NIGHT;
    ctx.fillRect(0, 1240, W, H - 1240);
    vignette(ctx, 0.5);
  },
});
