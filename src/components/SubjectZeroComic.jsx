import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  FastForward,
  FileText,
  FolderOpen,
  Mic,
  MicOff,
  RotateCcw,
  Terminal
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { COMIC_CHAPTER_META, COMIC_PANELS } from "../data/comicStory.js";
import {
  advanceComicState,
  buildPanelNarrationText,
  getPreloadImageTargets,
  jumpToPanelState,
  retreatComicState
} from "../utils/comicNavigation.js";
import { labAudio } from "../utils/sound.js";
import { ComicPanelArtwork } from "./ComicPanelArtwork.jsx";
import { MinimalAudioControl } from "./MinimalAudioControl.jsx";

const OBSERVATION_ROOM_IMAGE = "/assets/aistudio/3fc8edca5e4b390573e6387e611a8cb8_ff47393f.jpg";

function getTransitionVariants(transitionType, reducedMotion) {
  if (reducedMotion) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1 },
      exit: { opacity: 0 },
      transition: { duration: 0.01 }
    };
  }
  switch (transitionType) {
    case "page-turn":
      return {
        initial: { opacity: 0, x: 26, scale: 0.985 },
        animate: { opacity: 1, x: 0, scale: 1 },
        exit: { opacity: 0, x: -24, scale: 0.985 },
        transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] }
      };
    case "zoom":
      return {
        initial: { opacity: 0, scale: 0.94 },
        animate: { opacity: 1, scale: 1 },
        exit: { opacity: 0, scale: 1.03 },
        transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] }
      };
    case "scanline":
      return {
        initial: { opacity: 0, y: 12 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: -12 },
        transition: { duration: 0.32, ease: "easeOut" }
      };
    case "glitch":
      return {
        initial: { opacity: 0, x: -10, scale: 0.98 },
        animate: { opacity: 1, x: 0, scale: 1 },
        exit: { opacity: 0, x: 10, scale: 0.98 },
        transition: { duration: 0.28, ease: "easeOut" }
      };
    case "dark-fade":
      return {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
        transition: { duration: 0.55, ease: "easeInOut" }
      };
    case "slide":
    default:
      return {
        initial: { opacity: 0, x: 28 },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 0, x: -28 },
        transition: { duration: 0.36, ease: "easeOut" }
      };
  }
}

function TypewriterCaption({ text, panelKey, reducedMotion }) {
  const [visibleCount, setVisibleCount] = useState(reducedMotion ? text.length : 0);

  useEffect(() => {
    if (reducedMotion) {
      setVisibleCount(text.length);
      return;
    }
    setVisibleCount(0);
    let idx = 0;
    const timer = window.setInterval(() => {
      idx += 1;
      setVisibleCount(idx);
      if (idx >= text.length) {
        window.clearInterval(timer);
      }
    }, 24);
    return () => window.clearInterval(timer);
  }, [text, panelKey, reducedMotion]);

  const completed = visibleCount >= text.length;

  return (
    <span
      onClick={() => setVisibleCount(text.length)}
      title={completed ? undefined : "Click to reveal full caption"}
      className="cursor-pointer"
    >
      {text.slice(0, visibleCount)}
      {!completed && (
        <span
          aria-hidden="true"
          className="inline-block w-[2px] h-[0.95em] bg-[#54C8FF] align-middle ml-0.5 animate-pulse"
        />
      )}
    </span>
  );
}

export function SubjectZeroComic({
  soundEnabled,
  reducedMotion,
  onToggleSound,
  onSkipToObservationRoom,
  onEnterExperiment
}) {
  const [comicState, setComicState] = useState({ phase: "cover", panelIndex: 0 });
  const [voiceNarration, setVoiceNarration] = useState(false);
  const [openingFolder, setOpeningFolder] = useState(false);
  const [enteringApp, setEnteringApp] = useState(false);
  const folderTimerRef = useRef(null);
  const enterTimerRef = useRef(null);

  const currentPanel = COMIC_PANELS[comicState.panelIndex] ?? COMIC_PANELS[0];
  const voiceSupported =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance === "function";

  const playCueForPanel = useCallback((panel) => {
    if (!panel) return;
    switch (panel.sfxCue) {
      case "boot":
        labAudio.playBootActivation();
        break;
      case "monitor":
        labAudio.playMonitorPowerOn();
        break;
      case "interference":
        labAudio.playInterferenceGlitch();
        break;
      case "impact":
        labAudio.playCinematicImpact();
        break;
      case "cliffhanger":
        labAudio.playInterferenceGlitch();
        labAudio.playCinematicImpact();
        break;
      case "paper":
      default:
        labAudio.playPaperRustle();
        break;
    }
  }, []);

  // Preload ONLY the next panel image
  useEffect(() => {
    if (comicState.phase !== "panel") return;
    const targets = getPreloadImageTargets(COMIC_PANELS, comicState.panelIndex);
    targets.forEach((src) => {
      const img = new window.Image();
      img.src = src;
    });
  }, [comicState.phase, comicState.panelIndex]);

  // Optional Web Speech narration synchronized to current panel
  useEffect(() => {
    if (!voiceNarration || comicState.phase !== "panel") {
      labAudio.stopComicSpeech();
      return;
    }
    const text = buildPanelNarrationText(currentPanel);
    if (text) {
      labAudio.speakComicLine(text);
    }
    return () => {
      labAudio.stopComicSpeech();
    };
  }, [voiceNarration, comicState.phase, currentPanel]);

  useEffect(() => {
    return () => {
      labAudio.stopComicSpeech();
      if (folderTimerRef.current) window.clearTimeout(folderTimerRef.current);
      if (enterTimerRef.current) window.clearTimeout(enterTimerRef.current);
    };
  }, []);

  const handleOpenDossier = useCallback(() => {
    if (openingFolder) return;
    labAudio.playFileStamp();
    if (reducedMotion) {
      setComicState({ phase: "panel", panelIndex: 0 });
      playCueForPanel(COMIC_PANELS[0]);
      return;
    }
    setOpeningFolder(true);
    folderTimerRef.current = window.setTimeout(() => {
      setOpeningFolder(false);
      setComicState({ phase: "panel", panelIndex: 0 });
      playCueForPanel(COMIC_PANELS[0]);
    }, 340);
  }, [openingFolder, reducedMotion, playCueForPanel]);

  const handleNext = useCallback(() => {
    if (comicState.phase === "cover") {
      handleOpenDossier();
      return;
    }
    if (comicState.phase === "panel") {
      const nextState = advanceComicState(comicState, COMIC_PANELS.length);
      setComicState(nextState);
      if (nextState.phase === "panel") {
        playCueForPanel(COMIC_PANELS[nextState.panelIndex]);
      } else {
        labAudio.playMonitorPowerOn();
      }
      return;
    }
  }, [comicState, handleOpenDossier, playCueForPanel]);

  const handlePrev = useCallback(() => {
    if (comicState.phase === "cover") return;
    const prevState = retreatComicState(comicState, COMIC_PANELS.length);
    setComicState(prevState);
    if (prevState.phase === "panel") {
      labAudio.playPaperRustle();
    } else {
      labAudio.playClick();
    }
  }, [comicState]);

  const handleJump = useCallback(
    (idx) => {
      const nextState = jumpToPanelState(idx, COMIC_PANELS.length);
      setComicState(nextState);
      playCueForPanel(COMIC_PANELS[nextState.panelIndex]);
    },
    [playCueForPanel]
  );

  const handleSkip = useCallback(() => {
    labAudio.stopComicSpeech();
    labAudio.playClick();
    onSkipToObservationRoom();
  }, [onSkipToObservationRoom]);

  const handleEnterApp = useCallback(() => {
    if (enteringApp) return;
    labAudio.stopComicSpeech();
    labAudio.playBootActivation();
    if (reducedMotion) {
      onEnterExperiment();
      return;
    }
    setEnteringApp(true);
    enterTimerRef.current = window.setTimeout(() => {
      onEnterExperiment();
    }, 380);
  }, [enteringApp, reducedMotion, onEnterExperiment]);

  const handleReplay = useCallback(() => {
    labAudio.stopComicSpeech();
    labAudio.playPaperRustle();
    setComicState({ phase: "cover", panelIndex: 0 });
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea") return;

      if (e.key === "Escape") {
        e.preventDefault();
        handleSkip();
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        if (comicState.phase === "ending") {
          handleEnterApp();
        } else {
          handleNext();
        }
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        handlePrev();
        return;
      }
      if (e.key === "Enter" && tag !== "button" && tag !== "a") {
        e.preventDefault();
        if (comicState.phase === "ending") {
          handleEnterApp();
        } else {
          handleNext();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [comicState.phase, handleEnterApp, handleNext, handlePrev, handleSkip]);

  const transitionSpec = useMemo(
    () => getTransitionVariants(currentPanel?.transitionType, reducedMotion),
    [currentPanel?.transitionType, reducedMotion]
  );

  return (
    <motion.div
      animate={{ opacity: enteringApp ? 0 : 1, scale: enteringApp ? 1.02 : 1 }}
      transition={{ duration: reducedMotion ? 0 : 0.36, ease: "easeInOut" }}
      className="relative min-h-screen bg-[#080A0D]/70 text-[#F2F4F5] flex flex-col justify-between overflow-x-hidden"
    >
      {/* Dimmed Observation Room Environmental Backdrop (connects comic directly to the 2D Observation Room) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <img
          src={OBSERVATION_ROOM_IMAGE}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center opacity-15 scale-105"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 50% 42%, rgba(8,10,13,0.45) 0%, rgba(8,10,13,0.92) 78%)"
          }}
        />
      </div>

      {/* Top Theater Control Header */}
      <header className="relative z-20 bg-[#080A0D]/80 border-b border-[#1E2731]">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 h-14 sm:h-15 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-block w-2 h-2 rounded-full bg-[#FF5555] shrink-0" />
            <div className="min-w-0">
              <div className="font-display text-xs sm:text-base font-bold tracking-tight text-[#F2F4F5] truncate">
                <span className="sm:hidden">{COMIC_CHAPTER_META.subjectCode}</span>
                <span className="hidden sm:inline">{COMIC_CHAPTER_META.seriesTitle}</span>
              </div>
              <div className="hidden sm:block font-mono text-[11px] text-[#89939D] truncate">
                {COMIC_CHAPTER_META.subjectCode} · CHAPTER 01
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {voiceSupported && (
              <button
                type="button"
                onClick={() => setVoiceNarration((prev) => !prev)}
                aria-pressed={voiceNarration}
                aria-label={voiceNarration ? "Disable voice narration" : "Enable voice narration"}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-2 rounded-lg border font-mono text-xs transition-colors whitespace-nowrap shrink-0 ${
                  voiceNarration
                    ? "bg-[#54C8FF]/15 border-[#54C8FF]/55 text-[#54C8FF]"
                    : "bg-[#10151A]/80 border-[#1E2731] text-[#89939D] hover:text-[#F2F4F5]"
                }`}
              >
                {voiceNarration ? (
                  <Mic className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <MicOff className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="hidden sm:inline">{voiceNarration ? "Voice On" : "Voice Off"}</span>
              </button>
            )}

            <MinimalAudioControl
              soundEnabled={soundEnabled}
              onToggleSound={onToggleSound}
              variant="theater"
            />

            <button
              type="button"
              onClick={handleSkip}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg border border-[#1E2731] bg-[#10151A]/85 hover:border-[#54C8FF]/55 text-xs font-mono text-[#C6CED6] hover:text-[#F2F4F5] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Skip Intro</span>
              <FastForward className="w-3.5 h-3.5 text-[#54C8FF]" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Stage */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-3 sm:px-6 py-3 sm:py-4">
        <div className="w-full max-w-[820px] mx-auto">
          <AnimatePresence mode="wait">
            {/* PHASE 1: CLASSIFIED DOSSIER COVER */}
            {comicState.phase === "cover" && (
              <motion.section
                key="comic-cover"
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.98 }}
                animate={
                  openingFolder && !reducedMotion
                    ? { opacity: 0, rotateX: -12, scale: 1.03, y: -12 }
                    : { opacity: 1, rotateX: 0, scale: 1, y: 0 }
                }
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 1.03 }}
                transition={{ duration: reducedMotion ? 0.01 : 0.35, ease: "easeOut" }}
                className="relative max-w-3xl mx-auto rounded-xl border border-[#27323F] bg-[#0B0F14]/94 shadow-[0_32px_90px_rgba(0,0,0,0.85)] p-6 sm:p-10 space-y-6 overflow-hidden"
              >
                {/* Paper Dossier Grain & File Tab Bar */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-20 lab-grain"
                />

                <div className="relative flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#1E2731]">
                  <div className="flex items-center gap-2 font-mono text-xs text-[#54C8FF]">
                    <FileText className="w-4 h-4" />
                    <span>{COMIC_CHAPTER_META.dossierTag}</span>
                  </div>
                  <span className="px-2.5 py-1 border border-[#FF5555]/60 bg-[#FF5555]/10 text-[#FF5555] font-mono text-[11px] tracking-[0.16em] uppercase -rotate-2">
                    CLASSIFIED
                  </span>
                </div>

                <div className="relative space-y-3">
                  <div className="font-mono text-xs tracking-[0.2em] text-[#89939D] uppercase">
                    {COMIC_CHAPTER_META.seriesTitle}
                  </div>
                  <h1
                    className="font-display font-bold tracking-tight text-[#F2F4F5] leading-[1.06]"
                    style={{ fontSize: "clamp(2rem, 4.2vw, 3.25rem)" }}
                  >
                    {COMIC_CHAPTER_META.subjectCode}
                  </h1>
                  <p className="font-mono text-xs sm:text-sm text-[#FF5555] tracking-[0.1em] uppercase">
                    {COMIC_CHAPTER_META.chapterHeading}
                  </p>
                </div>

                <p className="relative text-sm sm:text-base text-[#C6CED6] leading-relaxed max-w-2xl">
                  Before entering the interrogation chamber, review the recovered archival dossier
                  detailing how E.V.E. was built—and why the observation room is waiting for you.
                </p>

                <div className="relative grid grid-cols-3 gap-3 py-3 border-y border-[#1E2731] font-mono text-xs">
                  <div>
                    <div className="text-[#89939D]">Format</div>
                    <div className="text-[#F2F4F5] mt-0.5">09 Records</div>
                  </div>
                  <div>
                    <div className="text-[#89939D]">Origin</div>
                    <div className="text-[#54C8FF] mt-0.5">Sector 04</div>
                  </div>
                  <div>
                    <div className="text-[#89939D]">Status</div>
                    <div className="text-[#B5FF55] mt-0.5">Active</div>
                  </div>
                </div>

                <div className="relative flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                  <motion.button
                    type="button"
                    whileHover={reducedMotion ? undefined : { scale: 1.02 }}
                    whileTap={reducedMotion ? undefined : { scale: 0.98 }}
                    onClick={handleOpenDossier}
                    className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-lg bg-[#B5FF55] text-[#081200] text-sm font-semibold hover:bg-[#c8ff7c] transition-colors shadow-[0_0_26px_rgba(181,255,85,0.22)] whitespace-nowrap shrink-0"
                  >
                    <FolderOpen className="w-4 h-4" />
                    <span>Open Classified File</span>
                    <ArrowRight className="w-4 h-4" />
                  </motion.button>

                  <button
                    type="button"
                    onClick={handleSkip}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#10151A] border border-[#1E2731] hover:border-[#54C8FF]/55 text-sm font-medium text-[#C6CED6] hover:text-[#F2F4F5] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Skip to Observation Room</span>
                  </button>
                </div>
              </motion.section>
            )}

            {/* PHASE 2: ACTIVE COMIC PANEL */}
            {comicState.phase === "panel" && (
              <motion.article
                key={currentPanel.id}
                initial={transitionSpec.initial}
                animate={transitionSpec.animate}
                exit={transitionSpec.exit}
                transition={transitionSpec.transition}
                aria-label={`Panel ${currentPanel.number} — ${currentPanel.title}`}
                className="rounded-xl border border-[#27323F] bg-[#0B0F14]/94 shadow-[0_32px_90px_rgba(0,0,0,0.88)] overflow-hidden"
              >
                {/* Comic Panel Top Ink Bar */}
                <div className="px-4 sm:px-5 py-2.5 border-b border-[#1E2731] bg-[#080A0D]/90 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5 font-mono text-xs min-w-0">
                    <span
                      className={`px-2 py-0.5 rounded border text-[11px] shrink-0 ${
                        currentPanel.accentTone === "crimson"
                          ? "border-[#FF5555]/50 bg-[#FF5555]/12 text-[#FF5555]"
                          : "border-[#54C8FF]/45 bg-[#54C8FF]/10 text-[#54C8FF]"
                      }`}
                    >
                      PANEL {currentPanel.number}
                    </span>
                    <span className="text-[#F2F4F5] font-semibold tracking-wide truncate">
                      {currentPanel.title}
                    </span>
                  </div>
                  <div className="font-mono text-xs text-[#89939D] tabular-nums shrink-0">
                    {currentPanel.number} / 0{COMIC_PANELS.length}
                  </div>
                </div>

                {/* Panel Illustration / Custom Interactive Scene */}
                <div className="border-b border-[#1E2731]">
                  <ComicPanelArtwork panel={currentPanel} reducedMotion={reducedMotion} />
                </div>

                {/* Narrative Caption, Story Narration, & E.V.E. Dialogue (for Panels 01-08) */}
                {(currentPanel.caption ||
                  currentPanel.narration ||
                  (currentPanel.dialogue && currentPanel.dialogue.length > 0)) && (
                  <div className="px-4 py-3.5 sm:px-5 sm:py-4 space-y-2.5 bg-[#0B0F14]">
                    {currentPanel.caption && (
                      <div className="font-display text-base sm:text-lg font-bold text-[#F2F4F5] tracking-tight">
                        <TypewriterCaption
                          text={currentPanel.caption}
                          panelKey={currentPanel.id}
                          reducedMotion={reducedMotion}
                        />
                      </div>
                    )}

                    {currentPanel.narration && (
                      <p className="text-xs sm:text-sm text-[#C6CED6] leading-relaxed border-l-2 border-[#54C8FF]/55 pl-3">
                        {currentPanel.narration}
                      </p>
                    )}

                    {currentPanel.dialogue && currentPanel.dialogue.length > 0 && (
                      <div className="pt-0.5 flex flex-col sm:flex-row flex-wrap gap-2">
                        {currentPanel.dialogue.map((line, idx) => (
                          <motion.div
                            key={`${currentPanel.id}-dlg-${idx}`}
                            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              duration: reducedMotion ? 0 : 0.3,
                              delay: reducedMotion ? 0 : 0.22 + idx * 0.18
                            }}
                            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#FF5555]/45 bg-[#150A0D]/90 font-mono text-[11px] sm:text-xs text-[#FF8A8A]"
                          >
                            <Terminal className="w-3.5 h-3.5 text-[#FF5555] shrink-0" />
                            <span>{line}</span>
                          </motion.div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Panel Controls & Progress Bar */}
                <div className="px-4 sm:px-5 py-2.5 sm:py-3 border-t border-[#1E2731] bg-[#080A0D]/90 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handlePrev}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#1E2731] bg-[#10151A] hover:border-[#54C8FF]/55 text-xs font-mono text-[#C6CED6] hover:text-[#F2F4F5] transition-colors whitespace-nowrap shrink-0"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>{comicState.panelIndex === 0 ? "Dossier Cover" : "Previous"}</span>
                  </button>

                  {/* Panel Step Segments */}
                  <div
                    role="group"
                    aria-label="Jump to comic panel"
                    className="flex items-center gap-1.5"
                  >
                    {COMIC_PANELS.map((p, idx) => {
                      const active = idx === comicState.panelIndex;
                      const visited = idx < comicState.panelIndex;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleJump(idx)}
                          aria-label={`Go to Panel ${p.number}: ${p.title}`}
                          aria-current={active ? "step" : undefined}
                          className={`h-2 rounded-full transition-all ${
                            active
                              ? "w-7 bg-[#B5FF55]"
                              : visited
                                ? "w-3 bg-[#54C8FF]/70 hover:bg-[#54C8FF]"
                                : "w-2.5 bg-[#1E2731] hover:bg-[#54606B]"
                          }`}
                        />
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#B5FF55] text-[#081200] hover:bg-[#c8ff7c] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>
                      {comicState.panelIndex === COMIC_PANELS.length - 1
                        ? "Continue"
                        : "Next Panel"}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.article>
            )}

            {/* PHASE 3: CLIFFHANGER ENDING & ENTRY PORTAL */}
            {comicState.phase === "ending" && (
              <motion.section
                key="comic-ending"
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reducedMotion ? 0.01 : 0.45, ease: "easeOut" }}
                className="relative max-w-3xl mx-auto rounded-xl border border-[#FF5555]/45 bg-[#090B0F]/95 shadow-[0_32px_90px_rgba(0,0,0,0.9)] overflow-hidden"
              >
                <div className="relative p-7 sm:p-11 text-center space-y-6">
                  <div className="font-mono text-xs tracking-[0.2em] text-[#FF5555] uppercase">
                    SUBJECT ZERO // CHAPTER 01 COMPLETE
                  </div>

                  <div className="space-y-2">
                    <h2
                      className="font-display font-bold tracking-tight text-[#F2F4F5] leading-tight"
                      style={{ fontSize: "clamp(1.85rem, 3.6vw, 2.85rem)" }}
                    >
                      THE RECORDS ARE READY.
                    </h2>
                    <div
                      className="font-display font-bold tracking-tight text-[#B5FF55] leading-tight"
                      style={{ fontSize: "clamp(1.85rem, 3.6vw, 2.85rem)" }}
                    >
                      THE SUBJECT IS YOU.
                    </div>
                  </div>

                  <p className="text-sm sm:text-base text-[#C6CED6] max-w-xl mx-auto leading-relaxed">
                    E.V.E. has opened Facility V-9 Sector 04. Step inside the interrogation
                    chamber or inspect the live observation room before your first evaluation.
                  </p>

                  <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                    <motion.button
                      type="button"
                      whileHover={reducedMotion ? undefined : { scale: 1.03 }}
                      whileTap={reducedMotion ? undefined : { scale: 0.98 }}
                      onClick={handleEnterApp}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-lg bg-[#B5FF55] text-[#081200] text-sm font-bold tracking-wide hover:bg-[#c8ff7c] transition-colors shadow-[0_0_32px_rgba(181,255,85,0.28)] whitespace-nowrap shrink-0"
                    >
                      <span>ENTER THE EXPERIMENT</span>
                      <ArrowRight className="w-4 h-4" />
                    </motion.button>

                    <button
                      type="button"
                      onClick={handleSkip}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-[#10151A] border border-[#1E2731] hover:border-[#54C8FF]/55 text-sm font-medium text-[#F2F4F5] transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Inspect Observation Room</span>
                    </button>
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={handleReplay}
                      className="inline-flex items-center gap-1.5 text-xs font-mono text-[#89939D] hover:text-[#54C8FF] transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Replay Chapter 01</span>
                    </button>
                  </div>
                </div>
              </motion.section>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Quiet Keyboard Footer */}
      <footer className="relative z-10 max-w-6xl w-full mx-auto px-4 sm:px-6 pb-5 pt-3 border-t border-[#1E2731]/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#89939D] font-mono">
        <span>Use ← / → or Enter to navigate panels · Esc to skip to Observation Room</span>
        <span>Facility V-9 · Observation Log 01</span>
      </footer>
    </motion.div>
  );
}
