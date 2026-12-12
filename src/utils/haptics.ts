/**
 * Subtle tactile haptic feedback engine using Web Vibration API with
 * per-channel cooldowns and reduced-motion compliance.
 */

let lastLenticularDetentMs = 0;
let lastTearTickMs = 0;

function canVibrate(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false;
  }
  if (typeof window !== 'undefined' && window.matchMedia) {
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return false;
      }
    } catch {
      // ignore
    }
  }
  return true;
}

function pulse(pattern: number | number[]): void {
  if (!canVibrate()) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore browser security/gesture restriction errors silently
  }
}

export const haptics = {
  tap(): void {
    pulse(8);
  },
  flip(): void {
    pulse([12, 24, 16]);
  },
  effectToggle(): void {
    pulse(9);
  },
  zoomSnap(): void {
    pulse(10);
  },
  gyroCalibrate(): void {
    pulse([8, 16, 12]);
  },
  dismiss(): void {
    pulse(14);
  },
  lenticularDetent(): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - lastLenticularDetentMs < 95) return;
    lastLenticularDetentMs = now;
    pulse(7);
  },
  cardTearTick(): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - lastTearTickMs < 65) return;
    lastTearTickMs = now;
    pulse(6);
  },
  cardFling(): void {
    pulse([10, 14, 14]);
  },
};
