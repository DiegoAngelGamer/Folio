import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response, type Router } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { FinishId } from '../src/types/cards';
import { isValidFriendCode, normalizeFriendCode } from '../src/utils/socialLogic';
import type { SocialAdminApi } from './socialHub';

interface CachedCatalogMaps {
  cardMap: Record<string, { id: string }>;
  finishMap: Record<string, unknown>;
}

let cachedCatalogMapsPromise: Promise<CachedCatalogMaps> | null = null;

function loadCatalogMaps(): Promise<CachedCatalogMaps> {
  if (!cachedCatalogMapsPromise) {
    cachedCatalogMapsPromise = Promise.all([
      import('../src/data/catalog'),
      import('../src/data/finishes'),
    ])
      .then(([catalogMod, finishesMod]) => ({
        cardMap: catalogMod.CARD_MAP,
        finishMap: finishesMod.FINISH_MAP,
      }))
      .catch((err) => {
        cachedCatalogMapsPromise = null;
        throw err;
      });
  }
  return cachedCatalogMapsPromise;
}

export type DevScope = 'delete' | 'selector';
export type DevKeySource = 'env' | 'claimed' | 'unset';

interface ScryptSecretRecord {
  salt: string;
  hash: string;
  claimedAt: number;
}

interface PersistedDevSecrets {
  version: 1;
  delete?: ScryptSecretRecord;
  selector?: ScryptSecretRecord;
}

interface SessionEntry {
  scope: DevScope;
  expiresAt: number;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

export interface DevAdminRouterOptions {
  socialAdmin: SocialAdminApi;
  secretsPath?: string;
  env?: NodeJS.ProcessEnv;
  sessionTtlMs?: number;
  maxAuthAttempts?: number;
  rateWindowMs?: number;
  maxGrantsPerRequest?: number;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_SECRETS_PATH = path.resolve(__dirname, '..', '.folio-dev-secrets.json');

const DEFAULT_SESSION_TTL_MS = 30 * 60 * 1000; // 30 minutes
const DEFAULT_MAX_AUTH_ATTEMPTS = 8;
const DEFAULT_RATE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const DEFAULT_MAX_GRANTS_PER_REQUEST = 10;
const MIN_PASSCODE_LENGTH = 8;
const MAX_PASSCODE_LENGTH = 128;
const MAX_ACTIVE_SESSIONS = 256;
const MAX_RATE_BUCKETS = 1024;
const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_OPTIONS: crypto.ScryptOptions = { N: 16384, r: 8, p: 1 };

const ENV_VAR_BY_SCOPE: Record<DevScope, string> = {
  delete: 'FOLIO_DEV_DELETE_KEY',
  selector: 'FOLIO_DEV_SELECTOR_KEY',
};

function isDevScope(value: unknown): value is DevScope {
  return value === 'delete' || value === 'selector';
}

function hashPasscodeWithScrypt(passcode: string, saltHex: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = Buffer.from(saltHex, 'hex');
    crypto.scrypt(passcode, salt, SCRYPT_KEY_LENGTH, SCRYPT_OPTIONS, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(derivedKey.toString('hex'));
    });
  });
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    // Compare against self to keep branch work consistent before failing
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function timingSafeDigestEqual(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function isValidScryptRecord(raw: unknown): raw is ScryptSecretRecord {
  if (!raw || typeof raw !== 'object') return false;
  const rec = raw as Partial<ScryptSecretRecord>;
  return (
    typeof rec.salt === 'string' &&
    /^[a-f0-9]{32}$/.test(rec.salt) &&
    typeof rec.hash === 'string' &&
    /^[a-f0-9]{128}$/.test(rec.hash) &&
    typeof rec.claimedAt === 'number' &&
    Number.isFinite(rec.claimedAt)
  );
}

function readPersistedSecrets(secretsPath: string): PersistedDevSecrets {
  try {
    if (!fs.existsSync(secretsPath)) {
      return { version: 1 };
    }
    const raw = fs.readFileSync(secretsPath, 'utf8');
    if (!raw || raw.length > 16384) return { version: 1 };
    const parsed = JSON.parse(raw) as Partial<PersistedDevSecrets> | null;
    if (!parsed || typeof parsed !== 'object') return { version: 1 };
    const out: PersistedDevSecrets = { version: 1 };
    if (isValidScryptRecord(parsed.delete)) out.delete = parsed.delete;
    if (isValidScryptRecord(parsed.selector)) out.selector = parsed.selector;
    return out;
  } catch {
    return { version: 1 };
  }
}

function writePersistedSecretsAtomic(secretsPath: string, data: PersistedDevSecrets): void {
  const dir = path.dirname(secretsPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${secretsPath}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, secretsPath);
  try {
    fs.chmodSync(secretsPath, 0o600);
  } catch {
    // Best-effort permission hardening
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== 'string') return null;
  const match = header.match(/^Bearer\s+([a-f0-9]{64})$/i);
  return match ? match[1].toLowerCase() : null;
}

function getClientKey(req: Request): string {
  return req.socket?.remoteAddress || req.ip || 'unknown';
}

function getAllowedHostsForRequest(req: Request, env: NodeJS.ProcessEnv): Set<string> {
  const allowed = new Set<string>();
  const addHost = (raw: string | undefined) => {
    if (!raw) return;
    const trimmed = raw.trim().toLowerCase();
    if (trimmed) allowed.add(trimmed);
  };

  if (typeof req.headers.host === 'string') {
    addHost(req.headers.host);
  }
  const forwardedHost = req.headers['x-forwarded-host'];
  if (typeof forwardedHost === 'string') {
    addHost(forwardedHost.split(',')[0]);
  } else if (Array.isArray(forwardedHost) && typeof forwardedHost[0] === 'string') {
    addHost(forwardedHost[0].split(',')[0]);
  }
  if (typeof env.APP_URL === 'string' && env.APP_URL.trim()) {
    try {
      addHost(new URL(env.APP_URL.trim()).host);
    } catch {
      // Ignore malformed APP_URL placeholder
    }
  }
  if (typeof env.NG_ALLOWED_HOSTS === 'string' && env.NG_ALLOWED_HOSTS.trim()) {
    for (const part of env.NG_ALLOWED_HOSTS.split(',')) {
      addHost(part);
    }
  }
  return allowed;
}

function isSameOriginIfPresent(req: Request, env: NodeJS.ProcessEnv): boolean {
  const originHeader = req.headers.origin;
  if (!originHeader || typeof originHeader !== 'string') return true;
  const allowedHosts = getAllowedHostsForRequest(req, env);
  if (allowedHosts.size === 0) return false;
  try {
    const parsedOrigin = new URL(originHeader);
    if (parsedOrigin.protocol !== 'https:' && parsedOrigin.protocol !== 'http:') {
      return false;
    }
    return allowedHosts.has(parsedOrigin.host.toLowerCase());
  } catch {
    return false;
  }
}

export function createDevAdminRouter(options: DevAdminRouterOptions): Router {
  const router = express.Router();
  const socialAdmin = options.socialAdmin;
  const secretsPath = path.resolve(options.secretsPath ?? DEFAULT_SECRETS_PATH);
  const env = options.env ?? process.env;
  const sessionTtlMs = options.sessionTtlMs ?? DEFAULT_SESSION_TTL_MS;
  const maxAuthAttempts = options.maxAuthAttempts ?? DEFAULT_MAX_AUTH_ATTEMPTS;
  const rateWindowMs = options.rateWindowMs ?? DEFAULT_RATE_WINDOW_MS;
  const maxGrantsPerRequest = options.maxGrantsPerRequest ?? DEFAULT_MAX_GRANTS_PER_REQUEST;

  const sessions = new Map<string, SessionEntry>();
  const rateBuckets = new Map<string, RateBucket>();
  const setupInFlight = new Set<DevScope>();

  let persistedCache: PersistedDevSecrets = readPersistedSecrets(secretsPath);

  const getEnvKey = (scope: DevScope): string => {
    const raw = env[ENV_VAR_BY_SCOPE[scope]];
    return typeof raw === 'string' ? raw.trim() : '';
  };

  const getScopeSource = (scope: DevScope): DevKeySource => {
    if (getEnvKey(scope).length > 0) return 'env';
    if (persistedCache[scope]) return 'claimed';
    return 'unset';
  };

  const pruneSessions = (now: number) => {
    for (const [token, entry] of sessions.entries()) {
      if (now >= entry.expiresAt) {
        sessions.delete(token);
      }
    }
    if (sessions.size > MAX_ACTIVE_SESSIONS) {
      const oldest = Array.from(sessions.entries()).sort((a, b) => a[1].expiresAt - b[1].expiresAt);
      while (sessions.size > MAX_ACTIVE_SESSIONS && oldest.length > 0) {
        const next = oldest.shift();
        if (next) sessions.delete(next[0]);
      }
    }
  };

  const checkRateLimit = (req: Request, scope: DevScope): { allowed: boolean; retryAfterSec: number } => {
    const now = Date.now();
    if (rateBuckets.size > MAX_RATE_BUCKETS) {
      for (const [key, bucket] of rateBuckets.entries()) {
        if (now >= bucket.resetAt) rateBuckets.delete(key);
      }
    }
    const bucketKey = `${getClientKey(req)}::${scope}`;
    const existing = rateBuckets.get(bucketKey);
    if (!existing || now >= existing.resetAt) {
      rateBuckets.set(bucketKey, { count: 1, resetAt: now + rateWindowMs });
      return { allowed: true, retryAfterSec: 0 };
    }
    if (existing.count >= maxAuthAttempts) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      return { allowed: false, retryAfterSec };
    }
    existing.count += 1;
    return { allowed: true, retryAfterSec: 0 };
  };

  const clearRateLimit = (req: Request, scope: DevScope) => {
    rateBuckets.delete(`${getClientKey(req)}::${scope}`);
  };

  const issueToken = (scope: DevScope): { token: string; expiresAt: number } => {
    const now = Date.now();
    pruneSessions(now);
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = now + sessionTtlMs;
    sessions.set(token, { scope, expiresAt });
    return { token, expiresAt };
  };

  const verifyScopePasscode = async (scope: DevScope, candidate: string): Promise<boolean> => {
    const envKey = getEnvKey(scope);
    if (envKey.length > 0) {
      // Env key always takes precedence over any claimed fallback credential
      return timingSafeDigestEqual(candidate, envKey);
    }
    const rec = persistedCache[scope];
    if (!rec) return false;
    try {
      const derived = await hashPasscodeWithScrypt(candidate, rec.salt);
      return timingSafeStringEqual(derived, rec.hash);
    } catch {
      return false;
    }
  };

  const requireScope = (scope: DevScope) => (req: Request, res: Response, next: NextFunction) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ ok: false, error: 'Autenticación requerida.' });
      return;
    }
    const now = Date.now();
    const session = sessions.get(token);
    if (!session || now >= session.expiresAt) {
      if (session) sessions.delete(token);
      res.status(401).json({ ok: false, error: 'Sesión expirada o inválida.' });
      return;
    }
    if (session.scope !== scope) {
      res.status(403).json({ ok: false, error: 'Esta clave no tiene permiso para esa herramienta.' });
      return;
    }
    next();
  };

  // Security headers on every /api/dev response (no caching, no wildcard CORS)
  router.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');

    if (req.method !== 'GET' && req.method !== 'HEAD' && !isSameOriginIfPresent(req, env)) {
      res.status(403).json({ ok: false, error: 'Origen no permitido.' });
      return;
    }
    next();
  });

  router.use(express.json({ limit: '16kb' }));

  // Handle malformed JSON bodies cleanly without leaking stack traces
  router.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
      res.status(400).json({ ok: false, error: 'Cuerpo JSON inválido.' });
      return;
    }
    next(err);
  });

  router.get('/status', (_req, res) => {
    const deleteSource = getScopeSource('delete');
    const selectorSource = getScopeSource('selector');
    const stats = socialAdmin.getStoreStats();
    res.json({
      ok: true,
      delete: { configured: deleteSource !== 'unset', source: deleteSource },
      selector: { configured: selectorSource !== 'unset', source: selectorSource },
      stats,
    });
  });

  router.post('/setup', async (req, res) => {
    const scope = req.body?.scope;
    const rawKey = typeof req.body?.key === 'string' ? req.body.key : '';
    if (!isDevScope(scope)) {
      res.status(400).json({ ok: false, error: 'Ámbito inválido.' });
      return;
    }

    const rate = checkRateLimit(req, scope);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({
        ok: false,
        error: `Demasiados intentos. Espera ${rate.retryAfterSec}s antes de reintentar.`,
      });
      return;
    }

    // Re-read disk in case another process already claimed the key
    if (getEnvKey(scope).length === 0 && !persistedCache[scope]) {
      persistedCache = readPersistedSecrets(secretsPath);
    }

    if (getScopeSource(scope) !== 'unset') {
      res.status(409).json({
        ok: false,
        error: 'Esta clave ya está configurada en el servidor.',
      });
      return;
    }

    const key = rawKey.trim();
    if (key.length < MIN_PASSCODE_LENGTH || key.length > MAX_PASSCODE_LENGTH) {
      res.status(400).json({
        ok: false,
        error: `La clave debe tener entre ${MIN_PASSCODE_LENGTH} y ${MAX_PASSCODE_LENGTH} caracteres.`,
      });
      return;
    }

    if (setupInFlight.has(scope)) {
      res.status(409).json({
        ok: false,
        error: 'Configuración ya en curso. Espera un instante.',
      });
      return;
    }

    setupInFlight.add(scope);
    try {
      const salt = crypto.randomBytes(16).toString('hex');
      const hash = await hashPasscodeWithScrypt(key, salt);
      if (getScopeSource(scope) !== 'unset') {
        res.status(409).json({
          ok: false,
          error: 'Esta clave ya está configurada en el servidor.',
        });
        return;
      }
      const nextStore: PersistedDevSecrets = {
        ...persistedCache,
        version: 1,
        [scope]: {
          salt,
          hash,
          claimedAt: Date.now(),
        },
      };
      writePersistedSecretsAtomic(secretsPath, nextStore);
      persistedCache = nextStore;
      clearRateLimit(req, scope);

      const issued = issueToken(scope);
      res.status(201).json({
        ok: true,
        scope,
        source: 'claimed',
        token: issued.token,
        expiresAt: issued.expiresAt,
      });
    } catch {
      res.status(500).json({ ok: false, error: 'No se pudo guardar la clave en el servidor.' });
    } finally {
      setupInFlight.delete(scope);
    }
  });

  router.post('/unlock', async (req, res) => {
    const scope = req.body?.scope;
    const rawKey = typeof req.body?.key === 'string' ? req.body.key : '';
    if (!isDevScope(scope)) {
      res.status(400).json({ ok: false, error: 'Ámbito inválido.' });
      return;
    }

    const rate = checkRateLimit(req, scope);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({
        ok: false,
        error: `Demasiados intentos. Espera ${rate.retryAfterSec}s antes de reintentar.`,
      });
      return;
    }

    const source = getScopeSource(scope);
    if (source === 'unset') {
      res.status(409).json({
        ok: false,
        error: 'Esta clave todavía no está configurada en el servidor.',
      });
      return;
    }

    const key = rawKey.trim();
    if (!key || key.length > MAX_PASSCODE_LENGTH) {
      res.status(401).json({ ok: false, error: 'Clave incorrecta.' });
      return;
    }

    const valid = await verifyScopePasscode(scope, key);
    if (!valid) {
      res.status(401).json({ ok: false, error: 'Clave incorrecta.' });
      return;
    }

    clearRateLimit(req, scope);
    const issued = issueToken(scope);
    res.json({
      ok: true,
      scope,
      source,
      token: issued.token,
      expiresAt: issued.expiresAt,
    });
  });

  router.post('/lock', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      sessions.delete(token);
    }
    res.json({ ok: true });
  });

  router.get('/accounts', requireScope('delete'), (_req, res) => {
    res.json({
      ok: true,
      accounts: socialAdmin.listAccounts(),
      stats: socialAdmin.getStoreStats(),
    });
  });

  router.delete('/accounts/:playerId', requireScope('delete'), (req, res) => {
    const rawId = typeof req.params.playerId === 'string' ? req.params.playerId : '';
    const playerId = normalizeFriendCode(rawId);
    if (!playerId || !isValidFriendCode(playerId)) {
      res.status(400).json({ ok: false, error: 'Identificador de cuenta inválido.' });
      return;
    }
    const result = socialAdmin.deleteAccount(playerId);
    if (!result.deleted) {
      res.status(404).json({ ok: false, error: 'Cuenta no encontrada en el servidor.' });
      return;
    }
    res.json({
      ok: true,
      ...result,
      stats: socialAdmin.getStoreStats(),
    });
  });

  router.post('/selector/verify', requireScope('selector'), (req, res) => {
    const token = extractBearerToken(req);
    const session = token ? sessions.get(token) : undefined;
    res.json({
      ok: true,
      expiresAt: session?.expiresAt ?? Date.now(),
    });
  });

  router.post('/selector/authorize-grant', requireScope('selector'), async (req, res) => {
    const cardId = typeof req.body?.cardId === 'string' ? req.body.cardId.trim() : '';
    const finishIdRaw = typeof req.body?.finishId === 'string' ? req.body.finishId.trim() : '';
    const countRaw = Number(req.body?.count);

    if (!cardId || cardId.length > 120 || !finishIdRaw || finishIdRaw.length > 64) {
      res.status(400).json({ ok: false, error: 'Carta o acabado no válido.' });
      return;
    }

    let maps: CachedCatalogMaps;
    try {
      maps = await loadCatalogMaps();
    } catch {
      res.status(500).json({ ok: false, error: 'No se pudo cargar el catálogo en el servidor.' });
      return;
    }

    const card = maps.cardMap[cardId];
    if (!card) {
      res.status(400).json({ ok: false, error: 'Carta desconocida o no válida.' });
      return;
    }

    if (!Object.prototype.hasOwnProperty.call(maps.finishMap, finishIdRaw)) {
      res.status(400).json({ ok: false, error: 'Acabado/rareza no válido.' });
      return;
    }
    const finishId = finishIdRaw as FinishId;

    const count = Number.isInteger(countRaw)
      ? Math.max(1, Math.min(maxGrantsPerRequest, countRaw))
      : 1;

    res.json({
      ok: true,
      grant: {
        cardId: card.id,
        finishId,
        count,
      },
    });
  });

  return router;
}
