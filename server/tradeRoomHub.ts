import type { IncomingMessage } from 'http';
import type { Duplex } from 'stream';
import { WebSocket, WebSocketServer } from 'ws';
import {
  createTradeRoom,
  disconnectSeat,
  findSeatByClientId,
  generateRoomCode,
  joinTradeRoom,
  normalizeRoomCode,
  resetRoomForNewRound,
  respondFinalConfirmation,
  setSeatAccepted,
  updateSeatCards,
  type TradeRoomState,
} from '../src/utils/tradeRoomLogic';
import type { TradeClientMessage, TradeServerMessage } from '../src/utils/tradeRoomProtocol';

interface LiveRoomEntry {
  state: TradeRoomState;
  sockets: Map<string, WebSocket>;
}

interface SocketMeta {
  code: string | null;
  clientId: string | null;
}

const ROOM_IDLE_TTL_MS = 60 * 60 * 1000;

export function attachTradeWebSocketServer(
  onUpgradeSubscribe: (
    handler: (request: IncomingMessage, socket: Duplex, head: Buffer) => void
  ) => void
) {
  const wss = new WebSocketServer({ noServer: true });
  const rooms = new Map<string, LiveRoomEntry>();
  const socketMeta = new Map<WebSocket, SocketMeta>();

  const send = (ws: WebSocket, msg: TradeServerMessage) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  };

  const broadcastRoom = (entry: LiveRoomEntry) => {
    const payload: TradeServerMessage = { type: 'room_state', room: entry.state };
    for (const sock of entry.sockets.values()) {
      send(sock, payload);
    }
  };

  const detachSocketFromCurrentRoom = (ws: WebSocket, explicitLeave: boolean) => {
    const meta = socketMeta.get(ws);
    if (!meta || !meta.code || !meta.clientId) return;

    const entry = rooms.get(meta.code);
    meta.code = null;
    if (!entry) return;

    const activeSocket = entry.sockets.get(meta.clientId);
    if (activeSocket === ws) {
      entry.sockets.delete(meta.clientId);
      const seat = findSeatByClientId(entry.state, meta.clientId);
      if (seat) {
        const res = disconnectSeat(entry.state, seat, explicitLeave);
        if (!res.room) {
          for (const otherSock of entry.sockets.values()) {
            send(otherSock, {
              type: 'room_closed',
              code: entry.state.code,
              reason: 'El anfitrión ha cerrado la sala de intercambio.',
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

  const handleMessage = (ws: WebSocket, msg: TradeClientMessage) => {
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'ping') {
      send(ws, { type: 'pong' });
      return;
    }

    if (msg.type === 'create_room') {
      const clientId = String(msg.clientId || '').trim();
      if (!clientId) {
        send(ws, { type: 'room_error', errorCode: 'BAD_CLIENT', message: 'Identificador de cliente inválido.' });
        return;
      }
      detachSocketFromCurrentRoom(ws, true);
      const code = generateUniqueCode();
      const state = createTradeRoom(code, clientId, msg.name);
      const entry: LiveRoomEntry = {
        state,
        sockets: new Map([[clientId, ws]]),
      };
      rooms.set(code, entry);
      socketMeta.set(ws, { code, clientId });
      broadcastRoom(entry);
      return;
    }

    if (msg.type === 'join_room') {
      const code = normalizeRoomCode(msg.code || '');
      const clientId = String(msg.clientId || '').trim();
      if (!code || !clientId) {
        send(ws, {
          type: 'room_error',
          errorCode: 'INVALID_CODE',
          message: 'Introduce un código de sala válido.',
        });
        return;
      }
      const entry = rooms.get(code);
      if (!entry) {
        send(ws, {
          type: 'room_error',
          errorCode: 'ROOM_NOT_FOUND',
          message: `No se encontró ninguna sala activa con el código ${code}.`,
        });
        return;
      }

      const prevMeta = socketMeta.get(ws);
      if (prevMeta?.code && prevMeta.code !== code) {
        detachSocketFromCurrentRoom(ws, true);
      }

      const res = joinTradeRoom(entry.state, clientId, msg.name);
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
      send(ws, {
        type: 'room_error',
        errorCode: 'ROOM_NOT_FOUND',
        message: 'La sala ya no está activa.',
      });
      return;
    }

    const seat = findSeatByClientId(entry.state, clientId);
    if (!seat) {
      send(ws, {
        type: 'room_error',
        errorCode: 'NOT_IN_ROOM',
        message: 'No estás conectado a esta sala.',
      });
      return;
    }

    if (msg.type === 'leave_room') {
      detachSocketFromCurrentRoom(ws, true);
      return;
    }

    if (msg.type === 'set_cards') {
      const res = updateSeatCards(entry.state, seat, msg.cards);
      if (!res.ok) {
        send(ws, { type: 'room_error', errorCode: res.errorCode, message: res.message });
        return;
      }
      entry.state = res.room;
      broadcastRoom(entry);
      return;
    }

    if (msg.type === 'set_accepted') {
      const res = setSeatAccepted(entry.state, seat, Boolean(msg.accepted));
      if (!res.ok) {
        send(ws, { type: 'room_error', errorCode: res.errorCode, message: res.message });
        return;
      }
      entry.state = res.room;
      broadcastRoom(entry);
      return;
    }

    if (msg.type === 'confirm_final') {
      const res = respondFinalConfirmation(entry.state, seat, Boolean(msg.confirmed));
      if (!res.ok) {
        send(ws, { type: 'room_error', errorCode: res.errorCode, message: res.message });
        return;
      }
      entry.state = res.room;
      broadcastRoom(entry);
      return;
    }

    if (msg.type === 'new_round') {
      if (entry.state.status === 'completed') {
        entry.state = resetRoomForNewRound(entry.state);
        broadcastRoom(entry);
      }
    }
  };

  wss.on('connection', (ws) => {
    socketMeta.set(ws, { code: null, clientId: null });

    ws.on('message', (raw) => {
      try {
        const parsed = JSON.parse(raw.toString()) as TradeClientMessage;
        handleMessage(ws, parsed);
      } catch {
        send(ws, {
          type: 'room_error',
          errorCode: 'BAD_PAYLOAD',
          message: 'Mensaje inválido en la sala de intercambio.',
        });
      }
    });

    ws.on('close', () => {
      detachSocketFromCurrentRoom(ws, false);
      socketMeta.delete(ws);
    });
  });

  onUpgradeSubscribe((request, socket, head) => {
    try {
      const parsed = new URL(request.url || '/', 'http://localhost');
      const pathname = parsed.pathname.replace(/\/+$/, '');
      if (pathname === '/ws/trade' || pathname === '/Folio/ws/trade') {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit('connection', ws, request);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  const cleanupInterval = setInterval(() => {
    const cutoff = Date.now() - ROOM_IDLE_TTL_MS;
    for (const [code, entry] of rooms.entries()) {
      const hasOpen = Array.from(entry.sockets.values()).some(
        (s) => s.readyState === WebSocket.OPEN
      );
      if (!hasOpen && entry.state.updatedAt < cutoff) {
        rooms.delete(code);
      }
    }
  }, 5 * 60 * 1000);
  cleanupInterval.unref();

  return {
    wss,
    close: () => {
      clearInterval(cleanupInterval);
      wss.close();
    },
  };
}
