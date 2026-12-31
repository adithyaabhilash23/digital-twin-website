import { useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { FEATURE_POINTS, STAGE_BASE_Y } from "./blueprint";
import { dampValue } from "../../../lib/easings";
import type { HeroRuntimeState } from "../HeroDirector";

interface Props {
  stateRef: MutableRefObject<HeroRuntimeState>;
}

/**
 * Detected feature rings lifted +0.055 along FloorPlan normal with polygonOffset
 * and depthWrite={false} so they never Z-fight with blueprint lines.
 */
export function FeaturePoints({ stateRef }: Props) {
  const group = useRef<THREE.Group>(null);
  const meshes = useRef<Array<THREE.Mesh | null>>([]);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);
    const { featVis, featAlpha, featReveal, featGlow } = stateRef.current;

    const alpha = featVis ? featAlpha : 0;
    g.visible = alpha > 0.005;
    if (!g.visible) return;

    const cutoff = featReveal * FEATURE_POINTS.length;
    for (let i = 0; i < meshes.current.length; i++) {
      const m = meshes.current[i];
      if (!m) continue;
      const on = i < cutoff ? 1 : 0;
      const mat = m.material as THREE.MeshBasicMaterial;
      const target = on * alpha * (0.65 + featGlow * 0.35);
      mat.opacity = dampValue(mat.opacity, target, 11.0, clampedDt);
      m.scale.setScalar(0.65 + (mat.opacity / Math.max(0.01, alpha)) * 0.45);
    }
  });

  return (
    <group
      ref={group}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, STAGE_BASE_Y + 0.055, 0]}
      visible={false}
    >
      {FEATURE_POINTS.map((p, i) => (
        <mesh
          key={i}
          ref={(el) => {
            meshes.current[i] = el;
          }}
          position={[p.x, p.z, 0]}
          renderOrder={5}
        >
          <ringGeometry args={[0.028, 0.052, 20]} />
          <meshBasicMaterial
            color="#ffb84d"
            transparent
            opacity={0}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-2}
          />
        </mesh>
      ))}
    </group>
  );
}
