import type { RarityTier } from '../types/cards';

export type PackRitualStage = 'select' | 'ready' | 'tearing' | 'stack' | 'summary';

export function isPackOpeningFocusStage(stage: PackRitualStage): boolean {
  return stage === 'ready' || stage === 'tearing' || stage === 'stack';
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
  spotlightDim: number; // 0..0.45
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
 * while Ultra Rara & Mítica pulls command genuine anticipation & spectacle.
 */
export function getPackBurstProfile(tier: RarityTier): PackBurstProfile {
  switch (tier) {
    case 'Mítica':
      return {
        particleCount: 240,
        burstSpeed: 1.42,
        lightRayScale: 1.45,
        shockwaveScale: 1.5,
        hitstopMs: 85,
        tremorPx: 5,
        spotlightDim: 0.36,
      };
    case 'Ultra Rara':
      return {
        particleCount: 185,
        burstSpeed: 1.24,
        lightRayScale: 1.22,
        shockwaveScale: 1.25,
        hitstopMs: 68,
        tremorPx: 3.5,
        spotlightDim: 0.24,
      };
    case 'Rara':
      return {
        particleCount: 135,
        burstSpeed: 1.05,
        lightRayScale: 1.0,
        shockwaveScale: 1.0,
        hitstopMs: 45,
        tremorPx: 2,
        spotlightDim: 0.12,
      };
    case 'Especial':
      return {
        particleCount: 95,
        burstSpeed: 0.9,
        lightRayScale: 0.78,
        shockwaveScale: 0.75,
        hitstopMs: 28,
        tremorPx: 1,
        spotlightDim: 0.05,
      };
    case 'Estándar':
    default:
      return {
        particleCount: 70,
        burstSpeed: 0.78,
        lightRayScale: 0.6,
        shockwaveScale: 0.55,
        hitstopMs: 0,
        tremorPx: 0,
        spotlightDim: 0,
      };
  }
}

/**
 * Deterministic timeline evaluator for the ~760ms post-tear opening sequence:
 * Hitstop -> Slit Flash & Torn Cap Launch -> Wrapper Drop -> Stack Rise.
 */
export function computePackTearingPhase(
  elapsedMs: number,
  profile: PackBurstProfile
): PackBurstPhase {
  const totalMs = 760 + profile.hitstopMs;
  const hitstopActive = elapsedMs < profile.hitstopMs;
  const activeMs = Math.max(0, elapsedMs - profile.hitstopMs);

  const slitFlashT = clamp01(activeMs / 340);
  const capFlyT = easeOutCubic(activeMs / 460);
  const wrapperDropT = easeOutCubic((activeMs - 140) / 480);
  const cardsRiseT = easeOutBack((activeMs - 180) / 520);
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
