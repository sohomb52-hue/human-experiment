import { motion, useScroll, useTransform } from "motion/react";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  FastForward,
  Mic,
  MicOff,
  RotateCcw,
  Terminal
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { COMIC_CHAPTER_META, COMIC_PANELS } from "../data/comicStory.js";
import {
  buildPanelNarrationText,
  detectActiveWebNovelSection,
  getPreloadImageTargets,
  getTotalComicPages,
  mapPageIndexToComicState
} from "../utils/comicNavigation.js";
import { labAudio } from "../utils/sound.js";
import {
  ComicPanelArtwork,
  CoverArtwork,
  FinalReferenceArtwork
} from "./ComicPanelArtwork.jsx";
import { AudioController } from "./AudioController.jsx";

function TypewriterCaption({ text, panelKey, isTriggered, reducedMotion }) {
  const [visibleCount, setVisibleCount] = useState(reducedMotion ? text.length : 0);

  useEffect(() => {
    if (reducedMotion) {
      setVisibleCount(text.length);
      return;
    }
    if (!isTriggered) return;
    setVisibleCount(0);
    let idx = 0;
    const timer = window.setInterval(() => {
      idx += 1;
      setVisibleCount(idx);
      if (idx >= text.length) {
        window.clearInterval(timer);
      }
    }, 14);
    return () => window.clearInterval(timer);
  }, [text, panelKey, isTriggered, reducedMotion]);

  const shownCount = reducedMotion ? text.length : visibleCount;
  const completed = shownCount >= text.length;

  return (
    <span
      onClick={() => setVisibleCount(text.length)}
      title={completed ? undefined : "Click to reveal full caption"}
      className="cursor-pointer"
    >
      {text.slice(0, shownCount)}
      {!completed && isTriggered && (
        <span
          aria-hidden="true"
          className="inline-block w-[2px] h-[0.92em] bg-[#54C8FF] align-middle ml-1 animate-pulse"
        />
      )}
    </span>
  );
}

function WebNovelGutter({ label, accentTone = "cyan", scrollContainerRef, reducedMotion }) {
  const lineColor =
    accentTone === "crimson"
      ? "from-transparent via-[#FF5555]/75 to-transparent"
      : "from-transparent via-[#54C8FF]/70 to-transparent";
  const labelColor = accentTone === "crimson" ? "text-[#FF8A8A]" : "text-[#54C8FF]";

  return (
    <div
      aria-hidden="true"
      className="relative py-10 sm:py-14 px-5 flex flex-col items-center justify-center bg-[#05070A]"
    >
      <motion.div
        initial={reducedMotion ? false : { scaleY: 0, opacity: 0 }}
        whileInView={{ scaleY: 1, opacity: 1 }}
        viewport={{ root: scrollContainerRef, once: true, amount: 0.25 }}
        transition={{ duration: reducedMotion ? 0 : 0.55, ease: "easeOut" }}
        className={`w-[1px] h-14 sm:h-16 origin-top bg-gradient-to-b ${lineColor}`}
      />
      <motion.div
        initial={reducedMotion ? false : { opacity: 0, y: 8 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ root: scrollContainerRef, once: true, amount: 0.25 }}
        transition={{ duration: reducedMotion ? 0 : 0.45, delay: reducedMotion ? 0 : 0.08 }}
        className={`mt-3 font-mono text-[11px] uppercase tracking-[0.22em] text-center ${labelColor}`}
      >
        {label}
      </motion.div>
    </div>
  );
}

function WebNovelPanelSection({
  panel,
  panelIndex,
  isPassedOrActive,
  scrollContainerRef,
  registerRef,
  reducedMotion
}) {
  const sectionRef = useRef(null);
  const [hasEntered, setHasEntered] = useState(Boolean(reducedMotion));

  useEffect(() => {
    if (reducedMotion || isPassedOrActive) {
      setHasEntered(true);
    }
  }, [reducedMotion, isPassedOrActive]);

  const setCombinedRef = useCallback(
    (node) => {
      sectionRef.current = node;
      registerRef(panelIndex + 1, node);
    },
    [panelIndex, registerRef]
  );

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    container: scrollContainerRef,
    offset: ["start end", "end start"]
  });

  const artworkParallaxY = useTransform(scrollYProgress, [0, 1], [-36, 36]);
  const artworkScale = useTransform(scrollYProgress, [0, 0.5, 1], [1.07, 1.0, 1.05]);
  const panelOpacity = useTransform(scrollYProgress, [0, 0.18, 0.82, 1], [0.5, 1, 1, 0.6]);

  const isSpecialStage =
    panel.artworkType === "terminal-stream" || panel.artworkType === "eve-cliffhanger";

  const revealed = Boolean(reducedMotion || hasEntered);

  return (
    <motion.article
      ref={setCombinedRef}
      id={panel.id}
      aria-label={`Panel ${panel.number} — ${panel.title}`}
      style={reducedMotion ? undefined : { opacity: panelOpacity }}
      onViewportEnter={() => setHasEntered(true)}
      viewport={{ root: scrollContainerRef, once: true, amount: 0.12 }}
      className="relative w-full min-h-[82dvh] sm:min-h-[90dvh] flex flex-col justify-end overflow-hidden bg-[#05070A]"
    >
      {/* Full-Bleed Scroll-Parallax Artwork Layer */}
      <motion.div
        className="absolute inset-0 will-change-transform"
        style={
          reducedMotion || isSpecialStage
            ? undefined
            : { y: artworkParallaxY, scale: artworkScale }
        }
      >
        <ComicPanelArtwork panel={panel} reducedMotion={reducedMotion} />
      </motion.div>

      {/* Top & Bottom Soft Void Melts (seamless web-novel vertical flow) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#05070A] via-[#05070A]/65 to-transparent z-10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#05070A] via-[#05070A]/70 to-transparent z-10"
      />

      {/* Scroll-Revealed Story Content */}
      {(panel.caption ||
        panel.narration ||
        (panel.dialogue && panel.dialogue.length > 0)) && (
        <div className="relative z-20 w-full bg-gradient-to-t from-[#05070A] via-[#05070A]/92 to-transparent pt-24 sm:pt-28 pb-16 sm:pb-16 px-4 sm:px-10">
          <div className="max-w-4xl mx-auto space-y-2.5 sm:space-y-3">
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, x: -12 }}
              animate={revealed ? { opacity: 1, x: 0 } : { opacity: 0, x: -12 }}
              transition={{ duration: reducedMotion ? 0 : 0.35, ease: "easeOut" }}
              className="font-mono text-[11px] uppercase tracking-[0.18em] sm:tracking-[0.2em] text-[#54C8FF]"
            >
              Record {panel.number} · {panel.title}
            </motion.div>

            {panel.caption && (
              <motion.h2
                initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                animate={revealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
                transition={{ duration: reducedMotion ? 0 : 0.4, ease: "easeOut" }}
                className="font-display text-xl sm:text-3xl md:text-4xl font-bold text-[#F2F4F5] tracking-tight text-balance"
              >
                <TypewriterCaption
                  text={panel.caption}
                  panelKey={panel.id}
                  isTriggered={revealed}
                  reducedMotion={reducedMotion}
                />
              </motion.h2>
            )}

            {panel.narration && (
              <motion.p
                initial={reducedMotion ? false : { opacity: 0, y: 16 }}
                animate={revealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
                transition={{ duration: reducedMotion ? 0 : 0.45, delay: reducedMotion ? 0 : 0.08 }}
                className="text-sm sm:text-lg text-[#D6DEE6] leading-relaxed max-w-3xl"
              >
                {panel.narration}
              </motion.p>
            )}

            {panel.dialogue && panel.dialogue.length > 0 && (
              <div className="pt-2 flex flex-wrap gap-2.5 sm:gap-3">
                {panel.dialogue.map((line, dIdx) => (
                  <motion.div
                    key={`${panel.id}-dlg-${dIdx}`}
                    initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                    animate={revealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
                    transition={{
                      duration: reducedMotion ? 0 : 0.34,
                      delay: reducedMotion ? 0 : 0.14 + dIdx * 0.12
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
        </div>
      )}
    </motion.article>
  );
}

export function SubjectZeroComic({
  soundEnabled,
  reducedMotion,
  onToggleSound,
  onSkipToObservationRoom,
  onEnterExperiment
}) {
  const totalPages = getTotalComicPages(COMIC_PANELS.length);
  const scrollContainerRef = useRef(null);
  const sectionRefs = useRef([]);
  const scrollRafRef = useRef(0);
  const enterTimerRef = useRef(null);
  const lastCuePageRef = useRef(0);

  const [activePageIndex, setActivePageIndex] = useState(0);
  const [readProgress, setReadProgress] = useState(0);
  const [voiceNarration, setVoiceNarration] = useState(false);
  const [enteringApp, setEnteringApp] = useState(false);
  const [endingEntered, setEndingEntered] = useState(Boolean(reducedMotion));

  const registerSectionRef = useCallback((idx, node) => {
    sectionRefs.current[idx] = node;
  }, []);

  const comicState = useMemo(
    () => mapPageIndexToComicState(activePageIndex, COMIC_PANELS.length),
    [activePageIndex]
  );
  const currentPanel = COMIC_PANELS[comicState.panelIndex] ?? COMIC_PANELS[0];

  const voiceSupported =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance === "function";

  const playCueForPage = useCallback(
    (pageIndex) => {
      if (pageIndex <= 0) return;
      if (pageIndex >= totalPages - 1) {
        labAudio.playMonitorPowerOn();
        return;
      }
      const panel = COMIC_PANELS[pageIndex - 1];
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
    },
    [totalPages]
  );

  const syncFromScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const viewportHeight = el.clientHeight || window.innerHeight || 900;
    const maxScroll = Math.max(1, el.scrollHeight - viewportHeight);
    const nextProgress = Math.max(0, Math.min(1, el.scrollTop / maxScroll));
    setReadProgress(nextProgress);

    const containerRect = el.getBoundingClientRect();
    const offsets = [];
    for (let i = 0; i < totalPages; i += 1) {
      const node = sectionRefs.current[i];
      if (node) {
        const rect = node.getBoundingClientRect();
        offsets.push({
          index: i,
          top: rect.top - containerRect.top + el.scrollTop,
          height: rect.height
        });
      }
    }
    const nextIdx = detectActiveWebNovelSection(
      offsets,
      el.scrollTop,
      viewportHeight,
      el.scrollHeight
    );
    setActivePageIndex(nextIdx);
    if (nextIdx >= totalPages - 1 || nextProgress >= 0.9) {
      setEndingEntered(true);
    }

    if (nextIdx !== lastCuePageRef.current) {
      lastCuePageRef.current = nextIdx;
      playCueForPage(nextIdx);
    }
  }, [playCueForPage, totalPages]);

  const handleScroll = useCallback(() => {
    if (scrollRafRef.current) return;
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = 0;
      syncFromScroll();
    });
  }, [syncFromScroll]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.focus({ preventScroll: true });
    }
    syncFromScroll();
    const handleResize = () => syncFromScroll();
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      if (scrollRafRef.current) {
        window.cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, [syncFromScroll]);

  const scrollToSection = useCallback(
    (pageIndex) => {
      const clamped = Math.max(0, Math.min(totalPages - 1, pageIndex));
      const targetNode = sectionRefs.current[clamped];
      const container = scrollContainerRef.current;
      if (!container) return;
      if (clamped === 0) {
        container.scrollTo({
          top: 0,
          behavior: reducedMotion ? "auto" : "smooth"
        });
        return;
      }
      if (targetNode) {
        targetNode.scrollIntoView({
          behavior: reducedMotion ? "auto" : "smooth",
          block: "start"
        });
      }
    },
    [reducedMotion, totalPages]
  );

  // Preload upcoming panel image cleanly as user reads down the web novel
  useEffect(() => {
    const idx =
      comicState.phase === "cover"
        ? -1
        : comicState.phase === "panel"
          ? comicState.panelIndex
          : COMIC_PANELS.length;
    const targets = getPreloadImageTargets(COMIC_PANELS, idx);
    targets.forEach((src) => {
      const img = new window.Image();
      img.src = src;
    });
  }, [comicState.phase, comicState.panelIndex]);

  // Synchronize Web Speech narration to active web-novel chapter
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
      if (enterTimerRef.current) window.clearTimeout(enterTimerRef.current);
    };
  }, []);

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
    scrollToSection(0);
  }, [scrollToSection]);

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      if (e.key === "Escape") {
        e.preventDefault();
        handleSkip();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSkip]);

  const pageLabels = useMemo(
    () => [
      { index: 0, short: "COVER", title: "Cover Dossier" },
      ...COMIC_PANELS.map((p, idx) => ({
        index: idx + 1,
        short: p.number,
        title: `Panel ${p.number}: ${p.title}`
      })),
      { index: totalPages - 1, short: "END", title: "Observation Room" }
    ],
    [totalPages]
  );

  // Scroll-linked parallax for the Cover hero
  const coverRef = useRef(null);
  const { scrollYProgress: coverProgress } = useScroll({
    target: coverRef,
    container: scrollContainerRef,
    offset: ["start start", "end start"]
  });
  const coverArtworkY = useTransform(coverProgress, [0, 1], [0, 90]);
  const coverContentOpacity = useTransform(coverProgress, [0, 0.75], [1, 0.15]);

  return (
    <motion.div
      animate={{ opacity: enteringApp ? 0 : 1, scale: enteringApp ? 1.02 : 1 }}
      transition={{ duration: reducedMotion ? 0 : 0.34, ease: "easeInOut" }}
      className="fixed inset-0 z-30 h-[100dvh] w-screen overflow-hidden bg-[#05070A] text-[#F2F4F5] select-none"
    >
      {/* Continuous Top Reading Progress Bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 right-0 z-50 h-[2px] bg-[#1E2731]/65"
      >
        <div
          className="h-full bg-gradient-to-r from-[#54C8FF] via-[#B5FF55] to-[#FF5555] transition-[width] duration-75"
          style={{ width: `${Math.round(readProgress * 1000) / 10}%` }}
        />
      </div>

      {/* Fixed Minimal Floating Header */}
      <header className="fixed inset-x-0 top-0 z-40 pt-[env(safe-area-inset-top)] bg-gradient-to-b from-[#05070A] via-[#05070A]/88 to-transparent">
        <div className="max-w-7xl mx-auto px-3 sm:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
          <div className="min-w-0 font-mono text-xs text-[#D6DEE6] truncate">
            {comicState.phase === "cover" && (
              <>
                <span className="font-display font-bold text-xs min-[380px]:text-sm sm:text-base text-[#F2F4F5] tracking-tight">
                  The Human Experiment
                </span>
                <span className="hidden sm:inline text-[#89939D]">
                  {" · "}Subject Zero{" · "}Chapter 01
                </span>
              </>
            )}
            {comicState.phase === "panel" && (
              <span className="tabular-nums text-[11px] sm:text-xs">
                <span className="text-[#54C8FF]">Panel {currentPanel.number} of 09</span>
                <span className="hidden sm:inline text-[#C6CED6]">
                  {" · "}
                  {currentPanel.title}
                </span>
              </span>
            )}
            {comicState.phase === "ending" && (
              <span className="text-[11px] sm:text-xs">
                <span className="text-[#FF5555]">Subject Zero</span>
                <span className="hidden sm:inline text-[#89939D]">
                  {" · "}Chapter 01 Complete
                </span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {voiceSupported && (
              <button
                type="button"
                onClick={() => setVoiceNarration((prev) => !prev)}
                aria-pressed={voiceNarration}
                aria-label={voiceNarration ? "Disable voice narration" : "Enable voice narration"}
                className={`inline-flex items-center justify-center gap-1.5 px-2.5 min-h-[40px] rounded-lg border font-mono text-xs transition-colors whitespace-nowrap shrink-0 backdrop-blur-sm ${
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
                <span className="hidden sm:inline">
                  {voiceNarration ? "Voice On" : "Voice Off"}
                </span>
              </button>
            )}

            <AudioController
              soundEnabled={soundEnabled}
              onToggleSound={onToggleSound}
              variant="theater"
            />

            <button
              type="button"
              onClick={handleSkip}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 min-h-[40px] rounded-lg border border-[#1E2731] bg-[#05070A]/70 hover:border-[#54C8FF]/55 text-[11px] sm:text-xs font-mono text-[#D6DEE6] hover:text-[#F2F4F5] transition-colors whitespace-nowrap shrink-0 backdrop-blur-sm"
            >
              <span>Skip Intro</span>
              <FastForward className="w-3.5 h-3.5 text-[#54C8FF]" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Beat Scrubber */}
      <div
        aria-label="Comic beat quick controls"
        className="sm:hidden fixed bottom-[calc(0.65rem+env(safe-area-inset-bottom))] right-3 z-40 flex items-center gap-1 rounded-lg bg-[#05070A]/88 border border-[#1E2731] px-1.5 py-1 shadow-lg"
      >
        <button
          type="button"
          disabled={activePageIndex <= 0}
          onClick={() => scrollToSection(activePageIndex - 1)}
          aria-label="Previous chapter section"
          className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-md text-[#C6CED6] hover:text-[#54C8FF] disabled:opacity-35"
        >
          <ChevronUp className="w-4 h-4" />
        </button>
        <span className="font-mono text-[10px] text-[#54C8FF] tabular-nums px-1">
          {String(activePageIndex + 1).padStart(2, "0")}/{String(totalPages).padStart(2, "0")}
        </span>
        <button
          type="button"
          disabled={activePageIndex >= totalPages - 1}
          onClick={() => scrollToSection(activePageIndex + 1)}
          aria-label="Next chapter section"
          className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-md text-[#C6CED6] hover:text-[#B5FF55] disabled:opacity-35"
        >
          <ChevronDown className="w-4 h-4" />
        </button>
      </div>

      {/* Right-Edge Vertical Web-Novel Chapter Spine */}
      <nav
        aria-label="Web novel chapter index"
        className="hidden sm:flex flex-col items-end gap-1.5 fixed right-4 top-1/2 -translate-y-1/2 z-40"
      >
        {pageLabels.map((item) => {
          const active = activePageIndex === item.index;
          const passed = activePageIndex > item.index;
          return (
            <button
              key={`spine-${item.index}`}
              type="button"
              onClick={() => scrollToSection(item.index)}
              aria-label={`Jump to ${item.title}`}
              aria-current={active ? "step" : undefined}
              className="group flex items-center gap-2 py-0.5 focus:outline-none"
            >
              <span
                className={`font-mono text-[10px] tracking-wider transition-opacity ${
                  active
                    ? "opacity-100 text-[#B5FF55]"
                    : "opacity-0 group-hover:opacity-100 text-[#C6CED6]"
                }`}
              >
                {item.short}
              </span>
              <span
                className={`block rounded-full transition-all ${
                  active
                    ? "w-6 h-1.5 bg-[#B5FF55] shadow-[0_0_10px_rgba(181,255,85,0.65)]"
                    : passed
                      ? "w-3 h-1 bg-[#54C8FF]/70 group-hover:w-4"
                      : "w-2.5 h-1 bg-[#F2F4F5]/25 group-hover:w-4 group-hover:bg-[#F2F4F5]/60"
                }`}
              />
            </button>
          );
        })}
      </nav>

      {/* Single Continuous Vertical Web-Novel Scroll Container */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        tabIndex={0}
        aria-label="Subject Zero continuous web novel"
        data-lenis-prevent
        data-lenis-prevent-wheel
        data-lenis-prevent-touch
        className="relative h-full w-full overflow-y-auto overflow-x-hidden focus:outline-none"
      >
        {/* SECTION 0: FULL-SCREEN COVER PROLOGUE */}
        <section
          ref={(node) => {
            coverRef.current = node;
            registerSectionRef(0, node);
          }}
          aria-label="Prologue Cover — Subject Zero"
          className="relative w-full min-h-[100dvh] flex flex-col justify-end sm:justify-center overflow-hidden bg-[#05070A]"
        >
          <motion.div
            className="absolute inset-0 will-change-transform"
            style={reducedMotion ? undefined : { y: coverArtworkY }}
          >
            <CoverArtwork
              imageSrc={COMIC_CHAPTER_META.coverImageSrc}
              imageAlt={COMIC_CHAPTER_META.coverImageAlt}
              reducedMotion={reducedMotion}
            />
          </motion.div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#05070A]/92 via-[#05070A]/55 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#05070A] via-transparent to-transparent"
          />

          <motion.div
            style={reducedMotion ? undefined : { opacity: coverContentOpacity }}
            className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-10 pb-[calc(5.25rem+env(safe-area-inset-bottom))] sm:pb-16 pt-20 sm:pt-24"
          >
            <div className="max-w-xl space-y-4 sm:space-y-5">
              <div className="font-mono text-[11px] sm:text-xs text-[#FF5555] tracking-[0.14em] uppercase">
                Subject Zero · Chapter 01 · The Beginning of the Observation
              </div>

              <h1
                className="font-display font-bold tracking-tight text-[#F2F4F5] leading-[1.04] text-balance"
                style={{ fontSize: "clamp(2rem, 5.2vw, 4.4rem)" }}
              >
                Every choice leaves a trace.
              </h1>

              <p className="text-sm sm:text-base text-[#D6DEE6] leading-relaxed">
                Scroll through the recovered Facility V-9 dossier—a continuous interactive
                chronicle detailing how E.V.E. was built and why the observation room is waiting
                for you.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <motion.button
                  type="button"
                  whileHover={reducedMotion ? undefined : { scale: 1.02 }}
                  whileTap={reducedMotion ? undefined : { scale: 0.98 }}
                  onClick={() => scrollToSection(1)}
                  className="inline-flex items-center justify-center gap-2.5 px-6 min-h-[48px] rounded-lg bg-[#B5FF55] text-[#081200] text-sm font-semibold hover:bg-[#c8ff7c] transition-colors shadow-[0_0_28px_rgba(181,255,85,0.28)] whitespace-nowrap shrink-0"
                >
                  <span>Begin Reading Chapter 01</span>
                  <ChevronDown className="w-4 h-4" />
                </motion.button>

                <button
                  type="button"
                  onClick={handleSkip}
                  className="inline-flex items-center justify-center gap-2 px-5 min-h-[48px] rounded-lg bg-[#05070A]/65 border border-[#F2F4F5]/20 hover:border-[#54C8FF]/60 text-sm font-medium text-[#F2F4F5] transition-colors whitespace-nowrap shrink-0 backdrop-blur-sm"
                >
                  <span>Skip to Observation Room</span>
                </button>
              </div>
            </div>
          </motion.div>

          <div
            aria-hidden="true"
            className="pointer-events-none hidden sm:flex absolute bottom-5 inset-x-0 z-20 flex-col items-center gap-1.5 text-[#D6DEE6]"
            style={{ opacity: Math.max(0, 1 - readProgress * 14) }}
          >
            <span className="font-mono text-[10px] tracking-[0.22em] uppercase text-[#54C8FF]">
              Scroll to Read
            </span>
            <motion.div
              animate={reducedMotion ? undefined : { y: [0, 6, 0] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
              className="w-5 h-8 rounded-full border border-[#54C8FF]/55 flex items-start justify-center pt-1.5"
            >
              <span className="w-1 h-1.5 rounded-full bg-[#B5FF55]" />
            </motion.div>
          </div>
        </section>

        {/* SECTIONS 1–9: CONTINUOUS VERTICAL WEB-NOVEL CHAPTERS */}
        {COMIC_PANELS.map((panel, idx) => (
          <div key={panel.id}>
            <WebNovelGutter
              label={`Chapter 01 · Beat ${panel.number} — ${panel.title}`}
              accentTone={panel.accentTone}
              scrollContainerRef={scrollContainerRef}
              reducedMotion={reducedMotion}
            />
            <WebNovelPanelSection
              panel={panel}
              panelIndex={idx}
              isPassedOrActive={activePageIndex >= idx + 1}
              scrollContainerRef={scrollContainerRef}
              registerRef={registerSectionRef}
              reducedMotion={reducedMotion}
            />
          </div>
        ))}

        {/* FINAL NARRATIVE BREATH BEFORE PORTAL */}
        <WebNovelGutter
          label="End of Chapter 01 · Observation Room Active"
          accentTone="crimson"
          scrollContainerRef={scrollContainerRef}
          reducedMotion={reducedMotion}
        />

        {/* SECTION 10: FINAL INTERACTIVE REFERENCE SCENE */}
        <section
          ref={(node) => registerSectionRef(totalPages - 1, node)}
          aria-label="Chapter 01 Complete — Enter The Experiment"
          className="relative w-full min-h-[100dvh] flex flex-col justify-end overflow-hidden bg-[#05070A]"
        >
          <div className="absolute inset-0">
            <FinalReferenceArtwork
              imageSrc={COMIC_CHAPTER_META.finalReferenceImageSrc}
              imageAlt={COMIC_CHAPTER_META.finalReferenceImageAlt}
              reducedMotion={reducedMotion}
            />
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#05070A] via-[#05070A]/65 to-transparent z-10"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#05070A] via-[#05070A]/50 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 w-full md:w-[58%] h-[54%] bg-gradient-to-tr from-[#05070A] via-[#05070A]/95 to-transparent"
          />

          <motion.div
            initial={reducedMotion ? false : { opacity: 0.92, y: 16 }}
            animate={
              reducedMotion || endingEntered || activePageIndex >= totalPages - 1
                ? { opacity: 1, y: 0 }
                : { opacity: 0.92, y: 16 }
            }
            onViewportEnter={() => setEndingEntered(true)}
            viewport={{ root: scrollContainerRef, once: true, amount: 0.12 }}
            transition={{ duration: reducedMotion ? 0 : 0.45, ease: "easeOut" }}
            className="relative z-20 w-full max-w-7xl mx-auto px-4 sm:px-10 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:pb-16 pt-28 sm:pt-32"
          >
            <div className="max-w-xl space-y-4">
              <div className="space-y-1">
                <div className="font-mono text-[11px] sm:text-xs text-[#FF5555] tracking-[0.14em] uppercase">
                  Observation System Online · Subject Zero
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F2F4F5] tracking-tight">
                  The records are ready. The subject is you.
                </h2>
              </div>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">
                <motion.button
                  type="button"
                  whileHover={reducedMotion ? undefined : { scale: 1.03 }}
                  whileTap={reducedMotion ? undefined : { scale: 0.98 }}
                  onClick={handleEnterApp}
                  className="inline-flex items-center justify-center gap-2.5 px-6 min-h-[48px] rounded-lg bg-[#D92B2B] hover:bg-[#EF3B3B] border border-[#FF7070]/50 text-[#FFFFFF] text-sm font-bold tracking-wide transition-colors shadow-[0_0_32px_rgba(217,43,43,0.42)] whitespace-nowrap shrink-0"
                >
                  <span>ENTER THE EXPERIMENT</span>
                  <ArrowRight className="w-4 h-4" />
                </motion.button>

                <button
                  type="button"
                  onClick={handleSkip}
                  className="inline-flex items-center justify-center gap-2 px-5 min-h-[48px] rounded-lg bg-[#05070A]/75 border border-[#F2F4F5]/22 hover:border-[#54C8FF]/60 text-sm font-medium text-[#F2F4F5] transition-colors whitespace-nowrap shrink-0 backdrop-blur-sm"
                >
                  <span>Inspect Observation Room</span>
                </button>

                <button
                  type="button"
                  onClick={handleReplay}
                  className="inline-flex items-center justify-center sm:justify-start gap-1.5 px-3 min-h-[44px] text-xs font-mono text-[#C6CED6] hover:text-[#54C8FF] transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Replay Chapter 01</span>
                </button>
              </div>
            </div>
          </motion.div>
        </section>
      </div>
    </motion.div>
  );
}
