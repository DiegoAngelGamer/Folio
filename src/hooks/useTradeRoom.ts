import { useCallback, useEffect, useRef, useState } from 'react';
import type { OwnedCardInstance, TradeCardSnapshot } from '../types/cards';
import {
  getOrCreateTradeClientId,
  loadTradeDisplayName,
  saveTradeDisplayName,
} from '../services/storageService';
import { P2PTradeClient } from '../services/p2pTradeClient';
import {
  resolveTradeTransportMode,
  resolveTradeWsUrl,
  type TradeTransportMode,
} from '../utils/p2pTradeSession';
import { normalizeRoomCode, type TradeRoomState } from '../utils/tradeRoomLogic';
import type { TradeClientMessage, TradeServerMessage } from '../utils/tradeRoomProtocol';

export type TradeSocketStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'error';

function toSnapshot(card: OwnedCardInstance): TradeCardSnapshot {
  return {
    instanceId: card.instanceId,
    cardId: card.cardId,
    finishId: card.finishId,
    serial: card.serial,
    pulledAt: card.pulledAt,
  };
}

function getConfiguredTradeWsUrl(): string {
  const raw = import.meta.env.VITE_TRADE_WS_URL;
  return typeof raw === 'string' ? raw.trim() : '';
}

export function useTradeRoom() {
  const configuredWsUrl = getConfiguredTradeWsUrl();
  const initialMode = resolveTradeTransportMode(window.location.hostname, configuredWsUrl);

  const clientIdRef = useRef<string>(getOrCreateTradeClientId());
  const transportModeRef = useRef<TradeTransportMode>(initialMode);
  const wsRef = useRef<WebSocket | null>(null);
  const p2pRef = useRef<P2PTradeClient | null>(null);
  const activeCodeRef = useRef<string | null>(null);
  const reconnectTimerRef = useRef<number>(0);
  const intentionalCloseRef = useRef(false);

  const [displayName, setDisplayNameState] = useState<string>(() => loadTradeDisplayName());
  const displayNameRef = useRef(displayName);
  displayNameRef.current = displayName;

  const [transportMode, setTransportMode] = useState<TradeTransportMode>(initialMode);
  const [socketStatus, setSocketStatus] = useState<TradeSocketStatus>('idle');
  const [room, setRoom] = useState<TradeRoomState | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [closedNotice, setClosedNotice] = useState<string>('');

  const setDisplayName = useCallback((nextName: string) => {
    setDisplayNameState(nextName);
    saveTradeDisplayName(nextName);
  }, []);

  const clearReconnectTimer = () => {
    if (reconnectTimerRef.current) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = 0;
    }
  };

  const handleServerMessage = useCallback((msg: TradeServerMessage) => {
    if (msg.type === 'room_state') {
      activeCodeRef.current = msg.room.code;
      setRoom(msg.room);
      setErrorMessage('');
      setClosedNotice('');
    } else if (msg.type === 'room_error') {
      setErrorMessage(msg.message);
    } else if (msg.type === 'room_closed') {
      activeCodeRef.current = null;
      setRoom(null);
      setClosedNotice(msg.reason);
    }
  }, []);

  const ensureP2PClient = useCallback((): P2PTradeClient => {
    if (!p2pRef.current) {
      p2pRef.current = new P2PTradeClient({
        onServerMessage: handleServerMessage,
        onStatusChange: (status) => setSocketStatus(status),
      });
    }
    return p2pRef.current;
  }, [handleServerMessage]);

  const ensureSocket = useCallback((): Promise<WebSocket> => {
    const existing = wsRef.current;
    if (existing && existing.readyState === WebSocket.OPEN) {
      return Promise.resolve(existing);
    }

    if (existing && existing.readyState === WebSocket.CONNECTING) {
      return new Promise((resolve, reject) => {
        const onOpen = () => {
          existing.removeEventListener('open', onOpen);
          existing.removeEventListener('error', onErr);
          resolve(existing);
        };
        const onErr = () => {
          existing.removeEventListener('open', onOpen);
          existing.removeEventListener('error', onErr);
          reject(new Error('No se pudo conectar con la sala en tiempo real.'));
        };
        existing.addEventListener('open', onOpen);
        existing.addEventListener('error', onErr);
      });
    }

    intentionalCloseRef.current = false;
    setSocketStatus('connecting');
    setErrorMessage('');

    const wsUrl = resolveTradeWsUrl(window.location, configuredWsUrl);

    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;
      let settled = false;

      ws.addEventListener('open', () => {
        setSocketStatus('connected');
        if (!settled) {
          settled = true;
          resolve(ws);
        }
        if (activeCodeRef.current) {
          const rejoinMsg: TradeClientMessage = {
            type: 'join_room',
            code: activeCodeRef.current,
            clientId: clientIdRef.current,
            name: displayNameRef.current,
          };
          ws.send(JSON.stringify(rejoinMsg));
        }
      });

      ws.addEventListener('message', (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as TradeServerMessage;
          handleServerMessage(msg);
        } catch {
          // Ignore malformed frame
        }
      });

      ws.addEventListener('error', () => {
        if (!settled) {
          settled = true;
          setSocketStatus('error');
          reject(new Error('Error al conectar con el servidor de intercambio.'));
        }
      });

      ws.addEventListener('close', () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (intentionalCloseRef.current) {
          setSocketStatus('idle');
          return;
        }
        if (activeCodeRef.current && transportModeRef.current === 'ws') {
          setSocketStatus('reconnecting');
          clearReconnectTimer();
          reconnectTimerRef.current = window.setTimeout(() => {
            void ensureSocket().catch(() => {
              setErrorMessage('Conexión perdida con la sala. Reintentando...');
            });
          }, 1400);
        } else {
          setSocketStatus('idle');
        }
      });
    });
  }, [configuredWsUrl, handleServerMessage]);

  const sendMessage = useCallback(
    async (payload: TradeClientMessage) => {
      if (transportModeRef.current === 'p2p') {
        await ensureP2PClient().sendInRoom(payload);
        return;
      }

      try {
        const ws = await ensureSocket();
        ws.send(JSON.stringify(payload));
      } catch (err) {
        // Automatic seamless fallback to serverless P2P when no custom WS endpoint is pinned
        // and no active WS room exists yet (e.g., static preview environments).
        if (!configuredWsUrl && !activeCodeRef.current) {
          intentionalCloseRef.current = true;
          clearReconnectTimer();
          wsRef.current?.close();
          wsRef.current = null;
          transportModeRef.current = 'p2p';
          setTransportMode('p2p');
          setErrorMessage('');
          await ensureP2PClient().sendInRoom(payload);
          return;
        }
        setErrorMessage(err instanceof Error ? err.message : 'No hay conexión con la sala.');
      }
    },
    [configuredWsUrl, ensureP2PClient, ensureSocket]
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

  const syncCardsOnTable = useCallback(
    (cards: OwnedCardInstance[]) => {
      const code = activeCodeRef.current;
      if (!code) return;
      void sendMessage({
        type: 'set_cards',
        code,
        clientId: clientIdRef.current,
        cards: cards.slice(0, 5).map(toSnapshot),
      });
    },
    [sendMessage]
  );

  const setAccepted = useCallback(
    (accepted: boolean) => {
      const code = activeCodeRef.current;
      if (!code) return;
      void sendMessage({
        type: 'set_accepted',
        code,
        clientId: clientIdRef.current,
        accepted,
      });
    },
    [sendMessage]
  );

  const respondFinalConfirm = useCallback(
    (confirmed: boolean) => {
      const code = activeCodeRef.current;
      if (!code) return;
      void sendMessage({
        type: 'confirm_final',
        code,
        clientId: clientIdRef.current,
        confirmed,
      });
    },
    [sendMessage]
  );

  const startNewRound = useCallback(() => {
    const code = activeCodeRef.current;
    if (!code) return;
    void sendMessage({
      type: 'new_round',
      code,
      clientId: clientIdRef.current,
    });
  }, [sendMessage]);

  const leaveRoom = useCallback(() => {
    const code = activeCodeRef.current;
    activeCodeRef.current = null;
    clearReconnectTimer();

    if (transportModeRef.current === 'p2p') {
      void p2pRef.current?.leaveRoom();
    } else if (code && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'leave_room',
          code,
          clientId: clientIdRef.current,
        } satisfies TradeClientMessage)
      );
    }

    setRoom(null);
    setErrorMessage('');
    setClosedNotice('');
  }, []);

  useEffect(() => {
    return () => {
      clearReconnectTimer();
      intentionalCloseRef.current = true;
      const code = activeCodeRef.current;
      if (code && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'leave_room',
            code,
            clientId: clientIdRef.current,
          } satisfies TradeClientMessage)
        );
      }
      wsRef.current?.close();
      wsRef.current = null;
      if (p2pRef.current) {
        void p2pRef.current.destroy();
        p2pRef.current = null;
      }
    };
  }, []);

  return {
    clientId: clientIdRef.current,
    displayName,
    setDisplayName,
    transportMode,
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
    syncCardsOnTable,
    setAccepted,
    respondFinalConfirm,
    startNewRound,
    leaveRoom,
  };
}
