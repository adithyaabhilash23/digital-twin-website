import { motion } from "framer-motion";

const FEEDS = [
  { cam: "01", loc: "Lobby",    sim: 0.62, match: false },
  { cam: "02", loc: "Corridor", sim: 0.88, match: false },
  { cam: "03", loc: "Floor 2",  sim: 0.97, match: true },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.1 },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 18, scale: 0.97 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] as const },
  },
};

/**
 * Multi-camera re-identification board. Three feeds of the same subject;
 * normalized SVG identity thread links them; staggered card entrance and
 * smooth similarity bar reveals.
 */
export function ReidBoard() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -14, scale: 0.98 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="absolute left-1/2 top-[46%] w-[94vw] max-w-4xl -translate-x-1/2 -translate-y-1/2 sm:top-1/2"
    >
      <div className="rounded-2xl border border-foreground/15 bg-[#060a14]/88 p-3.5 shadow-[0_30px_120px_-30px_rgba(62,224,137,0.2)] backdrop-blur-2xl sm:p-5">
        <div className="mb-3.5 flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.25em] text-foreground/50 sm:mb-4 sm:text-[10px] sm:tracking-[0.4em]">
          <span>Person Re-Identification</span>
          <span className="text-cyan-300">Identity locked</span>
        </div>

        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="relative grid grid-cols-3 gap-2 sm:gap-4"
        >
          {/* identity thread — numeric viewBox coordinates keep stroke valid across all browsers */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 z-10 h-full w-full"
            aria-hidden
          >
            <defs>
              <linearGradient id="reidIdentityGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#7ad9ff" />
                <stop offset="100%" stopColor="#3ee089" />
              </linearGradient>
            </defs>
            <motion.path
              d="M 16 36 Q 33 16 50 36 T 84 36"
              className="sm:hidden"
              stroke="url(#reidIdentityGrad)"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
              strokeLinecap="round"
              fill="none"
              strokeDasharray="6 6"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 1.2, delay: 0.45, ease: [0.16, 1, 0.3, 1] }}
            />
            <motion.path
              d="M 16 52 Q 33 28 50 52 T 84 52"
              className="hidden sm:block"
              stroke="url(#reidIdentityGrad)"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
              strokeLinecap="round"
              fill="none"
              strokeDasharray="6 6"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 1.2, delay: 0.45, ease: [0.16, 1, 0.3, 1] }}
            />
          </svg>

          {FEEDS.map((f, i) => (
            <motion.div
              key={f.cam}
              variants={cardVariants}
              className={
                "relative rounded-xl border p-2 backdrop-blur-md sm:p-3 " +
                (f.match
                  ? "border-emerald-400/60 bg-emerald-400/5 shadow-[0_0_40px_-10px_rgba(62,224,137,0.6)]"
                  : "border-foreground/15 bg-background/45")
              }
            >
              {/* CCTV mock */}
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-md bg-gradient-to-br from-slate-800 to-slate-950">
                <div className="absolute inset-0 opacity-20 [background-image:repeating-linear-gradient(0deg,transparent,transparent_2px,rgba(255,255,255,0.06)_3px)]" />
                {/* red-jacket figure */}
                <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 scale-75 flex-col items-center sm:scale-100">
                  <div className="h-4 w-4 rounded-full bg-orange-100" />
                  <div className="mt-0.5 h-6 w-5 rounded-[2px] bg-red-500" />
                  <div className="flex gap-0.5">
                    <div className="h-3 w-1 bg-amber-900" />
                    <div className="h-3 w-1 bg-amber-900" />
                  </div>
                </div>
                <div className="absolute left-1.5 top-1.5 font-mono text-[8px] tracking-widest text-cyan-300 sm:left-2 sm:top-2 sm:text-[9px]">
                  CAM {f.cam}
                </div>
                <div className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-red-400 shadow-[0_0_6px_rgba(255,90,106,0.9)] sm:right-2 sm:top-2" />
                <div className="absolute bottom-1 left-1 z-20 rounded bg-black/60 px-1 py-0.5 font-mono text-[7px] leading-none tracking-wider text-foreground/85 backdrop-blur-sm sm:bottom-2 sm:left-2 sm:bg-black/40 sm:text-[9px] sm:tracking-widest">
                  14:23:{(7 + i * 3).toString().padStart(2, "0")}
                </div>
              </div>

              {/* meta */}
              <div className="mt-1.5 flex items-center justify-between gap-1 font-mono text-[8px] uppercase tracking-wider sm:mt-2 sm:text-[10px] sm:tracking-widest">
                <span className="truncate text-foreground/75">{f.loc}</span>
                <span className={"tabular-nums " + (f.match ? "text-emerald-300" : "text-cyan-300")}>
                  {(f.sim * 100).toFixed(0)}%
                </span>
              </div>
              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-foreground/10">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: f.sim }}
                  transition={{
                    delay: 0.3 + i * 0.08,
                    duration: 0.75,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  style={{ transformOrigin: "0% 50%" }}
                  className={
                    "h-full " +
                    (f.match
                      ? "bg-gradient-to-r from-cyan-400 to-emerald-300"
                      : "bg-gradient-to-r from-cyan-400 to-fuchsia-400")
                  }
                />
              </div>

              {f.match ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.88 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 1.15, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute -top-2 right-1.5 z-20 rounded-full border border-emerald-400 bg-background px-1.5 py-0.5 font-mono text-[7px] uppercase tracking-widest text-emerald-300 sm:right-3 sm:px-2 sm:text-[9px]"
                >
                  ✓ Match
                </motion.div>
              ) : null}
            </motion.div>
          ))}
        </motion.div>
      </div>
    </motion.div>
  );
}
