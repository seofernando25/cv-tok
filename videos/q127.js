// Q127 · "Thirty-Two Times Cheaper" — format: partitioned-office.
// A luminous white-line floor plan on charcoal. 256 channel-dots in a 16x16 grid,
// three output-filter desks on the right edge. Standard conv: every desk fans out to
// all 256 dots and the weight counter reads 589,824. Glass partitions drop in,
// splitting the floor into 32 pods of 8 channels; cross-pod lines are cut and the
// counter falls to 18,432. A padlocked mixer door between two pods opens only for a
// channel shuffle. Finally every dot gets its own room: depthwise.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rr, text,
  vignette, grain, glow, camera, withAlpha,
} from '../lib/kit.js';

const MONO = "'JetBrains Mono', ui-monospace, Menlo, monospace";
const BG0 = '#0A0D0F';
const BG1 = '#10161A';
const INK = '#E9EFF2';
const DIM = '#84939B';
const FAINT = '#33424A';
const SKY = '#5CD6FF';
const WALL = '#CFE3EA';
const PODC = ['#FFC23D', '#2EE6C8', '#B983FF', '#FF4F8B'];

// ── floor-plan geometry ──
const N = 16;                 // 16x16 channel dots = 256 input channels
const GX0 = 180, GY0 = 395, DX = 48, DY = 40;
const dotX = (c) => GX0 + c * DX;
const dotY = (r) => GY0 + r * DY;
const PLAN = { x: 90, y: 380, w: 900, h: 630 };
const PW = 2, PH = 4;         // dots per pod: 2 cols x 4 rows -> 32 pods of 8
const podCol = (c) => Math.floor(c / PW);
const podRow = (r) => Math.floor(r / PH);
const podTint = (pc, pr) => PODC[(pc + pr) % 4];
// vertical glass walls sit between dot columns; horizontal between dot rows
const vWallX = (pc) => dotX(pc * PW + PW - 1) + DX / 2;   // pc = 0..6 internal
const hWallY = (pr) => dotY(pr * PH + PH - 1) + DY / 2;   // pr = 0..2 internal

// output-filter desks on the right edge, one per pod-row of the last pod column
const DESKS = [
  { pc: 7, pr: 0, x: 952, y: 455 },
  { pc: 7, pr: 1, x: 952, y: 615, hi: true },
  { pc: 7, pr: 2, x: 952, y: 775 },
];
const HI = DESKS[1];
const DOOR = { x: vWallX(6), y: 615 };   // mixer door on the wall left of the highlighted pod

// channel-shuffle pairs across the door: 4 dots swap pods through the mixer
const SWAP = [0, 1, 2, 3].map((i) => ({
  a: { c: 14, r: 4 + i },   // highlighted pod (pc 7)
  b: { c: 13, r: 4 + i },   // neighbour pod (pc 6)
}));

const commas = (n) => Math.round(n).toLocaleString('en-US');

// ── timing state (all derived from env, never absolute seconds) ──
function state(env) {
  const part = easeInOut(clamp(env.phase('partitions').p * 1.25));
  const cnt = env.cue('counter', 'eighteen');
  const countDown = easeInOut(clamp((cnt < 0 ? 0 : cnt) / 1.2));
  const dw = easeInOut(clamp(env.phase('depthwise').p * 1.2));
  const shuffle = easeInOut(clamp(env.phase('mixer-a').p * 1.15));
  const doorOpen = env.reached('mixer-a') && !env.reached('depthwise');
  let weights = 589824;
  if (env.key === 'hook') weights = 589824 * easeOut(clamp(env.phase('hook').local / 1.6));
  if (env.reached('counter')) weights = lerp(589824, 18432, countDown);
  return { part, countDown, dw, shuffle, doorOpen, weights };
}

// ── camera schedule ──
const CAMS = {
  hook: { x: 540, y: 660, z: 1.05 },
  'open-plan': { x: 540, y: 660, z: 1.0 },
  bill: { x: 620, y: 560, z: 1.12 },
  partitions: { x: 540, y: 660, z: 1.0 },
  counter: { x: 620, y: 560, z: 1.1 },
  // camera targets follow the plan shift
  why: { x: 876, y: 615, z: 1.8 },
  see: { x: 876, y: 615, z: 1.9 },
  locked: { x: 850, y: 625, z: 1.45 },
  'mixer-q': { x: 850, y: 625, z: 1.5 },
  'mixer-a': { x: 850, y: 625, z: 1.55 },
  depthwise: { x: 540, y: 660, z: 1.0 },
  lock: { x: 540, y: 660, z: 1.02 },
};
function camAt(env) {
  const i = env.beatIndex;
  const cur = CAMS[env.current.key] || CAMS.lock;
  const prev = i > 0 ? CAMS[env.beats[i - 1].key] || cur : cur;
  const k = easeInOut(clamp(env.phase(env.current.key).local / 0.7));
  return { x: lerp(prev.x, cur.x, k), y: lerp(prev.y, cur.y, k), z: lerp(prev.z, cur.z, k) };
}

// ── props ──
function padlock(ctx, x, y, s, open, col) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = col;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (open) ctx.arc(6, -16, 10, Math.PI * 0.9, Math.PI * 2.1);
  else ctx.arc(0, -12, 10, Math.PI, 0);
  ctx.stroke();
  rr(ctx, -14, -4, 28, 22, 5);
  ctx.fillStyle = col;
  ctx.fill();
  ctx.fillStyle = BG0;
  ctx.beginPath();
  ctx.arc(0, 5, 3.5, 0, 7);
  ctx.fill();
  ctx.fillRect(-1.5, 5, 3, 7);
  ctx.restore();
}

function desk(ctx, d, alpha, col) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, d.x - 20, d.y - 26, 40, 52, 8);
  ctx.fillStyle = 'rgba(233,239,242,0.10)';
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 3;
  ctx.stroke();
  // little monitor glow on the desk
  ctx.fillStyle = withAlpha(col, 0.85);
  ctx.fillRect(d.x - 11, d.y - 16, 22, 14);
  ctx.restore();
}

// ── the plan (drawn under camera, clipped to the action area) ──
function drawPlan(ctx, t, env, st) {
  const reveal = env.reached('open-plan') ? easeOut(clamp(env.phase('open-plan').p * 1.5)) : 1;
  const stdFade = 1 - st.part;                       // all-to-all fan dies as glass drops
  const podOn = easeOut(clamp(env.phase('partitions').p * 1.4)); // within-pod lines
  const dw = st.dw;

  // plan slab
  rr(ctx, PLAN.x, PLAN.y, PLAN.w, PLAN.h, 18);
  ctx.fillStyle = 'rgba(207,227,234,0.035)';
  ctx.fill();
  ctx.strokeStyle = withAlpha(WALL, 0.28);
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // pod tints (appear with the glass)
  if (st.part > 0) {
    for (let pc = 0; pc < 8; pc++) {
      for (let pr = 0; pr < 4; pr++) {
        const x0 = dotX(pc * PW) - DX / 2, y0 = dotY(pr * PH) - DY / 2;
        const w = PW * DX, h = PH * DY;
        ctx.fillStyle = withAlpha(podTint(pc, pr), 0.07 * st.part);
        ctx.fillRect(x0, y0, w, h);
      }
    }
  }

  // ── communication lines ──
  // standard: every desk to every dot
  if (stdFade > 0.01) {
    ctx.lineWidth = 1.4;
    for (const d of DESKS) {
      const base = (d.hi ? 0.16 : 0.07) * stdFade;
      ctx.strokeStyle = withAlpha('#DCE8ED', base);
      ctx.beginPath();
      for (let c = 0; c < N; c++) {
        for (let r = 0; r < N; r++) {
          const x = lerp(d.x, dotX(c), reveal), y = lerp(d.y, dotY(r), reveal);
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    }
  }
  // grouped: each desk only reaches its own pod's 8 dots
  if (podOn > 0.01 && dw < 0.99) {
    const a = podOn * (1 - dw);
    for (const d of DESKS) {
      const col = podTint(d.pc, d.pr);
      ctx.strokeStyle = withAlpha(col, 0.75 * a);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let c = d.pc * PW; c < d.pc * PW + PW; c++) {
        for (let r = d.pr * PH; r < d.pr * PH + PH; r++) {
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(dotX(c), dotY(r));
        }
      }
      ctx.stroke();
    }
  }
  // depthwise: one line per desk, to a single channel
  if (dw > 0.01) {
    for (const d of DESKS) {
      const c = d.pc * PW + PW - 1, r = d.pr * PH + 1;
      ctx.strokeStyle = withAlpha('#FFFFFF', 0.85 * dw);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(dotX(c), dotY(r));
      ctx.stroke();
    }
  }

  // ── glass walls ──
  const wallAlpha = 0.5;
  const drawV = (x, y0, y1, p, skipDoor) => {
    if (p <= 0.01) return;
    const dy = (1 - easeOutBack(clamp(p))) * -70;
    ctx.save();
    ctx.globalAlpha *= clamp(p * 1.5);
    ctx.translate(0, dy);
    ctx.strokeStyle = withAlpha(WALL, wallAlpha);
    ctx.lineWidth = 2;
    const seg = (a, b) => {
      ctx.beginPath();
      ctx.moveTo(x - 3.5, a); ctx.lineTo(x - 3.5, b);
      ctx.moveTo(x + 3.5, a); ctx.lineTo(x + 3.5, b);
      ctx.stroke();
      ctx.fillStyle = withAlpha(WALL, 0.05);
      ctx.fillRect(x - 3.5, a, 7, b - a);
    };
    if (skipDoor) {
      seg(y0, DOOR.y - 42);
      seg(DOOR.y + 42, y1);
    } else seg(y0, y1);
    ctx.restore();
  };
  const drawH = (y, x0, x1, p) => {
    if (p <= 0.01) return;
    const dy = (1 - easeOutBack(clamp(p))) * -70;
    ctx.save();
    ctx.globalAlpha *= clamp(p * 1.5);
    ctx.translate(0, dy);
    ctx.strokeStyle = withAlpha(WALL, wallAlpha);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, y - 3.5); ctx.lineTo(x1, y - 3.5);
    ctx.moveTo(x0, y + 3.5); ctx.lineTo(x1, y + 3.5);
    ctx.stroke();
    ctx.fillStyle = withAlpha(WALL, 0.05);
    ctx.fillRect(x0, y - 3.5, x1 - x0, 7);
    ctx.restore();
  };
  const P = env.phase('partitions').p;
  for (let pc = 0; pc < 7; pc++) {
    const p = clamp((P * 1.6 - pc * 0.09) / 0.55);
    drawV(vWallX(pc), PLAN.y + 14, PLAN.y + PLAN.h - 14, p, pc === 6);
  }
  for (let pr = 0; pr < 3; pr++) {
    const p = clamp((P * 1.6 - 0.35 - pr * 0.09) / 0.55);
    drawH(hWallY(pr), PLAN.x + 14, PLAN.x + PLAN.w - 14, p);
  }
  // depthwise: a wall around every single channel
  const D = env.phase('depthwise').p;
  if (D > 0) {
    for (let c = 0; c < N - 1; c++) {
      if (c % PW === PW - 1) continue; // already a pod wall
      const p = clamp((D * 1.7 - c * 0.045) / 0.5);
      drawV(dotX(c) + DX / 2, PLAN.y + 14, PLAN.y + PLAN.h - 14, p, false);
    }
    for (let r = 0; r < N - 1; r++) {
      if (r % PH === PH - 1) continue;
      const p = clamp((D * 1.7 - 0.3 - r * 0.045) / 0.5);
      drawH(dotY(r) + DY / 2, PLAN.x + 14, PLAN.x + PLAN.w - 14, p);
    }
  }

  // ── mixer door + padlock ──
  const doorA = st.part;
  if (doorA > 0.01) {
    ctx.save();
    ctx.globalAlpha *= doorA;
    // door frame ticks
    ctx.strokeStyle = withAlpha(WALL, 0.9);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(DOOR.x - 3.5, DOOR.y - 42); ctx.lineTo(DOOR.x + 16, DOOR.y - 42);
    ctx.moveTo(DOOR.x - 3.5, DOOR.y + 42); ctx.lineTo(DOOR.x + 16, DOOR.y + 42);
    ctx.stroke();
    // swing arc
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = withAlpha(WALL, 0.5);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(DOOR.x + 16, DOOR.y + 42, 84, Math.PI, Math.PI * 1.5);
    ctx.stroke();
    ctx.setLineDash([]);
    // padlock: shakes when locked, lifts when the mixer opens
    const shake = st.doorOpen ? 0 : Math.sin(t * 9) * (env.is('locked') ? 2.5 : 0);
    const lift = st.doorOpen ? -14 * easeOut(clamp(env.phase('mixer-a').p * 2)) : 0;
    padlock(ctx, DOOR.x + 8 + shake, DOOR.y + lift, 1.15, st.doorOpen, st.doorOpen ? SKY : '#FF8FA3');
    ctx.restore();
  }

  // ── channel dots ──
  const dotIn = easeOut(clamp(env.phase('hook').local / 0.9));
  for (let c = 0; c < N; c++) {
    for (let r = 0; r < N; r++) {
      const pc = podCol(c), pr = podRow(r);
      let x = dotX(c), y = dotY(r);
      // channel shuffle: four pairs trade pods through the mixer door
      for (const s of SWAP) {
        if (s.a.c === c && s.a.r === r) {
          const bx = dotX(s.b.c), by = dotY(s.b.r);
          const k = st.shuffle;
          x = lerp(lerp(x, DOOR.x, k), bx, k * k * (3 - 2 * k));
          y = lerp(lerp(y, DOOR.y, k), by, k * k * (3 - 2 * k)) - Math.sin(k * Math.PI) * 26;
        } else if (s.b.c === c && s.b.r === r) {
          const ax = dotX(s.a.c), ay = dotY(s.a.r);
          const k = st.shuffle;
          x = lerp(lerp(x, DOOR.x, k), ax, k * k * (3 - 2 * k));
          y = lerp(lerp(y, DOOR.y, k), ay, k * k * (3 - 2 * k)) + Math.sin(k * Math.PI) * 26;
        }
      }
      const col = podTint(pc, pr);
      const inHi = pc === HI.pc && pr === HI.pr;
      const rad = inHi && st.part > 0.5 ? 8.5 : 7;
      ctx.save();
      ctx.globalAlpha *= dotIn;
      if (inHi && podOn > 0.3) {
        glow(ctx, col, 14, () => {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(x, y, rad, 0, 7);
          ctx.fill();
        });
      } else {
        ctx.fillStyle = withAlpha(col, st.part > 0.5 ? 0.95 : 0.55);
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, 7);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // ── desks ──
  for (const d of DESKS) {
    desk(ctx, d, dotIn, d.hi ? podTint(d.pc, d.pr) : withAlpha('#DCE8ED', 0.8));
  }
  // highlight ring around the featured filter's pod
  if (st.part > 0.4 && dw < 0.5) {
    const x0 = dotX(HI.pc * PW) - DX / 2, y0 = dotY(HI.pr * PH) - DY / 2;
    ctx.save();
    ctx.globalAlpha *= clamp((st.part - 0.4) / 0.3) * (1 - dw);
    ctx.strokeStyle = withAlpha(podTint(HI.pc, HI.pr), 0.9);
    ctx.lineWidth = 3.5;
    ctx.setLineDash([10, 8]);
    ctx.strokeRect(x0, y0, PW * DX, PH * DY);
    ctx.setLineDash([]);
    ctx.restore();
  }
}

// ── screen-space HUD ──
function drawHUD(ctx, t, env, st) {
  // top-left plan tag
  text(ctx, 'FLOOR PLAN · LAYER 12', 90, 196, { size: 36, family: 'mono', weight: 700, color: DIM, letterSpacing: 2 });
  const g = easeOut(clamp(env.phase('partitions').p * 1.5));
  text(ctx, 'grouped conv · G = 32', 90, 248, { size: 36, family: 'mono', weight: 700, color: SKY, alpha: g });

  // weight counter, top right
  const billPulse = env.is('bill') ? 1 + 0.05 * Math.sin(t * 10) : 1;
  ctx.save();
  ctx.translate(1000, 232);
  ctx.scale(billPulse, billPulse);
  const hot = env.reached('counter');
  if (env.is('bill') || (hot && env.is('counter'))) {
    glow(ctx, hot ? SKY : '#FF8FA3', 26, () => {
      text(ctx, commas(st.weights), 0, 0, { size: 72, family: 'mono', weight: 800, color: hot ? SKY : INK, align: 'right' });
    });
  } else {
    text(ctx, commas(st.weights), 0, 0, { size: 72, family: 'mono', weight: 800, color: hot ? SKY : INK, align: 'right' });
  }
  ctx.restore();
  text(ctx, 'weights', 1000, 282, { size: 36, family: 'mono', weight: 700, color: DIM, align: 'right' });
  // tag under the counter
  let tag = 'standard conv', tagCol = DIM;
  if (env.reached('partitions') && !env.reached('counter')) { tag = 'G = 32 pods'; tagCol = INK; }
  if (env.reached('counter')) { tag = '32x fewer'; tagCol = SKY; }
  text(ctx, tag, 1000, 336, { size: 40, family: 'mono', weight: 800, color: tagCol, align: 'right' });
  if (env.reached('depthwise')) {
    text(ctx, 'depthwise · 2,304 weights', 90, 304, { size: 36, family: 'mono', weight: 700, color: '#FFC23D' });
  }

  // status line above the caption band
  let status = 'standard conv · everyone to everyone';
  if (env.is('partitions')) status = 'glass drops · 32 pods · 8 channels each';
  else if (env.reached('counter') && !env.reached('locked')) status = 'each filter sees 8 of 256 channels';
  else if (env.is('locked')) status = 'mixer door · locked';
  else if (env.is('mixer-q', 'mixer-a')) status = 'channel shuffle · pods rotate';
  else if (env.reached('depthwise')) status = 'depthwise · one channel per room';
  if (!env.is('lock')) {
    rr(ctx, 66, 1038, 948, 68, 16);
    ctx.fillStyle = 'rgba(7,9,11,0.88)';
    ctx.fill();
    text(ctx, status, 90, 1082, { size: 36, family: 'mono', weight: 700, color: DIM });
  }

  // closing stamp
  if (env.is('lock')) {
    const p = easeOut(clamp(env.phase('lock').p * 2.2));
    ctx.save();
    ctx.globalAlpha *= p;
    glow(ctx, SKY, 30, () => {
      text(ctx, '32x fewer weights', W / 2, 1118, { size: 84, family: 'mono', weight: 800, color: SKY, align: 'center' });
    });
    ctx.restore();
  }
}

export default defineVideo({
  id: 127,
  backdrop: false,
  draw(ctx, t, env) {
    // dark charcoal room; everything below y 1150 stays dark for the caption band
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, BG1);
    bg.addColorStop(0.55, BG0);
    bg.addColorStop(1, '#07090B');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // faint blueprint lattice, very dim everywhere
    ctx.fillStyle = 'rgba(207,227,234,0.028)';
    for (let y = 60; y < H; y += 64) {
      for (let x = 60; x < W; x += 64) {
        ctx.fillRect(x, y, 2, 2);
      }
    }

    const st = state(env);
    // main action, clipped to y 100..1150 so nothing bright enters the caption band
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 100, W, 1050);
    ctx.clip();
    const c = camAt(env);
    ctx.save();
    camera(ctx, { zoom: c.z, x: c.x, y: c.y, t });
    drawPlan(ctx, t, env, st);
    ctx.restore();
    drawHUD(ctx, t, env, st);
    ctx.restore();

    vignette(ctx, 0.5);
    grain(ctx, t, 0.035);
  },
});
