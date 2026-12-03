import { useEffect, useId, useState } from "react";
import { motion } from "motion/react";
import { normalizeExpression } from "../utils/victorGravesEngine.js";

function renderRealisticEyebrows(expr) {
  switch (expr) {
    case "mysterious-smile":
      return (
        <g fill="#05070A">
          <path d="M 85 72 C 93 69 102 70 110 73 C 102 73.5 93 73.5 85 74.5 Z" />
          <path d="M 121 71 C 130 65 141 66 149 71 C 141 68 131 69 122 74.5 Z" />
        </g>
      );
    case "serious":
      return (
        <g fill="#040608">
          <path d="M 84 71 C 94 72 103 75 111 78 L 109 81.5 C 101 77.5 92 75.5 84 74.5 Z" />
          <path d="M 120 78 C 129 74 139 71 150 70 L 149 73.5 C 139 74.5 130 77.5 122 80.5 Z" />
          <path d="M 112 75 L 112 81.5 M 117 74 L 116 81.5" stroke="#080A0D" strokeWidth="1.5" fill="none" />
        </g>
      );
    case "surprised":
      return (
        <g fill="#05070A">
          <path d="M 85 67 C 93 61 103 61 111 67 C 103 65 94 65 86 69 Z" />
          <path d="M 121 66 C 130 60 141 60 150 66 C 141 64 132 64 122 69 Z" />
        </g>
      );
    case "suspicious":
      return (
        <g fill="#040608">
          <path d="M 84 74 C 93 73 102 74 110 76 L 109 78.5 C 101 77.5 93 76.5 84 76.5 Z" />
          <path d="M 121 70 C 131 64 142 65 150 70 C 141 68 132 68 122 73.5 Z" />
        </g>
      );
    case "disappointed":
      return (
        <g fill="#05070A">
          <path d="M 85 75 C 94 73 102 71 110 69 C 103 73.5 94 75.5 86 77.5 Z" />
          <path d="M 121 69 C 130 72 139 74 149 76 C 139 76.5 130 74.5 121 72.5 Z" />
        </g>
      );
    case "subtle-laugh":
    case "explaining":
      return (
        <g fill="#05070A">
          <path d="M 86 71 C 94 66 103 66 111 70 C 103 69 94 69 86 73.5 Z" />
          <path d="M 121 70 C 130 65 141 65 150 70 C 141 68 131 69 122 72.5 Z" />
        </g>
      );
    case "neutral":
    default:
      return (
        <g fill="#05070A">
          <path d="M 85 72 C 94 69 103 70 110 73 C 102 72.5 93 72.5 85 74.5 Z" />
          <path d="M 121 73 C 130 69 140 69 150 72 C 140 71.5 131 72.5 122 75.5 Z" />
        </g>
      );
  }
}

function renderRealisticEyes(expr, isBlinking) {
  if (isBlinking) {
    return (
      <g stroke="#080A0D" strokeWidth="2.3" strokeLinecap="round" fill="none">
        <path d="M 88 86 Q 97 89.5 107 86" />
        <path d="M 125 86 Q 135 89.5 145 86" />
        <path d="M 89 90.5 Q 97 93.5 105 91.5" stroke="#3F2B24" strokeWidth="1.1" opacity="0.75" />
        <path d="M 126 91.5 Q 135 93.5 144 90.5" stroke="#3F2B24" strokeWidth="1.1" opacity="0.75" />
      </g>
    );
  }

  const narrowLeft = expr === "suspicious" || expr === "subtle-laugh" || expr === "serious";
  const narrowRight = expr === "subtle-laugh" || expr === "serious";
  const wide = expr === "surprised";
  const weary = expr === "disappointed";

  const leftTopY = wide ? 81 : narrowLeft ? 84.2 : weary ? 84.6 : 82.8;
  const rightTopY = wide ? 80.8 : narrowRight ? 84.2 : weary ? 84.6 : 82.6;
  const botY = wide ? 90.2 : narrowLeft ? 88.6 : 89.2;
  const irisTone = expr === "serious" || expr === "suspicious" ? "#3B5760" : "#25434F";

  return (
    <g>
      <path d="M 86 82 C 92 78 102 78 108 82" stroke="#3B2720" strokeWidth="1.4" fill="none" opacity="0.82" />
      <path d="M 124 82 C 130 78 140 78 147 82" stroke="#2D1E19" strokeWidth="1.4" fill="none" opacity="0.82" />
      <path d="M 87 92 Q 97 95.5 106 92" stroke="#3D2922" strokeWidth="1.2" fill="none" opacity="0.78" />
      <path d="M 125 92 Q 135 95.5 145 92" stroke="#30201A" strokeWidth="1.2" fill="none" opacity="0.78" />

      {/* Left Eye */}
      <path
        d={`M 87 86 Q 97 ${leftTopY} 107 86 Q 97 ${botY} 87 86 Z`}
        fill="#ECEFF2"
        stroke="#06080B"
        strokeWidth="1.7"
      />
      <path d={`M 88 85.4 Q 97 ${leftTopY + 1} 106 85.4`} stroke="#7D8995" strokeWidth="1.2" fill="none" />
      <circle cx="96" cy="86" r={wide ? 2.6 : 3.1} fill={irisTone} />
      <circle cx="96" cy="86" r="1.6" fill="#06080B" />
      <circle cx="94.9" cy="84.8" r="0.95" fill="#FFFFFF" />
      <path d={`M 86.5 85.6 Q 97 ${leftTopY - 0.8} 107.5 85.6`} stroke="#05070A" strokeWidth="2.4" fill="none" />

      {/* Right Eye */}
      <path
        d={`M 125 86 Q 135 ${rightTopY} 145 86 Q 135 ${botY} 125 86 Z`}
        fill="#E2E7EC"
        stroke="#06080B"
        strokeWidth="1.7"
      />
      <path d={`M 126 85.4 Q 135 ${rightTopY + 1} 144 85.4`} stroke="#717D88" strokeWidth="1.2" fill="none" />
      <circle cx="133.5" cy="86" r={wide ? 2.7 : 3.2} fill={irisTone} />
      <circle cx="133.5" cy="86" r="1.65" fill="#06080B" />
      <circle cx="132.4" cy="84.8" r="0.95" fill="#FFFFFF" />
      <path d={`M 124.5 85.6 Q 135 ${rightTopY - 0.8} 145.5 85.6`} stroke="#05070A" strokeWidth="2.4" fill="none" />

      <path d="M 83 87 L 86 86 M 146 86 L 149 87" stroke="#3B2821" strokeWidth="1.1" opacity="0.7" />
    </g>
  );
}

function renderRealisticMouth(expr, speakPhase) {
  if (speakPhase > 0 && expr !== "surprised") {
    const height = speakPhase === 2 ? 3.8 : 2.2;
    return (
      <g>
        <path
          d={`M 103 116 Q 113 ${114 - height * 0.4} 124 116 Q 113 ${117.5 + height} 103 116 Z`}
          fill="#150709"
          stroke="#05070A"
          strokeWidth="1.7"
        />
        <path d="M 106 115.2 L 120 115.2" stroke="#DFE4EA" strokeWidth="1.15" strokeLinecap="round" />
      </g>
    );
  }

  switch (expr) {
    case "mysterious-smile":
      return (
        <g>
          <path d="M 103 116.5 Q 114 118 125 113.5" stroke="#080A0D" strokeWidth="2.0" fill="none" strokeLinecap="round" />
          <path d="M 108 119 Q 114 120 120 118" stroke="#6E4B3E" strokeWidth="1.1" fill="none" />
        </g>
      );
    case "serious":
      return (
        <g>
          <path d="M 103 116.5 L 123 116" stroke="#07090C" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M 107 119 Q 113 120 119 119" stroke="#5E3F35" strokeWidth="1.1" fill="none" />
        </g>
      );
    case "surprised":
      return (
        <ellipse cx="113" cy="117" rx="3.8" ry="4.1" fill="#150709" stroke="#06080B" strokeWidth="1.9" />
      );
    case "suspicious":
      return (
        <path d="M 103 116.8 Q 113 115 123 116.8" stroke="#080A0D" strokeWidth="2.0" fill="none" strokeLinecap="round" />
      );
    case "explaining":
      return (
        <g>
          <path d="M 104 115.5 Q 113.5 120.5 123 115.5 Q 113.5 114.2 104 115.5 Z" fill="#18080A" stroke="#06080B" strokeWidth="1.7" />
          <path d="M 107 115.5 L 119 115.5" stroke="#DFE4EA" strokeWidth="0.95" />
        </g>
      );
    case "disappointed":
      return (
        <path d="M 103 117.5 Q 113 114 124 118.2" stroke="#080A0D" strokeWidth="2.0" fill="none" strokeLinecap="round" />
      );
    case "subtle-laugh":
      return (
        <g>
          <path d="M 102 114.5 Q 113.5 121.5 125 114 Q 113.5 116.2 102 114.5 Z" fill="#EAEFF4" stroke="#06080B" strokeWidth="1.8" />
        </g>
      );
    case "neutral":
    default:
      return (
        <g>
          <path d="M 104 116.5 Q 113.5 117.4 123 116.2" stroke="#080A0D" strokeWidth="2.0" fill="none" strokeLinecap="round" />
          <path d="M 108 119 Q 113 120 118 119" stroke="#68473C" strokeWidth="1.0" fill="none" />
        </g>
      );
  }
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
  const [isBlinking, setIsBlinking] = useState(false);
  const [speakPhase, setSpeakPhase] = useState(0);

  useEffect(() => {
    if (reducedMotion) {
      setIsBlinking(false);
      return undefined;
    }
    let blinkTimeout;
    let closeTimeout;
    const scheduleBlink = () => {
      const delay = 2900 + Math.floor(Math.random() * 2100);
      blinkTimeout = window.setTimeout(() => {
        setIsBlinking(true);
        closeTimeout = window.setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, 125);
      }, delay);
    };
    scheduleBlink();
    return () => {
      window.clearTimeout(blinkTimeout);
      window.clearTimeout(closeTimeout);
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (!isSpeaking || reducedMotion) {
      setSpeakPhase(0);
      return undefined;
    }
    let tick = 0;
    const timer = window.setInterval(() => {
      tick = (tick + 1) % 3;
      setSpeakPhase(tick);
    }, 150);
    return () => window.clearInterval(timer);
  }, [isSpeaking, reducedMotion]);

  const noirFilterId = `graphic-novel-noir-${uid}`;
  const halftonePatternId = `halftone-dots-${uid}`;
  const coatHalftoneMaskId = `halftone-dots-coat-mask-${uid}`;
  const coatMaskGradId = `halftone-dots-grad-${uid}`;
  const coatWarmGradId = `graves-noir-coat-warm-${uid}`;
  const coatShadowGradId = `graves-noir-coat-shadow-${uid}`;
  const skinGradId = `graves-noir-skin-${uid}`;
  const hairGradId = `graves-noir-hair-${uid}`;
  const lensGradId = `graves-noir-lens-${uid}`;
  const auraGradId = `graves-noir-aura-${uid}`;

  const pointArmAngle =
    pointingDirection === "left"
      ? 14
      : pointingDirection === "up-left"
      ? 36
      : pointingDirection === "up"
      ? 56
      : 0;
  const isPointing = pointingDirection !== "none";

  return (
    <svg
      viewBox="0 0 264 292"
      role="img"
      data-filter="graphic-novel-noir"
      aria-label={`Dr. Victor Graves (${normalizedExpr.replace("-", " ")})`}
      className={`select-none overflow-visible pointer-events-none ${className}`}
    >
      <defs>
        {/* Tactile Graphic-Novel-Noir Filter: heightened ink contrast, noir tone grade, and crisp hard-ink rim shadow */}
        <filter id={noirFilterId} x="-12%" y="-10%" width="128%" height="124%">
          <feColorMatrix type="saturate" values="0.84" result="noirTone" />
          <feComponentTransfer in="noirTone" result="noirContrast">
            <feFuncR type="linear" slope="1.1" intercept="-0.04" />
            <feFuncG type="linear" slope="1.1" intercept="-0.04" />
            <feFuncB type="linear" slope="1.08" intercept="-0.03" />
          </feComponentTransfer>
          <feDropShadow dx="-2.5" dy="2.5" stdDeviation="0.6" floodColor="#030508" floodOpacity="0.92" />
        </filter>

        {/* Ben-Day Halftone-Dots Pattern for Print Comic Shading */}
        <pattern id={halftonePatternId} width="4.4" height="4.4" patternUnits="userSpaceOnUse" patternTransform="rotate(22)">
          <circle cx="2.2" cy="2.2" r="1.15" fill="#05080B" opacity="0.58" />
        </pattern>

        {/* Gradient + Luminance Mask for the Halftone-Dots Coat Layer */}
        <linearGradient id={coatMaskGradId} x1="0%" y1="15%" x2="100%" y2="90%">
          <stop offset="0%" stopColor="#1A1A1A" />
          <stop offset="42%" stopColor="#8A8A8A" />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>
        <mask id={coatHalftoneMaskId} maskUnits="userSpaceOnUse" x="30" y="120" width="210" height="175">
          <rect x="30" y="120" width="210" height="175" fill={`url(#${coatMaskGradId})`} />
        </mask>

        <linearGradient id={coatWarmGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ECE7D2" />
          <stop offset="48%" stopColor="#C8CCC0" />
          <stop offset="100%" stopColor="#6D847E" />
        </linearGradient>
        <linearGradient id={coatShadowGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#687F7B" />
          <stop offset="52%" stopColor="#405857" />
          <stop offset="100%" stopColor="#202F31" />
        </linearGradient>
        <linearGradient id={skinGradId} x1="0%" y1="15%" x2="100%" y2="85%">
          <stop offset="0%" stopColor="#E4B696" />
          <stop offset="54%" stopColor="#C48968" />
          <stop offset="100%" stopColor="#7C4D3C" />
        </linearGradient>
        <linearGradient id={hairGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1A2128" />
          <stop offset="45%" stopColor="#0C1015" />
          <stop offset="100%" stopColor="#040608" />
        </linearGradient>
        <linearGradient id={lensGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#A6F4FF" stopOpacity="0.28" />
          <stop offset="50%" stopColor="#54C8FF" stopOpacity="0.07" />
          <stop offset="100%" stopColor="#061016" stopOpacity="0.24" />
        </linearGradient>
        <radialGradient id={auraGradId} cx="48%" cy="50%" r="52%">
          <stop offset="0%" stopColor="#65D6A4" stopOpacity="0.16" />
          <stop offset="52%" stopColor="#54C8FF" stopOpacity="0.09" />
          <stop offset="100%" stopColor="#080A0D" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Subtle ambient lab rim behind silhouette — zero background box */}
      <ellipse cx="132" cy="158" rx="108" ry="116" fill={`url(#${auraGradId})`} />

      {/* Main animated half-body rig wrapped in Graphic-Novel-Noir Filter */}
      <motion.g
        filter={`url(#${noirFilterId})`}
        animate={
          reducedMotion
            ? undefined
            : {
                y: isSpeaking ? [0, -2.2, 0] : [0, -1.5, 0]
              }
        }
        transition={
          reducedMotion
            ? undefined
            : {
                duration: isSpeaking ? 1.9 : 4.1,
                repeat: Infinity,
                ease: "easeInOut"
              }
        }
      >
        {/* Neck & heavy chiaroscuro ink shadow */}
        <path
          d="M 101 128 L 103 162 L 149 162 L 145 120 Z"
          fill={`url(#${skinGradId})`}
          stroke="#05070A"
          strokeWidth="3.0"
        />
        <path d="M 104 134 C 119 146 134 144 146 126 L 146 152 L 104 154 Z" fill="#171010" opacity="0.62" />
        <path d="M 116 144 L 126 158 M 112 148 L 121 159" stroke="#06080B" strokeWidth="1.6" />

        {/* Dark inner undershirt */}
        <path
          d="M 92 156 Q 123 149 156 158 L 164 288 L 84 288 Z"
          fill="#0B0F14"
          stroke="#05070A"
          strokeWidth="3.0"
        />
        <path d="M 109 156 L 117 194 L 128 155" fill="#161E26" stroke="#05070A" strokeWidth="2.1" />
        <path d="M 122 178 L 122 288" stroke="#1E2730" strokeWidth="1.6" />

        {/* Right/Back Shaded Shoulder & Lab Coat Back Fold with Heavy Noir Ink Outline */}
        <path
          d="M 151 135 C 194 148 214 190 214 288 L 140 288 L 143 162 Z"
          fill={`url(#${coatShadowGradId})`}
          stroke="#05070A"
          strokeWidth="3.4"
          strokeLinejoin="round"
        />

        {/* Hard Cel-Shaded Noir Ink Pocket on Back Coat */}
        <path
          d="M 176 164 C 202 186 210 226 208 286 L 182 286 C 186 238 182 194 168 164 Z"
          fill="#090D12"
          opacity="0.48"
        />

        {/* Tactile Halftone-Dots Layer Mask on Shaded Coat Back */}
        <path
          d="M 151 135 C 194 148 214 190 214 288 L 140 288 L 143 162 Z"
          fill={`url(#${halftonePatternId})`}
          mask={`url(#${coatHalftoneMaskId})`}
        />

        {/* Intensified Coat Crease & Seam Ink Lines */}
        <path d="M 162 178 C 175 202 181 232 179 264" stroke="#05070A" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <path d="M 176 168 C 192 192 200 226 198 272" stroke="#05070A" strokeWidth="2.1" fill="none" strokeLinecap="round" />
        <path d="M 149 218 L 175 244 M 153 230 L 170 247" stroke="#05070A" strokeWidth="1.8" opacity="0.92" />

        {/* Iconic Circular White & Crimson Lab Patch on Upper Sleeve */}
        <g transform="translate(182, 206) rotate(-10)">
          <circle cx="0" cy="0" r="14" fill="#CED2C8" stroke="#06080B" strokeWidth="2.2" />
          <circle cx="0" cy="0" r="11.5" fill="none" stroke="#8C232A" strokeWidth="2.5" />
          <rect x="-5.5" y="-5.5" width="11" height="11" fill="none" stroke="#080B0F" strokeWidth="1.9" />
          <circle cx="0" cy="0" r="2.2" fill="#8C232A" />
        </g>

        {/* Left/Front Lit Lab Coat Body & Tall Popped Collar */}
        <path
          d="M 79 156 L 105 146 L 116 218 L 114 288 L 62 288 C 62 234 67 190 79 156 Z"
          fill={`url(#${coatWarmGradId})`}
          stroke="#05070A"
          strokeWidth="3.3"
          strokeLinejoin="round"
        />
        {/* Halftone-Dots Layer Mask applied cleanly over Front Lab Coat */}
        <path
          d="M 79 156 L 105 146 L 116 218 L 114 288 L 62 288 C 62 234 67 190 79 156 Z"
          fill={`url(#${halftonePatternId})`}
          mask={`url(#${coatHalftoneMaskId})`}
        />

        {/* Tall Folded Lab Coat Collar + Halftone-Dots Shade + Deep Noir Under-Collar Ink */}
        <path
          d="M 102 144 L 83 176 L 102 188 L 92 206 L 116 226 L 112 158 Z"
          fill="#EAE6D4"
          stroke="#05070A"
          strokeWidth="2.9"
          strokeLinejoin="round"
        />
        <path
          d="M 102 144 L 83 176 L 102 188 L 92 206 L 116 226 L 112 158 Z"
          fill={`url(#${halftonePatternId})`}
          mask={`url(#${coatHalftoneMaskId})`}
        />
        <path
          d="M 145 128 C 158 132 169 144 174 156 L 154 178 L 138 198 L 135 224 L 154 202 L 166 196 L 145 154 Z"
          fill="#637B76"
          stroke="#05070A"
          strokeWidth="2.9"
          strokeLinejoin="round"
        />
        <path
          d="M 145 128 C 158 132 169 144 174 156 L 154 178 L 138 198 L 135 224 L 154 202 L 166 196 L 145 154 Z"
          fill={`url(#${halftonePatternId})`}
          mask={`url(#${coatHalftoneMaskId})`}
        />

        {/* Hard-edged Ink Creases & Cross-Hatching on Front Coat */}
        <path d="M 77 214 L 105 232 M 71 246 L 103 258 M 89 194 L 85 276" stroke="#05070A" strokeWidth="2.0" fill="none" strokeLinecap="round" />
        <path d="M 96 205 L 113 222 L 104 226 Z" fill="#06080B" opacity="0.72" />
        <path d="M 81 160 C 69 194 65 234 64 282" stroke="#F6F2DD" strokeWidth="2.0" fill="none" opacity="0.82" />

        {/* Breast Pocket + Metallic Pens */}
        <g transform="translate(132, 232) rotate(-8)">
          <path d="M 0 4 L 28 0 L 29 30 L 1 34 Z" fill="#5A726D" stroke="#05070A" strokeWidth="2.4" />
          <rect x="6" y="-15" width="4.5" height="21" rx="1" fill="#11161C" stroke="#05070A" strokeWidth="1.7" />
          <rect x="13" y="-12" width="4" height="18" rx="1" fill="#ADB9C2" stroke="#05070A" strokeWidth="1.7" />
          <rect x="14" y="-11" width="2" height="5" fill="#9E2A31" />
        </g>

        {/* Muted Realistic Facility ID Tag */}
        <g transform="translate(88, 224) rotate(5)">
          <rect x="6" y="-5" width="7" height="6" fill="#2A343E" stroke="#05070A" strokeWidth="1.6" />
          <rect x="0" y="0" width="18" height="24" rx="1.5" fill="#1D252D" stroke="#05070A" strokeWidth="2.1" />
          <rect x="2" y="2" width="14" height="3.5" fill="#9B232B" />
          <rect x="2.5" y="8" width="5.5" height="7" fill="#465664" />
          <line x1="10" y1="9" x2="15" y2="9" stroke="#C8CFD6" strokeWidth="1.2" />
          <line x1="10" y1="12.5" x2="14.5" y2="12.5" stroke="#9AA5B0" strokeWidth="1.1" />
          <line x1="2.5" y1="19" x2="15" y2="19" stroke="#85929E" strokeWidth="1" strokeDasharray="2 1" />
        </g>

        {/* Front Arm with Halftone-Dots Coat Mask & Bold Ink Linework */}
        <motion.g
          style={{ originX: isPointing ? "80px" : "92px", originY: isPointing ? "164px" : "204px" }}
          animate={
            reducedMotion
              ? { rotate: isPointing ? pointArmAngle : 0 }
              : {
                  rotate: isPointing
                    ? [pointArmAngle - 1.5, pointArmAngle + 1.5, pointArmAngle - 1.5]
                    : normalizedExpr === "explaining"
                    ? [-3, 1.5, -3]
                    : [0, 1.2, 0]
                }
          }
          transition={
            reducedMotion
              ? { duration: 0.2 }
              : {
                  duration: isPointing ? 1.8 : 3.6,
                  repeat: Infinity,
                  ease: "easeInOut"
                }
          }
        >
          {isPointing ? (
            <g>
              <path
                d="M 80 158 C 58 164 42 182 32 206 L 56 218 L 84 188 Z"
                fill={`url(#${coatWarmGradId})`}
                stroke="#05070A"
                strokeWidth="3.0"
                strokeLinejoin="round"
              />
              <path
                d="M 80 158 C 58 164 42 182 32 206 L 56 218 L 84 188 Z"
                fill={`url(#${halftonePatternId})`}
                mask={`url(#${coatHalftoneMaskId})`}
              />
              <path d="M 66 175 L 45 204 M 72 181 L 52 209" stroke="#05070A" strokeWidth="1.9" strokeLinecap="round" />
              <path
                d="M 35 202 L 18 190 L 14 195 L 28 212 L 42 219 L 55 210 L 52 200 Z"
                fill={`url(#${skinGradId})`}
                stroke="#05070A"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <path
                d="M 21 191 L 4 176 C 1 174 5 170 9 173 L 28 187"
                fill="#DDA988"
                stroke="#05070A"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path d="M 9 175 L 22 186" stroke="#A6F4FF" strokeWidth="1" opacity="0.7" />
            </g>
          ) : (
            <g>
              <path
                d="M 79 192 C 58 218 54 252 66 266 L 96 264 L 105 224 L 84 236 C 78 226 83 206 94 194 Z"
                fill={`url(#${coatWarmGradId})`}
                stroke="#05070A"
                strokeWidth="3.0"
                strokeLinejoin="round"
              />
              <path
                d="M 79 192 C 58 218 54 252 66 266 L 96 264 L 105 224 L 84 236 C 78 226 83 206 94 194 Z"
                fill={`url(#${halftonePatternId})`}
                mask={`url(#${coatHalftoneMaskId})`}
              />
              <path d="M 64 226 L 86 242 M 66 248 L 94 256 M 74 239 L 86 247" stroke="#05070A" strokeWidth="2.0" strokeLinecap="round" />
              <path
                d="M 73 182 C 68 175 74 166 84 167 L 95 173 C 99 180 96 194 87 198 L 76 195 Z"
                fill={`url(#${skinGradId})`}
                stroke="#05070A"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <path d="M 78 173 L 89 178 M 77 180 L 89 184 M 78 187 L 87 190" stroke="#4D2F26" strokeWidth="1.4" strokeLinecap="round" />
              <g transform="translate(79, 152) rotate(22)">
                <rect x="0" y="0" width="4" height="36" rx="1" fill="#C7D1D9" stroke="#05070A" strokeWidth="1.7" />
                <polygon points="0.6,36 3.4,36 2,46" fill="#1F2730" stroke="#05070A" strokeWidth="1.3" />
                <rect x="0.8" y="2" width="2.2" height="8" fill="#54C8FF" opacity="0.55" />
              </g>
            </g>
          )}
        </motion.g>

        {/* Foreground resting sleeve along bottom edge + Halftone Mask */}
        <path
          d="M 52 272 C 74 260 112 260 132 276 L 130 288 L 48 288 Z"
          fill={`url(#${coatShadowGradId})`}
          stroke="#05070A"
          strokeWidth="3.0"
        />
        <path
          d="M 52 272 C 74 260 112 260 132 276 L 130 288 L 48 288 Z"
          fill={`url(#${halftonePatternId})`}
          mask={`url(#${coatHalftoneMaskId})`}
        />

        {/* Head, 3/4 Angular Jaw, Natural Scruffy Beard, Glasses & Wild Curly Hair */}
        <motion.g
          style={{ originX: "120px", originY: "130px" }}
          animate={
            reducedMotion
              ? undefined
              : {
                  rotate: isSpeaking
                    ? [-1.2, 0.7, -0.9]
                    : normalizedExpr === "suspicious"
                    ? -2.1
                    : [-0.5, 0.7, -0.5]
                }
          }
          transition={
            reducedMotion
              ? undefined
              : {
                  duration: isSpeaking ? 1.6 : 4.5,
                  repeat: Infinity,
                  ease: "easeInOut"
                }
          }
        >
          {/* Detailed Right Ear tucked beside sideburn */}
          <path d="M 147 84 C 155 82 158 101 148 106" fill="#B57E62" stroke="#05070A" strokeWidth="2.5" />
          <path d="M 149 89 C 152 90 152 98 148 100" stroke="#3D241C" strokeWidth="1.5" fill="none" />

          {/* Sharp 3/4 Angular Skull, Cheekbones & Jaw */}
          <path
            d="M 83 68 C 84 41 149 39 150 68 L 149 101 C 147 119 129 137 114 138 C 98 137 86 123 84 104 Z"
            fill={`url(#${skinGradId})`}
            stroke="#05070A"
            strokeWidth="2.9"
            strokeLinejoin="round"
          />

          {/* Noir Chiaroscuro Facial Cel Shadow & Halftone Ink Hatch */}
          <path
            d="M 131 61 L 148 66 L 147 101 C 145 117 129 133 115 135 C 125 122 132 107 132 89 Z"
            fill="#4B2E24"
            opacity="0.62"
          />
          <path d="M 132 66 L 148 70 L 145 106 L 128 128 Z" fill={`url(#${halftonePatternId})`} opacity="0.55" />

          {/* Cheekbone & temple ink hatching */}
          <path d="M 88 99 L 96 105" stroke="#4D3026" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M 139 100 L 129 107" stroke="#2D1A14" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M 93 61 Q 110 57 132 61" stroke="#4F3228" strokeWidth="1.1" fill="none" opacity="0.7" />

          {/* Natural Scruffy Textured Beard blending up into sideburns */}
          <path
            d="M 147 86 L 142 96 C 140 107 136 116 129 120 L 125 112 C 117 110 108 110 100 113 L 94 119 C 89 114 86 107 85 99 L 84 111 C 87 128 100 140 114 141 C 130 140 144 127 148 108 Z"
            fill="#0A0D12"
            stroke="#040608"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M 87 104 L 89 114 M 93 122 L 96 129 M 101 127 L 104 134 M 111 129 L 112 137 M 120 128 L 119 136 M 131 122 L 128 131 M 140 112 L 137 122"
            stroke="#29323C"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <ellipse cx="113.5" cy="123" rx="5" ry="2.2" fill="#BE8669" opacity="0.72" />

          {/* Aquiline Realistic Nose with Hard Noir Shadow Edge */}
          <path
            d="M 112 82 L 108 102 L 116 105 L 120 102"
            fill="none"
            stroke="#05070A"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M 112 84 L 109 101 L 118 103 L 115 85 Z" fill="#633D2E" opacity="0.52" />
          <path d="M 110 83 L 107 99" stroke="#F5D5B8" strokeWidth="1.2" opacity="0.65" />

          {/* Facial Expressions */}
          {renderRealisticEyebrows(normalizedExpr)}
          {renderRealisticEyes(normalizedExpr, isBlinking)}
          {renderRealisticMouth(normalizedExpr, speakPhase)}

          {/* Mustache Framing */}
          <path
            d="M 98 113 C 104 108 122 108 128 114 C 124 112 117 111 113 112 C 108 111 102 112 98 113 Z"
            fill="#0A0D12"
            stroke="#040608"
            strokeWidth="1.7"
          />

          {/* Rectangular Dark-Framed Glasses with Monitor Glare */}
          <g>
            <path
              d="M 83 77 L 110 78 L 108 94 C 102 96 89 95 84 92 Z"
              fill={`url(#${lensGradId})`}
              stroke="#05070A"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path
              d="M 120 78 L 148 77 L 147 92 C 141 95 128 96 122 94 Z"
              fill={`url(#${lensGradId})`}
              stroke="#05070A"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path d="M 110 80 Q 115 78 120 80" stroke="#05070A" strokeWidth="2.9" fill="none" />
            <path d="M 147 81 L 153 82" stroke="#05070A" strokeWidth="2.7" />
            <path d="M 86 80 L 94 92 M 124 80 L 132 92" stroke="#A8F5FF" strokeWidth="1.2" opacity="0.52" />
            <path d="M 84 77 L 110 78 M 120 78 L 148 77" stroke="#54C8FF" strokeWidth="0.8" opacity="0.45" />
          </g>

          {/* Dense Wild Curly Dark Hair with Heavy Comic Ink Silhouette */}
          <path
            d="M 80 80 C 71 62 76 41 94 27 C 106 14 134 14 149 26 C 165 34 170 57 163 80 L 152 89 L 151 73 C 147 61 139 54 131 55 L 124 47 L 116 58 L 108 48 L 101 60 L 93 52 L 86 67 Z"
            fill={`url(#${hairGradId})`}
            stroke="#040608"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path
            d="M 92 45 C 83 56 84 66 91 73 C 88 64 90 54 96 47 Z"
            fill="#0F141A"
            stroke="#040608"
            strokeWidth="1.9"
          />
          <path
            d="M 107 41 C 102 53 104 65 111 70 C 108 60 110 50 115 43 Z"
            fill="#0D1117"
            stroke="#040608"
            strokeWidth="1.9"
          />
          <path
            d="M 127 43 C 132 53 137 61 144 65 C 139 56 135 48 132 41 Z"
            fill="#0D1117"
            stroke="#040608"
            strokeWidth="1.7"
          />
          <path d="M 78 48 Q 74 40 83 36 M 97 23 Q 110 13 124 18 M 144 24 Q 158 27 162 40" stroke="#040608" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <path d="M 84 37 Q 106 20 133 22" stroke="#65D6A4" strokeWidth="1.1" fill="none" opacity="0.5" />
          <path d="M 146 28 Q 160 39 161 59" stroke="#54C8FF" strokeWidth="1.1" fill="none" opacity="0.4" />

          {/* Comic Visual Emphasis Spark (on surprises or 4th-wall breaks) */}
          {showEmphasis && (
            <g stroke="#FF5555" strokeWidth="2.5" strokeLinecap="round">
              <line x1="166" y1="37" x2="178" y2="28" />
              <line x1="171" y1="49" x2="184" y2="47" />
              <line x1="166" y1="61" x2="177" y2="66" stroke="#54C8FF" />
            </g>
          )}
        </motion.g>
      </motion.g>
    </svg>
  );
}
