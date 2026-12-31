import { Component, Suspense, lazy, useCallback, useEffect, useState, type ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import { useScrollProgress, useMirrorProgressToGlobal } from "../hooks/useScrollProgress";
import { usePrefersReducedMotion } from "../hooks/useReducedMotion";
import { TOTAL_SCROLL_VH } from "../lib/timeline";
import { Overlay } from "./Overlay";

// Lazy-load the entire R3F/Three subtree (including <Canvas>) so zero WebGL,
// ResizeObserver, or Three.js code is imported or executed during SSR.
const Scene3D = lazy(() => import("./three/Scene3D").then((m) => ({ default: m.Scene3D })));

function SceneFallback({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-background px-6 text-center">
      <div className="max-w-sm rounded-2xl border border-foreground/15 bg-background/80 p-6 backdrop-blur-xl">
        <div className="font-mono text-[10px] uppercase tracking-[0.4em] text-cyan-300">
          3D Viewport Unavailable
        </div>
        <p className="mt-3 text-sm text-foreground/75">
          {message ??
            "WebGL could not initialize on this device. You can still scroll through the full story overlay."}
        </p>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 rounded-lg border border-foreground/20 bg-foreground/10 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.3em] text-foreground transition hover:bg-foreground/15"
          >
            Retry 3D View
          </button>
        ) : null}
      </div>
    </div>
  );
}

interface BoundaryProps {
  children: ReactNode;
  onResetKey: number;
  onRetry: () => void;
}

interface BoundaryState {
  hasError: boolean;
}

class WebGLErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: BoundaryProps) {
    if (prevProps.onResetKey !== this.props.onResetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(error: unknown) {
    console.error("WebGL scene error:", error);
  }

  render() {
    if (this.state.hasError) {
      return <SceneFallback onRetry={this.props.onRetry} />;
    }
    return this.props.children;
  }
}

function SceneLoader({ visible }: { visible: boolean }) {
  return (
    <div
      aria-hidden={!visible}
      className={
        "pointer-events-none absolute inset-0 flex items-center justify-center bg-background transition-opacity duration-700 " +
        (visible ? "opacity-100" : "opacity-0")
      }
    >
      <div className="flex flex-col items-center gap-3">
        <div className="h-7 w-7 animate-spin rounded-full border border-foreground/15 border-t-cyan-300/80" />
        <span className="font-mono text-[10px] uppercase tracking-[0.4em] text-foreground/45">
          Initializing Twin
        </span>
      </div>
    </div>
  );
}

export function Experience() {
  const [mounted, setMounted] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => setMounted(true), []);

  const reducedMotion = usePrefersReducedMotion();
  const { progress } = useScrollProgress();
  useMirrorProgressToGlobal(progress);

  const handleReady = useCallback(() => setSceneReady(true), []);
  const handleContextLost = useCallback((lost: boolean) => setContextLost(lost), []);
  const handleRetry = useCallback(() => {
    setSceneReady(false);
    setContextLost(false);
    setRetryKey((k) => k + 1);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen overflow-x-clip bg-background text-foreground">
        {/* Tall invisible spacer drives window scroll → scrollYProgress */}
        <div style={{ height: `${TOTAL_SCROLL_VH}vh` }} aria-hidden />

        {/* Fixed cinematic canvas */}
        <div className="fixed inset-0 z-0 bg-background">
          {mounted ? (
            <WebGLErrorBoundary onResetKey={retryKey} onRetry={handleRetry}>
              <Suspense fallback={null}>
                <div
                  className={
                    "absolute inset-0 transition-opacity duration-700 " +
                    (sceneReady && !contextLost ? "opacity-100" : "opacity-0")
                  }
                >
                  <Scene3D
                    key={retryKey}
                    reducedMotion={reducedMotion}
                    onReady={handleReady}
                    onContextLost={handleContextLost}
                  />
                </div>
              </Suspense>
            </WebGLErrorBoundary>
          ) : null}

          <SceneLoader visible={!sceneReady && !contextLost} />

          {contextLost ? (
            <SceneFallback
              message="The graphics context was interrupted. Waiting for recovery, or retry manually."
              onRetry={handleRetry}
            />
          ) : null}
        </div>

        {/* Fixed HTML overlay */}
        <Overlay progress={progress} />

        {/* Accessible fallback for SEO / no-JS */}
        <div className="sr-only">
          <h1>Digital Twin — every space, alive.</h1>
          <p>
            A cinematic scroll experience introducing Digital Twin: scan any building with
            your phone, generate a live 3D twin, and ask it questions in natural language.
          </p>
        </div>
      </div>
    </MotionConfig>
  );
}
