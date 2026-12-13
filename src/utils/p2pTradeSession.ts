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
} from './tradeRoomLogic';
import type { TradeClientMessage, TradeServerMessage } from './tradeRoomProtocol';

export type TradeTransportMode = 'ws' | 'p2p';

export const P2P_TRADE_APP_ID = 'folio-tcg-trade-v1';

export function resolveTradeTransportMode(
  hostname: string,
  configuredWsUrl?: string
): TradeTransportMode {
  if (configuredWsUrl && configuredWsUrl.trim().length > 0) {
    return 'ws';
  }
  const normalized = (hostname || '').trim().toLowerCase();
  if (
    normalized === 'localhost' ||
    normalized === '127.0.0.1' ||
    normalized === '[::1]' ||
    normalized.endsWith('.run.app')
  ) {
    return 'ws';
  }
  return 'p2p';
}

export function resolveTradeWsUrl(
  locationLike: { protocol: string; host: string },
  configuredWsUrl?: string
): string {
  const custom = configuredWsUrl?.trim();
  if (custom) return custom;
  const proto = locationLike.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${locationLike.host}/ws/trade`;
}

export function toP2PTrysteroRoomId(code: string): string {
  return `folio-trade-${normalizeRoomCode(code)}`;
}

export function markHostDisconnectedForGuest(
  room: TradeRoomState,
  now = Date.now()
): TradeRoomState {
  return disconnectSeat(room, 'host', false, now).room ?? room;
}

export interface P2PHostDispatchResult {
  targeted: Array<{ peerId: string; message: TradeServerMessage }>;
  broadcastToGuests?: TradeServerMessage;
  localHostMessages: TradeServerMessage[];
  closed: boolean;
}

function emptyResult(): P2PHostDispatchResult {
  return {
    targeted: [],
    localHostMessages: [],
    closed: false,
  };
}

export class P2PHostRoomController {
  private room: TradeRoomState;
  private closed = false;
  private readonly peerToClient = new Map<string, string>();
  private readonly clientToPeer = new Map<string, string>();

  constructor(
    hostClientId: string,
    hostName: string,
    code: string = generateRoomCode(),
    now = Date.now()
  ) {
    const cleanClientId = hostClientId.trim();
    if (!cleanClientId) {
      throw new Error('Identificador de cliente inválido.');
    }
    this.room = createTradeRoom(code, cleanClientId, hostName, now);
  }

  getCode(): string {
    return this.room.code;
  }

  getRoom(): TradeRoomState {
    return this.room;
  }

  isClosed(): boolean {
    return this.closed;
  }

  getActiveGuestPeerIds(): string[] {
    return Array.from(this.peerToClient.keys());
  }

  private replyToCaller(
    senderPeerId: string | null,
    message: TradeServerMessage
  ): P2PHostDispatchResult {
    const res = emptyResult();
    if (senderPeerId === null) {
      res.localHostMessages.push(message);
    } else {
      res.targeted.push({ peerId: senderPeerId, message });
    }
    return res;
  }

  private broadcastState(): P2PHostDispatchResult {
    const payload: TradeServerMessage = { type: 'room_state', room: this.room };
    return {
      targeted: [],
      broadcastToGuests: payload,
      localHostMessages: [payload],
      closed: false,
    };
  }

  handleMessage(
    senderPeerId: string | null,
    msg: TradeClientMessage,
    now = Date.now()
  ): P2PHostDispatchResult {
    if (!msg || typeof msg !== 'object') {
      return emptyResult();
    }

    if (this.closed) {
      return this.replyToCaller(senderPeerId, {
        type: 'room_closed',
        code: this.room.code,
        reason: 'Esta sala de intercambio ya se ha cerrado.',
      });
    }

    if (msg.type === 'ping') {
      return this.replyToCaller(senderPeerId, { type: 'pong' });
    }

    if (msg.type === 'create_room') {
      if (senderPeerId !== null) {
        return this.replyToCaller(senderPeerId, {
          type: 'room_error',
          errorCode: 'INVALID_STATUS',
          message: 'La sala ya está ocupada por su anfitrión.',
        });
      }
      return {
        targeted: [],
        localHostMessages: [{ type: 'room_state', room: this.room }],
        closed: false,
      };
    }

    if (msg.type === 'join_room') {
      const code = normalizeRoomCode(msg.code || '');
      const clientId = String(msg.clientId || '').trim();
      if (!code || !clientId) {
        return this.replyToCaller(senderPeerId, {
          type: 'room_error',
          errorCode: 'INVALID_CODE',
          message: 'Introduce un código de sala válido.',
        });
      }
      if (code !== this.room.code) {
        return this.replyToCaller(senderPeerId, {
          type: 'room_error',
          errorCode: 'ROOM_NOT_FOUND',
          message: `No se encontró ninguna sala activa con el código ${code}.`,
        });
      }
      if (senderPeerId !== null && clientId === this.room.host.clientId) {
        return this.replyToCaller(senderPeerId, {
          type: 'room_error',
          errorCode: 'ROOM_FULL',
          message: 'Este identificador ya pertenece al anfitrión de la sala.',
        });
      }

      const joinRes = joinTradeRoom(this.room, clientId, msg.name, now);
      if (!joinRes.ok) {
        return this.replyToCaller(senderPeerId, {
          type: 'room_error',
          errorCode: joinRes.errorCode,
          message: joinRes.message,
        });
      }

      this.room = joinRes.room;
      if (senderPeerId !== null) {
        const previousPeer = this.clientToPeer.get(clientId);
        if (previousPeer && previousPeer !== senderPeerId) {
          this.peerToClient.delete(previousPeer);
        }
        const previousClient = this.peerToClient.get(senderPeerId);
        if (previousClient && previousClient !== clientId) {
          this.clientToPeer.delete(previousClient);
        }
        this.peerToClient.set(senderPeerId, clientId);
        this.clientToPeer.set(clientId, senderPeerId);
      }

      return this.broadcastState();
    }

    const code = normalizeRoomCode(msg.code || '');
    if (code !== this.room.code) {
      return this.replyToCaller(senderPeerId, {
        type: 'room_error',
        errorCode: 'ROOM_NOT_FOUND',
        message: 'La sala ya no está activa.',
      });
    }

    const clientId =
      senderPeerId === null
        ? this.room.host.clientId
        : (this.peerToClient.get(senderPeerId) ?? String(msg.clientId || '').trim());

    const seat = clientId ? findSeatByClientId(this.room, clientId) : null;
    if (!seat || (senderPeerId !== null && seat !== 'guest')) {
      return this.replyToCaller(senderPeerId, {
        type: 'room_error',
        errorCode: 'NOT_IN_ROOM',
        message: 'No estás conectado a esta sala.',
      });
    }

    if (msg.type === 'leave_room') {
      const res = disconnectSeat(this.room, seat, true, now);
      if (seat === 'host' || !res.room) {
        this.closed = true;
        return {
          targeted: [],
          broadcastToGuests: {
            type: 'room_closed',
            code: this.room.code,
            reason: 'El anfitrión ha cerrado la sala de intercambio.',
          },
          localHostMessages: [],
          closed: true,
        };
      }

      this.room = res.room;
      if (senderPeerId !== null) {
        const mappedClient = this.peerToClient.get(senderPeerId);
        this.peerToClient.delete(senderPeerId);
        if (mappedClient) {
          this.clientToPeer.delete(mappedClient);
        }
      }
      return {
        targeted:
          senderPeerId !== null
            ? [
                {
                  peerId: senderPeerId,
                  message: {
                    type: 'room_closed',
                    code: this.room.code,
                    reason: 'Has salido de la sala de intercambio.',
                  },
                },
              ]
            : [],
        localHostMessages: [{ type: 'room_state', room: this.room }],
        closed: false,
      };
    }

    if (msg.type === 'set_cards') {
      const res = updateSeatCards(this.room, seat, msg.cards, now);
      if (!res.ok) {
        return this.replyToCaller(senderPeerId, {
          type: 'room_error',
          errorCode: res.errorCode,
          message: res.message,
        });
      }
      this.room = res.room;
      return this.broadcastState();
    }

    if (msg.type === 'set_accepted') {
      const res = setSeatAccepted(this.room, seat, Boolean(msg.accepted), now);
      if (!res.ok) {
        return this.replyToCaller(senderPeerId, {
          type: 'room_error',
          errorCode: res.errorCode,
          message: res.message,
        });
      }
      this.room = res.room;
      return this.broadcastState();
    }

    if (msg.type === 'confirm_final') {
      const res = respondFinalConfirmation(this.room, seat, Boolean(msg.confirmed), undefined, now);
      if (!res.ok) {
        return this.replyToCaller(senderPeerId, {
          type: 'room_error',
          errorCode: res.errorCode,
          message: res.message,
        });
      }
      this.room = res.room;
      return this.broadcastState();
    }

    if (msg.type === 'new_round') {
      if (this.room.status === 'completed') {
        this.room = resetRoomForNewRound(this.room, now);
        return this.broadcastState();
      }
      return emptyResult();
    }

    return emptyResult();
  }

  handlePeerLeave(peerId: string, now = Date.now()): P2PHostDispatchResult {
    if (this.closed) return emptyResult();
    const clientId = this.peerToClient.get(peerId);
    if (!clientId) return emptyResult();

    this.peerToClient.delete(peerId);
    if (this.clientToPeer.get(clientId) === peerId) {
      this.clientToPeer.delete(clientId);
    }

    const seat = findSeatByClientId(this.room, clientId);
    if (seat !== 'guest') return emptyResult();

    const res = disconnectSeat(this.room, 'guest', false, now);
    if (res.room) {
      this.room = res.room;
    }

    return {
      targeted: [],
      localHostMessages: [{ type: 'room_state', room: this.room }],
      closed: false,
    };
  }
}
