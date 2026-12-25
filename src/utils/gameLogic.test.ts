import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHRISTMAS_TOKEN_BASE_CHANCE,
  CHRISTMAS_TOKEN_BOOST_MULTIPLIER,
  CHRISTMAS_TOKEN_IMAGE_URL,
  computeCollectionStats,
  computeGoldenEventTokenExtension,
  createCardInstance,
  createInitialCollectorState,
  DAGLATRO_UNLOCK_BALATRO_PACK_COUNT,
  evaluateMilestoneProdigiousCards,
  evaluateNewAchievements,
  filterDuplicateGroupsByScope,
  formatGoldenCountdown,
  getAchievementCategory,
  getAchievementProgress,
  getBalatroPacksOpenedCount,
  getBaseArchiveDuplicateSummary,
  getChristmasTokenBoostInfo,
  getChristmasTokenDropChance,
  getDailyRewardStatus,
  getDuplicateGroups,
  GOLDEN_EVENT_DURATION_MS,
  GOLDEN_EVENT_EXTENSION_MS,
  GOLDEN_EVENT_MAX_EXTENSIONS,
  GOLDEN_EVENT_PACK_COST,
  GOLDEN_EVENT_TOKEN_INTERVAL,
  SANTA_EVENT_PACK_COST,
  getMarketBulkSellSummary,
  getNextGoldenEventTokenTarget,
  getUnclaimedAchievements,
  getUnlockedAchievementCount,
  getUnlockedBalatroJokerIds,
  getUnlockedHonkaiCardIds,
  getUnlockedUmamusumeCardIds,
  incrementPacksOpenedByType,
  isBalatroContentUnlocked,
  isChristmasDay,
  isChristmasEventActive,
  isDaglatroUnlocked,
  isEventPack,
  isMultiPackUnlocked,
  isSeriesPack,
  isSpecialLenticularCandidate,
  MULTI_PACK_COOLDOWN_MS,
  MULTI_PACK_COUNT,
  MULTI_PACK_TOKEN_CHANCE_MULTIPLIER,
  MULTI_PACK_UNLOCK_THRESHOLD,
  NORMAL_PACK_COOLDOWN_MS,
  pickCardForFinish,
  PIRATE_TOKEN_BASE_CHANCE,
  PIRATE_TOKEN_IMAGE_URL,
  RAPID_NAV_WINDOW_MS,
  recordPirateTokenFound,
  recordRapidNavVisit,
  rollMultiPackOutcomes,
  rollPack,
  isSecretPablerichiCode,
  isSecretPaolitaCode,
  PABLERICHI_GIFT_CARD_ID,
  PAOLITA_GIFT_CARD_ID,
  rollPackOutcome,
  SANTA_GIFT_FINISH_POOL,
  SECRET_DDLC_CARD_ID,
  shouldTriggerGoldenEvent,
  toggleMarketLockKey,
  type RapidNavVisitEntry,
} from './gameLogic';
import { normalizeCollectorState } from '../services/storageService';
import { shouldAutoOpenSectionHelp } from './alertLogic';
import { ACHIEVEMENTS, ALL_COLLECTIBLE_CARDS, BOOK_SERIES, CARD_MAP, PRIVATE_GIFT_CARDS, PRODIGIOUS_CARDS } from '../data/catalog';
import {
  ALL_FINISHES,
  ALL_PACKS,
  FINISHES,
  FINISH_MAP,
  LIMITED_FINISHES,
  PACKS,
  PRIVATE_EXCLUSIVE_FINISHES,
  SECRET_FINISHES,
} from '../data/finishes';
import {
  MATEMATICAS_BASE_CARDS,
  MATEMATICAS_BOOK_SERIES,
  MATEMATICAS_CARDS,
  MATEMATICAS_SCIENTIST_CARDS,
  MATEMATICAS_UNIVERSAL_IDS,
} from '../data/matematicasCatalog';
import { VTUBERS_BOOK_SERIES, VTUBERS_CARD_IDS, VTUBERS_CARDS } from '../data/vtubersCatalog';
import { JIGOKURAKU_BOOK_SERIES, JIGOKURAKU_CARDS } from '../data/jigokurakuCatalog';
import { getMathSymbolVectorScene, isMathVectorMotif } from './mathVectorSymbols';
import { evaluateBookCompletionRewards } from './bookLogic';
import {
  createLenticularAltState,
  sampleCosineIridescence,
  stepLenticularAltState,
  THEME_SHADER_INDEX,
} from './shaderMath';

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

test('only ddlc-sx4-monika, sacred math polymaths, and prodigious cards have lenticular as favorite rarity and lenticular drops isolate prodigious counterparts', () => {
  const lenticularFavorites = ALL_COLLECTIBLE_CARDS.filter((c) => c.defaultFinishId === 'lenticular');
  assert.deepEqual(
    lenticularFavorites.map((c) => c.id),
    [
      'ddlc-sx4-monika',
      'math-euler',
      'math-gauss',
      'math-hilbert',
      'prod-hsr-firefly',
      'prod-hsr-silver-wolf',
      'prod-22-de-marzo',
      'prod-frontier-2029',
      'prod-gigamonolito-basado',
      'prod-wf-sirius-orion',
      'prod-wf-lotus',
      'prod-panzaleon',
      'prod-jm2',
      'prod-juan-bosco',
      'prod-uma-eishin-flash',
      'prod-neuro-evil-concert',
      'prod-ubw-clash',
      'prod-ado-vivarium',
    ]
  );

  assert.equal(isSpecialLenticularCandidate(CARD_MAP['hsr-firefly']), false);
  assert.equal(isSpecialLenticularCandidate(CARD_MAP['hsr-silver-wolf']), false);
  assert.equal(isSpecialLenticularCandidate(CARD_MAP['gen-monolito']), false);
  assert.equal(isSpecialLenticularCandidate(CARD_MAP['wf-jade']), false);
  assert.equal(isSpecialLenticularCandidate(CARD_MAP['wf-stalker']), false);
  assert.equal(isSpecialLenticularCandidate(CARD_MAP['wf-jade-stalker']), false);
  assert.equal(isSpecialLenticularCandidate(CARD_MAP['wf-excalibur-prime']), false);
  assert.equal(isSpecialLenticularCandidate(CARD_MAP['wf-volt-prime']), false);
  assert.equal(isSpecialLenticularCandidate(CARD_MAP['uma-eishin-flash']), false);
  assert.equal(isSpecialLenticularCandidate(CARD_MAP['uma-eishin-flash-zirkus']), false);
  assert.equal(isSpecialLenticularCandidate(CARD_MAP['wf-excalibur']), true);
  assert.equal(isSpecialLenticularCandidate(CARD_MAP['wf-uriel']), true);
  assert.equal(isSpecialLenticularCandidate(CARD_MAP['prod-hsr-firefly']), true);
  assert.equal(isSpecialLenticularCandidate(CARD_MAP['prod-hsr-silver-wolf']), true);
  assert.equal(isSpecialLenticularCandidate(CARD_MAP['prod-gigamonolito-basado']), true);
  assert.equal(isSpecialLenticularCandidate(CARD_MAP['prod-wf-sirius-orion']), true);
  assert.equal(isSpecialLenticularCandidate(CARD_MAP['prod-wf-lotus']), true);
  assert.equal(isSpecialLenticularCandidate(CARD_MAP['prod-panzaleon']), true);
  assert.equal(isSpecialLenticularCandidate(CARD_MAP['prod-jm2']), true);
  assert.equal(isSpecialLenticularCandidate(CARD_MAP['prod-juan-bosco']), true);
  assert.equal(isSpecialLenticularCandidate(CARD_MAP['prod-uma-eishin-flash']), false);
  assert.equal(isSpecialLenticularCandidate(CARD_MAP['prod-22-de-marzo']), false);
  assert.equal(isSpecialLenticularCandidate(CARD_MAP['prod-frontier-2029']), false);

  for (let i = 0; i < 60; i++) {
    const rng = () => ((i * 17) % 100) / 100;
    const picked = pickCardForFinish('lenticular', 'standard', rng);
    assert.equal(isSpecialLenticularCandidate(picked), true);
    assert.notEqual(picked.series, 'Archivo Base');
    assert.notEqual(picked.id, 'hsr-firefly');
    assert.notEqual(picked.id, 'hsr-silver-wolf');
    assert.notEqual(picked.id, 'gen-monolito');
    assert.notEqual(picked.id, 'wf-jade');
    assert.notEqual(picked.id, 'wf-stalker');
    assert.notEqual(picked.id, 'wf-jade-stalker');
    assert.notEqual(picked.id, 'wf-excalibur-prime');
    assert.notEqual(picked.id, 'wf-volt-prime');
    assert.notEqual(picked.id, 'prod-22-de-marzo');
    assert.notEqual(picked.id, 'prod-frontier-2029');
  }
});

test('Prodigious cards drop exclusively in lenticular finish while normal counterparts never drop as lenticular', () => {
  let seed = 90210;
  const detRng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const seenNonLenticularIds = new Set<string>();
  const nonLenticularFinishes = ['matte', 'holo', 'cosmos-holo', 'starlight', 'thermochromic'] as const;
  for (const finishId of nonLenticularFinishes) {
    for (const packType of ['standard', 'collector', 'hsr'] as const) {
      for (let i = 0; i < 120; i++) {
        const picked = pickCardForFinish(finishId, packType, detRng);
        seenNonLenticularIds.add(picked.id);
        assert.equal(Boolean(picked.isProdigious), false, `${picked.id} must not drop with finish ${finishId}`);
      }
    }
  }
  assert.equal(seenNonLenticularIds.has('prod-hsr-firefly'), false);
  assert.equal(seenNonLenticularIds.has('prod-hsr-silver-wolf'), false);
  assert.equal(seenNonLenticularIds.has('prod-22-de-marzo'), false);
  assert.equal(seenNonLenticularIds.has('prod-frontier-2029'), false);

  let foundProdigiousFirefly = false;
  let foundProdigiousSilverWolf = false;
  for (const packType of ['standard', 'collector', 'hsr'] as const) {
    for (let i = 0; i < 400; i++) {
      const picked = pickCardForFinish('lenticular', packType, detRng);
      assert.notEqual(picked.id, 'hsr-firefly');
      assert.notEqual(picked.id, 'hsr-silver-wolf');
      assert.notEqual(picked.id, 'prod-22-de-marzo');
      assert.notEqual(picked.id, 'prod-frontier-2029');
      if (picked.id === 'prod-hsr-firefly') {
        foundProdigiousFirefly = true;
      }
      if (picked.id === 'prod-hsr-silver-wolf') {
        foundProdigiousSilverWolf = true;
      }
    }
  }
  assert.equal(foundProdigiousFirefly, true);
  assert.equal(foundProdigiousSilverWolf, true);
});

test('Frontier 2029 auto-unlocks once at 50 unlocked achievements without requiring card fusion', () => {
  const baseState = createInitialCollectorState();
  const sampleIds = ACHIEVEMENTS.filter(
    (a) => a.id !== 'ach-let-him-cook' && a.id !== 'ach-no-cap-21'
  ).map((a) => a.id);
  const state49 = {
    ...baseState,
    unlockedAchievements: sampleIds.slice(0, 49),
  };
  assert.equal(getUnlockedAchievementCount(state49) >= 49, true);
  const eval49 = evaluateMilestoneProdigiousCards(state49);
  assert.deepEqual(eval49.grantedCardIds, []);
  assert.deepEqual(eval49.mintedInstances, []);

  const state50 = {
    ...baseState,
    unlockedAchievements: sampleIds.slice(0, 50),
  };
  assert.equal(getUnlockedAchievementCount(state50), 50);
  const eval50 = evaluateMilestoneProdigiousCards(state50, () => 0.42);
  assert.deepEqual(eval50.grantedCardIds, ['prod-frontier-2029']);
  assert.equal(eval50.mintedInstances.length, 1);
  assert.equal(eval50.mintedInstances[0].cardId, 'prod-frontier-2029');
  assert.equal(eval50.mintedInstances[0].finishId, 'lenticular');

  // Calling again after recording grantedMilestoneCards does not mint duplicates
  const stateAfterGrant = {
    ...state50,
    cards: [...state50.cards, ...eval50.mintedInstances],
    grantedMilestoneCards: eval50.grantedCardIds,
  };
  const evalAgain = evaluateMilestoneProdigiousCards(stateAfterGrant);
  assert.deepEqual(evalAgain.grantedCardIds, []);
  assert.deepEqual(evalAgain.mintedInstances, []);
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
    tokenRoll: 0.001,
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

  for (const packType of ['standard', 'collector', 'aegis', 'ddlc', 'ace-attorney', 'hsr', 'ado', 'umamusume', 'warframe'] as const) {
    const countsBySeries: Record<string, number> = {
      'Archivo Base': 0,
      Xenoblade: 0,
      DDLC: 0,
      'Ace Attorney': 0,
      'Honkai: Star Rail': 0,
      Ado: 0,
      Umamusume: 0,
      BioShock: 0,
      Warframe: 0,
    };
    const totalPacks = 400;
    for (let i = 0; i < totalPacks; i++) {
      const cards = rollPack(packType, detRng);
      for (const c of cards) {
        const series = CARD_MAP[c.cardId]?.series;
        if (series && series in countsBySeries) {
          countsBySeries[series] += 1;
        }
      }
    }
    assert.ok(
      countsBySeries['Archivo Base'] > countsBySeries.Xenoblade &&
        countsBySeries['Archivo Base'] > countsBySeries.DDLC &&
        countsBySeries['Archivo Base'] > countsBySeries['Ace Attorney'] &&
        countsBySeries['Archivo Base'] > countsBySeries['Honkai: Star Rail'] &&
        countsBySeries['Archivo Base'] > countsBySeries.Ado &&
        countsBySeries['Archivo Base'] > countsBySeries.Umamusume &&
        countsBySeries['Archivo Base'] > countsBySeries.BioShock &&
        countsBySeries['Archivo Base'] > countsBySeries.Warframe,
      `Expected Archivo Base to outnumber every franchise series in ${packType}, got ${JSON.stringify(countsBySeries)}`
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

test('BioShock 1 has no custom pack, drops inside existing packs, and tracks BioShock & hepta-crossover achievements', () => {
  assert.equal(PACKS.some((p) => (p.id as string) === 'bioshock'), false);

  let seed = 2007;
  const detRng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let droppedBioshock = 0;
  for (let i = 0; i < 80; i++) {
    const cards = rollPack('collector', detRng);
    droppedBioshock += cards.filter((c) => CARD_MAP[c.cardId]?.series === 'BioShock').length;
  }
  assert.ok(droppedBioshock > 0, 'Expected BioShock 1 cards to drop inside existing collector packs');

  const allBsIds = ALL_COLLECTIBLE_CARDS.filter((c) => c.series === 'BioShock').map((c) => c.id);
  assert.equal(allBsIds.length, 10);

  const bsCards = allBsIds.map((id, idx) =>
    createCardInstance(id, CARD_MAP[id].defaultFinishId, () => 0.04 + idx * 0.05)
  );
  const crossDeck = [
    ...bsCards,
    createCardInstance('xb-pyra', 'holo'),
    createCardInstance('ddlc-monika', 'holo'),
    createCardInstance('aa-phoenix', 'holo'),
    createCardInstance('hsr-firefly', 'thermochromic'),
    createCardInstance('ado-grito-cobalto', 'cracked-ice'),
    createCardInstance('uma-special-week', 'holo'),
  ];

  const stats = computeCollectionStats(crossDeck);
  assert.equal(stats.bioshockCount, 10);
  assert.equal(stats.sevenFranchiseCount, 7);

  const unlocked = evaluateNewAchievements({
    coins: 500,
    packsOpened: 5,
    tradesCompleted: 0,
    duplicatesSold: 0,
    dailyStreak: 1,
    lastDailyClaim: '2026-12-13',
    cards: crossDeck,
    albumSlots: {},
    showcaseSlots: [],
    unlockedAchievements: [],
    claimedAchievements: [],
    claimedBookRewards: [],
    inspectedWildcard: false,
  });

  assert.ok(unlocked.includes('ach-bioshock-3'));
  assert.ok(unlocked.includes('ach-bioshock-all'));
  assert.ok(unlocked.includes('ach-hepta-crossover'));
});

test('getBaseArchiveDuplicateSummary isolates Archivo Base duplicates from external series', () => {
  const base1 = createCardInstance('gen-monolito', 'matte', () => 0.1);
  const base2 = createCardInstance('gen-monolito', 'matte', () => 0.2);
  const base3 = createCardInstance('gen-monolito', 'matte', () => 0.3);
  const ext1 = createCardInstance('xb-pyra', 'holo', () => 0.4);
  const ext2 = createCardInstance('xb-pyra', 'holo', () => 0.5);
  const bs1 = createCardInstance('bs1-a1-bouncer', 'etched', () => 0.6);
  const bs2 = createCardInstance('bs1-a1-bouncer', 'etched', () => 0.7);

  const pinned = new Set<string>([base1.instanceId]);
  const allGroups = getDuplicateGroups([base1, base2, base3, ext1, ext2, bs1, bs2], pinned);

  const baseGroups = filterDuplicateGroupsByScope(allGroups, 'base-archive');
  const externalGroups = filterDuplicateGroupsByScope(allGroups, 'external');
  assert.equal(baseGroups.length, 1);
  assert.equal(baseGroups[0].cardId, 'gen-monolito');
  assert.equal(externalGroups.length, 2);

  const baseSummary = getBaseArchiveDuplicateSummary(allGroups);
  assert.equal(baseSummary.count, 2);
  assert.deepEqual(new Set(baseSummary.sellableIds), new Set([base2.instanceId, base3.instanceId]));
  assert.equal(baseSummary.totalCoins, FINISH_MAP.matte.sellValue * 2);

  // Locking a group excludes it from both 'all' and 'base-archive' bulk-sell summaries while keeping it in 'locked' filter
  let lockedKeys = toggleMarketLockKey([], 'gen-monolito::matte');
  assert.deepEqual(lockedKeys, ['gen-monolito::matte']);
  assert.equal(filterDuplicateGroupsByScope(allGroups, 'locked', lockedKeys).length, 1);

  const unlockedBaseSummary = getBaseArchiveDuplicateSummary(allGroups, lockedKeys);
  assert.equal(unlockedBaseSummary.count, 0);
  assert.equal(unlockedBaseSummary.totalCoins, 0);

  const unlockedAllSummary = getMarketBulkSellSummary(allGroups, lockedKeys, 'all');
  assert.equal(unlockedAllSummary.count, 2);
  assert.deepEqual(new Set(unlockedAllSummary.sellableIds), new Set([ext2.instanceId, bs2.instanceId]));
  assert.equal(unlockedAllSummary.totalCoins, FINISH_MAP.holo.sellValue + FINISH_MAP.etched.sellValue);

  lockedKeys = toggleMarketLockKey(lockedKeys, 'gen-monolito::matte');
  assert.deepEqual(lockedKeys, []);
});

test('shouldAutoOpenSectionHelp opens once on album, market, fusion, and expedition only while playing', () => {
  assert.equal(shouldAutoOpenSectionHelp(false, false, 'album', []), false);
  assert.equal(shouldAutoOpenSectionHelp(true, true, 'album', []), false);
  assert.equal(shouldAutoOpenSectionHelp(true, false, 'packs', []), false);
  assert.equal(shouldAutoOpenSectionHelp(true, false, 'collection', []), false);
  assert.equal(shouldAutoOpenSectionHelp(true, false, 'trade', []), false);

  for (const sec of ['album', 'market', 'fusion', 'expedition'] as const) {
    assert.equal(shouldAutoOpenSectionHelp(true, false, sec, []), true);
    assert.equal(shouldAutoOpenSectionHelp(true, false, sec, [sec]), false);
  }
});

test('all ACHIEVEMENTS have unique IDs and new meme achievements unlock accurately', () => {
  const uniqueIds = new Set(ACHIEVEMENTS.map((a) => a.id));
  assert.equal(uniqueIds.size, ACHIEVEMENTS.length);

  const optimalCards = [
    createCardInstance('xb-malos', CARD_MAP['xb-malos'].defaultFinishId, () => 0.11),
    createCardInstance('xb-jin', CARD_MAP['xb-jin'].defaultFinishId, () => 0.12),
    createCardInstance('xb-poppi-alpha', CARD_MAP['xb-poppi-alpha'].defaultFinishId, () => 0.13),
    createCardInstance('xb-poppi-beta', CARD_MAP['xb-poppi-beta'].defaultFinishId, () => 0.14),
    createCardInstance('xb-poppi-gamma', CARD_MAP['xb-poppi-gamma'].defaultFinishId, () => 0.15),
    createCardInstance('prod-hsr-firefly', 'lenticular', () => 0.16),
    ...Array.from({ length: 10 }, (_, i) =>
      createCardInstance('xb-pyra', 'starlight', () => 0.2 + i * 0.03)
    ),
  ];

  const albumSlots: Record<string, string> = {
    'xb-malos': optimalCards[0].instanceId,
    'xb-jin': optimalCards[1].instanceId,
    'xb-poppi-alpha': optimalCards[2].instanceId,
    'xb-poppi-beta': optimalCards[3].instanceId,
    'xb-poppi-gamma': optimalCards[4].instanceId,
  };

  const state = {
    coins: 500,
    packsOpened: 50,
    tradesCompleted: 0,
    duplicatesSold: 40,
    dailyStreak: 1,
    lastDailyClaim: '2026-12-13',
    cards: optimalCards,
    albumSlots,
    showcaseSlots: [],
    unlockedAchievements: [] as string[],
    claimedAchievements: [] as string[],
    claimedBookRewards: [],
    inspectedWildcard: true,
    wildcardFinishesTested: FINISHES.map((f) => f.id),
    inspectorLightFlickered: true,
    forensicModeUsed: true,
    inspectorFlipFidgetUsed: true,
    expeditionsCompleted: 3,
    fusionsCompleted: 1,
    prodigiousFusionsCompleted: 1,
  };

  const unlocked = evaluateNewAchievements(state);
  for (const expectedId of [
    'ach-nosferatu',
    'ach-forensic-lockin',
    'ach-card-flip-fidget',
    'ach-aura-farming',
    'ach-antes-gta6',
    'ach-expedition-33',
    'ach-chicken-jockey',
    'ach-absolute-cinema',
    'ach-crash-out',
    'ach-99-gamblers',
    'ach-ram-crisis',
    'ach-mismos-juegos',
    'ach-no-cap-21',
    'ach-frame-mogging',
  ]) {
    assert.ok(unlocked.includes(expectedId), `Expected ${expectedId} to unlock`);
  }

  // Verify sticky progress if album slots are later cleared after unlocking
  const strippedState = {
    ...state,
    albumSlots: {},
    cards: [],
    unlockedAchievements: ['ach-aura-farming', 'ach-antes-gta6', 'ach-nosferatu'],
  };
  assert.equal(getAchievementProgress(strippedState, 'albumOptimalCount'), 5);
  assert.equal(getAchievementProgress(strippedState, 'albumOptimalCategoryCount'), 1);
  assert.equal(getAchievementProgress(strippedState, 'inspectorLightFlickerCount'), 1);
});

test('Sobre Pokémon exclusively drops Pokémon or Archivo Base cards, and other packs never drop Pokémon', () => {
  let seed = 424242;
  const detRng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  let pokemonSeenInPokemonPack = 0;
  let baseSeenInPokemonPack = 0;
  let normalPokemonSeen = 0;
  let elitePokemonSeen = 0;
  const eliteCategories = new Set([
    'Pikachus Disfrazados',
    'Legendarios e Iconos',
    'Fuerzas Modernas y Megas',
  ]);
  for (let i = 0; i < 400; i++) {
    const rolled = rollPack('pokemon', detRng);
    assert.equal(rolled.length, 5);
    assert.ok(FINISH_MAP[rolled[4].finishId].order >= 9);
    for (const c of rolled) {
      const def = CARD_MAP[c.cardId];
      assert.ok(
        def.series === 'Pokémon' || def.series === 'Archivo Base',
        `Sobre Pokémon must only drop Pokémon or Archivo Base, got ${def.series} (${def.id})`
      );
      if (def.series === 'Pokémon') {
        pokemonSeenInPokemonPack += 1;
        const cOrder = FINISH_MAP[def.defaultFinishId]?.order ?? 1;
        if (cOrder >= 12 || eliteCategories.has(def.bookCategory ?? '')) {
          elitePokemonSeen += 1;
        } else {
          normalPokemonSeen += 1;
        }
      }
      if (def.series === 'Archivo Base') baseSeenInPokemonPack += 1;
    }
  }
  assert.ok(pokemonSeenInPokemonPack > 0);
  assert.ok(baseSeenInPokemonPack > 0);
  assert.ok(
    pokemonSeenInPokemonPack > baseSeenInPokemonPack * 3,
    `Expected Pokémon cards (${pokemonSeenInPokemonPack}) to far outnumber Archivo Base (${baseSeenInPokemonPack}) in Sobre Pokémon`
  );
  assert.ok(
    normalPokemonSeen > elitePokemonSeen * 2,
    `Expected normal/classic Pokémon (${normalPokemonSeen}) to drop much more often than Legendaries/Megas (${elitePokemonSeen})`
  );

  // Even lenticular finish inside Sobre Pokémon only yields Pokémon
  for (let i = 0; i < 30; i++) {
    const lent = pickCardForFinish('lenticular', 'pokemon', detRng);
    assert.equal(lent.series, 'Pokémon');
  }

  // Other packs must NEVER drop Pokémon cards across all finishes including lenticular
  const nonPokemonPacks = ['standard', 'collector', 'aegis', 'ddlc', 'ace-attorney', 'hsr', 'ado', 'umamusume', 'warframe', 'matematicas'] as const;
  for (const packType of nonPokemonPacks) {
    for (let i = 0; i < 60; i++) {
      const rolled = rollPack(packType, detRng);
      for (const c of rolled) {
        assert.notEqual(CARD_MAP[c.cardId]?.series, 'Pokémon', `${packType} dropped Pokémon card ${c.cardId}`);
      }
      const lent = pickCardForFinish('lenticular', packType, detRng);
      assert.notEqual(lent.series, 'Pokémon', `${packType} lenticular dropped Pokémon card ${lent.id}`);
    }
  }
});

test('computeCollectionStats separates Cartas de Pokémon from Cartas únicas and unlocks Pokémon achievements', () => {
  const uniqueSample = [
    createCardInstance('xb-pyra', 'holo', () => 0.1),
    createCardInstance('gen-monolito', 'matte', () => 0.2),
  ];
  const pokemonSample = [
    createCardInstance('pk-pika-mario', 'starlight', () => 0.31),
    createCardInstance('pk-pika-luigi', 'starlight', () => 0.32),
    createCardInstance('pk-pika-scream', 'blacklight-uv', () => 0.33),
    createCardInstance('pk-clodsire-paldea', 'holo', () => 0.34),
    createCardInstance('pk-charizard-151', 'starlight', () => 0.35),
    createCardInstance('pk-nidoqueen-pocket', 'cosmos-holo', () => 0.36),
    createCardInstance('pk-groudon-paradox', 'etched', () => 0.37),
    createCardInstance('pk-kyogre-aqua', 'etched', () => 0.38),
    createCardInstance('pk-rayquaza-v', 'cosmos-holo', () => 0.39),
    createCardInstance('pk-espeon-vmax', 'starlight', () => 0.4),
    createCardInstance('pk-umbreon-vmax', 'starlight', () => 0.41),
    createCardInstance('pk-tyranitar-sleepy', 'holo', () => 0.42),
    createCardInstance('pk-mareanie-silver', 'linen', () => 0.43),
    createCardInstance('pk-pika-vangogh', 'starlight', () => 0.44),
    createCardInstance('pk-pika-poncho-charx', 'etched', () => 0.45),
    createCardInstance('pk-pika-poncho-chary', 'etched', () => 0.46),
    createCardInstance('pk-pika-poncho-ray', 'starlight', () => 0.47),
    createCardInstance('pk-pika-boss', 'blacklight-uv', () => 0.48),
    createCardInstance('pk-mew-bubble', 'starlight', () => 0.49),
    createCardInstance('pk-giratina-v', 'ghost-rare', () => 0.5),
  ];

  const stats = computeCollectionStats([...uniqueSample, ...pokemonSample]);
  assert.equal(stats.uniqueCards, 2);
  assert.equal(stats.pokemonCount, 20);
  assert.equal(stats.totalPokemonCatalogCards, 169);
  assert.equal(stats.pokemonPikachuCount, 8);
  assert.equal(CARD_MAP['pk-primarina-pitch-black']?.series, 'Pokémon');
  assert.equal(CARD_MAP['pk-primarina-eevee-grove']?.series, 'Pokémon');

  const unlocked = evaluateNewAchievements({
    coins: 100,
    packsOpened: 5,
    tradesCompleted: 0,
    duplicatesSold: 0,
    dailyStreak: 1,
    lastDailyClaim: '2026-12-13',
    cards: [...uniqueSample, ...pokemonSample],
    albumSlots: {},
    showcaseSlots: [],
    unlockedAchievements: [],
    claimedAchievements: [],
    claimedBookRewards: [],
    inspectedWildcard: false,
  });

  assert.ok(unlocked.includes('ach-pokemon-5'));
  assert.ok(unlocked.includes('ach-pokemon-20'));
  assert.ok(unlocked.includes('ach-pokemon-pikachu'));
});

test('last card of every Series pack is NEVER from Archivo Base while Base packs remain eligible', () => {
  assert.deepEqual(
    PACKS.slice(0, 4).map((p) => p.id),
    ['standard', 'collector', 'matematicas', 'vtubers']
  );
  assert.equal(isSeriesPack('matematicas'), false);
  assert.equal(isSeriesPack('vtubers'), false);
  const basePacks = PACKS.filter((p) => !isSeriesPack(p.id)).map((p) => p.id);
  assert.deepEqual(basePacks, ['standard', 'collector', 'matematicas', 'vtubers']);

  const seriesPacks = PACKS.filter((p) => isSeriesPack(p.id)).map((p) => p.id);
  assert.deepEqual(
    seriesPacks,
    ['aegis', 'ddlc', 'ace-attorney', 'hsr', 'ado', 'umamusume', 'warframe', 'fate-ubw', 'jigokuraku', 'pokemon', 'balatro']
  );

  let seed = 777123;
  const detRng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (const packId of seriesPacks) {
    for (let i = 0; i < 300; i++) {
      const cards = rollPack(packId, detRng);
      const lastCard = cards[cards.length - 1];
      const def = CARD_MAP[lastCard.cardId];
      assert.ok(def, `Missing card def for ${lastCard.cardId}`);
      assert.notEqual(
        def.series,
        'Archivo Base',
        `Last card of Series pack ${packId} must never be Archivo Base (got ${def.id})`
      );
      if (packId === 'pokemon') {
        assert.equal(def.series, 'Pokémon');
      }
      if (packId === 'balatro') {
        assert.equal(def.series, 'Balatro');
      }

      const outcome = rollPackOutcome(packId, { rng: detRng, tokenRoll: 0.001 });
      const lastOutcomeCard = outcome.cards[outcome.cards.length - 1];
      assert.notEqual(
        CARD_MAP[lastOutcomeCard.cardId]?.series,
        'Archivo Base',
        `Last card of Series pack ${packId} with token drop must never be Archivo Base`
      );
    }
  }

  let standardLastBaseCount = 0;
  for (let i = 0; i < 150; i++) {
    const cards = rollPack('standard', detRng);
    if (CARD_MAP[cards[cards.length - 1].cardId]?.series === 'Archivo Base') {
      standardLastBaseCount += 1;
    }
  }
  assert.ok(standardLastBaseCount > 0, 'Base packs should still allow Archivo Base in final slot');
});

test('isDaglatroUnlocked requires Balatro content unlocked AND at least 1 Balatro pack opened', () => {
  const initial = createInitialCollectorState();
  assert.equal(DAGLATRO_UNLOCK_BALATRO_PACK_COUNT, 1);
  assert.equal(isBalatroContentUnlocked(initial), false);
  assert.equal(getBalatroPacksOpenedCount(initial), 0);
  assert.equal(isDaglatroUnlocked(initial), false);

  // Balatro unlocked by Jimbo, but 0 Balatro packs opened -> still locked
  const afterJimboOnly = {
    ...initial,
    balatroUnlocked: true,
    packsOpenedByType: { standard: 20, balatro: 0 },
  };
  assert.equal(isBalatroContentUnlocked(afterJimboOnly), true);
  assert.equal(getBalatroPacksOpenedCount(afterJimboOnly), 0);
  assert.equal(isDaglatroUnlocked(afterJimboOnly), false);

  // Even if Balatro pack count were 1 without Balatro content unlocked -> still locked
  const missingContentFlag = {
    ...initial,
    balatroUnlocked: false,
    packsOpenedByType: { balatro: 1 },
  };
  assert.equal(isBalatroContentUnlocked(missingContentFlag), false);
  assert.equal(isDaglatroUnlocked(missingContentFlag), false);

  // Both Balatro unlocked AND >= 1 Balatro pack opened -> unlocked
  const unlockedState = {
    ...initial,
    balatroUnlocked: true,
    packsOpenedByType: { standard: 20, balatro: 1 },
  };
  assert.equal(getBalatroPacksOpenedCount(unlockedState), 1);
  assert.equal(isDaglatroUnlocked(unlockedState), true);
});

test('getUnlockedBalatroJokerIds unions valid Balatro IDs from unlockedBalatroJokerIds and owned cards while ignoring non-Balatro IDs', () => {
  const j1 = createCardInstance('bal-001-joker', 'metallic-foil', () => 0.2);
  const j1Dup = createCardInstance('bal-001-joker', 'holo', () => 0.3);
  const nonBalatro = createCardInstance('xb-pyra', 'holo', () => 0.4);

  const ids = getUnlockedBalatroJokerIds({
    unlockedBalatroJokerIds: ['bal-006-jolly-joker', 'xb-pyra', 'invalid-id', 'bal-006-jolly-joker'],
    cards: [j1, j1Dup, nonBalatro],
  });

  assert.deepEqual(ids, ['bal-001-joker', 'bal-006-jolly-joker']);
});

test('getUnlockedUmamusumeCardIds returns sorted unique Umamusume card IDs from unlocked Folio cards', () => {
  const u1 = createCardInstance('uma-eishin-flash', 'cosmos-holo', () => 0.2);
  const u1Dup = createCardInstance('uma-eishin-flash', 'etched', () => 0.3);
  const u2 = createCardInstance('uma-eishin-flash-zirkus', 'starlight', () => 0.4);
  const balatro = createCardInstance('bal-001-joker', 'holo', () => 0.5);
  const pokemon = createCardInstance('xb-pyra', 'holo', () => 0.6);

  const ids = getUnlockedUmamusumeCardIds({
    cards: [u2, u1, u1Dup, balatro, pokemon],
  });

  assert.deepEqual(ids, ['uma-eishin-flash', 'uma-eishin-flash-zirkus']);
});

test('rollPack("warframe") drops Warframe cards, final card is never Archivo Base, and Warframe achievements unlock', () => {
  assert.ok(PACKS.some((p) => p.id === 'warframe'));

  let seed = 1998;
  const detRng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let droppedWf = 0;
  for (let i = 0; i < 40; i++) {
    const cards = rollPack('warframe', detRng);
    assert.equal(cards.length, 5);
    assert.ok(FINISH_MAP[cards[4].finishId].order >= 9);
    assert.notEqual(CARD_MAP[cards[4].cardId]?.series, 'Archivo Base');
    droppedWf += cards.filter((c) => CARD_MAP[c.cardId]?.series === 'Warframe').length;
  }
  assert.ok(droppedWf > 0, 'Expected Sobre Warframe to drop Warframe cards');

  const allWfIds = ALL_COLLECTIBLE_CARDS.filter((c) => c.series === 'Warframe').map((c) => c.id);
  assert.equal(allWfIds.length, 25);

  const wfDeck = allWfIds.map((id, idx) =>
    createCardInstance(id, CARD_MAP[id].defaultFinishId, () => 0.04 + idx * 0.03)
  );
  const stats = computeCollectionStats(wfDeck);
  assert.equal(stats.warframeCount, 25);

  const unlocked = evaluateNewAchievements({
    coins: 500,
    packsOpened: 10,
    tradesCompleted: 0,
    duplicatesSold: 0,
    dailyStreak: 1,
    lastDailyClaim: '2026-12-15',
    cards: wfDeck,
    albumSlots: {},
    showcaseSlots: [],
    unlockedAchievements: [],
    claimedAchievements: [],
    claimedBookRewards: [],
    inspectedWildcard: false,
  });

  assert.ok(unlocked.includes('ach-wf-6'));
  assert.ok(unlocked.includes('ach-wf-all'));
});

test('DAGlatro achievements include serious and playful milestones (including Full House Mad) and stay locked/hidden until DAGlatro unlocks', () => {
  const dagAchs = ACHIEVEMENTS.filter((a) => a.id.startsWith('ach-daglatro-'));
  assert.ok(dagAchs.length >= 20, `Expected >=20 DAGlatro achievements, got ${dagAchs.length}`);

  const fullHouseMad = dagAchs.find((a) => a.id === 'ach-daglatro-full-house-mad');
  assert.ok(fullHouseMad);
  assert.equal(fullHouseMad.title, 'Full House Mad');
  assert.equal(fullHouseMad.metric, 'daglatroFullHouseMadWins');

  const initial = createInitialCollectorState();
  assert.equal(isDaglatroUnlocked(initial), false);
  for (const ach of dagAchs) {
    assert.equal(getAchievementProgress(initial, ach.metric), 0);
  }

  const progressed = {
    ...initial,
    daglatroStats: {
      ...initial.daglatroStats!,
      runsWon: 3,
      folioWins: 1,
      highestAnte: 10,
      bestHandScore: 1_200_000,
      bossesDefeated: 12,
      planetsUsed: 15,
      tarotsUsed: 20,
      glassBroken: 5,
      blindsSkipped: 10,
      maxMoney: 100,
      wheelNopes: 3,
      royalFlushPlayed: 1,
      secretHandsPlayed: 1,
      fiveOfAKindPlayed: 1,
      flushHousePlayed: 1,
      flushFivePlayed: 1,
      noDiscardBossWins: 1,
      thinDeckWins: 1,
      crossoverJokerWins: 1,
      fullHouseMadWins: 1,
      highCardWins: 1,
      flushWins: 1,
      pairWins: 1,
      smileyFaceAcquired: 1,
      smileyFaceWins: 1,
      brokeWins: 1,
      maxJokersHeld: 6,
    },
  };
  const unlocked = evaluateNewAchievements(progressed);
  for (const ach of dagAchs) {
    assert.ok(unlocked.includes(ach.id), `Expected ${ach.id} to unlock when stats meet targets`);
  }
  assert.ok(unlocked.includes('ach-daglatro-five-of-a-kind'));
  assert.ok(unlocked.includes('ach-daglatro-flush-house'));
  assert.ok(unlocked.includes('ach-daglatro-flush-five'));
  assert.ok(unlocked.includes('ach-daglatro-all-secret-hands'));
});

test('Pirate Token Golden Event triggers every 5 tokens, forces 100% Oro Macizo drops at 100-coin pack cost, and keeps Oro Macizo secret until owned', () => {
  assert.equal(GOLDEN_EVENT_DURATION_MS, 180_000);
  assert.equal(GOLDEN_EVENT_PACK_COST, 100);
  assert.equal(GOLDEN_EVENT_TOKEN_INTERVAL, 5);

  // Trigger cadence: fires only when crossing multiples of 5 (5, 10, 15...)
  assert.equal(shouldTriggerGoldenEvent(0, 1), false);
  assert.equal(shouldTriggerGoldenEvent(3, 1), false);
  assert.equal(shouldTriggerGoldenEvent(4, 1), true);
  assert.equal(shouldTriggerGoldenEvent(5, 1), false);
  assert.equal(shouldTriggerGoldenEvent(8, 1), false);
  assert.equal(shouldTriggerGoldenEvent(9, 1), true);
  assert.equal(shouldTriggerGoldenEvent(14, 1), true);
  assert.equal(shouldTriggerGoldenEvent(4, 0), false);

  // Countdown formatting
  assert.equal(formatGoldenCountdown(180_000), '03:00');
  assert.equal(formatGoldenCountdown(61_000), '01:01');
  assert.equal(formatGoldenCountdown(0), '00:00');

  // Normal packs NEVER drop Oro Macizo
  let seed = 424242;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 60; i++) {
    const normalCards = rollPack('collector', rng);
    assert.equal(
      normalCards.some((c) => c.finishId === 'oro-macizo'),
      false,
      'Oro Macizo must never drop from normal pack pulls'
    );
  }

  // During the Golden Event, 100% of pulled cards receive oro-macizo and token refunds use 100 coins
  const eventOutcome = rollPackOutcome('collector', {
    rng,
    tokenRoll: 0.001,
    forceFinishId: 'oro-macizo',
    packCostOverride: GOLDEN_EVENT_PACK_COST,
  });
  assert.ok(eventOutcome.cards.length > 0);
  for (const c of eventOutcome.cards) {
    assert.equal(c.finishId, 'oro-macizo');
  }
  assert.equal(eventOutcome.tokenDrop?.refundCoins, GOLDEN_EVENT_PACK_COST);

  // Conditional finish count hides Oro Macizo from collection totals until at least one copy is owned
  const baseCard = createCardInstance('gen-monolito', 'holo', () => 0.1);
  const statsBefore = computeCollectionStats([baseCard]);
  assert.equal(statsBefore.totalFinishes, FINISHES.length);
  assert.equal(statsBefore.totalFinishes, 21);

  const goldCard = createCardInstance('gen-monolito', 'oro-macizo', () => 0.2);
  const statsAfter = computeCollectionStats([baseCard, goldCard]);
  assert.equal(statsAfter.totalFinishes, 22);
  assert.equal(statsAfter.uniqueFinishes, 2);
});

test('Pre-update saves that already met token requirements (>= 5 tokens without Oro Macizo) trigger Golden Rush on the very next token and every 5 thereafter', () => {
  // Fresh state starts with target = 5 and triggers at 5, 10, 15...
  let fresh = createInitialCollectorState();
  assert.equal(fresh.goldenEventNextTokens, 5);
  for (let i = 0; i < 4; i++) {
    const prevT: number = fresh.tokensFound ?? 0;
    const prevTarget: number | undefined = fresh.goldenEventNextTokens;
    fresh = recordPirateTokenFound(fresh);
    assert.equal(shouldTriggerGoldenEvent(prevT, 1, prevTarget), false);
    assert.equal(fresh.goldenEventNextTokens, 5);
  }
  const fifthTarget: number | undefined = fresh.goldenEventNextTokens;
  fresh = recordPirateTokenFound(fresh);
  assert.equal(fresh.tokensFound, 5);
  assert.equal(shouldTriggerGoldenEvent(4, 1, fifthTarget), true);
  assert.equal(fresh.goldenEventNextTokens, 10);

  // Pre-update veteran with 6 tokens and NO Oro Macizo cards yet (goldenEventNextTokens undefined)
  const veteran6 = normalizeCollectorState({
    tokensFound: 6,
    cards: [createCardInstance('gen-monolito', 'holo', () => 0.1)],
  });
  assert.equal(veteran6.goldenEventNextTokens, 7);
  assert.equal(shouldTriggerGoldenEvent(6, 1, veteran6.goldenEventNextTokens), true);

  // Pulling the 7th token triggers the event and schedules the next trigger 5 tokens later (12)
  const afterVeteranTrigger = recordPirateTokenFound(veteran6);
  assert.equal(afterVeteranTrigger.tokensFound, 7);
  assert.equal(afterVeteranTrigger.goldenEventNextTokens, 12);
  assert.equal(shouldTriggerGoldenEvent(7, 1, afterVeteranTrigger.goldenEventNextTokens), false);

  // Pre-update veteran with 5 tokens also triggers on the very next token (6), then 11
  const veteran5 = normalizeCollectorState({
    tokensFound: 5,
    cards: [createCardInstance('gen-monolito', 'holo', () => 0.1)],
  });
  assert.equal(veteran5.goldenEventNextTokens, 6);
  assert.equal(shouldTriggerGoldenEvent(5, 1, veteran5.goldenEventNextTokens), true);
  assert.equal(recordPirateTokenFound(veteran5).goldenEventNextTokens, 11);

  // Pre-update save with 4 tokens keeps target at 5
  const veteran4 = normalizeCollectorState({
    tokensFound: 4,
    cards: [createCardInstance('gen-monolito', 'holo', () => 0.1)],
  });
  assert.equal(veteran4.goldenEventNextTokens, 5);

  // Save that ALREADY earned Oro Macizo at 6 tokens resumes standard 5-token schedule (10)
  const alreadyGold6 = normalizeCollectorState({
    tokensFound: 6,
    cards: [createCardInstance('gen-monolito', 'oro-macizo', () => 0.2)],
  });
  assert.equal(alreadyGold6.goldenEventNextTokens, 10);
  assert.equal(
    getNextGoldenEventTokenTarget(6, { hasGoldenFinishCard: true }),
    10
  );

  // Extending Golden Rush during an active event adds +30s up to max 3 times
  assert.equal(GOLDEN_EVENT_EXTENSION_MS, 30_000);
  assert.equal(GOLDEN_EVENT_MAX_EXTENSIONS, 3);

  const nowMs = 1_000_000;
  const inactiveExt = computeGoldenEventTokenExtension({
    endsAt: null,
    extensionsUsed: 0,
    nowMs,
  });
  assert.equal(inactiveExt.extended, false);
  assert.equal(inactiveExt.capReached, false);

  const expiredExt = computeGoldenEventTokenExtension({
    endsAt: nowMs - 1,
    extensionsUsed: 0,
    nowMs,
  });
  assert.equal(expiredExt.extended, false);
  assert.equal(expiredExt.capReached, false);

  let activeEndsAt = nowMs + GOLDEN_EVENT_DURATION_MS;
  let extUsed = 0;
  for (let i = 1; i <= 3; i++) {
    const step = computeGoldenEventTokenExtension({
      endsAt: activeEndsAt,
      extensionsUsed: extUsed,
      nowMs,
    });
    assert.equal(step.extended, true);
    assert.equal(step.addedMs, 30_000);
    assert.equal(step.nextExtensionsUsed, i);
    assert.equal(step.nextEndsAt, activeEndsAt + 30_000);
    assert.equal(step.capReached, false);
    activeEndsAt = step.nextEndsAt;
    extUsed = step.nextExtensionsUsed;
  }

  // 4th token during the same Golden Rush does NOT extend beyond 3x cap
  const capped = computeGoldenEventTokenExtension({
    endsAt: activeEndsAt,
    extensionsUsed: extUsed,
    nowMs,
  });
  assert.equal(capped.extended, false);
  assert.equal(capped.addedMs, 0);
  assert.equal(capped.nextEndsAt, activeEndsAt);
  assert.equal(capped.nextExtensionsUsed, 3);
  assert.equal(capped.capReached, true);
});

test('Matemáticas series catalog, vectorized base symbols, Wikimedia portraits, and sacred lenticulars meet spec', () => {
  assert.equal(MATEMATICAS_BASE_CARDS.length, 38);
  assert.equal(MATEMATICAS_SCIENTIST_CARDS.length, 22);
  assert.equal(MATEMATICAS_CARDS.length, 60);

  // Requested base symbols exist and are strictly pure vector (no raster imageUrl, pure path/shape primitives)
  for (const reqBaseId of [
    'math-epsilon',
    'math-partial',
    'math-forall',
    'math-exists',
    'math-infinity',
    'math-aleph0',
    'math-lim',
    'math-sigma',
  ]) {
    const def = CARD_MAP[reqBaseId];
    assert.ok(def, `Missing requested Matemáticas base card ${reqBaseId}`);
    assert.equal(def.series, 'Matemáticas');
    assert.equal(def.isMathBaseSymbol, true);
    assert.equal(def.imageUrl, undefined);
    assert.ok(isMathVectorMotif(def.svgMotif), `${reqBaseId} must use a math-sym-* vector motif`);
    const scene = getMathSymbolVectorScene(def.svgMotif!, 0);
    assert.ok(scene.length > 0, `Expected non-empty vector primitives for ${reqBaseId}`);
  }

  for (const base of MATEMATICAS_BASE_CARDS) {
    assert.equal(base.series, 'Matemáticas');
    assert.equal(base.isMathBaseSymbol, true);
    assert.equal(base.imageUrl, undefined);
    assert.ok(isMathVectorMotif(base.svgMotif));
    assert.ok(getMathSymbolVectorScene(base.svgMotif!, 0).length >= 3);
  }

  // Scientists have verified HTTPS Wikimedia portraits + detailed contribution lore
  for (const reqSciId of [
    'math-galois-person',
    'math-cauchy',
    'math-riemann',
    'math-abel',
    'math-noether',
    'math-laplace-person',
    'math-fourier-person',
    'math-kovalevskaya',
    'math-euler',
    'math-gauss',
    'math-hilbert',
  ]) {
    const def = CARD_MAP[reqSciId];
    assert.ok(def, `Missing mathematician card ${reqSciId}`);
    assert.equal(def.series, 'Matemáticas');
    assert.notEqual(def.isMathBaseSymbol, true);
    assert.ok(def.imageUrl?.startsWith('https://upload.wikimedia.org/'), `${reqSciId} should use Wikimedia portrait`);
    assert.ok(def.lore && def.lore.length >= 60, `${reqSciId} lore should describe mathematical contributions`);
  }

  assert.equal(CARD_MAP['math-laplace']?.isMathBaseSymbol, true);
  assert.equal(CARD_MAP['math-fourier']?.isMathBaseSymbol, true);

  // Sacred polymaths (Euler, Gauss, Hilbert) sit outside branch categories in Panteón Universal as standard lenticular (NEVER Prodigious)
  assert.deepEqual(MATEMATICAS_UNIVERSAL_IDS, ['math-euler', 'math-gauss', 'math-hilbert']);
  for (const id of MATEMATICAS_UNIVERSAL_IDS) {
    const def = CARD_MAP[id];
    assert.equal(def.defaultFinishId, 'lenticular');
    assert.notEqual(def.isProdigious, true);
  }
  const universalCategory = MATEMATICAS_BOOK_SERIES.categories.find((c) => c.id === 'math-universales');
  assert.ok(universalCategory);
  assert.deepEqual(universalCategory.cardIds, MATEMATICAS_UNIVERSAL_IDS);
  assert.equal(MATEMATICAS_BOOK_SERIES.categories.length, 5);

  // Zero duplicate IDs/setNumbers across ALL_COLLECTIBLE_CARDS and zero duplicate cardIds in BOOK_SERIES
  assert.equal(
    new Set(ALL_COLLECTIBLE_CARDS.map((c) => c.id)).size,
    ALL_COLLECTIBLE_CARDS.length,
    'Every collectible card ID must be strictly unique'
  );
  assert.equal(
    new Set(ALL_COLLECTIBLE_CARDS.map((c) => c.setNumber)).size,
    ALL_COLLECTIBLE_CARDS.length,
    'Every collectible card setNumber must be strictly unique'
  );
  for (const series of BOOK_SERIES) {
    const seenInSeries = new Set<string>();
    for (const cat of series.categories) {
      for (const cardId of cat.cardIds) {
        assert.equal(
          seenInSeries.has(cardId),
          false,
          `Duplicate cardId "${cardId}" in book series "${series.id}" category "${cat.id}"`
        );
        seenInSeries.add(cardId);
      }
    }
  }
});

test('Matemáticas cards and base symbols drop ONLY in Sobre Matemáticas and never leak to other packs', () => {
  assert.ok(PACKS.some((p) => p.id === 'matematicas'));

  let seed = 31415926;
  const detRng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  let baseSymbolsSeen = 0;
  let scientistsSeen = 0;
  let eulerGaussHilbertLenticulars = 0;
  let panzaleonLenticulars = 0;

  for (let i = 0; i < 160; i++) {
    const cards = rollPack('matematicas', detRng);
    assert.equal(cards.length, 5);
    for (let idx = 0; idx < cards.length; idx++) {
      const def = CARD_MAP[cards[idx].cardId];
      assert.ok(def);
      const isMathProdigious = def.isProdigious && def.prodigiousSourceCardIds?.some((id) => id.startsWith('math-'));
      assert.ok(def.series === 'Matemáticas' || isMathProdigious);
      assert.ok(def.bookSeries === 'matematicas' || isMathProdigious);
      if (isMathProdigious) {
        assert.equal(cards[idx].finishId, 'lenticular');
      }
      if (idx === cards.length - 1) {
        assert.notEqual(def.isMathBaseSymbol, true, 'Final slot of Sobre Matemáticas must be a mathematician');
      }
      if (def.isMathBaseSymbol) baseSymbolsSeen += 1;
      else scientistsSeen += 1;
    }

    const lent = pickCardForFinish('lenticular', 'matematicas', detRng);
    const isLentMathProdigious = lent.isProdigious && lent.prodigiousSourceCardIds?.some((id) => id.startsWith('math-'));
    assert.ok(lent.series === 'Matemáticas' || isLentMathProdigious);
    assert.notEqual(lent.isMathBaseSymbol, true);
    if (MATEMATICAS_UNIVERSAL_IDS.includes(lent.id)) {
      eulerGaussHilbertLenticulars += 1;
    }
    if (lent.id === 'prod-panzaleon' || lent.id === 'prod-jm2' || lent.id === 'prod-juan-bosco') {
      panzaleonLenticulars += 1;
    }
  }

  assert.ok(baseSymbolsSeen > 0, 'Sobre Matemáticas must drop Archivo Base vector symbols');
  assert.ok(scientistsSeen > 0, 'Sobre Matemáticas must drop mathematician portraits');
  assert.ok(eulerGaussHilbertLenticulars > 0, 'Sobre Matemáticas lenticulars must include Euler/Gauss/Hilbert');
  assert.ok(panzaleonLenticulars > 0, 'Sobre Matemáticas lenticulars must include math prodigious cards (Panzaleón / JM2 / Juan Bosco)');

  const panzaleonDef = CARD_MAP['prod-panzaleon'];
  assert.ok(panzaleonDef);
  assert.equal(panzaleonDef.setNumber, 'PRD-08');
  assert.equal(panzaleonDef.title, 'Fernando León-Saavedra');
  assert.equal(panzaleonDef.defaultFinishId, 'lenticular');
  assert.equal(
    panzaleonDef.imageUrl,
    'https://produccioncientifica.uca.es/img/uploaded/FC940523DF160D4E871E6C5D8B5DE217.jpg'
  );
  assert.ok(panzaleonDef.lore.includes('Alias: Panzaleón'));
  assert.ok(
    panzaleonDef.quote?.text.includes(
      '**is the limit when this limit exists, of the probability, of the probability...**'
    )
  );
  assert.equal(panzaleonDef.quote?.attribution, 'Panzaleón, Workshop OTHA Spring-2023');

  const otherPacks = PACKS.filter((p) => p.id !== 'matematicas').map((p) => p.id);
  for (const packType of otherPacks) {
    for (let i = 0; i < 45; i++) {
      const rolled = rollPack(packType, detRng);
      for (const c of rolled) {
        const def = CARD_MAP[c.cardId];
        assert.notEqual(def?.series, 'Matemáticas', `${packType} leaked Matemáticas card ${c.cardId}`);
        assert.notEqual(def?.id, 'prod-panzaleon', `${packType} leaked prod-panzaleon`);
        assert.notEqual(def?.id, 'prod-juan-bosco', `${packType} leaked prod-juan-bosco`);
        assert.notEqual(def?.isMathBaseSymbol, true, `${packType} leaked math base symbol ${c.cardId}`);
      }
      const lent = pickCardForFinish('lenticular', packType, detRng);
      assert.notEqual(lent.series, 'Matemáticas', `${packType} lenticular leaked Matemáticas card ${lent.id}`);
      assert.notEqual(lent.id, 'prod-panzaleon', `${packType} lenticular leaked prod-panzaleon`);
      assert.notEqual(lent.id, 'prod-juan-bosco', `${packType} lenticular leaked prod-juan-bosco`);
    }
  }
});

test('computeCollectionStats, Matemáticas achievements, and Matemáticas book completion rewards work accurately', () => {
  const sample = MATEMATICAS_CARDS.slice(0, 30).map((c, i) =>
    createCardInstance(c.id, 'holo', () => 0.1 + i * 0.01)
  );
  const stats = computeCollectionStats(sample);
  assert.equal(stats.matematicasCount, 30);

  const unlocked30 = evaluateNewAchievements({
    coins: 100,
    packsOpened: 6,
    tradesCompleted: 0,
    duplicatesSold: 0,
    dailyStreak: 1,
    lastDailyClaim: '2026-12-17',
    cards: sample,
    albumSlots: {},
    showcaseSlots: [],
    unlockedAchievements: [],
    claimedAchievements: [],
    claimedBookRewards: [],
    inspectedWildcard: false,
  });
  assert.ok(unlocked30.includes('ach-math-10'));
  assert.ok(unlocked30.includes('ach-math-30'));
  assert.equal(unlocked30.includes('ach-math-all'), false);

  const fullSample = MATEMATICAS_CARDS.map((c, idx) =>
    createCardInstance(c.id, c.defaultFinishId, () => ((idx + 1) % 97) / 100)
  );
  const fullAlbumSlots = Object.fromEntries(
    fullSample.map((inst) => [inst.cardId, inst.instanceId])
  );
  const rewards = evaluateBookCompletionRewards(
    [MATEMATICAS_BOOK_SERIES],
    fullSample,
    fullAlbumSlots,
    []
  );
  assert.ok(rewards.newlyClaimedKeys.includes('series:matematicas'));
  assert.ok(rewards.newlyClaimedKeys.includes('cat:math-universales'));
  assert.equal(
    rewards.totalCoins,
    380 + 380 + 360 + 380 + 600 + 1400
  );
});

test('Collection Book series and subcategory descriptions remain general without explicit character/card spoilers', () => {
  const forbiddenSpoilerPatterns = [
    /\bEuler\b/i,
    /\bGauss\b/i,
    /\bHilbert\b/i,
    /\bGalois\b/i,
    /\bPyra\b/i,
    /\bMythra\b/i,
    /\bPneuma\b/i,
    /\bMonika\b/i,
    /\bSayori\b/i,
    /\bFirefly\b/i,
    /\bAcheron\b/i,
    /\bBlueprint\b/i,
    /\bBrainstorm\b/i,
    /\bBaron\b/i,
    /\bCanio\b/i,
    /\bTriboulet\b/i,
    /\bYorick\b/i,
    /\bChicot\b/i,
    /\bPerkeo\b/i,
    /\bCharizard\b/i,
    /\bUmbreon\b/i,
    /\bClodsire\b/i,
    /\bPikachu\b/i,
    /\bBig Daddy\b/i,
    /\bLittle Sister\b/i,
    /\bSander Cohen\b/i,
    /\bPatient A\b/i,
    /\bExcalibur\b/i,
    /\bSaryn\b/i,
    /\bSpecial Week\b/i,
    /\bKitasan\b/i,
  ];

  for (const series of BOOK_SERIES) {
    assert.ok(series.subtitle.trim().length > 0, `Missing subtitle for series ${series.id}`);
    for (const pat of forbiddenSpoilerPatterns) {
      assert.equal(
        pat.test(series.subtitle),
        false,
        `Series ${series.id} subtitle leaked spoiler ${pat}: ${series.subtitle}`
      );
    }
    for (const cat of series.categories) {
      assert.ok(cat.subtitle.trim().length > 0, `Missing subtitle for category ${cat.id}`);
      for (const pat of forbiddenSpoilerPatterns) {
        assert.equal(
          pat.test(cat.subtitle),
          false,
          `Category ${cat.id} subtitle leaked spoiler ${pat}: ${cat.subtitle}`
        );
      }
    }
  }
});

test('getUnlockedHonkaiCardIds unlocks owned Honkai cards including new Silver Wolf E and ignores non-HSR cards', () => {
  const state = createInitialCollectorState();
  state.cards = [
    createCardInstance('hsr-silver-wolf-e', 'holo', () => 0.2),
    createCardInstance('hsr-firefly', 'matte', () => 0.3),
    createCardInstance('prod-hsr-firefly', 'lenticular', () => 0.4),
    createCardInstance('prod-hsr-silver-wolf', 'lenticular', () => 0.5),
    createCardInstance('gen-monolito', 'matte', () => 0.6),
  ];
  const unlocked = getUnlockedHonkaiCardIds(state);
  assert.deepEqual(
    unlocked.sort(),
    ['hsr-firefly', 'hsr-silver-wolf-e', 'prod-hsr-firefly', 'prod-hsr-silver-wolf']
  );
});

test('Christmas Event window covers Dec 18 through Jan 6 across year boundary and Limited Editions metadata stays coherent', () => {
  assert.equal(isChristmasEventActive(new Date(2026, 11, 17, 23, 59)), false);
  assert.equal(isChristmasEventActive(new Date(2026, 11, 18, 0, 0)), true);
  assert.equal(isChristmasEventActive(new Date(2026, 11, 25, 12, 0)), true);
  assert.equal(isChristmasEventActive(new Date(2026, 11, 31, 23, 59)), true);
  assert.equal(isChristmasEventActive(new Date(2027, 0, 1, 0, 0)), true);
  assert.equal(isChristmasEventActive(new Date(2027, 0, 6, 23, 59)), true);
  assert.equal(isChristmasEventActive(new Date(2027, 0, 7, 0, 0)), false);

  assert.equal(isChristmasDay(new Date(2026, 11, 24, 23, 59)), false);
  assert.equal(isChristmasDay(new Date(2026, 11, 25, 0, 0)), true);
  assert.equal(isChristmasDay(new Date(2026, 11, 25, 23, 59)), true);
  assert.equal(isChristmasDay(new Date(2026, 11, 26, 0, 0)), false);

  assert.equal(isEventPack('navideno'), true);
  assert.equal(isSeriesPack('navideno'), false);
  assert.equal(isEventPack('navideno-poke-balatro'), true);
  assert.equal(isSeriesPack('navideno-poke-balatro'), false);
  assert.ok(ALL_PACKS.some((p) => p.id === 'navideno'));
  assert.ok(ALL_PACKS.some((p) => p.id === 'navideno-poke-balatro'));
  assert.deepEqual(
    LIMITED_FINISHES.map((f) => f.id),
    [
      'oro-macizo',
      'tallado-madera',
      'bajo-cero',
      'nevada',
      'navidena',
      'fuegos-artificiales',
      'corazones',
      'lazo-carmesi',
      'petalo-sakura',
      'constelacion-duo',
    ]
  );
  assert.ok(FINISH_MAP['tallado-madera'].order < FINISH_MAP['bajo-cero'].order);
  assert.ok(FINISH_MAP['tallado-madera'].order < FINISH_MAP['nevada'].order);
  assert.ok(FINISH_MAP['tallado-madera'].order < FINISH_MAP['navidena'].order);
  assert.ok(FINISH_MAP['tallado-madera'].order < FINISH_MAP['fuegos-artificiales'].order);
  assert.ok(FINISH_MAP['oro-macizo'].description.toLowerCase().includes('evento pirata secreto'));
  assert.equal(
    CARD_MAP['prod-panzaleon']?.lenticularPhaseUrls?.left,
    'https://i.imgur.com/xPYl8Jr.png'
  );
  assert.equal(
    CARD_MAP['prod-panzaleon']?.lenticularPhaseUrls?.right,
    'https://i.imgur.com/KnlGOZ3.png'
  );
});

test('Separated Christmas packs respect series filtering, tallado-madera dominance, and rebalanced Cracked Ice odds', () => {
  const allowedChristmasFinishes = new Set([
    'tallado-madera',
    'bajo-cero',
    'nevada',
    'cracked-ice',
    'fuegos-artificiales',
    'navidena',
  ]);
  const counts: Record<string, number> = {
    'tallado-madera': 0,
    'bajo-cero': 0,
    nevada: 0,
    'cracked-ice': 0,
    'fuegos-artificiales': 0,
    navidena: 0,
  };
  const seenMainSeries = new Set<string>();

  let seed = 20261218;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 280; i++) {
    const cards = rollPack('navideno', rng);
    assert.equal(cards.length, 5);
    for (const c of cards) {
      assert.ok(
        allowedChristmasFinishes.has(c.finishId),
        `Unexpected finish ${c.finishId} inside Sobre Navideño`
      );
      counts[c.finishId] = (counts[c.finishId] ?? 0) + 1;
      const def = CARD_MAP[c.cardId];
      assert.ok(def && !def.isWildcard && !def.isSecret && !def.isProdigious && !def.prodigiousExcludeFromPacks);
      assert.notEqual(def.series, 'Pokémon');
      assert.notEqual(def.series, 'Balatro');
      seenMainSeries.add(def.series);
    }
  }

  assert.ok(counts['tallado-madera'] > counts['bajo-cero']);
  assert.ok(counts['bajo-cero'] > counts['cracked-ice']);
  assert.ok(counts['nevada'] > counts['cracked-ice']);
  assert.ok(counts['tallado-madera'] > counts['cracked-ice']);
  assert.ok(counts['fuegos-artificiales'] > 0, 'Expected Fuegos artificiales pulls over 280 packs');
  assert.ok(counts['navidena'] > 0, 'Expected Navideña mythic pulls over 280 packs');
  assert.ok(seenMainSeries.size >= 4, `Expected cards from non-PKM/Balatro series, got ${seenMainSeries.size}`);

  // Dedicated Pokémon & Balatro Christmas pack drops ONLY Pokémon and Balatro
  let pkmCount = 0;
  let balatroCount = 0;
  for (let i = 0; i < 160; i++) {
    const cards = rollPack('navideno-poke-balatro', rng);
    assert.equal(cards.length, 5);
    for (const c of cards) {
      assert.ok(
        allowedChristmasFinishes.has(c.finishId),
        `Unexpected finish ${c.finishId} inside Sobre Navideño PKM & Balatro`
      );
      const def = CARD_MAP[c.cardId];
      assert.ok(def && !def.isWildcard && !def.isSecret && !def.isProdigious && !def.prodigiousExcludeFromPacks);
      assert.ok(
        def.series === 'Pokémon' || def.series === 'Balatro',
        `Expected only Pokémon or Balatro, got ${def.series}`
      );
      if (def.series === 'Pokémon') pkmCount++;
      if (def.series === 'Balatro') balatroCount++;
    }
  }
  assert.ok(pkmCount > 250 && balatroCount > 250, `Expected balanced PKM/Balatro split, got ${pkmCount}/${balatroCount}`);

  // Normal packs must NEVER drop any Limited Edition
  for (const packId of ['standard', 'collector', 'aegis', 'balatro'] as const) {
    for (let i = 0; i < 40; i++) {
      const cards = rollPack(packId, rng);
      for (const c of cards) {
        assert.notEqual(c.finishId, 'tallado-madera');
        assert.notEqual(c.finishId, 'bajo-cero');
        assert.notEqual(c.finishId, 'nevada');
        assert.notEqual(c.finishId, 'fuegos-artificiales');
        assert.notEqual(c.finishId, 'navidena');
        assert.notEqual(c.finishId, 'oro-macizo');
      }
    }
  }

  // Stats dynamically expand totalFinishes from 21 as Limited Editions are collected
  const baseOnly = [createCardInstance('xb-pyra', 'holo', () => 0.1)];
  assert.equal(computeCollectionStats(baseOnly).totalFinishes, 21);

  const withWinter = [
    ...baseOnly,
    createCardInstance('xb-pyra', 'bajo-cero', () => 0.2),
    createCardInstance('xb-mythra', 'nevada', () => 0.3),
    createCardInstance('xb-pneuma', 'navidena', () => 0.4),
    createCardInstance('hsr-firefly', 'fuegos-artificiales', () => 0.5),
    createCardInstance('xc3-noah', 'tallado-madera', () => 0.6),
  ];
  assert.equal(computeCollectionStats(withWinter).totalFinishes, 26);
  assert.equal(computeCollectionStats(withWinter).uniqueFinishes, 6);
});

test('Christmas Shop Token rarity, Dec 25 / Jan 6 boost multiplier, and Santa Gift pack finishes', () => {
  assert.ok(CHRISTMAS_TOKEN_BASE_CHANCE < PIRATE_TOKEN_BASE_CHANCE);
  assert.ok(PIRATE_TOKEN_BASE_CHANCE <= 0.01);
  assert.ok(CHRISTMAS_TOKEN_BASE_CHANCE <= 0.005);
  assert.equal(CHRISTMAS_TOKEN_BOOST_MULTIPLIER, 3);

  const regularXmas = new Date(2026, 11, 20, 12, 0, 0);
  const dec25 = new Date(2026, 11, 25, 12, 0, 0);
  const jan6 = new Date(2027, 0, 6, 12, 0, 0);
  const offSeason = new Date(2026, 10, 15, 12, 0, 0);

  const regInfo = getChristmasTokenBoostInfo(regularXmas);
  assert.equal(regInfo.active, true);
  assert.equal(regInfo.isBoostDay, false);
  assert.equal(regInfo.multiplier, 1);
  assert.equal(regInfo.effectiveChance, CHRISTMAS_TOKEN_BASE_CHANCE);

  const dec25Info = getChristmasTokenBoostInfo(dec25);
  assert.equal(dec25Info.active, true);
  assert.equal(dec25Info.isBoostDay, true);
  assert.equal(dec25Info.multiplier, 3);
  assert.equal(dec25Info.effectiveChance, CHRISTMAS_TOKEN_BASE_CHANCE * 3);

  const jan6Info = getChristmasTokenBoostInfo(jan6);
  assert.equal(jan6Info.active, true);
  assert.equal(jan6Info.isBoostDay, true);
  assert.equal(jan6Info.multiplier, 3);
  assert.equal(jan6Info.effectiveChance, CHRISTMAS_TOKEN_BASE_CHANCE * 3);

  const offInfo = getChristmasTokenBoostInfo(offSeason);
  assert.equal(offInfo.active, false);
  assert.equal(offInfo.isBoostDay, false);
  assert.equal(offInfo.multiplier, 0);
  assert.equal(getChristmasTokenDropChance(offSeason, 100), 0);
  assert.equal(getChristmasTokenDropChance(dec25, 0), 0);

  // Exclusive to Christmas event dates
  const droppedInEvent = rollPackOutcome('standard', {
    now: regularXmas,
    christmasTokenRoll: 0,
    tokenRoll: 0.99,
    secretRoll: 0.99,
    jimboRoll: 0.99,
  });
  assert.ok(droppedInEvent.tokenDrop);
  assert.equal(droppedInEvent.tokenDrop.tokenKind, 'christmas');
  assert.equal(droppedInEvent.tokenDrop.imageUrl, CHRISTMAS_TOKEN_IMAGE_URL);
  assert.equal(droppedInEvent.tokenDrop.refundCoins, 100);

  const blockedOutsideEvent = rollPackOutcome('standard', {
    now: offSeason,
    christmasTokenRoll: 0,
    tokenRoll: 0.99,
    secretRoll: 0.99,
    jimboRoll: 0.99,
  });
  assert.equal(blockedOutsideEvent.tokenDrop, null);

  // Santa's Gift 100-coin packs: never drop nested tokens, only allowed rare festive / Oro Macizo / rare finishes
  assert.equal(SANTA_EVENT_PACK_COST, 100);
  const allowedSantaFinishes = new Set(SANTA_GIFT_FINISH_POOL.map((f) => f.finishId));
  let seed = 12252026;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let sawOroMacizo = false;
  let sawChristmasRare = false;
  for (let i = 0; i < 80; i++) {
    const out = rollPackOutcome('standard', {
      rng,
      now: dec25,
      santaGiftActive: true,
      packCostOverride: SANTA_EVENT_PACK_COST,
      tokenRoll: 0,
      christmasTokenRoll: 0,
      secretRoll: 0.99,
      jimboRoll: 0.99,
    });
    assert.equal(out.tokenDrop, null);
    for (const c of out.cards) {
      assert.ok(allowedSantaFinishes.has(c.finishId), `Unexpected Santa Gift finish: ${c.finishId}`);
      if (c.finishId === 'oro-macizo') sawOroMacizo = true;
      if (
        c.finishId === 'bajo-cero' ||
        c.finishId === 'nevada' ||
        c.finishId === 'fuegos-artificiales' ||
        c.finishId === 'navidena'
      ) {
        sawChristmasRare = true;
      }
      if (c.finishId !== 'lenticular') {
        assert.ok(!CARD_MAP[c.cardId]?.isProdigious);
      }
    }
  }
  assert.ok(sawOroMacizo, 'Expected Oro Macizo pulls during Santa Gift event');
  assert.ok(sawChristmasRare, 'Expected rare Christmas finish pulls during Santa Gift event');

  const baseTotal = SANTA_GIFT_FINISH_POOL.reduce((s, e) => s + e.weight, 0);
  const finalTotal = SANTA_GIFT_FINISH_POOL.reduce((s, e) => s + e.finalSlotWeight, 0);
  const lentEntry = SANTA_GIFT_FINISH_POOL.find((e) => e.finishId === 'lenticular');
  assert.ok(lentEntry);
  assert.ok(lentEntry.weight / baseTotal < 0.01, 'Lenticular base rate during Santa Gift must remain < 1%');
  assert.ok(lentEntry.finalSlotWeight / finalTotal < 0.01, 'Lenticular final-slot rate during Santa Gift must remain < 1%');
});

test('Multi-pack x5 opening is gated at 100 packs opened, applies lowered token odds, defines 7s/22s cooldowns, and rolls 5 packs accurately', () => {
  assert.equal(MULTI_PACK_UNLOCK_THRESHOLD, 100);
  assert.equal(MULTI_PACK_COUNT, 5);
  assert.equal(NORMAL_PACK_COOLDOWN_MS, 7_000);
  assert.equal(MULTI_PACK_COOLDOWN_MS, 22_000);
  assert.ok(MULTI_PACK_TOKEN_CHANCE_MULTIPLIER > 0 && MULTI_PACK_TOKEN_CHANCE_MULTIPLIER < 1);
  assert.equal(isMultiPackUnlocked(0), false);
  assert.equal(isMultiPackUnlocked(99), false);
  assert.equal(isMultiPackUnlocked({ packsOpened: 99 }), false);
  assert.equal(isMultiPackUnlocked(100), true);
  assert.equal(isMultiPackUnlocked({ packsOpened: 135 }), true);

  const updatedCounts = incrementPacksOpenedByType({ standard: 4 }, 'standard', 5);
  assert.equal(updatedCounts.standard, 9);
  const updatedNew = incrementPacksOpenedByType(updatedCounts, 'aegis', 5);
  assert.equal(updatedNew.aegis, 5);

  let seed = 99123;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const batch = rollMultiPackOutcomes('standard', MULTI_PACK_COUNT, {
    rng,
    tokenRoll: 0.99,
    christmasTokenRoll: 0.99,
  });
  assert.equal(batch.count, 5);
  assert.equal(batch.outcomes.length, 5);
  assert.equal(batch.allCards.length, 25);
  assert.ok(batch.bestCard !== null);
  assert.ok(batch.totalValue > 0);
  assert.equal(batch.tokenDrops.length, 0);
  assert.equal(batch.totalRefundCoins, 0);
  assert.equal(batch.hasJimbo, false);

  // Reduced token odds in x5 mode: a pirate token roll strictly between reduced and base chance drops in x1 but NOT in x5
  const midPirateRoll = PIRATE_TOKEN_BASE_CHANCE * (MULTI_PACK_TOKEN_CHANCE_MULTIPLIER + 0.15);
  const x1Pirate = rollPackOutcome('standard', {
    rng,
    tokenRoll: midPirateRoll,
    christmasTokenRoll: 0.99,
    packCostOverride: 100,
  });
  assert.ok(x1Pirate.tokenDrop !== null);
  const x5Pirate = rollMultiPackOutcomes('standard', MULTI_PACK_COUNT, {
    rng,
    tokenRoll: midPirateRoll,
    christmasTokenRoll: 0.99,
    packCostOverride: 100,
  });
  assert.equal(x5Pirate.tokenDrops.length, 0);

  // Reduced Christmas token odds in x5 mode on a non-boost day inside the Christmas event window
  const xmasDate = new Date(2026, 11, 20, 12, 0, 0);
  const midXmasRoll = CHRISTMAS_TOKEN_BASE_CHANCE * (MULTI_PACK_TOKEN_CHANCE_MULTIPLIER + 0.15);
  const x1Xmas = rollPackOutcome('standard', {
    rng,
    now: xmasDate,
    tokenRoll: 0.99,
    christmasTokenRoll: midXmasRoll,
    packCostOverride: 100,
  });
  assert.equal(x1Xmas.tokenDrop?.tokenKind, 'christmas');
  const x5Xmas = rollMultiPackOutcomes('standard', MULTI_PACK_COUNT, {
    rng,
    now: xmasDate,
    tokenRoll: 0.99,
    christmasTokenRoll: midXmasRoll,
    packCostOverride: 100,
  });
  assert.equal(x5Xmas.tokenDrops.length, 0);

  // Batch with guaranteed token refund across 5 packs
  const tokenBatch = rollMultiPackOutcomes('standard', MULTI_PACK_COUNT, {
    rng,
    tokenRoll: 0.001,
    christmasTokenRoll: 0.99,
    packCostOverride: 100,
  });
  assert.equal(tokenBatch.tokenDrops.length, 5);
  assert.equal(tokenBatch.totalRefundCoins, 500);
  assert.equal(tokenBatch.allCards.length, 20);
});

test('new humorous achievements and Smiley Face DAGlatro achievements unlock accurately with valid categories', () => {
  const highTierCards = Array.from({ length: 20 }, (_, i) =>
    createCardInstance('xb-pyra', i % 2 === 0 ? 'starlight' : 'ghost-rare', () => 0.1 + (i % 7) * 0.1)
  );
  const albumSlots: Record<string, string> = {};
  for (let i = 0; i < 33; i++) {
    albumSlots[`slot-${i}`] = `inst-${i}`;
  }

  const baseState = createInitialCollectorState();
  const state = {
    ...baseState,
    packsOpened: 100,
    duplicatesSold: 7,
    wildcardFinishesTested: FINISHES.slice(0, 10).map((f) => f.id),
    cards: highTierCards,
    albumSlots,
    daglatroStats: {
      ...baseState.daglatroStats!,
      smileyFaceAcquired: 1,
      smileyFaceWins: 1,
      brokeWins: 1,
      maxJokersHeld: 6,
    },
  };

  const unlocked = evaluateNewAchievements(state);
  for (const expectedId of [
    'ach-daglatro-ask-me-anything',
    'ach-daglatro-its-verity',
    'ach-daglatro-broke-run',
    'ach-daglatro-joker-hoarder',
    'ach-masoneria-secret',
    'ach-un-asunto-apestoso',
    'ach-unlimited-foil-works',
    'ach-larpeando-duro',
    'ach-la-calva-del-rengoku',
    'ach-comodin-catador',
    'ach-tres-tristes-sobres',
  ]) {
    assert.ok(unlocked.includes(expectedId), `Expected ${expectedId} to unlock`);
  }

  const ama = ACHIEVEMENTS.find((a) => a.id === 'ach-daglatro-ask-me-anything');
  const verity = ACHIEVEMENTS.find((a) => a.id === 'ach-daglatro-its-verity');
  assert.equal(ama?.title, 'Ask Me Anything!');
  assert.equal(ama?.description, "What's the capital of France?");
  assert.equal(verity?.title, "It's Verity!");
  assert.equal(verity?.description, 'Oh, oui oui oui... it is Paris, merci.');

  const validCategories = new Set([
    'sobres',
    'coleccion',
    'acabados',
    'archivo',
    'social',
    'modos',
    'humor',
  ]);
  for (const ach of ACHIEVEMENTS) {
    assert.ok(validCategories.has(getAchievementCategory(ach)), `Invalid category for ${ach.id}`);
    assert.ok(ach.rewardCoins > 0 && ach.rewardCoins <= 240, `Out-of-range reward for ${ach.id}: ${ach.rewardCoins}`);
  }
});

test('imperial-gold shader theme is exclusive to prod-uma-eishin-flash and renders warm antique gold tones', () => {
  const eishin = CARD_MAP['prod-uma-eishin-flash'];
  assert.ok(eishin);
  assert.equal(eishin.customShaderTheme, 'imperial-gold');

  const imperialUsers = ALL_COLLECTIBLE_CARDS.filter((c) => c.customShaderTheme === 'imperial-gold').map((c) => c.id);
  assert.deepEqual(imperialUsers, ['prod-uma-eishin-flash']);

  assert.equal(THEME_SHADER_INDEX['imperial-gold'], 12);

  for (const t of [0, 0.25, 0.5, 0.75, 0.95]) {
    const [r, g, b] = sampleCosineIridescence(t, 'imperial-gold');
    assert.ok(r >= g && g >= b, `Expected warm antique gold order (r >= g >= b) at t=${t}, got [${r}, ${g}, ${b}]`);
  }
});

test('Juan Bosco García Gutiérrez prodigious lenticular precedes Eishin Flash, has 3 quotes, and supports probabilistic alt left/right photos', () => {
  const boscoIdx = PRODIGIOUS_CARDS.findIndex((c) => c.id === 'prod-juan-bosco');
  const eishinIdx = PRODIGIOUS_CARDS.findIndex((c) => c.id === 'prod-uma-eishin-flash');
  assert.ok(boscoIdx >= 0);
  assert.equal(boscoIdx + 1, eishinIdx);

  const bosco = CARD_MAP['prod-juan-bosco'];
  assert.ok(bosco);
  assert.equal(bosco.setNumber, 'PRD-10');
  assert.equal(CARD_MAP['prod-uma-eishin-flash']?.setNumber, 'PRD-11');
  assert.equal(bosco.title, 'Juan Bosco García Gutiérrez');
  assert.equal(bosco.defaultFinishId, 'lenticular');
  assert.equal(bosco.imageUrl, 'https://i.imgur.com/gZU5fyC.png');
  assert.equal(bosco.lenticularPhaseUrls?.left, 'https://i.imgur.com/oF3xdtJ.png');
  assert.equal(bosco.lenticularPhaseUrls?.leftAlt, 'https://i.imgur.com/nJPuHET.png');
  assert.equal(bosco.lenticularPhaseUrls?.right, 'https://i.imgur.com/hvWJ8XU.png');
  assert.equal(bosco.lenticularPhaseUrls?.rightAlt, 'https://i.imgur.com/qSRbru1.png');
  assert.ok((bosco.lenticularPhaseUrls?.leftAltChance ?? 0) > 0 && (bosco.lenticularPhaseUrls?.leftAltChance ?? 0) < 1);
  assert.ok((bosco.lenticularPhaseUrls?.rightAltChance ?? 0) > 0 && (bosco.lenticularPhaseUrls?.rightAltChance ?? 0) < 1);

  assert.equal(bosco.quotes?.length, 3);
  assert.deepEqual(bosco.quote, bosco.quotes?.[0]);
  assert.ok(bosco.lore.includes('criatura del serrín'));
  assert.ok(bosco.lore.includes('Medina Sidonia'));
  assert.ok(bosco.lore.includes('Cálculo Infinitesimal I'));
  assert.ok(bosco.lore.includes('yoga'));
  assert.ok(bosco.lore.includes('da igual'));

  // Probabilistic alt variant state machine never pops mid-view and re-rolls upon returning to center
  let st = createLenticularAltState(0.25, 0.25, () => 0.9);
  assert.equal(st.useLeftAlt, false);
  assert.equal(st.useRightAlt, false);

  // Tilting into left marks it seen without swapping mid-transition
  let step = stepLenticularAltState(st, 0.6, 0, 0.25, 0.25, () => 0.05);
  assert.equal(step.leftChanged, false);
  assert.equal(step.state.useLeftAlt, false);
  st = step.state;

  // Returning to center re-rolls left variant cleanly
  step = stepLenticularAltState(st, 0, 0, 0.25, 0.25, () => 0.05);
  assert.equal(step.leftChanged, true);
  assert.equal(step.state.useLeftAlt, true);
  st = step.state;

  // Tilting into right and back out re-rolls right independently
  step = stepLenticularAltState(st, 0, 0.7, 0.25, 0.25, () => 0.01);
  assert.equal(step.rightChanged, false);
  st = step.state;

  step = stepLenticularAltState(st, 0, 0, 0.25, 0.25, () => 0.01);
  assert.equal(step.rightChanged, true);
  assert.equal(step.state.useRightAlt, true);
  assert.equal(step.state.useLeftAlt, true);
});

test('VTubers base pack drops exclusively VTubers, never leaks into other packs except navideno, and tracks stats/achievements/book rewards', () => {
  assert.equal(VTUBERS_CARDS.length, 22);
  const idSet = new Set(VTUBERS_CARD_IDS);
  assert.equal(idSet.size, 22);
  const setNumSet = new Set(VTUBERS_CARDS.map((c) => c.setNumber));
  assert.equal(setNumSet.size, 22);

  for (const card of VTUBERS_CARDS) {
    assert.equal(card.series, 'VTubers');
    assert.equal(card.bookSeries, 'vtubers');
    assert.ok(card.imageUrl && card.imageUrl.startsWith('https://safebooru.org/'));
    assert.ok(card.artists.length >= 1);
  }

  // Updated artworks, finishes & Ironmouse E edition
  assert.equal(CARD_MAP['vt-usada-pekora']?.imageUrl, 'https://safebooru.org/images/1121/6b4cea78440cee9a7fb1e9bc24e9b93d64277d9a.jpg');
  assert.equal(CARD_MAP['vt-shirakami-fubuki']?.imageUrl, 'https://safebooru.org/images/348/076d0623401cc2f714cc5357ff8a3111625dda49.jpg');
  assert.equal(CARD_MAP['vt-chibidoki']?.imageUrl, 'https://safebooru.org/images/569/bab7607bb226bced426596aa08ae0dd7e430d673.jpg');
  assert.equal(CARD_MAP['vt-chibidoki']?.defaultFinishId, 'etched');
  assert.equal(CARD_MAP['vt-ironmouse']?.imageUrl, 'https://safebooru.org/images/4432/b038c4b54d29e093893073f78e4fe5e3597d50d6.jpg');
  assert.equal(CARD_MAP['vt-kizuna-ai']?.imageUrl, 'https://safebooru.org/images/2082/9353a4cc89b12cde10d770b4857e769dc9ad5e8f.jpg');
  assert.equal(CARD_MAP['vt-kizuna-ai']?.defaultFinishId, 'starlight');
  assert.equal(CARD_MAP['vt-neuro-sama']?.imageUrl, 'https://safebooru.org/images/581/e558cefc3c5ea82d0af026779670d89927f07f3a.jpg');
  assert.equal(CARD_MAP['vt-evil-neuro']?.imageUrl, 'https://safebooru.org/images/3930/2bf13d2d0398cdc8ee4a30b2099361016c82a6e1.jpg');
  assert.equal(CARD_MAP['vt-vedal']?.imageUrl, 'https://safebooru.org/images/327/8d50b1a78f805e71c56ce86e3c5ef76eb7e62016.jpg');
  assert.equal(CARD_MAP['vt-ironmouse-e']?.imageUrl, 'https://safebooru.org/images/344/1864dedb850f0d9a84db024d0c471fc0e5e17d19.jpg?7302164');
  assert.equal(CARD_MAP['vt-takanashi-kiara']?.imageUrl, 'https://safebooru.org/images/3650/57751420e1b14ac89411f0f7e9d57f18ac664225.png');
  assert.equal(CARD_MAP['vt-gawr-gura']?.imageUrl, 'https://safebooru.org/images/3909/496c852f6e39aac50ae2d491652e1931a0af8b93.png?6947313');
  assert.equal(CARD_MAP['vt-mori-calliope']?.imageUrl, 'https://safebooru.org/images/3924/2fb2159dcc1e416919afee82593a11a0898bb0d8.jpg');

  // Book series covers all 22 unique cards with no duplicates
  const bookCardIds = VTUBERS_BOOK_SERIES.categories.flatMap((cat) => cat.cardIds);
  assert.equal(bookCardIds.length, 22);
  assert.equal(new Set(bookCardIds).size, 22);

  let seed = 424242;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // 1) Sobre VTubers drops ONLY VTuber cards (including lenticular)
  const seenVtuberIds = new Set<string>();
  for (let i = 0; i < 120; i++) {
    const cards = rollPack('vtubers', rng);
    assert.equal(cards.length, 5);
    for (const c of cards) {
      assert.ok(idSet.has(c.cardId), `Unexpected non-VTuber card ${c.cardId} inside Sobre VTubers`);
      seenVtuberIds.add(c.cardId);
    }
  }
  assert.ok(seenVtuberIds.size >= 18, `Expected broad coverage of VTubers, saw ${seenVtuberIds.size}`);

  for (let i = 0; i < 80; i++) {
    const lent = pickCardForFinish('lenticular', 'vtubers', rng);
    assert.ok(
      idSet.has(lent.id) || lent.id === 'prod-neuro-evil-concert',
      `Expected lenticular in Sobre VTubers to be VTuber or Neuro & Evil prodigious, got ${lent.id}`
    );
  }

  // 2) NO other pack (except 'navideno') ever leaks a VTuber card, including lenticular
  const nonVtuberPacks = ALL_PACKS.map((p) => p.id).filter(
    (id) => id !== 'vtubers' && id !== 'navideno'
  );
  for (const packId of nonVtuberPacks) {
    for (let i = 0; i < 120; i++) {
      const cards = rollPack(packId, rng);
      for (const c of cards) {
        assert.ok(
          !idSet.has(c.cardId) && c.cardId !== 'prod-neuro-evil-concert',
          `VTuber card ${c.cardId} leaked into disallowed pack ${packId}`
        );
      }
    }
    for (let i = 0; i < 80; i++) {
      const lent = pickCardForFinish('lenticular', packId, rng);
      assert.ok(
        !idSet.has(lent.id) && lent.id !== 'prod-neuro-evil-concert',
        `Lenticular VTuber card ${lent.id} leaked into disallowed pack ${packId}`
      );
    }
  }

  // 3) Christmas universal pack ('navideno') DOES include VTuber cards
  let navidenoVtuberHits = 0;
  for (let i = 0; i < 400; i++) {
    const cards = rollPack('navideno', rng);
    for (const c of cards) {
      if (idSet.has(c.cardId)) navidenoVtuberHits += 1;
    }
  }
  assert.ok(navidenoVtuberHits > 0, 'Expected Sobre Navideño to include VTuber cards');

  // 4) Stats, achievements, and book completion rewards
  const allInstances = VTUBERS_CARDS.map((card) =>
    createCardInstance(card.id, card.defaultFinishId, rng)
  );
  const stats = computeCollectionStats(allInstances);
  assert.equal(stats.vtubersCount, 22);

  const st = {
    ...createInitialCollectorState(),
    cards: allInstances,
    albumSlots: Object.fromEntries(allInstances.map((inst) => [inst.cardId, inst.instanceId])),
  };
  const unlocked = evaluateNewAchievements(st);
  assert.ok(unlocked.includes('ach-vtubers-5'));
  assert.ok(unlocked.includes('ach-vtubers-12'));
  assert.ok(unlocked.includes('ach-vtubers-all'));

  const bookEval = evaluateBookCompletionRewards([VTUBERS_BOOK_SERIES], allInstances, st.albumSlots, []);
  assert.equal(bookEval.completedCategoryTitles.length, 4);
  assert.deepEqual(bookEval.completedSeriesTitles, ['VTubers']);
  assert.ok(bookEval.totalCoins > 0);
});

test('Neuro & Evil Live Concert prodigious lenticular uses exact Imgur main art and split Safebooru concert crops', () => {
  const card = CARD_MAP['prod-neuro-evil-concert'];
  assert.ok(card);
  assert.equal(card.setNumber, 'PRD-12');
  assert.equal(card.series, 'Prodigioso');
  assert.equal(card.defaultFinishId, 'lenticular');
  assert.equal(card.isProdigious, true);
  assert.equal(card.imageUrl, 'https://i.imgur.com/X67EbLg.png');
  assert.equal(
    card.lenticularPhaseUrls?.left,
    'https://safebooru.org/images/4432/020261e5c92e467b0e76fa3838419e5d36aba647.jpg'
  );
  assert.equal(
    card.lenticularPhaseUrls?.right,
    'https://safebooru.org/images/4432/020261e5c92e467b0e76fa3838419e5d36aba647.jpg'
  );
  assert.notEqual(
    card.lenticularPhaseUrls?.leftPosition,
    card.lenticularPhaseUrls?.rightPosition
  );
  assert.deepEqual(card.prodigiousSourceCardIds, ['vt-neuro-sama', 'vt-evil-neuro']);
  assert.equal(isSpecialLenticularCandidate(card), true);
  assert.ok(card.artists.length >= 2);
});

test('Fate: Unlimited Blade Works series integrates cards, pack, book series, stats, and achievements', () => {
  const ubwCards = ALL_COLLECTIBLE_CARDS.filter((c) => c.series === 'Fate: UBW');
  assert.equal(ubwCards.length, 18);
  assert.ok(ubwCards.every((c) => c.bookSeries === 'fate-ubw'));
  assert.ok(ubwCards.every((c) => /^https:\/\/safebooru\.org\/images\//.test(c.imageUrl ?? '')));
  assert.equal(new Set(ubwCards.map((c) => c.imageUrl)).size, 18);

  const bookSeries = BOOK_SERIES.find((s) => s.id === 'fate-ubw');
  assert.ok(bookSeries);
  assert.equal(bookSeries.categories.length, 3);
  assert.equal(
    bookSeries.categories.reduce((acc, cat) => acc + cat.cardIds.length, 0),
    18
  );

  const pack = PACKS.find((p) => p.id === 'fate-ubw');
  assert.ok(pack);
  assert.equal(isSeriesPack('fate-ubw'), true);

  let seed = 42069;
  const detRng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let ubwDrops = 0;
  for (let i = 0; i < 60; i++) {
    const cards = rollPack('fate-ubw', detRng);
    const lastDef = CARD_MAP[cards[cards.length - 1].cardId];
    assert.notEqual(lastDef.series, 'Archivo Base');
    ubwDrops += cards.filter((c) => CARD_MAP[c.cardId]?.series === 'Fate: UBW').length;
  }
  assert.ok(ubwDrops > 0, 'Expected Sobre Fate: UBW to drop Fate: UBW cards');

  const instances = ubwCards.map((c) => createCardInstance(c.id, c.defaultFinishId, detRng));
  const stats = computeCollectionStats(instances);
  assert.equal(stats.fateUbwCount, 18);

  const ach6 = ACHIEVEMENTS.find((a) => a.id === 'ach-ubw-6');
  const achAll = ACHIEVEMENTS.find((a) => a.id === 'ach-ubw-all');
  assert.ok(ach6 && achAll);
  const mockState = {
    coins: 0,
    packsOpened: 0,
    cards: instances,
    unlockedAchievements: [],
    claimedAchievements: [],
    claimedBookRewards: [],
    albumSlots: {},
    dailyStreak: 0,
    lastDailyClaimDate: null,
    showcaseConfig: { items: [], backgroundId: 'studio' },
    favorites: [],
  } as unknown as Parameters<typeof getAchievementProgress>[0];
  assert.equal(getAchievementProgress(mockState, 'fateUbwCount'), 18);
});

test('Pablerichi exclusive Warframe lenticular relic stays out of album, packs, fusions, stats, and duplicate sales', () => {
  assert.equal(isSecretPablerichiCode('pablerichi-umbra'), true);
  assert.equal(isSecretPablerichiCode('  PABLERICHI-UMBRA  '), true);
  assert.equal(isSecretPablerichiCode('wrong-code'), false);

  const gift = CARD_MAP[PABLERICHI_GIFT_CARD_ID];
  assert.ok(gift);
  assert.equal(gift.isPrivateGift, true);
  assert.equal(gift.isProdigious, true);
  assert.equal(gift.isSecret, true);
  assert.equal(gift.defaultFinishId, 'lenticular');
  assert.equal(gift.bookSeries, undefined);
  assert.equal(PRIVATE_GIFT_CARDS.includes(gift), true);
  assert.equal(ALL_COLLECTIBLE_CARDS.some((c) => c.id === gift.id), false);
  assert.equal(PRODIGIOUS_CARDS.some((c) => c.id === gift.id), false);
  assert.equal(
    BOOK_SERIES.some((s) => s.categories.some((cat) => cat.cardIds.includes(gift.id))),
    false
  );

  // Even when owned, it contributes zero to stats, catalog totals, finishes, value, or duplicates
  const giftCopy = {
    ...createCardInstance(gift.id, 'lenticular'),
    instanceId: 'c_pablerichi_umbra_0001',
    serial: 1,
  };
  const baseStats = computeCollectionStats([]);
  const withGiftStats = computeCollectionStats([giftCopy]);
  assert.equal(withGiftStats.totalCopies, baseStats.totalCopies);
  assert.equal(withGiftStats.uniqueCards, baseStats.uniqueCards);
  assert.equal(withGiftStats.totalCatalogCards, baseStats.totalCatalogCards);
  assert.equal(withGiftStats.uniqueFinishes, baseStats.uniqueFinishes);
  assert.equal(withGiftStats.prodigiousCount, baseStats.prodigiousCount);
  assert.equal(withGiftStats.warframeCount, baseStats.warframeCount);
  assert.equal(withGiftStats.estimatedValue, baseStats.estimatedValue);
  assert.equal(withGiftStats.maxSameCardCopies, 0);
  assert.equal(getDuplicateGroups([giftCopy, { ...giftCopy, instanceId: 'dup' }], new Set()).length, 0);
});

test('Paolita exclusive Draculaura relic and Terciopelo Vampírico finish stay completely isolated from all lists, filters, stats, and sales', () => {
  assert.equal(isSecretPaolitaCode('paolita-draculaura'), true);
  assert.equal(isSecretPaolitaCode('  PAOLITA-DRACULAURA  '), true);
  assert.equal(isSecretPaolitaCode('paolita'), false);

  const gift = CARD_MAP[PAOLITA_GIFT_CARD_ID];
  assert.ok(gift);
  assert.equal(gift.isPrivateGift, true);
  assert.equal(gift.isProdigious, true);
  assert.equal(gift.isSecret, true);
  assert.equal(gift.defaultFinishId, 'terciopelo-vampirico');
  assert.equal(
    gift.imageUrl,
    'https://safebooru.org/images/1101/27e5ccbeed9225fb7e52be2e13751315a0b806c6.jpg'
  );
  assert.equal(
    gift.lenticularPhaseUrls?.left,
    'https://safebooru.org/images/92/1de28dced95240b6491884a10e2ce06d83a8a022.jpg'
  );
  assert.equal(
    gift.lenticularPhaseUrls?.right,
    'https://safebooru.org/images/4238/6ffbc46fc435c285bab26100f18e1e269056065a.png'
  );
  assert.equal(gift.bookSeries, undefined);
  assert.equal(PRIVATE_GIFT_CARDS.includes(gift), true);
  assert.equal(ALL_COLLECTIBLE_CARDS.some((c) => c.id === gift.id), false);
  assert.equal(PRODIGIOUS_CARDS.some((c) => c.id === gift.id), false);
  assert.equal(
    BOOK_SERIES.some((s) => s.categories.some((cat) => cat.cardIds.includes(gift.id))),
    false
  );

  // Exclusive finish MUST live only in PRIVATE_EXCLUSIVE_FINISHES & FINISH_MAP
  const exclFinish = FINISH_MAP['terciopelo-vampirico'];
  assert.ok(exclFinish);
  assert.equal(exclFinish.name, 'Terciopelo Vampírico');
  assert.equal(exclFinish.isPrivateExclusive, true);
  assert.equal(exclFinish.weight, 0);
  assert.equal(exclFinish.sellValue, 0);
  assert.equal(PRIVATE_EXCLUSIVE_FINISHES.includes(exclFinish), true);
  assert.equal(FINISHES.some((f) => f.id === 'terciopelo-vampirico'), false);
  assert.equal(SECRET_FINISHES.some((f) => f.id === 'terciopelo-vampirico'), false);
  assert.equal(LIMITED_FINISHES.some((f) => f.id === 'terciopelo-vampirico'), false);
  assert.equal(ALL_FINISHES.some((f) => f.id === 'terciopelo-vampirico'), false);

  // Even when owned, contributes zero to stats, catalog totals, finishes, value, or duplicates
  const giftCopy = {
    ...createCardInstance(gift.id, 'terciopelo-vampirico'),
    instanceId: 'c_paolita_draculaura_0001',
    serial: 1,
  };
  const baseStats = computeCollectionStats([]);
  const withGiftStats = computeCollectionStats([giftCopy]);
  assert.equal(withGiftStats.totalCopies, baseStats.totalCopies);
  assert.equal(withGiftStats.uniqueCards, baseStats.uniqueCards);
  assert.equal(withGiftStats.totalCatalogCards, baseStats.totalCatalogCards);
  assert.equal(withGiftStats.uniqueFinishes, baseStats.uniqueFinishes);
  assert.equal(withGiftStats.totalFinishes, baseStats.totalFinishes);
  assert.equal(withGiftStats.prodigiousCount, baseStats.prodigiousCount);
  assert.equal(withGiftStats.estimatedValue, baseStats.estimatedValue);
  assert.equal(withGiftStats.maxSameCardCopies, 0);
  assert.equal(getDuplicateGroups([giftCopy, { ...giftCopy, instanceId: 'dup' }], new Set()).length, 0);
});

test("Hell's Paradise (Jigokuraku) integrates pack, thermochromic Gabimaru (E), dedicated Yamada Asaemon family subcategory, all Shinsenkyo immortals, stats, and achievements", () => {
  assert.equal(JIGOKURAKU_CARDS.length, 21);
  assert.ok(PACKS.some((p) => p.id === 'jigokuraku'));
  assert.equal(isSeriesPack('jigokuraku'), true);
  assert.ok(BOOK_SERIES.some((s) => s.id === 'jigokuraku'));

  // Gabimaru (E) variant must exist with thermochromic finish
  const gabimaruE = CARD_MAP['jigo-gabimaru-e'];
  assert.ok(gabimaruE);
  assert.equal(gabimaruE.title, 'Gabimaru (E)');
  assert.equal(gabimaruE.series, "Hell's Paradise");
  assert.equal(gabimaruE.defaultFinishId, 'thermochromic');
  assert.equal(gabimaruE.visualOnly, true);

  // Dedicated subcategory solely for the Yamada Asaemon family including Sagiri and Tensa
  const yamadaCat = JIGOKURAKU_BOOK_SERIES.categories.find((c) => c.id === 'jigo-yamada-asaemon');
  assert.ok(yamadaCat);
  assert.ok(yamadaCat.cardIds.includes('jigo-sagiri'));
  assert.ok(yamadaCat.cardIds.includes('jigo-tensa'));
  assert.equal(yamadaCat.cardIds.length, 7);
  for (const cardId of yamadaCat.cardIds) {
    const def = CARD_MAP[cardId];
    assert.ok(def, `Missing Yamada Asaemon card ${cardId}`);
    assert.ok(
      def.title.startsWith('Yamada Asaemon '),
      `Subcategory jigo-yamada-asaemon should only contain Yamada Asaemon family members, found ${def.title}`
    );
  }

  // Exact user-provided Safebooru artwork overrides
  assert.equal(
    CARD_MAP['jigo-tensa']?.imageUrl,
    'https://safebooru.org//images/2565/1fe5c125a1e3a26aad693109b08d6c1bef1b97bb.jpg'
  );
  assert.equal(
    CARD_MAP['jigo-gabimaru']?.imageUrl,
    'https://safebooru.org//images/1306/4cae7ee2e524975e8eb0224534ba0cc6eca586f5.png'
  );
  assert.equal(
    CARD_MAP['jigo-shion']?.imageUrl,
    'https://safebooru.org//images/4146/a780f88931a02b2707c9a314e04157767751ccd0.jpg'
  );
  assert.equal(
    CARD_MAP['jigo-mei']?.imageUrl,
    'https://safebooru.org//images/4249/62a81f3c42270f26c0fc9bf36efa5efcba6aefc0.jpg'
  );
  assert.equal(
    CARD_MAP['jigo-nurugai']?.imageUrl,
    'https://safebooru.org//images/4135/3c525f069fbee740764cda3d40bf075dc5640f14.jpg'
  );
  assert.equal(
    CARD_MAP['jigo-fuchi']?.imageUrl,
    'https://safebooru.org//images/4147/89bcd71b48619539979d7c40cdc12f700ebc3cf1.jpg?4332989'
  );

  // All 7 Lord Tensen + Mei must be present in jigo-tensen
  const tensenCat = JIGOKURAKU_BOOK_SERIES.categories.find((c) => c.id === 'jigo-tensen');
  assert.ok(tensenCat);
  assert.deepEqual(tensenCat.cardIds, [
    'jigo-mei',
    'jigo-rien',
    'jigo-gui-fa',
    'jigo-mu-dan',
    'jigo-zhu-jin',
    'jigo-tao-fa',
    'jigo-ju-fa',
    'jigo-ran',
  ]);

  // Unique high-res Safebooru URLs across the entire series
  const urls = JIGOKURAKU_CARDS.map((c) => c.imageUrl);
  assert.equal(new Set(urls).size, JIGOKURAKU_CARDS.length);
  for (const url of urls) {
    assert.ok(url?.startsWith('https://safebooru.org/'));
  }

  // Stats, achievements, and book completion rewards
  const ownedAll = JIGOKURAKU_CARDS.map((c, i) =>
    createCardInstance(c.id, c.defaultFinishId, () => ((i + 1) % 97) / 100)
  );
  const stats = computeCollectionStats(ownedAll);
  assert.equal(stats.jigokurakuCount, 21);

  const unlocked = evaluateNewAchievements({
    ...createInitialCollectorState(),
    cards: ownedAll,
  });
  assert.ok(unlocked.includes('ach-jigo-6'));
  assert.ok(unlocked.includes('ach-jigo-all'));

  const rewards = evaluateBookCompletionRewards(
    [JIGOKURAKU_BOOK_SERIES],
    ownedAll,
    Object.fromEntries(ownedAll.map((inst) => [inst.cardId, inst.instanceId])),
    []
  );
  assert.ok(rewards.newlyClaimedKeys.includes('cat:jigo-yamada-asaemon'));
  assert.ok(rewards.newlyClaimedKeys.includes('cat:jigo-tensen'));
  assert.ok(rewards.newlyClaimedKeys.includes('series:jigokuraku'));
  assert.ok(rewards.totalCoins > 0);
});

test('Social achievements categorize cleanly and unlock retroactively from pre-update profile, cards, trades, and synced social snapshot', () => {
  const socialAchs = ACHIEVEMENTS.filter((a) => a.id.startsWith('ach-social-'));
  assert.ok(socialAchs.length >= 12);
  for (const ach of socialAchs) {
    assert.equal(getAchievementCategory(ach), 'social', `Expected ${ach.id} in social category`);
  }

  // Retroactive unlock directly from existing pre-update profile, sealed card finish, and trades (even before socialSnapshot)
  const preUpdateBase = createInitialCollectorState();
  const sealedCard = createCardInstance('xb-pyra', 'lazo-carmesi', () => 0.42);
  const preUpdateState = {
    ...preUpdateBase,
    tradesCompleted: 3,
    cards: [...preUpdateBase.cards, sealedCard],
    profile: {
      playerId: 'dag-test',
      username: 'Tester',
      bio: '',
      createdAt: '2026-01-01T00:00:00.000Z',
      avatar: null,
      featuredCardInstanceId: null,
      visibility: {
        showBio: true,
        showFeaturedCard: true,
        showFavorites: true,
        showShowcase: true,
        visibleStats: {
          uniqueCards: true,
          totalCards: true,
          packsOpened: true,
          coins: true,
          achievements: true,
          expeditions: true,
          normalBookPct: true,
          pokemonBookPct: true,
          finishesDiscovered: true,
          optimalCards: true,
          mythicCount: true,
          duplicatesSold: true,
          daglatroRunsPlayed: true,
          daglatroRunsWon: true,
          daglatroBestScore: true,
          daglatroHighestAnte: true,
        },
      },
      friendGiftsSent: 2,
      friendGiftsOpened: 3,
      friendGiftStreak: 3,
      guestbookNotesSent: 1,
      reactionsSent: 5,
      exploreCount: 3,
    },
    socialSnapshot: {
      friendsCount: 3,
      coopCardsCount: 2,
      missionsClaimedCount: 3,
    },
  };

  const unlocked = evaluateNewAchievements(preUpdateState);
  for (const expectedId of socialAchs.map((a) => a.id)) {
    assert.ok(unlocked.includes(expectedId), `Expected retroactive social achievement ${expectedId}`);
  }
});

test('Menu-fooling and meme achievements unlock retroactively and on playful menu interactions', () => {
  // Collect cards across 10 distinct series + 3 friendship finishes
  const pickedSeries = new Set<string>();
  const tenSeriesCards: ReturnType<typeof createCardInstance>[] = [];
  for (const card of ALL_COLLECTIBLE_CARDS) {
    if (pickedSeries.has(card.series)) continue;
    pickedSeries.add(card.series);
    const finishId =
      tenSeriesCards.length < 2
        ? ('corazones' as const)
        : tenSeriesCards.length === 2
        ? ('petalo-sakura' as const)
        : card.defaultFinishId;
    tenSeriesCards.push(createCardInstance(card.id, finishId, () => 0.35));
    if (pickedSeries.size >= 10) break;
  }
  assert.equal(pickedSeries.size, 10);

  const funState = {
    ...createInitialCollectorState(),
    coins: 20,
    packsOpened: 120,
    duplicatesSold: 50,
    cards: tenSeriesCards,
    menuFunStats: {
      themeToggleCount: 6,
      muteToggleCount: 6,
      logoBoopCount: 7,
      versionHistoryRead: true,
      versionBackdropViewed: true,
      navTabsVisited: ['packs', 'collection', 'album', 'market', 'fusion', 'expedition'],
      rapidNavBestCount: 6,
      creditsReadCount: 1,
      helpOpenedCount: 2,
    },
  };

  const unlockedFun = evaluateNewAchievements(funState);
  for (const expectedId of [
    'ach-menu-theme-rave',
    'ach-menu-dj-mute',
    'ach-menu-logo-boop',
    'ach-menu-indecisive-tab',
    'ach-menu-version-nostalgia',
    'ach-menu-curious-reader',
    'ach-meme-broke-zero',
    'ach-meme-multiverse-tourist',
    'ach-meme-friendship-is-magic',
    'ach-meme-multi-pack-brrr',
    'ach-meme-dupes-vendor',
  ]) {
    assert.ok(unlockedFun.includes(expectedId), `Expected ${expectedId} to unlock`);
    assert.equal(
      getAchievementCategory(ACHIEVEMENTS.find((a) => a.id === expectedId)!),
      'humor'
    );
  }

  const whaleUnlocked = evaluateNewAchievements({
    ...createInitialCollectorState(),
    coins: 15000,
  });
  assert.ok(whaleUnlocked.includes('ach-meme-wallet-whale'));
});

test('ach-menu-indecisive-tab requires 6 distinct sections within strictly less than 10 seconds', () => {
  // Slow navigation across 6 tabs without rapid window should not unlock
  const slowState = {
    ...createInitialCollectorState(),
    menuFunStats: {
      navTabsVisited: ['packs', 'collection', 'album', 'market', 'fusion', 'expedition'],
      rapidNavBestCount: 5,
    },
  };
  assert.ok(!evaluateNewAchievements(slowState).includes('ach-menu-indecisive-tab'));
  assert.equal(getAchievementProgress(slowState, 'menuNavTabsVisitedCount'), 5);

  // Sliding window: 6 distinct sections at t=0..9500ms (< 10_000ms) yields 6
  let history: RapidNavVisitEntry[] = [];
  let count = 0;
  const rapidTabs = ['packs', 'collection', 'album', 'market', 'fusion', 'expedition'];
  for (let i = 0; i < rapidTabs.length; i += 1) {
    const res = recordRapidNavVisit(history, rapidTabs[i], 1000 + i * 1800);
    history = res.nextHistory;
    count = res.distinctCount;
  }
  assert.equal(count, 6);

  // Sliding window: visiting the 6th tab at >= 10_000ms drops the first tab
  let timedOutHistory: RapidNavVisitEntry[] = [];
  for (let i = 0; i < 5; i += 1) {
    timedOutHistory = recordRapidNavVisit(timedOutHistory, rapidTabs[i], 1000 + i * 500).nextHistory;
  }
  const expiredRes = recordRapidNavVisit(timedOutHistory, 'expedition', 1000 + RAPID_NAV_WINDOW_MS);
  assert.equal(expiredRes.distinctCount, 5);

  // Previously unlocked achievement remains unlocked even without rapidNavBestCount
  const legacyUnlocked = {
    ...createInitialCollectorState(),
    unlockedAchievements: ['ach-menu-indecisive-tab'],
  };
  assert.equal(getAchievementProgress(legacyUnlocked, 'menuNavTabsVisitedCount'), 6);
});
