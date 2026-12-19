// Q136 · "The books never move" — format: cost-tokenizer.
// A bright minimal library: thick cost-volume books on white shelves, a scanner arch that
// patchifies a book into tokens, a cost-memory panel of latent tokens, and a researcher
// terminal whose queries pulse up to the fixed memory. Books (keys/values) never move;
// only the query pulses and the crop window move. All timing keys off env cues.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  text, setFont, rr, bigType, vignette,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const WALL = '#F4F5F7';
const WALL2 = '#E8EAEE';
const LINE = '#C9CDD4';
const INK = '#1A1D23';
const GRAY = '#6B7280';
const VIOLET = '#7C3AED';
const VIOLET_D = '#5B21B6';
const FLOOR = '#14161A';

// cost-memory panel: 4x3 token grid
const CELL = 56, CGAP = 8;
const GRID = { x: 428, y: 254 }; // top-left of first cell
const cellCenter = (c, r) => [GRID.x + c * (CELL + CGAP) + CELL / 2, GRID.y + r * (CELL + CGAP) + CELL / 2];
const PANEL = { x: 404, y: 230, w: 272, h: 208 };

// the cost-volume book on the scanner table, cut into 4x3 patches
const BOOK = { x: 450, y: 690, w: 180, h: 60 };
const patchCenter = (i, j) => [BOOK.x + 22.5 + i * 45, BOOK.y + 10 + j * 20];

function tag(ctx, str, x, y, o = {}) {
  const { size = 36, col = INK, bg = 'rgba(255,255,255,0.92)', align = 'center', padX = 16, padY = 9, edge = 'rgba(124,58,237,0.45)' } = o;
  setFont(ctx, { size, weight: 700, family: 'mono' });
  const w = ctx.measureText(str).width + padX * 2;
  const h = size + padY * 2;
  const bx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  rr(ctx, bx, y - h / 2, w, h, 10);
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
  const g = ctx.createLinearGradient(0, 0, 0, 1000);
  g.addColorStop(0, WALL);
  g.addColorStop(1, WALL2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 1000);
  // wall panel seams
  ctx.strokeStyle = 'rgba(107,114,128,0.18)';
  ctx.lineWidth = 2;
  for (const x of [340, 740]) {
    ctx.beginPath();
    ctx.moveTo(x, 120);
    ctx.lineTo(x, 1000);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 1000);
  ctx.lineTo(W, 1000);
  ctx.stroke();
  // dark glossy floor
  const fg = ctx.createLinearGradient(0, 1000, 0, 1150);
  fg.addColorStop(0, '#3A3F47');
  fg.addColorStop(1, FLOOR);
  ctx.fillStyle = fg;
  ctx.fillRect(0, 1000, W, 150);
  ctx.fillStyle = FLOOR;
  ctx.fillRect(0, 1150, W, H - 1150);
  // faint floor reflection of the wall light
  const rg = ctx.createLinearGradient(0, 1000, 0, 1080);
  rg.addColorStop(0, 'rgba(244,245,247,0.10)');
  rg.addColorStop(1, 'rgba(244,245,247,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 1000, W, 80);
  // dust motes
  const r = rng(17);
  for (let i = 0; i < 22; i++) {
    const x = (r() * W + t * (6 + r() * 10)) % W;
    const y = 160 + r() * 800 + Math.sin(t * 0.5 + i) * 14;
    ctx.fillStyle = `rgba(107,114,128,${0.10 + r() * 0.10})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.5 + r() * 2, 0, TAU);
    ctx.fill();
  }
}

function drawShelf(ctx, x0, seed) {
  const r = rng(seed);
  const rows = [300, 460, 620, 780];
  rows.forEach((y, ri) => {
    // shelf board
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x0, y, 270, 12);
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 2;
    ctx.strokeRect(x0, y, 270, 12);
    // books standing on the board
    let bx = x0 + 10;
    for (let i = 0; i < 6; i++) {
      const bw = 30 + Math.floor(r() * 14);
      const bh = 90 + Math.floor(r() * 40);
      const violet = r() < 0.18;
      ctx.fillStyle = violet ? VIOLET : i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? '#E8EAEE' : '#D5D9E0';
      ctx.fillRect(bx, y - bh, bw, bh);
      ctx.strokeStyle = violet ? VIOLET_D : LINE;
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, y - bh, bw, bh);
      // spine marks (abstract, no small text)
      ctx.strokeStyle = violet ? 'rgba(255,255,255,0.7)' : 'rgba(107,114,128,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bx + 6, y - bh + 16);
      ctx.lineTo(bx + bw - 6, y - bh + 16);
      ctx.moveTo(bx + 6, y - bh + 26);
      ctx.lineTo(bx + bw - 10, y - bh + 26);
      ctx.stroke();
      bx += bw + 6;
      if (bx > x0 + 250) break;
    }
  });
}

// ── cost memory panel ──
function tokenState(env, k) {
  // k = 0..11 token index; returns {arrived 0..1, pos}
  const i = k % 4, j = Math.floor(k / 4);
  const target = cellCenter(i, j);
  if (!env.reached('patchify')) return { arrived: 0, pos: target };
  const p = env.phase('patchify').p;
  const start = (k / 12) * 0.72;
  const f = clamp((p - start) / 0.28);
  const from = patchCenter(i, j);
  const e = easeOut(f);
  return { arrived: f, pos: [lerp(from[0], target[0], e), lerp(from[1], target[1], e) - Math.sin(e * Math.PI) * 60] };
}

function drawToken(ctx, x, y, s, alpha, chip) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.shadowColor = VIOLET;
  ctx.shadowBlur = 14;
  rr(ctx, x - s / 2, y - s / 2, s, s, 8);
  ctx.fillStyle = VIOLET;
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  rr(ctx, x - s / 2 + 5, y - s / 2 + 5, s - 10, s - 10, 5);
  ctx.stroke();
  if (chip > 0) {
    // shared codeword chip
    ctx.globalAlpha *= chip;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(x, y - 7);
    ctx.lineTo(x + 7, y);
    ctx.lineTo(x, y + 7);
    ctx.lineTo(x - 7, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawMemory(ctx, t, env) {
  // panel
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, 'COST MEMORY', 540, 214, { size: 36, weight: 800, family: 'mono', color: INK, align: 'center' });
  // empty cell slots
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 3; r++) {
      const [x, y] = cellCenter(c, r);
      rr(ctx, x - CELL / 2, y - CELL / 2, CELL, CELL, 8);
      ctx.strokeStyle = 'rgba(107,114,128,0.25)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  // tokens
  for (let k = 0; k < 12; k++) {
    const st = tokenState(env, k);
    if (st.arrived <= 0) continue;
    const chip = env.reached('embed') ? clamp((env.phase('embed').p - (k % 4) * 0.08 - Math.floor(k / 4) * 0.05) / 0.3) : 0;
    drawToken(ctx, st.pos[0], st.pos[1], 34 + 22 * st.arrived, clamp(st.arrived * 1.5), chip);
  }
  // attention curves during embed
  if (env.reached('embed') && !env.reached('agt')) {
    const p = clamp(env.phase('embed').p * 1.4);
    const pairs = [[0, 5], [1, 6], [2, 9], [3, 8], [4, 11], [0, 10]];
    pairs.forEach(([a, b], i) => {
      const ap = clamp(p * 1.5 - i * 0.12);
      if (ap <= 0) return;
      const [x1, y1] = cellCenter(a % 4, Math.floor(a / 4));
      const [x2, y2] = cellCenter(b % 4, Math.floor(b / 4));
      ctx.strokeStyle = `rgba(124,58,237,${0.4 * ap})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 7]);
      ctx.lineDashOffset = -t * 30;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo((x1 + x2) / 2, Math.min(y1, y2) - 40, x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
    });
  }
  // AGT alternating sweeps
  if (env.reached('agt') && !env.reached('decoder')) {
    const p = clamp(env.phase('agt').p);
    const cycles = p * 2;
    const phase = cycles % 1;
    const horizontal = Math.floor(cycles) % 2 === 0;
    const a = Math.sin(phase * Math.PI);
    ctx.save();
    ctx.strokeStyle = VIOLET;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.75 * a;
    if (horizontal) {
      for (let r = 0; r < 3; r++) {
        const [x0, y] = cellCenter(0, r);
        const [x1] = cellCenter(3, r);
        const k = clamp(phase * 1.6 - r * 0.15);
        ctx.beginPath();
        ctx.moveTo(x0 - CELL / 2, y);
        ctx.lineTo(lerp(x0 - CELL / 2, x1 + CELL / 2, k), y);
        ctx.stroke();
      }
    } else {
      for (let c = 0; c < 4; c++) {
        const [x, y0] = cellCenter(c, 0);
        const [, y1] = cellCenter(c, 2);
        const k = clamp(phase * 1.6 - c * 0.12);
        ctx.beginPath();
        ctx.moveTo(x, y0 - CELL / 2);
        ctx.lineTo(x, lerp(y0 - CELL / 2, y1 + CELL / 2, k));
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  // lookup crop window
  if (env.reached('lookup') && !env.reached('lock')) {
    const p = easeInOut(clamp(env.phase('lookup').p * 1.1));
    const col = lerp(0, 2, p);
    const row = lerp(0, 1, p);
    const [cx, cy] = cellCenter(col, row);
    const w = 2 * CELL + CGAP + 20;
    ctx.save();
    ctx.strokeStyle = VIOLET;
    ctx.lineWidth = 5;
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = -t * 40;
    rr(ctx, cx - w / 2 + CELL / 2 + CGAP / 2, cy - w / 2 + CELL / 2 + CGAP / 2, w, w, 12);
    ctx.stroke();
    ctx.restore();
    tag(ctx, 'LOCAL COST CROP', 540, 478, { size: 36, col: VIOLET });
    return [cx + CELL / 2 + CGAP / 2, cy + CELL / 2 + CGAP / 2];
  }
  return null;
}

// ── scanner arch + book ──
function drawScanner(ctx, t, env) {
  // table
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(420, 756, 240, 14);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.strokeRect(420, 756, 240, 14);
  // arch
  ctx.fillStyle = '#D5D9E0';
  ctx.fillRect(440, 580, 18, 176);
  ctx.fillRect(622, 580, 18, 176);
  ctx.fillRect(440, 580, 200, 18);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.strokeRect(440, 580, 18, 176);
  ctx.strokeRect(622, 580, 18, 176);
  ctx.strokeRect(440, 580, 200, 18);
  // the cost-volume book slides in during the pipeline beat
  if (env.reached('pipeline')) {
    const p = env.reached('patchify') ? 1 : easeOut(clamp(env.phase('pipeline').p * 1.5));
    const bx = lerp(-220, BOOK.x, p);
    ctx.save();
    ctx.translate(bx - BOOK.x, 0);
    rr(ctx, BOOK.x, BOOK.y, BOOK.w, BOOK.h, 6);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();
    // page lines
    ctx.strokeStyle = 'rgba(107,114,128,0.5)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(BOOK.x + 8, BOOK.y + i * 15);
      ctx.lineTo(BOOK.x + BOOK.w - 8, BOOK.y + i * 15);
      ctx.stroke();
    }
    ctx.fillStyle = VIOLET;
    ctx.fillRect(BOOK.x, BOOK.y, 10, BOOK.h);
    ctx.restore();
  }
  // strided cut lines + scan line during patchify
  if (env.reached('patchify') && !env.reached('embed')) {
    const cp = clamp(env.cue('patchify', 'strided') / 0.4);
    if (cp > 0) {
      ctx.save();
      ctx.globalAlpha *= cp;
      ctx.strokeStyle = VIOLET;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(BOOK.x + i * 45, BOOK.y - 6);
        ctx.lineTo(BOOK.x + i * 45, BOOK.y + BOOK.h + 6);
        ctx.stroke();
      }
      for (let j = 1; j < 3; j++) {
        ctx.beginPath();
        ctx.moveTo(BOOK.x - 6, BOOK.y + j * 20);
        ctx.lineTo(BOOK.x + BOOK.w + 6, BOOK.y + j * 20);
        ctx.stroke();
      }
      ctx.restore();
    }
    // scan line sweeping down the arch
    const sy = 596 + ((t * 130) % 150);
    ctx.save();
    ctx.shadowColor = VIOLET;
    ctx.shadowBlur = 16;
    ctx.strokeStyle = VIOLET;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(458, sy);
    ctx.lineTo(622, sy);
    ctx.stroke();
    ctx.restore();
  }
}

// ── desk + query terminal ──
const SCREEN = { x: 400, y: 810, w: 280, h: 120 };

function drawDesk(ctx, t, env) {
  // legs
  ctx.fillStyle = '#D5D9E0';
  ctx.fillRect(320, 956, 20, 84);
  ctx.fillRect(740, 956, 20, 84);
  // top
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(290, 930, 500, 26);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.strokeRect(290, 930, 500, 26);
  // terminal screen
  rr(ctx, SCREEN.x, SCREEN.y, SCREEN.w, SCREEN.h, 12);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 3;
  ctx.stroke();
  let l1 = 'AWAITING', l2 = 'QUERY', col = GRAY;
  if (env.reached('lookup')) { l1 = 'QUERY 12'; l2 = 'EST 18,4'; col = VIOLET; }
  else if (env.reached('ask')) { l1 = 'QUERY 07'; l2 = 'EST 15,4'; col = VIOLET; }
  else if (env.reached('decoder')) { l1 = 'QUERY 01'; l2 = 'EST 12,5'; col = VIOLET; }
  text(ctx, l1, SCREEN.x + 18, SCREEN.y + 48, { size: 36, weight: 700, family: 'mono', color: col });
  text(ctx, l2, SCREEN.x + 18, SCREEN.y + 96, { size: 36, weight: 700, family: 'mono', color: col });
  // cursor blink
  if (Math.sin(t * 6) > 0) {
    ctx.fillStyle = col;
    ctx.fillRect(SCREEN.x + 18 + (l2.length * 21.6), SCREEN.y + 66, 14, 34);
  }
}

// ── query pulses: terminal to memory (books never move) ──
function drawPulses(ctx, t, env, cropTarget) {
  const speed = env.reached('ask') ? 1.5 : 0.8;
  const target = cropTarget || [540, PANEL.y + PANEL.h - 10];
  const active = env.reached('decoder');
  for (let k = 0; k < 3; k++) {
    const age = (t * speed * 0.5 + k / 3) % 1;
    const e = easeInOut(age);
    const x = lerp(540, target[0], e) + Math.sin(age * Math.PI) * (k - 1) * 40;
    const y = lerp(SCREEN.y - 6, target[1], e);
    const a = Math.sin(age * Math.PI) * (active ? 0.95 : 0.5);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.shadowColor = VIOLET;
    ctx.shadowBlur = 16;
    ctx.fillStyle = VIOLET;
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

// ── beat tags ──
function drawBeatTag(ctx, env) {
  if (env.reached('lock')) return;
  let str = null;
  if (env.reached('lookup')) str = null; // crop tag drawn in drawMemory
  else if (env.reached('ask')) str = 'BETTER QUESTIONS · SHARPER FLOW';
  else if (env.reached('decoder')) str = 'GRU DECODER · ITERATIVE';
  else if (env.reached('agt')) str = 'ALTERNATE GROUP TRANSFORMER';
  else if (env.reached('embed')) str = 'SHARED CODEWORDS · COMPRESSED';
  else if (env.reached('patchify')) str = 'PATCHIFY · STRIDED CONV';
  else if (env.reached('pipeline')) str = 'TWO FRAMES · ALL-PAIRS COST MAPS';
  if (str) tag(ctx, str, 540, 148, { size: 36, col: VIOLET });
  // fixed keys/values tags during lookup
  if (env.reached('lookup') && !env.reached('lock')) {
    tag(ctx, 'KEYS · FIXED', 195, 905, { size: 36, col: INK });
    tag(ctx, 'VALUES · FIXED', 885, 905, { size: 36, col: INK });
  }
}

// ── closing ──
function drawClosing(ctx, env) {
  if (!env.reached('lock')) return;
  const p = clamp(env.cue('lock', 'encode') / 0.45);
  if (p <= 0) return;
  const s = easeOutBack(p);
  ctx.save();
  ctx.translate(540, 500);
  ctx.scale(s, s);
  ctx.translate(-540, -500);
  ctx.save();
  ctx.shadowColor = 'rgba(26,29,35,0.25)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 10;
  rr(ctx, 180, 360, 720, 280, 18);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 3;
  rr(ctx, 180, 360, 720, 280, 18);
  ctx.stroke();
  ctx.fillStyle = VIOLET;
  ctx.fillRect(180, 360, 10, 280);
  bigType(ctx, 'encode the cost once', 540, 452, { size: 52, weight: 800, family: 'display', color: INK, p: clamp(env.cue('lock', 'once') / 0.5), mode: 'rise' });
  bigType(ctx, 'query it many times', 540, 532, { size: 52, weight: 800, family: 'display', color: VIOLET, p: clamp(env.cue('lock', 'query') / 0.5), mode: 'rise' });
  const p3 = clamp(env.cue('lock', 'fixed') / 0.5);
  if (p3 > 0) {
    text(ctx, 'FIXED MEMORY · MOVING QUESTIONS', 540, 598, { size: 36, weight: 700, family: 'mono', color: GRAY, align: 'center', alpha: p3 });
  }
  ctx.restore();
}

export default defineVideo({
  id: 136,
  accent: 'violet',
  backdrop: false,
  draw(ctx, t, env) {
    drawRoom(ctx, t);
    drawShelf(ctx, 60, 51);
    drawShelf(ctx, 750, 87);
    const cropTarget = drawMemory(ctx, t, env);
    drawScanner(ctx, t, env);
    drawDesk(ctx, t, env);
    drawPulses(ctx, t, env, cropTarget);
    drawBeatTag(ctx, env);
    drawClosing(ctx, env);
    // corner shadow keeps the float rail legible on the bright wall
    const cg = ctx.createRadialGradient(1080, 1120, 60, 1080, 1120, 380);
    cg.addColorStop(0, 'rgba(20,22,26,0.5)');
    cg.addColorStop(1, 'rgba(20,22,26,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(700, 740, 380, 380);
    vignette(ctx, 0.18);
  },
});
