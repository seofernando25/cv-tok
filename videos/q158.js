// Q158 · "The Direct Lane" — resnet-identity-grad. A night stadium relay seen from the broadcast
// side: the baton (gradient) runs the identity lane while a detour runner takes the residual
// branch F(x). Signal meters ride above each runner: the skip keeps the baton at full strength
// (dy/dx = dF/dx + 1) while the plain-net ghost's signal decays layer by layer and dies.
import { defineVideo, W, H, clamp, lerp, easeOut, easeInOut, rng, text, line, circle, rr, polyline, pointAlong, vignette, grain, withAlpha } from '../lib/kit.js';

const MONO = '"JetBrains Mono", Menlo, Consolas, monospace';
const SANS = 'Inter, Helvetica, Arial, sans-serif';
const GOLD = '#ffc23d';
const CYAN = '#5cd6ff';
const RED = '#ff4d5e';
const LANE_Y = [550, 650, 750, 850, 950, 1050]; // lane centers, lane 1..6
const DIRECT = 2;   // lane 3 = identity lane
const DETOUR = 4;  // lane 5 = residual branch
const GHOST = 0;   // lane 1 = plain net

// ── race state ───────────────────────────────────────────────────────────────
const BX = {
  hook: [150, 230], race: [230, 390], math: [390, 560], exhausted: [560, 770],
  projection: [770, 850], deep: [850, 890], lock: [890, 890],
};
const DETOUR_PATH = [[390, 750], [440, 750], [490, 830], [510, 950], [700, 950], [730, 830], [740, 750]];

function state(env) {
  const k = env.key;
  const p = env.phase(k).p;
  const local = Math.max(0, env.phase(k).local);
  const [a, b] = BX[k] || [890, 890];
  const x = lerp(a, b, easeInOut(p));
  const layer = clamp(Math.round(((x - 150) / 740) * 152), 1, 152);
  // detour runner: splits at 390, enters F(x), stalls inside it when exhausted
  let detourP = 0, detourBright = 0;
  if (k === 'race') { detourP = 0.3 * easeInOut(p); detourBright = 1; }
  else if (k === 'math') { detourP = 0.3 + 0.15 * easeInOut(p); detourBright = 1; }
  else if (k === 'exhausted') { detourP = 0.45 + 0.03 * easeOut(p); detourBright = lerp(1, 0.12, easeOut(p)); }
  else if (['projection', 'deep', 'lock'].includes(k)) { detourP = 0.48; detourBright = 0.12; }
  // plain-net ghost: only in the deep comparison, signal decays per layer
  let ghostX = null, ghostBright = 0;
  if (k === 'deep') {
    ghostX = lerp(150, 720, easeInOut(p));
    const gLayer = ((ghostX - 150) / 740) * 152;
    ghostBright = Math.pow(0.97, gLayer);
  }
  const gateA = ['projection', 'deep', 'lock'].includes(k) ? easeOut(clamp(local / 0.5)) : 0;
  return { k, p, local, x, layer, detourP, detourBright, ghostX, ghostBright, gateA };
}

// ── sky, towers, beams ───────────────────────────────────────────────────────
function drawSky(ctx, t) {
  const g = ctx.createLinearGradient(0, 120, 0, 500);
  g.addColorStop(0, '#050a16');
  g.addColorStop(1, '#0a1428');
  ctx.fillStyle = g;
  ctx.fillRect(0, 120, W, 380);
  const r = rng(5);
  for (let i = 0; i < 130; i++) {
    const x = r() * W, y = 120 + r() * 280, s = r() * 2 + 0.6, ph = r() * 6.28;
    ctx.fillStyle = `rgba(255,255,255,${0.15 + 0.4 * (0.5 + 0.5 * Math.sin(t * 1.2 + ph))})`;
    ctx.fillRect(x, y, s, s);
  }
  // floodlight towers
  for (const tx of [90, 990]) {
    const dir = tx < 540 ? 1 : -1;
    ctx.strokeStyle = '#2a3448';
    ctx.lineWidth = 4;
    line(ctx, tx - 18, 420, tx - 8, 170, { color: '#2a3448', width: 4 });
    line(ctx, tx + 18, 420, tx + 8, 170, { color: '#2a3448', width: 4 });
    for (let y = 190; y < 420; y += 46) {
      line(ctx, tx - 16 + (y - 170) * 0.02, y, tx + 16 - (y - 170) * 0.02, y + 46, { color: '#222c3e', width: 2.5 });
      line(ctx, tx + 16 - (y - 170) * 0.02, y, tx - 16 + (y - 170) * 0.02, y + 46, { color: '#222c3e', width: 2.5 });
    }
    // lamp panel
    rr(ctx, tx - 34, 138, 68, 34, 6);
    ctx.fillStyle = '#1a2232';
    ctx.fill();
    ctx.strokeStyle = '#3a4a66';
    ctx.lineWidth = 2;
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      circle(ctx, tx - 24 + (i % 3) * 24, 148 + Math.floor(i / 3) * 16, 6, { fill: '#eaf2ff' });
    }
    circle(ctx, tx, 155, 60, { fill: 'rgba(190,215,255,0.10)' });
    // volumetric beam onto the track
    const bg = ctx.createLinearGradient(0, 170, 0, 1100);
    bg.addColorStop(0, 'rgba(180,210,255,0.10)');
    bg.addColorStop(1, 'rgba(180,210,255,0.015)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(tx - 30, 172);
    ctx.lineTo(tx + 30, 172);
    ctx.lineTo(tx + dir * 560 + 140, 1100);
    ctx.lineTo(tx + dir * 560 - 140, 1100);
    ctx.closePath();
    ctx.fill();
  }
}

// ── stands + billboard ───────────────────────────────────────────────────────
const BILLBOARD = {
  hook: [['NIGHT RELAY - 152 LAYERS', 36, GOLD]],
  race: [['EVERY LAYER = ONE LEG', 36, CYAN]],
  math: [['y = F(x) + x', 48, CYAN], ['dy/dx = dF/dx + 1', 36, GOLD]],
  exhausted: [['+1', 48, GOLD], ['carries the gradient', 36, '#e8ecf4']],
  projection: [['shapes differ?', 36, '#e8ecf4'], ['1x1 conv projection', 36, CYAN]],
  deep: [['50 - 101 - 152', 36, GOLD], ['LAYERS TRAINABLE', 36, GOLD]],
  lock: [['dy/dx = dF/dx + 1', 48, GOLD]],
};

function drawStands(ctx, t, env, st) {
  ctx.fillStyle = '#080d18';
  ctx.fillRect(0, 420, W, 80);
  const r = rng(11);
  for (let i = 0; i < 220; i++) {
    const x = r() * W, y = 424 + r() * 72;
    const warm = r() > 0.5;
    ctx.fillStyle = warm ? `rgba(255,210,140,${0.15 + r() * 0.4})` : `rgba(160,200,255,${0.12 + r() * 0.3})`;
    ctx.fillRect(x, y, 2.5, 2.5);
  }
  // billboard
  const bx = 260, by = 414, bw = 560, bh = 92;
  rr(ctx, bx, by, bw, bh, 8);
  ctx.fillStyle = '#0a0e18';
  ctx.fill();
  const lines = BILLBOARD[env.key] || [];
  const accent = lines.length ? lines[0][2] : CYAN;
  ctx.strokeStyle = withAlpha(accent, 0.7);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.save();
  ctx.shadowColor = withAlpha(accent, 0.8);
  ctx.shadowBlur = 14;
  if (lines.length === 1) {
    text(ctx, lines[0][0], bx + bw / 2, by + 58, { size: lines[0][1], weight: 700, family: MONO, color: lines[0][2], align: 'center' });
  } else {
    text(ctx, lines[0][0], bx + bw / 2, by + 46, { size: lines[0][1], weight: 700, family: MONO, color: lines[0][2], align: 'center' });
    text(ctx, lines[1][0], bx + bw / 2, by + 84, { size: lines[1][1], weight: 500, family: MONO, color: lines[1][2], align: 'center' });
  }
  ctx.restore();
  // depth counter in the sky
  text(ctx, 'D E P T H', 540, 152, { size: 36, weight: 700, family: MONO, color: '#7f8db0', align: 'center' });
  text(ctx, String(st.layer).padStart(3, '0'), 540, 224, { size: 72, weight: 700, family: MONO, color: '#eaf2ff', align: 'center' });
  for (const [lx, lv] of [[430, 50], [540, 101], [650, 152]]) {
    const near = Math.abs(st.layer - lv) < 12;
    line(ctx, lx, 240, lx, 250, { color: near ? GOLD : '#3a4a66', width: 3 });
    text(ctx, String(lv), lx, 282, { size: 36, weight: 600, family: MONO, color: near ? GOLD : '#5a6a8a', align: 'center' });
  }
}

// ── track ────────────────────────────────────────────────────────────────────
function drawTrack(ctx, t, env, st) {
  const g = ctx.createLinearGradient(0, 500, 0, 1100);
  g.addColorStop(0, '#33201c');
  g.addColorStop(1, '#221310');
  ctx.fillStyle = g;
  ctx.fillRect(0, 500, W, 600);
  const r = rng(23);
  for (let i = 0; i < 300; i++) {
    ctx.fillStyle = `rgba(255,200,160,${0.015 + r() * 0.02})`;
    ctx.fillRect(r() * W, 500 + r() * 600, 3, 3);
  }
  // lane dividers + numbers
  for (let i = 0; i <= 6; i++) {
    const y = 500 + i * 100;
    line(ctx, 0, y, W, y, { color: 'rgba(255,255,255,0.28)', width: 3 });
  }
  for (let i = 0; i < 6; i++) {
    text(ctx, String(i + 1), 92, LANE_Y[i] + 13, { size: 36, weight: 700, family: MONO, color: 'rgba(255,255,255,0.4)', align: 'center' });
  }
  // lane tags
  text(ctx, 'plain net', 130, LANE_Y[GHOST] + 13, { size: 36, weight: 700, family: SANS, color: withAlpha(RED, 0.75) });
  text(ctx, 'identity', 130, LANE_Y[DIRECT] + 13, { size: 36, weight: 700, family: SANS, color: withAlpha(GOLD, 0.85) });
  text(ctx, 'residual', 130, LANE_Y[DETOUR] + 13, { size: 36, weight: 700, family: SANS, color: withAlpha(CYAN, 0.8) });
  // identity lane tint
  ctx.fillStyle = withAlpha(GOLD, 0.05);
  ctx.fillRect(0, LANE_Y[DIRECT] - 50, W, 100);
  // handoff zones
  for (const hx of [230, 390]) {
    line(ctx, hx, 500, hx, 1100, { color: 'rgba(255,210,90,0.35)', width: 3, dash: [14, 12] });
  }
  // finish line (checkered)
  for (let y = 500; y < 1100; y += 20) {
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = ((y / 20) + i) % 2 === 0 ? 'rgba(255,255,255,0.85)' : 'rgba(10,10,14,0.85)';
      ctx.fillRect(880 + i * 20, y, 20, 20);
    }
  }
  // projection gate on the identity lane
  if (st.gateA > 0) {
    ctx.save();
    ctx.globalAlpha *= st.gateA;
    line(ctx, 800, LANE_Y[DIRECT] - 50, 800, LANE_Y[DIRECT] + 50, { color: GOLD, width: 5, dash: [10, 8] });
    for (const py of [LANE_Y[DIRECT] - 50, LANE_Y[DIRECT] + 50]) {
      rr(ctx, 793, py - 8, 14, 16, 3);
      ctx.fillStyle = GOLD;
      ctx.fill();
    }
    text(ctx, '1x1 proj', 792, LANE_Y[DIRECT] - 66, { size: 36, weight: 700, family: MONO, color: GOLD, align: 'right' });
    ctx.restore();
  }
}

// ── detour branch + F(x) block ───────────────────────────────────────────────
function drawDetour(ctx, t, env, st) {
  if (st.detourP <= 0 && !['exhausted', 'projection', 'deep', 'lock'].includes(env.key)) return;
  polyline(ctx, DETOUR_PATH, { color: 'rgba(140,160,190,0.45)', width: 4, dash: [12, 10] });
  // F(x) residual block on lane 5
  const fx = 520, fy = LANE_Y[DETOUR] - 45;
  const hot = env.key === 'exhausted';
  rr(ctx, fx, fy, 120, 90, 10);
  ctx.fillStyle = hot ? '#2a1a20' : '#141c2c';
  ctx.fill();
  ctx.strokeStyle = hot ? withAlpha(RED, 0.8) : withAlpha(CYAN, 0.6);
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, 'F(x)', fx + 60, fy + 56, { size: 48, weight: 700, family: MONO, color: hot ? RED : CYAN, align: 'center' });
  text(ctx, 'residual branch', fx + 60, fy + 122, { size: 36, weight: 600, family: SANS, color: 'rgba(160,180,210,0.8)', align: 'center' });
  // detour runner
  if (st.detourP > 0) {
    const [rx, ry] = pointAlong(DETOUR_PATH, st.detourP);
    const b = st.detourBright;
    circle(ctx, rx, ry, 12, { fill: withAlpha(CYAN, 0.25 + 0.75 * b) });
    circle(ctx, rx, ry, 12, { stroke: '#eaf2ff', width: 2, alpha: 0.4 + 0.6 * b });
    drawMeter(ctx, rx, ry - 74, b, CYAN);
  }
}

// ── signal meter riding above a runner ───────────────────────────────────────
function drawMeter(ctx, x, y, level, col) {
  const h = 56, w = 12;
  rr(ctx, x - w / 2, y - h, w, h, 4);
  ctx.fillStyle = 'rgba(10,14,22,0.8)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const fh = h * clamp(level);
  if (fh > 1) {
    rr(ctx, x - w / 2 + 2, y - 2 - fh, w - 4, fh, 3);
    ctx.fillStyle = col;
    ctx.fill();
  }
}

// ── the baton (gradient) on the identity lane ────────────────────────────────
function drawBaton(ctx, t, env, st) {
  const x = st.x, y = LANE_Y[DIRECT];
  // comet trail
  for (let i = 8; i >= 1; i--) {
    circle(ctx, x - i * 11, y, 10 - i * 0.8, { fill: withAlpha(GOLD, 0.05 + 0.03 * (8 - i)) });
  }
  const pulse = 0.8 + 0.2 * Math.sin(t * 6);
  circle(ctx, x, y, 56, { fill: withAlpha(GOLD, 0.05) });
  circle(ctx, x, y, 40, { fill: withAlpha(GOLD, 0.09) });
  circle(ctx, x, y, 26 * pulse, { fill: withAlpha(GOLD, 0.18) });
  circle(ctx, x, y, 14, { fill: GOLD });
  circle(ctx, x, y, 14, { stroke: '#fff6dd', width: 3 });
  drawMeter(ctx, x, y - 74, 1, GOLD);
  // finish celebration
  if (env.key === 'lock') {
    for (let i = 0; i < 3; i++) {
      const rr2 = 30 + ((t * 60 + i * 40) % 120);
      circle(ctx, x, y, rr2, { stroke: withAlpha(GOLD, 0.5 * (1 - rr2 / 150)), width: 3 });
    }
  }
}

// ── plain-net ghost ──────────────────────────────────────────────────────────
function drawGhost(ctx, t, env, st) {
  if (st.ghostX == null) {
    if (env.key === 'lock') {
      // where the plain net's gradient died
      circle(ctx, 627, LANE_Y[GHOST], 10, { stroke: withAlpha(RED, 0.5), width: 3 });
      line(ctx, 617, LANE_Y[GHOST] - 10, 637, LANE_Y[GHOST] + 10, { color: withAlpha(RED, 0.5), width: 3 });
      line(ctx, 637, LANE_Y[GHOST] - 10, 617, LANE_Y[GHOST] + 10, { color: withAlpha(RED, 0.5), width: 3 });
      text(ctx, 'gradient gone', 627, LANE_Y[GHOST] - 30, { size: 36, weight: 700, family: SANS, color: withAlpha(RED, 0.7), align: 'center' });
    }
    return;
  }
  const x = st.ghostX, y = LANE_Y[GHOST], b = st.ghostBright;
  if (b < 0.04) {
    // the signal just died here
    const dx = Math.min(x, 664);
    line(ctx, dx - 10, y - 10, dx + 10, y + 10, { color: withAlpha(RED, 0.6), width: 3 });
    line(ctx, dx + 10, y - 10, dx - 10, y + 10, { color: withAlpha(RED, 0.6), width: 3 });
    text(ctx, 'vanishing', dx, y - 30, { size: 36, weight: 700, family: SANS, color: withAlpha(RED, 0.75), align: 'center' });
    return;
  }
  circle(ctx, x, y, 12, { fill: withAlpha(RED, 0.2 + 0.8 * b) });
  drawMeter(ctx, x, y - 74, b, RED);
}

// ── confetti at the lock ─────────────────────────────────────────────────────
const CONFETTI = (() => {
  const r = rng(41);
  return Array.from({ length: 36 }, () => ({ x: r() * W, ph: r() * 900, sp: 90 + r() * 120, sway: r() * 2 - 1, col: [GOLD, CYAN, '#ffffff'][Math.floor(r() * 3)] }));
})();
function drawConfetti(ctx, t, env) {
  if (env.key !== 'lock') return;
  const local = Math.max(0, env.phase('lock').local);
  for (const c of CONFETTI) {
    const y = 120 + ((c.ph + local * c.sp) % 1000);
    if (y > 1100) continue;
    const x = c.x + Math.sin(t * 2 + c.ph) * 24 * c.sway;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 3 + c.ph);
    ctx.fillStyle = withAlpha(c.col, 0.8);
    ctx.fillRect(-4, -7, 8, 14);
    ctx.restore();
  }
}

// ── scene ────────────────────────────────────────────────────────────────────
export default defineVideo({
  id: 158,
  backdrop: false,
  draw(ctx, t, env) {
    ctx.fillStyle = '#05070c';
    ctx.fillRect(0, 0, W, H);
    const st = state(env);
    drawSky(ctx, t);
    drawStands(ctx, t, env, st);
    drawTrack(ctx, t, env, st);
    drawDetour(ctx, t, env, st);
    drawGhost(ctx, t, env, st);
    drawBaton(ctx, t, env, st);
    drawConfetti(ctx, t, env);
    // calm dark below the track
    const f = ctx.createLinearGradient(0, 1100, 0, 1300);
    f.addColorStop(0, 'rgba(5,7,12,0)');
    f.addColorStop(1, 'rgba(5,7,12,0.97)');
    ctx.fillStyle = f;
    ctx.fillRect(0, 1100, W, H - 1100);
    ctx.fillStyle = '#05070c';
    ctx.fillRect(0, 1300, W, H - 1300);
    vignette(ctx, 0.55);
    grain(ctx, t, 0.04);
  },
});
