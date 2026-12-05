import { useEffect, useId, useMemo, useRef, useState } from "react";
import { EVE_STATE_PROFILES } from "../utils/eveState.js";
import { computeEveCoreMotion, computeIrisBladePoints } from "../utils/grittyAtmosphere.js";
import { labAudio } from "../utils/sound.js";

const APERTURE_PHOTO = "/src/assets/images/eve_optical_aperture_1796060399150.jpg";
const SHUTTER_BLADES = 9;
const RADIAL_TICKS = 32;

/**
 * Realistic 2D mechanical optical surveillance core for E.V.E.
 * Combines a brushed-steel lens base, articulated 9-blade camera diaphragm,
 * counter-rotating azimuth rings, optical glass reflection, and telemetry radar sweep.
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
  const radarSweepRef = useRef(null);
  const glintRef = useRef(null);
  const coreHousingRef = useRef(null);
  const irisApertureRef = useRef(null);
  const pulseRingRef = useRef(null);
  const scanLineRef = useRef(null);
  const bladeRefs = useRef([]);
  const barRefs = useRef([]);

  const blades = useMemo(() => Array.from({ length: SHUTTER_BLADES }, (_, i) => i), []);
  const ticks = useMemo(() => Array.from({ length: RADIAL_TICKS }, (_, i) => i), []);

  useEffect(() => {
    const applyMotionFrame = (motion) => {
      if (outerRingRef.current) {
        outerRingRef.current.setAttribute("transform", `rotate(${motion.outerDeg.toFixed(2)} 120 120)`);
      }
      if (shutterRingRef.current) {
        shutterRingRef.current.setAttribute("transform", `rotate(${motion.shutterDeg.toFixed(2)} 120 120)`);
      }
      if (radarSweepRef.current) {
        radarSweepRef.current.setAttribute("transform", `rotate(${motion.radarDeg.toFixed(2)} 120 120)`);
      }
      if (glintRef.current) {
        glintRef.current.setAttribute("transform", `rotate(${motion.glintDeg.toFixed(2)} 120 120)`);
      }
      if (coreHousingRef.current) {
        const scale = 1 + motion.effectiveAmp * 0.055;
        coreHousingRef.current.setAttribute(
          "transform",
          `translate(${(120 + motion.jitterX).toFixed(2)} ${(120 + motion.jitterY).toFixed(2)}) scale(${scale.toFixed(3)}) translate(-120 -120)`
        );
      }
      if (irisApertureRef.current) {
        irisApertureRef.current.setAttribute("r", motion.irisRadius.toFixed(2));
      }
      if (pulseRingRef.current) {
        const pr = 22 + motion.pulseWavePhase * 68;
        const pAlpha = Math.max(0, (1 - motion.pulseWavePhase) * (0.48 + profile.pulseIntensity * 0.24));
        pulseRingRef.current.setAttribute("r", pr.toFixed(1));
        pulseRingRef.current.setAttribute("stroke-opacity", pAlpha.toFixed(3));
      }
      for (let b = 0; b < SHUTTER_BLADES; b += 1) {
        const el = bladeRefs.current[b];
        if (!el) continue;
        el.setAttribute(
          "points",
          computeIrisBladePoints({
            bladeIndex: b,
            totalBlades: SHUTTER_BLADES,
            cx: 120,
            cy: 120,
            innerRadius: motion.irisRadius + 1.5,
            outerRadius: 48,
            twistOffsetRad: (motion.shutterDeg * Math.PI) / 180 * 0.35
          })
        );
      }
    };

    if (reducedMotion || tabHidden) {
      applyMotionFrame(
        computeEveCoreMotion({
          eveState,
          elapsedSec: 0,
          audioAmplitude: 0,
          reducedMotion: true
        })
      );
      return undefined;
    }

    let rafId = 0;
    const start = performance.now();
    let lastDraw = 0;
    let smoothAmp = 0;

    const tick = (now) => {
      rafId = window.requestAnimationFrame(tick);
      if (now - lastDraw < 33) return;
      lastDraw = now;

      const t = (now - start) / 1000;
      const liveAudio = labAudio.getAudioAmplitude();
      smoothAmp += (liveAudio - smoothAmp) * 0.22;

      const motion = computeEveCoreMotion({
        eveState,
        elapsedSec: t,
        audioAmplitude: smoothAmp,
        reducedMotion: false
      });

      applyMotionFrame(motion);

      if (scanLineRef.current) {
        const scanY =
          eveState === "ANALYZING" || eveState === "WARNING"
            ? 50 + ((Math.sin(t * 2.6) + 1) * 0.5) * 140
            : 120 + Math.sin(t * 1.15) * 42;
        scanLineRef.current.setAttribute("y1", scanY.toFixed(1));
        scanLineRef.current.setAttribute("y2", scanY.toFixed(1));
        scanLineRef.current.setAttribute(
          "stroke-opacity",
          eveState === "WARNING" || eveState === "ANALYZING" ? "0.6" : "0.26"
        );
      }

      barRefs.current.forEach((el, idx) => {
        if (!el) return;
        const angle = (idx / RADIAL_TICKS) * Math.PI * 2;
        const boost =
          eveState === "SPEAKING"
            ? 3 + Math.abs(Math.sin(t * 9.5 + idx * 0.7)) * (6 + motion.effectiveAmp * 11)
            : eveState === "WARNING"
            ? 2.5 + Math.abs(Math.sin(t * 13 + idx * 0.6)) * 7
            : eveState === "THINKING" || eveState === "ANALYZING"
            ? 2.2 + Math.abs(Math.sin(t * 5.2 + idx * 0.45)) * 5.2
            : 1.6 + Math.abs(Math.sin(t * 2.1 + idx * 0.35)) * 3.2;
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
  }, [eveState, profile.pulseIntensity, reducedMotion, tabHidden]);

  const isFullscreen = mode === "fullscreen";
  const boxClass = isFullscreen
    ? "w-[min(64vw,470px)] h-[min(64vw,470px)]"
    : "w-full h-full";

  return (
    <div
      data-testid={isFullscreen ? "eve-optical-background-core" : "eve-optical-compact-core"}
      data-eve-state={eveState}
      className={`relative flex items-center justify-center w-full h-full ${className}`}
      aria-hidden="true"
    >
      <div className={`relative flex items-center justify-center ${boxClass}`}>
        {/* Photographic Brushed Steel Camera Lens Core */}
        <div
          className="absolute inset-[18%] rounded-full overflow-hidden border border-[#3B4856]/80 bg-[#06080B] shadow-[inset_0_0_28px_rgba(0,0,0,0.95),0_0_48px_rgba(0,0,0,0.9)]"
        >
          {!imgFailed ? (
            <img
              src={APERTURE_PHOTO}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-center brightness-[0.82] contrast-[1.32] saturate-[0.65] select-none"
            />
          ) : (
            <div
              className="w-full h-full"
              style={{
                background: `radial-gradient(circle at 50% 50%, ${primary}30 0%, #0D1218 46%, #05070A 82%)`
              }}
            />
          )}

          {/* Color-graded Optical Coating Tint */}
          <div
            className="absolute inset-0 mix-blend-color pointer-events-none transition-colors duration-500"
            style={{ backgroundColor: `${primary}55` }}
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                "radial-gradient(circle at 50% 50%, transparent 28%, rgba(5,7,10,0.68) 76%, rgba(4,6,8,0.94) 100%)"
            }}
          />
        </div>

        {/* Hairline 2D Mechanical Optics & Radar Telemetry Overlay */}
        <svg viewBox="0 0 240 240" className="relative z-10 w-full h-full">
          <defs>
            <radialGradient id={`lens-vignette-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={primary} stopOpacity="0.28" />
              <stop offset="42%" stopColor={secondary} stopOpacity="0.09" />
              <stop offset="100%" stopColor="#05070A" stopOpacity="0" />
            </radialGradient>

            <radialGradient id={`sensor-pupil-${uid}`} cx="42%" cy="38%" r="60%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
              <stop offset="28%" stopColor={primary} stopOpacity="0.82" />
              <stop offset="68%" stopColor={primary} stopOpacity="0.22" />
              <stop offset="100%" stopColor="#05080C" stopOpacity="0" />
            </radialGradient>

            <linearGradient id={`radar-cone-${uid}`} x1="0" y1="0" x2="1" y2="0.4">
              <stop offset="0%" stopColor={primary} stopOpacity="0.26" />
              <stop offset="100%" stopColor={primary} stopOpacity="0" />
            </linearGradient>

            <clipPath id={`iris-housing-clip-${uid}`}>
              <circle cx="120" cy="120" r="47" />
            </clipPath>
          </defs>

          <circle cx="120" cy="120" r="114" fill={`url(#lens-vignette-${uid})`} />

          {/* Expanding Sonar / Neural Pulse Ring */}
          <circle
            ref={pulseRingRef}
            cx="120"
            cy="120"
            r="34"
            fill="none"
            stroke={primary}
            strokeWidth="1"
            strokeOpacity="0.4"
          />

          {/* Outer Azimuth Protractor Bearing Ring */}
          <g ref={outerRingRef}>
            <circle
              cx="120"
              cy="120"
              r="104"
              fill="none"
              stroke="#526273"
              strokeOpacity="0.56"
              strokeWidth="0.9"
              strokeDasharray="16 6 2 6"
            />
            <circle
              cx="120"
              cy="120"
              r="98"
              fill="none"
              stroke={primary}
              strokeOpacity="0.24"
              strokeWidth="0.6"
              strokeDasharray="2 5"
            />
            <line x1="120" y1="10" x2="120" y2="21" stroke={primary} strokeWidth="1.4" strokeOpacity="0.82" />
            <line x1="120" y1="219" x2="120" y2="230" stroke={primary} strokeWidth="1.4" strokeOpacity="0.82" />
            <line x1="10" y1="120" x2="21" y2="120" stroke={primary} strokeWidth="1.4" strokeOpacity="0.82" />
            <line x1="219" y1="120" x2="230" y2="120" stroke={primary} strokeWidth="1.4" strokeOpacity="0.82" />
          </g>

          {/* Counter-Rotating Calibrated Shutter Housing Ring */}
          <g ref={shutterRingRef}>
            <circle
              cx="120"
              cy="120"
              r="88"
              fill="none"
              stroke={primary}
              strokeOpacity="0.4"
              strokeWidth="1.1"
              strokeDasharray="24 14 4 14"
            />
            <path d="M54 54 L65 54 M54 54 L54 65" stroke="#8597AA" strokeWidth="1.4" />
            <path d="M186 54 L175 54 M186 54 L186 65" stroke="#8597AA" strokeWidth="1.4" />
            <path d="M54 186 L65 186 M54 186 L54 175" stroke="#8597AA" strokeWidth="1.4" />
            <path d="M186 186 L175 186 M186 186 L186 175" stroke="#8597AA" strokeWidth="1.4" />
          </g>

          {/* Subtle Optical Surveillance Radar Sweep Wedge */}
          <g ref={radarSweepRef}>
            <path
              d="M120 120 L120 26 A94 94 0 0 1 196 68 Z"
              fill={`url(#radar-cone-${uid})`}
              opacity="0.58"
            />
            <line
              x1="120"
              y1="120"
              x2="120"
              y2="24"
              stroke={primary}
              strokeOpacity="0.48"
              strokeWidth="0.9"
            />
          </g>

          {/* Acoustic & Harmonic Radial Spectrum Ticks */}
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
                stroke={idx % 8 === 0 ? primary : idx % 4 === 0 ? secondary : "#64748B"}
                strokeWidth={idx % 8 === 0 ? "1.4" : "0.85"}
                strokeOpacity={idx % 8 === 0 ? "0.82" : "0.46"}
              />
            ))}
          </g>

          {/* Articulated 9-Blade Mechanical Camera Shutter Diaphragm */}
          <g clipPath={`url(#iris-housing-clip-${uid})`}>
            {blades.map((bIdx) => (
              <polygon
                key={bIdx}
                ref={(el) => {
                  bladeRefs.current[bIdx] = el;
                }}
                points={computeIrisBladePoints({
                  bladeIndex: bIdx,
                  totalBlades: SHUTTER_BLADES,
                  cx: 120,
                  cy: 120,
                  innerRadius: 16,
                  outerRadius: 48
                })}
                fill="#070B10"
                fillOpacity="0.78"
                stroke="#64748B"
                strokeOpacity="0.38"
                strokeWidth="0.65"
              />
            ))}
          </g>

          {/* Specular Multi-Coated Lens Reflection */}
          <g ref={glintRef} opacity="0.45">
            <path
              d="M90 92 A42 42 0 0 1 142 84"
              fill="none"
              stroke="#E2E8F0"
              strokeOpacity="0.32"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path
              d="M98 152 A38 38 0 0 0 148 148"
              fill="none"
              stroke={secondary}
              strokeOpacity="0.22"
              strokeWidth="1"
              strokeLinecap="round"
            />
          </g>

          {/* Central Optical Sensor Target */}
          <g ref={coreHousingRef}>
            <circle
              cx="120"
              cy="120"
              r="46"
              fill="none"
              stroke="#2C3846"
              strokeWidth="1.3"
            />
            <circle
              cx="120"
              cy="120"
              r="18"
              fill={`url(#sensor-pupil-${uid})`}
            />
            <circle
              ref={irisApertureRef}
              cx="120"
              cy="120"
              r="15"
              fill="none"
              stroke={primary}
              strokeOpacity="0.86"
              strokeWidth="1.25"
            />
            <circle cx="120" cy="120" r="3.4" fill="#F8FAFC" fillOpacity="0.9" />
            <circle cx="120" cy="120" r="6.2" fill="none" stroke={primary} strokeOpacity="0.55" strokeWidth="0.8" />

            <line x1="94" y1="120" x2="111" y2="120" stroke="#94A3B8" strokeOpacity="0.52" strokeWidth="0.9" />
            <line x1="129" y1="120" x2="146" y2="120" stroke="#94A3B8" strokeOpacity="0.52" strokeWidth="0.9" />
            <line x1="120" y1="94" x2="120" y2="111" stroke="#94A3B8" strokeOpacity="0.52" strokeWidth="0.9" />
            <line x1="120" y1="129" x2="120" y2="146" stroke="#94A3B8" strokeOpacity="0.52" strokeWidth="0.9" />

            <line
              ref={scanLineRef}
              x1="60"
              y1="120"
              x2="180"
              y2="120"
              stroke={primary}
              strokeWidth="1"
              strokeOpacity="0.28"
            />
          </g>
        </svg>
      </div>
    </div>
  );
}
