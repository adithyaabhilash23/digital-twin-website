export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const smoothstep = (edge0: number, edge1: number, x: number) => {
  if (edge1 === edge0) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

export const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

export const easeInCubic = (t: number) => t * t * t;

// Remap a global 0..1 progress into a local 0..1 within [start, end].
export const remap = (p: number, start: number, end: number) => {
  if (end === start) return p >= end ? 1 : 0;
  return clamp((p - start) / (end - start));
};

// Frame-rate-independent exponential damping factor clamped against tab-switch spikes.
export const dampFactor = (lambda: number, dt: number) =>
  1 - Math.exp(-lambda * Math.min(Math.max(dt, 0), 0.05));

export const dampValue = (current: number, target: number, lambda: number, dt: number) =>
  lerp(current, target, dampFactor(lambda, dt));

// Interpolate circular hues in [0, 1) along the shortest arc around the color wheel.
export const lerpHueShortestArc = (from: number, to: number, t: number) => {
  let delta = ((to - from + 0.5) % 1) - 0.5;
  if (delta < -0.5) delta += 1;
  return (((from + delta * t) % 1) + 1) % 1;
};
