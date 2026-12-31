import { motion } from "framer-motion";

const TRAJECTORY_POINTS = "0,28 30,22 60,30 90,16 120,20 150,10 180,14 200,8";
const CHECKPOINTS: Array<{ x: number; y: number }> = [
  { x: 0, y: 28 },
  { x: 60, y: 30 },
  { x: 120, y: 20 },
  { x: 200, y: 8 },
];

/**
 * Result panel. Clear hierarchy: status → headline → key facts → trajectory
 * sparkline with crisp glow and endpoint lock pulse → CTA.
 */
export function ResultPanel() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -14, scale: 0.98 }}
      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
      className="pointer-events-auto absolute left-1/2 top-[46%] w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 sm:top-1/2"
    >
      <div
        className="absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-emerald-400/12 via-transparent to-cyan-400/12 blur-2xl"
        aria-hidden
      />

      <div className="relative rounded-2xl border border-foreground/15 bg-[#060a14]/90 p-4 shadow-[0_30px_120px_-30px_rgba(62,224,137,0.28)] backdrop-blur-2xl sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.3em] text-emerald-300 sm:text-[10px] sm:tracking-[0.4em]">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(62,224,137,0.9)]" />
            Person Found
          </div>
          <span className="font-mono text-[9px] uppercase tracking-[0.3em] text-foreground/45 sm:text-[10px] sm:tracking-[0.4em]">
            Query · 0.42s
          </span>
        </div>

        <div className="mt-2.5 text-2xl font-light leading-tight text-foreground sm:mt-3 sm:text-3xl">
          Red jacket · Male · adult
        </div>
        <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.25em] text-foreground/60 sm:text-xs sm:tracking-[0.3em]">
          Floor 2 · East corridor
        </div>

        {/* key stats */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:mt-5">
          <Row label="Location" value="Floor 2 · East" />
          <Row label="Camera" value="CAM 03" />
          <Row label="Timestamp" value="14:23:07" />
          <Row label="Confidence" value="97%" tone="pos" />
        </div>

        {/* trajectory sparkline */}
        <div className="mt-4 rounded-lg border border-foreground/10 bg-foreground/5 p-3 sm:mt-5">
          <div className="mb-2 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.24em] text-foreground/50 sm:text-[10px] sm:tracking-[0.3em]">
            <span>Trajectory · last hour</span>
            <span>4 cameras</span>
          </div>
          <svg
            viewBox="-4 0 212 40"
            className="h-10 w-full overflow-visible"
            role="img"
            aria-label="Subject trajectory across four cameras over the last hour"
          >
            <defs>
              <linearGradient id="resultTrajGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#7ad9ff" />
                <stop offset="100%" stopColor="#3ee089" />
              </linearGradient>
              <filter id="resultTrajGlow" x="-10%" y="-40%" width="120%" height="180%">
                <feGaussianBlur stdDeviation="1.8" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <motion.polyline
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.9, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              points={TRAJECTORY_POINTS}
              fill="none"
              stroke="url(#resultTrajGrad)"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              filter="url(#resultTrajGlow)"
            />
            {CHECKPOINTS.map((pt, i) => {
              const isLast = i === CHECKPOINTS.length - 1;
              return (
                <g key={i}>
                  {isLast ? (
                    <motion.circle
                      cx={pt.x}
                      cy={pt.y}
                      fill="none"
                      stroke="#3ee089"
                      strokeWidth="1"
                      initial={{ opacity: 0, r: 3 }}
                      animate={{ opacity: [0, 0.8, 0], r: [3, 8, 10] }}
                      transition={{
                        delay: 0.85,
                        duration: 1.8,
                        repeat: Infinity,
                        ease: "easeOut",
                      }}
                    />
                  ) : null}
                  <motion.circle
                    cx={pt.x}
                    cy={pt.y}
                    fill="#3ee089"
                    initial={{ opacity: 0, r: 0.5 }}
                    animate={{ opacity: 1, r: isLast ? 3 : 2.1 }}
                    transition={{
                      delay: 0.08 + i * 0.2,
                      duration: 0.28,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                  />
                </g>
              );
            })}
          </svg>
        </div>

        <button
          type="button"
          className="pointer-events-auto mt-4 w-full rounded-lg bg-foreground px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.25em] text-background transition hover:bg-foreground/90 sm:mt-5 sm:py-3 sm:text-[11px] sm:tracking-[0.3em]"
        >
          Request enterprise access →
        </button>
      </div>
    </motion.div>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: "pos" }) {
  return (
    <div className="rounded-md border border-foreground/10 bg-foreground/5 px-3 py-2">
      <div className="font-mono text-[9px] uppercase tracking-widest text-foreground/50">
        {label}
      </div>
      <div
        className={
          "mt-0.5 text-sm font-medium tabular-nums " +
          (tone === "pos" ? "text-emerald-300" : "text-foreground")
        }
      >
        {value}
      </div>
    </div>
  );
}
