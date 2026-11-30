import { Award, Lock, CheckCircle2 } from 'lucide-react';
import type { SecretExperimentDef, SubjectProfile } from '../types/experiment';
import {
  ACHIEVEMENTS,
  CLASSIFICATION_TIERS,
  SECRET_EXPERIMENTS,
  getNextClassificationTier,
} from '../utils/progression';

interface ClassificationsScreenProps {
  profile: SubjectProfile;
  onStartSecret: (secret: SecretExperimentDef) => void;
}

export function ClassificationsScreen({
  profile,
  onStartSecret,
}: ClassificationsScreenProps) {
  const tierInfo = getNextClassificationTier(profile.exp);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      <div className="space-y-2">
        <p className="font-mono text-xs text-[#B5FF55]">Subject Progression</p>
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#F2F4F5]">
          Classifications &amp; Milestones
        </h1>
        <p className="text-sm text-[#89939D] max-w-2xl">
          EXP rewards thoughtful reasoning, exploring unfamiliar divisions, revisiting choices under new information, and engaging with E.V.E. These classifications are playful achievement titles, never psychological diagnoses.
        </p>
      </div>

      {/* Current Tier Banner */}
      <section className="bg-[#10151A] border border-[#1E2731] rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#89939D]">Current Title</div>
            <div className="font-display text-2xl font-bold text-[#B5FF55]">
              {tierInfo.current.title}
            </div>
            <p className="text-sm text-[#89939D] mt-1">{tierInfo.current.description}</p>
          </div>
          <div className="text-right">
            <div className="text-xs font-mono text-[#89939D]">Accumulated EXP</div>
            <div className="font-mono tabular-nums text-3xl font-bold text-[#F2F4F5]">
              {profile.exp}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-mono text-[#89939D]">
            <span>
              {tierInfo.next ? `Next: ${tierInfo.next.title} (${tierInfo.next.minExp} EXP)` : 'Apex Classification'}
            </span>
            <span className="tabular-nums">{tierInfo.progressPercent}%</span>
          </div>
          <div className="w-full h-2.5 bg-[#080A0D] border border-[#1E2731] rounded-sm overflow-hidden">
            <div
              className="h-full bg-[#B5FF55] transition-all duration-300"
              style={{ width: `${tierInfo.progressPercent}%` }}
            />
          </div>
        </div>
      </section>

      {/* Classification Ladder */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#F2F4F5]">
          01. Facility Classifications
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {CLASSIFICATION_TIERS.map((tier) => {
            const reached = profile.exp >= tier.minExp;
            const current = profile.classification === tier.title;
            return (
              <div
                key={tier.title}
                className={`p-5 rounded-lg border ${
                  current
                    ? 'bg-[#151B22] border-[#B5FF55]'
                    : reached
                    ? 'bg-[#10151A] border-[#54C8FF]/50'
                    : 'bg-[#10151A] border-[#1E2731] opacity-70'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono mb-2">
                  <span className={reached ? 'text-[#B5FF55]' : 'text-[#89939D]'}>
                    {tier.minExp} EXP
                  </span>
                  <span className="text-[#89939D]">
                    {current ? 'Active' : reached ? 'Achieved' : 'Locked'}
                  </span>
                </div>
                <div className="font-display text-lg font-semibold text-[#F2F4F5]">
                  {tier.title}
                </div>
                <p className="text-xs text-[#89939D] mt-1.5 leading-relaxed">
                  {tier.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Achievements */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-[#F2F4F5]">
            02. Recorded Achievements
          </h2>
          <span className="font-mono tabular-nums text-xs text-[#89939D]">
            {profile.achievements.length} / {ACHIEVEMENTS.length} Earned
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ACHIEVEMENTS.map((ach) => {
            const earned = profile.achievements.includes(ach.id);
            return (
              <div
                key={ach.id}
                className={`p-4 rounded-lg border flex items-start justify-between gap-4 ${
                  earned
                    ? 'bg-[#151B22] border-[#B5FF55]/50'
                    : 'bg-[#10151A] border-[#1E2731] opacity-75'
                }`}
              >
                <div className="flex items-start gap-3">
                  {earned ? (
                    <CheckCircle2 className="w-5 h-5 text-[#B5FF55] shrink-0 mt-0.5" />
                  ) : (
                    <Award className="w-5 h-5 text-[#89939D] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="text-sm font-semibold text-[#F2F4F5]">{ach.title}</div>
                    <p className="text-xs text-[#89939D] mt-0.5 leading-relaxed">
                      {ach.description}
                    </p>
                  </div>
                </div>
                <span className="font-mono tabular-nums text-xs text-[#54C8FF] shrink-0">
                  +{ach.expBonus} EXP
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Secret Experiments Vault */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#F2F4F5]">
          03. Secret Protocol Vault
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SECRET_EXPERIMENTS.map((sec) => {
            const unlocked = profile.completedCount >= sec.unlockRequirementCount;
            return (
              <div
                key={sec.secretId}
                className="bg-[#10151A] border border-[#1E2731] rounded-lg p-5 flex items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="text-xs font-mono text-[#89939D]">
                    {sec.code} · {sec.subtitle}
                  </div>
                  <div className="font-display text-base font-semibold text-[#F2F4F5]">
                    {sec.title}
                  </div>
                  <p className="text-xs text-[#89939D]">{sec.description}</p>
                </div>
                {unlocked ? (
                  <button
                    type="button"
                    onClick={() => onStartSecret(sec)}
                    className="px-3.5 py-2 text-xs font-semibold bg-[#B5FF55] text-[#080A0D] rounded-md hover:bg-[#c8ff80] transition-colors shrink-0"
                  >
                    Launch
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-mono text-[#89939D] shrink-0">
                    <Lock className="w-3.5 h-3.5" />
                    {sec.unlockRequirementCount} trials
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
