/**
 * Schedules a deadline callback that remains responsive even when the browser tab
 * is hidden or the window loses focus, using a Dedicated Web Worker timer backed up
 * by main-thread setTimeout and visibilitychange/focus re-checks.
 */
export function scheduleBackgroundDeadline(
  targetEpochMs: number,
  onDeadline: () => void
): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  let settled = false;
  let worker: Worker | null = null;
  let workerBlobUrl: string | null = null;
  let fallbackTimerId = 0;

  const cleanup = () => {
    if (fallbackTimerId) {
      window.clearTimeout(fallbackTimerId);
      fallbackTimerId = 0;
    }
    if (worker) {
      try {
        worker.terminate();
      } catch {
        // Ignore termination failures
      }
      worker = null;
    }
    if (workerBlobUrl) {
      try {
        URL.revokeObjectURL(workerBlobUrl);
      } catch {
        // Ignore URL revocation errors
      }
      workerBlobUrl = null;
    }
    document.removeEventListener('visibilitychange', handleWakeCheck);
    window.removeEventListener('focus', handleWakeCheck);
  };

  const triggerOnce = () => {
    if (settled) return;
    settled = true;
    cleanup();
    onDeadline();
  };

  const handleWakeCheck = () => {
    if (!settled && Date.now() >= targetEpochMs) {
      triggerOnce();
    }
  };

  const remainingMs = Math.max(0, targetEpochMs - Date.now());
  if (remainingMs === 0) {
    fallbackTimerId = window.setTimeout(triggerOnce, 0);
    return cleanup;
  }

  // Main-thread fallback timer (may be clamped when tab is hidden)
  fallbackTimerId = window.setTimeout(handleWakeCheck, remainingMs + 40);

  // Dedicated Worker timer (exempt from DOM background-tab timer clamping)
  if (typeof Worker !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined') {
    try {
      const workerCode = `
        let timerId = 0;
        self.onmessage = function(e) {
          if (e.data && e.data.type === 'arm') {
            if (timerId) clearTimeout(timerId);
            const delay = Math.max(0, Number(e.data.delayMs) || 0);
            timerId = setTimeout(function() {
              self.postMessage({ type: 'fired' });
            }, delay);
          }
        };
      `;
      const blob = new Blob([workerCode], { type: 'application/javascript' });
      workerBlobUrl = URL.createObjectURL(blob);
      worker = new Worker(workerBlobUrl);
      worker.onmessage = () => {
        if (Date.now() >= targetEpochMs - 25) {
          triggerOnce();
        } else {
          // Reschedule if OS clock woke slightly early
          const left = Math.max(10, targetEpochMs - Date.now());
          worker?.postMessage({ type: 'arm', delayMs: left });
        }
      };
      worker.onerror = () => {
        // Main-thread fallbackTimerId + visibilitychange handle it if Worker errors
        if (worker) {
          try {
            worker.terminate();
          } catch {
            // Ignore
          }
          worker = null;
        }
      };
      worker.postMessage({ type: 'arm', delayMs: remainingMs });
    } catch {
      // Fallback already armed
    }
  }

  document.addEventListener('visibilitychange', handleWakeCheck);
  window.addEventListener('focus', handleWakeCheck);

  return cleanup;
}
