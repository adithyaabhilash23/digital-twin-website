import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { dampValue, easeInOutCubic, lerp, smoothstep } from "../../../lib/easings";
import type { HeroRuntimeState } from "../HeroDirector";

interface Props {
  stateRef: MutableRefObject<HeroRuntimeState>;
  reducedMotion?: boolean;
}

const tmpEmitterWorld = new THREE.Vector3();

/**
 * Recognizable smartphone hero. Rises center in Beat 2, perches cleanly upper-left
 * well above FloorPlan in Beat 4 (zero slicing), aims down during Beat 5–6 scan,
 * and exposes its exact emitter position so ScanBeam never clips the chassis.
 */
export function Phone({ stateRef, reducedMotion = false }: Props) {
  const group = useRef<THREE.Group>(null);
  const emitterRef = useRef<THREE.Object3D>(null);
  const chassisMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const bezelMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const screenMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const bumpMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const lensMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const emissiveIntensity = useRef(0.4);
  const elapsed = useRef(0);

  const screenTex = useMemo(() => makeScreenTexture(), []);

  useEffect(() => {
    return () => {
      screenTex?.dispose();
    };
  }, [screenTex]);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);
    elapsed.current += clampedDt;

    const { phoneVis, phoneAlpha, phoneMode, phoneProg, planScan } = stateRef.current;

    let tx = 0;
    let ty = 0.2;
    let tz = 0.25;
    let rx = 0;
    let ry = 0.22;
    let sc = 0.88;

    if (phoneMode === "rise") {
      const t = easeInOutCubic(phoneProg);
      tx = 0;
      ty = lerp(-1.35, 0.2, t);
      tz = 0.25;
      rx = 0;
      ry = lerp(0.05, 0.24, t);
      sc = lerp(0.62, 0.9, t);
    } else if (phoneMode === "dock") {
      // Smoothly move from centered showcase into dedicated upper-left perch BEFORE FloorPlan settles.
      const perch = smoothstep(0.18, 0.72, phoneProg);
      const sway = reducedMotion ? 0 : Math.sin(elapsed.current * 1.1) * 0.03 * (1 - perch);
      tx = lerp(0, -1.02, perch);
      ty = lerp(0.2, 0.66, perch);
      tz = lerp(0.25, 0.34, perch);
      rx = lerp(0, -0.28, perch);
      ry = lerp(0.24 + sway, 0.38, perch);
      sc = lerp(0.9, 0.64, perch);
    } else {
      // Scan: gently track across upper stage pointing cleanly at FloorPlan below (well above y = -0.52).
      const sweep = easeInOutCubic(phoneProg);
      tx = lerp(-1.02, -0.2, sweep);
      ty = 0.7;
      tz = lerp(0.34, 0.28, sweep);
      rx = -0.38;
      ry = lerp(0.38, 0.05 - (planScan - 0.5) * 0.15, sweep);
      sc = 0.64 * (0.85 + 0.15 * phoneAlpha);
    }

    g.position.x = dampValue(g.position.x, tx, 10.5, clampedDt);
    g.position.y = dampValue(g.position.y, ty, 10.5, clampedDt);
    g.position.z = dampValue(g.position.z, tz, 10.5, clampedDt);
    g.rotation.x = dampValue(g.rotation.x, rx, 10.5, clampedDt);
    g.rotation.y = dampValue(g.rotation.y, ry, 10.5, clampedDt);
    const s = dampValue(g.scale.x, phoneVis ? sc : sc * 0.85, 11.0, clampedDt);
    g.scale.setScalar(Math.max(0.001, s));

    // Smooth opacity envelope across all chassis/screen materials (zero hard pop).
    const alpha = phoneVis ? phoneAlpha : 0;
    g.visible = alpha > 0.005;

    if (chassisMatRef.current) chassisMatRef.current.opacity = alpha;
    if (bezelMatRef.current) bezelMatRef.current.opacity = alpha;
    if (bumpMatRef.current) bumpMatRef.current.opacity = alpha;
    if (lensMatRef.current) {
      lensMatRef.current.opacity = alpha;
      lensMatRef.current.emissiveIntensity = phoneMode === "scan" ? 1.4 * alpha : 0.9 * alpha;
    }

    const targetE = phoneMode === "scan" ? 0.95 : phoneMode === "dock" ? 0.8 : 0.5;
    emissiveIntensity.current = dampValue(emissiveIntensity.current, targetE, 7.0, clampedDt);
    if (screenMatRef.current) {
      screenMatRef.current.opacity = alpha;
      screenMatRef.current.emissiveIntensity = emissiveIntensity.current * alpha;
    }

    // Export exact world-space bottom emitter position for ScanBeam anchoring.
    if (emitterRef.current && g.parent) {
      emitterRef.current.getWorldPosition(tmpEmitterWorld);
      g.parent.worldToLocal(tmpEmitterWorld);
      stateRef.current.beamOrigin.copy(tmpEmitterWorld);
    }
  });

  return (
    <group ref={group} position={[0, -1.35, 0.25]} scale={0.62} visible={false}>
      {/* chassis */}
      <RoundedBox args={[0.55, 1.1, 0.08]} radius={0.06} smoothness={6} renderOrder={3}>
        <meshStandardMaterial
          ref={chassisMatRef}
          color="#0a0d12"
          metalness={0.85}
          roughness={0.35}
          transparent
          opacity={0}
        />
      </RoundedBox>
      {/* thin bezel highlight */}
      <RoundedBox args={[0.52, 1.07, 0.081]} radius={0.055} smoothness={6} renderOrder={3}>
        <meshStandardMaterial
          ref={bezelMatRef}
          color="#1f2735"
          metalness={0.88}
          roughness={0.25}
          transparent
          opacity={0}
        />
      </RoundedBox>
      {/* screen */}
      <mesh position={[0, 0, 0.045]} renderOrder={3}>
        <planeGeometry args={[0.46, 0.98]} />
        <meshStandardMaterial
          ref={screenMatRef}
          map={screenTex ?? undefined}
          emissiveMap={screenTex ?? undefined}
          emissive="#7ad9ff"
          emissiveIntensity={0.5}
          roughness={0.22}
          metalness={0}
          transparent
          opacity={0}
        />
      </mesh>
      {/* camera bump */}
      <mesh position={[-0.17, 0.42, -0.045]} renderOrder={3}>
        <cylinderGeometry args={[0.05, 0.05, 0.02, 24]} />
        <meshStandardMaterial
          ref={bumpMatRef}
          color="#050608"
          metalness={0.9}
          roughness={0.4}
          transparent
          opacity={0}
        />
      </mesh>
      <mesh position={[-0.17, 0.42, -0.058]} renderOrder={3}>
        <cylinderGeometry args={[0.028, 0.028, 0.006, 24]} />
        <meshStandardMaterial
          ref={lensMatRef}
          color="#3ee0ff"
          emissive="#3ee0ff"
          emissiveIntensity={0.9}
          transparent
          opacity={0}
        />
      </mesh>
      {/* invisible scanner emitter anchor placed cleanly below the bottom rim of the phone */}
      <object3D ref={emitterRef} position={[0, -0.57, 0.03]} />
    </group>
  );
}

function makeScreenTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  const g = ctx.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, "#04121c");
  g.addColorStop(1, "#0a2438");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.fillStyle = "#7ad9ff";
  ctx.font = "600 14px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText("SCAN", 16, 28);
  ctx.fillText("14:23", 204, 28);

  ctx.strokeStyle = "#7ad9ff";
  ctx.lineWidth = 2;
  const bx = 32;
  const by = 80;
  const bw = 192;
  const bh = 320;
  const L = 22;
  ctx.beginPath();
  ctx.moveTo(bx, by + L); ctx.lineTo(bx, by); ctx.lineTo(bx + L, by);
  ctx.moveTo(bx + bw - L, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw, by + L);
  ctx.moveTo(bx + bw, by + bh - L); ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx + bw - L, by + bh);
  ctx.moveTo(bx + L, by + bh); ctx.lineTo(bx, by + bh); ctx.lineTo(bx, by + bh - L);
  ctx.stroke();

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

  ctx.strokeStyle = "#ffb84d";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(bx + bw / 2, by + bh / 2, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(bx + bw / 2 - 20, by + bh / 2); ctx.lineTo(bx + bw / 2 + 20, by + bh / 2);
  ctx.moveTo(bx + bw / 2, by + bh / 2 - 20); ctx.lineTo(bx + bw / 2, by + bh / 2 + 20);
  ctx.stroke();

  ctx.fillStyle = "#ffb84d";
  ctx.font = "600 12px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText("DIGITAL TWIN", bx, by + bh + 32);
  ctx.fillStyle = "rgba(122,217,255,0.75)";
  ctx.fillText("SCANNING...", bx, by + bh + 52);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
