import {
  ArrowRight,
  Lock,
  Play,
  Activity,
  Shield,
  Terminal,
  Sparkles,
  FileText,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import type {
  AppScreen,
  ExperimentSession,
  SecretExperimentDef,
  StandardCategory,
  SubjectProfile,
} from '../types/experiment';
import {
  SECRET_EXPERIMENTS,
  STANDARD_CATEGORIES,
  getNextClassificationTier,
} from '../utils/progression';
import { animateSectionStagger } from '../animations/facilityTimelines.js';
import type { EveVisualState } from '../hooks/useEveVisualState';
import { NeuralTelemetrySvg } from '../visualizers/NeuralTelemetrySvg';

interface ControlRoomScreenProps {
  profile: SubjectProfile;
  sessions: ExperimentSession[];
  aiConfigured: boolean | null;
  eveState: EveVisualState;
  eveStatusLabel: string;
  reducedMotion: boolean;
  onToggleSound: () => void;
  onStartCategory: (category: StandardCategory) => void;
  onStartSecret: (secret: SecretExperimentDef) => void;
  onNavigate: (screen: AppScreen) => void;
}

export function ControlRoomScreen({
  profile,
  sessions,
  aiConfigured,
  eveState,
  eveStatusLabel,
  reducedMotion,
  onStartCategory,
  onStartSecret,
  onNavigate,
}: ControlRoomScreenProps) {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    return animateSectionStagger(rootRef.current, '[data-gsap="section-reveal"]', reducedMotion);
  }, [reducedMotion]);

  const tierInfo = getNextClassificationTier(profile.exp);
  const nextRecommendedCategory =
    profile.preferredCategories[sessions.length % Math.max(1, profile.preferredCategories.length)] ||
    'MORALITY';

  const avgConfidence =
    sessions.length > 0
      ? Math.round(sessions.reduce((acc, s) => acc + s.confidence, 0) / sessions.length)
      : 0;
  const revisedCount = sessions.filter((s) => s.revised).length;
  const distinctDivisions = new Set(sessions.map((s) => s.category)).size;

  const eveGreeting =
    sessions.length === 0
      ? `Subject ${profile.subjectId}, your dossier is currently unpopulated. Initiate a protocol to calibrate your decision baseline.`
      : `Welcome back, ${profile.subjectId}. Across ${sessions.length} recorded trial${
          sessions.length === 1 ? '' : 's'
        }, your stated confidence averages ${avgConfidence}%. Let us observe how your framework holds under new variables.`;

  return (
    <main ref={rootRef} className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Chamber Overview Header */}
      <section data-gsap="section-reveal" className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.14em] uppercase text-[#54C8FF]">
            <span className="w-2 h-2 rounded-full bg-[#B5FF55] animate-pulse" />
            <span>CHAMBER 04 // {eveState} · {eveStatusLabel}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F2F4F5] uppercase">
            Experiment Control Room
          </h1>
          <p className="text-sm text-[#C6CED6] max-w-2xl leading-relaxed">
            “{eveGreeting}”
          </p>
        </div>

        {aiConfigured === false && (
          <div className="px-3 py-2 rounded glass-panel border border-[#FFB547]/50 font-mono text-xs text-[#FFB547] shrink-0">
            AI Key Missing · Offline Calibration Active
          </div>
        )}
      </section>

      {/* 4 KPI Telemetry Cards */}
      <section
        aria-label="Subject telemetry metrics"
        data-gsap="section-reveal"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <div className="glass-panel rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#89939D]">
            <span>AVG CONFIDENCE</span>
            <span className="text-[#B5FF55]">SYNC</span>
          </div>
          <div className="flex items-end justify-between gap-2">
            <div>
              <div className="font-mono text-2xl font-bold text-[#F2F4F5] tabular-nums">
                {sessions.length > 0 ? `${avgConfidence}%` : '--'}
              </div>
              <div className="font-mono text-[10px] text-[#C6CED6]">
                {sessions.length > 0 ? 'Stated decision certainty' : 'Awaiting baseline'}
              </div>
            </div>
            <NeuralTelemetrySvg eveState={eveState} className="w-24 h-8 shrink-0" />
          </div>
        </div>

        <div className="glass-panel rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#89939D]">
            <span>COMPLETED TRIALS</span>
            <span className="text-[#54C8FF] tabular-nums">{distinctDivisions}/6 DIV</span>
          </div>
          <div className="space-y-2">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-[#F2F4F5] tabular-nums">
                {profile.completedCount}
              </span>
              <span className="font-mono text-[10px] text-[#89939D] uppercase">ARCHIVED</span>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {[1, 2, 3, 4, 5, 6].map((step) => (
                <div
                  key={step}
                  className={`h-1.5 rounded-sm ${
                    step <= distinctDivisions ? 'bg-[#54C8FF]' : 'bg-[#1E2731]'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="glass-panel rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#89939D]">
            <span>CLASSIFICATION</span>
            <span className="text-[#B5FF55] tabular-nums">{profile.exp} EXP</span>
          </div>
          <div className="space-y-2">
            <div className="font-display text-lg font-bold text-[#B5FF55] truncate">
              {profile.classification}
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#080A0D] overflow-hidden">
              <div
                className="h-full bg-[#B5FF55] transition-all duration-300"
                style={{ width: `${tierInfo.progressPercent}%` }}
              />
            </div>
            <div className="font-mono text-[10px] text-[#89939D]">
              {tierInfo.next
                ? `${tierInfo.next.minExp - profile.exp} EXP to ${tierInfo.next.title}`
                : 'Maximum Tier Reached'}
            </div>
          </div>
        </div>

        <div className="glass-panel rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#89939D]">
            <span>PRESSURE REVISIONS</span>
            <span className="text-[#FF5555]">STAGE 02</span>
          </div>
          <div className="flex items-end justify-between">
            <div>
              <div className="font-mono text-2xl font-bold text-[#F2F4F5] tabular-nums">
                {revisedCount}
              </div>
              <div className="font-mono text-[10px] text-[#C6CED6]">
                {sessions.length > 0
                  ? `${Math.round((revisedCount / sessions.length) * 100)}% shift rate`
                  : 'Hold vs revise ratio'}
              </div>
            </div>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#151B22] text-[#C6CED6] uppercase">
              {profile.timedDecisions ? 'TIMED: 60S' : 'UNTIMED'}
            </span>
          </div>
        </div>
      </section>

      {/* Primary 8/4 Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          <section
            data-gsap="section-reveal"
            className="glass-panel rounded-xl p-5 sm:p-6 space-y-5 relative overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2731] pb-3">
              <div className="flex items-center gap-2 font-mono text-xs text-[#B5FF55]">
                <Activity className="w-4 h-4" />
                <span>ACTIVE SIMULATION STANDBY</span>
              </div>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#151B22] text-[#54C8FF] uppercase">
                NEXT RECOMMENDED: {nextRecommendedCategory}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="space-y-1.5 max-w-xl">
                <h2 className="font-display text-xl font-bold text-[#F2F4F5]">
                  Initiate Next Cognitive Variable Exposure
                </h2>
                <p className="text-sm text-[#C6CED6] leading-relaxed">
                  E.V.E. synthesizes a unique scenario calibrated to your intensity ({profile.intensity}) and past reasoning history, followed by Stage 02 variable disruption and live cross-examination.
                </p>
              </div>
              <div className="flex flex-col sm:items-end gap-2 shrink-0">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => onStartCategory(nextRecommendedCategory)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-[#B5FF55] text-[#081200] font-mono text-xs font-bold uppercase tracking-wider hover:bg-[#c8ff7c] transition-colors shadow-[0_0_20px_rgba(181,255,85,0.22)] whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Run Next Trial ({nextRecommendedCategory})</span>
                </motion.button>
                <button
                  type="button"
                  onClick={() => onNavigate('categories')}
                  className="inline-flex items-center justify-center gap-1.5 text-xs font-mono text-[#54C8FF] hover:underline"
                >
                  <span>Browse All Protocols</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </section>

          {/* 01. Six Divisions Launch Matrix */}
          <section data-gsap="section-reveal" className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-lg font-bold text-[#F2F4F5] uppercase tracking-wide">
                01. Experiment Divisions Matrix
              </h2>
              <span className="font-mono text-xs text-[#89939D]">
                Click any division to initialize trial
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {STANDARD_CATEGORIES.map((cat) => (
                <motion.button
                  key={cat.id}
                  type="button"
                  whileHover={reducedMotion ? undefined : { y: -2 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={() => onStartCategory(cat.id)}
                  className="group glass-panel rounded-xl p-4 sm:p-5 text-left space-y-2.5 hover:border-[#B5FF55]/60 hover:bg-[#151B22]/60 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                    <span className="px-1.5 py-0.5 rounded bg-[#080A0D]/55 text-[#54C8FF]">
                      {cat.code}
                    </span>
                    <span className="text-[#B5FF55] opacity-80 group-hover:opacity-100 inline-flex items-center gap-1">
                      INITIATE <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-[#F2F4F5] uppercase">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-[#C6CED6] leading-relaxed">{cat.tagline}</p>
                </motion.button>
              ))}
            </div>
          </section>

          {/* 02. Previous Experiment Logs Table */}
          <section data-gsap="section-reveal" className="glass-panel rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#1E2731] pb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#54C8FF]" />
                <h2 className="font-display text-base font-bold text-[#F2F4F5] uppercase">
                  02. Previous Experiment Logs
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('archive')}
                className="font-mono text-xs text-[#54C8FF] hover:underline"
              >
                Open Full Archive &rarr;
              </button>
            </div>

            {sessions.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs">
                  <thead>
                    <tr className="text-[10px] text-[#89939D] uppercase border-b border-[#1E2731]">
                      <th className="py-2 pr-3">Scenario</th>
                      <th className="py-2 px-3">Division</th>
                      <th className="py-2 px-3">Confidence</th>
                      <th className="py-2 px-3">Shift</th>
                      <th className="py-2 pl-3 text-right">Reward</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E2731]/70">
                    {sessions.slice(0, 5).map((s) => (
                      <tr
                        key={s.sessionId}
                        onClick={() => onNavigate('archive')}
                        className="hover:bg-[#151B22]/50 cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 pr-3 text-[#F2F4F5] font-sans font-medium max-w-[200px] truncate">
                          {s.experimentTitle}
                        </td>
                        <td className="py-2.5 px-3 text-[#54C8FF]">{s.category}</td>
                        <td className="py-2.5 px-3 tabular-nums text-[#C6CED6]">{s.confidence}%</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] uppercase ${
                              s.revised
                                ? 'bg-[#FFB547]/15 text-[#FFB547]'
                                : 'bg-[#B5FF55]/15 text-[#B5FF55]'
                            }`}
                          >
                            {s.revised ? 'REVISED' : 'HELD'}
                          </span>
                        </td>
                        <td className="py-2.5 pl-3 text-right tabular-nums text-[#B5FF55]">
                          +{s.expEarned} EXP
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-[#C6CED6] leading-relaxed">
                No completed trials recorded yet. Your decisions, revisions, E.V.E. transcripts, and post-experiment analyses will appear here once you complete your first experiment.
              </p>
            )}
          </section>
        </div>

        {/* Right 4 Columns */}
        <div className="lg:col-span-4 space-y-5">
          <section data-gsap="section-reveal" className="glass-panel rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#1E2731] pb-2.5">
              <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#54C8FF] font-semibold">
                LIVE NEURAL SENSORS HUD
              </span>
              <span className="font-mono text-[9px] text-[#B5FF55]">CALIBRATED</span>
            </div>

            <div className="space-y-2.5 font-mono text-[10px]">
              {[
                { label: 'ALPHA COHERENCE', pct: 84, color: 'bg-[#B5FF55]' },
                { label: 'BETA DELIBERATION', pct: 68, color: 'bg-[#54C8FF]' },
                { label: 'THETA UNCERTAINTY', pct: 42, color: 'bg-[#FFB547]' },
                { label: 'AMYGDALA TENSION', pct: sessions.length > 0 ? 54 : 18, color: 'bg-[#FF5555]' },
              ].map((band) => (
                <div key={band.label} className="space-y-1">
                  <div className="flex justify-between text-[#C6CED6]">
                    <span>{band.label}</span>
                    <span className="tabular-nums">{band.pct}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#080A0D] overflow-hidden">
                    <div className={`h-full rounded-full ${band.color}`} style={{ width: `${band.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section data-gsap="section-reveal" className="glass-panel rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[#1E2731] pb-2.5">
              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#FF5555] font-semibold">
                <Shield className="w-3.5 h-3.5" />
                <span>CLASSIFIED VAULT</span>
              </div>
              <span className="font-mono text-[10px] text-[#89939D]">
                {profile.unlockedSecrets.length}/{SECRET_EXPERIMENTS.length} UNLOCKED
              </span>
            </div>

            <div className="divide-y divide-[#1E2731]">
              {SECRET_EXPERIMENTS.map((sec) => {
                const unlocked = profile.completedCount >= sec.unlockRequirementCount;
                return (
                  <div key={sec.secretId} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] text-[#89939D]">
                        {sec.code} · {sec.subtitle}
                      </div>
                      <div className="text-sm font-semibold text-[#F2F4F5] truncate">{sec.title}</div>
                    </div>
                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => onStartSecret(sec)}
                        className="px-2.5 py-1.5 rounded bg-[#080A0D]/55 border border-[#54C8FF]/60 text-[#54C8FF] font-mono text-[10px] font-bold uppercase hover:bg-[#54C8FF] hover:text-[#04141D] transition-colors shrink-0"
                      >
                        Enter
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#89939D] shrink-0">
                        <Lock className="w-3 h-3" />
                        {sec.unlockRequirementCount}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <section data-gsap="section-reveal" className="glass-panel rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#89939D]">
              <Terminal className="w-3.5 h-3.5 text-[#B5FF55]" />
              <span>TACTICAL COMMAND BENCH</span>
            </div>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => onNavigate('classifications')}
                className="w-full py-2 px-3 rounded bg-[#080A0D]/40 hover:bg-[#151B22]/60 border border-[#54C8FF]/20 font-mono text-xs text-[#F2F4F5] flex items-center justify-between transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-[#B5FF55]" />
                  VIEW CLASSIFICATION TIERS
                </span>
                <span className="text-[#89939D]">{profile.achievements.length}/10</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="w-full py-2 px-3 rounded bg-[#080A0D]/40 hover:bg-[#151B22]/60 border border-[#54C8FF]/20 font-mono text-xs text-[#F2F4F5] flex items-center justify-between transition-colors"
              >
                <span>CALIBRATE EXPOSURE PARAMETERS</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#54C8FF]" />
              </button>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
