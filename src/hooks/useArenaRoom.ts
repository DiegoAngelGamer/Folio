import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getOrCreateTradeClientId,
  loadTradeDisplayName,
  saveTradeDisplayName,
} from '../services/storageService';
import type { OwnedCardInstance, TradeCardSnapshot } from '../types/cards';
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
} from '../utils/arenaRoomLogic';
import type { ArenaClientMessage, ArenaServerMessage } from '../utils/arenaRoomProtocol';
import type { ArenaTurnAction } from '../utils/pokemonArenaLogic';
import { resolveTradeTransportMode } from '../utils/p2pTradeSession';

export type ArenaSocketStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'error';

function toSnapshot(card: OwnedCardInstance): TradeCardSnapshot {
  return {
    instanceId: card.instanceId,
    cardId: card.cardId,
    finishId: card.finishId,
    serial: card.serial,
    pulledAt: card.pulledAt,
  };
}

function resolveArenaWsUrl(): string {
  const custom = import.meta.env.VITE_ARENA_WS_URL;
  if (typeof custom === 'string' && custom.trim()) return custom.trim();
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/arena`;
}

// Local BroadcastChannel fallback when backend WebSocket is unreachable (static preview or offline tabs)
class LocalArenaBroadcastFallback {
  private channel: BroadcastChannel | null = null;
  private hostedRoom: ArenaRoomState | null = null;
  private activeCode: string | null = null;

  constructor(
    private clientId: string,
    private onMessage: (msg: ArenaServerMessage) => void
  ) {
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel('folio_arena_room_bus_v1');
      this.channel.onmessage = (ev) => {
        const packet = ev.data as
          | { kind: 'client'; msg: ArenaClientMessage; senderId: string }
          | { kind: 'server'; code: string; msg: ArenaServerMessage; targetClientId?: string };
        if (!packet) return;

        if (packet.kind === 'client' && this.hostedRoom) {
          this.handleAsHost(packet.msg);
        } else if (
          packet.kind === 'server' &&
          this.activeCode === packet.code &&
          (!packet.targetClientId || packet.targetClientId === this.clientId)
        ) {
          this.onMessage(packet.msg);
        }
      };
    }
  }

  private emitServer(code: string, msg: ArenaServerMessage, targetClientId?: string) {
    if (!targetClientId || targetClientId === this.clientId) {
      this.onMessage(msg);
    }
    this.channel?.postMessage({ kind: 'server', code, msg, targetClientId });
  }

  private handleAsHost(msg: ArenaClientMessage) {
    if (!this.hostedRoom) return;
    if (msg.type === 'ping') return;

    if (msg.type === 'join_room') {
      if (normalizeRoomCode(msg.code) !== this.hostedRoom.code) return;
      const res = joinArenaRoom(this.hostedRoom, msg.clientId, msg.name);
      if (!res.ok) {
        this.emitServer(
          this.hostedRoom.code,
          { type: 'room_error', errorCode: res.errorCode, message: res.message },
          msg.clientId
        );
        return;
      }
      this.hostedRoom = res.room;
      this.emitServer(this.hostedRoom.code, { type: 'room_state', room: this.hostedRoom });
      return;
    }

    if ('code' in msg && normalizeRoomCode(msg.code) !== this.hostedRoom.code) return;
    const clientId = 'clientId' in msg ? msg.clientId : '';
    const seat = findArenaSeatByClientId(this.hostedRoom, clientId);
    if (!seat) return;

    if (msg.type === 'leave_room') {
      const res = disconnectArenaSeat(this.hostedRoom, seat, true);
      if (!res.room) {
        const code = this.hostedRoom.code;
        this.hostedRoom = null;
        this.emitServer(code, {
          type: 'room_closed',
          code,
          reason: 'El anfitrión ha cerrado la sala de combate Pokémon.',
        });
      } else {
        this.hostedRoom = res.room;
        this.emitServer(this.hostedRoom.code, { type: 'room_state', room: this.hostedRoom });
      }
      return;
    }

    if (msg.type === 'set_squad') {
      const res = updateArenaSeatSquad(this.hostedRoom, seat, msg.squad);
      if (!res.ok) {
        this.emitServer(
          this.hostedRoom.code,
          { type: 'room_error', errorCode: res.errorCode, message: res.message },
          clientId
        );
        return;
      }
      this.hostedRoom = res.room;
      this.emitServer(this.hostedRoom.code, { type: 'room_state', room: this.hostedRoom });
    } else if (msg.type === 'set_ready') {
      const res = setArenaSeatReady(this.hostedRoom, seat, msg.ready);
      if (!res.ok) {
        this.emitServer(
          this.hostedRoom.code,
          { type: 'room_error', errorCode: res.errorCode, message: res.message },
          clientId
        );
        return;
      }
      this.hostedRoom = res.room;
      this.emitServer(this.hostedRoom.code, { type: 'room_state', room: this.hostedRoom });
    } else if (msg.type === 'submit_action') {
      const res = submitArenaTurnAction(this.hostedRoom, seat, msg.action);
      if (!res.ok) {
        this.emitServer(
          this.hostedRoom.code,
          { type: 'room_error', errorCode: res.errorCode, message: res.message },
          clientId
        );
        return;
      }
      this.hostedRoom = res.room;
      this.emitServer(this.hostedRoom.code, { type: 'room_state', room: this.hostedRoom });
    } else if (msg.type === 'forced_switch') {
      const res = submitArenaForcedSwitch(this.hostedRoom, seat, msg.targetIndex);
      if (!res.ok) {
        this.emitServer(
          this.hostedRoom.code,
          { type: 'room_error', errorCode: res.errorCode, message: res.message },
          clientId
        );
        return;
      }
      this.hostedRoom = res.room;
      this.emitServer(this.hostedRoom.code, { type: 'room_state', room: this.hostedRoom });
    } else if (msg.type === 'rematch' && this.hostedRoom.status === 'finished') {
      this.hostedRoom = resetArenaRoomForRematch(this.hostedRoom);
      this.emitServer(this.hostedRoom.code, { type: 'room_state', room: this.hostedRoom });
    }
  }

  send(msg: ArenaClientMessage) {
    if (msg.type === 'create_room') {
      const code = generateRoomCode();
      this.activeCode = code;
      this.hostedRoom = createArenaRoom(code, msg.clientId, msg.name);
      this.onMessage({ type: 'room_state', room: this.hostedRoom });
      return;
    }

    if (msg.type === 'join_room') {
      this.activeCode = normalizeRoomCode(msg.code);
      if (this.hostedRoom && this.hostedRoom.code === this.activeCode) {
        this.handleAsHost(msg);
      } else {
        this.channel?.postMessage({ kind: 'client', msg, senderId: this.clientId });
      }
      return;
    }

    if (this.hostedRoom && 'code' in msg && normalizeRoomCode(msg.code) === this.hostedRoom.code) {
      this.handleAsHost(msg);
    } else {
      this.channel?.postMessage({ kind: 'client', msg, senderId: this.clientId });
    }
  }

  destroy() {
    this.channel?.close();
    this.channel = null;
  }
}

export function useArenaRoom() {
  const initialMode = resolveTradeTransportMode(window.location.hostname);
  const clientIdRef = useRef<string>(getOrCreateTradeClientId());
  const transportModeRef = useRef<'ws' | 'local'>(initialMode === 'ws' ? 'ws' : 'local');
  const wsRef = useRef<WebSocket | null>(null);
  const localBusRef = useRef<LocalArenaBroadcastFallback | null>(null);
  const activeCodeRef = useRef<string | null>(null);
  const intentionalCloseRef = useRef(false);

  const [displayName, setDisplayNameState] = useState<string>(() => loadTradeDisplayName());
  const displayNameRef = useRef(displayName);
  displayNameRef.current = displayName;

  const [socketStatus, setSocketStatus] = useState<ArenaSocketStatus>('idle');
  const [room, setRoom] = useState<ArenaRoomState | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [closedNotice, setClosedNotice] = useState<string>('');

  const setDisplayName = useCallback((next: string) => {
    setDisplayNameState(next);
    saveTradeDisplayName(next);
  }, []);

  const handleServerMessage = useCallback((msg: ArenaServerMessage) => {
    if (msg.type === 'room_state') {
      activeCodeRef.current = msg.room.code;
      setRoom(msg.room);
      setErrorMessage('');
      setClosedNotice('');
      setSocketStatus('connected');
    } else if (msg.type === 'room_error') {
      setErrorMessage(msg.message);
    } else if (msg.type === 'room_closed') {
      activeCodeRef.current = null;
      setRoom(null);
      setClosedNotice(msg.reason);
    }
  }, []);

  const getLocalFallback = useCallback(() => {
    if (!localBusRef.current) {
      localBusRef.current = new LocalArenaBroadcastFallback(
        clientIdRef.current,
        handleServerMessage
      );
    }
    return localBusRef.current;
  }, [handleServerMessage]);

  const ensureSocket = useCallback((): Promise<WebSocket> => {
    const existing = wsRef.current;
    if (existing && existing.readyState === WebSocket.OPEN) {
      return Promise.resolve(existing);
    }

    intentionalCloseRef.current = false;
    setSocketStatus('connecting');
    const url = resolveArenaWsUrl();

    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      wsRef.current = ws;
      let settled = false;

      ws.addEventListener('open', () => {
        setSocketStatus('connected');
        if (!settled) {
          settled = true;
          resolve(ws);
        }
      });

      ws.addEventListener('message', (ev) => {
        try {
          handleServerMessage(JSON.parse(String(ev.data)) as ArenaServerMessage);
        } catch {
          // Ignore malformed frame
        }
      });

      ws.addEventListener('error', () => {
        if (!settled) {
          settled = true;
          setSocketStatus('error');
          reject(new Error('No se pudo conectar al servidor de Arena PKM.'));
        }
      });

      ws.addEventListener('close', () => {
        if (wsRef.current === ws) wsRef.current = null;
        if (!intentionalCloseRef.current && activeCodeRef.current) {
          setSocketStatus('reconnecting');
        } else {
          setSocketStatus('idle');
        }
      });
    });
  }, [handleServerMessage]);

  const sendMessage = useCallback(
    async (payload: ArenaClientMessage) => {
      if (transportModeRef.current === 'local') {
        getLocalFallback().send(payload);
        return;
      }

      try {
        const ws = await ensureSocket();
        ws.send(JSON.stringify(payload));
      } catch {
        // Fallback smoothly to same-origin BroadcastChannel if WS unavailable
        transportModeRef.current = 'local';
        wsRef.current?.close();
        wsRef.current = null;
        getLocalFallback().send(payload);
      }
    },
    [ensureSocket, getLocalFallback]
  );

  const createRoom = useCallback(
    async (nameOverride?: string) => {
      setErrorMessage('');
      setClosedNotice('');
      const finalName = (nameOverride ?? displayNameRef.current).trim() || 'Coleccionista';
      setDisplayName(finalName);
      await sendMessage({
        type: 'create_room',
        clientId: clientIdRef.current,
        name: finalName,
      });
    },
    [sendMessage, setDisplayName]
  );

  const joinRoom = useCallback(
    async (rawCode: string, nameOverride?: string) => {
      const cleanCode = normalizeRoomCode(rawCode);
      if (cleanCode.length < 4) {
        setErrorMessage('Introduce un código de sala válido.');
        return;
      }
      setErrorMessage('');
      setClosedNotice('');
      const finalName = (nameOverride ?? displayNameRef.current).trim() || 'Coleccionista';
      setDisplayName(finalName);
      await sendMessage({
        type: 'join_room',
        code: cleanCode,
        clientId: clientIdRef.current,
        name: finalName,
      });
    },
    [sendMessage, setDisplayName]
  );

  const syncSquad = useCallback(
    (cards: OwnedCardInstance[]) => {
      const code = activeCodeRef.current;
      if (!code) return;
      void sendMessage({
        type: 'set_squad',
        code,
        clientId: clientIdRef.current,
        squad: cards.slice(0, 3).map(toSnapshot),
      });
    },
    [sendMessage]
  );

  const setReady = useCallback(
    (ready: boolean) => {
      const code = activeCodeRef.current;
      if (!code) return;
      void sendMessage({
        type: 'set_ready',
        code,
        clientId: clientIdRef.current,
        ready,
      });
    },
    [sendMessage]
  );

  const submitAction = useCallback(
    (action: ArenaTurnAction) => {
      const code = activeCodeRef.current;
      if (!code) return;
      void sendMessage({
        type: 'submit_action',
        code,
        clientId: clientIdRef.current,
        action,
      });
    },
    [sendMessage]
  );

  const submitForcedSwitch = useCallback(
    (targetIndex: number) => {
      const code = activeCodeRef.current;
      if (!code) return;
      void sendMessage({
        type: 'forced_switch',
        code,
        clientId: clientIdRef.current,
        targetIndex,
      });
    },
    [sendMessage]
  );

  const requestRematch = useCallback(() => {
    const code = activeCodeRef.current;
    if (!code) return;
    void sendMessage({
      type: 'rematch',
      code,
      clientId: clientIdRef.current,
    });
  }, [sendMessage]);

  const leaveRoom = useCallback(() => {
    const code = activeCodeRef.current;
    activeCodeRef.current = null;
    if (code) {
      if (transportModeRef.current === 'local') {
        getLocalFallback().send({
          type: 'leave_room',
          code,
          clientId: clientIdRef.current,
        });
      } else if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'leave_room',
            code,
            clientId: clientIdRef.current,
          } satisfies ArenaClientMessage)
        );
      }
    }
    setRoom(null);
    setErrorMessage('');
    setClosedNotice('');
  }, [getLocalFallback]);

  useEffect(() => {
    return () => {
      intentionalCloseRef.current = true;
      const code = activeCodeRef.current;
      if (code && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'leave_room',
            code,
            clientId: clientIdRef.current,
          } satisfies ArenaClientMessage)
        );
      }
      wsRef.current?.close();
      wsRef.current = null;
      localBusRef.current?.destroy();
      localBusRef.current = null;
    };
  }, []);

  return {
    clientId: clientIdRef.current,
    displayName,
    setDisplayName,
    socketStatus,
    room,
    errorMessage,
    closedNotice,
    clearError: () => {
      setErrorMessage('');
      setClosedNotice('');
    },
    createRoom,
    joinRoom,
    syncSquad,
    setReady,
    submitAction,
    submitForcedSwitch,
    requestRematch,
    leaveRoom,
  };
}
