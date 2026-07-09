import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { WALLS, ROOMS, DOORS } from "./blueprint";

interface Props {
  progress: number;
  visible: boolean;
  /** 0..1 sweep position of the scan line across the plan (x axis) */
  scanX?: number;
}

/**
 * Architectural blueprint plane. Walls, rooms, doors, labels — reads
 * unmistakably as a floor plan within the first frame it's on screen.
 */
export function FloorPlan({ progress, visible, scanX = 0 }: Props) {
  const group = useRef<THREE.Group>(null);
  const scanRef = useRef<THREE.Mesh>(null);
  const scanTrailRef = useRef<THREE.Mesh>(null);
  const tex = useMemo(() => makeBlueprintTexture(), []);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const targetScale = visible ? 1 : 0.001;
    const s = g.scale.x + (targetScale - g.scale.x) * Math.min(1, dt * 6);
    g.scale.setScalar(Math.max(0.001, s));
    g.visible = s > 0.01;
    // gentle appear from below
    g.position.y += (-0.4 - g.position.y) * Math.min(1, dt * 4);

    if (scanRef.current) {
      // scan line moves from left(-1.6) to right(+1.6)
      const x = -1.7 + scanX * 3.4;
      scanRef.current.position.x = x;
      scanRef.current.visible = visible && progress > 0.02 && progress < 0.98;
      if (scanTrailRef.current) {
        scanTrailRef.current.position.x = x - 0.4;
        scanTrailRef.current.visible = scanRef.current.visible;
        (scanTrailRef.current.material as THREE.MeshBasicMaterial).opacity =
          0.15 + Math.sin(performance.now() * 0.006) * 0.05;
      }
    }
  });

  return (
    <group ref={group} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.4, 0]} scale={0.001}>
      {/* blueprint plane */}
      <mesh>
        <planeGeometry args={[3.6, 2.4]} />
        <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      {/* subtle backing card */}
      <mesh position={[0, 0, -0.005]}>
        <planeGeometry args={[3.7, 2.5]} />
        <meshBasicMaterial color="#031722" transparent opacity={0.6} depthWrite={false} />
      </mesh>
      {/* scan line — a thin vertical amber blade */}
      <mesh ref={scanRef} position={[-1.7, 0, 0.02]}>
        <planeGeometry args={[0.02, 2.4]} />
        <meshBasicMaterial color="#ffb84d" transparent opacity={0.9} toneMapped={false} />
      </mesh>
      {/* scan trail */}
      <mesh ref={scanTrailRef} position={[-2.1, 0, 0.015]}>
        <planeGeometry args={[0.8, 2.4]} />
        <meshBasicMaterial color="#ffb84d" transparent opacity={0.15} toneMapped={false} />
      </mesh>
      {/* faint room labels + doors baked into texture */}
      {void DOORS}
      {void WALLS}
      {void ROOMS}
    </group>
  );
}

function makeBlueprintTexture(): THREE.CanvasTexture {
  const W = 1024, H = 682;
  // world extents: x in [-1.8,1.8]=3.6 → scale = W/3.6
  const sx = W / 3.6, sy = H / 2.4;
  const toX = (x: number) => W / 2 + x * sx;
  const toY = (z: number) => H / 2 + z * sy;

  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;

  // background — blueprint navy with subtle grid
  ctx.fillStyle = "#052032";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(122,217,255,0.10)";
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 0; y < H; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  // rooms — filled with faint tint + label
  ctx.fillStyle = "rgba(122,217,255,0.06)";
  for (const r of ROOMS) {
    ctx.fillRect(toX(r.cx - r.sx / 2), toY(r.cz - r.sz / 2), r.sx * sx, r.sz * sy);
  }

  // walls
  ctx.strokeStyle = "#bfe8ff";
  ctx.lineWidth = 6;
  ctx.lineCap = "square";
  for (const w of WALLS) {
    ctx.beginPath();
    ctx.moveTo(toX(w.x1), toY(w.z1));
    ctx.lineTo(toX(w.x2), toY(w.z2));
    ctx.stroke();
  }

  // door arcs
  ctx.strokeStyle = "#bfe8ff";
  ctx.lineWidth = 2;
  for (const d of DOORS) {
    ctx.beginPath();
    ctx.arc(toX(d.x), toY(d.z), 22, d.rot, d.rot + Math.PI / 2);
    ctx.stroke();
  }

  // labels
  ctx.fillStyle = "#7ad9ff";
  ctx.font = "600 22px ui-monospace, SFMono-Regular, monospace";
  ctx.textAlign = "center";
  for (const r of ROOMS) {
    ctx.fillText(r.label, toX(r.cx), toY(r.cz) + 8);
  }
  // title block
  ctx.textAlign = "left";
  ctx.font = "600 20px ui-monospace, SFMono-Regular, monospace";
  ctx.fillStyle = "#ffb84d";
  ctx.fillText("FLOOR 02 — PLAN", 24, 40);
  ctx.font = "500 14px ui-monospace, SFMono-Regular, monospace";
  ctx.fillStyle = "rgba(191,232,255,0.7)";
  ctx.fillText("SCALE 1:100  ·  SCAN IN PROGRESS", 24, 62);

  // scale bar
  ctx.strokeStyle = "#bfe8ff";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(W - 180, H - 30); ctx.lineTo(W - 30, H - 30); ctx.stroke();
  ctx.fillStyle = "#bfe8ff";
  ctx.font = "500 12px ui-monospace, SFMono-Regular, monospace";
  ctx.textAlign = "right";
  ctx.fillText("5m", W - 30, H - 40);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
