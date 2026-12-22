import {
  ALL_JOKER_SPECS,
  ANTE_BASE_CHIPS,
  ANTE_BASE_CHIPS_GREEN,
  ANTE_BASE_CHIPS_PURPLE,
  BIG_BLIND_ICON_URL,
  BOOSTER_PACK_MAP,
  BOOSTER_PACK_SPECS,
  BOSS_BLINDS,
  BOSS_BLIND_MAP,
  DAGLATRO_DECK_MAP,
  getStakeOrder,
  STAKE_MAP,
  EDITION_SPECS,
  ENHANCEMENT_SPECS,
  getAnyJokerSpec,
  JOKER_MAP,
  JOKER_SPECS,
  PLANET_CARDS,
  PLANET_MAP,
  POKER_HAND_ORDER,
  POKER_HAND_SPECS,
  SEAL_SPECS,
  SKIP_TAG_MAP,
  SKIP_TAG_SPECS,
  SMALL_BLIND_ICON_URL,
  SPECTRAL_CARDS,
  SPECTRAL_MAP,
  TAROT_CARDS,
  TAROT_MAP,
  VOUCHERS,
  VOUCHER_MAP,
  type BoosterPackId,
  type BoosterPackSpec,
  type BossBlindId,
  type BossBlindSpec,
  type CardEdition,
  type CardEnhancement,
  type CardSeal,
  type DaglatroDeckId,
  type DaglatroMode,
  type JokerSpec,
  type PlanetId,
  type PlayingCardEdition,
  type PokerHandName,
  type Rank,
  type SkipTagActivation,
  type SkipTagId,
  type SkipTagSpec,
  type SpectralId,
  type StakeId,
  type Suit,
  type TarotId,
  type VoucherId,
} from '../data/daglatroCatalog';
import {
  isPrimeWarframeId,
  resolveWarframeRuleId,
} from '../data/warframeJokers';
import { HONKAI_STANDARD_JOKER_COUNT } from '../data/honkaiJokers';
import type { DaglatroAchievementStats } from '../types/cards';

export {
  SKIP_TAG_SPECS,
  SKIP_TAG_MAP,
  isPrimeWarframeId,
  resolveWarframeRuleId,
  type SkipTagId,
  type SkipTagSpec,
  type SkipTagActivation,
};

export type RngFn = () => number;

export type BlindType = 'small' | 'big' | 'boss';

export type DaglatroPhase =
  | 'blind_select'
  | 'playing'
  | 'cash_out'
  | 'shop'
  | 'booster_open'
  | 'victory'
  | 'game_over';

export interface PlayingCard {
  id: string;
  suit: Suit;
  rank: Rank;
  extraChips: number;
  edition?: PlayingCardEdition;
  enhancement?: CardEnhancement;
  seal?: CardSeal;
  faceDown?: boolean;
}

export interface ActiveJoker {
  instanceId: string;
  jokerId: string;
  edition?: CardEdition;
  bonusChips: number;
  bonusMult: number;
  xMult: number;
  sellBonus: number;
  counter: number;
  roundsLeft: number | null;
  handsLeft: number | null;
  targetSuit: Suit;
  targetRank: Rank;
  targetHand: PokerHandName;
  disabledForHand: boolean;
  faceDown: boolean;
  midasTriggeredThisRound: boolean;
  eternal?: boolean;
  perishableRoundsLeft?: number | null;
  rental?: boolean;
}

export type ConsumableInstance =
  | {
      instanceId: string;
      kind: 'planet';
      planetId: PlanetId;
      sellBonus: number;
      negativeCopy?: boolean;
    }
  | {
      instanceId: string;
      kind: 'tarot';
      tarotId: TarotId;
      sellBonus: number;
      negativeCopy?: boolean;
    }
  | {
      instanceId: string;
      kind: 'spectral';
      spectralId: SpectralId;
      sellBonus: number;
      negativeCopy?: boolean;
    };

export interface HandLevelState {
  level: number;
  timesPlayed: number;
}

export type ShopOfferItem =
  | {
      offerId: string;
      kind: 'joker';
      jokerId: string;
      edition?: CardEdition;
      eternal?: boolean;
      perishableRoundsLeft?: number | null;
      rental?: boolean;
      cost: number;
      sold: boolean;
    }
  | {
      offerId: string;
      kind: 'planet';
      planetId: PlanetId;
      cost: number;
      sold: boolean;
    }
  | {
      offerId: string;
      kind: 'tarot';
      tarotId: TarotId;
      cost: number;
      sold: boolean;
    }
  | {
      offerId: string;
      kind: 'spectral';
      spectralId: SpectralId;
      cost: number;
      sold: boolean;
    }
  | {
      offerId: string;
      kind: 'playing_card';
      card: PlayingCard;
      cost: number;
      sold: boolean;
    };

export interface ShopPackSlot {
  slotId: string;
  packId: BoosterPackId;
  cost: number;
  opened: boolean;
}

export type BoosterOption =
  | {
      optionId: string;
      kind: 'joker';
      jokerId: string;
      edition?: CardEdition;
      eternal?: boolean;
      perishableRoundsLeft?: number | null;
      rental?: boolean;
    }
  | { optionId: string; kind: 'planet'; planetId: PlanetId }
  | { optionId: string; kind: 'tarot'; tarotId: TarotId }
  | { optionId: string; kind: 'spectral'; spectralId: SpectralId }
  | { optionId: string; kind: 'playing_card'; card: PlayingCard };

export interface OpenedBoosterState {
  packId: BoosterPackId;
  picksRemaining: number;
  options: BoosterOption[];
  packHand?: PlayingCard[];
}

export interface CashOutBreakdown {
  blindName: string;
  blindReward: number;
  remainingHands: number;
  handsBonus: number;
  interestEarned: number;
  interestCap: number;
  jokerPayouts: Array<{ name: string; amount: number }>;
  totalEarned: number;
  baseCoinsEarned: number;
  baseCoinsCredited?: boolean;
}

export interface ConsumableVisualEffect {
  kind: 'tarot' | 'spectral' | 'planet';
  id: string;
  moneyDelta: number;
  destroyedCards: PlayingCard[];
  suitChangedCardIds: string[];
  rankChangedCardIds: string[];
  enhancedCardIds: string[];
  sealedCardIds: string[];
  editionedCardIds: string[];
  copiedFromCardId?: string;
  copiedToCardId?: string;
  addedCardIds: string[];
  targetJokerIds: string[];
  removedJokerIds: string[];
  addedConsumableCount: number;
  handLevelUp?: PokerHandName | 'ALL';
  wheelHit?: boolean;
}

export function calculateBossBaseCoinsReward(ante: number): number {
  const safeAnte = Math.max(1, Math.floor(ante));
  if (safeAnte <= 8) return safeAnte * 200;
  return 1600 + (safeAnte - 8) * 1000;
}

export interface ScoringStepEvent {
  id: string;
  targetType: 'hand' | 'card' | 'joker' | 'boss';
  targetId: string;
  label: string;
  deltaText: string;
  tone: 'chips' | 'mult' | 'xmult' | 'money' | 'rule';
  chipsAfter: number;
  multAfter: number;
  editionTrigger?: CardEdition;
}

export interface JokerTriggerFeedback {
  id: string;
  jokerInstanceId: string;
  label: string;
  deltaText: string;
  tone: 'chips' | 'mult' | 'xmult' | 'money' | 'rule';
}

export interface DiscardCardsResult {
  run: DaglatroRunState;
  triggers: JokerTriggerFeedback[];
}

export interface WheelFortuneResult {
  hit: boolean;
  jokerInstanceId?: string;
  edition?: CardEdition;
}

export interface HandEvaluationResult {
  handName: PokerHandName;
  scoringCardIds: string[];
  baseChips: number;
  baseMult: number;
  level: number;
}

export interface BlindPreviewInfo {
  blindType: BlindType;
  name: string;
  descriptionEs: string;
  targetScore: number;
  reward: number;
  iconUrl: string;
  accentHex: string;
  bossId?: BossBlindId;
}

export interface DaglatroProfileState {
  discoveredJokerIds: string[];
  runsPlayed: number;
  runsWon: number;
  bestScore: number;
  highestAnte: number;
  deckWins?: Partial<Record<DaglatroDeckId, StakeId[]>>;
  highestStakeWon?: number;
}

export interface AnteBlindTagSlot {
  tagId: SkipTagId;
  orbitalHandName?: PokerHandName;
}

export interface PendingSkipTagEntry {
  uid: string;
  tagId: SkipTagId;
  orbitalHandName?: PokerHandName;
}

export interface DaglatroRunState {
  runId: string;
  mode: DaglatroMode;
  deckId?: DaglatroDeckId;
  stakeId?: StakeId;
  ante: number;
  blindType: BlindType;
  phase: DaglatroPhase;
  anteBosses: Record<number, BossBlindId>;
  anteTags: {
    small: AnteBlindTagSlot;
    big: AnteBlindTagSlot;
  };
  pendingTags: PendingSkipTagEntry[];
  queuedFreePackIds: BoosterPackId[];
  boosterReturnPhase: 'shop' | 'blind_select';
  extraVoucherIds: VoucherId[];
  juggleHandSizeBonus: number;
  blindsSkippedCount: number;
  totalDiscardsUnused: number;
  bossDisabled: boolean;
  verdantLeafSatisfied: boolean;
  targetScore: number;
  roundScore: number;
  money: number;
  handsPerRound: number;
  discardsPerRound: number;
  baseHandSize: number;
  handsLeft: number;
  discardsLeft: number;
  handsPlayedThisRound: number;
  discardsUsedThisRound: number;
  playedHandTypesThisRound: PokerHandName[];
  firstHandTypeThisRound: PokerHandName | null;
  playedCardIdsThisAnte: string[];
  forcedCardId: string | null;
  deck: PlayingCard[];
  drawPile: PlayingCard[];
  hand: PlayingCard[];
  discardPile: PlayingCard[];
  jokers: ActiveJoker[];
  consumables: ConsumableInstance[];
  vouchers: VoucherId[];
  activeVoucherId: VoucherId | null;
  ectoplasmUses: number;
  bossRerollsUsedThisAnte: number;
  glassDestroyedCount: number;
  handLevels: Record<PokerHandName, HandLevelState>;
  shopOffers: ShopOfferItem[];
  shopPacks: ShopPackSlot[];
  rerollCost: number;
  freeRerollsRemaining: number;
  nextShopFreeRerollBonus: number;
  openedBooster: OpenedBoosterState | null;
  cashOut: CashOutBreakdown | null;
  lastPlayedScore: number;
  lastPlayedHandName: PokerHandName | null;
  lastScoringEvents: ScoringStepEvent[];
  lastConsumableUsed: { kind: 'planet'; id: PlanetId } | { kind: 'tarot'; id: TarotId } | null;
  tarotsUsedCount: number;
  planetsUsedCount: number;
  uniquePlanetsUsed: PlanetId[];
  cardsDestroyedCount: number;
  destroyedJokersCount: number;
  playedFaceCardThisRound: boolean;
  pendingFireflyEPick: boolean;
  bossesDefeatedCount: number;
  grosMichelExtinct: boolean;
  totalHandsPlayed: number;
  bestHandScore: number;
  statusBanner: string;
  nextUid: number;
}

export const SUITS: readonly Suit[] = ['Spades', 'Hearts', 'Clubs', 'Diamonds'];
export const RANKS: readonly Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
export const MAX_JOKER_SLOTS = 5;
export const MAX_CONSUMABLE_SLOTS = 2;

export function createDefaultDaglatroProfile(): DaglatroProfileState {
  return {
    discoveredJokerIds: [],
    runsPlayed: 0,
    runsWon: 0,
    bestScore: 0,
    highestAnte: 1,
    deckWins: {},
    highestStakeWon: 0,
  };
}

export function formatRankLabel(rank: Rank): string {
  if (rank === 14) return 'A';
  if (rank === 13) return 'K';
  if (rank === 12) return 'Q';
  if (rank === 11) return 'J';
  return String(rank);
}

export function getSuitSymbol(suit: Suit): string {
  switch (suit) {
    case 'Spades':
      return '♠';
    case 'Hearts':
      return '♥';
    case 'Clubs':
      return '♣';
    case 'Diamonds':
      return '♦';
  }
}

export function getCardChipValue(rank: Rank): number {
  if (rank === 14) return 11;
  if (rank >= 11) return 10;
  return rank;
}

function nextRunUid(run: DaglatroRunState, prefix: string): string {
  run.nextUid += 1;
  return `${prefix}_${run.nextUid}`;
}

export function shuffleArray<T>(items: readonly T[], rng: RngFn = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pickRandom<T>(items: readonly T[], rng: RngFn = Math.random): T {
  const idx = Math.min(items.length - 1, Math.max(0, Math.floor(rng() * items.length)));
  return items[idx];
}

export function createStandardDeck(): PlayingCard[] {
  const deck: PlayingCard[] = [];
  let seq = 1;
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        id: `c_${seq++}`,
        suit,
        rank,
        extraChips: 0,
      });
    }
  }
  return deck;
}

export function createDeckForId(deckId: DaglatroDeckId, rng: RngFn = Math.random): PlayingCard[] {
  if (deckId === 'abandoned') {
    const deck: PlayingCard[] = [];
    let seq = 1;
    const noFaceRanks = RANKS.filter((r) => r < 11 || r > 13);
    for (const suit of SUITS) {
      for (const rank of noFaceRanks) {
        deck.push({ id: `c_${seq++}`, suit, rank, extraChips: 0 });
      }
    }
    return deck;
  }
  if (deckId === 'checkered') {
    const deck: PlayingCard[] = [];
    let seq = 1;
    for (const suit of ['Spades', 'Spades', 'Hearts', 'Hearts'] as const) {
      for (const rank of RANKS) {
        deck.push({ id: `c_${seq++}`, suit, rank, extraChips: 0 });
      }
    }
    return deck;
  }
  if (deckId === 'erratic') {
    const deck: PlayingCard[] = [];
    for (let seq = 1; seq <= 52; seq++) {
      deck.push({
        id: `c_${seq}`,
        suit: pickRandom(SUITS, rng),
        rank: pickRandom(RANKS, rng),
        extraChips: 0,
      });
    }
    return deck;
  }
  return createStandardDeck();
}

export function createInitialHandLevels(): Record<PokerHandName, HandLevelState> {
  return Object.fromEntries(
    POKER_HAND_ORDER.map((name) => [name, { level: 1, timesPlayed: 0 }])
  ) as Record<PokerHandName, HandLevelState>;
}

export function getHandChipsAndMult(
  handName: PokerHandName,
  level: number
): { chips: number; mult: number } {
  const spec = POKER_HAND_SPECS[handName];
  const lvlOffset = Math.max(0, level - 1);
  return {
    chips: spec.baseChips + spec.levelChips * lvlOffset,
    mult: spec.baseMult + spec.levelMult * lvlOffset,
  };
}

function getEffectiveJokerSpecId(jokers: readonly ActiveJoker[], index: number): string | null {
  const visited = new Set<number>();
  let curr: number | null = index;
  while (curr !== null && curr >= 0 && curr < jokers.length) {
    if (visited.has(curr)) return null;
    visited.add(curr);
    const j = jokers[curr];
    if (j.disabledForHand) return null;
    if (j.jokerId === 'bal-123-blueprint') {
      curr = curr + 1 < jokers.length ? curr + 1 : null;
      continue;
    }
    if (j.jokerId === 'bal-138-brainstorm') {
      curr = jokers.length > 0 ? 0 : null;
      continue;
    }
    return j.jokerId;
  }
  return null;
}

function hasRuleJoker(jokers: readonly ActiveJoker[], targetId: string): boolean {
  const normTarget = resolveWarframeRuleId(targetId);
  for (let i = 0; i < jokers.length; i++) {
    if (jokers[i].disabledForHand) continue;
    if (resolveWarframeRuleId(jokers[i].jokerId) === normTarget) return true;
    const copied = getEffectiveJokerSpecId(jokers, i);
    if (copied && resolveWarframeRuleId(copied) === normTarget) return true;
  }
  return false;
}

function countRuleJoker(jokers: readonly ActiveJoker[], targetId: string): number {
  const normTarget = resolveWarframeRuleId(targetId);
  let count = 0;
  for (let i = 0; i < jokers.length; i++) {
    if (jokers[i].disabledForHand) continue;
    const eff = getEffectiveJokerSpecId(jokers, i);
    if (eff && resolveWarframeRuleId(eff) === normTarget) count += 1;
  }
  return count;
}

export function getCardEnhancement(card: Pick<PlayingCard, 'enhancement'>): CardEnhancement {
  return card.enhancement ?? 'none';
}

export function getCardSeal(card: Pick<PlayingCard, 'seal'>): CardSeal {
  return card.seal ?? 'none';
}

export function formatCardLabel(card: Pick<PlayingCard, 'rank' | 'suit' | 'enhancement'>): string {
  if (getCardEnhancement(card) === 'stone') return 'Piedra';
  return `${formatRankLabel(card.rank)}${getSuitSymbol(card.suit)}`;
}

export function getEffectiveRank(card: Pick<PlayingCard, 'rank'>, jokers: readonly ActiveJoker[]): Rank {
  if (hasRuleJoker(jokers, 'hsr-kafka') && (card.rank === 5 || card.rank === 6)) {
    return 7;
  }
  return card.rank;
}

export function isFaceCard(card: PlayingCard, jokers: readonly ActiveJoker[]): boolean {
  if (getCardEnhancement(card) === 'stone') return false;
  const effRank = getEffectiveRank(card, jokers);
  if (effRank >= 11 && effRank <= 13) return true;
  return hasRuleJoker(jokers, 'bal-037-pareidolia');
}

export function cardMatchesSuit(
  card: PlayingCard,
  targetSuit: Suit,
  jokers: readonly ActiveJoker[]
): boolean {
  const enh = getCardEnhancement(card);
  if (enh === 'stone') return false;
  if (enh === 'wild') return true;
  if (card.suit === targetSuit) return true;
  if (!hasRuleJoker(jokers, 'bal-113-smeared-joker')) return false;
  const isRedA = card.suit === 'Hearts' || card.suit === 'Diamonds';
  const isRedB = targetSuit === 'Hearts' || targetSuit === 'Diamonds';
  return isRedA === isRedB;
}

function findStraightIds(
  cards: readonly PlayingCard[],
  neededLen: number,
  allowGap: boolean,
  jokers: readonly ActiveJoker[] = []
): string[] | null {
  const rankable = cards.filter((c) => getCardEnhancement(c) !== 'stone');
  if (rankable.length < neededLen) return null;
  const maxStep = allowGap ? 2 : 1;
  const byRank = new Map<number, PlayingCard>();
  for (const c of rankable) {
    const r = getEffectiveRank(c, jokers);
    if (!byRank.has(r)) {
      byRank.set(r, c);
    }
  }
  const uniqueRanks = Array.from(byRank.keys()).sort((a, b) => b - a);
  if (uniqueRanks.length < neededLen) return null;

  const trySequenceFrom = (startIdx: number, list: number[], rankLookup: Map<number, PlayingCard>): string[] | null => {
    const seq: PlayingCard[] = [rankLookup.get(list[startIdx])!];
    let prev = list[startIdx];
    for (let i = startIdx + 1; i < list.length && seq.length < neededLen; i++) {
      const diff = prev - list[i];
      if (diff >= 1 && diff <= maxStep) {
        seq.push(rankLookup.get(list[i])!);
        prev = list[i];
      }
    }
    return seq.length >= neededLen ? seq.map((c) => c.id) : null;
  };

  for (let i = 0; i < uniqueRanks.length; i++) {
    const found = trySequenceFrom(i, uniqueRanks, byRank);
    if (found) return found;
  }

  // Ace-low straight check (A acts as 1)
  if (byRank.has(14)) {
    const lowMap = new Map<number, PlayingCard>(byRank);
    lowMap.set(1, byRank.get(14)!);
    const lowRanks = Array.from(lowMap.keys())
      .filter((r) => r !== 14)
      .sort((a, b) => b - a);
    for (let i = 0; i < lowRanks.length; i++) {
      const found = trySequenceFrom(i, lowRanks, lowMap);
      if (found) return found;
    }
  }
  return null;
}

function findFlushIds(cards: readonly PlayingCard[], neededLen: number, smeared: boolean): string[] | null {
  const suited = cards.filter((c) => getCardEnhancement(c) !== 'stone');
  if (suited.length < neededLen) return null;

  const buckets: Array<(c: PlayingCard) => boolean> = smeared
    ? [
        (c) => getCardEnhancement(c) === 'wild' || c.suit === 'Hearts' || c.suit === 'Diamonds',
        (c) => getCardEnhancement(c) === 'wild' || c.suit === 'Spades' || c.suit === 'Clubs',
      ]
    : SUITS.map((suit) => (c: PlayingCard) => getCardEnhancement(c) === 'wild' || c.suit === suit);

  for (const matchesBucket of buckets) {
    const arr = suited.filter(matchesBucket);
    if (arr.length >= neededLen) {
      return arr.slice(0, Math.max(neededLen, arr.length)).map((c) => c.id);
    }
  }
  return null;
}

export function evaluatePokerHand(
  playedCards: readonly PlayingCard[],
  jokers: readonly ActiveJoker[] = [],
  handLevels?: Record<PokerHandName, HandLevelState>
): HandEvaluationResult {
  if (playedCards.length === 0) {
    const base = getHandChipsAndMult('High Card', handLevels?.['High Card']?.level ?? 1);
    return {
      handName: 'High Card',
      scoringCardIds: [],
      baseChips: base.chips,
      baseMult: base.mult,
      level: handLevels?.['High Card']?.level ?? 1,
    };
  }

  const fourFingers = hasRuleJoker(jokers, 'bal-018-four-fingers');
  const shortcut = hasRuleJoker(jokers, 'bal-069-shortcut');
  const smeared = hasRuleJoker(jokers, 'bal-113-smeared-joker');
  const splash = hasRuleJoker(jokers, 'bal-052-splash');

  const rankableCards = playedCards.filter((c) => getCardEnhancement(c) !== 'stone');
  const reqLen = fourFingers ? 4 : 5;
  const flushIds = findFlushIds(rankableCards, reqLen, smeared);
  const straightIds = findStraightIds(rankableCards, reqLen, shortcut, jokers);

  const rankGroups = new Map<Rank, PlayingCard[]>();
  for (const c of rankableCards) {
    const effRank = getEffectiveRank(c, jokers);
    const arr = rankGroups.get(effRank) ?? [];
    arr.push(c);
    rankGroups.set(effRank, arr);
  }
  const sortedGroups = Array.from(rankGroups.entries()).sort((a, b) => {
    if (b[1].length !== a[1].length) return b[1].length - a[1].length;
    return b[0] - a[0];
  });

  let handName: PokerHandName = 'High Card';
  let scoringSet = new Set<string>();

  const topGroupCards = sortedGroups[0]?.[1] ?? [];
  const secondGroupCards = sortedGroups[1]?.[1] ?? [];
  const isFiveKind = topGroupCards.length >= 5;
  const fiveKindCards = isFiveKind ? topGroupCards.slice(0, 5) : [];
  const isFlushFive = isFiveKind && findFlushIds(fiveKindCards, 5, smeared) !== null;

  const isFullHouse = topGroupCards.length === 3 && secondGroupCards.length >= 2;
  const fullHouseCards = isFullHouse
    ? [...topGroupCards, ...secondGroupCards.slice(0, 2)]
    : [];
  const isFlushHouse = isFullHouse && findFlushIds(fullHouseCards, 5, smeared) !== null;

  if (isFlushFive) {
    handName = 'Flush Five';
    for (const c of fiveKindCards) scoringSet.add(c.id);
  } else if (isFlushHouse) {
    handName = 'Flush House';
    for (const c of fullHouseCards) scoringSet.add(c.id);
  } else if (isFiveKind) {
    handName = 'Five of a Kind';
    for (const c of fiveKindCards) scoringSet.add(c.id);
  } else if (flushIds && straightIds) {
    const straightCards = rankableCards.filter((c) => straightIds.includes(c.id));
    const ranks = new Set(straightCards.map((c) => getEffectiveRank(c, jokers)));
    const isRoyal = ranks.has(14) && ranks.has(13) && ranks.has(12) && ranks.has(11) && ranks.has(10);
    const flushSet = new Set(flushIds);
    const combinedIds = Array.from(new Set([...flushIds, ...straightIds]));
    const sharedRoyal = isRoyal && flushSet.size >= reqLen;
    handName = sharedRoyal ? 'Royal Flush' : 'Straight Flush';
    scoringSet = new Set(combinedIds);
  } else if (topGroupCards.length >= 4) {
    handName = 'Four of a Kind';
    for (const c of topGroupCards) scoringSet.add(c.id);
  } else if (isFullHouse) {
    handName = 'Full House';
    for (const c of fullHouseCards) scoringSet.add(c.id);
  } else if (flushIds) {
    handName = 'Flush';
    for (const id of flushIds) scoringSet.add(id);
  } else if (straightIds) {
    handName = 'Straight';
    for (const id of straightIds) scoringSet.add(id);
  } else if (topGroupCards.length === 3) {
    handName = 'Three of a Kind';
    for (const c of topGroupCards) scoringSet.add(c.id);
  } else if (topGroupCards.length === 2 && secondGroupCards.length === 2) {
    handName = 'Two Pair';
    for (const c of topGroupCards) scoringSet.add(c.id);
    for (const c of secondGroupCards) scoringSet.add(c.id);
  } else if (topGroupCards.length === 2) {
    handName = 'Pair';
    for (const c of topGroupCards) scoringSet.add(c.id);
  } else {
    handName = 'High Card';
    const highest = [...rankableCards].sort(
      (a, b) => getEffectiveRank(b, jokers) - getEffectiveRank(a, jokers)
    )[0];
    if (highest) scoringSet.add(highest.id);
  }

  // Stone Cards always score if played (up to 5 cards)
  for (const c of playedCards) {
    if (getCardEnhancement(c) === 'stone' || splash) {
      scoringSet.add(c.id);
    }
  }

  // Strictly left-to-right ordering of scoring cards as arranged by the player
  const scoringCardIds = playedCards.filter((c) => scoringSet.has(c.id)).map((c) => c.id);
  const level = handLevels?.[handName]?.level ?? 1;
  const base = getHandChipsAndMult(handName, level);

  return {
    handName,
    scoringCardIds,
    baseChips: base.chips,
    baseMult: base.mult,
    level,
  };
}

export function handContainsSubhand(
  handName: PokerHandName,
  playedCards: readonly PlayingCard[],
  jokers: readonly ActiveJoker[]
): {
  pair: boolean;
  twoPair: boolean;
  threeKind: boolean;
  fourKind: boolean;
  straight: boolean;
  flush: boolean;
} {
  const rankable = playedCards.filter((c) => getCardEnhancement(c) !== 'stone');
  const counts = new Map<Rank, number>();
  for (const c of rankable) {
    const effRank = getEffectiveRank(c, jokers);
    counts.set(effRank, (counts.get(effRank) ?? 0) + 1);
  }
  const vals = Array.from(counts.values()).sort((a, b) => b - a);

  const pair =
    handName === 'Pair' ||
    handName === 'Two Pair' ||
    handName === 'Three of a Kind' ||
    handName === 'Full House' ||
    handName === 'Four of a Kind' ||
    handName === 'Five of a Kind' ||
    handName === 'Flush House' ||
    handName === 'Flush Five' ||
    (vals[0] ?? 0) >= 2;
  const twoPair =
    handName === 'Two Pair' ||
    handName === 'Full House' ||
    handName === 'Flush House' ||
    ((vals[0] ?? 0) >= 2 && (vals[1] ?? 0) >= 2);
  const threeKind =
    handName === 'Three of a Kind' ||
    handName === 'Full House' ||
    handName === 'Four of a Kind' ||
    handName === 'Five of a Kind' ||
    handName === 'Flush House' ||
    handName === 'Flush Five' ||
    (vals[0] ?? 0) >= 3;
  const fourKind =
    handName === 'Four of a Kind' ||
    handName === 'Five of a Kind' ||
    handName === 'Flush Five' ||
    (vals[0] ?? 0) >= 4;
  const fourFingers = hasRuleJoker(jokers, 'bal-018-four-fingers');
  const shortcut = hasRuleJoker(jokers, 'bal-069-shortcut');
  const smeared = hasRuleJoker(jokers, 'bal-113-smeared-joker');
  const reqLen = fourFingers ? 4 : 5;
  const straight =
    handName === 'Straight' ||
    handName === 'Straight Flush' ||
    handName === 'Royal Flush' ||
    findStraightIds(rankable, reqLen, shortcut, jokers) !== null;
  const flush =
    handName === 'Flush' ||
    handName === 'Straight Flush' ||
    handName === 'Royal Flush' ||
    handName === 'Flush House' ||
    handName === 'Flush Five' ||
    findFlushIds(rankable, reqLen, smeared) !== null;

  return { pair, twoPair, threeKind, fourKind, straight, flush };
}

const ENDLESS_ANTE_BASE_CHIPS: readonly number[] = [
  110_000, // Ante 9
  560_000, // Ante 10
  7_200_000, // Ante 11
  300_000_000, // Ante 12
  47_000_000_000, // Ante 13
  29_000_000_000_000, // Ante 14
  77_000_000_000_000_000, // Ante 15
  860_000_000_000_000_000_000, // Ante 16
];

export function getAnteBaseChips(ante: number, stakeId?: StakeId): number {
  const safeAnte = Math.max(1, Math.floor(ante));
  const stakeOrd = getStakeOrder(stakeId);
  const table =
    stakeOrd >= 6
      ? ANTE_BASE_CHIPS_PURPLE
      : stakeOrd >= 3
      ? ANTE_BASE_CHIPS_GREEN
      : ANTE_BASE_CHIPS;
  if (safeAnte <= table.length) {
    return table[safeAnte - 1];
  }
  const endlessIdx = safeAnte - table.length - 1;
  const stakeEndlessMult = stakeOrd >= 6 ? 2.4 : stakeOrd >= 3 ? 1.6 : 1;
  if (endlessIdx < ENDLESS_ANTE_BASE_CHIPS.length) {
    return Math.round(ENDLESS_ANTE_BASE_CHIPS[endlessIdx] * stakeEndlessMult);
  }
  const extraSteps = endlessIdx - ENDLESS_ANTE_BASE_CHIPS.length + 1;
  return Math.round(
    ENDLESS_ANTE_BASE_CHIPS[ENDLESS_ANTE_BASE_CHIPS.length - 1] *
      Math.pow(10, extraSteps * 4.2) *
      stakeEndlessMult
  );
}

export function getActiveBossSpec(run: Pick<DaglatroRunState, 'ante' | 'blindType' | 'anteBosses'>): BossBlindSpec | null {
  if (run.blindType !== 'boss') return null;
  const bossId = run.anteBosses[run.ante];
  return bossId ? BOSS_BLIND_MAP[bossId] ?? null : null;
}

export function getBlindPreview(
  run: Pick<DaglatroRunState, 'ante' | 'blindType' | 'anteBosses'> & {
    deckId?: DaglatroDeckId;
    stakeId?: StakeId;
  }
): BlindPreviewInfo {
  const plasmaMult = run.deckId === 'plasma' ? 2 : 1;
  const baseChips = getAnteBaseChips(run.ante, run.stakeId) * plasmaMult;
  const stakeOrd = getStakeOrder(run.stakeId);
  if (run.blindType === 'small') {
    const noSmallReward = stakeOrd >= 2;
    return {
      blindType: 'small',
      name: 'Small Blind',
      descriptionEs: noSmallReward
        ? 'Red Stake+: Small Blind no otorga dinero de recompensa.'
        : 'Sin efecto de Jefe. Ideal para estabilizar economía y escalar Comodines.',
      targetScore: baseChips,
      reward: noSmallReward ? 0 : 3,
      iconUrl: SMALL_BLIND_ICON_URL,
      accentHex: '#2563EB',
    };
  }
  if (run.blindType === 'big') {
    return {
      blindType: 'big',
      name: 'Big Blind',
      descriptionEs: 'Objetivo 1.5× Chips base. Sin efecto de Jefe.',
      targetScore: Math.round(baseChips * 1.5),
      reward: 4,
      iconUrl: BIG_BLIND_ICON_URL,
      accentHex: '#D97706',
    };
  }
  const boss = getActiveBossSpec(run) ?? BOSS_BLINDS[0];
  return {
    blindType: 'boss',
    name: boss.name,
    descriptionEs: boss.descriptionEs,
    targetScore: Math.round(baseChips * boss.scoreMultiplier),
    reward: boss.reward,
    iconUrl: boss.iconUrl,
    accentHex: boss.accentHex,
    bossId: boss.id,
  };
}

export function isCardDebuffed(card: PlayingCard, run: DaglatroRunState): boolean {
  const boss = getActiveBossSpec(run);
  if (!boss || run.bossDisabled) return false;
  if (
    (hasRuleJoker(run.jokers, 'wf-excalibur-umbra') ||
      hasRuleJoker(run.jokers, 'ubw-saber')) &&
    cardMatchesSuit(card, 'Spades', run.jokers)
  ) {
    return false;
  }
  switch (boss.id) {
    case 'the-club':
      return cardMatchesSuit(card, 'Clubs', run.jokers);
    case 'the-goad':
      return cardMatchesSuit(card, 'Spades', run.jokers);
    case 'the-window':
      return cardMatchesSuit(card, 'Diamonds', run.jokers);
    case 'the-head':
      return cardMatchesSuit(card, 'Hearts', run.jokers);
    case 'the-plant':
      return isFaceCard(card, run.jokers);
    case 'the-pillar':
      return run.playedCardIdsThisAnte.includes(card.id);
    case 'verdant-leaf':
      return !run.verdantLeafSatisfied;
    default:
      return false;
  }
}

function getEffectiveHandSize(run: DaglatroRunState): number {
  let size = run.baseHandSize + (run.juggleHandSizeBonus ?? 0);
  for (let i = 0; i < run.jokers.length; i++) {
    const j = run.jokers[i];
    if (j.disabledForHand) continue;
    if (j.jokerId === 'bal-087-juggler') size += 1;
    else if (j.jokerId === 'bal-111-troubadour') size += 2;
    else if (j.jokerId === 'bal-125-merry-andy') size -= 1;
    else if (j.jokerId === 'bal-136-stuntman') size -= 2;
    else if (j.jokerId === 'bal-080-turtle-bean') size += Math.max(0, j.counter);
  }
  const boss = getActiveBossSpec(run);
  if (boss?.id === 'the-manacle' && !run.bossDisabled) {
    size -= 1;
  }
  return Math.max(1, size);
}

export function getEffectiveHandsPerRound(
  run: Pick<DaglatroRunState, 'handsPerRound' | 'jokers'>
): number {
  const marchE = hasRuleJoker(run.jokers, 'hsr-march-7th-e') ? 1 : 0;
  return Math.max(1, run.handsPerRound + marchE);
}

export function getEffectiveDiscardsPerRound(
  run: Pick<DaglatroRunState, 'discardsPerRound' | 'jokers'>
): number {
  const marchE = hasRuleJoker(run.jokers, 'hsr-march-7th-e') ? 1 : 0;
  return Math.max(0, run.discardsPerRound + marchE);
}

function getMinMoneyAllowed(jokers: readonly ActiveJoker[]): number {
  return hasRuleJoker(jokers, 'bal-020-credit-card') ? -20 : 0;
}

export function getJokerEdition(joker: Pick<ActiveJoker, 'edition'>): CardEdition {
  return joker.edition ?? 'base';
}

export function getPlayingCardEdition(card: Pick<PlayingCard, 'edition'>): PlayingCardEdition {
  return card.edition ?? 'base';
}

export function getJokerEditionExtraCost(edition: CardEdition = 'base'): number {
  return EDITION_SPECS[edition]?.extraCost ?? 0;
}

export function hasVoucher(run: Pick<DaglatroRunState, 'vouchers'>, voucherId: VoucherId): boolean {
  return run.vouchers.includes(voucherId);
}

export function getEffectiveShopSlots(run: Pick<DaglatroRunState, 'vouchers'>): number {
  let slots = 2;
  if (hasVoucher(run, 'overstock')) slots += 1;
  if (hasVoucher(run, 'overstock-plus')) slots += 1;
  return slots;
}

export function getEffectiveConsumableSlots(
  run: Pick<DaglatroRunState, 'vouchers'> & { deckId?: DaglatroDeckId }
): number {
  const nebulaPenalty = run.deckId === 'nebula' ? -1 : 0;
  return Math.max(1, MAX_CONSUMABLE_SLOTS + (hasVoucher(run, 'crystal-ball') ? 1 : 0) + nebulaPenalty);
}

export function getShopDiscountMultiplier(run: { vouchers: readonly VoucherId[] }): number {
  if (run.vouchers.includes('liquidation')) return 0.5;
  if (run.vouchers.includes('clearance-sale')) return 0.75;
  return 1;
}

export function applyShopDiscount(baseCost: number, run: { vouchers: readonly VoucherId[] }): number {
  if (baseCost <= 0) return 0;
  return Math.max(1, Math.floor(baseCost * getShopDiscountMultiplier(run)));
}

export function getRerollBaseCost(run: Pick<DaglatroRunState, 'vouchers'>): number {
  let cost = 5;
  if (hasVoucher(run, 'reroll-surplus')) cost -= 2;
  if (hasVoucher(run, 'reroll-glut')) cost -= 2;
  return Math.max(1, cost);
}

export function getEffectiveInterestCap(run: Pick<DaglatroRunState, 'vouchers'>): number {
  if (hasVoucher(run, 'money-tree')) return 20;
  if (hasVoucher(run, 'seed-money')) return 10;
  return 5;
}

export function getEditionRateMultiplier(run: Pick<DaglatroRunState, 'vouchers'>): number {
  if (hasVoucher(run, 'glow-up')) return 4;
  if (hasVoucher(run, 'hone')) return 2;
  return 1;
}

export function getVoucherCost(voucherId: VoucherId, run: Pick<DaglatroRunState, 'vouchers'>): number {
  const spec = VOUCHER_MAP[voucherId];
  return applyShopDiscount(spec?.cost ?? 10, run);
}

export function getPlayingCardShopCost(card: PlayingCard, run: Pick<DaglatroRunState, 'vouchers'>): number {
  const edExtra = getJokerEditionExtraCost(getPlayingCardEdition(card));
  return applyShopDiscount(1 + edExtra, run);
}

export function getJokerSlotLimit(
  jokers: readonly ActiveJoker[],
  vouchers: readonly VoucherId[] = [],
  deckId: DaglatroDeckId = 'standard'
): number {
  const bonusSlotEditions = jokers.filter((j) => {
    const ed = j.edition ?? 'base';
    return ed === 'negative' || ed === 'lenticular';
  }).length;
  const antimatter = vouchers.includes('antimatter') ? 1 : 0;
  const deckBonus = deckId === 'black' ? 1 : deckId === 'painted' ? -1 : 0;
  return Math.max(1, MAX_JOKER_SLOTS + bonusSlotEditions + antimatter + deckBonus);
}

export function rollNaturalJokerEdition(
  rng: RngFn = Math.random,
  allowNegative = true,
  rateMultiplier = 1,
  allowLenticular = false
): CardEdition {
  const roll = rng();
  // Exact Balatro Wiki natural weights: Negative 0.3%, Polychrome 0.3%*M, Holographic 1.4%*M, Foil 2.0%*M, plus subtle Ablaze 0.8%*M
  // On Baraja Lenticular (allowLenticular=true), Lenticular appears naturally (1.5%*M)
  const neg = allowNegative ? 0.003 : 0;
  const lent = allowLenticular ? 0.015 * rateMultiplier : 0;
  const poly = 0.003 * rateMultiplier;
  const holo = 0.014 * rateMultiplier;
  const ablaze = 0.008 * rateMultiplier;
  const foil = 0.02 * rateMultiplier;
  const forjada = 0.005 * rateMultiplier;
  if (roll < neg) return 'negative';
  if (roll < neg + lent) return 'lenticular';
  if (roll < neg + lent + poly) return 'polychrome';
  if (roll < neg + lent + poly + holo) return 'holographic';
  if (roll < neg + lent + poly + holo + ablaze) return 'ablaze';
  if (roll < neg + lent + poly + holo + ablaze + foil) return 'foil';
  if (roll < neg + lent + poly + holo + ablaze + foil + forjada) return 'forjada';
  return 'base';
}

export function rollGuaranteedWarframePrimeEdition(rng: RngFn = Math.random): CardEdition {
  const roll = rng();
  if (roll < 0.06) return 'negative';
  if (roll < 0.22) return 'polychrome';
  if (roll < 0.46) return 'ablaze';
  if (roll < 0.72) return 'holographic';
  return 'foil';
}

export function rollNaturalPlayingCardEdition(
  rng: RngFn = Math.random,
  rateMultiplier = 1
): PlayingCardEdition {
  const roll = rng();
  const poly = 0.003 * rateMultiplier;
  const holo = 0.014 * rateMultiplier;
  const ablaze = 0.008 * rateMultiplier;
  const foil = 0.02 * rateMultiplier;
  const forjada = 0.005 * rateMultiplier;
  if (roll < poly) return 'polychrome';
  if (roll < poly + holo) return 'holographic';
  if (roll < poly + holo + ablaze) return 'ablaze';
  if (roll < poly + holo + ablaze + foil) return 'foil';
  if (roll < poly + holo + ablaze + foil + forjada) return 'forjada';
  return 'base';
}

const NON_NONE_ENHANCEMENTS: readonly CardEnhancement[] = [
  'bonus',
  'mult',
  'wild',
  'glass',
  'steel',
  'stone',
  'gold',
  'lucky',
];
const NON_NONE_SEALS: readonly CardSeal[] = ['red', 'blue', 'gold', 'purple', 'command'];

export function rollGeneratedPlayingCard(
  run: DaglatroRunState,
  rng: RngFn,
  opts: {
    allowEnhancement: boolean;
    allowEdition: boolean;
    allowSeal: boolean;
    forceEnhanced?: boolean;
    forceSeal?: boolean;
    rankPool?: readonly Rank[];
  }
): PlayingCard {
  const ranks = opts.rankPool && opts.rankPool.length > 0 ? opts.rankPool : RANKS;
  const enhancement: CardEnhancement = opts.forceEnhanced
    ? pickRandom(NON_NONE_ENHANCEMENTS, rng)
    : opts.allowEnhancement && rng() < 0.4
    ? pickRandom(NON_NONE_ENHANCEMENTS, rng)
    : 'none';
  const rateMult = getEditionRateMultiplier(run);
  const edition: PlayingCardEdition = opts.allowEdition
    ? rollNaturalPlayingCardEdition(rng, rateMult)
    : 'base';
  const seal: CardSeal = opts.forceSeal
    ? pickRandom(NON_NONE_SEALS, rng)
    : opts.allowSeal && rng() < 0.2
    ? pickRandom(NON_NONE_SEALS, rng)
    : 'none';

  return {
    id: nextRunUid(run, 'c'),
    suit: pickRandom(SUITS, rng),
    rank: pickRandom(ranks, rng),
    extraChips: 0,
    ...(edition !== 'base' ? { edition } : {}),
    ...(enhancement !== 'none' ? { enhancement } : {}),
    ...(seal !== 'none' ? { seal } : {}),
  };
}

export function rollNextAnteVoucher(
  run: Pick<DaglatroRunState, 'vouchers'>,
  rng: RngFn = Math.random
): VoucherId | null {
  const eligible = VOUCHERS.filter(
    (v) => !run.vouchers.includes(v.id) && (!v.requires || run.vouchers.includes(v.requires))
  );
  if (eligible.length === 0) return null;
  return pickRandom(eligible, rng).id;
}

export function rollWheelOfFortuneEdition(rng: RngFn = Math.random): 'foil' | 'holographic' | 'polychrome' {
  // Exact Balatro Wiki weights when Wheel of Fortune succeeds: 50% Foil, 35% Holographic, 15% Polychrome
  const roll = rng();
  if (roll < 0.5) return 'foil';
  if (roll < 0.85) return 'holographic';
  return 'polychrome';
}

export const ETERNAL_INELIGIBLE_JOKER_IDS = new Set<string>([
  'bal-038-gros-michel',
  'bal-061-cavendish',
  'bal-050-ice-cream',
  'bal-080-turtle-bean',
  'bal-097-popcorn',
  'bal-100-ramen',
  'bal-102-seltzer',
  'bal-077-luchador',
  'bal-094-diet-cola',
  'bal-107-mr-bones',
  'bal-137-invisible-joker',
  'hsr-acheron',
  'hsr-the-herta',
]);

export interface JokerStickers {
  eternal?: boolean;
  perishableRoundsLeft?: number | null;
  rental?: boolean;
}

export function rollJokerStickers(
  stakeId: StakeId | undefined,
  jokerId: string,
  rng: RngFn = Math.random
): JokerStickers {
  const order = getStakeOrder(stakeId);
  const stickers: JokerStickers = {};
  if (order < 4) return stickers;
  const canBeEternal = !ETERNAL_INELIGIBLE_JOKER_IDS.has(jokerId);
  if (order >= 7) {
    const r = rng();
    if (r < 0.3 && canBeEternal) {
      stickers.eternal = true;
    } else if (r < 0.6) {
      stickers.perishableRoundsLeft = 5;
    }
  } else if (order >= 4 && canBeEternal && rng() < 0.3) {
    stickers.eternal = true;
  }
  if (order >= 8 && rng() < 0.3) {
    stickers.rental = true;
  }
  return stickers;
}

export function getJokerEffectiveSellValue(joker: ActiveJoker): number {
  if (joker.rental) return 1;
  const spec = getAnyJokerSpec(joker.jokerId);
  const baseCost = spec?.cost ?? 2;
  const totalBuyCost = baseCost + getJokerEditionExtraCost(joker.edition ?? 'base');
  return Math.max(1, Math.floor(totalBuyCost / 2)) + joker.sellBonus;
}

export function getConsumableCost(
  kind: 'planet' | 'tarot' | 'spectral',
  jokers: readonly ActiveJoker[],
  vouchers: readonly VoucherId[] = []
): number {
  if (kind === 'planet' && hasRuleJoker(jokers, 'bal-143-astronomer')) return 0;
  const base = kind === 'spectral' ? 4 : 3;
  return applyShopDiscount(base, { vouchers });
}

export function getPackCost(
  packId: BoosterPackId,
  jokers: readonly ActiveJoker[],
  vouchers: readonly VoucherId[] = []
): number {
  const spec = BOOSTER_PACK_MAP[packId];
  if (spec.kind === 'celestial' && hasRuleJoker(jokers, 'bal-143-astronomer')) return 0;
  return applyShopDiscount(spec.cost, { vouchers });
}

const STANDARD_POKER_HANDS = POKER_HAND_ORDER.filter((h) => !POKER_HAND_SPECS[h].isSecret);
const TO_DO_LIST_HAND_POOL = STANDARD_POKER_HANDS.filter(
  (h) => h !== 'Royal Flush' && h !== 'Straight Flush' && h !== 'Four of a Kind'
);

export function isPlanetUnlockedForRun(
  run: Pick<DaglatroRunState, 'handLevels'>,
  planetId: PlanetId
): boolean {
  const spec = PLANET_MAP[planetId];
  if (!spec) return false;
  if (!spec.secretHand) return true;
  return (run.handLevels[spec.secretHand]?.timesPlayed ?? 0) > 0;
}

export function getEligiblePlanetsForRun(run: Pick<DaglatroRunState, 'handLevels'>) {
  return PLANET_CARDS.filter((p) => isPlanetUnlockedForRun(run, p.id));
}

export function createActiveJoker(
  run: DaglatroRunState,
  jokerId: string,
  rng: RngFn = Math.random,
  edition: CardEdition = 'base',
  stickers?: JokerStickers
): ActiveJoker {
  const spec = getAnyJokerSpec(jokerId) ?? JOKER_SPECS[0];
  let bonusChips = 0;
  let bonusMult = 0;
  let xMult = 1;
  let counter = 0;
  let roundsLeft: number | null = null;
  let handsLeft: number | null = null;

  if (spec.id === 'bal-025-loyalty-card') counter = 5;
  else if (spec.id === 'bal-050-ice-cream') bonusChips = 100;
  else if (spec.id === 'bal-080-turtle-bean') counter = 5;
  else if (spec.id === 'bal-097-popcorn') bonusMult = 20;
  else if (spec.id === 'bal-100-ramen') xMult = 2;
  else if (spec.id === 'bal-102-seltzer') handsLeft = 10;
  else if (spec.id === 'bal-074-rocket') counter = 1; // $1 base payout
  else if (spec.id === 'bal-148-yorick') counter = 23; // 23 discards remaining per X1
  else if (spec.id === 'bal-137-invisible-joker') counter = 0; // rounds waited (target 2)
  else if (resolveWarframeRuleId(spec.id) === 'wf-excalibur-umbra') xMult = 1.5;
  else if (resolveWarframeRuleId(spec.id) === 'wf-stalker') xMult = 1;
  else if (spec.id === 'hsr-acheron') roundsLeft = 1;
  else if (spec.id === 'prod-hsr-firefly') {
    bonusChips = 26.7;
    bonusMult = 10;
  } else if (spec.id === 'hsr-phainon') {
    bonusChips = 3;
    bonusMult = 3;
  } else if (spec.id === 'prod-22-de-marzo' && edition === 'base') {
    edition = 'lenticular';
  } else if (spec.id === 'ubw-saber') {
    xMult = 1.4;
  } else if (spec.id === 'ubw-ubw') {
    xMult = 2;
  } else if (spec.id === 'ubw-gilgamesh') {
    xMult = 1.2;
  }

  const created: ActiveJoker = {
    instanceId: nextRunUid(run, 'jk'),
    jokerId: spec.id,
    edition,
    bonusChips,
    bonusMult,
    xMult,
    sellBonus: 0,
    counter,
    roundsLeft,
    handsLeft,
    targetSuit: pickRandom(SUITS, rng),
    targetRank: pickRandom(RANKS, rng),
    targetHand: pickRandom(TO_DO_LIST_HAND_POOL, rng), // Avoid ultra-rare defaults on To Do List
    disabledForHand: stickers?.perishableRoundsLeft === 0,
    faceDown: false,
    midasTriggeredThisRound: false,
  };
  if (stickers?.eternal) created.eternal = true;
  if (stickers?.perishableRoundsLeft !== undefined && stickers.perishableRoundsLeft !== null) {
    created.perishableRoundsLeft = stickers.perishableRoundsLeft;
  }
  if (stickers?.rental) created.rental = true;
  return created;
}

export function createConsumable(
  run: DaglatroRunState,
  kind: 'planet' | 'tarot' | 'spectral',
  id: PlanetId | TarotId | SpectralId,
  negativeCopy = false
): ConsumableInstance {
  if (kind === 'planet') {
    return {
      instanceId: nextRunUid(run, 'pl'),
      kind: 'planet',
      planetId: id as PlanetId,
      sellBonus: 0,
      negativeCopy,
    };
  }
  if (kind === 'spectral') {
    return {
      instanceId: nextRunUid(run, 'sp'),
      kind: 'spectral',
      spectralId: id as SpectralId,
      sellBonus: 0,
      negativeCopy,
    };
  }
  return {
    instanceId: nextRunUid(run, 'tr'),
    kind: 'tarot',
    tarotId: id as TarotId,
    sellBonus: 0,
    negativeCopy,
  };
}

function canFitConsumable(run: DaglatroRunState): boolean {
  const occupied = run.consumables.filter((c) => !c.negativeCopy).length;
  return occupied < getEffectiveConsumableSlots(run);
}

function rollChance(
  numerator: number,
  denominator: number,
  jokers: readonly ActiveJoker[],
  rng: RngFn,
  isLuckyTrigger = false
): boolean {
  const oopsCount = countRuleJoker(jokers, 'bal-126-oops-all-6s');
  const mult = Math.pow(2, oopsCount);
  const prob = Math.min(1, (numerator * mult) / denominator);
  const hit = rng() < prob;
  if (hit && isLuckyTrigger) {
    for (const j of jokers) {
      if (!j.disabledForHand && j.jokerId === 'bal-091-lucky-cat') {
        j.xMult = Number((j.xMult + 0.25).toFixed(2));
      }
    }
  }
  return hit;
}

function addRandomConsumableIfRoom(
  run: DaglatroRunState,
  kind: 'planet' | 'tarot' | 'spectral' | 'either',
  rng: RngFn
): ConsumableInstance | null {
  if (!canFitConsumable(run)) return null;
  const resolvedKind = kind === 'either' ? (rng() < 0.5 ? 'planet' : 'tarot') : kind;
  let item: ConsumableInstance;
  if (resolvedKind === 'planet') {
    const eligiblePlanets = getEligiblePlanetsForRun(run);
    item = createConsumable(run, 'planet', pickRandom(eligiblePlanets.length > 0 ? eligiblePlanets : PLANET_CARDS, rng).id);
  } else if (resolvedKind === 'spectral') {
    const regularSpectrals = SPECTRAL_CARDS.filter((s) => !s.rareOnly);
    item = createConsumable(run, 'spectral', pickRandom(regularSpectrals, rng).id);
  } else {
    item = createConsumable(run, 'tarot', pickRandom(TAROT_CARDS, rng).id);
  }
  run.consumables.push(item);
  return item;
}

function assignRunBosses(rng: RngFn): Record<number, BossBlindId> {
  const regularBosses = BOSS_BLINDS.filter((b) => !b.isShowdown);
  const showdownBosses = BOSS_BLINDS.filter((b) => b.isShowdown);
  const used = new Set<BossBlindId>();
  const map: Record<number, BossBlindId> = {};

  for (let ante = 1; ante <= 7; ante++) {
    const candidates = regularBosses.filter((b) => b.minAnte <= ante && !used.has(b.id));
    const chosen = candidates.length > 0 ? pickRandom(candidates, rng) : pickRandom(regularBosses, rng);
    used.add(chosen.id);
    map[ante] = chosen.id;
  }
  map[8] = pickRandom(showdownBosses, rng).id;
  return map;
}

function ensureBossAssignedForAnte(
  run: Pick<DaglatroRunState, 'anteBosses'>,
  ante: number,
  rng: RngFn = Math.random
): void {
  if (run.anteBosses[ante]) return;
  const isShowdown = ante > 0 && ante % 8 === 0;
  const pool = BOSS_BLINDS.filter((b) => b.isShowdown === isShowdown);
  const chosen = pickRandom(pool.length > 0 ? pool : BOSS_BLINDS, rng);
  run.anteBosses[ante] = chosen.id;
}

function rollAnteTagsForAnte(
  ante: number,
  rng: RngFn = Math.random
): { small: AnteBlindTagSlot; big: AnteBlindTagSlot } {
  const safeAnte = Math.max(1, Math.floor(ante));
  const pool = SKIP_TAG_SPECS.filter((t) => safeAnte >= t.minAnte);
  const smallSpec = pickRandom(pool.length > 0 ? pool : SKIP_TAG_SPECS, rng);
  const bigCandidates = pool.filter((t) => t.id !== smallSpec.id);
  const bigSpec = pickRandom(bigCandidates.length > 0 ? bigCandidates : pool, rng);
  const makeSlot = (spec: SkipTagSpec): AnteBlindTagSlot => ({
    tagId: spec.id,
    ...(spec.id === 'orbital' ? { orbitalHandName: pickRandom(STANDARD_POKER_HANDS, rng) } : {}),
  });
  return {
    small: makeSlot(smallSpec),
    big: makeSlot(bigSpec),
  };
}

export function createNewRun(
  rng: RngFn = Math.random,
  mode: DaglatroMode = 'normal',
  deckId: DaglatroDeckId = 'standard',
  stakeId: StakeId = 'white',
  folioJokerIds?: string[]
): DaglatroRunState {
  const validDeckId: DaglatroDeckId = deckId in DAGLATRO_DECK_MAP ? deckId : 'standard';
  const validStakeId: StakeId = stakeId in STAKE_MAP ? stakeId : 'white';
  const stakeOrd = getStakeOrder(validStakeId);
  const deck = createDeckForId(validDeckId, rng);
  const startHands = validDeckId === 'blue' ? 5 : validDeckId === 'black' ? 3 : 4;
  const baseDiscards = validDeckId === 'red' ? 4 : 3;
  const startDiscards = Math.max(0, baseDiscards - (stakeOrd >= 5 ? 1 : 0));
  const startMoney = validDeckId === 'yellow' ? 14 : 4;
  const startHandSize = validDeckId === 'painted' ? 10 : 8;
  const startVouchers: VoucherId[] =
    validDeckId === 'magic'
      ? ['crystal-ball']
      : validDeckId === 'nebula'
      ? ['telescope']
      : validDeckId === 'zodiac'
      ? ['tarot-merchant', 'planet-merchant', 'overstock']
      : [];
  const deckSpec = DAGLATRO_DECK_MAP[validDeckId];
  const deckLabel = validDeckId !== 'standard' ? ` · ${deckSpec.name}` : '';
  const stakeLabel = validStakeId !== 'white' ? ` · ${STAKE_MAP[validStakeId].name}` : '';

  const run: DaglatroRunState = {
    runId: `run_${Date.now().toString(36)}_${Math.floor(rng() * 1e6)}`,
    mode,
    deckId: validDeckId,
    stakeId: validStakeId,
    ante: 1,
    blindType: 'small',
    phase: 'blind_select',
    anteBosses: assignRunBosses(rng),
    anteTags: rollAnteTagsForAnte(1, rng),
    pendingTags: [],
    queuedFreePackIds: [],
    boosterReturnPhase: 'blind_select',
    extraVoucherIds: [],
    juggleHandSizeBonus: 0,
    blindsSkippedCount: 0,
    totalDiscardsUnused: 0,
    bossDisabled: false,
    verdantLeafSatisfied: false,
    targetScore: getAnteBaseChips(1, validStakeId) * (validDeckId === 'plasma' ? 2 : 1),
    roundScore: 0,
    money: startMoney,
    handsPerRound: startHands,
    discardsPerRound: startDiscards,
    baseHandSize: startHandSize,
    handsLeft: startHands,
    discardsLeft: startDiscards,
    handsPlayedThisRound: 0,
    discardsUsedThisRound: 0,
    playedHandTypesThisRound: [],
    firstHandTypeThisRound: null,
    playedCardIdsThisAnte: [],
    forcedCardId: null,
    deck,
    drawPile: [],
    hand: [],
    discardPile: [],
    jokers: [],
    consumables: [],
    vouchers: startVouchers,
    activeVoucherId: null,
    ectoplasmUses: 0,
    bossRerollsUsedThisAnte: 0,
    glassDestroyedCount: 0,
    handLevels: createInitialHandLevels(),
    shopOffers: [],
    shopPacks: [],
    rerollCost: 5,
    freeRerollsRemaining: 0,
    nextShopFreeRerollBonus: 0,
    openedBooster: null,
    cashOut: null,
    lastPlayedScore: 0,
    lastPlayedHandName: null,
    lastScoringEvents: [],
    lastConsumableUsed: null,
    tarotsUsedCount: 0,
    planetsUsedCount: 0,
    uniquePlanetsUsed: [],
    cardsDestroyedCount: 0,
    destroyedJokersCount: 0,
    playedFaceCardThisRound: false,
    pendingFireflyEPick: false,
    bossesDefeatedCount: 0,
    grosMichelExtinct: false,
    totalHandsPlayed: 0,
    bestHandScore: 0,
    statusBanner:
      mode === 'folio'
        ? `Ante 1/8 · Elige Blind (Modo Folio)${deckLabel}${stakeLabel}`
        : `Ante 1/8 · Elige Blind${deckLabel}${stakeLabel}`,
    nextUid: 100,
  };

  if (validDeckId === 'magic') {
    run.consumables.push(
      createConsumable(run, 'tarot', 'the-fool'),
      createConsumable(run, 'tarot', 'the-fool')
    );
  } else if (validDeckId === 'ghost') {
    run.consumables.push(createConsumable(run, 'spectral', 'hex'));
  } else if (validDeckId === 'folio') {
    const allFolioSpecs = ALL_JOKER_SPECS.filter(
      (j) =>
        (j.isUmamusume || j.isWarframe || j.isHonkai || j.isFateUbw) &&
        !j.isSecretSurprise &&
        j.rarity !== 'Legendary'
    );
    const unlockedSet = new Set(folioJokerIds ?? []);
    const unlockedPool =
      unlockedSet.size > 0 ? allFolioSpecs.filter((j) => unlockedSet.has(j.id)) : [];
    const starterPool = unlockedPool.length > 0 ? unlockedPool : allFolioSpecs;
    if (starterPool.length > 0) {
      const picked = pickRandom(starterPool, rng);
      const edition = picked.isPrime ? rollGuaranteedWarframePrimeEdition(rng) : 'base';
      run.jokers.push(createActiveJoker(run, picked.id, rng, edition));
    }
  }

  run.activeVoucherId = rollNextAnteVoucher(run, rng);
  return run;
}

export function selectBlindToPlay(
  prevRun: DaglatroRunState,
  rng: RngFn = Math.random
): DaglatroRunState {
  if (prevRun.phase !== 'blind_select') return prevRun;
  return startBlind(prevRun, rng);
}

function drawCardsToHand(
  run: DaglatroRunState,
  targetCount: number,
  rng: RngFn,
  reason: 'initial' | 'after_play' | 'after_discard' | 'exact_count'
): void {
  const boss = getActiveBossSpec(run);
  const bossActive = boss !== null && !run.bossDisabled;

  const pullOne = (): PlayingCard | null => {
    const card = run.drawPile.shift();
    if (!card) return null;
    let faceDown = false;
    if (bossActive && boss) {
      if (boss.id === 'the-house' && reason === 'initial') faceDown = true;
      else if (boss.id === 'the-wheel' && rng() < 0.25) faceDown = true;
      else if (boss.id === 'the-fish' && reason === 'after_play') faceDown = true;
      else if (boss.id === 'the-mark' && isFaceCard(card, run.jokers)) faceDown = true;
    }
    return { ...card, faceDown };
  };

  if (reason === 'exact_count') {
    for (let i = 0; i < targetCount; i++) {
      const c = pullOne();
      if (!c) break;
      run.hand.push(c);
    }
    return;
  }

  while (run.hand.length < targetCount && run.drawPile.length > 0) {
    const c = pullOne();
    if (!c) break;
    run.hand.push(c);
  }
}

function updateCrimsonHeartAndCeruleanBell(run: DaglatroRunState, rng: RngFn, isStartOfRound: boolean): void {
  for (const j of run.jokers) {
    j.disabledForHand = j.perishableRoundsLeft === 0;
  }
  const boss = getActiveBossSpec(run);
  if (!boss || run.bossDisabled) {
    run.forcedCardId = null;
    return;
  }
  if (boss.id === 'crimson-heart' && run.jokers.length > 0) {
    const target = pickRandom(run.jokers, rng);
    target.disabledForHand = true;
  }
  if (boss.id === 'cerulean-bell') {
    const hasExisting = run.forcedCardId && run.hand.some((c) => c.id === run.forcedCardId);
    if ((isStartOfRound || !hasExisting) && run.hand.length > 0) {
      run.forcedCardId = pickRandom(run.hand, rng).id;
    }
  } else {
    run.forcedCardId = null;
  }
}

export function startBlind(prevRun: DaglatroRunState, rng: RngFn = Math.random): DaglatroRunState {
  const run: DaglatroRunState = structuredClone(prevRun);
  run.phase = 'playing';
  run.cashOut = null;
  run.openedBooster = null;
  run.lastScoringEvents = [];
  run.roundScore = 0;
  run.handsPlayedThisRound = 0;
  run.discardsUsedThisRound = 0;
  run.playedHandTypesThisRound = [];
  run.firstHandTypeThisRound = null;
  run.forcedCardId = null;

  // Consume queued Juggle Tags (+3 hand size for this round only)
  const juggleCount = run.pendingTags.filter((t) => t.tagId === 'juggle').length;
  if (juggleCount > 0) {
    run.pendingTags = run.pendingTags.filter((t) => t.tagId !== 'juggle');
  }
  run.juggleHandSizeBonus = juggleCount * 3;

  const boss = getActiveBossSpec(run);
  const chicotActive = hasRuleJoker(run.jokers, 'bal-149-chicot');
  run.bossDisabled = chicotActive;
  run.verdantLeafSatisfied = run.jokers.length === 0 || chicotActive;

  const preview = getBlindPreview(run);
  run.targetScore = preview.targetScore;
  run.handsLeft = getEffectiveHandsPerRound(run);
  run.discardsLeft = getEffectiveDiscardsPerRound(run);
  run.playedFaceCardThisRound = false;
  run.pendingFireflyEPick = false;

  if (boss && !run.bossDisabled) {
    if (boss.id === 'the-water') run.discardsLeft = 0;
    if (boss.id === 'the-needle') run.handsLeft = 1;
  }

  for (const j of run.jokers) {
    j.disabledForHand = j.perishableRoundsLeft === 0;
    j.faceDown = false;
    j.midasTriggeredThisRound = false;
    if (j.jokerId === 'hsr-robin') j.counter = 0;
  }

  // Trigger "When Blind is selected" Jokers left-to-right
  const toDestroyIndexes = new Set<number>();
  for (let i = 0; i < run.jokers.length; i++) {
    const j = run.jokers[i];
    if (toDestroyIndexes.has(i) || j.disabledForHand) continue;
    const eff = getEffectiveJokerSpecId(run.jokers, i);

    if (eff === 'bal-021-ceremonial-dagger') {
      const rightIdx = i + 1;
      if (rightIdx < run.jokers.length && !toDestroyIndexes.has(rightIdx)) {
        const victim = run.jokers[rightIdx];
        if (!victim.eternal) {
          const added = getJokerEffectiveSellValue(victim) * 2;
          j.bonusMult += added;
          toDestroyIndexes.add(rightIdx);
        }
      }
    } else if (eff === 'bal-047-burglar') {
      run.handsLeft += 3;
      run.discardsLeft = 0;
    } else if (eff === 'bal-024-marble-joker') {
      const card: PlayingCard = {
        id: nextRunUid(run, 'c'),
        suit: pickRandom(SUITS, rng),
        rank: pickRandom(RANKS, rng),
        extraChips: 0,
        enhancement: 'stone',
      };
      run.deck.push(card);
      onCardAddedToDeck(run);
    } else if (eff === 'bal-064-madness' && (run.blindType === 'small' || run.blindType === 'big')) {
      j.xMult = Number((j.xMult + 0.5).toFixed(2));
      const candidates = run.jokers
        .map((_, idx) => idx)
        .filter((idx) => idx !== i && !toDestroyIndexes.has(idx) && !run.jokers[idx].eternal);
      if (candidates.length > 0) {
        toDestroyIndexes.add(pickRandom(candidates, rng));
      }
    } else if (eff === 'bal-067-riff-raff') {
      const commonPool = JOKER_SPECS.filter((s) => s.rarity === 'Common');
      for (let k = 0; k < 2; k++) {
        if (run.jokers.length - toDestroyIndexes.size < getJokerSlotLimit(run.jokers, run.vouchers, run.deckId)) {
          const picked = pickRandom(commonPool, rng);
          run.jokers.push(createActiveJoker(run, picked.id, rng));
        }
      }
    } else if (eff === 'bal-142-cartomancer') {
      addRandomConsumableIfRoom(run, 'tarot', rng);
    } else if (eff === 'uma-tazuna-hayakawa') {
      run.discardsLeft += 1;
    }
  }

  if (toDestroyIndexes.size > 0) {
    run.destroyedJokersCount += toDestroyIndexes.size;
    run.jokers = run.jokers.filter((_, idx) => !toDestroyIndexes.has(idx));
  }

  // Amber Acorn: flip face down & shuffle Jokers
  if (boss?.id === 'amber-acorn' && !run.bossDisabled && run.jokers.length > 0) {
    for (const j of run.jokers) j.faceDown = true;
    run.jokers = shuffleArray(run.jokers, rng);
  }

  // Prepare draw pile from deck (strip transient faceDown flag)
  run.drawPile = shuffleArray(
    run.deck.map((c) => ({ ...c, faceDown: false })),
    rng
  );
  run.hand = [];
  run.discardPile = [];

  const handSize = getEffectiveHandSize(run);
  drawCardsToHand(run, handSize, rng, 'initial');

  // Certificate: add random playing card with a random Seal directly to hand & deck
  for (let i = 0; i < run.jokers.length; i++) {
    const eff = getEffectiveJokerSpecId(run.jokers, i);
    if (eff === 'bal-112-certificate') {
      const certCard: PlayingCard = {
        id: nextRunUid(run, 'c'),
        suit: pickRandom(SUITS, rng),
        rank: pickRandom(RANKS, rng),
        extraChips: 0,
        seal: pickRandom(NON_NONE_SEALS, rng),
      };
      run.deck.push({ ...certCard });
      run.hand.push({ ...certCard });
      onCardAddedToDeck(run);
    }
  }

  updateCrimsonHeartAndCeruleanBell(run, rng, true);
  run.statusBanner =
    run.ante > 8
      ? `${preview.name} · Ante ${run.ante} (Infinito)`
      : `${preview.name} · Ante ${run.ante}/8`;
  return run;
}

function onCardAddedToDeck(run: DaglatroRunState): void {
  for (const j of run.jokers) {
    if (!j.disabledForHand && j.jokerId === 'bal-070-hologram') {
      j.xMult = Number((j.xMult + 0.25).toFixed(2));
    }
  }
}

export function reorderHandCards(run: DaglatroRunState, orderedIds: string[]): DaglatroRunState {
  const map = new Map(run.hand.map((c) => [c.id, c]));
  const next: PlayingCard[] = [];
  for (const id of orderedIds) {
    const c = map.get(id);
    if (c) {
      next.push(c);
      map.delete(id);
    }
  }
  for (const c of map.values()) next.push(c);
  return { ...run, hand: next };
}

export function sortHand(run: DaglatroRunState, mode: 'rank' | 'suit'): DaglatroRunState {
  const suitOrder: Record<Suit, number> = { Spades: 0, Hearts: 1, Clubs: 2, Diamonds: 3 };
  const sorted = [...run.hand].sort((a, b) => {
    if (mode === 'rank') {
      if (b.rank !== a.rank) return b.rank - a.rank;
      return suitOrder[a.suit] - suitOrder[b.suit];
    }
    if (suitOrder[a.suit] !== suitOrder[b.suit]) return suitOrder[a.suit] - suitOrder[b.suit];
    return b.rank - a.rank;
  });
  return { ...run, hand: sorted };
}

export function reorderPackHandCards(run: DaglatroRunState, orderedIds: string[]): DaglatroRunState {
  if (!run.openedBooster?.packHand) return run;
  const map = new Map(run.openedBooster.packHand.map((c) => [c.id, c]));
  const next: PlayingCard[] = [];
  for (const id of orderedIds) {
    const c = map.get(id);
    if (c) {
      next.push(c);
      map.delete(id);
    }
  }
  for (const c of map.values()) next.push(c);
  return {
    ...run,
    openedBooster: {
      ...run.openedBooster,
      packHand: next,
    },
  };
}

export function sortPackHand(run: DaglatroRunState, mode: 'rank' | 'suit'): DaglatroRunState {
  if (!run.openedBooster?.packHand) return run;
  const suitOrder: Record<Suit, number> = { Spades: 0, Hearts: 1, Clubs: 2, Diamonds: 3 };
  const sorted = [...run.openedBooster.packHand].sort((a, b) => {
    if (mode === 'rank') {
      if (b.rank !== a.rank) return b.rank - a.rank;
      return suitOrder[a.suit] - suitOrder[b.suit];
    }
    if (suitOrder[a.suit] !== suitOrder[b.suit]) return suitOrder[a.suit] - suitOrder[b.suit];
    return b.rank - a.rank;
  });
  return {
    ...run,
    openedBooster: {
      ...run.openedBooster,
      packHand: sorted,
    },
  };
}

export function reorderJokers(run: DaglatroRunState, orderedInstanceIds: string[]): DaglatroRunState {
  const map = new Map(run.jokers.map((j) => [j.instanceId, j]));
  const next: ActiveJoker[] = [];
  for (const id of orderedInstanceIds) {
    const j = map.get(id);
    if (j) {
      next.push(j);
      map.delete(id);
    }
  }
  for (const j of map.values()) next.push(j);
  return { ...run, jokers: next };
}

export function getMostPlayedHandName(handLevels: Record<PokerHandName, HandLevelState>): PokerHandName | null {
  let maxPlays = 0;
  let winner: PokerHandName | null = null;
  for (const name of POKER_HAND_ORDER) {
    const count = handLevels[name]?.timesPlayed ?? 0;
    if (count > maxPlays) {
      maxPlays = count;
      winner = name;
    }
  }
  return maxPlays > 0 ? winner : null;
}

export function previewSelectedHand(
  run: DaglatroRunState,
  selectedIds: readonly string[]
): HandEvaluationResult & {
  blockedReason: string | null;
  displayChips: number;
  displayMult: number;
} {
  const selectedCards = run.hand.filter((c) => selectedIds.includes(c.id));
  const evalRes = evaluatePokerHand(selectedCards, run.jokers, run.handLevels);
  const boss = getActiveBossSpec(run);
  let blockedReason: string | null = null;
  let displayChips = evalRes.baseChips;
  let displayMult = evalRes.baseMult;

  if (selectedCards.length > 0 && boss && !run.bossDisabled) {
    if (boss.id === 'the-psychic' && selectedCards.length !== 5) {
      blockedReason = 'The Psychic exige jugar exactamente 5 cartas.';
    } else if (boss.id === 'the-eye' && run.playedHandTypesThisRound.includes(evalRes.handName)) {
      blockedReason = `The Eye bloquea repetir ${evalRes.handName} en esta ronda.`;
    } else if (
      boss.id === 'the-mouth' &&
      run.firstHandTypeThisRound &&
      run.firstHandTypeThisRound !== evalRes.handName
    ) {
      blockedReason = `The Mouth solo permite jugar ${run.firstHandTypeThisRound}.`;
    } else if (boss.id === 'the-flint') {
      displayChips = Math.max(1, Math.floor(displayChips / 2));
      displayMult = Math.max(1, Math.floor(displayMult / 2));
    }
  }
  if (blockedReason) {
    displayChips = 0;
    displayMult = 0;
  }

  return {
    ...evalRes,
    blockedReason,
    displayChips,
    displayMult,
  };
}

export type ScoreFireTier = 'none' | 'lethal' | 'overkill' | 'explosion' | 'inferno';

export function getScoreFireMetrics(
  projectedTotalScore: number,
  targetScore: number
): { active: boolean; intensity: number; ratio: number; tier: ScoreFireTier } {
  if (targetScore <= 0 || projectedTotalScore < targetScore) {
    return { active: false, intensity: 0, ratio: 0, tier: 'none' };
  }
  const ratio = projectedTotalScore / targetScore;
  const overkill = Math.max(0, ratio - 1);
  // 0.48 when barely beating Blind -> scales smoothly with log10 overkill up to 2.25
  const intensity = Math.min(2.25, Number((0.48 + Math.log10(1 + overkill * 2.6) * 0.88).toFixed(3)));
  const tier: ScoreFireTier =
    ratio > 20
      ? 'inferno'
      : ratio > 10
      ? 'explosion'
      : intensity >= 1.25
      ? 'overkill'
      : 'lethal';
  return { active: true, intensity, ratio, tier };
}

export function computeSelectionFireScore(
  baseHandChips: number,
  baseHandMult: number
): number {
  return Math.round(Math.max(0, baseHandChips) * Math.max(0, baseHandMult));
}

export function computePlaybackFireScore(
  isSlidingIn: boolean,
  baseHandChips: number,
  baseHandMult: number,
  events: readonly ScoringStepEvent[],
  stepIndex: number,
  handScore: number
): number {
  const baseProduct = Math.round(baseHandChips * baseHandMult);
  if (isSlidingIn) {
    return baseProduct;
  }
  if (stepIndex >= events.length) {
    return handScore;
  }
  const activeEvent = events[stepIndex];
  if (!activeEvent) {
    return baseProduct;
  }
  if (activeEvent.chipsAfter === 0 && activeEvent.multAfter === 0 && activeEvent.targetType === 'joker') {
    return baseProduct;
  }
  return Math.round(activeEvent.chipsAfter * activeEvent.multAfter);
}

export function estimateSelectedHandScore(
  run: DaglatroRunState,
  selectedIds: readonly string[]
): number {
  if (run.phase !== 'playing' || run.handsLeft <= 0 || selectedIds.length === 0) {
    return 0;
  }
  const res = playHand(run, selectedIds, () => 0.999, true);
  return res.handScore;
}

export function playHand(
  prevRun: DaglatroRunState,
  selectedIds: readonly string[],
  rng: RngFn = Math.random,
  conservativeEstimate = false
): { run: DaglatroRunState; events: ScoringStepEvent[]; handScore: number; destroyedCards?: PlayingCard[] } {
  if (prevRun.phase !== 'playing' || prevRun.handsLeft <= 0 || selectedIds.length === 0) {
    return { run: prevRun, events: [], handScore: 0, destroyedCards: [] };
  }

  const run: DaglatroRunState = structuredClone(prevRun);
  // Preserve hand order when extracting played cards
  const selectedSet = new Set(selectedIds);
  const playedCards = run.hand.filter((c) => selectedSet.has(c.id));
  if (playedCards.length === 0) return { run: prevRun, events: [], handScore: 0, destroyedCards: [] };

  if (run.forcedCardId && run.hand.some((c) => c.id === run.forcedCardId) && !selectedSet.has(run.forcedCardId)) {
    return {
      run: { ...prevRun, statusBanner: 'Cerulean Bell: debes incluir la carta marcada en la mano.' },
      events: [],
      handScore: 0,
      destroyedCards: [],
    };
  }

  const isFirstHandOfRound = run.handsPlayedThisRound === 0;
  const isFinalHandOfRound = run.handsLeft === 1;
  run.handsPlayedThisRound += 1;
  run.totalHandsPlayed += 1;
  run.handsLeft -= 1;

  // Evaluate poker hand
  const evalRes = evaluatePokerHand(playedCards, run.jokers, run.handLevels);
  const handName = evalRes.handName;
  const events: ScoringStepEvent[] = [];
  let seq = 1;

  const boss = getActiveBossSpec(run);
  const bossActive = boss !== null && !run.bossDisabled;
  let triggeredBossForMatador = false;

  // Check most played BEFORE incrementing for Obelisk & The Ox
  const priorMostPlayed = getMostPlayedHandName(run.handLevels);

  // Check if hand violates Boss rule
  let handInvalidByBoss = false;
  if (bossActive && boss) {
    if (boss.id === 'the-psychic' && playedCards.length !== 5) {
      handInvalidByBoss = true;
      triggeredBossForMatador = true;
    } else if (boss.id === 'the-eye' && run.playedHandTypesThisRound.includes(handName)) {
      handInvalidByBoss = true;
      triggeredBossForMatador = true;
    } else if (
      boss.id === 'the-mouth' &&
      run.firstHandTypeThisRound !== null &&
      run.firstHandTypeThisRound !== handName
    ) {
      handInvalidByBoss = true;
      triggeredBossForMatador = true;
    }
  }

  if (!run.firstHandTypeThisRound) run.firstHandTypeThisRound = handName;
  if (!run.playedHandTypesThisRound.includes(handName)) {
    run.playedHandTypesThisRound.push(handName);
  }

  // Record play count & face-card played tracking (Sunday)
  run.handLevels[handName].timesPlayed += 1;
  if (playedCards.some((c) => isFaceCard(c, run.jokers))) {
    run.playedFaceCardThisRound = true;
  }

  // Boss: The Tooth (-$1 per card played)
  if (bossActive && boss?.id === 'the-tooth') {
    run.money = Math.max(getMinMoneyAllowed(run.jokers), run.money - playedCards.length);
    triggeredBossForMatador = true;
  }

  // Boss: The Ox ($0 if most played hand)
  if (bossActive && boss?.id === 'the-ox' && priorMostPlayed === handName) {
    run.money = 0;
    triggeredBossForMatador = true;
  }

  // DNA (first hand of round with 1 card -> copy to deck & hand)
  if (isFirstHandOfRound && playedCards.length === 1) {
    for (let i = 0; i < run.jokers.length; i++) {
      const eff = getEffectiveJokerSpecId(run.jokers, i);
      if (eff === 'bal-051-dna') {
        const clone: PlayingCard = {
          ...playedCards[0],
          id: nextRunUid(run, 'c'),
          faceDown: false,
        };
        run.deck.push({ ...clone });
        run.hand.push({ ...clone });
        onCardAddedToDeck(run);
      }
    }
  }

  // Move played cards out of hand
  run.hand = run.hand.filter((c) => !selectedSet.has(c.id));

  // Space Joker: 1 in 4 chance to upgrade played poker hand level before scoring
  for (let i = 0; i < run.jokers.length; i++) {
    const eff = getEffectiveJokerSpecId(run.jokers, i);
    if (eff === 'bal-045-space-joker' && rollChance(1, 4, run.jokers, rng)) {
      run.handLevels[handName].level += 1;
      events.push({
        id: `ev_${seq++}`,
        targetType: 'joker',
        targetId: run.jokers[i].instanceId,
        label: 'Space Joker',
        deltaText: `${handName} Nv.${run.handLevels[handName].level}`,
        tone: 'rule',
        chipsAfter: 0,
        multAfter: 0,
      });
    }
  }

  // Boss: The Arm (-1 level, min 1)
  if (bossActive && boss?.id === 'the-arm' && run.handLevels[handName].level > 1) {
    run.handLevels[handName].level = Math.max(1, run.handLevels[handName].level - 1);
    triggeredBossForMatador = true;
  }

  let chips = 0;
  let mult = 0;
  const shatteredGlassIds = new Set<string>();
  const scoredGlassCards: PlayingCard[] = [];

  if (!handInvalidByBoss) {
    const base = getHandChipsAndMult(handName, run.handLevels[handName].level);
    chips = base.chips;
    mult = base.mult;

    if (bossActive && boss?.id === 'the-flint') {
      chips = Math.max(1, Math.floor(chips / 2));
      mult = Math.max(1, Math.floor(mult / 2));
      triggeredBossForMatador = true;
    }

    events.push({
      id: `ev_${seq++}`,
      targetType: 'hand',
      targetId: handName,
      label: `${handName} (Lv.${run.handLevels[handName].level})`,
      deltaText: `${chips} × ${mult}`,
      tone: 'chips',
      chipsAfter: chips,
      multAfter: mult,
    });

    // STEP 2: Scoring Cards Left-to-Right
    const scoringIdSet = new Set(evalRes.scoringCardIds);
    const scoringCards = playedCards.filter((c) => scoringIdSet.has(c.id));
    const playedNominalSum = playedCards.reduce(
      (sum, c) => (getCardEnhancement(c) === 'stone' ? sum : sum + getCardChipValue(c.rank)),
      0
    );

    // Silver Wolf E: 1/4 chance on first hand of round to convert scoring cards' suit to most common suit in deck (or hand)
    if (isFirstHandOfRound && !conservativeEstimate) {
      for (let jIdx = 0; jIdx < run.jokers.length; jIdx++) {
        const jk = run.jokers[jIdx];
        if (jk.disabledForHand) continue;
        if (getEffectiveJokerSpecId(run.jokers, jIdx) !== 'hsr-silver-wolf-e') continue;
        if (!rollChance(1, 4, run.jokers, rng)) continue;
        const deckCounts: Record<Suit, number> = { Spades: 0, Hearts: 0, Clubs: 0, Diamonds: 0 };
        const handCounts: Record<Suit, number> = { Spades: 0, Hearts: 0, Clubs: 0, Diamonds: 0 };
        for (const dc of run.deck) {
          if (getCardEnhancement(dc) !== 'stone') deckCounts[dc.suit] += 1;
        }
        for (const hc of run.hand) {
          if (getCardEnhancement(hc) !== 'stone') handCounts[hc.suit] += 1;
        }
        const totalDeckSuitCards = SUITS.reduce((s, suit) => s + deckCounts[suit], 0);
        const targetSuit = [...SUITS].sort((a, b) => {
          const primaryA = totalDeckSuitCards > 0 ? deckCounts[a] : handCounts[a];
          const primaryB = totalDeckSuitCards > 0 ? deckCounts[b] : handCounts[b];
          if (primaryB !== primaryA) return primaryB - primaryA;
          if (handCounts[b] !== handCounts[a]) return handCounts[b] - handCounts[a];
          return SUITS.indexOf(a) - SUITS.indexOf(b);
        })[0];
        let convertedAny = false;
        for (const sc of scoringCards) {
          if (getCardEnhancement(sc) === 'stone') continue;
          if (sc.suit !== targetSuit) {
            sc.suit = targetSuit;
            const deckMatch = run.deck.find((d) => d.id === sc.id);
            if (deckMatch) deckMatch.suit = targetSuit;
            convertedAny = true;
          }
        }
        if (convertedAny) {
          events.push({
            id: `ev_${seq++}`,
            targetType: 'joker',
            targetId: jk.instanceId,
            label: getAnyJokerSpec(jk.jokerId)?.name ?? 'Silver Wolf E',
            deltaText: `Palo → ${getSuitSymbol(targetSuit)}`,
            tone: 'rule',
            chipsAfter: chips,
            multAfter: mult,
          });
        }
      }
    }

    let anyFaceScored = false;
    let firstScoringFaceHandled = false;
    let clubScored = false;
    let nonClubScored = false;

    const sockCount = countRuleJoker(run.jokers, 'bal-109-sock-and-buskin');
    const hackCount = countRuleJoker(run.jokers, 'bal-036-hack');
    const chadCount = countRuleJoker(run.jokers, 'bal-115-hanging-chad');
    const duskCount = isFinalHandOfRound ? countRuleJoker(run.jokers, 'bal-028-dusk') : 0;
    const subForRetrigger = handContainsSubhand(handName, playedCards, run.jokers);
    const voltCount = countRuleJoker(run.jokers, 'wf-volt');
    const eishinConditionMet =
      playedCards.length === 5 ||
      handName === 'Pair' ||
      handName === 'Two Pair' ||
      subForRetrigger.straight;
    const eishinRetriggerCount = eishinConditionMet
      ? countRuleJoker(run.jokers, 'uma-eishin-flash')
      : 0;
    const silverWolf999RetriggerCount =
      playedCards.length === 1 && handName === 'High Card'
        ? countRuleJoker(run.jokers, 'prod-hsr-silver-wolf') * 9
        : 0;
    const hasRobinGala = hasRuleJoker(run.jokers, 'hsr-aven-robin-gala');
    const hasSundayGala = hasRuleJoker(run.jokers, 'hsr-aven-sunday-gala');
    const galaSynergy = hasRobinGala && hasSundayGala;
    const hasRobinAngel = hasRuleJoker(run.jokers, 'hsr-aven-robin-angel');
    const hasSundayAngel = hasRuleJoker(run.jokers, 'hsr-aven-sunday-angel');
    const angelSynergy = hasRobinAngel && hasSundayAngel;
    const anyQueenPresent =
      playedCards.some((c) => getCardEnhancement(c) !== 'stone' && getEffectiveRank(c, run.jokers) === 12) ||
      run.hand.some((c) => getCardEnhancement(c) !== 'stone' && getEffectiveRank(c, run.jokers) === 12);
    const umaRamonuDiamondCountByJoker = new Map<number, number>();
    const seltzerCount = run.jokers.reduce((acc, j, idx) => {
      if (j.disabledForHand) return acc;
      const eff = getEffectiveJokerSpecId(run.jokers, idx);
      if (eff === 'bal-102-seltzer') {
        const srcJoker = j.jokerId === 'bal-102-seltzer' ? j : run.jokers.find((x) => x.jokerId === 'bal-102-seltzer');
        if (srcJoker && (srcJoker.handsLeft ?? 0) > 0) return acc + 1;
      }
      return acc;
    }, 0);

    for (let cardIdx = 0; cardIdx < scoringCards.length; cardIdx++) {
      const card = scoringCards[cardIdx];
      const debuffed = isCardDebuffed(card, run);
      if (debuffed) {
        triggeredBossForMatador = true;
        events.push({
          id: `ev_${seq++}`,
          targetType: 'card',
          targetId: card.id,
          label: formatCardLabel(card),
          deltaText: 'Debilitada',
          tone: 'rule',
          chipsAfter: chips,
          multAfter: mult,
        });
        continue;
      }

      if (cardMatchesSuit(card, 'Clubs', run.jokers)) clubScored = true;
      else nonClubScored = true;

      const effCardRank = getEffectiveRank(card, run.jokers);
      let triggers = 1;
      if (getCardSeal(card) === 'red') triggers += 1;
      if (isFaceCard(card, run.jokers)) triggers += sockCount;
      if (getCardEnhancement(card) !== 'stone' && effCardRank >= 2 && effCardRank <= 5) triggers += hackCount;
      if (cardIdx === 0) triggers += chadCount * 2;
      if (cardIdx === scoringCards.length - 1) {
        triggers += voltCount * (run.discardsLeft === 0 ? 2 : 1);
      }
      // Fate: UBW retriggers & Forjada echo
      const ubwBlackCount = scoringCards.filter(
        (c) =>
          !isCardDebuffed(c, run) &&
          (cardMatchesSuit(c, 'Spades', run.jokers) || cardMatchesSuit(c, 'Clubs', run.jokers))
      ).length;
      if (cardIdx === 0 && ubwBlackCount > 0 && ubwBlackCount % 2 === 0 && hasRuleJoker(run.jokers, 'ubw-archer')) {
        triggers += countRuleJoker(run.jokers, 'ubw-archer');
      }
      if (
        (getCardEnhancement(card) === 'gold' || getCardSeal(card) === 'gold') &&
        hasRuleJoker(run.jokers, 'ubw-gilgamesh')
      ) {
        triggers += countRuleJoker(run.jokers, 'ubw-gilgamesh');
      }
      const middlePlayedId = playedCards.length === 3 ? playedCards[1]?.id : null;
      const hasAssassinTsubame = Boolean(
        middlePlayedId && card.id === middlePlayedId && hasRuleJoker(run.jokers, 'ubw-assassin')
      );
      if (hasAssassinTsubame) {
        triggers += countRuleJoker(run.jokers, 'ubw-assassin') * 2;
      }
      if (getPlayingCardEdition(card) === 'forjada' && !conservativeEstimate && rollChance(1, 2, run.jokers, rng)) {
        triggers += 1;
      }
      triggers += duskCount + seltzerCount + eishinRetriggerCount + silverWolf999RetriggerCount;

      for (let t = 0; t < triggers; t++) {
        const cardEnh = getCardEnhancement(card);
        const cardSeal = getCardSeal(card);
        const cardLabel = formatCardLabel(card);
        const baseCardChips = (cardEnh === 'stone' ? 50 : getCardChipValue(card.rank)) + card.extraChips;
        chips += baseCardChips;
        events.push({
          id: `ev_${seq++}`,
          targetType: 'card',
          targetId: card.id,
          label: cardLabel,
          deltaText: `+${baseCardChips}`,
          tone: 'chips',
          chipsAfter: chips,
          multAfter: mult,
        });

        // Card Enhancement effects
        if (cardEnh === 'bonus') {
          chips += 30;
          events.push({
            id: `ev_${seq++}`,
            targetType: 'card',
            targetId: card.id,
            label: `${cardLabel} · Bonus`,
            deltaText: '+30 Chips',
            tone: 'chips',
            chipsAfter: chips,
            multAfter: mult,
          });
        } else if (cardEnh === 'mult') {
          mult += 4;
          events.push({
            id: `ev_${seq++}`,
            targetType: 'card',
            targetId: card.id,
            label: `${cardLabel} · Mult`,
            deltaText: '+4 Mult',
            tone: 'mult',
            chipsAfter: chips,
            multAfter: mult,
          });
        } else if (cardEnh === 'glass') {
          mult = Number((mult * 2).toFixed(2));
          events.push({
            id: `ev_${seq++}`,
            targetType: 'card',
            targetId: card.id,
            label: `${cardLabel} · Glass`,
            deltaText: 'X2 Mult',
            tone: 'xmult',
            chipsAfter: chips,
            multAfter: mult,
          });
        } else if (cardEnh === 'lucky') {
          if (rollChance(1, 5, run.jokers, rng, true)) {
            mult += 20;
            events.push({
              id: `ev_${seq++}`,
              targetType: 'card',
              targetId: card.id,
              label: `${cardLabel} · Lucky`,
              deltaText: '+20 Mult',
              tone: 'mult',
              chipsAfter: chips,
              multAfter: mult,
            });
          }
          if (rollChance(1, 15, run.jokers, rng, true)) {
            run.money += 20;
            events.push({
              id: `ev_${seq++}`,
              targetType: 'card',
              targetId: card.id,
              label: `${cardLabel} · Lucky`,
              deltaText: '+$20',
              tone: 'money',
              chipsAfter: chips,
              multAfter: mult,
            });
          }
        }

        // Strict Balatro Order: Card Edition applies immediately after Enhancement
        const cardEdition = getPlayingCardEdition(card);
        if (cardEdition === 'foil') {
          chips += 50;
          events.push({
            id: `ev_${seq++}`,
            targetType: 'card',
            targetId: card.id,
            label: `${cardLabel} · Foil`,
            deltaText: '+50 Chips',
            tone: 'chips',
            chipsAfter: chips,
            multAfter: mult,
            editionTrigger: 'foil',
          });
        } else if (cardEdition === 'holographic') {
          mult += 10;
          events.push({
            id: `ev_${seq++}`,
            targetType: 'card',
            targetId: card.id,
            label: `${cardLabel} · Holographic`,
            deltaText: '+10 Mult',
            tone: 'mult',
            chipsAfter: chips,
            multAfter: mult,
            editionTrigger: 'holographic',
          });
        } else if (cardEdition === 'polychrome') {
          mult = Number((mult * 1.5).toFixed(2));
          events.push({
            id: `ev_${seq++}`,
            targetType: 'card',
            targetId: card.id,
            label: `${cardLabel} · Polychrome`,
            deltaText: 'X1.5 Mult',
            tone: 'xmult',
            chipsAfter: chips,
            multAfter: mult,
            editionTrigger: 'polychrome',
          });
        } else if (cardEdition === 'ablaze') {
          chips += 20;
          mult += 3;
          events.push({
            id: `ev_${seq++}`,
            targetType: 'card',
            targetId: card.id,
            label: `${cardLabel} · En Llamas`,
            deltaText: '+20 Chips · +3 Mult',
            tone: 'mult',
            chipsAfter: chips,
            multAfter: mult,
            editionTrigger: 'ablaze',
          });
        } else if (cardEdition === 'forjada') {
          chips += 12;
          events.push({
            id: `ev_${seq++}`,
            targetType: 'card',
            targetId: card.id,
            label: `${cardLabel} · Forjada`,
            deltaText: '+12 Chips',
            tone: 'chips',
            chipsAfter: chips,
            multAfter: mult,
            editionTrigger: 'forjada',
          });
        } else if (cardEdition === 'lenticular') {
          if (getCardEnhancement(card) !== 'stone' && effCardRank === 2) {
            chips += 22;
            events.push({
              id: `ev_${seq++}`,
              targetType: 'card',
              targetId: card.id,
              label: `${cardLabel} · Lenticular`,
              deltaText: '+22 Chips',
              tone: 'chips',
              chipsAfter: chips,
              multAfter: mult,
              editionTrigger: 'lenticular',
            });
          }
          if (playedNominalSum === 22) {
            mult += 22;
            if (!conservativeEstimate) run.money += 22;
            events.push({
              id: `ev_${seq++}`,
              targetType: 'card',
              targetId: card.id,
              label: `${cardLabel} · Lenticular`,
              deltaText: '+22M · +$22',
              tone: 'money',
              chipsAfter: chips,
              multAfter: mult,
              editionTrigger: 'lenticular',
            });
          }
          if (run.deck.length === 22) {
            mult = Number((mult * 22).toFixed(2));
            events.push({
              id: `ev_${seq++}`,
              targetType: 'card',
              targetId: card.id,
              label: `${cardLabel} · Lenticular`,
              deltaText: 'X22 Mult',
              tone: 'xmult',
              chipsAfter: chips,
              multAfter: mult,
              editionTrigger: 'lenticular',
            });
          }
        }

        if (hasAssassinTsubame) {
          chips += 12;
          events.push({
            id: `ev_${seq++}`,
            targetType: 'card',
            targetId: card.id,
            label: `${cardLabel} · Tsubame Gaeshi`,
            deltaText: '+12 Chips',
            tone: 'chips',
            chipsAfter: chips,
            multAfter: mult,
          });
        }

        // Gold Seal: +$3 whenever card is played and scored
        if (cardSeal === 'gold') {
          run.money += 3;
          events.push({
            id: `ev_${seq++}`,
            targetType: 'card',
            targetId: card.id,
            label: `${cardLabel} · Gold Seal`,
            deltaText: '+$3',
            tone: 'money',
            chipsAfter: chips,
            multAfter: mult,
          });
        } else if (cardSeal === 'command') {
          chips += 15;
          mult = Number((mult * 1.15).toFixed(2));
          events.push({
            id: `ev_${seq++}`,
            targetType: 'card',
            targetId: card.id,
            label: `${cardLabel} · Sello de Mando`,
            deltaText: '+15C · X1.15M',
            tone: 'xmult',
            chipsAfter: chips,
            multAfter: mult,
          });
          if (t === 0 && run.discardsLeft === 0 && !conservativeEstimate) {
            const pId = POKER_HAND_SPECS[handName].planetId;
            run.consumables.push(createConsumable(run, 'planet', pId, true));
          }
        }

        const face = isFaceCard(card, run.jokers);
        if (face) anyFaceScored = true;
        const isNotStone = getCardEnhancement(card) !== 'stone';

        // Per-card scoring Jokers evaluated left-to-right
        for (let jIdx = 0; jIdx < run.jokers.length; jIdx++) {
          const j = run.jokers[jIdx];
          if (j.disabledForHand) continue;
          const eff = getEffectiveJokerSpecId(run.jokers, jIdx);
          if (!eff) continue;
          const specName = getAnyJokerSpec(eff)?.name ?? eff;
          const ruleEff = resolveWarframeRuleId(eff);

          switch (ruleEff) {
            case 'bal-002-greedy-joker':
              if (cardMatchesSuit(card, 'Diamonds', run.jokers)) {
                mult += 3;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+3 Mult',
                  tone: 'mult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-003-lusty-joker':
              if (cardMatchesSuit(card, 'Hearts', run.jokers)) {
                mult += 3;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+3 Mult',
                  tone: 'mult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-004-wrathful-joker':
              if (cardMatchesSuit(card, 'Spades', run.jokers)) {
                mult += 3;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+3 Mult',
                  tone: 'mult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-005-gluttonous-joker':
              if (cardMatchesSuit(card, 'Clubs', run.jokers)) {
                mult += 3;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+3 Mult',
                  tone: 'mult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-026-8-ball':
              if (isNotStone && effCardRank === 8 && rollChance(1, 4, run.jokers, rng)) {
                const added = addRandomConsumableIfRoom(run, 'tarot', rng);
                if (added) {
                  events.push({
                    id: `ev_${seq++}`,
                    targetType: 'joker',
                    targetId: j.instanceId,
                    label: specName,
                    deltaText: '+1 Tarot',
                    tone: 'rule',
                    chipsAfter: chips,
                    multAfter: mult,
                  });
                }
              }
              break;
            case 'bal-031-fibonacci':
              if (isNotStone && [14, 2, 3, 5, 8].includes(effCardRank)) {
                mult += 8;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+8 Mult',
                  tone: 'mult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-033-scary-face':
              if (face) {
                chips += 30;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+30 Chips',
                  tone: 'chips',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-039-even-steven':
              if (isNotStone && effCardRank <= 10 && effCardRank % 2 === 0) {
                mult += 4;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+4 Mult',
                  tone: 'mult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-040-odd-todd':
              if (isNotStone && (effCardRank === 14 || (effCardRank <= 9 && effCardRank % 2 === 1))) {
                chips += 31;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+31 Chips',
                  tone: 'chips',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-041-scholar':
              if (isNotStone && effCardRank === 14) {
                chips += 20;
                mult += 4;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+20/+4M',
                  tone: 'mult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-042-business-card':
              if (face && rollChance(1, 2, run.jokers, rng)) {
                run.money += 2;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+$2',
                  tone: 'money',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-056-hiker':
              card.extraChips += 5;
              {
                const deckCard = run.deck.find((d) => d.id === card.id);
                if (deckCard) deckCard.extraChips += 5;
              }
              events.push({
                id: `ev_${seq++}`,
                targetType: 'joker',
                targetId: j.instanceId,
                label: specName,
                deltaText: '+5 Perm',
                tone: 'chips',
                chipsAfter: chips,
                multAfter: mult,
              });
              break;
            case 'bal-068-vampire':
              if (getCardEnhancement(card) !== 'none') {
                card.enhancement = 'none';
                const deckCard = run.deck.find((d) => d.id === card.id);
                if (deckCard) deckCard.enhancement = 'none';
                const holder = j.jokerId === 'bal-068-vampire' ? j : run.jokers.find((x) => x.jokerId === 'bal-068-vampire');
                if (holder) {
                  holder.xMult = Number((holder.xMult + 0.1).toFixed(2));
                }
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+X0.1',
                  tone: 'xmult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-076-midas-mask':
              if (face && getCardEnhancement(card) !== 'gold') {
                card.enhancement = 'gold';
                const deckCard = run.deck.find((d) => d.id === card.id);
                if (deckCard) deckCard.enhancement = 'gold';
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: 'Gold Card',
                  tone: 'rule',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-078-photograph':
              if (face && !firstScoringFaceHandled) {
                mult = Number((mult * 2).toFixed(2));
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: 'X2 Mult',
                  tone: 'xmult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-099-ancient-joker':
              if (cardMatchesSuit(card, j.targetSuit, run.jokers)) {
                mult = Number((mult * 1.5).toFixed(2));
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: 'X1.5 Mult',
                  tone: 'xmult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-101-walkie-talkie':
              if (isNotStone && (effCardRank === 10 || effCardRank === 4)) {
                chips += 10;
                mult += 4;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+10/+4M',
                  tone: 'mult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-104-smiley-face':
              if (face) {
                mult += 5;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+5 Mult',
                  tone: 'mult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-106-golden-ticket':
              if (getCardEnhancement(card) === 'gold') {
                run.money += 4;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+$4',
                  tone: 'money',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-116-rough-gem':
              if (cardMatchesSuit(card, 'Diamonds', run.jokers)) {
                run.money += 1;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+$1',
                  tone: 'money',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-117-bloodstone':
              if (cardMatchesSuit(card, 'Hearts', run.jokers) && rollChance(1, 2, run.jokers, rng)) {
                mult = Number((mult * 1.5).toFixed(2));
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: 'X1.5 Mult',
                  tone: 'xmult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-118-arrowhead':
              if (cardMatchesSuit(card, 'Spades', run.jokers)) {
                chips += 50;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+50 Chips',
                  tone: 'chips',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-119-onyx-agate':
              if (cardMatchesSuit(card, 'Clubs', run.jokers)) {
                mult += 7;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+7 Mult',
                  tone: 'mult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-124-wee-joker':
              if (isNotStone && effCardRank === 2) {
                const holder = j.jokerId === 'bal-124-wee-joker' ? j : run.jokers.find((x) => x.jokerId === 'bal-124-wee-joker');
                if (holder) holder.bonusChips += 8;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+8 Scale',
                  tone: 'chips',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-127-the-idol':
              if (isNotStone && effCardRank === j.targetRank && cardMatchesSuit(card, j.targetSuit, run.jokers)) {
                mult = Number((mult * 2).toFixed(2));
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: 'X2 Mult',
                  tone: 'xmult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'bal-147-triboulet':
              if (isNotStone && (effCardRank === 12 || effCardRank === 13)) {
                mult = Number((mult * 2).toFixed(2));
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: 'X2 Mult',
                  tone: 'xmult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            // ---- Umamusume Per-Card Scoring Effects ----
            case 'uma-kitasan-black':
              if (cardMatchesSuit(card, 'Hearts', run.jokers)) {
                mult += 4;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+4 Mult',
                  tone: 'mult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'uma-mejiro-mcqueen':
              if (isNotStone && effCardRank === 12) {
                chips += 35;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+35 Chips',
                  tone: 'chips',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'uma-rice-shower':
              if (cardEnh === 'bonus' || cardEnh === 'wild') {
                mult += 4;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+4 Mult',
                  tone: 'mult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'uma-maruzensky':
              if (isNotStone && effCardRank <= 10 && effCardRank % 2 === 0) {
                chips += 15;
                mult += 5;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+15/+5M',
                  tone: 'mult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'uma-mejiro-ramonu': {
              const used = umaRamonuDiamondCountByJoker.get(jIdx) ?? 0;
              if (anyQueenPresent && cardMatchesSuit(card, 'Diamonds', run.jokers) && used < 4) {
                umaRamonuDiamondCountByJoker.set(jIdx, used + 1);
                mult = Number((mult * 1.25).toFixed(2));
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: 'X1.25 Mult',
                  tone: 'xmult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            }
            case 'uma-katsuragi-ace':
              if (isNotStone && effCardRank === 14) {
                chips += 45;
                mult += 5;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+45/+5M',
                  tone: 'mult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'uma-vodka':
              if ((isNotStone && effCardRank === 11) || cardEnh === 'wild') {
                mult += 12;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+12 Mult',
                  tone: 'mult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'uma-manhattan-cafe':
              if (cardMatchesSuit(card, 'Spades', run.jokers)) {
                chips += 20;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+20 Chips',
                  tone: 'chips',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'uma-mejiro-ramonu-ember':
              if (cardEnh === 'glass' || cardSeal === 'red') {
                mult += 14;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+14 Mult',
                  tone: 'mult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              if (cardEdition === 'polychrome') {
                chips += 35;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+35 Chips',
                  tone: 'chips',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'uma-gentildonna':
              if (cardEnh === 'stone' || (isNotStone && effCardRank === 13)) {
                chips += 65;
                mult += 6;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+65/+6M',
                  tone: 'chips',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'uma-satono-diamond':
              if ((isNotStone && effCardRank === 7) || cardMatchesSuit(card, 'Diamonds', run.jokers)) {
                if (cardEdition !== 'base' || cardSeal !== 'none') {
                  run.money += 2;
                  mult += 8;
                  events.push({
                    id: `ev_${seq++}`,
                    targetType: 'joker',
                    targetId: j.instanceId,
                    label: specName,
                    deltaText: '+$2 / +8M',
                    tone: 'money',
                    chipsAfter: chips,
                    multAfter: mult,
                  });
                } else if (cardMatchesSuit(card, 'Diamonds', run.jokers)) {
                  chips += 15;
                  events.push({
                    id: `ev_${seq++}`,
                    targetType: 'joker',
                    targetId: j.instanceId,
                    label: specName,
                    deltaText: '+15 Chips',
                    tone: 'chips',
                    chipsAfter: chips,
                    multAfter: mult,
                  });
                }
              }
              break;
            case 'uma-eishin-flash-zirkus':
              if (cardEdition !== 'base' || cardSeal !== 'none') {
                chips += 30;
                mult += 10;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+30/+10M',
                  tone: 'mult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            // ---- Warframe Per-Card Scoring Jokers ----
            case 'wf-excalibur':
              if (cardMatchesSuit(card, 'Spades', run.jokers)) {
                card.extraChips += 12;
                const dCard = run.deck.find((d) => d.id === card.id);
                if (dCard) dCard.extraChips = card.extraChips;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+12 Chips perm.',
                  tone: 'chips',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'wf-volt':
              if (cardIdx === scoringCards.length - 1) {
                chips += 10;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+10 Chips',
                  tone: 'chips',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'wf-saryn':
              if (cardMatchesSuit(card, 'Clubs', run.jokers)) {
                chips += 20;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+20 Chips',
                  tone: 'chips',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'wf-nova':
              if (cardEnh === 'stone' || cardEnh === 'glass' || cardSeal !== 'none') {
                chips += 60;
                mult += 6;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+60C / +6M',
                  tone: 'mult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            // ---- Honkai: Star Rail Per-Card Scoring Effects ----
            case 'hsr-robin':
              if (isFirstHandOfRound && face) {
                const holder = j.jokerId === 'hsr-robin' ? j : run.jokers.find((x) => x.jokerId === 'hsr-robin');
                if (holder && holder.counter < 5) {
                  holder.counter += 1;
                  holder.bonusMult += 1;
                  events.push({
                    id: `ev_${seq++}`,
                    targetType: 'joker',
                    targetId: j.instanceId,
                    label: specName,
                    deltaText: '+1 Mult (perm.)',
                    tone: 'mult',
                    chipsAfter: chips,
                    multAfter: mult,
                  });
                }
              }
              break;
            case 'hsr-aven-sunday-gala':
              if (
                isNotStone &&
                (galaSynergy ? effCardRank >= 2 && effCardRank <= 10 : effCardRank >= 2 && effCardRank <= 5)
              ) {
                const addC = galaSynergy ? 25 : 15;
                chips += addC;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: `+${addC} Chips`,
                  tone: 'chips',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'hsr-aven-robin-gala':
              if (
                isNotStone &&
                (galaSynergy ? effCardRank >= 2 && effCardRank <= 10 : effCardRank >= 6 && effCardRank <= 10)
              ) {
                const addC = galaSynergy ? 25 : 15;
                chips += addC;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: `+${addC} Chips`,
                  tone: 'chips',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'hsr-march-7th':
              if (isNotStone && effCardRank === 7) {
                chips += 7;
                mult += 7;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: '+7C / +7M',
                  tone: 'mult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'hsr-aven-sunday-angel':
              if ((angelSynergy && (face || (isNotStone && effCardRank === 14))) || (!angelSynergy && face)) {
                const addM = angelSynergy ? 7 : 4;
                mult += addM;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: `+${addM} Mult`,
                  tone: 'mult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
            case 'hsr-aven-robin-angel':
              if (
                (angelSynergy && (face || (isNotStone && effCardRank === 14))) ||
                (!angelSynergy && isNotStone && effCardRank === 14)
              ) {
                const addM = angelSynergy ? 7 : 4;
                mult += addM;
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: specName,
                  deltaText: `+${addM} Mult`,
                  tone: 'mult',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
              break;
          }
        }
      }
      if (isFaceCard(card, run.jokers)) firstScoringFaceHandled = true;

      if (getCardEnhancement(card) === 'glass') {
        scoredGlassCards.push(card);
      }
    }

    // STEP 3: Held-in-hand card abilities
    const mimeCount = countRuleJoker(run.jokers, 'bal-019-mime');
    const colonipenalCount = countRuleJoker(run.jokers, 'hsr-firefly-ciudad');
    const rankableHeld = run.hand.filter((c) => getCardEnhancement(c) !== 'stone');
    const lowestHeldCard =
      rankableHeld.length > 0
        ? [...rankableHeld].sort((a, b) => a.rank - b.rank)[0]
        : null;

    for (const held of run.hand) {
      if (isCardDebuffed(held, run)) continue;
      const baseHeldTriggers = 1 + mimeCount + (getCardSeal(held) === 'red' ? 1 : 0);
      const heldEnh = getCardEnhancement(held);
      const heldNotStone = heldEnh !== 'stone';
      if (heldEnh === 'steel') {
        const steelTriggers = baseHeldTriggers + colonipenalCount;
        for (let st = 0; st < steelTriggers; st++) {
          mult = Number((mult * 1.5).toFixed(2));
          events.push({
            id: `ev_${seq++}`,
            targetType: 'card',
            targetId: held.id,
            label: `${formatCardLabel(held)} · Steel`,
            deltaText: 'X1.5 Mult',
            tone: 'xmult',
            chipsAfter: chips,
            multAfter: mult,
          });
        }
      }
      for (let t = 0; t < baseHeldTriggers; t++) {
        for (let jIdx = 0; jIdx < run.jokers.length; jIdx++) {
          const j = run.jokers[jIdx];
          if (j.disabledForHand) continue;
          const eff = getEffectiveJokerSpecId(run.jokers, jIdx);
          if (!eff) continue;
          const specName = getAnyJokerSpec(eff)?.name ?? eff;

          if (eff === 'bal-029-raised-fist' && heldNotStone && lowestHeldCard?.id === held.id) {
            const addMult = getCardChipValue(held.rank) * 2;
            mult += addMult;
            events.push({
              id: `ev_${seq++}`,
              targetType: 'card',
              targetId: held.id,
              label: `${specName}`,
              deltaText: `+${addMult} Mult`,
              tone: 'mult',
              chipsAfter: chips,
              multAfter: mult,
            });
          } else if (eff === 'bal-140-shoot-the-moon' && heldNotStone && held.rank === 12) {
            mult += 13;
            events.push({
              id: `ev_${seq++}`,
              targetType: 'card',
              targetId: held.id,
              label: specName,
              deltaText: '+13 Mult',
              tone: 'mult',
              chipsAfter: chips,
              multAfter: mult,
            });
          } else if (eff === 'bal-072-baron' && heldNotStone && held.rank === 13) {
            mult = Number((mult * 1.5).toFixed(2));
            events.push({
              id: `ev_${seq++}`,
              targetType: 'card',
              targetId: held.id,
              label: specName,
              deltaText: 'X1.5 Mult',
              tone: 'xmult',
              chipsAfter: chips,
              multAfter: mult,
            });
          } else if (
            eff === 'bal-082-reserved-parking' &&
            isFaceCard(held, run.jokers) &&
            rollChance(1, 2, run.jokers, rng)
          ) {
            run.money += 1;
            events.push({
              id: `ev_${seq++}`,
              targetType: 'card',
              targetId: held.id,
              label: specName,
              deltaText: '+$1',
              tone: 'money',
              chipsAfter: chips,
              multAfter: mult,
            });
          } else if (resolveWarframeRuleId(eff) === 'wf-jade-stalker') {
            chips += 15;
            mult += 3;
            events.push({
              id: `ev_${seq++}`,
              targetType: 'card',
              targetId: held.id,
              label: specName,
              deltaText: '+15C / +3M',
              tone: 'mult',
              chipsAfter: chips,
              multAfter: mult,
            });
          }
        }
      }
    }

    // Update stateful scaling Jokers triggered per played hand (before Joker L->R activation)
    const sub = handContainsSubhand(handName, playedCards, run.jokers);
    const nonDebuffedScoring = scoringCards.filter((c) => !isCardDebuffed(c, run));
    const distinctScoringSuits = SUITS.filter((s) =>
      nonDebuffedScoring.some((c) => cardMatchesSuit(c, s, run.jokers))
    ).length;
    const anyAblazeInPlay =
      playedCards.some((c) => !isCardDebuffed(c, run) && getPlayingCardEdition(c) === 'ablaze') ||
      run.jokers.some((jk) => !jk.disabledForHand && getJokerEdition(jk) === 'ablaze');

    for (const j of run.jokers) {
      if (j.disabledForHand) continue;
      const ruleJ = resolveWarframeRuleId(j.jokerId);
      const jName = getAnyJokerSpec(j.jokerId)?.name ?? j.jokerId;
      const pushScaleEvent = (
        deltaText: string,
        tone: ScoringStepEvent['tone']
      ) => {
        events.push({
          id: `ev_${seq++}`,
          targetType: 'joker',
          targetId: j.instanceId,
          label: jName,
          deltaText,
          tone,
          chipsAfter: chips,
          multAfter: mult,
        });
      };

      if (j.jokerId === 'bal-044-ride-the-bus') {
        if (anyFaceScored) {
          const had = j.bonusMult > 0;
          j.bonusMult = 0;
          if (had) pushScaleEvent('Reiniciado', 'rule');
        } else {
          j.bonusMult += 1;
          pushScaleEvent('+1 Mult', 'mult');
        }
      } else if (j.jokerId === 'bal-049-runner' && sub.straight) {
        j.bonusChips += 15;
        pushScaleEvent('+15 Chips', 'chips');
      } else if (j.jokerId === 'bal-058-green-joker') {
        j.bonusMult += 1;
        pushScaleEvent('+1 Mult', 'mult');
      } else if (j.jokerId === 'bal-065-square-joker' && playedCards.length === 4) {
        j.bonusChips += 4;
        pushScaleEvent('+4 Chips', 'chips');
      } else if (j.jokerId === 'bal-075-obelisk') {
        if (priorMostPlayed && priorMostPlayed === handName) {
          const had = j.xMult > 1;
          j.xMult = 1;
          if (had) pushScaleEvent('Reiniciado', 'rule');
        } else {
          j.xMult = Number((j.xMult + 0.2).toFixed(2));
          pushScaleEvent('+X0.2', 'xmult');
        }
      } else if (j.jokerId === 'bal-098-spare-trousers' && sub.twoPair) {
        j.bonusMult += 2;
        pushScaleEvent('+2 Mult', 'mult');
      } else if (j.jokerId === 'uma-agnes-tachyon' && playedCards.length === 4 && !sub.pair) {
        j.xMult = Number((j.xMult + 0.1).toFixed(2));
        pushScaleEvent('+X0.1', 'xmult');
      } else if (j.jokerId === 'uma-duramente' && scoringCards.length === 5) {
        j.xMult = Number((j.xMult + 0.15).toFixed(2));
        pushScaleEvent('+X0.15', 'xmult');
      } else if (j.jokerId === 'uma-eishin-flash' && eishinConditionMet) {
        j.xMult = Number((j.xMult + 0.15).toFixed(2));
        pushScaleEvent('+X0.15', 'xmult');
      } else if (ruleJ === 'wf-saryn') {
        j.counter += distinctScoringSuits;
        if (distinctScoringSuits > 0) pushScaleEvent(`+${distinctScoringSuits} Esporas`, 'chips');
      } else if (ruleJ === 'wf-ember' && anyAblazeInPlay) {
        j.bonusMult += 2;
        pushScaleEvent('+2 Mult', 'mult');
      } else if (ruleJ === 'wf-mesa' && scoringCards.length === 5 && run.discardsLeft === 0) {
        j.xMult = Number((j.xMult + 0.15).toFixed(2));
        pushScaleEvent('+X0.15', 'xmult');
      }
    }

    // Non-scoring rule triggers on played hand
    for (let jIdx = 0; jIdx < run.jokers.length; jIdx++) {
      const j = run.jokers[jIdx];
      if (j.disabledForHand) continue;
      const eff = getEffectiveJokerSpecId(run.jokers, jIdx);
      const jName = getAnyJokerSpec(j.jokerId)?.name ?? j.jokerId;
      if (
        eff === 'bal-059-superposition' &&
        sub.straight &&
        playedCards.some((c) => getCardEnhancement(c) !== 'stone' && getEffectiveRank(c, run.jokers) === 14)
      ) {
        const added = addRandomConsumableIfRoom(run, 'tarot', rng);
        if (added) {
          events.push({
            id: `ev_${seq++}`,
            targetType: 'joker',
            targetId: j.instanceId,
            label: jName,
            deltaText: '+1 Tarot',
            tone: 'rule',
            chipsAfter: chips,
            multAfter: mult,
          });
        }
      } else if (eff === 'bal-060-to-do-list' && handName === j.targetHand) {
        run.money += 4;
        events.push({
          id: `ev_${seq++}`,
          targetType: 'joker',
          targetId: j.instanceId,
          label: 'To Do List',
          deltaText: '+$4',
          tone: 'money',
          chipsAfter: chips,
          multAfter: mult,
        });
      } else if (eff === 'bal-066-s-ance' && (handName === 'Straight Flush' || handName === 'Royal Flush')) {
        const added = addRandomConsumableIfRoom(run, 'spectral', rng);
        if (added) {
          events.push({
            id: `ev_${seq++}`,
            targetType: 'joker',
            targetId: j.instanceId,
            label: jName,
            deltaText: '+1 Espectral',
            tone: 'rule',
            chipsAfter: chips,
            multAfter: mult,
          });
        }
      } else if (eff === 'bal-071-vagabond' && run.money <= 4) {
        const added = addRandomConsumableIfRoom(run, 'tarot', rng);
        if (added) {
          events.push({
            id: `ev_${seq++}`,
            targetType: 'joker',
            targetId: j.instanceId,
            label: jName,
            deltaText: '+1 Tarot',
            tone: 'rule',
            chipsAfter: chips,
            multAfter: mult,
          });
        }
      }
    }

    // STEP 4: Activate Equipped Jokers strictly Left-to-Right (0 -> n-1)
    const uncommonCount = run.jokers.filter((jk) => getAnyJokerSpec(jk.jokerId)?.rarity === 'Uncommon').length;
    const enhancedCount = run.deck.filter((c) => getCardEnhancement(c) !== 'none').length;
    const stoneCount = run.deck.filter((c) => getCardEnhancement(c) === 'stone').length;
    const steelCount = run.deck.filter((c) => getCardEnhancement(c) === 'steel').length;

    const addFlatChips = (j: ActiveJoker, name: string, amount: number) => {
      if (amount === 0) return;
      chips = Number(Math.max(0, chips + amount).toFixed(2));
      events.push({
        id: `ev_${seq++}`,
        targetType: 'joker',
        targetId: j.instanceId,
        label: name,
        deltaText: `${amount >= 0 ? '+' : ''}${amount} Chips`,
        tone: 'chips',
        chipsAfter: chips,
        multAfter: mult,
      });
    };

    const addFlatMult = (j: ActiveJoker, name: string, amount: number) => {
      if (amount === 0) return;
      mult = Number(Math.max(0, mult + amount).toFixed(2));
      events.push({
        id: `ev_${seq++}`,
        targetType: 'joker',
        targetId: j.instanceId,
        label: name,
        deltaText: `${amount >= 0 ? '+' : ''}${amount} Mult`,
        tone: 'mult',
        chipsAfter: chips,
        multAfter: mult,
      });
    };

    const applyXMult = (j: ActiveJoker, name: string, factor: number) => {
      if (factor <= 1) return;
      mult = Number((mult * factor).toFixed(2));
      events.push({
        id: `ev_${seq++}`,
        targetType: 'joker',
        targetId: j.instanceId,
        label: name,
        deltaText: `X${factor} Mult`,
        tone: 'xmult',
        chipsAfter: chips,
        multAfter: mult,
      });
    };

    let phainonTrioApplied = false;
    const getLeftJokerRetriggers = (idx: number): number => {
      let extra = 0;
      if (isFirstHandOfRound) {
        for (let rIdx = idx + 1; rIdx < run.jokers.length; rIdx++) {
          if (run.jokers[rIdx].disabledForHand) continue;
          if (getEffectiveJokerSpecId(run.jokers, rIdx) === 'hsr-azuriel-acheron-nihilidad-e') {
            extra += 1;
          }
        }
      }
      // Lenticular edition: retriggers the Joker immediately to its right once
      if (idx > 0) {
        const leftJoker = run.jokers[idx - 1];
        if (leftJoker && !leftJoker.disabledForHand && getJokerEdition(leftJoker) === 'lenticular') {
          extra += 1;
        }
      }
      return extra;
    };

    const rinDetonatedIds = new Set<string>();
    const archerScaledIds = new Set<string>();

    for (let jIdx = 0; jIdx < run.jokers.length; jIdx++) {
      const j = run.jokers[jIdx];
      if (j.disabledForHand) continue;

      // Resolve Blueprint / Brainstorm target joker instance for stateful copies
      let targetIdx: number | null = jIdx;
      const visited = new Set<number>();
      while (targetIdx !== null && targetIdx >= 0 && targetIdx < run.jokers.length) {
        if (visited.has(targetIdx)) {
          targetIdx = null;
          break;
        }
        visited.add(targetIdx);
        const cur = run.jokers[targetIdx];
        if (cur.disabledForHand) {
          targetIdx = null;
          break;
        }
        if (cur.jokerId === 'bal-123-blueprint') {
          targetIdx = targetIdx + 1 < run.jokers.length ? targetIdx + 1 : null;
        } else if (cur.jokerId === 'bal-138-brainstorm') {
          targetIdx = run.jokers.length > 0 ? 0 : null;
        } else {
          break;
        }
      }

      const applyOwnJokerEdition = (joker: ActiveJoker) => {
        const ed = getJokerEdition(joker);
        if (ed === 'base' || ed === 'negative') return;
        const ownName = getAnyJokerSpec(joker.jokerId)?.name ?? joker.jokerId;
        if (ed === 'foil') {
          chips = Math.max(0, chips + 50);
          events.push({
            id: `ev_${seq++}`,
            targetType: 'joker',
            targetId: joker.instanceId,
            label: `${ownName} · Foil`,
            deltaText: '+50 Chips',
            tone: 'chips',
            chipsAfter: chips,
            multAfter: mult,
            editionTrigger: 'foil',
          });
        } else if (ed === 'holographic') {
          mult = Math.max(0, mult + 10);
          events.push({
            id: `ev_${seq++}`,
            targetType: 'joker',
            targetId: joker.instanceId,
            label: `${ownName} · Holographic`,
            deltaText: '+10 Mult',
            tone: 'mult',
            chipsAfter: chips,
            multAfter: mult,
            editionTrigger: 'holographic',
          });
        } else if (ed === 'polychrome') {
          mult = Number((mult * 1.5).toFixed(2));
          events.push({
            id: `ev_${seq++}`,
            targetType: 'joker',
            targetId: joker.instanceId,
            label: `${ownName} · Polychrome`,
            deltaText: 'X1.5 Mult',
            tone: 'xmult',
            chipsAfter: chips,
            multAfter: mult,
            editionTrigger: 'polychrome',
          });
        } else if (ed === 'ablaze') {
          chips = Number(Math.max(0, chips + 20).toFixed(2));
          mult = Number(Math.max(0, mult + 3).toFixed(2));
          events.push({
            id: `ev_${seq++}`,
            targetType: 'joker',
            targetId: joker.instanceId,
            label: `${ownName} · En Llamas`,
            deltaText: '+20 Chips · +3 Mult',
            tone: 'mult',
            chipsAfter: chips,
            multAfter: mult,
            editionTrigger: 'ablaze',
          });
        } else if (ed === 'forjada') {
          chips = Number(Math.max(0, chips + 12).toFixed(2));
          events.push({
            id: `ev_${seq++}`,
            targetType: 'joker',
            targetId: joker.instanceId,
            label: `${ownName} · Forjada`,
            deltaText: '+12 Chips',
            tone: 'chips',
            chipsAfter: chips,
            multAfter: mult,
            editionTrigger: 'forjada',
          });
        } else if (ed === 'lenticular') {
          const rightJoker = run.jokers[jIdx + 1];
          if (rightJoker && !rightJoker.disabledForHand) {
            const rightName = getAnyJokerSpec(rightJoker.jokerId)?.name ?? rightJoker.jokerId;
            events.push({
              id: `ev_${seq++}`,
              targetType: 'joker',
              targetId: joker.instanceId,
              label: `${ownName} · Lenticular`,
              deltaText: `Reactiva ${rightName}`,
              tone: 'rule',
              chipsAfter: chips,
              multAfter: mult,
              editionTrigger: 'lenticular',
            });
          }
        }
      };

      const forjadaJokerEcho =
        getJokerEdition(j) === 'forjada' &&
        !conservativeEstimate &&
        rollChance(1, 3, run.jokers, rng)
          ? 1
          : 0;
      const jokerActivations = 1 + getLeftJokerRetriggers(jIdx) + forjadaJokerEcho;
      for (let jt = 0; jt < jokerActivations; jt++) {
        if (targetIdx === null) break;
        const sourceJoker = run.jokers[targetIdx];
        const eff = sourceJoker.jokerId;
        const ruleEff = resolveWarframeRuleId(eff);
        const displayName =
          j.jokerId !== eff
            ? `${getAnyJokerSpec(j.jokerId)?.name ?? ''} → ${getAnyJokerSpec(eff)?.name ?? eff}`
            : getAnyJokerSpec(eff)?.name ?? eff;

        switch (ruleEff) {
        case 'bal-001-joker':
          addFlatMult(j, displayName, 4);
          break;
        case 'bal-006-jolly-joker':
          if (sub.pair) addFlatMult(j, displayName, 8);
          break;
        case 'bal-007-zany-joker':
          if (sub.threeKind) addFlatMult(j, displayName, 12);
          break;
        case 'bal-008-mad-joker':
          if (sub.twoPair) addFlatMult(j, displayName, 10);
          break;
        case 'bal-009-crazy-joker':
          if (sub.straight) addFlatMult(j, displayName, 12);
          break;
        case 'bal-010-droll-joker':
          if (sub.flush) addFlatMult(j, displayName, 10);
          break;
        case 'bal-011-sly-joker':
          if (sub.pair) addFlatChips(j, displayName, 50);
          break;
        case 'bal-012-wily-joker':
          if (sub.threeKind) addFlatChips(j, displayName, 100);
          break;
        case 'bal-013-clever-joker':
          if (sub.twoPair) addFlatChips(j, displayName, 80);
          break;
        case 'bal-014-devious-joker':
          if (sub.straight) addFlatChips(j, displayName, 100);
          break;
        case 'bal-015-crafty-joker':
          if (sub.flush) addFlatChips(j, displayName, 80);
          break;
        case 'bal-016-half-joker':
          if (playedCards.length <= 3) addFlatMult(j, displayName, 20);
          break;
        case 'bal-017-joker-stencil': {
          const emptySlots = Math.max(0, getJokerSlotLimit(run.jokers, run.vouchers, run.deckId) - run.jokers.length);
          const stencilCopies = run.jokers.filter((x) => x.jokerId === 'bal-017-joker-stencil').length;
          const xFactor = Math.max(1, emptySlots + stencilCopies);
          applyXMult(j, displayName, xFactor);
          break;
        }
        case 'bal-021-ceremonial-dagger':
          addFlatMult(j, displayName, sourceJoker.bonusMult);
          break;
        case 'bal-022-banner':
          addFlatChips(j, displayName, run.discardsLeft * 30);
          break;
        case 'bal-023-mystic-summit':
          if (run.discardsLeft === 0) addFlatMult(j, displayName, 15);
          break;
        case 'bal-025-loyalty-card':
          if (sourceJoker.counter <= 0) {
            applyXMult(j, displayName, 4);
            if (jIdx === targetIdx) sourceJoker.counter = 5;
          } else if (jIdx === targetIdx) {
            sourceJoker.counter -= 1;
          }
          break;
        case 'bal-027-misprint': {
          const roll = conservativeEstimate ? 0 : Math.floor(rng() * 24);
          addFlatMult(j, displayName, roll);
          break;
        }
        case 'bal-034-abstract-joker':
          addFlatMult(j, displayName, run.jokers.length * 3);
          break;
        case 'bal-038-gros-michel':
          addFlatMult(j, displayName, 15);
          break;
        case 'bal-043-supernova':
          addFlatMult(j, displayName, run.handLevels[handName].timesPlayed);
          break;
        case 'bal-044-ride-the-bus':
          addFlatMult(j, displayName, sourceJoker.bonusMult);
          break;
        case 'bal-048-blackboard': {
          const allDark = run.hand.every(
            (c) => cardMatchesSuit(c, 'Spades', run.jokers) || cardMatchesSuit(c, 'Clubs', run.jokers)
          );
          if (allDark) applyXMult(j, displayName, 3);
          break;
        }
        case 'bal-049-runner':
          addFlatChips(j, displayName, sourceJoker.bonusChips);
          break;
        case 'bal-050-ice-cream':
          addFlatChips(j, displayName, sourceJoker.bonusChips);
          break;
        case 'bal-053-blue-joker':
          addFlatChips(j, displayName, run.drawPile.length * 2);
          break;
        case 'bal-055-constellation':
          applyXMult(j, displayName, sourceJoker.xMult);
          break;
        case 'bal-058-green-joker':
          addFlatMult(j, displayName, sourceJoker.bonusMult);
          break;
        case 'bal-061-cavendish':
          applyXMult(j, displayName, 3);
          break;
        case 'bal-062-card-sharp':
          if (prevRun.playedHandTypesThisRound.includes(handName)) {
            applyXMult(j, displayName, 3);
          }
          break;
        case 'bal-063-red-card':
          addFlatMult(j, displayName, sourceJoker.bonusMult);
          break;
        case 'bal-064-madness':
          applyXMult(j, displayName, sourceJoker.xMult);
          break;
        case 'bal-065-square-joker':
          addFlatChips(j, displayName, sourceJoker.bonusChips);
          break;
        case 'bal-068-vampire':
          applyXMult(j, displayName, sourceJoker.xMult);
          break;
        case 'bal-070-hologram':
          applyXMult(j, displayName, sourceJoker.xMult);
          break;
        case 'bal-075-obelisk':
          applyXMult(j, displayName, sourceJoker.xMult);
          break;
        case 'bal-081-erosion': {
          const diff = Math.max(0, 52 - run.deck.length);
          addFlatMult(j, displayName, diff * 4);
          break;
        }
        case 'bal-086-fortune-teller':
          addFlatMult(j, displayName, run.tarotsUsedCount);
          break;
        case 'bal-089-stone-joker':
          addFlatChips(j, displayName, stoneCount * 25);
          break;
        case 'bal-091-lucky-cat':
          applyXMult(j, displayName, sourceJoker.xMult);
          break;
        case 'bal-092-baseball-card':
          if (uncommonCount > 0) {
            applyXMult(j, displayName, Number(Math.pow(1.5, uncommonCount).toFixed(2)));
          }
          break;
        case 'bal-093-bull':
          addFlatChips(j, displayName, Math.max(0, run.money) * 2);
          break;
        case 'bal-096-flash-card':
          addFlatMult(j, displayName, sourceJoker.bonusMult);
          break;
        case 'bal-097-popcorn':
          addFlatMult(j, displayName, sourceJoker.bonusMult);
          break;
        case 'bal-098-spare-trousers':
          addFlatMult(j, displayName, sourceJoker.bonusMult);
          break;
        case 'bal-100-ramen':
          applyXMult(j, displayName, sourceJoker.xMult);
          break;
        case 'bal-103-castle':
          addFlatChips(j, displayName, sourceJoker.bonusChips);
          break;
        case 'bal-105-campfire':
          applyXMult(j, displayName, sourceJoker.xMult);
          break;
        case 'bal-108-acrobat':
          if (isFinalHandOfRound) applyXMult(j, displayName, 3);
          break;
        case 'bal-110-swashbuckler': {
          const sellSum = run.jokers.reduce(
            (sum, other) => (other.instanceId === sourceJoker.instanceId ? sum : sum + getJokerEffectiveSellValue(other)),
            0
          );
          addFlatMult(j, displayName, sellSum);
          break;
        }
        case 'bal-114-throwback':
          applyXMult(j, displayName, Number((1 + run.blindsSkippedCount * 0.25).toFixed(2)));
          break;
        case 'bal-120-glass-joker':
          if (run.glassDestroyedCount > 0) {
            applyXMult(j, displayName, Number((1 + run.glassDestroyedCount * 0.75).toFixed(2)));
          }
          break;
        case 'bal-122-flower-pot': {
          const hasD = playedCards.some((c) => cardMatchesSuit(c, 'Diamonds', run.jokers));
          const hasC = playedCards.some((c) => cardMatchesSuit(c, 'Clubs', run.jokers));
          const hasH = playedCards.some((c) => cardMatchesSuit(c, 'Hearts', run.jokers));
          const hasS = playedCards.some((c) => cardMatchesSuit(c, 'Spades', run.jokers));
          if (hasD && hasC && hasH && hasS) applyXMult(j, displayName, 3);
          break;
        }
        case 'bal-124-wee-joker':
          addFlatChips(j, displayName, sourceJoker.bonusChips);
          break;
        case 'bal-128-seeing-double':
          if (clubScored && nonClubScored) applyXMult(j, displayName, 2);
          break;
        case 'bal-130-hit-the-road':
          applyXMult(j, displayName, sourceJoker.xMult);
          break;
        case 'bal-131-the-duo':
          if (sub.pair) applyXMult(j, displayName, 2);
          break;
        case 'bal-132-the-trio':
          if (sub.threeKind) applyXMult(j, displayName, 3);
          break;
        case 'bal-133-the-family':
          if (sub.fourKind) applyXMult(j, displayName, 4);
          break;
        case 'bal-134-the-order':
          if (sub.straight) applyXMult(j, displayName, 3);
          break;
        case 'bal-135-the-tribe':
          if (sub.flush) applyXMult(j, displayName, 2);
          break;
        case 'bal-136-stuntman':
          addFlatChips(j, displayName, 250);
          break;
        case 'bal-141-driver-s-license':
          if (enhancedCount >= 16) applyXMult(j, displayName, 3);
          break;
        case 'bal-145-bootstraps':
          addFlatMult(j, displayName, Math.floor(Math.max(0, run.money) / 5) * 2);
          break;
        case 'bal-146-canio':
          applyXMult(j, displayName, sourceJoker.xMult);
          break;
        case 'bal-148-yorick':
          applyXMult(j, displayName, sourceJoker.xMult);
          break;
        case 'bal-032-steel-joker':
          if (steelCount > 0) applyXMult(j, displayName, Number((1 + steelCount * 0.2).toFixed(2)));
          break;
        // ---- Umamusume L->R Joker Activation ----
        case 'uma-special-week': {
          if (handName === 'Full House') {
            addFlatChips(j, displayName, 60);
            addFlatMult(j, displayName, 12);
          } else if (playedCards.length >= 4) {
            const uniqueSuitsCount = SUITS.filter((s) =>
              playedCards.some((c) => cardMatchesSuit(c, s, run.jokers))
            ).length;
            if (uniqueSuitsCount >= 3) {
              addFlatChips(j, displayName, 35);
              addFlatMult(j, displayName, 6);
            }
          }
          break;
        }
        case 'uma-silence-suzuka':
          if (isFirstHandOfRound && playedCards.length === 1) {
            addFlatChips(j, displayName, 30);
            applyXMult(j, displayName, 2.5);
          }
          break;
        case 'uma-tokai-teio':
          applyXMult(j, displayName, sourceJoker.xMult);
          break;
        case 'uma-gold-ship': {
          if (conservativeEstimate) {
            break;
          }
          const r = rng();
          if (isFirstHandOfRound && r < 0.2) {
            run.discardsLeft += 1;
            events.push({
              id: `ev_${seq++}`,
              targetType: 'joker',
              targetId: j.instanceId,
              label: displayName,
              deltaText: '+1 Descarte',
              tone: 'rule',
              chipsAfter: chips,
              multAfter: mult,
            });
          } else {
            const choice = Math.floor(rng() * 4);
            if (choice === 0) addFlatChips(j, displayName, 110);
            else if (choice === 1) addFlatMult(j, displayName, 18);
            else if (choice === 2) applyXMult(j, displayName, 1.75);
            else {
              run.money += 4;
              events.push({
                id: `ev_${seq++}`,
                targetType: 'joker',
                targetId: j.instanceId,
                label: displayName,
                deltaText: '+$4',
                tone: 'money',
                chipsAfter: chips,
                multAfter: mult,
              });
            }
          }
          break;
        }
        case 'uma-sakura-bakushin':
          addFlatMult(j, displayName, run.handsPlayedThisRound <= 2 ? 18 : 6);
          break;
        case 'uma-kitasan-black':
          applyXMult(j, displayName, Number((1 + run.bossesDefeatedCount * 0.15).toFixed(2)));
          break;
        case 'uma-mejiro-mcqueen':
          if (run.money >= 25) addFlatMult(j, displayName, 15);
          break;
        case 'uma-rice-shower':
          if (isFinalHandOfRound) applyXMult(j, displayName, 2.25);
          break;
        case 'uma-oguri-cap': {
          const totalChips = run.cardsDestroyedCount * 15 + (playedCards.length === 5 ? 35 : 0);
          addFlatChips(j, displayName, totalChips);
          break;
        }
        case 'uma-super-creek': {
          const sgCount = run.deck.filter((c) => {
            const enh = getCardEnhancement(c);
            return enh === 'steel' || enh === 'gold';
          }).length;
          if (sgCount > 0) {
            addFlatChips(j, displayName, sgCount * 15);
            addFlatMult(j, displayName, sgCount * 3);
          }
          break;
        }
        case 'uma-fine-motion': {
          const nonStone = scoringCards.filter((c) => getCardEnhancement(c) !== 'stone');
          if (nonStone.length >= 2) {
            const regularSuits = new Set(
              nonStone.filter((c) => getCardEnhancement(c) !== 'wild').map((c) => c.suit)
            );
            const wildCount = nonStone.filter((c) => getCardEnhancement(c) === 'wild').length;
            const nonWildCount = nonStone.length - wildCount;
            if (regularSuits.size === nonWildCount && regularSuits.size + wildCount <= 4) {
              run.money += 3;
              addFlatMult(j, displayName, 10);
              events.push({
                id: `ev_${seq++}`,
                targetType: 'joker',
                targetId: j.instanceId,
                label: displayName,
                deltaText: '+$3',
                tone: 'money',
                chipsAfter: chips,
                multAfter: mult,
              });
            }
          }
          break;
        }
        case 'uma-agnes-tachyon':
          if (playedCards.length === 4 && !sub.pair) {
            addFlatChips(j, displayName, 80);
          }
          applyXMult(j, displayName, sourceJoker.xMult);
          break;
        case 'uma-symboli-rudolf':
          if (playedCards.length === 3) applyXMult(j, displayName, 2);
          break;
        case 'uma-symboli-kris-s':
          if (run.discardsUsedThisRound === 0) applyXMult(j, displayName, 1.85);
          break;
        case 'uma-progenitors-guides':
          if (run.jokers.length >= 3) {
            addFlatChips(j, displayName, 30);
            addFlatMult(j, displayName, 6);
            applyXMult(j, displayName, 1.5);
          }
          break;
        case 'uma-vodka':
          if (sub.straight) addFlatChips(j, displayName, 45);
          break;
        case 'uma-daiwa-scarlet':
          if (run.handLevels[handName].level >= 2) {
            addFlatChips(j, displayName, 55);
            addFlatMult(j, displayName, 10);
          }
          break;
        case 'uma-el-condor-pasa': {
          const darkHeld = run.hand.filter(
            (c) => cardMatchesSuit(c, 'Spades', run.jokers) || cardMatchesSuit(c, 'Clubs', run.jokers)
          ).length;
          addFlatChips(j, displayName, darkHeld * 20);
          break;
        }
        case 'uma-narita-brian':
          if (targetIdx === run.jokers.length - 1) applyXMult(j, displayName, 2.2);
          break;
        case 'uma-manhattan-cafe':
          addFlatMult(j, displayName, sourceJoker.bonusMult);
          break;
        case 'uma-mihono-bourbon': {
          const valSum = scoringCards.reduce((sum, c) => {
            if (getCardEnhancement(c) === 'stone') return sum;
            const v = c.rank === 14 ? 11 : Math.min(10, c.rank);
            return sum + v;
          }, 0);
          if (valSum > 0 && (valSum % 5 === 0 || valSum === 21)) {
            addFlatChips(j, displayName, 40);
            addFlatMult(j, displayName, 18);
          }
          break;
        }
        case 'uma-orfevre': {
          const extra = Math.min(1, Math.floor(Math.max(0, run.money) / 10) * 0.2);
          applyXMult(j, displayName, Number((1 + extra).toFixed(2)));
          break;
        }
        case 'uma-duramente':
          applyXMult(j, displayName, sourceJoker.xMult);
          break;
        case 'uma-jungle-pocket':
          if (handName !== 'High Card' && handName !== 'Pair') {
            addFlatChips(j, displayName, 30);
            addFlatMult(j, displayName, 14);
          }
          break;
        case 'uma-tamamo-cross':
          if (run.money <= 12) {
            addFlatChips(j, displayName, 50);
            addFlatMult(j, displayName, 20);
          }
          break;
        case 'uma-twin-turbo': {
          const turboChips = Math.max(15, 90 - Math.max(0, run.handsPlayedThisRound - 1) * 25);
          addFlatChips(j, displayName, turboChips);
          break;
        }
        case 'uma-nice-nature':
          if (playedCards.length === 3 || (run.money >= 0 && run.money % 10 === 3)) {
            addFlatChips(j, displayName, 33);
            addFlatMult(j, displayName, 9);
          }
          break;
        case 'uma-smart-falcon': {
          const uniqueHeldSuits = SUITS.filter((s) =>
            run.hand.some((c) => cardMatchesSuit(c, s, run.jokers))
          ).length;
          addFlatMult(j, displayName, Math.min(4, uniqueHeldSuits) * 4);
          break;
        }
        case 'uma-tazuna-hayakawa':
          addFlatChips(j, displayName, 25);
          addFlatMult(j, displayName, 4);
          break;
        case 'uma-eishin-flash':
          applyXMult(j, displayName, sourceJoker.xMult);
          break;
        case 'uma-eishin-flash-zirkus': {
          const hasDuo = run.jokers.some(
            (other) => !other.disabledForHand && other.jokerId === 'uma-eishin-flash'
          );
          applyXMult(j, displayName, isFirstHandOfRound || hasDuo ? 2.25 : 1.85);
          break;
        }
        // ---- Warframe L->R Joker Activation ----
        case 'wf-excalibur':
          addFlatChips(j, displayName, 30);
          addFlatMult(j, displayName, 6);
          break;
        case 'wf-excalibur-umbra': {
          if (bossActive && !sourceJoker.midasTriggeredThisRound && !conservativeEstimate && jIdx === targetIdx) {
            sourceJoker.xMult = Number((sourceJoker.xMult + 0.25).toFixed(2));
            sourceJoker.midasTriggeredThisRound = true;
          }
          if (handName !== 'High Card') {
            applyXMult(j, displayName, sourceJoker.xMult);
          }
          break;
        }
        case 'wf-mag': {
          const unscoredCount = Math.max(0, playedCards.length - scoringCards.length);
          if (unscoredCount > 0) {
            addFlatChips(j, displayName, unscoredCount * 30);
            addFlatMult(j, displayName, unscoredCount * 5);
          }
          const hasSteelOrStone =
            playedCards.some((c) => {
              const e = getCardEnhancement(c);
              return e === 'steel' || e === 'stone';
            }) ||
            run.hand.some((c) => {
              const e = getCardEnhancement(c);
              return e === 'steel' || e === 'stone';
            });
          if (hasSteelOrStone) {
            applyXMult(j, displayName, 1.5);
          }
          break;
        }
        case 'wf-volt':
          // Passive retrigger & +20 Chips on last scoring card in Step 2
          break;
        case 'wf-ember':
          addFlatChips(j, displayName, 30);
          addFlatMult(j, displayName, 6 + sourceJoker.bonusMult);
          break;
        case 'wf-mesa': {
          let consecutiveSameSuit = 0;
          for (let k = 1; k < playedCards.length; k++) {
            const prevCard = playedCards[k - 1];
            const curCard = playedCards[k];
            if (isCardDebuffed(prevCard, run) || isCardDebuffed(curCard, run)) continue;
            if (
              SUITS.some(
                (s) => cardMatchesSuit(prevCard, s, run.jokers) && cardMatchesSuit(curCard, s, run.jokers)
              )
            ) {
              consecutiveSameSuit += 1;
            }
          }
          for (let hit = 0; hit < consecutiveSameSuit; hit++) {
            applyXMult(j, displayName, 1.25);
          }
          if (sourceJoker.xMult > 1) {
            applyXMult(j, displayName, sourceJoker.xMult);
          }
          break;
        }
        case 'wf-saryn':
          if (sourceJoker.counter > 0) {
            addFlatMult(j, displayName, sourceJoker.counter);
          }
          break;
        case 'wf-valkyr': {
          const valkyrBase = run.discardsLeft === 0 || run.handsPlayedThisRound >= 3 ? 1.75 : 1;
          const valkyrBonus = Math.max(0, sourceJoker.xMult - 1);
          applyXMult(j, displayName, Number((valkyrBase + valkyrBonus).toFixed(2)));
          break;
        }
        case 'wf-nova':
          if (isFinalHandOfRound) {
            applyXMult(j, displayName, 2);
          }
          break;
        case 'wf-octavia': {
          const beat = ((sourceJoker.counter % 4) + 4) % 4;
          if (beat === 0) {
            addFlatChips(j, displayName, 70);
          } else if (beat === 1) {
            addFlatMult(j, displayName, 14);
          } else if (beat === 2) {
            applyXMult(j, displayName, 1.65);
          } else {
            run.money += 5;
            events.push({
              id: `ev_${seq++}`,
              targetType: 'joker',
              targetId: j.instanceId,
              label: `${displayName} · Compás 4/4`,
              deltaText: '+$5',
              tone: 'money',
              chipsAfter: chips,
              multAfter: mult,
            });
            if (!conservativeEstimate) {
              run.handLevels[handName].level += 1;
              events.push({
                id: `ev_${seq++}`,
                targetType: 'joker',
                targetId: j.instanceId,
                label: displayName,
                deltaText: `${handName} Nv.${run.handLevels[handName].level}`,
                tone: 'rule',
                chipsAfter: chips,
                multAfter: mult,
              });
            }
          }
          if (jIdx === targetIdx && !conservativeEstimate) {
            sourceJoker.counter = (sourceJoker.counter + 1) % 4;
          }
          break;
        }
        case 'wf-chroma': {
          const elem = ((sourceJoker.counter % 4) + 4) % 4;
          if (elem === 0) {
            addFlatMult(j, `${displayName} · Fuego`, 18);
          } else if (elem === 1) {
            addFlatChips(j, `${displayName} · Hielo`, 130);
          } else if (elem === 2) {
            run.money += 5;
            events.push({
              id: `ev_${seq++}`,
              targetType: 'joker',
              targetId: j.instanceId,
              label: `${displayName} · Eléctrico`,
              deltaText: '+$5',
              tone: 'money',
              chipsAfter: chips,
              multAfter: mult,
            });
          } else {
            applyXMult(j, `${displayName} · Toxina`, 2);
          }
          if (jIdx === targetIdx && !conservativeEstimate) {
            sourceJoker.counter = (sourceJoker.counter + 1) % 4;
          }
          break;
        }
        case 'wf-uriel': {
          const ablazeDeckCount = run.deck.filter((c) => getPlayingCardEdition(c) === 'ablaze').length;
          applyXMult(j, displayName, Number((1.75 + ablazeDeckCount * 0.2).toFixed(2)));
          break;
        }
        case 'wf-jade': {
          if (isFirstHandOfRound && !conservativeEstimate) {
            const randKind = pickRandom(['tarot', 'planet'] as const, rng);
            addRandomConsumableIfRoom(run, randKind, rng);
          }
          if (run.consumables.length > 0) {
            addFlatChips(j, displayName, run.consumables.length * 25);
            addFlatMult(j, displayName, run.consumables.length * 6);
          }
          if (run.blindType === 'boss') {
            run.money += 3;
            events.push({
              id: `ev_${seq++}`,
              targetType: 'joker',
              targetId: j.instanceId,
              label: `${displayName} · Boss`,
              deltaText: '+$3',
              tone: 'money',
              chipsAfter: chips,
              multAfter: mult,
            });
          }
          break;
        }
        case 'wf-stalker': {
          const baseStalker = run.blindType === 'boss' ? 2.5 : 1.5;
          const stalkerScaled = Math.max(0, sourceJoker.xMult - 1);
          applyXMult(j, displayName, Number((baseStalker + stalkerScaled).toFixed(2)));
          break;
        }
        case 'wf-jade-stalker': {
          const hasDuo = run.jokers.some(
            (other) =>
              !other.disabledForHand &&
              (resolveWarframeRuleId(other.jokerId) === 'wf-jade' ||
                resolveWarframeRuleId(other.jokerId) === 'wf-stalker')
          );
          applyXMult(j, displayName, hasDuo ? 3 : 1.75);
          break;
        }
        // ---- Fate: Unlimited Blade Works L->R Joker Activation ----
        case 'ubw-shirou': {
          const forjadaScored = nonDebuffedScoring.filter(
            (c) => getPlayingCardEdition(c) === 'forjada'
          ).length;
          if (forjadaScored > 0) {
            addFlatChips(j, displayName, forjadaScored * 25);
            addFlatMult(j, displayName, forjadaScored * 6);
          }
          if (!conservativeEstimate && jIdx === targetIdx) {
            const donor = playedCards.find(
              (c) =>
                !isCardDebuffed(c, run) &&
                (getPlayingCardEdition(c) !== 'base' || getCardEnhancement(c) !== 'none')
            );
            const targetInHand = run.hand.find(
              (c) => getPlayingCardEdition(c) === 'base' && getCardEnhancement(c) === 'none'
            );
            if (donor && targetInHand) {
              const donorEd = getPlayingCardEdition(donor);
              const donorEnh = getCardEnhancement(donor);
              if (donorEd !== 'base') targetInHand.edition = donorEd;
              if (donorEnh !== 'none') targetInHand.enhancement = donorEnh;
              const deckCopy = run.deck.find((d) => d.id === targetInHand.id);
              if (deckCopy) {
                if (donorEd !== 'base') deckCopy.edition = donorEd;
                if (donorEnh !== 'none') deckCopy.enhancement = donorEnh;
              }
              events.push({
                id: `ev_${seq++}`,
                targetType: 'joker',
                targetId: j.instanceId,
                label: displayName,
                deltaText: `Trace On → ${formatCardLabel(targetInHand)}`,
                tone: 'rule',
                chipsAfter: chips,
                multAfter: mult,
              });
            }
          }
          break;
        }
        case 'ubw-rin': {
          if (
            run.blindType === 'boss' &&
            isFirstHandOfRound &&
            sourceJoker.counter > 0
          ) {
            const gems = sourceJoker.counter;
            addFlatMult(j, `${displayName} · Joyas`, gems * 3);
            const refund = Math.floor(gems / 2);
            if (!conservativeEstimate) {
              run.money += refund;
              rinDetonatedIds.add(sourceJoker.instanceId);
            }
            if (refund > 0) {
              events.push({
                id: `ev_${seq++}`,
                targetType: 'joker',
                targetId: j.instanceId,
                label: `${displayName} · Joyas`,
                deltaText: `+$${refund}`,
                tone: 'money',
                chipsAfter: chips,
                multAfter: mult,
              });
            }
          }
          break;
        }
        case 'ubw-saber': {
          applyXMult(j, displayName, Number(Math.min(3.5, Math.max(1.4, sourceJoker.xMult)).toFixed(2)));
          break;
        }
        case 'ubw-archer': {
          const forjadaScored = nonDebuffedScoring.filter(
            (c) => getPlayingCardEdition(c) === 'forjada'
          ).length;
          if (!conservativeEstimate && forjadaScored > 0 && !archerScaledIds.has(sourceJoker.instanceId)) {
            sourceJoker.bonusChips += forjadaScored * 15;
            archerScaledIds.add(sourceJoker.instanceId);
          }
          if (sourceJoker.bonusChips > 0) {
            addFlatChips(j, displayName, sourceJoker.bonusChips);
          }
          const blacks = nonDebuffedScoring.filter(
            (c) => cardMatchesSuit(c, 'Spades', run.jokers) || cardMatchesSuit(c, 'Clubs', run.jokers)
          ).length;
          const reds = nonDebuffedScoring.filter(
            (c) => cardMatchesSuit(c, 'Hearts', run.jokers) || cardMatchesSuit(c, 'Diamonds', run.jokers)
          ).length;
          if (blacks > 0 && blacks % 2 === 0 && reds > 0 && reds % 2 === 0) {
            applyXMult(j, `${displayName} · Doble Filo`, 1.8);
          }
          break;
        }
        case 'ubw-rider': {
          const stoneScored = nonDebuffedScoring.filter(
            (c) => getCardEnhancement(c) === 'stone'
          ).length;
          for (let s = 0; s < stoneScored; s++) {
            applyXMult(j, `${displayName} · Piedra`, 1.2);
          }
          if (!conservativeEstimate && jIdx === targetIdx) {
            const scoringIds = new Set(scoringCards.map((c) => c.id));
            for (const pc of playedCards) {
              if (!scoringIds.has(pc.id) && isFaceCard(pc, run.jokers) && getCardEnhancement(pc) !== 'stone') {
                pc.enhancement = 'stone';
                const dk = run.deck.find((d) => d.id === pc.id);
                if (dk) dk.enhancement = 'stone';
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: `${displayName} · Petrifica`,
                  deltaText: `${formatCardLabel(pc)} → Stone`,
                  tone: 'rule',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
            }
          }
          break;
        }
        case 'ubw-gilgamesh': {
          const over = Math.max(0, run.money - 10);
          const gMult = Number(Math.min(4, Math.max(1.2, 1.2 + over * 0.05)).toFixed(2));
          applyXMult(j, displayName, gMult);
          break;
        }
        case 'ubw-ubw': {
          const enhancedDeckCount = run.deck.filter(
            (c) => getPlayingCardEdition(c) !== 'base' || getCardEnhancement(c) !== 'none'
          ).length;
          const ubwFactor = Number(Math.min(10, 2 + enhancedDeckCount * 0.12).toFixed(2));
          applyXMult(j, displayName, ubwFactor);
          break;
        }
        // ---- Honkai: Star Rail L->R Joker Activation ----
        case 'hsr-firefly': {
          const all2To10 =
            scoringCards.length > 0 &&
            scoringCards.every((c) => {
              if (getCardEnhancement(c) === 'stone') return false;
              const r = getEffectiveRank(c, run.jokers);
              return r >= 2 && r <= 10;
            });
          if (all2To10) {
            addFlatChips(j, displayName, 30);
            addFlatMult(j, displayName, 5);
          }
          break;
        }
        case 'hsr-robin':
          if (sourceJoker.bonusMult > 0) {
            addFlatMult(j, displayName, sourceJoker.bonusMult);
          }
          break;
        case 'hsr-firefly-sam': {
          const samFactor = Number((1 + (run.destroyedJokersCount ?? 0) * 0.5).toFixed(2));
          if (samFactor > 1) {
            applyXMult(j, displayName, samFactor);
          }
          break;
        }
        case 'prod-hsr-firefly':
          addFlatChips(j, displayName, sourceJoker.bonusChips);
          addFlatMult(j, displayName, sourceJoker.bonusMult);
          if (sourceJoker.xMult > 1) {
            applyXMult(j, displayName, sourceJoker.xMult);
          }
          break;
        case 'hsr-acheron-nihilidad':
          if (playedCards.length === 4 && scoringCards.length === 4) {
            applyXMult(j, displayName, 3);
          }
          break;
        case 'hsr-silver-wolf':
          addFlatChips(j, displayName, 9);
          addFlatMult(j, displayName, 3);
          break;
        case 'hsr-march-evernight':
          if (playedNominalSum === 22) {
            chips = Number((chips * 2).toFixed(2));
            events.push({
              id: `ev_${seq++}`,
              targetType: 'joker',
              targetId: j.instanceId,
              label: displayName,
              deltaText: 'X2 Chips',
              tone: 'chips',
              chipsAfter: chips,
              multAfter: mult,
            });
            applyXMult(j, displayName, 2);
          }
          break;
        case 'hsr-phainon': {
          addFlatChips(j, displayName, sourceJoker.bonusChips);
          addFlatMult(j, displayName, sourceJoker.bonusMult);
          const activePhainonIndices = run.jokers
            .map((x, k) => (!x.disabledForHand && x.jokerId === 'hsr-phainon' ? k : -1))
            .filter((k) => k >= 0);
          const lastPhainonIdx = activePhainonIndices[activePhainonIndices.length - 1] ?? -1;
          if (
            activePhainonIndices.length >= 3 &&
            jIdx === lastPhainonIdx &&
            jt === jokerActivations - 1 &&
            !phainonTrioApplied
          ) {
            phainonTrioApplied = true;
            applyXMult(j, `${displayName} · Trío`, 2.5);
          }
          break;
        }
        case 'hsr-azuriel-acheron-e':
          if (playedCards.length === 1 && handName === 'High Card') {
            addFlatChips(j, displayName, 60);
            if (!conservativeEstimate && rollChance(1, 2, run.jokers, rng)) {
              const soloCard = playedCards[0];
              if (getCardEnhancement(soloCard) !== 'glass') {
                soloCard.enhancement = 'glass';
                const dc = run.deck.find((d) => d.id === soloCard.id);
                if (dc) dc.enhancement = 'glass';
                events.push({
                  id: `ev_${seq++}`,
                  targetType: 'joker',
                  targetId: j.instanceId,
                  label: displayName,
                  deltaText: 'Glass Card',
                  tone: 'rule',
                  chipsAfter: chips,
                  multAfter: mult,
                });
              }
            }
          }
          break;
        case 'hsr-cyrene-e':
          if (isFirstHandOfRound) {
            chips = Number((chips * 3).toFixed(2));
            events.push({
              id: `ev_${seq++}`,
              targetType: 'joker',
              targetId: j.instanceId,
              label: displayName,
              deltaText: 'X3 Chips',
              tone: 'chips',
              chipsAfter: chips,
              multAfter: mult,
            });
          }
          break;
        case 'hsr-cyrene':
          if (isFinalHandOfRound) {
            applyXMult(j, displayName, 4);
          }
          break;
        case 'prod-hsr-silver-wolf':
          if (playedCards.length === 1 && handName === 'High Card') {
            chips = Number((chips * 9).toFixed(2));
            events.push({
              id: `ev_${seq++}`,
              targetType: 'joker',
              targetId: j.instanceId,
              label: displayName,
              deltaText: 'X9 Chips',
              tone: 'chips',
              chipsAfter: chips,
              multAfter: mult,
            });
            applyXMult(j, displayName, 9);
          }
          break;
        case 'prod-22-de-marzo': {
          const twosPlayed = playedCards.filter(
            (c) => !isCardDebuffed(c, run) && getCardEnhancement(c) !== 'stone' && getEffectiveRank(c, run.jokers) === 2
          ).length;
          if (twosPlayed > 0) {
            addFlatChips(j, displayName, 22 * twosPlayed);
          }
          if (sourceJoker.bonusMult > 0) {
            addFlatMult(j, displayName, sourceJoker.bonusMult);
          }
          if (playedNominalSum === 22) {
            mult = Number(Math.max(0, mult + 22).toFixed(2));
            if (!conservativeEstimate) {
              sourceJoker.bonusMult += 22;
              run.money += 22;
            }
            events.push({
              id: `ev_${seq++}`,
              targetType: 'joker',
              targetId: j.instanceId,
              label: displayName,
              deltaText: '+22M perm. · +$22',
              tone: 'money',
              chipsAfter: chips,
              multAfter: mult,
            });
          }
          if (run.deck.length === 22) {
            applyXMult(j, displayName, 22);
          }
          break;
        }
        }
      }

      // Strict Balatro Order: Joker's own Edition executes immediately after its own/copied ability
      applyOwnJokerEdition(j);
    }

    if (!conservativeEstimate && rinDetonatedIds.size > 0) {
      for (const jk of run.jokers) {
        if (rinDetonatedIds.has(jk.instanceId)) {
          jk.counter = 0;
        }
      }
    }

    // Observatory Voucher: Planet cards in consumables give X1.5 Mult when their poker hand is played
    if (hasVoucher(run, 'observatory')) {
      for (const c of run.consumables) {
        if (c.kind !== 'planet') continue;
        const pSpec = PLANET_MAP[c.planetId];
        if (pSpec.handName === handName || (c.planetId === 'neptune' && handName === 'Royal Flush')) {
          mult = Number((mult * 1.5).toFixed(2));
          events.push({
            id: `ev_${seq++}`,
            targetType: 'joker',
            targetId: c.instanceId,
            label: `Observatory (${pSpec.name})`,
            deltaText: 'X1.5 Mult',
            tone: 'xmult',
            chipsAfter: chips,
            multAfter: mult,
          });
        }
      }
    }
  }

  // Also check Matador if Boss Blind ability triggered
  if (triggeredBossForMatador) {
    for (let i = 0; i < run.jokers.length; i++) {
      if (run.jokers[i].disabledForHand) continue;
      if (getEffectiveJokerSpecId(run.jokers, i) === 'bal-129-matador') {
        run.money += 8;
        events.push({
          id: `ev_${seq++}`,
          targetType: 'joker',
          targetId: run.jokers[i].instanceId,
          label: 'Matador',
          deltaText: '+$8',
          tone: 'money',
          chipsAfter: chips,
          multAfter: mult,
        });
      }
    }
  }

  if (run.deckId === 'plasma') {
    const balanced = Math.floor((chips + mult) / 2);
    chips = balanced;
    mult = balanced;
    events.push({
      id: `ev_${seq++}`,
      targetType: 'hand',
      targetId: 'plasma-balance',
      label: 'Plasma Deck',
      deltaText: `⚖ ${balanced} × ${balanced}`,
      tone: 'rule',
      chipsAfter: chips,
      multAfter: mult,
    });
  }

  let handScore = Math.round(chips * mult);
  // Lancer (Gáe Bolg): once per round, if score < 65% of target with Hearts or Diamonds scored, reverse fate (X2 total)
  const scoringIdSetForLancer = new Set(evalRes.scoringCardIds);
  const hasRedScoredForLancer = playedCards.some(
    (c) =>
      scoringIdSetForLancer.has(c.id) &&
      !isCardDebuffed(c, run) &&
      (cardMatchesSuit(c, 'Hearts', run.jokers) || cardMatchesSuit(c, 'Diamonds', run.jokers))
  );
  if (
    !conservativeEstimate &&
    hasRedScoredForLancer &&
    run.targetScore > 0 &&
    handScore < run.targetScore * 0.65
  ) {
    for (let idx = 0; idx < run.jokers.length; idx++) {
      const jk = run.jokers[idx];
      if (jk.disabledForHand || jk.midasTriggeredThisRound) continue;
      if (getEffectiveJokerSpecId(run.jokers, idx) !== 'ubw-lancer') continue;
      jk.midasTriggeredThisRound = true;
      handScore = Math.round(handScore * 2);
      const lancerLabel =
        jk.jokerId === 'ubw-lancer'
          ? 'Lancer · Gáe Bolg'
          : `${getAnyJokerSpec(jk.jokerId)?.name ?? 'Copia'} → Gáe Bolg`;
      events.push({
        id: `ev_${seq++}`,
        targetType: 'joker',
        targetId: jk.instanceId,
        label: lancerLabel,
        deltaText: 'X2 Final (Destino invertido)',
        tone: 'xmult',
        chipsAfter: chips,
        multAfter: mult,
      });
      if (handScore >= run.targetScore * 0.65) break;
    }
  }
  run.roundScore += handScore;
  run.lastPlayedScore = handScore;
  run.lastPlayedHandName = handName;
  run.bestHandScore = Math.max(run.bestHandScore, handScore);

  // Glass Card break check (1 in 4 chance after hand finishes scoring)
  for (const card of scoredGlassCards) {
    if (rollChance(1, 4, run.jokers, rng)) {
      shatteredGlassIds.add(card.id);
      run.deck = run.deck.filter((d) => d.id !== card.id);
      run.cardsDestroyedCount += 1;
      run.glassDestroyedCount += 1;
      if (isFaceCard(card, run.jokers)) {
        for (const jk of run.jokers) {
          if (jk.jokerId === 'bal-146-canio') {
            jk.xMult = Number((jk.xMult + 1).toFixed(2));
          }
        }
      }
      events.push({
        id: `ev_${seq++}`,
        targetType: 'card',
        targetId: card.id,
        label: formatCardLabel(card),
        deltaText: 'Glass rota',
        tone: 'rule',
        chipsAfter: chips,
        multAfter: mult,
      });
    }
  }

  // Track cards played this Ante for The Pillar
  for (const c of playedCards) {
    if (!run.playedCardIdsThisAnte.includes(c.id)) {
      run.playedCardIdsThisAnte.push(c.id);
    }
  }

  // Sixth Sense: if first hand of round is single 6, destroy it & create a Spectral card
  const destroyedPlayedIds = new Set<string>(shatteredGlassIds);
  if (
    isFirstHandOfRound &&
    playedCards.length === 1 &&
    getCardEnhancement(playedCards[0]) !== 'stone' &&
    getEffectiveRank(playedCards[0], run.jokers) === 6
  ) {
    if (hasRuleJoker(run.jokers, 'bal-054-sixth-sense')) {
      const sixCard = playedCards[0];
      if (!destroyedPlayedIds.has(sixCard.id)) {
        destroyedPlayedIds.add(sixCard.id);
        run.deck = run.deck.filter((c) => c.id !== sixCard.id);
        run.cardsDestroyedCount += 1;
        if (isFaceCard(sixCard, run.jokers)) {
          for (const jk of run.jokers) {
            if (jk.jokerId === 'bal-146-canio') {
              jk.xMult = Number((jk.xMult + 1).toFixed(2));
            }
          }
        }
      }
      addRandomConsumableIfRoom(run, 'spectral', rng);
    }
  }

  const survivingPlayed = playedCards.filter((c) => !destroyedPlayedIds.has(c.id));

  // Ember Warframe: 1 in 2 chance after hand finishes to ignite 1 scored base-edition card into En Llamas
  if (!conservativeEstimate && survivingPlayed.length > 0) {
    for (let jIdx = 0; jIdx < run.jokers.length; jIdx++) {
      const jk = run.jokers[jIdx];
      if (jk.disabledForHand) continue;
      const eff = getEffectiveJokerSpecId(run.jokers, jIdx);
      if (!eff || resolveWarframeRuleId(eff) !== 'wf-ember') continue;
      if (!rollChance(1, 2, run.jokers, rng)) continue;
      const candidates = survivingPlayed.filter(
        (c) => !isCardDebuffed(c, run) && getPlayingCardEdition(c) === 'base'
      );
      if (candidates.length === 0) continue;
      const chosen = pickRandom(candidates, rng);
      chosen.edition = 'ablaze';
      const deckCard = run.deck.find((d) => d.id === chosen.id);
      if (deckCard) deckCard.edition = 'ablaze';
      events.push({
        id: `ev_${seq++}`,
        targetType: 'joker',
        targetId: jk.instanceId,
        label: getAnyJokerSpec(eff)?.name ?? 'Ember',
        deltaText: `${formatCardLabel(chosen)} 🔥`,
        tone: 'rule',
        chipsAfter: chips,
        multAfter: mult,
        editionTrigger: 'ablaze',
      });
    }
    // Unlimited Blade Works (Legendary): 1 in 2 chance after hand to project Forjada onto 1 scored base-edition card
    for (let jIdx = 0; jIdx < run.jokers.length; jIdx++) {
      const jk = run.jokers[jIdx];
      if (jk.disabledForHand) continue;
      const eff = getEffectiveJokerSpecId(run.jokers, jIdx);
      if (eff !== 'ubw-ubw') continue;
      if (!rollChance(1, 2, run.jokers, rng)) continue;
      const candidates = survivingPlayed.filter(
        (c) => !isCardDebuffed(c, run) && getPlayingCardEdition(c) === 'base'
      );
      if (candidates.length === 0) continue;
      const chosen = pickRandom(candidates, rng);
      chosen.edition = 'forjada';
      const deckCard = run.deck.find((d) => d.id === chosen.id);
      if (deckCard) deckCard.edition = 'forjada';
      events.push({
        id: `ev_${seq++}`,
        targetType: 'joker',
        targetId: jk.instanceId,
        label: 'Unlimited Blade Works',
        deltaText: `${formatCardLabel(chosen)} · Forjada`,
        tone: 'rule',
        chipsAfter: chips,
        multAfter: mult,
        editionTrigger: 'forjada',
      });
    }
  }

  if (survivingPlayed.length > 0) {
    run.discardPile.push(...survivingPlayed.map((c) => ({ ...c, faceDown: false })));
  }

  // Decay Ice Cream & Seltzer after played hand
  const expiredJokerIds = new Set<string>();
  for (const j of run.jokers) {
    if (j.jokerId === 'bal-050-ice-cream') {
      j.bonusChips -= 5;
      if (j.bonusChips <= 0) expiredJokerIds.add(j.instanceId);
    } else if (j.jokerId === 'bal-102-seltzer' && j.handsLeft !== null) {
      j.handsLeft -= 1;
      if (j.handsLeft <= 0) expiredJokerIds.add(j.instanceId);
    }
  }
  if (expiredJokerIds.size > 0) {
    run.jokers = run.jokers.filter((j) => !expiredJokerIds.has(j.instanceId));
  }

  // Boss: The Hook discards 2 random cards remaining in hand
  if (bossActive && boss?.id === 'the-hook' && run.hand.length > 0 && run.roundScore < run.targetScore) {
    const toHook = shuffleArray(run.hand, rng).slice(0, Math.min(2, run.hand.length));
    const hookIds = new Set(toHook.map((c) => c.id));
    run.hand = run.hand.filter((c) => !hookIds.has(c.id));
    run.discardPile.push(...toHook.map((c) => ({ ...c, faceDown: false })));
  }

  const destroyedCardsSnapshot = playedCards
    .filter((c) => destroyedPlayedIds.has(c.id))
    .map((c) => ({ ...c }));

  // Check Blind Clear / Out of Hands
  if (run.roundScore >= run.targetScore) {
    return {
      run: finalizeBlindVictory(run, rng),
      events,
      handScore,
      destroyedCards: destroyedCardsSnapshot,
    };
  }

  if (run.handsLeft <= 0) {
    // Castorice: in Small or Big Blind, survive & advance round with $0 hands/interest, then self-destruct
    if (run.blindType === 'small' || run.blindType === 'big') {
      const castoriceIdx = run.jokers.findIndex((j) => j.jokerId === 'hsr-castorice' && !j.disabledForHand);
      if (castoriceIdx !== -1) {
        run.jokers.splice(castoriceIdx, 1);
        run.destroyedJokersCount += 1;
        run.roundScore = run.targetScore;
        const savedRun = finalizeBlindVictory(run, rng, { zeroHandsAndInterest: true });
        savedRun.statusBanner = '¡Castorice se sacrificó para salvarte en esta Blind!';
        return { run: savedRun, events, handScore, destroyedCards: destroyedCardsSnapshot };
      }
    }
    // Mr. Bones save check (>= 25% of targetScore)
    const mrBonesIdx = run.jokers.findIndex((j) => j.jokerId === 'bal-107-mr-bones' && !j.disabledForHand);
    if (mrBonesIdx !== -1 && run.roundScore >= run.targetScore * 0.25) {
      run.jokers.splice(mrBonesIdx, 1);
      run.destroyedJokersCount += 1;
      run.roundScore = run.targetScore;
      const savedRun = finalizeBlindVictory(run, rng);
      savedRun.statusBanner = '¡Mr. Bones se sacrificó para salvar la partida!';
      return { run: savedRun, events, handScore, destroyedCards: destroyedCardsSnapshot };
    }
    run.phase = 'game_over';
    run.statusBanner =
      run.ante > 8
        ? `Derrota en Ante ${run.ante} (Infinito) · Faltaron ${(run.targetScore - run.roundScore).toLocaleString()} Chips`
        : `Derrota en Ante ${run.ante}/8 · Faltaron ${(run.targetScore - run.roundScore).toLocaleString()} Chips`;
    run.lastScoringEvents = events;
    return { run, events, handScore, destroyedCards: destroyedCardsSnapshot };
  }

  // Draw replacement cards for next hand
  if (bossActive && boss?.id === 'the-serpent') {
    drawCardsToHand(run, 3, rng, 'exact_count');
  } else {
    drawCardsToHand(run, getEffectiveHandSize(run), rng, 'after_play');
  }

  updateCrimsonHeartAndCeruleanBell(run, rng, false);
  run.lastScoringEvents = events;
  run.statusBanner = `${handName}: +${handScore.toLocaleString()} pts`;
  return { run, events, handScore, destroyedCards: destroyedCardsSnapshot };
}

/**
 * Detects Jokers whose tracked live state changed between two run snapshots
 * (e.g., Flash Card on reroll, Red Card on booster skip, Manhattan Cafe on consumable,
 * Constellation on planet, Hologram on card added, Ceremonial Dagger/Madness on blind start).
 */
export function detectJokerStateTriggers(
  prevRun: DaglatroRunState,
  nextRun: DaglatroRunState
): JokerTriggerFeedback[] {
  if (prevRun.runId !== nextRun.runId) return [];
  const prevById = new Map<string, ActiveJoker>();
  for (const j of prevRun.jokers) prevById.set(j.instanceId, j);

  const triggers: JokerTriggerFeedback[] = [];
  let tSeq = 0;
  for (const j of nextRun.jokers) {
    const prev = prevById.get(j.instanceId);
    if (!prev) continue;
    const label = getAnyJokerSpec(j.jokerId)?.name ?? j.jokerId;

    const dChips = Number((j.bonusChips - prev.bonusChips).toFixed(2));
    const dMult = Number((j.bonusMult - prev.bonusMult).toFixed(2));
    const dXMult = Number((j.xMult - prev.xMult).toFixed(2));

    if (dXMult !== 0) {
      triggers.push({
        id: `jtrig_${nextRun.runId}_${tSeq++}_${j.instanceId}`,
        jokerInstanceId: j.instanceId,
        label,
        deltaText: dXMult > 0 ? `+X${dXMult}` : `${dXMult}X`,
        tone: dXMult > 0 ? 'xmult' : 'rule',
      });
    } else if (dMult !== 0) {
      triggers.push({
        id: `jtrig_${nextRun.runId}_${tSeq++}_${j.instanceId}`,
        jokerInstanceId: j.instanceId,
        label,
        deltaText: dMult > 0 ? `+${dMult} Mult` : `${dMult} Mult`,
        tone: dMult > 0 ? 'mult' : 'rule',
      });
    } else if (dChips !== 0) {
      triggers.push({
        id: `jtrig_${nextRun.runId}_${tSeq++}_${j.instanceId}`,
        jokerInstanceId: j.instanceId,
        label,
        deltaText: dChips > 0 ? `+${dChips} Chips` : `${dChips} Chips`,
        tone: dChips > 0 ? 'chips' : 'rule',
      });
    } else if (j.counter !== prev.counter && j.jokerId !== 'bal-080-turtle-bean') {
      if (j.jokerId === 'bal-148-yorick') {
        triggers.push({
          id: `jtrig_${nextRun.runId}_${tSeq++}_${j.instanceId}`,
          jokerInstanceId: j.instanceId,
          label,
          deltaText: `${j.counter}/23`,
          tone: 'rule',
        });
      } else if (j.counter > prev.counter) {
        triggers.push({
          id: `jtrig_${nextRun.runId}_${tSeq++}_${j.instanceId}`,
          jokerInstanceId: j.instanceId,
          label,
          deltaText: `+${j.counter - prev.counter}`,
          tone: 'rule',
        });
      }
    } else if (!prev.midasTriggeredThisRound && j.midasTriggeredThisRound) {
      triggers.push({
        id: `jtrig_${nextRun.runId}_${tSeq++}_${j.instanceId}`,
        jokerInstanceId: j.instanceId,
        label,
        deltaText: '¡Activa!',
        tone: 'rule',
      });
    }
  }
  return triggers;
}

export function discardCardsWithFeedback(
  prevRun: DaglatroRunState,
  selectedIds: readonly string[],
  rng: RngFn = Math.random
): DiscardCardsResult {
  if (prevRun.phase !== 'playing' || prevRun.discardsLeft <= 0 || selectedIds.length === 0) {
    return { run: prevRun, triggers: [] };
  }
  const run: DaglatroRunState = structuredClone(prevRun);
  const selectedSet = new Set(selectedIds);
  if (run.forcedCardId && run.hand.some((c) => c.id === run.forcedCardId) && selectedSet.has(run.forcedCardId)) {
    return {
      run: {
        ...prevRun,
        statusBanner: 'Cerulean Bell: la carta marcada no se puede descartar.',
      },
      triggers: [],
    };
  }
  const discarded = run.hand.filter((c) => selectedSet.has(c.id));
  if (discarded.length === 0) return { run: prevRun, triggers: [] };

  const triggers: JokerTriggerFeedback[] = [];
  let tSeq = 0;
  const pushTrig = (
    joker: ActiveJoker,
    deltaText: string,
    tone: JokerTriggerFeedback['tone']
  ) => {
    triggers.push({
      id: `dtrig_${tSeq++}_${joker.instanceId}`,
      jokerInstanceId: joker.instanceId,
      label: getAnyJokerSpec(joker.jokerId)?.name ?? joker.jokerId,
      deltaText,
      tone,
    });
  };

  const isFirstDiscard = run.discardsUsedThisRound === 0;
  run.discardsLeft -= 1;
  run.discardsUsedThisRound += 1;
  run.hand = run.hand.filter((c) => !selectedSet.has(c.id));

  // Burnt Joker: upgrade first discarded poker hand level
  if (isFirstDiscard) {
    const evalDisc = evaluatePokerHand(discarded, run.jokers, run.handLevels);
    for (let i = 0; i < run.jokers.length; i++) {
      if (run.jokers[i].disabledForHand) continue;
      if (getEffectiveJokerSpecId(run.jokers, i) === 'bal-144-burnt-joker') {
        run.handLevels[evalDisc.handName].level += 1;
        pushTrig(
          run.jokers[i],
          `${evalDisc.handName} Nv.${run.handLevels[evalDisc.handName].level}`,
          'rule'
        );
      }
    }
  }

  // Purple Seal: creates random Tarot card when discarded (if not debuffed and space available)
  for (const c of discarded) {
    if (!isCardDebuffed(c, run) && getCardSeal(c) === 'purple') {
      addRandomConsumableIfRoom(run, 'tarot', rng);
    }
  }

  // Caster (Rule Breaker): discarding 4+ cards of 3+ distinct suits stamps Command Seal on 1 unsealed card in hand and grants +$4
  if (discarded.length >= 4 && hasRuleJoker(run.jokers, 'ubw-caster')) {
    const nonStoneDisc = discarded.filter((c) => getCardEnhancement(c) !== 'stone');
    const baseSuits = new Set(
      nonStoneDisc.filter((c) => getCardEnhancement(c) !== 'wild').map((c) => c.suit)
    );
    const wildDiscCount = nonStoneDisc.filter((c) => getCardEnhancement(c) === 'wild').length;
    const distinctDiscSuits = Math.min(4, baseSuits.size + wildDiscCount);
    if (distinctDiscSuits >= 3) {
      for (let i = 0; i < run.jokers.length; i++) {
        const caster = run.jokers[i];
        if (caster.disabledForHand) continue;
        if (getEffectiveJokerSpecId(run.jokers, i) !== 'ubw-caster') continue;
        const target = run.hand.find((c) => getCardSeal(c) === 'none');
        if (target) {
          target.seal = 'command';
          const deckCopy = run.deck.find((d) => d.id === target.id);
          if (deckCopy) deckCopy.seal = 'command';
        }
        run.money += 4;
        pushTrig(caster, target ? 'Sello Mando · +$4' : '+$4', 'money');
      }
    }
  }

  // Trading Card: first discard of round with 1 card -> destroy it & earn $3
  let destroyedSingle = false;
  if (isFirstDiscard && discarded.length === 1 && hasRuleJoker(run.jokers, 'bal-095-trading-card')) {
    destroyedSingle = true;
    const victim = discarded[0];
    run.deck = run.deck.filter((c) => c.id !== victim.id);
    run.cardsDestroyedCount += 1;
    if (getCardEnhancement(victim) === 'glass') run.glassDestroyedCount += 1;
    run.money += 3;
    const tradingHolder = run.jokers.find(
      (jk, idx) => !jk.disabledForHand && getEffectiveJokerSpecId(run.jokers, idx) === 'bal-095-trading-card'
    );
    if (tradingHolder) {
      pushTrig(tradingHolder, '+$3', 'money');
    }
    if (isFaceCard(victim, run.jokers)) {
      for (const j of run.jokers) {
        if (j.jokerId === 'bal-146-canio') {
          j.xMult = Number((j.xMult + 1).toFixed(2));
          pushTrig(j, '+X1 Mult', 'xmult');
        }
      }
    }
  }

  // Valkyr Warframe: discard exactly 1 card of rank 2-6 -> destroy it & gain +X0.15 Mult
  const singleDiscEffRank = discarded.length === 1 ? getEffectiveRank(discarded[0], run.jokers) : 0;
  if (
    discarded.length === 1 &&
    getCardEnhancement(discarded[0]) !== 'stone' &&
    singleDiscEffRank >= 2 &&
    singleDiscEffRank <= 6 &&
    hasRuleJoker(run.jokers, 'wf-valkyr')
  ) {
    const victim = discarded[0];
    if (!destroyedSingle) {
      destroyedSingle = true;
      run.deck = run.deck.filter((c) => c.id !== victim.id);
      run.cardsDestroyedCount += 1;
      if (getCardEnhancement(victim) === 'glass') run.glassDestroyedCount += 1;
    }
    for (const j of run.jokers) {
      if (!j.disabledForHand && resolveWarframeRuleId(j.jokerId) === 'wf-valkyr') {
        j.xMult = Number((j.xMult + 0.15).toFixed(2));
        pushTrig(j, '+X0.15', 'xmult');
      }
    }
  }

  if (!destroyedSingle) {
    run.discardPile.push(...discarded.map((c) => ({ ...c, faceDown: false })));
  }

  // Faceless Joker: +$5 if 3+ face cards discarded together
  const faceDiscardedCount = discarded.filter((c) => isFaceCard(c, run.jokers)).length;
  if (faceDiscardedCount >= 3) {
    for (let i = 0; i < run.jokers.length; i++) {
      if (!run.jokers[i].disabledForHand && getEffectiveJokerSpecId(run.jokers, i) === 'bal-057-faceless-joker') {
        run.money += 5;
        pushTrig(run.jokers[i], '+$5', 'money');
      }
    }
  }

  // Per-discard Joker effects
  for (const j of run.jokers) {
    if (j.disabledForHand) continue;
    if (j.jokerId === 'bal-058-green-joker') {
      const prevMult = j.bonusMult;
      j.bonusMult = Math.max(0, j.bonusMult - 1);
      if (j.bonusMult < prevMult) pushTrig(j, '-1 Mult', 'rule');
    } else if (j.jokerId === 'bal-100-ramen') {
      const prevX = j.xMult;
      j.xMult = Math.max(1, Number((j.xMult - 0.01 * discarded.length).toFixed(2)));
      const diff = Number((prevX - j.xMult).toFixed(2));
      if (diff > 0) pushTrig(j, `-${diff}X`, 'rule');
    } else if (j.jokerId === 'bal-130-hit-the-road') {
      const jacks = discarded.filter((c) => getCardEnhancement(c) !== 'stone' && getEffectiveRank(c, run.jokers) === 11).length;
      if (jacks > 0) {
        const gain = Number((0.5 * jacks).toFixed(2));
        j.xMult = Number((j.xMult + gain).toFixed(2));
        pushTrig(j, `+X${gain}`, 'xmult');
      }
    } else if (j.jokerId === 'bal-103-castle') {
      const matched = discarded.filter((c) => cardMatchesSuit(c, j.targetSuit, run.jokers)).length;
      if (matched > 0) {
        j.bonusChips += matched * 3;
        pushTrig(j, `+${matched * 3} Chips`, 'chips');
      }
    } else if (j.jokerId === 'bal-083-mail-in-rebate') {
      const matched = discarded.filter((c) => getCardEnhancement(c) !== 'stone' && getEffectiveRank(c, run.jokers) === j.targetRank).length;
      if (matched > 0) {
        run.money += matched * 5;
        pushTrig(j, `+$${matched * 5}`, 'money');
      }
    } else if (j.jokerId === 'bal-148-yorick') {
      j.counter -= discarded.length;
      let gained = 0;
      while (j.counter <= 0) {
        j.xMult = Number((j.xMult + 1).toFixed(2));
        j.counter += 23;
        gained += 1;
      }
      if (gained > 0) {
        pushTrig(j, `+X${gained} Mult`, 'xmult');
      } else {
        pushTrig(j, `${j.counter}/23`, 'rule');
      }
    } else if (j.jokerId === 'uma-seiun-sky' && discarded.length === 1) {
      const wasActive = j.midasTriggeredThisRound;
      j.midasTriggeredThisRound = true;
      if (!wasActive) pushTrig(j, '¡Activa!', 'rule');
    }
  }

  const boss = getActiveBossSpec(run);
  if (boss?.id === 'the-serpent' && !run.bossDisabled) {
    drawCardsToHand(run, 3, rng, 'exact_count');
  } else {
    drawCardsToHand(run, getEffectiveHandSize(run), rng, 'after_discard');
  }

  updateCrimsonHeartAndCeruleanBell(run, rng, false);
  run.statusBanner = `Descartadas ${discarded.length} carta(s)`;
  return { run, triggers };
}

export function discardCards(
  prevRun: DaglatroRunState,
  selectedIds: readonly string[],
  rng: RngFn = Math.random
): DaglatroRunState {
  return discardCardsWithFeedback(prevRun, selectedIds, rng).run;
}

function finalizeBlindVictory(
  run: DaglatroRunState,
  rng: RngFn,
  options?: { zeroHandsAndInterest?: boolean }
): DaglatroRunState {
  const preview = getBlindPreview(run);

  // Interest: $1 per $5 (capped at $5, $10 Seed Money, or $20 Money Tree), plus To the Moon (+$1 per $5 per copy)
  // Green Deck earns NO interest, instead paying $2 per remaining hand and $1 per remaining discard.
  const isGreenDeck = run.deckId === 'green';
  const moneyForInterest = Math.max(0, run.money);
  const baseInterestCap = getEffectiveInterestCap(run);
  const baseInterest = Math.min(baseInterestCap, Math.floor(moneyForInterest / 5));
  const toTheMoonCount = countRuleJoker(run.jokers, 'bal-084-to-the-moon');
  const interestEarned =
    options?.zeroHandsAndInterest || isGreenDeck
      ? 0
      : baseInterest + toTheMoonCount * Math.floor(moneyForInterest / 5);

  const handsBonus = options?.zeroHandsAndInterest
    ? 0
    : isGreenDeck
    ? run.handsLeft * 2
    : run.handsLeft;
  const jokerPayouts: Array<{ name: string; amount: number }> = [];
  if (isGreenDeck && !options?.zeroHandsAndInterest && run.discardsLeft > 0) {
    jokerPayouts.push({ name: 'Green Deck (Descartes)', amount: run.discardsLeft });
  }

  for (const j of run.jokers) {
    if (j.jokerId === 'bal-035-delayed-gratification' && run.discardsUsedThisRound === 0 && run.discardsLeft > 0) {
      jokerPayouts.push({ name: 'Delayed Gratification', amount: run.discardsLeft * 2 });
    } else if (j.jokerId === 'bal-073-cloud-9') {
      const nines = run.deck.filter((c) => getCardEnhancement(c) !== 'stone' && getEffectiveRank(c, run.jokers) === 9).length;
      if (nines > 0) jokerPayouts.push({ name: 'Cloud 9', amount: nines });
    } else if (j.jokerId === 'bal-074-rocket') {
      jokerPayouts.push({ name: 'Rocket', amount: j.counter });
      if (run.blindType === 'boss') j.counter += 2;
    } else if (j.jokerId === 'bal-090-golden-joker') {
      jokerPayouts.push({ name: 'Golden Joker', amount: 4 });
    } else if (j.jokerId === 'bal-139-satellite' && run.uniquePlanetsUsed.length > 0) {
      jokerPayouts.push({ name: 'Satellite', amount: run.uniquePlanetsUsed.length });
    } else if (j.jokerId === 'uma-seiun-sky') {
      jokerPayouts.push({ name: 'Seiun Sky', amount: j.midasTriggeredThisRound ? 4 : 2 });
    } else if (j.jokerId === 'hsr-aventurine') {
      const avenGain = Math.min(20, Math.floor(Math.max(0, run.money) / 10) * 5);
      if (avenGain > 0) jokerPayouts.push({ name: 'Aventurine', amount: avenGain });
    }
  }

  // End-of-round held-in-hand card effects (Gold Card +$3 & Blue Seal Planet creation)
  const mimeCount = countRuleJoker(run.jokers, 'bal-019-mime');
  let goldCardsTotal = 0;
  for (const held of run.hand) {
    if (isCardDebuffed(held, run)) continue;
    const heldTriggers = 1 + mimeCount + (getCardSeal(held) === 'red' ? 1 : 0);
    for (let t = 0; t < heldTriggers; t++) {
      if (getCardEnhancement(held) === 'gold') {
        goldCardsTotal += 3;
      }
      if (getCardSeal(held) === 'blue' && run.lastPlayedHandName && canFitConsumable(run)) {
        const planetId = POKER_HAND_SPECS[run.lastPlayedHandName].planetId;
        run.consumables.push(createConsumable(run, 'planet', planetId));
      }
    }
  }
  if (goldCardsTotal > 0) {
    jokerPayouts.push({ name: 'Gold Card (en mano)', amount: goldCardsTotal });
  }

  run.totalDiscardsUnused += Math.max(0, run.discardsLeft);
  run.juggleHandSizeBonus = 0;

  if (run.blindType === 'boss') {
    const investmentTags = run.pendingTags.filter((t) => t.tagId === 'investment');
    if (investmentTags.length > 0) {
      run.pendingTags = run.pendingTags.filter((t) => t.tagId !== 'investment');
      jokerPayouts.push({
        name: investmentTags.length > 1 ? `Investment Tag ×${investmentTags.length}` : 'Investment Tag',
        amount: investmentTags.length * 25,
      });
    }
  }

  // End-of-round Joker updates
  const destroyIndices = new Set<number>();
  const retiredIndices = new Set<number>();
  const giftCardCount = countRuleJoker(run.jokers, 'bal-079-gift-card');

  run.jokers.forEach((j, idx) => {
    j.faceDown = false;
    const wasPerished = j.perishableRoundsLeft === 0;
    if (j.perishableRoundsLeft !== undefined && j.perishableRoundsLeft !== null && j.perishableRoundsLeft > 0) {
      j.perishableRoundsLeft -= 1;
    }
    j.disabledForHand = j.perishableRoundsLeft === 0;
    if (j.rental) {
      jokerPayouts.push({
        name: `Rental (${getAnyJokerSpec(j.jokerId)?.name ?? 'Comodín'})`,
        amount: -3,
      });
    }
    if (wasPerished) return;

    if (j.jokerId === 'bal-038-gros-michel' && rollChance(1, 6, run.jokers, rng)) {
      destroyIndices.add(idx);
      run.grosMichelExtinct = true;
    } else if (j.jokerId === 'bal-061-cavendish' && rollChance(1, 1000, run.jokers, rng)) {
      destroyIndices.add(idx);
    } else if (j.jokerId === 'bal-046-egg') {
      j.sellBonus += 3;
    } else if (j.jokerId === 'bal-080-turtle-bean') {
      j.counter -= 1;
      if (j.counter <= 0) destroyIndices.add(idx);
    } else if (j.jokerId === 'bal-097-popcorn') {
      j.bonusMult -= 4;
      if (j.bonusMult <= 0) destroyIndices.add(idx);
    } else if (j.jokerId === 'bal-137-invisible-joker') {
      j.counter += 1;
    } else if (j.jokerId === 'bal-060-to-do-list') {
      j.targetHand = pickRandom(TO_DO_LIST_HAND_POOL, rng);
    } else if (j.jokerId === 'bal-083-mail-in-rebate') {
      j.targetRank = pickRandom(RANKS, rng);
    } else if (j.jokerId === 'bal-099-ancient-joker') {
      const otherSuits = SUITS.filter((s) => s !== j.targetSuit);
      j.targetSuit = pickRandom(otherSuits, rng);
    } else if (j.jokerId === 'bal-103-castle') {
      j.targetSuit = pickRandom(SUITS, rng);
    } else if (j.jokerId === 'bal-127-the-idol' && run.deck.length > 0) {
      const nonStoneDeck = run.deck.filter((c) => getCardEnhancement(c) !== 'stone');
      const sample = pickRandom(nonStoneDeck.length > 0 ? nonStoneDeck : run.deck, rng);
      j.targetRank = sample.rank;
      j.targetSuit = sample.suit;
    } else if (j.jokerId === 'bal-130-hit-the-road') {
      j.xMult = 1; // Resets at end of round
    } else if (j.jokerId === 'hsr-sunday' && run.playedFaceCardThisRound) {
      const faceRanks: readonly Rank[] = [11, 12, 13];
      const addedFace: PlayingCard = {
        id: nextRunUid(run, 'c'),
        suit: pickRandom(SUITS, rng),
        rank: pickRandom(faceRanks, rng),
        extraChips: 0,
      };
      run.deck.push(addedFace);
      onCardAddedToDeck(run);
    } else if (j.jokerId === 'hsr-acheron') {
      j.roundsLeft = (j.roundsLeft ?? 1) - 1;
      if (j.roundsLeft <= 0) {
        retiredIndices.add(idx);
        jokerPayouts.push({ name: 'Acheron', amount: 8 });
        if (canFitConsumable(run)) {
          run.consumables.push(createConsumable(run, 'tarot', 'the-hermit'));
        }
      }
    } else if (j.jokerId === 'hsr-the-herta') {
      for (const hName of POKER_HAND_ORDER) {
        run.handLevels[hName].level += 1;
      }
      destroyIndices.add(idx);
    } else if (j.jokerId === 'hsr-phainon') {
      j.bonusChips += 3;
      j.bonusMult += 3;
    } else if (j.jokerId === 'prod-hsr-firefly') {
      if (
        idx > 0 &&
        !destroyIndices.has(idx - 1) &&
        !retiredIndices.has(idx - 1) &&
        !run.jokers[idx - 1].eternal
      ) {
        destroyIndices.add(idx - 1);
        j.bonusChips = Number((j.bonusChips + 25).toFixed(2));
        j.bonusMult += 15;
        j.xMult = Number((j.xMult + 0.25).toFixed(2));
      }
    }

    if (giftCardCount > 0) {
      j.sellBonus += giftCardCount;
    }
  });

  if (giftCardCount > 0) {
    for (const c of run.consumables) {
      c.sellBonus += giftCardCount;
    }
  }

  const removedIndices = new Set([...destroyIndices, ...retiredIndices]);
  if (destroyIndices.size > 0) {
    run.destroyedJokersCount += destroyIndices.size;
  }
  if (removedIndices.size > 0) {
    run.jokers = run.jokers.filter((_, idx) => !removedIndices.has(idx));
  }

  const jokerTotal = jokerPayouts.reduce((s, p) => s + p.amount, 0);
  const totalEarned = preview.reward + handsBonus + interestEarned + jokerTotal;

  // Warframe Uriel: ignite 1 non-editioned card in deck/hand into En Llamas upon clearing any Blind
  for (const j of run.jokers) {
    if (resolveWarframeRuleId(j.jokerId) === 'wf-uriel') {
      const baseDeckCards = run.deck.filter((c) => getPlayingCardEdition(c) === 'base');
      if (baseDeckCards.length > 0) {
        const chosen = pickRandom(baseDeckCards, rng);
        chosen.edition = 'ablaze';
        const hCard = run.hand.find((h) => h.id === chosen.id);
        if (hCard) hCard.edition = 'ablaze';
        const dCard = run.discardPile.find((d) => d.id === chosen.id);
        if (dCard) dCard.edition = 'ablaze';
      }
    }
  }

  // Fate: UBW end-of-round updates
  for (const j of run.jokers) {
    if (j.jokerId === 'uma-tokai-teio' && run.handsPlayedThisRound === 1) {
      j.xMult = Number((j.xMult + 0.25).toFixed(2));
    } else if (j.jokerId === 'ubw-rin') {
      j.counter += 4;
    } else if (j.jokerId === 'ubw-saber' && run.handsPlayedThisRound <= 2) {
      j.xMult = Number(Math.min(3.5, Math.max(1.4, j.xMult) + 0.3).toFixed(2));
    } else if (
      j.jokerId === 'ubw-lancer' ||
      j.jokerId === 'bal-123-blueprint' ||
      j.jokerId === 'bal-138-brainstorm'
    ) {
      j.midasTriggeredThisRound = false;
    }
  }

  if (run.blindType === 'boss') {
    run.bossesDefeatedCount += 1;
    for (const j of run.jokers) {
      if (j.jokerId === 'bal-105-campfire') j.xMult = 1;
      else if (j.jokerId === 'uma-manhattan-cafe') j.bonusMult += 3;
      else if (resolveWarframeRuleId(j.jokerId) === 'wf-excalibur-umbra') j.midasTriggeredThisRound = false;
      else if (resolveWarframeRuleId(j.jokerId) === 'wf-stalker') j.xMult = Number((j.xMult + 0.2).toFixed(2));
      else if (j.jokerId === 'ubw-ubw') {
        // Project a Forged copy of the highest-value deck card + grant 1 Negative Spectral
        const cardPriority = (c: PlayingCard): number =>
          (getCardSeal(c) !== 'none' ? 1000 : 0) +
          (getPlayingCardEdition(c) !== 'base' ? 500 : 0) +
          (getCardEnhancement(c) !== 'none' ? 250 : 0) +
          c.extraChips +
          getCardChipValue(c.rank);
        const bestCard =
          run.deck.length > 0
            ? [...run.deck].sort((a, b) => cardPriority(b) - cardPriority(a))[0]
            : undefined;
        if (bestCard) {
          const cloned: PlayingCard = {
            ...structuredClone(bestCard),
            id: nextRunUid(run, 'tr'),
            edition: 'forjada',
          };
          run.deck.push(cloned);
          onCardAddedToDeck(run);
        }
        const specId = pickRandom(SPECTRAL_CARDS, rng).id;
        run.consumables.push(createConsumable(run, 'spectral', specId, true));
      }
    }

    // Anaglyph Deck: gain a Double Tag after defeating each Boss Blind
    if (run.deckId === 'anaglyph') {
      run.pendingTags.push({
        uid: nextRunUid(run, 'tag'),
        tagId: 'double',
      });
    }

    // Phainon: clone once per Boss Blind victory if < 3 copies and space available
    const phainons = run.jokers.filter((x) => x.jokerId === 'hsr-phainon');
    if (
      phainons.length > 0 &&
      phainons.length < 3 &&
      run.jokers.length < getJokerSlotLimit(run.jokers, run.vouchers, run.deckId)
    ) {
      const template = phainons[0];
      const clone: ActiveJoker = {
        ...structuredClone(template),
        instanceId: nextRunUid(run, 'jk'),
        edition:
          template.edition === 'negative' || template.edition === 'lenticular'
            ? 'base'
            : template.edition ?? 'base',
      };
      run.jokers.push(clone);
    }
  }

  run.cashOut = {
    blindName: preview.name,
    blindReward: preview.reward,
    remainingHands: handsBonus,
    handsBonus,
    interestEarned,
    interestCap: baseInterestCap + toTheMoonCount * 5,
    jokerPayouts,
    totalEarned,
    baseCoinsEarned: run.blindType === 'boss' ? calculateBossBaseCoinsReward(run.ante) : 0,
    baseCoinsCredited: false,
  };
  run.money += totalEarned;

  if (run.blindType === 'boss' && run.ante === 8) {
    run.phase = 'victory';
    run.statusBanner = '¡VICTORIA! Completaste los 8 Antes de DAGlatro.';
  } else {
    run.phase = 'cash_out';
    run.statusBanner = `${preview.name} superada · +$${totalEarned}`;
  }
  return run;
}

export function enterEndlessFromVictory(
  prevRun: DaglatroRunState,
  rng: RngFn = Math.random
): DaglatroRunState {
  if (prevRun.phase !== 'victory') return prevRun;
  const run: DaglatroRunState = structuredClone(prevRun);
  ensureBossAssignedForAnte(run, run.ante + 1, rng);
  run.phase = 'cash_out';
  run.statusBanner = 'Modo Infinito activado · ¡Cobra el premio y avanza al Ante 9!';
  return run;
}

export function getSkipTagSlotForBlind(
  run: Pick<DaglatroRunState, 'anteTags'>,
  targetBlind: 'small' | 'big'
): AnteBlindTagSlot {
  return run.anteTags[targetBlind];
}

export function getSkipTagForBlind(
  run: Pick<DaglatroRunState, 'anteTags'>,
  targetBlind: 'small' | 'big'
): SkipTagSpec {
  return SKIP_TAG_MAP[run.anteTags[targetBlind].tagId] ?? SKIP_TAG_SPECS[0];
}

function getImmediatePackIdForTag(tagId: SkipTagId): BoosterPackId | null {
  switch (tagId) {
    case 'buffoon':
      return 'buffoon-mega';
    case 'charm':
      return 'arcana-mega';
    case 'meteor':
      return 'celestial-mega';
    case 'standard':
      return 'standard-mega';
    case 'ethereal':
      return 'spectral-normal';
    default:
      return null;
  }
}

function rerollCurrentAnteBoss(run: DaglatroRunState, rng: RngFn): string {
  const currentBoss = run.anteBosses[run.ante];
  const isShowdown = run.ante > 0 && run.ante % 8 === 0;
  let candidates = BOSS_BLINDS.filter(
    (b) => b.isShowdown === isShowdown && b.id !== currentBoss && (isShowdown || b.minAnte <= run.ante)
  );
  if (candidates.length === 0) {
    candidates = BOSS_BLINDS.filter((b) => b.isShowdown === isShowdown && b.id !== currentBoss);
  }
  if (candidates.length === 0) return currentBoss ?? 'Boss Blind';
  const nextBoss = pickRandom(candidates, rng);
  run.anteBosses[run.ante] = nextBoss.id;
  return nextBoss.name;
}

function resolveCollectedSkipTag(
  run: DaglatroRunState,
  tagSlot: AnteBlindTagSlot,
  discoveredJokerIds: readonly string[],
  rng: RngFn
): string {
  const spec = SKIP_TAG_MAP[tagSlot.tagId];
  let copies = 1;
  if (tagSlot.tagId !== 'double') {
    const doubleCount = run.pendingTags.filter((t) => t.tagId === 'double').length;
    if (doubleCount > 0) {
      run.pendingTags = run.pendingTags.filter((t) => t.tagId !== 'double');
      copies += doubleCount;
    }
  }

  const copyLabel = copies > 1 ? ` ×${copies}` : '';

  const immediatePackId = getImmediatePackIdForTag(tagSlot.tagId);
  if (immediatePackId) {
    if (tagSlot.tagId === 'buffoon' && discoveredJokerIds.length === 0) {
      const fallbackCash = 5 * copies;
      run.money += fallbackCash;
      return `${spec.name}${copyLabel}: sin Comodines descubiertos (+$${fallbackCash})`;
    }
    for (let i = 0; i < copies; i++) {
      run.queuedFreePackIds.push(immediatePackId);
    }
    return `${spec.name}${copyLabel}: abre ${BOOSTER_PACK_MAP[immediatePackId].name}`;
  }

  switch (tagSlot.tagId) {
    case 'handy': {
      const gain = Math.max(0, run.totalHandsPlayed) * copies;
      run.money += gain;
      return `${spec.name}${copyLabel}: +$${gain}`;
    }
    case 'garbage': {
      const gain = Math.max(0, run.totalDiscardsUnused) * copies;
      run.money += gain;
      return `${spec.name}${copyLabel}: +$${gain}`;
    }
    case 'speed': {
      const gain = Math.max(0, run.blindsSkippedCount) * 5 * copies;
      run.money += gain;
      return `${spec.name}${copyLabel}: +$${gain}`;
    }
    case 'economy': {
      let totalGain = 0;
      for (let i = 0; i < copies; i++) {
        const gain = Math.min(40, Math.max(0, run.money));
        run.money += gain;
        totalGain += gain;
      }
      return `${spec.name}${copyLabel}: +$${totalGain}`;
    }
    case 'orbital': {
      const targetHand = tagSlot.orbitalHandName ?? pickRandom(STANDARD_POKER_HANDS, rng);
      const levels = 3 * copies;
      run.handLevels[targetHand].level += levels;
      return `${spec.name}${copyLabel}: ${targetHand} +${levels} Nv. (Nv.${run.handLevels[targetHand].level})`;
    }
    case 'boss': {
      let lastBossName = '';
      for (let i = 0; i < copies; i++) {
        lastBossName = rerollCurrentAnteBoss(run, rng);
      }
      return `${spec.name}${copyLabel}: Boss ahora es ${lastBossName}`;
    }
    case 'top-up': {
      let created = 0;
      const limit = getJokerSlotLimit(run.jokers, run.vouchers, run.deckId);
      for (let i = 0; i < 2 * copies; i++) {
        if (run.jokers.length >= limit) break;
        const picked = getEligibleJokerForPoolCreation(run, discoveredJokerIds, rng, 'Common');
        if (!picked) break;
        run.jokers.push(createActiveJoker(run, picked.id, rng, 'base'));
        created += 1;
      }
      return created > 0
        ? `${spec.name}${copyLabel}: +${created} Comodín(es) Common`
        : `${spec.name}${copyLabel}: sin hueco o Comodines descubiertos`;
    }
    default: {
      // Queueable tags: investment, double, juggle, d6, coupon, voucher, uncommon, rare, negative, foil, holographic, polychrome
      for (let i = 0; i < copies; i++) {
        run.pendingTags.push({
          uid: nextRunUid(run, 'tag'),
          tagId: tagSlot.tagId,
        });
      }
      return `${spec.name}${copyLabel} en cola`;
    }
  }
}

export function canSkipCurrentBlind(run: DaglatroRunState): boolean {
  return run.phase === 'blind_select' && (run.blindType === 'small' || run.blindType === 'big');
}

export function skipBlindFromSelect(
  prevRun: DaglatroRunState,
  discoveredJokerIds: readonly string[] = [],
  rng: RngFn = Math.random,
  unlockedUmamusumeIds: readonly string[] = [],
  unlockedWarframeIds: readonly string[] = [],
  unlockedHonkaiIds: readonly string[] = [],
  unlockedFateUbwIds: readonly string[] = []
): { run: DaglatroRunState; ok: boolean; message: string } {
  if (!canSkipCurrentBlind(prevRun)) {
    return {
      run: prevRun,
      ok: false,
      message: 'Solo puedes omitir Small o Big Blind antes de iniciarla.',
    };
  }
  const run: DaglatroRunState = structuredClone(prevRun);
  const skippedType = run.blindType as 'small' | 'big';
  const tagSlot = getSkipTagSlotForBlind(run, skippedType);

  run.blindsSkippedCount += 1;
  for (const j of run.jokers) {
    if (resolveWarframeRuleId(j.jokerId) === 'wf-stalker') {
      j.xMult = Number((j.xMult + 0.2).toFixed(2));
    }
  }

  const tagMsg = resolveCollectedSkipTag(run, tagSlot, discoveredJokerIds, rng);

  run.blindType = skippedType === 'small' ? 'big' : 'boss';
  ensureBossAssignedForAnte(run, run.ante, rng);
  run.phase = 'blind_select';
  run.targetScore = getBlindPreview(run).targetScore;

  if (run.queuedFreePackIds.length > 0) {
    run.boosterReturnPhase = 'blind_select';
    const nextPackId = run.queuedFreePackIds.shift()!;
    const opened = openBoosterPackSpec(
      run,
      nextPackId,
      discoveredJokerIds,
      rng,
      unlockedUmamusumeIds,
      unlockedWarframeIds,
      unlockedHonkaiIds,
      unlockedFateUbwIds
    );
    if (opened.ok) {
      opened.run.statusBanner = `Blind omitida (${tagMsg})`;
      return { run: opened.run, ok: true, message: opened.run.statusBanner };
    }
  }

  run.statusBanner = `Blind omitida (${tagMsg})`;
  return { run, ok: true, message: run.statusBanner };
}

export function skipCurrentBlind(
  prevRun: DaglatroRunState,
  rng: RngFn = Math.random,
  discoveredJokerIds: readonly string[] = [],
  unlockedUmamusumeIds: readonly string[] = [],
  unlockedWarframeIds: readonly string[] = [],
  unlockedHonkaiIds: readonly string[] = [],
  unlockedFateUbwIds: readonly string[] = []
): { run: DaglatroRunState; ok: boolean; message: string } {
  return skipBlindFromSelect(
    prevRun,
    discoveredJokerIds,
    rng,
    unlockedUmamusumeIds,
    unlockedWarframeIds,
    unlockedHonkaiIds,
    unlockedFateUbwIds
  );
}

export function skipUpcomingBigBlindFromShop(
  prevRun: DaglatroRunState,
  rng: RngFn = Math.random,
  discoveredJokerIds: readonly string[] = [],
  unlockedUmamusumeIds: readonly string[] = [],
  unlockedWarframeIds: readonly string[] = [],
  unlockedHonkaiIds: readonly string[] = [],
  unlockedFateUbwIds: readonly string[] = []
): { run: DaglatroRunState; ok: boolean; message: string } {
  if (prevRun.phase !== 'shop' || prevRun.blindType !== 'small') {
    return {
      run: prevRun,
      ok: false,
      message: 'Solo puedes omitir Big Blind desde la tienda tras superar Small Blind.',
    };
  }
  const run: DaglatroRunState = structuredClone(prevRun);
  const tagSlot = getSkipTagSlotForBlind(run, 'big');
  run.blindsSkippedCount += 1;
  for (const j of run.jokers) {
    if (resolveWarframeRuleId(j.jokerId) === 'wf-stalker') {
      j.xMult = Number((j.xMult + 0.2).toFixed(2));
    }
  }
  const tagMsg = resolveCollectedSkipTag(run, tagSlot, discoveredJokerIds, rng);
  run.blindType = 'big';

  if (run.queuedFreePackIds.length > 0) {
    run.boosterReturnPhase = 'shop';
    const nextPackId = run.queuedFreePackIds.shift()!;
    const opened = openBoosterPackSpec(
      run,
      nextPackId,
      discoveredJokerIds,
      rng,
      unlockedUmamusumeIds,
      unlockedWarframeIds,
      unlockedHonkaiIds,
      unlockedFateUbwIds
    );
    if (opened.ok) {
      opened.run.statusBanner = `Big Blind omitida (${tagMsg}) · Siguiente: Boss Blind`;
      return { run: opened.run, ok: true, message: opened.run.statusBanner };
    }
  }

  run.statusBanner = `Big Blind omitida (${tagMsg}) · Siguiente: Boss Blind`;
  return { run, ok: true, message: run.statusBanner };
}

export function getDiscoverableBuffoonPool(
  run: Pick<DaglatroRunState, 'jokers' | 'grosMichelExtinct'>,
  unlockedJokerIds: readonly string[],
  rng: RngFn = Math.random
): JokerSpec[] {
  const unlockedSpecs = Array.from(new Set(unlockedJokerIds))
    .map((id) => JOKER_MAP[id])
    .filter((j): j is JokerSpec => Boolean(j));
  if (unlockedSpecs.length === 0) return [];

  const showman = hasRuleJoker(run.jokers, 'bal-121-showman');
  const ownedIds = new Set(run.jokers.map((j) => j.jokerId));

  // Balanced DAGlatro rarity weights: 75% Common, 21% Uncommon, 4% Rare (Legendary is exclusive to The Soul)
  const rarityTarget = rollDaglatroJokerRarity(rng);

  const filterEligible = (list: JokerSpec[]) =>
    list.filter((j) => {
      if (!showman && ownedIds.has(j.id)) return false;
      if (j.id === 'bal-061-cavendish' && !run.grosMichelExtinct) return false;
      return true;
    });

  const nonLegendarySpecs = unlockedSpecs.filter((j) => j.rarity !== 'Legendary');
  if (nonLegendarySpecs.length === 0) return [];

  const rarityMatches = filterEligible(nonLegendarySpecs.filter((j) => j.rarity === rarityTarget));
  if (rarityMatches.length > 0) return rarityMatches;
  const anyMatches = filterEligible(nonLegendarySpecs);
  return anyMatches.length > 0 ? anyMatches : nonLegendarySpecs;
}

export const DAGLATRO_JOKER_RARITY_WEIGHTS = {
  Common: 0.75,
  Uncommon: 0.21,
  Rare: 0.04,
} as const;

export const FOLIO_PACK_JOKER_RARITY_WEIGHTS: Record<JokerSpec['rarity'], number> = {
  Common: 0.56,
  Uncommon: 0.31,
  Rare: 0.11,
  Legendary: 0.02,
};

export function rollDaglatroJokerRarity(rng: RngFn = Math.random): Exclude<JokerSpec['rarity'], 'Legendary'> {
  const roll = rng();
  if (roll < DAGLATRO_JOKER_RARITY_WEIGHTS.Rare) return 'Rare';
  if (roll < DAGLATRO_JOKER_RARITY_WEIGHTS.Rare + DAGLATRO_JOKER_RARITY_WEIGHTS.Uncommon) {
    return 'Uncommon';
  }
  return 'Common';
}

function pickWeightedJokerFromWeights(
  candidates: JokerSpec[],
  weights: Partial<Record<JokerSpec['rarity'], number>>,
  rng: RngFn
): JokerSpec {
  const byRarity = new Map<JokerSpec['rarity'], JokerSpec[]>();
  for (const spec of candidates) {
    const list = byRarity.get(spec.rarity) ?? [];
    list.push(spec);
    byRarity.set(spec.rarity, list);
  }
  const activeRarities = Array.from(byRarity.keys()).filter((r) => (weights[r] ?? 0) > 0);
  if (activeRarities.length === 0) return pickRandom(candidates, rng);
  const totalWeight = activeRarities.reduce((sum, r) => sum + (weights[r] ?? 0), 0);
  let r = rng() * totalWeight;
  for (const rarity of activeRarities) {
    r -= weights[rarity] ?? 0;
    if (r <= 0) return pickRandom(byRarity.get(rarity)!, rng);
  }
  return pickRandom(byRarity.get(activeRarities[activeRarities.length - 1])!, rng);
}

function pickWeightedJokerByRarity(candidates: JokerSpec[], rng: RngFn): JokerSpec {
  return pickWeightedJokerFromWeights(candidates, DAGLATRO_JOKER_RARITY_WEIGHTS, rng);
}

function pickWeightedFolioJoker(candidates: JokerSpec[], rng: RngFn): JokerSpec {
  return pickWeightedJokerFromWeights(candidates, FOLIO_PACK_JOKER_RARITY_WEIGHTS, rng);
}

function getEligibleDiscoveredJokersForShop(
  run: Pick<DaglatroRunState, 'jokers' | 'grosMichelExtinct'>,
  discoveredJokerIds: readonly string[],
  excludeIds: Set<string>,
  requiredRarity?: JokerSpec['rarity']
): JokerSpec[] {
  const showman = hasRuleJoker(run.jokers, 'bal-121-showman');
  const ownedIds = new Set(run.jokers.map((j) => j.jokerId));
  const allowLegendary = requiredRarity === 'Legendary';

  return discoveredJokerIds
    .map((id) => JOKER_MAP[id])
    .filter((spec): spec is JokerSpec => {
      if (!spec) return false;
      if (!allowLegendary && spec.rarity === 'Legendary') return false;
      if (requiredRarity && spec.rarity !== requiredRarity) return false;
      if (!showman && (ownedIds.has(spec.id) || excludeIds.has(spec.id))) return false;
      if (spec.id === 'bal-061-cavendish' && !run.grosMichelExtinct) return false;
      return true;
    });
}

function generateSingleShopOffer(
  run: DaglatroRunState,
  discoveredJokerIds: readonly string[],
  usedJokerIds: Set<string>,
  rng: RngFn
): ShopOfferItem {
  const eligibleJokers = getEligibleDiscoveredJokersForShop(run, discoveredJokerIds, usedJokerIds);
  // Exclusive Shop Rule: Jokers ONLY come from discoveredJokerIds!
  const jokerWeight = eligibleJokers.length > 0 ? 20 : 0;
  const tarotWeight = hasVoucher(run, 'tarot-tycoon')
    ? 16
    : hasVoucher(run, 'tarot-merchant')
    ? 8
    : 4;
  const planetWeight = hasVoucher(run, 'planet-tycoon')
    ? 16
    : hasVoucher(run, 'planet-merchant')
    ? 8
    : 4;
  const spectralWeight = run.deckId === 'ghost' ? 2 : 0;
  const cardWeight = hasVoucher(run, 'magic-trick') ? 4 : 0;
  const totalWeight = jokerWeight + tarotWeight + planetWeight + spectralWeight + cardWeight;

  let roll = rng() * totalWeight;
  if (roll < jokerWeight && eligibleJokers.length > 0) {
    const picked = pickWeightedJokerByRarity(eligibleJokers, rng);
    const edition = rollNaturalJokerEdition(
      rng,
      true,
      getEditionRateMultiplier(run),
      run.deckId === 'lenticular'
    );
    const stickers = rollJokerStickers(run.stakeId, picked.id, rng);
    usedJokerIds.add(picked.id);
    const item: ShopOfferItem = {
      offerId: nextRunUid(run, 'offer'),
      kind: 'joker',
      jokerId: picked.id,
      edition,
      cost: stickers.rental
        ? 1
        : applyShopDiscount(picked.cost + getJokerEditionExtraCost(edition), run),
      sold: false,
    };
    if (stickers.eternal) item.eternal = true;
    if (stickers.perishableRoundsLeft !== undefined && stickers.perishableRoundsLeft !== null) {
      item.perishableRoundsLeft = stickers.perishableRoundsLeft;
    }
    if (stickers.rental) item.rental = true;
    return item;
  }
  roll -= jokerWeight;

  if (roll < tarotWeight) {
    const t = pickRandom(TAROT_CARDS, rng);
    return {
      offerId: nextRunUid(run, 'offer'),
      kind: 'tarot',
      tarotId: t.id,
      cost: getConsumableCost('tarot', run.jokers, run.vouchers),
      sold: false,
    };
  }
  roll -= tarotWeight;

  if (roll < planetWeight || (spectralWeight <= 0 && cardWeight <= 0)) {
    const eligiblePlanets = getEligiblePlanetsForRun(run);
    const p = pickRandom(eligiblePlanets.length > 0 ? eligiblePlanets : PLANET_CARDS, rng);
    return {
      offerId: nextRunUid(run, 'offer'),
      kind: 'planet',
      planetId: p.id,
      cost: getConsumableCost('planet', run.jokers, run.vouchers),
      sold: false,
    };
  }
  roll -= planetWeight;

  if (roll < spectralWeight && spectralWeight > 0) {
    const normalSpectrals = SPECTRAL_CARDS.filter((s) => !s.rareOnly);
    const s = pickRandom(normalSpectrals.length > 0 ? normalSpectrals : SPECTRAL_CARDS, rng);
    return {
      offerId: nextRunUid(run, 'offer'),
      kind: 'spectral',
      spectralId: s.id,
      cost: getConsumableCost('spectral', run.jokers, run.vouchers),
      sold: false,
    };
  }

  const allowIllusion = hasVoucher(run, 'illusion');
  const card = rollGeneratedPlayingCard(run, rng, {
    allowEnhancement: allowIllusion,
    allowEdition: allowIllusion,
    allowSeal: allowIllusion,
  });
  return {
    offerId: nextRunUid(run, 'offer'),
    kind: 'playing_card',
    card,
    cost: getPlayingCardShopCost(card, run),
    sold: false,
  };
}

export function generateShopOffers(
  run: DaglatroRunState,
  discoveredJokerIds: readonly string[],
  rng: RngFn = Math.random
): ShopOfferItem[] {
  const offers: ShopOfferItem[] = [];
  const usedJokerIds = new Set<string>();
  const slotCount = getEffectiveShopSlots(run);

  for (let slot = 0; slot < slotCount; slot++) {
    offers.push(generateSingleShopOffer(run, discoveredJokerIds, usedJokerIds, rng));
  }
  return offers;
}

function pickWeightedPackSpec(
  excludeId: BoosterPackId | null,
  rng: RngFn,
  allowUmamusumePacks = false,
  allowWarframePacks = false,
  allowHonkaiPacks = false,
  allowFolioPacks = false,
  allowFateUbwPacks = false
): BoosterPackSpec {
  const pool = BOOSTER_PACK_SPECS.filter((p) => {
    if (excludeId && p.id === excludeId) return false;
    if (p.kind === 'umamusume' && !allowUmamusumePacks) return false;
    if (p.kind === 'warframe' && !allowWarframePacks) return false;
    if (p.kind === 'honkai' && !allowHonkaiPacks) return false;
    if (p.kind === 'fate-ubw' && !allowFateUbwPacks) return false;
    if (p.kind === 'folio' && !allowFolioPacks) return false;
    return true;
  });
  const total = pool.reduce((sum, p) => sum + p.shopWeight, 0);
  let r = rng() * total;
  for (const p of pool) {
    r -= p.shopWeight;
    if (r <= 0) return p;
  }
  return pool[pool.length - 1];
}

function generateShopPackSlots(
  run: DaglatroRunState,
  rng: RngFn = Math.random,
  unlockedUmamusumeIds: readonly string[] = [],
  unlockedWarframeIds: readonly string[] = [],
  unlockedHonkaiIds: readonly string[] = [],
  unlockedFateUbwIds: readonly string[] = []
): ShopPackSlot[] {
  const allowUma = run.mode === 'folio' && unlockedUmamusumeIds.length > 0;
  const allowWarframe = run.mode === 'folio' && unlockedWarframeIds.length > 0;
  const allowHonkai = run.mode === 'folio' && unlockedHonkaiIds.length > 0;
  const allowFateUbw = run.mode === 'folio' && unlockedFateUbwIds.length > 0;
  const allowFolio = allowUma || allowWarframe || allowHonkai || allowFateUbw;
  const p1 = pickWeightedPackSpec(null, rng, allowUma, allowWarframe, allowHonkai, allowFolio, allowFateUbw);
  const p2 = pickWeightedPackSpec(p1.id, rng, allowUma, allowWarframe, allowHonkai, allowFolio, allowFateUbw);

  return [
    {
      slotId: nextRunUid(run, 'pk'),
      packId: p1.id,
      cost: getPackCost(p1.id, run.jokers, run.vouchers),
      opened: false,
    },
    {
      slotId: nextRunUid(run, 'pk'),
      packId: p2.id,
      cost: getPackCost(p2.id, run.jokers, run.vouchers),
      opened: false,
    },
  ];
}

function recalculateShopPrices(run: DaglatroRunState): void {
  for (const offer of run.shopOffers) {
    if (offer.sold) continue;
    if (offer.kind === 'joker') {
      if (offer.rental) {
        offer.cost = 1;
      } else {
        const spec = getAnyJokerSpec(offer.jokerId);
        offer.cost = applyShopDiscount(
          (spec?.cost ?? 4) + getJokerEditionExtraCost(offer.edition ?? 'base'),
          run
        );
      }
    } else if (offer.kind === 'planet') {
      offer.cost = getConsumableCost('planet', run.jokers, run.vouchers);
    } else if (offer.kind === 'tarot') {
      offer.cost = getConsumableCost('tarot', run.jokers, run.vouchers);
    } else if (offer.kind === 'spectral') {
      offer.cost = getConsumableCost('spectral', run.jokers, run.vouchers);
    } else {
      offer.cost = getPlayingCardShopCost(offer.card, run);
    }
  }
  for (const pk of run.shopPacks) {
    if (pk.opened) continue;
    pk.cost = getPackCost(pk.packId, run.jokers, run.vouchers);
  }
}

export function getFireflyECandidateJokers(run: Pick<DaglatroRunState, 'jokers'>): ActiveJoker[] {
  const firstIdx = run.jokers.findIndex((j) => j.jokerId === 'hsr-firefly-e');
  if (firstIdx === -1) return [];
  return run.jokers.filter((j, idx) => idx !== firstIdx && !j.eternal);
}

export function resolveFireflyESacrifice(
  prevRun: DaglatroRunState,
  targetInstanceIds: readonly string[],
  rng: RngFn = Math.random
): { run: DaglatroRunState; ok: boolean; revivedJokerId?: string; edition?: CardEdition; message: string } {
  if (prevRun.phase !== 'shop' || !prevRun.pendingFireflyEPick) {
    return { run: prevRun, ok: false, message: 'No hay ningún sacrificio de Firefly E pendiente.' };
  }
  if (targetInstanceIds.length !== 2 || targetInstanceIds[0] === targetInstanceIds[1]) {
    return { run: prevRun, ok: false, message: 'Elige exactamente 2 Comodines distintos.' };
  }
  const candidates = getFireflyECandidateJokers(prevRun);
  const candSet = new Set(candidates.map((c) => c.instanceId));
  if (!candSet.has(targetInstanceIds[0]) || !candSet.has(targetInstanceIds[1])) {
    return { run: prevRun, ok: false, message: 'Selección inválida para Firefly E.' };
  }

  const run: DaglatroRunState = structuredClone(prevRun);
  const victimSet = new Set(targetInstanceIds);
  const victims = run.jokers.filter((j) => victimSet.has(j.instanceId));
  run.jokers = run.jokers.filter((j) => !victimSet.has(j.instanceId));
  run.destroyedJokersCount += victims.length;

  const picked = pickRandom(victims, rng);
  const editions: readonly CardEdition[] = ['foil', 'holographic', 'polychrome', 'negative'];
  const newEdition = pickRandom(editions, rng);
  const revived = createActiveJoker(run, picked.jokerId, rng, newEdition);
  run.jokers.push(revived);
  run.pendingFireflyEPick = false;

  const revivedName = getAnyJokerSpec(picked.jokerId)?.name ?? picked.jokerId;
  run.statusBanner = `Firefly E: 2 sacrificados · ¡${revivedName} regresó (${EDITION_SPECS[newEdition].name})!`;
  return {
    run,
    ok: true,
    revivedJokerId: picked.jokerId,
    edition: newEdition,
    message: run.statusBanner,
  };
}

export function enterShopFromCashOut(
  prevRun: DaglatroRunState,
  discoveredJokerIds: readonly string[],
  rng: RngFn = Math.random,
  unlockedUmamusumeIds: readonly string[] = [],
  unlockedWarframeIds: readonly string[] = [],
  unlockedHonkaiIds: readonly string[] = [],
  unlockedFateUbwIds: readonly string[] = []
): DaglatroRunState {
  if (prevRun.phase !== 'cash_out') return prevRun;
  const run: DaglatroRunState = structuredClone(prevRun);
  run.phase = 'shop';
  run.cashOut = null;
  run.extraVoucherIds = [];
  run.rerollCost = getRerollBaseCost(run);
  run.freeRerollsRemaining =
    countRuleJoker(run.jokers, 'bal-030-chaos-the-clown') + run.nextShopFreeRerollBonus;
  run.nextShopFreeRerollBonus = 0;
  run.pendingFireflyEPick = getFireflyECandidateJokers(run).length >= 2;
  run.shopOffers = generateShopOffers(run, discoveredJokerIds, rng);
  run.shopPacks = generateShopPackSlots(
    run,
    rng,
    unlockedUmamusumeIds,
    unlockedWarframeIds,
    unlockedHonkaiIds,
    unlockedFateUbwIds
  );

  // Consume next_shop pending Skip Tags
  const SHOP_TAG_IDS = new Set<SkipTagId>([
    'uncommon',
    'rare',
    'negative',
    'foil',
    'holographic',
    'polychrome',
    'voucher',
    'coupon',
    'd6',
  ]);
  const shopTags = run.pendingTags.filter((t) => SHOP_TAG_IDS.has(t.tagId));
  if (shopTags.length > 0) {
    run.pendingTags = run.pendingTags.filter((t) => !SHOP_TAG_IDS.has(t.tagId));

    const applyEditionTag = (edition: Exclude<CardEdition, 'base'>) => {
      const baseJokerOffer = run.shopOffers.find(
        (o): o is Extract<ShopOfferItem, { kind: 'joker' }> =>
          o.kind === 'joker' && !o.sold && (o.edition ?? 'base') === 'base'
      );
      if (baseJokerOffer) {
        baseJokerOffer.edition = edition;
        baseJokerOffer.cost = 0;
        return;
      }
      const picked = getEligibleJokerForPoolCreation(run, discoveredJokerIds, rng);
      if (picked) {
        run.shopOffers.push({
          offerId: nextRunUid(run, 'offer'),
          kind: 'joker',
          jokerId: picked.id,
          edition,
          cost: 0,
          sold: false,
        });
      }
    };

    let hasCoupon = false;
    for (const entry of shopTags) {
      if (entry.tagId === 'd6') {
        run.rerollCost = 0;
      } else if (entry.tagId === 'voucher') {
        const excludedVouchers = new Set<VoucherId>([
          ...run.vouchers,
          ...(run.activeVoucherId ? [run.activeVoucherId] : []),
          ...run.extraVoucherIds,
        ]);
        const eligibleVouchers = VOUCHERS.filter(
          (v) => !excludedVouchers.has(v.id) && (!v.requires || run.vouchers.includes(v.requires))
        );
        if (eligibleVouchers.length > 0) {
          run.extraVoucherIds.push(pickRandom(eligibleVouchers, rng).id);
        }
      } else if (entry.tagId === 'uncommon') {
        const picked = getEligibleJokerForPoolCreation(run, discoveredJokerIds, rng, 'Uncommon');
        if (picked) {
          run.shopOffers.push({
            offerId: nextRunUid(run, 'offer'),
            kind: 'joker',
            jokerId: picked.id,
            edition: rollNaturalJokerEdition(
              rng,
              true,
              getEditionRateMultiplier(run),
              run.deckId === 'lenticular'
            ),
            cost: 0,
            sold: false,
          });
        }
      } else if (entry.tagId === 'rare') {
        const picked = getEligibleJokerForPoolCreation(run, discoveredJokerIds, rng, 'Rare');
        if (picked) {
          run.shopOffers.push({
            offerId: nextRunUid(run, 'offer'),
            kind: 'joker',
            jokerId: picked.id,
            edition: rollNaturalJokerEdition(
              rng,
              true,
              getEditionRateMultiplier(run),
              run.deckId === 'lenticular'
            ),
            cost: 0,
            sold: false,
          });
        }
      } else if (
        entry.tagId === 'foil' ||
        entry.tagId === 'holographic' ||
        entry.tagId === 'polychrome' ||
        entry.tagId === 'negative'
      ) {
        applyEditionTag(entry.tagId);
      } else if (entry.tagId === 'coupon') {
        hasCoupon = true;
      }
    }

    if (hasCoupon) {
      for (const offer of run.shopOffers) {
        offer.cost = 0;
      }
      for (const pack of run.shopPacks) {
        pack.cost = 0;
      }
    }
  }

  run.statusBanner = run.pendingFireflyEPick
    ? 'Firefly E: elige 2 Comodines para sacrificar (1 regresará con Edición)'
    : run.mode === 'folio'
    ? `Tienda Folio · ${discoveredJokerIds.length}/150 Balatro · ${unlockedUmamusumeIds.length}/38 Uma · ${unlockedWarframeIds.length}/25 WF · ${unlockedHonkaiIds.length}/${HONKAI_STANDARD_JOKER_COUNT} HSR · ${unlockedFateUbwIds.length}/10 UBW`
    : discoveredJokerIds.length === 0
    ? 'Tienda · Abre Sobres de Balatro en el juego base para desbloquear Comodines'
    : `Tienda · ${discoveredJokerIds.length}/150 Comodines desbloqueados`;
  return run;
}

export function rerollShop(
  prevRun: DaglatroRunState,
  discoveredJokerIds: readonly string[],
  rng: RngFn = Math.random
): DaglatroRunState {
  if (prevRun.phase !== 'shop') return prevRun;
  const run: DaglatroRunState = structuredClone(prevRun);
  const useFree = run.freeRerollsRemaining > 0;
  const cost = useFree ? 0 : run.rerollCost;
  if (run.money - cost < getMinMoneyAllowed(run.jokers)) {
    return { ...prevRun, statusBanner: 'Fondos insuficientes para hacer Reroll.' };
  }

  run.money -= cost;
  if (useFree) {
    run.freeRerollsRemaining -= 1;
  } else {
    run.rerollCost += 1;
  }

  for (const j of run.jokers) {
    if (j.jokerId === 'bal-096-flash-card') {
      j.bonusMult += 2;
    }
  }

  run.shopOffers = generateShopOffers(run, discoveredJokerIds, rng);
  run.statusBanner = useFree ? 'Reroll gratis aplicado' : `Reroll (-$${cost})`;
  return run;
}

function getEligibleJokerForPoolCreation(
  run: DaglatroRunState,
  discoveredJokerIds: readonly string[],
  rng: RngFn,
  preferredRarity?: JokerSpec['rarity'],
  unlockedFateUbwIds: readonly string[] = []
): JokerSpec | null {
  const allowLegendary = preferredRarity === 'Legendary';
  const poolFilter = (s: JokerSpec | undefined): s is JokerSpec =>
    s !== undefined && (allowLegendary || s.rarity !== 'Legendary');
  const showman = hasRuleJoker(run.jokers, 'bal-121-showman');
  const ownedIds = new Set(run.jokers.map((j) => j.jokerId));
  const folioLegendaries =
    allowLegendary && run.mode === 'folio'
      ? Array.from(new Set(unlockedFateUbwIds))
          .map((id) => getAnyJokerSpec(id))
          .filter((s): s is JokerSpec => Boolean(s && s.rarity === 'Legendary'))
      : [];

  if (preferredRarity) {
    const exact = getEligibleDiscoveredJokersForShop(run, discoveredJokerIds, new Set(), preferredRarity);
    if (allowLegendary && folioLegendaries.length > 0) {
      const eligibleFolioLegs = folioLegendaries.filter((s) => showman || !ownedIds.has(s.id));
      const combined = [...exact, ...eligibleFolioLegs];
      if (combined.length > 0) return pickRandom(combined, rng);
    }
    if (exact.length > 0) return pickRandom(exact, rng);
    const anyExactRarity = discoveredJokerIds
      .map((id) => JOKER_MAP[id])
      .filter((s): s is JokerSpec => poolFilter(s) && s.rarity === preferredRarity);
    const combinedAny = [...anyExactRarity, ...folioLegendaries];
    if (combinedAny.length > 0) return pickRandom(combinedAny, rng);
  }
  const eligible = getEligibleDiscoveredJokersForShop(run, discoveredJokerIds, new Set());
  if (eligible.length > 0) return pickWeightedJokerByRarity(eligible, rng);
  const anyDiscovered = discoveredJokerIds
    .map((id) => JOKER_MAP[id])
    .filter(poolFilter);
  return anyDiscovered.length > 0 ? pickWeightedJokerByRarity(anyDiscovered, rng) : null;
}

export function buyShopOffer(
  prevRun: DaglatroRunState,
  offerId: string,
  action: 'keep' | 'buy_and_use' = 'keep',
  rng: RngFn = Math.random,
  discoveredJokerIds: readonly string[] = []
): {
  run: DaglatroRunState;
  ok: boolean;
  message: string;
  wheelResult?: WheelFortuneResult;
  effect?: ConsumableVisualEffect;
} {
  if (prevRun.phase !== 'shop') return { run: prevRun, ok: false, message: 'No estás en la tienda.' };
  const run: DaglatroRunState = structuredClone(prevRun);
  const offer = run.shopOffers.find((o) => o.offerId === offerId && !o.sold);
  if (!offer) return { run: prevRun, ok: false, message: 'Oferta no disponible.' };

  const minAllowed = getMinMoneyAllowed(run.jokers);
  if (run.money - offer.cost < minAllowed) {
    return { run: prevRun, ok: false, message: 'No tienes suficiente dinero.' };
  }

  if (offer.kind === 'joker') {
    const edition = offer.edition ?? 'base';
    const baseLimit = getJokerSlotLimit(run.jokers, run.vouchers, run.deckId);
    const effectiveLimit = baseLimit + (edition === 'negative' || edition === 'lenticular' ? 1 : 0);
    if (run.jokers.length >= effectiveLimit) {
      return {
        run: prevRun,
        ok: false,
        message: `Máximo ${baseLimit} Comodines equipados.`,
      };
    }
    run.money -= offer.cost;
    offer.sold = true;
    const jk = createActiveJoker(run, offer.jokerId, rng, edition, {
      eternal: offer.eternal,
      perishableRoundsLeft: offer.perishableRoundsLeft,
      rental: offer.rental,
    });
    run.jokers.push(jk);
    // Immediately apply shop price modifiers (e.g. Astronomer makes Planets & Celestial packs $0 right away)
    recalculateShopPrices(run);
    const edSuffix = edition !== 'base' ? ` (${EDITION_SPECS[edition].name})` : '';
    return {
      run,
      ok: true,
      message: `Comprado: ${getAnyJokerSpec(offer.jokerId)?.name ?? offer.jokerId}${edSuffix}`,
    };
  }

  if (offer.kind === 'playing_card') {
    run.money -= offer.cost;
    offer.sold = true;
    run.deck.push({ ...offer.card });
    onCardAddedToDeck(run);
    const label = formatCardLabel(offer.card);
    run.statusBanner = `Carta añadida a la baraja: ${label}`;
    return { run, ok: true, message: run.statusBanner };
  }

  if (offer.kind === 'planet') {
    if (action === 'buy_and_use') {
      run.money -= offer.cost;
      offer.sold = true;
      const usedRun = applyPlanetEffect(run, offer.planetId);
      return {
        run: usedRun,
        ok: true,
        message: `Planeta ${PLANET_MAP[offer.planetId].name} usado`,
        effect: {
          kind: 'planet',
          id: offer.planetId,
          moneyDelta: 0,
          destroyedCards: [],
          suitChangedCardIds: [],
          rankChangedCardIds: [],
          enhancedCardIds: [],
          sealedCardIds: [],
          editionedCardIds: [],
          addedCardIds: [],
          targetJokerIds: [],
          removedJokerIds: [],
          addedConsumableCount: 0,
          handLevelUp: PLANET_MAP[offer.planetId].handName,
        },
      };
    }
    if (!canFitConsumable(run)) {
      return {
        run: prevRun,
        ok: false,
        message: `Sin espacio en consumibles (máx. ${getEffectiveConsumableSlots(run)}).`,
      };
    }
    run.money -= offer.cost;
    offer.sold = true;
    run.consumables.push(createConsumable(run, 'planet', offer.planetId));
    return { run, ok: true, message: `Guardado: ${PLANET_MAP[offer.planetId].name}` };
  }

  if (offer.kind === 'spectral') {
    const sSpec = SPECTRAL_MAP[offer.spectralId];
    if (action === 'buy_and_use' && sSpec.maxSelect === 0) {
      const applied = applySpectralEffectDetailed(run, offer.spectralId, [], rng, discoveredJokerIds);
      if (!applied.ok) {
        return {
          run: prevRun,
          ok: false,
          message: applied.message || 'No se pudo usar esta carta Spectral ahora.',
        };
      }
      applied.run.money -= offer.cost;
      const targetOffer = applied.run.shopOffers.find((o) => o.offerId === offer.offerId);
      if (targetOffer) targetOffer.sold = true;
      return {
        run: applied.run,
        ok: true,
        message: applied.run.statusBanner,
        effect: buildConsumableVisualEffect(
          'spectral',
          offer.spectralId,
          run,
          { ...applied.run, money: applied.run.money + offer.cost },
          [],
          false
        ),
      };
    }
    if (!canFitConsumable(run)) {
      return {
        run: prevRun,
        ok: false,
        message: `Sin espacio en consumibles (máx. ${getEffectiveConsumableSlots(run)}).`,
      };
    }
    run.money -= offer.cost;
    offer.sold = true;
    run.consumables.push(createConsumable(run, 'spectral', offer.spectralId));
    return { run, ok: true, message: `Guardado: ${sSpec.name}` };
  }

  // Tarot
  const tSpec = TAROT_MAP[offer.tarotId];
  if (action === 'buy_and_use' && tSpec.maxSelect === 0) {
    if (offer.tarotId === 'the-wheel-of-fortune' && !run.jokers.some((j) => getJokerEdition(j) === 'base')) {
      return {
        run: prevRun,
        ok: false,
        message: 'Necesitas al menos 1 Comodín equipado sin edición para usar The Wheel of Fortune.',
      };
    }
    if (offer.tarotId === 'judgement') {
      if (run.jokers.length >= getJokerSlotLimit(run.jokers, run.vouchers, run.deckId)) {
        return {
          run: prevRun,
          ok: false,
          message: `Máximo ${getJokerSlotLimit(run.jokers, run.vouchers, run.deckId)} Comodines equipados.`,
        };
      }
      if (discoveredJokerIds.length === 0) {
        return {
          run: prevRun,
          ok: false,
          message: 'Abre sobres de Balatro en el juego base para descubrir Comodines antes de invocar con Judgement.',
        };
      }
    }
    if (offer.tarotId === 'the-fool') {
      if (!run.lastConsumableUsed) {
        return {
          run: prevRun,
          ok: false,
          message: 'Aún no has usado ningún Tarot o Planeta en esta partida.',
        };
      }
      if (!canFitConsumable(run)) {
        return {
          run: prevRun,
          ok: false,
          message: `Sin espacio en consumibles (máx. ${getEffectiveConsumableSlots(run)}) para The Fool.`,
        };
      }
    }
    const applied = applyTarotEffectDetailed(run, offer.tarotId, [], rng, discoveredJokerIds);
    if (!applied.ok) {
      return {
        run: prevRun,
        ok: false,
        message: applied.message || 'No se pudo usar este Tarot ahora.',
      };
    }
    applied.run.money -= offer.cost;
    const targetOffer = applied.run.shopOffers.find((o) => o.offerId === offer.offerId);
    if (targetOffer) targetOffer.sold = true;
    return {
      run: applied.run,
      ok: true,
      message: applied.run.statusBanner,
      wheelResult: applied.wheelResult,
      effect: buildConsumableVisualEffect(
        'tarot',
        offer.tarotId,
        run,
        { ...applied.run, money: applied.run.money + offer.cost },
        [],
        false,
        applied.wheelResult
      ),
    };
  }
  if (!canFitConsumable(run)) {
    return {
      run: prevRun,
      ok: false,
      message: `Sin espacio en consumibles (máx. ${getEffectiveConsumableSlots(run)}).`,
    };
  }
  run.money -= offer.cost;
  offer.sold = true;
  run.consumables.push(createConsumable(run, 'tarot', offer.tarotId));
  return { run, ok: true, message: `Guardado: ${tSpec.name}` };
}

export function buyVoucher(
  prevRun: DaglatroRunState,
  discoveredJokerIds: readonly string[] = [],
  rng: RngFn = Math.random,
  voucherIdOverride?: VoucherId
): { run: DaglatroRunState; ok: boolean; message: string } {
  if (prevRun.phase !== 'shop') {
    return { run: prevRun, ok: false, message: 'Solo puedes comprar Vales en la tienda.' };
  }
  const targetVoucherId = voucherIdOverride ?? prevRun.activeVoucherId;
  const isMainVoucher = Boolean(targetVoucherId && targetVoucherId === prevRun.activeVoucherId);
  const extraIdx = targetVoucherId ? prevRun.extraVoucherIds.indexOf(targetVoucherId) : -1;
  if (!targetVoucherId || (!isMainVoucher && extraIdx === -1)) {
    return { run: prevRun, ok: false, message: 'No hay Vale disponible para canjear.' };
  }
  const run: DaglatroRunState = structuredClone(prevRun);
  const voucherId = targetVoucherId;
  const spec = VOUCHER_MAP[voucherId];
  const cost = getVoucherCost(voucherId, run);
  if (run.money - cost < getMinMoneyAllowed(run.jokers)) {
    return { run: prevRun, ok: false, message: 'No tienes suficiente dinero para este Vale.' };
  }

  run.money -= cost;
  run.vouchers.push(voucherId);
  if (isMainVoucher) {
    run.activeVoucherId = null;
  } else if (extraIdx !== -1) {
    run.extraVoucherIds.splice(extraIdx, 1);
  }

  if (voucherId === 'overstock' || voucherId === 'overstock-plus') {
    const usedIds = new Set(
      run.shopOffers
        .filter((o): o is Extract<ShopOfferItem, { kind: 'joker' }> => o.kind === 'joker')
        .map((o) => o.jokerId)
    );
    while (run.shopOffers.length < getEffectiveShopSlots(run)) {
      run.shopOffers.push(generateSingleShopOffer(run, discoveredJokerIds, usedIds, rng));
    }
  } else if (voucherId === 'clearance-sale' || voucherId === 'liquidation') {
    recalculateShopPrices(run);
  } else if (voucherId === 'reroll-surplus' || voucherId === 'reroll-glut') {
    run.rerollCost = Math.max(1, run.rerollCost - 2);
  } else if (voucherId === 'grabber' || voucherId === 'nacho-tong') {
    run.handsPerRound += 1;
  } else if (voucherId === 'wasteful' || voucherId === 'recyclomancy') {
    run.discardsPerRound += 1;
  } else if (voucherId === 'paint-brush' || voucherId === 'palette') {
    run.baseHandSize += 1;
  } else if (voucherId === 'hieroglyph') {
    run.ante = Math.max(1, run.ante - 1);
    run.handsPerRound = Math.max(1, run.handsPerRound - 1);
  } else if (voucherId === 'petroglyph') {
    run.ante = Math.max(1, run.ante - 1);
    run.discardsPerRound = Math.max(0, run.discardsPerRound - 1);
  }

  run.statusBanner = `Vale canjeado: ${spec.name} (-$${cost})`;
  return { run, ok: true, message: run.statusBanner };
}

export function canRerollBossBlind(run: Pick<DaglatroRunState, 'vouchers' | 'bossRerollsUsedThisAnte'>): boolean {
  if (hasVoucher(run, 'retcon')) return true;
  if (hasVoucher(run, 'directors-cut') && run.bossRerollsUsedThisAnte === 0) return true;
  return false;
}

export function getBossRerollAvailability(
  run: Pick<
    DaglatroRunState,
    | 'phase'
    | 'blindType'
    | 'vouchers'
    | 'bossRerollsUsedThisAnte'
    | 'handsPlayedThisRound'
    | 'discardsUsedThisRound'
    | 'money'
    | 'jokers'
  >
): { allowed: boolean; canAfford: boolean; reason: string | null } {
  const hasRetcon = hasVoucher(run, 'retcon');
  const hasDirectorsCut = hasVoucher(run, 'directors-cut');
  if (!hasRetcon && !hasDirectorsCut) {
    return { allowed: false, canAfford: false, reason: 'Requiere Director’s Cut o Retcon.' };
  }
  if (!hasRetcon && run.bossRerollsUsedThisAnte > 0) {
    return {
      allowed: false,
      canAfford: false,
      reason: 'Director’s Cut ya fue usado en este Ante (1 por Ante).',
    };
  }
  if (run.phase === 'victory' || run.phase === 'game_over') {
    return { allowed: false, canAfford: false, reason: 'La partida ha terminado.' };
  }
  if (run.blindType === 'boss' && (run.phase === 'cash_out' || run.phase === 'shop')) {
    return {
      allowed: false,
      canAfford: false,
      reason: 'Ya superaste la Boss Blind de este Ante.',
    };
  }
  if (
    run.blindType === 'boss' &&
    run.phase === 'playing' &&
    (run.handsPlayedThisRound > 0 || run.discardsUsedThisRound > 0)
  ) {
    return {
      allowed: false,
      canAfford: false,
      reason: 'Solo puedes cambiar la Boss Blind antes de jugar o descartar en ella.',
    };
  }
  const canAfford = run.money - 10 >= getMinMoneyAllowed(run.jokers);
  return {
    allowed: true,
    canAfford,
    reason: canAfford ? null : 'Necesitas $10 para cambiar la Boss Blind.',
  };
}

export function rerollBossBlindWithVoucher(
  prevRun: DaglatroRunState,
  rng: RngFn = Math.random
): { run: DaglatroRunState; ok: boolean; message: string } {
  const availability = getBossRerollAvailability(prevRun);
  if (!availability.allowed) {
    return {
      run: prevRun,
      ok: false,
      message: availability.reason ?? 'Requiere Director’s Cut o Retcon.',
    };
  }
  const run: DaglatroRunState = structuredClone(prevRun);
  const cost = 10;
  if (run.money - cost < getMinMoneyAllowed(run.jokers)) {
    return { run: prevRun, ok: false, message: 'Necesitas $10 para cambiar la Boss Blind.' };
  }
  const currentBoss = run.anteBosses[run.ante];
  const isShowdown = run.ante > 0 && run.ante % 8 === 0;
  let candidates = BOSS_BLINDS.filter(
    (b) => b.isShowdown === isShowdown && b.id !== currentBoss && (isShowdown || b.minAnte <= run.ante)
  );
  if (candidates.length === 0) {
    candidates = BOSS_BLINDS.filter((b) => b.isShowdown === isShowdown && b.id !== currentBoss);
  }
  if (candidates.length === 0) {
    return { run: prevRun, ok: false, message: 'No hay otro Boss Blind disponible.' };
  }
  const nextBoss = pickRandom(candidates, rng);
  run.money -= cost;
  run.anteBosses[run.ante] = nextBoss.id;
  run.bossRerollsUsedThisAnte += 1;

  // If currently at the start of the Boss Blind round, refresh active Boss Blind target & modifiers
  if (run.phase === 'playing' && run.blindType === 'boss') {
    const chicotActive = hasRuleJoker(run.jokers, 'bal-149-chicot');
    run.bossDisabled = chicotActive;
    run.verdantLeafSatisfied = run.jokers.length === 0 || chicotActive;

    const preview = getBlindPreview(run);
    run.targetScore = preview.targetScore;

    const burglarCount = countRuleJoker(run.jokers, 'bal-047-burglar');
    run.handsLeft = getEffectiveHandsPerRound(run) + burglarCount * 3;
    run.discardsLeft = burglarCount > 0 ? 0 : getEffectiveDiscardsPerRound(run);

    if (!run.bossDisabled) {
      if (nextBoss.id === 'the-water') run.discardsLeft = 0;
      if (nextBoss.id === 'the-needle') run.handsLeft = 1;
    }

    for (const j of run.jokers) {
      j.faceDown = false;
      j.disabledForHand = false;
    }
    if (nextBoss.id === 'amber-acorn' && !run.bossDisabled && run.jokers.length > 0) {
      for (const j of run.jokers) j.faceDown = true;
      run.jokers = shuffleArray(run.jokers, rng);
    }

    run.hand = run.hand.map((card) => {
      let faceDown = false;
      if (!run.bossDisabled) {
        if (nextBoss.id === 'the-house') faceDown = true;
        else if (nextBoss.id === 'the-wheel' && rng() < 0.25) faceDown = true;
        else if (nextBoss.id === 'the-mark' && isFaceCard(card, run.jokers)) faceDown = true;
      }
      return { ...card, faceDown };
    });

    run.forcedCardId = null;
    updateCrimsonHeartAndCeruleanBell(run, rng, true);
  }

  run.statusBanner = `Boss Blind cambiada a ${nextBoss.name} (-$10)`;
  return { run, ok: true, message: run.statusBanner };
}

function openBoosterPackSpec(
  run: DaglatroRunState,
  packId: BoosterPackId,
  discoveredJokerIds: readonly string[],
  rng: RngFn = Math.random,
  unlockedUmamusumeIds: readonly string[] = [],
  unlockedWarframeIds: readonly string[] = [],
  unlockedHonkaiIds: readonly string[] = [],
  unlockedFateUbwIds: readonly string[] = []
): {
  run: DaglatroRunState;
  newlyDiscoveredJokerIds: string[];
  ok: boolean;
  message: string;
} {
  const spec = BOOSTER_PACK_MAP[packId];
  const unlockedSpecs = Array.from(new Set(discoveredJokerIds))
    .map((id) => JOKER_MAP[id])
    .filter((j): j is JokerSpec => Boolean(j));
  if (spec.kind === 'buffoon' && unlockedSpecs.length === 0) {
    return {
      run,
      newlyDiscoveredJokerIds: [],
      ok: false,
      message: 'No tienes Comodines desbloqueados. Abre Sobres de Balatro en Sobres.',
    };
  }
  const unlockedUmaSpecs = Array.from(new Set(unlockedUmamusumeIds))
    .map((id) => getAnyJokerSpec(id))
    .filter((j): j is JokerSpec => Boolean(j && j.id.startsWith('uma-')));
  if (spec.kind === 'umamusume' && unlockedUmaSpecs.length === 0) {
    return {
      run,
      newlyDiscoveredJokerIds: [],
      ok: false,
      message: 'No tienes cartas Umamusume desbloqueadas. Abre Sobres de Umamusume en el juego base.',
    };
  }
  const unlockedWarframeSpecs = Array.from(new Set(unlockedWarframeIds))
    .map((id) => getAnyJokerSpec(id))
    .filter((j): j is JokerSpec => Boolean(j && j.isWarframe));
  if (spec.kind === 'warframe' && unlockedWarframeSpecs.length === 0) {
    return {
      run,
      newlyDiscoveredJokerIds: [],
      ok: false,
      message: 'No tienes cartas de Warframe desbloqueadas. Abre Sobres de Warframe en el juego base.',
    };
  }
  const unlockedHonkaiSpecs = Array.from(new Set(unlockedHonkaiIds))
    .map((id) => getAnyJokerSpec(id))
    .filter((j): j is JokerSpec => Boolean(j && j.isHonkai && !j.isSecretSurprise));
  if (spec.kind === 'honkai' && unlockedHonkaiSpecs.length === 0) {
    return {
      run,
      newlyDiscoveredJokerIds: [],
      ok: false,
      message: 'No tienes cartas de Honkai: Star Rail desbloqueadas. Abre Sobres de HSR en el juego base.',
    };
  }
  const unlockedFateSpecs = Array.from(new Set(unlockedFateUbwIds))
    .map((id) => getAnyJokerSpec(id))
    .filter((j): j is JokerSpec => Boolean(j && j.isFateUbw));
  const unlockedFateRegularSpecs = unlockedFateSpecs.filter((j) => j.rarity !== 'Legendary');
  const unlockedFateLegendSpecs = unlockedFateSpecs.filter((j) => j.rarity === 'Legendary');
  if (spec.kind === 'fate-ubw' && unlockedFateSpecs.length === 0) {
    return {
      run,
      newlyDiscoveredJokerIds: [],
      ok: false,
      message: 'No tienes cartas de Fate: UBW desbloqueadas. Abre Sobres de Fate: UBW en el juego base.',
    };
  }
  const unlockedFolioSpecs = [
    ...unlockedUmaSpecs,
    ...unlockedWarframeSpecs,
    ...unlockedHonkaiSpecs,
    ...(unlockedFateRegularSpecs.length > 0 ? unlockedFateRegularSpecs : unlockedFateSpecs),
  ];
  if (spec.kind === 'folio' && unlockedFolioSpecs.length === 0) {
    return {
      run,
      newlyDiscoveredJokerIds: [],
      ok: false,
      message: 'No tienes cartas de Modo Folio desbloqueadas (Umamusume, Warframe, HSR o Fate: UBW).',
    };
  }

  const options: BoosterOption[] = [];
  const seenInPack = new Set<string>();
  const showman = hasRuleJoker(run.jokers, 'bal-121-showman');
  const rateMult = getEditionRateMultiplier(run);

  // Hallucination: 1 in 2 chance to create a Tarot card when any Booster Pack is opened
  for (let i = 0; i < run.jokers.length; i++) {
    if (getEffectiveJokerSpecId(run.jokers, i) === 'bal-085-hallucination' && rollChance(1, 2, run.jokers, rng)) {
      addRandomConsumableIfRoom(run, 'tarot', rng);
    }
  }

  const regularSpectrals = SPECTRAL_CARDS.filter((s) => !s.rareOnly);
  const mostPlayedHand = hasVoucher(run, 'telescope') ? getMostPlayedHandName(run.handLevels) : null;
  const ownedJokerIds = new Set(run.jokers.map((j) => j.jokerId));

  for (let i = 0; i < spec.optionCount; i++) {
    if (spec.kind === 'folio') {
      if (
        unlockedHonkaiSpecs.length > 0 &&
        (showman || (!ownedJokerIds.has('prod-22-de-marzo') && !seenInPack.has('prod-22-de-marzo'))) &&
        rng() < 0.025
      ) {
        seenInPack.add('prod-22-de-marzo');
        options.push({
          optionId: nextRunUid(run, 'opt'),
          kind: 'joker',
          jokerId: 'prod-22-de-marzo',
          edition: 'lenticular',
        });
        continue;
      }
      if (
        unlockedFateLegendSpecs.length > 0 &&
        (showman || (!ownedJokerIds.has('ubw-ubw') && !seenInPack.has('ubw-ubw'))) &&
        rng() < 0.02
      ) {
        seenInPack.add('ubw-ubw');
        options.push({
          optionId: nextRunUid(run, 'opt'),
          kind: 'joker',
          jokerId: 'ubw-ubw',
          edition: rollNaturalJokerEdition(rng, true, rateMult, run.deckId === 'lenticular'),
        });
        continue;
      }
      let pool = unlockedFolioSpecs.filter(
        (j) => showman || (!ownedJokerIds.has(j.id) && !seenInPack.has(j.id))
      );
      if (pool.length === 0) {
        pool = unlockedFolioSpecs.filter((j) => showman || !seenInPack.has(j.id));
      }
      if (pool.length === 0) pool = unlockedFolioSpecs;
      const nonPrimePool = pool.filter((j) => !j.isPrime);
      const primePool = pool.filter((j) => Boolean(j.isPrime));
      const picked =
        nonPrimePool.length > 0 && primePool.length > 0
          ? rng() < 0.08
            ? pickWeightedFolioJoker(primePool, rng)
            : pickWeightedFolioJoker(nonPrimePool, rng)
          : pickWeightedFolioJoker(pool, rng);
      const edition = picked.isPrime
        ? rollGuaranteedWarframePrimeEdition(rng)
        : rollNaturalJokerEdition(rng, true, rateMult, run.deckId === 'lenticular');
      seenInPack.add(picked.id);
      options.push({
        optionId: nextRunUid(run, 'opt'),
        kind: 'joker',
        jokerId: picked.id,
        edition,
      });
    } else if (spec.kind === 'fate-ubw') {
      if (
        unlockedFateLegendSpecs.length > 0 &&
        (showman || (!ownedJokerIds.has('ubw-ubw') && !seenInPack.has('ubw-ubw'))) &&
        rng() < 0.035
      ) {
        seenInPack.add('ubw-ubw');
        options.push({
          optionId: nextRunUid(run, 'opt'),
          kind: 'joker',
          jokerId: 'ubw-ubw',
          edition: rollNaturalJokerEdition(rng, true, rateMult, run.deckId === 'lenticular'),
        });
        continue;
      }
      const baseFatePool =
        unlockedFateRegularSpecs.length > 0 ? unlockedFateRegularSpecs : unlockedFateSpecs;
      let pool = baseFatePool.filter(
        (j) => showman || (!ownedJokerIds.has(j.id) && !seenInPack.has(j.id))
      );
      if (pool.length === 0) {
        pool = baseFatePool.filter((j) => showman || !seenInPack.has(j.id));
      }
      if (pool.length === 0) pool = baseFatePool;
      const picked = pickWeightedFolioJoker(pool, rng);
      const edition = rollNaturalJokerEdition(rng, true, rateMult, run.deckId === 'lenticular');
      seenInPack.add(picked.id);
      options.push({
        optionId: nextRunUid(run, 'opt'),
        kind: 'joker',
        jokerId: picked.id,
        edition,
      });
    } else if (spec.kind === 'honkai') {
      // Secret surprise: 22 de Marzo carrying the secret Lenticular edition
      if ((showman || (!ownedJokerIds.has('prod-22-de-marzo') && !seenInPack.has('prod-22-de-marzo'))) && rng() < 0.035) {
        seenInPack.add('prod-22-de-marzo');
        options.push({
          optionId: nextRunUid(run, 'opt'),
          kind: 'joker',
          jokerId: 'prod-22-de-marzo',
          edition: 'lenticular',
        });
        continue;
      }
      let pool = unlockedHonkaiSpecs.filter(
        (j) => showman || (!ownedJokerIds.has(j.id) && !seenInPack.has(j.id))
      );
      if (pool.length === 0) {
        pool = unlockedHonkaiSpecs.filter((j) => showman || !seenInPack.has(j.id));
      }
      if (pool.length === 0) pool = unlockedHonkaiSpecs;
      const picked = pickWeightedFolioJoker(pool, rng);
      const edition = rollNaturalJokerEdition(rng, true, rateMult, run.deckId === 'lenticular');
      seenInPack.add(picked.id);
      options.push({
        optionId: nextRunUid(run, 'opt'),
        kind: 'joker',
        jokerId: picked.id,
        edition,
      });
    } else if (spec.kind === 'warframe') {
      let pool = unlockedWarframeSpecs.filter(
        (j) => showman || (!ownedJokerIds.has(j.id) && !seenInPack.has(j.id))
      );
      if (pool.length === 0) {
        pool = unlockedWarframeSpecs.filter((j) => showman || !seenInPack.has(j.id));
      }
      if (pool.length === 0) pool = unlockedWarframeSpecs;
      const nonPrimePool = pool.filter((j) => !j.isPrime);
      const primePool = pool.filter((j) => Boolean(j.isPrime));
      const picked =
        nonPrimePool.length > 0 && primePool.length > 0
          ? rng() < 0.1
            ? pickWeightedFolioJoker(primePool, rng)
            : pickWeightedFolioJoker(nonPrimePool, rng)
          : pickWeightedFolioJoker(pool, rng);
      const edition = picked.isPrime
        ? rollGuaranteedWarframePrimeEdition(rng)
        : rollNaturalJokerEdition(rng, true, rateMult, run.deckId === 'lenticular');
      seenInPack.add(picked.id);
      options.push({
        optionId: nextRunUid(run, 'opt'),
        kind: 'joker',
        jokerId: picked.id,
        edition,
      });
    } else if (spec.kind === 'umamusume') {
      let pool = unlockedUmaSpecs.filter(
        (j) => showman || (!ownedJokerIds.has(j.id) && !seenInPack.has(j.id))
      );
      if (pool.length === 0) {
        pool = unlockedUmaSpecs.filter((j) => showman || !seenInPack.has(j.id));
      }
      if (pool.length === 0) pool = unlockedUmaSpecs;
      const picked = pickWeightedFolioJoker(pool, rng);
      const edition = rollNaturalJokerEdition(rng, true, rateMult, run.deckId === 'lenticular');
      seenInPack.add(picked.id);
      options.push({
        optionId: nextRunUid(run, 'opt'),
        kind: 'joker',
        jokerId: picked.id,
        edition,
      });
    } else if (spec.kind === 'buffoon') {
      let pool = getDiscoverableBuffoonPool(run, discoveredJokerIds, rng).filter(
        (j) => showman || !seenInPack.has(j.id)
      );
      if (pool.length === 0) pool = unlockedSpecs;
      const picked = pickRandom(pool, rng);
      const edition = rollNaturalJokerEdition(rng, true, rateMult, run.deckId === 'lenticular');
      const stickers = rollJokerStickers(run.stakeId, picked.id, rng);
      seenInPack.add(picked.id);
      const nextOpt: BoosterOption = {
        optionId: nextRunUid(run, 'opt'),
        kind: 'joker',
        jokerId: picked.id,
        edition,
      };
      if (stickers.eternal) nextOpt.eternal = true;
      if (stickers.perishableRoundsLeft !== undefined && stickers.perishableRoundsLeft !== null) {
        nextOpt.perishableRoundsLeft = stickers.perishableRoundsLeft;
      }
      if (stickers.rental) nextOpt.rental = true;
      options.push(nextOpt);
    } else if (spec.kind === 'celestial') {
      const eligiblePlanets = getEligiblePlanetsForRun(run);
      const celestialPool = eligiblePlanets.length > 0 ? eligiblePlanets : PLANET_CARDS;
      if (i === 0 && mostPlayedHand) {
        const mapped =
          celestialPool.find((p) => p.handName === mostPlayedHand) ??
          (mostPlayedHand === 'Royal Flush' ? PLANET_MAP['neptune'] : null);
        if (mapped && isPlanetUnlockedForRun(run, mapped.id)) {
          seenInPack.add(mapped.id);
          options.push({ optionId: nextRunUid(run, 'opt'), kind: 'planet', planetId: mapped.id });
          continue;
        }
      }
      if (!seenInPack.has('black-hole') && rng() < 0.003) {
        seenInPack.add('black-hole');
        options.push({ optionId: nextRunUid(run, 'opt'), kind: 'spectral', spectralId: 'black-hole' });
        continue;
      }
      let pool = celestialPool.filter((p) => showman || !seenInPack.has(p.id));
      if (pool.length === 0) pool = celestialPool;
      const picked = pickRandom(pool, rng);
      seenInPack.add(picked.id);
      options.push({ optionId: nextRunUid(run, 'opt'), kind: 'planet', planetId: picked.id });
    } else if (spec.kind === 'standard') {
      const card = rollGeneratedPlayingCard(run, rng, {
        allowEnhancement: true,
        allowEdition: true,
        allowSeal: true,
      });
      options.push({ optionId: nextRunUid(run, 'opt'), kind: 'playing_card', card });
    } else if (spec.kind === 'spectral') {
      const rareRoll = rng();
      if (!seenInPack.has('the-soul') && rareRoll < 0.003) {
        seenInPack.add('the-soul');
        options.push({ optionId: nextRunUid(run, 'opt'), kind: 'spectral', spectralId: 'the-soul' });
        continue;
      }
      if (!seenInPack.has('black-hole') && rareRoll < 0.006) {
        seenInPack.add('black-hole');
        options.push({ optionId: nextRunUid(run, 'opt'), kind: 'spectral', spectralId: 'black-hole' });
        continue;
      }
      let pool = regularSpectrals.filter((s) => showman || !seenInPack.has(s.id));
      if (pool.length === 0) pool = regularSpectrals;
      const picked = pickRandom(pool, rng);
      seenInPack.add(picked.id);
      options.push({ optionId: nextRunUid(run, 'opt'), kind: 'spectral', spectralId: picked.id });
    } else {
      // Arcana Pack
      if (!seenInPack.has('the-soul') && rng() < 0.003) {
        seenInPack.add('the-soul');
        options.push({ optionId: nextRunUid(run, 'opt'), kind: 'spectral', spectralId: 'the-soul' });
        continue;
      }
      if (hasVoucher(run, 'omen-globe') && rng() < 0.2) {
        let sPool = regularSpectrals.filter((s) => showman || !seenInPack.has(s.id));
        if (sPool.length === 0) sPool = regularSpectrals;
        const picked = pickRandom(sPool, rng);
        seenInPack.add(picked.id);
        options.push({ optionId: nextRunUid(run, 'opt'), kind: 'spectral', spectralId: picked.id });
        continue;
      }
      let pool = TAROT_CARDS.filter((t) => showman || !seenInPack.has(t.id));
      if (pool.length === 0) pool = TAROT_CARDS;
      const picked = pickRandom(pool, rng);
      seenInPack.add(picked.id);
      options.push({ optionId: nextRunUid(run, 'opt'), kind: 'tarot', tarotId: picked.id });
    }
  }

  let packHand: PlayingCard[] | undefined;
  if (spec.kind === 'arcana' || spec.kind === 'spectral') {
    const sampleCount = Math.min(run.deck.length, getEffectiveHandSize(run));
    const shuffled = shuffleArray(
      run.deck.map((c) => ({ ...c, faceDown: false })),
      rng
    );
    packHand = shuffled.slice(0, sampleCount);
  }

  run.phase = 'booster_open';
  run.openedBooster = {
    packId: spec.id,
    picksRemaining: spec.pickCount,
    options,
    ...(packHand ? { packHand } : {}),
  };
  run.statusBanner = `Abriendo ${spec.name}`;

  return {
    run,
    newlyDiscoveredJokerIds: [],
    ok: true,
    message: `Abriendo ${spec.name}`,
  };
}

export function openShopBoosterPack(
  prevRun: DaglatroRunState,
  slotId: string,
  discoveredJokerIds: readonly string[],
  rng: RngFn = Math.random,
  unlockedUmamusumeIds: readonly string[] = [],
  unlockedWarframeIds: readonly string[] = [],
  unlockedHonkaiIds: readonly string[] = [],
  unlockedFateUbwIds: readonly string[] = []
): {
  run: DaglatroRunState;
  newlyDiscoveredJokerIds: string[];
  ok: boolean;
  message: string;
} {
  if (prevRun.phase !== 'shop') {
    return { run: prevRun, newlyDiscoveredJokerIds: [], ok: false, message: 'No estás en la tienda.' };
  }
  const run: DaglatroRunState = structuredClone(prevRun);
  const slot = run.shopPacks.find((s) => s.slotId === slotId && !s.opened);
  if (!slot) {
    return { run: prevRun, newlyDiscoveredJokerIds: [], ok: false, message: 'Sobre ya abierto.' };
  }

  const cost = slot.cost;
  if (run.money - cost < getMinMoneyAllowed(run.jokers)) {
    return { run: prevRun, newlyDiscoveredJokerIds: [], ok: false, message: 'No tienes suficiente dinero.' };
  }

  run.boosterReturnPhase = 'shop';
  const opened = openBoosterPackSpec(
    run,
    slot.packId,
    discoveredJokerIds,
    rng,
    unlockedUmamusumeIds,
    unlockedWarframeIds,
    unlockedHonkaiIds,
    unlockedFateUbwIds
  );
  if (!opened.ok) {
    return { run: prevRun, newlyDiscoveredJokerIds: [], ok: false, message: opened.message };
  }

  opened.run.money -= cost;
  const openedSlot = opened.run.shopPacks.find((s) => s.slotId === slotId);
  if (openedSlot) openedSlot.opened = true;
  return opened;
}

function finishBoosterOrAdvanceQueue(
  run: DaglatroRunState,
  discoveredJokerIds: readonly string[],
  rng: RngFn,
  unlockedUmamusumeIds: readonly string[],
  unlockedWarframeIds: readonly string[],
  unlockedHonkaiIds: readonly string[] = [],
  unlockedFateUbwIds: readonly string[] = []
): void {
  run.openedBooster = null;
  while (run.queuedFreePackIds.length > 0) {
    const nextPackId = run.queuedFreePackIds.shift()!;
    const opened = openBoosterPackSpec(
      run,
      nextPackId,
      discoveredJokerIds,
      rng,
      unlockedUmamusumeIds,
      unlockedWarframeIds,
      unlockedHonkaiIds,
      unlockedFateUbwIds
    );
    if (opened.ok) {
      return;
    }
  }
  run.phase = run.boosterReturnPhase === 'blind_select' ? 'blind_select' : 'shop';
  run.boosterReturnPhase = 'shop';
}

export function pickBoosterOption(
  prevRun: DaglatroRunState,
  optionId: string,
  selectedOrRng: readonly string[] | RngFn = [],
  maybeRng: RngFn = Math.random,
  discoveredJokerIds: readonly string[] = [],
  unlockedUmamusumeIds: readonly string[] = [],
  unlockedWarframeIds: readonly string[] = [],
  unlockedHonkaiIds: readonly string[] = [],
  unlockedFateUbwIds: readonly string[] = []
): {
  run: DaglatroRunState;
  ok: boolean;
  message: string;
  wheelResult?: WheelFortuneResult;
  effect?: ConsumableVisualEffect;
  closingBoosterSnapshot?: OpenedBoosterState;
} {
  const selectedPackCardIds = typeof selectedOrRng === 'function' ? [] : selectedOrRng;
  const rng = typeof selectedOrRng === 'function' ? selectedOrRng : maybeRng;

  if (prevRun.phase !== 'booster_open' || !prevRun.openedBooster) {
    return { run: prevRun, ok: false, message: 'No hay ningún sobre abierto.' };
  }
  if (
    prevRun.openedBooster.picksRemaining <= 0 ||
    prevRun.openedBooster.options.length === 0
  ) {
    return { run: prevRun, ok: false, message: 'El sobre ya se está cerrando.' };
  }
  const run: DaglatroRunState = structuredClone(prevRun);
  const initialBooster = run.openedBooster!;
  const idx = initialBooster.options.findIndex((o) => o.optionId === optionId);
  if (idx === -1) return { run: prevRun, ok: false, message: 'Opción no encontrada.' };

  let wheelResult: WheelFortuneResult | undefined;
  let effect: ConsumableVisualEffect | undefined;
  const opt = initialBooster.options[idx];
  if (opt.kind === 'joker') {
    const edition = opt.edition ?? 'base';
    const baseLimit = getJokerSlotLimit(run.jokers, run.vouchers, run.deckId);
    const effectiveLimit = baseLimit + (edition === 'negative' || edition === 'lenticular' ? 1 : 0);
    if (run.jokers.length >= effectiveLimit) {
      return {
        run: prevRun,
        ok: false,
        message: `Vende un Comodín primero (máx. ${baseLimit}).`,
      };
    }
    run.jokers.push(
      createActiveJoker(run, opt.jokerId, rng, edition, {
        eternal: opt.eternal,
        perishableRoundsLeft: opt.perishableRoundsLeft,
        rental: opt.rental,
      })
    );
  } else if (opt.kind === 'playing_card') {
    run.deck.push({ ...opt.card });
    onCardAddedToDeck(run);
  } else if (opt.kind === 'planet') {
    const updated = applyPlanetEffect(run, opt.planetId);
    Object.assign(run, updated);
    effect = buildConsumableVisualEffect('planet', opt.planetId, prevRun, run, [], true);
  } else if (opt.kind === 'spectral') {
    const sSpec = SPECTRAL_MAP[opt.spectralId];
    const hasFolioSoul =
      opt.spectralId === 'the-soul' &&
      prevRun.mode === 'folio' &&
      unlockedFateUbwIds.includes('ubw-ubw');
    if (
      (opt.spectralId === 'wraith' || opt.spectralId === 'the-soul') &&
      discoveredJokerIds.length === 0 &&
      !hasFolioSoul
    ) {
      return {
        run: prevRun,
        ok: false,
        message: 'Abre sobres de Balatro en el juego base para descubrir Comodines primero.',
      };
    }
    if (
      (opt.spectralId === 'wraith' || opt.spectralId === 'the-soul') &&
      run.jokers.length >= getJokerSlotLimit(run.jokers, run.vouchers, run.deckId)
    ) {
      return {
        run: prevRun,
        ok: false,
        message: `Vende un Comodín primero (máx. ${getJokerSlotLimit(run.jokers, run.vouchers, run.deckId)}).`,
      };
    }
    if (sSpec.maxSelect > 0 && initialBooster.packHand && selectedPackCardIds.length > 0) {
      if (selectedPackCardIds.length < sSpec.minSelect || selectedPackCardIds.length > sSpec.maxSelect) {
        return {
          run: prevRun,
          ok: false,
          message: `${sSpec.name} requiere seleccionar ${sSpec.minSelect} carta(s) de la mano del sobre.`,
        };
      }
      const applied = applySpectralEffectDetailed(
        run,
        opt.spectralId,
        selectedPackCardIds,
        rng,
        discoveredJokerIds,
        initialBooster.packHand,
        unlockedFateUbwIds
      );
      if (!applied.ok) return { run: prevRun, ok: false, message: applied.message };
      Object.assign(run, applied.run);
      effect = buildConsumableVisualEffect('spectral', opt.spectralId, prevRun, run, selectedPackCardIds, true);
    } else if (sSpec.maxSelect === 0) {
      const applied = applySpectralEffectDetailed(
        run,
        opt.spectralId,
        [],
        rng,
        discoveredJokerIds,
        initialBooster.packHand,
        unlockedFateUbwIds
      );
      if (!applied.ok) return { run: prevRun, ok: false, message: applied.message };
      Object.assign(run, applied.run);
      effect = buildConsumableVisualEffect('spectral', opt.spectralId, prevRun, run, [], true);
    } else {
      return {
        run: prevRun,
        ok: false,
        message: `Selecciona ${sSpec.minSelect} carta(s) en la mano del sobre para usar ${sSpec.name}.`,
      };
    }
  } else {
    const tSpec = TAROT_MAP[opt.tarotId];
    if (tSpec.maxSelect === 0) {
      if (
        opt.tarotId === 'the-wheel-of-fortune' &&
        !run.jokers.some((j) => getJokerEdition(j) === 'base')
      ) {
        if (canFitConsumable(run)) {
          run.consumables.push(createConsumable(run, 'tarot', opt.tarotId));
        } else {
          return {
            run: prevRun,
            ok: false,
            message: 'Sin Comodín elegible ni espacio en consumibles para guardar The Wheel of Fortune.',
          };
        }
      } else if (opt.tarotId === 'the-fool' && (!run.lastConsumableUsed || !canFitConsumable(run))) {
        if (canFitConsumable(run)) {
          run.consumables.push(createConsumable(run, 'tarot', opt.tarotId));
          run.statusBanner = 'Guardado: The Fool';
        } else {
          return {
            run: prevRun,
            ok: false,
            message: !run.lastConsumableUsed
              ? 'Aún no has usado ningún Tarot o Planeta y tus consumibles están llenos.'
              : `Sin espacio en consumibles (máx. ${getEffectiveConsumableSlots(run)}) para The Fool.`,
          };
        }
      } else if (opt.tarotId === 'judgement' && discoveredJokerIds.length === 0) {
        return {
          run: prevRun,
          ok: false,
          message: 'Abre sobres de Balatro en el juego base para descubrir Comodines primero.',
        };
      } else {
        const applied = applyTarotEffectDetailed(
          run,
          opt.tarotId,
          [],
          rng,
          discoveredJokerIds,
          initialBooster.packHand
        );
        if (!applied.ok) {
          return {
            run: prevRun,
            ok: false,
            message: applied.message || 'No se pudo aplicar el Tarot.',
          };
        }
        Object.assign(run, applied.run);
        wheelResult = applied.wheelResult;
        effect = buildConsumableVisualEffect('tarot', opt.tarotId, prevRun, run, [], true, wheelResult);
      }
    } else if (
      initialBooster.packHand &&
      selectedPackCardIds.length >= tSpec.minSelect &&
      selectedPackCardIds.length <= tSpec.maxSelect
    ) {
      const applied = applyTarotEffectDetailed(
        run,
        opt.tarotId,
        selectedPackCardIds,
        rng,
        discoveredJokerIds,
        initialBooster.packHand
      );
      if (!applied.ok) {
        return {
          run: prevRun,
          ok: false,
          message: applied.message || 'No se pudo aplicar el Tarot.',
        };
      }
      Object.assign(run, applied.run);
      wheelResult = applied.wheelResult;
      effect = buildConsumableVisualEffect(
        'tarot',
        opt.tarotId,
        prevRun,
        run,
        selectedPackCardIds,
        true,
        wheelResult
      );
    } else if (selectedPackCardIds.length === 0 && canFitConsumable(run)) {
      run.consumables.push(createConsumable(run, 'tarot', opt.tarotId));
      run.statusBanner = `Guardado: ${tSpec.name}`;
    } else {
      return {
        run: prevRun,
        ok: false,
        message: `Selecciona ${tSpec.minSelect === tSpec.maxSelect ? tSpec.minSelect : `${tSpec.minSelect}–${tSpec.maxSelect}`} carta(s) o libera espacio en consumibles.`,
      };
    }
  }

  // Re-read run.openedBooster after Object.assign so Mega Packs properly consume options and picksRemaining
  const activeBooster = run.openedBooster;
  let closingBoosterSnapshot: OpenedBoosterState | undefined;
  if (activeBooster) {
    activeBooster.options.splice(idx, 1);
    activeBooster.picksRemaining -= 1;

    if (activeBooster.picksRemaining <= 0 || activeBooster.options.length === 0) {
      closingBoosterSnapshot = structuredClone({
        ...activeBooster,
        picksRemaining: Math.max(0, activeBooster.picksRemaining),
      });
      finishBoosterOrAdvanceQueue(
        run,
        discoveredJokerIds,
        rng,
        unlockedUmamusumeIds,
        unlockedWarframeIds,
        unlockedHonkaiIds,
        unlockedFateUbwIds
      );
    }
  } else {
    finishBoosterOrAdvanceQueue(
      run,
      discoveredJokerIds,
      rng,
      unlockedUmamusumeIds,
      unlockedWarframeIds,
      unlockedHonkaiIds,
      unlockedFateUbwIds
    );
  }
  return {
    run,
    ok: true,
    message: run.statusBanner || 'Carta aplicada',
    wheelResult,
    effect,
    ...(closingBoosterSnapshot ? { closingBoosterSnapshot } : {}),
  };
}

export function skipBoosterPack(
  prevRun: DaglatroRunState,
  rng: RngFn = Math.random,
  discoveredJokerIds: readonly string[] = [],
  unlockedUmamusumeIds: readonly string[] = [],
  unlockedWarframeIds: readonly string[] = [],
  unlockedHonkaiIds: readonly string[] = [],
  unlockedFateUbwIds: readonly string[] = []
): DaglatroRunState {
  if (
    prevRun.phase !== 'booster_open' ||
    !prevRun.openedBooster ||
    prevRun.openedBooster.picksRemaining <= 0
  ) {
    return prevRun;
  }
  const run: DaglatroRunState = structuredClone(prevRun);
  for (const j of run.jokers) {
    if (j.jokerId === 'bal-063-red-card') {
      j.bonusMult += 3;
    }
  }
  finishBoosterOrAdvanceQueue(
    run,
    discoveredJokerIds,
    rng,
    unlockedUmamusumeIds,
    unlockedWarframeIds,
    unlockedHonkaiIds,
    unlockedFateUbwIds
  );
  run.statusBanner = 'Sobre omitido';
  return run;
}

function notifyManhattanCafeConsumableUsed(run: DaglatroRunState): void {
  for (const j of run.jokers) {
    if (j.jokerId === 'uma-manhattan-cafe') {
      j.bonusMult += 3;
    }
  }
}

export function applyPlanetEffect(prevRun: DaglatroRunState, planetId: PlanetId): DaglatroRunState {
  const run: DaglatroRunState = structuredClone(prevRun);
  const planet = PLANET_MAP[planetId];
  run.handLevels[planet.handName].level += 1;
  if (planetId === 'neptune') {
    run.handLevels['Royal Flush'].level += 1;
  }
  if (!run.uniquePlanetsUsed.includes(planetId)) {
    run.uniquePlanetsUsed.push(planetId);
  }
  run.planetsUsedCount += 1;
  run.lastConsumableUsed = { kind: 'planet', id: planetId };
  for (const j of run.jokers) {
    if (j.jokerId === 'bal-055-constellation') {
      j.xMult = Number((j.xMult + 0.1).toFixed(2));
    }
  }
  notifyManhattanCafeConsumableUsed(run);
  run.statusBanner = `${planet.name}: ${planet.handName} sube a Nv.${run.handLevels[planet.handName].level}`;
  return run;
}

function setCardEnhancementInDeckAndHand(
  run: DaglatroRunState,
  targetHand: PlayingCard[],
  cardIds: readonly string[],
  enhancement: CardEnhancement
): void {
  const idSet = new Set(cardIds);
  for (const c of targetHand) {
    if (idSet.has(c.id)) c.enhancement = enhancement;
  }
  for (const c of run.hand) {
    if (idSet.has(c.id)) c.enhancement = enhancement;
  }
  for (const d of run.deck) {
    if (idSet.has(d.id)) d.enhancement = enhancement;
  }
}

function setCardSealInDeckAndHand(
  run: DaglatroRunState,
  targetHand: PlayingCard[],
  cardIds: readonly string[],
  seal: CardSeal
): void {
  const idSet = new Set(cardIds);
  for (const c of targetHand) {
    if (idSet.has(c.id)) c.seal = seal;
  }
  for (const c of run.hand) {
    if (idSet.has(c.id)) c.seal = seal;
  }
  for (const d of run.deck) {
    if (idSet.has(d.id)) d.seal = seal;
  }
}

function destroyCardsFromHandAndDeck(
  run: DaglatroRunState,
  targetHand: PlayingCard[],
  victimIds: Set<string>
): void {
  const victims = targetHand.filter((v) => victimIds.has(v.id));
  for (const v of victims) {
    if (isFaceCard(v, run.jokers)) {
      for (const j of run.jokers) {
        if (j.jokerId === 'bal-146-canio') j.xMult = Number((j.xMult + 1).toFixed(2));
      }
    }
    if (getCardEnhancement(v) === 'glass') {
      run.glassDestroyedCount += 1;
    }
  }
  for (let i = targetHand.length - 1; i >= 0; i--) {
    if (victimIds.has(targetHand[i].id)) targetHand.splice(i, 1);
  }
  run.hand = run.hand.filter((c) => !victimIds.has(c.id));
  run.deck = run.deck.filter((c) => !victimIds.has(c.id));
  run.cardsDestroyedCount += victims.length;
}

function applyTarotEffectDetailed(
  prevRun: DaglatroRunState,
  tarotId: TarotId,
  selectedHandCardIds: readonly string[],
  rng: RngFn = Math.random,
  discoveredJokerIds: readonly string[] = [],
  packHandOverride?: PlayingCard[]
): { run: DaglatroRunState; ok: boolean; message?: string; wheelResult?: WheelFortuneResult } {
  const run: DaglatroRunState = structuredClone(prevRun);
  const spec = TAROT_MAP[tarotId];
  const targetHand = packHandOverride
    ? run.openedBooster?.packHand ?? packHandOverride
    : run.hand;
  const targets = targetHand.filter((c) => selectedHandCardIds.includes(c.id));
  if (spec.minSelect > 0 && targets.length < spec.minSelect) {
    return {
      run: prevRun,
      ok: false,
      message: `${spec.name} requiere seleccionar ${spec.minSelect === spec.maxSelect ? spec.minSelect : `${spec.minSelect}–${spec.maxSelect}`} carta(s) en tu mano.`,
    };
  }
  let customBanner: string | null = null;
  let wheelResult: WheelFortuneResult | undefined;

  switch (tarotId) {
    case 'the-fool': {
      if (!run.lastConsumableUsed) {
        return {
          run: prevRun,
          ok: false,
          message: 'Aún no has usado ningún Tarot o Planeta en esta partida.',
        };
      }
      if (!canFitConsumable(run)) {
        return {
          run: prevRun,
          ok: false,
          message: `Sin espacio en consumibles (máx. ${getEffectiveConsumableSlots(run)}) para The Fool.`,
        };
      }
      const created = createConsumable(run, run.lastConsumableUsed.kind, run.lastConsumableUsed.id);
      run.consumables.push(created);
      const copiedName =
        run.lastConsumableUsed.kind === 'planet'
          ? PLANET_MAP[run.lastConsumableUsed.id]?.name ?? run.lastConsumableUsed.id
          : TAROT_MAP[run.lastConsumableUsed.id]?.name ?? run.lastConsumableUsed.id;
      customBanner = `The Fool creó una copia de ${copiedName}`;
      break;
    }
    case 'the-magician': {
      setCardEnhancementInDeckAndHand(
        run,
        targetHand,
        targets.slice(0, 2).map((c) => c.id),
        'lucky'
      );
      break;
    }
    case 'the-high-priestess':
      addRandomConsumableIfRoom(run, 'planet', rng);
      addRandomConsumableIfRoom(run, 'planet', rng);
      break;
    case 'the-empress': {
      setCardEnhancementInDeckAndHand(
        run,
        targetHand,
        targets.slice(0, 2).map((c) => c.id),
        'mult'
      );
      break;
    }
    case 'the-emperor':
      addRandomConsumableIfRoom(run, 'tarot', rng);
      addRandomConsumableIfRoom(run, 'tarot', rng);
      break;
    case 'the-hierophant': {
      setCardEnhancementInDeckAndHand(
        run,
        targetHand,
        targets.slice(0, 2).map((c) => c.id),
        'bonus'
      );
      break;
    }
    case 'the-lovers': {
      setCardEnhancementInDeckAndHand(
        run,
        targetHand,
        targets.slice(0, 1).map((c) => c.id),
        'wild'
      );
      break;
    }
    case 'the-chariot': {
      setCardEnhancementInDeckAndHand(
        run,
        targetHand,
        targets.slice(0, 1).map((c) => c.id),
        'steel'
      );
      break;
    }
    case 'justice': {
      setCardEnhancementInDeckAndHand(
        run,
        targetHand,
        targets.slice(0, 1).map((c) => c.id),
        'glass'
      );
      break;
    }
    case 'the-hermit': {
      const gain = Math.min(20, Math.max(0, run.money));
      run.money += gain;
      break;
    }
    case 'the-wheel-of-fortune': {
      const eligible = run.jokers.filter((j) => getJokerEdition(j) === 'base');
      if (eligible.length > 0 && rollChance(1, 4, run.jokers, rng)) {
        const chosenTarget = pickRandom(eligible, rng);
        const chosenEdition = rollWheelOfFortuneEdition(rng);
        chosenTarget.edition = chosenEdition;
        wheelResult = {
          hit: true,
          jokerInstanceId: chosenTarget.instanceId,
          edition: chosenEdition,
        };
        const jName = getAnyJokerSpec(chosenTarget.jokerId)?.name ?? 'Comodín';
        customBanner = `Wheel of Fortune: ¡${jName} ahora es ${EDITION_SPECS[chosenEdition].name}!`;
      } else {
        wheelResult = { hit: false };
        customBanner = 'The Wheel of Fortune: ¡Nope!';
      }
      break;
    }
    case 'strength': {
      for (const c of targets.slice(0, 2)) {
        const nextRank: Rank = c.rank === 14 ? 2 : ((c.rank + 1) as Rank);
        c.rank = nextRank;
        const h = run.hand.find((x) => x.id === c.id);
        if (h) h.rank = nextRank;
        const d = run.deck.find((x) => x.id === c.id);
        if (d) d.rank = nextRank;
      }
      break;
    }
    case 'the-hanged-man': {
      const victims = targets.slice(0, 2);
      destroyCardsFromHandAndDeck(run, targetHand, new Set(victims.map((v) => v.id)));
      break;
    }
    case 'death': {
      if (selectedHandCardIds.length === 2) {
        const left = targetHand.find((c) => c.id === selectedHandCardIds[0]);
        const right = targetHand.find((c) => c.id === selectedHandCardIds[1]);
        if (left && right) {
          const copyFields = (target: PlayingCard) => {
            target.suit = right.suit;
            target.rank = right.rank;
            target.extraChips = right.extraChips;
            target.edition = right.edition ?? 'base';
            target.enhancement = right.enhancement ?? 'none';
            target.seal = right.seal ?? 'none';
          };
          copyFields(left);
          const h = run.hand.find((x) => x.id === left.id);
          if (h) copyFields(h);
          const d = run.deck.find((x) => x.id === left.id);
          if (d) copyFields(d);
        }
      }
      break;
    }
    case 'temperance': {
      const sumSell = run.jokers.reduce((s, j) => s + getJokerEffectiveSellValue(j), 0);
      run.money += Math.min(50, sumSell);
      break;
    }
    case 'the-devil': {
      setCardEnhancementInDeckAndHand(
        run,
        targetHand,
        targets.slice(0, 1).map((c) => c.id),
        'gold'
      );
      break;
    }
    case 'the-tower': {
      setCardEnhancementInDeckAndHand(
        run,
        targetHand,
        targets.slice(0, 1).map((c) => c.id),
        'stone'
      );
      break;
    }
    case 'the-star':
    case 'the-moon':
    case 'the-sun':
    case 'the-world': {
      const nextSuit: Suit =
        tarotId === 'the-star'
          ? 'Diamonds'
          : tarotId === 'the-moon'
          ? 'Clubs'
          : tarotId === 'the-sun'
          ? 'Hearts'
          : 'Spades';
      for (const c of targets.slice(0, 3)) {
        c.suit = nextSuit;
        const h = run.hand.find((x) => x.id === c.id);
        if (h) h.suit = nextSuit;
        const d = run.deck.find((x) => x.id === c.id);
        if (d) d.suit = nextSuit;
      }
      break;
    }
    case 'judgement': {
      if (run.jokers.length < getJokerSlotLimit(run.jokers, run.vouchers, run.deckId)) {
        const picked = getEligibleJokerForPoolCreation(run, discoveredJokerIds, rng);
        if (picked) {
          const edition = rollNaturalJokerEdition(
            rng,
            false,
            getEditionRateMultiplier(run),
            run.deckId === 'lenticular'
          );
          run.jokers.push(createActiveJoker(run, picked.id, rng, edition));
          customBanner = `Judgement invocó a ${picked.name}`;
        } else {
          customBanner = 'Judgement: sin Comodines descubiertos en el juego base';
        }
      } else {
        customBanner = 'Judgement: sin espacio en Comodines';
      }
      break;
    }
  }

  run.tarotsUsedCount += 1;
  if (tarotId !== 'the-fool') {
    run.lastConsumableUsed = { kind: 'tarot', id: tarotId };
  }
  notifyManhattanCafeConsumableUsed(run);
  run.statusBanner = customBanner ?? `Tarot ${spec.name} utilizado`;
  return { run, ok: true, message: run.statusBanner, wheelResult };
}

export function applyTarotEffect(
  prevRun: DaglatroRunState,
  tarotId: TarotId,
  selectedHandCardIds: readonly string[],
  rng: RngFn = Math.random,
  discoveredJokerIds: readonly string[] = []
): DaglatroRunState {
  return applyTarotEffectDetailed(prevRun, tarotId, selectedHandCardIds, rng, discoveredJokerIds).run;
}

function applySpectralEffectDetailed(
  prevRun: DaglatroRunState,
  spectralId: SpectralId,
  selectedHandCardIds: readonly string[],
  rng: RngFn = Math.random,
  discoveredJokerIds: readonly string[] = [],
  packHandOverride?: PlayingCard[],
  unlockedFateUbwIds: readonly string[] = []
): { run: DaglatroRunState; ok: boolean; message: string } {
  const run: DaglatroRunState = structuredClone(prevRun);
  const spec = SPECTRAL_MAP[spectralId];
  const targetHand = packHandOverride
    ? run.openedBooster?.packHand ?? packHandOverride
    : run.hand;
  const targets = targetHand.filter((c) => selectedHandCardIds.includes(c.id));
  if (spec.minSelect > 0 && targets.length < spec.minSelect) {
    return {
      run: prevRun,
      ok: false,
      message: `${spec.name} requiere seleccionar ${spec.minSelect} carta(s) en tu mano.`,
    };
  }

  switch (spectralId) {
    case 'familiar':
    case 'grim':
    case 'incantation': {
      if (targetHand.length === 0) {
        return { run: prevRun, ok: false, message: 'No hay cartas en mano para destruir.' };
      }
      const victim = pickRandom(targetHand, rng);
      destroyCardsFromHandAndDeck(run, targetHand, new Set([victim.id]));
      const count = spectralId === 'familiar' ? 3 : spectralId === 'grim' ? 2 : 4;
      const rankPool: readonly Rank[] =
        spectralId === 'familiar'
          ? [11, 12, 13]
          : spectralId === 'grim'
          ? [14]
          : [2, 3, 4, 5, 6, 7, 8, 9, 10];
      for (let i = 0; i < count; i++) {
        const added = rollGeneratedPlayingCard(run, rng, {
          allowEnhancement: true,
          allowEdition: false,
          allowSeal: false,
          forceEnhanced: true,
          rankPool,
        });
        targetHand.push({ ...added });
        if (!packHandOverride) {
          // targetHand already aliases run.hand when not packHandOverride
        } else {
          run.hand = run.hand; // packHand synced separately to deck
        }
        run.deck.push({ ...added });
        onCardAddedToDeck(run);
      }
      break;
    }
    case 'talisman':
      setCardSealInDeckAndHand(run, targetHand, targets.slice(0, 1).map((c) => c.id), 'gold');
      break;
    case 'deja-vu':
      setCardSealInDeckAndHand(run, targetHand, targets.slice(0, 1).map((c) => c.id), 'red');
      break;
    case 'trance':
      setCardSealInDeckAndHand(run, targetHand, targets.slice(0, 1).map((c) => c.id), 'blue');
      break;
    case 'medium':
      setCardSealInDeckAndHand(run, targetHand, targets.slice(0, 1).map((c) => c.id), 'purple');
      break;
    case 'aura': {
      const target = targets[0];
      if (!target) {
        return { run: prevRun, ok: false, message: 'Selecciona 1 carta para Aura.' };
      }
      const ed = rollWheelOfFortuneEdition(rng);
      target.edition = ed;
      const h = run.hand.find((x) => x.id === target.id);
      if (h) h.edition = ed;
      const d = run.deck.find((x) => x.id === target.id);
      if (d) d.edition = ed;
      break;
    }
    case 'wraith': {
      if (discoveredJokerIds.length === 0) {
        return {
          run: prevRun,
          ok: false,
          message: 'Abre sobres de Balatro en el juego base para descubrir Comodines primero.',
        };
      }
      if (run.jokers.length >= getJokerSlotLimit(run.jokers, run.vouchers, run.deckId)) {
        return {
          run: prevRun,
          ok: false,
          message: `Máximo ${getJokerSlotLimit(run.jokers, run.vouchers, run.deckId)} Comodines equipados.`,
        };
      }
      const picked = getEligibleJokerForPoolCreation(run, discoveredJokerIds, rng, 'Rare');
      if (!picked) {
        return { run: prevRun, ok: false, message: 'No hay Comodines elegibles descubiertos.' };
      }
      run.jokers.push(createActiveJoker(run, picked.id, rng));
      run.money = 0;
      notifyManhattanCafeConsumableUsed(run);
      run.statusBanner = `Wraith invocó a ${picked.name} · Dinero fijado en $0`;
      return { run, ok: true, message: run.statusBanner };
    }
    case 'sigil': {
      if (targetHand.length === 0) {
        return { run: prevRun, ok: false, message: 'No hay cartas en mano disponibles para Sigil.' };
      }
      const nextSuit = pickRandom(SUITS, rng);
      for (const c of targetHand) {
        c.suit = nextSuit;
        const h = run.hand.find((x) => x.id === c.id);
        if (h) h.suit = nextSuit;
        const d = run.deck.find((x) => x.id === c.id);
        if (d) d.suit = nextSuit;
      }
      break;
    }
    case 'ouija': {
      if (targetHand.length === 0) {
        return { run: prevRun, ok: false, message: 'No hay cartas en mano disponibles para Ouija.' };
      }
      const nextRank = pickRandom(RANKS, rng);
      for (const c of targetHand) {
        c.rank = nextRank;
        const h = run.hand.find((x) => x.id === c.id);
        if (h) h.rank = nextRank;
        const d = run.deck.find((x) => x.id === c.id);
        if (d) d.rank = nextRank;
      }
      run.baseHandSize = Math.max(1, run.baseHandSize - 1);
      break;
    }
    case 'ectoplasm': {
      const eligible = run.jokers.filter((j) => getJokerEdition(j) === 'base');
      if (eligible.length === 0) {
        return {
          run: prevRun,
          ok: false,
          message: 'Necesitas al menos 1 Comodín sin edición para usar Ectoplasm.',
        };
      }
      const target = pickRandom(eligible, rng);
      target.edition = 'negative';
      run.ectoplasmUses += 1;
      run.baseHandSize = Math.max(1, run.baseHandSize - run.ectoplasmUses);
      const jName = getAnyJokerSpec(target.jokerId)?.name ?? 'Comodín';
      notifyManhattanCafeConsumableUsed(run);
      run.statusBanner = `Ectoplasm: ${jName} ahora es Negative (-${run.ectoplasmUses} tamaño de mano)`;
      return { run, ok: true, message: run.statusBanner };
    }
    case 'immolate': {
      if (targetHand.length === 0) {
        return { run: prevRun, ok: false, message: 'No hay cartas en mano para destruir con Immolate.' };
      }
      const victims = shuffleArray([...targetHand], rng).slice(0, Math.min(5, targetHand.length));
      destroyCardsFromHandAndDeck(run, targetHand, new Set(victims.map((v) => v.id)));
      run.money += 20;
      notifyManhattanCafeConsumableUsed(run);
      run.statusBanner = `Immolate: ${victims.length} cartas destruidas · +$20`;
      return { run, ok: true, message: run.statusBanner };
    }
    case 'ankh': {
      if (run.jokers.length === 0) {
        return { run: prevRun, ok: false, message: 'Necesitas al menos 1 Comodín equipado.' };
      }
      const chosen = pickRandom(run.jokers, rng);
      const clone: ActiveJoker = {
        ...structuredClone(chosen),
        instanceId: nextRunUid(run, 'jk'),
        edition:
          chosen.edition === 'negative' || chosen.edition === 'lenticular'
            ? 'base'
            : chosen.edition ?? 'base',
      };
      const survivors = run.jokers.filter((j) => j.instanceId === chosen.instanceId || j.eternal);
      const destroyedCount = Math.max(0, run.jokers.length - survivors.length);
      run.jokers = [...survivors, clone];
      run.destroyedJokersCount += destroyedCount;
      notifyManhattanCafeConsumableUsed(run);
      run.statusBanner = `Ankh duplicó a ${getAnyJokerSpec(chosen.jokerId)?.name ?? 'Comodín'}`;
      return { run, ok: true, message: run.statusBanner };
    }
    case 'hex': {
      if (run.jokers.length === 0) {
        return { run: prevRun, ok: false, message: 'Necesitas al menos 1 Comodín equipado.' };
      }
      const basePool = run.jokers.filter((j) => getJokerEdition(j) === 'base');
      const pool = basePool.length > 0 ? basePool : run.jokers;
      const chosen = pickRandom(pool, rng);
      chosen.edition = 'polychrome';
      const survivors = run.jokers.filter((j) => j.instanceId === chosen.instanceId || j.eternal);
      const destroyedCount = Math.max(0, run.jokers.length - survivors.length);
      run.jokers = survivors;
      run.destroyedJokersCount += destroyedCount;
      notifyManhattanCafeConsumableUsed(run);
      run.statusBanner = `Hex volvió Polychrome a ${getAnyJokerSpec(chosen.jokerId)?.name ?? 'Comodín'}`;
      return { run, ok: true, message: run.statusBanner };
    }
    case 'cryptid': {
      const src = targets[0];
      if (!src) {
        return { run: prevRun, ok: false, message: 'Selecciona 1 carta para Cryptid.' };
      }
      for (let i = 0; i < 2; i++) {
        const clone: PlayingCard = { ...structuredClone(src), id: nextRunUid(run, 'c'), faceDown: false };
        targetHand.push({ ...clone });
        run.deck.push({ ...clone });
        onCardAddedToDeck(run);
      }
      break;
    }
    case 'the-soul': {
      const hasFolioSoul =
        run.mode === 'folio' && unlockedFateUbwIds.includes('ubw-ubw');
      if (discoveredJokerIds.length === 0 && !hasFolioSoul) {
        return {
          run: prevRun,
          ok: false,
          message: 'Abre sobres de Balatro en el juego base para descubrir Comodines primero.',
        };
      }
      if (run.jokers.length >= getJokerSlotLimit(run.jokers, run.vouchers, run.deckId)) {
        return {
          run: prevRun,
          ok: false,
          message: `Máximo ${getJokerSlotLimit(run.jokers, run.vouchers, run.deckId)} Comodines equipados.`,
        };
      }
      const picked = getEligibleJokerForPoolCreation(
        run,
        discoveredJokerIds,
        rng,
        'Legendary',
        unlockedFateUbwIds
      );
      if (!picked) {
        return { run: prevRun, ok: false, message: 'No hay Comodines descubiertos disponibles.' };
      }
      const edition = rollNaturalJokerEdition(
        rng,
        false,
        getEditionRateMultiplier(run),
        run.deckId === 'lenticular'
      );
      run.jokers.push(createActiveJoker(run, picked.id, rng, edition));
      notifyManhattanCafeConsumableUsed(run);
      run.statusBanner = `The Soul invocó al Legendario ${picked.name}`;
      return { run, ok: true, message: run.statusBanner };
    }
    case 'black-hole': {
      for (const name of POKER_HAND_ORDER) {
        run.handLevels[name].level += 1;
      }
      notifyManhattanCafeConsumableUsed(run);
      run.statusBanner = 'Black Hole: ¡Todas las manos suben +1 nivel!';
      return { run, ok: true, message: run.statusBanner };
    }
  }

  notifyManhattanCafeConsumableUsed(run);
  run.statusBanner = `Carta Espectral ${spec.name} aplicada`;
  return { run, ok: true, message: run.statusBanner };
}

export function applySpectralEffect(
  prevRun: DaglatroRunState,
  spectralId: SpectralId,
  selectedHandCardIds: readonly string[],
  rng: RngFn = Math.random,
  discoveredJokerIds: readonly string[] = [],
  unlockedFateUbwIds: readonly string[] = []
): { run: DaglatroRunState; ok: boolean; message: string } {
  return applySpectralEffectDetailed(
    prevRun,
    spectralId,
    selectedHandCardIds,
    rng,
    discoveredJokerIds,
    undefined,
    unlockedFateUbwIds
  );
}

function buildConsumableVisualEffect(
  kind: 'tarot' | 'spectral' | 'planet',
  id: string,
  beforeRun: DaglatroRunState,
  afterRun: DaglatroRunState,
  selectedCardIds: readonly string[],
  isBoosterContext: boolean,
  wheelResult?: WheelFortuneResult
): ConsumableVisualEffect {
  const beforeCards = isBoosterContext ? beforeRun.openedBooster?.packHand ?? [] : beforeRun.hand;
  const afterCards = isBoosterContext ? afterRun.openedBooster?.packHand ?? afterRun.hand : afterRun.hand;
  const afterDeckMap = new Map(afterRun.deck.map((c) => [c.id, c]));
  const beforeCardMap = new Map(beforeCards.map((c) => [c.id, c]));

  const destroyedCards: PlayingCard[] = [];
  for (const bCard of beforeCards) {
    if (!afterDeckMap.has(bCard.id)) {
      destroyedCards.push({ ...bCard });
    }
  }

  const suitChangedCardIds: string[] = [];
  const rankChangedCardIds: string[] = [];
  const enhancedCardIds: string[] = [];
  const sealedCardIds: string[] = [];
  const editionedCardIds: string[] = [];
  const addedCardIds: string[] = [];

  for (const aCard of afterCards) {
    const bCard = beforeCardMap.get(aCard.id);
    if (!bCard) {
      addedCardIds.push(aCard.id);
      continue;
    }
    if (aCard.suit !== bCard.suit) suitChangedCardIds.push(aCard.id);
    if (aCard.rank !== bCard.rank) rankChangedCardIds.push(aCard.id);
    if (getCardEnhancement(aCard) !== getCardEnhancement(bCard)) enhancedCardIds.push(aCard.id);
    if (getCardSeal(aCard) !== getCardSeal(bCard)) sealedCardIds.push(aCard.id);
    if (getPlayingCardEdition(aCard) !== getPlayingCardEdition(bCard)) editionedCardIds.push(aCard.id);
  }

  // Ensure suit-changing tarots (Star/Moon/Sun/World) & Sigil flip all targeted cards even if already same suit
  if (
    kind === 'tarot' &&
    (id === 'the-star' || id === 'the-moon' || id === 'the-sun' || id === 'the-world')
  ) {
    for (const sid of selectedCardIds) {
      if (!suitChangedCardIds.includes(sid) && afterDeckMap.has(sid)) {
        suitChangedCardIds.push(sid);
      }
    }
  } else if (kind === 'spectral' && id === 'sigil') {
    for (const c of afterCards) {
      if (!suitChangedCardIds.includes(c.id)) suitChangedCardIds.push(c.id);
    }
  }

  const beforeJokerMap = new Map(beforeRun.jokers.map((j) => [j.instanceId, j]));
  const afterJokerIdsSet = new Set(afterRun.jokers.map((j) => j.instanceId));
  const targetJokerIds: string[] = [];
  const removedJokerIds: string[] = [];

  for (const j of afterRun.jokers) {
    const prevJ = beforeJokerMap.get(j.instanceId);
    if (!prevJ || getJokerEdition(j) !== getJokerEdition(prevJ)) {
      targetJokerIds.push(j.instanceId);
    }
  }
  for (const pj of beforeRun.jokers) {
    if (!afterJokerIdsSet.has(pj.instanceId)) {
      removedJokerIds.push(pj.instanceId);
    }
  }

  const beforeConCount = isBoosterContext
    ? beforeRun.consumables.length
    : Math.max(0, beforeRun.consumables.length - 1);
  const addedConsumableCount = Math.max(0, afterRun.consumables.length - beforeConCount);

  let copiedFromCardId: string | undefined;
  let copiedToCardId: string | undefined;
  if (kind === 'tarot' && id === 'death' && selectedCardIds.length === 2) {
    copiedToCardId = selectedCardIds[0];
    copiedFromCardId = selectedCardIds[1];
  }

  let handLevelUp: PokerHandName | 'ALL' | undefined;
  if (kind === 'planet') {
    handLevelUp = PLANET_MAP[id as PlanetId]?.handName;
  } else if (kind === 'spectral' && id === 'black-hole') {
    handLevelUp = 'ALL';
  }

  return {
    kind,
    id,
    moneyDelta: afterRun.money - beforeRun.money,
    destroyedCards,
    suitChangedCardIds,
    rankChangedCardIds,
    enhancedCardIds,
    sealedCardIds,
    editionedCardIds,
    copiedFromCardId,
    copiedToCardId,
    addedCardIds,
    targetJokerIds,
    removedJokerIds,
    addedConsumableCount,
    handLevelUp,
    wheelHit: wheelResult?.hit,
  };
}

export function useConsumableFromSlot(
  prevRun: DaglatroRunState,
  instanceId: string,
  selectedHandCardIds: readonly string[],
  rng: RngFn = Math.random,
  discoveredJokerIds: readonly string[] = [],
  unlockedFateUbwIds: readonly string[] = []
): {
  run: DaglatroRunState;
  ok: boolean;
  message: string;
  wheelResult?: WheelFortuneResult;
  effect?: ConsumableVisualEffect;
} {
  const idx = prevRun.consumables.findIndex((c) => c.instanceId === instanceId);
  if (idx === -1) return { run: prevRun, ok: false, message: 'Consumible no encontrado.' };
  const item = prevRun.consumables[idx];

  const isBoosterContext = prevRun.phase === 'booster_open';

  if (item.kind === 'tarot') {
    const spec = TAROT_MAP[item.tarotId];
    if (selectedHandCardIds.length < spec.minSelect || selectedHandCardIds.length > spec.maxSelect) {
      return {
        run: prevRun,
        ok: false,
        message: `${spec.name} requiere seleccionar ${spec.minSelect === spec.maxSelect ? spec.minSelect : `${spec.minSelect}–${spec.maxSelect}`} carta(s) en tu mano.`,
      };
    }
    if (
      item.tarotId === 'the-wheel-of-fortune' &&
      !prevRun.jokers.some((j) => getJokerEdition(j) === 'base')
    ) {
      return {
        run: prevRun,
        ok: false,
        message: 'Necesitas al menos 1 Comodín equipado sin edición para usar The Wheel of Fortune.',
      };
    }
    if (item.tarotId === 'judgement') {
      if (prevRun.jokers.length >= getJokerSlotLimit(prevRun.jokers, prevRun.vouchers, prevRun.deckId)) {
        return {
          run: prevRun,
          ok: false,
          message: `Máximo ${getJokerSlotLimit(prevRun.jokers, prevRun.vouchers, prevRun.deckId)} Comodines equipados.`,
        };
      }
      if (discoveredJokerIds.length === 0) {
        return {
          run: prevRun,
          ok: false,
          message: 'Abre sobres de Balatro en el juego base para descubrir Comodines primero.',
        };
      }
    }
    if (item.tarotId === 'the-fool' && !prevRun.lastConsumableUsed) {
      return {
        run: prevRun,
        ok: false,
        message: 'Aún no has usado ningún Tarot o Planeta en esta partida.',
      };
    }
    const run: DaglatroRunState = structuredClone(prevRun);
    run.consumables.splice(idx, 1);
    const packHandOverride = isBoosterContext ? run.openedBooster?.packHand : undefined;
    const applied = applyTarotEffectDetailed(
      run,
      item.tarotId,
      selectedHandCardIds,
      rng,
      discoveredJokerIds,
      packHandOverride
    );
    if (!applied.ok) {
      return {
        run: prevRun,
        ok: false,
        message: applied.message || 'No se pudo usar este Tarot ahora.',
      };
    }
    const effect = buildConsumableVisualEffect(
      'tarot',
      item.tarotId,
      prevRun,
      applied.run,
      selectedHandCardIds,
      isBoosterContext,
      applied.wheelResult
    );
    return {
      run: applied.run,
      ok: true,
      message: applied.run.statusBanner,
      wheelResult: applied.wheelResult,
      effect,
    };
  }

  if (item.kind === 'spectral') {
    const spec = SPECTRAL_MAP[item.spectralId];
    if (selectedHandCardIds.length < spec.minSelect || selectedHandCardIds.length > spec.maxSelect) {
      return {
        run: prevRun,
        ok: false,
        message: `${spec.name} requiere seleccionar ${spec.minSelect} carta(s) en tu mano.`,
      };
    }
    const run: DaglatroRunState = structuredClone(prevRun);
    run.consumables.splice(idx, 1);
    const packHandOverride = isBoosterContext ? run.openedBooster?.packHand : undefined;
    const applied = applySpectralEffectDetailed(
      run,
      item.spectralId,
      selectedHandCardIds,
      rng,
      discoveredJokerIds,
      packHandOverride,
      unlockedFateUbwIds
    );
    if (!applied.ok) return { run: prevRun, ok: false, message: applied.message };
    const effect = buildConsumableVisualEffect(
      'spectral',
      item.spectralId,
      prevRun,
      applied.run,
      selectedHandCardIds,
      isBoosterContext
    );
    return {
      run: applied.run,
      ok: true,
      message: applied.message,
      effect,
    };
  }

  const run: DaglatroRunState = structuredClone(prevRun);
  run.consumables.splice(idx, 1);
  const nextRun = applyPlanetEffect(run, item.planetId);
  const effect = buildConsumableVisualEffect(
    'planet',
    item.planetId,
    prevRun,
    nextRun,
    [],
    isBoosterContext
  );
  return {
    run: nextRun,
    ok: true,
    message: `${PLANET_MAP[item.planetId].name} usado`,
    effect,
  };
}

export function sellJoker(
  prevRun: DaglatroRunState,
  instanceId: string,
  rng: RngFn = Math.random,
  eligibleJokerIds: readonly string[] = []
): { run: DaglatroRunState; ok: boolean; message: string } {
  const idx = prevRun.jokers.findIndex((j) => j.instanceId === instanceId);
  if (idx === -1) return { run: prevRun, ok: false, message: 'Comodín no encontrado.' };
  if (prevRun.jokers[idx].eternal) {
    return { run: prevRun, ok: false, message: 'No puedes vender un Comodín Eternal.' };
  }

  const run: DaglatroRunState = structuredClone(prevRun);
  const sold = run.jokers[idx];
  const value = getJokerEffectiveSellValue(sold);
  run.jokers.splice(idx, 1);
  run.money += value;

  // Verdant Leaf clears when ANY Joker is sold
  if (getActiveBossSpec(run)?.id === 'verdant-leaf') {
    run.verdantLeafSatisfied = true;
  }

  // Campfire scaling (+X0.25 per card sold)
  for (const j of run.jokers) {
    if (j.jokerId === 'bal-105-campfire') {
      j.xMult = Number((j.xMult + 0.25).toFixed(2));
    }
  }

  // Luchador: sell to disable active Boss Blind
  if (sold.jokerId === 'bal-077-luchador' && run.blindType === 'boss') {
    run.bossDisabled = true;
    run.verdantLeafSatisfied = true;
    for (const j of run.jokers) j.disabledForHand = false;
    run.forcedCardId = null;
  }

  // Diet Cola: create 1 free Double Tag
  if (sold.jokerId === 'bal-094-diet-cola') {
    run.pendingTags.push({ uid: nextRunUid(run, 'tag'), tagId: 'double' });
  }

  // Acheron (HSR): on sell, retires (+$8 & creates The Hermit Tarot if space allows)
  if (sold.jokerId === 'hsr-acheron') {
    run.money += 8;
    if (canFitConsumable(run)) {
      run.consumables.push(createConsumable(run, 'tarot', 'the-hermit'));
    }
  }

  // The Herta (HSR): on sell, permanently +1 level to all poker hands and destroys itself
  if (sold.jokerId === 'hsr-the-herta') {
    for (const hName of POKER_HAND_ORDER) {
      run.handLevels[hName].level += 1;
    }
    run.destroyedJokersCount += 1;
  }

  // Sparkle (HSR): replace other Jokers with random equal-or-lower rarity (30% Foil/Holo/Poly) & randomize cards in hand (25% enh/edition)
  if (sold.jokerId === 'hsr-sparkle') {
    const rarityRank: Record<JokerSpec['rarity'], number> = {
      Common: 1,
      Uncommon: 2,
      Rare: 3,
      Legendary: 4,
    };
    const poolSource = (eligibleJokerIds.length > 0 ? eligibleJokerIds : ALL_JOKER_SPECS.map((s) => s.id))
      .map((id) => getAnyJokerSpec(id))
      .filter((s): s is JokerSpec => Boolean(s && s.id !== 'hsr-sparkle' && s.rarity !== 'Legendary'));
    const fallbackPool = ALL_JOKER_SPECS.filter((s) => s.id !== 'hsr-sparkle' && s.rarity !== 'Legendary');
    const usablePool = poolSource.length > 0 ? poolSource : fallbackPool;

    run.jokers = run.jokers.map((other) => {
      const origRarity = getAnyJokerSpec(other.jokerId)?.rarity ?? 'Common';
      const maxRank = rarityRank[origRarity];
      let cands = usablePool.filter((s) => rarityRank[s.rarity] <= maxRank && s.id !== other.jokerId);
      if (cands.length === 0) cands = usablePool.filter((s) => rarityRank[s.rarity] <= maxRank);
      if (cands.length === 0) cands = usablePool;
      const picked = pickRandom(cands, rng);
      const ed: CardEdition =
        rng() < 0.3 ? pickRandom(['foil', 'holographic', 'polychrome'] as const, rng) : 'base';
      return createActiveJoker(run, picked.id, rng, ed);
    });

    const targetHandCards =
      run.hand.length > 0
        ? run.hand
        : shuffleArray(run.deck, rng).slice(0, Math.min(run.deck.length, getEffectiveHandSize(run)));
    for (const c of targetHandCards) {
      c.rank = pickRandom(RANKS, rng);
      c.suit = pickRandom(SUITS, rng);
      if (rng() < 0.25) {
        if (rng() < 0.5) {
          c.enhancement = pickRandom(NON_NONE_ENHANCEMENTS, rng);
        } else {
          c.edition = pickRandom(['foil', 'holographic', 'polychrome'] as const, rng);
        }
      }
      const deckMatch = run.deck.find((d) => d.id === c.id);
      if (deckMatch && deckMatch !== c) {
        deckMatch.rank = c.rank;
        deckMatch.suit = c.suit;
        if (c.enhancement !== undefined) deckMatch.enhancement = c.enhancement;
        if (c.edition !== undefined) deckMatch.edition = c.edition;
      }
    }
  }

  // Invisible Joker: after 2 rounds, duplicate random remaining Joker (stripping Negative)
  if (sold.jokerId === 'bal-137-invisible-joker' && sold.counter >= 2 && run.jokers.length > 0) {
    const template = pickRandom(run.jokers, rng);
    if (run.jokers.length < getJokerSlotLimit(run.jokers, run.vouchers, run.deckId)) {
      const cloned: ActiveJoker = {
        ...structuredClone(template),
        instanceId: nextRunUid(run, 'jk'),
        edition:
          template.edition === 'negative' || template.edition === 'lenticular'
            ? 'base'
            : template.edition ?? 'base',
      };
      run.jokers.push(cloned);
    }
  }

  if (run.pendingFireflyEPick && getFireflyECandidateJokers(run).length < 2) {
    run.pendingFireflyEPick = false;
  }

  const name = getAnyJokerSpec(sold.jokerId)?.name ?? 'Comodín';
  run.statusBanner =
    sold.jokerId === 'hsr-acheron'
      ? `Acheron se retiró (+$${value + 8} · The Hermit)`
      : sold.jokerId === 'hsr-sparkle'
      ? `¡Sparkle transformó tus Comodines y tu mano! (+$${value})`
      : sold.jokerId === 'hsr-the-herta'
      ? `¡The Herta subió todas las manos +1 nivel! (+$${value})`
      : `Vendido ${name} (+$${value})`;
  return { run, ok: true, message: run.statusBanner };
}

export function sellConsumable(prevRun: DaglatroRunState, instanceId: string): DaglatroRunState {
  const idx = prevRun.consumables.findIndex((c) => c.instanceId === instanceId);
  if (idx === -1) return prevRun;
  const run: DaglatroRunState = structuredClone(prevRun);
  const c = run.consumables[idx];
  const baseSell =
    c.kind === 'planet'
      ? PLANET_MAP[c.planetId].sellValue
      : c.kind === 'spectral'
      ? SPECTRAL_MAP[c.spectralId].sellValue
      : TAROT_MAP[c.tarotId].sellValue;
  const val = Math.max(1, baseSell + c.sellBonus);
  run.consumables.splice(idx, 1);
  run.money += val;
  for (const j of run.jokers) {
    if (j.jokerId === 'bal-105-campfire') {
      j.xMult = Number((j.xMult + 0.25).toFixed(2));
    }
  }
  run.statusBanner = `Consumible vendido (+$${val})`;
  return run;
}

export function leaveShopAndStartNextBlind(
  prevRun: DaglatroRunState,
  rng: RngFn = Math.random
): DaglatroRunState {
  if (prevRun.phase !== 'shop') return prevRun;
  if (prevRun.pendingFireflyEPick) return prevRun;
  const run: DaglatroRunState = structuredClone(prevRun);
  run.extraVoucherIds = [];

  // Perkeo: create negative copy of 1 random owned consumable at end of shop
  for (let i = 0; i < run.jokers.length; i++) {
    if (getEffectiveJokerSpecId(run.jokers, i) === 'bal-150-perkeo' && run.consumables.length > 0) {
      const sample = pickRandom(run.consumables, rng);
      if (sample.kind === 'planet') {
        run.consumables.push(createConsumable(run, 'planet', sample.planetId, true));
      } else if (sample.kind === 'spectral') {
        run.consumables.push(createConsumable(run, 'spectral', sample.spectralId, true));
      } else {
        run.consumables.push(createConsumable(run, 'tarot', sample.tarotId, true));
      }
    }
  }

  // Advance Blind / Ante to Blind Select
  if (run.blindType === 'small') {
    run.blindType = 'big';
  } else if (run.blindType === 'big') {
    run.blindType = 'boss';
  } else {
    run.ante += 1;
    run.blindType = 'small';
    run.playedCardIdsThisAnte = [];
    run.bossRerollsUsedThisAnte = 0;
    run.anteTags = rollAnteTagsForAnte(run.ante, rng);
    run.activeVoucherId = rollNextAnteVoucher(run, rng);
    ensureBossAssignedForAnte(run, run.ante, rng);
  }

  run.phase = 'blind_select';
  run.targetScore = getBlindPreview(run).targetScore;
  run.statusBanner = `Ante ${run.ante} · Elige Blind`;
  return run;
}

export function getJokerLiveBadge(joker: ActiveJoker, run: DaglatroRunState): string | null {
  const ruleId = resolveWarframeRuleId(joker.jokerId);
  switch (ruleId) {
    case 'bal-017-joker-stencil': {
      const empty = Math.max(0, getJokerSlotLimit(run.jokers, run.vouchers, run.deckId) - run.jokers.length);
      const stencils = run.jokers.filter((x) => x.jokerId === 'bal-017-joker-stencil').length;
      return `X${Math.max(1, empty + stencils)}`;
    }
    case 'bal-021-ceremonial-dagger':
    case 'bal-044-ride-the-bus':
    case 'bal-058-green-joker':
    case 'bal-063-red-card':
    case 'bal-096-flash-card':
    case 'bal-097-popcorn':
    case 'bal-098-spare-trousers':
      return `+${joker.bonusMult} Mult`;
    case 'bal-022-banner':
      return `+${run.discardsLeft * 30} Chips`;
    case 'bal-025-loyalty-card':
      return joker.counter <= 0 ? '¡ACTIVO X4!' : `${joker.counter} manos`;
    case 'bal-034-abstract-joker':
      return `+${run.jokers.length * 3} Mult`;
    case 'bal-046-egg':
      return `Venta $${getJokerEffectiveSellValue(joker)}`;
    case 'bal-049-runner':
    case 'bal-050-ice-cream':
    case 'bal-065-square-joker':
    case 'bal-103-castle':
    case 'bal-124-wee-joker':
      return joker.jokerId === 'bal-103-castle'
        ? `+${joker.bonusChips}C (${getSuitSymbol(joker.targetSuit)})`
        : `+${joker.bonusChips} Chips`;
    case 'bal-053-blue-joker':
      return `+${run.drawPile.length * 2} Chips`;
    case 'bal-055-constellation':
    case 'bal-064-madness':
    case 'bal-068-vampire':
    case 'bal-070-hologram':
    case 'bal-075-obelisk':
    case 'bal-091-lucky-cat':
    case 'bal-100-ramen':
    case 'bal-105-campfire':
    case 'bal-130-hit-the-road':
    case 'bal-146-canio':
      return `X${joker.xMult} Mult`;
    case 'bal-060-to-do-list':
      return joker.targetHand;
    case 'bal-073-cloud-9':
      return `+$${run.deck.filter((c) => getCardEnhancement(c) !== 'stone' && c.rank === 9).length}/ronda`;
    case 'bal-074-rocket':
      return `+$${joker.counter}/ronda`;
    case 'bal-080-turtle-bean':
      return `+${joker.counter} mano`;
    case 'bal-081-erosion':
      return `+${Math.max(0, 52 - run.deck.length) * 4} Mult`;
    case 'bal-083-mail-in-rebate':
      return `Descartar ${formatRankLabel(joker.targetRank)}`;
    case 'bal-086-fortune-teller':
      return `+${run.tarotsUsedCount} Mult`;
    case 'bal-089-stone-joker':
      return `+${run.deck.filter((c) => getCardEnhancement(c) === 'stone').length * 25} Chips`;
    case 'bal-093-bull':
      return `+${Math.max(0, run.money) * 2} Chips`;
    case 'bal-099-ancient-joker':
      return `${getSuitSymbol(joker.targetSuit)} X1.5`;
    case 'bal-102-seltzer':
      return `${joker.handsLeft ?? 0} manos`;
    case 'bal-032-steel-joker':
      return `X${Number((1 + run.deck.filter((c) => getCardEnhancement(c) === 'steel').length * 0.2).toFixed(2))} Mult`;
    case 'bal-110-swashbuckler': {
      const sum = run.jokers.reduce(
        (acc, o) => (o.instanceId === joker.instanceId ? acc : acc + getJokerEffectiveSellValue(o)),
        0
      );
      return `+${sum} Mult`;
    }
    case 'bal-114-throwback':
      return `X${Number((1 + run.blindsSkippedCount * 0.25).toFixed(2))} Mult`;
    case 'bal-120-glass-joker':
      return `X${Number((1 + run.glassDestroyedCount * 0.75).toFixed(2))} Mult`;
    case 'bal-127-the-idol':
      return `${formatRankLabel(joker.targetRank)}${getSuitSymbol(joker.targetSuit)} X2`;
    case 'bal-137-invisible-joker':
      return `${Math.min(2, joker.counter)}/2 rondas`;
    case 'bal-139-satellite':
      return `+$${run.uniquePlanetsUsed.length}/ronda`;
    case 'bal-145-bootstraps':
      return `+${Math.floor(Math.max(0, run.money) / 5) * 2} Mult`;
    case 'bal-148-yorick':
      return `X${joker.xMult} (${joker.counter} desc.)`;
    // ---- Umamusume Live Badges ----
    case 'uma-tokai-teio':
    case 'uma-agnes-tachyon':
    case 'uma-duramente':
    case 'uma-eishin-flash':
      return `X${joker.xMult} Mult`;
    case 'uma-kitasan-black':
      return `X${Number((1 + run.bossesDefeatedCount * 0.15).toFixed(2))} Mult`;
    case 'uma-oguri-cap':
      return `+${run.cardsDestroyedCount * 15} Chips`;
    case 'uma-super-creek': {
      const cnt = run.deck.filter((c) => {
        const enh = getCardEnhancement(c);
        return enh === 'steel' || enh === 'gold';
      }).length;
      return `+${cnt * 15}C / +${cnt * 3}M`;
    }
    case 'uma-manhattan-cafe':
      return `+${joker.bonusMult} Mult`;
    case 'uma-orfevre': {
      const extra = Math.min(1, Math.floor(Math.max(0, run.money) / 10) * 0.2);
      return `X${Number((1 + extra).toFixed(2))} Mult`;
    }
    case 'uma-twin-turbo': {
      const nextHand = run.phase === 'playing' ? run.handsPlayedThisRound : 0;
      return `+${Math.max(15, 90 - nextHand * 25)} Chips`;
    }
    case 'uma-seiun-sky':
      return joker.midasTriggeredThisRound ? '+$4/ronda' : '+$2/ronda';
    case 'uma-eishin-flash-zirkus': {
      const hasDuo = run.jokers.some(
        (other) => !other.disabledForHand && other.jokerId === 'uma-eishin-flash'
      );
      return hasDuo || (run.phase === 'playing' && run.handsPlayedThisRound === 0)
        ? 'X2.25 DÚO/1.ª'
        : 'X1.85 Mult';
    }
    // ---- Warframe Live Badges ----
    case 'wf-excalibur-umbra':
      return `X${joker.xMult} Mult`;
    case 'wf-ember':
      return `+${6 + joker.bonusMult} Mult`;
    case 'wf-mesa':
      return joker.xMult > 1 ? `X1.25/palo (+X${Number((joker.xMult - 1).toFixed(2))})` : 'X1.25/palo';
    case 'wf-saryn':
      return `${joker.counter} Esp. (+${joker.counter}M)`;
    case 'wf-valkyr':
      return `X${Number((1.75 + Math.max(0, joker.xMult - 1)).toFixed(2))} Hist.`;
    case 'wf-octavia':
      return ['1/4 +70C', '2/4 +14M', '3/4 X1.65', '4/4 +$5/Nv'][((joker.counter % 4) + 4) % 4];
    case 'wf-chroma':
      return ['Fuego +18M', 'Hielo +130C', 'Eléc. +$5', 'Toxina X2'][((joker.counter % 4) + 4) % 4];
    case 'wf-uriel': {
      const ablazeCount = run.deck.filter((c) => getPlayingCardEdition(c) === 'ablaze').length;
      return `X${Number((1.75 + ablazeCount * 0.2).toFixed(2))} Mult`;
    }
    case 'wf-jade':
      return `+${run.consumables.length * 25}C / +${run.consumables.length * 6}M`;
    case 'wf-stalker': {
      const base = run.blindType === 'boss' ? 2.5 : 1.5;
      return `X${Number((base + Math.max(0, joker.xMult - 1)).toFixed(2))} Mult`;
    }
    case 'wf-jade-stalker': {
      const hasDuo = run.jokers.some(
        (other) =>
          !other.disabledForHand &&
          (resolveWarframeRuleId(other.jokerId) === 'wf-jade' ||
            resolveWarframeRuleId(other.jokerId) === 'wf-stalker')
      );
      return hasDuo ? 'X3 DÚO' : 'X1.75 Mult';
    }
    // ---- Fate: Unlimited Blade Works Live Badges ----
    case 'ubw-shirou': {
      const forjadaDeck = run.deck.filter((c) => getPlayingCardEdition(c) === 'forjada').length;
      return `${forjadaDeck} Forjada`;
    }
    case 'ubw-rin':
      return `$${joker.counter} Joya (+${joker.counter * 3}M)`;
    case 'ubw-saber':
      return `X${Number(Math.min(3.5, Math.max(1.4, joker.xMult)).toFixed(2))} Mult`;
    case 'ubw-archer':
      return joker.bonusChips > 0 ? `+${joker.bonusChips}C` : 'Par/Par X1.8';
    case 'ubw-lancer':
      return joker.midasTriggeredThisRound ? 'Usada' : 'Lista X2';
    case 'ubw-caster':
      return '4 desc. → Mando';
    case 'ubw-rider': {
      const stoneDeck = run.deck.filter((c) => getCardEnhancement(c) === 'stone').length;
      return `${stoneDeck} Stone · X1.2`;
    }
    case 'ubw-gilgamesh': {
      const over = Math.max(0, run.money - 10);
      return `X${Number(Math.min(4, Math.max(1.2, 1.2 + over * 0.05)).toFixed(2))} Mult`;
    }
    case 'ubw-assassin':
      return '3 cartas · +12C ×3';
    case 'ubw-ubw': {
      const enhancedCount = run.deck.filter(
        (c) => getPlayingCardEdition(c) !== 'base' || getCardEnhancement(c) !== 'none'
      ).length;
      return `X${Number(Math.min(10, 2 + enhancedCount * 0.12).toFixed(2))} Mult`;
    }
    // ---- Honkai: Star Rail Live Badges ----
    case 'hsr-robin':
      return `+${joker.bonusMult} Mult (${Math.min(5, joker.counter)}/5)`;
    case 'hsr-aventurine': {
      const avGain = Math.min(20, Math.floor(Math.max(0, run.money) / 10) * 5);
      return `+$${avGain}/ronda`;
    }
    case 'hsr-firefly-sam':
      return `X${Number((1 + (run.destroyedJokersCount ?? 0) * 0.5).toFixed(2))} Mult`;
    case 'hsr-acheron':
      return `${Math.max(0, joker.roundsLeft ?? 1)} ronda`;
    case 'prod-hsr-firefly':
      return `+${joker.bonusChips}C / +${joker.bonusMult}M / X${joker.xMult}`;
    case 'hsr-aven-sunday-gala':
    case 'hsr-aven-robin-gala': {
      const galaSyn =
        hasRuleJoker(run.jokers, 'hsr-aven-robin-gala') &&
        hasRuleJoker(run.jokers, 'hsr-aven-sunday-gala');
      return galaSyn ? '+25C (2-10) DÚO' : joker.jokerId === 'hsr-aven-sunday-gala' ? '+15C (2-5)' : '+15C (6-10)';
    }
    case 'hsr-aven-sunday-angel':
    case 'hsr-aven-robin-angel': {
      const angelSyn =
        hasRuleJoker(run.jokers, 'hsr-aven-robin-angel') &&
        hasRuleJoker(run.jokers, 'hsr-aven-sunday-angel');
      return angelSyn ? '+7M (A/Fig) DÚO' : joker.jokerId === 'hsr-aven-sunday-angel' ? '+4M (Fig.)' : '+4M (Ases)';
    }
    case 'hsr-phainon': {
      const cnt = run.jokers.filter((x) => x.jokerId === 'hsr-phainon').length;
      return `+${joker.bonusChips}C/+${joker.bonusMult}M (${cnt}/3)`;
    }
    case 'prod-22-de-marzo': {
      const parts: string[] = [];
      if (joker.bonusMult > 0) parts.push(`+${joker.bonusMult}M`);
      if (run.deck.length === 22) parts.push('X22 Mazo!');
      return parts.length > 0 ? parts.join(' · ') : 'Lenticular 22';
    }
    default:
      return null;
  }
}

const VALID_BLIND_TYPES = new Set<BlindType>(['small', 'big', 'boss']);
const VALID_DAGLATRO_PHASES = new Set<DaglatroPhase>([
  'blind_select',
  'playing',
  'cash_out',
  'shop',
  'booster_open',
  'victory',
  'game_over',
]);
const VALID_JOKER_EDITIONS = new Set<CardEdition>(['base', 'foil', 'holographic', 'polychrome', 'negative', 'ablaze', 'lenticular', 'forjada']);
const VALID_CARD_EDITIONS = new Set<PlayingCardEdition>(['base', 'foil', 'holographic', 'polychrome', 'ablaze', 'lenticular', 'forjada']);
const VALID_CARD_ENHANCEMENTS = new Set<CardEnhancement>([
  'none',
  'bonus',
  'mult',
  'wild',
  'glass',
  'steel',
  'stone',
  'gold',
  'lucky',
]);
const VALID_CARD_SEALS = new Set<CardSeal>(['none', 'red', 'blue', 'gold', 'purple', 'command']);
const VALID_SUITS = new Set<Suit>(SUITS);
const VALID_POKER_HANDS = new Set<PokerHandName>(POKER_HAND_ORDER);

function safeFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function sanitizePlayingCardRecord(raw: unknown, fallbackIndex: number): PlayingCard | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<PlayingCard>;
  const id = typeof r.id === 'string' && r.id.length > 0 ? r.id : `c_rec_${fallbackIndex}`;
  const suit: Suit = typeof r.suit === 'string' && VALID_SUITS.has(r.suit as Suit) ? (r.suit as Suit) : 'Spades';
  const rawRank = safeFiniteNumber(r.rank, 2);
  const rank = Math.min(14, Math.max(2, Math.round(rawRank))) as Rank;
  const extraChips = safeFiniteNumber(r.extraChips, 0);
  const out: PlayingCard = { id, suit, rank, extraChips };

  if (r.edition !== undefined) {
    out.edition = VALID_CARD_EDITIONS.has(r.edition) ? r.edition : 'base';
  }
  if (r.enhancement !== undefined) {
    out.enhancement = VALID_CARD_ENHANCEMENTS.has(r.enhancement) ? r.enhancement : 'none';
  }
  if (r.seal !== undefined) {
    out.seal = VALID_CARD_SEALS.has(r.seal) ? r.seal : 'none';
  }
  if (r.faceDown !== undefined) {
    out.faceDown = Boolean(r.faceDown);
  }
  return out;
}

function sanitizePlayingCardPile(raw: unknown): PlayingCard[] {
  if (!Array.isArray(raw)) return [];
  const out: PlayingCard[] = [];
  for (let i = 0; i < raw.length; i++) {
    const c = sanitizePlayingCardRecord(raw[i], i + 1);
    if (c) out.push(c);
  }
  return out;
}

export function sanitizeDaglatroRun(raw: unknown): DaglatroRunState | null {
  if (!raw || typeof raw !== 'object') return null;
  const saved = raw as Partial<DaglatroRunState>;
  if (typeof saved.runId !== 'string' || !saved.runId || !Array.isArray(saved.hand)) {
    return null;
  }

  const mode: DaglatroMode = saved.mode === 'folio' ? 'folio' : 'normal';
  const deckId: DaglatroDeckId =
    typeof saved.deckId === 'string' && saved.deckId in DAGLATRO_DECK_MAP
      ? (saved.deckId as DaglatroDeckId)
      : 'standard';
  const stakeId: StakeId =
    typeof saved.stakeId === 'string' && saved.stakeId in STAKE_MAP
      ? (saved.stakeId as StakeId)
      : 'white';
  const base = createNewRun(() => 0.5, mode, deckId, stakeId);

  const anteBosses: Record<number, BossBlindId> = { ...base.anteBosses };
  if (saved.anteBosses && typeof saved.anteBosses === 'object') {
    for (const [k, v] of Object.entries(saved.anteBosses)) {
      const anteNum = Number(k);
      if (!Number.isFinite(anteNum)) continue;
      if (typeof v === 'string' && v in BOSS_BLIND_MAP) {
        anteBosses[anteNum] = v as BossBlindId;
      }
    }
  }

  const handLevels = createInitialHandLevels();
  if (saved.handLevels && typeof saved.handLevels === 'object') {
    for (const hName of POKER_HAND_ORDER) {
      const entry = (saved.handLevels as Record<string, Partial<HandLevelState> | undefined>)[hName];
      if (entry && typeof entry === 'object') {
        handLevels[hName] = {
          level: Math.max(1, Math.floor(safeFiniteNumber(entry.level, 1))),
          timesPlayed: Math.max(0, Math.floor(safeFiniteNumber(entry.timesPlayed, 0))),
        };
      }
    }
  }

  const deck = sanitizePlayingCardPile(saved.deck);
  const drawPile = sanitizePlayingCardPile(saved.drawPile);
  const hand = sanitizePlayingCardPile(saved.hand);
  const discardPile = sanitizePlayingCardPile(saved.discardPile);

  const jokers: ActiveJoker[] = [];
  if (Array.isArray(saved.jokers)) {
    for (let i = 0; i < saved.jokers.length; i++) {
      const rawJ = saved.jokers[i];
      if (!rawJ || typeof rawJ !== 'object') continue;
      if (typeof rawJ.jokerId !== 'string' || !getAnyJokerSpec(rawJ.jokerId)) continue;
      const joker: ActiveJoker = {
        instanceId: typeof rawJ.instanceId === 'string' && rawJ.instanceId ? rawJ.instanceId : `jk_rec_${i}`,
        jokerId: rawJ.jokerId,
        bonusChips: safeFiniteNumber(rawJ.bonusChips, 0),
        bonusMult: safeFiniteNumber(rawJ.bonusMult, 0),
        xMult: safeFiniteNumber(rawJ.xMult, 1),
        sellBonus: safeFiniteNumber(rawJ.sellBonus, 0),
        counter: safeFiniteNumber(rawJ.counter, 0),
        roundsLeft: rawJ.roundsLeft === null || rawJ.roundsLeft === undefined ? null : safeFiniteNumber(rawJ.roundsLeft, 0),
        handsLeft: rawJ.handsLeft === null || rawJ.handsLeft === undefined ? null : safeFiniteNumber(rawJ.handsLeft, 0),
        targetSuit: VALID_SUITS.has(rawJ.targetSuit) ? rawJ.targetSuit : 'Spades',
        targetRank: Math.min(14, Math.max(2, Math.round(safeFiniteNumber(rawJ.targetRank, 14)))) as Rank,
        targetHand: VALID_POKER_HANDS.has(rawJ.targetHand) ? rawJ.targetHand : 'High Card',
        disabledForHand: Boolean(rawJ.disabledForHand),
        faceDown: Boolean(rawJ.faceDown),
        midasTriggeredThisRound: Boolean(rawJ.midasTriggeredThisRound),
      };
      if (rawJ.edition !== undefined) {
        joker.edition = VALID_JOKER_EDITIONS.has(rawJ.edition) ? rawJ.edition : 'base';
      }
      if (rawJ.eternal) joker.eternal = true;
      if (typeof rawJ.perishableRoundsLeft === 'number' && Number.isFinite(rawJ.perishableRoundsLeft)) {
        joker.perishableRoundsLeft = Math.max(0, Math.floor(rawJ.perishableRoundsLeft));
        if (joker.perishableRoundsLeft === 0) joker.disabledForHand = true;
      }
      if (rawJ.rental) joker.rental = true;
      jokers.push(joker);
    }
  }

  const consumables: ConsumableInstance[] = [];
  if (Array.isArray(saved.consumables)) {
    for (let i = 0; i < saved.consumables.length; i++) {
      const rawC = saved.consumables[i];
      if (!rawC || typeof rawC !== 'object') continue;
      const instanceId = typeof rawC.instanceId === 'string' && rawC.instanceId ? rawC.instanceId : `con_rec_${i}`;
      const sellBonus = safeFiniteNumber(rawC.sellBonus, 0);
      if (rawC.kind === 'planet' && typeof rawC.planetId === 'string' && rawC.planetId in PLANET_MAP) {
        const item: ConsumableInstance = { instanceId, kind: 'planet', planetId: rawC.planetId, sellBonus };
        if (rawC.negativeCopy !== undefined) item.negativeCopy = Boolean(rawC.negativeCopy);
        consumables.push(item);
      } else if (rawC.kind === 'tarot' && typeof rawC.tarotId === 'string' && rawC.tarotId in TAROT_MAP) {
        const item: ConsumableInstance = { instanceId, kind: 'tarot', tarotId: rawC.tarotId, sellBonus };
        if (rawC.negativeCopy !== undefined) item.negativeCopy = Boolean(rawC.negativeCopy);
        consumables.push(item);
      } else if (rawC.kind === 'spectral' && typeof rawC.spectralId === 'string' && rawC.spectralId in SPECTRAL_MAP) {
        const item: ConsumableInstance = { instanceId, kind: 'spectral', spectralId: rawC.spectralId, sellBonus };
        if (rawC.negativeCopy !== undefined) item.negativeCopy = Boolean(rawC.negativeCopy);
        consumables.push(item);
      }
    }
  }

  const vouchers: VoucherId[] = Array.isArray(saved.vouchers)
    ? saved.vouchers.filter((v): v is VoucherId => typeof v === 'string' && v in VOUCHER_MAP)
    : [];
  const activeVoucherId: VoucherId | null =
    typeof saved.activeVoucherId === 'string' && saved.activeVoucherId in VOUCHER_MAP
      ? saved.activeVoucherId
      : null;

  const shopOffers: ShopOfferItem[] = [];
  if (Array.isArray(saved.shopOffers)) {
    for (let i = 0; i < saved.shopOffers.length; i++) {
      const o = saved.shopOffers[i];
      if (!o || typeof o !== 'object') continue;
      const offerId = typeof o.offerId === 'string' && o.offerId ? o.offerId : `off_rec_${i}`;
      const cost = Math.max(0, safeFiniteNumber(o.cost, 1));
      const sold = Boolean(o.sold);
      if (o.kind === 'joker' && typeof o.jokerId === 'string' && getAnyJokerSpec(o.jokerId)) {
        const item: ShopOfferItem = { offerId, kind: 'joker', jokerId: o.jokerId, cost, sold };
        if (o.edition !== undefined) {
          item.edition = VALID_JOKER_EDITIONS.has(o.edition) ? o.edition : 'base';
        }
        if (o.eternal) item.eternal = true;
        if (typeof o.perishableRoundsLeft === 'number' && Number.isFinite(o.perishableRoundsLeft)) {
          item.perishableRoundsLeft = Math.max(0, Math.floor(o.perishableRoundsLeft));
        }
        if (o.rental) item.rental = true;
        shopOffers.push(item);
      } else if (o.kind === 'planet' && typeof o.planetId === 'string' && o.planetId in PLANET_MAP) {
        shopOffers.push({ offerId, kind: 'planet', planetId: o.planetId, cost, sold });
      } else if (o.kind === 'tarot' && typeof o.tarotId === 'string' && o.tarotId in TAROT_MAP) {
        shopOffers.push({ offerId, kind: 'tarot', tarotId: o.tarotId, cost, sold });
      } else if (o.kind === 'spectral' && typeof o.spectralId === 'string' && o.spectralId in SPECTRAL_MAP) {
        shopOffers.push({ offerId, kind: 'spectral', spectralId: o.spectralId, cost, sold });
      } else if (o.kind === 'playing_card') {
        const card = sanitizePlayingCardRecord(o.card, i + 1);
        if (card) shopOffers.push({ offerId, kind: 'playing_card', card, cost, sold });
      }
    }
  }

  const shopPacks: ShopPackSlot[] = [];
  if (Array.isArray(saved.shopPacks)) {
    for (let i = 0; i < saved.shopPacks.length; i++) {
      const sp = saved.shopPacks[i];
      if (!sp || typeof sp !== 'object') continue;
      if (typeof sp.packId !== 'string' || !(sp.packId in BOOSTER_PACK_MAP)) continue;
      shopPacks.push({
        slotId: typeof sp.slotId === 'string' && sp.slotId ? sp.slotId : `sp_rec_${i}`,
        packId: sp.packId,
        cost: Math.max(0, safeFiniteNumber(sp.cost, 4)),
        opened: Boolean(sp.opened),
      });
    }
  }

  let openedBooster: OpenedBoosterState | null = null;
  if (saved.openedBooster && typeof saved.openedBooster === 'object') {
    const ob = saved.openedBooster;
    if (typeof ob.packId === 'string' && ob.packId in BOOSTER_PACK_MAP) {
      const options: BoosterOption[] = [];
      if (Array.isArray(ob.options)) {
        for (let i = 0; i < ob.options.length; i++) {
          const opt = ob.options[i];
          if (!opt || typeof opt !== 'object') continue;
          const optionId = typeof opt.optionId === 'string' && opt.optionId ? opt.optionId : `opt_rec_${i}`;
          if (opt.kind === 'joker' && typeof opt.jokerId === 'string' && getAnyJokerSpec(opt.jokerId)) {
            const nextOpt: BoosterOption = { optionId, kind: 'joker', jokerId: opt.jokerId };
            if (opt.edition !== undefined) {
              nextOpt.edition = VALID_JOKER_EDITIONS.has(opt.edition) ? opt.edition : 'base';
            }
            if (opt.eternal) nextOpt.eternal = true;
            if (typeof opt.perishableRoundsLeft === 'number' && Number.isFinite(opt.perishableRoundsLeft)) {
              nextOpt.perishableRoundsLeft = Math.max(0, Math.floor(opt.perishableRoundsLeft));
            }
            if (opt.rental) nextOpt.rental = true;
            options.push(nextOpt);
          } else if (opt.kind === 'planet' && typeof opt.planetId === 'string' && opt.planetId in PLANET_MAP) {
            options.push({ optionId, kind: 'planet', planetId: opt.planetId });
          } else if (opt.kind === 'tarot' && typeof opt.tarotId === 'string' && opt.tarotId in TAROT_MAP) {
            options.push({ optionId, kind: 'tarot', tarotId: opt.tarotId });
          } else if (opt.kind === 'spectral' && typeof opt.spectralId === 'string' && opt.spectralId in SPECTRAL_MAP) {
            options.push({ optionId, kind: 'spectral', spectralId: opt.spectralId });
          } else if (opt.kind === 'playing_card') {
            const card = sanitizePlayingCardRecord(opt.card, i + 1);
            if (card) options.push({ optionId, kind: 'playing_card', card });
          }
        }
      }
      if (options.length > 0) {
        openedBooster = {
          packId: ob.packId,
          picksRemaining: Math.max(1, Math.floor(safeFiniteNumber(ob.picksRemaining, 1))),
          options,
          ...(ob.packHand !== undefined ? { packHand: sanitizePlayingCardPile(ob.packHand) } : {}),
        };
      }
    }
  }

  let cashOut: CashOutBreakdown | null = null;
  if (saved.cashOut && typeof saved.cashOut === 'object') {
    const co = saved.cashOut;
    cashOut = {
      blindName: typeof co.blindName === 'string' ? co.blindName : 'Blind',
      blindReward: safeFiniteNumber(co.blindReward, 0),
      remainingHands: safeFiniteNumber(co.remainingHands, 0),
      handsBonus: safeFiniteNumber(co.handsBonus, 0),
      interestEarned: safeFiniteNumber(co.interestEarned, 0),
      interestCap: safeFiniteNumber(co.interestCap, 5),
      jokerPayouts: Array.isArray(co.jokerPayouts)
        ? co.jokerPayouts
            .filter((p): p is { name: string; amount: number } => Boolean(p && typeof p === 'object'))
            .map((p) => ({ name: String(p.name ?? ''), amount: safeFiniteNumber(p.amount, 0) }))
        : [],
      totalEarned: safeFiniteNumber(co.totalEarned, 0),
      baseCoinsEarned: Math.max(0, safeFiniteNumber(co.baseCoinsEarned, 0)),
      baseCoinsCredited: Boolean(co.baseCoinsCredited),
    };
  }

  let phase: DaglatroPhase =
    typeof saved.phase === 'string' && VALID_DAGLATRO_PHASES.has(saved.phase) ? saved.phase : 'playing';
  if (phase === 'booster_open' && !openedBooster) {
    phase = 'shop';
  }
  if (phase === 'cash_out' && !cashOut) {
    phase = 'shop';
  }

  const lastConsumableUsed: DaglatroRunState['lastConsumableUsed'] =
    saved.lastConsumableUsed &&
    typeof saved.lastConsumableUsed === 'object' &&
    saved.lastConsumableUsed.kind === 'planet' &&
    typeof saved.lastConsumableUsed.id === 'string' &&
    saved.lastConsumableUsed.id in PLANET_MAP
      ? { kind: 'planet', id: saved.lastConsumableUsed.id }
      : saved.lastConsumableUsed &&
          typeof saved.lastConsumableUsed === 'object' &&
          saved.lastConsumableUsed.kind === 'tarot' &&
          typeof saved.lastConsumableUsed.id === 'string' &&
          saved.lastConsumableUsed.id in TAROT_MAP
        ? { kind: 'tarot', id: saved.lastConsumableUsed.id }
        : null;

  const forcedCardId =
    typeof saved.forcedCardId === 'string' && hand.some((c) => c.id === saved.forcedCardId)
      ? saved.forcedCardId
      : null;

  const sanitizeTagSlot = (rawSlot: unknown, fallback: AnteBlindTagSlot): AnteBlindTagSlot => {
    if (!rawSlot || typeof rawSlot !== 'object') return fallback;
    const s = rawSlot as Partial<AnteBlindTagSlot>;
    const tagId: SkipTagId = typeof s.tagId === 'string' && s.tagId in SKIP_TAG_MAP ? (s.tagId as SkipTagId) : fallback.tagId;
    const out: AnteBlindTagSlot = { tagId };
    if (s.orbitalHandName && VALID_POKER_HANDS.has(s.orbitalHandName)) {
      out.orbitalHandName = s.orbitalHandName;
    } else if (tagId === 'orbital') {
      out.orbitalHandName = fallback.orbitalHandName ?? 'Flush';
    }
    return out;
  };

  const anteTags: DaglatroRunState['anteTags'] =
    saved.anteTags && typeof saved.anteTags === 'object'
      ? {
          small: sanitizeTagSlot(saved.anteTags.small, base.anteTags.small),
          big: sanitizeTagSlot(saved.anteTags.big, base.anteTags.big),
        }
      : base.anteTags;

  const pendingTags: PendingSkipTagEntry[] = Array.isArray(saved.pendingTags)
    ? saved.pendingTags
        .filter((t): t is PendingSkipTagEntry => Boolean(t && typeof t === 'object' && typeof t.tagId === 'string' && t.tagId in SKIP_TAG_MAP))
        .map((t, i) => ({
          uid: typeof t.uid === 'string' && t.uid ? t.uid : `tag_rec_${i}`,
          tagId: t.tagId,
        }))
    : [];

  const queuedFreePackIds: BoosterPackId[] = Array.isArray(saved.queuedFreePackIds)
    ? saved.queuedFreePackIds.filter((p): p is BoosterPackId => typeof p === 'string' && p in BOOSTER_PACK_MAP)
    : [];

  const boosterReturnPhase: 'shop' | 'blind_select' =
    saved.boosterReturnPhase === 'blind_select' ? 'blind_select' : 'shop';

  const extraVoucherIds: VoucherId[] = Array.isArray(saved.extraVoucherIds)
    ? saved.extraVoucherIds.filter((v): v is VoucherId => typeof v === 'string' && v in VOUCHER_MAP)
    : [];

  return {
    ...base,
    ...saved,
    runId: saved.runId,
    mode,
    deckId,
    stakeId,
    ante: Math.max(1, Math.floor(safeFiniteNumber(saved.ante, 1))),
    blindType: typeof saved.blindType === 'string' && VALID_BLIND_TYPES.has(saved.blindType) ? saved.blindType : 'small',
    phase,
    anteBosses,
    anteTags,
    pendingTags,
    queuedFreePackIds,
    boosterReturnPhase,
    extraVoucherIds,
    juggleHandSizeBonus: Math.max(0, Math.floor(safeFiniteNumber(saved.juggleHandSizeBonus, 0))),
    blindsSkippedCount: Math.max(0, Math.floor(safeFiniteNumber(saved.blindsSkippedCount, 0))),
    totalDiscardsUnused: Math.max(0, Math.floor(safeFiniteNumber(saved.totalDiscardsUnused, 0))),
    bossDisabled: Boolean(saved.bossDisabled),
    verdantLeafSatisfied: Boolean(saved.verdantLeafSatisfied),
    targetScore: Math.max(1, safeFiniteNumber(saved.targetScore, base.targetScore)),
    roundScore: Math.max(0, safeFiniteNumber(saved.roundScore, 0)),
    money: safeFiniteNumber(saved.money, 4),
    handsPerRound: Math.max(1, Math.floor(safeFiniteNumber(saved.handsPerRound, 4))),
    discardsPerRound: Math.max(0, Math.floor(safeFiniteNumber(saved.discardsPerRound, 3))),
    baseHandSize: Math.max(1, Math.floor(safeFiniteNumber(saved.baseHandSize, 8))),
    handsLeft: Math.max(0, Math.floor(safeFiniteNumber(saved.handsLeft, 4))),
    discardsLeft: Math.max(0, Math.floor(safeFiniteNumber(saved.discardsLeft, 3))),
    handsPlayedThisRound: Math.max(0, Math.floor(safeFiniteNumber(saved.handsPlayedThisRound, 0))),
    discardsUsedThisRound: Math.max(0, Math.floor(safeFiniteNumber(saved.discardsUsedThisRound, 0))),
    playedHandTypesThisRound: Array.isArray(saved.playedHandTypesThisRound)
      ? saved.playedHandTypesThisRound.filter((h): h is PokerHandName => typeof h === 'string' && VALID_POKER_HANDS.has(h as PokerHandName))
      : [],
    firstHandTypeThisRound:
      typeof saved.firstHandTypeThisRound === 'string' && VALID_POKER_HANDS.has(saved.firstHandTypeThisRound)
        ? saved.firstHandTypeThisRound
        : null,
    playedCardIdsThisAnte: Array.isArray(saved.playedCardIdsThisAnte)
      ? saved.playedCardIdsThisAnte.map(String)
      : [],
    forcedCardId,
    deck,
    drawPile,
    hand,
    discardPile,
    jokers,
    consumables,
    vouchers,
    activeVoucherId,
    ectoplasmUses: Math.max(0, Math.floor(safeFiniteNumber(saved.ectoplasmUses, 0))),
    bossRerollsUsedThisAnte: Math.max(0, Math.floor(safeFiniteNumber(saved.bossRerollsUsedThisAnte, 0))),
    glassDestroyedCount: Math.max(0, Math.floor(safeFiniteNumber(saved.glassDestroyedCount, 0))),
    handLevels,
    shopOffers,
    shopPacks,
    rerollCost: Math.max(0, safeFiniteNumber(saved.rerollCost, 5)),
    freeRerollsRemaining: Math.max(0, Math.floor(safeFiniteNumber(saved.freeRerollsRemaining, 0))),
    nextShopFreeRerollBonus: Math.max(0, Math.floor(safeFiniteNumber(saved.nextShopFreeRerollBonus, 0))),
    openedBooster,
    cashOut,
    lastPlayedScore: Math.max(0, safeFiniteNumber(saved.lastPlayedScore, 0)),
    lastPlayedHandName:
      typeof saved.lastPlayedHandName === 'string' && VALID_POKER_HANDS.has(saved.lastPlayedHandName)
        ? saved.lastPlayedHandName
        : null,
    lastScoringEvents: Array.isArray(saved.lastScoringEvents) ? saved.lastScoringEvents : [],
    lastConsumableUsed,
    tarotsUsedCount: Math.max(0, Math.floor(safeFiniteNumber(saved.tarotsUsedCount, 0))),
    planetsUsedCount: Math.max(
      Array.isArray(saved.uniquePlanetsUsed) ? saved.uniquePlanetsUsed.length : 0,
      Math.floor(safeFiniteNumber(saved.planetsUsedCount, 0))
    ),
    uniquePlanetsUsed: Array.isArray(saved.uniquePlanetsUsed)
      ? saved.uniquePlanetsUsed.filter((p): p is PlanetId => typeof p === 'string' && p in PLANET_MAP)
      : [],
    cardsDestroyedCount: Math.max(0, Math.floor(safeFiniteNumber(saved.cardsDestroyedCount, 0))),
    destroyedJokersCount: Math.max(0, Math.floor(safeFiniteNumber(saved.destroyedJokersCount, 0))),
    playedFaceCardThisRound: Boolean(saved.playedFaceCardThisRound),
    pendingFireflyEPick: Boolean(saved.pendingFireflyEPick),
    bossesDefeatedCount: Math.max(0, Math.floor(safeFiniteNumber(saved.bossesDefeatedCount, 0))),
    grosMichelExtinct: Boolean(saved.grosMichelExtinct),
    totalHandsPlayed: Math.max(0, Math.floor(safeFiniteNumber(saved.totalHandsPlayed, 0))),
    bestHandScore: Math.max(0, safeFiniteNumber(saved.bestHandScore, 0)),
    statusBanner: typeof saved.statusBanner === 'string' ? saved.statusBanner : base.statusBanner,
    nextUid: Math.max(100, Math.floor(safeFiniteNumber(saved.nextUid, 100))),
  };
}

export function createEmptyDaglatroStats(): DaglatroAchievementStats {
  return {
    runsWon: 0,
    folioWins: 0,
    highestAnte: 0,
    bestHandScore: 0,
    bossesDefeated: 0,
    planetsUsed: 0,
    tarotsUsed: 0,
    glassBroken: 0,
    blindsSkipped: 0,
    maxMoney: 0,
    wheelNopes: 0,
    royalFlushPlayed: 0,
    secretHandsPlayed: 0,
    fiveOfAKindPlayed: 0,
    flushHousePlayed: 0,
    flushFivePlayed: 0,
    noDiscardBossWins: 0,
    thinDeckWins: 0,
    crossoverJokerWins: 0,
    fullHouseMadWins: 0,
    highCardWins: 0,
    flushWins: 0,
    pairWins: 0,
    smileyFaceAcquired: 0,
    smileyFaceWins: 0,
    brokeWins: 0,
    maxJokersHeld: 0,
  };
}

export function sanitizeDaglatroStats(
  raw: Partial<DaglatroAchievementStats> | null | undefined
): DaglatroAchievementStats {
  const base = createEmptyDaglatroStats();
  if (!raw || typeof raw !== 'object') return base;
  const nonNegInt = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
  return {
    runsWon: nonNegInt(raw.runsWon),
    folioWins: nonNegInt(raw.folioWins),
    highestAnte: nonNegInt(raw.highestAnte),
    bestHandScore: nonNegInt(raw.bestHandScore),
    bossesDefeated: nonNegInt(raw.bossesDefeated),
    planetsUsed: nonNegInt(raw.planetsUsed),
    tarotsUsed: nonNegInt(raw.tarotsUsed),
    glassBroken: nonNegInt(raw.glassBroken),
    blindsSkipped: nonNegInt(raw.blindsSkipped),
    maxMoney: nonNegInt(raw.maxMoney),
    wheelNopes: nonNegInt(raw.wheelNopes),
    royalFlushPlayed: nonNegInt(raw.royalFlushPlayed),
    secretHandsPlayed: nonNegInt(raw.secretHandsPlayed),
    fiveOfAKindPlayed: nonNegInt(raw.fiveOfAKindPlayed),
    flushHousePlayed: nonNegInt(raw.flushHousePlayed),
    flushFivePlayed: nonNegInt(raw.flushFivePlayed),
    noDiscardBossWins: nonNegInt(raw.noDiscardBossWins),
    thinDeckWins: nonNegInt(raw.thinDeckWins),
    crossoverJokerWins: nonNegInt(raw.crossoverJokerWins),
    fullHouseMadWins: nonNegInt(raw.fullHouseMadWins),
    highCardWins: nonNegInt(raw.highCardWins),
    flushWins: nonNegInt(raw.flushWins),
    pairWins: nonNegInt(raw.pairWins),
    smileyFaceAcquired: nonNegInt(raw.smileyFaceAcquired),
    smileyFaceWins: nonNegInt(raw.smileyFaceWins),
    brokeWins: nonNegInt(raw.brokeWins),
    maxJokersHeld: nonNegInt(raw.maxJokersHeld),
  };
}

export function computeDaglatroStatsFromTransition(
  prevStatsRaw: DaglatroAchievementStats | undefined,
  prevRun: DaglatroRunState | null,
  nextRun: DaglatroRunState,
  extras?: { wheelNope?: boolean }
): DaglatroAchievementStats {
  const base = sanitizeDaglatroStats(prevStatsRaw);
  let changed = !prevStatsRaw;
  const next: DaglatroAchievementStats = { ...base };

  const raiseMax = (key: keyof DaglatroAchievementStats, candidate: number) => {
    const safe = Number.isFinite(candidate) ? Math.max(0, Math.floor(candidate)) : 0;
    const prevVal = next[key] ?? 0;
    if (safe > prevVal) {
      next[key] = safe;
      changed = true;
    }
  };
  const bump = (key: keyof DaglatroAchievementStats, delta: number) => {
    if (delta > 0) {
      next[key] = (next[key] ?? 0) + delta;
      changed = true;
    }
  };

  raiseMax('highestAnte', nextRun.ante);
  raiseMax('bestHandScore', nextRun.bestHandScore);
  raiseMax('maxMoney', nextRun.money);
  raiseMax('maxJokersHeld', nextRun.jokers.length);
  const hasSmileyFace = nextRun.jokers.some((j) => j.jokerId === 'bal-104-smiley-face');
  if (hasSmileyFace) {
    raiseMax('smileyFaceAcquired', 1);
  }

  if (extras?.wheelNope) {
    bump('wheelNopes', 1);
  }

  if (prevRun && prevRun.runId === nextRun.runId) {
    if (nextRun.totalHandsPlayed > prevRun.totalHandsPlayed) {
      if (nextRun.lastPlayedHandName === 'Royal Flush') {
        bump('royalFlushPlayed', 1);
      } else if (nextRun.lastPlayedHandName === 'Four of a Kind') {
        bump('secretHandsPlayed', 1);
      } else if (nextRun.lastPlayedHandName === 'Five of a Kind') {
        bump('secretHandsPlayed', 1);
        bump('fiveOfAKindPlayed', 1);
      } else if (nextRun.lastPlayedHandName === 'Flush House') {
        bump('secretHandsPlayed', 1);
        bump('flushHousePlayed', 1);
      } else if (nextRun.lastPlayedHandName === 'Flush Five') {
        bump('secretHandsPlayed', 1);
        bump('flushFivePlayed', 1);
      }
    }

    if (nextRun.bossesDefeatedCount > prevRun.bossesDefeatedCount) {
      bump('bossesDefeated', nextRun.bossesDefeatedCount - prevRun.bossesDefeatedCount);
      if (nextRun.discardsUsedThisRound === 0) {
        bump('noDiscardBossWins', 1);
      }
    }

    if (nextRun.glassDestroyedCount > prevRun.glassDestroyedCount) {
      bump('glassBroken', nextRun.glassDestroyedCount - prevRun.glassDestroyedCount);
    }

    if (nextRun.tarotsUsedCount > prevRun.tarotsUsedCount) {
      bump('tarotsUsed', nextRun.tarotsUsedCount - prevRun.tarotsUsedCount);
    }

    const prevPlanets = prevRun.planetsUsedCount ?? prevRun.uniquePlanetsUsed.length;
    const nextPlanets = nextRun.planetsUsedCount ?? nextRun.uniquePlanetsUsed.length;
    if (nextPlanets > prevPlanets) {
      bump('planetsUsed', nextPlanets - prevPlanets);
    }

    if (nextRun.blindsSkippedCount > prevRun.blindsSkippedCount) {
      bump('blindsSkipped', nextRun.blindsSkippedCount - prevRun.blindsSkippedCount);
    }

    if (prevRun.phase !== 'victory' && nextRun.phase === 'victory') {
      bump('runsWon', 1);
      if (nextRun.mode === 'folio') {
        bump('folioWins', 1);
        if (
          nextRun.jokers.some(
            (j) =>
              j.jokerId.startsWith('uma-') ||
              j.jokerId.startsWith('wf-') ||
              j.jokerId.startsWith('hsr-') ||
              j.jokerId.startsWith('ubw-') ||
              j.jokerId.startsWith('prod-hsr-') ||
              j.jokerId === 'prod-22-de-marzo'
          )
        ) {
          bump('crossoverJokerWins', 1);
        }
      }
      if (nextRun.deck.length <= 40) {
        bump('thinDeckWins', 1);
      }
      if (hasSmileyFace) {
        bump('smileyFaceWins', 1);
      }
      if (nextRun.money <= 5) {
        bump('brokeWins', 1);
      }
      const favHand = getMostPlayedHandName(nextRun.handLevels);
      if (favHand === 'Full House') {
        bump('fullHouseMadWins', 1);
      } else if (favHand === 'High Card') {
        bump('highCardWins', 1);
      } else if (favHand === 'Flush') {
        bump('flushWins', 1);
      } else if (favHand === 'Pair' || favHand === 'Two Pair') {
        bump('pairWins', 1);
      }
    }
  }

  return changed ? next : prevStatsRaw!;
}


