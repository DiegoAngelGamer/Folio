import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCollectionStats,
  createCardInstance,
  evaluateNewAchievements,
  getDailyRewardStatus,
  getDuplicateGroups,
  getUnclaimedAchievements,
  isSpecialLenticularCandidate,
  pickCardForFinish,
  PIRATE_TOKEN_IMAGE_URL,
  rollPack,
  rollPackOutcome,
  SECRET_DDLC_CARD_ID,
} from './gameLogic';
import { ACHIEVEMENTS, ALL_COLLECTIBLE_CARDS, CARD_MAP } from '../data/catalog';
import { FINISHES, FINISH_MAP, PACKS } from '../data/finishes';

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

test('rollPack("ddlc") returns 5 cards with guaranteed minimum rarity order 9 and includes DDLC cards', () => {
  const cards = rollPack('ddlc', () => 0.25);
  assert.equal(cards.length, 5);
  for (let i = 1; i < cards.length; i++) {
    assert.ok(FINISH_MAP[cards[i].finishId].order >= FINISH_MAP[cards[i - 1].finishId].order);
  }
  const topCard = cards[cards.length - 1];
  assert.ok(FINISH_MAP[topCard.finishId].order >= 9);
  assert.ok(cards.some((c) => c.cardId.startsWith('ddlc-')));
});

test('only ddlc-sx4-monika has lenticular as favorite rarity and lenticular drops exclude common cards', () => {
  const lenticularFavorites = ALL_COLLECTIBLE_CARDS.filter((c) => c.defaultFinishId === 'lenticular');
  assert.deepEqual(
    lenticularFavorites.map((c) => c.id),
    ['ddlc-sx4-monika']
  );

  for (let i = 0; i < 60; i++) {
    const rng = () => ((i * 17) % 100) / 100;
    const picked = pickCardForFinish('lenticular', 'standard', rng);
    assert.equal(isSpecialLenticularCandidate(picked), true);
    assert.notEqual(picked.series, 'Archivo Base');
  }
});

test('achievement coin rewards remain moderate after rebalance', () => {
  for (const ach of ACHIEVEMENTS) {
    assert.ok(ach.rewardCoins > 0 && ach.rewardCoins <= 240, `${ach.id} reward too high: ${ach.rewardCoins}`);
  }
});

test('rollPack("ace-attorney") returns 5 cards with guaranteed minimum rarity order 9 and includes Ace Attorney cards', () => {
  const cards = rollPack('ace-attorney', () => 0.25);
  assert.equal(cards.length, 5);
  for (let i = 1; i < cards.length; i++) {
    assert.ok(FINISH_MAP[cards[i].finishId].order >= FINISH_MAP[cards[i - 1].finishId].order);
  }
  const topCard = cards[cards.length - 1];
  assert.ok(FINISH_MAP[topCard.finishId].order >= 9);
  assert.ok(cards.some((c) => c.cardId.startsWith('aa-')));
});

test('expanded stats and achievements track DDLC, Ace Attorney, favorite finishes, mythics, daily streak, and unclaimed state', () => {
  const ddlcCards = [
    createCardInstance('ddlc-club', 'metallic-foil'),
    createCardInstance('ddlc-monika', 'holo'),
    createCardInstance('ddlc-yuri', 'cosmos-holo'),
    createCardInstance('ddlc-natsuki', 'spot-uv'),
    createCardInstance('ddlc-sayori', 'refractor'),
  ];
  const aaCards = [
    createCardInstance('aa-phoenix', 'holo'),
    createCardInstance('aa-edgeworth', 'starlight'),
    createCardInstance('aa-ryunosuke', 'die-cut'),
    createCardInstance('aa-barok', 'ghost-rare'),
    createCardInstance('aa-maya', 'spot-uv'),
    createCardInstance('aa-mia', 'metallic-foil'),
  ];
  const allCards = [...ddlcCards, ...aaCards];
  const stats = computeCollectionStats(allCards);

  assert.equal(stats.ddlcCount, 5);
  assert.equal(stats.aceAttorneyCount, 6);
  assert.equal(stats.favoriteFinishes, 11);
  assert.equal(stats.mythicCount, 3);

  const baseState = {
    coins: 200,
    packsOpened: 1,
    tradesCompleted: 0,
    duplicatesSold: 0,
    dailyStreak: 3,
    lastDailyClaim: '2026-12-11',
    cards: allCards,
    albumSlots: {},
    showcaseSlots: [],
    unlockedAchievements: [] as string[],
    claimedAchievements: [] as string[],
    claimedBookRewards: [],
    inspectedWildcard: false,
  };

  const unlocked = evaluateNewAchievements(baseState);
  assert.ok(unlocked.includes('ach-ddlc-5'));
  assert.ok(unlocked.includes('ach-aa-6'));
  assert.ok(unlocked.includes('ach-favorite-5'));
  assert.ok(unlocked.includes('ach-mythic-3'));
  assert.ok(unlocked.includes('ach-streak-3'));

  const withUnlocked = { ...baseState, unlockedAchievements: unlocked };
  const unclaimedBefore = getUnclaimedAchievements(withUnlocked);
  assert.ok(unclaimedBefore.includes('ach-ddlc-5'));
  assert.ok(unclaimedBefore.includes('ach-aa-6'));

  const afterClaim = { ...withUnlocked, claimedAchievements: ['ach-ddlc-5'] };
  const unclaimedAfter = getUnclaimedAchievements(afterClaim);
  assert.equal(unclaimedAfter.includes('ach-ddlc-5'), false);
  assert.ok(unclaimedAfter.includes('ach-aa-6'));
});

test('rollPackOutcome drops secret Sahur card exclusively in ddlc packs when secretRoll triggers', () => {
  const ddlcOutcome = rollPackOutcome('ddlc', {
    rng: () => 0.4,
    secretRoll: 0.01,
    tokenRoll: 0.99,
  });
  assert.equal(ddlcOutcome.tokenDrop, null);
  assert.equal(ddlcOutcome.cards.length, 5);
  assert.ok(ddlcOutcome.cards.some((c) => c.cardId === SECRET_DDLC_CARD_ID));

  for (const packId of ['standard', 'collector', 'aegis', 'ace-attorney', 'hsr', 'ado', 'umamusume'] as const) {
    const otherOutcome = rollPackOutcome(packId, {
      rng: () => 0.4,
      secretRoll: 0.001,
      tokenRoll: 0.99,
    });
    assert.equal(
      otherOutcome.cards.some((c) => c.cardId === SECRET_DDLC_CARD_ID),
      false,
      `${packId} must never drop secret DDLC card`
    );
  }
});

test('rollPackOutcome replaces one non-guaranteed slot with Pirate Shop Access [ T O K E N ] and refunds pack cost', () => {
  const collectorPack = PACKS.find((p) => p.id === 'collector')!;
  const outcome = rollPackOutcome('collector', {
    rng: () => 0.5,
    secretRoll: 0.99,
    tokenRoll: 0.01,
  });

  assert.ok(outcome.tokenDrop);
  assert.equal(outcome.tokenDrop.name, 'Pirate Shop Access [ T O K E N ]');
  assert.equal(outcome.tokenDrop.refundCoins, collectorPack.cost);
  assert.equal(outcome.tokenDrop.imageUrl, PIRATE_TOKEN_IMAGE_URL);
  assert.equal(outcome.cards.length, collectorPack.cardCount - 1);
  assert.equal(outcome.stackItems.length, collectorPack.cardCount);
  assert.equal(outcome.stackItems.filter((item) => item.kind === 'token').length, 1);

  const lastItem = outcome.stackItems[outcome.stackItems.length - 1];
  assert.equal(lastItem.kind, 'card');
  if (lastItem.kind === 'card') {
    assert.ok(FINISH_MAP[lastItem.card.finishId].order >= collectorPack.guaranteedMinOrder);
  }
});

test('new achievements Larper Man, Triple B-Baka!, SIX SEVEN, Whole House Mad, and EL TOKEEEN unlock properly', () => {
  const manyCards = Array.from({ length: 67 }, (_, i) =>
    createCardInstance(i < 4 ? 'xb-pyra' : 'gen-monolito', 'matte', () => 0.01 + ((i % 90) / 100))
  );
  manyCards.push(createCardInstance(SECRET_DDLC_CARD_ID, 'starlight', () => 0.5));

  const unlocked = evaluateNewAchievements({
    coins: 500,
    packsOpened: 2,
    tradesCompleted: 0,
    duplicatesSold: 0,
    dailyStreak: 1,
    lastDailyClaim: '2026-12-11',
    cards: manyCards,
    albumSlots: {},
    showcaseSlots: [],
    unlockedAchievements: [],
    claimedAchievements: [],
    claimedBookRewards: [],
    inspectedWildcard: true,
    tokensFound: 1,
    wildcardFinishesTested: ['matte', 'holo', 'refractor', 'etched', 'starlight'],
  });

  assert.ok(unlocked.includes('ach-larper-man'));
  assert.ok(unlocked.includes('ach-triple-baka'));
  assert.ok(unlocked.includes('ach-six-seven'));
  assert.ok(unlocked.includes('ach-whole-house-mad'));
  assert.ok(unlocked.includes('ach-el-tokeeen'));
});

test('Archivo Base drops with substantially higher probability than any franchise series across packs', () => {
  let seed = 1337;
  const detRng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (const packType of ['standard', 'collector', 'aegis', 'ddlc', 'ace-attorney', 'hsr', 'ado', 'umamusume'] as const) {
    const counts: Record<string, number> = {
      'Archivo Base': 0,
      Xenoblade: 0,
      DDLC: 0,
      'Ace Attorney': 0,
      'Honkai: Star Rail': 0,
      Ado: 0,
      Umamusume: 0,
    };
    const totalPacks = 400;
    for (let i = 0; i < totalPacks; i++) {
      const cards = rollPack(packType, detRng);
      for (const c of cards) {
        const series = CARD_MAP[c.cardId]?.series;
        if (series && series in counts) {
          counts[series] += 1;
        }
      }
    }
    assert.ok(
      counts['Archivo Base'] > counts.Xenoblade &&
        counts['Archivo Base'] > counts.DDLC &&
        counts['Archivo Base'] > counts['Ace Attorney'] &&
        counts['Archivo Base'] > counts['Honkai: Star Rail'] &&
        counts['Archivo Base'] > counts.Ado &&
        counts['Archivo Base'] > counts.Umamusume,
      `Expected Archivo Base to outnumber every franchise series in ${packType}, got ${JSON.stringify(counts)}`
    );
  }
});

test('rollPack("hsr") returns 5 cards with guaranteed minimum order 9, drops Honkai: Star Rail cards, and tracks ach-hsr-5', () => {
  const cards = rollPack('hsr', () => 0.2);
  assert.equal(cards.length, 5);
  for (let i = 1; i < cards.length; i++) {
    assert.ok(FINISH_MAP[cards[i].finishId].order >= FINISH_MAP[cards[i - 1].finishId].order);
  }
  assert.ok(FINISH_MAP[cards[4].finishId].order >= 9);
  assert.ok(cards.some((c) => c.cardId.startsWith('hsr-')));

  const hsrTeam = [
    createCardInstance('hsr-firefly', 'thermochromic'),
    createCardInstance('hsr-kafka', 'holo'),
    createCardInstance('hsr-acheron', 'cosmos-holo'),
    createCardInstance('hsr-phainon', 'starlight'),
    createCardInstance('hsr-aventurine', 'refractor'),
  ];
  const stats = computeCollectionStats(hsrTeam);
  assert.equal(stats.hsrCount, 5);

  const unlocked = evaluateNewAchievements({
    coins: 200,
    packsOpened: 1,
    tradesCompleted: 0,
    duplicatesSold: 0,
    dailyStreak: 1,
    lastDailyClaim: '2026-12-12',
    cards: hsrTeam,
    albumSlots: {},
    showcaseSlots: [],
    unlockedAchievements: [],
    claimedAchievements: [],
    claimedBookRewards: [],
    inspectedWildcard: false,
  });
  assert.ok(unlocked.includes('ach-hsr-5'));

  assert.equal(CARD_MAP['hsr-acheron']?.customShaderTheme, 'void-violet');
  assert.equal(CARD_MAP['hsr-acheron-nihilidad']?.customShaderTheme, 'nihility-crimson');
  assert.equal(CARD_MAP['hsr-azuriel-acheron-e']?.bookCategory, 'Arte de azuriel');
  assert.equal(CARD_MAP['hsr-azuriel-acheron-nihilidad-e']?.customShaderTheme, 'nihility-crimson');
});

test('rollPack("ado") returns 5 cards with guaranteed order 9+ and tracks Ado & new curious special achievements', () => {
  const cards = rollPack('ado', () => 0.2);
  assert.equal(cards.length, 5);
  for (let i = 1; i < cards.length; i++) {
    assert.ok(FINISH_MAP[cards[i].finishId].order >= FINISH_MAP[cards[i - 1].finishId].order);
  }
  assert.ok(FINISH_MAP[cards[4].finishId].order >= 9);
  assert.ok(cards.some((c) => c.cardId.startsWith('ado-')));

  const adoShowcase = [
    createCardInstance('ado-grito-cobalto', 'cracked-ice'),
    createCardInstance('ado-jaula-foco', 'holo'),
    createCardInstance('ado-concierto-estelar', 'starlight'),
    createCardInstance('ado-patient-a', 'ghost-rare'),
    createCardInstance('xb-pyra', 'holo'),
    createCardInstance('ddlc-monika', 'holo'),
    createCardInstance('aa-phoenix', 'holo'),
    createCardInstance('hsr-firefly', 'thermochromic'),
  ];
  const manyExtras = Array.from({ length: 92 }, (_, i) =>
    createCardInstance('gen-monolito', 'matte', () => 0.01 + ((i % 90) / 100))
  );

  const stats = computeCollectionStats([...adoShowcase, ...manyExtras]);
  assert.equal(stats.adoCount, 4);
  assert.equal(stats.hasPatientA, true);
  assert.equal(stats.fiveFranchiseCount, 5);
  assert.equal(stats.totalCopies, 100);

  const unlocked = evaluateNewAchievements({
    coins: 300,
    packsOpened: 2,
    tradesCompleted: 0,
    duplicatesSold: 0,
    dailyStreak: 1,
    lastDailyClaim: '2026-12-12',
    cards: [...adoShowcase, ...manyExtras],
    albumSlots: {},
    showcaseSlots: [],
    unlockedAchievements: [],
    claimedAchievements: [],
    claimedBookRewards: [],
    inspectedWildcard: true,
    deepInspectUsed: true,
    wildcardFinishesTested: FINISHES.slice(0, 15).map((f) => f.id),
  });

  assert.ok(unlocked.includes('ach-ado-4'));
  assert.ok(unlocked.includes('ach-dr-house'));
  assert.ok(unlocked.includes('ach-pixel-peeker'));
  assert.ok(unlocked.includes('ach-crossover-ilegal'));
  assert.ok(unlocked.includes('ach-let-him-cook'));
  assert.ok(unlocked.includes('ach-no-touching-grass'));
});

test('rollPack("umamusume") returns 5 cards with guaranteed order 9+ and tracks Umamusume & hexa-crossover achievements', () => {
  const cards = rollPack('umamusume', () => 0.2);
  assert.equal(cards.length, 5);
  for (let i = 1; i < cards.length; i++) {
    assert.ok(FINISH_MAP[cards[i].finishId].order >= FINISH_MAP[cards[i - 1].finishId].order);
  }
  assert.ok(FINISH_MAP[cards[4].finishId].order >= 9);
  assert.ok(cards.some((c) => c.cardId.startsWith('uma-')));

  const allUmaIds = ALL_COLLECTIBLE_CARDS.filter((c) => c.series === 'Umamusume').map((c) => c.id);
  assert.equal(allUmaIds.length, 38);

  const umaCards = allUmaIds.map((id, idx) =>
    createCardInstance(id, CARD_MAP[id].defaultFinishId, () => 0.03 + (idx % 10) * 0.05)
  );
  const crossDeck = [
    ...umaCards,
    createCardInstance('xb-pyra', 'holo'),
    createCardInstance('ddlc-monika', 'holo'),
    createCardInstance('aa-phoenix', 'holo'),
    createCardInstance('hsr-firefly', 'thermochromic'),
    createCardInstance('ado-grito-cobalto', 'cracked-ice'),
  ];

  const stats = computeCollectionStats(crossDeck);
  assert.equal(stats.umamusumeCount, 38);
  assert.equal(stats.hasUmaSpeedLegend, true);
  assert.equal(stats.sixFranchiseCount, 6);

  const unlocked = evaluateNewAchievements({
    coins: 400,
    packsOpened: 3,
    tradesCompleted: 0,
    duplicatesSold: 0,
    dailyStreak: 1,
    lastDailyClaim: '2026-12-12',
    cards: crossDeck,
    albumSlots: {},
    showcaseSlots: [],
    unlockedAchievements: [],
    claimedAchievements: [],
    claimedBookRewards: [],
    inspectedWildcard: false,
  });

  assert.ok(unlocked.includes('ach-uma-5'));
  assert.ok(unlocked.includes('ach-uma-all'));
  assert.ok(unlocked.includes('ach-uma-bakushin'));
  assert.ok(unlocked.includes('ach-hexa-crossover'));
});
