import { useEffect } from "react";
import {
  motionValue,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { clamp } from "../lib/easings";

/**
 * Responsive damped scroll progress strictly clamped to [0, 1].
 * Tuned for silky wheel ticks with minimal double-smoothing lag against
 * CameraRig and hero exponential damping.
 */
export function useScrollProgress() {
  const { scrollYProgress } = useScroll();
  const damped = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    mass: 0.4,
    restDelta: 0.0001,
    restSpeed: 0.0001,
  });
  const clamped = useTransform(damped, (v) => clamp(v, 0, 1));
  return { raw: scrollYProgress, progress: clamped };
}

/** Standalone MotionValue mirroring clamped damped scroll — read by R3F useFrame loops. */
export const globalProgress = motionValue(0);

export function useMirrorProgressToGlobal(p: MotionValue<number>) {
  useEffect(() => {
    if (typeof window === "undefined") return;
    globalProgress.set(clamp(p.get(), 0, 1));
    return p.on("change", (v) => {
      globalProgress.set(clamp(v, 0, 1));
    });
  }, [p]);
}
