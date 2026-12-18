// Timing, easing and deterministic randomness helpers.

export const clamp = (value, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, value));
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, value) => (a === b ? 0 : clamp((value - a) / (b - a)));
export const remap = (value, inMin, inMax, outMin, outMax) => lerp(outMin, outMax, invLerp(inMin, inMax, value));
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = (t) => t * t * (3 - 2 * t);
export const easeIn = (t) => t * t * t;
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOutBack = (t, overshoot = 1.70158) => {
  const x = clamp(t);
  return 1 + (overshoot + 1) * Math.pow(x - 1, 3) + overshoot * Math.pow(x - 1, 2);
};
export const easeOutElastic = (t) => {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
};
export const easeOutQuint = (t) => 1 - Math.pow(1 - clamp(t), 5);

/** Eased 0→1 between absolute times a and b. */
export const segEase = (t, a, b, fn = easeOut) => fn(seg(t, a, b));

/** 0→1 pop with a little overshoot, starting at absolute time start. */
export const pop = (t, start = 0, duration = 0.45) => (t <= start ? 0 : easeOutBack(clamp((t - start) / duration)));

/** Staggered 0→1 enter for item i. */
export const stagger = (i, t, start = 0, step = 0.08, duration = 0.5, fn = easeOut) => fn(clamp((t - start - i * step) / duration));

/** Smooth oscillation between min and max with period 1/speed seconds. */
export const pulse = (t, speed = 0.5, min = 0, max = 1, phase = 0) => lerp(min, max, 0.5 + 0.5 * Math.sin((t * speed + phase) * Math.PI * 2));

/** Deterministic seeded RNG (mulberry32) so scatter clouds stay still between frames. */
export function rng(seed = 42) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const range = (count) => Array.from({ length: count }, (_, i) => i);
export const fmt = (value, digits = 0) => Number(value).toFixed(digits);
export const commas = (value) => Number(value).toLocaleString('en-US');
