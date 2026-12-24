import { CARD_MAP } from '../data/catalog';
import { ALL_FINISHES, FINISH_MAP } from '../data/finishes';
import type { FinishId, FinishSpec, OwnedCardInstance, RarityTier } from '../types/cards';

export type CollectionSeriesFilterId =
  | 'Xenoblade'
  | 'DDLC'
  | 'Ace Attorney'
  | 'Honkai: Star Rail'
  | 'Ado'
  | 'Umamusume'
  | 'BioShock'
  | 'Warframe'
  | 'Fate: UBW'
  | "Hell's Paradise"
  | 'VTubers'
  | 'Pokémon'
  | 'Balatro'
  | 'Matemáticas'
  | 'Prodigioso'
  | 'Especial';

export const COLLECTION_SERIES_OPTIONS: Array<{
  id: CollectionSeriesFilterId;
  label: string;
  iconSeriesId: string;
}> = [
  { id: 'Xenoblade', label: 'Xenoblade', iconSeriesId: 'xenoblade-2' },
  { id: 'DDLC', label: 'DDLC', iconSeriesId: 'ddlc' },
  { id: 'Ace Attorney', label: 'Ace Attorney', iconSeriesId: 'ace-attorney' },
  { id: 'Honkai: Star Rail', label: 'Honkai: Star Rail', iconSeriesId: 'honkai-star-rail' },
  { id: 'Ado', label: 'Ado', iconSeriesId: 'ado' },
  { id: 'Umamusume', label: 'Umamusume', iconSeriesId: 'umamusume' },
  { id: 'BioShock', label: 'BioShock', iconSeriesId: 'bioshock' },
  { id: 'Warframe', label: 'Warframe', iconSeriesId: 'warframe' },
  { id: 'Fate: UBW', label: 'Fate: UBW', iconSeriesId: 'fate-ubw' },
  { id: "Hell's Paradise", label: "Hell's Paradise", iconSeriesId: 'jigokuraku' },
  { id: 'VTubers', label: 'VTubers', iconSeriesId: 'vtubers' },
  { id: 'Pokémon', label: 'Pokémon', iconSeriesId: 'pokemon' },
  { id: 'Balatro', label: 'Balatro', iconSeriesId: 'balatro' },
  { id: 'Matemáticas', label: 'Matemáticas', iconSeriesId: 'matematicas' },
  { id: 'Prodigioso', label: 'Prodigioso', iconSeriesId: 'prodigioso' },
  { id: 'Especial', label: 'Especial', iconSeriesId: 'especial' },
];

export const COLLECTION_RARITY_ORDER: RarityTier[] = [
  'Mítica',
  'Ultra Rara',
  'Rara',
  'Especial',
  'Estándar',
];

export function isEventFinish(finishId: FinishId): boolean {
  const spec = FINISH_MAP[finishId];
  return Boolean(spec?.limitedEvent || spec?.isSecret);
}

/**
 * Comparator placing Lenticular ALWAYS first, followed by higher finish order descending.
 */
export function compareFinishesLenticularFirst(a: FinishId, b: FinishId): number {
  const aIsLent = a === 'lenticular';
  const bIsLent = b === 'lenticular';
  if (aIsLent !== bIsLent) return aIsLent ? -1 : 1;
  const orderA = FINISH_MAP[a]?.order ?? 0;
  const orderB = FINISH_MAP[b]?.order ?? 0;
  if (orderA !== orderB) return orderB - orderA;
  return a.localeCompare(b);
}

export type CollectionSortMode = 'recent' | 'series' | 'rarity';

export function sortCollectionCards(
  cards: OwnedCardInstance[],
  mode: CollectionSortMode = 'recent'
): OwnedCardInstance[] {
  return [...cards].sort((a, b) => {
    if (mode === 'recent') {
      const timeA = Date.parse(a.pulledAt || '') || 0;
      const timeB = Date.parse(b.pulledAt || '') || 0;
      if (timeA !== timeB) return timeB - timeA;
      return compareFinishesLenticularFirst(a.finishId, b.finishId);
    }

    if (mode === 'series') {
      const defA = CARD_MAP[a.cardId];
      const defB = CARD_MAP[b.cardId];
      const seriesA = defA?.series ?? 'ZZZ';
      const seriesB = defB?.series ?? 'ZZZ';
      const seriesCmp = seriesA.localeCompare(seriesB, 'es');
      if (seriesCmp !== 0) return seriesCmp;
      const setCmp = (defA?.setNumber ?? '').localeCompare(defB?.setNumber ?? '', 'es', {
        numeric: true,
      });
      if (setCmp !== 0) return setCmp;
      return compareFinishesLenticularFirst(a.finishId, b.finishId);
    }

    // 'rarity': Lenticular ALWAYS first, then higher finish order descending
    return compareFinishesLenticularFirst(a.finishId, b.finishId);
  });
}

export function sortCollectionCardsLenticularFirst(cards: OwnedCardInstance[]): OwnedCardInstance[] {
  return sortCollectionCards(cards, 'rarity');
}

export function getSortedFinishOptions(hideEventFinishes: boolean): FinishSpec[] {
  return ALL_FINISHES.filter((f) => !hideEventFinishes || !isEventFinish(f.id)).sort((a, b) =>
    compareFinishesLenticularFirst(a.id, b.id)
  );
}

export interface CollectionMultiFilterState {
  seriesIds: CollectionSeriesFilterId[];
  rarities: RarityTier[];
  finishIds: FinishId[];
  hideEventFinishes: boolean;
}

export function matchesCollectionMultiFilters(
  card: OwnedCardInstance,
  filters: CollectionMultiFilterState
): boolean {
  if (filters.hideEventFinishes && isEventFinish(card.finishId)) {
    return false;
  }

  const def = CARD_MAP[card.cardId];
  const fin = FINISH_MAP[card.finishId];

  if (filters.seriesIds.length > 0) {
    const matchesAnySeries = filters.seriesIds.some((seriesId) => {
      if (seriesId === 'Prodigioso') return Boolean(def?.isProdigious);
      return def?.series === seriesId;
    });
    if (!matchesAnySeries) return false;
  }

  if (filters.rarities.length > 0) {
    const tier = fin?.tier;
    if (!tier || !filters.rarities.includes(tier)) return false;
  }

  if (filters.finishIds.length > 0) {
    if (!filters.finishIds.includes(card.finishId)) return false;
  }

  return true;
}

export function computeCollectionFilterCounts(
  cards: OwnedCardInstance[],
  hideEventFinishes: boolean
): {
  bySeries: Record<string, number>;
  byRarity: Record<string, number>;
  byFinish: Record<string, number>;
} {
  const bySeries: Record<string, number> = {};
  const byRarity: Record<string, number> = {};
  const byFinish: Record<string, number> = {};

  for (const card of cards) {
    if (hideEventFinishes && isEventFinish(card.finishId)) continue;
    const def = CARD_MAP[card.cardId];
    const fin = FINISH_MAP[card.finishId];
    if (def) {
      bySeries[def.series] = (bySeries[def.series] ?? 0) + 1;
      if (def.isProdigious) {
        bySeries['Prodigioso'] = (bySeries['Prodigioso'] ?? 0) + 1;
      }
    }
    if (fin) {
      byRarity[fin.tier] = (byRarity[fin.tier] ?? 0) + 1;
    }
    byFinish[card.finishId] = (byFinish[card.finishId] ?? 0) + 1;
  }

  return { bySeries, byRarity, byFinish };
}
