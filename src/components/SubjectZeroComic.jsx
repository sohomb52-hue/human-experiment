import { motion } from "motion/react";
import {
  ArrowRight,
  ChevronDown,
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
  computeComicScrollState,
  getComicPageTransform,
  getPageScrollTargetTop,
  getPreloadImageTargets,
  getTotalComicPages
} from "../utils/comicNavigation.js";
import { labAudio } from "../utils/sound.js";
import {
  ComicPanelArtwork,
  CoverArtwork,
  FinalReferenceArtwork
} from "./ComicPanelArtwork.jsx";
import { MinimalAudioControl } from "./MinimalAudioControl.jsx";

function TypewriterCaption({ text, panelKey, isActive, reducedMotion }) {
  const [visibleCount, setVisibleCount] = useState(reducedMotion ? text.length : 0);

  useEffect(() => {
    if (reducedMotion) {
      setVisibleCount(text.length);
      return;
    }
    if (!isActive) return;
    setVisibleCount(0);
    let idx = 0;
    const timer = window.setInterval(() => {
      idx += 1;
      setVisibleCount(idx);
      if (idx >= text.length) {
        window.clearInterval(timer);
      }
    }, 20);
    return () => window.clearInterval(timer);
  }, [text, panelKey, isActive, reducedMotion]);

  const shownCount = reducedMotion ? text.length : visibleCount;
  const completed = shownCount >= text.length;

  return (
    <span
      onClick={() => setVisibleCount(text.length)}
      title={completed ? undefined : "Click to reveal full caption"}
      className="cursor-pointer"
    >
      {text.slice(0, shownCount)}
      {!completed && isActive && (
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
  const totalPages = getTotalComicPages(COMIC_PANELS.length);
  const scrollContainerRef = useRef(null);
  const scrollRafRef = useRef(0);
  const enterTimerRef = useRef(null);
  const lastCuePageRef = useRef(0);

  const [scrollState, setScrollState] = useState(() =>
    computeComicScrollState(0, 900, COMIC_PANELS.length)
  );
  const [voiceNarration, setVoiceNarration] = useState(false);
  const [enteringApp, setEnteringApp] = useState(false);

  const currentPanel = COMIC_PANELS[scrollState.panelIndex] ?? COMIC_PANELS[0];
  const voiceSupported =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance === "function";

  const playCueForPage = useCallback((pageIndex) => {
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
  }, [totalPages]);

  const syncFromScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const viewportHeight = el.clientHeight || window.innerHeight || 900;
    const next = computeComicScrollState(el.scrollTop, viewportHeight, COMIC_PANELS.length);
    setScrollState(next);

    if (next.nearestPageIndex !== lastCuePageRef.current) {
      lastCuePageRef.current = next.nearestPageIndex;
      playCueForPage(next.nearestPageIndex);
    }
  }, [playCueForPage]);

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
    const handleResize = () => syncFromScroll();
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      if (scrollRafRef.current) {
        window.cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, [syncFromScroll]);

  const scrollToPage = useCallback(
    (pageIndex, { instant = false } = {}) => {
      const el = scrollContainerRef.current;
      if (!el) return;
      const viewportHeight = el.clientHeight || window.innerHeight || 900;
      const top = getPageScrollTargetTop(pageIndex, viewportHeight, COMIC_PANELS.length);
      el.scrollTo({
        top,
        behavior: instant || reducedMotion ? "auto" : "smooth"
      });
    },
    [reducedMotion]
  );

  // Preload upcoming panel image cleanly while reading
  useEffect(() => {
    const idx =
      scrollState.phase === "cover"
        ? -1
        : scrollState.phase === "panel"
          ? scrollState.panelIndex
          : COMIC_PANELS.length;
    const targets = getPreloadImageTargets(COMIC_PANELS, idx);
    targets.forEach((src) => {
      const img = new window.Image();
      img.src = src;
    });
  }, [scrollState.phase, scrollState.panelIndex]);

  // Synchronize Web Speech narration when active on a panel
  useEffect(() => {
    if (!voiceNarration || scrollState.phase !== "panel") {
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
  }, [voiceNarration, scrollState.phase, currentPanel]);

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
    scrollToPage(0);
  }, [scrollToPage]);

  // Keyboard support complements natural wheel/touch scrolling
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea") return;

      if (e.key === "Escape") {
        e.preventDefault();
        handleSkip();
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault();
        if (scrollState.nearestPageIndex < totalPages - 1) {
          scrollToPage(scrollState.nearestPageIndex + 1);
        } else {
          handleEnterApp();
        }
        return;
      }
      if (e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        if (scrollState.nearestPageIndex > 0) {
          scrollToPage(scrollState.nearestPageIndex - 1);
        }
        return;
      }
      if (e.key === "Enter" && tag !== "button" && tag !== "a") {
        e.preventDefault();
        if (scrollState.phase === "ending") {
          handleEnterApp();
        } else {
          scrollToPage(scrollState.nearestPageIndex + 1);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    handleEnterApp,
    handleSkip,
    scrollState.nearestPageIndex,
    scrollState.phase,
    scrollToPage,
    totalPages
  ]);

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

  const coverTransform = getComicPageTransform(0, scrollState.rawProgress, reducedMotion);
  const endingTransform = getComicPageTransform(
    totalPages - 1,
    scrollState.rawProgress,
    reducedMotion
  );

  return (
    <motion.div
      animate={{ opacity: enteringApp ? 0 : 1, scale: enteringApp ? 1.02 : 1 }}
      transition={{ duration: reducedMotion ? 0 : 0.34, ease: "easeInOut" }}
      className="fixed inset-0 z-30 h-[100dvh] w-screen overflow-hidden bg-[#05070A] text-[#F2F4F5] select-none"
    >
      {/* Dedicated Scroll Runway (data-lenis-prevent ensures native wheel/touch scrolling works directly) */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        tabIndex={0}
        aria-label="Subject Zero interactive scroll comic"
        data-lenis-prevent
        data-lenis-prevent-wheel
        data-lenis-prevent-touch
        className="h-full w-full overflow-y-auto overflow-x-hidden snap-y snap-proximity focus:outline-none"
      >
        <div className="relative w-full" style={{ height: `${totalPages * 100}dvh` }}>
          {/* Snap Anchors for each graphic-novel page */}
          {Array.from({ length: totalPages }, (_, idx) => (
            <div
              key={`comic-snap-${idx}`}
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 h-[100dvh] snap-start"
              style={{ top: `${idx * 100}dvh` }}
            />
          ))}

          {/* Sticky Full-Screen Graphic Novel Stage */}
          <div
            className="sticky top-0 h-[100dvh] w-full overflow-hidden"
            style={{ perspective: "1400px" }}
          >
            {/* Top Floating Header */}
            <header
              className={`absolute inset-x-0 top-0 z-40 bg-gradient-to-b ${
                scrollState.phase === "ending"
                  ? "from-[#05070A] via-[#05070A]/88 to-transparent"
                  : "from-[#05070A]/90 via-[#05070A]/50 to-transparent"
              }`}
            >
              <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
                <div className="min-w-0 font-mono text-xs text-[#D6DEE6] truncate">
                  {scrollState.phase === "cover" && (
                    <>
                      <span className="font-display font-bold text-sm sm:text-base text-[#F2F4F5] tracking-tight">
                        The Human Experiment
                      </span>
                      <span className="hidden sm:inline text-[#89939D]">
                        {" · "}Subject Zero{" · "}Chapter 01
                      </span>
                    </>
                  )}
                  {scrollState.phase === "panel" && (
                    <span className="tabular-nums">
                      <span className="text-[#54C8FF]">Panel {currentPanel.number} of 09</span>
                      <span className="hidden sm:inline text-[#C6CED6]">
                        {" · "}
                        {currentPanel.title}
                      </span>
                    </span>
                  )}
                  {scrollState.phase === "ending" && (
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
                      <span className="hidden sm:inline">
                        {voiceNarration ? "Voice On" : "Voice Off"}
                      </span>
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

            {/* Continuous Scroll Progress Bar */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 right-0 z-50 h-[2px] bg-[#1E2731]/60"
            >
              <div
                className="h-full bg-gradient-to-r from-[#54C8FF] via-[#B5FF55] to-[#FF5555] transition-[width] duration-75"
                style={{ width: `${Math.round(scrollState.normalizedProgress * 1000) / 10}%` }}
              />
            </div>

            {/* Right-Edge Vertical Graphic Novel Spine Rail */}
            <nav
              aria-label="Comic chapter pages"
              className="hidden sm:flex flex-col items-end gap-1.5 fixed right-4 top-1/2 -translate-y-1/2 z-40"
            >
              {pageLabels.map((item) => {
                const active = scrollState.nearestPageIndex === item.index;
                const passed = scrollState.nearestPageIndex > item.index;
                return (
                  <button
                    key={`spine-${item.index}`}
                    type="button"
                    onClick={() => scrollToPage(item.index)}
                    aria-label={`Scroll to ${item.title}`}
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

            {/* PAGE 0: FULL-SCREEN GENERATED COMIC COVER */}
            {coverTransform.visible && (
              <section
                aria-label="Comic Cover — Subject Zero"
                className="absolute inset-0 w-full h-full will-change-transform bg-[#05070A]"
                style={{
                  zIndex: coverTransform.zIndex,
                  opacity: coverTransform.opacity,
                  transform: `translate3d(0, ${coverTransform.yPercent}%, 0)`
                }}
              >
                <div
                  className="relative w-full h-full will-change-transform"
                  style={{
                    transformOrigin: "50% 20%",
                    transform: `scale(${coverTransform.scale}) rotateX(${coverTransform.rotateXDeg}deg)`
                  }}
                >
                <div
                  className="absolute inset-0 will-change-transform"
                  style={{
                    transform: `translate3d(0, ${coverTransform.artworkOffsetYPercent}%, 0) scale(1.05)`
                  }}
                >
                  <CoverArtwork
                    imageSrc={COMIC_CHAPTER_META.coverImageSrc}
                    imageAlt={COMIC_CHAPTER_META.coverImageAlt}
                    reducedMotion={reducedMotion}
                  />
                </div>

                {/* Atmospheric Scrims */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#05070A]/92 via-[#05070A]/55 to-transparent"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#05070A]/90 via-transparent to-transparent"
                />
                {coverTransform.scrimOpacity > 0 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[#05070A]"
                    style={{ opacity: coverTransform.scrimOpacity }}
                  />
                )}

                <div className="relative z-10 h-full max-w-7xl mx-auto px-5 sm:px-10 pb-12 sm:pb-16 pt-20 flex flex-col justify-end sm:justify-center">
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
                      Before entering the interrogation chamber, scroll through the recovered
                      Facility V-9 dossier detailing how E.V.E. was built—and why the observation
                      room is waiting for you.
                    </p>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                      <motion.button
                        type="button"
                        whileHover={reducedMotion ? undefined : { scale: 1.02 }}
                        whileTap={reducedMotion ? undefined : { scale: 0.98 }}
                        onClick={() => scrollToPage(1)}
                        className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-lg bg-[#B5FF55] text-[#081200] text-sm font-semibold hover:bg-[#c8ff7c] transition-colors shadow-[0_0_28px_rgba(181,255,85,0.28)] whitespace-nowrap shrink-0"
                      >
                        <span>Scroll Down to Read Dossier</span>
                        <ChevronDown className="w-4 h-4" />
                      </motion.button>

                      <button
                        type="button"
                        onClick={handleSkip}
                        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#05070A]/65 border border-[#F2F4F5]/20 hover:border-[#54C8FF]/60 text-sm font-medium text-[#F2F4F5] transition-colors whitespace-nowrap shrink-0 backdrop-blur-sm"
                      >
                        <span>Skip to Observation Room</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Animated Scroll Prompt Indicator */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-5 inset-x-0 z-20 flex flex-col items-center gap-1.5 text-[#D6DEE6]"
                  style={{
                    opacity: Math.max(0, 1 - scrollState.rawProgress * 3.5)
                  }}
                >
                  <span className="font-mono text-[10px] tracking-[0.22em] uppercase text-[#54C8FF]">
                    Scroll to Turn Page
                  </span>
                  <motion.div
                    animate={reducedMotion ? undefined : { y: [0, 6, 0] }}
                    transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                    className="w-5 h-8 rounded-full border border-[#54C8FF]/55 flex items-start justify-center pt-1.5"
                  >
                    <span className="w-1 h-1.5 rounded-full bg-[#B5FF55]" />
                  </motion.div>
                </div>
                </div>
              </section>
            )}

            {/* PAGES 1–9: FULL-SCREEN SCROLL-ANIMATED COMIC PANELS */}
            {COMIC_PANELS.map((panel, idx) => {
              const pageIdx = idx + 1;
              const transform = getComicPageTransform(
                pageIdx,
                scrollState.rawProgress,
                reducedMotion
              );
              if (!transform.visible) return null;

              const isIncomingEdge = transform.zIndex === 20 && transform.yPercent > 0.25;
              const isActivePanel = scrollState.nearestPageIndex === pageIdx;

              return (
                <article
                  key={panel.id}
                  aria-label={`Panel ${panel.number} — ${panel.title}`}
                  className={`absolute inset-0 w-full h-full will-change-transform bg-[#05070A] ${
                    isIncomingEdge
                      ? "border-t-2 border-[#54C8FF]/45 shadow-[0_-26px_64px_rgba(0,0,0,0.94)]"
                      : ""
                  }`}
                  style={{
                    zIndex: transform.zIndex,
                    opacity: transform.opacity,
                    transform: `translate3d(0, ${transform.yPercent}%, 0)`
                  }}
                >
                  <div
                    className="relative w-full h-full will-change-transform"
                    style={{
                      transformOrigin: "50% 20%",
                      transform: `scale(${transform.scale}) rotateX(${transform.rotateXDeg}deg)`
                    }}
                  >
                  {/* Full-Bleed Artwork Layer with Scroll Parallax */}
                  <div
                    className="absolute inset-0 will-change-transform"
                    style={{
                      transform: `translate3d(0, ${transform.artworkOffsetYPercent}%, 0) scale(1.06)`
                    }}
                  >
                    <ComicPanelArtwork panel={panel} reducedMotion={reducedMotion} />
                  </div>

                  {transform.scrimOpacity > 0 && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-[#05070A] z-10"
                      style={{ opacity: transform.scrimOpacity }}
                    />
                  )}

                  {/* Bottom Measured Contrast Overlay + Scroll Cue */}
                  <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-[#05070A] via-[#05070A]/86 to-transparent pt-20 pb-5 sm:pb-7 px-4 sm:px-8">
                    <div className="max-w-5xl mx-auto space-y-4">
                      {(panel.caption ||
                        panel.narration ||
                        (panel.dialogue && panel.dialogue.length > 0)) && (
                        <div className="space-y-2.5 max-w-3xl">
                          {panel.caption && (
                            <h2 className="font-display text-xl sm:text-3xl font-bold text-[#F2F4F5] tracking-tight text-balance">
                              <TypewriterCaption
                                text={panel.caption}
                                panelKey={panel.id}
                                isActive={isActivePanel}
                                reducedMotion={reducedMotion}
                              />
                            </h2>
                          )}

                          {panel.narration && (
                            <p className="text-sm sm:text-base text-[#D6DEE6] leading-relaxed">
                              {panel.narration}
                            </p>
                          )}

                          {panel.dialogue && panel.dialogue.length > 0 && (
                            <div className="pt-1 flex flex-wrap gap-3">
                              {panel.dialogue.map((line, dIdx) => (
                                <motion.div
                                  key={`${panel.id}-dlg-${dIdx}`}
                                  initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  transition={{
                                    duration: reducedMotion ? 0 : 0.3,
                                    delay: reducedMotion ? 0 : 0.14 + dIdx * 0.14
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

                      {/* Bottom Scroll-State Strip (replaces manual click-next pagination) */}
                      <div className="pt-3 border-t border-[#F2F4F5]/12 flex items-center justify-between gap-3">
                        <div className="font-mono text-[11px] uppercase tracking-wider text-[#89939D] tabular-nums">
                          Page {panel.number} / 09 · {panel.title}
                        </div>

                        <div className="flex items-center gap-2 font-mono text-xs text-[#54C8FF]">
                          <span>
                            {idx === COMIC_PANELS.length - 1
                              ? "Scroll to Enter Chamber"
                              : "Scroll to Turn Page"}
                          </span>
                          <motion.span
                            aria-hidden="true"
                            animate={reducedMotion ? undefined : { y: [0, 3, 0] }}
                            transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
                            className="inline-flex"
                          >
                            <ChevronDown className="w-4 h-4 text-[#B5FF55]" />
                          </motion.span>
                        </div>
                      </div>
                    </div>
                  </div>
                  </div>
                </article>
              );
            })}

            {/* PAGE 10: FULL-SCREEN FINAL REFERENCE PAGE + ANIMATED MOTIONS */}
            {endingTransform.visible && (
              <section
                aria-label="Chapter 01 Complete — Enter The Experiment"
                className={`absolute inset-0 w-full h-full will-change-transform bg-[#05070A] ${
                  endingTransform.zIndex === 20 && endingTransform.yPercent > 0.25
                    ? "border-t-2 border-[#FF5555]/55 shadow-[0_-26px_64px_rgba(0,0,0,0.94)]"
                    : ""
                }`}
                style={{
                  zIndex: endingTransform.zIndex,
                  opacity: endingTransform.opacity,
                  transform: `translate3d(0, ${endingTransform.yPercent}%, 0)`
                }}
              >
                <div
                  className="relative w-full h-full will-change-transform"
                  style={{
                    transformOrigin: "50% 20%",
                    transform: `scale(${endingTransform.scale}) rotateX(${endingTransform.rotateXDeg}deg)`
                  }}
                >
                <div
                  className="absolute inset-0 will-change-transform"
                  style={{
                    transform: `translate3d(0, ${endingTransform.artworkOffsetYPercent}%, 0) scale(1.05)`
                  }}
                >
                  <FinalReferenceArtwork
                    imageSrc={COMIC_CHAPTER_META.finalReferenceImageSrc}
                    imageAlt={COMIC_CHAPTER_META.finalReferenceImageAlt}
                    reducedMotion={reducedMotion}
                  />
                </div>

                {/* Scoped Bottom & Lower-Left Contrast Scrim */}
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
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
