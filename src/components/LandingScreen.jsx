import {
  Archive,
  ArrowRight,
  BookOpen,
  Compass,
  FileText,
  Scale
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { animateLandingReveal } from "../animations/facilityTimelines.js";
import styles from "../styles/facility.module.css";
import { KineticSignalStrip } from "../visualizers/KineticSignalStrip.jsx";
import { DynamicChamberHero } from "./DynamicChamberHero.jsx";
import { AudioController } from "./AudioController.jsx";
import { SubjectZeroComic } from "./SubjectZeroComic.jsx";
const CHAMBER_IMAGE_PATH = "/assets/aistudio/3fc8edca5e4b390573e6387e611a8cb8_ff47393f.jpg";
const PROTOCOL_STEPS = [
  {
    index: "01",
    title: "Initial Decision",
    summary: "Commit to a branch or write a custom intervention under time and ethical pressure."
  },
  {
    index: "02",
    title: "Hidden Variable Twist",
    summary: "New evidence disrupts your assumptions and forces you to hold or revise your stance."
  },
  {
    index: "03",
    title: "Consequence Matrix",
    summary: "Observe immediate collateral effects and long-term systemic ripples of your directive."
  },
  {
    index: "04",
    title: "Live Interrogation",
    summary: "E.V.E. cross-examines contradictions between what you chose and why you justified it."
  }
];
function LandingScreen({
  soundEnabled,
  eveState,
  eveStatusLabel,
  reducedMotion,
  onToggleSound,
  onBeginExperiment,
  onExploreArchive,
  onComicVisibilityChange,
  completedCount
}) {
  const rootRef = useRef(null);
  const [showComicIntro, setShowComicIntro] = useState(() => {
    if (typeof window === "undefined") return true;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("skipComic") === "1") return false;
      return true;
    } catch {
      return true;
    }
  });
  const dismissComicIntro = () => {
    setShowComicIntro(false);
  };
  useEffect(() => {
    onComicVisibilityChange?.(showComicIntro);
  }, [showComicIntro, onComicVisibilityChange]);
  useEffect(() => {
    if (showComicIntro) return undefined;
    return animateLandingReveal(rootRef.current, reducedMotion);
  }, [reducedMotion, showComicIntro]);
  if (showComicIntro) {
    return <SubjectZeroComic
      soundEnabled={soundEnabled}
      reducedMotion={reducedMotion}
      onToggleSound={onToggleSound}
      onSkipToObservationRoom={dismissComicIntro}
      onEnterExperiment={() => {
        dismissComicIntro();
        onBeginExperiment();
      }}
    />;
  }
  return <div
    ref={rootRef}
    className="relative min-h-screen bg-transparent text-[#F2F4F5] flex flex-col justify-between overflow-x-hidden"
  >
      {
    /* Clean 3-Zone Top Navigation Bar */
  }
      <header className="relative z-20 pt-[env(safe-area-inset-top)] bg-[#080A0D]/55 sm:bg-[#080A0D]/42 backdrop-blur-md border-b border-[#1E2731]/80">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-8">
          {
    /* Zone 1: Brand Wordmark */
  }
          <a
    href="#chamber-overview"
    className="font-display text-sm min-[380px]:text-base sm:text-lg font-bold tracking-tight text-[#F2F4F5] truncate min-w-0"
  >
            The Human Experiment
          </a>

          {
    /* Zone 2: Concise Navigation Links */
  }
          <nav
    aria-label="Primary navigation"
    className="hidden md:flex items-center gap-6 text-sm text-[#C6CED6]"
  >
            <a
    href="#chamber-overview"
    className="hover:text-[#F2F4F5] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
  >
              Chamber
            </a>
            <a
    href="#facility-details"
    className="hover:text-[#F2F4F5] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
  >
              Details
            </a>
            <a
    href="#telemetry-bus"
    className="hover:text-[#F2F4F5] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
  >
              Telemetry
            </a>
            <button
    type="button"
    onClick={onExploreArchive}
    className="hover:text-[#F2F4F5] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 tabular-nums"
  >
              Archive ({completedCount})
            </button>
          </nav>

          {
    /* Zone 3: Audio Preference & Primary Entry */
  }
          <div className="flex items-center gap-3 shrink-0">
            <AudioController
    soundEnabled={soundEnabled}
    onToggleSound={onToggleSound}
    variant="landing"
  />

            <motion.button
    type="button"
    whileHover={{ scale: 1.02 }}
    whileTap={{ scale: 0.98 }}
    onClick={onBeginExperiment}
    className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#B5FF55] text-[#081200] text-xs font-semibold hover:bg-[#c8ff7c] transition-colors whitespace-nowrap shrink-0"
  >
              <span>Begin Experiment</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </motion.button>
          </div>
        </div>
      </header>

      {
    /* Main Content */
  }
      <main
    id="chamber-overview"
    className="relative z-10 max-w-7xl w-full mx-auto px-3.5 sm:px-6 pt-5 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:py-12 space-y-8 sm:space-y-12"
  >
        {
    /* Hero Split: Short 2-3 Line Intro + Dynamic Chamber Photograph */
  }
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-center">
          {
    /* Left Column: Title, 2-3 Line Intro, Quiet Metadata & Actions */
  }
          <div
    data-gsap="hero-reveal"
    data-tour-id="tour-welcome"
    className="order-1 lg:col-span-5 glass-panel rounded-xl p-4 sm:p-7 space-y-5 sm:space-y-6"
  >
            <div className="space-y-2.5 sm:space-y-3">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] sm:text-xs text-[#89939D]">
                <span className="text-[#54C8FF]">Facility V-9</span>
                <span aria-hidden="true">·</span>
                <span>Sector 04</span>
                <span aria-hidden="true">·</span>
                <span>E.V.E. {eveState}</span>
              </div>

              <h1
    className="font-display font-bold tracking-tight text-[#F2F4F5] leading-[1.08] text-balance"
    style={{ fontSize: "clamp(1.85rem, 3.6vw, 3.35rem)" }}
  >
                Every choice leaves a measurable trace.
              </h1>
            </div>

            {
    /* Requested Short 2-3 Line Website Intro */
  }
            <p className="text-sm sm:text-base text-[#C6CED6] leading-relaxed max-w-xl">
              Step inside Facility V-9, an interactive psychological thriller governed by E.V.E.
              Every moral dilemma, hidden variable twist, and live cross-examination probes how
              your principles hold when unseen consequences unfold.
            </p>

            {
    /* Primary & Secondary Actions */
  }
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <motion.button
    type="button"
    data-tour-id="tour-begin"
    whileHover={{ scale: 1.02 }}
    whileTap={{ scale: 0.98 }}
    onClick={onBeginExperiment}
    className="inline-flex items-center justify-center gap-2 px-6 min-h-[48px] text-sm font-semibold bg-[#B5FF55] text-[#081200] rounded-lg hover:bg-[#c8ff7c] transition-colors shadow-[0_0_24px_rgba(181,255,85,0.22)] whitespace-nowrap shrink-0"
  >
                <span>Begin Experiment</span>
                <ArrowRight className="w-4 h-4" />
              </motion.button>

              <motion.button
    type="button"
    whileHover={{ scale: 1.02 }}
    whileTap={{ scale: 0.98 }}
    onClick={onExploreArchive}
    className="inline-flex items-center justify-center gap-2 px-5 min-h-[48px] text-sm font-medium bg-[#10151A]/75 text-[#F2F4F5] border border-[#1E2731] rounded-lg hover:border-[#54C8FF]/55 transition-colors whitespace-nowrap shrink-0 tabular-nums"
  >
                <Archive className="w-4 h-4 text-[#54C8FF]" />
                <span>Explore Archive ({completedCount})</span>
              </motion.button>
            </div>

            <div>
              <button
    type="button"
    onClick={() => setShowComicIntro(true)}
    className="inline-flex items-center gap-2 min-h-[44px] font-mono text-xs text-[#54C8FF] hover:text-[#B5FF55] transition-colors"
  >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>Replay Chapter 01: Subject Zero Dossier</span>
              </button>
            </div>

            {
    /* Quiet Unboxed Facility Baseline Row */
  }
            <div className="pt-4 border-t border-[#1E2731]/80 grid grid-cols-3 gap-2.5 sm:gap-4 text-left">
              <div>
                <div className="font-mono text-[10px] sm:text-xs text-[#89939D]">Divisions</div>
                <div className="font-display text-base sm:text-lg font-semibold text-[#F2F4F5] tabular-nums">
                  06
                </div>
              </div>
              <div>
                <div className="font-mono text-[10px] sm:text-xs text-[#89939D]">Trial Loop</div>
                <div className="font-display text-base sm:text-lg font-semibold text-[#54C8FF] tabular-nums">
                  5 Stages
                </div>
              </div>
              <div>
                <div className="font-mono text-[10px] sm:text-xs text-[#89939D]">Core Link</div>
                <div className="font-display text-base sm:text-lg font-semibold text-[#B5FF55] truncate">
                  {eveStatusLabel.split(" ")[0]}
                </div>
              </div>
            </div>
          </div>

          {
    /* Right Column: Dynamic Animated Laboratory Chamber Showcase */
  }
          <div
    data-gsap="hero-reveal"
    data-tour-id="tour-eve"
    className={`order-2 lg:col-span-7 glass-panel ${styles.hudCornerFrame} rounded-xl p-3 sm:p-4`}
  >
            <DynamicChamberHero
    imageSrc={CHAMBER_IMAGE_PATH}
    eveState={eveState}
    reducedMotion={reducedMotion}
  />
          </div>
        </section>

        {
    /* Facility Details & Protocol Breakdown */
  }
        <section id="facility-details" data-tour-id="tour-about" className="space-y-6 pt-2">
          <div
    data-gsap="metric-reveal"
    className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#1E2731] pb-4"
  >
            <div className="space-y-1 max-w-2xl">
              <div className="font-mono text-xs text-[#54C8FF]">Experiment Architecture</div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F2F4F5] tracking-tight text-balance">
                How Facility V-9 evaluates decisions under uncertainty
              </h2>
            </div>
            <p className="text-sm text-[#89939D] max-w-md">
              Reflective simulation without moral grading. E.V.E. compares your actions, stated
              reasoning, and confidence shifts across every stage.
            </p>
          </div>

          {
    /* Asymmetric Bento Overview: Left 4-Step Sequence + Right Core Pillars */
  }
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {
    /* Marquee Card (7 cols): 4-Step Adaptive Sequence */
  }
            <div
    data-gsap="metric-reveal"
    data-tour-id="tour-decisions"
    className="lg:col-span-7 glass-panel rounded-xl p-6 flex flex-col justify-between gap-5"
  >
              <div className="space-y-1">
                <div className="font-mono text-xs text-[#B5FF55]">Adaptive Loop</div>
                <h3 className="font-display text-xl font-semibold text-[#F2F4F5]">
                  From dilemma briefing to cross-examination
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {PROTOCOL_STEPS.map((step) => <div
    key={step.index}
    className="p-4 rounded-lg bg-[#080A0D]/45 border border-[#1E2731] space-y-1.5"
  >
                    <div className="font-mono text-xs text-[#54C8FF] tabular-nums">
                      {step.index}. {step.title}
                    </div>
                    <p className="text-xs sm:text-sm text-[#C6CED6] leading-relaxed">
                      {step.summary}
                    </p>
                  </div>)}
              </div>
            </div>

            {
    /* Secondary Stack (5 cols): Divisions, Interrogation, Archive */
  }
            <div className="lg:col-span-5 flex flex-col gap-5">
              <div
    data-gsap="metric-reveal"
    data-tour-id="tour-categories"
    className="glass-panel rounded-xl p-5 space-y-2 flex-1"
  >
                <div className="flex items-center justify-between text-xs font-mono text-[#54C8FF]">
                  <span>01. Six Behavioral Divisions</span>
                  <Compass className="w-4 h-4" aria-hidden="true" />
                </div>
                <h3 className="font-display text-lg font-semibold text-[#F2F4F5]">
                  Calibrated Ethical Scenarios
                </h3>
                <p className="text-sm text-[#C6CED6] leading-relaxed">
                  Explore Morality, Survival, Trust, Power, Identity, and The Unknown—each generated
                  around your subject profile and chosen pressure intensity.
                </p>
              </div>

              <div
    data-gsap="metric-reveal"
    className="glass-panel rounded-xl p-5 space-y-2 flex-1"
  >
                <div className="flex items-center justify-between text-xs font-mono text-[#B5FF55]">
                  <span>02. Non-Diagnostic Telemetry</span>
                  <Scale className="w-4 h-4" aria-hidden="true" />
                </div>
                <h3 className="font-display text-lg font-semibold text-[#F2F4F5]">
                  Consistency Over Judgment
                </h3>
                <p className="text-sm text-[#C6CED6] leading-relaxed">
                  There are no winning branches. E.V.E. tracks coherence, hesitation, and trade-off
                  awareness across saved sessions in your archive.
                </p>
              </div>

              <div
    data-gsap="metric-reveal"
    data-tour-id="tour-history"
    className="glass-panel rounded-xl p-5 flex items-center justify-between gap-4"
  >
                <div className="space-y-1">
                  <div className="font-mono text-xs text-[#FFB547]">03. Persistent Dossier</div>
                  <p className="text-sm text-[#C6CED6]">
                    Review past transcripts, personal notes, and unlocked facility records anytime.
                  </p>
                </div>
                <button
    type="button"
    onClick={onExploreArchive}
    aria-label="Open experiment archive"
    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg bg-[#080A0D]/55 border border-[#1E2731] text-[#54C8FF] hover:border-[#54C8FF]/60 transition-colors shrink-0"
  >
                  <FileText className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {
    /* Interactive Kinetic Signal Telemetry Strip */
  }
        <KineticSignalStrip
    eveState={eveState}
    reducedMotion={reducedMotion}
    onBeginExperiment={onBeginExperiment}
    onExploreArchive={onExploreArchive}
  />
      </main>

      {
    /* Quiet Disclaimer Footer */
  }
      <footer className="relative z-10 max-w-7xl w-full mx-auto px-3.5 sm:px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4 border-t border-[#1E2731]/70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#89939D] font-mono">
        <span>
          Fictional experimental simulation · Reflective entertainment, not psychological diagnosis.
        </span>
        <span>Adaptive soundtrack · Audio controls in header</span>
      </footer>
    </div>;
}
export {
  LandingScreen
};
