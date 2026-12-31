import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { FEATURE_POINTS, STAGE_BASE_Y } from "./blueprint";
import type { HeroRuntimeState } from "../HeroDirector";

interface Props {
  stateRef: MutableRefObject<HeroRuntimeState>;
}

const dummy = new THREE.Object3D();

/**
 * Neural net rising cleanly above the FloorPlan feature points. Compressed
 * vertical height prevents top-layer nodes from clipping the top HUD / letterbox.
 */
export function NeuralNet({ stateRef }: Props) {
  const group = useRef<THREE.Group>(null);
  const nodesRef = useRef<THREE.InstancedMesh>(null);
  const nodeMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const linesRef = useRef<THREE.LineSegments>(null);
  const lineMatRef = useRef<THREE.LineBasicMaterial>(null);

  const { nodePositions, linePositions, count } = useMemo(() => {
    const base = FEATURE_POINTS.map((p) => new THREE.Vector3(p.x, 0.04, p.z));
    const layer1: THREE.Vector3[] = [];
    for (let i = 0; i < 10; i++) {
      layer1.push(new THREE.Vector3(-1.35 + (i / 9) * 2.7, 0.44, 0));
    }
    const layer2: THREE.Vector3[] = [];
    for (let i = 0; i < 5; i++) {
      layer2.push(new THREE.Vector3(-0.85 + (i / 4) * 1.7, 0.82, 0));
    }
    const nodes = [...base, ...layer1, ...layer2];

    const edges: number[] = [];
    for (let i = 0; i < base.length; i++) {
      for (let j = 0; j < layer1.length; j++) {
        if ((i * 7 + j) % 4 === 0) {
          edges.push(base[i].x, base[i].y, base[i].z);
          edges.push(layer1[j].x, layer1[j].y, layer1[j].z);
        }
      }
    }
    for (let i = 0; i < layer1.length; i++) {
      for (let j = 0; j < layer2.length; j++) {
        if ((i + j) % 2 === 0) {
          edges.push(layer1[i].x, layer1[i].y, layer1[i].z);
          edges.push(layer2[j].x, layer2[j].y, layer2[j].z);
        }
      }
    }
    return {
      nodePositions: nodes,
      linePositions: new Float32Array(edges),
      count: nodes.length,
    };
  }, []);

  const lineGeom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(linePositions, 3));
    return g;
  }, [linePositions]);

  useEffect(() => {
    return () => {
      lineGeom.dispose();
    };
  }, [lineGeom]);

  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const { nnVis, nnAlpha, nnGrow } = stateRef.current;

    const alpha = nnVis ? nnAlpha : 0;
    g.visible = alpha > 0.005;
    if (!g.visible) return;

    if (nodesRef.current) {
      for (let i = 0; i < count; i++) {
        const src = nodePositions[i];
        const isBase = i < FEATURE_POINTS.length;
        const activation = isBase ? 1 : Math.max(0, Math.min(1, (nnGrow - 0.25) * 2));
        dummy.position.set(src.x, src.y * nnGrow, src.z);
        dummy.scale.setScalar((0.02 + 0.018 * activation) * (0.7 + 0.3 * alpha));
        dummy.updateMatrix();
        nodesRef.current.setMatrixAt(i, dummy.matrix);
      }
      nodesRef.current.instanceMatrix.needsUpdate = true;
    }

    if (nodeMatRef.current) {
      nodeMatRef.current.opacity = alpha * 0.92;
    }
    if (lineMatRef.current) {
      lineMatRef.current.opacity = Math.max(0, nnGrow - 0.1) * 0.5 * alpha;
    }
  });

  return (
    <group ref={group} position={[0, STAGE_BASE_Y, 0]} visible={false}>
      <instancedMesh ref={nodesRef} args={[undefined, undefined, count]} renderOrder={6}>
        <sphereGeometry args={[1, 12, 12]} />
        <meshBasicMaterial ref={nodeMatRef} color="#7ad9ff" transparent opacity={0} />
      </instancedMesh>
      <lineSegments ref={linesRef} geometry={lineGeom} renderOrder={5}>
        <lineBasicMaterial
          ref={lineMatRef}
          color="#7ad9ff"
          transparent
          opacity={0}
          depthWrite={false}
        />
      </lineSegments>
    </group>
  );
}
