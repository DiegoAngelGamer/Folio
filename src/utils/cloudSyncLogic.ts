import { schnorr } from '@noble/secp256k1';
import {
  deserializeSavePayloadBinary,
  serializeSavePayloadBinary,
  summarizeSavePayload,
  type FullGameSavePayload,
} from './saveCodec';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

// Unambiguous Crockford-like Base32 alphabet (no 0, O, 1, I, L)
const ACCOUNT_KEY_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const ACCOUNT_KEY_GROUPS = 5;
const ACCOUNT_KEY_GROUP_LEN = 4;
const ACCOUNT_KEY_BODY_LEN = ACCOUNT_KEY_GROUPS * ACCOUNT_KEY_GROUP_LEN; // 20 chars = ~100 bits entropy
export const ACCOUNT_KEY_PREFIX = 'FOLIO';

export const CLOUD_VAULT_VERSION = 1;
export const CLOUD_LOCK_VERSION = 1;
export const MAX_VAULT_CHUNK_CHARS = 38_000;
export const SESSION_LEASE_TTL_MS = 45_000;
export const SESSION_HEARTBEAT_MS = 12_000;
export const MAX_CLOUD_CHAT_PER_FRIEND = 40;

export interface CloudSocialBundle {
  socialAuthSecret: string;
  friendsCache: unknown[];
  chatHistory: Record<string, unknown[]>;
  socialExtras: Record<string, unknown> | null;
  friendshipHub: Record<string, unknown> | null;
}

export interface CloudSaveSummary {
  coins: number;
  cardCount: number;
  uniqueCardCount: number;
  packsOpened: number;
  achievementsUnlocked: number;
  expeditionsCompleted: number;
  daglatroRunsPlayed: number;
  daglatroBestScore: number;
  hasActiveDaglatroRun: boolean;
  daglatroRunAnte: number | null;
  balatroUnlocked: boolean;
  tradeDisplayName: string;
  friendsCount: number;
  updatedAt: number;
  deviceLabel: string;
  revision: number;
}

export interface CloudVaultManifest {
  v: number;
  rev: number;
  baseRev: number;
  updatedAt: number;
  contentHash: string;
  sessionId: string;
  chunkCount: number;
  totalChars: number;
  encMeta: string; // AES-GCM encrypted JSON of { deviceLabel, summary }
}

export interface CloudVaultMetaResolved {
  rev: number;
  baseRev: number;
  updatedAt: number;
  contentHash: string;
  sessionId: string;
  chunkCount: number;
  totalChars: number;
  deviceLabel: string;
  summary: CloudSaveSummary;
}

export interface CloudSessionLock {
  v: number;
  seq: number;
  sessionId: string;
  online: boolean;
  updatedAt: number;
  expiresAt: number;
  encDevice: string;
}

export interface CloudSessionLockResolved {
  seq: number;
  sessionId: string;
  online: boolean;
  updatedAt: number;
  expiresAt: number;
  deviceLabel: string;
}

export interface CloudSyncMeta {
  accountKey: string;
  deviceLabel: string;
  autoSync: boolean;
  lastSyncedRev: number;
  lastSyncedHash: string;
  lastSyncedAt: number;
  lastKnownLocalHash: string;
}

export interface EncodedCloudVault {
  contentHash: string;
  chunks: string[];
  totalChars: number;
  encMeta: string;
}

export interface DecodedCloudVault {
  payload: FullGameSavePayload;
  social: CloudSocialBundle;
  contentHash: string;
  summary: CloudSaveSummary;
  savedAt: number;
  deviceLabel: string;
}

export interface CloudDerivedKeys {
  nostrSecretKey: Uint8Array;
  nostrPubkey: string;
  aesKey: CryptoKey;
  signalTopic: string;
}

// ---------- Key Formatting & Validation ----------

export function normalizeAccountKey(raw: string): string {
  const cleaned = String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  let body = cleaned;
  if (body.startsWith('FOLIO')) {
    body = body.slice(5);
  }
  // Map common typo lookalikes safely
  body = body.replace(/O/g, '0').replace(/[IL]/g, '1');
  if (body.length !== ACCOUNT_KEY_BODY_LEN) return '';
  for (let i = 0; i < body.length; i++) {
    if (!ACCOUNT_KEY_ALPHABET.includes(body[i])) return '';
  }
  const groups: string[] = [];
  for (let i = 0; i < ACCOUNT_KEY_GROUPS; i++) {
    groups.push(body.slice(i * ACCOUNT_KEY_GROUP_LEN, (i + 1) * ACCOUNT_KEY_GROUP_LEN));
  }
  return `${ACCOUNT_KEY_PREFIX}-${groups.join('-')}`;
}

export function isValidAccountKey(raw: string): boolean {
  return normalizeAccountKey(raw).length > 0;
}

export function formatAccountKeyInput(raw: string): string {
  const cleaned = String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  const body = (cleaned.startsWith('FOLIO') ? cleaned.slice(5) : cleaned).slice(
    0,
    ACCOUNT_KEY_BODY_LEN
  );
  if (!body) return '';
  const groups: string[] = [];
  for (let i = 0; i < body.length; i += ACCOUNT_KEY_GROUP_LEN) {
    groups.push(body.slice(i, i + ACCOUNT_KEY_GROUP_LEN));
  }
  return `${ACCOUNT_KEY_PREFIX}-${groups.join('-')}`;
}

export function generateAccountKey(): string {
  const bytes = new Uint8Array(ACCOUNT_KEY_BODY_LEN);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let body = '';
  for (let i = 0; i < bytes.length; i++) {
    body += ACCOUNT_KEY_ALPHABET[bytes[i] % ACCOUNT_KEY_ALPHABET.length];
  }
  const groups: string[] = [];
  for (let i = 0; i < ACCOUNT_KEY_GROUPS; i++) {
    groups.push(body.slice(i * ACCOUNT_KEY_GROUP_LEN, (i + 1) * ACCOUNT_KEY_GROUP_LEN));
  }
  return `${ACCOUNT_KEY_PREFIX}-${groups.join('-')}`;
}

export function maskAccountKey(accountKey: string): string {
  const norm = normalizeAccountKey(accountKey);
  if (!norm) return 'FOLIO-••••-••••-••••-••••-••••';
  const parts = norm.split('-');
  return `${parts[0]}-${parts[1]}-••••-••••-••••-${parts[parts.length - 1]}`;
}

export function buildAccountMagicLink(accountKey: string, currentUrl: string): string {
  const norm = normalizeAccountKey(accountKey);
  if (!norm) return '';
  try {
    const url = new URL(currentUrl);
    url.search = '';
    url.hash = `cuenta=${encodeURIComponent(norm)}`;
    return url.toString();
  } catch {
    return `#cuenta=${encodeURIComponent(norm)}`;
  }
}

export function extractAccountKeyFromHash(hash: string): string | null {
  const cleaned = String(hash ?? '').replace(/^#/, '');
  if (!cleaned) return null;
  const params = new URLSearchParams(cleaned);
  const raw = params.get('cuenta');
  if (!raw) return null;
  const norm = normalizeAccountKey(raw);
  return norm || null;
}

// ---------- Encoding Helpers ----------

function toHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...sub);
  }
  const base64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array<ArrayBuffer> {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  if (typeof atob === 'function') {
    const binary = atob(padded);
    const buf = new ArrayBuffer(binary.length);
    const out = new Uint8Array(buf);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  }
  const nodeBuf = Buffer.from(padded, 'base64');
  const buf = new ArrayBuffer(nodeBuf.length);
  const out = new Uint8Array(buf);
  out.set(nodeBuf);
  return out;
}

async function sha256Bytes(input: Uint8Array | string): Promise<Uint8Array<ArrayBuffer>> {
  const data = typeof input === 'string' ? textEncoder.encode(input) : input;
  const buf = new ArrayBuffer(data.byteLength);
  new Uint8Array(buf).set(data);
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return new Uint8Array(digest);
}

export async function sha256Hex(input: Uint8Array | string): Promise<string> {
  return toHex(await sha256Bytes(input));
}

// ---------- Deterministic Key Derivation ----------

export async function deriveCloudKeys(accountKey: string): Promise<CloudDerivedKeys> {
  const norm = normalizeAccountKey(accountKey);
  if (!norm) {
    throw new Error('Clave de cuenta inválida.');
  }
  const nostrSecretKey = await sha256Bytes(`folio-cloud-nostr-v1:${norm}`);
  const nostrPubkey = toHex(schnorr.getPublicKey(nostrSecretKey));
  const aesKeyBytes = await sha256Bytes(`folio-cloud-aes-v1:${norm}`);
  const aesKey = await crypto.subtle.importKey(
    'raw',
    aesKeyBytes,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
  const signalTopic = `folio-vl1-sig-${nostrPubkey.slice(0, 24)}`;
  return { nostrSecretKey, nostrPubkey, aesKey, signalTopic };
}

// ---------- Compression & AES-256-GCM ----------

async function deflateBytes(input: Uint8Array): Promise<{ compressed: boolean; bytes: Uint8Array }> {
  if (typeof CompressionStream === 'undefined') {
    return { compressed: false, bytes: input };
  }
  try {
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    const copy = new ArrayBuffer(input.byteLength);
    new Uint8Array(copy).set(input);
    void writer.write(new Uint8Array(copy));
    void writer.close();
    const resp = new Response(cs.readable);
    const out = new Uint8Array(await resp.arrayBuffer());
    if (out.byteLength >= input.byteLength) {
      return { compressed: false, bytes: input };
    }
    return { compressed: true, bytes: out };
  } catch {
    return { compressed: false, bytes: input };
  }
}

async function inflateBytes(compressed: boolean, input: Uint8Array): Promise<Uint8Array> {
  if (!compressed) return input;
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Este navegador no soporta descompresión deflate.');
  }
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  const copy = new ArrayBuffer(input.byteLength);
  new Uint8Array(copy).set(input);
  void writer.write(new Uint8Array(copy));
  void writer.close();
  const resp = new Response(ds.readable);
  return new Uint8Array(await resp.arrayBuffer());
}

export async function encryptCloudBytes(plainBytes: Uint8Array, aesKey: CryptoKey): Promise<string> {
  const iv = new Uint8Array(new ArrayBuffer(12));
  crypto.getRandomValues(iv);
  const copy = new ArrayBuffer(plainBytes.byteLength);
  new Uint8Array(copy).set(plainBytes);
  const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, copy);
  const cipherBytes = new Uint8Array(cipherBuf);
  const packed = new Uint8Array(12 + cipherBytes.byteLength);
  packed.set(iv, 0);
  packed.set(cipherBytes, 12);
  return bytesToBase64Url(packed);
}

export async function decryptCloudBytes(encoded: string, aesKey: CryptoKey): Promise<Uint8Array> {
  const packed = base64UrlToBytes(encoded);
  if (packed.byteLength < 13) {
    throw new Error('Datos cifrados en la nube incompletos o dañados.');
  }
  const ivBuf = new ArrayBuffer(12);
  const iv = new Uint8Array(ivBuf);
  iv.set(packed.subarray(0, 12));
  const dataBuf = new ArrayBuffer(packed.byteLength - 12);
  new Uint8Array(dataBuf).set(packed.subarray(12));
  const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, aesKey, dataBuf);
  return new Uint8Array(plainBuf);
}

export async function encryptCloudJson(value: unknown, aesKey: CryptoKey): Promise<string> {
  return encryptCloudBytes(textEncoder.encode(JSON.stringify(value)), aesKey);
}

export async function decryptCloudJson<T>(encoded: string, aesKey: CryptoKey): Promise<T> {
  const plain = await decryptCloudBytes(encoded, aesKey);
  return JSON.parse(textDecoder.decode(plain)) as T;
}

// ---------- Chunking ----------

export function splitIntoChunks(
  encoded: string,
  maxChunkChars: number = MAX_VAULT_CHUNK_CHARS
): string[] {
  if (!encoded) return [''];
  const out: string[] = [];
  for (let i = 0; i < encoded.length; i += maxChunkChars) {
    out.push(encoded.slice(i, i + maxChunkChars));
  }
  return out;
}

export function reassembleChunks(
  chunks: Map<number, string>,
  expectedCount: number,
  expectedTotalChars: number
): string | null {
  if (expectedCount <= 0 || expectedCount > 256) return null;
  const parts: string[] = [];
  let total = 0;
  for (let i = 0; i < expectedCount; i++) {
    const part = chunks.get(i);
    if (typeof part !== 'string') return null;
    parts.push(part);
    total += part.length;
  }
  if (total !== expectedTotalChars) return null;
  return parts.join('');
}

// ---------- Summary & Hashing ----------

export function sanitizeCloudSocialBundle(raw: Partial<CloudSocialBundle> | null | undefined): CloudSocialBundle {
  const friendsCache = Array.isArray(raw?.friendsCache) ? raw.friendsCache.slice(0, 200) : [];
  const chatHistory: Record<string, unknown[]> = {};
  if (raw?.chatHistory && typeof raw.chatHistory === 'object' && !Array.isArray(raw.chatHistory)) {
    for (const [k, list] of Object.entries(raw.chatHistory)) {
      if (Array.isArray(list)) {
        chatHistory[k] = list.slice(-MAX_CLOUD_CHAT_PER_FRIEND);
      }
    }
  }
  return {
    socialAuthSecret:
      typeof raw?.socialAuthSecret === 'string' && raw.socialAuthSecret.length >= 16
        ? raw.socialAuthSecret
        : '',
    friendsCache,
    chatHistory,
    socialExtras:
      raw?.socialExtras && typeof raw.socialExtras === 'object' && !Array.isArray(raw.socialExtras)
        ? raw.socialExtras
        : null,
    friendshipHub:
      raw?.friendshipHub && typeof raw.friendshipHub === 'object' && !Array.isArray(raw.friendshipHub)
        ? raw.friendshipHub
        : null,
  };
}

export function buildCloudSaveSummary(
  payload: FullGameSavePayload,
  social: CloudSocialBundle,
  meta: { updatedAt: number; deviceLabel: string; revision: number }
): CloudSaveSummary {
  const base = summarizeSavePayload(payload);
  const uniqueCardCount = new Set(payload.collector.cards.map((c) => c.cardId)).size;
  return {
    coins: base.coins,
    cardCount: base.cardCount,
    uniqueCardCount,
    packsOpened: base.packsOpened,
    achievementsUnlocked: base.achievementsUnlocked,
    expeditionsCompleted: base.expeditionsCompleted,
    daglatroRunsPlayed: base.daglatroRunsPlayed,
    daglatroBestScore: base.daglatroBestScore,
    hasActiveDaglatroRun: base.hasActiveDaglatroRun,
    daglatroRunAnte: base.daglatroRunAnte,
    balatroUnlocked: base.balatroUnlocked,
    tradeDisplayName: base.tradeDisplayName,
    friendsCount: social.friendsCache.length,
    updatedAt: meta.updatedAt,
    deviceLabel: meta.deviceLabel,
    revision: meta.revision,
  };
}

/**
 * Computes a deterministic SHA-256 fingerprint of gameplay + social identity data
 * (excluding volatile timestamps like lastSyncedAt) so conflict detection is accurate.
 */
export async function computeLocalContentHash(
  payload: FullGameSavePayload,
  social: CloudSocialBundle
): Promise<string> {
  const binary = serializeSavePayloadBinary(payload);
  const cleanSocial = sanitizeCloudSocialBundle(social);
  const socialBytes = textEncoder.encode(
    JSON.stringify({
      s: cleanSocial.socialAuthSecret,
      f: cleanSocial.friendsCache.map((item) => {
        const rec = item as { playerId?: string };
        return rec?.playerId ?? '';
      }).sort(),
      h: cleanSocial.friendshipHub,
      e: cleanSocial.socialExtras,
    })
  );
  const combined = new Uint8Array(binary.byteLength + socialBytes.byteLength);
  combined.set(binary, 0);
  combined.set(socialBytes, binary.byteLength);
  return sha256Hex(combined);
}

// ---------- Vault Encode / Decode ----------

interface RawVaultWire {
  v: number;
  bin: string;
  social: CloudSocialBundle;
  summary: CloudSaveSummary;
  savedAt: number;
  deviceLabel: string;
  contentHash: string;
}

export async function encodeCloudVault(
  payload: FullGameSavePayload,
  social: CloudSocialBundle,
  meta: { deviceLabel: string; revision: number; updatedAt?: number },
  aesKey: CryptoKey
): Promise<EncodedCloudVault> {
  const updatedAt = meta.updatedAt ?? Date.now();
  const cleanSocial = sanitizeCloudSocialBundle(social);
  const binary = serializeSavePayloadBinary(payload);
  const contentHash = await computeLocalContentHash(payload, cleanSocial);
  const summary = buildCloudSaveSummary(payload, cleanSocial, {
    updatedAt,
    deviceLabel: meta.deviceLabel,
    revision: meta.revision,
  });

  const wire: RawVaultWire = {
    v: CLOUD_VAULT_VERSION,
    bin: bytesToBase64Url(binary),
    social: cleanSocial,
    summary,
    savedAt: updatedAt,
    deviceLabel: meta.deviceLabel,
    contentHash,
  };

  const jsonBytes = textEncoder.encode(JSON.stringify(wire));
  const { compressed, bytes } = await deflateBytes(jsonBytes);
  const tagged = new Uint8Array(1 + bytes.byteLength);
  tagged[0] = compressed ? 1 : 0;
  tagged.set(bytes, 1);

  const encrypted = await encryptCloudBytes(tagged, aesKey);
  const chunks = splitIntoChunks(encrypted, MAX_VAULT_CHUNK_CHARS);
  const encMeta = await encryptCloudJson(
    { deviceLabel: meta.deviceLabel, summary },
    aesKey
  );

  return {
    contentHash,
    chunks,
    totalChars: encrypted.length,
    encMeta,
  };
}

export async function decodeCloudVault(
  chunks: Map<number, string>,
  expectedCount: number,
  expectedTotalChars: number,
  aesKey: CryptoKey
): Promise<DecodedCloudVault> {
  const encoded = reassembleChunks(chunks, expectedCount, expectedTotalChars);
  if (!encoded) {
    throw new Error('Faltan fragmentos del guardado en la nube. Intenta sincronizar de nuevo.');
  }
  const tagged = await decryptCloudBytes(encoded, aesKey);
  if (tagged.byteLength < 2) {
    throw new Error('Guardado en la nube vacío o corrupto.');
  }
  const isCompressed = tagged[0] === 1;
  const plainBytes = await inflateBytes(isCompressed, tagged.subarray(1));
  const wire = JSON.parse(textDecoder.decode(plainBytes)) as RawVaultWire;
  if (!wire || typeof wire.bin !== 'string') {
    throw new Error('Formato de guardado en la nube no compatible.');
  }
  const binary = base64UrlToBytes(wire.bin);
  const payload = deserializeSavePayloadBinary(binary);
  const social = sanitizeCloudSocialBundle(wire.social);
  const contentHash =
    typeof wire.contentHash === 'string' && wire.contentHash.length === 64
      ? wire.contentHash
      : await computeLocalContentHash(payload, social);
  const summary =
    wire.summary ??
    buildCloudSaveSummary(payload, social, {
      updatedAt: wire.savedAt || Date.now(),
      deviceLabel: wire.deviceLabel || 'Otro dispositivo',
      revision: 1,
    });
  return {
    payload,
    social,
    contentHash,
    summary,
    savedAt: wire.savedAt || Date.now(),
    deviceLabel: wire.deviceLabel || 'Otro dispositivo',
  };
}

// ---------- Session Lock & Conflict Resolution ----------

export type LockEvaluation = 'free' | 'mine' | 'other_active';

export function evaluateSessionLock(
  remoteLock: CloudSessionLockResolved | null,
  localSessionId: string,
  nowMs: number = Date.now()
): LockEvaluation {
  if (!remoteLock) return 'free';
  if (remoteLock.sessionId === localSessionId) return 'mine';
  if (!remoteLock.online) return 'free';
  if (remoteLock.expiresAt <= nowMs) return 'free';
  return 'other_active';
}

export type SyncDecision =
  | 'no_remote'
  | 'in_sync'
  | 'local_newer'
  | 'remote_newer'
  | 'conflict';

export function evaluateSyncDecision(args: {
  localBaseRev: number;
  localContentHash: string;
  localLastSyncedHash: string;
  remoteMeta: CloudVaultMetaResolved | null;
}): SyncDecision {
  const { localBaseRev, localContentHash, localLastSyncedHash, remoteMeta } = args;
  if (!remoteMeta) return 'no_remote';
  if (remoteMeta.contentHash === localContentHash) return 'in_sync';

  // Fresh login or unlinked local state with a cloud copy: always ask the user to pick!
  if (localBaseRev <= 0) {
    return 'conflict';
  }

  const localDirty = localLastSyncedHash !== '' && localContentHash !== localLastSyncedHash;

  if (remoteMeta.rev === localBaseRev) {
    return localDirty ? 'local_newer' : 'in_sync';
  }

  if (remoteMeta.rev > localBaseRev) {
    return localDirty ? 'conflict' : 'remote_newer';
  }

  // Fallback if remote rev is unexpectedly lower than localBaseRev (relay staleness/divergence)
  return 'conflict';
}

export function detectDefaultDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Dispositivo';
  const ua = navigator.userAgent || '';
  let os = 'Equipo';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'Mac';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Navegador';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) browser = 'Opera';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua)) browser = 'Safari';

  return `${browser} · ${os}`;
}

export function createClientSessionId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `ses_${Date.now().toString(36)}_${rand}`;
}

export function formatRelativeTimeEs(timestampMs: number, nowMs: number = Date.now()): string {
  if (!timestampMs || !Number.isFinite(timestampMs)) return 'sin datos';
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 10) return 'hace un momento';
  if (diffSec < 60) return `hace ${diffSec} s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `hace ${diffMin} min`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `hace ${diffHr} h`;
  const diffDay = Math.floor(diffHr / 24);
  return `hace ${diffDay} d`;
}

export function formatExactDateEs(timestampMs: number): string {
  if (!timestampMs || !Number.isFinite(timestampMs)) return '—';
  try {
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestampMs));
  } catch {
    return new Date(timestampMs).toLocaleString();
  }
}
