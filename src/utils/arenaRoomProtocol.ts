import type { TradeCardSnapshot } from '../types/cards';
import type { ArenaRoomState } from './arenaRoomLogic';
import type { ArenaTurnAction } from './pokemonArenaLogic';

export type ArenaClientMessage =
  | { type: 'create_room'; clientId: string; name: string }
  | { type: 'join_room'; code: string; clientId: string; name: string }
  | { type: 'set_squad'; code: string; clientId: string; squad: TradeCardSnapshot[] }
  | { type: 'set_ready'; code: string; clientId: string; ready: boolean }
  | { type: 'submit_action'; code: string; clientId: string; action: ArenaTurnAction }
  | { type: 'forced_switch'; code: string; clientId: string; targetIndex: number }
  | { type: 'rematch'; code: string; clientId: string }
  | { type: 'leave_room'; code: string; clientId: string }
  | { type: 'ping' };

export type ArenaServerMessage =
  | { type: 'room_state'; room: ArenaRoomState }
  | { type: 'room_closed'; code: string; reason: string }
  | { type: 'room_error'; errorCode: string; message: string }
  | { type: 'pong' };
