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
import { useEffect, useState } from 'react';

interface LandingScreenProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBeginExperiment: () => void;
  onExploreArchive: () => void;
  completedCount: number;
}

const BOOT_SEQUENCE = [
  { tag: 'OK', text: 'Initializing containment chamber acoustics...', tone: 'muted' as const },
  { tag: 'SYNC', text: 'Calibrating decision telemetry registers...', tone: 'cyan' as const },
  { tag: 'LOCK', text: 'E.V.E. observation lens active.', tone: 'lime' as const },
];

const INITIAL_LOGS = [
  '[00:00:01.042] FACILITY_V9 // SEC-04 CHAMBER HANDSHAKE COMPLETE',
  '[00:00:01.418] E.V.E. CORE V9.4 // OBSERVATION APERTURE SYNCHRONIZED',
  '[00:00:01.904] SUBJECT_BUS // STANDBY FOR COGNITIVE VARIABLE EXPOSURE',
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
  const [feedPaused, setFeedPaused] = useState(false);
  const [terminalLogs, setTerminalLogs] = useState<string[]>(INITIAL_LOGS);
  const [commandInput, setCommandInput] = useState('');

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setBootStep(BOOT_SEQUENCE.length);
      setBootReady(true);
      return;
    }

    const t1 = window.setTimeout(() => setBootStep(1), 300);
    const t2 = window.setTimeout(() => setBootStep(2), 700);
    const t3 = window.setTimeout(() => setBootStep(3), 1100);
    const t4 = window.setTimeout(() => setBootReady(true), 1450);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, []);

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
    <div className="relative min-h-screen bg-[#0f1419] text-[#dee3ea] chamber-backdrop flex flex-col justify-between overflow-x-hidden">
      {/* Animated scanline */}
      <div
        aria-hidden="true"
        className="lab-scanline pointer-events-none fixed inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#aef74e]/45 to-transparent z-30"
      />

      {/* Top Header */}
      <header className="relative z-20 glass-panel border-b border-[#252a30]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded overflow-hidden border border-[#79d1ff]/40 bg-[#0a0f14] shrink-0">
              <img
                src="/src/assets/images/eve_optical_aperture_1796060399150.jpg"
                alt="E.V.E. Facility Emblem"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-mono text-xs font-bold tracking-widest text-[#ffffff] uppercase truncate">
                THE HUMAN EXPERIMENT
              </span>
              <span className="font-mono text-[9px] tracking-[0.12em] text-[#8c947d] uppercase truncate">
                FACILITY V-9 // OBSERVATION SECTOR 04
              </span>
            </div>
          </div>

          <nav
            aria-label="Intake links"
            className="hidden md:flex items-center gap-6 font-mono text-xs uppercase tracking-wider text-[#c1cab1]"
          >
            <a href="#boot-chamber" className="hover:text-[#aef74e] transition-colors whitespace-nowrap">
              Boot Chamber
            </a>
            <a href="#telemetry-bus" className="hover:text-[#79d1ff] transition-colors whitespace-nowrap">
              Telemetry Bus
            </a>
            <button
              type="button"
              onClick={onExploreArchive}
              className="hover:text-[#aef74e] transition-colors uppercase whitespace-nowrap"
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
                className="text-[11px] font-mono text-[#8c947d] hover:text-[#ffffff] px-2.5 py-1.5 bg-[#171c21] border border-[#252a30] rounded transition-colors"
              >
                Skip Boot
              </button>
            )}

            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Mute laboratory audio' : 'Enable laboratory audio'}
              className="inline-flex items-center gap-2 text-xs font-mono text-[#c1cab1] hover:text-[#ffffff] px-3 py-1.5 border border-[#252a30] bg-[#171c21]/90 rounded transition-colors whitespace-nowrap"
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-[#aef74e]" />
                  <span>Audio On</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5" />
                  <span>Audio Off</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onBeginExperiment}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-[#aef74e] text-[#102000] font-mono text-[11px] font-bold uppercase tracking-wider hover:bg-[#c5ff7a] transition-colors whitespace-nowrap"
            >
              <span>Initialize Link</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Telemetry Status Ribbon */}
        <div className="bg-[#0a0f14]/30 border-t border-[#79d1ff]/15">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-1.5 flex flex-wrap items-center justify-between gap-3 font-mono text-[10px] tracking-wider uppercase text-[#8c947d]">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5 text-[#aef74e]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#aef74e] animate-pulse" />
                E.V.E. CORE: SYNCHRONIZED
              </span>
              <span className="hidden sm:inline">NEURAL SYNC: 99.84%</span>
              <span className="hidden md:inline">CHAMBER: SEC-04 OMEGA</span>
            </div>
            <span className="text-[#79d1ff]">SUBJECT IDENTIFICATION: PENDING</span>
          </div>
        </div>
      </header>

      {/* Main Focal Chamber */}
      <main id="boot-chamber" className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Panel: System Boot Stack & E.V.E. Transmission */}
          <div className="lg:col-span-4 glass-panel rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#252a30] pb-2.5">
                <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#79d1ff] font-semibold">
                  SYSTEM BOOT SEQUENCE
                </span>
                <span className="font-mono text-[9px] text-[#8c947d]">V9.4.2</span>
              </div>

              <div aria-live="polite" className="space-y-2 font-mono text-xs min-h-[78px]">
                {BOOT_SEQUENCE.slice(0, bootStep).map((line) => (
                  <div key={line.text} className="flex items-start gap-2">
                    <span
                      className={`px-1.5 py-0.2 rounded text-[9px] font-bold shrink-0 mt-0.5 ${
                        line.tone === 'lime'
                          ? 'bg-[#aef74e]/20 text-[#aef74e]'
                          : line.tone === 'cyan'
                          ? 'bg-[#79d1ff]/20 text-[#79d1ff]'
                          : 'bg-[#252a30] text-[#c1cab1]'
                      }`}
                    >
                      [{line.tag}]
                    </span>
                    <span className={line.tone === 'lime' ? 'text-[#aef74e]' : 'text-[#c1cab1]'}>
                      {line.text}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#0a0f14]/30 border border-[#79d1ff]/20 rounded-lg p-4 space-y-2.5">
              <div className="font-mono text-[10px] tracking-widest uppercase text-[#8c947d]">
                TRANSMISSION FROM E.V.E.
              </div>
              <blockquote className="text-sm sm:text-[15px] text-[#dee3ea] leading-relaxed space-y-1">
                <p>Every decision reveals something.</p>
                <p>Every hesitation changes something.</p>
                <p>You may leave whenever you want.</p>
                <p className="text-[#aef74e] font-medium">
                  But you cannot undo what you have chosen.
                </p>
              </blockquote>
            </div>
          </div>

          {/* Center Panel: E.V.E. Optical Iris & Primary Actions */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: bootReady ? 1 : 0.45, y: bootReady ? 0 : 6 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 glass-panel rounded-xl p-6 sm:p-7 flex flex-col items-center justify-between text-center gap-6 relative overflow-hidden"
          >
            {/* Ambient radial glow */}
            <div className="w-64 h-64 rounded-full bg-[#79d1ff]/10 blur-3xl absolute -top-16 pointer-events-none" />

            <div className="relative z-10 space-y-2">
              <span className="inline-block font-mono text-[10px] px-2.5 py-1 rounded bg-[#0a0f14]/35 border border-[#79d1ff]/30 text-[#79d1ff] uppercase tracking-[0.14em]">
                EXPERIMENTAL VARIABLE EVALUATOR
              </span>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#ffffff] leading-[1.06]">
                THE HUMAN EXPERIMENT
              </h1>
            </div>

            {/* Concentric E.V.E. Optical Iris Visualizer */}
            <div className="relative flex items-center justify-center w-44 h-44 sm:w-48 sm:h-48 shrink-0">
              <div className="absolute inset-0 rounded-full border border-[#79d1ff]/25 orbit-slow" />
              <div className="absolute inset-2.5 rounded-full border border-dashed border-[#aef74e]/35 orbit-reverse" />
              <div className="absolute inset-5 rounded-full border border-[#79d1ff]/45" />
              <div className="relative w-32 h-32 rounded-full overflow-hidden border-2 border-[#aef74e]/60 shadow-[0_0_25px_rgba(121,209,255,0.22)] bg-[#0a0f14]">
                <img
                  src="/src/assets/images/eve_optical_aperture_1796060399150.jpg"
                  alt="E.V.E. neural optical aperture"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0a0f14]/80 via-transparent to-transparent" />
                <div className="absolute bottom-2 inset-x-0 text-center font-mono text-[9px] text-[#aef74e] tracking-widest uppercase">
                  AWAITING INPUT
                </div>
              </div>
            </div>

            <div className="relative z-10 w-full flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={onBeginExperiment}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-xs sm:text-sm font-mono font-bold uppercase tracking-wider bg-[#aef74e] text-[#102000] rounded hover:bg-[#c5ff7a] transition-colors shadow-[0_0_20px_rgba(174,247,78,0.28)] whitespace-nowrap"
              >
                <span>Begin Experiment</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onExploreArchive}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 text-xs sm:text-sm font-mono font-semibold uppercase tracking-wider bg-[#0a0f14]/35 text-[#79d1ff] border border-[#79d1ff]/40 rounded hover:bg-[#1b2025]/50 hover:border-[#79d1ff] transition-colors whitespace-nowrap"
              >
                <Archive className="w-4 h-4" />
                <span>Explore Archive{completedCount > 0 ? ` (${completedCount})` : ''}</span>
              </button>
            </div>
          </motion.div>

          {/* Right Panel: E.V.E. Harmonics & Facility Baseline */}
          <div className="lg:col-span-3 glass-panel rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-[#252a30] pb-2.5">
                <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#aef74e] font-semibold">
                  E.V.E. HARMONICS
                </span>
                <span className="font-mono text-[9px] text-[#8c947d]">128 Hz</span>
              </div>

              <div className="bg-[#0a0f14]/30 border border-[#79d1ff]/20 rounded-lg p-3">
                <svg
                  viewBox="0 0 240 64"
                  className="w-full h-16"
                  role="img"
                  aria-label="E.V.E. harmonic baseline waveform"
                >
                  <line x1="0" y1="32" x2="240" y2="32" stroke="#252a30" strokeWidth="1" />
                  <polyline
                    fill="none"
                    stroke="#79d1ff"
                    strokeWidth="1.75"
                    points="0,32 22,32 32,18 42,46 52,12 62,50 72,32 96,32 106,22 116,42 126,10 136,54 146,32 172,32 182,20 192,44 202,32 240,32"
                  />
                  <polyline
                    fill="none"
                    stroke="#aef74e"
                    strokeWidth="1.25"
                    strokeDasharray="3 3"
                    points="0,36 30,36 45,26 60,42 75,36 120,36 135,24 150,44 165,36 240,36"
                  />
                </svg>
                <div className="flex justify-between font-mono text-[9px] text-[#8c947d] mt-1">
                  <span>SYNC DRIFT: 0.02%</span>
                  <span className="text-[#aef74e]">LOCKED</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 font-mono">
              <div className="p-3 rounded bg-[#0a0f14]/30 border border-[#79d1ff]/20">
                <div className="text-[9px] text-[#8c947d] uppercase">Divisions</div>
                <div className="text-lg font-bold text-[#ffffff] tabular-nums">06</div>
              </div>
              <div className="p-3 rounded bg-[#0a0f14]/30 border border-[#79d1ff]/20">
                <div className="text-[9px] text-[#8c947d] uppercase">Classified</div>
                <div className="text-lg font-bold text-[#79d1ff] tabular-nums">05</div>
              </div>
              <div className="p-3 rounded bg-[#0a0f14]/30 border border-[#79d1ff]/20 col-span-2 flex items-center justify-between">
                <div>
                  <div className="text-[9px] text-[#8c947d] uppercase">Evaluation Engine</div>
                  <div className="text-xs font-semibold text-[#aef74e]">Adaptive 5-Stage Loop</div>
                </div>
                <Cpu className="w-4 h-4 text-[#aef74e]" />
              </div>
            </div>
          </div>
        </div>

        {/* 3 Active Simulation Metrics Bento Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="glass-panel rounded-xl p-5 space-y-2 border-t-2 border-t-[#aef74e]">
            <div className="flex items-center justify-between font-mono text-[10px] text-[#8c947d] uppercase">
              <span>01 // SIX MORAL DIVISIONS</span>
              <Activity className="w-3.5 h-3.5 text-[#aef74e]" />
            </div>
            <h2 className="font-display text-lg font-semibold text-[#ffffff]">
              Dynamic Scenario Matrix
            </h2>
            <p className="text-xs sm:text-sm text-[#c1cab1] leading-relaxed">
              Morality, Survival, Trust, Power, Identity, and The Unknown—calibrated dynamically to your selected intensity and history.
            </p>
          </div>

          <div className="glass-panel rounded-xl p-5 space-y-2 border-t-2 border-t-[#79d1ff]">
            <div className="flex items-center justify-between font-mono text-[10px] text-[#8c947d] uppercase">
              <span>02 // VARIABLE RE-EVALUATION</span>
              <Cpu className="w-3.5 h-3.5 text-[#79d1ff]" />
            </div>
            <h2 className="font-display text-lg font-semibold text-[#ffffff]">
              Pressure &amp; Cross-Exam
            </h2>
            <p className="text-xs sm:text-sm text-[#c1cab1] leading-relaxed">
              Every decision faces a mid-trial variable twist, consequence propagation, and direct interrogation by E.V.E.
            </p>
          </div>

          <div className="glass-panel rounded-xl p-5 space-y-2 border-t-2 border-t-[#ffb4ab]">
            <div className="flex items-center justify-between font-mono text-[10px] text-[#8c947d] uppercase">
              <span>03 // NON-DIAGNOSTIC PROTOCOL</span>
              <Shield className="w-3.5 h-3.5 text-[#ffb4ab]" />
            </div>
            <h2 className="font-display text-lg font-semibold text-[#ffffff]">
              Reflective Telemetry
            </h2>
            <p className="text-xs sm:text-sm text-[#c1cab1] leading-relaxed">
              E.V.E. never grades you right or wrong—only examining consistency, trade-offs, and reasoning under uncertainty.
            </p>
          </div>
        </section>

        {/* Interactive Facility Terminal Drawer */}
        <section
          id="telemetry-bus"
          className="glass-panel rounded-xl overflow-hidden"
        >
          <div className="px-4 py-2.5 bg-[#0a0f14]/30 border-b border-[#79d1ff]/15 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-xs text-[#dee3ea]">
              <Terminal className="w-3.5 h-3.5 text-[#aef74e]" />
              <span>FACILITY_V9://DAEMON/SUBJECT_BUS.LOG</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedPaused((p) => !p)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#0a0f14]/35 border border-[#79d1ff]/20 font-mono text-[10px] uppercase text-[#c1cab1] hover:text-[#ffffff]"
            >
              {feedPaused ? (
                <>
                  <Play className="w-3 h-3 text-[#aef74e]" />
                  <span>Resume Feed</span>
                </>
              ) : (
                <>
                  <Pause className="w-3 h-3 text-[#79d1ff]" />
                  <span>Pause Feed</span>
                </>
              )}
            </button>
          </div>

          <div className="p-4 bg-[#0a0f14]/25 font-mono text-xs space-y-1.5 max-h-40 overflow-y-auto">
            {terminalLogs.map((entry, i) => (
              <div
                key={`${i}-${entry.slice(0, 18)}`}
                className={
                  entry.startsWith('>')
                    ? 'text-[#aef74e]'
                    : entry.includes('E.V.E.')
                    ? 'text-[#79d1ff]'
                    : 'text-[#c1cab1]'
                }
              >
                {entry}
              </div>
            ))}
          </div>

          <form
            onSubmit={handleCommandSubmit}
            className="px-4 py-2.5 bg-[#0a0f14]/30 border-t border-[#79d1ff]/15 flex items-center gap-2"
          >
            <span className="font-mono text-xs text-[#aef74e] select-none">&gt;_</span>
            <label htmlFor="landing-terminal-cmd" className="sr-only">
              Facility terminal command
            </label>
            <input
              id="landing-terminal-cmd"
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              placeholder="Enter directive (try: help, scan-vitals, query-eve, begin)..."
              className="flex-1 bg-transparent text-xs font-mono text-[#dee3ea] placeholder:text-[#8c947d]/80 focus:outline-none"
            />
            <button
              type="submit"
              className="px-3 py-1 rounded bg-[#1b2025]/50 hover:bg-[#252a30]/70 border border-[#79d1ff]/20 font-mono text-[10px] uppercase text-[#dee3ea] transition-colors"
            >
              Exec
            </button>
          </form>
        </section>
      </main>

      {/* Quiet Disclaimer Footer */}
      <footer className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 pb-6 pt-4 border-t border-[#252a30]/70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#8c947d] font-mono">
        <span>Fictional experimental simulation · Reflective entertainment, not psychological diagnosis.</span>
        <span>Audio off by default</span>
      </footer>
    </div>
  );
}
