import { motion, useTransform, type MotionValue } from "framer-motion";
import { ACTS, BEATS, findAct, findBeat } from "../lib/timeline";
import { useEffect, useState } from "react";
import { globalProgress } from "../hooks/useScrollProgress";
import { SearchSurface } from "./overlay/SearchSurface";
import { ReasoningPipeline } from "./overlay/ReasoningPipeline";
import { ReidBoard } from "./overlay/ReidBoard";
import { ResultPanel } from "./overlay/ResultPanel";

interface Props {
  progress: MotionValue<number>;
}

/**
 * HTML overlay layer — captions, act markers, search UI, results card.
 * All driven by the same MotionValue that drives the 3D layer.
 */
export function Overlay({ progress }: Props) {
  const [beatId, setBeatId] = useState(BEATS[0].id);
  const [actId, setActId] = useState(ACTS[0].id);

  useEffect(() => {
    return progress.on("change", (v) => {
      const b = findBeat(v);
      const a = findAct(v);
      if (b.id !== beatId) setBeatId(b.id);
      if (a.id !== actId) setActId(a.id);
    });
  }, [progress, beatId, actId]);

  const currentBeat = BEATS.find((b) => b.id === beatId)!;
  const currentAct = ACTS.find((a) => a.id === actId)!;

  // Letterbox opacity — only during Act I (arrival, anamorphic feel).
  const letterbox = useTransform(progress, (v) => (v < ACTS[0].end ? 1 : 0));

  return (
    <div className="pointer-events-none fixed inset-0 z-20">
      {/* Anamorphic letterbox */}
      <motion.div
        style={{ opacity: letterbox }}
        className="absolute inset-x-0 top-0 h-[8vh] bg-black"
      />
      <motion.div
        style={{ opacity: letterbox }}
        className="absolute inset-x-0 bottom-0 h-[8vh] bg-black"
      />

      {/* Top-left: act marker */}
      <div className="absolute left-6 top-6 md:left-10 md:top-10 flex items-center gap-3 font-mono text-xs uppercase tracking-[0.3em] text-foreground/70">
        <span className="tabular-nums">Act {currentAct.index} / 5</span>
        <span className="h-px w-8 bg-foreground/30" />
        <span>{currentAct.title}</span>
      </div>

      {/* Top-right: brand */}
      <div className="absolute right-6 top-6 md:right-10 md:top-10 font-mono text-xs uppercase tracking-[0.3em] text-foreground/60">
        Digital Twin
      </div>

      {/* Bottom-left: beat caption (crossfades between beats) */}
      <div className="absolute bottom-16 left-6 md:bottom-24 md:left-10 max-w-lg">
        <motion.div
          key={currentBeat.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="font-mono text-[10px] uppercase tracking-[0.4em] text-foreground/50">
            Beat {BEATS.indexOf(currentBeat) + 1} · {currentBeat.label}
          </div>
          <div className="mt-2 text-2xl md:text-4xl font-light leading-tight text-foreground">
            {currentBeat.caption}
          </div>
        </motion.div>
      </div>

      {/* Bottom-right: scroll indicator */}
      <ScrollHint progress={progress} />

      {/* Beat-specific composited UI */}
      <BeatUI beatId={currentBeat.id} progress={progress} />

      {/* Progress bar (thin, minimal) */}
      <ProgressBar progress={progress} />
    </div>
  );
}

function ScrollHint({ progress }: { progress: MotionValue<number> }) {
  const opacity = useTransform(progress, (v) => (v < 0.03 ? 1 : 0));
  return (
    <motion.div
      style={{ opacity }}
      className="absolute bottom-8 right-8 md:bottom-10 md:right-10 flex flex-col items-center gap-2 font-mono text-[10px] uppercase tracking-[0.4em] text-foreground/50"
    >
      <span>Scroll</span>
      <motion.div
        animate={{ y: [0, 6, 0] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
        className="h-6 w-px bg-foreground/40"
      />
    </motion.div>
  );
}

function ProgressBar({ progress }: { progress: MotionValue<number> }) {
  const scaleX = useTransform(progress, (v) => v);
  return (
    <div className="absolute inset-x-0 top-0 h-px bg-foreground/10">
      <motion.div
        style={{ scaleX, transformOrigin: "0% 50%" }}
        className="h-full bg-gradient-to-r from-cyan-400 via-fuchsia-400 to-amber-300"
      />
    </div>
  );
}

/** Per-beat HTML choreography. Uses the upgraded overlay components. */
function BeatUI({ beatId, progress }: { beatId: string; progress: MotionValue<number> }) {
  // Reasoning pipeline spans aiReason + nnActivate beats
  const aiReason = BEATS.find((b) => b.id === "aiReason")!;
  const nnActivate = BEATS.find((b) => b.id === "nnActivate")!;
  const pipelineRange: [number, number] = [aiReason.start, nnActivate.end];

  return (
    <div className="pointer-events-none absolute inset-0">
      {beatId === "searchBar" || beatId === "queryType" || beatId === "scrollBridge" ? (
        <SearchSurface typing={beatId !== "searchBar"} />
      ) : null}
      {beatId === "aiReason" || beatId === "nnActivate" ? (
        <ReasoningPipeline progress={progress} range={pipelineRange} />
      ) : null}
      {beatId === "reid" ? <ReidBoard /> : null}
      {beatId === "resultsUI" ? <ResultPanel /> : null}
    </div>
  );
}

// keep globalProgress import referenced for tree-shakers
void globalProgress;

