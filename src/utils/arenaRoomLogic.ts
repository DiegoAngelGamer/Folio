import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { FinishId, TradeCardSnapshot } from '../types/cards';
import {
  createPvpBattleSnapshot,
  resolvePvpBattleRound,
  resolvePvpForcedSwitch,
  type ArenaTurnAction,
  type PvPBattleSnapshot,
  type SquadSelectionEntry,
} from './pokemonArenaLogic';
import { generateRoomCode, normalizeRoomCode } from './tradeRoomLogic';

export { generateRoomCode, normalizeRoomCode };

export const ARENA_SQUAD_SIZE = 3;

export type ArenaSeat = 'host' | 'guest';
export type ArenaRoomStatus = 'waiting' | 'squad_select' | 'battling' | 'finished';

export interface ArenaParticipantState {
  clientId: string;
  name: string;
  connected: boolean;
  squad: TradeCardSnapshot[];
  ready: boolean;
  pendingAction: ArenaTurnAction | null;
}

export interface ArenaRoomState {
  code: string;
  status: ArenaRoomStatus;
  host: ArenaParticipantState;
  guest: ArenaParticipantState | null;
  battle: PvPBattleSnapshot | null;
  matchRound: number;
  matchId: string | null;
  updatedAt: number;
}

export interface ArenaRoomError {
  ok: false;
  errorCode:
    | 'ROOM_NOT_FOUND'
    | 'ROOM_FULL'
    | 'NOT_IN_ROOM'
    | 'WAIT_FOR_RIVAL'
    | 'NEED_FULL_SQUAD'
    | 'INVALID_STATUS'
    | 'INVALID_ACTION';
  message: string;
}

export interface ArenaRoomSuccess {
  ok: true;
  room: ArenaRoomState;
}

export type ArenaRoomResult = ArenaRoomSuccess | ArenaRoomError;

function sanitizeName(name: string | undefined, fallback: string): string {
  const clean = (name ?? '').trim().slice(0, 32);
  return clean || fallback;
}

function sanitizePokemonSquad(cards: TradeCardSnapshot[]): TradeCardSnapshot[] {
  const seenInstance = new Set<string>();
  const seenCardId = new Set<string>();
  const result: TradeCardSnapshot[] = [];
  for (const c of cards) {
    if (!c || typeof c.instanceId !== 'string' || typeof c.cardId !== 'string') continue;
    const instanceId = c.instanceId.trim();
    const cardId = c.cardId.trim();
    if (!instanceId || !cardId) continue;
    const def = CARD_MAP[cardId];
    if (!def || def.series !== 'Pokémon') continue;
    if (seenInstance.has(instanceId) || seenCardId.has(cardId)) continue;
    seenInstance.add(instanceId);
    seenCardId.add(cardId);
    const finishId: FinishId =
      typeof c.finishId === 'string' && FINISH_MAP[c.finishId as FinishId]
        ? (c.finishId as FinishId)
        : 'matte';
    result.push({
      instanceId,
      cardId,
      finishId,
      serial: Number.isFinite(Number(c.serial)) ? Math.max(1, Math.floor(Number(c.serial))) : 1,
      pulledAt: typeof c.pulledAt === 'string' && c.pulledAt ? c.pulledAt : new Date().toISOString(),
    });
    if (result.length >= ARENA_SQUAD_SIZE) break;
  }
  return result;
}

function toSquadEntries(snapshots: TradeCardSnapshot[]): SquadSelectionEntry[] {
  return snapshots.map((s) => ({
    instanceId: s.instanceId,
    cardId: s.cardId,
    finishId: (FINISH_MAP[s.finishId as FinishId] ? s.finishId : 'matte') as FinishId,
    isLoaner: s.instanceId.startsWith('loaner-'),
  }));
}

export function findArenaSeatByClientId(room: ArenaRoomState, clientId: string): ArenaSeat | null {
  if (room.host.clientId === clientId) return 'host';
  if (room.guest && room.guest.clientId === clientId) return 'guest';
  return null;
}

export function createArenaRoom(
  code: string,
  hostClientId: string,
  hostName: string,
  now = Date.now()
): ArenaRoomState {
  return {
    code: normalizeRoomCode(code),
    status: 'waiting',
    host: {
      clientId: hostClientId,
      name: sanitizeName(hostName, 'Anfitrión'),
      connected: true,
      squad: [],
      ready: false,
      pendingAction: null,
    },
    guest: null,
    battle: null,
    matchRound: 1,
    matchId: null,
    updatedAt: now,
  };
}

export function joinArenaRoom(
  room: ArenaRoomState,
  clientId: string,
  name: string,
  now = Date.now()
): ArenaRoomResult {
  if (room.host.clientId === clientId) {
    return {
      ok: true,
      room: {
        ...room,
        host: { ...room.host, name: sanitizeName(name, room.host.name), connected: true },
        updatedAt: now,
      },
    };
  }

  if (room.guest && room.guest.clientId === clientId) {
    return {
      ok: true,
      room: {
        ...room,
        guest: { ...room.guest, name: sanitizeName(name, room.guest.name), connected: true },
        updatedAt: now,
      },
    };
  }

  if (room.guest && room.guest.connected) {
    return {
      ok: false,
      errorCode: 'ROOM_FULL',
      message: 'La sala de combate ya tiene 2 entrenadores conectados.',
    };
  }

  return {
    ok: true,
    room: {
      ...room,
      status: room.battle ? room.status : 'squad_select',
      guest: {
        clientId,
        name: sanitizeName(name, 'Retador'),
        connected: true,
        squad: [],
        ready: false,
        pendingAction: null,
      },
      host: { ...room.host, ready: false, pendingAction: null },
      updatedAt: now,
    },
  };
}

export function updateArenaSeatSquad(
  room: ArenaRoomState,
  seat: ArenaSeat,
  cards: TradeCardSnapshot[],
  now = Date.now()
): ArenaRoomResult {
  if (room.status !== 'waiting' && room.status !== 'squad_select') {
    return {
      ok: false,
      errorCode: 'INVALID_STATUS',
      message: 'No puedes cambiar el equipo durante un combate en curso.',
    };
  }
  const clean = sanitizePokemonSquad(cards);
  const nextHost =
    seat === 'host' ? { ...room.host, squad: clean, ready: false } : { ...room.host, ready: false };
  const nextGuest = room.guest
    ? seat === 'guest'
      ? { ...room.guest, squad: clean, ready: false }
      : { ...room.guest, ready: false }
    : null;

  return {
    ok: true,
    room: {
      ...room,
      host: nextHost,
      guest: nextGuest,
      updatedAt: now,
    },
  };
}

export function setArenaSeatReady(
  room: ArenaRoomState,
  seat: ArenaSeat,
  ready: boolean,
  now = Date.now()
): ArenaRoomResult {
  if (!room.guest || !room.guest.connected) {
    return {
      ok: false,
      errorCode: 'WAIT_FOR_RIVAL',
      message: 'Esperando a que un rival entre en la sala.',
    };
  }
  if (room.status !== 'squad_select') {
    return {
      ok: false,
      errorCode: 'INVALID_STATUS',
      message: 'La sala no está en fase de preparación.',
    };
  }
  const target = seat === 'host' ? room.host : room.guest;
  if (ready && target.squad.length < ARENA_SQUAD_SIZE) {
    return {
      ok: false,
      errorCode: 'NEED_FULL_SQUAD',
      message: `Elige ${ARENA_SQUAD_SIZE} cartas Pokémon distintas antes de confirmar.`,
    };
  }

  const nextHost = seat === 'host' ? { ...room.host, ready } : room.host;
  const nextGuest = seat === 'guest' ? { ...room.guest, ready } : room.guest;

  if (nextHost.ready && nextGuest.ready) {
    const battle = createPvpBattleSnapshot({
      hostName: nextHost.name,
      hostEntries: toSquadEntries(nextHost.squad),
      guestName: nextGuest.name,
      guestEntries: toSquadEntries(nextGuest.squad),
      weather: (['clear', 'electric', 'cosmos', 'sun', 'rain'] as const)[
        (room.matchRound - 1) % 5
      ],
    });
    return {
      ok: true,
      room: {
        ...room,
        status: 'battling',
        host: { ...nextHost, pendingAction: null },
        guest: { ...nextGuest, pendingAction: null },
        battle,
        matchId: `match_${room.code}_${room.matchRound}_${now.toString(36)}`,
        updatedAt: now,
      },
    };
  }

  return {
    ok: true,
    room: {
      ...room,
      host: nextHost,
      guest: nextGuest,
      updatedAt: now,
    },
  };
}

export function submitArenaTurnAction(
  room: ArenaRoomState,
  seat: ArenaSeat,
  action: ArenaTurnAction,
  rng: () => number = Math.random,
  now = Date.now()
): ArenaRoomResult {
  if (room.status !== 'battling' || !room.battle || !room.guest) {
    return {
      ok: false,
      errorCode: 'INVALID_STATUS',
      message: 'No hay un combate activo en esta sala.',
    };
  }
  if (room.battle.hostNeedsSwitch || room.battle.guestNeedsSwitch) {
    return {
      ok: false,
      errorCode: 'INVALID_ACTION',
      message: 'Primero se debe elegir el Pokémon de relevo tras caer debilitado.',
    };
  }

  const nextHost = seat === 'host' ? { ...room.host, pendingAction: action } : room.host;
  const nextGuest = seat === 'guest' ? { ...room.guest, pendingAction: action } : room.guest;

  if (nextHost.pendingAction && nextGuest.pendingAction) {
    const resolved = resolvePvpBattleRound(
      room.battle,
      nextHost.pendingAction,
      nextGuest.pendingAction,
      rng
    );
    return {
      ok: true,
      room: {
        ...room,
        status: resolved.winnerSeat ? 'finished' : 'battling',
        host: { ...nextHost, pendingAction: null },
        guest: { ...nextGuest, pendingAction: null },
        battle: resolved,
        updatedAt: now,
      },
    };
  }

  return {
    ok: true,
    room: {
      ...room,
      host: nextHost,
      guest: nextGuest,
      updatedAt: now,
    },
  };
}

export function submitArenaForcedSwitch(
  room: ArenaRoomState,
  seat: ArenaSeat,
  targetIndex: number,
  now = Date.now()
): ArenaRoomResult {
  if (room.status !== 'battling' || !room.battle || !room.guest) {
    return {
      ok: false,
      errorCode: 'INVALID_STATUS',
      message: 'No hay combate activo.',
    };
  }
  const needsSwitch = seat === 'host' ? room.battle.hostNeedsSwitch : room.battle.guestNeedsSwitch;
  if (!needsSwitch) {
    return {
      ok: false,
      errorCode: 'INVALID_ACTION',
      message: 'Tu Pokémon activo no necesita relevo forzoso.',
    };
  }
  const nextBattle = resolvePvpForcedSwitch(room.battle, seat, targetIndex);
  return {
    ok: true,
    room: {
      ...room,
      battle: nextBattle,
      updatedAt: now,
    },
  };
}

export function resetArenaRoomForRematch(room: ArenaRoomState, now = Date.now()): ArenaRoomState {
  return {
    ...room,
    status: room.guest?.connected ? 'squad_select' : 'waiting',
    host: { ...room.host, ready: false, pendingAction: null },
    guest: room.guest ? { ...room.guest, ready: false, pendingAction: null } : null,
    battle: null,
    matchRound: room.matchRound + 1,
    matchId: null,
    updatedAt: now,
  };
}

export function disconnectArenaSeat(
  room: ArenaRoomState,
  seat: ArenaSeat,
  explicitLeave: boolean,
  now = Date.now()
): { room: ArenaRoomState | null } {
  if (seat === 'host') {
    return { room: null };
  }
  if (!room.guest) return { room };

  if (explicitLeave) {
    return {
      room: {
        ...room,
        status: 'waiting',
        guest: null,
        battle: null,
        host: { ...room.host, ready: false, pendingAction: null },
        updatedAt: now,
      },
    };
  }

  return {
    room: {
      ...room,
      guest: { ...room.guest, connected: false },
      updatedAt: now,
    },
  };
}
