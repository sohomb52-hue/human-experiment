import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  FastForward,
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
import {
  ComicPanelArtwork,
  CoverArtwork,
  FinalReferenceArtwork
} from "./ComicPanelArtwork.jsx";
import { MinimalAudioControl } from "./MinimalAudioControl.jsx";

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
        initial: { opacity: 0, x: 32, scale: 0.99 },
        animate: { opacity: 1, x: 0, scale: 1 },
        exit: { opacity: 0, x: -28, scale: 0.99 },
        transition: { duration: 0.44, ease: [0.22, 1, 0.36, 1] }
      };
    case "zoom":
      return {
        initial: { opacity: 0, scale: 0.96 },
        animate: { opacity: 1, scale: 1 },
        exit: { opacity: 0, scale: 1.03 },
        transition: { duration: 0.46, ease: [0.22, 1, 0.36, 1] }
      };
    case "scanline":
      return {
        initial: { opacity: 0, y: 12 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: -12 },
        transition: { duration: 0.34, ease: "easeOut" }
      };
    case "glitch":
      return {
        initial: { opacity: 0, x: -12, scale: 0.99 },
        animate: { opacity: 1, x: 0, scale: 1 },
        exit: { opacity: 0, x: 12, scale: 0.99 },
        transition: { duration: 0.3, ease: "easeOut" }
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
        initial: { opacity: 0, x: 30 },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 0, x: -30 },
        transition: { duration: 0.38, ease: "easeOut" }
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
    }, 22);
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
          className="inline-block w-[2px] h-[0.92em] bg-[#54C8FF] align-middle ml-1 animate-pulse"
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

  // Preload Panel 01 from Cover, or next panel image during active playback
  useEffect(() => {
    const idx = comicState.phase === "cover" ? -1 : comicState.phase === "panel" ? comicState.panelIndex : COMIC_PANELS.length;
    const targets = getPreloadImageTargets(COMIC_PANELS, idx);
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
    }, 280);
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
    }, 360);
  }, [enteringApp, reducedMotion, onEnterExperiment]);

  const handleReplay = useCallback(() => {
    labAudio.stopComicSpeech();
    labAudio.playPaperRustle();
    setComicState({ phase: "cover", panelIndex: 0 });
  }, []);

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
      transition={{ duration: reducedMotion ? 0 : 0.34, ease: "easeInOut" }}
      className="fixed inset-0 z-30 h-[100dvh] w-screen overflow-hidden bg-[#05070A] text-[#F2F4F5] select-none"
    >
      {/* Top Floating Overlay Controls (no heavy bar or box frames) */}
      <header
        className={`absolute inset-x-0 top-0 z-30 bg-gradient-to-b ${
          comicState.phase === "ending"
            ? "from-[#05070A] via-[#05070A]/88 to-transparent"
            : "from-[#05070A]/90 via-[#05070A]/50 to-transparent"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
          <div className="min-w-0 font-mono text-xs text-[#D6DEE6] truncate">
            {comicState.phase === "cover" && (
              <>
                <span className="font-display font-bold text-sm sm:text-base text-[#F2F4F5] tracking-tight">
                  The Human Experiment
                </span>
                <span className="hidden sm:inline text-[#89939D]">
                  {" · "}Subject Zero{" · "}Chapter 01
                </span>
              </>
            )}
            {comicState.phase === "panel" && (
              <span className="tabular-nums">
                <span className="text-[#54C8FF]">Panel {currentPanel.number} of 09</span>
                <span className="hidden sm:inline text-[#C6CED6]">
                  {" · "}{currentPanel.title}
                </span>
              </span>
            )}
            {comicState.phase === "ending" && (
              <span>
                <span className="text-[#FF5555]">Subject Zero</span>
                <span className="hidden sm:inline text-[#89939D]">
                  {" · "}Chapter 01 Complete
                </span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {voiceSupported && (
              <button
                type="button"
                onClick={() => setVoiceNarration((prev) => !prev)}
                aria-pressed={voiceNarration}
                aria-label={voiceNarration ? "Disable voice narration" : "Enable voice narration"}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-mono text-xs transition-colors whitespace-nowrap shrink-0 backdrop-blur-sm ${
                  voiceNarration
                    ? "bg-[#54C8FF]/20 border-[#54C8FF]/55 text-[#54C8FF]"
                    : "bg-[#05070A]/65 border-[#1E2731] text-[#C6CED6] hover:text-[#F2F4F5]"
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1E2731] bg-[#05070A]/70 hover:border-[#54C8FF]/55 text-xs font-mono text-[#D6DEE6] hover:text-[#F2F4F5] transition-colors whitespace-nowrap shrink-0 backdrop-blur-sm"
            >
              <span>Skip Intro</span>
              <FastForward className="w-3.5 h-3.5 text-[#54C8FF]" />
            </button>
          </div>
        </div>
      </header>

      {/* Full-Screen Scene Stage */}
      <AnimatePresence mode="wait">
        {/* PHASE 1: FULL-SCREEN GENERATED COMIC COVER PANEL */}
        {comicState.phase === "cover" && (
          <motion.section
            key="comic-cover"
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0 }}
            animate={{ opacity: openingFolder && !reducedMotion ? 0 : 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0.01 : 0.32, ease: "easeOut" }}
            className="relative w-full h-full"
          >
            <div className="absolute inset-0">
              <CoverArtwork
                imageSrc={COMIC_CHAPTER_META.coverImageSrc}
                imageAlt={COMIC_CHAPTER_META.coverImageAlt}
                reducedMotion={reducedMotion}
              />
            </div>

            {/* Atmospheric Left & Bottom Readability Scrims (no cards or boxes) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#05070A]/92 via-[#05070A]/55 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#05070A]/90 via-transparent to-transparent"
            />

            <div className="relative z-10 h-full max-w-7xl mx-auto px-5 sm:px-10 pb-10 sm:pb-14 pt-20 flex flex-col justify-end sm:justify-center">
              <div className="max-w-xl space-y-5">
                <div className="font-mono text-xs text-[#FF5555] tracking-[0.14em] uppercase">
                  Subject Zero · Chapter 01 · The Beginning of the Observation
                </div>

                <h1
                  className="font-display font-bold tracking-tight text-[#F2F4F5] leading-[1.02] text-balance"
                  style={{ fontSize: "clamp(2.5rem, 5.2vw, 4.4rem)" }}
                >
                  Every choice leaves a trace.
                </h1>

                <p className="text-sm sm:text-base text-[#D6DEE6] leading-relaxed">
                  Before entering the interrogation chamber, open the recovered Facility V-9 dossier
                  detailing how E.V.E. was built—and why the observation room is waiting for you.
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                  <motion.button
                    type="button"
                    whileHover={reducedMotion ? undefined : { scale: 1.02 }}
                    whileTap={reducedMotion ? undefined : { scale: 0.98 }}
                    onClick={handleOpenDossier}
                    className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-lg bg-[#B5FF55] text-[#081200] text-sm font-semibold hover:bg-[#c8ff7c] transition-colors shadow-[0_0_28px_rgba(181,255,85,0.28)] whitespace-nowrap shrink-0"
                  >
                    <span>Open Classified File</span>
                    <ArrowRight className="w-4 h-4" />
                  </motion.button>

                  <button
                    type="button"
                    onClick={handleSkip}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#05070A]/65 border border-[#F2F4F5]/20 hover:border-[#54C8FF]/60 text-sm font-medium text-[#F2F4F5] transition-colors whitespace-nowrap shrink-0 backdrop-blur-sm"
                  >
                    <span>Skip to Observation Room</span>
                  </button>
                </div>

                <div className="font-mono text-[11px] text-[#89939D]">
                  9 Illustrated Records · Use Arrow Keys or Enter to Advance
                </div>
              </div>
            </div>
          </motion.section>
        )}

        {/* PHASE 2: FULL-SCREEN COMIC PANELS (01–09) */}
        {comicState.phase === "panel" && (
          <motion.article
            key={currentPanel.id}
            initial={transitionSpec.initial}
            animate={transitionSpec.animate}
            exit={transitionSpec.exit}
            transition={transitionSpec.transition}
            aria-label={`Panel ${currentPanel.number} — ${currentPanel.title}`}
            className="relative w-full h-full"
          >
            {/* Full-Bleed Artwork Canvas */}
            <div className="absolute inset-0">
              <ComicPanelArtwork panel={currentPanel} reducedMotion={reducedMotion} />
            </div>

            {/* Bottom Measured Contrast Overlay + Navigation */}
            <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-[#05070A] via-[#05070A]/86 to-transparent pt-20 pb-5 sm:pb-7 px-4 sm:px-8">
              <div className="max-w-5xl mx-auto space-y-4">
                {(currentPanel.caption ||
                  currentPanel.narration ||
                  (currentPanel.dialogue && currentPanel.dialogue.length > 0)) && (
                  <div className="space-y-2.5 max-w-3xl">
                    {currentPanel.caption && (
                      <h2 className="font-display text-xl sm:text-3xl font-bold text-[#F2F4F5] tracking-tight text-balance">
                        <TypewriterCaption
                          text={currentPanel.caption}
                          panelKey={currentPanel.id}
                          reducedMotion={reducedMotion}
                        />
                      </h2>
                    )}

                    {currentPanel.narration && (
                      <p className="text-sm sm:text-base text-[#D6DEE6] leading-relaxed">
                        {currentPanel.narration}
                      </p>
                    )}

                    {currentPanel.dialogue && currentPanel.dialogue.length > 0 && (
                      <div className="pt-1 flex flex-wrap gap-3">
                        {currentPanel.dialogue.map((line, idx) => (
                          <motion.div
                            key={`${currentPanel.id}-dlg-${idx}`}
                            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              duration: reducedMotion ? 0 : 0.3,
                              delay: reducedMotion ? 0 : 0.2 + idx * 0.16
                            }}
                            className="inline-flex items-center gap-2 font-mono text-xs sm:text-sm text-[#FF8A8A]"
                          >
                            <Terminal className="w-3.5 h-3.5 text-[#FF5555] shrink-0" />
                            <span>{line}</span>
                          </motion.div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Unified Bottom Playback Bar */}
                <div className="pt-3 border-t border-[#F2F4F5]/12 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handlePrev}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#F2F4F5]/18 bg-[#05070A]/65 hover:border-[#54C8FF]/55 text-xs font-mono text-[#D6DEE6] hover:text-[#F2F4F5] transition-colors whitespace-nowrap shrink-0 backdrop-blur-sm"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>{comicState.panelIndex === 0 ? "Cover" : "Previous"}</span>
                  </button>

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
                                ? "w-3 bg-[#54C8FF]/75 hover:bg-[#54C8FF]"
                                : "w-2.5 bg-[#F2F4F5]/20 hover:bg-[#F2F4F5]/45"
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
              </div>
            </div>
          </motion.article>
        )}

        {/* PHASE 3: FULL-SCREEN FINAL PAGE USING UPLOADED REFERENCE ART + ANIMATED MOTIONS */}
        {comicState.phase === "ending" && (
          <motion.section
            key="comic-ending"
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0.01 : 0.45, ease: "easeOut" }}
            className="relative w-full h-full"
          >
            {/* Full-Bleed Animated Reference Scene */}
            <div className="absolute inset-0">
              <FinalReferenceArtwork
                imageSrc={COMIC_CHAPTER_META.finalReferenceImageSrc}
                imageAlt={COMIC_CHAPTER_META.finalReferenceImageAlt}
                reducedMotion={reducedMotion}
              />
            </div>

            {/* Scoped Bottom & Lower-Left Contrast Scrim (cleanly masks painted lower controls while leaving title & right monitor clear) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#05070A] via-[#05070A]/45 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 left-0 w-full md:w-[54%] h-[50%] bg-gradient-to-tr from-[#05070A] via-[#05070A]/95 to-transparent"
            />

            {/* Lower-Left Interactive Entry Portal */}
            <div className="relative z-20 h-full max-w-7xl mx-auto px-5 sm:px-10 pb-8 sm:pb-12 flex flex-col justify-end">
              <div className="max-w-xl space-y-4">
                <div className="space-y-1">
                  <div className="font-mono text-xs text-[#FF5555] tracking-[0.14em] uppercase">
                    Observation System Online · Subject Zero
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F2F4F5] tracking-tight">
                    The records are ready. The subject is you.
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <motion.button
                    type="button"
                    whileHover={reducedMotion ? undefined : { scale: 1.03 }}
                    whileTap={reducedMotion ? undefined : { scale: 0.98 }}
                    onClick={handleEnterApp}
                    className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-lg bg-[#D92B2B] hover:bg-[#EF3B3B] border border-[#FF7070]/50 text-[#FFFFFF] text-sm font-bold tracking-wide transition-colors shadow-[0_0_32px_rgba(217,43,43,0.42)] whitespace-nowrap shrink-0"
                  >
                    <span>ENTER THE EXPERIMENT</span>
                    <ArrowRight className="w-4 h-4" />
                  </motion.button>

                  <button
                    type="button"
                    onClick={handleSkip}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#05070A]/75 border border-[#F2F4F5]/22 hover:border-[#54C8FF]/60 text-sm font-medium text-[#F2F4F5] transition-colors whitespace-nowrap shrink-0 backdrop-blur-sm"
                  >
                    <span>Inspect Observation Room</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleReplay}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono text-[#C6CED6] hover:text-[#54C8FF] transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Replay Chapter 01</span>
                  </button>
                </div>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
