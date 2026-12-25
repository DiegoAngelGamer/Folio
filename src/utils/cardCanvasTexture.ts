import type { CardDefinition, FinishId } from '../types/cards';
import { isPerformanceModeActive } from './hardwareAcceleration';
import {
  getMathSymbolVectorScene,
  isMathVectorMotif,
  type VectorColorToken,
} from './mathVectorSymbols';

const CANVAS_W = 512;
const CANVAS_H = 716;

const CARD_ASPECT = 63 / 88;
export type CardImageQuality = 'preview' | 'hd';
export type CardImagePriority = 'high' | 'normal' | 'low';

const MAX_IMAGE_CACHE = 120;
const MAX_RESOLVED_SRC_CACHE = 240;
const MAX_DOWNSAMPLED_CACHE = 28;
const BLOB_REVOKE_DELAY_MS = 30000;
const HOST_FAILURE_THRESHOLD = 3;
const HOST_COOLDOWN_MS = 20000;
const IMAGE_FAILURE_COOLDOWN_MS = 12000;
const MAX_CONCURRENT_IMAGE_FETCHES = 8;

const imageCache = new Map<string, HTMLImageElement>();
const resolvedSrcCache = new Map<string, string>();
const decodedImageUrls = new Set<string>();
const failedImageCooldowns = new Map<string, number>();
const hostFailureState = new Map<string, { consecutiveFailures: number; cooldownUntil: number }>();
const pendingBlobRevocations = new Map<string, ReturnType<typeof setTimeout>>();

interface PendingImageLoadEntry {
  onReady: Set<(img: HTMLImageElement) => void>;
  onError: Set<() => void>;
  controller: AbortController | null;
  cancelled: boolean;
}

const pendingImageLoads = new Map<string, PendingImageLoadEntry>();
const downsampledTextureCache = new Map<string, HTMLCanvasElement>();
const imageRetryListeners = new Set<() => void>();

function touchLruEntry<K, V>(map: Map<K, V>, key: K, value: V): V {
  map.delete(key);
  map.set(key, value);
  return value;
}

function isBlobUrlInResolvedCache(blobUrl: string): boolean {
  for (const value of resolvedSrcCache.values()) {
    if (value === blobUrl) return true;
  }
  return false;
}

function cancelPendingBlobRevocation(url: string) {
  const timer = pendingBlobRevocations.get(url);
  if (timer !== undefined) {
    clearTimeout(timer);
    pendingBlobRevocations.delete(url);
  }
}

function scheduleBlobRevocation(url: string) {
  if (!url.startsWith('blob:') || typeof URL.revokeObjectURL !== 'function') return;
  cancelPendingBlobRevocation(url);
  const timer = setTimeout(() => {
    pendingBlobRevocations.delete(url);
    if (!isBlobUrlInResolvedCache(url)) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore revoke errors
      }
    }
  }, BLOB_REVOKE_DELAY_MS);
  pendingBlobRevocations.set(url, timer);
}

function setImageCacheEntry(key: string, img: HTMLImageElement) {
  touchLruEntry(imageCache, key, img);
  decodedImageUrls.add(key);
  while (imageCache.size > MAX_IMAGE_CACHE) {
    const oldestKey = imageCache.keys().next().value;
    if (!oldestKey) break;
    imageCache.delete(oldestKey);
    decodedImageUrls.delete(oldestKey);
  }
}

function setResolvedSrcEntry(key: string, src: string) {
  cancelPendingBlobRevocation(src);
  const prev = resolvedSrcCache.get(key);
  touchLruEntry(resolvedSrcCache, key, src);
  if (prev && prev !== src && prev.startsWith('blob:') && !isBlobUrlInResolvedCache(prev)) {
    scheduleBlobRevocation(prev);
  }
  while (resolvedSrcCache.size > MAX_RESOLVED_SRC_CACHE) {
    const oldestKey = resolvedSrcCache.keys().next().value;
    if (!oldestKey) break;
    const evictedSrc = resolvedSrcCache.get(oldestKey);
    resolvedSrcCache.delete(oldestKey);
    if (evictedSrc && evictedSrc.startsWith('blob:') && !isBlobUrlInResolvedCache(evictedSrc)) {
      scheduleBlobRevocation(evictedSrc);
    }
  }
}

function getCandidateHostKey(candidate: string): string {
  if (candidate.startsWith('/')) return '__same_origin__';
  try {
    return new URL(candidate).hostname;
  } catch {
    return '';
  }
}

export function orderCandidatesByHostHealth(
  candidates: string[],
  healthMap: Map<string, { consecutiveFailures: number; cooldownUntil: number }> = hostFailureState,
  now = Date.now()
): string[] {
  if (candidates.length <= 1 || healthMap.size === 0) return candidates;
  const healthy: string[] = [];
  const cooling: string[] = [];
  for (const candidate of candidates) {
    const hostKey = getCandidateHostKey(candidate);
    const state = hostKey ? healthMap.get(hostKey) : undefined;
    if (state && state.cooldownUntil > now) {
      cooling.push(candidate);
    } else {
      if (state && state.cooldownUntil > 0 && state.cooldownUntil <= now) {
        healthMap.delete(hostKey);
      }
      healthy.push(candidate);
    }
  }
  return cooling.length > 0 ? [...healthy, ...cooling] : candidates;
}

function recordHostFetchOutcome(candidate: string, succeeded: boolean) {
  const hostKey = getCandidateHostKey(candidate);
  if (!hostKey) return;
  if (succeeded) {
    hostFailureState.delete(hostKey);
    return;
  }
  const now = Date.now();
  const existing = hostFailureState.get(hostKey);
  const nextFailures = (existing && existing.cooldownUntil <= now ? 0 : existing?.consecutiveFailures ?? 0) + 1;
  hostFailureState.set(hostKey, {
    consecutiveFailures: nextFailures,
    cooldownUntil: nextFailures >= HOST_FAILURE_THRESHOLD ? now + HOST_COOLDOWN_MS : 0,
  });
}

function notifyImageRetryIfFailed() {
  if (failedImageCooldowns.size === 0 && hostFailureState.size === 0) return;
  failedImageCooldowns.clear();
  hostFailureState.clear();
  imageRetryListeners.forEach((listener) => listener());
}

let globalRetryHooksInstalled = false;
function ensureGlobalRetryHooks() {
  if (globalRetryHooksInstalled || typeof window === 'undefined') return;
  globalRetryHooksInstalled = true;
  window.addEventListener('online', () => {
    notifyImageRetryIfFailed();
  });
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        notifyImageRetryIfFailed();
      }
    });
  }
}

export function subscribeImageRetry(listener: () => void): () => void {
  ensureGlobalRetryHooks();
  imageRetryListeners.add(listener);
  return () => {
    imageRetryListeners.delete(listener);
  };
}

function isCacheKeyInCooldown(cacheKey: string): boolean {
  const expiresAt = failedImageCooldowns.get(cacheKey);
  if (!expiresAt) return false;
  if (Date.now() >= expiresAt) {
    failedImageCooldowns.delete(cacheKey);
    return false;
  }
  return true;
}

interface QueuedFetchTask {
  cacheKey: string;
  run: () => Promise<void>;
}

const queuedFetches: Record<CardImagePriority, QueuedFetchTask[]> = {
  high: [],
  normal: [],
  low: [],
};
let activeImageFetches = 0;

function isTaskStillWanted(cacheKey: string): boolean {
  const entry = pendingImageLoads.get(cacheKey);
  return Boolean(entry && !entry.cancelled && entry.onReady.size > 0);
}

function dequeueNextLiveTask(): QueuedFetchTask | null {
  const order: CardImagePriority[] = ['high', 'normal', 'low'];
  for (const prio of order) {
    const queue = queuedFetches[prio];
    while (queue.length > 0) {
      const candidate = queue.shift()!;
      if (isTaskStillWanted(candidate.cacheKey)) {
        return candidate;
      }
    }
  }
  return null;
}

function pruneCancelledQueuedTasks() {
  const order: CardImagePriority[] = ['high', 'normal', 'low'];
  for (const prio of order) {
    const queue = queuedFetches[prio];
    if (queue.length === 0) continue;
    let write = 0;
    for (let read = 0; read < queue.length; read++) {
      if (isTaskStillWanted(queue[read].cacheKey)) {
        queue[write++] = queue[read];
      }
    }
    queue.length = write;
  }
}

function pumpImageFetchQueue() {
  while (activeImageFetches < MAX_CONCURRENT_IMAGE_FETCHES) {
    const next = dequeueNextLiveTask();
    if (!next) break;
    activeImageFetches++;
    void next
      .run()
      .catch(() => {})
      .finally(() => {
        activeImageFetches = Math.max(0, activeImageFetches - 1);
        pumpImageFetchQueue();
      });
  }
}

function enqueueImageFetch(
  cacheKey: string,
  priority: CardImagePriority,
  run: () => Promise<void>
) {
  queuedFetches[priority].push({ cacheKey, run });
  pumpImageFetchQueue();
}

export interface ProxyOptions {
  customProxy?: string;
  isExpressHost?: boolean;
}

function detectExpressHost(): boolean {
  const metaEnv = (import.meta as unknown as { env?: Record<string, unknown> }).env ?? {};
  if (metaEnv.DEV) return true;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host.endsWith('.run.app');
}

function getConfiguredCustomProxy(): string {
  const metaEnv = (import.meta as unknown as { env?: Record<string, unknown> }).env ?? {};
  return typeof metaEnv.VITE_IMAGE_CORS_PROXY === 'string'
    ? metaEnv.VITE_IMAGE_CORS_PROXY.trim()
    : '';
}

function formatCustomProxyUrl(proxyTemplate: string, targetUrl: string): string {
  const encoded = encodeURIComponent(targetUrl);
  if (proxyTemplate.includes('{url}')) {
    return proxyTemplate.replaceAll('{url}', encoded);
  }
  return `${proxyTemplate}${encoded}`;
}

function getLocalAssetCandidates(url: string): string[] {
  if (typeof window === 'undefined' || !url.startsWith('/')) {
    return [url];
  }
  const metaEnv = (import.meta as unknown as { env?: Record<string, unknown> }).env ?? {};
  const rawBase = typeof metaEnv.BASE_URL === 'string' ? metaEnv.BASE_URL : '/';
  const baseNoTrail = rawBase.endsWith('/') ? rawBase.slice(0, -1) : rawBase;
  const list: string[] = [];
  if (baseNoTrail && baseNoTrail !== '/' && !url.startsWith(`${baseNoTrail}/`)) {
    list.push(`${baseNoTrail}${url}`);
  }
  list.push(url);
  if (url.startsWith('/Folio/')) {
    list.push(url.replace(/^\/Folio/, ''));
  }
  return Array.from(new Set(list));
}

/**
 * Resolves ordered CORS-safe candidate URLs at full native resolution (no downscaling)
 * so external images (e.g. Safebooru) render at maximum sharpness in WebGL shaders on
 * static hosts like GitHub Pages without requiring a Node backend.
 */
export function getCardImageCandidates(url: string, options?: ProxyOptions): string[] {
  if (!/^https?:\/\//i.test(url)) {
    return getLocalAssetCandidates(url);
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return [url];
  }

  const candidates: string[] = [];
  const customProxy = options?.customProxy ?? getConfiguredCustomProxy();
  const isExpressHost = options?.isExpressHost ?? detectExpressHost();

  if (customProxy) {
    candidates.push(formatCustomProxyUrl(customProxy, url));
  }

  const normalizedPath = parsed.pathname.replace(/^\/+/, '/');
  const hostAndPath = `${parsed.host}${normalizedPath}`;
  const isSafebooru =
    parsed.hostname === 'safebooru.org' || parsed.hostname.endsWith('.safebooru.org');
  const isGameTora = parsed.hostname === 'media.gametora.com';
  const isPokemonHost =
    parsed.hostname === 'textless-art.com' ||
    parsed.hostname === 'assets.tcgdex.net' ||
    parsed.hostname === 'images.pokemontcg.io' ||
    parsed.hostname === 'www.serebii.net';
  const isBalatroHost =
    parsed.hostname === 'balatrowiki.org' ||
    parsed.hostname === 'static.wikia.nocookie.net';
  const isWikimediaHost = parsed.hostname === 'upload.wikimedia.org';
  const isAppleMusicHost = parsed.hostname === 'is1-ssl.mzstatic.com';
  const isTwitterMediaHost = parsed.hostname === 'pbs.twimg.com';

  if (isAppleMusicHost || isTwitterMediaHost) {
    candidates.push(url);
    candidates.push(`https://wsrv.nl/?url=${encodeURIComponent(url)}&q=100`);
    candidates.push(`https://i0.wp.com/${hostAndPath}?ssl=1`);
  } else if (isBalatroHost) {
    if (isExpressHost) {
      candidates.push(`/api/image-proxy?url=${encodeURIComponent(url)}`);
    }
    candidates.push(`https://wsrv.nl/?url=${encodeURIComponent(url)}&q=100`);
    candidates.push(`https://i0.wp.com/${hostAndPath}?ssl=1`);
    candidates.push(url);
  } else if (isWikimediaHost) {
    if (isExpressHost) {
      candidates.push(`/api/image-proxy?url=${encodeURIComponent(url)}`);
    }
    candidates.push(url);
    candidates.push(`https://wsrv.nl/?url=${encodeURIComponent(url)}&q=100`);
    candidates.push(`https://i0.wp.com/${hostAndPath}?ssl=1`);
  } else if (isSafebooru) {
    candidates.push(`https://i0.wp.com/${hostAndPath}?ssl=1`);
    candidates.push(`https://i1.wp.com/${hostAndPath}?ssl=1`);
    candidates.push(`https://i2.wp.com/${hostAndPath}?ssl=1`);
    candidates.push(`https://wsrv.nl/?url=${encodeURIComponent(url)}&q=100`);
  } else if (isGameTora || isPokemonHost) {
    if (isExpressHost) {
      candidates.push(`/api/image-proxy?url=${encodeURIComponent(url)}`);
    }
    candidates.push(`https://wsrv.nl/?url=${encodeURIComponent(url)}&output=webp&q=95`);
    candidates.push(`https://wsrv.nl/?url=${encodeURIComponent(url)}&q=100`);
    candidates.push(`https://i0.wp.com/${hostAndPath}?ssl=1`);
    if (parsed.hostname === 'assets.tcgdex.net') {
      candidates.push(url);
    }
  } else {
    candidates.push(`https://wsrv.nl/?url=${encodeURIComponent(url)}&q=100`);
    const extraQuery = parsed.search ? `${parsed.search.slice(1)}&` : '';
    candidates.push(`https://i0.wp.com/${hostAndPath}?${extraQuery}ssl=1`);
  }

  if (isExpressHost) {
    candidates.push(`/api/image-proxy?url=${encodeURIComponent(url)}`);
  }

  return Array.from(new Set(candidates));
}

/**
 * Lightweight, ultra-fast CORS-safe preview candidates (w=680, ~80-115 KB) used everywhere
 * outside the 360° Inspector so grids, album, and hover interactions stay instantaneous.
 */
export function getCardPreviewCandidates(url: string, options?: ProxyOptions): string[] {
  if (!/^https?:\/\//i.test(url)) {
    return getLocalAssetCandidates(url);
  }
  try {
    const parsed = new URL(url);
    const normalizedPath = parsed.pathname.replace(/^\/+/, '/');
    const hostAndPath = `${parsed.host}${normalizedPath}`;
    const isSafebooru =
      parsed.hostname === 'safebooru.org' || parsed.hostname.endsWith('.safebooru.org');
    const isGameTora = parsed.hostname === 'media.gametora.com';
    const isPokemonHost =
      parsed.hostname === 'textless-art.com' ||
      parsed.hostname === 'assets.tcgdex.net' ||
      parsed.hostname === 'images.pokemontcg.io' ||
      parsed.hostname === 'www.serebii.net';
    const isBalatroHost =
      parsed.hostname === 'balatrowiki.org' ||
      parsed.hostname === 'static.wikia.nocookie.net';
    const isWikimediaHost = parsed.hostname === 'upload.wikimedia.org';
    const isAppleMusicHost = parsed.hostname === 'is1-ssl.mzstatic.com';
    const isTwitterMediaHost = parsed.hostname === 'pbs.twimg.com';
    const customProxy = options?.customProxy ?? getConfiguredCustomProxy();
    const isExpressHost = options?.isExpressHost ?? detectExpressHost();

    const previewList: string[] = [];
    if (customProxy) {
      previewList.push(formatCustomProxyUrl(customProxy, url));
    }

    if (isAppleMusicHost) {
      const sized600 = url.replace(/\/\d+x\d+bb\.(jpe?g|png|webp)$/i, '/600x600bb.$1');
      previewList.push(sized600);
      previewList.push(url);
      previewList.push(`https://wsrv.nl/?url=${encodeURIComponent(url)}&w=680&q=85`);
    } else if (isTwitterMediaHost) {
      const sizedMedium = url.replace(/([?&])name=(?:orig|large|4096x4096)/i, '$1name=medium');
      previewList.push(sizedMedium);
      previewList.push(url);
      previewList.push(`https://wsrv.nl/?url=${encodeURIComponent(url)}&w=680&q=85`);
    } else if (isBalatroHost) {
      if (isExpressHost) {
        previewList.push(`/api/image-proxy?url=${encodeURIComponent(url)}`);
      }
      previewList.push(`https://wsrv.nl/?url=${encodeURIComponent(url)}&output=webp&q=95`);
      previewList.push(`https://wsrv.nl/?url=${encodeURIComponent(url)}&q=100`);
      previewList.push(`https://i0.wp.com/${hostAndPath}?ssl=1`);
      previewList.push(url);
    } else if (isWikimediaHost) {
      if (isExpressHost) {
        previewList.push(`/api/image-proxy?url=${encodeURIComponent(url)}`);
      }
      previewList.push(`https://wsrv.nl/?url=${encodeURIComponent(url)}&w=680&output=webp&q=88`);
      previewList.push(url);
      previewList.push(`https://i0.wp.com/${hostAndPath}?ssl=1&w=680`);
    } else if (isSafebooru) {
      previewList.push(`https://i0.wp.com/${hostAndPath}?ssl=1&w=680`);
      previewList.push(`https://i1.wp.com/${hostAndPath}?ssl=1&w=680`);
      previewList.push(`https://wsrv.nl/?url=${encodeURIComponent(url)}&w=680&q=85`);
    } else if (isGameTora || isPokemonHost) {
      // On Express hosts /api/image-proxy serves cached full-res bytes fast; external resizers follow.
      if (isExpressHost) {
        previewList.push(`/api/image-proxy?url=${encodeURIComponent(url)}`);
      }
      previewList.push(`https://wsrv.nl/?url=${encodeURIComponent(url)}&w=680&output=webp&q=85`);
      previewList.push(`https://wsrv.nl/?url=${encodeURIComponent(url)}&w=680&output=jpg&q=88`);
      previewList.push(`https://i0.wp.com/${hostAndPath}?ssl=1&w=680`);
      if (parsed.hostname === 'assets.tcgdex.net') {
        previewList.push(url);
      }
    } else {
      previewList.push(`https://wsrv.nl/?url=${encodeURIComponent(url)}&w=680&q=85`);
      const extraQuery = parsed.search ? `${parsed.search.slice(1)}&` : '';
      previewList.push(`https://i0.wp.com/${hostAndPath}?${extraQuery}ssl=1&w=680`);
    }

    return Array.from(new Set([...previewList, ...getCardImageCandidates(url, options)]));
  } catch {
    return getCardImageCandidates(url, options);
  }
}

/**
 * Ordered candidate list for standard <img> elements (CORS not required), appending the raw origin
 * URL as a guaranteed final fallback if external CDNs/proxies hiccup on mobile networks.
 */
export function getResilientImageCandidates(
  url: string,
  quality: CardImageQuality = 'preview',
  options?: ProxyOptions
): string[] {
  const base =
    quality === 'hd'
      ? getCardImageCandidates(url, options)
      : getCardPreviewCandidates(url, options);
  if (!/^https?:\/\//i.test(url)) {
    return base;
  }
  return Array.from(new Set([...base, url]));
}

/**
 * Lightweight CORS-safe candidate list strictly for blurred/greyed empty-pocket album silhouettes
 * so empty album slots load ~40-60 KB previews instead of full multi-megabyte originals.
 */
export function getCardSilhouetteCandidates(url: string, options?: ProxyOptions): string[] {
  if (!/^https?:\/\//i.test(url)) {
    return getLocalAssetCandidates(url);
  }
  try {
    const parsed = new URL(url);
    const isSafebooru =
      parsed.hostname === 'safebooru.org' || parsed.hostname.endsWith('.safebooru.org');
    if (isSafebooru) {
      const normalizedPath = parsed.pathname.replace(/^\/+/, '/');
      const hostAndPath = `${parsed.host}${normalizedPath}`;
      const imgMatch = normalizedPath.match(/^\/images\/(\d+)\/([a-f0-9]+)\.(?:png|jpe?g|webp)$/i);
      const out: string[] = [];
      if (imgMatch) {
        const [, dir, hash] = imgMatch;
        const samplePath = `${parsed.host}/samples/${dir}/sample_${hash}.jpg`;
        const thumbPath = `${parsed.host}/thumbnails/${dir}/thumbnail_${hash}.jpg`;
        out.push(`https://i0.wp.com/${samplePath}?ssl=1&w=480`);
        out.push(`https://i0.wp.com/${hostAndPath}?ssl=1&w=480`);
        out.push(`https://i0.wp.com/${thumbPath}?ssl=1`);
      } else {
        out.push(`https://i0.wp.com/${hostAndPath}?ssl=1&w=480`);
      }
      return Array.from(new Set([...out, ...getCardImageCandidates(url, options)]));
    }
    if (parsed.hostname === 'media.gametora.com') {
      const normalizedPath = parsed.pathname.replace(/^\/+/, '/');
      const hostAndPath = `${parsed.host}${normalizedPath}`;
      const customProxy = options?.customProxy ?? getConfiguredCustomProxy();
      const isExpressHost = options?.isExpressHost ?? detectExpressHost();
      const gtCandidates: string[] = [];
      if (customProxy) {
        gtCandidates.push(formatCustomProxyUrl(customProxy, url));
      }
      if (isExpressHost) {
        gtCandidates.push(`/api/image-proxy?url=${encodeURIComponent(url)}`);
      }
      gtCandidates.push(
        `https://wsrv.nl/?url=${encodeURIComponent(url)}&w=480&output=webp&q=75`,
        `https://wsrv.nl/?url=${encodeURIComponent(url)}&w=480&output=jpg&q=80`,
        `https://i0.wp.com/${hostAndPath}?ssl=1&w=480`
      );
      return Array.from(new Set([...gtCandidates, ...getCardImageCandidates(url, options)]));
    }
    if (parsed.hostname === 'upload.wikimedia.org') {
      const normalizedPath = parsed.pathname.replace(/^\/+/, '/');
      const hostAndPath = `${parsed.host}${normalizedPath}`;
      const customProxy = options?.customProxy ?? getConfiguredCustomProxy();
      const isExpressHost = options?.isExpressHost ?? detectExpressHost();
      const wikiCandidates: string[] = [];
      if (customProxy) {
        wikiCandidates.push(formatCustomProxyUrl(customProxy, url));
      }
      if (isExpressHost) {
        wikiCandidates.push(`/api/image-proxy?url=${encodeURIComponent(url)}`);
      }
      wikiCandidates.push(
        `https://wsrv.nl/?url=${encodeURIComponent(url)}&w=480&output=webp&q=80`,
        `https://i0.wp.com/${hostAndPath}?ssl=1&w=480`,
        url
      );
      return Array.from(new Set([...wikiCandidates, ...getCardImageCandidates(url, options)]));
    }
    if (parsed.hostname === 'is1-ssl.mzstatic.com') {
      const sized400 = url.replace(/\/\d+x\d+bb\.(jpe?g|png|webp)$/i, '/400x400bb.$1');
      return Array.from(new Set([sized400, url, ...getCardImageCandidates(url, options)]));
    }
  } catch {
    // Ignore parse errors and fall back
  }
  return getCardImageCandidates(url, options);
}

/**
 * Ultra-lightweight (~10-25 KB) candidate list for small thumbnails in lists, chat, badges,
 * and mini previews so Safebooru 8-11 MB originals are never downloaded just to paint a 60-140px slot.
 */
export function getCardThumbCandidates(
  url: string,
  maxPx = 220,
  options?: ProxyOptions
): string[] {
  if (!/^https?:\/\//i.test(url)) {
    return getLocalAssetCandidates(url);
  }
  try {
    const parsed = new URL(url);
    const normalizedPath = parsed.pathname.replace(/^\/+/, '/');
    const hostAndPath = `${parsed.host}${normalizedPath}`;
    const isSafebooru =
      parsed.hostname === 'safebooru.org' || parsed.hostname.endsWith('.safebooru.org');
    const w = Math.max(96, Math.min(360, Math.round(maxPx * 1.4)));
    const out: string[] = [];

    if (isSafebooru) {
      const imgMatch = normalizedPath.match(/^\/images\/(\d+)\/([a-f0-9]+)\.(?:png|jpe?g|webp)$/i);
      if (imgMatch) {
        const [, dir, hash] = imgMatch;
        const thumbUrl = `https://${parsed.host}/thumbnails/${dir}/thumbnail_${hash}.jpg`;
        const isExpressHost = options?.isExpressHost ?? detectExpressHost();
        out.push(thumbUrl);
        out.push(`https://i0.wp.com/${parsed.host}/thumbnails/${dir}/thumbnail_${hash}.jpg?ssl=1`);
        if (isExpressHost) {
          out.push(`/api/image-proxy?url=${encodeURIComponent(thumbUrl)}`);
        }
      }
      out.push(`https://i0.wp.com/${hostAndPath}?ssl=1&w=${w}`);
      out.push(`https://wsrv.nl/?url=${encodeURIComponent(url)}&w=${w}&output=webp&q=72`);
    } else if (
      parsed.hostname === 'balatrowiki.org' ||
      parsed.hostname === 'static.wikia.nocookie.net'
    ) {
      const isExpressHost = options?.isExpressHost ?? detectExpressHost();
      if (isExpressHost) {
        out.push(`/api/image-proxy?url=${encodeURIComponent(url)}`);
      }
      out.push(`https://wsrv.nl/?url=${encodeURIComponent(url)}&w=${w}&output=webp&q=78`);
      out.push(url);
    } else if (parsed.hostname === 'is1-ssl.mzstatic.com') {
      const thumbSize = w <= 260 ? 240 : 400;
      const sized = url.replace(/\/\d+x\d+bb\.(jpe?g|png|webp)$/i, `/${thumbSize}x${thumbSize}bb.$1`);
      out.push(sized);
      out.push(url);
    } else if (parsed.hostname === 'pbs.twimg.com') {
      const sizeName = w <= 260 ? 'small' : 'medium';
      const sized = url.replace(/([?&])name=(?:orig|large|medium|4096x4096)/i, `$1name=${sizeName}`);
      out.push(sized);
      out.push(url);
    } else {
      out.push(`https://wsrv.nl/?url=${encodeURIComponent(url)}&w=${w}&output=webp&q=75`);
      const extraQuery = parsed.search ? `${parsed.search.slice(1)}&` : '';
      out.push(`https://i0.wp.com/${hostAndPath}?${extraQuery}ssl=1&w=${w}`);
    }

    return Array.from(new Set([...out, ...getResilientImageCandidates(url, 'preview', options)]));
  } catch {
    return getResilientImageCandidates(url, 'preview', options);
  }
}

export function getProxiedImageSrc(url: string, options?: ProxyOptions): string {
  return getCardImageCandidates(url, options)[0] ?? url;
}

export function isCardImageReady(url?: string): boolean {
  if (!url) return true;
  const hdKey = `hd:${url}`;
  const prevKey = `preview:${url}`;
  if (decodedImageUrls.has(hdKey) || decodedImageUrls.has(prevKey)) return true;
  const hdImg = imageCache.get(hdKey);
  if (hdImg && hdImg.complete && hdImg.naturalWidth > 0) return true;
  const prevImg = imageCache.get(prevKey);
  return Boolean(prevImg && prevImg.complete && prevImg.naturalWidth > 0);
}

export function getLoadedCardImageSrc(url?: string): string | null {
  if (!url) return null;
  const hdSrc = resolvedSrcCache.get(`hd:${url}`);
  if (hdSrc) return hdSrc;
  const prevSrc = resolvedSrcCache.get(`preview:${url}`);
  if (prevSrc) return prevSrc;
  if (!/^https?:\/\//i.test(url)) return getLocalAssetCandidates(url)[0] ?? url;
  return null;
}

/**
 * Progressively downsamples only genuinely oversized external artwork (> maxDim)
 * in 2x high-quality bicubic steps so GPU limits are respected while keeping
 * full native sharpness up to 2560px.
 */
export function prepareCardTextureSource(
  img: HTMLImageElement,
  maxDim = 2560
): HTMLCanvasElement | HTMLImageElement {
  const natW = img.naturalWidth;
  const natH = img.naturalHeight;
  if (!natW || !natH) return img;
  if (Math.max(natW, natH) <= maxDim) return img;

  const cacheKey = `${img.src}@${maxDim}`;
  const cached = downsampledTextureCache.get(cacheKey);
  if (cached) return touchLruEntry(downsampledTextureCache, cacheKey, cached);

  const scale = maxDim / Math.max(natW, natH);
  const targetW = Math.max(2, Math.round(natW * scale));
  const targetH = Math.max(2, Math.round(natH * scale));

  let curSource: CanvasImageSource = img;
  let curW = natW;
  let curH = natH;

  while (curW * 0.5 > targetW && curH * 0.5 > targetH) {
    const stepW = Math.max(targetW, Math.round(curW * 0.5));
    const stepH = Math.max(targetH, Math.round(curH * 0.5));
    const stepCanvas = document.createElement('canvas');
    stepCanvas.width = stepW;
    stepCanvas.height = stepH;
    const stepCtx = stepCanvas.getContext('2d');
    if (!stepCtx) return img;
    stepCtx.imageSmoothingEnabled = true;
    stepCtx.imageSmoothingQuality = 'high';
    stepCtx.drawImage(curSource, 0, 0, curW, curH, 0, 0, stepW, stepH);
    curSource = stepCanvas;
    curW = stepW;
    curH = stepH;
  }

  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = targetW;
  finalCanvas.height = targetH;
  const finalCtx = finalCanvas.getContext('2d');
  if (!finalCtx) return img;
  finalCtx.imageSmoothingEnabled = true;
  finalCtx.imageSmoothingQuality = 'high';
  finalCtx.drawImage(curSource, 0, 0, curW, curH, 0, 0, targetW, targetH);

  touchLruEntry(downsampledTextureCache, cacheKey, finalCanvas);
  while (downsampledTextureCache.size > MAX_DOWNSAMPLED_CACHE) {
    const oldest = downsampledTextureCache.keys().next().value;
    if (!oldest) break;
    downsampledTextureCache.delete(oldest);
  }
  return finalCanvas;
}

function parsePositionPercent(pos?: string): [number, number] {
  if (!pos) return [0.5, 0.5];
  const parts = pos.trim().split(/\s+/);
  const parsePart = (v: string | undefined, fallback: number) => {
    if (!v) return fallback;
    if (v === 'center') return 0.5;
    if (v === 'left' || v === 'top') return 0;
    if (v === 'right' || v === 'bottom') return 1;
    const num = parseFloat(v);
    if (!Number.isFinite(num)) return fallback;
    return Math.max(0, Math.min(1, v.endsWith('%') ? num / 100 : num));
  };
  const x = parsePart(parts[0], 0.5);
  const y = parsePart(parts[1] ?? parts[0], 0.5);
  return [x, y];
}

/**
 * Computes GLSL texture UV transform (scaleX, scaleY, offsetX, offsetY) matching
 * CSS `object-fit: cover`, `object-position`, and `transform: scale(...)` anchored at focal point.
 */
export function computeCoverUvRect(
  imgW: number,
  imgH: number,
  imagePosition?: string,
  imageScale = 1
): [number, number, number, number] {
  if (!imgW || !imgH) return [1, 1, 0, 0];
  const imgAspect = imgW / imgH;
  const visW = imgAspect > CARD_ASPECT ? CARD_ASPECT / imgAspect : 1;
  const visH = imgAspect < CARD_ASPECT ? imgAspect / CARD_ASPECT : 1;
  const safeScale = Math.max(1, imageScale);
  const spanU = visW / safeScale;
  const spanV = visH / safeScale;
  const [fx, fy] = parsePositionPercent(imagePosition);
  const offsetX = fx * (1 - spanU);
  const offsetY = (1 - fy) * (1 - spanV);
  return [spanU, spanV, offsetX, offsetY];
}

async function decodeImageFromSrc(src: string, crossOrigin?: string): Promise<HTMLImageElement> {
  const img = new Image();
  if (crossOrigin) {
    img.crossOrigin = crossOrigin;
    img.referrerPolicy = 'no-referrer';
  }
  img.decoding = 'async';

  await new Promise<void>((resolve, reject) => {
    const onLoad = () => {
      img.removeEventListener('load', onLoad);
      img.removeEventListener('error', onError);
      resolve();
    };
    const onError = () => {
      img.removeEventListener('load', onLoad);
      img.removeEventListener('error', onError);
      reject(new Error('Image load failed'));
    };
    img.addEventListener('load', onLoad);
    img.addEventListener('error', onError);
    img.src = src;
  });

  if (typeof img.decode === 'function') {
    await img.decode().catch(() => {});
  }
  if (img.naturalWidth <= 0) {
    throw new Error('Decoded image has zero dimensions');
  }
  return img;
}

async function fetchExternalImageAsBlobUrl(
  candidate: string,
  callerSignal?: AbortSignal
): Promise<string> {
  const isSameOriginProxy = candidate.startsWith('/');
  const timeoutMs = isSameOriginProxy ? 12000 : 5500;
  const localController = new AbortController();
  const timeoutId = setTimeout(() => {
    localController.abort(new DOMException('Timeout', 'TimeoutError'));
  }, timeoutMs);
  const onCallerAbort = () => {
    localController.abort(callerSignal?.reason ?? new DOMException('Aborted', 'AbortError'));
  };
  if (callerSignal) {
    if (callerSignal.aborted) {
      clearTimeout(timeoutId);
      throw new DOMException('Aborted', 'AbortError');
    }
    callerSignal.addEventListener('abort', onCallerAbort, { once: true });
  }

  try {
    const res = await fetch(candidate, {
      mode: 'cors',
      referrerPolicy: 'no-referrer',
      signal: localController.signal,
      headers: {
        // Safe CORS-safelisted Accept header omitting webp/avif so Photon serves crisp native PNG/JPEG
        // without timing out trying to transcode multi-megapixel PNG artwork on the fly.
        Accept: 'image/png,image/jpeg,*/*;q=0.8',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const contentType = res.headers.get('content-type') || '';
    if (contentType && !contentType.startsWith('image/') && !contentType.includes('octet-stream')) {
      throw new Error(`Unexpected content-type: ${contentType}`);
    }
    const blob = await res.blob();
    if (blob.size <= 0) {
      throw new Error('Empty image blob');
    }
    if (callerSignal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    return URL.createObjectURL(blob);
  } finally {
    clearTimeout(timeoutId);
    if (callerSignal) {
      callerSignal.removeEventListener('abort', onCallerAbort);
    }
  }
}

function startTieredFetch(
  url: string,
  quality: CardImageQuality,
  priority: CardImagePriority = 'normal'
) {
  const cacheKey = `${quality}:${url}`;
  if (!pendingImageLoads.has(cacheKey)) return;

  enqueueImageFetch(cacheKey, priority, async () => {
    const entry = pendingImageLoads.get(cacheKey);
    if (!entry || entry.cancelled || entry.onReady.size === 0) {
      pendingImageLoads.delete(cacheKey);
      return;
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    entry.controller = controller;
    const signal = controller?.signal;

    const rawCandidates =
      quality === 'preview' ? getCardPreviewCandidates(url) : getCardImageCandidates(url);
    const candidates = orderCandidatesByHostHealth(rawCandidates);
    const isExternal = /^https?:\/\//i.test(url);

    for (const candidate of candidates) {
      if (entry.cancelled || signal?.aborted || entry.onReady.size === 0) {
        if (pendingImageLoads.get(cacheKey) === entry) {
          pendingImageLoads.delete(cacheKey);
        }
        return;
      }

      let blobUrl: string | null = null;
      let callerAborted = false;
      try {
        if (isExternal && typeof fetch === 'function' && typeof URL.createObjectURL === 'function') {
          blobUrl = await fetchExternalImageAsBlobUrl(candidate, signal);
          if (entry.cancelled || signal?.aborted || entry.onReady.size === 0) {
            URL.revokeObjectURL(blobUrl);
            if (pendingImageLoads.get(cacheKey) === entry) {
              pendingImageLoads.delete(cacheKey);
            }
            return;
          }
          const img = await decodeImageFromSrc(blobUrl);
          recordHostFetchOutcome(candidate, true);
          if (entry.cancelled || signal?.aborted || entry.onReady.size === 0) {
            // Keep decoded asset warm in bounded LRU cache without firing unmounted callbacks
            setImageCacheEntry(cacheKey, img);
            setResolvedSrcEntry(cacheKey, blobUrl);
            failedImageCooldowns.delete(cacheKey);
            if (pendingImageLoads.get(cacheKey) === entry) {
              pendingImageLoads.delete(cacheKey);
            }
            return;
          }
          setImageCacheEntry(cacheKey, img);
          setResolvedSrcEntry(cacheKey, blobUrl);
          failedImageCooldowns.delete(cacheKey);
          const pending = pendingImageLoads.get(cacheKey);
          if (pending === entry) {
            pendingImageLoads.delete(cacheKey);
          }
          entry.onReady.forEach((cb) => cb(img));
          return;
        }
      } catch {
        if (blobUrl) {
          URL.revokeObjectURL(blobUrl);
          blobUrl = null;
        }
        if (entry.cancelled || signal?.aborted) {
          callerAborted = true;
        } else {
          recordHostFetchOutcome(candidate, false);
        }
      }

      if (callerAborted) {
        if (pendingImageLoads.get(cacheKey) === entry) {
          pendingImageLoads.delete(cacheKey);
        }
        return;
      }

      // Direct <img> fallback for local assets or same-origin proxy paths
      if (!isExternal || candidate.startsWith('/')) {
        if (entry.cancelled || signal?.aborted || entry.onReady.size === 0) {
          if (pendingImageLoads.get(cacheKey) === entry) {
            pendingImageLoads.delete(cacheKey);
          }
          return;
        }
        try {
          const img = await decodeImageFromSrc(candidate, isExternal ? 'anonymous' : undefined);
          recordHostFetchOutcome(candidate, true);
          setImageCacheEntry(cacheKey, img);
          setResolvedSrcEntry(cacheKey, img.src);
          failedImageCooldowns.delete(cacheKey);
          const pending = pendingImageLoads.get(cacheKey);
          if (pending === entry) {
            pendingImageLoads.delete(cacheKey);
          }
          if (!entry.cancelled) {
            entry.onReady.forEach((cb) => cb(img));
          }
          return;
        } catch {
          recordHostFetchOutcome(candidate, false);
        }
      }
    }

    if (entry.cancelled || signal?.aborted) {
      if (pendingImageLoads.get(cacheKey) === entry) {
        pendingImageLoads.delete(cacheKey);
      }
      return;
    }

    failedImageCooldowns.set(cacheKey, Date.now() + IMAGE_FAILURE_COOLDOWN_MS);
    const pending = pendingImageLoads.get(cacheKey);
    if (pending === entry) {
      pendingImageLoads.delete(cacheKey);
    }
    entry.onError.forEach((cb) => cb());
  });
}

export function loadCardImage(
  url: string,
  onReady: (img: HTMLImageElement) => void,
  onError?: () => void,
  quality: CardImageQuality = 'preview',
  priority?: CardImagePriority
): () => void {
  ensureGlobalRetryHooks();
  const effectiveQuality: CardImageQuality = isPerformanceModeActive()
    ? 'preview'
    : quality;
  const effectivePriority: CardImagePriority =
    priority ?? (effectiveQuality === 'hd' ? 'high' : 'normal');
  const hdKey = `hd:${url}`;
  const prevKey = `preview:${url}`;

  if (effectiveQuality === 'hd') {
    const existingHd = imageCache.get(hdKey);
    if (existingHd && decodedImageUrls.has(hdKey) && existingHd.naturalWidth > 0) {
      touchLruEntry(imageCache, hdKey, existingHd);
      onReady(existingHd);
      return () => {};
    }
  }

  const existingPreview = imageCache.get(prevKey);
  const hasPreview = Boolean(
    existingPreview && decodedImageUrls.has(prevKey) && existingPreview.naturalWidth > 0
  );

  if (effectiveQuality === 'preview' && hasPreview && existingPreview) {
    touchLruEntry(imageCache, prevKey, existingPreview);
    onReady(existingPreview);
    return () => {};
  }

  let cancelled = false;
  let hdSettled = false;

  // In HD mode (360° Inspector), show cached preview immediately so the card is crisp right away,
  // while streaming and hot-swapping the native HD original in the background.
  let cancelPreviewSub = () => {};
  if (effectiveQuality === 'hd') {
    if (hasPreview && existingPreview) {
      onReady(existingPreview);
    } else if (!isCacheKeyInCooldown(prevKey)) {
      cancelPreviewSub = subscribeQualityLoad(
        url,
        'preview',
        (prevImg) => {
          if (!cancelled && !hdSettled) {
            onReady(prevImg);
          }
        },
        undefined,
        'high'
      );
    }
  }

  const cacheKey = `${effectiveQuality}:${url}`;
  if (isCacheKeyInCooldown(cacheKey)) {
    if (!hasPreview) onError?.();
    return () => {
      cancelled = true;
      cancelPreviewSub();
    };
  }

  const cancelMainSub = subscribeQualityLoad(
    url,
    effectiveQuality,
    (img) => {
      hdSettled = true;
      if (!cancelled) onReady(img);
    },
    () => {
      if (!cancelled && !hasPreview) onError?.();
    },
    effectivePriority
  );

  return () => {
    cancelled = true;
    cancelPreviewSub();
    cancelMainSub();
  };
}

function subscribeQualityLoad(
  url: string,
  quality: CardImageQuality,
  onReady: (img: HTMLImageElement) => void,
  onError?: () => void,
  priority: CardImagePriority = 'normal'
): () => void {
  const cacheKey = `${quality}:${url}`;
  let subscribers = pendingImageLoads.get(cacheKey);
  const alreadyLoading = Boolean(subscribers && !subscribers.cancelled);
  if (!subscribers || subscribers.cancelled) {
    subscribers = {
      onReady: new Set(),
      onError: new Set(),
      controller: null,
      cancelled: false,
    };
    pendingImageLoads.set(cacheKey, subscribers);
  }

  let cancelled = false;
  const readyHandler = (img: HTMLImageElement) => {
    if (!cancelled) onReady(img);
  };
  const errorHandler = () => {
    if (!cancelled) onError?.();
  };
  subscribers.onReady.add(readyHandler);
  if (onError) subscribers.onError.add(errorHandler);

  if (!alreadyLoading) {
    startTieredFetch(url, quality, priority);
  }

  return () => {
    cancelled = true;
    subscribers?.onReady.delete(readyHandler);
    subscribers?.onError.delete(errorHandler);
    if (subscribers && subscribers.onReady.size === 0 && pendingImageLoads.get(cacheKey) === subscribers) {
      subscribers.cancelled = true;
      subscribers.controller?.abort();
      pendingImageLoads.delete(cacheKey);
      pruneCancelledQueuedTasks();
    }
  };
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Renders any non-image CardDefinition (Archivo Base or Carta Comodín) to an offscreen
 * 512x716 HTMLCanvasElement for sharp WebGL CanvasTexture sampling & luminance normal mapping.
 * Supports lenticular phase (-1, 0, +1) for genuine multi-frame GLSL lenticular shifting.
 */
export function renderCardBaseCanvas(
  card: CardDefinition,
  finishId: FinishId,
  phase: -1 | 0 | 1 = 0,
  lightsOff = false,
  targetW = CANVAS_W,
  targetH = CANVAS_H
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const isGlow = lightsOff && finishId === 'glow-in-dark';
  const strokeColor = isGlow ? '#34D399' : card.inkHex;
  const accent = isGlow ? '#6EE7B7' : card.accentHex;
  const resScale = targetW / CANVAS_W;

  // Base cardstock background
  ctx.fillStyle = card.paperHex;
  ctx.fillRect(0, 0, targetW, targetH);

  // Subtle architectural radial vignette for depth & normal-map richness
  const bgGrad = ctx.createRadialGradient(
    targetW * 0.5,
    targetH * 0.44,
    24 * resScale,
    targetW * 0.5,
    targetH * 0.48,
    targetW * 0.78
  );
  bgGrad.addColorStop(0, hexToRgba(accent, 0.1));
  bgGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, targetW, targetH);

  // Scale from SVG 240x300 viewBox to target canvas dimensions (leaving breathing room for footer)
  ctx.save();
  const sx = targetW / 240;
  const sy = (targetH - Math.round(64 * (targetH / CANVAS_H))) / 300;
  ctx.scale(sx, sy);

  // Hairline architectural framing
  ctx.strokeStyle = hexToRgba(strokeColor, 0.22);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(14, 14, 212, 272);

  ctx.strokeStyle = hexToRgba(strokeColor, 0.14);
  ctx.beginPath();
  ctx.moveTo(14, 42);
  ctx.lineTo(226, 42);
  ctx.moveTo(14, 258);
  ctx.lineTo(226, 258);
  ctx.stroke();

  ctx.save();
  if (finishId === 'lenticular' && card.svgMotif !== 'lenticular-pendulum' && card.svgMotif !== 'wildcard') {
    // True 3-frame stereoscopic parallax shift inside architectural outer border for all vector cards
    ctx.translate(phase * 7.5, Math.abs(phase) * -2.2);
  }
  drawMotifOnCanvas(ctx, card.svgMotif || 'wildcard', strokeColor, accent, phase, finishId, card.paperHex);
  ctx.restore();
  ctx.restore();

  return canvas;
}

function resolveCanvasVectorColor(
  token: VectorColorToken | undefined,
  ink: string,
  accent: string,
  paperHex: string
): string | null {
  if (!token || token === 'none') return null;
  if (token === 'ink') return ink;
  if (token === 'accent') return accent;
  return paperHex;
}

function drawMathSymbolOnCanvas(
  ctx: CanvasRenderingContext2D,
  motif: string,
  ink: string,
  accent: string,
  phase: -1 | 0 | 1,
  paperHex: string
) {
  const primitives = getMathSymbolVectorScene(motif, phase);
  for (const p of primitives) {
    ctx.save();
    ctx.lineCap = 'lineCap' in p && p.lineCap ? p.lineCap : 'round';
    ctx.lineJoin = 'lineJoin' in p && p.lineJoin ? p.lineJoin : 'round';
    if ('dash' in p && p.dash && p.dash.length > 0) {
      ctx.setLineDash(p.dash);
    }

    const fillHex = p.kind === 'line' ? null : resolveCanvasVectorColor(p.fill, ink, accent, paperHex);
    const strokeHex = resolveCanvasVectorColor(p.stroke, ink, accent, paperHex);
    const fillAlpha = 'fillOpacity' in p && p.fillOpacity !== undefined ? p.fillOpacity : 1;
    const strokeAlpha = 'strokeOpacity' in p && p.strokeOpacity !== undefined ? p.strokeOpacity : 1;
    const lw = 'strokeWidth' in p && p.strokeWidth !== undefined ? p.strokeWidth : 1;

    switch (p.kind) {
      case 'path': {
        if (typeof Path2D === 'undefined') break;
        const path = new Path2D(p.d);
        if (fillHex) {
          ctx.fillStyle = fillAlpha < 1 ? hexToRgba(fillHex, fillAlpha) : fillHex;
          ctx.fill(path, p.fillRule ?? 'nonzero');
        }
        if (strokeHex) {
          ctx.strokeStyle = strokeAlpha < 1 ? hexToRgba(strokeHex, strokeAlpha) : strokeHex;
          ctx.lineWidth = lw;
          ctx.stroke(path);
        }
        break;
      }
      case 'circle': {
        ctx.beginPath();
        ctx.arc(p.cx, p.cy, p.r, 0, Math.PI * 2);
        if (fillHex) {
          ctx.fillStyle = fillAlpha < 1 ? hexToRgba(fillHex, fillAlpha) : fillHex;
          ctx.fill();
        }
        if (strokeHex) {
          ctx.strokeStyle = strokeAlpha < 1 ? hexToRgba(strokeHex, strokeAlpha) : strokeHex;
          ctx.lineWidth = lw;
          ctx.stroke();
        }
        break;
      }
      case 'ellipse': {
        ctx.beginPath();
        ctx.ellipse(p.cx, p.cy, p.rx, p.ry, ((p.rotateDeg ?? 0) * Math.PI) / 180, 0, Math.PI * 2);
        if (fillHex) {
          ctx.fillStyle = fillAlpha < 1 ? hexToRgba(fillHex, fillAlpha) : fillHex;
          ctx.fill();
        }
        if (strokeHex) {
          ctx.strokeStyle = strokeAlpha < 1 ? hexToRgba(strokeHex, strokeAlpha) : strokeHex;
          ctx.lineWidth = lw;
          ctx.stroke();
        }
        break;
      }
      case 'line': {
        if (strokeHex) {
          ctx.beginPath();
          ctx.moveTo(p.x1, p.y1);
          ctx.lineTo(p.x2, p.y2);
          ctx.strokeStyle = strokeAlpha < 1 ? hexToRgba(strokeHex, strokeAlpha) : strokeHex;
          ctx.lineWidth = lw;
          ctx.stroke();
        }
        break;
      }
      case 'rect': {
        const cx = p.x + p.width / 2;
        const cy = p.y + p.height / 2;
        if (p.rotateDeg) {
          ctx.translate(cx, cy);
          ctx.rotate((p.rotateDeg * Math.PI) / 180);
          ctx.translate(-cx, -cy);
        }
        ctx.beginPath();
        if (p.rx && typeof ctx.roundRect === 'function') {
          ctx.roundRect(p.x, p.y, p.width, p.height, p.rx);
        } else {
          ctx.rect(p.x, p.y, p.width, p.height);
        }
        if (fillHex) {
          ctx.fillStyle = fillAlpha < 1 ? hexToRgba(fillHex, fillAlpha) : fillHex;
          ctx.fill();
        }
        if (strokeHex) {
          ctx.strokeStyle = strokeAlpha < 1 ? hexToRgba(strokeHex, strokeAlpha) : strokeHex;
          ctx.lineWidth = lw;
          ctx.stroke();
        }
        break;
      }
    }
    ctx.restore();
  }
}

function drawMotifOnCanvas(
  ctx: CanvasRenderingContext2D,
  motif: string,
  ink: string,
  accent: string,
  phase: -1 | 0 | 1,
  finishId: FinishId,
  paperHex = '#14171D'
) {
  if (isMathVectorMotif(motif)) {
    drawMathSymbolOnCanvas(ctx, motif, ink, accent, phase, paperHex);
    return;
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (motif) {
    case 'monolith': {
      ctx.beginPath();
      ctx.moveTo(120, 56);
      ctx.lineTo(164, 96);
      ctx.lineTo(154, 234);
      ctx.lineTo(86, 234);
      ctx.lineTo(76, 96);
      ctx.closePath();
      ctx.fillStyle = hexToRgba(accent, 0.18);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(120, 56);
      ctx.lineTo(120, 234);
      ctx.moveTo(76, 96);
      ctx.lineTo(164, 96);
      ctx.strokeStyle = hexToRgba(ink, 0.55);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      break;
    }
    case 'compass': {
      ctx.strokeStyle = hexToRgba(ink, 0.5);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(120, 150, 64, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(120, 150, 46, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.moveTo(120, 76);
      ctx.lineTo(134, 150);
      ctx.lineTo(120, 224);
      ctx.lineTo(106, 150);
      ctx.closePath();
      ctx.fillStyle = hexToRgba(accent, 0.28);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(56, 150);
      ctx.lineTo(120, 138);
      ctx.lineTo(184, 150);
      ctx.lineTo(120, 162);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(120, 150, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'lens': {
      [
        { r: 62, a: 0.14, sw: 2.5, s: accent },
        { r: 44, a: 0.28, sw: 1.5, s: ink },
        { r: 22, a: 0.62, sw: 0, s: accent },
      ].forEach((c) => {
        ctx.beginPath();
        ctx.arc(120, 150, c.r, 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba(accent, c.a);
        ctx.fill();
        if (c.sw > 0) {
          ctx.strokeStyle = c.s;
          ctx.lineWidth = c.sw;
          ctx.stroke();
        }
      });
      ctx.beginPath();
      ctx.arc(120, 150, 38, -Math.PI * 0.78, -Math.PI * 0.28);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3;
      ctx.stroke();
      break;
    }
    case 'weave': {
      for (let i = 0; i < 6; i++) {
        ctx.strokeStyle = hexToRgba(ink, 0.38);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(65 + i * 22, 74);
        ctx.lineTo(65 + i * 22, 226);
        ctx.stroke();

        ctx.strokeStyle = hexToRgba(accent, 0.6);
        ctx.beginPath();
        ctx.moveTo(54, 84 + i * 26);
        ctx.lineTo(186, 84 + i * 26);
        ctx.stroke();
      }
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(86, 116, 68, 68);
      break;
    }
    case 'seal': {
      ctx.beginPath();
      ctx.arc(120, 150, 58, 0, Math.PI * 2);
      ctx.fillStyle = hexToRgba(ink, 0.12);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(120, 102);
      ctx.lineTo(162, 126);
      ctx.lineTo(162, 174);
      ctx.lineTo(120, 198);
      ctx.lineTo(78, 174);
      ctx.lineTo(78, 126);
      ctx.closePath();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(120, 150, 18, 0, Math.PI * 2);
      ctx.fillStyle = hexToRgba(ink, 0.22);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'sun-relief': {
      ctx.beginPath();
      ctx.arc(120, 150, 40, 0, Math.PI * 2);
      ctx.fillStyle = hexToRgba(accent, 0.28);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      for (let deg = 0; deg < 360; deg += 30) {
        const rad = (deg * Math.PI) / 180;
        ctx.beginPath();
        ctx.moveTo(120 + Math.sin(rad) * 50, 150 - Math.cos(rad) * 50);
        ctx.lineTo(120 + Math.sin(rad) * 68, 150 - Math.cos(rad) * 68);
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
      break;
    }
    case 'droplets': {
      ctx.beginPath();
      ctx.moveTo(120, 76);
      ctx.bezierCurveTo(144, 116, 158, 142, 158, 168);
      ctx.arc(120, 168, 38, 0, Math.PI, false);
      ctx.bezierCurveTo(82, 142, 96, 116, 120, 76);
      ctx.closePath();
      ctx.fillStyle = hexToRgba(accent, 0.34);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(72, 108, 10, 0, Math.PI * 2);
      ctx.fillStyle = hexToRgba(accent, 0.55);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(170, 196, 14, 0, Math.PI * 2);
      ctx.fillStyle = hexToRgba(accent, 0.45);
      ctx.fill();
      break;
    }
    case 'crown': {
      ctx.beginPath();
      ctx.moveTo(62, 188);
      ctx.lineTo(72, 110);
      ctx.lineTo(100, 142);
      ctx.lineTo(120, 92);
      ctx.lineTo(140, 142);
      ctx.lineTo(168, 110);
      ctx.lineTo(178, 188);
      ctx.closePath();
      ctx.fillStyle = hexToRgba(accent, 0.28);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.fillStyle = hexToRgba(accent, 0.55);
      ctx.fillRect(62, 196, 116, 12);
      ctx.beginPath();
      ctx.arc(120, 84, 5, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();
      break;
    }
    case 'mirror': {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(68, 84, 104, 132);
      ctx.beginPath();
      ctx.moveTo(120, 104);
      ctx.lineTo(152, 150);
      ctx.lineTo(120, 196);
      ctx.lineTo(88, 150);
      ctx.closePath();
      ctx.fillStyle = hexToRgba(accent, 0.26);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.stroke();
      break;
    }
    case 'prism': {
      ctx.beginPath();
      ctx.moveTo(120, 76);
      ctx.lineTo(174, 186);
      ctx.lineTo(66, 186);
      ctx.closePath();
      ctx.fillStyle = hexToRgba(accent, 0.24);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      const beams: [number, number, number, number, string][] = [
        [40, 154, 98, 138, 'rgba(255,255,255,0.85)'],
        [142, 138, 206, 116, '#EF4444'],
        [145, 145, 206, 146, '#EAB308'],
        [148, 152, 206, 176, '#3B82F6'],
      ];
      beams.forEach(([x1, y1, x2, y2, col]) => {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      });
      break;
    }
    case 'wave-prizm': {
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(46, 110 + i * 24);
        ctx.quadraticCurveTo(120, 80 + i * 24, 194, 110 + i * 24);
        ctx.strokeStyle = i % 2 === 0 ? accent : '#FFFFFF';
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }
      break;
    }
    case 'cosmos': {
      [
        { rot: -24, color: accent, lw: 1.8 },
        { rot: 34, color: 'rgba(255,255,255,0.65)', lw: 1.3 },
      ].forEach((orb) => {
        ctx.save();
        ctx.translate(120, 150);
        ctx.rotate((orb.rot * Math.PI) / 180);
        ctx.beginPath();
        ctx.ellipse(0, 0, 74, 28, 0, 0, Math.PI * 2);
        ctx.strokeStyle = orb.color;
        ctx.lineWidth = orb.lw;
        ctx.stroke();
        ctx.restore();
      });
      ctx.beginPath();
      ctx.arc(120, 150, 20, 0, Math.PI * 2);
      ctx.fillStyle = hexToRgba(accent, 0.45);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      break;
    }
    case 'shatter': {
      ctx.beginPath();
      ctx.moveTo(120, 72);
      ctx.lineTo(162, 124);
      ctx.lineTo(148, 214);
      ctx.lineTo(82, 196);
      ctx.lineTo(72, 118);
      ctx.closePath();
      ctx.fillStyle = hexToRgba(accent, 0.24);
      ctx.fill();
      ctx.strokeStyle = '#ECFEFF';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(72, 118);
      ctx.lineTo(120, 148);
      ctx.lineTo(162, 124);
      ctx.moveTo(82, 196);
      ctx.lineTo(120, 148);
      ctx.lineTo(148, 214);
      ctx.moveTo(120, 72);
      ctx.lineTo(120, 148);
      ctx.stroke();
      break;
    }
    case 'uv-eye': {
      ctx.beginPath();
      ctx.moveTo(52, 150);
      ctx.quadraticCurveTo(120, 92, 188, 150);
      ctx.quadraticCurveTo(120, 208, 52, 150);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(120, 150, 24, 0, Math.PI * 2);
      ctx.fillStyle = hexToRgba(accent, 0.35);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(120, 150, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      break;
    }
    case 'thermal': {
      [56, 36, 14].forEach((r, idx) => {
        ctx.beginPath();
        ctx.arc(120, 150, r, 0, Math.PI * 2);
        ctx.fillStyle = idx === 2 ? '#FB923C' : hexToRgba(accent, 0.18 + idx * 0.14);
        ctx.fill();
        if (idx < 2) {
          ctx.strokeStyle = idx === 0 ? accent : '#FDBA74';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }
      });
      break;
    }
    case 'lantern': {
      ctx.beginPath();
      ctx.moveTo(120, 74);
      ctx.lineTo(156, 118);
      ctx.lineTo(148, 210);
      ctx.lineTo(92, 210);
      ctx.lineTo(84, 118);
      ctx.closePath();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(120, 152, 22, 0, Math.PI * 2);
      ctx.fillStyle = hexToRgba(accent, 0.4);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'etched-arch': {
      [18, 30, 42, 54, 66].forEach((r) => {
        ctx.beginPath();
        ctx.arc(120, 150, r, 0, Math.PI * 2);
        ctx.strokeStyle = hexToRgba(accent, 0.85);
        ctx.lineWidth = 1.3;
        ctx.stroke();
      });
      ctx.save();
      ctx.translate(120, 150);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-44, -44, 88, 88);
      ctx.restore();
      break;
    }
    case 'starlight-crest': {
      ctx.beginPath();
      const pts: [number, number][] = [
        [120, 66],
        [132, 134],
        [194, 150],
        [132, 166],
        [120, 234],
        [108, 166],
        [46, 150],
        [108, 134],
      ];
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.closePath();
      ctx.fillStyle = hexToRgba(accent, 0.36);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      break;
    }
    case 'diecut-frame': {
      ctx.beginPath();
      const hexPts: [number, number][] = [
        [74, 80],
        [166, 80],
        [184, 150],
        [166, 220],
        [74, 220],
        [56, 150],
      ];
      hexPts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.closePath();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      break;
    }
    case 'ghost': {
      ctx.beginPath();
      ctx.moveTo(120, 76);
      ctx.lineTo(168, 150);
      ctx.lineTo(120, 224);
      ctx.lineTo(72, 150);
      ctx.closePath();
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      const dx = phase * 10;
      ctx.beginPath();
      ctx.moveTo(120 + dx, 94);
      ctx.lineTo(152 + dx, 150);
      ctx.lineTo(120 + dx, 206);
      ctx.lineTo(88 + dx, 150);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.stroke();
      break;
    }
    case 'lenticular-pendulum': {
      const swing = phase * 42;
      const counterShift = -phase * 16;
      const phaseHue = phase < 0 ? '#38BDF8' : phase > 0 ? '#FB7185' : '#F8FAFC';

      // Graduated astronomical protractor arc & phase telemetry ticks
      ctx.save();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(120, 68, 126, Math.PI * 0.28, Math.PI * 0.72);
      ctx.stroke();

      for (let step = -3; step <= 3; step++) {
        const ang = Math.PI * 0.5 + step * 0.14;
        const rIn = step === 0 ? 118 : 122;
        const rOut = step === 0 ? 134 : 130;
        ctx.beginPath();
        ctx.moveTo(120 + Math.cos(ang) * rIn, 68 + Math.sin(ang) * rIn);
        ctx.lineTo(120 + Math.cos(ang) * rOut, 68 + Math.sin(ang) * rOut);
        ctx.strokeStyle = step === phase * 2 ? phaseHue : 'rgba(248,250,252,0.34)';
        ctx.lineWidth = step === phase * 2 ? 2.0 : 1.1;
        ctx.stroke();
      }

      // Counter-rotating orbital ring for true opposing lenticular motion
      ctx.strokeStyle = hexToRgba(phaseHue, 0.55);
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.ellipse(120 + counterShift, 138, 48, 16, phase * 0.28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Ghost phase markers (-1, 0, +1)
      ([-1, 0, 1] as const).forEach((p) => {
        const gx = 120 + p * 42;
        const active = p === phase;
        ctx.beginPath();
        ctx.arc(gx, 194, active ? 22 : 12, 0, Math.PI * 2);
        ctx.strokeStyle = active ? phaseHue : 'rgba(255,255,255,0.22)';
        ctx.lineWidth = active ? 1.8 : 1.0;
        ctx.stroke();
      });

      // Top fulcrum & kinetic pendulum arm
      ctx.beginPath();
      ctx.arc(120, 68, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();

      ctx.strokeStyle = '#FAFAFA';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(120, 68);
      ctx.lineTo(120 + swing, 184);
      ctx.stroke();

      // Subtle kinetic trail arc showing animated oscillation path
      ctx.strokeStyle = hexToRgba(phaseHue, 0.34);
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(120, 68, 122, Math.PI * 0.36, Math.PI * 0.64);
      ctx.stroke();

      // Faceted prism bob (uniform scale across all phases — position flip only, no zoom)
      const bx = 120 + swing;
      const by = 194;
      ctx.beginPath();
      ctx.arc(bx, by, 21, 0, Math.PI * 2);
      ctx.fillStyle = hexToRgba(phaseHue, 0.32);
      ctx.fill();
      ctx.strokeStyle = '#FAFAFA';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.beginPath();
      if (phase !== 0) {
        // Phase +-1 Flip: Hexagonal blueprint reticle
        for (let i = 0; i < 6; i++) {
          const ang = (i * Math.PI) / 3 - Math.PI / 6;
          const px = bx + Math.cos(ang) * 14;
          const py = by + Math.sin(ang) * 14;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
      } else {
        ctx.moveTo(bx, by - 14);
        ctx.lineTo(bx + 12, by);
        ctx.lineTo(bx, by + 14);
        ctx.lineTo(bx - 12, by);
      }
      ctx.closePath();
      ctx.fillStyle = phaseHue;
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'hsr-firefly':
    case 'hsr-kafka':
    case 'hsr-march':
    case 'hsr-evernight':
    case 'hsr-acheron':
    case 'hsr-aventurine':
    case 'hsr-sunday':
    case 'hsr-robin':
    case 'hsr-sparkle':
    case 'hsr-phainon':
    case 'hsr-castorice':
    case 'hsr-herta':
    case 'hsr-cyrene': {
      ctx.save();
      // Subtle placeholder header strip inside inner frame
      ctx.fillStyle = hexToRgba(ink, 0.08);
      ctx.fillRect(66, 48, 108, 14);
      ctx.strokeStyle = hexToRgba(accent, 0.45);
      ctx.lineWidth = 0.9;
      ctx.strokeRect(66, 48, 108, 14);
      ctx.fillStyle = hexToRgba(ink, 0.72);
      ctx.font = '700 7px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PLACEHOLDER · HSR', 120, 55.5);

      // Subtle astral diamond grid backdrop
      ctx.strokeStyle = hexToRgba(accent, 0.22);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(120, 74);
      ctx.lineTo(186, 150);
      ctx.lineTo(120, 226);
      ctx.lineTo(54, 150);
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = ink;
      ctx.fillStyle = hexToRgba(accent, 0.28);
      ctx.lineWidth = 2;

      switch (motif) {
        case 'hsr-firefly': {
          // SAM mecha wings + glowing core reactor
          ctx.beginPath();
          ctx.moveTo(120, 118);
          ctx.lineTo(52, 86);
          ctx.lineTo(74, 142);
          ctx.lineTo(58, 186);
          ctx.lineTo(112, 162);
          ctx.closePath();
          ctx.moveTo(120, 118);
          ctx.lineTo(188, 86);
          ctx.lineTo(166, 142);
          ctx.lineTo(182, 186);
          ctx.lineTo(128, 162);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(120, 92);
          ctx.lineTo(136, 150);
          ctx.lineTo(120, 208);
          ctx.lineTo(104, 150);
          ctx.closePath();
          ctx.fillStyle = hexToRgba(accent, 0.65);
          ctx.fill();
          ctx.stroke();
          break;
        }
        case 'hsr-kafka': {
          // Astral spider web threads + reticle diamond
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const ang = (i * Math.PI) / 3;
            ctx.moveTo(120, 150);
            ctx.lineTo(120 + Math.cos(ang) * 62, 150 + Math.sin(ang) * 62);
          }
          ctx.stroke();
          [26, 48].forEach((r) => {
            ctx.beginPath();
            for (let i = 0; i <= 6; i++) {
              const ang = (i * Math.PI) / 3;
              const px = 120 + Math.cos(ang) * r;
              const py = 150 + Math.sin(ang) * r;
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.stroke();
          });
          ctx.beginPath();
          ctx.arc(120, 150, 13, 0, Math.PI * 2);
          ctx.fillStyle = accent;
          ctx.fill();
          break;
        }
        case 'hsr-march': {
          // Six-Phase Ice crystal + pastel prism camera ring
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const ang = (i * Math.PI) / 3 - Math.PI / 2;
            const px = 120 + Math.cos(ang) * 52;
            const py = 150 + Math.sin(ang) * 52;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(120, 150, 22, 0, Math.PI * 2);
          ctx.strokeStyle = accent;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(120, 150, 8, 0, Math.PI * 2);
          ctx.fillStyle = ink;
          ctx.fill();
          break;
        }
        case 'hsr-evernight': {
          // Dark nocturnal umbrella canopy + inverted eclipse crescent
          ctx.beginPath();
          ctx.arc(120, 152, 54, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(120, 96);
          ctx.lineTo(120, 214);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(120, 126, 18, 0, Math.PI * 2);
          ctx.fillStyle = accent;
          ctx.fill();
          ctx.beginPath();
          ctx.arc(127, 122, 15, 0, Math.PI * 2);
          ctx.fillStyle = paperHex;
          ctx.fill();
          break;
        }
        case 'hsr-acheron': {
          // Monochrome eclipse + crimson slash
          ctx.beginPath();
          ctx.arc(120, 150, 48, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(120, 150, 24, 0, Math.PI * 2);
          ctx.fillStyle = hexToRgba(ink, 0.2);
          ctx.fill();
          ctx.strokeStyle = accent;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(64, 198);
          ctx.lineTo(176, 102);
          ctx.stroke();
          break;
        }
        case 'hsr-aventurine': {
          // Casino chips + central emerald diamond + dice pips
          ctx.beginPath();
          ctx.moveTo(120, 92);
          ctx.lineTo(164, 150);
          ctx.lineTo(120, 208);
          ctx.lineTo(76, 150);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(84, 118, 13, 0, Math.PI * 2);
          ctx.arc(156, 182, 13, 0, Math.PI * 2);
          ctx.strokeStyle = accent;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(120, 150, 9, 0, Math.PI * 2);
          ctx.fillStyle = accent;
          ctx.fill();
          break;
        }
        case 'hsr-sunday': {
          // Symmetrical angel wings + golden halo ring
          ctx.beginPath();
          ctx.arc(120, 110, 24, 0, Math.PI * 2);
          ctx.strokeStyle = accent;
          ctx.lineWidth = 2.6;
          ctx.stroke();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.9;
          [0, 1, 2].forEach((idx) => {
            const y = 134 + idx * 20;
            const w = 56 - idx * 11;
            ctx.beginPath();
            ctx.moveTo(116, y);
            ctx.lineTo(116 - w, y - 14);
            ctx.lineTo(116 - w + 12, y + 10);
            ctx.closePath();
            ctx.moveTo(124, y);
            ctx.lineTo(124 + w, y - 14);
            ctx.lineTo(124 + w - 12, y + 10);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          });
          break;
        }
        case 'hsr-robin': {
          // Harmonic concentric rings + feathered wing arcs
          [22, 42].forEach((r) => {
            ctx.beginPath();
            ctx.arc(120, 148, r, 0, Math.PI * 2);
            ctx.stroke();
          });
          ctx.beginPath();
          ctx.moveTo(74, 150);
          ctx.quadraticCurveTo(120, 88, 166, 150);
          ctx.quadraticCurveTo(120, 198, 74, 150);
          ctx.fill();
          ctx.strokeStyle = accent;
          ctx.stroke();
          break;
        }
        case 'hsr-sparkle': {
          // Kitsune mask silhouette + floating polygon shards
          ctx.beginPath();
          ctx.moveTo(84, 108);
          ctx.lineTo(98, 86);
          ctx.lineTo(112, 112);
          ctx.lineTo(128, 112);
          ctx.lineTo(142, 86);
          ctx.lineTo(156, 108);
          ctx.lineTo(154, 164);
          ctx.lineTo(120, 196);
          ctx.lineTo(86, 164);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = accent;
          ctx.fillRect(96, 134, 14, 7);
          ctx.fillRect(130, 134, 14, 7);
          break;
        }
        case 'hsr-phainon': {
          // Amphoreus 12-point solar star + vertical dawn blade
          ctx.beginPath();
          for (let i = 0; i < 12; i++) {
            const ang = (i * Math.PI) / 6;
            const r = i % 2 === 0 ? 54 : 26;
            const px = 120 + Math.cos(ang) * r;
            const py = 148 + Math.sin(ang) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(120, 82);
          ctx.lineTo(120, 218);
          ctx.lineWidth = 2.6;
          ctx.strokeStyle = accent;
          ctx.stroke();
          break;
        }
        case 'hsr-castorice': {
          // Spectral dual butterfly wings + gothic center spine
          ctx.beginPath();
          ctx.ellipse(90, 132, 32, 22, -0.4, 0, Math.PI * 2);
          ctx.ellipse(150, 132, 32, 22, 0.4, 0, Math.PI * 2);
          ctx.ellipse(94, 174, 24, 18, 0.35, 0, Math.PI * 2);
          ctx.ellipse(146, 174, 24, 18, -0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(120, 102);
          ctx.lineTo(120, 204);
          ctx.stroke();
          break;
        }
        case 'hsr-herta': {
          // Cosmic witch hat + twin hexagonal mirrors
          ctx.beginPath();
          ctx.moveTo(120, 86);
          ctx.lineTo(154, 152);
          ctx.lineTo(86, 152);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(120, 154, 58, 12, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = accent;
          ctx.strokeRect(72, 174, 26, 26);
          ctx.strokeRect(142, 174, 26, 26);
          break;
        }
        case 'hsr-cyrene':
        default: {
          // Crystalline 4-point rose star + orbiting crystal shard
          ctx.beginPath();
          ctx.moveTo(120, 84);
          ctx.lineTo(136, 134);
          ctx.lineTo(186, 150);
          ctx.lineTo(136, 166);
          ctx.lineTo(120, 216);
          ctx.lineTo(104, 166);
          ctx.lineTo(54, 150);
          ctx.lineTo(104, 134);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(120, 150, 34, 0, Math.PI * 2);
          ctx.strokeStyle = accent;
          ctx.stroke();
          break;
        }
      }
      ctx.restore();
      break;
    }
    case 'wildcard':
    default: {
      const offset = phase * 22;
      const phaseTone = phase < 0 ? '#38BDF8' : phase > 0 ? '#F59E0B' : accent;

      ctx.save();
      if (finishId === 'lenticular' && phase !== 0) {
        // Phase +-1 Flip: Distinct Dark Cyber-Hexagon Blueprint Design (symmetric left & right Flip, no zoom)
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = 1.4;
        for (const r of [38, 66]) {
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const ang = (i * Math.PI) / 3 - Math.PI / 6;
            const px = 120 - offset * 0.2 + Math.cos(ang) * r;
            const py = 150 + Math.sin(ang) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const ang = (i * Math.PI) / 3 - Math.PI / 6;
          const px = 120 + offset * 0.45 + Math.cos(ang) * 44;
          const py = 150 + Math.sin(ang) * 44;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(14, 165, 233, 0.28)';
        ctx.fill();
        ctx.strokeStyle = '#67E8F9';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(120 + offset * 0.6, 150, 14, 0, Math.PI * 2);
        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      } else {
        const rot = phase * 0.32;
        ctx.strokeStyle = 'rgba(250,250,250,0.34)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(62, 92, 116, 116);

        // Rotating background prism reticle
        ctx.save();
        ctx.translate(120 - offset * 0.25, 150);
        ctx.rotate(rot);
        ctx.strokeStyle = hexToRgba(phaseTone, 0.72);
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-42, -42, 84, 84);
        ctx.restore();

        // Foreground phase-shifted faceted diamond
        ctx.beginPath();
        ctx.moveTo(120 + offset * 0.35, 68);
        ctx.lineTo(174 + offset, 150);
        ctx.lineTo(120 + offset * 0.35, 232);
        ctx.lineTo(66 + offset, 150);
        ctx.closePath();
        ctx.fillStyle = hexToRgba(phaseTone, finishId === 'matte' ? 0.18 : 0.42);
        ctx.fill();
        ctx.strokeStyle = '#FAFAFA';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(120 + offset * 0.65, 150, 15, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(250,250,250,0.94)';
        ctx.fill();
      }
      ctx.restore();
      break;
    }
  }
}
