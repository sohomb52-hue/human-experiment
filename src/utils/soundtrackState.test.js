import test from "node:test";
import assert from "node:assert/strict";
import {
  clampVolume,
  computeTargetMusicGain,
  DEFAULT_AUDIO_PREFERENCES,
  deriveMusicalStage,
  DUCKED_MULTIPLIER,
  MUSIC_CEILING_GAIN,
  parseAudioPreferences,
  SOUNDTRACK_TRACKS,
  summarizeAudioChannels
} from "./soundtrackState.js";
test("deriveMusicalStage maps non-experiment facility screens to Stage 1", () => {
  for (const screen of [
    "landing",
    "onboarding",
    "control-room",
    "categories",
    "archive",
    "classifications",
    "settings"
  ]) {
    assert.equal(deriveMusicalStage({ screen, stage: 1 }), 1);
  }
});
test("deriveMusicalStage progresses cleanly across experiment stages", () => {
  assert.equal(
    deriveMusicalStage({ screen: "experiment", stage: 1, loadingScenario: true }),
    2
  );
  assert.equal(deriveMusicalStage({ screen: "experiment", stage: 1 }), 2);
  assert.equal(deriveMusicalStage({ screen: "experiment", stage: 2 }), 3);
  assert.equal(deriveMusicalStage({ screen: "experiment", stage: 3 }), 3);
  assert.equal(deriveMusicalStage({ screen: "experiment", stage: 4 }), 4);
  assert.equal(deriveMusicalStage({ screen: "experiment", stage: 5 }), 4);
});
test("deriveMusicalStage escalates secret protocols to Stage 4 immediately", () => {
  assert.equal(
    deriveMusicalStage({ screen: "experiment", stage: 1, isSecret: true }),
    4
  );
});
test("clampVolume clamps out-of-range and non-finite inputs safely", () => {
  assert.equal(clampVolume(-0.4), 0);
  assert.equal(clampVolume(1.7), 1);
  assert.equal(clampVolume(0.42), 0.42);
  assert.equal(clampVolume(Number.NaN), DEFAULT_AUDIO_PREFERENCES.musicVolume);
});
test("computeTargetMusicGain respects mute, volume scaling, and automatic dialogue ducking", () => {
  assert.equal(computeTargetMusicGain({ enabled: false, volume: 0.8, ducked: false }), 0);
  assert.equal(computeTargetMusicGain({ enabled: true, volume: 0, ducked: false }), 0);
  const normal = computeTargetMusicGain({ enabled: true, volume: 1, ducked: false });
  const ducked = computeTargetMusicGain({ enabled: true, volume: 1, ducked: true });
  assert.ok(Math.abs(normal - MUSIC_CEILING_GAIN) < 1e-6);
  assert.ok(Math.abs(ducked - MUSIC_CEILING_GAIN * DUCKED_MULTIPLIER) < 1e-6);
  assert.ok(ducked < normal);
});
test("parseAudioPreferences handles invalid JSON and preserves valid user settings", () => {
  assert.deepEqual(parseAudioPreferences(null), DEFAULT_AUDIO_PREFERENCES);
  assert.deepEqual(parseAudioPreferences("{not-json"), DEFAULT_AUDIO_PREFERENCES);
  assert.deepEqual(
    parseAudioPreferences(JSON.stringify({ musicEnabled: false, musicVolume: 0.25 })),
    {
      musicEnabled: false,
      musicVolume: 0.25,
      ambientLabNoiseEnabled: DEFAULT_AUDIO_PREFERENCES.ambientLabNoiseEnabled,
      eveVoiceSynthEnabled: DEFAULT_AUDIO_PREFERENCES.eveVoiceSynthEnabled
    }
  );
  assert.deepEqual(
    parseAudioPreferences(
      JSON.stringify({
        musicEnabled: true,
        musicVolume: 4.5,
        ambientLabNoiseEnabled: true,
        eveVoiceSynthEnabled: false
      })
    ),
    {
      musicEnabled: true,
      musicVolume: 1,
      ambientLabNoiseEnabled: true,
      eveVoiceSynthEnabled: false
    }
  );
});
test("summarizeAudioChannels counts active atmosphere and synth channels accurately", () => {
  assert.deepEqual(
    summarizeAudioChannels(
      {
        musicEnabled: false,
        musicVolume: 0.5,
        ambientLabNoiseEnabled: false,
        eveVoiceSynthEnabled: false
      },
      false
    ),
    {
      activeCount: 0,
      ambientActive: false,
      voiceSynthActive: false,
      musicActive: false,
      sfxActive: false
    }
  );
  assert.deepEqual(
    summarizeAudioChannels(
      {
        musicEnabled: true,
        musicVolume: 0.6,
        ambientLabNoiseEnabled: true,
        eveVoiceSynthEnabled: true
      },
      true
    ),
    {
      activeCount: 4,
      ambientActive: true,
      voiceSynthActive: true,
      musicActive: true,
      sfxActive: true
    }
  );
});
test("all 4 musical stage tracks point to static MP3 assets", () => {
  for (const stage of [1, 2, 3, 4]) {
    assert.match(SOUNDTRACK_TRACKS[stage].url, /^\/assets\/audio\/stage[1-4]_.*\.mp3$/);
  }
});
