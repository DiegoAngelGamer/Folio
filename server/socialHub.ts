import crypto from 'crypto';
import fs from 'fs';
import type { IncomingMessage } from 'http';
import path from 'path';
import type { Duplex } from 'stream';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import {
  extractPublicProfileSummary,
  isValidFriendCode,
  MAX_SOCIAL_FRIENDS,
  normalizeFriendCode,
  sanitizePublicProfileSnapshot,
  SOCIAL_INVITE_TTL_MS,
  sortFriendsByPresence,
  type FriendRecord,
  type PublicProfileSnapshot,
} from '../src/utils/socialLogic';
import type { SocialClientMessage, SocialServerMessage } from '../src/utils/socialProtocol';
import { normalizeRoomCode } from '../src/utils/tradeRoomLogic';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_STORE_PATH = path.resolve(__dirname, '..', '.folio-social-store.json');

const MAX_STORED_PROFILES = 2000;
const MAX_WS_PAYLOAD_BYTES = 131072; // 128 KB
const RATE_WINDOW_MS = 5000;
const RATE_MAX_MESSAGES = 45;

interface StoredPlayerEntry {
  playerId: string;
  secretHash: string;
  lastSeenAt: number;
  profile: PublicProfileSnapshot;
  friends: Record<string, number>; // friendId -> addedAt timestamp
}

interface PersistedStoreShape {
  version: 1;
  players: Record<string, StoredPlayerEntry>;
}

interface SocketMeta {
  playerId: string | null;
  msgCount: number;
  windowStart: number;
}

export interface DevSocialAccountSummary {
  playerId: string;
  username: string;
  lastSeenAt: number;
  online: boolean;
  friendCount: number;
  approxBytes: number;
}

export interface DevSocialStoreStats {
  accountCount: number;
  onlineCount: number;
  storeBytes: number;
  maxProfiles: number;
}

export interface DevSocialDeleteResult {
  deleted: boolean;
  playerId: string;
  disconnectedSockets: number;
  removedFriendLinks: number;
}

export interface SocialAdminApi {
  listAccounts: () => DevSocialAccountSummary[];
  getStoreStats: () => DevSocialStoreStats;
  deleteAccount: (rawPlayerId: string) => DevSocialDeleteResult;
}

function hashSecret(secret: string): string {
  return crypto.createHash('sha256').update(secret).digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  } catch {
    return false;
  }
}

export function attachSocialWebSocketServer(
  onUpgradeSubscribe: (
    handler: (request: IncomingMessage, socket: Duplex, head: Buffer) => void
  ) => void,
  storePath: string = DEFAULT_STORE_PATH
) {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_WS_PAYLOAD_BYTES,
  });

  const players = new Map<string, StoredPlayerEntry>();
  const socketsByPlayer = new Map<string, Set<WebSocket>>();
  const reverseFriends = new Map<string, Set<string>>(); // targetId -> set of ownerIds who added targetId
  const socketMeta = new Map<WebSocket, SocketMeta>();
  const pendingInvites = new Map<
    string,
    { fromId: string; toId: string; roomCode: string; expiresAt: number }
  >();

  let persistTimer: NodeJS.Timeout | null = null;

  const indexFriendLink = (ownerId: string, friendId: string) => {
    let owners = reverseFriends.get(friendId);
    if (!owners) {
      owners = new Set();
      reverseFriends.set(friendId, owners);
    }
    owners.add(ownerId);
  };

  const unindexFriendLink = (ownerId: string, friendId: string) => {
    const owners = reverseFriends.get(friendId);
    if (!owners) return;
    owners.delete(ownerId);
    if (owners.size === 0) reverseFriends.delete(friendId);
  };

  const loadStore = () => {
    try {
      if (!fs.existsSync(storePath)) return;
      const raw = fs.readFileSync(storePath, 'utf8');
      if (!raw || raw.length > 24 * 1024 * 1024) return;
      const parsed = JSON.parse(raw) as Partial<PersistedStoreShape> | null;
      if (!parsed || typeof parsed.players !== 'object' || !parsed.players) return;
      for (const [key, val] of Object.entries(parsed.players)) {
        const playerId = normalizeFriendCode(key);
        if (!playerId || !val || typeof val !== 'object') continue;
        if (typeof val.secretHash !== 'string' || !/^[a-f0-9]{64}$/.test(val.secretHash)) continue;
        const cleanProfile = sanitizePublicProfileSnapshot(val.profile);
        if (!cleanProfile || cleanProfile.playerId !== playerId) continue;
        const friends: Record<string, number> = {};
        if (val.friends && typeof val.friends === 'object') {
          let count = 0;
          for (const [fk, ts] of Object.entries(val.friends)) {
            const friendId = normalizeFriendCode(fk);
            if (!friendId || friendId === playerId) continue;
            friends[friendId] = typeof ts === 'number' && Number.isFinite(ts) ? ts : Date.now();
            count++;
            if (count >= MAX_SOCIAL_FRIENDS) break;
          }
        }
        players.set(playerId, {
          playerId,
          secretHash: val.secretHash,
          lastSeenAt:
            typeof val.lastSeenAt === 'number' && Number.isFinite(val.lastSeenAt)
              ? val.lastSeenAt
              : Date.now(),
          profile: cleanProfile,
          friends,
        });
      }
      for (const entry of players.values()) {
        for (const friendId of Object.keys(entry.friends)) {
          indexFriendLink(entry.playerId, friendId);
        }
      }
    } catch {
      // Ignore corrupt cache and start fresh in memory
    }
  };

  const flushStoreNow = () => {
    try {
      const obj: PersistedStoreShape = {
        version: 1,
        players: {},
      };
      for (const [id, entry] of players.entries()) {
        obj.players[id] = entry;
      }
      const tmpPath = `${storePath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(obj), 'utf8');
      fs.renameSync(tmpPath, storePath);
    } catch {
      // Ignore disk persistence errors in read-only environments
    }
  };

  const schedulePersist = () => {
    if (persistTimer) return;
    persistTimer = setTimeout(() => {
      persistTimer = null;
      flushStoreNow();
    }, 1200);
    persistTimer.unref();
  };

  loadStore();

  const evictOldestIfNeeded = () => {
    if (players.size <= MAX_STORED_PROFILES) return;
    const candidates = Array.from(players.values())
      .filter((p) => !socketsByPlayer.has(p.playerId))
      .sort((a, b) => a.lastSeenAt - b.lastSeenAt);
    while (players.size > MAX_STORED_PROFILES && candidates.length > 0) {
      const victim = candidates.shift()!;
      for (const friendId of Object.keys(victim.friends)) {
        unindexFriendLink(victim.playerId, friendId);
      }
      players.delete(victim.playerId);
    }
  };

  const isPlayerOnline = (playerId: string): boolean => {
    const set = socketsByPlayer.get(playerId);
    if (!set || set.size === 0) return false;
    for (const sock of set) {
      if (sock.readyState === WebSocket.OPEN) return true;
    }
    return false;
  };

  const send = (ws: WebSocket, msg: SocialServerMessage) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  };

  const sendToPlayer = (playerId: string, msg: SocialServerMessage): number => {
    const set = socketsByPlayer.get(playerId);
    if (!set) return 0;
    let sent = 0;
    for (const sock of set) {
      if (sock.readyState === WebSocket.OPEN) {
        send(sock, msg);
        sent++;
      }
    }
    return sent;
  };

  const buildFriendRecord = (targetId: string, addedAt: number): FriendRecord | null => {
    const target = players.get(targetId);
    if (!target) return null;
    return {
      playerId: target.playerId,
      online: isPlayerOnline(target.playerId),
      lastSeenAt: target.lastSeenAt,
      addedAt,
      profile: target.profile,
    };
  };

  const buildFriendsList = (owner: StoredPlayerEntry): FriendRecord[] => {
    const records: FriendRecord[] = [];
    for (const [friendId, addedAt] of Object.entries(owner.friends)) {
      const rec = buildFriendRecord(friendId, addedAt);
      if (rec) records.push(rec);
    }
    return sortFriendsByPresence(records);
  };

  const broadcastPresenceToWatchers = (playerId: string, online: boolean, lastSeenAt: number) => {
    const watchers = reverseFriends.get(playerId);
    if (!watchers) return;
    const msg: SocialServerMessage = {
      type: 'friend_presence',
      playerId,
      online,
      lastSeenAt,
    };
    for (const watcherId of watchers) {
      sendToPlayer(watcherId, msg);
    }
  };

  const broadcastProfileUpdateToWatchers = (entry: StoredPlayerEntry) => {
    const watchers = reverseFriends.get(entry.playerId);
    if (!watchers) return;
    const online = isPlayerOnline(entry.playerId);
    for (const watcherId of watchers) {
      const watcher = players.get(watcherId);
      if (!watcher) continue;
      const addedAt = watcher.friends[entry.playerId] ?? Date.now();
      sendToPlayer(watcherId, {
        type: 'friend_profile_updated',
        friend: {
          playerId: entry.playerId,
          online,
          lastSeenAt: entry.lastSeenAt,
          addedAt,
          profile: entry.profile,
        },
      });
    }
  };

  const verifyOwnership = (playerId: string, rawSecret: unknown): StoredPlayerEntry | null => {
    const entry = players.get(playerId);
    if (!entry) return null;
    const secret = typeof rawSecret === 'string' ? rawSecret.trim() : '';
    if (secret.length < 12) return null;
    return safeEqualHex(entry.secretHash, hashSecret(secret)) ? entry : null;
  };

  const detachSocket = (ws: WebSocket) => {
    const meta = socketMeta.get(ws);
    if (!meta || !meta.playerId) return;
    const playerId = meta.playerId;
    meta.playerId = null;

    const set = socketsByPlayer.get(playerId);
    if (!set) return;
    set.delete(ws);
    if (set.size === 0) {
      socketsByPlayer.delete(playerId);
      const entry = players.get(playerId);
      const now = Date.now();
      if (entry) {
        entry.lastSeenAt = now;
        schedulePersist();
      }
      broadcastPresenceToWatchers(playerId, false, now);
    }
  };

  const handleMessage = (ws: WebSocket, msg: SocialClientMessage) => {
    if (!msg || typeof msg !== 'object') return;
    const meta = socketMeta.get(ws);
    if (!meta) return;

    const now = Date.now();
    if (now - meta.windowStart > RATE_WINDOW_MS) {
      meta.windowStart = now;
      meta.msgCount = 0;
    }
    meta.msgCount++;
    if (meta.msgCount > RATE_MAX_MESSAGES) {
      send(ws, {
        type: 'social_error',
        errorCode: 'RATE_LIMIT',
        message: 'Demasiadas solicitudes. Espera un momento.',
      });
      return;
    }

    if (msg.type === 'ping') {
      send(ws, { type: 'pong' });
      return;
    }

    if (msg.type === 'register') {
      const playerId = normalizeFriendCode(msg.playerId || '');
      const secret = typeof msg.authSecret === 'string' ? msg.authSecret.trim() : '';
      const cleanProfile = sanitizePublicProfileSnapshot(msg.profile);

      if (!playerId || !isValidFriendCode(playerId) || !cleanProfile || cleanProfile.playerId !== playerId) {
        send(ws, {
          type: 'social_error',
          errorCode: 'INVALID_PROFILE',
          message: 'Identificador o perfil inválido.',
        });
        return;
      }
      if (secret.length < 12) {
        send(ws, {
          type: 'social_error',
          errorCode: 'INVALID_SECRET',
          message: 'Token de identidad local inválido.',
        });
        return;
      }

      const secretHash = hashSecret(secret);
      let entry = players.get(playerId);
      if (entry && !safeEqualHex(entry.secretHash, secretHash)) {
        send(ws, {
          type: 'social_error',
          errorCode: 'ID_OWNERSHIP_CONFLICT',
          message: 'Este identificador de amigo ya está registrado en otro dispositivo.',
        });
        return;
      }

      const wasOnline = isPlayerOnline(playerId);

      if (!entry) {
        entry = {
          playerId,
          secretHash,
          lastSeenAt: now,
          profile: { ...cleanProfile, updatedAt: now },
          friends: {},
        };
        players.set(playerId, entry);
        evictOldestIfNeeded();
      } else {
        entry.profile = { ...cleanProfile, updatedAt: now };
        entry.lastSeenAt = now;
      }

      // Restore any known friends from client cache that exist on this server
      if (Array.isArray(msg.knownFriendIds)) {
        for (const rawFriendId of msg.knownFriendIds.slice(0, MAX_SOCIAL_FRIENDS)) {
          const friendId = normalizeFriendCode(String(rawFriendId || ''));
          if (!friendId || friendId === playerId || !players.has(friendId)) continue;
          if (!entry.friends[friendId] && Object.keys(entry.friends).length < MAX_SOCIAL_FRIENDS) {
            entry.friends[friendId] = now;
            indexFriendLink(playerId, friendId);
          }
        }
      }

      if (meta.playerId && meta.playerId !== playerId) {
        detachSocket(ws);
      }
      meta.playerId = playerId;

      let set = socketsByPlayer.get(playerId);
      if (!set) {
        set = new Set();
        socketsByPlayer.set(playerId, set);
      }
      set.add(ws);

      schedulePersist();

      send(ws, {
        type: 'registered',
        playerId,
        friends: buildFriendsList(entry),
      });

      if (!wasOnline) {
        broadcastPresenceToWatchers(playerId, true, now);
      }
      broadcastProfileUpdateToWatchers(entry);
      return;
    }

    const playerId = normalizeFriendCode(msg.playerId || '');
    if (!playerId || meta.playerId !== playerId) {
      send(ws, {
        type: 'social_error',
        errorCode: 'NOT_REGISTERED',
        message: 'Debes estar conectado para realizar esta acción.',
      });
      return;
    }

    if (msg.type === 'update_profile') {
      const entry = verifyOwnership(playerId, msg.authSecret);
      const cleanProfile = sanitizePublicProfileSnapshot(msg.profile);
      if (!entry || !cleanProfile || cleanProfile.playerId !== playerId) return;
      entry.profile = { ...cleanProfile, updatedAt: now };
      entry.lastSeenAt = now;
      schedulePersist();
      broadcastProfileUpdateToWatchers(entry);
      return;
    }

    if (msg.type === 'add_friend') {
      const entry = verifyOwnership(playerId, msg.authSecret);
      if (!entry) return;
      const targetCode = normalizeFriendCode(msg.targetCode || '');
      if (!targetCode || !isValidFriendCode(targetCode)) {
        send(ws, {
          type: 'social_error',
          errorCode: 'INVALID_FRIEND_CODE',
          message: 'La clave de amigo no es válida. Usa el formato FL-XXXX-XXXX.',
        });
        return;
      }
      if (targetCode === playerId) {
        send(ws, {
          type: 'social_error',
          errorCode: 'SELF_ADD',
          message: 'No puedes agregarte a ti mismo como amigo.',
        });
        return;
      }
      const target = players.get(targetCode);
      if (!target) {
        send(ws, {
          type: 'social_error',
          errorCode: 'FRIEND_NOT_FOUND',
          message: `No se encontró ningún perfil en línea con la clave ${targetCode}. Pídele que abra Folio conectado al servidor.`,
        });
        return;
      }
      if (!entry.friends[targetCode] && Object.keys(entry.friends).length >= MAX_SOCIAL_FRIENDS) {
        send(ws, {
          type: 'social_error',
          errorCode: 'FRIENDS_FULL',
          message: `Has alcanzado el límite de ${MAX_SOCIAL_FRIENDS} amigos.`,
        });
        return;
      }

      const alreadyHad = Boolean(entry.friends[targetCode]);
      const addedAt = entry.friends[targetCode] ?? now;
      entry.friends[targetCode] = addedAt;
      indexFriendLink(playerId, targetCode);
      schedulePersist();

      const rec = buildFriendRecord(targetCode, addedAt);
      if (rec) {
        send(ws, { type: 'friend_added', friend: rec });
      }

      // If newly added and target doesn't have caller yet, send a subtle live notification if online
      if (!alreadyHad && !target.friends[playerId]) {
        sendToPlayer(targetCode, {
          type: 'incoming_friend_notice',
          notice: {
            noticeId: `fn_${now.toString(36)}_${crypto.randomBytes(4).toString('hex')}`,
            from: extractPublicProfileSummary(entry.profile),
            createdAt: now,
          },
        });
      }
      return;
    }

    if (msg.type === 'remove_friend') {
      const entry = verifyOwnership(playerId, msg.authSecret);
      if (!entry) return;
      const targetCode = normalizeFriendCode(msg.targetCode || '');
      if (!targetCode) return;
      if (entry.friends[targetCode]) {
        delete entry.friends[targetCode];
        unindexFriendLink(playerId, targetCode);
        schedulePersist();
      }
      send(ws, { type: 'friend_removed', playerId: targetCode });
      return;
    }

    if (msg.type === 'get_friend_profile') {
      const entry = players.get(playerId);
      if (!entry) return;
      const targetCode = normalizeFriendCode(msg.targetCode || '');
      if (!targetCode) return;
      const addedAt = entry.friends[targetCode] ?? now;
      const rec = buildFriendRecord(targetCode, addedAt);
      if (rec) {
        send(ws, { type: 'friend_profile_updated', friend: rec });
      }
      return;
    }

    if (msg.type === 'send_trade_invite') {
      const entry = verifyOwnership(playerId, msg.authSecret);
      if (!entry) return;
      const targetCode = normalizeFriendCode(msg.targetCode || '');
      const roomCode = normalizeRoomCode(msg.roomCode || '');
      if (!targetCode || !roomCode || targetCode === playerId) {
        send(ws, {
          type: 'social_error',
          errorCode: 'INVALID_INVITE',
          message: 'No se pudo enviar la invitación de intercambio.',
        });
        return;
      }
      const target = players.get(targetCode);
      if (!target) {
        send(ws, {
          type: 'social_error',
          errorCode: 'FRIEND_NOT_FOUND',
          message: 'No se encontró ese perfil.',
        });
        return;
      }

      const inviteId = `inv_${now.toString(36)}_${crypto.randomBytes(5).toString('hex')}`;
      if (!isPlayerOnline(targetCode)) {
        send(ws, {
          type: 'trade_invite_status',
          inviteId,
          targetCode,
          targetName: target.profile.username,
          roomCode,
          status: 'offline',
        });
        return;
      }

      const expiresAt = now + SOCIAL_INVITE_TTL_MS;
      pendingInvites.set(inviteId, {
        fromId: playerId,
        toId: targetCode,
        roomCode,
        expiresAt,
      });

      sendToPlayer(targetCode, {
        type: 'trade_invite_received',
        invite: {
          inviteId,
          roomCode,
          from: extractPublicProfileSummary(entry.profile),
          createdAt: now,
          expiresAt,
        },
      });
      send(ws, {
        type: 'trade_invite_status',
        inviteId,
        targetCode,
        targetName: target.profile.username,
        roomCode,
        status: 'sent',
      });
      return;
    }

    if (msg.type === 'respond_trade_invite') {
      const entry = verifyOwnership(playerId, msg.authSecret);
      if (!entry) return;
      const inviteId = String(msg.inviteId || '').trim();
      const targetCode = normalizeFriendCode(msg.targetCode || '');
      const roomCode = normalizeRoomCode(msg.roomCode || '');
      const pending = pendingInvites.get(inviteId);
      if (!pending || pending.toId !== playerId || pending.fromId !== targetCode) {
        return;
      }
      pendingInvites.delete(inviteId);
      if (now > pending.expiresAt) return;

      sendToPlayer(pending.fromId, {
        type: 'trade_invite_status',
        inviteId,
        targetCode: playerId,
        targetName: entry.profile.username,
        roomCode: roomCode || pending.roomCode,
        status: msg.accepted ? 'accepted' : 'declined',
      });
    }
  };

  wss.on('connection', (ws) => {
    socketMeta.set(ws, { playerId: null, msgCount: 0, windowStart: Date.now() });

    ws.on('message', (raw) => {
      try {
        const parsed = JSON.parse(raw.toString()) as SocialClientMessage;
        handleMessage(ws, parsed);
      } catch {
        send(ws, {
          type: 'social_error',
          errorCode: 'BAD_PAYLOAD',
          message: 'Mensaje inválido en el servidor social.',
        });
      }
    });

    ws.on('close', () => {
      detachSocket(ws);
      socketMeta.delete(ws);
    });
  });

  onUpgradeSubscribe((request, socket, head) => {
    try {
      const parsed = new URL(request.url || '/', 'http://localhost');
      const pathname = parsed.pathname.replace(/\/+$/, '');
      if (pathname === '/ws/social' || pathname === '/Folio/ws/social') {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit('connection', ws, request);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  const cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [inviteId, inv] of pendingInvites.entries()) {
      if (now >= inv.expiresAt) pendingInvites.delete(inviteId);
    }
  }, 60 * 1000);
  cleanupInterval.unref();

  const getStoreBytes = (): number => {
    try {
      if (fs.existsSync(storePath)) {
        return fs.statSync(storePath).size;
      }
    } catch {
      // Ignore stat errors
    }
    return 0;
  };

  const getStoreStats = (): DevSocialStoreStats => {
    let onlineCount = 0;
    for (const playerId of players.keys()) {
      if (isPlayerOnline(playerId)) onlineCount++;
    }
    return {
      accountCount: players.size,
      onlineCount,
      storeBytes: getStoreBytes(),
      maxProfiles: MAX_STORED_PROFILES,
    };
  };

  const listAccounts = (): DevSocialAccountSummary[] => {
    const rows: DevSocialAccountSummary[] = [];
    for (const entry of players.values()) {
      let approxBytes = 0;
      try {
        approxBytes = Buffer.byteLength(JSON.stringify(entry), 'utf8');
      } catch {
        approxBytes = 0;
      }
      rows.push({
        playerId: entry.playerId,
        username: entry.profile.username || entry.playerId,
        lastSeenAt: entry.lastSeenAt,
        online: isPlayerOnline(entry.playerId),
        friendCount: Object.keys(entry.friends).length,
        approxBytes,
      });
    }
    rows.sort((a, b) => a.lastSeenAt - b.lastSeenAt);
    return rows;
  };

  const deleteAccount = (rawPlayerId: string): DevSocialDeleteResult => {
    const playerId = normalizeFriendCode(rawPlayerId || '');
    if (!playerId || !isValidFriendCode(playerId)) {
      return {
        deleted: false,
        playerId: playerId || '',
        disconnectedSockets: 0,
        removedFriendLinks: 0,
      };
    }

    const entry = players.get(playerId);
    if (!entry) {
      return {
        deleted: false,
        playerId,
        disconnectedSockets: 0,
        removedFriendLinks: 0,
      };
    }

    let removedFriendLinks = 0;

    // Remove outgoing friend links from reverse index
    for (const friendId of Object.keys(entry.friends)) {
      unindexFriendLink(playerId, friendId);
      removedFriendLinks++;
    }

    // Remove incoming friend references from other players and notify online watchers
    const watchers = reverseFriends.get(playerId);
    if (watchers) {
      for (const watcherId of Array.from(watchers)) {
        const watcher = players.get(watcherId);
        if (watcher && watcher.friends[playerId] !== undefined) {
          delete watcher.friends[playerId];
          removedFriendLinks++;
          sendToPlayer(watcherId, { type: 'friend_removed', playerId });
        }
      }
      reverseFriends.delete(playerId);
    }

    // Remove any pending trade invites involving this account
    for (const [inviteId, inv] of pendingInvites.entries()) {
      if (inv.fromId === playerId || inv.toId === playerId) {
        pendingInvites.delete(inviteId);
      }
    }

    // Delete account record before disconnecting sockets to avoid racing detachSocket
    players.delete(playerId);

    // Detach and close all active WebSockets for this account
    let disconnectedSockets = 0;
    const activeSockets = socketsByPlayer.get(playerId);
    if (activeSockets) {
      socketsByPlayer.delete(playerId);
      for (const sock of Array.from(activeSockets)) {
        const meta = socketMeta.get(sock);
        if (meta) meta.playerId = null;
        disconnectedSockets++;
        try {
          sock.close(4001, 'Account removed');
        } catch {
          try {
            sock.terminate();
          } catch {
            // Ignore termination errors
          }
        }
      }
    }

    if (persistTimer) {
      clearTimeout(persistTimer);
      persistTimer = null;
    }
    flushStoreNow();

    return {
      deleted: true,
      playerId,
      disconnectedSockets,
      removedFriendLinks,
    };
  };

  return {
    wss,
    listAccounts,
    getStoreStats,
    deleteAccount,
    close: () => {
      clearInterval(cleanupInterval);
      if (persistTimer) {
        clearTimeout(persistTimer);
        persistTimer = null;
      }
      flushStoreNow();
      wss.close();
    },
  };
}
