export const BALATRO_MAIN_THEME_URL =
  'https://lambda.vgmtreasurechest.com/soundtracks/balatro-2024/bkwegtxh/01.%20Main%20Theme.mp3';

export interface SeamlessLoopSpec {
  bpm: number;
  beatsPerBar: number;
  /** Relative playbackRate from the 0.72x OST master to Balatro's 0.70x in-game pitch/tempo (0.70 / 0.72 = 35 / 36 ≈ 0.972222) */
  playbackRate: number;
  /** Seconds trimmed from the beginning to eliminate MP3 encoder silence before Bar 0 onset */
  introTrimSec: number;
  /** Loop re-entry point in original source seconds (Bar 10 downbeat, 7/4 @ 108 BPM) */
  loopStartSec: number;
  /** Loop wrap point in original source seconds (Bar 58 downbeat, 7/4 @ 108 BPM) */
  loopEndSec: number;
  /** Equal-power cosine/sine pre-seam crossfade length in seconds */
  crossfadeSec: number;
  fadeInMs: number;
  fadeOutMs: number;
}

/**
 * Derived directly from waveform, beat-onset, and chroma analysis of Balatro Main Theme (108 BPM, 7/4):
 * - 1 beat = 60 / 108 = 0.555556s; 1 bar (7/4) = 35 / 9 = 3.888889s
 * - Bar 0 note attack starts at 0.0585s (downbeat transient 0.0620s)
 * - Bar 10 downbeat (E1 tonic motif) = 38.9509s
 * - Bar 58 downbeat (A1 -> E1 resolution; 48 full bars = 186.6667s cycle) = 225.6175s
 *   (Source MP3 truncates mid-bar at 227.304s after Beat 3 of Bar 58; looping at Bar 58 downbeat
 *   avoids the truncated tail, 67ms encoder silence, and 7/4 meter break.)
 * - OST master is already rendered at 0.72x; playing at 0.70 / 0.72 = 35/36 (-48.77 cents) yields exact 0.70x in-game audio.
 */
export const BALATRO_THEME_LOOP_SPEC: SeamlessLoopSpec = {
  bpm: 108,
  beatsPerBar: 7,
  playbackRate: 0.7 / 0.72,
  introTrimSec: 0.0585,
  loopStartSec: 38.9509,
  loopEndSec: 225.6175,
  crossfadeSec: 0.035,
  fadeInMs: 850,
  fadeOutMs: 650,
};

export interface SeamlessLoopBufferParams {
  trimStartSample: number;
  trimmedLength: number;
  loopStartSample: number;
  loopEndSample: number;
  crossfadeSamples: number;
  loopStartSec: number;
  loopEndSec: number;
}

export interface DaglatroMusicPrefs {
  enabled: boolean;
  muted: boolean;
  /** Normalized 0..1 */
  volume: number;
  /** Saved position within the trimmed loop buffer [0..loopEndSec) */
  lastOffsetSec: number;
}

export const DEFAULT_MUSIC_VOLUME = 0.48;

export const DEFAULT_DAGLATRO_MUSIC_PREFS: DaglatroMusicPrefs = {
  enabled: false,
  muted: false,
  volume: DEFAULT_MUSIC_VOLUME,
  lastOffsetSec: 0,
};

export function clampVolume(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return DEFAULT_MUSIC_VOLUME;
  return Math.max(0, Math.min(1, v));
}

export function sanitizeMusicPrefs(raw: unknown): DaglatroMusicPrefs {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_DAGLATRO_MUSIC_PREFS };
  }
  const obj = raw as Partial<DaglatroMusicPrefs>;
  return {
    enabled: Boolean(obj.enabled),
    muted: Boolean(obj.muted),
    volume: clampVolume(obj.volume),
    lastOffsetSec:
      typeof obj.lastOffsetSec === 'number' && Number.isFinite(obj.lastOffsetSec) && obj.lastOffsetSec >= 0
        ? obj.lastOffsetSec
        : 0,
  };
}

export function resolveAudioProxyUrl(rawUrl: string = BALATRO_MAIN_THEME_URL): string {
  return `/api/audio-proxy?url=${encodeURIComponent(rawUrl)}`;
}

export function computeEffectiveMusicGain(params: {
  volume: number;
  musicMuted: boolean;
  masterMuted: boolean;
  inDaglatro: boolean;
  enabled: boolean;
}): number {
  if (!params.enabled || !params.inDaglatro || params.musicMuted || params.masterMuted) {
    return 0;
  }
  const vol = clampVolume(params.volume);
  // Perceptual loudness curve (quadratic-ish blend) capped cleanly under SFX
  return Math.min(0.85, Math.pow(vol, 1.35) * 0.72);
}

export function wrapTrackPosition(
  offsetSec: number,
  loopStartSec: number,
  loopEndSec: number
): number {
  if (!Number.isFinite(offsetSec) || offsetSec <= 0) return 0;
  if (!Number.isFinite(loopEndSec) || loopEndSec <= 0) return 0;

  const safeStart =
    Number.isFinite(loopStartSec) && loopStartSec >= 0 && loopStartSec < loopEndSec
      ? loopStartSec
      : 0;

  if (offsetSec < loopEndSec) {
    return offsetSec;
  }

  const loopSpan = loopEndSec - safeStart;
  if (loopSpan <= 0.001) return 0;

  const intoLoop = (offsetSec - safeStart) % loopSpan;
  return safeStart + (intoLoop < 0 ? intoLoop + loopSpan : intoLoop);
}

export function advanceTrackPosition(
  startOffsetSec: number,
  elapsedWallSec: number,
  playbackRate: number,
  loopStartSec: number,
  loopEndSec: number
): number {
  const safeRate = Number.isFinite(playbackRate) && playbackRate > 0 ? playbackRate : 1;
  const safeElapsed = Number.isFinite(elapsedWallSec) && elapsedWallSec > 0 ? elapsedWallSec : 0;
  return wrapTrackPosition(startOffsetSec + safeElapsed * safeRate, loopStartSec, loopEndSec);
}

export function computeSeamlessLoopBufferParams(
  sampleRate: number,
  totalFrames: number,
  spec: SeamlessLoopSpec = BALATRO_THEME_LOOP_SPEC
): SeamlessLoopBufferParams {
  const sr = Math.max(1, Math.round(sampleRate));
  const total = Math.max(1, Math.floor(totalFrames));

  const rawTrimStart = Math.round(spec.introTrimSec * sr);
  const trimStartSample = Math.max(0, Math.min(total - 1, rawTrimStart));

  const rawSourceEnd = Math.round(spec.loopEndSec * sr);
  const sourceEndSample =
    rawSourceEnd > trimStartSample + 100 && rawSourceEnd <= total ? rawSourceEnd : total;

  const trimmedLength = Math.max(1, sourceEndSample - trimStartSample);

  const rawLoopStart = Math.round(spec.loopStartSec * sr) - trimStartSample;
  const loopStartSample =
    rawLoopStart > 0 && rawLoopStart < trimmedLength - 16 ? rawLoopStart : 0;

  const loopEndSample = trimmedLength;

  const maxCrossfade = Math.max(
    0,
    Math.min(Math.round(spec.crossfadeSec * sr), loopStartSample, Math.floor((loopEndSample - loopStartSample) / 4))
  );

  return {
    trimStartSample,
    trimmedLength,
    loopStartSample,
    loopEndSample,
    crossfadeSamples: maxCrossfade,
    loopStartSec: loopStartSample / sr,
    loopEndSec: loopEndSample / sr,
  };
}

/**
 * Pure PCM buffer builder that trims leading MP3 encoder silence and bakes a short equal-power
 * cosine/sine pre-seam crossfade right before `loopEndSample` using the audio immediately preceding
 * `loopStartSample`. When played by Web Audio `AudioBufferSourceNode` with `loop = true`,
 * `loopStart`, and `loopEnd`, the loop wraps with zero silence, zero phase click, and exact rhythm.
 */
export function buildSeamlessLoopChannelData(
  srcChannels: readonly Float32Array[],
  sampleRate: number,
  spec: SeamlessLoopSpec = BALATRO_THEME_LOOP_SPEC
): {
  channels: Float32Array[];
  params: SeamlessLoopBufferParams;
  durationSec: number;
} {
  if (srcChannels.length === 0) {
    return {
      channels: [],
      params: computeSeamlessLoopBufferParams(sampleRate, 1, spec),
      durationSec: 0,
    };
  }

  const totalFrames = srcChannels[0].length;
  const params = computeSeamlessLoopBufferParams(sampleRate, totalFrames, spec);
  const { trimStartSample, trimmedLength, loopStartSample, loopEndSample, crossfadeSamples } =
    params;

  const headFadeSamples = Math.min(Math.round(0.004 * sampleRate), Math.floor(trimmedLength / 4));

  const outChannels = srcChannels.map((src) => {
    const out = new Float32Array(trimmedLength);
    out.set(src.subarray(trimStartSample, trimStartSample + trimmedLength));

    // Tiny 4ms de-click ramp at sample 0
    for (let i = 0; i < headFadeSamples; i++) {
      out[i] *= i / headFadeSamples;
    }

    // Equal-power crossfade over the final `crossfadeSamples` right before `loopEndSample`
    // blending tail of Bar E (cos) into pre-attack tail of Bar S-1 (sin).
    if (crossfadeSamples > 0 && loopStartSample >= crossfadeSamples) {
      const preStart = loopStartSample - crossfadeSamples;
      const tailStart = loopEndSample - crossfadeSamples;
      const denom = Math.max(1, crossfadeSamples);
      for (let i = 0; i < crossfadeSamples; i++) {
        const t = (i + 0.5) / denom;
        const angle = t * (Math.PI * 0.5);
        const fadeOutWeight = Math.cos(angle);
        const fadeInWeight = Math.sin(angle);
        out[tailStart + i] = out[tailStart + i] * fadeOutWeight + out[preStart + i] * fadeInWeight;
      }
    }

    return out;
  });

  return {
    channels: outChannels,
    params,
    durationSec: trimmedLength / Math.max(1, Math.round(sampleRate)),
  };
}
