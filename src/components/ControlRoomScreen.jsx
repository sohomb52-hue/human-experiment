import {
  ArrowRight,
  Lock,
  Play,
  Activity,
  Shield,
  Terminal,
  Sparkles,
  FileText
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef } from "react";
import {
  SECRET_EXPERIMENTS,
  STANDARD_CATEGORIES,
  getNextClassificationTier
} from "../utils/progression.js";
import { animateSectionStagger } from "../animations/facilityTimelines.js";
import { NeuralTelemetrySvg } from "../visualizers/NeuralTelemetrySvg.jsx";
import { ComicIssueHeader, ComicPanel, ComicSpeechPlate, ComicStamp } from "./ComicChrome.jsx";

function ControlRoomScreen({
  profile,
  sessions,
  aiConfigured,
  eveState,
  eveStatusLabel,
  reducedMotion,
  onStartCategory,
  onStartSecret,
  onNavigate
}) {
  const rootRef = useRef(null);
  useEffect(() => {
    return animateSectionStagger(rootRef.current, '[data-gsap="section-reveal"]', reducedMotion);
  }, [reducedMotion]);

  const tierInfo = getNextClassificationTier(profile.exp);
  const nextRecommendedCategory =
    profile.preferredCategories[sessions.length % Math.max(1, profile.preferredCategories.length)] ||
    "MORALITY";
  const avgConfidence =
    sessions.length > 0
      ? Math.round(sessions.reduce((acc, s) => acc + s.confidence, 0) / sessions.length)
      : 0;
  const revisedCount = sessions.filter((s) => s.revised).length;
  const distinctDivisions = new Set(sessions.map((s) => s.category)).size;
  const eveGreeting =
    sessions.length === 0
      ? `Subject ${profile.subjectId}, your dossier is currently unpopulated. Initiate a protocol to calibrate your decision baseline.`
      : `Welcome back, ${profile.subjectId}. Across ${sessions.length} recorded trial${sessions.length === 1 ? "" : "s"}, your stated confidence averages ${avgConfidence}%. Let us observe how your framework holds under new variables.`;

  return (
    <main ref={rootRef} className="max-w-7xl mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6">
      {/* Chamber Issue Overview Header */}
      <div data-tour-id="tour-welcome">
        <ComicIssueHeader
          dataGsap="section-reveal"
          issueTag={`CHAMBER 04 // ${eveState} · ${eveStatusLabel}`}
          title="Experiment Control Room"
          accent="cyan"
          rightSlot={
            aiConfigured === false ? (
              <ComicStamp tone="amber">AI Key Missing · Offline Calibration Active</ComicStamp>
            ) : (
              <ComicStamp tone="lime">OBSERVATION TERMINAL ACTIVE</ComicStamp>
            )
          }
        />
      </div>

      {/* E.V.E. Graphic-Novel Observer Transmission */}
      <section data-gsap="section-reveal" data-tour-id="tour-eve">
        <ComicSpeechPlate
          speaker="E.V.E. // EXPERIMENTAL VARIABLE EVALUATOR"
          tag={`SUBJECT: ${profile.subjectId}`}
          tone="crimson"
        >
          <p className="font-mono text-xs sm:text-sm text-[#F2F4F5] leading-relaxed">
            “{eveGreeting}”
          </p>
        </ComicSpeechPlate>
      </section>

      {/* 4 KPI Telemetry Comic Panels */}
      <section
        aria-label="Subject telemetry metrics"
        data-gsap="section-reveal"
        className="grid grid-cols-1 min-[400px]:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4"
      >
        <ComicPanel caption="01 // CERTAINTY" badge="SYNC" badgeTone="lime">
          <div className="p-4 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <div className="font-mono text-2xl font-bold text-[#F2F4F5] tabular-nums">
                {sessions.length > 0 ? `${avgConfidence}%` : "--"}
              </div>
              <div className="font-mono text-[10px] text-[#C6CED6]">
                {sessions.length > 0 ? "Stated decision certainty" : "Awaiting baseline"}
              </div>
            </div>
            <NeuralTelemetrySvg eveState={eveState} className="w-16 sm:w-24 h-8 shrink-0" />
          </div>
        </ComicPanel>

        <ComicPanel
          caption="02 // TRIALS"
          badge={`${distinctDivisions}/6 DIV`}
          badgeTone="cyan"
        >
          <div className="p-4 space-y-2.5">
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
                  className={`h-2 rounded-sm border border-black/50 ${
                    step <= distinctDivisions ? "bg-[#54C8FF]" : "bg-[#18202A]"
                  }`}
                />
              ))}
            </div>
          </div>
        </ComicPanel>

        <ComicPanel
          caption="03 // RANKING"
          badge={`${profile.exp} EXP`}
          badgeTone="lime"
        >
          <div className="p-4 space-y-2">
            <div className="font-display text-lg font-bold text-[#B5FF55] truncate">
              {profile.classification}
            </div>
            <div className="w-full h-2 rounded-sm bg-[#080A0D] border border-[#1E2731] overflow-hidden">
              <div
                className="h-full bg-[#B5FF55] transition-all duration-300"
                style={{ width: `${tierInfo.progressPercent}%` }}
              />
            </div>
            <div className="font-mono text-[10px] text-[#89939D]">
              {tierInfo.next
                ? `${tierInfo.next.minExp - profile.exp} EXP to ${tierInfo.next.title}`
                : "Maximum Tier Reached"}
            </div>
          </div>
        </ComicPanel>

        <ComicPanel data-tour-id="tour-decisions" caption="04 // REVISIONS" badge="STAGE 02" badgeTone="crimson">
          <div className="p-4 flex items-end justify-between gap-2">
            <div>
              <div className="font-mono text-2xl font-bold text-[#F2F4F5] tabular-nums">
                {revisedCount}
              </div>
              <div className="font-mono text-[10px] text-[#C6CED6]">
                {sessions.length > 0
                  ? `${Math.round((revisedCount / sessions.length) * 100)}% shift rate`
                  : "Hold vs revise ratio"}
              </div>
            </div>
            <ComicStamp tone="default">
              {profile.timedDecisions ? "TIMED: 60S" : "UNTIMED"}
            </ComicStamp>
          </div>
        </ComicPanel>
      </section>

      {/* Primary 8/4 Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          <ComicPanel
            data-gsap="section-reveal"
            data-tour-id="tour-about"
            tone="lime"
            caption="ACTIVE SIMULATION STANDBY"
            badge={`NEXT: ${nextRecommendedCategory}`}
            badgeTone="cyan"
          >
            <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="space-y-2 max-w-xl">
                <div className="flex items-center gap-2 font-mono text-[11px] text-[#B5FF55] uppercase font-bold">
                  <Activity className="w-4 h-4" />
                  <span>ISSUE BRIEF // READY FOR EXPOSURE</span>
                </div>
                <h2 className="font-display text-xl font-bold text-[#F2F4F5] uppercase">
                  Initiate Next Cognitive Variable Exposure
                </h2>
                <p className="text-sm text-[#C6CED6] leading-relaxed">
                  E.V.E. synthesizes a unique scenario calibrated to your intensity ({profile.intensity}) and past reasoning history, followed by Stage 02 variable disruption and live cross-examination.
                </p>
              </div>
              <div className="flex flex-col sm:items-end gap-2 shrink-0">
                <motion.button
                  type="button"
                  data-tour-id="tour-begin"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => onStartCategory(nextRecommendedCategory)}
                  className="comic-btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[48px] rounded-sm bg-[#B5FF55] text-[#081200] font-mono text-xs font-bold uppercase tracking-wider hover:bg-[#c8ff7c] whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Run Next Trial ({nextRecommendedCategory})</span>
                </motion.button>
                <button
                  type="button"
                  onClick={() => onNavigate("categories")}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] text-xs font-mono text-[#54C8FF] hover:underline"
                >
                  <span>Browse All Protocols</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </ComicPanel>

          {/* 01. Six Divisions Launch Matrix */}
          <section data-gsap="section-reveal" data-tour-id="tour-categories" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#1E2731] pb-2">
              <h2 className="font-display text-lg font-bold text-[#F2F4F5] uppercase tracking-wide">
                01. Experiment Divisions Matrix
              </h2>
              <span className="font-mono text-xs text-[#89939D]">
                Tap any panel to initialize trial
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {STANDARD_CATEGORIES.map((cat) => (
                <motion.button
                  key={cat.id}
                  type="button"
                  whileHover={reducedMotion ? undefined : { y: -3 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={() => onStartCategory(cat.id)}
                  className="group comic-panel comic-halftone rounded-md p-4 sm:p-5 text-left space-y-2.5 hover:border-[#B5FF55] hover:bg-[#101821]/60 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                    <ComicStamp tone="cyan">{cat.code}</ComicStamp>
                    <span className="text-[#B5FF55] font-bold opacity-85 group-hover:opacity-100 inline-flex items-center gap-1">
                      INITIATE <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-[#F2F4F5] uppercase pt-0.5">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-[#C6CED6] leading-relaxed">{cat.tagline}</p>
                </motion.button>
              ))}
            </div>
          </section>

          {/* 02. Previous Experiment Logs Table */}
          <ComicPanel
            data-gsap="section-reveal"
            data-tour-id="tour-history"
            caption="02. PREVIOUS EXPERIMENT LOGS"
            badge={`${sessions.length} FILED`}
            badgeTone="default"
          >
            <div className="p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#1E2731] pb-2.5">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#54C8FF]" />
                  <span className="font-display text-sm font-bold text-[#F2F4F5] uppercase">
                    Recent Dossier Entries
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate("archive")}
                  className="min-h-[44px] inline-flex items-center font-mono text-xs text-[#54C8FF] hover:underline"
                >
                  Open Full Archive &rarr;
                </button>
              </div>

              {sessions.length > 0 ? (
                <>
                  {/* Mobile vertical card feed (replaces cramped horizontal table) */}
                  <div className="sm:hidden divide-y divide-[#1E2731]/80">
                    {sessions.slice(0, 5).map((s) => (
                      <button
                        key={s.sessionId}
                        type="button"
                        onClick={() => onNavigate("archive")}
                        className="w-full py-3 text-left flex items-start justify-between gap-3 min-h-[56px]"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="text-sm font-semibold text-[#F2F4F5] line-clamp-1">
                            {s.experimentTitle}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                            <span className="text-[#54C8FF]">{s.category}</span>
                            <span className="text-[#89939D] tabular-nums">{s.confidence}%</span>
                            <ComicStamp tone={s.revised ? "amber" : "lime"}>
                              {s.revised ? "REVISED" : "HELD"}
                            </ComicStamp>
                          </div>
                        </div>
                        <span className="font-mono text-xs text-[#B5FF55] font-bold tabular-nums shrink-0 pt-0.5">
                          +{s.expEarned}
                        </span>
                      </button>
                    ))}
                  </div>

                  {/* Tablet / Desktop table */}
                  <div className="hidden sm:block overflow-x-auto">
                    <table className="w-full text-left font-mono text-xs">
                      <thead>
                        <tr className="text-[10px] text-[#89939D] uppercase border-b-2 border-[#1E2731]">
                          <th className="py-2 pr-3">Scenario</th>
                          <th className="py-2 px-3">Division</th>
                          <th className="py-2 px-3">Confidence</th>
                          <th className="py-2 px-3">Shift</th>
                          <th className="py-2 pl-3 text-right">Reward</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E2731]/80">
                        {sessions.slice(0, 5).map((s) => (
                          <tr
                            key={s.sessionId}
                            onClick={() => onNavigate("archive")}
                            className="hover:bg-[#131B24] cursor-pointer transition-colors"
                          >
                            <td className="py-2.5 pr-3 text-[#F2F4F5] font-sans font-medium max-w-[200px] truncate">
                              {s.experimentTitle}
                            </td>
                            <td className="py-2.5 px-3 text-[#54C8FF]">{s.category}</td>
                            <td className="py-2.5 px-3 tabular-nums text-[#C6CED6]">
                              {s.confidence}%
                            </td>
                            <td className="py-2.5 px-3">
                              <ComicStamp tone={s.revised ? "amber" : "lime"}>
                                {s.revised ? "REVISED" : "HELD"}
                              </ComicStamp>
                            </td>
                            <td className="py-2.5 pl-3 text-right tabular-nums text-[#B5FF55] font-bold">
                              +{s.expEarned} EXP
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <p className="text-sm text-[#C6CED6] leading-relaxed">
                  No completed trials recorded yet. Your decisions, revisions, E.V.E. transcripts, and post-experiment analyses will appear here once you complete your first experiment.
                </p>
              )}
            </div>
          </ComicPanel>
        </div>

        {/* Right 4 Columns */}
        <div className="lg:col-span-4 space-y-5">
          <ComicPanel
            data-gsap="section-reveal"
            tone="cyan"
            caption="LIVE NEURAL SENSORS HUD"
            badge="CALIBRATED"
            badgeTone="lime"
          >
            <div className="p-5 space-y-3 font-mono text-[10px]">
              {[
                { label: "ALPHA COHERENCE", pct: 84, color: "bg-[#B5FF55]" },
                { label: "BETA DELIBERATION", pct: 68, color: "bg-[#54C8FF]" },
                { label: "THETA UNCERTAINTY", pct: 42, color: "bg-[#FFB547]" },
                {
                  label: "AMYGDALA TENSION",
                  pct: sessions.length > 0 ? 54 : 18,
                  color: "bg-[#FF5555]"
                }
              ].map((band) => (
                <div key={band.label} className="space-y-1">
                  <div className="flex justify-between text-[#C6CED6]">
                    <span>{band.label}</span>
                    <span className="tabular-nums font-bold">{band.pct}%</span>
                  </div>
                  <div className="w-full h-2 rounded-sm bg-[#080A0D] border border-[#1E2731] overflow-hidden">
                    <div className={`h-full ${band.color}`} style={{ width: `${band.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </ComicPanel>

          <ComicPanel
            data-gsap="section-reveal"
            tone="crimson"
            caption="CLASSIFIED VAULT"
            badge={`${profile.unlockedSecrets.length}/${SECRET_EXPERIMENTS.length} UNLOCKED`}
            badgeTone="crimson"
          >
            <div className="p-4 divide-y-2 divide-[#1E2731]">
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
                        className="comic-btn-ink px-3.5 min-h-[44px] sm:min-h-[32px] rounded-sm bg-[#081822] border-[#54C8FF] text-[#54C8FF] font-mono text-xs sm:text-[10px] font-bold uppercase hover:bg-[#54C8FF] hover:text-[#04141D] shrink-0"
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
          </ComicPanel>

          <ComicPanel data-gsap="section-reveal" caption="TACTICAL COMMAND BENCH">
            <div className="p-4 space-y-2.5">
              <button
                type="button"
                onClick={() => onNavigate("classifications")}
                className="comic-btn-ink w-full min-h-[48px] py-2.5 px-3.5 rounded-sm bg-[#0A0F16]/48 hover:bg-[#141C26]/70 font-mono text-xs text-[#F2F4F5] flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-[#B5FF55] shrink-0" />
                  <span className="text-left">VIEW CLASSIFICATION TIERS</span>
                </span>
                <span className="text-[#89939D] shrink-0">{profile.achievements.length}/10</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("settings")}
                className="comic-btn-ink w-full min-h-[48px] py-2.5 px-3.5 rounded-sm bg-[#0A0F16]/48 hover:bg-[#141C26]/70 font-mono text-xs text-[#F2F4F5] flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2">
                  <Terminal className="w-3.5 h-3.5 text-[#54C8FF] shrink-0" />
                  <span className="text-left">CALIBRATE EXPOSURE PARAMETERS</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[#54C8FF] shrink-0" />
              </button>
              <div className="pt-1 flex items-center gap-2 font-mono text-[10px] text-[#89939D]">
                <Shield className="w-3.5 h-3.5 text-[#FF5555]" />
                <span>OBSERVATION FEED ENCRYPTED</span>
              </div>
            </div>
          </ComicPanel>
        </div>
      </div>
    </main>
  );
}

export {
  ControlRoomScreen
};
