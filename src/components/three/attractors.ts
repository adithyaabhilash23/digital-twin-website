import * as THREE from "three";
import { smoothstep } from "../../lib/easings";

/**
 * Attractor fields for the 18,000-particle protagonist.
 * - Slide 1 ("DT") features bold, thickened strokes (~68% of particles) plus
 *   a 32% uniform full-viewport 3D ambient starfield.
 * - Non-motif hero/UI beats use a stratified-random uniform 3D field spanning
 *   both desktop (1440x900) and portrait mobile (390x844) frustums with gentle
 *   center Z-depth push so hero objects and obsidian glass cards stay crisp.
 * - Motif beats combine 20–30% looser breathing-room geometry with 35–40%
 *   uniform 3D background dispersion.
 */

export type AttractorId =
  | "logo"
  | "phone"
  | "scan"
  | "features"
  | "graph"
  | "twin"
  | "voxels"
  | "motes"
  | "tokens"
  | "chips"
  | "pulses"
  | "cloud"
  | "frustums"
  | "matches"
  | "pin"
  | "halo";

type Filler = (positions: Float32Array, colors: Float32Array, count: number) => void;

const c = new THREE.Color();
const tmp = new THREE.Vector3();

// Deterministic PRNG (mulberry32) so stratified sampling stays reproducible and clump-free.
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fib(i: number, n: number, out: THREE.Vector3, r = 1) {
  const phi = Math.acos(1 - (2 * (i + 0.5)) / n);
  const theta = Math.PI * (1 + Math.sqrt(5)) * i;
  out.set(
    r * Math.cos(theta) * Math.sin(phi),
    r * Math.sin(theta) * Math.sin(phi),
    r * Math.cos(phi),
  );
}

interface BgOptions {
  boundsX?: number;
  boundsY?: number;
  minZ?: number;
  maxZ?: number;
  hue: number;
  hueSpread?: number;
  sat: number;
  light: number;
  hdrBoost?: number;
  seed: number;
  /** Gentle Z-push behind center screen column so hero meshes & UI cards stay unobstructed. */
  centerPushZ?: number;
}

/**
 * Reusable stratified-random uniform 3D background field helper.
 * Fills indices [startIdx, endIdx) evenly across a jittered 3D lattice with
 * shuffled cell indices — zero Gaussian clumping and zero hollow ring artifacts.
 */
export function fillUniformBackground(
  p: Float32Array,
  col: Float32Array,
  startIdx: number,
  endIdx: number,
  opts: BgOptions,
) {
  const total = Math.max(0, endIdx - startIdx);
  if (total === 0) return;

  const boundsX = opts.boundsX ?? 6.2;
  const boundsY = opts.boundsY ?? 4.6;
  const minZ = opts.minZ ?? -4.4;
  const maxZ = opts.maxZ ?? 0.55;
  const spanX = boundsX * 2;
  const spanY = boundsY * 2;
  const spanZ = maxZ - minZ;
  const centerPushZ = opts.centerPushZ ?? 0;
  const hueSpread = opts.hueSpread ?? 0.04;
  const hdrBoost = opts.hdrBoost ?? 1.38;

  // Match 3D lattice proportions to the volume aspect ratio.
  const volume = spanX * spanY * spanZ;
  const unit = Math.cbrt(volume / total);
  const nx = Math.max(1, Math.ceil(spanX / unit));
  const ny = Math.max(1, Math.ceil(spanY / unit));
  const nz = Math.max(1, Math.ceil(total / (nx * ny)));

  const cellX = spanX / nx;
  const cellY = spanY / ny;
  const cellZ = spanZ / nz;
  const capacity = nx * ny * nz;

  const rng = mulberry32(opts.seed);
  // Deterministic linear congruential stride visits every cell pseudo-randomly without allocating a huge shuffle array.
  const stride = Math.max(1, Math.floor(capacity * 0.6180339887) | 1);
  let stepSeed = stride;
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  while (gcd(stepSeed, capacity) !== 1) stepSeed += 2;
  const offset = Math.floor(rng() * capacity);

  for (let i = 0; i < total; i++) {
    const cellIdx = (offset + i * stepSeed) % capacity;
    const ixCell = cellIdx % nx;
    const iyCell = Math.floor(cellIdx / nx) % ny;
    const izCell = Math.floor(cellIdx / (nx * ny));

    const x = -boundsX + (ixCell + 0.04 + rng() * 0.92) * cellX;
    const y = -boundsY + (iyCell + 0.04 + rng() * 0.92) * cellY;
    let z = minZ + (izCell + 0.04 + rng() * 0.92) * cellZ;

    // Gently recess center-column particles deeper behind hero objects / obsidian UI cards.
    if (centerPushZ > 0) {
      const rx = x / 2.25;
      const ry = y / 1.45;
      const r2 = rx * rx + ry * ry;
      const pushMask = smoothstep(1.25, 0.0, r2);
      z -= pushMask * centerPushZ;
    }

    const idx = (startIdx + i) * 3;
    p[idx] = x;
    p[idx + 1] = y;
    p[idx + 2] = z;

    // Natural celestial luminance variation across deep vs foreground stars.
    const depthNorm = (z - (minZ - centerPushZ)) / (spanZ + centerPushZ);
    const sparkle = 0.68 + rng() * 0.56;
    const boost = hdrBoost * (0.72 + 0.42 * Math.max(0, Math.min(1, depthNorm))) * sparkle;
    const h = (((opts.hue + (rng() - 0.5) * hueSpread) % 1) + 1) % 1;
    c.setHSL(h, opts.sat, opts.light);
    col[idx] = c.r * boost;
    col[idx + 1] = c.g * boost;
    col[idx + 2] = c.b * boost;
  }
}

/** Generate a wide uniformly random initial starfield spanning full camera frustum & beyond. */
export function fillInitialRandomStarfield(p: Float32Array, col: Float32Array, count: number) {
  fillUniformBackground(p, col, 0, count, {
    boundsX: 6.4,
    boundsY: 4.6,
    minZ: -3.8,
    maxZ: 2.1,
    hue: 0.59,
    hueSpread: 0.08,
    sat: 0.62,
    light: 0.72,
    hdrBoost: 1.48,
    seed: 101,
  });
}

// LOGO: bold, thickened "DT" emblem (~68% of particles, 1.65–1.95x HDR boost)
// plus 32% uniform 3D background field. Crisp hollow counter inside "D" and generous D/T gap.
const logo: Filler = (p, col, n) => {
  const rng = mulberry32(42);
  const logoCount = Math.floor(n * 0.68);

  // Stroke segments weighted roughly by surface area for even bold density:
  // 0: D vertical stem, 1: D top shoulder, 2: D bottom shoulder,
  // 3: D outer circular bowl, 4: T top crossbar, 5: T vertical stem.
  const weights = [0.19, 0.04, 0.04, 0.34, 0.2, 0.19];
  const cum: number[] = [];
  let acc = 0;
  for (let w = 0; w < weights.length; w++) {
    acc += weights[w];
    cum.push(acc);
  }

  for (let i = 0; i < logoCount; i++) {
    const pick = rng();
    let x = 0;
    let y = 0;
    // Cross-section coordinate in [-1, 1] used to sculpt slightly brighter hot core.
    let cross = 0;

    // Triangular-blended offset fills thick strokes cleanly with a denser glowing spine.
    const sampleBand = () => {
      const a = rng() * 2 - 1;
      const b = rng() * 2 - 1;
      return (a * 0.65 + b * 0.35);
    };

    if (pick < cum[0]) {
      // "D" vertical stem: bold half-width 0.095 (total ~0.19 vs hairline before).
      const u = rng();
      cross = sampleBand();
      x = -0.96 + cross * 0.095;
      y = -0.54 + u * 1.08 + (rng() - 0.5) * 0.015;
    } else if (pick < cum[1]) {
      // "D" top shoulder
      const u = rng();
      cross = sampleBand();
      x = -0.96 + u * 0.18;
      y = 0.525 + cross * 0.09;
    } else if (pick < cum[2]) {
      // "D" bottom shoulder
      const u = rng();
      cross = sampleBand();
      x = -0.96 + u * 0.18;
      y = -0.525 + cross * 0.09;
    } else if (pick < cum[3]) {
      // "D" half-circle bowl — outer radius leaves a wide crisp hollow counter.
      const a = -Math.PI / 2 + rng() * Math.PI;
      cross = sampleBand();
      const r = 0.525 + cross * 0.09;
      x = -0.78 + Math.cos(a) * r;
      y = Math.sin(a) * r;
    } else if (pick < cum[4]) {
      // "T" top crossbar (clean gap from D right edge -0.165 to T left edge +0.12)
      const u = rng();
      cross = sampleBand();
      x = 0.14 + u * 0.96;
      y = 0.525 + cross * 0.094;
    } else {
      // "T" vertical stem
      const u = rng();
      cross = sampleBand();
      x = 0.62 + cross * 0.095;
      y = -0.54 + u * 1.06 + (rng() - 0.5) * 0.015;
    }

    // Subtle sculpted Z-depth volume around [-0.10, +0.10].
    const z = (rng() * 2 - 1) * 0.1;

    const idx = i * 3;
    p[idx] = x;
    p[idx + 1] = y;
    p[idx + 2] = z;

    // Extra HDR luminance on Slide 1 "DT" core (1.42x rim → 1.64x spine) preserving crisp grain inside strokes.
    const coreWeight = 1 - Math.abs(cross);
    const hdr = 1.42 + coreWeight * 0.22;
    const h = 0.58 + (x + 1) * 0.018 + (rng() - 0.5) * 0.015;
    const l = 0.68 + coreWeight * 0.08;
    c.setHSL(h, 0.56, l);
    col[idx] = c.r * hdr;
    col[idx + 1] = c.g * hdr;
    col[idx + 2] = c.b * hdr;
  }

  // Remaining 32% fills the entire viewport uniformly with celestial depth.
  fillUniformBackground(p, col, logoCount, n, {
    boundsX: 6.2,
    boundsY: 4.5,
    minZ: -4.2,
    maxZ: 0.75,
    hue: 0.59,
    hueSpread: 0.06,
    sat: 0.62,
    light: 0.68,
    hdrBoost: 1.32,
    seed: 102,
    centerPushZ: 0.75,
  });
};

// Non-motif hero & UI beats: full-viewport stratified-random uniform 3D dispersion
// with gentle center Z-depth push (no cramped rings, no center blobs, zero empty corners).
const phone: Filler = (p, col, n) =>
  fillUniformBackground(p, col, 0, n, {
    boundsX: 6.2,
    boundsY: 4.6,
    minZ: -4.2,
    maxZ: 0.35,
    hue: 0.58,
    hueSpread: 0.06,
    sat: 0.56,
    light: 0.7,
    hdrBoost: 1.38,
    seed: 201,
    centerPushZ: 1.35,
  });

const scan: Filler = (p, col, n) =>
  fillUniformBackground(p, col, 0, n, {
    boundsX: 6.4,
    boundsY: 4.6,
    minZ: -4.2,
    maxZ: 0.35,
    hue: 0.51,
    hueSpread: 0.06,
    sat: 0.85,
    light: 0.65,
    hdrBoost: 1.38,
    seed: 202,
    centerPushZ: 1.5,
  });

const features: Filler = (p, col, n) =>
  fillUniformBackground(p, col, 0, n, {
    boundsX: 6.4,
    boundsY: 4.6,
    minZ: -4.3,
    maxZ: 0.35,
    hue: 0.52,
    hueSpread: 0.08,
    sat: 0.78,
    light: 0.66,
    hdrBoost: 1.4,
    seed: 203,
    centerPushZ: 1.45,
  });

// GRAPH (nnGenerate): 62% looser, airy layered lattice + 38% uniform background field.
const graph: Filler = (p, col, n) => {
  const rng = mulberry32(301);
  const motifCount = Math.floor(n * 0.62);
  const layers = 5;
  const perLayer = 10;

  for (let i = 0; i < motifCount; i++) {
    const nodeIdx = i % (layers * perLayer);
    const L = Math.floor(nodeIdx / perLayer);
    const N = nodeIdx % perLayer;
    const idx = i * 3;

    if (rng() < 0.58) {
      p[idx] = (L / (layers - 1) - 0.5) * 4.4 + (rng() - 0.5) * 0.24;
      p[idx + 1] = (N / (perLayer - 1) - 0.5) * 2.9 + (rng() - 0.5) * 0.22;
      p[idx + 2] = -0.95 + (rng() - 0.5) * 1.1;
    } else {
      const L2 = Math.min(L + 1, layers - 1);
      const N2 = Math.floor(rng() * perLayer);
      const t = rng();
      const x1 = (L / (layers - 1) - 0.5) * 4.4;
      const x2 = (L2 / (layers - 1) - 0.5) * 4.4;
      const y1 = (N / (perLayer - 1) - 0.5) * 2.9;
      const y2 = (N2 / (perLayer - 1) - 0.5) * 2.9;
      p[idx] = x1 + (x2 - x1) * t + (rng() - 0.5) * 0.08;
      p[idx + 1] = y1 + (y2 - y1) * t + (rng() - 0.5) * 0.08;
      p[idx + 2] = -0.95 + (rng() - 0.5) * 0.9;
    }

    c.setHSL(0.55 + (rng() - 0.5) * 0.04, 0.72, 0.62 + rng() * 0.16);
    col[idx] = c.r * 1.38;
    col[idx + 1] = c.g * 1.38;
    col[idx + 2] = c.b * 1.38;
  }

  fillUniformBackground(p, col, motifCount, n, {
    boundsX: 6.4,
    boundsY: 4.6,
    minZ: -4.4,
    maxZ: 0.4,
    hue: 0.54,
    hueSpread: 0.06,
    sat: 0.68,
    light: 0.64,
    hdrBoost: 1.36,
    seed: 302,
    centerPushZ: 1.1,
  });
};

// TWIN (nnToTwin): 62% spacious volumetric twin cloud + 38% uniform background field.
const twin: Filler = (p, col, n) => {
  const rng = mulberry32(303);
  const motifCount = Math.floor(n * 0.62);

  for (let i = 0; i < motifCount; i++) {
    const idx = i * 3;
    const shell = rng() < 0.55;
    let x = (rng() - 0.5) * 3.8;
    let y = (rng() - 0.5) * 2.4 - 0.1;
    let z = -0.8 + (rng() - 0.5) * 1.9;
    if (shell) {
      // Gently push outward along XZ so building footprint reads clearly inside.
      const len = Math.max(0.25, Math.hypot(x, z + 0.8));
      const scale = Math.max(1, 1.55 / len);
      x *= scale;
      z = -0.8 + (z + 0.8) * scale;
    }
    p[idx] = x;
    p[idx + 1] = y;
    p[idx + 2] = z;

    c.setHSL(0.11 + (rng() - 0.5) * 0.05, 0.5, 0.64 + rng() * 0.12);
    col[idx] = c.r * 1.38;
    col[idx + 1] = c.g * 1.38;
    col[idx + 2] = c.b * 1.38;
  }

  fillUniformBackground(p, col, motifCount, n, {
    boundsX: 6.4,
    boundsY: 4.6,
    minZ: -4.4,
    maxZ: 0.4,
    hue: 0.1,
    hueSpread: 0.08,
    sat: 0.48,
    light: 0.64,
    hdrBoost: 1.36,
    seed: 304,
    centerPushZ: 1.1,
  });
};

const voxels: Filler = (p, col, n) =>
  fillUniformBackground(p, col, 0, n, {
    boundsX: 6.5,
    boundsY: 4.8,
    minZ: -4.5,
    maxZ: 0.4,
    hue: 0.09,
    hueSpread: 0.06,
    sat: 0.56,
    light: 0.64,
    hdrBoost: 1.4,
    seed: 204,
    centerPushZ: 1.4,
  });

const motes: Filler = (p, col, n) =>
  fillUniformBackground(p, col, 0, n, {
    boundsX: 6.5,
    boundsY: 4.8,
    minZ: -4.5,
    maxZ: 0.35,
    hue: 0.1,
    hueSpread: 0.08,
    sat: 0.48,
    light: 0.65,
    hdrBoost: 1.4,
    seed: 205,
    centerPushZ: 1.5,
  });

const tokens: Filler = (p, col, n) =>
  fillUniformBackground(p, col, 0, n, {
    boundsX: 6.3,
    boundsY: 4.6,
    minZ: -4.4,
    maxZ: 0.3,
    hue: 0.85,
    hueSpread: 0.08,
    sat: 0.6,
    light: 0.68,
    hdrBoost: 1.4,
    seed: 206,
    centerPushZ: 1.65,
  });

const chips: Filler = (p, col, n) =>
  fillUniformBackground(p, col, 0, n, {
    boundsX: 6.3,
    boundsY: 4.6,
    minZ: -4.4,
    maxZ: 0.3,
    hue: 0.82,
    hueSpread: 0.08,
    sat: 0.58,
    light: 0.68,
    hdrBoost: 1.4,
    seed: 207,
    centerPushZ: 1.65,
  });

const pulses: Filler = (p, col, n) =>
  fillUniformBackground(p, col, 0, n, {
    boundsX: 6.4,
    boundsY: 4.6,
    minZ: -4.4,
    maxZ: 0.3,
    hue: 0.57,
    hueSpread: 0.09,
    sat: 0.88,
    light: 0.7,
    hdrBoost: 1.44,
    seed: 208,
    centerPushZ: 1.65,
  });

// CLOUD (vectorSearch): 65% spacious 6-cluster embedding nebula + 35% uniform background field.
const cloud: Filler = (p, col, n) => {
  const rng = mulberry32(401);
  const motifCount = Math.floor(n * 0.65);
  const clusters = 6;
  const centers: Array<[number, number, number]> = [];
  for (let k = 0; k < clusters; k++) {
    const a = (k / clusters) * Math.PI * 2 + 0.25;
    centers.push([
      Math.cos(a) * 2.15,
      Math.sin(a) * 1.25,
      -0.95 + (rng() - 0.5) * 1.2,
    ]);
  }

  for (let i = 0; i < motifCount; i++) {
    const k = i % clusters;
    const center = centers[k];
    fib(i, motifCount, tmp, 0.42 + rng() * 0.16);
    const spread = 0.82 + rng() * 0.62;
    const idx = i * 3;
    p[idx] = center[0] + tmp.x * spread;
    p[idx + 1] = center[1] + tmp.y * spread;
    p[idx + 2] = center[2] + tmp.z * spread;
    c.setHSL(0.55 + (k / clusters) * 0.08, 0.68, 0.62 + (k / clusters) * 0.14);
    col[idx] = c.r * 1.42;
    col[idx + 1] = c.g * 1.42;
    col[idx + 2] = c.b * 1.42;
  }

  fillUniformBackground(p, col, motifCount, n, {
    boundsX: 6.5,
    boundsY: 4.8,
    minZ: -4.5,
    maxZ: 0.4,
    hue: 0.58,
    hueSpread: 0.07,
    sat: 0.64,
    light: 0.64,
    hdrBoost: 1.38,
    seed: 402,
    centerPushZ: 0.7,
  });
};

// FRUSTUMS (multiCam): 60% wide perimeter tracking beams + 40% uniform background field.
const frustums: Filler = (p, col, n) => {
  const rng = mulberry32(403);
  const motifCount = Math.floor(n * 0.6);
  const cams: Array<[number, number, number]> = [
    [-2.75, 1.35, -0.5],
    [2.75, 1.35, -0.5],
    [-2.75, -1.25, -0.75],
    [2.75, -1.25, -0.75],
  ];

  for (let i = 0; i < motifCount; i++) {
    const cam = cams[i % cams.length];
    const t = rng() * 0.62;
    const spread = 0.34 * t + 0.05;
    const idx = i * 3;
    p[idx] = cam[0] + (0 - cam[0]) * t + (rng() - 0.5) * spread;
    p[idx + 1] = cam[1] + (0 - cam[1]) * t + (rng() - 0.5) * spread;
    p[idx + 2] = cam[2] + (-1.4 - cam[2]) * t + (rng() - 0.5) * spread;
    c.setHSL(0.57 + (rng() - 0.5) * 0.04, 0.82, 0.66);
    col[idx] = c.r * 1.4;
    col[idx + 1] = c.g * 1.4;
    col[idx + 2] = c.b * 1.4;
  }

  fillUniformBackground(p, col, motifCount, n, {
    boundsX: 6.5,
    boundsY: 4.8,
    minZ: -4.5,
    maxZ: 0.35,
    hue: 0.58,
    hueSpread: 0.07,
    sat: 0.64,
    light: 0.65,
    hdrBoost: 1.38,
    seed: 404,
    centerPushZ: 1.2,
  });
};

// MATCHES (reid): full-viewport uniform dispersion recessed cleanly behind ReidBoard.
const matches: Filler = (p, col, n) =>
  fillUniformBackground(p, col, 0, n, {
    boundsX: 6.5,
    boundsY: 4.8,
    minZ: -4.5,
    maxZ: 0.3,
    hue: 0.56,
    hueSpread: 0.08,
    sat: 0.66,
    light: 0.68,
    hdrBoost: 1.4,
    seed: 209,
    centerPushZ: 1.75,
  });

// PIN (locateTarget): 60% spacious emerald-cyan convergence halo + 40% uniform background field.
const pin: Filler = (p, col, n) => {
  const rng = mulberry32(405);
  const motifCount = Math.floor(n * 0.6);

  for (let i = 0; i < motifCount; i++) {
    const a = (i / motifCount) * Math.PI * 2 + (rng() - 0.5) * 0.25;
    const band = rng();
    const r = 1.7 + band * 1.15;
    const idx = i * 3;
    p[idx] = Math.cos(a) * r;
    p[idx + 1] = Math.sin(a) * r * 0.62 - 0.05;
    p[idx + 2] = -0.85 + Math.sin(a * 2) * 0.45 + (rng() - 0.5) * 0.5;
    c.setHSL(0.44 + Math.cos(a) * 0.06, 0.85, 0.64 + rng() * 0.12);
    col[idx] = c.r * 1.44;
    col[idx + 1] = c.g * 1.44;
    col[idx + 2] = c.b * 1.44;
  }

  fillUniformBackground(p, col, motifCount, n, {
    boundsX: 6.5,
    boundsY: 4.8,
    minZ: -4.5,
    maxZ: 0.35,
    hue: 0.48,
    hueSpread: 0.1,
    sat: 0.7,
    light: 0.64,
    hdrBoost: 1.38,
    seed: 406,
    centerPushZ: 1.0,
  });
};

// HALO (resultsUI): full-viewport uniform starfield with cool cyan-emerald gradient behind ResultPanel.
const halo: Filler = (p, col, n) =>
  fillUniformBackground(p, col, 0, n, {
    boundsX: 6.5,
    boundsY: 4.8,
    minZ: -4.5,
    maxZ: 0.35,
    hue: 0.5,
    hueSpread: 0.12,
    sat: 0.7,
    light: 0.68,
    hdrBoost: 1.44,
    seed: 210,
    centerPushZ: 1.75,
  });

export const ATTRACTORS: Record<AttractorId, Filler> = {
  logo,
  phone,
  scan,
  features,
  graph,
  twin,
  voxels,
  motes,
  tokens,
  chips,
  pulses,
  cloud,
  frustums,
  matches,
  pin,
  halo,
};

/** Build cached target buffers for a fixed particle count. */
export function buildAttractorCache(count: number) {
  const cache = {} as Record<AttractorId, { pos: Float32Array; col: Float32Array }>;
  (Object.keys(ATTRACTORS) as AttractorId[]).forEach((id) => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    ATTRACTORS[id](pos, col, count);
    cache[id] = { pos, col };
  });
  return cache;
}
