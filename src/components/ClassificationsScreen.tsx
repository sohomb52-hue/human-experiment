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
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      <div className="space-y-1.5">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#aef74e]">
          SUBJECT PROGRESSION // TIER MATRIX
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#ffffff] uppercase">
          Classifications &amp; Milestones
        </h1>
        <p className="text-sm text-[#c1cab1] max-w-2xl">
          EXP rewards thoughtful reasoning, exploring unfamiliar divisions, revisiting choices under new information, and engaging with E.V.E. These classifications are playful achievement titles, never psychological diagnoses.
        </p>
      </div>

      {/* Current Tier Banner */}
      <section className="glass-panel rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#8c947d] uppercase">Current Title</div>
            <div className="font-display text-2xl font-bold text-[#aef74e]">
              {tierInfo.current.title}
            </div>
            <p className="text-sm text-[#c1cab1] mt-1">{tierInfo.current.description}</p>
          </div>
          <div className="text-right">
            <div className="text-xs font-mono text-[#8c947d] uppercase">Accumulated EXP</div>
            <div className="font-mono tabular-nums text-3xl font-bold text-[#ffffff]">
              {profile.exp}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-mono text-[#8c947d]">
            <span>
              {tierInfo.next
                ? `Next: ${tierInfo.next.title} (${tierInfo.next.minExp} EXP)`
                : 'Apex Classification'}
            </span>
            <span className="tabular-nums text-[#aef74e]">{tierInfo.progressPercent}%</span>
          </div>
          <div className="w-full h-2.5 bg-[#0a0f14] border border-[#252a30] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#aef74e] transition-all duration-300"
              style={{ width: `${tierInfo.progressPercent}%` }}
            />
          </div>
        </div>
      </section>

      {/* Classification Ladder */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-[#ffffff] uppercase">
          01. Facility Classifications
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {CLASSIFICATION_TIERS.map((tier) => {
            const reached = profile.exp >= tier.minExp;
            const current = profile.classification === tier.title;
            return (
              <div
                key={tier.title}
                className={`glass-panel p-5 rounded-xl ${
                  current
                    ? 'border-[#aef74e] bg-[#1b2025]/90'
                    : reached
                    ? 'border-[#79d1ff]/45'
                    : 'opacity-70'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono mb-2">
                  <span className={reached ? 'text-[#aef74e]' : 'text-[#8c947d]'}>
                    {tier.minExp} EXP
                  </span>
                  <span className="text-[#8c947d] uppercase">
                    {current ? 'Active' : reached ? 'Achieved' : 'Locked'}
                  </span>
                </div>
                <div className="font-display text-lg font-bold text-[#ffffff]">
                  {tier.title}
                </div>
                <p className="text-xs text-[#c1cab1] mt-1.5 leading-relaxed">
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
          <h2 className="font-display text-xl font-bold text-[#ffffff] uppercase">
            02. Recorded Achievements
          </h2>
          <span className="font-mono tabular-nums text-xs text-[#79d1ff]">
            {profile.achievements.length} / {ACHIEVEMENTS.length} Earned
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ACHIEVEMENTS.map((ach) => {
            const earned = profile.achievements.includes(ach.id);
            return (
              <div
                key={ach.id}
                className={`glass-panel p-4 rounded-xl flex items-start justify-between gap-4 ${
                  earned ? 'border-[#aef74e]/45' : 'opacity-75'
                }`}
              >
                <div className="flex items-start gap-3">
                  {earned ? (
                    <CheckCircle2 className="w-5 h-5 text-[#aef74e] shrink-0 mt-0.5" />
                  ) : (
                    <Award className="w-5 h-5 text-[#8c947d] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="text-sm font-semibold text-[#ffffff]">{ach.title}</div>
                    <p className="text-xs text-[#c1cab1] mt-0.5 leading-relaxed">
                      {ach.description}
                    </p>
                  </div>
                </div>
                <span className="font-mono tabular-nums text-xs text-[#79d1ff] shrink-0">
                  +{ach.expBonus} EXP
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Secret Experiments Vault */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-[#ffffff] uppercase">
          03. Secret Protocol Vault
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SECRET_EXPERIMENTS.map((sec) => {
            const unlocked = profile.completedCount >= sec.unlockRequirementCount;
            return (
              <div
                key={sec.secretId}
                className="glass-panel rounded-xl p-5 flex items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="text-xs font-mono text-[#8c947d]">
                    {sec.code} · {sec.subtitle}
                  </div>
                  <div className="font-display text-base font-bold text-[#ffffff]">
                    {sec.title}
                  </div>
                  <p className="text-xs text-[#c1cab1]">{sec.description}</p>
                </div>
                {unlocked ? (
                  <button
                    type="button"
                    onClick={() => onStartSecret(sec)}
                    className="px-3.5 py-2 text-xs font-mono font-bold uppercase bg-[#aef74e] text-[#102000] rounded hover:bg-[#c5ff7a] transition-colors shrink-0"
                  >
                    Launch
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-mono text-[#8c947d] shrink-0">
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
