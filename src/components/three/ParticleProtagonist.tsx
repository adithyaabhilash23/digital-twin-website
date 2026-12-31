import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  buildAttractorCache,
  fillInitialRandomStarfield,
  type AttractorId,
} from "./attractors";
import { HIGH_FOCUS_UI_BEATS, findBeat, findAct, getBeat, type BeatId } from "../../lib/timeline";
import { globalProgress } from "../../hooks/useScrollProgress";
import {
  dampFactor,
  dampValue,
  lerp,
  lerpHueShortestArc,
  smoothstep,
} from "../../lib/easings";

interface Props {
  count?: number;
  reducedMotion?: boolean;
}

const HERO_BEATS: ReadonlySet<BeatId> = new Set([
  "phoneRise",
  "phoneDock",
  "floorPlan",
  "phoneScan",
  "featureDetect",
  "nnGenerate",
  "nnToTwin",
  "buildingReveal",
  "peopleWalk",
  "multiCam",
  "locateTarget",
]);

const INTRO_DURATION_S = 5.5;
const MORPH_DURATION_S = 7.0;
const BASE_FLOW_LAMBDA = 0.6;
const FAST_FLOW_LAMBDA = 2.4;
const MAX_FLOW_SPEED = 1.65;
const FAST_MAX_FLOW_SPEED = 4.6;

// Continuous scroll window for Beats 6 (featureDetect) & 7 (nnGenerate) dimming
// with soft ~18–22% fade shoulders extending cleanly into adjacent Beat 5 & Beat 8 spans.
const BEAT_SCAN = getBeat("phoneScan");
const BEAT_FEAT = getBeat("featureDetect");
const BEAT_NN = getBeat("nnGenerate");
const BEAT_TWIN = getBeat("nnToTwin");
const DIM_FADE_IN_START = BEAT_FEAT.start - (BEAT_SCAN.end - BEAT_SCAN.start) * 0.18;
const DIM_FADE_IN_END = BEAT_FEAT.start + (BEAT_FEAT.end - BEAT_FEAT.start) * 0.22;
const DIM_FADE_OUT_START = BEAT_NN.end - (BEAT_NN.end - BEAT_NN.start) * 0.2;
const DIM_FADE_OUT_END = BEAT_NN.end + (BEAT_TWIN.end - BEAT_TWIN.start) * 0.18;

/** Viscous quintic S-curve (zero velocity & acceleration at both ends). */
function smootherstep(u: number): number {
  return u * u * u * (u * (u * 6 - 15) + 10);
}

/** Deterministic PRNG for per-particle swirl attributes (zero runtime allocations). */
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

/** Bright hot-core circular sprite: solid white up to 0.45 radius, strong glow to 0.72, clean fade to 1.0. */
function makeParticleSprite(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, "rgba(255,255,255,1)");
  grad.addColorStop(0.45, "rgba(255,255,255,1)");
  grad.addColorStop(0.72, "rgba(255,255,255,0.65)");
  grad.addColorStop(1.0, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * 18,000-particle luminous field with:
 *  - Slow, viscous 5.5s curved emergence into Slide 1 "DT" using quintic smootherstep
 *  - Sub-laminar beat-to-beat fluid flow directly from each particle's live (x, y, z)
 *    position with ±20% per-particle viscosity variation and coherent spatial curl wave
 *  - Serene, half-speed ambient breathing/shimmer when settled
 *  - Zero per-frame heap allocations, dirty-flagged color uploads, and full GPU disposal
 */
export function ParticleProtagonist({ count = 18000, reducedMotion = false }: Props) {
  const cache = useMemo(() => buildAttractorCache(count), [count]);
  const spriteTex = useMemo(() => makeParticleSprite(), []);

  const sim = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const startPos = new Float32Array(count * 3);

    // Initialize directly into a wide random 3D starfield (NOT pre-assembled into "DT").
    fillInitialRandomStarfield(startPos, colors, count);
    positions.set(startPos);

    // Precompute deterministic per-particle motion parameters once on init.
    const rng = mulberry32(9001);
    const delay = new Float32Array(count);
    const swirlPhase = new Float32Array(count);
    const swirlSpeed = new Float32Array(count);
    const swirlAmp = new Float32Array(count);
    const viscosity = new Float32Array(count);
    const curlAxis = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      delay[i] = rng() * 0.42;
      swirlPhase[i] = rng() * Math.PI * 2;
      swirlSpeed[i] = 0.55 + rng() * 0.75; // slowed ~60% (0.55–1.3)
      swirlAmp[i] = 0.35 + rng() * 0.4; // softened arcs (0.35–0.75)
      viscosity[i] = 0.8 + rng() * 0.4; // ±20% per-particle viscosity variation

      // Uniformly distributed unit vector on sphere for orthogonal curl displacement.
      const u = rng() * 2 - 1;
      const theta = rng() * Math.PI * 2;
      const s = Math.sqrt(Math.max(0, 1 - u * u));
      curlAxis[i * 3] = s * Math.cos(theta);
      curlAxis[i * 3 + 1] = s * Math.sin(theta);
      curlAxis[i * 3 + 2] = u;
    }

    return {
      positions,
      colors,
      startPos,
      delay,
      swirlPhase,
      swirlSpeed,
      swirlAmp,
      viscosity,
      curlAxis,
    };
  }, [count]);

  const { geometry, material, points } = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(sim.positions, 3));
    geom.setAttribute("color", new THREE.BufferAttribute(sim.colors, 3));
    const mat = new THREE.PointsMaterial({
      vertexColors: true,
      map: spriteTex ?? undefined,
      size: 0.062,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const pts = new THREE.Points(geom, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 1;
    return { geometry: geom, material: mat, points: pts };
  }, [sim, spriteTex]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
      spriteTex?.dispose();
    };
  }, [geometry, material, spriteTex]);

  const currentTarget = useRef<AttractorId>("logo");
  const currentHue = useRef(0.6);
  const targetOpacity = useRef(0.9);
  const targetSize = useRef(0.062);
  const brightnessMul = useRef(1.0);
  const prevProgress = useRef(0);
  const scrollSpeedRef = useRef(0);
  const elapsed = useRef(0);
  const introClock = useRef(0);
  const flowClock = useRef(MORPH_DURATION_S);
  const isIntro = useRef(true);
  const colorsDirty = useRef(true);
  const reducedInitRef = useRef(false);

  useFrame((_, dt) => {
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);
    elapsed.current += clampedDt;

    // Respect prefers-reduced-motion: settle straight into initial state with minimal motion.
    if (reducedMotion && !reducedInitRef.current) {
      reducedInitRef.current = true;
      isIntro.current = false;
      introClock.current = INTRO_DURATION_S;
      flowClock.current = MORPH_DURATION_S;
      sim.positions.set(cache[currentTarget.current].pos);
      sim.startPos.set(cache[currentTarget.current].pos);
      sim.colors.set(cache[currentTarget.current].col);
      (geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
      colorsDirty.current = false;
    }

    const p = globalProgress.get();
    const instantScrollSpeed =
      clampedDt > 0.0001 ? Math.abs(p - prevProgress.current) / clampedDt : 0;
    prevProgress.current = p;
    scrollSpeedRef.current = dampValue(
      scrollSpeedRef.current,
      Math.min(instantScrollSpeed, 2.0),
      6.0,
      clampedDt,
    );
    const catchup = smoothstep(0.06, 0.35, scrollSpeedRef.current);

    const beat = findBeat(p);
    const act = findAct(p);

    if (beat.protagonist !== currentTarget.current) {
      // Transition seamlessly from each particle's current live (x, y, z) position — never reset/snap.
      currentTarget.current = beat.protagonist;
      isIntro.current = false;
      flowClock.current = 0;
      colorsDirty.current = true;
    }

    currentHue.current = lerpHueShortestArc(
      currentHue.current,
      act.hue,
      dampFactor(2.0, clampedDt),
    );

    const target = cache[currentTarget.current];
    const {
      positions: pos,
      colors: col,
      startPos,
      delay,
      swirlPhase,
      swirlSpeed,
      swirlAmp,
      viscosity,
      curlAxis,
    } = sim;
    const tpos = target.pos;
    const tcol = target.col;
    const now = elapsed.current;
    const huePhase = currentHue.current * Math.PI * 2;
    const shouldUpdateColor = colorsDirty.current;

    // Serene idle breathing/shimmer frequency (~50% slower than before).
    const shimmerAmp = reducedMotion ? 0.002 : beat.id === "heroLogo" ? 0.009 : 0.015;
    const shRate = 0.32;
    let maxColorDelta = 0;

    if (isIntro.current) {
      introClock.current = Math.min(INTRO_DURATION_S, introClock.current + clampedDt);
      const normT = introClock.current / INTRO_DURATION_S;
      const cf = dampFactor(1.4, clampedDt);
      const swirlScale = reducedMotion ? 0 : 0.48;

      for (let i = 0; i < count; i++) {
        const ix = i * 3;
        const iy = ix + 1;
        const iz = ix + 2;

        const d = delay[i];
        const u = smoothstep(d, d + 0.58, normT);
        const e = smootherstep(u);

        const sx = startPos[ix];
        const sy = startPos[iy];
        const sz = startPos[iz];
        const dx = tpos[ix] - sx;
        const dy = tpos[iy] - sy;
        const dz = tpos[iz] - sz;

        const phase = swirlPhase[i];
        const shT = now * shRate + phase;
        const ox = Math.sin(shT + huePhase) * shimmerAmp;
        const oy = Math.cos(shT * 1.17 + huePhase * 0.5) * shimmerAmp;
        const oz = Math.sin(shT * 0.83) * shimmerAmp;

        if (swirlScale > 0 && u > 0 && u < 1) {
          const ax = curlAxis[ix];
          const ay = curlAxis[iy];
          const az = curlAxis[iz];
          let cx = ay * dz - az * dy;
          let cy = az * dx - ax * dz;
          let cz = ax * dy - ay * dx;
          const clen = Math.hypot(cx, cy, cz);
          if (clen > 0.001) {
            const inv = 1 / clen;
            cx *= inv;
            cy *= inv;
            cz *= inv;
          } else {
            cx = ax;
            cy = ay;
            cz = az;
          }

          const flight = Math.sin(u * Math.PI);
          const travel = Math.min(2.4, Math.hypot(dx, dy, dz) * 0.42 + 0.3);
          const wave = 0.65 + 0.35 * Math.sin(now * swirlSpeed[i] + phase);
          const arc = flight * swirlScale * swirlAmp[i] * travel * wave;

          pos[ix] = sx + dx * e + cx * arc + ox;
          pos[iy] = sy + dy * e + cy * arc + oy;
          pos[iz] = sz + dz * e + cz * arc + oz;
        } else {
          pos[ix] = sx + dx * e + ox;
          pos[iy] = sy + dy * e + oy;
          pos[iz] = sz + dz * e + oz;
        }

        if (shouldUpdateColor) {
          const dr = tcol[ix] - col[ix];
          const dg = tcol[iy] - col[iy];
          const db = tcol[iz] - col[iz];
          col[ix] += dr * cf;
          col[iy] += dg * cf;
          col[iz] += db * cf;
          const m = Math.max(Math.abs(dr), Math.abs(dg), Math.abs(db));
          if (m > maxColorDelta) maxColorDelta = m;
        }
      }

      if (normT >= 1) {
        isIntro.current = false;
        flowClock.current = MORPH_DURATION_S;
      }
    } else {
      // Sub-laminar beat-to-beat flow with scroll-velocity-adaptive catch-up:
      // calm λ=0.60 / vMax=1.65 during normal scroll, ramping smoothly to λ=2.4 / vMax=4.6 on fast flicks.
      flowClock.current = Math.min(MORPH_DURATION_S, flowClock.current + clampedDt);
      const flowNorm = flowClock.current / MORPH_DURATION_S;
      const flowEnv = reducedMotion ? 0 : Math.sin(flowNorm * Math.PI);
      const waveAmp = flowEnv * 0.22;
      const slowFlowT = now * 0.14;
      const cf = dampFactor(reducedMotion ? 8.0 : lerp(0.85, 2.6, catchup), clampedDt);
      const lambdaBase = reducedMotion ? 10.0 : lerp(BASE_FLOW_LAMBDA, FAST_FLOW_LAMBDA, catchup);
      const activeMaxSpeed = lerp(MAX_FLOW_SPEED, FAST_MAX_FLOW_SPEED, catchup);

      for (let i = 0; i < count; i++) {
        const ix = i * 3;
        const iy = ix + 1;
        const iz = ix + 2;

        const px = pos[ix];
        const py = pos[iy];
        const pz = pos[iz];

        const phase = swirlPhase[i];
        const shT = now * shRate + phase;
        const ox = Math.sin(shT + huePhase) * shimmerAmp;
        const oy = Math.cos(shT * 1.17 + huePhase * 0.5) * shimmerAmp;
        const oz = Math.sin(shT * 0.83) * shimmerAmp;

        let tx = tpos[ix] + ox;
        let ty = tpos[iy] + oy;
        let tz = tpos[iz] + oz;

        if (waveAmp > 0.001) {
          // Slow coherent spatial flow field — neighboring particles drift together like layered currents.
          tx += Math.sin(py * 0.8 + slowFlowT) * Math.cos(pz * 0.55 + slowFlowT * 0.7) * waveAmp;
          ty += Math.cos(px * 0.75 + slowFlowT * 0.9) * Math.sin(pz * 0.6 - slowFlowT * 0.6) * waveAmp;
          tz += Math.sin((px - py) * 0.5 + slowFlowT * 0.5) * waveAmp * 0.7;
        }

        const vis = viscosity[i];
        const k = 1 - Math.exp(-lambdaBase * vis * clampedDt);
        let stepX = (tx - px) * k;
        let stepY = (ty - py) * k;
        let stepZ = (tz - pz) * k;

        if (!reducedMotion) {
          // Viscous max-speed clamp scales up smoothly during fast flick-scrolls and relaxes back when slow.
          const maxStep = activeMaxSpeed * clampedDt * vis;
          const stepLen = Math.hypot(stepX, stepY, stepZ);
          if (stepLen > maxStep && stepLen > 0) {
            const s = maxStep / stepLen;
            stepX *= s;
            stepY *= s;
            stepZ *= s;
          }
        }

        pos[ix] = px + stepX;
        pos[iy] = py + stepY;
        pos[iz] = pz + stepZ;

        if (shouldUpdateColor) {
          const dr = tcol[ix] - col[ix];
          const dg = tcol[iy] - col[iy];
          const db = tcol[iz] - col[iz];
          col[ix] += dr * cf;
          col[iy] += dg * cf;
          col[iz] += db * cf;
          const m = Math.max(Math.abs(dr), Math.abs(dg), Math.abs(db));
          if (m > maxColorDelta) maxColorDelta = m;
        }
      }
    }

    (geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    if (shouldUpdateColor) {
      (geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
      const done = isIntro.current ? introClock.current >= INTRO_DURATION_S : flowClock.current >= MORPH_DURATION_S;
      if (maxColorDelta < 0.005 && done) {
        colorsDirty.current = false;
      }
    }

    // Point sizes & opacity envelopes preserved unchanged.
    const isUI = HIGH_FOCUS_UI_BEATS.has(beat.id);
    const isHero = HERO_BEATS.has(beat.id);
    const isMotif =
      beat.protagonist === "graph" ||
      beat.protagonist === "twin" ||
      beat.protagonist === "cloud" ||
      beat.protagonist === "frustums" ||
      beat.protagonist === "pin";

    const baseOpTarget =
      beat.id === "heroLogo"
        ? 0.96
        : isUI
          ? 0.58
          : isHero && !isMotif
            ? 0.62
            : 0.94;
    // Continuous smoothstep dimming ramp across Beats 6 (featureDetect) & 7 (nnGenerate)
    // with soft fade shoulders into Beats 5 & 8 so brightness transitions seamlessly with zero step.
    const dimIn = smoothstep(DIM_FADE_IN_START, DIM_FADE_IN_END, p);
    const dimOut = 1 - smoothstep(DIM_FADE_OUT_START, DIM_FADE_OUT_END, p);
    const dimAmount = dimIn * dimOut;
    const dimOp = Math.min(baseOpTarget * 0.48, 0.32);
    const opTarget = lerp(baseOpTarget, dimOp, dimAmount);
    const sizeTarget =
      beat.id === "heroLogo"
        ? 0.062
        : isUI
          ? 0.047
          : isHero && !isMotif
            ? 0.049
            : 0.055;

    const targetBrightness = lerp(1.0, 0.45, dimAmount);
    brightnessMul.current = dampValue(brightnessMul.current, targetBrightness, 4.0, clampedDt);
    material.color.setScalar(brightnessMul.current);

    targetOpacity.current = dampValue(targetOpacity.current, opTarget, 4.0, clampedDt);
    targetSize.current = dampValue(targetSize.current, sizeTarget, 4.0, clampedDt);

    const pulse = reducedMotion ? 0 : Math.sin(now * 1.0) * 0.0022;
    material.opacity = targetOpacity.current;
    material.size = targetSize.current + pulse;
  });

  return <primitive object={points} />;
}
