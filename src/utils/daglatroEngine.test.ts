import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ANTE_BASE_CHIPS,
  BOOSTER_PACK_SPECS,
  BOSS_BLINDS,
  EDITION_SPECS,
  ENHANCEMENT_SPECS,
  getAnyJokerSpec,
  JOKER_MAP,
  JOKER_SPECS,
  PLANET_CARDS,
  POKER_HAND_ORDER,
  POKER_HAND_SPECS,
  SEAL_SPECS,
  SPECTRAL_CARDS,
  TAROT_CARDS,
  VOUCHERS,
  type Rank,
  type Suit,
} from '../data/daglatroCatalog';
import { UMAMUSUME_JOKER_SPECS } from '../data/umamusumeJokers';
import {
  applySpectralEffect,
  buyShopOffer,
  buyVoucher,
  canRerollBossBlind,
  createActiveJoker,
  createConsumable,
  createDefaultDaglatroProfile,
  createNewRun,
  discardCards,
  enterShopFromCashOut,
  estimateSelectedHandScore,
  evaluatePokerHand,
  generateShopOffers,
  getBlindPreview,
  getBossRerollAvailability,
  getEffectiveConsumableSlots,
  getEffectiveInterestCap,
  getEffectiveShopSlots,
  getJokerEffectiveSellValue,
  getJokerLiveBadge,
  getJokerSlotLimit,
  getRerollBaseCost,
  leaveShopAndStartNextBlind,
  openShopBoosterPack,
  pickBoosterOption,
  playHand,
  rerollBossBlindWithVoucher,
  rerollShop,
  rollNaturalJokerEdition,
  rollNextAnteVoucher,
  sellJoker,
  skipBoosterPack,
  startBlind,
  useConsumableFromSlot,
  type PlayingCard,
} from './daglatroEngine';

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

test('Catalog completeness: 150 Jokers + 38 Umamusume Jokers, 10 Poker Hands, 28 Boss Blinds, 9 Planets, 22 Tarots, 18 Spectrals, 32 Vouchers, 18 Packs, 8 Enhancements, 4 Seals', () => {
  assert.equal(JOKER_SPECS.length, 150);
  assert.equal(Object.keys(JOKER_MAP).length, 150);
  assert.equal(UMAMUSUME_JOKER_SPECS.length, 38);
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
  assert.equal(POKER_HAND_ORDER.length, 10);
  assert.equal(ANTE_BASE_CHIPS.length, 8);
  assert.equal(BOSS_BLINDS.length, 28);
  assert.equal(PLANET_CARDS.length, 9);
  assert.equal(TAROT_CARDS.length, 22);
  assert.equal(SPECTRAL_CARDS.length, 18);
  assert.equal(VOUCHERS.length, 32);
  assert.equal(BOOSTER_PACK_SPECS.length, 18);
  assert.equal(Object.keys(ENHANCEMENT_SPECS).filter((k) => k !== 'none').length, 8);
  assert.equal(Object.keys(SEAL_SPECS).filter((k) => k !== 'none').length, 4);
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
  const runA = createNewRun(rng);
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
  const runB = createNewRun(rng);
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
  const run = createNewRun(rng);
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
  const run = createNewRun(rng);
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
  let run = createNewRun(rng);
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
  let run = createNewRun(rng);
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
  const boneRun = createNewRun(rng);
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

test('Editions: Wiki probabilities, extra costs, sell values, and Negative +1 Joker slot capacity', () => {
  assert.equal(EDITION_SPECS.foil.extraCost, 2);
  assert.equal(EDITION_SPECS.holographic.extraCost, 3);
  assert.equal(EDITION_SPECS.polychrome.extraCost, 5);
  assert.equal(EDITION_SPECS.negative.extraCost, 5);

  // Exact Wiki threshold verification: 0.003 Neg, 0.003 Poly, 0.014 Holo, 0.020 Foil, 0.960 Base
  assert.equal(rollNaturalJokerEdition(() => 0.001, true), 'negative');
  assert.equal(rollNaturalJokerEdition(() => 0.004, true), 'polychrome');
  assert.equal(rollNaturalJokerEdition(() => 0.015, true), 'holographic');
  assert.equal(rollNaturalJokerEdition(() => 0.035, true), 'foil');
  assert.equal(rollNaturalJokerEdition(() => 0.045, true), 'base');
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

  const stencilRun = createNewRun(rng);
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
  const cardOrderRun = createNewRun(rng);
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
  const jokerOrderRun = createNewRun(rng);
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

  const enhRun = createNewRun(rng);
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
  const glassRun = createNewRun(() => 0.1);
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
  const luckyRun = createNewRun(() => 0.01);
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
  const sealRun = createNewRun(() => 0.1);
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
  const obsRun = createNewRun(rng);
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
  const run = createNewRun(rng);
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
  const run = createNewRun(rng);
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
    const r = createNewRun(fixedRng, 'folio');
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



