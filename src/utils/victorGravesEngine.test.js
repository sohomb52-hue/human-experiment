import test from "node:test";
import assert from "node:assert/strict";
import { GRAVES_TOUR_STEPS } from "../data/victorGravesDialogue.js";
import {
  computeSpotlightRect,
  normalizeExpression,
  resolveGravesContextKey,
  selectGravesUtterance,
  shouldSuppressInterruptiveBubble
} from "./victorGravesEngine.js";

test("resolveGravesContextKey maps every app view and experiment stage accurately", () => {
  assert.equal(resolveGravesContextKey({ screen: "landing" }), "landing");
  assert.equal(resolveGravesContextKey({ screen: "control-room" }), "control-room");
  assert.equal(resolveGravesContextKey({ screen: "categories" }), "categories");
  assert.equal(resolveGravesContextKey({ screen: "archive" }), "profile-progress");
  assert.equal(resolveGravesContextKey({ screen: "classifications" }), "profile-progress");
  assert.equal(resolveGravesContextKey({ screen: "settings" }), "profile-progress");

  assert.equal(
    resolveGravesContextKey({ screen: "experiment", loadingScenario: true, hasScenario: false }),
    "experiment-intro"
  );
  assert.equal(
    resolveGravesContextKey({ screen: "experiment", experimentStage: 1, hasScenario: true }),
    "experiment-in-progress"
  );
  assert.equal(
    resolveGravesContextKey({ screen: "experiment", experimentStage: 2, hasScenario: true }),
    "decision-submitted"
  );
  assert.equal(
    resolveGravesContextKey({ screen: "experiment", experimentStage: 3, hasScenario: true }),
    "results"
  );
  assert.equal(
    resolveGravesContextKey({ screen: "experiment", experimentStage: 4, hasScenario: true }),
    "eve-conversation"
  );
  assert.equal(
    resolveGravesContextKey({ screen: "control-room", isLeaving: true }),
    "leaving"
  );
});

test("shouldSuppressInterruptiveBubble avoids interrupting active timed or busy experiment moments", () => {
  assert.equal(
    shouldSuppressInterruptiveBubble({
      screen: "experiment",
      experimentStage: 1,
      timedDecisions: true,
      busy: false
    }),
    true
  );
  assert.equal(
    shouldSuppressInterruptiveBubble({
      screen: "experiment",
      experimentStage: 2,
      timedDecisions: false,
      busy: true
    }),
    true
  );
  assert.equal(
    shouldSuppressInterruptiveBubble({
      screen: "control-room",
      experimentStage: 1,
      timedDecisions: true,
      busy: false
    }),
    false
  );
});

test("selectGravesUtterance surfaces hesitation dialogue and rare fourth-wall breaks cleanly", () => {
  const hesitation = selectGravesUtterance({
    contextKey: "experiment-in-progress",
    pausedOnDecision: true,
    allowFourthWall: false
  });
  assert.match(hesitation.text, /hesitation/i);
  assert.equal(hesitation.isFourthWall, false);

  const fourthWall = selectGravesUtterance({
    contextKey: "control-room",
    interactionCount: 4,
    fourthWallSeed: 0.05,
    fourthWallIndex: 1,
    allowFourthWall: true
  });
  assert.equal(fourthWall.isFourthWall, true);
  assert.match(fourthWall.text, /E\.V\.E\./);

  const leaving = selectGravesUtterance({
    contextKey: "leaving",
    interactionCount: 5,
    fourthWallSeed: 0.01,
    allowFourthWall: true
  });
  assert.equal(leaving.isFourthWall, false);
  assert.match(leaving.text, /Leaving already/i);
});

test("normalizeExpression falls back to neutral on unknown states and tour has 7 steps", () => {
  assert.equal(normalizeExpression("unknown-mood"), "neutral");
  assert.equal(normalizeExpression("suspicious"), "suspicious");
  assert.equal(GRAVES_TOUR_STEPS.length, 7);
});

test("computeSpotlightRect clamps spotlight coordinates within viewport", () => {
  const rect = computeSpotlightRect({
    targetRect: { top: 4, left: -10, right: 420, bottom: 260 },
    viewportWidth: 1440,
    viewportHeight: 900,
    padding: 12
  });
  assert.equal(rect.top, 8);
  assert.equal(rect.left, 8);
  assert.ok(rect.width > 400);
  assert.ok(rect.height > 240);
});
