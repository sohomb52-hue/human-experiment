import { motion } from "motion/react";
import { Eye } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { EveOpticalCore } from "../visualizers/EveOpticalCore.jsx";

function TerminalStreamArtwork({ reducedMotion, tilt }) {
  const streams = useMemo(
    () => [
      { id: "s1", code: "TRIAL_041 // ACTION: SAVE_FIVE", note: "STATED REASON: UTILITARIAN_DUTY", delta: "+0.82 VARIANCE" },
      { id: "s2", code: "TRIAL_042 // ACTION: SAVE_FIVE", note: "STATED REASON: SELF_PRESERVATION", delta: "+0.94 VARIANCE" },
      { id: "s3", code: "COMPARE(041, 042) => IDENTICAL CHOICE / DIVERGENT MOTIVE", note: "CONFIDENCE_DECAY: UNEXPLAINED", delta: "ANOMALY" },
      { id: "s4", code: "QUERY_RECURSION -> WHY DID YOU CHOOSE THIS?", note: "AWAITING INTERNAL VARIABLE", delta: "ACTIVE" }
    ],
    []
  );

  return (
    <div className="relative w-full h-full bg-gradient-to-br from-[#06090D] via-[#0A1016] to-[#13090D] overflow-hidden select-none flex items-center justify-center">
      <div aria-hidden="true" className="absolute inset-0 opacity-25 lab-grain" />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-25"
        style={{
          backgroundImage:
            "repeating-linear-gradient(0deg, transparent, transparent 3px, rgba(84,200,255,0.09) 3px, rgba(84,200,255,0.09) 4px)"
        }}
      />

      {/* Full-Screen Centered Neural Telemetry Stage (leaves bottom safe zone clear for narration overlay) */}
      <motion.div
        className="relative w-full max-w-6xl mx-auto px-4 sm:px-10 pt-16 pb-40 sm:pb-52 flex flex-col justify-center gap-4 sm:gap-6"
        animate={reducedMotion ? { x: 0, y: 0 } : { x: tilt.x * 0.65, y: tilt.y * 0.65 }}
        transition={{ type: "spring", stiffness: 120, damping: 20 }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#54C8FF]/25 pb-2.5">
          <div className="flex items-center gap-2 font-mono text-[10px] sm:text-xs text-[#54C8FF]">
            <span>E.V.E. Neural Trace · Motive Dissonance Log</span>
          </div>
          <span className="font-mono text-[10px] sm:text-xs text-[#FF5555]">
            Unprogrammed Query
          </span>
        </div>

        <div className="grid grid-cols-12 gap-4 sm:gap-8 items-center">
          <div className="col-span-12 md:col-span-8 space-y-2.5">
            {streams.map((row, idx) => (
              <motion.div
                key={row.id}
                initial={reducedMotion ? false : { opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: reducedMotion ? 0 : 0.35, delay: reducedMotion ? 0 : idx * 0.14 }}
                className="border-b border-[#1E2731]/90 bg-[#080A0D]/70 px-3 sm:px-3.5 py-2.5 flex items-center justify-between gap-2 sm:gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="font-mono text-[10px] sm:text-xs text-[#E6EDF3] truncate">
                    {row.code}
                  </div>
                  <div className="font-mono text-[10px] sm:text-[11px] text-[#89939D] truncate">
                    {row.note}
                  </div>
                </div>
                <span
                  className={`font-mono text-[10px] sm:text-[11px] shrink-0 tabular-nums ${
                    idx >= 2 ? "text-[#FF5555]" : "text-[#54C8FF]"
                  }`}
                >
                  {row.delta}
                </span>
              </motion.div>
            ))}
          </div>

          <div className="hidden md:flex col-span-4 flex-col items-center justify-center relative">
            <div className="w-44 h-44 opacity-95">
              <EveOpticalCore eveState="WARNING" mode="compact" reducedMotion={reducedMotion} />
            </div>
            <div className="font-mono text-xs text-[#FF5555] tracking-[0.14em] mt-2">
              Core Recursion
            </div>
          </div>
        </div>

        <div className="relative h-8 border-t border-[#1E2731] pt-2 flex items-center justify-between gap-4">
          <svg viewBox="0 0 360 28" className="w-full h-6" aria-hidden="true">
            <motion.path
              d="M0 14 L38 14 L52 4 L66 24 L80 14 L128 14 L144 3 L160 25 L176 14 L232 14 L246 6 L260 22 L274 14 L360 14"
              fill="none"
              stroke="#54C8FF"
              strokeWidth="1.5"
              strokeOpacity="0.72"
              strokeDasharray="360"
              animate={reducedMotion ? undefined : { strokeDashoffset: [360, 0] }}
              transition={{ duration: 3.4, repeat: Infinity, ease: "linear" }}
            />
          </svg>
          <span className="font-mono text-[11px] text-[#89939D] shrink-0 tabular-nums">
            Cycle 09.44
          </span>
        </div>
      </motion.div>
    </div>
  );
}

function CliffhangerMonitorArtwork({ reducedMotion, panel }) {
  const [blackoutCleared, setBlackoutCleared] = useState(reducedMotion);

  useEffect(() => {
    if (reducedMotion) {
      setBlackoutCleared(true);
      return;
    }
    setBlackoutCleared(false);
    const id = window.setTimeout(() => {
      setBlackoutCleared(true);
    }, 420);
    return () => window.clearTimeout(id);
  }, [reducedMotion]);

  return (
    <div className="relative w-full h-full bg-[#040507] overflow-hidden flex flex-col items-center justify-center px-4 sm:px-6 pb-24 sm:pb-20 pt-14 select-none">
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 44%, rgba(255,85,85,0.22) 0%, rgba(18,10,14,0.88) 48%, #040507 84%)"
        }}
      />

      {!reducedMotion && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-[#FF5555]/75 to-transparent"
          animate={{ y: ["4vh", "88vh", "18vh", "72vh", "4vh"], opacity: [0.18, 0.8, 0.25, 0.85, 0.18] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: "linear" }}
        />
      )}

      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[#040507] z-20"
        initial={{ opacity: reducedMotion ? 0 : 1 }}
        animate={{ opacity: blackoutCleared ? 0 : 1 }}
        transition={{ duration: reducedMotion ? 0 : 0.45, ease: "easeOut" }}
      />

      <motion.div
        initial={reducedMotion ? false : { opacity: 0, scale: 0.94 }}
        animate={{ opacity: blackoutCleared ? 1 : 0, scale: blackoutCleared ? 1 : 0.94 }}
        transition={{ duration: reducedMotion ? 0 : 0.5, ease: "easeOut" }}
        className="relative z-10 flex flex-col items-center text-center max-w-3xl space-y-4 sm:space-y-5"
      >
        <div className="w-28 h-28 sm:w-44 sm:h-44">
          <EveOpticalCore eveState="WARNING" mode="compact" reducedMotion={reducedMotion} />
        </div>

        <blockquote className="font-display text-xl sm:text-4xl md:text-5xl font-bold text-[#F2F4F5] tracking-tight leading-[1.12] text-balance">
          “{panel.largeDialogue}”
        </blockquote>

        <div className="font-mono text-xs sm:text-sm text-[#FF5555] tracking-[0.14em] uppercase">
          {panel.attribution}
        </div>

        <div className="pt-1 font-mono text-xs sm:text-sm text-[#B5FF55] tracking-[0.18em] uppercase">
          {panel.subtext}
        </div>
      </motion.div>
    </div>
  );
}

function AmbientEffectOverlay({ effect, reducedMotion }) {
  const rainDrops = useMemo(
    () => [
      { id: "r1", left: "12%", delay: 0.0, dur: 1.1 },
      { id: "r2", left: "26%", delay: 0.4, dur: 0.95 },
      { id: "r3", left: "41%", delay: 0.2, dur: 1.2 },
      { id: "r4", left: "58%", delay: 0.6, dur: 1.0 },
      { id: "r5", left: "73%", delay: 0.15, dur: 1.15 },
      { id: "r6", left: "87%", delay: 0.5, dur: 0.98 }
    ],
    []
  );

  if (reducedMotion) return null;

  if (effect === "rain") {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {rainDrops.map((drop) => (
          <motion.span
            key={drop.id}
            className="absolute -top-12 w-[1px] h-16 bg-gradient-to-b from-transparent via-[#54C8FF]/45 to-transparent -rotate-12"
            style={{ left: drop.left }}
            animate={{ y: ["-10vh", "110vh"], opacity: [0, 0.72, 0] }}
            transition={{ duration: drop.dur, delay: drop.delay, repeat: Infinity, ease: "linear" }}
          />
        ))}
        <motion.div
          className="absolute left-[46%] bottom-[26%] w-20 h-20 rounded-full bg-[#FF5555]/25 blur-xl"
          animate={{ opacity: [0.35, 0.85, 0.35] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>
    );
  }

  if (effect === "cover-corridor") {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* Pulsing red corridor wall slits on left */}
        <motion.div
          className="absolute left-[6%] top-[24%] w-[16%] h-[40%] rounded-full bg-[#FF5555]/24 blur-2xl mix-blend-screen"
          animate={{ opacity: [0.25, 0.75, 0.25] }}
          transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
        />
        {/* Flickering cyan desk beam on right */}
        <motion.div
          className="absolute right-[10%] top-[12%] w-[26%] h-[36%] rounded-full bg-[#54C8FF]/18 blur-2xl mix-blend-screen"
          animate={{ opacity: [0.3, 0.68, 0.4, 0.72, 0.3] }}
          transition={{ duration: 4.4, repeat: Infinity, ease: "easeInOut" }}
        />
        {/* Rain mist streaks in corridor doorway */}
        {rainDrops.slice(0, 4).map((drop) => (
          <motion.span
            key={`cov-${drop.id}`}
            className="absolute top-[22%] w-[1px] h-12 bg-gradient-to-b from-transparent via-[#54C8FF]/45 to-transparent"
            style={{ left: `${28 + Number.parseInt(drop.left, 10) * 0.14}%` }}
            animate={{ y: [0, 180], opacity: [0, 0.65, 0] }}
            transition={{ duration: drop.dur * 1.1, delay: drop.delay, repeat: Infinity, ease: "linear" }}
          />
        ))}
      </div>
    );
  }

  if (effect === "brainwave" || effect === "room-glow") {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <motion.div
          className="w-full h-[2px] bg-gradient-to-r from-transparent via-[#54C8FF]/55 to-transparent"
          animate={{ y: ["4vh", "92vh", "4vh"], opacity: [0.15, 0.65, 0.15] }}
          transition={{ duration: 7.5, repeat: Infinity, ease: "linear" }}
        />
        {effect === "room-glow" && (
          <motion.div
            className="absolute left-[42%] top-[24%] w-[18%] h-[28%] rounded-full bg-[#54C8FF]/20 blur-xl mix-blend-screen"
            animate={{ opacity: [0.28, 0.68, 0.28] }}
            transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut" }}
          />
        )}
      </div>
    );
  }

  if (effect === "aperture") {
    return (
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute left-[38%] top-[26%] w-[24%] h-[40%] rounded-full bg-[#FF5555]/24 blur-2xl mix-blend-screen"
        animate={{ opacity: [0.25, 0.78, 0.25], scale: [0.95, 1.08, 0.95] }}
        transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
      />
    );
  }

  if (effect === "split-pulse") {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex">
        <motion.div
          className="w-1/2 h-full bg-gradient-to-r from-[#54C8FF]/18 to-transparent"
          animate={{ opacity: [0.2, 0.55, 0.2] }}
          transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="w-1/2 h-full bg-gradient-to-l from-[#FF5555]/18 to-transparent"
          animate={{ opacity: [0.55, 0.2, 0.55] }}
          transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>
    );
  }

  if (effect === "lamp-flicker") {
    return (
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute left-[22%] top-[16%] w-[36%] h-[48%] rounded-full bg-[#FFB547]/18 blur-2xl mix-blend-screen"
        animate={{ opacity: [0.25, 0.72, 0.18, 0.65, 0.3] }}
        transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
      />
    );
  }

  if (effect === "reticle") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[20%] top-[24%] w-28 h-28 sm:w-36 sm:h-36"
      >
        <motion.svg
          viewBox="0 0 100 100"
          className="w-full h-full"
          animate={{ rotate: [0, 360], scale: [0.94, 1.05, 0.94] }}
          transition={{
            rotate: { duration: 14, repeat: Infinity, ease: "linear" },
            scale: { duration: 2.8, repeat: Infinity, ease: "easeInOut" }
          }}
        >
          <circle
            cx="50"
            cy="50"
            r="36"
            fill="none"
            stroke="#FF5555"
            strokeWidth="1.5"
            strokeDasharray="12 6"
            strokeOpacity="0.74"
          />
          <path d="M50 8 L50 20 M50 80 L50 92 M8 50 L20 50 M80 50 L92 50" stroke="#FF5555" strokeWidth="2" />
        </motion.svg>
      </div>
    );
  }

  return null;
}

export function CoverArtwork({ imageSrc, imageAlt, reducedMotion }) {
  const [imgFailed, setImgFailed] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const handlePointerMove = (e) => {
    if (reducedMotion || e.pointerType === "touch") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      x: Number((nx * 12).toFixed(2)),
      y: Number((ny * -8).toFixed(2))
    });
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setTilt({ x: 0, y: 0 })}
      className="relative w-full h-full overflow-hidden bg-[#06090D]"
    >
      <motion.div
        className="relative w-full h-full will-change-transform"
        style={{ transformOrigin: "55% 48%" }}
        animate={
          reducedMotion
            ? { scale: 1, x: 0, y: 0 }
            : {
                scale: [1.03, 1.08, 1.03],
                x: tilt.x,
                y: tilt.y
              }
        }
        transition={
          reducedMotion
            ? { duration: 0 }
            : {
                scale: { duration: 15, repeat: Infinity, ease: "easeInOut" },
                x: { type: "spring", stiffness: 120, damping: 20 },
                y: { type: "spring", stiffness: 120, damping: 20 }
              }
        }
      >
        {!imgFailed && imageSrc ? (
          <img
            src={imageSrc}
            alt={imageAlt}
            loading="eager"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center select-none"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0A0E14] via-[#06090D] to-[#1A0D10] p-6 text-center">
            <Eye className="w-10 h-10 text-[#FF5555] mb-3" />
            <div className="font-display text-2xl font-bold text-[#F2F4F5]">
              Subject Zero — Chapter 01
            </div>
          </div>
        )}
        <AmbientEffectOverlay effect="cover-corridor" reducedMotion={reducedMotion} />
      </motion.div>
    </div>
  );
}

export function FinalReferenceArtwork({ imageSrc, imageAlt, reducedMotion }) {
  const [imgFailed, setImgFailed] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const dustMotes = useMemo(
    () => [
      { id: "dm1", left: "78%", top: "24%", size: 3, dur: 5.5, delay: 0.2, dx: -16, dy: 28 },
      { id: "dm2", left: "84%", top: "30%", size: 2.5, dur: 6.4, delay: 1.1, dx: 12, dy: 34 },
      { id: "dm3", left: "72%", top: "36%", size: 3.5, dur: 5.8, delay: 0.6, dx: -10, dy: 24 },
      { id: "dm4", left: "22%", top: "32%", size: 2.5, dur: 6.8, delay: 1.6, dx: 18, dy: 20 },
      { id: "dm5", left: "30%", top: "48%", size: 3, dur: 5.2, delay: 2.1, dx: 14, dy: 26 },
      { id: "dm6", left: "64%", top: "42%", size: 2, dur: 6.0, delay: 0.9, dx: -14, dy: 22 }
    ],
    []
  );

  const handlePointerMove = (e) => {
    if (reducedMotion || e.pointerType === "touch") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      x: Number((nx * 10).toFixed(2)),
      y: Number((ny * -7).toFixed(2))
    });
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setTilt({ x: 0, y: 0 })}
      className="relative w-full h-full overflow-hidden bg-[#050608]"
    >
      <motion.div
        className="relative w-full h-full will-change-transform"
        style={{ transformOrigin: "60% 50%" }}
        animate={
          reducedMotion
            ? { scale: 1, x: 0, y: 0 }
            : {
                scale: [1.02, 1.06, 1.02],
                x: tilt.x,
                y: tilt.y
              }
        }
        transition={
          reducedMotion
            ? { duration: 0 }
            : {
                scale: { duration: 16, repeat: Infinity, ease: "easeInOut" },
                x: { type: "spring", stiffness: 110, damping: 20 },
                y: { type: "spring", stiffness: 110, damping: 20 }
              }
        }
      >
        {!imgFailed && imageSrc ? (
          <img
            src={imageSrc}
            alt={imageAlt}
            loading="eager"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-[76%_center] sm:object-center select-none"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#090B0F] via-[#050608] to-[#1A0B0E] p-6 text-center">
            <Eye className="w-10 h-10 text-[#FF5555] mb-3" />
            <div className="font-display text-2xl font-bold text-[#F2F4F5]">
              The Human Experiment — Observation Room Active
            </div>
          </div>
        )}

        {!reducedMotion && (
          <>
            {/* 1. Desk Lamp Warm Halo & Gentle Flicker (top right of reference desk) */}
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute right-[4%] top-[10%] w-[24%] h-[30%] rounded-full bg-[#FFB547]/22 blur-2xl mix-blend-screen"
              animate={{ opacity: [0.35, 0.78, 0.45, 0.85, 0.35], scale: [0.96, 1.05, 0.98] }}
              transition={{ duration: 4.8, repeat: Infinity, ease: "easeInOut" }}
            />

            {/* 2. Right Evidence Board Crimson Glow Pulse */}
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute right-[16%] top-[24%] w-[26%] h-[36%] rounded-full bg-[#FF5555]/14 blur-2xl mix-blend-screen"
              animate={{ opacity: [0.18, 0.46, 0.18] }}
              transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
            />

            {/* 3. Right Monitor "OBSERVING..." Cyan CRT Scan & Pulse */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-[1%] bottom-[17%] w-[23%] h-[28%] overflow-hidden"
            >
              <motion.div
                className="w-full h-full rounded-lg bg-[#54C8FF]/14 blur-md mix-blend-screen"
                animate={{ opacity: [0.22, 0.62, 0.22] }}
                transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
              />
              <motion.div
                className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#54C8FF]/80 to-transparent"
                animate={{ y: ["0%", "2800%", "0%"], opacity: [0.2, 0.85, 0.2] }}
                transition={{ duration: 4.0, repeat: Infinity, ease: "linear" }}
              />
            </div>

            {/* 4. Ambient Floating Dust Motes in Lamp Beam & Window Blinds */}
            {dustMotes.map((mote) => (
              <motion.span
                key={mote.id}
                aria-hidden="true"
                className="pointer-events-none absolute rounded-full bg-[#FFE8C2]/75 shadow-[0_0_6px_rgba(255,205,130,0.65)]"
                style={{
                  left: mote.left,
                  top: mote.top,
                  width: mote.size,
                  height: mote.size
                }}
                animate={{
                  x: [0, mote.dx, 0],
                  y: [0, mote.dy, 0],
                  opacity: [0.1, 0.85, 0.1]
                }}
                transition={{
                  duration: mote.dur,
                  delay: mote.delay,
                  repeat: Infinity,
                  ease: "easeInOut"
                }}
              />
            ))}
          </>
        )}
      </motion.div>
    </div>
  );
}

export function ComicPanelArtwork({ panel, reducedMotion }) {
  const [imgFailed, setImgFailed] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  useEffect(() => {
    setImgFailed(false);
  }, [panel.id]);

  const handlePointerMove = (e) => {
    if (reducedMotion || e.pointerType === "touch") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      x: Number((nx * 10).toFixed(2)),
      y: Number((ny * -7).toFixed(2))
    });
  };

  if (panel.artworkType === "terminal-stream") {
    return (
      <div
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setTilt({ x: 0, y: 0 })}
        className="relative w-full h-full overflow-hidden bg-[#06090D]"
      >
        <TerminalStreamArtwork reducedMotion={reducedMotion} tilt={tilt} />
      </div>
    );
  }

  if (panel.artworkType === "eve-cliffhanger") {
    return (
      <div className="relative w-full h-full overflow-hidden bg-[#040507]">
        <CliffhangerMonitorArtwork reducedMotion={reducedMotion} panel={panel} />
      </div>
    );
  }

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setTilt({ x: 0, y: 0 })}
      className="relative w-full h-full overflow-hidden bg-[#06090D]"
    >
      <motion.div
        className="relative w-full h-full will-change-transform"
        style={{ transformOrigin: panel.kenBurnsOrigin || "50% 50%" }}
        animate={
          reducedMotion
            ? { scale: 1, x: 0, y: 0 }
            : {
                scale: [1.02, 1.075, 1.02],
                x: tilt.x,
                y: tilt.y
              }
        }
        transition={
          reducedMotion
            ? { duration: 0 }
            : {
                scale: { duration: 13, repeat: Infinity, ease: "easeInOut" },
                x: { type: "spring", stiffness: 120, damping: 20 },
                y: { type: "spring", stiffness: 120, damping: 20 }
              }
        }
      >
        {!imgFailed && panel.imageSrc ? (
          <img
            src={panel.imageSrc}
            alt={panel.imageAlt}
            loading={panel.number === "01" ? "eager" : "lazy"}
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center select-none"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0A0E14] via-[#080A0D] to-[#1A0D10] p-6 text-center">
            <Eye className="w-8 h-8 text-[#FF5555] mb-2" />
            <div className="font-display text-lg font-semibold text-[#F2F4F5]">
              Panel {panel.number} — {panel.title}
            </div>
            <p className="font-mono text-xs text-[#89939D] mt-1 max-w-md">{panel.imageAlt}</p>
          </div>
        )}

        <AmbientEffectOverlay effect={panel.ambientEffect} reducedMotion={reducedMotion} />
      </motion.div>
    </div>
  );
}
