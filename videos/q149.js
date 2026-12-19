// Q149 · "Fake Flow From Depth" — pseudo-gt-flow.
// A dark 3D workspace. Real pinhole math runs at module load: scene points are projected
// into frame A (cam A) and frame B (cam B, moved + rotated). The back-project ray really
// lifts the focused pixel along its ray, reprojection really lands points in frame B,
// and flow arrows are really p' - p. The fail beat moves the car independently and the
// static-scene assumption visibly breaks. All timing keys off env phases/cues.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rr, text, withAlpha, grain, vignette,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const CYAN = '#5CD6FF';
const AMBER = '#FFC23D';
const RED = '#FF4D5E';
const GRAY = '#7A8494';
const PALE = '#BFE8FF';

// ── vector helpers ────────────────────────────────────────────────────────────
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm3 = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

function makeCam(pos, yaw) {
  return { pos, yaw, fwd: [Math.sin(yaw), 0, Math.cos(yaw)], right: [Math.cos(yaw), 0, -Math.sin(yaw)] };
}
const camA = makeCam([-1.2, 1.4, 0], 0);
const camB = makeCam([0.25, 1.4, 0.4], 0.07);
const interpCam = (k) => makeCam(
  [lerp(camA.pos[0], camB.pos[0], k), lerp(camA.pos[1], camB.pos[1], k), lerp(camA.pos[2], camB.pos[2], k)],
  lerp(camA.yaw, camB.yaw, k),
);

// frame projection (frame-local 460x320)
function projFrame(cam, X, f = 300, cx = 230, cy = 160) {
  const rel = sub3(X, cam.pos);
  const zc = dot3(rel, cam.fwd);
  if (zc < 0.3) return null;
  return [cx + f * dot3(rel, cam.right) / zc, cy - f * rel[1] / zc];
}
// workspace view projection
const EYE = [0, 3.8, -6], TGT = [0, 0.4, 4.5], FV = 850, VCX = 540, VCY = 930;
const VF = norm3(sub3(TGT, EYE));
const VR = norm3(cross3([0, 1, 0], VF));
const VU = cross3(VF, VR);
function projView(X) {
  const rel = sub3(X, EYE);
  const z = dot3(rel, VF);
  if (z < 0.5) return null;
  return [VCX + FV * dot3(rel, VR) / z, VCY - FV * dot3(rel, VU) / z];
}

// ── scene ─────────────────────────────────────────────────────────────────────
const PTS = [
  [-1.5, 0, 4], [1.5, 0, 4], [-2.5, 2, 6], [0.8, 1.0, 5], [-3, 0, 7],
  [3, 0, 7], [-2.5, 2, 8], [2.0, 2, 5], [0, 0, 9], [-0.5, 0, 6],
];
const FOCUS = 2;            // the pixel we back-project
const HOLE_IDX = [6, 9];    // pixels with no depth
const CAR = [0.8, 0.5, 5];
const CAR_MOVED = [2.3, 0.5, 5];
const PA = PTS.map((p) => projFrame(camA, p));
const PB = PTS.map((p) => projFrame(camB, p));
const FLOW = PTS.map((p, i) => [PB[i][0] - PA[i][0], PB[i][1] - PA[i][1]]);
const PV = PTS.map((p) => projView(p));
const CAR_A = projFrame(camA, CAR), CAR_B = projFrame(camB, CAR), CAR_BM = projFrame(camB, CAR_MOVED);
const CAR_V = projView(CAR), CAR_VM = projView(CAR_MOVED);
const APEX_A = projView(camA.pos), APEX_B = projView(camB.pos);

const FA = { x: 64, y: 170 }, FB = { x: 556, y: 170 }, FW = 460, FH = 320;

// ── beat-driven progress ──────────────────────────────────────────────────────
function arrowP(env, i) {
  if (i < 4) {
    if (env.reached('field')) return 1;
    if (env.key === 'flow') return clamp((env.phase('flow').local - 0.3 - i * 0.35) / 0.6);
    return 0;
  }
  if (env.reached('fail')) return 1;
  if (env.key === 'field') return clamp((env.phase('field').local - 0.2 - (i - 4) * 0.25) / 0.5);
  return 0;
}
function landP(env, i) {
  if (i < 4) {
    if (env.reached('flow')) return 1;
    if (env.key === 'reproject') return clamp((env.phase('reproject').local - 0.4 - i * 0.3) / 0.5);
    return 0;
  }
  if (env.reached('fail')) return 1;
  if (env.key === 'field') return clamp((env.phase('field').local - 0.2 - (i - 4) * 0.25) / 0.5);
  return 0;
}
function frustumBP(env) {
  if (!env.reached('pose')) return 0;
  if (env.key === 'pose') return easeInOut(clamp((env.cue('pose', 'relative') - 0.2) / 1.6));
  return 1;
}

// ── drawing helpers ───────────────────────────────────────────────────────────
function segFrame(ctx, cam, a, b) {
  const pa = projFrame(cam, a), pb = projFrame(cam, b);
  if (!pa || !pb) return;
  ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke();
}
function segView(ctx, a, b) {
  const pa = projView(a), pb = projView(b);
  if (!pa || !pb) return;
  ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke();
}
function boxEdges(ctx, proj, c, half, col, width = 2.5) {
  const [cx, cy, cz] = c, [hx, hy, hz] = half;
  const cs = [];
  for (const dx of [-hx, hx]) for (const dy of [-hy, hy]) for (const dz of [-hz, hz]) cs.push(proj([cx + dx, cy + dy, cz + dz]));
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  ctx.strokeStyle = col; ctx.lineWidth = width;
  for (const [i, j] of E) {
    if (!cs[i] || !cs[j]) continue;
    ctx.beginPath(); ctx.moveTo(cs[i][0], cs[i][1]); ctx.lineTo(cs[j][0], cs[j][1]); ctx.stroke();
  }
}
function flowArrow(ctx, x1, y1, x2, y2, col, p, width = 5, dash = null) {
  if (p <= 0) return;
  const xe = lerp(x1, x2, clamp(p)), ye = lerp(y1, y2, clamp(p));
  ctx.save();
  ctx.strokeStyle = col; ctx.lineWidth = width; ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(xe, ye); ctx.stroke();
  ctx.setLineDash([]);
  if (p > 0.85) {
    const a = Math.atan2(y2 - y1, x2 - x1), s = 15;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(xe, ye);
    ctx.lineTo(xe - s * Math.cos(a - 0.42), ye - s * Math.sin(a - 0.42));
    ctx.lineTo(xe - s * Math.cos(a + 0.42), ye - s * Math.sin(a + 0.42));
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
function drawFrustum(ctx, cam, col, name, alpha) {
  if (alpha <= 0) return;
  const apex = projView(cam.pos);
  if (!apex) return;
  const c = [0, 1, 2].map((i) => cam.pos[i] + cam.fwd[i] * 1.2);
  const corners = [[-0.62, -0.44], [0.62, -0.44], [0.62, 0.44], [-0.62, 0.44]].map(([sx, sy]) =>
    projView([0, 1, 2].map((i) => c[i] + cam.right[i] * sx + (i === 1 ? sy : 0))));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = col; ctx.lineWidth = 3;
  corners.forEach((cn) => {
    if (!cn) return;
    ctx.beginPath(); ctx.moveTo(apex[0], apex[1]); ctx.lineTo(cn[0], cn[1]); ctx.stroke();
  });
  ctx.beginPath();
  corners.forEach((cn, i) => { if (cn) (i === 0 ? ctx.moveTo(cn[0], cn[1]) : ctx.lineTo(cn[0], cn[1])); });
  ctx.closePath();
  ctx.fillStyle = withAlpha(col, 0.08); ctx.fill();
  ctx.stroke();
  text(ctx, name, apex[0], apex[1] + 46, { size: 36, weight: 800, color: col, align: 'center', letterSpacing: 2, stroke: '#070A0F', strokeWidth: 7 });
  ctx.restore();
}

// ── frame panels ──────────────────────────────────────────────────────────────
const BUILDINGS = [
  { c: [-4, 1.5, 12], h: [1, 1.5, 1] },
  { c: [0, 2, 13], h: [1.5, 2, 1] },
  { c: [4.5, 1, 12.5], h: [1, 1, 1] },
];
function drawFrameScene(ctx, cam, carPos, carCol) {
  const sky = ctx.createLinearGradient(0, 0, 0, 160);
  sky.addColorStop(0, '#0C1622');
  sky.addColorStop(1, '#132434');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FW, 160);
  const gnd = ctx.createLinearGradient(0, 160, 0, FH);
  gnd.addColorStop(0, '#0E1A26');
  gnd.addColorStop(1, '#0A121C');
  ctx.fillStyle = gnd;
  ctx.fillRect(0, 160, FW, FH - 160);
  ctx.strokeStyle = 'rgba(120,180,255,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 160); ctx.lineTo(FW, 160); ctx.stroke();
  BUILDINGS.forEach((b) => boxEdges(ctx, (p) => projFrame(cam, p), b.c, b.h, 'rgba(90,140,200,0.16)', 2));
  ctx.strokeStyle = 'rgba(110,180,240,0.13)';
  ctx.lineWidth = 1.2;
  for (let z = 2; z <= 10; z += 1) segFrame(ctx, cam, [-4, 0, z], [4, 0, z]);
  for (let x = -4; x <= 4; x += 1) segFrame(ctx, cam, [x, 0, 2], [x, 0, 10]);
  ctx.strokeStyle = 'rgba(110,180,240,0.26)';
  ctx.lineWidth = 1.8;
  for (let z = 2; z <= 10; z += 2) segFrame(ctx, cam, [-4, 0, z], [4, 0, z]);
  for (let x = -4; x <= 4; x += 2) segFrame(ctx, cam, [x, 0, 2], [x, 0, 10]);
  ctx.strokeStyle = 'rgba(150,220,255,0.45)';
  ctx.lineWidth = 2.5;
  [[-2.5, 4], [-2.5, 6], [-2.5, 8], [2.5, 4], [2.0, 5]].forEach(([x, z]) => segFrame(ctx, cam, [x, 0, z], [x, 2, z]));
  boxEdges(ctx, (p) => projFrame(cam, p), carPos, [0.8, 0.5, 1.2], carCol, 2.5);
}

function drawFrameA(ctx, env, t, off) {
  ctx.save();
  ctx.translate(FA.x + off, FA.y);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, FW, FH); ctx.clip();
  drawFrameScene(ctx, camA, CAR, 'rgba(255,190,80,0.55)');
  // pixel grid
  ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 1;
  for (let x = 46; x < FW; x += 46) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, FH); ctx.stroke(); }
  for (let y = 46; y < FH; y += 46) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(FW, y); ctx.stroke(); }
  // flow arrows
  const failOn = env.reached('fail');
  const holesOn = env.reached('partial');
  for (let i = 0; i < 10; i++) {
    const p = arrowP(env, i);
    if (p <= 0) continue;
    const hole = holesOn && HOLE_IDX.includes(i);
    const onCar = failOn && i === 3;
    const col = hole ? GRAY : onCar ? RED : CYAN;
    const alpha = failOn && !onCar && !hole ? 0.25 : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    flowArrow(ctx, PA[i][0], PA[i][1], PA[i][0] + FLOW[i][0], PA[i][1] + FLOW[i][1], col, p, 5, hole || onCar ? [9, 7] : null);
    ctx.restore();
    if (hole) {
      ctx.save();
      ctx.strokeStyle = GRAY; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(PA[i][0], PA[i][1], 13, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(PA[i][0] - 9, PA[i][1] + 9); ctx.lineTo(PA[i][0] + 9, PA[i][1] - 9); ctx.stroke();
      ctx.restore();
    }
  }
  // focused pixel
  if (env.reached('backproject')) {
    const pulse = 0.6 + 0.4 * Math.sin(t * 6);
    ctx.save();
    ctx.strokeStyle = withAlpha(AMBER, pulse); ctx.lineWidth = 4;
    ctx.strokeRect(PA[FOCUS][0] - 14, PA[FOCUS][1] - 14, 28, 28);
    ctx.restore();
  }
  // car pixel alarm
  if (failOn) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 9);
    ctx.save();
    ctx.strokeStyle = withAlpha(RED, pulse); ctx.lineWidth = 4;
    ctx.strokeRect(CAR_A[0] - 15, CAR_A[1] - 15, 30, 30);
    ctx.restore();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(140,200,255,0.35)'; ctx.lineWidth = 2.5;
  ctx.strokeRect(0, 0, FW, FH);
  text(ctx, 'FRAME A', 0, -14, { size: 36, weight: 800, color: PALE, letterSpacing: 3 });
  ctx.restore();
}

function drawFrameB(ctx, env, t, off) {
  const failOn = env.reached('fail');
  ctx.save();
  ctx.translate(FB.x + off, FB.y);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, FW, FH); ctx.clip();
  drawFrameScene(ctx, camB, failOn ? CAR_MOVED : CAR, failOn ? withAlpha(RED, 0.8) : 'rgba(255,190,80,0.55)');
  // landing dots
  const holesOn = env.reached('partial');
  for (let i = 0; i < 10; i++) {
    const p = landP(env, i);
    if (p <= 0) continue;
    const hole = holesOn && HOLE_IDX.includes(i);
    const s = easeOutBack(p);
    ctx.save();
    ctx.globalAlpha = hole ? 0.5 : 1;
    ctx.beginPath();
    ctx.arc(PB[i][0], PB[i][1], 7 * Math.max(0.01, s), 0, TAU);
    ctx.fillStyle = hole ? GRAY : CYAN;
    ctx.fill();
    ctx.restore();
  }
  // fail markers: predicted vs actual landing of the moving car
  if (failOn) {
    const local = env.key === 'fail' ? env.phase('fail').local : 99;
    const a = clamp(local / 0.4);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = RED; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(CAR_B[0], CAR_B[1], 15, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(CAR_B[0] - 10, CAR_B[1] - 10); ctx.lineTo(CAR_B[0] + 10, CAR_B[1] + 10);
    ctx.moveTo(CAR_B[0] + 10, CAR_B[1] - 10); ctx.lineTo(CAR_B[0] - 10, CAR_B[1] + 10);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(CAR_BM[0], CAR_BM[1], 9, 0, TAU);
    ctx.fillStyle = RED; ctx.fill();
    ctx.restore();
    flowArrow(ctx, CAR_B[0], CAR_B[1], CAR_BM[0], CAR_BM[1], RED, clamp((local - 0.8) / 0.6), 5);
    const tagA = clamp((local - 1.2) / 0.4);
    if (tagA > 0) {
      ctx.save();
      ctx.globalAlpha = tagA;
      rr(ctx, 130, 268, 200, 44, 22);
      ctx.fillStyle = 'rgba(255,77,94,0.15)'; ctx.fill();
      ctx.strokeStyle = RED; ctx.lineWidth = 2.5; ctx.stroke();
      text(ctx, 'OBJECT MOVED', 230, 298, { size: 36, weight: 800, color: RED, align: 'center' });
      ctx.restore();
    }
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,194,61,0.35)'; ctx.lineWidth = 2.5;
  ctx.strokeRect(0, 0, FW, FH);
  text(ctx, 'FRAME B', FW, -14, { size: 36, weight: 800, color: '#FFD98A', align: 'right', letterSpacing: 3 });
  ctx.restore();
}

// ── depth strip ───────────────────────────────────────────────────────────────
function drawDepthStrip(ctx, env) {
  const x = 64, y = 510, w = 952, h = 80;
  const on = env.reached('moge');
  const sweep = env.key === 'moge' ? easeOut(clamp(env.phase('moge').local / 1.2)) : (on ? 1 : 0);
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = '#0A1018'; ctx.fill();
  if (sweep > 0) {
    ctx.save();
    rr(ctx, x, y, w, h, 10); ctx.clip();
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#EAF6FF'); g.addColorStop(0.5, '#7FA8C9'); g.addColorStop(1, '#0A1420');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w * sweep, h);
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(140,200,255,0.4)'; ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 10); ctx.stroke();
  if (sweep > 0.15) {
    text(ctx, 'DEPTH d', x + 22, y + 53, { size: 36, weight: 800, color: '#0A1420', alpha: clamp((sweep - 0.15) / 0.3) });
    text(ctx, 'FOCAL f', x + w - 22, y + 53, { size: 36, weight: 800, color: PALE, align: 'right', alpha: clamp((sweep - 0.15) / 0.3) });
  }
  if (env.reached('partial')) {
    const local = env.key === 'partial' ? env.phase('partial').local : 99;
    [180, 430, 680].forEach((hx, i) => {
      const a = clamp((local - 0.3 - i * 0.3) / 0.4);
      if (a <= 0) return;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = '#000000';
      ctx.fillRect(x + hx, y, 90, h);
      ctx.setLineDash([7, 6]); ctx.strokeStyle = RED; ctx.lineWidth = 2.5;
      ctx.strokeRect(x + hx, y, 90, h);
      ctx.restore();
    });
    text(ctx, 'holes = no flow', W / 2, 630, { size: 36, weight: 800, color: RED, align: 'center', alpha: clamp((local - 1.2) / 0.5) });
  }
}

// ── 3D viewport ───────────────────────────────────────────────────────────────
function drawViewport(ctx, env, t) {
  text(ctx, '3D WORKSPACE', 64, 672, { size: 36, weight: 800, color: 'rgba(140,200,255,0.45)', letterSpacing: 4 });
  // ground grid
  ctx.strokeStyle = 'rgba(90,160,220,0.16)'; ctx.lineWidth = 1.5;
  for (let z = 2; z <= 10; z += 2) segView(ctx, [-4, 0, z], [4, 0, z]);
  for (let x = -4; x <= 4; x += 2) segView(ctx, [x, 0, 2], [x, 0, 10]);
  BUILDINGS.forEach((b) => boxEdges(ctx, projView, b.c, b.h, 'rgba(90,140,200,0.12)', 2));
  // frustums
  const aA = env.key === 'hook' ? clamp(env.phase('hook').local / 0.6) : 1;
  drawFrustum(ctx, camA, CYAN, 'CAM A', aA);
  const kb = frustumBP(env);
  if (kb > 0) drawFrustum(ctx, interpCam(kb), AMBER, 'CAM B', clamp(kb * 1.5));
  // car box in world
  const failOn = env.reached('fail');
  boxEdges(ctx, projView, failOn ? CAR_MOVED : CAR, [0.8, 0.5, 1.2], failOn ? withAlpha(RED, 0.85) : 'rgba(255,190,80,0.5)', 2.5);
  if (failOn) {
    const local = env.key === 'fail' ? env.phase('fail').local : 99;
    flowArrow(ctx, CAR_V[0], CAR_V[1], CAR_VM[0], CAR_VM[1], RED, clamp((local - 0.5) / 0.6), 5, [9, 7]);
  }
  // scene points
  const ptsA = env.reached('moge') ? (env.key === 'moge' ? clamp(env.phase('moge').local / 0.8) : 1) : 0;
  if (ptsA > 0) {
    ctx.save();
    ctx.globalAlpha = ptsA;
    for (let i = 0; i < 10; i++) {
      if (!PV[i]) continue;
      const hole = env.reached('partial') && HOLE_IDX.includes(i);
      ctx.beginPath();
      ctx.arc(PV[i][0], PV[i][1], i === FOCUS && env.reached('backproject') ? 9 : 5, 0, TAU);
      ctx.fillStyle = hole ? GRAY : i === FOCUS && env.reached('backproject') ? AMBER : PALE;
      ctx.fill();
    }
    ctx.restore();
  }
  // back-project ray + traveling dot
  if (env.key === 'backproject') {
    const local = env.phase('backproject').local;
    const dir = norm3(sub3(PTS[FOCUS], camA.pos));
    const far = [PTS[FOCUS][0] + dir[0] * 2.5, PTS[FOCUS][1] + dir[1] * 2.5, PTS[FOCUS][2] + dir[2] * 2.5];
    const pf = projView(far);
    const a = clamp(local / 0.4) * (1 - clamp((env.phase('backproject').p - 0.85) / 0.15));
    if (pf && a > 0) {
      ctx.save();
      ctx.globalAlpha = a * 0.6;
      ctx.setLineDash([8, 7]);
      ctx.strokeStyle = CYAN; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(APEX_A[0], APEX_A[1]); ctx.lineTo(pf[0], pf[1]); ctx.stroke();
      ctx.restore();
    }
    const k = easeInOut(clamp((local - 0.6) / 1.8));
    if (k > 0 && k < 1) {
      const dx = lerp(APEX_A[0], PV[FOCUS][0], k), dy = lerp(APEX_A[1], PV[FOCUS][1], k);
      ctx.save();
      ctx.shadowColor = AMBER; ctx.shadowBlur = 20;
      ctx.beginPath(); ctx.arc(dx, dy, 9, 0, TAU);
      ctx.fillStyle = AMBER; ctx.fill();
      ctx.restore();
    }
  }
  // reprojection rays to cam B
  if (env.key === 'reproject') {
    const local = env.phase('reproject').local;
    const fade = 1 - clamp((env.phase('reproject').p - 0.8) / 0.2);
    for (let i = 0; i < 4; i++) {
      const p = clamp((local - 0.3 - i * 0.25) / 0.5) * fade;
      if (p <= 0 || !PV[i]) continue;
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.setLineDash([8, 7]);
      ctx.strokeStyle = AMBER; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(PV[i][0], PV[i][1]);
      ctx.lineTo(lerp(PV[i][0], APEX_B[0], p), lerp(PV[i][1], APEX_B[1], p));
      ctx.stroke();
      ctx.restore();
    }
  }
  // pose errata tag
  if (env.reached('pose') && !env.reached('flow')) {
    let a = 0;
    if (env.key === 'pose') a = clamp(env.phase('pose').local / 0.5);
    else if (env.key === 'reproject') a = 1 - clamp((env.phase('reproject').p - 0.7) / 0.3);
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      rr(ctx, 556, 655, 460, 96, 14);
      ctx.fillStyle = 'rgba(20,16,6,0.88)'; ctx.fill();
      ctx.strokeStyle = AMBER; ctx.lineWidth = 3; ctx.stroke();
      text(ctx, 'POSE NOT FROM MOGE', 786, 697, { size: 36, weight: 800, color: AMBER, align: 'center', letterSpacing: 1 });
      text(ctx, 'estimated separately', 786, 739, { size: 36, weight: 600, color: '#FFD98A', align: 'center' });
      ctx.restore();
    }
  }
}

// ── formula line ──────────────────────────────────────────────────────────────
const FORMULA = {
  backproject: { s: 'X = d * K^-1 * (u, v, 1)', c: PALE },
  pose: { s: '(R, t) from pose estimation', c: AMBER },
  reproject: { s: "p' = K * (R*X + t) / z'", c: PALE },
  flow: { s: "FLOW = p' - p", c: CYAN, big: true },
  field: { s: 'one vector per pixel with depth', c: CYAN },
  fail: { s: 'object motion, not ego-motion', c: RED },
  partial: { s: 'partial GT: holes get no flow', c: AMBER },
  lock: { s: 'depth + pose, static scenes only', c: AMBER, big: true },
};
function drawFormula(ctx, env) {
  const f = FORMULA[env.key];
  if (!f) return;
  const p = clamp(env.phase(env.key).local / 0.9);
  const s = f.s.slice(0, Math.ceil(f.s.length * p));
  text(ctx, s, W / 2, 1112, { size: f.big ? 44 : 40, weight: 800, family: 'mono', color: f.c, align: 'center' });
}

export default defineVideo({
  id: 149,
  backdrop: false,
  draw(ctx, t, env) {
    ctx.fillStyle = '#070A0F';
    ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(540, 880, 60, 540, 880, 700);
    g.addColorStop(0, 'rgba(60,130,200,0.10)');
    g.addColorStop(1, 'rgba(60,130,200,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 600, W, 560);

    ctx.save();
    if (env.key === 'fail') {
      const ph = env.phase('fail');
      const ramp = clamp(ph.local / 0.3) * (1 - clamp((ph.p - 0.9) / 0.1));
      ctx.translate(Math.sin(t * 47) * 5 * ramp, Math.cos(t * 41) * 4 * ramp);
    }
    let offA = 0, offB = 0;
    if (env.key === 'hook') {
      const k = easeOutBack(clamp(env.phase('hook').local / 0.8));
      offA = (1 - k) * -560;
      offB = (1 - k) * 560;
    }
    drawFrameA(ctx, env, t, offA);
    drawFrameB(ctx, env, t, offB);
    drawDepthStrip(ctx, env);
    drawViewport(ctx, env, t);
    drawFormula(ctx, env);
    if (env.key === 'hook') {
      const ph = env.phase('hook');
      const a = clamp(ph.local / 0.4) * (1 - clamp((ph.p - 0.8) / 0.2));
      const s = 1 + 0.06 * Math.sin(t * 5);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(540, 330);
      ctx.scale(s, s);
      text(ctx, '?', 0, 50, { size: 150, weight: 800, color: AMBER, align: 'center', stroke: '#070A0F', strokeWidth: 14 });
      ctx.restore();
    }
    ctx.restore();
    vignette(ctx, 0.55);
    grain(ctx, t, 0.035);
  },
});
