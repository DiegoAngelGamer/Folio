import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_COLLECTIBLE_CARDS,
  BALATRO_CARDS,
  BOOK_SERIES,
  CARD_MAP,
  FATE_UBW_CARDS,
  JIGOKURAKU_CARDS,
  MATEMATICAS_SCIENTIST_CARDS,
  POKEMON_CARDS,
  PRODIGIOUS_CARDS,
  VTUBERS_CARDS,
} from '../data/catalog';
import { ADO_DISCOGRAPHY_CARDS } from '../data/adoDiscographyCatalog';
import {
  CHRISTMAS_2026_GIFT_CARD_ID,
  computeCollectionStats,
  createCardInstance,
  SECRET_DDLC_CARD_ID,
} from './gameLogic';
import {
  getBookSeriesSummary,
  getBookSlotView,
  getProdigiousBookSlots,
  isCategoryAllOptimal,
  isMaxRarityCard,
  isOptimalFinishForCard,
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
  assert.equal(summary.total, 14);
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
    'cat:xb2-poppi',
    'series:xenoblade-2',
  ]);
  assert.equal(
    fullEval.totalCoins,
    BOOK_CATEGORY_REWARDS['xb2-aegis'] +
      BOOK_CATEGORY_REWARDS['xb2-rex-party'] +
      BOOK_CATEGORY_REWARDS['xb2-poppi'] +
      BOOK_SERIES_REWARDS['xenoblade-2']
  );
  assert.deepEqual(fullEval.completedSeriesTitles, [xb2.title]);
});

test('Poppi α, β, γ variants and updated Xenoblade 2 Safebooru artworks are properly configured', () => {
  assert.equal(
    CARD_MAP['xb-poppi-alpha']?.imageUrl,
    'https://safebooru.org/images/3870/923a91bbd9b8ecd352ea67ddfc4e3562d472878c.jpg'
  );
  assert.equal(
    CARD_MAP['xb-poppi-beta']?.imageUrl,
    'https://safebooru.org/images/4121/fcd3c6bf01cc05c60764df4e9320ca75b288bbf0.jpg?6038390'
  );
  assert.equal(
    CARD_MAP['xb-poppi-gamma']?.imageUrl,
    'https://safebooru.org/images/3550/0f008093951ca1a3d527a71149ba7bc9b9073329.png'
  );
  assert.equal(isMaxRarityCard(CARD_MAP['xb-poppi-alpha']), false);
  assert.equal(isMaxRarityCard(CARD_MAP['xb-poppi-beta']), false);
  assert.equal(isMaxRarityCard(CARD_MAP['xb-poppi-gamma']), true);

  assert.equal(
    CARD_MAP['xb-tora-poppi']?.imageUrl,
    'https://safebooru.org/images/3860/2f417d24bf6ec0c7b4eff177814c5b3d3a7a981f.jpg'
  );
  assert.equal(
    CARD_MAP['xb-malos']?.imageUrl,
    'https://safebooru.org/images/2094/365d0304686737076997b993e538ade3b48cc5f4.jpg'
  );
  assert.equal(
    CARD_MAP['xb-nia']?.imageUrl,
    'https://safebooru.org/images/1100/e6f66ac1b402ffb69c29dd431ee162c1962c50aa.jpg'
  );
  assert.equal(
    CARD_MAP['xb-jin']?.imageUrl,
    'https://safebooru.org/images/2322/d5126e7bb67332a43abad407a305f5f54adce9d9.jpg'
  );
  assert.equal(
    CARD_MAP['xb-morag']?.imageUrl,
    'https://safebooru.org/images/4384/079b13b35024f90d980422b0b826fff523a097a4.jpg'
  );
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

  const monikaSx4 = CARD_MAP['ddlc-sx4-monika'];
  assert.equal(
    monikaSx4.lenticularPhaseUrls?.left,
    'https://safebooru.org/images/335/fb80cbe10776d87b59de993e17c3671dcc9ad0f7.png'
  );
  assert.equal(
    monikaSx4.lenticularPhaseUrls?.right,
    'https://safebooru.org/images/335/fb80cbe10776d87b59de993e17c3671dcc9ad0f7.png'
  );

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

test('Ace Attorney series contains 19 Safebooru character cards across 3 subcategories', () => {
  const aa = BOOK_SERIES.find((s) => s.id === 'ace-attorney');
  assert.ok(aa);
  assert.deepEqual(
    aa.categories.map((c) => c.id),
    ['aa-agency', 'aa-prosecutors', 'aa-chronicles']
  );

  const agencyIds = aa.categories[0].cardIds;
  const prosecutorIds = aa.categories[1].cardIds;
  const chronicleIds = aa.categories[2].cardIds;

  assert.equal(agencyIds.length, 7);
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
  assert.deepEqual(especial.categories[0].cardIds, [
    SECRET_DDLC_CARD_ID,
    CHRISTMAS_2026_GIFT_CARD_ID,
  ]);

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
    ALL_COLLECTIBLE_CARDS.filter((c) => !c.isSecret && c.series !== 'Pokémon' && c.series !== 'Balatro').length
  );
  assert.equal(statsWithoutSecret.totalPokemonCatalogCards, POKEMON_CARDS.length);
  assert.equal(statsWithoutSecret.pokemonCount, 0);
  assert.equal(statsWithoutSecret.totalBalatroCatalogCards, BALATRO_CARDS.length);
  assert.equal(statsWithoutSecret.balatroCount, 0);

  const ownedSecret = createCardInstance(SECRET_DDLC_CARD_ID, 'starlight', () => 0.42);
  const statsWithSecret = computeCollectionStats([ownedSecret]);
  assert.equal(statsWithSecret.hasSecretSahur, true);
  assert.equal(
    statsWithSecret.totalCatalogCards,
    ALL_COLLECTIBLE_CARDS.filter(
      (c) =>
        c.series !== 'Pokémon' &&
        c.series !== 'Balatro' &&
        (!c.isSecret || c.id === SECRET_DDLC_CARD_ID)
    ).length
  );

  const placedView = getBookSlotView(secretCard, [ownedSecret], {
    [SECRET_DDLC_CARD_ID]: ownedSecret.instanceId,
  });
  assert.equal(placedView.status, 'placed');
  assert.equal(placedView.displayLabel, 'Tung Tung Tung Sahur Tsundere');
});

test('Christmas Day Miku & Teto card belongs to Especial series with optimal finish Navideña', () => {
  const card = CARD_MAP[CHRISTMAS_2026_GIFT_CARD_ID];
  assert.ok(card);
  assert.equal(card.series, 'Especial');
  assert.equal(card.bookSeries, 'especial');
  assert.equal(card.bookCategory, 'Especial');
  assert.equal(card.defaultFinishId, 'navidena');
  assert.equal(card.isSecret, true);
  assert.equal(
    card.imageUrl,
    'https://safebooru.org/images/611/38a9ec820b1648f62517c7ba8d43c4aa77e80990.png'
  );
  assert.equal(isOptimalFinishForCard('navidena', card), true);
  assert.equal(isOptimalFinishForCard('holo', card), false);

  const missingView = getBookSlotView(card, [], {});
  assert.equal(missingView.status, 'missing');
  assert.equal(missingView.displayLabel, '???');

  const owned = createCardInstance(CHRISTMAS_2026_GIFT_CARD_ID, 'navidena', () => 0.25);
  const placedView = getBookSlotView(card, [owned], {
    [CHRISTMAS_2026_GIFT_CARD_ID]: owned.instanceId,
  });
  assert.equal(placedView.status, 'placed');
  assert.equal(placedView.isOptimalPlaced, true);
  assert.equal(placedView.displayLabel, 'Hatsune Miku y Kasane Teto');
});

test('Honkai: Star Rail series contains 27 illustrated cards across 5 subcategories including Silver Wolf, Silver Wolf E, Siete de Marzo E, Arte de Aven (도미회) and Arte de azuriel', () => {
  const hsr = BOOK_SERIES.find((s) => s.id === 'honkai-star-rail');
  assert.ok(hsr);
  assert.deepEqual(
    hsr.categories.map((c) => c.id),
    ['hsr-astral-stellaron', 'hsr-penacony', 'hsr-amphoreus', 'hsr-aven-art', 'hsr-azuriel-art']
  );

  const astralIds = hsr.categories[0].cardIds;
  const penaconyIds = hsr.categories[1].cardIds;
  const amphoreusIds = hsr.categories[2].cardIds;
  const avenArtIds = hsr.categories[3].cardIds;
  const azurielArtIds = hsr.categories[4].cardIds;

  assert.equal(astralIds.length, 10);
  assert.equal(penaconyIds.length, 6);
  assert.equal(amphoreusIds.length, 5);
  assert.equal(avenArtIds.length, 4);
  assert.equal(azurielArtIds.length, 2);

  const allHsrIds = [...astralIds, ...penaconyIds, ...amphoreusIds, ...avenArtIds, ...azurielArtIds];
  assert.equal(allHsrIds.length, 27);

  for (const id of allHsrIds) {
    const card = CARD_MAP[id];
    assert.ok(card, `missing card ${id}`);
    assert.equal(card.series, 'Honkai: Star Rail');
    assert.ok(
      card.imageUrl?.startsWith('https://safebooru.org/images/'),
      `expected single-slash safebooru URL for ${id}, got ${card.imageUrl}`
    );
    assert.equal(card.svgMotif, undefined);
    assert.equal(/March 7th/i.test(`${card.title} ${card.subtitle} ${card.lore}`), false);
  }

  for (const id of [
    'hsr-firefly-e',
    'hsr-silver-wolf-e',
    'hsr-march-evernight',
    'hsr-march-7th-e',
    'hsr-cyrene-e',
    'hsr-acheron-nihilidad',
    ...avenArtIds,
    ...azurielArtIds,
  ]) {
    assert.equal(CARD_MAP[id].visualOnly, true, `${id} should be visualOnly`);
  }

  assert.equal(CARD_MAP['hsr-march-7th'].title, 'Siete de Marzo');
  assert.equal(CARD_MAP['hsr-march-7th-e'].title, 'Siete de Marzo E');
  assert.equal(CARD_MAP['hsr-silver-wolf'].title, 'Silver Wolf');

  assert.equal(CARD_MAP['hsr-acheron'].customShaderTheme, 'void-violet');
  assert.equal(CARD_MAP['hsr-acheron-nihilidad'].title, 'Acheron (Nihilidad)');
  assert.equal(CARD_MAP['hsr-acheron-nihilidad'].customShaderTheme, 'nihility-crimson');
  assert.equal(CARD_MAP['hsr-azuriel-acheron-e'].title, 'Acheron E');
  assert.equal(CARD_MAP['hsr-azuriel-acheron-e'].customShaderTheme, 'void-violet');
  assert.equal(CARD_MAP['hsr-azuriel-acheron-nihilidad-e'].title, 'Acheron (Nihilidad) E');
  assert.equal(CARD_MAP['hsr-azuriel-acheron-nihilidad-e'].customShaderTheme, 'nihility-crimson');

  assert.equal(CARD_MAP['hsr-aven-sunday-gala'].title, 'Sunday · Gala Nocturna');
  assert.equal(CARD_MAP['hsr-aven-robin-gala'].title, 'Robin · Gala Nocturna');
  assert.equal(CARD_MAP['hsr-aven-sunday-angel'].title, 'Sunday · Plegaria Alada');
  assert.equal(CARD_MAP['hsr-aven-robin-angel'].title, 'Robin · Plegaria Alada');

  assert.equal(isMaxRarityCard(CARD_MAP['hsr-acheron']), true);
  assert.equal(isMaxRarityCard(CARD_MAP['hsr-acheron-nihilidad']), true);
  assert.equal(isMaxRarityCard(CARD_MAP['hsr-azuriel-acheron-nihilidad-e']), true);
  assert.equal(isMaxRarityCard(CARD_MAP['hsr-march-evernight']), true);
  assert.equal(isMaxRarityCard(CARD_MAP['hsr-phainon']), true);
  assert.equal(isMaxRarityCard(CARD_MAP['hsr-cyrene']), true);
  assert.equal(isMaxRarityCard(CARD_MAP['hsr-cyrene-e']), true);
  assert.equal(isMaxRarityCard(CARD_MAP['hsr-march-7th']), false);

  assert.equal(getBookSlotView(CARD_MAP['hsr-acheron'], [], {}).displayLabel, '???');
  assert.equal(getBookSlotView(CARD_MAP['hsr-firefly'], [], {}).displayLabel, 'Firefly');

  const owned = allHsrIds.map((id, idx) => createCardInstance(id, 'holo', () => 0.04 + (idx % 20) * 0.04));
  const fullSlots: Record<string, string> = {};
  owned.forEach((inst) => {
    fullSlots[inst.cardId] = inst.instanceId;
  });

  const hsrEval = evaluateBookCompletionRewards([hsr], owned, fullSlots, []);
  assert.deepEqual(hsrEval.newlyClaimedKeys, [
    'cat:hsr-astral-stellaron',
    'cat:hsr-penacony',
    'cat:hsr-amphoreus',
    'cat:hsr-aven-art',
    'cat:hsr-azuriel-art',
    'series:honkai-star-rail',
  ]);
  assert.equal(
    hsrEval.totalCoins,
    BOOK_CATEGORY_REWARDS['hsr-astral-stellaron'] +
      BOOK_CATEGORY_REWARDS['hsr-penacony'] +
      BOOK_CATEGORY_REWARDS['hsr-amphoreus'] +
      BOOK_CATEGORY_REWARDS['hsr-aven-art'] +
      BOOK_CATEGORY_REWARDS['hsr-azuriel-art'] +
      BOOK_SERIES_REWARDS['honkai-star-rail']
  );
});

test('Ado series contains 90 cards across 9 subcategories including official discography, Charles, and non-prodigious lenticular Vivarium', () => {
  const ado = BOOK_SERIES.find((s) => s.id === 'ado');
  assert.ok(ado);
  const expectedCategoryIds = [
    'ado-escenario',
    'ado-retratos',
    'ado-visiones',
    'ado-kyougen',
    'ado-uta-onepiece',
    'ado-zanmu',
    'ado-singles',
    'ado-utattemita',
    'ado-covers-especiales',
  ];
  assert.deepEqual(
    ado.categories.map((c) => c.id),
    expectedCategoryIds
  );

  const [
    escenarioCat,
    retratosCat,
    visionesCat,
    kyougenCat,
    utaCat,
    zanmuCat,
    singlesCat,
    utattemitaCat,
    coversCat,
  ] = ado.categories;

  assert.equal(escenarioCat.cardIds.length, 4);
  assert.equal(retratosCat.cardIds.length, 4);
  assert.equal(visionesCat.cardIds.length, 4);
  assert.equal(kyougenCat.cardIds.length, 14);
  assert.equal(utaCat.cardIds.length, 8);
  assert.equal(zanmuCat.cardIds.length, 16);
  assert.equal(singlesCat.cardIds.length, 20);
  assert.equal(utattemitaCat.cardIds.length, 14);
  assert.equal(coversCat.cardIds.length, 6);

  const originalIds = [...escenarioCat.cardIds, ...retratosCat.cardIds, ...visionesCat.cardIds];
  const discographyIds = ado.categories.slice(3).flatMap((c) => c.cardIds);
  const allAdoIds = [...originalIds, ...discographyIds];
  assert.equal(allAdoIds.length, 90);
  assert.equal(new Set(allAdoIds).size, 90);

  for (const id of originalIds) {
    const card = CARD_MAP[id];
    assert.ok(card, `missing card ${id}`);
    assert.equal(card.series, 'Ado');
    assert.ok(
      card.imageUrl?.startsWith('https://safebooru.org/images/'),
      `expected single-slash safebooru URL for ${id}, got ${card.imageUrl}`
    );
    assert.equal(card.svgMotif, undefined);
  }

  const seenUrls = new Set<string>();
  for (const id of discographyIds) {
    const card = CARD_MAP[id];
    assert.ok(card, `missing discography card ${id}`);
    assert.equal(card.series, 'Ado');
    assert.equal(card.bookSeries, 'ado');
    assert.ok(
      card.imageUrl?.startsWith('https://is1-ssl.mzstatic.com/image/thumb/') ||
        card.imageUrl?.startsWith('https://safebooru.org/images/') ||
        card.imageUrl?.startsWith('https://pbs.twimg.com/media/'),
      `expected verified Apple Music, Safebooru, or Twitter media URL for ${id}, got ${card.imageUrl}`
    );
    assert.equal(seenUrls.has(card.imageUrl!), false, `duplicate imageUrl found on ${id}: ${card.imageUrl}`);
    seenUrls.add(card.imageUrl!);
    assert.equal(card.svgMotif, undefined);
    assert.equal(card.isProdigious, undefined, `${id} should not be prodigious`);
  }

  for (const id of ['ado-concierto-estelar', ...visionesCat.cardIds]) {
    assert.equal(CARD_MAP[id].visualOnly, true, `${id} should be visualOnly`);
  }

  assert.equal(CARD_MAP['ado-patient-a'].title, 'Ado (Patient A)');
  assert.equal(CARD_MAP['ado-patient-a'].defaultFinishId, 'ghost-rare');
  assert.equal(isMaxRarityCard(CARD_MAP['ado-patient-a']), true);
  assert.equal(isMaxRarityCard(CARD_MAP['ado-concierto-estelar']), true);
  assert.equal(isMaxRarityCard(CARD_MAP['ado-grito-cobalto']), false);

  // Special Charles centerpiece
  const charles = CARD_MAP['ado-cover-charles'];
  assert.ok(charles);
  assert.equal(coversCat.cardIds[0], 'ado-cover-charles');
  assert.equal(charles.defaultFinishId, 'starlight');
  assert.equal(charles.visualOnly, true);
  assert.equal(isMaxRarityCard(charles), true);

  // Base Vivarium single + Prodigious lenticular Vivarium (PRD-14)
  const vivariumBase = CARD_MAP['ado-single-vivarium'];
  assert.ok(vivariumBase);
  assert.equal(vivariumBase.defaultFinishId, 'starlight');
  assert.equal(Boolean(vivariumBase.isProdigious), false);
  assert.equal(vivariumBase.lenticularPhaseUrls, undefined);

  const vivariumProd = CARD_MAP['prod-ado-vivarium'];
  assert.ok(vivariumProd);
  assert.equal(PRODIGIOUS_CARDS.some((c) => c.id === 'prod-ado-vivarium'), true);
  assert.equal(vivariumProd.setNumber, 'PRD-14');
  assert.equal(vivariumProd.isProdigious, true);
  assert.equal(vivariumProd.defaultFinishId, 'lenticular');
  assert.equal(vivariumProd.prodigiousSourceCardId, 'ado-single-vivarium');
  assert.ok(vivariumProd.imageUrl?.startsWith('https://is1-ssl.mzstatic.com/'));
  assert.ok(vivariumProd.lenticularPhaseUrls?.left?.startsWith('https://safebooru.org/images/'));
  assert.ok(vivariumProd.lenticularPhaseUrls?.right?.startsWith('https://safebooru.org/images/'));
  assert.notEqual(vivariumProd.lenticularPhaseUrls?.left, vivariumProd.lenticularPhaseUrls?.right);

  assert.equal(getBookSlotView(CARD_MAP['ado-patient-a'], [], {}).displayLabel, '???');
  assert.equal(getBookSlotView(CARD_MAP['ado-grito-cobalto'], [], {}).displayLabel, 'Ado · Grito Cobalto');

  const owned = allAdoIds.map((id, idx) =>
    createCardInstance(id, CARD_MAP[id].defaultFinishId, () => 0.05 + ((idx % 18) * 0.05))
  );
  const fullSlots: Record<string, string> = {};
  owned.forEach((inst) => {
    fullSlots[inst.cardId] = inst.instanceId;
  });

  const adoEval = evaluateBookCompletionRewards([ado], owned, fullSlots, []);
  assert.deepEqual(adoEval.newlyClaimedKeys, [
    ...expectedCategoryIds.map((id) => `cat:${id}`),
    'series:ado',
  ]);
  assert.equal(
    adoEval.totalCoins,
    expectedCategoryIds.reduce((sum, id) => sum + BOOK_CATEGORY_REWARDS[id], 0) +
      BOOK_SERIES_REWARDS.ado
  );
});

test('Umamusume series links 38 full-res GameTora SSR support arts across 6 canonical subcategories', () => {
  const uma = BOOK_SERIES.find((s) => s.id === 'umamusume');
  assert.ok(uma);
  assert.deepEqual(
    uma.categories.map((c) => c.id),
    ['uma-spica', 'uma-leyendas', 'uma-estrellas', 'uma-favoritas', 'uma-rivales', 'uma-corona']
  );

  const allUmaIds = uma.categories.flatMap((c) => c.cardIds);
  assert.equal(allUmaIds.length, 38);
  assert.equal(new Set(allUmaIds).size, 38);

  for (const cat of uma.categories) {
    for (const id of cat.cardIds) {
      const card = CARD_MAP[id];
      assert.ok(card, `missing card ${id}`);
      assert.equal(card.series, 'Umamusume');
      assert.equal(
        card.bookCategory,
        cat.title,
        `expected ${id} bookCategory to match "${cat.title}", got "${card.bookCategory}"`
      );
      assert.match(
        card.imageUrl ?? '',
        /^https:\/\/media\.gametora\.com\/umamusume\/supports\/full\/\d+\.png$/,
        `expected maximum-quality GameTora full PNG URL for ${id}, got ${card.imageUrl}`
      );
      assert.equal(card.imageUrl?.includes('/small/'), false);
      assert.equal(card.imageUrl?.includes('support_card_s_'), false);
      assert.equal(card.svgMotif, undefined);
    }
  }

  for (const id of [
    'uma-kitasan-black',
    'uma-symboli-rudolf',
    'uma-maruzensky',
    'uma-mejiro-ramonu',
    'uma-katsuragi-ace',
    'uma-symboli-kris-s',
    'uma-progenitors-guides',
    'uma-orfevre',
    'uma-gentildonna',
    'uma-duramente',
  ]) {
    assert.equal(CARD_MAP[id].visualOnly, true, `${id} should be visualOnly`);
  }

  assert.equal(isMaxRarityCard(CARD_MAP['uma-kitasan-black']), true);
  assert.equal(isMaxRarityCard(CARD_MAP['uma-mejiro-ramonu']), true);
  assert.equal(isMaxRarityCard(CARD_MAP['uma-mejiro-ramonu-ember']), false);
  assert.equal(isMaxRarityCard(CARD_MAP['uma-orfevre']), true);
  assert.equal(isMaxRarityCard(CARD_MAP['uma-special-week']), false);

  assert.equal(getBookSlotView(CARD_MAP['uma-kitasan-black'], [], {}).displayLabel, '???');
  assert.equal(getBookSlotView(CARD_MAP['uma-special-week'], [], {}).displayLabel, 'Special Week');
  assert.equal(getBookSlotView(CARD_MAP['uma-mejiro-ramonu-ember'], [], {}).displayLabel, 'Mejiro Ramonu');

  const owned = allUmaIds.map((id, idx) => createCardInstance(id, 'holo', () => 0.04 + (idx % 10) * 0.05));
  const fullSlots: Record<string, string> = {};
  owned.forEach((inst) => {
    fullSlots[inst.cardId] = inst.instanceId;
  });

  const umaEval = evaluateBookCompletionRewards([uma], owned, fullSlots, []);
  assert.deepEqual(umaEval.newlyClaimedKeys, [
    'cat:uma-spica',
    'cat:uma-leyendas',
    'cat:uma-estrellas',
    'cat:uma-favoritas',
    'cat:uma-rivales',
    'cat:uma-corona',
    'series:umamusume',
  ]);
  assert.equal(
    umaEval.totalCoins,
    BOOK_CATEGORY_REWARDS['uma-spica'] +
      BOOK_CATEGORY_REWARDS['uma-leyendas'] +
      BOOK_CATEGORY_REWARDS['uma-estrellas'] +
      BOOK_CATEGORY_REWARDS['uma-favoritas'] +
      BOOK_CATEGORY_REWARDS['uma-rivales'] +
      BOOK_CATEGORY_REWARDS['uma-corona'] +
      BOOK_SERIES_REWARDS.umamusume
  );
});

test('Rex uses updated Safebooru artwork and every card has structured artist credits outside lore', () => {
  const rex = CARD_MAP['xb-rex'];
  assert.equal(
    rex.imageUrl,
    'https://safebooru.org//images/1318/a506617c444a556a337715ff419cc914b0581ebb.jpg?6338723'
  );
  assert.equal(rex.artists[0]?.name, 'pito (@pito_san120)');
  assert.equal(rex.artists[0]?.profileUrl, 'https://x.com/pito_san120');

  const monikaSx4 = CARD_MAP['ddlc-sx4-monika'];
  assert.equal(monikaSx4.artists.length, 2);
  assert.ok(monikaSx4.artists.some((a) => a.name.includes('sx4cide') && a.profileUrl === 'https://x.com/sx4cide'));
  assert.ok(monikaSx4.artists.some((a) => a.name.includes('mi_tarou0412') && a.profileUrl === 'https://x.com/mitarou_sk2'));

  const illustratedCards = ALL_COLLECTIBLE_CARDS.filter((c) => Boolean(c.imageUrl));
  assert.equal(
    illustratedCards.length,
    186 +
      POKEMON_CARDS.length +
      BALATRO_CARDS.length +
      MATEMATICAS_SCIENTIST_CARDS.length +
      VTUBERS_CARDS.length +
      FATE_UBW_CARDS.length +
      JIGOKURAKU_CARDS.length +
      ADO_DISCOGRAPHY_CARDS.length
  );
  for (const card of illustratedCards) {
    assert.ok(card.artists.length >= 1, `${card.id} should declare structured artists`);
    assert.ok(
      !/ilustraci[oó]n|ilustrad[oa] por|ilustrado por/i.test(card.lore),
      `${card.id} lore should no longer contain inline artist credit`
    );
    if (/^https?:\/\//i.test(card.imageUrl ?? '')) {
      for (const artist of card.artists) {
        assert.ok(
          artist.profileUrl && artist.profileUrl.startsWith('https://'),
          `${card.id} artist ${artist.name} must have a valid https profile URL`
        );
      }
    }
    if (card.series === 'Umamusume') {
      assert.equal(card.artists[0]?.name, 'Cygames', `${card.id} should credit Cygames`);
    }
  }
});

test('BioShock 1 series configures 2 categories (10 cards), ArtStation credits, and book rewards', () => {
  const bioshock = BOOK_SERIES.find((s) => s.id === 'bioshock');
  assert.ok(bioshock);
  assert.equal(bioshock.categories.length, 2);

  const raptureIds = bioshock.categories[0].cardIds;
  const abismoIds = bioshock.categories[1].cardIds;
  assert.equal(raptureIds.length, 5);
  assert.equal(abismoIds.length, 5);

  const allBsIds = [...raptureIds, ...abismoIds];
  assert.equal(allBsIds.length, 10);
  for (const id of allBsIds) {
    assert.ok(CARD_MAP[id], `Missing BioShock card ${id}`);
    assert.equal(CARD_MAP[id].series, 'BioShock');
    assert.equal(CARD_MAP[id].bookSeries, 'bioshock');
    assert.ok(CARD_MAP[id].artists[0]?.profileUrl?.startsWith('https://www.artstation.com/'));
  }

  assert.equal(CARD_MAP['bs1-b4-kashmir'].visualOnly, true);
  assert.equal(CARD_MAP['bs1-b5-solo-el-hombre'].visualOnly, true);
  assert.equal(isMaxRarityCard(CARD_MAP['bs1-b4-kashmir']), true);
  assert.equal(isMaxRarityCard(CARD_MAP['bs1-a1-bouncer']), false);
  assert.equal(getBookSlotView(CARD_MAP['bs1-b5-solo-el-hombre'], [], {}).displayLabel, '???');

  const owned = allBsIds.map((id, idx) => createCardInstance(id, 'holo', () => 0.05 + idx * 0.03));
  const fullSlots: Record<string, string> = {};
  owned.forEach((inst) => {
    fullSlots[inst.cardId] = inst.instanceId;
  });

  const bsEval = evaluateBookCompletionRewards([bioshock], owned, fullSlots, []);
  assert.deepEqual(bsEval.newlyClaimedKeys, [
    'cat:bs1-rapture',
    'cat:bs1-abismo',
    'series:bioshock',
  ]);
  assert.equal(
    bsEval.totalCoins,
    BOOK_CATEGORY_REWARDS['bs1-rapture'] +
      BOOK_CATEGORY_REWARDS['bs1-abismo'] +
      BOOK_SERIES_REWARDS.bioshock
  );
});

test('Libro Prodigioso houses all Prodigious lenticular cards with no category/series/rewards and tracks slots cleanly', () => {
  assert.ok(PRODIGIOUS_CARDS.some((c) => c.id === 'prod-hsr-firefly'));
  assert.ok(PRODIGIOUS_CARDS.some((c) => c.id === 'prod-hsr-silver-wolf'));
  assert.ok(PRODIGIOUS_CARDS.some((c) => c.id === 'prod-22-de-marzo'));
  assert.ok(PRODIGIOUS_CARDS.some((c) => c.id === 'prod-frontier-2029'));
  assert.ok(PRODIGIOUS_CARDS.some((c) => c.id === 'prod-gigamonolito-basado'));

  const prodFirefly = CARD_MAP['prod-hsr-firefly'];
  assert.ok(prodFirefly);
  assert.equal(prodFirefly.isProdigious, true);
  assert.equal(prodFirefly.prodigiousSourceCardId, 'hsr-firefly');
  assert.equal(prodFirefly.defaultFinishId, 'lenticular');
  assert.equal(prodFirefly.bookSeries, undefined);
  assert.equal(prodFirefly.bookCategory, undefined);
  assert.equal(
    prodFirefly.imageUrl,
    'https://safebooru.org/images/574/98f41ef9ea71f395a30a7054931dada125217e4b.png'
  );
  assert.equal(
    prodFirefly.lenticularPhaseUrls?.left,
    'https://safebooru.org/images/551/4ad3e75699deaf3a1fe7cc1a41ad3c7c414dbdb4.jpg'
  );

  const prodSw = CARD_MAP['prod-hsr-silver-wolf'];
  assert.equal(prodSw.title, 'Silver Wolf (Lv. 999)');
  assert.equal(prodSw.prodigiousSourceCardId, 'hsr-silver-wolf');
  assert.equal(
    prodSw.imageUrl,
    'https://safebooru.org/images/318/3902f9f4bce4a80780384d3458b5734c42e4239c.jpg'
  );
  assert.equal(
    prodSw.lenticularPhaseUrls?.left,
    'https://safebooru.org/images/336/5dc522055d68404a65f3df220ae93b53456e539d.jpg'
  );
  assert.equal(
    prodSw.lenticularPhaseUrls?.right,
    'https://safebooru.org/images/826/44d5f71f84cce9f5550a39b3e0a73e2eda66e766.png'
  );

  const prodMarch = CARD_MAP['prod-22-de-marzo'];
  assert.equal(prodMarch.title, '22 DE MARZO');
  assert.equal(prodMarch.prodigiousRequiredCopies, 22);
  assert.equal(prodMarch.lenticularPhaseUrls?.left, 'https://i.imgur.com/qRrK3Wc.png');
  assert.equal(prodMarch.imageUrl, 'https://i.imgur.com/5FnAJGA.png');
  assert.equal(prodMarch.lenticularPhaseUrls?.right, 'https://i.imgur.com/yUZr5Fg.png');

  const prodFrontier = CARD_MAP['prod-frontier-2029'];
  assert.equal(prodFrontier.title, 'Frontier 2029');
  assert.equal(prodFrontier.prodigiousAchievementTarget, 50);
  assert.equal(prodFrontier.prodigiousRequiredCopies, 0);
  assert.equal(prodFrontier.lenticularPhaseUrls?.left, 'https://i.imgur.com/F0DQt5B.png');
  assert.equal(prodFrontier.imageUrl, 'https://i.imgur.com/2p3ev8C.png');
  assert.equal(prodFrontier.lenticularPhaseUrls?.right, 'https://i.imgur.com/4853uQ1.png');
  assert.equal(
    prodFrontier.lore,
    'Si en mi funeral ponen esto y no me levanto para subirle el volumen, es porque realmente me fui de este mundo'
  );
  assert.equal(
    prodFrontier.descriptionLink?.url,
    'https://www.youtube.com/watch?v=Trnjr4elkLA'
  );

  const prodGiga = CARD_MAP['prod-gigamonolito-basado'];
  assert.ok(prodGiga);
  assert.equal(prodGiga.setNumber, 'PRD-05');
  assert.equal(prodGiga.title, 'GIGAMONOLITO BASADO');
  assert.equal(prodGiga.isProdigious, true);
  assert.equal(prodGiga.defaultFinishId, 'lenticular');
  assert.equal(prodGiga.prodigiousSourceCardId, 'gen-monolito');
  assert.equal(prodGiga.prodigiousRequiredCopies, 50);
  assert.equal(prodGiga.bookSeries, undefined);
  assert.equal(prodGiga.bookCategory, undefined);
  assert.ok(prodGiga.imageUrl && prodGiga.lenticularPhaseUrls?.left && prodGiga.lenticularPhaseUrls?.right);

  // BOOK_SERIES must never include Prodigious cards
  for (const series of BOOK_SERIES) {
    for (const cat of series.categories) {
      for (const prod of PRODIGIOUS_CARDS) {
        assert.equal(cat.cardIds.includes(prod.id), false);
      }
    }
  }

  // Missing -> ??? mask (max rarity), Ready -> unplaced, Placed -> placed
  const missingSlots = getProdigiousBookSlots(PRODIGIOUS_CARDS, [], {});
  assert.equal(missingSlots.length, PRODIGIOUS_CARDS.length);
  assert.equal(missingSlots[0].status, 'missing');
  assert.equal(missingSlots[0].displayLabel, '???');

  const ownedFirefly = createCardInstance('prod-hsr-firefly', 'lenticular', () => 0.5);
  const readySlots = getProdigiousBookSlots(PRODIGIOUS_CARDS, [ownedFirefly], {});
  assert.equal(readySlots[0].status, 'ready');
  assert.equal(readySlots[0].displayLabel, '???');

  const placedMap = { 'prod-hsr-firefly': ownedFirefly.instanceId };
  const placedSlots = getProdigiousBookSlots(PRODIGIOUS_CARDS, [ownedFirefly], placedMap);
  assert.equal(placedSlots[0].status, 'placed');
  assert.equal(placedSlots[0].displayLabel, 'Firefly');

  // Placing Prodigious cards grants 0 book completion coins
  const rewardEval = evaluateBookCompletionRewards(BOOK_SERIES, [ownedFirefly], placedMap, []);
  assert.deepEqual(rewardEval.newlyClaimedKeys, []);
  assert.equal(rewardEval.totalCoins, 0);
});

test('isOptimalPlaced, series optimal count, and isCategoryAllOptimal track favorite finishes accurately', () => {
  const xb2 = BOOK_SERIES.find((s) => s.id === 'xenoblade-2');
  assert.ok(xb2);
  const torna = xb2.categories.find((c) => c.id === 'xb2-torna');
  assert.ok(torna);

  const malosOptimal = createCardInstance('xb-malos', CARD_MAP['xb-malos'].defaultFinishId, () => 0.1);
  const jinNonOptimal = createCardInstance('xb-jin', 'matte', () => 0.2);

  const partialSlots = {
    'xb-malos': malosOptimal.instanceId,
    'xb-jin': jinNonOptimal.instanceId,
  };
  const partialViews = torna.cardIds.map((id) =>
    getBookSlotView(CARD_MAP[id], [malosOptimal, jinNonOptimal], partialSlots)
  );
  assert.equal(partialViews[0].isOptimalPlaced, true);
  assert.equal(partialViews[1].isOptimalPlaced, false);
  assert.equal(isCategoryAllOptimal(partialViews), false);
  assert.equal(getBookSeriesSummary(xb2, [malosOptimal, jinNonOptimal], partialSlots).optimal, 1);

  const jinOptimal = createCardInstance('xb-jin', CARD_MAP['xb-jin'].defaultFinishId, () => 0.3);
  const allOptimalSlots = {
    'xb-malos': malosOptimal.instanceId,
    'xb-jin': jinOptimal.instanceId,
  };
  const optimalViews = torna.cardIds.map((id) =>
    getBookSlotView(CARD_MAP[id], [malosOptimal, jinOptimal], allOptimalSlots)
  );
  assert.equal(isCategoryAllOptimal(optimalViews), true);
  assert.equal(getBookSeriesSummary(xb2, [malosOptimal, jinOptimal], allOptimalSlots).optimal, 2);
});

test('Pokémon series contains 169 official cards across 11 subcategories, including classic everyday Pokémon, proper credits, and rewards', () => {
  const pokemon = BOOK_SERIES.find((s) => s.id === 'pokemon');
  assert.ok(pokemon);
  assert.deepEqual(
    pokemon.categories.map((c) => c.id),
    [
      'pk-costumed-pikachu',
      'pk-featured',
      'pk-legends',
      'pk-eeveelutions',
      'pk-151-classics',
      'pk-modern-aces',
      'pk-kanto-everyday',
      'pk-retro-classics',
      'pk-johto-hoenn',
      'pk-trainer-gallery',
      'pk-modern-neighbors',
    ]
  );

  const allPkIds = pokemon.categories.flatMap((c) => c.cardIds);
  assert.equal(allPkIds.length, 169);
  assert.equal(POKEMON_CARDS.length, 169);
  assert.equal(new Set(allPkIds).size, 169);

  for (const requiredName of [
    'Clodsire',
    'Charizard',
    'Nidoqueen',
    'Groudon',
    'Kyogre',
    'Rayquaza',
    'Espeon',
    'Umbreon',
    'Tyranitar',
    'Mareanie',
    'Pikachu',
    'Psyduck',
    'Bidoof',
    'Gyarados',
    'Tinkaton',
    'Primarina',
  ]) {
    assert.ok(
      POKEMON_CARDS.some((c) => c.title.includes(requiredName)),
      `Expected Pokémon catalog to include ${requiredName}`
    );
  }

  for (const cat of pokemon.categories) {
    for (const id of cat.cardIds) {
      const card = CARD_MAP[id];
      assert.ok(card, `missing Pokémon card ${id}`);
      assert.equal(card.series, 'Pokémon');
      assert.equal(card.bookSeries, 'pokemon');
      assert.equal(card.bookCategory, cat.title);
      assert.ok(card.imageUrl?.startsWith('https://'), `${id} must use https artwork URL`);
      assert.ok(card.artists[0]?.profileUrl?.startsWith('https://'), `${id} must credit illustrator`);
      if (card.visualOnly) {
        assert.match(
          card.lore,
          /no tienen ningún papel en este juego/i,
          `${id} official scan must clarify printed stats play no role in this game`
        );
      }
    }
  }

  const owned = allPkIds.map((id, idx) =>
    createCardInstance(id, CARD_MAP[id].defaultFinishId, () => 0.02 + (idx % 10) * 0.05)
  );
  const fullSlots: Record<string, string> = {};
  owned.forEach((inst) => {
    fullSlots[inst.cardId] = inst.instanceId;
  });

  const pkEval = evaluateBookCompletionRewards([pokemon], owned, fullSlots, []);
  assert.deepEqual(pkEval.newlyClaimedKeys, [
    'cat:pk-costumed-pikachu',
    'cat:pk-featured',
    'cat:pk-legends',
    'cat:pk-eeveelutions',
    'cat:pk-151-classics',
    'cat:pk-modern-aces',
    'cat:pk-kanto-everyday',
    'cat:pk-retro-classics',
    'cat:pk-johto-hoenn',
    'cat:pk-trainer-gallery',
    'cat:pk-modern-neighbors',
    'series:pokemon',
  ]);
  assert.equal(
    pkEval.totalCoins,
    BOOK_CATEGORY_REWARDS['pk-costumed-pikachu'] +
      BOOK_CATEGORY_REWARDS['pk-featured'] +
      BOOK_CATEGORY_REWARDS['pk-legends'] +
      BOOK_CATEGORY_REWARDS['pk-eeveelutions'] +
      BOOK_CATEGORY_REWARDS['pk-151-classics'] +
      BOOK_CATEGORY_REWARDS['pk-modern-aces'] +
      BOOK_CATEGORY_REWARDS['pk-kanto-everyday'] +
      BOOK_CATEGORY_REWARDS['pk-retro-classics'] +
      BOOK_CATEGORY_REWARDS['pk-johto-hoenn'] +
      BOOK_CATEGORY_REWARDS['pk-trainer-gallery'] +
      BOOK_CATEGORY_REWARDS['pk-modern-neighbors'] +
      BOOK_SERIES_REWARDS.pokemon
  );
});

test('Warframe series configures 3 categories (18 cards), strict Base + Prime pairing, and rewards', () => {
  const warframe = BOOK_SERIES.find((s) => s.id === 'warframe');
  assert.ok(warframe);
  assert.equal(warframe.categories.length, 3);

  const allWfIds: string[] = [];
  const standaloneWfIds = new Set(['wf-uriel', 'wf-excalibur-umbra', 'wf-jade', 'wf-stalker', 'wf-jade-stalker']);
  for (const cat of warframe.categories) {
    const pairedIds = cat.cardIds.filter((id) => !standaloneWfIds.has(id));
    assert.equal(pairedIds.length % 2, 0);
    for (let i = 0; i < pairedIds.length; i += 2) {
      const baseId = pairedIds[i];
      const primeId = pairedIds[i + 1];
      assert.equal(primeId, `${baseId}-prime`, `${baseId} must sit directly beside ${baseId}-prime`);
      assert.equal(CARD_MAP[primeId]?.title, `${CARD_MAP[baseId]?.title} Prime`);
    }
    allWfIds.push(...cat.cardIds);
  }
  assert.equal(allWfIds.length, 25);
  assert.ok(allWfIds.includes('wf-excalibur-umbra'));
  assert.ok(allWfIds.includes('wf-jade'));
  assert.ok(allWfIds.includes('wf-stalker'));
  assert.ok(allWfIds.includes('wf-jade-stalker'));
  assert.equal(
    CARD_MAP['wf-excalibur-umbra']?.imageUrl,
    'https://i.pinimg.com/1200x/27/8b/d9/278bd992ec9024ea5d54be2a565541c4.jpg'
  );
  assert.ok(allWfIds.includes('wf-volt'));
  assert.ok(allWfIds.includes('wf-volt-prime'));
  assert.ok(allWfIds.includes('wf-uriel'));
  assert.equal(CARD_MAP['wf-uriel']?.defaultFinishId, 'starlight');
  assert.equal(CARD_MAP['wf-uriel']?.customShaderTheme, 'nihility-fire');
  for (const wfId of allWfIds) {
    const img = CARD_MAP[wfId]?.imageUrl ?? '';
    assert.ok(!img.includes('safebooru'), `${wfId} must not use Safebooru`);
  }

  const owned = allWfIds.map((id, idx) =>
    createCardInstance(id, CARD_MAP[id].defaultFinishId, () => 0.03 + idx * 0.02)
  );
  const fullSlots: Record<string, string> = {};
  owned.forEach((inst) => {
    fullSlots[inst.cardId] = inst.instanceId;
  });

  const wfEval = evaluateBookCompletionRewards([warframe], owned, fullSlots, []);
  assert.deepEqual(wfEval.newlyClaimedKeys, [
    'cat:wf-fundacionales',
    'cat:wf-arsenal-orokin',
    'cat:wf-vanguardia-prime',
    'series:warframe',
  ]);
  assert.equal(
    wfEval.totalCoins,
    BOOK_CATEGORY_REWARDS['wf-fundacionales'] +
      BOOK_CATEGORY_REWARDS['wf-arsenal-orokin'] +
      BOOK_CATEGORY_REWARDS['wf-vanguardia-prime'] +
      BOOK_SERIES_REWARDS.warframe
  );

  const siriusOrion = CARD_MAP['prod-wf-sirius-orion'];
  assert.ok(siriusOrion);
  assert.equal(siriusOrion.isProdigious, true);
  assert.equal(siriusOrion.defaultFinishId, 'lenticular');
  assert.ok(siriusOrion.lenticularPhaseUrls?.left && siriusOrion.imageUrl && siriusOrion.lenticularPhaseUrls?.right);
  assert.ok(!siriusOrion.imageUrl.includes('safebooru'));
  assert.ok(!siriusOrion.lenticularPhaseUrls.left.includes('safebooru'));
  assert.ok(!siriusOrion.lenticularPhaseUrls.right.includes('safebooru'));

  const lotusProd = CARD_MAP['prod-wf-lotus'];
  assert.ok(lotusProd);
  assert.equal(lotusProd.isProdigious, true);
  assert.equal(lotusProd.defaultFinishId, 'lenticular');
  assert.ok(lotusProd.lenticularPhaseUrls?.left && lotusProd.imageUrl && lotusProd.lenticularPhaseUrls?.right);
  assert.notEqual(lotusProd.lenticularPhaseUrls.left, lotusProd.imageUrl);
  assert.notEqual(lotusProd.lenticularPhaseUrls.right, lotusProd.imageUrl);
  assert.notEqual(lotusProd.lenticularPhaseUrls.left, lotusProd.lenticularPhaseUrls.right);
  assert.ok(!lotusProd.imageUrl.includes('safebooru'));
  assert.equal(CARD_MAP['prod-wf-chroma'], undefined);
});

test('Lenticular finish counts as optimal (or higher) in book slots, optimal totals, and golden sheets', () => {
  const xb2 = BOOK_SERIES.find((s) => s.id === 'xenoblade-2');
  assert.ok(xb2);
  const torna = xb2.categories.find((c) => c.id === 'xb2-torna');
  assert.ok(torna);

  const malosLenticular = createCardInstance('xb-malos', 'lenticular', () => 0.11);
  const jinOptimal = createCardInstance('xb-jin', CARD_MAP['xb-jin'].defaultFinishId, () => 0.22);

  const slots = {
    'xb-malos': malosLenticular.instanceId,
    'xb-jin': jinOptimal.instanceId,
  };
  const views = torna.cardIds.map((id) =>
    getBookSlotView(CARD_MAP[id], [malosLenticular, jinOptimal], slots)
  );
  assert.equal(views[0].isOptimalPlaced, true);
  assert.equal(views[1].isOptimalPlaced, true);
  assert.equal(isCategoryAllOptimal(views), true);
  assert.equal(getBookSeriesSummary(xb2, [malosLenticular, jinOptimal], slots).optimal, 2);
});




