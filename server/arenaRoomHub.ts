import type { IncomingMessage } from 'http';
import type { Duplex } from 'stream';
import { WebSocket, WebSocketServer } from 'ws';
import {
  createArenaRoom,
  disconnectArenaSeat,
  findArenaSeatByClientId,
  generateRoomCode,
  joinArenaRoom,
  normalizeRoomCode,
  resetArenaRoomForRematch,
  setArenaSeatReady,
  submitArenaForcedSwitch,
  submitArenaTurnAction,
  updateArenaSeatSquad,
  type ArenaRoomState,
} from '../src/utils/arenaRoomLogic';
import type { ArenaClientMessage, ArenaServerMessage } from '../src/utils/arenaRoomProtocol';

interface LiveArenaEntry {
  state: ArenaRoomState;
  sockets: Map<string, WebSocket>;
}

interface SocketMeta {
  code: string | null;
  clientId: string | null;
}

const ROOM_IDLE_TTL_MS = 60 * 60 * 1000;

export function attachArenaWebSocketServer(
  onUpgradeSubscribe: (
    handler: (request: IncomingMessage, socket: Duplex, head: Buffer) => void
  ) => void
) {
  const wss = new WebSocketServer({ noServer: true });
  const rooms = new Map<string, LiveArenaEntry>();
  const socketMeta = new Map<WebSocket, SocketMeta>();

  const send = (ws: WebSocket, msg: ArenaServerMessage) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  };

  const broadcastRoom = (entry: LiveArenaEntry) => {
    const payload: ArenaServerMessage = { type: 'room_state', room: entry.state };
    for (const sock of entry.sockets.values()) {
      send(sock, payload);
    }
  };

  const detachSocket = (ws: WebSocket, explicitLeave: boolean) => {
    const meta = socketMeta.get(ws);
    if (!meta || !meta.code || !meta.clientId) return;

    const entry = rooms.get(meta.code);
    meta.code = null;
    if (!entry) return;

    const activeSocket = entry.sockets.get(meta.clientId);
    if (activeSocket === ws) {
      entry.sockets.delete(meta.clientId);
      const seat = findArenaSeatByClientId(entry.state, meta.clientId);
      if (seat) {
        const res = disconnectArenaSeat(entry.state, seat, explicitLeave);
        if (!res.room) {
          for (const otherSock of entry.sockets.values()) {
            send(otherSock, {
              type: 'room_closed',
              code: entry.state.code,
              reason: 'El anfitrión ha cerrado la sala de combate Pokémon.',
            });
          }
          rooms.delete(entry.state.code);
        } else {
          entry.state = res.room;
          broadcastRoom(entry);
        }
      }
    }
  };

  const generateUniqueCode = (): string => {
    for (let i = 0; i < 20; i++) {
      const code = generateRoomCode();
      if (!rooms.has(code)) return code;
    }
    return generateRoomCode() + String(Math.floor(Math.random() * 9));
  };

  const handleMessage = (ws: WebSocket, msg: ArenaClientMessage) => {
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'ping') {
      send(ws, { type: 'pong' });
      return;
    }

    if (msg.type === 'create_room') {
      const clientId = String(msg.clientId || '').trim();
      if (!clientId) {
        send(ws, { type: 'room_error', errorCode: 'BAD_CLIENT', message: 'Identificador inválido.' });
        return;
      }
      detachSocket(ws, true);
      const code = generateUniqueCode();
      const state = createArenaRoom(code, clientId, msg.name);
      const entry: LiveArenaEntry = { state, sockets: new Map([[clientId, ws]]) };
      rooms.set(code, entry);
      socketMeta.set(ws, { code, clientId });
      broadcastRoom(entry);
      return;
    }

    if (msg.type === 'join_room') {
      const code = normalizeRoomCode(msg.code || '');
      const clientId = String(msg.clientId || '').trim();
      if (!code || !clientId) {
        send(ws, { type: 'room_error', errorCode: 'INVALID_CODE', message: 'Introduce un código válido.' });
        return;
      }
      const entry = rooms.get(code);
      if (!entry) {
        send(ws, {
          type: 'room_error',
          errorCode: 'ROOM_NOT_FOUND',
          message: `No se encontró ninguna sala de Arena PKM con el código ${code}.`,
        });
        return;
      }
      const prevMeta = socketMeta.get(ws);
      if (prevMeta?.code && prevMeta.code !== code) {
        detachSocket(ws, true);
      }
      const res = joinArenaRoom(entry.state, clientId, msg.name);
      if (!res.ok) {
        send(ws, { type: 'room_error', errorCode: res.errorCode, message: res.message });
        return;
      }
      entry.state = res.room;
      entry.sockets.set(clientId, ws);
      socketMeta.set(ws, { code, clientId });
      broadcastRoom(entry);
      return;
    }

    const code = normalizeRoomCode(msg.code || '');
    const clientId = String(msg.clientId || '').trim();
    const entry = rooms.get(code);
    if (!entry) {
      send(ws, { type: 'room_error', errorCode: 'ROOM_NOT_FOUND', message: 'La sala ya no está activa.' });
      return;
    }
    const seat = findArenaSeatByClientId(entry.state, clientId);
    if (!seat) {
      send(ws, { type: 'room_error', errorCode: 'NOT_IN_ROOM', message: 'No perteneces a esta sala.' });
      return;
    }

    if (msg.type === 'leave_room') {
      detachSocket(ws, true);
      return;
    }

    if (msg.type === 'set_squad') {
      const res = updateArenaSeatSquad(entry.state, seat, msg.squad);
      if (!res.ok) {
        send(ws, { type: 'room_error', errorCode: res.errorCode, message: res.message });
        return;
      }
      entry.state = res.room;
      broadcastRoom(entry);
      return;
    }

    if (msg.type === 'set_ready') {
      const res = setArenaSeatReady(entry.state, seat, Boolean(msg.ready));
      if (!res.ok) {
        send(ws, { type: 'room_error', errorCode: res.errorCode, message: res.message });
        return;
      }
      entry.state = res.room;
      broadcastRoom(entry);
      return;
    }

    if (msg.type === 'submit_action') {
      const res = submitArenaTurnAction(entry.state, seat, msg.action);
      if (!res.ok) {
        send(ws, { type: 'room_error', errorCode: res.errorCode, message: res.message });
        return;
      }
      entry.state = res.room;
      broadcastRoom(entry);
      return;
    }

    if (msg.type === 'forced_switch') {
      const res = submitArenaForcedSwitch(entry.state, seat, msg.targetIndex);
      if (!res.ok) {
        send(ws, { type: 'room_error', errorCode: res.errorCode, message: res.message });
        return;
      }
      entry.state = res.room;
      broadcastRoom(entry);
      return;
    }

    if (msg.type === 'rematch') {
      if (entry.state.status === 'finished') {
        entry.state = resetArenaRoomForRematch(entry.state);
        broadcastRoom(entry);
      }
    }
  };

  wss.on('connection', (ws) => {
    socketMeta.set(ws, { code: null, clientId: null });
    ws.on('message', (raw) => {
      try {
        handleMessage(ws, JSON.parse(raw.toString()) as ArenaClientMessage);
      } catch {
        send(ws, { type: 'room_error', errorCode: 'BAD_PAYLOAD', message: 'Mensaje inválido en Arena PKM.' });
      }
    });
    ws.on('close', () => {
      detachSocket(ws, false);
      socketMeta.delete(ws);
    });
  });

  onUpgradeSubscribe((request, socket, head) => {
    try {
      const parsed = new URL(request.url || '/', 'http://localhost');
      const pathname = parsed.pathname.replace(/\/+$/, '');
      if (pathname === '/ws/arena' || pathname === '/Folio/ws/arena') {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit('connection', ws, request);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  const cleanup = setInterval(() => {
    const cutoff = Date.now() - ROOM_IDLE_TTL_MS;
    for (const [code, entry] of rooms.entries()) {
      const hasOpen = Array.from(entry.sockets.values()).some((s) => s.readyState === WebSocket.OPEN);
      if (!hasOpen && entry.state.updatedAt < cutoff) {
        rooms.delete(code);
      }
    }
  }, 5 * 60 * 1000);
  cleanup.unref();

  return {
    wss,
    close: () => {
      clearInterval(cleanup);
      wss.close();
    },
  };
}
