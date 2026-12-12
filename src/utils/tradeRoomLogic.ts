import type { TradeCardSnapshot } from '../types/cards';

export const MAX_TRADE_TABLE_CARDS = 5;

export type TradeSeat = 'host' | 'guest';
export type TradeRoomStatus = 'waiting' | 'negotiating' | 'confirming' | 'completed';

export interface TradeParticipantState {
  clientId: string;
  name: string;
  connected: boolean;
  cards: TradeCardSnapshot[];
  accepted: boolean;
  confirmed: boolean;
}

export interface TradeRoomState {
  code: string;
  status: TradeRoomStatus;
  host: TradeParticipantState;
  guest: TradeParticipantState | null;
  tradeId: string | null;
  round: number;
  updatedAt: number;
}

export interface TradeRoomActionError {
  ok: false;
  errorCode:
    | 'ROOM_NOT_FOUND'
    | 'ROOM_FULL'
    | 'NOT_IN_ROOM'
    | 'WAIT_FOR_PARTNER'
    | 'NEED_CARDS_BOTH_SIDES'
    | 'INVALID_STATUS';
  message: string;
}

export interface TradeRoomActionSuccess {
  ok: true;
  room: TradeRoomState;
}

export type TradeRoomActionResult = TradeRoomActionSuccess | TradeRoomActionError;

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeRoomCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}

export function generateRoomCode(rng: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_CODE_ALPHABET[Math.floor(rng() * ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

function sanitizeParticipantName(name: string | undefined, fallback: string): string {
  const clean = (name ?? '').trim().slice(0, 32);
  return clean || fallback;
}

function sanitizeTradeCardList(cards: TradeCardSnapshot[]): TradeCardSnapshot[] {
  const seenIds = new Set<string>();
  const normalized: TradeCardSnapshot[] = [];
  for (const c of cards) {
    if (!c || typeof c.instanceId !== 'string' || typeof c.cardId !== 'string') continue;
    const instanceId = c.instanceId.trim();
    const cardId = c.cardId.trim();
    if (!instanceId || !cardId || seenIds.has(instanceId)) continue;
    seenIds.add(instanceId);
    normalized.push({
      instanceId,
      cardId,
      finishId: typeof c.finishId === 'string' && c.finishId ? c.finishId : 'matte',
      serial: Number.isFinite(Number(c.serial)) ? Math.max(0, Math.floor(Number(c.serial))) : 1,
      pulledAt: typeof c.pulledAt === 'string' && c.pulledAt ? c.pulledAt : new Date().toISOString(),
    });
    if (normalized.length >= MAX_TRADE_TABLE_CARDS) break;
  }
  return normalized;
}

function areCardListsEqual(a: TradeCardSnapshot[], b: TradeCardSnapshot[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (
      a[i].instanceId !== b[i].instanceId ||
      a[i].cardId !== b[i].cardId ||
      a[i].finishId !== b[i].finishId
    ) {
      return false;
    }
  }
  return true;
}

export function createTradeRoom(
  code: string,
  hostClientId: string,
  hostName: string,
  now = Date.now()
): TradeRoomState {
  return {
    code: normalizeRoomCode(code),
    status: 'waiting',
    host: {
      clientId: hostClientId,
      name: sanitizeParticipantName(hostName, 'Anfitrión'),
      connected: true,
      cards: [],
      accepted: false,
      confirmed: false,
    },
    guest: null,
    tradeId: null,
    round: 1,
    updatedAt: now,
  };
}

export function joinTradeRoom(
  room: TradeRoomState,
  clientId: string,
  name: string,
  now = Date.now()
): TradeRoomActionResult {
  if (room.host.clientId === clientId) {
    const nextHost: TradeParticipantState = {
      ...room.host,
      connected: true,
      name: sanitizeParticipantName(name, room.host.name),
    };
    const nextStatus: TradeRoomStatus =
      room.status === 'completed'
        ? 'completed'
        : room.guest?.connected
        ? room.status === 'confirming'
          ? 'confirming'
          : 'negotiating'
        : 'waiting';
    return {
      ok: true,
      room: {
        ...room,
        host: nextHost,
        status: nextStatus,
        updatedAt: now,
      },
    };
  }

  if (room.guest && room.guest.clientId === clientId) {
    const nextGuest: TradeParticipantState = {
      ...room.guest,
      connected: true,
      name: sanitizeParticipantName(name, room.guest.name),
    };
    const nextStatus: TradeRoomStatus =
      room.status === 'completed'
        ? 'completed'
        : room.host.connected
        ? room.status === 'confirming'
          ? 'confirming'
          : 'negotiating'
        : 'waiting';
    return {
      ok: true,
      room: {
        ...room,
        guest: nextGuest,
        status: nextStatus,
        updatedAt: now,
      },
    };
  }

  if (room.guest && room.guest.connected) {
    return {
      ok: false,
      errorCode: 'ROOM_FULL',
      message: 'Esta sala 1 a 1 ya está completa (2/2 coleccionistas).',
    };
  }

  if (room.status === 'completed') {
    return {
      ok: false,
      errorCode: 'INVALID_STATUS',
      message: 'Esta sala ya ha finalizado su intercambio.',
    };
  }

  const nextHost: TradeParticipantState = {
    ...room.host,
    accepted: false,
    confirmed: false,
  };
  const nextGuest: TradeParticipantState = {
    clientId,
    name: sanitizeParticipantName(name, 'Invitado'),
    connected: true,
    cards: [],
    accepted: false,
    confirmed: false,
  };

  return {
    ok: true,
    room: {
      ...room,
      status: room.host.connected ? 'negotiating' : 'waiting',
      host: nextHost,
      guest: nextGuest,
      updatedAt: now,
    },
  };
}

export function findSeatByClientId(room: TradeRoomState, clientId: string): TradeSeat | null {
  if (room.host.clientId === clientId) return 'host';
  if (room.guest && room.guest.clientId === clientId) return 'guest';
  return null;
}

export function updateSeatCards(
  room: TradeRoomState,
  seat: TradeSeat,
  nextCards: TradeCardSnapshot[],
  now = Date.now()
): TradeRoomActionResult {
  if (room.status === 'completed') {
    return {
      ok: false,
      errorCode: 'INVALID_STATUS',
      message: 'El intercambio ya se completó en esta ronda.',
    };
  }
  if (seat === 'guest' && !room.guest) {
    return {
      ok: false,
      errorCode: 'NOT_IN_ROOM',
      message: 'No estás conectado como invitado en esta sala.',
    };
  }

  const sanitized = sanitizeTradeCardList(nextCards);
  const currentParticipant = seat === 'host' ? room.host : room.guest!;
  const changed = !areCardListsEqual(currentParticipant.cards, sanitized);

  const hostNext: TradeParticipantState = {
    ...room.host,
    cards: seat === 'host' ? sanitized : room.host.cards,
    accepted: changed ? false : room.host.accepted,
    confirmed: changed ? false : room.host.confirmed,
  };

  const guestNext: TradeParticipantState | null = room.guest
    ? {
        ...room.guest,
        cards: seat === 'guest' ? sanitized : room.guest.cards,
        accepted: changed ? false : room.guest.accepted,
        confirmed: changed ? false : room.guest.confirmed,
      }
    : null;

  const bothConnected = Boolean(hostNext.connected && guestNext?.connected);
  const nextStatus: TradeRoomStatus = !bothConnected
    ? 'waiting'
    : changed
    ? 'negotiating'
    : room.status;

  return {
    ok: true,
    room: {
      ...room,
      status: nextStatus,
      host: hostNext,
      guest: guestNext,
      updatedAt: now,
    },
  };
}

export function setSeatAccepted(
  room: TradeRoomState,
  seat: TradeSeat,
  accepted: boolean,
  now = Date.now()
): TradeRoomActionResult {
  if (room.status === 'completed') {
    return {
      ok: false,
      errorCode: 'INVALID_STATUS',
      message: 'El intercambio ya ha finalizado.',
    };
  }

  if (accepted && (!room.guest || !room.guest.connected || !room.host.connected)) {
    return {
      ok: false,
      errorCode: 'WAIT_FOR_PARTNER',
      message: 'Espera a que el otro coleccionista se una a la sala.',
    };
  }

  if (accepted && (room.host.cards.length === 0 || (room.guest?.cards.length ?? 0) === 0)) {
    return {
      ok: false,
      errorCode: 'NEED_CARDS_BOTH_SIDES',
      message: 'Ambos coleccionistas deben colocar al menos 1 carta en la mesa.',
    };
  }

  if (seat === 'guest' && !room.guest) {
    return {
      ok: false,
      errorCode: 'NOT_IN_ROOM',
      message: 'No perteneces a esta sala.',
    };
  }

  const hostNext: TradeParticipantState = {
    ...room.host,
    accepted: seat === 'host' ? accepted : room.host.accepted,
    confirmed: false,
  };
  const guestNext: TradeParticipantState | null = room.guest
    ? {
        ...room.guest,
        accepted: seat === 'guest' ? accepted : room.guest.accepted,
        confirmed: false,
      }
    : null;

  const bothAccepted = Boolean(
    hostNext.connected &&
      guestNext?.connected &&
      hostNext.accepted &&
      guestNext.accepted &&
      hostNext.cards.length > 0 &&
      guestNext.cards.length > 0
  );

  return {
    ok: true,
    room: {
      ...room,
      status: !guestNext?.connected ? 'waiting' : bothAccepted ? 'confirming' : 'negotiating',
      host: hostNext,
      guest: guestNext,
      updatedAt: now,
    },
  };
}

export function respondFinalConfirmation(
  room: TradeRoomState,
  seat: TradeSeat,
  confirmed: boolean,
  createTradeId: () => string = () => `tr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
  now = Date.now()
): TradeRoomActionResult {
  if (room.status !== 'confirming' || !room.guest) {
    return {
      ok: false,
      errorCode: 'INVALID_STATUS',
      message: 'La sala no está en confirmación mutua.',
    };
  }

  if (!confirmed) {
    return {
      ok: true,
      room: {
        ...room,
        status: room.host.connected && room.guest.connected ? 'negotiating' : 'waiting',
        host: {
          ...room.host,
          accepted: false,
          confirmed: false,
        },
        guest: {
          ...room.guest,
          accepted: false,
          confirmed: false,
        },
        updatedAt: now,
      },
    };
  }

  const hostNext: TradeParticipantState = {
    ...room.host,
    confirmed: seat === 'host' ? true : room.host.confirmed,
  };
  const guestNext: TradeParticipantState = {
    ...room.guest,
    confirmed: seat === 'guest' ? true : room.guest.confirmed,
  };

  const bothConfirmed = hostNext.confirmed && guestNext.confirmed;

  return {
    ok: true,
    room: {
      ...room,
      status: bothConfirmed ? 'completed' : 'confirming',
      host: hostNext,
      guest: guestNext,
      tradeId: bothConfirmed ? createTradeId() : null,
      updatedAt: now,
    },
  };
}

export function resetRoomForNewRound(room: TradeRoomState, now = Date.now()): TradeRoomState {
  return {
    ...room,
    status: room.host.connected && room.guest?.connected ? 'negotiating' : 'waiting',
    host: {
      ...room.host,
      cards: [],
      accepted: false,
      confirmed: false,
    },
    guest: room.guest
      ? {
          ...room.guest,
          cards: [],
          accepted: false,
          confirmed: false,
        }
      : null,
    tradeId: null,
    round: room.round + 1,
    updatedAt: now,
  };
}

export function disconnectSeat(
  room: TradeRoomState,
  seat: TradeSeat,
  explicitLeave: boolean,
  now = Date.now()
): { room: TradeRoomState | null } {
  if (seat === 'host') {
    if (explicitLeave) {
      return { room: null };
    }
    return {
      room: {
        ...room,
        status: room.status === 'completed' ? 'completed' : 'waiting',
        host: {
          ...room.host,
          connected: false,
          accepted: false,
          confirmed: false,
        },
        guest: room.guest
          ? {
              ...room.guest,
              accepted: false,
              confirmed: false,
            }
          : null,
        updatedAt: now,
      },
    };
  }

  if (!room.guest) return { room };

  if (explicitLeave) {
    return {
      room: {
        ...room,
        status: room.status === 'completed' ? 'completed' : 'waiting',
        host: {
          ...room.host,
          accepted: false,
          confirmed: false,
        },
        guest: null,
        updatedAt: now,
      },
    };
  }

  return {
    room: {
      ...room,
      status: room.status === 'completed' ? 'completed' : 'waiting',
      host: {
        ...room.host,
        accepted: false,
        confirmed: false,
      },
      guest: {
        ...room.guest,
        connected: false,
        accepted: false,
        confirmed: false,
      },
      updatedAt: now,
    },
  };
}

export function formatTradeOfferSummary(
  cards: TradeCardSnapshot[],
  resolveTitle: (cardId: string) => string
): string {
  if (cards.length === 0) return '0 cartas';
  const titles = cards.map((c) => resolveTitle(c.cardId));
  if (titles.length === 1) return titles[0];
  if (titles.length === 2) return `${titles[0]} y ${titles[1]}`;
  return `${titles.slice(0, -1).join(', ')} y ${titles[titles.length - 1]}`;
}
