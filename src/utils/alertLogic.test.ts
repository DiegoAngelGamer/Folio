import assert from 'node:assert/strict';
import test from 'node:test';
import type { OwnedCardInstance } from '../types/cards';
import {
  acknowledgeAlertIds,
  getReadyFusionEligibleInstanceIds,
  getSellableDuplicateInstanceIds,
  hasUnseenAlertIds,
  pruneSeenAlertIds,
} from './alertLogic';

function makeCard(
  instanceId: string,
  cardId: string,
  finishId: OwnedCardInstance['finishId'],
  serial = 1
): OwnedCardInstance {
  return {
    instanceId,
    cardId,
    finishId,
    serial,
    pulledAt: '2026-01-01T00:00:00.000Z',
  };
}

test('Mercado alert triggers on new sellable duplicates and stays dismissed if player keeps them', () => {
  const cards: OwnedCardInstance[] = [
    makeCard('m1', 'gen-monolito', 'matte', 1),
    makeCard('m2', 'gen-monolito', 'matte', 2),
  ];
  const locked = new Set<string>();

  const sellable1 = getSellableDuplicateInstanceIds(cards, locked);
  assert.deepEqual(sellable1, ['m2']);
  assert.equal(hasUnseenAlertIds(sellable1, []), true);

  const ownedSet = new Set(cards.map((c) => c.instanceId));
  const seenAfterClick = acknowledgeAlertIds([], sellable1, ownedSet);
  assert.equal(hasUnseenAlertIds(sellable1, seenAfterClick), false);

  const cardsWithNew = [...cards, makeCard('m3', 'gen-monolito', 'matte', 3)];
  const sellable2 = getSellableDuplicateInstanceIds(cardsWithNew, locked);
  assert.equal(hasUnseenAlertIds(sellable2, seenAfterClick), true);

  const sellableWhileMarketLocked = getSellableDuplicateInstanceIds(
    cardsWithNew,
    locked,
    ['gen-monolito::matte']
  );
  assert.deepEqual(sellableWhileMarketLocked, []);
});

test('Fusión alert triggers when a card reaches 3 eligible copies, stays off if kept, and re-triggers on new ready copies', () => {
  const twoCopies = [
    makeCard('p1', 'xb-pyra', 'matte', 1),
    makeCard('p2', 'xb-pyra', 'matte', 2),
  ];
  const locked = new Set<string>();

  const ready0 = getReadyFusionEligibleInstanceIds(twoCopies, locked);
  assert.deepEqual(ready0, []);
  assert.equal(hasUnseenAlertIds(ready0, []), false);

  const threeCopies = [...twoCopies, makeCard('p3', 'xb-pyra', 'matte', 3)];
  const ready1 = getReadyFusionEligibleInstanceIds(threeCopies, locked);
  assert.deepEqual(ready1, ['p1', 'p2', 'p3']);
  assert.equal(hasUnseenAlertIds(ready1, []), true);

  const ownedSet3 = new Set(threeCopies.map((c) => c.instanceId));
  const seenAfterClick = acknowledgeAlertIds([], ready1, ownedSet3);
  assert.equal(hasUnseenAlertIds(ready1, seenAfterClick), false);

  const fourCopies = [...threeCopies, makeCard('p4', 'xb-pyra', 'matte', 4)];
  const ready2 = getReadyFusionEligibleInstanceIds(fourCopies, locked);
  assert.equal(hasUnseenAlertIds(ready2, seenAfterClick), true);
});

test('pruneSeenAlertIds discards removed cards without affecting existing dismissed cards', () => {
  const seen = ['a1', 'a2', 'a3'];
  const owned = new Set(['a2', 'a4']);
  assert.deepEqual(pruneSeenAlertIds(seen, owned), ['a2']);
});
