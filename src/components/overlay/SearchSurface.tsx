import { useEffect, useState } from "react";
import { motion, useTransform, type MotionValue } from "framer-motion";
import { clamp } from "../../lib/easings";

interface Props {
  progress: MotionValue<number>;
  /** [start, end] scroll range over which the query types out */
  range: [number, number];
  /** True once scroll has moved past queryType into scrollBridge */
  afterTyping: boolean;
}

const FULL_QUERY = "Find the person in the red jacket, floor 2, last hour.";

/**
 * Scroll-synced AI search surface — framed glass, hairline stroke, soft outer
 * glow, animated caret, and responsive layout. Typing is driven deterministically
 * by scroll progress so scrubbing backwards/forwards stays perfectly accurate.
 */
export function SearchSurface({ progress, range, afterTyping }: Props) {
  const local = useTransform(progress, (v) =>
    clamp((v - range[0]) / Math.max(0.0001, range[1] - range[0]), 0, 1),
  );

  const [charCount, setCharCount] = useState(0);

  useEffect(() => {
    const sync = (v: number) => {
      if (afterTyping) {
        setCharCount(FULL_QUERY.length);
        return;
      }
      setCharCount(Math.round(v * FULL_QUERY.length));
    };
    sync(local.get());
    return local.on("change", sync);
  }, [local, afterTyping]);

  const typedText = afterTyping ? FULL_QUERY : FULL_QUERY.slice(0, charCount);
  const showPlaceholder = typedText.length === 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -14, scale: 0.98 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="pointer-events-auto absolute left-1/2 top-[46%] w-[92vw] max-w-3xl -translate-x-1/2 -translate-y-1/2 sm:top-1/2"
    >
      <div
        className="absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-cyan-400/10 via-transparent to-fuchsia-400/10 blur-2xl sm:-inset-8"
        aria-hidden
      />

      <div className="relative overflow-hidden rounded-2xl border border-foreground/15 bg-[#060a14]/88 shadow-[0_30px_120px_-30px_rgba(120,200,255,0.28)] backdrop-blur-2xl">
        {/* header row */}
        <div className="flex items-center justify-between gap-2 border-b border-foreground/10 px-4 py-2.5 sm:px-5 sm:py-3">
          <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.28em] text-foreground/50 sm:text-[10px] sm:tracking-[0.4em]">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(122,217,255,0.8)]" />
            Digital Twin · AI Console
          </div>
          <div className="hidden items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.4em] text-foreground/40 sm:flex">
            <kbd className="rounded border border-foreground/15 bg-foreground/5 px-1.5 py-0.5">
              ⌘
            </kbd>
            <kbd className="rounded border border-foreground/15 bg-foreground/5 px-1.5 py-0.5">
              K
            </kbd>
          </div>
        </div>

        {/* input row */}
        <div className="flex items-center gap-3 px-4 py-4 sm:gap-4 sm:px-6 sm:py-6">
          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-foreground/15 bg-foreground/5 sm:h-9 sm:w-9">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
              className="absolute inset-0.5 rounded-full border border-cyan-400/40 border-t-cyan-400"
            />
            <span className="font-mono text-[9px] font-bold text-cyan-300 sm:text-[10px]">
              AI
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="font-mono text-[9px] uppercase tracking-[0.25em] text-foreground/40 sm:text-[10px] sm:tracking-[0.3em]">
              Ask the twin
            </div>
            <div className="mt-1 flex items-center font-mono text-sm text-foreground sm:text-base md:text-lg">
              <span className="min-h-[1.5em] break-words">
                {showPlaceholder ? (
                  <span className="text-foreground/45">Find the person in the red jacket…</span>
                ) : (
                  typedText
                )}
              </span>
              <motion.span
                animate={{ opacity: [1, 0, 1] }}
                transition={{ duration: 1, repeat: Infinity }}
                className="ml-1 inline-block h-4 w-[2px] shrink-0 bg-cyan-300 sm:h-5"
              />
            </div>
          </div>

          <button
            type="button"
            className="pointer-events-auto shrink-0 rounded-lg bg-foreground px-3 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-background transition hover:bg-foreground/90 sm:px-4 sm:text-[11px] sm:tracking-[0.3em]"
          >
            Send →
          </button>
        </div>

        {/* footer helpers */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-foreground/10 px-4 py-2 font-mono text-[9px] uppercase tracking-[0.2em] text-foreground/40 sm:px-5 sm:text-[10px] sm:tracking-[0.3em]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>Grounded on live twin</span>
            <span className="hidden h-3 w-px bg-foreground/15 sm:inline-block" />
            <span>Multi-camera Re-ID</span>
          </div>
          <span>Enterprise · SOC 2</span>
        </div>
      </div>
    </motion.div>
  );
}
