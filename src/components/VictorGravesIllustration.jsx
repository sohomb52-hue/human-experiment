import { useEffect, useId, useState } from "react";
import { motion } from "motion/react";
import { normalizeExpression } from "../utils/victorGravesEngine.js";

function renderEyebrows(expr) {
  switch (expr) {
    case "mysterious-smile":
      return (
        <g stroke="#090C11" strokeWidth="3.2" strokeLinecap="round" fill="none">
          <path d="M 103 73 Q 112 69 121 73" />
          <path d="M 134 71 Q 144 64 154 68" />
        </g>
      );
    case "serious":
      return (
        <g stroke="#090C11" strokeWidth="3.4" strokeLinecap="round" fill="none">
          <path d="M 103 72 L 122 76" />
          <path d="M 134 76 L 154 71" />
        </g>
      );
    case "surprised":
      return (
        <g stroke="#090C11" strokeWidth="3.1" strokeLinecap="round" fill="none">
          <path d="M 102 68 Q 112 61 122 67" />
          <path d="M 134 67 Q 144 60 155 67" />
        </g>
      );
    case "suspicious":
      return (
        <g stroke="#090C11" strokeWidth="3.3" strokeLinecap="round" fill="none">
          <path d="M 102 74 Q 112 73 122 75" />
          <path d="M 134 70 Q 144 64 155 70" />
        </g>
      );
    case "explaining":
      return (
        <g stroke="#090C11" strokeWidth="3.1" strokeLinecap="round" fill="none">
          <path d="M 103 71 Q 112 66 121 70" />
          <path d="M 134 70 Q 144 65 154 70" />
        </g>
      );
    case "disappointed":
      return (
        <g stroke="#090C11" strokeWidth="3.1" strokeLinecap="round" fill="none">
          <path d="M 102 74 Q 112 72 121 69" />
          <path d="M 134 69 Q 144 72 155 75" />
        </g>
      );
    case "subtle-laugh":
      return (
        <g stroke="#090C11" strokeWidth="3.1" strokeLinecap="round" fill="none">
          <path d="M 103 70 Q 112 65 121 70" />
          <path d="M 134 69 Q 144 64 154 69" />
        </g>
      );
    case "neutral":
    default:
      return (
        <g stroke="#090C11" strokeWidth="3.1" strokeLinecap="round" fill="none">
          <path d="M 103 72 Q 112 70 121 72" />
          <path d="M 134 72 Q 144 70 154 72" />
        </g>
      );
  }
}

function renderEyes(expr, isBlinking) {
  if (isBlinking) {
    return (
      <g stroke="#090C11" strokeWidth="2.6" strokeLinecap="round" fill="none">
        <path d="M 104 82 Q 112 85 120 82" />
        <path d="M 136 82 Q 145 85 153 82" />
      </g>
    );
  }

  const leftSquint = expr === "suspicious" || expr === "subtle-laugh";
  const rightSquint = expr === "subtle-laugh";
  const wide = expr === "surprised";
  const tiredDroop = expr === "disappointed";

  const leftHeight = wide ? 8.2 : leftSquint ? 4.2 : tiredDroop ? 5.2 : 6.2;
  const rightHeight = wide ? 8.5 : rightSquint ? 4.2 : tiredDroop ? 5.2 : 6.4;
  const irisColor = expr === "serious" || expr === "suspicious" ? "#FF5555" : "#54C8FF";

  return (
    <g>
      {/* Tired under-eye ink lines */}
      <path d="M 105 90 Q 112 92 119 90" stroke="#7A6562" strokeWidth="1.2" fill="none" opacity="0.7" />
      <path d="M 137 90 Q 144 92 151 90" stroke="#7A6562" strokeWidth="1.2" fill="none" opacity="0.7" />

      {/* Left Eye */}
      <ellipse cx="112.5" cy="82" rx="7.2" ry={leftHeight} fill="#F2F6FA" stroke="#090C11" strokeWidth="2.2" />
      <circle cx="111.5" cy="82" r={wide ? 2.9 : 3.4} fill="#141C24" />
      <circle cx="111.5" cy="82" r="2.1" fill={irisColor} />
      <circle cx="110.3" cy="80.6" r="1.05" fill="#FFFFFF" />
      {tiredDroop && <path d="M 105 79.5 L 120 81" stroke="#090C11" strokeWidth="2.1" />}

      {/* Right Eye */}
      <ellipse cx="144.5" cy="82" rx="7.6" ry={rightHeight} fill="#F2F6FA" stroke="#090C11" strokeWidth="2.2" />
      <circle cx="143.5" cy="82" r={wide ? 3.0 : 3.5} fill="#141C24" />
      <circle cx="143.5" cy="82" r="2.2" fill={irisColor} />
      <circle cx="142.3" cy="80.6" r="1.05" fill="#FFFFFF" />
      {tiredDroop && <path d="M 137 81 L 152 79.5" stroke="#090C11" strokeWidth="2.1" />}
    </g>
  );
}

function renderMouth(expr, speakPhase) {
  const speakingOpen = speakPhase > 0;
  if (speakingOpen && expr !== "surprised") {
    const ry = speakPhase === 2 ? 3.8 : 2.3;
    return (
      <g>
        <ellipse cx="128" cy="112" rx="7.5" ry={ry} fill="#1E0C10" stroke="#090C11" strokeWidth="2" />
        <path d="M 122 110.5 L 134 110.5" stroke="#EEF3F7" strokeWidth="1.4" strokeLinecap="round" />
      </g>
    );
  }

  switch (expr) {
    case "mysterious-smile":
      return (
        <path
          d="M 118 112 Q 128 114 139 108.5"
          stroke="#090C11"
          strokeWidth="2.4"
          strokeLinecap="round"
          fill="none"
        />
      );
    case "serious":
      return (
        <path
          d="M 118 113 L 137 112.5"
          stroke="#090C11"
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
        />
      );
    case "surprised":
      return (
        <ellipse
          cx="128"
          cy="113"
          rx="4.5"
          ry="4.8"
          fill="#1D0B0F"
          stroke="#090C11"
          strokeWidth="2.2"
        />
      );
    case "suspicious":
      return (
        <path
          d="M 119 113 Q 127 111 136 113"
          stroke="#090C11"
          strokeWidth="2.3"
          strokeLinecap="round"
          fill="none"
        />
      );
    case "explaining":
      return (
        <path
          d="M 119 111.5 Q 128 116.5 137 111.5 Q 128 110 119 111.5 Z"
          fill="#221014"
          stroke="#090C11"
          strokeWidth="2"
        />
      );
    case "disappointed":
      return (
        <path
          d="M 118 114 Q 128 110 138 115"
          stroke="#090C11"
          strokeWidth="2.3"
          strokeLinecap="round"
          fill="none"
        />
      );
    case "subtle-laugh":
      return (
        <g>
          <path
            d="M 117 110 Q 128 118.5 140 109.5 Q 128 112 117 110 Z"
            fill="#F0F4F8"
            stroke="#090C11"
            strokeWidth="2.1"
          />
        </g>
      );
    case "neutral":
    default:
      return (
        <path
          d="M 119 112.5 Q 128 113.5 137 112"
          stroke="#090C11"
          strokeWidth="2.3"
          strokeLinecap="round"
          fill="none"
        />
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
      const delay = 2800 + Math.floor(Math.random() * 2200);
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

  const halftoneId = `graves-halftone-${uid}`;
  const coatGradId = `graves-coat-${uid}`;
  const hairGradId = `graves-hair-${uid}`;
  const glowId = `graves-glow-${uid}`;

  const pointArmAngle =
    pointingDirection === "left"
      ? 24
      : pointingDirection === "up-left"
      ? 48
      : pointingDirection === "up"
      ? 72
      : 0;
  const isPointing = pointingDirection !== "none";

  return (
    <svg
      viewBox="0 0 260 278"
      role="img"
      aria-label={`Dr. Victor Graves (${normalizedExpr.replace("-", " ")})`}
      className={`select-none overflow-visible pointer-events-none ${className}`}
    >
      <defs>
        <pattern id={halftoneId} width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.05" fill="#090D14" opacity="0.22" />
        </pattern>
        <linearGradient id={coatGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#EFF4F8" />
          <stop offset="56%" stopColor="#D1DCE6" />
          <stop offset="100%" stopColor="#94A5B5" />
        </linearGradient>
        <linearGradient id={hairGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#263140" />
          <stop offset="50%" stopColor="#141A23" />
          <stop offset="100%" stopColor="#090C11" />
        </linearGradient>
        <radialGradient id={glowId} cx="50%" cy="52%" r="50%">
          <stop offset="0%" stopColor="#54C8FF" stopOpacity="0.2" />
          <stop offset="55%" stopColor="#FF5555" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#080A0D" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Subtle comic silhouette rim aura — completely transparent background, no box */}
      <ellipse cx="132" cy="154" rx="98" ry="110" fill={`url(#${glowId})`} />

      {/* Breathing upper-body rig */}
      <motion.g
        animate={
          reducedMotion
            ? undefined
            : {
                y: isSpeaking ? [0, -2.8, 0] : [0, -1.8, 0]
              }
        }
        transition={
          reducedMotion
            ? undefined
            : {
                duration: isSpeaking ? 1.8 : 3.8,
                repeat: Infinity,
                ease: "easeInOut"
              }
        }
      >
        {/* Neck & collarbone */}
        <path
          d="M 111 124 L 111 153 L 147 153 L 147 124 Z"
          fill="#CE9D88"
          stroke="#090C11"
          strokeWidth="2.6"
        />
        <path d="M 113 128 Q 129 140 145 129 L 145 124 L 113 124 Z" fill="#9E6E5E" opacity="0.65" />

        {/* Dark turtleneck / undershirt */}
        <path
          d="M 96 149 Q 129 143 162 149 L 172 276 L 86 276 Z"
          fill="#10151D"
          stroke="#090C11"
          strokeWidth="2.8"
        />
        <path d="M 110 148 Q 129 162 148 148" stroke="#253141" strokeWidth="2.4" fill="none" />
        {/* Crisp crimson collar pinstripe */}
        <path d="M 129 156 L 129 276" stroke="#232D3B" strokeWidth="2" />

        {/* Right Arm (Holding Research Tablet) */}
        <path
          d="M 183 158 C 206 168 214 202 206 238 L 176 232 L 166 190 Z"
          fill={`url(#${coatGradId})`}
          stroke="#090C11"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <path d="M 186 164 C 200 176 205 204 198 228 L 179 224 Z" fill={`url(#${halftoneId})`} />

        {/* Left Arm / Dynamic Pointing Arm */}
        <motion.g
          style={{ originX: "78px", originY: "172px" }}
          animate={
            reducedMotion
              ? { rotate: pointArmAngle }
              : {
                  rotate: isPointing
                    ? [pointArmAngle - 2, pointArmAngle + 2, pointArmAngle - 2]
                    : normalizedExpr === "explaining"
                    ? [6, 12, 6]
                    : [0, 2, 0]
                }
          }
          transition={
            reducedMotion
              ? { duration: 0.2 }
              : {
                  duration: isPointing ? 1.9 : 3.2,
                  repeat: Infinity,
                  ease: "easeInOut"
                }
          }
        >
          {/* Sleeve */}
          <path
            d="M 79 157 C 54 170 43 200 45 232 L 73 230 L 88 188 Z"
            fill={`url(#${coatGradId})`}
            stroke="#090C11"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path d="M 76 162 C 58 175 51 202 52 226 L 68 225 Z" fill={`url(#${halftoneId})`} />

          {/* Black gloved hand */}
          {isPointing ? (
            <g>
              <path
                d="M 46 226 L 30 212 L 24 217 L 40 235 L 55 243 L 69 233 L 66 223 Z"
                fill="#151B22"
                stroke="#07090D"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              {/* Pointing gloved index finger */}
              <path
                d="M 32 213 L 14 196 C 11 193 16 188 20 191 L 39 207"
                fill="#192029"
                stroke="#07090D"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              {/* Cyan highlight along pointing finger */}
              <path d="M 18 193 L 31 205" stroke="#54C8FF" strokeWidth="1.2" opacity="0.85" />
            </g>
          ) : (
            <g>
              <path
                d="M 47 227 C 41 236 45 248 56 248 L 69 243 C 73 238 71 229 67 224 Z"
                fill="#151B22"
                stroke="#07090D"
                strokeWidth="2.4"
              />
              <path d="M 52 232 L 56 242 M 59 231 L 62 241" stroke="#364454" strokeWidth="1.3" />
            </g>
          )}
        </motion.g>

        {/* Lab Coat Main Body & Crisp Lapels */}
        <path
          d="M 80 154 L 111 146 L 119 208 L 116 276 L 63 276 L 69 194 Z"
          fill={`url(#${coatGradId})`}
          stroke="#090C11"
          strokeWidth="2.9"
          strokeLinejoin="round"
        />
        <path
          d="M 178 154 L 147 146 L 139 208 L 142 276 L 195 276 L 188 194 Z"
          fill={`url(#${coatGradId})`}
          stroke="#090C11"
          strokeWidth="2.9"
          strokeLinejoin="round"
        />
        {/* Halftone Coat Cel Shadow */}
        <path d="M 70 198 L 112 208 L 112 274 L 66 274 Z" fill={`url(#${halftoneId})`} />
        <path d="M 145 208 L 187 198 L 192 274 L 145 274 Z" fill={`url(#${halftoneId})`} />

        {/* Collar Lapel Folds + Cyan/Crimson Comic Rim Strokes */}
        <path
          d="M 109 147 L 91 174 L 106 184 L 97 197 L 119 214"
          fill="#DCE6EE"
          stroke="#090C11"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path
          d="M 149 147 L 167 174 L 152 184 L 161 197 L 139 214"
          fill="#DCE6EE"
          stroke="#090C11"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path d="M 73 160 L 66 245" stroke="#54C8FF" strokeWidth="1.8" opacity="0.65" />
        <path d="M 183 160 L 191 245" stroke="#FF5555" strokeWidth="1.6" opacity="0.55" />

        {/* Breast Pocket + Pen + Crimson ID Badge */}
        <rect
          x="148"
          y="206"
          width="24"
          height="22"
          rx="1"
          fill="#C5D2DE"
          stroke="#090C11"
          strokeWidth="2"
        />
        {/* Silver/crimson laboratory pen */}
        <rect x="163" y="191" width="4" height="17" rx="1" fill="#1D2631" stroke="#090C11" strokeWidth="1.5" />
        <rect x="164" y="192" width="2" height="5" fill="#FF5555" />
        {/* Crimson Identification Badge clipped to coat lapel */}
        <g transform="translate(81, 200) rotate(-4)">
          <rect x="7" y="-6" width="8" height="7" fill="#3B4856" stroke="#090C11" strokeWidth="1.5" />
          <rect x="0" y="0" width="23" height="31" rx="2" fill="#9E1622" stroke="#090C11" strokeWidth="2.1" />
          <rect x="3" y="3" width="17" height="5" fill="#FF5555" />
          <rect x="3" y="11" width="8" height="10" fill="#161C24" />
          <line x1="13" y1="12" x2="19" y2="12" stroke="#F2F4F5" strokeWidth="1.6" />
          <line x1="13" y1="16" x2="18" y2="16" stroke="#F2F4F5" strokeWidth="1.4" />
          <line x1="3" y1="25" x2="19" y2="25" stroke="#FFD6D9" strokeWidth="1.2" strokeDasharray="2 1" />
        </g>

        {/* Scientific Tablet held by right gloved hand */}
        <g transform="translate(152, 224) rotate(8)">
          <rect x="0" y="0" width="46" height="36" rx="3" fill="#0B1017" stroke="#05070A" strokeWidth="2.4" />
          <rect x="4" y="4" width="38" height="28" rx="1" fill="#0B1B27" stroke="#54C8FF" strokeWidth="1.2" />
          <polyline
            points="7,20 14,20 18,12 22,25 27,15 32,20 39,20"
            fill="none"
            stroke="#54C8FF"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line x1="8" y1="9" x2="26" y2="9" stroke="#FF5555" strokeWidth="1.6" />
          {/* Black gloved fingers gripping tablet edge */}
          <path
            d="M 41 9 L 52 11 C 55 12 55 24 51 27 L 39 29 C 37 25 38 14 41 9 Z"
            fill="#151B22"
            stroke="#06080C"
            strokeWidth="2.3"
          />
        </g>

        {/* Head & Facial Ink Layer */}
        <motion.g
          style={{ originX: "129px", originY: "126px" }}
          animate={
            reducedMotion
              ? undefined
              : {
                  rotate: isSpeaking
                    ? [-1.6, 0.8, -1.2]
                    : normalizedExpr === "suspicious"
                    ? -2.8
                    : [-0.8, 0.9, -0.8]
                }
          }
          transition={
            reducedMotion
              ? undefined
              : {
                  duration: isSpeaking ? 1.5 : 4.4,
                  repeat: Infinity,
                  ease: "easeInOut"
                }
          }
        >
          {/* Ears */}
          <path d="M 94 82 C 88 81 88 99 95 101" fill="#CFA08C" stroke="#090C11" strokeWidth="2.4" />
          <path d="M 164 82 C 170 81 170 99 163 101" fill="#C4917D" stroke="#090C11" strokeWidth="2.4" />

          {/* Jaw & Face Contour */}
          <path
            d="M 94 64 C 94 42 164 42 164 64 L 163 97 C 161 114 143 130 129 131 C 115 130 97 114 95 97 Z"
            fill="#E3B9A6"
            stroke="#090C11"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />

          {/* Graphic-novel cel shading along right cheek & jaw */}
          <path
            d="M 149 62 L 162 66 L 160 98 C 157 113 142 127 129 128 C 139 119 147 107 149 92 Z"
            fill="#BF8D7A"
            opacity="0.72"
          />
          <path
            d="M 149 66 L 161 70 L 158 104 L 143 122 Z"
            fill={`url(#${halftoneId})`}
          />

          {/* Subtle cheekbone lines */}
          <path d="M 101 99 L 107 104" stroke="#9B6E5E" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M 157 99 L 151 104" stroke="#855849" strokeWidth="1.5" strokeLinecap="round" />

          {/* Sharp comic nose */}
          <path
            d="M 128 83 L 125 99 L 132 101"
            fill="none"
            stroke="#090C11"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M 129 85 L 134 99 L 128 101 Z" fill="#C4917D" opacity="0.55" />

          {/* Subtle goatee / 5 o'clock shadow hatching for late-30s character depth */}
          <path d="M 118 122 Q 129 125 140 122" stroke="#6E524A" strokeWidth="1.4" opacity="0.65" fill="none" />

          {/* Facial Expression Layers */}
          {renderEyebrows(normalizedExpr)}
          {renderEyes(normalizedExpr, isBlinking)}
          {renderMouth(normalizedExpr, speakPhase)}

          {/* Messy Dark Scientist Hair with Cyan & Crimson Edge Rim */}
          <path
            d="M 91 79 C 87 58 95 36 116 28 C 123 21 139 20 150 29 C 167 35 172 56 167 79 L 161 64 L 154 47 L 143 58 L 145 43 L 127 59 L 131 44 L 114 60 L 115 47 L 101 63 Z"
            fill={`url(#${hairGradId})`}
            stroke="#080A0D"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          {/* Loose messy front lock falling slightly over forehead */}
          <path
            d="M 117 44 C 113 55 116 64 123 69 C 121 59 122 50 127 44 Z"
            fill="#141B24"
            stroke="#080A0D"
            strokeWidth="2"
          />
          {/* Subtle comic hair rim light */}
          <path d="M 101 38 Q 116 26 135 27" stroke="#54C8FF" strokeWidth="1.5" fill="none" opacity="0.65" />
          <path d="M 149 32 Q 163 40 165 56" stroke="#FF5555" strokeWidth="1.4" fill="none" opacity="0.55" />

          {/* Comic Visual Emphasis Spark (on surprises or 4th-wall breaks) */}
          {showEmphasis && (
            <g stroke="#FF5555" strokeWidth="2.5" strokeLinecap="round">
              <line x1="173" y1="42" x2="184" y2="34" />
              <line x1="177" y1="53" x2="190" y2="51" />
              <line x1="173" y1="64" x2="183" y2="69" stroke="#54C8FF" />
            </g>
          )}
        </motion.g>
      </motion.g>
    </svg>
  );
}
