import { FINISH_MAP } from '../data/finishes';
import type { FinishSpec, OwnedCardInstance, RarityTier } from '../types/cards';

export type PackRitualStage =
  | 'select'
  | 'ready'
  | 'tearing'
  | 'stack'
  | 'summary'
  | 'multi_opening'
  | 'multi_summary';

export function isPackOpeningFocusStage(stage: PackRitualStage): boolean {
  return stage === 'ready' || stage === 'tearing' || stage === 'stack' || stage === 'multi_opening';
}

export interface TearKinematicsInput {
  deltaX: number;
  stripWidth: number;
  velocityX: number; // px/ms
  prevProgress: number; // 0..100
  isHeavyPull: boolean;
  tearDirection?: 1 | -1;
}

export interface TearKinematicsResult {
  progress: number; // 0..100
  resistanceFactor: number; // 0..1 (higher = heavier tactile drag)
  lightLeakIntensity: number; // 0..1
  tremorIntensity: number; // 0..1
  shouldSnapOpen: boolean;
  direction: 1 | -1;
}

export interface SwipePhysicsResult {
  translateX: number;
  translateY: number;
  rotateDeg: number;
  scale: number;
  nextCardProgress: number; // 0..1
  shouldCommit: boolean;
  commitDirection: -1 | 1;
}

export interface PackBurstProfile {
  particleCount: number;
  burstSpeed: number;
  lightRayScale: number;
  shockwaveScale: number;
  hitstopMs: number;
  tremorPx: number;
  spotlightDim: number; // 0..0.55
}

export interface PackRarityGlowSpec {
  tier: RarityTier;
  tierRank: 1 | 2 | 3 | 4 | 5;
  label: string;
  primaryHex: string;
  secondaryHex: string;
  tertiaryHex: string;
  beamCount: number;
  ringCount: number;
  ambientScale: number;
  ambientOpacity: number;
  isPrismatic: boolean;
}

export interface PackMaxRaritySummary {
  maxFinish: FinishSpec;
  maxTier: RarityTier;
  hasLenticular: boolean;
}

export interface PackBurstPhase {
  hitstopActive: boolean;
  slitFlashT: number; // 0..1 (peaks early, fades out)
  capFlyT: number; // 0..1 (torn cap fly-off)
  wrapperDropT: number; // 0..1 (lower pouch drops away)
  cardsRiseT: number; // 0..1 (5-card stack rises smoothly)
  isComplete: boolean;
}

export function clamp01(val: number): number {
  return Math.max(0, Math.min(1, val));
}

function easeOutCubic(t: number): number {
  const u = clamp01(t);
  return 1 - Math.pow(1 - u, 3);
}

function easeOutBack(t: number): number {
  const u = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
}

/**
 * Evaluates all cards inside an opened pack (regardless of stack order) to determine
 * the maximum rarity tier and whether any Lenticular finish is present.
 */
export function getPackMaxRaritySummary(
  cards: ReadonlyArray<Pick<OwnedCardInstance, 'finishId'>>
): PackMaxRaritySummary {
  let maxFinish: FinishSpec = FINISH_MAP.matte;
  let hasLenticular = false;

  for (const card of cards) {
    const spec = FINISH_MAP[card.finishId];
    if (!spec) continue;
    if (card.finishId === 'lenticular') {
      hasLenticular = true;
    }
    if (spec.order > maxFinish.order) {
      maxFinish = spec;
    }
  }

  return {
    maxFinish,
    maxTier: maxFinish.tier,
    hasLenticular,
  };
}

/**
 * Maps each of the 5 rarity tiers (Estándar -> Mítica) to a distinct, unmistakable
 * pack-opening glow signature, plus a full prismatic spectrum override for Lenticular pulls.
 */
export function getPackRarityGlow(
  tier: RarityTier,
  hasLenticular = false
): PackRarityGlowSpec {
  if (hasLenticular) {
    return {
      tier: 'Mítica',
      tierRank: 5,
      label: 'Lenticular Prismática',
      primaryHex: '#67E8F9',
      secondaryHex: '#EC4899',
      tertiaryHex: '#FDE047',
      beamCount: 16,
      ringCount: 3,
      ambientScale: 1.62,
      ambientOpacity: 1.0,
      isPrismatic: true,
    };
  }

  switch (tier) {
    case 'Mítica':
      return {
        tier: 'Mítica',
        tierRank: 5,
        label: 'Mítica',
        primaryHex: '#FACC15',
        secondaryHex: '#F59E0B',
        tertiaryHex: '#FEF08A',
        beamCount: 14,
        ringCount: 3,
        ambientScale: 1.46,
        ambientOpacity: 1.0,
        isPrismatic: false,
      };
    case 'Ultra Rara':
      return {
        tier: 'Ultra Rara',
        tierRank: 4,
        label: 'Ultra Rara',
        primaryHex: '#A855F7',
        secondaryHex: '#F472B6',
        tertiaryHex: '#E9D5FF',
        beamCount: 10,
        ringCount: 2,
        ambientScale: 1.3,
        ambientOpacity: 0.96,
        isPrismatic: false,
      };
    case 'Rara':
      return {
        tier: 'Rara',
        tierRank: 3,
        label: 'Rara',
        primaryHex: '#0EA5E9',
        secondaryHex: '#38BDF8',
        tertiaryHex: '#BAE6FD',
        beamCount: 6,
        ringCount: 1,
        ambientScale: 1.12,
        ambientOpacity: 0.84,
        isPrismatic: false,
      };
    case 'Especial':
      return {
        tier: 'Especial',
        tierRank: 2,
        label: 'Especial',
        primaryHex: '#10B981',
        secondaryHex: '#6EE7B7',
        tertiaryHex: '#A7F3D0',
        beamCount: 4,
        ringCount: 1,
        ambientScale: 0.94,
        ambientOpacity: 0.68,
        isPrismatic: false,
      };
    case 'Estándar':
    default:
      return {
        tier: 'Estándar',
        tierRank: 1,
        label: 'Estándar',
        primaryHex: '#CBD5E1',
        secondaryHex: '#F8FAFC',
        tertiaryHex: '#94A3B8',
        beamCount: 0,
        ringCount: 0,
        ambientScale: 0.72,
        ambientOpacity: 0.42,
        isPrismatic: false,
      };
  }
}

/**
 * Computes progressive foil tear kinematics with subtle tactile resistance
 * in the middle of the seam and velocity-aware snap-open detection from either edge.
 */
export function computeTearKinematics({
  deltaX,
  stripWidth,
  velocityX,
  prevProgress,
  isHeavyPull,
  tearDirection,
}: TearKinematicsInput): TearKinematicsResult {
  const effectiveWidth = Math.max(140, stripWidth);
  const direction: 1 | -1 = tearDirection ?? (deltaX < 0 ? -1 : 1);
  const effectiveDelta = tearDirection ? Math.max(0, deltaX * direction) : Math.abs(deltaX);
  const effectiveVel = velocityX * direction;
  const rawPct = Math.max(0, (effectiveDelta / effectiveWidth) * 108);

  // Subtle foil tension band around 35%..72% so heavy pulls feel physically taut
  let resistanceFactor = 0.12;
  let adjustedPct = rawPct;
  if (rawPct > 30 && rawPct < 75) {
    const midBand = Math.sin(((rawPct - 30) / 45) * Math.PI);
    resistanceFactor = (isHeavyPull ? 0.34 : 0.18) * midBand;
    adjustedPct = rawPct - midBand * (isHeavyPull ? 6.5 : 2.5);
  }

  const progress = Math.max(prevProgress * 0.92, Math.min(100, Math.max(0, adjustedPct)));
  const lightLeakIntensity = clamp01((progress - 10) / 70);
  const tremorIntensity =
    progress >= 24 ? clamp01((progress - 24) / 60) * (isHeavyPull ? 1.0 : 0.38) : 0;

  // Snap open when torn nearly all the way or fast flick past midpoint (either direction)
  const shouldSnapOpen =
    progress >= 90 || (progress >= 54 && effectiveVel > 0.72);

  return {
    progress,
    resistanceFactor,
    lightLeakIntensity,
    tremorIntensity,
    shouldSnapOpen,
    direction,
  };
}

/**
 * Computes spring-guided lateral card swipe physics & next-card reveal curve.
 */
export function computeCardSwipePhysics(
  dragX: number,
  velocityX: number,
  thresholdPx = 88
): SwipePhysicsResult {
  const absX = Math.abs(dragX);
  const absVel = Math.abs(velocityX);
  const norm = clamp01(absX / (thresholdPx * 1.45));

  const translateX = dragX;
  const translateY = -Math.sin(norm * Math.PI * 0.5) * 14 + norm * 8;
  const rotateDeg = Math.max(-22, Math.min(22, dragX * 0.068));
  const scale = 1 + norm * 0.035;
  const nextCardProgress = easeOutCubic(clamp01(absX / (thresholdPx * 1.1)));

  const shouldCommit = absX >= thresholdPx || (absX >= 34 && absVel >= 0.52);
  const commitDirection: -1 | 1 = dragX < 0 ? -1 : 1;

  return {
    translateX,
    translateY,
    rotateDeg,
    scale,
    nextCardProgress,
    shouldCommit,
    commitDirection,
  };
}

/**
 * Returns rarity-calibrated post-tear burst parameters so standard packs feel crisp
 * while Ultra Rara, Mítica, and Lenticular pulls command genuine anticipation & spectacle.
 */
export function getPackBurstProfile(
  tier: RarityTier,
  hasLenticular = false
): PackBurstProfile {
  if (hasLenticular) {
    return {
      particleCount: 280,
      burstSpeed: 1.56,
      lightRayScale: 1.85,
      shockwaveScale: 1.75,
      hitstopMs: 135,
      tremorPx: 6.5,
      spotlightDim: 0.52,
    };
  }

  switch (tier) {
    case 'Mítica':
      return {
        particleCount: 240,
        burstSpeed: 1.44,
        lightRayScale: 1.62,
        shockwaveScale: 1.55,
        hitstopMs: 95,
        tremorPx: 5.5,
        spotlightDim: 0.42,
      };
    case 'Ultra Rara':
      return {
        particleCount: 195,
        burstSpeed: 1.26,
        lightRayScale: 1.38,
        shockwaveScale: 1.3,
        hitstopMs: 74,
        tremorPx: 3.8,
        spotlightDim: 0.3,
      };
    case 'Rara':
      return {
        particleCount: 140,
        burstSpeed: 1.08,
        lightRayScale: 1.12,
        shockwaveScale: 1.05,
        hitstopMs: 48,
        tremorPx: 2.2,
        spotlightDim: 0.16,
      };
    case 'Especial':
      return {
        particleCount: 95,
        burstSpeed: 0.92,
        lightRayScale: 0.85,
        shockwaveScale: 0.82,
        hitstopMs: 28,
        tremorPx: 1.2,
        spotlightDim: 0.08,
      };
    case 'Estándar':
    default:
      return {
        particleCount: 55,
        burstSpeed: 0.72,
        lightRayScale: 0.52,
        shockwaveScale: 0.5,
        hitstopMs: 0,
        tremorPx: 0,
        spotlightDim: 0,
      };
  }
}

/**
 * Deterministic timeline evaluator for the post-tear opening sequence:
 * Hitstop -> Slit Flash & Torn Cap Launch -> Wrapper Drop -> Stack Rise.
 * Lenticular pulls extend the dramatic prismatic eruption cleanly to ~1415ms.
 */
export function computePackTearingPhase(
  elapsedMs: number,
  profile: PackBurstProfile,
  hasLenticular = false
): PackBurstPhase {
  const totalMs = (hasLenticular ? 1280 : 760) + profile.hitstopMs;
  const hitstopActive = elapsedMs < profile.hitstopMs;
  const activeMs = Math.max(0, elapsedMs - profile.hitstopMs);

  const slitFlashT = clamp01(activeMs / (hasLenticular ? 560 : 340));
  const capFlyT = easeOutCubic(activeMs / (hasLenticular ? 620 : 460));
  const wrapperDropT = easeOutCubic((activeMs - (hasLenticular ? 340 : 140)) / (hasLenticular ? 620 : 480));
  const cardsRiseT = easeOutBack((activeMs - (hasLenticular ? 420 : 180)) / (hasLenticular ? 760 : 520));
  const isComplete = elapsedMs >= totalMs;

  return {
    hitstopActive,
    slitFlashT,
    capFlyT,
    wrapperDropT,
    cardsRiseT,
    isComplete,
  };
}
