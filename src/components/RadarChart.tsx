import type { AnalysisMetrics } from '../types/experiment';

interface RadarChartProps {
  metrics: AnalysisMetrics;
}

const AXES: { key: keyof AnalysisMetrics; label: string }[] = [
  { key: 'deliberation', label: 'Deliberation' },
  { key: 'consistency', label: 'Consistency' },
  { key: 'uncertaintyTolerance', label: 'Uncertainty' },
  { key: 'empathyWeight', label: 'Empathy' },
  { key: 'utilityWeight', label: 'Utility' },
];

export function RadarChart({ metrics }: RadarChartProps) {
  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const maxRadius = 92;
  const levels = [0.25, 0.5, 0.75, 1];

  const getPoint = (index: number, valueRatio: number) => {
    const angle = (Math.PI * 2 * index) / AXES.length - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * maxRadius * valueRatio,
      y: cy + Math.sin(angle) * maxRadius * valueRatio,
    };
  };

  const dataPoints = AXES.map((axis, idx) => {
    const val = Math.max(0, Math.min(100, metrics[axis.key] ?? 50)) / 100;
    return getPoint(idx, val);
  });

  const dataPolygon = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full max-w-[280px] h-auto overflow-visible"
        role="img"
        aria-label="Decision profile radar chart across five behavioral dimensions"
      >
        {levels.map((ratio) => {
          const ringPoints = AXES.map((_, idx) => {
            const p = getPoint(idx, ratio);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={ratio}
              points={ringPoints}
              fill="none"
              stroke="#1E2731"
              strokeWidth="1"
            />
          );
        })}

        {AXES.map((axis, idx) => {
          const outer = getPoint(idx, 1);
          const labelPos = getPoint(idx, 1.24);
          return (
            <g key={axis.key}>
              <line
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke="#1E2731"
                strokeWidth="1"
              />
              <text
                x={labelPos.x}
                y={labelPos.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-[#89939D] text-[10px] font-mono"
              >
                {axis.label}
              </text>
            </g>
          );
        })}

        <polygon
          points={dataPolygon}
          fill="rgba(181, 255, 85, 0.14)"
          stroke="#B5FF55"
          strokeWidth="2"
        />

        {dataPoints.map((pt, idx) => (
          <circle
            key={AXES[idx].key}
            cx={pt.x}
            cy={pt.y}
            r="3.5"
            fill="#54C8FF"
            stroke="#080A0D"
            strokeWidth="1.5"
          />
        ))}
      </svg>

      <div className="w-full grid grid-cols-5 gap-1 pt-3 border-t border-[#1E2731] text-center">
        {AXES.map((axis) => (
          <div key={axis.key} className="min-w-0">
            <div className="text-[10px] tracking-tight text-[#89939D] leading-tight">
              {axis.label}
            </div>
            <div className="font-mono tabular-nums text-xs text-[#F2F4F5] font-medium mt-0.5">
              {metrics[axis.key]}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
