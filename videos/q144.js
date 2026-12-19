// Q144 · "The Fourth Coordinate" — homogeneous-coords.
// A dark void where every element is a glass tube that ignites segment by segment.
// The 2D world lives on a plane that rises to w=1 when the fourth coordinate is added;
// translation really shears that plane while the w=0 direction arrows stay put, and the
// Rodrigues construction really computes v_rot = v cosθ + (k×v) sinθ + k(k·v)(1-cosθ).
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut,
  text, rr, withAlpha, mix, vignette, grain, bigType, drawCross,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const MONO = "'JetBrains Mono', Menlo, Consolas, monospace";
const DISP = "'Bricolage Grotesque', 'Inter', system-ui, sans-serif";

const CYAN = '#35E0FF';
const MAG = '#FF4FD8';
const AMBER = '#FFC23D';
const WHITE = '#EAF6FF';
const VIOLET = '#B983FF';
const GREEN = '#3DFFA2';
const RED = '#FF4D6A';
const DIM = '#8A93A6';

// ── vector helpers ──
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ── camera ──
function makeCam(yaw, pitch, dist, ty, cy0) {
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cam = [dist * cp * Math.sin(yaw), ty + dist * sp, dist * cp * Math.cos(yaw)];
  const target = [0, ty, 0];
  const fwd = norm(sub(target, cam));
  const right = norm(cross(fwd, [0, 1, 0]));
  const up = cross(right, fwd);
  const fov = 1060;
  return {
    project(p) {
      const d = sub(p, cam);
      const z = dot(d, fwd);
      if (z < 0.15) return null;
      const s = fov / z;
      return { x: 540 + dot(d, right) * s, y: cy0 - dot(d, up) * s, s, z };
    },
  };
}

// ── tube with ignition front ──
function tube(ctx, cam, a, b, color, p, o = {}) {
  const { width = 3, alpha = 1, glow = 0, dash = null, spark = true } = o;
  if (alpha <= 0.01 || p <= 0) return;
  const pa = cam.project(a), pb = cam.project(b);
  if (!pa || !pb) return;
  const q = clamp(p);
  const ex = lerp(pa.x, pb.x, q), ey = lerp(pa.y, pb.y, q);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.lineCap = 'round';
  if (q < 1) {
    ctx.strokeStyle = withAlpha(color, 0.12);
    ctx.lineWidth = Math.max(1.5, width * 0.55);
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(pb.x, pb.y); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (glow > 0) { ctx.shadowColor = color; ctx.shadowBlur = glow; }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;
  if (spark && q < 1) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(ex, ey, width * 1.1 + 2, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function glowDot(ctx, cam, p, color, r, alpha = 1, glow = 14) {
  const pp = cam.project(p);
  if (!pp || alpha <= 0.01) return null;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.shadowColor = color;
  ctx.shadowBlur = glow;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(pp.x, pp.y, r, 0, TAU); ctx.fill();
  ctx.restore();
  return pp;
}

function tag(ctx, str, x, y, o = {}) {
  const { size = 36, color = WHITE, align = 'center', alpha = 1, edge = null, family = MONO } = o;
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = `700 ${size}px ${family}`;
  const w = ctx.measureText(str).width + 26;
  const h = size + 20;
  const bx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  rr(ctx, bx, y - h + 8, w, h, 10);
  ctx.fillStyle = 'rgba(5,8,14,0.85)';
  ctx.fill();
  if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke(); }
  text(ctx, str, align === 'center' ? x : align === 'right' ? x - 13 : x + 13, y - 6, { size, family, weight: 700, color, align });
  ctx.restore();
}

function tagAt(ctx, cam, pos, str, color, alpha, dx = 0, dy = -34) {
  const pp = cam.project(pos);
  if (!pp) return;
  const x = clamp(pp.x + dx, 160, 920);
  const y = clamp(pp.y + dy, 150, 1130);
  tag(ctx, str, x, y, { color, alpha, edge: withAlpha(color, 0.45) });
}

function matrixGrid(ctx, x, y, values, cell, o = {}) {
  const { alpha = 1, color = CYAN, label = null, staggerP = 1, valueColor = WHITE } = o;
  if (alpha <= 0.01) return;
  const rows = values.length, cols = values[0].length;
  if (label) text(ctx, label, x + (cols * cell) / 2, y - 14, { size: 36, family: MONO, weight: 700, color, align: 'center', alpha });
  values.forEach((row, r) => row.forEach((v, c) => {
    const i = r * cols + c;
    const p = clamp(staggerP * 1.7 - i * 0.13);
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha *= alpha * p;
    rr(ctx, x + c * cell + 3, y + r * cell + 3, cell - 6, cell - 6, 8);
    ctx.fillStyle = 'rgba(8,14,20,0.92)';
    ctx.fill();
    ctx.strokeStyle = withAlpha(color, 0.55);
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, v, x + c * cell + cell / 2, y + r * cell + cell / 2 + 12, { size: 36, family: MONO, weight: 700, color: valueColor, align: 'center' });
    ctx.restore();
  }));
}

// ── world data ──
const DOTS = [[-1.1, 0.5], [0.7, -0.8], [1.2, 0.7], [-0.4, -1.2], [0.1, 1.3]]; // (x, z) on the points plane
const ARROWS = [
  { p: [-1.3, -0.4], d: [0.9, 0.25] },
  { p: [0.4, 1.0], d: [-0.35, 0.8] },
  { p: [1.1, -1.1], d: [0.15, -0.9] },
];
const K = norm([0.45, 1, 0.35]);   // rodrigues axis (unit)
const V = [1.2, 0.1, -0.6];         // rodrigues vector
const KV = dot(K, V);
const C0 = mul(K, KV);              // circle center
const VP = sub(V, C0);              // perpendicular component
const RAD = Math.hypot(VP[0], VP[1], VP[2]);
const E1 = norm(VP);
const E2 = cross(K, E1);
const circlePt = (phi) => add(C0, add(mul(E1, RAD * Math.cos(phi)), mul(E2, RAD * Math.sin(phi))));

// ── state ──
function state(env, t) {
  const ph = (k) => env.phase(k);
  const k = env.key;
  const lift = easeInOut(clamp(ph('add-w').p * 1.3));
  const hold = env.reached('holdouts') ? 1 - easeInOut(clamp(ph('add-w').p * 2.2)) : 0;
  const ss = 1 + 0.26 * hold * easeOut(clamp(ph('holdouts').p * 2));
  const sh = 0.36 * hold * easeOut(clamp(ph('holdouts').p * 2));
  const slideBack = env.reached('holdouts') ? 1 - easeOut(clamp(ph('holdouts').p * 2.5)) : 1;
  const slide = env.reached('not-linear') ? 0.85 * easeInOut(clamp(ph('not-linear').p * 1.6)) * slideBack : 0;
  const tBack = env.reached('ray-scale') ? 1 - easeInOut(clamp(ph('ray-scale').p * 2.5)) : 1;
  const te = env.reached('translate-shear') ? easeInOut(clamp(ph('translate-shear').p * 1.4)) * tBack : 0;
  const tx = slide + 0.8 * te, tz = 0.3 * te;
  const rBack = env.reached('rot-3d') ? 1 - easeInOut(clamp(ph('rot-3d').p * 2.5)) : 1;
  let th2 = 0;
  if (env.reached('rot-2d')) {
    th2 = 1.05 * easeInOut(clamp(ph('rot-2d').p * 1.3));
    if (k === 'rot-2d-worked') th2 = 1.05 + 0.4 * Math.sin(ph('rot-2d-worked').local * 0.9);
    th2 *= rBack;
  }
  // rays visibility
  let rayA = 0;
  if (env.reached('read-back') && !env.reached('rot-2d')) {
    if (env.is('translate-shear')) rayA = 1 - clamp(ph('translate-shear').p * 2.5);
    else if (env.is('ray-scale')) rayA = clamp(ph('ray-scale').p * 3);
    else rayA = 1;
  }
  // rodrigues
  const rodA = env.reached('rodrigues-setup') ? easeOut(clamp(ph('rodrigues-setup').p * 2)) : 0;
  let theta = 0;
  if (k === 'rodrigues-formula') theta = 2.3 * easeInOut(clamp(ph('rodrigues-formula').p * 1.1));
  else if (k === 'rodrigues-check') theta = Math.PI * easeInOut(clamp(ph('rodrigues-check').p * 1.05));
  else if (env.reached('rodrigues-check')) theta = Math.PI;
  else if (env.reached('rodrigues-formula')) theta = 2.3;
  if (k === 'recap') theta = lerp(Math.PI, 1.9, easeOut(clamp(ph('recap').p * 2)));
  const t1 = easeOut(clamp(env.cue('rodrigues-formula', 'cos') / 0.45));
  const t2 = easeOut(clamp(env.cue('rodrigues-formula', 'cross') / 0.45));
  const t3 = easeOut(clamp(env.cue('rodrigues-formula', 'times') / 0.45));
  const rodTerms = env.reached('rodrigues-check') || k === 'recap' ? [1, 1, 1] : [t1, t2, t3];
  // camera
  const rodCam = rodA;
  const yaw = 0.38 + 0.18 * Math.sin(t * 0.07) + 0.38 * rodCam;
  const pitch = 0.38 - 0.06 * rodCam;
  const dist = 4.2 - 0.35 * rodCam;
  const ty = 0.6 + 0.18 * rodCam;
  const cy0 = 600 + 20 * rodCam;
  const planeAlpha = 1 - 0.8 * rodA * (k === 'recap' ? 1 - easeOut(clamp(ph('recap').p * 2)) : 1);
  return { k, lift, ss, sh, tx, tz, th2, rayA, rodA, theta, rodTerms, yaw, pitch, dist, ty, cy0, planeAlpha };
}

// points-plane transform (scale/shear, translation, rotation about w axis)
function planeXform(st, x, z, y, withTrans = true) {
  let xx = x * st.ss + z * st.sh;
  let zz = z * st.ss;
  if (withTrans) { xx += st.tx; zz += st.tz; }
  const c = Math.cos(st.th2), s = Math.sin(st.th2);
  return [xx * c - zz * s, y, xx * s + zz * c];
}

// ── main ──
export default defineVideo({
  id: 144,
  backdrop: false,
  draw(ctx, t, env) {
    const st = state(env, t);
    const k = st.k;
    const cam = makeCam(st.yaw, st.pitch, st.dist, st.ty, st.cy0);
    const ph = (key) => env.phase(key);

    // background
    const bg = ctx.createRadialGradient(540, 620, 80, 540, 620, 1100);
    bg.addColorStop(0, '#0A0E1A');
    bg.addColorStop(1, '#04060C');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const planeCol = mix(MAG, CYAN, st.lift);
    const hookP = (i) => clamp(ph('hook').p * 2.4 - i * 0.06);

    // ── floor grid (w = 0, directions) ──
    if (st.lift > 0.01) {
      for (let i = 0; i <= 8; i++) {
        const v = -1.6 + i * 0.4;
        const p = clamp(ph('add-w').p * 2 - i * 0.05);
        tube(ctx, cam, [v, 0, -1.6], [v, 0, 1.6], MAG, p, { width: 2, alpha: 0.4 * st.lift });
        tube(ctx, cam, [-1.6, 0, v], [1.6, 0, v], MAG, p, { width: 2, alpha: 0.4 * st.lift });
      }
    }

    // ── points plane grid (rises to w = 1) ──
    for (let i = 0; i <= 8; i++) {
      const v = -1.6 + i * 0.4;
      const p = hookP(i);
      const a = planeXform(st, v, -1.6, st.lift), b = planeXform(st, v, 1.6, st.lift);
      const c2 = planeXform(st, -1.6, v, st.lift), d2 = planeXform(st, 1.6, v, st.lift);
      tube(ctx, cam, a, b, planeCol, p, { width: 2.5, alpha: 0.55 * st.planeAlpha });
      tube(ctx, cam, c2, d2, planeCol, p, { width: 2.5, alpha: 0.55 * st.planeAlpha });
    }

    // ── w axis ──
    const axisA = st.planeAlpha * (1 - st.rodA);
    tube(ctx, cam, [0, 0, 0], [0, 1.55, 0], WHITE, ph('add-w').p, { width: 5, glow: 12 * (1 - st.rodA), alpha: axisA });
    if (st.lift > 0.3 && axisA > 0.05) tagAt(ctx, cam, [0, 1.62, 0], 'w', WHITE, st.lift * axisA, 46, -18);

    // ── direction arrows on the floor (w = 0, never transformed) ──
    ARROWS.forEach((ar, i) => {
      const p = clamp(ph('add-w').p * 2 - 0.3 - i * 0.15);
      if (p <= 0 || st.lift <= 0.01) return;
      const a = [ar.p[0], 0, ar.p[1]];
      const b = [ar.p[0] + ar.d[0] * 0.55, 0, ar.p[1] + ar.d[1] * 0.55];
      tube(ctx, cam, a, b, MAG, p, { width: 4, alpha: 0.95 * st.lift * st.planeAlpha, glow: 6 });
      const pa = cam.project(a), pb = cam.project(b);
      if (pa && pb && p > 0.85) {
        const ang = Math.atan2(pb.y - pa.y, pb.x - pa.x);
        ctx.save();
        ctx.globalAlpha = st.lift * st.planeAlpha;
        ctx.strokeStyle = MAG;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pb.x - Math.cos(ang - 0.5) * 16, pb.y - Math.sin(ang - 0.5) * 16);
        ctx.lineTo(pb.x, pb.y);
        ctx.lineTo(pb.x - Math.cos(ang + 0.5) * 16, pb.y - Math.sin(ang + 0.5) * 16);
        ctx.stroke();
        ctx.restore();
      }
    });

    // ── points (dots) on the points plane + drop lines ──
    DOTS.forEach(([x, z], i) => {
      const p = hookP(i + 2);
      if (p <= 0) return;
      const pos = planeXform(st, x, z, st.lift, true);
      const anchor = planeXform(st, x, z, 0, false);
      if (st.lift > 0.02) {
        tube(ctx, cam, pos, anchor, planeCol, 1, { width: 2, alpha: 0.35 * st.lift * st.planeAlpha, dash: [6, 6], spark: false });
      }
      glowDot(ctx, cam, pos, planeCol, 9, p * st.planeAlpha, 12);
    });

    // ── homogenization rays ──
    if (st.rayA > 0.01) {
      DOTS.forEach(([x, z], i) => {
        const p = clamp((ph('read-back').local - 0.3 - i * 0.25) / 0.5);
        const pp = env.is('ray-scale') ? 1 : p;
        tube(ctx, cam, [0, 0, 0], [x * 1.55, 1.55, z * 1.55], AMBER, pp, { width: 2.5, alpha: 0.75 * st.rayA, glow: 5 });
      });
      // sliding marker on ray 0 during ray-scale
      if (k === 'ray-scale') {
        const local = ph('ray-scale').local;
        const tt = 1 + 0.38 * Math.sin(local * 1.1);
        const mpos = [DOTS[0][0] * tt, tt, DOTS[0][1] * tt];
        glowDot(ctx, cam, mpos, AMBER, 12, 1, 16);
        tagAt(ctx, cam, mpos, `w = ${tt.toFixed(2)}`, AMBER, 1, 0, -40);
        tagAt(ctx, cam, mpos, 'same 2D point', WHITE, 0.9, 0, 46);
      }
    }

    // ── translation annotations ──
    if (k === 'translate-shear') {
      const a = easeOut(clamp(ph('translate-shear').p * 2));
      const dpos = planeXform(st, DOTS[1][0], DOTS[1][1], st.lift, true);
      tagAt(ctx, cam, dpos, 'moves', CYAN, a, 0, -36);
      const ar = ARROWS[0];
      tagAt(ctx, cam, [ar.p[0] + ar.d[0] * 0.3, 0, ar.p[1] + ar.d[1] * 0.3], 'stays', MAG, a, 0, 40);
    }
    if (k === 'not-linear') {
      const a = easeOut(clamp(ph('not-linear').p * 2));
      const dpos = planeXform(st, DOTS[2][0], DOTS[2][1], 0, true);
      tagAt(ctx, cam, dpos, 'adding, not multiplying', RED, a, 0, -74);
    }

    // ── rodrigues construction ──
    if (st.rodA > 0.01) {
      const ra = st.rodA;
      const axisP = clamp(ph('rodrigues-setup').p * 1.6);
      tube(ctx, cam, mul(K, -0.55), mul(K, 1.45), AMBER, axisP, { width: 5, alpha: ra, glow: 10 });
      tagAt(ctx, cam, mul(K, 1.52), 'k', AMBER, ra * axisP, 0, -30);
      // original v
      tube(ctx, cam, [0, 0, 0], V, WHITE, clamp(ph('rodrigues-setup').p * 1.6 - 0.3), { width: 3, alpha: 0.5 * ra, dash: [8, 7] });
      tagAt(ctx, cam, V, 'v', WHITE, 0.8 * ra, 0, -32);
      // full circle faint + traced arc
      const segs = 44;
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * TAU, a1 = ((i + 1) / segs) * TAU;
        tube(ctx, cam, circlePt(a0), circlePt(a1), AMBER, 1, { width: 2, alpha: 0.16 * ra, spark: false });
      }
      const arcSegs = Math.max(1, Math.round((st.theta / TAU) * segs));
      for (let i = 0; i < arcSegs; i++) {
        const a0 = (i / segs) * TAU, a1 = ((i + 1) / segs) * TAU;
        tube(ctx, cam, circlePt(a0), circlePt(Math.min(a1, st.theta)), AMBER, 1, { width: 4, alpha: 0.85 * ra, glow: 6, spark: false });
      }
      // components tip to tail
      const c = Math.cos(st.theta), s = Math.sin(st.theta);
      const A = mul(V, c);
      const B = mul(cross(K, V), s);
      const C = mul(K, KV * (1 - c));
      const AB = add(A, B);
      const ABC = add(AB, C);
      const [t1, t2, t3] = st.rodTerms;
      tube(ctx, cam, [0, 0, 0], A, CYAN, 1, { width: 5, alpha: t1 * ra, glow: 8 });
      tube(ctx, cam, A, AB, MAG, 1, { width: 5, alpha: t2 * ra, glow: 8 });
      tube(ctx, cam, AB, ABC, VIOLET, 1, { width: 5, alpha: t3 * ra, glow: 8 });
      glowDot(ctx, cam, ABC, GREEN, 11, Math.min(t1, t2, t3) * ra, 16);
      if (Math.min(t1, t2, t3) > 0.5) tagAt(ctx, cam, ABC, 'v_rot', GREEN, ra, 0, -36);
      // check-beat tags
      if (k === 'rodrigues-check') {
        tagAt(ctx, cam, V, 'θ = 0: v back', CYAN, 1 - clamp(st.theta / 0.6), 0, -36);
        tagAt(ctx, cam, ABC, 'θ = π: through the axis', GREEN, clamp((st.theta - 2.5) / 0.5), 0, 52);
      }
    }

    // ── screen-space: top text zone ──
    const topLine = (str, y, color, alpha = 1, align = 'center', x = 540, size = 36) =>
      text(ctx, str, x, y, { size, family: MONO, weight: 700, color, align, alpha });
    const appear = (key, delay = 0) => easeOut(clamp((ph(key).local - delay) / 0.5));

    if (k === 'hook') {
      topLine('THE 2D WORLD', 170, DIM, appear('hook'));
      topLine('one extra coordinate changes everything', 226, withAlpha(AMBER, 0.75), appear('hook', 0.9));
    }
    if (k === 'not-linear') {
      topLine('SLIDE = ADD A VECTOR', 170, RED, appear('not-linear'));
      topLine('matrices multiply, they do not add', 226, withAlpha(RED, 0.65), appear('not-linear', 0.6));
    }
    if (k === 'holdouts') {
      topLine('SCALE OK · SHEAR OK · ROTATION OK', 170, GREEN, appear('holdouts'));
      topLine('TRANSLATION: NO 2x2 MATRIX', 226, RED, appear('holdouts', 0.7));
    }
    if (k === 'add-w') {
      topLine('(x, y) -> (x, y, 1)    POINT', 170, CYAN, appear('add-w'));
      topLine('(dx, dy) -> (dx, dy, 0)    DIRECTION', 226, MAG, appear('add-w', 0.8));
    }
    if (k === 'read-back') {
      topLine('HOMOGENIZE: DIVIDE BY w', 170, AMBER, appear('read-back'));
      topLine('a 2D point is a ray through the origin', 226, DIM, appear('read-back', 0.8));
    }
    if (k === 'translate-shear') {
      topLine('T = [[1,0,tx],[0,1,tz],[0,0,1]]', 170, CYAN, appear('translate-shear'));
      topLine('the w=1 plane shears · w=0 does not move', 226, DIM, appear('translate-shear', 0.7));
    }
    if (k === 'ray-scale') {
      topLine('SAME RAY = SAME 2D POINT', 170, AMBER, appear('ray-scale'));
      topLine('scale the homogeneous vector, not the point', 226, DIM, appear('ray-scale', 0.7));
    }
    if (k === 'rot-2d') topLine('R = [[cos θ, -sin θ], [sin θ, cos θ]]', 170, CYAN, appear('rot-2d'));
    if (k === 'rot-2d-worked') {
      topLine('cos(a+b) = cos a cos b - sin a sin b', 160, DIM, appear('rot-2d-worked'));
      topLine('sin(a+b) = sin a cos b + cos a sin b', 216, DIM, appear('rot-2d-worked', 0.7));
    }
    if (k === 'rot-3d') {
      topLine('AROUND EACH AXIS: Rx · Ry · Rz', 160, CYAN, appear('rot-3d'));
      topLine('c = cos θ · s = sin θ', 216, DIM, appear('rot-3d', 0.6));
    }
    if (k === 'rodrigues-setup') topLine('ANY UNIT AXIS k', 170, AMBER, appear('rodrigues-setup'));
    if (k === 'rodrigues-formula' || k === 'rodrigues-check') {
      const [t1, t2, t3] = st.rodTerms;
      topLine('v_rot = v cos θ', 160, CYAN, t1, 'left', 80);
      topLine('+ (k × v) sin θ', 216, MAG, t2, 'left', 80);
      topLine('+ k (k · v) (1 - cos θ)', 272, VIOLET, t3, 'left', 80);
      topLine(`θ = ${st.theta.toFixed(2)}`, 160, AMBER, st.rodA, 'right', 1000);
    }
    if (k === 'recap') {
      bigType(ctx, 'ADD ONE COORDINATE.', 540, 196, { size: 58, p: clamp(ph('recap').p * 1.8), color: AMBER, glowColor: AMBER, glowBlur: 20, family: DISP });
      bigType(ctx, 'EVERY TRANSFORM IS A MATRIX.', 540, 268, { size: 58, p: clamp((ph('recap').local - 0.8) / 0.8), color: CYAN, glowColor: CYAN, glowBlur: 20, family: DISP });
    }

    // ── screen-space: legend tags (diegetic, attached to the planes) ──
    if (st.lift > 0.05) {
      const la = st.lift * st.planeAlpha * (1 - st.rodA);
      const corner = planeXform(st, -1.6, -1.6, st.lift, true);
      tagAt(ctx, cam, corner, 'POINTS · w = 1', CYAN, la, -10, -34);
      tagAt(ctx, cam, [1.6, 0, 1.6], 'DIRECTIONS · w = 0', MAG, la, 10, 44);
    }

    // ── screen-space: bottom zone per beat ──
    if (k === 'not-linear') {
      const a = appear('not-linear', 0.4);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = withAlpha(RED, 0.7);
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.strokeRect(450, 950, 180, 180);
      ctx.beginPath(); ctx.moveTo(540, 950); ctx.lineTo(540, 1130); ctx.moveTo(450, 1040); ctx.lineTo(630, 1040); ctx.stroke();
      ctx.restore();
      drawCross(ctx, 540, 1040, 46, { color: RED, width: 10, progress: a });
      tag(ctx, 'NO 2x2 MATRIX', 540, 936, { color: RED, alpha: a, edge: withAlpha(RED, 0.5) });
    }
    if (k === 'holdouts') {
      const a = appear('holdouts', 0.3);
      matrixGrid(ctx, 90, 970, [['2', '0'], ['0', '2']], 76, { alpha: a, color: GREEN, label: 'SCALE', staggerP: clamp(ph('holdouts').p * 2) });
      matrixGrid(ctx, 330, 970, [['1', '0.4'], ['0', '1']], 76, { alpha: a, color: GREEN, label: 'SHEAR', staggerP: clamp(ph('holdouts').p * 2 - 0.3) });
      matrixGrid(ctx, 570, 970, [['?', '?'], ['?', '?']], 76, { alpha: a, color: RED, label: 'TRANSLATE', staggerP: clamp(ph('holdouts').p * 2 - 0.6), valueColor: RED });
      drawCross(ctx, 646, 1046, 40, { color: RED, width: 9, progress: clamp(ph('holdouts').p * 2 - 0.8) });
    }
    if (k === 'translate-shear') {
      const a = appear('translate-shear', 0.3);
      matrixGrid(ctx, 64, 940, [
        ['1', '0', st.tx.toFixed(1)],
        ['0', '1', st.tz.toFixed(1)],
        ['0', '0', '1'],
      ], 72, { alpha: a, color: CYAN, label: 'T', staggerP: clamp(ph('translate-shear').p * 2) });
    }
    if (k === 'rot-2d' || k === 'rot-2d-worked') {
      const a = appear(k === 'rot-2d' ? 'rot-2d' : 'rot-2d-worked', 0.2);
      const c = Math.cos(st.th2), s = Math.sin(st.th2);
      matrixGrid(ctx, 64, 950, [
        [c.toFixed(2), (-s).toFixed(2)],
        [s.toFixed(2), c.toFixed(2)],
      ], 96, { alpha: a, color: CYAN, label: 'R(θ)', staggerP: clamp(ph(k).p * 2.2) });
    }
    if (k === 'rot-3d') {
      const a = appear('rot-3d', 0.2);
      const sp = clamp(ph('rot-3d').p * 2.2);
      matrixGrid(ctx, 64, 950, [['1', '0', '0'], ['0', 'c', '-s'], ['0', 's', 'c']], 66, { alpha: a, color: CYAN, label: 'Rx', staggerP: sp });
      matrixGrid(ctx, 300, 950, [['c', '0', 's'], ['0', '1', '0'], ['-s', '0', 'c']], 66, { alpha: a, color: MAG, label: 'Ry', staggerP: sp - 0.3 });
      matrixGrid(ctx, 536, 950, [['c', '-s', '0'], ['s', 'c', '0'], ['0', '0', '1']], 66, { alpha: a, color: AMBER, label: 'Rz', staggerP: sp - 0.6 });
    }
    if (k === 'rodrigues-formula' || k === 'rodrigues-check' || k === 'recap') {
      const [t1, t2, t3] = st.rodTerms;
      tag(ctx, 'v cos θ', 80, 1010, { color: CYAN, alpha: t1, align: 'left', edge: withAlpha(CYAN, 0.4) });
      tag(ctx, '(k × v) sin θ', 80, 1068, { color: MAG, alpha: t2, align: 'left', edge: withAlpha(MAG, 0.4) });
      tag(ctx, 'k (k · v) (1 - cos θ)', 80, 1126, { color: VIOLET, alpha: t3, align: 'left', edge: withAlpha(VIOLET, 0.4) });
    }

    vignette(ctx, 0.55);
    grain(ctx, t, 0.04);
  },
});
