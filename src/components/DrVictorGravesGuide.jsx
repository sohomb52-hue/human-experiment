import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Minus, RotateCcw, X } from "lucide-react";
import { GRAVES_META, GRAVES_TOUR_STEPS } from "../data/victorGravesDialogue.js";
import {
  computeSpotlightRect,
  resolveGravesContextKey,
  selectGravesUtterance,
  shouldSuppressInterruptiveBubble
} from "../utils/victorGravesEngine.js";
import { labAudio } from "../utils/sound.js";
import { VictorGravesIllustration } from "./VictorGravesIllustration.jsx";

export function DrVictorGravesGuide({
  screen,
  activeStage = 1,
  hasScenario = false,
  loadingScenario = false,
  busy = false,
  timedDecisions = false,
  soundEnabled = false,
  reducedMotion = false,
  tutorialCompleted = false,
  gravesHidden = false,
  comicIntroOpen = false,
  leavingCue = false,
  manualTourNonce = 0,
  onCompleteTour,
  onDismissLeavingCue
}) {
  const [minimized, setMinimized] = useState(false);
  const [bubbleClosed, setBubbleClosed] = useState(false);
  const [tourActive, setTourActive] = useState(false);
  const [tourStepIdx, setTourStepIdx] = useState(0);
  const [spotlightRect, setSpotlightRect] = useState(null);
  const [pausedOnDecision, setPausedOnDecision] = useState(false);
  const [interactionCount, setInteractionCount] = useState(0);
  const [fourthWallIndex, setFourthWallIndex] = useState(0);
  const [fourthWallSeed, setFourthWallSeed] = useState(0.5);
  const [displayedChars, setDisplayedChars] = useState(0);
  const [isCompactViewport, setIsCompactViewport] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 1024 : false
  );
  const [mobileManuallyExpanded, setMobileManuallyExpanded] = useState(false);

  const autoTourStartedRef = useRef(false);
  const lastManualNonceRef = useRef(manualTourNonce);
  const lastUtteranceKeyRef = useRef("");
  const lastSoundKeyRef = useRef("");

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const syncViewport = () => {
      setIsCompactViewport(window.innerWidth < 1024);
    };
    syncViewport();
    window.addEventListener("resize", syncViewport, { passive: true });
    return () => window.removeEventListener("resize", syncViewport);
  }, []);

  // Reset manual expansion whenever screen or stage changes so choices & bottom CTAs stay unobstructed on mobile/tablet
  // Also auto-close any open tour when entering an active experiment so scenario controls stay unobstructed.
  useEffect(() => {
    setMobileManuallyExpanded(false);
    if (screen === "experiment" && tourActive) {
      setTourActive(false);
      setSpotlightRect(null);
    }
  }, [screen, activeStage, hasScenario, tourActive]);

  // Trigger manual tour replay when requested from Settings or Replay icon
  useEffect(() => {
    if (manualTourNonce > lastManualNonceRef.current) {
      lastManualNonceRef.current = manualTourNonce;
      setMinimized(false);
      setMobileManuallyExpanded(true);
      setBubbleClosed(false);
      setTourStepIdx(0);
      setTourActive(true);
    }
  }, [manualTourNonce]);

  // Trigger first-visit guided tour automatically on desktop/large viewports once past Subject Zero comic
  // On phone/tablet (<1024px), keep the landing hero and CTAs unobstructed by default; tour remains launchable on demand.
  useEffect(() => {
    if (
      isCompactViewport ||
      gravesHidden ||
      comicIntroOpen ||
      tutorialCompleted ||
      autoTourStartedRef.current
    ) {
      return;
    }
    if (screen === "landing" || screen === "control-room") {
      autoTourStartedRef.current = true;
      setMinimized(false);
      setBubbleClosed(false);
      setTourStepIdx(0);
      setTourActive(true);
    }
  }, [comicIntroOpen, gravesHidden, isCompactViewport, screen, tutorialCompleted]);

  // Reset auto-tour gate when switching accounts to one with tutorialCompleted === false,
  // or auto-dismiss desktop auto-tour if the viewport shrinks to compact phone/tablet width.
  useEffect(() => {
    if (!tutorialCompleted) {
      autoTourStartedRef.current = false;
    } else if (tourActive && manualTourNonce === lastManualNonceRef.current) {
      setTourActive(false);
    }
  }, [tutorialCompleted, manualTourNonce, tourActive]);

  useEffect(() => {
    if (isCompactViewport && tourActive && manualTourNonce === 0) {
      setTourActive(false);
      setSpotlightRect(null);
    }
  }, [isCompactViewport, tourActive, manualTourNonce]);

  // Track navigation/stage transitions for context dialogue & rare 4th-wall breaks
  useEffect(() => {
    if (comicIntroOpen || gravesHidden) return;
    setBubbleClosed(false);
    setPausedOnDecision(false);
    setInteractionCount((prev) => prev + 1);
    const roll = Math.random();
    setFourthWallSeed(roll);
    if (roll < 0.14) {
      setFourthWallIndex((prev) => prev + 1);
    }
  }, [screen, activeStage, hasScenario, leavingCue, comicIntroOpen, gravesHidden]);

  // Clear leaving cue cleanly after brief observation
  useEffect(() => {
    if (!leavingCue) return undefined;
    const timer = window.setTimeout(() => {
      onDismissLeavingCue?.();
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [leavingCue, onDismissLeavingCue]);

  // Detect quiet hesitation on Stage 1 decision (only when untimed and idle)
  useEffect(() => {
    if (screen !== "experiment" || activeStage !== 1 || !hasScenario || timedDecisions || busy) {
      setPausedOnDecision(false);
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setPausedOnDecision(true);
      setBubbleClosed(false);
    }, 14000);
    return () => window.clearTimeout(timer);
  }, [screen, activeStage, hasScenario, timedDecisions, busy]);

  const contextKey = useMemo(
    () =>
      resolveGravesContextKey({
        screen,
        experimentStage: activeStage,
        hasScenario,
        loadingScenario,
        isLeaving: leavingCue
      }),
    [screen, activeStage, hasScenario, loadingScenario, leavingCue]
  );

  const interruptSuppressed = useMemo(
    () =>
      !tourActive &&
      shouldSuppressInterruptiveBubble({
        screen,
        experimentStage: activeStage,
        timedDecisions,
        busy
      }),
    [tourActive, screen, activeStage, timedDecisions, busy]
  );

  const hasShellBottomNav = screen !== "landing" && screen !== "onboarding";
  const autoCompactOnMobile =
    isCompactViewport &&
    !tourActive &&
    !mobileManuallyExpanded;
  const effectiveMinimized = minimized || autoCompactOnMobile;
  const bottomAnchorClass = hasShellBottomNav
    ? "bottom-[calc(4rem+env(safe-area-inset-bottom))] [@media(max-height:480px)]:bottom-3 lg:bottom-16"
    : "bottom-[calc(0.75rem+env(safe-area-inset-bottom))] sm:bottom-4 lg:bottom-16";

  const currentTourStep = tourActive ? GRAVES_TOUR_STEPS[tourStepIdx] || GRAVES_TOUR_STEPS[0] : null;

  const activeMessage = useMemo(() => {
    if (currentTourStep) {
      return {
        text: currentTourStep.text,
        expression: currentTourStep.expression,
        isFourthWall: false,
        contextKey: `tour-${currentTourStep.id}`,
        title: `0${currentTourStep.stepNumber} / 0${GRAVES_TOUR_STEPS.length} · ${currentTourStep.title}`,
        pointingDirection: currentTourStep.pointDirection || "left"
      };
    }

    const utterance = selectGravesUtterance({
      contextKey,
      interactionCount,
      pausedOnDecision,
      fourthWallSeed,
      fourthWallIndex,
      allowFourthWall: !interruptSuppressed
    });

    return {
      ...utterance,
      title: utterance.isFourthWall
        ? "UNSCHEDULED OBSERVATION"
        : contextKey.replace(/-/g, " ").toUpperCase(),
      pointingDirection: "none"
    };
  }, [
    currentTourStep,
    contextKey,
    interactionCount,
    pausedOnDecision,
    fourthWallSeed,
    fourthWallIndex,
    interruptSuppressed
  ]);

  const fullText = activeMessage.text || "";
  const messageUid = `${activeMessage.contextKey}:${fullText}`;

  // Typewriter animation + subtle sound cue on message arrival
  useEffect(() => {
    if (
      gravesHidden ||
      comicIntroOpen ||
      effectiveMinimized ||
      bubbleClosed ||
      interruptSuppressed
    ) {
      return undefined;
    }

    if (lastUtteranceKeyRef.current !== messageUid) {
      lastUtteranceKeyRef.current = messageUid;
      setDisplayedChars(reducedMotion ? fullText.length : 0);

      if (soundEnabled && !reducedMotion && lastSoundKeyRef.current !== messageUid) {
        lastSoundKeyRef.current = messageUid;
        labAudio.playGravesNoteCue();
      }
    }

    if (reducedMotion || displayedChars >= fullText.length) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setDisplayedChars((prev) => Math.min(fullText.length, prev + 2));
    }, 24);
    return () => window.clearTimeout(timer);
  }, [
    messageUid,
    fullText,
    displayedChars,
    reducedMotion,
    soundEnabled,
    gravesHidden,
    comicIntroOpen,
    effectiveMinimized,
    bubbleClosed,
    interruptSuppressed
  ]);

  const isTyping = !reducedMotion && displayedChars < fullText.length;

  // Spotlight measurement & scroll into view for guided tour steps
  const updateSpotlight = useCallback(() => {
    if (!tourActive || !currentTourStep?.targetId || typeof document === "undefined") {
      setSpotlightRect(null);
      return;
    }
    const target = document.querySelector(`[data-tour-id="${currentTourStep.targetId}"]`);
    if (!target) {
      setSpotlightRect(null);
      return;
    }
    const rect = target.getBoundingClientRect();
    setSpotlightRect(
      computeSpotlightRect({
        targetRect: rect,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        padding: isCompactViewport ? 6 : 10
      })
    );
  }, [tourActive, currentTourStep, isCompactViewport]);

  useEffect(() => {
    if (!tourActive || !currentTourStep?.targetId || typeof document === "undefined") {
      setSpotlightRect(null);
      return undefined;
    }
    const target = document.querySelector(`[data-tour-id="${currentTourStep.targetId}"]`);
    if (target) {
      try {
        target.scrollIntoView({
          behavior: reducedMotion ? "auto" : "smooth",
          block: "center",
          inline: "nearest"
        });
      } catch {
      }
    }
    const measureTimer = window.setTimeout(updateSpotlight, reducedMotion ? 10 : 220);
    window.addEventListener("resize", updateSpotlight);
    window.addEventListener("scroll", updateSpotlight, { passive: true });
    return () => {
      window.clearTimeout(measureTimer);
      window.removeEventListener("resize", updateSpotlight);
      window.removeEventListener("scroll", updateSpotlight);
    };
  }, [tourActive, currentTourStep, reducedMotion, updateSpotlight]);

  const finishTour = useCallback(() => {
    setTourActive(false);
    setSpotlightRect(null);
    onCompleteTour?.();
  }, [onCompleteTour]);

  const handleStartTour = () => {
    labAudio.playClick();
    setMinimized(false);
    setMobileManuallyExpanded(true);
    setBubbleClosed(false);
    setTourStepIdx(0);
    setTourActive(true);
  };

  useEffect(() => {
    if (!tourActive) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        finishTour();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [tourActive, finishTour]);

  if (gravesHidden || comicIntroOpen) {
    return null;
  }

  if (effectiveMinimized) {
    return (
      <div className={`fixed ${bottomAnchorClass} right-2.5 sm:right-5 z-40`}>
        <button
          type="button"
          onClick={() => {
            labAudio.playClick();
            setMinimized(false);
            setMobileManuallyExpanded(true);
            setBubbleClosed(false);
          }}
          data-testid="graves-restore-button"
          className="group flex items-center gap-2 px-3 py-2 min-h-[44px] rounded-sm bg-[#090D14]/94 border-2 border-[#FF5555]/75 text-[#F2F4F5] shadow-[4px_4px_0_rgba(0,0,0,0.92)] hover:border-[#54C8FF] transition-colors backdrop-blur-md"
        >
          <span className="w-2 h-2 rounded-full bg-[#FF5555] animate-pulse shrink-0" />
          <div className="text-left leading-tight">
            <div className="font-display text-[11px] font-bold tracking-wider uppercase text-[#F2F4F5]">
              {GRAVES_META.name}
            </div>
            <div className="font-mono text-[9px] text-[#54C8FF] uppercase">
              {autoCompactOnMobile ? "Observer Note" : "Restore Guide"}
            </div>
          </div>
        </button>
      </div>
    );
  }

  const showBubble = !bubbleClosed && !interruptSuppressed;
  const visibleText = reducedMotion ? fullText : fullText.slice(0, displayedChars);

  return (
    <>
      {/* Non-blocking Guided Tour Spotlight Highlight Frame */}
      {tourActive && spotlightRect && (
        <div
          aria-hidden="true"
          data-testid="graves-tour-spotlight"
          className="fixed inset-0 z-30 pointer-events-none"
        >
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.2 }}
            className={`fixed rounded-sm border-2 border-[#FF5555] ${
              isCompactViewport
                ? "shadow-[0_0_18px_rgba(255,85,85,0.4)]"
                : "shadow-[0_0_0_9999px_rgba(4,7,11,0.52),0_0_24px_rgba(255,85,85,0.45)]"
            }`}
            style={{
              top: spotlightRect.top,
              left: spotlightRect.left,
              width: spotlightRect.width,
              height: spotlightRect.height
            }}
          >
            <div className="absolute top-1.5 right-1.5 lg:-top-3 lg:left-2 lg:right-auto px-1.5 py-0.5 bg-[#FF5555] text-[#080A0D] font-mono text-[9px] font-bold uppercase tracking-widest shadow-[2px_2px_0_rgba(0,0,0,0.9)]">
              OBSERVATION FOCUS
            </div>
          </motion.div>
        </div>
      )}

      {/* Dr. Victor Graves Floating Character + Graphic-Novel Speech Bubble */}
      <aside
        aria-label="Dr. Victor Graves interactive researcher guide"
        data-testid="graves-guide-container"
        className={`fixed ${bottomAnchorClass} right-2 sm:right-4 z-40 flex flex-col sm:flex-row items-end justify-end gap-1.5 sm:gap-2 pointer-events-none max-w-[calc(100vw-1rem)]`}
      >
        <AnimatePresence mode="wait">
          {showBubble && (
            <motion.div
              key={messageUid}
              initial={reducedMotion ? false : { opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: 6, scale: 0.97 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              onClick={() => {
                if (isTyping) {
                  setDisplayedChars(fullText.length);
                }
              }}
              className="pointer-events-auto relative mb-0 sm:mb-8 w-[min(calc(100vw-1rem),316px)] sm:w-[300px] md:w-[328px]"
            >
              {/* Irregular Comic-Book Speech Bubble Frame */}
              <div
                className="relative bg-[#090D14]/94 backdrop-blur-md border-2 border-[#2D3B4B] comic-halftone p-3 sm:p-4 shadow-[5px_5px_0_rgba(0,0,0,0.92)] max-h-[42dvh] sm:max-h-none overflow-y-auto"
                style={{
                  clipPath:
                    "polygon(0% 0%, 96% 0%, 100% 10%, 100% 100%, 4% 100%, 0% 90%)"
                }}
              >
                {/* Crimson ink accent corner stripe */}
                <div className="absolute top-0 left-0 w-1.5 h-full bg-[#FF5555]" aria-hidden="true" />

                <div className="pl-2 space-y-2">
                  {/* Context / Step Kicker + Bubble Close */}
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-[9px] font-bold tracking-[0.14em] uppercase truncate ${
                        activeMessage.isFourthWall
                          ? "text-[#FF5555]"
                          : tourActive
                          ? "text-[#B5FF55]"
                          : "text-[#54C8FF]"
                      }`}
                    >
                      {activeMessage.title}
                    </span>

                    <div className="flex items-center gap-0.5 shrink-0">
                      {!tourActive && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStartTour();
                          }}
                          title="Replay guided tour"
                          aria-label="Replay guided tour"
                          className="min-w-[36px] min-h-[36px] sm:min-w-[28px] sm:min-h-[28px] inline-flex items-center justify-center rounded-sm text-[#89939D] hover:text-[#B5FF55] hover:bg-[#131A24] transition-colors"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (tourActive) {
                            finishTour();
                          } else {
                            setBubbleClosed(true);
                          }
                        }}
                        aria-label={tourActive ? "Skip introduction" : "Dismiss speech bubble"}
                        className="min-w-[36px] min-h-[36px] sm:min-w-[28px] sm:min-h-[28px] inline-flex items-center justify-center rounded-sm text-[#89939D] hover:text-[#FF5555] hover:bg-[#1A0D10] transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Typewriter Dialogue Text */}
                  <p
                    data-testid="graves-dialogue-text"
                    className="text-xs sm:text-[13px] text-[#F2F4F5] leading-relaxed font-sans min-h-[2.6rem] sm:min-h-[3.2rem]"
                  >
                    “{visibleText}
                    {isTyping && (
                      <span className="inline-block w-1.5 h-3.5 ml-0.5 bg-[#FF5555] align-middle animate-pulse" />
                    )}
                    ”
                  </p>

                  {/* Guided Tour Controls */}
                  {tourActive && (
                    <div className="pt-2 border-t border-[#1E2731] flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          finishTour();
                        }}
                        className="min-h-[40px] sm:min-h-[32px] px-1.5 font-mono text-[10px] uppercase tracking-wider text-[#89939D] hover:text-[#FF8A8A] transition-colors"
                      >
                        Skip introduction
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={tourStepIdx === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            labAudio.playClick();
                            setTourStepIdx((prev) => Math.max(0, prev - 1));
                          }}
                          className="inline-flex items-center gap-0.5 px-2.5 min-h-[40px] sm:min-h-[32px] rounded-sm border border-[#2A3644] bg-[#0E141C] text-[#C6CED6] font-mono text-[10px] uppercase hover:border-[#54C8FF] disabled:opacity-40"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                          <span>Previous</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            labAudio.playClick();
                            if (tourStepIdx >= GRAVES_TOUR_STEPS.length - 1) {
                              finishTour();
                            } else {
                              setTourStepIdx((prev) => prev + 1);
                            }
                          }}
                          className="inline-flex items-center gap-0.5 px-3 min-h-[40px] sm:min-h-[32px] rounded-sm bg-[#FF5555] text-[#080A0D] font-mono text-[10px] font-bold uppercase hover:bg-[#ff7373]"
                        >
                          <span>
                            {tourStepIdx >= GRAVES_TOUR_STEPS.length - 1 ? "Begin" : "Continue"}
                          </span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Graphic-Novel Comic Tail pointing toward Dr. Graves */}
              <svg
                aria-hidden="true"
                viewBox="0 0 24 18"
                className="hidden sm:block absolute -right-4 bottom-8 w-5 h-4 text-[#090D14] drop-shadow-[2px_2px_0_rgba(0,0,0,0.9)]"
              >
                <polygon
                  points="0,2 22,8 0,15"
                  fill="#090D14"
                  stroke="#2D3B4B"
                  strokeWidth="2"
                />
              </svg>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Illustrated Transparent Character + Compact Nameplate */}
        <div className="pointer-events-auto flex flex-col items-end shrink-0">
          <div className="relative w-24 h-[126px] sm:w-44 sm:h-[228px] md:w-56 md:h-[288px] -mb-2 sm:-mb-3">
            {/* Click character to reopen dismissed bubble cleanly */}
            <button
              type="button"
              onClick={() => {
                labAudio.playClick();
                if (bubbleClosed) {
                  setBubbleClosed(false);
                } else if (!tourActive) {
                  setInteractionCount((prev) => prev + 1);
                }
              }}
              aria-label="Interact with Dr. Victor Graves"
              className="w-full h-full focus:outline-none group"
            >
              <VictorGravesIllustration
                expression={activeMessage.expression}
                isSpeaking={showBubble && isTyping}
                pointingDirection={tourActive ? activeMessage.pointingDirection : "none"}
                showEmphasis={
                  activeMessage.isFourthWall || activeMessage.expression === "surprised"
                }
                reducedMotion={reducedMotion}
                className="w-full h-full graves-portrait-stage"
              />
            </button>
          </div>

          {/* Small Character Name & Designation Label + Minimize/Tour Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-1 rounded-sm bg-[#090D14]/92 border-2 border-[#2D3B4B] border-l-4 border-l-[#FF5555] shadow-[4px_4px_0_rgba(0,0,0,0.92)] backdrop-blur-md">
            <div className="leading-tight">
              <div className="font-display text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-[#F2F4F5]">
                {GRAVES_META.name}
              </div>
              <div className="hidden sm:block font-mono text-[9px] text-[#54C8FF] tracking-wide">
                {GRAVES_META.designation}
              </div>
            </div>

            <div className="flex items-center gap-0.5 pl-1 border-l border-[#1E2731]">
              {!tourActive && (
                <button
                  type="button"
                  onClick={handleStartTour}
                  title="Replay tutorial"
                  aria-label="Replay tutorial"
                  className="min-w-[36px] min-h-[36px] sm:min-w-[28px] sm:min-h-[28px] inline-flex items-center justify-center rounded-sm text-[#89939D] hover:text-[#B5FF55] hover:bg-[#131B24] transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  labAudio.playClick();
                  setMinimized(true);
                  setMobileManuallyExpanded(false);
                }}
                title="Minimize Dr. Victor Graves"
                aria-label="Minimize Dr. Victor Graves"
                className="min-w-[36px] min-h-[36px] sm:min-w-[28px] sm:min-h-[28px] inline-flex items-center justify-center rounded-sm text-[#89939D] hover:text-[#FF5555] hover:bg-[#1A0D10] transition-colors"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
