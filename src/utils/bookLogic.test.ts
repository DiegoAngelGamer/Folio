import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_COLLECTIBLE_CARDS, BOOK_SERIES, CARD_MAP } from '../data/catalog';
import { computeCollectionStats, createCardInstance, SECRET_DDLC_CARD_ID } from './gameLogic';
import {
  getBookSeriesSummary,
  getBookSlotView,
  isMaxRarityCard,
  migrateAlbumSlots,
} from './bookLogic';

test('isMaxRarityCard flags Mythra, Pneuma, Jin, Rex y Pyra and mythic base cards as ??? until placed/owned', () => {
  assert.equal(isMaxRarityCard(CARD_MAP['xb-pyra']), false);
  assert.equal(isMaxRarityCard(CARD_MAP['xb-mythra']), true);
  assert.equal(isMaxRarityCard(CARD_MAP['xb-pneuma']), true);
  assert.equal(isMaxRarityCard(CARD_MAP['xb-jin']), true);
  assert.equal(isMaxRarityCard(CARD_MAP['xb-rex-pyra']), true);

  const missingMythra = getBookSlotView(CARD_MAP['xb-mythra'], [], {});
  assert.equal(missingMythra.status, 'missing');
  assert.equal(missingMythra.displayLabel, '???');

  const missingRexPyra = getBookSlotView(CARD_MAP['xb-rex-pyra'], [], {});
  assert.equal(missingRexPyra.status, 'missing');
  assert.equal(missingRexPyra.displayLabel, '???');

  const missingRex = getBookSlotView(CARD_MAP['xb-rex'], [], {});
  assert.equal(missingRex.status, 'missing');
  assert.equal(missingRex.displayLabel, 'Rex');
});

test('getBookSlotView marks unplaced owned cards as ready with exclamation status and never auto-places', () => {
  const niaCopy = createCardInstance('xb-nia', 'cosmos-holo', () => 0.2);
  const pneumaCopy = createCardInstance('xb-pneuma', 'lenticular', () => 0.3);

  const readyNia = getBookSlotView(CARD_MAP['xb-nia'], [niaCopy, pneumaCopy], {});
  assert.equal(readyNia.status, 'ready');
  assert.equal(readyNia.availableCopies.length, 1);

  const placedPneuma = getBookSlotView(
    CARD_MAP['xb-pneuma'],
    [niaCopy, pneumaCopy],
    { 'xb-pneuma': pneumaCopy.instanceId }
  );
  assert.equal(placedPneuma.status, 'placed');
  assert.equal(placedPneuma.displayLabel, 'Pneuma');
});

test('migrateAlbumSlots converts numeric legacy slots to cardId-keyed book slots safely', () => {
  const pyra = createCardInstance('xb-pyra', 'holo', () => 0.1);
  const migrated = migrateAlbumSlots({ '0': pyra.instanceId, '99': 'nonexistent' }, [pyra]);
  assert.deepEqual(migrated, { 'xb-pyra': pyra.instanceId });
});

test('getBookSeriesSummary tracks Xenoblade 2 categories and totals accurately', () => {
  const xb2 = BOOK_SERIES.find((s) => s.id === 'xenoblade-2');
  assert.ok(xb2);
  assert.equal(xb2.categories[0].title, 'La Égida');
  assert.equal(xb2.categories[1].title, 'Equipo de Rex');

  const pyra = createCardInstance('xb-pyra', 'holo', () => 0.1);
  const rex = createCardInstance('xb-rex', 'refractor', () => 0.2);

  const summary = getBookSeriesSummary(xb2, [pyra, rex], { 'xb-pyra': pyra.instanceId });
  assert.equal(summary.total, 11);
  assert.equal(summary.placed, 1);
  assert.equal(summary.ready, 1);
  assert.equal(summary.ownedUnique, 2);
});

import { computeCoverUvRect } from './cardCanvasTexture';

test('Xenoblade 3 series contains 12 pure-visual framed cards across 3 categories', () => {
  const xb3 = BOOK_SERIES.find((s) => s.id === 'xenoblade-3');
  assert.ok(xb3);
  assert.equal(xb3.categories.length, 3);
  const allIds = xb3.categories.flatMap((c) => c.cardIds);
  assert.equal(allIds.length, 12);
  for (const id of allIds) {
    const card = CARD_MAP[id];
    assert.ok(card, `missing card ${id}`);
    assert.equal(card.visualOnly, true);
    assert.ok(card.frameTheme?.startsWith('xc3-'));
    assert.ok(
      card.imageUrl?.startsWith('https://safebooru.org/images/') ||
        card.imageUrl?.startsWith('https://safebooru.org/samples/')
    );
  }
});

test('computeCoverUvRect maps landscape/portrait ratios cleanly around focal point', () => {
  const [sx, sy, ox, oy] = computeCoverUvRect(2000, 1000, '50% 20%', 1.1);
  assert.ok(sx < 0.5);
  assert.ok(sy < 1.0 && sy > 0.85);
  assert.ok(ox > 0.25 && ox < 0.5);
  assert.ok(oy > 0.05 && oy < 0.15);
});

import {
  BOOK_CATEGORY_REWARDS,
  BOOK_SERIES_REWARDS,
  evaluateBookCompletionRewards,
} from './bookLogic';

test('evaluateBookCompletionRewards grants category reward once and series reward upon full series', () => {
  const xb2 = BOOK_SERIES.find((s) => s.id === 'xenoblade-2');
  assert.ok(xb2);

  const malos = createCardInstance('xb-malos', 'etched', () => 0.1);
  const jin = createCardInstance('xb-jin', 'ghost-rare', () => 0.2);

  const partialEval = evaluateBookCompletionRewards(
    [xb2],
    [malos, jin],
    { 'xb-malos': malos.instanceId, 'xb-jin': jin.instanceId },
    []
  );
  assert.deepEqual(partialEval.newlyClaimedKeys, ['cat:xb2-torna']);
  assert.equal(partialEval.totalCoins, BOOK_CATEGORY_REWARDS['xb2-torna']);
  assert.deepEqual(partialEval.completedCategoryTitles, ['Torna']);
  assert.deepEqual(partialEval.completedSeriesTitles, []);

  const repeatEval = evaluateBookCompletionRewards(
    [xb2],
    [malos, jin],
    { 'xb-malos': malos.instanceId, 'xb-jin': jin.instanceId },
    partialEval.newlyClaimedKeys
  );
  assert.deepEqual(repeatEval.newlyClaimedKeys, []);
  assert.equal(repeatEval.totalCoins, 0);

  const allXb2Ids = xb2.categories.flatMap((c) => c.cardIds);
  const owned = allXb2Ids.map((id, idx) => createCardInstance(id, 'holo', () => 0.05 + idx * 0.05));
  const fullSlots: Record<string, string> = {};
  owned.forEach((inst) => {
    fullSlots[inst.cardId] = inst.instanceId;
  });

  const fullEval = evaluateBookCompletionRewards([xb2], owned, fullSlots, ['cat:xb2-torna']);
  assert.deepEqual(fullEval.newlyClaimedKeys, [
    'cat:xb2-aegis',
    'cat:xb2-rex-party',
    'series:xenoblade-2',
  ]);
  assert.equal(
    fullEval.totalCoins,
    BOOK_CATEGORY_REWARDS['xb2-aegis'] +
      BOOK_CATEGORY_REWARDS['xb2-rex-party'] +
      BOOK_SERIES_REWARDS['xenoblade-2']
  );
  assert.deepEqual(fullEval.completedSeriesTitles, [xb2.title]);
});

test('DDLC series contains 13 cards across 3 categories with standard normals and visualOnly specials/sx4cide', () => {
  const ddlc = BOOK_SERIES.find((s) => s.id === 'ddlc');
  assert.ok(ddlc);
  assert.equal(ddlc.categories.length, 3);
  assert.deepEqual(
    ddlc.categories.map((c) => c.id),
    ['ddlc-club', 'ddlc-special', 'ddlc-sx4cide']
  );

  const normalIds = ddlc.categories[0].cardIds;
  const specialIds = ddlc.categories[1].cardIds;
  const sx4Ids = ddlc.categories[2].cardIds;

  assert.equal(normalIds.length, 5);
  assert.equal(specialIds.length, 4);
  assert.equal(sx4Ids.length, 4);

  for (const id of normalIds) {
    const card = CARD_MAP[id];
    assert.ok(card, `missing card ${id}`);
    assert.equal(card.series, 'DDLC');
    assert.ok(!card.visualOnly);
    assert.ok(
      card.imageUrl?.startsWith('https://safebooru.org/images/') ||
        card.imageUrl?.startsWith('https://safebooru.org//samples/') ||
        card.imageUrl?.startsWith('https://safebooru.org/samples/')
    );
  }

  for (const id of [...specialIds, ...sx4Ids]) {
    const card = CARD_MAP[id];
    assert.ok(card, `missing card ${id}`);
    assert.equal(card.series, 'DDLC');
    assert.equal(card.visualOnly, true);
    assert.ok(card.imageUrl?.startsWith('https://safebooru.org/images/'));
  }

  const allDdlcIds = [...normalIds, ...specialIds, ...sx4Ids];
  const owned = allDdlcIds.map((id, idx) => createCardInstance(id, 'holo', () => 0.05 + idx * 0.05));
  const fullSlots: Record<string, string> = {};
  owned.forEach((inst) => {
    fullSlots[inst.cardId] = inst.instanceId;
  });

  const ddlcEval = evaluateBookCompletionRewards([ddlc], owned, fullSlots, []);
  assert.deepEqual(ddlcEval.newlyClaimedKeys, [
    'cat:ddlc-club',
    'cat:ddlc-special',
    'cat:ddlc-sx4cide',
    'series:ddlc',
  ]);
  assert.equal(
    ddlcEval.totalCoins,
    BOOK_CATEGORY_REWARDS['ddlc-club'] +
      BOOK_CATEGORY_REWARDS['ddlc-special'] +
      BOOK_CATEGORY_REWARDS['ddlc-sx4cide'] +
      BOOK_SERIES_REWARDS['ddlc']
  );
});

test('Ace Attorney series contains 18 Safebooru character cards across 3 subcategories', () => {
  const aa = BOOK_SERIES.find((s) => s.id === 'ace-attorney');
  assert.ok(aa);
  assert.deepEqual(
    aa.categories.map((c) => c.id),
    ['aa-agency', 'aa-prosecutors', 'aa-chronicles']
  );

  const agencyIds = aa.categories[0].cardIds;
  const prosecutorIds = aa.categories[1].cardIds;
  const chronicleIds = aa.categories[2].cardIds;

  assert.equal(agencyIds.length, 6);
  assert.equal(prosecutorIds.length, 5);
  assert.equal(chronicleIds.length, 7);

  for (const id of agencyIds) {
    const card = CARD_MAP[id];
    assert.ok(card, `missing card ${id}`);
    assert.equal(card.series, 'Ace Attorney');
    assert.ok(!card.visualOnly);
    assert.ok(
      card.imageUrl?.startsWith('https://safebooru.org/images/') ||
        card.imageUrl?.startsWith('https://safebooru.org//images/')
    );
  }

  for (const id of [...prosecutorIds, ...chronicleIds]) {
    const card = CARD_MAP[id];
    assert.ok(card, `missing card ${id}`);
    assert.equal(card.series, 'Ace Attorney');
    assert.equal(card.visualOnly, true);
    assert.ok(
      card.imageUrl?.startsWith('https://safebooru.org/images/') ||
        card.imageUrl?.startsWith('https://safebooru.org//images/')
    );
  }

  const allAaIds = [...agencyIds, ...prosecutorIds, ...chronicleIds];
  const owned = allAaIds.map((id, idx) => createCardInstance(id, 'holo', () => 0.05 + idx * 0.04));
  const fullSlots: Record<string, string> = {};
  owned.forEach((inst) => {
    fullSlots[inst.cardId] = inst.instanceId;
  });

  const aaEval = evaluateBookCompletionRewards([aa], owned, fullSlots, []);
  assert.deepEqual(aaEval.newlyClaimedKeys, [
    'cat:aa-agency',
    'cat:aa-prosecutors',
    'cat:aa-chronicles',
    'series:ace-attorney',
  ]);
  assert.equal(
    aaEval.totalCoins,
    BOOK_CATEGORY_REWARDS['aa-agency'] +
      BOOK_CATEGORY_REWARDS['aa-prosecutors'] +
      BOOK_CATEGORY_REWARDS['aa-chronicles'] +
      BOOK_SERIES_REWARDS['ace-attorney']
  );
});

test('Especial series masks secret Tung Tung Tung Sahur Tsundere with ??? until owned and placed', () => {
  const especial = BOOK_SERIES.find((s) => s.id === 'especial');
  assert.ok(especial);
  assert.equal(especial.categories.length, 1);
  assert.equal(especial.categories[0].id, 'esp-secret');
  assert.deepEqual(especial.categories[0].cardIds, [SECRET_DDLC_CARD_ID]);

  const secretCard = CARD_MAP[SECRET_DDLC_CARD_ID];
  assert.ok(secretCard);
  assert.equal(secretCard.isSecret, true);
  assert.equal(secretCard.series, 'Especial');
  assert.equal(isMaxRarityCard(secretCard), true);

  const missingView = getBookSlotView(secretCard, [], {});
  assert.equal(missingView.status, 'missing');
  assert.equal(missingView.displayLabel, '???');

  const statsWithoutSecret = computeCollectionStats([]);
  assert.equal(statsWithoutSecret.hasSecretSahur, false);
  assert.equal(
    statsWithoutSecret.totalCatalogCards,
    ALL_COLLECTIBLE_CARDS.filter((c) => !c.isSecret).length
  );

  const ownedSecret = createCardInstance(SECRET_DDLC_CARD_ID, 'starlight', () => 0.42);
  const statsWithSecret = computeCollectionStats([ownedSecret]);
  assert.equal(statsWithSecret.hasSecretSahur, true);
  assert.equal(statsWithSecret.totalCatalogCards, ALL_COLLECTIBLE_CARDS.length);

  const placedView = getBookSlotView(secretCard, [ownedSecret], {
    [SECRET_DDLC_CARD_ID]: ownedSecret.instanceId,
  });
  assert.equal(placedView.status, 'placed');
  assert.equal(placedView.displayLabel, 'Tung Tung Tung Sahur Tsundere');
});

