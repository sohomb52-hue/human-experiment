import {
  clampVolume,
  computeTargetMusicGain,
  DEFAULT_AUDIO_PREFERENCES,
  DUCKED_MULTIPLIER,
  parseAudioPreferences,
  SOUNDTRACK_TRACKS
} from "./soundtrackState.js";
const LEGACY_AUDIO_PREFS_KEY = "the_human_experiment_audio_v1";
function getScopedAudioKey(uid) {
  const safeScope = typeof uid === "string" && uid.trim()
    ? uid.trim().replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 128)
    : "guest";
  return `humanExperiment_audio_${safeScope}`;
}
class LabAudioEngine {
  ctx = null;
  sfxGain = null;
  voiceSynthGain = null;
  ambientGain = null;
  ambientNodes = null;
  ambientPingTimer = null;
  ambientStopTimer = null;
  analyser = null;
  freqBuffer = null;
  // Dedicated music bus: stageGain -> musicBus -> musicDuckGain -> musicFadeGain -> destination
  musicBus = null;
  musicDuckGain = null;
  musicFadeGain = null;
  sfxEnabled = false;
  userScope = null;
  prefs = { ...DEFAULT_AUDIO_PREFERENCES };
  currentStage = 1;
  dialogueDucked = false;
  voicePulseDuckUntil = 0;
  voicePulseTimer = null;
  fadeOutStopTimer = null;
  crossfadeCleanupTimers = /* @__PURE__ */ new Set();
  activeVoice = null;
  bufferCache = /* @__PURE__ */ new Map();
  loadingPromises = /* @__PURE__ */ new Map();
  autoplayArmed = false;
  unlockListenersAttached = false;
  disposed = false;
  listeners = /* @__PURE__ */ new Set();
  constructor() {
    this.loadScopedPreferences(null);
  }
  loadScopedPreferences(uid) {
    this.userScope = uid || null;
    if (typeof window === "undefined") {
      this.prefs = { ...DEFAULT_AUDIO_PREFERENCES };
      return;
    }
    try {
      window.localStorage.removeItem(LEGACY_AUDIO_PREFS_KEY);
      const raw = window.localStorage.getItem(getScopedAudioKey(this.userScope));
      this.prefs = parseAudioPreferences(raw);
    } catch {
      this.prefs = { ...DEFAULT_AUDIO_PREFERENCES };
    }
  }
  setUserScope(uid) {
    const nextScope = uid || null;
    if (this.userScope === nextScope) return;
    this.loadScopedPreferences(nextScope);
    this.syncMusicTargetGain(0.18);
    if (!this.prefs.musicEnabled && this.activeVoice) {
      this.fadeOutAndStopMusic(0.35);
    }
    if (this.prefs.ambientLabNoiseEnabled) {
      void this.startAmbientLabNoise(0.5);
    } else {
      this.stopAmbientLabNoise(0.35);
    }
    this.syncVoiceSynthGain(0.08);
    this.emitChange();
  }
  subscribe(listener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  emitChange() {
    for (const listener of this.listeners) {
      listener();
    }
  }
  persistPreferences() {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(getScopedAudioKey(this.userScope), JSON.stringify(this.prefs));
    } catch {
    }
  }
  // ---- SFX toggle (synced with SubjectProfile.soundEnabled) ----
  setEnabled(value) {
    this.sfxEnabled = value;
    if (this.sfxGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setValueAtTime(this.sfxGain.gain.value, now);
      this.sfxGain.gain.linearRampToValueAtTime(value ? 1 : 0, now + 0.08);
    }
    this.emitChange();
  }
  isEnabled() {
    return this.sfxEnabled;
  }
  // ---- Soundtrack state & interactive controls ----
  getAudioPreferences() {
    return { ...this.prefs };
  }
  getCurrentMusicalStage() {
    return this.currentStage;
  }
  isMusicPlaying() {
    return Boolean(
      this.prefs.musicEnabled && this.prefs.musicVolume > 0 && this.ctx && this.ctx.state === "running" && this.activeVoice
    );
  }
  setMusicEnabled(enabled) {
    if (this.prefs.musicEnabled === enabled) return;
    this.prefs = { ...this.prefs, musicEnabled: enabled };
    this.persistPreferences();
    this.emitChange();
    if (enabled) {
      if (this.fadeOutStopTimer !== null && typeof window !== "undefined") {
        window.clearTimeout(this.fadeOutStopTimer);
        this.fadeOutStopTimer = null;
      }
      void this.ensureStartedWithFadeIn(1.2);
    } else {
      this.fadeOutAndStopMusic(0.55);
    }
  }
  setMusicVolume(volume) {
    const nextVolume = clampVolume(volume);
    if (Math.abs(this.prefs.musicVolume - nextVolume) < 1e-3) return;
    this.prefs = { ...this.prefs, musicVolume: nextVolume };
    this.persistPreferences();
    this.syncMusicTargetGain(0.14);
    if (this.prefs.musicEnabled && nextVolume > 0 && !this.activeVoice) {
      void this.ensureStartedWithFadeIn(0.8);
    }
    this.emitChange();
  }
  setAmbientLabNoiseEnabled(enabled) {
    const nextEnabled = Boolean(enabled);
    if (this.prefs.ambientLabNoiseEnabled === nextEnabled) return;
    this.prefs = { ...this.prefs, ambientLabNoiseEnabled: nextEnabled };
    this.persistPreferences();
    this.emitChange();
    if (nextEnabled) {
      void this.startAmbientLabNoise(0.65);
    } else {
      this.stopAmbientLabNoise(0.4);
    }
  }
  setEveVoiceSynthEnabled(enabled) {
    const nextEnabled = Boolean(enabled);
    if (this.prefs.eveVoiceSynthEnabled === nextEnabled) return;
    this.prefs = { ...this.prefs, eveVoiceSynthEnabled: nextEnabled };
    this.persistPreferences();
    this.syncVoiceSynthGain(0.08);
    this.emitChange();
    if (nextEnabled) {
      this.playEveVoiceSynthPreview();
    }
  }
  syncVoiceSynthGain(rampSec = 0.08) {
    if (!this.ctx || !this.voiceSynthGain) return;
    const now = this.ctx.currentTime;
    const target = this.prefs.eveVoiceSynthEnabled ? 1 : 0;
    this.voiceSynthGain.gain.cancelScheduledValues(now);
    this.voiceSynthGain.gain.setValueAtTime(this.voiceSynthGain.gain.value, now);
    this.voiceSynthGain.gain.linearRampToValueAtTime(target, now + rampSec);
  }
  setMusicalStage(stage) {
    if (this.currentStage === stage) return;
    this.currentStage = stage;
    this.emitChange();
    if (this.prefs.musicEnabled && this.ctx && this.ctx.state === "running") {
      void this.crossfadeToStage(stage, 2.2);
    }
  }
  setDialogueDucked(ducked) {
    if (this.dialogueDucked === ducked) return;
    this.dialogueDucked = ducked;
    this.syncDuckGain();
  }
  triggerTemporaryVoiceDuck(durationMs = 1550) {
    if (typeof window === "undefined") return;
    const nowMs = Date.now();
    this.voicePulseDuckUntil = Math.max(this.voicePulseDuckUntil, nowMs + durationMs);
    this.syncDuckGain();
    if (this.voicePulseTimer !== null) {
      window.clearTimeout(this.voicePulseTimer);
    }
    this.voicePulseTimer = window.setTimeout(() => {
      this.voicePulseTimer = null;
      if (Date.now() >= this.voicePulseDuckUntil) {
        this.syncDuckGain();
      }
    }, durationMs + 40);
  }
  isEffectivelyDucked() {
    return this.dialogueDucked || Date.now() < this.voicePulseDuckUntil;
  }
  syncDuckGain() {
    if (!this.ctx || !this.musicDuckGain) return;
    const now = this.ctx.currentTime;
    const target = this.isEffectivelyDucked() ? DUCKED_MULTIPLIER : 1;
    const rampSec = target < this.musicDuckGain.gain.value ? 0.28 : 0.9;
    this.musicDuckGain.gain.cancelScheduledValues(now);
    this.musicDuckGain.gain.setValueAtTime(this.musicDuckGain.gain.value, now);
    this.musicDuckGain.gain.linearRampToValueAtTime(target, now + rampSec);
  }
  syncMusicTargetGain(rampSec = 0.25) {
    if (!this.ctx || !this.musicFadeGain) return;
    const now = this.ctx.currentTime;
    const target = computeTargetMusicGain({
      enabled: this.prefs.musicEnabled,
      volume: this.prefs.musicVolume,
      ducked: false
      // Ducking is applied separately via musicDuckGain for clean decoupling
    });
    this.musicFadeGain.gain.cancelScheduledValues(now);
    this.musicFadeGain.gain.setValueAtTime(this.musicFadeGain.gain.value, now);
    this.musicFadeGain.gain.linearRampToValueAtTime(target, now + rampSec);
  }
  // ---- AudioContext & routing ----
  ensureContext() {
    if (this.disposed || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 1 : 0;
      this.voiceSynthGain = this.ctx.createGain();
      this.voiceSynthGain.gain.value = this.prefs.eveVoiceSynthEnabled ? 1 : 0;
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.analyser.smoothingTimeConstant = 0.72;
      this.freqBuffer = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      this.sfxGain.connect(this.analyser);
      this.voiceSynthGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0;
      this.ambientGain.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 1;
      this.musicDuckGain = this.ctx.createGain();
      this.musicDuckGain.gain.value = this.isEffectivelyDucked() ? DUCKED_MULTIPLIER : 1;
      this.musicFadeGain = this.ctx.createGain();
      this.musicFadeGain.gain.value = 0;
      this.musicBus.connect(this.musicDuckGain);
      this.musicDuckGain.connect(this.musicFadeGain);
      this.musicFadeGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }
  // ---- Autoplay compliance & gentle fade-in on load ----
  armAutoplayUnlock() {
    if (typeof window === "undefined") return;
    this.disposed = false;
    if (!this.autoplayArmed) {
      this.autoplayArmed = true;
      if (this.prefs.musicEnabled || this.prefs.ambientLabNoiseEnabled) {
        this.attachUnlockListeners();
        void this.tryImmediateAutoplay();
      }
    }
    if (!this.unlockListenersAttached) {
      this.attachUnlockListeners();
    }
  }
  async tryImmediateAutoplay() {
    if (typeof navigator !== "undefined" && "userActivation" in navigator && navigator.userActivation && !navigator.userActivation.hasBeenActive) {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        return;
      }
    }
    if (ctx.state === "running") {
      if (this.prefs.musicEnabled) {
        await this.ensureStartedWithFadeIn(1.6);
      }
      if (this.prefs.ambientLabNoiseEnabled) {
        await this.startAmbientLabNoise(1.2);
      }
    }
  }
  handleUserGestureUnlock = () => {
    if (this.disposed) return;
    this.removeUnlockListeners();
    if (this.prefs.musicEnabled) {
      void this.ensureStartedWithFadeIn(1.5);
    }
    if (this.prefs.ambientLabNoiseEnabled) {
      void this.startAmbientLabNoise(1.2);
    }
  };
  attachUnlockListeners() {
    if (typeof window === "undefined" || this.unlockListenersAttached) return;
    this.unlockListenersAttached = true;
    window.addEventListener("pointerdown", this.handleUserGestureUnlock, { passive: true, capture: true });
    window.addEventListener("keydown", this.handleUserGestureUnlock, { passive: true, capture: true });
    window.addEventListener("touchstart", this.handleUserGestureUnlock, { passive: true, capture: true });
  }
  removeUnlockListeners() {
    if (typeof window === "undefined" || !this.unlockListenersAttached) return;
    this.unlockListenersAttached = false;
    window.removeEventListener("pointerdown", this.handleUserGestureUnlock, { capture: true });
    window.removeEventListener("keydown", this.handleUserGestureUnlock, { capture: true });
    window.removeEventListener("touchstart", this.handleUserGestureUnlock, { capture: true });
  }
  // ---- Asset fetching & decoding ----
  async loadStageBuffer(stage) {
    if (this.disposed) return null;
    const cached = this.bufferCache.get(stage);
    if (cached) return cached;
    const existingPromise = this.loadingPromises.get(stage);
    if (existingPromise) return existingPromise;
    const ctx = this.ensureContext();
    if (!ctx) return null;
    const promise = (async () => {
      try {
        const track = SOUNDTRACK_TRACKS[stage];
        const response = await fetch(track.url);
        if (!response.ok) return null;
        const arrayBuffer = await response.arrayBuffer();
        if (this.disposed) return null;
        const decoded = await ctx.decodeAudioData(arrayBuffer);
        this.bufferCache.set(stage, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.loadingPromises.delete(stage);
      }
    })();
    this.loadingPromises.set(stage, promise);
    return promise;
  }
  prefetchAdjacentStages(stage) {
    const nextStage = Math.min(4, stage + 1);
    if (nextStage !== stage && !this.bufferCache.has(nextStage)) {
      void this.loadStageBuffer(nextStage);
    }
  }
  async ensureStartedWithFadeIn(fadeSec = 1.4) {
    if (this.disposed || !this.prefs.musicEnabled || this.prefs.musicVolume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        return;
      }
    }
    if (ctx.state !== "running" || !this.prefs.musicEnabled) return;
    if (this.activeVoice && this.activeVoice.stage === this.currentStage) {
      this.syncMusicTargetGain(fadeSec);
      this.emitChange();
      return;
    }
    await this.crossfadeToStage(this.currentStage, this.activeVoice ? 2 : fadeSec);
    this.syncMusicTargetGain(fadeSec);
    this.emitChange();
  }
  async crossfadeToStage(targetStage, fadeSec = 2.2) {
    if (this.disposed || !this.prefs.musicEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.musicBus || !this.musicFadeGain) return;
    const buffer = await this.loadStageBuffer(targetStage);
    if (!buffer || this.disposed || !this.prefs.musicEnabled || this.currentStage !== targetStage) {
      return;
    }
    if (this.activeVoice?.stage === targetStage) {
      return;
    }
    const now = ctx.currentTime;
    const incomingGain = ctx.createGain();
    incomingGain.gain.setValueAtTime(1e-4, now);
    incomingGain.connect(this.musicBus);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const padTrim = Math.min(0.045, buffer.duration * 0.02);
    source.loopStart = padTrim;
    source.loopEnd = Math.max(padTrim + 0.25, buffer.duration - padTrim);
    source.connect(incomingGain);
    source.start(now, padTrim);
    const outgoing = this.activeVoice;
    this.activeVoice = { stage: targetStage, source, stageGain: incomingGain };
    if (outgoing) {
      outgoing.stageGain.gain.cancelScheduledValues(now);
      outgoing.stageGain.gain.setValueAtTime(outgoing.stageGain.gain.value, now);
      outgoing.stageGain.gain.linearRampToValueAtTime(1e-4, now + fadeSec);
      incomingGain.gain.linearRampToValueAtTime(1, now + fadeSec);
      if (typeof window !== "undefined") {
        const cleanupId = window.setTimeout(() => {
          this.crossfadeCleanupTimers.delete(cleanupId);
          try {
            outgoing.source.stop();
          } catch {
          }
          outgoing.source.disconnect();
          outgoing.stageGain.disconnect();
        }, Math.ceil((fadeSec + 0.15) * 1e3));
        this.crossfadeCleanupTimers.add(cleanupId);
      }
    } else {
      incomingGain.gain.setValueAtTime(1, now);
      const targetGain = computeTargetMusicGain({
        enabled: this.prefs.musicEnabled,
        volume: this.prefs.musicVolume,
        ducked: false
      });
      this.musicFadeGain.gain.cancelScheduledValues(now);
      this.musicFadeGain.gain.setValueAtTime(1e-4, now);
      this.musicFadeGain.gain.linearRampToValueAtTime(targetGain, now + fadeSec);
    }
    this.prefetchAdjacentStages(targetStage);
    this.emitChange();
  }
  fadeOutAndStopMusic(fadeSec = 0.55) {
    if (!this.ctx || !this.musicFadeGain) return;
    const now = this.ctx.currentTime;
    this.musicFadeGain.gain.cancelScheduledValues(now);
    this.musicFadeGain.gain.setValueAtTime(this.musicFadeGain.gain.value, now);
    this.musicFadeGain.gain.linearRampToValueAtTime(1e-4, now + fadeSec);
    if (typeof window !== "undefined") {
      if (this.fadeOutStopTimer !== null) {
        window.clearTimeout(this.fadeOutStopTimer);
      }
      this.fadeOutStopTimer = window.setTimeout(() => {
        this.fadeOutStopTimer = null;
        if (!this.prefs.musicEnabled && this.activeVoice) {
          try {
            this.activeVoice.source.stop();
          } catch {
          }
          this.activeVoice.source.disconnect();
          this.activeVoice.stageGain.disconnect();
          this.activeVoice = null;
          this.emitChange();
        }
      }, Math.ceil((fadeSec + 0.1) * 1e3));
    }
  }
  // ---- Procedural Ambient Laboratory Noise Bus ----
  async startAmbientLabNoise(fadeSec = 0.65) {
    if (this.disposed || !this.prefs.ambientLabNoiseEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.ambientGain) return;
    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        return;
      }
    }
    if (this.disposed || !this.prefs.ambientLabNoiseEnabled) return;
    if (this.ambientStopTimer !== null && typeof window !== "undefined") {
      window.clearTimeout(this.ambientStopTimer);
      this.ambientStopTimer = null;
    }

    const now = ctx.currentTime;
    if (!this.ambientNodes) {
      // Layer 1: Sub-chamber filtered brown/pink ventilation air noise
      const loopSec = 4;
      const frameCount = Math.floor(ctx.sampleRate * loopSec);
      const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < frameCount; i += 1) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.03 * white) / 1.03;
        data[i] = lastOut * 2.4;
      }
      // Smooth crossfade seam on loop boundaries
      const seamFrames = Math.min(2048, Math.floor(frameCount * 0.04));
      for (let i = 0; i < seamFrames; i += 1) {
        const t = i / seamFrames;
        data[i] = data[i] * t + data[frameCount - seamFrames + i] * (1 - t);
      }

      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = buffer;
      noiseSource.loop = true;

      const airFilter = ctx.createBiquadFilter();
      airFilter.type = "lowpass";
      airFilter.frequency.setValueAtTime(210, now);
      airFilter.Q.value = 0.65;

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = "sine";
      lfo.frequency.setValueAtTime(0.14, now);
      lfoGain.gain.setValueAtTime(55, now);
      lfo.connect(lfoGain);
      lfoGain.connect(airFilter.frequency);

      const airGain = ctx.createGain();
      airGain.gain.setValueAtTime(0.42, now);

      noiseSource.connect(airFilter);
      airFilter.connect(airGain);
      airGain.connect(this.ambientGain);

      // Layer 2: Cryo/electrical lab containment hum (58Hz + 116Hz harmonic)
      const humOsc = ctx.createOscillator();
      humOsc.type = "sine";
      humOsc.frequency.setValueAtTime(58, now);
      const humGain = ctx.createGain();
      humGain.gain.setValueAtTime(0.022, now);
      humOsc.connect(humGain);
      humGain.connect(this.ambientGain);

      const harmonicOsc = ctx.createOscillator();
      harmonicOsc.type = "triangle";
      harmonicOsc.frequency.setValueAtTime(116, now);
      const harmonicGain = ctx.createGain();
      harmonicGain.gain.setValueAtTime(0.008, now);
      harmonicOsc.connect(harmonicGain);
      harmonicGain.connect(this.ambientGain);

      noiseSource.start(now);
      lfo.start(now);
      humOsc.start(now);
      harmonicOsc.start(now);

      this.ambientNodes = {
        noiseSource,
        airFilter,
        lfo,
        lfoGain,
        airGain,
        humOsc,
        humGain,
        harmonicOsc,
        harmonicGain
      };

      // Layer 3: Subtle facility sensor sonar / relay telemetry micro-ticks
      if (typeof window !== "undefined" && this.ambientPingTimer === null) {
        this.ambientPingTimer = window.setInterval(() => {
          this.playAmbientTelemetryPing();
        }, 5200);
      }
    }

    this.ambientGain.gain.cancelScheduledValues(now);
    this.ambientGain.gain.setValueAtTime(Math.max(1e-4, this.ambientGain.gain.value), now);
    this.ambientGain.gain.linearRampToValueAtTime(0.32, now + fadeSec);
  }
  playAmbientTelemetryPing() {
    if (this.disposed || !this.prefs.ambientLabNoiseEnabled || !this.ctx || !this.ambientGain || this.ctx.state !== "running") {
      return;
    }
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.12);
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1020, now);
    filter.Q.value = 3.2;
    gain.gain.setValueAtTime(1e-4, now);
    gain.gain.linearRampToValueAtTime(0.016, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(1e-4, now + 0.24);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }
  stopAmbientLabNoise(fadeSec = 0.4) {
    if (typeof window !== "undefined" && this.ambientPingTimer !== null) {
      window.clearInterval(this.ambientPingTimer);
      this.ambientPingTimer = null;
    }
    if (!this.ctx || !this.ambientGain) {
      this.teardownAmbientNodes();
      return;
    }
    const now = this.ctx.currentTime;
    this.ambientGain.gain.cancelScheduledValues(now);
    this.ambientGain.gain.setValueAtTime(this.ambientGain.gain.value, now);
    this.ambientGain.gain.linearRampToValueAtTime(1e-4, now + fadeSec);
    if (typeof window !== "undefined") {
      if (this.ambientStopTimer !== null) {
        window.clearTimeout(this.ambientStopTimer);
      }
      this.ambientStopTimer = window.setTimeout(() => {
        this.ambientStopTimer = null;
        if (!this.prefs.ambientLabNoiseEnabled) {
          this.teardownAmbientNodes();
        }
      }, Math.ceil((fadeSec + 0.08) * 1e3));
    } else {
      this.teardownAmbientNodes();
    }
  }
  teardownAmbientNodes() {
    if (!this.ambientNodes) return;
    const nodes = this.ambientNodes;
    this.ambientNodes = null;
    for (const src of [nodes.noiseSource, nodes.lfo, nodes.humOsc, nodes.harmonicOsc]) {
      try {
        src.stop();
      } catch {
      }
      try {
        src.disconnect();
      } catch {
      }
    }
    for (const node of [nodes.airFilter, nodes.lfoGain, nodes.airGain, nodes.humGain, nodes.harmonicGain]) {
      try {
        node.disconnect();
      } catch {
      }
    }
  }
  // ---- SFX & E.V.E. Voice Synthesis ----
  getSfxDestination() {
    if (!this.sfxEnabled || this.disposed) return null;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return null;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {
      });
    }
    return { ctx, destination: this.sfxGain };
  }
  getVoiceSynthDestination() {
    if (!this.prefs.eveVoiceSynthEnabled || this.disposed) return null;
    const ctx = this.ensureContext();
    if (!ctx || !this.voiceSynthGain) return null;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {
      });
    }
    return { ctx, destination: this.voiceSynthGain };
  }
  /**
   * Returns normalized 0..1 amplitude from the active E.V.E. SFX/Voice AnalyserNode.
   * Returns 0 immediately if both SFX and Voice Synth are disabled or idle.
   */
  getAudioAmplitude() {
    if ((!this.sfxEnabled && !this.prefs.eveVoiceSynthEnabled) || !this.ctx || this.ctx.state !== "running" || !this.analyser || !this.freqBuffer) {
      return 0;
    }
    this.analyser.getByteFrequencyData(this.freqBuffer);
    let sum = 0;
    for (let i = 0; i < this.freqBuffer.length; i += 1) {
      sum += this.freqBuffer[i];
    }
    const avg = sum / (this.freqBuffer.length * 255);
    return Math.min(1, avg * 3.2);
  }
  playClick() {
    const audio = this.getSfxDestination();
    if (!audio) return;
    const { ctx, destination } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.045);
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.045);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }
  playBootActivation() {
    const audio = this.getSfxDestination();
    if (!audio) return;
    const { ctx, destination } = audio;
    const now = ctx.currentTime;
    const freqs = [220, 330, 440, 660];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, now + idx * 0.08);
      gain.gain.setValueAtTime(1e-3, now + idx * 0.08);
      gain.gain.linearRampToValueAtTime(0.035, now + idx * 0.08 + 0.03);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + idx * 0.08 + 0.28);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.3);
    });
  }
  playAlertShift() {
    const audio = this.getSfxDestination();
    if (!audio) return;
    const { ctx, destination } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.linearRampToValueAtTime(240, now + 0.25);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.28);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }
  playEveVoicePulse(intensity = 0.7) {
    this.triggerTemporaryVoiceDuck(1550);
    const audio = this.getVoiceSynthDestination();
    if (!audio) return;
    const { ctx, destination } = audio;
    const now = ctx.currentTime;
    const syllables = [
      { offset: 0, baseFreq: 178 + intensity * 26, formant: 760, dur: 0.11 },
      { offset: 0.12, baseFreq: 214 + intensity * 32, formant: 1120, dur: 0.13 },
      { offset: 0.27, baseFreq: 162 + intensity * 18, formant: 680, dur: 0.16 }
    ];
    const peakGain = 0.042 * Math.max(0.45, Math.min(1.15, intensity));

    syllables.forEach((syl) => {
      const start = now + syl.offset;
      const carrier = ctx.createOscillator();
      const subOsc = ctx.createOscillator();
      const modOsc = ctx.createOscillator();
      const modGain = ctx.createGain();
      const formantFilter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      carrier.type = "triangle";
      carrier.frequency.setValueAtTime(syl.baseFreq, start);
      carrier.frequency.exponentialRampToValueAtTime(syl.baseFreq * 1.14, start + syl.dur);

      subOsc.type = "sine";
      subOsc.frequency.setValueAtTime(syl.baseFreq * 0.5, start);

      modOsc.type = "sine";
      modOsc.frequency.setValueAtTime(26, start);
      modGain.gain.setValueAtTime(14, start);
      modOsc.connect(modGain);
      modGain.connect(carrier.frequency);

      formantFilter.type = "bandpass";
      formantFilter.frequency.setValueAtTime(syl.formant, start);
      formantFilter.frequency.exponentialRampToValueAtTime(syl.formant * 1.25, start + syl.dur);
      formantFilter.Q.value = 2.4;

      gain.gain.setValueAtTime(1e-4, start);
      gain.gain.linearRampToValueAtTime(peakGain, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(1e-4, start + syl.dur);

      carrier.connect(formantFilter);
      subOsc.connect(formantFilter);
      formantFilter.connect(gain);
      gain.connect(destination);

      carrier.start(start);
      subOsc.start(start);
      modOsc.start(start);
      carrier.stop(start + syl.dur + 0.03);
      subOsc.stop(start + syl.dur + 0.03);
      modOsc.stop(start + syl.dur + 0.03);
    });
  }
  playEveVoiceSynthPreview() {
    this.playEveVoicePulse(0.85);
  }
  playReportComplete() {
    const audio = this.getSfxDestination();
    if (!audio) return;
    const { ctx, destination } = audio;
    const now = ctx.currentTime;
    [392, 523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.035, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + i * 0.09 + 0.35);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.38);
    });
  }
  playGravesNoteCue() {
    const audio = this.getSfxDestination();
    if (!audio) return;
    const { ctx, destination } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(510, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.075);
    gain.gain.setValueAtTime(1e-4, now);
    gain.gain.linearRampToValueAtTime(0.024, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(1e-4, now + 0.09);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }
  playPaperRustle() {
    const audio = this.getSfxDestination();
    if (!audio) return;
    const { ctx, destination } = audio;
    const now = ctx.currentTime;
    const dur = 0.22;
    const frameCount = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i += 1) {
      const env = Math.sin((i / frameCount) * Math.PI);
      channel[i] = (Math.random() * 2 - 1) * env * 0.5;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + dur);
    filter.Q.value = 1.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    noise.start(now);
    noise.stop(now + dur + 0.02);
  }
  playFileStamp() {
    const audio = this.getSfxDestination();
    if (!audio) return;
    const { ctx, destination } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.14);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(now);
    osc.stop(now + 0.18);
    this.playPaperRustle();
  }
  playMonitorPowerOn() {
    const audio = this.getSfxDestination();
    if (!audio) return;
    const { ctx, destination } = audio;
    const now = ctx.currentTime;
    const hum = ctx.createOscillator();
    const humGain = ctx.createGain();
    hum.type = "sine";
    hum.frequency.setValueAtTime(68, now);
    hum.frequency.linearRampToValueAtTime(112, now + 0.35);
    humGain.gain.setValueAtTime(0.001, now);
    humGain.gain.linearRampToValueAtTime(0.045, now + 0.06);
    humGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    hum.connect(humGain);
    humGain.connect(destination);
    hum.start(now);
    hum.stop(now + 0.58);

    const chirp = ctx.createOscillator();
    const chirpGain = ctx.createGain();
    chirp.type = "sine";
    chirp.frequency.setValueAtTime(1750, now);
    chirp.frequency.exponentialRampToValueAtTime(920, now + 0.12);
    chirpGain.gain.setValueAtTime(0.018, now);
    chirpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    chirp.connect(chirpGain);
    chirpGain.connect(destination);
    chirp.start(now);
    chirp.stop(now + 0.15);
  }
  playInterferenceGlitch() {
    const audio = this.getSfxDestination();
    if (!audio) return;
    const { ctx, destination } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const outGain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.linearRampToValueAtTime(180, now + 0.18);
    mod.type = "square";
    mod.frequency.setValueAtTime(48, now);
    modGain.gain.value = 140;
    mod.connect(modGain);
    modGain.connect(osc.frequency);
    outGain.gain.setValueAtTime(0.024, now);
    outGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(outGain);
    outGain.connect(destination);
    mod.start(now);
    osc.start(now);
    mod.stop(now + 0.24);
    osc.stop(now + 0.24);
  }
  playCinematicImpact() {
    const audio = this.getSfxDestination();
    if (!audio) return;
    const { ctx, destination } = audio;
    const now = ctx.currentTime;
    const sub = ctx.createOscillator();
    const gain = ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(96, now);
    sub.frequency.exponentialRampToValueAtTime(36, now + 0.65);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.095, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    sub.connect(gain);
    gain.connect(destination);
    sub.start(now);
    sub.stop(now + 0.75);
  }
  speakComicLine(text, onFinished) {
    if (this.prefs.eveVoiceSynthEnabled) {
      this.playEveVoicePulse(0.55);
    }
    if (typeof window === "undefined" || !("speechSynthesis" in window) || typeof window.SpeechSynthesisUtterance !== "function") {
      return false;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new window.SpeechSynthesisUtterance(text);
      utterance.rate = 0.94;
      utterance.pitch = 0.88;
      utterance.volume = 0.82;
      this.setDialogueDucked(true);
      utterance.onend = () => {
        this.setDialogueDucked(false);
        if (typeof onFinished === "function") onFinished();
      };
      utterance.onerror = () => {
        this.setDialogueDucked(false);
        if (typeof onFinished === "function") onFinished();
      };
      window.speechSynthesis.speak(utterance);
      return true;
    } catch {
      this.setDialogueDucked(false);
      return false;
    }
  }
  stopComicSpeech() {
    this.setDialogueDucked(false);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
      }
    }
  }
  // ---- Proper cleanup when leaving the app ----
  dispose() {
    this.disposed = true;
    this.stopComicSpeech();
    this.removeUnlockListeners();
    if (typeof window !== "undefined") {
      if (this.voicePulseTimer !== null) {
        window.clearTimeout(this.voicePulseTimer);
        this.voicePulseTimer = null;
      }
      if (this.fadeOutStopTimer !== null) {
        window.clearTimeout(this.fadeOutStopTimer);
        this.fadeOutStopTimer = null;
      }
      if (this.ambientPingTimer !== null) {
        window.clearInterval(this.ambientPingTimer);
        this.ambientPingTimer = null;
      }
      if (this.ambientStopTimer !== null) {
        window.clearTimeout(this.ambientStopTimer);
        this.ambientStopTimer = null;
      }
      for (const id of this.crossfadeCleanupTimers) {
        window.clearTimeout(id);
      }
      this.crossfadeCleanupTimers.clear();
    }
    this.teardownAmbientNodes();
    if (this.activeVoice) {
      try {
        this.activeVoice.source.stop();
      } catch {
      }
      this.activeVoice.source.disconnect();
      this.activeVoice.stageGain.disconnect();
      this.activeVoice = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {
      });
      this.ctx = null;
    }
    this.listeners.clear();
  }
}
const labAudio = new LabAudioEngine();
export {
  labAudio
};
