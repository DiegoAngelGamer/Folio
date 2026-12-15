/**
 * Generates a warm, studio-mastered stereo 16-bit PCM WAV for expedition completion.
 * Using a pre-rendered WAV lets SoundEngine play the exact same comforting Dmaj9 chime
 * seamlessly via either Web Audio (when focused) or HTMLAudioElement (when the tab
 * is hidden or the browser window is unfocused).
 */

const SAMPLE_RATE = 44100;
const DURATION_SEC = 2.25;

interface ChimeVoice {
  freqHz: number;
  startSec: number;
  decaySec: number;
  gain: number;
  pan: number; // -1..1
  overtone2: number;
  overtone3: number;
}

const CHIME_VOICES: readonly ChimeVoice[] = [
  // Warm velvet root & fifth cushion
  { freqHz: 146.83, startSec: 0.0, decaySec: 1.55, gain: 0.14, pan: -0.08, overtone2: 0.14, overtone3: 0.0 },
  { freqHz: 220.0, startSec: 0.04, decaySec: 1.45, gain: 0.09, pan: 0.08, overtone2: 0.12, overtone3: 0.0 },
  // Rising comforting Dmaj9 felt-celesta arpeggio -> radiant A5 resolution
  { freqHz: 293.66, startSec: 0.02, decaySec: 1.05, gain: 0.16, pan: -0.26, overtone2: 0.24, overtone3: 0.06 },
  { freqHz: 369.99, startSec: 0.115, decaySec: 1.08, gain: 0.15, pan: -0.14, overtone2: 0.22, overtone3: 0.06 },
  { freqHz: 440.0, startSec: 0.21, decaySec: 1.15, gain: 0.155, pan: -0.02, overtone2: 0.2, overtone3: 0.07 },
  { freqHz: 554.37, startSec: 0.31, decaySec: 1.22, gain: 0.145, pan: 0.12, overtone2: 0.18, overtone3: 0.07 },
  { freqHz: 659.25, startSec: 0.415, decaySec: 1.32, gain: 0.14, pan: 0.24, overtone2: 0.16, overtone3: 0.06 },
  { freqHz: 880.0, startSec: 0.54, decaySec: 1.52, gain: 0.15, pan: 0.05, overtone2: 0.14, overtone3: 0.05 },
];

export function createExpeditionCompleteWavBytes(): Uint8Array {
  const numChannels = 2;
  const bitsPerSample = 16;
  const totalFrames = Math.floor(SAMPLE_RATE * DURATION_SEC);
  const left = new Float32Array(totalFrames);
  const right = new Float32Array(totalFrames);

  // Soft tactile felt-latch pulse at t=0..25ms for satisfying arrival confirmation
  const latchFrames = Math.floor(SAMPLE_RATE * 0.028);
  for (let i = 0; i < latchFrames; i++) {
    const t = i / SAMPLE_RATE;
    const attack = Math.min(1, t / 0.0025);
    const env = attack * Math.exp(-t / 0.0075);
    const bodyFreq = 180 - 75 * (t / 0.028);
    const sample = Math.sin(2 * Math.PI * bodyFreq * t) * env * 0.09;
    left[i] += sample;
    right[i] += sample;
  }

  // Warm Dmaj9 voices
  for (const voice of CHIME_VOICES) {
    const startFrame = Math.floor(voice.startSec * SAMPLE_RATE);
    const angle = ((voice.pan + 1) * 0.25) * Math.PI;
    const panL = Math.cos(angle);
    const panR = Math.sin(angle);

    for (let i = startFrame; i < totalFrames; i++) {
      const dt = (i - startFrame) / SAMPLE_RATE;
      const attack = Math.min(1, dt / 0.014);
      // Smooth rounded felt-attack envelope + silky exponential release
      const smoothAttack = 0.5 - 0.5 * Math.cos(attack * Math.PI);
      const tailFade =
        i > totalFrames - SAMPLE_RATE * 0.18
          ? Math.max(0, (totalFrames - i) / (SAMPLE_RATE * 0.18))
          : 1;
      const env1 = smoothAttack * Math.exp(-dt / (voice.decaySec * 0.48)) * tailFade;
      const env2 = smoothAttack * Math.exp(-dt / (voice.decaySec * 0.26)) * tailFade;
      const env3 = smoothAttack * Math.exp(-dt / 0.11) * tailFade;

      const phase = 2 * Math.PI * voice.freqHz * dt;
      const s =
        Math.sin(phase) * env1 +
        Math.sin(phase * 2) * voice.overtone2 * env2 +
        Math.sin(phase * 3) * voice.overtone3 * env3;

      const amp = s * voice.gain;
      left[i] += amp * panL;
      right[i] += amp * panR;
    }
  }

  // Gentle studio early-reflection stereo delay (cross-fed 37ms & 67ms echoes)
  const d1 = Math.floor(0.037 * SAMPLE_RATE);
  const d2 = Math.floor(0.067 * SAMPLE_RATE);
  const tailFadeFrames = Math.floor(0.12 * SAMPLE_RATE);
  const tailStartFrame = totalFrames - tailFadeFrames;
  const wetL = new Float32Array(totalFrames);
  const wetR = new Float32Array(totalFrames);
  for (let i = 0; i < totalFrames; i++) {
    let rL = 0;
    let rR = 0;
    if (i >= d1) {
      rL += right[i - d1] * 0.16;
      rR += left[i - d1] * 0.16;
    }
    if (i >= d2) {
      rL += left[i - d2] * 0.1;
      rR += right[i - d2] * 0.1;
    }
    const masterFade = i >= tailStartFrame ? Math.max(0, (totalFrames - 1 - i) / tailFadeFrames) : 1;
    wetL[i] = (left[i] + rL) * masterFade;
    wetR[i] = (right[i] + rR) * masterFade;
  }

  // Write standard 44-byte RIFF/WAVE header + interleaved 16-bit PCM samples
  const dataByteLength = totalFrames * numChannels * (bitsPerSample / 8);
  const wavBytes = new Uint8Array(44 + dataByteLength);
  const view = new DataView(wavBytes.buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      wavBytes[offset + i] = text.charCodeAt(i);
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * numChannels * (bitsPerSample / 8), true);
  view.setUint16(32, numChannels * (bitsPerSample / 8), true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataByteLength, true);

  let writeOffset = 44;
  for (let i = 0; i < totalFrames; i++) {
    // Soft tanh warmth limiter guarantees zero digital clipping
    const sL = Math.tanh(wetL[i] * 1.15);
    const sR = Math.tanh(wetR[i] * 1.15);
    view.setInt16(writeOffset, Math.round(sL * 32767), true);
    view.setInt16(writeOffset + 2, Math.round(sR * 32767), true);
    writeOffset += 4;
  }

  return wavBytes;
}

let cachedWavUrl: string | null = null;

export function getExpeditionCompleteWavUrl(): string | null {
  if (typeof URL === 'undefined' || typeof Blob === 'undefined') return null;
  if (!cachedWavUrl) {
    const bytes = createExpeditionCompleteWavBytes();
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const blob = new Blob([copy.buffer], { type: 'audio/wav' });
    cachedWavUrl = URL.createObjectURL(blob);
  }
  return cachedWavUrl;
}
