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
  | 'lenticular'
  | 'oro-macizo'
  | 'bajo-cero'
  | 'nevada'
  | 'navidena'
  | 'fuegos-artificiales'
  | 'tallado-madera'
  | 'corazones'
  | 'lazo-carmesi'
  | 'petalo-sakura'
  | 'constelacion-duo'
  | 'terciopelo-vampirico';

export type FriendshipSealId =
  | 'sello-corazon'
  | 'sello-lazo'
  | 'sello-petalo'
  | 'sello-estelar';

export type RarityTier = 'Estándar' | 'Especial' | 'Rara' | 'Ultra Rara' | 'Mítica';

export type CustomShaderTheme =
  | 'ruby-fire'
  | 'solar-light'
  | 'aether-aqua'
  | 'void-violet'
  | 'emerald-aether'
  | 'aegis-crimson'
  | 'dual-aegis'
  | 'nihility-crimson'
  | 'nihility-fire'
  | 'daglatro-violet-foil'
  | 'daglatro-holographic'
  | 'imperial-gold'
  | 'festivo-especial';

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
  isSecret?: boolean;
  isPrivateExclusive?: boolean;
  limitedEvent?: 'pirate' | 'christmas' | 'friendship';
}

export type BookSeriesId =
  | 'xenoblade-2'
  | 'xenoblade-3'
  | 'ddlc'
  | 'ace-attorney'
  | 'honkai-star-rail'
  | 'ado'
  | 'umamusume'
  | 'bioshock'
  | 'warframe'
  | 'pokemon'
  | 'balatro'
  | 'matematicas'
  | 'vtubers'
  | 'fate-ubw'
  | 'jigokuraku'
  | 'archivo-base'
  | 'especial';

export type XC3FrameTheme =
  | 'xc3-keves'
  | 'xc3-agnus'
  | 'xc3-ouroboros'
  | 'xc3-consul'
  | 'xc3-redeemed';

interface BookCategorySpec {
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

export interface CardArtistCredit {
  name: string;
  role?: string;
  profileUrl?: string;
}

export interface CardDefinition {
  id: string;
  setNumber: string;
  title: string;
  subtitle: string;
  series: 'Xenoblade' | 'DDLC' | 'Ace Attorney' | 'Honkai: Star Rail' | 'Ado' | 'Umamusume' | 'BioShock' | 'Warframe' | 'Pokémon' | 'Balatro' | 'Matemáticas' | 'VTubers' | 'Fate: UBW' | "Hell's Paradise" | 'Archivo Base' | 'Comodín' | 'Especial' | 'Prodigioso';
  bookSeries?: BookSeriesId;
  bookCategory?: string;
  defaultFinishId: FinishId;
  customShaderTheme?: CustomShaderTheme;
  imageUrl?: string;
  imagePosition?: string;
  imageScale?: number;
  lenticularPhaseUrls?: {
    left?: string;
    right?: string;
    leftAlt?: string;
    leftAltChance?: number;
    leftAltPosition?: string;
    leftAltScale?: number;
    rightAlt?: string;
    rightAltChance?: number;
    rightAltPosition?: string;
    rightAltScale?: number;
    leftPosition?: string;
    rightPosition?: string;
    leftScale?: number;
    rightScale?: number;
    leftLabel?: string;
    centerLabel?: string;
    rightLabel?: string;
  };
  frameTheme?: XC3FrameTheme;
  visualOnly?: boolean;
  isMathBaseSymbol?: boolean;
  isSecret?: boolean;
  isProdigious?: boolean;
  isPrivateGift?: boolean;
  prodigiousSourceCardId?: string;
  prodigiousSourceCardIds?: string[];
  prodigiousSourceLabel?: string;
  prodigiousRequiredCopies?: number;
  prodigiousAchievementTarget?: number;
  prodigiousExcludeFromPacks?: boolean;
  prodigiousExpeditionExclusive?: boolean;
  descriptionLink?: {
    label: string;
    url: string;
  };
  quote?: {
    text: string;
    attribution?: string;
  };
  quotes?: Array<{
    text: string;
    attribution?: string;
  }>;
  svgMotif?: string;
  accentHex: string;
  paperHex: string;
  inkHex: string;
  lore: string;
  artists: CardArtistCredit[];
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

export type PackTypeId = 'standard' | 'collector' | 'aegis' | 'ddlc' | 'ace-attorney' | 'hsr' | 'ado' | 'umamusume' | 'warframe' | 'fate-ubw' | 'jigokuraku' | 'pokemon' | 'balatro' | 'matematicas' | 'vtubers' | 'navideno' | 'navideno-poke-balatro';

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
  tokenKind?: 'pirate' | 'christmas';
  name: 'Pirate Shop Access [ T O K E N ]' | 'Christmas Shop Access [ T O K E N ]';
  refundCoins: number;
  imageUrl: string;
}

export interface PackJimboDrop {
  id: string;
  name: 'Jimbo';
  imageUrl: string;
  fallbackImageUrl: string;
}

export type PackStackItem =
  | { kind: 'card'; card: OwnedCardInstance }
  | { kind: 'token'; token: PackTokenDrop }
  | { kind: 'jimbo'; jimbo: PackJimboDrop };

export interface PackRollOutcome {
  cards: OwnedCardInstance[];
  tokenDrop: PackTokenDrop | null;
  jimboDrop: PackJimboDrop | null;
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
    | 'umamusumeCount'
    | 'bioshockCount'
    | 'warframeCount'
    | 'pokemonCount'
    | 'balatroCount'
    | 'matematicasCount'
    | 'vtubersCount'
    | 'fateUbwCount'
    | 'jigokurakuCount'
    | 'balatroLegendaryCount'
    | 'balatroUnlocked'
    | 'pokemonPikachuCount'
    | 'umaSpeedLegendCount'
    | 'patientACount'
    | 'deepInspectCount'
    | 'fiveFranchiseCount'
    | 'sixFranchiseCount'
    | 'sevenFranchiseCount'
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
    | 'tokensFound'
    | 'inspectorLightFlickerCount'
    | 'forensicModeCount'
    | 'inspectorFlipFidgetCount'
    | 'albumOptimalCount'
    | 'albumOptimalCategoryCount'
    | 'expeditionsCompleted'
    | 'fusionsCompleted'
    | 'prodigiousFusionsCompleted'
    | 'prodigiousCount'
    | 'arenaWins'
    | 'arenaTowerRecord'
    | 'arenaCupWins'
    | 'daglatroRunsWon'
    | 'daglatroFolioWins'
    | 'daglatroHighestAnte'
    | 'daglatroBestHandScore'
    | 'daglatroBossesDefeated'
    | 'daglatroPlanetsUsed'
    | 'daglatroTarotsUsed'
    | 'daglatroGlassBroken'
    | 'daglatroBlindsSkipped'
    | 'daglatroMaxMoney'
    | 'daglatroWheelNopes'
    | 'daglatroRoyalFlushPlayed'
    | 'daglatroSecretHandsPlayed'
    | 'daglatroNoDiscardBossWins'
    | 'daglatroThinDeckWins'
    | 'daglatroCrossoverJokerWins'
    | 'daglatroFullHouseMadWins'
    | 'daglatroHighCardWins'
    | 'daglatroFlushWins'
    | 'daglatroPairWins'
    | 'highTierCardsCount'
    | 'estimatedValue'
    | 'daglatroSmileyAcquired'
    | 'daglatroSmileyWins'
    | 'daglatroBrokeWins'
    | 'daglatroMaxJokersHeld'
    | 'daglatroFiveOfAKindPlayed'
    | 'daglatroFlushHousePlayed'
    | 'daglatroFlushFivePlayed'
    | 'daglatroAllSecretHandsPlayed'
    | 'profileUsernameCustom'
    | 'profileBioSet'
    | 'profileAvatarSet'
    | 'showcaseDecorated'
    | 'showcaseStickerCount'
    | 'showcaseThemeCustomized'
    | 'socialFriendsCount'
    | 'socialGiftsSent'
    | 'socialMaxGiftStreak'
    | 'socialGiftsOpened'
    | 'socialGuestbookSent'
    | 'socialReactionsTotal'
    | 'socialCoopCards'
    | 'socialMissionsClaimed'
    | 'socialSealsStamped'
    | 'socialExploreCount'
    | 'socialTradesCompleted'
    | 'menuThemeToggleCount'
    | 'menuMuteToggleCount'
    | 'menuLogoBoopCount'
    | 'menuNavTabsVisitedCount'
    | 'menuVersionNostalgia'
    | 'menuCuriousReader'
    | 'memeBrokeAfterPacks'
    | 'coinsBalance'
    | 'uniqueSeriesOwnedCount'
    | 'friendshipFinishCardsCount'
    | 'memeMultiPackUsed';
}

export interface DaglatroAchievementStats {
  runsWon: number;
  folioWins: number;
  highestAnte: number;
  bestHandScore: number;
  bossesDefeated: number;
  planetsUsed: number;
  tarotsUsed: number;
  glassBroken: number;
  blindsSkipped: number;
  maxMoney: number;
  wheelNopes: number;
  royalFlushPlayed: number;
  secretHandsPlayed: number;
  fiveOfAKindPlayed?: number;
  flushHousePlayed?: number;
  flushFivePlayed?: number;
  noDiscardBossWins: number;
  thinDeckWins: number;
  crossoverJokerWins: number;
  fullHouseMadWins: number;
  highCardWins: number;
  flushWins: number;
  pairWins: number;
  smileyFaceAcquired?: number;
  smileyFaceWins?: number;
  brokeWins?: number;
  maxJokersHeld?: number;
}

export interface TradeCardSnapshot {
  instanceId: string;
  cardId: string;
  finishId: string;
  serial: number;
  pulledAt: string;
}
export type ShowcaseCaseType = 'toploader' | 'onetouch';

export type ShowcaseMode = 'gallery' | 'corkboard';

export type ShowcaseThemeId =
  | 'cork-oak'
  | 'linen-cream'
  | 'endfield-slate'
  | 'velvet-museum'
  | 'obsidian-vault'
  | 'blueprint-draft';

export type ShowcaseCaseStyle =
  | 'onetouch'
  | 'toploader'
  | 'gold-frame'
  | 'acrylic-float'
  | 'bare';

export type ShowcaseFastenerStyle =
  | 'pin-red'
  | 'pin-gold'
  | 'pin-yellow'
  | 'pin-silver'
  | 'washi-yellow'
  | 'washi-pink'
  | 'washi-mint'
  | 'washi-grid'
  | 'clip-brass'
  | 'corners-black'
  | 'none';

export type ShowcasePedestalStyle =
  | 'brass'
  | 'acrylic'
  | 'walnut'
  | 'endfield'
  | 'marble';

export type ShowcaseLightColorId =
  | 'neutral'
  | 'warm'
  | 'gold'
  | 'cool'
  | 'rose'
  | 'uv';

export type ShowcaseNoteColorId = 'butter' | 'blush' | 'mint' | 'sky' | 'lilac';

export interface ShowcaseCardItem {
  instanceId: string;
  caseStyle: ShowcaseCaseStyle;
  fastener: ShowcaseFastenerStyle;
  x: number; // 0..100 percentage across board (corkboard mode)
  y: number; // 0..100 percentage down board (corkboard mode)
  rotate: number; // -25..25 deg
  scale: number; // 0.65..1.4
  tiltX: number; // -24..24 deg
  tiltY: number; // -24..24 deg
  zIndex: number;
  caption?: string;
}

export interface ShowcaseStickerItem {
  id: string;
  stickerId: string; // preset id or 'note'
  x: number; // 0..100
  y: number; // 0..100
  rotate: number; // -35..35
  scale: number; // 0.5..1.8
  zIndex: number;
  text?: string;
  color?: ShowcaseNoteColorId;
}

export interface ShowcaseLightingConfig {
  x: number; // 0..100
  y: number; // 0..100
  color: ShowcaseLightColorId;
  intensity: number; // 0..100
  lightsOff: boolean;
}

export interface ShowcaseBoardConfig {
  mode: ShowcaseMode;
  theme: ShowcaseThemeId;
  pedestal: ShowcasePedestalStyle;
  plaqueTitle: string;
  plaqueSubtitle: string;
  showPlaque: boolean;
  globalTiltX: number; // -22..22
  globalTiltY: number; // -22..22
  showStrings: boolean;
  snapToGrid: boolean;
  lighting: ShowcaseLightingConfig;
  items: ShowcaseCardItem[];
  stickers: ShowcaseStickerItem[];
}

export type ProfileStatKey =
  | 'uniqueCards'
  | 'totalCards'
  | 'packsOpened'
  | 'coins'
  | 'achievements'
  | 'expeditions'
  | 'normalBookPct'
  | 'pokemonBookPct'
  | 'finishesDiscovered'
  | 'optimalCards'
  | 'mythicCount'
  | 'duplicatesSold'
  | 'daglatroRunsPlayed'
  | 'daglatroRunsWon'
  | 'daglatroBestScore'
  | 'daglatroHighestAnte';

export interface ProfileAvatarConfig {
  instanceId: string;
  cardId: string;
  finishId: FinishId;
  tiltX: number;
  tiltY: number;
  rotateZ: number;
  zoom: number;
  panX: number;
  panY: number;
}

export type ProfileLightingColorId =
  | 'neutral'
  | 'warm'
  | 'gold'
  | 'cool'
  | 'rose'
  | 'emerald'
  | 'uv';

export interface ProfileLightingConfig {
  color: ProfileLightingColorId;
  intensity: number; // 0..100
  vignette: boolean;
}

export interface ProfileWishlistItem {
  cardId: string;
  finishId?: FinishId;
}

export interface ProfileVisibilitySettings {
  showBio: boolean;
  showFeaturedCard: boolean;
  showFavorites: boolean;
  showShowcase: boolean;
  showBadges?: boolean;
  showWishlist?: boolean;
  showFriendCode?: boolean; // default false: oculta la clave de amigo en perfil y lista
  discoverableInExplore?: boolean; // default false: solo para amigos
  showInFriendsOfFriends?: boolean; // default true: permite aparecer en amigos de amigos en Recomendados
  visibleStats: Record<ProfileStatKey, boolean>;
}

export interface PlayerProfileState {
  playerId: string;
  username: string;
  bio: string;
  createdAt: string;
  avatar: ProfileAvatarConfig | null;
  featuredCardInstanceId: string | null;
  equippedBadgeIds?: string[];
  equippedTitleId?: string | null;
  profileThemeId?: string;
  profileFrameId?: string;
  profileLighting?: ProfileLightingConfig;
  profilePanelStyle?: 'classic' | 'theme';
  bannerCardId?: string | null;
  bannerCardOffsetY?: number | null;
  bannerCardFlipX?: boolean;
  bannerElement?: string | null;
  unlockedThemeIds?: string[];
  unlockedFrameIds?: string[];
  wishlist?: ProfileWishlistItem[];
  exploreCount?: number;
  guestbookNotesSent?: number;
  reactionsSent?: number;
  unlockedTitleIds?: string[];
  heartFinishTokens?: number;
  friendshipSeals?: Partial<Record<FriendshipSealId, number>>;
  friendGiftLastSentDate?: string;
  friendGiftStreak?: number;
  friendGiftsSent?: number;
  friendGiftsOpened?: number;
  developerBadgeUnlocked?: boolean;
  visibility: ProfileVisibilitySettings;
}

export interface SocialAchievementSnapshot {
  friendsCount?: number;
  friendGiftsSent?: number;
  friendGiftsOpened?: number;
  maxGiftStreak?: number;
  guestbookNotesSent?: number;
  reactionsSentTotal?: number;
  exploreCount?: number;
  coopCardsCount?: number;
  missionsClaimedCount?: number;
  sealsStampedCount?: number;
}

export interface MenuFunStats {
  themeToggleCount?: number;
  muteToggleCount?: number;
  logoBoopCount?: number;
  versionHistoryRead?: boolean;
  versionBackdropViewed?: boolean;
  navTabsVisited?: string[];
  rapidNavBestCount?: number;
  creditsReadCount?: number;
  helpOpenedCount?: number;
  everBrokeAfterPacks?: boolean;
  multiPackUsed?: boolean;
}

export interface CollectorState {
  coins: number;
  packsOpened: number;
  packsOpenedByType?: Partial<Record<PackTypeId, number>>;
  tradesCompleted: number;
  duplicatesSold: number;
  dailyStreak: number;
  lastDailyClaim: string;
  cards: OwnedCardInstance[];
  albumSlots: Record<string, string>; // key "0".."44" -> instanceId
  showcaseSlots: string[]; // encoded as `${instanceId}:${caseType}` synced with showcaseConfig
  showcaseConfig?: ShowcaseBoardConfig;
  unlockedAchievements: string[];
  claimedAchievements: string[];
  claimedBookRewards: string[];
  inspectedWildcard: boolean;
  deepInspectUsed?: boolean;
  tokensFound?: number;
  goldenEventNextTokens?: number;
  wildcardFinishesTested?: FinishId[];
  inspectorLightFlickered?: boolean;
  forensicModeUsed?: boolean;
  inspectorFlipFidgetUsed?: boolean;
  expeditionsCompleted?: number;
  fusionsCompleted?: number;
  prodigiousFusionsCompleted?: number;
  grantedMilestoneCards?: string[];
  arenaWins?: number;
  arenaTowerRecord?: number;
  arenaClaimedCups?: string[];
  arenaTutorialCompleted?: boolean;
  daglatroTutorialCompleted?: boolean;
  daglatroMusicPromptSeen?: boolean;
  daglatroMusicEnabled?: boolean;
  jimboBalatroIntroSeen?: boolean;
  balatroUnlocked?: boolean;
  jimboBaselinePacks?: number | null;
  unlockedBalatroJokerIds?: string[];
  marketLockedKeys?: string[];
  seenFeatureUnlocks?: string[];
  daglatroStats?: DaglatroAchievementStats;
  profile?: PlayerProfileState;
  favoriteCardInstanceIds?: string[];
  socialSnapshot?: SocialAchievementSnapshot;
  menuFunStats?: MenuFunStats;
}
