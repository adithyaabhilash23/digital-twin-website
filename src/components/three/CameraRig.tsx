import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { globalProgress } from "../../hooks/useScrollProgress";
import { ACTS, HIGH_FOCUS_UI_BEATS, findBeat } from "../../lib/timeline";
import { clamp, dampFactor, dampValue, easeInOutCubic, remap } from "../../lib/easings";

/** Camera keyframe entry: position + lookAt + fov. */
interface Key {
  at: number; // normalized progress [0,1]
  pos: [number, number, number];
  look: [number, number, number];
  fov: number;
}

const actSpan = (idx: number, frac: number) =>
  ACTS[idx].start + (ACTS[idx].end - ACTS[idx].start) * frac;

/**
 * Spatial choreography keyframes matched to HeroDirector staging:
 *   Act I   — centered wide for DT logo & Phone rise/dock, then slightly raised/back for Phone + FloorPlan
 *   Act II  — clean orbital sweep framing docked upper-left Phone + lower FloorPlan + NeuralNet
 *   Act III — elevated architectural crane revealing extruded Building & grounded People
 *   Act IV  — calm intimate dolly pullback so centered UI cards sit cleanly over receding backdrop
 *   Act V   — wide analytical tracking framing CameraFeeds perimeter around ReidBoard & ResultPanel
 */
const KEYS: Key[] = [
  // Act I: Arrival (heroLogo -> phoneRise -> phoneDock -> floorPlan)
  { at: ACTS[0].start,          pos: [0.0, 0.0, 4.4],   look: [0.0, 0.0, 0.0],    fov: 36 },
  { at: actSpan(0, 0.42),       pos: [0.0, 0.12, 3.9],  look: [0.0, 0.1, 0.0],    fov: 36 },
  { at: actSpan(0, 0.72),       pos: [0.15, 0.25, 4.3], look: [-0.08, 0.08, 0.0], fov: 36 },
  { at: ACTS[0].end,            pos: [0.18, 0.68, 4.75], look: [-0.12, -0.02, 0.0], fov: 35 },

  // Act II: Perception (phoneScan -> featureDetect -> nnGenerate -> nnToTwin)
  { at: actSpan(1, 0.18),       pos: [-0.55, 0.92, 4.65], look: [-0.08, -0.05, 0.0], fov: 35 },
  { at: actSpan(1, 0.45),       pos: [0.65, 1.05, 4.55],  look: [-0.02, -0.06, 0.0], fov: 34 },
  { at: actSpan(1, 0.72),       pos: [0.25, 0.92, 4.45],  look: [0.0, 0.0, 0.0],     fov: 34 },
  { at: ACTS[1].end,            pos: [0.65, 1.25, 4.55],  look: [0.0, -0.18, 0.0],   fov: 32 },

  // Act III: Genesis (buildingReveal -> peopleWalk)
  { at: actSpan(2, 0.4),        pos: [1.55, 1.65, 4.35],  look: [0.0, -0.25, 0.0],   fov: 30 },
  { at: ACTS[2].end,            pos: [2.15, 2.05, 4.65],  look: [0.0, -0.22, 0.0],   fov: 30 },

  // Act IV: Intention (searchBar -> queryType -> scrollBridge -> aiReason -> nnActivate)
  { at: actSpan(3, 0.25),       pos: [0.0, 0.55, 4.35],   look: [0.0, -0.12, 0.0],   fov: 36 },
  { at: ACTS[3].end,            pos: [0.0, 0.35, 4.2],    look: [0.0, -0.08, 0.0],   fov: 36 },

  // Act V: Revelation (vectorSearch -> multiCam -> reid -> locateTarget -> resultsUI)
  { at: actSpan(4, 0.22),       pos: [-0.45, 0.65, 4.6],  look: [0.0, -0.08, 0.0],   fov: 38 },
  { at: actSpan(4, 0.55),       pos: [0.35, 0.75, 4.65],  look: [0.0, -0.08, 0.0],   fov: 36 },
  { at: actSpan(4, 0.8),        pos: [0.25, 1.25, 4.75],  look: [0.0, -0.12, 0.0],   fov: 35 },
  { at: ACTS[4].end,            pos: [0.0, 0.85, 4.85],   look: [0.0, -0.12, 0.0],   fov: 35 },
];

const tmpPos = new THREE.Vector3();
const tmpLook = new THREE.Vector3();

function sample(p: number) {
  let a = KEYS[0];
  let b = KEYS[KEYS.length - 1];
  for (let i = 0; i < KEYS.length - 1; i++) {
    if (p >= KEYS[i].at && p <= KEYS[i + 1].at) {
      a = KEYS[i];
      b = KEYS[i + 1];
      break;
    }
  }
  const t = easeInOutCubic(remap(p, a.at, b.at));
  tmpPos.set(
    a.pos[0] + (b.pos[0] - a.pos[0]) * t,
    a.pos[1] + (b.pos[1] - a.pos[1]) * t,
    a.pos[2] + (b.pos[2] - a.pos[2]) * t,
  );
  tmpLook.set(
    a.look[0] + (b.look[0] - a.look[0]) * t,
    a.look[1] + (b.look[1] - a.look[1]) * t,
    a.look[2] + (b.look[2] - a.look[2]) * t,
  );
  return a.fov + (b.fov - a.fov) * t;
}

export interface CameraRigProps {
  reducedMotion?: boolean;
}

export function CameraRig({ reducedMotion = false }: CameraRigProps) {
  const { camera, size } = useThree();
  const currentPos = useRef(new THREE.Vector3(0, 0, 4.4));
  const currentLook = useRef(new THREE.Vector3(0, 0, 0));
  const currentFov = useRef(36);
  const breathScale = useRef(1);
  const elapsed = useRef(0);

  useFrame((_, dt) => {
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);
    elapsed.current += clampedDt;

    const p = globalProgress.get();
    const fov = sample(p);
    const beat = findBeat(p);

    // Pull camera back on narrow portrait viewports so Phone, FloorPlan, Building, and DT stay unclipped.
    const aspect = size.width / Math.max(1, size.height);
    const basePortrait = aspect < 1.0 ? clamp(1.0 + (1.0 - aspect) * 1.1, 1.0, 1.62) : 1.0;
    const portraitScale =
      aspect < 0.8 && beat.id === "heroLogo" ? clamp(basePortrait * 1.32, 1.0, 2.25) : basePortrait;
    tmpPos.z *= portraitScale;
    tmpPos.y *= aspect < 1.0 ? clamp(0.95 + (1.0 - aspect) * 0.25, 1.0, 1.15) : 1.0;

    // Ease down breathing parallax during high-focus UI beats or reduced-motion mode.
    const targetBreath = reducedMotion ? 0.08 : HIGH_FOCUS_UI_BEATS.has(beat.id) ? 0.16 : 0.75;
    breathScale.current = dampValue(breathScale.current, targetBreath, 5.0, clampedDt);

    const t = elapsed.current * 0.38;
    tmpPos.x += Math.sin(t) * 0.045 * breathScale.current;
    tmpPos.y += Math.cos(t * 1.3) * 0.025 * breathScale.current;

    // Aligned responsive damping (faster than before so camera never lags behind spring scroll).
    const k = dampFactor(10.5, clampedDt);
    currentPos.current.lerp(tmpPos, k);
    currentLook.current.lerp(tmpLook, k);
    currentFov.current += (fov - currentFov.current) * k;

    camera.position.copy(currentPos.current);
    camera.lookAt(currentLook.current);
    if ("fov" in camera && (camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
      const persp = camera as THREE.PerspectiveCamera;
      if (Math.abs(persp.fov - currentFov.current) > 0.01) {
        persp.fov = currentFov.current;
        persp.updateProjectionMatrix();
      }
    }
  });

  return null;
}
