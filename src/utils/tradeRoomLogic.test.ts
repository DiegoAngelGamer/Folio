import assert from 'node:assert/strict';
import test from 'node:test';
import type { TradeCardSnapshot } from '../types/cards';
import {
  MAX_TRADE_TABLE_CARDS,
  createTradeRoom,
  disconnectSeat,
  formatTradeOfferSummary,
  joinTradeRoom,
  resetRoomForNewRound,
  respondFinalConfirmation,
  setSeatAccepted,
  updateSeatCards,
} from './tradeRoomLogic';

function snap(instanceId: string, cardId: string, finishId = 'holo'): TradeCardSnapshot {
  return {
    instanceId,
    cardId,
    finishId,
    serial: 42,
    pulledAt: '2026-01-01T00:00:00.000Z',
  };
}

test('1-to-1 room enforces max 2 participants and max 5 cards per player', () => {
  const created = createTradeRoom('AB12CD', 'host-1', 'Rex');
  assert.equal(created.status, 'waiting');

  const joined = joinTradeRoom(created, 'guest-1', 'Pyra');
  assert.equal(joined.ok, true);
  if (!joined.ok) return;
  assert.equal(joined.room.status, 'negotiating');

  const third = joinTradeRoom(joined.room, 'intruder-1', 'Malos');
  assert.equal(third.ok, false);
  if (!third.ok) {
    assert.equal(third.errorCode, 'ROOM_FULL');
  }

  const sevenCards = [
    snap('c1', 'xb-pyra'),
    snap('c2', 'xb-mythra'),
    snap('c2', 'xb-mythra'),
    snap('c3', 'xb-nia'),
    snap('c4', 'xb-poppi'),
    snap('c5', 'xb-zeke'),
    snap('c6', 'xb-morag'),
  ];
  const updated = updateSeatCards(joined.room, 'host', sevenCards);
  assert.equal(updated.ok, true);
  if (!updated.ok) return;
  assert.equal(updated.room.host.cards.length, MAX_TRADE_TABLE_CARDS);
});

test('Modifying cards on either side automatically resets acceptance for BOTH players', () => {
  const r0 = createTradeRoom('XY78KM', 'h1', 'Host');
  const r1 = joinTradeRoom(r0, 'g1', 'Guest');
  assert.equal(r1.ok, true);
  if (!r1.ok) return;

  const r2 = updateSeatCards(r1.room, 'host', [snap('h-card-1', 'xb-pyra')]);
  assert.equal(r2.ok, true);
  if (!r2.ok) return;

  const r3 = updateSeatCards(r2.room, 'guest', [snap('g-card-1', 'hsr-acheron')]);
  assert.equal(r3.ok, true);
  if (!r3.ok) return;

  const r4 = setSeatAccepted(r3.room, 'host', true);
  assert.equal(r4.ok, true);
  if (!r4.ok) return;
  assert.equal(r4.room.host.accepted, true);

  const r5 = updateSeatCards(r4.room, 'guest', [
    snap('g-card-1', 'hsr-acheron'),
    snap('g-card-2', 'ddlc-monika'),
  ]);
  assert.equal(r5.ok, true);
  if (!r5.ok) return;
  assert.equal(r5.room.host.accepted, false);
  assert.equal(r5.room.guest?.accepted, false);
  assert.equal(r5.room.status, 'negotiating');
});

test('Mutual accept -> confirming -> cancel resets; mutual final confirm completes atomically', () => {
  const r0 = createTradeRoom('TR99ZQ', 'h1', 'Host');
  const j = joinTradeRoom(r0, 'g1', 'Guest');
  assert.ok(j.ok);
  const c1 = updateSeatCards(j.room, 'host', [snap('h1c', 'xb-pyra')]);
  assert.ok(c1.ok);
  const c2 = updateSeatCards(c1.room, 'guest', [snap('g1c', 'xb-mythra')]);
  assert.ok(c2.ok);

  const a1 = setSeatAccepted(c2.room, 'host', true);
  assert.ok(a1.ok);
  assert.equal(a1.room.status, 'negotiating');

  const a2 = setSeatAccepted(a1.room, 'guest', true);
  assert.ok(a2.ok);
  assert.equal(a2.room.status, 'confirming');

  const declined = respondFinalConfirmation(a2.room, 'guest', false);
  assert.ok(declined.ok);
  assert.equal(declined.room.status, 'negotiating');
  assert.equal(declined.room.host.accepted, false);
  assert.equal(declined.room.guest?.accepted, false);

  const re1 = setSeatAccepted(declined.room, 'host', true);
  assert.ok(re1.ok);
  const re2 = setSeatAccepted(re1.room, 'guest', true);
  assert.ok(re2.ok);
  assert.equal(re2.room.status, 'confirming');

  const f1 = respondFinalConfirmation(re2.room, 'host', true, () => 'trade_fixed_1');
  assert.ok(f1.ok);
  assert.equal(f1.room.status, 'confirming');
  assert.equal(f1.room.tradeId, null);

  const f2 = respondFinalConfirmation(f1.room, 'guest', true, () => 'trade_fixed_1');
  assert.ok(f2.ok);
  assert.equal(f2.room.status, 'completed');
  assert.equal(f2.room.tradeId, 'trade_fixed_1');

  const nextRound = resetRoomForNewRound(f2.room);
  assert.equal(nextRound.round, 2);
  assert.equal(nextRound.status, 'negotiating');
  assert.equal(nextRound.host.cards.length, 0);
  assert.equal(nextRound.guest?.cards.length, 0);
});

test('Guest explicit leave returns room to waiting; host explicit leave closes room', () => {
  const r0 = createTradeRoom('LV11AA', 'h1', 'Host');
  const j = joinTradeRoom(r0, 'g1', 'Guest');
  assert.ok(j.ok);

  const guestLeft = disconnectSeat(j.room, 'guest', true);
  assert.ok(guestLeft.room);
  assert.equal(guestLeft.room.status, 'waiting');
  assert.equal(guestLeft.room.guest, null);

  const hostLeft = disconnectSeat(guestLeft.room, 'host', true);
  assert.equal(hostLeft.room, null);
});

test('formatTradeOfferSummary produces natural Spanish summary strings', () => {
  const names: Record<string, string> = { a: 'Pyra', b: 'Mythra', c: 'Nia' };
  const resolve = (id: string) => names[id] ?? id;
  assert.equal(formatTradeOfferSummary([snap('1', 'a')], resolve), 'Pyra');
  assert.equal(formatTradeOfferSummary([snap('1', 'a'), snap('2', 'b')], resolve), 'Pyra y Mythra');
  assert.equal(
    formatTradeOfferSummary([snap('1', 'a'), snap('2', 'b'), snap('3', 'c')], resolve),
    'Pyra, Mythra y Nia'
  );
});
