import { useEffect, useId, useRef, useState } from "react";
import { EVE_STATE_PROFILES } from "../utils/eveState.js";
import { labAudio } from "../utils/sound.js";

const APERTURE_PHOTO = "/src/assets/images/eve_optical_aperture_1796060399150.jpg";

/**
 * Gritty mechanical surveillance optical lens replacing cartoony cel-shaded anime core.
 * Built in pure React + JavaScript with audio-reactive iris shutter & hairline calibration optics.
 */
export function EveOpticalCore({
  eveState = "IDLE",
  mode = "compact",
  reducedMotion = false,
  tabHidden = false,
  className = ""
}) {
  const uid = useId().replace(/:/g, "");
  const profile = EVE_STATE_PROFILES[eveState] || EVE_STATE_PROFILES.IDLE;
  const primary = eveState === "WARNING" ? "#D93838" : profile.primaryHex;
  const secondary = eveState === "WARNING" ? "#E09638" : profile.secondaryHex;

  const [imgFailed, setImgFailed] = useState(false);
  const outerRingRef = useRef(null);
  const shutterRingRef = useRef(null);
  const coreHousingRef = useRef(null);
  const irisApertureRef = useRef(null);
  const scanLineRef = useRef(null);
  const barRefs = useRef([]);
  const [ticks] = useState(() => Array.from({ length: 24 }, (_, i) => i));

  useEffect(() => {
    if (reducedMotion || tabHidden) {
      if (outerRingRef.current) outerRingRef.current.setAttribute("transform", "rotate(0 120 120)");
      if (shutterRingRef.current) shutterRingRef.current.setAttribute("transform", "rotate(0 120 120)");
      if (coreHousingRef.current) coreHousingRef.current.setAttribute("transform", "translate(0 0) scale(1)");
      return;
    }

    let rafId = 0;
    const start = performance.now();
    let lastDraw = 0;
    let smoothAmp = 0;

    const tick = (now) => {
      rafId = window.requestAnimationFrame(tick);
      if (now - lastDraw < 75) return;
      lastDraw = now;

      const t = (now - start) / 1000;
      const spinRate =
        eveState === "WARNING"
          ? 28
          : eveState === "THINKING"
          ? 18
          : eveState === "ANALYZING"
          ? 14
          : eveState === "SPEAKING"
          ? 10
          : 4.5;

      const liveAudio = labAudio.getAudioAmplitude();
      const speechEnvelope =
        eveState === "SPEAKING" && liveAudio < 0.02
          ? 0.24 + 0.22 * Math.abs(Math.sin(t * 9.2) * Math.cos(t * 4.3))
          : 0;
      const targetAmp = Math.max(liveAudio, speechEnvelope);
      smoothAmp += (targetAmp - smoothAmp) * 0.2;

      if (outerRingRef.current) {
        const deg = (t * spinRate) % 360;
        outerRingRef.current.setAttribute("transform", `rotate(${deg.toFixed(2)} 120 120)`);
      }

      if (shutterRingRef.current) {
        const deg = (-(t * spinRate * 1.4)) % 360;
        shutterRingRef.current.setAttribute("transform", `rotate(${deg.toFixed(2)} 120 120)`);
      }

      if (coreHousingRef.current) {
        const jitterX = eveState === "WARNING" ? Math.sin(t * 36) * 1.4 : 0;
        const jitterY = eveState === "WARNING" ? Math.cos(t * 29) * 1.1 : 0;
        const scale = 1 + smoothAmp * 0.045;
        coreHousingRef.current.setAttribute(
          "transform",
          `translate(${(120 + jitterX).toFixed(2)} ${(120 + jitterY).toFixed(2)}) scale(${scale.toFixed(3)}) translate(-120 -120)`
        );
      }

      if (irisApertureRef.current) {
        const radius =
          eveState === "WARNING"
            ? 14 + Math.abs(Math.sin(t * 7)) * 5
            : eveState === "SPEAKING"
            ? 12 + smoothAmp * 11
            : 13 + Math.sin(t * 1.6) * 1.8;
        irisApertureRef.current.setAttribute("r", radius.toFixed(2));
      }

      if (scanLineRef.current) {
        const scanY =
          eveState === "ANALYZING" || eveState === "WARNING"
            ? 56 + ((Math.sin(t * 2.8) + 1) * 0.5) * 128
            : 120 + Math.sin(t * 1.1) * 34;
        scanLineRef.current.setAttribute("y1", scanY.toFixed(1));
        scanLineRef.current.setAttribute("y2", scanY.toFixed(1));
        scanLineRef.current.setAttribute(
          "stroke-opacity",
          eveState === "WARNING" || eveState === "ANALYZING" ? "0.55" : "0.18"
        );
      }

      barRefs.current.forEach((el, idx) => {
        if (!el) return;
        const angle = (idx / ticks.length) * Math.PI * 2;
        const boost =
          eveState === "SPEAKING"
            ? 2.5 + Math.abs(Math.sin(t * 10 + idx * 0.8)) * (5 + smoothAmp * 10)
            : eveState === "WARNING"
            ? 2 + Math.abs(Math.sin(t * 14 + idx * 0.7)) * 6
            : 1.5 + Math.abs(Math.sin(t * 2 + idx * 0.4)) * 2.5;
        const innerR = 72;
        const outerR = innerR + boost;
        el.setAttribute("x1", (120 + Math.cos(angle) * innerR).toFixed(1));
        el.setAttribute("y1", (120 + Math.sin(angle) * innerR).toFixed(1));
        el.setAttribute("x2", (120 + Math.cos(angle) * outerR).toFixed(1));
        el.setAttribute("y2", (120 + Math.sin(angle) * outerR).toFixed(1));
      });
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [eveState, reducedMotion, tabHidden, ticks.length]);

  const isFullscreen = mode === "fullscreen";
  const boxClass = isFullscreen
    ? "w-[min(62vw,420px)] h-[min(62vw,420px)]"
    : "w-full h-full";

  return (
    <div
      className={`relative flex items-center justify-center w-full h-full ${className}`}
      aria-hidden="true"
    >
      <div className={`relative flex items-center justify-center ${boxClass}`}>
        {/* Photographic Brushed Steel Camera Lens Core */}
        <div
          className="absolute inset-[18%] rounded-full overflow-hidden border border-[#2C3642] bg-[#06080B] shadow-[inset_0_0_28px_rgba(0,0,0,0.95),0_0_40px_rgba(0,0,0,0.9)]"
        >
          {!imgFailed ? (
            <img
              src={APERTURE_PHOTO}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-center brightness-[0.65] contrast-[1.35] saturate-[0.55] select-none"
            />
          ) : (
            <div
              className="w-full h-full"
              style={{
                background: `radial-gradient(circle at 50% 50%, ${primary}28 0%, #0D1218 46%, #05070A 82%)`
              }}
            />
          )}

          {/* Color-graded Optical Coating Tint */}
          <div
            className="absolute inset-0 mix-blend-color pointer-events-none transition-colors duration-500"
            style={{ backgroundColor: `${primary}44` }}
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                "radial-gradient(circle at 50% 50%, transparent 32%, rgba(5,7,10,0.72) 78%, rgba(4,6,8,0.95) 100%)"
            }}
          />
        </div>

        {/* Hairline Surveillance Optical Reticle Overlay */}
        <svg viewBox="0 0 240 240" className="relative z-10 w-full h-full">
          <defs>
            <radialGradient id={`lens-vignette-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={primary} stopOpacity="0.16" />
              <stop offset="58%" stopColor={secondary} stopOpacity="0.04" />
              <stop offset="100%" stopColor="#05070A" stopOpacity="0" />
            </radialGradient>
          </defs>

          <circle cx="120" cy="120" r="108" fill={`url(#lens-vignette-${uid})`} />

          {/* Outer Protractor Bearing Ring */}
          <g ref={outerRingRef}>
            <circle
              cx="120"
              cy="120"
              r="102"
              fill="none"
              stroke="#3B4856"
              strokeOpacity="0.48"
              strokeWidth="0.9"
              strokeDasharray="16 8 2 8"
            />
            <line x1="120" y1="12" x2="120" y2="21" stroke={primary} strokeWidth="1.2" strokeOpacity="0.7" />
            <line x1="120" y1="219" x2="120" y2="228" stroke={primary} strokeWidth="1.2" strokeOpacity="0.7" />
            <line x1="12" y1="120" x2="21" y2="120" stroke={primary} strokeWidth="1.2" strokeOpacity="0.7" />
            <line x1="219" y1="120" x2="228" y2="120" stroke={primary} strokeWidth="1.2" strokeOpacity="0.7" />
          </g>

          {/* Calibrated Shutter Housing Ring */}
          <g ref={shutterRingRef}>
            <circle
              cx="120"
              cy="120"
              r="86"
              fill="none"
              stroke={primary}
              strokeOpacity="0.34"
              strokeWidth="1"
              strokeDasharray="24 18 4 18"
            />
            <path d="M56 56 L66 56 M56 56 L56 66" stroke="#6E7E8F" strokeWidth="1.3" />
            <path d="M184 56 L174 56 M184 56 L184 66" stroke="#6E7E8F" strokeWidth="1.3" />
            <path d="M56 184 L66 184 M56 184 L56 174" stroke="#6E7E8F" strokeWidth="1.3" />
            <path d="M184 184 L174 184 M184 184 L184 174" stroke="#6E7E8F" strokeWidth="1.3" />
          </g>

          {/* Micro Calibration Radial Ticks */}
          <g>
            {ticks.map((idx) => (
              <line
                key={idx}
                ref={(el) => {
                  barRefs.current[idx] = el;
                }}
                x1="120"
                y1="48"
                x2="120"
                y2="45"
                stroke={idx % 6 === 0 ? primary : "#5A6775"}
                strokeWidth={idx % 6 === 0 ? "1.3" : "0.8"}
                strokeOpacity={idx % 6 === 0 ? "0.7" : "0.4"}
              />
            ))}
          </g>

          {/* Central Optical Sensor Target */}
          <g ref={coreHousingRef}>
            <circle
              cx="120"
              cy="120"
              r="42"
              fill="none"
              stroke="#1E2731"
              strokeWidth="1.2"
            />
            <circle
              ref={irisApertureRef}
              cx="120"
              cy="120"
              r="14"
              fill="none"
              stroke={primary}
              strokeOpacity="0.72"
              strokeWidth="1.1"
            />
            <circle cx="120" cy="120" r="3" fill={primary} fillOpacity="0.75" />
            <line
              x1="96"
              y1="120"
              x2="112"
              y2="120"
              stroke="#89939D"
              strokeOpacity="0.45"
              strokeWidth="0.9"
            />
            <line
              x1="128"
              y1="120"
              x2="144"
              y2="120"
              stroke="#89939D"
              strokeOpacity="0.45"
              strokeWidth="0.9"
            />
            <line
              x1="120"
              y1="96"
              x2="120"
              y2="112"
              stroke="#89939D"
              strokeOpacity="0.45"
              strokeWidth="0.9"
            />
            <line
              x1="120"
              y1="128"
              x2="120"
              y2="144"
              stroke="#89939D"
              strokeOpacity="0.45"
              strokeWidth="0.9"
            />

            <line
              ref={scanLineRef}
              x1="64"
              y1="120"
              x2="176"
              y2="120"
              stroke={primary}
              strokeWidth="0.9"
              strokeOpacity="0.22"
            />
          </g>
        </svg>
      </div>
    </div>
  );
}
