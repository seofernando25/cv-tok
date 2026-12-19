// Q105 · "Everyone Tastes Everything" — format: potluck-dinner.
// A warm overhead view of a long communal table filling the frame. Each layer is a guest who
// arrives with a dish (a plate of colored food with rising steam). When a new dish lands, thick
// glowing arcs shoot from it to EVERY earlier dish — dense connectivity, simulated live. Beside
// each dish, a stack of feature-map tiles shows the k new maps that layer contributes; a chalkboard
// ledger tracks layers, total channels, and growth rate. A transition beat physically compresses
// the table (channels drop, dishes slide together). Gradient pulses race along short direct arcs
// vs a long chain path. All timings key off env phases and cues; no absolute seconds, no Math.random.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  rr, text, vignette, grain, glow, withAlpha, mix,
} from '../lib/kit.js';

const TAU = Math.PI * 2;

// ── palette: cozy amber + deep green, warm wood ──
const AMBER = '#FFC23D';
const EMBER = '#FF7A45';
const CREAM = '#FFF3D6';
const GREEN_L = '#2EE6C8';
const GREEN_M = '#14B8A6';
const WOOD_D = '#1E1208';
const WOOD_M = '#3D2817';
const WOOD_L = '#5A3D22';
const CHALK = '#E8F0E8';
const CHALK_DIM = '#7A9A8A';
const BOARD = '#16281E';
const RED = '#FF4D6A';

// ── layout ──
const TABLE = { x: 36, y: 390, w: 1008, h: 680 };
const DISH_Y = 760;
const DISH_X0 = 160;
const DISH_DX = 152;
const MAX_DISHES = 6;
const BOARD_RECT = { x: 50, y: 130, w: 980, h: 220 };

// dish colors (food on each plate)
const DISH_COLS = [EMBER, GREEN_L, AMBER, '#B983FF', '#FF4F8B', '#5CD6FF'];
const DISH_NAMES = ['soup', 'salad', 'casserole', 'bread', 'pie', 'fruit'];

// growth rate: each layer adds K new feature maps
const K = 4;

// ── deterministic props ──
const R = rng(105);
const STEAM = Array.from({ length: 48 }, (_, i) => ({
  dish: i % MAX_DISHES,
  ph: R() * TAU,
  sp: 0.25 + R() * 0.45,
  dx: (R() - 0.5) * 36,
  size: 4 + R() * 6,
}));
const WOOD_GRAIN = Array.from({ length: 80 }, () => ({
  y: R(),
  len: 0.08 + R() * 0.4,
  x: R(),
  a: 0.04 + R() * 0.06,
}));
const CANDLE = Array.from({ length: 5 }, (_, i) => ({
  x: 140 + i * 200 + (R() - 0.5) * 50,
  ph: R() * TAU,
}));

// ── beat-driven state ──
function tableState(env) {
  const L = (k) => env.phase(k).local;
  let dishes = 0;
  if (env.is('hook') || env.is('arrive')) dishes = 3;
  else if (env.reached('share')) dishes = 4;
  if (env.reached('growth')) dishes = 5;
  if (env.reached('memory')) dishes = 6;
  // arrival animation for the newest dish
  let arriveP = 1;
  if (env.is('arrive')) arriveP = easeOutBack(clamp(L('arrive') / 0.7));
  else if (env.is('growth') && L('growth') < 0.8) arriveP = easeOutBack(clamp(L('growth') / 0.7));
  else if (env.is('memory') && L('memory') < 0.8) arriveP = easeOutBack(clamp(L('memory') / 0.7));
  // compression during transition
  let compress = 0;
  if (env.reached('transition')) {
    compress = easeInOut(clamp(L('transition') / 1.2));
    if (env.reached('reuse-q')) compress = 1;
  }
  // channel count on chalkboard
  let channels = dishes * K;
  if (compress > 0) channels = Math.round(dishes * K * (1 - 0.5 * compress));
  return { dishes, arriveP, compress, channels };
}

// dish screen position (with compression sliding dishes together)
function dishPos(i, st) {
  const spread = 1 - 0.32 * st.compress;
  const cx = W / 2;
  const x = cx + (DISH_X0 + i * DISH_DX - cx) * spread;
  return { x, y: DISH_Y };
}

// ── background: dark warm room ──
function drawRoom(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0E0805');
  g.addColorStop(0.4, '#160D06');
  g.addColorStop(1, '#080402');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (const c of CANDLE) {
    const fl = 0.7 + 0.3 * Math.sin(t * 3 + c.ph) * Math.sin(t * 7.3 + c.ph * 2);
    const rg = ctx.createRadialGradient(c.x, 380, 10, c.x, 380, 240);
    rg.addColorStop(0, `rgba(255,180,80,${0.07 * fl})`);
    rg.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(c.x - 240, 140, 480, 480);
  }
}

// ── chalkboard ledger ──
function drawChalkboard(ctx, t, env, st) {
  const { x, y, w, h } = BOARD_RECT;
  // frame
  rr(ctx, x - 10, y - 10, w + 20, h + 20, 18);
  ctx.fillStyle = '#3D2817';
  ctx.fill();
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = BOARD;
  ctx.fill();
  // chalk dust
  ctx.save();
  rr(ctx, x, y, w, h, 10);
  ctx.clip();
  const r = rng(7);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `rgba(232,240,232,${0.01 + r() * 0.02})`;
    ctx.fillRect(x + r() * w, y + r() * h, 2 + r() * 40, 1.5);
  }
  ctx.restore();

  // title strip
  text(ctx, 'DENSE BLOCK · POTLUCK LEDGER', x + 28, y + 42, {
    size: 26, weight: 700, family: 'mono', color: CHALK_DIM, letterSpacing: 4,
  });
  ctx.fillStyle = withAlpha(CHALK_DIM, 0.3);
  ctx.fillRect(x + 28, y + 56, w - 56, 2);

  // three columns
  const colW = (w - 56) / 3;
  const cols = [
    { label: 'LAYERS', value: String(st.dishes), color: CHALK },
    { label: 'CHANNELS', value: String(st.channels), color: st.compress > 0.5 ? AMBER : GREEN_L },
    { label: 'GROWTH RATE k', value: `+${K}/layer`, color: AMBER },
  ];
  cols.forEach((c, i) => {
    const cx = x + 28 + i * colW;
    text(ctx, c.label, cx, y + 100, { size: 24, weight: 700, family: 'mono', color: CHALK_DIM, letterSpacing: 2 });
    text(ctx, c.value, cx, y + 162, { size: 56, weight: 800, family: 'mono', color: c.color });
  });

  // bottom status line — left: transition, right: model names (never both at once)
  const sy = y + h - 20;
  if (st.compress > 0.05 && !env.reached('memory')) {
    text(ctx, `TRANSITION · COMPRESS x${(1 - 0.5 * st.compress).toFixed(2)}`, x + 28, sy, {
      size: 26, weight: 700, family: 'mono', color: AMBER, letterSpacing: 2,
    });
  }
  if (env.reached('memory')) {
    const mp = easeOut(clamp(env.phase('memory').local / 0.6));
    text(ctx, 'DenseNet-121 · DenseNet-264', x + 28, sy, {
      size: 26, weight: 700, family: 'mono', color: GREEN_L, alpha: mp, letterSpacing: 1,
    });
    // memory warning (right side of bottom strip, compact)
    const memP = clamp((env.phase('memory').local - 1.2) / 1.5);
    if (memP > 0) {
      text(ctx, 'MEMORY HEAVY', x + w - 28, sy, {
        size: 26, weight: 700, family: 'mono', color: RED, align: 'right', alpha: memP, letterSpacing: 2,
      });
    }
  }
}

// ── the table ──
function drawTable(ctx, t, st) {
  const { x, y, w, h } = TABLE;
  // shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 24;
  rr(ctx, x, y, w, h, 48);
  ctx.fillStyle = WOOD_D;
  ctx.fill();
  ctx.restore();
  // surface
  const tg = ctx.createLinearGradient(0, y, 0, y + h);
  tg.addColorStop(0, WOOD_L);
  tg.addColorStop(0.4, WOOD_M);
  tg.addColorStop(1, WOOD_D);
  rr(ctx, x, y, w, h, 48);
  ctx.fillStyle = tg;
  ctx.fill();
  ctx.save();
  rr(ctx, x, y, w, h, 48);
  ctx.clip();
  // wood grain
  for (const gr of WOOD_GRAIN) {
    ctx.fillStyle = `rgba(0,0,0,${gr.a})`;
    ctx.fillRect(x + gr.x * w, y + gr.y * h, gr.len * w, 2.5);
  }
  // table runner (cloth strip)
  const runnerY = y + h * 0.30;
  const runnerH = h * 0.40;
  ctx.fillStyle = 'rgba(160,50,35,0.22)';
  ctx.fillRect(x, runnerY, w, runnerH);
  ctx.fillStyle = 'rgba(255,200,100,0.08)';
  ctx.fillRect(x, runnerY, w, 5);
  ctx.fillRect(x, runnerY + runnerH - 5, w, 5);
  // runner pattern (small diamonds)
  ctx.fillStyle = 'rgba(255,200,100,0.06)';
  for (let rx = x + 40; rx < x + w; rx += 80) {
    ctx.beginPath();
    ctx.moveTo(rx, runnerY + runnerH / 2 - 12);
    ctx.lineTo(rx + 12, runnerY + runnerH / 2);
    ctx.lineTo(rx, runnerY + runnerH / 2 + 12);
    ctx.lineTo(rx - 12, runnerY + runnerH / 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // edge highlight
  rr(ctx, x, y, w, h, 48);
  ctx.strokeStyle = 'rgba(255,200,130,0.15)';
  ctx.lineWidth = 3;
  ctx.stroke();
}

// ── a single dish ──
function drawDish(ctx, t, i, st, env) {
  const pos = dishPos(i, st);
  const col = DISH_COLS[i % DISH_COLS.length];
  let ax = pos.x;
  let aa = 1;
  const isNewest = i === st.dishes - 1;
  if (isNewest && st.arriveP < 1) {
    ax = lerp(W + 140, pos.x, st.arriveP);
    aa = clamp(st.arriveP * 2);
  }
  if (aa <= 0.01) return;

  ctx.save();
  ctx.globalAlpha *= aa;

  // plate shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 10;
  ctx.beginPath();
  ctx.ellipse(ax, pos.y + 8, 72, 52, 0, 0, TAU);
  ctx.fillStyle = '#C8BCA8';
  ctx.fill();
  ctx.restore();
  // plate
  ctx.beginPath();
  ctx.ellipse(ax, pos.y, 72, 52, 0, 0, TAU);
  ctx.fillStyle = '#F0E8D8';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(ax, pos.y, 58, 40, 0, 0, TAU);
  ctx.fillStyle = '#E0D5C0';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(ax, pos.y, 50, 34, 0, 0, TAU);
  ctx.strokeStyle = withAlpha(col, 0.3);
  ctx.lineWidth = 2;
  ctx.stroke();

  // food blob
  const wob = Math.sin(t * 2 + i * 1.7) * 2.5;
  ctx.beginPath();
  ctx.ellipse(ax, pos.y - 6 + wob, 42, 30, 0, 0, TAU);
  ctx.fillStyle = col;
  ctx.fill();
  // food highlight
  ctx.beginPath();
  ctx.ellipse(ax - 10, pos.y - 14 + wob, 16, 11, 0, 0, TAU);
  ctx.fillStyle = withAlpha('#FFFFFF', 0.3);
  ctx.fill();
  // garnish dots
  for (let g = 0; g < 3; g++) {
    const ga = (g / 3) * TAU + i;
    ctx.beginPath();
    ctx.arc(ax + Math.cos(ga) * 22, pos.y - 6 + Math.sin(ga) * 14 + wob, 4, 0, TAU);
    ctx.fillStyle = withAlpha('#FFFFFF', 0.5);
    ctx.fill();
  }

  // steam
  for (const s of STEAM) {
    if (s.dish !== i) continue;
    const life = ((t * s.sp + s.ph) % 1);
    const sy = pos.y - 40 - life * 100;
    const sx = ax + s.dx + Math.sin(t * 2 + s.ph) * 10;
    ctx.globalAlpha = aa * (1 - life) * 0.45;
    ctx.beginPath();
    ctx.arc(sx, sy, s.size * (1 - life * 0.5), 0, TAU);
    ctx.fillStyle = withAlpha(CREAM, 0.7);
    ctx.fill();
  }
  ctx.globalAlpha = aa;

  // feature-map stack (k tiles) to the right of the dish
  const stackX = ax + 88;
  const stackY = pos.y - 36;
  const stackVisible = env.reached('concat') || env.reached('growth');
  if (stackVisible) {
    for (let m = 0; m < K; m++) {
      let mp = 1;
      if (env.is('concat')) mp = clamp((env.phase('concat').local - m * 0.15) / 0.4);
      if (mp <= 0) continue;
      const my = stackY - m * 26;
      const sc = easeOutBack(mp);
      ctx.save();
      ctx.translate(stackX, my);
      ctx.scale(sc, sc);
      rr(ctx, -12, -12, 24, 24, 5);
      ctx.fillStyle = withAlpha(col, 0.9);
      ctx.fill();
      ctx.strokeStyle = withAlpha('#FFFFFF', 0.35);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
    if (i === st.dishes - 1) {
      text(ctx, `+${K}`, stackX + 22, stackY - K * 26 + 10, {
        size: 30, weight: 800, family: 'mono', color: col,
      });
    }
  }

  // dish name tag (hide when compressed to avoid overlap)
  if (st.compress < 0.5) {
    text(ctx, DISH_NAMES[i % DISH_NAMES.length], ax, pos.y + 86, {
      size: 26, weight: 600, family: 'mono', color: withAlpha(CREAM, 0.6), align: 'center',
    });
  }

  ctx.restore();
}

// ── dense connectivity arcs ──
function drawArcs(ctx, t, env, st) {
  const arcP = env.reached('share') ? clamp(env.phase('share').local / 1.5) : (env.reached('concat') ? 1 : 0);
  if (arcP <= 0 && !env.reached('lock')) return;

  const n = st.dishes;
  for (let i = 1; i < n; i++) {
    for (let j = 0; j < i; j++) {
      const a = dishPos(i, st);
      const b = dishPos(j, st);
      const delay = (i - 1) * 0.12 + j * 0.06;
      let p = clamp((arcP - delay) / 0.5);
      if (env.reached('lock')) p = 1;
      if (p <= 0) continue;
      // arc curves upward over the table
      const midX = (a.x + b.x) / 2;
      const span = Math.abs(a.x - b.x);
      const peakY = Math.min(a.y, b.y) - 100 - span * 0.25;
      const pts = [];
      for (let k = 0; k <= 24; k++) {
        const u = k / 24;
        const x = lerp(lerp(a.x, midX, u), lerp(midX, b.x, u), u);
        const y = lerp(lerp(a.y - 40, peakY, u), lerp(peakY, b.y - 40, u), u);
        pts.push([x, y]);
      }
      const col = DISH_COLS[i % DISH_COLS.length];
      const pulse = 0.65 + 0.35 * Math.sin(t * 3 + i * 2 + j);
      // thick glowing arc
      ctx.save();
      ctx.globalAlpha = p * (0.55 + 0.35 * pulse);
      ctx.strokeStyle = withAlpha(col, 0.85);
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.shadowColor = col;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      const end = Math.min(pts.length - 1, Math.floor(pts.length * p));
      for (let k = 1; k <= end; k++) ctx.lineTo(pts[k][0], pts[k][1]);
      ctx.stroke();
      ctx.restore();
      // traveling pulse dot
      if (p >= 1) {
        const dotU = ((t * 0.4 + i * 0.3 + j * 0.17) % 1);
        const di = Math.min(pts.length - 1, Math.floor(dotU * pts.length));
        ctx.save();
        ctx.globalAlpha = 0.9;
        glow(ctx, col, 12, () => {
          ctx.beginPath();
          ctx.arc(pts[di][0], pts[di][1], 6, 0, TAU);
          ctx.fillStyle = col;
          ctx.fill();
        });
        ctx.restore();
      }
    }
  }
}

// ── hands reaching across (during share beat) ──
function drawHands(ctx, t, env, st) {
  if (!env.is('share')) return;
  const hp = clamp(env.phase('share').local / 0.8);
  if (hp <= 0) return;
  const n = st.dishes;
  for (let j = 0; j < n - 1; j++) {
    const target = dishPos(j, st);
    const delay = j * 0.12;
    const p = easeOut(clamp((hp - delay) / 0.5));
    if (p <= 0) continue;
    const startX = target.x + (j % 2 === 0 ? -40 : 40);
    const startY = TABLE.y + TABLE.h + 80;
    const endX = lerp(startX, target.x, p);
    const endY = lerp(startY, target.y + 50, p);
    // forearm
    ctx.save();
    ctx.globalAlpha = 0.85 * p;
    ctx.strokeStyle = '#B8895A';
    ctx.lineWidth = 26;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    // sleeve cuff
    ctx.strokeStyle = withAlpha(CREAM, 0.3);
    ctx.lineWidth = 30;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(lerp(startX, endX, 0.15), lerp(startY, endY, 0.15));
    ctx.stroke();
    // hand
    ctx.beginPath();
    ctx.ellipse(endX, endY, 20, 16, 0, 0, TAU);
    ctx.fillStyle = '#D8AB7D';
    ctx.fill();
    // fingers
    for (let f = -1; f <= 1; f++) {
      ctx.beginPath();
      ctx.ellipse(endX + f * 10, endY - 14, 5, 10, f * 0.3, 0, TAU);
      ctx.fillStyle = '#D8AB7D';
      ctx.fill();
    }
    ctx.restore();
  }
}

// ── gradient pulse race (during reuse-a beat) ──
function drawGradientRace(ctx, t, env, st) {
  if (!env.reached('reuse-a')) return;
  const rp = clamp(env.phase('reuse-a').local / 0.5);
  if (rp <= 0) return;
  const n = st.dishes;

  // direct short path: last dish → first dish (one arc over the top)
  const a = dishPos(n - 1, st);
  const b = dishPos(0, st);
  const directP = ((t * 0.7) % 1);
  const dx = lerp(a.x, b.x, directP);
  const dy = lerp(a.y - 40, b.y - 40, directP) - Math.sin(directP * Math.PI) * 180;
  ctx.save();
  ctx.globalAlpha = rp;
  glow(ctx, GREEN_L, 20, () => {
    ctx.beginPath();
    ctx.arc(dx, dy, 12, 0, TAU);
    ctx.fillStyle = GREEN_L;
    ctx.fill();
  });
  ctx.restore();
  text(ctx, 'short path · 1 hop', W / 2, TABLE.y + 50, {
    size: 32, weight: 700, family: 'mono', color: GREEN_L, align: 'center', alpha: rp, letterSpacing: 1,
  });

  // long chain path: dish n-1 → n-2 → ... → 0 (many hops along the bottom)
  const chainP = ((t * 0.22) % 1);
  const seg = chainP * (n - 1);
  const segIdx = Math.min(n - 2, Math.floor(seg));
  const segF = seg - segIdx;
  const c1 = dishPos(n - 1 - segIdx, st);
  const c2 = dishPos(n - 2 - segIdx, st);
  const cx2 = lerp(c1.x, c2.x, segF);
  const cy2 = lerp(c1.y + 70, c2.y + 70, segF) + Math.sin(segF * Math.PI) * 30;
  ctx.save();
  ctx.globalAlpha = rp * 0.8;
  ctx.beginPath();
  ctx.arc(cx2, cy2, 10, 0, TAU);
  ctx.fillStyle = RED;
  ctx.fill();
  ctx.restore();
  // chain path dots (showing the hops)
  for (let h = 0; h < n - 1; h++) {
    const hp = dishPos(n - 1 - h, st);
    const hp2 = dishPos(n - 2 - h, st);
    ctx.save();
    ctx.globalAlpha = rp * 0.3;
    ctx.strokeStyle = RED;
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(hp.x, hp.y + 70);
    ctx.lineTo(hp2.x, hp2.y + 70);
    ctx.stroke();
    ctx.restore();
  }
  text(ctx, `long chain · ${n - 1} hops`, W / 2, TABLE.y + TABLE.h - 30, {
    size: 32, weight: 700, family: 'mono', color: RED, align: 'center', alpha: rp * 0.85, letterSpacing: 1,
  });
}

// ── question mark (during reuse-q) ──
function drawQuestion(ctx, t, env, st) {
  if (!env.is('reuse-q')) return;
  const qp = easeOutBack(clamp(env.phase('reuse-q').local / 0.5));
  if (qp <= 0) return;
  ctx.save();
  ctx.translate(W / 2, 500);
  ctx.scale(qp, qp);
  glow(ctx, AMBER, 30, () => {
    text(ctx, '?', 0, 0, { size: 140, weight: 800, family: 'display', color: AMBER, align: 'center', baseline: 'middle' });
  });
  ctx.restore();
}

// ── hook overlay ──
function drawHook(ctx, t, env) {
  if (!env.is('hook')) return;
  const hp = clamp(env.phase('hook').local / 0.6);
  const fade = 1 - clamp((env.phase('hook').local - 2.5) / 0.8);
  if (fade <= 0) return;
  ctx.save();
  ctx.globalAlpha = hp * fade;
  rr(ctx, 120, 1080, 840, 64, 16);
  ctx.fillStyle = 'rgba(10,6,3,0.88)';
  ctx.fill();
  ctx.strokeStyle = withAlpha(AMBER, 0.5);
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, 'every layer tastes every earlier layer', W / 2, 1124, {
    size: 34, weight: 700, family: 'display', color: CREAM, align: 'center',
  });
  ctx.restore();
}

// ── lock overlay ──
function drawLock(ctx, t, env) {
  if (!env.is('lock')) return;
  const lp = easeOut(clamp(env.phase('lock').local / 0.8));
  ctx.save();
  ctx.globalAlpha = lp;
  rr(ctx, 80, 920, 920, 130, 24);
  ctx.fillStyle = 'rgba(10,6,3,0.92)';
  ctx.fill();
  ctx.strokeStyle = withAlpha(AMBER, 0.6);
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, 'everyone brings a little.', W / 2, 978, {
    size: 42, weight: 800, family: 'display', color: AMBER, align: 'center',
  });
  text(ctx, 'everyone tastes a lot.', W / 2, 1030, {
    size: 42, weight: 800, family: 'display', color: GREEN_L, align: 'center',
  });
  ctx.restore();
}

// ── main draw ──
export default defineVideo({
  id: 105,
  backdrop: false,
  draw(ctx, t, env) {
    const st = tableState(env);
    drawRoom(ctx, t);
    drawChalkboard(ctx, t, env, st);
    drawTable(ctx, t, st);
    drawArcs(ctx, t, env, st);
    for (let i = 0; i < st.dishes; i++) drawDish(ctx, t, i, st, env);
    drawHands(ctx, t, env, st);
    drawGradientRace(ctx, t, env, st);
    drawQuestion(ctx, t, env, st);
    drawHook(ctx, t, env);
    drawLock(ctx, t, env);
    vignette(ctx, 0.45);
    grain(ctx, t, 0.03);
  },
});
