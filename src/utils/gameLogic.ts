import {
  ACHIEVEMENTS,
  ALL_COLLECTIBLE_CARDS,
  CARD_MAP,
  DAILY_REWARDS,
  XENOBLADE3_CARDS,
  XENOBLADE_CARDS,
} from '../data/catalog';
import { FINISHES, FINISH_MAP, PACKS } from '../data/finishes';
import type {
  CardDefinition,
  CollectorState,
  FinishId,
  OwnedCardInstance,
  PackTypeId,
} from '../types/cards';

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function pickWeightedFinish(
  minOrder: number,
  rarityBoost: number,
  rng: () => number = Math.random
): FinishId {
  const pool = FINISHES.filter((f) => f.order >= minOrder);
  const weights = pool.map((f) => {
    const boostFactor = f.order >= 9 ? Math.pow(rarityBoost, (f.order - 8) * 0.14) : 1;
    return f.weight * boostFactor;
  });
  const total = weights.reduce((s, w) => s + w, 0);
  let r = rng() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i].id;
  }
  return pool[pool.length - 1].id;
}

export function pickCardForFinish(
  finishId: FinishId,
  packType: PackTypeId,
  rng: () => number = Math.random
): CardDefinition {
  const xenobladeChance = packType === 'aegis' ? 0.45 : packType === 'collector' ? 0.24 : 0.14;
  const finishSpec = FINISH_MAP[finishId];

  const allXenoblade = [...XENOBLADE_CARDS, ...XENOBLADE3_CARDS];
  if (finishSpec.order >= 5 && rng() < xenobladeChance) {
    const exactMatch = allXenoblade.find((c) => c.defaultFinishId === finishId);
    if (exactMatch && rng() < 0.55) return exactMatch;
    return allXenoblade[Math.floor(rng() * allXenoblade.length)];
  }

  // Prefer card whose signature finish matches, otherwise pick any collectible card
  const matching = ALL_COLLECTIBLE_CARDS.filter((c) => c.defaultFinishId === finishId);
  if (matching.length > 0 && rng() < 0.72) {
    return matching[Math.floor(rng() * matching.length)];
  }
  return ALL_COLLECTIBLE_CARDS[Math.floor(rng() * ALL_COLLECTIBLE_CARDS.length)];
}

export function createCardInstance(
  cardId: string,
  finishId: FinishId,
  rng: () => number = Math.random,
  now = new Date()
): OwnedCardInstance {
  const randSuffix = Math.floor(rng() * 1_000_000)
    .toString(36)
    .padStart(4, '0');
  return {
    instanceId: `c_${Date.now().toString(36)}_${randSuffix}`,
    cardId,
    finishId,
    serial: 1 + Math.floor(rng() * 9999),
    pulledAt: now.toISOString(),
  };
}

export function rollPack(
  packType: PackTypeId,
  rng: () => number = Math.random,
  now = new Date()
): OwnedCardInstance[] {
  const pack = PACKS.find((p) => p.id === packType) ?? PACKS[0];
  const pulled: OwnedCardInstance[] = [];

  for (let i = 0; i < pack.cardCount; i++) {
    const isLast = i === pack.cardCount - 1;
    const minOrder = isLast ? pack.guaranteedMinOrder : 1;
    const finishId = pickWeightedFinish(minOrder, pack.rarityBoost, rng);
    const cardDef = pickCardForFinish(finishId, packType, rng);
    pulled.push(createCardInstance(cardDef.id, finishId, rng, now));
  }

  // Sort ascending so the highest rarity sits at the bottom of the stack (last revealed!)
  pulled.sort((a, b) => FINISH_MAP[a.finishId].order - FINISH_MAP[b.finishId].order);
  return pulled;
}

export function getPinnedInstanceIds(state: Pick<CollectorState, 'albumSlots' | 'showcaseSlots'>): Set<string> {
  const pinned = new Set<string>();
  Object.values(state.albumSlots).forEach((id) => {
    if (id) pinned.add(id);
  });
  state.showcaseSlots.forEach((entry) => {
    const [id] = entry.split(':');
    if (id) pinned.add(id);
  });
  return pinned;
}

export interface DuplicateGroup {
  key: string;
  cardId: string;
  finishId: FinishId;
  totalCount: number;
  sellableInstances: OwnedCardInstance[];
  unitValue: number;
}

export function getDuplicateGroups(
  cards: OwnedCardInstance[],
  pinnedIds: Set<string>
): DuplicateGroup[] {
  const grouped = new Map<string, OwnedCardInstance[]>();
  for (const card of cards) {
    const key = `${card.cardId}::${card.finishId}`;
    const list = grouped.get(key) ?? [];
    list.push(card);
    grouped.set(key, list);
  }

  const results: DuplicateGroup[] = [];
  for (const [key, list] of grouped.entries()) {
    if (list.length <= 1) continue;
    // Keep at least 1 copy (prefer pinned copy first)
    const sorted = [...list].sort((a, b) => {
      const aPinned = pinnedIds.has(a.instanceId) ? 0 : 1;
      const bPinned = pinnedIds.has(b.instanceId) ? 0 : 1;
      return aPinned - bPinned || a.serial - b.serial;
    });

    const sellable = sorted.slice(1).filter((c) => !pinnedIds.has(c.instanceId));
    if (sellable.length === 0) continue;

    const first = sorted[0];
    results.push({
      key,
      cardId: first.cardId,
      finishId: first.finishId,
      totalCount: list.length,
      sellableInstances: sellable,
      unitValue: FINISH_MAP[first.finishId].sellValue,
    });
  }

  return results.sort((a, b) => b.unitValue - a.unitValue);
}

export interface CollectionStats {
  totalCopies: number;
  uniqueCards: number;
  totalCatalogCards: number;
  uniqueFinishes: number;
  totalFinishes: number;
  xenobladeCount: number;
  estimatedValue: number;
  tierCounts: Record<string, number>;
}

export function computeCollectionStats(cards: OwnedCardInstance[]): CollectionStats {
  const uniqueCardSet = new Set<string>();
  const uniqueFinishSet = new Set<FinishId>();
  const xenobladeSet = new Set<string>();
  const tierCounts: Record<string, number> = {
    Estándar: 0,
    Especial: 0,
    Rara: 0,
    'Ultra Rara': 0,
    Mítica: 0,
  };

  let estimatedValue = 0;
  for (const item of cards) {
    uniqueCardSet.add(item.cardId);
    uniqueFinishSet.add(item.finishId);
    const def = CARD_MAP[item.cardId];
    if (def?.series === 'Xenoblade') {
      xenobladeSet.add(item.cardId);
    }
    const finish = FINISH_MAP[item.finishId];
    if (finish) {
      estimatedValue += finish.sellValue;
      tierCounts[finish.tier] = (tierCounts[finish.tier] ?? 0) + 1;
    }
  }

  return {
    totalCopies: cards.length,
    uniqueCards: uniqueCardSet.size,
    totalCatalogCards: ALL_COLLECTIBLE_CARDS.length,
    uniqueFinishes: uniqueFinishSet.size,
    totalFinishes: FINISHES.length,
    xenobladeCount: xenobladeSet.size,
    estimatedValue,
    tierCounts,
  };
}

export function getAchievementProgress(state: CollectorState, metric: string): number {
  const stats = computeCollectionStats(state.cards);
  switch (metric) {
    case 'packsOpened':
      return state.packsOpened;
    case 'uniqueCards':
      return stats.uniqueCards;
    case 'uniqueFinishes':
      return stats.uniqueFinishes;
    case 'xenobladeCount':
      return stats.xenobladeCount;
    case 'albumFilled':
      return Object.values(state.albumSlots).filter(Boolean).length;
    case 'showcaseCount':
      return state.showcaseSlots.length;
    case 'duplicatesSold':
      return state.duplicatesSold;
    case 'tradesCompleted':
      return state.tradesCompleted;
    default:
      return 0;
  }
}

export function evaluateNewAchievements(state: CollectorState): string[] {
  const unlocked = new Set(state.unlockedAchievements);
  const newlyUnlocked: string[] = [];

  for (const ach of ACHIEVEMENTS) {
    if (unlocked.has(ach.id)) continue;
    const progress = getAchievementProgress(state, ach.metric);
    if (progress >= ach.target) {
      newlyUnlocked.push(ach.id);
    }
  }

  return newlyUnlocked;
}

export function getDailyRewardStatus(lastDailyClaim: string, currentStreak: number, todayKey = getLocalDateKey()) {
  if (!lastDailyClaim) {
    return {
      canClaim: true,
      nextStreak: 1,
      reward: DAILY_REWARDS[0],
    };
  }
  if (lastDailyClaim === todayKey) {
    const activeIdx = Math.max(0, Math.min(6, (currentStreak - 1) % 7));
    return {
      canClaim: false,
      nextStreak: currentStreak,
      reward: DAILY_REWARDS[activeIdx],
    };
  }

  const lastDate = new Date(`${lastDailyClaim}T00:00:00`);
  const todayDate = new Date(`${todayKey}T00:00:00`);
  const diffDays = Math.round((todayDate.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
  const nextStreak = diffDays === 1 ? currentStreak + 1 : 1;
  const reward = DAILY_REWARDS[(nextStreak - 1) % 7];

  return {
    canClaim: true,
    nextStreak,
    reward,
  };
}

export function generateTradeCode(rng: () => number = Math.random): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(rng() * chars.length)];
  }
  return code;
}

export function createInitialCollectorState(): CollectorState {
  // Give a clean starter welcome pack/balance + 2 starter cards so Album/Showcase/Market/Trade are immediately explorable
  const starter1 = createCardInstance('gen-monolito', 'matte', () => 0.11);
  starter1.serial = 42;
  const starter2 = createCardInstance('gen-tapiz', 'linen', () => 0.22);
  starter2.serial = 108;
  const starter3 = createCardInstance('xb-pyra', 'holo', () => 0.33);
  starter3.serial = 7;

  return {
    coins: 650,
    packsOpened: 0,
    tradesCompleted: 0,
    duplicatesSold: 0,
    dailyStreak: 0,
    lastDailyClaim: '',
    cards: [starter1, starter2, starter3],
    albumSlots: {},
    showcaseSlots: [`${starter3.instanceId}:onetouch`],
    unlockedAchievements: [],
    claimedAchievements: [],
    claimedBookRewards: [],
    inspectedWildcard: false,
  };
}
