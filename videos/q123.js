// Q123 · "The Dam That Remembers" — dam-and-gates.
// Top-down dam at night. The reservoir is the cell state, the river is the hidden state.
// Gate openings really meter the water: forget scales the level, input adds candidate water
// additively, output releases h = o * tanh(c). A plain RNN (no gates) drains step by step.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  text, rr, glow, vignette, grain, bigType, pointAlong,
} from '../lib/kit.js';

const INK = '#E8ECF2';
const DIM = '#8A97A8';
const CYAN = '#5CD6FF';
const AMBER = '#FFC23D';
const GREEN = '#3DF29A';
const RED = '#FF4D6A';
const PINK = '#FF7AD9';
const LIME = '#C6FF3D';
const WATER_HI = '#7FC4FF';
const BG = '#050A14';

// ── geometry ──
const RES = { x: 64, y: 170, w: 856, h: 430 }; // reservoir (x 64..920, y 170..600)
const WALL = { x: 64, y: 600, w: 952, h: 200 }; // dam wall (y 600..800)
const RIVER_TOP = 800;
const RIVER_BOT = 1000;
const GATE_CX = [260, 540, 820];
const OPEN = { y: 655, h: 90, w: 150 };
const levelY = (c) => lerp(580, 260, clamp(c / 1.2));

// ── deterministic particle fields ──
const rRain = rng(31);
const RAIN = Array.from({ length: 26 }, () => ({ x: 100 + rRain() * 780, y: 280 + rRain() * 290, ph: rRain() }));
const rSpeck = rng(77);
const SPECK = Array.from({ length: 260 }, () => ({ x: rSpeck() * W, y: rSpeck() * H, v: rSpeck() }));
const rFlow = rng(99);
const FLOW = Array.from({ length: 80 }, () => ({ u: rFlow(), y0: rFlow(), sp: 0.5 + rFlow() }));
const rJet = rng(55);
const JET = Array.from({ length: 24 }, () => ({ u: rJet(), ph: rJet(), sp: 0.8 + rJet() * 0.6 }));

// ── simulation state, pure function of env ──
function simState(env) {
  const key = env.current.key;
  const L = (k) => env.phase(k).local;
  const reached = (k) => env.reached(k);

  let c = 1.0;
  if (key === 'vanilla') c = lerp(1.0, 0.12, easeInOut(clamp((L('vanilla') - 0.6) / 2.6)));
  else if (key === 'gates-intro') c = lerp(0.12, 1.0, easeOut(clamp(L('gates-intro') / 1.6)));
  else if (reached('input')) c = key === 'input' ? lerp(0.7, 1.1, easeInOut(clamp((L('input') - 0.8) / 1.5))) : 1.1;
  else if (reached('forget')) c = key === 'forget' ? lerp(1.0, 0.7, easeInOut(clamp((L('forget') - 0.5) / 1.2))) : 0.7;

  const op = { forget: 0, input: 0, output: 0, reset: 0, update: 0 };
  if (reached('forget')) op.forget = key === 'forget' ? 0.7 * easeInOut(clamp((L('forget') - 0.5) / 1.2)) : 0.7;
  if (reached('input')) op.input = key === 'input' ? 0.8 * easeInOut(clamp((L('input') - 0.8) / 1.2)) : 0.8;
  if (reached('output')) op.output = key === 'output' ? 0.9 * easeInOut(clamp((L('output') - 0.5) / 1.2)) : 0.9;
  if (reached('gru-reset')) op.reset = key === 'gru-reset' ? 0.4 * easeInOut(clamp((L('gru-reset') - 0.4) / 1.0)) : 0.4;
  if (reached('gru-update')) op.update = key === 'gru-update' ? 0.6 * easeInOut(clamp((L('gru-update') - 0.4) / 1.0)) : 0.6;

  let h = 0.2;
  if (reached('output')) h = key === 'output' ? lerp(0.2, 0.72, easeInOut(clamp((L('output') - 0.6) / 1.4))) : 0.72;

  const gatesP = reached('gates-intro') ? easeOutBack(clamp((L('gates-intro') - 0.2) / 0.7)) : 0;
  const gruP = reached('gru') ? easeOutBack(clamp(L('gru') / 0.9)) : 0;
  const oldA = reached('gru') ? lerp(1, 0.08, clamp(L('gru') / 0.8)) : 1;

  // rain smoothing
  const rainTarget = key === 'hook' || key === 'vanilla' ? 1 : key === 'setup' ? 0.5 : 0;
  const i = env.beatIndex;
  const prevKey = i > 0 ? env.beats[i - 1].key : key;
  const prevTarget = prevKey === 'hook' || prevKey === 'vanilla' ? 1 : prevKey === 'setup' ? 0.5 : 0;
  const rainA = lerp(prevTarget, rainTarget, easeInOut(clamp(env.phase(key).local / 0.6)));

  const flow = key === 'vanilla' ? clamp(c) : clamp(0.2 + h);
  return { c, h, op, gatesP, gruP, oldA, rainA, flow };
}

// ── reservoir ──
function drawReservoir(ctx, t, env, st) {
  const ly = levelY(st.c);
  // rock bed
  ctx.fillStyle = '#0A0E16';
  ctx.fillRect(RES.x, RES.y, RES.w, RES.h);
  for (const s of SPECK) {
    if (s.x < RES.x || s.x > RES.x + RES.w || s.y < RES.y || s.y > RES.y + RES.h) continue;
    ctx.fillStyle = `rgba(255,255,255,${0.015 + s.v * 0.03})`;
    ctx.fillRect(s.x, s.y, 2.5, 2.5);
  }
  // seasonal level markers on the left wall
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  for (const y of [300, 380, 460, 540]) {
    ctx.beginPath();
    ctx.moveTo(RES.x, y);
    ctx.lineTo(RES.x + 70, y);
    ctx.stroke();
  }
  ctx.restore();
  text(ctx, 'SEASONAL MARKS', RES.x + 60, 480, { size: 36, weight: 700, family: 'mono', color: 'rgba(255,255,255,0.28)', rotation: -Math.PI / 2 });

  // water body
  const g = ctx.createLinearGradient(0, ly, 0, RES.y + RES.h);
  g.addColorStop(0, '#15406E');
  g.addColorStop(1, '#0A1E38');
  ctx.fillStyle = g;
  ctx.fillRect(RES.x, ly, RES.w, RES.y + RES.h - ly);
  // wave lines
  ctx.strokeStyle = 'rgba(140,200,255,0.22)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const y = ly + 24 + i * 26;
    if (y > RES.y + RES.h) break;
    ctx.beginPath();
    for (let x = RES.x; x <= RES.x + RES.w; x += 24) {
      const yy = y + Math.sin(x * 0.02 + t * 1.6 + i * 1.7) * 6;
      if (x === RES.x) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // surface line
  glow(ctx, WATER_HI, 16, () => {
    ctx.fillStyle = 'rgba(160,215,255,0.65)';
    ctx.fillRect(RES.x, ly - 2, RES.w, 4);
  });
  // rain ripples
  if (st.rainA > 0.02) {
    for (const d of RAIN) {
      if (d.y < ly + 10) continue;
      const q = (t * 0.7 + d.ph) % 1;
      const r = q * 46;
      ctx.strokeStyle = `rgba(170,220,255,${(1 - q) * 0.4 * st.rainA})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(d.x, d.y, r, 0, 7);
      ctx.stroke();
    }
  }
  // vanilla drain markers: past water levels, appearing one by one
  if (env.key === 'vanilla' || (env.reached('vanilla') && !env.reached('gates-intro'))) {
    const local = env.phase('vanilla').local;
    const marks = [1.0, 0.5, 0.25, 0.12];
    const labels = ['1.0', '0.5', '0.25', '0.1'];
    marks.forEach((m, i) => {
      const a = easeOut(clamp((local - 0.9 - i * 0.7) / 0.4));
      if (a <= 0) return;
      const y = levelY(m);
      ctx.save();
      ctx.globalAlpha *= a;
      ctx.setLineDash([10, 10]);
      ctx.strokeStyle = 'rgba(255,77,106,0.5)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(RES.x + 80, y);
      ctx.lineTo(RES.x + RES.w, y);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, labels[i], RES.x + 92, y - 12, { size: 36, weight: 700, family: 'mono', color: RED });
      ctx.restore();
    });
  }
}

// ── one gate structure ──
function drawGate(ctx, t, cx, name, value, op, color, alpha, yOff = 0) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(0, yOff);
  // opening
  ctx.fillStyle = '#04070C';
  ctx.fillRect(cx - OPEN.w / 2, OPEN.y, OPEN.w, OPEN.h);
  // door slides left-to-right closed; open part on the right
  const doorW = OPEN.w * (1 - op);
  if (doorW > 1) {
    const g = ctx.createLinearGradient(0, OPEN.y, 0, OPEN.y + OPEN.h);
    g.addColorStop(0, '#8A929C');
    g.addColorStop(1, '#5A6068');
    ctx.fillStyle = g;
    ctx.fillRect(cx - OPEN.w / 2, OPEN.y, doorW, OPEN.h);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    for (let x = cx - OPEN.w / 2 + 18; x < cx - OPEN.w / 2 + doorW; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, OPEN.y + 4);
      ctx.lineTo(x, OPEN.y + OPEN.h - 4);
      ctx.stroke();
    }
  }
  // frame
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 3;
  ctx.strokeRect(cx - OPEN.w / 2, OPEN.y, OPEN.w, OPEN.h);
  // water jet through the open part
  if (op > 0.05) {
    const x0 = cx - OPEN.w / 2 + doorW;
    const x1 = cx + OPEN.w / 2;
    for (const j of JET) {
      const q = (t * j.sp * (0.4 + op) + j.ph) % 1;
      const x = lerp(x0 + 6, x1 - 6, j.u);
      const y = OPEN.y + OPEN.h + q * (RIVER_BOT - OPEN.y - OPEN.h);
      ctx.strokeStyle = `rgba(127,196,255,${(1 - q) * 0.55 * op})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 26);
      ctx.stroke();
    }
  }
  // name + value
  text(ctx, name, cx, 644, { size: 36, weight: 800, family: 'mono', color, align: 'center' });
  text(ctx, value.toFixed(2), cx, 792, { size: 44, weight: 800, family: 'mono', color, align: 'center' });
  ctx.restore();
}

function drawWall(ctx, t, env, st) {
  // concrete
  const g = ctx.createLinearGradient(0, WALL.y, 0, WALL.y + WALL.h);
  g.addColorStop(0, '#454B54');
  g.addColorStop(0.5, '#3A3F46');
  g.addColorStop(1, '#2C3137');
  ctx.fillStyle = g;
  ctx.fillRect(WALL.x, WALL.y, WALL.w, WALL.h);
  for (const s of SPECK) {
    if (s.y < WALL.y || s.y > WALL.y + WALL.h) continue;
    ctx.fillStyle = `rgba(255,255,255,${0.02 + s.v * 0.05})`;
    ctx.fillRect(s.x, s.y, 3, 3);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(WALL.x, WALL.y, WALL.w, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(WALL.x, WALL.y + WALL.h - 4, WALL.w, 4);

  // plain RNN: no gates
  if (!env.reached('gates-intro')) {
    if (env.key === 'vanilla' || env.key === 'hook' || env.key === 'setup') {
      const a = env.key === 'vanilla' ? easeOut(clamp(env.phase('vanilla').local / 0.5)) : 0.85;
      ctx.save();
      ctx.globalAlpha *= a;
      rr(ctx, 540 - 190, 676, 380, 64, 14);
      ctx.fillStyle = 'rgba(5,8,13,0.85)';
      ctx.fill();
      ctx.strokeStyle = RED;
      ctx.lineWidth = 3;
      ctx.stroke();
      text(ctx, 'NO GATES', 540, 722, { size: 44, weight: 800, family: 'mono', color: RED, align: 'center' });
      ctx.restore();
    }
    return;
  }

  // LSTM gates
  const names = ['FORGET', 'INPUT', 'OUTPUT'];
  const colors = [AMBER, CYAN, GREEN];
  const vals = [st.op.forget, st.op.input, st.op.output];
  for (let i = 0; i < 3; i++) {
    drawGate(ctx, t, GATE_CX[i], names[i], vals[i], vals[i], colors[i], st.gatesP * st.oldA, (1 - st.gatesP) * -160);
  }
  // GRU gates slide in
  if (st.gruP > 0.01) {
    drawGate(ctx, t, 380, 'RESET', st.op.reset, st.op.reset, PINK, st.gruP, (1 - st.gruP) * 160);
    drawGate(ctx, t, 700, 'UPDATE', st.op.update, st.op.update, LIME, st.gruP, (1 - st.gruP) * 160);
  }
}

// ── river ──
function drawRiver(ctx, t, env, st) {
  const leftAt = (y) => lerp(150, 220, (y - RIVER_TOP) / (RIVER_BOT - RIVER_TOP));
  const rightAt = (y) => lerp(930, 860, (y - RIVER_TOP) / (RIVER_BOT - RIVER_TOP));
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(leftAt(RIVER_TOP), RIVER_TOP);
  ctx.lineTo(rightAt(RIVER_TOP), RIVER_TOP);
  ctx.lineTo(rightAt(RIVER_BOT), RIVER_BOT);
  ctx.lineTo(leftAt(RIVER_BOT), RIVER_BOT);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, RIVER_TOP, 0, RIVER_BOT);
  g.addColorStop(0, '#0E2C4E');
  g.addColorStop(1, '#081A30');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.clip();
  // flow streaks
  for (const f of FLOW) {
    const q = (f.y0 + t * f.sp * (0.25 + st.flow * 0.9)) % 1;
    const y = RIVER_TOP + q * (RIVER_BOT - RIVER_TOP);
    const x = lerp(leftAt(y) + 10, rightAt(y) - 10, f.u);
    ctx.strokeStyle = `rgba(127,196,255,${(0.15 + 0.5 * st.flow) * Math.sin(Math.PI * q)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 18 + 20 * st.flow);
    ctx.stroke();
  }
  ctx.restore();
  // banks
  ctx.fillStyle = '#0A0E16';
  ctx.beginPath();
  ctx.moveTo(0, RIVER_TOP);
  ctx.lineTo(leftAt(RIVER_TOP), RIVER_TOP);
  ctx.lineTo(leftAt(RIVER_BOT), RIVER_BOT);
  ctx.lineTo(0, RIVER_BOT);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W, RIVER_TOP);
  ctx.lineTo(rightAt(RIVER_TOP), RIVER_TOP);
  ctx.lineTo(rightAt(RIVER_BOT), RIVER_BOT);
  ctx.lineTo(W, RIVER_BOT);
  ctx.closePath();
  ctx.fill();
  // fade the river out before the HUD strip
  const fade = ctx.createLinearGradient(0, RIVER_BOT - 90, 0, RIVER_BOT + 30);
  fade.addColorStop(0, 'rgba(5,10,20,0)');
  fade.addColorStop(1, 'rgba(5,10,20,1)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, RIVER_BOT - 90, W, 120);
}

// ── cell-state gauge (right of the reservoir) ──
function drawGauge(ctx, env, st) {
  text(ctx, 'CELL STATE c', 1016, 156, { size: 36, weight: 700, family: 'mono', color: DIM, align: 'right' });
  rr(ctx, 924, 176, 92, 408, 12);
  ctx.fillStyle = 'rgba(5,10,18,0.8)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const bx = 946, bw = 56, by = 200, bh = 320;
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fillRect(bx, by, bw, bh);
  const fillH = bh * clamp(st.c / 1.2);
  const g = ctx.createLinearGradient(0, by + bh - fillH, 0, by + bh);
  g.addColorStop(0, CYAN);
  g.addColorStop(1, '#2E6FD9');
  ctx.fillStyle = g;
  ctx.fillRect(bx, by + bh - fillH, bw, fillH);
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 2;
  for (const m of [0.5, 1.0]) {
    const y = by + bh - bh * (m / 1.2);
    ctx.beginPath();
    ctx.moveTo(bx - 6, y);
    ctx.lineTo(bx + bw + 6, y);
    ctx.stroke();
  }
  text(ctx, st.c.toFixed(2), 974, 566, { size: 36, weight: 800, family: 'mono', color: AMBER, align: 'center' });
}

// ── era tag (top centre) ──
function drawEraTag(ctx, env) {
  let label = 'PLAIN RNN - NO GATES';
  let col = RED;
  if (env.reached('gru')) { label = 'GRU 2014 - 2 GATES'; col = LIME; }
  else if (env.reached('gates-intro')) { label = 'LSTM 1997 - 3 GATES'; col = CYAN; }
  const w = 36 * label.length * 0.62 + 48;
  rr(ctx, 500 - w / 2, 130, w, 58, 14);
  ctx.fillStyle = 'rgba(5,10,18,0.85)';
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  text(ctx, label, 500, 170, { size: 36, weight: 800, family: 'mono', color: col, align: 'center' });
}

// ── concat pipes: two inputs feeding every gate ──
function drawConcat(ctx, t, env) {
  const key = env.current.key;
  let a = 0;
  if (key === 'concat') a = easeOut(clamp(env.phase('concat').local / 0.5));
  else if (env.reached('forget')) a = clamp(1 - env.phase('forget').local / 0.5);
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= a;
  const pipes = [
    { y: 556, col: CYAN },
    { y: 592, col: AMBER },
  ];
  for (const p of pipes) {
    ctx.strokeStyle = p.col;
    ctx.lineWidth = 8;
    ctx.globalAlpha *= 1;
    ctx.beginPath();
    ctx.moveTo(64, p.y);
    ctx.lineTo(900, p.y);
    ctx.stroke();
    // drops into each gate
    for (const cx of GATE_CX) {
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx + (p.y === 556 ? -8 : 8), p.y);
      ctx.lineTo(cx + (p.y === 556 ? -8 : 8), OPEN.y);
      ctx.stroke();
      // pulses
      const path = [[64, p.y], [cx + (p.y === 556 ? -8 : 8), p.y], [cx + (p.y === 556 ? -8 : 8), OPEN.y]];
      for (let i = 0; i < 2; i++) {
        const q = (t * 0.5 + i * 0.5 + cx * 0.001) % 1;
        const [px, py] = pointAlong(path, q);
        ctx.fillStyle = p.col;
        ctx.beginPath();
        ctx.arc(px, py, 8, 0, 7);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

// ── candidate stream (input beat) and past-state stream (gru-reset) ──
function drawStreams(ctx, t, env, st) {
  const key = env.current.key;
  // candidate water pouring in during the input beat
  let ca = 0;
  if (key === 'input') ca = easeOut(clamp(env.phase('input').local / 0.6));
  else if (env.reached('additive')) ca = clamp(1 - env.phase('additive').local / 0.6);
  if (ca > 0.01) {
    ctx.save();
    ctx.globalAlpha *= ca;
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(64, 486);
    ctx.bezierCurveTo(260, 486, 420, 530, 540, 566);
    ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const q = (t * 0.6 + i / 5) % 1;
      const x = lerp(64, 540, q);
      const y = lerp(486, 566, q * q);
      ctx.fillStyle = AMBER;
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, 7);
      ctx.fill();
    }
    rr(ctx, 96, 412, 260, 56, 12);
    ctx.fillStyle = 'rgba(5,10,18,0.85)';
    ctx.fill();
    text(ctx, 'CANDIDATE', 226, 450, { size: 36, weight: 800, family: 'mono', color: AMBER, align: 'center' });
    ctx.restore();
  }
  // past-state stream scaled by the reset gate
  let ra = 0;
  if (key === 'gru-reset') ra = easeOut(clamp(env.phase('gru-reset').local / 0.6));
  else if (env.reached('gru-update')) ra = clamp(1 - env.phase('gru-update').local / 0.6);
  if (ra > 0.01) {
    ctx.save();
    ctx.globalAlpha *= ra;
    ctx.strokeStyle = PINK;
    ctx.lineWidth = 6 + 26 * st.op.reset;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(64, 500);
    ctx.bezierCurveTo(200, 500, 300, 560, 380, OPEN.y);
    ctx.stroke();
    rr(ctx, 96, 426, 300, 56, 12);
    ctx.fillStyle = 'rgba(5,10,18,0.85)';
    ctx.fill();
    text(ctx, 'PAST STATE', 246, 464, { size: 36, weight: 800, family: 'mono', color: PINK, align: 'center' });
    ctx.restore();
  }
}

// ── arithmetic board + gradient thread ──
function drawBoard(ctx, env) {
  const key = env.current.key;
  let a = 0;
  if (key === 'input') a = easeOut(clamp(env.phase('input').local / 0.5));
  else if (key === 'additive') a = 1;
  else if (env.reached('output')) a = clamp(1 - env.phase('output').local / 0.5);
  if (a > 0.01) {
    ctx.save();
    ctx.globalAlpha *= a;
    rr(ctx, 140, 210, 580, 196, 16);
    ctx.fillStyle = 'rgba(5,10,18,0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();
    const isInput = key === 'input';
    const local = isInput ? env.phase('input').local : 0;
    text(ctx, 'c = f × c + i × g', 170, 268, { size: 40, weight: 700, family: 'mono', color: INK });
    if (isInput) {
      text(ctx, 'c = 0.70 × 1.0 + 0.80 × 0.5', 170, 324, { size: 40, weight: 700, family: 'mono', color: INK, alpha: easeOut(clamp((local - 0.9) / 0.5)) });
      text(ctx, '= 1.10', 170, 380, { size: 44, weight: 800, family: 'mono', color: AMBER, alpha: easeOut(clamp((local - 1.6) / 0.5)) });
    } else if (key === 'additive') {
      text(ctx, 'add, do not multiply', 170, 324, { size: 40, weight: 800, family: 'mono', color: AMBER });
      text(ctx, 'the gradient path stays open', 170, 380, { size: 36, weight: 700, family: 'mono', color: CYAN });
    }
    ctx.restore();
  }
  // gradient thread along the crest during the additive beat
  let ta = 0;
  if (key === 'additive') ta = 1;
  else if (env.reached('output')) ta = clamp(1 - env.phase('output').local / 0.6);
  if (ta > 0.01) {
    const p = key === 'additive' ? easeOut(clamp((env.phase('additive').local - 0.3) / 1.6)) : 1;
    ctx.save();
    ctx.globalAlpha *= ta;
    glow(ctx, AMBER, 18, () => {
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(110, 575);
      ctx.lineTo(lerp(110, 900, p), 575);
      ctx.stroke();
    });
    for (let i = 0; i < 6; i++) {
      const x = 150 + i * 146;
      const na = clamp((p - i / 6) * 6);
      if (na <= 0) continue;
      ctx.fillStyle = AMBER;
      ctx.beginPath();
      ctx.arc(x, 575, 10 * na, 0, 7);
      ctx.fill();
    }
    rr(ctx, 540 - 260, 496, 520, 56, 12);
    ctx.fillStyle = 'rgba(5,10,18,0.85)';
    ctx.fill();
    text(ctx, 'GRADIENT PATH STAYS OPEN', 540, 534, { size: 36, weight: 800, family: 'mono', color: AMBER, align: 'center', alpha: p });
    ctx.restore();
  }
}

// ── HUD strip (y 1010..1150, always above the caption band) ──
function drawStrip(ctx, t, env, st) {
  const key = env.current.key;
  rr(ctx, 64, 1010, 952, 140, 18);
  ctx.fillStyle = 'rgba(8,12,20,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (key === 'concat') {
    // legend for the two input pipes
    ctx.fillStyle = CYAN;
    ctx.fillRect(96, 1044, 28, 28);
    text(ctx, 'CURRENT INPUT x', 140, 1070, { size: 40, weight: 700, family: 'mono', color: INK });
    ctx.fillStyle = AMBER;
    ctx.fillRect(96, 1096, 28, 28);
    text(ctx, 'PREV HIDDEN h', 140, 1122, { size: 40, weight: 700, family: 'mono', color: INK });
    text(ctx, 'both feed every gate', 984, 1096, { size: 36, weight: 700, family: 'mono', color: DIM, align: 'right' });
    return;
  }
  if (key === 'forget') {
    text(ctx, 'FORGET GATE f', 96, 1062, { size: 36, weight: 700, family: 'mono', color: DIM });
    text(ctx, st.op.forget.toFixed(2), 96, 1122, { size: 52, weight: 800, family: 'mono', color: AMBER });
    text(ctx, 'c = 1.0 × 0.70 = 0.70', 984, 1096, { size: 40, weight: 700, family: 'mono', color: INK, align: 'right' });
    return;
  }
  if (key === 'output') {
    text(ctx, 'h = o × tanh(c)', 96, 1066, { size: 40, weight: 700, family: 'mono', color: INK });
    text(ctx, '= 0.90 × 0.80 = 0.72', 96, 1126, { size: 44, weight: 800, family: 'mono', color: GREEN });
    return;
  }
  if (key === 'gru-reset') {
    text(ctx, 'RESET GATE r', 96, 1062, { size: 36, weight: 700, family: 'mono', color: DIM });
    text(ctx, st.op.reset.toFixed(2), 96, 1122, { size: 52, weight: 800, family: 'mono', color: PINK });
    text(ctx, 'scales the past contribution', 984, 1096, { size: 36, weight: 700, family: 'mono', color: INK, align: 'right' });
    return;
  }
  if (key === 'gru-update') {
    text(ctx, `UPDATE GATE z = ${st.op.update.toFixed(2)}`, 96, 1058, { size: 40, weight: 700, family: 'mono', color: INK });
    const bx = 96, bw = 888, by = 1082, bh = 44;
    const z = st.op.update;
    ctx.fillStyle = '#2E3A8C';
    ctx.fillRect(bx, by, bw * (1 - z), bh);
    ctx.fillStyle = AMBER;
    ctx.fillRect(bx + bw * (1 - z), by, bw * z, bh);
    text(ctx, 'OLD h', bx + 16, by + 32, { size: 36, weight: 800, family: 'mono', color: INK });
    text(ctx, 'CANDIDATE', bx + bw - 16, by + 32, { size: 36, weight: 800, family: 'mono', color: '#1A1405', align: 'right' });
    ctx.fillStyle = INK;
    ctx.fillRect(bx + bw * (1 - z) - 3, by - 8, 6, bh + 16);
    return;
  }
  if (key === 'fewer') {
    text(ctx, 'LSTM: 3 gates + cell state', 96, 1066, { size: 40, weight: 700, family: 'mono', color: CYAN });
    text(ctx, 'GRU: 2 gates, same river', 96, 1122, { size: 40, weight: 800, family: 'mono', color: LIME });
    return;
  }
  // default: hidden state + river flow
  text(ctx, 'HIDDEN STATE h', 96, 1058, { size: 36, weight: 700, family: 'mono', color: DIM });
  text(ctx, st.h.toFixed(2), 96, 1122, { size: 56, weight: 800, family: 'mono', color: GREEN });
  text(ctx, 'RIVER FLOW', 984, 1058, { size: 36, weight: 700, family: 'mono', color: DIM, align: 'right' });
  rr(ctx, 624, 1092, 360, 26, 13);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fill();
  if (st.flow > 0.01) {
    rr(ctx, 624, 1092, Math.max(26, 360 * st.flow), 26, 13);
    ctx.fillStyle = WATER_HI;
    ctx.fill();
  }
}

// ── lock slate ──
function drawLock(ctx, env) {
  if (env.key !== 'lock') return;
  const local = env.phase('lock').local;
  ctx.save();
  ctx.globalAlpha *= easeOut(clamp(local / 0.6));
  ctx.fillStyle = 'rgba(5,10,20,0.62)';
  ctx.fillRect(RES.x, RES.y, RES.w, RES.h);
  ctx.restore();
  bigType(ctx, 'THE MEMORY HOLDS', 540, 400, {
    size: 88, weight: 800, p: clamp((local - 0.15) / 0.7), glowColor: CYAN, glowBlur: 30, color: INK,
  });
  text(ctx, '3 GATES OR 2 - THE WATER STAYS', 540, 472, {
    size: 40, weight: 700, family: 'mono', color: DIM, align: 'center', alpha: easeOut(clamp((local - 0.8) / 0.5)),
  });
}

export default defineVideo({
  id: 123,
  backdrop: false,
  draw(ctx, t, env) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#070D1A');
    g.addColorStop(0.5, BG);
    g.addColorStop(1, '#03060C');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const st = simState(env);

    // lightning flash during the hook
    if (env.key === 'hook') {
      const local = env.phase('hook').local;
      const fl = Math.max(0, 1 - Math.abs(local - 1.15) / 0.18);
      if (fl > 0) {
        ctx.fillStyle = `rgba(180,210,255,${0.10 * fl})`;
        ctx.fillRect(0, 0, W, H);
      }
    }

    drawReservoir(ctx, t, env, st);
    drawRiver(ctx, t, env, st);
    drawWall(ctx, t, env, st);
    drawConcat(ctx, t, env);
    drawStreams(ctx, t, env, st);
    drawBoard(ctx, env);
    drawGauge(ctx, env, st);
    drawEraTag(ctx, env);
    drawStrip(ctx, t, env, st);
    drawLock(ctx, env);

    vignette(ctx, 0.55);
    grain(ctx, t, 0.03);
  },
});
