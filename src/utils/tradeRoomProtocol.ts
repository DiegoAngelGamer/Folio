import type { TradeCardSnapshot } from '../types/cards';
import type { TradeRoomState } from './tradeRoomLogic';

export type TradeClientMessage =
  | { type: 'create_room'; clientId: string; name: string }
  | { type: 'join_room'; code: string; clientId: string; name: string }
  | { type: 'set_cards'; code: string; clientId: string; cards: TradeCardSnapshot[] }
  | { type: 'set_accepted'; code: string; clientId: string; accepted: boolean }
  | { type: 'confirm_final'; code: string; clientId: string; confirmed: boolean }
  | { type: 'new_round'; code: string; clientId: string }
  | { type: 'leave_room'; code: string; clientId: string }
  | { type: 'ping' };

export type TradeServerMessage =
  | { type: 'room_state'; room: TradeRoomState }
  | { type: 'room_closed'; code: string; reason: string }
  | { type: 'room_error'; errorCode: string; message: string }
  | { type: 'pong' };
