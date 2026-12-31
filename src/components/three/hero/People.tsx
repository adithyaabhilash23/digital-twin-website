import { useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { STAGE_BASE_Y } from "./blueprint";
import type { HeroRuntimeState } from "../HeroDirector";

interface Props {
  stateRef: MutableRefObject<HeroRuntimeState>;
  reducedMotion?: boolean;
}

interface Walker {
  path: THREE.CatmullRomCurve3;
  speed: number;
  offset: number;
  color: string;
}

const PERSON_SCALE = 0.028;
// Capsule (radius 1.6, length 4) bottom sits at y = -(2 + 1.6) = -3.6 in local space.
const CAPSULE_CENTER_Y = STAGE_BASE_Y + 3.6 * PERSON_SCALE;

const tmpPos = new THREE.Vector3();
const tmpNext = new THREE.Vector3();

/**
 * Stylized capsule-body + sphere-head figures grounded strictly on STAGE_BASE_Y
 * inside the corridor paths. Smoothly dim behind Act IV/V glass UI cards.
 */
export function People({ stateRef, reducedMotion = false }: Props) {
  const group = useRef<THREE.Group>(null);
  const meshes = useRef<Array<THREE.Group | null>>([]);
  const bodyMats = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const headMats = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const elapsed = useRef(0);

  const walkers = useMemo<Walker[]>(() => {
    const mk = (pts: [number, number][], speed: number, offset: number, color: string): Walker => ({
      path: new THREE.CatmullRomCurve3(
        pts.map(([x, z]) => new THREE.Vector3(x, 0, z)),
        true,
        "catmullrom",
        0.2,
      ),
      speed,
      offset,
      color,
    });
    return [
      mk([[-1.35, -0.7], [-0.55, -0.7], [-0.35, 0.0], [-1.35, 0.5]], 0.06, 0.0, "#ff5a6a"),
      mk([[0.35, -0.7], [1.35, -0.7], [1.35, 0.5], [0.35, 0.5]], 0.05, 0.35, "#7ad9ff"),
      mk([[-1.15, 0.45], [1.15, 0.45], [1.15, -0.45], [-1.15, -0.45]], 0.04, 0.6, "#ffd58a"),
      mk([[-1.0, -0.45], [1.0, -0.45]], 0.07, 0.15, "#c8a8ff"),
      mk([[-0.7, 0.2], [0.7, 0.6], [0.7, -0.6], [-0.7, -0.6]], 0.045, 0.8, "#a8ffce"),
      mk([[1.25, -0.85], [1.25, 0.85]], 0.05, 0.5, "#ffb84d"),
      mk([[-1.4, 0.75], [-0.6, 0.4], [-0.6, -0.4], [-1.4, -0.75]], 0.055, 0.25, "#ff8bd2"),
      mk([[0.25, -0.85], [0.25, 0.85]], 0.05, 0.7, "#8affff"),
    ];
  }, []);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);
    elapsed.current += clampedDt * (reducedMotion ? 0.18 : 1.0);

    const { peopleVis, peopleAlpha, peopleAct } = stateRef.current;
    const alpha = peopleVis ? peopleAlpha : 0;
    g.visible = alpha > 0.005;
    if (!g.visible) return;

    const now = elapsed.current;
    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i];
      const m = meshes.current[i];
      if (!m) continue;

      const t = ((now * w.speed + w.offset) % 1 + 1) % 1;
      w.path.getPointAt(t, tmpPos);
      w.path.getPointAt((t + 0.01) % 1, tmpNext);

      const bob = reducedMotion ? 0 : Math.abs(Math.sin(now * 5.5 + i)) * 0.016;
      m.position.set(tmpPos.x, CAPSULE_CENTER_Y + bob, tmpPos.z);
      m.lookAt(tmpNext.x, m.position.y, tmpNext.z);

      const entry = Math.max(0, Math.min(1, (peopleAct - i * 0.05) * 2));
      const walkerAlpha = entry * alpha;
      m.scale.setScalar(Math.max(0.001, PERSON_SCALE * (0.65 + 0.35 * entry)));
      m.visible = walkerAlpha > 0.01;

      const bMat = bodyMats.current[i];
      if (bMat) bMat.opacity = walkerAlpha;
      const hMat = headMats.current[i];
      if (hMat) hMat.opacity = walkerAlpha;
    }
  });

  return (
    <group ref={group} visible={false}>
      {walkers.map((w, i) => (
        <group
          key={i}
          ref={(el) => {
            meshes.current[i] = el;
          }}
        >
          <mesh position={[0, 0, 0]}>
            <capsuleGeometry args={[1.6, 4, 4, 8]} />
            <meshStandardMaterial
              ref={(el) => {
                bodyMats.current[i] = el;
              }}
              color={w.color}
              emissive={w.color}
              emissiveIntensity={0.28}
              roughness={0.62}
              metalness={0.1}
              transparent
              opacity={0}
            />
          </mesh>
          <mesh position={[0, 4.6, 0]}>
            <sphereGeometry args={[1.7, 12, 12]} />
            <meshStandardMaterial
              ref={(el) => {
                headMats.current[i] = el;
              }}
              color="#f4e8dc"
              emissive={w.color}
              emissiveIntensity={0.1}
              roughness={0.72}
              transparent
              opacity={0}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
