export const EVE_STATES = {
  IDLE: 'IDLE',
  THINKING: 'THINKING',
  SPEAKING: 'SPEAKING',
  WARNING: 'WARNING',
  ANALYZING: 'ANALYZING',
};

export const EVE_STATE_PROFILES = {
  IDLE: {
    label: 'OBSERVING // NOMINAL',
    primaryHex: '#54C8FF',
    secondaryHex: '#B5FF55',
    lightHex: '#54C8FF',
    spinSpeed: 0.32,
    pulseIntensity: 0.35,
    glitch: 0.0,
    particleSpeed: 0.35,
    ringSpread: 1.0,
  },
  THINKING: {
    label: 'SYNTHESIZING VARIABLE MATRIX',
    primaryHex: '#B5FF55',
    secondaryHex: '#54C8FF',
    lightHex: '#B5FF55',
    spinSpeed: 1.55,
    pulseIntensity: 0.95,
    glitch: 0.06,
    particleSpeed: 1.45,
    ringSpread: 1.14,
  },
  SPEAKING: {
    label: 'TRANSMITTING DIRECTIVE',
    primaryHex: '#54C8FF',
    secondaryHex: '#B5FF55',
    lightHex: '#54C8FF',
    spinSpeed: 0.85,
    pulseIntensity: 0.82,
    glitch: 0.02,
    particleSpeed: 0.95,
    ringSpread: 1.08,
  },
  WARNING: {
    label: 'ANOMALY // VARIABLE SHIFT',
    primaryHex: '#FF5555',
    secondaryHex: '#FFB547',
    lightHex: '#FF5555',
    spinSpeed: 2.1,
    pulseIntensity: 1.2,
    glitch: 0.52,
    particleSpeed: 1.9,
    ringSpread: 1.24,
  },
  ANALYZING: {
    label: 'SCANNING REASONING TELEMETRY',
    primaryHex: '#B5FF55',
    secondaryHex: '#54C8FF',
    lightHex: '#54C8FF',
    spinSpeed: 1.18,
    pulseIntensity: 0.72,
    glitch: 0.03,
    particleSpeed: 1.15,
    ringSpread: 1.18,
  },
};

/**
 * Pure mapper translating real application events into one of E.V.E.'s 5 visual states.
 */
export function deriveEveVisualState({
  screen,
  stage = 1,
  loadingScenario = false,
  busy = false,
  hasError = false,
  timedDecisions = false,
  secondsRemaining = 60,
  isTyping = false,
  hasAudioPulse = false,
}) {
  if (
    hasError ||
    (screen === 'experiment' && stage === 2) ||
    (screen === 'experiment' && stage === 1 && timedDecisions && secondsRemaining <= 15)
  ) {
    return EVE_STATES.WARNING;
  }

  if (loadingScenario || busy) {
    return EVE_STATES.THINKING;
  }

  if (isTyping || hasAudioPulse) {
    return EVE_STATES.SPEAKING;
  }

  if (
    (screen === 'experiment' && (stage === 3 || stage === 4 || stage === 5)) ||
    screen === 'classifications'
  ) {
    return EVE_STATES.ANALYZING;
  }

  return EVE_STATES.IDLE;
}
