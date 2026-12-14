import type { OwnedCardInstance } from '../types/cards';
import { getFusionCandidates, getProdigiousFusionCandidates } from './fusionLogic';
import { getDuplicateGroups } from './gameLogic';

/**
 * Returns sorted instanceIds of all currently sellable duplicate cards
 * (excluding kept primary copies and locked cards).
 */
export function getSellableDuplicateInstanceIds(
  cards: OwnedCardInstance[],
  lockedIds: Set<string>,
  marketLockedKeys: Iterable<string> = []
): string[] {
  const lockedKeySet = marketLockedKeys instanceof Set ? marketLockedKeys : new Set(marketLockedKeys);
  const groups = getDuplicateGroups(cards, lockedIds).filter((g) => !lockedKeySet.has(g.key));
  return groups.flatMap((g) => g.sellableInstances.map((c) => c.instanceId)).sort();
}

/**
 * Returns sorted instanceIds of all eligible copies belonging to fusion
 * candidate groups that currently have >= 3 eligible copies (or >= 25 for Fusión Prodigiosa).
 */
export function getReadyFusionEligibleInstanceIds(
  cards: OwnedCardInstance[],
  lockedIds: Set<string>
): string[] {
  const standardIds = getFusionCandidates(cards, lockedIds)
    .filter((g) => g.isReady)
    .flatMap((g) => g.eligibleCopies.map((c) => c.instanceId));
  const prodigiousIds = getProdigiousFusionCandidates(cards, lockedIds)
    .filter((g) => g.isReady)
    .flatMap((g) => g.eligibleCopies.map((c) => c.instanceId));
  return Array.from(new Set([...standardIds, ...prodigiousIds])).sort();
}

/**
 * Returns true when at least one currently eligible ID has not yet been
 * acknowledged/dismissed by opening the target tab.
 */
export function hasUnseenAlertIds(
  currentEligibleIds: string[],
  seenIds: Iterable<string>
): boolean {
  if (currentEligibleIds.length === 0) return false;
  const seenSet = seenIds instanceof Set ? seenIds : new Set(seenIds);
  return currentEligibleIds.some((id) => !seenSet.has(id));
}

/**
 * Merges newly dismissed eligible IDs into the persisted set while pruning
 * IDs that no longer exist in the collector's owned cards.
 */
export function acknowledgeAlertIds(
  previousSeenIds: Iterable<string>,
  currentEligibleIds: string[],
  ownedInstanceIds: Set<string>
): string[] {
  const next = new Set<string>();
  for (const id of previousSeenIds) {
    if (ownedInstanceIds.has(id)) {
      next.add(id);
    }
  }
  for (const id of currentEligibleIds) {
    if (ownedInstanceIds.has(id)) {
      next.add(id);
    }
  }
  return Array.from(next).sort();
}

/**
 * Prunes obsolete IDs (sold/fused/traded cards) from a seen alert ID list.
 */
export function pruneSeenAlertIds(
  previousSeenIds: Iterable<string>,
  ownedInstanceIds: Set<string>
): string[] {
  const next: string[] = [];
  for (const id of previousSeenIds) {
    if (ownedInstanceIds.has(id)) {
      next.push(id);
    }
  }
  return Array.from(new Set(next)).sort();
}

export type HelpSectionId =
  | 'packs'
  | 'collection'
  | 'album'
  | 'market'
  | 'fusion'
  | 'expedition'
  | 'pokemon-arena'
  | 'daglatro'
  | 'trade';

export const AUTO_HELP_SECTIONS: ReadonlySet<HelpSectionId> = new Set<HelpSectionId>([
  'album',
  'market',
  'fusion',
  'expedition',
]);

export function shouldAutoOpenSectionHelp(
  entered: boolean,
  isPackOpening: boolean,
  section: HelpSectionId,
  seenSections: string[]
): boolean {
  if (!entered || isPackOpening) return false;
  if (!AUTO_HELP_SECTIONS.has(section)) return false;
  return !seenSections.includes(section);
}
