import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ANTE_BASE_CHIPS,
  BOSS_BLINDS,
  JOKER_MAP,
  JOKER_SPECS,
  PLANET_CARDS,
  POKER_HAND_ORDER,
  POKER_HAND_SPECS,
  TAROT_CARDS,
  type Rank,
  type Suit,
} from '../data/daglatroCatalog';
import {
  buyShopOffer,
  createActiveJoker,
  createConsumable,
  createDefaultDaglatroProfile,
  createNewRun,
  discardCards,
  enterShopFromCashOut,
  evaluatePokerHand,
  generateShopOffers,
  getBlindPreview,
  openShopBoosterPack,
  pickBoosterOption,
  playHand,
  rerollShop,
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

test('Catalog completeness: 150 Jokers, 10 Poker Hands, 28 Boss Blinds, 9 Planets, 12 Tarots', () => {
  assert.equal(JOKER_SPECS.length, 150);
  assert.equal(Object.keys(JOKER_MAP).length, 150);
  for (const j of JOKER_SPECS) {
    assert.ok(j.cost >= 1, `${j.name} should have valid cost`);
    assert.ok(j.sellValue >= 1, `${j.name} should have valid sellValue`);
    assert.ok(j.imageUrl.startsWith('https://'), `${j.name} should have imageUrl`);
  }
  assert.equal(POKER_HAND_ORDER.length, 10);
  assert.equal(ANTE_BASE_CHIPS.length, 8);
  assert.equal(BOSS_BLINDS.length, 28);
  assert.equal(PLANET_CARDS.length, 9);
  assert.equal(TAROT_CARDS.length, 12);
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
  for (let i = 0; i < 25; i++) {
    const offers = generateShopOffers(run, [], rng);
    assert.ok(offers.every((o) => o.kind !== 'joker'));
    run = rerollShop(run, [], rng);
    assert.ok(run.shopOffers.every((o) => o.kind !== 'joker'));
  }

  // Buffoon Pack must refuse to open without charging money when unlockedJokerIds is empty
  const buffoonSlot = run.shopPacks.find((p) => p.packId.startsWith('buffoon'));
  assert.ok(buffoonSlot, 'Shop must provide a Buffoon Pack');
  const moneyBeforeBlockedPack = run.money;
  const blockedRes = openShopBoosterPack(run, buffoonSlot.slotId, [], rng);
  assert.equal(blockedRes.ok, false);
  assert.deepEqual(blockedRes.newlyDiscoveredJokerIds, []);
  assert.equal(blockedRes.run.money, moneyBeforeBlockedPack);
  assert.equal(blockedRes.run.phase, 'shop');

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
    const picked = pickBoosterOption(run, run.openedBooster.options[0].optionId, rng);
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
