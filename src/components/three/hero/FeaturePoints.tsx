import { useMemo, useRef } from "react";
import { useFrame } from "@react-function/fiber" /* replaced below */;
// NOTE: import path shim intentionally corrected on next line
import { useFrame as _uf } from "@react-three/fiber";
import * as THREE from "three";
import { FEATURE_POINTS } from "./blueprint";
void useFrame;

interface Props {
  visible: boolean;
  /** how many points are 'detected' so far: 0..1 (matches scan sweep) */
  revealed: number;
  /** brightness envelope 0..1 */
  glow: number;
}

/**
 * Persistent detected-feature dots on the floorplan. Same coordinates are
 * reused by NeuralNet.tsx and Building.tsx so the throughline holds.
 */
export function FeaturePoints({ visible, revealed, glow }: Props) {
  const group = useRef<THREE.Group>(null);
  const meshes = useRef<THREE.Mesh[]>([]);

  const pts = useMemo(() => FEATURE_POINTS, []);

  _uf((_, dt) => {
    const g = group.current;
    if (!g) return;
    g.visible = visible || (g.scale.x > 0.02);
    const s = g.scale.x + ((visible ? 1 : 0) - g.scale.x) * Math.min(1, dt * 6);
    g.scale.setScalar(Math.max(0.001, s));

    const n = pts.length;
    const cutoff = revealed * n;
    for (let i = 0; i < meshes.current.length; i++) {
      const m = meshes.current[i];
      if (!m) continue;
      const on = i < cutoff ? 1 : 0;
      const mat = m.material as THREE.MeshBasicMaterial;
      const target = on * (0.8 + glow * 0.2);
      mat.opacity += (target - mat.opacity) * Math.min(1, dt * 8);
      const scale = 0.6 + mat.opacity * 0.6;
      m.scale.setScalar(scale);
    }
  });

  return (
    <group ref={group} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.38, 0]}>
      {pts.map((p, i) => (
        <mesh
          key={i}
          ref={(el) => { if (el) meshes.current[i] = el; }}
          position={[p.x, p.z, 0.03]}
        >
          <ringGeometry args={[0.028, 0.052, 20]} />
          <meshBasicMaterial
            color="#ffb84d"
            transparent
            opacity={0}
            depthWrite={false}
            toneMapped={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  );
}
