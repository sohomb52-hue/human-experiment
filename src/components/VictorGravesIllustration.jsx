import { useEffect, useId, useState } from "react";
import { motion } from "motion/react";
import { normalizeExpression } from "../utils/victorGravesEngine.js";

/*
 * 3/4 Anatomical Coordinate System (viewBox 0 0 320 340)
 * Head turned ~18 deg toward viewer's left (facing speech bubble / monitor):
 *   Far-side eye center:  (124, 92)  — foreshortened horizontally
 *   Near-side eye center: (162, 93)  — full breadth
 *   Nasal bridge & tip:   (139 -> 133, 92 -> 114)
 *   Philtrum / Mouth:     (128..154, 128)
 *   Ear (near mastoid):   (194, 93..119)
 */

function renderAnatomicalEyebrows(expr) {
  switch (expr) {
    case "mysterious-smile":
      return (
        <g fill="#0A0D12">
          {/* Far brow subtly lowered, near brow knowingly arched */}
          <path d="M 114 81 C 120 79 128 79.5 135 82.5 C 128 82 120 82 114 83 Z" />
          <path d="M 149 81 C 158 75.5 169 75.5 178 80.5 C 169 78.2 159 79 150 83.5 Z" />
        </g>
      );
    case "serious":
      return (
        <g fill="#080B0E">
          <path d="M 113 81 C 121 82 129 84.5 136 87 L 134 89.5 C 127 86.8 120 85 113 84 Z" />
          <path d="M 147 87 C 156 83.5 167 80.5 179 80 L 177.5 83 C 167 83.5 157 86 149 89.5 Z" />
          {/* Corrugator / glabella tension lines */}
          <path d="M 138 83 L 137.5 89.5 M 143 82 L 142 89" stroke="#2D1B16" strokeWidth="1.2" fill="none" />
        </g>
      );
    case "surprised":
      return (
        <g fill="#0A0D12">
          <path d="M 114 76.5 C 121 71.5 129 72 136 77.5 C 129 75 121 75 115 79 Z" />
          <path d="M 149 77 C 158 70.5 170 71 178 77.5 C 170 74.2 159 74.5 150 79.5 Z" />
        </g>
      );
    case "suspicious":
      return (
        <g fill="#080B0E">
          <path d="M 113 83.5 C 121 82.5 129 83.5 136 85.5 L 135 87.8 C 128 86.2 120 85.5 113 85.5 Z" />
          <path d="M 148 80.5 C 158 74.5 170 75 179 80 C 170 77.8 159 78.2 150 83 Z" />
          <path d="M 139 83 L 139 88" stroke="#36211B" strokeWidth="1.1" fill="none" />
        </g>
      );
    case "disappointed":
      return (
        <g fill="#0A0D12">
          <path d="M 114 84 C 122 82.5 129 80.5 136 79 C 129 82.8 122 84.5 115 86 Z" />
          <path d="M 149 79.5 C 158 82.5 168 84 178 85.5 C 168 86 158 84.2 149 82 Z" />
        </g>
      );
    case "subtle-laugh":
    case "explaining":
      return (
        <g fill="#0A0D12">
          <path d="M 114 80 C 121 76 129 76.5 136 80.5 C 129 78.8 121 79 114 82 Z" />
          <path d="M 149 80 C 158 75 169 75.5 178 80 C 169 77.8 159 78.5 150 82.5 Z" />
        </g>
      );
    case "neutral":
    default:
      return (
        <g fill="#0A0D12">
          <path d="M 114 81.5 C 121 79.2 129 79.5 136 82.5 C 129 81.5 121 81.5 114 83.5 Z" />
          <path d="M 149 82.5 C 158 78.5 169 78.8 178 82 C 169 80.8 159 81.5 150 84.5 Z" />
        </g>
      );
  }
}

function renderAnatomicalEyes(expr, isBlinking) {
  if (isBlinking) {
    return (
      <g stroke="#141114" strokeWidth="1.9" strokeLinecap="round" fill="none">
        {/* Realistic closed upper eyelid curve + orbital crease */}
        <path d="M 116 92.5 Q 124 95 132 92.5" />
        <path d="M 151 92.8 Q 162 95.8 173 92.5" />
        <path d="M 117 95.5 Q 124 97.8 131 95.8" stroke="#5E4036" strokeWidth="0.9" opacity="0.65" />
        <path d="M 152 96.2 Q 162 98.5 172 95.8" stroke="#52372E" strokeWidth="0.9" opacity="0.65" />
      </g>
    );
  }

  const squintFar = expr === "suspicious" || expr === "subtle-laugh" || expr === "serious";
  const squintNear = expr === "subtle-laugh" || expr === "serious";
  const wide = expr === "surprised";
  const weary = expr === "disappointed";

  const farTop = wide ? 87.5 : squintFar ? 90.2 : weary ? 90.6 : 89.0;
  const nearTop = wide ? 87.2 : squintNear ? 90.0 : weary ? 90.4 : 88.6;
  const farBot = wide ? 95.8 : squintFar ? 94.0 : 94.8;
  const nearBot = wide ? 96.4 : squintNear ? 94.2 : 95.2;
  const irisColor = expr === "serious" || expr === "suspicious" ? "#3A545D" : "#284857";

  return (
    <g>
      {/* Supraorbital upper eyelid fold & tired researcher tear-trough contour */}
      <path d="M 116 88.5 Q 124 85 133 88.5" stroke="#5C3E34" strokeWidth="1.05" fill="none" opacity="0.72" />
      <path d="M 150 88.5 Q 162 84.5 174 88.5" stroke="#4D332B" strokeWidth="1.1" fill="none" opacity="0.74" />
      <path d="M 117 97.5 Q 124 100 132 97.5" stroke="#6B493E" strokeWidth="1.0" fill="none" opacity="0.62" />
      <path d="M 151 98 Q 162 101 173 97.8" stroke="#5E3F35" strokeWidth="1.05" fill="none" opacity="0.68" />

      {/* Far-side Eye (Foreshortened width = 16px) */}
      <path
        d={`M 116 92.2 Q 124 ${farTop} 132 92.2 Q 124 ${farBot} 116 92.2 Z`}
        fill="#EDEFF1"
        stroke="#0A0C10"
        strokeWidth="1.25"
      />
      <path d={`M 117 91.8 Q 124 ${farTop + 1} 131 91.8`} stroke="#9BA4AE" strokeWidth="1.2" fill="none" />
      <circle cx="123.2" cy="92.1" r={wide ? 2.4 : 2.85} fill={irisColor} />
      <circle cx="123.2" cy="92.1" r="1.45" fill="#07090C" />
      <circle cx="122.1" cy="91.0" r="0.85" fill="#FFFFFF" />
      <path d={`M 115.5 92.0 Q 124 ${farTop - 0.6} 132.5 92.0`} stroke="#07090C" strokeWidth="2.0" fill="none" />

      {/* Near-side Eye (Full 3/4 width = 22px) */}
      <path
        d={`M 150.5 92.4 Q 161.5 ${nearTop} 173 92.2 Q 161.5 ${nearBot} 150.5 92.4 Z`}
        fill="#E5E9EC"
        stroke="#0A0C10"
        strokeWidth="1.3"
      />
      {/* Subtle medial canthus (inner eye corner) */}
      <circle cx="151.5" cy="92.4" r="1.0" fill="#A97468" opacity="0.7" />
      <path d={`M 151.5 91.9 Q 161.5 ${nearTop + 1.1} 172 91.8`} stroke="#8E98A2" strokeWidth="1.2" fill="none" />
      <circle cx="160.2" cy="92.3" r={wide ? 2.6 : 3.1} fill={irisColor} />
      <circle cx="160.2" cy="92.3" r="1.55" fill="#07090C" />
      <circle cx="159.0" cy="91.1" r="0.9" fill="#FFFFFF" />
      <path d={`M 150 92.1 Q 161.5 ${nearTop - 0.7} 173.5 92.0`} stroke="#07090C" strokeWidth="2.1" fill="none" />

      {/* Natural outer lateral canthus crow's lines */}
      <path d="M 174 92.2 L 177.5 91.2 M 174 93.8 L 177 94.5" stroke="#5E4036" strokeWidth="0.9" opacity="0.65" />
    </g>
  );
}

function renderAnatomicalMouth(expr, speakPhase) {
  if (speakPhase > 0 && expr !== "surprised") {
    const openH = speakPhase === 2 ? 3.9 : 2.1;
    return (
      <g>
        <path
          d={`M 129 128.5 Q 140 ${126.2 - openH * 0.35} 153 128 Q 140 ${130 + openH} 129 128.5 Z`}
          fill="#1B0A0D"
          stroke="#090B0E"
          strokeWidth="1.35"
        />
        <path d="M 132 127.8 L 149 127.6" stroke="#DFE3E7" strokeWidth="1.05" strokeLinecap="round" />
        {/* Lower lip vermilion contour beneath opening */}
        <path d={`M 134 ${131.5 + openH * 0.7} Q 141 ${133 + openH * 0.7} 148 ${131 + openH * 0.7}`} stroke="#9B6759" strokeWidth="1.1" fill="none" />
      </g>
    );
  }

  switch (expr) {
    case "mysterious-smile":
      return (
        <g>
          <path d="M 129 128.5 Q 141 129.8 153.5 125.2" stroke="#180F0F" strokeWidth="1.65" fill="none" strokeLinecap="round" />
          <path d="M 134 131.2 Q 142 132.5 149 129.8" stroke="#9B6A5C" strokeWidth="1.15" fill="none" />
        </g>
      );
    case "serious":
      return (
        <g>
          <path d="M 129 128.8 L 151.5 128.2" stroke="#160D0D" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <path d="M 134 131.5 Q 141 132.4 148 131.2" stroke="#855A4D" strokeWidth="1.0" fill="none" />
        </g>
      );
    case "surprised":
      return (
        <ellipse cx="140" cy="129.5" rx="3.8" ry="4.2" fill="#18090C" stroke="#0A0C10" strokeWidth="1.5" />
      );
    case "suspicious":
      return (
        <path d="M 129 129 Q 140 127.2 152 128.8" stroke="#180F0F" strokeWidth="1.65" fill="none" strokeLinecap="round" />
      );
    case "explaining":
      return (
        <g>
          <path d="M 130 127.8 Q 140.5 132.5 152 127.8 Q 140.5 126.5 130 127.8 Z" fill="#1E0C0F" stroke="#0A0C10" strokeWidth="1.35" />
          <path d="M 133 127.8 L 148 127.7" stroke="#DFE3E7" strokeWidth="0.95" />
        </g>
      );
    case "disappointed":
      return (
        <path d="M 129 129.8 Q 140 126.2 153 130.5" stroke="#180F0F" strokeWidth="1.65" fill="none" strokeLinecap="round" />
      );
    case "subtle-laugh":
      return (
        <path d="M 128.5 126.8 Q 141 134.2 154 126.2 Q 141 128.5 128.5 126.8 Z" fill="#EAEFF3" stroke="#0A0C10" strokeWidth="1.4" />
      );
    case "neutral":
    default:
      return (
        <g>
          <path d="M 130 128.6 Q 141 129.5 152 128.2" stroke="#180F0F" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <path d="M 135 131.4 Q 141 132.4 147.5 131.2" stroke="#8C5D4F" strokeWidth="1.0" fill="none" />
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
      const delay = 2800 + Math.floor(Math.random() * 2300);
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
  const coatMaskGradId = `coat-halftone-grad-${uid}`;
  const coatHalftoneMaskId = `coat-halftone-mask-${uid}`;
  const bottomFadeGradId = `bottom-fade-grad-${uid}`;
  const torsoFadeMaskId = `torso-fade-mask-${uid}`;
  const skinKeyGradId = `skin-key-grad-${uid}`;
  const coatLitGradId = `coat-lit-grad-${uid}`;
  const coatShadeGradId = `coat-shade-grad-${uid}`;
  const hairGradId = `hair-volume-grad-${uid}`;
  const lensGradId = `glasses-lens-grad-${uid}`;
  const rimGlowId = `rim-ambient-glow-${uid}`;

  const pointArmAngle =
    pointingDirection === "left"
      ? -8
      : pointingDirection === "up-left"
      ? 4
      : pointingDirection === "up"
      ? 16
      : 0;
  const isPointing = pointingDirection !== "none";

  return (
    <svg
      viewBox="0 0 320 340"
      role="img"
      data-filter="graphic-novel-noir"
      aria-label={`Dr. Victor Graves (${normalizedExpr.replace("-", " ")})`}
      className={`select-none overflow-visible pointer-events-none ${className}`}
    >
      <defs>
        {/* Subtle graphic-novel tonal grading without harsh plastic outline */}
        <filter id={noirFilterId} x="-8%" y="-8%" width="116%" height="116%">
          <feColorMatrix type="saturate" values="0.88" result="graded" />
          <feComponentTransfer in="graded">
            <feFuncR type="linear" slope="1.07" intercept="-0.03" />
            <feFuncG type="linear" slope="1.07" intercept="-0.03" />
            <feFuncB type="linear" slope="1.06" intercept="-0.02" />
          </feComponentTransfer>
        </filter>

        {/* Fine print comic Ben-Day halftone pattern */}
        <pattern
          id={halftonePatternId}
          width="4.2"
          height="4.2"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(24)"
        >
          <circle cx="2.1" cy="2.1" r="1.05" fill="#06090D" opacity="0.46" />
        </pattern>

        {/* Smooth directional mask for halftone dots across shadow transitions */}
        <linearGradient id={coatMaskGradId} x1="0%" y1="15%" x2="100%" y2="95%">
          <stop offset="0%" stopColor="#141414" />
          <stop offset="48%" stopColor="#7A7A7A" />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>
        <mask id={coatHalftoneMaskId} maskUnits="userSpaceOnUse" x="20" y="130" width="290" height="210">
          <rect x="20" y="130" width="290" height="210" fill={`url(#${coatMaskGradId})`} />
        </mask>

        {/* Soft bottom dissolve mask so lower waist blends into panel edge rather than sharp paper-cutout line */}
        <linearGradient id={bottomFadeGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="84%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="96%" stopColor="#FFFFFF" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <mask id={torsoFadeMaskId} maskUnits="userSpaceOnUse" x="0" y="0" width="320" height="340">
          <rect x="0" y="0" width="320" height="340" fill={`url(#${bottomFadeGradId})`} />
        </mask>

        {/* Realistic 3-plane warm-lit-to-cool-shadow skin tone */}
        <linearGradient id={skinKeyGradId} x1="5%" y1="15%" x2="95%" y2="85%">
          <stop offset="0%" stopColor="#ECC2A2" />
          <stop offset="52%" stopColor="#CD9371" />
          <stop offset="100%" stopColor="#845443" />
        </linearGradient>

        {/* Natural lab coat cloth gradients matching warm monitor light vs cool chamber ambient */}
        <linearGradient id={coatLitGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#EAE5CF" />
          <stop offset="52%" stopColor="#C8CEC4" />
          <stop offset="100%" stopColor="#728985" />
        </linearGradient>
        <linearGradient id={coatShadeGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6D8480" />
          <stop offset="56%" stopColor="#425959" />
          <stop offset="100%" stopColor="#233235" />
        </linearGradient>

        {/* Voluminous charcoal hair shading */}
        <linearGradient id={hairGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#212830" />
          <stop offset="45%" stopColor="#10141A" />
          <stop offset="100%" stopColor="#06080B" />
        </linearGradient>

        {/* Semi-transparent eyewear glass gradient */}
        <linearGradient id={lensGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#9AF0FF" stopOpacity="0.24" />
          <stop offset="55%" stopColor="#54C8FF" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#09151B" stopOpacity="0.18" />
        </linearGradient>

        {/* Subtle atmospheric cyan/emerald halo behind shoulders */}
        <radialGradient id={rimGlowId} cx="48%" cy="46%" r="52%">
          <stop offset="0%" stopColor="#54C8FF" stopOpacity="0.14" />
          <stop offset="55%" stopColor="#489E8E" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#080A0D" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="164" cy="170" rx="126" ry="132" fill={`url(#${rimGlowId})`} />

      {/* Entire human figure masked softly at bottom edge + graded with graphic-novel-noir filter */}
      <g mask={`url(#${torsoFadeMaskId})`}>
        <motion.g
          filter={`url(#${noirFilterId})`}
          animate={
            reducedMotion
              ? undefined
              : {
                  y: isSpeaking ? [0, -1.8, 0] : [0, -1.2, 0]
                }
          }
          transition={
            reducedMotion
              ? undefined
              : {
                  duration: isSpeaking ? 1.9 : 4.2,
                  repeat: Infinity,
                  ease: "easeInOut"
                }
          }
        >
          {/* ======================== TORSO & ANATOMICAL SHOULDER / NECK STRUCTURE ======================== */}
          {/* Muscular Trapezius & Shoulder Girdle Contour (Far Left Shoulder -> Clavicles -> Near Right Deltoid) */}
          <path
            d="M 134 144 C 110 154 88 164 76 184 C 66 202 60 245 58 338 L 266 338 C 266 248 258 198 238 172 C 222 154 198 148 180 140 Z"
            fill={`url(#${coatShadeGradId})`}
            stroke="#080B0F"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />

          {/* Halftone shadow texture across coat shoulders & shaded torso */}
          <path
            d="M 134 144 C 110 154 88 164 76 184 C 66 202 60 245 58 338 L 266 338 C 266 248 258 198 238 172 C 222 154 198 148 180 140 Z"
            fill={`url(#${halftonePatternId})`}
            mask={`url(#${coatHalftoneMaskId})`}
          />

          {/* Far-side Left Coat Front Panel & Lit Ribcage Drape */}
          <path
            d="M 122 152 C 102 158 84 170 76 196 C 68 228 65 278 66 338 L 146 338 L 142 222 Z"
            fill={`url(#${coatLitGradId})`}
            stroke="#080B0F"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M 122 152 C 102 158 84 170 76 196 C 68 228 65 278 66 338 L 146 338 L 142 222 Z"
            fill={`url(#${halftonePatternId})`}
            mask={`url(#${coatHalftoneMaskId})`}
          />

          {/* Near-side Right Coat Shoulder & Pectoral Panel sweeping naturally over Deltoid */}
          <path
            d="M 182 142 C 212 152 242 168 252 206 C 261 240 264 286 264 338 L 170 338 L 166 226 L 178 162 Z"
            fill={`url(#${coatShadeGradId})`}
            stroke="#080B0F"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Deep deltoid & axillary crease shading */}
          <path
            d="M 218 176 C 242 198 254 240 256 336 L 222 336 C 224 268 218 214 202 180 Z"
            fill="#0A0F14"
            opacity="0.34"
          />
          <path
            d="M 182 142 C 212 152 242 168 252 206 C 261 240 264 286 264 338 L 170 338 L 166 226 L 178 162 Z"
            fill={`url(#${halftonePatternId})`}
            mask={`url(#${coatHalftoneMaskId})`}
          />

          {/* Anatomical Neck Column (C-spine forward posture + SCM tendons + Suprasternal Notch) */}
          <path
            d="M 134 128 C 135 148 134 166 130 184 L 176 186 C 178 164 179 144 180 120 Z"
            fill={`url(#${skinKeyGradId})`}
            stroke="#090C10"
            strokeWidth="2.0"
          />
          {/* Sternocleidomastoid shadow & clavicle hollow */}
          <path
            d="M 136 138 C 148 152 165 150 179 128 L 177 166 L 134 168 Z"
            fill="#3B231C"
            opacity="0.58"
          />
          <path d="M 172 134 C 164 152 154 168 145 178" stroke="#5E3A2F" strokeWidth="1.4" fill="none" opacity="0.8" />
          <path d="M 140 164 Q 147 174 155 176" stroke="#6E4438" strokeWidth="1.2" fill="none" opacity="0.7" />

          {/* Dark Crew-Neck Lab Undershirt resting organically on Clavicles */}
          <path
            d="M 125 166 C 142 184 165 182 182 160 L 184 338 L 122 338 Z"
            fill="#10151C"
            stroke="#080B0F"
            strokeWidth="2.2"
          />
          {/* Collarbone fold shadows on dark shirt */}
          <path d="M 131 171 Q 152 192 178 166" stroke="#222C38" strokeWidth="2.0" fill="none" />
          <path d="M 144 195 L 146 336" stroke="#19212B" strokeWidth="1.3" />

          {/* Tall Tailored Lab Coat Collar & Notched Pectoral Lapels */}
          <path
            d="M 134 142 C 122 152 114 168 110 186 L 126 196 L 116 214 L 144 242 L 136 164 Z"
            fill="#E7E3CE"
            stroke="#080B0F"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M 134 142 C 122 152 114 168 110 186 L 126 196 L 116 214 L 144 242 L 136 164 Z"
            fill={`url(#${halftonePatternId})`}
            mask={`url(#${coatHalftoneMaskId})`}
          />
          <path
            d="M 179 132 C 194 139 204 153 206 168 L 188 192 L 174 214 L 170 242 L 194 218 L 204 206 L 180 158 Z"
            fill="#667D79"
            stroke="#080B0F"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M 179 132 C 194 139 204 153 206 168 L 188 192 L 174 214 L 170 242 L 194 218 L 204 206 L 180 158 Z"
            fill={`url(#${halftonePatternId})`}
            mask={`url(#${coatHalftoneMaskId})`}
          />

          {/* Gravity & Chest Drape Crease Ink Lines */}
          <path d="M 94 224 L 128 248 M 86 258 L 125 276 M 108 202 L 104 320" stroke="#0B1014" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.88" />
          <path d="M 188 212 C 202 246 210 284 208 328 M 204 192 C 222 222 232 262 230 330" stroke="#080B0F" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.85" />
          {/* Warm key highlight along left lapel edge */}
          <path d="M 104 168 C 84 188 73 224 70 304" stroke="#F6F2DF" strokeWidth="1.8" fill="none" opacity="0.72" />

          {/* Circular Red/White Lab Patch on Right Deltoid Sleeve (curved subtly with arm volume) */}
          <g transform="translate(229, 224) rotate(-8) skewY(4)">
            <ellipse cx="0" cy="0" rx="13.5" ry="15" fill="#CFD3C9" stroke="#12171C" strokeWidth="1.8" />
            <ellipse cx="0" cy="0" rx="11" ry="12.2" fill="none" stroke="#8C232A" strokeWidth="2.2" />
            <rect x="-5" y="-5.5" width="10" height="11" fill="none" stroke="#13191E" strokeWidth="1.6" />
            <circle cx="0" cy="0" r="2.1" fill="#8C232A" />
          </g>

          {/* Left Breast Pocket + Precision Pens + Clipped Lab Badge */}
          <g transform="translate(178, 250) rotate(-6)">
            <path d="M 0 4 L 30 0 L 31 32 L 1 36 Z" fill="#526966" stroke="#080B0F" strokeWidth="1.9" />
            <rect x="6" y="-15" width="4.2" height="21" rx="1" fill="#12171D" stroke="#080B0F" strokeWidth="1.4" />
            <rect x="13" y="-12" width="3.8" height="18" rx="1" fill="#ADB9C2" stroke="#080B0F" strokeWidth="1.4" />
            <rect x="14" y="-11" width="1.8" height="4.5" fill="#9E2A31" />
          </g>
          <g transform="translate(115, 254) rotate(5)">
            <rect x="6" y="-5" width="7" height="6" fill="#2A343E" stroke="#080B0F" strokeWidth="1.3" />
            <rect x="0" y="0" width="19" height="26" rx="1.5" fill="#1D252D" stroke="#080B0F" strokeWidth="1.7" />
            <rect x="2" y="2" width="15" height="3.5" fill="#9B232B" />
            <rect x="2.5" y="8" width="6" height="8" fill="#465664" />
            <line x1="10.5" y1="9.5" x2="16" y2="9.5" stroke="#C8CFD6" strokeWidth="1.2" />
            <line x1="10.5" y1="13" x2="15.5" y2="13" stroke="#9AA5B0" strokeWidth="1.1" />
            <line x1="2.5" y1="20" x2="16" y2="20" stroke="#85929E" strokeWidth="1" strokeDasharray="2 1" />
          </g>

          {/* ======================== NATURAL ARM & ANATOMICAL HAND ======================== */}
          <motion.g
            style={{ originX: isPointing ? "86px" : "104px", originY: isPointing ? "234px" : "240px" }}
            animate={
              reducedMotion
                ? { rotate: isPointing ? pointArmAngle : 0 }
                : {
                    rotate: isPointing
                      ? [pointArmAngle - 1.2, pointArmAngle + 1.2, pointArmAngle - 1.2]
                      : normalizedExpr === "explaining"
                      ? [-2.5, 1.5, -2.5]
                      : [0, 1.0, 0]
                  }
            }
            transition={
              reducedMotion
                ? { duration: 0.2 }
                : {
                    duration: isPointing ? 1.8 : 3.8,
                    repeat: Infinity,
                    ease: "easeInOut"
                  }
            }
          >
            {isPointing ? (
              <g>
                {/* Anatomical bent sleeve from left shoulder down to elbow and extending cleanly outward-left */}
                <path
                  d="M 102 184 C 84 198 76 220 74 238 C 72 246 80 250 90 246 C 98 242 104 226 112 214 Z"
                  fill={`url(#${coatShadeGradId})`}
                  stroke="#080B0F"
                  strokeWidth="2.1"
                  strokeLinejoin="round"
                />
                <path
                  d="M 88 222 C 70 214 54 206 38 198 L 28 220 C 48 232 68 242 86 244 Z"
                  fill={`url(#${coatLitGradId})`}
                  stroke="#080B0F"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M 88 222 C 70 214 54 206 38 198 L 28 220 C 48 232 68 242 86 244 Z"
                  fill={`url(#${halftonePatternId})`}
                  mask={`url(#${coatHalftoneMaskId})`}
                />
                <path d="M 76 226 L 44 214 M 72 234 L 46 222" stroke="#0B1014" strokeWidth="1.4" strokeLinecap="round" />

                {/* Dark inner shirt cuff peeking at wrist */}
                <path d="M 38 197 L 26 218 L 21 215 L 33 194 Z" fill="#182028" stroke="#080B0F" strokeWidth="1.5" />

                {/* Anatomical Pointing Hand extended outward-left */}
                <path
                  d="M 31 196 L 20 192 C 16 191 14 196 16 201 L 19 212 L 26 217 L 34 212 Z"
                  fill={`url(#${skinKeyGradId})`}
                  stroke="#080B0F"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path d="M 19 204 C 23 203 27 205 28 209 M 20 209 C 24 208 27 210 29 213" stroke="#5A372C" strokeWidth="1.2" fill="none" strokeLinecap="round" />
                {/* Extended 3-joint index finger pointing left toward highlighted section */}
                <path
                  d="M 24 195 L -2 183 C -6 181 -4 175 1 177 L 28 189"
                  fill="#E0AF8D"
                  stroke="#080B0F"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <path d="M 8 182 L 9 186 M 17 186 L 18 190" stroke="#7A4F40" strokeWidth="1.0" />
              </g>
            ) : (
              <g>
                {/* Natural Bent Upper Arm & Forearm Rising from Elbow to Chin (from user's reference!) */}
                <path
                  d="M 104 202 C 84 226 74 268 78 308 L 118 308 C 122 282 128 248 118 226 L 100 246 C 95 232 103 214 114 202 Z"
                  fill={`url(#${coatLitGradId})`}
                  stroke="#080B0F"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M 104 202 C 84 226 74 268 78 308 L 118 308 C 122 282 128 248 118 226 L 100 246 C 95 232 103 214 114 202 Z"
                  fill={`url(#${halftonePatternId})`}
                  mask={`url(#${coatHalftoneMaskId})`}
                />
                {/* Natural elbow compression folds */}
                <path d="M 85 244 L 110 262 M 82 268 L 112 282 M 88 292 L 115 298" stroke="#0B1014" strokeWidth="1.5" strokeLinecap="round" />
                {/* Inner wrist sleeve cuff */}
                <path d="M 98 202 L 116 210 L 114 216 L 96 208 Z" fill="#172028" stroke="#080B0F" strokeWidth="1.5" />

                {/* Realistic Anatomical Hand near Jaw Holding Metal Research Stylus */}
                <path
                  d="M 96 205 C 91 196 93 184 99 178 C 103 174 109 175 113 179 L 122 187 C 125 193 122 206 113 211 Z"
                  fill={`url(#${skinKeyGradId})`}
                  stroke="#080B0F"
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
                {/* Thumb pressing stylus + individual curled finger phalanges */}
                <path d="M 103 177 C 108 182 110 189 106 196" stroke="#6E4538" strokeWidth="1.3" fill="none" strokeLinecap="round" />
                <path d="M 107 183 L 118 188 M 106 190 L 118 194 M 105 197 L 116 200" stroke="#5A372C" strokeWidth="1.3" strokeLinecap="round" />
                {/* Sleek stainless steel stylus resting naturally between fingers */}
                <g transform="translate(105, 159) rotate(22)">
                  <rect x="0" y="0" width="3.8" height="40" rx="1" fill="#CED7DF" stroke="#080B0F" strokeWidth="1.4" />
                  <polygon points="0.6,40 3.2,40 1.9,50" fill="#232C36" stroke="#080B0F" strokeWidth="1.1" />
                  <rect x="0.7" y="3" width="2.2" height="9" fill="#54C8FF" opacity="0.55" />
                </g>
              </g>
            )}
          </motion.g>

          {/* Lower Resting Left Forearm & Hand at bottom left (subtle desk lean like reference) */}
          <path
            d="M 64 294 C 86 286 122 290 144 306 L 142 338 L 58 338 Z"
            fill={`url(#${coatShadeGradId})`}
            stroke="#080B0F"
            strokeWidth="2.1"
          />
          <path
            d="M 64 294 C 86 286 122 290 144 306 L 142 338 L 58 338 Z"
            fill={`url(#${halftonePatternId})`}
            mask={`url(#${coatHalftoneMaskId})`}
          />

          {/* ======================== CRANIUM, JAW, NATURAL BEARD & FACIAL ANATOMY ======================== */}
          <motion.g
            style={{ originX: "152px", originY: "138px" }}
            animate={
              reducedMotion
                ? undefined
                : {
                    rotate: isSpeaking
                      ? [-1.1, 0.7, -0.8]
                      : normalizedExpr === "suspicious"
                      ? -2.0
                      : [-0.5, 0.7, -0.5]
                  }
            }
            transition={
              reducedMotion
                ? undefined
                : {
                    duration: isSpeaking ? 1.6 : 4.6,
                    repeat: Infinity,
                    ease: "easeInOut"
                  }
            }
          >
            {/* Anatomical Near-Side Ear (aligned between brow ridge & nose base behind jaw ramus) */}
            <path
              d="M 186 92 C 196 89 200 110 188 117 C 185 119 182 117 182 114"
              fill="#B98266"
              stroke="#080B0F"
              strokeWidth="1.9"
            />
            <path d="M 189 96 C 193 98 193 107 188 110 M 187 102 C 190 103 190 107 187 108" stroke="#57382D" strokeWidth="1.3" fill="none" />

            {/* 3/4 Cranial Vault, Temple Hollow, Zygomatic Cheek Arch & Mandible */}
            <path
              d="M 111 76 C 110 47 132 34 156 35 C 181 36 190 56 189 82 L 188 111 C 186 128 168 148 148 152 C 132 153 118 142 114 125 L 111 108 Z"
              fill={`url(#${skinKeyGradId})`}
              stroke="#080B0F"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />

            {/* Cheekbone highlight catching cyan/warm light + deep shaded masseter / buccal plane */}
            <path
              d="M 113 98 C 117 104 124 108 131 107 C 125 112 118 115 114 111 Z"
              fill="#F2CFB2"
              opacity="0.45"
            />
            <path
              d="M 164 68 L 187 74 L 186 112 C 183 128 165 145 148 149 C 160 135 166 118 165 96 Z"
              fill="#5D3A2F"
              opacity="0.52"
            />
            <path
              d="M 165 74 L 187 79 L 184 116 L 160 138 Z"
              fill={`url(#${halftonePatternId})`}
              opacity="0.5"
            />

            {/* Zygomatic & Nasolabial anatomical fold lines */}
            <path d="M 114 109 L 122 116" stroke="#7A5143" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
            <path d="M 157 110 C 160 116 158 122 154 126" stroke="#4D3027" strokeWidth="1.2" fill="none" strokeLinecap="round" opacity="0.65" />
            <path d="M 122 70 Q 140 65 164 69" stroke="#6E493C" strokeWidth="1.0" fill="none" opacity="0.55" />

            {/* Natural Scruffy Beard Growth along Sideburn, Jawline & Chin (feathered stubble transition — NO cutout edge!) */}
            <path
              d="M 186 92 L 180 104 C 177 116 172 126 164 131 C 158 126 153 123 142 123 C 132 123 125 126 121 131 C 116 126 113 118 112 110 L 111 122 C 114 139 128 153 146 154 C 166 153 182 138 187 118 Z"
              fill="#11161C"
              opacity="0.93"
            />
            {/* Soft stubble transition shadow along upper cheek & jaw */}
            <path
              d="M 112 111 C 115 119 121 124 127 125 M 164 127 C 171 122 178 111 183 96"
              stroke="#1C222A"
              strokeWidth="2.8"
              fill="none"
              opacity="0.45"
              strokeLinecap="round"
            />
            {/* Individual textured beard & chin ink hairs */}
            <path
              d="M 115 122 L 118 134 M 122 131 L 125 142 M 131 138 L 132 148 M 141 140 L 140 151 M 151 139 L 149 150 M 161 134 L 158 145 M 171 125 L 167 137 M 180 112 L 176 125"
              stroke="#2C3540"
              strokeWidth="1.25"
              strokeLinecap="round"
            />
            {/* Natural lower-lip chin skin pocket inside beard */}
            <ellipse cx="140.5" cy="136.5" rx="5.8" ry="2.6" fill="#B57E62" opacity="0.68" />

            {/* Sculpted 3D Nose (dorsal bridge -> tip -> shaded underside -> nostril wing) */}
            <path
              d="M 139 90 L 133 111 C 132 115 135 117 141 117 L 146 114"
              fill="none"
              stroke="#090C10"
              strokeWidth="1.95"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path d="M 139 91 L 134 112 L 145 115 L 144 93 Z" fill="#8A5745" opacity="0.46" />
            <path d="M 137 91 L 132 109" stroke="#F6D7BA" strokeWidth="1.2" opacity="0.72" />
            <ellipse cx="141.5" cy="114.5" rx="2.0" ry="1.0" fill="#2A1612" />

            {/* Facial Expressions: Eyebrows, Foreshortened Eyes, Mouth */}
            {renderAnatomicalEyebrows(normalizedExpr)}
            {renderAnatomicalEyes(normalizedExpr, isBlinking)}
            {renderAnatomicalMouth(normalizedExpr, speakPhase)}

            {/* Natural Mustache blending into cheek beard */}
            <path
              d="M 124 125 C 130 120 149 119 156 126 C 151 123.5 145 123 140 124 C 135 123 129 124 124 125 Z"
              fill="#11161C"
              stroke="#090C10"
              strokeWidth="1.2"
            />

            {/* Semi-transparent Rectangular Eyewear sitting properly on Nasal Bridge & Ear Temple */}
            <g>
              {/* Far lens (foreshortened) */}
              <path
                d="M 111 86 L 135 87 L 133.5 101.5 C 127 103.5 117 102.5 112 99.5 Z"
                fill={`url(#${lensGradId})`}
                stroke="#0B0F15"
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
              {/* Near lens */}
              <path
                d="M 145 87 L 176 85.5 L 174.5 100.5 C 167 103 153 103.5 146.5 101 Z"
                fill={`url(#${lensGradId})`}
                stroke="#0B0F15"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              {/* Nasal bridge & ear temple arm */}
              <path d="M 135 89 Q 140 87 145 89" stroke="#0B0F15" strokeWidth="2.4" fill="none" />
              <path d="M 176 89 L 188 92" stroke="#0B0F15" strokeWidth="2.2" />
              {/* Monitor reflection diagonal glint */}
              <path d="M 115 89 L 122 100 M 151 89 L 159 100" stroke="#B6F6FF" strokeWidth="1.2" opacity="0.48" />
            </g>

            {/* Full Cranial Hair Mass + Tousled Waves & Curls framing Forehead */}
            <path
              d="M 108 87 C 99 67 105 42 126 28 C 143 16 172 17 188 31 C 204 42 208 66 199 90 L 189 98 L 188 81 C 184 68 175 61 165 62 L 158 53 L 148 65 L 139 54 L 131 67 L 122 58 L 114 75 Z"
              fill={`url(#${hairGradId})`}
              stroke="#05070A"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {/* Loose organic locks falling naturally over brow/temple */}
            <path
              d="M 121 51 C 112 63 113 74 120 82 C 117 72 119 61 126 53 Z"
              fill="#121820"
              stroke="#06080B"
              strokeWidth="1.5"
            />
            <path
              d="M 138 47 C 132 60 134 73 141 79 C 138 68 140 57 146 49 Z"
              fill="#0E1319"
              stroke="#06080B"
              strokeWidth="1.5"
            />
            <path
              d="M 161 50 C 166 60 172 69 179 73 C 173 63 169 55 166 47 Z"
              fill="#0E1319"
              stroke="#06080B"
              strokeWidth="1.4"
            />
            {/* Subtle stray curls & cool monitor rim light */}
            <path d="M 105 55 Q 100 47 110 42 M 126 26 Q 140 16 155 21 M 181 29 Q 196 32 200 46" stroke="#06080B" strokeWidth="1.9" fill="none" strokeLinecap="round" />
            <path d="M 114 43 Q 138 25 168 27" stroke="#65D6A4" strokeWidth="1.1" fill="none" opacity="0.45" />
            <path d="M 183 34 Q 197 46 198 67" stroke="#54C8FF" strokeWidth="1.1" fill="none" opacity="0.38" />

            {/* Brief Comic Emphasis Marks on Surprise / 4th-Wall Breaks */}
            {showEmphasis && (
              <g stroke="#FF5555" strokeWidth="2.1" strokeLinecap="round">
                <line x1="204" y1="45" x2="216" y2="36" />
                <line x1="208" y1="57" x2="221" y2="55" />
                <line x1="204" y1="69" x2="215" y2="74" stroke="#54C8FF" />
              </g>
            )}
          </motion.g>
        </motion.g>
      </g>
    </svg>
  );
}
