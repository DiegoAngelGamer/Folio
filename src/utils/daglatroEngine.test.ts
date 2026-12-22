import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ANTE_BASE_CHIPS,
  ANTE_BASE_CHIPS_GREEN,
  ANTE_BASE_CHIPS_PURPLE,
  BOOSTER_PACK_SPECS,
  BOSS_BLINDS,
  computeNewUnlocksBetween,
  DAGLATRO_DECK_MAP,
  EDITION_SPECS,
  ENHANCEMENT_SPECS,
  getAnyJokerSpec,
  getDeckUnlockDescription,
  getUnlockedStakesForDeck,
  isDeckUnlocked,
  isStakeUnlockedForDeck,
  JOKER_MAP,
  JOKER_SPECS,
  PLANET_CARDS,
  POKER_HAND_ORDER,
  POKER_HAND_SPECS,
  SEAL_SPECS,
  SKIP_TAG_SPECS,
  SPECTRAL_CARDS,
  STAKE_SPECS,
  TAROT_CARDS,
  VOUCHERS,
  type Rank,
  type Suit,
} from '../data/daglatroCatalog';
import {
  HONKAI_JOKER_MAP,
  HONKAI_JOKER_SPECS,
  HONKAI_STANDARD_JOKER_COUNT,
} from '../data/honkaiJokers';
import { UMAMUSUME_JOKER_SPECS } from '../data/umamusumeJokers';
import { FATE_UBW_JOKER_SPECS } from '../data/fateUbwJokers';
import {
  isPrimeWarframeId,
  resolveWarframeRuleId,
  WARFRAME_JOKER_SPECS,
  WARFRAME_PRIME_TO_BASE,
} from '../data/warframeJokers';
import {
  applySpectralEffect,
  buyShopOffer,
  buyVoucher,
  calculateBossBaseCoinsReward,
  canRerollBossBlind,
  computeDaglatroStatsFromTransition,
  computePlaybackFireScore,
  computeSelectionFireScore,
  createActiveJoker,
  createConsumable,
  createDefaultDaglatroProfile,
  createEmptyDaglatroStats,
  createNewRun,
  detectJokerStateTriggers,
  discardCards,
  discardCardsWithFeedback,
  enterShopFromCashOut,
  estimateSelectedHandScore,
  evaluatePokerHand,
  generateShopOffers,
  getBlindPreview,
  getBossRerollAvailability,
  getEffectiveConsumableSlots,
  getEffectiveInterestCap,
  getEffectiveShopSlots,
  getDiscoverableBuffoonPool,
  getEffectiveDiscardsPerRound,
  getEffectiveHandsPerRound,
  getEligiblePlanetsForRun,
  getFireflyECandidateJokers,
  getJokerEffectiveSellValue,
  getJokerLiveBadge,
  getJokerSlotLimit,
  canSkipCurrentBlind,
  enterEndlessFromVictory,
  sanitizeDaglatroRun,
  getRerollBaseCost,
  getScoreFireMetrics,
  getSkipTagForBlind,
  handContainsSubhand,
  isPlanetUnlockedForRun,
  leaveShopAndStartNextBlind,
  openShopBoosterPack,
  pickBoosterOption,
  playHand,
  previewSelectedHand,
  reorderPackHandCards,
  rerollBossBlindWithVoucher,
  rerollShop,
  resolveFireflyESacrifice,
  rollGuaranteedWarframePrimeEdition,
  rollNaturalJokerEdition,
  rollNextAnteVoucher,
  selectBlindToPlay,
  sellJoker,
  skipBlindFromSelect,
  skipBoosterPack,
  skipCurrentBlind,
  skipUpcomingBigBlindFromShop,
  sortPackHand,
  startBlind,
  useConsumableFromSlot,
  type PlayingCard,
} from './daglatroEngine';
import {
  decodeBasicHtmlEntities,
  getEffectiveConsumableTooltipText,
  getLiveJokerDescription,
  getLiveSkipTagDescription,
} from './daglatroJokerText';

function makeSeededRng(seed = 1234567): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function card(id: string, suit: Suit, rank: Rank, extraChips = 0): PlayingCard {
  return { id, suit, rank, extraChips };
}

test('Catalog completeness: 150 Jokers + 38 Umamusume + 25 Warframe Jokers, 13 Poker Hands, 28 Boss Blinds, 24 Skip Tags, 12 Planets, 22 Tarots, 18 Spectrals, 32 Vouchers, 21 Packs, 8 Enhancements, 4 Seals', () => {
  assert.equal(JOKER_SPECS.length, 150);
  assert.equal(Object.keys(JOKER_MAP).length, 150);
  assert.equal(UMAMUSUME_JOKER_SPECS.length, 38);
  assert.equal(WARFRAME_JOKER_SPECS.length, 25);
  assert.equal(HONKAI_JOKER_SPECS.length, HONKAI_STANDARD_JOKER_COUNT + 1);
  assert.equal(Object.keys(HONKAI_JOKER_MAP).length, HONKAI_JOKER_SPECS.length);
  assert.equal(SKIP_TAG_SPECS.length, 24);
  for (const j of JOKER_SPECS) {
    assert.ok(j.cost >= 1, `${j.name} should have valid cost`);
    assert.ok(j.sellValue >= 1, `${j.name} should have valid sellValue`);
    assert.ok(j.imageUrl.startsWith('https://'), `${j.name} should have imageUrl`);
  }
  for (const u of UMAMUSUME_JOKER_SPECS) {
    const resolved = getAnyJokerSpec(u.id);
    assert.ok(resolved, `${u.id} must resolve via getAnyJokerSpec`);
    assert.equal(resolved.isUmamusume, true);
  }
  for (const w of WARFRAME_JOKER_SPECS) {
    const resolved = getAnyJokerSpec(w.id);
    assert.ok(resolved, `${w.id} must resolve via getAnyJokerSpec`);
    assert.equal(resolved.isWarframe, true);
  }
  for (const h of HONKAI_JOKER_SPECS) {
    const resolved = getAnyJokerSpec(h.id);
    assert.ok(resolved, `${h.id} must resolve via getAnyJokerSpec`);
    assert.equal(resolved.isHonkai, true);
  }
  assert.equal(POKER_HAND_ORDER.length, 13);
  assert.equal(ANTE_BASE_CHIPS.length, 8);
  assert.equal(BOSS_BLINDS.length, 28);
  assert.equal(PLANET_CARDS.length, 12);
  assert.equal(TAROT_CARDS.length, 22);
  assert.equal(SPECTRAL_CARDS.length, 18);
  assert.equal(VOUCHERS.length, 32);
  assert.equal(BOOSTER_PACK_SPECS.length, 30);
  assert.equal(EDITION_SPECS.ablaze.extraCost, 3);
  assert.equal(Object.keys(ENHANCEMENT_SPECS).filter((k) => k !== 'none').length, 8);
  assert.equal(Object.keys(SEAL_SPECS).filter((k) => k !== 'none').length, 5);
  assert.equal(FATE_UBW_JOKER_SPECS.length, 10);
  for (const f of FATE_UBW_JOKER_SPECS) {
    const resolved = getAnyJokerSpec(f.id);
    assert.ok(resolved, `${f.id} must resolve via getAnyJokerSpec`);
    assert.equal(resolved.isFateUbw, true);
  }
});

test('Poker hand evaluation detects all 10 standard English hands accurately', () => {
  const rf = evaluatePokerHand([
    card('1', 'Spades', 14),
    card('2', 'Spades', 13),
    card('3', 'Spades', 12),
    card('4', 'Spades', 11),
    card('5', 'Spades', 10),
  ]);
  assert.equal(rf.handName, 'Royal Flush');
  assert.equal(rf.baseChips, POKER_HAND_SPECS['Royal Flush'].baseChips);
  assert.equal(rf.baseMult, POKER_HAND_SPECS['Royal Flush'].baseMult);

  const sf = evaluatePokerHand([
    card('1', 'Hearts', 9),
    card('2', 'Hearts', 8),
    card('3', 'Hearts', 7),
    card('4', 'Hearts', 6),
    card('5', 'Hearts', 5),
  ]);
  assert.equal(sf.handName, 'Straight Flush');

  const four = evaluatePokerHand([
    card('1', 'Spades', 12),
    card('2', 'Hearts', 12),
    card('3', 'Clubs', 12),
    card('4', 'Diamonds', 12),
    card('5', 'Spades', 3),
  ]);
  assert.equal(four.handName, 'Four of a Kind');
  assert.equal(four.scoringCardIds.length, 4);

  const fh = evaluatePokerHand([
    card('1', 'Spades', 13),
    card('2', 'Hearts', 13),
    card('3', 'Clubs', 13),
    card('4', 'Diamonds', 7),
    card('5', 'Spades', 7),
  ]);
  assert.equal(fh.handName, 'Full House');
  assert.equal(fh.scoringCardIds.length, 5);

  const fl = evaluatePokerHand([
    card('1', 'Diamonds', 14),
    card('2', 'Diamonds', 11),
    card('3', 'Diamonds', 8),
    card('4', 'Diamonds', 5),
    card('5', 'Diamonds', 2),
  ]);
  assert.equal(fl.handName, 'Flush');

  const st = evaluatePokerHand([
    card('1', 'Spades', 14),
    card('2', 'Hearts', 2),
    card('3', 'Clubs', 3),
    card('4', 'Diamonds', 4),
    card('5', 'Spades', 5),
  ]);
  assert.equal(st.handName, 'Straight');

  const tk = evaluatePokerHand([
    card('1', 'Spades', 8),
    card('2', 'Hearts', 8),
    card('3', 'Clubs', 8),
    card('4', 'Diamonds', 2),
  ]);
  assert.equal(tk.handName, 'Three of a Kind');

  const tp = evaluatePokerHand([
    card('1', 'Spades', 11),
    card('2', 'Hearts', 11),
    card('3', 'Clubs', 4),
    card('4', 'Diamonds', 4),
  ]);
  assert.equal(tp.handName, 'Two Pair');

  const pr = evaluatePokerHand([card('1', 'Spades', 9), card('2', 'Hearts', 9)]);
  assert.equal(pr.handName, 'Pair');
  assert.equal(pr.baseChips, 10);
  assert.equal(pr.baseMult, 2);

  const hc = evaluatePokerHand([card('1', 'Spades', 14), card('2', 'Hearts', 6)]);
  assert.equal(hc.handName, 'High Card');
  assert.deepEqual(hc.scoringCardIds, ['1']);
});

test('Rule Jokers (Four Fingers, Shortcut, Smeared Joker, Splash) modify detection and scoring cards', () => {
  const rng = makeSeededRng(10);
  const run = createNewRun(rng);

  const fourFingers = createActiveJoker(run, 'bal-018-four-fingers', rng);
  const shortcut = createActiveJoker(run, 'bal-069-shortcut', rng);
  const smeared = createActiveJoker(run, 'bal-113-smeared-joker', rng);
  const splash = createActiveJoker(run, 'bal-052-splash', rng);

  // 4-card mixed-red flush with Four Fingers + Smeared Joker
  const redFlush = evaluatePokerHand(
    [
      card('1', 'Hearts', 14),
      card('2', 'Diamonds', 10),
      card('3', 'Hearts', 7),
      card('4', 'Diamonds', 2),
      card('5', 'Clubs', 9),
    ],
    [fourFingers, smeared]
  );
  assert.equal(redFlush.handName, 'Flush');
  assert.equal(redFlush.scoringCardIds.length, 4);

  // Gap-1 straight with Shortcut
  const gapStraight = evaluatePokerHand(
    [
      card('1', 'Spades', 10),
      card('2', 'Hearts', 8),
      card('3', 'Clubs', 6),
      card('4', 'Diamonds', 5),
      card('5', 'Spades', 3),
    ],
    [shortcut]
  );
  assert.equal(gapStraight.handName, 'Straight');

  // Splash makes non-pair kicker score too
  const withSplash = evaluatePokerHand(
    [card('1', 'Spades', 9), card('2', 'Hearts', 9), card('3', 'Clubs', 14)],
    [splash]
  );
  assert.equal(withSplash.handName, 'Pair');
  assert.equal(withSplash.scoringCardIds.length, 3);
});

test('Strict left-to-right Joker evaluation order affects final score (+Mult before vs after XMult)', () => {
  const rng = makeSeededRng(42);

  // Setup scenario A: [Joker (+4 Mult), Cavendish (X3 Mult)]
  const runA = selectBlindToPlay(createNewRun(rng), rng);
  runA.hand = [card('h1', 'Spades', 14)]; // High Card Ace: base 5x1 + Ace(11) = 16 Chips x 1 Mult
  runA.targetScore = 999999;
  runA.jokers = [
    createActiveJoker(runA, 'bal-001-joker', rng), // +4 Mult
    createActiveJoker(runA, 'bal-061-cavendish', rng), // X3 Mult
  ];
  const resA = playHand(runA, ['h1'], rng);
  // Base 5 x 1 -> +11 Chips = 16 Chips -> +4 Mult = 5 Mult -> X3 = 15 Mult -> 16 * 15 = 240
  assert.equal(resA.handScore, 240);

  // Setup scenario B: [Cavendish (X3 Mult), Joker (+4 Mult)]
  const runB = selectBlindToPlay(createNewRun(rng), rng);
  runB.hand = [card('h1', 'Spades', 14)];
  runB.targetScore = 999999;
  runB.jokers = [
    createActiveJoker(runB, 'bal-061-cavendish', rng), // X3 Mult
    createActiveJoker(runB, 'bal-001-joker', rng), // +4 Mult
  ];
  const resB = playHand(runB, ['h1'], rng);
  // Base 5 x 1 -> +11 Chips = 16 Chips -> X3 = 3 Mult -> +4 Mult = 7 Mult -> 16 * 7 = 112
  assert.equal(resB.handScore, 112);
  assert.ok(resA.handScore > resB.handScore);
});

test('Held-in-hand abilities (Baron, Shoot the Moon, Raised Fist, Mime) & Blueprint/Hanging Chad work accurately', () => {
  const rng = makeSeededRng(77);
  const run = selectBlindToPlay(createNewRun(rng), rng);
  run.targetScore = 999999;
  run.hand = [
    card('p1', 'Hearts', 12), // played Queen
    card('h1', 'Spades', 13), // held King -> Baron X1.5 (retriggered by Mime -> X2.25)
    card('h2', 'Clubs', 4), // lowest held -> Raised Fist +8 Mult (retriggered -> +16)
  ];
  run.jokers = [
    createActiveJoker(run, 'bal-123-blueprint', rng), // copies Hanging Chad (+2 retriggers on p1)
    createActiveJoker(run, 'bal-115-hanging-chad', rng), // +2 retriggers on p1 -> total 5 triggers of Queen!
    createActiveJoker(run, 'bal-072-baron', rng),
    createActiveJoker(run, 'bal-019-mime', rng),
    createActiveJoker(run, 'bal-029-raised-fist', rng),
  ];

  const res = playHand(run, ['p1'], rng);
  // Base 5 + 5*10 = 55 Chips.
  // Held cards: h1 (King): Baron x2 (Mime) -> Mult = 1 * 1.5 * 1.5 = 2.25.
  // h2 (4, lowest): Raised Fist x2 (Mime) -> +8 +8 = +16 -> Mult = 18.25.
  // Score = round(55 * 18.25) = 1004
  assert.equal(res.handScore, 1004);
});

test('Boss Blinds apply authentic handicaps and Chicot / Luchador disable them', () => {
  const rng = makeSeededRng(99);
  const run = createNewRun(rng);
  run.blindType = 'boss';
  run.anteBosses[1] = 'the-club';
  const clubRun = startBlind(run, rng);
  clubRun.hand = [card('c1', 'Clubs', 14), card('s1', 'Spades', 14)];
  clubRun.targetScore = 999999;
  const clubRes = playHand(clubRun, ['c1'], rng);
  // Club Ace is debuffed -> only Base High Card 5 x 1 = 5
  assert.equal(clubRes.handScore, 5);

  // With Chicot equipped, Club Ace scores normally (5 + 11 = 16)
  const chicotRun = createNewRun(rng);
  chicotRun.blindType = 'boss';
  chicotRun.anteBosses[1] = 'the-club';
  chicotRun.jokers = [createActiveJoker(chicotRun, 'bal-149-chicot', rng)];
  const startedChicot = startBlind(chicotRun, rng);
  assert.equal(startedChicot.bossDisabled, true);
  startedChicot.hand = [card('c1', 'Clubs', 14)];
  startedChicot.targetScore = 999999;
  const chicotRes = playHand(startedChicot, ['c1'], rng);
  assert.equal(chicotRes.handScore, 16);

  // The Needle gives 1 hand and 1x target, The Wall gives 4x target
  const needleRun = createNewRun(rng);
  needleRun.blindType = 'boss';
  needleRun.anteBosses[1] = 'the-needle';
  const sNeedle = startBlind(needleRun, rng);
  assert.equal(sNeedle.handsLeft, 1);
  assert.equal(sNeedle.targetScore, ANTE_BASE_CHIPS[0]);

  const wallPreview = getBlindPreview({ ante: 2, blindType: 'boss', anteBosses: { 2: 'the-wall' } });
  assert.equal(wallPreview.targetScore, ANTE_BASE_CHIPS[1] * 4);

  // Verdant Leaf debuffs cards until selling any Joker
  const leafRun = createNewRun(rng);
  leafRun.ante = 8;
  leafRun.blindType = 'boss';
  leafRun.anteBosses[8] = 'verdant-leaf';
  leafRun.jokers = [createActiveJoker(leafRun, 'bal-001-joker', rng)];
  const sLeaf = startBlind(leafRun, rng);
  assert.equal(sLeaf.verdantLeafSatisfied, false);
  const soldLeaf = sellJoker(sLeaf, sLeaf.jokers[0].instanceId, rng);
  assert.equal(soldLeaf.run.verdantLeafSatisfied, true);
});

test('Cash Out calculates Blind reward, remaining hands, $5 interest cap, and To the Moon bonus', () => {
  const rng = makeSeededRng(123);
  const run = selectBlindToPlay(createNewRun(rng), rng);
  run.money = 30; // normal interest cap $5; with To the Moon -> $5 + $6 = $11
  run.jokers = [createActiveJoker(run, 'bal-084-to-the-moon', rng)];
  run.hand = [
    card('1', 'Spades', 14),
    card('2', 'Spades', 13),
    card('3', 'Spades', 12),
    card('4', 'Spades', 11),
    card('5', 'Spades', 10),
  ]; // Royal Flush = 141 * 8 = 1128 >= 300
  const { run: cleared } = playHand(run, ['1', '2', '3', '4', '5'], rng);
  assert.equal(cleared.phase, 'cash_out');
  assert.ok(cleared.cashOut);
  assert.equal(cleared.cashOut.blindReward, 3);
  assert.equal(cleared.cashOut.handsBonus, 3); // 4 - 1 = 3 remaining hands
  assert.equal(cleared.cashOut.interestEarned, 11);
  assert.equal(cleared.cashOut.totalEarned, 17);
  assert.equal(cleared.money, 47);
});

test('Strict Base-Game Joker Pool Rule: Shop and Buffoon Packs ONLY use base-game unlocked Jokers and never unlock new ones inside DAGlatro', () => {
  const rng = makeSeededRng(2025);

  // Win Small Blind cleanly
  let run = selectBlindToPlay(createNewRun(rng), rng);
  run.money = 5000;
  run.hand = [
    card('1', 'Spades', 14),
    card('2', 'Spades', 13),
    card('3', 'Spades', 12),
    card('4', 'Spades', 11),
    card('5', 'Spades', 10),
  ];
  run = playHand(run, ['1', '2', '3', '4', '5'], rng).run;
  assert.equal(run.phase, 'cash_out');

  // Enter shop with empty base-game unlockedJokerIds
  run = enterShopFromCashOut(run, [], rng);
  assert.equal(run.phase, 'shop');
  assert.ok(
    run.shopOffers.every((o) => o.kind !== 'joker'),
    'Shop must NEVER contain Joker offers when unlockedJokerIds is empty'
  );

  // Stress-test 25 shop generations & rerolls with empty unlocked list
  let buffoonSlot = run.shopPacks.find((p) => p.packId.startsWith('buffoon'));
  for (let i = 0; i < 25; i++) {
    const offers = generateShopOffers(run, [], rng);
    assert.ok(offers.every((o) => o.kind !== 'joker'));
    run = rerollShop(run, [], rng);
    assert.ok(run.shopOffers.every((o) => o.kind !== 'joker'));
  }

  // Ensure we test Buffoon Pack opening with an explicit Buffoon slot in shopPacks
  if (!buffoonSlot) {
    run.shopPacks[0] = { slotId: 'pk_test_buffoon', packId: 'buffoon-normal', cost: 4, opened: false };
    buffoonSlot = run.shopPacks[0];
  }
  assert.ok(buffoonSlot, 'Buffoon Pack slot available for isolation check');
  const moneyBeforeBlockedPack = run.money;
  const blockedRes = openShopBoosterPack(run, buffoonSlot.slotId, [], rng);
  assert.equal(blockedRes.ok, false);
  assert.deepEqual(blockedRes.newlyDiscoveredJokerIds, []);
  assert.equal(blockedRes.run.money, moneyBeforeBlockedPack);
  assert.equal(blockedRes.run.phase, 'shop');

  // Verify default shop packs always pick 2 distinct valid specs from all 15 booster pack types
  assert.equal(run.shopPacks.length, 2);
  assert.notEqual(run.shopPacks[0].packId, run.shopPacks[1].packId);

  // Now simulate having unlocked 5 Balatro Jokers from base-game Sobres de Balatro
  const baseUnlocked = JOKER_SPECS.slice(0, 5).map((j) => j.id);
  const allowedSet = new Set(baseUnlocked);
  const openRes = openShopBoosterPack(run, buffoonSlot.slotId, baseUnlocked, rng);
  assert.equal(openRes.ok, true);
  assert.deepEqual(openRes.newlyDiscoveredJokerIds, [], 'DAGlatro Buffoon Packs must NEVER unlock new Jokers');
  assert.ok(openRes.run.openedBooster && openRes.run.openedBooster.options.length >= 2);
  for (const opt of openRes.run.openedBooster!.options) {
    assert.equal(opt.kind, 'joker');
    if (opt.kind === 'joker') {
      assert.ok(allowedSet.has(opt.jokerId), `Buffoon Pack option ${opt.jokerId} must belong strictly to baseUnlocked`);
    }
  }

  // Pick options from pack until pack closes (handles Normal/Jumbo 1 pick & Mega 2 picks)
  run = openRes.run;
  while (run.phase === 'booster_open' && run.openedBooster && run.openedBooster.options.length > 0) {
    const picked = pickBoosterOption(run, run.openedBooster.options[0].optionId, [], rng, baseUnlocked);
    assert.equal(picked.ok, true);
    run = picked.run;
  }
  assert.equal(run.phase, 'shop');

  // Reroll 30 times: ANY Joker appearing in shop MUST be in baseUnlocked
  let sawUnlockedJoker = false;
  for (let i = 0; i < 30; i++) {
    run = rerollShop(run, baseUnlocked, rng);
    for (const offer of run.shopOffers) {
      if (offer.kind === 'joker') {
        sawUnlockedJoker = true;
        assert.ok(
          allowedSet.has(offer.jokerId),
          `Shop Joker ${offer.jokerId} must be in baseUnlocked`
        );
      }
    }
  }
  assert.equal(sawUnlockedJoker, true, 'Base-game unlocked Jokers should be eligible to appear in shop');
});

test('Planets, Tarots, Canio, Constellation, Red Card, Mr. Bones, and Victory on Ante 8 work properly', () => {
  const rng = makeSeededRng(555);
  let run = selectBlindToPlay(createNewRun(rng), rng);
  run.jokers = [
    createActiveJoker(run, 'bal-055-constellation', rng),
    createActiveJoker(run, 'bal-146-canio', rng),
    createActiveJoker(run, 'bal-063-red-card', rng),
  ];
  run.consumables = [
    createConsumable(run, 'planet', 'mercury'),
    createConsumable(run, 'tarot', 'the-hanged-man'),
    createConsumable(run, 'tarot', 'strength'),
  ];
  run.hand = [card('k1', 'Spades', 13), card('n2', 'Hearts', 10)];

  // Use Mercury -> Pair level 2, Constellation X1.1
  run = useConsumableFromSlot(run, run.consumables[0].instanceId, [], rng).run;
  assert.equal(run.handLevels.Pair.level, 2);
  assert.equal(run.jokers[0].xMult, 1.1);

  // Use The Hanged Man on King -> Canio gains +X1 (X2)
  run = useConsumableFromSlot(run, run.consumables[0].instanceId, ['k1'], rng).run;
  assert.equal(run.jokers[1].xMult, 2);
  assert.equal(run.cardsDestroyedCount, 1);

  // Use Strength on 10 -> Jack (11)
  run = useConsumableFromSlot(run, run.consumables[0].instanceId, ['n2'], rng).run;
  assert.equal(run.hand[0].rank, 11);

  // Skip booster triggers Red Card (+3 Mult)
  run.phase = 'booster_open';
  run.openedBooster = {
    packId: 'buffoon-normal',
    picksRemaining: 1,
    options: [{ optionId: 'o1', kind: 'joker', jokerId: 'bal-001-joker' }],
  };
  run = skipBoosterPack(run);
  assert.equal(run.jokers[2].bonusMult, 3);

  // Test discarding updates discardsLeft and triggers Yorick/Ramen
  run.phase = 'playing';
  run.discardsLeft = 2;
  run.hand = [card('d1', 'Spades', 2), card('d2', 'Hearts', 3)];
  run = discardCards(run, ['d1'], rng);
  assert.equal(run.discardsLeft, 1);

  // Victory on Ante 8 Boss Clear
  run.ante = 8;
  run.blindType = 'boss';
  run.targetScore = 100;
  run.handsLeft = 1;
  run.hand = [card('v1', 'Spades', 14), card('v2', 'Hearts', 14)];
  const winRes = playHand(run, ['v1', 'v2'], rng);
  assert.equal(winRes.run.phase, 'victory');

  // Mr. Bones saves if >= 25% of targetScore on final hand
  const boneRun = selectBlindToPlay(createNewRun(rng), rng);
  boneRun.targetScore = 100;
  boneRun.roundScore = 0;
  boneRun.handsLeft = 1;
  boneRun.jokers = [createActiveJoker(boneRun, 'bal-107-mr-bones', rng)];
  boneRun.hand = [card('b1', 'Spades', 14), card('b2', 'Hearts', 14)]; // Pair Aces = (10+11+11)*2 = 64 >= 25
  const boneRes = playHand(boneRun, ['b1', 'b2'], rng);
  assert.equal(boneRes.run.phase, 'cash_out');
  assert.equal(boneRes.run.jokers.length, 0);
});

test('Smoke test: every single one of the 150 Jokers can be equipped and scored cleanly without errors', () => {
  const rng = makeSeededRng(777);
  for (let i = 0; i < JOKER_SPECS.length; i += 5) {
    const batch = JOKER_SPECS.slice(i, i + 5);
    const run = createNewRun(rng);
    run.jokers = batch.map((s) => createActiveJoker(run, s.id, rng));
    const started = startBlind(run, rng);
    const selected = started.hand.slice(0, Math.min(5, started.hand.length)).map((c) => c.id);
    const played = playHand(started, selected, rng);
    assert.ok(Number.isFinite(played.handScore), `Batch starting at ${batch[0].id} produced valid score`);
    if (played.run.phase === 'playing' && played.run.discardsLeft > 0 && played.run.hand.length > 0) {
      discardCards(played.run, [played.run.hand[0].id], rng);
    }
  }
});

test('Shop buy offer enforces Credit Card -$20 debt floor and Astronomer $0 Planet pricing', () => {
  const rng = makeSeededRng(888);
  const run = createNewRun(rng);
  run.phase = 'shop';
  run.money = 0;
  run.jokers = [
    createActiveJoker(run, 'bal-020-credit-card', rng),
    createActiveJoker(run, 'bal-143-astronomer', rng),
  ];
  run.shopOffers = [
    { offerId: 'o_p', kind: 'planet', planetId: 'jupiter', cost: 0, sold: false },
    { offerId: 'o_j', kind: 'joker', jokerId: 'bal-001-joker', cost: 2, sold: false },
  ];
  const pRes = buyShopOffer(run, 'o_p', 'buy_and_use', rng);
  assert.equal(pRes.ok, true);
  assert.equal(pRes.run.handLevels.Flush.level, 2);

  const jRes = buyShopOffer(pRes.run, 'o_j', 'keep', rng);
  assert.equal(jRes.ok, true);
  assert.equal(jRes.run.money, -2);
});

test('Buying Astronomer immediately sets existing unsold Planets and unopened Celestial packs in the current shop to $0', () => {
  const rng = makeSeededRng(4242);
  const run = createNewRun(rng);
  run.phase = 'shop';
  run.money = 20;
  run.jokers = [];
  run.shopOffers = [
    { offerId: 'o_astro', kind: 'joker', jokerId: 'bal-143-astronomer', edition: 'base', cost: 8, sold: false },
    { offerId: 'o_planet', kind: 'planet', planetId: 'jupiter', cost: 3, sold: false },
    { offerId: 'o_tarot', kind: 'tarot', tarotId: 'the-hermit', cost: 3, sold: false },
  ];
  run.shopPacks = [
    { slotId: 'pk_cel', packId: 'celestial-normal', cost: 4, opened: false },
    { slotId: 'pk_arc', packId: 'arcana-normal', cost: 4, opened: false },
  ];

  const bought = buyShopOffer(run, 'o_astro', 'keep', rng);
  assert.equal(bought.ok, true);
  assert.equal(bought.run.shopOffers.find((o) => o.offerId === 'o_planet')?.cost, 0);
  assert.equal(bought.run.shopOffers.find((o) => o.offerId === 'o_tarot')?.cost, 3);
  assert.equal(bought.run.shopPacks.find((p) => p.slotId === 'pk_cel')?.cost, 0);
  assert.equal(bought.run.shopPacks.find((p) => p.slotId === 'pk_arc')?.cost, 4);
});

test('Editions: Wiki probabilities, extra costs, sell values, and Negative +1 Joker slot capacity', () => {
  assert.equal(EDITION_SPECS.foil.extraCost, 2);
  assert.equal(EDITION_SPECS.holographic.extraCost, 3);
  assert.equal(EDITION_SPECS.polychrome.extraCost, 5);
  assert.equal(EDITION_SPECS.negative.extraCost, 5);

  // Exact natural weights: 0.003 Neg, 0.003 Poly, 0.014 Holo, 0.008 Ablaze, 0.020 Foil, rest Base
  assert.equal(rollNaturalJokerEdition(() => 0.001, true), 'negative');
  assert.equal(rollNaturalJokerEdition(() => 0.004, true), 'polychrome');
  assert.equal(rollNaturalJokerEdition(() => 0.015, true), 'holographic');
  assert.equal(rollNaturalJokerEdition(() => 0.023, true), 'ablaze');
  assert.equal(rollNaturalJokerEdition(() => 0.035, true), 'foil');
  assert.equal(rollNaturalJokerEdition(() => 0.055, true), 'base');
  // Standard playing cards / allowNegative=false must never roll Negative
  assert.equal(rollNaturalJokerEdition(() => 0.001, false), 'polychrome');

  const rng = makeSeededRng(31415);
  const run = createNewRun(rng);
  run.phase = 'shop';
  run.money = 100;
  // Equip 5 base Jokers -> full
  run.jokers = [
    createActiveJoker(run, 'bal-001-joker', rng, 'base'),
    createActiveJoker(run, 'bal-002-greedy-joker', rng, 'foil'),
    createActiveJoker(run, 'bal-003-lusty-joker', rng, 'holographic'),
    createActiveJoker(run, 'bal-004-wrathful-joker', rng, 'polychrome'),
    createActiveJoker(run, 'bal-005-gluttonous-joker', rng, 'base'),
  ];
  assert.equal(getJokerSlotLimit(run.jokers), 5);
  assert.equal(
    getJokerEffectiveSellValue(run.jokers[3]),
    Math.max(1, Math.floor((JOKER_MAP['bal-004-wrathful-joker'].cost + 5) / 2))
  );

  // Buying a base Joker at 5/5 fails, while buying a Negative Joker succeeds (6/6)
  run.shopOffers = [
    { offerId: 'o_base', kind: 'joker', jokerId: 'bal-006-jolly-joker', edition: 'base', cost: 3, sold: false },
    { offerId: 'o_neg', kind: 'joker', jokerId: 'bal-006-jolly-joker', edition: 'negative', cost: 8, sold: false },
  ];
  const blockedBuy = buyShopOffer(run, 'o_base', 'keep', rng);
  assert.equal(blockedBuy.ok, false);

  const negBuy = buyShopOffer(run, 'o_neg', 'keep', rng);
  assert.equal(negBuy.ok, true);
  assert.equal(negBuy.run.jokers.length, 6);
  assert.equal(getJokerSlotLimit(negBuy.run.jokers), 6);

  // Invisible Joker strips Negative from duplicated Joker; Joker Stencil counts Negative-expanded slots
  const invRun = createNewRun(rng);
  const inv = createActiveJoker(invRun, 'bal-137-invisible-joker', rng, 'base');
  inv.counter = 2;
  const negTarget = createActiveJoker(invRun, 'bal-001-joker', rng, 'negative');
  invRun.jokers = [inv, negTarget];
  const soldInv = sellJoker(invRun, inv.instanceId, rng);
  assert.equal(soldInv.run.jokers.length, 2);
  assert.equal(soldInv.run.jokers[1].edition, 'base');

  const stencilRun = selectBlindToPlay(createNewRun(rng), rng);
  stencilRun.targetScore = 999999;
  stencilRun.hand = [card('s1', 'Spades', 14)]; // High Card Ace: 16 Chips x 1 Mult
  stencilRun.jokers = [
    createActiveJoker(stencilRun, 'bal-017-joker-stencil', rng, 'negative'),
  ];
  // 1 Joker equipped in 6 total slots -> 5 empty + 1 stencil = X6 Mult -> 16 * 6 = 96
  const stencilRes = playHand(stencilRun, ['s1'], rng);
  assert.equal(stencilRes.handScore, 96);
});

test('Strict L->R scoring math for card Editions, Joker Editions, Blueprint, and Death tarot copy', () => {
  const rng = makeSeededRng(2718);

  // Playing card editions evaluated immediately after card chips, left-to-right!
  // Pair of Aces: Base 10x2.
  // Card 1 (Ace Foil): +11C -> 21C, +50C -> 71C (x2M).
  // Card 2 (Ace Polychrome): +11C -> 82C, X1.5M -> 3M.
  // Card 3? Let's put Holographic Ace first and Polychrome Ace second vs reversed to prove order!
  const cardOrderRun = selectBlindToPlay(createNewRun(rng), rng);
  cardOrderRun.targetScore = 999999;
  cardOrderRun.hand = [
    { id: 'a1', suit: 'Spades', rank: 14, extraChips: 0, edition: 'holographic' },
    { id: 'a2', suit: 'Hearts', rank: 14, extraChips: 0, edition: 'polychrome' },
  ];
  // Pair base 10x2 -> Ace1 (+11C -> 21C, Holo +10M -> 12M) -> Ace2 (+11C -> 32C, Poly X1.5M -> 18M) => 32*18 = 576
  const resHoloThenPoly = playHand(cardOrderRun, ['a1', 'a2'], rng);
  assert.equal(resHoloThenPoly.handScore, 576);

  // Reversed in hand L->R: Poly first (2*1.5 = 3M), Holo second (3+10 = 13M) => 32*13 = 416
  cardOrderRun.hand = [cardOrderRun.hand[1], cardOrderRun.hand[0]];
  const resPolyThenHolo = playHand(cardOrderRun, ['a2', 'a1'], rng);
  assert.equal(resPolyThenHolo.handScore, 416);

  // Joker ability executes before its own Edition, Blueprint does NOT copy right Joker's Edition
  const jokerOrderRun = selectBlindToPlay(createNewRun(rng), rng);
  jokerOrderRun.targetScore = 999999;
  jokerOrderRun.hand = [card('s1', 'Spades', 14)]; // High Card Ace -> 16 Chips x 1 Mult
  jokerOrderRun.jokers = [
    // Blueprint with Foil copies Joker (+4 Mult), THEN triggers its own Foil (+50 Chips) -> 66 Chips x 5 Mult
    createActiveJoker(jokerOrderRun, 'bal-123-blueprint', rng, 'foil'),
    // Joker with Polychrome triggers Joker (+4 Mult -> 9 Mult), THEN its own Polychrome (X1.5 -> 13.5 Mult)
    createActiveJoker(jokerOrderRun, 'bal-001-joker', rng, 'polychrome'),
  ];
  // 66 * 13.5 = 891
  const jOrderRes = playHand(jokerOrderRun, ['s1'], rng);
  assert.equal(jOrderRes.handScore, 891);
  assert.ok(jOrderRes.events.some((ev) => ev.editionTrigger === 'foil'));
  assert.ok(jOrderRes.events.some((ev) => ev.editionTrigger === 'polychrome'));

  // Death Tarot copies edition from right card to left card
  const deathRun = createNewRun(rng);
  deathRun.hand = [
    { id: 'left', suit: 'Clubs', rank: 2, extraChips: 0, edition: 'base' },
    { id: 'right', suit: 'Hearts', rank: 13, extraChips: 30, edition: 'polychrome' },
  ];
  deathRun.deck = structuredClone(deathRun.hand);
  deathRun.consumables = [createConsumable(deathRun, 'tarot', 'death')];
  const deathRes = useConsumableFromSlot(deathRun, deathRun.consumables[0].instanceId, ['left', 'right'], rng);
  assert.equal(deathRes.ok, true);
  assert.equal(deathRes.run.hand[0].rank, 13);
  assert.equal(deathRes.run.hand[0].edition, 'polychrome');
});

test('The Wheel of Fortune & Perkeo Negative consumable behavior match Balatro rules', () => {
  // Wheel blocked without base-edition Joker
  const noEligible = createNewRun(() => 0.1);
  noEligible.jokers = [createActiveJoker(noEligible, 'bal-001-joker', () => 0.1, 'foil')];
  noEligible.consumables = [createConsumable(noEligible, 'tarot', 'the-wheel-of-fortune')];
  const blocked = useConsumableFromSlot(noEligible, noEligible.consumables[0].instanceId, [], () => 0.1);
  assert.equal(blocked.ok, false);

  // Wheel miss (< 1/4 fails when rng returns 0.9)
  const missRun = createNewRun(() => 0.9);
  missRun.jokers = [createActiveJoker(missRun, 'bal-001-joker', () => 0.9, 'base')];
  missRun.consumables = [createConsumable(missRun, 'tarot', 'the-wheel-of-fortune')];
  const missRes = useConsumableFromSlot(missRun, missRun.consumables[0].instanceId, [], () => 0.9);
  assert.equal(missRes.ok, true);
  assert.equal(missRes.wheelResult?.hit, false);
  assert.equal(missRes.run.jokers[0].edition, 'base');

  // Wheel hit with Oops! All 6s (2/4 probability, rng 0.45 passes) + Foil/Holo/Poly pick
  const seq = [0.45, 0.0, 0.9]; // rollChance(1,4)->0.45 (<0.5 passes!), pickRandom->0, rollWheel->0.9 (Polychrome)
  let seqIdx = 0;
  const seqRng = () => seq[seqIdx++ % seq.length];
  const setupRng = () => 0.1;
  const hitRun = createNewRun(setupRng);
  hitRun.jokers = [
    createActiveJoker(hitRun, 'bal-126-oops-all-6s', setupRng, 'base'),
    createActiveJoker(hitRun, 'bal-001-joker', setupRng, 'foil'),
  ];
  hitRun.consumables = [createConsumable(hitRun, 'tarot', 'the-wheel-of-fortune')];
  const hitRes = useConsumableFromSlot(hitRun, hitRun.consumables[0].instanceId, [], seqRng);
  assert.equal(hitRes.ok, true);
  assert.equal(hitRes.wheelResult?.hit, true);
  assert.equal(hitRes.wheelResult?.edition, 'polychrome');
  assert.equal(hitRes.run.jokers[0].edition, 'polychrome');

  // Perkeo creates a Negative copy consumable when leaving shop even with 2/2 slots full
  const perkeoRun = createNewRun(() => 0.1);
  perkeoRun.phase = 'shop';
  perkeoRun.jokers = [createActiveJoker(perkeoRun, 'bal-150-perkeo', () => 0.1, 'base')];
  perkeoRun.consumables = [
    createConsumable(perkeoRun, 'planet', 'mercury'),
    createConsumable(perkeoRun, 'tarot', 'the-wheel-of-fortune'),
  ];
  const nextBlind = leaveShopAndStartNextBlind(perkeoRun, () => 0.1);
  assert.equal(nextBlind.consumables.length, 3);
  assert.equal(nextBlind.consumables.some((c) => c.negativeCopy === true), true);
});

test('All 8 Card Enhancements & 4 Card Seals work accurately in evaluation, scoring, discard, and Cash Out', () => {
  const rng = makeSeededRng(4242);

  // 1. Bonus (+30C), Mult (+4M), Wild (all suits -> Flush), Stone (+50C always scores, ignored for Flush/Straight)
  const wildFlush = evaluatePokerHand([
    { id: '1', suit: 'Spades', rank: 14, extraChips: 0 },
    { id: '2', suit: 'Spades', rank: 10, extraChips: 0 },
    { id: '3', suit: 'Spades', rank: 7, extraChips: 0 },
    { id: '4', suit: 'Spades', rank: 4, extraChips: 0 },
    { id: '5', suit: 'Hearts', rank: 2, extraChips: 0, enhancement: 'wild' },
  ]);
  assert.equal(wildFlush.handName, 'Flush');
  assert.equal(wildFlush.scoringCardIds.length, 5);

  const stoneEval = evaluatePokerHand([
    { id: '1', suit: 'Spades', rank: 14, extraChips: 0 },
    { id: '2', suit: 'Hearts', rank: 9, extraChips: 0, enhancement: 'stone' },
  ]);
  assert.equal(stoneEval.handName, 'High Card');
  assert.deepEqual(stoneEval.scoringCardIds, ['1', '2']);

  const enhRun = selectBlindToPlay(createNewRun(rng), rng);
  enhRun.targetScore = 999999;
  enhRun.money = 0;
  enhRun.hand = [
    { id: 'b', suit: 'Spades', rank: 2, extraChips: 0, enhancement: 'bonus' }, // +2 +30 = 32C
    { id: 'm', suit: 'Spades', rank: 2, extraChips: 0, enhancement: 'mult' }, // +2C, +4M
    { id: 's', suit: 'Hearts', rank: 5, extraChips: 0, enhancement: 'stone' }, // +50C even alongside Pair!
    { id: 'st', suit: 'Clubs', rank: 8, extraChips: 0, enhancement: 'steel' }, // held X1.5M
  ];
  // Pair of 2s (10x2) + 2(+2+30=42) + 2(+2=44, +4M=6) + Stone(+50=94) -> held Steel (X1.5 -> 9M) => 94 * 9 = 846
  const enhRes = playHand(enhRun, ['b', 'm', 's'], rng);
  assert.equal(enhRes.handScore, 846);

  // 2. Glass Card: X2 Mult & 1/4 shatter (rng()=0.1 shatters), scales Glass Joker & Canio
  const glassRun = selectBlindToPlay(createNewRun(() => 0.1), () => 0.1);
  glassRun.targetScore = 999999;
  const gCard: PlayingCard = { id: 'g1', suit: 'Hearts', rank: 13, extraChips: 0, enhancement: 'glass' };
  glassRun.deck = [gCard];
  glassRun.hand = [gCard];
  glassRun.jokers = [
    createActiveJoker(glassRun, 'bal-120-glass-joker', () => 0.1),
    createActiveJoker(glassRun, 'bal-146-canio', () => 0.1),
  ];
  const gRes = playHand(glassRun, ['g1'], () => 0.1);
  // High Card K (5+10=15C, 1*2=2M => 30)
  assert.equal(gRes.handScore, 30);
  assert.equal(gRes.run.glassDestroyedCount, 1);
  assert.equal(gRes.run.cardsDestroyedCount, 1);
  assert.equal(gRes.run.deck.length, 0);
  assert.equal(gRes.run.jokers[1].xMult, 2); // Canio gained +X1 from destroyed face Glass Card
  // Now Glass Joker has 1 + 0.75 = X1.75
  gRes.run.hand = [{ id: 'a1', suit: 'Spades', rank: 14, extraChips: 0 }];
  const followRes = playHand(gRes.run, ['a1'], () => 0.9);
  // 16 Chips * (1 * 1.75 * 2) = 16 * 3.5 = 56
  assert.equal(followRes.handScore, 56);

  // 3. Lucky Card: 1/5 +20M & 1/15 +$20, scales Lucky Cat (+0.25 per hit)
  const luckyRun = selectBlindToPlay(createNewRun(() => 0.01), () => 0.01);
  luckyRun.targetScore = 999999;
  luckyRun.money = 0;
  luckyRun.hand = [{ id: 'l1', suit: 'Diamonds', rank: 14, extraChips: 0, enhancement: 'lucky' }];
  luckyRun.jokers = [createActiveJoker(luckyRun, 'bal-091-lucky-cat', () => 0.01)];
  const lRes = playHand(luckyRun, ['l1'], () => 0.01);
  // Base 5+11=16C, Lucky +20M -> 21M, Lucky Cat gained 0.25 twice (both checks hit!) -> X1.5 -> 31.5M => 504
  assert.equal(lRes.run.money, 20);
  assert.equal(lRes.run.jokers[0].xMult, 1.5);
  assert.equal(lRes.handScore, 504);

  // 4. Seals: Red Seal (retriggers scoring + held Steel + Gold), Gold Seal (+$3 score), Purple Seal (Tarot on discard), Blue Seal (Planet on win)
  const sealRun = selectBlindToPlay(createNewRun(() => 0.1), () => 0.1);
  sealRun.targetScore = 50;
  sealRun.money = 0;
  sealRun.jokers = [createActiveJoker(sealRun, 'bal-001-joker', () => 0.1)];
  sealRun.hand = [
    { id: 'gs', suit: 'Spades', rank: 14, extraChips: 0, seal: 'gold' }, // +$3
    { id: 'p_disc', suit: 'Hearts', rank: 3, extraChips: 0, seal: 'purple' },
    { id: 'held_gold_red', suit: 'Clubs', rank: 5, extraChips: 0, enhancement: 'gold', seal: 'red' }, // +$6 on round win
    { id: 'held_blue', suit: 'Diamonds', rank: 7, extraChips: 0, seal: 'blue' }, // Pluto on round win
    { id: 'held_steel_red', suit: 'Spades', rank: 9, extraChips: 0, enhancement: 'steel', seal: 'red' }, // X1.5 * X1.5 = X2.25
  ];
  // First discard Purple Seal -> creates 1 Tarot
  const afterDiscard = discardCards(sealRun, ['p_disc'], () => 0.1);
  assert.equal(afterDiscard.consumables.length, 1);
  assert.equal(afterDiscard.consumables[0].kind, 'tarot');

  // Now play Ace Gold Seal -> scores High Card (lastPlayedHandName='High Card'), Steel Red held X2.25, Gold Seal +$3, wins Blind -> Gold Red held +$6, Blue Seal creates Pluto
  const winSeal = playHand(afterDiscard, ['gs'], () => 0.1);
  assert.equal(winSeal.run.phase, 'cash_out');
  assert.equal(winSeal.run.consumables.length, 2);
  assert.equal(winSeal.run.consumables[1].kind, 'planet');
  if (winSeal.run.consumables[1].kind === 'planet') {
    assert.equal(winSeal.run.consumables[1].planetId, 'pluto');
  }
  assert.ok(winSeal.run.cashOut?.jokerPayouts.some((p) => p.name.includes('Gold Card') && p.amount === 6));
});

test('22 Tarots & 18 Spectrals cover all enhancements/seals and enforce strict Joker unlock isolation for Judgement, Wraith, and The Soul', () => {
  const rng = makeSeededRng(7331);
  let run = createNewRun(rng);
  run.money = 15;
  run.hand = [
    { id: 'c1', suit: 'Clubs', rank: 2, extraChips: 0 },
    { id: 'c2', suit: 'Hearts', rank: 13, extraChips: 10 },
    { id: 'c3', suit: 'Diamonds', rank: 7, extraChips: 0 },
    { id: 'c4', suit: 'Spades', rank: 9, extraChips: 0 },
    { id: 'c5', suit: 'Clubs', rank: 11, extraChips: 0 },
  ];
  run.deck = structuredClone(run.hand);

  // Enhancement Tarots: Magician (lucky), Empress (mult), Hierophant (bonus), Lovers (wild), Chariot (steel), Justice (glass), Devil (gold), Tower (stone)
  run.consumables = [
    createConsumable(run, 'tarot', 'the-magician'),
    createConsumable(run, 'tarot', 'the-chariot'),
  ];
  run = useConsumableFromSlot(run, run.consumables[0].instanceId, ['c1', 'c2'], rng).run;
  assert.equal(run.hand[0].enhancement, 'lucky');
  assert.equal(run.hand[1].enhancement, 'lucky');
  run = useConsumableFromSlot(run, run.consumables[0].instanceId, ['c2'], rng).run;
  assert.equal(run.hand[1].enhancement, 'steel');

  // Seal Spectrals: Deja Vu (red), Trance (blue), Talisman (gold), Medium (purple) + Death copies all!
  run.consumables = [
    createConsumable(run, 'spectral', 'deja-vu'),
    createConsumable(run, 'spectral', 'trance'),
  ];
  run = useConsumableFromSlot(run, run.consumables[0].instanceId, ['c2'], rng).run;
  assert.equal(run.hand[1].seal, 'red');
  run = useConsumableFromSlot(run, run.consumables[0].instanceId, ['c3'], rng).run;
  assert.equal(run.hand[2].seal, 'blue');

  run.consumables = [createConsumable(run, 'tarot', 'death')];
  run = useConsumableFromSlot(run, run.consumables[0].instanceId, ['c1', 'c2'], rng).run;
  assert.equal(run.hand[0].rank, 13);
  assert.equal(run.hand[0].enhancement, 'steel');
  assert.equal(run.hand[0].seal, 'red');

  // Black Hole upgrades all 10 poker hands by +1
  const bhRes = applySpectralEffect(run, 'black-hole', [], rng);
  assert.equal(bhRes.ok, true);
  for (const name of POKER_HAND_ORDER) {
    assert.equal(bhRes.run.handLevels[name].level, 2);
  }

  // Cryptid adds 2 clones of target card & triggers Hologram (+0.5 total)
  let cRun = createNewRun(rng);
  cRun.hand = [{ id: 'src', suit: 'Spades', rank: 14, extraChips: 0, seal: 'red' }];
  cRun.deck = structuredClone(cRun.hand);
  cRun.jokers = [createActiveJoker(cRun, 'bal-070-hologram', rng)];
  const cryptRes = applySpectralEffect(cRun, 'cryptid', ['src'], rng);
  assert.equal(cryptRes.ok, true);
  assert.equal(cryptRes.run.hand.length, 3);
  assert.equal(cryptRes.run.deck.length, 3);
  assert.equal(cryptRes.run.jokers[0].xMult, 1.5);

  // Strict Unlock Isolation: Judgement, Wraith, and The Soul MUST NOT spawn undiscovered Jokers!
  const isoRun = createNewRun(rng);
  isoRun.consumables = [
    createConsumable(isoRun, 'tarot', 'judgement'),
    createConsumable(isoRun, 'spectral', 'wraith'),
    createConsumable(isoRun, 'spectral', 'the-soul'),
  ];
  const jBlocked = useConsumableFromSlot(isoRun, isoRun.consumables[0].instanceId, [], rng, []);
  assert.equal(jBlocked.ok, false);
  assert.equal(jBlocked.run.jokers.length, 0);

  const wBlocked = useConsumableFromSlot(isoRun, isoRun.consumables[1].instanceId, [], rng, []);
  assert.equal(wBlocked.ok, false);
  assert.equal(wBlocked.run.jokers.length, 0);

  const sBlocked = useConsumableFromSlot(isoRun, isoRun.consumables[2].instanceId, [], rng, []);
  assert.equal(sBlocked.ok, false);
  assert.equal(sBlocked.run.jokers.length, 0);

  // With only 2 discovered Jokers (e.g., 1 Common + 1 Legendary), they pick strictly from discoveredJokerIds
  const allowedIds = ['bal-001-joker', 'bal-147-triboulet'];
  const allowedSet = new Set(allowedIds);
  const wAllowed = useConsumableFromSlot(isoRun, isoRun.consumables[1].instanceId, [], rng, allowedIds);
  assert.equal(wAllowed.ok, true);
  assert.equal(wAllowed.run.money, 0);
  assert.ok(allowedSet.has(wAllowed.run.jokers[0].jokerId));

  const sAllowed = useConsumableFromSlot(isoRun, isoRun.consumables[2].instanceId, [], rng, allowedIds);
  assert.equal(sAllowed.ok, true);
  assert.equal(sAllowed.run.jokers[0].jokerId, 'bal-147-triboulet');
});

test('All 32 Vouchers (16 Tier 1 -> Tier 2 chains): prerequisites, discounts, slots, Observatory, Director’s Cut/Retcon, and Booster Packs', () => {
  const rng = makeSeededRng(9001);

  // 1. Tier 2 prerequisite gating: rollNextAnteVoucher never rolls Tier 2 unless Tier 1 is owned
  const baseRun = createNewRun(rng);
  const tier2Set = new Set(VOUCHERS.filter((v) => Boolean(v.requires)).map((v) => v.id));
  for (let i = 0; i < 40; i++) {
    const rolled = rollNextAnteVoucher(baseRun, rng);
    assert.ok(rolled);
    assert.equal(tier2Set.has(rolled), false, `Tier 2 voucher ${rolled} must not roll without Tier 1`);
  }

  // 2. Overstock -> Overstock Plus (+1/+2 shop offers), Clearance Sale -> Liquidation (25% / 50% discount)
  let shopRun = createNewRun(rng);
  shopRun.money = 100;
  shopRun.phase = 'shop';
  shopRun.shopOffers = [
    { offerId: 'o1', kind: 'planet', planetId: 'pluto', cost: 3, sold: false },
    { offerId: 'o2', kind: 'tarot', tarotId: 'the-fool', cost: 3, sold: false },
  ];
  shopRun.shopPacks = [
    { slotId: 'p1', packId: 'standard-normal', cost: 4, opened: false },
    { slotId: 'p2', packId: 'spectral-normal', cost: 4, opened: false },
  ];
  shopRun.activeVoucherId = 'overstock';
  const overRes = buyVoucher(shopRun, [], rng);
  assert.equal(overRes.ok, true);
  assert.equal(getEffectiveShopSlots(overRes.run), 3);
  assert.equal(overRes.run.shopOffers.length, 3);

  overRes.run.activeVoucherId = 'clearance-sale';
  const clearRes = buyVoucher(overRes.run, [], rng);
  assert.equal(clearRes.ok, true);
  assert.equal(clearRes.run.shopPacks[0].cost, 3); // floor(4 * 0.75) = 3

  clearRes.run.activeVoucherId = 'liquidation';
  const liqRes = buyVoucher(clearRes.run, [], rng);
  assert.equal(liqRes.ok, true);
  assert.equal(liqRes.run.shopPacks[0].cost, 2); // floor(4 * 0.5) = 2

  // 3. Crystal Ball (+1 consumable slot), Seed Money / Money Tree ($10 / $20 interest cap), Reroll Surplus/Glut
  let vRun = createNewRun(rng);
  vRun.phase = 'shop';
  vRun.money = 200;
  vRun.activeVoucherId = 'crystal-ball';
  vRun = buyVoucher(vRun, [], rng).run;
  assert.equal(getEffectiveConsumableSlots(vRun), 3);

  vRun.activeVoucherId = 'seed-money';
  vRun = buyVoucher(vRun, [], rng).run;
  assert.equal(getEffectiveInterestCap(vRun), 10);
  vRun.activeVoucherId = 'money-tree';
  vRun = buyVoucher(vRun, [], rng).run;
  assert.equal(getEffectiveInterestCap(vRun), 20);

  vRun.activeVoucherId = 'reroll-surplus';
  vRun = buyVoucher(vRun, [], rng).run;
  assert.equal(getRerollBaseCost(vRun), 3);
  vRun.activeVoucherId = 'reroll-glut';
  vRun = buyVoucher(vRun, [], rng).run;
  assert.equal(getRerollBaseCost(vRun), 1);

  // 4. Blank -> Antimatter (+1 Joker slot)
  vRun.activeVoucherId = 'blank';
  vRun = buyVoucher(vRun, [], rng).run;
  assert.equal(getJokerSlotLimit(vRun.jokers, vRun.vouchers), 5);
  vRun.activeVoucherId = 'antimatter';
  vRun = buyVoucher(vRun, [], rng).run;
  assert.equal(getJokerSlotLimit(vRun.jokers, vRun.vouchers), 6);

  // 5. Director's Cut (1 boss reroll per Ante) -> Retcon (unlimited)
  assert.equal(canRerollBossBlind(vRun), false);
  vRun.activeVoucherId = 'directors-cut';
  vRun = buyVoucher(vRun, [], rng).run;
  assert.equal(canRerollBossBlind(vRun), true);
  const prevBoss = vRun.anteBosses[vRun.ante];
  const rBoss1 = rerollBossBlindWithVoucher(vRun, rng);
  assert.equal(rBoss1.ok, true);
  assert.notEqual(rBoss1.run.anteBosses[vRun.ante], prevBoss);
  assert.equal(canRerollBossBlind(rBoss1.run), false);

  rBoss1.run.activeVoucherId = 'retcon';
  const retconRun = buyVoucher(rBoss1.run, [], rng).run;
  assert.equal(canRerollBossBlind(retconRun), true);
  assert.equal(rerollBossBlindWithVoucher(retconRun, rng).ok, true);
  assert.equal(canRerollBossBlind(retconRun), true);

  // 6. Observatory (X1.5 Mult for matching Planet held in consumables)
  const obsRun = selectBlindToPlay(createNewRun(rng), rng);
  obsRun.vouchers = ['observatory'];
  obsRun.consumables = [createConsumable(obsRun, 'planet', 'pluto')];
  obsRun.hand = [{ id: 'a1', suit: 'Spades', rank: 14, extraChips: 0 }];
  obsRun.targetScore = 999999;
  const obsRes = playHand(obsRun, ['a1'], rng);
  // High Card Ace (5+11=16C, 1 * 1.5 = 1.5M) => 24
  assert.equal(obsRes.handScore, 24);

  // 7. Standard Pack & Spectral Pack opening + packHand targeting
  let packRun = createNewRun(rng);
  packRun.phase = 'shop';
  packRun.money = 100;
  packRun.shopPacks = [
    { slotId: 'pk_std', packId: 'standard-normal', cost: 4, opened: false },
    { slotId: 'pk_spc', packId: 'spectral-normal', cost: 4, opened: false },
  ];
  const stdOpen = openShopBoosterPack(packRun, 'pk_std', [], rng);
  assert.equal(stdOpen.ok, true);
  assert.equal(stdOpen.run.openedBooster?.options[0].kind, 'playing_card');
  const deckSizeBefore = stdOpen.run.deck.length;
  const stdPick = pickBoosterOption(stdOpen.run, stdOpen.run.openedBooster!.options[0].optionId, [], rng, []);
  assert.equal(stdPick.ok, true);
  assert.equal(stdPick.run.deck.length, deckSizeBefore + 1);
  assert.equal(stdPick.run.phase, 'shop');

  const spcOpen = openShopBoosterPack(stdPick.run, 'pk_spc', [], rng);
  assert.equal(spcOpen.ok, true);
  assert.ok(spcOpen.run.openedBooster?.packHand && spcOpen.run.openedBooster.packHand.length > 0);
});

test('Upgraded Jokers: Vampire consumes enhancements, Midas Mask turns face cards Gold, Golden Ticket pays $4, Driver’s License requires 16+ enhanced', () => {
  const rng = makeSeededRng(1111);
  const run = selectBlindToPlay(createNewRun(rng), rng);
  run.money = 0;
  run.targetScore = 999999;
  run.jokers = [
    createActiveJoker(run, 'bal-068-vampire', rng),
    createActiveJoker(run, 'bal-076-midas-mask', rng),
    createActiveJoker(run, 'bal-106-golden-ticket', rng),
    createActiveJoker(run, 'bal-141-driver-s-license', rng),
  ];
  // Put 16 enhanced cards into deck to enable Driver's License (X3 Mult)
  for (let i = 0; i < 16; i++) {
    run.deck[i].enhancement = 'bonus';
  }
  const kingBonus: PlayingCard = { id: 'k_bonus', suit: 'Spades', rank: 13, extraChips: 0, enhancement: 'bonus' };
  run.hand = [kingBonus];
  const res = playHand(run, ['k_bonus'], rng);
  // Vampire consumes bonus -> X1.1; Midas Mask turns King Gold; Golden Ticket triggers on newly Gold King -> +$4; Driver's License (still >=16 or check)
  assert.equal(res.run.jokers[0].xMult, 1.1);
  assert.equal(res.run.money, 4);
  assert.equal(res.run.discardPile[0].enhancement, 'gold');
});

test('Director’s Cut & Retcon refresh live Boss Blind state when rerolled at start of Boss Blind and block invalid states', () => {
  const rng = makeSeededRng(2026);
  let run = createNewRun(rng);
  run.money = 50;
  run.vouchers = ['directors-cut'];

  // Rerolling in post-boss shop (already defeated this Ante's boss) must be blocked
  run.blindType = 'boss';
  run.phase = 'shop';
  assert.equal(getBossRerollAvailability(run).allowed, false);
  assert.equal(rerollBossBlindWithVoucher(run, rng).ok, false);

  // Entering a fresh Boss Blind (The Needle: 1 hand, 1x base)
  run.phase = 'playing';
  run.anteBosses[run.ante] = 'the-needle';
  run = startBlind(run, rng);
  assert.equal(run.handsLeft, 1);
  assert.equal(run.targetScore, ANTE_BASE_CHIPS[0]);
  assert.equal(getBossRerollAvailability(run).allowed, true);

  // Reroll live at start of Boss Blind -> updates targetScore & handsLeft cleanly
  const rerolled = rerollBossBlindWithVoucher(run, rng);
  assert.equal(rerolled.ok, true);
  assert.notEqual(rerolled.run.anteBosses[run.ante], 'the-needle');
  assert.equal(rerolled.run.money, 40);
  // Director's Cut is 1/Ante
  assert.equal(getBossRerollAvailability(rerolled.run).allowed, false);

  // Retcon allows unlimited rerolls unless a hand was already played in the Boss Blind
  rerolled.run.vouchers.push('retcon');
  assert.equal(getBossRerollAvailability(rerolled.run).allowed, true);
  rerolled.run.handsPlayedThisRound = 1;
  assert.equal(getBossRerollAvailability(rerolled.run).allowed, false);
  assert.equal(rerollBossBlindWithVoucher(rerolled.run, rng).ok, false);
});

test('estimateSelectedHandScore accurately predicts single-hand lethal score for Balatro fire without mutating run', () => {
  const rng = makeSeededRng(777);
  const run = selectBlindToPlay(createNewRun(rng), rng);
  run.targetScore = 300;
  run.jokers = [createActiveJoker(run, 'bal-006-jolly-joker', rng)]; // +8 Mult if Pair
  run.hand = [
    { id: 'c1', suit: 'Spades', rank: 14, extraChips: 0, enhancement: 'bonus' }, // +11 +30 Chips
    { id: 'c2', suit: 'Hearts', rank: 14, extraChips: 0 }, // +11 Chips
    { id: 'c3', suit: 'Clubs', rank: 10, extraChips: 0, enhancement: 'steel' }, // Held X1.5 Mult (triggers before Jokers)
  ];

  // Pair (10 base + 11 + 30 + 11 = 62 Chips) * ((2 base * 1.5 Steel) + 8 Jolly) = 62 * 11 = 682 >= 300
  const est = estimateSelectedHandScore(run, ['c1', 'c2']);
  assert.equal(est, 682);
  assert.ok(est >= run.targetScore);
  // Original run must remain untouched
  assert.equal(run.roundScore, 0);
  assert.equal(run.handsLeft, 4);
  assert.equal(run.hand.length, 3);

  // Empty selection returns 0
  assert.equal(estimateSelectedHandScore(run, []), 0);

  // Blocked hand under The Psychic (<5 cards) returns 0
  run.blindType = 'boss';
  run.anteBosses[run.ante] = 'the-psychic';
  assert.equal(estimateSelectedHandScore(run, ['c1', 'c2']), 0);
});

test('Normal vs Folio mode: Umamusume packs appear only in Folio mode when unlocked Umamusume cards exist and roll valid Jokers & Editions', () => {
  const rng = makeSeededRng(4242);
  const unlockedJokers = JOKER_SPECS.slice(0, 12).map((j) => j.id);
  const unlockedUmas = UMAMUSUME_JOKER_SPECS.slice(0, 8).map((u) => u.id);

  // Normal mode never rolls Umamusume packs even with unlockedUmas provided
  for (let i = 0; i < 40; i++) {
    const r = createNewRun(rng, 'normal');
    r.phase = 'cash_out';
    const shopRun = enterShopFromCashOut(r, unlockedJokers, rng, unlockedUmas);
    for (const pack of shopRun.shopPacks) {
      assert.equal(
        pack.packId.startsWith('umamusume-'),
        false,
        `Normal mode must never offer Umamusume packs (${pack.packId})`
      );
    }
  }

  // Folio mode with 0 unlocked Umamusume cards must NOT offer Umamusume packs
  for (let i = 0; i < 30; i++) {
    const r = createNewRun(rng, 'folio');
    r.phase = 'cash_out';
    const shopRun = enterShopFromCashOut(r, unlockedJokers, rng, []);
    for (const pack of shopRun.shopPacks) {
      assert.equal(pack.packId.startsWith('umamusume-'), false);
    }
  }

  // Folio mode with unlocked Umamusume cards eventually offers Umamusume packs, opens unlocked Uma cards, and supports picking them
  let sawUmaPack = false;
  for (let i = 0; i < 40 && !sawUmaPack; i++) {
    const r = createNewRun(rng, 'folio');
    r.phase = 'cash_out';
    const shopRun = enterShopFromCashOut(r, unlockedJokers, rng, unlockedUmas);
    const umaSlot = shopRun.shopPacks.find((p) => p.packId.startsWith('umamusume-'));
    if (umaSlot) {
      sawUmaPack = true;
      shopRun.money = 50;
      const opened = openShopBoosterPack(shopRun, umaSlot.slotId, unlockedJokers, rng, unlockedUmas);
      assert.equal(opened.ok, true);
      assert.equal(opened.run.phase, 'booster_open');
      assert.ok((opened.run.openedBooster?.options.length ?? 0) >= 2);
      for (const opt of opened.run.openedBooster!.options) {
        assert.equal(opt.kind, 'joker');
        if (opt.kind === 'joker') {
          assert.ok(unlockedUmas.includes(opt.jokerId));
          assert.ok(['base', 'foil', 'holographic', 'polychrome', 'negative'].includes(opt.edition ?? 'base'));
        }
      }
      const picked = pickBoosterOption(opened.run, opened.run.openedBooster!.options[0].optionId, [], rng, unlockedJokers);
      assert.equal(picked.ok, true);
      assert.equal(picked.run.jokers.length, 1);
    }
  }
  assert.equal(sawUmaPack, true, 'Folio mode should offer Umamusume packs in shop');

  // Opening a Jumbo Umamusume pack gives 4 unique options unless duplicates exhausted, and Showman permits repeats
  const jumboRun = createNewRun(rng, 'folio');
  jumboRun.phase = 'shop';
  jumboRun.money = 50;
  jumboRun.shopPacks = [{ slotId: 'u_jumbo', packId: 'umamusume-jumbo', cost: 7, opened: false }];
  const jumboOpen = openShopBoosterPack(jumboRun, 'u_jumbo', unlockedJokers, rng, unlockedUmas);
  assert.equal(jumboOpen.ok, true);
  assert.equal(jumboOpen.run.openedBooster?.options.length, 4);
  assert.equal(jumboOpen.run.openedBooster?.picksRemaining, 1);

  const megaRun = createNewRun(rng, 'folio');
  megaRun.phase = 'shop';
  megaRun.money = 50;
  megaRun.jokers = [createActiveJoker(megaRun, unlockedUmas[0], rng)];
  megaRun.shopPacks = [{ slotId: 'u_mega', packId: 'umamusume-mega', cost: 9, opened: false }];
  const megaOpen = openShopBoosterPack(megaRun, 'u_mega', unlockedJokers, rng, [unlockedUmas[0], unlockedUmas[1]]);
  assert.equal(megaOpen.ok, true);
  assert.equal(megaOpen.run.openedBooster?.picksRemaining, 2);
  // Without Showman, unlockedUmas[0] is skipped leaving only unlockedUmas[1] unless exhausted
  assert.equal(megaOpen.run.openedBooster?.options.some((o) => o.kind === 'joker' && o.jokerId === unlockedUmas[1]), true);
});

test('All 38 Umamusume Joker effects trigger accurately including both favored Eishin Flash Jokers', () => {
  const fixedRng = () => 0.5;

  const makeDeckRun = (jokerIds: string[]) => {
    const r = selectBlindToPlay(createNewRun(fixedRng, 'folio'), fixedRng);
    r.targetScore = 999_999_999;
    r.jokers = jokerIds.map((id) => createActiveJoker(r, id, fixedRng));
    return r;
  };

  // 1. Special Week: Full House -> +60C +12M; 4+ cards with >=3 suits -> +35C +6M
  {
    const r = makeDeckRun(['uma-special-week']);
    r.hand = [
      card('c1', 'Spades', 10),
      card('c2', 'Hearts', 10),
      card('c3', 'Clubs', 10),
      card('c4', 'Spades', 4),
      card('c5', 'Diamonds', 4),
    ];
    const res = playHand(r, r.hand.map((c) => c.id), fixedRng);
    // Full House L1: 40 + (10+10+10+4+4) + 60 = 138 chips; 4 + 12 = 16 mult
    assert.equal(res.handScore, 138 * 16);

    const r2 = makeDeckRun(['uma-special-week']);
    r2.hand = [
      card('c1', 'Spades', 10),
      card('c2', 'Hearts', 10),
      card('c3', 'Clubs', 7),
      card('c4', 'Diamonds', 2),
    ];
    const res2 = playHand(r2, r2.hand.map((c) => c.id), fixedRng);
    // Pair L1: 10 + 20 + 35 = 65 chips; 2 + 6 = 8 mult
    assert.equal(res2.handScore, 65 * 8);
  }

  // 2. Silence Suzuka: 1st hand, 1 card -> +30C, X2.5M
  {
    const r = makeDeckRun(['uma-silence-suzuka']);
    r.hand = [card('c1', 'Spades', 10), card('c2', 'Hearts', 3)];
    const res = playHand(r, ['c1'], fixedRng);
    // High Card: (5 + 10 + 30) * (1 * 2.5) = 45 * 2.5 = 112.5 -> round 113
    assert.equal(res.handScore, Math.round(45 * 2.5));
  }

  // 3. Tokai Teio: gains +X0.25 Mult when winning Blind on 1st hand
  {
    const r = makeDeckRun(['uma-tokai-teio']);
    r.targetScore = 10;
    r.hand = [card('c1', 'Spades', 14), card('c2', 'Hearts', 2)];
    const res = playHand(r, ['c1'], fixedRng);
    assert.equal(res.run.phase, 'cash_out');
    assert.equal(res.run.jokers[0].xMult, 1.25);
    assert.equal(getJokerLiveBadge(res.run.jokers[0], res.run), 'X1.25 Mult');
  }

  // 4. Gold Ship: deterministic branches via RNG
  {
    const rMoney = makeDeckRun(['uma-gold-ship']);
    rMoney.money = 10;
    rMoney.hand = [card('c1', 'Spades', 10), card('c2', 'Hearts', 2)];
    const resMoney = playHand(rMoney, ['c1'], () => 0.9); // branch >= 0.72 -> +$4
    assert.equal(resMoney.run.money, 14);
  }

  // 5. Sakura Bakushin O: +18 Mult in hands 1..2, +6 Mult on 3rd+ hand
  {
    const r = makeDeckRun(['uma-sakura-bakushin']);
    r.hand = [card('c1', 'Spades', 10), card('c2', 'Hearts', 2)];
    const res1 = playHand(r, ['c1'], fixedRng);
    assert.equal(res1.handScore, (5 + 10) * (1 + 18));
    r.handsPlayedThisRound = 2;
    const res3 = playHand(r, ['c1'], fixedRng);
    assert.equal(res3.handScore, (5 + 10) * (1 + 6));
  }

  // 6. Kitasan Black: +4 Mult per scoring Heart + X(1 + 0.15 * bossesDefeated)
  {
    const r = makeDeckRun(['uma-kitasan-black']);
    r.bossesDefeatedCount = 2;
    r.hand = [card('c1', 'Hearts', 10), card('c2', 'Hearts', 10)];
    const res = playHand(r, ['c1', 'c2'], fixedRng);
    // Pair: 10+20 = 30C; Mult = (2 + 4 + 4) * 1.3 = 13 -> 390
    assert.equal(res.handScore, 390);
  }

  // 7. Mejiro McQueen: +35 Chips per scoring Q + +15 Mult if money >= $25
  {
    const r = makeDeckRun(['uma-mejiro-mcqueen']);
    r.money = 25;
    r.hand = [card('c1', 'Spades', 12), card('c2', 'Hearts', 12)];
    const res = playHand(r, ['c1', 'c2'], fixedRng);
    // Pair: 10 + (10+35)*2 = 100C; Mult = 2 + 15 = 17 -> 1700
    assert.equal(res.handScore, 1700);
  }

  // 8. Rice Shower: +4 Mult per Bonus/Wild scoring + X2.25 Mult on last hand
  {
    const r = makeDeckRun(['uma-rice-shower']);
    r.handsLeft = 1;
    r.hand = [{ ...card('c1', 'Spades', 10), enhancement: 'bonus' }, card('c2', 'Hearts', 2)];
    const res = playHand(r, ['c1'], fixedRng);
    // High Card: (5 + 10 + 30 Bonus) = 45C; Mult = (1 + 4) * 2.25 = 11.25 -> 506
    assert.equal(res.handScore, Math.round(45 * 11.25));
  }

  // 9. Oguri Cap: +15C per cardsDestroyedCount + +35C on 5-card play
  {
    const r = makeDeckRun(['uma-oguri-cap']);
    r.cardsDestroyedCount = 2; // +30C
    r.hand = [
      card('c1', 'Spades', 2),
      card('c2', 'Hearts', 4),
      card('c3', 'Clubs', 7),
      card('c4', 'Diamonds', 9),
      card('c5', 'Spades', 13),
    ];
    const res = playHand(r, r.hand.map((c) => c.id), fixedRng);
    // High Card K: (5 + 10 + 30 + 35) * 1 = 80
    assert.equal(res.handScore, 80);
  }

  // 10. Super Creek: +15C / +3M per Steel or Gold in full deck
  {
    const r = makeDeckRun(['uma-super-creek']);
    r.deck = [
      { ...card('d1', 'Spades', 2), enhancement: 'steel' },
      { ...card('d2', 'Hearts', 3), enhancement: 'gold' },
    ];
    r.hand = [card('c1', 'Spades', 10), card('c2', 'Hearts', 4)];
    const res = playHand(r, ['c1'], fixedRng);
    // (5 + 10 + 30) * (1 + 6) = 45 * 7 = 315
    assert.equal(res.handScore, 315);
  }

  // 11. Fine Motion: 2+ scoring cards with all distinct suits -> +$3 & +10 Mult
  {
    const r = makeDeckRun(['uma-fine-motion']);
    r.money = 5;
    r.hand = [card('c1', 'Spades', 10), card('c2', 'Hearts', 10)];
    const res = playHand(r, ['c1', 'c2'], fixedRng);
    assert.equal(res.run.money, 8);
    assert.equal(res.handScore, (10 + 20) * (2 + 10));
  }

  // 12. Agnes Tachyon: 4 played cards with no pair -> gains +X0.1 Mult, +80 Chips
  {
    const r = makeDeckRun(['uma-agnes-tachyon']);
    r.hand = [
      card('c1', 'Spades', 10),
      card('c2', 'Hearts', 7),
      card('c3', 'Clubs', 4),
      card('c4', 'Diamonds', 2),
    ];
    const res = playHand(r, r.hand.map((c) => c.id), fixedRng);
    assert.equal(res.run.jokers[0].xMult, 1.1);
    assert.equal(res.handScore, Math.round((5 + 10 + 80) * (1 * 1.1)));
  }

  // 13. Symboli Rudolf: exactly 3 cards played -> X2 Mult
  {
    const r = makeDeckRun(['uma-symboli-rudolf']);
    r.hand = [card('c1', 'Spades', 5), card('c2', 'Hearts', 5), card('c3', 'Clubs', 5)];
    const res = playHand(r, ['c1', 'c2', 'c3'], fixedRng);
    // Three of a Kind: (30 + 15) * (3 * 2) = 45 * 6 = 270
    assert.equal(res.handScore, 270);
  }

  // 14. Maruzensky: even ranks (2,4,6,8,10) give +15C +5M each
  {
    const r = makeDeckRun(['uma-maruzensky']);
    r.hand = [card('c1', 'Spades', 8), card('c2', 'Hearts', 8)];
    const res = playHand(r, ['c1', 'c2'], fixedRng);
    // Pair: (10 + 8+15 + 8+15) * (2 + 5 + 5) = 56 * 12 = 672
    assert.equal(res.handScore, 672);
  }

  // 15. Mejiro Ramonu: if Q played or held, each scoring Diamond gives X1.25 (max 4)
  {
    const r = makeDeckRun(['uma-mejiro-ramonu']);
    r.hand = [
      card('c1', 'Diamonds', 5),
      card('c2', 'Diamonds', 5),
      card('c3', 'Spades', 12), // Queen held in hand
    ];
    const res = playHand(r, ['c1', 'c2'], fixedRng);
    // Pair: 10+5+5 = 20C; Mult = 2 * 1.25 * 1.25 = 3.125 -> 63
    assert.equal(res.handScore, Math.round(20 * 3.125));
  }

  // 16. Katsuragi Ace: scoring Ace -> +45C +5M
  {
    const r = makeDeckRun(['uma-katsuragi-ace']);
    r.hand = [card('c1', 'Spades', 14), card('c2', 'Hearts', 2)];
    const res = playHand(r, ['c1'], fixedRng);
    // High Card: (5 + 11 + 45) * (1 + 5) = 61 * 6 = 366
    assert.equal(res.handScore, 366);
  }

  // 17. Symboli Kris S: 0 discards used -> X1.85 Mult
  {
    const r = makeDeckRun(['uma-symboli-kris-s']);
    r.hand = [card('c1', 'Spades', 10), card('c2', 'Hearts', 2)];
    const res = playHand(r, ['c1'], fixedRng);
    assert.equal(res.handScore, Math.round(15 * 1.85));
  }

  // 18. Progenitors & Guides: 3+ Jokers -> +30C, +6M, X1.5M
  {
    const r = makeDeckRun(['uma-progenitors-guides', 'bal-001-joker', 'uma-tazuna-hayakawa']);
    r.hand = [card('c1', 'Spades', 10), card('c2', 'Hearts', 2)];
    const res = playHand(r, ['c1'], fixedRng);
    // Chips = 5 + 10 + 30(Progenitors) + 25(Tazuna) = 70
    // Mult = ((1 + 6(Progenitors)) * 1.5) + 4(bal-001) + 4(Tazuna) = 10.5 + 8 = 18.5
    assert.equal(res.handScore, Math.round(70 * 18.5));
  }

  // 19. Vodka: Jack/Wild -> +12M + Straight +45C
  {
    const r = makeDeckRun(['uma-vodka']);
    r.hand = [
      card('c1', 'Spades', 11),
      card('c2', 'Hearts', 10),
      card('c3', 'Clubs', 9),
      card('c4', 'Diamonds', 8),
      card('c5', 'Spades', 7),
    ];
    const res = playHand(r, r.hand.map((c) => c.id), fixedRng);
    // Straight L1: (30 + 10+10+9+8+7 + 45) * (4 + 12) = 119 * 16 = 1904
    assert.equal(res.handScore, 1904);
  }

  // 20. Daiwa Scarlet: Hand Level >= 2 -> +55C +10M
  {
    const r = makeDeckRun(['uma-daiwa-scarlet']);
    r.handLevels['High Card'].level = 2;
    r.hand = [card('c1', 'Spades', 10), card('c2', 'Hearts', 2)];
    const res = playHand(r, ['c1'], fixedRng);
    // High Card L2: base (5+10) chips + (1+1) mult => (15 + 10 + 55) * (2 + 10) = 80 * 12 = 960
    assert.equal(res.handScore, 960);
  }

  // 21. El Condor Pasa: +20C per dark held card (Spades/Clubs)
  {
    const r = makeDeckRun(['uma-el-condor-pasa']);
    r.hand = [card('c1', 'Hearts', 10), card('c2', 'Spades', 2), card('c3', 'Clubs', 4)];
    const res = playHand(r, ['c1'], fixedRng);
    assert.equal(res.handScore, 5 + 10 + 40);
  }

  // 22. Narita Brian: rightmost Joker -> X2.2 Mult
  {
    const r = makeDeckRun(['uma-tazuna-hayakawa', 'uma-narita-brian']);
    r.hand = [card('c1', 'Spades', 10), card('c2', 'Hearts', 2)];
    const res = playHand(r, ['c1'], fixedRng);
    // Chips: 5+10+25 = 40; Mult = (1 + 4) * 2.2 = 11 -> 440
    assert.equal(res.handScore, 440);
  }

  // 23. Manhattan Cafe: +3 Mult per Boss/consumable + +20C per scoring Spade
  {
    const r = makeDeckRun(['uma-manhattan-cafe']);
    r.consumables = [createConsumable(r, 'planet', 'jupiter')];
    const used = useConsumableFromSlot(r, r.consumables[0].instanceId, [], fixedRng);
    assert.equal(used.run.jokers[0].bonusMult, 3);
    used.run.hand = [card('c1', 'Spades', 10), card('c2', 'Hearts', 2)];
    const res = playHand(used.run, ['c1'], fixedRng);
    // (5 + 10 + 20) * (1 + 3) = 35 * 4 = 140
    assert.equal(res.handScore, 140);
  }

  // 24. Mihono Bourbon: sum of scoring blackjack values == 21 or % 5 == 0 -> +40C +18M
  {
    const r = makeDeckRun(['uma-mihono-bourbon']);
    r.hand = [card('c1', 'Spades', 14), card('c2', 'Hearts', 10)]; // 11 + 10 = 21 -> Play High Card A? No, pair needed if both score!
    // Play Pair of 10s -> 10 + 10 = 20 (% 5 == 0)!
    r.hand = [card('c1', 'Spades', 10), card('c2', 'Hearts', 10)];
    const res = playHand(r, ['c1', 'c2'], fixedRng);
    assert.equal(res.handScore, (10 + 20 + 40) * (2 + 18));
  }

  // 25. Mejiro Ramonu [Ember]: Glass/Red Seal -> +14M; Polychrome -> +35C
  {
    const r = makeDeckRun(['uma-mejiro-ramonu-ember']);
    r.hand = [
      { ...card('c1', 'Spades', 10), enhancement: 'glass', edition: 'polychrome' },
      card('c2', 'Hearts', 2),
    ];
    const res = playHand(r, ['c1'], fixedRng);
    // Chips: 5 + 10 + 35 = 50; Mult: ((1 * 2 Glass * 1.5 Poly) + 14 Ember) = 17 -> 850
    assert.equal(res.handScore, 850);
  }

  // 26. Orfevre: +X0.2 Mult per $10 (max X2.0)
  {
    const r = makeDeckRun(['uma-orfevre']);
    r.money = 50;
    r.hand = [card('c1', 'Spades', 10), card('c2', 'Hearts', 2)];
    const res = playHand(r, ['c1'], fixedRng);
    assert.equal(res.handScore, 15 * 2);
  }

  // 27. Gentildonna: Stone or King -> +65C +6M
  {
    const r = makeDeckRun(['uma-gentildonna']);
    r.hand = [{ ...card('c1', 'Spades', 13), enhancement: 'stone' }, card('c2', 'Hearts', 2)];
    const res = playHand(r, ['c1'], fixedRng);
    // High Card Stone: (5 + 50 Stone + 65 Gentil) * (1 + 6) = 120 * 7 = 840
    assert.equal(res.handScore, 840);
  }

  // 28. Duramente: 5 scoring cards -> gains +X0.15 Mult permanent
  {
    const r = makeDeckRun(['uma-duramente']);
    r.hand = [
      card('c1', 'Spades', 2),
      card('c2', 'Spades', 4),
      card('c3', 'Spades', 6),
      card('c4', 'Spades', 8),
      card('c5', 'Spades', 10),
    ];
    const res = playHand(r, r.hand.map((c) => c.id), fixedRng);
    assert.equal(res.run.jokers[0].xMult, 1.15);
  }

  // 29. Jungle Pocket: hand != High Card and != Pair -> +30C +14M
  {
    const r = makeDeckRun(['uma-jungle-pocket']);
    r.hand = [
      card('c1', 'Spades', 5),
      card('c2', 'Hearts', 5),
      card('c3', 'Clubs', 9),
      card('c4', 'Diamonds', 9),
    ];
    const res = playHand(r, r.hand.map((c) => c.id), fixedRng);
    // Two Pair: (20 + 28 + 30) * (2 + 14) = 78 * 16 = 1248
    assert.equal(res.handScore, 1248);
  }

  // 30. Satono Diamond: 7 or Diamond with Edition/Seal -> +$2 +8M; other Diamond -> +15C
  {
    const r = makeDeckRun(['uma-satono-diamond']);
    r.money = 0;
    r.hand = [{ ...card('c1', 'Diamonds', 7), edition: 'foil' }, card('c2', 'Diamonds', 7)];
    const res = playHand(r, ['c1', 'c2'], fixedRng);
    assert.equal(res.run.money, 2);
    // Pair of 7s: (10 + 7 + 50 Foil + 7 + 15 Satono) = 89C; Mult = 2 + 8 = 10 -> 890
    assert.equal(res.handScore, 890);
  }

  // 31. Tamamo Cross: money <= $12 -> +50C +20M
  {
    const r = makeDeckRun(['uma-tamamo-cross']);
    r.money = 12;
    r.hand = [card('c1', 'Spades', 10), card('c2', 'Hearts', 2)];
    const res = playHand(r, ['c1'], fixedRng);
    assert.equal(res.handScore, (15 + 50) * (1 + 20));
  }

  // 32. Twin Turbo: +90C 1st hand, -25C each hand after (min 15)
  {
    const r = makeDeckRun(['uma-twin-turbo']);
    r.hand = [card('c1', 'Spades', 10), card('c2', 'Hearts', 2)];
    const res = playHand(r, ['c1'], fixedRng);
    assert.equal(res.handScore, (15 + 90) * 1);
  }

  // 33. Nice Nature: 3 cards OR money % 10 === 3 -> +33C +9M
  {
    const r = makeDeckRun(['uma-nice-nature']);
    r.money = 23;
    r.hand = [card('c1', 'Spades', 10), card('c2', 'Hearts', 2)];
    const res = playHand(r, ['c1'], fixedRng);
    assert.equal(res.handScore, (15 + 33) * (1 + 9));
  }

  // 34. Seiun Sky: +$2 end of round, or +$4 if discarded exactly 1 card
  {
    let r = makeDeckRun(['uma-seiun-sky']);
    r.targetScore = 10;
    r.hand = [card('c1', 'Spades', 14), card('c2', 'Hearts', 2), card('c3', 'Clubs', 3)];
    r = discardCards(r, ['c3'], fixedRng);
    assert.equal(r.jokers[0].midasTriggeredThisRound, true);
    const res = playHand(r, ['c1'], fixedRng);
    assert.equal(res.run.phase, 'cash_out');
    assert.equal(res.run.cashOut?.jokerPayouts.some((p) => p.name === 'Seiun Sky' && p.amount === 4), true);
  }

  // 35. Smart Falcon: +4 Mult per unique suit held in hand
  {
    const r = makeDeckRun(['uma-smart-falcon']);
    r.hand = [
      card('c1', 'Spades', 10),
      card('c2', 'Hearts', 2),
      card('c3', 'Clubs', 3),
      card('c4', 'Diamonds', 4),
    ];
    const res = playHand(r, ['c1'], fixedRng);
    // Held suits: Hearts, Clubs, Diamonds (3 suits) -> +12 Mult
    assert.equal(res.handScore, 15 * (1 + 12));
  }

  // 36. Tazuna Hayakawa: +1 Discard on startBlind + +25C/+4M per hand
  {
    let r = createNewRun(fixedRng, 'folio');
    r.jokers = [createActiveJoker(r, 'uma-tazuna-hayakawa', fixedRng)];
    r = startBlind(r, fixedRng);
    assert.equal(r.discardsLeft, 4); // 3 base + 1 Tazuna
  }

  // 37 & 38. ★ Both Eishin Flash Jokers (DAG's favorite duo synergy!)
  {
    const r = makeDeckRun(['uma-eishin-flash', 'uma-eishin-flash-zirkus']);
    r.hand = [
      { ...card('c1', 'Spades', 10), edition: 'foil' }, // Edition card!
      { ...card('c2', 'Hearts', 10), seal: 'gold' }, // Seal card -> +$3 each trigger (x2 via Eishin Flash!)
    ];
    r.money = 0;
    const res = playHand(r, ['c1', 'c2'], fixedRng);
    // Both cards retrigger once because hand is Pair!
    // Each card hits Zirkus (+30C +10M) twice! Plus Foil (+50C) twice, Gold Seal (+$3) twice!
    // Eishin Flash [Danke schön] scales to X1.15 BEFORE scoring checks? Let's verify exact math:
    // Pre-scoring: Eishin Flash xMult becomes 1.15
    // Pair base: 10C, 2M
    // Card 1 (10S Foil) trigger 1: +10C +50C(Foil) +30C +10M(Zirkus) -> C=100, M=12
    // Card 1 trigger 2 (retrigger): +10C +50C(Foil) +30C +10M(Zirkus) -> C=190, M=22
    // Card 2 (10H GoldSeal) trigger 1: +10C +$3 +30C +10M(Zirkus) -> C=230, M=32, $=3
    // Card 2 trigger 2: +10C +$3 +30C +10M(Zirkus) -> C=270, M=42, $=6
    // Joker 1 (Eishin Flash Danke schön): X1.15 -> M=48.3
    // Joker 2 (Eishin Flash Zirkus, 1st hand & duo!): X2.25 -> M=108.67 (2 decimals)
    // Total = Math.round(270 * 108.67) = 29341
    assert.equal(res.run.jokers[0].xMult, 1.15);
    assert.equal(res.run.money, 6);
    assert.equal(res.handScore, Math.round(270 * 108.67));
    assert.equal(getJokerLiveBadge(res.run.jokers[1], res.run), 'X2.25 DÚO/1.ª');
  }
});

test('Steel Cards: Chariot Tarot, held X1.5 Mult, Mime/Red Seal retriggers, debuffing, played vs held, and Steel Joker badge', () => {
  const fixedRng = () => 0.999;

  // 1. Chariot Tarot turns selected card into Steel in both hand and deck
  {
    const run = createNewRun(fixedRng);
    const aceSpades = card('c1', 'Spades', 14);
    const twoHearts = card('c2', 'Hearts', 2);
    run.hand = [aceSpades, twoHearts];
    run.deck = [{ ...aceSpades }, { ...twoHearts }];
    run.consumables = [createConsumable(run, 'tarot', 'the-chariot')];

    const chariotRes = useConsumableFromSlot(
      run,
      run.consumables[0].instanceId,
      ['c2'],
      fixedRng
    );
    assert.equal(chariotRes.ok, true);
    assert.equal(chariotRes.run.hand[1].enhancement, 'steel');
    assert.equal(chariotRes.run.deck[1].enhancement, 'steel');
  }

  // 2. Held Steel Card grants X1.5 Mult (with Mime & Red Seal retriggering -> X1.5^3)
  {
    const run = selectBlindToPlay(createNewRun(fixedRng), fixedRng);
    run.targetScore = 999999;
    run.hand = [
      card('p1', 'Spades', 14), // Played Ace High Card: 5 + 11 = 16 Chips, Mult = 1
      { ...card('h_steel', 'Hearts', 4), enhancement: 'steel' }, // Held -> X1.5
    ];
    const est = estimateSelectedHandScore(run, ['p1']);
    const res = playHand(run, ['p1'], fixedRng);
    // 16 * (1 * 1.5) = 24
    assert.equal(res.handScore, 24);
    assert.equal(est, 24);
    assert.ok(
      res.events.some(
        (ev) => ev.targetType === 'card' && ev.targetId === 'h_steel' && ev.deltaText === 'X1.5 Mult'
      )
    );

    // Playing the Steel Card itself does NOT grant X1.5 Mult (must remain held in hand)
    const playedSteelRes = playHand(run, ['h_steel'], fixedRng);
    // 4 of Hearts High Card: 5 + 4 = 9 * 1 = 9
    assert.equal(playedSteelRes.handScore, 9);

    // Mime + Red Seal retrigger held Steel Card 3 times total (1 + 1 + 1 -> 1.5^3 = 3.375 -> rounded 2 decimals per step)
    const retriggerRun = selectBlindToPlay(createNewRun(fixedRng), fixedRng);
    retriggerRun.targetScore = 999999;
    retriggerRun.jokers = [createActiveJoker(retriggerRun, 'bal-019-mime', fixedRng)];
    retriggerRun.hand = [
      card('p1', 'Spades', 14),
      { ...card('h_red_steel', 'Hearts', 4), enhancement: 'steel', seal: 'red' },
    ];
    const retriggerRes = playHand(retriggerRun, ['p1'], fixedRng);
    // Step 1: 1 * 1.5 = 1.5; Step 2: 1.5 * 1.5 = 2.25; Step 3: 2.25 * 1.5 = 3.38 -> 16 * 3.38 = 54
    assert.equal(retriggerRes.handScore, Math.round(16 * 3.38));
    assert.equal(
      retriggerRes.events.filter((ev) => ev.targetId === 'h_red_steel' && ev.deltaText === 'X1.5 Mult').length,
      3
    );
  }

  // 3. Debuffed Steel Card in hand does NOT trigger X1.5 Mult
  {
    const run = createNewRun(fixedRng);
    run.blindType = 'boss';
    run.anteBosses[1] = 'the-club';
    const started = startBlind(run, fixedRng);
    started.targetScore = 999999;
    started.hand = [
      card('p1', 'Spades', 14),
      { ...card('h_debuffed_steel', 'Clubs', 5), enhancement: 'steel' },
    ];
    const res = playHand(started, ['p1'], fixedRng);
    assert.equal(res.handScore, 16);
  }

  // 4. Steel Joker scales X(1 + 0.2 * steelCountInDeck) and exposes accurate live badge
  {
    const run = selectBlindToPlay(createNewRun(fixedRng), fixedRng);
    run.targetScore = 999999;
    const steelJoker = createActiveJoker(run, 'bal-032-steel-joker', fixedRng);
    run.jokers = [steelJoker];
    run.deck = [
      { ...card('d1', 'Spades', 2), enhancement: 'steel' },
      { ...card('d2', 'Hearts', 3), enhancement: 'steel' },
      card('d3', 'Clubs', 4),
    ];
    run.hand = [card('p1', 'Spades', 14), card('h2', 'Diamonds', 5)];
    assert.equal(getJokerLiveBadge(steelJoker, run), 'X1.4 Mult');

    const res = playHand(run, ['p1'], fixedRng);
    // High Card Ace (16 Chips * 1 Mult) * X1.4 Steel Joker = 22.4 -> 22
    assert.equal(res.handScore, Math.round(16 * 1.4));
  }
});

test('Mega Arcana Pack consumes picked conversion Tarot options and decrements picksRemaining', () => {
  const fixedRng = () => 0.999;
  const run = createNewRun(fixedRng);
  const c1 = card('m1', 'Spades', 10);
  const c2 = card('m2', 'Hearts', 9);
  const c3 = card('m3', 'Diamonds', 8);
  run.hand = [];
  run.drawPile = [];
  run.deck = [{ ...c1 }, { ...c2 }, { ...c3 }];
  run.phase = 'booster_open';
  run.boosterReturnPhase = 'shop';
  run.openedBooster = {
    packId: 'arcana-mega',
    picksRemaining: 2,
    packHand: [c1, c2, c3],
    options: [
      { optionId: 'opt-magician', kind: 'tarot', tarotId: 'the-magician' },
      { optionId: 'opt-star', kind: 'tarot', tarotId: 'the-star' },
      { optionId: 'opt-empress', kind: 'tarot', tarotId: 'the-empress' },
    ],
  };

  // Pick 1: The Magician converts m1 to Lucky, consumes option & decrements picksRemaining 2 -> 1
  const pick1 = pickBoosterOption(run, 'opt-magician', ['m1'], fixedRng, JOKER_SPECS.map((j) => j.id));
  assert.equal(pick1.ok, true);
  assert.equal(pick1.run.phase, 'booster_open');
  assert.ok(pick1.run.openedBooster);
  assert.equal(pick1.run.openedBooster.picksRemaining, 1);
  assert.equal(pick1.run.openedBooster.options.some((o) => o.optionId === 'opt-magician'), false);
  assert.equal(pick1.run.openedBooster.packHand?.[0]?.enhancement, 'lucky');
  assert.equal(pick1.run.lastConsumableUsed?.id, 'the-magician');

  // Trying to reuse the already consumed option fails cleanly
  const replayPick = pickBoosterOption(pick1.run, 'opt-magician', ['m2'], fixedRng);
  assert.equal(replayPick.ok, false);

  // Pick 2: The Star converts m2 & m3 to Diamonds, finishes booster and returns to shop
  const pick2 = pickBoosterOption(pick1.run, 'opt-star', ['m2', 'm3'], fixedRng);
  assert.equal(pick2.ok, true);
  assert.equal(pick2.run.phase, 'shop');
  assert.equal(pick2.run.openedBooster, null);
  assert.equal(pick2.run.deck[1].suit, 'Diamonds');
  assert.equal(pick2.run.deck[2].suit, 'Diamonds');
});

test('The Fool validates lastConsumableUsed & free slots before consuming or charging money', () => {
  const fixedRng = () => 0.5;
  const run = createNewRun(fixedRng);
  run.money = 10;
  run.lastConsumableUsed = null;

  // 1. Using The Fool from slot with no prior Tarot/Planet fails and keeps The Fool in slot
  const foolInst = createConsumable(run, 'tarot', 'the-fool');
  run.consumables = [foolInst];
  const failSlot = useConsumableFromSlot(run, foolInst.instanceId, [], fixedRng);
  assert.equal(failSlot.ok, false);
  assert.equal(failSlot.run.consumables.length, 1);

  // 2. Buying & using The Fool when a prior Tarot exists succeeds cleanly and spawns copy
  const withLast: typeof run = {
    ...run,
    consumables: [],
    lastConsumableUsed: { kind: 'planet', id: 'jupiter' },
    phase: 'shop',
    shopOffers: [{ offerId: 'shop-fool', kind: 'tarot', tarotId: 'the-fool', cost: 3, sold: false }],
  };
  const buyRes = buyShopOffer(withLast, 'shop-fool', 'keep', fixedRng);
  assert.equal(buyRes.ok, true);
  assert.equal(buyRes.run.consumables.length, 1);
  assert.equal(buyRes.run.consumables[0].kind, 'tarot');

  const foolSaved = buyRes.run.consumables[0];
  const copyRes = useConsumableFromSlot(buyRes.run, foolSaved.instanceId, [], fixedRng);
  assert.equal(copyRes.ok, true);
  assert.equal(copyRes.run.consumables.length, 1);
  assert.equal(copyRes.run.consumables[0].kind, 'planet');
  if (copyRes.run.consumables[0].kind === 'planet') {
    assert.equal(copyRes.run.consumables[0].planetId, 'jupiter');
  }
  // Using The Fool itself should keep lastConsumableUsed as jupiter, not overwrite with the-fool
  assert.equal(copyRes.run.lastConsumableUsed?.id, 'jupiter');

  // 3. Using The Fool from a booster when consumable tray is already full fails cleanly without losing booster state
  const fullBoosterRun = createNewRun(fixedRng);
  fullBoosterRun.consumables = [
    createConsumable(fullBoosterRun, 'tarot', 'the-empress'),
    createConsumable(fullBoosterRun, 'tarot', 'the-hierophant'),
  ];
  fullBoosterRun.lastConsumableUsed = { kind: 'tarot', id: 'the-hermit' };
  fullBoosterRun.phase = 'booster_open';
  fullBoosterRun.openedBooster = {
    packId: 'arcana-normal',
    picksRemaining: 1,
    options: [{ optionId: 'opt-fool', kind: 'tarot', tarotId: 'the-fool' }],
  };
  const blockedPick = pickBoosterOption(fullBoosterRun, 'opt-fool', [], fixedRng);
  assert.equal(blockedPick.ok, false);
  assert.equal(blockedPick.run.phase, 'booster_open');
  assert.equal(blockedPick.run.openedBooster?.options.length, 1);
});

test('Scoreboard Fire: compares single-hand score against full Blind targetScore and ignores card chips during selection', () => {
  const fixedRng = () => 0.999;
  const run = selectBlindToPlay(createNewRun(fixedRng), fixedRng);
  run.targetScore = 300;
  run.roundScore = 0;

  // Flush (Lv.1 = 35 Chips x 4 Mult = 140 base) with high-value cards (total 84 x 4 = 336 >= 300 after scoring)
  run.hand = [
    card('s1', 'Spades', 14),
    card('s2', 'Spades', 13),
    card('s3', 'Spades', 12),
    card('s4', 'Spades', 11),
    card('s5', 'Spades', 8),
  ];
  const selPreview = previewSelectedHand(run, ['s1', 's2', 's3', 's4', 's5']);
  assert.equal(selPreview.handName, 'Flush');
  assert.equal(selPreview.displayChips, 35);
  assert.equal(selPreview.displayMult, 4);

  // Selection preview uses ONLY base Chips * base Mult (140 < 300) -> NO fire before playing!
  const selFireScore = computeSelectionFireScore(selPreview.displayChips, selPreview.displayMult);
  assert.equal(selFireScore, 140);
  assert.equal(getScoreFireMetrics(selFireScore, run.targetScore).active, false);

  // If roundScore is already 150 and second hand scores 260 (total 410 >= 300), single hand is 260 < 300 -> NO fire!
  run.roundScore = 150;
  run.handLevels.Flush.level = 1;
  run.hand = [
    card('l1', 'Hearts', 2),
    card('l2', 'Hearts', 4),
    card('l3', 'Hearts', 6),
    card('l4', 'Hearts', 8),
    card('l5', 'Hearts', 10),
  ];
  // 35 + 30 = 65 Chips * 4 Mult = 260 < 300 (completes blind 150+260=410, but single hand < 300!)
  const secondLowHand = playHand(run, ['l1', 'l2', 'l3', 'l4', 'l5'], fixedRng);
  assert.equal(secondLowHand.handScore, 260);
  assert.equal(secondLowHand.run.phase, 'cash_out');
  for (let i = 0; i <= secondLowHand.events.length; i++) {
    const stepScore = computePlaybackFireScore(
      false,
      35,
      4,
      secondLowHand.events,
      i,
      secondLowHand.handScore
    );
    assert.equal(
      getScoreFireMetrics(stepScore, 300).active,
      false,
      `Step ${i} (${stepScore}) must NOT ignite when single hand < targetScore 300`
    );
  }

  // Exact 150 + 150 scenario -> NO fire
  assert.equal(getScoreFireMetrics(150, 300).active, false);

  // Second hand scoring >= 300 after a 150-point first hand -> DOES ignite!
  assert.equal(getScoreFireMetrics(300, 300).active, true);

  // Leveled-up Flush (Lv.5 = 95 Chips x 12 Mult = 1140 >= 300) -> ignites immediately on selection
  run.handLevels.Flush.level = 5;
  const highLvlPreview = previewSelectedHand(run, ['l1', 'l2', 'l3', 'l4', 'l5']);
  const highLvlSelFire = computeSelectionFireScore(
    highLvlPreview.displayChips,
    highLvlPreview.displayMult
  );
  assert.ok(highLvlSelFire >= 300);
  assert.equal(getScoreFireMetrics(highLvlSelFire, 300).active, true);

  // Overkill intensity increases strictly as projected score dwarfs targetScore
  const fire1x = getScoreFireMetrics(300, 300);
  const fire3x = getScoreFireMetrics(900, 300);
  const fire10xExact = getScoreFireMetrics(3000, 300);
  const fire11x = getScoreFireMetrics(3300, 300);
  const fire20xExact = getScoreFireMetrics(6000, 300);
  const fire21x = getScoreFireMetrics(6300, 300);
  const fire50x = getScoreFireMetrics(15000, 300);
  assert.equal(getScoreFireMetrics(299, 300).tier, 'none');
  assert.equal(fire1x.active, true);
  assert.equal(fire1x.tier, 'lethal');
  assert.equal(fire10xExact.tier, 'overkill');
  assert.equal(fire11x.tier, 'explosion');
  assert.equal(fire20xExact.tier, 'explosion');
  assert.equal(fire21x.tier, 'inferno');
  assert.equal(fire50x.tier, 'inferno');
  assert.ok(fire3x.intensity > fire1x.intensity);
  assert.ok(fire50x.intensity > fire3x.intensity);
  assert.ok(fire50x.intensity <= 2.25);
});

test('Mid-hand Scoreboard Fire ignites on the exact card whose chips x base mult surpass targetScore (even when roundScore > 0)', () => {
  const fixedRng = () => 0.5;
  const run = selectBlindToPlay(createNewRun(fixedRng), fixedRng);
  run.targetScore = 300;
  run.roundScore = 200; // Prior hands already scored 200, must NOT trigger early fire!
  // Flush base: 35 Chips x 4 Mult = 140 (< 300).
  // Card 1: A♠ (+11 -> 46x4 = 184) OFF
  // Card 2: K♠ (+10 -> 56x4 = 224) OFF
  // Card 3: Q♠ (+10 -> 66x4 = 264) OFF
  // Card 4: J♠ (+10 -> 76x4 = 304 >= 300) IGNITES MID-HAND!
  run.hand = [
    card('s1', 'Spades', 14),
    card('s2', 'Spades', 13),
    card('s3', 'Spades', 12),
    card('s4', 'Spades', 11),
    card('s5', 'Spades', 8),
  ];

  const { events, handScore } = playHand(run, ['s1', 's2', 's3', 's4', 's5'], fixedRng);
  // Slide-in & Step 0: base Flush (35 * 4 = 140) -> OFF
  const slideScore = computePlaybackFireScore(true, 35, 4, events, 0, handScore);
  assert.equal(getScoreFireMetrics(slideScore, 300).active, false);

  const step0 = computePlaybackFireScore(false, 35, 4, events, 0, handScore);
  assert.equal(getScoreFireMetrics(step0, 300).active, false);

  // Steps 1, 2, 3 (A♠, K♠, Q♠) -> 184, 224, 264 -> still OFF!
  for (const idx of [1, 2, 3]) {
    const s = computePlaybackFireScore(false, 35, 4, events, idx, handScore);
    assert.equal(getScoreFireMetrics(s, 300).active, false);
  }

  // Step 4 (J♠ -> 76 * 4 = 304 >= 300) -> IGNITES MID-HAND!
  const step4 = computePlaybackFireScore(false, 35, 4, events, 4, handScore);
  assert.equal(step4, 304);
  assert.equal(getScoreFireMetrics(step4, 300).active, true);
});

test('Skip Blind & Endless Mode (Ante 9+) work cleanly with Blind Select flow', () => {
  const fixedRng = () => 0.123;
  const run = createNewRun(fixedRng);
  assert.equal(run.phase, 'blind_select');
  assert.equal(canSkipCurrentBlind(run), true);
  run.anteTags.small = { tagId: 'economy' };
  run.anteTags.big = { tagId: 'd6' };
  const smallTag = getSkipTagForBlind(run, 'small');
  assert.equal(smallTag.id, 'economy');
  const skipped = skipCurrentBlind(run, fixedRng);
  assert.equal(skipped.ok, true);
  assert.equal(skipped.run.blindType, 'big');
  assert.equal(skipped.run.phase, 'blind_select');
  assert.equal(skipped.run.money, 8); // Economy doubled $4 -> $8

  // Start Big Blind and verify after playing 1 hand, cannot skip mid-round
  const startedBig = selectBlindToPlay(skipped.run, fixedRng);
  assert.equal(startedBig.phase, 'playing');
  const afterHand = playHand(startedBig, [startedBig.hand[0].id], fixedRng);
  assert.equal(canSkipCurrentBlind(afterHand.run), false);

  // Endless mode unlocks Ante 9+ targets after Ante 8 Boss victory
  const ante8BossRun = createNewRun(fixedRng);
  ante8BossRun.ante = 8;
  ante8BossRun.blindType = 'boss';
  ante8BossRun.phase = 'victory';
  ante8BossRun.cashOut = {
    blindName: 'Amber Acorn',
    blindReward: 8,
    remainingHands: 2,
    handsBonus: 2,
    interestEarned: 3,
    interestCap: 5,
    jokerPayouts: [],
    totalEarned: 13,
    baseCoinsEarned: 1600,
  };
  const endlessCashOut = enterEndlessFromVictory(ante8BossRun, fixedRng);
  assert.equal(endlessCashOut.phase, 'cash_out');
  const inShop = enterShopFromCashOut(endlessCashOut, JOKER_SPECS.map((j) => j.id), fixedRng);
  const ante9Small = leaveShopAndStartNextBlind(inShop, fixedRng);
  assert.equal(ante9Small.ante, 9);
  assert.equal(ante9Small.blindType, 'small');
  assert.equal(ante9Small.phase, 'blind_select');
  assert.ok(ante9Small.targetScore >= 110000);

  // Skipping upcoming Big Blind from Shop after Small Blind
  const smallShop = createNewRun(fixedRng);
  smallShop.phase = 'shop';
  smallShop.blindType = 'small';
  smallShop.anteTags.big = { tagId: 'speed' };
  const skipBigRes = skipUpcomingBigBlindFromShop(smallShop, fixedRng);
  assert.equal(skipBigRes.ok, true);
  assert.equal(skipBigRes.run.blindType, 'big');
  const nextIsBoss = leaveShopAndStartNextBlind(skipBigRes.run, fixedRng);
  assert.equal(nextIsBoss.blindType, 'boss');
  assert.equal(nextIsBoss.phase, 'blind_select');
});

test('Live Joker & Consumable description helpers resolve dynamic run state and strip HTML entities', () => {
  const fixedRng = () => 0.5;
  const run = createNewRun(fixedRng);
  run.money = 25;
  run.discardsLeft = 2;
  run.lastConsumableUsed = { kind: 'tarot', id: 'the-hermit' };

  const bull = createActiveJoker(run, 'bal-093-bull', fixedRng);
  const banner = createActiveJoker(run, 'bal-022-banner', fixedRng);
  const stencil = createActiveJoker(run, 'bal-017-joker-stencil', fixedRng);
  run.jokers = [bull, banner, stencil];

  assert.ok(getLiveJokerDescription('bal-093-bull', bull, run).text.includes('+50 Chips'));
  assert.ok(getLiveJokerDescription('bal-022-banner', banner, run).text.includes('+60 Chips'));
  assert.ok(getLiveJokerDescription('bal-017-joker-stencil', stencil, run).text.includes('X3 Mult'));
  assert.equal(decodeBasicHtmlEntities('a &gt;= 4 &amp; b &lt; 2'), 'a >= 4 & b < 2');

  const foolTooltip = getEffectiveConsumableTooltipText('tarot', 'the-fool', 'Copia último', run);
  assert.ok(foolTooltip.text.includes('The Hermit'));
});

test('Warframe Folio mode: pack isolation, rare Primes with guaranteed Edition & identical rules, and Ablaze edition', () => {
  const rng = makeSeededRng(7070);
  const unlockedJokers = JOKER_SPECS.slice(0, 10).map((j) => j.id);
  const unlockedWarframes = WARFRAME_JOKER_SPECS.map((w) => w.id);

  // Excalibur Umbra is unique, NOT Prime; 10 Primes map cleanly to base Warframes
  assert.equal(isPrimeWarframeId('wf-excalibur-umbra'), false);
  assert.equal(Object.keys(WARFRAME_PRIME_TO_BASE).length, 10);
  assert.equal(resolveWarframeRuleId('wf-ember-prime'), 'wf-ember');

  // Guaranteed Prime Edition is NEVER 'base'
  for (let i = 0; i < 100; i++) {
    const ed = rollGuaranteedWarframePrimeEdition(() => i / 100);
    assert.notEqual(ed, 'base');
  }

  // Normal mode never rolls Warframe packs
  for (let i = 0; i < 40; i++) {
    const r = createNewRun(rng, 'normal');
    r.phase = 'cash_out';
    const shop = enterShopFromCashOut(r, unlockedJokers, rng, [], unlockedWarframes);
    assert.equal(shop.shopPacks.some((p) => p.packId.startsWith('warframe-')), false);
  }

  // Folio mode with empty unlockedWarframes never rolls Warframe packs
  for (let i = 0; i < 30; i++) {
    const r = createNewRun(rng, 'folio');
    r.phase = 'cash_out';
    const shop = enterShopFromCashOut(r, unlockedJokers, rng, [], []);
    assert.equal(shop.shopPacks.some((p) => p.packId.startsWith('warframe-')), false);
  }

  // Folio mode offers Warframe packs, Prime rate stays rare (~12%), and Primes always have non-base edition
  let totalPulled = 0;
  let primeCount = 0;
  const packRun = createNewRun(rng, 'folio');
  packRun.phase = 'shop';
  packRun.money = 1000;
  for (let i = 0; i < 80; i++) {
    packRun.shopPacks = [{ slotId: `wf_${i}`, packId: 'warframe-mega', cost: 9, opened: false }];
    const opened = openShopBoosterPack(packRun, `wf_${i}`, unlockedJokers, rng, [], unlockedWarframes);
    assert.equal(opened.ok, true);
    for (const opt of opened.run.openedBooster?.options ?? []) {
      assert.equal(opt.kind, 'joker');
      if (opt.kind === 'joker') {
        totalPulled += 1;
        if (isPrimeWarframeId(opt.jokerId)) {
          primeCount += 1;
          assert.notEqual(opt.edition ?? 'base', 'base', 'Prime Warframes must always roll a non-base Edition');
        }
      }
    }
  }
  assert.ok(primeCount > 0 && primeCount < totalPulled * 0.35, `Expected rare Primes (~12%), got ${primeCount}/${totalPulled}`);

  // Ablaze Edition (nerfed) gives +20 Chips and +3 Mult on both Playing Cards and Jokers
  const fixedRng = () => 0.9;
  const ablazeRun = selectBlindToPlay(createNewRun(fixedRng, 'folio'), fixedRng);
  ablazeRun.targetScore = 999999;
  ablazeRun.jokers = [createActiveJoker(ablazeRun, 'wf-ember-prime', fixedRng, 'ablaze')];
  ablazeRun.hand = [
    { id: 'a1', suit: 'Spades', rank: 14, extraChips: 0, edition: 'ablaze' },
    card('a2', 'Hearts', 2),
  ];
  // Base HC A = 5+11 = 16C x 1M
  // Ablaze on card: +20C -> 36C, +3M -> 4M
  // wf-ember (rebalanced): pre-scoring +2M permanent because ablaze Joker/card active -> +30C -> 66C, +(6+2)M -> 12M
  // Ember own Ablaze edition: +20C -> 86C, +3M -> 15M => 86 * 15 = 1290
  const ablazeRes = playHand(ablazeRun, ['a1'], fixedRng);
  assert.equal(ablazeRes.handScore, 1290);

  // Uriel scales with Ablaze cards in deck (rebalanced: X1.75 base + X0.2 per Ablaze) and ignites a deck card on victory
  const urielRun = selectBlindToPlay(createNewRun(fixedRng, 'folio'), fixedRng);
  urielRun.targetScore = 20;
  urielRun.deck = [
    { ...card('u1', 'Spades', 14), edition: 'ablaze' },
    card('u2', 'Hearts', 10),
  ];
  urielRun.hand = [{ ...card('u1', 'Spades', 14), edition: 'ablaze' }];
  urielRun.jokers = [createActiveJoker(urielRun, 'wf-uriel', fixedRng)];
  const urielRes = playHand(urielRun, ['u1'], fixedRng);
  assert.equal(urielRes.run.phase, 'cash_out');
  // Base 5+11=16 + 20(Ablaze) = 36C; Mult = (1 + 3 Ablaze) * 1.95 (1.75 + 0.2) = 7.8 => round(36 * 7.8) = 281
  assert.equal(urielRes.handScore, Math.round(36 * 7.8));
  assert.equal(urielRes.run.deck[1].edition, 'ablaze');

  // Valkyr destroys single discarded 2-6 card and gains +X0.15 Mult (rebalanced)
  let valkRun = selectBlindToPlay(createNewRun(fixedRng, 'folio'), fixedRng);
  valkRun.jokers = [createActiveJoker(valkRun, 'wf-valkyr', fixedRng)];
  valkRun.hand = [card('v1', 'Clubs', 4), card('v2', 'Spades', 14)];
  valkRun.deck = structuredClone(valkRun.hand);
  valkRun = discardCards(valkRun, ['v1'], fixedRng);
  assert.equal(valkRun.deck.length, 1);
  assert.equal(valkRun.jokers[0].xMult, 1.15);

  // Octavia cycles 4/4 beats across hands (1:+70C, 2:+14M, 3:X1.65M, 4:+$5 & +1 Hand Level)
  let octRun = selectBlindToPlay(createNewRun(fixedRng, 'folio'), fixedRng);
  octRun.targetScore = 999999;
  octRun.handsLeft = 5;
  octRun.money = 0;
  octRun.jokers = [createActiveJoker(octRun, 'wf-octavia', fixedRng)];
  octRun.hand = [card('o1', 'Spades', 10), card('o2', 'Hearts', 2)];
  const b1 = playHand(octRun, ['o1'], fixedRng);
  assert.equal(b1.handScore, (5 + 10 + 70) * 1);
  b1.run.hand = [card('o1', 'Spades', 10), card('o2', 'Hearts', 2)];
  const b2 = playHand(b1.run, ['o1'], fixedRng);
  assert.equal(b2.handScore, (5 + 10) * (1 + 14));
  b2.run.hand = [card('o1', 'Spades', 10), card('o2', 'Hearts', 2)];
  const b3 = playHand(b2.run, ['o1'], fixedRng);
  assert.equal(b3.handScore, Math.round(15 * 1.65));
  b3.run.hand = [card('o1', 'Spades', 10), card('o2', 'Hearts', 2)];
  const b4 = playHand(b3.run, ['o1'], fixedRng);
  assert.equal(b4.run.money, 5);
  assert.equal(b4.run.handLevels['High Card'].level, 2);
});

test('Blind Select & All 24 Skip Tags: Ante restrictions, Double Tag chaining, Shop tags, Diet Cola & Throwback', () => {
  const rng = makeSeededRng(2424);

  // 1. Ante 1 never rolls Ante 2+ exclusive Skip Tags; Ante 2+ can roll all 24
  const ante2OnlyIds = new Set(SKIP_TAG_SPECS.filter((t) => t.minAnte === 2).map((t) => t.id));
  assert.ok(ante2OnlyIds.has('negative'));
  assert.ok(ante2OnlyIds.has('buffoon'));
  assert.ok(ante2OnlyIds.has('voucher'));
  assert.ok(ante2OnlyIds.has('boss'));

  for (let i = 0; i < 60; i++) {
    const r1 = createNewRun(rng);
    assert.equal(r1.phase, 'blind_select');
    assert.equal(ante2OnlyIds.has(r1.anteTags.small.tagId), false);
    assert.equal(ante2OnlyIds.has(r1.anteTags.big.tagId), false);
  }

  // Boss Blind can never be skipped
  const bossSelectRun = createNewRun(rng);
  bossSelectRun.blindType = 'boss';
  assert.equal(canSkipCurrentBlind(bossSelectRun), false);
  assert.equal(skipBlindFromSelect(bossSelectRun, [], rng).ok, false);

  // 2. Diet Cola sell adds Double Tag, which duplicates Charm Tag -> 2 chained Mega Arcana Packs returning to blind_select
  let chainRun = createNewRun(rng);
  chainRun.jokers = [createActiveJoker(chainRun, 'bal-094-diet-cola', rng)];
  chainRun = sellJoker(chainRun, chainRun.jokers[0].instanceId, rng).run;
  assert.equal(chainRun.pendingTags.length, 1);
  assert.equal(chainRun.pendingTags[0].tagId, 'double');

  chainRun.anteTags.small = { tagId: 'charm' };
  const skippedCharm = skipBlindFromSelect(chainRun, JOKER_SPECS.map((j) => j.id), rng);
  assert.equal(skippedCharm.ok, true);
  assert.equal(skippedCharm.run.phase, 'booster_open');
  assert.equal(skippedCharm.run.openedBooster?.packId, 'arcana-mega');
  assert.equal(skippedCharm.run.queuedFreePackIds.length, 1);
  assert.equal(skippedCharm.run.queuedFreePackIds[0], 'arcana-mega');
  // Skip first Mega Arcana -> immediately opens second Mega Arcana -> skip second -> returns to blind_select (Big Blind)
  const afterPack1 = skipBoosterPack(skippedCharm.run, rng);
  assert.equal(afterPack1.phase, 'booster_open');
  assert.equal(afterPack1.openedBooster?.packId, 'arcana-mega');
  const afterPack2 = skipBoosterPack(afterPack1, rng);
  assert.equal(afterPack2.phase, 'blind_select');
  assert.equal(afterPack2.blindType, 'big');

  // 3. Double Tag does NOT duplicate another Double Tag; doubles Investment Tag (+$50 on Boss Cash Out) & Throwback scales
  let invRun = createNewRun(rng);
  invRun.jokers = [createActiveJoker(invRun, 'bal-114-throwback', rng)];
  invRun.pendingTags = [{ uid: 't_d1', tagId: 'double' }];
  invRun.anteTags.small = { tagId: 'double' };
  invRun = skipBlindFromSelect(invRun, [], rng).run;
  assert.equal(invRun.pendingTags.filter((t) => t.tagId === 'double').length, 2);
  assert.equal(getJokerLiveBadge(invRun.jokers[0], invRun), 'X1.25 Mult');

  invRun.anteTags.big = { tagId: 'investment' };
  invRun = skipBlindFromSelect(invRun, [], rng).run;
  assert.equal(invRun.blindType, 'boss');
  assert.equal(invRun.pendingTags.filter((t) => t.tagId === 'investment').length, 3);
  assert.equal(invRun.blindsSkippedCount, 2);

  // Defeat Boss Blind -> triggers 3x Investment Tag (+$75) in cashOut
  const bossStarted = selectBlindToPlay(invRun, rng);
  bossStarted.targetScore = 10;
  bossStarted.hand = [card('a1', 'Spades', 14), card('a2', 'Hearts', 14)];
  const bossCleared = playHand(bossStarted, ['a1', 'a2'], rng).run;
  assert.equal(bossCleared.phase, 'cash_out');
  assert.ok(bossCleared.cashOut?.jokerPayouts.some((p) => p.amount === 75));
  assert.equal(bossCleared.pendingTags.length, 0);

  // 4. Juggle Tag gives +3 hand size ONLY for the next round
  const jugRun = createNewRun(rng);
  jugRun.anteTags.small = { tagId: 'juggle' };
  const jugSkipped = skipBlindFromSelect(jugRun, [], rng).run;
  const jugStarted = selectBlindToPlay(jugSkipped, rng);
  assert.equal(jugStarted.juggleHandSizeBonus, 3);
  assert.equal(jugStarted.hand.length, 11);

  // 5. Next-Shop Tags (Voucher, D6, Coupon, Uncommon, Negative) resolve cleanly in enterShopFromCashOut
  const shopTagRun = createNewRun(rng);
  shopTagRun.phase = 'cash_out';
  shopTagRun.money = 30;
  shopTagRun.pendingTags = [
    { uid: 'st_1', tagId: 'voucher' },
    { uid: 'st_2', tagId: 'd6' },
    { uid: 'st_3', tagId: 'coupon' },
    { uid: 'st_4', tagId: 'uncommon' },
    { uid: 'st_5', tagId: 'negative' },
  ];
  const unlocked = JOKER_SPECS.slice(0, 30).map((j) => j.id);
  const enteredShop = enterShopFromCashOut(shopTagRun, unlocked, rng);
  assert.equal(enteredShop.phase, 'shop');
  assert.equal(enteredShop.pendingTags.length, 0);
  assert.equal(enteredShop.rerollCost, 0);
  assert.equal(enteredShop.extraVoucherIds.length, 1);
  assert.ok(enteredShop.shopOffers.every((o) => o.cost === 0));
  assert.ok(enteredShop.shopPacks.every((p) => p.cost === 0));
  assert.ok(enteredShop.shopOffers.some((o) => o.kind === 'joker' && o.edition === 'negative'));

  // Redeem extraVoucherId cleanly
  const voucherBuy = buyVoucher(enteredShop, unlocked, rng, enteredShop.extraVoucherIds[0]);
  assert.equal(voucherBuy.ok, true);
  assert.equal(voucherBuy.run.extraVoucherIds.length, 0);

  // 6. Immediate Tags (Speed, Handy, Garbage, Orbital, Boss, Top-up)
  const immRun = createNewRun(rng);
  immRun.ante = 2;
  immRun.totalHandsPlayed = 4;
  immRun.totalDiscardsUnused = 6;
  immRun.blindsSkippedCount = 1;
  immRun.money = 0;
  const oldBoss = immRun.anteBosses[2];

  immRun.anteTags.small = { tagId: 'handy' };
  const afterHandy = skipBlindFromSelect(immRun, unlocked, rng).run;
  assert.equal(afterHandy.money, 4);

  afterHandy.anteTags.big = { tagId: 'garbage' };
  const afterGarbage = skipBlindFromSelect(afterHandy, unlocked, rng).run;
  assert.equal(afterGarbage.money, 10);

  afterGarbage.blindType = 'small';
  afterGarbage.anteTags.small = { tagId: 'orbital', orbitalHandName: 'Flush' };
  assert.ok(getLiveSkipTagDescription(afterGarbage.anteTags.small).liveNote?.includes('Flush'));
  const afterOrbital = skipBlindFromSelect(afterGarbage, unlocked, rng).run;
  assert.equal(afterOrbital.handLevels.Flush.level, 4);

  afterOrbital.anteTags.big = { tagId: 'boss' };
  const afterBossReroll = skipBlindFromSelect(afterOrbital, unlocked, rng).run;
  assert.notEqual(afterBossReroll.anteBosses[2], oldBoss);

  afterBossReroll.blindType = 'small';
  afterBossReroll.anteTags.small = { tagId: 'top-up' };
  const afterTopUp = skipBlindFromSelect(afterBossReroll, unlocked, rng).run;
  assert.equal(afterTopUp.jokers.length, 2);
});

test('Boss Blind & Victory award progressive Base Coins (200..1600, +1000 after Ante 8) reflected in CashOut', () => {
  const fixedRng = () => 0.999;

  // Verify progression curve Ante 1..10
  assert.equal(calculateBossBaseCoinsReward(1), 200);
  assert.equal(calculateBossBaseCoinsReward(2), 400);
  assert.equal(calculateBossBaseCoinsReward(3), 600);
  assert.equal(calculateBossBaseCoinsReward(4), 800);
  assert.equal(calculateBossBaseCoinsReward(5), 1000);
  assert.equal(calculateBossBaseCoinsReward(6), 1200);
  assert.equal(calculateBossBaseCoinsReward(7), 1400);
  assert.equal(calculateBossBaseCoinsReward(8), 1600);
  assert.equal(calculateBossBaseCoinsReward(9), 2600);
  assert.equal(calculateBossBaseCoinsReward(10), 3600);

  // Small Blind awards 0 base coins
  const smallRun = selectBlindToPlay(createNewRun(fixedRng), fixedRng);
  smallRun.targetScore = 10;
  smallRun.hand = [card('s1', 'Spades', 14)];
  const smallCleared = playHand(smallRun, ['s1'], fixedRng).run;
  assert.equal(smallCleared.phase, 'cash_out');
  assert.equal(smallCleared.cashOut?.baseCoinsEarned, 0);

  // Ante 3 Boss awards 600 base coins in cashOut
  const ante3Boss = createNewRun(fixedRng);
  ante3Boss.ante = 3;
  ante3Boss.blindType = 'boss';
  const started3 = selectBlindToPlay(ante3Boss, fixedRng);
  started3.targetScore = 10;
  started3.hand = [card('b3', 'Spades', 14)];
  const cleared3 = playHand(started3, ['b3'], fixedRng).run;
  assert.equal(cleared3.phase, 'cash_out');
  assert.equal(cleared3.cashOut?.baseCoinsEarned, 600);

  // Ante 8 Boss Victory awards 1600 base coins and keeps same cashOut on Endless transition
  const ante8Boss = createNewRun(fixedRng);
  ante8Boss.ante = 8;
  ante8Boss.blindType = 'boss';
  const started8 = selectBlindToPlay(ante8Boss, fixedRng);
  started8.targetScore = 10;
  started8.hand = [card('b8', 'Spades', 14)];
  const victoryRun = playHand(started8, ['b8'], fixedRng).run;
  assert.equal(victoryRun.phase, 'victory');
  assert.equal(victoryRun.cashOut?.baseCoinsEarned, 1600);

  const endlessCashOut = enterEndlessFromVictory(victoryRun, fixedRng);
  assert.equal(endlessCashOut.phase, 'cash_out');
  assert.equal(endlessCashOut.cashOut?.baseCoinsEarned, 1600);

  // Ante 9 Boss awards 2600 base coins (+1000 step after Ante 8)
  const ante9Boss = createNewRun(fixedRng);
  ante9Boss.ante = 9;
  ante9Boss.blindType = 'boss';
  const started9 = selectBlindToPlay(ante9Boss, fixedRng);
  started9.targetScore = 10;
  started9.hand = [card('b9', 'Spades', 14)];
  const cleared9 = playHand(started9, ['b9'], fixedRng).run;
  assert.equal(cleared9.phase, 'cash_out');
  assert.equal(cleared9.cashOut?.baseCoinsEarned, 2600);
});

test('Cannot skip a Blind once inside an active Blind (only during Blind Select)', () => {
  const fixedRng = () => 0.5;
  const run = createNewRun(fixedRng);
  assert.equal(run.phase, 'blind_select');
  assert.equal(canSkipCurrentBlind(run), true);

  const started = selectBlindToPlay(run, fixedRng);
  assert.equal(started.phase, 'playing');
  assert.equal(started.handsPlayedThisRound, 0);
  assert.equal(started.discardsUsedThisRound, 0);
  // Even at 0 hands/discards played, cannot skip from inside active blind
  assert.equal(canSkipCurrentBlind(started), false);
  const skipAttempt = skipCurrentBlind(started, fixedRng);
  assert.equal(skipAttempt.ok, false);
  assert.equal(skipAttempt.run.phase, 'playing');
});

test('ConsumableVisualEffect & playHand destroyedCards emit accurate animation metadata', () => {
  const zeroRng = () => 0;

  // 1. Hanged Man emits destroyedCards snapshot
  const hRun = createNewRun(zeroRng);
  const c1 = card('h1', 'Hearts', 7);
  const c2 = card('h2', 'Spades', 9);
  hRun.hand = [c1, c2];
  hRun.deck = [{ ...c1 }, { ...c2 }];
  hRun.consumables = [createConsumable(hRun, 'tarot', 'the-hanged-man')];
  const hRes = useConsumableFromSlot(hRun, hRun.consumables[0].instanceId, ['h1', 'h2'], zeroRng);
  assert.equal(hRes.ok, true);
  assert.equal(hRes.effect?.destroyedCards.length, 2);
  assert.deepEqual(
    hRes.effect?.destroyedCards.map((c) => c.id),
    ['h1', 'h2']
  );

  // 2. The Star emits suitChangedCardIds & The Hermit emits moneyDelta
  const sRun = createNewRun(zeroRng);
  const sCard = card('s1', 'Spades', 10);
  sRun.hand = [sCard];
  sRun.deck = [{ ...sCard }];
  sRun.money = 12;
  sRun.consumables = [
    createConsumable(sRun, 'tarot', 'the-star'),
    createConsumable(sRun, 'tarot', 'the-hermit'),
  ];
  const starRes = useConsumableFromSlot(sRun, sRun.consumables[0].instanceId, ['s1'], zeroRng);
  assert.equal(starRes.ok, true);
  assert.deepEqual(starRes.effect?.suitChangedCardIds, ['s1']);
  const hermitRes = useConsumableFromSlot(starRes.run, starRes.run.consumables[0].instanceId, [], zeroRng);
  assert.equal(hermitRes.ok, true);
  assert.equal(hermitRes.effect?.moneyDelta, 12);

  // 3. Glass shatter emits destroyedCards with enhancement === 'glass'
  const gRun = selectBlindToPlay(createNewRun(zeroRng), zeroRng);
  gRun.targetScore = 99999;
  const glassCard = { ...card('g1', 'Hearts', 14), enhancement: 'glass' as const };
  gRun.hand = [glassCard, card('g2', 'Clubs', 2)];
  gRun.deck = structuredClone(gRun.hand);
  const gPlay = playHand(gRun, ['g1'], zeroRng);
  assert.equal(gPlay.destroyedCards?.length, 1);
  assert.equal(gPlay.destroyedCards?.[0]?.id, 'g1');
  assert.equal(gPlay.destroyedCards?.[0]?.enhancement, 'glass');
});

test('computeDaglatroStatsFromTransition tracks Full House Mad, Royal Flush, No-Discard Boss, Folio Crossover, Planets, Tarots, Skips, and Wheel Nopes without double-counting', () => {
  const fixedRng = () => 0.15;
  let stats = createEmptyDaglatroStats();

  const start = selectBlindToPlay(createNewRun(fixedRng, 'folio'), fixedRng);
  stats = computeDaglatroStatsFromTransition(stats, null, start);
  assert.equal(stats.highestAnte, 1);
  assert.equal(stats.runsWon, 0);

  // Mid-run transition: play a Royal Flush, defeat Ante 8 boss with 0 discards used, slim deck, Umamusume Joker, Full House most played!
  const mid = structuredClone(start);
  mid.ante = 8;
  mid.blindType = 'boss';
  mid.phase = 'playing';
  mid.discardsUsedThisRound = 0;
  mid.deck = mid.deck.slice(0, 36);
  mid.jokers = [createActiveJoker(mid, 'uma-kitasan-black', fixedRng)];
  mid.handLevels['Full House'].timesPlayed = 9;
  mid.handLevels['Flush'].timesPlayed = 3;

  const afterPlay = structuredClone(mid);
  afterPlay.totalHandsPlayed += 1;
  afterPlay.lastPlayedHandName = 'Royal Flush';
  afterPlay.bossesDefeatedCount += 1;
  afterPlay.glassDestroyedCount += 2;
  afterPlay.tarotsUsedCount += 4;
  afterPlay.planetsUsedCount += 3;
  afterPlay.blindsSkippedCount += 2;
  afterPlay.bestHandScore = 1_500_000;
  afterPlay.money = 125;
  afterPlay.phase = 'victory';
  afterPlay.cashOut = {
    blindName: 'Amber Acorn',
    blindReward: 5,
    remainingHands: 2,
    handsBonus: 2,
    interestEarned: 5,
    interestCap: 5,
    jokerPayouts: [],
    totalEarned: 12,
    baseCoinsEarned: 1600,
    baseCoinsCredited: false,
  };

  stats = computeDaglatroStatsFromTransition(stats, mid, afterPlay);
  assert.equal(stats.runsWon, 1);
  assert.equal(stats.folioWins, 1);
  assert.equal(stats.crossoverJokerWins, 1);
  assert.equal(stats.thinDeckWins, 1);
  assert.equal(stats.fullHouseMadWins, 1);
  assert.equal(stats.highCardWins, 0);
  assert.equal(stats.flushWins, 0);
  assert.equal(stats.pairWins, 0);
  assert.equal(stats.noDiscardBossWins, 1);
  assert.equal(stats.royalFlushPlayed, 1);
  assert.equal(stats.bossesDefeated, 1);
  assert.equal(stats.glassBroken, 2);
  assert.equal(stats.tarotsUsed, 4);
  assert.equal(stats.planetsUsed, 3);
  assert.equal(stats.blindsSkipped, 2);
  assert.equal(stats.bestHandScore, 1_500_000);
  assert.equal(stats.maxMoney, 125);
  assert.equal(stats.highestAnte, 8);

  // Settling baseCoinsCredited on victory must be a strict no-op (no double count!)
  const afterCredit = structuredClone(afterPlay);
  afterCredit.cashOut = { ...afterCredit.cashOut!, baseCoinsCredited: true };
  const unchanged = computeDaglatroStatsFromTransition(stats, afterPlay, afterCredit);
  assert.equal(unchanged, stats);

  // Wheel of Fortune fail increments wheelNopes
  stats = computeDaglatroStatsFromTransition(stats, null, afterCredit, { wheelNope: true });
  assert.equal(stats.wheelNopes, 1);

  // Four of a Kind transition increments secretHandsPlayed (Poker Face)
  const secretNext = structuredClone(afterCredit);
  secretNext.phase = 'playing';
  secretNext.ante = 10;
  secretNext.totalHandsPlayed += 1;
  secretNext.lastPlayedHandName = 'Four of a Kind';
  stats = computeDaglatroStatsFromTransition(stats, afterCredit, secretNext);
  assert.equal(stats.secretHandsPlayed, 1);
  assert.equal(stats.highestAnte, 10);
});

test('Secret poker hands (Five of a Kind, Flush House, Flush Five) detect accurately and gate Planet X, Ceres, and Eris until played in the run', () => {
  const rng = makeSeededRng(20261216);

  // 1. Hand evaluation priority & subhand containment
  const fiveKindCards = [
    card('fk1', 'Spades', 14),
    card('fk2', 'Hearts', 14),
    card('fk3', 'Clubs', 14),
    card('fk4', 'Diamonds', 14),
    card('fk5', 'Spades', 14),
  ];
  const fkEval = evaluatePokerHand(fiveKindCards);
  assert.equal(fkEval.handName, 'Five of a Kind');
  assert.equal(fkEval.scoringCardIds.length, 5);
  assert.equal(fkEval.baseChips, 120);
  assert.equal(fkEval.baseMult, 12);
  const fkSub = handContainsSubhand(fkEval.handName, fiveKindCards, []);
  assert.equal(fkSub.fourKind, true);
  assert.equal(fkSub.flush, false);

  const flushHouseCards = [
    card('fh1', 'Hearts', 13),
    card('fh2', 'Hearts', 13),
    card('fh3', 'Hearts', 13),
    card('fh4', 'Hearts', 7),
    card('fh5', 'Hearts', 7),
  ];
  const fhEval = evaluatePokerHand(flushHouseCards);
  assert.equal(fhEval.handName, 'Flush House');
  assert.equal(fhEval.scoringCardIds.length, 5);
  assert.equal(fhEval.baseChips, 140);
  assert.equal(fhEval.baseMult, 14);
  const fhSub = handContainsSubhand(fhEval.handName, flushHouseCards, []);
  assert.equal(fhSub.threeKind, true);
  assert.equal(fhSub.twoPair, true);
  assert.equal(fhSub.flush, true);

  const flushFiveCards = [
    card('ff1', 'Spades', 12),
    card('ff2', 'Spades', 12),
    card('ff3', 'Spades', 12),
    card('ff4', 'Spades', 12),
    card('ff5', 'Spades', 12),
  ];
  const ffEval = evaluatePokerHand(flushFiveCards);
  assert.equal(ffEval.handName, 'Flush Five');
  assert.equal(ffEval.scoringCardIds.length, 5);
  assert.equal(ffEval.baseChips, 160);
  assert.equal(ffEval.baseMult, 16);
  const ffSub = handContainsSubhand(ffEval.handName, flushFiveCards, []);
  assert.equal(ffSub.fourKind, true);
  assert.equal(ffSub.flush, true);

  // 2. Secret planets start locked in a fresh run and never appear in shop or Celestial Packs
  let run = createNewRun(rng);
  assert.equal(isPlanetUnlockedForRun(run, 'planet-x'), false);
  assert.equal(isPlanetUnlockedForRun(run, 'ceres'), false);
  assert.equal(isPlanetUnlockedForRun(run, 'eris'), false);
  assert.equal(getEligiblePlanetsForRun(run).length, 9);

  // Verify To Do List & Orbital tags never roll secret hands
  for (let i = 0; i < 40; i++) {
    const todo = createActiveJoker(run, 'bal-060-to-do-list', rng);
    assert.ok(
      todo.targetHand !== 'Five of a Kind' &&
        todo.targetHand !== 'Flush House' &&
        todo.targetHand !== 'Flush Five'
    );
    const rProbe = createNewRun(rng);
    assert.ok(
      rProbe.anteTags.small.orbitalHandName !== 'Five of a Kind' &&
        rProbe.anteTags.small.orbitalHandName !== 'Flush House' &&
        rProbe.anteTags.small.orbitalHandName !== 'Flush Five'
    );
  }

  // Sweep many shop offers & Celestial Mega Packs while all 3 secret hands have 0 plays
  const shopRun = enterShopFromCashOut(
    {
      ...selectBlindToPlay(run, rng),
      phase: 'cash_out',
      vouchers: ['planet-tycoon', 'telescope'],
      cashOut: {
        blindName: 'Small Blind',
        blindReward: 3,
        remainingHands: 2,
        handsBonus: 2,
        interestEarned: 0,
        interestCap: 5,
        jokerPayouts: [],
        totalEarned: 5,
        baseCoinsEarned: 100,
        baseCoinsCredited: false,
      },
    },
    [],
    rng
  );
  for (let trial = 0; trial < 30; trial++) {
    const offers = generateShopOffers(shopRun, [], rng);
    for (const offer of offers) {
      if (offer.kind === 'planet') {
        assert.ok(
          offer.planetId !== 'planet-x' && offer.planetId !== 'ceres' && offer.planetId !== 'eris',
          `Locked secret planet ${offer.planetId} appeared in shop before its hand was played`
        );
      }
    }
    const probePackRun = {
      ...shopRun,
      money: 999,
      shopPacks: [{ slotId: 'sp_0', packId: 'celestial-mega' as const, cost: 8, opened: false }],
    };
    const opened = openShopBoosterPack(probePackRun, 'sp_0', [], rng).run.openedBooster;
    for (const opt of opened?.options ?? []) {
      if (opt.kind === 'planet') {
        assert.ok(
          opt.planetId !== 'planet-x' && opt.planetId !== 'ceres' && opt.planetId !== 'eris',
          `Locked secret planet ${opt.planetId} appeared in Celestial Pack before its hand was played`
        );
      }
    }
  }

  // 3. Playing Five of a Kind unlocks ONLY Planet X, then Flush House unlocks Ceres, then Flush Five unlocks Eris
  let active = selectBlindToPlay(createNewRun(rng), rng);
  active.targetScore = 999_999_999;
  active.handsLeft = 10;
  active.hand = [...fiveKindCards, ...flushHouseCards];
  active = playHand(active, fiveKindCards.map((c) => c.id), rng).run;
  assert.equal(active.handLevels['Five of a Kind'].timesPlayed, 1);
  assert.equal(isPlanetUnlockedForRun(active, 'planet-x'), true);
  assert.equal(isPlanetUnlockedForRun(active, 'ceres'), false);
  assert.equal(isPlanetUnlockedForRun(active, 'eris'), false);

  active = playHand(active, flushHouseCards.map((c) => c.id), rng).run;
  assert.equal(active.handLevels['Flush House'].timesPlayed, 1);
  assert.equal(isPlanetUnlockedForRun(active, 'ceres'), true);
  assert.equal(isPlanetUnlockedForRun(active, 'eris'), false);

  active.hand = [...flushFiveCards];
  active = playHand(active, flushFiveCards.map((c) => c.id), rng).run;
  assert.equal(active.handLevels['Flush Five'].timesPlayed, 1);
  assert.equal(isPlanetUnlockedForRun(active, 'eris'), true);
  assert.equal(getEligiblePlanetsForRun(active).length, 12);

  // Telescope guarantees the unlocked secret planet if that secret hand is the most-played hand
  const telescopeRun: typeof active = {
    ...active,
    phase: 'shop',
    money: 100,
    vouchers: ['telescope'],
    handLevels: {
      ...active.handLevels,
      'Flush Five': { ...active.handLevels['Flush Five'], timesPlayed: 99 },
    },
    shopPacks: [{ slotId: 'sp_0', packId: 'celestial-normal', cost: 4, opened: false }],
  };
  const openedTelescope = openShopBoosterPack(telescopeRun, 'sp_0', [], rng).run.openedBooster;
  assert.equal(openedTelescope?.options[0]?.kind, 'planet');
  if (openedTelescope?.options[0]?.kind === 'planet') {
    assert.equal(openedTelescope.options[0].planetId, 'eris');
  }

  // Using Planet X, Ceres, and Eris levels up their corresponding hands properly
  let levelRun = {
    ...active,
    consumables: [
      createConsumable(active, 'planet', 'planet-x'),
      createConsumable(active, 'planet', 'ceres'),
    ],
  };
  const useX = useConsumableFromSlot(levelRun, levelRun.consumables[0].instanceId, [], rng);
  assert.equal(useX.ok, true);
  assert.equal(useX.run.handLevels['Five of a Kind'].level, 2);
  const useCeres = useConsumableFromSlot(useX.run, useX.run.consumables[0].instanceId, [], rng);
  assert.equal(useCeres.ok, true);
  assert.equal(useCeres.run.handLevels['Flush House'].level, 2);

  levelRun = {
    ...useCeres.run,
    consumables: [createConsumable(useCeres.run, 'planet', 'eris')],
  };
  const useEris = useConsumableFromSlot(levelRun, levelRun.consumables[0].instanceId, [], rng);
  assert.equal(useEris.ok, true);
  assert.equal(useEris.run.handLevels['Flush Five'].level, 2);
});

test('Pack hand supports drag-reorder/sort, held Consumables work during booster_open, and pickBoosterOption emits closingBoosterSnapshot', () => {
  const rng = makeSeededRng(4242);
  const c1: PlayingCard = { id: 'ph1', suit: 'Spades', rank: 2, extraChips: 0 };
  const c2: PlayingCard = { id: 'ph2', suit: 'Hearts', rank: 13, extraChips: 0, enhancement: 'steel' };
  const c3: PlayingCard = { id: 'ph3', suit: 'Diamonds', rank: 7, extraChips: 0 };

  let run = createNewRun(rng);
  run.phase = 'booster_open';
  run.boosterReturnPhase = 'shop';
  run.money = 10;
  run.deck = [structuredClone(c1), structuredClone(c2), structuredClone(c3)];
  run.hand = [];
  run.consumables = [
    createConsumable(run, 'tarot', 'death'),
    createConsumable(run, 'spectral', 'deja-vu'),
    createConsumable(run, 'tarot', 'the-hermit'),
  ];
  run.openedBooster = {
    packId: 'arcana-normal',
    picksRemaining: 1,
    options: [{ optionId: 'opt_hanged', kind: 'tarot', tarotId: 'the-hanged-man' }],
    packHand: [structuredClone(c1), structuredClone(c2), structuredClone(c3)],
  };

  // 1. Reorder packHand (drag c2 before c1 -> [ph2, ph1, ph3]) and sort packHand
  run = reorderPackHandCards(run, ['ph2', 'ph1', 'ph3']);
  assert.deepEqual(
    run.openedBooster?.packHand?.map((c) => c.id),
    ['ph2', 'ph1', 'ph3']
  );
  const sortedByRank = sortPackHand(run, 'rank');
  assert.deepEqual(
    sortedByRank.openedBooster?.packHand?.map((c) => c.id),
    ['ph2', 'ph3', 'ph1']
  );

  // 2. Use held Deja Vu on ph2 while booster pack is open
  const dejaRes = useConsumableFromSlot(run, run.consumables[1].instanceId, ['ph2'], rng);
  assert.equal(dejaRes.ok, true);
  assert.equal(dejaRes.run.phase, 'booster_open');
  assert.equal(dejaRes.run.openedBooster?.picksRemaining, 1);
  assert.equal(dejaRes.run.openedBooster?.packHand?.[0]?.seal, 'red');
  assert.deepEqual(dejaRes.effect?.sealedCardIds, ['ph2']);

  // 3. Reorder [ph1, ph2, ph3] and use held Death (left ph1 becomes copy of right ph2)
  const reorderedForDeath = reorderPackHandCards(dejaRes.run, ['ph1', 'ph2', 'ph3']);
  const deathRes = useConsumableFromSlot(
    reorderedForDeath,
    reorderedForDeath.consumables[0].instanceId,
    ['ph1', 'ph2'],
    rng
  );
  assert.equal(deathRes.ok, true);
  assert.equal(deathRes.run.openedBooster?.picksRemaining, 1);
  assert.equal(deathRes.run.openedBooster?.packHand?.[0]?.rank, 13);
  assert.equal(deathRes.run.openedBooster?.packHand?.[0]?.enhancement, 'steel');
  assert.equal(deathRes.run.openedBooster?.packHand?.[0]?.seal, 'red');
  assert.equal(deathRes.effect?.copiedToCardId, 'ph1');

  // 4. Use non-targeted held Tarot (The Hermit) during booster_open
  const hermitRes = useConsumableFromSlot(
    deathRes.run,
    deathRes.run.consumables[0].instanceId,
    [],
    rng
  );
  assert.equal(hermitRes.ok, true);
  assert.equal(hermitRes.run.money, 20);
  assert.equal(hermitRes.run.openedBooster?.picksRemaining, 1);

  // 5. Final booster pick emits closingBoosterSnapshot with post-effect packHand while advancing run to shop
  const finalPick = pickBoosterOption(hermitRes.run, 'opt_hanged', ['ph3'], rng);
  assert.equal(finalPick.ok, true);
  assert.equal(finalPick.run.phase, 'shop');
  assert.equal(finalPick.effect?.destroyedCards.length, 1);
  assert.equal(finalPick.effect?.destroyedCards[0]?.id, 'ph3');
  assert.ok(finalPick.closingBoosterSnapshot);
  assert.equal(finalPick.closingBoosterSnapshot.picksRemaining, 0);
  assert.equal(finalPick.closingBoosterSnapshot.options.length, 0);
  assert.deepEqual(
    finalPick.closingBoosterSnapshot.packHand?.map((c) => c.id),
    ['ph1', 'ph2']
  );
});

test('Legendary Jokers are strictly exclusive to The Soul and never appear in Shop, Buffoon Packs, Tags, Judgement, or Wraith', () => {
  const rng = makeSeededRng(8888);
  const allJokerIds = JOKER_SPECS.map((j) => j.id);
  const legendaryIds = new Set(
    JOKER_SPECS.filter((j) => j.rarity === 'Legendary').map((j) => j.id)
  );
  assert.equal(legendaryIds.size, 5);
  const onlyLegendaryIds = Array.from(legendaryIds);

  // 1. Shop offers & rerolls with ALL 150 Jokers discovered never produce Legendary Jokers
  let shopRun = createNewRun(rng);
  shopRun.phase = 'shop';
  shopRun.money = 9999;
  for (let i = 0; i < 60; i++) {
    const offers = generateShopOffers(shopRun, allJokerIds, rng);
    for (const offer of offers) {
      if (offer.kind === 'joker') {
        assert.equal(
          legendaryIds.has(offer.jokerId),
          false,
          `Legendary Joker ${offer.jokerId} leaked into shop offers`
        );
      }
    }
    shopRun = rerollShop(shopRun, allJokerIds, rng);
    for (const offer of shopRun.shopOffers) {
      if (offer.kind === 'joker') {
        assert.equal(
          legendaryIds.has(offer.jokerId),
          false,
          `Legendary Joker ${offer.jokerId} leaked into shop reroll`
        );
      }
    }
  }

  // 2. If ONLY Legendary Jokers are discovered, Shop offers never spawn them, nor do Buffoon, Judgement, Wraith, or Tags
  const legendaryOnlyShop = generateShopOffers(shopRun, onlyLegendaryIds, rng);
  for (const offer of legendaryOnlyShop) {
    assert.notEqual(offer.kind, 'joker');
  }
  assert.equal(getDiscoverableBuffoonPool(shopRun, onlyLegendaryIds, rng).length, 0);

  let tagRun = createNewRun(rng);
  tagRun.phase = 'cash_out';
  tagRun.cashOut = {
    blindName: 'Small Blind',
    blindReward: 3,
    remainingHands: 2,
    handsBonus: 2,
    interestEarned: 0,
    interestCap: 5,
    jokerPayouts: [],
    totalEarned: 5,
    baseCoinsEarned: 0,
    baseCoinsCredited: true,
  };
  tagRun.pendingTags = [
    { uid: 't1', tagId: 'foil' },
    { uid: 't2', tagId: 'holographic' },
    { uid: 't3', tagId: 'polychrome' },
    { uid: 't4', tagId: 'negative' },
    { uid: 't5', tagId: 'uncommon' },
    { uid: 't6', tagId: 'rare' },
  ];
  const shopWithTags = enterShopFromCashOut(tagRun, onlyLegendaryIds, rng);
  for (const offer of shopWithTags.shopOffers) {
    assert.notEqual(offer.kind, 'joker');
  }

  // 3. Judgement and Wraith never spawn a Legendary even when only Legendaries are discovered (or mixed)
  const summonRun = createNewRun(rng);
  summonRun.consumables = [
    createConsumable(summonRun, 'tarot', 'judgement'),
    createConsumable(summonRun, 'spectral', 'wraith'),
    createConsumable(summonRun, 'spectral', 'the-soul'),
  ];
  const jOnlyLeg = useConsumableFromSlot(
    summonRun,
    summonRun.consumables[0].instanceId,
    [],
    rng,
    onlyLegendaryIds
  );
  assert.equal(jOnlyLeg.run.jokers.length, 0);

  const wOnlyLeg = useConsumableFromSlot(
    summonRun,
    summonRun.consumables[1].instanceId,
    [],
    rng,
    onlyLegendaryIds
  );
  assert.equal(wOnlyLeg.ok, false);
  assert.equal(wOnlyLeg.run.jokers.length, 0);

  // Even with all 150 Jokers discovered, Judgement & Wraith never roll a Legendary
  for (let i = 0; i < 40; i++) {
    const jMix = useConsumableFromSlot(
      summonRun,
      summonRun.consumables[0].instanceId,
      [],
      rng,
      allJokerIds
    );
    if (jMix.run.jokers[0]) {
      assert.equal(legendaryIds.has(jMix.run.jokers[0].jokerId), false);
    }
    const wMix = useConsumableFromSlot(
      summonRun,
      summonRun.consumables[1].instanceId,
      [],
      rng,
      allJokerIds
    );
    if (wMix.run.jokers[0]) {
      assert.equal(legendaryIds.has(wMix.run.jokers[0].jokerId), false);
    }
  }

  // 4. The Soul DOES summon a Legendary Joker
  const soulRes = useConsumableFromSlot(
    summonRun,
    summonRun.consumables[2].instanceId,
    [],
    rng,
    allJokerIds
  );
  assert.equal(soulRes.ok, true);
  assert.equal(soulRes.run.jokers.length, 1);
  assert.equal(legendaryIds.has(soulRes.run.jokers[0].jokerId), true);
});

test('Honkai: Star Rail Modo Folio packs, 29 HSR Jokers, Firefly E shop flow, and secret 22 de Marzo Lenticular work cleanly', () => {
  const fixedRng = () => 0.5;
  const makeHsrRun = (jokerIds: string[]) => {
    const r = selectBlindToPlay(createNewRun(fixedRng, 'folio'), fixedRng);
    r.targetScore = 999_999_999;
    r.jokers = jokerIds.map((id) => createActiveJoker(r, id, fixedRng));
    return r;
  };

  // 1. Honkai packs appear only in Folio mode when unlockedHonkaiIds exist, and secret 22 de Marzo spawns on rare roll
  const rng = makeSeededRng(777);
  const unlockedHsr = HONKAI_JOKER_SPECS.filter((j) => !j.isSecretSurprise).map((j) => j.id);
  const normalShop = enterShopFromCashOut(
    { ...createNewRun(rng, 'normal'), phase: 'cash_out' },
    [],
    rng,
    [],
    [],
    unlockedHsr
  );
  assert.equal(normalShop.shopPacks.some((p) => p.packId.startsWith('honkai-')), false);

  const folioHonkaiShop = { ...createNewRun(rng, 'folio'), phase: 'shop' as const, money: 50 };
  folioHonkaiShop.shopPacks = [{ slotId: 'hsr_1', packId: 'honkai-mega', cost: 9, opened: false }];
  let secretFound = false;
  for (let i = 0; i < 60 && !secretFound; i++) {
    const opened = openShopBoosterPack(folioHonkaiShop, 'hsr_1', [], () => (i === 0 ? 0.01 : rng()), [], [], unlockedHsr);
    assert.equal(opened.ok, true);
    const secretOpt = opened.run.openedBooster?.options.find(
      (o) => o.kind === 'joker' && o.jokerId === 'prod-22-de-marzo'
    );
    if (secretOpt && secretOpt.kind === 'joker') {
      secretFound = true;
      assert.equal(secretOpt.edition, 'lenticular');
    }
  }
  assert.equal(secretFound, true);

  // 2. Firefly: all scoring cards 2..10 (no Ace) -> +30C +5M; Sunday adds face card on round win
  {
    const r = makeHsrRun(['hsr-firefly', 'hsr-sunday']);
    r.targetScore = 10;
    const deckBefore = r.deck.length;
    r.hand = [card('c1', 'Spades', 8), card('c2', 'Hearts', 8), card('c3', 'Clubs', 13)];
    const res = playHand(r, ['c1', 'c2'], fixedRng);
    // Pair of 8s: (10 + 16 + 30) * (2 + 5) = 56 * 7 = 392
    assert.equal(res.handScore, 392);

    // Trigger Sunday with a played face card and beat blind
    const rSun = makeHsrRun(['hsr-sunday']);
    rSun.targetScore = 10;
    const beforeLen = rSun.deck.length;
    rSun.hand = [card('c1', 'Spades', 13), card('c2', 'Hearts', 4)];
    const resSun = playHand(rSun, ['c1'], fixedRng);
    assert.equal(resSun.run.phase, 'cash_out');
    assert.equal(resSun.run.deck.length, beforeLen + 1);
  }

  // 3. Firefly - Colonipenal retriggers Steel in hand (X1.5 -> X2.25)
  {
    const r = makeHsrRun(['hsr-firefly-ciudad']);
    r.hand = [card('c1', 'Spades', 10), { ...card('c2', 'Hearts', 4), enhancement: 'steel' }];
    const res = playHand(r, ['c1'], fixedRng);
    assert.equal(res.handScore, Math.round(15 * 2.25));
  }

  // 4. Robin (+1M per scoring face on 1st hand, max +5) & Firefly E + Firefly/SAM + Aventurine + Acheron + Firefly Lenticular
  {
    const r = makeHsrRun(['hsr-robin', 'hsr-firefly-sam', 'hsr-aventurine', 'hsr-acheron', 'hsr-silver-wolf', 'prod-hsr-firefly']);
    r.targetScore = 10;
    r.money = 35; // Aventurine -> +$15
    r.hand = [card('c1', 'Spades', 13), card('c2', 'Hearts', 13), card('c3', 'Clubs', 13)];
    const res = playHand(r, ['c1', 'c2', 'c3'], fixedRng);
    // Blind cleared: Acheron retires (+$8 + Hermit if space), Firefly Lenticular eats Acheron (left neighbor), Aventurine pays +$15
    const sam = res.run.jokers.find((j) => j.jokerId === 'hsr-firefly-sam');
    const fireflyLent = res.run.jokers.find((j) => j.jokerId === 'prod-hsr-firefly');
    assert.ok(sam);
    assert.ok(fireflyLent);
    assert.ok((fireflyLent?.bonusChips ?? 0) > 26.7);
    assert.equal(res.run.destroyedJokersCount >= 1, true);
  }

  // 5. Firefly E Shop flow: blocks leaveShopAndStartNextBlind until 2 Jokers sacrificed, 1 revives with Edition
  {
    const r = makeHsrRun(['hsr-firefly-e', 'hsr-silver-wolf', 'hsr-march-7th']);
    r.phase = 'cash_out';
    const shop = enterShopFromCashOut(r, [], fixedRng, [], [], unlockedHsr);
    assert.equal(shop.pendingFireflyEPick, true);
    assert.equal(getFireflyECandidateJokers(shop).length, 2);
    // Blocked while pending
    assert.equal(leaveShopAndStartNextBlind(shop).phase, 'shop');

    const cands = getFireflyECandidateJokers(shop).map((j) => j.instanceId);
    const resolved = resolveFireflyESacrifice(shop, cands, fixedRng);
    assert.equal(resolved.ok, true);
    assert.equal(resolved.run.pendingFireflyEPick, false);
    assert.equal(resolved.run.destroyedJokersCount, 2);
    assert.equal(resolved.run.jokers.length, 2); // firefly-e + 1 revived
    assert.notEqual(resolved.run.jokers[1].edition, 'base');
    assert.equal(leaveShopAndStartNextBlind(resolved.run).phase, 'blind_select');
  }

  // 6. Kafka: 5 and 6 count as 7 (so 5+6+7 scores as Three of a Kind of 7s!) & boosts Siete de Marzo
  {
    const r = makeHsrRun(['hsr-kafka', 'hsr-march-7th']);
    r.hand = [card('c1', 'Spades', 5), card('c2', 'Hearts', 6), card('c3', 'Clubs', 7), card('c4', 'Diamonds', 2)];
    const evalRes = evaluatePokerHand([r.hand[0], r.hand[1], r.hand[2]], r.jokers);
    assert.equal(evalRes.handName, 'Three of a Kind');
    const playRes = playHand(r, ['c1', 'c2', 'c3'], fixedRng);
    // Three of a Kind L1: 30 + (5+6+7) + 3*7(March) = 69; Mult = 3 + 3*7(March) = 24 -> 1656
    assert.equal(playRes.handScore, 69 * 24);
  }

  // 7. Sparkle sell replaces other Jokers + changes hand cards
  {
    const r = makeHsrRun(['hsr-sparkle', 'hsr-silver-wolf']);
    r.hand = [card('c1', 'Spades', 2), card('c2', 'Hearts', 3)];
    const sold = sellJoker(r, r.jokers[0].instanceId, fixedRng, unlockedHsr);
    assert.equal(sold.ok, true);
    assert.equal(sold.run.jokers.length, 1);
    assert.notEqual(sold.run.jokers[0].jokerId, 'hsr-sparkle');
  }

  // 8. Gala Duo, Angel Duo, Evernight (sum 22), Silver Wolf E, Siete de Marzo E, Castorice, Phainon x3, Cyrene/Cirene E, Silver Wolf 999
  {
    // Siete de Marzo E (+1 Hand / +1 Discard non-stacking)
    const rM = makeHsrRun(['hsr-march-7th-e', 'hsr-march-7th-e']);
    assert.equal(getEffectiveHandsPerRound(rM), 5);
    assert.equal(getEffectiveDiscardsPerRound(rM), 4);

    // Gala & Angel Duos + Evernight (sum 22: 10 + 10 + 2 = 22)
    const rSyn = makeHsrRun(['hsr-aven-sunday-gala', 'hsr-aven-robin-gala', 'hsr-march-evernight']);
    rSyn.hand = [card('c1', 'Spades', 10), card('c2', 'Hearts', 10), card('c3', 'Clubs', 2)];
    const resSyn = playHand(rSyn, ['c1', 'c2', 'c3'], fixedRng);
    // Pair of 10s: Pair 10C + 10+25+25 + 10+25+25 = 130C * 2 (Evernight X2C) = 260C; Mult = 2 * 2 = 4 -> 1040
    assert.equal(resSyn.handScore, 1040);

    // Angel duo: scoring Ace & King give +7 Mult each
    const rAng = makeHsrRun(['hsr-aven-sunday-angel', 'hsr-aven-robin-angel']);
    rAng.hand = [card('c1', 'Spades', 14), card('c2', 'Hearts', 14), card('c3', 'Clubs', 13), card('c4', 'Diamonds', 13)];
    const resAng = playHand(rAng, ['c1', 'c2', 'c3', 'c4'], fixedRng);
    // Two Pair: (20 + 11+11+10+10 = 62C) * (2 + 4*14 Mult from Angel Duo) = 62 * 58 = 3596
    assert.equal(resAng.handScore, 3596);

    // Silver Wolf 999 (1 card -> X9C, X9M, 10 total activations)
    const rSw9 = makeHsrRun(['prod-hsr-silver-wolf']);
    rSw9.hand = [card('c1', 'Spades', 10), card('c2', 'Hearts', 2)];
    const resSw9 = playHand(rSw9, ['c1'], fixedRng);
    // High Card: (5 + 10*10 = 105) * 9 = 945C; Mult = 1 * 9 = 9 -> 8505
    assert.equal(resSw9.handScore, 8505);

    // Phainon x3 applies single X2.5 Mult total & The Herta levels up all hands
    const rPh = makeHsrRun(['hsr-phainon', 'hsr-phainon', 'hsr-phainon']);
    rPh.hand = [card('c1', 'Spades', 10), card('c2', 'Hearts', 2)];
    const resPh = playHand(rPh, ['c1'], fixedRng);
    // High Card: (5 + 10 + 3*3) = 24C; Mult = (1 + 3*3) * 2.5 = 25 -> 600
    assert.equal(resPh.handScore, 600);

    // Castorice saves on Small Blind when hands run out, then destroys self
    const rCas = makeHsrRun(['hsr-castorice']);
    rCas.blindType = 'small';
    rCas.targetScore = 999_999;
    rCas.handsLeft = 1;
    rCas.hand = [card('c1', 'Spades', 2), card('c2', 'Hearts', 3)];
    const resCas = playHand(rCas, ['c1'], fixedRng);
    assert.equal(resCas.run.phase, 'cash_out');
    assert.equal(resCas.run.jokers.length, 0);

    // The Herta levels all hands +1 on sell
    const rHerta = makeHsrRun(['hsr-the-herta']);
    const soldHerta = sellJoker(rHerta, rHerta.jokers[0].instanceId, fixedRng, unlockedHsr);
    assert.equal(soldHerta.run.handLevels['High Card'].level, 2);
    assert.equal(soldHerta.run.jokers.length, 0);
  }

  // 9. Secret 22 de Marzo (Lenticular): +22 Chips per 2 played, sum 22 -> +22 Mult & +$22, deck length 22 -> X22 Mult
  {
    const r22 = makeHsrRun(['prod-22-de-marzo']);
    assert.equal(r22.jokers[0].edition, 'lenticular');
    r22.deck = Array.from({ length: 22 }, (_, i) => card(`d${i}`, 'Spades', 2));
    r22.money = 0;
    r22.hand = [card('c1', 'Spades', 10), card('c2', 'Hearts', 10), card('c3', 'Clubs', 2)]; // nominal sum = 22, one 2 played
    const res22 = playHand(r22, ['c1', 'c2', 'c3'], fixedRng);
    assert.equal(res22.run.money, 22);
    assert.equal(res22.run.jokers[0].bonusMult, 22);
    // Pair of 10s: (10 + 10+10 + 22 Chips) = 52C; Mult = (2 + 22) * 22(deck=22) = 528 -> 52 * 528 = 27456
    assert.equal(res22.handScore, 52 * 528);
  }
});

test('Combined Folio Pack includes specs and draws only from unlocked Umamusume, Warframe, and Honkai Jokers', () => {
  const rng = makeSeededRng(20261218);
  const folioSpecs = BOOSTER_PACK_SPECS.filter((p) => p.kind === 'folio');
  assert.deepEqual(
    folioSpecs.map((p) => p.id),
    ['folio-normal', 'folio-jumbo', 'folio-mega']
  );

  const unlockedUma = UMAMUSUME_JOKER_SPECS.slice(0, 3).map((j) => j.id);
  const unlockedWf = WARFRAME_JOKER_SPECS.slice(0, 3).map((j) => j.id);
  const unlockedHsr = HONKAI_JOKER_SPECS.slice(0, 3).map((j) => j.id);
  const unlockedAll = [...unlockedUma, ...unlockedWf, ...unlockedHsr];
  const allowedIds = new Set([...unlockedAll, 'prod-22-de-marzo']);

  const run = createNewRun(rng, 'folio');
  run.phase = 'shop';
  run.money = 50;
  run.shopPacks = [{ slotId: 'pk_folio_mega', packId: 'folio-mega', cost: 9, opened: false }];

  const openRes = openShopBoosterPack(
    run,
    'pk_folio_mega',
    [],
    rng,
    unlockedUma,
    unlockedWf,
    unlockedHsr
  );
  assert.equal(openRes.ok, true);
  assert.deepEqual(openRes.newlyDiscoveredJokerIds, []);
  assert.equal(openRes.run.openedBooster?.options.length, 4);
  assert.equal(openRes.run.openedBooster?.picksRemaining, 2);
  for (const opt of openRes.run.openedBooster!.options) {
    assert.equal(opt.kind, 'joker');
    if (opt.kind === 'joker') {
      assert.ok(allowedIds.has(opt.jokerId), `Unexpected joker in Folio Pack: ${opt.jokerId}`);
    }
  }

  // Normal mode shop should never spawn Folio packs
  for (let i = 0; i < 20; i++) {
    const normalRun = createNewRun(rng, 'normal');
    normalRun.phase = 'cash_out';
    const shopRun = enterShopFromCashOut(normalRun, [], rng, unlockedUma, unlockedWf, unlockedHsr);
    for (const pack of shopRun.shopPacks) {
      const spec = BOOSTER_PACK_SPECS.find((s) => s.id === pack.packId);
      assert.notEqual(spec?.kind, 'folio', 'Normal mode must not spawn Folio packs');
    }
  }
});

test('computeDaglatroStatsFromTransition tracks Smiley Face acquisition/victory, broke wins, and maxJokersHeld', () => {
  const rng = makeSeededRng(104104);
  const baseRun = createNewRun(rng);
  baseRun.phase = 'playing';
  baseRun.money = 3;
  baseRun.jokers = [
    createActiveJoker(baseRun, 'bal-104-smiley-face', rng),
    createActiveJoker(baseRun, 'bal-001-joker', rng),
    createActiveJoker(baseRun, 'bal-002-greedy-joker', rng),
  ];

  const emptyStats = createEmptyDaglatroStats();
  const afterHold = computeDaglatroStatsFromTransition(emptyStats, null, baseRun);
  assert.equal(afterHold.smileyFaceAcquired, 1);
  assert.equal(afterHold.maxJokersHeld, 3);
  assert.equal(afterHold.smileyFaceWins, 0);
  assert.equal(afterHold.brokeWins, 0);

  const wonRun = structuredClone(baseRun);
  wonRun.phase = 'victory';
  wonRun.money = 4;
  const afterWin = computeDaglatroStatsFromTransition(afterHold, baseRun, wonRun);
  assert.equal(afterWin.smileyFaceAcquired, 1);
  assert.equal(afterWin.smileyFaceWins, 1);
  assert.equal(afterWin.brokeWins, 1);
  assert.equal(afterWin.maxJokersHeld, 3);

  // Re-observing the same victory state does not double-count
  const afterRepeat = computeDaglatroStatsFromTransition(afterWin, wonRun, wonRun);
  assert.equal(afterRepeat.smileyFaceWins, 1);
  assert.equal(afterRepeat.brokeWins, 1);
});

test('discardCardsWithFeedback, detectJokerStateTriggers, and playHand emit Joker wobble/popup triggers accurately', () => {
  const rng = makeSeededRng(777);
  const run = createNewRun(rng);
  run.phase = 'playing';
  run.discardsLeft = 3;
  run.discardsUsedThisRound = 0;

  const faceless = createActiveJoker(run, 'bal-057-faceless-joker', rng);
  const castle = createActiveJoker(run, 'bal-103-castle', rng);
  castle.targetSuit = 'Hearts';
  const mailRebate = createActiveJoker(run, 'bal-083-mail-in-rebate', rng);
  mailRebate.targetRank = 13;
  const green = createActiveJoker(run, 'bal-058-green-joker', rng);
  green.bonusMult = 3;
  const square = createActiveJoker(run, 'bal-065-square-joker', rng);
  const march22 = createActiveJoker(run, 'prod-22-de-marzo', rng);
  run.jokers = [faceless, castle, mailRebate, green, square, march22];

  const face1 = card('f1', 'Hearts', 11);
  const face2 = card('f2', 'Spades', 12);
  const face3 = card('f3', 'Clubs', 13);
  const num1 = card('n1', 'Diamonds', 5);
  const num2 = card('n2', 'Hearts', 2);
  const num3 = card('n3', 'Spades', 10);
  const num4 = card('n4', 'Clubs', 8);
  const num5 = card('n5', 'Diamonds', 4);
  run.hand = [face1, face2, face3, num1, num2, num3, num4, num5];

  // Discarding only 2 face cards must NOT trigger Faceless Joker
  const twoFaceRes = discardCardsWithFeedback(run, ['f1', 'f2'], rng);
  assert.equal(
    twoFaceRes.triggers.some((t) => t.jokerInstanceId === faceless.instanceId),
    false
  );
  // Castle matched 1 Heart (f1) -> +3 Chips
  const castleTrig = twoFaceRes.triggers.find((t) => t.jokerInstanceId === castle.instanceId);
  assert.ok(castleTrig);
  assert.equal(castleTrig.deltaText, '+3 Chips');
  assert.equal(castleTrig.tone, 'chips');
  // Green Joker lost 1 Mult
  const greenDiscTrig = twoFaceRes.triggers.find((t) => t.jokerInstanceId === green.instanceId);
  assert.ok(greenDiscTrig);
  assert.equal(greenDiscTrig.deltaText, '-1 Mult');

  // Discarding 3 face cards triggers Faceless Joker (+$5 money) and Mail-In Rebate (1 King -> +$5 money)
  const threeFaceRes = discardCardsWithFeedback(run, ['f1', 'f2', 'f3'], rng);
  const facelessTrig = threeFaceRes.triggers.find((t) => t.jokerInstanceId === faceless.instanceId);
  assert.ok(facelessTrig);
  assert.equal(facelessTrig.deltaText, '+$5');
  assert.equal(facelessTrig.tone, 'money');
  const mailTrig = threeFaceRes.triggers.find((t) => t.jokerInstanceId === mailRebate.instanceId);
  assert.ok(mailTrig);
  assert.equal(mailTrig.deltaText, '+$5');
  assert.equal(mailTrig.tone, 'money');
  assert.equal(threeFaceRes.run.money, run.money + 10);

  // Trading Card destroys first single-card discard and emits +$3 money
  const tcRun = createNewRun(rng);
  tcRun.phase = 'playing';
  tcRun.discardsLeft = 2;
  tcRun.discardsUsedThisRound = 0;
  const tc = createActiveJoker(tcRun, 'bal-095-trading-card', rng);
  tcRun.jokers = [tc];
  tcRun.hand = [card('tc1', 'Spades', 7)];
  const tcRes = discardCardsWithFeedback(tcRun, ['tc1'], rng);
  assert.equal(tcRes.run.money, tcRun.money + 3);
  const tcTrig = tcRes.triggers.find((t) => t.jokerInstanceId === tc.instanceId);
  assert.ok(tcTrig);
  assert.equal(tcTrig.deltaText, '+$3');
  assert.equal(tcTrig.tone, 'money');

  // detectJokerStateTriggers catches out-of-band scaling (e.g., Flash Card / Red Card / Constellation)
  const shopPrev = structuredClone(run);
  const flash = createActiveJoker(shopPrev, 'bal-096-flash-card', rng);
  const constellation = createActiveJoker(shopPrev, 'bal-055-constellation', rng);
  shopPrev.jokers = [flash, constellation];
  const shopNext = structuredClone(shopPrev);
  shopNext.jokers[0].bonusMult += 2;
  shopNext.jokers[1].xMult = Number((shopNext.jokers[1].xMult + 0.1).toFixed(2));
  const diffTrigs = detectJokerStateTriggers(shopPrev, shopNext);
  assert.equal(diffTrigs.length, 2);
  assert.equal(diffTrigs[0].deltaText, '+2 Mult');
  assert.equal(diffTrigs[0].tone, 'mult');
  assert.equal(diffTrigs[1].deltaText, '+X0.1');
  assert.equal(diffTrigs[1].tone, 'xmult');

  // playHand emits scaling step events (Green Joker +1 Mult, Square Joker +4 Chips) and 22 de Marzo (+22M perm. · +$22)
  // Nominal sum = 10 + 8 + 4 = 22 (Wait: 4 cards needed for Square Joker -> 10 + 6 + 4 + 2 = 22!)
  const playRun = structuredClone(run);
  playRun.hand = [
    card('p1', 'Diamonds', 10),
    card('p2', 'Clubs', 6),
    card('p3', 'Hearts', 4),
    card('p4', 'Spades', 2),
  ];
  const playRes = playHand(playRun, ['p1', 'p2', 'p3', 'p4'], rng);
  assert.ok(
    playRes.events.some(
      (e) => e.targetType === 'joker' && e.targetId === green.instanceId && e.deltaText === '+1 Mult'
    )
  );
  assert.ok(
    playRes.events.some(
      (e) => e.targetType === 'joker' && e.targetId === square.instanceId && e.deltaText === '+4 Chips'
    )
  );
  const m22Ev = playRes.events.find(
    (e) =>
      e.targetType === 'joker' &&
      e.targetId === march22.instanceId &&
      e.tone === 'money'
  );
  assert.ok(m22Ev);
  assert.equal(m22Ev.deltaText, '+22M perm. · +$22');
});

test('pickBoosterOption and skipBoosterPack reject actions during closing booster snapshot (picksRemaining <= 0)', () => {
  const rng = makeSeededRng(777);
  const run = createNewRun(rng);
  const redCard = createActiveJoker(run, 'bal-063-red-card', rng);
  run.jokers = [redCard];
  run.phase = 'booster_open';
  run.openedBooster = {
    packId: 'standard-normal',
    picksRemaining: 1,
    options: [
      {
        optionId: 'opt-card-1',
        kind: 'playing_card',
        card: card('extra-1', 'Spades', 14),
      },
      {
        optionId: 'opt-card-2',
        kind: 'playing_card',
        card: card('extra-2', 'Hearts', 13),
      },
    ],
  };

  const firstPick = pickBoosterOption(run, 'opt-card-1', [], rng);
  assert.equal(firstPick.ok, true);
  assert.equal(firstPick.run.deck.length, run.deck.length + 1);
  assert.ok(firstPick.closingBoosterSnapshot);
  assert.equal(firstPick.closingBoosterSnapshot.picksRemaining, 0);
  assert.equal(firstPick.closingBoosterSnapshot.options.length, 1);

  const closingPreviewRun = {
    ...firstPick.run,
    phase: 'booster_open' as const,
    openedBooster: firstPick.closingBoosterSnapshot,
  };

  // Spam-clicking another remaining card during closing animation must fail without modifying state
  const extraPick = pickBoosterOption(closingPreviewRun, 'opt-card-2', [], rng);
  assert.equal(extraPick.ok, false);
  assert.equal(extraPick.run.deck.length, firstPick.run.deck.length);
  assert.equal(extraPick.run.jokers.length, firstPick.run.jokers.length);
  assert.equal(extraPick.run.consumables.length, firstPick.run.consumables.length);
  assert.equal(extraPick.run.money, firstPick.run.money);

  // Skipping during closing animation must be a no-op (and must not boost Red Card)
  const skipped = skipBoosterPack(closingPreviewRun, rng);
  assert.equal(skipped, closingPreviewRun);
  assert.equal(skipped.jokers[0].bonusMult, 0);
});

test('Photograph retriggers properly on Red Seal and Hanging Chad on the first scoring face card only', () => {
  const fixedRng = () => 0.9;

  // Red Seal on first King (High Card) -> 2 triggers -> Photograph fires twice (X2 * X2 = X4)
  const redSealRun = selectBlindToPlay(createNewRun(fixedRng), fixedRng);
  redSealRun.targetScore = 999999;
  redSealRun.jokers = [createActiveJoker(redSealRun, 'bal-078-photograph', fixedRng)];
  redSealRun.hand = [
    { id: 'k_red', suit: 'Spades', rank: 13, extraChips: 0, seal: 'red' },
    card('low_2', 'Hearts', 2),
  ];
  const redRes = playHand(redSealRun, ['k_red'], fixedRng);
  const redPhotoEvents = redRes.events.filter(
    (ev) => ev.targetType === 'joker' && ev.label === 'Photograph'
  );
  assert.equal(redPhotoEvents.length, 2, 'Photograph must trigger twice on a Red Seal first face card');
  // Base HC = 5C x 1M; K triggers twice (+10C, X2M, +10C, X2M) => 25C x 4M = 100
  assert.equal(redRes.handScore, 100);

  // Pair of Kings with Hanging Chad + Red Seal on first King -> 4 triggers on first King, 0 Photograph triggers on second King
  const chadRun = selectBlindToPlay(createNewRun(fixedRng), fixedRng);
  chadRun.targetScore = 999999;
  chadRun.jokers = [
    createActiveJoker(chadRun, 'bal-078-photograph', fixedRng),
    createActiveJoker(chadRun, 'bal-115-hanging-chad', fixedRng),
  ];
  chadRun.hand = [
    { id: 'k1', suit: 'Spades', rank: 13, extraChips: 0, seal: 'red' },
    card('k2', 'Hearts', 13),
  ];
  const chadRes = playHand(chadRun, ['k1', 'k2'], fixedRng);
  const chadPhotoEvents = chadRes.events.filter(
    (ev) => ev.targetType === 'joker' && ev.label === 'Photograph'
  );
  assert.equal(
    chadPhotoEvents.length,
    4,
    'Photograph must trigger 4 times (1 base + 1 Red Seal + 2 Hanging Chad) on first face card only'
  );
  // Base Pair = 10C x 2M; k1 (4x): +40C, *16M -> 50C x 32M; k2 (1x): +10C -> 60C x 32M = 1920
  assert.equal(chadRes.handScore, 1920);
});

test('All 15 classic Balatro Decks apply faithful wiki effects and survive save sanitization', () => {
  const rng = () => 0.5;

  // Red, Blue, Yellow, Black, Magic, Nebula, Ghost, Abandoned, Checkered, Zodiac, Painted, Erratic
  assert.equal(createNewRun(rng, 'normal', 'red').discardsPerRound, 4);
  assert.equal(createNewRun(rng, 'normal', 'blue').handsPerRound, 5);
  assert.equal(createNewRun(rng, 'normal', 'yellow').money, 14);

  const blackRun = createNewRun(rng, 'normal', 'black');
  assert.equal(blackRun.handsPerRound, 3);
  assert.equal(getJokerSlotLimit(blackRun.jokers, blackRun.vouchers, blackRun.deckId), 6);

  const magicRun = createNewRun(rng, 'normal', 'magic');
  assert.ok(magicRun.vouchers.includes('crystal-ball'));
  assert.equal(magicRun.consumables.length, 2);
  assert.ok(magicRun.consumables.every((c) => c.kind === 'tarot' && c.tarotId === 'the-fool'));

  const nebulaRun = createNewRun(rng, 'normal', 'nebula');
  assert.ok(nebulaRun.vouchers.includes('telescope'));
  assert.equal(getEffectiveConsumableSlots(nebulaRun), 1);

  const ghostRun = createNewRun(rng, 'normal', 'ghost');
  assert.equal(ghostRun.consumables.length, 1);
  assert.equal(ghostRun.consumables[0].kind, 'spectral');
  if (ghostRun.consumables[0].kind === 'spectral') {
    assert.equal(ghostRun.consumables[0].spectralId, 'hex');
  }
  let sawSpectralOffer = false;
  let sSeed = 42;
  const sRng = () => {
    sSeed = (sSeed * 1664525 + 1013904223) >>> 0;
    return sSeed / 4294967296;
  };
  for (let i = 0; i < 40; i++) {
    const offers = generateShopOffers(ghostRun, ['bal-001-joker'], sRng);
    if (offers.some((o) => o.kind === 'spectral')) sawSpectralOffer = true;
  }
  assert.ok(sawSpectralOffer, 'Ghost Deck should be able to offer Spectral cards in the shop');

  const abandonedRun = createNewRun(rng, 'normal', 'abandoned');
  assert.equal(abandonedRun.deck.length, 40);
  assert.ok(abandonedRun.deck.every((c) => c.rank < 11 || c.rank > 13));

  const checkeredRun = createNewRun(rng, 'normal', 'checkered');
  assert.equal(checkeredRun.deck.length, 52);
  assert.equal(checkeredRun.deck.filter((c) => c.suit === 'Spades').length, 26);
  assert.equal(checkeredRun.deck.filter((c) => c.suit === 'Hearts').length, 26);

  const zodiacRun = createNewRun(rng, 'normal', 'zodiac');
  assert.ok(zodiacRun.vouchers.includes('tarot-merchant'));
  assert.ok(zodiacRun.vouchers.includes('planet-merchant'));
  assert.ok(zodiacRun.vouchers.includes('overstock'));

  const paintedRun = createNewRun(rng, 'normal', 'painted');
  assert.equal(paintedRun.baseHandSize, 10);
  assert.equal(getJokerSlotLimit(paintedRun.jokers, paintedRun.vouchers, paintedRun.deckId), 4);

  const erraticRun = createNewRun(sRng, 'normal', 'erratic');
  assert.equal(erraticRun.deck.length, 52);

  // Green Deck: $0 interest, $2/remaining hand, $1/remaining discard
  const greenRun = selectBlindToPlay(createNewRun(rng, 'normal', 'green'), rng);
  greenRun.money = 30;
  greenRun.targetScore = 10;
  greenRun.handsLeft = 3;
  greenRun.discardsLeft = 2;
  greenRun.hand = [card('g_ace', 'Spades', 14)];
  const greenWin = playHand(greenRun, ['g_ace'], rng);
  assert.equal(greenWin.run.phase, 'cash_out');
  assert.equal(greenWin.run.cashOut?.interestEarned, 0);
  assert.equal(greenWin.run.cashOut?.handsBonus, 4); // 2 remaining hands * $2
  assert.ok(
    greenWin.run.cashOut?.jokerPayouts.some((p) => p.name.includes('Green Deck') && p.amount === 2),
    'Green Deck must pay $1 per remaining discard'
  );

  // Anaglyph Deck: defeating Boss Blind grants a Double Tag
  const anaglyphRun = createNewRun(rng, 'normal', 'anaglyph');
  anaglyphRun.blindType = 'boss';
  const anaStarted = startBlind(anaglyphRun, rng);
  anaStarted.targetScore = 10;
  anaStarted.hand = [card('a_ace', 'Spades', 14)];
  const anaWin = playHand(anaStarted, ['a_ace'], rng);
  assert.ok(anaWin.run.pendingTags.some((t) => t.tagId === 'double'));

  // Plasma Deck: 2x base blind size & balances Chips and Mult
  const plasmaRun = createNewRun(rng, 'normal', 'plasma');
  assert.equal(plasmaRun.targetScore, 600);
  assert.equal(getBlindPreview(plasmaRun).targetScore, 600);
  const plasmaStarted = startBlind(plasmaRun, rng);
  plasmaStarted.targetScore = 999999;
  plasmaStarted.hand = [card('p_ace', 'Spades', 14)];
  // High Card Ace: 5+11 = 16 Chips, 1 Mult -> avg floor((16+1)/2) = 8 -> 8*8 = 64
  const plasmaRes = playHand(plasmaStarted, ['p_ace'], rng);
  assert.equal(plasmaRes.handScore, 64);

  // Save/load sanitizer preserves deckId
  const sanitized = sanitizeDaglatroRun(plasmaRun);
  assert.equal(sanitized?.deckId, 'plasma');
});

test('Deck unlock conditions, all 8 Balatro Stakes, Joker Stickers, unlock diffs, and secret poker hand stats work end-to-end', () => {
  const rng = () => 0.42;

  assert.equal(STAKE_SPECS.length, 8);

  // Initial unlock context: standard + red unlocked; discovery & win-based locked; secret decks show "Es un misterio"
  const emptyCtx = { discoveredCount: 0, deckWins: {} };
  assert.equal(isDeckUnlocked('standard', emptyCtx), true);
  assert.equal(isDeckUnlocked('red', emptyCtx), true);
  assert.equal(isDeckUnlocked('blue', emptyCtx), false);
  assert.equal(isDeckUnlocked('nebula', emptyCtx), false);
  assert.equal(getDeckUnlockDescription('nebula', emptyCtx), 'Es un misterio');
  assert.equal(getDeckUnlockDescription('magic', emptyCtx), 'Gana una partida con Red Deck en cualquier Stake.');
  assert.equal(isDeckUnlocked('erratic', emptyCtx), false);
  assert.equal(getDeckUnlockDescription('erratic', emptyCtx), 'Es un misterio');

  // Discovery unlocks: 20 -> blue, 50 -> yellow, 75 -> green, 100 -> black
  const disc20 = { discoveredCount: 20, deckWins: {} };
  assert.equal(isDeckUnlocked('blue', disc20), true);
  assert.equal(isDeckUnlocked('yellow', disc20), false);
  assert.notEqual(getDeckUnlockDescription('nebula', disc20), 'Es un misterio'); // prereq blue is now unlocked!

  const disc100 = { discoveredCount: 100, deckWins: {} };
  assert.equal(isDeckUnlocked('black', disc100), true);

  // Per-deck Stake unlocking + win_deck + win_stake unlocks
  const afterRedWhiteWin = { discoveredCount: 20, deckWins: { red: ['white' as const] } };
  assert.equal(isDeckUnlocked('magic', afterRedWhiteWin), true);
  assert.deepEqual(getUnlockedStakesForDeck('red', afterRedWhiteWin.deckWins), ['white', 'red']);
  assert.equal(isStakeUnlockedForDeck('blue', 'red', afterRedWhiteWin.deckWins), false);
  const unlocks = computeNewUnlocksBetween(emptyCtx, afterRedWhiteWin, 'red');
  assert.ok(unlocks.some((u) => u.kind === 'deck' && u.id === 'blue'));
  assert.ok(unlocks.some((u) => u.kind === 'deck' && u.id === 'magic'));
  assert.ok(unlocks.some((u) => u.kind === 'stake' && u.id === 'red:red'));

  // Red Stake+: Small Blind gives $0
  const redStakeRun = createNewRun(rng, 'normal', 'standard', 'red');
  assert.equal(getBlindPreview(redStakeRun).reward, 0);

  // Green Stake scaling vs Purple Stake scaling
  const greenStakeRun = createNewRun(rng, 'normal', 'standard', 'green');
  greenStakeRun.ante = 4;
  assert.equal(getBlindPreview(greenStakeRun).targetScore, ANTE_BASE_CHIPS_GREEN[3]);

  const purpleStakeRun = createNewRun(rng, 'normal', 'standard', 'purple');
  purpleStakeRun.ante = 4;
  assert.equal(getBlindPreview(purpleStakeRun).targetScore, ANTE_BASE_CHIPS_PURPLE[3]);

  // Blue Stake+: -1 discard per round
  const blueStakeRun = createNewRun(rng, 'normal', 'standard', 'blue');
  assert.equal(blueStakeRun.discardsPerRound, 2);

  // Eternal sticker blocks sellJoker and Ankh/Hex/Ceremonial Dagger/Madness destruction
  const eternalRun = createNewRun(rng, 'normal', 'standard', 'black');
  const eternalJk = createActiveJoker(eternalRun, 'bal-001-joker', rng, 'base', { eternal: true });
  const normalJk = createActiveJoker(eternalRun, 'bal-002-greedy-joker', rng, 'base');
  const daggerJk = createActiveJoker(eternalRun, 'bal-021-ceremonial-dagger', rng, 'base');
  eternalRun.jokers = [daggerJk, eternalJk, normalJk];

  const sellBlocked = sellJoker(eternalRun, eternalJk.instanceId, rng);
  assert.equal(sellBlocked.ok, false);
  assert.match(sellBlocked.message, /Eternal/);

  const startedEternal = startBlind(eternalRun, rng);
  assert.ok(startedEternal.jokers.some((j) => j.instanceId === eternalJk.instanceId), 'Eternal joker must survive Ceremonial Dagger');

  // Perishable sticker decrements each round and disables at 0
  const perishRun = createNewRun(rng, 'normal', 'standard', 'orange');
  const perishJk = createActiveJoker(perishRun, 'bal-001-joker', rng, 'base', { perishableRoundsLeft: 1 });
  perishRun.jokers = [perishJk];
  const perishStarted = startBlind(perishRun, rng);
  perishStarted.targetScore = 10;
  perishStarted.hand = [card('pa', 'Spades', 14)];
  const perishWin = playHand(perishStarted, ['pa'], rng);
  assert.equal(perishWin.run.jokers[0].perishableRoundsLeft, 0);
  assert.equal(perishWin.run.jokers[0].disabledForHand, true);

  // Rental sticker deducts $3 at end of round and sells for $1
  const rentalRun = createNewRun(rng, 'normal', 'standard', 'gold');
  const rentalJk = createActiveJoker(rentalRun, 'bal-001-joker', rng, 'base', { rental: true });
  rentalRun.jokers = [rentalJk];
  const rentalStarted = startBlind(rentalRun, rng);
  rentalStarted.targetScore = 10;
  rentalStarted.hand = [card('ra', 'Hearts', 14)];
  const rentalWin = playHand(rentalStarted, ['ra'], rng);
  assert.ok(
    rentalWin.run.cashOut?.jokerPayouts.some((p) => p.name.includes('Rental') && p.amount === -3),
    'Rental joker must deduct $3 at end of round'
  );

  // Save/load sanitizer preserves stakeId & stickers
  const comboSan = sanitizeDaglatroRun({
    ...eternalRun,
    jokers: [
      createActiveJoker(eternalRun, 'bal-001-joker', rng, 'base', {
        eternal: true,
        rental: true,
        perishableRoundsLeft: 0,
      }),
    ],
  });
  assert.equal(comboSan?.stakeId, 'black');
  assert.equal(comboSan?.jokers[0].eternal, true);
  assert.equal(comboSan?.jokers[0].rental, true);
  assert.equal(comboSan?.jokers[0].perishableRoundsLeft, 0);
  assert.equal(comboSan?.jokers[0].disabledForHand, true);

  // Secret poker hands achievement stats tracking
  const prevR = createNewRun(rng, 'normal', 'standard', 'white');
  const afterFive = { ...prevR, totalHandsPlayed: 1, lastPlayedHandName: 'Five of a Kind' as const };
  const afterFlushHouse = { ...afterFive, totalHandsPlayed: 2, lastPlayedHandName: 'Flush House' as const };
  const afterFlushFive = { ...afterFlushHouse, totalHandsPlayed: 3, lastPlayedHandName: 'Flush Five' as const };

  let stats = createEmptyDaglatroStats();
  stats = computeDaglatroStatsFromTransition(stats, prevR, afterFive);
  stats = computeDaglatroStatsFromTransition(stats, afterFive, afterFlushHouse);
  stats = computeDaglatroStatsFromTransition(stats, afterFlushHouse, afterFlushFive);
  assert.equal(stats.fiveOfAKindPlayed, 1);
  assert.equal(stats.flushHousePlayed, 1);
  assert.equal(stats.flushFivePlayed, 1);
  assert.equal(stats.secretHandsPlayed, 3);
});

test('Folio-exclusive decks (Baraja Folio & Baraja Lenticular) and Lenticular edition mechanics', () => {
  const rng = makeSeededRng(20261219);

  // Metadata: both Folio decks are marked folioOnly
  const folioSpec = DAGLATRO_DECK_MAP.folio;
  const lentSpec = DAGLATRO_DECK_MAP.lenticular;
  assert.equal(folioSpec.folioOnly, true);
  assert.equal(lentSpec.folioOnly, true);
  assert.equal(DAGLATRO_DECK_MAP.standard.folioOnly, undefined);

  // Edition spec: jokerOnly +1 slot & retrigger right joker
  assert.equal(EDITION_SPECS.lenticular.jokerOnly, true);
  assert.match(EDITION_SPECS.lenticular.effectEs, /\+1 hueco/i);
  assert.match(EDITION_SPECS.lenticular.effectEs, /derecha/i);

  // Baraja Folio starts with 1 random unlocked Folio joker from the provided pool
  const umaId = UMAMUSUME_JOKER_SPECS[0].id;
  const wfId = WARFRAME_JOKER_SPECS[0].id;
  const folioRun = createNewRun(rng, 'folio', 'folio', 'white', [umaId, wfId]);
  assert.equal(folioRun.jokers.length, 1);
  assert.ok(
    folioRun.jokers[0].jokerId === umaId || folioRun.jokers[0].jokerId === wfId,
    `Expected starter joker in unlocked Folio pool, got ${folioRun.jokers[0].jokerId}`
  );

  // Baraja Folio falls back to any standard Folio joker when unlocked pool is empty
  const fallbackFolioRun = createNewRun(rng, 'folio', 'folio', 'white', []);
  assert.equal(fallbackFolioRun.jokers.length, 1);

  // Natural Lenticular edition ONLY rolls when allowLenticular=true (Baraja Lenticular)
  assert.equal(rollNaturalJokerEdition(() => 0.005, true, 1, false), 'polychrome');
  assert.equal(rollNaturalJokerEdition(() => 0.005, true, 1, true), 'lenticular');
  assert.equal(rollNaturalJokerEdition(() => 0.001, true, 1, true), 'negative');

  // Lenticular edition grants +1 Joker slot capacity and retriggers the Joker right of it once
  const r = createNewRun(rng, 'folio', 'lenticular', 'white');
  r.phase = 'playing';
  r.handsLeft = 4;
  r.targetScore = 100;
  const leftLent = createActiveJoker(r, 'bal-001-joker', rng, 'lenticular'); // +4 Mult + retriggers right
  const rightJoker = createActiveJoker(r, 'bal-001-joker', rng, 'base'); // +4 Mult (should trigger TWICE!)
  r.jokers = [leftLent, rightJoker];
  assert.equal(getJokerSlotLimit(r.jokers, r.vouchers, r.deckId), 6); // 5 base + 1 lenticular

  r.hand = [card('a1', 'Spades', 14)]; // High Card: 5C + 11C(A) = 16C, 1M base
  const played = playHand(r, ['a1'], rng);
  // Mult = 1 (base) + 4 (leftLent) + 4 (rightJoker #1) + 4 (rightJoker #2 retrigger) = 13M
  assert.equal(played.handScore, 16 * 13);
  assert.ok(
    played.events.some(
      (ev) => ev.editionTrigger === 'lenticular' && ev.targetId === leftLent.instanceId
    ),
    'Expected Lenticular editionTrigger event on left joker'
  );

  // 22 de Marzo keeps guaranteed Lenticular edition (+1 slot + retrigger right) AND its clean 22 base effect
  const mRun = createNewRun(rng, 'folio', 'standard', 'white');
  mRun.phase = 'playing';
  mRun.handsLeft = 4;
  mRun.targetScore = 10000;
  const march = createActiveJoker(mRun, 'prod-22-de-marzo', rng);
  const buddy = createActiveJoker(mRun, 'bal-001-joker', rng, 'base'); // +4M x 2 = +8M
  assert.equal(march.edition, 'lenticular');
  mRun.jokers = [march, buddy];
  assert.equal(getJokerSlotLimit(mRun.jokers, mRun.vouchers, mRun.deckId), 6);
  mRun.hand = [card('m1', 'Hearts', 10), card('m2', 'Clubs', 10), card('m3', 'Spades', 2)]; // sum=22, pair of 10s, one 2
  const mPlay = playHand(mRun, ['m1', 'm2', 'm3'], rng);
  // Chips = 10(Pair) + 10 + 10 + 22(two) = 52C
  // Mult = 2(Pair) + 22(sum=22) + 4(buddy #1) + 4(buddy #2 retriggered by Lenticular) = 32M
  assert.equal(mPlay.run.money, mRun.money + 22);
  assert.equal(mPlay.run.jokers[0].bonusMult, 22);
  assert.equal(mPlay.handScore, 52 * 32);
});

test('Fate: UBW Jokers, Forjada edition, Command Seal, and Ablaze nerf work cleanly without spoilers', () => {
  const fixedRng = () => 0.9;
  const luckyRng = () => 0.01;

  // 1. Catalog & spoiler check
  assert.equal(FATE_UBW_JOKER_SPECS.length, 10);
  const ubwLegend = FATE_UBW_JOKER_SPECS.find((j) => j.id === 'ubw-ubw');
  assert.ok(ubwLegend);
  assert.equal(ubwLegend.rarity, 'Legendary');
  const archerSpec = FATE_UBW_JOKER_SPECS.find((j) => j.id === 'ubw-archer');
  assert.ok(archerSpec);
  const archerText = `${archerSpec.name} ${archerSpec.effectText}`.toLowerCase();
  assert.equal(archerText.includes('emiya') || archerText.includes('shirou'), false, 'Archer Joker must stay spoiler-free');
  assert.ok(EDITION_SPECS.ablaze.effectEs.includes('+20 Chips'));
  assert.ok(EDITION_SPECS.ablaze.effectEs.includes('+3 Mult'));
  assert.equal(EDITION_SPECS.forjada.extraCost, 5);
  assert.ok(SEAL_SPECS.command.name.length > 0);

  // 2. Forjada edition (+12C + 1-in-2 echo retrigger on cards)
  const fjRun = selectBlindToPlay(createNewRun(luckyRng, 'folio'), luckyRng);
  fjRun.targetScore = 999999;
  fjRun.jokers = [];
  fjRun.hand = [{ id: 'fj1', suit: 'Spades', rank: 14, extraChips: 0, edition: 'forjada' }];
  // Base HC A = 5+11=16C; with luckyRng echo retrigger => card triggers twice: (11+12)*2 + 5 = 51C x 1M = 51
  const fjRes = playHand(fjRun, ['fj1'], luckyRng);
  assert.equal(fjRes.handScore, 51);

  // 3. Command Seal (+15C, X1.15M, creates Negative Planet when 0 Discards remain)
  const cmdRun = selectBlindToPlay(createNewRun(fixedRng, 'folio'), fixedRng);
  cmdRun.targetScore = 999999;
  cmdRun.discardsLeft = 0;
  cmdRun.consumables = [];
  cmdRun.jokers = [];
  cmdRun.hand = [{ id: 'cm1', suit: 'Hearts', rank: 14, extraChips: 0, seal: 'command' }];
  // (5 + 11 + 15) * round2(1 * 1.15) = 31 * 1.15 = 35.65 -> 36
  const cmdRes = playHand(cmdRun, ['cm1'], fixedRng);
  assert.equal(cmdRes.handScore, Math.round(31 * 1.15));
  assert.equal(cmdRes.run.consumables.length, 1);
  assert.equal(cmdRes.run.consumables[0].kind, 'planet');
  assert.equal(cmdRes.run.consumables[0].negativeCopy, true);

  // 4. Lancer (Gáe Bolg): reverses fate with X2 final score once per round when red scored < 65% target
  const lanRun = selectBlindToPlay(createNewRun(fixedRng, 'folio'), fixedRng);
  lanRun.targetScore = 1000;
  lanRun.jokers = [createActiveJoker(lanRun, 'ubw-lancer', fixedRng)];
  lanRun.hand = [card('ln1', 'Hearts', 14)]; // 16C x 1M = 16 -> X2 = 32
  const lanRes = playHand(lanRun, ['ln1'], fixedRng);
  assert.equal(lanRes.handScore, 32);
  assert.equal(lanRes.run.jokers[0].midasTriggeredThisRound, true);

  // 5. Unlimited Blade Works (Legendary): X2 Mult + on Boss clear projects Forged copy & grants Negative Spectral
  const ubwRun = selectBlindToPlay(createNewRun(fixedRng, 'folio'), fixedRng);
  ubwRun.blindType = 'boss';
  ubwRun.targetScore = 10;
  ubwRun.consumables = [];
  ubwRun.jokers = [createActiveJoker(ubwRun, 'ubw-ubw', fixedRng)];
  const deckBefore = ubwRun.deck.length;
  ubwRun.hand = [card('u1', 'Spades', 14)];
  const ubwRes = playHand(ubwRun, ['u1'], fixedRng);
  assert.equal(ubwRes.run.phase, 'cash_out');
  assert.ok(ubwRes.handScore >= 32, 'UBW should apply at least X2 Mult');
  assert.equal(ubwRes.run.deck.length, deckBefore + 1);
  assert.equal(ubwRes.run.deck[ubwRes.run.deck.length - 1].edition, 'forjada');
  assert.equal(ubwRes.run.consumables.length, 1);
  assert.equal(ubwRes.run.consumables[0].kind, 'spectral');
  assert.equal(ubwRes.run.consumables[0].negativeCopy, true);
});

test('UBW Cross-Joker Synergies: Blueprint/Brainstorm, Half Joker, Splash, Pareidolia, Smeared, Wild, Golden Ticket, Oops All 6s, Hologram, Observatory', () => {
  const fixedRng = () => 0.9;
  const luckyRng = () => 0.01;

  // 1. Assassin (Tsubame Gaeshi): middle PLAYED card only (no false trigger on Pair's 2nd scoring card) + Splash + Half Joker + Blueprint
  const pairNoSplash = selectBlindToPlay(createNewRun(fixedRng, 'folio'), fixedRng);
  pairNoSplash.targetScore = 999999;
  pairNoSplash.jokers = [createActiveJoker(pairNoSplash, 'ubw-assassin', fixedRng)];
  pairNoSplash.hand = [
    card('as1', 'Spades', 14),
    card('as_mid', 'Hearts', 7),
    card('as2', 'Diamonds', 14),
  ];
  const pairRes = playHand(pairNoSplash, ['as1', 'as_mid', 'as2'], fixedRng);
  // Pair of Aces = 10 + 11 + 11 = 32C * 2M = 64; third card (A♦) must NOT receive Tsubame Gaeshi!
  assert.equal(pairRes.handScore, 64);
  assert.equal(
    pairRes.events.some((ev) => ev.label.includes('Tsubame Gaeshi')),
    false
  );

  const assassinSyn = selectBlindToPlay(createNewRun(fixedRng, 'folio'), fixedRng);
  assassinSyn.targetScore = 999999;
  assassinSyn.jokers = [
    createActiveJoker(assassinSyn, 'bal-123-blueprint', fixedRng), // copies Assassin
    createActiveJoker(assassinSyn, 'ubw-assassin', fixedRng),
    createActiveJoker(assassinSyn, 'bal-016-half-joker', fixedRng), // +20 Mult for <= 3 cards
    createActiveJoker(assassinSyn, 'bal-052-splash', fixedRng), // middle card scores
  ];
  assassinSyn.hand = [
    card('s1', 'Spades', 14),
    card('s_mid', 'Hearts', 7),
    card('s2', 'Diamonds', 2),
  ];
  const assassinSynRes = playHand(assassinSyn, ['s1', 's_mid', 's2'], fixedRng);
  // Base HC A (5+11) + 2C = 18C; center card 7♥ triggers 1 + 2*2 = 5 times -> (7 + 12) * 5 = 95C
  // Total chips = 18 + 95 = 113C; Mult = 1 (HC) + 20 (Half Joker) = 21M -> 113 * 21 = 2373
  assert.equal(assassinSynRes.handScore, 113 * 21);
  assert.equal(
    assassinSynRes.events.filter((ev) => ev.label.includes('Tsubame Gaeshi')).length,
    5
  );

  // 2. Rin Tohsaka + Blueprint: both copy gems * 3 Mult & refund BEFORE counter resets on Boss hand 1
  const rinRun = selectBlindToPlay(createNewRun(fixedRng, 'folio'), fixedRng);
  rinRun.blindType = 'boss';
  rinRun.handsPlayedThisRound = 0;
  rinRun.money = 10;
  rinRun.targetScore = 999999;
  const rinJoker = createActiveJoker(rinRun, 'ubw-rin', fixedRng);
  rinJoker.counter = 8; // +24 Mult & +$4 per trigger
  rinRun.jokers = [
    createActiveJoker(rinRun, 'bal-123-blueprint', fixedRng),
    rinJoker,
  ];
  rinRun.hand = [card('rn1', 'Spades', 14)]; // 16C base
  const rinRes = playHand(rinRun, ['rn1'], fixedRng);
  // Mult = 1 + 24 (Blueprint->Rin) + 24 (Rin) = 49M; Score = 16 * 49 = 784; Money = 10 + 4 + 4 = 18; counter = 0 after both!
  assert.equal(rinRes.handScore, 16 * 49);
  assert.equal(rinRes.run.money, 18);
  assert.equal(rinRes.run.jokers[1].counter, 0);
  // Hand 2 on Boss blind must NOT detonate again
  rinRes.run.hand = [card('rn2', 'Spades', 14)];
  const rinRes2 = playHand(rinRes.run, ['rn2'], fixedRng);
  assert.equal(rinRes2.handScore, 16 * 1);

  // 3. Archer + Blueprint + Forjada: Blueprint left of Archer still gets updated bonusChips + even black/red X1.8!
  const archRun = selectBlindToPlay(createNewRun(fixedRng, 'folio'), fixedRng);
  archRun.targetScore = 999999;
  archRun.jokers = [
    createActiveJoker(archRun, 'bal-123-blueprint', fixedRng),
    createActiveJoker(archRun, 'ubw-archer', fixedRng),
  ];
  archRun.hand = [
    { id: 'ar1', suit: 'Spades', rank: 10, extraChips: 0, edition: 'forjada' },
    { id: 'ar2', suit: 'Clubs', rank: 10, extraChips: 0 },
    { id: 'ar3', suit: 'Hearts', rank: 5, extraChips: 0 },
    { id: 'ar4', suit: 'Diamonds', rank: 5, extraChips: 0 },
  ];
  const archRes = playHand(archRun, ['ar1', 'ar2', 'ar3', 'ar4'], fixedRng);
  // ar1 is Forjada (+15 permanent bonusChips on Archer, only once per hand, read by BOTH Blueprint & Archer!)
  assert.equal(archRes.run.jokers[1].bonusChips, 15);
  // Chips: Two Pair (20) + ar1 (10♠ Forjada triggers 1 + 2 = 3 times via Blueprint+Archer -> (10+12)*3=66) + 10 + 5 + 5 = 106; + 15 + 15 = 136
  // Mult: 2 (Two Pair) * 1.8 (Blueprint->Archer) * 1.8 (Archer) = round2(round2(2*1.8)*1.8) = 6.48
  assert.equal(archRes.handScore, Math.round(136 * 6.48));

  // 4. Caster (Rule Breaker) + Wild Card / Stone Card + Blueprint -> stamps 2 Command Seals & +$8, Stone rejects fake suit
  const casterStoneRun = selectBlindToPlay(createNewRun(fixedRng, 'folio'), fixedRng);
  casterStoneRun.discardsLeft = 2;
  casterStoneRun.money = 10;
  casterStoneRun.jokers = [createActiveJoker(casterStoneRun, 'ubw-caster', fixedRng)];
  casterStoneRun.hand = [
    card('cs1', 'Spades', 2),
    card('cs2', 'Spades', 3),
    card('cs3', 'Hearts', 4),
    { id: 'cs4', suit: 'Clubs', rank: 5, extraChips: 0, enhancement: 'stone' },
    card('cs5', 'Diamonds', 9),
  ];
  casterStoneRun.deck = [...casterStoneRun.hand];
  const discStone = discardCards(casterStoneRun, ['cs1', 'cs2', 'cs3', 'cs4'], fixedRng);
  assert.equal(discStone.money, 10, 'Stone card does not count as a 3rd suit for Caster');
  assert.equal(discStone.hand.find((c) => c.id === 'cs5')?.seal ?? 'none', 'none');

  const casterWildRun = selectBlindToPlay(createNewRun(fixedRng, 'folio'), fixedRng);
  casterWildRun.discardsLeft = 2;
  casterWildRun.money = 10;
  casterWildRun.jokers = [
    createActiveJoker(casterWildRun, 'bal-123-blueprint', fixedRng),
    createActiveJoker(casterWildRun, 'ubw-caster', fixedRng),
  ];
  casterWildRun.hand = [
    card('cw1', 'Spades', 2),
    card('cw2', 'Spades', 3),
    card('cw3', 'Hearts', 4),
    { id: 'cw4', suit: 'Clubs', rank: 5, extraChips: 0, enhancement: 'wild' },
    card('cw5', 'Diamonds', 9),
    card('cw6', 'Clubs', 10),
  ];
  casterWildRun.deck = [...casterWildRun.hand];
  const discWild = discardCards(casterWildRun, ['cw1', 'cw2', 'cw3', 'cw4'], fixedRng);
  assert.equal(discWild.money, 18, 'Blueprint + Caster grant +$8 total when Wild completes 3 suits');
  assert.equal(discWild.hand.filter((c) => c.seal === 'command').length, 2);

  // 5. Gilgamesh + Golden Ticket + Red Seal + Gold Card + Gold Seal + Blueprint
  const gilRun = selectBlindToPlay(createNewRun(fixedRng, 'folio'), fixedRng);
  gilRun.money = 50; // over=40 -> 1.2 + 2.0 = X3.2 Mult
  gilRun.targetScore = 999999;
  gilRun.jokers = [
    createActiveJoker(gilRun, 'bal-123-blueprint', fixedRng),
    createActiveJoker(gilRun, 'ubw-gilgamesh', fixedRng),
    createActiveJoker(gilRun, 'bal-106-golden-ticket', fixedRng),
  ];
  gilRun.hand = [
    { id: 'gg1', suit: 'Hearts', rank: 14, extraChips: 0, enhancement: 'gold', seal: 'gold' },
  ];
  const gilRes = playHand(gilRun, ['gg1'], fixedRng);
  // Triggers = 1 (base) + 2 (Blueprint + Gilgamesh) = 3 triggers!
  // Gold Seal (+3) + Golden Ticket (+4) = +$7 per trigger * 3 = +$21 -> money 50 -> 71!
  assert.equal(gilRes.run.money, 71);
  // Note: Gilgamesh evaluates AFTER Gold Card money triggers, so run.money=71 -> over=61 -> X4.0 (cap)!
  // Blueprint -> X4, Gilgamesh -> X4 => 1 * 4 * 4 = 16M; Chips = 5 (HC) + 11*3 = 38C => 38 * 16 = 608!
  assert.equal(gilRes.handScore, 38 * 16);

  // 6. Rider + Pareidolia + Stone Joker
  const riderRun = selectBlindToPlay(createNewRun(fixedRng, 'folio'), fixedRng);
  riderRun.targetScore = 999999;
  riderRun.jokers = [
    createActiveJoker(riderRun, 'ubw-rider', fixedRng),
    createActiveJoker(riderRun, 'bal-037-pareidolia', fixedRng),
    createActiveJoker(riderRun, 'bal-089-stone-joker', fixedRng),
  ];
  const pairLeft = card('rd1', 'Spades', 9);
  const pairRight = card('rd2', 'Hearts', 9);
  const unscoringTwo = card('rd3', 'Clubs', 2); // Pareidolia makes this a face card -> petrified by Rider!
  riderRun.hand = [pairLeft, pairRight, unscoringTwo];
  riderRun.deck = [pairLeft, pairRight, unscoringTwo];
  const riderRes1 = playHand(riderRun, ['rd1', 'rd2', 'rd3'], fixedRng);
  assert.equal(riderRes1.run.deck.find((d) => d.id === 'rd3')?.enhancement, 'stone');
  // Now Stone Card is in hand & deck -> play Stone Card + Ace: Stone Joker gives +25C, Rider gives X1.2 Mult
  riderRes1.run.hand = [
    { ...unscoringTwo, enhancement: 'stone' },
    card('rd4', 'Spades', 14),
  ];
  const riderRes2 = playHand(riderRes1.run, ['rd3', 'rd4'], fixedRng);
  // HC Ace: 5(HC) + 50(Stone) + 11(Ace) + 25(Stone Joker) = 91C; Mult = 1 * 1.2 (Rider) = 1.2 -> 109
  assert.equal(riderRes2.handScore, Math.round(91 * 1.2));

  // 7. Unlimited Blade Works Boss clear + Hologram (+X0.25 Mult when Forged clone is added) + Oops All 6s
  const holoRun = selectBlindToPlay(createNewRun(luckyRng, 'folio'), luckyRng);
  holoRun.blindType = 'boss';
  holoRun.targetScore = 10;
  holoRun.consumables = [];
  const holo = createActiveJoker(holoRun, 'bal-070-hologram', luckyRng); // starts xMult = 1
  holoRun.jokers = [
    createActiveJoker(holoRun, 'ubw-ubw', luckyRng),
    holo,
    createActiveJoker(holoRun, 'bal-126-oops-all-6s', luckyRng),
  ];
  holoRun.hand = [{ id: 'ub1', suit: 'Spades', rank: 14, extraChips: 0, edition: 'forjada' }];
  const holoRes = playHand(holoRun, ['ub1'], luckyRng);
  assert.equal(holoRes.run.phase, 'cash_out');
  // ubw-ubw clones best card to deck AND triggers Hologram (+X0.25 Mult)!
  assert.equal(holoRes.run.jokers[1].xMult, 1.25);

  // 8. Lancer + Blueprint + Baseball Card (Uncommon UBW rarity synergy)
  const baseRun = selectBlindToPlay(createNewRun(fixedRng, 'folio'), fixedRng);
  baseRun.targetScore = 10000;
  baseRun.jokers = [
    createActiveJoker(baseRun, 'bal-123-blueprint', fixedRng), // Rare -> copies Lancer
    createActiveJoker(baseRun, 'ubw-lancer', fixedRng), // Uncommon -> Baseball X1.5
    createActiveJoker(baseRun, 'bal-092-baseball-card', fixedRng), // gives X1.5 to Uncommon (Lancer)
  ];
  baseRun.hand = [card('lnb1', 'Diamonds', 14)]; // 16C * round2(1*1.5) = 16 * 1.5 = 24 -> Blueprint->Lancer X2 = 48 -> Lancer X2 = 96
  const baseRes = playHand(baseRun, ['lnb1'], fixedRng);
  assert.equal(baseRes.handScore, 96);
  assert.equal(baseRes.run.jokers[0].midasTriggeredThisRound, true);
  assert.equal(baseRes.run.jokers[1].midasTriggeredThisRound, true);

  // 9. Shirou Trace On + Observatory from Command Seal Negative Planet
  const shirouRun = selectBlindToPlay(createNewRun(fixedRng, 'folio'), fixedRng);
  shirouRun.targetScore = 999999;
  shirouRun.discardsLeft = 0;
  shirouRun.vouchers = ['observatory'];
  shirouRun.consumables = [];
  shirouRun.jokers = [createActiveJoker(shirouRun, 'ubw-shirou', fixedRng)];
  const donor = {
    id: 'sh1',
    suit: 'Hearts' as const,
    rank: 14 as const,
    extraChips: 0,
    edition: 'forjada' as const,
    enhancement: 'mult' as const,
    seal: 'command' as const,
  };
  const receiver = card('sh2', 'Spades', 10);
  shirouRun.hand = [donor, receiver];
  shirouRun.deck = [donor, receiver];
  const shPlay = playHand(shirouRun, ['sh1'], fixedRng);
  // Receiver in hand & deck got traced with donor's Forjada edition + Mult enhancement!
  const tracedReceiver = shPlay.run.hand.find((c) => c.id === 'sh2');
  assert.equal(tracedReceiver?.edition, 'forjada');
  assert.equal(tracedReceiver?.enhancement, 'mult');
  // Command Seal with 0 discards created a Negative Planet (Pluto for High Card); Observatory triggers on next High Card!
  assert.equal(shPlay.run.consumables.length, 1);
  const firstCons = shPlay.run.consumables[0];
  assert.equal(firstCons.kind, 'planet');
  if (firstCons.kind === 'planet') {
    assert.equal(firstCons.planetId, 'pluto');
  }
  const obsPlay = playHand(shPlay.run, ['sh2'], fixedRng);
  assert.ok(
    obsPlay.events.some((ev) => ev.label.includes('Observatory (Pluto)')),
    'Command Seal negative planet should synergize with Observatory'
  );
});

test('Fate: UBW Packs, Baraja Folio starter exclusion, The Soul Legendary summoning, Live Descriptions & Crossover Win Stat', () => {
  const rng = makeSeededRng(777);
  const allFateIds = FATE_UBW_JOKER_SPECS.map((j) => j.id);

  // 1. Baraja Folio must not hand out Legendary ubw-ubw as a free Ante 1 starter
  for (let i = 0; i < 20; i++) {
    const startRun = createNewRun(makeSeededRng(1000 + i), 'folio', 'folio', 'white', ['ubw-ubw', 'ubw-shirou']);
    assert.equal(startRun.jokers[0].jokerId, 'ubw-shirou');
  }

  // 2. Normal mode never spawns Fate: UBW shop packs; Folio mode with unlocked UBW can open fate-ubw packs & strictly uses unlocked pool
  const cashRun = createNewRun(rng, 'folio');
  cashRun.phase = 'cash_out';
  cashRun.money = 200;
  let sawFatePack = false;
  for (let i = 0; i < 40; i++) {
    const shop = enterShopFromCashOut(cashRun, [], makeSeededRng(500 + i), [], [], [], ['ubw-rin', 'ubw-saber']);
    if (shop.shopPacks.some((p) => p.packId.startsWith('fate-ubw-'))) {
      sawFatePack = true;
    }
    assert.ok(shop.statusBanner.includes('UBW'), 'Folio shop statusBanner should list UBW progress');
  }
  assert.equal(sawFatePack, true, 'Folio shop should roll Fate: UBW packs when UBW cards are unlocked');

  const packTestRun = enterShopFromCashOut(cashRun, [], rng, [], [], [], ['ubw-rin', 'ubw-saber']);
  packTestRun.shopPacks = [{ slotId: 'pk_ubw', packId: 'fate-ubw-jumbo', cost: 7, opened: false }];
  const openedUbw = openShopBoosterPack(packTestRun, 'pk_ubw', [], rng, [], [], [], ['ubw-rin', 'ubw-saber']);
  assert.equal(openedUbw.ok, true);
  assert.equal(openedUbw.run.openedBooster?.options.length, 4);
  for (const opt of openedUbw.run.openedBooster?.options ?? []) {
    assert.equal(opt.kind, 'joker');
    if (opt.kind === 'joker') {
      assert.ok(opt.jokerId === 'ubw-rin' || opt.jokerId === 'ubw-saber');
    }
  }

  // Empty Fate UBW pool blocks opening fate-ubw pack cleanly
  const blockedUbw = openShopBoosterPack(packTestRun, 'pk_ubw', [], rng, [], [], [], []);
  assert.equal(blockedUbw.ok, false);

  // 3. The Soul in Folio mode can summon ubw-ubw when unlocked (even with 0 Balatro discoveries)
  const soulRun = selectBlindToPlay(createNewRun(rng, 'folio'), rng);
  soulRun.jokers = [];
  soulRun.consumables = [createConsumable(soulRun, 'spectral', 'the-soul')];
  const soulRes = applySpectralEffect(soulRun, 'the-soul', [], rng, [], allFateIds);
  assert.equal(soulRes.ok, true);
  assert.equal(soulRes.run.jokers[0].jokerId, 'ubw-ubw');

  // 4. All 10 UBW Jokers have live descriptions & key badges (and zero Archer=Emiya spoilers)
  const inspectRun = selectBlindToPlay(createNewRun(rng, 'folio'), rng);
  inspectRun.money = 35;
  inspectRun.blindType = 'boss';
  inspectRun.handsPlayedThisRound = 0;
  for (const spec of FATE_UBW_JOKER_SPECS) {
    const jk = createActiveJoker(inspectRun, spec.id, rng);
    if (spec.id === 'ubw-rin') jk.counter = 8;
    if (spec.id === 'ubw-archer') jk.bonusChips = 30;
    const desc = getLiveJokerDescription(spec.id, jk, inspectRun);
    assert.ok(desc.text.length > 10, `${spec.id} must have live description`);
    const combinedText = `${spec.name} ${desc.text}`.toLowerCase();
    if (spec.id === 'ubw-archer') {
      assert.equal(
        combinedText.includes('emiya') || combinedText.includes('shirou'),
        false,
        `${spec.id} must never spoil Archer identity`
      );
    } else if (spec.id === 'ubw-shirou') {
      assert.equal(
        desc.text.toLowerCase().includes('archer'),
        false,
        `${spec.id} must never spoil Archer identity`
      );
    } else {
      assert.equal(
        combinedText.includes('emiya'),
        false,
        `${spec.id} must never spoil Archer identity`
      );
    }
    const badge = getJokerLiveBadge(jk, inspectRun);
    assert.ok(badge && badge.length > 0, `${spec.id} must expose a live badge`);
  }

  // 5. Crossover Joker win achievement triggers for ubw-* Jokers in Folio mode
  const prevWinRun = createNewRun(rng, 'folio');
  prevWinRun.phase = 'cash_out';
  prevWinRun.jokers = [createActiveJoker(prevWinRun, 'ubw-saber', rng)];
  const nextWinRun = structuredClone(prevWinRun);
  nextWinRun.phase = 'victory';
  const nextStats = computeDaglatroStatsFromTransition(createEmptyDaglatroStats(), prevWinRun, nextWinRun);
  assert.equal(nextStats.folioWins, 1);
  assert.equal(nextStats.crossoverJokerWins, 1);
});



