export type FinishId =
  | 'matte'
  | 'satin'
  | 'glossy'
  | 'linen'
  | 'debossed'
  | 'embossed'
  | 'spot-uv'
  | 'metallic-foil'
  | 'reverse-holo'
  | 'holo'
  | 'refractor'
  | 'cosmos-holo'
  | 'cracked-ice'
  | 'blacklight-uv'
  | 'thermochromic'
  | 'glow-in-dark'
  | 'etched'
  | 'starlight'
  | 'die-cut'
  | 'ghost-rare'
  | 'lenticular';

export type RarityTier = 'Estándar' | 'Especial' | 'Rara' | 'Ultra Rara' | 'Mítica';

export type CustomShaderTheme =
  | 'ruby-fire'
  | 'solar-light'
  | 'aether-aqua'
  | 'void-violet'
  | 'emerald-aether'
  | 'aegis-crimson'
  | 'dual-aegis';

export interface FinishSpec {
  id: FinishId;
  order: number;
  name: string;
  englishName: string;
  tier: RarityTier;
  weight: number;
  sellValue: number;
  edgeColor: string;
  lightLeakColor: string;
  description: string;
  interactiveHint?: string;
  interactiveTool?: 'uv' | 'thermal' | 'dark' | 'tilt';
}

export type BookSeriesId =
  | 'xenoblade-2'
  | 'xenoblade-3'
  | 'ddlc'
  | 'ace-attorney'
  | 'honkai-star-rail'
  | 'ado'
  | 'archivo-base'
  | 'especial';

export type XC3FrameTheme =
  | 'xc3-keves'
  | 'xc3-agnus'
  | 'xc3-ouroboros'
  | 'xc3-consul'
  | 'xc3-redeemed';

export interface BookCategorySpec {
  id: string;
  title: string;
  subtitle: string;
  cardIds: string[];
}

export interface BookSeriesSpec {
  id: BookSeriesId;
  code: string;
  title: string;
  subtitle: string;
  categories: BookCategorySpec[];
}

export interface CardDefinition {
  id: string;
  setNumber: string;
  title: string;
  subtitle: string;
  series: 'Xenoblade' | 'DDLC' | 'Ace Attorney' | 'Honkai: Star Rail' | 'Ado' | 'Archivo Base' | 'Comodín' | 'Especial';
  bookSeries?: BookSeriesId;
  bookCategory?: string;
  defaultFinishId: FinishId;
  customShaderTheme?: CustomShaderTheme;
  imageUrl?: string;
  imagePosition?: string;
  imageScale?: number;
  frameTheme?: XC3FrameTheme;
  visualOnly?: boolean;
  isSecret?: boolean;
  svgMotif?: string;
  accentHex: string;
  paperHex: string;
  inkHex: string;
  lore: string;
  hiddenUvRune: string;
  thermalSecret: string;
  isWildcard?: boolean;
}

export interface OwnedCardInstance {
  instanceId: string;
  cardId: string;
  finishId: FinishId;
  serial: number;
  pulledAt: string;
}

export type PackTypeId = 'standard' | 'collector' | 'aegis' | 'ddlc' | 'ace-attorney' | 'hsr' | 'ado';

export interface PackSpec {
  id: PackTypeId;
  name: string;
  subtitle: string;
  cost: number;
  cardCount: number;
  foilColor: string;
  accentHex: string;
  guaranteedMinOrder: number;
  rarityBoost: number;
}

export interface PackTokenDrop {
  id: string;
  name: 'Pirate Shop Access [ T O K E N ]';
  refundCoins: number;
  imageUrl: string;
}

export type PackStackItem =
  | { kind: 'card'; card: OwnedCardInstance }
  | { kind: 'token'; token: PackTokenDrop };

export interface PackRollOutcome {
  cards: OwnedCardInstance[];
  tokenDrop: PackTokenDrop | null;
  stackItems: PackStackItem[];
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
  target: number;
  metric:
    | 'packsOpened'
    | 'uniqueCards'
    | 'uniqueFinishes'
    | 'xenobladeCount'
    | 'ddlcCount'
    | 'aceAttorneyCount'
    | 'hsrCount'
    | 'adoCount'
    | 'patientACount'
    | 'deepInspectCount'
    | 'fiveFranchiseCount'
    | 'favoriteFinishes'
    | 'mythicCount'
    | 'albumFilled'
    | 'showcaseCount'
    | 'duplicatesSold'
    | 'tradesCompleted'
    | 'dailyStreak'
    | 'wildcardFinishesTested'
    | 'secretSahurCount'
    | 'totalCards'
    | 'maxSameCardCopies'
    | 'tokensFound';
}

export interface TradeCardSnapshot {
  instanceId: string;
  cardId: string;
  finishId: string;
  serial: number;
  pulledAt: string;
}

export interface TradeOffer {
  code: string;
  creatorId: string;
  creatorName: string;
  offeredCard: TradeCardSnapshot;
  desiredNote?: string;
  status: 'open' | 'completed' | 'cancelled' | 'claimed';
  responderId?: string;
  responderName?: string;
  responderCard?: TradeCardSnapshot;
  createdAt?: string;
  updatedAt?: string;
  isLocalDemo?: boolean;
}

export type ShowcaseCaseType = 'toploader' | 'onetouch';

export interface ShowcaseEntry {
  instanceId: string;
  caseType: ShowcaseCaseType;
}

export interface CollectorState {
  coins: number;
  packsOpened: number;
  tradesCompleted: number;
  duplicatesSold: number;
  dailyStreak: number;
  lastDailyClaim: string;
  cards: OwnedCardInstance[];
  albumSlots: Record<string, string>; // key "0".."44" -> instanceId
  showcaseSlots: string[]; // encoded as `${instanceId}:${caseType}` max 6
  unlockedAchievements: string[];
  claimedAchievements: string[];
  claimedBookRewards: string[];
  inspectedWildcard: boolean;
  deepInspectUsed?: boolean;
  tokensFound?: number;
  wildcardFinishesTested?: FinishId[];
}
