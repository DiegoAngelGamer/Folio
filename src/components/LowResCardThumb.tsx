import { memo, useEffect, useState } from 'react';

interface LowResCardThumbProps {
  src?: string;
  alt?: string;
  accentHex: string;
  paperHex?: string;
  objectPosition?: string;
  maxPx?: number;
  className?: string;
}

const MAX_CACHE_ENTRIES = 160;
const MAX_CONCURRENT = 3;

const thumbCache = new Map<string, string>();
const inflight = new Map<string, Promise<string>>();
let activeJobs = 0;
const queue: Array<() => void> = [];

function pumpQueue() {
  while (activeJobs < MAX_CONCURRENT && queue.length > 0) {
    const next = queue.shift();
    if (next) next();
  }
}

function setCachedThumb(key: string, value: string) {
  if (thumbCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = thumbCache.keys().next().value;
    if (oldestKey) thumbCache.delete(oldestKey);
  }
  thumbCache.set(key, value);
}

function buildLowResThumb(src: string, maxPx: number): Promise<string> {
  const key = `${src}|${maxPx}`;
  const existing = thumbCache.get(key);
  if (existing) return Promise.resolve(existing);
  const running = inflight.get(key);
  if (running) return running;

  const promise = new Promise<string>((resolve) => {
    const start = () => {
      activeJobs += 1;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';

      const finish = (result: string) => {
        setCachedThumb(key, result);
        inflight.delete(key);
        activeJobs = Math.max(0, activeJobs - 1);
        pumpQueue();
        resolve(result);
      };

      const timeout = window.setTimeout(() => {
        finish(src);
      }, 4000);

      img.onload = () => {
        window.clearTimeout(timeout);
        try {
          const natW = img.naturalWidth || maxPx;
          const natH = img.naturalHeight || maxPx;
          const scale = Math.min(1, maxPx / Math.max(natW, natH));
          const w = Math.max(24, Math.round(natW * scale));
          const h = Math.max(24, Math.round(natH * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            finish(src);
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/webp', 0.48);
          finish(dataUrl && dataUrl.startsWith('data:image/') ? dataUrl : src);
        } catch {
          // CORS-tainted canvas: fall back cleanly to lazy low-priority original URL
          finish(src);
        }
      };

      img.onerror = () => {
        window.clearTimeout(timeout);
        finish(src);
      };

      img.src = src;
    };

    queue.push(start);
    pumpQueue();
  });

  inflight.set(key, promise);
  return promise;
}

export const LowResCardThumb = memo(function LowResCardThumb({
  src,
  alt = '',
  accentHex,
  paperHex = '#1E2430',
  objectPosition = '50% 25%',
  maxPx = 140,
  className = '',
}: LowResCardThumbProps) {
  const cacheKey = src ? `${src}|${maxPx}` : '';
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(() => {
    if (!src) return null;
    return thumbCache.get(cacheKey) ?? null;
  });

  useEffect(() => {
    if (!src) {
      setResolvedSrc(null);
      return;
    }
    const cached = thumbCache.get(`${src}|${maxPx}`);
    if (cached) {
      setResolvedSrc(cached);
      return;
    }
    let cancelled = false;
    buildLowResThumb(src, maxPx).then((url) => {
      if (!cancelled) setResolvedSrc(url);
    });
    return () => {
      cancelled = true;
    };
  }, [src, maxPx]);

  if (!src) {
    return (
      <div
        className={className}
        style={{ background: `linear-gradient(135deg, ${accentHex}, ${paperHex})` }}
      />
    );
  }

  if (!resolvedSrc) {
    return (
      <div
        className={`animate-pulse ${className}`}
        style={{ background: `linear-gradient(135deg, ${paperHex}, ${accentHex}55)` }}
      />
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      fetchPriority="low"
      draggable={false}
      className={className}
      style={{ objectPosition }}
    />
  );
});
