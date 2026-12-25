import type { FinishId, RarityTier } from '../types/cards';

export type SurfaceAcousticCategory =
  | 'paper'
  | 'linen'
  | 'relief'
  | 'foil'
  | 'crystal'
  | 'acrylic-lens'
  | 'thermal'
  | 'ghost';

export interface SurfaceBrushProfile {
  category: SurfaceAcousticCategory;
  minIntervalMs: number;
  centerHz: number;
  q: number;
  gain: number;
  durationSec: number;
  usePinkNoise: boolean;
  ridgeTickHz?: number;
  ridgeTickGain?: number;
}

export interface RarityChimeProfile {
  notesHz: number[];
  stepSec: number;
  tailSec: number;
  baseGain: number;
  modalRatio: number | null;
  modalGain: number;
  subBloomHz: number | null;
}

export interface SnapImpactProfile {
  bodyStartHz: number;
  bodyEndHz: number;
  bodyDurationSec: number;
  bodyGain: number;
  snapFilterHz: number;
  snapGain: number;
  overtoneStartHz: number | null;
  overtoneEndHz: number | null;
  overtoneGain: number;
}

export type UiSwitchKind = 'tab' | 'select' | 'confirm' | 'toggle' | 'flip';

export interface UiSwitchProfile {
  clickFilterHz: number;
  clickGain: number;
  pingStartHz: number;
  pingEndHz: number;
  pingGain: number;
  durationSec: number;
}

export const MODAL_METALLIC_RATIOS = [1.0, 2.756, 5.404] as const;

export const SURFACE_BRUSH_PROFILES: Record<
  Exclude<FinishId, 'terciopelo-vampirico'>,
  SurfaceBrushProfile
> = {
  matte: {
    category: 'paper',
    minIntervalMs: 165,
    centerHz: 1550,
    q: 3.4,
    gain: 0.018,
    durationSec: 0.036,
    usePinkNoise: true,
  },
  satin: {
    category: 'paper',
    minIntervalMs: 160,
    centerHz: 1950,
    q: 3.0,
    gain: 0.017,
    durationSec: 0.038,
    usePinkNoise: true,
  },
  glossy: {
    category: 'paper',
    minIntervalMs: 155,
    centerHz: 2700,
    q: 4.0,
    gain: 0.016,
    durationSec: 0.03,
    usePinkNoise: true,
  },
  linen: {
    category: 'linen',
    minIntervalMs: 118,
    centerHz: 2150,
    q: 6.2,
    gain: 0.036,
    durationSec: 0.044,
    usePinkNoise: true,
    ridgeTickHz: 1320,
    ridgeTickGain: 0.007,
  },
  debossed: {
    category: 'relief',
    minIntervalMs: 125,
    centerHz: 2650,
    q: 5.8,
    gain: 0.028,
    durationSec: 0.038,
    usePinkNoise: true,
    ridgeTickHz: 1650,
    ridgeTickGain: 0.009,
  },
  embossed: {
    category: 'relief',
    minIntervalMs: 120,
    centerHz: 2950,
    q: 6.0,
    gain: 0.03,
    durationSec: 0.038,
    usePinkNoise: true,
    ridgeTickHz: 1850,
    ridgeTickGain: 0.01,
  },
  'spot-uv': {
    category: 'relief',
    minIntervalMs: 135,
    centerHz: 3300,
    q: 5.2,
    gain: 0.022,
    durationSec: 0.032,
    usePinkNoise: false,
  },
  'metallic-foil': {
    category: 'foil',
    minIntervalMs: 128,
    centerHz: 3900,
    q: 7.4,
    gain: 0.024,
    durationSec: 0.036,
    usePinkNoise: false,
    ridgeTickHz: 2480,
    ridgeTickGain: 0.008,
  },
  'reverse-holo': {
    category: 'foil',
    minIntervalMs: 132,
    centerHz: 4100,
    q: 7.0,
    gain: 0.022,
    durationSec: 0.034,
    usePinkNoise: false,
  },
  holo: {
    category: 'foil',
    minIntervalMs: 125,
    centerHz: 4350,
    q: 7.5,
    gain: 0.024,
    durationSec: 0.035,
    usePinkNoise: false,
    ridgeTickHz: 2740,
    ridgeTickGain: 0.008,
  },
  refractor: {
    category: 'crystal',
    minIntervalMs: 118,
    centerHz: 4800,
    q: 8.2,
    gain: 0.025,
    durationSec: 0.034,
    usePinkNoise: false,
    ridgeTickHz: 3250,
    ridgeTickGain: 0.01,
  },
  'cosmos-holo': {
    category: 'crystal',
    minIntervalMs: 120,
    centerHz: 4650,
    q: 7.8,
    gain: 0.024,
    durationSec: 0.036,
    usePinkNoise: false,
    ridgeTickHz: 3120,
    ridgeTickGain: 0.01,
  },
  'cracked-ice': {
    category: 'crystal',
    minIntervalMs: 105,
    centerHz: 5450,
    q: 9.0,
    gain: 0.032,
    durationSec: 0.034,
    usePinkNoise: false,
    ridgeTickHz: 3680,
    ridgeTickGain: 0.013,
  },
  'blacklight-uv': {
    category: 'foil',
    minIntervalMs: 135,
    centerHz: 3600,
    q: 6.4,
    gain: 0.02,
    durationSec: 0.034,
    usePinkNoise: false,
  },
  thermochromic: {
    category: 'thermal',
    minIntervalMs: 128,
    centerHz: 1480,
    q: 3.8,
    gain: 0.025,
    durationSec: 0.048,
    usePinkNoise: true,
    ridgeTickHz: 460,
    ridgeTickGain: 0.008,
  },
  'glow-in-dark': {
    category: 'foil',
    minIntervalMs: 135,
    centerHz: 3200,
    q: 5.8,
    gain: 0.02,
    durationSec: 0.036,
    usePinkNoise: true,
  },
  etched: {
    category: 'relief',
    minIntervalMs: 98,
    centerHz: 4250,
    q: 8.4,
    gain: 0.034,
    durationSec: 0.038,
    usePinkNoise: false,
    ridgeTickHz: 2560,
    ridgeTickGain: 0.012,
  },
  starlight: {
    category: 'crystal',
    minIntervalMs: 102,
    centerHz: 5150,
    q: 8.8,
    gain: 0.028,
    durationSec: 0.036,
    usePinkNoise: false,
    ridgeTickHz: 3920,
    ridgeTickGain: 0.014,
  },
  'die-cut': {
    category: 'acrylic-lens',
    minIntervalMs: 110,
    centerHz: 3950,
    q: 7.2,
    gain: 0.026,
    durationSec: 0.034,
    usePinkNoise: false,
    ridgeTickHz: 2240,
    ridgeTickGain: 0.011,
  },
  'ghost-rare': {
    category: 'ghost',
    minIntervalMs: 122,
    centerHz: 2900,
    q: 8.6,
    gain: 0.023,
    durationSec: 0.044,
    usePinkNoise: true,
    ridgeTickHz: 1980,
    ridgeTickGain: 0.009,
  },
  lenticular: {
    category: 'acrylic-lens',
    minIntervalMs: 84,
    centerHz: 4750,
    q: 9.8,
    gain: 0.03,
    durationSec: 0.034,
    usePinkNoise: false,
    ridgeTickHz: 2920,
    ridgeTickGain: 0.017,
  },
  'oro-macizo': {
    category: 'foil',
    minIntervalMs: 112,
    centerHz: 4500,
    q: 8.6,
    gain: 0.026,
    durationSec: 0.036,
    usePinkNoise: false,
    ridgeTickHz: 2860,
    ridgeTickGain: 0.011,
  },
  'bajo-cero': {
    category: 'crystal',
    minIntervalMs: 102,
    centerHz: 5750,
    q: 9.4,
    gain: 0.03,
    durationSec: 0.036,
    usePinkNoise: false,
    ridgeTickHz: 3980,
    ridgeTickGain: 0.013,
  },
  nevada: {
    category: 'ghost',
    minIntervalMs: 126,
    centerHz: 3600,
    q: 7.4,
    gain: 0.022,
    durationSec: 0.042,
    usePinkNoise: true,
    ridgeTickHz: 2450,
    ridgeTickGain: 0.008,
  },
  navidena: {
    category: 'crystal',
    minIntervalMs: 96,
    centerHz: 5100,
    q: 9.2,
    gain: 0.031,
    durationSec: 0.04,
    usePinkNoise: false,
    ridgeTickHz: 4220,
    ridgeTickGain: 0.015,
  },
  'fuegos-artificiales': {
    category: 'crystal',
    minIntervalMs: 92,
    centerHz: 5400,
    q: 9.5,
    gain: 0.032,
    durationSec: 0.042,
    usePinkNoise: false,
    ridgeTickHz: 4480,
    ridgeTickGain: 0.016,
  },
  'tallado-madera': {
    category: 'relief',
    minIntervalMs: 118,
    centerHz: 1120,
    q: 4.8,
    gain: 0.029,
    durationSec: 0.044,
    usePinkNoise: true,
    ridgeTickHz: 940,
    ridgeTickGain: 0.014,
  },
  corazones: {
    category: 'crystal',
    minIntervalMs: 92,
    centerHz: 5350,
    q: 9.2,
    gain: 0.032,
    durationSec: 0.044,
    usePinkNoise: false,
    ridgeTickHz: 4480,
    ridgeTickGain: 0.016,
  },
  'lazo-carmesi': {
    category: 'relief',
    minIntervalMs: 110,
    centerHz: 2450,
    q: 4.5,
    gain: 0.025,
    durationSec: 0.046,
    usePinkNoise: true,
    ridgeTickHz: 1980,
    ridgeTickGain: 0.012,
  },
  'petalo-sakura': {
    category: 'crystal',
    minIntervalMs: 98,
    centerHz: 4650,
    q: 7.5,
    gain: 0.026,
    durationSec: 0.048,
    usePinkNoise: false,
    ridgeTickHz: 3920,
    ridgeTickGain: 0.013,
  },
  'constelacion-duo': {
    category: 'crystal',
    minIntervalMs: 88,
    centerHz: 5900,
    q: 10.5,
    gain: 0.033,
    durationSec: 0.045,
    usePinkNoise: false,
    ridgeTickHz: 4950,
    ridgeTickGain: 0.017,
  },
};

export const RARITY_CHIME_PROFILES: Record<RarityTier, RarityChimeProfile> = {
  Estándar: {
    notesHz: [],
    stepSec: 0,
    tailSec: 0,
    baseGain: 0,
    modalRatio: null,
    modalGain: 0,
    subBloomHz: null,
  },
  Especial: {
    notesHz: [392.0, 523.25],
    stepSec: 0.055,
    tailSec: 0.34,
    baseGain: 0.065,
    modalRatio: 2.0,
    modalGain: 0.016,
    subBloomHz: null,
  },
  Rara: {
    notesHz: [440.0, 659.25, 880.0],
    stepSec: 0.058,
    tailSec: 0.42,
    baseGain: 0.075,
    modalRatio: 2.756,
    modalGain: 0.02,
    subBloomHz: null,
  },
  'Ultra Rara': {
    notesHz: [493.88, 659.25, 880.0, 1174.66],
    stepSec: 0.058,
    tailSec: 0.5,
    baseGain: 0.085,
    modalRatio: 2.756,
    modalGain: 0.028,
    subBloomHz: 123.47,
  },
  Mítica: {
    notesHz: [523.25, 659.25, 783.99, 1046.5, 1318.51],
    stepSec: 0.055,
    tailSec: 0.62,
    baseGain: 0.095,
    modalRatio: 2.756,
    modalGain: 0.036,
    subBloomHz: 130.81,
  },
};

export const SNAP_IMPACT_PROFILES: Record<RarityTier, SnapImpactProfile> = {
  Estándar: {
    bodyStartHz: 158,
    bodyEndHz: 52,
    bodyDurationSec: 0.12,
    bodyGain: 0.14,
    snapFilterHz: 1650,
    snapGain: 0.1,
    overtoneStartHz: null,
    overtoneEndHz: null,
    overtoneGain: 0,
  },
  Especial: {
    bodyStartHz: 148,
    bodyEndHz: 48,
    bodyDurationSec: 0.15,
    bodyGain: 0.16,
    snapFilterHz: 1900,
    snapGain: 0.12,
    overtoneStartHz: 523.25,
    overtoneEndHz: 783.99,
    overtoneGain: 0.045,
  },
  Rara: {
    bodyStartHz: 142,
    bodyEndHz: 45,
    bodyDurationSec: 0.17,
    bodyGain: 0.19,
    snapFilterHz: 2200,
    snapGain: 0.14,
    overtoneStartHz: 587.33,
    overtoneEndHz: 1046.5,
    overtoneGain: 0.06,
  },
  'Ultra Rara': {
    bodyStartHz: 130,
    bodyEndHz: 40,
    bodyDurationSec: 0.22,
    bodyGain: 0.24,
    snapFilterHz: 2600,
    snapGain: 0.16,
    overtoneStartHz: 740.0,
    overtoneEndHz: 1318.51,
    overtoneGain: 0.085,
  },
  Mítica: {
    bodyStartHz: 118,
    bodyEndHz: 36,
    bodyDurationSec: 0.26,
    bodyGain: 0.28,
    snapFilterHz: 2950,
    snapGain: 0.18,
    overtoneStartHz: 880.0,
    overtoneEndHz: 1567.98,
    overtoneGain: 0.11,
  },
};

export const UI_SWITCH_PROFILES: Record<UiSwitchKind, UiSwitchProfile> = {
  tab: {
    clickFilterHz: 2450,
    clickGain: 0.045,
    pingStartHz: 1380,
    pingEndHz: 980,
    pingGain: 0.032,
    durationSec: 0.026,
  },
  select: {
    clickFilterHz: 2900,
    clickGain: 0.052,
    pingStartHz: 1620,
    pingEndHz: 1180,
    pingGain: 0.038,
    durationSec: 0.028,
  },
  confirm: {
    clickFilterHz: 3200,
    clickGain: 0.058,
    pingStartHz: 1180,
    pingEndHz: 1760,
    pingGain: 0.045,
    durationSec: 0.042,
  },
  toggle: {
    clickFilterHz: 2200,
    clickGain: 0.042,
    pingStartHz: 1120,
    pingEndHz: 780,
    pingGain: 0.034,
    durationSec: 0.028,
  },
  flip: {
    clickFilterHz: 1850,
    clickGain: 0.06,
    pingStartHz: 620,
    pingEndHz: 1240,
    pingGain: 0.04,
    durationSec: 0.05,
  },
};

export function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function clampPan(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-0.85, Math.min(0.85, value));
}

export function computeHumanizedMultiplier(
  rngValue: number,
  spread = 0.045
): number {
  const safeRng = clampUnit(rngValue);
  const safeSpread = Math.max(0, Math.min(0.25, spread));
  return 1 + (safeRng * 2 - 1) * safeSpread;
}

export function generatePinkNoiseSamples(length: number, rng: () => number = Math.random): Float32Array {
  const count = Math.max(1, Math.floor(length));
  const out = new Float32Array(count);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let i = 0; i < count; i++) {
    const white = rng() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
    out[i] = Math.max(-1, Math.min(1, sample));
  }
  return out;
}

export const BALATRO_SCORING_PITCH_BASE = 0.85;
export const BALATRO_SCORING_PITCH_STEP_RATIO = 1.055;
export const BALATRO_SCORING_PITCH_MAX = 2.0;
export const BALATRO_CHIP_PITCH_MAX = 1.72;

/**
 * Balatro-inspired escalating pitch curve for consecutive card/joker Mult triggers.
 * Starts slightly deeper than natural pitch (0.85) and climbs smoothly with each consecutive
 * mult hit, capping safely at 2.0x.
 */
export function computeBalatroScoringPitch(streakIndex: number): number {
  const safeIndex = Math.max(0, Math.floor(Number.isFinite(streakIndex) ? streakIndex : 0));
  const raw = BALATRO_SCORING_PITCH_BASE * Math.pow(BALATRO_SCORING_PITCH_STEP_RATIO, safeIndex);
  return Math.min(BALATRO_SCORING_PITCH_MAX, Number(raw.toFixed(4)));
}

/**
 * Escalating pitch curve dedicated to Chip scoring triggers.
 * Separate from Mult triggers and dynamically dampens its step ratio as totalChipTriggers
 * increases so long chip chains still rise perceptibly without reaching piercing pitches.
 */
export function computeBalatroChipPitch(chipStreakIndex: number, totalChipTriggers = 1): number {
  const safeIndex = Math.max(0, Math.floor(Number.isFinite(chipStreakIndex) ? chipStreakIndex : 0));
  const safeTotal = Math.max(1, Math.floor(Number.isFinite(totalChipTriggers) ? totalChipTriggers : 1));
  const extraTriggers = Math.max(0, safeTotal - 5);
  const stepRatio = 1 + 0.052 / (1 + extraTriggers * 0.13);
  const raw = BALATRO_SCORING_PITCH_BASE * Math.pow(stepRatio, safeIndex);
  return Math.min(BALATRO_CHIP_PITCH_MAX, Number(raw.toFixed(4)));
}

export interface DaglatroScoringAudioCue {
  kind: 'chips' | 'mult' | 'money' | 'none';
  isXMult: boolean;
  streakIndex: number;
  channelTotal: number;
}

/**
 * Maps a DAGlatro scoring step inside an event sequence to its sound cue and
 * separate channel streak index (Chips streak and Mult/XMult streak scale independently).
 */
export function getDaglatroScoringStepAudio(
  events: ReadonlyArray<{ targetType: 'hand' | 'card' | 'joker' | 'boss'; tone: 'chips' | 'mult' | 'xmult' | 'money' | 'rule' }>,
  stepIndex: number
): DaglatroScoringAudioCue {
  const curr = events[stepIndex];
  if (!curr) {
    return { kind: 'none', isXMult: false, streakIndex: 0, channelTotal: 0 };
  }

  let chipStreakCount = 0;
  let multStreakCount = 0;
  let totalChipTriggers = 0;
  let totalMultTriggers = 0;

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (ev.targetType !== 'card' && ev.targetType !== 'joker') continue;
    if (ev.tone === 'chips') {
      totalChipTriggers++;
      if (i < stepIndex) chipStreakCount++;
    } else if (ev.tone === 'mult' || ev.tone === 'xmult') {
      totalMultTriggers++;
      if (i < stepIndex) multStreakCount++;
    }
  }

  if (curr.tone === 'money') {
    return { kind: 'money', isXMult: false, streakIndex: 0, channelTotal: 0 };
  }

  if (curr.targetType === 'card' || curr.targetType === 'joker') {
    if (curr.tone === 'chips') {
      return {
        kind: 'chips',
        isXMult: false,
        streakIndex: chipStreakCount,
        channelTotal: Math.max(1, totalChipTriggers),
      };
    }
    if (curr.tone === 'mult' || curr.tone === 'xmult') {
      return {
        kind: 'mult',
        isXMult: curr.tone === 'xmult',
        streakIndex: multStreakCount,
        channelTotal: Math.max(1, totalMultTriggers),
      };
    }
  }

  return { kind: 'none', isXMult: false, streakIndex: 0, channelTotal: 0 };
}


