import { Activity, ArrowRight, Radio, Waves } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { EveVisualState } from '../hooks/useEveVisualState';

interface KineticSignalStripProps {
  eveState: EveVisualState;
  reducedMotion: boolean;
  onBeginExperiment: () => void;
  onExploreArchive: () => void;
}

interface SignalChannel {
  id: 'neural' | 'acoustics' | 'pressure' | 'archive';
  code: string;
  label: string;
  frequency: string;
  latency: string;
  readout: string;
  accent: string;
  bars: number[];
}

const SIGNAL_CHANNELS: SignalChannel[] = [
  {
    id: 'neural',
    code: 'CH-01',
    label: 'Neural Coherence',
    frequency: '128.4 Hz',
    latency: '0.14 ms',
    readout: 'E.V.E. aperture synchronized · baseline drift nominal at 0.02%',
    accent: '#B5FF55',
    bars: [0.42, 0.78, 0.56, 0.92, 0.64, 0.85, 0.48, 0.74, 0.96, 0.58, 0.82, 0.46],
  },
  {
    id: 'acoustics',
    code: 'CH-02',
    label: 'Chamber Acoustics',
    frequency: '4.88 kHz',
    latency: '0.21 ms',
    readout: 'Containment dampening at 98.4% · synthetic voice bus armed',
    accent: '#54C8FF',
    bars: [0.68, 0.35, 0.88, 0.52, 0.94, 0.44, 0.72, 0.86, 0.38, 0.79, 0.61, 0.9],
  },
  {
    id: 'pressure',
    code: 'CH-03',
    label: 'Variable Matrix',
    frequency: '64.0 Hz',
    latency: '0.09 ms',
    readout: 'Stage 02 disruption triggers staged across 6 moral divisions',
    accent: '#FFB547',
    bars: [0.3, 0.62, 0.95, 0.7, 0.4, 0.88, 0.76, 0.5, 0.91, 0.66, 0.45, 0.84],
  },
  {
    id: 'archive',
    code: 'CH-04',
    label: 'Dossier Telemetry',
    frequency: '256.0 Hz',
    latency: '0.18 ms',
    readout: 'Local & cloud session verification standing by for trial capture',
    accent: '#54C8FF',
    bars: [0.55, 0.72, 0.48, 0.83, 0.67, 0.91, 0.58, 0.79, 0.62, 0.88, 0.51, 0.74],
  },
];

export function KineticSignalStrip({
  eveState,
  reducedMotion,
  onBeginExperiment,
  onExploreArchive,
}: KineticSignalStripProps) {
  const [activeId, setActiveId] = useState<SignalChannel['id']>('neural');
  const activeChannel =
    SIGNAL_CHANNELS.find((ch) => ch.id === activeId) ?? SIGNAL_CHANNELS[0];

  return (
    <section
      id="telemetry-bus"
      data-gsap="metric-reveal"
      aria-label="Chamber kinetic signal telemetry"
      className="glass-panel rounded-xl overflow-hidden relative"
    >
      {/* Subtle traveling optical scan beam */}
      {!reducedMotion && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-36 bg-gradient-to-r from-transparent via-[#54C8FF]/10 to-transparent"
          animate={{ x: ['-15%', '850%'] }}
          transition={{ duration: 6.5, repeat: Infinity, ease: 'linear' }}
        />
      )}

      {/* Header + Interactive Channel Selector with shared spring indicator */}
      <div className="px-4 py-3 bg-[#080A0D]/35 border-b border-[#54C8FF]/15 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 font-mono text-xs text-[#F2F4F5]">
          <motion.span
            animate={reducedMotion ? undefined : { scale: [1, 1.35, 1], opacity: [0.7, 1, 0.7] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            className="w-2 h-2 rounded-full bg-[#B5FF55] shrink-0"
          />
          <Radio className="w-3.5 h-3.5 text-[#54C8FF] shrink-0" />
          <span className="tracking-wider uppercase">
            KINETIC TELEMETRY CONDUIT // {eveState}
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Signal telemetry channels"
          className="flex flex-wrap items-center gap-1.5"
        >
          {SIGNAL_CHANNELS.map((channel) => {
            const selected = channel.id === activeId;
            return (
              <button
                key={channel.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveId(channel.id)}
                className={`relative px-2.5 py-1 rounded font-mono text-[10px] uppercase tracking-wider transition-colors ${
                  selected
                    ? 'text-[#F2F4F5] font-semibold'
                    : 'text-[#89939D] hover:text-[#C6CED6]'
                }`}
              >
                {selected && (
                  <motion.span
                    layoutId="kinetic-channel-active"
                    transition={
                      reducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 380, damping: 32 }
                    }
                    className="absolute inset-0 rounded bg-[#151B22]/85 border border-[#54C8FF]/45 -z-10"
                  />
                )}
                <span>
                  {channel.code} · {channel.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Animated Visualizer Stage */}
      <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center bg-[#080A0D]/20">
        {/* Live Animated Spectrum Bars */}
        <div className="lg:col-span-5 flex items-end gap-1.5 h-16 px-3 py-2 rounded-lg bg-[#080A0D]/35 border border-[#54C8FF]/15">
          {activeChannel.bars.map((baseHeight, idx) => (
            <motion.div
              key={`${activeChannel.id}-bar-${idx}`}
              className="flex-1 h-full rounded-t-sm origin-bottom"
              style={{
                backgroundColor: idx % 3 === 0 ? '#B5FF55' : activeChannel.accent,
                opacity: 0.85,
              }}
              initial={{ scaleY: baseHeight }}
              animate={
                reducedMotion
                  ? { scaleY: baseHeight }
                  : {
                      scaleY: [
                        Math.max(0.18, baseHeight * 0.45),
                        Math.min(1, baseHeight * 1.05),
                        Math.max(0.22, baseHeight * 0.6),
                        Math.min(1, baseHeight * 0.95),
                      ],
                    }
              }
              transition={
                reducedMotion
                  ? { duration: 0 }
                  : {
                      duration: 1.4 + (idx % 4) * 0.28,
                      repeat: Infinity,
                      repeatType: 'mirror',
                      ease: 'easeInOut',
                      delay: idx * 0.06,
                    }
              }
            />
          ))}
        </div>

        {/* Smooth Morphing Telemetry Readout */}
        <div className="lg:col-span-5 min-w-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeChannel.id}
              initial={reducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: reducedMotion ? 0 : 0.2 }}
              className="space-y-1.5"
            >
              <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] uppercase tracking-wider">
                <span className="inline-flex items-center gap-1.5 text-[#B5FF55]">
                  <Waves className="w-3.5 h-3.5" />
                  FREQ: {activeChannel.frequency}
                </span>
                <span className="text-[#54C8FF]">RTT: {activeChannel.latency}</span>
                <span className="inline-flex items-center gap-1 text-[#89939D]">
                  <Activity className="w-3 h-3 text-[#B5FF55]" />
                  STREAM LIVE
                </span>
              </div>
              <p className="font-mono text-xs text-[#DEE3EA] leading-relaxed">
                {activeChannel.readout}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Motion Quick-Action Triggers */}
        <div className="lg:col-span-2 flex flex-row lg:flex-col items-center justify-end gap-2">
          <motion.button
            type="button"
            whileHover={reducedMotion ? undefined : { scale: 1.02 }}
            whileTap={reducedMotion ? undefined : { scale: 0.98 }}
            onClick={onBeginExperiment}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-[#B5FF55] text-[#081200] font-mono text-[10px] font-bold uppercase tracking-wider hover:bg-[#c8ff7c] transition-colors whitespace-nowrap"
          >
            <span>Enter Chamber</span>
            <ArrowRight className="w-3 h-3" />
          </motion.button>
          <motion.button
            type="button"
            whileHover={reducedMotion ? undefined : { scale: 1.02 }}
            whileTap={reducedMotion ? undefined : { scale: 0.98 }}
            onClick={onExploreArchive}
            className="w-full inline-flex items-center justify-center px-3 py-1.5 rounded bg-[#080A0D]/40 border border-[#54C8FF]/35 text-[#54C8FF] font-mono text-[10px] uppercase tracking-wider hover:border-[#54C8FF] transition-colors whitespace-nowrap"
          >
            View Logs
          </motion.button>
        </div>
      </div>
    </section>
  );
}
