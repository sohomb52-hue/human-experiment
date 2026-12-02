import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SAMPLE_RATE = 44100;
const DURATION_SEC = 32; // 8 bars at 60 BPM (4s per bar)
const LOOP_CROSSFADE_SEC = 2.0;
const RENDER_SEC = DURATION_SEC + LOOP_CROSSFADE_SEC;
const OUT_DIR = path.resolve('public/assets/audio');

function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Deterministic PRNG for noise & organic micro-detuning
function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function createStereoBuffer(seconds) {
  const len = Math.floor(seconds * SAMPLE_RATE);
  return {
    len,
    L: new Float64Array(len),
    R: new Float64Array(len),
  };
}

function addStereoSample(buf, idx, l, r) {
  if (idx < 0 || idx >= buf.len) return;
  buf.L[idx] += l;
  buf.R[idx] += r;
}

// Warm orchestral / analog pad note with detuned harmonics + slow vibrato
function addStringPad(buf, startSec, durSec, freq, amp, pan = 0) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const totalSamples = Math.floor(durSec * SAMPLE_RATE);
  const attackSamples = Math.floor(Math.min(durSec * 0.35, 1.8) * SAMPLE_RATE);
  const releaseSamples = Math.floor(Math.min(durSec * 0.4, 2.2) * SAMPLE_RATE);

  const lPan = Math.cos(((pan + 1) * Math.PI) / 4);
  const rPan = Math.sin(((pan + 1) * Math.PI) / 4);

  const detunes = [-0.0055, -0.0018, 0.0021, 0.006];
  const phases = [0.1, 1.7, 3.2, 4.9];

  for (let i = 0; i < totalSamples; i++) {
    const idx = startIdx + i;
    if (idx >= buf.len) break;
    const t = i / SAMPLE_RATE;

    let env = 1;
    if (i < attackSamples) {
      env = Math.sin((i / attackSamples) * (Math.PI / 2));
    } else if (i > totalSamples - releaseSamples) {
      const rem = (totalSamples - i) / releaseSamples;
      env = Math.sin(Math.max(0, rem) * (Math.PI / 2));
    }

    const vibrato = 1 + 0.0028 * Math.sin(2 * Math.PI * 4.2 * t + phases[0]);
    let sumL = 0;
    let sumR = 0;
    for (let v = 0; v < detunes.length; v++) {
      const f = freq * (1 + detunes[v]) * vibrato;
      const w = 2 * Math.PI * f * t + phases[v];
      // Bowed string harmonic blend (1st, 2nd, 3rd, soft 4th/5th)
      const val =
        0.55 * Math.sin(w) +
        0.24 * Math.sin(2 * w) +
        0.12 * Math.sin(3 * w) +
        0.05 * Math.sin(4 * w);
      if (v % 2 === 0) sumL += val;
      else sumR += val;
    }
    addStereoSample(buf, idx, sumL * 0.5 * env * amp * lPan, sumR * 0.5 * env * amp * rPan);
  }
}

// Deep breathing sub/synth drone
function addDroneLayer(buf, startSec, durSec, freq, amp, cutoffModHz = 0.09) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const totalSamples = Math.floor(durSec * SAMPLE_RATE);
  const fade = Math.floor(2.2 * SAMPLE_RATE);

  let lpL = 0;
  let lpR = 0;
  for (let i = 0; i < totalSamples; i++) {
    const idx = startIdx + i;
    if (idx >= buf.len) break;
    const t = i / SAMPLE_RATE;

    let env = 1;
    if (i < fade) env = i / fade;
    else if (i > totalSamples - fade) env = (totalSamples - i) / fade;

    const drift = 1 + 0.0014 * Math.sin(2 * Math.PI * 0.07 * t);
    const w1 = 2 * Math.PI * freq * drift * t;
    const w2 = 2 * Math.PI * freq * 1.003 * t + 0.8;
    const sub = Math.sin(w1) * 0.68 + Math.sin(w2 * 2) * 0.22 + Math.sin(w1 * 3) * 0.1;

    const cutoff = 120 + 130 * (0.5 + 0.5 * Math.sin(2 * Math.PI * cutoffModHz * t));
    const rc = 1 / (2 * Math.PI * cutoff);
    const alpha = (1 / SAMPLE_RATE) / (rc + 1 / SAMPLE_RATE);
    lpL += alpha * (sub - lpL);
    lpR += alpha * (Math.sin(w2) * 0.68 + Math.sin(w1 * 2) * 0.22 - lpR);

    addStereoSample(buf, idx, lpL * env * amp, lpR * env * amp);
  }
}

// Distant, softly distorted acoustic piano note
function addDistortedPianoNote(buf, startSec, freq, amp, pan = 0, durSec = 4.2) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const totalSamples = Math.floor(durSec * SAMPLE_RATE);
  const lPan = Math.cos(((pan + 1) * Math.PI) / 4);
  const rPan = Math.sin(((pan + 1) * Math.PI) / 4);

  let lp = 0;
  for (let i = 0; i < totalSamples; i++) {
    const idx = startIdx + i;
    if (idx >= buf.len) break;
    const t = i / SAMPLE_RATE;

    const attack = Math.min(1, t / 0.012);
    const decay = Math.exp(-t * 1.15) * 0.72 + Math.exp(-t * 3.8) * 0.28;

    const raw =
      0.62 * Math.sin(2 * Math.PI * freq * t) +
      0.26 * Math.sin(2 * Math.PI * freq * 2.0012 * t) * Math.exp(-t * 1.8) +
      0.11 * Math.sin(2 * Math.PI * freq * 3.004 * t) * Math.exp(-t * 2.6) +
      0.05 * Math.sin(2 * Math.PI * freq * 4.009 * t) * Math.exp(-t * 4.0);

    // Subtle warm tape saturation + dark low-pass for "distant" chamber feel
    const driven = Math.tanh(raw * 1.85) * 0.72;
    lp += 0.14 * (driven - lp);

    const sample = lp * attack * decay * amp;
    addStereoSample(buf, idx, sample * lPan, sample * rPan);
  }
}

// Delicate metallic resonance (inharmonic FM chamber chimes / pipes)
function addMetallicResonance(buf, startSec, freq, amp, pan = 0, decayRate = 0.65) {
  const durSec = 4.5;
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const totalSamples = Math.floor(durSec * SAMPLE_RATE);
  const lPan = Math.cos(((pan + 1) * Math.PI) / 4);
  const rPan = Math.sin(((pan + 1) * Math.PI) / 4);

  for (let i = 0; i < totalSamples; i++) {
    const idx = startIdx + i;
    if (idx >= buf.len) break;
    const t = i / SAMPLE_RATE;
    const attack = Math.min(1, t / 0.025);
    const modIndex = 1.8 * Math.exp(-t * 2.2);
    const mod = modIndex * Math.sin(2 * Math.PI * freq * 2.414 * t);
    const carrier =
      0.65 * Math.sin(2 * Math.PI * freq * t + mod) * Math.exp(-t * decayRate) +
      0.35 * Math.sin(2 * Math.PI * freq * 1.503 * t) * Math.exp(-t * decayRate * 1.4);
    const val = carrier * attack * amp;
    addStereoSample(buf, idx, val * lPan, val * rPan);
  }
}

// Mysterious crystalline synth motif note
function addSynthPluck(buf, startSec, freq, amp, pan = 0, durSec = 1.6) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const totalSamples = Math.floor(durSec * SAMPLE_RATE);
  const lPan = Math.cos(((pan + 1) * Math.PI) / 4);
  const rPan = Math.sin(((pan + 1) * Math.PI) / 4);

  for (let i = 0; i < totalSamples; i++) {
    const idx = startIdx + i;
    if (idx >= buf.len) break;
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, t / 0.02) * Math.exp(-t * 2.4);
    const fm = 0.9 * Math.exp(-t * 3.5) * Math.sin(2 * Math.PI * freq * 2 * t);
    const s =
      0.7 * Math.sin(2 * Math.PI * freq * t + fm) +
      0.3 * Math.sin(2 * Math.PI * freq * 0.5 * t);
    addStereoSample(buf, idx, s * env * amp * lPan, s * env * amp * rPan);
  }
}

// Machine heartbeat / low-frequency pulse
function addSubPulse(buf, startSec, startHz = 62, endHz = 32, durSec = 0.65, amp = 0.28) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const totalSamples = Math.floor(durSec * SAMPLE_RATE);
  let phase = 0;

  for (let i = 0; i < totalSamples; i++) {
    const idx = startIdx + i;
    if (idx >= buf.len) break;
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, t / 0.015) * Math.exp(-t * 6.2);
    const instHz = endHz + (startHz - endHz) * Math.exp(-t * 14);
    phase += (2 * Math.PI * instHz) / SAMPLE_RATE;
    const sample = Math.tanh(Math.sin(phase) * 1.25) * env * amp;
    addStereoSample(buf, idx, sample, sample);
  }
}

// Restrained cinematic brushed metallic percussion tick
function addBrushedTick(buf, startSec, rng, amp = 0.028, pan = 0) {
  const durSec = 0.14;
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const totalSamples = Math.floor(durSec * SAMPLE_RATE);
  const lPan = Math.cos(((pan + 1) * Math.PI) / 4);
  const rPan = Math.sin(((pan + 1) * Math.PI) / 4);
  let prev = 0;
  for (let i = 0; i < totalSamples; i++) {
    const idx = startIdx + i;
    if (idx >= buf.len) break;
    const t = i / SAMPLE_RATE;
    const white = rng() * 2 - 1;
    const hp = white - prev * 0.88;
    prev = white;
    const env = Math.exp(-t * 34);
    const s = hp * env * amp;
    addStereoSample(buf, idx, s * lPan, s * rPan);
  }
}

// Deep restrained cinematic impact (used sparingly)
function addDeepImpact(buf, startSec, rng, amp = 0.34) {
  addSubPulse(buf, startSec, 95, 29, 2.2, amp);
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(1.4 * SAMPLE_RATE);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx >= buf.len) break;
    const t = i / SAMPLE_RATE;
    const noise = rng() * 2 - 1;
    lp += 0.035 * (noise - lp);
    const s = lp * Math.exp(-t * 2.5) * amp * 0.45;
    addStereoSample(buf, idx, s, s);
  }
}

// Subtle laboratory room air texture
function addRoomAir(buf, rng, amp = 0.012) {
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < buf.len; i++) {
    const white = rng() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    const pink = (b0 + b1 + b2) * 0.33;
    const l = pink * amp;
    const r = (b0 * 0.9 + b1 * 1.1) * 0.5 * amp;
    addStereoSample(buf, i, l, r);
  }
}

// Lush stereo multi-tap chamber reverb + delay network
function applyChamberReverb(buf, wetMix = 0.34) {
  const tapsL = [
    { delayMs: 47, gain: 0.24 },
    { delayMs: 89, gain: 0.2 },
    { delayMs: 149, gain: 0.17 },
    { delayMs: 241, gain: 0.14 },
    { delayMs: 383, gain: 0.11 },
    { delayMs: 577, gain: 0.08 },
    { delayMs: 823, gain: 0.05 },
  ];
  const tapsR = [
    { delayMs: 53, gain: 0.24 },
    { delayMs: 103, gain: 0.2 },
    { delayMs: 173, gain: 0.17 },
    { delayMs: 277, gain: 0.14 },
    { delayMs: 419, gain: 0.11 },
    { delayMs: 619, gain: 0.08 },
    { delayMs: 887, gain: 0.05 },
  ];

  const outL = new Float64Array(buf.len);
  const outR = new Float64Array(buf.len);

  for (let i = 0; i < buf.len; i++) {
    let wetL = 0;
    let wetR = 0;
    for (const tap of tapsL) {
      const d = Math.floor((tap.delayMs / 1000) * SAMPLE_RATE);
      if (i >= d) wetL += buf.L[i - d] * tap.gain + buf.R[i - d] * tap.gain * 0.3;
    }
    for (const tap of tapsR) {
      const d = Math.floor((tap.delayMs / 1000) * SAMPLE_RATE);
      if (i >= d) wetR += buf.R[i - d] * tap.gain + buf.L[i - d] * tap.gain * 0.3;
    }
    outL[i] = buf.L[i] * (1 - wetMix * 0.45) + wetL * wetMix;
    outR[i] = buf.R[i] * (1 - wetMix * 0.45) + wetR * wetMix;
  }

  // Gentle single-pole damping on wet mix
  let dampL = 0;
  let dampR = 0;
  for (let i = 0; i < buf.len; i++) {
    dampL += 0.35 * (outL[i] - dampL);
    dampR += 0.35 * (outR[i] - dampR);
    buf.L[i] = outL[i] * 0.7 + dampL * 0.3;
    buf.R[i] = outR[i] * 0.7 + dampR * 0.3;
  }
}

// Wrap overflow tail into the loop start with equal-power crossfade for seamless looping
function finalizeSeamlessLoop(buf) {
  const loopSamples = Math.floor(DURATION_SEC * SAMPLE_RATE);
  const xfadeSamples = Math.floor(LOOP_CROSSFADE_SEC * SAMPLE_RATE);

  const outL = new Float64Array(loopSamples);
  const outR = new Float64Array(loopSamples);

  for (let i = 0; i < loopSamples; i++) {
    outL[i] = buf.L[i];
    outR[i] = buf.R[i];
  }

  for (let i = 0; i < xfadeSamples; i++) {
    const t = i / xfadeSamples;
    const fadeOutTail = Math.cos(t * (Math.PI / 2));
    const fadeInHead = Math.sin(t * (Math.PI / 2));
    outL[i] = outL[i] * fadeInHead + buf.L[loopSamples + i] * fadeOutTail;
    outR[i] = outR[i] * fadeInHead + buf.R[loopSamples + i] * fadeOutTail;
  }

  // Normalize cleanly to -2 dBFS headroom so dialogue/voice can always sit on top
  let peak = 0.0001;
  for (let i = 0; i < loopSamples; i++) {
    const aL = Math.abs(outL[i]);
    const aR = Math.abs(outR[i]);
    if (aL > peak) peak = aL;
    if (aR > peak) peak = aR;
  }
  const targetPeak = 0.78;
  const scale = targetPeak / peak;
  for (let i = 0; i < loopSamples; i++) {
    outL[i] = Math.tanh(outL[i] * scale * 0.95);
    outR[i] = Math.tanh(outR[i] * scale * 0.95);
  }

  return { len: loopSamples, L: outL, R: outR };
}

function writeWavAndConvertToMp3(stereo, name) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const wavPath = path.join(OUT_DIR, `${name}.wav`);
  const mp3Path = path.join(OUT_DIR, `${name}.mp3`);

  const numChannels = 2;
  const bytesPerSample = 2;
  const dataBytes = stereo.len * numChannels * bytesPerSample;
  const buffer = Buffer.alloc(44 + dataBytes);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataBytes, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * numChannels * bytesPerSample, 28);
  buffer.writeUInt16LE(numChannels * bytesPerSample, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataBytes, 40);

  let offset = 44;
  for (let i = 0; i < stereo.len; i++) {
    const l = Math.max(-1, Math.min(1, stereo.L[i]));
    const r = Math.max(-1, Math.min(1, stereo.R[i]));
    buffer.writeInt16LE(Math.round(l * 32767), offset);
    buffer.writeInt16LE(Math.round(r * 32767), offset + 2);
    offset += 4;
  }

  fs.writeFileSync(wavPath, buffer);
  execFileSync(
    'ffmpeg',
    ['-y', '-i', wavPath, '-codec:a', 'libmp3lame', '-b:a', '128k', '-ac', '2', mp3Path],
    { stdio: 'pipe' },
  );
  fs.unlinkSync(wavPath);
  const stats = fs.statSync(mp3Path);
  console.log(`Composed ${name}.mp3 (${Math.round(stats.size / 1024)} KB)`);
}

// =========================================================================
// STAGE 1 — THE FACILITY (D1/A1 deep drone, metallic echoes, slow machine pulse)
// =========================================================================
function composeStage1() {
  const rng = createRng(104729);
  const buf = createStereoBuffer(RENDER_SEC);
  addRoomAir(buf, rng, 0.015);
  addDroneLayer(buf, 0, RENDER_SEC, midiToHz(26), 0.24, 0.06); // D1
  addDroneLayer(buf, 1.5, RENDER_SEC - 1.5, midiToHz(33), 0.14, 0.08); // A1

  // Distant metallic chamber resonances (asymmetric)
  addMetallicResonance(buf, 3.2, midiToHz(62), 0.075, -0.55, 0.55); // D4
  addMetallicResonance(buf, 11.6, midiToHz(69), 0.065, 0.6, 0.5); // A4
  addMetallicResonance(buf, 19.4, midiToHz(64), 0.06, -0.4, 0.6); // E4
  addMetallicResonance(buf, 27.1, midiToHz(65), 0.055, 0.5, 0.52); // F4

  // Distant distorted piano solitary notes
  addDistortedPianoNote(buf, 6.0, midiToHz(62), 0.11, -0.3, 5.0);
  addDistortedPianoNote(buf, 15.5, midiToHz(57), 0.1, 0.35, 5.0);
  addDistortedPianoNote(buf, 24.5, midiToHz(65), 0.095, -0.2, 5.0);

  // Subtle low-frequency machine pulse entering gently after bar 2
  for (let t = 8; t < DURATION_SEC; t += 2.0) {
    addSubPulse(buf, t, 46, 30, 0.55, 0.14);
    addSubPulse(buf, t + 0.38, 41, 28, 0.45, 0.09);
  }

  applyChamberReverb(buf, 0.42);
  writeWavAndConvertToMp3(finalizeSeamlessLoop(buf), 'stage1_facility');
}

// =========================================================================
// STAGE 2 — E.V.E. AWAKENS (Mysterious synth melody, layered evolving strings)
// =========================================================================
function composeStage2() {
  const rng = createRng(229937);
  const buf = createStereoBuffer(RENDER_SEC);
  addRoomAir(buf, rng, 0.011);
  addDroneLayer(buf, 0, RENDER_SEC, midiToHz(26), 0.21, 0.09);

  // Evolving orchestral strings: Dm9 -> Bbmaj7 -> Gm9 -> A7sus4
  addStringPad(buf, 0.0, 9.0, midiToHz(50), 0.11, -0.35); // D3
  addStringPad(buf, 0.4, 8.6, midiToHz(57), 0.09, 0.35);  // A3
  addStringPad(buf, 1.0, 8.0, midiToHz(65), 0.07, 0.0);   // F4

  addStringPad(buf, 8.0, 9.0, midiToHz(46), 0.11, -0.35); // Bb2
  addStringPad(buf, 8.3, 8.7, midiToHz(57), 0.085, 0.3);  // A3
  addStringPad(buf, 8.8, 8.2, midiToHz(62), 0.075, 0.1);  // D4

  addStringPad(buf, 16.0, 9.0, midiToHz(43), 0.11, -0.3); // G2
  addStringPad(buf, 16.4, 8.6, midiToHz(58), 0.085, 0.35);// Bb3
  addStringPad(buf, 17.0, 8.0, midiToHz(65), 0.075, -0.1);// F4

  addStringPad(buf, 24.0, 9.0, midiToHz(45), 0.115, -0.25);// A2
  addStringPad(buf, 24.3, 8.7, midiToHz(55), 0.085, 0.3);  // G3
  addStringPad(buf, 24.8, 8.2, midiToHz(64), 0.08, 0.15);  // E4

  // Mysterious observing synthesizer melody (D Dorian / Harmonic minor touches)
  const motif = [
    [1.0, 62, -0.3], [2.5, 64, 0.2], [4.0, 65, -0.15], [5.5, 69, 0.35],
    [9.0, 62, -0.25], [10.5, 69, 0.3], [12.0, 67, -0.2], [13.5, 64, 0.25],
    [17.0, 62, -0.3], [18.5, 65, 0.2], [20.0, 70, 0.4], [21.5, 69, -0.2],
    [25.0, 64, -0.3], [26.5, 69, 0.25], [28.0, 73, 0.4], [29.5, 69, -0.15],
  ];
  for (const [time, note, pan] of motif) {
    addSynthPluck(buf, time, midiToHz(note), 0.095, pan, 1.8);
  }

  // Subtle intelligence radar pulses + machine heartbeat
  for (let t = 0; t < DURATION_SEC; t += 2.0) {
    addSubPulse(buf, t, 52, 31, 0.55, 0.15);
    if (t % 4 === 2) {
      addMetallicResonance(buf, t + 0.75, midiToHz(74), 0.04, 0.55, 0.9);
    }
  }

  applyChamberReverb(buf, 0.38);
  writeWavAndConvertToMp3(finalizeSeamlessLoop(buf), 'stage2_eve_awakens');
}

// =========================================================================
// STAGE 3 — THE EXPERIMENT BEGINS (Rhythmic pulse, restrained percussion, tension)
// =========================================================================
function composeStage3() {
  const rng = createRng(381941);
  const buf = createStereoBuffer(RENDER_SEC);
  addRoomAir(buf, rng, 0.01);
  addDroneLayer(buf, 0, RENDER_SEC, midiToHz(26), 0.22, 0.14);

  // Rhythmic low-frequency pulse (tight dotted-eighth / quarter mechanical tension)
  for (let bar = 0; bar < 8; bar++) {
    const base = bar * 4.0;
    const bassNote = bar < 4 ? 38 : bar < 6 ? 34 : 36; // D2 -> Bb1 -> C2
    for (const beatOffset of [0, 0.75, 1.5, 2.0, 2.75, 3.5]) {
      addSubPulse(buf, base + beatOffset, midiToHz(bassNote) * 1.35, midiToHz(bassNote), 0.34, 0.18);
    }
    // Restrained brushed metallic telemetry ticks
    for (let sixteenth = 0; sixteenth < 16; sixteenth++) {
      if (sixteenth % 2 === 1 || sixteenth % 4 === 0) {
        addBrushedTick(
          buf,
          base + sixteenth * 0.25,
          rng,
          sixteenth % 4 === 0 ? 0.032 : 0.016,
          sixteenth % 2 === 0 ? -0.35 : 0.35,
        );
      }
    }
  }

  // Deep cinematic impacts used sparingly (bars 1, 5, plus soft swell impact at bar 8 turnaround)
  addDeepImpact(buf, 0.0, rng, 0.34);
  addDeepImpact(buf, 16.0, rng, 0.32);

  // Tight psychological tension strings (minor-second rub in upper register, subtle)
  addStringPad(buf, 0.0, 16.0, midiToHz(50), 0.095, -0.3);
  addStringPad(buf, 1.0, 14.5, midiToHz(64), 0.055, 0.35);
  addStringPad(buf, 2.0, 13.5, midiToHz(65), 0.055, -0.35);

  addStringPad(buf, 16.0, 16.0, midiToHz(46), 0.1, -0.25);
  addStringPad(buf, 17.0, 14.5, midiToHz(61), 0.06, 0.35);
  addStringPad(buf, 18.0, 13.5, midiToHz(62), 0.06, -0.25);

  // Sparse clipped piano tension ostinato
  for (let bar = 0; bar < 8; bar++) {
    const b = bar * 4.0;
    addDistortedPianoNote(buf, b + 0.5, midiToHz(62), 0.075, -0.3, 1.6);
    addDistortedPianoNote(buf, b + 2.5, midiToHz(65), 0.07, 0.3, 1.6);
    if (bar % 2 === 1) {
      addDistortedPianoNote(buf, b + 3.25, midiToHz(64), 0.065, 0.0, 1.5);
    }
  }

  applyChamberReverb(buf, 0.3);
  writeWavAndConvertToMp3(finalizeSeamlessLoop(buf), 'stage3_experiment_begins');
}

// =========================================================================
// STAGE 4 — THE HIDDEN TRUTH (Unsettling harmonic shifts, subtle dissonance, depth)
// =========================================================================
function composeStage4() {
  const rng = createRng(499153);
  const buf = createStereoBuffer(RENDER_SEC);
  addRoomAir(buf, rng, 0.013);
  addDroneLayer(buf, 0, RENDER_SEC, midiToHz(26), 0.22, 0.07);

  // Unsettling Phrygian & tritone-tinted harmonic progression: Dm -> EbMaj7/D -> G#dim7/D -> A7b9
  addStringPad(buf, 0.0, 8.5, midiToHz(50), 0.105, -0.35); // D3
  addStringPad(buf, 0.5, 8.0, midiToHz(57), 0.085, 0.35);  // A3
  addStringPad(buf, 1.0, 7.5, midiToHz(65), 0.07, -0.15);  // F4

  addStringPad(buf, 8.0, 8.5, midiToHz(51), 0.1, -0.3);    // Eb3 (Phrygian shift!)
  addStringPad(buf, 8.5, 8.0, midiToHz(58), 0.085, 0.35);  // Bb3
  addStringPad(buf, 9.0, 7.5, midiToHz(62), 0.07, 0.15);   // D4

  addStringPad(buf, 16.0, 8.5, midiToHz(44), 0.095, -0.35);// Ab2 (Tritone dissonance)
  addStringPad(buf, 16.5, 8.0, midiToHz(56), 0.08, 0.3);   // Ab3
  addStringPad(buf, 17.0, 7.5, midiToHz(62), 0.075, -0.1); // D4

  addStringPad(buf, 24.0, 8.5, midiToHz(45), 0.105, -0.25);// A2
  addStringPad(buf, 24.5, 8.0, midiToHz(58), 0.085, 0.3);  // Bb3 (b9)
  addStringPad(buf, 25.0, 7.5, midiToHz(61), 0.075, 0.2);  // C#4

  // Distant distorted piano tragic/mysterious voicings
  const pianoNotes = [
    [0.5, 62, -0.4], [2.2, 65, 0.2], [4.0, 69, -0.2],
    [8.5, 63, 0.35], [10.4, 62, -0.3], [12.5, 58, 0.15],
    [16.5, 62, -0.35], [18.2, 68, 0.3], [20.5, 65, -0.15],
    [24.5, 61, 0.3], [26.4, 64, -0.25], [28.5, 62, 0.1],
  ];
  for (const [t, midi, pan] of pianoNotes) {
    addDistortedPianoNote(buf, t, midiToHz(midi), 0.105, pan, 4.5);
  }

  // Deep solitary cinematic impacts + slow irregular pulse
  addDeepImpact(buf, 8.0, rng, 0.28);
  addDeepImpact(buf, 24.0, rng, 0.26);
  for (let t = 0; t < DURATION_SEC; t += 4.0) {
    addSubPulse(buf, t, 48, 29, 0.7, 0.15);
    addMetallicResonance(buf, t + 2.25, midiToHz(t >= 16 ? 63 : 69), 0.048, t % 8 === 0 ? -0.5 : 0.5, 0.55);
  }

  applyChamberReverb(buf, 0.44);
  writeWavAndConvertToMp3(finalizeSeamlessLoop(buf), 'stage4_hidden_truth');
}

composeStage1();
composeStage2();
composeStage3();
composeStage4();
