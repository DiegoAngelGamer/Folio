import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALL_COLLECTIBLE_CARDS } from '../data/catalog';
import type { OwnedCardInstance } from '../types/cards';
import {
  computeCollectionFilterCounts,
  getSortedFinishOptions,
  isEventFinish,
  matchesCollectionMultiFilters,
  sortCollectionCards,
  sortCollectionCardsLenticularFirst,
} from './collectionFilters';

function makeOwned(instanceId: string, cardId: string, finishId: OwnedCardInstance['finishId']): OwnedCardInstance {
  return {
    instanceId,
    cardId,
    finishId,
    serial: 1,
    pulledAt: '2026-12-24T00:00:00.000Z',
  };
}

test('collectionFilters: Lenticular always sorts first ahead of event finishes and in finish options', () => {
  const sampleCardId = ALL_COLLECTIBLE_CARDS[0].id;
  const unsorted = [
    makeOwned('1', sampleCardId, 'matte'),
    makeOwned('2', sampleCardId, 'navidena'),
    makeOwned('3', sampleCardId, 'corazones'),
    makeOwned('4', sampleCardId, 'lenticular'),
    makeOwned('5', sampleCardId, 'fuegos-artificiales'),
    makeOwned('6', sampleCardId, 'ghost-rare'),
  ];

  const sorted = sortCollectionCardsLenticularFirst(unsorted);
  assert.equal(sorted[0].finishId, 'lenticular');
  assert.equal(sorted[1].finishId, 'corazones');
  assert.equal(sorted[sorted.length - 1].finishId, 'matte');

  const optionsWithEvents = getSortedFinishOptions(false);
  assert.equal(optionsWithEvents[0].id, 'lenticular');
  assert.ok(optionsWithEvents.some((f) => f.id === 'navidena'));
  assert.ok(optionsWithEvents.some((f) => f.id === 'oro-macizo'));

  const optionsWithoutEvents = getSortedFinishOptions(true);
  assert.equal(optionsWithoutEvents[0].id, 'lenticular');
  assert.equal(optionsWithoutEvents.some((f) => isEventFinish(f.id)), false);
  assert.equal(optionsWithoutEvents.some((f) => f.id === 'navidena'), false);
  assert.equal(optionsWithoutEvents.some((f) => f.id === 'oro-macizo'), false);
  assert.equal(optionsWithoutEvents.some((f) => f.id === 'corazones'), false);
});

test('collectionFilters: combines series, rarity, finish, and hideEventFinishes accurately', () => {
  const jigoCard = ALL_COLLECTIBLE_CARDS.find((c) => c.series === "Hell's Paradise")!;
  const xenoCard = ALL_COLLECTIBLE_CARDS.find((c) => c.series === 'Xenoblade')!;

  const cards = [
    makeOwned('a', jigoCard.id, 'thermochromic'), // Ultra Rara
    makeOwned('b', jigoCard.id, 'navidena'), // Mítica (event)
    makeOwned('c', xenoCard.id, 'lenticular'), // Mítica
    makeOwned('d', xenoCard.id, 'matte'), // Estándar
  ];

  // Hide event finishes
  const noEvents = cards.filter((c) =>
    matchesCollectionMultiFilters(c, {
      seriesIds: [],
      rarities: [],
      finishIds: [],
      hideEventFinishes: true,
    })
  );
  assert.deepEqual(noEvents.map((c) => c.instanceId), ['a', 'c', 'd']);

  // Combined series + rarity
  const jigoMythic = cards.filter((c) =>
    matchesCollectionMultiFilters(c, {
      seriesIds: ["Hell's Paradise"],
      rarities: ['Mítica'],
      finishIds: [],
      hideEventFinishes: false,
    })
  );
  assert.deepEqual(jigoMythic.map((c) => c.instanceId), ['b']);

  // Same query with hideEventFinishes hides event card
  const jigoMythicNoEvents = cards.filter((c) =>
    matchesCollectionMultiFilters(c, {
      seriesIds: ["Hell's Paradise"],
      rarities: ['Mítica'],
      finishIds: [],
      hideEventFinishes: true,
    })
  );
  assert.equal(jigoMythicNoEvents.length, 0);

  // Filter by specific finish
  const lentOnly = cards.filter((c) =>
    matchesCollectionMultiFilters(c, {
      seriesIds: [],
      rarities: [],
      finishIds: ['lenticular', 'thermochromic'],
      hideEventFinishes: true,
    })
  );
  assert.deepEqual(lentOnly.map((c) => c.instanceId), ['a', 'c']);

  // Counts reflect hideEventFinishes
  const counts = computeCollectionFilterCounts(cards, true);
  assert.equal(counts.byRarity['Mítica'], 1);
  assert.equal(counts.byFinish['navidena'] ?? 0, 0);
  assert.equal(counts.byFinish['lenticular'], 1);
});

test('collectionFilters: sortCollectionCards supports recent (default), series, and rarity', () => {
  const xenoCard = ALL_COLLECTIBLE_CARDS.find((c) => c.series === 'Xenoblade')!;
  const adoCard = ALL_COLLECTIBLE_CARDS.find((c) => c.series === 'Ado')!;
  const jigoCard = ALL_COLLECTIBLE_CARDS.find((c) => c.series === "Hell's Paradise")!;

  const cards: OwnedCardInstance[] = [
    { instanceId: 'old-lent', cardId: xenoCard.id, finishId: 'lenticular', serial: 1, pulledAt: '2026-12-20T10:00:00.000Z' },
    { instanceId: 'mid-matte', cardId: adoCard.id, finishId: 'matte', serial: 2, pulledAt: '2026-12-22T10:00:00.000Z' },
    { instanceId: 'new-holo', cardId: jigoCard.id, finishId: 'holo', serial: 3, pulledAt: '2026-12-24T10:00:00.000Z' },
    { instanceId: 'new-tie-lent', cardId: xenoCard.id, finishId: 'lenticular', serial: 4, pulledAt: '2026-12-24T10:00:00.000Z' },
  ];

  // Default ('recent'): newest first, Lenticular breaks same-timestamp ties
  assert.deepEqual(
    sortCollectionCards(cards).map((c) => c.instanceId),
    ['new-tie-lent', 'new-holo', 'mid-matte', 'old-lent']
  );

  // 'series': alphabetical by series (Ado < Hell's Paradise < Xenoblade)
  const bySeries = sortCollectionCards(cards, 'series').map((c) => c.instanceId);
  assert.equal(bySeries[0], 'mid-matte');
  assert.equal(bySeries[1], 'new-holo');
  assert.deepEqual(bySeries.slice(2).sort(), ['new-tie-lent', 'old-lent']);

  // 'rarity': Lenticular always first, then higher finish order
  const byRarity = sortCollectionCards(cards, 'rarity').map((c) => c.instanceId);
  assert.equal(byRarity[2], 'new-holo');
  assert.equal(byRarity[3], 'mid-matte');
  assert.deepEqual(byRarity.slice(0, 2).sort(), ['new-tie-lent', 'old-lent']);
});
