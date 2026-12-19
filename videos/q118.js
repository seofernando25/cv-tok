// Q118 · "The bar that remembers every plate" — conveyor-queue (MoCo).
// A minimalist sushi bar: a wooden conveyor belt circulates plates (encoded examples),
// a glass display case below holds the queue of past keys (momentum encoder output).
// The chef (query encoder) prepares a fresh plate; comparison lines fire from the new
// plate to every plate in the case — the contrastive loss picking the match.
import { defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng, rr, text, setFont, vignette, grain, glow, withAlpha, mix } from '../lib/kit.js';

const TAU = Math.PI * 2;

// ── palette: warm wood, white ceramic, soft amber ──
const BG_DEEP = '#0E0A07';
const WALL = '#1C130D';
const WALL_HI = '#2A1D14';
const COUNTER = '#3D2B1F';
const COUNTER_HI = '#5C4033';
const BELT = '#211712';
const BELT_EDGE = '#6B5238';
const PLATE = '#F5F0E8';
const PLATE_RIM = '#D8CCC0';
const PLATE_SHADOW = 'rgba(0,0,0,0.35)';
const GLASS = 'rgba(180,210,255,0.06)';
const GLASS_EDGE = 'rgba(200,225,255,0.18)';
const AMBER = '#FFC23D';
const AMBER_SOFT = '#FFD97A';
const INK = '#F4F1EA';
const DIM = '#8A7A6A';
const MATCHA = '#7CB86B';
const SALMON = '#FF8C69';
const TUNA = '#E8556D';
const EBI = '#FFB89A';
const TAMAGO = '#FFD700';

// sushi topping colours cycle
const TOPPINGS = [SALMON, TUNA, EBI, TAMAGO, MATCHA];

// ── layout ──
const BELT_Y = 620;          // centreline of conveyor belt
const BELT_H = 90;           // belt thickness
const BELT_X0 = 40;
const BELT_X1 = 1040;
const PLATE_R = 52;          // plate radius on belt
const PLATE_GAP = 190;       // spacing between plates on belt
const CASE = { x: 80, y: 800, w: 920, h: 320 };  // glass display case (the queue)
const CASE_COLS = 8;
const CASE_ROWS = 3;
const CHEF_X = 130;          // chef silhouette position

// ── deterministic plate identities ──
function plateTopping(i) {
  return TOPPINGS[Math.abs(i * 7 + 3) % TOPPINGS.length];
}

// ── draw a single sushi plate ──
function drawPlate(ctx, x, y, r, topping, { alpha = 1, glowColor = null, scale = 1, dim = 0 } = {}) {
  if (alpha <= 0 || scale <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // shadow under plate
  ctx.fillStyle = PLATE_SHADOW;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.18, r * 0.95, r * 0.35, 0, 0, TAU);
  ctx.fill();

  // plate body (white ceramic)
  const pg = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
  pg.addColorStop(0, '#FFFFFF');
  pg.addColorStop(0.7, PLATE);
  pg.addColorStop(1, PLATE_RIM);
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();

  // plate inner ring
  ctx.strokeStyle = withAlpha(PLATE_RIM, 0.6);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, TAU);
  ctx.stroke();

  // sushi topping (rounded rect "nigiri" style)
  const tw = r * 0.9;
  const th = r * 0.5;
  ctx.fillStyle = dim > 0 ? mix(topping, '#333', dim) : topping;
  rr(ctx, -tw / 2, -th / 2 - r * 0.05, tw, th, th * 0.4);
  ctx.fill();
  // rice base peeking out
  ctx.fillStyle = dim > 0 ? '#888' : '#FFFDF8';
  rr(ctx, -tw / 2 + 4, th / 2 - r * 0.05 - 6, tw - 8, 10, 4);
  ctx.fill();
  // topping stripe detail
  ctx.strokeStyle = withAlpha('#FFFFFF', 0.25);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-tw * 0.3, -th * 0.15);
  ctx.lineTo(tw * 0.3, -th * 0.15);
  ctx.stroke();

  if (glowColor) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 30;
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, r + 4, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

// ── draw the conveyor belt track ──
function drawBelt(ctx, t) {
  // belt recess shadow
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  rr(ctx, BELT_X0 - 8, BELT_Y - BELT_H / 2 - 8, BELT_X1 - BELT_X0 + 16, BELT_H + 16, 12);
  ctx.fill();

  // belt surface
  const bg = ctx.createLinearGradient(0, BELT_Y - BELT_H / 2, 0, BELT_Y + BELT_H / 2);
  bg.addColorStop(0, '#2A1D15');
  bg.addColorStop(0.5, BELT);
  bg.addColorStop(1, '#1A110C');
  ctx.fillStyle = bg;
  rr(ctx, BELT_X0, BELT_Y - BELT_H / 2, BELT_X1 - BELT_X0, BELT_H, 8);
  ctx.fill();

  // moving belt treads (deterministic scroll)
  const treadOff = (t * 60) % 40;
  ctx.save();
  rr(ctx, BELT_X0, BELT_Y - BELT_H / 2, BELT_X1 - BELT_X0, BELT_H, 8);
  ctx.clip();
  ctx.strokeStyle = 'rgba(107,82,56,0.25)';
  ctx.lineWidth = 3;
  for (let x = BELT_X0 - 40 + treadOff; x < BELT_X1 + 40; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, BELT_Y - BELT_H / 2);
    ctx.lineTo(x - 12, BELT_Y + BELT_H / 2);
    ctx.stroke();
  }
  ctx.restore();

  // metal edge rails
  ctx.fillStyle = BELT_EDGE;
  ctx.fillRect(BELT_X0, BELT_Y - BELT_H / 2 - 4, BELT_X1 - BELT_X0, 5);
  ctx.fillRect(BELT_X0, BELT_Y + BELT_H / 2 - 1, BELT_X1 - BELT_X0, 5);
  // rail highlight
  ctx.fillStyle = 'rgba(255,220,180,0.15)';
  ctx.fillRect(BELT_X0, BELT_Y - BELT_H / 2 - 4, BELT_X1 - BELT_X0, 2);
}

// ── draw plates circulating on the belt ──
function drawBeltPlates(ctx, t, env) {
  const speed = 55; // px/s
  const span = BELT_X1 - BELT_X0 + PLATE_GAP * 2;
  const nPlates = Math.ceil(span / PLATE_GAP) + 1;
  const baseOff = (t * speed) % PLATE_GAP;

  // which beat are we in — determines highlight
  const isMatch = env.is('match');
  const isBelt = env.is('belt', 'hook');
  const matchP = isMatch ? easeOut(clamp(env.phase('match').local / 1.2)) : 0;

  for (let i = 0; i < nPlates; i++) {
    const x = BELT_X1 + PLATE_GAP - baseOff - i * PLATE_GAP;
    if (x < BELT_X0 - PLATE_R || x > BELT_X1 + PLATE_R) continue;
    const idx = Math.round((t * speed) / PLATE_GAP) + i;
    const topping = plateTopping(idx);

    // the "query" plate — the one currently at the chef's station (left side)
    const isQuery = isBelt && x < CHEF_X + 200 && x > CHEF_X - 50;
    const isMatchTarget = isMatch && Math.abs(x - 540) < 80;

    let glowC = null;
    let sc = 1;
    if (isQuery) {
      glowC = AMBER;
      sc = 1 + 0.08 * Math.sin(t * 4);
    }
    if (isMatchTarget) {
      glowC = AMBER;
      sc = 1 + 0.12 * matchP;
    }

    drawPlate(ctx, x, BELT_Y - 8, PLATE_R, topping, { glowColor: glowC, scale: sc });
  }
}

// ── draw the glass display case (the queue) ──
function drawDisplayCase(ctx, t, env) {
  const { x, y, w, h } = CASE;
  const reached = env.reached('case');
  const caseP = reached ? easeOut(clamp(env.phase('case').local / 0.8)) : 0;
  if (caseP <= 0) return;

  ctx.save();
  ctx.globalAlpha = caseP;

  // case body (dark wood frame)
  ctx.fillStyle = '#1A110C';
  rr(ctx, x - 12, y - 12, w + 24, h + 24, 16);
  ctx.fill();
  ctx.strokeStyle = BELT_EDGE;
  ctx.lineWidth = 3;
  ctx.stroke();

  // interior back panel
  const ig = ctx.createLinearGradient(0, y, 0, y + h);
  ig.addColorStop(0, '#241810');
  ig.addColorStop(1, '#180F0A');
  ctx.fillStyle = ig;
  rr(ctx, x, y, w, h, 8);
  ctx.fill();

  // warm interior light strip at top
  const lg = ctx.createLinearGradient(0, y, 0, y + 60);
  lg.addColorStop(0, 'rgba(255,200,120,0.12)');
  lg.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(x, y, w, 60);

  // queue plates inside the case
  const cellW = w / CASE_COLS;
  const cellH = h / CASE_ROWS;
  const plateR = Math.min(cellW, cellH) * 0.32;

  // how many plates are "in the queue" — grows as beats progress
  let queueCount = 0;
  if (env.reached('match')) queueCount = CASE_COLS * CASE_ROWS;
  else if (env.reached('case')) {
    const cp = env.phase('case');
    queueCount = Math.floor(cp.p * CASE_COLS * CASE_ROWS * 1.2);
  }

  // match beat: highlight the matching plate
  const isMatch = env.is('match');
  const matchIdx = 13; // deterministic "matching" plate index
  const matchP = isMatch ? easeOut(clamp((env.phase('match').local - 0.8) / 0.6)) : 0;

  // momentum beat: show EMA shimmer
  const isMomentum = env.is('momentum');
  const momP = isMomentum ? env.phase('momentum').p : 0;

  for (let r = 0; r < CASE_ROWS; r++) {
    for (let c = 0; c < CASE_COLS; c++) {
      const idx = r * CASE_COLS + c;
      if (idx >= queueCount) continue;
      const px = x + cellW * (c + 0.5);
      const py = y + cellH * (r + 0.5);
      const topping = plateTopping(idx + 100);

      let glowC = null;
      let sc = 1;
      let dim = 0;

      if (isMatch) {
        if (idx === matchIdx) {
          glowC = AMBER;
          sc = 1 + 0.25 * matchP;
        } else {
          dim = 0.5 * matchP;
        }
      }
      if (isMomentum) {
        // gentle shimmer wave passing through the queue (EMA update visualised)
        const wave = Math.sin(momP * TAU * 2 - idx * 0.4) * 0.5 + 0.5;
        sc = 1 + 0.06 * wave;
      }

      drawPlate(ctx, px, py, plateR, topping, { glowColor: glowC, scale: sc, dim });
    }
  }

  // glass front panel with reflection
  ctx.fillStyle = GLASS;
  rr(ctx, x, y, w, h, 8);
  ctx.fill();

  // diagonal reflection streaks on glass
  ctx.save();
  rr(ctx, x, y, w, h, 8);
  ctx.clip();
  ctx.fillStyle = 'rgba(200,225,255,0.04)';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.1, y);
  ctx.lineTo(x + w * 0.3, y);
  ctx.lineTo(x + w * 0.1, y + h);
  ctx.lineTo(x - w * 0.1, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, y);
  ctx.lineTo(x + w * 0.6, y);
  ctx.lineTo(x + w * 0.4, y + h);
  ctx.lineTo(x + w * 0.3, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // glass edge highlight
  ctx.strokeStyle = GLASS_EDGE;
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 8);
  ctx.stroke();

  // case label
  text(ctx, 'MOMENTUM ENCODER · QUEUE', x + w / 2, y + h + 42, {
    size: 30, family: 'mono', weight: 700, color: withAlpha(AMBER, 0.7), align: 'center', letterSpacing: 4,
  });

  ctx.restore();
}

// ── draw comparison lines from query plate to queue ──
function drawMatchLines(ctx, t, env) {
  if (!env.is('match')) return;
  const p = env.phase('match');
  const lineP = easeOut(clamp((p.local - 0.3) / 1.0));
  if (lineP <= 0) return;

  const queryX = 540;
  const queryY = BELT_Y - 8;
  const { x, y, w, h } = CASE;
  const cellW = w / CASE_COLS;
  const cellH = h / CASE_ROWS;
  const matchIdx = 13;
  const matchR = Math.floor(matchIdx / CASE_COLS);
  const matchC = matchIdx % CASE_COLS;
  const matchX = x + cellW * (matchC + 0.5);
  const matchY = y + cellH * (matchR + 0.5);

  ctx.save();
  // lines to all queue plates (dim)
  for (let r = 0; r < CASE_ROWS; r++) {
    for (let c = 0; c < CASE_COLS; c++) {
      const idx = r * CASE_COLS + c;
      if (idx === matchIdx) continue;
      const px = x + cellW * (c + 0.5);
      const py = y + cellH * (r + 0.5);
      const lp = clamp(lineP * 1.5 - idx * 0.02);
      if (lp <= 0) continue;
      ctx.strokeStyle = withAlpha(DIM, 0.15 * lp);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(queryX, queryY + PLATE_R);
      ctx.lineTo(lerp(queryX, px, lp), lerp(queryY + PLATE_R, py, lp));
      ctx.stroke();
    }
  }

  // the matching line (bright amber, animated draw)
  const mp = easeInOut(clamp((p.local - 1.0) / 0.8));
  if (mp > 0) {
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 4;
    ctx.shadowColor = AMBER;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(queryX, queryY + PLATE_R);
    const mx = lerp(queryX, matchX, mp);
    const my = lerp(queryY + PLATE_R, matchY, mp);
    ctx.lineTo(mx, my);
    ctx.stroke();
    // arrowhead at the end
    if (mp >= 1) {
      const ang = Math.atan2(matchY - (queryY + PLATE_R), matchX - queryX);
      ctx.fillStyle = AMBER;
      ctx.beginPath();
      ctx.moveTo(matchX, matchY);
      ctx.lineTo(matchX - Math.cos(ang - 0.4) * 18, matchY - Math.sin(ang - 0.4) * 18);
      ctx.lineTo(matchX - Math.cos(ang + 0.4) * 18, matchY - Math.sin(ang + 0.4) * 18);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

// ── draw chef silhouette ──
function drawChef(ctx, t, env) {
  const x = CHEF_X;
  const baseY = BELT_Y + 40;
  const bob = Math.sin(t * 1.5) * 3;

  ctx.save();
  ctx.translate(x, baseY + bob);

  // body (dark silhouette with warm rim light)
  ctx.fillStyle = '#0A0604';
  // torso
  ctx.beginPath();
  ctx.moveTo(-40, 0);
  ctx.quadraticCurveTo(-50, -80, -30, -130);
  ctx.lineTo(30, -130);
  ctx.quadraticCurveTo(50, -80, 40, 0);
  ctx.closePath();
  ctx.fill();

  // head
  ctx.beginPath();
  ctx.arc(0, -160, 28, 0, TAU);
  ctx.fill();

  // chef hat (toque)
  ctx.fillStyle = '#1A120C';
  rr(ctx, -22, -210, 44, 30, 6);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -215, 30, 18, 0, 0, TAU);
  ctx.fill();

  // warm rim light on the right side (from the case glow)
  ctx.strokeStyle = 'rgba(255,190,100,0.2)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(30, -130);
  ctx.quadraticCurveTo(50, -80, 40, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -160, 28, -0.5, 0.8);
  ctx.stroke();

  // arm reaching toward the belt
  const armSwing = Math.sin(t * 2) * 0.1;
  ctx.strokeStyle = '#0A0604';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(25, -100);
  ctx.quadraticCurveTo(60, -80 + armSwing * 30, 90, -50);
  ctx.stroke();

  ctx.restore();
}

// ── background: wall, noren, counter ──
function drawBackground(ctx, t) {
  // deep background
  ctx.fillStyle = BG_DEEP;
  ctx.fillRect(0, 0, W, H);

  // back wall with vertical wood panels
  const wg = ctx.createLinearGradient(0, 0, 0, 500);
  wg.addColorStop(0, WALL);
  wg.addColorStop(1, WALL_HI);
  ctx.fillStyle = wg;
  ctx.fillRect(0, 0, W, 500);

  // wood panel lines
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 2;
  for (let x = 0; x < W; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 500);
    ctx.stroke();
  }
  // panel highlights
  ctx.strokeStyle = 'rgba(255,200,140,0.03)';
  ctx.lineWidth = 1;
  for (let x = 45; x < W; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 500);
    ctx.stroke();
  }

  // noren (fabric divider) hanging at top
  const norenY = 140;
  const norenH = 120;
  const panelW = W / 5;
  for (let i = 0; i < 5; i++) {
    const px = i * panelW;
    const sway = Math.sin(t * 0.8 + i * 0.5) * 4;
    ctx.fillStyle = i % 2 === 0 ? '#1E140D' : '#241810';
    ctx.beginPath();
    ctx.moveTo(px, norenY);
    ctx.lineTo(px + panelW - 4, norenY);
    ctx.lineTo(px + panelW - 4 + sway, norenY + norenH);
    ctx.lineTo(px + sway, norenY + norenH);
    ctx.closePath();
    ctx.fill();
  }
  // noren rod
  ctx.fillStyle = '#3D2B1F';
  ctx.fillRect(0, norenY - 8, W, 12);
  ctx.fillStyle = 'rgba(255,220,180,0.1)';
  ctx.fillRect(0, norenY - 8, W, 3);

  // warm spotlight from above
  const sg = ctx.createRadialGradient(W / 2, 200, 50, W / 2, 400, 600);
  sg.addColorStop(0, 'rgba(255,190,100,0.08)');
  sg.addColorStop(1, 'rgba(255,190,100,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, W, 700);

  // counter surface below the belt
  const cg = ctx.createLinearGradient(0, BELT_Y + BELT_H / 2, 0, 1200);
  cg.addColorStop(0, COUNTER_HI);
  cg.addColorStop(0.3, COUNTER);
  cg.addColorStop(1, '#1A110C');
  ctx.fillStyle = cg;
  ctx.fillRect(0, BELT_Y + BELT_H / 2 + 4, W, 1200 - (BELT_Y + BELT_H / 2 + 4));

  // counter wood grain
  ctx.strokeStyle = 'rgba(0,0,0,0.15)';
  ctx.lineWidth = 1.5;
  for (let y = BELT_Y + BELT_H / 2 + 20; y < 1200; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(W * 0.3, y + 4, W * 0.7, y - 4, W, y);
    ctx.stroke();
  }

  // counter front edge
  ctx.fillStyle = '#0E0A07';
  ctx.fillRect(0, 1150, W, 80);
  ctx.fillStyle = 'rgba(255,200,140,0.06)';
  ctx.fillRect(0, 1150, W, 3);
}

// ── EMA momentum visualization ──
function drawMomentumViz(ctx, t, env) {
  if (!env.is('momentum')) return;
  const p = env.phase('momentum');
  const vp = easeOut(clamp(p.local / 1.0));
  if (vp <= 0) return;

  // floating formula above the case
  const fx = W / 2;
  const fy = CASE.y - 60;

  ctx.save();
  ctx.globalAlpha = vp;

  // EMA formula: k = m * k_old + (1-m) * q_new
  text(ctx, 'momentum update', fx, fy - 50, { size: 32, family: 'mono', weight: 700, color: withAlpha(AMBER, 0.8), align: 'center', letterSpacing: 6 });

  // visual: two arrows merging — old weights (slow) + new gradients (fast) → EMA
  const arrowY = fy + 10;
  const mergeX = fx;

  // old weights arrow (from left, thick, slow)
  ctx.strokeStyle = withAlpha(DIM, 0.6);
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(fx - 300, arrowY);
  ctx.lineTo(lerp(fx - 300, mergeX - 40, vp), arrowY);
  ctx.stroke();
  text(ctx, 'old', fx - 320, arrowY + 10, { size: 28, family: 'mono', color: DIM, align: 'right' });

  // new gradient arrow (from right, thin, fast)
  ctx.strokeStyle = withAlpha(AMBER, 0.8);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(fx + 300, arrowY);
  ctx.lineTo(lerp(fx + 300, mergeX + 40, vp), arrowY);
  ctx.stroke();
  text(ctx, 'new', fx + 320, arrowY + 10, { size: 28, family: 'mono', color: AMBER, align: 'left' });

  // merged output (downward arrow into the case)
  if (vp > 0.7) {
    const dp = (vp - 0.7) / 0.3;
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 6;
    ctx.shadowColor = AMBER;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(mergeX, arrowY);
    ctx.lineTo(mergeX, lerp(arrowY, CASE.y - 10, dp));
    ctx.stroke();
    // arrowhead
    ctx.fillStyle = AMBER;
    ctx.beginPath();
    ctx.moveTo(mergeX, CASE.y - 5);
    ctx.lineTo(mergeX - 12, CASE.y - 25);
    ctx.lineTo(mergeX + 12, CASE.y - 25);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

// ── decouple visualization (SimCLR vs MoCo) ──
function drawDecoupleViz(ctx, t, env) {
  if (!env.is('decouple')) return;
  const p = env.phase('decouple');
  const vp = easeOut(clamp(p.local / 0.8));
  if (vp <= 0) return;

  const cx = W / 2;
  const cy = 420;

  ctx.save();
  ctx.globalAlpha = vp;

  // SimCLR side (left): giant batch box
  const lx = cx - 280;
  text(ctx, 'SimCLR', lx, cy - 80, { size: 36, family: 'display', weight: 800, color: withAlpha(DIM, 0.8), align: 'center' });
  // huge batch rectangle
  ctx.strokeStyle = withAlpha(DIM, 0.5);
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  rr(ctx, lx - 120, cy - 50, 240, 160, 12);
  ctx.stroke();
  ctx.setLineDash([]);
  // many tiny dots inside (huge batch)
  const r = rng(42);
  ctx.fillStyle = withAlpha(DIM, 0.4);
  for (let i = 0; i < 40; i++) {
    ctx.beginPath();
    ctx.arc(lx - 100 + r() * 200, cy - 30 + r() * 120, 4, 0, TAU);
    ctx.fill();
  }
  text(ctx, 'huge batch', lx, cy + 140, { size: 28, family: 'mono', color: DIM, align: 'center' });

  // MoCo side (right): small batch + queue
  const rx = cx + 280;
  text(ctx, 'MoCo', rx, cy - 80, { size: 36, family: 'display', weight: 800, color: AMBER, align: 'center' });
  // small batch box
  ctx.strokeStyle = withAlpha(AMBER, 0.7);
  ctx.lineWidth = 3;
  rr(ctx, rx - 60, cy - 50, 120, 60, 8);
  ctx.stroke();
  ctx.fillStyle = withAlpha(AMBER, 0.5);
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(rx - 40 + i * 27, cy - 20, 6, 0, TAU);
    ctx.fill();
  }
  text(ctx, 'small batch', rx, cy + 30, { size: 28, family: 'mono', color: AMBER, align: 'center' });
  // queue below (many negatives)
  ctx.strokeStyle = withAlpha(AMBER, 0.5);
  ctx.lineWidth = 2;
  rr(ctx, rx - 120, cy + 50, 240, 60, 8);
  ctx.stroke();
  ctx.fillStyle = withAlpha(AMBER, 0.35);
  for (let i = 0; i < 16; i++) {
    ctx.beginPath();
    ctx.arc(rx - 100 + i * 14, cy + 80, 4, 0, TAU);
    ctx.fill();
  }
  text(ctx, 'queue = many negatives', rx, cy + 140, { size: 28, family: 'mono', color: withAlpha(AMBER, 0.8), align: 'center' });

  //VS divider
  ctx.strokeStyle = withAlpha(INK, 0.15);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 100);
  ctx.lineTo(cx, cy + 160);
  ctx.stroke();
  text(ctx, 'VS', cx, cy + 30, { size: 32, family: 'display', weight: 800, color: withAlpha(INK, 0.3), align: 'center' });

  ctx.restore();
}

// ── hook title ──
function drawHook(ctx, t, env) {
  if (!env.is('hook')) return;
  const p = env.phase('hook');
  const tp = easeOut(clamp(p.local / 0.5));
  const outP = 1 - easeInOut(clamp((p.local - p.dur * 0.7) / (p.dur * 0.3)));

  ctx.save();
  ctx.globalAlpha = tp * outP;

  // dark overlay behind text
  ctx.fillStyle = 'rgba(10,6,4,0.75)';
  rr(ctx, 80, 380, W - 160, 200, 20);
  ctx.fill();

  text(ctx, 'This bar remembers', W / 2, 460, { size: 56, family: 'display', weight: 800, color: INK, align: 'center' });
  text(ctx, 'every plate.', W / 2, 530, { size: 56, family: 'display', weight: 800, color: AMBER, align: 'center' });

  ctx.restore();
}

// ── lock / closing line ──
function drawLock(ctx, t, env) {
  if (!env.is('lock')) return;
  const p = env.phase('lock');
  const tp = easeOut(clamp(p.local / 0.6));

  ctx.save();
  ctx.globalAlpha = tp;

  ctx.fillStyle = 'rgba(10,6,4,0.82)';
  rr(ctx, 60, 380, W - 120, 220, 24);
  ctx.fill();
  ctx.strokeStyle = withAlpha(AMBER, 0.4);
  ctx.lineWidth = 2;
  ctx.stroke();

  text(ctx, 'Many negatives.', W / 2, 460, { size: 52, family: 'display', weight: 800, color: INK, align: 'center' });
  text(ctx, 'Bounded memory.', W / 2, 525, { size: 52, family: 'display', weight: 800, color: INK, align: 'center' });
  text(ctx, 'No giant batch.', W / 2, 590, { size: 52, family: 'display', weight: 800, color: AMBER, align: 'center' });

  ctx.restore();
}

// ── main draw ──
export default defineVideo({
  id: 118,
  backdrop: false,
  draw(ctx, t, env) {
    drawBackground(ctx, t);
    drawBelt(ctx, t);
    drawChef(ctx, t, env);
    drawBeltPlates(ctx, t, env);
    drawDisplayCase(ctx, t, env);
    drawMatchLines(ctx, t, env);
    drawMomentumViz(ctx, t, env);
    drawDecoupleViz(ctx, t, env);
    drawHook(ctx, t, env);
    drawLock(ctx, t, env);

    // ambient dust motes in the warm light
    const r = rng(7);
    ctx.save();
    for (let i = 0; i < 30; i++) {
      const x = r() * W;
      const y0 = r() * 800;
      const y = (y0 + t * 8) % 800;
      const a = 0.08 + 0.06 * Math.sin(t * 2 + i);
      ctx.fillStyle = `rgba(255,220,160,${a})`;
      ctx.beginPath();
      ctx.arc(x + Math.sin(t * 0.5 + i) * 20, y + 100, 1.5 + r() * 2, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    vignette(ctx, 0.55);
    grain(ctx, t, 0.025);
  },
});
