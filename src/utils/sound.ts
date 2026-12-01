// Procedural Web Audio API synthesizer + AnalyserNode amplitude probe for subtle laboratory feedback.
// Audio is strictly off by default and requires explicit user toggle.

class LabAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBuffer: Uint8Array<ArrayBuffer> | null = null;
  private enabled = false;

  setEnabled(value: boolean) {
    this.enabled = value;
    if (!value && this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend();
    } else if (value && this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  private getContext(): { ctx: AudioContext; destination: AudioNode } | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1.0;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.analyser.smoothingTimeConstant = 0.72;
      this.freqBuffer = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.masterGain) return null;
    return { ctx: this.ctx, destination: this.masterGain };
  }

  /**
   * Returns normalized 0..1 amplitude from the active Web Audio AnalyserNode.
   * Returns 0 immediately if audio is disabled or no audio is playing.
   */
  getAudioAmplitude(): number {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running' || !this.analyser || !this.freqBuffer) {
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
    const audio = this.getContext();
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
    const audio = this.getContext();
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
    const audio = this.getContext();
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
    const audio = this.getContext();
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
    const audio = this.getContext();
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
}

export const labAudio = new LabAudioEngine();
