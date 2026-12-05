import { useEffect, useId, useState } from "react";
import { motion } from "motion/react";
import { normalizeExpression } from "../utils/victorGravesEngine.js";

const GRAVES_PORTRAIT_ASSETS = {
  neutral: "/assets/graves/graves_neutral.png",
  "mysterious-smile": "/assets/graves/graves_mysterious_smile.png",
  serious: "/assets/graves/graves_serious.png",
  surprised: "/assets/graves/graves_explaining_point.png",
  suspicious: "/assets/graves/graves_suspicious.png",
  explaining: "/assets/graves/graves_explaining_point.png",
  disappointed: "/assets/graves/graves_neutral.png",
  "subtle-laugh": "/assets/graves/graves_mysterious_smile.png",
  pointing: "/assets/graves/graves_explaining_point.png"
};

const UNIQUE_PORTRAIT_URLS = Array.from(new Set(Object.values(GRAVES_PORTRAIT_ASSETS)));

export function resolveGravesPortraitSrc(expression, pointingDirection = "none") {
  if (pointingDirection && pointingDirection !== "none") {
    return GRAVES_PORTRAIT_ASSETS.pointing;
  }
  const normalized = normalizeExpression(expression);
  return GRAVES_PORTRAIT_ASSETS[normalized] || GRAVES_PORTRAIT_ASSETS.neutral;
}

export function VictorGravesIllustration({
  expression = "neutral",
  isSpeaking = false,
  pointingDirection = "none",
  showEmphasis = false,
  reducedMotion = false,
  className = ""
}) {
  const uid = useId().replace(/:/g, "");
  const normalizedExpr = normalizeExpression(expression);
  const [failedSrcs, setFailedSrcs] = useState({});

  // Preload all 5 character expression portraits on desktop/tablet without saturating mobile bandwidth
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia?.("(max-width: 767px)").matches) return;
    UNIQUE_PORTRAIT_URLS.forEach((src) => {
      const img = new window.Image();
      img.src = src;
    });
  }, []);

  const portraitSrc = resolveGravesPortraitSrc(normalizedExpr, pointingDirection);
  const hasImageError = Boolean(failedSrcs[portraitSrc]);
  const noirFilterId = `graphic-novel-noir-${uid}`;

  const pointingTiltDeg =
    pointingDirection === "up-left"
      ? 3
      : pointingDirection === "up"
      ? 6
      : 0;

  return (
    <div
      role="img"
      data-filter="graphic-novel-noir"
      data-expression={normalizedExpr}
      aria-label={`Dr. Victor Graves (${normalizedExpr.replace("-", " ")})`}
      className={`relative w-full h-full flex items-end justify-end select-none pointer-events-none ${className}`}
    >
      {/* Hidden SVG providing crisp graphic-novel-noir ink tonal filter */}
      <svg aria-hidden="true" className="absolute w-0 h-0 overflow-hidden pointer-events-none">
        <defs>
          <filter id={noirFilterId} colorInterpolationFilters="sRGB">
            <feColorMatrix type="saturate" values="0.9" result="muted" />
            <feComponentTransfer in="muted">
              <feFuncR type="linear" slope="1.08" intercept="-0.03" />
              <feFuncG type="linear" slope="1.08" intercept="-0.03" />
              <feFuncB type="linear" slope="1.06" intercept="-0.02" />
            </feComponentTransfer>
          </filter>
        </defs>
      </svg>

      {/* Subtle atmospheric monitor glow grounding the figure in the dark lab chamber */}
      <div
        aria-hidden="true"
        className="absolute inset-x-3 bottom-2 top-8 rounded-full pointer-events-none"
        style={{
          background:
            "radial-gradient(circle at 52% 46%, rgba(84, 200, 255, 0.14) 0%, rgba(45, 110, 102, 0.08) 46%, rgba(8, 10, 13, 0) 74%)"
        }}
      />

      {/* Animated organic breathing, subtle speaking cadence & directional tilt */}
      <motion.div
        className="relative w-full h-full flex items-end justify-end origin-bottom"
        style={{
          filter: `url(#${noirFilterId})`
        }}
        animate={
          reducedMotion
            ? { rotate: pointingTiltDeg }
            : {
                y: isSpeaking ? [0, -2.5, 0.4, -1.8, 0] : [0, -2, 0],
                scale: isSpeaking ? [1, 1.008, 1] : [1, 1.005, 1],
                rotate: isSpeaking
                  ? [pointingTiltDeg - 0.5, pointingTiltDeg + 0.6, pointingTiltDeg - 0.5]
                  : [pointingTiltDeg - 0.25, pointingTiltDeg + 0.25, pointingTiltDeg - 0.25]
              }
        }
        transition={
          reducedMotion
            ? { duration: 0.2 }
            : {
                duration: isSpeaking ? 1.5 : 4.2,
                repeat: Infinity,
                ease: "easeInOut"
              }
        }
      >
        {!hasImageError ? (
          <div className="relative w-full h-full flex items-end justify-end">
            <img
              src={portraitSrc}
              alt={`Dr. Victor Graves — ${normalizedExpr.replace("-", " ")}`}
              decoding="async"
              referrerPolicy="no-referrer"
              draggable={false}
              onError={() =>
                setFailedSrcs((prev) => ({
                  ...prev,
                  [portraitSrc]: true
                }))
              }
              className="w-full h-full object-contain object-bottom drop-shadow-[-6px_8px_18px_rgba(3,7,12,0.72)]"
            />

            {/* Tactile halftone-dots print texture masked strictly onto Dr. Graves's lab coat & lower body */}
            <div
              aria-hidden="true"
              data-layer="halftone-dots"
              className="absolute inset-0 pointer-events-none opacity-28 mix-blend-multiply"
              style={{
                backgroundImage:
                  "radial-gradient(circle, rgba(6, 9, 13, 0.85) 1px, transparent 1.1px)",
                backgroundSize: "4.5px 4.5px",
                WebkitMaskImage: `url(${portraitSrc}), linear-gradient(to bottom, transparent 0%, transparent 46%, rgba(0,0,0,0.8) 72%, rgba(0,0,0,1) 100%)`,
                WebkitMaskPosition: "bottom right, center",
                WebkitMaskSize: "contain, 100% 100%",
                WebkitMaskRepeat: "no-repeat, no-repeat",
                WebkitMaskComposite: "source-in",
                maskImage: `url(${portraitSrc}), linear-gradient(to bottom, transparent 0%, transparent 46%, rgba(0,0,0,0.8) 72%, rgba(0,0,0,1) 100%)`,
                maskPosition: "bottom right, center",
                maskSize: "contain, 100% 100%",
                maskRepeat: "no-repeat, no-repeat",
                maskComposite: "intersect"
              }}
            />
          </div>
        ) : (
          <div className="w-32 h-44 rounded-sm border border-[#2D3B4B] bg-[#10151A]/90 flex flex-col items-center justify-center p-3 text-center">
            <span className="font-display text-xl font-bold text-[#F2F4F5] tracking-wider">
              VG
            </span>
            <span className="font-mono text-[10px] text-[#54C8FF] uppercase mt-1">
              Dr. Victor Graves
            </span>
          </div>
        )}

        {/* Brief graphic-novel comic emphasis strokes on surprise or 4th-wall breaks */}
        {showEmphasis && (
          <svg
            aria-hidden="true"
            viewBox="0 0 60 60"
            className="absolute top-3 right-0 w-10 h-10 pointer-events-none"
          >
            <g stroke="#FF5555" strokeWidth="2.6" strokeLinecap="round">
              <line x1="28" y1="22" x2="46" y2="10" />
              <line x1="34" y1="33" x2="54" y2="30" />
              <line x1="28" y1="43" x2="44" y2="50" stroke="#54C8FF" />
            </g>
          </svg>
        )}
      </motion.div>
    </div>
  );
}
