import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRODIGIOUS_FUSION_COST,
  executeAllPendingFusions,
  executeCardFusion,
  executeProdigiousFusion,
  getFusionCandidates,
  getProdigiousFusionCandidates,
  getProdigiousSourceCardIds,
  getTotalPendingFusionCount,
  isCopyEligibleForFusion,
} from './fusionLogic';
import { CARD_MAP } from '../data/catalog';
import { createCardInstance } from './gameLogic';

test('isCopyEligibleForFusion accepts strictly lower finish order and rejects optimal/higher/locked', () => {
  const pyraDef = CARD_MAP['xb-pyra']; // defaultFinishId: 'holo' (order 10)
  assert.ok(pyraDef);

  const matteCopy = createCardInstance('xb-pyra', 'matte', () => 0.1);
  const foilCopy = createCardInstance('xb-pyra', 'metallic-foil', () => 0.2);
  const optimalCopy = createCardInstance('xb-pyra', 'holo', () => 0.3);
  const higherCopy = createCardInstance('xb-pyra', 'starlight', () => 0.4);

  assert.equal(isCopyEligibleForFusion(matteCopy, pyraDef, new Set()), true);
  assert.equal(isCopyEligibleForFusion(foilCopy, pyraDef, new Set()), true);
  assert.equal(isCopyEligibleForFusion(optimalCopy, pyraDef, new Set()), false);
  assert.equal(isCopyEligibleForFusion(higherCopy, pyraDef, new Set()), false);
  assert.equal(isCopyEligibleForFusion(matteCopy, pyraDef, new Set([matteCopy.instanceId])), false);
});

test('getFusionCandidates marks ready only when >= 3 inferior free copies exist for the same card', () => {
  const c1 = createCardInstance('xb-pyra', 'matte', () => 0.1);
  const c2 = createCardInstance('xb-pyra', 'satin', () => 0.2);
  const c3 = createCardInstance('xb-pyra', 'linen', () => 0.3);
  const c4 = createCardInstance('xb-pyra', 'starlight', () => 0.4); // higher than optimal, excluded
  const other1 = createCardInstance('xb-nia', 'matte', () => 0.5);
  const other2 = createCardInstance('xb-nia', 'glossy', () => 0.6);

  const candidates = getFusionCandidates([c1, c2, c3, c4, other1, other2], new Set());
  assert.equal(candidates.length, 2);
  assert.equal(candidates[0].card.id, 'xb-pyra');
  assert.equal(candidates[0].isReady, true);
  assert.equal(candidates[0].eligibleCopies.length, 3);
  assert.equal(candidates[0].optimalOrHigherCount, 1);

  assert.equal(candidates[1].card.id, 'xb-nia');
  assert.equal(candidates[1].isReady, false);
  assert.equal(candidates[1].eligibleCopies.length, 2);
});

test('executeCardFusion consumes 3 inferior copies and forges 1 optimal-finish card', () => {
  const c1 = createCardInstance('aa-phoenix', 'matte', () => 0.11);
  const c2 = createCardInstance('aa-phoenix', 'satin', () => 0.22);
  const c3 = createCardInstance('aa-phoenix', 'debossed', () => 0.33);
  const bystander = createCardInstance('xb-rex', 'matte', () => 0.44);

  const result = executeCardFusion(
    [c1, c2, c3, bystander],
    [c1.instanceId, c2.instanceId, c3.instanceId],
    new Set(),
    () => 0.5
  );

  assert.equal(result.consumedIds.length, 3);
  assert.equal(result.forgedCard.cardId, 'aa-phoenix');
  assert.equal(result.forgedCard.finishId, CARD_MAP['aa-phoenix'].defaultFinishId);
  assert.equal(result.remainingCards.length, 2);
  assert.ok(result.remainingCards.some((c) => c.instanceId === bystander.instanceId));
  assert.ok(result.remainingCards.some((c) => c.instanceId === result.forgedCard.instanceId));
});

test('executeCardFusion rejects mixed cards, fewer than 3 copies, or optimal-finish inputs', () => {
  const p1 = createCardInstance('xb-pyra', 'matte', () => 0.11);
  const p2 = createCardInstance('xb-pyra', 'satin', () => 0.22);
  const pOpt = createCardInstance('xb-pyra', 'holo', () => 0.33);
  const nia = createCardInstance('xb-nia', 'matte', () => 0.44);

  assert.throws(() =>
    executeCardFusion([p1, p2, pOpt], [p1.instanceId, p2.instanceId, pOpt.instanceId])
  );
  assert.throws(() =>
    executeCardFusion([p1, p2, nia], [p1.instanceId, p2.instanceId, nia.instanceId])
  );
  assert.throws(() => executeCardFusion([p1, p2], [p1.instanceId, p2.instanceId]));
});

test('Fusión Prodigiosa requires 25 unlocked copies of normal counterpart, excludes locked copies, and mints lenticular prodigious card', () => {
  assert.equal(PRODIGIOUS_FUSION_COST, 25);

  const prodCopy = createCardInstance('prod-hsr-firefly', 'lenticular', () => 0.12);
  assert.equal(isCopyEligibleForFusion(prodCopy, CARD_MAP['prod-hsr-firefly'], new Set()), false);
  assert.throws(() => executeCardFusion([prodCopy, prodCopy, prodCopy], [prodCopy.instanceId, 'a', 'b']));

  const normalCopies = Array.from({ length: 26 }, (_, idx) =>
    createCardInstance(
      'hsr-firefly',
      idx % 3 === 0 ? 'thermochromic' : idx % 2 === 0 ? 'holo' : 'matte',
      () => (idx + 1) / 30
    )
  );
  const lockedIds = new Set([normalCopies[25].instanceId]);
  const allOwned = [...normalCopies, prodCopy];

  const candidates = getProdigiousFusionCandidates(allOwned, lockedIds);
  const fireflyRecipe = candidates.find((c) => c.prodigiousCard.id === 'prod-hsr-firefly');
  assert.ok(fireflyRecipe);
  assert.equal(fireflyRecipe.sourceCard?.id, 'hsr-firefly');
  assert.equal(fireflyRecipe.eligibleCopies.length, 25);
  assert.equal(fireflyRecipe.lockedCount, 1);
  assert.equal(fireflyRecipe.alreadyOwnedCount, 1);
  assert.equal(fireflyRecipe.isReady, true);

  // Rejects fewer than 25 copies
  assert.throws(() =>
    executeProdigiousFusion(
      allOwned,
      'prod-hsr-firefly',
      normalCopies.slice(0, 24).map((c) => c.instanceId),
      lockedIds
    )
  );

  // Rejects locked copy
  assert.throws(() =>
    executeProdigiousFusion(
      allOwned,
      'prod-hsr-firefly',
      [...normalCopies.slice(0, 24), normalCopies[25]].map((c) => c.instanceId),
      lockedIds
    )
  );

  // Rejects wrong source card
  const pyraCopy = createCardInstance('xb-pyra', 'matte', () => 0.5);
  assert.throws(() =>
    executeProdigiousFusion(
      [...allOwned, pyraCopy],
      'prod-hsr-firefly',
      [...normalCopies.slice(0, 24), pyraCopy].map((c) => c.instanceId),
      lockedIds
    )
  );

  // Succeeds with exact 25 unlocked copies of hsr-firefly
  const result = executeProdigiousFusion(
    allOwned,
    'prod-hsr-firefly',
    normalCopies.slice(0, 25).map((c) => c.instanceId),
    lockedIds,
    () => 0.75
  );
  assert.equal(result.consumedIds.length, 25);
  assert.equal(result.forgedCard.cardId, 'prod-hsr-firefly');
  assert.equal(result.forgedCard.finishId, 'lenticular');
  // Remaining: 1 locked hsr-firefly + 1 existing prod-hsr-firefly + 1 newly forged prod-hsr-firefly
  assert.equal(result.remainingCards.length, 3);
  assert.ok(result.remainingCards.some((c) => c.instanceId === normalCopies[25].instanceId));
  assert.ok(result.remainingCards.some((c) => c.instanceId === result.forgedCard.instanceId));
});

test('Fusión Prodigiosa accepts any Firefly variant mixed together (hsr-firefly, ciudad, sam, and e)', () => {
  const allowedIds = getProdigiousSourceCardIds(CARD_MAP['prod-hsr-firefly']);
  assert.deepEqual(allowedIds, [
    'hsr-firefly',
    'hsr-firefly-ciudad',
    'hsr-firefly-sam',
    'hsr-firefly-e',
  ]);

  const mixedFireflies = [
    ...Array.from({ length: 7 }, (_, i) =>
      createCardInstance('hsr-firefly', 'matte', () => 0.1 + i * 0.02)
    ),
    ...Array.from({ length: 6 }, (_, i) =>
      createCardInstance('hsr-firefly-ciudad', 'holo', () => 0.25 + i * 0.02)
    ),
    ...Array.from({ length: 6 }, (_, i) =>
      createCardInstance('hsr-firefly-sam', 'starlight', () => 0.4 + i * 0.02)
    ),
    ...Array.from({ length: 6 }, (_, i) =>
      createCardInstance('hsr-firefly-e', 'cracked-ice', () => 0.55 + i * 0.02)
    ),
  ];
  const kafkaBystander = createCardInstance('hsr-kafka', 'etched', () => 0.9);
  const owned = [...mixedFireflies, kafkaBystander];

  const candidates = getProdigiousFusionCandidates(owned, new Set());
  const recipe = candidates.find((c) => c.prodigiousCard.id === 'prod-hsr-firefly');
  assert.ok(recipe);
  assert.equal(recipe.eligibleCopies.length, 25);
  assert.equal(recipe.isReady, true);
  assert.equal(recipe.sourceCards.length, 4);

  const forged = executeProdigiousFusion(
    owned,
    'prod-hsr-firefly',
    mixedFireflies.map((c) => c.instanceId),
    new Set(),
    () => 0.65
  );
  assert.equal(forged.consumedIds.length, 25);
  assert.equal(forged.forgedCard.cardId, 'prod-hsr-firefly');
  assert.equal(forged.forgedCard.finishId, 'lenticular');
  assert.equal(forged.remainingCards.length, 2);
  assert.ok(forged.remainingCards.some((c) => c.instanceId === kafkaBystander.instanceId));
});

test('Fusión Prodigiosa supports Silver Wolf (Lv. 999) with 25 copies of Silver Wolf', () => {
  const swCopies = Array.from({ length: 25 }, (_, i) =>
    createCardInstance('hsr-silver-wolf', 'matte', () => 0.1 + i * 0.02)
  );
  const candidates = getProdigiousFusionCandidates(swCopies, new Set(), 0);
  const swRecipe = candidates.find((c) => c.prodigiousCard.id === 'prod-hsr-silver-wolf');
  assert.ok(swRecipe);
  assert.equal(swRecipe.mode, 'fusion');
  assert.equal(swRecipe.requiredCopies, 25);
  assert.equal(swRecipe.eligibleCopies.length, 25);
  assert.equal(swRecipe.isReady, true);

  const forged = executeProdigiousFusion(
    swCopies,
    'prod-hsr-silver-wolf',
    swCopies.map((c) => c.instanceId),
    new Set(),
    () => 0.4
  );
  assert.equal(forged.consumedIds.length, 25);
  assert.equal(forged.forgedCard.cardId, 'prod-hsr-silver-wolf');
  assert.equal(forged.forgedCard.finishId, 'lenticular');
  assert.equal(forged.remainingCards.length, 1);
});

test('22 DE MARZO requires 22 mixed copies of Siete de Marzo, Evernight, and Siete de Marzo E', () => {
  const allowedIds = getProdigiousSourceCardIds(CARD_MAP['prod-22-de-marzo']);
  assert.deepEqual(allowedIds, ['hsr-march-7th', 'hsr-march-evernight', 'hsr-march-7th-e']);

  const mixedMarch = [
    ...Array.from({ length: 10 }, (_, i) =>
      createCardInstance('hsr-march-7th', 'holo', () => 0.1 + i * 0.02)
    ),
    ...Array.from({ length: 7 }, (_, i) =>
      createCardInstance('hsr-march-evernight', 'die-cut', () => 0.35 + i * 0.02)
    ),
    ...Array.from({ length: 5 }, (_, i) =>
      createCardInstance('hsr-march-7th-e', 'ghost-rare', () => 0.6 + i * 0.02)
    ),
  ];

  const notEnoughCandidates = getProdigiousFusionCandidates(mixedMarch.slice(0, 21), new Set(), 0);
  const notEnoughRecipe = notEnoughCandidates.find((c) => c.prodigiousCard.id === 'prod-22-de-marzo');
  assert.ok(notEnoughRecipe);
  assert.equal(notEnoughRecipe.requiredCopies, 22);
  assert.equal(notEnoughRecipe.isReady, false);

  const readyCandidates = getProdigiousFusionCandidates(mixedMarch, new Set(), 0);
  const readyRecipe = readyCandidates.find((c) => c.prodigiousCard.id === 'prod-22-de-marzo');
  assert.ok(readyRecipe);
  assert.equal(readyRecipe.mode, 'fusion');
  assert.equal(readyRecipe.requiredCopies, 22);
  assert.equal(readyRecipe.eligibleCopies.length, 22);
  assert.equal(readyRecipe.isReady, true);

  assert.throws(() =>
    executeProdigiousFusion(
      mixedMarch,
      'prod-22-de-marzo',
      mixedMarch.slice(0, 21).map((c) => c.instanceId)
    )
  );

  const forged = executeProdigiousFusion(
    mixedMarch,
    'prod-22-de-marzo',
    mixedMarch.map((c) => c.instanceId),
    new Set(),
    () => 0.5
  );
  assert.equal(forged.consumedIds.length, 22);
  assert.equal(forged.forgedCard.cardId, 'prod-22-de-marzo');
  assert.equal(forged.forgedCard.finishId, 'lenticular');
  assert.equal(forged.remainingCards.length, 1);
});

test('Frontier 2029 appears in Fusión Prodigiosa with 0 fusion cost and unlocks via 50 achievements', () => {
  const before = getProdigiousFusionCandidates([], new Set(), 49);
  const frontierBefore = before.find((c) => c.prodigiousCard.id === 'prod-frontier-2029');
  assert.ok(frontierBefore);
  assert.equal(frontierBefore.mode, 'achievement');
  assert.equal(frontierBefore.requiredCopies, 0);
  assert.equal(frontierBefore.achievementTarget, 50);
  assert.equal(frontierBefore.achievementProgress, 49);
  assert.equal(frontierBefore.isReady, false);

  const after = getProdigiousFusionCandidates([], new Set(), 50);
  const frontierAfter = after.find((c) => c.prodigiousCard.id === 'prod-frontier-2029');
  assert.ok(frontierAfter);
  assert.equal(frontierAfter.isReady, true);

  assert.throws(() => executeProdigiousFusion([], 'prod-frontier-2029', []));
});

test('GIGAMONOLITO BASADO requires 50 unlocked copies of Monolito Basalto (gen-monolito)', () => {
  const allowedIds = getProdigiousSourceCardIds(CARD_MAP['prod-gigamonolito-basado']);
  assert.deepEqual(allowedIds, ['gen-monolito']);

  const monolitoCopies = Array.from({ length: 50 }, (_, i) =>
    createCardInstance('gen-monolito', i % 2 === 0 ? 'matte' : 'satin', () => (i + 1) / 100)
  );

  const notEnough = getProdigiousFusionCandidates(monolitoCopies.slice(0, 49), new Set(), 0);
  const gigaBefore = notEnough.find((c) => c.prodigiousCard.id === 'prod-gigamonolito-basado');
  assert.ok(gigaBefore);
  assert.equal(gigaBefore.mode, 'fusion');
  assert.equal(gigaBefore.requiredCopies, 50);
  assert.equal(gigaBefore.eligibleCopies.length, 49);
  assert.equal(gigaBefore.isReady, false);

  assert.throws(() =>
    executeProdigiousFusion(
      monolitoCopies,
      'prod-gigamonolito-basado',
      monolitoCopies.slice(0, 49).map((c) => c.instanceId)
    )
  );

  const ready = getProdigiousFusionCandidates(monolitoCopies, new Set(), 0);
  const gigaReady = ready.find((c) => c.prodigiousCard.id === 'prod-gigamonolito-basado');
  assert.ok(gigaReady);
  assert.equal(gigaReady.requiredCopies, 50);
  assert.equal(gigaReady.eligibleCopies.length, 50);
  assert.equal(gigaReady.isReady, true);

  const forged = executeProdigiousFusion(
    monolitoCopies,
    'prod-gigamonolito-basado',
    monolitoCopies.map((c) => c.instanceId),
    new Set(),
    () => 0.8
  );
  assert.equal(forged.consumedIds.length, 50);
  assert.equal(forged.forgedCard.cardId, 'prod-gigamonolito-basado');
  assert.equal(forged.forgedCard.finishId, 'lenticular');
  assert.equal(forged.remainingCards.length, 1);
});

test('Fusión Prodigiosa supports Warframe Lotus (any Warframe Prime) and Sirius & Orion (Jade, Stalker, Jade y Stalker)', () => {
  assert.deepEqual(getProdigiousSourceCardIds(CARD_MAP['prod-wf-lotus']), [
    'wf-excalibur-prime',
    'wf-mag-prime',
    'wf-volt-prime',
    'wf-ember-prime',
    'wf-mesa-prime',
    'wf-saryn-prime',
    'wf-valkyr-prime',
    'wf-nova-prime',
    'wf-octavia-prime',
    'wf-chroma-prime',
  ]);
  assert.deepEqual(getProdigiousSourceCardIds(CARD_MAP['prod-wf-sirius-orion']), [
    'wf-jade',
    'wf-stalker',
    'wf-jade-stalker',
  ]);

  const primeCopies = [
    ...Array.from({ length: 10 }, (_, i) =>
      createCardInstance('wf-excalibur-prime', 'holo', () => 0.1 + i * 0.02)
    ),
    ...Array.from({ length: 8 }, (_, i) =>
      createCardInstance('wf-volt-prime', 'starlight', () => 0.3 + i * 0.02)
    ),
    ...Array.from({ length: 7 }, (_, i) =>
      createCardInstance('wf-mesa-prime', 'etched', () => 0.5 + i * 0.02)
    ),
  ];

  const jadeShadowsCopies = [
    ...Array.from({ length: 10 }, (_, i) =>
      createCardInstance('wf-jade', 'holo', () => 0.1 + i * 0.02)
    ),
    ...Array.from({ length: 10 }, (_, i) =>
      createCardInstance('wf-stalker', 'spot-uv', () => 0.35 + i * 0.02)
    ),
    ...Array.from({ length: 5 }, (_, i) =>
      createCardInstance('wf-jade-stalker', 'cosmos-holo', () => 0.6 + i * 0.02)
    ),
  ];

  const candidates = getProdigiousFusionCandidates([...primeCopies, ...jadeShadowsCopies], new Set(), 0);
  const lotusRecipe = candidates.find((c) => c.prodigiousCard.id === 'prod-wf-lotus');
  const siriusRecipe = candidates.find((c) => c.prodigiousCard.id === 'prod-wf-sirius-orion');
  assert.ok(lotusRecipe && siriusRecipe);
  assert.equal(lotusRecipe.requiredCopies, 25);
  assert.equal(lotusRecipe.eligibleCopies.length, 25);
  assert.equal(lotusRecipe.isReady, true);
  assert.equal(siriusRecipe.requiredCopies, 25);
  assert.equal(siriusRecipe.eligibleCopies.length, 25);
  assert.equal(siriusRecipe.isReady, true);

  const forgedLotus = executeProdigiousFusion(
    primeCopies,
    'prod-wf-lotus',
    primeCopies.map((c) => c.instanceId),
    new Set(),
    () => 0.7
  );
  assert.equal(forgedLotus.consumedIds.length, 25);
  assert.equal(forgedLotus.forgedCard.cardId, 'prod-wf-lotus');
  assert.equal(forgedLotus.forgedCard.finishId, 'lenticular');

  const forgedSirius = executeProdigiousFusion(
    jadeShadowsCopies,
    'prod-wf-sirius-orion',
    jadeShadowsCopies.map((c) => c.instanceId),
    new Set(),
    () => 0.8
  );
  assert.equal(forgedSirius.consumedIds.length, 25);
  assert.equal(forgedSirius.forgedCard.cardId, 'prod-wf-sirius-orion');
  assert.equal(forgedSirius.forgedCard.finishId, 'lenticular');
});

test('Fusión Prodigiosa supports Fernando León-Saavedra (prod-panzaleon) using 25 Matemáticas scientist copies', () => {
  const allowedIds = getProdigiousSourceCardIds(CARD_MAP['prod-panzaleon']);
  assert.ok(allowedIds.includes('math-euler'));
  assert.ok(allowedIds.includes('math-cauchy'));
  assert.equal(allowedIds.includes('math-forall'), false);

  const mathCopies = [
    ...Array.from({ length: 13 }, (_, i) =>
      createCardInstance('math-euler', 'lenticular', () => 0.1 + i * 0.02)
    ),
    ...Array.from({ length: 12 }, (_, i) =>
      createCardInstance('math-cauchy', 'holo', () => 0.4 + i * 0.02)
    ),
  ];

  const candidates = getProdigiousFusionCandidates(mathCopies, new Set(), 0);
  const panzaleonRecipe = candidates.find((c) => c.prodigiousCard.id === 'prod-panzaleon');
  assert.ok(panzaleonRecipe);
  assert.equal(panzaleonRecipe.mode, 'fusion');
  assert.equal(panzaleonRecipe.requiredCopies, 25);
  assert.equal(panzaleonRecipe.eligibleCopies.length, 25);
  assert.equal(panzaleonRecipe.isReady, true);

  const forged = executeProdigiousFusion(
    mathCopies,
    'prod-panzaleon',
    mathCopies.map((c) => c.instanceId),
    new Set(),
    () => 0.6
  );
  assert.equal(forged.consumedIds.length, 25);
  assert.equal(forged.forgedCard.cardId, 'prod-panzaleon');
  assert.equal(forged.forgedCard.finishId, 'lenticular');
  assert.equal(forged.remainingCards.length, 1);
});

test('Fusión Prodigiosa supports José Manuel Manuel (prod-jm2) using 25 copies of Rotacional, Divergencia, Gradiente (Nabla) and Laplaciano', () => {
  const allowedIds = getProdigiousSourceCardIds(CARD_MAP['prod-jm2']);
  assert.deepEqual(allowedIds, ['math-curl', 'math-div', 'math-nabla', 'math-laplacian']);

  const vectorCopies = [
    ...Array.from({ length: 7 }, (_, i) =>
      createCardInstance('math-curl', 'matte', () => 0.1 + i * 0.02)
    ),
    ...Array.from({ length: 6 }, (_, i) =>
      createCardInstance('math-div', 'satin', () => 0.25 + i * 0.02)
    ),
    ...Array.from({ length: 6 }, (_, i) =>
      createCardInstance('math-nabla', 'holo', () => 0.4 + i * 0.02)
    ),
    ...Array.from({ length: 6 }, (_, i) =>
      createCardInstance('math-laplacian', 'starlight', () => 0.55 + i * 0.02)
    ),
  ];

  const candidates = getProdigiousFusionCandidates(vectorCopies, new Set(), 0);
  const jm2Recipe = candidates.find((c) => c.prodigiousCard.id === 'prod-jm2');
  assert.ok(jm2Recipe);
  assert.equal(jm2Recipe.mode, 'fusion');
  assert.equal(jm2Recipe.requiredCopies, 25);
  assert.equal(jm2Recipe.eligibleCopies.length, 25);
  assert.equal(jm2Recipe.isReady, true);

  const forged = executeProdigiousFusion(
    vectorCopies,
    'prod-jm2',
    vectorCopies.map((c) => c.instanceId),
    new Set(),
    () => 0.77
  );
  assert.equal(forged.consumedIds.length, 25);
  assert.equal(forged.forgedCard.cardId, 'prod-jm2');
  assert.equal(forged.forgedCard.finishId, 'lenticular');
  assert.equal(forged.remainingCards.length, 1);
});

test('executeAllPendingFusions executes all ready standard fusions in one batch while preserving locked and leftover copies', () => {
  const pyraCopies = Array.from({ length: 7 }, (_, i) =>
    createCardInstance('xb-pyra', 'matte', () => 0.1 + i * 0.02)
  );
  const niaCopies = Array.from({ length: 3 }, (_, i) =>
    createCardInstance('xb-nia', 'satin', () => 0.3 + i * 0.02)
  );
  const lockedPyra = pyraCopies[6];
  const optimalBystander = createCardInstance('xb-rex', CARD_MAP['xb-rex'].defaultFinishId, () => 0.8);
  const all = [...pyraCopies, ...niaCopies, optimalBystander];
  const locked = new Set([lockedPyra.instanceId]);

  // 6 free Pyra -> 2 fusions, 3 free Nia -> 1 fusion => 3 total fusions
  assert.equal(getTotalPendingFusionCount(all, locked), 3);

  const res = executeAllPendingFusions(all, locked, () => 0.5);
  assert.equal(res.totalFusions, 3);
  assert.equal(res.consumedIds.length, 9);
  assert.equal(res.forgedCards.length, 3);
  assert.equal(res.remainingCards.length, 5); // 1 locked Pyra + 1 optimal Rex + 3 forged
  assert.ok(res.remainingCards.some((c) => c.instanceId === lockedPyra.instanceId));
  assert.ok(res.remainingCards.some((c) => c.instanceId === optimalBystander.instanceId));
  assert.equal(
    res.forgedCards.filter((c) => c.cardId === 'xb-pyra' && c.finishId === CARD_MAP['xb-pyra'].defaultFinishId).length,
    2
  );
  assert.equal(
    res.forgedCards.filter((c) => c.cardId === 'xb-nia' && c.finishId === CARD_MAP['xb-nia'].defaultFinishId).length,
    1
  );
});

test('Eishin Flash prodigious lenticular is excluded from Fusión Prodigiosa because it is expedition-exclusive', () => {
  const def = CARD_MAP['prod-uma-eishin-flash'];
  assert.ok(def);
  assert.equal(def.prodigiousExpeditionExclusive, true);
  assert.equal(def.prodigiousExcludeFromPacks, true);
  assert.deepEqual(getProdigiousSourceCardIds(def), []);

  const umaCopies = Array.from({ length: 30 }, (_, i) =>
    createCardInstance('uma-eishin-flash', 'holo', () => 0.1 + (i % 10) * 0.05)
  );
  const candidates = getProdigiousFusionCandidates(umaCopies, new Set(), 999);
  assert.equal(
    candidates.some((c) => c.prodigiousCard.id === 'prod-uma-eishin-flash'),
    false
  );
  assert.throws(() =>
    executeProdigiousFusion(
      umaCopies,
      'prod-uma-eishin-flash',
      umaCopies.slice(0, 25).map((c) => c.instanceId)
    )
  );
});
