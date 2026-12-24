import { useCallback, useEffect, useRef, useState } from 'react';
import {
  NostrSocialClient,
  type SocialTransportStatus,
} from '../services/nostrSocialClient';
import {
  getOrCreateSocialAuthSecret,
  loadCachedSocialFriends,
  loadChatHistory,
  loadFriendshipHub,
  loadSocialExtras,
  saveCachedSocialFriends,
  saveChatHistory,
  saveFriendshipHub,
  saveSocialExtras,
} from '../services/storageService';
import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { OwnedCardInstance } from '../types/cards';
import {
  appendGuestbookNote,
  createEmptyReactionCounts,
  getGuestbookWeekKey,
  isValidReactionId,
  sanitizeGuestbookNote,
  type GuestbookNote,
  type ReactionCountsMap,
  type ShowcaseReactionId,
} from '../utils/profileSocialExtras';
import {
  computeNextFriendGiftStreak,
  createEmptyWeeklyCounters,
  getIsoWeekKey,
  getLocalDateKey,
  MAX_COOP_BOARDS,
  MAX_PENDING_FRIEND_GIFTS,
  MAX_SENT_GIFT_OPENED_RECEIPTS,
  mergeHitsFeed,
  normalizeCoopBoardId,
  sanitizeCoopContribution,
  sanitizeCoopInvite,
  sanitizeFriendGift,
  sanitizeFriendGiftOpenedReceipt,
  sanitizeHitEvent,
  upsertCoopContribution,
  type CoopBoardInvite,
  type CoopBoardView,
  type CoopCardItem,
  type CoopMemberContribution,
  type FriendGiftMotifId,
  type FriendGiftOpenedReceipt,
  type FriendGiftPayload,
  type FriendGiftStreakEntry,
  type FriendshipWeeklyCounters,
  type HitEventPayload,
  type HitKind,
  type HitReactionId,
} from '../utils/friendshipHubLogic';
import {
  appendChatMessage,
  applyChatMessageReaction,
  deriveFriendOfFriendCandidates,
  extractPublicProfileSummary,
  isFriendOfFriendDiscoveryEnabled,
  isInviteExpired,
  isRecommendedSummaryIncomplete,
  isValidFriendCode,
  mergeRecommendedFriends,
  normalizeFriendCode,
  removeFriendRecord,
  sanitizeChatHistoryMap,
  sanitizeChatReactionEmoji,
  sanitizePublicProfileSnapshot,
  sanitizeRecommendedFriend,
  sortFriendsByPresence,
  updateFriendPresenceInList,
  upsertFriendRecord,
  upsertRecommendedFriend,
  type ChatMessagePayload,
  type FriendCircleRecord,
  type FriendRecord,
  type HydratedRecommendedProfile,
  type IncomingFriendNotice,
  type PublicProfileSnapshot,
  type PublicProfileSummary,
  type RecommendedFriendEntry,
  type TradeInvitePayload,
} from '../utils/socialLogic';
import { normalizeRoomCode } from '../utils/tradeRoomLogic';

export type SocialConnectionStatus = SocialTransportStatus;

interface UseSocialPresenceOptions {
  enabled: boolean;
  playerId: string;
  snapshot: PublicProfileSnapshot;
  onTradeInviteReceived?: (invite: TradeInvitePayload) => void;
  onTradeInviteStatus?: (event: {
    inviteId: string;
    targetCode: string;
    targetName: string;
    roomCode: string;
    status: 'sent' | 'offline' | 'accepted' | 'declined';
  }) => void;
  onFriendAddedByOther?: (notice: IncomingFriendNotice) => void;
  onChatMessageReceived?: (message: ChatMessagePayload, isConversationActive: boolean) => void;
  onGuestbookNoteReceived?: (note: GuestbookNote) => void;
  onReactionReceived?: (fromId: string, reactions: ShowcaseReactionId[]) => void;
  onFriendGiftReceived?: (gift: FriendGiftPayload) => void;
  onHitEventReceived?: (hit: HitEventPayload) => void;
  onCoopInviteReceived?: (invite: CoopBoardInvite) => void;
}

interface StoredSocialExtras {
  myGuestbookNotes: GuestbookNote[];
  deletedGuestbookIds: string[];
  receivedReactionsBySender: Record<string, { reactions: ShowcaseReactionId[]; updatedAt: number }>;
  sentReactionsByTarget: Record<string, ShowcaseReactionId[]>;
  sentGuestbookWeekByTarget: Record<string, string>;
  lastSeenGuestbookAt: number;
  lastSeenReactionAt: number;
  recommendedFriends: RecommendedFriendEntry[];
  dismissedRecommendedIds: string[];
}

const DEFAULT_STORED_EXTRAS: StoredSocialExtras = {
  myGuestbookNotes: [],
  deletedGuestbookIds: [],
  receivedReactionsBySender: {},
  sentReactionsByTarget: {},
  sentGuestbookWeekByTarget: {},
  lastSeenGuestbookAt: 0,
  lastSeenReactionAt: 0,
  recommendedFriends: [],
  dismissedRecommendedIds: [],
};

export interface StoredFriendshipHub {
  pendingGifts: FriendGiftPayload[];
  openedGiftIds: string[];
  sentGiftOpenedByGiftId: Record<string, FriendGiftOpenedReceipt>;
  pendingGiftOpenReceipts: FriendGiftOpenedReceipt[];
  hitsFeed: HitEventPayload[];
  hitReactionsByHit: Record<string, Record<string, HitReactionId[]>>;
  coopBoards: Record<string, CoopBoardView>;
  coopInvites: CoopBoardInvite[];
  giftStreakByFriend: Record<string, FriendGiftStreakEntry>;
  weekly: FriendshipWeeklyCounters;
  claimedMissionKeys: string[];
}

function createDefaultHub(): StoredFriendshipHub {
  return {
    pendingGifts: [],
    openedGiftIds: [],
    sentGiftOpenedByGiftId: {},
    pendingGiftOpenReceipts: [],
    hitsFeed: [],
    hitReactionsByHit: {},
    coopBoards: {},
    coopInvites: [],
    giftStreakByFriend: {},
    weekly: createEmptyWeeklyCounters(),
    claimedMissionKeys: [],
  };
}

function trimSentGiftOpenedMap(
  map: Record<string, FriendGiftOpenedReceipt>
): Record<string, FriendGiftOpenedReceipt> {
  const entries = Object.values(map);
  if (entries.length <= MAX_SENT_GIFT_OPENED_RECEIPTS) return map;
  entries.sort((a, b) => b.openedAt - a.openedAt);
  const next: Record<string, FriendGiftOpenedReceipt> = {};
  for (const item of entries.slice(0, MAX_SENT_GIFT_OPENED_RECEIPTS)) {
    next[item.giftId] = item;
  }
  return next;
}

function hydrateHub(): StoredFriendshipHub {
  const loaded = loadFriendshipHub<Partial<StoredFriendshipHub>>(createDefaultHub());
  const currentWeek = getIsoWeekKey();
  const weekly =
    loaded.weekly && loaded.weekly.weekKey === currentWeek
      ? {
          weekKey: currentWeek,
          tradesThisWeek: Math.max(0, Number(loaded.weekly.tradesThisWeek) || 0),
          profileReactionsThisWeek: Math.max(0, Number(loaded.weekly.profileReactionsThisWeek) || 0),
          giftsSentThisWeek: Math.max(0, Number(loaded.weekly.giftsSentThisWeek) || 0),
          hitReactionsThisWeek: Math.max(0, Number(loaded.weekly.hitReactionsThisWeek) || 0),
        }
      : createEmptyWeeklyCounters(currentWeek);

  const openedGiftIds = Array.isArray(loaded.openedGiftIds)
    ? Array.from(new Set(loaded.openedGiftIds.map(String))).slice(-150)
    : [];
  const openedSet = new Set(openedGiftIds);

  const pendingGifts: FriendGiftPayload[] = [];
  for (const raw of Array.isArray(loaded.pendingGifts) ? loaded.pendingGifts : []) {
    const clean = sanitizeFriendGift(raw);
    if (clean && !openedSet.has(clean.id)) pendingGifts.push(clean);
  }

  let sentGiftOpenedByGiftId: Record<string, FriendGiftOpenedReceipt> = {};
  if (loaded.sentGiftOpenedByGiftId && typeof loaded.sentGiftOpenedByGiftId === 'object') {
    for (const raw of Object.values(loaded.sentGiftOpenedByGiftId)) {
      const clean = sanitizeFriendGiftOpenedReceipt(raw);
      if (clean) sentGiftOpenedByGiftId[clean.giftId] = clean;
    }
    sentGiftOpenedByGiftId = trimSentGiftOpenedMap(sentGiftOpenedByGiftId);
  }

  const pendingGiftOpenReceipts: FriendGiftOpenedReceipt[] = [];
  for (const raw of Array.isArray(loaded.pendingGiftOpenReceipts)
    ? loaded.pendingGiftOpenReceipts
    : []) {
    const clean = sanitizeFriendGiftOpenedReceipt(raw);
    if (clean && !pendingGiftOpenReceipts.some((r) => r.giftId === clean.giftId)) {
      pendingGiftOpenReceipts.push(clean);
    }
  }

  let hitsFeed: HitEventPayload[] = [];
  for (const raw of Array.isArray(loaded.hitsFeed) ? loaded.hitsFeed : []) {
    const clean = sanitizeHitEvent(raw);
    if (clean) hitsFeed = mergeHitsFeed(hitsFeed, clean);
  }

  let coopBoards: Record<string, CoopBoardView> = {};
  if (loaded.coopBoards && typeof loaded.coopBoards === 'object') {
    for (const board of Object.values(loaded.coopBoards).slice(0, MAX_COOP_BOARDS)) {
      if (!board || typeof board !== 'object' || !board.members) continue;
      for (const m of Object.values(board.members)) {
        const clean = sanitizeCoopContribution(m);
        if (clean) coopBoards = upsertCoopContribution(coopBoards, clean);
      }
    }
  }

  const coopInvites: CoopBoardInvite[] = [];
  for (const raw of Array.isArray(loaded.coopInvites) ? loaded.coopInvites : []) {
    const clean = sanitizeCoopInvite(raw);
    if (clean && !coopInvites.some((i) => i.boardId === clean.boardId)) {
      coopInvites.push(clean);
    }
  }

  return {
    pendingGifts: pendingGifts.slice(0, MAX_PENDING_FRIEND_GIFTS),
    openedGiftIds,
    sentGiftOpenedByGiftId,
    pendingGiftOpenReceipts: pendingGiftOpenReceipts.slice(-20),
    hitsFeed,
    hitReactionsByHit:
      loaded.hitReactionsByHit && typeof loaded.hitReactionsByHit === 'object'
        ? loaded.hitReactionsByHit
        : {},
    coopBoards,
    coopInvites: coopInvites.slice(0, 12),
    giftStreakByFriend:
      loaded.giftStreakByFriend && typeof loaded.giftStreakByFriend === 'object'
        ? loaded.giftStreakByFriend
        : {},
    weekly,
    claimedMissionKeys: Array.isArray(loaded.claimedMissionKeys)
      ? Array.from(new Set(loaded.claimedMissionKeys.map(String)))
      : [],
  };
}

function computeReactionCountsFromMap(
  bySender: Record<string, { reactions: ShowcaseReactionId[]; updatedAt: number }>
): ReactionCountsMap {
  const counts = createEmptyReactionCounts();
  for (const entry of Object.values(bySender)) {
    if (!Array.isArray(entry?.reactions)) continue;
    for (const r of entry.reactions) {
      if (isValidReactionId(r)) counts[r] += 1;
    }
  }
  return counts;
}

function hydrateCachedFriends(): FriendRecord[] {
  const rawList = loadCachedSocialFriends<Partial<FriendRecord>>();
  const hydrated: FriendRecord[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const cleanProfile = sanitizePublicProfileSnapshot(item.profile);
    if (!cleanProfile) continue;
    hydrated.push({
      playerId: cleanProfile.playerId,
      online: false, // Never show stale cached online dots before live heartbeat arrives
      lastSeenAt: typeof item.lastSeenAt === 'number' ? item.lastSeenAt : 0,
      addedAt: typeof item.addedAt === 'number' ? item.addedAt : Date.now(),
      profile: cleanProfile,
    });
  }
  return sortFriendsByPresence(hydrated);
}

function buildFriendAddedAtMap(list: readonly FriendRecord[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const f of list) {
    if (f.playerId && typeof f.addedAt === 'number' && Number.isFinite(f.addedAt) && f.addedAt > 0) {
      out[f.playerId] = f.addedAt;
    }
  }
  return out;
}

export function useSocialPresence({
  enabled,
  playerId,
  snapshot,
  onTradeInviteReceived,
  onTradeInviteStatus,
  onFriendAddedByOther,
  onChatMessageReceived,
  onGuestbookNoteReceived,
  onReactionReceived,
  onFriendGiftReceived,
  onHitEventReceived,
  onCoopInviteReceived,
}: UseSocialPresenceOptions) {
  const authSecretRef = useRef<string>(getOrCreateSocialAuthSecret());
  const clientRef = useRef<NostrSocialClient | null>(null);
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;
  const normalizedPlayerId = normalizeFriendCode(playerId);
  const playerIdRef = useRef(normalizedPlayerId);
  playerIdRef.current = normalizedPlayerId;

  const callbacksRef = useRef({
    onTradeInviteReceived,
    onTradeInviteStatus,
    onFriendAddedByOther,
    onChatMessageReceived,
    onGuestbookNoteReceived,
    onReactionReceived,
    onFriendGiftReceived,
    onHitEventReceived,
    onCoopInviteReceived,
  });
  callbacksRef.current = {
    onTradeInviteReceived,
    onTradeInviteStatus,
    onFriendAddedByOther,
    onChatMessageReceived,
    onGuestbookNoteReceived,
    onReactionReceived,
    onFriendGiftReceived,
    onHitEventReceived,
    onCoopInviteReceived,
  };

  const [status, setStatus] = useState<SocialConnectionStatus>(
    typeof WebSocket === 'undefined' ? 'unsupported' : 'idle'
  );
  const [friends, setFriends] = useState<FriendRecord[]>(() => hydrateCachedFriends());
  const friendsRef = useRef<FriendRecord[]>(friends);
  friendsRef.current = friends;

  const [incomingInvites, setIncomingInvites] = useState<TradeInvitePayload[]>([]);
  const [friendNotices, setFriendNotices] = useState<IncomingFriendNotice[]>([]);
  const [chatByFriend, setChatByFriend] = useState<Record<string, ChatMessagePayload[]>>(() =>
    sanitizeChatHistoryMap(loadChatHistory<ChatMessagePayload>())
  );
  const chatByFriendRef = useRef<Record<string, ChatMessagePayload[]>>(chatByFriend);
  chatByFriendRef.current = chatByFriend;
  const [unreadByFriend, setUnreadByFriend] = useState<Record<string, number>>({});
  const activeChatFriendIdRef = useRef<string | null>(null);
  const reactionTimestampsRef = useRef<Map<string, number>>(new Map());
  const lastChatTsByPeerRef = useRef<Map<string, number>>(new Map());
  const [extras, setExtras] = useState<StoredSocialExtras>(() => {
    const loaded = loadSocialExtras<StoredSocialExtras>(DEFAULT_STORED_EXTRAS);
    const cleanNotes: GuestbookNote[] = [];
    for (const raw of Array.isArray(loaded.myGuestbookNotes) ? loaded.myGuestbookNotes : []) {
      const clean = sanitizeGuestbookNote(raw);
      if (clean) cleanNotes.push(clean);
    }
    return {
      myGuestbookNotes: cleanNotes.sort((a, b) => b.createdAt - a.createdAt).slice(0, 40),
      deletedGuestbookIds: Array.isArray(loaded.deletedGuestbookIds)
        ? loaded.deletedGuestbookIds.map(String).slice(-200)
        : [],
      receivedReactionsBySender:
        loaded.receivedReactionsBySender && typeof loaded.receivedReactionsBySender === 'object'
          ? loaded.receivedReactionsBySender
          : {},
      sentReactionsByTarget:
        loaded.sentReactionsByTarget && typeof loaded.sentReactionsByTarget === 'object'
          ? loaded.sentReactionsByTarget
          : {},
      sentGuestbookWeekByTarget:
        loaded.sentGuestbookWeekByTarget && typeof loaded.sentGuestbookWeekByTarget === 'object'
          ? loaded.sentGuestbookWeekByTarget
          : {},
      lastSeenGuestbookAt:
        typeof loaded.lastSeenGuestbookAt === 'number' ? loaded.lastSeenGuestbookAt : 0,
      lastSeenReactionAt:
        typeof loaded.lastSeenReactionAt === 'number' ? loaded.lastSeenReactionAt : 0,
      recommendedFriends: (Array.isArray(loaded.recommendedFriends) ? loaded.recommendedFriends : [])
        .map((item) => sanitizeRecommendedFriend(item, playerId))
        .filter((item): item is RecommendedFriendEntry => Boolean(item)),
      dismissedRecommendedIds: Array.isArray(loaded.dismissedRecommendedIds)
        ? Array.from(
            new Set(
              loaded.dismissedRecommendedIds
                .map((id) => normalizeFriendCode(String(id)))
                .filter(Boolean)
            )
          ).slice(-200)
        : [],
    };
  });
  const extrasRef = useRef(extras);
  extrasRef.current = extras;
  const [hub, setHub] = useState<StoredFriendshipHub>(() => hydrateHub());
  const hubRef = useRef(hub);
  hubRef.current = hub;
  const [isExploring, setIsExploring] = useState(false);
  const [isRefreshingRecommendations, setIsRefreshingRecommendations] = useState(false);
  const [friendCircles, setFriendCircles] = useState<Record<string, FriendCircleRecord>>({});
  const [hydratedRecProfiles, setHydratedRecProfiles] = useState<
    Record<string, HydratedRecommendedProfile>
  >({});
  const [hydrateSettledTick, setHydrateSettledTick] = useState(0);
  const attemptedHydrateIdsRef = useRef<Set<string>>(new Set());
  const [lastError, setLastError] = useState<string>('');
  const [lastSuccess, setLastSuccess] = useState<string>('');
  const [isAddingFriend, setIsAddingFriend] = useState<boolean>(false);

  const persistFriends = useCallback((next: FriendRecord[]) => {
    saveCachedSocialFriends(next.map((f) => ({ ...f, online: false })));
  }, []);

  const persistChat = useCallback((next: Record<string, ChatMessagePayload[]>) => {
    saveChatHistory(next);
  }, []);

  const updateExtras = useCallback(
    (updater: (prev: StoredSocialExtras) => StoredSocialExtras) => {
      setExtras((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        saveSocialExtras(next);
        return next;
      });
    },
    []
  );

  const updateHub = useCallback(
    (updater: (prev: StoredFriendshipHub) => StoredFriendshipHub) => {
      setHub((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        saveFriendshipHub(next);
        return next;
      });
    },
    []
  );

  // Connect to the universal serverless Nostr social network (works across AI Studio Dev, Shared, GitHub Pages, localhost)
  useEffect(() => {
    if (!enabled || !normalizedPlayerId) return;
    attemptedHydrateIdsRef.current.clear();

    const client = new NostrSocialClient({
      onStatusChange: (nextStatus) => {
        setStatus(nextStatus);
        if (nextStatus === 'online') {
          setLastError((prev) =>
            prev.startsWith('No hay conexión') || prev.startsWith('Aún conectando') ? '' : prev
          );
        }
      },
      onFriendPresence: (fid, online, lastSeenAt) => {
        setFriends((prev) => {
          const next = updateFriendPresenceInList(prev, fid, online, lastSeenAt);
          if (next === prev) return prev;
          persistFriends(next);
          return next;
        });
      },
      onFriendProfile: (fid, profile, onlineHint) => {
        const cleanProfile = sanitizePublicProfileSnapshot(profile);
        if (!cleanProfile) return;
        setFriends((prev) => {
          const existing = prev.find((f) => f.playerId === fid);
          if (!existing) return prev;
          const next = upsertFriendRecord(prev, {
            ...existing,
            online: onlineHint ?? existing.online,
            lastSeenAt: Math.max(existing.lastSeenAt, cleanProfile.updatedAt || 0),
            profile: cleanProfile,
          });
          persistFriends(next);
          return next;
        });
      },
      onIncomingFriendNotice: (notice) => {
        setFriendNotices((prev) => {
          const filtered = prev.filter((n) => n.from.playerId !== notice.from.playerId);
          return [notice, ...filtered].slice(0, 5);
        });
        updateExtras((prev) => {
          if (friendsRef.current.some((f) => f.playerId === notice.from.playerId)) return prev;
          const entry: RecommendedFriendEntry = {
            playerId: notice.from.playerId,
            summary: notice.from,
            source: 'added_you',
            createdAt: notice.createdAt,
          };
          return {
            ...prev,
            recommendedFriends: upsertRecommendedFriend(prev.recommendedFriends, entry),
            dismissedRecommendedIds: prev.dismissedRecommendedIds.filter(
              (id) => id !== notice.from.playerId
            ),
          };
        });
        callbacksRef.current.onFriendAddedByOther?.(notice);
      },
      onPersistentFriendAdded: (notice) => {
        updateExtras((prev) => {
          if (friendsRef.current.some((f) => f.playerId === notice.from.playerId)) return prev;
          if (prev.dismissedRecommendedIds.includes(notice.from.playerId)) return prev;
          const entry: RecommendedFriendEntry = {
            playerId: notice.from.playerId,
            summary: notice.from,
            source: 'added_you',
            createdAt: notice.createdAt,
          };
          const next = upsertRecommendedFriend(prev.recommendedFriends, entry);
          const sameLen = next.length === prev.recommendedFriends.length;
          const alreadySame =
            sameLen &&
            prev.recommendedFriends.some(
              (r) =>
                r.playerId === entry.playerId &&
                r.source === 'added_you' &&
                r.createdAt >= entry.createdAt &&
                r.summary.username === entry.summary.username
            );
          if (alreadySame) return prev;
          return { ...prev, recommendedFriends: next };
        });
      },
      onTradeInviteReceived: (invite) => {
        setIncomingInvites((prev) => {
          const filtered = prev.filter(
            (i) => !isInviteExpired(i) && i.inviteId !== invite.inviteId
          );
          return [invite, ...filtered].slice(0, 4);
        });
        callbacksRef.current.onTradeInviteReceived?.(invite);
      },
      onTradeInviteStatus: (ev) => {
        callbacksRef.current.onTradeInviteStatus?.(ev);
      },
      onChatMessage: (rawMessage) => {
        // Verify any attached card snapshot references an existing card & finish before displaying
        const validCard =
          rawMessage.card &&
          CARD_MAP[rawMessage.card.cardId] &&
          FINISH_MAP[rawMessage.card.finishId]
            ? rawMessage.card
            : null;
        const message: ChatMessagePayload = {
          ...rawMessage,
          card: validCard,
        };
        if (!message.text && !message.card && !message.gift) return;

        const peerId = message.fromId;
        const arrivalNow = Date.now();
        setChatByFriend((prev) => {
          const next = appendChatMessage(prev, peerId, message, {
            preserveCausalOrder: true,
            nowMs: arrivalNow,
          });
          if (next === prev) return prev;
          const peerList = next[peerId];
          const lastTs = peerList?.[peerList.length - 1]?.createdAt ?? arrivalNow;
          const prevRefTs = lastChatTsByPeerRef.current.get(peerId) ?? 0;
          if (lastTs > prevRefTs) lastChatTsByPeerRef.current.set(peerId, lastTs);
          chatByFriendRef.current = next;
          persistChat(next);
          return next;
        });

        const isActive = activeChatFriendIdRef.current === peerId;
        if (!isActive) {
          setUnreadByFriend((prev) => ({
            ...prev,
            [peerId]: (prev[peerId] ?? 0) + 1,
          }));
        }
        callbacksRef.current.onChatMessageReceived?.(message, isActive);
      },
      onChatReaction: (rx) => {
        const tsKey = `${rx.messageId}:${rx.fromId}`;
        const prevTs = reactionTimestampsRef.current.get(tsKey) ?? 0;
        if (rx.updatedAt < prevTs) return;
        reactionTimestampsRef.current.set(tsKey, rx.updatedAt);
        setChatByFriend((prev) => {
          const next = applyChatMessageReaction(prev, rx.fromId, rx.messageId, rx.fromId, rx.emoji);
          if (next === prev) return prev;
          persistChat(next);
          return next;
        });
      },
      onGuestbookNoteReceived: (note) => {
        if (extrasRef.current.deletedGuestbookIds.includes(note.id)) return;
        const alreadyKnown = extrasRef.current.myGuestbookNotes.some((n) => n.id === note.id);
        updateExtras((prev) => {
          if (prev.deletedGuestbookIds.includes(note.id)) return prev;
          const nextNotes = appendGuestbookNote(prev.myGuestbookNotes, note);
          if (nextNotes === prev.myGuestbookNotes) return prev;
          return { ...prev, myGuestbookNotes: nextNotes };
        });
        if (!alreadyKnown && note.createdAt > extrasRef.current.lastSeenGuestbookAt) {
          callbacksRef.current.onGuestbookNoteReceived?.(note);
        }
      },
      onReactionReceived: (ev) => {
        if (ev.targetCode !== playerIdRef.current) return;
        const prevEntry = extrasRef.current.receivedReactionsBySender[ev.fromId];
        const prevTs = prevEntry?.updatedAt ?? 0;
        const isFresh = ev.updatedAt > prevTs && ev.reactions.length > 0;
        updateExtras((prev) => {
          const cur = prev.receivedReactionsBySender[ev.fromId];
          if (cur && ev.updatedAt < cur.updatedAt) return prev;
          const nextMap = { ...prev.receivedReactionsBySender };
          if (ev.reactions.length === 0) {
            delete nextMap[ev.fromId];
          } else {
            nextMap[ev.fromId] = { reactions: ev.reactions, updatedAt: ev.updatedAt };
          }
          return { ...prev, receivedReactionsBySender: nextMap };
        });
        if (isFresh && ev.updatedAt > extrasRef.current.lastSeenReactionAt) {
          callbacksRef.current.onReactionReceived?.(ev.fromId, ev.reactions);
        }
      },
      onFriendGiftReceived: (gift) => {
        if (gift.fromId && gift.fromId !== playerIdRef.current) {
          updateExtras((prev) => {
            if (friendsRef.current.some((f) => f.playerId === gift.fromId)) return prev;
            if (prev.dismissedRecommendedIds.includes(gift.fromId)) return prev;
            const entry: RecommendedFriendEntry = {
              playerId: gift.fromId,
              summary: {
                playerId: gift.fromId,
                username: gift.fromName || 'Coleccionista',
                avatar: null,
                equippedBadgeIds: [],
                equippedTitleId: null,
                showBadges: false,
              },
              source: 'gift',
              createdAt: gift.createdAt,
              note: 'Te envió un sobre de regalo',
            };
            const next = upsertRecommendedFriend(prev.recommendedFriends, entry);
            const alreadySame =
              next.length === prev.recommendedFriends.length &&
              prev.recommendedFriends.some(
                (r) =>
                  r.playerId === entry.playerId &&
                  (r.source === 'added_you' ||
                    (r.source === 'gift' && r.createdAt >= entry.createdAt))
              );
            if (alreadySame) return prev;
            return { ...prev, recommendedFriends: next };
          });
        }
        if (hubRef.current.openedGiftIds.includes(gift.id)) return;
        const known = hubRef.current.pendingGifts.some((g) => g.id === gift.id);
        updateHub((prev) => {
          if (prev.openedGiftIds.includes(gift.id) || prev.pendingGifts.some((g) => g.id === gift.id)) {
            return prev;
          }
          return {
            ...prev,
            pendingGifts: [gift, ...prev.pendingGifts].slice(0, MAX_PENDING_FRIEND_GIFTS),
          };
        });
        if (!known) {
          const giftMsg: ChatMessagePayload = {
            id: `cg_${gift.id}`,
            fromId: gift.fromId,
            toId: gift.toId,
            text: '',
            card: null,
            gift,
            createdAt: gift.createdAt,
          };
          const giftArrivalNow = Date.now();
          const isRecentGift = Math.abs(giftArrivalNow - gift.createdAt) < 2 * 60_000;
          setChatByFriend((prev) => {
            const next = appendChatMessage(prev, gift.fromId, giftMsg, {
              preserveCausalOrder: isRecentGift,
              nowMs: giftArrivalNow,
            });
            if (next === prev) return prev;
            chatByFriendRef.current = next;
            persistChat(next);
            return next;
          });
          if (activeChatFriendIdRef.current !== gift.fromId) {
            setUnreadByFriend((prev) => ({
              ...prev,
              [gift.fromId]: (prev[gift.fromId] ?? 0) + 1,
            }));
          }
          callbacksRef.current.onFriendGiftReceived?.(gift);
        }
      },
      onFriendGiftOpened: (receipt) => {
        if (receipt.fromId !== playerIdRef.current || receipt.openerId === playerIdRef.current) return;
        updateHub((prev) => {
          const existing = prev.sentGiftOpenedByGiftId[receipt.giftId];
          if (existing && existing.openedAt >= receipt.openedAt) return prev;
          return {
            ...prev,
            sentGiftOpenedByGiftId: trimSentGiftOpenedMap({
              ...prev.sentGiftOpenedByGiftId,
              [receipt.giftId]: receipt,
            }),
          };
        });
      },
      onHitEventReceived: (hit) => {
        const known = hubRef.current.hitsFeed.some((h) => h.id === hit.id);
        updateHub((prev) => {
          const nextFeed = mergeHitsFeed(prev.hitsFeed, hit);
          if (nextFeed === prev.hitsFeed) return prev;
          return { ...prev, hitsFeed: nextFeed };
        });
        if (!known && hit.playerId !== playerIdRef.current) {
          callbacksRef.current.onHitEventReceived?.(hit);
        }
      },
      onHitReactionReceived: (ev) => {
        updateHub((prev) => {
          const curHit = prev.hitReactionsByHit[ev.hitId] ?? {};
          const nextHit = { ...curHit };
          if (ev.reactions.length === 0) delete nextHit[ev.fromId];
          else nextHit[ev.fromId] = ev.reactions;
          return {
            ...prev,
            hitReactionsByHit: { ...prev.hitReactionsByHit, [ev.hitId]: nextHit },
          };
        });
      },
      onCoopInviteReceived: (inv) => {
        if (inv.fromId && inv.fromId !== playerIdRef.current) {
          updateExtras((prev) => {
            if (friendsRef.current.some((f) => f.playerId === inv.fromId)) return prev;
            if (prev.dismissedRecommendedIds.includes(inv.fromId)) return prev;
            const entry: RecommendedFriendEntry = {
              playerId: inv.fromId,
              summary: {
                playerId: inv.fromId,
                username: inv.fromName || 'Coleccionista',
                avatar: null,
                equippedBadgeIds: [],
                equippedTitleId: null,
                showBadges: false,
              },
              source: 'coop',
              createdAt: inv.createdAt,
              note: inv.boardTitle ? `Co-op: ${inv.boardTitle}` : 'Te invitó a un tablero co-op',
            };
            const next = upsertRecommendedFriend(prev.recommendedFriends, entry);
            const alreadySame =
              next.length === prev.recommendedFriends.length &&
              prev.recommendedFriends.some(
                (r) =>
                  r.playerId === entry.playerId &&
                  (r.source === 'added_you' ||
                    r.source === 'gift' ||
                    r.source === 'chat' ||
                    (r.source === 'coop' && r.createdAt >= entry.createdAt))
              );
            if (alreadySame) return prev;
            return { ...prev, recommendedFriends: next };
          });
        }
        const known =
          hubRef.current.coopInvites.some((i) => i.boardId === inv.boardId) ||
          Boolean(hubRef.current.coopBoards[inv.boardId]);
        updateHub((prev) => {
          if (prev.coopBoards[inv.boardId] || prev.coopInvites.some((i) => i.boardId === inv.boardId)) {
            return prev;
          }
          return { ...prev, coopInvites: [inv, ...prev.coopInvites].slice(0, 12) };
        });
        if (!known) {
          callbacksRef.current.onCoopInviteReceived?.(inv);
        }
      },
      onCoopContributionReceived: (contrib) => {
        updateHub((prev) => {
          if (!prev.coopBoards[contrib.boardId]) return prev;
          const nextBoards = upsertCoopContribution(prev.coopBoards, contrib);
          if (nextBoards === prev.coopBoards) return prev;
          return { ...prev, coopBoards: nextBoards };
        });
      },
      onFriendCircle: (circle) => {
        setFriendCircles((prev) => {
          const existing = prev[circle.playerId];
          if (existing && existing.updatedAt > circle.updatedAt) return prev;
          if (
            existing &&
            existing.updatedAt === circle.updatedAt &&
            existing.friendIds.join(',') === circle.friendIds.join(',')
          ) {
            return prev;
          }
          return { ...prev, [circle.playerId]: circle };
        });
      },
    });

    clientRef.current = client;
    void client.start(
      normalizedPlayerId,
      authSecretRef.current,
      snapshotRef.current,
      friendsRef.current.map((f) => f.playerId),
      buildFriendAddedAtMap(friendsRef.current)
    );

    return () => {
      client.destroy();
      if (clientRef.current === client) {
        clientRef.current = null;
      }
    };
  }, [enabled, normalizedPlayerId, persistFriends, persistChat, updateExtras, updateHub]);

  // Keep presence subscriptions synced when friends list changes
  const friendIdsKey = friends.map((f) => f.playerId).sort().join(',');
  useEffect(() => {
    const client = clientRef.current;
    if (!client) return;
    client.updateFriendIds(
      friendsRef.current.map((f) => f.playerId),
      buildFriendAddedAtMap(friendsRef.current)
    );
  }, [friendIdsKey]);

  // Periodically prune expired incoming trade invitations
  useEffect(() => {
    if (incomingInvites.length === 0) return;
    const timerId = window.setInterval(() => {
      const now = Date.now();
      setIncomingInvites((prev) => {
        const alive = prev.filter((inv) => !isInviteExpired(inv, now));
        return alive.length === prev.length ? prev : alive;
      });
    }, 3000);
    return () => window.clearInterval(timerId);
  }, [incomingInvites.length]);

  // Debounced live publish of public profile snapshot whenever profile/showcase/stats change
  const lastSentSnapshotJsonRef = useRef<string>('');
  useEffect(() => {
    if (!enabled || status !== 'online') return;
    const client = clientRef.current;
    if (!client) return;
    const jsonKey = JSON.stringify({ ...snapshot, updatedAt: 0 });
    if (jsonKey === lastSentSnapshotJsonRef.current) return;

    const timerId = window.setTimeout(() => {
      if (clientRef.current === client) {
        lastSentSnapshotJsonRef.current = jsonKey;
        void client.publishProfileSnapshot(snapshotRef.current, false).then(() => {
          void client.publishPresence(true);
        });
      }
    }, 550);

    return () => window.clearTimeout(timerId);
  }, [enabled, status, snapshot]);

  // Flush any pending daily-gift opened receipts once Nostr connection is online
  useEffect(() => {
    if (!enabled || status !== 'online') return;
    const client = clientRef.current;
    const queue = hubRef.current.pendingGiftOpenReceipts;
    if (!client || queue.length === 0) return;

    let cancelled = false;
    void Promise.all(
      queue.map(async (receipt) => ({
        giftId: receipt.giftId,
        ok: await client.publishFriendGiftOpened(receipt),
      }))
    ).then((results) => {
      if (cancelled) return;
      const delivered = new Set(results.filter((r) => r.ok).map((r) => r.giftId));
      if (delivered.size === 0) return;
      updateHub((prev) => {
        const nextPending = prev.pendingGiftOpenReceipts.filter(
          (item) => !delivered.has(item.giftId)
        );
        if (nextPending.length === prev.pendingGiftOpenReceipts.length) return prev;
        return { ...prev, pendingGiftOpenReceipts: nextPending };
      });
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, status, hub.pendingGiftOpenReceipts.length, updateHub]);

  const addFriend = useCallback(
    (rawCode: string): boolean => {
      setLastError('');
      setLastSuccess('');
      const cleanCode = normalizeFriendCode(rawCode);
      if (!cleanCode || !isValidFriendCode(cleanCode)) {
        setLastError('Introduce una clave de amigo válida con el formato FL-XXXX-XXXX.');
        return false;
      }
      if (cleanCode === playerIdRef.current) {
        setLastError('No puedes agregarte a ti mismo como amigo.');
        return false;
      }
      const client = clientRef.current;
      if (!client || status !== 'online') {
        setLastError('Conectando con la red de amigos. Inténtalo de nuevo en unos segundos.');
        return false;
      }

      setIsAddingFriend(true);
      void client
        .lookupProfile(cleanCode)
        .then((found) => {
          if (clientRef.current !== client) return;
          setIsAddingFriend(false);
          if (!found) {
            setLastError(
              `No se encontró ningún perfil con la clave ${cleanCode}. Pídele a tu amigo que abra Folio con conexión para publicar su perfil.`
            );
            return;
          }

          const isOnlineNow = client.isFriendOnline(cleanCode);
          const incomingRecord: FriendRecord = {
            playerId: cleanCode,
            online: isOnlineNow,
            lastSeenAt: found.profile.updatedAt || found.createdAt * 1000 || Date.now(),
            addedAt: Date.now(),
            profile: found.profile,
          };

          setFriends((prev) => {
            const next = upsertFriendRecord(prev, incomingRecord);
            persistFriends(next);
            client.updateFriendIds(next.map((f) => f.playerId));
            return next;
          });
          updateExtras((prev) => ({
            ...prev,
            recommendedFriends: prev.recommendedFriends.filter((r) => r.playerId !== cleanCode),
            dismissedRecommendedIds: prev.dismissedRecommendedIds.filter((id) => id !== cleanCode),
          }));

          setLastSuccess(
            `${found.profile.username} (${found.profile.playerId}) añadido a tu lista de amigos.`
          );
          void client.probeFriendPresence(cleanCode);
          void client.sendFriendAddedNotice(cleanCode);
        })
        .catch(() => {
          if (clientRef.current !== client) return;
          setIsAddingFriend(false);
          setLastError('No se pudo consultar el perfil en la red. Inténtalo de nuevo.');
        });
      return true;
    },
    [status, persistFriends, updateExtras]
  );

  const removeFriend = useCallback(
    (rawCode: string) => {
      const cleanCode = normalizeFriendCode(rawCode);
      if (!cleanCode) return;
      setFriends((prev) => {
        const next = removeFriendRecord(prev, cleanCode);
        persistFriends(next);
        clientRef.current?.updateFriendIds(next.map((f) => f.playerId));
        return next;
      });
      setFriendCircles((prev) => {
        if (!prev[cleanCode]) return prev;
        const next = { ...prev };
        delete next[cleanCode];
        return next;
      });
    },
    [persistFriends]
  );

  const refreshFriendProfile = useCallback((rawCode: string) => {
    const cleanCode = normalizeFriendCode(rawCode);
    const client = clientRef.current;
    if (!cleanCode || !client) return;
    void client.probeFriendPresence(cleanCode);
    void client.refreshFriendProfile(cleanCode);
  }, []);

  const sendTradeInvite = useCallback(
    (targetCode: string, roomCode: string): boolean => {
      const cleanTarget = normalizeFriendCode(targetCode);
      const cleanRoom = normalizeRoomCode(roomCode);
      const client = clientRef.current;
      if (!cleanTarget || cleanRoom.length < 4 || !client || status !== 'online') return false;

      const targetFriend = friendsRef.current.find((f) => f.playerId === cleanTarget);
      const targetName = targetFriend?.profile.username ?? cleanTarget;

      void client.sendTradeInvite(cleanTarget, cleanRoom).then((inviteId) => {
        if (!inviteId) {
          callbacksRef.current.onTradeInviteStatus?.({
            inviteId: '',
            targetCode: cleanTarget,
            targetName,
            roomCode: cleanRoom,
            status: 'offline',
          });
          return;
        }
        callbacksRef.current.onTradeInviteStatus?.({
          inviteId,
          targetCode: cleanTarget,
          targetName,
          roomCode: cleanRoom,
          status: 'sent',
        });
      });
      return true;
    },
    [status]
  );

  const respondTradeInvite = useCallback(
    (invite: TradeInvitePayload, accepted: boolean) => {
      setIncomingInvites((prev) => prev.filter((i) => i.inviteId !== invite.inviteId));
      const client = clientRef.current;
      if (!client) return;
      void client.respondTradeInvite(
        invite.inviteId,
        invite.from.playerId,
        invite.roomCode,
        accepted
      );
    },
    []
  );

  const dismissFriendNotice = useCallback((noticeId: string) => {
    setFriendNotices((prev) => prev.filter((n) => n.noticeId !== noticeId));
  }, []);

  const dismissRecommendedFriend = useCallback(
    (rawCode: string) => {
      const cleanCode = normalizeFriendCode(rawCode);
      if (!cleanCode) return;
      updateExtras((prev) => ({
        ...prev,
        recommendedFriends: prev.recommendedFriends.filter((r) => r.playerId !== cleanCode),
        dismissedRecommendedIds: Array.from(
          new Set([...prev.dismissedRecommendedIds, cleanCode])
        ).slice(-200),
      }));
    },
    [updateExtras]
  );

  const clearFeedback = useCallback(() => {
    setLastError('');
    setLastSuccess('');
  }, []);

  const setActiveChatFriendId = useCallback((friendId: string | null) => {
    const clean = friendId ? normalizeFriendCode(friendId) || null : null;
    activeChatFriendIdRef.current = clean;
    if (clean) {
      setUnreadByFriend((prev) => {
        if (!prev[clean]) return prev;
        const next = { ...prev };
        delete next[clean];
        return next;
      });
    }
  }, []);

  const markChatRead = useCallback((friendId: string) => {
    const clean = normalizeFriendCode(friendId);
    if (!clean) return;
    setUnreadByFriend((prev) => {
      if (!prev[clean]) return prev;
      const next = { ...prev };
      delete next[clean];
      return next;
    });
  }, []);

  const sendChatMessage = useCallback(
    async (
      targetCode: string,
      text: string,
      card?: OwnedCardInstance | null
    ): Promise<ChatMessagePayload | null> => {
      const cleanTarget = normalizeFriendCode(targetCode);
      const client = clientRef.current;
      if (!cleanTarget || !client || status !== 'online') return null;

      const existingList = chatByFriendRef.current[cleanTarget] ?? [];
      const existingMax = existingList.reduce(
        (max, m) => (m.createdAt > max ? m.createdAt : max),
        0
      );
      const refMax = lastChatTsByPeerRef.current.get(cleanTarget) ?? 0;
      const sendTs = Math.max(Date.now(), existingMax + 1, refMax + 1);
      lastChatTsByPeerRef.current.set(cleanTarget, sendTs);

      const sent = await client.sendChatMessage(cleanTarget, text, card, sendTs);
      if (!sent) return null;

      setChatByFriend((prev) => {
        const next = appendChatMessage(prev, cleanTarget, sent);
        if (next === prev) return prev;
        chatByFriendRef.current = next;
        persistChat(next);
        return next;
      });
      return sent;
    },
    [status, persistChat]
  );

  const reactToChatMessage = useCallback(
    async (targetCode: string, messageId: string, rawEmoji: string): Promise<boolean> => {
      const cleanTarget = normalizeFriendCode(targetCode);
      const myId = playerIdRef.current;
      const emoji = sanitizeChatReactionEmoji(rawEmoji);
      if (!cleanTarget || !myId || !messageId || !emoji) return false;

      const list = chatByFriendRef.current[cleanTarget] ?? [];
      const existing = list.find((m) => m.id === messageId);
      if (!existing) return false;

      const updatedAt = Date.now();
      const currentMine = existing.reactions?.[myId] ?? '';
      const nextEmoji = currentMine === emoji ? '' : emoji;
      reactionTimestampsRef.current.set(`${messageId}:${myId}`, updatedAt);

      setChatByFriend((prev) => {
        const next = applyChatMessageReaction(prev, cleanTarget, messageId, myId, nextEmoji);
        if (next === prev) return prev;
        chatByFriendRef.current = next;
        persistChat(next);
        return next;
      });

      const client = clientRef.current;
      if (client && status === 'online') {
        void client.sendChatReaction(cleanTarget, messageId, nextEmoji, updatedAt);
      }
      return true;
    },
    [status, persistChat]
  );

  const totalUnreadChat = Object.values(unreadByFriend).reduce((sum, n) => sum + n, 0);

  const myReactionCounts = computeReactionCountsFromMap(extras.receivedReactionsBySender);

  const hydratedRecSummaries: Record<string, PublicProfileSummary> = {};
  for (const [pid, entry] of Object.entries(hydratedRecProfiles)) {
    hydratedRecSummaries[pid] = entry.summary;
  }

  const myFriendsSlim = friends.map((f) => ({
    playerId: f.playerId,
    username: f.profile.username,
  }));
  const dismissedIdsSet = new Set(extras.dismissedRecommendedIds);

  const rawFofCandidates = deriveFriendOfFriendCandidates({
    ownPlayerId: normalizedPlayerId,
    myFriends: myFriendsSlim,
    circlesByFriendId: friendCircles,
    dismissedIds: dismissedIdsSet,
  });

  const recommendedFriends = (() => {
    const existingIds = new Set(friends.map((f) => f.playerId));
    const historicalCandidates: RecommendedFriendEntry[] = [];

    for (const note of extras.myGuestbookNotes) {
      historicalCandidates.push({
        playerId: note.fromId,
        summary: {
          playerId: note.fromId,
          username: note.fromName,
          avatar: null,
          equippedBadgeIds: [],
          equippedTitleId: null,
          showBadges: false,
        },
        source: 'guestbook',
        createdAt: note.createdAt,
        note: note.text,
      });
    }

    for (const [peerId, msgs] of Object.entries(chatByFriend)) {
      if (!Array.isArray(msgs) || msgs.length === 0) continue;
      let latestIncoming: ChatMessagePayload | null = null;
      let bestSummary: PublicProfileSummary | null = null;
      for (const m of msgs) {
        if (m.fromId === peerId && m.fromId !== normalizedPlayerId) {
          if (!latestIncoming || m.createdAt >= latestIncoming.createdAt) {
            latestIncoming = m;
          }
          if (m.senderSummary) {
            bestSummary = m.senderSummary;
          }
        }
      }
      if (latestIncoming) {
        const previewNote = latestIncoming.text
          ? latestIncoming.text.slice(0, 80)
          : latestIncoming.gift
            ? 'Te envió un regalo por chat'
            : latestIncoming.card
              ? 'Te compartió una carta'
              : undefined;
        historicalCandidates.push({
          playerId: peerId,
          summary: bestSummary ?? {
            playerId: peerId,
            username: latestIncoming.gift?.fromName || 'Coleccionista',
            avatar: null,
            equippedBadgeIds: [],
            equippedTitleId: null,
            showBadges: false,
          },
          source: latestIncoming.gift && !latestIncoming.text ? 'gift' : 'chat',
          createdAt: latestIncoming.createdAt,
          ...(previewNote ? { note: previewNote } : {}),
        });
      }
    }

    for (const gift of hub.pendingGifts) {
      if (!gift.fromId || gift.fromId === normalizedPlayerId) continue;
      historicalCandidates.push({
        playerId: gift.fromId,
        summary: {
          playerId: gift.fromId,
          username: gift.fromName || 'Coleccionista',
          avatar: null,
          equippedBadgeIds: [],
          equippedTitleId: null,
          showBadges: false,
        },
        source: 'gift',
        createdAt: gift.createdAt,
        note: 'Te envió un sobre de regalo',
      });
    }

    for (const inv of hub.coopInvites) {
      if (!inv.fromId || inv.fromId === normalizedPlayerId) continue;
      historicalCandidates.push({
        playerId: inv.fromId,
        summary: {
          playerId: inv.fromId,
          username: inv.fromName || 'Coleccionista',
          avatar: null,
          equippedBadgeIds: [],
          equippedTitleId: null,
          showBadges: false,
        },
        source: 'coop',
        createdAt: inv.createdAt,
        note: inv.boardTitle ? `Co-op: ${inv.boardTitle}` : 'Te invitó a un tablero co-op',
      });
    }

    for (const [senderId, rxEntry] of Object.entries(extras.receivedReactionsBySender)) {
      const cleanSender = normalizeFriendCode(senderId);
      if (!cleanSender || cleanSender === normalizedPlayerId) continue;
      if (!rxEntry || !Array.isArray(rxEntry.reactions) || rxEntry.reactions.length === 0) continue;
      historicalCandidates.push({
        playerId: cleanSender,
        summary: {
          playerId: cleanSender,
          username: 'Coleccionista',
          avatar: null,
          equippedBadgeIds: [],
          equippedTitleId: null,
          showBadges: false,
        },
        source: 'reaction',
        createdAt: rxEntry.updatedAt || Date.now(),
        note: 'Reaccionó a tu vitrina',
      });
    }

    const verifiedFofCandidates = deriveFriendOfFriendCandidates({
      ownPlayerId: normalizedPlayerId,
      myFriends: myFriendsSlim,
      circlesByFriendId: friendCircles,
      dismissedIds: dismissedIdsSet,
      hydratedProfiles: hydratedRecProfiles,
      requireHydratedProfile: true,
    });

    return mergeRecommendedFriends(
      extras.recommendedFriends,
      [...historicalCandidates, ...verifiedFofCandidates],
      existingIds,
      dismissedIdsSet,
      normalizedPlayerId,
      hydratedRecSummaries
    );
  })();

  const missingSummaryIds = recommendedFriends
    .filter((r) => isRecommendedSummaryIncomplete(r.summary))
    .map((r) => r.playerId);
  const missingFofIds = rawFofCandidates
    .slice(0, 24)
    .filter((r) => !hydratedRecProfiles[r.playerId])
    .map((r) => r.playerId);
  const missingSummaryKey = Array.from(new Set([...missingSummaryIds, ...missingFofIds])).join(',');

  useEffect(() => {
    if (!enabled || status !== 'online' || !missingSummaryKey) return;
    const client = clientRef.current;
    if (!client) return;
    const targets = missingSummaryKey
      .split(',')
      .filter((id) => id && !attemptedHydrateIdsRef.current.has(id))
      .slice(0, 4);
    if (targets.length === 0) return;

    let cancelled = false;
    let remaining = targets.length;
    targets.forEach((targetId, index) => {
      attemptedHydrateIdsRef.current.add(targetId);
      window.setTimeout(() => {
        if (cancelled || clientRef.current !== client) return;
        void client.lookupProfile(targetId).then((found) => {
          if (cancelled) return;
          if (found) {
            const summary = extractPublicProfileSummary(found.profile);
            const showInFriendsOfFriends = isFriendOfFriendDiscoveryEnabled(found.profile);
            setHydratedRecProfiles((prev) => ({
              ...prev,
              [targetId]: { summary, showInFriendsOfFriends },
            }));
          }
          remaining -= 1;
          if (remaining === 0) {
            setHydrateSettledTick((t) => t + 1);
          }
        });
      }, index * 200);
    });

    return () => {
      cancelled = true;
    };
  }, [enabled, status, missingSummaryKey, hydrateSettledTick]);

  const refreshRecommendations = useCallback(() => {
    const client = clientRef.current;
    if (!client || status !== 'online') return;
    attemptedHydrateIdsRef.current.clear();
    setHydratedRecProfiles({});
    setHydrateSettledTick((t) => t + 1);
    setIsRefreshingRecommendations(true);
    client.refreshRecommendationsInbox();
    window.setTimeout(() => {
      setIsRefreshingRecommendations(false);
    }, 1800);
  }, [status]);

  const unreadGuestbookCount = extras.myGuestbookNotes.filter(
    (n) => n.createdAt > extras.lastSeenGuestbookAt
  ).length;

  const unreadReactionsCount = Object.values(extras.receivedReactionsBySender).filter(
    (entry) => entry && entry.updatedAt > extras.lastSeenReactionAt && entry.reactions.length > 0
  ).length;

  const markExtrasRead = useCallback(() => {
    const now = Date.now();
    updateExtras((prev) => ({
      ...prev,
      lastSeenGuestbookAt: Math.max(prev.lastSeenGuestbookAt, now),
      lastSeenReactionAt: Math.max(prev.lastSeenReactionAt, now),
    }));
  }, [updateExtras]);

  const deleteMyGuestbookNote = useCallback(
    (noteId: string) => {
      updateExtras((prev) => ({
        ...prev,
        myGuestbookNotes: prev.myGuestbookNotes.filter((n) => n.id !== noteId),
        deletedGuestbookIds: Array.from(new Set([...prev.deletedGuestbookIds, noteId])).slice(-200),
      }));
    },
    [updateExtras]
  );

  const toggleReactionOnProfile = useCallback(
    async (targetCode: string, reactionId: ShowcaseReactionId): Promise<ShowcaseReactionId[] | null> => {
      const cleanTarget = normalizeFriendCode(targetCode);
      const client = clientRef.current;
      if (!cleanTarget || !client || status !== 'online') return null;

      const current = extrasRef.current.sentReactionsByTarget[cleanTarget] ?? [];
      const next = current.includes(reactionId)
        ? current.filter((r) => r !== reactionId)
        : [...current, reactionId];

      const ok = await client.publishReaction(cleanTarget, next);
      if (!ok) return null;

      updateExtras((prev) => ({
        ...prev,
        sentReactionsByTarget: {
          ...prev.sentReactionsByTarget,
          [cleanTarget]: next,
        },
      }));
      return next;
    },
    [status, updateExtras]
  );

  const fetchReactionsForProfile = useCallback(async (targetCode: string) => {
    const client = clientRef.current;
    if (!client) return [];
    return client.fetchReactionsFor(targetCode);
  }, []);

  const postGuestbookNote = useCallback(
    async (targetCode: string, text: string): Promise<GuestbookNote | null> => {
      const cleanTarget = normalizeFriendCode(targetCode);
      const client = clientRef.current;
      if (!cleanTarget || !client || status !== 'online') return null;
      const weekKey = getGuestbookWeekKey();
      if (extrasRef.current.sentGuestbookWeekByTarget[cleanTarget] === weekKey) {
        return null;
      }
      const note = await client.publishGuestbookNote(cleanTarget, text);
      if (note) {
        updateExtras((prev) => ({
          ...prev,
          sentGuestbookWeekByTarget: {
            ...prev.sentGuestbookWeekByTarget,
            [cleanTarget]: weekKey,
          },
        }));
      }
      return note;
    },
    [status, updateExtras]
  );

  const fetchGuestbookForProfile = useCallback(async (targetCode: string) => {
    const client = clientRef.current;
    if (!client) return [];
    return client.fetchGuestbookFor(targetCode);
  }, []);

  const exploreRandomProfile = useCallback(
    async (excludeIds: readonly string[] = []): Promise<FriendRecord | null> => {
      const client = clientRef.current;
      if (!client || status !== 'online') return null;
      setIsExploring(true);
      try {
        const found = await client.discoverRandomProfile(excludeIds);
        if (!found) return null;
        return {
          playerId: found.profile.playerId,
          online: client.isFriendOnline(found.profile.playerId),
          lastSeenAt: found.profile.updatedAt || found.createdAt * 1000,
          addedAt: 0,
          profile: found.profile,
        };
      } finally {
        setIsExploring(false);
      }
    },
    [status]
  );

  const sendFriendGift = useCallback(
    async (
      targetCode: string,
      series: string,
      motif: FriendGiftMotifId,
      note: string
    ): Promise<FriendGiftPayload | null> => {
      const client = clientRef.current;
      const myId = playerIdRef.current;
      if (!client || status !== 'online' || !myId) return null;
      const payload: FriendGiftPayload = {
        id: `fg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        fromId: myId,
        fromName: snapshotRef.current.username || 'Coleccionista',
        toId: normalizeFriendCode(targetCode),
        series,
        motif,
        note: note.trim().slice(0, 100),
        dateKey: getLocalDateKey(),
        createdAt: Date.now(),
      };
      const sent = await client.publishFriendGift(payload);
      if (!sent) return null;
      const cleanTarget = normalizeFriendCode(targetCode);
      updateHub((prev) => {
        const weekKey = getIsoWeekKey();
        const weekly = prev.weekly.weekKey === weekKey ? prev.weekly : createEmptyWeeklyCounters(weekKey);
        const nextStreakEntry = computeNextFriendGiftStreak(prev.giftStreakByFriend[cleanTarget]);
        return {
          ...prev,
          giftStreakByFriend: {
            ...prev.giftStreakByFriend,
            [cleanTarget]: nextStreakEntry,
          },
          weekly: { ...weekly, giftsSentThisWeek: weekly.giftsSentThisWeek + 1 },
        };
      });
      const giftMsg: ChatMessagePayload = {
        id: `cg_${sent.id}`,
        fromId: myId,
        toId: cleanTarget,
        text: '',
        card: null,
        gift: sent,
        createdAt: sent.createdAt,
      };
      setChatByFriend((prev) => {
        const next = appendChatMessage(prev, cleanTarget, giftMsg, {
          preserveCausalOrder: true,
          nowMs: Date.now(),
        });
        if (next === prev) return prev;
        chatByFriendRef.current = next;
        persistChat(next);
        return next;
      });
      return sent;
    },
    [status, updateHub, persistChat]
  );

  const markFriendGiftOpened = useCallback(
    (giftOrId: FriendGiftPayload | string, pulledCards?: OwnedCardInstance[]) => {
      const gift = typeof giftOrId === 'string' ? null : giftOrId;
      const giftId = typeof giftOrId === 'string' ? giftOrId : giftOrId.id;
      const myId = playerIdRef.current;
      let receipt: FriendGiftOpenedReceipt | null = null;
      if (gift && myId && gift.fromId && gift.fromId !== myId && pulledCards && pulledCards.length > 0) {
        receipt = sanitizeFriendGiftOpenedReceipt({
          giftId: gift.id,
          fromId: gift.fromId,
          openerId: myId,
          openerName: snapshotRef.current.username || 'Coleccionista',
          cards: pulledCards,
          openedAt: Date.now(),
        });
      }

      updateHub((prev) => ({
        ...prev,
        pendingGifts: prev.pendingGifts.filter((g) => g.id !== giftId),
        openedGiftIds: Array.from(new Set([...prev.openedGiftIds, giftId])).slice(-150),
        pendingGiftOpenReceipts: receipt
          ? [...prev.pendingGiftOpenReceipts.filter((r) => r.giftId !== receipt.giftId), receipt].slice(-20)
          : prev.pendingGiftOpenReceipts,
      }));

      const client = clientRef.current;
      if (receipt && client && status === 'online') {
        void client.publishFriendGiftOpened(receipt).then((ok) => {
          if (!ok) return;
          updateHub((prev) => {
            const nextPending = prev.pendingGiftOpenReceipts.filter((r) => r.giftId !== receipt.giftId);
            if (nextPending.length === prev.pendingGiftOpenReceipts.length) return prev;
            return { ...prev, pendingGiftOpenReceipts: nextPending };
          });
        });
      }
    },
    [status, updateHub]
  );

  const publishHit = useCallback(
    async (
      kind: HitKind,
      headline: string,
      cardId?: string,
      finishId?: HitEventPayload['finishId']
    ) => {
      const myId = playerIdRef.current;
      if (!myId) return;
      const hit: HitEventPayload = {
        id: `hit_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        playerId: myId,
        username: snapshotRef.current.username || 'Coleccionista',
        kind,
        headline: headline.slice(0, 140),
        cardId,
        finishId,
        createdAt: Date.now(),
      };
      updateHub((prev) => ({
        ...prev,
        hitsFeed: mergeHitsFeed(prev.hitsFeed, hit),
      }));
      const client = clientRef.current;
      if (client && status === 'online') {
        await client.publishHitEvent(hit);
      }
    },
    [status, updateHub]
  );

  const toggleHitReaction = useCallback(
    async (hitId: string, rxId: HitReactionId) => {
      const myId = playerIdRef.current;
      const client = clientRef.current;
      if (!myId) return;
      const curMap = hubRef.current.hitReactionsByHit[hitId] ?? {};
      const curMine = curMap[myId] ?? [];
      const adding = !curMine.includes(rxId);
      const nextMine = adding ? [...curMine, rxId] : curMine.filter((r) => r !== rxId);

      updateHub((prev) => {
        const weekKey = getIsoWeekKey();
        const weekly = prev.weekly.weekKey === weekKey ? prev.weekly : createEmptyWeeklyCounters(weekKey);
        const hMap = { ...(prev.hitReactionsByHit[hitId] ?? {}) };
        if (nextMine.length === 0) delete hMap[myId];
        else hMap[myId] = nextMine;
        return {
          ...prev,
          hitReactionsByHit: { ...prev.hitReactionsByHit, [hitId]: hMap },
          weekly: adding
            ? { ...weekly, hitReactionsThisWeek: weekly.hitReactionsThisWeek + 1 }
            : weekly,
        };
      });

      if (client && status === 'online') {
        await client.publishHitReaction(hitId, nextMine);
      }
    },
    [status, updateHub]
  );

  const loadHitReactions = useCallback(
    async (hitId: string) => {
      const client = clientRef.current;
      if (!client || status !== 'online') return;
      const rows = await client.fetchHitReactions(hitId);
      if (rows.length === 0) return;
      updateHub((prev) => {
        const hMap = { ...(prev.hitReactionsByHit[hitId] ?? {}) };
        for (const r of rows) {
          if (r.reactions.length === 0) delete hMap[r.fromId];
          else hMap[r.fromId] = r.reactions;
        }
        return {
          ...prev,
          hitReactionsByHit: { ...prev.hitReactionsByHit, [hitId]: hMap },
        };
      });
    },
    [status, updateHub]
  );

  const createOrUpdateCoopBoard = useCallback(
    async (boardId: string, boardTitle: string, cards: CoopCardItem[]): Promise<boolean> => {
      const myId = playerIdRef.current;
      const cleanBoardId = normalizeCoopBoardId(boardId);
      if (!myId || !cleanBoardId) return false;
      const contrib: CoopMemberContribution = {
        boardId: cleanBoardId,
        boardTitle: boardTitle.trim().slice(0, 38) || 'Vitrina Cooperativa',
        playerId: myId,
        username: snapshotRef.current.username || 'Coleccionista',
        cards: cards.slice(0, 4),
        updatedAt: Date.now(),
      };
      updateHub((prev) => ({
        ...prev,
        coopBoards: upsertCoopContribution(prev.coopBoards, contrib),
        coopInvites: prev.coopInvites.filter((i) => i.boardId !== cleanBoardId),
      }));
      const client = clientRef.current;
      if (client && status === 'online') {
        return client.publishCoopContribution(contrib);
      }
      return true;
    },
    [status, updateHub]
  );

  const joinOrRefreshCoopBoard = useCallback(
    async (rawBoardId: string): Promise<CoopBoardView | null> => {
      const cleanBoardId = normalizeCoopBoardId(rawBoardId);
      const client = clientRef.current;
      if (!cleanBoardId) return null;
      if (client && status === 'online') {
        const contribs = await client.fetchCoopBoard(cleanBoardId);
        if (contribs.length > 0) {
          let mergedBoard: CoopBoardView | null = null;
          updateHub((prev) => {
            let boards = prev.coopBoards;
            for (const c of contribs) {
              boards = upsertCoopContribution(boards, c);
            }
            mergedBoard = boards[cleanBoardId] ?? null;
            return {
              ...prev,
              coopBoards: boards,
              coopInvites: prev.coopInvites.filter((i) => i.boardId !== cleanBoardId),
            };
          });
          return mergedBoard;
        }
      }
      return hubRef.current.coopBoards[cleanBoardId] ?? null;
    },
    [status, updateHub]
  );

  const inviteFriendToCoopBoard = useCallback(
    async (targetCode: string, boardId: string, boardTitle: string): Promise<boolean> => {
      const client = clientRef.current;
      const myId = playerIdRef.current;
      if (!client || status !== 'online' || !myId) return false;
      return client.publishCoopInvite(targetCode, {
        boardId,
        boardTitle,
        fromId: myId,
        fromName: snapshotRef.current.username || 'Coleccionista',
        createdAt: Date.now(),
      });
    },
    [status]
  );

  const dismissCoopInvite = useCallback(
    (boardId: string) => {
      updateHub((prev) => ({
        ...prev,
        coopInvites: prev.coopInvites.filter((i) => i.boardId !== boardId),
      }));
    },
    [updateHub]
  );

  const removeCoopBoard = useCallback(
    (boardId: string) => {
      updateHub((prev) => {
        const nextBoards = { ...prev.coopBoards };
        delete nextBoards[boardId];
        return { ...prev, coopBoards: nextBoards };
      });
    },
    [updateHub]
  );

  const recordWeeklyTrade = useCallback(() => {
    updateHub((prev) => {
      const weekKey = getIsoWeekKey();
      const weekly = prev.weekly.weekKey === weekKey ? prev.weekly : createEmptyWeeklyCounters(weekKey);
      return { ...prev, weekly: { ...weekly, tradesThisWeek: weekly.tradesThisWeek + 1 } };
    });
  }, [updateHub]);

  const recordWeeklyProfileReaction = useCallback(() => {
    updateHub((prev) => {
      const weekKey = getIsoWeekKey();
      const weekly = prev.weekly.weekKey === weekKey ? prev.weekly : createEmptyWeeklyCounters(weekKey);
      return {
        ...prev,
        weekly: { ...weekly, profileReactionsThisWeek: weekly.profileReactionsThisWeek + 1 },
      };
    });
  }, [updateHub]);

  const markMissionClaimed = useCallback(
    (claimKey: string) => {
      updateHub((prev) => {
        if (prev.claimedMissionKeys.includes(claimKey)) return prev;
        return { ...prev, claimedMissionKeys: [...prev.claimedMissionKeys, claimKey] };
      });
    },
    [updateHub]
  );

  return {
    status,
    friends,
    incomingInvites,
    friendNotices,
    recommendedFriends,
    chatByFriend,
    unreadByFriend,
    totalUnreadChat,
    myGuestbookNotes: extras.myGuestbookNotes,
    myReactionCounts,
    sentReactionsByTarget: extras.sentReactionsByTarget,
    sentGuestbookWeekByTarget: extras.sentGuestbookWeekByTarget,
    unreadGuestbookCount,
    unreadReactionsCount,
    isExploring,
    isRefreshingRecommendations,
    pendingFriendGifts: hub.pendingGifts,
    openedGiftIds: hub.openedGiftIds,
    sentGiftOpenedByGiftId: hub.sentGiftOpenedByGiftId,
    hitsFeed: hub.hitsFeed,
    hitReactionsByHit: hub.hitReactionsByHit,
    coopBoards: hub.coopBoards,
    coopInvites: hub.coopInvites,
    giftStreakByFriend: hub.giftStreakByFriend,
    weeklyMissionCounters: hub.weekly,
    claimedMissionKeys: hub.claimedMissionKeys,
    lastError,
    lastSuccess,
    isAddingFriend,
    wsSupported: typeof WebSocket !== 'undefined',
    addFriend,
    removeFriend,
    refreshFriendProfile,
    refreshRecommendations,
    sendTradeInvite,
    respondTradeInvite,
    sendChatMessage,
    reactToChatMessage,
    markChatRead,
    setActiveChatFriendId,
    dismissFriendNotice,
    dismissRecommendedFriend,
    markExtrasRead,
    deleteMyGuestbookNote,
    toggleReactionOnProfile,
    fetchReactionsForProfile,
    postGuestbookNote,
    fetchGuestbookForProfile,
    exploreRandomProfile,
    sendFriendGift,
    markFriendGiftOpened,
    publishHit,
    toggleHitReaction,
    loadHitReactions,
    createOrUpdateCoopBoard,
    joinOrRefreshCoopBoard,
    inviteFriendToCoopBoard,
    dismissCoopInvite,
    removeCoopBoard,
    recordWeeklyTrade,
    recordWeeklyProfileReaction,
    markMissionClaimed,
    clearFeedback,
  };
}
