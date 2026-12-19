// Q129 · "Carving Through Volumes" — format: voxel-sculptor.
// A warm, dark workshop. An isometric translucent voxel block (8x8x8 cells standing in
// for the volume) sits on the bench. A flat steel 3x3 kernel slides across the top face
// only (2D conv), then a glowing amber 3x3x3 cube tool drops in and tours a 3D raster
// path through the block, really carving cells as it passes (carve times precomputed
// from the path). Wood-shaving particles drift. HUD counts the 13,824 weights, icons
// mark video/medical uses, a cost-volume slab stack marks stereo, and the empty
// structure dims for the octree point.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng, rr, text,
  vignette, grain, glow, camera, withAlpha,
} from '../lib/kit.js';

const MONO = "'JetBrains Mono', ui-monospace, Menlo, monospace";
const BG0 = '#120C07';
const BG1 = '#1C130C';
const INK = '#F5EAD9';
const DIM = '#A08B72';
const AMBER = '#FFC23D';
const AMBER_D = '#C98A1B';
const STEEL = '#9AA7B4';
const WOOD = '#5A3A1E';

// ── isometric projection ──
const S = 46, K30 = 0.866 * S;
const CX = 540, CY = 580;
const N = 8; // cells per axis
const proj = (x, y, z) => [CX + (x - y) * K30, CY + (x + y) * 0.5 * S - z * S];

function quad(ctx, pts, fill, stroke, lw = 2) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

// ── the 3D raster path of the kernel centre (cell units, .5 = cell centres) ──
const WAY = [[2.5, 2.5, 2.5], [5.5, 2.5, 2.5], [5.5, 5.5, 2.5], [2.5, 5.5, 2.5], [2.5, 5.5, 5.5], [5.5, 5.5, 5.5], [5.5, 2.5, 5.5], [2.5, 2.5, 5.5]];
function pathAt(q) {
  const n = WAY.length - 1;
  const f = clamp(q) * n;
  const i = Math.min(n - 1, Math.floor(f));
  const u = f - i;
  const a = WAY[i], b = WAY[i + 1];
  return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
}

// carve times: when the touring kernel first covers each cell
const carveProg = new Map();
for (let s = 0; s <= 240; s++) {
  const q = s / 240;
  const [kx, ky, kz] = pathAt(q);
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      for (let k = 0; k < N; k++) {
        if (Math.abs(i + 0.5 - kx) <= 1.5 && Math.abs(j + 0.5 - ky) <= 1.5 && Math.abs(k + 0.5 - kz) <= 1.5) {
          const key = i + ',' + j + ',' + k;
          if (!carveProg.has(key)) carveProg.set(key, q);
        }
      }
    }
  }
}
// painter order for carved cells (back to front by screen y)
const CELLS = [...carveProg.entries()]
  .map(([key, q]) => {
    const [i, j, k] = key.split(',').map(Number);
    return { i, j, k, q, sy: proj(i + 0.5, j + 0.5, k + 0.5)[1] };
  })
  .sort((a, b) => a.sy - b.sy);

// flat 2D kernel trail on the top face
const flatProg = new Map();
for (let s = 0; s <= 120; s++) {
  const q = s / 120;
  const fx = lerp(2.5, 5.5, q), fy = 2.5;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      if (Math.abs(i + 0.5 - fx) <= 1.5 && Math.abs(j + 0.5 - fy) <= 1.5) {
        const key = i + ',' + j;
        if (!flatProg.has(key)) flatProg.set(key, q);
      }
    }
  }
}

// wood-shaving particles (deterministic)
const PARTS = (() => {
  const r = rng(9);
  return Array.from({ length: 36 }, () => ({ x: r() * W, y: r() * 1100, sp: 8 + r() * 18, ph: r() * 6.28, s: 2.5 + r() * 3.5 }));
})();

const commas = (n) => Math.round(n).toLocaleString('en-US');

// ── timing state ──
function state(env, t) {
  const flatP = env.phase('flat').p;
  const slideP = env.phase('slide').p;
  const flatQ = env.reached('slide') ? 1 : clamp(flatP * 1.1);
  const flatA = easeOut(clamp(flatP * 2.5)) * (1 - easeInOut(clamp(slideP * 4)));
  const q = env.reached('slide') ? clamp(slideP * 1.15) : 0;
  const drop = easeOut(clamp(slideP * 4));
  let kx, ky, kz, cubeA;
  if (!env.reached('slide')) {
    kx = 2.5; ky = 2.5; kz = 9.0 + Math.sin(t * 1.6) * 0.3;
    cubeA = env.reached('flat') ? 1 - easeInOut(clamp(flatP * 1.6)) : 1;
  } else {
    const [px, py, pz] = pathAt(q);
    kx = px; ky = py;
    kz = lerp(9.5, pz, drop) + (slideP >= 1 ? Math.sin(t * 1.6) * 0.15 : 0);
    cubeA = drop;
  }
  const octP = easeInOut(clamp(env.phase('octree-q').p * 1.2));
  const nV = env.reached('numbers') ? 13824 * easeOut(clamp(env.phase('numbers').local / 1.2)) : -1;
  const usesA = easeOut(clamp(env.phase('uses').p * 2)) * (1 - easeInOut(clamp(env.phase('stereo').p * 2)));
  const slabsA = easeOut(clamp(env.phase('stereo').p * 2)) * (1 - easeInOut(clamp(env.phase('octree-q').p * 2)));
  return { flatQ, flatA, q, kx, ky, kz, cubeA, octP, nV, usesA, slabsA };
}

// ── camera ──
const CAMS = {
  hook: { x: 540, y: 540, z: 1.06 },
  flat: { x: 540, y: 500, z: 1.12 },
  slide: { x: 540, y: 580, z: 1.0 },
  numbers: { x: 540, y: 580, z: 1.06 },
  uses: { x: 540, y: 580, z: 1.0 },
  stereo: { x: 540, y: 580, z: 1.0 },
  'octree-q': { x: 540, y: 580, z: 1.02 },
  'octree-a': { x: 540, y: 580, z: 1.0 },
  lock: { x: 540, y: 580, z: 1.04 },
};
function camAt(env) {
  const i = env.beatIndex;
  const cur = CAMS[env.current.key] || CAMS.lock;
  const prev = i > 0 ? CAMS[env.beats[i - 1].key] || cur : cur;
  const k = easeInOut(clamp(env.phase(env.current.key).local / 0.7));
  return { x: lerp(prev.x, cur.x, k), y: lerp(prev.y, cur.y, k), z: lerp(prev.z, cur.z, k) };
}

// ── block faces ──
function drawBlock(ctx, st) {
  const dim = 1 - 0.75 * st.octP;
  const top = [proj(0, 0, N), proj(N, 0, N), proj(N, N, N), proj(0, N, N)];
  const right = [proj(N, 0, 0), proj(N, N, 0), proj(N, N, N), proj(N, 0, N)];
  const left = [proj(0, N, 0), proj(N, N, 0), proj(N, N, N), proj(0, N, N)];
  quad(ctx, left, withAlpha(AMBER, 0.045 * dim), null);
  quad(ctx, right, withAlpha(AMBER, 0.06 * dim), null);
  quad(ctx, top, withAlpha(AMBER, 0.075 * dim), null);
  // hidden back edges, dashed
  ctx.save();
  ctx.setLineDash([6, 8]);
  ctx.strokeStyle = withAlpha(AMBER, 0.13 * dim);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const o = proj(0, 0, 0);
  for (const c of [proj(N, 0, 0), proj(0, N, 0), proj(0, 0, N)]) {
    ctx.moveTo(o[0], o[1]);
    ctx.lineTo(c[0], c[1]);
  }
  ctx.stroke();
  ctx.restore();
  return { top, right, left, dim };
}

function drawFaceLines(ctx, faces) {
  const { top, right, left, dim } = faces;
  ctx.save();
  ctx.strokeStyle = withAlpha(AMBER, 0.16 * dim);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 1; i < N; i++) {
    const u = i / N;
    // top face grid
    let a = proj(u * N, 0, N), b = proj(u * N, N, N);
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    a = proj(0, u * N, N); b = proj(N, u * N, N);
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    // right face grid (x = N)
    a = proj(N, u * N, 0); b = proj(N, u * N, N);
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    a = proj(N, 0, u * N); b = proj(N, N, u * N);
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    // left face grid (y = N)
    a = proj(u * N, N, 0); b = proj(u * N, N, N);
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    a = proj(0, N, u * N); b = proj(N, N, u * N);
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
  }
  ctx.stroke();
  // bright outer edges
  ctx.strokeStyle = withAlpha(AMBER, 0.4 * dim);
  ctx.lineWidth = 2.5;
  for (const f of [top, right, left]) {
    ctx.beginPath();
    f.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

// ── carved cells ──
function cellCube(ctx, i, j, k, h, fillA, strokeA) {
  const cx = i + 0.5, cy = j + 0.5, cz = k + 0.5;
  const p = (dx, dy, dz) => proj(cx + dx * h, cy + dy * h, cz + dz * h);
  const c001 = p(-1, -1, 1), c101 = p(1, -1, 1), c111 = p(1, 1, 1), c011 = p(-1, 1, 1);
  const c100 = p(1, -1, -1), c110 = p(1, 1, -1), c010 = p(-1, 1, -1);
  const fill = withAlpha(AMBER, fillA);
  quad(ctx, [c001, c101, c111, c011], fill, null);           // top
  quad(ctx, [c100, c110, c111, c101], withAlpha(AMBER, fillA * 0.8), null); // right
  quad(ctx, [c010, c110, c111, c011], withAlpha(AMBER, fillA * 0.6), null); // left
  if (strokeA > 0.01) {
    ctx.strokeStyle = withAlpha(AMBER, strokeA);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const f of [[c001, c101, c111, c011], [c100, c110, c111, c101], [c010, c110, c111, c011]]) {
      f.forEach(([x, y], idx) => (idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
    }
    ctx.stroke();
  }
}

function drawCarved(ctx, st) {
  if (st.q <= 0.001) return;
  for (const c of CELLS) {
    if (c.q > st.q) continue;
    const recent = clamp(1 - (st.q - c.q) / 0.1);
    cellCube(ctx, c.i, c.j, c.k, 0.3, 0.1 + 0.35 * recent, 0.75 * recent);
  }
}

// ── flat 2D kernel + its trail on the top face ──
function drawFlat(ctx, env, st) {
  if (st.flatA <= 0.01 && st.flatQ <= 0) return;
  // trail cells
  for (const [key, q] of flatProg) {
    if (q > st.flatQ) continue;
    const [i, j] = key.split(',').map(Number);
    const z = N + 0.03;
    quad(ctx, [proj(i, j, z), proj(i + 1, j, z), proj(i + 1, j + 1, z), proj(i, j + 1, z)], withAlpha(STEEL, 0.16 * st.flatA), null);
  }
  if (st.flatA <= 0.01) return;
  const fx = lerp(2.5, 5.5, clamp(env.phase('flat').p * 1.1)), fy = 2.5, z = N + 0.08;
  const h = 1.5;
  const corners = [proj(fx - h, fy - h, z), proj(fx + h, fy - h, z), proj(fx + h, fy + h, z), proj(fx - h, fy + h, z)];
  ctx.save();
  ctx.globalAlpha *= st.flatA;
  quad(ctx, corners, withAlpha(STEEL, 0.14), withAlpha(STEEL, 0.9), 3);
  // 3x3 grid on the flat kernel
  ctx.strokeStyle = withAlpha(STEEL, 0.5);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 1; i < 3; i++) {
    const u = -h + (i * 2 * h) / 3;
    let a = proj(fx + u, fy - h, z), b = proj(fx + u, fy + h, z);
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    a = proj(fx - h, fy + u, z); b = proj(fx + h, fy + u, z);
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
  }
  ctx.stroke();
  ctx.restore();
}

// ── the 3D kernel cube tool ──
function drawKernel(ctx, t, st) {
  if (st.cubeA <= 0.01) return;
  const { kx, ky, kz } = st;
  const h = 1.5;
  const p = (dx, dy, dz) => proj(kx + dx * h, ky + dy * h, kz + dz * h);
  const c001 = p(-1, -1, 1), c101 = p(1, -1, 1), c111 = p(1, 1, 1), c011 = p(-1, 1, 1);
  const c100 = p(1, -1, -1), c110 = p(1, 1, -1), c010 = p(-1, 1, -1);
  const c000 = p(-1, -1, -1);
  ctx.save();
  ctx.globalAlpha *= st.cubeA;
  // faint volume fill
  quad(ctx, [c001, c101, c111, c011], withAlpha(AMBER, 0.10), null);
  quad(ctx, [c100, c110, c111, c101], withAlpha(AMBER, 0.07), null);
  quad(ctx, [c010, c110, c111, c011], withAlpha(AMBER, 0.05), null);
  // wireframe: visible edges bright, hidden dashed
  glow(ctx, AMBER, 16, () => {
    ctx.strokeStyle = withAlpha(AMBER, 0.95);
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (const f of [[c001, c101, c111, c011], [c100, c110, c111, c101], [c010, c110, c111, c011]]) {
      f.forEach(([x, y], idx) => (idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
    }
    ctx.stroke();
  });
  ctx.setLineDash([5, 6]);
  ctx.strokeStyle = withAlpha(AMBER, 0.35);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const c of [c100, c010, c001]) {
    ctx.moveTo(c000[0], c000[1]);
    ctx.lineTo(c[0], c[1]);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  // 3x3 grid on the top face of the kernel
  ctx.strokeStyle = withAlpha(AMBER, 0.55);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 1; i < 3; i++) {
    const u = -h + (i * 2 * h) / 3;
    let a = p(u, -h, h), b = p(u, h, h);
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    a = p(-h, u, h); b = p(h, u, h);
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
  }
  ctx.stroke();
  // wooden handle rising from the kernel
  const top = proj(kx, ky, kz + h);
  ctx.strokeStyle = WOOD;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(top[0], top[1]);
  ctx.lineTo(top[0] + 22, top[1] - 100);
  ctx.stroke();
  ctx.fillStyle = AMBER_D;
  ctx.beginPath();
  ctx.arc(top[0] + 22, top[1] - 108, 14, 0, 7);
  ctx.fill();
  ctx.strokeStyle = withAlpha(AMBER, 0.8);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

// ── use-case icons + cost-volume slabs (screen space, above the status scrim) ──
function drawIcons(ctx, st) {
  const y = 985;
  if (st.usesA > 0.01) {
    ctx.save();
    ctx.globalAlpha *= st.usesA;
    // video: three stacked frames
    for (let i = 2; i >= 0; i--) {
      rr(ctx, 150 + i * 9, y - 26 - i * 9, 58, 42, 8);
      ctx.fillStyle = withAlpha(AMBER, 0.08);
      ctx.fill();
      ctx.strokeStyle = withAlpha(AMBER, 0.7);
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    // medical: rounded square with a plus
    rr(ctx, 300, y - 30, 56, 56, 12);
    ctx.fillStyle = withAlpha(AMBER, 0.08);
    ctx.fill();
    ctx.strokeStyle = withAlpha(AMBER, 0.7);
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = withAlpha(AMBER, 0.85);
    ctx.fillRect(322, y - 14, 12, 36);
    ctx.fillRect(310, y - 2, 36, 12);
    // voxel: small iso cube
    const ix = 470, iy = y + 6, s2 = 15;
    const ip = (x, yy, z) => [ix + (x - yy) * 0.866 * s2, iy + (x + yy) * 0.5 * s2 - z * s2];
    const a = ip(0, 0, 1), b = ip(1, 0, 1), c = ip(1, 1, 1), d = ip(0, 1, 1);
    const e = ip(1, 0, 0), f = ip(1, 1, 0), g = ip(0, 1, 0);
    quad(ctx, [a, b, c, d], withAlpha(AMBER, 0.12), withAlpha(AMBER, 0.75), 2.5);
    quad(ctx, [e, f, c, b], withAlpha(AMBER, 0.08), withAlpha(AMBER, 0.75), 2.5);
    quad(ctx, [g, f, c, d], withAlpha(AMBER, 0.05), withAlpha(AMBER, 0.75), 2.5);
    ctx.restore();
  }
  if (st.slabsA > 0.01) {
    ctx.save();
    ctx.globalAlpha *= st.slabsA;
    // cost volume: a stack of disparity slabs
    for (let i = 4; i >= 0; i--) {
      const yy = y + 10 - i * 15;
      const pts = [[170, yy], [250, yy - 24], [330, yy], [250, yy + 24]];
      quad(ctx, pts, withAlpha(AMBER, 0.05 + 0.03 * i), withAlpha(AMBER, 0.35 + 0.1 * i), 2);
    }
    ctx.restore();
  }
}

// ── HUD ──
function drawHUD(ctx, t, env, st) {
  text(ctx, 'VOXEL WORKSHOP · BENCH 3', 90, 196, { size: 36, family: 'mono', weight: 700, color: DIM, letterSpacing: 2 });
  const sA = easeOut(clamp(env.phase('slide').p * 1.5));
  text(ctx, '3D convolution', 90, 248, { size: 36, family: 'mono', weight: 700, color: AMBER, alpha: sA });

  if (st.nV >= 0) {
    text(ctx, commas(st.nV), 1000, 245, { size: 72, family: 'mono', weight: 800, color: AMBER, align: 'right' });
    text(ctx, 'weights', 1000, 293, { size: 36, family: 'mono', weight: 700, color: DIM, align: 'right' });
    text(ctx, '32 x 16 x 27', 1000, 345, { size: 36, family: 'mono', weight: 700, color: DIM, align: 'right' });
  }

  let status = 'a chisel for volumes';
  if (env.is('flat')) status = '2D conv · a flat kernel on a surface';
  else if (env.is('slide')) status = 'the cube tours the volume · all carved';
  else if (env.is('numbers')) status = '3x3x3 · 16 in · 32 out · 13,824 weights';
  else if (env.is('uses')) status = 'video · medical voxels · C3D and I3D';
  else if (env.is('stereo')) status = 'cost volume · H x W x D · memory hungry';
  else if (env.is('octree-q')) status = 'what about the empty air?';
  else if (env.reached('octree-a')) status = 'octrees store only what is solid';
  if (!env.is('lock')) {
    rr(ctx, 66, 1038, 948, 68, 16);
    ctx.fillStyle = 'rgba(10,7,4,0.88)';
    ctx.fill();
    text(ctx, status, 90, 1082, { size: 36, family: 'mono', weight: 700, color: DIM });
  }

  if (env.is('lock')) {
    const p = easeOut(clamp(env.phase('lock').p * 2));
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.fillStyle = 'rgba(10,7,4,0.62)';
    ctx.fillRect(0, 100, W, 1050);
    text(ctx, 'two dimensions slide across', W / 2, 1052, { size: 52, family: 'mono', weight: 700, color: INK, align: 'center' });
    glow(ctx, AMBER, 26, () => {
      text(ctx, 'three slide through', W / 2, 1122, { size: 64, family: 'mono', weight: 800, color: AMBER, align: 'center' });
    });
    ctx.restore();
  }
}

export default defineVideo({
  id: 129,
  backdrop: false,
  draw(ctx, t, env) {
    const bg = ctx.createRadialGradient(540, 620, 80, 540, 620, 1100);
    bg.addColorStop(0, BG1);
    bg.addColorStop(0.6, BG0);
    bg.addColorStop(1, '#0A0604');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // bench plank lines, very dim
    ctx.strokeStyle = 'rgba(255,194,61,0.035)';
    ctx.lineWidth = 2;
    for (let y = 120; y < H; y += 96) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y + 30); ctx.stroke();
    }

    const st = state(env, t);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 100, W, 1050);
    ctx.clip();

    // drifting wood shavings
    for (const p of PARTS) {
      const py = 100 + (((p.y - t * p.sp) % 1100) + 1100) % 1100;
      const px = p.x + Math.sin(t * 0.5 + p.ph) * 24;
      ctx.fillStyle = withAlpha(AMBER, 0.10 + 0.08 * Math.sin(t + p.ph));
      ctx.fillRect(px, py, p.s, p.s * 0.6);
    }

    const c = camAt(env);
    ctx.save();
    camera(ctx, { zoom: c.z, x: c.x, y: c.y, t });
    const faces = drawBlock(ctx, st);
    drawCarved(ctx, st);
    drawFaceLines(ctx, faces);
    drawFlat(ctx, env, st);
    drawKernel(ctx, t, st);
    ctx.restore();

    drawIcons(ctx, st);
    drawHUD(ctx, t, env, st);
    ctx.restore();

    vignette(ctx, 0.55);
    grain(ctx, t, 0.04);
  },
});
