import { useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { STAGE_BASE_Y } from "./blueprint";
import type { HeroRuntimeState } from "../HeroDirector";

interface Props {
  stateRef: MutableRefObject<HeroRuntimeState>;
}

const UP = new THREE.Vector3(0, 1, 0);
const tmpTarget = new THREE.Vector3();
const tmpDir = new THREE.Vector3();
const tmpMid = new THREE.Vector3();
const tmpQuat = new THREE.Quaternion();

/**
 * Volumetric scan cone strictly anchored from Phone's bottom emitter world position
 * down onto the sweeping scan line on the FloorPlan surface (zero clipping behind chassis).
 */
export function ScanBeam({ stateRef }: Props) {
  const mesh = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.MeshBasicMaterial>(null);

  useFrame(() => {
    const m = mesh.current;
    const material = mat.current;
    if (!m || !material) return;

    const { beamVis, beamAlpha, beamOrigin, planScan } = stateRef.current;
    const opacity = beamVis ? beamAlpha * 0.2 : 0;
    material.opacity = opacity;
    m.visible = opacity > 0.004;
    if (!m.visible) return;

    // Cone apex points at +Y; aim +Y toward beamOrigin and base toward FloorPlan scan line.
    const scanX = -1.6 + planScan * 3.2;
    tmpTarget.set(scanX, STAGE_BASE_Y + 0.015, 0.0);

    tmpDir.copy(beamOrigin).sub(tmpTarget);
    const length = Math.max(0.05, tmpDir.length());
    tmpDir.multiplyScalar(1 / length);

    tmpMid.copy(beamOrigin).add(tmpTarget).multiplyScalar(0.5);
    tmpQuat.setFromUnitVectors(UP, tmpDir);

    m.position.copy(tmpMid);
    m.quaternion.copy(tmpQuat);
    m.scale.set(1, length, 1);
  });

  return (
    <mesh ref={mesh} visible={false} renderOrder={4}>
      <coneGeometry args={[0.28, 1.0, 24, 1, true]} />
      <meshBasicMaterial
        ref={mat}
        color="#ffb84d"
        transparent
        opacity={0}
        depthWrite={false}
        side={THREE.DoubleSide}
        blending={THREE.AdditiveBlending}
        toneMapped
      />
    </mesh>
  );
}
