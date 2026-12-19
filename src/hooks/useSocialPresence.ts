import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getOrCreateSocialAuthSecret,
  loadCachedSocialFriends,
  saveCachedSocialFriends,
} from '../services/storageService';
import {
  canUseSocialWs,
  isInviteExpired,
  isValidFriendCode,
  normalizeFriendCode,
  removeFriendRecord,
  resolveSocialWsUrl,
  sanitizePublicProfileSnapshot,
  sortFriendsByPresence,
  updateFriendPresenceInList,
  upsertFriendRecord,
  type FriendRecord,
  type IncomingFriendNotice,
  type PublicProfileSnapshot,
  type TradeInvitePayload,
} from '../utils/socialLogic';
import type { SocialClientMessage, SocialServerMessage } from '../utils/socialProtocol';

export type SocialConnectionStatus = 'idle' | 'connecting' | 'online' | 'offline' | 'unsupported';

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
}

function getConfiguredTradeWsUrl(): string {
  const raw = import.meta.env.VITE_TRADE_WS_URL;
  return typeof raw === 'string' ? raw.trim() : '';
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
      online: false, // Never show stale cached online status before live sync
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
}: UseSocialPresenceOptions) {
  const configuredWsUrl = getConfiguredTradeWsUrl();
  const wsSupported =
    typeof window !== 'undefined' && canUseSocialWs(window.location.hostname, configuredWsUrl);

  const authSecretRef = useRef<string>(getOrCreateSocialAuthSecret());
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number>(0);
  const pingTimerRef = useRef<number>(0);
  const reconnectAttemptRef = useRef<number>(0);
  const registeredRef = useRef<boolean>(false);
  const intentionalCloseRef = useRef<boolean>(false);

  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;
  const playerIdRef = useRef(normalizeFriendCode(playerId));
  playerIdRef.current = normalizeFriendCode(playerId);

  const callbacksRef = useRef({
    onTradeInviteReceived,
    onTradeInviteStatus,
    onFriendAddedByOther,
  });
  callbacksRef.current = {
    onTradeInviteReceived,
    onTradeInviteStatus,
    onFriendAddedByOther,
  };

  const [status, setStatus] = useState<SocialConnectionStatus>(
    wsSupported ? 'idle' : 'unsupported'
  );
  const [friends, setFriends] = useState<FriendRecord[]>(() => hydrateCachedFriends());
  const friendsRef = useRef<FriendRecord[]>(friends);
  friendsRef.current = friends;

  const [incomingInvites, setIncomingInvites] = useState<TradeInvitePayload[]>([]);
  const [friendNotices, setFriendNotices] = useState<IncomingFriendNotice[]>([]);
  const [lastError, setLastError] = useState<string>('');
  const [lastSuccess, setLastSuccess] = useState<string>('');
  const [isAddingFriend, setIsAddingFriend] = useState<boolean>(false);

  const persistFriends = useCallback((next: FriendRecord[]) => {
    // Store offline copies so friends remain browsable even if temporarily disconnected
    saveCachedSocialFriends(next.map((f) => ({ ...f, online: false })));
  }, []);

  const clearTimers = () => {
    if (reconnectTimerRef.current) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = 0;
    }
    if (pingTimerRef.current) {
      window.clearInterval(pingTimerRef.current);
      pingTimerRef.current = 0;
    }
  };

  const sendPacket = useCallback((payload: SocialClientMessage): boolean => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    try {
      ws.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }, []);

  const handleServerMessage = useCallback(
    (msg: SocialServerMessage) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'pong') return;

      if (msg.type === 'registered' || msg.type === 'friends_sync') {
        registeredRef.current = true;
        setStatus('online');
        setLastError('');
        const nextList = sortFriendsByPresence(
          (msg.friends ?? []).map((f) => ({
            ...f,
            profile: sanitizePublicProfileSnapshot(f.profile) ?? f.profile,
          }))
        );
        setFriends((prev) => {
          // Merge server truth with any locally cached offline friend records missing from server
          const map = new Map<string, FriendRecord>();
          for (const cached of prev) {
            map.set(cached.playerId, { ...cached, online: false });
          }
          for (const live of nextList) {
            map.set(live.playerId, live);
          }
          const merged = sortFriendsByPresence(Array.from(map.values()));
          persistFriends(merged);
          return merged;
        });
        return;
      }

      if (msg.type === 'friend_added') {
        setIsAddingFriend(false);
        setLastError('');
        const cleanProfile = sanitizePublicProfileSnapshot(msg.friend.profile);
        if (!cleanProfile) return;
        const record: FriendRecord = { ...msg.friend, profile: cleanProfile };
        setFriends((prev) => {
          const next = upsertFriendRecord(prev, record);
          persistFriends(next);
          return next;
        });
        setLastSuccess(`${cleanProfile.username} (${cleanProfile.playerId}) añadido a tu lista de amigos.`);
        return;
      }

      if (msg.type === 'friend_removed') {
        setFriends((prev) => {
          const next = removeFriendRecord(prev, msg.playerId);
          persistFriends(next);
          return next;
        });
        return;
      }

      if (msg.type === 'friend_presence') {
        setFriends((prev) => {
          const next = updateFriendPresenceInList(
            prev,
            msg.playerId,
            Boolean(msg.online),
            msg.lastSeenAt
          );
          persistFriends(next);
          return next;
        });
        return;
      }

      if (msg.type === 'friend_profile_updated') {
        const cleanProfile = sanitizePublicProfileSnapshot(msg.friend.profile);
        if (!cleanProfile) return;
        const record: FriendRecord = { ...msg.friend, profile: cleanProfile };
        setFriends((prev) => {
          if (!prev.some((f) => f.playerId === record.playerId)) return prev;
          const next = upsertFriendRecord(prev, record);
          persistFriends(next);
          return next;
        });
        return;
      }

      if (msg.type === 'incoming_friend_notice') {
        setFriendNotices((prev) => {
          if (prev.some((n) => n.from.playerId === msg.notice.from.playerId)) return prev;
          return [msg.notice, ...prev].slice(0, 5);
        });
        callbacksRef.current.onFriendAddedByOther?.(msg.notice);
        return;
      }

      if (msg.type === 'trade_invite_received') {
        setIncomingInvites((prev) => {
          const filtered = prev.filter(
            (i) => !isInviteExpired(i) && i.inviteId !== msg.invite.inviteId
          );
          return [msg.invite, ...filtered].slice(0, 4);
        });
        callbacksRef.current.onTradeInviteReceived?.(msg.invite);
        return;
      }

      if (msg.type === 'trade_invite_status') {
        callbacksRef.current.onTradeInviteStatus?.(msg);
        return;
      }

      if (msg.type === 'social_error') {
        setIsAddingFriend(false);
        setLastSuccess('');
        setLastError(msg.message);
      }
    },
    [persistFriends]
  );

  // Connect / reconnect WebSocket automatically
  useEffect(() => {
    if (!enabled || !wsSupported || !playerIdRef.current) {
      return;
    }

    intentionalCloseRef.current = false;

    const connect = () => {
      if (intentionalCloseRef.current) return;
      const existing = wsRef.current;
      if (existing && (existing.readyState === WebSocket.OPEN || existing.readyState === WebSocket.CONNECTING)) {
        return;
      }

      setStatus((prev) => (prev === 'online' ? 'online' : 'connecting'));
      const wsUrl = resolveSocialWsUrl(window.location, configuredWsUrl);
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.addEventListener('open', () => {
        reconnectAttemptRef.current = 0;
        const pid = playerIdRef.current;
        if (!pid) return;
        sendPacket({
          type: 'register',
          playerId: pid,
          authSecret: authSecretRef.current,
          profile: snapshotRef.current,
          knownFriendIds: friendsRef.current.map((f) => f.playerId),
        });
        if (pingTimerRef.current) window.clearInterval(pingTimerRef.current);
        pingTimerRef.current = window.setInterval(() => {
          sendPacket({ type: 'ping' });
        }, 25_000);
      });

      ws.addEventListener('message', (event) => {
        try {
          const parsed = JSON.parse(String(event.data)) as SocialServerMessage;
          handleServerMessage(parsed);
        } catch {
          // Ignore malformed frame
        }
      });

      ws.addEventListener('close', () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        registeredRef.current = false;
        if (pingTimerRef.current) {
          window.clearInterval(pingTimerRef.current);
          pingTimerRef.current = 0;
        }
        setFriends((prev) =>
          prev.some((f) => f.online) ? prev.map((f) => ({ ...f, online: false })) : prev
        );
        if (intentionalCloseRef.current) {
          setStatus('offline');
          return;
        }
        setStatus('offline');
        const delay = Math.min(15_000, 1500 * Math.pow(1.5, reconnectAttemptRef.current));
        reconnectAttemptRef.current++;
        reconnectTimerRef.current = window.setTimeout(connect, delay);
      });

      ws.addEventListener('error', () => {
        // Close listener handles retry gracefully
      });
    };

    connect();

    return () => {
      intentionalCloseRef.current = true;
      registeredRef.current = false;
      clearTimers();
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [enabled, wsSupported, configuredWsUrl, handleServerMessage, sendPacket]);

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

  // Debounced live sync of public profile snapshot whenever profile/showcase/stats change
  const lastSentSnapshotJsonRef = useRef<string>('');
  useEffect(() => {
    if (!enabled || !wsSupported || status !== 'online' || !registeredRef.current) return;
    const pid = playerIdRef.current;
    if (!pid) return;
    const jsonKey = JSON.stringify({ ...snapshot, updatedAt: 0 });
    if (jsonKey === lastSentSnapshotJsonRef.current) return;

    const timerId = window.setTimeout(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN && registeredRef.current) {
        lastSentSnapshotJsonRef.current = jsonKey;
        sendPacket({
          type: 'update_profile',
          playerId: pid,
          authSecret: authSecretRef.current,
          profile: snapshotRef.current,
        });
      }
    }, 450);

    return () => window.clearTimeout(timerId);
  }, [enabled, wsSupported, status, snapshot, sendPacket]);

  const addFriend = useCallback(
    (rawCode: string): boolean => {
      setLastError('');
      setLastSuccess('');
      const targetCode = normalizeFriendCode(rawCode);
      if (!targetCode || !isValidFriendCode(targetCode)) {
        setLastError('Introduce una clave de amigo válida con el formato FL-XXXX-XXXX.');
        return false;
      }
      if (targetCode === playerIdRef.current) {
        setLastError('No puedes agregarte a ti mismo como amigo.');
        return false;
      }
      if (!wsSupported) {
        setLastError('El sistema de amigos en línea requiere conexión con el servidor de Folio.');
        return false;
      }
      if (status !== 'online' || !registeredRef.current) {
        setLastError('Aún conectando con el servidor social. Inténtalo de nuevo en unos segundos.');
        return false;
      }
      setIsAddingFriend(true);
      const ok = sendPacket({
        type: 'add_friend',
        playerId: playerIdRef.current,
        authSecret: authSecretRef.current,
        targetCode,
      });
      if (!ok) {
        setIsAddingFriend(false);
        setLastError('No se pudo enviar la solicitud. Comprueba tu conexión.');
      }
      return ok;
    },
    [wsSupported, status, sendPacket]
  );

  const removeFriend = useCallback(
    (targetCode: string) => {
      const normalized = normalizeFriendCode(targetCode) || targetCode;
      setFriends((prev) => {
        const next = removeFriendRecord(prev, normalized);
        persistFriends(next);
        return next;
      });
      if (status === 'online' && registeredRef.current) {
        sendPacket({
          type: 'remove_friend',
          playerId: playerIdRef.current,
          authSecret: authSecretRef.current,
          targetCode: normalized,
        });
      }
    },
    [status, sendPacket, persistFriends]
  );

  const refreshFriendProfile = useCallback(
    (targetCode: string) => {
      if (status !== 'online' || !registeredRef.current) return;
      const normalized = normalizeFriendCode(targetCode);
      if (!normalized) return;
      sendPacket({
        type: 'get_friend_profile',
        playerId: playerIdRef.current,
        targetCode: normalized,
      });
    },
    [status, sendPacket]
  );

  const sendTradeInvite = useCallback(
    (targetCode: string, roomCode: string): boolean => {
      const normalized = normalizeFriendCode(targetCode);
      if (!normalized || !roomCode || status !== 'online' || !registeredRef.current) {
        return false;
      }
      return sendPacket({
        type: 'send_trade_invite',
        playerId: playerIdRef.current,
        authSecret: authSecretRef.current,
        targetCode: normalized,
        roomCode,
      });
    },
    [status, sendPacket]
  );

  const respondTradeInvite = useCallback(
    (invite: TradeInvitePayload, accepted: boolean) => {
      setIncomingInvites((prev) => prev.filter((i) => i.inviteId !== invite.inviteId));
      sendPacket({
        type: 'respond_trade_invite',
        playerId: playerIdRef.current,
        authSecret: authSecretRef.current,
        inviteId: invite.inviteId,
        targetCode: invite.from.playerId,
        roomCode: invite.roomCode,
        accepted,
      });
    },
    [sendPacket]
  );

  const dismissFriendNotice = useCallback((noticeId: string) => {
    setFriendNotices((prev) => prev.filter((n) => n.noticeId !== noticeId));
  }, []);

  const clearFeedback = useCallback(() => {
    setLastError('');
    setLastSuccess('');
  }, []);

  return {
    status,
    wsSupported,
    friends,
    onlineCount: friends.filter((f) => f.online).length,
    incomingInvites,
    friendNotices,
    isAddingFriend,
    lastError,
    lastSuccess,
    clearFeedback,
    addFriend,
    removeFriend,
    refreshFriendProfile,
    sendTradeInvite,
    respondTradeInvite,
    dismissFriendNotice,
  };
}
