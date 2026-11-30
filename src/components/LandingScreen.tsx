import { Volume2, VolumeX, ArrowRight, Archive } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';

interface LandingScreenProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBeginExperiment: () => void;
  onExploreArchive: () => void;
  completedCount: number;
}

const BOOT_LINES = [
  'Initializing containment chamber acoustics...',
  'Calibrating decision telemetry registers...',
  'E.V.E. observation lens active.',
];

export function LandingScreen({
  soundEnabled,
  onToggleSound,
  onBeginExperiment,
  onExploreArchive,
  completedCount,
}: LandingScreenProps) {
  const [bootStep, setBootStep] = useState(0);
  const [bootReady, setBootReady] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setBootStep(BOOT_LINES.length);
      setBootReady(true);
      return;
    }

    const t1 = window.setTimeout(() => setBootStep(1), 350);
    const t2 = window.setTimeout(() => setBootStep(2), 800);
    const t3 = window.setTimeout(() => setBootStep(3), 1250);
    const t4 = window.setTimeout(() => setBootReady(true), 1650);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, []);

  return (
    <div className="relative min-h-screen bg-[#080A0D] text-[#F2F4F5] overflow-hidden flex flex-col justify-between lab-grain">
      {/* Subtle laboratory chamber backdrop with measured contrast scrim */}
      <div className="absolute inset-0 pointer-events-none">
        <img
          src="/src/assets/images/lab_chamber_backdrop_1796060398613.jpg"
          alt="Observation chamber interior"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#080A0D]/90 via-[#080A0D]/75 to-[#080A0D]" />
      </div>

      {/* Subtle animated scanning line */}
      <div
        aria-hidden="true"
        className="lab-scanline pointer-events-none fixed inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#B5FF55]/45 to-transparent z-20"
      />

      {/* Minimal top strip */}
      <header className="relative z-10 max-w-6xl w-full mx-auto px-6 pt-6 flex items-center justify-between gap-4">
        <span className="font-mono text-xs tracking-widest uppercase text-[#89939D]">
          Facility Sector 04 · E.V.E. Observation Unit
        </span>
        <div className="flex items-center gap-3">
          {!bootReady && (
            <button
              type="button"
              onClick={() => {
                setBootStep(BOOT_LINES.length);
                setBootReady(true);
              }}
              className="text-xs font-mono text-[#89939D] hover:text-[#F2F4F5] px-2.5 py-1.5 border border-[#1E2731] rounded-md transition-colors"
            >
              Skip Boot
            </button>
          )}
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute laboratory audio' : 'Enable laboratory audio'}
            className="flex items-center gap-2 text-xs font-mono text-[#89939D] hover:text-[#F2F4F5] px-3 py-1.5 border border-[#1E2731] bg-[#10151A]/80 rounded-md transition-colors whitespace-nowrap"
          >
            {soundEnabled ? (
              <>
                <Volume2 className="w-3.5 h-3.5 text-[#B5FF55]" />
                <span>Audio On</span>
              </>
            ) : (
              <>
                <VolumeX className="w-3.5 h-3.5" />
                <span>Audio Off</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Focal Chamber */}
      <main className="relative z-10 max-w-6xl w-full mx-auto px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-8">
          {/* Boot sequence log */}
          <div
            aria-live="polite"
            className="space-y-1.5 font-mono text-xs text-[#89939D] min-h-[58px]"
          >
            {BOOT_LINES.slice(0, bootStep).map((line, idx) => (
              <p key={line} className={idx === 2 ? 'text-[#B5FF55]' : 'text-[#89939D]'}>
                {line}
              </p>
            ))}
          </div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: bootReady ? 1 : 0.35, y: bootReady ? 0 : 8 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-5"
          >
            <div className="font-mono text-xs tracking-wider uppercase text-[#54C8FF]">
              Subject Identification: Pending
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#F2F4F5] leading-[1.06] text-balance">
              THE HUMAN EXPERIMENT
            </h1>

            <div className="bg-[#10151A]/85 border border-[#1E2731] rounded-lg p-6 space-y-3 max-w-xl backdrop-blur-sm">
              <div className="font-mono text-xs text-[#89939D] tracking-wide uppercase">
                Transmission from E.V.E. — Experimental Variable Evaluator
              </div>
              <blockquote className="text-base sm:text-lg text-[#F2F4F5] leading-relaxed space-y-1 font-normal">
                <p>Every decision reveals something.</p>
                <p>Every hesitation changes something.</p>
                <p>You may leave whenever you want.</p>
                <p className="text-[#B5FF55]">But you cannot undo what you have chosen.</p>
              </blockquote>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={onBeginExperiment}
                className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold bg-[#B5FF55] text-[#080A0D] rounded-md hover:bg-[#c8ff80] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B5FF55]"
              >
                <span>Begin Experiment</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onExploreArchive}
                className="inline-flex items-center gap-2.5 px-5 py-3 text-sm font-medium bg-[#10151A] text-[#F2F4F5] border border-[#1E2731] rounded-md hover:border-[#54C8FF]/60 hover:text-[#54C8FF] transition-colors whitespace-nowrap"
              >
                <Archive className="w-4 h-4" />
                <span>
                  Explore the Archive{completedCount > 0 ? ` (${completedCount})` : ''}
                </span>
              </button>
            </div>
          </motion.div>
        </div>

        {/* E.V.E. Optical Aperture Visual */}
        <div className="lg:col-span-5 flex justify-center">
          <div className="relative w-full max-w-sm bg-[#10151A] border border-[#1E2731] rounded-lg p-5 space-y-4">
            <div className="relative aspect-square rounded-md overflow-hidden border border-[#1E2731] bg-[#080A0D]">
              <img
                src="/src/assets/images/eve_optical_aperture_1796060399150.jpg"
                alt="E.V.E. optical aperture sensor"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#080A0D]/80 via-transparent to-transparent" />
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] font-mono text-[#89939D]">
                <span>E.V.E. CORE</span>
                <span className="text-[#B5FF55]">AWAITING INPUT</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center pt-1">
              <div>
                <div className="text-[11px] text-[#89939D]">Divisions</div>
                <div className="font-mono tabular-nums text-sm font-semibold text-[#F2F4F5]">06</div>
              </div>
              <div>
                <div className="text-[11px] text-[#89939D]">Hidden Trials</div>
                <div className="font-mono tabular-nums text-sm font-semibold text-[#F2F4F5]">05</div>
              </div>
              <div>
                <div className="text-[11px] text-[#89939D]">Evaluation</div>
                <div className="font-mono text-sm font-semibold text-[#54C8FF]">Adaptive</div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Quiet disclaimer footer */}
      <footer className="relative z-10 max-w-6xl w-full mx-auto px-6 pb-6 pt-4 border-t border-[#1E2731]/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#89939D]">
        <span>Fictional experimental simulation · Reflective entertainment, not psychological diagnosis.</span>
        <span className="font-mono">Audio off by default</span>
      </footer>
    </div>
  );
}
