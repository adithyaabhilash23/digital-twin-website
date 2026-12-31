import { useEffect, useState } from "react";
import { AnimatePresence, motion, useTransform, type MotionValue } from "framer-motion";
import { ACTS, BEATS, findAct, findBeat, getBeat } from "../lib/timeline";
import { SearchSurface } from "./overlay/SearchSurface";
import { ReasoningPipeline } from "./overlay/ReasoningPipeline";
import { ReidBoard } from "./overlay/ReidBoard";
import { ResultPanel } from "./overlay/ResultPanel";

interface Props {
  progress: MotionValue<number>;
}

const SEARCH_RANGE: [number, number] = [
  getBeat("queryType").start,
  getBeat("queryType").end,
];
const PIPELINE_RANGE: [number, number] = [
  getBeat("aiReason").start,
  getBeat("nnActivate").end,
];

/**
 * HTML overlay layer — captions, act markers, search UI, reasoning pipeline,
 * re-identification board, and results card. Driven by the same clamped
 * MotionValue that drives the 3D scene.
 */
export function Overlay({ progress }: Props) {
  const [beatId, setBeatId] = useState(BEATS[0].id);
  const [actId, setActId] = useState(ACTS[0].id);

  // Single subscription for the lifetime of the overlay (no tear-down on beat change).
  useEffect(() => {
    const sync = (v: number) => {
      const nextBeat = findBeat(v).id;
      const nextAct = findAct(v).id;
      setBeatId((prev) => (prev === nextBeat ? prev : nextBeat));
      setActId((prev) => (prev === nextAct ? prev : nextAct));
    };
    sync(progress.get());
    return progress.on("change", sync);
  }, [progress]);

  const currentBeat = getBeat(beatId);
  const currentAct = ACTS.find((a) => a.id === actId)!;

  // Smooth letterbox fade during Act I (arrival, anamorphic feel).
  const letterbox = useTransform(progress, [0, ACTS[0].end * 0.85, ACTS[0].end], [1, 1, 0]);

  const beatIndex = BEATS.findIndex((b) => b.id === currentBeat.id);
  const hasCenterCard =
    beatId === "searchBar" ||
    beatId === "queryType" ||
    beatId === "scrollBridge" ||
    beatId === "aiReason" ||
    beatId === "nnActivate" ||
    beatId === "reid" ||
    beatId === "resultsUI";

  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
      {/* Anamorphic letterbox — clamps gracefully on short viewports */}
      <motion.div
        style={{ opacity: letterbox }}
        className="absolute inset-x-0 top-0 h-[clamp(24px,6vh,68px)] bg-black"
      />
      <motion.div
        style={{ opacity: letterbox }}
        className="absolute inset-x-0 bottom-0 h-[clamp(24px,6vh,68px)] bg-black"
      />

      {/* Bottom edge scrim — keeps beat caption and scroll hint crisp over dense particles or scan beam */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[145px] bg-gradient-to-t from-black/85 via-black/45 to-transparent"
      />

      {/* Top-left: act marker */}
      <div className="absolute left-4 top-4 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-foreground/70 sm:left-6 sm:top-6 sm:gap-3 sm:text-xs sm:tracking-[0.3em] md:left-10 md:top-10">
        <span className="tabular-nums">Act {currentAct.index} / 5</span>
        <span className="h-px w-5 bg-foreground/30 sm:w-8" />
        <span>{currentAct.title}</span>
      </div>

      {/* Top-right: brand */}
      <div className="absolute right-4 top-4 font-mono text-[10px] uppercase tracking-[0.22em] text-foreground/60 sm:right-6 sm:top-6 sm:text-xs sm:tracking-[0.3em] md:right-10 md:top-10">
        Digital Twin
      </div>

      {/* Bottom-left: beat caption (crossfades cleanly with AnimatePresence) */}
      <div
        className={
          "absolute left-4 right-16 z-10 max-w-lg sm:left-6 sm:right-auto md:left-10 transition-[bottom] duration-200 " +
          (hasCenterCard ? "bottom-5 sm:bottom-8 md:bottom-12" : "bottom-14 sm:bottom-16 md:bottom-24")
        }
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={currentBeat.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="font-mono text-[9px] uppercase tracking-[0.32em] text-foreground/75 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] sm:text-[10px] sm:tracking-[0.4em]">
              Beat {beatIndex + 1} · {currentBeat.label}
            </div>
            <div
              className={
                "mt-1.5 font-light leading-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)] sm:mt-2 " +
                (hasCenterCard ? "text-base sm:text-xl md:text-2xl" : "text-xl sm:text-2xl md:text-4xl")
              }
            >
              {currentBeat.caption}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom-right: scroll indicator */}
      <ScrollHint progress={progress} />

      {/* Beat-specific composited UI */}
      <BeatUI beatId={currentBeat.id} progress={progress} />

      {/* Progress bar (thin, GPU-composited) */}
      <ProgressBar progress={progress} />
    </div>
  );
}

function ScrollHint({ progress }: { progress: MotionValue<number> }) {
  const opacity = useTransform(progress, [0, 0.025, 0.04], [1, 1, 0]);
  return (
    <motion.div
      style={{ opacity }}
      className="absolute bottom-6 right-5 z-10 flex flex-col items-center gap-2 font-mono text-[9px] uppercase tracking-[0.35em] text-foreground/65 drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)] sm:bottom-8 sm:right-8 sm:text-[10px] sm:tracking-[0.4em] md:bottom-10 md:right-10"
    >
      <span>Scroll</span>
      <motion.div
        animate={{ y: [0, 6, 0] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
        className="h-5 w-px bg-foreground/55 sm:h-6"
      />
    </motion.div>
  );
}

function ProgressBar({ progress }: { progress: MotionValue<number> }) {
  return (
    <div className="absolute inset-x-0 top-0 h-px bg-foreground/10">
      <motion.div
        style={{ scaleX: progress, transformOrigin: "0% 50%" }}
        className="h-full bg-gradient-to-r from-cyan-400 via-fuchsia-400 to-amber-300"
      />
    </div>
  );
}

/** Per-beat HTML choreography wrapped in AnimatePresence so exits run cleanly. */
function BeatUI({ beatId, progress }: { beatId: string; progress: MotionValue<number> }) {
  const activeCard =
    beatId === "searchBar" || beatId === "queryType" || beatId === "scrollBridge"
      ? "search"
      : beatId === "aiReason" || beatId === "nnActivate"
        ? "pipeline"
        : beatId === "reid"
          ? "reid"
          : beatId === "resultsUI"
            ? "result"
            : null;

  return (
    <div className="pointer-events-none absolute inset-0">
      <AnimatePresence mode="wait">
        {activeCard === "search" ? (
          <SearchSurface
            key="search"
            progress={progress}
            range={SEARCH_RANGE}
            afterTyping={beatId === "scrollBridge"}
          />
        ) : activeCard === "pipeline" ? (
          <ReasoningPipeline key="pipeline" progress={progress} range={PIPELINE_RANGE} />
        ) : activeCard === "reid" ? (
          <ReidBoard key="reid" />
        ) : activeCard === "result" ? (
          <ResultPanel key="result" />
        ) : null}
      </AnimatePresence>
    </div>
  );
}
