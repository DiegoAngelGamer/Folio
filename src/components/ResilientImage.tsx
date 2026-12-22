import { useEffect, useMemo, useRef, useState, type ImgHTMLAttributes } from 'react';
import {
  getLoadedCardImageSrc,
  getResilientImageCandidates,
  subscribeImageRetry,
  type CardImageQuality,
} from '../utils/cardCanvasTexture';

interface ResilientImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string | null;
  quality?: CardImageQuality;
  onLoadSuccess?: () => void;
  onAllFailed?: () => void;
}

export function ResilientImage({
  src,
  quality = 'preview',
  referrerPolicy = 'no-referrer',
  loading = 'lazy',
  decoding = 'async',
  onLoad,
  onError,
  onLoadSuccess,
  onAllFailed,
  ...rest
}: ResilientImageProps) {
  const [candIndex, setCandIndex] = useState(0);
  const [retryEpoch, setRetryEpoch] = useState(0);
  const onAllFailedRef = useRef(onAllFailed);
  onAllFailedRef.current = onAllFailed;

  const candidates = useMemo(() => {
    if (!src) return [];
    const cached = getLoadedCardImageSrc(src);
    const list = getResilientImageCandidates(src, quality);
    if (cached && !list.includes(cached)) {
      return [cached, ...list];
    }
    return cached ? [cached, ...list.filter((c) => c !== cached)] : list;
  }, [src, quality, retryEpoch]);

  useEffect(() => {
    setCandIndex(0);
  }, [src, quality]);

  useEffect(() => {
    return subscribeImageRetry(() => {
      setCandIndex(0);
      setRetryEpoch((n) => n + 1);
    });
  }, []);

  useEffect(() => {
    if (!src || candidates.length === 0 || candIndex < candidates.length) return;
    onAllFailedRef.current?.();
    const timer = window.setTimeout(() => {
      setCandIndex(0);
      setRetryEpoch((n) => n + 1);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [src, candidates.length, candIndex]);

  const activeSrc = candidates[candIndex];
  if (!activeSrc) return null;

  return (
    <img
      {...rest}
      src={activeSrc}
      loading={loading}
      decoding={decoding}
      referrerPolicy={referrerPolicy}
      onLoad={(e) => {
        onLoadSuccess?.();
        onLoad?.(e);
      }}
      onError={(e) => {
        onError?.(e);
        setCandIndex((idx) => idx + 1);
      }}
    />
  );
}
