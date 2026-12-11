import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCollectionStats,
  createCardInstance,
  evaluateNewAchievements,
  generateTradeCode,
  getDailyRewardStatus,
  getDuplicateGroups,
  rollPack,
} from './gameLogic';
import { FINISH_MAP } from '../data/finishes';

test('rollPack returns 5 cards sorted ascending by finish order and respects guaranteed minimum rarity', () => {
  const cards = rollPack('aegis', () => 0.5);
  assert.equal(cards.length, 5);
  for (let i = 1; i < cards.length; i++) {
    assert.ok(FINISH_MAP[cards[i].finishId].order >= FINISH_MAP[cards[i - 1].finishId].order);
  }
  const topCard = cards[cards.length - 1];
  assert.ok(FINISH_MAP[topCard.finishId].order >= 13);
});

test('getDuplicateGroups protects at least one copy and pinned album/showcase copies', () => {
  const c1 = createCardInstance('gen-monolito', 'matte', () => 0.1);
  const c2 = createCardInstance('gen-monolito', 'matte', () => 0.2);
  const c3 = createCardInstance('gen-monolito', 'matte', () => 0.3);
  const unique = createCardInstance('xb-pyra', 'holo', () => 0.4);

  const pinned = new Set([c1.instanceId, c2.instanceId]);
  const groups = getDuplicateGroups([c1, c2, c3, unique], pinned);

  assert.equal(groups.length, 1);
  assert.equal(groups[0].totalCount, 3);
  assert.equal(groups[0].sellableInstances.length, 1);
  assert.equal(groups[0].sellableInstances[0].instanceId, c3.instanceId);
});

test('computeCollectionStats aggregates unique cards, finishes, xenoblade count, and value', () => {
  const c1 = createCardInstance('xb-pyra', 'holo', () => 0.1);
  const c2 = createCardInstance('xb-mythra', 'starlight', () => 0.2);
  const c3 = createCardInstance('xb-pyra', 'holo', () => 0.3);

  const stats = computeCollectionStats([c1, c2, c3]);
  assert.equal(stats.totalCopies, 3);
  assert.equal(stats.uniqueCards, 2);
  assert.equal(stats.uniqueFinishes, 2);
  assert.equal(stats.xenobladeCount, 2);
  assert.equal(stats.estimatedValue, FINISH_MAP.holo.sellValue * 2 + FINISH_MAP.starlight.sellValue);
});

test('evaluateNewAchievements unlocks pack and Xenoblade milestones', () => {
  const c1 = createCardInstance('xb-pyra', 'holo');
  const c2 = createCardInstance('xb-mythra', 'starlight');
  const c3 = createCardInstance('xb-rex', 'refractor');
  const c4 = createCardInstance('xb-malos', 'etched');

  const unlocked = evaluateNewAchievements({
    coins: 100,
    packsOpened: 5,
    tradesCompleted: 0,
    duplicatesSold: 0,
    dailyStreak: 1,
    lastDailyClaim: '2026-12-10',
    cards: [c1, c2, c3, c4],
    albumSlots: {},
    showcaseSlots: [],
    unlockedAchievements: [],
    claimedAchievements: [],
    claimedBookRewards: [],
    inspectedWildcard: false,
  });

  assert.ok(unlocked.includes('ach-first-pack'));
  assert.ok(unlocked.includes('ach-five-packs'));
  assert.ok(unlocked.includes('ach-xenoblade'));
});

test('getDailyRewardStatus advances streak on consecutive day and locks same day', () => {
  const first = getDailyRewardStatus('', 0, '2026-12-10');
  assert.equal(first.canClaim, true);
  assert.equal(first.nextStreak, 1);

  const sameDay = getDailyRewardStatus('2026-12-10', 1, '2026-12-10');
  assert.equal(sameDay.canClaim, false);

  const nextDay = getDailyRewardStatus('2026-12-10', 1, '2026-12-11');
  assert.equal(nextDay.canClaim, true);
  assert.equal(nextDay.nextStreak, 2);

  const missedDay = getDailyRewardStatus('2026-12-08', 4, '2026-12-10');
  assert.equal(missedDay.canClaim, true);
  assert.equal(missedDay.nextStreak, 1);
});

test('generateTradeCode creates 6-character alphanumeric code', () => {
  const code = generateTradeCode();
  assert.match(code, /^[A-Z0-9]{6}$/);
});
