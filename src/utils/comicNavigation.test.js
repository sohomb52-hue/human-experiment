import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { COMIC_PANELS, COMIC_CHAPTER_META } from "../data/comicStory.js";
import {
  advanceComicState,
  buildPanelNarrationText,
  clampPanelIndex,
  getPreloadImageTargets,
  jumpToPanelState,
  retreatComicState
} from "./comicNavigation.js";

describe("COMIC_PANELS canonical narrative", () => {
  it("contains all 9 panels with required titles and final cliffhanger", () => {
    assert.equal(COMIC_CHAPTER_META.subjectCode, "SUBJECT ZERO");
    assert.equal(COMIC_PANELS.length, 9);
    assert.equal(COMIC_PANELS[0].title, "THE DISCOVERY");
    assert.equal(COMIC_PANELS[2].dialogue[0], "E.V.E. INITIALIZED.");
    assert.equal(COMIC_PANELS[5].dialogue[0], "WHO IS OBSERVING THE OBSERVER?");
    assert.equal(
      COMIC_PANELS[7].imageSrc,
      "/assets/aistudio/3fc8edca5e4b390573e6387e611a8cb8_ff47393f.jpg"
    );
    assert.equal(
      COMIC_CHAPTER_META.coverImageSrc,
      "/src/assets/images/comic_cover_subject_zero_1796207792518.jpg"
    );
    assert.equal(
      COMIC_CHAPTER_META.finalReferenceImageSrc,
      "/assets/aistudio/17ba9470-c105-4991-94ae-a6fcacce3248_54e0fee0.png"
    );
    assert.equal(
      COMIC_PANELS[8].largeDialogue,
      "Welcome, subject. I have been waiting for you."
    );
    assert.equal(COMIC_PANELS[8].subtext, "YOUR OBSERVATION BEGINS NOW.");
  });
});

describe("comicNavigation state machine", () => {
  it("advances cleanly from cover -> panels 0..8 -> ending", () => {
    let state = { phase: "cover", panelIndex: 0 };
    state = advanceComicState(state, 9);
    assert.deepEqual(state, { phase: "panel", panelIndex: 0 });

    for (let i = 1; i < 9; i += 1) {
      state = advanceComicState(state, 9);
      assert.deepEqual(state, { phase: "panel", panelIndex: i });
    }

    state = advanceComicState(state, 9);
    assert.deepEqual(state, { phase: "ending", panelIndex: 8 });

    // Stays safely clamped at ending
    state = advanceComicState(state, 9);
    assert.deepEqual(state, { phase: "ending", panelIndex: 8 });
  });

  it("retreats cleanly from ending -> last panel -> previous panels -> cover", () => {
    let state = { phase: "ending", panelIndex: 8 };
    state = retreatComicState(state, 9);
    assert.deepEqual(state, { phase: "panel", panelIndex: 8 });

    state = retreatComicState(state, 9);
    assert.deepEqual(state, { phase: "panel", panelIndex: 7 });

    state = retreatComicState({ phase: "panel", panelIndex: 0 }, 9);
    assert.deepEqual(state, { phase: "cover", panelIndex: 0 });
  });

  it("clamps jump indexes safely within bounds", () => {
    assert.equal(clampPanelIndex(-3, 9), 0);
    assert.equal(clampPanelIndex(99, 9), 8);
    assert.deepEqual(jumpToPanelState(4, 9), { phase: "panel", panelIndex: 4 });
  });

  it("preloads only the next image panel when present", () => {
    const fromP0 = getPreloadImageTargets(COMIC_PANELS, 0);
    assert.deepEqual(fromP0, [COMIC_PANELS[1].imageSrc]);

    // Panel 04 (index 3) is followed by terminal-stream Panel 05 (no raster image)
    const fromP4 = getPreloadImageTargets(COMIC_PANELS, 3);
    assert.deepEqual(fromP4, []);

    // Panel 09 (index 8) has no next panel
    const fromP9 = getPreloadImageTargets(COMIC_PANELS, 8);
    assert.deepEqual(fromP9, []);
  });

  it("builds readable speech narration text for any panel", () => {
    const textP3 = buildPanelNarrationText(COMIC_PANELS[2]);
    assert.match(textP3, /Every experiment needed an observer\./);
    assert.match(textP3, /E\.V\.E\. INITIALIZED\./);

    const textP9 = buildPanelNarrationText(COMIC_PANELS[8]);
    assert.match(textP9, /Welcome, subject\. I have been waiting for you\./);
    assert.match(textP9, /YOUR OBSERVATION BEGINS NOW\./);
  });
});

import {
  computeComicScrollState,
  detectActiveWebNovelSection,
  getComicPageTransform,
  getPageScrollTargetTop,
  getTotalComicPages,
  mapPageIndexToComicState
} from "./comicNavigation.js";

describe("scroll-driven comic progression", () => {
  it("maps scroll offsets across cover, 9 panels, and final ending page", () => {
    assert.equal(getTotalComicPages(9), 11);
    assert.deepEqual(mapPageIndexToComicState(0, 9), { phase: "cover", panelIndex: 0 });
    assert.deepEqual(mapPageIndexToComicState(1, 9), { phase: "panel", panelIndex: 0 });
    assert.deepEqual(mapPageIndexToComicState(9, 9), { phase: "panel", panelIndex: 8 });
    assert.deepEqual(mapPageIndexToComicState(10, 9), { phase: "ending", panelIndex: 8 });

    const mid = computeComicScrollState(4500, 900, 9);
    assert.equal(mid.nearestPageIndex, 5);
    assert.equal(mid.phase, "panel");
    assert.equal(mid.panelIndex, 4);
    assert.equal(mid.normalizedProgress, 0.5);

    const endTop = getPageScrollTargetTop(10, 900, 9);
    assert.equal(endTop, 9000);
    const endState = computeComicScrollState(endTop, 900, 9);
    assert.equal(endState.phase, "ending");
    assert.equal(endState.panelIndex, 8);
  });

  it("computes tactile page-turn transforms and limits visible pages to active + turning neighbor", () => {
    const outgoing = getComicPageTransform(0, 0.4, false);
    const incoming = getComicPageTransform(1, 0.4, false);
    const distant = getComicPageTransform(4, 0.4, false);

    assert.equal(outgoing.visible, true);
    assert.equal(outgoing.zIndex, 10);
    assert.ok(outgoing.scale < 1);
    assert.ok(outgoing.scrimOpacity > 0);

    assert.equal(incoming.visible, true);
    assert.equal(incoming.zIndex, 20);
    assert.equal(incoming.yPercent, 60);

    assert.equal(distant.visible, false);
    assert.equal(getComicPageTransform(1, 0, false).visible, false);

    const reducedActive = getComicPageTransform(2, 2.1, true);
    const reducedOther = getComicPageTransform(3, 2.1, true);
    assert.equal(reducedActive.visible, true);
    assert.equal(reducedOther.visible, false);
  });

  it("detects active web-novel chapter cleanly across continuous vertical scroll", () => {
    const offsets = [
      { index: 0, top: 0, height: 900 },
      { index: 1, top: 1020, height: 820 },
      { index: 2, top: 1960, height: 820 },
      { index: 3, top: 2900, height: 900 }
    ];
    assert.equal(detectActiveWebNovelSection(offsets, 0, 900, 3800), 0);
    assert.equal(detectActiveWebNovelSection(offsets, 950, 900, 3800), 1);
    assert.equal(detectActiveWebNovelSection(offsets, 1850, 900, 3800), 2);
    assert.equal(detectActiveWebNovelSection(offsets, 2900, 900, 3800), 3);
  });
});


