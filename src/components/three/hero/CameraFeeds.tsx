import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { dampValue } from "../../../lib/easings";
import type { HeroRuntimeState } from "../HeroDirector";

interface Props {
  stateRef: MutableRefObject<HeroRuntimeState>;
  reducedMotion?: boolean;
}

interface CamEntry {
  pos: [number, number, number];
  quat: [number, number, number, number];
  screen: [number, number, number];
}

const FRUSTUM_VERTICES = new Float32Array([
  0, 0, 0,  0.52,  0.3, -1.25,
  0, 0, 0, -0.52,  0.3, -1.25,
  0, 0, 0,  0.52, -0.3, -1.25,
  0, 0, 0, -0.52, -0.3, -1.25,
]);

const LOCK_COLOR = new THREE.Color("#3ee089");
const SCAN_COLOR = new THREE.Color("#ffb84d");

/**
 * Four surveillance cameras positioned cleanly at perimeter corners so they
 * frame ReidBoard without cutting across center UI text, and fade out completely
 * before ResultPanel lands in Beat 20.
 */
export function CameraFeeds({ stateRef, reducedMotion = false }: Props) {
  const group = useRef<THREE.Group>(null);
  const rings = useRef<Array<THREE.Mesh | null>>([]);
  const bodyMats = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const lensMats = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const feedMats = useRef<Array<THREE.MeshBasicMaterial | null>>([]);
  const frameMats = useRef<Array<THREE.MeshBasicMaterial | null>>([]);
  const frustumMats = useRef<Array<THREE.LineBasicMaterial | null>>([]);
  const elapsed = useRef(0);

  const feedTex = useMemo(() => makeFeedTextures(4), []);
  const frustumGeom = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(FRUSTUM_VERTICES, 3));
    return geom;
  }, []);

  const cams = useMemo<CamEntry[]>(() => {
    const raw: Array<{ pos: [number, number, number]; screen: [number, number, number] }> = [
      { pos: [-1.9, 0.72, 0.8],  screen: [-1.72, 1.05, 0.25] },
      { pos: [1.9, 0.72, 0.8],   screen: [1.72, 1.05, 0.25] },
      { pos: [-1.9, -0.1, -0.8], screen: [-1.72, -0.85, 0.25] },
      { pos: [1.9, -0.1, -0.8],  screen: [1.72, -0.85, 0.25] },
    ];
    const fwd = new THREE.Vector3(0, 0, -1);
    const origin = new THREE.Vector3(0, -0.25, 0);
    const posVec = new THREE.Vector3();
    const dir = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    return raw.map((c) => {
      posVec.set(c.pos[0], c.pos[1], c.pos[2]);
      dir.copy(origin).sub(posVec).normalize();
      quat.setFromUnitVectors(fwd, dir);
      return {
        pos: c.pos,
        quat: [quat.x, quat.y, quat.z, quat.w],
        screen: c.screen,
      };
    });
  }, []);

  useEffect(() => {
    return () => {
      frustumGeom.dispose();
      for (const tex of feedTex) {
        tex?.dispose();
      }
    };
  }, [feedTex, frustumGeom]);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);
    elapsed.current += clampedDt;

    const { camsVis, camsAlpha, camsMatch, camsLocked } = stateRef.current;
    const alpha = camsVis ? camsAlpha : 0;
    g.visible = alpha > 0.005;
    if (!g.visible) return;

    g.scale.setScalar(0.92 + 0.08 * Math.min(1, alpha * 1.4));

    for (let i = 0; i < cams.length; i++) {
      const bMat = bodyMats.current[i];
      if (bMat) bMat.opacity = alpha;
      const lnMat = lensMats.current[i];
      if (lnMat) lnMat.opacity = alpha;
      const fMat = feedMats.current[i];
      if (fMat) fMat.opacity = alpha * 0.9;
      const frMat = frameMats.current[i];
      if (frMat) frMat.opacity = alpha * 0.85;
      const lMat = frustumMats.current[i];
      if (lMat) lMat.opacity = alpha * 0.25;
    }

    const idx = camsLocked ? 2 : Math.floor(camsMatch * cams.length) % cams.length;
    const pulse = reducedMotion ? 1 : 1 + Math.sin(elapsed.current * 5.5) * 0.04;
    for (let i = 0; i < rings.current.length; i++) {
      const r = rings.current[i];
      if (!r) continue;
      const mat = r.material as THREE.MeshBasicMaterial;
      const active = i === idx ? alpha : 0;
      mat.opacity = dampValue(mat.opacity, active, 10.0, clampedDt);
      mat.color.copy(camsLocked && i === idx ? LOCK_COLOR : SCAN_COLOR);
      r.scale.setScalar(0.65 + (mat.opacity / Math.max(0.01, alpha)) * 0.55 * pulse);
    }
  });

  return (
    <group ref={group} visible={false}>
      {cams.map((cam, i) => (
        <group key={i}>
          <group position={cam.pos} quaternion={cam.quat}>
            <mesh renderOrder={3}>
              <boxGeometry args={[0.08, 0.08, 0.14]} />
              <meshStandardMaterial
                ref={(el) => {
                  bodyMats.current[i] = el;
                }}
                color="#111826"
                metalness={0.6}
                roughness={0.4}
                transparent
                opacity={0}
              />
            </mesh>
            <mesh position={[0, 0, -0.08]} renderOrder={3}>
              <cylinderGeometry args={[0.03, 0.03, 0.03, 16]} />
              <meshStandardMaterial
                ref={(el) => {
                  lensMats.current[i] = el;
                }}
                color="#050608"
                metalness={0.9}
                roughness={0.3}
                transparent
                opacity={0}
              />
            </mesh>
            <lineSegments geometry={frustumGeom} renderOrder={2}>
              <lineBasicMaterial
                ref={(el) => {
                  frustumMats.current[i] = el;
                }}
                color="#7ad9ff"
                transparent
                opacity={0}
                depthWrite={false}
              />
            </lineSegments>
          </group>

          <group position={cam.screen}>
            <mesh renderOrder={3}>
              <planeGeometry args={[0.48, 0.34]} />
              <meshBasicMaterial
                ref={(el) => {
                  feedMats.current[i] = el;
                }}
                map={feedTex[i] ?? undefined}
                transparent
                opacity={0}
                depthWrite={false}
              />
            </mesh>
            <mesh position={[0, 0, -0.004]} renderOrder={2}>
              <planeGeometry args={[0.52, 0.38]} />
              <meshBasicMaterial
                ref={(el) => {
                  frameMats.current[i] = el;
                }}
                color="#0a1220"
                transparent
                opacity={0}
                depthWrite={false}
              />
            </mesh>
            <mesh
              ref={(el) => {
                rings.current[i] = el;
              }}
              position={[0, 0, 0.004]}
              renderOrder={4}
            >
              <ringGeometry args={[0.26, 0.295, 32]} />
              <meshBasicMaterial
                color="#ffb84d"
                transparent
                opacity={0}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

function makeFeedTextures(n: number): Array<THREE.CanvasTexture | null> {
  if (typeof document === "undefined") return Array.from({ length: n }, () => null);
  const out: Array<THREE.CanvasTexture | null> = [];
  for (let k = 0; k < n; k++) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 180;
    const ctx = c.getContext("2d");
    if (!ctx) {
      out.push(null);
      continue;
    }
    ctx.fillStyle = k % 2 === 0 ? "#0b1418" : "#101820";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "rgba(255,255,255,0.03)";
    for (let y = 0; y < c.height; y += 3) ctx.fillRect(0, y, c.width, 1);

    ctx.fillStyle = "#ff5a6a";
    ctx.fillRect(110, 70, 30, 60);
    ctx.fillStyle = "#2a2018";
    ctx.fillRect(115, 130, 8, 30);
    ctx.fillRect(127, 130, 8, 30);
    ctx.fillStyle = "#f4e8dc";
    ctx.beginPath();
    ctx.arc(125, 60, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#7ad9ff";
    ctx.font = "600 12px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText(`CAM 0${k + 1}`, 8, 16);
    ctx.fillStyle = "rgba(122,217,255,0.65)";
    ctx.font = "500 10px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText(`14:23:${(7 + k * 3).toString().padStart(2, "0")}`, 8, c.height - 8);
    ctx.fillStyle = "#ff5a6a";
    ctx.beginPath();
    ctx.arc(c.width - 14, 12, 4, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    out.push(tex);
  }
  return out;
}
