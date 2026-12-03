import {
  GRAVES_CONTEXT_LINES,
  GRAVES_EXPRESSIONS,
  GRAVES_FOURTH_WALL_LINES
} from "../data/victorGravesDialogue.js";

function normalizeExpression(expression) {
  return GRAVES_EXPRESSIONS.includes(expression) ? expression : "neutral";
}

function resolveGravesContextKey({
  screen,
  experimentStage = 1,
  hasScenario = false,
  loadingScenario = false,
  isLeaving = false
}) {
  if (isLeaving) {
    return "leaving";
  }
  switch (screen) {
    case "landing":
      return "landing";
    case "onboarding":
      return "onboarding";
    case "categories":
      return "categories";
    case "archive":
    case "classifications":
    case "settings":
      return "profile-progress";
    case "experiment": {
      if (loadingScenario || !hasScenario) {
        return "experiment-intro";
      }
      if (experimentStage === 2) {
        return "decision-submitted";
      }
      if (experimentStage === 3 || experimentStage === 5) {
        return "results";
      }
      if (experimentStage === 4) {
        return "eve-conversation";
      }
      return "experiment-in-progress";
    }
    case "control-room":
    default:
      return "control-room";
  }
}

function shouldSuppressInterruptiveBubble({
  screen,
  experimentStage = 1,
  timedDecisions = false,
  busy = false
}) {
  if (screen !== "experiment") return false;
  if (busy) return true;
  if (timedDecisions && experimentStage === 1) return true;
  return false;
}

function selectGravesUtterance({
  contextKey,
  interactionCount = 0,
  pausedOnDecision = false,
  fourthWallSeed = 0.5,
  fourthWallIndex = 0,
  allowFourthWall = true
}) {
  const blockedForFourthWall =
    contextKey === "leaving" || contextKey === "decision-submitted";

  if (
    allowFourthWall &&
    !blockedForFourthWall &&
    interactionCount >= 3 &&
    fourthWallSeed >= 0 &&
    fourthWallSeed < 0.14
  ) {
    const fw =
      GRAVES_FOURTH_WALL_LINES[
        Math.abs(fourthWallIndex) % GRAVES_FOURTH_WALL_LINES.length
      ];
    return {
      text: fw.text,
      expression: normalizeExpression(fw.expression),
      isFourthWall: true,
      contextKey
    };
  }

  const lines = GRAVES_CONTEXT_LINES[contextKey] || GRAVES_CONTEXT_LINES["control-room"];
  let chosen;
  if (contextKey === "experiment-in-progress" && pausedOnDecision && lines.length > 1) {
    chosen = lines[1];
  } else {
    chosen = lines[Math.abs(interactionCount) % lines.length];
  }

  return {
    text: chosen.text,
    expression: normalizeExpression(chosen.expression),
    isFourthWall: false,
    contextKey
  };
}

function computeSpotlightRect({
  targetRect,
  viewportWidth,
  viewportHeight,
  padding = 10
}) {
  if (!targetRect || viewportWidth <= 0 || viewportHeight <= 0) {
    return null;
  }
  const top = Math.max(8, targetRect.top - padding);
  const left = Math.max(8, targetRect.left - padding);
  const maxRight = Math.max(left + 24, viewportWidth - 8);
  const maxBottom = Math.max(top + 24, viewportHeight - 8);
  const right = Math.min(maxRight, targetRect.right + padding);
  const bottom = Math.min(maxBottom, targetRect.bottom + padding);

  return {
    top: Math.round(top),
    left: Math.round(left),
    width: Math.max(24, Math.round(right - left)),
    height: Math.max(24, Math.round(bottom - top))
  };
}

export {
  computeSpotlightRect,
  normalizeExpression,
  resolveGravesContextKey,
  selectGravesUtterance,
  shouldSuppressInterruptiveBubble
};
