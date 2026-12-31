import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { globalProgress } from "../../hooks/useScrollProgress";
import { getBeat, type BeatId } from "../../lib/timeline";
import { clamp, remap, smoothstep } from "../../lib/easings";
import { Phone } from "./hero/Phone";
import { FloorPlan } from "./hero/FloorPlan";
import { ScanBeam } from "./hero/ScanBeam";
import { FeaturePoints } from "./hero/FeaturePoints";
import { NeuralNet } from "./hero/NeuralNet";
import { Building } from "./hero/Building";
import { People } from "./hero/People";
import { CameraFeeds } from "./hero/CameraFeeds";

export type PhoneMode = "rise" | "dock" | "scan";

export interface HeroRuntimeState {
  phoneVis: boolean;
  phoneAlpha: number;
  phoneMode: PhoneMode;
  phoneProg: number;
  beamOrigin: THREE.Vector3;
  planVis: boolean;
  planAlpha: number;
  planScan: number;
  planScanActive: boolean;
  beamVis: boolean;
  beamAlpha: number;
  featVis: boolean;
  featAlpha: number;
  featReveal: number;
  featGlow: number;
  nnVis: boolean;
  nnAlpha: number;
  nnGrow: number;
  buildVis: boolean;
  buildAlpha: number;
  buildProg: number;
  peopleVis: boolean;
  peopleAlpha: number;
  peopleAct: number;
  camsVis: boolean;
  camsAlpha: number;
  camsMatch: number;
  camsLocked: boolean;
}

function beatRange(id: BeatId): [number, number] {
  const b = getBeat(id);
  return [b.start, b.end];
}

export interface HeroDirectorProps {
  reducedMotion?: boolean;
}

/**
 * Mounts every hero object once and updates a shared mutable runtime ref inside
 * `useFrame`. Zero React state updates or mount/unmount cycles occur mid-scroll.
 */
export function HeroDirector({ reducedMotion = false }: HeroDirectorProps) {
  const stateRef = useRef<HeroRuntimeState>({
    phoneVis: false,
    phoneAlpha: 0,
    phoneMode: "rise",
    phoneProg: 0,
    beamOrigin: new THREE.Vector3(-0.85, 0.52, 0.3),
    planVis: false,
    planAlpha: 0,
    planScan: 0,
    planScanActive: false,
    beamVis: false,
    beamAlpha: 0,
    featVis: false,
    featAlpha: 0,
    featReveal: 0,
    featGlow: 0,
    nnVis: false,
    nnAlpha: 0,
    nnGrow: 0,
    buildVis: false,
    buildAlpha: 0,
    buildProg: 0,
    peopleVis: false,
    peopleAlpha: 0,
    peopleAct: 0,
    camsVis: false,
    camsAlpha: 0,
    camsMatch: 0,
    camsLocked: false,
  });

  useFrame(() => {
    const p = globalProgress.get();

    const [rS, rE] = beatRange("phoneRise");
    const [dS, dE] = beatRange("phoneDock");
    const [fS, fE] = beatRange("floorPlan");
    const [scS] = beatRange("phoneScan");
    const [feS, feE] = beatRange("featureDetect");
    const [nnS] = beatRange("nnGenerate");
    const [twS, twE] = beatRange("nnToTwin");
    const [, brE] = beatRange("buildingReveal");
    const [pkS, pkE] = beatRange("peopleWalk");
    const [sbS, sbE] = beatRange("searchBar");
    const [mcS] = beatRange("multiCam");
    const [ridS, ridE] = beatRange("reid");
    const [ltS, ltE] = beatRange("locateTarget");
    const [resS, resE] = beatRange("resultsUI");

    // 1. PHONE (Beats 2..6): rises center, perches upper-left, scans, fades cleanly BEFORE Beat 7.
    const phoneFadeIn = smoothstep(rS, rS + (rE - rS) * 0.28, p);
    const phoneFadeOut = 1 - smoothstep(feS + (feE - feS) * 0.62, feE, p);
    const phoneAlpha = phoneFadeIn * phoneFadeOut;
    const phoneVis = phoneAlpha > 0.005;
    const phoneMode: PhoneMode = p < dS ? "rise" : p < scS ? "dock" : "scan";
    const phoneProg =
      phoneMode === "rise"
        ? remap(p, rS, rE)
        : phoneMode === "dock"
          ? remap(p, dS, fE)
          : remap(p, scS, feE);

    // 2. FLOORPLAN (Beats 4..8): enters cleanly under perched phone, dims under NeuralNet, fades out as Building rises.
    const planFadeIn = smoothstep(fS, fS + (fE - fS) * 0.45, p);
    const planDimUnderNN = 1 - 0.55 * smoothstep(nnS, nnS + (twS - nnS) * 0.5, p);
    const planFadeOut = 1 - smoothstep(twS, twS + (twE - twS) * 0.85, p);
    const planAlpha = planFadeIn * planDimUnderNN * planFadeOut;
    const planVis = planAlpha > 0.005;
    const planScan = clamp(remap(p, scS, feE), 0, 1);
    const planScanActive = p >= scS && p <= feS + (feE - feS) * 0.72;

    // 3. SCAN BEAM (Beats 5..6): anchored strictly to Phone emitter, exits with Phone before NeuralNet.
    const beamIn = smoothstep(scS, scS + (feS - scS) * 0.2, p);
    const beamOut = 1 - smoothstep(feS + (feE - feS) * 0.55, feE - (feE - feS) * 0.05, p);
    const beamAlpha = beamIn * beamOut;
    const beamVis = beamAlpha > 0.005;

    // 4. FEATURE POINTS (Beats 5..8): hug blueprint surface, dissolve cleanly as Building extrudes.
    const featIn = smoothstep(scS, scS + 0.01, p);
    const featOut = 1 - smoothstep(twS, twS + (twE - twS) * 0.75, p);
    const featAlpha = featIn * featOut;
    const featVis = featAlpha > 0.005;
    const featReveal = p < scS ? 0 : p < feE ? remap(p, scS, feE) : 1;
    const featGlow = smoothstep(nnS, nnS + 0.02, p) * 0.6 + 0.4;

    // 5. NEURAL NET (Beats 7..8): rises from blueprint features, dissolves cleanly into Building.
    const nnIn = smoothstep(nnS, nnS + (twS - nnS) * 0.22, p);
    const nnOut = 1 - smoothstep(twS + (twE - twS) * 0.2, twE, p);
    const nnAlpha = nnIn * nnOut;
    const nnVis = nnAlpha > 0.005;
    const nnGrow = clamp(remap(p, nnS, twS + (twE - twS) * 0.35), 0, 1);

    // 6. BUILDING (Beats 8..11): extrudes cleanly from exact FloorPlan footprint, fades smoothly into searchBar.
    const buildIn = smoothstep(twS, twS + (twE - twS) * 0.35, p);
    const buildOut = 1 - smoothstep(sbS, sbS + (sbE - sbS) * 0.55, p);
    const buildAlpha = buildIn * buildOut;
    const buildVis = buildAlpha > 0.005;
    const buildProg = clamp(remap(p, twS, brE), 0, 1);

    // 7. PEOPLE (Beats 10..20): full presence during peopleWalk, smoothly dimmed behind UI cards (Beats 11..20).
    const peopleIn = smoothstep(pkS, pkS + (pkE - pkS) * 0.35, p);
    const uiRecede = 1 - 0.82 * smoothstep(sbS, sbS + (sbE - sbS) * 0.5, p);
    const peopleAlpha = peopleIn * uiRecede;
    const peopleVis = peopleAlpha > 0.005;
    const peopleAct = clamp(remap(p, pkS, pkE), 0, 1);

    // 8. CAMERA FEEDS (Beats 17..19): fades out cleanly before ResultPanel takes over Beat 20.
    const camsIn = smoothstep(mcS, mcS + (ridS - mcS) * 0.3, p);
    const camsOut = 1 - smoothstep(ltS + (ltE - ltS) * 0.65, resS + (resE - resS) * 0.15, p);
    // Recede slightly during ReidBoard so 3D perimeter frustums support the card without clutter.
    const reidDim = 1 - 0.55 * smoothstep(ridS - 0.01, ridS + 0.01, p) * (1 - smoothstep(ridE, ridE + 0.01, p));
    const camsAlpha = camsIn * camsOut * reidDim;
    const camsVis = camsAlpha > 0.005;
    const camsMatch = clamp(remap(p, ridS, ridE), 0, 1);
    const camsLocked = p >= ltS;

    const s = stateRef.current;
    s.phoneVis = phoneVis;
    s.phoneAlpha = phoneAlpha;
    s.phoneMode = phoneMode;
    s.phoneProg = phoneProg;
    s.planVis = planVis;
    s.planAlpha = planAlpha;
    s.planScan = planScan;
    s.planScanActive = planScanActive;
    s.beamVis = beamVis;
    s.beamAlpha = beamAlpha;
    s.featVis = featVis;
    s.featAlpha = featAlpha;
    s.featReveal = featReveal;
    s.featGlow = featGlow;
    s.nnVis = nnVis;
    s.nnAlpha = nnAlpha;
    s.nnGrow = nnGrow;
    s.buildVis = buildVis;
    s.buildAlpha = buildAlpha;
    s.buildProg = buildProg;
    s.peopleVis = peopleVis;
    s.peopleAlpha = peopleAlpha;
    s.peopleAct = peopleAct;
    s.camsVis = camsVis;
    s.camsAlpha = camsAlpha;
    s.camsMatch = camsMatch;
    s.camsLocked = camsLocked;
  });

  // Shared 0.85 world scale keeps Phone, FloorPlan, ScanBeam, FeaturePoints,
  // NeuralNet, Building, People, and CameraFeeds cleanly framed inside desktop & mobile.
  return (
    <group scale={0.85}>
      <Phone stateRef={stateRef} reducedMotion={reducedMotion} />
      <FloorPlan stateRef={stateRef} reducedMotion={reducedMotion} />
      <ScanBeam stateRef={stateRef} />
      <FeaturePoints stateRef={stateRef} />
      <NeuralNet stateRef={stateRef} />
      <Building stateRef={stateRef} />
      <People stateRef={stateRef} reducedMotion={reducedMotion} />
      <CameraFeeds stateRef={stateRef} reducedMotion={reducedMotion} />
    </group>
  );
}
