// Shared video chrome: paper backdrop, header, live captions and beat progress.

import { H, W, PALETTE, color, soft, shade, withAlpha } from './tokens.js';
import { clamp, rng } from './motion.js';
import { text, wrapLines } from './type.js';
import { fillRound, pill } from './shapes.js';
import { stage as cineStage, karaoke } from './cine.js';

/** Light paper backdrop with blueprint dots and slow accent geometry. */
export function drawBackdrop(ctx, t, env) {
  const ac = color(env?.accent || 'indigo');
  ctx.save();
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(0, 0, W, H);

  let wash = ctx.createRadialGradient(W - 90, 250, 40, W - 90, 250, 760);
  wash.addColorStop(0, withAlpha(ac, 0.14));
  wash.addColorStop(1, withAlpha(ac, 0));
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, W, H);

  wash = ctx.createRadialGradient(80, H - 180, 30, 80, H - 180, 700);
  wash.addColorStop(0, withAlpha(PALETTE.teal, 0.07));
  wash.addColorStop(1, withAlpha(PALETTE.teal, 0));
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, W, H);

  // Blueprint dot lattice.
  ctx.fillStyle = 'rgba(21,22,28,0.075)';
  for (let yy = 40; yy < H; yy += 56) {
    for (let xx = 40; xx < W; xx += 56) {
      ctx.beginPath();
      ctx.arc(xx, yy, 1.75, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Slow decorative geometry.
  ctx.lineWidth = 3;
  ctx.strokeStyle = withAlpha(ac, 0.1);
  ctx.beginPath();
  ctx.arc(W - 70 + Math.sin(t * 0.25) * 18, 330, 250, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(21,22,28,0.055)';
  ctx.beginPath();
  ctx.arc(40, H - 210, 300, -1.25, 1.25);
  ctx.stroke();

  // Paper grain, deterministic.
  const random = rng(7);
  ctx.fillStyle = 'rgba(21,22,28,0.022)';
  for (let i = 0; i < 90; i++) {
    ctx.fillRect(random() * W, random() * H, 2.5, 2.5);
  }
  ctx.restore();
}

/**
 * Header, live caption and segmented progress bar.
 * Uses env: { t, accent, duration, beats:[{start,end,dur}], beatIndex, current:{start,caption,narration}, entry:{moduleShort} }.
 */
export function drawChrome(ctx, def, env) {
  const ac = color(env?.accent || 'indigo');
  const entry = env?.entry || {};
  const id = String(env?.id ?? def?.id ?? 1).padStart(2, '0');
  const moduleShort = entry.moduleShort || 'CSI 5341';
  const t = env?.t ?? 0;
  // In the For You feed the site overlays TikTok-style chrome (top tabs, rail, handle, progress, bottom nav),
  // so the canvas drops its own header/progress and lifts captions into the lower third above that overlay.
  const embedded = !!env?.embedded;

  ctx.save();

  if (!embedded) {
    // Header badge + module tag + brand (posters and standalone renders only).
    const badge = pill(ctx, `#${id} / 50`, 64, 98, { bg: PALETTE.ink, fg: PALETTE.paper, size: 28, weight: 700, padX: 22, padY: 15, letterSpacing: 0.5 });
    pill(ctx, moduleShort, badge.x + badge.w + 14, 98, { bg: soft(ac, 0.84), fg: shade(ac, -0.12), size: 25, weight: 700, padX: 20, padY: 16.5, letterSpacing: 1.6 });
    text(ctx, 'GAUNTLET·TOK', W - 64, 135, { size: 24, weight: 700, family: 'mono', color: PALETTE.muted, align: 'right', letterSpacing: 2 });
  }

  // Subtitle scrim above the bottom safe zone.
  const caption = env?.current?.caption || env?.current?.narration || '';
  if (caption) {
    const sinceBeat = env?.current ? Math.max(0, t - env.current.start) : 1;
    const alpha = clamp(sinceBeat / 0.22);
    const fadeStart = embedded ? 1230 : 1368;
    const fadeEnd = embedded ? 1344 : 1474;
    const tickY = embedded ? 1352 : 1462;
    const textTop = embedded ? 1380 : 1494;
    const fade = ctx.createLinearGradient(0, fadeStart, 0, fadeEnd);
    fade.addColorStop(0, withAlpha(PALETTE.paper, 0));
    fade.addColorStop(1, withAlpha(PALETTE.paper, 0.97));
    ctx.fillStyle = fade;
    ctx.fillRect(0, fadeStart, W, fadeEnd - fadeStart);
    ctx.fillStyle = withAlpha(PALETTE.paper, 0.97);
    ctx.fillRect(0, fadeEnd, W, H - fadeEnd);

    fillRound(ctx, W / 2 - 34, tickY + (1 - alpha) * 8, 68, 8, 4, ac, { alpha });

    let size = 46;
    let lines = [];
    for (const candidate of [46, 42, 38, 35, 32]) {
      size = candidate;
      lines = wrapLines(ctx, caption, 920, { size, weight: 700, family: 'display' });
      if (lines.length <= 3) break;
    }
    if (lines.length > 4) lines = lines.slice(0, 4);
    const lineHeight = size * 1.24;
    const blockHeight = (lines.length - 1) * lineHeight + size;
    const top = textTop + Math.max(0, (150 - blockHeight) / 2);
    lines.forEach((line, i) => {
      text(ctx, line, W / 2, top + size * 0.82 + i * lineHeight + (1 - alpha) * 10, { size, weight: 700, family: 'display', color: PALETTE.ink, align: 'center', alpha });
    });
  }

  // Segment progress bar (standalone renders only; feed draws its own fine rail in DOM).
  const beats = env?.beats || [];
  const x0 = 64, x1 = W - 64, yBar = 1752, barHeight = 7, gap = 10;
  if (!embedded && beats.length && env?.duration) {
    const usable = x1 - x0 - gap * (beats.length - 1);
    let cursor = x0;
    beats.forEach((beat, index) => {
      const width = Math.max(8, (beat.dur / env.duration) * usable);
      fillRound(ctx, cursor, yBar, width, barHeight, 4, 'rgba(21,22,28,0.11)', {});
      const fill = clamp((t - beat.start) / beat.dur);
      if (fill > 0) fillRound(ctx, cursor, yBar, Math.max(barHeight, width * fill), barHeight, 4, index === env.beatIndex ? ac : withAlpha(ac, 0.45), {});
      cursor += width + gap;
    });
  }
  ctx.restore();
}

/**
 * Default dark stage → scene.draw → (standalone only) baked karaoke caption.
 *
 * v2 (cv-tok): scenes are full-bleed 1080×1920 in every mode. The feed overlays its own rail, meta and
 * live word-synced captions in the DOM, so the canvas never draws captions when env.embedded is true.
 * Set `backdrop: false` on the video definition to paint your own background inside draw().
 * Set `backdrop: { style, glow, glowAt }` to customise the default cine stage.
 */
export function renderVideo(ctx, def, t, env) {
  if (def.backdrop !== false) cineStage(ctx, t, { accent: env?.accentName || 'indigo', ...(typeof def.backdrop === 'object' ? def.backdrop : {}) });
  ctx.save();
  try {
    def.draw(ctx, t, env);
  } finally {
    ctx.restore();
  }
  if (!env?.embedded) drawBakedCaption(ctx, env);
}

function drawBakedCaption(ctx, env) {
  const beat = env?.current;
  if (!beat || beat.cap === 'off' || env?.entry?.captions === 'off' || !beat.caption) return;
  ctx.save();
  const fade = ctx.createLinearGradient(0, 1380, 0, 1620);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 1380, W, 540);
  const words = beat.caption === beat.narration ? beat.words : null;
  karaoke(ctx, { words, str: beat.caption, p: 1, t: env.t, x: W / 2, y: 1520, maxW: 900, size: 50 });
  ctx.restore();
}

/** Convenience builder for a video module. */
export function defineVideo(def) {
  return def;
}
