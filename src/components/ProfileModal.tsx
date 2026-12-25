import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Award,
  Camera,
  Check,
  Cloud,
  Compass,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Gift,
  HardDrive,
  Heart,
  Layers,
  Lock,
  MessageCircle,
  Move,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Search,
  Settings,
  Sparkles,
  Star,
  Terminal,
  Trash2,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { BOOK_SERIES, CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import { getBookSeriesProgressMap, getOptimalBookCardIds } from '../utils/bookLogic';
import type {
  CollectorState,
  FinishId,
  OwnedCardInstance,
  PlayerProfileState,
  ProfileAvatarConfig,
  ProfileLightingColorId,
  ProfileStatKey,
} from '../types/cards';
import type { DaglatroProfileState } from '../utils/daglatroEngine';
import type { CollectionStats } from '../utils/gameLogic';
import {
  buildProfileStatEntry,
  clampAvatarConfig,
  DAGLATRO_STAT_KEYS,
  hasPlayedDaglatro,
  PROFILE_STAT_DEFS,
  resolveAvatarCard,
} from '../utils/profileLogic';
import {
  getEquippedBadges,
  getUnlockedBadgeIds,
  MAX_EQUIPPED_BADGES,
  PROFILE_BADGES,
  PROFILE_BADGE_CATEGORY_LABELS,
  PROFILE_BADGE_MAP,
  type BadgeCategory,
  type ProfileBadgeDef,
} from '../utils/badgeLogic';
import {
  BANNER_ELEMENT_OPTIONS,
  buildProfileBackdropStyle,
  buildProfileLightingOverlayStyle,
  buildThemePanelBgSize,
  clampProfileLighting,
  getThemeDefaultBannerCardId,
  getUnlockedTitleIds,
  isSeriesProfileTheme,
  PROFILE_TITLES,
  resolveProfileFrame,
  resolveProfilePanelStyle,
  resolveProfileTheme,
  sanitizeBannerElement,
  TITLE_RARITY_LABELS,
  type BannerElementId,
  type ProfilePanelStyle,
  type TitleRarity,
} from '../utils/profileCosmetics';
import { matchesSeriesFilter, parseSeriesSearchQuery } from '../utils/seriesSearch';
import {
  buildOwnedCardSummary,
  computeWishlistMatches,
  MAX_WISHLIST_ITEMS,
  SHOWCASE_REACTIONS,
  type GuestbookNote,
  type ReactionCountsMap,
} from '../utils/profileSocialExtras';
import {
  formatLastSeenLabel,
  type FriendRecord,
  type RecommendedFriendEntry,
} from '../utils/socialLogic';
import type { SocialConnectionStatus } from '../hooks/useSocialPresence';
import { ensureShowcaseConfig, MAX_SHOWCASE_CARDS } from '../utils/showcaseLogic';
import type { FullGameSavePayload } from '../utils/saveCodec';
import { soundEngine } from '../utils/soundEngine';
import { CardSearchInput } from './CardSearchInput';
import { CollectibleCard } from './CollectibleCard';
import { DevToolsPanel } from './DevToolsPanel';
import { FriendshipHubPanel, type FriendshipHubPanelProps } from './FriendshipHubPanel';
import { ProfileAvatarCrop } from './ProfileAvatarCrop';
import { ProfileBadgeIcon, ProfileBadgesRow } from './ProfileBadgeIcon';
import { ProfileHeroBannerBackdrop } from './ProfileHeroBannerBackdrop';
import { ProfileThemeBackdrop } from './ProfileThemeBackdrop';
import { ProfileThemesTab } from './ProfileThemesTab';
import { ProfileTitleTag } from './ProfileTitleTag';
import { ResilientImage } from './ResilientImage';
import { SaveLoadModal } from './SaveLoadModal';
import type { CloudSyncController } from '../hooks/useCloudSync';
import { ShowcaseDisplay } from './ShowcaseDisplay';
import { ChamferPanel, RegistrationMarks, TacticalButton } from './TacticalUI';
import { WishlistPickerModal } from './WishlistPickerModal';

export type ProfileTab = 'profile' | 'friends' | 'community' | 'badges' | 'themes' | 'avatar' | 'settings' | 'save' | 'dev';

interface ProfileModalProps {
  open: boolean;
  initialTab?: ProfileTab;
  tabSwitchNonce?: number;
  collector: CollectorState;
  profile: PlayerProfileState;
  stats: CollectionStats;
  optimalCardsCount: number;
  daglatroProfile: DaglatroProfileState;
  socialStatus?: SocialConnectionStatus;
  friends?: FriendRecord[];
  recommendedFriends?: RecommendedFriendEntry[];
  isAddingFriend?: boolean;
  isRefreshingRecommended?: boolean;
  socialError?: string;
  socialSuccess?: string;
  onAddFriend?: (code: string) => boolean;
  onDismissRecommendedFriend?: (playerId: string) => void;
  onRefreshRecommendedFriends?: () => void;
  onRemoveFriend?: (playerId: string) => void;
  onOpenFriendProfile?: (friend: FriendRecord) => void;
  onInviteFriendToTrade?: (friend: FriendRecord) => void;
  onOpenChatWithFriend?: (friend?: FriendRecord) => void;
  unreadByFriend?: Record<string, number>;
  totalUnreadChat?: number;
  seriesCounts?: Record<string, number>;
  myGuestbookNotes?: GuestbookNote[];
  myReactionCounts?: ReactionCountsMap;
  unreadGuestbookCount?: number;
  unreadReactionsCount?: number;
  isExploring?: boolean;
  onExploreRandom?: () => void;
  onDeleteGuestbookNote?: (noteId: string) => void;
  onMarkExtrasRead?: () => void;
  onPurchaseTheme?: (themeId: string) => void;
  onPurchaseFrame?: (frameId: string) => void;
  communityHub?: Omit<FriendshipHubPanelProps, 'profile' | 'ownedCards' | 'friends' | 'socialStatus' | 'onInspectCard'>;
  communityBadgeCount?: number;
  onClearSocialFeedback?: () => void;
  onUpdateProfile: (next: PlayerProfileState) => void;
  onToggleFavorite: (instanceId: string) => void;
  onInspectCard: (card: OwnedCardInstance) => void;
  onCaptureSaveData: () => FullGameSavePayload;
  onRestoreSaveData: (payload: FullGameSavePayload) => void;
  onActivateGoldenEvent?: () => void;
  onActivateChristmasTokenEvent?: () => void;
  onActivatePablerichiGift?: () => void;
  onActivatePaolitaGift?: () => void;
  onGrantDevCards?: (cardId: string, finishId: FinishId, count: number) => void;
  onResetAllData: () => void;
  cloud?: CloudSyncController;
  onOpenShowcase?: () => void;
  onClose: () => void;
}

export function ProfileModal({
  open,
  initialTab = 'profile',
  tabSwitchNonce = 0,
  collector,
  profile,
  stats,
  optimalCardsCount,
  daglatroProfile,
  socialStatus = 'offline',
  friends = [],
  recommendedFriends = [],
  isAddingFriend = false,
  isRefreshingRecommended = false,
  socialError = '',
  socialSuccess = '',
  onAddFriend,
  onDismissRecommendedFriend,
  onRefreshRecommendedFriends,
  onRemoveFriend,
  onOpenFriendProfile,
  onInviteFriendToTrade,
  onOpenChatWithFriend,
  unreadByFriend = {},
  totalUnreadChat = 0,
  seriesCounts,
  myGuestbookNotes = [],
  myReactionCounts,
  unreadGuestbookCount = 0,
  unreadReactionsCount = 0,
  isExploring = false,
  onExploreRandom,
  onDeleteGuestbookNote,
  onMarkExtrasRead,
  onPurchaseTheme,
  onPurchaseFrame,
  communityHub,
  communityBadgeCount = 0,
  onClearSocialFeedback,
  onUpdateProfile,
  onToggleFavorite,
  onInspectCard,
  onCaptureSaveData,
  onRestoreSaveData,
  onActivateGoldenEvent,
  onActivateChristmasTokenEvent,
  onActivatePablerichiGift,
  onActivatePaolitaGift,
  onGrantDevCards,
  onResetAllData,
  cloud,
  onOpenShowcase,
  onClose,
}: ProfileModalProps) {
  const [activeTab, setActiveTab] = useState<ProfileTab>(initialTab);
  const [isPublicPreview, setIsPublicPreview] = useState(false);
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [copiedFriendCode, setCopiedFriendCode] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [pickingWishlist, setPickingWishlist] = useState(false);
  const [friendsSubTab, setFriendsSubTab] = useState<'list' | 'recommended' | 'add'>('list');
  const [badgesSubTab, setBadgesSubTab] = useState<'badges' | 'titles'>('badges');
  const [titleFilter, setTitleFilter] = useState<'all' | 'unlocked' | TitleRarity>('all');

  // Username, Bio & Hero Banner editing
  const [editingIdentity, setEditingIdentity] = useState(false);
  const [draftUsername, setDraftUsername] = useState(profile.username);
  const [draftBio, setDraftBio] = useState(profile.bio);
  const [draftBannerCardId, setDraftBannerCardId] = useState<string | null>(profile.bannerCardId ?? null);
  const [draftBannerCardOffsetY, setDraftBannerCardOffsetY] = useState<number | null>(
    typeof profile.bannerCardOffsetY === 'number' && Number.isFinite(profile.bannerCardOffsetY)
      ? Math.min(100, Math.max(0, Math.round(profile.bannerCardOffsetY)))
      : null
  );
  const [draftBannerCardFlipX, setDraftBannerCardFlipX] = useState<boolean>(
    Boolean(profile.bannerCardFlipX)
  );
  const [draftBannerElement, setDraftBannerElement] = useState<BannerElementId | null>(
    sanitizeBannerElement(profile.bannerElement)
  );
  const [pickingBannerCard, setPickingBannerCard] = useState(false);
  const [bannerCardSearch, setBannerCardSearch] = useState('');

  // Featured card picker modal inside Profile tab
  const [pickingFeatured, setPickingFeatured] = useState(false);
  const [featuredSearch, setFeaturedSearch] = useState('');

  // Quick favorites picker modal inside Profile tab
  const [pickingFavorites, setPickingFavorites] = useState(false);
  const [favoritesSearch, setFavoritesSearch] = useState('');

  // Avatar Studio state
  const [avatarSearch, setAvatarSearch] = useState('');
  const [avatarDragMode, setAvatarDragMode] = useState<'camera' | 'tilt'>('camera');
  const [avatarDraft, setAvatarDraft] = useState<ProfileAvatarConfig | null>(profile.avatar);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    basePanX: number;
    basePanY: number;
    baseTiltX: number;
    baseTiltY: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    basePanX: 0,
    basePanY: 0,
    baseTiltX: 0,
    baseTiltY: 0,
  });

  // Track open transition so equipping badges/titles NEVER kicks the user back to initialTab!
  const prevOpenRef = useRef(false);
  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;
    if (!justOpened) return;
    setActiveTab(initialTab);
    setEditingIdentity(false);
    setPickingFeatured(false);
    setPickingFavorites(false);
    setPickingWishlist(false);
    setPickingBannerCard(false);
    setConfirmRemoveId(null);
    setDraftUsername(profile.username);
    setDraftBio(profile.bio);
    setDraftBannerCardId(profile.bannerCardId ?? null);
    setDraftBannerCardOffsetY(
      typeof profile.bannerCardOffsetY === 'number' && Number.isFinite(profile.bannerCardOffsetY)
        ? Math.min(100, Math.max(0, Math.round(profile.bannerCardOffsetY)))
        : null
    );
    setDraftBannerCardFlipX(Boolean(profile.bannerCardFlipX));
    setDraftBannerElement(sanitizeBannerElement(profile.bannerElement));
    setAvatarDraft(profile.avatar);
  }, [
    open,
    initialTab,
    profile.username,
    profile.bio,
    profile.avatar,
    profile.bannerCardId,
    profile.bannerCardOffsetY,
    profile.bannerCardFlipX,
    profile.bannerElement,
  ]);

  // Allow external jumps (e.g. clicking the chat streak flame) to switch tabs even if already open
  const prevTabSwitchNonceRef = useRef(tabSwitchNonce);
  useEffect(() => {
    if (tabSwitchNonce === prevTabSwitchNonceRef.current) return;
    prevTabSwitchNonceRef.current = tabSwitchNonce;
    if (!open) return;
    setActiveTab(initialTab);
    setEditingIdentity(false);
    setPickingFeatured(false);
    setPickingFavorites(false);
    setPickingWishlist(false);
    setPickingBannerCard(false);
    setConfirmRemoveId(null);
  }, [open, initialTab, tabSwitchNonce]);

  // Keep draft username/bio synced if changed externally while not editing
  useEffect(() => {
    if (!open || editingIdentity) return;
    setDraftUsername(profile.username);
    setDraftBio(profile.bio);
    setDraftBannerCardId(profile.bannerCardId ?? null);
    setDraftBannerCardOffsetY(
      typeof profile.bannerCardOffsetY === 'number' && Number.isFinite(profile.bannerCardOffsetY)
        ? Math.min(100, Math.max(0, Math.round(profile.bannerCardOffsetY)))
        : null
    );
    setDraftBannerCardFlipX(Boolean(profile.bannerCardFlipX));
    setDraftBannerElement(sanitizeBannerElement(profile.bannerElement));
  }, [
    open,
    editingIdentity,
    profile.username,
    profile.bio,
    profile.bannerCardId,
    profile.bannerCardOffsetY,
    profile.bannerCardFlipX,
    profile.bannerElement,
  ]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pickingFeatured) {
          setPickingFeatured(false);
        } else if (pickingFavorites) {
          setPickingFavorites(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, pickingFeatured, pickingFavorites, onClose]);

  const cardById = useMemo(() => {
    const map = new Map<string, OwnedCardInstance>();
    for (const c of collector.cards) {
      map.set(c.instanceId, c);
    }
    return map;
  }, [collector.cards]);

  const daglatroPlayed = useMemo(
    () => hasPlayedDaglatro(daglatroProfile, collector),
    [daglatroProfile, collector]
  );

  const resolvedAvatarCard = useMemo(
    () => resolveAvatarCard(profile, collector.cards),
    [profile, collector.cards]
  );

  const draftAvatarCard = useMemo(() => {
    if (!avatarDraft) return null;
    return (
      cardById.get(avatarDraft.instanceId) ??
      collector.cards.find((c) => c.cardId === avatarDraft.cardId) ??
      null
    );
  }, [avatarDraft, cardById, collector.cards]);

  const featuredCard = useMemo(() => {
    if (!profile.featuredCardInstanceId) return null;
    return cardById.get(profile.featuredCardInstanceId) ?? null;
  }, [profile.featuredCardInstanceId, cardById]);

  const favoriteCards = useMemo(() => {
    const ids = collector.favoriteCardInstanceIds ?? [];
    const seen = new Set<string>();
    const list: OwnedCardInstance[] = [];
    for (const id of ids) {
      if (seen.has(id)) continue;
      const inst = cardById.get(id);
      if (inst && CARD_MAP[inst.cardId]) {
        seen.add(id);
        list.push(inst);
      }
    }
    return list;
  }, [collector.favoriteCardInstanceIds, cardById]);

  const showcaseConfig = useMemo(
    () => ensureShowcaseConfig(collector),
    [collector]
  );

  const unlockedBadgeIds = useMemo(
    () => getUnlockedBadgeIds(collector, profile),
    [collector, profile]
  );

  const equippedBadges = useMemo(
    () => getEquippedBadges(profile, unlockedBadgeIds),
    [profile, unlockedBadgeIds]
  );

  const unlockedTitleIds = useMemo(
    () => getUnlockedTitleIds(collector, profile, daglatroProfile, seriesCounts),
    [collector, profile, daglatroProfile, seriesCounts]
  );

  const myOwnedSummary = useMemo(
    () => buildOwnedCardSummary(collector.cards),
    [collector.cards]
  );

  const myWishlist = useMemo(
    () => (Array.isArray(profile.wishlist) ? profile.wishlist : []),
    [profile.wishlist]
  );

  const activeTheme = resolveProfileTheme(profile.profileThemeId);
  const activeFrame = resolveProfileFrame(profile.profileFrameId);
  const activeLighting = clampProfileLighting(profile.profileLighting);
  const activePanelStyle = resolveProfilePanelStyle(profile.profilePanelStyle);
  const forceDarkForThemePanels =
    activePanelStyle === 'theme' && activeTheme.id !== 'folio-tactical' && activeTheme.isDarkTone;

  const allSortedCards = useMemo(() => {
    return [...collector.cards]
      .filter((c) => Boolean(CARD_MAP[c.cardId]))
      .sort((a, b) => (FINISH_MAP[b.finishId]?.order ?? 0) - (FINISH_MAP[a.finishId]?.order ?? 0));
  }, [collector.cards]);

  const filteredAvatarCards = useMemo(() => {
    const parsed = parseSeriesSearchQuery(avatarSearch);
    const q = parsed.textQuery.toLowerCase();
    return allSortedCards.filter((c) => {
      const def = CARD_MAP[c.cardId];
      if (!def) return false;
      if (parsed.seriesFilter && !matchesSeriesFilter(def.series, parsed.seriesFilter)) return false;
      if (!q) return true;
      const finishName = FINISH_MAP[c.finishId]?.name ?? '';
      return (
        def.title.toLowerCase().includes(q) ||
        def.series.toLowerCase().includes(q) ||
        def.setNumber.toLowerCase().includes(q) ||
        finishName.toLowerCase().includes(q)
      );
    });
  }, [allSortedCards, avatarSearch]);

  const filteredFeaturedCards = useMemo(() => {
    const parsed = parseSeriesSearchQuery(featuredSearch);
    const q = parsed.textQuery.toLowerCase();
    return allSortedCards.filter((c) => {
      const def = CARD_MAP[c.cardId];
      if (!def) return false;
      if (parsed.seriesFilter && !matchesSeriesFilter(def.series, parsed.seriesFilter)) return false;
      if (!q) return true;
      const finishName = FINISH_MAP[c.finishId]?.name ?? '';
      return (
        def.title.toLowerCase().includes(q) ||
        def.series.toLowerCase().includes(q) ||
        finishName.toLowerCase().includes(q)
      );
    });
  }, [allSortedCards, featuredSearch]);

  const filteredFavoritesPickerCards = useMemo(() => {
    const parsed = parseSeriesSearchQuery(favoritesSearch);
    const q = parsed.textQuery.toLowerCase();
    return allSortedCards.filter((c) => {
      const def = CARD_MAP[c.cardId];
      if (!def) return false;
      if (parsed.seriesFilter && !matchesSeriesFilter(def.series, parsed.seriesFilter)) return false;
      if (!q) return true;
      const finishName = FINISH_MAP[c.finishId]?.name ?? '';
      return (
        def.title.toLowerCase().includes(q) ||
        def.series.toLowerCase().includes(q) ||
        finishName.toLowerCase().includes(q)
      );
    });
  }, [allSortedCards, favoritesSearch]);

  const optimalBookCardIds = useMemo(
    () => getOptimalBookCardIds(collector.cards, collector.albumSlots),
    [collector.cards, collector.albumSlots]
  );

  const bookSeriesProgress = useMemo(
    () => getBookSeriesProgressMap(BOOK_SERIES, collector.cards, collector.albumSlots),
    [collector.cards, collector.albumSlots]
  );

  const filteredBannerCatalogCards = useMemo(() => {
    const parsed = parseSeriesSearchQuery(bannerCardSearch);
    const q = parsed.textQuery.toLowerCase();
    const out = [];
    for (const cardId of optimalBookCardIds) {
      const def = CARD_MAP[cardId];
      if (!def || def.series === 'Comodín') continue;
      if (parsed.seriesFilter && !matchesSeriesFilter(def.series, parsed.seriesFilter)) continue;
      if (q) {
        const hay = `${def.title} ${def.series} ${def.setNumber} ${def.subtitle ?? ''}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      out.push(def);
      if (out.length >= 160) break;
    }
    return out;
  }, [optimalBookCardIds, bannerCardSearch]);

  const favoriteIdSet = useMemo(
    () => new Set(collector.favoriteCardInstanceIds ?? []),
    [collector.favoriteCardInstanceIds]
  );

  const statEntries = useMemo(() => {
    return PROFILE_STAT_DEFS.map((def) =>
      buildProfileStatEntry(
        def.key,
        collector,
        stats,
        daglatroProfile,
        daglatroPlayed,
        optimalCardsCount
      )
    );
  }, [collector, stats, daglatroProfile, daglatroPlayed, optimalCardsCount]);

  const visibleStatEntries = useMemo(() => {
    return statEntries.filter((entry) => Boolean(profile.visibility.visibleStats[entry.key]));
  }, [statEntries, profile.visibility.visibleStats]);

  const saveIdentity = useCallback(() => {
    soundEngine.playCardSnap();
    const cleanName = draftUsername.trim().slice(0, 24) || 'Coleccionista';
    const cleanBio = draftBio.slice(0, 200);
    onUpdateProfile({
      ...profile,
      username: cleanName,
      bio: cleanBio,
      bannerCardId: draftBannerCardId,
      bannerCardOffsetY: draftBannerCardOffsetY,
      bannerCardFlipX: draftBannerCardFlipX,
      bannerElement: draftBannerElement,
    });
    setEditingIdentity(false);
  }, [
    draftUsername,
    draftBio,
    draftBannerCardId,
    draftBannerCardOffsetY,
    draftBannerCardFlipX,
    draftBannerElement,
    onUpdateProfile,
    profile,
  ]);

  const selectAvatarCard = (card: OwnedCardInstance) => {
    soundEngine.playCardSnap();
    setAvatarDraft(
      clampAvatarConfig({
        instanceId: card.instanceId,
        cardId: card.cardId,
        finishId: card.finishId,
        tiltX: 0,
        tiltY: 0,
        rotateZ: 0,
        zoom: 1.35,
        panX: 0,
        panY: 8,
      })
    );
  };

  const handleAvatarStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!avatarDraft) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      basePanX: avatarDraft.panX,
      basePanY: avatarDraft.panY,
      baseTiltX: avatarDraft.tiltX,
      baseTiltY: avatarDraft.tiltY,
    };
  };

  const handleAvatarStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active || !avatarDraft) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    if (avatarDragMode === 'camera') {
      setAvatarDraft((prev) =>
        prev
          ? clampAvatarConfig({
              ...prev,
              panX: dragStateRef.current.basePanX + dx * 0.35,
              panY: dragStateRef.current.basePanY + dy * 0.35,
            })
          : prev
      );
    } else {
      setAvatarDraft((prev) =>
        prev
          ? clampAvatarConfig({
              ...prev,
              tiltY: dragStateRef.current.baseTiltY + dx * 0.25,
              tiltX: dragStateRef.current.baseTiltX - dy * 0.25,
            })
          : prev
      );
    }
  };

  const handleAvatarStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    dragStateRef.current.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleSaveAvatar = () => {
    if (!avatarDraft) return;
    soundEngine.playAlbumPlace();
    onUpdateProfile({
      ...profile,
      avatar: clampAvatarConfig(avatarDraft),
    });
    setActiveTab('profile');
  };

  const toggleStatVisibility = (key: ProfileStatKey) => {
    soundEngine.playUiSwitch('select');
    onUpdateProfile({
      ...profile,
      visibility: {
        ...profile.visibility,
        visibleStats: {
          ...profile.visibility.visibleStats,
          [key]: !profile.visibility.visibleStats[key],
        },
      },
    });
  };

  const toggleSectionVisibility = (
    field:
      | 'showBio'
      | 'showFeaturedCard'
      | 'showFavorites'
      | 'showShowcase'
      | 'showBadges'
      | 'showWishlist'
      | 'showFriendCode'
      | 'discoverableInExplore'
      | 'showInFriendsOfFriends'
  ) => {
    soundEngine.playUiSwitch('select');
    const current =
      field === 'showBadges' ||
      field === 'showWishlist' ||
      field === 'showInFriendsOfFriends'
        ? profile.visibility[field] !== false
        : field === 'discoverableInExplore' || field === 'showFriendCode'
        ? profile.visibility[field] === true
        : profile.visibility[field];
    onUpdateProfile({
      ...profile,
      visibility: {
        ...profile.visibility,
        [field]: !current,
      },
    });
  };

  const toggleEquipTitle = (titleId: string | null) => {
    if (titleId && !unlockedTitleIds.has(titleId)) return;
    soundEngine.playCardSnap();
    onUpdateProfile({
      ...profile,
      equippedTitleId: profile.equippedTitleId === titleId ? null : titleId,
    });
  };

  const toggleWishlistCard = (cardId: string) => {
    const current = Array.isArray(profile.wishlist) ? profile.wishlist : [];
    const exists = current.some((w) => w.cardId === cardId);
    const next = exists
      ? current.filter((w) => w.cardId !== cardId)
      : current.length >= MAX_WISHLIST_ITEMS
      ? current
      : [...current, { cardId }];
    onUpdateProfile({
      ...profile,
      wishlist: next,
    });
  };

  const handleSelectTheme = (themeId: string) => {
    onUpdateProfile({ ...profile, profileThemeId: themeId });
  };

  const handleSelectFrame = (frameId: string) => {
    onUpdateProfile({ ...profile, profileFrameId: frameId });
  };

  const handleUpdateLighting = (patch: {
    color?: ProfileLightingColorId;
    intensity?: number;
    vignette?: boolean;
  }) => {
    const next = clampProfileLighting({
      ...activeLighting,
      ...patch,
    });
    onUpdateProfile({ ...profile, profileLighting: next });
  };

  const handleUpdatePanelStyle = (style: ProfilePanelStyle) => {
    onUpdateProfile({ ...profile, profilePanelStyle: style });
  };

  const toggleEquipBadge = (badgeId: string) => {
    if (!unlockedBadgeIds.has(badgeId)) return;
    soundEngine.playUiSwitch('select');
    const current = Array.isArray(profile.equippedBadgeIds) ? profile.equippedBadgeIds : [];
    const exists = current.includes(badgeId);
    let next: string[];
    if (exists) {
      next = current.filter((id) => id !== badgeId);
    } else if (current.length >= MAX_EQUIPPED_BADGES) {
      return;
    } else {
      next = [...current, badgeId];
    }
    onUpdateProfile({
      ...profile,
      equippedBadgeIds: next,
    });
  };

  const moveEquippedBadge = (badgeId: string, dir: -1 | 1) => {
    const current = Array.isArray(profile.equippedBadgeIds) ? [...profile.equippedBadgeIds] : [];
    const idx = current.indexOf(badgeId);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= current.length) return;
    soundEngine.playCardSnap();
    const tmp = current[idx];
    current[idx] = current[targetIdx];
    current[targetIdx] = tmp;
    onUpdateProfile({
      ...profile,
      equippedBadgeIds: current,
    });
  };

  const handleActivateDevBadge = () => {
    const current = Array.isArray(profile.equippedBadgeIds) ? profile.equippedBadgeIds : [];
    const nextEquipped = current.includes('badge-developer')
      ? current
      : ['badge-developer', ...current].slice(0, MAX_EQUIPPED_BADGES);
    onUpdateProfile({
      ...profile,
      developerBadgeUnlocked: true,
      equippedBadgeIds: nextEquipped,
      visibility: {
        ...profile.visibility,
        showBadges: true,
      },
    });
    setActiveTab('profile');
  };

  if (!open) return null;

  const createdDateLabel = (() => {
    const d = new Date(profile.createdAt);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
  })();

  const handleCopyOwnFriendCode = async () => {
    try {
      await navigator.clipboard.writeText(profile.playerId);
      soundEngine.playCardSnap();
      setCopiedFriendCode(true);
      window.setTimeout(() => setCopiedFriendCode(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const onlineFriendsCount = friends.filter((f) => f.online).length;

  const unreadExtrasTotal = unreadGuestbookCount + unreadReactionsCount;

  const socialTabs: Array<{ id: ProfileTab; label: string; icon: typeof User; pill?: string }> = [
    {
      id: 'friends',
      label: 'Amigos',
      icon: Users,
      pill:
        totalUnreadChat > 0
          ? String(totalUnreadChat)
          : onlineFriendsCount > 0
          ? String(onlineFriendsCount)
          : undefined,
    },
    ...(communityHub
      ? [
          {
            id: 'community' as ProfileTab,
            label: 'Comunidad',
            icon: Gift,
            pill: communityBadgeCount > 0 ? String(communityBadgeCount) : undefined,
          },
        ]
      : []),
  ];

  const editTabs: Array<{ id: ProfileTab; label: string; icon: typeof User; pill?: string }> = [
    {
      id: 'profile',
      label: 'Perfil',
      icon: User,
      pill: unreadExtrasTotal > 0 ? String(unreadExtrasTotal) : undefined,
    },
    { id: 'badges', label: 'Insignias', icon: Award },
    { id: 'themes', label: 'Temas', icon: Palette },
    { id: 'avatar', label: 'Foto de perfil', icon: Camera },
    { id: 'settings', label: 'Ajustes', icon: Settings },
    { id: 'save', label: 'Partida', icon: HardDrive },
    ...(profile.developerBadgeUnlocked && onGrantDevCards
      ? [{ id: 'dev' as ProfileTab, label: 'Dev', icon: Terminal }]
      : []),
  ];

  const isEditMode = activeTab !== 'friends' && activeTab !== 'community';
  const navTabs = isEditMode ? editTabs : socialTabs;

  const totalReactionsReceived = myReactionCounts
    ? myReactionCounts.heart + myReactionCounts.fire + myReactionCounts.star + myReactionCounts.envy
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 backdrop-blur-sm p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      data-testid="profile-modal"
      onClick={onClose}
    >
      <div
        data-themed={activeTheme.id !== 'folio-tactical' ? 'true' : 'false'}
        data-panel-style={activePanelStyle}
        data-theme-tone={activeTheme.isDarkTone ? 'dark' : 'light'}
        className={`profile-themed-panels relative w-full max-w-5xl max-h-[92dvh] text-[#111316] dark:text-[#F1F5F9] flex flex-col overflow-hidden chamfer-lg ${
          forceDarkForThemePanels ? 'dark text-[#F1F5F9]' : activeTheme.isDarkTone ? 'text-[#F1F5F9]' : ''
        }`}
        style={
          {
            ...buildProfileBackdropStyle(activeTheme),
            border: activeFrame.borderCss,
            boxShadow: activeFrame.boxShadow,
            '--profile-theme-accent': activeTheme.accentHex,
            '--profile-theme-border': activeTheme.borderHex,
            '--profile-theme-bg': activeTheme.backdropCss,
            '--profile-theme-bg-size': buildThemePanelBgSize(activeTheme),
          } as CSSProperties
        }
        onClick={(e) => e.stopPropagation()}
      >
        {/* Adjustable Profile Lighting Overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1]"
          style={buildProfileLightingOverlayStyle(activeLighting)}
        />

        {/* Floating Saga / Theme Icons Backdrop */}
        <ProfileThemeBackdrop
          themeId={activeTheme.id}
          accentHex={activeTheme.accentHex}
          isDarkTone={activeTheme.isDarkTone}
          density="full"
          className="z-[2]"
        />

        {/* Top Theme Accent Bar */}
        <div
          aria-hidden="true"
          className="relative z-10 h-1.5 w-full shrink-0"
          style={{ background: activeTheme.accentBarCss }}
        />

        {/* Unified Identity Header (replaces redundant double header) */}
        <header className="relative z-10 shrink-0 px-4 sm:px-6 py-3 border-b border-[#242C3A] bg-gradient-to-r from-[#101521]/95 via-[#172033]/92 to-[#101521]/95 backdrop-blur-xs text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiSwitch('select');
                setAvatarDraft(profile.avatar);
                setActiveTab('avatar');
              }}
              title="Cambiar foto de perfil"
              className="relative shrink-0 cursor-pointer group focus:outline-none"
            >
              <ProfileAvatarCrop
                avatar={profile.avatar}
                card={resolvedAvatarCard}
                username={profile.username}
                sizeClass="w-12 h-12 sm:w-14 sm:h-14"
                shape="circle"
                compact
                className="border-2 border-[#FFE600]/80 group-hover:border-[#FFE600] shadow-[0_6px_18px_rgba(0,0,0,0.45)] transition-colors"
              />
              <span
                className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[#101521] ${
                  socialStatus === 'online' ? 'bg-[#22C55E]' : 'bg-[#64748B]'
                }`}
                aria-hidden="true"
              />
            </button>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="profile-modal-title"
                  className="font-display text-base sm:text-xl font-bold tracking-tight truncate max-w-[14rem] sm:max-w-xs"
                >
                  {profile.username}
                </h2>
                {equippedBadges.length > 0 && (
                  <ProfileBadgesRow badges={equippedBadges} size="sm" />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {profile.equippedTitleId && (
                  <ProfileTitleTag titleId={profile.equippedTitleId} size="xs" />
                )}
                {profile.visibility.showFriendCode === true && (
                  <button
                    type="button"
                    onClick={() => void handleCopyOwnFriendCode()}
                    title="Copiar clave de amigo"
                    className="inline-flex items-center gap-1 px-2 py-0.5 chamfer-sm bg-white/10 hover:bg-white/20 text-[#FFE600] font-mono-num text-[10px] font-bold tracking-wider cursor-pointer transition-colors"
                  >
                    <span>ID · {profile.playerId}</span>
                    {copiedFriendCode ? (
                      <Check className="w-2.5 h-2.5" aria-hidden="true" />
                    ) : (
                      <Copy className="w-2.5 h-2.5" aria-hidden="true" />
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 ml-auto">
            {cloud && (
              <button
                type="button"
                data-testid="profile-cloud-status-btn"
                onClick={() => {
                  soundEngine.playUiSwitch('tab');
                  setIsPublicPreview(false);
                  setEditingIdentity(false);
                  setActiveTab('save');
                }}
                title="Cuenta y sincronización en la nube"
                className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 chamfer-sm border text-[11px] font-mono-num font-bold cursor-pointer transition-colors ${
                  cloud.status === 'synced'
                    ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200 hover:bg-emerald-500/30'
                    : cloud.status === 'conflict' || cloud.status === 'other_active' || cloud.status === 'kicked'
                    ? 'bg-amber-500/25 border-amber-400/70 text-amber-100 hover:bg-amber-500/35'
                    : 'bg-white/10 border-white/25 text-white/90 hover:bg-white/20'
                }`}
              >
                <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {cloud.status === 'synced'
                    ? 'Nube OK'
                    : cloud.status === 'syncing' || cloud.status === 'connecting'
                    ? 'Sincronizando…'
                    : cloud.status === 'conflict'
                    ? 'Conflicto'
                    : cloud.status === 'other_active' || cloud.status === 'kicked'
                    ? 'En otro equipo'
                    : cloud.accountKey
                    ? 'Nube off'
                    : 'Sincronizar'}
                </span>
              </button>
            )}
            {isEditMode ? (
              <button
                type="button"
                data-testid="profile-back-to-friends-btn"
                onClick={() => {
                  soundEngine.playUiSwitch('tab');
                  setEditingIdentity(false);
                  setIsPublicPreview(false);
                  setActiveTab('friends');
                }}
                className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2 chamfer-sm bg-white/10 hover:bg-[#FFE600] text-white hover:text-[#111316] border border-white/25 hover:border-[#111316] font-display text-xs sm:text-sm font-bold tracking-wide cursor-pointer transition-all shrink-0"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Volver a Amigos</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="profile-banner-edit-btn"
                onClick={() => {
                  soundEngine.playUiSwitch('select');
                  setIsPublicPreview(false);
                  setEditingIdentity(false);
                  setActiveTab('profile');
                }}
                className="inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-2.5 chamfer-sm bg-[#FFE600] hover:brightness-105 text-[#111316] border-2 border-[#111316] font-display text-sm sm:text-base font-bold tracking-wide shadow-[0_6px_18px_rgba(255,230,0,0.28)] cursor-pointer transition-all shrink-0"
              >
                <Edit3 className="w-4 h-4" aria-hidden="true" />
                <span>Editar perfil</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                soundEngine.playUiSwitch('tab');
                onClose();
              }}
              aria-label="Cerrar perfil"
              data-testid="profile-close-btn"
              className="w-10 h-10 chamfer-sm border border-white/25 bg-white/10 text-white hover:bg-[#FFE600] hover:text-[#111316] hover:border-[#111316] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Sub-nav Tabs: ONLY Amigos/Comunidad in social mode; editor tabs inside Editar perfil */}
        <nav className="relative z-10 shrink-0 px-3 sm:px-6 border-b border-[#CBD5E1] dark:border-[#242C3A] bg-[#F7F8FA]/95 dark:bg-[#0F141D]/92 backdrop-blur-xs flex items-center gap-1 overflow-x-auto no-scrollbar">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`profile-tab-${tab.id}`}
                onClick={() => {
                  soundEngine.playUiSwitch('tab');
                  setActiveTab(tab.id);
                }}
                className={`relative px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-display font-bold tracking-wide inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#111316] dark:text-[#FFE600] bg-white dark:bg-[#161C28]'
                    : 'text-[#525866] dark:text-[#94A3B8] hover:text-[#111316] dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
                {tab.pill && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#22C55E]/15 text-[#15803D] dark:text-[#4ADE80] border border-[#22C55E]/40 font-mono-num text-[10px] font-bold leading-none">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" aria-hidden="true" />
                    {tab.pill}
                  </span>
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[3px] bg-[#FFE600]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Scrollable Content */}
        <div className="relative z-10 flex-1 min-h-0 overflow-y-auto">
          {/* TAB 1: PROFILE DOSSIER */}
          {activeTab === 'profile' && (
            <div className="p-4 sm:p-6 space-y-6">
              {/* Top Dossier Identity Hero */}
              <ChamferPanel
                variant="dark"
                cut="lg"
                showMarks
                innerClassName="relative overflow-hidden p-5 sm:p-7"
              >
                <ProfileHeroBannerBackdrop
                  themeId={activeTheme.id}
                  bannerCardId={editingIdentity ? draftBannerCardId : profile.bannerCardId}
                  bannerCardOffsetY={editingIdentity ? draftBannerCardOffsetY : profile.bannerCardOffsetY}
                  bannerCardFlipX={editingIdentity ? draftBannerCardFlipX : profile.bannerCardFlipX}
                  bannerElement={
                    editingIdentity
                      ? draftBannerElement
                      : sanitizeBannerElement(profile.bannerElement)
                  }
                />

                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-6">
                  {/* Clickable Framed Avatar */}
                  <button
                    type="button"
                    data-testid="profile-avatar-edit-trigger"
                    onClick={() => {
                      soundEngine.playUiSwitch('select');
                      setAvatarDraft(profile.avatar);
                      setActiveTab('avatar');
                    }}
                    title="Cambiar foto de perfil"
                    className="group relative self-center sm:self-start cursor-pointer focus:outline-none"
                  >
                    <ProfileAvatarCrop
                      avatar={profile.avatar}
                      card={resolvedAvatarCard}
                      username={profile.username}
                      sizeClass="w-28 h-28 sm:w-32 sm:h-32"
                      className="shadow-[0_12px_32px_rgba(0,0,0,0.45)] group-hover:border-[#FFE600] transition-colors"
                    />
                    {!isPublicPreview && (
                      <span className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-[#FFE600] text-[#111316] border-2 border-[#111316] flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                        <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    )}
                  </button>

                  {/* Identity Info */}
                  <div className="flex-1 min-w-0 space-y-3 text-center sm:text-left">
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      {profile.visibility.showFriendCode === true && (
                        <button
                          type="button"
                          data-testid="profile-player-id"
                          onClick={() => void handleCopyOwnFriendCode()}
                          title="Copiar tu clave de amigo"
                          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 chamfer-sm bg-[#FFE600] text-[#111316] font-mono-num text-[11px] font-bold tracking-wider hover:brightness-105 cursor-pointer transition-all"
                        >
                          <span>ID · {profile.playerId}</span>
                          {copiedFriendCode ? (
                            <Check className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <Copy className="w-3 h-3" aria-hidden="true" />
                          )}
                        </button>
                      )}
                      <span className="px-2 py-0.5 chamfer-sm bg-white/10 text-[#CBD5E1] font-mono-num text-[10px]">
                        Desde {createdDateLabel}
                      </span>
                    </div>

                    {editingIdentity && !isPublicPreview ? (
                      <div className="space-y-2.5 max-w-md mx-auto sm:mx-0">
                        <div>
                          <label className="block font-mono-num text-[10px] uppercase tracking-wider text-[#94A3B8] mb-1">
                            Nombre de usuario
                          </label>
                          <input
                            type="text"
                            maxLength={24}
                            value={draftUsername}
                            data-testid="profile-username-input"
                            onChange={(e) => setDraftUsername(e.target.value)}
                            placeholder="Tu nombre de coleccionista"
                            className="w-full px-3 py-2 chamfer-sm bg-[#0A0E15] border border-[#FFE600]/80 text-white text-sm font-display font-bold focus:outline-none focus:ring-2 focus:ring-[#FFE600]/50"
                          />
                        </div>
                        <div>
                          <label className="block font-mono-num text-[10px] uppercase tracking-wider text-[#94A3B8] mb-1">
                            Descripción ({draftBio.length}/200)
                          </label>
                          <textarea
                            rows={2}
                            maxLength={200}
                            value={draftBio}
                            data-testid="profile-bio-input"
                            onChange={(e) => setDraftBio(e.target.value)}
                            placeholder="Escribe una breve bio para tu expediente..."
                            className="w-full px-3 py-2 chamfer-sm bg-[#0A0E15] border border-[#334155] focus:border-[#FFE600] text-white text-xs leading-relaxed resize-none focus:outline-none"
                          />
                        </div>
                        <div className="flex items-center justify-center sm:justify-start gap-2">
                          <TacticalButton
                            type="button"
                            variant="hazard"
                            size="sm"
                            data-testid="profile-save-identity-btn"
                            onClick={saveIdentity}
                          >
                            <Check className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                            Guardar
                          </TacticalButton>
                          <TacticalButton
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setDraftUsername(profile.username);
                              setDraftBio(profile.bio);
                              setDraftBannerCardId(profile.bannerCardId ?? null);
                              setDraftBannerCardOffsetY(
                                typeof profile.bannerCardOffsetY === 'number' &&
                                  Number.isFinite(profile.bannerCardOffsetY)
                                  ? Math.min(100, Math.max(0, Math.round(profile.bannerCardOffsetY)))
                                  : null
                              );
                              setDraftBannerCardFlipX(Boolean(profile.bannerCardFlipX));
                              setDraftBannerElement(sanitizeBannerElement(profile.bannerElement));
                              setEditingIdentity(false);
                            }}
                          >
                            Cancelar
                          </TacticalButton>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                          <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white truncate max-w-full">
                            {profile.username}
                          </h3>
                          {profile.visibility.showBadges !== false && equippedBadges.length > 0 && (
                            <ProfileBadgesRow badges={equippedBadges} size="sm" />
                          )}
                          {!isPublicPreview && equippedBadges.length === 0 && unlockedBadgeIds.size > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playUiSwitch('tab');
                                setActiveTab('badges');
                              }}
                              className="px-2 py-0.5 rounded-full border border-dashed border-[#FFE600]/65 text-[10px] font-semibold text-[#FFE600] hover:bg-[#FFE600]/15 cursor-pointer transition-colors"
                            >
                              + Insignias
                            </button>
                          )}
                        </div>
                        {profile.equippedTitleId && (
                          <div className="flex items-center justify-center sm:justify-start">
                            <ProfileTitleTag titleId={profile.equippedTitleId} size="sm" />
                          </div>
                        )}
                        {(profile.visibility.showBio || !isPublicPreview) && (
                          <p
                            data-testid="profile-bio-display"
                            className={`text-sm leading-relaxed max-w-xl mx-auto sm:mx-0 ${
                              profile.bio
                                ? 'text-[#CBD5E1]'
                                : 'text-[#64748B] italic'
                            }`}
                          >
                            {profile.bio
                              ? profile.bio
                              : isPublicPreview
                              ? ''
                              : 'Sin descripción todavía. Pulsa "Editar perfil" para añadir una.'}
                          </p>
                        )}
                      </>
                    )}
                  </div>

                  {/* Banner Card / Element Picker (only while editing identity — sits on the right where the yellow diamond lives) */}
                  {editingIdentity && !isPublicPreview && (
                    <div className="shrink-0 sm:w-52 p-3 chamfer-sm bg-[#0A0E15]/82 border border-[#FFE600]/55 backdrop-blur-xs space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#FFE600]">
                          Fondo del banner
                        </span>
                        {(draftBannerCardId ||
                          draftBannerElement ||
                          draftBannerCardOffsetY !== null ||
                          draftBannerCardFlipX) && (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playUiSwitch('select');
                              setDraftBannerCardId(null);
                              setDraftBannerCardOffsetY(null);
                              setDraftBannerCardFlipX(false);
                              setDraftBannerElement(null);
                            }}
                            className="font-mono-num text-[9.5px] text-[#94A3B8] hover:text-white underline cursor-pointer"
                          >
                            Por defecto
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        data-testid="profile-pick-banner-card-btn"
                        onClick={() => {
                          soundEngine.playUiSwitch('select');
                          setBannerCardSearch('');
                          setPickingBannerCard(true);
                        }}
                        className="w-full px-2.5 py-2 chamfer-sm bg-white/10 hover:bg-[#FFE600] text-white hover:text-[#111316] border border-white/25 hover:border-[#111316] text-xs font-display font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Palette className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {draftBannerCardId && CARD_MAP[draftBannerCardId]
                            ? `Carta: ${CARD_MAP[draftBannerCardId].title}`
                            : getThemeDefaultBannerCardId(activeTheme.id)
                            ? 'Cambiar carta'
                            : 'Elegir carta'}
                        </span>
                      </button>

                      {(() => {
                        const resolvedDraftCardId =
                          draftBannerCardId !== null
                            ? draftBannerCardId
                            : draftBannerElement && draftBannerElement !== 'auto'
                            ? null
                            : getThemeDefaultBannerCardId(activeTheme.id);
                        const resolvedDraftCard = resolvedDraftCardId
                          ? CARD_MAP[resolvedDraftCardId] ?? null
                          : null;
                        if (!resolvedDraftCard?.imageUrl) return null;
                        const rawPosParts = (resolvedDraftCard.imagePosition ?? '50% 24%')
                          .trim()
                          .split(/\s+/);
                        const parsedDefaultY = Number.parseFloat(rawPosParts[1] ?? '24');
                        const defaultY = Number.isFinite(parsedDefaultY)
                          ? Math.min(100, Math.max(0, Math.round(parsedDefaultY)))
                          : 24;
                        const currentY =
                          typeof draftBannerCardOffsetY === 'number' &&
                          Number.isFinite(draftBannerCardOffsetY)
                            ? Math.min(100, Math.max(0, Math.round(draftBannerCardOffsetY)))
                            : defaultY;
                        return (
                          <div className="space-y-1 pt-2 border-t border-white/10">
                            <div className="flex items-center justify-between gap-2">
                              <label
                                htmlFor="profile-banner-offset-y"
                                className="font-mono-num text-[9.5px] uppercase tracking-wider text-[#94A3B8]"
                              >
                                Altura de la carta
                              </label>
                              <span className="font-mono-num text-[10px] font-bold text-[#FFE600]">
                                {currentY}%
                              </span>
                            </div>
                            <input
                              id="profile-banner-offset-y"
                              data-testid="profile-banner-offset-y-slider"
                              type="range"
                              min={0}
                              max={100}
                              step={1}
                              value={currentY}
                              onChange={(e) => setDraftBannerCardOffsetY(Number(e.target.value))}
                              className="w-full accent-[#FFE600] cursor-pointer h-1.5"
                            />
                            <div className="flex items-center justify-between text-[9px] font-mono-num text-[#64748B]">
                              <span>Arriba</span>
                              {draftBannerCardOffsetY !== null && (
                                <button
                                  type="button"
                                  onClick={() => setDraftBannerCardOffsetY(null)}
                                  className="text-[#94A3B8] hover:text-white underline cursor-pointer"
                                >
                                  Por defecto
                                </button>
                              )}
                              <span>Abajo</span>
                            </div>
                            <button
                              type="button"
                              data-testid="profile-banner-flip-x-btn"
                              aria-pressed={draftBannerCardFlipX}
                              onClick={() => {
                                soundEngine.playUiSwitch('select');
                                setDraftBannerCardFlipX((prev) => !prev);
                              }}
                              className={`mt-1.5 w-full px-2 py-1.5 chamfer-sm border text-[10px] font-display font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                                draftBannerCardFlipX
                                  ? 'bg-[#FFE600] text-[#111316] border-[#111316]'
                                  : 'bg-white/5 text-[#CBD5E1] border-white/15 hover:border-[#FFE600]/65 hover:text-white'
                              }`}
                            >
                              <FlipHorizontal2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Invertir horizontalmente</span>
                            </button>
                          </div>
                        );
                      })()}

                      {!isSeriesProfileTheme(activeTheme.id) && (
                        <div className="space-y-1">
                          <span className="block font-mono-num text-[9.5px] uppercase tracking-wider text-[#94A3B8]">
                            O elemento decorativo
                          </span>
                          <div className="grid grid-cols-3 gap-1">
                            {BANNER_ELEMENT_OPTIONS.map((opt) => {
                              const active =
                                !draftBannerCardId &&
                                (draftBannerElement === opt.id ||
                                  (!draftBannerElement &&
                                    activeTheme.id === 'folio-tactical' &&
                                    opt.id === 'diamond'));
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => {
                                    soundEngine.playUiSwitch('select');
                                    setDraftBannerCardId(null);
                                    setDraftBannerCardOffsetY(null);
                                    setDraftBannerCardFlipX(false);
                                    setDraftBannerElement(opt.id);
                                  }}
                                  className={`px-1 py-1 chamfer-sm text-[9.5px] font-bold border cursor-pointer transition-colors truncate ${
                                    active
                                      ? 'bg-[#FFE600] text-[#111316] border-[#111316]'
                                      : 'bg-white/5 text-[#CBD5E1] border-white/15 hover:border-[#FFE600]/65'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Quick Actions */}
                  <div className="flex sm:flex-col items-center justify-center gap-2 shrink-0">
                    {!isPublicPreview && !editingIdentity && (
                      <button
                        type="button"
                        data-testid="profile-edit-btn"
                        onClick={() => {
                          soundEngine.playUiSwitch('select');
                          setEditingIdentity(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 chamfer-sm bg-[#FFE600] text-[#111316] border border-[#111316] font-display text-xs font-bold hover:brightness-105 cursor-pointer transition-all w-full justify-center"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Editar perfil</span>
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="profile-preview-toggle-btn"
                      onClick={() => {
                        soundEngine.playUiSwitch('tab');
                        setEditingIdentity(false);
                        setIsPublicPreview((p) => !p);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 chamfer-sm border font-mono-num text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors w-full justify-center ${
                        isPublicPreview
                          ? 'bg-[#38BDF8] text-[#082F49] border-[#38BDF8]'
                          : 'bg-white/10 text-[#E2E8F0] border-white/20 hover:border-[#FFE600]'
                      }`}
                    >
                      {isPublicPreview ? (
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{isPublicPreview ? 'Salir vista' : 'Vista pública'}</span>
                    </button>
                  </div>
                </div>
              </ChamferPanel>

              {/* Top Spotlight Row: Featured Card + Favorites List */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Featured Favorite Card */}
                {profile.visibility.showFeaturedCard && (
                  <ChamferPanel
                    variant="light"
                    cut="md"
                    showMarks
                    innerClassName="p-4 sm:p-5 flex flex-col gap-3 h-full"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                      <div className="flex items-center gap-1.5">
                        <Star className="w-4 h-4 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
                        <h4 className="font-display text-sm font-bold">Carta favorita</h4>
                      </div>
                      {!isPublicPreview && (
                        <button
                          type="button"
                          data-testid="profile-pick-featured-btn"
                          onClick={() => {
                            soundEngine.playUiSwitch('select');
                            setFeaturedSearch('');
                            setPickingFeatured(true);
                          }}
                          className="font-mono-num text-[10px] font-bold uppercase tracking-wider px-2 py-1 chamfer-sm border border-[#111316] dark:border-[#FFE600]/60 text-[#111316] dark:text-[#FFE600] hover:bg-[#FFE600] hover:text-[#111316] transition-colors cursor-pointer"
                        >
                          Elegir
                        </button>
                      )}
                    </div>

                    {featuredCard && CARD_MAP[featuredCard.cardId] ? (
                      <button
                        type="button"
                        onClick={() => onInspectCard(featuredCard)}
                        className="flex-1 flex flex-col items-center justify-center gap-2.5 group cursor-pointer"
                      >
                        {isPublicPreview ? (
                          <div className="w-44" data-testid="profile-featured-3d-preview">
                            <CollectibleCard
                              card={CARD_MAP[featuredCard.cardId]}
                              finishId={featuredCard.finishId}
                              serial={featuredCard.serial}
                              interactiveTilt={true}
                              fluidSize
                              size="sm"
                            />
                          </div>
                        ) : (
                          (() => {
                            const def = CARD_MAP[featuredCard.cardId];
                            const finish = FINISH_MAP[featuredCard.finishId];
                            const finishAccent = finish?.edgeColor ?? def.accentHex;
                            return (
                              <div
                                data-testid="profile-featured-flat-preview"
                                className="w-44 aspect-[2.5/3.5] relative overflow-hidden rounded-[6px] border-2 bg-[#0E121A] shadow-sm"
                                style={{ borderColor: finishAccent }}
                              >
                                {def.imageUrl ? (
                                  <ResilientImage
                                    src={def.imageUrl}
                                    alt={def.title}
                                    quality="preview"
                                    style={{ objectPosition: def.imagePosition ?? '50% 24%' }}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div
                                    className="w-full h-full flex flex-col items-center justify-center p-3 text-center text-white"
                                    style={{
                                      background: `linear-gradient(135deg, ${def.accentHex}, ${def.paperHex})`,
                                    }}
                                  >
                                    <span className="font-mono-num text-[10px] opacity-80">
                                      {def.setNumber}
                                    </span>
                                    <span className="font-display text-sm font-bold leading-tight mt-1">
                                      {def.title}
                                    </span>
                                  </div>
                                )}
                                <div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-0"
                                  style={{
                                    background: `linear-gradient(135deg, ${finishAccent}26 0%, transparent 48%, ${finish?.lightLeakColor ?? finishAccent}1A 100%)`,
                                  }}
                                />
                                <div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-x-0 bottom-0 h-1.5"
                                  style={{ background: finishAccent }}
                                />
                              </div>
                            );
                          })()
                        )}
                        <div className="text-center">
                          <p className="font-display text-sm font-bold">
                            {CARD_MAP[featuredCard.cardId].title}
                          </p>
                          <p className="font-mono-num text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                            {FINISH_MAP[featuredCard.finishId]?.name} · #{String(featuredCard.serial).padStart(4, '0')}
                          </p>
                        </div>
                      </button>
                    ) : (
                      <div className="flex-1 flex flex-col items-center justify-center py-8 text-center space-y-2 border border-dashed border-[#CBD5E1] dark:border-[#334155] chamfer-sm">
                        <Sparkles className="w-6 h-6 text-[#94A3B8]" aria-hidden="true" />
                        <p className="text-xs text-[#64748B] dark:text-[#94A3B8] max-w-[14rem]">
                          Aún no has destacado ninguna carta favorita.
                        </p>
                      </div>
                    )}
                  </ChamferPanel>
                )}

                {/* Favorites List (swapped into spotlight row alongside Carta favorita) */}
                {profile.visibility.showFavorites && (
                  <div className={profile.visibility.showFeaturedCard ? 'lg:col-span-2' : 'lg:col-span-3'}>
                    <ChamferPanel
                      variant="light"
                      cut="md"
                      showMarks
                      innerClassName="p-4 sm:p-5 space-y-3 h-full flex flex-col"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                        <div className="flex items-center gap-2">
                          <Heart className="w-4 h-4 text-[#F43F5E] fill-[#F43F5E]" aria-hidden="true" />
                          <h4 className="font-display text-sm font-bold">
                            Lista de cartas favoritas
                          </h4>
                          <span className="font-mono-num text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                            ({favoriteCards.length})
                          </span>
                        </div>
                        {!isPublicPreview && (
                          <button
                            type="button"
                            data-testid="profile-add-favorite-btn"
                            onClick={() => {
                              soundEngine.playUiSwitch('select');
                              setFavoritesSearch('');
                              setPickingFavorites(true);
                            }}
                            className="inline-flex items-center gap-1 font-mono-num text-[10px] font-bold uppercase tracking-wider px-2 py-1 chamfer-sm border border-[#F43F5E]/60 text-[#E11D48] dark:text-[#FB7185] hover:bg-[#F43F5E] hover:text-white transition-colors cursor-pointer"
                          >
                            <Plus className="w-3 h-3" aria-hidden="true" />
                            <span>Añadir</span>
                          </button>
                        )}
                      </div>

                      {favoriteCards.length === 0 ? (
                        <div className="flex-1 flex flex-col items-center justify-center py-8 text-center text-xs text-[#64748B] dark:text-[#94A3B8] border border-dashed border-[#CBD5E1] dark:border-[#334155] chamfer-sm px-4">
                          Pulsa <strong>+ Añadir</strong> o el corazón en el Inspector 360° para compartir tus cartas favoritas con tus amigos.
                        </div>
                      ) : (
                        <div
                          data-testid="profile-favorites-list"
                          className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-[24rem] overflow-y-auto pr-1"
                        >
                          {favoriteCards.map((inst) => {
                            const def = CARD_MAP[inst.cardId];
                            return (
                              <div
                                key={inst.instanceId}
                                className="relative group bg-white dark:bg-[#151B27] border border-[#DCE2EA] dark:border-[#283244] hover:border-[#111316] dark:hover:border-[#FFE600] p-2 chamfer-sm transition-colors flex flex-col gap-1.5"
                              >
                                <button
                                  type="button"
                                  onClick={() => onInspectCard(inst)}
                                  className="cursor-pointer w-full flex flex-col items-center gap-1.5"
                                >
                                  <div className="w-full">
                                    <CollectibleCard
                                      card={def}
                                      finishId={inst.finishId}
                                      serial={inst.serial}
                                      interactiveTilt={false}
                                      fluidSize
                                      size="sm"
                                    />
                                  </div>
                                  <div className="w-full text-center">
                                    <p className="font-display text-[11px] font-bold truncate">
                                      {def.title}
                                    </p>
                                    <p className="font-mono-num text-[9px] text-[#64748B] dark:text-[#94A3B8] truncate">
                                      {FINISH_MAP[inst.finishId]?.name}
                                    </p>
                                  </div>
                                </button>

                                {!isPublicPreview && (
                                  <div className="flex items-center justify-center gap-1 pt-0.5 border-t border-[#E2E8F0] dark:border-white/10">
                                    <button
                                      type="button"
                                      title="Destacar como carta favorita"
                                      onClick={() => {
                                        soundEngine.playCardSnap();
                                        onUpdateProfile({
                                          ...profile,
                                          featuredCardInstanceId: inst.instanceId,
                                        });
                                      }}
                                      className={`p-1 rounded-full cursor-pointer transition-colors ${
                                        profile.featuredCardInstanceId === inst.instanceId
                                          ? 'text-[#B45309] dark:text-[#FFE600]'
                                          : 'text-[#94A3B8] hover:text-[#B45309] dark:hover:text-[#FFE600]'
                                      }`}
                                    >
                                      <Star
                                        className={`w-3.5 h-3.5 ${
                                          profile.featuredCardInstanceId === inst.instanceId
                                            ? 'fill-current'
                                            : ''
                                        }`}
                                        aria-hidden="true"
                                      />
                                    </button>
                                    <button
                                      type="button"
                                      title="Quitar de favoritos"
                                      onClick={() => {
                                        soundEngine.playUiSwitch('select');
                                        onToggleFavorite(inst.instanceId);
                                      }}
                                      className="p-1 rounded-full text-[#F43F5E] hover:bg-[#F43F5E]/10 cursor-pointer transition-colors"
                                    >
                                      <Heart className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </ChamferPanel>
                  </div>
                )}
              </div>

              {/* Unified Showcase Board + Reactions + Guestbook */}
              <ChamferPanel
                variant="dark"
                cut="lg"
                showMarks
                innerClassName="p-4 sm:p-6 space-y-5"
              >
                {profile.visibility.showShowcase && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                      <div className="flex items-center gap-2">
                        <Layers className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />
                        <h4 className="font-display text-base font-bold text-white">
                          {showcaseConfig.mode === 'corkboard' ? 'Tablón de exposición' : 'Vitrina 3D'}
                        </h4>
                        <span className="font-mono-num text-[10px] text-[#94A3B8]">
                          ({showcaseConfig.items.length}/{MAX_SHOWCASE_CARDS})
                        </span>
                      </div>
                      {!isPublicPreview && onOpenShowcase && (
                        <TacticalButton
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            onClose();
                            onOpenShowcase();
                          }}
                        >
                          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Decorar vitrina</span>
                        </TacticalButton>
                      )}
                    </div>

                    <ShowcaseDisplay
                      config={showcaseConfig}
                      cards={collector.cards}
                      readOnly
                      compact
                      onInspectCard={onInspectCard}
                    />
                  </>
                )}

                {/* United Reactions Strip + Guestbook attached to the Showcase */}
                <div className={profile.visibility.showShowcase ? 'pt-4 border-t border-white/10 space-y-4' : 'space-y-4'}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#94A3B8] mr-1">
                        Reacciones a la vitrina
                      </span>
                      {SHOWCASE_REACTIONS.map((rx) => (
                        <span
                          key={rx.id}
                          title={rx.label}
                          className="inline-flex items-center gap-1 px-2.5 py-1 chamfer-sm bg-white/10 border border-white/15 font-mono-num text-[11px] text-white font-bold"
                        >
                          <span>{rx.emoji}</span>
                          <span>{myReactionCounts?.[rx.id] ?? 0}</span>
                        </span>
                      ))}
                    </div>
                    {unreadExtrasTotal > 0 && !isPublicPreview && onMarkExtrasRead && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playUiSwitch('select');
                          onMarkExtrasRead();
                        }}
                        className="px-2.5 py-1 chamfer-sm bg-[#FFE600] text-[#111316] font-mono-num text-[10px] font-bold hover:brightness-105 cursor-pointer"
                      >
                        {unreadExtrasTotal} novedad{unreadExtrasTotal > 1 ? 'es' : ''} · Marcar leído
                      </button>
                    )}
                  </div>

                  {!isPublicPreview && (
                    <div className="space-y-2.5 pt-2 border-t border-white/10">
                      <div className="flex items-center gap-2">
                        <MessageCircle className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />
                        <h5 className="font-display text-sm font-bold text-white">Libro de firmas</h5>
                        <span className="font-mono-num text-[10px] text-[#94A3B8]">
                          ({myGuestbookNotes.length} notas · {totalReactionsReceived} reacciones · máx. 1 firma/semana por persona)
                        </span>
                      </div>

                      {myGuestbookNotes.length === 0 ? (
                        <div className="py-5 text-center text-xs text-[#94A3B8] border border-dashed border-white/20 chamfer-sm bg-black/20">
                          Aún no tienes recados en tu vitrina. Cuando un amigo o visitante te firme, aparecerá aquí.
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-60 overflow-y-auto pr-1" data-testid="profile-guestbook-list">
                          {myGuestbookNotes.map((note) => (
                            <div
                              key={note.id}
                              className="flex items-start justify-between gap-3 p-2.5 chamfer-sm bg-white/5 border border-white/12"
                            >
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-display text-xs font-bold text-white truncate">
                                    {note.fromName}
                                  </span>
                                  <span className="font-mono-num text-[9.5px] text-[#94A3B8]">
                                    {note.fromId} ·{' '}
                                    {new Date(note.createdAt).toLocaleDateString('es-ES', {
                                      day: '2-digit',
                                      month: 'short',
                                    })}
                                  </span>
                                </div>
                                <p className="text-xs text-[#E2E8F0] break-words">
                                  {note.text}
                                </p>
                              </div>
                              {onDeleteGuestbookNote && (
                                <button
                                  type="button"
                                  title="Borrar recado"
                                  onClick={() => {
                                    soundEngine.playUiSwitch('toggle');
                                    onDeleteGuestbookNote(note.id);
                                  }}
                                  className="p-1 text-[#94A3B8] hover:text-rose-400 cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </ChamferPanel>

              {/* Collector Stats Grid (moved to lower full-width row) */}
              <ChamferPanel
                variant="light"
                cut="md"
                showMarks
                innerClassName="p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 bg-[#FFE600] border border-[#111316]" aria-hidden="true" />
                    <h4 className="font-display text-sm font-bold">
                      Estadísticas del perfil
                    </h4>
                  </div>
                  {!isPublicPreview && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('settings')}
                      className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] hover:text-[#111316] dark:hover:text-[#FFE600] cursor-pointer"
                    >
                      Configurar →
                    </button>
                  )}
                </div>

                {visibleStatEntries.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                    No hay estadísticas visibles. Puedes activarlas en la pestaña Ajustes.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                    {visibleStatEntries.map((entry) => (
                      <div
                        key={entry.key}
                        data-testid={`profile-stat-${entry.key}`}
                        data-masked={entry.masked ? 'true' : 'false'}
                        className={`relative p-3 chamfer-sm border ${
                          entry.masked
                            ? 'bg-[#E2E8F0]/60 dark:bg-[#141A24] border-[#CBD5E1] dark:border-[#2B3444] opacity-85'
                            : 'bg-white dark:bg-[#151B27] border-[#DCE2EA] dark:border-[#283244]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono-num text-[9px] uppercase tracking-[0.1em] text-[#64748B] dark:text-[#94A3B8] truncate">
                            {entry.label}
                          </span>
                          {entry.masked && (
                            <Lock className="w-3 h-3 text-[#64748B] shrink-0" aria-hidden="true" />
                          )}
                        </div>
                        <div
                          className={`font-display text-lg sm:text-xl font-bold mt-1 tabular-nums ${
                            entry.masked
                              ? 'text-[#64748B] dark:text-[#64748B]'
                              : 'text-[#111316] dark:text-[#FFE600]'
                          }`}
                        >
                          {entry.value}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ChamferPanel>

              {/* Wishlist (3–5 cartas que buscas) */}
              {(profile.visibility.showWishlist !== false || !isPublicPreview) && (
                <ChamferPanel
                  variant="light"
                  cut="md"
                  showMarks
                  innerClassName="p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
                      <h4 className="font-display text-sm font-bold">Lista de deseados (Wishlist)</h4>
                      <span className="font-mono-num text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                        ({myWishlist.length}/{MAX_WISHLIST_ITEMS})
                      </span>
                    </div>
                    {!isPublicPreview && (
                      <button
                        type="button"
                        data-testid="profile-edit-wishlist-btn"
                        onClick={() => {
                          soundEngine.playUiSwitch('select');
                          setPickingWishlist(true);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 chamfer-sm border border-[#111316] dark:border-[#FFE600]/60 text-[10px] font-mono-num font-bold uppercase tracking-wider hover:bg-[#FFE600] hover:text-[#111316] cursor-pointer transition-colors"
                      >
                        <Plus className="w-3 h-3" aria-hidden="true" />
                        <span>Editar wishlist</span>
                      </button>
                    )}
                  </div>

                  {myWishlist.length === 0 ? (
                    <div className="py-6 text-center text-xs text-[#64748B] dark:text-[#94A3B8] border border-dashed border-[#CBD5E1] dark:border-[#334155] chamfer-sm">
                      Marca de 3 a {MAX_WISHLIST_ITEMS} cartas que estés buscando. Al visitar a un amigo verás al instante si tiene repetidas.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5" data-testid="profile-wishlist-grid">
                      {myWishlist.map((item) => {
                        const def = CARD_MAP[item.cardId];
                        if (!def) return null;
                        return (
                          <div
                            key={item.cardId}
                            className="relative bg-white dark:bg-[#151B27] border border-[#DCE2EA] dark:border-[#283244] p-1.5 chamfer-sm flex flex-col gap-1"
                          >
                            <div className="aspect-[2.5/3.5] overflow-hidden rounded-[2px] bg-[#0D1017]">
                              {def.imageUrl ? (
                                <img
                                  src={def.imageUrl}
                                  alt={def.title}
                                  className="w-full h-full object-cover"
                                  style={{ objectPosition: def.imagePosition ?? '50% 25%' }}
                                  loading="lazy"
                                />
                              ) : (
                                <div
                                  className="w-full h-full"
                                  style={{ background: `linear-gradient(135deg, ${def.accentHex}, ${def.paperHex})` }}
                                />
                              )}
                            </div>
                            <p className="font-display text-[10.5px] font-bold truncate text-center">
                              {def.title}
                            </p>
                            {!isPublicPreview && (
                              <button
                                type="button"
                                title="Quitar de wishlist"
                                onClick={() => {
                                  soundEngine.playUiSwitch('select');
                                  toggleWishlistCard(item.cardId);
                                }}
                                className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white hover:bg-rose-600 flex items-center justify-center cursor-pointer"
                              >
                                <X className="w-3 h-3" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </ChamferPanel>
              )}

            </div>
          )}

          {/* TAB: AMIGOS ONLINE */}
          {activeTab === 'friends' && (
            <div className="p-4 sm:p-6 space-y-5" data-testid="profile-friends-tab-panel">
              {/* Toggle: Lista / Recomendados / Agregar amigo */}
              <div
                className="grid grid-cols-3 gap-2"
                role="tablist"
                aria-label="Cambiar entre Lista de amigos, Recomendados y Agregar amigo"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={friendsSubTab === 'list'}
                  data-testid="friends-subtab-list"
                  onClick={() => {
                    soundEngine.playUiSwitch('tab');
                    setFriendsSubTab('list');
                  }}
                  className={`flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-3 chamfer-md border-2 font-display text-xs sm:text-base font-bold transition-all cursor-pointer ${
                    friendsSubTab === 'list'
                      ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] border-[#111316] dark:border-[#FFE600] shadow-[0_6px_18px_rgba(255,230,0,0.16)]'
                      : 'bg-white/90 dark:bg-[#151B27]/90 text-[#334155] dark:text-[#CBD5E1] border-[#CBD5E1] dark:border-[#2E384A] hover:border-[#111316] dark:hover:border-[#FFE600]'
                  }`}
                >
                  <Users className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Lista</span>
                  <span
                    className={`font-mono-num text-[10px] sm:text-[11px] font-bold px-1.5 sm:px-2 py-0.5 chamfer-sm ${
                      friendsSubTab === 'list'
                        ? 'bg-white/15 dark:bg-black/15 text-white dark:text-[#111316]'
                        : 'bg-slate-100 dark:bg-[#1E2635] text-[#475569] dark:text-[#CBD5E1]'
                    }`}
                  >
                    {friends.length}
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={friendsSubTab === 'recommended'}
                  data-testid="friends-subtab-recommended"
                  onClick={() => {
                    soundEngine.playUiSwitch('tab');
                    setFriendsSubTab('recommended');
                  }}
                  className={`flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-3 chamfer-md border-2 font-display text-xs sm:text-base font-bold transition-all cursor-pointer ${
                    friendsSubTab === 'recommended'
                      ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] border-[#111316] dark:border-[#FFE600] shadow-[0_6px_18px_rgba(255,230,0,0.16)]'
                      : 'bg-white/90 dark:bg-[#151B27]/90 text-[#334155] dark:text-[#CBD5E1] border-[#CBD5E1] dark:border-[#2E384A] hover:border-[#111316] dark:hover:border-[#FFE600]'
                  }`}
                >
                  <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Recomendados</span>
                  {recommendedFriends.length > 0 && (
                    <span
                      className={`font-mono-num text-[10px] sm:text-[11px] font-bold px-1.5 sm:px-2 py-0.5 chamfer-sm ${
                        friendsSubTab === 'recommended'
                          ? 'bg-white/15 dark:bg-black/15 text-white dark:text-[#111316]'
                          : 'bg-[#E11D48] text-white'
                      }`}
                    >
                      {recommendedFriends.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={friendsSubTab === 'add'}
                  data-testid="friends-subtab-add"
                  onClick={() => {
                    soundEngine.playUiSwitch('tab');
                    setFriendsSubTab('add');
                  }}
                  className={`flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-3 chamfer-md border-2 font-display text-xs sm:text-base font-bold transition-all cursor-pointer ${
                    friendsSubTab === 'add'
                      ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] border-[#111316] dark:border-[#FFE600] shadow-[0_6px_18px_rgba(255,230,0,0.16)]'
                      : 'bg-white/90 dark:bg-[#151B27]/90 text-[#334155] dark:text-[#CBD5E1] border-[#CBD5E1] dark:border-[#2E384A] hover:border-[#111316] dark:hover:border-[#FFE600]'
                  }`}
                >
                  <UserPlus className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Agregar amigo</span>
                </button>
              </div>

              {friendsSubTab === 'recommended' && (
                <ChamferPanel
                  variant="light"
                  cut="md"
                  showMarks
                  innerClassName="p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                    <div className="min-w-0 flex-1">
                      <h4 className="font-display text-sm font-bold flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
                        <span>Recomendados</span>
                        <span className="font-mono-num text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                          ({recommendedFriends.length})
                        </span>
                      </h4>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                        Gente que te agregó, te envió regalos, mensajes, firmas o reacciones, y amigos de tus amigos que aún no están en tu lista.
                      </p>
                    </div>
                    {onRefreshRecommendedFriends && (
                      <button
                        type="button"
                        disabled={isRefreshingRecommended || socialStatus !== 'online'}
                        data-testid="recommended-refresh-btn"
                        onClick={() => {
                          soundEngine.playUiSwitch('select');
                          onRefreshRecommendedFriends();
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 chamfer-sm bg-white dark:bg-[#1E2635] border border-[#CBD5E1] dark:border-[#334155] hover:border-[#111316] dark:hover:border-[#FFE600] text-[#334155] dark:text-[#E2E8F0] text-[11px] font-display font-bold cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${isRefreshingRecommended ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>{isRefreshingRecommended ? 'Buscando...' : 'Actualizar'}</span>
                      </button>
                    )}
                  </div>

                  {socialError && (
                    <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                      {socialError}
                    </p>
                  )}
                  {socialSuccess && (
                    <p role="status" className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      {socialSuccess}
                    </p>
                  )}

                  {recommendedFriends.length === 0 ? (
                    <div className="py-10 text-center space-y-3 border border-dashed border-[#CBD5E1] dark:border-[#334155] chamfer-sm">
                      <Sparkles className="w-7 h-7 mx-auto text-[#94A3B8]" aria-hidden="true" />
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8] max-w-sm mx-auto">
                        No tienes recomendaciones pendientes ahora mismo. Si algún amigo antiguo te añadió antes de esta actualización, aparecerá aquí automáticamente la próxima vez que abra Folio.
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        {onExploreRandom && (
                          <button
                            type="button"
                            disabled={isExploring || socialStatus !== 'online'}
                            onClick={() => {
                              soundEngine.playUiSwitch('select');
                              onExploreRandom();
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 chamfer-sm bg-gradient-to-r from-[#0EA5E9] to-[#6366F1] text-white text-xs font-display font-bold cursor-pointer hover:brightness-110 disabled:opacity-50"
                          >
                            <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Explorar vitrinas</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playUiSwitch('tab');
                            setFriendsSubTab('add');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 chamfer-sm bg-[#FFE600] text-[#111316] border border-[#111316] text-xs font-display font-bold cursor-pointer hover:brightness-105"
                        >
                          <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Agregar amigo</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3" data-testid="recommended-friends-list">
                      {recommendedFriends.map((rec) => {
                        const rawAvatarCard = rec.summary.avatar?.card ?? null;
                        const avatarCard =
                          rawAvatarCard &&
                          CARD_MAP[rawAvatarCard.cardId] &&
                          FINISH_MAP[rawAvatarCard.finishId]
                            ? rawAvatarCard
                            : null;
                        const badges: ProfileBadgeDef[] = rec.summary.showBadges
                          ? rec.summary.equippedBadgeIds
                              .map((id) => PROFILE_BADGE_MAP[id])
                              .filter((b): b is ProfileBadgeDef => Boolean(b))
                          : [];
                        const whenLabel =
                          rec.createdAt > 0
                            ? new Date(rec.createdAt).toLocaleDateString('es-ES', {
                                day: '2-digit',
                                month: 'short',
                              })
                            : '';
                        const isFriendOfFriend = rec.source === 'friend_of_friend';
                        const mutualCount = rec.mutualFriendNames?.length ?? 0;
                        return (
                          <div
                            key={rec.playerId}
                            data-testid={`recommended-friend-card-${rec.playerId}`}
                            className="p-3.5 chamfer-sm bg-[#10141D] border border-[#2E384A] hover:border-[#FFE600]/80 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <ProfileAvatarCrop
                                avatar={rec.summary.avatar?.config ?? null}
                                card={avatarCard}
                                username={rec.summary.username}
                                sizeClass="w-12 h-12 shrink-0"
                                shape="circle"
                                compact
                                className="border-2 border-[#FFE600]/65"
                              />
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-display text-sm font-bold text-white truncate">
                                    {rec.summary.username}
                                  </span>
                                  {badges.length > 0 && (
                                    <ProfileBadgesRow badges={badges} size="xs" />
                                  )}
                                  {(() => {
                                    const sourceMeta =
                                      rec.source === 'added_you'
                                        ? {
                                            label: 'Te agregó',
                                            cls: 'bg-[#22C55E]/15 text-[#4ADE80] border-[#22C55E]/40',
                                          }
                                        : rec.source === 'gift'
                                          ? {
                                              label: 'Te envió regalo',
                                              cls: 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/40',
                                            }
                                          : rec.source === 'chat'
                                            ? {
                                                label: 'Te escribió',
                                                cls: 'bg-[#A855F7]/15 text-[#D8B4FE] border-[#A855F7]/40',
                                              }
                                            : rec.source === 'coop'
                                              ? {
                                                  label: 'Tablero co-op',
                                                  cls: 'bg-[#14B8A6]/15 text-[#5EEAD4] border-[#14B8A6]/40',
                                                }
                                              : rec.source === 'reaction'
                                                ? {
                                                    label: 'Reaccionó',
                                                    cls: 'bg-[#FB7185]/15 text-[#FDA4AF] border-[#FB7185]/40',
                                                  }
                                                : rec.source === 'friend_of_friend'
                                                  ? {
                                                      label:
                                                        mutualCount > 1
                                                          ? `${mutualCount} en común`
                                                          : 'Amigo de amigo',
                                                      cls: 'bg-[#6366F1]/20 text-[#A5B4FC] border-[#6366F1]/45',
                                                    }
                                                  : {
                                                      label: 'Firmó tu libro',
                                                      cls: 'bg-[#38BDF8]/15 text-[#7DD3FC] border-[#38BDF8]/40',
                                                    };
                                    return (
                                      <span
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 chamfer-sm text-[9.5px] font-mono-num font-bold uppercase tracking-wider border ${sourceMeta.cls}`}
                                      >
                                        {sourceMeta.label}
                                      </span>
                                    );
                                  })()}
                                  {whenLabel && !isFriendOfFriend && (
                                    <span className="font-mono-num text-[10px] text-[#94A3B8]">
                                      {whenLabel}
                                    </span>
                                  )}
                                </div>
                                {rec.summary.equippedTitleId && (
                                  <ProfileTitleTag titleId={rec.summary.equippedTitleId} size="xs" />
                                )}
                                {rec.note && (
                                  <p
                                    className={`text-[11px] truncate ${
                                      isFriendOfFriend
                                        ? 'text-[#C7D2FE] font-medium'
                                        : 'text-[#CBD5E1] italic'
                                    }`}
                                  >
                                    {isFriendOfFriend ? rec.note : `«${rec.note}»`}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 justify-end">
                              <button
                                type="button"
                                disabled={isAddingFriend || socialStatus !== 'online'}
                                data-testid={`recommended-add-back-${rec.playerId}`}
                                onClick={() => {
                                  soundEngine.playCardSnap();
                                  onAddFriend?.(rec.playerId);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-2 chamfer-sm bg-[#FFE600] hover:brightness-105 text-[#111316] border border-[#111316] text-xs font-display font-bold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-all"
                              >
                                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{isFriendOfFriend ? 'Agregar amigo' : 'Agregar de vuelta'}</span>
                              </button>
                              <button
                                type="button"
                                aria-label={`Descartar a ${rec.summary.username}`}
                                data-testid={`recommended-dismiss-${rec.playerId}`}
                                onClick={() => {
                                  soundEngine.playUiSwitch('select');
                                  onDismissRecommendedFriend?.(rec.playerId);
                                }}
                                className="w-9 h-9 chamfer-sm bg-white/10 hover:bg-rose-600/80 text-[#CBD5E1] hover:text-white border border-white/15 flex items-center justify-center cursor-pointer transition-colors"
                              >
                                <X className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </ChamferPanel>
              )}

              {friendsSubTab === 'add' && (
              <>
              {/* Own Friend Code Banner */}
              <ChamferPanel
                variant="dark"
                cut="md"
                showMarks
                innerClassName="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        socialStatus === 'online'
                          ? 'bg-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.8)]'
                          : socialStatus === 'connecting'
                            ? 'bg-[#FFE600] animate-pulse'
                            : 'bg-[#64748B]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#CBD5E1]">
                      {socialStatus === 'online'
                        ? 'En línea · Red de amigos activa'
                        : socialStatus === 'connecting'
                          ? 'Conectando a la red de amigos...'
                          : socialStatus === 'unsupported'
                            ? 'Red no disponible en este navegador'
                            : 'Reconectando con la red de amigos...'}
                    </span>
                  </div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-white">
                    Tu clave de amigo
                  </h3>
                  <p className="text-xs text-[#94A3B8]">
                    Comparte tu identificador único para que otros coleccionistas vean tu perfil público y te inviten a intercambiar. Sin registro ni inicio de sesión.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <code
                    data-testid="own-friend-code-display"
                    className="px-3.5 py-2 chamfer-sm bg-[#0A0E15] border border-[#FFE600]/80 text-[#FFE600] font-mono-num text-sm sm:text-base font-bold tracking-[0.12em]"
                  >
                    {profile.playerId}
                  </code>
                  <TacticalButton
                    type="button"
                    variant="hazard"
                    size="sm"
                    data-testid="copy-own-friend-code-btn"
                    onClick={() => void handleCopyOwnFriendCode()}
                  >
                    {copiedFriendCode ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copiada</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copiar</span>
                      </>
                    )}
                  </TacticalButton>
                </div>
              </ChamferPanel>

              {/* Add Friend Form */}
              <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-4 sm:p-5 space-y-3">
                <div className="border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                  <h4 className="font-display text-sm font-bold flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
                    <span>Agregar amigo por clave</span>
                  </h4>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Introduce la clave única (formato FL-XXXX-XXXX) que te haya compartido otra persona.
                  </p>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!onAddFriend) return;
                    const ok = onAddFriend(friendCodeInput);
                    if (ok) {
                      soundEngine.playCardSnap();
                      setFriendCodeInput('');
                    }
                  }}
                  className="flex flex-col sm:flex-row gap-2.5"
                >
                  <input
                    type="text"
                    value={friendCodeInput}
                    onChange={(e) => {
                      setFriendCodeInput(e.target.value.toUpperCase());
                      if (socialError || socialSuccess) onClearSocialFeedback?.();
                    }}
                    placeholder="FL-ABCD-EFGH"
                    maxLength={14}
                    data-testid="add-friend-code-input"
                    className="flex-1 px-3.5 py-2 chamfer-sm bg-white dark:bg-[#151B27] border border-[#CBD5E1] dark:border-[#2E384A] font-mono-num text-sm tracking-wider uppercase focus:outline-none focus:border-[#111316] dark:focus:border-[#FFE600]"
                  />
                  <TacticalButton
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={isAddingFriend || !friendCodeInput.trim()}
                    data-testid="add-friend-submit-btn"
                  >
                    <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isAddingFriend ? 'Buscando...' : 'Agregar amigo'}</span>
                  </TacticalButton>
                </form>

                {socialError && (
                  <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {socialError}
                  </p>
                )}
                {socialSuccess && (
                  <p role="status" className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    {socialSuccess}
                  </p>
                )}
              </ChamferPanel>
              </>
              )}

              {friendsSubTab === 'list' && (
              <>
              {/* Entry alert if new guestbook notes or reactions arrived */}
              {unreadExtrasTotal > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 chamfer-sm bg-[#FEFCE8] dark:bg-[#221D0B] border border-[#111316] dark:border-[#FFE600]">
                  <span className="text-xs font-semibold text-[#111316] dark:text-[#FFE600]">
                    Tienes {unreadGuestbookCount > 0 ? `${unreadGuestbookCount} recado${unreadGuestbookCount > 1 ? 's' : ''}` : ''}
                    {unreadGuestbookCount > 0 && unreadReactionsCount > 0 ? ' y ' : ''}
                    {unreadReactionsCount > 0 ? `${unreadReactionsCount} reacción${unreadReactionsCount > 1 ? 'es' : ''}` : ''} nueva{unreadExtrasTotal > 1 ? 's' : ''} en tu vitrina.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUiSwitch('tab');
                      onMarkExtrasRead?.();
                      setActiveTab('profile');
                    }}
                    className="px-2.5 py-1 chamfer-sm bg-[#111316] text-[#FFE600] text-[11px] font-bold cursor-pointer hover:brightness-110"
                  >
                    Ver mi vitrina
                  </button>
                </div>
              )}

              {/* Friends List */}
              <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#111316] dark:text-[#FFE600]" aria-hidden="true" />
                    <h4 className="font-display text-sm font-bold">Lista de amigos</h4>
                    <span className="font-mono-num text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                      ({onlineFriendsCount} en línea · {friends.length} total)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {onExploreRandom && (
                      <button
                        type="button"
                        disabled={isExploring || socialStatus !== 'online'}
                        onClick={() => {
                          soundEngine.playUiSwitch('select');
                          onExploreRandom();
                        }}
                        data-testid="friends-explore-random-btn"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 chamfer-sm bg-gradient-to-r from-[#0EA5E9] to-[#6366F1] text-white text-[11px] font-bold hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
                        title="Saltar a la vitrina de un jugador público aleatorio"
                      >
                        <Compass className={`w-3.5 h-3.5 ${isExploring ? 'animate-spin' : ''}`} aria-hidden="true" />
                        <span>{isExploring ? 'Explorando...' : 'Explorar'}</span>
                      </button>
                    )}
                    {onOpenChatWithFriend && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playUiSwitch('tab');
                          onOpenChatWithFriend();
                        }}
                        data-testid="friends-tab-open-chat-btn"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 chamfer-sm bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] text-[11px] font-bold hover:brightness-110 transition-all cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Abrir chat</span>
                        {totalUnreadChat > 0 && (
                          <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-[#E11D48] text-white font-mono-num text-[9.5px] leading-none">
                            {totalUnreadChat > 99 ? '99+' : totalUnreadChat}
                          </span>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {friends.length === 0 ? (
                  <div className="py-10 text-center space-y-3 border border-dashed border-[#CBD5E1] dark:border-[#334155] chamfer-sm">
                    <Users className="w-7 h-7 mx-auto text-[#94A3B8]" aria-hidden="true" />
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8] max-w-sm mx-auto">
                      Todavía no has agregado ningún amigo. Pulsa <strong>Agregar amigo</strong> para ver tu clave o introducir la de otra persona.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playUiSwitch('tab');
                        setFriendsSubTab('add');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 chamfer-sm bg-[#FFE600] text-[#111316] border border-[#111316] text-xs font-display font-bold cursor-pointer hover:brightness-105"
                    >
                      <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Agregar amigo</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3" data-testid="friends-list-grid">
                    {friends.map((friend) => {
                      const rawAvatarCard = friend.profile.avatar?.card ?? null;
                      const avatarCard =
                        rawAvatarCard && CARD_MAP[rawAvatarCard.cardId] && FINISH_MAP[rawAvatarCard.finishId]
                          ? rawAvatarCard
                          : null;
                      const badges: ProfileBadgeDef[] = friend.profile.showBadges
                        ? friend.profile.equippedBadgeIds
                            .map((id) => PROFILE_BADGE_MAP[id])
                            .filter((b): b is ProfileBadgeDef => Boolean(b))
                        : [];
                      const statusText = formatLastSeenLabel(friend.online, friend.lastSeenAt);
                      const friendTheme = resolveProfileTheme(friend.profile.profileThemeId);
                      const wm = computeWishlistMatches(
                        myWishlist,
                        friend.profile.ownedCardIds ?? [],
                        friend.profile.duplicateCardIds ?? [],
                        friend.profile.wishlist ?? [],
                        myOwnedSummary.ownedCardIds,
                        myOwnedSummary.duplicateCardIds
                      );

                      return (
                        <div
                          key={friend.playerId}
                          data-testid={`friend-card-${friend.playerId}`}
                          style={{ borderColor: friendTheme.borderHex }}
                          className="relative overflow-hidden p-3.5 sm:p-4 chamfer-sm bg-[#10141D] border text-white hover:ring-2 hover:ring-[#FFE600]/80 transition-all"
                        >
                          <ProfileHeroBannerBackdrop
                            themeId={friend.profile.profileThemeId}
                            bannerCardId={friend.profile.bannerCardId}
                            bannerCardOffsetY={friend.profile.bannerCardOffsetY}
                            bannerCardFlipX={friend.profile.bannerCardFlipX}
                            bannerElement={sanitizeBannerElement(friend.profile.bannerElement)}
                          />

                          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-3.5 min-w-0 flex-1">
                              {/* Avatar with classic green online dot at bottom-right */}
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playUiSwitch('tab');
                                  onOpenFriendProfile?.(friend);
                                }}
                                className="relative shrink-0 cursor-pointer focus:outline-none"
                                title={`Ver perfil de ${friend.profile.username}`}
                              >
                                <ProfileAvatarCrop
                                  avatar={friend.profile.avatar?.config ?? null}
                                  card={avatarCard}
                                  username={friend.profile.username}
                                  sizeClass="w-14 h-14 sm:w-16 sm:h-16"
                                  shape="circle"
                                  compact
                                  className="border-2 border-white/30 shadow-[0_6px_16px_rgba(0,0,0,0.45)]"
                                />
                                <span
                                  data-testid={`friend-presence-dot-${friend.playerId}`}
                                  data-online={friend.online ? 'true' : 'false'}
                                  title={statusText}
                                  aria-label={statusText}
                                  className={`absolute bottom-0 right-0 w-4 h-4 rounded-full border-2 border-[#10141D] ${
                                    friend.online
                                      ? 'bg-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.8)]'
                                      : 'bg-[#64748B]'
                                  }`}
                                />
                              </button>

                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      soundEngine.playUiSwitch('tab');
                                      onOpenFriendProfile?.(friend);
                                    }}
                                    className="font-display text-base font-bold text-white truncate max-w-[14rem] hover:text-[#FFE600] cursor-pointer drop-shadow transition-colors"
                                  >
                                    {friend.profile.username}
                                  </button>
                                  {badges.length > 0 && <ProfileBadgesRow badges={badges} size="xs" />}
                                </div>
                                {friend.profile.equippedTitleId && (
                                  <div className="flex items-center">
                                    <ProfileTitleTag titleId={friend.profile.equippedTitleId} size="xs" />
                                  </div>
                                )}
                                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                  <span
                                    className={`font-medium ${
                                      friend.online ? 'text-[#86EFAC]' : 'text-[#CBD5E1]/80'
                                    }`}
                                  >
                                    {statusText}
                                  </span>
                                  {friend.profile.showFriendCode === true && (
                                    <span className="font-mono-num text-[10px] text-[#FFE600]/90 bg-black/45 px-1.5 py-0.5 chamfer-sm border border-white/15">
                                      {friend.playerId}
                                    </span>
                                  )}
                                </div>
                                {wm.friendHasDuplicatesOfMine.length > 0 ? (
                                  <div className="inline-flex items-center gap-1 px-1.5 py-0.5 chamfer-sm bg-emerald-500/25 border border-emerald-400/55 text-[9.5px] font-bold text-emerald-200 backdrop-blur-xs">
                                    <span>★ Tiene {wm.friendHasDuplicatesOfMine.length} repetida(s) de tu wishlist</span>
                                  </div>
                                ) : wm.friendOwnsOfMine.length > 0 ? (
                                  <div className="inline-flex items-center gap-1 px-1.5 py-0.5 chamfer-sm bg-amber-500/25 border border-amber-400/55 text-[9.5px] font-bold text-amber-200 backdrop-blur-xs">
                                    <span>Tiene {wm.friendOwnsOfMine.length} de tu wishlist</span>
                                  </div>
                                ) : null}
                              </div>
                            </div>

                            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/15">
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playUiSwitch('tab');
                                  onOpenFriendProfile?.(friend);
                                }}
                                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 chamfer-sm bg-black/55 hover:bg-black/80 text-white border border-white/25 hover:border-[#FFE600] text-[11px] font-semibold cursor-pointer transition-colors backdrop-blur-xs"
                              >
                                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Perfil</span>
                              </button>

                              {onOpenChatWithFriend && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundEngine.playUiSwitch('select');
                                    onOpenChatWithFriend(friend);
                                  }}
                                  data-testid={`friend-chat-btn-${friend.playerId}`}
                                  className="relative inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 chamfer-sm bg-[#111622]/90 text-white border border-white/30 hover:border-[#FFE600] hover:text-[#FFE600] text-[11px] font-semibold cursor-pointer transition-colors backdrop-blur-xs"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Chat</span>
                                  {(unreadByFriend[friend.playerId] ?? 0) > 0 && (
                                    <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-[#E11D48] text-white font-mono-num text-[9.5px] leading-none">
                                      {(unreadByFriend[friend.playerId] ?? 0) > 99
                                        ? '99+'
                                        : unreadByFriend[friend.playerId]}
                                    </span>
                                  )}
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={!friend.online}
                                title={
                                  friend.online
                                    ? `Enviar invitación de intercambio a ${friend.profile.username}`
                                    : 'Desconectado: solo puedes invitar en directo a amigos en línea'
                                }
                                onClick={() => {
                                  soundEngine.playUiSwitch('select');
                                  onInviteFriendToTrade?.(friend);
                                }}
                                className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 chamfer-sm text-[11px] font-bold transition-colors ${
                                  friend.online
                                    ? 'bg-[#FFE600] text-[#111316] border border-[#111316] hover:brightness-105 cursor-pointer'
                                    : 'bg-black/45 text-white/45 border border-white/15 cursor-not-allowed'
                                }`}
                              >
                                <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Intercambiar</span>
                              </button>

                              {confirmRemoveId === friend.playerId ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundEngine.playUiSwitch('toggle');
                                    onRemoveFriend?.(friend.playerId);
                                    setConfirmRemoveId(null);
                                  }}
                                  className="px-2 py-1.5 chamfer-sm bg-rose-600 text-white text-[10px] font-bold cursor-pointer hover:bg-rose-500"
                                >
                                  Quitar
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  title="Eliminar amigo"
                                  aria-label={`Eliminar a ${friend.profile.username}`}
                                  onClick={() => setConfirmRemoveId(friend.playerId)}
                                  className="p-1.5 chamfer-sm bg-black/45 text-white/75 hover:text-rose-300 hover:bg-rose-600/30 border border-white/15 cursor-pointer transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </ChamferPanel>
              </>
              )}
            </div>
          )}

          {/* TAB: COMUNIDAD (Sobres diarios, Muro de hits, Vitrina Co-op, Misiones de amistad) */}
          {activeTab === 'community' && communityHub && (
            <FriendshipHubPanel
              profile={profile}
              ownedCards={collector.cards}
              friends={friends}
              socialStatus={socialStatus}
              onInspectCard={onInspectCard}
              {...communityHub}
            />
          )}

          {/* TAB: INSIGNIAS & TÍTULOS (dedicated tab with giant toggle at top) */}
          {activeTab === 'badges' && (
            <div className="p-4 sm:p-6 space-y-5" data-testid="profile-badges-tab-panel">
              {/* Giant Insignias / Títulos Switcher */}
              <div
                className="grid grid-cols-2 gap-3"
                role="tablist"
                aria-label="Cambiar entre Insignias y Títulos"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={badgesSubTab === 'badges'}
                  data-testid="badges-subtab-badges"
                  onClick={() => {
                    soundEngine.playUiSwitch('tab');
                    setBadgesSubTab('badges');
                  }}
                  className={`group flex flex-col sm:flex-row items-center justify-center sm:justify-between gap-2 sm:gap-3 px-4 sm:px-6 py-4 sm:py-5 chamfer-md border-2 transition-all cursor-pointer ${
                    badgesSubTab === 'badges'
                      ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] border-[#111316] dark:border-[#FFE600] shadow-[0_8px_24px_rgba(255,230,0,0.18)]'
                      : 'bg-white/90 dark:bg-[#151B27]/90 text-[#334155] dark:text-[#CBD5E1] border-[#CBD5E1] dark:border-[#2E384A] hover:border-[#111316] dark:hover:border-[#FFE600]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 sm:w-11 sm:h-11 chamfer-sm flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
                        badgesSubTab === 'badges'
                          ? 'bg-[#FFE600] dark:bg-[#111316] text-[#111316] dark:text-[#FFE600]'
                          : 'bg-[#F1F5F9] dark:bg-[#1F2737] text-[#B45309] dark:text-[#FFE600]'
                      }`}
                    >
                      <Award className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
                    </div>
                    <div className="text-center sm:text-left">
                      <span className="block font-display text-lg sm:text-2xl font-bold leading-tight">
                        Insignias
                      </span>
                      <span
                        className={`block font-mono-num text-[10px] sm:text-[11px] ${
                          badgesSubTab === 'badges'
                            ? 'text-white/75 dark:text-[#111316]/75'
                            : 'text-[#64748B] dark:text-[#94A3B8]'
                        }`}
                      >
                        {unlockedBadgeIds.size} desbloqueadas
                      </span>
                    </div>
                  </div>
                  <span
                    className={`font-mono-num text-xs sm:text-sm font-bold px-2.5 py-1 chamfer-sm ${
                      badgesSubTab === 'badges'
                        ? 'bg-white/15 dark:bg-black/15 text-white dark:text-[#111316]'
                        : 'bg-slate-100 dark:bg-[#1E2635] text-[#475569] dark:text-[#CBD5E1]'
                    }`}
                  >
                    {equippedBadges.length}/{MAX_EQUIPPED_BADGES}
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={badgesSubTab === 'titles'}
                  data-testid="badges-subtab-titles"
                  onClick={() => {
                    soundEngine.playUiSwitch('tab');
                    setBadgesSubTab('titles');
                  }}
                  className={`group flex flex-col sm:flex-row items-center justify-center sm:justify-between gap-2 sm:gap-3 px-4 sm:px-6 py-4 sm:py-5 chamfer-md border-2 transition-all cursor-pointer ${
                    badgesSubTab === 'titles'
                      ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] border-[#111316] dark:border-[#FFE600] shadow-[0_8px_24px_rgba(255,230,0,0.18)]'
                      : 'bg-white/90 dark:bg-[#151B27]/90 text-[#334155] dark:text-[#CBD5E1] border-[#CBD5E1] dark:border-[#2E384A] hover:border-[#111316] dark:hover:border-[#FFE600]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 sm:w-11 sm:h-11 chamfer-sm flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
                        badgesSubTab === 'titles'
                          ? 'bg-[#FFE600] dark:bg-[#111316] text-[#111316] dark:text-[#FFE600]'
                          : 'bg-[#F1F5F9] dark:bg-[#1F2737] text-[#B45309] dark:text-[#FFE600]'
                      }`}
                    >
                      <Sparkles className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
                    </div>
                    <div className="text-center sm:text-left">
                      <span className="block font-display text-lg sm:text-2xl font-bold leading-tight">
                        Títulos
                      </span>
                      <span
                        className={`block font-mono-num text-[10px] sm:text-[11px] ${
                          badgesSubTab === 'titles'
                            ? 'text-white/75 dark:text-[#111316]/75'
                            : 'text-[#64748B] dark:text-[#94A3B8]'
                        }`}
                      >
                        {unlockedTitleIds.size}/{PROFILE_TITLES.length} desbloqueados
                      </span>
                    </div>
                  </div>
                  <span
                    className={`font-mono-num text-xs sm:text-sm font-bold px-2.5 py-1 chamfer-sm ${
                      badgesSubTab === 'titles'
                        ? 'bg-white/15 dark:bg-black/15 text-white dark:text-[#111316]'
                        : 'bg-slate-100 dark:bg-[#1E2635] text-[#475569] dark:text-[#CBD5E1]'
                    }`}
                  >
                    {profile.equippedTitleId ? '1/1' : '0/1'}
                  </span>
                </button>
              </div>

              {badgesSubTab === 'badges' && (
              <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                  <div>
                    <h3 className="font-display text-base font-bold flex items-center gap-2">
                      <Award className="w-4 h-4 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
                      <span>Insignias junto a tu nombre</span>
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Elige hasta {MAX_EQUIPPED_BADGES} insignias desbloqueadas para lucir en tu perfil público y ante tus amigos.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-[11px] font-bold px-2.5 py-1 chamfer-sm bg-white dark:bg-[#151B27] border border-[#CBD5E1] dark:border-[#2E384A]">
                      {unlockedBadgeIds.size} desbloqueadas
                    </span>
                    <span className="font-mono-num text-xs font-bold px-2.5 py-1 chamfer-sm bg-[#111316] text-[#FFE600]">
                      {equippedBadges.length}/{MAX_EQUIPPED_BADGES}
                    </span>
                  </div>
                </div>

                {/* Live Preview */}
                <div className="flex flex-wrap items-center gap-2.5 px-4 py-3 chamfer-sm bg-[#11151D] border border-[#2D3748]">
                  <span className="font-display text-lg font-bold text-white">{profile.username}</span>
                  {equippedBadges.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {equippedBadges.map((b, idx) => (
                        <div
                          key={b.id}
                          className="inline-flex items-center gap-1 pl-1 pr-1.5 py-0.5 rounded-full bg-white/10 border border-white/20"
                        >
                          <ProfileBadgeIcon badge={b} size="xs" />
                          <button
                            type="button"
                            title="Mover a la izquierda"
                            disabled={idx === 0}
                            onClick={() => moveEquippedBadge(b.id, -1)}
                            className="text-[10px] text-white/75 hover:text-[#FFE600] disabled:opacity-30 cursor-pointer"
                          >
                            ‹
                          </button>
                          <button
                            type="button"
                            title="Mover a la derecha"
                            disabled={idx === equippedBadges.length - 1}
                            onClick={() => moveEquippedBadge(b.id, 1)}
                            className="text-[10px] text-white/75 hover:text-[#FFE600] disabled:opacity-30 cursor-pointer"
                          >
                            ›
                          </button>
                          <button
                            type="button"
                            title="Quitar insignia"
                            onClick={() => toggleEquipBadge(b.id)}
                            className="text-[10px] text-rose-300 hover:text-rose-200 cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span className="text-[11px] text-[#94A3B8] italic">
                      Sin insignias equipadas
                    </span>
                  )}
                </div>

                {/* Available badges grouped by category */}
                <div className="space-y-4">
                  {(['especial', 'acabados', 'coleccion', 'series', 'modos', 'perfil'] as BadgeCategory[]).map((cat) => {
                    const catBadges = PROFILE_BADGES.filter(
                      (b) => b.category === cat && (!b.isDeveloperSecret || unlockedBadgeIds.has(b.id))
                    );
                    if (catBadges.length === 0) return null;
                    return (
                      <div key={cat} className="space-y-2">
                        <h4 className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                          {PROFILE_BADGE_CATEGORY_LABELS[cat]}
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                          {catBadges.map((badge) => {
                            const isUnlocked = unlockedBadgeIds.has(badge.id);
                            const isEquipped = equippedBadges.some((e) => e.id === badge.id);
                            const disableAdd = !isEquipped && equippedBadges.length >= MAX_EQUIPPED_BADGES;
                            return (
                              <button
                                key={badge.id}
                                type="button"
                                disabled={!isUnlocked || disableAdd}
                                onClick={() => toggleEquipBadge(badge.id)}
                                className={`flex items-center gap-2.5 p-2.5 chamfer-sm border text-left transition-colors ${
                                  isEquipped
                                    ? 'bg-[#FEFCE8] dark:bg-[#221D0B] border-[#111316] dark:border-[#FFE600] cursor-pointer'
                                    : isUnlocked
                                      ? 'bg-white dark:bg-[#151B27] border-[#DCE2EA] dark:border-[#283244] hover:border-[#111316] dark:hover:border-[#FFE600] cursor-pointer disabled:opacity-50'
                                      : 'bg-slate-100/70 dark:bg-[#0F131B] border-[#E2E8F0] dark:border-[#1E2532] opacity-60 cursor-not-allowed'
                                }`}
                              >
                                <ProfileBadgeIcon badge={badge} size="sm" locked={!isUnlocked} showTooltip={false} />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-display text-xs font-bold truncate">
                                      {badge.name}
                                    </span>
                                    {isEquipped && (
                                      <Check className="w-3.5 h-3.5 text-[#111316] dark:text-[#FFE600] shrink-0" aria-hidden="true" />
                                    )}
                                  </div>
                                  <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8] truncate">
                                    {badge.description}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ChamferPanel>
              )}

              {/* Títulos desbloqueables */}
              {badgesSubTab === 'titles' && (
              <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                  <div>
                    <h3 className="font-display text-base font-bold flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
                      <span>Títulos bajo tu nombre</span>
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Desbloquea títulos únicos por colección, acabados, intercambios, exploración y series. Cuanto más raro, más llamativo.
                    </p>
                  </div>
                  <span className="font-mono-num text-[11px] font-bold px-2.5 py-1 chamfer-sm bg-white dark:bg-[#151B27] border border-[#CBD5E1] dark:border-[#2E384A]">
                    {unlockedTitleIds.size}/{PROFILE_TITLES.length} desbloqueados
                  </span>
                </div>

                {/* Live Title Preview */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 chamfer-sm bg-[#11151D] border border-[#2D3748]">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-lg font-bold text-white">{profile.username}</span>
                      {equippedBadges.length > 0 && <ProfileBadgesRow badges={equippedBadges} size="xs" />}
                    </div>
                    {profile.equippedTitleId ? (
                      <ProfileTitleTag titleId={profile.equippedTitleId} size="sm" />
                    ) : (
                      <span className="text-[11px] text-[#94A3B8] italic">Sin título equipado</span>
                    )}
                  </div>
                  {profile.equippedTitleId && (
                    <button
                      type="button"
                      onClick={() => toggleEquipTitle(null)}
                      className="px-2.5 py-1 chamfer-sm border border-white/25 text-[10.5px] font-mono-num text-white/80 hover:border-rose-400 hover:text-rose-300 cursor-pointer"
                    >
                      Quitar título
                    </button>
                  )}
                </div>

                {/* Filter chips */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['all', 'unlocked', 'comun', 'raro', 'epico', 'legendario', 'mitico', 'especial'] as const).map((f) => {
                    const label =
                      f === 'all'
                        ? 'Todos'
                        : f === 'unlocked'
                        ? 'Desbloqueados'
                        : TITLE_RARITY_LABELS[f];
                    const active = titleFilter === f;
                    return (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setTitleFilter(f)}
                        className={`px-2.5 py-1 chamfer-sm border text-[10px] font-mono-num font-bold cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] border-[#111316] dark:border-[#FFE600]'
                            : 'bg-white dark:bg-[#151B27] text-[#475569] dark:text-[#CBD5E1] border-[#CBD5E1] dark:border-[#2E384A]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2" data-testid="profile-titles-grid">
                  {PROFILE_TITLES.filter((t) => {
                    if (t.id === 'title-developer' && !unlockedTitleIds.has(t.id)) return false;
                    if (titleFilter === 'unlocked') return unlockedTitleIds.has(t.id);
                    if (titleFilter !== 'all') return t.rarity === titleFilter;
                    return true;
                  }).map((titleDef) => {
                    const isUnlocked = unlockedTitleIds.has(titleDef.id);
                    const isEquipped = profile.equippedTitleId === titleDef.id;
                    return (
                      <button
                        key={titleDef.id}
                        type="button"
                        disabled={!isUnlocked}
                        data-testid={`title-option-${titleDef.id}`}
                        onClick={() => toggleEquipTitle(titleDef.id)}
                        className={`flex flex-col gap-1.5 p-2.5 chamfer-sm border text-left transition-colors ${
                          isEquipped
                            ? 'bg-[#FEFCE8] dark:bg-[#221D0B] border-[#111316] dark:border-[#FFE600] cursor-pointer'
                            : isUnlocked
                            ? 'bg-white dark:bg-[#151B27] border-[#DCE2EA] dark:border-[#283244] hover:border-[#111316] dark:hover:border-[#FFE600] cursor-pointer'
                            : 'bg-slate-100/70 dark:bg-[#0F131B] border-[#E2E8F0] dark:border-[#1E2532] opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <ProfileTitleTag title={titleDef} size="xs" />
                          <span className="font-mono-num text-[9px] uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                            {isEquipped ? 'Activo' : isUnlocked ? TITLE_RARITY_LABELS[titleDef.rarity] : 'Bloqueado'}
                          </span>
                        </div>
                        <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
                          {isUnlocked ? titleDef.description : titleDef.requirementHint}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </ChamferPanel>
              )}
            </div>
          )}

          {/* TAB: TEMAS Y MARCOS */}
          {activeTab === 'themes' && (
            <ProfileThemesTab
              profile={profile}
              coins={collector.coins}
              unlockedAchievements={collector.unlockedAchievements}
              seriesProgress={bookSeriesProgress}
              onSelectTheme={handleSelectTheme}
              onPurchaseTheme={(id) => onPurchaseTheme?.(id)}
              onSelectFrame={handleSelectFrame}
              onPurchaseFrame={(id) => onPurchaseFrame?.(id)}
              onUpdateLighting={handleUpdateLighting}
              onUpdatePanelStyle={handleUpdatePanelStyle}
            />
          )}

          {/* TAB: INTERACTIVE AVATAR STUDIO (Camera pan/zoom + card tilt!) */}
          {activeTab === 'avatar' && (
            <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Live Framing & Tilt Studio */}
              <div className="lg:col-span-5 space-y-4">
                <ChamferPanel
                  variant="dark"
                  cut="lg"
                  showMarks
                  innerClassName="p-4 sm:p-5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
                      <Camera className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />
                      <span>Encuadre y ángulo 3D</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        if (!avatarDraft) return;
                        setAvatarDraft({
                          ...avatarDraft,
                          tiltX: 0,
                          tiltY: 0,
                          rotateZ: 0,
                          zoom: 1.35,
                          panX: 0,
                          panY: 8,
                        });
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 chamfer-sm border border-white/20 text-[10px] font-mono-num text-[#CBD5E1] hover:border-[#FFE600] hover:text-[#FFE600] cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Centrar</span>
                    </button>
                  </div>

                  {/* Interactive Drag Preview */}
                  <div className="flex flex-col items-center gap-3">
                    <div
                      data-testid="avatar-editor-stage"
                      onPointerDown={handleAvatarStagePointerDown}
                      onPointerMove={handleAvatarStagePointerMove}
                      onPointerUp={handleAvatarStagePointerUp}
                      onPointerCancel={handleAvatarStagePointerUp}
                      className={`relative p-2 rounded-lg border-2 border-dashed border-[#FFE600]/60 touch-none select-none ${
                        avatarDraft ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
                      }`}
                    >
                      <ProfileAvatarCrop
                        avatar={avatarDraft}
                        card={draftAvatarCard}
                        username={profile.username}
                        sizeClass="w-48 h-48 sm:w-52 sm:h-52"
                      />
                    </div>

                    {/* Drag Mode Switcher */}
                    <div className="inline-flex p-0.5 chamfer-sm bg-[#0A0E15] border border-white/15">
                      <button
                        type="button"
                        data-testid="avatar-mode-camera"
                        onClick={() => setAvatarDragMode('camera')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 chamfer-sm text-[11px] font-bold transition-colors cursor-pointer ${
                          avatarDragMode === 'camera'
                            ? 'bg-[#FFE600] text-[#111316]'
                            : 'text-[#CBD5E1] hover:text-white'
                        }`}
                      >
                        <Move className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Mover cámara</span>
                      </button>
                      <button
                        type="button"
                        data-testid="avatar-mode-tilt"
                        onClick={() => setAvatarDragMode('tilt')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 chamfer-sm text-[11px] font-bold transition-colors cursor-pointer ${
                          avatarDragMode === 'tilt'
                            ? 'bg-[#FFE600] text-[#111316]'
                            : 'text-[#CBD5E1] hover:text-white'
                        }`}
                      >
                        <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Inclinar carta</span>
                      </button>
                    </div>
                  </div>

                  {/* Fine Sliders */}
                  {avatarDraft ? (
                    <div className="space-y-2.5 text-[11px] font-mono-num text-[#CBD5E1]">
                      <label className="block space-y-1">
                        <div className="flex justify-between">
                          <span>Zoom</span>
                          <span className="text-[#FFE600]">{avatarDraft.zoom.toFixed(2)}×</span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={2.8}
                          step={0.05}
                          value={avatarDraft.zoom}
                          onChange={(e) =>
                            setAvatarDraft(
                              clampAvatarConfig({ ...avatarDraft, zoom: Number(e.target.value) })
                            )
                          }
                          className="w-full accent-[#FFE600]"
                        />
                      </label>

                      <div className="grid grid-cols-2 gap-2.5">
                        <label className="block space-y-1">
                          <div className="flex justify-between">
                            <span>Cámara X</span>
                            <span className="text-[#FFE600]">{avatarDraft.panX.toFixed(0)}%</span>
                          </div>
                          <input
                            type="range"
                            min={-50}
                            max={50}
                            step={1}
                            value={avatarDraft.panX}
                            onChange={(e) =>
                              setAvatarDraft(
                                clampAvatarConfig({ ...avatarDraft, panX: Number(e.target.value) })
                              )
                            }
                            className="w-full accent-[#FFE600]"
                          />
                        </label>
                        <label className="block space-y-1">
                          <div className="flex justify-between">
                            <span>Cámara Y</span>
                            <span className="text-[#FFE600]">{avatarDraft.panY.toFixed(0)}%</span>
                          </div>
                          <input
                            type="range"
                            min={-50}
                            max={50}
                            step={1}
                            value={avatarDraft.panY}
                            onChange={(e) =>
                              setAvatarDraft(
                                clampAvatarConfig({ ...avatarDraft, panY: Number(e.target.value) })
                              )
                            }
                            className="w-full accent-[#FFE600]"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <label className="block space-y-1">
                          <div className="flex justify-between">
                            <span>Inclinación X</span>
                            <span className="text-[#FFE600]">{avatarDraft.tiltX.toFixed(0)}°</span>
                          </div>
                          <input
                            type="range"
                            min={-28}
                            max={28}
                            step={1}
                            value={avatarDraft.tiltX}
                            onChange={(e) =>
                              setAvatarDraft(
                                clampAvatarConfig({ ...avatarDraft, tiltX: Number(e.target.value) })
                              )
                            }
                            className="w-full accent-[#FFE600]"
                          />
                        </label>
                        <label className="block space-y-1">
                          <div className="flex justify-between">
                            <span>Inclinación Y</span>
                            <span className="text-[#FFE600]">{avatarDraft.tiltY.toFixed(0)}°</span>
                          </div>
                          <input
                            type="range"
                            min={-28}
                            max={28}
                            step={1}
                            value={avatarDraft.tiltY}
                            onChange={(e) =>
                              setAvatarDraft(
                                clampAvatarConfig({ ...avatarDraft, tiltY: Number(e.target.value) })
                              )
                            }
                            className="w-full accent-[#FFE600]"
                          />
                        </label>
                      </div>

                      <label className="block space-y-1">
                        <div className="flex justify-between">
                          <span>Rotación</span>
                          <span className="text-[#FFE600]">{avatarDraft.rotateZ.toFixed(0)}°</span>
                        </div>
                        <input
                          type="range"
                          min={-20}
                          max={20}
                          step={1}
                          value={avatarDraft.rotateZ}
                          onChange={(e) =>
                            setAvatarDraft(
                              clampAvatarConfig({ ...avatarDraft, rotateZ: Number(e.target.value) })
                            )
                          }
                          className="w-full accent-[#FFE600]"
                        />
                      </label>

                      <div className="pt-2 flex items-center gap-2">
                        <TacticalButton
                          type="button"
                          variant="hazard"
                          size="sm"
                          className="flex-1"
                          data-testid="avatar-save-btn"
                          onClick={handleSaveAvatar}
                        >
                          <Check className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                          Guardar avatar
                        </TacticalButton>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[#94A3B8] text-center">
                      Selecciona cualquier carta de tu colección a la derecha para encuadrarla.
                    </p>
                  )}
                </ChamferPanel>
              </div>

              {/* Right: Collection Browser */}
              <div className="lg:col-span-7 space-y-3">
                <div className="flex items-center gap-2">
                  <CardSearchInput
                    value={avatarSearch}
                    onChange={setAvatarSearch}
                    variant="default"
                    placeholder="Buscar carta por nombre, acabado o Serie:..."
                    testId="avatar-collection-search"
                    className="flex-1"
                  />
                  <span className="font-mono-num text-[10px] text-[#64748B] dark:text-[#94A3B8] shrink-0">
                    {filteredAvatarCards.length} cartas
                  </span>
                </div>

                <div className="max-h-[28rem] overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 pr-1">
                  {filteredAvatarCards.map((card) => {
                    const def = CARD_MAP[card.cardId];
                    const isPicked = avatarDraft?.instanceId === card.instanceId;
                    return (
                      <button
                        key={card.instanceId}
                        type="button"
                        data-testid={`avatar-pick-${card.cardId}`}
                        onClick={() => selectAvatarCard(card)}
                        className={`p-2 chamfer-sm border text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
                          isPicked
                            ? 'bg-[#FFE600] text-[#111316] border-[#111316] shadow-[0_0_12px_rgba(255,230,0,0.45)]'
                            : 'bg-white dark:bg-[#151B27] border-[#DCE2EA] dark:border-[#283244] hover:border-[#111316] dark:hover:border-[#FFE600]'
                        }`}
                      >
                        <div className="aspect-[2.5/3.5] w-full overflow-hidden rounded-[3px] bg-[#0D1017]">
                          {def.imageUrl ? (
                            <img
                              src={def.imageUrl}
                              alt={def.title}
                              className="w-full h-full object-cover"
                              style={{ objectPosition: def.imagePosition ?? '50% 25%' }}
                              loading="lazy"
                            />
                          ) : (
                            <div
                              className="w-full h-full flex items-center justify-center p-1 text-center text-[10px] font-bold text-white"
                              style={{
                                background: `linear-gradient(135deg, ${def.accentHex}, ${def.paperHex})`,
                              }}
                            >
                              {def.title}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-display text-[11px] font-bold truncate">
                            {def.title}
                          </div>
                          <div
                            className={`font-mono-num text-[9px] truncate ${
                              isPicked ? 'text-[#111316]/80' : 'text-[#64748B] dark:text-[#94A3B8]'
                            }`}
                          >
                            {FINISH_MAP[card.finishId]?.name}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PRIVACY & VISIBILITY SETTINGS */}
          {activeTab === 'settings' && (
            <div className="p-4 sm:p-6 space-y-5">
              <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-4 sm:p-5 space-y-4">
                <div className="border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                  <h3 className="font-display text-base font-bold">
                    Secciones visibles del perfil
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Elige qué elementos aparecen en tu expediente público.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(
                    [
                      { key: 'showBadges', label: 'Insignias junto al nombre', desc: 'Mini iconitos ganados por tus logros destacados.' },
                      { key: 'showShowcase', label: 'Vitrina 3D', desc: 'Expone tus 8 cartas y adornos.' },
                      { key: 'showFavorites', label: 'Lista de cartas favoritas', desc: 'Cartas marcadas con ♥ en el Inspector 360°.' },
                      { key: 'showFeaturedCard', label: 'Carta favorita destacada', desc: 'Carta principal en grande.' },
                      { key: 'showWishlist', label: 'Lista de deseados (Wishlist)', desc: 'Muestra las cartas que buscas para facilitar intercambios.' },
                      { key: 'showBio', label: 'Descripción', desc: 'Texto personal bajo tu nombre.' },
                      { key: 'showFriendCode', label: 'Mostrar clave de amigo', desc: 'Desactivado por defecto: oculta tu ID en tu perfil y en la lista de amigos.' },
                      { key: 'discoverableInExplore', label: 'Vitrina descubrible en Explorar', desc: 'Desactivado por defecto: solo visible para amigos. Actívalo para salir al azar.' },
                      { key: 'showInFriendsOfFriends', label: 'Aparecer en amigos de amigos', desc: 'Activado por defecto: permite que amigos de tus amigos te vean en Recomendados.' },
                    ] as const
                  ).map((item) => {
                    const enabled =
                      item.key === 'showBadges' ||
                      item.key === 'showWishlist' ||
                      item.key === 'showInFriendsOfFriends'
                        ? profile.visibility[item.key] !== false
                        : item.key === 'discoverableInExplore' || item.key === 'showFriendCode'
                        ? profile.visibility[item.key] === true
                        : profile.visibility[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        data-testid={`profile-setting-${item.key}`}
                        onClick={() => toggleSectionVisibility(item.key)}
                        className={`text-left flex items-center justify-between gap-3 p-3 chamfer-sm border transition-colors cursor-pointer ${
                          enabled
                            ? 'bg-[#FEFCE8] dark:bg-[#221D0B] border-[#111316] dark:border-[#FFE600]'
                            : 'bg-white dark:bg-[#151B27] border-[#DCE2EA] dark:border-[#283244]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-display text-xs sm:text-sm font-bold">{item.label}</div>
                          <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{item.desc}</div>
                        </div>
                        <span
                          className={`w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                            enabled
                              ? 'bg-[#111316] dark:bg-[#FFE600] justify-end'
                              : 'bg-[#CBD5E1] dark:bg-[#334155] justify-start'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded-full ${
                              enabled ? 'bg-[#FFE600] dark:bg-[#111316]' : 'bg-white'
                            }`}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </ChamferPanel>

              <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
                  <div>
                    <h3 className="font-display text-base font-bold">
                      Estadísticas mostradas
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Activa o desactiva cada métrica individualmente.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playUiSwitch('select');
                        const nextVis = { ...profile.visibility.visibleStats };
                        for (const def of PROFILE_STAT_DEFS) nextVis[def.key] = true;
                        onUpdateProfile({
                          ...profile,
                          visibility: { ...profile.visibility, visibleStats: nextVis },
                        });
                      }}
                      className="px-2.5 py-1 chamfer-sm border border-[#CBD5E1] dark:border-[#334155] text-[10px] font-mono-num font-bold hover:border-[#111316] dark:hover:border-[#FFE600] cursor-pointer"
                    >
                      Todas
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playUiSwitch('select');
                        const nextVis = { ...profile.visibility.visibleStats };
                        for (const def of PROFILE_STAT_DEFS) {
                          nextVis[def.key] =
                            def.key === 'uniqueCards' ||
                            def.key === 'packsOpened' ||
                            def.key === 'normalBookPct';
                        }
                        onUpdateProfile({
                          ...profile,
                          visibility: { ...profile.visibility, visibleStats: nextVis },
                        });
                      }}
                      className="px-2.5 py-1 chamfer-sm border border-[#CBD5E1] dark:border-[#334155] text-[10px] font-mono-num font-bold hover:border-[#111316] dark:hover:border-[#FFE600] cursor-pointer"
                    >
                      Esenciales
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {PROFILE_STAT_DEFS.map((def) => {
                    const isMasked = DAGLATRO_STAT_KEYS.has(def.key) && !daglatroPlayed;
                    const enabled = Boolean(profile.visibility.visibleStats[def.key]);
                    return (
                      <button
                        key={def.key}
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        disabled={isMasked}
                        data-testid={`profile-stat-toggle-${def.key}`}
                        onClick={() => !isMasked && toggleStatVisibility(def.key)}
                        className={`text-left flex items-center justify-between gap-2 px-3 py-2.5 chamfer-sm border transition-colors ${
                          isMasked
                            ? 'bg-[#E2E8F0]/55 dark:bg-[#141A24] border-[#CBD5E1] dark:border-[#2B3444] opacity-70 cursor-not-allowed'
                            : enabled
                            ? 'bg-[#FEFCE8] dark:bg-[#221D0B] border-[#111316] dark:border-[#FFE600] cursor-pointer'
                            : 'bg-white dark:bg-[#151B27] border-[#DCE2EA] dark:border-[#283244] cursor-pointer'
                        }`}
                      >
                        <span className="font-mono-num text-[11px] font-bold truncate flex items-center gap-1.5">
                          {isMasked && <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />}
                          <span>{isMasked ? '???' : def.label}</span>
                        </span>
                        <span
                          className={`w-4 h-4 chamfer-sm border flex items-center justify-center shrink-0 ${
                            isMasked
                              ? 'border-[#94A3B8] text-[#94A3B8]'
                              : enabled
                              ? 'bg-[#111316] dark:bg-[#FFE600] border-[#111316] dark:border-[#FFE600] text-[#FFE600] dark:text-[#111316]'
                              : 'border-[#94A3B8]'
                          }`}
                        >
                          {!isMasked && enabled && <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </ChamferPanel>

              <ChamferPanel className="bg-white dark:bg-[#0F131A] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Award className="w-4 h-4 text-[#B45309] dark:text-[#FFE600] shrink-0" aria-hidden="true" />
                  <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">
                    Las insignias tienen ahora su propia pestaña para equiparlas y reordenarlas con comodidad.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiSwitch('tab');
                    setActiveTab('badges');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-mono-num font-bold text-[#B45309] dark:text-[#FFE600] hover:underline cursor-pointer shrink-0"
                >
                  <span>Abrir pestaña Insignias →</span>
                </button>
              </ChamferPanel>
            </div>
          )}

          {/* TAB 4: PARTIDA (embedded legacy Save/Load manager) */}
          {activeTab === 'save' && (
            <div data-testid="profile-save-tab-panel">
              <SaveLoadModal
                open={open && activeTab === 'save'}
                embedded
                onCaptureSaveData={onCaptureSaveData}
                onRestoreSaveData={onRestoreSaveData}
                onActivateGoldenEvent={onActivateGoldenEvent}
                onActivateChristmasTokenEvent={onActivateChristmasTokenEvent}
                onActivateDevBadge={handleActivateDevBadge}
                onActivatePablerichiGift={onActivatePablerichiGift}
                onActivatePaolitaGift={onActivatePaolitaGift}
                onResetAllData={onResetAllData}
                cloud={cloud}
                onClose={onClose}
              />
            </div>
          )}

          {/* TAB 5: DEVELOPER TOOLS (only shown when developer badge is unlocked; powers strictly gated by server secrets) */}
          {activeTab === 'dev' && profile.developerBadgeUnlocked && onGrantDevCards && (
            <div data-testid="profile-dev-tab-panel">
              <DevToolsPanel onGrantDevCards={onGrantDevCards} />
            </div>
          )}
        </div>

        {/* Featured Card Picker Sub-Modal */}
        {pickingFeatured && (
          <div
            className="absolute inset-0 z-40 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setPickingFeatured(false)}
          >
            <div
              className="w-full max-w-2xl max-h-[82vh] bg-[#FAFAFC] dark:bg-[#131720] border-2 border-[#111316] dark:border-[#FFE600]/80 chamfer-md flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-[#DCE2EA] dark:border-[#283244] flex items-center justify-between gap-2">
                <h4 className="font-display text-sm font-bold">Elegir carta favorita destacada</h4>
                <button
                  type="button"
                  onClick={() => setPickingFeatured(false)}
                  className="p-1 text-[#64748B] hover:text-[#111316] dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="p-3 border-b border-[#DCE2EA] dark:border-[#283244]">
                <CardSearchInput
                  value={featuredSearch}
                  onChange={setFeaturedSearch}
                  variant="default"
                  placeholder="Buscar por nombre, acabado o Serie:..."
                  testId="featured-card-search"
                />
              </div>
              <div className="flex-1 overflow-y-auto p-3 grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {filteredFeaturedCards.map((c) => {
                  const def = CARD_MAP[c.cardId];
                  const isCurrent = profile.featuredCardInstanceId === c.instanceId;
                  return (
                    <button
                      key={c.instanceId}
                      type="button"
                      onClick={() => {
                        soundEngine.playAlbumPlace();
                        onUpdateProfile({ ...profile, featuredCardInstanceId: c.instanceId });
                        setPickingFeatured(false);
                      }}
                      className={`p-1.5 chamfer-sm border text-left cursor-pointer transition-colors ${
                        isCurrent
                          ? 'border-[#111316] bg-[#FFE600] text-[#111316]'
                          : 'border-[#DCE2EA] dark:border-[#283244] hover:border-[#FFE600]'
                      }`}
                    >
                      <div className="aspect-[2.5/3.5] overflow-hidden rounded-[2px] bg-[#0D1017]">
                        {def.imageUrl ? (
                          <img
                            src={def.imageUrl}
                            alt={def.title}
                            className="w-full h-full object-cover"
                            style={{ objectPosition: def.imagePosition ?? '50% 25%' }}
                            loading="lazy"
                          />
                        ) : (
                          <div
                            className="w-full h-full"
                            style={{
                              background: `linear-gradient(135deg, ${def.accentHex}, ${def.paperHex})`,
                            }}
                          />
                        )}
                      </div>
                      <div className="text-[10px] font-bold truncate mt-1">{def.title}</div>
                      <div
                        className={`text-[9px] truncate ${
                          isCurrent ? 'text-[#111316]/80 font-semibold' : 'text-[#64748B] dark:text-[#94A3B8]'
                        }`}
                      >
                        {FINISH_MAP[c.finishId]?.name}
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="px-4 py-2 border-t border-[#DCE2EA] dark:border-[#283244] flex justify-end">
                {profile.featuredCardInstanceId && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateProfile({ ...profile, featuredCardInstanceId: null });
                      setPickingFeatured(false);
                    }}
                    className="text-xs font-mono-num text-[#B91C1C] dark:text-[#F87171] hover:underline cursor-pointer"
                  >
                    Quitar destacada
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Quick Favorites Picker Sub-Modal */}
        {pickingFavorites && (
          <div
            className="absolute inset-0 z-40 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setPickingFavorites(false)}
          >
            <div
              className="w-full max-w-2xl max-h-[82vh] bg-[#FAFAFC] dark:bg-[#131720] border-2 border-[#F43F5E]/80 chamfer-md flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-[#DCE2EA] dark:border-[#283244] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Heart className="w-4 h-4 text-[#F43F5E] fill-[#F43F5E]" aria-hidden="true" />
                  <h4 className="font-display text-sm font-bold">Añadir o quitar cartas favoritas</h4>
                </div>
                <button
                  type="button"
                  onClick={() => setPickingFavorites(false)}
                  className="p-1 text-[#64748B] hover:text-[#111316] dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="p-3 border-b border-[#DCE2EA] dark:border-[#283244]">
                <CardSearchInput
                  value={favoritesSearch}
                  onChange={setFavoritesSearch}
                  variant="rose"
                  placeholder="Buscar por nombre, acabado o Serie:..."
                  testId="favorites-card-search"
                />
              </div>
              <div className="flex-1 overflow-y-auto p-3 grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {filteredFavoritesPickerCards.map((c) => {
                  const def = CARD_MAP[c.cardId];
                  const isFav = favoriteIdSet.has(c.instanceId);
                  return (
                    <button
                      key={c.instanceId}
                      type="button"
                      onClick={() => {
                        soundEngine.playUiSwitch('select');
                        onToggleFavorite(c.instanceId);
                      }}
                      className={`relative p-1.5 chamfer-sm border text-left cursor-pointer transition-colors ${
                        isFav
                          ? 'border-[#F43F5E] bg-[#F43F5E]/15'
                          : 'border-[#DCE2EA] dark:border-[#283244] hover:border-[#F43F5E]/70'
                      }`}
                    >
                      <div className="aspect-[2.5/3.5] overflow-hidden rounded-[2px] bg-[#0D1017]">
                        {def.imageUrl ? (
                          <img
                            src={def.imageUrl}
                            alt={def.title}
                            className="w-full h-full object-cover"
                            style={{ objectPosition: def.imagePosition ?? '50% 25%' }}
                            loading="lazy"
                          />
                        ) : (
                          <div
                            className="w-full h-full"
                            style={{
                              background: `linear-gradient(135deg, ${def.accentHex}, ${def.paperHex})`,
                            }}
                          />
                        )}
                      </div>
                      <span
                        className={`absolute top-2.5 right-2.5 w-6 h-6 rounded-full flex items-center justify-center border ${
                          isFav
                            ? 'bg-[#F43F5E] border-white text-white shadow-md'
                            : 'bg-black/60 border-white/40 text-white/80'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} aria-hidden="true" />
                      </span>
                      <div className="text-[10px] font-bold truncate mt-1">{def.title}</div>
                      <div className="text-[9px] text-[#64748B] dark:text-[#94A3B8] truncate">
                        {FINISH_MAP[c.finishId]?.name}
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="px-4 py-2.5 border-t border-[#DCE2EA] dark:border-[#283244] flex items-center justify-between gap-2">
                <span className="font-mono-num text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                  {favoriteCards.length} favoritas seleccionadas
                </span>
                <TacticalButton
                  type="button"
                  variant="hazard"
                  size="sm"
                  onClick={() => setPickingFavorites(false)}
                >
                  Listo
                </TacticalButton>
              </div>
            </div>
          </div>
        )}

        {/* Catalog-only Banner Card Picker Sub-Modal (no copies, no finishes) */}
        {pickingBannerCard && (
          <div
            className="absolute inset-0 z-40 bg-black/78 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setPickingBannerCard(false)}
          >
            <div
              className="w-full max-w-2xl max-h-[82vh] bg-[#FAFAFC] dark:bg-[#131720] border-2 border-[#111316] dark:border-[#FFE600]/80 chamfer-md flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-[#DCE2EA] dark:border-[#283244] flex items-center justify-between gap-2">
                <div>
                  <h4 className="font-display text-sm font-bold">Elegir arte del banner</h4>
                  <p className="text-[10.5px] text-[#64748B] dark:text-[#94A3B8]">
                    Solo puedes elegir cartas que tengas colocadas como óptimas en el Libro de colección ({optimalBookCardIds.size} disponibles).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPickingBannerCard(false)}
                  aria-label="Cerrar selector de banner"
                  className="p-1 text-[#64748B] hover:text-[#111316] dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="p-3 border-b border-[#DCE2EA] dark:border-[#283244]">
                <CardSearchInput
                  autoFocus
                  value={bannerCardSearch}
                  onChange={setBannerCardSearch}
                  variant="default"
                  placeholder="Buscar carta óptima o escribe Serie:..."
                  testId="banner-catalog-search"
                />
              </div>
              <div className="flex-1 overflow-y-auto p-3 grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {filteredBannerCatalogCards.length === 0 ? (
                  <div className="col-span-full py-10 px-4 text-center space-y-2">
                    <Lock className="w-8 h-8 mx-auto text-[#94A3B8]" aria-hidden="true" />
                    <p className="font-display text-sm font-bold">
                      {optimalBookCardIds.size === 0
                        ? 'Aún no tienes cartas óptimas en el Libro'
                        : 'Ninguna carta óptima coincide con tu búsqueda'}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8] max-w-sm mx-auto">
                      {optimalBookCardIds.size === 0
                        ? 'Coloca cartas con su acabado óptimo (o Lenticular) en el Libro de colección para usarlas como fondo de tu placa.'
                        : 'Prueba con otro filtro o añade más cartas óptimas al Libro.'}
                    </p>
                  </div>
                ) : (
                filteredBannerCatalogCards.map((def) => {
                  const isCurrent = draftBannerCardId === def.id;
                  return (
                    <button
                      key={def.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playAlbumPlace();
                        setDraftBannerCardId(def.id);
                        setDraftBannerCardOffsetY(null);
                        setDraftBannerCardFlipX(false);
                        setDraftBannerElement(null);
                        setPickingBannerCard(false);
                      }}
                      className={`p-1.5 chamfer-sm border text-left cursor-pointer transition-colors ${
                        isCurrent
                          ? 'border-[#111316] bg-[#FFE600] text-[#111316]'
                          : 'border-[#DCE2EA] dark:border-[#283244] hover:border-[#FFE600]'
                      }`}
                    >
                      <div className="aspect-[2.5/3.5] overflow-hidden rounded-[2px] bg-[#0D1017]">
                        {def.imageUrl ? (
                          <img
                            src={def.imageUrl}
                            alt={def.title}
                            className="w-full h-full object-cover"
                            style={{ objectPosition: def.imagePosition ?? '50% 25%' }}
                            loading="lazy"
                          />
                        ) : (
                          <div
                            className="w-full h-full flex items-center justify-center p-1 text-center text-[10px] font-bold text-white"
                            style={{
                              background: `linear-gradient(135deg, ${def.accentHex}, ${def.paperHex})`,
                            }}
                          >
                            {def.setNumber}
                          </div>
                        )}
                      </div>
                      <div className="text-[10px] font-bold truncate mt-1">{def.title}</div>
                      <div
                        className={`text-[9px] truncate ${
                          isCurrent ? 'text-[#111316]/80 font-semibold' : 'text-[#64748B] dark:text-[#94A3B8]'
                        }`}
                      >
                        {def.series}
                      </div>
                    </button>
                  );
                })
                )}
              </div>
              <div className="px-4 py-2 border-t border-[#DCE2EA] dark:border-[#283244] flex items-center justify-between gap-2">
                <span className="font-mono-num text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                  {filteredBannerCatalogCards.length} cartas óptimas mostradas
                </span>
                {draftBannerCardId && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftBannerCardId(null);
                      setDraftBannerCardOffsetY(null);
                      setDraftBannerCardFlipX(false);
                      setPickingBannerCard(false);
                    }}
                    className="text-xs font-mono-num text-[#B91C1C] dark:text-[#F87171] hover:underline cursor-pointer"
                  >
                    Usar arte por defecto del tema
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        <WishlistPickerModal
          open={pickingWishlist}
          wishlist={myWishlist}
          onToggleCard={toggleWishlistCard}
          onClose={() => setPickingWishlist(false)}
        />

        <RegistrationMarks tone="dark" />
      </div>
    </div>
  );
}
