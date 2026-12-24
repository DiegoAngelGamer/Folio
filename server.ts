import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { attachArenaWebSocketServer } from './server/arenaRoomHub';
import { createDevAdminRouter } from './server/devAdmin';
import { attachSocialWebSocketServer } from './server/socialHub';
import { attachTradeWebSocketServer } from './server/tradeRoomHub';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_IMAGE_HOSTS = new Set([
  'safebooru.org',
  'media.gametora.com',
  'i.imgur.com',
  'textless-art.com',
  'assets.tcgdex.net',
  'images.pokemontcg.io',
  'www.serebii.net',
  'balatrowiki.org',
  'static.wikia.nocookie.net',
  'i.redd.it',
  'i.pinimg.com',
  '64.media.tumblr.com',
  'cdna.artstation.com',
  'cdnb.artstation.com',
  'upload.wikimedia.org',
  'produccioncientifica.uca.es',
  'is1-ssl.mzstatic.com',
  'pbs.twimg.com',
]);
const ALLOWED_CONTENT_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);
const MAX_IMAGE_BYTES = 32 * 1024 * 1024;
const MAX_PROXY_CACHE_ENTRIES = 140;
const MAX_PROXY_CACHE_TOTAL_BYTES = 160 * 1024 * 1024;

interface CachedProxyEntry {
  contentType: string;
  body: Buffer;
}

const proxyImageCache = new Map<string, CachedProxyEntry>();
let proxyCacheTotalBytes = 0;
const inFlightProxyFetches = new Map<string, Promise<CachedProxyEntry | { errorStatus: number; errorBody?: string }>>();

function getCachedProxyImage(key: string): CachedProxyEntry | undefined {
  const hit = proxyImageCache.get(key);
  if (!hit) return undefined;
  proxyImageCache.delete(key);
  proxyImageCache.set(key, hit);
  return hit;
}

function setCachedProxyImage(key: string, entry: CachedProxyEntry) {
  if (entry.body.byteLength > 12 * 1024 * 1024) return;
  const existing = proxyImageCache.get(key);
  if (existing) {
    proxyCacheTotalBytes -= existing.body.byteLength;
    proxyImageCache.delete(key);
  }
  proxyImageCache.set(key, entry);
  proxyCacheTotalBytes += entry.body.byteLength;
  while (
    proxyImageCache.size > MAX_PROXY_CACHE_ENTRIES ||
    proxyCacheTotalBytes > MAX_PROXY_CACHE_TOTAL_BYTES
  ) {
    const oldestKey = proxyImageCache.keys().next().value;
    if (!oldestKey) break;
    const evicted = proxyImageCache.get(oldestKey);
    if (evicted) proxyCacheTotalBytes -= evicted.body.byteLength;
    proxyImageCache.delete(oldestKey);
  }
}

function isAllowedImageUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return null;
    if (!ALLOWED_IMAGE_HOSTS.has(parsed.hostname)) return null;
    const normalizedPathname = parsed.pathname.replace(/^\/+/, '/');
    if (parsed.hostname === 'safebooru.org') {
      if (
        !normalizedPathname.startsWith('/images/') &&
        !normalizedPathname.startsWith('/samples/') &&
        !normalizedPathname.startsWith('/thumbnails/')
      ) {
        return null;
      }
    } else if (parsed.hostname === 'media.gametora.com') {
      if (!/^\/umamusume\/supports\/full\/\d+\.png$/i.test(normalizedPathname)) {
        return null;
      }
    } else if (parsed.hostname === 'i.imgur.com') {
      if (!/^\/[a-zA-Z0-9]+\.(png|jpe?g|webp)$/i.test(normalizedPathname)) {
        return null;
      }
    } else if (parsed.hostname === 'textless-art.com') {
      if (!/^\/images\/sets\/textless\/[a-zA-Z0-9._/-]+\.(webp|png|jpe?g)$/i.test(normalizedPathname)) {
        return null;
      }
    } else if (parsed.hostname === 'assets.tcgdex.net') {
      if (!/^\/en\/[a-zA-Z0-9._/-]+\.(png|webp|jpe?g)$/i.test(normalizedPathname)) {
        return null;
      }
    } else if (parsed.hostname === 'images.pokemontcg.io') {
      if (!/^\/[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+\.(png|jpe?g|webp)$/i.test(normalizedPathname)) {
        return null;
      }
    } else if (parsed.hostname === 'www.serebii.net') {
      if (!/^\/card\/[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(normalizedPathname)) {
        return null;
      }
    } else if (parsed.hostname === 'balatrowiki.org') {
      if (!/^\/images\/[a-zA-Z0-9._~()%-]+\.(png|jpe?g|webp)$/i.test(normalizedPathname)) {
        return null;
      }
    } else if (parsed.hostname === 'static.wikia.nocookie.net') {
      if (!/^\/balatrogame\/images\/[a-zA-Z0-9._/-]+\.(png|jpe?g|webp)$/i.test(normalizedPathname)) {
        return null;
      }
    } else if (parsed.hostname === 'i.redd.it') {
      if (!/^\/[a-zA-Z0-9_-]+\.(png|jpe?g|webp)$/i.test(normalizedPathname)) {
        return null;
      }
    } else if (parsed.hostname === 'i.pinimg.com') {
      if (!/^\/(originals|1200x|736x|564x)\/[a-zA-Z0-9/._-]+\.(png|jpe?g|webp)$/i.test(normalizedPathname)) {
        return null;
      }
    } else if (parsed.hostname === '64.media.tumblr.com') {
      if (!/^\/[a-zA-Z0-9/._-]+\.(png|jpe?g|webp)$/i.test(normalizedPathname)) {
        return null;
      }
    } else if (
      parsed.hostname === 'cdna.artstation.com' ||
      parsed.hostname === 'cdnb.artstation.com'
    ) {
      if (!/^\/p\/assets\/images\/images\/[a-zA-Z0-9/._-]+\.(png|jpe?g|webp)$/i.test(normalizedPathname)) {
        return null;
      }
    } else if (parsed.hostname === 'upload.wikimedia.org') {
      if (!/^\/wikipedia\/(?:commons|en)\/[a-zA-Z0-9._/%()-]+\.(?:jpe?g|png|webp)$/i.test(normalizedPathname)) {
        return null;
      }
    } else if (parsed.hostname === 'produccioncientifica.uca.es') {
      if (!/^\/img\/uploaded\/[a-zA-Z0-9._-]+\.(?:jpe?g|png|webp)$/i.test(normalizedPathname)) {
        return null;
      }
    } else if (parsed.hostname === 'is1-ssl.mzstatic.com') {
      if (!/^\/image\/thumb\/[a-zA-Z0-9._/-]+\.(?:jpe?g|png|webp)$/i.test(normalizedPathname)) {
        return null;
      }
    } else if (parsed.hostname === 'pbs.twimg.com') {
      if (!/^\/media\/[a-zA-Z0-9_-]+(?:\.(?:jpe?g|png|webp))?$/i.test(normalizedPathname)) {
        return null;
      }
    }
    if (parsed.username || parsed.password) return null;
    parsed.pathname = normalizedPathname;
    return parsed;
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  app.disable('x-powered-by');

  app.get('/api/image-proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const targetUrl = isAllowedImageUrl(rawUrl);
    if (!targetUrl) {
      res.status(400).json({ error: 'Invalid or disallowed image URL' });
      return;
    }

    const cacheKey = targetUrl.toString();
    const cached = getCachedProxyImage(cacheKey);
    if (cached) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(cached.body);
      return;
    }

    try {
      let pending = inFlightProxyFetches.get(cacheKey);
      if (!pending) {
        pending = (async (): Promise<CachedProxyEntry | { errorStatus: number; errorBody?: string }> => {
          const upstream = await fetch(cacheKey, {
            headers: {
              'User-Agent': 'FolioCardStudio/1.0 (edu-card-app; contact@folio.invalid)',
              Accept: 'image/png,image/jpeg,image/webp,*/*',
            },
            redirect: 'error',
            signal: AbortSignal.timeout(25000),
          });

          if (!upstream.ok) {
            return { errorStatus: upstream.status };
          }

          const rawType = (upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
          if (!ALLOWED_CONTENT_TYPES.has(rawType)) {
            return { errorStatus: 415, errorBody: 'Unsupported media type' };
          }

          const contentLength = Number(upstream.headers.get('content-length') || 0);
          if (contentLength > MAX_IMAGE_BYTES) {
            return { errorStatus: 413, errorBody: 'Image too large' };
          }

          const arrayBuf = await upstream.arrayBuffer();
          if (arrayBuf.byteLength > MAX_IMAGE_BYTES) {
            return { errorStatus: 413, errorBody: 'Image too large' };
          }

          const entry: CachedProxyEntry = {
            contentType: rawType,
            body: Buffer.from(arrayBuf),
          };
          setCachedProxyImage(cacheKey, entry);
          return entry;
        })().finally(() => {
          inFlightProxyFetches.delete(cacheKey);
        });
        inFlightProxyFetches.set(cacheKey, pending);
      }

      const result = await pending;
      if ('errorStatus' in result) {
        if (result.errorBody) {
          res.status(result.errorStatus).json({ error: result.errorBody });
        } else {
          res.status(result.errorStatus).end();
        }
        return;
      }

      res.setHeader('Content-Type', result.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(result.body);
    } catch {
      res.status(502).json({ error: 'Upstream image fetch failed' });
    }
  });

  const ALLOWED_AUDIO_HOSTS = new Set(['lambda.vgmtreasurechest.com']);
  const ALLOWED_AUDIO_TYPES = new Set(['audio/mpeg', 'audio/mp3', 'audio/ogg', 'audio/mp4', 'audio/wav']);
  const MAX_AUDIO_BYTES = 16 * 1024 * 1024;
  let cachedAudioEntry: { key: string; contentType: string; body: Buffer } | null = null;
  let inFlightAudioFetch: Promise<{ contentType: string; body: Buffer } | { errorStatus: number; errorBody?: string }> | null = null;

  app.get('/api/audio-proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    let parsedUrl: URL | null = null;
    try {
      const candidate = new URL(rawUrl);
      if (
        candidate.protocol === 'https:' &&
        ALLOWED_AUDIO_HOSTS.has(candidate.hostname) &&
        candidate.pathname.startsWith('/soundtracks/balatro-2024/') &&
        candidate.pathname.toLowerCase().endsWith('.mp3') &&
        !candidate.username &&
        !candidate.password
      ) {
        parsedUrl = candidate;
      }
    } catch {
      parsedUrl = null;
    }

    if (!parsedUrl) {
      res.status(400).json({ error: 'Invalid or disallowed audio URL' });
      return;
    }

    const cacheKey = parsedUrl.toString();
    if (cachedAudioEntry && cachedAudioEntry.key === cacheKey) {
      res.setHeader('Content-Type', cachedAudioEntry.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(cachedAudioEntry.body);
      return;
    }

    try {
      if (!inFlightAudioFetch) {
        inFlightAudioFetch = (async () => {
          const upstream = await fetch(cacheKey, {
            headers: {
              'User-Agent': 'FolioCardStudio/1.0',
              Accept: 'audio/mpeg,audio/*;q=0.9,*/*;q=0.5',
            },
            redirect: 'error',
            signal: AbortSignal.timeout(45000),
          });
          if (!upstream.ok) {
            return { errorStatus: upstream.status };
          }
          const rawType = (upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
          if (!ALLOWED_AUDIO_TYPES.has(rawType)) {
            return { errorStatus: 415, errorBody: 'Unsupported audio media type' };
          }
          const contentLength = Number(upstream.headers.get('content-length') || 0);
          if (contentLength > MAX_AUDIO_BYTES) {
            return { errorStatus: 413, errorBody: 'Audio file too large' };
          }
          const arrayBuf = await upstream.arrayBuffer();
          if (arrayBuf.byteLength > MAX_AUDIO_BYTES) {
            return { errorStatus: 413, errorBody: 'Audio file too large' };
          }
          const body = Buffer.from(arrayBuf);
          cachedAudioEntry = { key: cacheKey, contentType: rawType, body };
          return { contentType: rawType, body };
        })().finally(() => {
          inFlightAudioFetch = null;
        });
      }

      const result = await inFlightAudioFetch;
      if ('errorStatus' in result) {
        if (result.errorBody) {
          res.status(result.errorStatus).json({ error: result.errorBody });
        } else {
          res.status(result.errorStatus).end();
        }
        return;
      }

      res.setHeader('Content-Type', result.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(result.body);
    } catch {
      res.status(502).json({ error: 'Upstream audio fetch failed' });
    }
  });

  const httpServer = http.createServer(app);
  attachTradeWebSocketServer((handler) => {
    httpServer.on('upgrade', handler);
  });
  attachArenaWebSocketServer((handler) => {
    httpServer.on('upgrade', handler);
  });
  const socialHub = attachSocialWebSocketServer((handler) => {
    httpServer.on('upgrade', handler);
  });
  app.use('/api/dev', createDevAdminRouter({ socialAdmin: socialHub }));

  if (!isProd) {
    const { createServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer },
        ...(hmrDisabled ? { hmr: false } : {}),
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use('/Folio', express.static(distDir, { index: false }));
    app.use(express.static(distDir, { index: false }));
    app.use((_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output missing');
      }
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
