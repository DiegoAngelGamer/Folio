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

const WS_CONNECT_TIMEOUT_MS = 5500;

interface PendingJoinAttempt {
  code: string;
  clientId: string;
  name: string;
}

export function useTradeRoom() {
  const configuredWsUrl = getConfiguredTradeWsUrl();
  const initialMode = resolveTradeTransportMode(window.location.hostname, configuredWsUrl);

  const clientIdRef = useRef<string>(getOrCreateTradeClientId());
  const transportModeRef = useRef<TradeTransportMode>(initialMode);
  const wsRef = useRef<WebSocket | null>(null);
  const p2pRef = useRef<P2PTradeClient | null>(null);
  const activeCodeRef = useRef<string | null>(null);
  const pendingJoinRef = useRef<PendingJoinAttempt | null>(null);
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

  const switchTransportMode = useCallback((nextMode: TradeTransportMode) => {
    transportModeRef.current = nextMode;
    setTransportMode(nextMode);
  }, []);

  const handleServerMessageRef = useRef<(msg: TradeServerMessage) => void>(() => {});

  const ensureP2PClient = useCallback((): P2PTradeClient => {
    if (!p2pRef.current) {
      p2pRef.current = new P2PTradeClient({
        onServerMessage: (msg) => handleServerMessageRef.current(msg),
        onStatusChange: (status) => setSocketStatus(status),
      });
    }
    return p2pRef.current;
  }, []);

  const handleServerMessage = useCallback(
    (msg: TradeServerMessage) => {
      if (msg.type === 'room_state') {
        pendingJoinRef.current = null;
        activeCodeRef.current = msg.room.code;
        setRoom(msg.room);
        setErrorMessage('');
        setClosedNotice('');
      } else if (msg.type === 'room_error') {
        // Cross-transport rescue: if WS reports ROOM_NOT_FOUND for an active join attempt
        // (e.g., host created the room on GitHub Pages, another server instance, or P2P fallback),
        // seamlessly probe P2P for the same code before giving up.
        if (
          msg.errorCode === 'ROOM_NOT_FOUND' &&
          transportModeRef.current === 'ws' &&
          !configuredWsUrl &&
          !activeCodeRef.current &&
          pendingJoinRef.current
        ) {
          const pending = pendingJoinRef.current;
          pendingJoinRef.current = null;
          intentionalCloseRef.current = true;
          clearReconnectTimer();
          wsRef.current?.close();
          wsRef.current = null;
          switchTransportMode('p2p');
          setErrorMessage('');
          void ensureP2PClient().joinRoomByCode(pending.code, pending.clientId, pending.name);
          return;
        }
        pendingJoinRef.current = null;
        setErrorMessage(msg.message);
      } else if (msg.type === 'room_closed') {
        pendingJoinRef.current = null;
        activeCodeRef.current = null;
        setRoom(null);
        setClosedNotice(msg.reason);
      }
    },
    [configuredWsUrl, ensureP2PClient, switchTransportMode]
  );
  handleServerMessageRef.current = handleServerMessage;

  const ensureSocket = useCallback((): Promise<WebSocket> => {
    const existing = wsRef.current;
    if (existing && existing.readyState === WebSocket.OPEN) {
      return Promise.resolve(existing);
    }

    if (existing && existing.readyState === WebSocket.CONNECTING) {
      return new Promise((resolve, reject) => {
        let settled = false;
        const timeoutId = window.setTimeout(() => {
          if (settled) return;
          settled = true;
          existing.removeEventListener('open', onOpen);
          existing.removeEventListener('error', onErr);
          reject(new Error('Tiempo de espera agotado al conectar con la sala.'));
        }, WS_CONNECT_TIMEOUT_MS);
        const onOpen = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timeoutId);
          existing.removeEventListener('open', onOpen);
          existing.removeEventListener('error', onErr);
          resolve(existing);
        };
        const onErr = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timeoutId);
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

      const timeoutId = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        try {
          ws.close();
        } catch {
          // Ignore close errors
        }
        setSocketStatus('error');
        reject(new Error('Tiempo de espera agotado al conectar con el servidor de intercambio.'));
      }, WS_CONNECT_TIMEOUT_MS);

      ws.addEventListener('open', () => {
        window.clearTimeout(timeoutId);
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
        window.clearTimeout(timeoutId);
        if (!settled) {
          settled = true;
          if (wsRef.current === ws) {
            wsRef.current = null;
          }
          setSocketStatus('error');
          reject(new Error('Error al conectar con el servidor de intercambio.'));
        }
      });

      ws.addEventListener('close', () => {
        window.clearTimeout(timeoutId);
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

      let wsError: unknown = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const ws = await ensureSocket();
          ws.send(JSON.stringify(payload));
          return;
        } catch (err) {
          wsError = err;
          if (attempt === 0 && !activeCodeRef.current) {
            await new Promise((resolve) => window.setTimeout(resolve, 450));
          }
        }
      }

      // Automatic seamless fallback to serverless P2P when no custom WS endpoint is pinned
      // and no active WS room exists yet (e.g., static preview environments).
      if (!configuredWsUrl && !activeCodeRef.current) {
        intentionalCloseRef.current = true;
        clearReconnectTimer();
        wsRef.current?.close();
        wsRef.current = null;
        switchTransportMode('p2p');
        setErrorMessage('');
        await ensureP2PClient().sendInRoom(payload);
        return;
      }
      setErrorMessage(wsError instanceof Error ? wsError.message : 'No hay conexión con la sala.');
    },
    [configuredWsUrl, ensureP2PClient, ensureSocket, switchTransportMode]
  );

  const createRoom = useCallback(
    async (nameOverride?: string, options?: { preferP2P?: boolean }) => {
      setErrorMessage('');
      setClosedNotice('');
      pendingJoinRef.current = null;
      const targetMode: TradeTransportMode = options?.preferP2P ? 'p2p' : initialMode;
      if (!activeCodeRef.current && transportModeRef.current !== targetMode) {
        if (transportModeRef.current === 'p2p') {
          void p2pRef.current?.leaveRoom();
        } else if (wsRef.current) {
          intentionalCloseRef.current = true;
          clearReconnectTimer();
          wsRef.current.close();
          wsRef.current = null;
        }
        switchTransportMode(targetMode);
      }
      const finalName = (nameOverride ?? displayNameRef.current).trim() || 'Coleccionista';
      setDisplayName(finalName);
      await sendMessage({
        type: 'create_room',
        clientId: clientIdRef.current,
        name: finalName,
      });
    },
    [initialMode, sendMessage, setDisplayName, switchTransportMode]
  );

  const joinRoom = useCallback(
    async (rawCode: string, nameOverride?: string, options?: { preferP2P?: boolean }) => {
      const cleanCode = normalizeRoomCode(rawCode);
      if (cleanCode.length < 4) {
        setErrorMessage('Introduce un código de sala válido.');
        return;
      }
      setErrorMessage('');
      setClosedNotice('');
      const targetMode: TradeTransportMode = options?.preferP2P ? 'p2p' : initialMode;
      if (!activeCodeRef.current && transportModeRef.current !== targetMode) {
        if (transportModeRef.current === 'p2p') {
          void p2pRef.current?.leaveRoom();
        } else if (wsRef.current) {
          intentionalCloseRef.current = true;
          clearReconnectTimer();
          wsRef.current.close();
          wsRef.current = null;
        }
        switchTransportMode(targetMode);
      }
      const finalName = (nameOverride ?? displayNameRef.current).trim() || 'Coleccionista';
      setDisplayName(finalName);
      pendingJoinRef.current = {
        code: cleanCode,
        clientId: clientIdRef.current,
        name: finalName,
      };
      await sendMessage({
        type: 'join_room',
        code: cleanCode,
        clientId: clientIdRef.current,
        name: finalName,
      });
    },
    [initialMode, sendMessage, setDisplayName, switchTransportMode]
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
    pendingJoinRef.current = null;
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

    if (transportModeRef.current !== initialMode) {
      switchTransportMode(initialMode);
    }

    setRoom(null);
    setErrorMessage('');
    setClosedNotice('');
  }, [initialMode, switchTransportMode]);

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
