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

interface ControlRoomScreenProps {
  profile: SubjectProfile;
  sessions: ExperimentSession[];
  aiConfigured: boolean | null;
  onToggleSound: () => void;
  onStartCategory: (category: StandardCategory) => void;
  onStartSecret: (secret: SecretExperimentDef) => void;
  onNavigate: (screen: AppScreen) => void;
}

export function ControlRoomScreen({
  profile,
  sessions,
  aiConfigured,
  onStartCategory,
  onStartSecret,
  onNavigate,
}: ControlRoomScreenProps) {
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
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Chamber Overview Header */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.14em] uppercase text-[#79d1ff]">
            <span className="w-2 h-2 rounded-full bg-[#aef74e] animate-pulse" />
            <span>CHAMBER 04 // CENTRAL TELEMETRY DECK</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#ffffff] uppercase">
            Experiment Control Room
          </h1>
          <p className="text-sm text-[#c1cab1] max-w-2xl leading-relaxed">
            “{eveGreeting}”
          </p>
        </div>

        {aiConfigured === false && (
          <div className="px-3 py-2 rounded glass-panel border border-[#ffb547]/50 font-mono text-xs text-[#ffb547] shrink-0">
            AI Key Missing · Offline Calibration Active
          </div>
        )}
      </section>

      {/* 4 KPI Telemetry Cards */}
      <section
        aria-label="Subject telemetry metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {/* KPI 1: Neural Synchrony / Avg Confidence */}
        <div className="glass-panel rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#8c947d]">
            <span>AVG CONFIDENCE</span>
            <span className="text-[#aef74e]">SYNC</span>
          </div>
          <div className="flex items-end justify-between gap-2">
            <div>
              <div className="font-mono text-2xl font-bold text-[#ffffff] tabular-nums">
                {sessions.length > 0 ? `${avgConfidence}%` : '--'}
              </div>
              <div className="font-mono text-[10px] text-[#c1cab1]">
                {sessions.length > 0 ? 'Stated decision certainty' : 'Awaiting baseline'}
              </div>
            </div>
            <svg viewBox="0 0 80 28" className="w-20 h-7 shrink-0" aria-hidden="true">
              <polyline
                fill="none"
                stroke="#aef74e"
                strokeWidth="1.75"
                points="0,18 14,18 22,8 30,22 38,10 46,18 60,18 68,12 80,16"
              />
            </svg>
          </div>
        </div>

        {/* KPI 2: Completed Simulations */}
        <div className="glass-panel rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#8c947d]">
            <span>COMPLETED TRIALS</span>
            <span className="text-[#79d1ff] tabular-nums">{distinctDivisions}/6 DIV</span>
          </div>
          <div className="space-y-2">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-[#ffffff] tabular-nums">
                {profile.completedCount}
              </span>
              <span className="font-mono text-[10px] text-[#8c947d] uppercase">ARCHIVED</span>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {[1, 2, 3, 4, 5, 6].map((step) => (
                <div
                  key={step}
                  className={`h-1.5 rounded-sm ${
                    step <= distinctDivisions ? 'bg-[#79d1ff]' : 'bg-[#252a30]'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* KPI 3: Classification Alignment */}
        <div className="glass-panel rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#8c947d]">
            <span>CLASSIFICATION</span>
            <span className="text-[#aef74e] tabular-nums">{profile.exp} EXP</span>
          </div>
          <div className="space-y-2">
            <div className="font-display text-lg font-bold text-[#aef74e] truncate">
              {profile.classification}
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#0a0f14] overflow-hidden">
              <div
                className="h-full bg-[#aef74e] transition-all duration-300"
                style={{ width: `${tierInfo.progressPercent}%` }}
              />
            </div>
            <div className="font-mono text-[10px] text-[#8c947d]">
              {tierInfo.next
                ? `${tierInfo.next.minExp - profile.exp} EXP to ${tierInfo.next.title}`
                : 'Maximum Tier Reached'}
            </div>
          </div>
        </div>

        {/* KPI 4: Decision Revisions */}
        <div className="glass-panel rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#8c947d]">
            <span>PRESSURE REVISIONS</span>
            <span className="text-[#ffb4ab]">STAGE 02</span>
          </div>
          <div className="flex items-end justify-between">
            <div>
              <div className="font-mono text-2xl font-bold text-[#ffffff] tabular-nums">
                {revisedCount}
              </div>
              <div className="font-mono text-[10px] text-[#c1cab1]">
                {sessions.length > 0
                  ? `${Math.round((revisedCount / sessions.length) * 100)}% shift rate`
                  : 'Hold vs revise ratio'}
              </div>
            </div>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#1b2025] text-[#c1cab1] uppercase">
              {profile.timedDecisions ? 'TIMED: 60S' : 'UNTIMED'}
            </span>
          </div>
        </div>
      </section>

      {/* Primary 8/4 Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 Columns */}
        <div className="lg:col-span-8 space-y-6">
          {/* Active Simulation Launch Banner */}
          <section className="glass-panel rounded-xl p-5 sm:p-6 space-y-5 relative overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#252a30] pb-3">
              <div className="flex items-center gap-2 font-mono text-xs text-[#aef74e]">
                <Activity className="w-4 h-4" />
                <span>ACTIVE SIMULATION STANDBY</span>
              </div>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#1b2025] text-[#79d1ff] uppercase">
                NEXT RECOMMENDED: {nextRecommendedCategory}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="space-y-1.5 max-w-xl">
                <h2 className="font-display text-xl font-bold text-[#ffffff]">
                  Initiate Next Cognitive Variable Exposure
                </h2>
                <p className="text-sm text-[#c1cab1] leading-relaxed">
                  E.V.E. synthesizes a unique scenario calibrated to your intensity ({profile.intensity}) and past reasoning history, followed by Stage 02 variable disruption and live cross-examination.
                </p>
              </div>
              <div className="flex flex-col sm:items-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onStartCategory(nextRecommendedCategory)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-[#aef74e] text-[#102000] font-mono text-xs font-bold uppercase tracking-wider hover:bg-[#c5ff7a] transition-colors shadow-[0_0_20px_rgba(174,247,78,0.22)] whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Run Next Trial ({nextRecommendedCategory})</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('categories')}
                  className="inline-flex items-center justify-center gap-1.5 text-xs font-mono text-[#79d1ff] hover:underline"
                >
                  <span>Browse All Protocols</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </section>

          {/* 01. Six Divisions Launch Matrix */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-lg font-bold text-[#ffffff] uppercase tracking-wide">
                01. Experiment Divisions Matrix
              </h2>
              <span className="font-mono text-xs text-[#8c947d]">
                Click any division to initialize trial
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {STANDARD_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onStartCategory(cat.id)}
                  className="group glass-panel rounded-xl p-4 sm:p-5 text-left space-y-2.5 hover:border-[#aef74e]/60 hover:bg-[#1b2025]/45 transition-all"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                    <span className="px-1.5 py-0.5 rounded bg-[#0a0f14]/40 text-[#79d1ff]">
                      {cat.code}
                    </span>
                    <span className="text-[#aef74e] opacity-80 group-hover:opacity-100 inline-flex items-center gap-1">
                      INITIATE <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-[#ffffff] uppercase">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-[#c1cab1] leading-relaxed">{cat.tagline}</p>
                </button>
              ))}
            </div>
          </section>

          {/* 02. Previous Experiment Logs Table */}
          <section className="glass-panel rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#252a30] pb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#79d1ff]" />
                <h2 className="font-display text-base font-bold text-[#ffffff] uppercase">
                  02. Previous Experiment Logs
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('archive')}
                className="font-mono text-xs text-[#79d1ff] hover:underline"
              >
                Open Full Archive &rarr;
              </button>
            </div>

            {sessions.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs">
                  <thead>
                    <tr className="text-[10px] text-[#8c947d] uppercase border-b border-[#252a30]">
                      <th className="py-2 pr-3">Scenario</th>
                      <th className="py-2 px-3">Division</th>
                      <th className="py-2 px-3">Confidence</th>
                      <th className="py-2 px-3">Shift</th>
                      <th className="py-2 pl-3 text-right">Reward</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#252a30]/70">
                    {sessions.slice(0, 5).map((s) => (
                      <tr
                        key={s.sessionId}
                        onClick={() => onNavigate('archive')}
                        className="hover:bg-[#1b2025]/40 cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 pr-3 text-[#dee3ea] font-sans font-medium max-w-[200px] truncate">
                          {s.experimentTitle}
                        </td>
                        <td className="py-2.5 px-3 text-[#79d1ff]">{s.category}</td>
                        <td className="py-2.5 px-3 tabular-nums text-[#c1cab1]">{s.confidence}%</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] uppercase ${
                              s.revised
                                ? 'bg-[#ffb547]/15 text-[#ffb547]'
                                : 'bg-[#aef74e]/15 text-[#aef74e]'
                            }`}
                          >
                            {s.revised ? 'REVISED' : 'HELD'}
                          </span>
                        </td>
                        <td className="py-2.5 pl-3 text-right tabular-nums text-[#aef74e]">
                          +{s.expEarned} EXP
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-[#c1cab1] leading-relaxed">
                No completed trials recorded yet. Your decisions, revisions, E.V.E. transcripts, and post-experiment analyses will appear here once you complete your first experiment.
              </p>
            )}
          </section>
        </div>

        {/* Right 4 Columns */}
        <div className="lg:col-span-4 space-y-5">
          {/* Live Neural Sensors HUD */}
          <section className="glass-panel rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#252a30] pb-2.5">
              <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#79d1ff] font-semibold">
                LIVE NEURAL SENSORS HUD
              </span>
              <span className="font-mono text-[9px] text-[#aef74e]">CALIBRATED</span>
            </div>

            <div className="space-y-2.5 font-mono text-[10px]">
              {[
                { label: 'ALPHA COHERENCE', pct: 84, color: 'bg-[#aef74e]' },
                { label: 'BETA DELIBERATION', pct: 68, color: 'bg-[#79d1ff]' },
                { label: 'THETA UNCERTAINTY', pct: 42, color: 'bg-[#ffb547]' },
                { label: 'AMYGDALA TENSION', pct: sessions.length > 0 ? 54 : 18, color: 'bg-[#ffb4ab]' },
              ].map((band) => (
                <div key={band.label} className="space-y-1">
                  <div className="flex justify-between text-[#c1cab1]">
                    <span>{band.label}</span>
                    <span className="tabular-nums">{band.pct}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#0a0f14] overflow-hidden">
                    <div className={`h-full rounded-full ${band.color}`} style={{ width: `${band.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Classified Secret Vault */}
          <section className="glass-panel rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[#252a30] pb-2.5">
              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#ffb4ab] font-semibold">
                <Shield className="w-3.5 h-3.5" />
                <span>CLASSIFIED VAULT</span>
              </div>
              <span className="font-mono text-[10px] text-[#8c947d]">
                {profile.unlockedSecrets.length}/{SECRET_EXPERIMENTS.length} UNLOCKED
              </span>
            </div>

            <div className="divide-y divide-[#252a30]">
              {SECRET_EXPERIMENTS.map((sec) => {
                const unlocked = profile.completedCount >= sec.unlockRequirementCount;
                return (
                  <div key={sec.secretId} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] text-[#8c947d]">
                        {sec.code} · {sec.subtitle}
                      </div>
                      <div className="text-sm font-semibold text-[#ffffff] truncate">{sec.title}</div>
                    </div>
                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => onStartSecret(sec)}
                        className="px-2.5 py-1.5 rounded bg-[#0a0f14]/35 border border-[#79d1ff]/60 text-[#79d1ff] font-mono text-[10px] font-bold uppercase hover:bg-[#79d1ff] hover:text-[#001e2c] transition-colors shrink-0"
                      >
                        Enter
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#8c947d] shrink-0">
                        <Lock className="w-3 h-3" />
                        {sec.unlockRequirementCount}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Tactical Command Bench */}
          <section className="glass-panel rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#8c947d]">
              <Terminal className="w-3.5 h-3.5 text-[#aef74e]" />
              <span>TACTICAL COMMAND BENCH</span>
            </div>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => onNavigate('classifications')}
                className="w-full py-2 px-3 rounded bg-[#0a0f14]/30 hover:bg-[#1b2025]/45 border border-[#79d1ff]/20 font-mono text-xs text-[#dee3ea] flex items-center justify-between transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-[#aef74e]" />
                  VIEW CLASSIFICATION TIERS
                </span>
                <span className="text-[#8c947d]">{profile.achievements.length}/10</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="w-full py-2 px-3 rounded bg-[#0a0f14]/30 hover:bg-[#1b2025]/45 border border-[#79d1ff]/20 font-mono text-xs text-[#dee3ea] flex items-center justify-between transition-colors"
              >
                <span>CALIBRATE EXPOSURE PARAMETERS</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#79d1ff]" />
              </button>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
