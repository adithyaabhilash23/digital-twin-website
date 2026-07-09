import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { FEATURE_POINTS } from "./blueprint";

interface Props {
  visible: boolean;
  /** 0..1 growth from feature points to full multilayer graph */
  grow: number;
}

/**
 * Neural net that visibly grows from the FeaturePoints positions. Starts
 * co-located with the detected features; edges + additional nodes fan out
 * upward as `grow` advances.
 */
export function NeuralNet({ visible, grow }: Props) {
  const group = useRef<THREE.Group>(null);
  const nodesRef = useRef<THREE.InstancedMesh>(null);
  const linesRef = useRef<THREE.LineSegments>(null);

  const { nodePositions, linePositions, count } = useMemo(() => {
    // Base nodes are the feature points, lifted from ground plane.
    const base = FEATURE_POINTS.map((p) => new THREE.Vector3(p.x, 0.05, p.z));
    // Add two extra "layers" above forming a small NN.
    const layer1: THREE.Vector3[] = [];
    for (let i = 0; i < 12; i++) {
      layer1.push(new THREE.Vector3(-1.5 + (i / 11) * 3.0, 0.7, 0));
    }
    const layer2: THREE.Vector3[] = [];
    for (let i = 0; i < 6; i++) {
      layer2.push(new THREE.Vector3(-1.0 + (i / 5) * 2.0, 1.3, 0));
    }
    const nodes = [...base, ...layer1, ...layer2];

    const edges: number[] = [];
    // base → layer1 (sparse)
    for (let i = 0; i < base.length; i++) {
      for (let j = 0; j < layer1.length; j++) {
        if ((i * 7 + j) % 4 === 0) {
          edges.push(base[i].x, base[i].y, base[i].z);
          edges.push(layer1[j].x, layer1[j].y, layer1[j].z);
        }
      }
    }
    // layer1 → layer2 (denser)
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

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const lineGeom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(linePositions, 3));
    return g;
  }, [linePositions]);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const targetVis = visible ? 1 : 0;
    const s = g.scale.x + (targetVis - g.scale.x) * Math.min(1, dt * 6);
    g.scale.setScalar(Math.max(0.001, s));
    g.visible = s > 0.01;

    if (nodesRef.current) {
      for (let i = 0; i < count; i++) {
        const src = nodePositions[i];
        // First FEATURE_POINTS.length nodes always visible when grow>0.
        // Extra nodes fade in based on grow.
        const isBase = i < FEATURE_POINTS.length;
        const activation = isBase ? 1 : Math.max(0, Math.min(1, (grow - 0.3) * 2));
        dummy.position.set(src.x, src.y * grow, src.z);
        const sc = 0.02 + 0.02 * activation;
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        nodesRef.current.setMatrixAt(i, dummy.matrix);
      }
      nodesRef.current.instanceMatrix.needsUpdate = true;
    }
    if (linesRef.current) {
      const mat = linesRef.current.material as THREE.LineBasicMaterial;
      mat.opacity = 0.05 + Math.max(0, grow - 0.15) * 0.55;
    }
  });

  return (
    <group ref={group} scale={0.001}>
      <instancedMesh ref={nodesRef} args={[undefined, undefined, count]}>
        <sphereGeometry args={[1, 12, 12]} />
        <meshBasicMaterial color="#7ad9ff" toneMapped={false} />
      </instancedMesh>
      <lineSegments ref={linesRef} geometry={lineGeom}>
        <lineBasicMaterial color="#7ad9ff" transparent opacity={0.05} toneMapped={false} />
      </lineSegments>
    </group>
  );
}
