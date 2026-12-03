const SOUNDTRACK_TRACKS = {
  1: {
    stage: 1,
    title: "The Facility",
    subtitle: "Sub-chamber drone & distant metallic echoes",
    url: "/assets/audio/stage1_facility.mp3"
  },
  2: {
    stage: 2,
    title: "E.V.E. Awakens",
    subtitle: "Observing synth motif & evolving strings",
    url: "/assets/audio/stage2_eve_awakens.mp3"
  },
  3: {
    stage: 3,
    title: "The Experiment Begins",
    subtitle: "Low-frequency pulse & restrained tension",
    url: "/assets/audio/stage3_experiment_begins.mp3"
  },
  4: {
    stage: 4,
    title: "The Hidden Truth",
    subtitle: "Harmonic shifts & deep interrogation dissonance",
    url: "/assets/audio/stage4_hidden_truth.mp3"
  }
};
function deriveMusicalStage({
  screen,
  stage,
  isSecret = false,
  loadingScenario = false
}) {
  if (screen !== "experiment") {
    return 1;
  }
  if (isSecret) {
    return 4;
  }
  if (loadingScenario || stage <= 1) {
    return 2;
  }
  if (stage === 2 || stage === 3) {
    return 3;
  }
  return 4;
}
const DEFAULT_MUSIC_VOLUME = 0.55;
const MUSIC_CEILING_GAIN = 0.54;
const DUCKED_MULTIPLIER = 0.34;
function clampVolume(value) {
  if (!Number.isFinite(value)) return DEFAULT_MUSIC_VOLUME;
  return Math.max(0, Math.min(1, value));
}
function computeTargetMusicGain({
  enabled,
  volume,
  ducked
}) {
  if (!enabled) return 0;
  const v = clampVolume(volume);
  if (v <= 0) return 0;
  const duckFactor = ducked ? DUCKED_MULTIPLIER : 1;
  return v * MUSIC_CEILING_GAIN * duckFactor;
}
const DEFAULT_AUDIO_PREFERENCES = {
  musicEnabled: true,
  musicVolume: DEFAULT_MUSIC_VOLUME,
  ambientLabNoiseEnabled: false,
  eveVoiceSynthEnabled: true
};
function parseAudioPreferences(raw) {
  if (!raw) return { ...DEFAULT_AUDIO_PREFERENCES };
  try {
    const parsed = JSON.parse(raw);
    return {
      musicEnabled:
        typeof parsed.musicEnabled === "boolean"
          ? parsed.musicEnabled
          : DEFAULT_AUDIO_PREFERENCES.musicEnabled,
      musicVolume:
        typeof parsed.musicVolume === "number"
          ? clampVolume(parsed.musicVolume)
          : DEFAULT_AUDIO_PREFERENCES.musicVolume,
      ambientLabNoiseEnabled:
        typeof parsed.ambientLabNoiseEnabled === "boolean"
          ? parsed.ambientLabNoiseEnabled
          : DEFAULT_AUDIO_PREFERENCES.ambientLabNoiseEnabled,
      eveVoiceSynthEnabled:
        typeof parsed.eveVoiceSynthEnabled === "boolean"
          ? parsed.eveVoiceSynthEnabled
          : DEFAULT_AUDIO_PREFERENCES.eveVoiceSynthEnabled
    };
  } catch {
    return { ...DEFAULT_AUDIO_PREFERENCES };
  }
}
function summarizeAudioChannels(prefs, sfxEnabled) {
  const safePrefs = prefs || DEFAULT_AUDIO_PREFERENCES;
  const musicActive = Boolean(safePrefs.musicEnabled && safePrefs.musicVolume > 0);
  const ambientActive = Boolean(safePrefs.ambientLabNoiseEnabled);
  const voiceSynthActive = Boolean(safePrefs.eveVoiceSynthEnabled);
  const sfxActive = Boolean(sfxEnabled);
  const activeCount =
    (ambientActive ? 1 : 0) +
    (voiceSynthActive ? 1 : 0) +
    (musicActive ? 1 : 0) +
    (sfxActive ? 1 : 0);
  return {
    activeCount,
    ambientActive,
    voiceSynthActive,
    musicActive,
    sfxActive
  };
}
export {
  DEFAULT_AUDIO_PREFERENCES,
  DEFAULT_MUSIC_VOLUME,
  DUCKED_MULTIPLIER,
  MUSIC_CEILING_GAIN,
  SOUNDTRACK_TRACKS,
  clampVolume,
  computeTargetMusicGain,
  deriveMusicalStage,
  parseAudioPreferences,
  summarizeAudioChannels
};
