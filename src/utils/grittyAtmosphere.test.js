import test from "node:test";
import assert from "node:assert/strict";
import {
  computeDustPosition,
  computeEveCoreMotion,
  computeIrisBladePoints,
  createDustField,
  createFilmGrainCanvas,
  resolveAtmosphereProfile
} from "./grittyAtmosphere.js";

test("resolveAtmosphereProfile falls back safely on unknown state and escalates WARNING tone", () => {
  const fallback = resolveAtmosphereProfile({ eveState: "UNKNOWN_STATE", screen: "landing", stage: 1 });
  assert.equal(fallback.eveState, "IDLE");
  assert.equal(fallback.chamberBrightness > 0.3, true);
  assert.equal(fallback.coreOpacity >= 0.4, true);

  const warning = resolveAtmosphereProfile({ eveState: "WARNING", screen: "experiment", stage: 2 });
  assert.equal(warning.eveState, "WARNING");
  assert.equal(warning.accentHex, "#D93838");
  assert.equal(warning.grainAlpha > fallback.grainAlpha, true);
  assert.equal(warning.tearIntensity > fallback.tearIntensity, true);
});

test("computeEveCoreMotion advances 2D rotations, audio-reactive iris dilation, and freezes cleanly under reducedMotion", () => {
  const idleT1 = computeEveCoreMotion({ eveState: "IDLE", elapsedSec: 1.5, audioAmplitude: 0 });
  const idleT2 = computeEveCoreMotion({ eveState: "IDLE", elapsedSec: 3.0, audioAmplitude: 0 });
  assert.equal(idleT2.outerDeg > idleT1.outerDeg, true);
  assert.equal(idleT2.radarDeg > idleT1.radarDeg, true);

  const speaking = computeEveCoreMotion({ eveState: "SPEAKING", elapsedSec: 2.0, audioAmplitude: 0.7 });
  const quiet = computeEveCoreMotion({ eveState: "IDLE", elapsedSec: 2.0, audioAmplitude: 0 });
  assert.equal(speaking.irisRadius > quiet.irisRadius, true);

  const frozen = computeEveCoreMotion({ eveState: "WARNING", elapsedSec: 12.0, audioAmplitude: 0.9, reducedMotion: true });
  assert.equal(frozen.outerDeg, 0);
  assert.equal(frozen.radarDeg, 0);
  assert.equal(frozen.jitterX, 0);
});

test("computeIrisBladePoints yields valid 4-vertex closed polygon strings within aperture bounds", () => {
  const ptsStr = computeIrisBladePoints({
    bladeIndex: 2,
    totalBlades: 9,
    cx: 120,
    cy: 120,
    innerRadius: 16,
    outerRadius: 46
  });
  const coords = ptsStr.split(" ").map((pair) => pair.split(",").map(Number));
  assert.equal(coords.length, 4);
  for (const [x, y] of coords) {
    assert.equal(Number.isFinite(x) && Number.isFinite(y), true);
    const dist = Math.hypot(x - 120, y - 120);
    assert.equal(dist >= 14 && dist <= 50, true);
  }
});

test("createDustField creates deterministic bounded dust particles", () => {
  const particles = createDustField(24);
  assert.equal(particles.length, 24);
  for (const p of particles) {
    assert.equal(p.x >= 0 && p.x <= 1, true);
    assert.equal(p.y >= 0 && p.y <= 1, true);
    assert.equal(p.radius > 0, true);
  }
});

test("computeDustPosition keeps particles inside viewport bounds even on zero dimensions", () => {
  const [sample] = createDustField(1);
  const pos = computeDustPosition(sample, 12.5, 1440, 900, 1.4);
  assert.equal(pos.px >= 0 && pos.px <= 1440, true);
  assert.equal(pos.py >= 0 && pos.py <= 900, true);
  assert.equal(pos.alpha > 0 && pos.alpha <= 0.42, true);

  const zeroSafe = computeDustPosition(sample, -3, 0, 0, 0);
  assert.equal(Number.isFinite(zeroSafe.px), true);
  assert.equal(Number.isFinite(zeroSafe.py), true);
});

test("createFilmGrainCanvas safely returns null in Node without DOM", () => {
  assert.equal(createFilmGrainCanvas(64), null);
});
