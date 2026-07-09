import { motion } from "framer-motion";
import { useEffect, useState } from "react";

interface Props {
  typing: boolean;
}

/**
 * Premium AI search surface — framed glass, hairline stroke, soft outer glow,
 * left AI mark, prompt label, animated caret, ⌘K chip, submit affordance.
 */
export function SearchSurface({ typing }: Props) {
  const [text, setText] = useState("");
  const full = "Find the person in the red jacket, floor 2, last hour.";
  useEffect(() => {
    if (!typing) { setText(""); return; }
    let i = 0;
    const int = setInterval(() => {
      i++;
      setText(full.slice(0, i));
      if (i >= full.length) clearInterval(int);
    }, 32);
    return () => clearInterval(int);
  }, [typing]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 32, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className="pointer-events-auto absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[92vw] max-w-3xl"
    >
      {/* outer glow */}
      <div className="absolute -inset-8 rounded-[2rem] bg-gradient-to-br from-cyan-400/10 via-transparent to-fuchsia-400/10 blur-2xl" aria-hidden />

      <div className="relative rounded-2xl border border-foreground/15 bg-background/50 shadow-[0_30px_120px_-30px_rgba(120,200,255,0.35)] backdrop-blur-2xl">
        {/* header row */}
        <div className="flex items-center justify-between border-b border-foreground/10 px-5 py-3">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.4em] text-foreground/50">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(122,217,255,0.8)]" />
            Digital Twin · AI Console
          </div>
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.4em] text-foreground/40">
            <kbd className="rounded border border-foreground/15 bg-foreground/5 px-1.5 py-0.5">⌘</kbd>
            <kbd className="rounded border border-foreground/15 bg-foreground/5 px-1.5 py-0.5">K</kbd>
          </div>
        </div>

        {/* input row */}
        <div className="flex items-center gap-4 px-6 py-6">
          {/* AI mark */}
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-foreground/15 bg-foreground/5">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
              className="absolute inset-0.5 rounded-full border border-cyan-400/40 border-t-cyan-400"
            />
            <span className="font-mono text-[10px] font-bold text-cyan-300">AI</span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-foreground/40">
              Ask the twin
            </div>
            <div className="mt-1 flex items-center font-mono text-base md:text-lg text-foreground">
              <span className="min-h-[1.5em] truncate">
                {text || (typing ? "" : "Find the person in the red jacket…")}
              </span>
              <motion.span
                animate={{ opacity: [1, 0, 1] }}
                transition={{ duration: 1, repeat: Infinity }}
                className="ml-1 inline-block h-5 w-[2px] bg-cyan-300"
              />
            </div>
          </div>

          {/* submit */}
          <button className="pointer-events-auto shrink-0 rounded-lg bg-foreground px-4 py-2 font-mono text-[11px] uppercase tracking-[0.3em] text-background transition hover:bg-foreground/90">
            Send →
          </button>
        </div>

        {/* footer helpers */}
        <div className="flex items-center justify-between border-t border-foreground/10 px-5 py-2 font-mono text-[10px] uppercase tracking-[0.3em] text-foreground/40">
          <div className="flex items-center gap-3">
            <span>Grounded on live twin</span>
            <span className="h-3 w-px bg-foreground/15" />
            <span>Multi-camera Re-ID</span>
          </div>
          <span>Enterprise · SOC 2</span>
        </div>
      </div>
    </motion.div>
  );
}
