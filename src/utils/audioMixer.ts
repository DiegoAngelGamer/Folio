export const AUDIO_MIXER_STORAGE_KEY = 'folio_audio_mixer_v1';

export const DEFAULT_MASTER_MUSIC_VOLUME = 1;
export const DEFAULT_MASTER_SFX_VOLUME = 1;

/** Base HTMLAudioElement volume for the Christmas background music at 100%. */
export const CHRISTMAS_BGM_BASE_VOLUME = 0.36;

/** Base Web Audio master gain for studio ASMR & sound effects at 100%. */
export const SFX_MASTER_BASE_GAIN = 0.88;

export interface AudioMixerPrefs {
  /** Normalized 0..1 scalar for all background music (Christmas BGM & DAGlatro theme). */
  musicVolume: number;
  /** Normalized 0..1 scalar for all ASMR & UI/card sound effects. */
  sfxVolume: number;
}

export interface PopoverRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface PopoverCoords {
  left: number;
  top: number;
  placement: 'below' | 'above';
}

export function clampAudioLevel(value: unknown, fallback = 1): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, Math.round(value * 100) / 100));
}

export function sanitizeAudioMixerPrefs(raw: unknown): AudioMixerPrefs {
  if (!raw || typeof raw !== 'object') {
    return {
      musicVolume: DEFAULT_MASTER_MUSIC_VOLUME,
      sfxVolume: DEFAULT_MASTER_SFX_VOLUME,
    };
  }
  const obj = raw as Partial<AudioMixerPrefs>;
  return {
    musicVolume: clampAudioLevel(obj.musicVolume, DEFAULT_MASTER_MUSIC_VOLUME),
    sfxVolume: clampAudioLevel(obj.sfxVolume, DEFAULT_MASTER_SFX_VOLUME),
  };
}

export function formatVolumePercent(level: number): string {
  return `${Math.round(clampAudioLevel(level, 0) * 100)}%`;
}

export function computeScaledGain(baseGain: number, userLevel: number): number {
  if (!Number.isFinite(baseGain) || baseGain <= 0) return 0;
  return Math.max(0, Math.min(1, baseGain * clampAudioLevel(userLevel, 0)));
}

export function computeDropdownCoords(
  anchor: PopoverRect,
  popoverWidth: number,
  popoverHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  margin = 10,
  gap = 8
): PopoverCoords {
  const safeVw = Math.max(popoverWidth + margin * 2, viewportWidth);
  const safeVh = Math.max(popoverHeight + margin * 2, viewportHeight);

  // Align right edge with the trigger button (ideal for top-right audio controls)
  const preferredLeft = anchor.right - popoverWidth;
  const left = Math.max(margin, Math.min(safeVw - popoverWidth - margin, preferredLeft));

  const belowTop = anchor.bottom + gap;
  const fitsBelow = belowTop + popoverHeight + margin <= safeVh;
  if (fitsBelow) {
    return {
      left: Math.round(left),
      top: Math.round(belowTop),
      placement: 'below',
    };
  }

  const aboveTop = anchor.top - popoverHeight - gap;
  return {
    left: Math.round(left),
    top: Math.round(Math.max(margin, aboveTop)),
    placement: 'above',
  };
}

export function loadStoredAudioMixerPrefs(): AudioMixerPrefs {
  try {
    if (typeof localStorage === 'undefined') {
      return sanitizeAudioMixerPrefs(null);
    }
    const raw = localStorage.getItem(AUDIO_MIXER_STORAGE_KEY);
    if (!raw) return sanitizeAudioMixerPrefs(null);
    return sanitizeAudioMixerPrefs(JSON.parse(raw));
  } catch {
    return sanitizeAudioMixerPrefs(null);
  }
}

export function saveStoredAudioMixerPrefs(prefs: AudioMixerPrefs): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(AUDIO_MIXER_STORAGE_KEY, JSON.stringify(sanitizeAudioMixerPrefs(prefs)));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}
