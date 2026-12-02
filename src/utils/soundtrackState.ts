import type { AppScreen } from '../types/experiment';

export type MusicalStage = 1 | 2 | 3 | 4;

export interface StageTrackInfo {
  stage: MusicalStage;
  title: string;
  subtitle: string;
  url: string;
}

export const SOUNDTRACK_TRACKS: Record<MusicalStage, StageTrackInfo> = {
  1: {
    stage: 1,
    title: 'The Facility',
    subtitle: 'Sub-chamber drone & distant metallic echoes',
    url: '/assets/audio/stage1_facility.mp3',
  },
  2: {
    stage: 2,
    title: 'E.V.E. Awakens',
    subtitle: 'Observing synth motif & evolving strings',
    url: '/assets/audio/stage2_eve_awakens.mp3',
  },
  3: {
    stage: 3,
    title: 'The Experiment Begins',
    subtitle: 'Low-frequency pulse & restrained tension',
    url: '/assets/audio/stage3_experiment_begins.mp3',
  },
  4: {
    stage: 4,
    title: 'The Hidden Truth',
    subtitle: 'Harmonic shifts & deep interrogation dissonance',
    url: '/assets/audio/stage4_hidden_truth.mp3',
  },
};

export interface MusicalStageInput {
  screen: AppScreen;
  stage: number;
  isSecret?: boolean;
  loadingScenario?: boolean;
}

export function deriveMusicalStage({
  screen,
  stage,
  isSecret = false,
  loadingScenario = false,
}: MusicalStageInput): MusicalStage {
  if (screen !== 'experiment') {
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

export const DEFAULT_MUSIC_VOLUME = 0.55;
export const MUSIC_CEILING_GAIN = 0.54;
export const DUCKED_MULTIPLIER = 0.34;

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_MUSIC_VOLUME;
  return Math.max(0, Math.min(1, value));
}

export function computeTargetMusicGain({
  enabled,
  volume,
  ducked,
}: {
  enabled: boolean;
  volume: number;
  ducked: boolean;
}): number {
  if (!enabled) return 0;
  const v = clampVolume(volume);
  if (v <= 0) return 0;
  const duckFactor = ducked ? DUCKED_MULTIPLIER : 1;
  return v * MUSIC_CEILING_GAIN * duckFactor;
}

export interface AudioPreferences {
  musicEnabled: boolean;
  musicVolume: number;
}

export const DEFAULT_AUDIO_PREFERENCES: AudioPreferences = {
  musicEnabled: true,
  musicVolume: DEFAULT_MUSIC_VOLUME,
};

export function parseAudioPreferences(raw: string | null): AudioPreferences {
  if (!raw) return { ...DEFAULT_AUDIO_PREFERENCES };
  try {
    const parsed = JSON.parse(raw) as Partial<AudioPreferences>;
    return {
      musicEnabled:
        typeof parsed.musicEnabled === 'boolean'
          ? parsed.musicEnabled
          : DEFAULT_AUDIO_PREFERENCES.musicEnabled,
      musicVolume:
        typeof parsed.musicVolume === 'number'
          ? clampVolume(parsed.musicVolume)
          : DEFAULT_AUDIO_PREFERENCES.musicVolume,
    };
  } catch {
    return { ...DEFAULT_AUDIO_PREFERENCES };
  }
}
