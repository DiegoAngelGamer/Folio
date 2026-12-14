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

export function detectHardwareAcceleration(): HardwareAccelerationStatus {
  if (cachedStatus) return cachedStatus;

  if (typeof document === 'undefined') {
    return {
      accelerated: true,
      isSoftwareMode: false,
      reason: 'accelerated',
      renderer: '',
    };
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

  return cachedStatus;
}

export function isHardwareAccelerationDisabled(): boolean {
  return !detectHardwareAcceleration().accelerated;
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
  performanceModeListeners.forEach((listener) => listener());
}

export function isPerformanceModeActive(): boolean {
  return resolveEffectivePerformanceMode(
    isManualPerformanceModeEnabled(),
    detectHardwareAcceleration()
  );
}

export function subscribePerformanceMode(listener: () => void): () => void {
  performanceModeListeners.add(listener);
  return () => {
    performanceModeListeners.delete(listener);
  };
}
