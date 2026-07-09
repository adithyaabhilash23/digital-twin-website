import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface Props {
  visible: boolean;
  /** 0..1 sweep position matched to FloorPlan.scanX */
  scanX: number;
}

/**
 * Volumetric-ish scan cone from the phone (upper-right) down onto the floor
 * plan below. Explicitly anchors the "phone scans plan" relationship.
 */
export function ScanBeam({ visible, scanX }: Props) {
  const mesh = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.MeshBasicMaterial>(null);

  useFrame((_, dt) => {
    const m = mesh.current;
    if (!m) return;
    const targetOpacity = visible ? 0.35 : 0;
    if (mat.current) {
      mat.current.opacity += (targetOpacity - mat.current.opacity) * Math.min(1, dt * 5);
    }
    m.visible = (mat.current?.opacity ?? 0) > 0.01;

    // Phone lives at approx (0, 0.6, 0.4) rotated forward. Beam goes down.
    const targetX = -1.7 + scanX * 3.4;
    // Aim the beam's bottom endpoint at the current scan-line X on the plan (y = -0.4).
    m.position.set((0 + targetX) / 2, 0.1, 0.2);
    // rotate around Z so top stays near phone, bottom follows scanX
    const dx = targetX - 0;
    const dy = -0.4 - 0.6;
    const angle = Math.atan2(dx, -dy); // deviation from straight down
    m.rotation.z = angle;
    const length = Math.hypot(dx, dy);
    m.scale.set(1, length / 1.0, 1);
  });

  return (
    <mesh ref={mesh} visible={false}>
      {/* cone points down: apex at +y, base at -y */}
      <coneGeometry args={[0.35, 1.0, 24, 1, true]} />
      <meshBasicMaterial
        ref={mat}
        color="#ffb84d"
        transparent
        opacity={0}
        depthWrite={false}
        side={THREE.DoubleSide}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </mesh>
  );
}
