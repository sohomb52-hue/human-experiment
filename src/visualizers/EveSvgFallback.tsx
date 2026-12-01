import type { EveVisualState } from '../hooks/useEveVisualState';
import { EVE_STATE_PROFILES } from '../utils/eveState.js';
import { EveAnimeCore } from './EveAnimeCore';

interface EveSvgFallbackProps {
  eveState: EveVisualState;
  mode?: 'fullscreen' | 'compact';
  reducedMotion?: boolean;
}

export function EveSvgFallback({
  eveState,
  mode = 'compact',
  reducedMotion = false,
}: EveSvgFallbackProps) {
  const { primaryHex } = EVE_STATE_PROFILES[eveState];
  const isFullscreen = mode === 'fullscreen';

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-0 pointer-events-none flex items-center justify-center bg-[#080A0D] overflow-hidden'
          : 'relative w-full h-full flex items-center justify-center'
      }
      aria-hidden="true"
    >
      {isFullscreen && (
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(circle at 50% 42%, ${primaryHex}22 0%, rgba(8,10,13,0.96) 66%)`,
          }}
        />
      )}
      <EveAnimeCore eveState={eveState} mode={mode} reducedMotion={reducedMotion} />
    </div>
  );
}
