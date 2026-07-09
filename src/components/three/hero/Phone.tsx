import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { easeInOutCubic } from "../../../lib/easings";

interface Props {
  /** 0..1 while any phone-related beat is active */
  progress: number;
  visible: boolean;
  /** external transform: rise, dock, tilt-to-scan */
  mode: "rise" | "dock" | "scan";
}

/**
 * Recognizable premium smartphone. Solid throughout — particles orbit it.
 * Rendered flush to camera in Act I, tilts forward in Act II to "scan" the plan.
 */
export function Phone({ progress, visible, mode }: Props) {
  const group = useRef<THREE.Group>(null);
  const emissiveIntensity = useRef(0);

  const screenTex = useMemo(() => makeScreenTexture(), []);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    g.visible = visible || g.scale.x > 0.02;

    // target transform per mode
    let ty = 0, tz = 0, rx = 0, ry = 0, sc = 1;
    if (mode === "rise") {
      const t = easeInOutCubic(progress);
      ty = -1.2 + t * 1.2;
      ry = t * Math.PI * 0.35;
      sc = 0.6 + t * 0.4;
    } else if (mode === "dock") {
      ty = 0;
      ry = Math.PI * 0.35 + Math.sin(performance.now() * 0.001) * 0.05;
      sc = 1;
    } else {
      // scan: tilt phone forward, dock upper-right, aim screen at floorplan below
      const t = easeInOutCubic(progress);
      ty = 0.6;
      tz = 0.4;
      rx = -Math.PI * (0.25 + t * 0.15);
      ry = 0.2;
      sc = 0.8;
    }

    const targetScale = visible ? sc : 0;
    g.position.y += (ty - g.position.y) * Math.min(1, dt * 6);
    g.position.z += (tz - g.position.z) * Math.min(1, dt * 6);
    g.rotation.x += (rx - g.rotation.x) * Math.min(1, dt * 6);
    g.rotation.y += (ry - g.rotation.y) * Math.min(1, dt * 6);
    const s = g.scale.x + (targetScale - g.scale.x) * Math.min(1, dt * 6);
    g.scale.setScalar(Math.max(0.0001, s));

    // Emissive screen wakes up on dock, brighter during scan
    const targetE = mode === "scan" ? 1.2 : mode === "dock" ? 0.9 : 0.4;
    emissiveIntensity.current += (targetE - emissiveIntensity.current) * Math.min(1, dt * 4);
  });

  return (
    <group ref={group} position={[0, -1.2, 0]}>
      {/* chassis */}
      <RoundedBox args={[0.55, 1.1, 0.08]} radius={0.06} smoothness={6} castShadow>
        <meshStandardMaterial color="#0a0d12" metalness={0.85} roughness={0.35} />
      </RoundedBox>
      {/* thin bezel highlight */}
      <RoundedBox args={[0.52, 1.07, 0.081]} radius={0.055} smoothness={6}>
        <meshStandardMaterial color="#1a1f28" metalness={0.9} roughness={0.25} />
      </RoundedBox>
      {/* screen */}
      <mesh position={[0, 0, 0.045]}>
        <planeGeometry args={[0.46, 0.98]} />
        <meshStandardMaterial
          map={screenTex}
          emissiveMap={screenTex}
          emissive="#7ad9ff"
          emissiveIntensity={1.1}
          toneMapped={false}
          roughness={0.2}
          metalness={0}
        />
      </mesh>
      {/* camera bump */}
      <mesh position={[-0.17, 0.42, -0.045]}>
        <cylinderGeometry args={[0.05, 0.05, 0.02, 24]} />
        <meshStandardMaterial color="#050608" metalness={0.9} roughness={0.4} />
      </mesh>
      <mesh position={[-0.17, 0.42, -0.058]}>
        <cylinderGeometry args={[0.028, 0.028, 0.006, 24]} />
        <meshStandardMaterial
          color="#3ee0ff"
          emissive="#3ee0ff"
          emissiveIntensity={2}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

/** Simple scanner-UI texture painted onto the phone screen. */
function makeScreenTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 512;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, "#04121c");
  g.addColorStop(1, "#0a2438");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);
  // status bar
  ctx.fillStyle = "#7ad9ff";
  ctx.font = "600 14px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText("SCAN", 16, 28);
  ctx.fillText("14:23", 210, 28);
  // viewfinder brackets
  ctx.strokeStyle = "#7ad9ff";
  ctx.lineWidth = 2;
  const bx = 32, by = 80, bw = 192, bh = 320;
  const L = 22;
  ctx.beginPath();
  ctx.moveTo(bx, by + L); ctx.lineTo(bx, by); ctx.lineTo(bx + L, by);
  ctx.moveTo(bx + bw - L, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw, by + L);
  ctx.moveTo(bx + bw, by + bh - L); ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx + bw - L, by + bh);
  ctx.moveTo(bx + L, by + bh); ctx.lineTo(bx, by + bh); ctx.lineTo(bx, by + bh - L);
  ctx.stroke();
  // grid inside
  ctx.strokeStyle = "rgba(122,217,255,0.25)";
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(bx + (bw / 4) * i, by);
    ctx.lineTo(bx + (bw / 4) * i, by + bh);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx, by + (bh / 4) * i);
    ctx.lineTo(bx + bw, by + (bh / 4) * i);
    ctx.stroke();
  }
  // center reticle
  ctx.strokeStyle = "#ffb84d";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(bx + bw / 2, by + bh / 2, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(bx + bw / 2 - 20, by + bh / 2); ctx.lineTo(bx + bw / 2 + 20, by + bh / 2);
  ctx.moveTo(bx + bw / 2, by + bh / 2 - 20); ctx.lineTo(bx + bw / 2, by + bh / 2 + 20);
  ctx.stroke();
  // label
  ctx.fillStyle = "#ffb84d";
  ctx.font = "600 12px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText("DIGITAL TWIN", bx, by + bh + 32);
  ctx.fillStyle = "rgba(122,217,255,0.7)";
  ctx.fillText("SCANNING...", bx, by + bh + 52);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
