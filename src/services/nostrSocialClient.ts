import { schnorr } from '@noble/secp256k1';
import {
  extractPublicProfileSummary,
  isInviteExpired,
  isValidFriendCode,
  MAX_SOCIAL_FRIENDS,
  normalizeFriendCode,
  sanitizeCardSnapshot,
  sanitizeChatMessage,
  sanitizeChatReactionEvent,
  sanitizeFriendCircleRecord,
  sanitizePublicProfileSnapshot,
  sanitizePublicProfileSummary,
  SOCIAL_INVITE_TTL_MS,
  type ChatMessagePayload,
  type ChatMessageReactionEvent,
  type FriendCircleRecord,
  type IncomingFriendNotice,
  type PublicProfileSnapshot,
  type PublicProfileSummary,
  type TradeInvitePayload,
} from '../utils/socialLogic';
import {
  isValidReactionId,
  getGuestbookWeekKey,
  sanitizeGuestbookNote,
  type GuestbookNote,
  type ShowcaseReactionId,
} from '../utils/profileSocialExtras';
import {
  isValidHitReactionId,
  normalizeCoopBoardId,
  sanitizeCoopContribution,
  sanitizeCoopInvite,
  sanitizeFriendGift,
  sanitizeFriendGiftOpenedReceipt,
  sanitizeHitEvent,
  type CoopBoardInvite,
  type CoopMemberContribution,
  type FriendGiftOpenedReceipt,
  type FriendGiftPayload,
  type HitEventPayload,
  type HitReactionId,
} from '../utils/friendshipHubLogic';
import type { OwnedCardInstance } from '../types/cards';
import { normalizeRoomCode } from '../utils/tradeRoomLogic';

export type SocialTransportStatus = 'idle' | 'connecting' | 'online' | 'offline' | 'unsupported';

export const VERIFIED_SOCIAL_NOSTR_RELAYS = [
  'wss://relay.guggero.org',
  'wss://relay.snort.social',
  'wss://relay.primal.net',
  'wss://relay.damus.io',
  'wss://nostrelay.circum.space',
  'wss://nostr.sathoarder.com',
  'wss://soloco.nl',
  'wss://nostr.hifish.org',
] as const;

const KIND_PROFILE_SNAPSHOT = 30078;
const KIND_EPHEMERAL_SIGNAL = 27777;

const MAX_NOSTR_CONTENT_BYTES = 120_000;
const MAX_SEEN_EVENTS = 2500;
const HEARTBEAT_INTERVAL_MS = 20_000;
const PRESENCE_STALE_MS = 55_000;
const PRESENCE_SWEEP_MS = 8_000;
const PROFILE_LOOKUP_TIMEOUT_MS = 3_600;
const SENDER_RATE_WINDOW_MS = 10_000;
const SENDER_RATE_MAX_NOTICES = 6;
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

interface NostrKeypair {
  secretKey: Uint8Array;
  pubkey: string;
}

interface PresencePayload {
  type: 'presence';
  playerId: string;
  online: boolean;
  lastSeenAt: number;
  profileUpdatedAt?: number;
}

interface PresenceProbePayload {
  type: 'presence_probe';
  fromId: string;
}

interface FriendNoticeWirePayload {
  type: 'friend_added_you';
  noticeId: string;
  from: PublicProfileSummary;
  createdAt: number;
}

interface TradeInviteWirePayload {
  type: 'trade_invite';
  inviteId: string;
  roomCode: string;
  from: PublicProfileSummary;
  createdAt: number;
  expiresAt: number;
}

interface TradeInviteResponseWirePayload {
  type: 'trade_invite_response';
  inviteId: string;
  targetCode: string;
  targetName: string;
  roomCode: string;
  accepted: boolean;
}

interface ChatMessageWirePayload {
  type: 'chat_message';
  message: ChatMessagePayload;
}

interface ChatReactionWirePayload {
  type: 'chat_reaction';
  reaction: ChatMessageReactionEvent;
}

interface FriendGiftOpenedWirePayload {
  type: 'gift_opened';
  receipt: FriendGiftOpenedReceipt;
}

type SignalPayload =
  | PresencePayload
  | PresenceProbePayload
  | FriendNoticeWirePayload
  | TradeInviteWirePayload
  | TradeInviteResponseWirePayload
  | ChatMessageWirePayload
  | ChatReactionWirePayload
  | FriendGiftOpenedWirePayload;

export interface NostrSocialCallbacks {
  onStatusChange: (status: SocialTransportStatus) => void;
  onFriendPresence: (playerId: string, online: boolean, lastSeenAt: number, profileUpdatedAt?: number) => void;
  onFriendProfile: (playerId: string, profile: PublicProfileSnapshot, onlineHint?: boolean) => void;
  onIncomingFriendNotice: (notice: IncomingFriendNotice) => void;
  onPersistentFriendAdded?: (notice: IncomingFriendNotice) => void;
  onTradeInviteReceived: (invite: TradeInvitePayload) => void;
  onTradeInviteStatus: (event: {
    inviteId: string;
    targetCode: string;
    targetName: string;
    roomCode: string;
    status: 'sent' | 'offline' | 'accepted' | 'declined';
  }) => void;
  onChatMessage?: (message: ChatMessagePayload) => void;
  onChatReaction?: (event: ChatMessageReactionEvent) => void;
  onGuestbookNoteReceived?: (note: GuestbookNote) => void;
  onReactionReceived?: (event: {
    targetCode: string;
    fromId: string;
    reactions: ShowcaseReactionId[];
    updatedAt: number;
  }) => void;
  onFriendGiftReceived?: (gift: FriendGiftPayload) => void;
  onFriendGiftOpened?: (receipt: FriendGiftOpenedReceipt) => void;
  onHitEventReceived?: (hit: HitEventPayload) => void;
  onHitReactionReceived?: (event: {
    hitId: string;
    fromId: string;
    reactions: HitReactionId[];
    updatedAt: number;
  }) => void;
  onCoopInviteReceived?: (invite: CoopBoardInvite) => void;
  onCoopContributionReceived?: (contrib: CoopMemberContribution) => void;
  onFriendCircle?: (circle: FriendCircleRecord) => void;
}

interface RelayEntry {
  url: string;
  ws: WebSocket | null;
  open: boolean;
  reconnectAttempt: number;
  reconnectTimer: number;
  disposed: boolean;
}

interface PendingProfileLookup {
  subId: string;
  targetCode: string;
  resolve: (result: { profile: PublicProfileSnapshot; createdAt: number; pubkey: string } | null) => void;
  best: { profile: PublicProfileSnapshot; createdAt: number; pubkey: string } | null;
  timer: number;
  eoseCount: number;
}

interface PendingExploreLookup {
  subId: string;
  excludeSet: Set<string>;
  results: Map<string, { profile: PublicProfileSnapshot; createdAt: number; pubkey: string }>;
  resolve: (result: { profile: PublicProfileSnapshot; createdAt: number; pubkey: string } | null) => void;
  timer: number;
  eoseCount: number;
}

interface PendingListLookup<T> {
  subId: string;
  kindTag: 'gb' | 'rx' | 'coop' | 'hrx';
  targetCode: string;
  items: Map<string, T>;
  resolve: (items: T[]) => void;
  timer: number;
  eoseCount: number;
}

const EXPLORE_DISCOVERY_TAG = 'folio-explore-v1';

function guestbookTopic(targetId: string): string {
  return `folio-gb1-${targetId}`;
}

function reactionTopic(targetId: string): string {
  return `folio-rx1-${targetId}`;
}

function giftTopic(targetId: string): string {
  return `folio-gift1-${targetId}`;
}

function giftOpenedTopic(targetId: string): string {
  return `folio-giftopen1-${targetId}`;
}

function hitTopic(playerId: string): string {
  return `folio-hit1-${playerId}`;
}

function hitReactionTopic(hitId: string): string {
  return `folio-hrx1-${hitId}`;
}

function coopBoardTopic(boardId: string): string {
  return `folio-coop1-${boardId}`;
}

function coopInviteTopic(targetId: string): string {
  return `folio-cinv1-${targetId}`;
}

function friendAddedTopic(targetId: string): string {
  return `folio-fadd1-${targetId}`;
}

function chatReactionTopic(targetId: string): string {
  return `folio-crx1-${targetId}`;
}

function toHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function fromHex(hex: string): Uint8Array {
  const len = hex.length / 2;
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function nowSec(): number {
  return Math.floor(Date.now() / 1000);
}

function profileDTag(playerId: string): string {
  return `folio-p1-${playerId}`;
}

function friendCircleDTag(playerId: string): string {
  return `folio-fl1-${playerId}`;
}

function presenceTopic(playerId: string): string {
  return `folio-pr1-${playerId}`;
}

function inboxTopic(playerId: string): string {
  return `folio-in1-${playerId}`;
}

function randomId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function hasValidEventShape(raw: unknown): raw is NostrEvent {
  if (!raw || typeof raw !== 'object') return false;
  const evt = raw as Record<string, unknown>;
  if (typeof evt.id !== 'string' || !HEX64_RE.test(evt.id)) return false;
  if (typeof evt.pubkey !== 'string' || !HEX64_RE.test(evt.pubkey)) return false;
  if (typeof evt.sig !== 'string' || !HEX128_RE.test(evt.sig)) return false;
  if (typeof evt.kind !== 'number' || !Number.isInteger(evt.kind)) return false;
  if (typeof evt.created_at !== 'number' || !Number.isFinite(evt.created_at)) return false;
  if (typeof evt.content !== 'string') return false;
  if (evt.content.length > MAX_NOSTR_CONTENT_BYTES) return false;
  if (!Array.isArray(evt.tags)) return false;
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

async function verifyEventAuthenticity(evt: NostrEvent): Promise<boolean> {
  try {
    const expectedId = await computeEventIdHex(evt);
    if (expectedId !== evt.id) return false;
    return await schnorr.verifyAsync(fromHex(evt.sig), fromHex(evt.id), fromHex(evt.pubkey));
  } catch {
    return false;
  }
}

async function deriveDeterministicKeypair(authSecret: string): Promise<NostrKeypair> {
  try {
    const digest = await crypto.subtle.digest(
      'SHA-256',
      textEncoder.encode(`folio-social-nostr-v1:${authSecret}`)
    );
    const secretKey = new Uint8Array(digest);
    const publicKey = schnorr.getPublicKey(secretKey);
    return { secretKey, pubkey: toHex(publicKey) };
  } catch {
    const { secretKey, publicKey } = schnorr.keygen();
    return { secretKey, pubkey: toHex(publicKey) };
  }
}

function getTagValue(tags: string[][], key: string): string | null {
  for (const tag of tags) {
    if (Array.isArray(tag) && tag[0] === key && typeof tag[1] === 'string') {
      return tag[1];
    }
  }
  return null;
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

const FRIEND_BACKFILL_STORAGE_PREFIX = 'folio-fadd-backfill-v1:';

function loadBackfilledFriendSet(playerId: string): Set<string> {
  const out = new Set<string>();
  try {
    if (typeof localStorage === 'undefined' || !playerId) return out;
    const raw = localStorage.getItem(`${FRIEND_BACKFILL_STORAGE_PREFIX}${playerId}`);
    if (!raw) return out;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return out;
    for (const item of parsed) {
      const clean = normalizeFriendCode(String(item || ''));
      if (clean && clean !== playerId) out.add(clean);
    }
  } catch {
    // Ignore storage access failures
  }
  return out;
}

function saveBackfilledFriendSet(playerId: string, set: ReadonlySet<string>): void {
  try {
    if (typeof localStorage === 'undefined' || !playerId) return;
    localStorage.setItem(
      `${FRIEND_BACKFILL_STORAGE_PREFIX}${playerId}`,
      JSON.stringify(Array.from(set).slice(-250))
    );
  } catch {
    // Ignore storage access failures
  }
}

export class NostrSocialClient {
  private readonly callbacks: NostrSocialCallbacks;
  private readonly relayUrls: readonly string[];
  private readonly relays: RelayEntry[] = [];
  private readonly seenEventIds = new Set<string>();
  private readonly seenEventOrder: string[] = [];
  private readonly friendLastHeartbeat = new Map<string, number>();
  private readonly friendOnlineState = new Map<string, boolean>();
  private readonly friendOwnerPubkey = new Map<string, string>();
  private readonly friendProfileCreatedAt = new Map<string, number>();
  private readonly friendAddedAtMap = new Map<string, number>();
  private readonly senderRateMap = new Map<string, { count: number; windowStart: number }>();
  private readonly pendingLookups = new Map<string, PendingProfileLookup>();
  private readonly pendingExploreLookups = new Map<string, PendingExploreLookup>();
  private readonly pendingListLookups = new Map<string, PendingListLookup<unknown>>();
  private backfilledFriendTargets = new Set<string>();
  private backfillQueue: string[] = [];
  private backfillTimer = 0;

  private playerId = '';
  private authSecret = '';
  private keypair: NostrKeypair | null = null;
  private snapshot: PublicProfileSnapshot | null = null;
  private friendIds: string[] = [];
  private started = false;
  private disposed = false;
  private status: SocialTransportStatus = 'idle';
  private heartbeatTimer = 0;
  private sweepTimer = 0;
  private lastPublishedProfileJson = '';
  private lastPublishedCircleKey = '';
  private lookupSeq = 0;

  private readonly onVisibilityChange = () => {
    if (this.disposed || document.hidden) return;
    this.reconnectClosedRelays();
    void this.publishPresence(true);
    this.probeAllFriends();
  };

  private readonly onPageHide = () => {
    if (this.disposed || !this.playerId) return;
    void this.publishPresence(false);
  };

  constructor(callbacks: NostrSocialCallbacks, relayUrls: readonly string[] = VERIFIED_SOCIAL_NOSTR_RELAYS) {
    this.callbacks = callbacks;
    this.relayUrls = relayUrls;
  }

  private setStatus(next: SocialTransportStatus) {
    if (this.status === next) return;
    this.status = next;
    this.callbacks.onStatusChange(next);
  }

  private updateAggregateStatus() {
    if (this.disposed) return;
    const openCount = this.relays.filter((r) => r.open).length;
    if (openCount > 0) {
      this.setStatus('online');
    } else if (this.relays.some((r) => r.ws && r.ws.readyState === WebSocket.CONNECTING)) {
      this.setStatus('connecting');
    } else {
      this.setStatus('offline');
    }
  }

  private rememberEventId(id: string): boolean {
    if (this.seenEventIds.has(id)) return false;
    this.seenEventIds.add(id);
    this.seenEventOrder.push(id);
    if (this.seenEventOrder.length > MAX_SEEN_EVENTS) {
      const oldest = this.seenEventOrder.shift();
      if (oldest) this.seenEventIds.delete(oldest);
    }
    return true;
  }

  private checkSenderRateLimit(senderKey: string, maxCount = SENDER_RATE_MAX_NOTICES): boolean {
    const now = Date.now();
    const entry = this.senderRateMap.get(senderKey);
    if (!entry || now - entry.windowStart > SENDER_RATE_WINDOW_MS) {
      this.senderRateMap.set(senderKey, { count: 1, windowStart: now });
      return true;
    }
    entry.count += 1;
    return entry.count <= maxCount;
  }

  async start(
    playerId: string,
    authSecret: string,
    snapshot: PublicProfileSnapshot,
    friendIds: string[],
    friendAddedAt: Record<string, number> = {}
  ): Promise<void> {
    if (this.disposed) return;
    const cleanId = normalizeFriendCode(playerId);
    if (!cleanId) return;

    this.playerId = cleanId;
    this.authSecret = authSecret;
    this.snapshot = snapshot;
    this.friendIds = Array.from(
      new Set(friendIds.map((id) => normalizeFriendCode(id)).filter((id) => id && id !== cleanId))
    );
    this.friendAddedAtMap.clear();
    for (const [rawFid, ts] of Object.entries(friendAddedAt)) {
      const cleanFid = normalizeFriendCode(rawFid);
      if (cleanFid && typeof ts === 'number' && Number.isFinite(ts) && ts > 0) {
        this.friendAddedAtMap.set(cleanFid, ts);
      }
    }
    this.backfilledFriendTargets = loadBackfilledFriendSet(cleanId);
    this.enqueueMissingFriendBackfill();

    if (typeof WebSocket === 'undefined') {
      this.setStatus('unsupported');
      return;
    }

    if (this.started) {
      this.syncFriendSubscriptions();
      this.schedulePersistentFriendBackfill();
      return;
    }

    this.started = true;
    this.setStatus('connecting');
    this.keypair = await deriveDeterministicKeypair(this.authSecret);
    if (this.disposed) return;

    for (const url of this.relayUrls) {
      const entry: RelayEntry = {
        url,
        ws: null,
        open: false,
        reconnectAttempt: 0,
        reconnectTimer: 0,
        disposed: false,
      };
      this.relays.push(entry);
      this.connectRelay(entry);
    }

    if (this.heartbeatTimer) window.clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = window.setInterval(() => {
      if (!this.disposed) {
        void this.publishPresence(true);
      }
    }, HEARTBEAT_INTERVAL_MS);

    if (this.sweepTimer) window.clearInterval(this.sweepTimer);
    this.sweepTimer = window.setInterval(() => {
      this.sweepStaleFriends();
    }, PRESENCE_SWEEP_MS);

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', this.onPageHide);
      window.addEventListener('beforeunload', this.onPageHide);
    }
  }

  private connectRelay(entry: RelayEntry) {
    if (this.disposed || entry.disposed) return;
    if (entry.ws && (entry.ws.readyState === WebSocket.OPEN || entry.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    let ws: WebSocket;
    try {
      ws = new WebSocket(entry.url);
    } catch {
      this.scheduleRelayReconnect(entry);
      return;
    }

    entry.ws = ws;
    this.updateAggregateStatus();

    ws.addEventListener('open', () => {
      if (this.disposed || entry.disposed || entry.ws !== ws) {
        ws.close();
        return;
      }
      entry.open = true;
      entry.reconnectAttempt = 0;
      this.updateAggregateStatus();
      this.subscribeOnRelay(entry);

      // Re-send any active on-demand profile lookup to newly opened relays
      for (const lookup of this.pendingLookups.values()) {
        this.sendToRelay(entry, [
          'REQ',
          lookup.subId,
          { kinds: [KIND_PROFILE_SNAPSHOT], '#d': [profileDTag(lookup.targetCode)], limit: 5 },
        ]);
      }

      // Immediately announce presence, profile & friend circle on connect
      if (this.snapshot) {
        void this.publishProfileSnapshot(this.snapshot, false);
      }
      void this.publishFriendCircle(this.friendIds, false);
      void this.publishPresence(true);
      this.probeAllFriends();
      this.schedulePersistentFriendBackfill();
    });

    ws.addEventListener('message', (event) => {
      if (this.disposed || entry.disposed || entry.ws !== ws) return;
      this.handleRelayMessage(String(event.data));
    });

    ws.addEventListener('close', () => {
      if (entry.ws === ws) {
        entry.ws = null;
      }
      entry.open = false;
      this.updateAggregateStatus();
      this.scheduleRelayReconnect(entry);
    });

    ws.addEventListener('error', () => {
      // Close handler schedules backoff reconnect
    });
  }

  private reconnectClosedRelays() {
    for (const entry of this.relays) {
      if (entry.disposed) continue;
      if (!entry.ws || entry.ws.readyState === WebSocket.CLOSED) {
        if (entry.reconnectTimer) {
          window.clearTimeout(entry.reconnectTimer);
          entry.reconnectTimer = 0;
        }
        entry.reconnectAttempt = 0;
        this.connectRelay(entry);
      }
    }
  }

  private scheduleRelayReconnect(entry: RelayEntry) {
    if (this.disposed || entry.disposed) return;
    if (entry.reconnectTimer) window.clearTimeout(entry.reconnectTimer);
    const delay = Math.min(30_000, 2000 * Math.pow(1.6, entry.reconnectAttempt));
    entry.reconnectAttempt += 1;
    entry.reconnectTimer = window.setTimeout(() => {
      entry.reconnectTimer = 0;
      this.connectRelay(entry);
    }, delay);
  }

  private sendToRelay(entry: RelayEntry, frame: unknown): boolean {
    if (!entry.ws || entry.ws.readyState !== WebSocket.OPEN) return false;
    try {
      entry.ws.send(JSON.stringify(frame));
      return true;
    } catch {
      return false;
    }
  }

  private broadcastFrame(frame: unknown): number {
    let sentCount = 0;
    for (const entry of this.relays) {
      if (entry.open && this.sendToRelay(entry, frame)) {
        sentCount += 1;
      }
    }
    return sentCount;
  }

  private subscribeOnRelay(entry: RelayEntry) {
    if (!this.playerId || !entry.open) return;
    const since = Math.max(0, nowSec() - 45);
    this.sendToRelay(entry, [
      'REQ',
      'folio-inbox',
      { kinds: [KIND_EPHEMERAL_SIGNAL], '#t': [inboxTopic(this.playerId)], since },
    ]);
    // Also listen to our own presence topic to receive presence_probe pings from friends
    const watchTopics = [
      presenceTopic(this.playerId),
      ...this.friendIds.slice(0, 100).map((id) => presenceTopic(id)),
    ];
    this.sendToRelay(entry, [
      'REQ',
      'folio-presence',
      { kinds: [KIND_EPHEMERAL_SIGNAL], '#t': watchTopics, since },
    ]);
    // Persistent inbox for guestbook notes, reactions, gifts, co-op invites & friend adds left while offline
    this.sendToRelay(entry, [
      'REQ',
      'folio-my-gb',
      { kinds: [KIND_PROFILE_SNAPSHOT], '#t': [guestbookTopic(this.playerId)], limit: 80 },
    ]);
    this.sendToRelay(entry, [
      'REQ',
      'folio-my-rx',
      { kinds: [KIND_PROFILE_SNAPSHOT], '#t': [reactionTopic(this.playerId)], limit: 150 },
    ]);
    this.sendToRelay(entry, [
      'REQ',
      'folio-my-gifts',
      { kinds: [KIND_PROFILE_SNAPSHOT], '#t': [giftTopic(this.playerId)], limit: 80 },
    ]);
    this.sendToRelay(entry, [
      'REQ',
      'folio-my-giftopen',
      { kinds: [KIND_PROFILE_SNAPSHOT], '#t': [giftOpenedTopic(this.playerId)], limit: 120 },
    ]);
    this.sendToRelay(entry, [
      'REQ',
      'folio-my-cinv',
      { kinds: [KIND_PROFILE_SNAPSHOT], '#t': [coopInviteTopic(this.playerId)], limit: 50 },
    ]);
    this.sendToRelay(entry, [
      'REQ',
      'folio-my-fadd',
      { kinds: [KIND_PROFILE_SNAPSHOT], '#t': [friendAddedTopic(this.playerId)], limit: 100 },
    ]);
    this.sendToRelay(entry, [
      'REQ',
      'folio-my-crx',
      { kinds: [KIND_PROFILE_SNAPSHOT], '#t': [chatReactionTopic(this.playerId)], limit: 120 },
    ]);
    const hitTopics = [
      hitTopic(this.playerId),
      ...this.friendIds.slice(0, 60).map((id) => hitTopic(id)),
    ];
    this.sendToRelay(entry, [
      'REQ',
      'folio-hits',
      { kinds: [KIND_PROFILE_SNAPSHOT], '#t': hitTopics, limit: 60 },
    ]);
    if (this.friendIds.length > 0) {
      this.sendToRelay(entry, [
        'REQ',
        'folio-friend-circles',
        {
          kinds: [KIND_PROFILE_SNAPSHOT],
          '#d': this.friendIds.slice(0, MAX_SOCIAL_FRIENDS).map((id) => friendCircleDTag(id)),
          limit: MAX_SOCIAL_FRIENDS,
        },
      ]);
    }
  }

  refreshRecommendationsInbox(): boolean {
    if (!this.playerId || this.disposed) return false;
    let sent = 0;
    for (const entry of this.relays) {
      if (!entry.open) continue;
      for (const subId of [
        'folio-my-fadd',
        'folio-my-gifts',
        'folio-my-giftopen',
        'folio-my-cinv',
        'folio-my-gb',
        'folio-my-rx',
        'folio-friend-circles',
      ]) {
        this.sendToRelay(entry, ['CLOSE', subId]);
      }
      this.sendToRelay(entry, [
        'REQ',
        'folio-my-fadd',
        { kinds: [KIND_PROFILE_SNAPSHOT], '#t': [friendAddedTopic(this.playerId)], limit: 100 },
      ]);
      this.sendToRelay(entry, [
        'REQ',
        'folio-my-gifts',
        { kinds: [KIND_PROFILE_SNAPSHOT], '#t': [giftTopic(this.playerId)], limit: 80 },
      ]);
      this.sendToRelay(entry, [
        'REQ',
        'folio-my-giftopen',
        { kinds: [KIND_PROFILE_SNAPSHOT], '#t': [giftOpenedTopic(this.playerId)], limit: 120 },
      ]);
      this.sendToRelay(entry, [
        'REQ',
        'folio-my-cinv',
        { kinds: [KIND_PROFILE_SNAPSHOT], '#t': [coopInviteTopic(this.playerId)], limit: 50 },
      ]);
      this.sendToRelay(entry, [
        'REQ',
        'folio-my-gb',
        { kinds: [KIND_PROFILE_SNAPSHOT], '#t': [guestbookTopic(this.playerId)], limit: 80 },
      ]);
      this.sendToRelay(entry, [
        'REQ',
        'folio-my-rx',
        { kinds: [KIND_PROFILE_SNAPSHOT], '#t': [reactionTopic(this.playerId)], limit: 150 },
      ]);
      if (this.friendIds.length > 0) {
        this.sendToRelay(entry, [
          'REQ',
          'folio-friend-circles',
          {
            kinds: [KIND_PROFILE_SNAPSHOT],
            '#d': this.friendIds.slice(0, MAX_SOCIAL_FRIENDS).map((id) => friendCircleDTag(id)),
            limit: MAX_SOCIAL_FRIENDS,
          },
        ]);
      }
      sent++;
    }
    void this.publishFriendCircle(this.friendIds, false);
    this.schedulePersistentFriendBackfill();
    return sent > 0;
  }

  private enqueueMissingFriendBackfill() {
    for (const fid of this.friendIds) {
      if (!fid || fid === this.playerId) continue;
      if (this.backfilledFriendTargets.has(fid)) continue;
      if (!this.backfillQueue.includes(fid)) {
        this.backfillQueue.push(fid);
      }
    }
  }

  private schedulePersistentFriendBackfill() {
    if (this.disposed || this.backfillTimer) return;
    this.enqueueMissingFriendBackfill();
    if (this.backfillQueue.length === 0) return;
    if (!this.keypair || !this.snapshot || !this.relays.some((r) => r.open)) return;

    this.backfillTimer = window.setTimeout(() => {
      this.backfillTimer = 0;
      void this.processNextBackfill();
    }, 450);
  }

  private async processNextBackfill() {
    if (this.disposed || !this.keypair || !this.snapshot) return;
    if (!this.relays.some((r) => r.open)) return;

    while (this.backfillQueue.length > 0) {
      const nextId = this.backfillQueue.shift()!;
      if (!nextId || nextId === this.playerId || this.backfilledFriendTargets.has(nextId)) {
        continue;
      }
      const addedAt = this.friendAddedAtMap.get(nextId);
      const ok = await this.publishPersistentFriendAddedRecord(nextId, addedAt);
      if (ok) {
        this.backfilledFriendTargets.add(nextId);
        saveBackfilledFriendSet(this.playerId, this.backfilledFriendTargets);
      }
      break;
    }

    if (!this.disposed && this.backfillQueue.length > 0) {
      this.backfillTimer = window.setTimeout(() => {
        this.backfillTimer = 0;
        void this.processNextBackfill();
      }, 350);
    }
  }

  private syncFriendSubscriptions() {
    if (!this.playerId) return;
    const since = Math.max(0, nowSec() - 45);
    const watchTopics = [
      presenceTopic(this.playerId),
      ...this.friendIds.slice(0, 100).map((id) => presenceTopic(id)),
    ];
    const hitTopics = [
      hitTopic(this.playerId),
      ...this.friendIds.slice(0, 60).map((id) => hitTopic(id)),
    ];
    for (const entry of this.relays) {
      if (!entry.open) continue;
      this.sendToRelay(entry, ['CLOSE', 'folio-presence']);
      this.sendToRelay(entry, [
        'REQ',
        'folio-presence',
        { kinds: [KIND_EPHEMERAL_SIGNAL], '#t': watchTopics, since },
      ]);
      this.sendToRelay(entry, ['CLOSE', 'folio-hits']);
      this.sendToRelay(entry, [
        'REQ',
        'folio-hits',
        { kinds: [KIND_PROFILE_SNAPSHOT], '#t': hitTopics, limit: 60 },
      ]);
      this.sendToRelay(entry, ['CLOSE', 'folio-friend-circles']);
      if (this.friendIds.length > 0) {
        this.sendToRelay(entry, [
          'REQ',
          'folio-friend-circles',
          {
            kinds: [KIND_PROFILE_SNAPSHOT],
            '#d': this.friendIds.slice(0, MAX_SOCIAL_FRIENDS).map((id) => friendCircleDTag(id)),
            limit: MAX_SOCIAL_FRIENDS,
          },
        ]);
      }
    }
  }

  updateFriendIds(friendIds: string[], friendAddedAt: Record<string, number> = {}) {
    const clean = Array.from(
      new Set(friendIds.map((id) => normalizeFriendCode(id)).filter((id) => id && id !== this.playerId))
    );
    for (const [rawFid, ts] of Object.entries(friendAddedAt)) {
      const cleanFid = normalizeFriendCode(rawFid);
      if (cleanFid && typeof ts === 'number' && Number.isFinite(ts) && ts > 0) {
        this.friendAddedAtMap.set(cleanFid, ts);
      }
    }
    const prevKey = this.friendIds.join(',');
    const nextKey = clean.join(',');
    if (prevKey === nextKey) return;
    const added = clean.filter((id) => !this.friendIds.includes(id));
    this.friendIds = clean;
    this.syncFriendSubscriptions();
    void this.publishFriendCircle(this.friendIds, false);
    this.schedulePersistentFriendBackfill();
    for (const id of added) {
      void this.probeFriendPresence(id);
    }
  }

  private async signAndBroadcastEvent(
    kind: number,
    tags: string[][],
    contentObj: unknown,
    allowWhileDisposed = false
  ): Promise<boolean> {
    if ((this.disposed && !allowWhileDisposed) || !this.keypair) return false;
    const content = JSON.stringify(contentObj);
    if (textEncoder.encode(content).byteLength > MAX_NOSTR_CONTENT_BYTES) return false;

    const unsigned = {
      kind,
      tags,
      created_at: nowSec(),
      content,
      pubkey: this.keypair.pubkey,
    };
    const id = await computeEventIdHex(unsigned);
    const sig = toHex(await schnorr.signAsync(fromHex(id), this.keypair.secretKey));
    const evt: NostrEvent = { ...unsigned, id, sig };
    this.rememberEventId(id);
    return this.broadcastFrame(['EVENT', evt]) > 0;
  }

  async publishProfileSnapshot(snapshot: PublicProfileSnapshot, force = false): Promise<boolean> {
    this.snapshot = snapshot;
    const pid = normalizeFriendCode(snapshot.playerId);
    if (!pid || !this.keypair) return false;
    const clean = sanitizePublicProfileSnapshot(snapshot);
    if (!clean) return false;
    const jsonKey = JSON.stringify({ ...clean, updatedAt: 0 });
    if (!force && jsonKey === this.lastPublishedProfileJson) {
      return true;
    }
    const tags: string[][] = [['d', profileDTag(pid)]];
    if (clean.discoverableInExplore) {
      tags.push(['t', EXPLORE_DISCOVERY_TAG]);
    }
    const ok = await this.signAndBroadcastEvent(
      KIND_PROFILE_SNAPSHOT,
      tags,
      clean
    );
    if (ok) {
      this.lastPublishedProfileJson = jsonKey;
    }
    return ok;
  }

  async publishFriendCircle(friendIds: readonly string[], force = false): Promise<boolean> {
    if (!this.playerId || !this.keypair) return false;
    const sortedUnique = Array.from(
      new Set(
        friendIds
          .map((id) => normalizeFriendCode(id))
          .filter((id) => id && id !== this.playerId)
      )
    )
      .sort()
      .slice(0, MAX_SOCIAL_FRIENDS);
    const circleKey = sortedUnique.join(',');
    if (!force && circleKey === this.lastPublishedCircleKey) {
      return true;
    }
    const payload: FriendCircleRecord = {
      playerId: this.playerId,
      friendIds: sortedUnique,
      updatedAt: Date.now(),
    };
    const ok = await this.signAndBroadcastEvent(
      KIND_PROFILE_SNAPSHOT,
      [['d', friendCircleDTag(this.playerId)]],
      payload
    );
    if (ok) {
      this.lastPublishedCircleKey = circleKey;
    }
    return ok;
  }

  async publishPresence(online: boolean, allowWhileDisposed = false): Promise<boolean> {
    if (!this.playerId || !this.keypair) return false;
    const payload: PresencePayload = {
      type: 'presence',
      playerId: this.playerId,
      online,
      lastSeenAt: Date.now(),
      profileUpdatedAt: this.snapshot?.updatedAt ?? 0,
    };
    return this.signAndBroadcastEvent(
      KIND_EPHEMERAL_SIGNAL,
      [['t', presenceTopic(this.playerId)]],
      payload,
      allowWhileDisposed
    );
  }

  async probeFriendPresence(friendId: string): Promise<void> {
    const target = normalizeFriendCode(friendId);
    if (!target || target === this.playerId) return;
    const payload: PresenceProbePayload = {
      type: 'presence_probe',
      fromId: this.playerId,
    };
    await this.signAndBroadcastEvent(
      KIND_EPHEMERAL_SIGNAL,
      [['t', presenceTopic(target)]],
      payload
    );
  }

  probeAllFriends() {
    for (const id of this.friendIds.slice(0, 40)) {
      void this.probeFriendPresence(id);
    }
  }

  async lookupProfile(
    rawTargetCode: string
  ): Promise<{ profile: PublicProfileSnapshot; createdAt: number; pubkey: string } | null> {
    const targetCode = normalizeFriendCode(rawTargetCode);
    if (!targetCode || !isValidFriendCode(targetCode)) return null;

    const subId = `fp_${++this.lookupSeq}`;
    return new Promise((resolve) => {
      const finish = () => {
        const current = this.pendingLookups.get(subId);
        if (!current) return;
        this.pendingLookups.delete(subId);
        window.clearTimeout(current.timer);
        this.broadcastFrame(['CLOSE', subId]);
        resolve(current.best);
      };

      const timer = window.setTimeout(finish, PROFILE_LOOKUP_TIMEOUT_MS);
      const pending: PendingProfileLookup = {
        subId,
        targetCode,
        resolve,
        best: null,
        timer,
        eoseCount: 0,
      };
      this.pendingLookups.set(subId, pending);

      const sent = this.broadcastFrame([
        'REQ',
        subId,
        { kinds: [KIND_PROFILE_SNAPSHOT], '#d': [profileDTag(targetCode)], limit: 5 },
      ]);
      if (sent === 0) {
        finish();
      }
    });
  }

  private async publishPersistentFriendAddedRecord(
    targetCode: string,
    createdAtOverride?: number
  ): Promise<boolean> {
    const cleanTarget = normalizeFriendCode(targetCode);
    if (!cleanTarget || cleanTarget === this.playerId || !this.snapshot) return false;
    const cleanSnap = sanitizePublicProfileSnapshot(this.snapshot);
    if (!cleanSnap) return false;
    const createdAt =
      typeof createdAtOverride === 'number' && Number.isFinite(createdAtOverride) && createdAtOverride > 0
        ? Math.floor(createdAtOverride)
        : Date.now();
    const payload: FriendNoticeWirePayload = {
      type: 'friend_added_you',
      noticeId: randomId('fadd'),
      from: extractPublicProfileSummary(cleanSnap),
      createdAt,
    };
    return this.signAndBroadcastEvent(
      KIND_PROFILE_SNAPSHOT,
      [
        ['d', `folio-fadd1-${this.playerId}-to-${cleanTarget}`],
        ['t', friendAddedTopic(cleanTarget)],
      ],
      payload
    );
  }

  async sendFriendAddedNotice(targetCode: string): Promise<boolean> {
    const cleanTarget = normalizeFriendCode(targetCode);
    if (!cleanTarget || cleanTarget === this.playerId || !this.snapshot) return false;
    const cleanSnap = sanitizePublicProfileSnapshot(this.snapshot);
    if (!cleanSnap) return false;
    const payload: FriendNoticeWirePayload = {
      type: 'friend_added_you',
      noticeId: randomId('fadd'),
      from: extractPublicProfileSummary(cleanSnap),
      createdAt: Date.now(),
    };
    const [ephemeralOk, persistentOk] = await Promise.all([
      this.signAndBroadcastEvent(
        KIND_EPHEMERAL_SIGNAL,
        [['t', inboxTopic(cleanTarget)]],
        payload
      ),
      this.signAndBroadcastEvent(
        KIND_PROFILE_SNAPSHOT,
        [
          ['d', `folio-fadd1-${this.playerId}-to-${cleanTarget}`],
          ['t', friendAddedTopic(cleanTarget)],
        ],
        payload
      ),
    ]);
    if (persistentOk) {
      this.backfilledFriendTargets.add(cleanTarget);
      saveBackfilledFriendSet(this.playerId, this.backfilledFriendTargets);
    }
    return ephemeralOk || persistentOk;
  }

  async sendTradeInvite(targetCode: string, rawRoomCode: string): Promise<string | null> {
    const cleanTarget = normalizeFriendCode(targetCode);
    const cleanRoom = normalizeRoomCode(rawRoomCode);
    if (!cleanTarget || cleanTarget === this.playerId || cleanRoom.length < 4 || !this.snapshot) {
      return null;
    }
    const cleanSnap = sanitizePublicProfileSnapshot(this.snapshot);
    if (!cleanSnap) return null;
    const now = Date.now();
    const inviteId = randomId('inv');
    const payload: TradeInviteWirePayload = {
      type: 'trade_invite',
      inviteId,
      roomCode: cleanRoom,
      from: extractPublicProfileSummary(cleanSnap),
      createdAt: now,
      expiresAt: now + SOCIAL_INVITE_TTL_MS,
    };
    const ok = await this.signAndBroadcastEvent(
      KIND_EPHEMERAL_SIGNAL,
      [['t', inboxTopic(cleanTarget)]],
      payload
    );
    return ok ? inviteId : null;
  }

  async respondTradeInvite(
    inviteId: string,
    targetCode: string,
    rawRoomCode: string,
    accepted: boolean
  ): Promise<boolean> {
    const cleanTarget = normalizeFriendCode(targetCode);
    const cleanRoom = normalizeRoomCode(rawRoomCode);
    if (!cleanTarget || !inviteId || cleanRoom.length < 4) return false;
    const payload: TradeInviteResponseWirePayload = {
      type: 'trade_invite_response',
      inviteId: sanitizeText(inviteId, 64),
      targetCode: this.playerId,
      targetName: sanitizeText(this.snapshot?.username || 'Coleccionista', 24) || 'Coleccionista',
      roomCode: cleanRoom,
      accepted: Boolean(accepted),
    };
    return this.signAndBroadcastEvent(
      KIND_EPHEMERAL_SIGNAL,
      [['t', inboxTopic(cleanTarget)]],
      payload
    );
  }

  async sendChatMessage(
    targetCode: string,
    rawText: string,
    card?: OwnedCardInstance | null,
    createdAtOverride?: number
  ): Promise<ChatMessagePayload | null> {
    const cleanTarget = normalizeFriendCode(targetCode);
    if (!cleanTarget || cleanTarget === this.playerId || !this.snapshot) return null;
    const cleanSnap = sanitizePublicProfileSnapshot(this.snapshot);
    if (!cleanSnap) return null;

    const cleanCard = card ? sanitizeCardSnapshot(card) : null;
    const createdAt =
      typeof createdAtOverride === 'number' && Number.isFinite(createdAtOverride) && createdAtOverride > 0
        ? Math.floor(createdAtOverride)
        : Date.now();
    const candidate = sanitizeChatMessage({
      id: randomId('msg'),
      fromId: this.playerId,
      toId: cleanTarget,
      text: rawText,
      card: cleanCard,
      createdAt,
      senderSummary: extractPublicProfileSummary(cleanSnap),
    });
    if (!candidate) return null;

    const payload: ChatMessageWirePayload = {
      type: 'chat_message',
      message: candidate,
    };
    const ok = await this.signAndBroadcastEvent(
      KIND_EPHEMERAL_SIGNAL,
      [['t', inboxTopic(cleanTarget)]],
      payload
    );
    return ok ? candidate : null;
  }

  async sendChatReaction(
    targetCode: string,
    messageId: string,
    rawEmoji: string,
    updatedAt = Date.now()
  ): Promise<ChatMessageReactionEvent | null> {
    const cleanTarget = normalizeFriendCode(targetCode);
    if (!cleanTarget || cleanTarget === this.playerId || !this.keypair) return null;
    const cleanEvent = sanitizeChatReactionEvent({
      messageId,
      targetCode: cleanTarget,
      fromId: this.playerId,
      emoji: rawEmoji,
      updatedAt,
    });
    if (!cleanEvent) return null;

    const ephemeralPayload: ChatReactionWirePayload = {
      type: 'chat_reaction',
      reaction: cleanEvent,
    };
    const [ephemeralOk, persistentOk] = await Promise.all([
      this.signAndBroadcastEvent(
        KIND_EPHEMERAL_SIGNAL,
        [['t', inboxTopic(cleanTarget)]],
        ephemeralPayload
      ),
      this.signAndBroadcastEvent(
        KIND_PROFILE_SNAPSHOT,
        [
          ['d', `folio-crx1-${cleanEvent.messageId}-${this.playerId}`],
          ['t', chatReactionTopic(cleanTarget)],
        ],
        ephemeralPayload
      ),
    ]);
    return ephemeralOk || persistentOk ? cleanEvent : null;
  }

  async publishReaction(
    targetCode: string,
    reactions: ShowcaseReactionId[]
  ): Promise<boolean> {
    const cleanTarget = normalizeFriendCode(targetCode);
    if (!cleanTarget || cleanTarget === this.playerId || !this.keypair) return false;
    const valid = Array.from(new Set(reactions.filter((r) => isValidReactionId(r))));
    const payload = {
      type: 'showcase_reaction',
      targetCode: cleanTarget,
      fromId: this.playerId,
      reactions: valid,
      updatedAt: Date.now(),
    };
    return this.signAndBroadcastEvent(
      KIND_PROFILE_SNAPSHOT,
      [
        ['d', `folio-rx1-${cleanTarget}-${this.playerId}`],
        ['t', reactionTopic(cleanTarget)],
      ],
      payload
    );
  }

  async fetchReactionsFor(
    targetCode: string
  ): Promise<Array<{ fromId: string; reactions: ShowcaseReactionId[]; updatedAt: number }>> {
    const cleanTarget = normalizeFriendCode(targetCode);
    if (!cleanTarget) return [];
    const subId = `rx_${++this.lookupSeq}`;
    return new Promise((resolve) => {
      const finish = () => {
        const current = this.pendingListLookups.get(subId);
        if (!current) return;
        this.pendingListLookups.delete(subId);
        window.clearTimeout(current.timer);
        this.broadcastFrame(['CLOSE', subId]);
        resolve(
          Array.from(
            current.items.values() as Iterable<{
              fromId: string;
              reactions: ShowcaseReactionId[];
              updatedAt: number;
            }>
          )
        );
      };
      const timer = window.setTimeout(finish, PROFILE_LOOKUP_TIMEOUT_MS);
      this.pendingListLookups.set(subId, {
        subId,
        kindTag: 'rx',
        targetCode: cleanTarget,
        items: new Map(),
        resolve: resolve as (items: unknown[]) => void,
        timer,
        eoseCount: 0,
      });
      const sent = this.broadcastFrame([
        'REQ',
        subId,
        { kinds: [KIND_PROFILE_SNAPSHOT], '#t': [reactionTopic(cleanTarget)], limit: 150 },
      ]);
      if (sent === 0) finish();
    });
  }

  async publishGuestbookNote(
    targetCode: string,
    rawText: string
  ): Promise<GuestbookNote | null> {
    const cleanTarget = normalizeFriendCode(targetCode);
    if (!cleanTarget || cleanTarget === this.playerId || !this.snapshot || !this.keypair) {
      return null;
    }
    const note = sanitizeGuestbookNote({
      id: randomId('gb'),
      fromId: this.playerId,
      fromName: this.snapshot.username || 'Coleccionista',
      text: rawText,
      createdAt: Date.now(),
    });
    if (!note) return null;

    const weekKey = getGuestbookWeekKey(note.createdAt);
    const ok = await this.signAndBroadcastEvent(
      KIND_PROFILE_SNAPSHOT,
      [
        ['d', `folio-gb1-${cleanTarget}-${this.playerId}-${weekKey}`],
        ['t', guestbookTopic(cleanTarget)],
      ],
      note
    );
    return ok ? note : null;
  }

  async fetchGuestbookFor(targetCode: string): Promise<GuestbookNote[]> {
    const cleanTarget = normalizeFriendCode(targetCode);
    if (!cleanTarget) return [];
    const subId = `gb_${++this.lookupSeq}`;
    return new Promise((resolve) => {
      const finish = () => {
        const current = this.pendingListLookups.get(subId);
        if (!current) return;
        this.pendingListLookups.delete(subId);
        window.clearTimeout(current.timer);
        this.broadcastFrame(['CLOSE', subId]);
        const sorted = Array.from(current.items.values() as Iterable<GuestbookNote>).sort(
          (a, b) => b.createdAt - a.createdAt
        );
        resolve(sorted);
      };
      const timer = window.setTimeout(finish, PROFILE_LOOKUP_TIMEOUT_MS);
      this.pendingListLookups.set(subId, {
        subId,
        kindTag: 'gb',
        targetCode: cleanTarget,
        items: new Map(),
        resolve: resolve as (items: unknown[]) => void,
        timer,
        eoseCount: 0,
      });
      const sent = this.broadcastFrame([
        'REQ',
        subId,
        { kinds: [KIND_PROFILE_SNAPSHOT], '#t': [guestbookTopic(cleanTarget)], limit: 60 },
      ]);
      if (sent === 0) finish();
    });
  }

  async publishFriendGift(gift: FriendGiftPayload): Promise<FriendGiftPayload | null> {
    if (!this.playerId || !this.keypair) return null;
    const clean = sanitizeFriendGift(gift);
    if (!clean || clean.fromId !== this.playerId) return null;
    const ok = await this.signAndBroadcastEvent(
      KIND_PROFILE_SNAPSHOT,
      [
        ['d', `folio-gift1-${clean.id}`],
        ['t', giftTopic(clean.toId)],
      ],
      clean
    );
    return ok ? clean : null;
  }

  async publishFriendGiftOpened(receipt: FriendGiftOpenedReceipt): Promise<boolean> {
    if (!this.playerId || !this.keypair) return false;
    const clean = sanitizeFriendGiftOpenedReceipt(receipt);
    if (!clean || clean.openerId !== this.playerId || clean.fromId === this.playerId) return false;
    const wirePayload: FriendGiftOpenedWirePayload = {
      type: 'gift_opened',
      receipt: clean,
    };
    const [ephemeralOk, persistentOk] = await Promise.all([
      this.signAndBroadcastEvent(
        KIND_EPHEMERAL_SIGNAL,
        [['t', inboxTopic(clean.fromId)]],
        wirePayload
      ),
      this.signAndBroadcastEvent(
        KIND_PROFILE_SNAPSHOT,
        [
          ['d', `folio-giftopen1-${clean.giftId}-${this.playerId}`],
          ['t', giftOpenedTopic(clean.fromId)],
        ],
        wirePayload
      ),
    ]);
    return ephemeralOk || persistentOk;
  }

  async publishHitEvent(hit: HitEventPayload): Promise<HitEventPayload | null> {
    if (!this.playerId || !this.keypair) return null;
    const clean = sanitizeHitEvent(hit);
    if (!clean || clean.playerId !== this.playerId) return null;
    const ok = await this.signAndBroadcastEvent(
      KIND_PROFILE_SNAPSHOT,
      [
        ['d', `folio-hit1-${clean.id}`],
        ['t', hitTopic(this.playerId)],
      ],
      clean
    );
    return ok ? clean : null;
  }

  async publishHitReaction(hitId: string, reactions: HitReactionId[]): Promise<boolean> {
    if (!this.playerId || !this.keypair || !hitId) return false;
    const cleanRx = Array.from(new Set(reactions.filter((r) => isValidHitReactionId(r))));
    return this.signAndBroadcastEvent(
      KIND_PROFILE_SNAPSHOT,
      [
        ['d', `folio-hrx1-${hitId}-${this.playerId}`],
        ['t', hitReactionTopic(hitId)],
      ],
      { hitId, fromId: this.playerId, reactions: cleanRx, updatedAt: Date.now() }
    );
  }

  async fetchHitReactions(
    hitId: string
  ): Promise<Array<{ hitId: string; fromId: string; reactions: HitReactionId[]; updatedAt: number }>> {
    if (!hitId) return [];
    const subId = `hrx_${++this.lookupSeq}`;
    return new Promise((resolve) => {
      const finish = () => {
        const current = this.pendingListLookups.get(subId);
        if (!current) return;
        this.pendingListLookups.delete(subId);
        window.clearTimeout(current.timer);
        this.broadcastFrame(['CLOSE', subId]);
        resolve(
          Array.from(
            current.items.values() as Iterable<{
              hitId: string;
              fromId: string;
              reactions: HitReactionId[];
              updatedAt: number;
            }>
          )
        );
      };
      const timer = window.setTimeout(finish, 2800);
      this.pendingListLookups.set(subId, {
        subId,
        kindTag: 'hrx',
        targetCode: hitId,
        items: new Map(),
        resolve: resolve as (items: unknown[]) => void,
        timer,
        eoseCount: 0,
      });
      const sent = this.broadcastFrame([
        'REQ',
        subId,
        { kinds: [KIND_PROFILE_SNAPSHOT], '#t': [hitReactionTopic(hitId)], limit: 60 },
      ]);
      if (sent === 0) finish();
    });
  }

  async publishCoopContribution(contrib: CoopMemberContribution): Promise<boolean> {
    if (!this.playerId || !this.keypair) return false;
    const clean = sanitizeCoopContribution(contrib);
    if (!clean || clean.playerId !== this.playerId) return false;
    return this.signAndBroadcastEvent(
      KIND_PROFILE_SNAPSHOT,
      [
        ['d', `folio-coop1-${clean.boardId}-${this.playerId}`],
        ['t', coopBoardTopic(clean.boardId)],
      ],
      clean
    );
  }

  async publishCoopInvite(targetCode: string, invite: CoopBoardInvite): Promise<boolean> {
    const cleanTarget = normalizeFriendCode(targetCode);
    if (!cleanTarget || cleanTarget === this.playerId || !this.keypair) return false;
    const clean = sanitizeCoopInvite(invite);
    if (!clean) return false;
    return this.signAndBroadcastEvent(
      KIND_PROFILE_SNAPSHOT,
      [
        ['d', `folio-cinv1-${clean.boardId}-${cleanTarget}`],
        ['t', coopInviteTopic(cleanTarget)],
      ],
      clean
    );
  }

  async fetchCoopBoard(rawBoardId: string): Promise<CoopMemberContribution[]> {
    const boardId = normalizeCoopBoardId(rawBoardId);
    if (!boardId) return [];
    const subId = `coop_${++this.lookupSeq}`;
    return new Promise((resolve) => {
      const finish = () => {
        const current = this.pendingListLookups.get(subId);
        if (!current) return;
        this.pendingListLookups.delete(subId);
        window.clearTimeout(current.timer);
        this.broadcastFrame(['CLOSE', subId]);
        resolve(Array.from(current.items.values() as Iterable<CoopMemberContribution>));
      };
      const timer = window.setTimeout(finish, PROFILE_LOOKUP_TIMEOUT_MS);
      this.pendingListLookups.set(subId, {
        subId,
        kindTag: 'coop',
        targetCode: boardId,
        items: new Map(),
        resolve: resolve as (items: unknown[]) => void,
        timer,
        eoseCount: 0,
      });
      const sent = this.broadcastFrame([
        'REQ',
        subId,
        { kinds: [KIND_PROFILE_SNAPSHOT], '#t': [coopBoardTopic(boardId)], limit: 20 },
      ]);
      if (sent === 0) finish();
    });
  }

  async discoverRandomProfile(
    excludeIds: readonly string[] = []
  ): Promise<{ profile: PublicProfileSnapshot; createdAt: number; pubkey: string } | null> {
    const subId = `ex_${++this.lookupSeq}`;
    const excludeSet = new Set(
      [this.playerId, ...excludeIds.map((id) => normalizeFriendCode(id))].filter(Boolean)
    );
    return new Promise((resolve) => {
      const finish = () => {
        const current = this.pendingExploreLookups.get(subId);
        if (!current) return;
        this.pendingExploreLookups.delete(subId);
        window.clearTimeout(current.timer);
        this.broadcastFrame(['CLOSE', subId]);
        const pool = Array.from(current.results.values());
        if (pool.length === 0) {
          resolve(null);
          return;
        }
        const preferred = pool.filter((item) => !current.excludeSet.has(item.profile.playerId));
        const pickFrom = preferred.length > 0 ? preferred : pool.filter((i) => i.profile.playerId !== this.playerId);
        if (pickFrom.length === 0) {
          resolve(null);
          return;
        }
        resolve(pickFrom[Math.floor(Math.random() * pickFrom.length)]);
      };
      const timer = window.setTimeout(finish, 3200);
      this.pendingExploreLookups.set(subId, {
        subId,
        excludeSet,
        results: new Map(),
        resolve,
        timer,
        eoseCount: 0,
      });
      const sent = this.broadcastFrame([
        'REQ',
        subId,
        { kinds: [KIND_PROFILE_SNAPSHOT], '#t': [EXPLORE_DISCOVERY_TAG], limit: 50 },
      ]);
      if (sent === 0) finish();
    });
  }

  private handleRelayMessage(raw: string) {
    if (!raw || raw.length > MAX_NOSTR_CONTENT_BYTES + 4096) return;
    let frame: unknown;
    try {
      frame = JSON.parse(raw);
    } catch {
      return;
    }
    if (!Array.isArray(frame)) return;
    const kind = frame[0];

    if (kind === 'EOSE' && typeof frame[1] === 'string') {
      const subId = frame[1];
      const lookup = this.pendingLookups.get(subId);
      if (lookup) {
        lookup.eoseCount += 1;
        if (lookup.best) {
          this.pendingLookups.delete(lookup.subId);
          window.clearTimeout(lookup.timer);
          this.broadcastFrame(['CLOSE', lookup.subId]);
          lookup.resolve(lookup.best);
        } else if (lookup.eoseCount >= Math.max(2, Math.ceil(this.relays.filter((r) => r.open).length * 0.6))) {
          this.pendingLookups.delete(lookup.subId);
          window.clearTimeout(lookup.timer);
          this.broadcastFrame(['CLOSE', lookup.subId]);
          lookup.resolve(null);
        }
        return;
      }
      const exLookup = this.pendingExploreLookups.get(subId);
      if (exLookup) {
        exLookup.eoseCount += 1;
        if (exLookup.eoseCount >= Math.max(2, Math.ceil(this.relays.filter((r) => r.open).length * 0.65))) {
          this.pendingExploreLookups.delete(exLookup.subId);
          window.clearTimeout(exLookup.timer);
          this.broadcastFrame(['CLOSE', exLookup.subId]);
          const pool = Array.from(exLookup.results.values());
          const preferred = pool.filter((item) => !exLookup.excludeSet.has(item.profile.playerId));
          const pickFrom = preferred.length > 0 ? preferred : pool.filter((i) => i.profile.playerId !== this.playerId);
          exLookup.resolve(pickFrom.length > 0 ? pickFrom[Math.floor(Math.random() * pickFrom.length)] : null);
        }
        return;
      }
      const listLookup = this.pendingListLookups.get(subId);
      if (listLookup) {
        listLookup.eoseCount += 1;
        if (listLookup.eoseCount >= Math.max(2, Math.ceil(this.relays.filter((r) => r.open).length * 0.65))) {
          this.pendingListLookups.delete(listLookup.subId);
          window.clearTimeout(listLookup.timer);
          this.broadcastFrame(['CLOSE', listLookup.subId]);
          const arr = Array.from(listLookup.items.values());
          if (listLookup.kindTag === 'gb') {
            (arr as GuestbookNote[]).sort((a, b) => b.createdAt - a.createdAt);
          }
          listLookup.resolve(arr);
        }
      }
      return;
    }

    if (kind !== 'EVENT' || typeof frame[1] !== 'string') return;
    const subId = frame[1];
    const rawEvt = frame[2];
    if (!hasValidEventShape(rawEvt)) return;

    if (subId.startsWith('fp_')) {
      void this.handleProfileLookupEvent(subId, rawEvt);
      return;
    }
    if (subId.startsWith('ex_')) {
      void this.handleExploreLookupEvent(subId, rawEvt);
      return;
    }
    if (
      subId.startsWith('gb_') ||
      subId.startsWith('rx_') ||
      subId.startsWith('coop_') ||
      subId.startsWith('hrx_') ||
      subId === 'folio-my-gb' ||
      subId === 'folio-my-rx' ||
      subId === 'folio-my-gifts' ||
      subId === 'folio-my-giftopen' ||
      subId === 'folio-my-cinv' ||
      subId === 'folio-my-fadd' ||
      subId === 'folio-my-crx' ||
      subId === 'folio-hits' ||
      subId === 'folio-friend-circles'
    ) {
      void this.handleExtrasEvent(subId, rawEvt);
      return;
    }

    if (!this.rememberEventId(rawEvt.id)) return;
    if (rawEvt.kind !== KIND_EPHEMERAL_SIGNAL) return;

    void this.handleSignalEvent(subId, rawEvt);
  }

  private async handleExploreLookupEvent(subId: string, evt: NostrEvent) {
    const lookup = this.pendingExploreLookups.get(subId);
    if (!lookup || evt.kind !== KIND_PROFILE_SNAPSHOT) return;
    if (!(await verifyEventAuthenticity(evt))) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(evt.content);
    } catch {
      return;
    }
    const clean = sanitizePublicProfileSnapshot(parsed);
    if (!clean || !clean.discoverableInExplore || clean.playerId === this.playerId) return;
    const prev = lookup.results.get(clean.playerId);
    if (!prev || evt.created_at > prev.createdAt) {
      lookup.results.set(clean.playerId, { profile: clean, createdAt: evt.created_at, pubkey: evt.pubkey });
    }
  }

  private async handleExtrasEvent(subId: string, evt: NostrEvent) {
    if (evt.kind !== KIND_PROFILE_SNAPSHOT) return;
    if (
      subId === 'folio-my-gb' ||
      subId === 'folio-my-rx' ||
      subId === 'folio-my-gifts' ||
      subId === 'folio-my-giftopen' ||
      subId === 'folio-my-cinv' ||
      subId === 'folio-my-fadd' ||
      subId === 'folio-my-crx' ||
      subId === 'folio-hits' ||
      subId === 'folio-friend-circles'
    ) {
      if (!this.rememberEventId(evt.id)) return;
    }
    if (!(await verifyEventAuthenticity(evt))) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(evt.content);
    } catch {
      return;
    }

    if (subId === 'folio-my-gifts') {
      const gift = sanitizeFriendGift(parsed);
      if (!gift || gift.toId !== this.playerId || gift.fromId === this.playerId) return;
      this.callbacks.onFriendGiftReceived?.(gift);
      return;
    }

    if (subId === 'folio-my-giftopen') {
      if (!parsed || typeof parsed !== 'object') return;
      const msg = parsed as Partial<FriendGiftOpenedWirePayload>;
      if (msg.type !== 'gift_opened') return;
      const receipt = sanitizeFriendGiftOpenedReceipt(msg.receipt);
      if (!receipt || receipt.fromId !== this.playerId || receipt.openerId === this.playerId) return;
      const knownOwner = this.friendOwnerPubkey.get(receipt.openerId);
      if (knownOwner && evt.pubkey !== knownOwner) return;
      if (!knownOwner) {
        this.friendOwnerPubkey.set(receipt.openerId, evt.pubkey);
      }
      this.callbacks.onFriendGiftOpened?.(receipt);
      return;
    }

    if (subId === 'folio-hits') {
      const hit = sanitizeHitEvent(parsed);
      if (!hit) return;
      this.callbacks.onHitEventReceived?.(hit);
      return;
    }

    if (subId === 'folio-my-cinv') {
      const inv = sanitizeCoopInvite(parsed);
      if (!inv || inv.fromId === this.playerId) return;
      this.callbacks.onCoopInviteReceived?.(inv);
      return;
    }

    if (subId === 'folio-my-crx') {
      if (!parsed || typeof parsed !== 'object') return;
      const msg = parsed as Partial<ChatReactionWirePayload>;
      if (msg.type !== 'chat_reaction') return;
      const cleanRx = sanitizeChatReactionEvent(msg.reaction);
      if (!cleanRx || cleanRx.targetCode !== this.playerId || cleanRx.fromId === this.playerId) return;
      const knownOwner = this.friendOwnerPubkey.get(cleanRx.fromId);
      if (knownOwner && evt.pubkey !== knownOwner) return;
      if (!knownOwner) {
        this.friendOwnerPubkey.set(cleanRx.fromId, evt.pubkey);
      }
      this.callbacks.onChatReaction?.(cleanRx);
      return;
    }

    if (subId === 'folio-my-fadd') {
      if (!parsed || typeof parsed !== 'object') return;
      const msg = parsed as Partial<FriendNoticeWirePayload>;
      if (msg.type !== 'friend_added_you') return;
      const summary = sanitizePublicProfileSummary(msg.from);
      if (!summary || summary.playerId === this.playerId) return;
      const createdAt = Number.isFinite(msg.createdAt)
        ? Number(msg.createdAt)
        : evt.created_at * 1000;
      this.callbacks.onPersistentFriendAdded?.({
        noticeId: sanitizeText(msg.noticeId, 64) || `fadd_${evt.id.slice(0, 16)}`,
        from: summary,
        createdAt,
      });
      return;
    }

    if (subId === 'folio-friend-circles') {
      const circle = sanitizeFriendCircleRecord(parsed);
      if (!circle || circle.playerId === this.playerId) return;
      if (!this.friendIds.includes(circle.playerId)) return;
      const dTag = getTagValue(evt.tags, 'd');
      if (dTag !== friendCircleDTag(circle.playerId)) return;
      const knownOwner = this.friendOwnerPubkey.get(circle.playerId);
      if (knownOwner && evt.pubkey !== knownOwner) return;
      if (!knownOwner) {
        this.friendOwnerPubkey.set(circle.playerId, evt.pubkey);
      }
      this.callbacks.onFriendCircle?.(circle);
      return;
    }

    if (subId.startsWith('coop_')) {
      const contrib = sanitizeCoopContribution(parsed);
      if (!contrib) return;
      const lookup = this.pendingListLookups.get(subId);
      if (lookup && lookup.kindTag === 'coop' && contrib.boardId === lookup.targetCode) {
        const prev = lookup.items.get(contrib.playerId) as CoopMemberContribution | undefined;
        if (!prev || contrib.updatedAt >= prev.updatedAt) {
          lookup.items.set(contrib.playerId, contrib);
        }
      }
      this.callbacks.onCoopContributionReceived?.(contrib);
      return;
    }

    if (subId.startsWith('hrx_')) {
      if (!parsed || typeof parsed !== 'object') return;
      const obj = parsed as Record<string, unknown>;
      const fromId = normalizeFriendCode(typeof obj.fromId === 'string' ? obj.fromId : '');
      const hitId = typeof obj.hitId === 'string' ? obj.hitId : '';
      if (!fromId || !hitId) return;
      const reactions = Array.isArray(obj.reactions)
        ? Array.from(new Set(obj.reactions.filter((r): r is HitReactionId => isValidHitReactionId(r))))
        : [];
      const updatedAt =
        typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
          ? Math.floor(obj.updatedAt)
          : evt.created_at * 1000;
      const record = { hitId, fromId, reactions, updatedAt };
      const lookup = this.pendingListLookups.get(subId);
      if (lookup && lookup.kindTag === 'hrx' && hitId === lookup.targetCode) {
        const prev = lookup.items.get(fromId) as { updatedAt: number } | undefined;
        if (!prev || updatedAt >= prev.updatedAt) {
          lookup.items.set(fromId, record);
        }
      }
      this.callbacks.onHitReactionReceived?.(record);
      return;
    }

    if (subId === 'folio-my-gb' || subId.startsWith('gb_')) {
      const note = sanitizeGuestbookNote(parsed);
      if (!note) return;
      if (subId === 'folio-my-gb') {
        if (note.fromId === this.playerId) return;
        this.callbacks.onGuestbookNoteReceived?.(note);
        return;
      }
      const lookup = this.pendingListLookups.get(subId);
      if (lookup && lookup.kindTag === 'gb') {
        const weekKey = `${note.fromId}:${getGuestbookWeekKey(note.createdAt)}`;
        const prev = lookup.items.get(weekKey) as GuestbookNote | undefined;
        if (!prev || note.createdAt < prev.createdAt) {
          lookup.items.set(weekKey, note);
        }
      }
      return;
    }

    if (subId === 'folio-my-rx' || subId.startsWith('rx_')) {
      if (!parsed || typeof parsed !== 'object') return;
      const obj = parsed as Record<string, unknown>;
      const fromId = normalizeFriendCode(typeof obj.fromId === 'string' ? obj.fromId : '');
      const targetCode = normalizeFriendCode(typeof obj.targetCode === 'string' ? obj.targetCode : '');
      if (!fromId || !targetCode || fromId === targetCode) return;
      const reactions = Array.isArray(obj.reactions)
        ? Array.from(new Set(obj.reactions.filter((r): r is ShowcaseReactionId => isValidReactionId(r))))
        : [];
      const updatedAt =
        typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
          ? Math.floor(obj.updatedAt)
          : evt.created_at * 1000;
      const record = { targetCode, fromId, reactions, updatedAt };
      if (subId === 'folio-my-rx') {
        if (targetCode !== this.playerId) return;
        this.callbacks.onReactionReceived?.(record);
        return;
      }
      const lookup = this.pendingListLookups.get(subId);
      if (lookup && lookup.kindTag === 'rx' && targetCode === lookup.targetCode) {
        const existing = lookup.items.get(fromId) as { updatedAt: number } | undefined;
        if (!existing || updatedAt >= existing.updatedAt) {
          lookup.items.set(fromId, record);
        }
      }
    }
  }

  private async handleProfileLookupEvent(subId: string, evt: NostrEvent) {
    const lookup = this.pendingLookups.get(subId);
    if (!lookup || evt.kind !== KIND_PROFILE_SNAPSHOT) return;
    const dTag = getTagValue(evt.tags, 'd');
    if (dTag !== profileDTag(lookup.targetCode)) return;
    if (!(await verifyEventAuthenticity(evt))) return;

    let parsed: unknown;
    try {
      parsed = JSON.parse(evt.content);
    } catch {
      return;
    }
    const clean = sanitizePublicProfileSnapshot(parsed);
    if (!clean || clean.playerId !== lookup.targetCode) return;

    const knownOwner = this.friendOwnerPubkey.get(clean.playerId);
    if (knownOwner && evt.pubkey !== knownOwner) return;

    if (!lookup.best || evt.created_at > lookup.best.createdAt) {
      lookup.best = { profile: clean, createdAt: evt.created_at, pubkey: evt.pubkey };
    }
  }

  private async handleSignalEvent(subId: string, evt: NostrEvent) {
    if (evt.pubkey === this.keypair?.pubkey) return;
    if (!(await verifyEventAuthenticity(evt))) return;

    let parsed: unknown;
    try {
      parsed = JSON.parse(evt.content);
    } catch {
      return;
    }
    if (!parsed || typeof parsed !== 'object') return;
    const msg = parsed as Partial<SignalPayload>;

    if (subId === 'folio-presence') {
      const topic = getTagValue(evt.tags, 't') || '';
      if (msg.type === 'presence_probe') {
        if (topic === presenceTopic(this.playerId)) {
          if (this.checkSenderRateLimit(`probe:${evt.pubkey}`)) {
            void this.publishPresence(true);
          }
        }
        return;
      }

      if (msg.type === 'presence') {
        const fid = normalizeFriendCode(typeof msg.playerId === 'string' ? msg.playerId : '');
        if (!fid || fid === this.playerId || topic !== presenceTopic(fid)) return;

        const knownOwner = this.friendOwnerPubkey.get(fid);
        if (knownOwner && evt.pubkey !== knownOwner) return;
        if (!knownOwner) {
          this.friendOwnerPubkey.set(fid, evt.pubkey);
        }

        const isOnline = Boolean(msg.online);
        const lastSeenAt = Number.isFinite(msg.lastSeenAt) ? Number(msg.lastSeenAt) : Date.now();
        if (isOnline) {
          this.friendLastHeartbeat.set(fid, Date.now());
          this.friendOnlineState.set(fid, true);
        } else {
          this.friendOnlineState.set(fid, false);
        }

        const profileUpdatedAt =
          typeof msg.profileUpdatedAt === 'number' && Number.isFinite(msg.profileUpdatedAt)
            ? msg.profileUpdatedAt
            : undefined;
        this.callbacks.onFriendPresence(fid, isOnline, lastSeenAt, profileUpdatedAt);

        const prevKnownTs = this.friendProfileCreatedAt.get(fid) ?? 0;
        if (isOnline && profileUpdatedAt && profileUpdatedAt > prevKnownTs) {
          this.friendProfileCreatedAt.set(fid, profileUpdatedAt);
          void this.refreshFriendProfile(fid);
        }
      }
      return;
    }

    if (subId === 'folio-inbox') {
      const topic = getTagValue(evt.tags, 't') || '';
      if (topic !== inboxTopic(this.playerId)) return;

      if (msg.type === 'friend_added_you') {
        const summary = sanitizePublicProfileSummary(msg.from);
        if (!summary || summary.playerId === this.playerId) return;
        if (!this.checkSenderRateLimit(`notice:${summary.playerId}`)) return;
        this.callbacks.onIncomingFriendNotice({
          noticeId: sanitizeText(msg.noticeId, 64) || randomId('fadd'),
          from: summary,
          createdAt: Number.isFinite(msg.createdAt) ? Number(msg.createdAt) : Date.now(),
        });
        return;
      }

      if (msg.type === 'trade_invite') {
        const summary = sanitizePublicProfileSummary(msg.from);
        const roomCode = normalizeRoomCode(typeof msg.roomCode === 'string' ? msg.roomCode : '');
        if (!summary || summary.playerId === this.playerId || roomCode.length < 4) return;
        if (!this.checkSenderRateLimit(`invite:${summary.playerId}`)) return;
        const invite: TradeInvitePayload = {
          inviteId: sanitizeText(msg.inviteId, 64) || randomId('inv'),
          roomCode,
          from: summary,
          createdAt: Number.isFinite(msg.createdAt) ? Number(msg.createdAt) : Date.now(),
          expiresAt: Number.isFinite(msg.expiresAt)
            ? Number(msg.expiresAt)
            : Date.now() + SOCIAL_INVITE_TTL_MS,
        };
        if (isInviteExpired(invite)) return;
        this.callbacks.onTradeInviteReceived(invite);
        return;
      }

      if (msg.type === 'trade_invite_response') {
        const targetCode = normalizeFriendCode(
          typeof msg.targetCode === 'string' ? msg.targetCode : ''
        );
        const roomCode = normalizeRoomCode(typeof msg.roomCode === 'string' ? msg.roomCode : '');
        if (!targetCode || roomCode.length < 4) return;
        this.callbacks.onTradeInviteStatus({
          inviteId: sanitizeText(msg.inviteId, 64),
          targetCode,
          targetName: sanitizeText(msg.targetName, 24) || 'Coleccionista',
          roomCode,
          status: msg.accepted ? 'accepted' : 'declined',
        });
        return;
      }

      if (msg.type === 'chat_message') {
        const cleanMsg = sanitizeChatMessage(msg.message);
        if (!cleanMsg) return;
        if (cleanMsg.toId !== this.playerId || cleanMsg.fromId === this.playerId) return;
        if (cleanMsg.senderSummary && cleanMsg.senderSummary.playerId !== cleanMsg.fromId) return;

        // Prevent spoofing from a different pubkey if we already pinned the friend's pubkey
        const knownOwner = this.friendOwnerPubkey.get(cleanMsg.fromId);
        if (knownOwner && evt.pubkey !== knownOwner) return;
        if (!knownOwner) {
          this.friendOwnerPubkey.set(cleanMsg.fromId, evt.pubkey);
        }

        if (!this.checkSenderRateLimit(`chat:${cleanMsg.fromId}`, 12)) return;

        // Receiving a live chat message also proves the sender is currently online
        this.friendLastHeartbeat.set(cleanMsg.fromId, Date.now());
        this.friendOnlineState.set(cleanMsg.fromId, true);
        this.callbacks.onFriendPresence(cleanMsg.fromId, true, Date.now());
        this.callbacks.onChatMessage?.(cleanMsg);
        return;
      }

      if (msg.type === 'chat_reaction') {
        const cleanRx = sanitizeChatReactionEvent(msg.reaction);
        if (!cleanRx || cleanRx.targetCode !== this.playerId || cleanRx.fromId === this.playerId) return;
        const knownOwner = this.friendOwnerPubkey.get(cleanRx.fromId);
        if (knownOwner && evt.pubkey !== knownOwner) return;
        if (!knownOwner) {
          this.friendOwnerPubkey.set(cleanRx.fromId, evt.pubkey);
        }
        if (!this.checkSenderRateLimit(`chatrx:${cleanRx.fromId}`, 24)) return;
        this.callbacks.onChatReaction?.(cleanRx);
        return;
      }

      if (msg.type === 'gift_opened') {
        const receipt = sanitizeFriendGiftOpenedReceipt(msg.receipt);
        if (!receipt || receipt.fromId !== this.playerId || receipt.openerId === this.playerId) return;
        const knownOwner = this.friendOwnerPubkey.get(receipt.openerId);
        if (knownOwner && evt.pubkey !== knownOwner) return;
        if (!knownOwner) {
          this.friendOwnerPubkey.set(receipt.openerId, evt.pubkey);
        }
        if (!this.checkSenderRateLimit(`giftopen:${receipt.openerId}`, 12)) return;
        this.callbacks.onFriendGiftOpened?.(receipt);
      }
    }
  }

  async refreshFriendProfile(friendId: string): Promise<PublicProfileSnapshot | null> {
    const cleanId = normalizeFriendCode(friendId);
    if (!cleanId) return null;
    const found = await this.lookupProfile(cleanId);
    if (!found) return null;
    const existingOwner = this.friendOwnerPubkey.get(cleanId);
    if (!existingOwner) {
      this.friendOwnerPubkey.set(cleanId, found.pubkey);
    }
    this.friendProfileCreatedAt.set(cleanId, found.profile.updatedAt);
    const isOnline = Boolean(this.friendOnlineState.get(cleanId));
    this.callbacks.onFriendProfile(cleanId, found.profile, isOnline);
    return found.profile;
  }

  isFriendOnline(friendId: string): boolean {
    const cleanId = normalizeFriendCode(friendId);
    return Boolean(cleanId && this.friendOnlineState.get(cleanId));
  }

  private sweepStaleFriends() {
    const now = Date.now();
    for (const fid of this.friendIds) {
      if (!this.friendOnlineState.get(fid)) continue;
      const last = this.friendLastHeartbeat.get(fid) ?? 0;
      if (now - last > PRESENCE_STALE_MS) {
        this.friendOnlineState.set(fid, false);
        this.callbacks.onFriendPresence(fid, false, last || now);
      }
    }
  }

  destroy() {
    if (this.disposed) return;
    const shouldSendGoodbye = Boolean(this.playerId && this.status === 'online' && this.keypair);
    this.disposed = true;
    if (this.heartbeatTimer) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = 0;
    }
    if (this.sweepTimer) {
      window.clearInterval(this.sweepTimer);
      this.sweepTimer = 0;
    }
    if (this.backfillTimer) {
      window.clearTimeout(this.backfillTimer);
      this.backfillTimer = 0;
    }
    this.backfillQueue = [];
    for (const lookup of this.pendingLookups.values()) {
      window.clearTimeout(lookup.timer);
      lookup.resolve(null);
    }
    this.pendingLookups.clear();
    for (const lookup of this.pendingExploreLookups.values()) {
      window.clearTimeout(lookup.timer);
      lookup.resolve(null);
    }
    this.pendingExploreLookups.clear();
    for (const lookup of this.pendingListLookups.values()) {
      window.clearTimeout(lookup.timer);
      lookup.resolve([]);
    }
    this.pendingListLookups.clear();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', this.onPageHide);
      window.removeEventListener('beforeunload', this.onPageHide);
    }

    const closeAllRelays = () => {
      for (const entry of this.relays) {
        entry.disposed = true;
        if (entry.reconnectTimer) {
          window.clearTimeout(entry.reconnectTimer);
          entry.reconnectTimer = 0;
        }
        try {
          entry.ws?.close();
        } catch {
          // Ignore close errors
        }
        entry.ws = null;
        entry.open = false;
      }
      this.relays.length = 0;
    };

    if (shouldSendGoodbye) {
      let closed = false;
      const finishClose = () => {
        if (closed) return;
        closed = true;
        closeAllRelays();
      };
      const safetyTimer = setTimeout(finishClose, 250);
      void this.publishPresence(false, true).finally(() => {
        setTimeout(() => {
          clearTimeout(safetyTimer);
          finishClose();
        }, 60);
      });
      return;
    }

    closeAllRelays();
  }
}
