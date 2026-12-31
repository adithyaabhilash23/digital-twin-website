import { useEffect, useRef, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import { globalProgress } from "../../hooks/useScrollProgress";
import { findAct } from "../../lib/timeline";
import { dampFactor, dampValue, lerpHueShortestArc } from "../../lib/easings";

const bgColor = new THREE.Color();

interface AtmosphereProps {
  initialHue: number;
}

function AtmosphereDriver({ initialHue }: AtmosphereProps) {
  const { scene } = useThree();
  const hueRef = useRef(initialHue);
  const bgRef = useRef<THREE.Color | null>(null);
  const fogRef = useRef<THREE.FogExp2 | null>(null);

  useEffect(() => {
    const color = new THREE.Color().setHSL(initialHue, 0.35, 0.04);
    const fog = new THREE.FogExp2(color.getHex(), 0.055);
    bgRef.current = color;
    fogRef.current = fog;
    scene.background = color;
    scene.fog = fog;

    return () => {
      if (scene.fog === fog) scene.fog = null;
      if (scene.background === color) scene.background = null;
    };
  }, [scene, initialHue]);

  useFrame((_, dt) => {
    const p = globalProgress.get();
    const act = findAct(p);
    const k = dampFactor(4.5, dt);

    hueRef.current = lerpHueShortestArc(hueRef.current, act.hue, k);
    bgColor.setHSL(hueRef.current, 0.35, 0.04);

    if (bgRef.current) {
      bgRef.current.copy(bgColor);
    }

    if (fogRef.current) {
      fogRef.current.color.copy(bgColor);
      const targetDensity =
        act.id === "arrival"
          ? 0.055
          : act.id === "perception"
            ? 0.045
            : act.id === "genesis"
              ? 0.032
              : act.id === "intention"
                ? 0.05
                : 0.065;
      fogRef.current.density = dampValue(fogRef.current.density, targetDensity, 4.0, dt);
    }
  });

  return null;
}

export interface StageProps {
  children?: ReactNode;
  quality?: "high" | "medium" | "low";
}

export function Stage({ children, quality = "high" }: StageProps) {
  return (
    <>
      <AtmosphereDriver initialHue={0.6} />

      {/* Controlled key light + cool rim — balanced to avoid additive wall hotspots */}
      <ambientLight intensity={0.22} />
      <directionalLight position={[3, 4, 5]} intensity={0.55} color="#a8c7ff" />
      <directionalLight position={[-4, 1, -3]} intensity={0.32} color="#ff7ac6" />
      <pointLight position={[0, 1.2, 2.6]} intensity={0.55} color="#7ad9ff" distance={7} decay={2} />

      {children}

      {quality !== "low" ? (
        <EffectComposer multisampling={0}>
          {/* Balanced bloom so HDR particles shine vividly without glaring on Phone/FloorPlan/Building */}
          <Bloom
            intensity={quality === "high" ? 1.08 : 0.78}
            luminanceThreshold={0.14}
            luminanceSmoothing={0.42}
            mipmapBlur={quality === "high"}
          />
          <Vignette eskil={false} offset={0.28} darkness={0.72} />
        </EffectComposer>
      ) : null}
    </>
  );
}
