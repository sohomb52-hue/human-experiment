import { EVE_STATE_PROFILES } from "../utils/eveState.js";
import { EveOpticalCore } from "./EveOpticalCore.jsx";

function EveSvgFallback({ eveState = "IDLE", mode = "compact", reducedMotion = false }) {
  const { primaryHex } = EVE_STATE_PROFILES[eveState] || EVE_STATE_PROFILES.IDLE;
  const isFullscreen = mode === "fullscreen";
  return (
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-0 pointer-events-none flex items-center justify-center bg-[#06080B] overflow-hidden"
          : "relative w-full h-full flex items-center justify-center"
      }
      aria-hidden="true"
    >
      {isFullscreen && (
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(circle at 50% 42%, ${primaryHex}18 0%, rgba(6,8,11,0.97) 68%)`
          }}
        />
      )}
      <EveOpticalCore eveState={eveState} mode={mode} reducedMotion={reducedMotion} />
    </div>
  );
}

export { EveSvgFallback };
