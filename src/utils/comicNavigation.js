export function clampPanelIndex(index, totalPanels) {
  if (!Number.isFinite(totalPanels) || totalPanels <= 0) return 0;
  const maxIndex = totalPanels - 1;
  if (!Number.isFinite(index)) return 0;
  return Math.max(0, Math.min(maxIndex, Math.trunc(index)));
}

export function advanceComicState(state, totalPanels) {
  const safeTotal = Math.max(1, Math.trunc(totalPanels));
  if (state.phase === "cover") {
    return { phase: "panel", panelIndex: 0 };
  }
  if (state.phase === "panel") {
    if (state.panelIndex < safeTotal - 1) {
      return { phase: "panel", panelIndex: state.panelIndex + 1 };
    }
    return { phase: "ending", panelIndex: safeTotal - 1 };
  }
  return { phase: "ending", panelIndex: safeTotal - 1 };
}

export function retreatComicState(state, totalPanels) {
  const safeTotal = Math.max(1, Math.trunc(totalPanels));
  if (state.phase === "ending") {
    return { phase: "panel", panelIndex: safeTotal - 1 };
  }
  if (state.phase === "panel") {
    if (state.panelIndex > 0) {
      return { phase: "panel", panelIndex: state.panelIndex - 1 };
    }
    return { phase: "cover", panelIndex: 0 };
  }
  return { phase: "cover", panelIndex: 0 };
}

export function jumpToPanelState(index, totalPanels) {
  return {
    phase: "panel",
    panelIndex: clampPanelIndex(index, totalPanels)
  };
}

export function getPreloadImageTargets(panels, currentIndex) {
  if (!Array.isArray(panels) || panels.length === 0) return [];
  const nextIndex = currentIndex + 1;
  if (nextIndex < 0 || nextIndex >= panels.length) return [];
  const nextPanel = panels[nextIndex];
  if (nextPanel && typeof nextPanel.imageSrc === "string" && nextPanel.imageSrc.trim().length > 0) {
    return [nextPanel.imageSrc];
  }
  return [];
}

export function buildPanelNarrationText(panel) {
  if (!panel) return "";
  const parts = [];
  if (panel.caption) parts.push(panel.caption);
  if (panel.narration) parts.push(panel.narration);
  if (Array.isArray(panel.dialogue) && panel.dialogue.length > 0) {
    parts.push(...panel.dialogue);
  }
  if (panel.largeDialogue) parts.push(panel.largeDialogue);
  if (panel.subtext) parts.push(panel.subtext);
  return parts.join(" ").trim();
}

export function getTotalComicPages(panelsLength) {
  const safePanels = Math.max(1, Math.trunc(Number(panelsLength) || 0));
  // 1 cover + N panels + 1 final interactive reference page
  return safePanels + 2;
}

export function mapPageIndexToComicState(pageIndex, panelsLength) {
  const safePanels = Math.max(1, Math.trunc(Number(panelsLength) || 0));
  const totalPages = getTotalComicPages(safePanels);
  const clamped = Math.max(0, Math.min(totalPages - 1, Math.round(Number(pageIndex) || 0)));
  if (clamped === 0) {
    return { phase: "cover", panelIndex: 0 };
  }
  if (clamped >= totalPages - 1) {
    return { phase: "ending", panelIndex: safePanels - 1 };
  }
  return { phase: "panel", panelIndex: clamped - 1 };
}

export function computeComicScrollState(scrollTop, viewportHeight, panelsLength) {
  const safePanels = Math.max(1, Math.trunc(Number(panelsLength) || 0));
  const totalPages = getTotalComicPages(safePanels);
  const safeHeight = Math.max(1, Number(viewportHeight) || 1);
  const safeScrollTop = Math.max(0, Number(scrollTop) || 0);
  const maxPage = totalPages - 1;
  const rawProgress = Math.max(0, Math.min(maxPage, safeScrollTop / safeHeight));
  const normalizedProgress = maxPage > 0 ? rawProgress / maxPage : 0;
  const nearestPageIndex = Math.max(0, Math.min(maxPage, Math.round(rawProgress)));
  const activeBaseIndex = Math.max(0, Math.min(maxPage, Math.floor(rawProgress)));
  const turnFraction = Math.max(0, Math.min(1, rawProgress - activeBaseIndex));
  const comicState = mapPageIndexToComicState(nearestPageIndex, safePanels);

  return {
    totalPages,
    rawProgress,
    normalizedProgress,
    nearestPageIndex,
    activeBaseIndex,
    turnFraction,
    ...comicState
  };
}

export function getPageScrollTargetTop(pageIndex, viewportHeight, panelsLength) {
  const totalPages = getTotalComicPages(panelsLength);
  const clamped = Math.max(0, Math.min(totalPages - 1, Math.trunc(Number(pageIndex) || 0)));
  const safeHeight = Math.max(1, Number(viewportHeight) || 1);
  return clamped * safeHeight;
}

export function getComicPageTransform(pageIndex, rawProgress, reducedMotion = false) {
  const delta = pageIndex - rawProgress;

  if (reducedMotion) {
    const active = Math.round(rawProgress) === pageIndex;
    return {
      visible: active,
      zIndex: active ? 20 : 1,
      yPercent: 0,
      scale: 1,
      rotateXDeg: 0,
      opacity: active ? 1 : 0,
      scrimOpacity: 0,
      artworkOffsetYPercent: 0
    };
  }

  // Only render the active sheet and actively turning neighbor strictly within < 1 page distance
  if (delta >= 0.998 || delta <= -0.998) {
    return {
      visible: false,
      zIndex: 0,
      yPercent: delta > 0 ? 100 : -12,
      scale: 1,
      rotateXDeg: 0,
      opacity: 0,
      scrimOpacity: 0,
      artworkOffsetYPercent: 0
    };
  }

  // Incoming comic sheet sliding upward over the outgoing page
  if (delta > 0) {
    return {
      visible: true,
      zIndex: 20,
      yPercent: Number((delta * 100).toFixed(3)),
      scale: 1,
      rotateXDeg: 0,
      opacity: 1,
      scrimOpacity: 0,
      artworkOffsetYPercent: Number((delta * -6).toFixed(3))
    };
  }

  // Current or outgoing sheet receding beneath the incoming page with comic depth & dim
  const receded = Math.min(1, Math.abs(delta));
  return {
    visible: true,
    zIndex: 10,
    yPercent: Number((-receded * 10).toFixed(3)),
    scale: Number((1 - receded * 0.055).toFixed(4)),
    rotateXDeg: Number((receded * 3).toFixed(3)),
    opacity: 1,
    scrimOpacity: Number((receded * 0.6).toFixed(3)),
    artworkOffsetYPercent: Number((receded * 4).toFixed(3))
  };
}

export function detectActiveWebNovelSection(sectionOffsets, scrollTop, viewportHeight, scrollHeight = 0) {
  if (!Array.isArray(sectionOffsets) || sectionOffsets.length === 0) {
    return 0;
  }
  const safeTop = Math.max(0, Number(scrollTop) || 0);
  const safeViewport = Math.max(1, Number(viewportHeight) || 1);
  if (safeTop <= 16) {
    return sectionOffsets[0].index ?? 0;
  }
  if (scrollHeight > 0 && safeTop + safeViewport >= scrollHeight - 24) {
    return sectionOffsets[sectionOffsets.length - 1].index ?? sectionOffsets.length - 1;
  }

  const focalY = safeTop + safeViewport * 0.45;
  let bestIndex = sectionOffsets[0].index ?? 0;
  let bestDistance = Infinity;

  for (const sec of sectionOffsets) {
    const start = Number(sec.top) || 0;
    const height = Math.max(1, Number(sec.height) || 1);
    const end = start + height;
    if (focalY >= start && focalY <= end) {
      return sec.index;
    }
    const center = start + height * 0.5;
    const dist = Math.abs(focalY - center);
    if (dist < bestDistance) {
      bestDistance = dist;
      bestIndex = sec.index;
    }
  }
  return bestIndex;
}


