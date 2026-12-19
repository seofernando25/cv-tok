// Q153 · "Three Tracks, One Bowl" — newton-contours.
// A night topographic map of a quadratic bowl, L(b) = 0.5 * (b0^2 + (6/17) * b1^2).
// Screen mapping (portrait fit): x = b0 (steep axis), y = -b1 (shallow axis, long axis
// vertical), scale 225 px/unit, center (540, 650). The three optimizer paths are REALLY
// simulated at module load:
//   GD       eta=0.5                  contracts b0 error x0.5/step, b1 error x14/17/step
//   Momentum alpha=0.4, gamma=0.5     overshoots and oscillates across the valley
//   Newton   exact for quadratics: one step from any start to the minimum
//   Ghost    eta=2.5 (> 2/lambda_max): diverges — shown for the convergence bound.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack,
  rr, text, polyline, particles, grain, vignette, withAlpha,
} from '../lib/kit.js';

const MONO = 'Menlo, Consolas, "Courier New", monospace';
const UI = 'Helvetica, Arial, sans-serif';
const ICE = '#BFE0FF';
const ICE_DIM = '#7FA8CC';
const AMBER = '#FFC23D';
const ROSE = '#FF4F8B';
const LIME = '#C6FF3D';
const RED = '#FF5A5A';
const SKY = '#5CD6FF';
const INK = '#EAF2FB';
const OUTLINE = '#070D18';

// ── real simulation ──
const H0 = 1, H1 = 6 / 17;
const START = [-1.8, 1.6]; // [b0, b1] — outside the outermost contour (off-piste start)
const S = 225, CX = 540, CY = 650;
const scr = ([b0, b1]) => [CX + b0 * S, CY - b1 * S];

function gdPath(eta, steps) {
  let b = [...START];
  const pts = [[...b]];
  for (let k = 0; k < steps; k++) {
    b = [b[0] - eta * H0 * b[0], b[1] - eta * H1 * b[1]];
    pts.push([...b]);
  }
  return pts.map(scr);
}
function momPath(alpha, gamma, steps) {
  let b = [...START], v = [0, 0];
  const pts = [[...b]];
  for (let k = 0; k < steps; k++) {
    v = [gamma * v[0] - alpha * H0 * b[0], gamma * v[1] - alpha * H1 * b[1]];
    b = [b[0] + v[0], b[1] + v[1]];
    pts.push([...b]);
  }
  return pts.map(scr);
}
const GD = gdPath(0.5, 18);
const MOM = momPath(0.4, 0.5, 20);
const NEWTON = [scr(START), [CX, CY]];
const GHOST = gdPath(2.5, 4);
const LEVELS = [0.06, 0.15, 0.28, 0.45, 0.65, 0.85];
const START_PX = scr(START); // [304, 436]

// ── helpers ──
function since(env, key, ramp = 0.6) {
  if (!env.reached(key)) return 0;
  if (env.key === key) return easeOut(clamp(env.phase(key).local / ramp));
  return 1;
}
function groupAlpha(env, keys) {
  const idx = env.beatIndex;
  const idxs = keys.map((k) => env.beats.findIndex((b) => b.key === k));
  const first = Math.min(...idxs), last = Math.max(...idxs);
  if (idx >= first && idx <= last) return idx === first ? easeOut(clamp(env.phase(env.current.key).local / 0.35)) : 1;
  if (idx === last + 1) return 1 - easeOut(clamp(env.phase(env.current.key).local / 0.3));
  return 0;
}
function partialPath(ctx, pts, f, opts) {
  const ff = clamp(f, 0, pts.length - 1);
  const n = Math.floor(ff);
  const frac = ff - n;
  const draw = pts.slice(0, n + 1);
  if (n < pts.length - 1 && frac > 0) {
    draw.push([lerp(pts[n][0], pts[n + 1][0], frac), lerp(pts[n][1], pts[n + 1][1], frac)]);
  }
  if (draw.length >= 2) polyline(ctx, draw, opts);
  return draw[draw.length - 1];
}
function skier(ctx, x, y, col, active) {
  ctx.save();
  ctx.shadowColor = col;
  ctx.shadowBlur = active ? 26 : 12;
  ctx.beginPath();
  ctx.arc(x, y, 11, 0, Math.PI * 2);
  ctx.fillStyle = col;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(x, y, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();
}
function outlined(ctx, str, x, y, opts) {
  text(ctx, str, x, y, { stroke: OUTLINE, strokeWidth: 7, ...opts });
}

export default defineVideo({
  id: 153,
  backdrop: false,
  draw(ctx, t, env) {
    const k = env.key;
    // ── night sky background ──
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0C1626');
    bg.addColorStop(0.5, '#070D18');
    bg.addColorStop(1, '#04070D');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const moon = ctx.createRadialGradient(880, 260, 30, 880, 260, 560);
    moon.addColorStop(0, withAlpha(SKY, 0.10));
    moon.addColorStop(1, withAlpha(SKY, 0));
    ctx.fillStyle = moon;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(191,224,255,0.05)';
    ctx.lineWidth = 2;
    for (let x = 48; x < W; x += 96) {
      ctx.beginPath(); ctx.moveTo(x, 120); ctx.lineTo(x, 1150); ctx.stroke();
    }
    for (let y = 144; y < 1150; y += 96) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    const mapIn = k === 'hook' ? easeOut(clamp(env.phase('hook').local / 0.7)) : 1;

    // ── contour ellipses (long axis vertical) ──
    ctx.save();
    ctx.globalAlpha *= mapIn;
    LEVELS.forEach((c, i) => {
      const ah = Math.sqrt(2 * c) * S;
      const av = Math.sqrt(2 * c) * S * Math.sqrt(17 / 6);
      ctx.beginPath();
      ctx.ellipse(CX, CY, ah, av, 0, 0, Math.PI * 2);
      ctx.strokeStyle = withAlpha(ICE, 0.16 + 0.05 * i);
      ctx.lineWidth = i === LEVELS.length - 1 ? 3.5 : 2.5;
      ctx.stroke();
    });
    ctx.restore();

    // ── map furniture (from setup on) ──
    const labA = since(env, 'setup', 0.8) * mapIn;
    if (labA > 0.01) {
      ctx.save();
      ctx.globalAlpha *= labA;
      // contour labels, inside right edge, staggered
      outlined(ctx, 'L = 0.15', 628, 770, { size: 36, family: MONO, weight: 700, color: ICE_DIM, align: 'right' });
      outlined(ctx, 'L = 0.45', 709, 840, { size: 36, family: MONO, weight: 700, color: ICE_DIM, align: 'right' });
      outlined(ctx, 'L = 0.85', 777, 910, { size: 36, family: MONO, weight: 700, color: ICE_DIM, align: 'right' });
      // HUD top-left
      outlined(ctx, 'H = diag(1, 6/17)', 80, 176, { size: 36, family: MONO, weight: 700, color: withAlpha(SKY, 0.85) });
      outlined(ctx, 'eta = 0.5', 80, 222, { size: 36, family: MONO, weight: 700, color: withAlpha(SKY, 0.85) });
      // compass top-right
      ctx.beginPath();
      ctx.arc(950, 190, 30, 0, Math.PI * 2);
      ctx.strokeStyle = withAlpha(ICE, 0.4);
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(950, 214); ctx.lineTo(950, 166);
      ctx.strokeStyle = withAlpha(SKY, 0.8);
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(950, 160); ctx.lineTo(942, 176); ctx.lineTo(958, 176);
      ctx.closePath();
      ctx.fillStyle = withAlpha(SKY, 0.8);
      ctx.fill();
      text(ctx, 'N', 950, 262, { size: 36, weight: 800, family: UI, color: withAlpha(ICE, 0.7), align: 'center' });
      ctx.restore();
    }

    // ── minimum flag (slanted pole so the GD crawl stays clear) ──
    const flagA = since(env, 'setup', 0.7) * mapIn;
    if (flagA > 0.01) {
      ctx.save();
      ctx.globalAlpha *= flagA;
      const pulse = 0.5 + 0.5 * Math.sin(t * 3);
      ctx.beginPath();
      ctx.arc(CX, CY, 24 + 8 * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = withAlpha(SKY, 0.25 + 0.25 * pulse);
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(CX, CY);
      ctx.lineTo(CX + 22, CY - 62);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.stroke();
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? INK : '#1A2433';
        ctx.fillRect(CX + 22 + c * 19, CY - 62 + r * 15, 19, 15);
      }
      ctx.strokeStyle = withAlpha(INK, 0.8);
      ctx.lineWidth = 2;
      ctx.strokeRect(CX + 22, CY - 62, 57, 30);
      ctx.restore();
    }

    // ── start gate ──
    const gateA = k === 'hook' ? easeOutBack(clamp(env.phase('hook').local / 0.5)) : 1;
    if (gateA > 0.01) {
      ctx.save();
      ctx.globalAlpha *= clamp(gateA * 1.2) * mapIn;
      ctx.translate(START_PX[0], START_PX[1]);
      ctx.scale(Math.max(0.01, gateA), Math.max(0.01, gateA));
      ctx.translate(-START_PX[0], -START_PX[1]);
      ctx.strokeStyle = withAlpha(ICE, 0.85);
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(105, 290); ctx.lineTo(105, 256);
      ctx.moveTo(165, 290); ctx.lineTo(165, 256);
      ctx.stroke();
      ctx.fillStyle = withAlpha(SKY, 0.9);
      ctx.fillRect(105, 256, 60, 22);
      outlined(ctx, 'START', 185, 268, { size: 36, weight: 800, family: UI, color: SKY });
      ctx.restore();
    }

    // ── paths ──
    let gdF = 0, momF = 0, newF = 0;
    if (k === 'gd') gdF = clamp(env.phase('gd').local / (env.phase('gd').dur * 0.55)) * (GD.length - 1);
    else if (env.reached('momentum')) gdF = GD.length - 1;
    if (k === 'momentum') momF = clamp(env.phase('momentum').local / (env.phase('momentum').dur * 0.6)) * (MOM.length - 1);
    else if (env.reached('newton')) momF = MOM.length - 1;
    if (k === 'newton') newF = easeOut(clamp(env.phase('newton').local / 0.35));
    else if (env.reached('numbers')) newF = 1;

    let gdHead = null, momHead = null, newHead = null;
    if (gdF > 0) gdHead = partialPath(ctx, GD, gdF, { color: withAlpha(AMBER, 0.95), width: 7, cap: 'round' });
    if (momF > 0) momHead = partialPath(ctx, MOM, momF, { color: withAlpha(ROSE, 0.95), width: 7, cap: 'round' });
    if (newF > 0) {
      newHead = partialPath(ctx, NEWTON, newF, { color: withAlpha(LIME, 0.95), width: 8, cap: 'round' });
      if (k === 'newton') {
        const local = env.phase('newton').local;
        const rp = clamp((local - 0.35) / 0.7);
        if (rp > 0 && rp < 1) {
          ctx.save();
          ctx.globalAlpha *= (1 - rp);
          ctx.beginPath();
          ctx.arc(CX, CY, 30 + rp * 150, 0, Math.PI * 2);
          ctx.strokeStyle = LIME;
          ctx.lineWidth = 8 * (1 - rp);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // ── ghost divergence (bound beat) — under the labels ──
    const boundA = groupAlpha(env, ['bound']);
    if (boundA > 0.01) {
      const local = env.phase('bound').local;
      const gf = clamp(local / (env.phase('bound').dur * 0.5)) * (GHOST.length - 1);
      ctx.save();
      ctx.globalAlpha *= boundA;
      ctx.beginPath();
      ctx.rect(0, 120, W, 1030);
      ctx.clip();
      partialPath(ctx, GHOST, gf, { color: withAlpha(RED, 0.8), width: 6, dash: [16, 12], cap: 'round' });
      ctx.restore();
    }

    // ── skiers ──
    const poised = [[135, 306], [157, 322], [113, 322]];
    const bob = (i) => Math.sin(t * 3 + i * 2) * 3;
    if (gdHead) skier(ctx, gdHead[0], gdHead[1], AMBER, k === 'gd');
    else if (env.reached('hook')) skier(ctx, poised[0][0], poised[0][1] + bob(0), AMBER, false);
    if (momHead) skier(ctx, momHead[0], momHead[1], ROSE, k === 'momentum');
    else if (env.reached('hook')) skier(ctx, poised[1][0], poised[1][1] + bob(1), ROSE, false);
    if (newHead) skier(ctx, newHead[0], newHead[1], LIME, k === 'newton');
    else if (env.reached('hook')) skier(ctx, poised[2][0], poised[2][1] + bob(2), LIME, false);

    // hook mystery badge
    if (k === 'hook') {
      const p = easeOutBack(clamp((env.phase('hook').local - 0.4) / 0.4));
      if (p > 0) {
        ctx.save();
        ctx.translate(135, 216);
        ctx.scale(Math.max(0.01, p), Math.max(0.01, p));
        outlined(ctx, '?', 0, 0, { size: 64, weight: 800, family: UI, color: SKY, align: 'center' });
        ctx.restore();
      }
    }

    // ── path labels (cue-synced) ──
    const gdLab = easeOutBack(clamp(env.cue('gd', 'gradient') / 0.4));
    if (gdLab > 0) {
      ctx.save();
      ctx.globalAlpha *= clamp(gdLab * 1.4);
      outlined(ctx, 'GRADIENT DESCENT', 490, 620, { size: 40, weight: 800, family: UI, color: AMBER, align: 'right' });
      ctx.restore();
    }
    const momLab = easeOutBack(clamp(env.cue('momentum', 'momentum') / 0.4));
    if (momLab > 0) {
      ctx.save();
      ctx.globalAlpha *= clamp(momLab * 1.4);
      outlined(ctx, 'MOMENTUM', 620, 580, { size: 40, weight: 800, family: UI, color: ROSE });
      outlined(ctx, 'overshoots', 620, 626, { size: 36, weight: 700, family: UI, color: withAlpha(ROSE, 0.85) });
      ctx.restore();
    }
    const newLab = easeOutBack(clamp(env.cue('newton', 'newton') / 0.4));
    if (newLab > 0) {
      ctx.save();
      ctx.globalAlpha *= clamp(newLab * 1.4);
      outlined(ctx, 'NEWTON', 856, 470, { size: 40, weight: 800, family: UI, color: LIME });
      outlined(ctx, '1 STEP', 856, 516, { size: 36, weight: 800, family: UI, color: withAlpha(LIME, 0.85) });
      ctx.restore();
    }

    // ── numbers HUD (numbers beat) ──
    const numA = groupAlpha(env, ['numbers']);
    if (numA > 0.01) {
      ctx.save();
      ctx.globalAlpha *= numA;
      rr(ctx, 80, 890, 500, 220, 16);
      ctx.fillStyle = 'rgba(7,13,24,0.92)';
      ctx.fill();
      ctx.strokeStyle = withAlpha(AMBER, 0.7);
      ctx.lineWidth = 3;
      ctx.stroke();
      text(ctx, 'GD WITH eta = 0.5', 104, 940, { size: 36, weight: 800, family: UI, color: AMBER });
      text(ctx, 'b0: x 0.5 / step', 104, 996, { size: 36, family: MONO, weight: 700, color: INK });
      text(ctx, 'b1: x 14/17 / step', 104, 1046, { size: 36, family: MONO, weight: 700, color: INK });
      text(ctx, 'crawls along the valley', 104, 1092, { size: 36, weight: 600, family: UI, color: withAlpha(ICE, 0.7) });
      ctx.restore();
    }

    // ── bound panel (bound beat) ──
    if (boundA > 0.01) {
      ctx.save();
      ctx.globalAlpha *= boundA;
      outlined(ctx, 'DIVERGES', 1000, 706, { size: 40, weight: 800, family: UI, color: RED, align: 'right' });
      rr(ctx, 80, 890, 500, 220, 16);
      ctx.fillStyle = 'rgba(7,13,24,0.92)';
      ctx.fill();
      ctx.strokeStyle = withAlpha(RED, 0.7);
      ctx.lineWidth = 3;
      ctx.stroke();
      text(ctx, 'CONVERGENCE BOUND', 104, 940, { size: 36, weight: 800, family: UI, color: SKY });
      text(ctx, '0 < eta < 2 / lmax', 104, 996, { size: 36, family: MONO, weight: 700, color: INK });
      text(ctx, 'eta = 2.5 diverges', 104, 1046, { size: 36, family: MONO, weight: 700, color: RED });
      text(ctx, 'lmax = top eigenvalue', 104, 1092, { size: 36, weight: 600, family: UI, color: withAlpha(ICE, 0.7) });
      ctx.restore();
    }

    // ── end legend ──
    const endA = groupAlpha(env, ['end']);
    if (endA > 0.01) {
      ctx.save();
      ctx.globalAlpha *= endA;
      ctx.fillStyle = `rgba(4,7,13,${0.6 * endA})`;
      ctx.fillRect(0, 120, W, 1030);
      rr(ctx, 140, 886, 780, 250, 20);
      ctx.fillStyle = 'rgba(7,13,24,0.95)';
      ctx.fill();
      ctx.strokeStyle = withAlpha(SKY, 0.8);
      ctx.lineWidth = 4;
      ctx.stroke();
      text(ctx, 'READ THE TRACKS', 530, 942, { size: 44, weight: 800, family: UI, color: SKY, align: 'center', letterSpacing: 4 });
      const rows = [
        { y: 1000, col: AMBER, txt: 'CRAWL = GRADIENT DESCENT' },
        { y: 1064, col: ROSE, txt: 'ZIGZAG = MOMENTUM' },
        { y: 1128, col: LIME, txt: 'ONE JUMP = NEWTON' },
      ];
      rows.forEach((r, i) => {
        const p = easeOutBack(clamp((env.phase('end').local - 0.25 - i * 0.22) / 0.4));
        if (p <= 0) return;
        ctx.save();
        ctx.globalAlpha *= clamp(p * 1.4);
        ctx.translate((1 - p) * -80, 0);
        ctx.beginPath();
        ctx.moveTo(180, r.y - 12);
        ctx.lineTo(264, r.y - 12);
        ctx.strokeStyle = r.col;
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.stroke();
        text(ctx, r.txt, 292, r.y, { size: 36, weight: 800, family: UI, color: INK });
        ctx.restore();
      });
      ctx.restore();
    }

    // ── snow + finish ──
    particles(ctx, t, { n: 46, seed: 153, colour: '#DCE8FF', area: [0, 120, W, 1030], speed: 26, size: 2.6, alpha: 0.3, dir: [0.25, 1] });
    vignette(ctx, 0.55);
    grain(ctx, t, 0.03);
  },
});
