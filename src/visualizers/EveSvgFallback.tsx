import type { EveVisualState } from '../hooks/useEveVisualState';

interface EveSvgFallbackProps {
  eveState: EveVisualState;
  mode?: 'fullscreen' | 'compact';
}

const COLORS: Record<EveVisualState, { primary: string; secondary: string }> = {
  IDLE: { primary: '#54C8FF', secondary: '#B5FF55' },
  THINKING: { primary: '#B5FF55', secondary: '#54C8FF' },
  SPEAKING: { primary: '#54C8FF', secondary: '#B5FF55' },
  WARNING: { primary: '#FF5555', secondary: '#FFB547' },
  ANALYZING: { primary: '#B5FF55', secondary: '#54C8FF' },
};

export function EveSvgFallback({ eveState, mode = 'compact' }: EveSvgFallbackProps) {
  const { primary, secondary } = COLORS[eveState];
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
            background: `radial-gradient(circle at 50% 42%, ${primary}1f 0%, rgba(8,10,13,0.96) 66%)`,
          }}
        />
      )}

      <svg
        viewBox="0 0 240 240"
        className={isFullscreen ? 'w-[min(74vw,520px)] h-[min(74vw,520px)] opacity-75' : 'w-full h-full'}
      >
        <defs>
          <radialGradient id={`eve-core-glow-${mode}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={primary} stopOpacity="0.6" />
            <stop offset="55%" stopColor={secondary} stopOpacity="0.2" />
            <stop offset="100%" stopColor="#080A0D" stopOpacity="0" />
          </radialGradient>
        </defs>

        <circle cx="120" cy="120" r="106" fill={`url(#eve-core-glow-${mode})`} />
        <circle
          cx="120"
          cy="120"
          r="98"
          fill="none"
          stroke={primary}
          strokeOpacity="0.28"
          strokeWidth="1"
          strokeDasharray="6 6"
          className="orbit-slow origin-center"
        />
        <circle
          cx="120"
          cy="120"
          r="78"
          fill="none"
          stroke={secondary}
          strokeOpacity="0.45"
          strokeWidth="1.5"
          strokeDasharray="18 8 4 8"
          className="orbit-reverse origin-center"
        />
        <circle
          cx="120"
          cy="120"
          r="54"
          fill="none"
          stroke={primary}
          strokeOpacity="0.6"
          strokeWidth="1.25"
        />
        <polygon
          points="120,76 158,98 158,142 120,164 82,142 82,98"
          fill="none"
          stroke={secondary}
          strokeOpacity="0.55"
          strokeWidth="1.2"
        />
        <circle cx="120" cy="120" r="22" fill={primary} fillOpacity="0.22" stroke={primary} strokeWidth="1.5" />
        <circle cx="120" cy="120" r="7" fill={secondary} />
      </svg>
    </div>
  );
}
