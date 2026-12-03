import { useState } from "react";

const CHAMBER_BACKDROP_IMAGE = "/src/assets/images/lab_chamber_backdrop_1796060398613.jpg";

/**
 * Gritty industrial concrete interrogation chamber backdrop.
 * Built in pure React + JS with state-reactive surveillance lighting & zero-broken-image fallback.
 */
export function GrittyChamberBackdrop({ atmosphere, reducedMotion = false }) {
  const [imgFailed, setImgFailed] = useState(false);

  const isWarning = atmosphere.eveState === "WARNING";
  const isThinking = atmosphere.eveState === "THINKING";
  const isSpeaking = atmosphere.eveState === "SPEAKING";

  const roomWashColor = isWarning
    ? "rgba(185, 32, 36, 0.24)"
    : isThinking
    ? "rgba(130, 195, 58, 0.14)"
    : isSpeaking
    ? "rgba(56, 152, 205, 0.16)"
    : "rgba(42, 76, 98, 0.14)";

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#06080B] select-none" aria-hidden="true">
      {!imgFailed ? (
        <img
          src={CHAMBER_BACKDROP_IMAGE}
          alt=""
          loading="eager"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-center transition-[filter] duration-700"
          style={{
            filter: `brightness(${atmosphere.chamberBrightness}) contrast(${atmosphere.chamberContrast}) saturate(${atmosphere.chamberSaturation})`
          }}
        />
      ) : (
        <div
          className="w-full h-full"
          style={{
            background:
              "radial-gradient(ellipse at 50% 38%, #182028 0%, #0C1015 48%, #050709 100%)"
          }}
        />
      )}

      {/* Concrete Surface Weathered Vignette & Architectural Depth */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse at 50% 44%, rgba(6,8,11,0.02) 0%, rgba(6,8,11,0.28) 65%, rgba(4,6,8,0.58) 100%)"
        }}
      />

      {/* State-Reactive Surveillance Booth Light Bleed (through frosted observation glass) */}
      <div
        className="absolute inset-x-[24%] top-[16%] h-[46%] pointer-events-none blur-3xl transition-colors duration-700"
        style={{
          background: `radial-gradient(ellipse at 50% 45%, ${roomWashColor} 0%, transparent 72%)`,
          opacity: reducedMotion ? 0.75 : 0.95
        }}
      />

      {/* Subtle Overhead Halogen Lamp Shaft on Left Interrogation Desk */}
      <div
        className="absolute left-[14%] top-[34%] w-[26%] h-[44%] pointer-events-none blur-2xl"
        style={{
          background:
            "radial-gradient(ellipse at 40% 25%, rgba(226, 236, 244, 0.16) 0%, rgba(214, 224, 232, 0.04) 52%, transparent 75%)",
          opacity: Math.min(1, atmosphere.beamOpacity * 3.1)
        }}
      />

      {/* Subtle Warning Perimeter Shadow Pulse */}
      {isWarning && (
        <div
          className={`absolute inset-0 pointer-events-none ${reducedMotion ? "" : "animate-pulse"}`}
          style={{
            boxShadow: "inset 0 0 140px rgba(185, 32, 36, 0.34)"
          }}
        />
      )}

      {/* Fine Horizontal CRT / CCTV Surveillance Interlace */}
      <div
        className="absolute inset-0 pointer-events-none opacity-35"
        style={{
          backgroundImage:
            "repeating-linear-gradient(0deg, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 2px, rgba(0,0,0,0.38) 3px, rgba(0,0,0,0.38) 4px)"
        }}
      />
    </div>
  );
}
