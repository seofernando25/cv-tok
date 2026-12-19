// Q104 · "The Tunnel Through the Mountain" — format: highway-skip.
// Top-down satellite view of a massif: a winding switchback road (the residual branch F(x))
// and a straight glowing tunnel (the identity skip x) bored through the range. Light
// particles are the signal: on the road they fade with distance, in the tunnel they arrive
// intact — forward for information, backward (rose) for gradients. Projection gate, bottleneck
// narrows, layer counter 50/101/152, and the merge node F(x) + x are all simulated live.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  rr, text, vignette, glow, withAlpha, pointAlong, polyline,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const TERRAIN = '#070B12';
const CONTOUR = 'rgba(130,160,190,0.13)';
const ROAD_EDGE = 'rgba(220,230,240,0.22)';
const AMBER = '#FFC23D';
const CYAN = '#5CD6FF';
const ROSE = '#FF4F8B';
const CREAM = '#F4F1EA';
const STEEL = '#8A93A3';

// ── paths ──
function smoothPath(ctrl, per = 14) {
  const pts = [];
  const P = [ctrl[0], ...ctrl, ctrl[ctrl.length - 1]];
  for (let i = 1; i < P.length - 2; i++) {
    const p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      const x = 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      pts.push([x, y]);
    }
  }
  pts.push(ctrl[ctrl.length - 1]);
  return pts;
}

const ROAD = smoothPath([[40, 700], [240, 700], [330, 530], [450, 780], [560, 500], [670, 760], [780, 700], [920, 700], [1040, 700]]);
const TUNNEL = [[40, 700], [1040, 700]];
const PORTAL_L = 300, PORTAL_R = 780, MERGE_X = 780, PROJ_X = 700;

// ── terrain ──
function drawTerrain(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0A1018');
  g.addColorStop(0.5, TERRAIN);
  g.addColorStop(1, '#04070C');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // rock speckle
  const r = rng(104);
  for (let i = 0; i < 260; i++) {
    const x = r() * W, y = r() * 1200;
    ctx.fillStyle = `rgba(150,170,190,${0.02 + r() * 0.05})`;
    ctx.fillRect(x, y, 2 + r() * 3, 2 + r() * 3);
  }
  // massif body: soft elevated fill so the range reads as terrain
  const mg = ctx.createRadialGradient(540, 640, 60, 540, 640, 460);
  mg.addColorStop(0, 'rgba(96,122,150,0.20)');
  mg.addColorStop(0.55, 'rgba(70,92,118,0.10)');
  mg.addColorStop(1, 'rgba(70,92,118,0)');
  ctx.fillStyle = mg;
  ctx.save();
  ctx.translate(540, 640);
  ctx.scale(1, 1.5);
  ctx.beginPath();
  ctx.arc(0, 0, 460, 0, TAU);
  ctx.fill();
  ctx.restore();
  // elevation contours around the massif
  ctx.save();
  ctx.strokeStyle = 'rgba(140,170,200,0.22)';
  ctx.lineWidth = 2.5;
  for (let k = 0; k < 8; k++) {
    const rx = 70 + k * 34, ry = 110 + k * 46;
    ctx.beginPath();
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * TAU;
      const wob = 1 + 0.06 * Math.sin(a * 3 + k * 1.7) + 0.04 * Math.sin(a * 5 - k);
      const x = 540 + Math.cos(a) * rx * wob;
      const y = 640 + Math.sin(a) * ry * wob;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.globalAlpha = 0.95 - k * 0.09;
    ctx.stroke();
  }
  ctx.restore();
  // ridge strokes radiating from the summit
  ctx.save();
  ctx.strokeStyle = 'rgba(150,180,210,0.16)';
  ctx.lineWidth = 2;
  const rr2 = rng(9);
  for (let i = 0; i < 14; i++) {
    const a = rr2() * TAU;
    const r0 = 40 + rr2() * 60, r1 = r0 + 90 + rr2() * 160;
    ctx.beginPath();
    ctx.moveTo(540 + Math.cos(a) * r0, 640 + Math.sin(a) * r0 * 1.5);
    ctx.lineTo(540 + Math.cos(a + 0.1) * r1, 640 + Math.sin(a + 0.1) * r1 * 1.5);
    ctx.stroke();
  }
  ctx.restore();
  // summit marker
  ctx.fillStyle = 'rgba(180,200,220,0.25)';
  ctx.beginPath();
  ctx.arc(540, 640, 5, 0, TAU);
  ctx.fill();
}

// ── roads ──
function drawTunnel(ctx, t, env) {
  const drawP = env.reached('hook') ? clamp((env.phase('hook').local - 0.4) / 0.9) : 0;
  if (drawP <= 0) return;
  const boost = env.reached('tunnel') ? 1 : 0.55;
  const pulse = 0.75 + 0.25 * Math.sin(t * 3);
  // bore
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#0A1018';
  ctx.lineWidth = 34;
  ctx.beginPath();
  ctx.moveTo(40, 700);
  ctx.lineTo(lerp(40, 1040, drawP), 700);
  ctx.stroke();
  // glowing center line, brightest between the portals
  const segs = [[40, PORTAL_L, 0.35], [PORTAL_L, PORTAL_R, 1], [PORTAL_R, 1040, 0.35]];
  for (const [x0, x1, k] of segs) {
    if (drawP * 1040 < x0) continue;
    const xe = Math.min(x1, lerp(40, 1040, drawP));
    glow(ctx, CYAN, 16 * boost * pulse, () => {
      ctx.strokeStyle = withAlpha(CYAN, (0.35 + 0.55 * k) * boost);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x0, 700);
      ctx.lineTo(xe, 700);
      ctx.stroke();
    });
  }
  ctx.restore();
  // portals
  if (drawP > 0.35) {
    for (const px of [PORTAL_L, PORTAL_R]) {
      if (lerp(40, 1040, drawP) < px) continue;
      const pp = env.reached('tunnel') ? 0.6 + 0.4 * Math.sin(t * 4 + px) : 0.5;
      ctx.save();
      ctx.strokeStyle = withAlpha(STEEL, 0.9);
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(px, 700, 30, Math.PI, 0);
      ctx.stroke();
      ctx.strokeStyle = withAlpha(CYAN, pp);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px, 700, 38, Math.PI, 0);
      ctx.stroke();
      ctx.restore();
    }
  }
  // extra portal rings for the deep variants
  if (env.reached('depths')) {
    const n = env.cue('depths', 'oh') > 0 ? (env.cue('depths', 'two') > 0 ? 5 : 3) : 1;
    for (let i = 0; i < n; i++) {
      const px = 380 + i * 80;
      ctx.save();
      ctx.strokeStyle = withAlpha(CYAN, 0.5);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px, 700, 24, Math.PI, 0);
      ctx.stroke();
      ctx.restore();
    }
  }
  // projection gate: particles change size after it
  if (env.reached('projection')) {
    const gp = clamp((env.cue('projection', 'projection') - 0.1) / 0.5);
    ctx.save();
    ctx.globalAlpha *= gp;
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(PROJ_X, 664);
    ctx.lineTo(PROJ_X, 736);
    ctx.moveTo(PROJ_X - 14, 664);
    ctx.lineTo(PROJ_X + 14, 664);
    ctx.moveTo(PROJ_X - 14, 736);
    ctx.lineTo(PROJ_X + 14, 736);
    ctx.stroke();
    ctx.restore();
  }
  // tunnel widens after the projection gate (channel depth change)
  if (env.reached('projection-when')) {
    const wp = clamp((env.cue('projection-when', 'handles') - 0.1) / 0.6);
    if (wp > 0) {
      ctx.save();
      ctx.globalAlpha *= wp * 0.5;
      ctx.fillStyle = withAlpha(CYAN, 0.18);
      ctx.beginPath();
      ctx.moveTo(PROJ_X, 700 - 17);
      ctx.lineTo(1040, 700 - 17 - 14 * wp);
      ctx.lineTo(1040, 700 + 17 + 14 * wp);
      ctx.lineTo(PROJ_X, 700 + 17);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawRoad(ctx, t, env) {
  const drawP = env.reached('hook') ? clamp(env.phase('hook').local / 1.1) : 0;
  if (drawP <= 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // asphalt band
  polyline(ctx, ROAD, { color: '#151D29', width: 26, progress: drawP, cap: 'round', join: 'round' });
  // edges
  polyline(ctx, ROAD, { color: 'rgba(220,230,240,0.32)', width: 2.5, progress: drawP });
  // center dashes
  ctx.setLineDash([16, 14]);
  polyline(ctx, ROAD, { color: withAlpha(AMBER, 0.55), width: 3, progress: drawP });
  ctx.setLineDash([]);
  ctx.restore();
  // bottleneck: the road itself pinches between x 500 and 620
  if (env.reached('bottleneck')) {
    const bp = clamp((env.cue('bottleneck', 'reduce') - 0.1) / 0.6);
    if (bp > 0) {
      const inRange = ROAD.filter(([x]) => x > 500 && x < 620);
      ctx.save();
      ctx.globalAlpha *= bp;
      ctx.strokeStyle = withAlpha(ROSE, 0.85);
      ctx.lineWidth = 4;
      const step = Math.max(1, Math.floor(inRange.length / 6));
      let qi = 0;
      for (let i = 0; i < inRange.length; i += step) {
        const q = qi++ / 6;
        const half = 30 - 20 * Math.sin(Math.PI * clamp(q));
        const [x, y] = inRange[i];
        ctx.beginPath();
        ctx.moveTo(x, y - half);
        ctx.lineTo(x, y - 8);
        ctx.moveTo(x, y + 8);
        ctx.lineTo(x, y + half);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

// ── signal particles ──
function drawParticles(ctx, t, env) {
  if (!env.reached('hook')) return;
  const backward = env.reached('gradient-flow') && !env.reached('general');
  // forward traffic: amber on the road (fades with distance), cyan in the tunnel (intact)
  if (!backward) {
    for (let i = 0; i < 14; i++) {
      const s = (t * 0.05 + i / 14) % 1;
      const [x, y] = pointAlong(ROAD, s);
      const inNarrow = x > 500 && x < 620 && env.reached('bottleneck');
      const a = (1 - 0.75 * s) * 0.9;
      ctx.fillStyle = withAlpha(AMBER, a);
      ctx.beginPath();
      ctx.arc(x, y, inNarrow ? 3 : 5, 0, TAU);
      ctx.fill();
    }
    for (let i = 0; i < 10; i++) {
      const s = (t * 0.11 + i / 10) % 1;
      const [x, y] = pointAlong(TUNNEL, s);
      const big = env.reached('projection') && x > PROJ_X;
      glow(ctx, CYAN, 10, () => {
        ctx.fillStyle = withAlpha(CYAN, 0.95);
        ctx.beginPath();
        ctx.arc(x, y, big ? 9 : 6, 0, TAU);
        ctx.fill();
      });
    }
  } else {
    // backward gradient: rose, right to left; road fades fast, tunnel stays bright
    for (let i = 0; i < 12; i++) {
      const b = (t * 0.06 + i / 12) % 1;
      const [x, y] = pointAlong(ROAD, 1 - b);
      ctx.fillStyle = withAlpha(ROSE, (1 - 0.85 * b) * 0.9);
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, TAU);
      ctx.fill();
    }
    for (let i = 0; i < 9; i++) {
      const b = (t * 0.12 + i / 9) % 1;
      const [x, y] = pointAlong(TUNNEL, 1 - b);
      glow(ctx, ROSE, 10, () => {
        ctx.fillStyle = withAlpha(ROSE, 0.95);
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, TAU);
        ctx.fill();
      });
    }
  }
}

// ── merge node ──
function drawMerge(ctx, t, env) {
  if (!env.reached('merge')) return;
  const p = clamp((env.cue('merge', 'merges') - 0.1) / 0.5);
  if (p <= 0) return;
  const k = easeOutBack(p);
  ctx.save();
  ctx.translate(MERGE_X, 700);
  ctx.scale(k, k);
  glow(ctx, CYAN, 24, () => {
    ctx.fillStyle = '#0C1420';
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 4;
    ctx.stroke();
    // plus sign drawn as shapes
    ctx.fillStyle = CREAM;
    ctx.fillRect(-14, -4, 28, 8);
    ctx.fillRect(-4, -14, 8, 28);
  });
  ctx.restore();
  if (env.reached('add-merge')) {
    const ap = clamp((env.cue('add-merge', 'add') - 0.1) / 0.5);
    ctx.save();
    ctx.globalAlpha *= ap;
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = withAlpha(CREAM, 0.5);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(MERGE_X, 700, 62, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
}

// ── text helpers ──
function tag(ctx, str, x, y, o = {}) {
  const { size = 40, col = CREAM, align = 'center', p = 1, alpha = 1, weight = 700, family = 'mono' } = o;
  if (p <= 0 || alpha <= 0) return;
  const k = easeOut(clamp(p));
  text(ctx, str, x, y + (1 - k) * 14, { size, weight, family, color: col, align, alpha: alpha * k });
}

// ── beat overlays (upper band y 150-420, labels near the roads) ──
function drawOverlays(ctx, t, env) {
  // persistent tag
  if (env.reached('hook') && !env.reached('lock')) {
    tag(ctx, 'RESNET · 2015', 70, 196, { size: 36, col: 'rgba(244,241,234,0.55)', align: 'left', p: 1 });
  }
  // hook: name the two paths as they draw
  if (env.is('hook')) {
    tag(ctx, 'the road', 400, 470, { size: 40, col: AMBER, p: clamp(env.cue('hook', 'road') / 0.4) });
    tag(ctx, 'the tunnel', 540, 790, { size: 40, col: CYAN, p: clamp(env.cue('hook', 'tunnel') / 0.4) });
  }
  // problem: deeper = worse chart
  if (env.is('problem') || env.is('degradation')) {
    const a = env.is('problem') ? clamp(env.phase('problem').local / 0.4) : 1 - clamp(env.phase('degradation').local / 0.4);
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha *= a;
      const x0 = 700, y0 = 380, w = 300, h = 170;
      ctx.strokeStyle = 'rgba(244,241,234,0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0, y0 - h);
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + w, y0);
      ctx.stroke();
      // error rising with depth
      const lp = clamp((env.cue('problem', 'worse') - 0.1) / 0.8);
      ctx.strokeStyle = ROSE;
      ctx.lineWidth = 5;
      ctx.beginPath();
      const n = 24;
      for (let i = 0; i <= n * lp; i++) {
        const q = i / n;
        const x = x0 + q * w;
        const y = y0 - (0.15 + 0.8 * q * q) * h;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
      tag(ctx, 'deeper = worse', x0 + w / 2, y0 + 44, { size: 40, col: ROSE, p: lp });
      tag(ctx, 'layers', x0 + w + 10, y0 + 8, { size: 36, col: 'rgba(244,241,234,0.6)', align: 'right', p: a });
      ctx.restore();
    }
  }
  // degradation: signal meter draining along the road
  if (env.is('degradation')) {
    const sp = clamp((env.cue('degradation', 'signal') - 0.1) / 0.8);
    for (let i = 0; i < 6; i++) {
      const [x, y] = pointAlong(ROAD, 0.12 + i * 0.13);
      const h = (1 - i * 0.15) * 60 * sp;
      ctx.fillStyle = withAlpha(ROSE, 0.85);
      ctx.fillRect(x - 8, y + 40, 16, h);
    }
    tag(ctx, 'signal fades', 450, 880, { size: 40, col: ROSE, p: sp });
  }
  // idea + residual: the block schematic up top
  if (env.is('idea') || env.is('residual') || env.is('block-tour') || env.is('x-path')) {
    const a = env.is('idea') ? clamp(env.phase('idea').local / 0.4)
      : env.is('x-path') ? 1 - clamp(env.phase('x-path').local / 0.4)
      : 1;
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha *= a;
      const y = 300;
      // input x
      const inP = env.is('idea') ? clamp(env.phase('idea').local / 0.5) : 1;
      rr(ctx, 120, y - 34, 110, 68, 12);
      ctx.fillStyle = '#0C1420';
      ctx.fill();
      ctx.strokeStyle = withAlpha(CREAM, 0.7);
      ctx.lineWidth = 3;
      ctx.stroke();
      tag(ctx, 'x', 175, y + 14, { size: 44, col: CREAM, p: inP, weight: 800 });
      // split
      ctx.strokeStyle = withAlpha(CREAM, 0.6);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(230, y);
      ctx.lineTo(300, y);
      ctx.moveTo(300, y);
      ctx.lineTo(360, y - 70);
      ctx.moveTo(300, y);
      ctx.lineTo(360, y + 70);
      ctx.stroke();
      // F(x) branch (upper)
      const fP = env.reached('residual') ? clamp((env.cue('residual', 'correction') - 0.1) / 0.5) : 0;
      rr(ctx, 360, y - 104, 170, 68, 12);
      ctx.fillStyle = '#1A1408';
      ctx.fill();
      ctx.strokeStyle = withAlpha(AMBER, 0.9);
      ctx.lineWidth = 3;
      ctx.stroke();
      tag(ctx, 'F(x)', 445, y - 56, { size: 44, col: AMBER, p: fP, weight: 800 });
      tag(ctx, 'learned branch', 548, y - 64, { size: 36, col: withAlpha(AMBER, 0.8), p: fP, align: 'left' });
      // identity (lower, straight)
      const iP = env.reached('residual') ? clamp((env.cue('residual', 'identity') - 0.1) / 0.5) : 0;
      ctx.strokeStyle = withAlpha(CYAN, 0.9);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(360, y + 70);
      ctx.lineTo(560, y + 70);
      ctx.stroke();
      tag(ctx, 'x  identity', 460, y + 116, { size: 36, col: CYAN, p: iP });
      // plus node
      const plusP = env.reached('residual') ? clamp((env.cue('residual', 'plus') - 0.1) / 0.4) : 0;
      if (plusP > 0) {
        ctx.save();
        ctx.translate(600, y);
        ctx.scale(easeOutBack(plusP), easeOutBack(plusP));
        ctx.fillStyle = '#0C1420';
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = CREAM;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = CREAM;
        ctx.fillRect(-12, -3.5, 24, 7);
        ctx.fillRect(-3.5, -12, 7, 24);
        ctx.restore();
        // wires into the plus
        ctx.strokeStyle = withAlpha(AMBER, 0.8);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(530, y - 70);
        ctx.lineTo(574, y - 18);
        ctx.stroke();
        ctx.strokeStyle = withAlpha(CYAN, 0.8);
        ctx.beginPath();
        ctx.moveTo(560, y + 70);
        ctx.lineTo(586, y + 20);
        ctx.stroke();
      }
      // output + activation
      const outP = env.reached('residual') ? clamp((env.cue('residual', 'activation') - 0.1) / 0.5) : 0;
      if (outP > 0) {
        ctx.strokeStyle = withAlpha(CREAM, 0.7);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(626, y);
        ctx.lineTo(700, y);
        ctx.stroke();
        rr(ctx, 700, y - 34, 190, 68, 12);
        ctx.fillStyle = '#0C1420';
        ctx.fill();
        ctx.strokeStyle = withAlpha(CREAM, 0.7);
        ctx.stroke();
        tag(ctx, 'F(x) + x', 795, y + 14, { size: 40, col: CREAM, p: outP, weight: 800 });
        tag(ctx, 'then activation', 795, y + 62, { size: 36, col: 'rgba(244,241,234,0.7)', p: outP });
      }
      ctx.restore();
    }
  }
  // block-tour: stations along the switchback road
  if (env.is('block-tour')) {
    const names = ['conv', 'norm', 'act', 'conv', 'norm'];
    const base = clamp((env.cue('block-tour', 'runs') - 0.1) / 0.4);
    for (let i = 0; i < 5; i++) {
      const p = clamp(base * 5 - i * 0.8);
      if (p <= 0) continue;
      const [x, y] = pointAlong(ROAD, 0.18 + i * 0.11);
      ctx.save();
      ctx.globalAlpha *= p;
      ctx.fillStyle = '#0C1420';
      ctx.beginPath();
      ctx.arc(x, y, 15, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
      tag(ctx, names[i], x, y - 30, { size: 36, col: AMBER, p });
    }
    tag(ctx, 'the residual branch', 540, 880, { size: 40, col: AMBER, p: clamp((env.cue('block-tour', 'branch') - 0.1) / 0.5) });
  }
  // x-path: the identity dot riding the tunnel
  if (env.is('x-path')) {
    const s = (t * 0.25) % 1;
    const [x, y] = pointAlong(TUNNEL, s);
    glow(ctx, CYAN, 14, () => {
      ctx.fillStyle = CYAN;
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, TAU);
      ctx.fill();
    });
    tag(ctx, 'x', x, y - 26, { size: 40, col: CYAN, p: 1, weight: 800 });
    tag(ctx, 'x in, x out', 540, 250, { size: 44, col: CYAN, p: clamp(env.phase('x-path').local / 0.4) });
  }
  // tunnel beat
  if (env.is('tunnel')) {
    tag(ctx, 'identity skip', 540, 636, { size: 44, col: CYAN, p: clamp((env.cue('tunnel', 'identity') - 0.1) / 0.5), weight: 800 });
    tag(ctx, 'straight through', 540, 250, { size: 44, col: CREAM, p: clamp((env.cue('tunnel', 'bored') - 0.1) / 0.5) });
  }
  // merge beat labels
  if (env.is('merge')) {
    tag(ctx, 'F(x) + x', MERGE_X, 600, { size: 44, col: CREAM, p: clamp((env.cue('merge', 'merges') - 0.1) / 0.5), weight: 800 });
    tag(ctx, 'merge', 540, 250, { size: 44, col: CREAM, p: clamp(env.phase('merge').local / 0.4) });
  }
  if (env.is('add-merge')) {
    tag(ctx, 'one add', MERGE_X, 596, { size: 40, col: CREAM, p: clamp((env.cue('add-merge', 'add') - 0.1) / 0.4) });
    tag(ctx, 'no new weights', MERGE_X, 830, { size: 40, col: CYAN, p: clamp((env.cue('add-merge', 'weights') - 0.1) / 0.4) });
  }
  // small-residual: mini graph up top
  if (env.is('small-residual')) {
    const a = clamp(env.phase('small-residual').local / 0.4);
    const wp = clamp((env.cue('small-residual', 'small') - 0.1) / 0.7);
    ctx.save();
    ctx.globalAlpha *= a;
    const x0 = 240, y0 = 360, w = 560, h = 140;
    ctx.strokeStyle = 'rgba(244,241,234,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + w, y0);
    ctx.stroke();
    // identity: straight
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + w, y0 - h * 0.5);
    ctx.stroke();
    // F(x): small wave around it
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i <= 40 * wp; i++) {
      const q = i / 40;
      const x = x0 + q * w;
      const y = y0 - h * 0.5 * q + Math.sin(q * 14) * 14 * (1 - q * 0.5);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
    tag(ctx, 'F(x) small', x0 + w - 10, y0 - h * 0.5 - 40, { size: 36, col: AMBER, align: 'right', p: wp });
    tag(ctx, 'out = x + small', x0 + w / 2, y0 + 56, { size: 40, col: CYAN, p: clamp((env.cue('small-residual', 'preserves') - 0.1) / 0.5) });
    ctx.restore();
  }
  // projection labels
  if (env.is('projection')) {
    tag(ctx, '1x1 projection', PROJ_X, 620, { size: 40, col: AMBER, p: clamp((env.cue('projection', 'projection') - 0.1) / 0.5) });
    tag(ctx, 'shape change', 540, 250, { size: 44, col: CREAM, p: clamp((env.cue('projection', 'shapes') - 0.1) / 0.5) });
  }
  if (env.is('projection-when')) {
    tag(ctx, 'scale or depth', PROJ_X + 60, 830, { size: 40, col: AMBER, p: clamp((env.cue('projection-when', 'handles') - 0.1) / 0.5) });
  }
  // bottleneck label
  if (env.is('bottleneck')) {
    tag(ctx, 'bottleneck', 560, 440, { size: 40, col: ROSE, p: clamp((env.cue('bottleneck', 'reduce') - 0.1) / 0.5) });
    tag(ctx, 'narrow, then expand', 540, 250, { size: 44, col: CREAM, p: clamp((env.cue('bottleneck', 'narrower') - 0.1) / 0.5) });
  }
  // depths counter
  if (env.is('depths')) {
    let val = 50;
    if (env.cue('depths', 'oh') > 0) val = 101;
    if (env.cue('depths', 'two') > 0) val = 152;
    const pop = 1 + 0.15 * Math.max(0, Math.sin(t * 6)) * (env.cue('depths', 'two') > 0 && env.cue('depths', 'two') < 0.4 ? 1 : 0);
    ctx.save();
    ctx.translate(880, 280);
    ctx.scale(pop, pop);
    glow(ctx, AMBER, 18, () => {
      text(ctx, String(val), 0, 0, { size: 84, weight: 800, family: 'mono', color: AMBER, align: 'center' });
    });
    ctx.restore();
    tag(ctx, 'layers', 880, 330, { size: 36, col: 'rgba(244,241,234,0.7)', p: 1 });
  }
  // gradient-flow labels
  if (env.is('gradient-flow')) {
    tag(ctx, 'gradient', 540, 850, { size: 44, col: ROSE, p: clamp((env.cue('gradient-flow', 'gradient') - 0.1) / 0.5), weight: 800 });
    // left arrow drawn as shapes
    const ap = clamp((env.cue('gradient-flow', 'gradient') - 0.1) / 0.5);
    if (ap > 0) {
      ctx.save();
      ctx.globalAlpha *= ap;
      ctx.fillStyle = ROSE;
      ctx.beginPath();
      ctx.moveTo(340, 836);
      ctx.lineTo(370, 822);
      ctx.lineTo(370, 850);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(370, 832, 50, 8);
      ctx.restore();
    }
    tag(ctx, 'backward pass', 540, 250, { size: 44, col: CREAM, p: clamp(env.phase('gradient-flow').local / 0.4) });
  }
  // general: three plaques in two rows
  if (env.is('general')) {
    const items = [
      ['conv nets', 300, 940, 280, 'conv'],
      ['flow models', 780, 940, 300, 'flow'],
      ['vision transformers', 540, 1032, 460, 'vision'],
    ];
    for (const [name, x, y, w, needle] of items) {
      const p = clamp((env.cue('general', needle) - 0.1) / 0.5);
      if (p <= 0) continue;
      ctx.save();
      ctx.globalAlpha *= easeOut(p);
      rr(ctx, x - w / 2, y, w, 76, 16);
      ctx.fillStyle = '#0C1420';
      ctx.fill();
      ctx.strokeStyle = withAlpha(CYAN, 0.7);
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
      tag(ctx, name, x, y + 50, { size: 36, col: CREAM, p });
    }
  }
  // lock: end lines
  if (env.is('lock')) {
    tag(ctx, 'LEARN THE CORRECTION.', 540, 300, { size: 72, col: CREAM, p: clamp(env.cue('lock', 'correction') / 0.5), weight: 800, family: 'display' });
    tag(ctx, 'KEEP THE TUNNEL OPEN.', 540, 396, { size: 56, col: CYAN, p: clamp(env.cue('lock', 'tunnel') / 0.5), weight: 800, family: 'display' });
  }
}

// ── main ──
export default defineVideo({
  id: 104,
  accent: 'sky',
  backdrop: false,
  draw(ctx, t, env) {
    ctx.save();
    ctx.translate(Math.sin(t * 0.17) * 5, Math.cos(t * 0.13) * 4);
    drawTerrain(ctx, t);
    drawTunnel(ctx, t, env);
    drawRoad(ctx, t, env);
    drawParticles(ctx, t, env);
    drawMerge(ctx, t, env);
    drawOverlays(ctx, t, env);
    ctx.restore();
    vignette(ctx, 0.55);
  },
});
