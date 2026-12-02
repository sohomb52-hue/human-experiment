import {
  clampVolume,
  computeTargetMusicGain,
  DEFAULT_AUDIO_PREFERENCES,
  DUCKED_MULTIPLIER,
  parseAudioPreferences,
  SOUNDTRACK_TRACKS,
  type AudioPreferences,
  type MusicalStage,
} from './soundtrackState';

const AUDIO_PREFS_STORAGE_KEY = 'the_human_experiment_audio_v1';

interface ActiveStageVoice {
  stage: MusicalStage;
  source: AudioBufferSourceNode;
  stageGain: GainNode;
}

class LabAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBuffer: Uint8Array<ArrayBuffer> | null = null;

  // Dedicated music bus: stageGain -> musicBus -> musicDuckGain -> musicFadeGain -> destination
  private musicBus: GainNode | null = null;
  private musicDuckGain: GainNode | null = null;
  private musicFadeGain: GainNode | null = null;

  private sfxEnabled = false;
  private prefs: AudioPreferences = { ...DEFAULT_AUDIO_PREFERENCES };
  private currentStage: MusicalStage = 1;
  private dialogueDucked = false;
  private voicePulseDuckUntil = 0;
  private voicePulseTimer: number | null = null;
  private fadeOutStopTimer: number | null = null;
  private crossfadeCleanupTimers = new Set<number>();

  private activeVoice: ActiveStageVoice | null = null;
  private bufferCache = new Map<MusicalStage, AudioBuffer>();
  private loadingPromises = new Map<MusicalStage, Promise<AudioBuffer | null>>();

  private autoplayArmed = false;
  private unlockListenersAttached = false;
  private disposed = false;
  private listeners = new Set<() => void>();

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.prefs = parseAudioPreferences(window.localStorage.getItem(AUDIO_PREFS_STORAGE_KEY));
      } catch {
        this.prefs = { ...DEFAULT_AUDIO_PREFERENCES };
      }
    }
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitChange() {
    for (const listener of this.listeners) {
      listener();
    }
  }

  private persistPreferences() {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(AUDIO_PREFS_STORAGE_KEY, JSON.stringify(this.prefs));
    } catch {
      // Ignore storage quota or private-mode errors safely.
    }
  }

  // ---- SFX toggle (synced with SubjectProfile.soundEnabled) ----

  setEnabled(value: boolean) {
    this.sfxEnabled = value;
    if (this.sfxGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setValueAtTime(this.sfxGain.gain.value, now);
      this.sfxGain.gain.linearRampToValueAtTime(value ? 1.0 : 0.0, now + 0.08);
    }
    this.emitChange();
  }

  isEnabled(): boolean {
    return this.sfxEnabled;
  }

  // ---- Soundtrack state & interactive controls ----

  getAudioPreferences(): AudioPreferences {
    return { ...this.prefs };
  }

  getCurrentMusicalStage(): MusicalStage {
    return this.currentStage;
  }

  isMusicPlaying(): boolean {
    return Boolean(
      this.prefs.musicEnabled &&
        this.prefs.musicVolume > 0 &&
        this.ctx &&
        this.ctx.state === 'running' &&
        this.activeVoice,
    );
  }

  setMusicEnabled(enabled: boolean) {
    if (this.prefs.musicEnabled === enabled) return;
    this.prefs = { ...this.prefs, musicEnabled: enabled };
    this.persistPreferences();
    this.emitChange();

    if (enabled) {
      if (this.fadeOutStopTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(this.fadeOutStopTimer);
        this.fadeOutStopTimer = null;
      }
      void this.ensureStartedWithFadeIn(1.2);
    } else {
      this.fadeOutAndStopMusic(0.55);
    }
  }

  setMusicVolume(volume: number) {
    const nextVolume = clampVolume(volume);
    if (Math.abs(this.prefs.musicVolume - nextVolume) < 0.001) return;
    this.prefs = { ...this.prefs, musicVolume: nextVolume };
    this.persistPreferences();
    this.syncMusicTargetGain(0.14);
    if (this.prefs.musicEnabled && nextVolume > 0 && !this.activeVoice) {
      void this.ensureStartedWithFadeIn(0.8);
    }
    this.emitChange();
  }

  setMusicalStage(stage: MusicalStage) {
    if (this.currentStage === stage) return;
    this.currentStage = stage;
    this.emitChange();

    if (this.prefs.musicEnabled && this.ctx && this.ctx.state === 'running') {
      void this.crossfadeToStage(stage, 2.2);
    }
  }

  setDialogueDucked(ducked: boolean) {
    if (this.dialogueDucked === ducked) return;
    this.dialogueDucked = ducked;
    this.syncDuckGain();
  }

  private triggerTemporaryVoiceDuck(durationMs = 1550) {
    if (typeof window === 'undefined') return;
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

  private isEffectivelyDucked(): boolean {
    return this.dialogueDucked || Date.now() < this.voicePulseDuckUntil;
  }

  private syncDuckGain() {
    if (!this.ctx || !this.musicDuckGain) return;
    const now = this.ctx.currentTime;
    const target = this.isEffectivelyDucked() ? DUCKED_MULTIPLIER : 1.0;
    const rampSec = target < this.musicDuckGain.gain.value ? 0.28 : 0.9;
    this.musicDuckGain.gain.cancelScheduledValues(now);
    this.musicDuckGain.gain.setValueAtTime(this.musicDuckGain.gain.value, now);
    this.musicDuckGain.gain.linearRampToValueAtTime(target, now + rampSec);
  }

  private syncMusicTargetGain(rampSec = 0.25) {
    if (!this.ctx || !this.musicFadeGain) return;
    const now = this.ctx.currentTime;
    const target = computeTargetMusicGain({
      enabled: this.prefs.musicEnabled,
      volume: this.prefs.musicVolume,
      ducked: false, // Ducking is applied separately via musicDuckGain for clean decoupling
    });
    this.musicFadeGain.gain.cancelScheduledValues(now);
    this.musicFadeGain.gain.setValueAtTime(this.musicFadeGain.gain.value, now);
    this.musicFadeGain.gain.linearRampToValueAtTime(target, now + rampSec);
  }

  // ---- AudioContext & routing ----

  private ensureContext(): AudioContext | null {
    if (this.disposed || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();

      // SFX & E.V.E. voice pulse bus -> AnalyserNode -> Destination
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 1.0 : 0.0;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.analyser.smoothingTimeConstant = 0.72;
      this.freqBuffer = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.sfxGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      // Adaptive Soundtrack bus -> DuckGain -> FadeGain -> Destination
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 1.0;

      this.musicDuckGain = this.ctx.createGain();
      this.musicDuckGain.gain.value = this.isEffectivelyDucked() ? DUCKED_MULTIPLIER : 1.0;

      this.musicFadeGain = this.ctx.createGain();
      this.musicFadeGain.gain.value = 0.0;

      this.musicBus.connect(this.musicDuckGain);
      this.musicDuckGain.connect(this.musicFadeGain);
      this.musicFadeGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  // ---- Autoplay compliance & gentle fade-in on load ----

  armAutoplayUnlock() {
    if (typeof window === 'undefined') return;
    this.disposed = false;

    if (!this.autoplayArmed) {
      this.autoplayArmed = true;
      // Non-blocking preload of Stage 1 audio bytes into browser HTTP cache
      if (this.prefs.musicEnabled) {
        this.attachUnlockListeners();
        void this.tryImmediateAutoplay();
      }
    }

    if (!this.unlockListenersAttached) {
      this.attachUnlockListeners();
    }
  }

  private async tryImmediateAutoplay() {
    if (
      typeof navigator !== 'undefined' &&
      'userActivation' in navigator &&
      navigator.userActivation &&
      !navigator.userActivation.hasBeenActive
    ) {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return;
      }
    }
    if (ctx.state === 'running' && this.prefs.musicEnabled) {
      await this.ensureStartedWithFadeIn(1.6);
    }
  }

  private handleUserGestureUnlock = () => {
    if (this.disposed) return;
    this.removeUnlockListeners();
    if (this.prefs.musicEnabled) {
      void this.ensureStartedWithFadeIn(1.5);
    }
  };

  private attachUnlockListeners() {
    if (typeof window === 'undefined' || this.unlockListenersAttached) return;
    this.unlockListenersAttached = true;
    window.addEventListener('pointerdown', this.handleUserGestureUnlock, { passive: true, capture: true });
    window.addEventListener('keydown', this.handleUserGestureUnlock, { passive: true, capture: true });
    window.addEventListener('touchstart', this.handleUserGestureUnlock, { passive: true, capture: true });
  }

  private removeUnlockListeners() {
    if (typeof window === 'undefined' || !this.unlockListenersAttached) return;
    this.unlockListenersAttached = false;
    window.removeEventListener('pointerdown', this.handleUserGestureUnlock, { capture: true });
    window.removeEventListener('keydown', this.handleUserGestureUnlock, { capture: true });
    window.removeEventListener('touchstart', this.handleUserGestureUnlock, { capture: true });
  }

  // ---- Asset fetching & decoding ----

  private async loadStageBuffer(stage: MusicalStage): Promise<AudioBuffer | null> {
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

  private prefetchAdjacentStages(stage: MusicalStage) {
    const nextStage = Math.min(4, stage + 1) as MusicalStage;
    if (nextStage !== stage && !this.bufferCache.has(nextStage)) {
      void this.loadStageBuffer(nextStage);
    }
  }

  private async ensureStartedWithFadeIn(fadeSec = 1.4) {
    if (this.disposed || !this.prefs.musicEnabled || this.prefs.musicVolume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return;
      }
    }
    if (ctx.state !== 'running' || !this.prefs.musicEnabled) return;

    if (this.activeVoice && this.activeVoice.stage === this.currentStage) {
      this.syncMusicTargetGain(fadeSec);
      this.emitChange();
      return;
    }

    await this.crossfadeToStage(this.currentStage, this.activeVoice ? 2.0 : fadeSec);
    this.syncMusicTargetGain(fadeSec);
    this.emitChange();
  }

  private async crossfadeToStage(targetStage: MusicalStage, fadeSec = 2.2) {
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
    incomingGain.gain.setValueAtTime(0.0001, now);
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
      outgoing.stageGain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);

      incomingGain.gain.linearRampToValueAtTime(1.0, now + fadeSec);

      if (typeof window !== 'undefined') {
        const cleanupId = window.setTimeout(() => {
          this.crossfadeCleanupTimers.delete(cleanupId);
          try {
            outgoing.source.stop();
          } catch {
            // Already stopped
          }
          outgoing.source.disconnect();
          outgoing.stageGain.disconnect();
        }, Math.ceil((fadeSec + 0.15) * 1000));
        this.crossfadeCleanupTimers.add(cleanupId);
      }
    } else {
      incomingGain.gain.setValueAtTime(1.0, now);
      const targetGain = computeTargetMusicGain({
        enabled: this.prefs.musicEnabled,
        volume: this.prefs.musicVolume,
        ducked: false,
      });
      this.musicFadeGain.gain.cancelScheduledValues(now);
      this.musicFadeGain.gain.setValueAtTime(0.0001, now);
      this.musicFadeGain.gain.linearRampToValueAtTime(targetGain, now + fadeSec);
    }

    this.prefetchAdjacentStages(targetStage);
    this.emitChange();
  }

  private fadeOutAndStopMusic(fadeSec = 0.55) {
    if (!this.ctx || !this.musicFadeGain) return;
    const now = this.ctx.currentTime;
    this.musicFadeGain.gain.cancelScheduledValues(now);
    this.musicFadeGain.gain.setValueAtTime(this.musicFadeGain.gain.value, now);
    this.musicFadeGain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);

    if (typeof window !== 'undefined') {
      if (this.fadeOutStopTimer !== null) {
        window.clearTimeout(this.fadeOutStopTimer);
      }
      this.fadeOutStopTimer = window.setTimeout(() => {
        this.fadeOutStopTimer = null;
        if (!this.prefs.musicEnabled && this.activeVoice) {
          try {
            this.activeVoice.source.stop();
          } catch {
            // Already stopped
          }
          this.activeVoice.source.disconnect();
          this.activeVoice.stageGain.disconnect();
          this.activeVoice = null;
          this.emitChange();
        }
      }, Math.ceil((fadeSec + 0.1) * 1000));
    }
  }

  // ---- SFX & E.V.E. Voice Synthesis ----

  private getSfxDestination(): { ctx: AudioContext; destination: AudioNode } | null {
    if (!this.sfxEnabled || this.disposed) return null;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return null;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    return { ctx, destination: this.sfxGain };
  }

  /**
   * Returns normalized 0..1 amplitude from the active E.V.E. SFX/Voice AnalyserNode.
   * Returns 0 immediately if SFX audio is disabled or idle.
   */
  getAudioAmplitude(): number {
    if (
      !this.sfxEnabled ||
      !this.ctx ||
      this.ctx.state !== 'running' ||
      !this.analyser ||
      !this.freqBuffer
    ) {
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
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.045);
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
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
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.08);
      gain.gain.setValueAtTime(0.001, now + idx * 0.08);
      gain.gain.linearRampToValueAtTime(0.035, now + idx * 0.08 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.28);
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
    osc.type = 'sine';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.linearRampToValueAtTime(240, now + 0.25);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playEveVoicePulse(intensity = 0.7) {
    this.triggerTemporaryVoiceDuck(1550);
    const audio = this.getSfxDestination();
    if (!audio) return;
    const { ctx, destination } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(195 + intensity * 65, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.14);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.028 * Math.max(0.4, intensity), now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playReportComplete() {
    const audio = this.getSfxDestination();
    if (!audio) return;
    const { ctx, destination } = audio;
    const now = ctx.currentTime;
    [392, 523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.035, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.35);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.38);
    });
  }

  // ---- Proper cleanup when leaving the app ----

  dispose() {
    this.disposed = true;
    this.removeUnlockListeners();

    if (typeof window !== 'undefined') {
      if (this.voicePulseTimer !== null) {
        window.clearTimeout(this.voicePulseTimer);
        this.voicePulseTimer = null;
      }
      if (this.fadeOutStopTimer !== null) {
        window.clearTimeout(this.fadeOutStopTimer);
        this.fadeOutStopTimer = null;
      }
      for (const id of this.crossfadeCleanupTimers) {
        window.clearTimeout(id);
      }
      this.crossfadeCleanupTimers.clear();
    }

    if (this.activeVoice) {
      try {
        this.activeVoice.source.stop();
      } catch {
        // Already stopped
      }
      this.activeVoice.source.disconnect();
      this.activeVoice.stageGain.disconnect();
      this.activeVoice = null;
    }

    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.listeners.clear();
  }
}

export const labAudio = new LabAudioEngine();
