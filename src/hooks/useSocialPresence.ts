import { useCallback, useEffect, useRef, useState } from 'react';
import {
  NostrSocialClient,
  type SocialTransportStatus,
} from '../services/nostrSocialClient';
import {
  getOrCreateSocialAuthSecret,
  loadCachedSocialFriends,
  loadChatHistory,
  saveCachedSocialFriends,
  saveChatHistory,
} from '../services/storageService';
import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { OwnedCardInstance } from '../types/cards';
import {
  appendChatMessage,
  isInviteExpired,
  isValidFriendCode,
  normalizeFriendCode,
  removeFriendRecord,
  sanitizeChatHistoryMap,
  sanitizePublicProfileSnapshot,
  sortFriendsByPresence,
  updateFriendPresenceInList,
  upsertFriendRecord,
  type ChatMessagePayload,
  type FriendRecord,
  type IncomingFriendNotice,
  type PublicProfileSnapshot,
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

export function useSocialPresence({
  enabled,
  playerId,
  snapshot,
  onTradeInviteReceived,
  onTradeInviteStatus,
  onFriendAddedByOther,
  onChatMessageReceived,
}: UseSocialPresenceOptions) {
  const authSecretRef = useRef<string>(getOrCreateSocialAuthSecret());
  const clientRef = useRef<NostrSocialClient | null>(null);
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;
  const playerIdRef = useRef(normalizeFriendCode(playerId));
  playerIdRef.current = normalizeFriendCode(playerId);

  const callbacksRef = useRef({
    onTradeInviteReceived,
    onTradeInviteStatus,
    onFriendAddedByOther,
    onChatMessageReceived,
  });
  callbacksRef.current = {
    onTradeInviteReceived,
    onTradeInviteStatus,
    onFriendAddedByOther,
    onChatMessageReceived,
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
  const [unreadByFriend, setUnreadByFriend] = useState<Record<string, number>>({});
  const activeChatFriendIdRef = useRef<string | null>(null);
  const [lastError, setLastError] = useState<string>('');
  const [lastSuccess, setLastSuccess] = useState<string>('');
  const [isAddingFriend, setIsAddingFriend] = useState<boolean>(false);

  const persistFriends = useCallback((next: FriendRecord[]) => {
    saveCachedSocialFriends(next.map((f) => ({ ...f, online: false })));
  }, []);

  const persistChat = useCallback((next: Record<string, ChatMessagePayload[]>) => {
    saveChatHistory(next);
  }, []);

  // Connect to the universal serverless Nostr social network (works across AI Studio Dev, Shared, GitHub Pages, localhost)
  useEffect(() => {
    if (!enabled || !playerIdRef.current) return;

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
        callbacksRef.current.onFriendAddedByOther?.(notice);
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
        if (!message.text && !message.card) return;

        const peerId = message.fromId;
        setChatByFriend((prev) => {
          const next = appendChatMessage(prev, peerId, message);
          if (next === prev) return prev;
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
    });

    clientRef.current = client;
    void client.start(
      playerIdRef.current,
      authSecretRef.current,
      snapshotRef.current,
      friendsRef.current.map((f) => f.playerId)
    );

    return () => {
      client.destroy();
      if (clientRef.current === client) {
        clientRef.current = null;
      }
    };
  }, [enabled, persistFriends, persistChat]);

  // Keep presence subscriptions synced when friends list changes
  const friendIdsKey = friends.map((f) => f.playerId).sort().join(',');
  useEffect(() => {
    const client = clientRef.current;
    if (!client) return;
    client.updateFriendIds(friendsRef.current.map((f) => f.playerId));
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
    [status, persistFriends]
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

      const sent = await client.sendChatMessage(cleanTarget, text, card);
      if (!sent) return null;

      setChatByFriend((prev) => {
        const next = appendChatMessage(prev, cleanTarget, sent);
        if (next === prev) return prev;
        persistChat(next);
        return next;
      });
      return sent;
    },
    [status, persistChat]
  );

  const totalUnreadChat = Object.values(unreadByFriend).reduce((sum, n) => sum + n, 0);

  return {
    status,
    friends,
    incomingInvites,
    friendNotices,
    chatByFriend,
    unreadByFriend,
    totalUnreadChat,
    lastError,
    lastSuccess,
    isAddingFriend,
    wsSupported: typeof WebSocket !== 'undefined',
    addFriend,
    removeFriend,
    refreshFriendProfile,
    sendTradeInvite,
    respondTradeInvite,
    sendChatMessage,
    markChatRead,
    setActiveChatFriendId,
    dismissFriendNotice,
    clearFeedback,
  };
}
