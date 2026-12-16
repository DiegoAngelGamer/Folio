import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buyShopOffer,
  discardCards,
  playHand,
  reorderJokers,
  useConsumableFromSlot,
} from './daglatroEngine';
import {
  canTutorialDiscardSelection,
  canTutorialPlayHand,
  createTutorialDaglatroRun,
  DAGLATRO_TUTORIAL_STEPS,
  enterTutorialShopFromCashOut,
  isShopOfferAllowedInTutorialStep,
  resolvePlanetArrowTarget,
  startTutorialBossRound,
  TUTORIAL_CAVENDISH_OFFER_ID,
  TUTORIAL_JOKER_OFFER_ID,
  TUTORIAL_PLANET_OFFER_ID,
  TUTORIAL_SUGGESTED_BOSS_SPADE_IDS,
  TUTORIAL_SUGGESTED_ROUND1_SPADE_IDS,
} from './daglatroTutorialLogic';

test('DAGlatro tutorial starts empty, reveals panels progressively, and includes Jimbo shop explanation', () => {
  assert.equal(DAGLATRO_TUTORIAL_STEPS.length, 12);

  const first = DAGLATRO_TUTORIAL_STEPS[0];
  assert.equal(first.id, 'welcome_empty');
  assert.equal(Object.values(first.visibility).some(Boolean), false);

  const hudStep = DAGLATRO_TUTORIAL_STEPS[1];
  assert.equal(hudStep.visibility.showHudRunInfo, true);
  assert.equal(hudStep.visibility.showHand, false);

  const shopStep = DAGLATRO_TUTORIAL_STEPS.find((s) => s.id === 'shop_buy_joker');
  assert.ok(shopStep);
  const shopText = shopStep.dialogue.segments.map((s) => s.text).join('');
  assert.ok(shopText.includes('Bienvenido a la tienda'));
  assert.ok(shopText.includes('sobres de cartas'));
  assert.ok(shopText.includes('Tarot o Planeta'));
});

test('Full predetermined tutorial walkthrough completes Round 1 -> Shop -> Consumables -> Boss Blind with real multiplier cascade', () => {
  const detRng = () => 0.99;
  let run = createTutorialDaglatroRun();
  assert.equal(run.targetScore, 300);
  assert.equal(run.hand.length, 8);

  // Step 3: Guard prevents discarding Spades in discard step; discarding 9H+7C draws 8S
  assert.equal(canTutorialDiscardSelection('hand_discard', run.hand, ['tut-s-14']).ok, false);
  assert.equal(canTutorialDiscardSelection('hand_discard', run.hand, ['tut-h-9', 'tut-c-7']).ok, true);

  run = discardCards(run, ['tut-h-9', 'tut-c-7'], detRng);
  assert.equal(run.hand.some((c) => c.id === 'tut-s-8'), true);

  // Step 4: Playing the 5 Spades scores a Flush (84 * 4 = 336 >= 300) and moves to cash_out
  const round1Res = playHand(run, [...TUTORIAL_SUGGESTED_ROUND1_SPADE_IDS], detRng);
  assert.equal(round1Res.run.lastPlayedHandName, 'Flush');
  assert.equal(round1Res.handScore, 336);
  assert.equal(round1Res.run.phase, 'cash_out');

  // Step 5 -> 6: Enter predetermined tutorial shop
  run = enterTutorialShopFromCashOut(round1Res.run);
  assert.equal(run.phase, 'shop');
  assert.equal(run.money, 12);
  assert.equal(isShopOfferAllowedInTutorialStep('shop_buy_joker', TUTORIAL_JOKER_OFFER_ID), true);
  assert.equal(isShopOfferAllowedInTutorialStep('shop_buy_joker', TUTORIAL_CAVENDISH_OFFER_ID), false);

  // Step 6 & 7: Buy Joker (+4 Mult) and Cavendish (x3 Mult)
  const buyJoker = buyShopOffer(run, TUTORIAL_JOKER_OFFER_ID, 'keep', detRng);
  assert.equal(buyJoker.ok, true);
  run = buyJoker.run;

  const buyCav = buyShopOffer(run, TUTORIAL_CAVENDISH_OFFER_ID, 'keep', detRng);
  assert.equal(buyCav.ok, true);
  run = buyCav.run;
  assert.equal(run.jokers.length, 2);

  // Step 8: Buy Jupiter into Consumables (triggers arrow switch to consumable_use_btn), then use it
  const buyPlanet = buyShopOffer(run, TUTORIAL_PLANET_OFFER_ID, 'keep', detRng);
  assert.equal(buyPlanet.ok, true);
  run = buyPlanet.run;
  assert.equal(resolvePlanetArrowTarget('shop_planet_and_consumables', run), 'consumable_use_btn');

  const jupInst = run.consumables[0];
  assert.ok(jupInst);
  const usePlanet = useConsumableFromSlot(run, jupInst.instanceId, [], detRng);
  assert.equal(usePlanet.ok, true);
  run = usePlanet.run;
  assert.equal(run.handLevels.Flush.level, 2);

  // Step 10 & 11: Start Boss Blind (The Club, Target 600), verify Clubs are debuffed and multiplier cascade beats Boss
  run = startTutorialBossRound(run);
  assert.equal(run.blindType, 'boss');
  assert.equal(run.anteBosses[1], 'the-club');
  assert.equal(run.targetScore, 600);

  // Verify ordering (+Mult left, xMult right) produces exact 100 * 30 = 3000 pts
  const bossOptimal = playHand(run, [...TUTORIAL_SUGGESTED_BOSS_SPADE_IDS], detRng);
  assert.equal(bossOptimal.run.lastPlayedHandName, 'Flush');
  assert.equal(bossOptimal.handScore, 3000);
  assert.equal(bossOptimal.run.phase, 'cash_out');

  // Verify reverse order (xMult left, +Mult right) still beats boss but yields strictly less (2200)
  const reversedRun = reorderJokers(run, [run.jokers[1].instanceId, run.jokers[0].instanceId]);
  const bossReversed = playHand(reversedRun, [...TUTORIAL_SUGGESTED_BOSS_SPADE_IDS], detRng);
  assert.equal(bossReversed.handScore, 2200);
  assert.ok(bossOptimal.handScore > bossReversed.handScore);

  // Softlock guard: before clicking "¡A por el Jefe!" (boss_explain_and_order), play & discard are blocked
  assert.equal(canTutorialPlayHand('boss_explain_and_order').ok, false);
  assert.equal(
    canTutorialDiscardSelection('boss_explain_and_order', run.hand, ['tut-boss-c-7']).ok,
    false
  );
  assert.equal(canTutorialPlayHand('boss_play_and_win').ok, true);
  assert.equal(
    canTutorialDiscardSelection('boss_play_and_win', run.hand, ['tut-boss-c-7']).ok,
    true
  );
});
