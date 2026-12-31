import { useEffect, useState } from "react";
import { motion, useTransform, type MotionValue } from "framer-motion";
import { clamp } from "../../lib/easings";

interface Props {
  /** overall progress 0..1, drives the active stage */
  progress: MotionValue<number>;
  /** [start, end] range in global scroll mapped to this pipeline */
  range: [number, number];
}

const STAGES = [
  { id: "nl",   label: "Natural Language", short: "Query",   hint: '"red jacket, floor 2, last hour"' },
  { id: "und",  label: "Understanding",    short: "Parse",   hint: "Extract: subject · attribute · place · time" },
  { id: "srch", label: "Searching",        short: "Search",  hint: "Embed → nearest neighbors across cameras" },
  { id: "reid", label: "Re-Identification", short: "Re-ID",  hint: "Match identity across viewpoints" },
  { id: "res",  label: "Target Found",     short: "Found",   hint: "Cam 03 · Floor 2 · 14:23:07" },
];

/** Five distinct stages of AI reasoning with GPU-composited scaleX progress connector. */
export function ReasoningPipeline({ progress, range }: Props) {
  const local = useTransform(progress, (v) =>
    clamp((v - range[0]) / Math.max(0.0001, range[1] - range[0]), 0, 1),
  );
  const [active, setActive] = useState(0);

  useEffect(() => {
    const sync = (v: number) => {
      setActive(Math.min(STAGES.length - 1, Math.floor(v * STAGES.length)));
    };
    sync(local.get());
    return local.on("change", sync);
  }, [local]);

  const ratio = active / (STAGES.length - 1);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -14, scale: 0.98 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="absolute left-1/2 top-[46%] w-[92vw] max-w-4xl -translate-x-1/2 -translate-y-1/2 sm:top-1/2"
    >
      <div className="rounded-2xl border border-foreground/15 bg-[#060a14]/88 p-4 shadow-[0_30px_120px_-30px_rgba(120,200,255,0.28)] backdrop-blur-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.28em] text-foreground/50 sm:mb-5 sm:text-[10px] sm:tracking-[0.4em]">
          <span>Reasoning Pipeline</span>
          <span className="tabular-nums">
            {String(active + 1).padStart(2, "0")} / {STAGES.length}
          </span>
        </div>

        {/* stepper */}
        <div className="relative grid grid-cols-5 gap-1 sm:gap-2">
          {/* base connector spanning centers of columns 1 and 5 */}
          <div className="pointer-events-none absolute left-[10%] right-[10%] top-3.5 h-px bg-foreground/15 sm:top-4" />
          {/* GPU-composited progress connector using scaleX */}
          <motion.div
            className="pointer-events-none absolute left-[10%] right-[10%] top-3.5 h-px bg-gradient-to-r from-cyan-400 to-fuchsia-400 sm:top-4"
            style={{ transformOrigin: "left center" }}
            initial={false}
            animate={{ scaleX: ratio }}
            transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
          />
          {STAGES.map((s, i) => {
            const state = i < active ? "done" : i === active ? "active" : "todo";
            return (
              <div key={s.id} className="relative flex flex-col items-center text-center">
                <motion.div
                  animate={{ scale: state === "active" ? 1.12 : 1 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className={
                    "relative z-10 flex h-7 w-7 items-center justify-center rounded-full border font-mono text-[9px] sm:h-8 sm:w-8 sm:text-[10px] " +
                    (state === "done"
                      ? "border-cyan-400 bg-cyan-400 text-background"
                      : state === "active"
                        ? "border-fuchsia-400 bg-background text-fuchsia-300 shadow-[0_0_20px_rgba(232,121,249,0.6)]"
                        : "border-foreground/20 bg-background text-foreground/40")
                  }
                >
                  {state === "done" ? "✓" : String(i + 1).padStart(2, "0")}
                </motion.div>
                <div
                  className={
                    "mt-2.5 font-mono text-[8px] uppercase leading-tight tracking-[0.08em] sm:mt-3 sm:text-[10px] sm:tracking-[0.22em] " +
                    (state === "todo" ? "text-foreground/40" : "text-foreground/85")
                  }
                >
                  <span className="hidden sm:inline">{s.label}</span>
                  <span className="sm:hidden">{s.short}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* active stage detail card */}
        <motion.div
          key={STAGES[active].id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          className="mt-5 rounded-lg border border-foreground/10 bg-foreground/5 px-3.5 py-2.5 sm:mt-6 sm:px-4 sm:py-3"
        >
          <div className="font-mono text-[9px] uppercase tracking-[0.25em] text-cyan-300 sm:text-[10px] sm:tracking-[0.3em]">
            {STAGES[active].label}
          </div>
          <div className="mt-1 font-mono text-xs text-foreground/90 sm:text-sm">
            {STAGES[active].hint}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
