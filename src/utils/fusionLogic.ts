import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { CardDefinition, OwnedCardInstance } from '../types/cards';
import { createCardInstance } from './gameLogic';

export interface FusionCandidateGroup {
  card: CardDefinition;
  optimalFinishId: CardDefinition['defaultFinishId'];
  eligibleCopies: OwnedCardInstance[];
  optimalOrHigherCount: number;
  lockedCount: number;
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
  if (!def || def.isWildcard) return false;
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
    if (!def || def.isWildcard) continue;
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
  if (!def || def.isWildcard) {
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
