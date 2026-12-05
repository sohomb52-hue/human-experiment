import { EVE_STATE_PROFILES } from "./eveState.js";

/**
 * Pure helper resolving gritty surveillance lighting, grain, and camera atmosphere
 * for the Facility V-9 background engine from current app state.
 */
export function resolveAtmosphereProfile({
  eveState = "IDLE",
  screen = "landing",
  stage = 1
} = {}) {
  const safeState = EVE_STATE_PROFILES[eveState] ? eveState : "IDLE";
  const base = EVE_STATE_PROFILES[safeState];

  const isWarning = safeState === "WARNING";
  const isThinking = safeState === "THINKING";
  const isAnalyzing = safeState === "ANALYZING";
  const isSpeaking = safeState === "SPEAKING";

  const isDeepWorkspace = screen === "experiment";
  const stageTension = isDeepWorkspace ? Math.min(1, Math.max(0.2, stage * 0.18)) : 0.25;

  return {
    eveState: safeState,
    accentHex: isWarning ? "#D93838" : isThinking ? "#9CE04B" : base.primaryHex,
    secondaryHex: isWarning ? "#E09638" : base.secondaryHex,
    chamberBrightness: isWarning ? 0.68 : isDeepWorkspace ? 0.74 : 0.84,
    chamberContrast: isWarning ? 1.18 : 1.12,
    chamberSaturation: isWarning ? 0.72 : 0.68,
    vignetteStrength: isWarning ? 0.62 : isDeepWorkspace ? 0.56 : 0.48,
    grainAlpha: isWarning ? 0.075 : isThinking ? 0.06 : 0.045,
    dustSpeedMultiplier: isWarning ? 1.65 : isThinking ? 1.35 : isAnalyzing ? 1.15 : 0.85,
    tearIntensity: isWarning ? 0.65 : isThinking ? 0.28 : isSpeaking ? 0.12 : 0.04,
    beamOpacity: isWarning ? 0.28 : isSpeaking ? 0.25 : 0.2,
    coreOpacity: screen === "landing" ? 0.56 : isDeepWorkspace ? 0.44 : 0.48,
    stageTension: Number(stageTension.toFixed(2))
  };
}

/**
 * Computes realistic continuous 2D optical core telemetry (bezel rotation, iris dilation,
 * radar sector angle, specular glint, and pulse waves) driven by E.V.E. state & audio level.
 */
export function computeEveCoreMotion({
  eveState = "IDLE",
  elapsedSec = 0,
  audioAmplitude = 0,
  reducedMotion = false
} = {}) {
  const profile = EVE_STATE_PROFILES[eveState] || EVE_STATE_PROFILES.IDLE;
  const t = reducedMotion ? 0 : Math.max(0, Number(elapsedSec) || 0);
  const amp = reducedMotion ? 0 : Math.max(0, Math.min(1, Number(audioAmplitude) || 0));

  const speechEnvelope =
    !reducedMotion && eveState === "SPEAKING" && amp < 0.02
      ? 0.22 + 0.2 * Math.abs(Math.sin(t * 8.4) * Math.cos(t * 3.9))
      : 0;
  const effectiveAmp = Math.max(amp, speechEnvelope);

  const baseSpinDegPerSec =
    eveState === "WARNING"
      ? 26
      : eveState === "THINKING"
      ? 18
      : eveState === "ANALYZING"
      ? 14
      : eveState === "SPEAKING"
      ? 11
      : 6.5;

  const apertureBreath = reducedMotion
    ? 0
    : Math.sin(t * (eveState === "WARNING" ? 4.8 : 1.45)) * (eveState === "WARNING" ? 3.8 : 2.2);

  const irisRadius = Math.max(
    9,
    Math.min(
      27,
      (eveState === "WARNING" ? 16 : eveState === "ANALYZING" ? 13.5 : 15) +
        apertureBreath +
        effectiveAmp * 9.5
    )
  );

  const jitterX =
    !reducedMotion && profile.glitch > 0.05
      ? Math.sin(t * 34) * profile.glitch * 2.8
      : 0;
  const jitterY =
    !reducedMotion && profile.glitch > 0.05
      ? Math.cos(t * 27) * profile.glitch * 2.1
      : 0;

  return {
    outerDeg: (t * baseSpinDegPerSec) % 360,
    shutterDeg: (-(t * baseSpinDegPerSec * 1.38)) % 360,
    radarDeg: (t * (baseSpinDegPerSec * 3.1 + 18)) % 360,
    glintDeg: (t * 9.5) % 360,
    irisRadius: Number(irisRadius.toFixed(2)),
    effectiveAmp: Number(effectiveAmp.toFixed(3)),
    pulseWavePhase: (t * (0.35 + profile.pulseIntensity * 0.45)) % 1,
    jitterX: Number(jitterX.toFixed(2)),
    jitterY: Number(jitterY.toFixed(2))
  };
}

/**
 * Generates an SVG polygon point string for one articulated mechanical shutter blade
 * forming a realistic 2D circular camera diaphragm around (cx, cy).
 */
export function computeIrisBladePoints({
  bladeIndex = 0,
  totalBlades = 9,
  cx = 120,
  cy = 120,
  innerRadius = 15,
  outerRadius = 45,
  twistOffsetRad = 0
} = {}) {
  const count = Math.max(5, Math.min(16, Math.floor(totalBlades)));
  const rIn = Math.max(5, Math.min(outerRadius - 4, Number(innerRadius) || 15));
  const rOut = Math.max(rIn + 4, Number(outerRadius) || 45);
  const step = (Math.PI * 2) / count;
  const a0 = bladeIndex * step + twistOffsetRad;
  const a1 = a0 + step * 1.28;
  const a2 = a0 + step * 0.92;
  const a3 = a0 - step * 0.14;

  const pts = [
    [cx + Math.cos(a0) * rIn, cy + Math.sin(a0) * rIn],
    [cx + Math.cos(a1) * (rIn + (rOut - rIn) * 0.46), cy + Math.sin(a1) * (rIn + (rOut - rIn) * 0.46)],
    [cx + Math.cos(a2) * rOut, cy + Math.sin(a2) * rOut],
    [cx + Math.cos(a3) * (rOut * 0.92), cy + Math.sin(a3) * (rOut * 0.92)]
  ];

  return pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
}

/**
 * Generates deterministic airborne concrete dust particles so the background
 * renders consistently without random jitter on React re-renders.
 */
export function createDustField(count = 48) {
  const safeCount = Math.max(0, Math.min(120, Math.floor(count)));
  return Array.from({ length: safeCount }, (_, i) => {
    const seedA = ((i * 73 + 19) % 100) / 100;
    const seedB = ((i * 41 + 7) % 100) / 100;
    const seedC = ((i * 29 + 13) % 100) / 100;
    return {
      id: i,
      x: seedA,
      y: seedB,
      radius: 0.9 + (i % 4) * 0.65,
      speedY: 0.008 + (i % 5) * 0.0038,
      swayAmp: 0.004 + (i % 3) * 0.0035,
      swayFreq: 0.45 + seedC * 0.75,
      phase: i * 0.83,
      baseAlpha: 0.14 + (i % 4) * 0.075,
      warmTone: i % 5 === 0
    };
  });
}

/**
 * Advances a dust particle cleanly in normalized viewport space [0, 1].
 */
export function computeDustPosition(particle, elapsedSec, width, height, speedMultiplier = 1) {
  const safeW = Math.max(1, Number(width) || 1);
  const safeH = Math.max(1, Number(height) || 1);
  const t = Math.max(0, Number(elapsedSec) || 0);
  const mult = Math.max(0.1, Number(speedMultiplier) || 1);

  const ny = (((particle.y - t * particle.speedY * mult) % 1) + 1) % 1;
  const nx =
    (((particle.x + Math.sin(t * particle.swayFreq + particle.phase) * particle.swayAmp) % 1) + 1) %
    1;
  const flicker = 0.55 + 0.45 * Math.sin(t * 1.4 + particle.phase);

  return {
    px: nx * safeW,
    py: ny * safeH,
    alpha: Math.max(0.02, Math.min(0.42, particle.baseAlpha * flicker))
  };
}

/**
 * Generates an offscreen monochrome 35mm film grain tile for fast Canvas2D pattern fills.
 * Returns null gracefully if offscreen canvas creation is unavailable.
 */
export function createFilmGrainCanvas(tileSize = 128) {
  if (typeof document === "undefined") return null;
  try {
    const size = Math.max(32, Math.min(256, Math.floor(tileSize)));
    const tile = document.createElement("canvas");
    tile.width = size;
    tile.height = size;
    const tctx = tile.getContext("2d");
    if (!tctx || typeof tctx.createImageData !== "function") return null;

    const img = tctx.createImageData(size, size);
    const data = img.data;
    // Deterministic LCG PRNG for crisp repeatable analog sensor texture
    let seed = 133742;
    for (let i = 0; i < data.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const v = (seed >>> 24) & 0xff;
      const lum = v > 128 ? 225 : 22;
      data[i] = lum;
      data[i + 1] = lum;
      data[i + 2] = lum;
      data[i + 3] = Math.round(((v % 48) / 48) * 34);
    }
    tctx.putImageData(img, 0, 0);
    return tile;
  } catch {
    return null;
  }
}
