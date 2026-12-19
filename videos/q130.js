// Q130 · "One Pixel Cannot Tell" — format: chameleon-pixel.
// A dreamy macro nature-doc. A stylized chameleon walks a branch; its skin spots keep
// their colors as it moves (brightness constancy, with ghost trails). The optical-flow
// constraint appears as colored type. A soft circular aperture closes onto one spot:
// inside, the local patch is a straight two-tone edge and a fan of motion arrows all
// fit (the aperture problem). A window of neighbors then resolves a single flow arrow.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, rng, rr, text, measureText,
  vignette, grain, glow, camera, withAlpha,
} from '../lib/kit.js';

const MONO = "'JetBrains Mono', ui-monospace, Menlo, monospace";
const INK = '#F2EEDF';
const DIM = '#9A8F76';
const LIME = '#C6FF3D';
const SKY = '#5CD6FF';
const AMBER = '#FFC23D';
const CORAL = '#FF7A45';

// ── world layout ──
const branchY = (x) => 760 + 40 * Math.sin(x / 300);
const bodyX = (t) => 480 + Math.sin(t * 0.32) * 70;
const bodyY = (t) => branchY(bodyX(t)) - 95;
const SPOT_LOCAL = [[-90, -30], [-40, 25], [10, -35], [60, 20], [100, -15], [-10, 45], [45, -55]];
const SPOT_COLS = [AMBER, CORAL, SKY, LIME, '#FF7AD9', '#F5EADF', '#B983FF'];
const TARGET = 2; // the sky-blue spot the aperture closes on
const spotPos = (t) => [bodyX(t) + SPOT_LOCAL[TARGET][0], bodyY(t) + SPOT_LOCAL[TARGET][1]];
const EDGE_ANG = -0.35; // the local edge direction inside the aperture

// bokeh (deterministic)
const BOKEH = (() => {
  const r = rng(21);
  const cols = ['#7A8A3A', '#8A6A3A', '#4A5A2A', '#9A7A4A', '#5A6A3A'];
  return Array.from({ length: 16 }, () => ({
    x: r() * W, y: 120 + r() * 900, r: 40 + r() * 90,
    col: cols[Math.floor(r() * cols.length)], a: 0.08 + r() * 0.09, ph: r() * 6.28,
  }));
})();
// bark dashes
const BARK = (() => {
  const r = rng(33);
  return Array.from({ length: 40 }, () => ({ x: r() * W, off: (r() - 0.5) * 30, len: 10 + r() * 26, a: 0.10 + r() * 0.12 }));
})();

// ── timing state ──
function state(env, t) {
  const apP = env.phase('aperture').p;
  const fixP = env.phase('fix').p;
  let apR = 0, maskA = 0;
  if (env.reached('aperture') && !env.reached('fix')) {
    apR = lerp(300, 92, easeInOut(clamp(apP * 1.3)));
    maskA = easeOut(clamp(apP * 2));
  } else if (env.reached('fix')) {
    apR = lerp(92, 340, easeInOut(clamp(fixP * 1.2)));
    maskA = 1 - easeInOut(clamp(fixP * 1.5));
  }
  const constA = easeOut(clamp(env.phase('constancy').p * 1.6)) * (1 - easeInOut(clamp(env.phase('equation').p * 1.5)));
  const eqA = easeOut(clamp(env.phase('equation').p * 2)) * (1 - easeInOut(clamp(env.phase('fix').p * 1.5)));
  const fanA = easeOut(clamp(env.phase('ambiguous').p * 1.5)) * (1 - easeInOut(clamp(env.phase('fix').p * 2)));
  const chipA = easeOut(clamp(env.phase('one-eq').p * 2)) * (1 - easeInOut(clamp(env.phase('fix').p * 1.5)));
  const winA = easeOut(clamp(env.phase('fix').p * 1.5)) * (1 - easeInOut(clamp(env.phase('lock').p * 2)));
  const dataA = easeOut(clamp(env.phase('datasets').p * 2)) * (1 - easeInOut(clamp(env.phase('lock').p * 2)));
  return { apR, maskA, constA, eqA, fanA, chipA, winA, dataA };
}

// ── camera (tracks the spot during the aperture beats) ──
function camTarget(env, t) {
  const k = env.current.key;
  if (k === 'aperture' || k === 'ambiguous' || k === 'one-eq') {
    const [sx, sy] = spotPos(t);
    return { x: sx, y: sy, z: 1.3 };
  }
  if (k === 'equation') return { x: 540, y: 620, z: 1.05 };
  return { x: 540, y: 640, z: 1.0 };
}
function camAt(env, t) {
  const i = env.beatIndex;
  const cur = camTarget(env, t);
  const prevEnv = i > 0 ? { ...env, current: env.beats[i - 1] } : env;
  const prev = i > 0 ? camTarget(prevEnv, t) : cur;
  const k = easeInOut(clamp(env.phase(env.current.key).local / 0.7));
  return { x: lerp(prev.x, cur.x, k), y: lerp(prev.y, cur.y, k), z: lerp(prev.z, cur.z, k) };
}

// ── background: bokeh + branch ──
function drawBackground(ctx, t) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1C2416');
  bg.addColorStop(0.45, '#2A2417');
  bg.addColorStop(0.75, '#171208');
  bg.addColorStop(1, '#0C0A06');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  for (const b of BOKEH) {
    const x = b.x + Math.sin(t * 0.1 + b.ph) * 30;
    const y = b.y + Math.cos(t * 0.08 + b.ph) * 20;
    const g = ctx.createRadialGradient(x, y, b.r * 0.2, x, y, b.r);
    g.addColorStop(0, withAlpha(b.col, b.a));
    g.addColorStop(0.7, withAlpha(b.col, b.a * 0.5));
    g.addColorStop(1, withAlpha(b.col, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, b.r, 0, 7);
    ctx.fill();
  }
  // branch
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3E2C1A';
  ctx.lineWidth = 46;
  ctx.beginPath();
  for (let x = -60; x <= W + 60; x += 20) {
    const y = branchY(x);
    if (x === -60) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = '#6B4E30';
  ctx.lineWidth = 13;
  ctx.beginPath();
  for (let x = -60; x <= W + 60; x += 20) {
    const y = branchY(x) - 13;
    if (x === -60) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = '#8A6A44';
  ctx.lineWidth = 3;
  for (const b of BARK) {
    const y = branchY(b.x) + b.off;
    ctx.globalAlpha = b.a;
    ctx.beginPath();
    ctx.moveTo(b.x, y);
    ctx.lineTo(b.x + b.len, y + 3);
    ctx.stroke();
  }
  ctx.restore();
}

// ── the chameleon ──
function drawChameleon(ctx, t, env, st) {
  const bx = bodyX(t), by = bodyY(t);
  const GREEN_D = '#2E4A28', GREEN_M = '#4A6B3A', GREEN_L = '#6A8A4A';

  // tail: a spiral of shrinking circles
  ctx.save();
  for (let i = 0; i <= 44; i++) {
    const a = (i / 44) * Math.PI * 3.4;
    const r = 66 * (1 - i / 50);
    const x = bx - 148 - Math.cos(a) * r * 0.9;
    const y = by + 26 + Math.sin(a) * r * 0.75;
    ctx.fillStyle = i % 2 ? GREEN_M : GREEN_D;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(3, 15 * (1 - i / 48)), 0, 7);
    ctx.fill();
  }
  ctx.restore();

  // legs gripping the branch
  ctx.save();
  ctx.strokeStyle = GREEN_D;
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  for (const [lx, dir] of [[bx + 85, 1], [bx - 55, -1]]) {
    const gy = branchY(lx + dir * 14) - 6;
    ctx.beginPath();
    ctx.moveTo(lx, by + 55);
    ctx.quadraticCurveTo(lx + dir * 30, by + 95, lx + dir * 14, gy);
    ctx.stroke();
    ctx.fillStyle = GREEN_D;
    ctx.beginPath();
    ctx.arc(lx + dir * 14, gy, 11, 0, 7);
    ctx.fill();
  }
  ctx.restore();

  // body
  const g = ctx.createLinearGradient(bx, by - 90, bx, by + 90);
  g.addColorStop(0, GREEN_L);
  g.addColorStop(0.55, GREEN_M);
  g.addColorStop(1, GREEN_D);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(bx, by, 150, 88, -0.06, 0, 7);
  ctx.fill();
  // belly highlight
  ctx.fillStyle = withAlpha('#A8C87A', 0.25);
  ctx.beginPath();
  ctx.ellipse(bx + 10, by + 40, 110, 34, -0.05, 0, 7);
  ctx.fill();

  // head + casque
  ctx.fillStyle = GREEN_M;
  ctx.beginPath();
  ctx.arc(bx + 138, by - 38, 52, 0, 7);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(bx + 92, by - 78);
  ctx.quadraticCurveTo(bx + 140, by - 128, bx + 192, by - 66);
  ctx.quadraticCurveTo(bx + 150, by - 84, bx + 92, by - 78);
  ctx.fill();
  // eye
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.arc(bx + 152, by - 52, 21, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#1A1408';
  ctx.beginPath();
  ctx.arc(bx + 152, by - 52, 12, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#FFF8E0';
  ctx.beginPath();
  ctx.arc(bx + 147, by - 57, 4, 0, 7);
  ctx.fill();
  // mouth
  ctx.strokeStyle = GREEN_D;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bx + 178, by - 18);
  ctx.quadraticCurveTo(bx + 158, by - 6, bx + 132, by - 12);
  ctx.stroke();

  // ghost trails of three spots (same color, earlier positions)
  if (st.constA > 0.01) {
    for (const gi of [0, 2, 4]) {
      for (const [dt, a] of [[0.9, 0.10], [0.45, 0.2]]) {
        const gx = bodyX(t - dt) + SPOT_LOCAL[gi][0];
        const gy = bodyY(t - dt) + SPOT_LOCAL[gi][1];
        ctx.fillStyle = withAlpha(SPOT_COLS[gi], a * st.constA);
        ctx.beginPath();
        ctx.arc(gx, gy, 13, 0, 7);
        ctx.fill();
      }
    }
  }

  // spots (colors never change as the body moves)
  for (let i = 0; i < SPOT_LOCAL.length; i++) {
    const x = bx + SPOT_LOCAL[i][0], y = by + SPOT_LOCAL[i][1];
    ctx.fillStyle = withAlpha('#1A2412', 0.35);
    ctx.beginPath();
    ctx.arc(x + 2, y + 3, 14, 0, 7);
    ctx.fill();
    ctx.fillStyle = SPOT_COLS[i];
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, 7);
    ctx.fill();
  }

  // constancy beat: rings + color chips above three spots
  if (st.constA > 0.01) {
    for (const [n, gi] of [[0, 0], [1, 2], [2, 4]]) {
      const x = bx + SPOT_LOCAL[gi][0], y = by + SPOT_LOCAL[gi][1];
      const p = easeOut(clamp(st.constA * 1.4 - n * 0.15));
      ctx.save();
      ctx.globalAlpha *= p;
      ctx.strokeStyle = withAlpha(SPOT_COLS[gi], 0.9);
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.arc(x, y, 24 + Math.sin(t * 3 + n) * 3, 0, 7);
      ctx.stroke();
      ctx.setLineDash([]);
      // chip floating above, tethered to the spot
      const cy = y - 96 - n * 14;
      ctx.strokeStyle = withAlpha(SPOT_COLS[gi], 0.4);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y - 26);
      ctx.lineTo(x, cy + 18);
      ctx.stroke();
      rr(ctx, x - 26, cy - 16, 52, 34, 9);
      ctx.fillStyle = SPOT_COLS[gi];
      ctx.fill();
      ctx.strokeStyle = withAlpha('#FFF8E0', 0.8);
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }
  }
}

// ── aperture mask + magnified patch + arrow fan ──
function drawAperture(ctx, t, env, st) {
  if (st.maskA <= 0.01 || st.apR <= 1) return;
  const [sx, sy] = spotPos(t);
  // soft dark mask everywhere except the hole
  const g = ctx.createRadialGradient(sx, sy, st.apR * 0.9, sx, sy, st.apR * 1.12);
  g.addColorStop(0, 'rgba(6,8,4,0)');
  g.addColorStop(1, `rgba(6,8,4,${0.9 * st.maskA})`);
  ctx.fillStyle = g;
  ctx.fillRect(-600, -600, W + 1200, H + 1200);

  // magnified patch inside the hole: a straight two-tone edge through the spot
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, st.apR, 0, 7);
  ctx.clip();
  ctx.translate(sx, sy);
  ctx.rotate(EDGE_ANG);
  const Z = 3.0;
  ctx.scale(Z, Z);
  ctx.fillStyle = '#3A5A2E';
  ctx.fillRect(-200, -200, 400, 200);       // upper tone
  ctx.fillStyle = '#5E7A3E';
  ctx.fillRect(-200, 0, 400, 200);          // lower tone
  // scale texture
  ctx.strokeStyle = 'rgba(20,30,14,0.35)';
  ctx.lineWidth = 1.6;
  for (let i = -6; i <= 6; i++) {
    ctx.beginPath();
    ctx.arc(i * 14, (i % 2) * 8, 9, 0, Math.PI);
    ctx.stroke();
  }
  // the spot itself, dead centre on the edge
  ctx.fillStyle = SPOT_COLS[TARGET];
  ctx.beginPath();
  ctx.arc(0, 0, 5.5, 0, 7);
  ctx.fill();
  ctx.restore();

  // aperture ring
  ctx.save();
  ctx.strokeStyle = withAlpha('#FFF8E0', 0.55 * st.maskA);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sx, sy, st.apR, 0, 7);
  ctx.stroke();
  ctx.restore();

  // the ambiguous fan: every arrow along the edge fits
  if (st.fanA > 0.01) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, st.apR - 6, 0, 7);
    ctx.clip();
    for (let i = 0; i < 5; i++) {
      const p = easeOut(clamp(st.fanA * 1.6 - i * 0.12));
      if (p <= 0.01) continue;
      const ang = EDGE_ANG + (i - 2) * 0.38 + Math.sin(t * 1.4 + i) * 0.05;
      const len = 62 * p;
      const ex = sx + Math.cos(ang) * len, ey = sy + Math.sin(ang) * len;
      ctx.strokeStyle = withAlpha('#FFF8E0', 0.85);
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(ang) * 14, sy + Math.sin(ang) * 14);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - Math.cos(ang + s * 0.45) * 13, ey - Math.sin(ang + s * 0.45) * 13);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

// ── the resolving window (fix beat) ──
function drawWindow(ctx, t, env, st) {
  if (st.winA <= 0.01) return;
  const [sx, sy] = spotPos(t);
  const half = 150;
  ctx.save();
  ctx.globalAlpha *= st.winA;
  // corner ticks
  ctx.strokeStyle = withAlpha('#FFF8E0', 0.85);
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const [cx, cy, dx, dy] of [[-1, -1, 1, 1], [1, -1, -1, 1], [-1, 1, 1, -1], [1, 1, -1, -1]]) {
    const x = sx + cx * half, y = sy + cy * half;
    ctx.beginPath();
    ctx.moveTo(x + dx * 34, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy * 34);
    ctx.stroke();
  }
  // neighbor edges at different angles
  ctx.strokeStyle = withAlpha(LIME, 0.5);
  ctx.lineWidth = 3;
  for (const [ox, oy, ang] of [[-70, -60, 0.5], [60, -70, -0.9], [-60, 70, 0.15]]) {
    ctx.beginPath();
    ctx.moveTo(sx + ox - Math.cos(ang) * 30, sy + oy - Math.sin(ang) * 30);
    ctx.lineTo(sx + ox + Math.cos(ang) * 30, sy + oy + Math.sin(ang) * 30);
    ctx.stroke();
  }
  // one confident flow arrow
  const p = easeOut(clamp(st.winA * 1.5));
  const ang = -0.5;
  const len = 120 * p;
  glow(ctx, LIME, 14, () => {
    ctx.strokeStyle = LIME;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    ctx.stroke();
  });
  const ex = sx + Math.cos(ang) * len, ey = sy + Math.sin(ang) * len;
  ctx.fillStyle = LIME;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - Math.cos(ang + s * 0.42) * 20, ey - Math.sin(ang + s * 0.42) * 20);
    ctx.lineTo(ex - Math.cos(ang) * 6, ey - Math.sin(ang) * 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// ── HUD ──
function drawHUD(ctx, t, env, st) {
  text(ctx, 'FIELD NOTES · OPTICAL FLOW', 90, 196, { size: 36, family: 'mono', weight: 700, color: DIM, letterSpacing: 2 });
  const cA = easeOut(clamp(env.phase('constancy').p * 1.5));
  text(ctx, 'brightness constancy', 90, 248, { size: 36, family: 'mono', weight: 700, color: LIME, alpha: cA });

  // the constraint, as colored type
  if (st.eqA > 0.01) {
    const chunks = [['Ix u', SKY], [' + ', DIM], ['Iy v', LIME], [' + ', DIM], ['It', AMBER], [' = 0', INK]];
    const size = 56;
    const widths = chunks.map(([s]) => measureText(ctx, s, { size, weight: 800, family: 'mono' }));
    const total = widths.reduce((a, b) => a + b, 0);
    let x = W / 2 - total / 2;
    ctx.save();
    ctx.globalAlpha *= st.eqA;
    chunks.forEach(([s, col], i) => {
      text(ctx, s, x, 330, { size, family: 'mono', weight: 800, color: col });
      x += widths[i];
    });
    ctx.restore();
  }

  // one equation / two unknowns chips
  if (st.chipA > 0.01) {
    ctx.save();
    ctx.globalAlpha *= st.chipA;
    const chip = (label, col, y, p) => {
      const w = measureText(ctx, label, { size: 40, weight: 800, family: 'mono' }) + 44;
      ctx.save();
      ctx.globalAlpha *= p;
      rr(ctx, W / 2 - w / 2, y - 34, w, 56, 14);
      ctx.fillStyle = 'rgba(10,12,6,0.85)';
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.stroke();
      text(ctx, label, W / 2, y + 6, { size: 40, family: 'mono', weight: 800, color: col, align: 'center' });
      ctx.restore();
    };
    chip('1 equation', INK, 420, easeOut(clamp(st.chipA * 1.6)));
    chip('2 unknowns · u and v', AMBER, 492, easeOut(clamp(st.chipA * 1.6 - 0.3)));
    ctx.restore();
  }

  // dataset photo icons
  if (st.dataA > 0.01) {
    ctx.save();
    ctx.globalAlpha *= st.dataA;
    for (let i = 0; i < 3; i++) {
      const x = 150 + i * 140, y = 985;
      rr(ctx, x, y - 34, 96, 68, 10);
      ctx.fillStyle = 'rgba(242,238,223,0.08)';
      ctx.fill();
      ctx.strokeStyle = withAlpha('#F2EEDF', 0.6);
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // little mountain + sun inside
      ctx.fillStyle = withAlpha(LIME, 0.5);
      ctx.beginPath();
      ctx.moveTo(x + 14, y + 22);
      ctx.lineTo(x + 40, y - 12);
      ctx.lineTo(x + 60, y + 8);
      ctx.lineTo(x + 74, y - 4);
      ctx.lineTo(x + 84, y + 22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = withAlpha(AMBER, 0.7);
      ctx.beginPath();
      ctx.arc(x + 74, y - 18, 7, 0, 7);
      ctx.fill();
    }
    ctx.restore();
  }

  // status line
  let status = 'one spot · one pixel · good luck';
  if (env.is('constancy')) status = 'same color · new position';
  else if (env.is('equation')) status = 'the optical flow constraint · one equation';
  else if (env.is('aperture')) status = 'the aperture · a tiny hole on one spot';
  else if (env.is('ambiguous')) status = 'any motion along the edge fits';
  else if (env.is('one-eq')) status = 'one equation · two unknowns';
  else if (env.is('fix')) status = 'a window of neighbors resolves the flow';
  else if (env.reached('datasets')) status = 'Middlebury · KITTI · Sintel';
  if (!env.is('lock')) {
    rr(ctx, 66, 1038, 948, 68, 16);
    ctx.fillStyle = 'rgba(8,8,4,0.88)';
    ctx.fill();
    text(ctx, status, 90, 1082, { size: 36, family: 'mono', weight: 700, color: DIM });
  }

  if (env.is('lock')) {
    const p = easeOut(clamp(env.phase('lock').p * 2));
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.fillStyle = 'rgba(8,8,4,0.6)';
    ctx.fillRect(0, 100, W, 1050);
    text(ctx, 'one pixel is not enough', W / 2, 1052, { size: 52, family: 'mono', weight: 700, color: INK, align: 'center' });
    glow(ctx, LIME, 26, () => {
      text(ctx, 'ask its neighbors', W / 2, 1122, { size: 64, family: 'mono', weight: 800, color: LIME, align: 'center' });
    });
    ctx.restore();
  }
}

export default defineVideo({
  id: 130,
  backdrop: false,
  draw(ctx, t, env) {
    const st = state(env, t);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 100, W, 1050);
    ctx.clip();
    const c = camAt(env, t);
    ctx.save();
    camera(ctx, { zoom: c.z, x: c.x, y: c.y, t });
    drawBackground(ctx, t);
    drawChameleon(ctx, t, env, st);
    drawAperture(ctx, t, env, st);
    drawWindow(ctx, t, env, st);
    ctx.restore();
    drawHUD(ctx, t, env, st);
    ctx.restore();

    vignette(ctx, 0.5);
    grain(ctx, t, 0.04);
  },
});
