import { NORMAL_BOOK_SERIES, POKEMON_BOOK_SERIES } from '../data/catalog';
import type {
  CollectorState,
  FriendshipSealId,
  OwnedCardInstance,
  PlayerProfileState,
  ProfileAvatarConfig,
  ProfileStatKey,
  ProfileVisibilitySettings,
} from '../types/cards';
import { getBookSeriesSummary } from './bookLogic';
import type { DaglatroProfileState } from './daglatroEngine';
import type { CollectionStats } from './gameLogic';
import { clampProfileLighting, DEFAULT_PROFILE_LIGHTING } from './profileCosmetics';
import { sanitizeWishlist } from './profileSocialExtras';

export interface ProfileStatDef {
  key: ProfileStatKey;
  label: string;
  category: 'collector' | 'daglatro';
  defaultVisible: boolean;
}

export const PROFILE_STAT_DEFS: ProfileStatDef[] = [
  { key: 'uniqueCards', label: 'Cartas únicas', category: 'collector', defaultVisible: true },
  { key: 'totalCards', label: 'Total de cartas', category: 'collector', defaultVisible: true },
  { key: 'packsOpened', label: 'Sobres abiertos', category: 'collector', defaultVisible: true },
  { key: 'coins', label: 'Monedas', category: 'collector', defaultVisible: true },
  { key: 'achievements', label: 'Logros desbloqueados', category: 'collector', defaultVisible: true },
  { key: 'expeditions', label: 'Expediciones', category: 'collector', defaultVisible: true },
  { key: 'normalBookPct', label: 'Libro Normal (%)', category: 'collector', defaultVisible: true },
  { key: 'pokemonBookPct', label: 'Libro Pokémon (%)', category: 'collector', defaultVisible: true },
  { key: 'finishesDiscovered', label: 'Acabados descubiertos', category: 'collector', defaultVisible: true },
  { key: 'optimalCards', label: 'Cartas óptimas', category: 'collector', defaultVisible: true },
  { key: 'mythicCount', label: 'Míticas', category: 'collector', defaultVisible: false },
  { key: 'duplicatesSold', label: 'Duplicados vendidos', category: 'collector', defaultVisible: false },
  // DAGlatro stats — strictly masked as "???" for anyone who has not played DAGlatro yet
  { key: 'daglatroRunsPlayed', label: 'DAGlatro · Partidas', category: 'daglatro', defaultVisible: true },
  { key: 'daglatroRunsWon', label: 'DAGlatro · Victorias', category: 'daglatro', defaultVisible: true },
  { key: 'daglatroBestScore', label: 'DAGlatro · Mejor récord', category: 'daglatro', defaultVisible: true },
  { key: 'daglatroHighestAnte', label: 'DAGlatro · Ante máx.', category: 'daglatro', defaultVisible: true },
];

export const DAGLATRO_STAT_KEYS = new Set<ProfileStatKey>(
  PROFILE_STAT_DEFS.filter((d) => d.category === 'daglatro').map((d) => d.key)
);

const ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateUniquePlayerId(rng?: () => number): string {
  const randomByte = (idx: number): number => {
    if (rng) {
      return Math.floor(rng() * 256) & 0xff;
    }
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint8Array(1);
      crypto.getRandomValues(buf);
      return buf[0];
    }
    return Math.floor(((Math.random() * 256) + idx) % 256);
  };

  let a = '';
  let b = '';
  for (let i = 0; i < 4; i++) {
    a += ID_ALPHABET[randomByte(i) % ID_ALPHABET.length];
    b += ID_ALPHABET[randomByte(i + 4) % ID_ALPHABET.length];
  }
  return `FL-${a}-${b}`;
}

export function createDefaultProfileVisibility(): ProfileVisibilitySettings {
  const visibleStats = {} as Record<ProfileStatKey, boolean>;
  for (const def of PROFILE_STAT_DEFS) {
    visibleStats[def.key] = def.defaultVisible;
  }
  return {
    showBio: true,
    showFeaturedCard: true,
    showFavorites: true,
    showShowcase: true,
    showBadges: true,
    showWishlist: true,
    showFriendCode: false,
    discoverableInExplore: false,
    showInFriendsOfFriends: true,
    visibleStats,
  };
}

export function createDefaultPlayerProfile(
  fallbackUsername = 'Coleccionista',
  rng?: () => number
): PlayerProfileState {
  const cleanName = fallbackUsername.trim().slice(0, 24) || 'Coleccionista';
  return {
    playerId: generateUniquePlayerId(rng),
    username: cleanName,
    bio: '',
    createdAt: new Date().toISOString(),
    avatar: null,
    featuredCardInstanceId: null,
    equippedBadgeIds: [],
    equippedTitleId: 'title-pionero',
    profileThemeId: 'folio-tactical',
    profileFrameId: 'tactical',
    profileLighting: { ...DEFAULT_PROFILE_LIGHTING },
    profilePanelStyle: 'theme',
    bannerCardId: null,
    bannerCardOffsetY: null,
    bannerCardFlipX: false,
    bannerElement: null,
    unlockedThemeIds: [],
    unlockedFrameIds: [],
    wishlist: [],
    exploreCount: 0,
    guestbookNotesSent: 0,
    reactionsSent: 0,
    developerBadgeUnlocked: false,
    visibility: createDefaultProfileVisibility(),
  };
}

export function clampAvatarConfig(cfg: ProfileAvatarConfig): ProfileAvatarConfig {
  const clamp = (n: number, min: number, max: number, fallback: number) =>
    Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  return {
    ...cfg,
    tiltX: Math.round(clamp(cfg.tiltX, -28, 28, 0) * 10) / 10,
    tiltY: Math.round(clamp(cfg.tiltY, -28, 28, 0) * 10) / 10,
    rotateZ: Math.round(clamp(cfg.rotateZ, -20, 20, 0) * 10) / 10,
    zoom: Math.round(clamp(cfg.zoom, 1, 2.8, 1.35) * 100) / 100,
    panX: Math.round(clamp(cfg.panX, -50, 50, 0) * 10) / 10,
    panY: Math.round(clamp(cfg.panY, -50, 50, 0) * 10) / 10,
  };
}

export function ensurePlayerProfile(
  raw: PlayerProfileState | undefined | null,
  fallbackUsername = 'Coleccionista'
): PlayerProfileState {
  const defaults = createDefaultProfileVisibility();
  if (!raw || typeof raw !== 'object') {
    return createDefaultPlayerProfile(fallbackUsername);
  }
  const rawVis = raw.visibility;
  const visibleStats = { ...defaults.visibleStats };
  if (rawVis?.visibleStats && typeof rawVis.visibleStats === 'object') {
    for (const def of PROFILE_STAT_DEFS) {
      const val = rawVis.visibleStats[def.key];
      if (typeof val === 'boolean') {
        visibleStats[def.key] = val;
      }
    }
  }
  const playerId =
    typeof raw.playerId === 'string' && raw.playerId.trim().length >= 4
      ? raw.playerId.trim()
      : generateUniquePlayerId();
  const username =
    typeof raw.username === 'string' && raw.username.trim().length > 0
      ? raw.username.trim().slice(0, 24)
      : fallbackUsername.trim().slice(0, 24) || 'Coleccionista';

  return {
    playerId,
    username,
    bio: typeof raw.bio === 'string' ? raw.bio.slice(0, 200) : '',
    createdAt:
      typeof raw.createdAt === 'string' && raw.createdAt.length > 0
        ? raw.createdAt
        : new Date().toISOString(),
    avatar: raw.avatar && typeof raw.avatar === 'object' ? clampAvatarConfig(raw.avatar) : null,
    featuredCardInstanceId:
      typeof raw.featuredCardInstanceId === 'string' && raw.featuredCardInstanceId.length > 0
        ? raw.featuredCardInstanceId
        : null,
    equippedBadgeIds: Array.isArray(raw.equippedBadgeIds)
      ? Array.from(new Set(raw.equippedBadgeIds.filter((id): id is string => typeof id === 'string' && id.length > 0))).slice(0, 5)
      : [],
    equippedTitleId:
      raw.equippedTitleId === null
        ? null
        : typeof raw.equippedTitleId === 'string' && raw.equippedTitleId.length > 0
        ? raw.equippedTitleId
        : 'title-pionero',
    profileThemeId:
      typeof raw.profileThemeId === 'string' && raw.profileThemeId.length > 0
        ? raw.profileThemeId
        : 'folio-tactical',
    profileFrameId:
      typeof raw.profileFrameId === 'string' && raw.profileFrameId.length > 0
        ? raw.profileFrameId
        : 'tactical',
    profileLighting: clampProfileLighting(raw.profileLighting),
    profilePanelStyle: raw.profilePanelStyle === 'classic' ? 'classic' : 'theme',
    bannerCardId:
      typeof raw.bannerCardId === 'string' && raw.bannerCardId.trim().length > 0
        ? raw.bannerCardId.trim()
        : null,
    bannerCardOffsetY:
      typeof raw.bannerCardOffsetY === 'number' && Number.isFinite(raw.bannerCardOffsetY)
        ? Math.min(100, Math.max(0, Math.round(raw.bannerCardOffsetY)))
        : null,
    bannerCardFlipX: Boolean(raw.bannerCardFlipX),
    bannerElement:
      typeof raw.bannerElement === 'string' && raw.bannerElement.trim().length > 0
        ? raw.bannerElement.trim()
        : null,
    unlockedThemeIds: Array.isArray(raw.unlockedThemeIds)
      ? Array.from(new Set(raw.unlockedThemeIds.filter((id): id is string => typeof id === 'string' && id.length > 0)))
      : [],
    unlockedFrameIds: Array.isArray(raw.unlockedFrameIds)
      ? Array.from(new Set(raw.unlockedFrameIds.filter((id): id is string => typeof id === 'string' && id.length > 0)))
      : [],
    wishlist: sanitizeWishlist(raw.wishlist),
    exploreCount:
      typeof raw.exploreCount === 'number' && Number.isFinite(raw.exploreCount) && raw.exploreCount >= 0
        ? Math.floor(raw.exploreCount)
        : 0,
    guestbookNotesSent:
      typeof raw.guestbookNotesSent === 'number' &&
      Number.isFinite(raw.guestbookNotesSent) &&
      raw.guestbookNotesSent >= 0
        ? Math.floor(raw.guestbookNotesSent)
        : 0,
    reactionsSent:
      typeof raw.reactionsSent === 'number' &&
      Number.isFinite(raw.reactionsSent) &&
      raw.reactionsSent >= 0
        ? Math.floor(raw.reactionsSent)
        : 0,
    unlockedTitleIds: Array.isArray(raw.unlockedTitleIds)
      ? Array.from(new Set(raw.unlockedTitleIds.filter((id): id is string => typeof id === 'string' && id.length > 0)))
      : [],
    heartFinishTokens: 0,
    friendshipSeals: sanitizeFriendshipSeals(raw.friendshipSeals, raw.heartFinishTokens),
    friendGiftLastSentDate:
      typeof raw.friendGiftLastSentDate === 'string' ? raw.friendGiftLastSentDate : '',
    friendGiftStreak:
      typeof raw.friendGiftStreak === 'number' &&
      Number.isFinite(raw.friendGiftStreak) &&
      raw.friendGiftStreak >= 0
        ? Math.floor(raw.friendGiftStreak)
        : 0,
    friendGiftsSent:
      typeof raw.friendGiftsSent === 'number' &&
      Number.isFinite(raw.friendGiftsSent) &&
      raw.friendGiftsSent >= 0
        ? Math.floor(raw.friendGiftsSent)
        : 0,
    friendGiftsOpened:
      typeof raw.friendGiftsOpened === 'number' &&
      Number.isFinite(raw.friendGiftsOpened) &&
      raw.friendGiftsOpened >= 0
        ? Math.floor(raw.friendGiftsOpened)
        : 0,
    developerBadgeUnlocked: Boolean(raw.developerBadgeUnlocked),
    visibility: {
      showBio: typeof rawVis?.showBio === 'boolean' ? rawVis.showBio : defaults.showBio,
      showFeaturedCard:
        typeof rawVis?.showFeaturedCard === 'boolean'
          ? rawVis.showFeaturedCard
          : defaults.showFeaturedCard,
      showFavorites:
        typeof rawVis?.showFavorites === 'boolean'
          ? rawVis.showFavorites
          : defaults.showFavorites,
      showShowcase:
        typeof rawVis?.showShowcase === 'boolean' ? rawVis.showShowcase : defaults.showShowcase,
      showBadges: typeof rawVis?.showBadges === 'boolean' ? rawVis.showBadges : true,
      showWishlist: typeof rawVis?.showWishlist === 'boolean' ? rawVis.showWishlist : true,
      showFriendCode: Boolean(rawVis?.showFriendCode),
      discoverableInExplore: Boolean(rawVis?.discoverableInExplore),
      showInFriendsOfFriends:
        typeof rawVis?.showInFriendsOfFriends === 'boolean'
          ? rawVis.showInFriendsOfFriends
          : true,
      visibleStats,
    },
  };
}

export function resolveAvatarCard(
  profile: PlayerProfileState | undefined | null,
  cards: OwnedCardInstance[]
): OwnedCardInstance | null {
  if (!profile?.avatar) return null;
  const byInstance = cards.find((c) => c.instanceId === profile.avatar?.instanceId);
  if (byInstance) return byInstance;
  const byCardId = cards.find(
    (c) => c.cardId === profile.avatar?.cardId && c.finishId === profile.avatar?.finishId
  );
  if (byCardId) return byCardId;
  return cards.find((c) => c.cardId === profile.avatar?.cardId) ?? null;
}

export function hasPlayedDaglatro(
  daglatroProfile: DaglatroProfileState | undefined | null,
  collector: CollectorState
): boolean {
  if (daglatroProfile) {
    if (
      daglatroProfile.runsPlayed > 0 ||
      daglatroProfile.runsWon > 0 ||
      daglatroProfile.bestScore > 0 ||
      daglatroProfile.highestAnte > 1
    ) {
      return true;
    }
  }
  const ds = collector.daglatroStats;
  if (ds) {
    if (ds.runsWon > 0 || ds.bestHandScore > 0 || ds.highestAnte > 0 || ds.bossesDefeated > 0) {
      return true;
    }
  }
  return false;
}

export function computeBookPercentForSeriesList(
  seriesList: typeof NORMAL_BOOK_SERIES,
  cards: OwnedCardInstance[],
  albumSlots: Record<string, string>
): number {
  let total = 0;
  let placed = 0;
  for (const s of seriesList) {
    const sum = getBookSeriesSummary(s, cards, albumSlots);
    total += sum.total;
    placed += sum.placed;
  }
  return total > 0 ? Math.round((placed / total) * 100) : 0;
}

export interface ProfileStatEntry {
  key: ProfileStatKey;
  label: string;
  value: string;
  masked: boolean;
}

export function buildProfileStatEntry(
  key: ProfileStatKey,
  collector: CollectorState,
  stats: CollectionStats,
  daglatroProfile: DaglatroProfileState,
  daglatroPlayed: boolean,
  optimalCardsCount: number
): ProfileStatEntry {
  const def = PROFILE_STAT_DEFS.find((d) => d.key === key);
  const label = def?.label ?? key;

  if (DAGLATRO_STAT_KEYS.has(key) && !daglatroPlayed) {
    return { key, label: '???', value: '???', masked: true };
  }

  switch (key) {
    case 'uniqueCards':
      return { key, label, value: String(stats.uniqueCards), masked: false };
    case 'totalCards':
      return { key, label, value: String(collector.cards.length), masked: false };
    case 'packsOpened':
      return { key, label, value: String(collector.packsOpened), masked: false };
    case 'coins':
      return { key, label, value: collector.coins.toLocaleString('es-ES'), masked: false };
    case 'achievements':
      return { key, label, value: String(collector.unlockedAchievements.length), masked: false };
    case 'expeditions':
      return { key, label, value: String(collector.expeditionsCompleted ?? 0), masked: false };
    case 'normalBookPct': {
      const pct = computeBookPercentForSeriesList(
        NORMAL_BOOK_SERIES,
        collector.cards,
        collector.albumSlots
      );
      return { key, label, value: `${pct}%`, masked: false };
    }
    case 'pokemonBookPct': {
      const pct = computeBookPercentForSeriesList(
        POKEMON_BOOK_SERIES,
        collector.cards,
        collector.albumSlots
      );
      return { key, label, value: `${pct}%`, masked: false };
    }
    case 'finishesDiscovered':
      return {
        key,
        label,
        value: `${stats.uniqueFinishes}/${stats.totalFinishes}`,
        masked: false,
      };
    case 'optimalCards':
      return { key, label, value: String(optimalCardsCount), masked: false };
    case 'mythicCount':
      return { key, label, value: String(stats.mythicCount), masked: false };
    case 'duplicatesSold':
      return { key, label, value: String(collector.duplicatesSold), masked: false };
    case 'daglatroRunsPlayed':
      return { key, label, value: String(daglatroProfile.runsPlayed), masked: false };
    case 'daglatroRunsWon':
      return {
        key,
        label,
        value: String(Math.max(daglatroProfile.runsWon, collector.daglatroStats?.runsWon ?? 0)),
        masked: false,
      };
    case 'daglatroBestScore':
      return {
        key,
        label,
        value: Math.max(
          daglatroProfile.bestScore,
          collector.daglatroStats?.bestHandScore ?? 0
        ).toLocaleString('es-ES'),
        masked: false,
      };
    case 'daglatroHighestAnte':
      return {
        key,
        label,
        value: String(
          Math.max(daglatroProfile.highestAnte, collector.daglatroStats?.highestAnte ?? 0)
        ),
        masked: false,
      };
  }
}

const VALID_FRIENDSHIP_SEALS: readonly FriendshipSealId[] = [
  'sello-corazon',
  'sello-lazo',
  'sello-petalo',
  'sello-estelar',
];

export function sanitizeFriendshipSeals(
  rawSeals: unknown,
  legacyHeartTokens?: unknown
): Partial<Record<FriendshipSealId, number>> {
  const out: Partial<Record<FriendshipSealId, number>> = {};
  if (rawSeals && typeof rawSeals === 'object') {
    const obj = rawSeals as Record<string, unknown>;
    for (const id of VALID_FRIENDSHIP_SEALS) {
      const val = obj[id];
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        out[id] = Math.floor(val);
      }
    }
  }
  const legacy =
    typeof legacyHeartTokens === 'number' && Number.isFinite(legacyHeartTokens) && legacyHeartTokens > 0
      ? Math.floor(legacyHeartTokens)
      : 0;
  if (legacy > 0) {
    out['sello-corazon'] = (out['sello-corazon'] ?? 0) + legacy;
  }
  return out;
}
