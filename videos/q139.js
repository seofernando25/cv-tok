// Q139 · "Roll the board. Mind the mask." — format: shifting-puzzle.
// World: a dark puzzle board, 8x8 bright tiles coloured by original quadrant (A/B/C/D).
// The demo really performs Swin's cyclic shift: every tile rolls up-left by 2 (half the 4x4
// window) with edge wrap-around, window partitions stay fixed, translucent walls appear between
// tiles from different original regions, valid attention pairs connect inside same-colour
// patches, blocked pairs stop dead at the walls, then the roll is reversed.
// Paper config (7x7 window, shift 3) is called out in the HUD; the board uses 4x4 / shift 2
// so every tile stays visible. All timings key off env phases.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, text, rr, vignette, grain,
} from '../lib/kit.js';

const X0 = 121;
const Y0 = 250;
const TILE = 96;
const GAP = 10;
const PITCH = TILE + GAP;          // 106
const WIN = 4 * TILE + 3 * GAP;    // 414 — one 4x4 window
const WSTEP = WIN + GAP;           // 424
const BOARD = 2 * WSTEP - GAP;     // 838
const SHIFT = 2;                   // half the window

const COLORS = ['#FF4D6A', '#FFC247', '#4DA8FF', '#3DFFA2']; // A B C D
const LIGHTS = ['#FF8FA3', '#FFD97A', '#8CC4FF', '#8DFFC7'];
const LETTERS = ['A', 'B', 'C', 'D'];
const INK = '#F4F1EA';
const DIM = '#8A8D9C';
const AMBER = '#FFC247';
const RED = '#FF4D6A';
const GREEN = '#3DFFA2';
const MINUS = '\u2212';

const quadrantOf = (r, c) => (r < 4 ? 0 : 2) + (c < 4 ? 0 : 1);
const mod8 = (v) => ((v % 8) + 8) % 8;

// window origins
const winX = (wc) => X0 + wc * WSTEP;
const winY = (wr) => Y0 + wr * WSTEP;

// the 8 internal walls (one vertical + one horizontal per window, at local 1|2 boundary)
const WALLS = [];
for (let wr = 0; wr < 2; wr++) {
  for (let wc = 0; wc < 2; wc++) {
    WALLS.push({ x1: winX(wc) + 207, y1: winY(wr), x2: winX(wc) + 207, y2: winY(wr) + WIN, v: true, wr, wc });
    WALLS.push({ x1: winX(wc), y1: winY(wr) + 207, x2: winX(wc) + WIN, y2: winY(wr) + 207, v: false, wr, wc });
  }
}

// valid attention pairs after the roll: within each local 2x2 patch of each window
const VALID = [];
for (let wr = 0; wr < 2; wr++) {
  for (let wc = 0; wc < 2; wc++) {
    for (let br = 0; br < 2; br++) {
      for (let bc = 0; bc < 2; bc++) {
        const cells = [];
        for (let dr = 0; dr < 2; dr++) for (let dc = 0; dc < 2; dc++) cells.push([wr * 4 + br * 2 + dr, wc * 4 + bc * 2 + dc]);
        for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) VALID.push({ a: cells[i], b: cells[j], wr, wc });
      }
    }
  }
}

// blocked attempts per window: cross-patch pairs that must stop at a wall
const BLOCKED = [];
for (let wr = 0; wr < 2; wr++) {
  for (let wc = 0; wc < 2; wc++) {
    const L = (lr, lc) => [wr * 4 + lr, wc * 4 + lc];
    BLOCKED.push({ a: L(0, 0), b: L(0, 3), wr, wc });
    BLOCKED.push({ a: L(0, 0), b: L(3, 0), wr, wc });
    BLOCKED.push({ a: L(0, 0), b: L(3, 3), wr, wc });
  }
}

const tileCX = (r, c) => X0 + c * PITCH + TILE / 2;
const tileCY = (r, c) => Y0 + r * PITCH + TILE / 2;

function rollAt(env) {
  if (env.reached('lock')) return 0;
  if (env.reached('unroll')) {
    const ph = env.phase('unroll');
    return 1 - easeInOut(clamp(ph.local / (ph.dur * 0.8)));
  }
  if (env.reached('roll')) {
    const ph = env.phase('roll');
    return easeInOut(clamp(ph.local / (ph.dur * 0.8)));
  }
  return 0;
}

function zoomAt(env) {
  if (!env.is('matrix')) return { z: 1, cx: W / 2, cy: H / 2 };
  const ph = env.phase('matrix');
  const inP = easeInOut(clamp(ph.local / (ph.dur * 0.22)));
  const outP = easeInOut(clamp((ph.local - ph.dur * 0.78) / (ph.dur * 0.22)));
  return { z: 1 + 0.45 * inP * (1 - outP), cx: winX(0) + 207, cy: winY(0) + 207, k: inP * (1 - outP) };
}

// ── helpers ──────────────────────────────────────────────────────────────────
function label(ctx, str, x, y, o = {}) {
  const { size = 36, col = DIM, align = 'center', alpha = 1, weight = 700, family = 'mono', blur = 0 } = o;
  if (alpha <= 0) return;
  ctx.save();
  if (blur) { ctx.shadowColor = col; ctx.shadowBlur = blur; }
  text(ctx, str, x, y, { size, family, weight, color: col, align, alpha });
  ctx.restore();
}

function pill(ctx, str, x, y, col, alpha, size = 40) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = `700 ${size}px ui-monospace, Menlo, monospace`;
  const w = ctx.measureText(str).width + 28;
  rr(ctx, x - w / 2, y - size * 0.86, w, size * 1.32, 12);
  ctx.fillStyle = 'rgba(8,5,12,0.78)';
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  label(ctx, str, x, y, { size, col, alpha, blur: 8 });
}

function drawTile(ctx, x, y, qi, scale, alpha) {
  if (alpha <= 0 || scale <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x + TILE / 2, y + TILE / 2);
  ctx.scale(scale, scale);
  ctx.translate(-TILE / 2, -TILE / 2);
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  rr(ctx, 5, 7, TILE, TILE, 14);
  ctx.fill();
  const g = ctx.createLinearGradient(0, 0, 0, TILE);
  g.addColorStop(0, LIGHTS[qi]);
  g.addColorStop(1, COLORS[qi]);
  rr(ctx, 0, 0, TILE, TILE, 14);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.30)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.40)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(16, 7);
  ctx.lineTo(TILE - 16, 7);
  ctx.stroke();
  text(ctx, LETTERS[qi], TILE / 2, TILE / 2 + 16, { size: 44, weight: 800, family: 'display', color: 'rgba(12,8,16,0.85)', align: 'center' });
  ctx.restore();
}

function firstCrossing(ax, ay, bx, by, wx0, wy0) {
  const wx = wx0 + 207;
  const hy = wy0 + 207;
  let best = null;
  if ((ax - wx) * (bx - wx) < 0) {
    const t = (wx - ax) / (bx - ax);
    const y = ay + t * (by - ay);
    if (y >= wy0 && y <= wy0 + WIN) best = { t, x: wx, y };
  }
  if ((ay - hy) * (by - hy) < 0) {
    const t = (hy - ay) / (by - ay);
    const x = ax + t * (bx - ax);
    if (x >= wx0 && x <= wx0 + WIN && (!best || t < best.t)) best = { t, x, y: hy };
  }
  return best;
}

// ── board ────────────────────────────────────────────────────────────────────
function drawBoard(ctx, t, env, rollP) {
  const zoom = zoomAt(env);
  const wiggle = env.is('hook') ? 0.006 * Math.sin(t * 7.3) : 0;
  ctx.save();
  ctx.translate(zoom.cx, zoom.cy);
  ctx.scale(zoom.z, zoom.z);
  ctx.translate(-zoom.cx, -zoom.cy);
  ctx.translate(X0 + BOARD / 2, Y0 + BOARD / 2);
  ctx.rotate(wiggle);
  ctx.translate(-(X0 + BOARD / 2), -(Y0 + BOARD / 2));

  // board slab
  rr(ctx, X0 - 16, Y0 - 16, BOARD + 32, BOARD + 32, 26);
  ctx.fillStyle = '#140F1A';
  ctx.fill();

  ctx.save();
  rr(ctx, X0 - 10, Y0 - 10, BOARD + 20, BOARD + 20, 18);
  ctx.clip();

  // tiles (with wrap-around copies while rolling)
  const boardP = env.phase('board');
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const qi = quadrantOf(r, c);
      let pop = 1;
      if (env.is('board')) pop = 0.55 + 0.45 * easeOutBack(clamp((boardP.local - (r * 8 + c) * 0.014) / 0.35));
      const fr = mod8(r - SHIFT * rollP);
      const fc = mod8(c - SHIFT * rollP);
      for (const dr of [-8, 0, 8]) {
        for (const dc of [-8, 0, 8]) {
          const pr = fr + dr;
          const pc = fc + dc;
          if (pr < -1.05 || pr > 8.05 || pc < -1.05 || pc > 8.05) continue;
          drawTile(ctx, X0 + pc * PITCH, Y0 + pr * PITCH, qi, Math.max(0.01, pop), clamp(pop * 1.3));
        }
      }
    }
  }

  // window outlines (partitions never move)
  const probPulse = env.is('problem') ? 0.5 + 0.5 * Math.sin(t * 6) : 0;
  for (let wr = 0; wr < 2; wr++) {
    for (let wc = 0; wc < 2; wc++) {
      let a = 0.35;
      let col = 'rgba(255,255,255,0.85)';
      if (env.is('regular')) {
        const rp = easeOut(clamp((env.phase('regular').local - (wr * 2 + wc) * 0.12) / 0.4));
        a = 0.35 + 0.45 * rp;
      }
      if (env.is('problem')) { col = AMBER; a = 0.45 + 0.4 * probPulse; }
      if (env.is('mask') || env.is('matrix') || env.is('attend')) { col = 'rgba(255,255,255,0.9)'; a = 0.5; }
      if (env.is('lock')) a = 0.15;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = col;
      ctx.lineWidth = 5;
      rr(ctx, winX(wc) - 6, winY(wr) - 6, WIN + 12, WIN + 12, 14);
      ctx.stroke();
      ctx.restore();
    }
  }

  // regular-window attention web (only meaningful when unrolled)
  const webA = webAlpha(env, rollP);
  if (webA > 0.01 && rollP < 0.02) {
    for (let wr = 0; wr < 2; wr++) {
      for (let wc = 0; wc < 2; wc++) {
        ctx.save();
        ctx.globalAlpha = webA * 0.14;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 16; i++) {
          for (let j = i + 1; j < 16; j++) {
            const r1 = wr * 4 + ((i / 4) | 0);
            const c1 = wc * 4 + (i % 4);
            const r2 = wr * 4 + ((j / 4) | 0);
            const c2 = wc * 4 + (j % 4);
            ctx.moveTo(tileCX(r1, c1), tileCY(r1, c1));
            ctx.lineTo(tileCX(r2, c2), tileCY(r2, c2));
          }
        }
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // walls between invalid pairs
  let wallA = clamp((rollP - 0.85) / 0.15);
  if (env.is('problem')) wallA = 0;
  if (env.is('mask')) {
    const ph = env.phase('mask');
    wallA = 1;
    for (let i = 0; i < WALLS.length; i++) {
      const w = WALLS[i];
      const wa = wallA * easeOut(clamp((ph.local - i * 0.05) / 0.4));
      if (wa <= 0) continue;
      drawWall(ctx, w, wa, t);
    }
  } else if (wallA > 0.01) {
    for (const w of WALLS) drawWall(ctx, w, wallA, t);
  }

  // attend beat: valid pairs connect, blocked pairs stop at the walls
  if (env.is('attend')) {
    const ph = env.phase('attend');
    for (let i = 0; i < VALID.length; i++) {
      const v = VALID[i];
      const lp = easeOut(clamp((ph.local - i * 0.008) / 0.3));
      if (lp <= 0) continue;
      const ax = tileCX(v.a[0], v.a[1]);
      const ay = tileCY(v.a[0], v.a[1]);
      const bx = tileCX(v.b[0], v.b[1]);
      const by = tileCY(v.b[0], v.b[1]);
      ctx.save();
      ctx.globalAlpha = 0.75 * lp;
      ctx.strokeStyle = '#EAFFF4';
      ctx.lineWidth = 3.5;
      ctx.shadowColor = GREEN;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(lerp(ax, bx, lp), lerp(ay, by, lp));
      ctx.stroke();
      ctx.restore();
    }
    for (let i = 0; i < BLOCKED.length; i++) {
      const b = BLOCKED[i];
      const bp = clamp((ph.local - 0.9 - i * 0.06) / 0.35);
      if (bp <= 0) continue;
      const ax = tileCX(b.a[0], b.a[1]);
      const ay = tileCY(b.a[0], b.a[1]);
      const bx = tileCX(b.b[0], b.b[1]);
      const by = tileCY(b.b[0], b.b[1]);
      const cross = firstCrossing(ax, ay, bx, by, winX(b.wc), winY(b.wr));
      if (!cross) continue;
      const ex = lerp(ax, cross.x, easeOut(bp));
      const ey = lerp(ay, cross.y, easeOut(bp));
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = RED;
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.restore();
      if (bp >= 1) {
        const rp = (t * 1.6 + i * 0.31) % 1;
        ctx.save();
        ctx.globalAlpha = (1 - rp) * 0.8;
        ctx.strokeStyle = RED;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(cross.x, cross.y, 8 + rp * 42, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // click ripples on connections
  if (env.is('regular') || env.is('attend') || env.is('hook')) {
    const ph = env.phase(env.key);
    for (let i = 0; i < 10; i++) {
      const rp = ((ph.local * 1.4 + i * 0.37) % 1);
      const r = (i * 7 + 3) % 8;
      const c = (i * 5 + 1) % 8;
      ctx.save();
      ctx.globalAlpha = (1 - rp) * 0.4;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(tileCX(r, c), tileCY(r, c), 10 + rp * 56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // matrix beat: dim the other windows, label the mask on window 1
  if (env.is('matrix') && zoom.k > 0.01) {
    const k = zoom.k;
    ctx.save();
    ctx.globalAlpha = 0.62 * k;
    ctx.fillStyle = '#08050C';
    for (const [wr, wc] of [[0, 1], [1, 0], [1, 1]]) {
      rr(ctx, winX(wc) - 6, winY(wr) - 6, WIN + 12, WIN + 12, 14);
      ctx.fill();
    }
    ctx.restore();
    // allowed patches get 0, walls get minus infinity
    const patches = [[101, 101], [313, 101], [101, 313], [313, 313]];
    for (const [px, py] of patches) {
      pill(ctx, '0', winX(0) + px, winY(0) + py + 14, GREEN, k, 40);
    }
    pill(ctx, `${MINUS}inf`, winX(0) + 207, winY(0) + 92, RED, k, 40);
    pill(ctx, `${MINUS}inf`, winX(0) + WIN - 66, winY(0) + 207, RED, k, 40);
  }

  ctx.restore(); // unclip

  // board frame
  rr(ctx, X0 - 16, Y0 - 16, BOARD + 32, BOARD + 32, 26);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore(); // unzoom
}

function drawWall(ctx, w, alpha, t) {
  const shimmer = 0.75 + 0.25 * Math.sin(t * 5 + w.x1 * 0.05);
  ctx.save();
  ctx.globalAlpha = alpha * shimmer;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w.x1, w.y1);
  ctx.lineTo(w.x2, w.y2);
  ctx.stroke();
  // translucent barrier body
  ctx.strokeStyle = 'rgba(255,255,255,0.13)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(w.x1, w.y1);
  ctx.lineTo(w.x2, w.y2);
  ctx.stroke();
  ctx.restore();
}

function webAlpha(env, rollP) {
  const k = env.key;
  if (k === 'hook') return 0.55 + 0.2 * Math.sin(env.t * 3);
  if (k === 'board') return 0.8 * easeOut(clamp(env.phase('board').local / (env.phase('board').dur * 0.6)));
  if (k === 'paper') return 0.5;
  if (k === 'regular') return 0.95 * easeOut(clamp(env.phase('regular').local / (env.phase('regular').dur * 0.5)));
  if (k === 'roll' || k === 'unroll') return 0.9 * (1 - rollP);
  if (k === 'lock') return 0.12;
  return 0;
}

// ── HUD (screen space) ───────────────────────────────────────────────────────
function hudLine2(env) {
  const k = env.key;
  if (k === 'paper') return 'PAPER 7 x 7 SHIFT 3 · DEMO 4 x 4 SHIFT 2';
  if (k === 'roll') return 'ROLLING UP-LEFT BY 2 · EDGES WRAP';
  if (k === 'mask') return `MASK = ${MINUS}inf ON INVALID PAIRS`;
  if (k === 'matrix') return 'MASK PRECOMPUTED FROM THE SHIFT';
  if (k === 'attend') return 'SAME WINDOWED KERNEL';
  if (k === 'unroll') return 'REVERSE THE ROLL';
  return 'WINDOW 4 x 4 · BOARD 8 x 8';
}

function bottomLabel(env) {
  const k = env.key;
  if (k === 'hook') return { s: 'WATCH THE EDGES', c: AMBER };
  if (k === 'board') return { s: 'COLOUR = ORIGINAL NEIGHBOURHOOD', c: DIM };
  if (k === 'regular') return { s: 'ATTENTION INSIDE EACH WINDOW', c: DIM };
  if (k === 'roll') return { s: 'TILES ROLL · WINDOWS STAY', c: AMBER };
  if (k === 'problem') return { s: 'FOUR ORIGINS IN ONE WINDOW', c: AMBER };
  if (k === 'mask') return { s: 'WALLS BETWEEN INVALID PAIRS', c: DIM };
  if (k === 'attend') return { s: 'VALID PAIRS CONNECT · BLOCKED PAIRS STOP', c: DIM };
  if (k === 'unroll') return { s: 'UN-ROLL · EVERY TILE HOME', c: DIM };
  return null;
}

function drawHud(ctx, env, rollP) {
  // during the matrix zoom the board slides under the top readouts: give them a scrim bar
  if (env.is('matrix')) {
    ctx.save();
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = '#050308';
    ctx.fillRect(0, 118, W, 132);
    ctx.restore();
  }
  label(ctx, 'CYCLIC SHIFT DEMO', 64, 172, { size: 36, col: DIM, align: 'left' });
  const shiftNow = Math.round(SHIFT * rollP);
  label(ctx, `SHIFT = ${shiftNow}`, 1016, 172, { size: 36, col: rollP > 0.05 ? AMBER : DIM, align: 'right', blur: rollP > 0.05 ? 10 : 0 });
  label(ctx, hudLine2(env), 64, 228, { size: 36, col: 'rgba(138,141,156,0.75)', align: 'left' });
  // window tags outside the board (hidden during the matrix zoom)
  if (!env.is('matrix')) {
    const tags = [['W1', X0 - 16, Y0 + 207 + 12, 'right'], ['W2', X0 + BOARD + 16, Y0 + 207 + 12, 'left'],
      ['W3', X0 - 16, Y0 + WSTEP + 207 + 12, 'right'], ['W4', X0 + BOARD + 16, Y0 + WSTEP + 207 + 12, 'left']];
    for (const [s, x, y, align] of tags) {
      const col = env.is('problem') ? AMBER : 'rgba(255,255,255,0.45)';
      label(ctx, s, x, y, { size: 36, col, align });
    }
  }
  const bl = bottomLabel(env);
  if (bl) label(ctx, bl.s, W / 2, 1150, { size: 36, col: bl.c, blur: bl.c === AMBER ? 8 : 0 });
}

function drawLock(ctx, env) {
  if (!env.is('lock')) return;
  const ph = env.phase('lock');
  const p = easeOut(clamp(ph.local / 0.6));
  ctx.save();
  ctx.globalAlpha = 0.86 * p;
  ctx.fillStyle = '#0A0710';
  rr(ctx, 90, 540, W - 180, 330, 28);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  label(ctx, 'ROLL. MASK.', W / 2, 645, { size: 72, col: INK, alpha: p, family: 'display', blur: 14 });
  const p2 = easeOutBack(clamp((ph.local - 0.45) / 0.5));
  label(ctx, 'ATTEND. UN-ROLL.', W / 2, 740, { size: 72, col: AMBER, alpha: clamp(p2), family: 'display', blur: 16 });
  label(ctx, 'ONE KERNEL FOR REGULAR AND SHIFTED WINDOWS', W / 2, 815, { size: 36, col: DIM, alpha: easeOut(clamp((ph.local - 0.9) / 0.5)) });
}

// ── scene ────────────────────────────────────────────────────────────────────
export default defineVideo({
  id: 139,
  backdrop: false,
  draw(ctx, t, env) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0B0710');
    g.addColorStop(1, '#050308');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const rollP = rollAt(env);
    drawBoard(ctx, t, env, rollP);
    // dim the board under the lock panel
    if (env.is('lock')) {
      ctx.save();
      ctx.globalAlpha = 0.55 * easeOut(clamp(env.phase('lock').local / 0.5));
      ctx.fillStyle = '#050308';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    drawHud(ctx, env, rollP);
    drawLock(ctx, env);
    vignette(ctx, 0.5);
    grain(ctx, t, 0.025);
  },
});
