export type HardwareAccelerationReason =
  | 'accelerated'
  | 'no-webgl'
  | 'performance-caveat'
  | 'software-renderer';

export interface HardwareAccelerationStatus {
  accelerated: boolean;
  isSoftwareMode: boolean;
  reason: HardwareAccelerationReason;
  renderer: string;
}

const PERFORMANCE_MODE_STORAGE_KEY = 'folio_performance_mode_v1';

const SOFTWARE_RENDERER_REGEX =
  /SwiftShader|llvmpipe|softpipe|swrast|Mesa Offscreen|Software|Microsoft Basic Render|Basic Render Driver|GDI Generic|Apple Software Renderer|Emulated/i;

export function isSoftwareRendererName(renderer: string): boolean {
  if (!renderer) return false;
  return SOFTWARE_RENDERER_REGEX.test(renderer);
}

export function classifyHardwareAcceleration(probe: {
  hasAnyWebGl: boolean;
  hasFastWebGl: boolean;
  renderer?: string;
}): HardwareAccelerationStatus {
  const renderer = (probe.renderer ?? '').trim();

  if (!probe.hasAnyWebGl) {
    return {
      accelerated: false,
      isSoftwareMode: true,
      reason: 'no-webgl',
      renderer,
    };
  }

  if (isSoftwareRendererName(renderer)) {
    return {
      accelerated: false,
      isSoftwareMode: true,
      reason: 'software-renderer',
      renderer,
    };
  }

  if (!probe.hasFastWebGl) {
    return {
      accelerated: false,
      isSoftwareMode: true,
      reason: 'performance-caveat',
      renderer,
    };
  }

  return {
    accelerated: true,
    isSoftwareMode: false,
    reason: 'accelerated',
    renderer,
  };
}

let cachedStatus: HardwareAccelerationStatus | null = null;
let idleProbeScheduled = false;

const OPTIMISTIC_DEFAULT_STATUS: HardwareAccelerationStatus = {
  accelerated: true,
  isSoftwareMode: false,
  reason: 'accelerated',
  renderer: '',
};

function notifyPerformanceModeListeners(): void {
  performanceModeListeners.forEach((listener) => listener());
}

/**
 * Returns the cached hardware-acceleration status without spinning up a
 * throwaway WebGL context on the critical first-paint path.
 */
export function peekHardwareAcceleration(): HardwareAccelerationStatus {
  return cachedStatus ?? OPTIMISTIC_DEFAULT_STATUS;
}

/**
 * Seeds the cached hardware-acceleration status directly from an already
 * created WebGL context so startup never allocates and destroys a probe context.
 */
export function seedHardwareAccelerationFromContext(
  gl: WebGLRenderingContext | WebGL2RenderingContext | null
): HardwareAccelerationStatus {
  if (cachedStatus) return cachedStatus;
  if (!gl) {
    cachedStatus = classifyHardwareAcceleration({
      hasAnyWebGl: false,
      hasFastWebGl: false,
    });
    notifyPerformanceModeListeners();
    return cachedStatus;
  }
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const renderer = String(gl.getParameter(param) || '');
    const attrs = typeof gl.getContextAttributes === 'function' ? gl.getContextAttributes() : null;
    const hasCaveat = Boolean(attrs?.failIfMajorPerformanceCaveat);
    cachedStatus = classifyHardwareAcceleration({
      hasAnyWebGl: true,
      hasFastWebGl: !hasCaveat || !isSoftwareRendererName(renderer),
      renderer,
    });
  } catch {
    cachedStatus = OPTIMISTIC_DEFAULT_STATUS;
  }
  notifyPerformanceModeListeners();
  return cachedStatus;
}

/**
 * Schedules a single non-blocking hardware-acceleration probe after first paint
 * only if no WebGL context has already seeded cachedStatus.
 */
export function scheduleHardwareAccelerationProbe(
  onResolved?: (status: HardwareAccelerationStatus) => void
): () => void {
  if (cachedStatus) {
    onResolved?.(cachedStatus);
    return () => {};
  }
  if (typeof window === 'undefined' || idleProbeScheduled) {
    return () => {};
  }
  idleProbeScheduled = true;
  let cancelled = false;
  let raf1 = 0;
  let raf2 = 0;
  let idleId = 0;
  let timeoutId = 0;

  const runProbe = () => {
    idleProbeScheduled = false;
    if (cancelled) return;
    const resolved = cachedStatus ?? detectHardwareAcceleration();
    onResolved?.(resolved);
  };

  raf1 = window.requestAnimationFrame(() => {
    raf2 = window.requestAnimationFrame(() => {
      if (cancelled) return;
      if (typeof window.requestIdleCallback === 'function') {
        idleId = window.requestIdleCallback(runProbe, { timeout: 1200 });
      } else {
        timeoutId = window.setTimeout(runProbe, 120);
      }
    });
  });

  return () => {
    cancelled = true;
    idleProbeScheduled = false;
    if (raf1) window.cancelAnimationFrame(raf1);
    if (raf2) window.cancelAnimationFrame(raf2);
    if (idleId && typeof window.cancelIdleCallback === 'function') {
      window.cancelIdleCallback(idleId);
    }
    if (timeoutId) window.clearTimeout(timeoutId);
  };
}

export function detectHardwareAcceleration(): HardwareAccelerationStatus {
  if (cachedStatus) return cachedStatus;

  if (typeof document === 'undefined') {
    return OPTIMISTIC_DEFAULT_STATUS;
  }

  try {
    const readRendererName = (gl: WebGLRenderingContext | WebGL2RenderingContext): string => {
      try {
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        return String(gl.getParameter(param) || '');
      } catch {
        return '';
      }
    };

    const fastCanvas = document.createElement('canvas');
    const fastOpts: WebGLContextAttributes = { failIfMajorPerformanceCaveat: true };
    const fastGl = (fastCanvas.getContext('webgl2', fastOpts) ||
      fastCanvas.getContext('webgl', fastOpts)) as
      | WebGLRenderingContext
      | WebGL2RenderingContext
      | null;

    if (fastGl) {
      const renderer = readRendererName(fastGl);
      fastGl.getExtension('WEBGL_lose_context')?.loseContext();
      cachedStatus = classifyHardwareAcceleration({
        hasAnyWebGl: true,
        hasFastWebGl: true,
        renderer,
      });
      notifyPerformanceModeListeners();
      return cachedStatus;
    }

    const probeCanvas = document.createElement('canvas');
    const anyGl = (probeCanvas.getContext('webgl2') ||
      probeCanvas.getContext('webgl')) as WebGLRenderingContext | WebGL2RenderingContext | null;

    if (!anyGl) {
      cachedStatus = classifyHardwareAcceleration({
        hasAnyWebGl: false,
        hasFastWebGl: false,
      });
      notifyPerformanceModeListeners();
      return cachedStatus;
    }

    const renderer = readRendererName(anyGl);
    anyGl.getExtension('WEBGL_lose_context')?.loseContext();

    cachedStatus = classifyHardwareAcceleration({
      hasAnyWebGl: true,
      hasFastWebGl: false,
      renderer,
    });
  } catch {
    cachedStatus = {
      accelerated: false,
      isSoftwareMode: true,
      reason: 'no-webgl',
      renderer: '',
    };
  }

  notifyPerformanceModeListeners();
  return cachedStatus;
}

export function isHardwareAccelerationDisabled(): boolean {
  return !peekHardwareAcceleration().accelerated;
}

export function resolveEffectivePerformanceMode(
  manualPerformanceMode: boolean,
  hwStatus: Pick<HardwareAccelerationStatus, 'accelerated'>
): boolean {
  return Boolean(manualPerformanceMode) || !hwStatus.accelerated;
}

let cachedManualPerformanceMode: boolean | null = null;
const performanceModeListeners = new Set<() => void>();

function readStoredManualPerformanceMode(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(PERFORMANCE_MODE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function isManualPerformanceModeEnabled(): boolean {
  if (cachedManualPerformanceMode === null) {
    cachedManualPerformanceMode = readStoredManualPerformanceMode();
  }
  return cachedManualPerformanceMode;
}

export function setManualPerformanceModeEnabled(enabled: boolean): void {
  const next = Boolean(enabled);
  cachedManualPerformanceMode = next;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PERFORMANCE_MODE_STORAGE_KEY, next ? '1' : '0');
    }
  } catch {
    // Ignore storage quota issues
  }
  notifyPerformanceModeListeners();
}

export function isPerformanceModeActive(): boolean {
  return resolveEffectivePerformanceMode(
    isManualPerformanceModeEnabled(),
    peekHardwareAcceleration()
  );
}

export function subscribePerformanceMode(listener: () => void): () => void {
  performanceModeListeners.add(listener);
  return () => {
    performanceModeListeners.delete(listener);
  };
}
