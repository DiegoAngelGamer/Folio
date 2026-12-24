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

export const CHAT_QUICK_REACTION_EMOJIS = [
  '❤️',
  '😂',
  '😮',
  '😢',
  '🔥',
  '👏',
  '🎉',
  '👍',
] as const;

export const CHAT_EXTRA_REACTION_EMOJIS = [
  '😍',
  '🥰',
  '✨',
  '💀',
  '😭',
  '🙏',
  '💯',
  '👑',
  '🤩',
  '😎',
  '🤔',
  '👀',
  '🤝',
  '🥳',
  '🌟',
  '💎',
] as const;

export const CHAT_ALLOWED_REACTION_EMOJIS = new Set<string>([
  ...CHAT_QUICK_REACTION_EMOJIS,
  ...CHAT_EXTRA_REACTION_EMOJIS,
]);

export interface ChatMessageReactionEvent {
  messageId: string;
  targetCode: string;
  fromId: string;
  emoji: string; // empty string removes the sender's reaction
  updatedAt: number;
}

export interface ChatMessagePayload {
  id: string;
  fromId: string;
  toId: string;
  text: string;
  card: OwnedCardInstance | null;
  gift?: FriendGiftPayload | null;
  createdAt: number;
  senderSummary?: PublicProfileSummary;
  reactions?: Record<string, string>; // key: playerId (FL-XXXX-XXXX), value: emoji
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
  showInFriendsOfFriends?: boolean;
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
  const showInFriendsOfFriends = obj.showInFriendsOfFriends !== false;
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
    showInFriendsOfFriends,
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
    showInFriendsOfFriends: profile.visibility.showInFriendsOfFriends !== false,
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
  const reactions = sanitizeChatReactionsMap(obj.reactions);

  return {
    id,
    fromId,
    toId,
    text,
    card,
    ...(gift ? { gift } : {}),
    createdAt,
    ...(senderSummary ? { senderSummary } : {}),
    ...(reactions ? { reactions } : {}),
  };
}

export function sanitizeChatReactionEmoji(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  return CHAT_ALLOWED_REACTION_EMOJIS.has(trimmed) ? trimmed : '';
}

export function sanitizeChatReactionsMap(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const out: Record<string, string> = {};
  let count = 0;
  for (const [rawPid, rawEmoji] of Object.entries(obj)) {
    const pid = normalizeFriendCode(rawPid);
    const emoji = sanitizeChatReactionEmoji(rawEmoji);
    if (!pid || !emoji) continue;
    out[pid] = emoji;
    count += 1;
    if (count >= 20) break;
  }
  return count > 0 ? out : undefined;
}

export function sanitizeChatReactionEvent(raw: unknown): ChatMessageReactionEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const messageId =
    typeof obj.messageId === 'string' && SAFE_ID_REGEX.test(obj.messageId) ? obj.messageId : '';
  const targetCode = normalizeFriendCode(typeof obj.targetCode === 'string' ? obj.targetCode : '');
  const fromId = normalizeFriendCode(typeof obj.fromId === 'string' ? obj.fromId : '');
  if (!messageId || !targetCode || !fromId || targetCode === fromId) return null;
  const rawEmoji = typeof obj.emoji === 'string' ? obj.emoji.trim() : '';
  const emoji = rawEmoji === '' ? '' : sanitizeChatReactionEmoji(rawEmoji);
  if (rawEmoji !== '' && !emoji) return null;
  const rawTs =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
      ? Math.floor(obj.updatedAt)
      : Date.now();
  const maxFuture = Date.now() + 5 * 60_000;
  const updatedAt = Math.min(maxFuture, Math.max(0, rawTs));
  return { messageId, targetCode, fromId, emoji, updatedAt };
}

/**
 * Sets or removes (when emoji is '') a user's emoji reaction on a specific message in chat history.
 * Returns the original history reference if the message is absent or the reaction is unchanged.
 */
export function applyChatMessageReaction(
  history: Record<string, ChatMessagePayload[]>,
  peerId: string,
  messageId: string,
  fromId: string,
  rawEmoji: string
): Record<string, ChatMessagePayload[]> {
  const cleanPeer = normalizeFriendCode(peerId);
  const cleanFrom = normalizeFriendCode(fromId);
  if (!cleanPeer || !cleanFrom || !messageId) return history;
  const list = history[cleanPeer];
  if (!Array.isArray(list) || list.length === 0) return history;
  const idx = list.findIndex((m) => m.id === messageId);
  if (idx === -1) return history;

  const emoji = rawEmoji === '' ? '' : sanitizeChatReactionEmoji(rawEmoji);
  if (rawEmoji !== '' && !emoji) return history;

  const msg = list[idx];
  const currentMap = msg.reactions ?? {};
  const prevEmoji = currentMap[cleanFrom] ?? '';
  if (prevEmoji === emoji) return history;

  const nextMap: Record<string, string> = { ...currentMap };
  if (emoji === '') {
    delete nextMap[cleanFrom];
  } else {
    nextMap[cleanFrom] = emoji;
  }

  const nextMsg: ChatMessagePayload = { ...msg };
  if (Object.keys(nextMap).length > 0) {
    nextMsg.reactions = nextMap;
  } else {
    delete nextMsg.reactions;
  }

  const nextList = [...list];
  nextList[idx] = nextMsg;
  return {
    ...history,
    [cleanPeer]: nextList,
  };
}

export interface GroupedMessageReaction {
  emoji: string;
  count: number;
  mine: boolean;
}

export function groupMessageReactions(
  reactions: Readonly<Record<string, string>> | undefined,
  myPlayerId: string
): GroupedMessageReaction[] {
  if (!reactions) return [];
  const cleanMe = normalizeFriendCode(myPlayerId);
  const byEmoji = new Map<string, { count: number; mine: boolean }>();
  for (const [rawPid, rawEmoji] of Object.entries(reactions)) {
    const emoji = sanitizeChatReactionEmoji(rawEmoji);
    if (!emoji) continue;
    const pid = normalizeFriendCode(rawPid);
    const entry = byEmoji.get(emoji) ?? { count: 0, mine: false };
    entry.count += 1;
    if (cleanMe && pid === cleanMe) entry.mine = true;
    byEmoji.set(emoji, entry);
  }
  return Array.from(byEmoji.entries())
    .map(([emoji, data]) => ({ emoji, count: data.count, mine: data.mine }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      if (a.mine !== b.mine) return a.mine ? -1 : 1;
      return 0;
    });
}

export function compareChatMessages(a: ChatMessagePayload, b: ChatMessagePayload): number {
  if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
  return a.id.localeCompare(b.id);
}

/**
 * Appends a chat message into a friend's history list, deduplicating by message ID,
 * keeping chronological order, and capping length to MAX_CHAT_HISTORY_PER_FRIEND.
 * When `options.preserveCausalOrder` is true (live incoming/outgoing messages),
 * the effective timestamp is anchored against local arrival time and the last
 * message in the thread so clock skew between peers never scrambles message order.
 */
export function appendChatMessage(
  history: Record<string, ChatMessagePayload[]>,
  peerId: string,
  message: ChatMessagePayload,
  options?: { preserveCausalOrder?: boolean; nowMs?: number }
): Record<string, ChatMessagePayload[]> {
  const cleanPeer = normalizeFriendCode(peerId);
  if (!cleanPeer) return history;
  const current = history[cleanPeer] ?? [];
  if (current.some((m) => m.id === message.id)) {
    return history;
  }

  let entry = message;
  if (options?.preserveCausalOrder) {
    const nowMs =
      typeof options.nowMs === 'number' && Number.isFinite(options.nowMs)
        ? Math.floor(options.nowMs)
        : Date.now();
    const lastTs = current.reduce((max, m) => (m.createdAt > max ? m.createdAt : max), 0);
    const causalTs = Math.max(nowMs, lastTs + 1);
    if (entry.createdAt !== causalTs) {
      entry = { ...entry, createdAt: causalTs };
    }
  }

  const merged = [...current, entry]
    .sort(compareChatMessages)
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
      cleanList.sort(compareChatMessages);
      out[peerId] = cleanList.slice(-MAX_CHAT_HISTORY_PER_FRIEND);
    }
  }
  return out;
}

export function isFriendOfFriendDiscoveryEnabled(
  target: { showInFriendsOfFriends?: boolean } | null | undefined
): boolean {
  return target?.showInFriendsOfFriends !== false;
}

export interface FriendCircleRecord {
  playerId: string;
  friendIds: string[];
  updatedAt: number;
}

export function sanitizeFriendCircleRecord(raw: unknown): FriendCircleRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const playerId = normalizeFriendCode(typeof obj.playerId === 'string' ? obj.playerId : '');
  if (!playerId) return null;
  const rawList = Array.isArray(obj.friendIds) ? obj.friendIds : [];
  const seen = new Set<string>();
  const friendIds: string[] = [];
  for (const item of rawList) {
    const clean = normalizeFriendCode(typeof item === 'string' ? item : '');
    if (!clean || clean === playerId || seen.has(clean)) continue;
    seen.add(clean);
    friendIds.push(clean);
    if (friendIds.length >= MAX_SOCIAL_FRIENDS) break;
  }
  const rawTs =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
      ? Math.floor(obj.updatedAt)
      : 0;
  const updatedAt = Math.min(Date.now() + 5 * 60_000, Math.max(0, rawTs));
  return { playerId, friendIds, updatedAt };
}

export type RecommendedFriendSource =
  | 'added_you'
  | 'gift'
  | 'chat'
  | 'coop'
  | 'guestbook'
  | 'reaction'
  | 'friend_of_friend';

export interface RecommendedFriendEntry {
  playerId: string;
  summary: PublicProfileSummary;
  source: RecommendedFriendSource;
  createdAt: number;
  note?: string;
  mutualFriendIds?: string[];
  mutualFriendNames?: string[];
}

export const MAX_RECOMMENDED_FRIENDS = 50;

const RECOMMENDED_SOURCE_PRIORITY: Record<RecommendedFriendSource, number> = {
  added_you: 7,
  gift: 6,
  chat: 5,
  coop: 4,
  guestbook: 3,
  reaction: 2,
  friend_of_friend: 1,
};

const VALID_RECOMMENDED_SOURCES = new Set<RecommendedFriendSource>([
  'added_you',
  'gift',
  'chat',
  'coop',
  'guestbook',
  'reaction',
  'friend_of_friend',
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

export function formatMutualFriendsNote(mutualFriendNames: readonly string[]): string {
  const clean = Array.from(
    new Set(mutualFriendNames.map((n) => n.trim()).filter(Boolean))
  );
  if (clean.length === 0) return 'Amigo de un amigo';
  if (clean.length === 1) return `Amigo de ${clean[0]}`;
  if (clean.length === 2) return `Amigo de ${clean[0]} y ${clean[1]}`;
  return `Amigo de ${clean[0]}, ${clean[1]} y ${clean.length - 2} más`;
}

export interface HydratedRecommendedProfile {
  summary: PublicProfileSummary;
  showInFriendsOfFriends: boolean;
}

export interface DeriveFriendOfFriendInput {
  ownPlayerId: string;
  myFriends: readonly { playerId: string; username: string }[];
  circlesByFriendId: Readonly<Record<string, FriendCircleRecord>>;
  dismissedIds?: ReadonlySet<string>;
  hydratedProfiles?: Readonly<Record<string, HydratedRecommendedProfile>>;
  requireHydratedProfile?: boolean;
}

export function deriveFriendOfFriendCandidates(
  input: DeriveFriendOfFriendInput
): RecommendedFriendEntry[] {
  const {
    ownPlayerId,
    myFriends,
    circlesByFriendId,
    dismissedIds,
    hydratedProfiles,
    requireHydratedProfile = false,
  } = input;
  const ownClean = normalizeFriendCode(ownPlayerId);
  const myFriendIds = new Set<string>();
  const myFriendNames = new Map<string, string>();
  for (const f of myFriends) {
    const clean = normalizeFriendCode(f.playerId);
    if (!clean || clean === ownClean) continue;
    myFriendIds.add(clean);
    myFriendNames.set(clean, cleanText(f.username, 24).trim() || clean);
  }

  const byCandidate = new Map<
    string,
    { mutualIds: string[]; mutualNames: string[]; updatedAt: number }
  >();

  for (const friendId of myFriendIds) {
    const circle = circlesByFriendId[friendId];
    if (!circle || !Array.isArray(circle.friendIds)) continue;
    const mutualName = myFriendNames.get(friendId) || friendId;
    for (const rawCandidateId of circle.friendIds) {
      const candidateId = normalizeFriendCode(rawCandidateId);
      if (!candidateId || candidateId === ownClean) continue;
      if (myFriendIds.has(candidateId)) continue;
      if (dismissedIds?.has(candidateId)) continue;

      let agg = byCandidate.get(candidateId);
      if (!agg) {
        agg = { mutualIds: [], mutualNames: [], updatedAt: circle.updatedAt || 0 };
        byCandidate.set(candidateId, agg);
      }
      if (!agg.mutualIds.includes(friendId)) {
        agg.mutualIds.push(friendId);
        agg.mutualNames.push(mutualName);
      }
      if (circle.updatedAt > agg.updatedAt) {
        agg.updatedAt = circle.updatedAt;
      }
    }
  }

  const out: RecommendedFriendEntry[] = [];
  for (const [candidateId, agg] of byCandidate.entries()) {
    const hydrated = hydratedProfiles?.[candidateId];
    if (requireHydratedProfile && !hydrated) continue;
    if (hydrated && !isFriendOfFriendDiscoveryEnabled(hydrated)) continue;

    out.push({
      playerId: candidateId,
      summary: hydrated?.summary ?? {
        playerId: candidateId,
        username: 'Coleccionista',
        avatar: null,
        equippedBadgeIds: [],
        equippedTitleId: null,
        showBadges: false,
      },
      source: 'friend_of_friend',
      createdAt: agg.updatedAt,
      note: formatMutualFriendsNote(agg.mutualNames),
      mutualFriendIds: agg.mutualIds,
      mutualFriendNames: agg.mutualNames,
    });
  }

  out.sort((a, b) => {
    const countDiff = (b.mutualFriendIds?.length ?? 0) - (a.mutualFriendIds?.length ?? 0);
    if (countDiff !== 0) return countDiff;
    return b.createdAt - a.createdAt;
  });

  return out;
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
  const mutualFriendIds = Array.isArray(obj.mutualFriendIds)
    ? Array.from(
        new Set(
          obj.mutualFriendIds
            .map((id) => normalizeFriendCode(typeof id === 'string' ? id : ''))
            .filter((id) => id && id !== ownClean && id !== summary.playerId)
        )
      ).slice(0, 20)
    : undefined;
  const mutualFriendNames = Array.isArray(obj.mutualFriendNames)
    ? Array.from(
        new Set(
          obj.mutualFriendNames
            .map((name) => cleanText(name, 24).trim())
            .filter(Boolean)
        )
      ).slice(0, 20)
    : undefined;
  return {
    playerId: summary.playerId,
    summary,
    source,
    createdAt,
    ...(note ? { note } : {}),
    ...(mutualFriendIds && mutualFriendIds.length > 0 ? { mutualFriendIds } : {}),
    ...(mutualFriendNames && mutualFriendNames.length > 0 ? { mutualFriendNames } : {}),
  };
}

function mergeMutualMeta(
  first: RecommendedFriendEntry,
  second: RecommendedFriendEntry
): { mutualFriendIds?: string[]; mutualFriendNames?: string[] } {
  const ids = Array.from(
    new Set([...(first.mutualFriendIds ?? []), ...(second.mutualFriendIds ?? [])])
  ).slice(0, 20);
  const names = Array.from(
    new Set([...(first.mutualFriendNames ?? []), ...(second.mutualFriendNames ?? [])])
  ).slice(0, 20);
  return {
    ...(ids.length > 0 ? { mutualFriendIds: ids } : {}),
    ...(names.length > 0 ? { mutualFriendNames: names } : {}),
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
    const mergedMutual = mergeMutualMeta(existing, entry);
    if (existingPri > incomingPri) {
      chosen = {
        ...existing,
        summary: bestSummary,
        note: existing.note ?? entry.note,
        ...mergedMutual,
      };
    } else if (incomingPri > existingPri) {
      chosen = {
        ...entry,
        summary: bestSummary,
        note: entry.note ?? existing.note,
        ...mergedMutual,
      };
    } else if (existing.source === 'friend_of_friend' && entry.source === 'friend_of_friend') {
      const mergedNames = mergedMutual.mutualFriendNames ?? [];
      chosen = {
        ...(preferIncomingByTime ? entry : existing),
        summary: bestSummary,
        note: formatMutualFriendsNote(mergedNames),
        ...mergedMutual,
      };
    } else {
      chosen = {
        ...(preferIncomingByTime ? entry : existing),
        summary: bestSummary,
        note: preferIncomingByTime ? (entry.note ?? existing.note) : (existing.note ?? entry.note),
        ...mergedMutual,
      };
    }
  }
  const next = [chosen, ...list.filter((item) => item.playerId !== entry.playerId)];
  next.sort((a, b) => {
    const priDiff = RECOMMENDED_SOURCE_PRIORITY[b.source] - RECOMMENDED_SOURCE_PRIORITY[a.source];
    if (priDiff !== 0) return priDiff;
    if (a.source === 'friend_of_friend' && b.source === 'friend_of_friend') {
      const mutualDiff = (b.mutualFriendIds?.length ?? 0) - (a.mutualFriendIds?.length ?? 0);
      if (mutualDiff !== 0) return mutualDiff;
    }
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


