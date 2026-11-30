import { ArrowRight, Lock, Volume2, VolumeX, Play } from 'lucide-react';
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
  onToggleSound,
  onStartCategory,
  onStartSecret,
  onNavigate,
}: ControlRoomScreenProps) {
  const tierInfo = getNextClassificationTier(profile.exp);
  const nextRecommendedCategory =
    profile.preferredCategories[sessions.length % Math.max(1, profile.preferredCategories.length)] ||
    'MORALITY';

  const latestSession = sessions[0] ?? null;

  const eveGreeting =
    sessions.length === 0
      ? `Subject ${profile.subjectId}, your file is currently blank. Select a division to establish your baseline.`
      : `Welcome back, ${profile.subjectId}. Across ${sessions.length} recorded trial${
          sessions.length === 1 ? '' : 's'
        }, your stated confidence averages ${Math.round(
          sessions.reduce((acc, s) => acc + s.confidence, 0) / sessions.length,
        )}%. Let us see whether your framework holds under new variables.`;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Telemetry Strip */}
      <section
        aria-label="Subject telemetry"
        className="bg-[#10151A] border border-[#1E2731] rounded-lg px-5 py-4 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
          <div>
            <span className="text-[#89939D]">Subject </span>
            <span className="font-mono font-semibold text-[#F2F4F5]">{profile.subjectId}</span>
          </div>
          <span className="text-[#1E2731]" aria-hidden="true">/</span>
          <div>
            <span className="text-[#89939D]">Classification </span>
            <span className="font-mono font-semibold text-[#B5FF55]">{profile.classification}</span>
          </div>
          <span className="text-[#1E2731]" aria-hidden="true">/</span>
          <div>
            <span className="text-[#89939D]">EXP </span>
            <span className="font-mono tabular-nums font-semibold text-[#F2F4F5]">
              {profile.exp}
            </span>
            {tierInfo.next && (
              <span className="font-mono tabular-nums text-[#89939D]">
                {' '}/ {tierInfo.next.minExp} ({tierInfo.next.title})
              </span>
            )}
          </div>
          <span className="text-[#1E2731]" aria-hidden="true">/</span>
          <div>
            <span className="text-[#89939D]">Completed </span>
            <span className="font-mono tabular-nums font-semibold text-[#54C8FF]">
              {profile.completedCount}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {aiConfigured === false && (
            <span className="text-xs font-mono text-[#FFB547]">
              AI Key Missing · Calibration Mode Available
            </span>
          )}
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={profile.soundEnabled ? 'Mute sound' : 'Enable sound'}
            className="inline-flex items-center gap-1.5 text-xs font-mono text-[#89939D] hover:text-[#F2F4F5] px-2.5 py-1.5 border border-[#1E2731] rounded-md transition-colors"
          >
            {profile.soundEnabled ? (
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
      </section>

      {/* Primary Focal Anchor: E.V.E. Observation Chamber */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-[#10151A] border border-[#1E2731] rounded-lg p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4 text-xs font-mono text-[#89939D]">
              <span>E.V.E. — Experimental Variable Evaluator</span>
              <span className="text-[#54C8FF]">Intensity: {profile.intensity}</span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F2F4F5] text-balance">
              Experiment Control Room
            </h1>

            <p className="text-base text-[#F2F4F5]/90 leading-relaxed max-w-2xl">
              “{eveGreeting}”
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              type="button"
              onClick={() => onStartCategory(nextRecommendedCategory)}
              className="inline-flex items-center gap-2.5 px-5 py-2.5 text-sm font-semibold bg-[#B5FF55] text-[#080A0D] rounded-md hover:bg-[#c8ff80] transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Run Next Trial ({nextRecommendedCategory})</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('categories')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#151B22] border border-[#1E2731] text-[#F2F4F5] rounded-md hover:border-[#54C8FF]/60 transition-colors"
            >
              <span>Browse All Divisions</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Aperture & Progression Meter */}
        <div className="lg:col-span-4 bg-[#10151A] border border-[#1E2731] rounded-lg p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center gap-4">
            <img
              src="/src/assets/images/eve_optical_aperture_1796060399150.jpg"
              alt="E.V.E. aperture monitor"
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-md object-cover border border-[#1E2731] shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-mono text-[#89939D]">Active Designation</div>
              <div className="font-display text-lg font-semibold text-[#F2F4F5] truncate">
                {profile.classification}
              </div>
              <div className="text-xs text-[#89939D]">
                {tierInfo.next
                  ? `${tierInfo.next.minExp - profile.exp} EXP to ${tierInfo.next.title}`
                  : 'Maximum Tier Reached'}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono text-[#89939D]">
              <span>Tier Calibration</span>
              <span className="tabular-nums text-[#F2F4F5]">{tierInfo.progressPercent}%</span>
            </div>
            <div className="w-full h-2 bg-[#080A0D] border border-[#1E2731] rounded-sm overflow-hidden">
              <div
                className="h-full bg-[#B5FF55] transition-all duration-300"
                style={{ width: `${tierInfo.progressPercent}%` }}
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#1E2731] flex items-center justify-between text-xs">
            <span className="text-[#89939D]">
              Achievements: <strong className="font-mono tabular-nums text-[#F2F4F5]">{profile.achievements.length}/10</strong>
            </span>
            <button
              type="button"
              onClick={() => onNavigate('classifications')}
              className="text-[#54C8FF] hover:underline font-medium"
            >
              View Progression
            </button>
          </div>
        </div>
      </section>

      {/* Six Divisions Quick Launch */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-semibold text-[#F2F4F5]">
            01. Experiment Divisions
          </h2>
          <span className="text-xs font-mono text-[#89939D]">
            Select any division to generate a dynamic scenario
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {STANDARD_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onStartCategory(cat.id)}
              className="group text-left bg-[#10151A] border border-[#1E2731] rounded-lg p-5 space-y-3 hover:border-[#B5FF55]/70 hover:bg-[#151B22] transition-colors focus-visible:outline-2 focus-visible:outline-[#B5FF55]"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-mono text-[#89939D]">
                <span>{cat.code}</span>
                <span className="text-[#B5FF55] opacity-0 group-hover:opacity-100 transition-opacity">
                  Initiate &rarr;
                </span>
              </div>
              <h3 className="font-display text-lg font-semibold text-[#F2F4F5]">
                {cat.name}
              </h3>
              <p className="text-sm text-[#89939D] leading-relaxed">{cat.tagline}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Bottom Split: Secret Protocols & Latest Archive Entry */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#10151A] border border-[#1E2731] rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-lg font-semibold text-[#F2F4F5]">
              02. Classified Protocols
            </h2>
            <span className="text-xs font-mono text-[#89939D]">
              {profile.unlockedSecrets.length} / {SECRET_EXPERIMENTS.length} Unlocked
            </span>
          </div>

          <div className="divide-y divide-[#1E2731]">
            {SECRET_EXPERIMENTS.map((sec) => {
              const unlocked = profile.completedCount >= sec.unlockRequirementCount;
              return (
                <div
                  key={sec.secretId}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-xs font-mono text-[#89939D]">
                      <span>{sec.code}</span>
                      <span aria-hidden="true">·</span>
                      <span>{sec.subtitle}</span>
                    </div>
                    <div className="text-sm font-semibold text-[#F2F4F5]">{sec.title}</div>
                  </div>
                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => onStartSecret(sec)}
                      className="px-3.5 py-1.5 text-xs font-semibold bg-[#151B22] border border-[#54C8FF]/60 text-[#54C8FF] rounded-md hover:bg-[#54C8FF] hover:text-[#080A0D] transition-colors whitespace-nowrap self-start sm:self-center"
                    >
                      Enter Protocol
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#89939D] whitespace-nowrap">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Requires {sec.unlockRequirementCount} completed</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#10151A] border border-[#1E2731] rounded-lg p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[#F2F4F5]">
                03. Recent Archive Entry
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('archive')}
                className="text-xs font-medium text-[#54C8FF] hover:underline"
              >
                Open Archive
              </button>
            </div>

            {latestSession ? (
              <div className="space-y-3 pt-2">
                <div className="text-xs font-mono text-[#89939D]">
                  {latestSession.category} · {latestSession.difficulty} ·{' '}
                  {new Date(latestSession.createdAt).toLocaleDateString()}
                </div>
                <div className="font-display text-base font-semibold text-[#F2F4F5]">
                  {latestSession.experimentTitle}
                </div>
                <p className="text-sm text-[#89939D] leading-relaxed line-clamp-4">
                  {latestSession.analysis.decisionSummary}
                </p>
                <div className="text-xs font-mono text-[#B5FF55]">
                  +{latestSession.expEarned} EXP · Confidence {latestSession.confidence}%
                </div>
              </div>
            ) : (
              <p className="text-sm text-[#89939D] leading-relaxed pt-2">
                No completed trials recorded yet. Your decisions, revisions, E.V.E. transcripts, and post-experiment analyses will appear here once you complete your first experiment.
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-[#1E2731] text-xs text-[#89939D]">
            E.V.E. logs decisions without judging morality—only examining consistency, sacrifice, and reasoning.
          </div>
        </div>
      </section>
    </main>
  );
}
