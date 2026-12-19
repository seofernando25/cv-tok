// Q128 · "The Grid That Bends" — format: rubber-sheet-grid.
// A dark sampling lab. An irregular object (a glowing ridge) sits under a grid of nine
// metal pins. First a rigid steel frame samples fixed positions and misses the feature
// (red X marks). The frame is swapped for a translucent coral rubber sheet printed with
// a fine grid; learned offsets slide every pin onto the ridge, arrows drawn from each
// pin's original position to its displaced one, and the printed grid really deforms
// (bilinear displacement field over the pin lattice). A separate "offset conv" box
// fires arrows into the pins, a bilinear inset shows a pin landing between four texels,
// and a dashed receptive-field ellipse stretches along the ridge.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeIn, easeInOut, easeOutBack, rr, text,
  vignette, grain, glow, camera, withAlpha,
} from '../lib/kit.js';

const MONO = "'JetBrains Mono', ui-monospace, Menlo, monospace";
const BG0 = '#080A0E';
const BG1 = '#0E1218';
const INK = '#EDF1F5';
const DIM = '#8494A0';
const STEEL = '#9AA7B4';
const CORAL = '#FF4D6D';
const CYAN = '#5CD6FF';
const RED = '#FF4D6A';
const WHITE = '#FFFFFF';

// ── the object: an irregular ridge under the sheet ──
const RIDGE = [[200, 920], [380, 760], [520, 820], [700, 560], [880, 620]];
function nearestOnRidge(x, y) {
  let best = { x: RIDGE[0][0], y: RIDGE[0][1], d: Infinity };
  for (let i = 1; i < RIDGE.length; i++) {
    const [ax, ay] = RIDGE[i - 1], [bx, by] = RIDGE[i];
    const vx = bx - ax, vy = by - ay;
    const len2 = vx * vx + vy * vy;
    for (let s = 0; s <= 40; s++) {
      const t = s / 40;
      const px = ax + vx * t, py = ay + vy * t;
      const d = Math.hypot(px - x, py - y);
      if (d < best.d) best = { x: px, y: py, d };
    }
  }
  return best;
}

// ── nine kernel sampling pins on a 3x3 lattice ──
const PX = [300, 540, 780];
const PY = [500, 700, 900];
const PINS = [];
for (let r = 0; r < 3; r++) {
  for (let c = 0; c < 3; c++) {
    const hx = PX[c], hy = PY[r];
    const n = nearestOnRidge(hx, hy);
    PINS.push({ hx, hy, tx: n.x, ty: n.y, dist: n.d, i: r * 3 + c });
  }
}
const SHEET = { x: 170, y: 400, w: 740, h: 600 };

// bilinear displacement field over the pin lattice
function dispAt(x, y, ks) {
  const u = clamp(((x - PX[0]) / (PX[2] - PX[0])) * 2, 0, 2);
  const v = clamp(((y - PY[0]) / (PY[2] - PY[0])) * 2, 0, 2);
  const c0 = Math.min(1, Math.floor(u)), r0 = Math.min(1, Math.floor(v));
  const fu = u - c0, fv = v - r0;
  let dx = 0, dy = 0;
  for (let dr = 0; dr <= 1; dr++) {
    for (let dc = 0; dc <= 1; dc++) {
      const w = (dc ? fu : 1 - fu) * (dr ? fv : 1 - fv);
      const p = PINS[(r0 + dr) * 3 + (c0 + dc)];
      const k = ks[(r0 + dr) * 3 + (c0 + dc)];
      dx += w * (p.tx - p.hx) * k;
      dy += w * (p.ty - p.hy) * k;
    }
  }
  return [dx, dy];
}

const commas = (n) => Math.round(n).toLocaleString('en-US');

// ── timing state ──
function state(env) {
  const swapP = clamp(env.phase('swap').p * 1.25);
  const metalA = 1 - easeInOut(swapP);
  const lift = easeIn(swapP) * -280;
  const dropK = easeOutBack(clamp(env.phase('swap').p * 1.35));
  const sheetY = (1 - dropK) * -360;
  const sheetA = clamp(dropK * 1.6);
  const P = env.phase('deform').p;
  const ks = PINS.map((p) => easeInOut(clamp((P * 1.7 - p.i * 0.07) / 0.55)));
  const arrA = easeOut(clamp(env.phase('arrows').p * 1.6));
  const boxA = easeOut(clamp(env.phase('offset-conv').p * 2.5)) * (1 - easeInOut(clamp(env.phase('bilinear').p * 5)));
  const n9 = env.reached('numbers') ? 9 * easeOut(clamp((env.cue('numbers', 'nine') < 0 ? 0 : env.cue('numbers', 'nine')) / 0.5)) : -1;
  const n18 = env.reached('numbers') ? 18 * easeOut(clamp((env.cue('numbers', 'eighteen') < 0 ? 0 : env.cue('numbers', 'eighteen')) / 0.5)) : -1;
  const bilA = easeOut(clamp(env.phase('bilinear').p * 2)) * (1 - easeInOut(clamp(env.phase('adapt').p * 3))) * (1 - easeInOut(clamp(env.phase('lock').p * 2)));
  const ellA = easeOut(clamp(env.phase('adapt').p * 1.6));
  return { metalA, lift, sheetY, sheetA, ks, arrA, boxA, n9, n18, bilA, ellA };
}

// ── camera ──
const T4 = { x: PINS[4].tx, y: PINS[4].ty };
const CAMS = {
  hook: { x: 540, y: 700, z: 1.07 },
  rigid: { x: 540, y: 700, z: 1.1 },
  swap: { x: 540, y: 700, z: 1.0 },
  deform: { x: 540, y: 700, z: 1.0 },
  arrows: { x: 540, y: 700, z: 1.04 },
  'offset-conv': { x: 540, y: 640, z: 0.98 },
  numbers: { x: 540, y: 700, z: 1.0 },
  bilinear: { x: T4.x, y: T4.y, z: 2.0 },
  adapt: { x: 540, y: 700, z: 1.0 },
  uses: { x: 540, y: 700, z: 1.02 },
  lock: { x: 540, y: 700, z: 1.04 },
};
function camAt(env) {
  const i = env.beatIndex;
  const cur = CAMS[env.current.key] || CAMS.lock;
  const prev = i > 0 ? CAMS[env.beats[i - 1].key] || cur : cur;
  const k = easeInOut(clamp(env.phase(env.current.key).local / 0.7));
  return { x: lerp(prev.x, cur.x, k), y: lerp(prev.y, cur.y, k), z: lerp(prev.z, cur.z, k) };
}

// ── props ──
function bolt(ctx, x, y, r, alpha) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.15, x, y, r);
  g.addColorStop(0, '#F2F6FA');
  g.addColorStop(0.55, '#AEBAC6');
  g.addColorStop(1, '#5D6B78');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,14,18,0.8)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

function arrowHead(ctx, x, y, ang, size, col, alpha) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = col;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - Math.cos(ang + s * 0.42) * size, y - Math.sin(ang + s * 0.42) * size);
    ctx.stroke();
  }
  ctx.restore();
}

// ── the object under the sheet ──
function drawObject(ctx, t, env) {
  // body: a thick dark sausage following the ridge
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#0F2E36';
  ctx.lineWidth = 150;
  ctx.beginPath();
  ctx.moveTo(RIDGE[0][0], RIDGE[0][1]);
  for (let i = 1; i < RIDGE.length; i++) ctx.lineTo(RIDGE[i][0], RIDGE[i][1]);
  ctx.stroke();
  ctx.strokeStyle = '#17454F';
  ctx.lineWidth = 110;
  ctx.stroke();
  // the feature itself: a bright ridge line
  const pulse = 0.75 + 0.25 * Math.sin(t * 2.2);
  glow(ctx, CYAN, 22, () => {
    ctx.strokeStyle = withAlpha(CYAN, 0.9 * pulse);
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(RIDGE[0][0], RIDGE[0][1]);
    for (let i = 1; i < RIDGE.length; i++) ctx.lineTo(RIDGE[i][0], RIDGE[i][1]);
    ctx.stroke();
  });
  ctx.restore();
}

// ── rigid metal frame (standard conv) ──
function drawMetal(ctx, env, st) {
  if (st.metalA <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= st.metalA;
  ctx.translate(0, st.lift);
  // rigid frame lines through the pin homes
  ctx.strokeStyle = withAlpha(STEEL, 0.85);
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (let r = 0; r < 3; r++) {
    ctx.beginPath();
    ctx.moveTo(PX[0] - 60, PY[r]);
    ctx.lineTo(PX[2] + 60, PY[r]);
    ctx.stroke();
  }
  for (let c = 0; c < 3; c++) {
    ctx.beginPath();
    ctx.moveTo(PX[c], PY[0] - 60);
    ctx.lineTo(PX[c], PY[2] + 60);
    ctx.stroke();
  }
  // bolts at the fixed positions
  for (const p of PINS) bolt(ctx, p.hx, p.hy, 14, 1);
  // mismatch marks where the fixed samples miss the feature
  const markA = easeOut(clamp(env.phase('rigid').p * 1.8));
  for (const p of PINS) {
    if (p.dist < 150) continue;
    ctx.save();
    ctx.globalAlpha *= markA;
    ctx.strokeStyle = RED;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    const s = 17;
    ctx.beginPath();
    ctx.moveTo(p.hx - s, p.hy - s); ctx.lineTo(p.hx + s, p.hy + s);
    ctx.moveTo(p.hx + s, p.hy - s); ctx.lineTo(p.hx - s, p.hy + s);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

// ── rubber sheet: printed grid really deforms via the displacement field ──
function drawRubber(ctx, t, env, st) {
  if (st.sheetA <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= st.sheetA;
  ctx.translate(0, st.sheetY);

  const dp = (x, y) => {
    const [dx, dy] = dispAt(x, y, st.ks);
    return [x + dx, y + dy];
  };

  // sheet fill: deformed outline
  ctx.beginPath();
  const edge = [];
  const step = 26;
  for (let x = SHEET.x; x <= SHEET.x + SHEET.w; x += step) edge.push(dp(x, SHEET.y));
  for (let y = SHEET.y; y <= SHEET.y + SHEET.h; y += step) edge.push(dp(SHEET.x + SHEET.w, y));
  for (let x = SHEET.x + SHEET.w; x >= SHEET.x; x -= step) edge.push(dp(x, SHEET.y + SHEET.h));
  for (let y = SHEET.y + SHEET.h; y >= SHEET.y; y -= step) edge.push(dp(SHEET.x, y));
  edge.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = withAlpha(CORAL, 0.09);
  ctx.fill();
  ctx.strokeStyle = withAlpha(CORAL, 0.55);
  ctx.lineWidth = 3;
  ctx.stroke();

  // printed fine grid, deformed
  ctx.strokeStyle = withAlpha(CORAL, 0.42);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 1; i < 8; i++) {
    const x = SHEET.x + (i * SHEET.w) / 8;
    for (let y = SHEET.y; y <= SHEET.y + SHEET.h; y += step) {
      const [px, py] = dp(x, y);
      if (y === SHEET.y) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
  }
  for (let j = 1; j < 6; j++) {
    const y = SHEET.y + (j * SHEET.h) / 6;
    for (let x = SHEET.x; x <= SHEET.x + SHEET.w; x += step) {
      const [px, py] = dp(x, y);
      if (x === SHEET.x) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
  }
  ctx.stroke();

  // ghost markers at the original pin positions + offset arrows
  if (st.arrA > 0.01) {
    for (const p of PINS) {
      const k = st.ks[p.i];
      const x = lerp(p.hx, p.tx, k), y = lerp(p.hy, p.ty, k);
      const moved = Math.hypot(x - p.hx, y - p.hy);
      ctx.save();
      ctx.globalAlpha *= st.arrA;
      // ghost home
      ctx.setLineDash([5, 6]);
      ctx.strokeStyle = withAlpha(WHITE, 0.28);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.hx, p.hy, 15, 0, 7);
      ctx.stroke();
      ctx.setLineDash([]);
      // offset arrow
      if (moved > 26) {
        const ang = Math.atan2(y - p.hy, x - p.hx);
        const ex = x - Math.cos(ang) * 20, ey = y - Math.sin(ang) * 20;
        ctx.strokeStyle = withAlpha(WHITE, 0.85);
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.hx + Math.cos(ang) * 18, p.hy + Math.sin(ang) * 18);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        arrowHead(ctx, ex, ey, ang, 15, WHITE, 0.85);
      }
      ctx.restore();
    }
  }

  // the pins themselves, riding the sheet
  for (const p of PINS) {
    const k = st.ks[p.i];
    bolt(ctx, lerp(p.hx, p.tx, k), lerp(p.hy, p.ty, k), 14, 1);
  }
  ctx.restore();
}

// ── offset-conv box firing arrows into the pins ──
function drawOffsetConv(ctx, env, st) {
  if (st.boxA <= 0.01) return;
  const bx = 760, by = 225, bw = 200, bh = 135;
  ctx.save();
  ctx.globalAlpha *= st.boxA;
  rr(ctx, bx, by, bw, bh, 16);
  ctx.fillStyle = 'rgba(255,77,109,0.10)';
  ctx.fill();
  ctx.strokeStyle = withAlpha(CORAL, 0.8);
  ctx.lineWidth = 3;
  ctx.stroke();
  // mini 3x3 kernel icon
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      ctx.fillStyle = withAlpha(CORAL, 0.5 + 0.5 * ((r + c) % 2));
      ctx.fillRect(bx + 62 + c * 26, by + 18 + r * 26, 20, 20);
    }
  }
  text(ctx, 'offset conv', bx + bw / 2, by + bh - 14, { size: 36, family: 'mono', weight: 700, color: CORAL, align: 'center' });
  // arrows from the box into every pin
  const P = env.phase('offset-conv').p;
  for (const p of PINS) {
    const a = easeOut(clamp((P * 1.9 - p.i * 0.08) / 0.5));
    if (a <= 0.01) continue;
    const x0 = bx + bw / 2, y0 = by + bh;
    const x1 = p.tx, y1 = p.ty;
    const mx = (x0 + x1) / 2 + (p.i % 3 - 1) * 60, my = (y0 + y1) / 2;
    ctx.strokeStyle = withAlpha(CORAL, 0.4 * a);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(mx, my, lerp(x0, x1, a), lerp(y0, y1, a));
    ctx.stroke();
  }
  ctx.restore();
}

// ── bilinear inset around the centre pin's landing spot ──
function drawBilinear(ctx, env, st) {
  if (st.bilA <= 0.01) return;
  const fx = 0.35, fy = 0.6, S = 110;
  const px = T4.x, py = T4.y;
  const ox = px - fx * S, oy = py - fy * S;
  const w = [[(1 - fx) * (1 - fy), fx * (1 - fy)], [(1 - fx) * fy, fx * fy]];
  ctx.save();
  ctx.globalAlpha *= st.bilA;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = withAlpha(WHITE, 0.08 + 0.4 * w[r][c]);
      ctx.fillRect(ox + c * S, oy + r * S, S, S);
      ctx.strokeStyle = withAlpha(WHITE, 0.4);
      ctx.lineWidth = 2;
      ctx.strokeRect(ox + c * S, oy + r * S, S, S);
    }
  }
  // the fractional landing point
  glow(ctx, CORAL, 18, () => {
    ctx.fillStyle = CORAL;
    ctx.beginPath();
    ctx.arc(px, py, 11, 0, 7);
    ctx.fill();
  });
  ctx.strokeStyle = WHITE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(px, py, 19, 0, 7);
  ctx.stroke();
  text(ctx, 'bilinear', px, oy - 26, { size: 36, family: 'mono', weight: 700, color: WHITE, align: 'center' });
  ctx.restore();
}

// ── receptive-field ellipse stretching along the ridge ──
function drawField(ctx, env, st) {
  if (st.ellA <= 0.01) return;
  const ang = Math.atan2(RIDGE[3][1] - RIDGE[2][1], RIDGE[3][0] - RIDGE[2][0]);
  ctx.save();
  ctx.globalAlpha *= st.ellA * 0.8;
  ctx.translate(T4.x, T4.y);
  ctx.rotate(ang);
  ctx.setLineDash([12, 10]);
  ctx.strokeStyle = withAlpha(CYAN, 0.85);
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 210, 95, 0, 0, 7);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

// ── screen-space HUD ──
function drawHUD(ctx, t, env, st) {
  text(ctx, 'SAMPLING LAB · BENCH 7', 90, 196, { size: 36, family: 'mono', weight: 700, color: DIM, letterSpacing: 2 });
  const dA = easeOut(clamp(env.phase('deform').p * 1.5));
  text(ctx, 'deformable convolution', 90, 248, { size: 36, family: 'mono', weight: 700, color: CORAL, alpha: dA });

  // 9 positions + 18 offsets readout, under the title
  if (st.n9 >= 0) {
    text(ctx, `${Math.round(st.n9)} positions + ${Math.round(st.n18)} offsets`, 90, 322, { size: 44, family: 'mono', weight: 800, color: INK });
  }

  // status line
  let status = 'two grids · one object';
  if (env.is('rigid')) status = 'standard conv · fixed sampling positions';
  else if (env.is('swap')) status = 'swapping metal for rubber';
  else if (env.is('deform')) status = 'the sheet drapes · pins slide to the feature';
  else if (env.is('arrows')) status = 'learned offsets · original to displaced';
  else if (env.is('offset-conv')) status = 'a separate conv predicts the offsets';
  else if (env.is('numbers')) status = '3x3 kernel · 9 positions + 18 offsets';
  else if (env.is('bilinear')) status = 'bilinear · blends the 4 neighbors';
  else if (env.is('adapt')) status = 'receptive field adapts to shape and pose';
  else if (env.reached('uses')) status = 'Deformable DETR · deformable ResNet';
  if (!env.is('lock')) {
    rr(ctx, 66, 1038, 948, 68, 16);
    ctx.fillStyle = 'rgba(6,8,11,0.88)';
    ctx.fill();
    text(ctx, status, 90, 1082, { size: 36, family: 'mono', weight: 700, color: DIM });
  }

  // closing stamp over a dimmed scene
  if (env.is('lock')) {
    const p = easeOut(clamp(env.phase('lock').p * 2));
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.fillStyle = 'rgba(5,7,10,0.62)';
    ctx.fillRect(0, 100, W, 1050);
    text(ctx, 'standard conv is rigid', W / 2, 1052, { size: 56, family: 'mono', weight: 700, color: INK, align: 'center' });
    glow(ctx, CORAL, 26, () => {
      text(ctx, 'this grid bends', W / 2, 1122, { size: 64, family: 'mono', weight: 800, color: CORAL, align: 'center' });
    });
    ctx.restore();
  }
}

export default defineVideo({
  id: 128,
  backdrop: false,
  draw(ctx, t, env) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, BG1);
    bg.addColorStop(0.55, BG0);
    bg.addColorStop(1, '#05070A');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // faint lab tile lattice
    ctx.strokeStyle = 'rgba(154,167,180,0.05)';
    ctx.lineWidth = 1.5;
    for (let x = 40; x < W; x += 80) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 40; y < H; y += 80) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    const st = state(env);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 100, W, 1050);
    ctx.clip();
    const c = camAt(env);
    ctx.save();
    camera(ctx, { zoom: c.z, x: c.x, y: c.y, t });
    drawObject(ctx, t, env);
    drawMetal(ctx, env, st);
    drawRubber(ctx, t, env, st);
    drawOffsetConv(ctx, env, st);
    drawBilinear(ctx, env, st);
    drawField(ctx, env, st);
    ctx.restore();
    drawHUD(ctx, t, env, st);
    ctx.restore();

    vignette(ctx, 0.5);
    grain(ctx, t, 0.035);
  },
});
