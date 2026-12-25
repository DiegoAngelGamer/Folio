import {
  ACE_ATTORNEY_CARDS,
  ACHIEVEMENTS,
  ADO_CARDS,
  ALL_COLLECTIBLE_CARDS,
  BALATRO_CARDS,
  BALATRO_LEGENDARY_IDS,
  BALATRO_RARITY_BY_ID,
  BIOSHOCK_CARDS,
  BOOK_SERIES,
  CARD_MAP,
  DAILY_REWARDS,
  DDLC_CARDS,
  FATE_UBW_CARDS,
  GENERIC_CARDS,
  HSR_CARDS,
  JIGOKURAKU_CARDS,
  MATEMATICAS_BASE_CARDS,
  MATEMATICAS_SCIENTIST_CARDS,
  MATEMATICAS_UNIVERSAL_IDS,
  POKEMON_CARDS,
  POKEMON_PIKACHU_COSTUME_IDS,
  PRODIGIOUS_CARDS,
  UMAMUSUME_CARDS,
  VTUBERS_CARDS,
  WARFRAME_CARDS,
  XENOBLADE3_CARDS,
  XENOBLADE_CARDS,
} from '../data/catalog';
import { getAlbumOptimalSummary } from './bookLogic';
import { ALL_PACKS, FINISHES, FINISH_MAP, PACKS, SECRET_FINISHES } from '../data/finishes';
import type {
  CardDefinition,
  CollectorState,
  FinishId,
  OwnedCardInstance,
  PackJimboDrop,
  PackRollOutcome,
  PackStackItem,
  PackTokenDrop,
  PackTypeId,
} from '../types/cards';
import { JIMBO_FALLBACK_SPRITE_URL, JIMBO_SPRITE_URL } from './jimboLogic';
import { createEmptyDaglatroStats } from './daglatroEngine';

export const SECRET_DDLC_CARD_ID = 'esp-tung-sahur';
export const CHRISTMAS_2026_GIFT_CARD_ID = 'esp-miku-teto-navidad';
export const PIRATE_TOKEN_IMAGE_URL = '/assets/aistudio/image_a3919c6e.png';
export const CHRISTMAS_TOKEN_IMAGE_URL = '/assets/aistudio/image_b027d39d.png';
export const GOLDEN_EVENT_DURATION_MS = 180_000;
export const SANTA_EVENT_DURATION_MS = 180_000;
export const CHRISTMAS_TOKEN_BASE_CHANCE = 0.002;
export const CHRISTMAS_TOKEN_BOOST_MULTIPLIER = 3;
export const PIRATE_TOKEN_BASE_CHANCE = 0.006;
export const GOLDEN_EVENT_EXTENSION_MS = 30_000;
export const GOLDEN_EVENT_MAX_EXTENSIONS = 3;
export const GOLDEN_EVENT_PACK_COST = 100;
export const SANTA_EVENT_PACK_COST = 100;
export const GOLDEN_EVENT_TOKEN_INTERVAL = 5;

export interface GoldenEventExtensionResult {
  extended: boolean;
  addedMs: number;
  nextEndsAt: number;
  nextExtensionsUsed: number;
  capReached: boolean;
}

export function computeGoldenEventTokenExtension(params: {
  endsAt: number | null;
  extensionsUsed: number;
  nowMs?: number;
}): GoldenEventExtensionResult {
  const nowMs =
    typeof params.nowMs === 'number' && Number.isFinite(params.nowMs)
      ? params.nowMs
      : Date.now();
  const endsAt =
    typeof params.endsAt === 'number' && Number.isFinite(params.endsAt)
      ? Math.floor(params.endsAt)
      : null;
  const used =
    typeof params.extensionsUsed === 'number' && Number.isFinite(params.extensionsUsed)
      ? Math.max(0, Math.min(GOLDEN_EVENT_MAX_EXTENSIONS, Math.floor(params.extensionsUsed)))
      : 0;

  if (endsAt === null || endsAt <= nowMs) {
    return {
      extended: false,
      addedMs: 0,
      nextEndsAt: endsAt ?? 0,
      nextExtensionsUsed: used,
      capReached: false,
    };
  }

  if (used >= GOLDEN_EVENT_MAX_EXTENSIONS) {
    return {
      extended: false,
      addedMs: 0,
      nextEndsAt: endsAt,
      nextExtensionsUsed: GOLDEN_EVENT_MAX_EXTENSIONS,
      capReached: true,
    };
  }

  return {
    extended: true,
    addedMs: GOLDEN_EVENT_EXTENSION_MS,
    nextEndsAt: endsAt + GOLDEN_EVENT_EXTENSION_MS,
    nextExtensionsUsed: used + 1,
    capReached: false,
  };
}

export function getNextGoldenEventTokenTarget(
  tokensFound: number,
  options: {
    savedNextTokens?: number | null;
    hasGoldenFinishCard?: boolean;
  } = {}
): number {
  const tokens =
    typeof tokensFound === 'number' && Number.isFinite(tokensFound)
      ? Math.max(0, Math.floor(tokensFound))
      : 0;
  if (
    typeof options.savedNextTokens === 'number' &&
    Number.isFinite(options.savedNextTokens) &&
    options.savedNextTokens >= GOLDEN_EVENT_TOKEN_INTERVAL &&
    options.savedNextTokens > tokens
  ) {
    return Math.floor(options.savedNextTokens);
  }
  if (tokens >= GOLDEN_EVENT_TOKEN_INTERVAL && !options.hasGoldenFinishCard) {
    return tokens + 1;
  }
  return Math.max(
    GOLDEN_EVENT_TOKEN_INTERVAL,
    (Math.floor(tokens / GOLDEN_EVENT_TOKEN_INTERVAL) + 1) * GOLDEN_EVENT_TOKEN_INTERVAL
  );
}

export function shouldTriggerGoldenEvent(
  previousTokensFound: number,
  increment = 1,
  nextTargetTokens?: number | null
): boolean {
  const prev =
    typeof previousTokensFound === 'number' && Number.isFinite(previousTokensFound)
      ? Math.max(0, Math.floor(previousTokensFound))
      : 0;
  const inc =
    typeof increment === 'number' && Number.isFinite(increment)
      ? Math.max(0, Math.floor(increment))
      : 0;
  if (inc <= 0) return false;
  const next = prev + inc;
  if (
    typeof nextTargetTokens === 'number' &&
    Number.isFinite(nextTargetTokens) &&
    nextTargetTokens >= GOLDEN_EVENT_TOKEN_INTERVAL
  ) {
    const target = Math.floor(nextTargetTokens);
    return prev < target && next >= target;
  }
  return (
    next >= GOLDEN_EVENT_TOKEN_INTERVAL &&
    Math.floor(next / GOLDEN_EVENT_TOKEN_INTERVAL) > Math.floor(prev / GOLDEN_EVENT_TOKEN_INTERVAL)
  );
}

export function recordPirateTokenFound(state: CollectorState, increment = 1): CollectorState {
  const prevTokens =
    typeof state.tokensFound === 'number' && Number.isFinite(state.tokensFound)
      ? Math.max(0, Math.floor(state.tokensFound))
      : 0;
  const inc =
    typeof increment === 'number' && Number.isFinite(increment)
      ? Math.max(0, Math.floor(increment))
      : 0;
  if (inc <= 0) return state;

  const currentTarget = getNextGoldenEventTokenTarget(prevTokens, {
    savedNextTokens: state.goldenEventNextTokens,
    hasGoldenFinishCard: state.cards.some((c) => c.finishId === 'oro-macizo'),
  });
  const nextTokens = prevTokens + inc;
  const triggered = shouldTriggerGoldenEvent(prevTokens, inc, currentTarget);
  const nextTarget = triggered ? nextTokens + GOLDEN_EVENT_TOKEN_INTERVAL : currentTarget;

  return {
    ...state,
    tokensFound: nextTokens,
    goldenEventNextTokens: nextTarget,
  };
}

export function formatGoldenCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const POKEMON_PACK_UNLOCK_OTHER_COUNT = 5;
export const BALATRO_PACK_UNLOCK_OTHER_COUNT = 20;
export const DAGLATRO_UNLOCK_BALATRO_PACK_COUNT = 1;
export const JIMBO_PACK_START_COUNT = 15;
export const JIMBO_PACK_GUARANTEED_COUNT = 20;
export const JIMBO_VETERAN_START_DELTA = 5;
export const JIMBO_VETERAN_GUARANTEED_DELTA = 10;
export const PRODIGIOUS_SOURCE_CARD_IDS = new Set<string>(
  PRODIGIOUS_CARDS.flatMap((c) => {
    const list: string[] = [];
    if (c.prodigiousSourceCardId) list.push(c.prodigiousSourceCardId);
    if (c.prodigiousSourceCardIds) list.push(...c.prodigiousSourceCardIds);
    return list;
  })
);

export function isBalatroContentUnlocked(
  state: Pick<CollectorState, 'balatroUnlocked' | 'unlockedAchievements' | 'cards'>
): boolean {
  return Boolean(
    state.balatroUnlocked ||
      state.unlockedAchievements?.includes('ach-balatro-jimbo') ||
      state.cards?.some((c) => CARD_MAP[c.cardId]?.series === 'Balatro')
  );
}

export function getBalatroPacksOpenedCount(
  state: Pick<CollectorState, 'packsOpenedByType'>
): number {
  const raw = state.packsOpenedByType?.balatro;
  return typeof raw === 'number' && Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
}

export function isDaglatroUnlocked(
  state: Pick<CollectorState, 'balatroUnlocked' | 'unlockedAchievements' | 'cards' | 'packsOpenedByType'>
): boolean {
  return (
    isBalatroContentUnlocked(state) &&
    getBalatroPacksOpenedCount(state) >= DAGLATRO_UNLOCK_BALATRO_PACK_COUNT
  );
}

export function getUnlockedBalatroJokerIds(
  state: Pick<CollectorState, 'cards' | 'unlockedBalatroJokerIds'>
): string[] {
  const unlocked = new Set<string>();
  for (const id of state.unlockedBalatroJokerIds ?? []) {
    if (CARD_MAP[id]?.series === 'Balatro') {
      unlocked.add(id);
    }
  }
  for (const owned of state.cards ?? []) {
    if (CARD_MAP[owned.cardId]?.series === 'Balatro') {
      unlocked.add(owned.cardId);
    }
  }
  return Array.from(unlocked).sort();
}

export function getUnlockedUmamusumeCardIds(
  state: Pick<CollectorState, 'cards'>
): string[] {
  const unlocked = new Set<string>();
  for (const owned of state.cards ?? []) {
    if (CARD_MAP[owned.cardId]?.series === 'Umamusume') {
      unlocked.add(owned.cardId);
    }
  }
  return Array.from(unlocked).sort();
}

export function getUnlockedWarframeCardIds(
  state: Pick<CollectorState, 'cards'>
): string[] {
  const unlocked = new Set<string>();
  for (const owned of state.cards ?? []) {
    if (CARD_MAP[owned.cardId]?.series === 'Warframe') {
      unlocked.add(owned.cardId);
    }
  }
  return Array.from(unlocked).sort();
}

export function getUnlockedHonkaiCardIds(
  state: Pick<CollectorState, 'cards'>
): string[] {
  const unlocked = new Set<string>();
  for (const owned of state.cards ?? []) {
    const def = CARD_MAP[owned.cardId];
    if (
      def?.series === 'Honkai: Star Rail' ||
      owned.cardId === 'prod-hsr-firefly' ||
      owned.cardId === 'prod-hsr-silver-wolf'
    ) {
      unlocked.add(owned.cardId);
    }
  }
  return Array.from(unlocked).sort();
}

export function getUnlockedFateUbwCardIds(
  state: Pick<CollectorState, 'cards'>
): string[] {
  const unlocked = new Set<string>();
  for (const owned of state.cards ?? []) {
    const def = CARD_MAP[owned.cardId];
    if (def?.bookSeries === 'fate-ubw') {
      unlocked.add(owned.cardId);
    }
  }
  return Array.from(unlocked).sort();
}

export interface PackUnlockStatus {
  unlocked: boolean;
  requiredOtherPacks: number;
  currentOtherPacks: number;
  remainingOtherPacks: number;
  missingPrerequisitePacks?: ('pokemon' | 'balatro')[];
}

export function getOtherPacksOpenedCount(
  state: Pick<CollectorState, 'packsOpened' | 'packsOpenedByType'>,
  targetPackId: PackTypeId
): number {
  const byType = state.packsOpenedByType;
  if (!byType || typeof byType !== 'object') {
    return Math.max(0, state.packsOpened ?? 0);
  }
  let recordedTotal = 0;
  let otherFromMap = 0;
  for (const [packId, rawCount] of Object.entries(byType)) {
    const count = typeof rawCount === 'number' && Number.isFinite(rawCount) && rawCount > 0 ? rawCount : 0;
    recordedTotal += count;
    if (packId !== targetPackId) {
      otherFromMap += count;
    }
  }
  const legacyRemainder = Math.max(0, (state.packsOpened ?? 0) - recordedTotal);
  return otherFromMap + legacyRemainder;
}

export function getJimboPackSpawnChance(
  state: Pick<CollectorState, 'packsOpened' | 'balatroUnlocked' | 'jimboBaselinePacks'>,
  packType: PackTypeId
): number {
  if (state.balatroUnlocked || packType === 'balatro') return 0;

  if (typeof state.jimboBaselinePacks === 'number' && Number.isFinite(state.jimboBaselinePacks)) {
    const delta = Math.max(0, (state.packsOpened ?? 0) - state.jimboBaselinePacks);
    if (delta < JIMBO_VETERAN_START_DELTA) return 0;
    const t = Math.min(
      1,
      (delta - JIMBO_VETERAN_START_DELTA) /
        Math.max(1, JIMBO_VETERAN_GUARANTEED_DELTA - JIMBO_VETERAN_START_DELTA)
    );
    return 0.22 + t * 0.72;
  }

  const opened = Math.max(0, state.packsOpened ?? 0);
  if (opened < JIMBO_PACK_START_COUNT) return 0;
  const t = Math.min(
    1,
    (opened - JIMBO_PACK_START_COUNT) /
      Math.max(1, JIMBO_PACK_GUARANTEED_COUNT - JIMBO_PACK_START_COUNT)
  );
  return 0.22 + t * 0.72;
}

export function getPackUnlockStatus(
  state: Pick<CollectorState, 'packsOpened' | 'packsOpenedByType' | 'balatroUnlocked'>,
  packId: PackTypeId
): PackUnlockStatus {
  if (packId === 'balatro') {
    return {
      unlocked: Boolean(state.balatroUnlocked),
      requiredOtherPacks: 0,
      currentOtherPacks: 0,
      remainingOtherPacks: 0,
    };
  }
  if (packId === 'navideno-poke-balatro') {
    const pkmUnlock = getPackUnlockStatus(state, 'pokemon');
    const balatroUnlocked = Boolean(state.balatroUnlocked);
    const missingPrerequisitePacks: ('pokemon' | 'balatro')[] = [];
    if (!pkmUnlock.unlocked) missingPrerequisitePacks.push('pokemon');
    if (!balatroUnlocked) missingPrerequisitePacks.push('balatro');
    return {
      unlocked: pkmUnlock.unlocked && balatroUnlocked,
      requiredOtherPacks: pkmUnlock.requiredOtherPacks,
      currentOtherPacks: pkmUnlock.currentOtherPacks,
      remainingOtherPacks: pkmUnlock.remainingOtherPacks,
      missingPrerequisitePacks,
    };
  }
  const requiredOtherPacks = packId === 'pokemon' ? POKEMON_PACK_UNLOCK_OTHER_COUNT : 0;
  if (requiredOtherPacks <= 0) {
    return {
      unlocked: true,
      requiredOtherPacks: 0,
      currentOtherPacks: Math.max(0, state.packsOpened ?? 0),
      remainingOtherPacks: 0,
    };
  }
  const currentOtherPacks = getOtherPacksOpenedCount(state, packId);
  const remainingOtherPacks = Math.max(0, requiredOtherPacks - currentOtherPacks);
  return {
    unlocked: remainingOtherPacks === 0,
    requiredOtherPacks,
    currentOtherPacks,
    remainingOtherPacks,
  };
}

export const MULTI_PACK_UNLOCK_THRESHOLD = 100;
export const MULTI_PACK_COUNT = 5;
export const MULTI_PACK_TOKEN_CHANCE_MULTIPLIER = 0.4;
export const NORMAL_PACK_COOLDOWN_MS = 7_000;
export const MULTI_PACK_COOLDOWN_MS = 22_000;

export function isMultiPackUnlocked(
  stateOrCount: number | Pick<CollectorState, 'packsOpened'>
): boolean {
  const opened =
    typeof stateOrCount === 'number' ? stateOrCount : (stateOrCount.packsOpened ?? 0);
  return opened >= MULTI_PACK_UNLOCK_THRESHOLD;
}

export function incrementPacksOpenedByType(
  current: Partial<Record<PackTypeId, number>> | undefined,
  packId: PackTypeId,
  amount = 1
): Partial<Record<PackTypeId, number>> {
  const safeDelta = Math.max(0, Math.floor(amount));
  return {
    ...(current ?? {}),
    [packId]: (current?.[packId] ?? 0) + safeDelta,
  };
}

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isSpecialLenticularCandidate(card: CardDefinition): boolean {
  if (card.series === 'Archivo Base' || card.isWildcard || card.isSecret) return false;
  if (card.prodigiousExcludeFromPacks) return false;
  if (PRODIGIOUS_SOURCE_CARD_IDS.has(card.id)) return false;
  if (card.id === 'uma-eishin-flash' || card.id === 'uma-eishin-flash-zirkus') return false;
  if (card.isProdigious) return true;
  const sig = FINISH_MAP[card.defaultFinishId];
  return Boolean(card.visualOnly || (sig && sig.order >= 10));
}

function getEffectivePackSeries(card: CardDefinition): CardDefinition['series'] {
  const sourceId = card.prodigiousSourceCardId ?? card.prodigiousSourceCardIds?.[0];
  if (card.isProdigious && sourceId) {
    return CARD_MAP[sourceId]?.series ?? card.series;
  }
  return card.series;
}

export const CHRISTMAS_LIMITED_FINISH_IDS = new Set<FinishId>([
  'tallado-madera',
  'bajo-cero',
  'nevada',
  'navidena',
  'fuegos-artificiales',
]);

export function isChristmasLimitedFinish(finishId: FinishId): boolean {
  return CHRISTMAS_LIMITED_FINISH_IDS.has(finishId);
}

export const CHRISTMAS_PACK_FINISH_POOL: Array<{
  finishId: FinishId;
  weight: number;
  finalSlotWeight: number;
}> = [
  { finishId: 'tallado-madera', weight: 36, finalSlotWeight: 26 },
  { finishId: 'bajo-cero', weight: 26, finalSlotWeight: 26 },
  { finishId: 'nevada', weight: 22, finalSlotWeight: 24 },
  { finishId: 'cracked-ice', weight: 8, finalSlotWeight: 8 },
  { finishId: 'fuegos-artificiales', weight: 5, finalSlotWeight: 9 },
  { finishId: 'navidena', weight: 3, finalSlotWeight: 7 },
];

export function isChristmasEventActive(now: Date = new Date()): boolean {
  const month = now.getMonth(); // 0 = Jan, 11 = Dec
  const day = now.getDate();
  return (month === 11 && day >= 18) || (month === 0 && day <= 6);
}

export function isChristmasDay(now: Date = new Date()): boolean {
  return now.getMonth() === 11 && now.getDate() === 25;
}

export interface ChristmasTokenBoostInfo {
  active: boolean;
  isBoostDay: boolean;
  multiplier: number;
  label: string | null;
  shortLabel: string | null;
  effectiveChance: number;
}

export function getChristmasTokenBoostInfo(now: Date = new Date()): ChristmasTokenBoostInfo {
  if (!isChristmasEventActive(now)) {
    return {
      active: false,
      isBoostDay: false,
      multiplier: 0,
      label: null,
      shortLabel: null,
      effectiveChance: 0,
    };
  }
  const month = now.getMonth();
  const day = now.getDate();
  if (month === 11 && day === 25) {
    return {
      active: true,
      isBoostDay: true,
      multiplier: CHRISTMAS_TOKEN_BOOST_MULTIPLIER,
      label: '¡Feliz Navidad!',
      shortLabel: '25 DIC · ×3 PROBABILIDAD',
      effectiveChance: CHRISTMAS_TOKEN_BASE_CHANCE * CHRISTMAS_TOKEN_BOOST_MULTIPLIER,
    };
  }
  if (month === 0 && day === 6) {
    return {
      active: true,
      isBoostDay: true,
      multiplier: CHRISTMAS_TOKEN_BOOST_MULTIPLIER,
      label: '¡Feliz Día de Reyes!',
      shortLabel: '6 ENE · ×3 PROBABILIDAD',
      effectiveChance: CHRISTMAS_TOKEN_BASE_CHANCE * CHRISTMAS_TOKEN_BOOST_MULTIPLIER,
    };
  }
  return {
    active: true,
    isBoostDay: false,
    multiplier: 1,
    label: null,
    shortLabel: null,
    effectiveChance: CHRISTMAS_TOKEN_BASE_CHANCE,
  };
}

export function getChristmasTokenDropChance(
  now: Date = new Date(),
  effectiveCost = 100
): number {
  if (effectiveCost <= 0) return 0;
  return getChristmasTokenBoostInfo(now).effectiveChance;
}

export const SANTA_GIFT_FINISH_POOL: Array<{
  finishId: FinishId;
  weight: number;
  finalSlotWeight: number;
}> = [
  { finishId: 'bajo-cero', weight: 16, finalSlotWeight: 13 },
  { finishId: 'nevada', weight: 16, finalSlotWeight: 14 },
  { finishId: 'fuegos-artificiales', weight: 15, finalSlotWeight: 17 },
  { finishId: 'navidena', weight: 12, finalSlotWeight: 17 },
  { finishId: 'oro-macizo', weight: 14, finalSlotWeight: 18 },
  { finishId: 'cracked-ice', weight: 7.5, finalSlotWeight: 4 },
  { finishId: 'etched', weight: 6.15, finalSlotWeight: 4.4 },
  { finishId: 'starlight', weight: 6, finalSlotWeight: 5 },
  { finishId: 'die-cut', weight: 4, finalSlotWeight: 4 },
  { finishId: 'ghost-rare', weight: 4, finalSlotWeight: 4 },
  { finishId: 'lenticular', weight: 0.35, finalSlotWeight: 0.6 },
];

export function pickSantaGiftFinish(
  isFinalSlot = false,
  rng: () => number = Math.random
): FinishId {
  const weights = SANTA_GIFT_FINISH_POOL.map((entry) =>
    isFinalSlot ? entry.finalSlotWeight : entry.weight
  );
  const total = weights.reduce((s, w) => s + w, 0);
  let r = rng() * total;
  for (let i = 0; i < SANTA_GIFT_FINISH_POOL.length; i++) {
    r -= weights[i];
    if (r <= 0) return SANTA_GIFT_FINISH_POOL[i].finishId;
  }
  return SANTA_GIFT_FINISH_POOL[SANTA_GIFT_FINISH_POOL.length - 1].finishId;
}

export function isEventPack(packType: PackTypeId): boolean {
  return packType === 'navideno' || packType === 'navideno-poke-balatro';
}

export function pickChristmasFinish(
  isFinalSlot = false,
  rng: () => number = Math.random
): FinishId {
  const weights = CHRISTMAS_PACK_FINISH_POOL.map((entry) =>
    isFinalSlot ? entry.finalSlotWeight : entry.weight
  );
  const total = weights.reduce((s, w) => s + w, 0);
  let r = rng() * total;
  for (let i = 0; i < CHRISTMAS_PACK_FINISH_POOL.length; i++) {
    r -= weights[i];
    if (r <= 0) return CHRISTMAS_PACK_FINISH_POOL[i].finishId;
  }
  return CHRISTMAS_PACK_FINISH_POOL[CHRISTMAS_PACK_FINISH_POOL.length - 1].finishId;
}

function pickWeightedFinish(
  minOrder: number,
  rarityBoost: number,
  rng: () => number = Math.random
): FinishId {
  const pool = FINISHES.filter((f) => f.order >= minOrder);
  const weights = pool.map((f) => {
    if (f.id === 'lenticular') {
      return f.weight * (1 + Math.max(0, rarityBoost - 1) * 0.2);
    }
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

function pickFromPool(
  pool: CardDefinition[],
  finishId: FinishId,
  rng: () => number
): CardDefinition {
  const safePool = finishId === 'lenticular' ? pool : pool.filter((c) => !c.isProdigious);
  const activePool = safePool.length > 0 ? safePool : pool;
  const exactMatches = activePool.filter((c) => c.defaultFinishId === finishId);
  if (exactMatches.length > 0 && rng() < 0.48) {
    return exactMatches[Math.floor(rng() * exactMatches.length)];
  }
  return activePool[Math.floor(rng() * activePool.length)];
}

const POKEMON_ELITE_CATEGORIES = new Set([
  'Pikachus Disfrazados',
  'Legendarios e Iconos',
  'Fuerzas Modernas y Megas',
]);

function pickPokemonForFinish(
  finishId: FinishId,
  rng: () => number
): CardDefinition {
  const safePool = finishId === 'lenticular'
    ? POKEMON_CARDS
    : POKEMON_CARDS.filter((c) => !c.isProdigious);
  const fOrder = FINISH_MAP[finishId]?.order ?? 1;

  if (finishId === 'lenticular') {
    const rarePool = safePool.filter((c) => (FINISH_MAP[c.defaultFinishId]?.order ?? 1) >= 12);
    const pool = rarePool.length > 0 ? rarePool : safePool;
    return pool[Math.floor(rng() * pool.length)];
  }

  const weights = safePool.map((card) => {
    const cOrder = FINISH_MAP[card.defaultFinishId]?.order ?? 1;
    const isElite = cOrder >= 12 || POKEMON_ELITE_CATEGORIES.has(card.bookCategory ?? '');
    const exactBonus = cOrder === fOrder ? 10 : Math.abs(cOrder - fOrder) <= 2 ? 3.5 : 0;

    if (fOrder <= 8) {
      // Common & Special slots strongly favor ordinary/classic Pokémon
      return isElite ? 0.65 + (cOrder === fOrder ? 1.5 : 0) : 10 + exactBonus;
    }
    if (fOrder <= 12) {
      // Rare / guaranteed slots still yield mostly everyday Pokémon with a fair shot at icons
      return isElite ? 2.1 + (cOrder === fOrder ? 3.5 : 0) : 7.5 + exactBonus;
    }
    // Ultra Rare & Mythic finishes highlight high-tier Pokémon while still allowing classics
    return isElite ? 5.5 + (cOrder === fOrder ? 8 : 0) : 2.0 + (cOrder === fOrder ? 2 : 0);
  });

  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  let r = rng() * totalWeight;
  for (let i = 0; i < safePool.length; i++) {
    r -= weights[i];
    if (r <= 0) return safePool[i];
  }
  return safePool[safePool.length - 1];
}

const CHRISTMAS_FINISH_EFFECTIVE_ORDER: Partial<Record<FinishId, number>> = {
  'tallado-madera': 2,
  'bajo-cero': 7,
  nevada: 8,
  'fuegos-artificiales': 12,
  navidena: 15,
};

function pickBalatroForFinish(
  finishId: FinishId,
  rng: () => number,
  pool: CardDefinition[] = BALATRO_CARDS
): CardDefinition {
  const fOrder = CHRISTMAS_FINISH_EFFECTIVE_ORDER[finishId] ?? FINISH_MAP[finishId]?.order ?? 1;
  const weights = pool.map((card) => {
    const rarity = BALATRO_RARITY_BY_ID[card.id] ?? 'Common';
    const exactMatchBonus = card.defaultFinishId === finishId ? 1.5 : 0;

    if (fOrder <= 4) {
      // Estándar
      const base =
        rarity === 'Common' ? 12 : rarity === 'Uncommon' ? 2.2 : rarity === 'Rare' ? 0.3 : 0.02;
      return base + exactMatchBonus;
    }
    if (fOrder <= 8) {
      // Especial
      const base =
        rarity === 'Common' ? 10 : rarity === 'Uncommon' ? 3.0 : rarity === 'Rare' ? 0.55 : 0.04;
      return base + exactMatchBonus;
    }
    if (fOrder <= 12) {
      // Rara (guaranteed final slot minimum)
      const base =
        rarity === 'Common' ? 7.5 : rarity === 'Uncommon' ? 3.8 : rarity === 'Rare' ? 1.15 : 0.09;
      return base + exactMatchBonus;
    }
    if (fOrder <= 17) {
      // Ultra Rara
      const base =
        rarity === 'Common' ? 4.5 : rarity === 'Uncommon' ? 4.2 : rarity === 'Rare' ? 2.2 : 0.25;
      return base + exactMatchBonus;
    }
    // Mítica (18..21 including Lenticular)
    const base =
      rarity === 'Common' ? 2.0 : rarity === 'Uncommon' ? 3.0 : rarity === 'Rare' ? 3.2 : 0.9;
    return base + exactMatchBonus;
  });

  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  let r = rng() * totalWeight;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

export function isSeriesPack(packType: PackTypeId): boolean {
  return (
    packType !== 'standard' &&
    packType !== 'collector' &&
    packType !== 'matematicas' &&
    packType !== 'vtubers' &&
    !isEventPack(packType)
  );
}

export interface PickCardOptions {
  excludeBaseArchive?: boolean;
}

const MATEMATICAS_UNIVERSAL_ID_SET = new Set<string>(MATEMATICAS_UNIVERSAL_IDS);

function pickMatematicasForFinish(
  finishId: FinishId,
  excludeBase: boolean,
  rng: () => number
): CardDefinition {
  if (finishId === 'lenticular') {
    const mathProdigious = PRODIGIOUS_CARDS.filter(
      (c) => !c.prodigiousExcludeFromPacks && getEffectivePackSeries(c) === 'Matemáticas'
    );
    if (mathProdigious.length > 0 && rng() < 0.18) {
      return mathProdigious[Math.floor(rng() * mathProdigious.length)];
    }
    const universalPool = MATEMATICAS_SCIENTIST_CARDS.filter((c) =>
      MATEMATICAS_UNIVERSAL_ID_SET.has(c.id)
    );
    const branchScientistPool = MATEMATICAS_SCIENTIST_CARDS.filter(
      (c) => !MATEMATICAS_UNIVERSAL_ID_SET.has(c.id)
    );
    if (universalPool.length > 0 && (branchScientistPool.length === 0 || rng() < 0.72)) {
      return universalPool[Math.floor(rng() * universalPool.length)];
    }
    return pickFromPool(branchScientistPool, finishId, rng);
  }

  if (excludeBase || rng() >= 0.64) {
    return pickFromPool(MATEMATICAS_SCIENTIST_CARDS, finishId, rng);
  }
  return pickFromPool(MATEMATICAS_BASE_CARDS, finishId, rng);
}

export function pickCardForFinish(
  finishId: FinishId,
  packType: PackTypeId,
  rng: () => number = Math.random,
  options: PickCardOptions = {}
): CardDefinition {
  const publicPool = ALL_COLLECTIBLE_CARDS.filter((c) => !c.isSecret);
  const excludeBase = Boolean(options.excludeBaseArchive);

  // Seasonal Christmas packs:
  // - 'navideno': All non-wildcard, non-secret, non-prodigious collectible cards EXCEPT Pokémon and Balatro.
  // - 'navideno-poke-balatro': Exclusively non-prodigious Pokémon TCG cards & Balatro Jokers (~50/50 balanced).
  if (packType === 'navideno') {
    const universalChristmasPool = publicPool.filter((c) => {
      if (c.isWildcard || c.isProdigious || c.prodigiousExcludeFromPacks) return false;
      const effSeries = getEffectivePackSeries(c);
      return effSeries !== 'Pokémon' && effSeries !== 'Balatro';
    });
    const pool = excludeBase
      ? universalChristmasPool.filter((c) => c.series !== 'Archivo Base' && !c.isMathBaseSymbol)
      : universalChristmasPool;
    const activePool = pool.length > 0 ? pool : universalChristmasPool;
    return activePool[Math.floor(rng() * activePool.length)];
  }

  if (packType === 'navideno-poke-balatro') {
    const pkmPool = POKEMON_CARDS.filter(
      (c) => !c.isSecret && !c.isProdigious && !c.prodigiousExcludeFromPacks
    );
    const balPool = BALATRO_CARDS.filter(
      (c) => !c.isSecret && !c.isProdigious && !c.prodigiousExcludeFromPacks
    );
    const useBalatro = balPool.length > 0 && (pkmPool.length === 0 || rng() < 0.5);
    if (useBalatro) {
      return pickBalatroForFinish(finishId, rng, balPool);
    }
    return pkmPool[Math.floor(rng() * pkmPool.length)];
  }

  // Exclusive Matemáticas pack rule:
  // - Math Base symbol cards ONLY drop inside Sobre Matemáticas (never in any other pack).
  // - Final guaranteed slot excludes math base symbols and always drops a mathematician.
  // - Lenticular drops favor the Universal polymaths (Euler, Gauss, Hilbert).
  if (packType === 'matematicas') {
    return pickMatematicasForFinish(finishId, excludeBase, rng);
  }

  // Exclusive VTubers pack rule:
  // - 100% of drops in 'vtubers' pack are VTuber cards (including the Neuro & Evil concert prodigious lenticular).
  // - VTuber cards NEVER drop from any other pack EXCEPT the Christmas universal pack ('navideno').
  if (packType === 'vtubers') {
    if (finishId === 'lenticular') {
      const vtProdigious = PRODIGIOUS_CARDS.filter(
        (c) => !c.prodigiousExcludeFromPacks && getEffectivePackSeries(c) === 'VTubers'
      );
      if (vtProdigious.length > 0 && rng() < 0.18) {
        return vtProdigious[Math.floor(rng() * vtProdigious.length)];
      }
    }
    return pickFromPool(VTUBERS_CARDS, finishId, rng);
  }

  // Exclusive Balatro pack rule:
  // - 100% of drops in 'balatro' pack are Balatro Jokers (no Archivo Base or other franchises).
  // - Balatro Jokers NEVER drop from any other pack.
  if (packType === 'balatro') {
    return pickBalatroForFinish(finishId, rng);
  }

  // Exclusive Pokémon pack rule:
  // - Only Archivo Base or Pokémon cards can drop from the 'pokemon' pack.
  // - Pokémon cards drop ~82% of the time vs ~18% Archivo Base, except on the final guaranteed card where Archivo Base is excluded.
  // - Pokémon cards NEVER drop from any other pack.
  if (packType === 'pokemon') {
    if (finishId === 'lenticular' || excludeBase) {
      return pickPokemonForFinish(finishId, rng);
    }
    const roll = rng();
    if (roll < 0.82) return pickPokemonForFinish(finishId, rng);
    return pickFromPool(GENERIC_CARDS, finishId, rng);
  }

  // Lenticular drops strictly as an ultra-rare variant of special, non-common cards
  // (Normal counterparts of Prodigious cards are excluded; Prodigious cards only drop here)
  if (finishId === 'lenticular') {
    const specialPool = publicPool.filter(
      (c) =>
        isSpecialLenticularCandidate(c) &&
        getEffectivePackSeries(c) !== 'Pokémon' &&
        getEffectivePackSeries(c) !== 'Balatro' &&
        getEffectivePackSeries(c) !== 'Matemáticas' &&
        getEffectivePackSeries(c) !== 'VTubers'
    );
    const specialDdlc = specialPool.filter((c) => getEffectivePackSeries(c) === 'DDLC');
    const specialXb = specialPool.filter((c) => getEffectivePackSeries(c) === 'Xenoblade');
    const specialAa = specialPool.filter((c) => getEffectivePackSeries(c) === 'Ace Attorney');
    const specialHsr = specialPool.filter((c) => getEffectivePackSeries(c) === 'Honkai: Star Rail');
    const specialAdo = specialPool.filter((c) => getEffectivePackSeries(c) === 'Ado');
    const specialUma = specialPool.filter((c) => getEffectivePackSeries(c) === 'Umamusume');
    const specialWf = specialPool.filter((c) => getEffectivePackSeries(c) === 'Warframe');
    const specialUbw = specialPool.filter((c) => getEffectivePackSeries(c) === 'Fate: UBW');
    const specialJigo = specialPool.filter((c) => getEffectivePackSeries(c) === "Hell's Paradise");

    if (packType === 'ddlc' && specialDdlc.length > 0 && rng() < 0.82) {
      const monikaSx4 = specialDdlc.find((c) => c.id === 'ddlc-sx4-monika');
      if (monikaSx4 && rng() < 0.45) return monikaSx4;
      return specialDdlc[Math.floor(rng() * specialDdlc.length)];
    }
    if (packType === 'ace-attorney' && specialAa.length > 0 && rng() < 0.82) {
      return specialAa[Math.floor(rng() * specialAa.length)];
    }
    if (packType === 'hsr' && specialHsr.length > 0 && rng() < 0.82) {
      return specialHsr[Math.floor(rng() * specialHsr.length)];
    }
    if (packType === 'ado' && specialAdo.length > 0 && rng() < 0.82) {
      const vivarium = specialAdo.find((c) => c.id === 'prod-ado-vivarium');
      if (vivarium && rng() < 0.45) return vivarium;
      return specialAdo[Math.floor(rng() * specialAdo.length)];
    }
    if (packType === 'umamusume' && specialUma.length > 0 && rng() < 0.82) {
      return specialUma[Math.floor(rng() * specialUma.length)];
    }
    if (packType === 'warframe' && specialWf.length > 0 && rng() < 0.82) {
      return specialWf[Math.floor(rng() * specialWf.length)];
    }
    if (packType === 'fate-ubw' && specialUbw.length > 0 && rng() < 0.82) {
      return specialUbw[Math.floor(rng() * specialUbw.length)];
    }
    if (packType === 'jigokuraku' && specialJigo.length > 0 && rng() < 0.82) {
      return specialJigo[Math.floor(rng() * specialJigo.length)];
    }
    if (packType === 'aegis' && specialXb.length > 0 && rng() < 0.65) {
      return specialXb[Math.floor(rng() * specialXb.length)];
    }
    const monikaSx4 = specialPool.find((c) => c.id === 'ddlc-sx4-monika');
    if (monikaSx4 && rng() < 0.25) return monikaSx4;
    return specialPool[Math.floor(rng() * specialPool.length)];
  }

  const allXenoblade = [...XENOBLADE_CARDS, ...XENOBLADE3_CARDS];
  const roll = rng();

  const pickSeriesPackPool = (
    featuredPool: CardDefinition[],
    otherPools: CardDefinition[][]
  ): CardDefinition => {
    if (excludeBase) {
      if (roll < 0.78) return pickFromPool(featuredPool, finishId, rng);
      const otherSlice = 0.22 / otherPools.length;
      for (let idx = 0; idx < otherPools.length - 1; idx++) {
        if (roll < 0.78 + otherSlice * (idx + 1)) {
          return pickFromPool(otherPools[idx], finishId, rng);
        }
      }
      return pickFromPool(otherPools[otherPools.length - 1], finishId, rng);
    }

    if (roll < 0.25) return pickFromPool(featuredPool, finishId, rng);
    if (roll < 0.90) return pickFromPool(GENERIC_CARDS, finishId, rng); // 65% Archivo Base on non-final slots
    const otherSlice = 0.10 / otherPools.length;
    for (let idx = 0; idx < otherPools.length - 1; idx++) {
      if (roll < 0.90 + otherSlice * (idx + 1)) {
        return pickFromPool(otherPools[idx], finishId, rng);
      }
    }
    return pickFromPool(otherPools[otherPools.length - 1], finishId, rng);
  };

  if (packType === 'ddlc') {
    return pickSeriesPackPool(DDLC_CARDS, [
      allXenoblade,
      ACE_ATTORNEY_CARDS,
      HSR_CARDS,
      ADO_CARDS,
      UMAMUSUME_CARDS,
      BIOSHOCK_CARDS,
      WARFRAME_CARDS,
      FATE_UBW_CARDS,
      JIGOKURAKU_CARDS,
    ]);
  }

  if (packType === 'ace-attorney') {
    return pickSeriesPackPool(ACE_ATTORNEY_CARDS, [
      allXenoblade,
      DDLC_CARDS,
      HSR_CARDS,
      ADO_CARDS,
      UMAMUSUME_CARDS,
      BIOSHOCK_CARDS,
      WARFRAME_CARDS,
      FATE_UBW_CARDS,
      JIGOKURAKU_CARDS,
    ]);
  }

  if (packType === 'hsr') {
    return pickSeriesPackPool(HSR_CARDS, [
      allXenoblade,
      DDLC_CARDS,
      ACE_ATTORNEY_CARDS,
      ADO_CARDS,
      UMAMUSUME_CARDS,
      BIOSHOCK_CARDS,
      WARFRAME_CARDS,
      FATE_UBW_CARDS,
      JIGOKURAKU_CARDS,
    ]);
  }

  if (packType === 'ado') {
    return pickSeriesPackPool(ADO_CARDS, [
      allXenoblade,
      DDLC_CARDS,
      ACE_ATTORNEY_CARDS,
      HSR_CARDS,
      UMAMUSUME_CARDS,
      BIOSHOCK_CARDS,
      WARFRAME_CARDS,
      FATE_UBW_CARDS,
      JIGOKURAKU_CARDS,
    ]);
  }

  if (packType === 'umamusume') {
    return pickSeriesPackPool(UMAMUSUME_CARDS, [
      allXenoblade,
      DDLC_CARDS,
      ACE_ATTORNEY_CARDS,
      HSR_CARDS,
      ADO_CARDS,
      BIOSHOCK_CARDS,
      WARFRAME_CARDS,
      FATE_UBW_CARDS,
      JIGOKURAKU_CARDS,
    ]);
  }

  if (packType === 'warframe') {
    return pickSeriesPackPool(WARFRAME_CARDS, [
      allXenoblade,
      DDLC_CARDS,
      ACE_ATTORNEY_CARDS,
      HSR_CARDS,
      ADO_CARDS,
      UMAMUSUME_CARDS,
      BIOSHOCK_CARDS,
      FATE_UBW_CARDS,
      JIGOKURAKU_CARDS,
    ]);
  }

  if (packType === 'fate-ubw') {
    return pickSeriesPackPool(FATE_UBW_CARDS, [
      allXenoblade,
      DDLC_CARDS,
      ACE_ATTORNEY_CARDS,
      HSR_CARDS,
      ADO_CARDS,
      UMAMUSUME_CARDS,
      BIOSHOCK_CARDS,
      WARFRAME_CARDS,
      JIGOKURAKU_CARDS,
    ]);
  }

  if (packType === 'jigokuraku') {
    return pickSeriesPackPool(JIGOKURAKU_CARDS, [
      allXenoblade,
      DDLC_CARDS,
      ACE_ATTORNEY_CARDS,
      HSR_CARDS,
      ADO_CARDS,
      UMAMUSUME_CARDS,
      BIOSHOCK_CARDS,
      WARFRAME_CARDS,
      FATE_UBW_CARDS,
    ]);
  }

  if (packType === 'aegis') {
    return pickSeriesPackPool(allXenoblade, [
      DDLC_CARDS,
      ACE_ATTORNEY_CARDS,
      HSR_CARDS,
      ADO_CARDS,
      UMAMUSUME_CARDS,
      BIOSHOCK_CARDS,
      WARFRAME_CARDS,
      FATE_UBW_CARDS,
      JIGOKURAKU_CARDS,
    ]);
  }

  if (packType === 'collector') {
    if (roll < 0.40) return pickFromPool(GENERIC_CARDS, finishId, rng); // 40% Archivo Base
    if (roll < 0.46) return pickFromPool(allXenoblade, finishId, rng); // 6% Xenoblade
    if (roll < 0.52) return pickFromPool(DDLC_CARDS, finishId, rng); // 6% DDLC
    if (roll < 0.58) return pickFromPool(ACE_ATTORNEY_CARDS, finishId, rng); // 6% Ace Attorney
    if (roll < 0.64) return pickFromPool(HSR_CARDS, finishId, rng); // 6% Honkai: Star Rail
    if (roll < 0.70) return pickFromPool(ADO_CARDS, finishId, rng); // 6% Ado
    if (roll < 0.76) return pickFromPool(UMAMUSUME_CARDS, finishId, rng); // 6% Umamusume
    if (roll < 0.82) return pickFromPool(BIOSHOCK_CARDS, finishId, rng); // 6% BioShock
    if (roll < 0.88) return pickFromPool(WARFRAME_CARDS, finishId, rng); // 6% Warframe
    if (roll < 0.94) return pickFromPool(FATE_UBW_CARDS, finishId, rng); // 6% Fate: UBW
    return pickFromPool(JIGOKURAKU_CARDS, finishId, rng); // 6% Hell's Paradise
  }

  // Standard pack ('standard'): 50% Archivo Base vs 5% each franchise
  if (roll < 0.50) return pickFromPool(GENERIC_CARDS, finishId, rng);
  if (roll < 0.55) return pickFromPool(allXenoblade, finishId, rng);
  if (roll < 0.60) return pickFromPool(DDLC_CARDS, finishId, rng);
  if (roll < 0.65) return pickFromPool(ACE_ATTORNEY_CARDS, finishId, rng);
  if (roll < 0.70) return pickFromPool(HSR_CARDS, finishId, rng);
  if (roll < 0.75) return pickFromPool(ADO_CARDS, finishId, rng);
  if (roll < 0.80) return pickFromPool(UMAMUSUME_CARDS, finishId, rng);
  if (roll < 0.85) return pickFromPool(BIOSHOCK_CARDS, finishId, rng);
  if (roll < 0.90) return pickFromPool(WARFRAME_CARDS, finishId, rng);
  if (roll < 0.95) return pickFromPool(FATE_UBW_CARDS, finishId, rng);
  return pickFromPool(JIGOKURAKU_CARDS, finishId, rng);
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

export interface RollPackOptions {
  forceFinishId?: FinishId;
  santaGiftActive?: boolean;
}

export function rollPack(
  packType: PackTypeId,
  rng: () => number = Math.random,
  now = new Date(),
  options: RollPackOptions = {}
): OwnedCardInstance[] {
  const pack = ALL_PACKS.find((p) => p.id === packType) ?? PACKS[0];
  const excludeBaseOnFinalSlot =
    isSeriesPack(packType) || packType === 'matematicas' || isEventPack(packType);
  const forcedFinish = options.forceFinishId;
  const santaGiftActive = Boolean(options.santaGiftActive);
  const rolledEntries: Array<{ instance: OwnedCardInstance; isLastSlot: boolean }> = [];

  for (let i = 0; i < pack.cardCount; i++) {
    const isLast = i === pack.cardCount - 1;
    const minOrder = isLast ? pack.guaranteedMinOrder : 1;
    const finishId =
      forcedFinish ??
      (santaGiftActive
        ? pickSantaGiftFinish(isLast, rng)
        : isEventPack(packType)
        ? pickChristmasFinish(isLast, rng)
        : pickWeightedFinish(minOrder, pack.rarityBoost, rng));
    const cardDef = pickCardForFinish(finishId, packType, rng, {
      excludeBaseArchive: excludeBaseOnFinalSlot && isLast,
    });
    rolledEntries.push({
      instance: createCardInstance(cardDef.id, finishId, rng, now),
      isLastSlot: isLast,
    });
  }

  // Sort ascending so the highest rarity sits at the bottom of the stack (last revealed!),
  // breaking equal-order ties in favor of keeping the guaranteed final slot at the end.
  rolledEntries.sort(
    (a, b) =>
      FINISH_MAP[a.instance.finishId].order - FINISH_MAP[b.instance.finishId].order ||
      Number(a.isLastSlot) - Number(b.isLastSlot)
  );
  const pulled = rolledEntries.map((entry) => entry.instance);

  // Guarantee the final revealed card of any Series pack or Sobre Matemáticas never belongs to Archivo Base,
  // even if an earlier slot rolled a strictly higher finish and sorted to the end.
  if (excludeBaseOnFinalSlot && pulled.length > 0) {
    const lastIdx = pulled.length - 1;
    const lastCard = pulled[lastIdx];
    const lastDef = CARD_MAP[lastCard.cardId];
    if (lastDef?.series === 'Archivo Base' || lastDef?.isMathBaseSymbol) {
      const replacementDef = pickCardForFinish(lastCard.finishId, packType, rng, {
        excludeBaseArchive: true,
      });
      pulled[lastIdx] = createCardInstance(replacementDef.id, lastCard.finishId, rng, now);
    }
  }

  return pulled;
}

export interface PackOutcomeOptions {
  rng?: () => number;
  now?: Date;
  secretRoll?: number;
  tokenRoll?: number;
  christmasTokenRoll?: number;
  tokenChanceMultiplier?: number;
  santaGiftActive?: boolean;
  jimboChance?: number;
  jimboRoll?: number;
  forceFinishId?: FinishId;
  packCostOverride?: number;
}

/**
 * Full pack roll including hidden unadvertised surprises:
 * - Secret "Tung Tung Tung Sahur Tsundere" card exclusively inside DDLC packs (~5.5%).
 * - Hidden "Pirate Shop Access [ T O K E N ]" replacing one non-guaranteed card (~0.6%) and refunding pack cost.
 * - Hidden "Christmas Shop Access [ T O K E N ]" exclusively during Christmas Event (~0.2%, x3 on Dec 25 & Jan 6).
 * - Hidden "Jimbo" event card replacing one non-guaranteed card (unlocking Balatro without granting a Joker card).
 */
export function rollPackOutcome(
  packType: PackTypeId,
  options: PackOutcomeOptions = {}
): PackRollOutcome {
  const rng = options.rng ?? Math.random;
  const now = options.now ?? new Date();
  const pack = ALL_PACKS.find((p) => p.id === packType) ?? PACKS[0];
  const effectiveCost =
    typeof options.packCostOverride === 'number' && Number.isFinite(options.packCostOverride)
      ? Math.max(0, Math.round(options.packCostOverride))
      : pack.cost;
  const forcedFinish = options.forceFinishId;
  const santaGiftActive = Boolean(options.santaGiftActive);
  let cards = rollPack(packType, rng, now, {
    forceFinishId: forcedFinish,
    santaGiftActive,
  });

  const secretChance = packType === 'ddlc' ? 0.055 : 0;
  const sRoll = options.secretRoll ?? rng();
  if (secretChance > 0 && sRoll < secretChance && CARD_MAP[SECRET_DDLC_CARD_ID]) {
    const secretFinish =
      forcedFinish ??
      (santaGiftActive
        ? pickSantaGiftFinish(true, rng)
        : pickWeightedFinish(Math.max(pack.guaranteedMinOrder, 14), pack.rarityBoost, rng));
    cards[cards.length - 1] = createCardInstance(SECRET_DDLC_CARD_ID, secretFinish, rng, now);
    cards.sort((a, b) => FINISH_MAP[a.finishId].order - FINISH_MAP[b.finishId].order);
    if ((isSeriesPack(packType) || packType === 'matematicas') && cards.length > 0) {
      const lastIdx = cards.length - 1;
      const lastCard = cards[lastIdx];
      const lastDef = CARD_MAP[lastCard.cardId];
      if (lastDef?.series === 'Archivo Base' || lastDef?.isMathBaseSymbol) {
        const replacementDef = pickCardForFinish(lastCard.finishId, packType, rng, {
          excludeBaseArchive: true,
        });
        cards[lastIdx] = createCardInstance(replacementDef.id, lastCard.finishId, rng, now);
      }
    }
  }

  let tokenDrop: PackTokenDrop | null = null;
  let tokenInsertIdx = -1;
  const tokenChanceMultiplier =
    typeof options.tokenChanceMultiplier === 'number' && Number.isFinite(options.tokenChanceMultiplier)
      ? Math.max(0, Math.min(1, options.tokenChanceMultiplier))
      : 1;
  const christmasTokenChance =
    effectiveCost > 0 && !santaGiftActive
      ? getChristmasTokenDropChance(now, effectiveCost) * tokenChanceMultiplier
      : 0;
  const pirateTokenChance =
    effectiveCost > 0 && !santaGiftActive
      ? PIRATE_TOKEN_BASE_CHANCE * tokenChanceMultiplier
      : 0;
  const xRoll = options.christmasTokenRoll ?? rng();
  const tRoll = options.tokenRoll ?? rng();
  const preferChristmas =
    options.christmasTokenRoll !== undefined && options.tokenRoll === undefined;
  const rollChristmasFirst = preferChristmas || options.tokenRoll === undefined;

  const tryChristmasToken = () => {
    if (tokenDrop || christmasTokenChance <= 0 || xRoll >= christmasTokenChance || cards.length < 2) {
      return;
    }
    tokenInsertIdx = Math.min(1, cards.length - 2);
    cards = cards.filter((_, idx) => idx !== tokenInsertIdx);
    tokenDrop = {
      id: `xtok_${now.getTime().toString(36)}_${Math.floor(rng() * 1_000_000)
        .toString(36)
        .padStart(4, '0')}`,
      tokenKind: 'christmas',
      name: 'Christmas Shop Access [ T O K E N ]',
      refundCoins: effectiveCost,
      imageUrl: CHRISTMAS_TOKEN_IMAGE_URL,
    };
  };

  const tryPirateToken = () => {
    if (tokenDrop || pirateTokenChance <= 0 || tRoll >= pirateTokenChance || cards.length < 2) {
      return;
    }
    tokenInsertIdx = Math.min(1, cards.length - 2);
    cards = cards.filter((_, idx) => idx !== tokenInsertIdx);
    tokenDrop = {
      id: `tok_${now.getTime().toString(36)}_${Math.floor(rng() * 1_000_000)
        .toString(36)
        .padStart(4, '0')}`,
      tokenKind: 'pirate',
      name: 'Pirate Shop Access [ T O K E N ]',
      refundCoins: effectiveCost,
      imageUrl: PIRATE_TOKEN_IMAGE_URL,
    };
  };

  if (rollChristmasFirst) {
    tryChristmasToken();
    tryPirateToken();
  } else {
    tryPirateToken();
    tryChristmasToken();
  }

  let jimboDrop: PackJimboDrop | null = null;
  let jimboInsertIdx = -1;
  const jChance = packType !== 'balatro' ? Math.max(0, Math.min(1, options.jimboChance ?? 0)) : 0;
  const jRoll = options.jimboRoll ?? rng();
  if (jChance > 0 && jRoll < jChance && cards.length >= 2) {
    const replaceIdx = Math.min(1, cards.length - 2);
    cards = cards.filter((_, idx) => idx !== replaceIdx);
    jimboInsertIdx = tokenDrop ? Math.min(2, cards.length) : replaceIdx;
    jimboDrop = {
      id: `jimbo_${now.getTime().toString(36)}_${Math.floor(rng() * 1_000_000)
        .toString(36)
        .padStart(4, '0')}`,
      name: 'Jimbo',
      imageUrl: JIMBO_SPRITE_URL,
      fallbackImageUrl: JIMBO_FALLBACK_SPRITE_URL,
    };
  }

  const stackItems: PackStackItem[] = cards.map((card) => ({ kind: 'card', card }));
  if (tokenDrop && tokenInsertIdx >= 0) {
    stackItems.splice(Math.min(tokenInsertIdx, stackItems.length), 0, {
      kind: 'token',
      token: tokenDrop,
    });
  }
  if (jimboDrop && jimboInsertIdx >= 0) {
    stackItems.splice(Math.min(jimboInsertIdx, stackItems.length), 0, {
      kind: 'jimbo',
      jimbo: jimboDrop,
    });
  }

  return {
    cards,
    tokenDrop,
    jimboDrop,
    stackItems,
  };
}

export interface MultiPackRollOutcome {
  count: number;
  outcomes: PackRollOutcome[];
  allCards: OwnedCardInstance[];
  allStackItems: PackStackItem[];
  tokenDrops: PackTokenDrop[];
  hasJimbo: boolean;
  totalRefundCoins: number;
  bestCard: OwnedCardInstance | null;
  totalValue: number;
}

/**
 * Rolls multiple packs of the same type cleanly while preserving tokens,
 * Jimbo encounters, and per-pack ordering for batch reveal displays.
 */
export function rollMultiPackOutcomes(
  packType: PackTypeId,
  count: number = MULTI_PACK_COUNT,
  options: PackOutcomeOptions = {}
): MultiPackRollOutcome {
  const safeCount = Math.max(1, Math.min(20, Math.floor(count)));
  const outcomes: PackRollOutcome[] = [];
  const allCards: OwnedCardInstance[] = [];
  const allStackItems: PackStackItem[] = [];
  const tokenDrops: PackTokenDrop[] = [];
  let hasJimbo = false;
  let totalRefundCoins = 0;
  let bestCard: OwnedCardInstance | null = null;
  let totalValue = 0;

  const batchOptions: PackOutcomeOptions = {
    ...options,
    tokenChanceMultiplier: options.tokenChanceMultiplier ?? MULTI_PACK_TOKEN_CHANCE_MULTIPLIER,
  };

  for (let i = 0; i < safeCount; i++) {
    const out = rollPackOutcome(packType, batchOptions);
    outcomes.push(out);
    if (out.tokenDrop) {
      tokenDrops.push(out.tokenDrop);
      totalRefundCoins += out.tokenDrop.refundCoins;
    }
    if (out.jimboDrop) {
      hasJimbo = true;
    }
    for (const c of out.cards) {
      allCards.push(c);
      totalValue += FINISH_MAP[c.finishId].sellValue;
      if (!bestCard || FINISH_MAP[c.finishId].order > FINISH_MAP[bestCard.finishId].order) {
        bestCard = c;
      }
    }
    for (const item of out.stackItems) {
      allStackItems.push(item);
    }
  }

  return {
    count: safeCount,
    outcomes,
    allCards,
    allStackItems,
    tokenDrops,
    hasJimbo,
    totalRefundCoins,
    bestCard,
    totalValue,
  };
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
    if (CARD_MAP[card.cardId]?.isPrivateGift) continue;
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

export type DuplicateMarketScope = 'all' | 'base-archive' | 'external' | 'locked';

export function toggleMarketLockKey(currentKeys: string[], groupKey: string): string[] {
  const next = new Set(currentKeys);
  if (next.has(groupKey)) {
    next.delete(groupKey);
  } else {
    next.add(groupKey);
  }
  return Array.from(next);
}

export function filterDuplicateGroupsByScope(
  groups: DuplicateGroup[],
  scope: DuplicateMarketScope,
  lockedKeys: Iterable<string> = []
): DuplicateGroup[] {
  if (scope === 'all') return groups;
  if (scope === 'base-archive') {
    return groups.filter((g) => CARD_MAP[g.cardId]?.series === 'Archivo Base');
  }
  if (scope === 'locked') {
    const lockedSet = lockedKeys instanceof Set ? lockedKeys : new Set(lockedKeys);
    return groups.filter((g) => lockedSet.has(g.key));
  }
  return groups.filter((g) => CARD_MAP[g.cardId]?.series !== 'Archivo Base');
}

export interface DuplicateBulkSellSummary {
  groups: DuplicateGroup[];
  sellableIds: string[];
  count: number;
  totalCoins: number;
}

export function getMarketBulkSellSummary(
  groups: DuplicateGroup[],
  lockedKeys: Iterable<string> = [],
  scope: 'all' | 'base-archive' = 'all'
): DuplicateBulkSellSummary {
  const lockedSet = lockedKeys instanceof Set ? lockedKeys : new Set(lockedKeys);
  const scopedGroups = filterDuplicateGroupsByScope(groups, scope);
  const unlockedGroups = scopedGroups.filter((g) => !lockedSet.has(g.key));
  const sellableIds = unlockedGroups.flatMap((g) =>
    g.sellableInstances.map((instance) => instance.instanceId)
  );
  const totalCoins = unlockedGroups.reduce(
    (sum, g) => sum + g.sellableInstances.length * g.unitValue,
    0
  );
  return {
    groups: unlockedGroups,
    sellableIds,
    count: sellableIds.length,
    totalCoins,
  };
}

export function getBaseArchiveDuplicateSummary(
  groups: DuplicateGroup[],
  lockedKeys: Iterable<string> = []
): DuplicateBulkSellSummary {
  return getMarketBulkSellSummary(groups, lockedKeys, 'base-archive');
}

export interface CollectionStats {
  totalCopies: number;
  uniqueCards: number;
  totalCatalogCards: number;
  pokemonCount: number;
  totalPokemonCatalogCards: number;
  pokemonPikachuCount: number;
  balatroCount: number;
  totalBalatroCatalogCards: number;
  balatroLegendaryCount: number;
  uniqueFinishes: number;
  totalFinishes: number;
  xenobladeCount: number;
  ddlcCount: number;
  aceAttorneyCount: number;
  hsrCount: number;
  adoCount: number;
  umamusumeCount: number;
  bioshockCount: number;
  warframeCount: number;
  matematicasCount: number;
  vtubersCount: number;
  fateUbwCount: number;
  jigokurakuCount: number;
  hasUmaSpeedLegend: boolean;
  hasPatientA: boolean;
  fiveFranchiseCount: number;
  sixFranchiseCount: number;
  sevenFranchiseCount: number;
  favoriteFinishes: number;
  mythicCount: number;
  prodigiousCount: number;
  maxSameCardCopies: number;
  hasSecretSahur: boolean;
  estimatedValue: number;
  tierCounts: Record<string, number>;
  uniqueSeriesCount: number;
  friendshipFinishCardsCount: number;
  sealedExclusiveFinishCardsCount: number;
}

const FRIENDSHIP_FINISH_ID_SET = new Set<FinishId>([
  'corazones',
  'lazo-carmesi',
  'petalo-sakura',
  'constelacion-duo',
]);

const SEAL_EXCLUSIVE_FINISH_ID_SET = new Set<FinishId>([
  'lazo-carmesi',
  'petalo-sakura',
  'constelacion-duo',
]);

export function computeCollectionStats(cards: OwnedCardInstance[]): CollectionStats {
  const uniqueCardSet = new Set<string>();
  const uniqueSeriesSet = new Set<string>();
  const pokemonSet = new Set<string>();
  const pokemonPikachuSet = new Set<string>();
  const pikachuCostumeSet = new Set<string>(POKEMON_PIKACHU_COSTUME_IDS);
  const balatroSet = new Set<string>();
  const balatroLegendarySet = new Set<string>();
  const balatroLegendaryIdSet = new Set<string>(BALATRO_LEGENDARY_IDS);
  const uniqueFinishSet = new Set<FinishId>();
  const xenobladeSet = new Set<string>();
  const ddlcSet = new Set<string>();
  const aceAttorneySet = new Set<string>();
  const hsrSet = new Set<string>();
  const adoSet = new Set<string>();
  const umamusumeSet = new Set<string>();
  const bioshockSet = new Set<string>();
  const warframeSet = new Set<string>();
  const matematicasSet = new Set<string>();
  const vtubersSet = new Set<string>();
  const fateUbwSet = new Set<string>();
  const jigokurakuSet = new Set<string>();
  const prodigiousSet = new Set<string>();
  const favoriteSet = new Set<string>();
  const copyCountsByCard = new Map<string, number>();
  const tierCounts: Record<string, number> = {
    Estándar: 0,
    Especial: 0,
    Rara: 0,
    'Ultra Rara': 0,
    Mítica: 0,
  };

  let estimatedValue = 0;
  let maxSameCardCopies = 0;
  let countedCopies = 0;
  let friendshipFinishCardsCount = 0;
  let sealedExclusiveFinishCardsCount = 0;
  for (const item of cards) {
    const def = CARD_MAP[item.cardId];
    if (def?.isPrivateGift) continue;
    countedCopies += 1;
    if (def?.series) {
      uniqueSeriesSet.add(def.series);
    }
    if (FRIENDSHIP_FINISH_ID_SET.has(item.finishId)) {
      friendshipFinishCardsCount += 1;
    }
    if (SEAL_EXCLUSIVE_FINISH_ID_SET.has(item.finishId)) {
      sealedExclusiveFinishCardsCount += 1;
    }
    if (def?.series === 'Pokémon') {
      pokemonSet.add(item.cardId);
      if (pikachuCostumeSet.has(item.cardId)) {
        pokemonPikachuSet.add(item.cardId);
      }
    } else if (def?.series === 'Balatro') {
      balatroSet.add(item.cardId);
      if (balatroLegendaryIdSet.has(item.cardId)) {
        balatroLegendarySet.add(item.cardId);
      }
    } else {
      uniqueCardSet.add(item.cardId);
    }
    uniqueFinishSet.add(item.finishId);
    const nextCopyCount = (copyCountsByCard.get(item.cardId) ?? 0) + 1;
    copyCountsByCard.set(item.cardId, nextCopyCount);
    if (nextCopyCount > maxSameCardCopies) {
      maxSameCardCopies = nextCopyCount;
    }

    if (def?.isProdigious) {
      prodigiousSet.add(item.cardId);
    }
    if (def?.series === 'Xenoblade') {
      xenobladeSet.add(item.cardId);
    } else if (def?.series === 'DDLC') {
      ddlcSet.add(item.cardId);
    } else if (def?.series === 'Ace Attorney') {
      aceAttorneySet.add(item.cardId);
    } else if (def?.series === 'Honkai: Star Rail') {
      hsrSet.add(item.cardId);
    } else if (def?.series === 'Ado') {
      adoSet.add(item.cardId);
    } else if (def?.series === 'Umamusume') {
      umamusumeSet.add(item.cardId);
    } else if (def?.series === 'BioShock') {
      bioshockSet.add(item.cardId);
    } else if (def?.series === 'Warframe') {
      warframeSet.add(item.cardId);
    } else if (def?.series === 'Matemáticas') {
      matematicasSet.add(item.cardId);
    } else if (def?.series === 'VTubers') {
      vtubersSet.add(item.cardId);
    } else if (def?.series === 'Fate: UBW') {
      fateUbwSet.add(item.cardId);
    } else if (def?.series === "Hell's Paradise") {
      jigokurakuSet.add(item.cardId);
    }
    if (def && item.finishId === def.defaultFinishId) {
      favoriteSet.add(item.cardId);
    }
    const finish = FINISH_MAP[item.finishId];
    if (finish) {
      estimatedValue += finish.sellValue;
      tierCounts[finish.tier] = (tierCounts[finish.tier] ?? 0) + 1;
    }
  }

  const hasSecretSahur = uniqueCardSet.has(SECRET_DDLC_CARD_ID);
  const hasPatientA = uniqueCardSet.has('ado-patient-a');
  const hasUmaSpeedLegend =
    uniqueCardSet.has('uma-kitasan-black') || uniqueCardSet.has('uma-sakura-bakushin');
  const fiveFranchiseCount = [
    xenobladeSet.size > 0,
    ddlcSet.size > 0,
    aceAttorneySet.size > 0,
    hsrSet.size > 0,
    adoSet.size > 0,
  ].filter(Boolean).length;
  const sixFranchiseCount = fiveFranchiseCount + (umamusumeSet.size > 0 ? 1 : 0);
  const sevenFranchiseCount = sixFranchiseCount + (bioshockSet.size > 0 ? 1 : 0);
  const totalCatalogCards = ALL_COLLECTIBLE_CARDS.filter(
    (c) =>
      c.series !== 'Pokémon' &&
      c.series !== 'Balatro' &&
      (!c.isSecret || uniqueCardSet.has(c.id))
  ).length;
  const totalPokemonCatalogCards = POKEMON_CARDS.length;
  const totalBalatroCatalogCards = BALATRO_CARDS.length;

  return {
    totalCopies: countedCopies,
    uniqueCards: uniqueCardSet.size,
    totalCatalogCards,
    pokemonCount: pokemonSet.size,
    totalPokemonCatalogCards,
    pokemonPikachuCount: pokemonPikachuSet.size,
    balatroCount: balatroSet.size,
    totalBalatroCatalogCards,
    balatroLegendaryCount: balatroLegendarySet.size,
    uniqueFinishes: uniqueFinishSet.size,
    totalFinishes:
      FINISHES.length + SECRET_FINISHES.filter((f) => uniqueFinishSet.has(f.id)).length,
    xenobladeCount: xenobladeSet.size,
    ddlcCount: ddlcSet.size,
    aceAttorneyCount: aceAttorneySet.size,
    hsrCount: hsrSet.size,
    adoCount: adoSet.size,
    umamusumeCount: umamusumeSet.size,
    bioshockCount: bioshockSet.size,
    warframeCount: warframeSet.size,
    matematicasCount: matematicasSet.size,
    vtubersCount: vtubersSet.size,
    fateUbwCount: fateUbwSet.size,
    jigokurakuCount: jigokurakuSet.size,
    hasUmaSpeedLegend,
    hasPatientA,
    fiveFranchiseCount,
    sixFranchiseCount,
    sevenFranchiseCount,
    favoriteFinishes: favoriteSet.size,
    mythicCount: tierCounts['Mítica'] ?? 0,
    prodigiousCount: prodigiousSet.size,
    maxSameCardCopies,
    hasSecretSahur,
    estimatedValue,
    tierCounts,
    uniqueSeriesCount: uniqueSeriesSet.size,
    friendshipFinishCardsCount,
    sealedExclusiveFinishCardsCount,
  };
}

interface AchievementEvalContext {
  stats: CollectionStats;
  optimalSummary?: { optimalCardCount: number; optimalCategoryCount: number };
}

function getCachedOptimalSummary(
  state: CollectorState,
  ctx?: AchievementEvalContext
): { optimalCardCount: number; optimalCategoryCount: number } {
  if (ctx) {
    if (!ctx.optimalSummary) {
      ctx.optimalSummary = getAlbumOptimalSummary(BOOK_SERIES, state.cards, state.albumSlots);
    }
    return ctx.optimalSummary;
  }
  return getAlbumOptimalSummary(BOOK_SERIES, state.cards, state.albumSlots);
}

export function getAchievementProgress(
  state: CollectorState,
  metric: string,
  ctx?: AchievementEvalContext
): number {
  const stats = ctx ? ctx.stats : computeCollectionStats(state.cards);
  switch (metric) {
    case 'packsOpened':
      return state.packsOpened;
    case 'uniqueCards':
      return stats.uniqueCards;
    case 'uniqueFinishes':
      return stats.uniqueFinishes;
    case 'xenobladeCount':
      return stats.xenobladeCount;
    case 'ddlcCount':
      return stats.ddlcCount;
    case 'aceAttorneyCount':
      return stats.aceAttorneyCount;
    case 'hsrCount':
      return stats.hsrCount;
    case 'adoCount':
      return stats.adoCount;
    case 'umamusumeCount':
      return stats.umamusumeCount;
    case 'bioshockCount':
      return stats.bioshockCount;
    case 'warframeCount':
      return stats.warframeCount;
    case 'matematicasCount':
      return stats.matematicasCount;
    case 'vtubersCount':
      return stats.vtubersCount;
    case 'fateUbwCount':
      return stats.fateUbwCount;
    case 'jigokurakuCount':
      return stats.jigokurakuCount;
    case 'pokemonCount':
      return stats.pokemonCount;
    case 'balatroCount':
      return stats.balatroCount;
    case 'balatroLegendaryCount':
      return stats.balatroLegendaryCount;
    case 'balatroUnlocked':
      return state.balatroUnlocked ||
        stats.balatroCount > 0 ||
        state.unlockedAchievements.includes('ach-balatro-jimbo')
        ? 1
        : 0;
    case 'pokemonPikachuCount':
      return stats.pokemonPikachuCount;
    case 'umaSpeedLegendCount':
      return stats.hasUmaSpeedLegend || state.unlockedAchievements.includes('ach-uma-bakushin') ? 1 : 0;
    case 'patientACount':
      return stats.hasPatientA || state.unlockedAchievements.includes('ach-dr-house') ? 1 : 0;
    case 'deepInspectCount':
      return state.deepInspectUsed || state.unlockedAchievements.includes('ach-pixel-peeker') ? 1 : 0;
    case 'fiveFranchiseCount':
      return state.unlockedAchievements.includes('ach-crossover-ilegal')
        ? 5
        : stats.fiveFranchiseCount;
    case 'sixFranchiseCount':
      return state.unlockedAchievements.includes('ach-hexa-crossover')
        ? 6
        : stats.sixFranchiseCount;
    case 'sevenFranchiseCount':
      return state.unlockedAchievements.includes('ach-hepta-crossover')
        ? 7
        : stats.sevenFranchiseCount;
    case 'favoriteFinishes':
      return stats.favoriteFinishes;
    case 'mythicCount':
      return stats.mythicCount;
    case 'albumFilled':
      return Object.values(state.albumSlots).filter(Boolean).length;
    case 'showcaseCount':
      return Math.max(
        state.showcaseSlots.length,
        state.showcaseConfig?.items.length ?? 0
      );
    case 'profileUsernameCustom': {
      if (state.unlockedAchievements.includes('ach-profile-username')) return 1;
      const name = (state.profile?.username ?? '').trim();
      return name.length > 0 && name !== 'Coleccionista' ? 1 : 0;
    }
    case 'profileBioSet': {
      if (state.unlockedAchievements.includes('ach-profile-bio')) return 1;
      return (state.profile?.bio ?? '').trim().length > 0 ? 1 : 0;
    }
    case 'profileAvatarSet': {
      if (state.unlockedAchievements.includes('ach-profile-avatar')) return 1;
      return state.profile?.avatar ? 1 : 0;
    }
    case 'showcaseDecorated': {
      if (state.unlockedAchievements.includes('ach-showcase-first-decor')) return 1;
      const cfg = state.showcaseConfig;
      if (!cfg) return 0;
      const hasCustomMode = cfg.mode !== 'gallery';
      const hasCustomTheme = cfg.theme !== 'obsidian-vault';
      const hasCustomPedestal = cfg.pedestal !== 'endfield';
      const hasStickers = cfg.stickers.length > 0;
      const hasCustomPlaque =
        (cfg.plaqueTitle.trim() !== '' && cfg.plaqueTitle.trim() !== 'Mi Vitrina de Colección') ||
        cfg.plaqueSubtitle.trim() !== '';
      const hasCustomLight =
        cfg.lighting.color !== 'neutral' ||
        cfg.lighting.lightsOff ||
        Math.abs(cfg.lighting.x - 50) > 8 ||
        Math.abs(cfg.lighting.y - 18) > 8 ||
        Math.abs(cfg.lighting.intensity - 70) > 12;
      const hasCustomCardStyling = cfg.items.some(
        (it) =>
          it.caseStyle !== 'onetouch' ||
          it.fastener !== 'none' ||
          Math.abs(it.rotate) > 1 ||
          Boolean(it.caption?.trim())
      );
      return hasCustomMode ||
        hasCustomTheme ||
        hasCustomPedestal ||
        hasStickers ||
        hasCustomPlaque ||
        hasCustomLight ||
        hasCustomCardStyling
        ? 1
        : 0;
    }
    case 'showcaseStickerCount': {
      const floor = state.unlockedAchievements.includes('ach-showcase-stickers') ? 3 : 0;
      return Math.max(floor, state.showcaseConfig?.stickers.length ?? 0);
    }
    case 'showcaseThemeCustomized': {
      if (state.unlockedAchievements.includes('ach-showcase-master')) return 1;
      const cfg = state.showcaseConfig;
      if (!cfg) return 0;
      const hasEnoughCards = cfg.items.length >= 4;
      const hasDecor = cfg.stickers.length >= 2;
      const hasStyle =
        cfg.theme !== 'obsidian-vault' ||
        cfg.mode === 'corkboard' ||
        cfg.lighting.color !== 'neutral' ||
        cfg.pedestal !== 'endfield';
      return hasEnoughCards && hasDecor && hasStyle ? 1 : 0;
    }
    case 'duplicatesSold':
      return state.duplicatesSold;
    case 'tradesCompleted':
      return state.tradesCompleted;
    case 'dailyStreak':
      return state.dailyStreak;
    case 'wildcardFinishesTested': {
      const floor = state.unlockedAchievements.includes('ach-no-cap-21')
        ? 21
        : state.unlockedAchievements.includes('ach-let-him-cook')
        ? 15
        : state.unlockedAchievements.includes('ach-comodin-catador')
        ? 10
        : state.unlockedAchievements.includes('ach-larper-man')
        ? 5
        : 0;
      return Math.max(floor, (state.wildcardFinishesTested ?? []).length);
    }
    case 'secretSahurCount':
      return stats.hasSecretSahur || state.unlockedAchievements.includes('ach-triple-baka') ? 1 : 0;
    case 'totalCards': {
      const floor = state.unlockedAchievements.includes('ach-coleccionista-diogenes')
        ? 250
        : state.unlockedAchievements.includes('ach-bibliotecario-supremo')
        ? 150
        : state.unlockedAchievements.includes('ach-no-touching-grass')
        ? 100
        : state.unlockedAchievements.includes('ach-six-seven')
        ? 67
        : 0;
      return Math.max(floor, stats.totalCopies);
    }
    case 'maxSameCardCopies': {
      const floor = state.unlockedAchievements.includes('ach-la-calva-del-rengoku')
        ? 15
        : state.unlockedAchievements.includes('ach-mismos-juegos')
        ? 10
        : state.unlockedAchievements.includes('ach-whole-house-mad')
        ? 4
        : 0;
      return Math.max(floor, stats.maxSameCardCopies);
    }
    case 'tokensFound':
      return state.unlockedAchievements.includes('ach-el-tokeeen')
        ? Math.max(1, state.tokensFound ?? 0)
        : (state.tokensFound ?? 0);
    case 'inspectorLightFlickerCount':
      return state.inspectorLightFlickered || state.unlockedAchievements.includes('ach-nosferatu')
        ? 1
        : 0;
    case 'forensicModeCount':
      return state.forensicModeUsed || state.unlockedAchievements.includes('ach-forensic-lockin')
        ? 1
        : 0;
    case 'inspectorFlipFidgetCount':
      return state.inspectorFlipFidgetUsed || state.unlockedAchievements.includes('ach-card-flip-fidget')
        ? 1
        : 0;
    case 'albumOptimalCount': {
      const floor = state.unlockedAchievements.includes('ach-aura-farming') ? 5 : 0;
      return Math.max(floor, getCachedOptimalSummary(state, ctx).optimalCardCount);
    }
    case 'albumOptimalCategoryCount': {
      const floor = state.unlockedAchievements.includes('ach-antes-gta6') ? 1 : 0;
      return Math.max(floor, getCachedOptimalSummary(state, ctx).optimalCategoryCount);
    }
    case 'expeditionsCompleted':
      return state.unlockedAchievements.includes('ach-expedition-33')
        ? Math.max(3, state.expeditionsCompleted ?? 0)
        : (state.expeditionsCompleted ?? 0);
    case 'fusionsCompleted':
      return state.unlockedAchievements.includes('ach-chicken-jockey')
        ? Math.max(1, state.fusionsCompleted ?? 0)
        : (state.fusionsCompleted ?? 0);
    case 'prodigiousFusionsCompleted':
      return state.unlockedAchievements.includes('ach-crash-out')
        ? Math.max(1, state.prodigiousFusionsCompleted ?? 0)
        : (state.prodigiousFusionsCompleted ?? 0);
    case 'prodigiousCount':
      return state.unlockedAchievements.includes('ach-absolute-cinema')
        ? Math.max(1, stats.prodigiousCount)
        : stats.prodigiousCount;
    case 'arenaWins':
      return state.arenaWins ?? 0;
    case 'arenaTowerRecord':
      return state.arenaTowerRecord ?? 0;
    case 'arenaCupWins':
      return (state.arenaClaimedCups ?? []).length;
    case 'daglatroRunsWon': {
      const floor = state.unlockedAchievements.includes('ach-daglatro-three-wins')
        ? 3
        : state.unlockedAchievements.includes('ach-daglatro-first-win')
        ? 1
        : 0;
      return Math.max(floor, state.daglatroStats?.runsWon ?? 0);
    }
    case 'daglatroFolioWins':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-folio-win') ? 1 : 0,
        state.daglatroStats?.folioWins ?? 0
      );
    case 'daglatroHighestAnte':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-endless-10') ? 10 : 0,
        state.daglatroStats?.highestAnte ?? 0
      );
    case 'daglatroBestHandScore': {
      const floor = state.unlockedAchievements.includes('ach-daglatro-big-number-brrr')
        ? 1_000_000
        : state.unlockedAchievements.includes('ach-daglatro-score-100k')
        ? 100_000
        : 0;
      return Math.max(floor, state.daglatroStats?.bestHandScore ?? 0);
    }
    case 'daglatroBossesDefeated':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-bosses-12') ? 12 : 0,
        state.daglatroStats?.bossesDefeated ?? 0
      );
    case 'daglatroPlanetsUsed':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-planets-15') ? 15 : 0,
        state.daglatroStats?.planetsUsed ?? 0
      );
    case 'daglatroTarotsUsed':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-tarots-20') ? 20 : 0,
        state.daglatroStats?.tarotsUsed ?? 0
      );
    case 'daglatroGlassBroken':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-glass-cannon') ? 5 : 0,
        state.daglatroStats?.glassBroken ?? 0
      );
    case 'daglatroBlindsSkipped':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-skip-addict') ? 10 : 0,
        state.daglatroStats?.blindsSkipped ?? 0
      );
    case 'daglatroMaxMoney':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-rich-ante') ? 100 : 0,
        state.daglatroStats?.maxMoney ?? 0
      );
    case 'daglatroWheelNopes':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-wheel-nope') ? 3 : 0,
        state.daglatroStats?.wheelNopes ?? 0
      );
    case 'daglatroRoyalFlushPlayed':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-royal-flush') ? 1 : 0,
        state.daglatroStats?.royalFlushPlayed ?? 0
      );
    case 'daglatroSecretHandsPlayed':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-secret-hand') ? 1 : 0,
        state.daglatroStats?.secretHandsPlayed ?? 0
      );
    case 'daglatroNoDiscardBossWins':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-no-discard-boss') ? 1 : 0,
        state.daglatroStats?.noDiscardBossWins ?? 0
      );
    case 'daglatroThinDeckWins':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-minimalist-win') ? 1 : 0,
        state.daglatroStats?.thinDeckWins ?? 0
      );
    case 'daglatroCrossoverJokerWins':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-multiverse-win') ? 1 : 0,
        state.daglatroStats?.crossoverJokerWins ?? 0
      );
    case 'daglatroFullHouseMadWins':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-full-house-mad') ? 1 : 0,
        state.daglatroStats?.fullHouseMadWins ?? 0
      );
    case 'daglatroHighCardWins':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-high-card-enjoyer') ? 1 : 0,
        state.daglatroStats?.highCardWins ?? 0
      );
    case 'daglatroFlushWins':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-flush-brainrot') ? 1 : 0,
        state.daglatroStats?.flushWins ?? 0
      );
    case 'daglatroPairWins':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-pair-enjoyer') ? 1 : 0,
        state.daglatroStats?.pairWins ?? 0
      );
    case 'highTierCardsCount': {
      const highTierTotal =
        (stats.tierCounts['Rara'] ?? 0) +
        (stats.tierCounts['Ultra Rara'] ?? 0) +
        (stats.tierCounts['Mítica'] ?? 0);
      return state.unlockedAchievements.includes('ach-unlimited-foil-works')
        ? Math.max(20, highTierTotal)
        : highTierTotal;
    }
    case 'estimatedValue':
      return state.unlockedAchievements.includes('ach-impuestos-hacienda')
        ? Math.max(1000, stats.estimatedValue)
        : stats.estimatedValue;
    case 'daglatroSmileyAcquired':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-ask-me-anything') ? 1 : 0,
        state.daglatroStats?.smileyFaceAcquired ?? 0
      );
    case 'daglatroSmileyWins':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-its-verity') ? 1 : 0,
        state.daglatroStats?.smileyFaceWins ?? 0
      );
    case 'daglatroBrokeWins':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-broke-run') ? 1 : 0,
        state.daglatroStats?.brokeWins ?? 0
      );
    case 'daglatroMaxJokersHeld':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-joker-hoarder') ? 6 : 0,
        state.daglatroStats?.maxJokersHeld ?? 0
      );
    case 'daglatroFiveOfAKindPlayed':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-five-of-a-kind') ? 1 : 0,
        state.daglatroStats?.fiveOfAKindPlayed ?? 0
      );
    case 'daglatroFlushHousePlayed':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-flush-house') ? 1 : 0,
        state.daglatroStats?.flushHousePlayed ?? 0
      );
    case 'daglatroFlushFivePlayed':
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-flush-five') ? 1 : 0,
        state.daglatroStats?.flushFivePlayed ?? 0
      );
    case 'daglatroAllSecretHandsPlayed': {
      const ds = state.daglatroStats;
      const count =
        ((ds?.fiveOfAKindPlayed ?? 0) > 0 ? 1 : 0) +
        ((ds?.flushHousePlayed ?? 0) > 0 ? 1 : 0) +
        ((ds?.flushFivePlayed ?? 0) > 0 ? 1 : 0);
      return Math.max(
        state.unlockedAchievements.includes('ach-daglatro-all-secret-hands') ? 3 : 0,
        count
      );
    }
    case 'socialFriendsCount': {
      const floor = state.unlockedAchievements.includes('ach-social-squad-3')
        ? 3
        : state.unlockedAchievements.includes('ach-social-first-friend')
        ? 1
        : 0;
      return Math.max(floor, state.socialSnapshot?.friendsCount ?? 0);
    }
    case 'socialGiftsSent': {
      const floor = state.unlockedAchievements.includes('ach-social-gift-1') ? 1 : 0;
      return Math.max(
        floor,
        state.socialSnapshot?.friendGiftsSent ?? 0,
        state.profile?.friendGiftsSent ?? 0,
        (state.profile?.friendGiftStreak ?? 0) > 0 ? 1 : 0
      );
    }
    case 'socialMaxGiftStreak': {
      const floor = state.unlockedAchievements.includes('ach-social-gift-streak-3') ? 3 : 0;
      return Math.max(
        floor,
        state.socialSnapshot?.maxGiftStreak ?? 0,
        state.profile?.friendGiftStreak ?? 0
      );
    }
    case 'socialGiftsOpened': {
      const floor = state.unlockedAchievements.includes('ach-social-gift-open-3') ? 3 : 0;
      return Math.max(
        floor,
        state.socialSnapshot?.friendGiftsOpened ?? 0,
        state.profile?.friendGiftsOpened ?? 0
      );
    }
    case 'socialGuestbookSent': {
      const floor = state.unlockedAchievements.includes('ach-social-guestbook-1') ? 1 : 0;
      return Math.max(
        floor,
        state.socialSnapshot?.guestbookNotesSent ?? 0,
        state.profile?.guestbookNotesSent ?? 0
      );
    }
    case 'socialReactionsTotal': {
      const floor = state.unlockedAchievements.includes('ach-social-reactions-5') ? 5 : 0;
      return Math.max(
        floor,
        state.socialSnapshot?.reactionsSentTotal ?? 0,
        state.profile?.reactionsSent ?? 0
      );
    }
    case 'socialCoopCards': {
      const floor = state.unlockedAchievements.includes('ach-social-coop-card') ? 1 : 0;
      return Math.max(floor, state.socialSnapshot?.coopCardsCount ?? 0);
    }
    case 'socialMissionsClaimed': {
      const floor = state.unlockedAchievements.includes('ach-social-missions-3') ? 3 : 0;
      return Math.max(floor, state.socialSnapshot?.missionsClaimedCount ?? 0);
    }
    case 'socialSealsStamped': {
      const floor = state.unlockedAchievements.includes('ach-social-seal-stamp') ? 1 : 0;
      return Math.max(
        floor,
        state.socialSnapshot?.sealsStampedCount ?? 0,
        stats.sealedExclusiveFinishCardsCount
      );
    }
    case 'socialExploreCount': {
      const floor = state.unlockedAchievements.includes('ach-social-explorer-3') ? 3 : 0;
      return Math.max(
        floor,
        state.socialSnapshot?.exploreCount ?? 0,
        state.profile?.exploreCount ?? 0
      );
    }
    case 'socialTradesCompleted': {
      const floor = state.unlockedAchievements.includes('ach-social-trade-squad') ? 3 : 0;
      return Math.max(floor, state.tradesCompleted);
    }
    case 'menuThemeToggleCount': {
      const floor = state.unlockedAchievements.includes('ach-menu-theme-rave') ? 6 : 0;
      return Math.max(floor, state.menuFunStats?.themeToggleCount ?? 0);
    }
    case 'menuMuteToggleCount': {
      const floor = state.unlockedAchievements.includes('ach-menu-dj-mute') ? 6 : 0;
      return Math.max(floor, state.menuFunStats?.muteToggleCount ?? 0);
    }
    case 'menuLogoBoopCount': {
      const floor = state.unlockedAchievements.includes('ach-menu-logo-boop') ? 7 : 0;
      return Math.max(floor, state.menuFunStats?.logoBoopCount ?? 0);
    }
    case 'menuNavTabsVisitedCount': {
      const floor = state.unlockedAchievements.includes('ach-menu-indecisive-tab') ? 6 : 0;
      return Math.max(floor, Math.min(6, state.menuFunStats?.rapidNavBestCount ?? 0));
    }
    case 'menuVersionNostalgia': {
      if (state.unlockedAchievements.includes('ach-menu-version-nostalgia')) return 1;
      return state.menuFunStats?.versionHistoryRead && state.menuFunStats?.versionBackdropViewed
        ? 1
        : 0;
    }
    case 'menuCuriousReader': {
      if (state.unlockedAchievements.includes('ach-menu-curious-reader')) return 1;
      return (state.menuFunStats?.creditsReadCount ?? 0) >= 1 &&
        (state.menuFunStats?.helpOpenedCount ?? 0) >= 2
        ? 1
        : 0;
    }
    case 'memeBrokeAfterPacks': {
      if (
        state.unlockedAchievements.includes('ach-meme-broke-zero') ||
        state.menuFunStats?.everBrokeAfterPacks
      ) {
        return 1;
      }
      return state.packsOpened >= 5 && state.coins < 50 ? 1 : 0;
    }
    case 'coinsBalance': {
      const floor = state.unlockedAchievements.includes('ach-meme-wallet-whale') ? 15000 : 0;
      return Math.max(floor, state.coins);
    }
    case 'uniqueSeriesOwnedCount': {
      const floor = state.unlockedAchievements.includes('ach-meme-multiverse-tourist') ? 10 : 0;
      return Math.max(floor, stats.uniqueSeriesCount);
    }
    case 'friendshipFinishCardsCount': {
      const floor = state.unlockedAchievements.includes('ach-meme-friendship-is-magic') ? 3 : 0;
      return Math.max(floor, stats.friendshipFinishCardsCount);
    }
    case 'memeMultiPackUsed': {
      if (
        state.unlockedAchievements.includes('ach-meme-multi-pack-brrr') ||
        state.menuFunStats?.multiPackUsed ||
        state.packsOpened >= 120
      ) {
        return 1;
      }
      return 0;
    }
    default:
      return 0;
  }
}

export type AchievementCategory =
  | 'sobres'
  | 'coleccion'
  | 'acabados'
  | 'archivo'
  | 'social'
  | 'modos'
  | 'humor';

const HUMOR_ACHIEVEMENT_IDS = new Set<string>([
  'ach-larper-man',
  'ach-larpeando-duro',
  'ach-triple-baka',
  'ach-six-seven',
  'ach-whole-house-mad',
  'ach-el-tokeeen',
  'ach-dr-house',
  'ach-pixel-peeker',
  'ach-crossover-ilegal',
  'ach-let-him-cook',
  'ach-no-touching-grass',
  'ach-uma-bakushin',
  'ach-nosferatu',
  'ach-forensic-lockin',
  'ach-card-flip-fidget',
  'ach-aura-farming',
  'ach-antes-gta6',
  'ach-expedition-33',
  'ach-chicken-jockey',
  'ach-absolute-cinema',
  'ach-crash-out',
  'ach-99-gamblers',
  'ach-ram-crisis',
  'ach-mismos-juegos',
  'ach-no-cap-21',
  'ach-frame-mogging',
  'ach-masoneria-secret',
  'ach-un-asunto-apestoso',
  'ach-unlimited-foil-works',
  'ach-impuestos-hacienda',
  'ach-la-calva-del-rengoku',
  'ach-bibliotecario-supremo',
  'ach-coleccionista-diogenes',
  'ach-comodin-catador',
  'ach-tres-tristes-sobres',
  'ach-daglatro-ask-me-anything',
  'ach-daglatro-its-verity',
  'ach-daglatro-full-house-mad',
  'ach-daglatro-high-card-enjoyer',
  'ach-daglatro-flush-brainrot',
  'ach-daglatro-pair-enjoyer',
  'ach-daglatro-big-number-brrr',
  'ach-daglatro-glass-cannon',
  'ach-daglatro-skip-addict',
  'ach-daglatro-rich-ante',
  'ach-daglatro-secret-hand',
  'ach-daglatro-wheel-nope',
  'ach-daglatro-broke-run',
  'ach-daglatro-joker-hoarder',
  'ach-menu-theme-rave',
  'ach-menu-dj-mute',
  'ach-menu-logo-boop',
  'ach-menu-indecisive-tab',
  'ach-menu-version-nostalgia',
  'ach-menu-curious-reader',
  'ach-meme-broke-zero',
  'ach-meme-wallet-whale',
  'ach-meme-multiverse-tourist',
  'ach-meme-friendship-is-magic',
  'ach-meme-multi-pack-brrr',
  'ach-meme-dupes-vendor',
]);

export function getAchievementCategory(ach: { id: string; metric: string }): AchievementCategory {
  if (HUMOR_ACHIEVEMENT_IDS.has(ach.id)) return 'humor';
  if (ach.metric.startsWith('social')) {
    return 'social';
  }
  if (ach.metric.startsWith('daglatro') || ach.metric.startsWith('arena') || ach.metric === 'balatroUnlocked') {
    return 'modos';
  }
  if (ach.metric === 'packsOpened' || ach.metric === 'tokensFound') {
    return 'sobres';
  }
  if (
    ach.metric === 'uniqueFinishes' ||
    ach.metric === 'mythicCount' ||
    ach.metric === 'highTierCardsCount' ||
    ach.metric === 'prodigiousCount' ||
    ach.metric === 'wildcardFinishesTested' ||
    ach.metric === 'deepInspectCount' ||
    ach.metric === 'inspectorLightFlickerCount' ||
    ach.metric === 'forensicModeCount' ||
    ach.metric === 'inspectorFlipFidgetCount'
  ) {
    return 'acabados';
  }
  if (
    ach.metric.startsWith('album') ||
    ach.metric === 'showcaseCount' ||
    ach.metric === 'duplicatesSold' ||
    ach.metric === 'tradesCompleted' ||
    ach.metric === 'dailyStreak' ||
    ach.metric === 'expeditionsCompleted' ||
    ach.metric === 'fusionsCompleted' ||
    ach.metric === 'prodigiousFusionsCompleted' ||
    ach.metric === 'profileUsernameCustom' ||
    ach.metric === 'profileBioSet' ||
    ach.metric === 'profileAvatarSet' ||
    ach.metric === 'showcaseDecorated' ||
    ach.metric === 'showcaseStickerCount' ||
    ach.metric === 'showcaseThemeCustomized'
  ) {
    return 'archivo';
  }
  return 'coleccion';
}

export function evaluateNewAchievements(state: CollectorState): string[] {
  const unlocked = new Set(state.unlockedAchievements);
  const newlyUnlocked: string[] = [];
  const ctx: AchievementEvalContext = { stats: computeCollectionStats(state.cards) };

  for (const ach of ACHIEVEMENTS) {
    if (unlocked.has(ach.id)) continue;
    const progress = getAchievementProgress(state, ach.metric, ctx);
    if (progress >= ach.target) {
      newlyUnlocked.push(ach.id);
    }
  }

  return newlyUnlocked;
}

export function getUnclaimedAchievements(state: CollectorState): string[] {
  const unlocked = new Set(state.unlockedAchievements);
  const claimed = new Set(state.claimedAchievements);
  const ctx: AchievementEvalContext = { stats: computeCollectionStats(state.cards) };
  return ACHIEVEMENTS.filter(
    (ach) =>
      !claimed.has(ach.id) &&
      (unlocked.has(ach.id) || getAchievementProgress(state, ach.metric, ctx) >= ach.target)
  ).map((ach) => ach.id);
}

export function getUnlockedAchievementCount(state: CollectorState): number {
  const unlocked = new Set(state.unlockedAchievements);
  const ctx: AchievementEvalContext = { stats: computeCollectionStats(state.cards) };
  let count = 0;
  for (const ach of ACHIEVEMENTS) {
    if (unlocked.has(ach.id) || getAchievementProgress(state, ach.metric, ctx) >= ach.target) {
      count += 1;
    }
  }
  return count;
}

export function evaluateMilestoneProdigiousCards(
  state: CollectorState,
  rng: () => number = Math.random,
  now = new Date()
): { grantedCardIds: string[]; mintedInstances: OwnedCardInstance[] } {
  const unlockedCount = getUnlockedAchievementCount(state);
  const alreadyGranted = new Set(state.grantedMilestoneCards ?? []);
  const grantedCardIds: string[] = [];
  const mintedInstances: OwnedCardInstance[] = [];

  for (const card of PRODIGIOUS_CARDS) {
    if (typeof card.prodigiousAchievementTarget !== 'number') continue;
    if (unlockedCount < card.prodigiousAchievementTarget) continue;
    if (alreadyGranted.has(card.id)) continue;

    grantedCardIds.push(card.id);
    if (!state.cards.some((c) => c.cardId === card.id)) {
      mintedInstances.push(createCardInstance(card.id, 'lenticular', rng, now));
    }
  }

  return { grantedCardIds, mintedInstances };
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

export function createEmptySocialSnapshot(): Required<NonNullable<CollectorState['socialSnapshot']>> {
  return {
    friendsCount: 0,
    friendGiftsSent: 0,
    friendGiftsOpened: 0,
    maxGiftStreak: 0,
    guestbookNotesSent: 0,
    reactionsSentTotal: 0,
    exploreCount: 0,
    coopCardsCount: 0,
    missionsClaimedCount: 0,
    sealsStampedCount: 0,
  };
}

export const RAPID_NAV_WINDOW_MS = 10_000;

export interface RapidNavVisitEntry {
  tab: string;
  at: number;
}

export function recordRapidNavVisit(
  history: RapidNavVisitEntry[],
  tab: string,
  nowMs: number,
  windowMs: number = RAPID_NAV_WINDOW_MS
): { nextHistory: RapidNavVisitEntry[]; distinctCount: number } {
  const trimmedTab = tab.trim();
  const cutoff = nowMs - windowMs;
  const withinWindow = history.filter(
    (entry) => entry.tab !== trimmedTab && entry.at > cutoff && entry.at <= nowMs
  );
  const nextHistory = trimmedTab ? [...withinWindow, { tab: trimmedTab, at: nowMs }] : withinWindow;
  return {
    nextHistory,
    distinctCount: nextHistory.length,
  };
}

export function createEmptyMenuFunStats(): Required<NonNullable<CollectorState['menuFunStats']>> {
  return {
    themeToggleCount: 0,
    muteToggleCount: 0,
    logoBoopCount: 0,
    versionHistoryRead: false,
    versionBackdropViewed: false,
    navTabsVisited: [],
    rapidNavBestCount: 0,
    creditsReadCount: 0,
    helpOpenedCount: 0,
    everBrokeAfterPacks: false,
    multiPackUsed: false,
  };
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
    packsOpenedByType: {},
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
    deepInspectUsed: false,
    tokensFound: 0,
    goldenEventNextTokens: GOLDEN_EVENT_TOKEN_INTERVAL,
    wildcardFinishesTested: [],
    inspectorLightFlickered: false,
    forensicModeUsed: false,
    inspectorFlipFidgetUsed: false,
    expeditionsCompleted: 0,
    fusionsCompleted: 0,
    prodigiousFusionsCompleted: 0,
    grantedMilestoneCards: [],
    arenaWins: 0,
    arenaTowerRecord: 0,
    arenaClaimedCups: [],
    arenaTutorialCompleted: false,
    daglatroTutorialCompleted: false,
    daglatroMusicPromptSeen: false,
    daglatroMusicEnabled: false,
    jimboBalatroIntroSeen: false,
    balatroUnlocked: false,
    jimboBaselinePacks: null,
    unlockedBalatroJokerIds: [],
    marketLockedKeys: [],
    seenFeatureUnlocks: [],
    daglatroStats: createEmptyDaglatroStats(),
    favoriteCardInstanceIds: [],
    socialSnapshot: createEmptySocialSnapshot(),
    menuFunStats: createEmptyMenuFunStats(),
  };
}

export const PABLERICHI_GIFT_CARD_ID = 'prod-pablerichi-umbra';

export function isSecretPablerichiCode(raw: string): boolean {
  return raw.trim().toLowerCase() === 'pablerichi-umbra';
}

export const PAOLITA_GIFT_CARD_ID = 'prod-paolita-draculaura';

export function isSecretPaolitaCode(raw: string): boolean {
  return raw.trim().toLowerCase() === 'paolita-draculaura';
}
