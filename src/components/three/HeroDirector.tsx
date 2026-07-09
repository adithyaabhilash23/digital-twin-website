import { useRef, useState, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { globalProgress } from "../../hooks/useScrollProgress";
import { BEATS, findBeat, type BeatId } from "../../lib/timeline";
import { remap, clamp } from "../../lib/easings";
import { Phone } from "./hero/Phone";
import { FloorPlan } from "./hero/FloorPlan";
import { ScanBeam } from "./hero/ScanBeam";
import { FeaturePoints } from "./hero/FeaturePoints";
import { NeuralNet } from "./hero/NeuralNet";
import { Building } from "./hero/Building";
import { People } from "./hero/People";
import { CameraFeeds } from "./hero/CameraFeeds";

function beatRange(id: BeatId): [number, number] {
  const b = BEATS.find((x) => x.id === id)!;
  return [b.start, b.end];
}

/**
 * Mounts every hero object once. On each frame, reads globalProgress,
 * derives per-hero visibility + local progress from the beat ranges it
 * owns, and drives a light state object consumed by children. Children
 * mutate their own transforms in useFrame — no per-frame React setState.
 */
export function HeroDirector() {
  // We keep a snapshot state for props that must trigger re-render (visible
  // flag toggles React reconciliation of visibility props). Throttle to beat
  // boundary changes only.
  const [, force] = useState(0);
  const cur = useRef({
    phoneVis: false, phoneMode: "rise" as "rise" | "dock" | "scan", phoneProg: 0,
    planVis: false, planScan: 0, planProg: 0,
    beamVis: false,
    featVis: false, featReveal: 0, featGlow: 0,
    nnVis: false, nnGrow: 0,
    buildVis: false, buildProg: 0,
    peopleVis: false, peopleAct: 0,
    camsVis: false, camsMatch: 0, camsLocked: false,
  });

  useFrame(() => {
    const p = globalProgress.get();
    const beat = findBeat(p);

    // Phone: active during phoneRise / phoneDock / floorPlan / phoneScan / featureDetect
    const [rS, rE] = beatRange("phoneRise");
    const [dS, dE] = beatRange("phoneDock");
    const [fS, fE] = beatRange("floorPlan");
    const [scS, scE] = beatRange("phoneScan");
    const [feS, feE] = beatRange("featureDetect");
    const phoneActive = p >= rS && p <= feE;
    const phoneMode: "rise" | "dock" | "scan" =
      p < dS ? "rise" : p < scS ? "dock" : "scan";
    const phoneProg =
      phoneMode === "rise" ? remap(p, rS, rE)
      : phoneMode === "dock" ? remap(p, dS, fE)
      : remap(p, scS, feE);

    // FloorPlan visible during floorPlan/phoneScan/featureDetect/nnGenerate(start)/buildingReveal(bottom)
    const planActive = p >= fS && p <= beatRange("nnToTwin")[1];
    const planScan = clamp(remap(p, scS, feE), 0, 1);
    const planProg = remap(p, fS, feE);

    // Beam only during phoneScan/featureDetect
    const beamActive = p >= scS && p <= feE;

    // Feature points appear as scan progresses, stay lit through nnGenerate
    const featActive = p >= scS && p <= beatRange("nnToTwin")[1];
    const featReveal =
      p < scS ? 0 :
      p < feE ? remap(p, scS, feE) :
      1;
    const featGlow = p >= beatRange("nnGenerate")[0] ? 1 : 0.4;

    // NeuralNet: nnGenerate → nnToTwin (grows from feature points)
    const [nnS] = beatRange("nnGenerate");
    const [, nnE] = beatRange("nnToTwin");
    const nnActive = p >= nnS && p <= nnE + 0.02;
    const nnGrow = remap(p, nnS, nnE);

    // Building: nnToTwin (start of extrude) → peopleWalk (stays present)
    const [bS] = beatRange("nnToTwin");
    const [pkS, pkE] = beatRange("peopleWalk");
    const buildActive = p >= bS && p <= pkE + 0.02;
    const buildProg = clamp(remap(p, bS, beatRange("buildingReveal")[1]), 0, 1);

    // People: peopleWalk → end
    const peopleActive = p >= pkS;
    const peopleAct = clamp(remap(p, pkS, pkE), 0, 1);

    // Cameras: multiCam / reid / locateTarget
    const [mcS] = beatRange("multiCam");
    const [ridS, ridE] = beatRange("reid");
    const [ltS, ltE] = beatRange("locateTarget");
    const camsActive = p >= mcS && p <= ltE + 0.02;
    const camsMatch = clamp(remap(p, ridS, ridE), 0, 1);
    const camsLocked = p >= ltS;

    const c = cur.current;
    const changed =
      c.phoneVis !== phoneActive || c.phoneMode !== phoneMode ||
      c.planVis !== planActive || c.beamVis !== beamActive ||
      c.featVis !== featActive || c.nnVis !== nnActive ||
      c.buildVis !== buildActive || c.peopleVis !== peopleActive ||
      c.camsVis !== camsActive || c.camsLocked !== camsLocked;

    c.phoneVis = phoneActive; c.phoneMode = phoneMode; c.phoneProg = phoneProg;
    c.planVis = planActive; c.planScan = planScan; c.planProg = planProg;
    c.beamVis = beamActive;
    c.featVis = featActive; c.featReveal = featReveal; c.featGlow = featGlow;
    c.nnVis = nnActive; c.nnGrow = nnGrow;
    c.buildVis = buildActive; c.buildProg = buildProg;
    c.peopleVis = peopleActive; c.peopleAct = peopleAct;
    c.camsVis = camsActive; c.camsMatch = camsMatch; c.camsLocked = camsLocked;

    if (changed) queueMicrotask(() => force((x) => x + 1));
    void beat;
  });

  // No SSR issues — HeroDirector only renders inside the Canvas.
  useEffect(() => { force((x) => x + 1); }, []);

  const c = cur.current;
  return (
    <group>
      <Phone visible={c.phoneVis} mode={c.phoneMode} progress={c.phoneProg} />
      <FloorPlan visible={c.planVis} scanX={c.planScan} progress={c.planProg} />
      <ScanBeam visible={c.beamVis} scanX={c.planScan} />
      <FeaturePoints visible={c.featVis} revealed={c.featReveal} glow={c.featGlow} />
      <NeuralNet visible={c.nnVis} grow={c.nnGrow} />
      <Building visible={c.buildVis} build={c.buildProg} />
      <People visible={c.peopleVis} activate={c.peopleAct} />
      <CameraFeeds visible={c.camsVis} matchProgress={c.camsMatch} locked={c.camsLocked} />
    </group>
  );
}
