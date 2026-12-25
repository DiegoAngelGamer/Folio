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
  /SwiftShader|Subzero|llvmpipe|softpipe|swrast|Lavapipe|Mesa Offscreen|Software|D3D11 WARP|\bWARP\b|Microsoft Basic Render|Basic Render Driver|GDI Generic|Apple Software Renderer|Emulated/i;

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

/**
 * Evaluates an already-created WebGL context without assuming hardware acceleration
 * when failIfMajorPerformanceCaveat was not requested on that context.
 * Returns null when the context alone cannot prove hardware acceleration and a
 * dedicated failIfMajorPerformanceCaveat probe is required.
 */
export function classifySeededHardwareAcceleration(info: {
  hasContext: boolean;
  renderer?: string;
  failIfMajorPerformanceCaveat?: boolean;
}): HardwareAccelerationStatus | null {
  if (!info.hasContext) {
    return classifyHardwareAcceleration({
      hasAnyWebGl: false,
      hasFastWebGl: false,
    });
  }
  const renderer = (info.renderer ?? '').trim();
  if (isSoftwareRendererName(renderer)) {
    return classifyHardwareAcceleration({
      hasAnyWebGl: true,
      hasFastWebGl: false,
      renderer,
    });
  }
  if (info.failIfMajorPerformanceCaveat === true) {
    return classifyHardwareAcceleration({
      hasAnyWebGl: true,
      hasFastWebGl: true,
      renderer,
    });
  }
  return null;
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

function readRendererLabel(gl: WebGLRenderingContext | WebGL2RenderingContext): string {
  const parts: string[] = [];
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const unmasked = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '').trim();
      if (unmasked) parts.push(unmasked);
    }
  } catch {
    // Ignore restricted extension access
  }
  try {
    const standard = String(gl.getParameter(gl.RENDERER) || '').trim();
    if (standard && !parts.includes(standard)) parts.push(standard);
  } catch {
    // Ignore context read errors
  }
  return parts.join(' | ');
}

/**
 * Returns true once the browser hardware-acceleration probe has actually run.
 * Outside the browser DOM (Node/SSR), returns true.
 */
export function isHardwareAccelerationResolved(): boolean {
  if (typeof document === 'undefined') return true;
  return cachedStatus !== null;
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
 * created WebGL context. Only caches "accelerated" if failIfMajorPerformanceCaveat
 * was true; otherwise defers to a real caveat probe so masked software renderers
 * (e.g. SwiftShader/WARP) are never permanently misclassified as hardware GPUs.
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
    const renderer = readRendererLabel(gl);
    const attrs = typeof gl.getContextAttributes === 'function' ? gl.getContextAttributes() : null;
    const seeded = classifySeededHardwareAcceleration({
      hasContext: true,
      renderer,
      failIfMajorPerformanceCaveat: Boolean(attrs?.failIfMajorPerformanceCaveat),
    });
    if (seeded) {
      cachedStatus = seeded;
      notifyPerformanceModeListeners();
      return cachedStatus;
    }
    return detectHardwareAcceleration();
  } catch {
    return detectHardwareAcceleration();
  }
}

/**
 * Schedules a single lightweight hardware-acceleration probe right after first
 * paint (zero shaders compiled) so WebGL cards/engines know immediately whether
 * to run full 3D WebGL or the instant 2D software fallback.
 */
export function scheduleHardwareAccelerationProbe(
  onResolved?: (status: HardwareAccelerationStatus) => void
): () => void {
  if (cachedStatus) {
    onResolved?.(cachedStatus);
    return () => {};
  }
  if (typeof window === 'undefined') {
    onResolved?.(OPTIMISTIC_DEFAULT_STATUS);
    return () => {};
  }
  if (idleProbeScheduled) {
    return () => {};
  }
  idleProbeScheduled = true;
  let cancelled = false;
  let raf1 = 0;
  let idleId = 0;
  let timeoutId = 0;

  const runProbe = () => {
    idleProbeScheduled = false;
    if (cancelled) return;
    const resolved = cachedStatus ?? detectHardwareAcceleration();
    onResolved?.(resolved);
  };

  raf1 = window.requestAnimationFrame(() => {
    if (cancelled) return;
    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(runProbe, { timeout: 220 });
    } else {
      timeoutId = window.setTimeout(runProbe, 16);
    }
  });

  return () => {
    cancelled = true;
    idleProbeScheduled = false;
    if (raf1) window.cancelAnimationFrame(raf1);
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
    const fastCanvas = document.createElement('canvas');
    fastCanvas.width = 1;
    fastCanvas.height = 1;
    const fastOpts: WebGLContextAttributes = {
      failIfMajorPerformanceCaveat: true,
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
    };
    const fastGl = (fastCanvas.getContext('webgl2', fastOpts) ||
      fastCanvas.getContext('webgl', fastOpts)) as
      | WebGLRenderingContext
      | WebGL2RenderingContext
      | null;

    if (fastGl) {
      const renderer = readRendererLabel(fastGl);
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
    probeCanvas.width = 1;
    probeCanvas.height = 1;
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

    const renderer = readRendererLabel(anyGl);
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
