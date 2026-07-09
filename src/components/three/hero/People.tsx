import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface Props {
  visible: boolean;
  /** 0..1 activation, fades in walkers */
  activate: number;
}

interface Walker {
  path: THREE.CatmullRomCurve3;
  speed: number;
  offset: number;
  color: string;
}

/**
 * Stylized capsule-body + sphere-head figures walking along corridor paths
 * through the twin. Makes the building read as "inhabited" immediately.
 */
export function People({ visible, activate }: Props) {
  const group = useRef<THREE.Group>(null);
  const meshes = useRef<THREE.Group[]>([]);

  const walkers = useMemo<Walker[]>(() => {
    const mk = (pts: [number, number][], speed: number, offset: number, color: string): Walker => ({
      path: new THREE.CatmullRomCurve3(
        pts.map(([x, z]) => new THREE.Vector3(x, 0, z)),
        true,
        "catmullrom",
        0.2,
      ),
      speed, offset, color,
    });
    return [
      mk([[-1.4,-0.7],[-0.5,-0.7],[-0.3,0.0],[-1.4,0.5]], 0.06, 0.0, "#ff5a6a"),
      mk([[0.3,-0.7],[1.4,-0.7],[1.4,0.5],[0.3,0.5]], 0.05, 0.35, "#7ad9ff"),
      mk([[-1.2,0.4],[1.2,0.4],[1.2,-0.4],[-1.2,-0.4]], 0.04, 0.6, "#ffd58a"),
      mk([[-1.0,-0.4],[1.0,-0.4]], 0.07, 0.15, "#c8a8ff"),
      mk([[-0.7,0.2],[0.7,0.6],[0.7,-0.6],[-0.7,-0.6]], 0.045, 0.8, "#a8ffce"),
      mk([[1.3,-0.9],[1.3,0.9]], 0.05, 0.5, "#ffb84d"),
      mk([[-1.5,0.8],[-0.6,0.4],[-0.6,-0.4],[-1.5,-0.8]], 0.055, 0.25, "#ff8bd2"),
      mk([[0.2,-0.9],[0.2,0.9]], 0.05, 0.7, "#8affff"),
    ];
  }, []);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const targetVis = visible ? 1 : 0;
    const s = g.scale.x + (targetVis - g.scale.x) * Math.min(1, dt * 6);
    g.scale.setScalar(Math.max(0.001, s));
    g.visible = s > 0.01;

    const now = performance.now() * 0.001;
    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i];
      const m = meshes.current[i];
      if (!m) continue;
      const t = ((now * w.speed + w.offset) % 1 + 1) % 1;
      const pos = w.path.getPointAt(t);
      const next = w.path.getPointAt((t + 0.01) % 1);
      m.position.set(pos.x, -0.36 + Math.abs(Math.sin(now * 6 + i)) * 0.02, pos.z);
      m.lookAt(next.x, m.position.y, next.z);
      const fade = Math.max(0, Math.min(1, (activate - i * 0.05) * 2));
      m.scale.setScalar(0.001 + fade * 0.028);
      m.visible = fade > 0.02;
    }
  });

  return (
    <group ref={group} scale={0.001}>
      {walkers.map((w, i) => (
        <group key={i} ref={(el) => { if (el) meshes.current[i] = el; }}>
          {/* body */}
          <mesh position={[0, 0, 0]}>
            <capsuleGeometry args={[1.6, 4, 4, 8]} />
            <meshStandardMaterial
              color={w.color}
              emissive={w.color}
              emissiveIntensity={0.4}
              roughness={0.6}
              metalness={0.1}
            />
          </mesh>
          {/* head */}
          <mesh position={[0, 4.6, 0]}>
            <sphereGeometry args={[1.7, 12, 12]} />
            <meshStandardMaterial
              color="#f4e8dc"
              emissive={w.color}
              emissiveIntensity={0.15}
              roughness={0.7}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
