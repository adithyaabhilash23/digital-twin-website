import { motion } from "framer-motion";

/**
 * Premium result panel. Clear hierarchy: headline → key facts → trajectory sparkline.
 */
export function ResultPanel() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      className="pointer-events-auto absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[94vw] max-w-lg"
    >
      <div className="absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-emerald-400/10 via-transparent to-cyan-400/10 blur-2xl" aria-hidden />

      <div className="relative rounded-2xl border border-foreground/15 bg-background/60 p-6 shadow-[0_30px_120px_-30px_rgba(62,224,137,0.35)] backdrop-blur-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.4em] text-emerald-300">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(62,224,137,0.9)]" />
            Person Found
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.4em] text-foreground/40">
            Query · 0.42s
          </span>
        </div>

        <div className="mt-3 text-3xl font-light leading-tight text-foreground">
          Red jacket · Male · adult
        </div>
        <div className="mt-1 font-mono text-xs uppercase tracking-[0.3em] text-foreground/60">
          Floor 2 · East corridor
        </div>

        {/* key stats */}
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Row label="Location"  value="Floor 2 · East" />
          <Row label="Camera"    value="CAM 03" />
          <Row label="Timestamp" value="14:23:07" />
          <Row label="Confidence" value="97%" tone="pos" />
        </div>

        {/* trajectory */}
        <div className="mt-5 rounded-lg border border-foreground/10 bg-foreground/5 p-3">
          <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.3em] text-foreground/50">
            <span>Trajectory · last hour</span>
            <span>4 cameras</span>
          </div>
          <svg viewBox="0 0 200 40" className="h-10 w-full">
            <defs>
              <linearGradient id="trajGrad" x1="0" x2="1">
                <stop offset="0" stopColor="#7ad9ff" />
                <stop offset="1" stopColor="#3ee089" />
              </linearGradient>
            </defs>
            <motion.polyline
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.4, delay: 0.3 }}
              points="0,28 30,22 60,30 90,16 120,20 150,10 180,14 200,8"
              fill="none"
              stroke="url(#trajGrad)"
              strokeWidth="1.5"
            />
            {[0, 60, 120, 200].map((x, i) => (
              <circle key={i} cx={x} cy={[28, 30, 20, 8][i]} r="2" fill="#3ee089" />
            ))}
          </svg>
        </div>

        <button className="pointer-events-auto mt-5 w-full rounded-lg bg-foreground px-4 py-3 font-mono text-[11px] uppercase tracking-[0.3em] text-background transition hover:bg-foreground/90">
          Request enterprise access →
        </button>
      </div>
    </motion.div>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: "pos" }) {
  return (
    <div className="rounded-md border border-foreground/10 bg-foreground/5 px-3 py-2">
      <div className="font-mono text-[9px] uppercase tracking-widest text-foreground/50">{label}</div>
      <div className={"mt-0.5 text-sm " + (tone === "pos" ? "text-emerald-300" : "text-foreground")}>
        {value}
      </div>
    </div>
  );
}
