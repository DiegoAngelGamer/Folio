import { CARD_MAP, PRODIGIOUS_CARDS } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { CardDefinition, OwnedCardInstance } from '../types/cards';
import { createCardInstance } from './gameLogic';

export const PRODIGIOUS_FUSION_COST = 25;

export interface FusionCandidateGroup {
  card: CardDefinition;
  optimalFinishId: CardDefinition['defaultFinishId'];
  eligibleCopies: OwnedCardInstance[];
  optimalOrHigherCount: number;
  lockedCount: number;
  isReady: boolean;
}

export interface ProdigiousFusionCandidate {
  prodigiousCard: CardDefinition;
  mode: 'fusion' | 'achievement';
  sourceCard: CardDefinition | null;
  sourceCards: CardDefinition[];
  sourceLabel: string;
  requiredCopies: number;
  eligibleCopies: OwnedCardInstance[];
  lockedCount: number;
  alreadyOwnedCount: number;
  achievementTarget?: number;
  achievementProgress?: number;
  isReady: boolean;
}

export function getProdigiousSourceCardIds(prodigiousCard: CardDefinition | undefined): string[] {
  if (!prodigiousCard || !prodigiousCard.isProdigious) return [];
  const rawIds =
    prodigiousCard.prodigiousSourceCardIds && prodigiousCard.prodigiousSourceCardIds.length > 0
      ? prodigiousCard.prodigiousSourceCardIds
      : prodigiousCard.prodigiousSourceCardId
      ? [prodigiousCard.prodigiousSourceCardId]
      : [];
  const uniqueValid: string[] = [];
  for (const id of rawIds) {
    if (!id || id === prodigiousCard.id || !CARD_MAP[id] || uniqueValid.includes(id)) continue;
    uniqueValid.push(id);
  }
  return uniqueValid;
}

export interface FusionExecutionResult {
  consumedIds: string[];
  forgedCard: OwnedCardInstance;
  remainingCards: OwnedCardInstance[];
}

export function isCopyEligibleForFusion(
  copy: OwnedCardInstance,
  def: CardDefinition | undefined,
  lockedIds: Set<string>
): boolean {
  if (!def || def.isWildcard || def.isProdigious) return false;
  if (lockedIds.has(copy.instanceId)) return false;
  const copyFinish = FINISH_MAP[copy.finishId];
  const optimalFinish = FINISH_MAP[def.defaultFinishId];
  if (!copyFinish || !optimalFinish) return false;
  return copyFinish.order < optimalFinish.order;
}

export function getFusionCandidates(
  cards: OwnedCardInstance[],
  lockedIds: Set<string> = new Set()
): FusionCandidateGroup[] {
  const grouped = new Map<string, OwnedCardInstance[]>();
  for (const card of cards) {
    const list = grouped.get(card.cardId) ?? [];
    list.push(card);
    grouped.set(card.cardId, list);
  }

  const groups: FusionCandidateGroup[] = [];

  for (const [cardId, copies] of grouped.entries()) {
    const def = CARD_MAP[cardId];
    if (!def || def.isWildcard || def.isProdigious) continue;
    const optimalFinish = FINISH_MAP[def.defaultFinishId];
    if (!optimalFinish) continue;

    const eligibleCopies: OwnedCardInstance[] = [];
    let optimalOrHigherCount = 0;
    let lockedCount = 0;

    for (const copy of copies) {
      if (lockedIds.has(copy.instanceId)) {
        lockedCount += 1;
        continue;
      }
      const copyFinish = FINISH_MAP[copy.finishId];
      if (!copyFinish) continue;
      if (copyFinish.order < optimalFinish.order) {
        eligibleCopies.push(copy);
      } else {
        optimalOrHigherCount += 1;
      }
    }

    if (eligibleCopies.length === 0) continue;

    eligibleCopies.sort(
      (a, b) => FINISH_MAP[a.finishId].order - FINISH_MAP[b.finishId].order || a.serial - b.serial
    );

    groups.push({
      card: def,
      optimalFinishId: def.defaultFinishId,
      eligibleCopies,
      optimalOrHigherCount,
      lockedCount,
      isReady: eligibleCopies.length >= 3,
    });
  }

  return groups.sort((a, b) => {
    if (a.isReady !== b.isReady) return a.isReady ? -1 : 1;
    if (b.eligibleCopies.length !== a.eligibleCopies.length) {
      return b.eligibleCopies.length - a.eligibleCopies.length;
    }
    return FINISH_MAP[b.optimalFinishId].order - FINISH_MAP[a.optimalFinishId].order;
  });
}

export function executeCardFusion(
  cards: OwnedCardInstance[],
  selectedInstanceIds: string[],
  lockedIds: Set<string> = new Set(),
  rng: () => number = Math.random,
  now = new Date()
): FusionExecutionResult {
  const uniqueIds = Array.from(new Set(selectedInstanceIds));
  if (uniqueIds.length !== 3) {
    throw new Error('La fusión requiere exactamente 3 cartas distintas.');
  }

  const selectedCopies = uniqueIds.map((id) => {
    const found = cards.find((c) => c.instanceId === id);
    if (!found) {
      throw new Error('Una de las cartas seleccionadas no existe en tu colección.');
    }
    if (lockedIds.has(found.instanceId)) {
      throw new Error('Una carta seleccionada está fijada en el álbum, vitrina o expedición.');
    }
    return found;
  });

  const targetCardId = selectedCopies[0].cardId;
  if (!selectedCopies.every((c) => c.cardId === targetCardId)) {
    throw new Error('Las 3 copias deben pertenecer a la misma carta.');
  }

  const def = CARD_MAP[targetCardId];
  if (!def || def.isWildcard || def.isProdigious) {
    throw new Error('Esta carta no se puede forjar.');
  }

  const optimalFinish = FINISH_MAP[def.defaultFinishId];
  for (const copy of selectedCopies) {
    const copyFinish = FINISH_MAP[copy.finishId];
    if (!copyFinish || copyFinish.order >= optimalFinish.order) {
      throw new Error('Solo se pueden fusionar acabados inferiores a la rareza óptima de la carta.');
    }
  }

  const consumedSet = new Set(uniqueIds);
  const forgedCard = createCardInstance(def.id, def.defaultFinishId, rng, now);
  const remainingCards = [...cards.filter((c) => !consumedSet.has(c.instanceId)), forgedCard];

  return {
    consumedIds: uniqueIds,
    forgedCard,
    remainingCards,
  };
}

export interface MassFusionSummaryItem {
  card: CardDefinition;
  forgedCount: number;
  consumedCount: number;
  optimalFinishId: CardDefinition['defaultFinishId'];
}

export interface MassFusionExecutionResult {
  totalFusions: number;
  consumedIds: string[];
  forgedCards: OwnedCardInstance[];
  remainingCards: OwnedCardInstance[];
  summary: MassFusionSummaryItem[];
}

export function getTotalPendingFusionCount(
  cards: OwnedCardInstance[],
  lockedIds: Set<string> = new Set()
): number {
  const candidates = getFusionCandidates(cards, lockedIds);
  return candidates.reduce(
    (sum, group) => sum + Math.floor(group.eligibleCopies.length / 3),
    0
  );
}

/**
 * Executes every pending regular optical fusion (3 inferior unlocked copies -> 1 optimal-finish card)
 * in a single deterministic batch, always consuming the lowest-order eligible copies first.
 */
export function executeAllPendingFusions(
  cards: OwnedCardInstance[],
  lockedIds: Set<string> = new Set(),
  rng: () => number = Math.random,
  now = new Date()
): MassFusionExecutionResult {
  const candidates = getFusionCandidates(cards, lockedIds);
  const consumedIds: string[] = [];
  const forgedCards: OwnedCardInstance[] = [];
  const summary: MassFusionSummaryItem[] = [];

  for (const group of candidates) {
    const batchCount = Math.floor(group.eligibleCopies.length / 3);
    if (batchCount <= 0) continue;
    const toConsume = group.eligibleCopies.slice(0, batchCount * 3);
    for (const copy of toConsume) {
      consumedIds.push(copy.instanceId);
    }
    for (let i = 0; i < batchCount; i++) {
      forgedCards.push(createCardInstance(group.card.id, group.card.defaultFinishId, rng, now));
    }
    summary.push({
      card: group.card,
      forgedCount: batchCount,
      consumedCount: batchCount * 3,
      optimalFinishId: group.optimalFinishId,
    });
  }

  const consumedSet = new Set(consumedIds);
  const remainingCards = [
    ...cards.filter((c) => !consumedSet.has(c.instanceId)),
    ...forgedCards,
  ];

  return {
    totalFusions: forgedCards.length,
    consumedIds,
    forgedCards,
    remainingCards,
    summary,
  };
}

export function getProdigiousFusionCandidates(
  cards: OwnedCardInstance[],
  lockedIds: Set<string> = new Set(),
  unlockedAchievementCount = 0
): ProdigiousFusionCandidate[] {
  const results: ProdigiousFusionCandidate[] = [];

  for (const prodigiousCard of PRODIGIOUS_CARDS) {
    if (typeof prodigiousCard.prodigiousAchievementTarget === 'number') {
      const target = prodigiousCard.prodigiousAchievementTarget;
      const alreadyOwnedCount = cards.filter((c) => c.cardId === prodigiousCard.id).length;
      results.push({
        prodigiousCard,
        mode: 'achievement',
        sourceCard: null,
        sourceCards: [],
        sourceLabel: `${target} logros`,
        requiredCopies: 0,
        eligibleCopies: [],
        lockedCount: 0,
        alreadyOwnedCount,
        achievementTarget: target,
        achievementProgress: unlockedAchievementCount,
        isReady: unlockedAchievementCount >= target,
      });
      continue;
    }

    const allowedIds = getProdigiousSourceCardIds(prodigiousCard);
    if (allowedIds.length === 0) continue;
    const sourceCards = allowedIds
      .map((id) => CARD_MAP[id])
      .filter((c): c is CardDefinition => Boolean(c));
    if (sourceCards.length === 0) continue;
    const primarySourceCard =
      (prodigiousCard.prodigiousSourceCardId && CARD_MAP[prodigiousCard.prodigiousSourceCardId]) ||
      sourceCards[0];
    const allowedSet = new Set(allowedIds);
    const requiredCopies = prodigiousCard.prodigiousRequiredCopies ?? PRODIGIOUS_FUSION_COST;

    const eligibleCopies: OwnedCardInstance[] = [];
    let lockedCount = 0;
    let alreadyOwnedCount = 0;

    for (const copy of cards) {
      if (copy.cardId === prodigiousCard.id) {
        alreadyOwnedCount += 1;
        continue;
      }
      if (!allowedSet.has(copy.cardId)) continue;
      if (lockedIds.has(copy.instanceId)) {
        lockedCount += 1;
        continue;
      }
      eligibleCopies.push(copy);
    }

    eligibleCopies.sort(
      (a, b) =>
        FINISH_MAP[a.finishId].order - FINISH_MAP[b.finishId].order ||
        a.cardId.localeCompare(b.cardId) ||
        a.serial - b.serial
    );

    const sourceLabel =
      prodigiousCard.prodigiousSourceLabel ??
      (sourceCards.length > 1
        ? `cualquier versión de ${primarySourceCard.title}`
        : `${primarySourceCard.title} (${primarySourceCard.setNumber})`);

    results.push({
      prodigiousCard,
      mode: 'fusion',
      sourceCard: primarySourceCard,
      sourceCards,
      sourceLabel,
      requiredCopies,
      eligibleCopies,
      lockedCount,
      alreadyOwnedCount,
      isReady: eligibleCopies.length >= requiredCopies,
    });
  }

  return results.sort((a, b) => {
    const aActionable = a.mode === 'fusion' ? a.isReady : a.isReady && a.alreadyOwnedCount === 0;
    const bActionable = b.mode === 'fusion' ? b.isReady : b.isReady && b.alreadyOwnedCount === 0;
    if (aActionable !== bActionable) return aActionable ? -1 : 1;
    if (a.mode !== b.mode) return a.mode === 'fusion' ? -1 : 1;
    const aRatio =
      a.mode === 'achievement'
        ? (a.achievementProgress ?? 0) / Math.max(1, a.achievementTarget ?? 1)
        : a.eligibleCopies.length / Math.max(1, a.requiredCopies);
    const bRatio =
      b.mode === 'achievement'
        ? (b.achievementProgress ?? 0) / Math.max(1, b.achievementTarget ?? 1)
        : b.eligibleCopies.length / Math.max(1, b.requiredCopies);
    if (bRatio !== aRatio) return bRatio - aRatio;
    return b.eligibleCopies.length - a.eligibleCopies.length;
  });
}

export function executeProdigiousFusion(
  cards: OwnedCardInstance[],
  prodigiousCardId: string,
  selectedInstanceIds: string[],
  lockedIds: Set<string> = new Set(),
  rng: () => number = Math.random,
  now = new Date()
): FusionExecutionResult {
  const prodigiousDef = CARD_MAP[prodigiousCardId];
  if (!prodigiousDef || !prodigiousDef.isProdigious) {
    throw new Error('La carta objetivo no es una versión lenticular prodigiosa válida.');
  }
  if (typeof prodigiousDef.prodigiousAchievementTarget === 'number') {
    throw new Error('Esta edición prodigiosa se desbloquea por logros y no requiere fusión.');
  }

  const allowedIds = getProdigiousSourceCardIds(prodigiousDef);
  if (allowedIds.length === 0) {
    throw new Error('La carta objetivo no es una versión lenticular prodigiosa válida.');
  }
  const allowedSet = new Set(allowedIds);
  const requiredCopies = prodigiousDef.prodigiousRequiredCopies ?? PRODIGIOUS_FUSION_COST;

  const uniqueIds = Array.from(new Set(selectedInstanceIds));
  if (uniqueIds.length !== requiredCopies) {
    throw new Error(`La Fusión Prodigiosa requiere exactamente ${requiredCopies} cartas.`);
  }

  for (const id of uniqueIds) {
    const found = cards.find((c) => c.instanceId === id);
    if (!found) {
      throw new Error('Una de las cartas seleccionadas no existe en tu colección.');
    }
    if (lockedIds.has(found.instanceId)) {
      throw new Error('Una carta seleccionada está fijada en el libro, vitrina o expedición.');
    }
    if (!allowedSet.has(found.cardId)) {
      throw new Error(
        `Todas las ${requiredCopies} cartas deben pertenecer a las versiones válidas de esta receta prodigiosa.`
      );
    }
  }

  const consumedSet = new Set(uniqueIds);
  const forgedCard = createCardInstance(prodigiousDef.id, 'lenticular', rng, now);
  const remainingCards = [...cards.filter((c) => !consumedSet.has(c.instanceId)), forgedCard];

  return {
    consumedIds: uniqueIds,
    forgedCard,
    remainingCards,
  };
}
