import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Canvas, useThree, type RootState } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { Stage } from "./Stage";
import { ParticleProtagonist } from "./ParticleProtagonist";
import { CameraRig } from "./CameraRig";
import { HeroDirector } from "./HeroDirector";

export interface Scene3DProps {
  reducedMotion?: boolean;
  onReady?: () => void;
  onContextLost?: (lost: boolean) => void;
}

/**
 * Pre-compiles WebGL shader programs on initial mount so entering hero beats
 * (Phone, FloorPlan, ScanBeam, Building, CameraFeeds) incurs zero mid-scroll stutter.
 */
function ShaderPrewarmer({ children }: { children?: ReactNode }) {
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        gl.compile(scene, camera);
      } catch {
        // Ignore on software/mock WebGL contexts that throw during manual precompile.
      }
    });
    return () => cancelAnimationFrame(id);
  }, [gl, scene, camera]);

  return <>{children}</>;
}

/**
 * Single client-only 3D scene wrapped in its own <Canvas> so Three.js and R3F
 * remain isolated in a lazy-loaded chunk outside SSR execution.
 */
export function Scene3D({
  reducedMotion = false,
  onReady,
  onContextLost,
}: Scene3DProps) {
  const [dpr, setDpr] = useState<[number, number]>([1, 2]);
  const [quality, setQuality] = useState<"high" | "medium" | "low">("high");
  const cleanupRef = useRef<(() => void) | null>(null);

  const handleCreated = useCallback(
    (state: RootState) => {
      cleanupRef.current?.();
      const canvas = state.gl.domElement;

      const handleLost = (event: Event) => {
        event.preventDefault();
        onContextLost?.(true);
      };
      const handleRestored = () => {
        onContextLost?.(false);
      };

      canvas.addEventListener("webglcontextlost", handleLost, false);
      canvas.addEventListener("webglcontextrestored", handleRestored, false);
      cleanupRef.current = () => {
        canvas.removeEventListener("webglcontextlost", handleLost, false);
        canvas.removeEventListener("webglcontextrestored", handleRestored, false);
      };

      onReady?.();
    },
    [onContextLost, onReady],
  );

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  const particleCount = quality === "low" ? 14000 : quality === "medium" ? 16000 : 18000;

  return (
    <Canvas
      dpr={dpr}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ position: [0, 0, 4.4], fov: 36, near: 0.1, far: 100 }}
      onCreated={handleCreated}
    >
      <PerformanceMonitor
        onDecline={() => {
          setQuality((prev) => (prev === "high" ? "medium" : "low"));
          setDpr((prev) => (prev[1] > 1.5 ? [1, 1.5] : [1, 1]));
        }}
        onIncline={() => {
          setQuality("high");
          setDpr([1, 2]);
        }}
      />
      <ShaderPrewarmer>
        <Stage quality={quality}>
          <CameraRig reducedMotion={reducedMotion} />
          <HeroDirector reducedMotion={reducedMotion} />
          <ParticleProtagonist count={particleCount} reducedMotion={reducedMotion} />
        </Stage>
      </ShaderPrewarmer>
    </Canvas>
  );
}
