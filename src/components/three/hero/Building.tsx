import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { WALLS, ROOMS } from "./blueprint";

interface Props {
  visible: boolean;
  /** 0..1 construction progress: walls rise, floors extrude, rooms light up */
  build: number;
}

/**
 * The Digital Twin under construction. Walls extrude straight from the
 * blueprint's wall segments. Same X/Z coordinates as the FloorPlan below it.
 */
export function Building({ visible, build }: Props) {
  const group = useRef<THREE.Group>(null);
  const wallsRef = useRef<THREE.Group>(null);
  const roomLights = useRef<THREE.PointLight[]>([]);
  const furnRef = useRef<THREE.Group>(null);

  const wallGeoms = useMemo(() => {
    return WALLS.map((w) => {
      const dx = w.x2 - w.x1, dz = w.z2 - w.z1;
      const length = Math.hypot(dx, dz);
      const angle = Math.atan2(dz, dx);
      const cx = (w.x1 + w.x2) / 2;
      const cz = (w.z1 + w.z2) / 2;
      return { length, angle, cx, cz };
    });
  }, []);

  const wallHeight = 0.7;

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const targetVis = visible ? 1 : 0;
    const s = g.scale.x + (targetVis - g.scale.x) * Math.min(1, dt * 6);
    g.scale.setScalar(Math.max(0.001, s));
    g.visible = s > 0.01;

    // Walls rise: sequential based on index/total against build progress.
    if (wallsRef.current) {
      const total = wallsRef.current.children.length;
      for (let i = 0; i < total; i++) {
        const child = wallsRef.current.children[i] as THREE.Mesh;
        const t = Math.max(0, Math.min(1, build * total - i));
        child.scale.y = 0.001 + t * 1;
        child.position.y = -0.4 + (t * wallHeight) / 2;
      }
    }

    // Room lights turn on after walls (build > 0.5).
    for (let i = 0; i < roomLights.current.length; i++) {
      const light = roomLights.current[i];
      if (!light) continue;
      const t = Math.max(0, Math.min(1, (build - 0.5) * 4 - i * 0.5));
      light.intensity = t * 1.2;
    }

    // Furniture pops in after 0.75
    if (furnRef.current) {
      const t = Math.max(0, Math.min(1, (build - 0.75) * 4));
      const sc = t;
      furnRef.current.scale.setScalar(Math.max(0.001, sc));
      furnRef.current.visible = sc > 0.02;
    }
  });

  return (
    <group ref={group} scale={0.001}>
      {/* floor slab */}
      <mesh position={[0, -0.42, 0]} receiveShadow>
        <boxGeometry args={[3.4, 0.04, 2.2]} />
        <meshStandardMaterial color="#0a1a26" metalness={0.4} roughness={0.6} />
      </mesh>

      {/* walls extruded from blueprint segments */}
      <group ref={wallsRef}>
        {wallGeoms.map((w, i) => (
          <mesh key={i} position={[w.cx, -0.4 + wallHeight / 2, w.cz]} rotation={[0, -w.angle, 0]}>
            <boxGeometry args={[w.length, wallHeight, 0.04]} />
            <meshStandardMaterial
              color="#bfe8ff"
              emissive="#4ea3d9"
              emissiveIntensity={0.25}
              metalness={0.1}
              roughness={0.5}
              transparent
              opacity={0.85}
            />
          </mesh>
        ))}
      </group>

      {/* room lights (motivated) */}
      {ROOMS.map((r, i) => (
        <pointLight
          key={i}
          ref={(el) => { if (el) roomLights.current[i] = el; }}
          position={[r.cx, 0.15, r.cz]}
          intensity={0}
          color="#ffd58a"
          distance={1.6}
          decay={2}
        />
      ))}

      {/* furniture */}
      <group ref={furnRef} scale={0.001}>
        {ROOMS.map((r, i) => (
          <group key={i}>
            {/* desk */}
            <mesh position={[r.cx, -0.32, r.cz]}>
              <boxGeometry args={[0.5, 0.06, 0.28]} />
              <meshStandardMaterial color="#1f2a36" metalness={0.3} roughness={0.7} />
            </mesh>
            {/* chair */}
            <mesh position={[r.cx + 0.25, -0.34, r.cz]}>
              <boxGeometry args={[0.14, 0.14, 0.14]} />
              <meshStandardMaterial color="#2a3644" metalness={0.2} roughness={0.8} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
