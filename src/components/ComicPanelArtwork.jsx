import { motion } from "motion/react";
import { Eye } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { EveAnimeCore } from "../visualizers/EveAnimeCore.jsx";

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
    <div className="relative w-full h-full bg-gradient-to-br from-[#070B10] via-[#0B1117] to-[#120A0E] overflow-hidden select-none">
      {/* Ink Hatch Grid & Scanlines */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-25 lab-grain"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-25"
        style={{
          backgroundImage:
            "repeating-linear-gradient(0deg, transparent, transparent 3px, rgba(84,200,255,0.09) 3px, rgba(84,200,255,0.09) 4px)"
        }}
      />

      {/* Parallax Inner Stage */}
      <motion.div
        className="relative w-full h-full p-4 sm:p-7 flex flex-col justify-between"
        animate={reducedMotion ? { x: 0, y: 0 } : { x: tilt.x * 0.65, y: tilt.y * 0.65 }}
        transition={{ type: "spring", stiffness: 120, damping: 20 }}
      >
        {/* Top Terminal Header */}
        <div className="flex items-center justify-between border-b border-[#54C8FF]/25 pb-2.5">
          <div className="flex items-center gap-2 font-mono text-[10px] sm:text-xs text-[#54C8FF]">
            <span className="inline-block w-2 h-2 rounded-full bg-[#FF5555]" />
            <span>E.V.E. NEURAL TRACE // MOTIVE DISSONANCE LOG</span>
          </div>
          <span className="font-mono text-[10px] text-[#FF5555] tracking-wider">
            UNPROGRAMMED QUERY
          </span>
        </div>

        {/* Center Visual Split: Behavioral Stream Left + E.V.E. Optical Watermark Right */}
        <div className="grid grid-cols-12 gap-3 sm:gap-5 items-center my-auto py-2">
          <div className="col-span-12 sm:col-span-8 space-y-2">
            {streams.map((row, idx) => (
              <motion.div
                key={row.id}
                initial={reducedMotion ? false : { opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: reducedMotion ? 0 : 0.35, delay: reducedMotion ? 0 : idx * 0.14 }}
                className="rounded border border-[#1E2731] bg-[#080A0D]/85 px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="font-mono text-[10px] sm:text-[11px] text-[#E6EDF3] truncate">
                    {row.code}
                  </div>
                  <div className="font-mono text-[9px] sm:text-[10px] text-[#89939D] truncate">
                    {row.note}
                  </div>
                </div>
                <span
                  className={`font-mono text-[9px] sm:text-[10px] shrink-0 px-1.5 py-0.5 rounded border ${
                    idx >= 2
                      ? "text-[#FF5555] border-[#FF5555]/40 bg-[#FF5555]/10"
                      : "text-[#54C8FF] border-[#54C8FF]/35 bg-[#54C8FF]/10"
                  }`}
                >
                  {row.delta}
                </span>
              </motion.div>
            ))}
          </div>

          <div className="hidden sm:flex col-span-4 flex-col items-center justify-center relative">
            <div className="w-36 h-36 opacity-90">
              <EveAnimeCore eveState="WARNING" mode="compact" reducedMotion={reducedMotion} />
            </div>
            <div className="font-mono text-[10px] text-[#FF5555] tracking-[0.14em] mt-1">
              CORE RECURSION
            </div>
          </div>
        </div>

        {/* Animated Waveform Trace Footer */}
        <div className="relative h-8 border-t border-[#1E2731] pt-1.5 flex items-center justify-between gap-4">
          <svg viewBox="0 0 360 28" className="w-full h-6" aria-hidden="true">
            <motion.path
              d="M0 14 L38 14 L52 4 L66 24 L80 14 L128 14 L144 3 L160 25 L176 14 L232 14 L246 6 L260 22 L274 14 L360 14"
              fill="none"
              stroke="#54C8FF"
              strokeWidth="1.5"
              strokeOpacity="0.7"
              strokeDasharray="360"
              animate={reducedMotion ? undefined : { strokeDashoffset: [360, 0] }}
              transition={{ duration: 3.4, repeat: Infinity, ease: "linear" }}
            />
          </svg>
          <span className="font-mono text-[10px] text-[#89939D] shrink-0 tabular-nums">
            CYCLE 09.44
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
    <div className="relative w-full h-full bg-[#050608] overflow-hidden flex flex-col items-center justify-center p-5 sm:p-8 select-none">
      {/* Subtle Crimson Atmospheric Backdrop */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 42%, rgba(255,85,85,0.20) 0%, rgba(18,10,14,0.85) 45%, #050608 82%)"
        }}
      />

      {/* Controlled Horizontal Glitch Scan */}
      {!reducedMotion && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-[#FF5555]/70 to-transparent"
          animate={{ y: [10, 340, 60, 290, 10], opacity: [0.15, 0.75, 0.25, 0.8, 0.15] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: "linear" }}
        />
      )}

      {/* Brief Dramatic Blackout Curtain */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[#040507] z-20"
        initial={{ opacity: reducedMotion ? 0 : 1 }}
        animate={{ opacity: blackoutCleared ? 0 : 1 }}
        transition={{ duration: reducedMotion ? 0 : 0.45, ease: "easeOut" }}
      />

      {/* Glowing E.V.E. Neural Eye & Direct Transmission */}
      <motion.div
        initial={reducedMotion ? false : { opacity: 0, scale: 0.94 }}
        animate={{ opacity: blackoutCleared ? 1 : 0, scale: blackoutCleared ? 1 : 0.94 }}
        transition={{ duration: reducedMotion ? 0 : 0.5, ease: "easeOut" }}
        className="relative z-10 flex flex-col items-center text-center max-w-2xl space-y-3 sm:space-y-4"
      >
        <div className="w-28 h-28 sm:w-36 sm:h-36">
          <EveAnimeCore eveState="WARNING" mode="compact" reducedMotion={reducedMotion} />
        </div>

        <blockquote className="font-display text-xl sm:text-3xl md:text-4xl font-bold text-[#F2F4F5] tracking-tight leading-tight text-balance">
          “{panel.largeDialogue}”
        </blockquote>

        <div className="font-mono text-[11px] sm:text-xs text-[#FF5555] tracking-[0.14em] uppercase">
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
            className="absolute -top-12 w-[1px] h-14 bg-gradient-to-b from-transparent via-[#54C8FF]/45 to-transparent -rotate-12"
            style={{ left: drop.left }}
            animate={{ y: ["-10%", "520%"], opacity: [0, 0.7, 0] }}
            transition={{ duration: drop.dur, delay: drop.delay, repeat: Infinity, ease: "linear" }}
          />
        ))}
        <motion.div
          className="absolute left-[46%] bottom-[26%] w-16 h-16 rounded-full bg-[#FF5555]/25 blur-xl"
          animate={{ opacity: [0.35, 0.85, 0.35] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>
    );
  }

  if (effect === "brainwave" || effect === "room-glow") {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <motion.div
          className="w-full h-[2px] bg-gradient-to-r from-transparent via-[#54C8FF]/55 to-transparent"
          animate={{ y: [12, 420, 12], opacity: [0.15, 0.65, 0.15] }}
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
        className="pointer-events-none absolute left-[38%] top-[26%] w-[24%] h-[40%] rounded-full bg-[#FF5555]/22 blur-2xl mix-blend-screen"
        animate={{ opacity: [0.25, 0.75, 0.25], scale: [0.95, 1.08, 0.95] }}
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
        className="pointer-events-none absolute left-[22%] top-[16%] w-[36%] h-[48%] rounded-full bg-[#FFB547]/15 blur-2xl mix-blend-screen"
        animate={{ opacity: [0.25, 0.72, 0.18, 0.65, 0.3] }}
        transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
      />
    );
  }

  if (effect === "reticle") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[20%] top-[24%] w-24 h-24 sm:w-28 sm:h-28"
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
            strokeOpacity="0.72"
          />
          <path d="M50 8 L50 20 M50 80 L50 92 M8 50 L20 50 M80 50 L92 50" stroke="#FF5555" strokeWidth="2" />
        </motion.svg>
      </div>
    );
  }

  return null;
}

export function ComicPanelArtwork({ panel, reducedMotion }) {
  const [imgFailed, setImgFailed] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  useEffect(() => {
    setImgFailed(false);
  }, [panel.id]);

  const handlePointerMove = (e) => {
    if (reducedMotion) return;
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
        className="relative aspect-[16/9] w-full overflow-hidden bg-[#080A0D]"
      >
        <TerminalStreamArtwork reducedMotion={reducedMotion} tilt={tilt} />
      </div>
    );
  }

  if (panel.artworkType === "eve-cliffhanger") {
    return (
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#050608]">
        <CliffhangerMonitorArtwork reducedMotion={reducedMotion} panel={panel} />
      </div>
    );
  }

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setTilt({ x: 0, y: 0 })}
      className="relative aspect-[16/9] w-full overflow-hidden bg-[#080A0D]"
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
            loading="eager"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center select-none"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0A0E14] via-[#080A0D] to-[#1A0D10] p-6 text-center">
            <Eye className="w-8 h-8 text-[#FF5555] mb-2" />
            <div className="font-display text-lg font-semibold text-[#F2F4F5]">
              PANEL {panel.number} — {panel.title}
            </div>
            <p className="font-mono text-xs text-[#89939D] mt-1 max-w-md">{panel.imageAlt}</p>
          </div>
        )}

        <AmbientEffectOverlay effect={panel.ambientEffect} reducedMotion={reducedMotion} />
      </motion.div>

      {/* Subtle Comic Ink Edge & Bottom Contrast Vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080A0D]/70 via-transparent to-[#080A0D]/30"
      />
    </div>
  );
}
