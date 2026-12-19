// Q134 · "Never search the whole mountain" — format: pyramid-warper.
// An alpine night expedition up a contour-terraced mountain: each terrace is a pyramid
// level, climbers carry the flow estimate, a helicopter warps frame two down to the next
// camp, and the search window shrinks level by level. The demo motion is a real
// coarse-to-fine refinement: true flow (20, 4) px at full res, estimated (13, 10) at the
// summit and refined camp by camp. All timing keys off env cues, never absolute seconds.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  text, setFont, rr, bigType, vignette, mix,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const ICE = '#7FB4D9';
const SNOW = '#EAF2FA';
const ORANGE = '#FF7A1A';
const NAVY = '#0E2238';
const DEEP = '#0B1A2E';
const NIGHT = '#060D16';
const RED = '#FF5A3C';

// camps: terrace platforms, summit (coarsest) to base (full res)
const CAMPS = [
  { x: 540, y: 300, rx: 70, label: 'L4 · 1/16 RES' },
  { x: 440, y: 470, rx: 72, label: 'L3 · 1/8 RES' },
  { x: 640, y: 640, rx: 80, label: 'L2 · 1/4 RES' },
  { x: 400, y: 810, rx: 88, label: 'L1 · 1/2 RES' },
  { x: 540, y: 1010, rx: 150, label: 'L0 · FULL RES' },
];
const TRAIL = CAMPS.map((c) => [c.x, c.y]);
// flow estimate direction per camp (radians): refined camp by camp toward true (20, 4)
const ANGLES = [0.656, 0.41, 0.26, 0.207, 0.197];

const RIGHT_SLOPE = [[610, 300], [720, 470], [810, 640], [900, 810], [1010, 1000], [1030, 1120]];
const LEFT_SLOPE = [[470, 300], [360, 470], [270, 640], [180, 810], [70, 1000], [50, 1120]];

function edgeX(y, slope) {
  for (let i = 1; i < slope.length; i++) {
    if (y <= slope[i][1]) {
      const [x0, y0] = slope[i - 1];
      const [x1, y1] = slope[i];
      return lerp(x0, x1, (y - y0) / (y1 - y0));
    }
  }
  return slope[slope.length - 1][0];
}

function mountainPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(470, 300);
  ctx.lineTo(610, 300);
  for (const [x, y] of RIGHT_SLOPE.slice(1)) ctx.lineTo(x, y);
  ctx.lineTo(50, 1120);
  for (let i = LEFT_SLOPE.length - 1; i >= 0; i--) ctx.lineTo(LEFT_SLOPE[i][0], LEFT_SLOPE[i][1]);
  ctx.closePath();
}

function tag(ctx, str, x, y, o = {}) {
  const { size = 36, col = SNOW, bg = 'rgba(8,18,32,0.85)', align = 'center', padX = 16, padY = 9, edge = 'rgba(127,180,217,0.5)' } = o;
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

function flowArrow(ctx, x, y, ang, len, col, w = 6, dash = null) {
  const ex = x + Math.cos(ang) * len;
  const ey = y + Math.sin(ang) * len;
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = col;
  ctx.lineWidth = w * 0.8;
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(ex - Math.cos(ang - 0.5) * len * 0.3, ey - Math.sin(ang - 0.5) * len * 0.3);
  ctx.moveTo(ex, ey);
  ctx.lineTo(ex - Math.cos(ang + 0.5) * len * 0.3, ey - Math.sin(ang + 0.5) * len * 0.3);
  ctx.stroke();
}

// ── sky, mountain, snow ──
function drawSky(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, 1120);
  g.addColorStop(0, '#0B1A2E');
  g.addColorStop(0.6, '#16324F');
  g.addColorStop(1, '#1D3E5E');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 1130);
  const r = rng(9);
  for (let i = 0; i < 90; i++) {
    const x = r() * W;
    const y = r() * 880;
    const s = 1 + r() * 2.2;
    const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.4 + i * 1.7));
    ctx.fillStyle = `rgba(234,242,250,${0.5 * tw})`;
    ctx.fillRect(x, y, s, s);
  }
  // moon
  ctx.save();
  ctx.shadowColor = 'rgba(234,242,250,0.8)';
  ctx.shadowBlur = 40;
  ctx.fillStyle = '#F4F0E2';
  ctx.beginPath();
  ctx.arc(120, 130, 34, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(180,190,200,0.5)';
  ctx.beginPath();
  ctx.arc(110, 122, 7, 0, TAU);
  ctx.arc(132, 142, 5, 0, TAU);
  ctx.fill();
}

function drawMountain(ctx, t, env) {
  // body
  mountainPath(ctx);
  const g = ctx.createLinearGradient(0, 300, 0, 1120);
  g.addColorStop(0, '#2A4A6E');
  g.addColorStop(0.5, '#1B3450');
  g.addColorStop(1, '#122740');
  ctx.fillStyle = g;
  ctx.fill();
  // right-face shading for depth
  ctx.save();
  mountainPath(ctx);
  ctx.clip();
  ctx.fillStyle = 'rgba(6,13,22,0.35)';
  ctx.beginPath();
  ctx.moveTo(540, 300);
  ctx.lineTo(1030, 1120);
  ctx.lineTo(540, 1120);
  ctx.closePath();
  ctx.fill();
  // snow speckle
  const r = rng(21);
  for (let i = 0; i < 150; i++) {
    ctx.fillStyle = `rgba(234,242,250,${0.04 + r() * 0.08})`;
    ctx.beginPath();
    ctx.arc(60 + r() * 960, 310 + r() * 800, 1 + r() * 2.5, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // snow cap
  ctx.save();
  mountainPath(ctx);
  ctx.clip();
  ctx.fillStyle = 'rgba(234,242,250,0.92)';
  ctx.beginPath();
  ctx.moveTo(470, 300);
  ctx.lineTo(610, 300);
  ctx.lineTo(640, 360);
  ctx.lineTo(590, 345);
  ctx.lineTo(545, 375);
  ctx.lineTo(500, 340);
  ctx.lineTo(445, 365);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // ridge line
  ctx.strokeStyle = 'rgba(234,242,250,0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(540, 300);
  ctx.lineTo(560, 470);
  ctx.lineTo(545, 640);
  ctx.lineTo(565, 810);
  ctx.lineTo(540, 1000);
  ctx.stroke();
  // contour lines (pyramid level boundaries), revealed during the pyramid beat
  const reveal = env.reached('pyramid') ? clamp(env.phase('pyramid').p * 1.6) : (env.reached('coarse') ? 1 : 0);
  if (reveal > 0) {
    ctx.save();
    mountainPath(ctx);
    ctx.clip();
    const ys = [385, 555, 725, 895];
    ys.forEach((y, i) => {
      const p = clamp(reveal * 4 - i);
      if (p <= 0) return;
      const x0 = edgeX(y, LEFT_SLOPE) - 10;
      const x1 = edgeX(y, RIGHT_SLOPE) + 10;
      ctx.strokeStyle = `rgba(127,180,217,${0.4 * p})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let x = x0; x <= x0 + (x1 - x0) * p; x += 16) {
        const yy = y + Math.sin(x * 0.021 + i * 2) * 7;
        if (x === x0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    });
    ctx.restore();
  }
  // trail (switchbacks)
  if (env.reached('pyramid')) {
    const p = clamp(env.phase('pyramid').p * 1.4 - 0.3);
    if (p > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,122,26,0.55)';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(TRAIL[0][0], TRAIL[0][1]);
      const total = TRAIL.length - 1;
      const upto = p * total;
      for (let i = 1; i <= total; i++) {
        if (i <= upto) ctx.lineTo(TRAIL[i][0], TRAIL[i][1]);
        else {
          const f = upto - (i - 1);
          ctx.lineTo(lerp(TRAIL[i - 1][0], TRAIL[i][0], f), lerp(TRAIL[i - 1][1], TRAIL[i][1], f));
          break;
        }
      }
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawSnowfield(ctx, t) {
  const g = ctx.createLinearGradient(0, 980, 0, 1130);
  g.addColorStop(0, '#DCE8F2');
  g.addColorStop(1, '#AFC4D8');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 1010);
  for (let x = 0; x <= W; x += 40) ctx.lineTo(x, 1000 + Math.sin(x * 0.013) * 14);
  ctx.lineTo(W, 1130);
  ctx.lineTo(0, 1130);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(80 + i * 210, 1060 + (i % 2) * 26);
    ctx.quadraticCurveTo(180 + i * 210, 1050 + (i % 2) * 26, 280 + i * 210, 1062 + (i % 2) * 26);
    ctx.stroke();
  }
}

function drawCamp(ctx, t, env, camp, i) {
  const appear = env.reached('pyramid') ? easeOutBack(clamp(env.phase('pyramid').p * 3 - i * 0.35)) : 0;
  if (appear <= 0) return;
  ctx.save();
  ctx.globalAlpha *= clamp(appear);
  // platform
  ctx.fillStyle = 'rgba(234,242,250,0.95)';
  ctx.beginPath();
  ctx.ellipse(camp.x, camp.y, camp.rx, 18, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = ICE;
  ctx.lineWidth = 3;
  ctx.stroke();
  // tent
  const s = i === 4 ? 1.3 : 1;
  ctx.fillStyle = ORANGE;
  ctx.beginPath();
  ctx.moveTo(camp.x - 26 * s, camp.y - 4);
  ctx.lineTo(camp.x, camp.y - 44 * s);
  ctx.lineTo(camp.x + 26 * s, camp.y - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(14,34,56,0.85)';
  ctx.beginPath();
  ctx.moveTo(camp.x - 8 * s, camp.y - 4);
  ctx.lineTo(camp.x, camp.y - 26 * s);
  ctx.lineTo(camp.x + 8 * s, camp.y - 4);
  ctx.closePath();
  ctx.fill();
  // flag
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(camp.x + 30 * s, camp.y - 4);
  ctx.lineTo(camp.x + 30 * s, camp.y - 52 * s);
  ctx.stroke();
  ctx.fillStyle = ORANGE;
  ctx.beginPath();
  ctx.moveTo(camp.x + 30 * s, camp.y - 52 * s);
  ctx.lineTo(camp.x + 30 * s + 22 * s + Math.sin(t * 4 + i) * 4, camp.y - 46 * s);
  ctx.lineTo(camp.x + 30 * s, camp.y - 40 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // label tag: summit label sits below the platform, others above; all fade out at the warp beat
  const lf = env.reached('warp') ? 1 - clamp(env.phase('warp').p * 3) : 1;
  const lp = clamp(appear * 1.4 - 0.3) * lf;
  if (lp > 0) {
    ctx.save();
    ctx.globalAlpha *= lp;
    if (i === 0) tag(ctx, camp.label, camp.x, camp.y + 52, { size: 36 });
    else tag(ctx, camp.label, camp.x, camp.y - 74 * s, { size: 36 });
    ctx.restore();
  }
}

// ── climber + helicopter ──
function climberPos(env) {
  if (env.reached('lock')) {
    const p = easeInOut(clamp(env.phase('lock').p * 1.2));
    return [lerp(TRAIL[3][0], TRAIL[4][0], p), lerp(TRAIL[3][1], TRAIL[4][1], p)];
  }
  if (env.reached('camp') || env.reached('context')) return TRAIL[3];
  if (env.reached('loop')) {
    const p = easeInOut(clamp(env.phase('loop').p * 1.15));
    const seg = Math.min(1.999, p * 2);
    const i = Math.floor(seg);
    const f = seg - i;
    return [lerp(TRAIL[1 + i][0], TRAIL[2 + i][0], f), lerp(TRAIL[1 + i][1], TRAIL[2 + i][1], f)];
  }
  if (env.reached('warp') || env.reached('local')) return TRAIL[1];
  if (env.reached('coarse') || env.reached('radio')) return TRAIL[0];
  return null;
}

function heliPos(env, t) {
  if (!env.reached('coarse')) return null;
  if (env.reached('lock')) return [TRAIL[4][0] + 170, TRAIL[4][1] - 110 + Math.sin(t * 2) * 5];
  if (env.reached('loop')) {
    const p = easeInOut(clamp(env.phase('loop').p * 1.15));
    const seg = Math.min(2.999, p * 3);
    const i = Math.floor(seg);
    const f = seg - i;
    return [lerp(TRAIL[i][0], TRAIL[i + 1][0], f), lerp(TRAIL[i][1], TRAIL[i + 1][1], f) - 80 + Math.sin(t * 3) * 6];
  }
  if (env.reached('local') || env.reached('camp') || env.reached('context')) {
    return [TRAIL[1][0] + 130, TRAIL[1][1] - 100 + Math.sin(t * 2) * 5];
  }
  if (env.reached('warp')) {
    const p = easeInOut(clamp(env.phase('warp').p * 1.1));
    return [lerp(540, TRAIL[1][0] + 130, p), lerp(235, TRAIL[1][1] - 100, p) - Math.sin(p * Math.PI) * 70];
  }
  return [540, 235 + Math.sin(t * 2) * 5];
}

function drawHeli(ctx, t, env) {
  const pos = heliPos(env, t);
  if (!pos) return;
  const [x, y] = pos;
  const carrying = env.reached('warp') && !env.reached('local');
  ctx.save();
  ctx.translate(x, y);
  // tail
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-24, 0);
  ctx.lineTo(-56, -8);
  ctx.stroke();
  ctx.lineWidth = 4;
  const tr = 6 + 8 * Math.abs(Math.cos(t * 22));
  ctx.beginPath();
  ctx.moveTo(-56, -8 - tr);
  ctx.lineTo(-56, -8 + tr);
  ctx.stroke();
  // body
  ctx.fillStyle = NAVY;
  ctx.beginPath();
  ctx.ellipse(0, 0, 32, 15, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = ICE;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = ORANGE;
  ctx.fillRect(-18, -4, 30, 6);
  // cockpit glass
  ctx.fillStyle = 'rgba(127,180,217,0.8)';
  ctx.beginPath();
  ctx.ellipse(20, -3, 9, 7, 0, 0, TAU);
  ctx.fill();
  // skids
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-16, 14);
  ctx.lineTo(-16, 22);
  ctx.moveTo(14, 14);
  ctx.lineTo(14, 22);
  ctx.moveTo(-26, 22);
  ctx.lineTo(24, 22);
  ctx.stroke();
  // main rotor
  ctx.strokeStyle = 'rgba(234,242,250,0.85)';
  ctx.lineWidth = 5;
  const rr2 = 18 + 30 * Math.abs(Math.cos(t * 16));
  ctx.beginPath();
  ctx.moveTo(-rr2, -20);
  ctx.lineTo(rr2, -20);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(0, -20);
  ctx.stroke();
  // slung crate (the warped frame-two features)
  if (carrying) {
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 15);
    ctx.lineTo(0, 34);
    ctx.stroke();
    ctx.fillStyle = '#B87333';
    rr(ctx, -13, 34, 26, 20, 4);
    ctx.fill();
    ctx.strokeStyle = ICE;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawClimber(ctx, t, env) {
  const pos = climberPos(env);
  if (!pos) return;
  const [x, y] = pos;
  ctx.save();
  ctx.shadowColor = ORANGE;
  ctx.shadowBlur = 16;
  ctx.fillStyle = ORANGE;
  ctx.beginPath();
  ctx.arc(x, y - 30, 9, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = SNOW;
  ctx.beginPath();
  ctx.arc(x, y - 30, 4, 0, TAU);
  ctx.fill();
  // body
  ctx.strokeStyle = ORANGE;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y - 22);
  ctx.lineTo(x, y - 8);
  ctx.moveTo(x, y - 8);
  ctx.lineTo(x - 7, y);
  ctx.moveTo(x, y - 8);
  ctx.lineTo(x + 7, y);
  ctx.stroke();
}

// ── radio pulses ──
function drawRadio(ctx, t, env) {
  let origin = null;
  let local = 0;
  if (env.reached('radio') && !env.reached('warp')) {
    origin = TRAIL[0];
    local = env.phase('radio').local;
  } else if (env.reached('camp') && !env.reached('context')) {
    origin = TRAIL[3];
    local = env.phase('camp').local;
  }
  if (!origin) return;
  for (let k = 0; k < 3; k++) {
    const age = ((local * 1.1 + k * 0.45) % 1.35);
    const r = 20 + age * 150;
    ctx.strokeStyle = `rgba(127,180,217,${0.55 * (1 - age / 1.35)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(origin[0], origin[1] - 30, r, 0, TAU);
    ctx.stroke();
  }
}

// ── search windows + the warp/local demo at the active camp ──
function drawHookSearch(ctx, env) {
  const fade = env.reached('pyramid') ? 1 - clamp(env.phase('pyramid').p * 5) : 1;
  if (fade <= 0) return;
  ctx.save();
  ctx.globalAlpha *= fade;
  ctx.strokeStyle = 'rgba(255,90,60,0.8)';
  ctx.lineWidth = 5;
  ctx.setLineDash([18, 14]);
  ctx.strokeRect(70, 270, 940, 830);
  ctx.restore();
  tag(ctx, 'SEARCH EVERYTHING', 540, 236, { size: 36, col: RED, edge: 'rgba(255,90,60,0.6)' });
  // the X, drawn stroke by stroke
  const p = clamp(env.cue('hook', 'never') / 0.5);
  if (p > 0) {
    ctx.save();
    ctx.globalAlpha *= fade;
    ctx.strokeStyle = RED;
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    const k1 = clamp(p * 2);
    const k2 = clamp(p * 2 - 1);
    ctx.beginPath();
    ctx.moveTo(150, 350);
    ctx.lineTo(lerp(150, 930, k1), lerp(350, 1020, k1));
    ctx.stroke();
    if (k2 > 0) {
      ctx.beginPath();
      ctx.moveTo(930, 350);
      ctx.lineTo(lerp(930, 150, k2), lerp(350, 1020, k2));
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawCoarseSearch(ctx, env) {
  if (!env.reached('coarse') || env.reached('warp')) return;
  const p = clamp(env.cue('coarse', 'top') / 0.45);
  if (p <= 0) return;
  const fade = env.reached('radio') ? 1 - clamp(env.phase('radio').p * 2) : 1;
  ctx.save();
  ctx.globalAlpha *= fade * p;
  ctx.strokeStyle = 'rgba(255,122,26,0.9)';
  ctx.lineWidth = 5;
  ctx.setLineDash([16, 12]);
  ctx.strokeRect(540 - 130, 300 - 110, 260, 220);
  ctx.restore();
}

function miniGrid(ctx, cx, cy, cell, n, fill, stroke) {
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      ctx.fillStyle = fill;
      ctx.fillRect(cx - (n * cell) / 2 + i * cell, cy - (n * cell) / 2 + j * cell, cell - 1.5, cell - 1.5);
    }
  }
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - (n * cell) / 2, cy - (n * cell) / 2, n * cell, n * cell);
}

function drawWarpDemo(ctx, t, env) {
  if (!env.reached('warp') || env.reached('loop')) return;
  const camp = CAMPS[1];
  const ph = env.phase('warp');
  const slide = env.reached('local') ? 1 : easeInOut(clamp((ph.p - 0.4) / 0.45));
  const gx = camp.x + 34;
  const gy = camp.y - 46;
  // frame 1 features (fixed)
  miniGrid(ctx, camp.x - 40, gy, 15, 4, 'rgba(234,242,250,0.95)', ICE);
  // frame 2 features, warped by the current estimate toward alignment
  const ox = lerp(64, 7, slide);
  const oy = lerp(44, 4, slide);
  miniGrid(ctx, gx + ox, gy + oy, 15, 4, 'rgba(127,180,217,0.75)', SNOW);
  // flow arrows above the demo
  const estAng = env.reached('local') ? lerp(ANGLES[0], ANGLES[1], clamp(env.phase('local').p / 0.6)) : ANGLES[0];
  flowArrow(ctx, camp.x, camp.y - 108, estAng, 46, ORANGE, 6);
  if (env.reached('local')) {
    flowArrow(ctx, camp.x, camp.y - 108, ANGLES[4], 46, 'rgba(234,242,250,0.85)', 4, [8, 7]);
  }
  // local search window + cost cells
  if (env.reached('local')) {
    const lp = env.phase('local');
    const sp = clamp(env.cue('local', 'small') / 0.4);
    if (sp > 0) {
      ctx.save();
      ctx.globalAlpha *= sp;
      ctx.strokeStyle = ORANGE;
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 8]);
      const wob = Math.sin(t * 2.4) * 8;
      ctx.strokeRect(gx + 7 - 52 + wob, gy + 4 - 52, 104, 104);
      ctx.restore();
      // 3x3 cost cells filling in
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          const ap = clamp((lp.p - (i + j) * 0.06) / 0.2);
          if (ap <= 0) continue;
          const score = Math.exp(-((i - 1) * (i - 1) + (j - 1) * (j - 1)) / 1.2);
          ctx.fillStyle = mix('rgba(14,34,56,0.85)', ORANGE, score * ap);
          ctx.fillRect(gx + 7 - 39 + i * 26, gy + 4 - 39 + j * 26, 24, 24);
        }
      }
    }
  }
}

function drawLoopArrows(ctx, env) {
  if (!env.reached('loop')) return;
  if (env.reached('camp')) {
    // converged flow arrows resting at every camp
    CAMPS.forEach((c, i) => {
      flowArrow(ctx, c.x, c.y - 100, ANGLES[i], 40, 'rgba(255,122,26,0.9)', 5);
    });
    return;
  }
  const p = clamp(env.phase('loop').p);
  const pos = climberPos(env);
  if (pos) {
    const ang = lerp(ANGLES[1], ANGLES[3], easeInOut(p));
    flowArrow(ctx, pos[0], pos[1] - 64, ang, 44, ORANGE, 6);
  }
  // ping rings at camps as the expedition passes
  CAMPS.forEach((c, i) => {
    if (i === 0 || i === 4) return;
    const pass = clamp((p * 3 - (i - 1)) / 0.25);
    if (pass > 0 && pass < 1) {
      ctx.strokeStyle = `rgba(255,122,26,${0.7 * (1 - pass)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(c.x, c.y - 20, 20 + pass * 60, 0, TAU);
      ctx.stroke();
    }
  });
}

// ── dilated context sampling ──
function drawContext(ctx, t, env) {
  if (!env.reached('context') || env.reached('lock')) return;
  const p = easeInOut(clamp(env.phase('context').p * 1.1));
  const cx = lerp(300, 780, p);
  const cy = 905;
  // sampler dots (dilated: every other dot emphasized)
  for (let i = -3; i <= 3; i++) {
    for (let j = -2; j <= 2; j++) {
      const x = cx + i * 25;
      const y = cy + j * 25;
      const big = i % 2 === 0 && j % 2 === 0;
      ctx.fillStyle = big ? ORANGE : 'rgba(127,180,217,0.55)';
      ctx.beginPath();
      ctx.arc(x, y, big ? 5 : 3, 0, TAU);
      ctx.fill();
    }
  }
  // nested receptive fields
  [50, 100, 150].forEach((s, i) => {
    ctx.strokeStyle = `rgba(255,122,26,${0.85 - i * 0.25})`;
    ctx.lineWidth = 4 - i;
    ctx.strokeRect(cx - s / 2, cy - s / 2, s, s);
  });
}

// ── HUD readout ──
const HUD = {
  pyramid: ['FEATURE PYRAMID', '5 LEVELS · HALF RES', 'EACH STEP UP'],
  coarse: ['LEVEL L4 · 1/16 RES', 'SEARCH +/-8 · WIDE', '20 PX BECOMES 1.2 PX'],
  radio: ['EST (0.8, 0.6) AT L4', 'RADIOED TO BASE', 'AWAITING WARP'],
  warp: ['WARPING FRAME 2', 'BY EST (0.8, 0.6)', 'MATCH NEAR ZERO'],
  local: ['LEVEL L3 · 1/8 RES', 'SEARCH +/-2 · LOCAL', 'SMALL COST VOLUME'],
  loop: ['EST 16,7 THEN 19,5', 'RESIDUAL SHRINKS', 'LEVEL BY LEVEL'],
  camp: ['LEVEL L1 · 1/2 RES', 'RESIDUAL 0.4 PX', 'FINAL APPROACH'],
  context: ['CONTEXT NETWORK', 'DILATED CONV', 'BROAD SPATIAL VIEW'],
};

function drawHUD(ctx, env) {
  if (!env.reached('pyramid')) return;
  let fade = env.reached('lock') ? 1 - clamp(env.phase('lock').p * 8) : 1;
  if (!env.reached('coarse')) fade *= clamp(env.phase('pyramid').p * 3);
  if (fade <= 0) return;
  const lines = HUD[env.current.key] || HUD.pyramid;
  ctx.save();
  ctx.globalAlpha *= fade;
  rr(ctx, 560, 140, 480, 160, 14);
  ctx.fillStyle = 'rgba(8,18,32,0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(127,180,217,0.55)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  lines.forEach((ln, i) => {
    text(ctx, ln, 582, 186 + i * 45, {
      size: 36, weight: 700, family: 'mono',
      color: i === 0 ? ORANGE : SNOW,
    });
  });
  ctx.restore();
}

// ── closing ──
function drawClosing(ctx, env) {
  if (!env.reached('lock')) return;
  const p0 = clamp(env.cue('lock', 'coarse') / 0.5);
  if (p0 > 0) {
    text(ctx, 'COARSE TO FINE', 540, 122, { size: 36, weight: 800, family: 'mono', color: ORANGE, align: 'center', alpha: p0 });
  }
  bigType(ctx, 'big motions become small', 540, 182, { size: 56, weight: 800, family: 'display', color: SNOW, p: clamp(env.cue('lock', 'big') / 0.5), mode: 'rise' });
  bigType(ctx, 'small searches stay cheap', 540, 242, { size: 56, weight: 800, family: 'display', color: ORANGE, p: clamp(env.cue('lock', 'small') / 0.5), mode: 'rise' });
}

export default defineVideo({
  id: 134,
  accent: 'sky',
  backdrop: false,
  draw(ctx, t, env) {
    drawSky(ctx, t);
    drawMountain(ctx, t, env);
    drawSnowfield(ctx, t);
    CAMPS.forEach((c, i) => drawCamp(ctx, t, env, c, i));
    drawHookSearch(ctx, env);
    drawCoarseSearch(ctx, env);
    drawRadio(ctx, t, env);
    drawWarpDemo(ctx, t, env);
    drawLoopArrows(ctx, env);
    drawContext(ctx, t, env);
    drawHeli(ctx, t, env);
    drawClimber(ctx, t, env);
    drawHUD(ctx, env);
    drawClosing(ctx, env);
    // night falls below the snowfield: caption + meta bands stay dark
    const g = ctx.createLinearGradient(0, 1080, 0, 1220);
    g.addColorStop(0, 'rgba(6,13,22,0)');
    g.addColorStop(1, 'rgba(6,13,22,1)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 1080, W, 140);
    ctx.fillStyle = NIGHT;
    ctx.fillRect(0, 1220, W, H - 1220);
    // corner shadow keeps the float rail legible
    const cg = ctx.createRadialGradient(1080, 1150, 60, 1080, 1150, 420);
    cg.addColorStop(0, 'rgba(6,13,22,0.55)');
    cg.addColorStop(1, 'rgba(6,13,22,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(660, 730, 420, 420);
    vignette(ctx, 0.38);
  },
});
