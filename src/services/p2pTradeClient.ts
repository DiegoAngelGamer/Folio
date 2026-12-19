import {
  joinRoom,
  type MessageAction,
  type NostrRoomConfig,
  type Room,
  type RoomError,
  type Unsubscribe,
} from 'trystero';
import { normalizeRoomCode, type TradeRoomState } from '../utils/tradeRoomLogic';
import type { TradeClientMessage, TradeServerMessage } from '../utils/tradeRoomProtocol';
import {
  markHostDisconnectedForGuest,
  P2P_TRADE_APP_ID,
  P2PHostRoomController,
  toP2PTrysteroRoomId,
  type P2PHostDispatchResult,
} from '../utils/p2pTradeSession';

export type P2PConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'error';

export interface P2PTradeClientCallbacks {
  onServerMessage: (msg: TradeServerMessage) => void;
  onStatusChange: (status: P2PConnectionStatus) => void;
}

const ACTION_NAMESPACE = 'folio-trade-rpc';
const HOST_READY_TIMEOUT_MS = 12000;
const GUEST_JOIN_TIMEOUT_MS = 22000;
const LEAVE_FLUSH_DELAY_MS = 70;
const JOIN_RETRY_DELAYS_MS = [1500, 3500, 6500, 10000];

// Explicit subset of verified live, ephemeral-event-capable Nostr relays (<500ms echo).
const VERIFIED_NOSTR_RELAYS = [
  'wss://relay.guggero.org',
  'wss://relay.snort.social',
  'wss://nos.lol',
  'wss://relay.primal.net',
  'wss://nostrelay.circum.space',
  'wss://nostr.sathoarder.com',
  'wss://soloco.nl',
  'wss://nostr.hifish.org',
];

const P2P_ROOM_CONFIG: NostrRoomConfig = {
  appId: P2P_TRADE_APP_ID,
  // Guest capacity is enforced strictly by P2PHostRoomController (1 host + 1 guest)
  // so stale WebRTC peer descriptors cannot falsely block reconnects with room-full.
  relayConfig: {
    urls: VERIFIED_NOSTR_RELAYS,
    warnOnRelayFailure: false,
  },
  rtcConfig: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
    ],
  },
};

function formatTrysteroError(err: RoomError): string {
  switch (err.code) {
    case 'room-full':
      return 'Esta sala 1 a 1 ya está completa (2/2 coleccionistas).';
    case 'relay-failed':
      return 'No se pudo conectar con la red de señalización P2P. Revisa tu conexión a Internet.';
    case 'peer-connect-failed':
    case 'handshake-failed':
      return 'No se pudo establecer el túnel WebRTC directo con el otro coleccionista (posible bloqueo NAT o firewall).';
    case 'peer-error':
      return 'Error de comunicación P2P con el compañero de intercambio.';
    default:
      return err.message || 'Error en la conexión directa P2P.';
  }
}

export class P2PTradeClient {
  private readonly callbacks: P2PTradeClientCallbacks;
  private role: 'host' | 'guest' | null = null;
  private room: Room | null = null;
  private action: MessageAction<string> | null = null;
  private hostController: P2PHostRoomController | null = null;

  private guestCode: string | null = null;
  private guestClientId: string | null = null;
  private hostPeerId: string | null = null;
  private latestGuestRoom: TradeRoomState | null = null;

  private joinTimeoutId = 0;
  private joinRetryTimers: number[] = [];
  private lastGuestError: string | null = null;
  private joinSettled = false;
  private sessionSeq = 0;
  private disposed = false;
  private unsubscribes: Unsubscribe[] = [];

  constructor(callbacks: P2PTradeClientCallbacks) {
    this.callbacks = callbacks;
  }

  private clearJoinTimer(): void {
    if (this.joinTimeoutId) {
      window.clearTimeout(this.joinTimeoutId);
      this.joinTimeoutId = 0;
    }
    for (const timerId of this.joinRetryTimers) {
      window.clearTimeout(timerId);
    }
    this.joinRetryTimers = [];
  }

  private async teardownSession(emitIdleStatus: boolean): Promise<void> {
    this.clearJoinTimer();
    const activeRoom = this.room;
    const unsubs = this.unsubscribes;

    this.room = null;
    this.action = null;
    this.hostController = null;
    this.role = null;
    this.guestCode = null;
    this.guestClientId = null;
    this.hostPeerId = null;
    this.latestGuestRoom = null;
    this.lastGuestError = null;
    this.joinSettled = false;
    this.unsubscribes = [];

    for (const unsub of unsubs) {
      try {
        unsub();
      } catch {
        // Ignore cleanup listener errors
      }
    }

    if (activeRoom) {
      try {
        await activeRoom.leave();
      } catch {
        // Ignore leave errors on teardown
      }
    }

    if (emitIdleStatus && !this.disposed) {
      this.callbacks.onStatusChange('idle');
    }
  }

  private async dispatchHostResult(
    result: P2PHostDispatchResult,
    action: MessageAction<string> | null,
    controller: P2PHostRoomController
  ): Promise<void> {
    if (this.disposed || this.hostController !== controller) return;

    const sendPayloads: Promise<unknown>[] = [];

    if (action) {
      for (const item of result.targeted) {
        sendPayloads.push(
          action.send(JSON.stringify(item.message), { target: item.peerId }).catch(() => {})
        );
      }
      if (result.broadcastToGuests) {
        const guestPeerIds = controller.getActiveGuestPeerIds();
        if (guestPeerIds.length > 0) {
          sendPayloads.push(
            action
              .send(JSON.stringify(result.broadcastToGuests), { target: guestPeerIds })
              .catch(() => {})
          );
        } else {
          sendPayloads.push(action.send(JSON.stringify(result.broadcastToGuests)).catch(() => {}));
        }
      }
    }

    for (const localMsg of result.localHostMessages) {
      this.callbacks.onServerMessage(localMsg);
    }

    if (sendPayloads.length > 0) {
      await Promise.all(sendPayloads);
    }

    if (result.closed) {
      await new Promise((resolve) => window.setTimeout(resolve, LEAVE_FLUSH_DELAY_MS));
      if (this.hostController === controller) {
        await this.teardownSession(true);
      }
    }
  }

  async createRoom(clientId: string, name: string): Promise<void> {
    const seq = ++this.sessionSeq;
    await this.teardownSession(false);
    if (this.disposed || seq !== this.sessionSeq) return;

    this.role = 'host';
    this.callbacks.onStatusChange('connecting');

    const controller = new P2PHostRoomController(clientId, name);
    this.hostController = controller;

    let room: Room;
    try {
      room = joinRoom(P2P_ROOM_CONFIG, toP2PTrysteroRoomId(controller.getCode()));
    } catch (err) {
      this.callbacks.onStatusChange('error');
      this.callbacks.onServerMessage({
        type: 'room_error',
        errorCode: 'P2P_INIT_FAILED',
        message:
          err instanceof Error
            ? err.message
            : 'No se pudo iniciar la sala P2P en este navegador.',
      });
      await this.teardownSession(false);
      return;
    }

    if (this.disposed || seq !== this.sessionSeq) {
      void room.leave().catch(() => {});
      return;
    }

    this.room = room;
    const action = room.makeAction<string>(ACTION_NAMESPACE);
    this.action = action;

    this.unsubscribes.push(
      action.onMessage((raw, ctx) => {
        if (this.disposed || this.hostController !== controller) return;
        try {
          const parsed = JSON.parse(raw) as TradeClientMessage;
          const dispatch = controller.handleMessage(ctx.peerId, parsed);
          void this.dispatchHostResult(dispatch, action, controller);
        } catch {
          void action
            .send(
              JSON.stringify({
                type: 'room_error',
                errorCode: 'BAD_PAYLOAD',
                message: 'Mensaje P2P inválido.',
              } satisfies TradeServerMessage),
              { target: ctx.peerId }
            )
            .catch(() => {});
        }
      }),
      room.onPeerLeave(({ peerId }) => {
        if (this.disposed || this.hostController !== controller) return;
        const dispatch = controller.handlePeerLeave(peerId);
        void this.dispatchHostResult(dispatch, action, controller);
      }),
      room.onError((err) => {
        if (this.disposed || this.hostController !== controller) return;
        if (err.code === 'relay-failed') {
          this.callbacks.onStatusChange('error');
          this.callbacks.onServerMessage({
            type: 'room_error',
            errorCode: err.code,
            message: formatTrysteroError(err),
          });
        } else if (err.code !== 'room-full' && err.code !== 'peer-connect-failed') {
          this.callbacks.onServerMessage({
            type: 'room_error',
            errorCode: err.code,
            message: formatTrysteroError(err),
          });
        }
      })
    );

    try {
      await Promise.race([
        room.ready,
        new Promise<never>((_, reject) => {
          window.setTimeout(
            () => reject(new Error('Tiempo de espera agotado al conectar con señalización P2P.')),
            HOST_READY_TIMEOUT_MS
          );
        }),
      ]);
    } catch (err) {
      if (this.disposed || seq !== this.sessionSeq) return;
      this.callbacks.onStatusChange('error');
      this.callbacks.onServerMessage({
        type: 'room_error',
        errorCode: 'RELAY_TIMEOUT',
        message:
          err instanceof Error
            ? err.message
            : 'No se pudo anunciar la sala en la red P2P. Revisa tu conexión.',
      });
      await this.teardownSession(false);
      return;
    }

    if (this.disposed || seq !== this.sessionSeq || this.hostController !== controller) return;

    this.callbacks.onStatusChange('connected');
    this.callbacks.onServerMessage({ type: 'room_state', room: controller.getRoom() });
  }

  async joinRoomByCode(rawCode: string, clientId: string, name: string): Promise<void> {
    const cleanCode = normalizeRoomCode(rawCode);
    const seq = ++this.sessionSeq;
    await this.teardownSession(false);
    if (this.disposed || seq !== this.sessionSeq) return;

    this.role = 'guest';
    this.guestCode = cleanCode;
    this.guestClientId = clientId;
    this.joinSettled = false;
    this.callbacks.onStatusChange('connecting');

    let room: Room;
    try {
      room = joinRoom(P2P_ROOM_CONFIG, toP2PTrysteroRoomId(cleanCode));
    } catch (err) {
      this.callbacks.onStatusChange('error');
      this.callbacks.onServerMessage({
        type: 'room_error',
        errorCode: 'P2P_INIT_FAILED',
        message:
          err instanceof Error
            ? err.message
            : 'No se pudo iniciar la conexión P2P en este navegador.',
      });
      await this.teardownSession(false);
      return;
    }

    if (this.disposed || seq !== this.sessionSeq) {
      void room.leave().catch(() => {});
      return;
    }

    this.room = room;
    const action = room.makeAction<string>(ACTION_NAMESPACE);
    this.action = action;

    this.joinTimeoutId = window.setTimeout(() => {
      if (this.disposed || seq !== this.sessionSeq || this.joinSettled) return;
      this.joinSettled = true;
      this.clearJoinTimer();
      this.callbacks.onStatusChange('error');
      const fallbackMessage = this.lastGuestError
        ? `${this.lastGuestError} Verifica también que ambos dispositivos estén en la misma dirección de Folio.`
        : `No se encontró ninguna sala activa con el código ${cleanCode}. Verifica el código con el anfitrión y asegúrate de que ambos dispositivos abran la misma dirección de Folio.`;
      this.callbacks.onServerMessage({
        type: 'room_error',
        errorCode: 'ROOM_NOT_FOUND',
        message: fallbackMessage,
      });
      void this.teardownSession(false);
    }, GUEST_JOIN_TIMEOUT_MS);

    const sendJoinToPeer = (peerId: string) => {
      if (this.disposed || seq !== this.sessionSeq || this.joinSettled) return;
      const joinMsg: TradeClientMessage = {
        type: 'join_room',
        code: cleanCode,
        clientId,
        name,
      };
      void action.send(JSON.stringify(joinMsg), { target: peerId }).catch(() => {});
    };

    const scheduleJoinAttempts = (peerId: string) => {
      sendJoinToPeer(peerId);
      for (const delay of JOIN_RETRY_DELAYS_MS) {
        const timerId = window.setTimeout(() => {
          sendJoinToPeer(peerId);
        }, delay);
        this.joinRetryTimers.push(timerId);
      }
    };

    this.unsubscribes.push(
      room.onPeerJoin(({ peerId }) => {
        if (this.disposed || seq !== this.sessionSeq) return;
        scheduleJoinAttempts(peerId);
      }),
      action.onMessage((raw, ctx) => {
        if (this.disposed || seq !== this.sessionSeq) return;
        try {
          const msg = JSON.parse(raw) as TradeServerMessage;
          if (msg.type === 'room_state') {
            this.hostPeerId = ctx.peerId;
            this.latestGuestRoom = msg.room;
            this.lastGuestError = null;
            this.joinSettled = true;
            this.clearJoinTimer();
            this.callbacks.onStatusChange('connected');
            this.callbacks.onServerMessage(msg);
          } else if (msg.type === 'room_error') {
            if (!this.joinSettled) {
              this.joinSettled = true;
              this.clearJoinTimer();
              this.callbacks.onStatusChange('error');
              this.callbacks.onServerMessage(msg);
              void this.teardownSession(false);
            } else {
              this.callbacks.onServerMessage(msg);
            }
          } else if (msg.type === 'room_closed') {
            this.joinSettled = true;
            this.clearJoinTimer();
            this.callbacks.onServerMessage(msg);
            void this.teardownSession(true);
          }
        } catch {
          // Ignore malformed message
        }
      }),
      room.onPeerLeave(({ peerId }) => {
        if (this.disposed || seq !== this.sessionSeq) return;
        if (this.hostPeerId && peerId === this.hostPeerId && this.latestGuestRoom) {
          this.latestGuestRoom = markHostDisconnectedForGuest(this.latestGuestRoom);
          this.callbacks.onStatusChange('reconnecting');
          this.callbacks.onServerMessage({
            type: 'room_state',
            room: this.latestGuestRoom,
          });
        }
      }),
      room.onError((err) => {
        if (this.disposed || seq !== this.sessionSeq) return;
        const formatted = formatTrysteroError(err);
        if (!this.joinSettled) {
          // Transient peer errors should not abort the entire join before retries/relays finish.
          if (err.code === 'room-full' || err.code === 'relay-failed') {
            this.joinSettled = true;
            this.clearJoinTimer();
            this.callbacks.onStatusChange('error');
            this.callbacks.onServerMessage({
              type: 'room_error',
              errorCode: err.code,
              message: formatted,
            });
            void this.teardownSession(false);
          } else {
            this.lastGuestError = formatted;
          }
        } else if (err.code === 'peer-connect-failed' || err.code === 'relay-failed') {
          this.callbacks.onServerMessage({
            type: 'room_error',
            errorCode: err.code,
            message: formatted,
          });
        }
      })
    );

    // Handle any peer that became active before listeners attached.
    try {
      const existingPeerIds = Object.keys(room.getPeers());
      for (const peerId of existingPeerIds) {
        scheduleJoinAttempts(peerId);
      }
    } catch {
      // Ignore if peer map isn't ready yet
    }
  }

  async sendInRoom(msg: TradeClientMessage): Promise<void> {
    if (this.disposed) return;

    if (msg.type === 'create_room') {
      await this.createRoom(msg.clientId, msg.name);
      return;
    }

    if (msg.type === 'join_room') {
      await this.joinRoomByCode(msg.code, msg.clientId, msg.name);
      return;
    }

    if (this.role === 'host' && this.hostController) {
      const dispatch = this.hostController.handleMessage(null, msg);
      await this.dispatchHostResult(dispatch, this.action, this.hostController);
      return;
    }

    if (this.role === 'guest' && this.action) {
      if (msg.type === 'leave_room') {
        const targetOpts = this.hostPeerId ? { target: this.hostPeerId } : undefined;
        await this.action.send(JSON.stringify(msg), targetOpts).catch(() => {});
        await new Promise((resolve) => window.setTimeout(resolve, LEAVE_FLUSH_DELAY_MS));
        await this.teardownSession(true);
        return;
      }

      if (!this.hostPeerId) {
        this.callbacks.onServerMessage({
          type: 'room_error',
          errorCode: 'WAIT_FOR_PARTNER',
          message: 'Esperando reconexión P2P con el anfitrión...',
        });
        return;
      }

      await this.action.send(JSON.stringify(msg), { target: this.hostPeerId }).catch(() => {
        this.callbacks.onServerMessage({
          type: 'room_error',
          errorCode: 'SEND_FAILED',
          message: 'No se pudo enviar la acción por P2P. Reintentando conexión...',
        });
      });
    }
  }

  async leaveRoom(): Promise<void> {
    if (this.role === 'host' && this.hostController) {
      const code = this.hostController.getCode();
      const clientId = this.hostController.getRoom().host.clientId;
      await this.sendInRoom({ type: 'leave_room', code, clientId });
      return;
    }

    if (this.role === 'guest' && this.guestCode && this.guestClientId) {
      await this.sendInRoom({
        type: 'leave_room',
        code: this.guestCode,
        clientId: this.guestClientId,
      });
      return;
    }

    ++this.sessionSeq;
    await this.teardownSession(true);
  }

  async destroy(): Promise<void> {
    if (this.disposed) return;
    ++this.sessionSeq;
    try {
      if (this.role === 'host' && this.hostController && this.action && !this.hostController.isClosed()) {
        const code = this.hostController.getCode();
        const clientId = this.hostController.getRoom().host.clientId;
        const dispatch = this.hostController.handleMessage(null, {
          type: 'leave_room',
          code,
          clientId,
        });
        if (dispatch.broadcastToGuests) {
          const guestPeers = this.hostController.getActiveGuestPeerIds();
          await this.action
            .send(
              JSON.stringify(dispatch.broadcastToGuests),
              guestPeers.length > 0 ? { target: guestPeers } : undefined
            )
            .catch(() => {});
        }
      } else if (this.role === 'guest' && this.guestCode && this.guestClientId && this.action && this.hostPeerId) {
        await this.action
          .send(
            JSON.stringify({
              type: 'leave_room',
              code: this.guestCode,
              clientId: this.guestClientId,
            } satisfies TradeClientMessage),
            { target: this.hostPeerId }
          )
          .catch(() => {});
      }
    } finally {
      this.disposed = true;
      await this.teardownSession(false);
    }
  }
}
