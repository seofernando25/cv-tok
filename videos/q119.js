// Q119 · "The student with no classmates" — student-teacher (BYOL).
// A warm, dreamy classroom. The teacher (target network) writes slowly on the chalkboard —
// an EMA copy of the student. The student (online network) sits at a desk with encoder +
// projector + predictor. Two view cards float between them. A connection line matches
// prediction to target. Stop-gradient is a visible barrier on the backward path.
import { defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng, rr, text, setFont, vignette, grain, glow, withAlpha, mix } from '../lib/kit.js';

const TAU = Math.PI * 2;

// ── palette: warm amber, chalk-white, deep plum shadows ──
const BG_DEEP = '#120C0A';
const WALL = '#1E1410';
const WALL_HI = '#2A1C16';
const BOARD = '#1C2A22';
const BOARD_FRAME = '#3D2B1F';
const CHALK = '#E8E4DC';
const CHALK_DIM = 'rgba(232,228,220,0.35)';
const DESK = '#3D2B1F';
const DESK_HI = '#5C4033';
const AMBER = '#FFC23D';
const AMBER_SOFT = '#FFD97A';
const ROSE = '#FF4F8B';
const SKY = '#5CD6FF';
const INK = '#F4F1EA';
const DIM = '#8A7A6A';
const PAPER = '#F5F0E8';

// ── layout ──
const BOARD_RECT = { x: 120, y: 160, w: 840, h: 340 };
const TEACHER_X = 220;
const CARD_A = { x: 280, y: 580, w: 200, h: 200 };
const CARD_B = { x: 600, y: 580, w: 200, h: 200 };
const DESK_Y = 980;

// ── draw a "view card" — a polaroid-style card showing a simple shape ──
function drawViewCard(ctx, x, y, w, h, rot, label, shapeSeed, { alpha = 1, glowColor = null, scale = 1 } = {}) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.translate(-w / 2, -h / 2);

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  rr(ctx, 6, 8, w, h, 8);
  ctx.fill();

  // card body (cream paper)
  ctx.fillStyle = PAPER;
  rr(ctx, 0, 0, w, h, 8);
  ctx.fill();

  // inner photo area
  ctx.fillStyle = '#2A1C16';
  rr(ctx, 12, 12, w - 24, h - 50, 4);
  ctx.fill();

  // the "object" — a simple geometric shape, different crop per view
  const r = rng(shapeSeed);
  ctx.save();
  rr(ctx, 12, 12, w - 24, h - 50, 4);
  ctx.clip();
  // draw a circle + triangle composition, cropped differently
  ctx.fillStyle = withAlpha(AMBER, 0.7);
  ctx.beginPath();
  ctx.arc(w * 0.3 + r() * w * 0.4, h * 0.3 + r() * h * 0.2, 30 + r() * 20, 0, TAU);
  ctx.fill();
  ctx.fillStyle = withAlpha(ROSE, 0.6);
  ctx.beginPath();
  ctx.moveTo(w * 0.6, h * 0.25);
  ctx.lineTo(w * 0.8, h * 0.55);
  ctx.lineTo(w * 0.4, h * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = withAlpha(SKY, 0.5);
  ctx.fillRect(w * 0.2, h * 0.5, w * 0.3, h * 0.15);
  ctx.restore();

  // label strip at bottom
  text(ctx, label, w / 2, h - 18, { size: 28, family: 'mono', weight: 700, color: '#5C4033', align: 'center', letterSpacing: 2 });

  if (glowColor) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 24;
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = 3;
    rr(ctx, 0, 0, w, h, 8);
    ctx.stroke();
  }
  ctx.restore();
}

// ── draw the chalkboard ──
function drawChalkboard(ctx, t, env) {
  const { x, y, w, h } = BOARD_RECT;

  // frame
  ctx.fillStyle = BOARD_FRAME;
  rr(ctx, x - 16, y - 16, w + 32, h + 32, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // board surface
  const bg = ctx.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, '#22322A');
  bg.addColorStop(0.5, BOARD);
  bg.addColorStop(1, '#16211B');
  ctx.fillStyle = bg;
  rr(ctx, x, y, w, h, 6);
  ctx.fill();

  // chalk dust smudges
  const r = rng(13);
  ctx.save();
  rr(ctx, x, y, w, h, 6);
  ctx.clip();
  for (let i = 0; i < 20; i++) {
    ctx.fillStyle = `rgba(232,228,220,${0.01 + r() * 0.02})`;
    ctx.beginPath();
    ctx.ellipse(x + r() * w, y + r() * h, 40 + r() * 80, 10 + r() * 20, r() * 3, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // chalk tray
  ctx.fillStyle = BOARD_FRAME;
  ctx.fillRect(x - 16, y + h + 8, w + 32, 16);
  ctx.fillStyle = 'rgba(255,220,180,0.08)';
  ctx.fillRect(x - 16, y + h + 8, w + 32, 3);
  // chalk sticks on tray
  ctx.fillStyle = CHALK;
  rr(ctx, x + 40, y + h + 10, 40, 8, 4);
  ctx.fill();
  ctx.fillStyle = withAlpha(AMBER, 0.8);
  rr(ctx, x + 100, y + h + 10, 30, 8, 4);
  ctx.fill();

  // ── chalk writing (appears progressively) ──
  const writeP = env.reached('two-views') ? easeOut(clamp(env.phase('two-views').local / 1.5)) : 0;
  const pipeP = env.reached('pipeline') ? easeOut(clamp(env.phase('pipeline').local / 1.2)) : 0;
  const sgP = env.reached('stopgrad') ? easeOut(clamp(env.phase('stopgrad').local / 1.0)) : 0;

  ctx.save();
  rr(ctx, x, y, w, h, 6);
  ctx.clip();

  // "target" written on board
  if (writeP > 0) {
    const chars = 'target: view B';
    const shown = Math.floor(chars.length * writeP);
    text(ctx, chars.slice(0, shown), x + 60, y + 80, { size: 44, family: 'mono', weight: 700, color: CHALK, alpha: 0.9 });
    // underline
    if (writeP >= 1) {
      ctx.strokeStyle = withAlpha(CHALK, 0.5);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 60, y + 95);
      ctx.lineTo(x + 60 + 280, y + 93);
      ctx.stroke();
    }
  }

  // pipeline diagram on board
  if (pipeP > 0) {
    const py = y + 180;
    // online branch (top)
    text(ctx, 'online', x + 60, py - 10, { size: 30, family: 'mono', weight: 700, color: withAlpha(SKY, 0.9), alpha: pipeP });
    const boxes1 = ['enc', 'proj', 'pred'];
    boxes1.forEach((b, i) => {
      const bx = x + 60 + i * 180;
      const bp = clamp(pipeP * 3 - i * 0.5);
      if (bp <= 0) return;
      ctx.globalAlpha = bp;
      ctx.strokeStyle = withAlpha(SKY, 0.7);
      ctx.lineWidth = 2;
      rr(ctx, bx, py + 10, 120, 50, 8);
      ctx.stroke();
      text(ctx, b, bx + 60, py + 44, { size: 28, family: 'mono', weight: 700, color: withAlpha(SKY, 0.9), align: 'center' });
      ctx.globalAlpha = 1;
      if (i < 2) {
        ctx.strokeStyle = withAlpha(SKY, 0.4 * bp);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx + 120, py + 35);
        ctx.lineTo(bx + 180, py + 35);
        ctx.stroke();
      }
    });

    // target branch (bottom)
    const py2 = py + 100;
    text(ctx, 'target', x + 60, py2 - 10, { size: 30, family: 'mono', weight: 700, color: withAlpha(ROSE, 0.9), alpha: pipeP });
    const boxes2 = ['enc', 'proj'];
    boxes2.forEach((b, i) => {
      const bx = x + 60 + i * 180;
      const bp = clamp(pipeP * 3 - i * 0.5 - 0.3);
      if (bp <= 0) return;
      ctx.globalAlpha = bp;
      ctx.strokeStyle = withAlpha(ROSE, 0.7);
      ctx.lineWidth = 2;
      rr(ctx, bx, py2 + 10, 120, 50, 8);
      ctx.stroke();
      text(ctx, b, bx + 60, py2 + 44, { size: 28, family: 'mono', weight: 700, color: withAlpha(ROSE, 0.9), align: 'center' });
      ctx.globalAlpha = 1;
      if (i < 1) {
        ctx.strokeStyle = withAlpha(ROSE, 0.4 * bp);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx + 120, py2 + 35);
        ctx.lineTo(bx + 180, py2 + 35);
        ctx.stroke();
      }
    });
  }

  // stop-gradient symbol
  if (sgP > 0) {
    const sx = x + w - 180;
    const sy = y + 250;
    ctx.globalAlpha = sgP;
    // barrier wall
    ctx.strokeStyle = withAlpha(AMBER, 0.8);
    ctx.lineWidth = 5;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(sx, sy - 40);
    ctx.lineTo(sx, sy + 40);
    ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, 'stop-grad', sx, sy + 70, { size: 28, family: 'mono', weight: 700, color: withAlpha(AMBER, 0.9), align: 'center' });
    // blocked arrow
    ctx.strokeStyle = withAlpha(DIM, 0.5);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx + 60, sy);
    ctx.lineTo(sx + 10, sy);
    ctx.stroke();
    // X mark
    ctx.strokeStyle = withAlpha(ROSE, 0.8);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx - 8, sy - 8);
    ctx.lineTo(sx + 8, sy + 8);
    ctx.moveTo(sx + 8, sy - 8);
    ctx.lineTo(sx - 8, sy + 8);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

// ── draw teacher silhouette at the board ──
function drawTeacher(ctx, t, env) {
  const x = TEACHER_X;
  const baseY = BOARD_RECT.y + BOARD_RECT.h + 60;
  const bob = Math.sin(t * 0.8) * 2;
  // writing arm motion — slow, deliberate
  const writing = env.reached('two-views') && !env.reached('stopgrad');
  const armAngle = writing ? Math.sin(t * 1.2) * 0.15 - 0.3 : -0.1;

  ctx.save();
  ctx.translate(x, baseY + bob);

  // body silhouette
  ctx.fillStyle = '#0A0605';
  ctx.beginPath();
  ctx.moveTo(-35, 0);
  ctx.quadraticCurveTo(-45, -100, -25, -160);
  ctx.lineTo(25, -160);
  ctx.quadraticCurveTo(45, -100, 35, 0);
  ctx.closePath();
  ctx.fill();

  // head
  ctx.beginPath();
  ctx.arc(0, -190, 26, 0, TAU);
  ctx.fill();

  // hair bun (teacher)
  ctx.beginPath();
  ctx.arc(0, -215, 14, 0, TAU);
  ctx.fill();

  // warm rim light
  ctx.strokeStyle = 'rgba(255,190,100,0.15)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(25, -160);
  ctx.quadraticCurveTo(45, -100, 35, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -190, 26, -0.3, 0.6);
  ctx.stroke();

  // arm holding chalk, raised toward board
  ctx.save();
  ctx.translate(20, -140);
  ctx.rotate(armAngle);
  ctx.strokeStyle = '#0A0605';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(50, -30);
  ctx.stroke();
  // chalk stick
  ctx.fillStyle = CHALK;
  rr(ctx, 48, -36, 20, 6, 3);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

// ── draw student desk ──
function drawDesk(ctx, t, env) {
  const y = DESK_Y;

  // desk surface
  const dg = ctx.createLinearGradient(0, y, 0, y + 80);
  dg.addColorStop(0, DESK_HI);
  dg.addColorStop(1, DESK);
  ctx.fillStyle = dg;
  rr(ctx, 80, y, W - 160, 80, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // desk edge highlight
  ctx.fillStyle = 'rgba(255,220,180,0.08)';
  ctx.fillRect(80, y, W - 160, 3);

  // notebook on desk (open)
  const nx = 200;
  const ny = y - 30;
  ctx.save();
  ctx.translate(nx, ny);
  ctx.rotate(-0.05);
  // notebook shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  rr(ctx, 4, 6, 280, 120, 6);
  ctx.fill();
  // pages
  ctx.fillStyle = PAPER;
  rr(ctx, 0, 0, 280, 120, 6);
  ctx.fill();
  // center spine
  ctx.strokeStyle = 'rgba(0,0,0,0.15)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(140, 4);
  ctx.lineTo(140, 116);
  ctx.stroke();
  // ruled lines
  ctx.strokeStyle = 'rgba(100,130,180,0.2)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(12, 24 + i * 20);
    ctx.lineTo(130, 24 + i * 20);
    ctx.moveTo(150, 24 + i * 20);
    ctx.lineTo(268, 24 + i * 20);
    ctx.stroke();
  }
  // scribbled "prediction" on left page
  const scribbleP = env.reached('pipeline') ? easeOut(clamp(env.phase('pipeline').local / 1.0)) : 0;
  if (scribbleP > 0) {
    ctx.strokeStyle = withAlpha(SKY, 0.7);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    const r = rng(99);
    ctx.beginPath();
    ctx.moveTo(20, 40);
    for (let i = 0; i < 20 * scribbleP; i++) {
      ctx.lineTo(20 + i * 5, 40 + Math.sin(i * 0.8) * 8 + r() * 4);
    }
    ctx.stroke();
    text(ctx, 'prediction', 70, 100, { size: 24, family: 'mono', weight: 700, color: withAlpha(SKY, 0.8), align: 'center', alpha: scribbleP });
  }
  ctx.restore();

  // pencil on desk
  ctx.save();
  ctx.translate(550, y + 30);
  ctx.rotate(0.3);
  ctx.fillStyle = AMBER;
  rr(ctx, 0, 0, 120, 10, 3);
  ctx.fill();
  ctx.fillStyle = '#E8C090';
  ctx.beginPath();
  ctx.moveTo(120, 0);
  ctx.lineTo(140, 5);
  ctx.lineTo(120, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#333';
  ctx.beginPath();
  ctx.moveTo(140, 3);
  ctx.lineTo(148, 5);
  ctx.lineTo(140, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // student silhouette (back of head, foreground bottom)
  const sx = 540;
  const sy = y + 200;
  const sBob = Math.sin(t * 1.1) * 2;
  ctx.save();
  ctx.translate(sx, sy + sBob);
  ctx.fillStyle = '#0A0605';
  // shoulders
  ctx.beginPath();
  ctx.moveTo(-80, 60);
  ctx.quadraticCurveTo(-90, -20, -50, -50);
  ctx.lineTo(50, -50);
  ctx.quadraticCurveTo(90, -20, 80, 60);
  ctx.closePath();
  ctx.fill();
  // head (back view)
  ctx.beginPath();
  ctx.arc(0, -80, 40, 0, TAU);
  ctx.fill();
  // hair
  ctx.beginPath();
  ctx.arc(0, -90, 42, Math.PI * 0.1, Math.PI * 0.9);
  ctx.fill();
  // rim light
  ctx.strokeStyle = 'rgba(255,190,100,0.12)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -80, 40, -0.5, 0.3);
  ctx.stroke();
  ctx.restore();
}

// ── connection line: prediction matches target ──
function drawConnection(ctx, t, env) {
  if (!env.reached('pipeline')) return;
  const p = env.reached('stopgrad') ? 1 : easeOut(clamp(env.phase('pipeline').local / 1.5));

  // from student prediction (notebook) up to the target on the board
  const x0 = 340;  // notebook prediction area
  const y0 = DESK_Y - 40;
  const x1 = 500;  // target area on board
  const y1 = BOARD_RECT.y + BOARD_RECT.h - 60;

  const midX = (x0 + x1) / 2 + 80;
  const midY = (y0 + y1) / 2;

  ctx.save();
  // glowing connection curve
  ctx.strokeStyle = withAlpha(AMBER, 0.6 * p);
  ctx.lineWidth = 4;
  ctx.shadowColor = AMBER;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(midX, midY, lerp(x0, x1, p), lerp(y0, y1, p));
  ctx.stroke();

  // traveling pulse along the connection
  if (p >= 1) {
    const pulseT = (t * 0.8) % 1;
    const px = lerp(x0, x1, pulseT);
    const py = lerp(y0, y1, pulseT) - Math.sin(pulseT * Math.PI) * 60;
    ctx.fillStyle = AMBER;
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(px, py, 8, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// ── collapse prevention visualization ──
function drawCollapseViz(ctx, t, env) {
  if (!env.is('collapse')) return;
  const p = env.phase('collapse');
  const vp = easeOut(clamp(p.local / 0.8));
  if (vp <= 0) return;

  const cx = W / 2;
  const cy = 780;

  ctx.save();
  ctx.globalAlpha = vp;

  // dark panel behind
  ctx.fillStyle = 'rgba(10,6,5,0.85)';
  rr(ctx, 100, cy - 120, W - 200, 280, 20);
  ctx.fill();
  ctx.strokeStyle = withAlpha(ROSE, 0.3);
  ctx.lineWidth = 2;
  ctx.stroke();

  text(ctx, 'without these three:', cx, cy - 70, { size: 32, family: 'mono', weight: 700, color: withAlpha(DIM, 0.9), align: 'center', letterSpacing: 4 });

  // all arrows collapsing to one point (the failure mode)
  const collapseP = easeInOut(clamp((p.local - 0.3) / 0.8));
  const points = [[-200, -30], [-100, 40], [0, -50], [100, 30], [200, -20]];
  points.forEach(([dx, dy], i) => {
    const sx = cx + dx;
    const sy = cy + dy;
    const ex = lerp(sx, cx, collapseP);
    const ey = lerp(sy, cy + 20, collapseP);
    ctx.strokeStyle = withAlpha(ROSE, 0.5 * (1 - collapseP * 0.5));
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    // dot at start
    ctx.fillStyle = withAlpha(SKY, 0.7 * (1 - collapseP));
    ctx.beginPath();
    ctx.arc(sx, sy, 8, 0, TAU);
    ctx.fill();
  });

  // the collapsed point
  if (collapseP > 0.5) {
    const cp = (collapseP - 0.5) / 0.5;
    ctx.fillStyle = withAlpha(ROSE, 0.8 * cp);
    ctx.shadowColor = ROSE;
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(cx, cy + 20, 16 * cp, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    text(ctx, 'collapse', cx, cy + 70, { size: 32, family: 'mono', weight: 700, color: withAlpha(ROSE, cp), align: 'center' });
  }

  // the three protections pushing back
  const protP = easeOut(clamp((p.local - 1.5) / 0.8));
  if (protP > 0) {
    const labels = ['stop-grad', 'predictor', 'momentum'];
    const colors = [AMBER, SKY, ROSE];
    labels.forEach((lab, i) => {
      const lx = cx - 200 + i * 200;
      const ly = cy + 130;
      const lp = clamp(protP * 3 - i * 0.3);
      if (lp <= 0) return;
      ctx.globalAlpha = vp * lp;
      ctx.fillStyle = withAlpha(colors[i], 0.15);
      rr(ctx, lx - 80, ly - 25, 160, 50, 10);
      ctx.fill();
      ctx.strokeStyle = withAlpha(colors[i], 0.6);
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, lab, lx, ly + 8, { size: 26, family: 'mono', weight: 700, color: colors[i], align: 'center' });
      ctx.globalAlpha = vp;
    });
  }

  ctx.restore();
}

// ── floating view cards ──
function drawCards(ctx, t, env) {
  const appearP = env.reached('two-views') ? easeOutBack(clamp(env.phase('two-views').local / 0.6)) : 0;
  if (appearP <= 0) return;

  const float1 = Math.sin(t * 0.7) * 6;
  const float2 = Math.sin(t * 0.7 + 1.5) * 6;
  const rot1 = Math.sin(t * 0.5) * 0.03 - 0.04;
  const rot2 = Math.sin(t * 0.5 + 1) * 0.03 + 0.04;

  const isPipeline = env.is('pipeline');
  const glowA = isPipeline ? SKY : null;
  const glowB = isPipeline ? ROSE : null;

  drawViewCard(ctx, CARD_A.x, CARD_A.y + float1, CARD_A.w, CARD_A.h, rot1, 'view A', 42, {
    alpha: appearP, glowColor: glowA, scale: appearP,
  });
  drawViewCard(ctx, CARD_B.x, CARD_B.y + float2, CARD_B.w, CARD_B.h, rot2, 'view B', 77, {
    alpha: appearP, glowColor: glowB, scale: appearP,
  });

  // "same object" link between cards
  if (appearP >= 1) {
    const linkP = env.reached('two-views') ? easeOut(clamp((env.phase('two-views').local - 0.5) / 0.5)) : 0;
    if (linkP > 0) {
      ctx.save();
      ctx.strokeStyle = withAlpha(INK, 0.25 * linkP);
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(CARD_A.x + CARD_A.w, CARD_A.y + CARD_A.h / 2);
      ctx.lineTo(CARD_B.x, CARD_B.y + CARD_B.h / 2);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, 'same object', (CARD_A.x + CARD_A.w + CARD_B.x) / 2, CARD_A.y + CARD_A.h / 2 - 16, {
        size: 26, family: 'mono', weight: 700, color: withAlpha(INK, 0.5 * linkP), align: 'center', letterSpacing: 2,
      });
      ctx.restore();
    }
  }
}

// ── background ──
function drawBackground(ctx, t) {
  ctx.fillStyle = BG_DEEP;
  ctx.fillRect(0, 0, W, H);

  // wall gradient
  const wg = ctx.createLinearGradient(0, 0, 0, 900);
  wg.addColorStop(0, WALL);
  wg.addColorStop(0.6, WALL_HI);
  wg.addColorStop(1, BG_DEEP);
  ctx.fillStyle = wg;
  ctx.fillRect(0, 0, W, 900);

  // warm ambient glow from upper left (classroom window light)
  const wg2 = ctx.createRadialGradient(200, 200, 50, 200, 400, 700);
  wg2.addColorStop(0, 'rgba(255,190,100,0.06)');
  wg2.addColorStop(1, 'rgba(255,190,100,0)');
  ctx.fillStyle = wg2;
  ctx.fillRect(0, 0, W, 900);

  // floor
  ctx.fillStyle = '#0E0806';
  ctx.fillRect(0, 1150, W, H - 1150);

  // soft baseboard line
  ctx.fillStyle = 'rgba(255,200,140,0.04)';
  ctx.fillRect(0, 1148, W, 3);
}

// ── hook overlay ──
function drawHook(ctx, t, env) {
  if (!env.is('hook')) return;
  const p = env.phase('hook');
  const tp = easeOut(clamp(p.local / 0.5));
  const outP = 1 - easeInOut(clamp((p.local - p.dur * 0.7) / (p.dur * 0.3)));

  ctx.save();
  ctx.globalAlpha = tp * outP;
  ctx.fillStyle = 'rgba(10,6,5,0.8)';
  rr(ctx, 80, 700, W - 160, 180, 20);
  ctx.fill();
  text(ctx, 'No classmates.', W / 2, 770, { size: 56, family: 'display', weight: 800, color: INK, align: 'center' });
  text(ctx, 'Zero negatives.', W / 2, 840, { size: 56, family: 'display', weight: 800, color: ROSE, align: 'center' });
  ctx.restore();
}

// ── lock overlay ──
function drawLock(ctx, t, env) {
  if (!env.is('lock')) return;
  const p = env.phase('lock');
  const tp = easeOut(clamp(p.local / 0.6));

  ctx.save();
  ctx.globalAlpha = tp;
  ctx.fillStyle = 'rgba(10,6,5,0.85)';
  rr(ctx, 60, 700, W - 120, 200, 24);
  ctx.fill();
  ctx.strokeStyle = withAlpha(ROSE, 0.4);
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'No negatives needed.', W / 2, 780, { size: 52, family: 'display', weight: 800, color: INK, align: 'center' });
  text(ctx, 'One teacher is enough.', W / 2, 850, { size: 52, family: 'display', weight: 800, color: ROSE, align: 'center' });
  ctx.restore();
}

// ── chalk dust particles ──
function drawDust(ctx, t) {
  const r = rng(21);
  ctx.save();
  for (let i = 0; i < 40; i++) {
    const x0 = r() * W;
    const y0 = r() * 900;
    const speed = 6 + r() * 10;
    const y = (y0 + t * speed) % 900;
    const x = x0 + Math.sin(t * 0.4 + i * 1.3) * 30;
    const a = 0.04 + 0.04 * Math.sin(t * 1.5 + i);
    ctx.fillStyle = `rgba(232,228,220,${a})`;
    ctx.beginPath();
    ctx.arc(x, y + 100, 1 + r() * 2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// ── main draw ──
export default defineVideo({
  id: 119,
  backdrop: false,
  draw(ctx, t, env) {
    drawBackground(ctx, t);
    drawChalkboard(ctx, t, env);
    drawTeacher(ctx, t, env);
    drawCards(ctx, t, env);
    drawConnection(ctx, t, env);
    drawDesk(ctx, t, env);
    drawCollapseViz(ctx, t, env);
    drawHook(ctx, t, env);
    drawLock(ctx, t, env);
    drawDust(ctx, t);

    vignette(ctx, 0.5);
    grain(ctx, t, 0.02);
  },
});
