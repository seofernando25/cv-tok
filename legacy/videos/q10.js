// Q10 · Learning & Metrics — near-duplicate frames leak identity across random train/test splits.
// Visual arc: filmstrip tracks on a curved 3D path → random split scatters near-duplicates into
// train (blue) / test (violet) buckets with glowing coral leakage arcs → grouped split by
// specimen/track ID cuts cleanly: whole tracks on one side, zero leakage.

import {
  defineVideo, PALETTE, soft, shade, withAlpha, clamp, lerp, segEase,
  easeInOut, easeOut, pop, text, pill, fillRound,
  circle, bezier, choiceCard, answerBanner, questionCard,
  View3D, drawCheck,
} from '../lib/kit.js';

const ACCENT = PALETTE.teal;
const TRAIN = PALETTE.blue;
const TEST = PALETTE.violet;
const LEAK = PALETTE.coral;

// ── Data model ──────────────────────────────────────────────────────────────
// 3 tracks (specimens / video tracks), each with 5 near-duplicate frames.
const TRACKS = [
  { id: 'T1', label: 'specimen A', hue: PALETTE.teal, glyph: 'bugOval' },
  { id: 'T2', label: 'specimen B', hue: PALETTE.amber, glyph: 'bugRound' },
  { id: 'T3', label: 'track C', hue: PALETTE.sky, glyph: 'sign' },
];
const FRAMES_PER_TRACK = 5;
const N_TRACKS = TRACKS.length;

// Hand-tuned deterministic random split: frame (track, idx) → bucket 0 (train) or 1 (test).
// Every track straddles both buckets — that is the leak.
const RANDOM_SPLIT = [
  [0, 1, 0, 1, 0], // T1: 3 train, 2 test
  [1, 0, 1, 0, 1], // T2: 2 train, 3 test
  [0, 0, 1, 1, 0], // T3: 3 train, 2 test
];

// Grouped split: whole track → one bucket. T1→train, T2→test, T3→train.
const GROUPED_SPLIT = [0, 1, 0];

// ── Precomputed layout: bucket slots for the random split ──────────────────
// Collect frames per bucket, then assign grid slots.
const BUCKET_FRAMES = [[], []]; // bucket → [{track, frame}]
for (let ti = 0; ti < N_TRACKS; ti++) {
  for (let fi = 0; fi < FRAMES_PER_TRACK; fi++) {
    BUCKET_FRAMES[RANDOM_SPLIT[ti][fi]].push({ track: ti, frame: fi });
  }
}

// Grid slot positions within each bucket zone (see beat).
// Bucket zones: train x=72..502, test x=578..1008, both y=830..1290.
const BUCKET_ZONE = {
  train: { x: 72, y: 830, w: 430, h: 460 },
  test: { x: 578, y: 830, w: 430, h: 460 },
};
const SLOT_W = 112;
const SLOT_H = 82;
const SLOT_GAP_X = 14;
const SLOT_GAP_Y = 12;
const SLOT_COLS = 3;

function slotPos(bucket, index) {
  const zone = bucket === 0 ? BUCKET_ZONE.train : BUCKET_ZONE.test;
  const col = index % SLOT_COLS;
  const row = Math.floor(index / SLOT_COLS);
  const gridW = SLOT_COLS * SLOT_W + (SLOT_COLS - 1) * SLOT_GAP_X;
  const startX = zone.x + (zone.w - gridW) / 2;
  const startY = zone.y + 70;
  return {
    x: startX + col * (SLOT_W + SLOT_GAP_X),
    y: startY + row * (SLOT_H + SLOT_GAP_Y),
    w: SLOT_W,
    h: SLOT_H,
  };
}

// Precompute each frame's bucket slot (for the see beat flying animation).
const FRAME_SLOT = []; // [track][frame] → {x, y, w, h, bucket}
for (let ti = 0; ti < N_TRACKS; ti++) {
  FRAME_SLOT[ti] = [];
  for (let fi = 0; fi < FRAMES_PER_TRACK; fi++) {
    const bucket = RANDOM_SPLIT[ti][fi];
    const idxInBucket = BUCKET_FRAMES[bucket].findIndex((f) => f.track === ti && f.frame === fi);
    FRAME_SLOT[ti][fi] = { ...slotPos(bucket, idxInBucket), bucket };
  }
}

// Leakage pairs: for each track, find cross-bucket frame pairs (same track, different buckets).
const LEAK_PAIRS = [];
for (let ti = 0; ti < N_TRACKS; ti++) {
  const trainFrames = [];
  const testFrames = [];
  for (let fi = 0; fi < FRAMES_PER_TRACK; fi++) {
    if (RANDOM_SPLIT[ti][fi] === 0) trainFrames.push(fi);
    else testFrames.push(fi);
  }
  // Connect each test frame to the nearest train frame of the same track.
  for (const tf of testFrames) {
    let best = trainFrames[0];
    let bestDist = Infinity;
    for (const rf of trainFrames) {
      const d = Math.abs(tf - rf);
      if (d < bestDist) { bestDist = d; best = rf; }
    }
    LEAK_PAIRS.push({ track: ti, from: tf, to: best });
  }
}

// ── 3D track geometry (see beat) ───────────────────────────────────────────
// Curved path: S-curve in xz plane with a gentle y wave. 3 lanes offset in z.
function trackPoint(lane, u) {
  const x = lerp(-3.4, 3.4, u);
  const z = Math.sin(u * Math.PI) * 1.5 + (lane - 1) * 1.05;
  const y = 0.15 + Math.cos(u * Math.PI * 2) * 0.1;
  return [x, y, z];
}
const TRACK_U = [0.08, 0.29, 0.5, 0.71, 0.92]; // frame positions along each lane

// ── Glyph: near-duplicate bug / sign icons ─────────────────────────────────
// Within a track, frames are near-duplicates: same glyph, tiny deterministic jitter.
// Across tracks, completely different glyphs.
function drawGlyph(ctx, cx, cy, size, trackIdx, frameIdx, alpha = 1) {
  const track = TRACKS[trackIdx];
  const jx = (((frameIdx * 37 + trackIdx * 11) % 7) - 3) * 0.6;
  const jy = (((frameIdx * 53 + trackIdx * 7) % 5) - 2) * 0.5;
  const rot = (((frameIdx * 29 + trackIdx * 13) % 5) - 2) * 0.035;

  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.translate(cx + jx, cy + jy);
  ctx.rotate(rot);

  if (track.glyph === 'sign') {
    // Traffic sign: rounded triangle with inner pictogram
    const s = size * 0.5;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.9);
    ctx.lineTo(s * 0.82, s * 0.62);
    ctx.lineTo(-s * 0.82, s * 0.62);
    ctx.closePath();
    ctx.fillStyle = PALETTE.white;
    ctx.fill();
    ctx.lineWidth = Math.max(2, size * 0.08);
    ctx.strokeStyle = track.hue;
    ctx.lineJoin = 'round';
    ctx.stroke();
    // Inner bar (speed-limit style)
    fillRound(ctx, -s * 0.3, -s * 0.1, s * 0.6, s * 0.28, s * 0.08, track.hue, {});
  } else {
    // Bug: ellipse body + 6 legs + antennae + head
    const bw = track.glyph === 'bugOval' ? size * 0.46 : size * 0.4;
    const bh = track.glyph === 'bugOval' ? size * 0.3 : size * 0.36;
    ctx.strokeStyle = withAlpha(shade(track.hue, -0.15), 0.85);
    ctx.lineWidth = Math.max(1.5, size * 0.05);
    ctx.lineCap = 'round';
    for (let s = -1; s <= 1; s += 2) {
      for (let l = 0; l < 3; l++) {
        const ly = -bh * 0.25 + l * bh * 0.32;
        ctx.beginPath();
        ctx.moveTo(s * bw * 0.32, ly);
        ctx.lineTo(s * bw * 0.72, ly + (l - 1) * size * 0.07);
        ctx.stroke();
      }
      // Antennae
      ctx.beginPath();
      ctx.moveTo(s * bw * 0.12, -bh * 0.75);
      ctx.lineTo(s * bw * 0.3, -bh * 1.2);
      ctx.stroke();
    }
    // Body
    ctx.beginPath();
    ctx.ellipse(0, 0, bw * 0.52, bh * 0.62, 0, 0, Math.PI * 2);
    ctx.fillStyle = track.hue;
    ctx.fill();
    // Body stripe
    ctx.beginPath();
    ctx.ellipse(0, 0, bw * 0.2, bh * 0.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha(PALETTE.white, 0.35);
    ctx.fill();
    // Head
    circle(ctx, 0, -bh * 0.78, size * 0.09, { fill: shade(track.hue, -0.25) });
  }
  ctx.restore();
}

// ── Frame card: a single filmstrip cell ────────────────────────────────────
function drawFrameCard(ctx, x, y, w, h, trackIdx, frameIdx, opts = {}) {
  const { alpha = 1, ring = null, ringWidth = 3, scale = 1, dim = 0 } = opts;
  const track = TRACKS[trackIdx];
  ctx.save();
  ctx.globalAlpha *= clamp(alpha) * (1 - dim * 0.55);
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(scale, scale);
  ctx.translate(-w / 2, -h / 2);

  fillRound(ctx, 0, 0, w, h, Math.min(12, w * 0.12), PALETTE.white, {
    stroke: ring || withAlpha(track.hue, 0.45),
    strokeWidth: ring ? ringWidth : 2,
    shadow: ring ? { color: withAlpha(ring, 0.35), blur: 14, y: 5 } : { color: 'rgba(21,22,28,0.07)', blur: 6, y: 2 },
  });
  // Top color strip (track identity)
  fillRound(ctx, 0, 0, w, Math.max(6, h * 0.14), Math.min(12, w * 0.12), withAlpha(track.hue, 0.9), {});
  // Glyph
  drawGlyph(ctx, w / 2, h * 0.56, Math.min(w, h) * 0.5, trackIdx, frameIdx, 1);
  ctx.restore();
}

// ── Bucket zone: tinted rounded rect with label ────────────────────────────
function drawBucketZone(ctx, zone, label, hue, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  fillRound(ctx, zone.x, zone.y, zone.w, zone.h, 28, withAlpha(hue, 0.07), {
    stroke: withAlpha(hue, 0.3),
    strokeWidth: 2.5,
    dash: null,
  });
  // Label pill at top of zone
  pill(ctx, label, zone.x + zone.w / 2, zone.y + 14, {
    bg: withAlpha(hue, 0.92), fg: PALETTE.white, size: 26, padX: 22, padY: 10, align: 'center', letterSpacing: 1,
  });
  ctx.restore();
}

// ── Leakage arc: glowing coral dashed bezier between two screen points ─────
function drawLeakArc(ctx, x1, y1, x2, y2, progress, alpha = 1, t = 0) {
  if (progress <= 0) return;
  const midX = (x1 + x2) / 2;
  const arcH = Math.min(180, Math.abs(x2 - x1) * 0.35 + 60);
  const midY = Math.min(y1, y2) - arcH;
  const pulse = 0.7 + 0.3 * Math.sin(t * 5);
  const pts = [[x1, y1], [midX, midY], [midX, midY], [x2, y2]];
  // Glow underlay
  bezier(ctx, pts, {
    color: withAlpha(LEAK, 0.18),
    width: 14,
    alpha: alpha * pulse,
    progress,
    steps: 32,
  });
  // Main dashed arc
  bezier(ctx, pts, {
    color: LEAK,
    width: 5,
    dash: [12, 8],
    alpha: alpha * pulse,
    progress,
    steps: 32,
  });
  // Glowing endpoint dots
  if (progress > 0.9) {
    circle(ctx, x1, y1, 9, { fill: LEAK, alpha: alpha * pulse });
    circle(ctx, x1, y1, 14, { stroke: withAlpha(LEAK, 0.4), width: 3, alpha: alpha * pulse });
    circle(ctx, x2, y2, 9, { fill: LEAK, alpha: alpha * pulse });
    circle(ctx, x2, y2, 14, { stroke: withAlpha(LEAK, 0.4), width: 3, alpha: alpha * pulse });
  }
}

// ── Hook ───────────────────────────────────────────────────────────────────
function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 270, w: 936, text: env.entry.question, accent: ACCENT, size: 46, p: appear,
    kicker: 'THE QUESTION · Q10',
  });

  // Teaser: two near-identical frames, one in train (blue), one in test (violet), leak arc between.
  const ty = card.y + card.h + 90;
  const reveal = segEase(beat.local, 0.6, 1.4, easeOut);
  if (reveal <= 0) return;
  ctx.save();
  ctx.globalAlpha *= reveal;

  const fw = 230;
  const fh = 170;
  const leftX = 540 - fw - 60;
  const rightX = 540 + 60;

  // Left frame → train (blue ring)
  const lp = pop(beat.local, 0.7, 0.5);
  drawFrameCard(ctx, leftX, ty + (1 - lp) * 30, fw, fh, 0, 0, { alpha: lp, ring: TRAIN, ringWidth: 4, scale: 0.9 + lp * 0.1 });
  pill(ctx, 'TRAIN', leftX + fw / 2, ty + fh + 14, {
    bg: withAlpha(TRAIN, 0.92), fg: PALETTE.white, size: 26, padX: 20, padY: 9, align: 'center', alpha: lp, letterSpacing: 1.5,
  });

  // Right frame → test (violet ring) — same track, near-duplicate glyph
  const rp = pop(beat.local, 0.9, 0.5);
  drawFrameCard(ctx, rightX, ty + (1 - rp) * 30, fw, fh, 0, 1, { alpha: rp, ring: TEST, ringWidth: 4, scale: 0.9 + rp * 0.1 });
  pill(ctx, 'TEST', rightX + fw / 2, ty + fh + 14, {
    bg: withAlpha(TEST, 0.92), fg: PALETTE.white, size: 26, padX: 20, padY: 9, align: 'center', alpha: rp, letterSpacing: 1.5,
  });

  // Leak arc between them
  const arcP = segEase(beat.local, 1.2, 1.8, easeOut);
  if (arcP > 0) {
    drawLeakArc(ctx, leftX + fw, ty + fh / 2, rightX, ty + fh / 2, arcP, 1, t);
    const lbP = pop(beat.local, 1.5, 0.4);
    if (lbP > 0) {
      pill(ctx, 'same specimen · leak?', 540, ty - 56, {
        bg: withAlpha(LEAK, 0.14), fg: shade(LEAK, -0.2), size: 28, padX: 24, padY: 12, align: 'center',
        alpha: lbP, stroke: withAlpha(LEAK, 0.4), strokeWidth: 2,
      });
    }
  }
  ctx.restore();
}

// ── See: 3D track → random split → leakage arcs ────────────────────────────
function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;

  pill(ctx, 'PICTURE IT · THE LEAK', 72, 218, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, letterSpacing: 1.2,
    alpha: segEase(beat.local, 0, 0.5, easeOut),
  });

  // Phase timings within the beat
  const trackDraw = segEase(p, 0, 0.18, easeOut);       // track curves draw on
  const framesIn = segEase(p, 0.12, 0.32, easeOut);      // frames pop in on track
  const zonesIn = segEase(p, 0.32, 0.42, easeOut);       // bucket zones fade in
  const flyP = segEase(p, 0.42, 0.68, easeInOut);        // frames fly to buckets
  const arcsP = segEase(p, 0.68, 0.88, easeOut);         // leakage arcs draw

  // ── 3D track + frames on track ──
  const v = new View3D({
    cx: 540, cy: 440, scale: 135,
    yaw: -0.28 + Math.sin(t * 0.25) * 0.04,
    pitch: 0.34, dist: 10,
  });

  // Draw track curves (one per lane) — thick, colored, with a soft under-glow.
  // They dim as frames fly away to the buckets.
  const trackFade = 1 - flyP * 0.7;
  if (trackDraw > 0) {
    for (let lane = 0; lane < N_TRACKS; lane++) {
      const pts = [];
      for (let i = 0; i <= 40; i++) pts.push(trackPoint(lane, i / 40));
      // Under-glow
      v.path(ctx, pts, {
        color: withAlpha(TRACKS[lane].hue, 0.12),
        width: 14,
        alpha: trackDraw * 0.5 * trackFade,
        progress: trackDraw,
      });
      // Main curve
      v.path(ctx, pts, {
        color: withAlpha(TRACKS[lane].hue, 0.65),
        width: 5,
        alpha: trackDraw * 0.9 * trackFade,
        progress: trackDraw,
      });
    }

    // Lane labels near the left end of each track, placed inward to stay in safe area
    const laneLabelP = segEase(p, 0.08, 0.22, easeOut) * trackFade;
    if (laneLabelP > 0) {
      for (let lane = 0; lane < N_TRACKS; lane++) {
        v.label(ctx, TRACKS[lane].label, trackPoint(lane, 0.06), {
          dx: 12, dy: -10, size: 26, color: shade(TRACKS[lane].hue, -0.2),
          align: 'left', bg: withAlpha(PALETTE.paper, 0.88), alpha: laneLabelP,
        });
      }
    }
  }

  // Draw frames: either on the track (early) or flying to buckets (later)
  for (let ti = 0; ti < N_TRACKS; ti++) {
    for (let fi = 0; fi < FRAMES_PER_TRACK; fi++) {
      const u = TRACK_U[fi];
      const world = trackPoint(ti, u);
      const proj = v.project(world);
      if (!proj.visible) continue;

      const slot = FRAME_SLOT[ti][fi];
      const slotCx = slot.x + slot.w / 2;
      const slotCy = slot.y + slot.h / 2;

      // Staggered fly progress per track
      const trackFly = clamp((flyP - ti * 0.08) / 0.84);
      const eased = easeInOut(trackFly);

      // Position: lerp from track projection to bucket slot
      const fx = lerp(proj.x, slotCx, eased);
      const fy = lerp(proj.y, slotCy, eased);

      // Scale: on track ~0.55, in bucket 1.0
      const trackScale = clamp(proj.scale / 92) * 0.62;
      const sc = lerp(trackScale, 1, eased);

      // Frame appearance on track
      const frameAppear = segEase(p, 0.12 + (ti * FRAMES_PER_TRACK + fi) * 0.012, 0.28 + (ti * FRAMES_PER_TRACK + fi) * 0.012, easeOut);
      if (frameAppear <= 0) continue;

      // When flying, shrink from track size to slot size
      const fw = lerp(96, slot.w, eased);
      const fh = lerp(70, slot.h, eased);

      // Ring color: track hue on track, bucket color in bucket
      const ringColor = eased > 0.5
        ? (slot.bucket === 0 ? withAlpha(TRAIN, 0.7) : withAlpha(TEST, 0.7))
        : withAlpha(TRACKS[ti].hue, 0.5);

      drawFrameCard(ctx, fx - fw / 2, fy - fh / 2, fw, fh, ti, fi, {
        alpha: frameAppear * (1 - zonesIn * 0.0),
        ring: ringColor,
        ringWidth: 2.5,
        scale: sc,
      });
    }
  }

  // ── Bucket zones ──
  if (zonesIn > 0) {
    drawBucketZone(ctx, BUCKET_ZONE.train, 'TRAIN', TRAIN, zonesIn);
    drawBucketZone(ctx, BUCKET_ZONE.test, 'TEST', TEST, zonesIn);
  }

  // ── Leakage arcs ──
  if (arcsP > 0 && flyP > 0.9) {
    for (let i = 0; i < LEAK_PAIRS.length; i++) {
      const pair = LEAK_PAIRS[i];
      const fromSlot = FRAME_SLOT[pair.track][pair.from];
      const toSlot = FRAME_SLOT[pair.track][pair.to];
      const x1 = fromSlot.x + fromSlot.w / 2;
      const y1 = fromSlot.y + fromSlot.h / 2;
      const x2 = toSlot.x + toSlot.w / 2;
      const y2 = toSlot.y + toSlot.h / 2;
      // Stagger arc drawing
      const arcP = clamp((arcsP - i * 0.12) / 0.64);
      drawLeakArc(ctx, x1, y1, x2, y2, arcP, 0.9, t + i * 0.3);
    }

    // Label
    const lblP = pop(beat.local, beat.dur * 0.82, 0.4);
    if (lblP > 0) {
      pill(ctx, 'same track on both sides = leaked identity', 540, 758, {
        bg: withAlpha(LEAK, 0.14), fg: shade(LEAK, -0.25), size: 27, padX: 24, padY: 12, align: 'center',
        alpha: lblP, stroke: withAlpha(LEAK, 0.4), strokeWidth: 2,
      });
    }
  }
}

// ── Test: options with traps ruled out ─────────────────────────────────────
function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'WHY GROUPED SPLITS?', 72, 218, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    B: 'random splits stay even — not the issue',
    C: 'cross-entropy is per-sample, no grouping needed',
    D: 'BatchNorm normalizes per mini-batch, not per timeline',
  };

  let y = 300;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.1 + i * 0.14, 0.6 + i * 0.14, easeOut);
    const isCorrect = opt.correct;
    const ruledOut = !isCorrect ? segEase(beat.local, 1.0 + i * 0.22, 1.5 + i * 0.22, easeInOut) : 0;
    const state = isCorrect ? 'focus' : ruledOut > 0.5 ? 'wrong' : 'idle';

    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });

    if (!isCorrect && ruledOut > 0.05) {
      ctx.save();
      ctx.globalAlpha *= clamp(ruledOut);
      const noteY = y + card.h + 6;
      fillRound(ctx, 72, noteY, 936, 42, 21, withAlpha(PALETTE.redSoft, 0.94), {
        stroke: withAlpha(PALETTE.red, 0.22), strokeWidth: 2,
      });
      text(ctx, `×  ${traps[opt.letter]}`, 540, noteY + 22, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 48;
    }
    y += card.h + 16;
  });

  // Hint chip
  const hintP = pop(beat.local, 2.5, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: two near-identical photos of the same bug', 540, Math.min(y + 8, 1280), {
      bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15), size: 27, padX: 24, padY: 14, align: 'center', alpha: hintP,
    });
  }
}

// ── Why: answer A + grouped split (clean cut, zero leaks) ──────────────────
function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optA = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.5, easeOut);

  // Correct option card
  const card = choiceCard(ctx, {
    x: 72, y: 230, w: 936, letter: optA.letter, text: optA.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });

  // Answer banner
  const banner = answerBanner(ctx, {
    x: 72, y: 230 + card.h + 14, w: 936, letter: optA.letter,
    text: 'Near-duplicates share lighting and background. Grouping by track ID keeps them on one side.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 28,
  });

  // ── Grouped split visual ──
  const top = 230 + card.h + 14 + banner.h + 30;
  const visP = segEase(beat.local, 0.5, 1.1, easeOut);
  if (visP <= 0) return;

  ctx.save();
  ctx.globalAlpha *= visP;

  // Section label
  pill(ctx, 'GROUPED BY TRACK ID', 72, top, {
    bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15), size: 26, padX: 20, padY: 12, letterSpacing: 1,
  });

  // Zone backgrounds
  const zoneY = top + 56;
  const zoneH = 500;
  const cutX = 540;
  // Train zone (left)
  fillRound(ctx, 72, zoneY, cutX - 72 - 12, zoneH, 24, withAlpha(TRAIN, 0.06), {
    stroke: withAlpha(TRAIN, 0.22), strokeWidth: 2,
  });
  // Test zone (right)
  fillRound(ctx, cutX + 12, zoneY, 1008 - cutX - 12, zoneH, 24, withAlpha(TEST, 0.06), {
    stroke: withAlpha(TEST, 0.22), strokeWidth: 2,
  });

  // Zone labels
  pill(ctx, 'TRAIN', 72 + (cutX - 72 - 12) / 2, zoneY + 12, {
    bg: withAlpha(TRAIN, 0.9), fg: PALETTE.white, size: 26, padX: 22, padY: 10, align: 'center', letterSpacing: 1.5,
  });
  pill(ctx, 'TEST', cutX + 12 + (1008 - cutX - 12) / 2, zoneY + 12, {
    bg: withAlpha(TEST, 0.9), fg: PALETTE.white, size: 26, padX: 22, padY: 10, align: 'center', letterSpacing: 1.5,
  });

  // Clean vertical cut line — thick, glowing, with scissors
  const cutP = segEase(beat.local, 0.8, 1.3, easeOut);
  if (cutP > 0) {
    ctx.save();
    ctx.globalAlpha *= cutP;
    // Glow underlay
    ctx.setLineDash([]);
    ctx.lineWidth = 12;
    ctx.strokeStyle = withAlpha(ACCENT, 0.12);
    ctx.beginPath();
    ctx.moveTo(cutX, zoneY + 50);
    ctx.lineTo(cutX, zoneY + zoneH - 16);
    ctx.stroke();
    // Dashed cut line
    ctx.setLineDash([14, 10]);
    ctx.lineWidth = 5;
    ctx.strokeStyle = withAlpha(ACCENT, 0.85);
    ctx.beginPath();
    ctx.moveTo(cutX, zoneY + 50);
    ctx.lineTo(cutX, zoneY + zoneH - 16);
    ctx.stroke();
    ctx.setLineDash([]);
    // Cut indicator: small downward triangle at top of the cut line
    ctx.beginPath();
    ctx.moveTo(cutX - 14, zoneY + 30);
    ctx.lineTo(cutX + 14, zoneY + 30);
    ctx.lineTo(cutX, zoneY + 50);
    ctx.closePath();
    ctx.fillStyle = withAlpha(ACCENT, 0.9);
    ctx.fill();
    ctx.restore();
  }

  // Three filmstrip rows, one per track. Whole track on one side.
  const rowH = 130;
  const rowGap = 14;
  const fw = 76;
  const fh = 62;
  const frameGap = 8;

  for (let ti = 0; ti < N_TRACKS; ti++) {
    const rowY = zoneY + 64 + ti * (rowH + rowGap);
    const rowP = segEase(beat.local, 0.6 + ti * 0.15, 1.1 + ti * 0.15, easeOut);
    if (rowP <= 0) continue;

    ctx.save();
    ctx.globalAlpha *= rowP;

    const bucket = GROUPED_SPLIT[ti];
    const track = TRACKS[ti];

    const zoneX = bucket === 0 ? 72 : cutX + 12;
    const zoneW = bucket === 0 ? cutX - 72 - 12 : 1008 - cutX - 12;

    // Row background strip
    fillRound(ctx, zoneX + 8, rowY, zoneW - 16, rowH, 16, withAlpha(track.hue, 0.08), {
      stroke: withAlpha(track.hue, 0.25), strokeWidth: 2,
    });

    // Track label as a small pill at top-left of the row
    pill(ctx, track.label, zoneX + 20, rowY + 8, {
      bg: withAlpha(track.hue, 0.92), fg: PALETTE.white, size: 26, padX: 16, padY: 7, letterSpacing: 0.5,
    });

    // Frames in a row, centered below the label
    const totalW = FRAMES_PER_TRACK * fw + (FRAMES_PER_TRACK - 1) * frameGap;
    const startX = zoneX + (zoneW - totalW) / 2;
    const frameY = rowY + 52;

    for (let fi = 0; fi < FRAMES_PER_TRACK; fi++) {
      const fp = segEase(beat.local, 0.7 + ti * 0.15 + fi * 0.05, 1.1 + ti * 0.15 + fi * 0.05, easeOut);
      if (fp <= 0) continue;
      const fx = startX + fi * (fw + frameGap);
      drawFrameCard(ctx, fx, frameY + (1 - fp) * 16, fw, fh, ti, fi, {
        alpha: fp,
        ring: bucket === 0 ? withAlpha(TRAIN, 0.6) : withAlpha(TEST, 0.6),
        ringWidth: 2,
      });
    }
    ctx.restore();
  }

  // Zero-leaks badge
  const badgeP = pop(beat.local, 1.5, 0.5);
  if (badgeP > 0) {
    const badgeY = zoneY + zoneH + 24;
    ctx.save();
    ctx.globalAlpha *= badgeP;
    const bw = 340;
    const bh = 64;
    const bx = 540 - bw / 2;
    fillRound(ctx, bx, badgeY + (1 - badgeP) * 20, bw, bh, 32, PALETTE.greenSoft, {
      stroke: withAlpha(PALETTE.green, 0.5), strokeWidth: 3,
      shadow: { color: withAlpha(PALETTE.green, 0.2), blur: 20, y: 8 },
    });
    drawCheck(ctx, bx + 40, badgeY + bh / 2 + (1 - badgeP) * 20, 18, { color: PALETTE.green, width: 7, progress: badgeP });
    text(ctx, '0 leaks · honest accuracy', bx + 70, badgeY + bh / 2 + (1 - badgeP) * 20, {
      size: 28, weight: 700, family: 'display', color: PALETTE.greenInk, baseline: 'middle',
    });
    ctx.restore();
  }

  ctx.restore();
}

// ── Recap: big takeaway + chips ────────────────────────────────────────────
function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big rule, two lines
  const y0 = 480;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'Split by track,', 0, 0, {
    size: 100, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -3,
  });
  text(ctx, 'not by frame', 0, 124, {
    size: 100, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -3,
  });
  // Accent underline sweep
  fillRound(ctx, -260, 164, 520 * segEase(beat.local, 0.3, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // Mini visual: two frame cards with a clean cut between them (no arc)
  const miniP = segEase(beat.local, 0.5, 1.1, easeOut);
  if (miniP > 0) {
    ctx.save();
    ctx.globalAlpha *= miniP;
    const my = 760;
    const fw = 130;
    const fh = 96;
    // Left frame (train)
    drawFrameCard(ctx, 540 - fw - 70, my, fw, fh, 0, 0, { ring: withAlpha(TRAIN, 0.7), ringWidth: 3 });
    pill(ctx, 'train', 540 - fw / 2 - 70, my + fh + 10, {
      bg: withAlpha(TRAIN, 0.9), fg: PALETTE.white, size: 26, padX: 16, padY: 8, align: 'center',
    });
    // Right frame (test) — different track, so no leak
    drawFrameCard(ctx, 540 + 70, my, fw, fh, 1, 0, { ring: withAlpha(TEST, 0.7), ringWidth: 3 });
    pill(ctx, 'test', 540 + fw / 2 + 70, my + fh + 10, {
      bg: withAlpha(TEST, 0.9), fg: PALETTE.white, size: 26, padX: 16, padY: 8, align: 'center',
    });
    // Clean cut between them (no arc!)
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = withAlpha(ACCENT, 0.6);
    ctx.beginPath();
    ctx.moveTo(540, my - 16);
    ctx.lineTo(540, my + fh + 16);
    ctx.stroke();
    ctx.setLineDash([]);
    // Green check above the cut
    drawCheck(ctx, 540, my - 36, 16, { color: PALETTE.green, width: 6, progress: segEase(beat.local, 0.9, 1.3, easeOut) });
    ctx.restore();
  }

  // Supporting chips
  const chips = [
    { label: 'stoneflies → specimen ID', col: ACCENT },
    { label: 'GTSRB → video track ID', col: PALETTE.sky },
    { label: 'whole groups stay together', col: PALETTE.green },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.9 + i * 0.18, 1.4 + i * 0.18, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 1000 + i * 72, {
      bg: soft(chip.col, 0.88), fg: shade(chip.col, -0.15),
      size: 29, padX: 28, padY: 15, align: 'center', alpha: a,
    });
  });

  ctx.restore();
}

// ── Scene definition ───────────────────────────────────────────────────────
export default defineVideo({
  id: 10,
  accent: 'teal',
  posterBeat: 'why',
  draw(ctx, t, env) {
    const current = env.current?.key;
    if (current === 'hook') drawHook(ctx, t, env);
    else if (current === 'see') drawSee(ctx, t, env);
    else if (current === 'test') drawTest(ctx, t, env);
    else if (current === 'why') drawWhy(ctx, t, env);
    else drawRecap(ctx, t, env);
  },
});
