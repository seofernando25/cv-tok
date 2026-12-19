// Q108 · "Yell shuffle" — format: square-dance.
// A warm barn dance on a perspective wooden floor. Sixteen dancer dots in four color groups
// (channel groups) mix only inside their group (grouped pointwise conv); on the caller's
// "shuffle!" they swap partners across groups along arcing paths (channel shuffle), so the
// next group conv mixes channels from every prior group. The v2 beat splits the formation
// into identity/transform branches, concatenates, and shuffles again. All motion keys off
// env phases and cues; the shuffle permutation is a real bijection on the 4x4 grid.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, rng, rr, text, vignette, grain, withAlpha, mix, shade,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const CREAM = '#FFF3D6';
const BANNER = '#7A1F2B';
const AMBER = '#FFC23D';
const RED = '#FF4D6A';
const GROUP_COL = ['#FF7A45', '#2EE6C8', '#FFC23D', '#B983FF'];
const COLS = [0.18, 0.39, 0.61, 0.82];
const ROWS = [0.1, 0.32, 0.54, 0.76];

// channel shuffle: a real bijection on the 4x4 grid — every dancer swaps group and row
const P = (cell) => [(cell[0] + 1) % 4, (cell[1] + cell[0]) % 4];

function proj(u, v) {
  const s = 0.5 + 0.7 * v;
  return { x: 540 + (u - 0.5) * 760 * s, y: 430 + 760 * v, r: 13 + 15 * v };
}

/** Where dancer (c,r) stands right now: settled cell, or an arcing flight between cells. */
function dancerPos(c, r, env) {
  let cell = [c, r];
  let arc = null;
  const s1 = env.phase('shuffle');
  if (env.reached('shuffle')) {
    const cue = env.cue('shuffle', 'shuffle');
    // cue = seconds since the yelled word; the flight starts on the word
    const q = cue >= 0 ? easeInOut(clamp(cue / 1.1)) : s1.local > 2.5 ? easeInOut(clamp((s1.local - 2.5) / 1.1)) : 0;
    if (q < 1) {
      const to = P(cell);
      arc = { a: proj(COLS[c], ROWS[r]), b: proj(COLS[to[0]], ROWS[to[1]]), q };
    } else cell = P(cell);
  }
  if (env.reached('v2')) {
    const L = env.phase('v2').local;
    const cue = env.cue('v2', 'shuffle');
    const q2 = cue >= 0 ? easeInOut(clamp(cue / 1.0)) : L > 3 ? easeInOut(clamp((L - 3) / 1.0)) : 0;
    if (q2 > 0 && q2 < 1) {
      const to = P(cell);
      arc = { a: proj(COLS[cell[0]], ROWS[cell[1]]), b: proj(COLS[to[0]], ROWS[to[1]]), q: q2 };
    } else if (q2 >= 1) cell = P(cell);
  }
  // v2 concatenate: the formation compresses toward the center line
  let k = 1;
  if (env.reached('v2')) {
    const L = env.phase('v2').local;
    k = 1 - 0.3 * easeInOut(clamp((L - 0.8) / 1.0));
  }
  let x;
  let y;
  let rad;
  if (arc) {
    x = lerp(arc.a.x, arc.b.x, arc.q);
    y = lerp(arc.a.y, arc.b.y, arc.q) - Math.sin(arc.q * Math.PI) * 70;
    rad = lerp(arc.a.r, arc.b.r, arc.q);
  } else {
    const p = proj(COLS[cell[0]], ROWS[cell[1]]);
    x = p.x;
    y = p.y;
    rad = p.r;
  }
  x = 540 + (x - 540) * k;
  return { x, y, r: rad, cell, flight: arc ? Math.sin(arc.q * Math.PI) : 0 };
}

// ── barn ──
function drawBarn(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1A0F08');
  g.addColorStop(0.5, '#241407');
  g.addColorStop(1, '#0C0704');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // back wall planks
  ctx.strokeStyle = 'rgba(255,255,255,0.022)';
  ctx.lineWidth = 2;
  for (let x = 40; x < W; x += 86) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 400);
    ctx.stroke();
  }
  // floor trapezoid
  const fg = ctx.createLinearGradient(0, 380, 0, 1250);
  fg.addColorStop(0, '#4A2F18');
  fg.addColorStop(0.5, '#66421F');
  fg.addColorStop(1, '#7A4E26');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(240, 380);
  ctx.lineTo(840, 380);
  ctx.lineTo(1120, 1250);
  ctx.lineTo(-40, 1250);
  ctx.closePath();
  ctx.fill();
  // plank lines converging on the vanishing point
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(240, 380);
  ctx.lineTo(840, 380);
  ctx.lineTo(1120, 1250);
  ctx.lineTo(-40, 1250);
  ctx.closePath();
  ctx.clip();
  for (let i = 0; i <= 14; i++) {
    const bx = -40 + (i / 14) * 1160;
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(540, 300);
    ctx.lineTo(bx, 1250);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,220,160,0.05)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(540, 300);
    ctx.lineTo(bx + 5, 1250);
    ctx.stroke();
  }
  // horizontal plank joints, perspective-spaced
  for (let i = 0; i <= 12; i++) {
    const y = 380 + 870 * Math.pow(i / 12, 1.5);
    ctx.strokeStyle = 'rgba(0,0,0,0.20)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-40, y);
    ctx.lineTo(1120, y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,220,160,0.045)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-40, y + 3);
    ctx.lineTo(1120, y + 3);
    ctx.stroke();
  }
  // warm spotlight pool
  const sg = ctx.createRadialGradient(540, 850, 60, 540, 850, 720);
  sg.addColorStop(0, 'rgba(255,190,110,0.10)');
  sg.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(-40, 380, 1160, 870);
  ctx.restore();
  // soften the far edge and calm the caption band below the dancers
  const edge = ctx.createLinearGradient(0, 380, 0, 480);
  edge.addColorStop(0, 'rgba(26,15,8,0.55)');
  edge.addColorStop(1, 'rgba(26,15,8,0)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 380, W, 100);
  const calm = ctx.createLinearGradient(0, 1100, 0, 1330);
  calm.addColorStop(0, 'rgba(12,7,4,0)');
  calm.addColorStop(1, 'rgba(12,7,4,0.88)');
  ctx.fillStyle = calm;
  ctx.fillRect(0, 1100, W, 230);
}

function drawPennants(ctx, t) {
  const yAt = (x) => 50 + Math.sin((x / W) * Math.PI) * 55;
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 20) {
    if (x === 0) ctx.moveTo(x, yAt(x));
    else ctx.lineTo(x, yAt(x));
  }
  ctx.stroke();
  for (let i = 0; i <= 19; i++) {
    const x = (i * W) / 19;
    const y = yAt(x) + Math.sin(t * 1.1 + x * 0.01) * 2;
    ctx.fillStyle = withAlpha(GROUP_COL[i % 4], 0.9);
    ctx.beginPath();
    ctx.moveTo(x - 13, y);
    ctx.lineTo(x + 13, y);
    ctx.lineTo(x, y + 26);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBanner(ctx, t, bounce, cueS) {
  const swing = Math.sin(t * 0.9) * 0.008 + (bounce > 0 ? bounce * 0.02 * Math.sin(cueS * 15) : 0);
  ctx.save();
  ctx.translate(540, 190);
  ctx.rotate(swing);
  ctx.translate(-540, -190);
  // ropes
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(260, 132);
  ctx.lineTo(180, 16);
  ctx.moveTo(820, 132);
  ctx.lineTo(900, 16);
  ctx.stroke();
  // fabric with a gentle wave
  const bg = ctx.createLinearGradient(0, 130, 0, 252);
  bg.addColorStop(0, '#8E2433');
  bg.addColorStop(1, BANNER);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(240, 130);
  for (let x = 240; x <= 840; x += 20) ctx.lineTo(x, 130 + Math.sin(x * 0.02 + t * 1.2) * 5);
  for (let x = 840; x >= 240; x -= 20) ctx.lineTo(x, 250 + Math.sin(x * 0.02 + t * 1.2 + 0.5) * 7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 4;
  text(ctx, 'SHUFFLENET', 540, 212, { size: 72, weight: 800, family: 'display', color: CREAM, align: 'center', letterSpacing: 6 });
  ctx.restore();
  ctx.restore();
}

function drawLanterns(ctx, t) {
  for (const lx of [90, 990]) {
    const sway = Math.sin(t * 0.7 + lx) * 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx, 250);
    ctx.lineTo(lx + sway, 300);
    ctx.stroke();
    ctx.save();
    ctx.shadowColor = '#FFD9A0';
    ctx.shadowBlur = 34;
    ctx.fillStyle = 'rgba(255,217,160,0.92)';
    ctx.beginPath();
    ctx.arc(lx + sway, 318, 15, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(20,10,6,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lx + sway - 15, 318);
    ctx.lineTo(lx + sway + 15, 318);
    ctx.moveTo(lx + sway, 303);
    ctx.lineTo(lx + sway, 333);
    ctx.stroke();
    ctx.fillStyle = '#140B08';
    ctx.fillRect(lx + sway - 10, 296, 20, 8);
  }
}

function drawCaller(ctx, t, env, bounce, cueS) {
  const bob = Math.sin(t * 2) * 3;
  const raise = bounce > 0 ? bounce * 14 * Math.sin(cueS * 12) : 0;
  ctx.save();
  ctx.translate(0, bob - raise * 0.4);
  ctx.fillStyle = '#140B08';
  // body
  rr(ctx, 104, 720, 96, 260, 40);
  ctx.fill();
  // head
  ctx.beginPath();
  ctx.arc(152, 664, 34, 0, TAU);
  ctx.fill();
  // hat
  ctx.beginPath();
  ctx.ellipse(152, 634, 48, 10, 0, 0, TAU);
  ctx.fill();
  rr(ctx, 130, 598, 44, 38, 8);
  ctx.fill();
  // arm + mic (warm under-stroke gives the black arm a rim light)
  ctx.strokeStyle = 'rgba(255,190,110,0.22)';
  ctx.lineWidth = 21;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(176, 752);
  ctx.lineTo(216, 700 - raise);
  ctx.stroke();
  ctx.strokeStyle = '#140B08';
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(176, 752);
  ctx.lineTo(216, 700 - raise);
  ctx.stroke();
  ctx.save();
  ctx.shadowColor = AMBER;
  ctx.shadowBlur = 10 + 20 * bounce;
  ctx.fillStyle = '#2A1A10';
  ctx.beginPath();
  ctx.arc(224, 692 - raise, 11, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = withAlpha(AMBER, 0.6 + 0.4 * bounce);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
  // warm rim light
  ctx.strokeStyle = 'rgba(255,190,110,0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(152, 664, 34, Math.PI * 0.7, Math.PI * 1.25);
  ctx.stroke();
  ctx.restore();
}

// ── dancers ──
function drawDancer(ctx, s, col, t, i, style, bounce, cueS) {
  const bob = Math.sin(t * 2.2 + i * 1.3) * s.r * 0.14;
  const y = s.y + bob;
  let scale = 1 + style.pulse * 0.14 * Math.sin(t * 8 + i);
  if (bounce > 0) scale *= 1 + bounce * 0.22 * Math.sin(cueS * 22 + i);
  const r = s.r * scale;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + s.r * 0.95, s.r * 1.05, s.r * 0.32, 0, 0, TAU);
  ctx.fill();
  if (style.ghost > 0.5) {
    // identity branch: hollow outline, unchanged
    ctx.strokeStyle = withAlpha(col, 0.85);
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(s.x, y, r, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = withAlpha(col, 0.25);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(s.x, y, r * 0.55, 0, TAU);
    ctx.stroke();
    return;
  }
  const g = ctx.createRadialGradient(s.x - r * 0.35, y - r * 0.4, r * 0.15, s.x, y, r);
  g.addColorStop(0, shade(col, 0.45));
  g.addColorStop(0.6, col);
  g.addColorStop(1, shade(col, -0.35));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(s.x, y, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.arc(s.x - r * 0.3, y - r * 0.35, r * 0.18, 0, TAU);
  ctx.fill();
  if (style.pulse > 0.05) {
    ctx.strokeStyle = withAlpha(col, 0.5 * style.pulse);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(s.x, y, r + 8 + 4 * Math.sin(t * 8 + i), 0, TAU);
    ctx.stroke();
  }
}

/** Curved group-conv connection between two dancers, with an optional traveling pulse. */
function groupArc(ctx, a, b, col, alpha, t, phase, pulsing) {
  if (alpha <= 0.01) return;
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const cx = mx + (mx - 540) * 0.22;
  const cy = my - 34;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = col;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo(cx, cy, b.x, b.y);
  ctx.stroke();
  if (pulsing) {
    const s = (t * 0.55 + phase) % 1;
    const q = 1 - s;
    const px = q * q * a.x + 2 * q * s * cx + s * s * b.x;
    const py = q * q * a.y + 2 * q * s * cy + s * s * b.y;
    ctx.fillStyle = CREAM;
    ctx.shadowColor = col;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function arcAlpha(env) {
  if (env.is('hook')) return 0;
  if (env.is('setup')) return clamp((env.phase('setup').local - 0.4) / 0.8);
  if (env.is('trap')) return 0.22;
  if (env.is('shuffle')) return 0.22;
  if (env.is('why')) return 0.5;
  if (env.is('answer')) return clamp(env.phase('answer').local / 0.6);
  if (env.is('path')) return 0.35;
  if (env.is('v2')) {
    const L = env.phase('v2').local;
    return L < 1.9 ? 0.35 * (1 - clamp(L / 0.8)) : clamp((L - 2.9) / 0.6);
  }
  return 1;
}

// ── trap: cross-group information tries to flow and gets blocked ──
function drawTrap(ctx, env, states) {
  if (!env.is('trap')) return;
  const L = env.phase('trap').local;
  for (const row of [1, 2]) {
    const a = states.find((s) => s.id[0] === 0 && s.id[1] === row);
    const b = states.find((s) => s.id[0] === 2 && s.id[1] === row);
    if (!a || !b) continue;
    ctx.save();
    ctx.strokeStyle = withAlpha(RED, 0.35);
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const travel = clamp((L - 0.3 - row * 0.5) / 1.1);
    if (travel > 0 && travel < 0.55) {
      const px = lerp(a.x, b.x, travel / 0.55);
      const py = lerp(a.y, b.y, travel / 0.55);
      ctx.fillStyle = RED;
      ctx.shadowColor = RED;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, TAU);
      ctx.fill();
    } else if (travel >= 0.55) {
      const ringP = clamp((travel - 0.55) / 0.45);
      const bx = lerp(a.x, b.x, 0.55);
      const by = lerp(a.y, b.y, 0.55);
      ctx.strokeStyle = withAlpha(RED, 1 - ringP);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(bx, by, 8 + ringP * 26, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ── shuffle arrows (row 0 shows the swap pattern) ──
function drawShuffleArrows(ctx, env) {
  if (!env.is('shuffle')) return;
  const cue = env.cue('shuffle', 'shuffle');
  const local = env.phase('shuffle').local;
  const q = cue >= 0 ? clamp(cue / 1.1) : local > 2.5 ? clamp((local - 2.5) / 1.1) : 0;
  if (q <= 0 || q >= 1) return;
  const a = Math.sin(q * Math.PI) * 0.85;
  for (let c = 0; c < 4; c++) {
    const from = proj(COLS[c], ROWS[0]);
    const to0 = P([c, 0]);
    const to = proj(COLS[to0[0]], ROWS[to0[1]]);
    const mx = (from.x + to.x) / 2;
    const my = (from.y + to.y) / 2 - 90;
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y - from.r - 6);
    ctx.quadraticCurveTo(mx, my, to.x, to.y - to.r - 6);
    ctx.stroke();
    ctx.setLineDash([]);
    // arrowhead near the target
    const s = 0.82;
    const qq = 1 - s;
    const px = qq * qq * from.x + 2 * qq * s * mx + s * s * to.x;
    const py = qq * qq * (from.y - from.r - 6) + 2 * qq * s * my + s * s * (to.y - to.r - 6);
    const ang = Math.atan2(to.y - py, to.x - px);
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.moveTo(px + Math.cos(ang) * 14, py + Math.sin(ang) * 14);
    ctx.lineTo(px + Math.cos(ang + 2.5) * 12, py + Math.sin(ang + 2.5) * 12);
    ctx.lineTo(px + Math.cos(ang - 2.5) * 12, py + Math.sin(ang - 2.5) * 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

// ── v1 unit path chips ──
const CHIPS = ['GROUP 1×1', 'SHUFFLE', 'DEPTHWISE', 'SHORTCUT'];
function drawChips(ctx, env, t) {
  let a = 0;
  if (env.is('path')) a = clamp(env.phase('path').local / 0.5);
  else if (env.reached('v2')) a = 1 - clamp(env.phase('v2').local / 0.5);
  else if (env.reached('path')) a = 1;
  if (a <= 0.01) return;
  const L = env.phase('path').local;
  const w = 200;
  const h = 56;
  const y = 1092;
  // flow line above the chips
  ctx.save();
  ctx.globalAlpha *= a * 0.8;
  ctx.strokeStyle = withAlpha(AMBER, 0.5);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(140, 1076);
  ctx.lineTo(800, 1076);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const fx = 140 + ((t * 90 + i * 110) % 660);
    ctx.fillStyle = AMBER;
    ctx.beginPath();
    ctx.arc(fx, 1076, 4.5, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  CHIPS.forEach((label, i) => {
    const cx = 140 + i * 220;
    const app = clamp((L - i * 0.25) / 0.4);
    if (app <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= a * app;
    rr(ctx, cx - w / 2, y, w, h, 14);
    ctx.fillStyle = 'rgba(20,12,8,0.88)';
    ctx.fill();
    ctx.strokeStyle = withAlpha(AMBER, 0.8);
    ctx.lineWidth = 2.5;
    ctx.stroke();
    text(ctx, label, cx, y + 38, { size: 36, weight: 700, family: 'mono', color: CREAM, align: 'center' });
    ctx.restore();
  });
}

// ── v2 split labels ──
function drawV2Labels(ctx, env) {
  if (!env.reached('v2')) return;
  const L = env.phase('v2').local;
  const a = clamp(L / 0.5) * (1 - clamp((L - 2.9) / 0.5));
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.strokeStyle = withAlpha(CREAM, 0.4);
  ctx.lineWidth = 2.5;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.moveTo(540, 470);
  ctx.lineTo(540, 1040);
  ctx.stroke();
  ctx.setLineDash([]);
  text(ctx, 'IDENTITY', 400, 1160, { size: 36, weight: 700, family: 'mono', color: CREAM, align: 'center' });
  text(ctx, 'TRANSFORM', 680, 1160, { size: 36, weight: 700, family: 'mono', color: AMBER, align: 'center' });
  ctx.restore();
}

function drawAnswerLabel(ctx, env) {
  if (!env.is('answer')) return;
  const a = clamp(env.phase('answer').local / 0.5);
  text(ctx, 'CROSS-GROUP FLOW', 540, 1160, { size: 40, weight: 700, family: 'mono', color: AMBER, align: 'center', alpha: a, letterSpacing: 3 });
}

function drawLock(ctx, env) {
  if (!env.reached('lock')) return;
  const ph = env.phase('lock');
  const a = clamp(ph.local / 0.5);
  text(ctx, 'CHEAP. CONNECTED.', 540, 1130, { size: 72, weight: 800, family: 'display', color: AMBER, align: 'center', alpha: a });
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  const p = easeOut(clamp(ph.local / 0.7));
  ctx.beginPath();
  ctx.moveTo(540 - 300 * p, 1152);
  ctx.lineTo(540 + 300 * p, 1152);
  ctx.stroke();
  ctx.restore();
}

export default defineVideo({
  id: 108,
  accent: 'coral',
  backdrop: false,
  draw(ctx, t, env) {
    // hook bounce synced to the yelled word
    const cueS = env.cue('hook', 'shuffle');
    const bounce = cueS >= 0 ? Math.max(0, 1 - cueS / 0.7) : 0;

    drawBarn(ctx, t);
    drawPennants(ctx, t);
    drawBanner(ctx, t, bounce, cueS);
    drawLanterns(ctx, t);
    drawCaller(ctx, t, env, bounce, cueS);

    // dancer states
    const states = [];
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        const pos = dancerPos(c, r, env);
        let ghost = 0;
        let pulse = 0;
        if (env.reached('v2')) {
          const L = env.phase('v2').local;
          const g = clamp(L / 0.6) * (1 - clamp((L - 2.9) / 0.6));
          if (pos.cell[0] < 2) ghost = g;
          else pulse = g;
        }
        states.push({ id: [c, r], col: GROUP_COL[c], ...pos, ghost, pulse });
      }
    }
    const maxFlight = Math.max(...states.map((s) => s.flight));

    // group-conv arcs (within current columns)
    const aa = arcAlpha(env) * (1 - maxFlight);
    const pulsing = env.is('answer') || env.is('lock') || env.is('why');
    for (let i = 0; i < states.length; i++) {
      for (let j = i + 1; j < states.length; j++) {
        const A = states[i];
        const B = states[j];
        if (A.cell[0] !== B.cell[0]) continue;
        if (Math.abs(A.cell[1] - B.cell[1]) !== 1) continue;
        groupArc(ctx, A, B, mix(A.col, B.col, 0.5), aa, t, i * 0.37 + j * 0.11, pulsing);
      }
    }

    drawTrap(ctx, env, states);

    // dancers, far rows first
    const order = [...states].sort((a, b) => a.y - b.y);
    order.forEach((s, i) => {
      const dim = env.is('path') ? 0.75 : env.is('lock') ? 0.85 : 1;
      ctx.save();
      ctx.globalAlpha *= dim;
      drawDancer(ctx, s, s.col, t, s.id[0] * 4 + s.id[1], { ghost: s.ghost, pulse: s.pulse }, bounce, cueS);
      ctx.restore();
    });

    // "why" highlight ring on one dancer
    if (env.is('why')) {
      const s = states.find((x) => x.id[0] === 1 && x.id[1] === 1);
      if (s) {
        ctx.save();
        ctx.strokeStyle = withAlpha(CREAM, 0.8);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r + 12 + Math.sin(t * 4) * 3, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawShuffleArrows(ctx, env);
    drawChips(ctx, env, t);
    drawV2Labels(ctx, env);
    drawAnswerLabel(ctx, env);
    drawLock(ctx, env);
    vignette(ctx, 0.5);
    grain(ctx, t, 0.05);
  },
});
