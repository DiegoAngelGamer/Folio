import { memo, useEffect, useMemo, useState } from 'react';
import { getCardThumbCandidates } from '../utils/cardCanvasTexture';

interface LowResCardThumbProps {
  src?: string;
  alt?: string;
  accentHex: string;
  paperHex?: string;
  objectPosition?: string;
  maxPx?: number;
  className?: string;
}

const MAX_CACHE_ENTRIES = 240;
const resolvedThumbCache = new Map<string, string>();

function rememberResolvedThumb(key: string, value: string) {
  if (resolvedThumbCache.has(key)) {
    resolvedThumbCache.delete(key);
  } else if (resolvedThumbCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = resolvedThumbCache.keys().next().value;
    if (oldestKey) resolvedThumbCache.delete(oldestKey);
  }
  resolvedThumbCache.set(key, value);
}

/**
 * Renders lightweight (~10-25 KB) card thumbnails without downloading multi-megabyte originals
 * or stalling the main thread with canvas re-encoding. Uses Safebooru native thumbnails and
 * resized WebP CDN candidates with automatic fallback on error.
 */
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
  const candidates = useMemo(() => {
    if (!src) return [];
    const list = getCardThumbCandidates(src, maxPx);
    const cached = resolvedThumbCache.get(cacheKey);
    return cached ? [cached, ...list.filter((c) => c !== cached)] : list;
  }, [src, maxPx, cacheKey]);

  const [candIndex, setCandIndex] = useState(0);
  const [loaded, setLoaded] = useState(() => Boolean(cacheKey && resolvedThumbCache.has(cacheKey)));

  useEffect(() => {
    setCandIndex(0);
    setLoaded(Boolean(cacheKey && resolvedThumbCache.has(cacheKey)));
  }, [cacheKey]);

  if (!src || candidates.length === 0 || candIndex >= candidates.length) {
    return (
      <div
        className={className}
        style={{ background: `linear-gradient(135deg, ${accentHex}, ${paperHex})` }}
      />
    );
  }

  const activeSrc = candidates[candIndex];

  return (
    <img
      src={activeSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      fetchPriority="low"
      referrerPolicy="no-referrer"
      draggable={false}
      onLoad={() => {
        rememberResolvedThumb(cacheKey, activeSrc);
        if (!loaded) setLoaded(true);
      }}
      onError={() => {
        setCandIndex((idx) => idx + 1);
      }}
      className={`${loaded ? '' : 'animate-pulse '}${className}`}
      style={{
        objectPosition,
        background: loaded ? undefined : `linear-gradient(135deg, ${paperHex}, ${accentHex}44)`,
      }}
    />
  );
});
