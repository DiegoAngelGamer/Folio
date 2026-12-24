import assert from 'node:assert/strict';
import test from 'node:test';
import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import { ensurePlayerProfile } from './profileLogic';
import {
  canSendDailyGiftToday,
  canSendGiftToFriendToday,
  computeNextFriendGiftStreak,
  computeNextGiftStreak,
  createEmptyWeeklyCounters,
  FRIENDSHIP_MISSIONS,
  FRIENDSHIP_SEAL_MAP,
  FRIENDSHIP_SEALS,
  getDisplayFriendStreak,
  getLocalDateKey,
  getMissionClaimKey,
  getMissionProgress,
  getTotalFriendshipSeals,
  isHitWorthyPull,
  MAX_COOP_CARDS_PER_MEMBER,
  MAX_COOP_MEMBERS,
  mergeHitsFeed,
  normalizeCoopBoardId,
  resolveStreakFlameTier,
  rollFriendPackCards,
  sanitizeCoopContribution,
  sanitizeFriendGift,
  sanitizeFriendGiftOpenedReceipt,
  sanitizeHitEvent,
  STREAK_FLAME_TIERS,
  upsertCoopContribution,
  type CoopBoardView,
  type FriendGiftStreakEntry,
} from './friendshipHubLogic';

const sampleCardId = Object.keys(CARD_MAP).find((id) => !CARD_MAP[id].isWildcard)!;

test('daily gift gating and streak transitions', () => {
  const day1 = new Date('2026-12-10T12:00:00');
  const day2 = new Date('2026-12-11T09:00:00');
  const day4 = new Date('2026-12-13T18:00:00');

  assert.equal(canSendDailyGiftToday(undefined, day1), true);
  assert.equal(canSendDailyGiftToday(getLocalDateKey(day1), day1), false);
  assert.equal(canSendDailyGiftToday(getLocalDateKey(day1), day2), true);

  const first = computeNextGiftStreak(undefined, 0, day1);
  assert.equal(first.streak, 1);

  const consecutive = computeNextGiftStreak(first.dateKey, first.streak, day2);
  assert.equal(consecutive.streak, 2);

  const sameDay = computeNextGiftStreak(consecutive.dateKey, consecutive.streak, day2);
  assert.equal(sameDay.streak, 2);

  const reset = computeNextGiftStreak(consecutive.dateKey, consecutive.streak, day4);
  assert.equal(reset.streak, 1);
});

test('sanitizeFriendGift rejects self gifts and clamps invalid fields', () => {
  assert.equal(
    sanitizeFriendGift({
      id: 'g1',
      fromId: 'FL-AAAA-BBBB',
      toId: 'FL-AAAA-BBBB',
      series: 'Pokémon',
      motif: 'corazones',
      note: 'Hola',
      dateKey: '2026-12-10',
      createdAt: 1000,
    }),
    null
  );

  const clean = sanitizeFriendGift({
    id: 'g_valid_1',
    fromId: 'fl-aaaa-bbbb',
    fromName: 'Diego',
    toId: 'fl-cccc-dddd',
    series: 'SerieInventada',
    motif: 'invalido',
    note: 'x'.repeat(150),
    dateKey: '2026-12-10',
    createdAt: 1000,
  });
  assert.ok(clean);
  assert.equal(clean.fromId, 'FL-AAAA-BBBB');
  assert.equal(clean.toId, 'FL-CCCC-DDDD');
  assert.equal(clean.series, 'any');
  assert.equal(clean.motif, 'estrellas');
  assert.equal(clean.note.length, 100);
});

test('rollFriendPackCards returns 3 valid cards and can pull corazones', () => {
  const cards = rollFriendPackCards('Pokémon', () => 0.05);
  assert.equal(cards.length, 3);
  for (const c of cards) {
    assert.ok(CARD_MAP[c.cardId]);
    assert.equal(CARD_MAP[c.cardId].series, 'Pokémon');
  }
  assert.equal(cards[2].finishId, 'corazones');
});

test('isHitWorthyPull and mergeHitsFeed', () => {
  assert.equal(isHitWorthyPull(sampleCardId, 'corazones'), true);
  assert.equal(isHitWorthyPull(sampleCardId, 'lenticular'), true);

  const h1 = sanitizeHitEvent({
    id: 'h1',
    playerId: 'FL-AAAA-BBBB',
    username: 'Ana',
    kind: 'pull',
    headline: 'Sacó una lenticular',
    cardId: sampleCardId,
    finishId: 'lenticular',
    createdAt: 1000,
  });
  const h2 = sanitizeHitEvent({
    id: 'h2',
    playerId: 'FL-CCCC-DDDD',
    username: 'Luis',
    kind: 'set_complete',
    headline: 'Completó Balatro',
    createdAt: 2000,
  });
  assert.ok(h1 && h2);
  let feed = mergeHitsFeed([], h1);
  feed = mergeHitsFeed(feed, h2);
  feed = mergeHitsFeed(feed, h1); // duplicate ignored
  assert.equal(feed.length, 2);
  assert.equal(feed[0].id, 'h2');
});

test('coop board normalization, 4-card cap, and 4-member cap', () => {
  assert.equal(normalizeCoopBoardId('coop-ab23cd'), 'COOP-AB23CD');
  assert.equal(normalizeCoopBoardId('AB23CD'), 'COOP-AB23CD');
  assert.equal(normalizeCoopBoardId('bad'), '');

  const contrib = sanitizeCoopContribution({
    boardId: 'COOP-AB23CD',
    boardTitle: 'Muro VIP',
    playerId: 'FL-AAAA-BBBB',
    username: 'P1',
    cards: Array.from({ length: 6 }, (_, i) => ({
      instanceId: `inst_${i}`,
      cardId: sampleCardId,
      finishId: 'holo',
      serial: i + 1,
    })),
    updatedAt: 500,
  });
  assert.ok(contrib);
  assert.equal(contrib.cards.length, MAX_COOP_CARDS_PER_MEMBER);

  const memberCodes = ['FL-AAAA-BBBB', 'FL-AAAA-CCCC', 'FL-AAAA-DDDD', 'FL-AAAA-EEEE', 'FL-AAAA-FFFF'];
  let boards: Record<string, CoopBoardView> = {};
  for (let m = 0; m < MAX_COOP_MEMBERS + 1; m += 1) {
    const c = sanitizeCoopContribution({
      boardId: 'COOP-AB23CD',
      boardTitle: 'Muro VIP',
      playerId: memberCodes[m],
      username: `P${m + 1}`,
      cards: [],
      updatedAt: 100 + m,
    })!;
    boards = upsertCoopContribution(boards, c);
  }
  assert.equal(Object.keys(boards['COOP-AB23CD'].members).length, MAX_COOP_MEMBERS);

  // Older timestamp does not overwrite newer member contribution
  const stale = sanitizeCoopContribution({
    boardId: 'COOP-AB23CD',
    boardTitle: 'Muro viejo',
    playerId: 'FL-AAAA-BBBB',
    username: 'Viejo',
    cards: [],
    updatedAt: 5,
  })!;
  const afterStale = upsertCoopContribution(boards, stale);
  assert.equal(afterStale['COOP-AB23CD'].members['FL-AAAA-BBBB'].username, 'P1');
});

test('friendship missions progress and claim keys', () => {
  const weekly = {
    ...createEmptyWeeklyCounters('2026-W51'),
    tradesThisWeek: 1,
    profileReactionsThisWeek: 2,
  };
  const tradeDef = FRIENDSHIP_MISSIONS.find((m) => m.id === 'w-trade-1')!;
  const streakDef = FRIENDSHIP_MISSIONS.find((m) => m.id === 'm-gift-streak-3')!;

  assert.equal(getMissionClaimKey(tradeDef, '2026-W51'), 'w-trade-1:2026-W51');
  assert.equal(getMissionClaimKey(streakDef, '2026-W51'), 'm-gift-streak-3');

  const pTrade = getMissionProgress(tradeDef, {
    weekly,
    friendsCount: 1,
    coopCardsContributed: 0,
    giftStreak: 1,
    guestbookNotesSent: 0,
    claimedIds: [],
  });
  assert.equal(pTrade.completed, true);
  assert.equal(pTrade.claimed, false);

  const pStreak = getMissionProgress(streakDef, {
    weekly,
    friendsCount: 1,
    coopCardsContributed: 0,
    giftStreak: 3,
    guestbookNotesSent: 0,
    claimedIds: ['m-gift-streak-3'],
  });
  assert.equal(pStreak.completed, true);
  assert.equal(pStreak.claimed, true);
});

test('per-friend gift streak tracking and evolving flame tiers', () => {
  const day1 = new Date('2026-12-10T12:00:00');
  const day2 = new Date('2026-12-11T10:00:00');
  const day4 = new Date('2026-12-13T18:00:00');

  let map: Record<string, FriendGiftStreakEntry> = {};
  assert.equal(canSendGiftToFriendToday(map, 'FL-AAAA-BBBB', day1), true);
  assert.equal(getDisplayFriendStreak(map['FL-AAAA-BBBB'], day1), 0);

  const e1 = computeNextFriendGiftStreak(map['FL-AAAA-BBBB'], day1);
  map = { 'FL-AAAA-BBBB': e1 };
  assert.equal(e1.streak, 1);
  assert.equal(canSendGiftToFriendToday(map, 'FL-AAAA-BBBB', day1), false);
  // Independent per friend
  assert.equal(canSendGiftToFriendToday(map, 'FL-CCCC-DDDD', day1), true);

  assert.equal(canSendGiftToFriendToday(map, 'FL-AAAA-BBBB', day2), true);
  const e2 = computeNextFriendGiftStreak(map['FL-AAAA-BBBB'], day2);
  assert.equal(e2.streak, 2);
  assert.equal(getDisplayFriendStreak(e2, day2), 2);
  assert.equal(getDisplayFriendStreak(e2, day4), 0);

  const eReset = computeNextFriendGiftStreak(e2, day4);
  assert.equal(eReset.streak, 1);

  assert.equal(STREAK_FLAME_TIERS.length, 10);
  const milestones = [0, 1, 3, 7, 14, 30, 60, 100, 180, 365];
  const ids = milestones.map((d) => resolveStreakFlameTier(d).current.id);
  assert.equal(new Set(ids).size, 10);
});

test('sanitizeFriendGiftOpenedReceipt validates pulled cards, rejects self-open, and caps at 3 cards', () => {
  assert.equal(
    sanitizeFriendGiftOpenedReceipt({
      giftId: 'fg_1',
      fromId: 'FL-AAAA-BBBB',
      openerId: 'FL-AAAA-BBBB',
      openerName: 'Self',
      cards: [{ instanceId: 'i1', cardId: sampleCardId, finishId: 'holo', serial: 12 }],
      openedAt: 1000,
    }),
    null
  );

  assert.equal(
    sanitizeFriendGiftOpenedReceipt({
      giftId: 'fg_2',
      fromId: 'FL-AAAA-BBBB',
      openerId: 'FL-CCCC-DDDD',
      openerName: 'Amigo',
      cards: [{ instanceId: 'i1', cardId: 'nonexistent-card', finishId: 'holo', serial: 12 }],
      openedAt: 1000,
    }),
    null
  );

  const clean = sanitizeFriendGiftOpenedReceipt({
    giftId: 'fg_valid_1',
    fromId: 'fl-aaaa-bbbb',
    openerId: 'fl-cccc-dddd',
    openerName: 'María',
    cards: [
      { instanceId: 'c1', cardId: sampleCardId, finishId: 'corazones', serial: 7 },
      { instanceId: 'c2', cardId: 'fake-card', finishId: 'holo', serial: 8 },
      { instanceId: 'c3', cardId: sampleCardId, finishId: 'starlight', serial: 42 },
      { instanceId: 'c4', cardId: sampleCardId, finishId: 'lenticular', serial: 99 },
      { instanceId: 'c5', cardId: sampleCardId, finishId: 'holo', serial: 100 },
    ],
    openedAt: 5000,
  });

  assert.ok(clean);
  assert.equal(clean.fromId, 'FL-AAAA-BBBB');
  assert.equal(clean.openerId, 'FL-CCCC-DDDD');
  assert.equal(clean.openerName, 'María');
  assert.equal(clean.cards.length, 3);
  assert.deepEqual(
    clean.cards.map((c) => c.finishId),
    ['corazones', 'starlight', 'lenticular']
  );
});

test('friendship missions reward seals instead of direct finishes, legacy heart tokens migrate, and new finishes are exclusive', () => {
  const newExclusiveIds = new Set(['lazo-carmesi', 'petalo-sakura', 'constelacion-duo']);

  // Every seal maps to a valid friendship-event finish with 0 regular pack weight
  assert.equal(FRIENDSHIP_SEALS.length, 4);
  for (const seal of FRIENDSHIP_SEALS) {
    const fin = FINISH_MAP[seal.finishId];
    assert.ok(fin, `Missing finish ${seal.finishId}`);
    assert.equal(fin.limitedEvent, 'friendship');
    assert.equal(fin.weight, 0);
    assert.equal(fin.isSecret, true);
    assert.equal(FRIENDSHIP_SEAL_MAP[seal.id].finishId, seal.finishId);
    assert.equal(isHitWorthyPull(sampleCardId, seal.finishId), true);
  }

  // No mission rewards legacy heartFinishTokens directly; all 4 seals are obtainable from missions
  const obtainableSeals = new Set<string>();
  for (const m of FRIENDSHIP_MISSIONS) {
    assert.equal(m.reward.heartFinishTokens, undefined);
    if (m.reward.sealRewards) {
      for (const [id, qty] of Object.entries(m.reward.sealRewards)) {
        if ((qty ?? 0) > 0) obtainableSeals.add(id);
      }
    }
  }
  for (const seal of FRIENDSHIP_SEALS) {
    assert.ok(obtainableSeals.has(seal.id), `Seal ${seal.id} should be earnable in missions`);
  }

  // Friend packs never roll the 3 new mission-seal-only finishes
  for (let s = 0; s < 100; s += 1) {
    const r = (s + 0.37) / 101;
    const cards = rollFriendPackCards('Pokémon', () => r);
    for (const c of cards) {
      assert.equal(newExclusiveIds.has(c.finishId), false);
    }
  }

  // Legacy heartFinishTokens migrate cleanly into sello-corazon once
  const migrated = ensurePlayerProfile(
    {
      heartFinishTokens: 2,
      friendshipSeals: { 'sello-lazo': 1 },
    } as never,
    'Tester'
  );
  assert.equal(migrated.heartFinishTokens, 0);
  assert.equal(migrated.friendshipSeals?.['sello-corazon'], 2);
  assert.equal(migrated.friendshipSeals?.['sello-lazo'], 1);
  assert.equal(getTotalFriendshipSeals(migrated.friendshipSeals), 3);

  // Re-normalizing does not double count
  const renormalized = ensurePlayerProfile(migrated, 'Tester');
  assert.equal(renormalized.friendshipSeals?.['sello-corazon'], 2);
});
