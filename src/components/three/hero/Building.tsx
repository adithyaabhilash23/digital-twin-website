import { useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { WALLS, ROOMS, STAGE_BASE_Y } from "./blueprint";
import type { HeroRuntimeState } from "../HeroDirector";

interface Props {
  stateRef: MutableRefObject<HeroRuntimeState>;
}

const WALL_HEIGHT = 0.62;
const SLAB_THICKNESS = 0.04;

/**
 * The Digital Twin under construction. Extrudes straight from the exact
 * FloorPlan footprint anchored at STAGE_BASE_Y = -0.52 with balanced interior
 * lighting (zero glaring wall hotspots) and smooth fade-out into Act IV.
 */
export function Building({ stateRef }: Props) {
  const group = useRef<THREE.Group>(null);
  const wallsRef = useRef<THREE.Group>(null);
  const slabMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const wallMats = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const roomLights = useRef<Array<THREE.PointLight | null>>([]);
  const furnRef = useRef<THREE.Group>(null);
  const furnMats = useRef<Array<THREE.MeshStandardMaterial | null>>([]);

  const wallGeoms = useMemo(() => {
    return WALLS.map((w) => {
      const dx = w.x2 - w.x1;
      const dz = w.z2 - w.z1;
      return {
        length: Math.hypot(dx, dz),
        angle: Math.atan2(dz, dx),
        cx: (w.x1 + w.x2) / 2,
        cz: (w.z1 + w.z2) / 2,
      };
    });
  }, []);

  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const { buildVis, buildAlpha, buildProg } = stateRef.current;

    const alpha = buildVis ? buildAlpha : 0;
    g.visible = alpha > 0.005;
    if (!g.visible) return;

    if (slabMatRef.current) {
      slabMatRef.current.opacity = alpha * 0.96;
    }

    if (wallsRef.current) {
      const total = wallsRef.current.children.length;
      for (let i = 0; i < total; i++) {
        const child = wallsRef.current.children[i] as THREE.Mesh;
        const t = Math.max(0, Math.min(1, buildProg * total - i));
        child.scale.y = Math.max(0.001, t);
        child.position.y = STAGE_BASE_Y + (t * WALL_HEIGHT) / 2;
        const wMat = wallMats.current[i];
        if (wMat) {
          wMat.opacity = alpha * 0.72 * Math.max(0.01, t);
        }
      }
    }

    for (let i = 0; i < roomLights.current.length; i++) {
      const light = roomLights.current[i];
      if (!light) continue;
      const t = Math.max(0, Math.min(1, (buildProg - 0.5) * 3 - i * 0.4));
      light.intensity = t * 0.48 * alpha;
    }

    if (furnRef.current) {
      const t = Math.max(0, Math.min(1, (buildProg - 0.72) * 3.5));
      furnRef.current.scale.setScalar(Math.max(0.001, t));
      furnRef.current.visible = t > 0.02;
      for (let i = 0; i < furnMats.current.length; i++) {
        const m = furnMats.current[i];
        if (m) m.opacity = alpha * t;
      }
    }
  });

  return (
    <group ref={group} visible={false}>
      {/* floor slab top rests strictly at STAGE_BASE_Y = -0.52 */}
      <mesh position={[0, STAGE_BASE_Y - SLAB_THICKNESS / 2, 0]} receiveShadow>
        <boxGeometry args={[3.4, SLAB_THICKNESS, 2.2]} />
        <meshStandardMaterial
          ref={slabMatRef}
          color="#0a1a26"
          metalness={0.35}
          roughness={0.68}
          transparent
          opacity={0}
        />
      </mesh>

      {/* walls extruded from blueprint segments */}
      <group ref={wallsRef}>
        {wallGeoms.map((w, i) => (
          <mesh
            key={i}
            position={[w.cx, STAGE_BASE_Y + WALL_HEIGHT / 2, w.cz]}
            rotation={[0, -w.angle, 0]}
            renderOrder={2}
          >
            <boxGeometry args={[w.length, WALL_HEIGHT, 0.04]} />
            <meshStandardMaterial
              ref={(el) => {
                wallMats.current[i] = el;
              }}
              color="#9fd4f2"
              emissive="#2d6e9c"
              emissiveIntensity={0.18}
              metalness={0.1}
              roughness={0.6}
              transparent
              opacity={0}
            />
          </mesh>
        ))}
      </group>

      {/* soft motivated room lights */}
      {ROOMS.map((r, i) => (
        <pointLight
          key={i}
          ref={(el) => {
            roomLights.current[i] = el;
          }}
          position={[r.cx, STAGE_BASE_Y + 0.45, r.cz]}
          intensity={0}
          color="#ffd58a"
          distance={1.9}
          decay={2}
        />
      ))}

      {/* furniture seated cleanly on floor slab top (STAGE_BASE_Y) */}
      <group ref={furnRef} visible={false}>
        {ROOMS.map((r, i) => (
          <group key={i}>
            <mesh position={[r.cx, STAGE_BASE_Y + 0.05, r.cz]}>
              <boxGeometry args={[0.48, 0.06, 0.26]} />
              <meshStandardMaterial
                ref={(el) => {
                  furnMats.current[i * 2] = el;
                }}
                color="#1f2a36"
                metalness={0.3}
                roughness={0.7}
                transparent
                opacity={0}
              />
            </mesh>
            <mesh position={[r.cx + 0.26, STAGE_BASE_Y + 0.065, r.cz]}>
              <boxGeometry args={[0.13, 0.13, 0.13]} />
              <meshStandardMaterial
                ref={(el) => {
                  furnMats.current[i * 2 + 1] = el;
                }}
                color="#2a3644"
                metalness={0.2}
                roughness={0.8}
                transparent
                opacity={0}
              />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
