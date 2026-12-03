import test from "node:test";
import assert from "node:assert/strict";
import {
  computeDustPosition,
  createDustField,
  createFilmGrainCanvas,
  resolveAtmosphereProfile
} from "./grittyAtmosphere.js";

test("resolveAtmosphereProfile falls back safely on unknown state and escalates WARNING tone", () => {
  const fallback = resolveAtmosphereProfile({ eveState: "UNKNOWN_STATE", screen: "landing", stage: 1 });
  assert.equal(fallback.eveState, "IDLE");
  assert.equal(fallback.chamberBrightness > 0.3, true);

  const warning = resolveAtmosphereProfile({ eveState: "WARNING", screen: "experiment", stage: 2 });
  assert.equal(warning.eveState, "WARNING");
  assert.equal(warning.accentHex, "#D93838");
  assert.equal(warning.grainAlpha > fallback.grainAlpha, true);
  assert.equal(warning.tearIntensity > fallback.tearIntensity, true);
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
