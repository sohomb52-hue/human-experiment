import {
  Volume2,
  VolumeX,
  ArrowRight,
  Archive,
  Terminal,
  Pause,
  Play,
  Activity,
  Shield,
  Cpu,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { animateLandingReveal } from '../animations/facilityTimelines.js';
import type { EveVisualState } from '../hooks/useEveVisualState';
import { NeuralTelemetrySvg } from '../visualizers/NeuralTelemetrySvg';
import styles from '../styles/facility.module.css';

interface LandingScreenProps {
  soundEnabled: boolean;
  eveState: EveVisualState;
  eveStatusLabel: string;
  reducedMotion: boolean;
  onToggleSound: () => void;
  onBeginExperiment: () => void;
  onExploreArchive: () => void;
  completedCount: number;
}

const BOOT_SEQUENCE = [
  { tag: 'OK', text: 'Initializing containment chamber acoustics...', tone: 'muted' as const },
  { tag: 'SYNC', text: 'Calibrating decision telemetry registers...', tone: 'cyan' as const },
  { tag: 'LOCK', text: 'E.V.E. holographic aperture active.', tone: 'lime' as const },
];

const INITIAL_LOGS = [
  '[00:00:01.042] FACILITY_V9 // SEC-04 CHAMBER HANDSHAKE COMPLETE',
  '[00:00:01.418] E.V.E. CORE V9.4 // 3D OBSERVATION APERTURE SYNCHRONIZED',
  '[00:00:01.904] SUBJECT_BUS // STANDBY FOR COGNITIVE VARIABLE EXPOSURE',
];

export function LandingScreen({
  soundEnabled,
  eveState,
  eveStatusLabel,
  reducedMotion,
  onToggleSound,
  onBeginExperiment,
  onExploreArchive,
  completedCount,
}: LandingScreenProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [bootStep, setBootStep] = useState(0);
  const [bootReady, setBootReady] = useState(false);
  const [feedPaused, setFeedPaused] = useState(false);
  const [terminalLogs, setTerminalLogs] = useState<string[]>(INITIAL_LOGS);
  const [commandInput, setCommandInput] = useState('');

  useEffect(() => {
    return animateLandingReveal(rootRef.current, reducedMotion);
  }, [reducedMotion]);

  useEffect(() => {
    if (reducedMotion) {
      setBootStep(BOOT_SEQUENCE.length);
      setBootReady(true);
      return;
    }

    const t1 = window.setTimeout(() => setBootStep(1), 260);
    const t2 = window.setTimeout(() => setBootStep(2), 620);
    const t3 = window.setTimeout(() => setBootStep(3), 980);
    const t4 = window.setTimeout(() => setBootReady(true), 1280);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (feedPaused) return;
    const pulseMessages = [
      'TELEMETRY // AMYGDALA BASELINE NOMINAL (0.04ms DRIFT)',
      'E.V.E. // ADAPTIVE SCENARIO COMPILER READY',
      'CHAMBER_04 // ACOUSTIC DAMPENING AT 98.4%',
      'ARCHIVE_BUS // LOCAL & CLOUD VERIFICATION STANDBY',
    ];
    let idx = 0;
    const interval = window.setInterval(() => {
      const stamp = new Date().toISOString().slice(11, 23);
      const msg = pulseMessages[idx % pulseMessages.length];
      idx += 1;
      setTerminalLogs((prev) => [...prev.slice(-7), `[${stamp}] ${msg}`]);
    }, 4500);
    return () => window.clearInterval(interval);
  }, [feedPaused]);

  const handleCommandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = commandInput.trim();
    if (!raw) return;
    const cmd = raw.toLowerCase();
    const stamp = new Date().toISOString().slice(11, 23);

    if (cmd === 'begin' || cmd === 'start' || cmd === 'init') {
      onBeginExperiment();
      return;
    }
    if (cmd === 'archive' || cmd === 'logs') {
      onExploreArchive();
      return;
    }
    if (cmd === 'clear') {
      setTerminalLogs(INITIAL_LOGS);
      setCommandInput('');
      return;
    }

    let response = `[${stamp}] UNKNOWN DIRECTIVE "${raw}". TRY: help, scan-vitals, query-eve, begin, archive`;
    if (cmd === 'help') {
      response = `[${stamp}] AVAILABLE: scan-vitals | query-eve | ping-link | begin | archive | clear`;
    } else if (cmd === 'scan-vitals') {
      response = `[${stamp}] SUBJECT VITALS: PENDING CALIBRATION · BASELINE COHERENCE 99.8%`;
    } else if (cmd === 'query-eve') {
      response = `[${stamp}] E.V.E.: "Hesitation is itself data. Enter the chamber when ready."`;
    } else if (cmd === 'ping-link') {
      response = `[${stamp}] NEURAL LINK: 0.14ms RTT · CONTAINMENT VERIFIED`;
    }

    setTerminalLogs((prev) => [...prev.slice(-7), `> ${raw}`, response]);
    setCommandInput('');
  };

  return (
    <div
      ref={rootRef}
      className="relative min-h-screen bg-transparent text-[#F2F4F5] flex flex-col justify-between overflow-x-hidden"
    >
      {/* Top Header */}
      <header className="relative z-20 bg-[#080A0D]/70 border-b border-[#1E2731]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded overflow-hidden border border-[#54C8FF]/45 bg-[#080A0D] shrink-0">
              <img
                src="/src/assets/images/eve_optical_aperture_1796060399150.jpg"
                alt="E.V.E. Facility Emblem"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-mono text-xs font-bold tracking-widest text-[#F2F4F5] uppercase truncate">
                THE HUMAN EXPERIMENT
              </span>
              <span className="font-mono text-[9px] tracking-[0.12em] text-[#89939D] uppercase truncate">
                FACILITY V-9 // OBSERVATION SECTOR 04
              </span>
            </div>
          </div>

          <nav
            aria-label="Intake links"
            className="hidden md:flex items-center gap-6 font-mono text-xs uppercase tracking-wider text-[#C6CED6]"
          >
            <a href="#boot-chamber" className="hover:text-[#B5FF55] transition-colors whitespace-nowrap">
              Boot Chamber
            </a>
            <a href="#telemetry-bus" className="hover:text-[#54C8FF] transition-colors whitespace-nowrap">
              Telemetry Bus
            </a>
            <button
              type="button"
              onClick={onExploreArchive}
              className="hover:text-[#B5FF55] transition-colors uppercase whitespace-nowrap"
            >
              Archive ({completedCount})
            </button>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {!bootReady && (
              <button
                type="button"
                onClick={() => {
                  setBootStep(BOOT_SEQUENCE.length);
                  setBootReady(true);
                }}
                className="text-[11px] font-mono text-[#89939D] hover:text-[#F2F4F5] px-2.5 py-1.5 bg-[#10151A]/80 border border-[#1E2731] rounded transition-colors"
              >
                Skip Boot
              </button>
            )}

            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Mute laboratory audio' : 'Enable laboratory audio'}
              className="inline-flex items-center gap-2 text-xs font-mono text-[#C6CED6] hover:text-[#F2F4F5] px-3 py-1.5 border border-[#1E2731] bg-[#10151A]/80 rounded transition-colors whitespace-nowrap"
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

            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={onBeginExperiment}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-[#B5FF55] text-[#081200] font-mono text-[11px] font-bold uppercase tracking-wider hover:bg-[#c8ff7c] transition-colors whitespace-nowrap"
            >
              <span>Initialize Link</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </motion.button>
          </div>
        </div>

        {/* Telemetry Status Ribbon */}
        <div className="bg-[#080A0D]/55 border-t border-[#54C8FF]/15">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-1.5 flex flex-wrap items-center justify-between gap-3 font-mono text-[10px] tracking-wider uppercase text-[#89939D]">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5 text-[#B5FF55]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#B5FF55] animate-pulse" />
                E.V.E. CORE: {eveState} · {eveStatusLabel}
              </span>
              <span className="hidden sm:inline">NEURAL SYNC: 99.84%</span>
              <span className="hidden md:inline">CHAMBER: SEC-04 OMEGA</span>
            </div>
            <span className="text-[#54C8FF]">SUBJECT IDENTIFICATION: PENDING</span>
          </div>
        </div>
      </header>

      {/* Main Focal Chamber */}
      <main id="boot-chamber" className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Panel: System Boot Stack & E.V.E. Transmission */}
          <div
            data-gsap="hero-reveal"
            className={`order-2 lg:order-1 lg:col-span-4 glass-panel ${styles.hudCornerFrame} rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5`}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#1E2731] pb-2.5">
                <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#54C8FF] font-semibold">
                  SYSTEM BOOT SEQUENCE
                </span>
                <span className="font-mono text-[9px] text-[#89939D]">V9.4.2</span>
              </div>

              <div aria-live="polite" className="space-y-2 font-mono text-xs min-h-[78px]">
                {BOOT_SEQUENCE.slice(0, bootStep).map((line) => (
                  <div key={line.text} className="flex items-start gap-2">
                    <span
                      className={`px-1.5 py-0.2 rounded text-[9px] font-bold shrink-0 mt-0.5 ${
                        line.tone === 'lime'
                          ? 'bg-[#B5FF55]/20 text-[#B5FF55]'
                          : line.tone === 'cyan'
                          ? 'bg-[#54C8FF]/20 text-[#54C8FF]'
                          : 'bg-[#1E2731] text-[#C6CED6]'
                      }`}
                    >
                      [{line.tag}]
                    </span>
                    <span className={line.tone === 'lime' ? 'text-[#B5FF55]' : 'text-[#C6CED6]'}>
                      {line.text}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#080A0D]/40 border border-[#54C8FF]/20 rounded-lg p-4 space-y-2.5">
              <div className="font-mono text-[10px] tracking-widest uppercase text-[#89939D]">
                TRANSMISSION FROM E.V.E.
              </div>
              <blockquote className="text-sm sm:text-[15px] text-[#F2F4F5] leading-relaxed space-y-1">
                <p>Every decision reveals something.</p>
                <p>Every hesitation changes something.</p>
                <p>You may leave whenever you want.</p>
                <p className="text-[#B5FF55] font-medium">
                  But you cannot undo what you have chosen.
                </p>
              </blockquote>
            </div>
          </div>

          {/* Center Panel: Transparent Optical Aperture Framing Live 3D E.V.E. Core */}
          <div
            data-gsap="hero-reveal"
            className={`order-1 lg:order-2 lg:col-span-5 glass-panel ${styles.hudCornerFrame} rounded-xl p-6 sm:p-7 flex flex-col items-center justify-between text-center gap-5 relative overflow-hidden`}
          >
            <div className="relative z-10 space-y-2">
              <span className="inline-block font-mono text-[10px] px-2.5 py-1 rounded bg-[#080A0D]/45 border border-[#54C8FF]/30 text-[#54C8FF] uppercase tracking-[0.14em]">
                EXPERIMENTAL VARIABLE EVALUATOR
              </span>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#F2F4F5] leading-[1.06]">
                THE HUMAN EXPERIMENT
              </h1>
            </div>

            {/* Translucent Optical Reticle Viewport Looking Straight Into the 3D Chamber */}
            <div
              className={`relative flex items-center justify-center w-48 h-48 sm:w-52 sm:h-52 rounded-full ${styles.opticalViewport} shrink-0`}
            >
              <svg viewBox="0 0 200 200" className="w-full h-full pointer-events-none" aria-hidden="true">
                <circle
                  cx="100"
                  cy="100"
                  r="94"
                  fill="none"
                  stroke="#54C8FF"
                  strokeOpacity="0.28"
                  strokeWidth="1"
                  strokeDasharray="6 6"
                  className="orbit-slow origin-center"
                />
                <circle
                  cx="100"
                  cy="100"
                  r="80"
                  fill="none"
                  stroke="#B5FF55"
                  strokeOpacity="0.36"
                  strokeWidth="1"
                  strokeDasharray="16 8 4 8"
                  className="orbit-reverse origin-center"
                />
                <line x1="100" y1="6" x2="100" y2="20" stroke="#54C8FF" strokeOpacity="0.65" strokeWidth="1.2" />
                <line x1="100" y1="180" x2="100" y2="194" stroke="#54C8FF" strokeOpacity="0.65" strokeWidth="1.2" />
                <line x1="6" y1="100" x2="20" y2="100" stroke="#54C8FF" strokeOpacity="0.65" strokeWidth="1.2" />
                <line x1="180" y1="100" x2="194" y2="100" stroke="#54C8FF" strokeOpacity="0.65" strokeWidth="1.2" />
              </svg>
              <div className="absolute bottom-3 inset-x-0 text-center font-mono text-[9px] text-[#B5FF55] tracking-widest uppercase">
                CORE // {eveState}
              </div>
            </div>

            <div className="relative z-10 w-full flex flex-col sm:flex-row items-center justify-center gap-3">
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={onBeginExperiment}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-xs sm:text-sm font-mono font-bold uppercase tracking-wider bg-[#B5FF55] text-[#081200] rounded hover:bg-[#c8ff7c] transition-colors shadow-[0_0_22px_rgba(181,255,85,0.28)] whitespace-nowrap"
              >
                <span>Begin Experiment</span>
                <ArrowRight className="w-4 h-4" />
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={onExploreArchive}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 text-xs sm:text-sm font-mono font-semibold uppercase tracking-wider bg-[#080A0D]/45 text-[#54C8FF] border border-[#54C8FF]/45 rounded hover:bg-[#151B22]/70 hover:border-[#54C8FF] transition-colors whitespace-nowrap"
              >
                <Archive className="w-4 h-4" />
                <span>Explore Archive{completedCount > 0 ? ` (${completedCount})` : ''}</span>
              </motion.button>
            </div>
          </div>

          {/* Right Panel: E.V.E. Harmonics & Facility Baseline */}
          <div
            data-gsap="hero-reveal"
            className={`order-3 lg:order-3 lg:col-span-3 glass-panel ${styles.hudCornerFrame} rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5`}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-[#1E2731] pb-2.5">
                <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#B5FF55] font-semibold">
                  E.V.E. HARMONICS
                </span>
                <span className="font-mono text-[9px] text-[#89939D]">128 Hz</span>
              </div>

              <div className="bg-[#080A0D]/40 border border-[#54C8FF]/20 rounded-lg p-3">
                <NeuralTelemetrySvg eveState={eveState} className="w-full h-16" />
                <div className="flex justify-between font-mono text-[9px] text-[#89939D] mt-1">
                  <span>SYNC DRIFT: 0.02%</span>
                  <span className="text-[#B5FF55]">LOCKED</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 font-mono">
              <div className="p-3 rounded bg-[#080A0D]/40 border border-[#54C8FF]/20">
                <div className="text-[9px] text-[#89939D] uppercase">Divisions</div>
                <div className="text-lg font-bold text-[#F2F4F5] tabular-nums">06</div>
              </div>
              <div className="p-3 rounded bg-[#080A0D]/40 border border-[#54C8FF]/20">
                <div className="text-[9px] text-[#89939D] uppercase">Classified</div>
                <div className="text-lg font-bold text-[#54C8FF] tabular-nums">05</div>
              </div>
              <div className="p-3 rounded bg-[#080A0D]/40 border border-[#54C8FF]/20 col-span-2 flex items-center justify-between">
                <div>
                  <div className="text-[9px] text-[#89939D] uppercase">Evaluation Engine</div>
                  <div className="text-xs font-semibold text-[#B5FF55]">Adaptive 5-Stage Loop</div>
                </div>
                <Cpu className="w-4 h-4 text-[#B5FF55]" />
              </div>
            </div>
          </div>
        </div>

        {/* 3 Active Simulation Metrics Bento Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div
            data-gsap="metric-reveal"
            className="glass-panel rounded-xl p-5 space-y-2 border-t-2 border-t-[#B5FF55]"
          >
            <div className="flex items-center justify-between font-mono text-[10px] text-[#89939D] uppercase">
              <span>01 // SIX MORAL DIVISIONS</span>
              <Activity className="w-3.5 h-3.5 text-[#B5FF55]" />
            </div>
            <h2 className="font-display text-lg font-semibold text-[#F2F4F5]">
              Dynamic Scenario Matrix
            </h2>
            <p className="text-xs sm:text-sm text-[#C6CED6] leading-relaxed">
              Morality, Survival, Trust, Power, Identity, and The Unknown—calibrated dynamically to your selected intensity and history.
            </p>
          </div>

          <div
            data-gsap="metric-reveal"
            className="glass-panel rounded-xl p-5 space-y-2 border-t-2 border-t-[#54C8FF]"
          >
            <div className="flex items-center justify-between font-mono text-[10px] text-[#89939D] uppercase">
              <span>02 // VARIABLE RE-EVALUATION</span>
              <Cpu className="w-3.5 h-3.5 text-[#54C8FF]" />
            </div>
            <h2 className="font-display text-lg font-semibold text-[#F2F4F5]">
              Pressure &amp; Cross-Exam
            </h2>
            <p className="text-xs sm:text-sm text-[#C6CED6] leading-relaxed">
              Every decision faces a mid-trial variable twist, consequence propagation, and direct interrogation by E.V.E.
            </p>
          </div>

          <div
            data-gsap="metric-reveal"
            className="glass-panel rounded-xl p-5 space-y-2 border-t-2 border-t-[#FF5555]"
          >
            <div className="flex items-center justify-between font-mono text-[10px] text-[#89939D] uppercase">
              <span>03 // NON-DIAGNOSTIC PROTOCOL</span>
              <Shield className="w-3.5 h-3.5 text-[#FF5555]" />
            </div>
            <h2 className="font-display text-lg font-semibold text-[#F2F4F5]">
              Reflective Telemetry
            </h2>
            <p className="text-xs sm:text-sm text-[#C6CED6] leading-relaxed">
              E.V.E. never grades you right or wrong—only examining consistency, trade-offs, and reasoning under uncertainty.
            </p>
          </div>
        </section>

        {/* Interactive Facility Terminal Drawer */}
        <section
          id="telemetry-bus"
          data-gsap="metric-reveal"
          className="glass-panel rounded-xl overflow-hidden"
        >
          <div className="px-4 py-2.5 bg-[#080A0D]/40 border-b border-[#54C8FF]/15 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-xs text-[#F2F4F5]">
              <Terminal className="w-3.5 h-3.5 text-[#B5FF55]" />
              <span>FACILITY_V9://DAEMON/SUBJECT_BUS.LOG</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedPaused((p) => !p)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#080A0D]/45 border border-[#54C8FF]/20 font-mono text-[10px] uppercase text-[#C6CED6] hover:text-[#F2F4F5]"
            >
              {feedPaused ? (
                <>
                  <Play className="w-3 h-3 text-[#B5FF55]" />
                  <span>Resume Feed</span>
                </>
              ) : (
                <>
                  <Pause className="w-3 h-3 text-[#54C8FF]" />
                  <span>Pause Feed</span>
                </>
              )}
            </button>
          </div>

          <div className="p-4 bg-[#080A0D]/30 font-mono text-xs space-y-1.5 max-h-40 overflow-y-auto">
            {terminalLogs.map((entry, i) => (
              <div
                key={`${i}-${entry.slice(0, 18)}`}
                className={
                  entry.startsWith('>')
                    ? 'text-[#B5FF55]'
                    : entry.includes('E.V.E.')
                    ? 'text-[#54C8FF]'
                    : 'text-[#C6CED6]'
                }
              >
                {entry}
              </div>
            ))}
          </div>

          <form
            onSubmit={handleCommandSubmit}
            className="px-4 py-2.5 bg-[#080A0D]/40 border-t border-[#54C8FF]/15 flex items-center gap-2"
          >
            <span className="font-mono text-xs text-[#B5FF55] select-none">&gt;_</span>
            <label htmlFor="landing-terminal-cmd" className="sr-only">
              Facility terminal command
            </label>
            <input
              id="landing-terminal-cmd"
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              placeholder="Enter directive (try: help, scan-vitals, query-eve, begin)..."
              className="flex-1 bg-transparent text-xs font-mono text-[#F2F4F5] placeholder:text-[#89939D]/80 focus:outline-none"
            />
            <button
              type="submit"
              className="px-3 py-1 rounded bg-[#151B22]/70 hover:bg-[#1E2731] border border-[#54C8FF]/25 font-mono text-[10px] uppercase text-[#F2F4F5] transition-colors"
            >
              Exec
            </button>
          </form>
        </section>
      </main>

      {/* Quiet Disclaimer Footer */}
      <footer className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 pb-6 pt-4 border-t border-[#1E2731]/70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#89939D] font-mono">
        <span>Fictional experimental simulation · Reflective entertainment, not psychological diagnosis.</span>
        <span>Audio off by default</span>
      </footer>
    </div>
  );
}
