import type {
  FinishId,
  OwnedCardInstance,
  PlayerProfileState,
  ProfileAvatarConfig,
  ProfileLightingConfig,
  ProfileStatKey,
  ProfileWishlistItem,
  ShowcaseBoardConfig,
  ShowcaseCardItem,
  ShowcaseStickerItem,
} from '../types/cards';
import { clampProfileLighting, DEFAULT_PROFILE_LIGHTING } from './profileCosmetics';
import {
  buildOwnedCardSummary,
  createEmptyReactionCounts,
  sanitizeCardIdArray,
  sanitizeReactionCounts,
  sanitizeWishlist,
  type ReactionCountsMap,
} from './profileSocialExtras';
import { sanitizeFriendGift, type FriendGiftPayload } from './friendshipHubLogic';

export const SOCIAL_INVITE_TTL_MS = 90_000;
export const MAX_SOCIAL_FRIENDS = 100;
export const MAX_PUBLIC_FAVORITES = 20;
export const MAX_PUBLIC_SHOWCASE_ITEMS = 12;
export const MAX_PUBLIC_SHOWCASE_STICKERS = 24;
export const MAX_PUBLIC_BADGES = 5;
export const MAX_PUBLIC_STATS = 24;
export const MAX_CHAT_TEXT_LEN = 360;
export const MAX_CHAT_HISTORY_PER_FRIEND = 60;
export const MAX_CHAT_FRIENDS_STORED = 40;

export interface ChatMessagePayload {
  id: string;
  fromId: string;
  toId: string;
  text: string;
  card: OwnedCardInstance | null;
  gift?: FriendGiftPayload | null;
  createdAt: number;
  senderSummary?: PublicProfileSummary;
}

export interface PublicProfileStatEntry {
  key: ProfileStatKey;
  label: string;
  value: string;
  masked: boolean;
}

export interface PublicAvatarSnapshot {
  config: ProfileAvatarConfig;
  card: OwnedCardInstance;
}

export interface PublicShowcaseSnapshot {
  config: ShowcaseBoardConfig;
  cards: OwnedCardInstance[];
}

export interface PublicProfileSnapshot {
  playerId: string;
  username: string;
  createdAt: string;
  updatedAt: number;
  avatar: PublicAvatarSnapshot | null;
  showBadges: boolean;
  equippedBadgeIds: string[];
  equippedTitleId?: string | null;
  profileThemeId?: string;
  profileFrameId?: string;
  profileLighting?: ProfileLightingConfig;
  profilePanelStyle?: 'classic' | 'theme';
  bannerCardId?: string | null;
  bannerCardOffsetY?: number | null;
  bannerCardFlipX?: boolean;
  bannerElement?: string | null;
  discoverableInExplore?: boolean;
  showFriendCode?: boolean;
  showWishlist?: boolean;
  wishlist?: ProfileWishlistItem[];
  ownedCardIds?: string[];
  duplicateCardIds?: string[];
  reactionCounts?: ReactionCountsMap;
  showBio: boolean;
  bio: string;
  showFeaturedCard: boolean;
  featuredCard: OwnedCardInstance | null;
  showFavorites: boolean;
  favoriteCards: OwnedCardInstance[];
  showShowcase: boolean;
  showcase: PublicShowcaseSnapshot | null;
  stats: PublicProfileStatEntry[];
}

export interface PublicProfileSummary {
  playerId: string;
  username: string;
  avatar: PublicAvatarSnapshot | null;
  equippedBadgeIds: string[];
  equippedTitleId?: string | null;
  showBadges: boolean;
}

export interface FriendRecord {
  playerId: string;
  online: boolean;
  lastSeenAt: number;
  addedAt: number;
  profile: PublicProfileSnapshot;
}

export interface TradeInvitePayload {
  inviteId: string;
  roomCode: string;
  from: PublicProfileSummary;
  createdAt: number;
  expiresAt: number;
}

export interface IncomingFriendNotice {
  noticeId: string;
  from: PublicProfileSummary;
  createdAt: number;
}

const FRIEND_CODE_REGEX = /^FL-[A-Z2-9]{4}-[A-Z2-9]{4}$/;
const SAFE_ID_REGEX = /^[a-zA-Z0-9._:-]{1,96}$/;
const VALID_STAT_KEYS = new Set<string>([
  'uniqueCards',
  'totalCards',
  'packsOpened',
  'coins',
  'achievements',
  'expeditions',
  'normalBookPct',
  'pokemonBookPct',
  'finishesDiscovered',
  'optimalCards',
  'mythicCount',
  'duplicatesSold',
  'daglatroRunsPlayed',
  'daglatroRunsWon',
  'daglatroBestScore',
  'daglatroHighestAnte',
]);
const VALID_SHOWCASE_MODES = new Set(['gallery', 'corkboard']);
const VALID_SHOWCASE_THEMES = new Set([
  'cork-oak',
  'linen-cream',
  'endfield-slate',
  'velvet-museum',
  'obsidian-vault',
  'blueprint-draft',
]);
const VALID_PEDESTALS = new Set(['brass', 'acrylic', 'walnut', 'endfield', 'marble']);
const VALID_CASE_STYLES = new Set(['onetouch', 'toploader', 'gold-frame', 'acrylic-float', 'bare']);
const VALID_FASTENERS = new Set([
  'pin-red',
  'pin-gold',
  'pin-yellow',
  'pin-silver',
  'washi-yellow',
  'washi-pink',
  'washi-mint',
  'washi-grid',
  'clip-brass',
  'corners-black',
  'none',
]);
const VALID_LIGHT_COLORS = new Set(['neutral', 'warm', 'gold', 'cool', 'rose', 'uv']);
const VALID_NOTE_COLORS = new Set(['butter', 'blush', 'mint', 'sky', 'lilac']);

function clampNum(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number.NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, maxLen);
}

/**
 * Normalizes user-entered friend codes like "fl abcd efgh", "FLABCDEFGH", or "fl-abcd-efgh"
 * into canonical "FL-ABCD-EFGH" format. Returns empty string if input does not contain a valid code shape.
 */
export function normalizeFriendCode(raw: string): string {
  const stripped = String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (stripped.length === 10 && stripped.startsWith('FL')) {
    const body = stripped.slice(2);
    const candidate = `FL-${body.slice(0, 4)}-${body.slice(4, 8)}`;
    return FRIEND_CODE_REGEX.test(candidate) ? candidate : '';
  }
  if (stripped.length === 8) {
    const candidate = `FL-${stripped.slice(0, 4)}-${stripped.slice(4, 8)}`;
    return FRIEND_CODE_REGEX.test(candidate) ? candidate : '';
  }
  return '';
}

export function isValidFriendCode(code: string): boolean {
  return FRIEND_CODE_REGEX.test(String(code || '').trim().toUpperCase());
}

export function formatFriendCodeDisplay(code: string): string {
  return normalizeFriendCode(code) || String(code || '').trim().toUpperCase();
}

export function formatLastSeenLabel(online: boolean, lastSeenAt: number, now = Date.now()): string {
  if (online) return 'En línea';
  if (!Number.isFinite(lastSeenAt) || lastSeenAt <= 0) return 'Desconectado';
  const diffSec = Math.max(0, Math.floor((now - lastSeenAt) / 1000));
  if (diffSec < 60) return 'Desconectado · hace un momento';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Desconectado · hace ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Desconectado · hace ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Desconectado · ayer';
  return `Desconectado · hace ${diffDays} días`;
}

export function sanitizeCardSnapshot(raw: unknown): OwnedCardInstance | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const instanceId = typeof obj.instanceId === 'string' && SAFE_ID_REGEX.test(obj.instanceId)
    ? obj.instanceId
    : '';
  const cardId = typeof obj.cardId === 'string' && SAFE_ID_REGEX.test(obj.cardId)
    ? obj.cardId
    : '';
  const finishId = typeof obj.finishId === 'string' && SAFE_ID_REGEX.test(obj.finishId)
    ? (obj.finishId as FinishId)
    : ('' as FinishId);
  if (!instanceId || !cardId || !finishId) return null;
  const serial = Math.floor(clampNum(obj.serial, 1, 9_999_999, 1));
  const pulledAt = cleanText(obj.pulledAt, 40);
  return { instanceId, cardId, finishId, serial, pulledAt };
}

function sanitizeAvatarSnapshot(raw: unknown): PublicAvatarSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const card = sanitizeCardSnapshot(obj.card);
  const cfgRaw = obj.config && typeof obj.config === 'object' ? (obj.config as Record<string, unknown>) : null;
  if (!card || !cfgRaw) return null;
  const config: ProfileAvatarConfig = {
    instanceId: card.instanceId,
    cardId: card.cardId,
    finishId: card.finishId,
    tiltX: Math.round(clampNum(cfgRaw.tiltX, -28, 28, 0) * 10) / 10,
    tiltY: Math.round(clampNum(cfgRaw.tiltY, -28, 28, 0) * 10) / 10,
    rotateZ: Math.round(clampNum(cfgRaw.rotateZ, -20, 20, 0) * 10) / 10,
    zoom: Math.round(clampNum(cfgRaw.zoom, 1, 2.8, 1.35) * 100) / 100,
    panX: Math.round(clampNum(cfgRaw.panX, -50, 50, 0) * 10) / 10,
    panY: Math.round(clampNum(cfgRaw.panY, -50, 50, 0) * 10) / 10,
  };
  return { config, card };
}

function sanitizeShowcaseItem(raw: unknown): ShowcaseCardItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const instanceId = typeof obj.instanceId === 'string' && SAFE_ID_REGEX.test(obj.instanceId)
    ? obj.instanceId
    : '';
  if (!instanceId) return null;
  const caseStyle = typeof obj.caseStyle === 'string' && VALID_CASE_STYLES.has(obj.caseStyle)
    ? (obj.caseStyle as ShowcaseCardItem['caseStyle'])
    : 'onetouch';
  const fastener = typeof obj.fastener === 'string' && VALID_FASTENERS.has(obj.fastener)
    ? (obj.fastener as ShowcaseCardItem['fastener'])
    : 'none';
  return {
    instanceId,
    caseStyle,
    fastener,
    x: clampNum(obj.x, 0, 100, 50),
    y: clampNum(obj.y, 0, 100, 50),
    rotate: clampNum(obj.rotate, -25, 25, 0),
    scale: clampNum(obj.scale, 0.65, 1.4, 1),
    tiltX: clampNum(obj.tiltX, -24, 24, 0),
    tiltY: clampNum(obj.tiltY, -24, 24, 0),
    zIndex: Math.floor(clampNum(obj.zIndex, 0, 100, 1)),
    caption: cleanText(obj.caption, 60) || undefined,
  };
}

function sanitizeShowcaseSticker(raw: unknown): ShowcaseStickerItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && SAFE_ID_REGEX.test(obj.id) ? obj.id : '';
  const stickerId = typeof obj.stickerId === 'string' && SAFE_ID_REGEX.test(obj.stickerId)
    ? obj.stickerId
    : '';
  if (!id || !stickerId) return null;
  const color = typeof obj.color === 'string' && VALID_NOTE_COLORS.has(obj.color)
    ? (obj.color as ShowcaseStickerItem['color'])
    : undefined;
  return {
    id,
    stickerId,
    x: clampNum(obj.x, 0, 100, 50),
    y: clampNum(obj.y, 0, 100, 50),
    rotate: clampNum(obj.rotate, -35, 35, 0),
    scale: clampNum(obj.scale, 0.5, 1.8, 1),
    zIndex: Math.floor(clampNum(obj.zIndex, 0, 100, 1)),
    text: cleanText(obj.text, 120) || undefined,
    color,
  };
}

function sanitizeShowcaseSnapshot(raw: unknown): PublicShowcaseSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const cfgRaw = obj.config && typeof obj.config === 'object' ? (obj.config as Record<string, unknown>) : null;
  if (!cfgRaw) return null;

  const cards: OwnedCardInstance[] = [];
  const seenCardIds = new Set<string>();
  if (Array.isArray(obj.cards)) {
    for (const entry of obj.cards.slice(0, MAX_PUBLIC_SHOWCASE_ITEMS)) {
      const snap = sanitizeCardSnapshot(entry);
      if (snap && !seenCardIds.has(snap.instanceId)) {
        seenCardIds.add(snap.instanceId);
        cards.push(snap);
      }
    }
  }

  const items: ShowcaseCardItem[] = [];
  if (Array.isArray(cfgRaw.items)) {
    for (const entry of cfgRaw.items.slice(0, MAX_PUBLIC_SHOWCASE_ITEMS)) {
      const item = sanitizeShowcaseItem(entry);
      if (item && seenCardIds.has(item.instanceId)) {
        items.push(item);
      }
    }
  }

  const stickers: ShowcaseStickerItem[] = [];
  if (Array.isArray(cfgRaw.stickers)) {
    for (const entry of cfgRaw.stickers.slice(0, MAX_PUBLIC_SHOWCASE_STICKERS)) {
      const st = sanitizeShowcaseSticker(entry);
      if (st) stickers.push(st);
    }
  }

  const lightingRaw =
    cfgRaw.lighting && typeof cfgRaw.lighting === 'object'
      ? (cfgRaw.lighting as Record<string, unknown>)
      : {};

  const config: ShowcaseBoardConfig = {
    mode: typeof cfgRaw.mode === 'string' && VALID_SHOWCASE_MODES.has(cfgRaw.mode)
      ? (cfgRaw.mode as ShowcaseBoardConfig['mode'])
      : 'gallery',
    theme: typeof cfgRaw.theme === 'string' && VALID_SHOWCASE_THEMES.has(cfgRaw.theme)
      ? (cfgRaw.theme as ShowcaseBoardConfig['theme'])
      : 'endfield-slate',
    pedestal: typeof cfgRaw.pedestal === 'string' && VALID_PEDESTALS.has(cfgRaw.pedestal)
      ? (cfgRaw.pedestal as ShowcaseBoardConfig['pedestal'])
      : 'endfield',
    plaqueTitle: cleanText(cfgRaw.plaqueTitle, 60),
    plaqueSubtitle: cleanText(cfgRaw.plaqueSubtitle, 80),
    showPlaque: Boolean(cfgRaw.showPlaque),
    globalTiltX: clampNum(cfgRaw.globalTiltX, -22, 22, 0),
    globalTiltY: clampNum(cfgRaw.globalTiltY, -22, 22, 0),
    showStrings: Boolean(cfgRaw.showStrings),
    snapToGrid: Boolean(cfgRaw.snapToGrid),
    lighting: {
      x: clampNum(lightingRaw.x, 0, 100, 50),
      y: clampNum(lightingRaw.y, 0, 100, 30),
      color: typeof lightingRaw.color === 'string' && VALID_LIGHT_COLORS.has(lightingRaw.color)
        ? (lightingRaw.color as ShowcaseBoardConfig['lighting']['color'])
        : 'neutral',
      intensity: clampNum(lightingRaw.intensity, 0, 100, 50),
      lightsOff: Boolean(lightingRaw.lightsOff),
    },
    items,
    stickers,
  };

  return { config, cards };
}

export function sanitizePublicProfileSnapshot(raw: unknown): PublicProfileSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const playerId = normalizeFriendCode(typeof obj.playerId === 'string' ? obj.playerId : '');
  if (!playerId) return null;

  const username = cleanText(obj.username, 24).trim() || 'Coleccionista';
  const createdAt = cleanText(obj.createdAt, 40) || new Date().toISOString();
  const updatedAt = Number.isFinite(obj.updatedAt) ? Math.floor(obj.updatedAt as number) : Date.now();
  const avatar = sanitizeAvatarSnapshot(obj.avatar);

  const showBadges = obj.showBadges !== false;
  const equippedBadgeIds = showBadges && Array.isArray(obj.equippedBadgeIds)
    ? Array.from(
        new Set(
          obj.equippedBadgeIds
            .filter((id): id is string => typeof id === 'string' && SAFE_ID_REGEX.test(id))
        )
      ).slice(0, MAX_PUBLIC_BADGES)
    : [];

  const showBio = Boolean(obj.showBio);
  const bio = showBio ? cleanText(obj.bio, 200) : '';

  const showFeaturedCard = Boolean(obj.showFeaturedCard);
  const featuredCard = showFeaturedCard ? sanitizeCardSnapshot(obj.featuredCard) : null;

  const showFavorites = Boolean(obj.showFavorites);
  const favoriteCards: OwnedCardInstance[] = [];
  if (showFavorites && Array.isArray(obj.favoriteCards)) {
    const seenFav = new Set<string>();
    for (const entry of obj.favoriteCards.slice(0, MAX_PUBLIC_FAVORITES)) {
      const snap = sanitizeCardSnapshot(entry);
      if (snap && !seenFav.has(snap.instanceId)) {
        seenFav.add(snap.instanceId);
        favoriteCards.push(snap);
      }
    }
  }

  const showShowcase = Boolean(obj.showShowcase);
  const showcase = showShowcase ? sanitizeShowcaseSnapshot(obj.showcase) : null;

  const stats: PublicProfileStatEntry[] = [];
  if (Array.isArray(obj.stats)) {
    const seenKeys = new Set<string>();
    for (const rawStat of obj.stats.slice(0, MAX_PUBLIC_STATS)) {
      if (!rawStat || typeof rawStat !== 'object') continue;
      const sObj = rawStat as Record<string, unknown>;
      const key = typeof sObj.key === 'string' && VALID_STAT_KEYS.has(sObj.key)
        ? (sObj.key as ProfileStatKey)
        : null;
      if (!key || seenKeys.has(key)) continue;
      seenKeys.add(key);
      const masked = Boolean(sObj.masked);
      stats.push({
        key,
        label: masked ? '???' : cleanText(sObj.label, 40),
        value: masked ? '???' : cleanText(sObj.value, 32),
        masked,
      });
    }
  }

  const equippedTitleId =
    typeof obj.equippedTitleId === 'string' && SAFE_ID_REGEX.test(obj.equippedTitleId)
      ? obj.equippedTitleId
      : null;
  const profileThemeId =
    typeof obj.profileThemeId === 'string' && SAFE_ID_REGEX.test(obj.profileThemeId)
      ? obj.profileThemeId
      : 'folio-tactical';
  const profileFrameId =
    typeof obj.profileFrameId === 'string' && SAFE_ID_REGEX.test(obj.profileFrameId)
      ? obj.profileFrameId
      : 'tactical';
  const profileLighting = clampProfileLighting(obj.profileLighting);
  const profilePanelStyle: 'classic' | 'theme' = obj.profilePanelStyle === 'classic' ? 'classic' : 'theme';
  const bannerCardId =
    typeof obj.bannerCardId === 'string' && SAFE_ID_REGEX.test(obj.bannerCardId)
      ? obj.bannerCardId
      : null;
  const bannerCardOffsetY =
    typeof obj.bannerCardOffsetY === 'number' && Number.isFinite(obj.bannerCardOffsetY)
      ? Math.min(100, Math.max(0, Math.round(obj.bannerCardOffsetY)))
      : null;
  const bannerCardFlipX = Boolean(obj.bannerCardFlipX);
  const bannerElement =
    typeof obj.bannerElement === 'string' && SAFE_ID_REGEX.test(obj.bannerElement)
      ? obj.bannerElement
      : null;
  const discoverableInExplore = Boolean(obj.discoverableInExplore);
  const showFriendCode = Boolean(obj.showFriendCode);
  const showWishlist = obj.showWishlist !== false;
  const wishlist = showWishlist ? sanitizeWishlist(obj.wishlist) : [];
  const ownedCardIds = sanitizeCardIdArray(obj.ownedCardIds);
  const duplicateCardIds = sanitizeCardIdArray(obj.duplicateCardIds);
  const reactionCounts = sanitizeReactionCounts(obj.reactionCounts);

  return {
    playerId,
    username,
    createdAt,
    updatedAt,
    avatar,
    showBadges,
    equippedBadgeIds,
    equippedTitleId,
    profileThemeId,
    profileFrameId,
    profileLighting,
    profilePanelStyle,
    bannerCardId,
    bannerCardOffsetY,
    bannerCardFlipX,
    bannerElement,
    discoverableInExplore,
    showFriendCode,
    showWishlist,
    wishlist,
    ownedCardIds,
    duplicateCardIds,
    reactionCounts,
    showBio,
    bio,
    showFeaturedCard,
    featuredCard,
    showFavorites,
    favoriteCards,
    showShowcase,
    showcase,
    stats,
  };
}

export function extractPublicProfileSummary(
  snapshot: PublicProfileSnapshot
): PublicProfileSummary {
  return {
    playerId: snapshot.playerId,
    username: snapshot.username,
    avatar: snapshot.avatar,
    equippedBadgeIds: snapshot.showBadges ? snapshot.equippedBadgeIds : [],
    equippedTitleId: snapshot.equippedTitleId ?? null,
    showBadges: snapshot.showBadges,
  };
}

export function sanitizePublicProfileSummary(raw: unknown): PublicProfileSummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const playerId = normalizeFriendCode(typeof obj.playerId === 'string' ? obj.playerId : '');
  if (!playerId) return null;
  const showBadges = obj.showBadges !== false;
  return {
    playerId,
    username: cleanText(obj.username, 24).trim() || 'Coleccionista',
    avatar: sanitizeAvatarSnapshot(obj.avatar),
    showBadges,
    equippedTitleId:
      typeof obj.equippedTitleId === 'string' && SAFE_ID_REGEX.test(obj.equippedTitleId)
        ? obj.equippedTitleId
        : null,
    equippedBadgeIds: showBadges && Array.isArray(obj.equippedBadgeIds)
      ? Array.from(
          new Set(
            obj.equippedBadgeIds.filter(
              (id): id is string => typeof id === 'string' && SAFE_ID_REGEX.test(id)
            )
          )
        ).slice(0, MAX_PUBLIC_BADGES)
      : [],
  };
}

export interface BuildPublicProfileSnapshotInput {
  profile: PlayerProfileState;
  cards: OwnedCardInstance[];
  avatarCard: OwnedCardInstance | null;
  favoriteCardInstanceIds: string[];
  showcaseConfig: ShowcaseBoardConfig;
  unlockedBadgeIds: Set<string>;
  unlockedTitleIds?: Set<string>;
  reactionCounts?: ReactionCountsMap;
  statEntries: PublicProfileStatEntry[];
  now?: number;
}

/**
 * Serializes a collector's profile into a visibility-filtered public snapshot.
 * Private/disabled sections and hidden stats are omitted before leaving the client.
 */
export function buildPublicProfileSnapshot(
  input: BuildPublicProfileSnapshotInput
): PublicProfileSnapshot {
  const {
    profile,
    cards,
    avatarCard,
    favoriteCardInstanceIds,
    showcaseConfig,
    unlockedBadgeIds,
    unlockedTitleIds,
    reactionCounts,
    statEntries,
    now = Date.now(),
  } = input;

  const cardById = new Map<string, OwnedCardInstance>();
  for (const c of cards) {
    cardById.set(c.instanceId, c);
  }

  const showBadges = profile.visibility.showBadges !== false;
  const equippedBadgeIds = showBadges
    ? (Array.isArray(profile.equippedBadgeIds) ? profile.equippedBadgeIds : [])
        .filter((id) => unlockedBadgeIds.has(id))
        .slice(0, MAX_PUBLIC_BADGES)
    : [];

  const rawTitleId = profile.equippedTitleId ?? null;
  const equippedTitleId =
    rawTitleId && (!unlockedTitleIds || unlockedTitleIds.has(rawTitleId)) ? rawTitleId : null;
  const showWishlist = profile.visibility.showWishlist !== false;
  const ownedSummary = buildOwnedCardSummary(cards);

  const showBio = Boolean(profile.visibility.showBio);
  const showFeaturedCard = Boolean(profile.visibility.showFeaturedCard);
  const featuredCard =
    showFeaturedCard && profile.featuredCardInstanceId
      ? cardById.get(profile.featuredCardInstanceId) ?? null
      : null;

  const showFavorites = Boolean(profile.visibility.showFavorites);
  const favoriteCards: OwnedCardInstance[] = [];
  if (showFavorites) {
    const seen = new Set<string>();
    for (const id of favoriteCardInstanceIds) {
      if (seen.has(id)) continue;
      const inst = cardById.get(id);
      if (inst) {
        seen.add(id);
        favoriteCards.push(inst);
        if (favoriteCards.length >= MAX_PUBLIC_FAVORITES) break;
      }
    }
  }

  const showShowcase = Boolean(profile.visibility.showShowcase);
  let showcase: PublicShowcaseSnapshot | null = null;
  if (showShowcase) {
    const items = showcaseConfig.items.slice(0, MAX_PUBLIC_SHOWCASE_ITEMS);
    const refCards: OwnedCardInstance[] = [];
    const seen = new Set<string>();
    for (const item of items) {
      const inst = cardById.get(item.instanceId);
      if (inst && !seen.has(inst.instanceId)) {
        seen.add(inst.instanceId);
        refCards.push(inst);
      }
    }
    showcase = {
      config: {
        ...showcaseConfig,
        items: items.filter((item) => seen.has(item.instanceId)),
        stickers: showcaseConfig.stickers.slice(0, MAX_PUBLIC_SHOWCASE_STICKERS),
      },
      cards: refCards,
    };
  }

  const visibleStats = statEntries
    .filter((entry) => Boolean(profile.visibility.visibleStats[entry.key]))
    .slice(0, MAX_PUBLIC_STATS)
    .map((entry) => ({
      key: entry.key,
      label: entry.masked ? '???' : entry.label,
      value: entry.masked ? '???' : entry.value,
      masked: entry.masked,
    }));

  const rawSnapshot: PublicProfileSnapshot = {
    playerId: normalizeFriendCode(profile.playerId) || profile.playerId,
    username: profile.username,
    createdAt: profile.createdAt,
    updatedAt: now,
    avatar:
      profile.avatar && avatarCard
        ? {
            config: {
              ...profile.avatar,
              instanceId: avatarCard.instanceId,
              cardId: avatarCard.cardId,
              finishId: avatarCard.finishId,
            },
            card: avatarCard,
          }
        : null,
    showBadges,
    equippedBadgeIds,
    equippedTitleId,
    profileThemeId: profile.profileThemeId ?? 'folio-tactical',
    profileFrameId: profile.profileFrameId ?? 'tactical',
    profileLighting: clampProfileLighting(profile.profileLighting ?? DEFAULT_PROFILE_LIGHTING),
    profilePanelStyle: profile.profilePanelStyle === 'classic' ? 'classic' : 'theme',
    bannerCardId: profile.bannerCardId ?? null,
    bannerCardOffsetY:
      typeof profile.bannerCardOffsetY === 'number' && Number.isFinite(profile.bannerCardOffsetY)
        ? Math.min(100, Math.max(0, Math.round(profile.bannerCardOffsetY)))
        : null,
    bannerCardFlipX: Boolean(profile.bannerCardFlipX),
    bannerElement: profile.bannerElement ?? null,
    discoverableInExplore: Boolean(profile.visibility.discoverableInExplore),
    showFriendCode: Boolean(profile.visibility.showFriendCode),
    showWishlist,
    wishlist: showWishlist ? sanitizeWishlist(profile.wishlist) : [],
    ownedCardIds: ownedSummary.ownedCardIds,
    duplicateCardIds: ownedSummary.duplicateCardIds,
    reactionCounts: reactionCounts ? sanitizeReactionCounts(reactionCounts) : createEmptyReactionCounts(),
    showBio,
    bio: showBio ? profile.bio : '',
    showFeaturedCard,
    featuredCard,
    showFavorites,
    favoriteCards,
    showShowcase,
    showcase,
    stats: visibleStats,
  };

  return sanitizePublicProfileSnapshot(rawSnapshot) ?? rawSnapshot;
}

export function sortFriendsByPresence(friends: FriendRecord[]): FriendRecord[] {
  return [...friends].sort((a, b) => {
    if (a.online !== b.online) return a.online ? -1 : 1;
    if (a.online && b.online) {
      return a.profile.username.localeCompare(b.profile.username, 'es');
    }
    if (a.lastSeenAt !== b.lastSeenAt) return b.lastSeenAt - a.lastSeenAt;
    return a.profile.username.localeCompare(b.profile.username, 'es');
  });
}

export function resolveSocialWsUrl(
  locationLike: { protocol: string; host: string },
  configuredTradeWsUrl?: string
): string {
  const custom = configuredTradeWsUrl?.trim();
  if (custom) {
    try {
      const parsed = new URL(custom);
      parsed.pathname = parsed.pathname.replace(/\/ws\/trade\/?$/i, '/ws/social');
      if (!parsed.pathname.endsWith('/ws/social')) {
        parsed.pathname = '/ws/social';
      }
      return parsed.toString();
    } catch {
      // Fallback to same-origin
    }
  }
  const proto = locationLike.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${locationLike.host}/ws/social`;
}

export function canUseSocialWs(hostname: string, configuredTradeWsUrl?: string): boolean {
  if (configuredTradeWsUrl && configuredTradeWsUrl.trim().length > 0) {
    return true;
  }
  const normalized = (hostname || '').trim().toLowerCase();
  return (
    normalized === 'localhost' ||
    normalized === '127.0.0.1' ||
    normalized === '[::1]' ||
    normalized.endsWith('.run.app')
  );
}

export function isInviteExpired(invite: TradeInvitePayload, now = Date.now()): boolean {
  return !Number.isFinite(invite.expiresAt) || now >= invite.expiresAt;
}

export function upsertFriendRecord(list: FriendRecord[], incoming: FriendRecord): FriendRecord[] {
  const idx = list.findIndex((f) => f.playerId === incoming.playerId);
  if (idx === -1) {
    return sortFriendsByPresence([...list, incoming]);
  }
  const next = [...list];
  next[idx] = {
    ...next[idx],
    ...incoming,
    addedAt: next[idx].addedAt || incoming.addedAt,
  };
  return sortFriendsByPresence(next);
}

export function removeFriendRecord(list: FriendRecord[], playerId: string): FriendRecord[] {
  const normalized = normalizeFriendCode(playerId) || playerId;
  return list.filter((f) => f.playerId !== normalized);
}

export function updateFriendPresenceInList(
  list: FriendRecord[],
  playerId: string,
  online: boolean,
  lastSeenAt: number
): FriendRecord[] {
  const normalized = normalizeFriendCode(playerId) || playerId;
  const idx = list.findIndex((f) => f.playerId === normalized);
  if (idx === -1) return list;
  const next = [...list];
  next[idx] = {
    ...next[idx],
    online,
    lastSeenAt,
  };
  return sortFriendsByPresence(next);
}

/**
 * Validates and sanitizes an incoming or persisted chat message.
 * Shared cards are strictly snapshots for admiring only — never ownership transfers.
 */
export function sanitizeChatMessage(raw: unknown): ChatMessagePayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && SAFE_ID_REGEX.test(obj.id) ? obj.id : '';
  const fromId = normalizeFriendCode(typeof obj.fromId === 'string' ? obj.fromId : '');
  const toId = normalizeFriendCode(typeof obj.toId === 'string' ? obj.toId : '');
  if (!id || !fromId || !toId || fromId === toId) return null;

  const text = cleanText(obj.text, MAX_CHAT_TEXT_LEN).trim();
  const card = obj.card ? sanitizeCardSnapshot(obj.card) : null;
  const gift = obj.gift ? sanitizeFriendGift(obj.gift) : null;
  // Reject empty messages that have neither text, card snapshot, nor gift pack
  if (!text && !card && !gift) return null;

  const rawTs = typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
    ? Math.floor(obj.createdAt)
    : Date.now();
  const maxFuture = Date.now() + 5 * 60_000;
  const createdAt = Math.min(maxFuture, Math.max(0, rawTs));

  const senderSummary = obj.senderSummary
    ? sanitizePublicProfileSummary(obj.senderSummary) ?? undefined
    : undefined;

  return {
    id,
    fromId,
    toId,
    text,
    card,
    ...(gift ? { gift } : {}),
    createdAt,
    ...(senderSummary ? { senderSummary } : {}),
  };
}

/**
 * Appends a chat message into a friend's history list, deduplicating by message ID,
 * keeping chronological order, and capping length to MAX_CHAT_HISTORY_PER_FRIEND.
 */
export function appendChatMessage(
  history: Record<string, ChatMessagePayload[]>,
  peerId: string,
  message: ChatMessagePayload
): Record<string, ChatMessagePayload[]> {
  const cleanPeer = normalizeFriendCode(peerId);
  if (!cleanPeer) return history;
  const current = history[cleanPeer] ?? [];
  if (current.some((m) => m.id === message.id)) {
    return history;
  }
  const merged = [...current, message]
    .sort((a, b) => a.createdAt - b.createdAt)
    .slice(-MAX_CHAT_HISTORY_PER_FRIEND);

  const next: Record<string, ChatMessagePayload[]> = {
    ...history,
    [cleanPeer]: merged,
  };

  // Cap number of stored friend conversations by keeping the most recently active ones
  const keys = Object.keys(next);
  if (keys.length > MAX_CHAT_FRIENDS_STORED) {
    keys.sort((a, b) => {
      const aLast = next[a][next[a].length - 1]?.createdAt ?? 0;
      const bLast = next[b][next[b].length - 1]?.createdAt ?? 0;
      return bLast - aLast;
    });
    for (const staleKey of keys.slice(MAX_CHAT_FRIENDS_STORED)) {
      delete next[staleKey];
    }
  }
  return next;
}

export function sanitizeChatHistoryMap(raw: unknown): Record<string, ChatMessagePayload[]> {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const out: Record<string, ChatMessagePayload[]> = {};
  for (const [key, value] of Object.entries(obj)) {
    const peerId = normalizeFriendCode(key);
    if (!peerId || !Array.isArray(value)) continue;
    const seen = new Set<string>();
    const cleanList: ChatMessagePayload[] = [];
    for (const entry of value.slice(-(MAX_CHAT_HISTORY_PER_FRIEND * 2))) {
      const msg = sanitizeChatMessage(entry);
      if (msg && !seen.has(msg.id)) {
        seen.add(msg.id);
        cleanList.push(msg);
      }
    }
    if (cleanList.length > 0) {
      cleanList.sort((a, b) => a.createdAt - b.createdAt);
      out[peerId] = cleanList.slice(-MAX_CHAT_HISTORY_PER_FRIEND);
    }
  }
  return out;
}

export type RecommendedFriendSource =
  | 'added_you'
  | 'gift'
  | 'chat'
  | 'coop'
  | 'guestbook'
  | 'reaction';

export interface RecommendedFriendEntry {
  playerId: string;
  summary: PublicProfileSummary;
  source: RecommendedFriendSource;
  createdAt: number;
  note?: string;
}

export const MAX_RECOMMENDED_FRIENDS = 50;

const RECOMMENDED_SOURCE_PRIORITY: Record<RecommendedFriendSource, number> = {
  added_you: 6,
  gift: 5,
  chat: 4,
  coop: 3,
  guestbook: 2,
  reaction: 1,
};

const VALID_RECOMMENDED_SOURCES = new Set<RecommendedFriendSource>([
  'added_you',
  'gift',
  'chat',
  'coop',
  'guestbook',
  'reaction',
]);

function summaryRichnessScore(summary: PublicProfileSummary): number {
  let score = 0;
  if (summary.username && summary.username !== 'Coleccionista') score += 1;
  if (summary.equippedBadgeIds.length > 0) score += 1;
  if (summary.equippedTitleId) score += 2;
  if (summary.avatar) score += 4;
  return score;
}

export function isRecommendedSummaryIncomplete(summary: PublicProfileSummary): boolean {
  return (
    !summary.avatar &&
    summary.equippedBadgeIds.length === 0 &&
    !summary.equippedTitleId
  );
}

function pickBestSummary(
  first: PublicProfileSummary,
  second: PublicProfileSummary,
  preferSecondOnTie: boolean
): PublicProfileSummary {
  const firstScore = summaryRichnessScore(first);
  const secondScore = summaryRichnessScore(second);
  if (secondScore > firstScore) return second;
  if (firstScore > secondScore) return first;
  return preferSecondOnTie ? second : first;
}

export function sanitizeRecommendedFriend(
  raw: unknown,
  ownPlayerId?: string
): RecommendedFriendEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const summary = sanitizePublicProfileSummary(obj.summary);
  if (!summary) return null;
  const ownClean = ownPlayerId ? normalizeFriendCode(ownPlayerId) : '';
  if (ownClean && summary.playerId === ownClean) return null;
  const rawSource = typeof obj.source === 'string' ? (obj.source as RecommendedFriendSource) : 'added_you';
  const source: RecommendedFriendSource = VALID_RECOMMENDED_SOURCES.has(rawSource)
    ? rawSource
    : 'added_you';
  const rawTs =
    typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
      ? Math.floor(obj.createdAt)
      : Date.now();
  const createdAt = Math.min(Date.now() + 5 * 60_000, Math.max(0, rawTs));
  const note = typeof obj.note === 'string' ? cleanText(obj.note, 90) : '';
  return {
    playerId: summary.playerId,
    summary,
    source,
    createdAt,
    ...(note ? { note } : {}),
  };
}

export function upsertRecommendedFriend(
  list: readonly RecommendedFriendEntry[],
  entry: RecommendedFriendEntry
): RecommendedFriendEntry[] {
  const existing = list.find((item) => item.playerId === entry.playerId);
  let chosen = entry;
  if (existing) {
    const existingPri = RECOMMENDED_SOURCE_PRIORITY[existing.source];
    const incomingPri = RECOMMENDED_SOURCE_PRIORITY[entry.source];
    const preferIncomingByTime = entry.createdAt >= existing.createdAt;
    const bestSummary = pickBestSummary(existing.summary, entry.summary, preferIncomingByTime);
    if (existingPri > incomingPri) {
      chosen = {
        ...existing,
        summary: bestSummary,
        note: existing.note ?? entry.note,
      };
    } else if (incomingPri > existingPri) {
      chosen = {
        ...entry,
        summary: bestSummary,
        note: entry.note ?? existing.note,
      };
    } else {
      chosen = {
        ...(preferIncomingByTime ? entry : existing),
        summary: bestSummary,
        note: preferIncomingByTime ? (entry.note ?? existing.note) : (existing.note ?? entry.note),
      };
    }
  }
  const next = [chosen, ...list.filter((item) => item.playerId !== entry.playerId)];
  next.sort((a, b) => {
    const priDiff = RECOMMENDED_SOURCE_PRIORITY[b.source] - RECOMMENDED_SOURCE_PRIORITY[a.source];
    if (priDiff !== 0) return priDiff;
    return b.createdAt - a.createdAt;
  });
  return next.slice(0, MAX_RECOMMENDED_FRIENDS);
}

export function mergeRecommendedFriends(
  stored: readonly RecommendedFriendEntry[],
  extraCandidates: readonly RecommendedFriendEntry[],
  existingFriendIds: ReadonlySet<string>,
  dismissedIds: ReadonlySet<string>,
  ownPlayerId?: string,
  hydratedSummaries?: Readonly<Record<string, PublicProfileSummary>>
): RecommendedFriendEntry[] {
  const ownClean = ownPlayerId ? normalizeFriendCode(ownPlayerId) : '';
  const applyHydration = (item: RecommendedFriendEntry): RecommendedFriendEntry => {
    const hydrated = hydratedSummaries?.[item.playerId];
    if (!hydrated) return item;
    return {
      ...item,
      summary: pickBestSummary(item.summary, hydrated, true),
    };
  };
  let merged: RecommendedFriendEntry[] = [];
  for (const item of stored) {
    if (item.playerId === ownClean) continue;
    if (existingFriendIds.has(item.playerId) || dismissedIds.has(item.playerId)) continue;
    merged = upsertRecommendedFriend(merged, applyHydration(item));
  }
  for (const item of extraCandidates) {
    if (item.playerId === ownClean) continue;
    if (existingFriendIds.has(item.playerId) || dismissedIds.has(item.playerId)) continue;
    merged = upsertRecommendedFriend(merged, applyHydration(item));
  }
  return merged;
}


