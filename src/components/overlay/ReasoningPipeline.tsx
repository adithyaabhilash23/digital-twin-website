import { motion, useTransform, type MotionValue } from "framer-motion";
import { useEffect, useState } from "react";

interface Props {
  /** overall pipeline progress 0..1, drives the active stage */
  progress: MotionValue<number>;
  /** [start,end] range in global scroll that maps to this pipeline */
  range: [number, number];
}

const STAGES = [
  { id: "nl",   label: "Natural Language", hint: "\"red jacket, floor 2, last hour\"" },
  { id: "und",  label: "Understanding",    hint: "Extract: subject · attribute · place · time" },
  { id: "srch", label: "Searching",        hint: "Embed → nearest neighbors across cameras" },
  { id: "reid", label: "Re-Identification", hint: "Match identity across viewpoints" },
  { id: "res",  label: "Target Found",     hint: "Cam 03 · Floor 2 · 14:23:07" },
];

/** Five distinct stages of AI reasoning, active stage clearly indicated. */
export function ReasoningPipeline({ progress, range }: Props) {
  const local = useTransform(progress, (v) =>
    Math.max(0, Math.min(1, (v - range[0]) / (range[1] - range[0])))
  );
  const [active, setActive] = useState(0);
  useEffect(() => local.on("change", (v) => {
    setActive(Math.min(STAGES.length - 1, Math.floor(v * STAGES.length)));
  }), [local]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6 }}
      className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[94vw] max-w-4xl"
    >
      <div className="rounded-2xl border border-foreground/15 bg-background/50 p-6 backdrop-blur-2xl shadow-[0_30px_120px_-30px_rgba(120,200,255,0.35)]">
        <div className="mb-5 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.4em] text-foreground/50">
          <span>Reasoning Pipeline</span>
          <span>{String(active + 1).padStart(2, "0")} / {STAGES.length}</span>
        </div>

        {/* stepper */}
        <div className="relative grid grid-cols-5 gap-2">
          {/* base connector */}
          <div className="pointer-events-none absolute left-4 right-4 top-4 h-px bg-foreground/15" />
          {/* progress connector */}
          <motion.div
            className="pointer-events-none absolute left-4 top-4 h-px bg-gradient-to-r from-cyan-400 to-fuchsia-400"
            style={{
              width: `calc(${(active / (STAGES.length - 1)) * 100}% - 0px)`,
              maxWidth: "calc(100% - 32px)",
            }}
            transition={{ duration: 0.4 }}
          />
          {STAGES.map((s, i) => {
            const state = i < active ? "done" : i === active ? "active" : "todo";
            return (
              <div key={s.id} className="relative flex flex-col items-center text-center">
                <motion.div
                  animate={{
                    scale: state === "active" ? 1.15 : 1,
                  }}
                  transition={{ duration: 0.35 }}
                  className={
                    "relative z-10 flex h-8 w-8 items-center justify-center rounded-full border font-mono text-[10px] " +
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
                    "mt-3 font-mono text-[10px] uppercase tracking-[0.25em] " +
                    (state === "todo" ? "text-foreground/40" : "text-foreground/80")
                  }
                >
                  {s.label}
                </div>
              </div>
            );
          })}
        </div>

        {/* active stage detail card */}
        <motion.div
          key={STAGES[active].id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="mt-6 rounded-lg border border-foreground/10 bg-foreground/5 px-4 py-3"
        >
          <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-cyan-300">
            {STAGES[active].label}
          </div>
          <div className="mt-1 font-mono text-sm text-foreground/90">
            {STAGES[active].hint}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
