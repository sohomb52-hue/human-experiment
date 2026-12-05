import { Award, Lock, CheckCircle2 } from "lucide-react";
import {
  ACHIEVEMENTS,
  CLASSIFICATION_TIERS,
  SECRET_EXPERIMENTS,
  getNextClassificationTier
} from "../utils/progression.js";
import { ComicIssueHeader, ComicPanel, ComicStamp } from "./ComicChrome.jsx";

function ClassificationsScreen({
  profile,
  onStartSecret
}) {
  const tierInfo = getNextClassificationTier(profile.exp);
  return (
    <main className="max-w-7xl mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-6 sm:space-y-8">
      <ComicIssueHeader
        issueTag="SUBJECT PROGRESSION // TIER MATRIX"
        title="Classifications & Milestones"
        subtitle="EXP rewards thoughtful reasoning, exploring unfamiliar divisions, revisiting choices under new information, and engaging with E.V.E. These classifications are playful achievement titles, never psychological diagnoses."
        accent="lime"
        rightSlot={<ComicStamp tone="lime">{profile.exp} ACCUMULATED EXP</ComicStamp>}
      />

      {/* Current Tier Banner */}
      <ComicPanel
        tone="lime"
        caption="SUBJECT RANKING // CURRENT CLEARANCE"
        badge={`${tierInfo.progressPercent}% TO NEXT`}
        badgeTone="lime"
      >
        <div className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-mono text-[#89939D] uppercase">Current Title</div>
              <div className="font-display text-xl sm:text-2xl font-bold text-[#B5FF55] uppercase">
                {tierInfo.current.title}
              </div>
              <p className="text-sm text-[#C6CED6] mt-1">{tierInfo.current.description}</p>
            </div>
            <div className="text-left sm:text-right">
              <div className="text-xs font-mono text-[#89939D] uppercase">Accumulated EXP</div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#F2F4F5]">
                {profile.exp}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-mono text-[#89939D]">
              <span>
                {tierInfo.next
                  ? `Next: ${tierInfo.next.title} (${tierInfo.next.minExp} EXP)`
                  : "Apex Classification"}
              </span>
              <span className="tabular-nums text-[#B5FF55] font-bold">
                {tierInfo.progressPercent}%
              </span>
            </div>
            <div className="w-full h-2.5 bg-[#080A0D] border-2 border-[#1E2731] rounded-sm overflow-hidden">
              <div
                className="h-full bg-[#B5FF55] transition-all duration-300"
                style={{ width: `${tierInfo.progressPercent}%` }}
              />
            </div>
          </div>
        </div>
      </ComicPanel>

      {/* Classification Ladder */}
      <section className="space-y-4">
        <div className="border-b-2 border-[#1E2731] pb-2">
          <h2 className="font-display text-xl font-bold text-[#F2F4F5] uppercase">
            01. Facility Classifications
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {CLASSIFICATION_TIERS.map((tier) => {
            const reached = profile.exp >= tier.minExp;
            const current = profile.classification === tier.title;
            return (
              <ComicPanel
                key={tier.title}
                tone={current ? "lime" : reached ? "cyan" : "default"}
                className={current || reached ? "" : "opacity-75"}
              >
                <div className="p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className={reached ? "text-[#B5FF55] font-bold" : "text-[#89939D]"}>
                      {tier.minExp} EXP
                    </span>
                    <ComicStamp tone={current ? "lime" : reached ? "cyan" : "default"}>
                      {current ? "Active" : reached ? "Achieved" : "Locked"}
                    </ComicStamp>
                  </div>
                  <div className="font-display text-lg font-bold text-[#F2F4F5] uppercase">
                    {tier.title}
                  </div>
                  <p className="text-xs text-[#C6CED6] leading-relaxed">{tier.description}</p>
                </div>
              </ComicPanel>
            );
          })}
        </div>
      </section>

      {/* Achievements */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#1E2731] pb-2">
          <h2 className="font-display text-xl font-bold text-[#F2F4F5] uppercase">
            02. Recorded Achievements
          </h2>
          <ComicStamp tone="cyan">
            {profile.achievements.length} / {ACHIEVEMENTS.length} Earned
          </ComicStamp>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ACHIEVEMENTS.map((ach) => {
            const earned = profile.achievements.includes(ach.id);
            return (
              <ComicPanel
                key={ach.id}
                tone={earned ? "lime" : "default"}
                className={earned ? "" : "opacity-75"}
              >
                <div className="p-4 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    {earned ? (
                      <CheckCircle2 className="w-5 h-5 text-[#B5FF55] shrink-0 mt-0.5" />
                    ) : (
                      <Award className="w-5 h-5 text-[#89939D] shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="text-sm font-bold text-[#F2F4F5]">{ach.title}</div>
                      <p className="text-xs text-[#C6CED6] mt-0.5 leading-relaxed">
                        {ach.description}
                      </p>
                    </div>
                  </div>
                  <ComicStamp tone={earned ? "cyan" : "default"} className="shrink-0 tabular-nums">
                    +{ach.expBonus} EXP
                  </ComicStamp>
                </div>
              </ComicPanel>
            );
          })}
        </div>
      </section>

      {/* Secret Experiments Vault */}
      <section className="space-y-4">
        <div className="border-b-2 border-[#FF5555]/40 pb-2">
          <h2 className="font-display text-xl font-bold text-[#F2F4F5] uppercase">
            03. Secret Protocol Vault
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SECRET_EXPERIMENTS.map((sec) => {
            const unlocked = profile.completedCount >= sec.unlockRequirementCount;
            return (
              <ComicPanel key={sec.secretId} tone={unlocked ? "crimson" : "default"}>
                <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs font-mono text-[#89939D]">
                      {sec.code} · {sec.subtitle}
                    </div>
                    <div className="font-display text-base font-bold text-[#F2F4F5]">{sec.title}</div>
                    <p className="text-xs text-[#C6CED6]">{sec.description}</p>
                  </div>
                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => onStartSecret(sec)}
                      className="comic-btn-primary w-full sm:w-auto min-h-[44px] px-4 py-2 text-xs font-mono font-bold uppercase bg-[#B5FF55] text-[#081200] rounded-sm hover:bg-[#c5ff7c] shrink-0"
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
              </ComicPanel>
            );
          })}
        </div>
      </section>
    </main>
  );
}

export {
  ClassificationsScreen
};
