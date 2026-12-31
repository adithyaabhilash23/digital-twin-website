import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { STAGE_BASE_Y, WALLS, ROOMS, DOORS } from "./blueprint";
import { dampValue } from "../../../lib/easings";
import type { HeroRuntimeState } from "../HeroDirector";

interface Props {
  stateRef: MutableRefObject<HeroRuntimeState>;
  reducedMotion?: boolean;
}

/**
 * Architectural blueprint plane aligned strictly to STAGE_BASE_Y = -0.52 so
 * the perched Phone sits cleanly above it with zero slicing, and Building
 * walls extrude directly from the same wall segments.
 */
export function FloorPlan({ stateRef, reducedMotion = false }: Props) {
  const group = useRef<THREE.Group>(null);
  const planMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const backMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const scanRef = useRef<THREE.Mesh>(null);
  const scanMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const scanTrailRef = useRef<THREE.Mesh>(null);
  const scanTrailMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const elapsed = useRef(0);

  const tex = useMemo(() => makeBlueprintTexture(), []);

  useEffect(() => {
    return () => {
      tex?.dispose();
    };
  }, [tex]);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);
    elapsed.current += clampedDt;

    const { planVis, planAlpha, planScan, planScanActive } = stateRef.current;
    const alpha = planVis ? planAlpha : 0;
    g.visible = alpha > 0.005;

    const targetScale = 0.92 + 0.08 * Math.min(1, alpha * 1.4);
    const s = dampValue(g.scale.x, targetScale, 10.0, clampedDt);
    g.scale.setScalar(s);
    g.position.y = dampValue(g.position.y, STAGE_BASE_Y - (1 - Math.min(1, alpha)) * 0.14, 10.0, clampedDt);

    if (planMatRef.current) planMatRef.current.opacity = alpha * 0.95;
    if (backMatRef.current) backMatRef.current.opacity = alpha * 0.55;

    if (scanRef.current && scanMatRef.current) {
      const x = -1.6 + planScan * 3.2;
      scanRef.current.position.x = x;
      const showScan = planScanActive && alpha > 0.05;
      scanRef.current.visible = showScan;
      scanMatRef.current.opacity = showScan ? 0.72 * alpha : 0;
      if (scanTrailRef.current && scanTrailMatRef.current) {
        scanTrailRef.current.position.x = x - 0.35;
        scanTrailRef.current.visible = showScan;
        const pulse = reducedMotion ? 0 : Math.sin(elapsed.current * 5) * 0.03;
        scanTrailMatRef.current.opacity = showScan ? (0.12 + pulse) * alpha : 0;
      }
    }
  });

  return (
    <group
      ref={group}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, STAGE_BASE_Y - 0.14, 0]}
      scale={0.92}
      visible={false}
    >
      <mesh renderOrder={2}>
        <planeGeometry args={[3.5, 2.32]} />
        <meshBasicMaterial
          ref={planMatRef}
          map={tex ?? undefined}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, 0, -0.008]} renderOrder={1}>
        <planeGeometry args={[3.6, 2.42]} />
        <meshBasicMaterial
          ref={backMatRef}
          color="#031420"
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={scanRef} position={[-1.6, 0, 0.015]} renderOrder={3} visible={false}>
        <planeGeometry args={[0.025, 2.2]} />
        <meshBasicMaterial
          ref={scanMatRef}
          color="#ffb84d"
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={scanTrailRef} position={[-1.95, 0, 0.012]} renderOrder={3} visible={false}>
        <planeGeometry args={[0.7, 2.2]} />
        <meshBasicMaterial
          ref={scanTrailMatRef}
          color="#ffb84d"
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function makeBlueprintTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const W = 1024;
  const H = 682;
  const sx = W / 3.5;
  const sy = H / 2.32;
  const toX = (x: number) => W / 2 + x * sx;
  const toY = (z: number) => H / 2 + z * sy;

  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#041b2a";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(122,217,255,0.09)";
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 0; y < H; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  ctx.fillStyle = "rgba(122,217,255,0.06)";
  for (const r of ROOMS) {
    ctx.fillRect(toX(r.cx - r.sx / 2), toY(r.cz - r.sz / 2), r.sx * sx, r.sz * sy);
  }

  ctx.strokeStyle = "#a9dcf8";
  ctx.lineWidth = 5;
  ctx.lineCap = "square";
  for (const w of WALLS) {
    ctx.beginPath();
    ctx.moveTo(toX(w.x1), toY(w.z1));
    ctx.lineTo(toX(w.x2), toY(w.z2));
    ctx.stroke();
  }

  ctx.strokeStyle = "#8bcbed";
  ctx.lineWidth = 2;
  for (const d of DOORS) {
    ctx.beginPath();
    ctx.arc(toX(d.x), toY(d.z), 22, d.rot, d.rot + Math.PI / 2);
    ctx.stroke();
  }

  ctx.fillStyle = "#6cc5ec";
  ctx.font = "600 20px ui-monospace, SFMono-Regular, monospace";
  ctx.textAlign = "center";
  for (const r of ROOMS) {
    ctx.fillText(r.label, toX(r.cx), toY(r.cz) + 7);
  }

  ctx.textAlign = "left";
  ctx.font = "600 18px ui-monospace, SFMono-Regular, monospace";
  ctx.fillStyle = "#ffb84d";
  ctx.fillText("FLOOR 02 — PLAN", 24, 38);
  ctx.font = "500 13px ui-monospace, SFMono-Regular, monospace";
  ctx.fillStyle = "rgba(169,220,248,0.65)";
  ctx.fillText("SCALE 1:100  ·  SCAN IN PROGRESS", 24, 58);

  ctx.strokeStyle = "#a9dcf8";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(W - 180, H - 30); ctx.lineTo(W - 30, H - 30); ctx.stroke();
  ctx.fillStyle = "#a9dcf8";
  ctx.font = "500 12px ui-monospace, SFMono-Regular, monospace";
  ctx.textAlign = "right";
  ctx.fillText("5m", W - 30, H - 40);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
