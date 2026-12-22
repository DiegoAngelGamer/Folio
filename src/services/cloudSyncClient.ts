import { schnorr } from '@noble/secp256k1';
import { VERIFIED_SOCIAL_NOSTR_RELAYS } from './nostrSocialClient';
import {
  CLOUD_LOCK_VERSION,
  CLOUD_VAULT_VERSION,
  decryptCloudJson,
  deriveCloudKeys,
  encryptCloudJson,
  SESSION_LEASE_TTL_MS,
  type CloudDerivedKeys,
  type CloudSaveSummary,
  type CloudSessionLock,
  type CloudSessionLockResolved,
  type CloudVaultManifest,
  type CloudVaultMetaResolved,
  type DecodedCloudVault,
  type EncodedCloudVault,
  decodeCloudVault,
} from '../utils/cloudSyncLogic';

const KIND_REPLACEABLE = 30078;
const KIND_EPHEMERAL_SIGNAL = 27777;
const D_TAG_META = 'folio-vc1-meta';
const D_TAG_LOCK = 'folio-vl1-lock';
const D_TAG_CHUNK_PREFIX = 'folio-vc1-c';

const FETCH_TIMEOUT_MS = 3_800;
const CHUNK_TIMEOUT_MS = 6_500;
const HEX64_RE = /^[a-f0-9]{64}$/;
const HEX128_RE = /^[a-f0-9]{128}$/;

const textEncoder = new TextEncoder();

interface NostrEvent {
  id: string;
  pubkey: string;
  created_at: number;
  kind: number;
  tags: string[][];
  content: string;
  sig: string;
}

interface RelayEntry {
  url: string;
  ws: WebSocket | null;
  connected: boolean;
}

export type CloudSignalMessage =
  | {
      type: 'session_hello' | 'session_heartbeat' | 'session_takeover' | 'session_release';
      sessionId: string;
      seq: number;
      encDevice: string;
      updatedAt: number;
      expiresAt: number;
    }
  | {
      type: 'cloud_updated';
      sessionId: string;
      rev: number;
      contentHash: string;
      updatedAt: number;
    };

export interface CloudSyncClientCallbacks {
  onRelayConnectedChange?: (connectedCount: number) => void;
  onRemoteLockSignal?: (lock: CloudSessionLockResolved, signalType: 'hello' | 'heartbeat' | 'takeover' | 'release') => void;
  onRemoteCloudUpdated?: (event: { sessionId: string; rev: number; contentHash: string; updatedAt: number }) => void;
}

function toHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function fromHex(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function nowSec(): number {
  return Math.floor(Date.now() / 1000);
}

function getTagValue(tags: string[][], key: string): string | null {
  for (const tag of tags) {
    if (Array.isArray(tag) && tag[0] === key && typeof tag[1] === 'string') {
      return tag[1];
    }
  }
  return null;
}

function hasValidEventShape(raw: unknown): raw is NostrEvent {
  if (!raw || typeof raw !== 'object') return false;
  const e = raw as Record<string, unknown>;
  if (typeof e.id !== 'string' || !HEX64_RE.test(e.id)) return false;
  if (typeof e.pubkey !== 'string' || !HEX64_RE.test(e.pubkey)) return false;
  if (typeof e.sig !== 'string' || !HEX128_RE.test(e.sig)) return false;
  if (typeof e.kind !== 'number' || !Number.isInteger(e.kind)) return false;
  if (typeof e.created_at !== 'number' || !Number.isFinite(e.created_at)) return false;
  if (typeof e.content !== 'string' || e.content.length > 110_000) return false;
  if (!Array.isArray(e.tags)) return false;
  return true;
}

async function computeEventIdHex(evt: {
  pubkey: string;
  created_at: number;
  kind: number;
  tags: string[][];
  content: string;
}): Promise<string> {
  const serialized = JSON.stringify([0, evt.pubkey, evt.created_at, evt.kind, evt.tags, evt.content]);
  const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(serialized));
  return toHex(new Uint8Array(digest));
}

async function verifyEvent(evt: NostrEvent, expectedPubkey: string): Promise<boolean> {
  if (evt.pubkey !== expectedPubkey) return false;
  try {
    const id = await computeEventIdHex(evt);
    if (id !== evt.id) return false;
    return await schnorr.verifyAsync(fromHex(evt.sig), fromHex(evt.id), fromHex(evt.pubkey));
  } catch {
    return false;
  }
}

export class CloudSyncClient {
  private readonly callbacks: CloudSyncClientCallbacks;
  private readonly relayUrls: readonly string[];
  private readonly relays: RelayEntry[] = [];
  private readonly seenEvents = new Set<string>();
  private readonly pendingSubs = new Map<
    string,
    {
      onEvent: (evt: NostrEvent) => void;
      onEose: () => void;
    }
  >();

  private keys: CloudDerivedKeys | null = null;
  private disposed = false;
  private subSeq = 0;
  private signalSubId = '';
  private readyPromise: Promise<number> | null = null;
  private broadcastChannel: BroadcastChannel | null = null;
  private sessionId = '';

  constructor(
    callbacks: CloudSyncClientCallbacks,
    relayUrls: readonly string[] = VERIFIED_SOCIAL_NOSTR_RELAYS
  ) {
    this.callbacks = callbacks;
    this.relayUrls = relayUrls;
  }

  public get connectedRelayCount(): number {
    return this.relays.filter((r) => r.connected && r.ws?.readyState === WebSocket.OPEN).length;
  }

  public async connect(accountKey: string, sessionId: string): Promise<number> {
    this.disposed = false;
    this.sessionId = sessionId;
    this.keys = await deriveCloudKeys(accountKey);
    this.signalSubId = `fcsig_${this.keys.nostrPubkey.slice(0, 8)}`;

    // Same-browser multi-tab protection
    if (typeof BroadcastChannel !== 'undefined' && !this.broadcastChannel) {
      try {
        this.broadcastChannel = new BroadcastChannel(`folio_cloud_session_${this.keys.nostrPubkey.slice(0, 16)}`);
        this.broadcastChannel.onmessage = (ev) => {
          void this.handleLocalBroadcast(ev.data);
        };
      } catch {
        // Ignore unsupported BroadcastChannel
      }
    }

    if (this.relays.length > 0 && this.connectedRelayCount > 0) {
      this.subscribeSignalsAll();
      return this.connectedRelayCount;
    }

    if (this.readyPromise) return this.readyPromise;

    this.readyPromise = new Promise<number>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        this.readyPromise = null;
        resolve(this.connectedRelayCount);
      };

      const maxWait = window.setTimeout(done, 3200);

      for (const url of this.relayUrls) {
        const entry: RelayEntry = { url, ws: null, connected: false };
        this.relays.push(entry);
        this.openRelay(entry, () => {
          if (this.connectedRelayCount >= 2) {
            window.clearTimeout(maxWait);
            // Give a tiny window for a 3rd relay to join cleanly
            window.setTimeout(done, 250);
          }
        });
      }
    });

    return this.readyPromise;
  }

  private openRelay(entry: RelayEntry, onFirstOpen?: () => void) {
    if (this.disposed || typeof WebSocket === 'undefined') return;
    try {
      const ws = new WebSocket(entry.url);
      entry.ws = ws;

      ws.onopen = () => {
        if (this.disposed) {
          ws.close();
          return;
        }
        entry.connected = true;
        this.callbacks.onRelayConnectedChange?.(this.connectedRelayCount);
        this.subscribeSignalsOnRelay(ws);
        onFirstOpen?.();
      };

      ws.onmessage = (ev) => {
        if (this.disposed || typeof ev.data !== 'string') return;
        void this.handleRelayMessage(ev.data);
      };

      ws.onerror = () => {
        entry.connected = false;
      };

      ws.onclose = () => {
        entry.connected = false;
        entry.ws = null;
        this.callbacks.onRelayConnectedChange?.(this.connectedRelayCount);
      };
    } catch {
      entry.connected = false;
    }
  }

  public ensureConnected(): void {
    if (this.disposed || !this.keys) return;
    for (const entry of this.relays) {
      if (!entry.ws || entry.ws.readyState === WebSocket.CLOSED) {
        this.openRelay(entry);
      }
    }
  }

  private subscribeSignalsAll(): void {
    for (const entry of this.relays) {
      if (entry.connected && entry.ws?.readyState === WebSocket.OPEN) {
        this.subscribeSignalsOnRelay(entry.ws);
      }
    }
  }

  private subscribeSignalsOnRelay(ws: WebSocket): void {
    if (!this.keys || ws.readyState !== WebSocket.OPEN) return;
    const filter = {
      kinds: [KIND_EPHEMERAL_SIGNAL],
      authors: [this.keys.nostrPubkey],
      '#t': [this.keys.signalTopic],
      since: nowSec() - 60,
    };
    ws.send(JSON.stringify(['REQ', this.signalSubId, filter]));
  }

  private async handleRelayMessage(raw: string): Promise<void> {
    if (!this.keys) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return;
    }
    if (!Array.isArray(parsed)) return;
    const msgType = parsed[0];
    const subId = typeof parsed[1] === 'string' ? parsed[1] : '';

    if (msgType === 'EVENT' && hasValidEventShape(parsed[2])) {
      const evt = parsed[2];
      if (subId === this.signalSubId) {
        if (this.seenEvents.has(evt.id)) return;
        this.seenEvents.add(evt.id);
        if (this.seenEvents.size > 1500) this.seenEvents.clear();
        const valid = await verifyEvent(evt, this.keys.nostrPubkey);
        if (!valid) return;
        await this.handleIncomingSignalEvent(evt);
        return;
      }
      const pending = this.pendingSubs.get(subId);
      if (pending) {
        pending.onEvent(evt);
      }
    } else if (msgType === 'EOSE') {
      const pending = this.pendingSubs.get(subId);
      if (pending) {
        pending.onEose();
      }
    }
  }

  private async handleLocalBroadcast(raw: unknown): Promise<void> {
    if (!this.keys || !raw || typeof raw !== 'object') return;
    const msg = raw as CloudSignalMessage;
    if (!msg.sessionId || msg.sessionId === this.sessionId) return;
    await this.dispatchSignal(msg);
  }

  private async handleIncomingSignalEvent(evt: NostrEvent): Promise<void> {
    if (evt.kind !== KIND_EPHEMERAL_SIGNAL || !this.keys) return;
    let payload: CloudSignalMessage;
    try {
      payload = JSON.parse(evt.content) as CloudSignalMessage;
    } catch {
      return;
    }
    if (!payload || typeof payload !== 'object') return;
    if (!payload.sessionId || payload.sessionId === this.sessionId) return;
    await this.dispatchSignal(payload);
  }

  private async dispatchSignal(payload: CloudSignalMessage): Promise<void> {
    if (!this.keys) return;
    if (
      payload.type === 'session_hello' ||
      payload.type === 'session_heartbeat' ||
      payload.type === 'session_takeover' ||
      payload.type === 'session_release'
    ) {
      let deviceLabel = 'Otro dispositivo';
      try {
        const dec = await decryptCloudJson<{ deviceLabel?: string }>(
          payload.encDevice,
          this.keys.aesKey
        );
        if (dec?.deviceLabel) deviceLabel = String(dec.deviceLabel).slice(0, 40);
      } catch {
        // Fallback label
      }
      const kindMap = {
        session_hello: 'hello',
        session_heartbeat: 'heartbeat',
        session_takeover: 'takeover',
        session_release: 'release',
      } as const;
      this.callbacks.onRemoteLockSignal?.(
        {
          seq: Number(payload.seq) || 0,
          sessionId: payload.sessionId,
          online: payload.type !== 'session_release',
          updatedAt: Number(payload.updatedAt) || Date.now(),
          expiresAt: Number(payload.expiresAt) || Date.now() + SESSION_LEASE_TTL_MS,
          deviceLabel,
        },
        kindMap[payload.type]
      );
    } else if (payload.type === 'cloud_updated') {
      this.callbacks.onRemoteCloudUpdated?.({
        sessionId: payload.sessionId,
        rev: Number(payload.rev) || 0,
        contentHash: String(payload.contentHash || ''),
        updatedAt: Number(payload.updatedAt) || Date.now(),
      });
    }
  }

  private async signAndPublish(kind: number, tags: string[][], content: string): Promise<number> {
    if (!this.keys) throw new Error('Nube no inicializada.');
    const created_at = nowSec();
    const draft = {
      pubkey: this.keys.nostrPubkey,
      created_at,
      kind,
      tags,
      content,
    };
    const idHex = await computeEventIdHex(draft);
    const sigBytes = await schnorr.signAsync(fromHex(idHex), this.keys.nostrSecretKey);
    const evt: NostrEvent = {
      ...draft,
      id: idHex,
      sig: toHex(sigBytes),
    };
    const frame = JSON.stringify(['EVENT', evt]);
    let sent = 0;
    for (const entry of this.relays) {
      if (entry.connected && entry.ws?.readyState === WebSocket.OPEN) {
        try {
          entry.ws.send(frame);
          sent++;
        } catch {
          // Ignore single relay failure
        }
      }
    }
    return sent;
  }

  private queryReplaceableEvents(
    dTags: string[],
    timeoutMs: number
  ): Promise<Map<string, NostrEvent>> {
    return new Promise((resolve) => {
      if (!this.keys || dTags.length === 0) {
        resolve(new Map());
        return;
      }
      const openRelays = this.relays.filter(
        (r) => r.connected && r.ws?.readyState === WebSocket.OPEN
      );
      if (openRelays.length === 0) {
        resolve(new Map());
        return;
      }

      const subId = `fcq_${++this.subSeq}_${Math.random().toString(36).slice(2, 6)}`;
      const results = new Map<string, NostrEvent>();
      const expectedSet = new Set(dTags);
      let eoseCount = 0;
      let done = false;

      const finish = () => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        this.pendingSubs.delete(subId);
        const closeFrame = JSON.stringify(['CLOSE', subId]);
        for (const r of openRelays) {
          if (r.ws?.readyState === WebSocket.OPEN) {
            try {
              r.ws.send(closeFrame);
            } catch {
              // ignore
            }
          }
        }
        resolve(results);
      };

      const timer = window.setTimeout(finish, timeoutMs);

      this.pendingSubs.set(subId, {
        onEvent: (evt) => {
          if (evt.kind !== KIND_REPLACEABLE || evt.pubkey !== this.keys?.nostrPubkey) return;
          const d = getTagValue(evt.tags, 'd');
          if (!d || !expectedSet.has(d)) return;
          const prev = results.get(d);
          if (!prev || evt.created_at > prev.created_at) {
            results.set(d, evt);
          }
        },
        onEose: () => {
          eoseCount++;
          const gotAll = dTags.every((d) => results.has(d));
          if (gotAll && eoseCount >= 1) {
            window.setTimeout(finish, 180);
          } else if (eoseCount >= openRelays.length) {
            finish();
          }
        },
      });

      const reqFrame = JSON.stringify([
        'REQ',
        subId,
        {
          kinds: [KIND_REPLACEABLE],
          authors: [this.keys.nostrPubkey],
          '#d': dTags,
        },
      ]);

      for (const r of openRelays) {
        try {
          r.ws?.send(reqFrame);
        } catch {
          // ignore
        }
      }
    });
  }

  public async fetchRemoteState(): Promise<{
    meta: CloudVaultMetaResolved | null;
    lock: CloudSessionLockResolved | null;
  }> {
    if (!this.keys) return { meta: null, lock: null };
    const events = await this.queryReplaceableEvents([D_TAG_META, D_TAG_LOCK], FETCH_TIMEOUT_MS);

    let meta: CloudVaultMetaResolved | null = null;
    const metaEvt = events.get(D_TAG_META);
    if (metaEvt && (await verifyEvent(metaEvt, this.keys.nostrPubkey))) {
      try {
        const parsed = JSON.parse(metaEvt.content) as CloudVaultManifest;
        if (parsed && parsed.v === CLOUD_VAULT_VERSION && typeof parsed.encMeta === 'string') {
          const dec = await decryptCloudJson<{ deviceLabel: string; summary: CloudSaveSummary }>(
            parsed.encMeta,
            this.keys.aesKey
          );
          meta = {
            rev: Number(parsed.rev) || 1,
            baseRev: Number(parsed.baseRev) || 0,
            updatedAt: Number(parsed.updatedAt) || metaEvt.created_at * 1000,
            contentHash: String(parsed.contentHash || ''),
            sessionId: String(parsed.sessionId || ''),
            chunkCount: Number(parsed.chunkCount) || 0,
            totalChars: Number(parsed.totalChars) || 0,
            deviceLabel: dec.deviceLabel || 'Otro dispositivo',
            summary: dec.summary,
          };
        }
      } catch {
        meta = null;
      }
    }

    let lock: CloudSessionLockResolved | null = null;
    const lockEvt = events.get(D_TAG_LOCK);
    if (lockEvt && (await verifyEvent(lockEvt, this.keys.nostrPubkey))) {
      try {
        const parsed = JSON.parse(lockEvt.content) as CloudSessionLock;
        if (parsed && parsed.v === CLOUD_LOCK_VERSION && typeof parsed.sessionId === 'string') {
          let deviceLabel = 'Otro dispositivo';
          try {
            const dec = await decryptCloudJson<{ deviceLabel?: string }>(
              parsed.encDevice,
              this.keys.aesKey
            );
            if (dec?.deviceLabel) deviceLabel = String(dec.deviceLabel).slice(0, 40);
          } catch {
            // ignore
          }
          lock = {
            seq: Number(parsed.seq) || 0,
            sessionId: parsed.sessionId,
            online: Boolean(parsed.online),
            updatedAt: Number(parsed.updatedAt) || lockEvt.created_at * 1000,
            expiresAt: Number(parsed.expiresAt) || lockEvt.created_at * 1000,
            deviceLabel,
          };
        }
      } catch {
        lock = null;
      }
    }

    return { meta, lock };
  }

  public async downloadVault(meta: CloudVaultMetaResolved): Promise<DecodedCloudVault> {
    if (!this.keys) throw new Error('Nube no inicializada.');
    if (meta.chunkCount <= 0 || meta.chunkCount > 256) {
      throw new Error('Metadatos de guardado en la nube inválidos.');
    }
    const dTags: string[] = [];
    for (let i = 0; i < meta.chunkCount; i++) {
      dTags.push(`${D_TAG_CHUNK_PREFIX}${i}`);
    }
    const events = await this.queryReplaceableEvents(dTags, CHUNK_TIMEOUT_MS);
    const chunks = new Map<number, string>();
    for (let i = 0; i < meta.chunkCount; i++) {
      const evt = events.get(`${D_TAG_CHUNK_PREFIX}${i}`);
      if (!evt) continue;
      if (await verifyEvent(evt, this.keys.nostrPubkey)) {
        chunks.set(i, evt.content);
      }
    }
    return decodeCloudVault(chunks, meta.chunkCount, meta.totalChars, this.keys.aesKey);
  }

  public async uploadVault(args: {
    encoded: EncodedCloudVault;
    baseRev: number;
    nextRev: number;
    sessionId: string;
    updatedAt?: number;
  }): Promise<number> {
    if (!this.keys) throw new Error('Nube no inicializada.');
    const updatedAt = args.updatedAt ?? Date.now();
    const { encoded } = args;

    // 1. Publish all chunks first
    let maxSent = 0;
    for (let i = 0; i < encoded.chunks.length; i++) {
      const sent = await this.signAndPublish(
        KIND_REPLACEABLE,
        [['d', `${D_TAG_CHUNK_PREFIX}${i}`]],
        encoded.chunks[i]
      );
      if (sent > maxSent) maxSent = sent;
      if (i < encoded.chunks.length - 1) {
        await new Promise((r) => window.setTimeout(r, 80));
      }
    }

    if (maxSent === 0) {
      throw new Error('Sin conexión a los servidores de sincronización.');
    }

    // Small pause before committing the manifest atomically
    await new Promise((r) => window.setTimeout(r, 120));

    // 2. Commit manifest LAST
    const manifest: CloudVaultManifest = {
      v: CLOUD_VAULT_VERSION,
      rev: args.nextRev,
      baseRev: args.baseRev,
      updatedAt,
      contentHash: encoded.contentHash,
      sessionId: args.sessionId,
      chunkCount: encoded.chunks.length,
      totalChars: encoded.totalChars,
      encMeta: encoded.encMeta,
    };
    const sentMeta = await this.signAndPublish(
      KIND_REPLACEABLE,
      [['d', D_TAG_META]],
      JSON.stringify(manifest)
    );
    if (sentMeta === 0) {
      throw new Error('No se pudo confirmar la copia en la nube.');
    }

    // 3. Broadcast ephemeral update signal
    const signal: CloudSignalMessage = {
      type: 'cloud_updated',
      sessionId: args.sessionId,
      rev: args.nextRev,
      contentHash: encoded.contentHash,
      updatedAt,
    };
    await this.signAndPublish(
      KIND_EPHEMERAL_SIGNAL,
      [['t', this.keys.signalTopic]],
      JSON.stringify(signal)
    );
    try {
      this.broadcastChannel?.postMessage(signal);
    } catch {
      // ignore
    }

    return sentMeta;
  }

  public async publishLock(args: {
    sessionId: string;
    deviceLabel: string;
    seq: number;
    online: boolean;
    signalType: 'session_hello' | 'session_heartbeat' | 'session_takeover' | 'session_release';
  }): Promise<void> {
    if (!this.keys) return;
    const updatedAt = Date.now();
    const expiresAt = args.online ? updatedAt + SESSION_LEASE_TTL_MS : updatedAt;
    const encDevice = await encryptCloudJson({ deviceLabel: args.deviceLabel }, this.keys.aesKey);

    const lock: CloudSessionLock = {
      v: CLOUD_LOCK_VERSION,
      seq: args.seq,
      sessionId: args.sessionId,
      online: args.online,
      updatedAt,
      expiresAt,
      encDevice,
    };

    const signal: CloudSignalMessage = {
      type: args.signalType,
      sessionId: args.sessionId,
      seq: args.seq,
      encDevice,
      updatedAt,
      expiresAt,
    };

    try {
      this.broadcastChannel?.postMessage(signal);
    } catch {
      // ignore
    }

    await this.signAndPublish(KIND_REPLACEABLE, [['d', D_TAG_LOCK]], JSON.stringify(lock));
    await this.signAndPublish(
      KIND_EPHEMERAL_SIGNAL,
      [['t', this.keys.signalTopic]],
      JSON.stringify(signal)
    );
  }

  public dispose(): void {
    this.disposed = true;
    this.readyPromise = null;
    this.pendingSubs.clear();
    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.close();
      } catch {
        // ignore
      }
      this.broadcastChannel = null;
    }
    for (const entry of this.relays) {
      if (entry.ws) {
        try {
          entry.ws.close();
        } catch {
          // ignore
        }
        entry.ws = null;
      }
      entry.connected = false;
    }
    this.relays.length = 0;
  }
}
