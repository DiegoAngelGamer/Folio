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
  sourceCard: CardDefinition;
  requiredCopies: number;
  eligibleCopies: OwnedCardInstance[];
  lockedCount: number;
  alreadyOwnedCount: number;
  isReady: boolean;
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

export function getProdigiousFusionCandidates(
  cards: OwnedCardInstance[],
  lockedIds: Set<string> = new Set()
): ProdigiousFusionCandidate[] {
  const results: ProdigiousFusionCandidate[] = [];

  for (const prodigiousCard of PRODIGIOUS_CARDS) {
    if (!prodigiousCard.prodigiousSourceCardId) continue;
    const sourceCard = CARD_MAP[prodigiousCard.prodigiousSourceCardId];
    if (!sourceCard) continue;

    const eligibleCopies: OwnedCardInstance[] = [];
    let lockedCount = 0;
    let alreadyOwnedCount = 0;

    for (const copy of cards) {
      if (copy.cardId === prodigiousCard.id) {
        alreadyOwnedCount += 1;
        continue;
      }
      if (copy.cardId !== sourceCard.id) continue;
      if (lockedIds.has(copy.instanceId)) {
        lockedCount += 1;
        continue;
      }
      eligibleCopies.push(copy);
    }

    eligibleCopies.sort(
      (a, b) => FINISH_MAP[a.finishId].order - FINISH_MAP[b.finishId].order || a.serial - b.serial
    );

    results.push({
      prodigiousCard,
      sourceCard,
      requiredCopies: PRODIGIOUS_FUSION_COST,
      eligibleCopies,
      lockedCount,
      alreadyOwnedCount,
      isReady: eligibleCopies.length >= PRODIGIOUS_FUSION_COST,
    });
  }

  return results.sort((a, b) => {
    if (a.isReady !== b.isReady) return a.isReady ? -1 : 1;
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
  if (!prodigiousDef || !prodigiousDef.isProdigious || !prodigiousDef.prodigiousSourceCardId) {
    throw new Error('La carta objetivo no es una versión lenticular prodigiosa válida.');
  }

  const uniqueIds = Array.from(new Set(selectedInstanceIds));
  if (uniqueIds.length !== PRODIGIOUS_FUSION_COST) {
    throw new Error(`La Fusión Prodigiosa requiere exactamente ${PRODIGIOUS_FUSION_COST} cartas.`);
  }

  const expectedSourceId = prodigiousDef.prodigiousSourceCardId;
  for (const id of uniqueIds) {
    const found = cards.find((c) => c.instanceId === id);
    if (!found) {
      throw new Error('Una de las cartas seleccionadas no existe en tu colección.');
    }
    if (lockedIds.has(found.instanceId)) {
      throw new Error('Una carta seleccionada está fijada en el libro, vitrina o expedición.');
    }
    if (found.cardId !== expectedSourceId) {
      throw new Error('Todas las 25 cartas deben corresponder a la versión normal requerida.');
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
