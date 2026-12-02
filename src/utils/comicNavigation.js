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
