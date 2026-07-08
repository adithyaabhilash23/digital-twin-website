import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { buildAttractorCache, type AttractorId } from "./attractors";
import { findBeat, findAct } from "../../lib/timeline";
import { globalProgress } from "../../hooks/useScrollProgress";

interface Props {
  count?: number;
}

/**
 * The persistent particle protagonist. Mounted once for the whole experience.
 * Reads globalProgress every frame, resolves the current beat's attractor,
 * lerps positions/colors toward that target, and drifts with subtle
 * turbulence keyed off the current act's mood hue.
 */
export function ParticleProtagonist({ count = 24000 }: Props) {
  const pointsRef = useRef<THREE.Points>(null);
  const materialRef = useRef<THREE.PointsMaterial>(null);

  const cache = useMemo(() => buildAttractorCache(count), [count]);

  // Live attribute buffers (mutated per frame).
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    // Start scattered
    for (let i = 0; i < count; i++) {
      arr[i * 3]     = (Math.random() - 0.5) * 3;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 3;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 3;
    }
    return arr;
  }, [count]);
  const colors = useMemo(() => new Float32Array(count * 3).fill(0.6), [count]);

  // Per-particle velocities for organic settle
  const velocities = useMemo(() => new Float32Array(count * 3), [count]);

  const currentTarget = useRef<AttractorId>("logo");
  const morphT = useRef(0); // 0..1 fraction of morph in progress

  useFrame((_, dt) => {
    const p = globalProgress.get();
    const beat = findBeat(p);
    const act = findAct(p);

    if (beat.protagonist !== currentTarget.current) {
      currentTarget.current = beat.protagonist;
      morphT.current = 0;
    }
    morphT.current = Math.min(1, morphT.current + dt * 0.9);

    const target = cache[currentTarget.current];
    // Softness: farther particles catch up faster (feels like ink).
    const attract = 2.4;
    const damping = 6.0;
    const turb = 0.05 + Math.sin(performance.now() * 0.0005) * 0.02;

    const pos = positions;
    const col = colors;
    const vel = velocities;
    const tpos = target.pos;
    const tcol = target.col;

    // Color lerp factor (smoother than position)
    const cf = Math.min(1, dt * 2.0);

    for (let i = 0; i < count; i++) {
      const ix = i * 3, iy = ix + 1, iz = ix + 2;
      const dx = tpos[ix] - pos[ix];
      const dy = tpos[iy] - pos[iy];
      const dz = tpos[iz] - pos[iz];

      // Add per-particle turbulence swirl scaled by act hue for personality.
      const t = performance.now() * 0.0008 + i * 0.013;
      const swirl = turb;
      const tx = Math.sin(t + act.hue * 6.2) * swirl;
      const ty = Math.cos(t * 1.3 + act.hue * 3.1) * swirl;
      const tz = Math.sin(t * 0.7) * swirl;

      vel[ix] += (dx * attract + tx) * dt;
      vel[iy] += (dy * attract + ty) * dt;
      vel[iz] += (dz * attract + tz) * dt;

      vel[ix] -= vel[ix] * damping * dt;
      vel[iy] -= vel[iy] * damping * dt;
      vel[iz] -= vel[iz] * damping * dt;

      pos[ix] += vel[ix] * dt;
      pos[iy] += vel[iy] * dt;
      pos[iz] += vel[iz] * dt;

      col[ix] += (tcol[ix] - col[ix]) * cf;
      col[iy] += (tcol[iy] - col[iy]) * cf;
      col[iz] += (tcol[iz] - col[iz]) * cf;
    }

    const geom = pointsRef.current!.geometry as THREE.BufferGeometry;
    (geom.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (geom.attributes.color as THREE.BufferAttribute).needsUpdate = true;

    if (materialRef.current) {
      // Subtle breathing size across acts, larger during hero/halo beats.
      const base =
        beat.protagonist === "logo" || beat.protagonist === "halo" ? 0.032 :
        beat.protagonist === "voxels" ? 0.022 : 0.018;
      materialRef.current.size = base + Math.sin(performance.now() * 0.002) * 0.002;
    }
  });

  return (
    <points ref={pointsRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial
        ref={materialRef}
        vertexColors
        size={0.035}
        sizeAttenuation
        transparent
        opacity={1}
        depthWrite={false}
        fog={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
