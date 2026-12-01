import type { EveVisualState } from '../hooks/useEveVisualState';

interface NeuralTelemetrySvgProps {
  eveState?: EveVisualState;
  className?: string;
}

const STATE_ACCENTS: Record<EveVisualState, { primary: string; secondary: string }> = {
  IDLE: { primary: '#54C8FF', secondary: '#B5FF55' },
  THINKING: { primary: '#B5FF55', secondary: '#54C8FF' },
  SPEAKING: { primary: '#54C8FF', secondary: '#B5FF55' },
  WARNING: { primary: '#FF5555', secondary: '#FFB547' },
  ANALYZING: { primary: '#B5FF55', secondary: '#54C8FF' },
};

export function NeuralTelemetrySvg({
  eveState = 'IDLE',
  className = 'w-full h-16',
}: NeuralTelemetrySvgProps) {
  const palette = STATE_ACCENTS[eveState];
  const isAccelerated = eveState === 'WARNING' || eveState === 'THINKING';

  return (
    <svg
      viewBox="0 0 260 64"
      className={className}
      role="img"
      aria-label={`E.V.E. harmonic baseline telemetry (${eveState})`}
    >
      <defs>
        <linearGradient id="eve-wave-grad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={palette.primary} stopOpacity="0.15" />
          <stop offset="50%" stopColor={palette.primary} stopOpacity="0.95" />
          <stop offset="100%" stopColor={palette.secondary} stopOpacity="0.25" />
        </linearGradient>
      </defs>

      <line x1="0" y1="32" x2="260" y2="32" stroke="#1E2731" strokeWidth="1" />
      <line x1="65" y1="6" x2="65" y2="58" stroke="#1E2731" strokeWidth="0.75" strokeDasharray="2 3" />
      <line x1="130" y1="6" x2="130" y2="58" stroke="#1E2731" strokeWidth="0.75" strokeDasharray="2 3" />
      <line x1="195" y1="6" x2="195" y2="58" stroke="#1E2731" strokeWidth="0.75" strokeDasharray="2 3" />

      <polyline
        fill="none"
        stroke="url(#eve-wave-grad)"
        strokeWidth={isAccelerated ? '2.1' : '1.75'}
        points="0,32 22,32 34,14 44,50 56,8 68,54 80,32 104,32 116,18 128,46 140,6 152,58 164,32 188,32 200,19 212,45 224,32 260,32"
      />
      <polyline
        fill="none"
        stroke={palette.secondary}
        strokeWidth="1.2"
        strokeDasharray="3 3"
        points="0,36 32,36 48,24 64,44 80,36 126,36 142,22 158,46 174,36 260,36"
      />
      <circle cx="140" cy="6" r="2.2" fill={palette.secondary} />
      <circle cx="56" cy="8" r="2" fill={palette.primary} />
    </svg>
  );
}
