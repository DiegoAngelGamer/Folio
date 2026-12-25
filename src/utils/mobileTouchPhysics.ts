import { computeLenticularSweep, dampValue } from './shaderMath';

export const MIN_INSPECTOR_ZOOM = 0.8;
export const MAX_INSPECTOR_ZOOM = 6.0;
const MAX_TILT_X_DEG = 35;

export interface InspectorOrbitState {
  rotX: number;
  rotY: number;
  velX: number;
  velY: number;
}

export interface CameraPanOffset {
  x: number;
  y: number;
}

export interface GyroCalibration {
  baselineBeta: number;
  baselineGamma: number;
}

export interface GyroTiltResult {
  rotX: number;
  rotY: number;
  pointerX: number;
  pointerY: number;
}

export interface SwipeDismissMetrics {
  progress: number;
  opacity: number;
  scale: number;
  shouldDismiss: boolean;
}

export interface TapRecord {
  timeMs: number;
  x: number;
  y: number;
}

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.max(MIN_INSPECTOR_ZOOM, Math.min(MAX_INSPECTOR_ZOOM, Number(zoom.toFixed(3))));
}

/**
 * Clamps 3D inspector camera pan offset in world units so users can inspect every
 * corner/edge even at 6x zoom without losing the card completely off-stage.
 */
export function clampCameraPan(x: number, y: number, zoom = 1): CameraPanOffset {
  const safeZoom = clampZoom(zoom);
  const maxPanX = 0.72 + Math.min(0.45, Math.max(0, (safeZoom - 1) * 0.08));
  const maxPanY = 0.96 + Math.min(0.5, Math.max(0, (safeZoom - 1) * 0.09));
  const safeX = Number.isFinite(x) ? Math.max(-maxPanX, Math.min(maxPanX, x)) : 0;
  const safeY = Number.isFinite(y) ? Math.max(-maxPanY, Math.min(maxPanY, y)) : 0;
  return {
    x: Number(safeX.toFixed(4)),
    y: Number(safeY.toFixed(4)),
  };
}

/**
 * Computes responsive wheel zoom progression across [0.8x .. 6.0x].
 */
export function computeWheelZoomStep(currentZoom: number, normalizedDeltaY: number): number {
  const safeCurrent = clampZoom(currentZoom);
  const scaleFactor = Math.exp(-normalizedDeltaY * 0.0018);
  return clampZoom(safeCurrent * scaleFactor);
}

/**
 * Applies physical rubber-band resistance when dragging vertical pitch beyond +-35 deg,
 * preventing hard brick-wall stops while preserving elastic spring-back on release.
 */
export function applyRubberBandTiltX(rawX: number, limit = MAX_TILT_X_DEG): number {
  if (Math.abs(rawX) <= limit) return rawX;
  const sign = Math.sign(rawX);
  const overshoot = Math.abs(rawX) - limit;
  const damped = limit + (overshoot * 18) / (overshoot + 36);
  return sign * Math.min(limit + 14, damped);
}

/**
 * Normalizes angular delta into [-180, 180] degrees so sensor wraparound never jumps.
 */
function normalizeAngleDelta(angle: number, baseline: number): number {
  let diff = angle - baseline;
  while (diff > 180) diff -= 360;
  while (diff < -180) diff += 360;
  return diff;
}

/**
 * Maps DeviceOrientationEvent beta/gamma angles relative to user posture baseline
 * into smooth 3D card tilt and holographic specular pointer coordinates.
 */
export function mapDeviceOrientationToTilt(
  beta: number | null | undefined,
  gamma: number | null | undefined,
  calibration: GyroCalibration
): GyroTiltResult | null {
  if (typeof beta !== 'number' || typeof gamma !== 'number' || !Number.isFinite(beta) || !Number.isFinite(gamma)) {
    return null;
  }

  const dGamma = normalizeAngleDelta(gamma, calibration.baselineGamma);
  const dBeta = normalizeAngleDelta(beta, calibration.baselineBeta);

  const clampedGamma = Math.max(-36, Math.min(36, dGamma));
  const clampedBeta = Math.max(-32, Math.min(32, dBeta));

  const rotY = (clampedGamma / 36) * 28 + 0;
  const rotX = -(clampedBeta / 32) * 22 + 0;

  const pointerX = Math.max(6, Math.min(94, 50 + (clampedGamma / 36) * 42));
  const pointerY = Math.max(6, Math.min(94, 50 + (clampedBeta / 32) * 38));

  return { rotX, rotY, pointerX, pointerY };
}

/**
 * Steps 60fps 3D orbit inertia + elastic spring return.
 * Supports free 360-degree horizontal momentum glide on rotY while elastically
 * snapping rubber-banded rotX back inside [-35, 35] or tracking gyro targets smoothly.
 */
export function stepOrbitSpring(
  state: InspectorOrbitState,
  dt: number,
  options: {
    isDragging: boolean;
    gyroTarget?: { rotX: number; rotY: number } | null;
  }
): { state: InspectorOrbitState; settled: boolean } {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));

  if (options.isDragging) {
    return { state, settled: false };
  }

  if (options.gyroTarget) {
    const nextRotX = dampValue(state.rotX, options.gyroTarget.rotX, 11, safeDt);
    const nextRotY = dampValue(state.rotY, options.gyroTarget.rotY, 11, safeDt);
    return {
      state: {
        rotX: nextRotX,
        rotY: nextRotY,
        velX: 0,
        velY: 0,
      },
      settled: false,
    };
  }

  // Horizontal inertia glide with exponential air-drag
  const decayY = Math.exp(-5.4 * safeDt);
  const nextVelY = Math.abs(state.velY) < 0.6 ? 0 : state.velY * decayY;
  const nextRotY = state.rotY + nextVelY * safeDt;

  // Vertical spring-damper: bounce cleanly back into [-MAX_TILT_X_DEG, MAX_TILT_X_DEG]
  let nextRotX = state.rotX;
  let nextVelX = state.velX;
  if (Math.abs(nextRotX) > MAX_TILT_X_DEG) {
    const targetX = Math.sign(nextRotX) * MAX_TILT_X_DEG;
    const springForce = (targetX - nextRotX) * 195;
    nextVelX = (nextVelX + springForce * safeDt) * Math.exp(-16 * safeDt);
    nextRotX += nextVelX * safeDt;
    if (Math.abs(nextRotX - targetX) < 0.05 && Math.abs(nextVelX) < 0.8) {
      nextRotX = targetX;
      nextVelX = 0;
    }
  } else {
    const decayX = Math.exp(-6.2 * safeDt);
    nextVelX = Math.abs(nextVelX) < 0.6 ? 0 : nextVelX * decayX;
    nextRotX = Math.max(-MAX_TILT_X_DEG, Math.min(MAX_TILT_X_DEG, nextRotX + nextVelX * safeDt));
  }

  const settled = nextVelX === 0 && nextVelY === 0 && Math.abs(nextRotX) <= MAX_TILT_X_DEG;
  return {
    state: {
      rotX: nextRotX,
      rotY: nextRotY,
      velX: nextVelX,
      velY: nextVelY,
    },
    settled,
  };
}

export function computePinchDistance(
  p1: { x: number; y: number },
  p2: { x: number; y: number }
): number {
  return Math.hypot(p2.x - p1.x, p2.y - p1.y);
}

export function computeNextPinchZoom(
  initialZoom: number,
  initialDistance: number,
  currentDistance: number
): number {
  if (initialDistance <= 4 || currentDistance <= 0) return clampZoom(initialZoom);
  const ratio = currentDistance / initialDistance;
  return clampZoom(initialZoom * ratio);
}

export function evaluateSwipeDismiss(dragY: number, velocityY: number): SwipeDismissMetrics {
  const clampedY = Math.max(0, dragY);
  const progress = Math.max(0, Math.min(1, clampedY / 160));
  const opacity = Number((1 - progress * 0.65).toFixed(3));
  const scale = Number((1 - progress * 0.08).toFixed(4));
  const shouldDismiss = clampedY >= 110 || (clampedY >= 38 && velocityY >= 640);
  return {
    progress,
    opacity,
    scale,
    shouldDismiss,
  };
}

export function isDoubleTap(
  prevTap: TapRecord | null,
  nowMs: number,
  x: number,
  y: number
): boolean {
  if (!prevTap) return false;
  const dt = nowMs - prevTap.timeMs;
  const dist = Math.hypot(x - prevTap.x, y - prevTap.y);
  return dt > 0 && dt <= 290 && dist <= 34;
}

export function getLenticularPhaseDetent(rotY: number, pointerNormX = 0.5): -1 | 0 | 1 {
  const sweep = computeLenticularSweep(rotY, 0.5, pointerNormX);
  if (sweep < -0.34) return -1;
  if (sweep > 0.34) return 1;
  return 0;
}

/**
 * Maps an unbounded orbit angle (degrees) to a smooth, 360°-periodic parallax
 * offset strictly bounded within [-maxPx, +maxPx] so decorative stage layers
 * never drift off-screen after repeated rotations in the same direction.
 */
export function computeBoundedTiltParallax(angleDeg: number, maxPx: number): number {
  if (!Number.isFinite(angleDeg) || !Number.isFinite(maxPx) || maxPx <= 0) return 0;
  return Math.sin((angleDeg * Math.PI) / 180) * maxPx;
}

export const MOBILE_VIEWPORT_MAX_PX = 1023;

export interface CardRenderBudget {
  imageQuality: 'preview' | 'hd';
  maxTextureDim: number;
  maxDpr: number;
}

export function detectMobileViewport(widthPx?: number): boolean {
  if (typeof widthPx === 'number' && Number.isFinite(widthPx)) {
    return widthPx <= MOBILE_VIEWPORT_MAX_PX;
  }
  if (typeof window === 'undefined') return false;
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia(`(max-width: ${MOBILE_VIEWPORT_MAX_PX}px)`).matches;
  }
  return window.innerWidth <= MOBILE_VIEWPORT_MAX_PX;
}

export function resolveCardRenderBudget(options: {
  isMobile: boolean;
  highResRequested: boolean;
  isFullscreen: boolean;
  isSoftwareGl?: boolean;
}): CardRenderBudget {
  if (options.isSoftwareGl) {
    return {
      imageQuality: 'preview',
      maxTextureDim: options.isMobile ? 512 : options.isFullscreen ? 800 : 680,
      maxDpr: 0.75,
    };
  }

  const allowHd = options.isMobile
    ? options.highResRequested && options.isFullscreen
    : options.highResRequested;

  if (allowHd) {
    return {
      imageQuality: 'hd',
      maxTextureDim: 2560,
      maxDpr: 2.0,
    };
  }

  return {
    imageQuality: 'preview',
    maxTextureDim: options.isMobile ? 720 : 1024,
    maxDpr: options.isMobile ? 1.25 : 1.75,
  };
}
