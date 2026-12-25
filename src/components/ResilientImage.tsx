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

const AUTO_RETRY_DELAYS_MS = [8000, 20000];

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
  const autoRetryCountRef = useRef(0);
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
    autoRetryCountRef.current = 0;
  }, [src, quality]);

  useEffect(() => {
    return subscribeImageRetry(() => {
      autoRetryCountRef.current = 0;
      setCandIndex(0);
      setRetryEpoch((n) => n + 1);
    });
  }, []);

  useEffect(() => {
    if (!src || candidates.length === 0 || candIndex < candidates.length) return;
    onAllFailedRef.current?.();
    const attempt = autoRetryCountRef.current;
    if (attempt >= AUTO_RETRY_DELAYS_MS.length) return;
    const delayMs = AUTO_RETRY_DELAYS_MS[attempt];
    const timer = window.setTimeout(() => {
      autoRetryCountRef.current = attempt + 1;
      setCandIndex(0);
      setRetryEpoch((n) => n + 1);
    }, delayMs);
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
