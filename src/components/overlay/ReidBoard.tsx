import { motion } from "framer-motion";

/**
 * Multi-camera re-identification board. Three feeds of the same subject;
 * identity thread links them; per-tile similarity; explicit match confirmation.
 */
export function ReidBoard() {
  const feeds = [
    { cam: "01", loc: "Lobby",    sim: 0.62, match: false },
    { cam: "02", loc: "Corridor", sim: 0.88, match: false },
    { cam: "03", loc: "Floor 2",  sim: 0.97, match: true },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6 }}
      className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[94vw] max-w-4xl"
    >
      <div className="rounded-2xl border border-foreground/15 bg-background/50 p-5 backdrop-blur-2xl">
        <div className="mb-4 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.4em] text-foreground/50">
          <span>Person Re-Identification</span>
          <span className="text-cyan-300">Identity locked</span>
        </div>

        <div className="relative grid grid-cols-3 gap-4">
          {/* identity thread */}
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden
          >
            <motion.path
              d="M 16% 55% Q 33% 30%, 50% 55% T 84% 55%"
              stroke="url(#idGrad)"
              strokeWidth="2"
              fill="none"
              strokeDasharray="6 6"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1] }}
            />
            <defs>
              <linearGradient id="idGrad" x1="0" x2="1">
                <stop offset="0" stopColor="#7ad9ff" />
                <stop offset="1" stopColor="#3ee089" />
              </linearGradient>
            </defs>
          </svg>

          {feeds.map((f, i) => (
            <motion.div
              key={f.cam}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.15, duration: 0.5 }}
              className={
                "relative rounded-xl border p-3 backdrop-blur-md " +
                (f.match
                  ? "border-emerald-400/60 bg-emerald-400/5 shadow-[0_0_40px_-10px_rgba(62,224,137,0.6)]"
                  : "border-foreground/15 bg-background/40")
              }
            >
              {/* CCTV mock */}
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-md bg-gradient-to-br from-slate-800 to-slate-950">
                <div className="absolute inset-0 opacity-20 [background-image:repeating-linear-gradient(0deg,transparent,transparent_2px,rgba(255,255,255,0.06)_3px)]" />
                {/* red-jacket figure */}
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
                  <div className="h-4 w-4 rounded-full bg-orange-100" />
                  <div className="mt-0.5 h-6 w-5 bg-red-500" />
                  <div className="flex gap-0.5">
                    <div className="h-3 w-1 bg-amber-900" />
                    <div className="h-3 w-1 bg-amber-900" />
                  </div>
                </div>
                <div className="absolute left-2 top-2 font-mono text-[9px] tracking-widest text-cyan-300">
                  CAM {f.cam}
                </div>
                <div className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-red-400 shadow-[0_0_6px_rgba(255,90,106,0.9)]" />
                <div className="absolute bottom-2 left-2 font-mono text-[9px] tracking-widest text-foreground/60">
                  14:23:{(7 + i * 3).toString().padStart(2, "0")}
                </div>
              </div>

              {/* meta */}
              <div className="mt-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-widest">
                <span className="text-foreground/70">{f.loc}</span>
                <span className={f.match ? "text-emerald-300" : "text-cyan-300"}>
                  {(f.sim * 100).toFixed(0)}%
                </span>
              </div>
              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-foreground/10">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: f.sim }}
                  transition={{ delay: 0.4 + i * 0.15, duration: 0.9 }}
                  style={{ transformOrigin: "0% 50%" }}
                  className={
                    "h-full " +
                    (f.match
                      ? "bg-gradient-to-r from-cyan-400 to-emerald-300"
                      : "bg-gradient-to-r from-cyan-400 to-fuchsia-400")
                  }
                />
              </div>

              {f.match && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 1.2 }}
                  className="absolute -top-2 right-3 rounded-full border border-emerald-400 bg-background px-2 py-0.5 font-mono text-[9px] uppercase tracking-widest text-emerald-300"
                >
                  ✓ Match
                </motion.div>
              )}
            </motion.div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
