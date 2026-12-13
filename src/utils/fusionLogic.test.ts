import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRODIGIOUS_FUSION_COST,
  executeCardFusion,
  executeProdigiousFusion,
  getFusionCandidates,
  getProdigiousFusionCandidates,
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
  assert.equal(fireflyRecipe.sourceCard.id, 'hsr-firefly');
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

