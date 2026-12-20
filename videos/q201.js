// Q201 · "Google interview: depthwise-separable conv" — format: interview-quiz.
// A 2017 Android phone struggles to run a standard conv. The fix: split spatial
// filtering from channel mixing. Interactive quiz — pauses for user answer.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rr, text, glow, grain, vignette,
} from '../lib/kit.js';

const MONO = "'JetBrains Mono', ui-monospace, Menlo, monospace";
const DISPLAY = "'Bricolage Grotesque', var(--display), sans-serif";
const BG0 = '#060A14';
const BG1 = '#0C1428';
const INK = '#EDF4FF';
const DIM = '#6B7A99';
const BLUE = '#4DA8FF';
const GREEN = '#3DF29A';
const RED = '#FF4D6A';
const AMBER = '#FFC23D';
const PURPLE = '#B983FF';

// ── background: dark tech lab with grid ──
function paintBg(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, BG1);
  g.addColorStop(0.5, BG0);
  g.addColorStop(1, '#030508');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // perspective grid floor
  ctx.strokeStyle = 'rgba(77,168,255,0.06)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 20; i++) {
    const y = 1200 + i * i * 2.5;
    if (y > H) break;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  for (let i = -10; i <= 10; i++) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + i * 80, 1200);
    ctx.lineTo(W / 2 + i * 280, H);
    ctx.stroke();
  }

  // floating particles
  for (let i = 0; i < 30; i++) {
    const px = ((i * 137.5 + t * 20) % (W + 100)) - 50;
    const py = ((i * 89.3 + t * 15) % (H + 100)) - 50;
    ctx.fillStyle = `rgba(77,168,255,${0.03 + 0.02 * Math.sin(t * 2 + i)})`;
    ctx.beginPath(); ctx.arc(px, py, 2 + (i % 3), 0, 7); ctx.fill();
  }
}

// ── phone silhouette ──
function drawPhone(ctx, x, y, scale, glowIntensity) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // glow
  const gl = ctx.createRadialGradient(0, 0, 50, 0, 0, 300);
  gl.addColorStop(0, `rgba(77,168,255,${0.15 * glowIntensity})`);
  gl.addColorStop(1, 'rgba(77,168,255,0)');
  ctx.fillStyle = gl;
  ctx.fillRect(-300, -400, 600, 800);

  // body
  ctx.fillStyle = '#0A0F1E';
  ctx.strokeStyle = `rgba(77,168,255,${0.4 + 0.3 * glowIntensity})`;
  ctx.lineWidth = 3;
  rr(ctx, -140, -280, 280, 560, 32);
  ctx.fill(); ctx.stroke();

  // screen
  ctx.fillStyle = '#0D1830';
  rr(ctx, -125, -260, 250, 500, 20);
  ctx.fill();

  // screen content: loss curve going down (training)
  ctx.strokeStyle = BLUE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const px = -110 + i * 5.5;
    const py = -100 + Math.sin(i * 0.3) * 20 + i * 3;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // "SLOW" warning
  ctx.fillStyle = RED;
  ctx.font = `800 28px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('12 FPS', 0, 80);
  ctx.fillStyle = DIM;
  ctx.font = `600 16px ${MONO}`;
  ctx.fillText('real-time? no.', 0, 110);

  ctx.restore();
}

// ── standard conv visualization (expensive) ──
function drawStandardConv(ctx, cx, cy, progress) {
  const size = 180;
  const cells = 4;
  const cell = size / cells;

  // input feature map (3D: channels stacked)
  for (let ch = 0; ch < 3; ch++) {
    const ox = cx - size / 2 - 60 + ch * 20;
    const oy = cy - size / 2 - 60 + ch * 20;
    ctx.fillStyle = `rgba(77,168,255,${0.1 + ch * 0.05})`;
    ctx.strokeStyle = `rgba(77,168,255,${0.3 + ch * 0.1})`;
    ctx.lineWidth = 1.5;
    rr(ctx, ox, oy, size, size, 8);
    ctx.fill(); ctx.stroke();

    // grid cells
    for (let r = 0; r < cells; r++) for (let c = 0; c < cells; c++) {
      ctx.strokeStyle = 'rgba(77,168,255,0.15)';
      ctx.strokeRect(ox + c * cell, oy + r * cell, cell, cell);
    }
  }

  // kernel sliding (3x3x3 cube)
  const kx = cx - size / 2 + Math.sin(progress * Math.PI * 2) * 40;
  const ky = cy - size / 2 + Math.cos(progress * Math.PI * 2) * 40;
  ctx.fillStyle = 'rgba(255,77,106,0.3)';
  ctx.strokeStyle = RED;
  ctx.lineWidth = 2;
  rr(ctx, kx, ky, cell * 3, cell * 3, 4);
  ctx.fill(); ctx.stroke();

  // label
  ctx.fillStyle = RED;
  ctx.font = `800 24px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('3x3x256x256', cx, cy + size / 2 + 50);
  ctx.fillStyle = DIM;
  ctx.font = `600 18px ${MONO}`;
  ctx.fillText('590K params', cx, cy + size / 2 + 80);
  ctx.fillStyle = RED;
  ctx.fillText('EXPENSIVE', cx, cy + size / 2 + 110);
}

// ── depthwise-separable visualization (cheap) ──
function drawDepthwiseSep(ctx, cx, cy, progress) {
  const size = 140;

  // Step 1: depthwise (per-channel spatial filter)
  const step1X = cx - 200;
  for (let ch = 0; ch < 3; ch++) {
    const ox = step1X - size / 2 + ch * 15;
    const oy = cy - size / 2 + ch * 15;
    ctx.fillStyle = `rgba(61,242,154,${0.1 + ch * 0.05})`;
    ctx.strokeStyle = `rgba(61,242,154,${0.3 + ch * 0.1})`;
    ctx.lineWidth = 1.5;
    rr(ctx, ox, oy, size, size, 8);
    ctx.fill(); ctx.stroke();

    // 3x3 kernel per channel
    const kSize = size / 4;
    ctx.fillStyle = 'rgba(61,242,154,0.25)';
    ctx.strokeStyle = GREEN;
    rr(ctx, ox + kSize * 0.5, oy + kSize * 0.5, kSize * 3, kSize * 3, 4);
    ctx.fill(); ctx.stroke();
  }

  // arrow
  ctx.strokeStyle = DIM;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 60, cy);
  ctx.lineTo(cx + 20, cy);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + 10, cy - 8);
  ctx.lineTo(cx + 20, cy);
  ctx.lineTo(cx + 10, cy + 8);
  ctx.stroke();

  // Step 2: pointwise (1x1 channel mixing)
  const step2X = cx + 120;
  for (let ch = 0; ch < 3; ch++) {
    const ox = step2X - 30 + ch * 20;
    const oy = cy - 30 + ch * 20;
    ctx.fillStyle = `rgba(185,131,255,${0.15 + ch * 0.05})`;
    ctx.strokeStyle = `rgba(185,131,255,${0.4 + ch * 0.1})`;
    ctx.lineWidth = 2;
    rr(ctx, ox, oy, 60, 60, 6);
    ctx.fill(); ctx.stroke();
  }

  // labels
  ctx.fillStyle = GREEN;
  ctx.font = `800 22px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('depthwise', step1X, cy + size / 2 + 40);
  ctx.fillStyle = PURPLE;
  ctx.fillText('pointwise', step2X, cy + size / 2 + 40);
  ctx.fillStyle = GREEN;
  ctx.font = `800 24px ${MONO}`;
  ctx.fillText('3x3x256 + 256x256', cx, cy + size / 2 + 80);
  ctx.fillStyle = DIM;
  ctx.font = `600 18px ${MONO}`;
  ctx.fillText('~75K params', cx, cy + size / 2 + 110);
  ctx.fillStyle = GREEN;
  ctx.fillText('8-9x CHEAPER', cx, cy + size / 2 + 140);
}

// ── option result badges (shown after user answers) ──
function drawResultBadges(ctx, env) {
  if (!env.quizAnswer) return;
  const opts = env.entry.content.quiz?.options || [];

  opts.forEach((opt, i) => {
    const letter = opt.letter.toLowerCase();
    // Handle split beats (e.g. opt-b-a, opt-b-b)
    const reached = env.reached(`opt-${letter}`) || env.reached(`opt-${letter}-a`);
    if (!reached) return;

    const isCorrect = opt.correct;
    const isPicked = env.quizAnswer === opt.letter;
    const y = 300 + i * 140;

    ctx.save();

    // badge background
    const bgColor = isCorrect ? 'rgba(61,242,154,0.15)' : isPicked ? 'rgba(255,77,106,0.15)' : 'rgba(255,255,255,0.05)';
    const borderColor = isCorrect ? GREEN : isPicked ? RED : 'rgba(255,255,255,0.1)';
    ctx.fillStyle = bgColor;
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = isCorrect || isPicked ? 3 : 1;
    rr(ctx, 80, y, W - 160, 110, 16);
    ctx.fill(); ctx.stroke();

    // letter circle
    ctx.fillStyle = isCorrect ? GREEN : isPicked ? RED : DIM;
    ctx.beginPath(); ctx.arc(130, y + 55, 30, 0, 7); ctx.fill();
    ctx.fillStyle = '#000';
    ctx.font = `800 28px ${DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(opt.letter, 130, y + 55);

    // result icon
    if (isCorrect) {
      ctx.fillStyle = GREEN;
      ctx.font = `800 32px ${MONO}`;
      ctx.textAlign = 'left';
      ctx.fillText('CORRECT', 180, y + 50);
    } else if (isPicked) {
      ctx.fillStyle = RED;
      ctx.font = `800 32px ${MONO}`;
      ctx.textAlign = 'left';
      ctx.fillText('YOUR PICK', 180, y + 50);
    }

    // option text
    ctx.fillStyle = INK;
    ctx.font = `600 22px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const words = opt.text.split(' ');
    let line = '';
    let ly = y + (isCorrect || isPicked ? 80 : 55);
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > W - 320) {
        ctx.fillText(line, 180, ly);
        line = w;
        ly += 28;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, 180, ly);

    ctx.restore();
  });
}

// ── main draw ──
export default defineVideo({
  id: 201,
  backdrop: false,
  draw(ctx, t, env) {
    paintBg(ctx, t);

    const hookPh = env.phase('hook');
    const setupPh = env.span('setup-a', 'setup-b');
    const questionPh = env.phase('question');
    const outroPh = env.span('outro-a', 'outro-b');

    // Hook: big text
    if (hookPh.active || setupPh.raw < 0.3) {
      const a = clamp(hookPh.p * 2);
      ctx.save();
      ctx.globalAlpha = a;
      glow(ctx, BLUE, 40, () => {
        text(ctx, 'GOOGLE', W / 2, 400, { size: 120, weight: 800, family: 'display', color: INK, align: 'center' });
      });
      text(ctx, 'INTERVIEW', W / 2, 540, { size: 120, weight: 800, family: 'display', color: BLUE, align: 'center' });
      text(ctx, 'QUESTION', W / 2, 680, { size: 120, weight: 800, family: 'display', color: INK, align: 'center' });
      ctx.restore();
    }

    // Setup: phone + problem
    if (setupPh.raw >= 0 && questionPh.raw < 0) {
      const a = clamp(setupPh.p * 2);
      ctx.save();
      ctx.globalAlpha = a;

      // phone on the left, struggling
      drawPhone(ctx, 280, 700, 0.8, 0.5 + 0.5 * Math.sin(t * 8));

      // standard conv on the right (expensive)
      drawStandardConv(ctx, 780, 600, t * 0.5);

      // scenario text
      ctx.fillStyle = INK;
      ctx.font = `700 36px ${DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.fillText('2017. No GPU.', W / 2, 1000);
      ctx.fillStyle = DIM;
      ctx.font = `600 28px ${MONO}`;
      ctx.fillText('MobileNet must run real-time on a phone', W / 2, 1050);

      ctx.restore();
    }

    // Question: show both approaches side by side
    if (questionPh.raw >= 0 && !env.quizAnswer) {
      const a = clamp(questionPh.p * 2);
      ctx.save();
      ctx.globalAlpha = a;

      ctx.fillStyle = INK;
      ctx.font = `800 44px ${DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.fillText('How do you cut the compute?', W / 2, 250);

      drawStandardConv(ctx, 280, 550, t * 0.5);
      drawDepthwiseSep(ctx, 800, 550, t * 0.5);

      ctx.fillStyle = AMBER;
      ctx.font = `800 36px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText('VS', W / 2, 550);

      ctx.restore();
    }

    // After answer: show result badges
    if (env.quizAnswer) {
      drawResultBadges(ctx, env);
    }

    // Outro: the math
    if (outroPh.raw >= 0) {
      const a = clamp(outroPh.p * 2);
      ctx.save();
      ctx.globalAlpha = a;

      // clear background for math
      ctx.fillStyle = 'rgba(6,10,20,0.92)';
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = INK;
      ctx.font = `800 48px ${DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.fillText('The Math', W / 2, 300);

      // standard conv cost
      ctx.fillStyle = RED;
      ctx.font = `700 36px ${MONO}`;
      ctx.textAlign = 'left';
      ctx.fillText('Standard:', 120, 450);
      ctx.fillStyle = INK;
      ctx.font = `600 32px ${MONO}`;
      ctx.fillText('K x K x Cin x Cout', 120, 510);
      ctx.fillStyle = DIM;
      ctx.font = `600 28px ${MONO}`;
      ctx.fillText('= 3 x 3 x 256 x 256', 120, 560);
      ctx.fillText('= 589,824 params', 120, 610);

      // depthwise-separable cost
      ctx.fillStyle = GREEN;
      ctx.font = `700 36px ${MONO}`;
      ctx.fillText('Depthwise-sep:', 120, 720);
      ctx.fillStyle = INK;
      ctx.font = `600 32px ${MONO}`;
      ctx.fillText('K x K x Cin + Cin x Cout', 120, 780);
      ctx.fillStyle = DIM;
      ctx.font = `600 28px ${MONO}`;
      ctx.fillText('= 3 x 3 x 256 + 256 x 256', 120, 830);
      ctx.fillText('= 2,304 + 65,536 = 67,840', 120, 880);

      // savings
      ctx.fillStyle = AMBER;
      ctx.font = `800 56px ${DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.fillText('8.7x cheaper', W / 2, 1050);

      ctx.fillStyle = DIM;
      ctx.font = `600 28px ${MONO}`;
      ctx.fillText('That is why MobileNet shipped.', W / 2, 1120);

      ctx.restore();
    }

    vignette(ctx, 0.4);
    grain(ctx, t, 0.03);
  },
});
