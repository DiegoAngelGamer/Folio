import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { BookSeriesSpec, CardDefinition, FinishId, OwnedCardInstance } from '../types/cards';

export type BookSlotStatus = 'missing' | 'ready' | 'placed';

export interface BookSlotView {
  card: CardDefinition;
  status: BookSlotStatus;
  isMaxRarity: boolean;
  isOptimalPlaced: boolean;
  displayLabel: string;
  placedInstance: OwnedCardInstance | null;
  availableCopies: OwnedCardInstance[];
}

export interface BookSeriesSummary {
  total: number;
  placed: number;
  ready: number;
  ownedUnique: number;
  optimal: number;
  optimalReplace: number;
}

export function isMaxRarityCard(card: CardDefinition): boolean {
  if (card.isSecret) return true;
  const finish = FINISH_MAP[card.defaultFinishId];
  return finish?.tier === 'Mítica';
}

export function isOptimalFinishForCard(
  finishId: FinishId,
  card: Pick<CardDefinition, 'defaultFinishId'>
): boolean {
  return finishId === card.defaultFinishId || finishId === 'lenticular';
}

export function hasOptimalReplacementAvailable(slot: BookSlotView): boolean {
  return (
    slot.status === 'placed' &&
    !slot.isOptimalPlaced &&
    slot.availableCopies.some((copy) => isOptimalFinishForCard(copy.finishId, slot.card))
  );
}

/**
 * Normalizes both legacy numeric slot keys ("0".."44" -> instanceId) and
 * catalog-keyed book slots (cardId -> instanceId) into clean cardId -> instanceId mappings.
 */
export function migrateAlbumSlots(
  rawSlots: Record<string, string> | undefined | null,
  cards: OwnedCardInstance[]
): Record<string, string> {
  if (!rawSlots || typeof rawSlots !== 'object') return {};
  const byInstanceId = new Map<string, OwnedCardInstance>();
  cards.forEach((c) => byInstanceId.set(c.instanceId, c));

  const next: Record<string, string> = {};
  for (const [key, instanceId] of Object.entries(rawSlots)) {
    if (!instanceId) continue;
    const owned = byInstanceId.get(instanceId);
    if (!owned) continue;
    if (CARD_MAP[key]) {
      if (owned.cardId === key) {
        next[key] = owned.instanceId;
      }
    } else if (/^\d+$/.test(key)) {
      if (!next[owned.cardId]) {
        next[owned.cardId] = owned.instanceId;
      }
    }
  }
  return next;
}

const cardsByCardIdCache = new WeakMap<
  OwnedCardInstance[],
  Map<string, OwnedCardInstance[]>
>();

function getIndexedCardsByCardId(
  cards: OwnedCardInstance[]
): Map<string, OwnedCardInstance[]> {
  const cached = cardsByCardIdCache.get(cards);
  if (cached) return cached;

  const map = new Map<string, OwnedCardInstance[]>();
  for (let i = 0; i < cards.length; i++) {
    const c = cards[i];
    let bucket = map.get(c.cardId);
    if (!bucket) {
      bucket = [c];
      map.set(c.cardId, bucket);
    } else {
      bucket.push(c);
    }
  }
  for (const bucket of map.values()) {
    if (bucket.length > 1) {
      bucket.sort((a, b) => FINISH_MAP[b.finishId].order - FINISH_MAP[a.finishId].order);
    }
  }
  cardsByCardIdCache.set(cards, map);
  return map;
}

function getOwnedCopiesForCard(
  cardId: string,
  cards: OwnedCardInstance[]
): OwnedCardInstance[] {
  return getIndexedCardsByCardId(cards).get(cardId) ?? [];
}

export function getBookSlotView(
  card: CardDefinition,
  cards: OwnedCardInstance[],
  albumSlots: Record<string, string>
): BookSlotView {
  const maxRarity = isMaxRarityCard(card);
  const copies = getOwnedCopiesForCard(card.id, cards);
  const placedId = albumSlots[card.id];
  const placedInstance = placedId
    ? copies.find((c) => c.instanceId === placedId) ?? null
    : null;

  if (placedInstance) {
    return {
      card,
      status: 'placed',
      isMaxRarity: maxRarity,
      isOptimalPlaced: isOptimalFinishForCard(placedInstance.finishId, card),
      displayLabel: card.title,
      placedInstance,
      availableCopies: copies,
    };
  }

  if (copies.length > 0) {
    return {
      card,
      status: 'ready',
      isMaxRarity: maxRarity,
      isOptimalPlaced: false,
      displayLabel: maxRarity ? '???' : card.title,
      placedInstance: null,
      availableCopies: copies,
    };
  }

  return {
    card,
    status: 'missing',
    isMaxRarity: maxRarity,
    isOptimalPlaced: false,
    displayLabel: maxRarity ? '???' : card.title,
    placedInstance: null,
    availableCopies: [],
  };
}

export function isCategoryAllOptimal(slotViews: BookSlotView[]): boolean {
  return slotViews.length > 0 && slotViews.every((slot) => slot.isOptimalPlaced);
}

export function getAlbumOptimalSummary(
  seriesList: BookSeriesSpec[],
  cards: OwnedCardInstance[],
  albumSlots: Record<string, string>
): { optimalCardCount: number; optimalCategoryCount: number } {
  let optimalCardCount = 0;
  let optimalCategoryCount = 0;

  for (const series of seriesList) {
    for (const cat of series.categories) {
      const slotViews: BookSlotView[] = [];
      for (const cardId of cat.cardIds) {
        const def = CARD_MAP[cardId];
        if (!def || def.isProdigious) continue;
        const view = getBookSlotView(def, cards, albumSlots);
        slotViews.push(view);
        if (view.isOptimalPlaced) {
          optimalCardCount += 1;
        }
      }
      if (isCategoryAllOptimal(slotViews)) {
        optimalCategoryCount += 1;
      }
    }
  }

  return { optimalCardCount, optimalCategoryCount };
}

export interface BookSeriesProgress {
  seriesId: string;
  title: string;
  placed: number;
  total: number;
  complete: boolean;
}

/**
 * Computes per-series completion progress in the Book (matching `evaluateBookCompletionRewards`:
 * prodigious cards are excluded from base series completion).
 */
export function getBookSeriesProgressMap(
  seriesList: BookSeriesSpec[],
  cards: OwnedCardInstance[],
  albumSlots: Record<string, string>
): Record<string, BookSeriesProgress> {
  const map: Record<string, BookSeriesProgress> = {};
  for (const series of seriesList) {
    let total = 0;
    let placed = 0;
    for (const cat of series.categories) {
      for (const cardId of cat.cardIds) {
        const def = CARD_MAP[cardId];
        if (!def || def.isProdigious) continue;
        total += 1;
        if (getBookSlotView(def, cards, albumSlots).status === 'placed') {
          placed += 1;
        }
      }
    }
    map[series.id] = {
      seriesId: series.id,
      title: series.title,
      placed,
      total,
      complete: total > 0 && placed === total,
    };
  }
  return map;
}

export function getCompletedBookSeriesIds(
  seriesList: BookSeriesSpec[],
  cards: OwnedCardInstance[],
  albumSlots: Record<string, string>
): Set<string> {
  const progress = getBookSeriesProgressMap(seriesList, cards, albumSlots);
  const done = new Set<string>();
  for (const entry of Object.values(progress)) {
    if (entry.complete) {
      done.add(entry.seriesId);
    }
  }
  return done;
}

/**
 * Returns the set of catalog cardIds placed optimally in the collection Book
 * (i.e. slotted in `albumSlots` with their signature finish or `lenticular`).
 */
export function getOptimalBookCardIds(
  cards: OwnedCardInstance[],
  albumSlots: Record<string, string>
): Set<string> {
  const optimalIds = new Set<string>();
  if (!albumSlots || typeof albumSlots !== 'object') return optimalIds;
  for (const cardId of Object.keys(albumSlots)) {
    const def = CARD_MAP[cardId];
    if (!def) continue;
    if (getBookSlotView(def, cards, albumSlots).isOptimalPlaced) {
      optimalIds.add(cardId);
    }
  }
  return optimalIds;
}

export function getProdigiousBookSlots(
  prodigiousCards: CardDefinition[],
  cards: OwnedCardInstance[],
  albumSlots: Record<string, string>
): BookSlotView[] {
  return prodigiousCards.map((def) => getBookSlotView(def, cards, albumSlots));
}

export function getBookSeriesSummary(
  series: BookSeriesSpec,
  cards: OwnedCardInstance[],
  albumSlots: Record<string, string>
): BookSeriesSummary {
  let total = 0;
  let placed = 0;
  let ready = 0;
  let ownedUnique = 0;
  let optimal = 0;
  let optimalReplace = 0;

  for (const cat of series.categories) {
    for (const cardId of cat.cardIds) {
      const def = CARD_MAP[cardId];
      if (!def) continue;
      total += 1;
      const view = getBookSlotView(def, cards, albumSlots);
      if (view.status === 'placed') {
        placed += 1;
        ownedUnique += 1;
        if (view.isOptimalPlaced) {
          optimal += 1;
        } else if (hasOptimalReplacementAvailable(view)) {
          optimalReplace += 1;
        }
      } else if (view.status === 'ready') {
        ready += 1;
        ownedUnique += 1;
      }
    }
  }

  return { total, placed, ready, ownedUnique, optimal, optimalReplace };
}

export const BOOK_CATEGORY_REWARDS: Record<string, number> = {
  'xb2-aegis': 250,
  'xb2-rex-party': 300,
  'xb2-torna': 200,
  'xb2-poppi': 280,
  'xc3-ouroboros': 350,
  'xc3-aionios': 220,
  'xc3-redeemed': 220,
  'ddlc-club': 300,
  'ddlc-special': 360,
  'ddlc-sx4cide': 420,
  'aa-agency': 320,
  'aa-prosecutors': 380,
  'aa-chronicles': 420,
  'hsr-astral-stellaron': 320,
  'hsr-penacony': 360,
  'hsr-amphoreus': 360,
  'hsr-aven-art': 420,
  'hsr-azuriel-art': 380,
  'ado-escenario': 300,
  'ado-retratos': 320,
  'ado-visiones': 420,
  'ado-kyougen': 520,
  'ado-uta-onepiece': 420,
  'ado-zanmu': 560,
  'ado-singles': 620,
  'ado-utattemita': 520,
  'ado-covers-especiales': 480,
  'uma-spica': 360,
  'uma-estrellas': 360,
  'uma-leyendas': 450,
  'uma-rivales': 380,
  'uma-corona': 450,
  'uma-favoritas': 360,
  'bs1-rapture': 360,
  'bs1-abismo': 440,
  'wf-fundacionales': 360,
  'wf-arsenal-orokin': 400,
  'wf-vanguardia-prime': 440,
  'pk-costumed-pikachu': 460,
  'pk-featured': 440,
  'pk-legends': 480,
  'pk-eeveelutions': 420,
  'pk-151-classics': 400,
  'pk-modern-aces': 420,
  'pk-kanto-everyday': 420,
  'pk-retro-classics': 400,
  'pk-johto-hoenn': 420,
  'pk-trainer-gallery': 390,
  'pk-modern-neighbors': 400,
  'ab-tactile': 320,
  'ab-refraction': 400,
  'ab-mythic': 550,
  'esp-secret': 250,
  'bal-common-1': 520,
  'bal-common-2': 520,
  'bal-uncommon-1': 580,
  'bal-uncommon-2': 580,
  'bal-rare': 720,
  'bal-legendary': 950,
  'math-algebra-logica': 380,
  'math-calculo-compleja': 380,
  'math-edo-vectorial': 360,
  'math-geometria-topologia': 380,
  'math-universales': 600,
  'vt-neuroverso': 380,
  'vt-iconos': 340,
  'vt-hololive-jp': 420,
  'vt-hololive-myth': 400,
  'ubw-masters': 380,
  'ubw-servants': 420,
  'ubw-np': 460,
  'jigo-convicts': 400,
  'jigo-yamada-asaemon': 460,
  'jigo-tensen': 460,
};

export const BOOK_SERIES_REWARDS: Record<string, number> = {
  'xenoblade-2': 800,
  'xenoblade-3': 900,
  ddlc: 1000,
  'ace-attorney': 1100,
  'honkai-star-rail': 1050,
  ado: 2600,
  umamusume: 1500,
  bioshock: 1050,
  warframe: 1250,
  matematicas: 1400,
  pokemon: 2400,
  balatro: 3600,
  'archivo-base': 1200,
  especial: 500,
  vtubers: 1200,
  'fate-ubw': 1250,
  jigokuraku: 1400,
};

export function getCategoryRewardKey(categoryId: string): string {
  return `cat:${categoryId}`;
}

export function getSeriesRewardKey(seriesId: string): string {
  return `series:${seriesId}`;
}

export interface BookRewardEvaluation {
  newlyClaimedKeys: string[];
  totalCoins: number;
  completedCategoryTitles: string[];
  completedSeriesTitles: string[];
}

export function evaluateBookCompletionRewards(
  seriesList: BookSeriesSpec[],
  cards: OwnedCardInstance[],
  albumSlots: Record<string, string>,
  claimedBookRewards: string[]
): BookRewardEvaluation {
  const claimedSet = new Set(claimedBookRewards);
  const newlyClaimedKeys: string[] = [];
  const completedCategoryTitles: string[] = [];
  const completedSeriesTitles: string[] = [];
  let totalCoins = 0;

  for (const series of seriesList) {
    let seriesTotal = 0;
    let seriesPlaced = 0;

    for (const cat of series.categories) {
      let catTotal = 0;
      let catPlaced = 0;

      for (const cardId of cat.cardIds) {
        const def = CARD_MAP[cardId];
        if (!def || def.isProdigious) continue;
        catTotal += 1;
        seriesTotal += 1;
        const view = getBookSlotView(def, cards, albumSlots);
        if (view.status === 'placed') {
          catPlaced += 1;
          seriesPlaced += 1;
        }
      }

      if (catTotal > 0 && catPlaced === catTotal) {
        const key = getCategoryRewardKey(cat.id);
        if (!claimedSet.has(key)) {
          claimedSet.add(key);
          newlyClaimedKeys.push(key);
          completedCategoryTitles.push(cat.title);
          totalCoins += BOOK_CATEGORY_REWARDS[cat.id] ?? 200;
        }
      }
    }

    if (seriesTotal > 0 && seriesPlaced === seriesTotal) {
      const key = getSeriesRewardKey(series.id);
      if (!claimedSet.has(key)) {
        claimedSet.add(key);
        newlyClaimedKeys.push(key);
        completedSeriesTitles.push(series.title);
        totalCoins += BOOK_SERIES_REWARDS[series.id] ?? 600;
      }
    }
  }

  return {
    newlyClaimedKeys,
    totalCoins,
    completedCategoryTitles,
    completedSeriesTitles,
  };
}
