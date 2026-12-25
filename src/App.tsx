import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import { Gauge, Lock, Moon, Snowflake, Sun, Volume2, VolumeX } from 'lucide-react';
import { ACHIEVEMENTS, BOOK_SERIES, CARD_MAP, WILDCARD_CARD, XENOBLADE_CARDS } from './data/catalog';
import { ChristmasSnowOverlay } from './components/ChristmasSnowOverlay';
import {
  ChristmasAmbientFrostLayer,
  ChristmasGarlandStrip,
  ChristmasLogoSantaCap,
  ChristmasSnowShelf,
  ChristmasWedgeOrnament,
  ChristmasWindowCorners,
} from './components/ChristmasFestiveChrome';
import {
  ChristmasDayFairyLights,
  ChristmasDayTitleBackdrop,
} from './components/ChristmasDayTitleBackdrop';
import { FINISH_MAP } from './data/finishes';
import {
  captureAllGameSaveData,
  clearAllLocalData,
  loadChristmasDayGiftClaimedYear,
  loadChristmasEventModalSeen,
  loadDaglatroProfile,
  loadExpeditionState,
  loadGoldenEventEndsAt,
  loadGoldenEventExtensions,
  loadLocalState,
  loadSantaEventEndsAt,
  loadSeenAlerts,
  loadSeenHelpSections,
  loadThemeMode,
  loadTradeDisplayName,
  saveChristmasDayGiftClaimedYear,
  saveChristmasEventModalSeen,
  restoreAllGameSaveData,
  saveExpeditionState,
  saveGoldenEventEndsAt,
  saveGoldenEventExtensions,
  saveSantaEventEndsAt,
  scheduleLocalStateSave,
  saveSeenAlerts,
  saveSeenHelpSections,
  saveThemeMode,
  saveTradeDisplayName,
  type SeenAlertsState,
  type ThemeMode,
} from './services/storageService';
import type { FullGameSavePayload } from './utils/saveCodec';
import type {
  CollectorState,
  FinishId,
  FriendshipSealId,
  OwnedCardInstance,
  PackSpec,
  PackTokenDrop,
  PlayerProfileState,
  SocialAchievementSnapshot,
} from './types/cards';
import {
  acknowledgeAlertIds,
  getReadyFusionEligibleInstanceIds,
  getSellableDuplicateInstanceIds,
  hasUnseenAlertIds,
  pruneSeenAlertIds,
  shouldAutoOpenSectionHelp,
  type HelpSectionId,
} from './utils/alertLogic';
import {
  BOOK_CATEGORY_REWARDS,
  BOOK_SERIES_REWARDS,
  evaluateBookCompletionRewards,
  getAlbumOptimalSummary,
  getCompletedBookSeriesIds,
} from './utils/bookLogic';
import { createDefaultDaglatroProfile } from './utils/daglatroEngine';
import { ensurePlayerProfile, resolveAvatarCard } from './utils/profileLogic';
import {
  CHRISTMAS_2026_GIFT_CARD_ID,
  CHRISTMAS_TOKEN_IMAGE_URL,
  computeCollectionStats,
  computeGoldenEventTokenExtension,
  createCardInstance,
  createInitialCollectorState,
  DAGLATRO_UNLOCK_BALATRO_PACK_COUNT,
  evaluateMilestoneProdigiousCards,
  evaluateNewAchievements,
  getBalatroPacksOpenedCount,
  getChristmasTokenBoostInfo,
  getDailyRewardStatus,
  getLocalDateKey,
  getNextGoldenEventTokenTarget,
  getPinnedInstanceIds,
  getUnclaimedAchievements,
  getUnlockedBalatroJokerIds,
  getUnlockedFateUbwCardIds,
  getUnlockedHonkaiCardIds,
  getUnlockedUmamusumeCardIds,
  getUnlockedWarframeCardIds,
  GOLDEN_EVENT_DURATION_MS,
  GOLDEN_EVENT_MAX_EXTENSIONS,
  GOLDEN_EVENT_TOKEN_INTERVAL,
  incrementPacksOpenedByType,
  isBalatroContentUnlocked,
  isChristmasDay,
  isChristmasEventActive,
  isDaglatroUnlocked,
  PABLERICHI_GIFT_CARD_ID,
  PAOLITA_GIFT_CARD_ID,
  recordPirateTokenFound,
  recordRapidNavVisit,
  rollPack,
  SANTA_EVENT_DURATION_MS,
  shouldTriggerGoldenEvent,
  toggleMarketLockKey,
  type GoldenEventExtensionResult,
  type RapidNavVisitEntry,
} from './utils/gameLogic';
import { syncShowcaseSlotsFromConfig } from './utils/showcaseLogic';
import {
  computeDaglatroStatsFromTransition,
  type DaglatroRunState,
} from './utils/daglatroEngine';
import { JimboProvider, useJimbo } from './context/JimboContext';
import {
  BALATRO_INTRO_SCRIPT,
  BALATRO_PACK_EVENT_SCRIPT,
  DAGLATRO_MUSIC_PROMPT_SCRIPT,
} from './utils/jimboLogic';
import {
  createInitialExpeditionState,
  EXPEDITION_MISSION_MAP,
  generateMissionBoard,
  sanitizeExpeditionBoardState,
  type ExpeditionBoardState,
  type ExpeditionMissionDef,
} from './utils/expeditionLogic';
import {
  BASE_APP_ICON_URL,
  getExpeditionLifecycleKey,
  isExpeditionReadyToClaim,
  setDocumentAppIcon,
} from './utils/appIconManager';
import { scheduleBackgroundDeadline } from './utils/backgroundTimer';
import { daglatroMusic } from './utils/daglatroMusicPlayer';
import { soundEngine } from './utils/soundEngine';
import type { AudioMixerPrefs } from './utils/audioMixer';
import {
  peekHardwareAcceleration,
  scheduleHardwareAccelerationProbe,
  setManualPerformanceModeEnabled,
} from './utils/hardwareAcceleration';
import { useManualPerformanceMode, usePerformanceMode } from './hooks/usePerformanceMode';
import { AudioHoverTrigger } from './components/AudioHoverTrigger';
import { XmasRadioHoverButton } from './components/XmasRadioHoverButton';
import { CollectibleCard } from './components/CollectibleCard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HardwareAccelerationNotice } from './components/HardwareAccelerationNotice';
import {
  ARENA_UNLOCK_POKEMON_CARD_COUNT,
  getOwnedPokemonCardCount,
  isPokemonArenaUnlocked,
} from './utils/pokemonArenaLogic';
import {
  getPendingFeatureUnlocks,
  isPlayerFreeForUnlock,
  markFeatureUnlockSeen,
} from './utils/featureUnlockLogic';
import {
  FEATURE_UNLOCK_WAVE_FILTER_ID,
  FeatureUnlockOverlay,
} from './components/FeatureUnlockOverlay';
import {
  GoldenEventAnnouncementModal,
  GoldenEventBackdrop,
  GoldenEventCountdownBanner,
} from './components/GoldenEventUI';
import {
  ChristmasBoostDayBanner,
  ChristmasTokenGrandReveal,
  SantaEventAnnouncementModal,
  SantaEventBackdrop,
  SantaEventCountdownBanner,
} from './components/ChristmasTokenEventUI';
import { CreditsModal } from './components/CreditsModal';
import { VersionModal } from './components/VersionModal';
import { advanceSecretKeyBuffer } from './utils/secretSequence';
import {
  FOLIO_CHANGELOG,
  FOLIO_CURRENT_VERSION,
  getCurrentUpdateToken,
  hasUnseenVersionUpdate,
  markCurrentVersionSeen,
  readLastSeenUpdateToken,
} from './data/changelog';
import { FriendGiftRevealModal } from './components/FriendGiftRevealModal';
import { FriendProfileModal } from './components/FriendProfileModal';
import { FriendsChatWidget } from './components/FriendsChatWidget';
import { ProfileAvatarCrop } from './components/ProfileAvatarCrop';
import { ProfileModal, type ProfileTab } from './components/ProfileModal';
import { CloudSessionModal } from './components/CloudSessionModal';
import { TradeInviteToast } from './components/TradeInviteToast';
import { useCloudSync } from './hooks/useCloudSync';
import { useSocialPresence } from './hooks/useSocialPresence';
import { getUnlockedBadgeIds } from './utils/badgeLogic';
import {
  canSendGiftToFriendToday,
  computeNextGiftStreak,
  FRIENDSHIP_MISSIONS,
  FRIENDSHIP_SEAL_MAP,
  getMissionProgress,
  isHitWorthyPull,
  rollFriendPackCards,
  type FriendGiftMotifId,
  type FriendGiftPayload,
  type FriendshipMissionDef,
  type HitKind,
} from './utils/friendshipHubLogic';
import {
  canPurchaseThemeByBookSeries,
  getUnlockedTitleIds,
  PROFILE_FRAME_MAP,
  PROFILE_THEME_MAP,
} from './utils/profileCosmetics';
import {
  createEmptyReactionCounts,
  type ReactionCountsMap,
  type ShowcaseReactionId,
} from './utils/profileSocialExtras';
import { buildProfileStatEntry, hasPlayedDaglatro, PROFILE_STAT_DEFS } from './utils/profileLogic';
import { ensureShowcaseConfig } from './utils/showcaseLogic';
import {
  buildPublicProfileSnapshot,
  type FriendRecord,
  type TradeInvitePayload,
} from './utils/socialLogic';
import { ChamferPanel, DiamondPips, TacticalButton, TacticalOrnamentStrip } from './components/TacticalUI';

function lazyWithRetry<T extends ComponentType<any>>(
  loader: () => Promise<{ default: T }>,
  retries = 2,
  delayMs = 450
) {
  return lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await loader();
      } catch (err) {
        lastError = err;
        if (attempt < retries) {
          await new Promise((resolve) => window.setTimeout(resolve, delayMs * (attempt + 1)));
        }
      }
    }
    throw lastError;
  });
}

const loadPackOpeningStage = () =>
  import('./components/PackOpeningStage').then((m) => ({ default: m.PackOpeningStage }));
const loadCollectionHub = () =>
  import('./components/CollectionHub').then((m) => ({ default: m.CollectionHub }));
const loadAlbumAndShowcase = () =>
  import('./components/AlbumAndShowcase').then((m) => ({ default: m.AlbumAndShowcase }));
const loadDuplicateMarket = () =>
  import('./components/DuplicateMarket').then((m) => ({ default: m.DuplicateMarket }));
const loadFusionForge = () =>
  import('./components/FusionForge').then((m) => ({ default: m.FusionForge }));
const loadExpeditionCenter = () =>
  import('./components/ExpeditionCenter').then((m) => ({ default: m.ExpeditionCenter }));
const loadPokemonArenaCenter = () =>
  import('./components/PokemonArenaCenter').then((m) => ({ default: m.PokemonArenaCenter }));
const loadDaglatroCenter = () =>
  import('./components/DaglatroCenter').then((m) => ({ default: m.DaglatroCenter }));
const loadTradeCenter = () =>
  import('./components/TradeCenter').then((m) => ({ default: m.TradeCenter }));
const loadCardInspectorModal = () =>
  import('./components/CardInspectorModal').then((m) => ({ default: m.CardInspectorModal }));
const loadSectionHelpModal = () =>
  import('./components/SectionHelpModal').then((m) => ({ default: m.SectionHelpModal }));
const loadChristmasEventModal = () =>
  import('./components/ChristmasEventModal').then((m) => ({ default: m.ChristmasEventModal }));
const loadChristmasDayGiftModal = () =>
  import('./components/ChristmasDayGiftModal').then((m) => ({ default: m.ChristmasDayGiftModal }));
const loadPresentationDeckModal = () =>
  import('./components/PresentationDeckModal').then((m) => ({
    default: m.PresentationDeckModal,
  }));

const PackOpeningStage = lazyWithRetry(loadPackOpeningStage);
const CollectionHub = lazyWithRetry(loadCollectionHub);
const AlbumAndShowcase = lazyWithRetry(loadAlbumAndShowcase);
const DuplicateMarket = lazyWithRetry(loadDuplicateMarket);
const FusionForge = lazyWithRetry(loadFusionForge);
const ExpeditionCenter = lazyWithRetry(loadExpeditionCenter);
const PokemonArenaCenter = lazyWithRetry(loadPokemonArenaCenter);
const ArenaDagTutorial = lazyWithRetry(() =>
  import('./components/ArenaDagTutorial').then((m) => ({ default: m.ArenaDagTutorial }))
);
const DaglatroCenter = lazyWithRetry(loadDaglatroCenter);
const DaglatroJimboTutorial = lazyWithRetry(() =>
  import('./components/DaglatroJimboTutorial').then((m) => ({
    default: m.DaglatroJimboTutorial,
  }))
);
const TradeCenter = lazyWithRetry(loadTradeCenter);
const CardInspectorModal = lazyWithRetry(loadCardInspectorModal);
const SectionHelpModal = lazyWithRetry(loadSectionHelpModal);
const ChristmasEventModal = lazyWithRetry(loadChristmasEventModal);
const ChristmasDayGiftModal = lazyWithRetry(loadChristmasDayGiftModal);
const PresentationDeckModal = lazyWithRetry(loadPresentationDeckModal);

type NavSection =
  | 'packs'
  | 'collection'
  | 'album'
  | 'market'
  | 'fusion'
  | 'expedition'
  | 'pokemon-arena'
  | 'daglatro'
  | 'trade';

function FolioStudioApp() {
  const { isOpen: isJimboOpen, summonJimbo, closeJimbo } = useJimbo();
  const [entered, setEntered] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  });
  const [activeNav, setActiveNav] = useState<NavSection>('packs');
  const [albumInitialMode, setAlbumInitialMode] = useState<'album' | 'showcase'>('album');
  const [fusionModeJump, setFusionModeJump] = useState<{
    mode: 'standard' | 'prodigious' | 'stamping';
    nonce: number;
  }>({ mode: 'standard', nonce: 0 });
  const [collectionTabKey, setCollectionTabKey] = useState<'cards' | 'wildcard' | 'stats'>('cards');
  const [muted, setMuted] = useState(false);
  const [christmasMusicEnabled, setChristmasMusicEnabled] = useState(false);
  const [mixerPrefs, setMixerPrefs] = useState<AudioMixerPrefs>(() =>
    soundEngine.getAudioMixerPrefs()
  );
  const [theme, setTheme] = useState<ThemeMode>(() => loadThemeMode());

  const [state, setState] = useState<CollectorState>(() => loadLocalState());
  const [expeditionState, setExpeditionState] = useState<ExpeditionBoardState>(() =>
    sanitizeExpeditionBoardState(loadExpeditionState(() => createInitialExpeditionState()))
  );
  const [seenAlerts, setSeenAlerts] = useState<SeenAlertsState>(() => loadSeenAlerts());
  const [seenHelpSections, setSeenHelpSections] = useState<string[]>(() => loadSeenHelpSections());
  const [activeHelpSection, setActiveHelpSection] = useState<HelpSectionId | null>(null);

  const [toastMessage, setToastMessage] = useState<string>('');
  const [achievementToast, setAchievementToast] = useState<{
    id: string;
    title: string;
    rewardCoins: number;
    extraCount: number;
  } | null>(null);

  const [inspectingCard, setInspectingCard] = useState<OwnedCardInstance | null>(null);
  const [wildcardOpen, setWildcardOpen] = useState(false);
  const [wildcardFinish, setWildcardFinish] = useState<FinishId>('lenticular');
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [versionOpen, setVersionOpen] = useState(false);
  const [presentationOpen, setPresentationOpen] = useState(false);
  const secretPresentationBufRef = useRef('');
  const [hasUnseenUpdate, setHasUnseenUpdate] = useState<boolean>(() =>
    hasUnseenVersionUpdate(readLastSeenUpdateToken(), getCurrentUpdateToken())
  );
  const [saveLoadOpen, setSaveLoadOpen] = useState(false);
  const [profileInitialTab, setProfileInitialTab] = useState<ProfileTab>('friends');
  const [profileTabSwitchNonce, setProfileTabSwitchNonce] = useState(0);
  const [viewingFriendId, setViewingFriendId] = useState<string | null>(null);
  const [exploredFriendRecord, setExploredFriendRecord] = useState<FriendRecord | null>(null);
  const [myReactionCountsMirror, setMyReactionCountsMirror] = useState<ReactionCountsMap>(() =>
    createEmptyReactionCounts()
  );
  const entryExtrasNotifiedRef = useRef(false);
  const [revealedFriendGift, setRevealedFriendGift] = useState<{
    gift: FriendGiftPayload;
    cards: OwnedCardInstance[];
    openedByName?: string | null;
  } | null>(null);
  const socialPublishHitRef = useRef<
    ((kind: HitKind, headline: string, cardId?: string, finishId?: FinishId) => Promise<void>) | null
  >(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatBubbleHidden, setChatBubbleHidden] = useState(false);
  const [activeChatFriendId, setActiveChatFriendId] = useState<string | null>(null);
  const [openGiftMenuNonce, setOpenGiftMenuNonce] = useState(0);
  const [pendingTradeInviteTarget, setPendingTradeInviteTarget] = useState<{
    friend: FriendRecord;
    nonce: number;
  } | null>(null);
  const [pendingTradeJoinCode, setPendingTradeJoinCode] = useState<{
    code: string;
    nonce: number;
  } | null>(null);
  const tradeActionNonceRef = useRef(0);
  const [resetEpoch, setResetEpoch] = useState(0);
  const [pendingHiddenRefund, setPendingHiddenRefund] = useState(0);
  const [isPackOpening, setIsPackOpening] = useState(false);
  const [isTokenCelebrating, setIsTokenCelebrating] = useState(false);
  const [goldenEventEndsAt, setGoldenEventEndsAt] = useState<number | null>(() =>
    loadGoldenEventEndsAt()
  );
  const [goldenEventExtensions, setGoldenEventExtensions] = useState<number>(() =>
    loadGoldenEventExtensions()
  );
  const [goldenNowMs, setGoldenNowMs] = useState<number>(() => Date.now());
  const [goldenAnnouncementOpen, setGoldenAnnouncementOpen] = useState(false);
  const [pendingGoldenTrigger, setPendingGoldenTrigger] = useState(false);
  const [santaEventEndsAt, setSantaEventEndsAt] = useState<number | null>(() =>
    loadSantaEventEndsAt()
  );
  const [santaNowMs, setSantaNowMs] = useState<number>(() => Date.now());
  const [santaAnnouncementOpen, setSantaAnnouncementOpen] = useState(false);
  const [pendingSantaTrigger, setPendingSantaTrigger] = useState(false);
  const [manualChristmasTokenReveal, setManualChristmasTokenReveal] =
    useState<PackTokenDrop | null>(null);
  const [christmasEventModalSeen, setChristmasEventModalSeen] = useState<boolean>(() =>
    loadChristmasEventModalSeen()
  );
  const [christmasEventModalOpen, setChristmasEventModalOpen] = useState(false);
  const [christmasDayGiftClaimedYear, setChristmasDayGiftClaimedYear] = useState<number | null>(() =>
    loadChristmasDayGiftClaimedYear()
  );
  const [christmasDayGiftModalOpen, setChristmasDayGiftModalOpen] = useState(false);
  const [christmasDayGiftDismissed, setChristmasDayGiftDismissed] = useState(false);
  const [christmasFocusNonce, setChristmasFocusNonce] = useState(0);
  const [replayingArenaTutorial, setReplayingArenaTutorial] = useState(false);
  const [replayingDaglatroTutorial, setReplayingDaglatroTutorial] = useState(false);
  const [hwAccelStatus, setHwAccelStatus] = useState(() => peekHardwareAcceleration());
  const manualPerfMode = useManualPerformanceMode();
  const effectivePerfMode = usePerformanceMode();
  const [hwNoticeDismissed, setHwNoticeDismissed] = useState(false);
  const [unlockDistortionActive, setUnlockDistortionActive] = useState(false);
  const [isExpeditionReady, setIsExpeditionReady] = useState<boolean>(() =>
    isExpeditionReadyToClaim(expeditionState)
  );
  const notifiedExpeditionKeyRef = useRef<string | null>(
    isExpeditionReadyToClaim(expeditionState)
      ? getExpeditionLifecycleKey(expeditionState.activeExpedition)
      : null
  );

  useEffect(() => {
    if (!shouldAutoOpenSectionHelp(entered, isPackOpening, activeNav, seenHelpSections)) {
      return;
    }
    const nextSeen = [...seenHelpSections, activeNav];
    setSeenHelpSections(nextSeen);
    saveSeenHelpSections(nextSeen);
    setActiveHelpSection(activeNav);
  }, [entered, isPackOpening, activeNav, seenHelpSections]);

  // Secret Title-Screen presentation deck ("a i g i s") with zero visual hint
  useEffect(() => {
    if (entered) {
      secretPresentationBufRef.current = '';
      setPresentationOpen(false);
      return;
    }
    if (presentationOpen || versionOpen || Boolean(inspectingCard)) {
      return;
    }
    const onTitleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const { nextBuffer, matched } = advanceSecretKeyBuffer(
        secretPresentationBufRef.current,
        e.key
      );
      secretPresentationBufRef.current = nextBuffer;
      if (matched) {
        e.preventDefault();
        soundEngine.unlock();
        soundEngine.playUiSwitch('tab');
        if (typeof document !== 'undefined' && !document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => {});
        }
        setPresentationOpen(true);
      }
    };
    window.addEventListener('keydown', onTitleKeyDown);
    return () => window.removeEventListener('keydown', onTitleKeyDown);
  }, [entered, presentationOpen, versionOpen, inspectingCard]);

  const isChristmasDayNow = isChristmasDay();
  const currentCalendarYear = new Date().getFullYear();

  useEffect(() => {
    soundEngine.setChristmasRadioOverride(isChristmasDayNow);
    return () => soundEngine.setChristmasRadioOverride(false);
  }, [isChristmasDayNow]);
  const ownedChristmasDayCard = useMemo(
    () => state.cards.find((c) => c.cardId === CHRISTMAS_2026_GIFT_CARD_ID) ?? null,
    [state.cards]
  );
  const christmasDayGiftClaimed =
    Boolean(ownedChristmasDayCard) || christmasDayGiftClaimedYear === currentCalendarYear;

  useEffect(() => {
    if (
      !entered ||
      !isChristmasDayNow ||
      christmasDayGiftClaimed ||
      christmasDayGiftDismissed ||
      christmasDayGiftModalOpen ||
      isPackOpening ||
      isTokenCelebrating ||
      isJimboOpen ||
      goldenAnnouncementOpen ||
      santaAnnouncementOpen ||
      activeHelpSection !== null
    ) {
      return;
    }
    setChristmasDayGiftModalOpen(true);
  }, [
    entered,
    isChristmasDayNow,
    christmasDayGiftClaimed,
    christmasDayGiftDismissed,
    christmasDayGiftModalOpen,
    isPackOpening,
    isTokenCelebrating,
    isJimboOpen,
    goldenAnnouncementOpen,
    santaAnnouncementOpen,
    activeHelpSection,
  ]);

  useEffect(() => {
    if (
      !entered ||
      christmasEventModalSeen ||
      !isChristmasEventActive() ||
      (isChristmasDayNow && !christmasDayGiftClaimed && !christmasDayGiftDismissed) ||
      christmasDayGiftModalOpen ||
      isPackOpening ||
      isTokenCelebrating ||
      isJimboOpen ||
      goldenAnnouncementOpen ||
      santaAnnouncementOpen ||
      activeHelpSection !== null
    ) {
      return;
    }
    setChristmasEventModalSeen(true);
    saveChristmasEventModalSeen(true);
    setChristmasEventModalOpen(true);
  }, [
    entered,
    christmasEventModalSeen,
    isChristmasDayNow,
    christmasDayGiftClaimed,
    christmasDayGiftDismissed,
    christmasDayGiftModalOpen,
    isPackOpening,
    isTokenCelebrating,
    isJimboOpen,
    goldenAnnouncementOpen,
    santaAnnouncementOpen,
    activeHelpSection,
  ]);

  const prevClaimedBookRef = useRef<string[]>(state.claimedBookRewards);
  const skipNextBookToastRef = useRef(false);
  const prevUnlockedAchRef = useRef<string[]>(state.unlockedAchievements);
  const skipNextAchToastRef = useRef(false);
  const prevGrantedMilestoneRef = useRef<string[]>(state.grantedMilestoneCards ?? []);
  const prevTokensFoundRef = useRef<number>(state.tokensFound ?? 0);
  const prevGoldenNextTokensRef = useRef<number>(
    getNextGoldenEventTokenTarget(state.tokensFound ?? 0, {
      savedNextTokens: state.goldenEventNextTokens,
      hasGoldenFinishCard: state.cards.some((c) => c.finishId === 'oro-macizo'),
    })
  );
  const skipNextTokenEventRef = useRef(false);
  const achToastTimerRef = useRef<number>(0);
  const goldenEventEndsAtRef = useRef<number | null>(goldenEventEndsAt);
  const goldenEventExtensionsRef = useRef<number>(goldenEventExtensions);
  goldenEventEndsAtRef.current = goldenEventEndsAt;
  goldenEventExtensionsRef.current = goldenEventExtensions;

  const goldenRemainingMs =
    goldenEventEndsAt !== null ? Math.max(0, goldenEventEndsAt - goldenNowMs) : 0;
  const isGoldenEventActive = goldenEventEndsAt !== null && goldenRemainingMs > 0;
  const santaRemainingMs =
    santaEventEndsAt !== null ? Math.max(0, santaEventEndsAt - santaNowMs) : 0;
  const isSantaEventActive = santaEventEndsAt !== null && santaRemainingMs > 0;
  const christmasTokenBoostInfo = useMemo(
    () => getChristmasTokenBoostInfo(new Date(santaNowMs)),
    [santaNowMs]
  );
  const christmasSeasonActive = useMemo(
    () => isChristmasEventActive(new Date(santaNowMs)),
    [santaNowMs]
  );

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const handleCaptureSaveData = useCallback((): FullGameSavePayload => {
    return captureAllGameSaveData({
      collector: state,
      expedition: expeditionState,
      seenAlerts,
      seenHelpSections,
      themeMode: theme,
      performanceMode: manualPerfMode,
    });
  }, [state, expeditionState, seenAlerts, seenHelpSections, theme, manualPerfMode]);

  const handleRestoreSaveData = useCallback(
    (payload: FullGameSavePayload) => {
      const restored = restoreAllGameSaveData(payload);
      skipNextBookToastRef.current = true;
      skipNextAchToastRef.current = true;
      skipNextTokenEventRef.current = true;
      prevClaimedBookRef.current = restored.collector.claimedBookRewards;
      prevUnlockedAchRef.current = restored.collector.unlockedAchievements;
      prevGrantedMilestoneRef.current = restored.collector.grantedMilestoneCards ?? [];
      prevTokensFoundRef.current = restored.collector.tokensFound ?? 0;
      prevGoldenNextTokensRef.current = getNextGoldenEventTokenTarget(
        restored.collector.tokensFound ?? 0,
        {
          savedNextTokens: restored.collector.goldenEventNextTokens,
          hasGoldenFinishCard: restored.collector.cards.some((c) => c.finishId === 'oro-macizo'),
        }
      );

      setState(restored.collector);
      setExpeditionState(restored.expedition);
      const restoredReady = isExpeditionReadyToClaim(restored.expedition);
      setIsExpeditionReady(restoredReady);
      notifiedExpeditionKeyRef.current = restoredReady
        ? getExpeditionLifecycleKey(restored.expedition.activeExpedition)
        : null;
      setSeenAlerts(restored.seenAlerts);
      setSeenHelpSections(restored.seenHelpSections);
      setTheme(restored.themeMode);
      setManualPerformanceModeEnabled(restored.performanceMode);

      setInspectingCard(null);
      setWildcardOpen(false);
      setActiveHelpSection(null);
      setAchievementToast(null);
      setReplayingArenaTutorial(false);
      setReplayingDaglatroTutorial(false);
      setPendingHiddenRefund(0);
      setIsTokenCelebrating(false);
      setPendingGoldenTrigger(false);
      setGoldenAnnouncementOpen(false);
      goldenEventEndsAtRef.current = null;
      goldenEventExtensionsRef.current = 0;
      setGoldenEventEndsAt(null);
      setGoldenEventExtensions(0);
      saveGoldenEventEndsAt(null);
      saveGoldenEventExtensions(0);
      setCollectionTabKey('cards');

      if (
        (activeNav === 'pokemon-arena' && !isPokemonArenaUnlocked(restored.collector.cards)) ||
        (activeNav === 'daglatro' && !isDaglatroUnlocked(restored.collector))
      ) {
        setActiveNav('packs');
      }

      setResetEpoch((prev) => prev + 1);
      daglatroMusic.setEnabled(Boolean(restored.collector.daglatroMusicEnabled));
      musicPromptTriggeredRef.current = Boolean(restored.collector.daglatroMusicPromptSeen);
      showToast('Partida cargada correctamente.');
    },
    [activeNav, showToast]
  );

  const handleResetAllData = useCallback(() => {
    clearAllLocalData();
    daglatroMusic.resetAll();
    musicPromptTriggeredRef.current = false;
    const fresh = createInitialCollectorState();
    skipNextBookToastRef.current = true;
    skipNextAchToastRef.current = true;
    skipNextTokenEventRef.current = true;
    prevClaimedBookRef.current = fresh.claimedBookRewards;
    prevUnlockedAchRef.current = fresh.unlockedAchievements;
    prevGrantedMilestoneRef.current = fresh.grantedMilestoneCards ?? [];
    prevTokensFoundRef.current = 0;
    prevGoldenNextTokensRef.current = GOLDEN_EVENT_TOKEN_INTERVAL;
    setState(fresh);
    setExpeditionState(createInitialExpeditionState());
    setIsExpeditionReady(false);
    notifiedExpeditionKeyRef.current = null;
    setSeenAlerts({ marketIds: [], fusionIds: [] });
    setSeenHelpSections([]);
    setInspectingCard(null);
    setWildcardOpen(false);
    setActiveHelpSection(null);
    setAchievementToast(null);
    setReplayingArenaTutorial(false);
    setReplayingDaglatroTutorial(false);
    setPendingHiddenRefund(0);
    setIsTokenCelebrating(false);
    setPendingGoldenTrigger(false);
    setGoldenAnnouncementOpen(false);
    setPendingSantaTrigger(false);
    setSantaAnnouncementOpen(false);
    setManualChristmasTokenReveal(null);
    setChristmasEventModalOpen(false);
    setChristmasEventModalSeen(false);
    setChristmasDayGiftModalOpen(false);
    setChristmasDayGiftDismissed(false);
    setChristmasDayGiftClaimedYear(null);
    saveChristmasDayGiftClaimedYear(null);
    goldenEventEndsAtRef.current = null;
    goldenEventExtensionsRef.current = 0;
    setGoldenEventEndsAt(null);
    setGoldenEventExtensions(0);
    setSantaEventEndsAt(null);
    saveSantaEventEndsAt(null);
    setCollectionTabKey('cards');
    setTheme('light');
    setManualPerformanceModeEnabled(false);
    setCreditsOpen(false);
    setSaveLoadOpen(false);
    setActiveNav('packs');
    setResetEpoch((prev) => prev + 1);
    showToast('Todos los datos han sido borrados.');
  }, [showToast]);

  useEffect(() => {
    if (!toastMessage || isPackOpening) return;
    const timerId = window.setTimeout(() => {
      setToastMessage((prev) => (prev === toastMessage ? '' : prev));
    }, 3400);
    return () => clearTimeout(timerId);
  }, [toastMessage, isPackOpening]);

  // Sync body state attribute
  useEffect(() => {
    document.body.dataset.state = entered ? 'playing' : 'title';
  }, [entered]);

  // Sync light/dark theme class & software-render mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveThemeMode(theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.classList.toggle('sw-render-mode', effectivePerfMode);
  }, [effectivePerfMode]);

  // Resolve hardware-acceleration status after first paint (reuses real WebGL context if already created)
  useEffect(() => {
    return scheduleHardwareAccelerationProbe((status) => {
      setHwAccelStatus(status);
    });
  }, []);

  // Warm the lazy studio stage smoothly during idle time after the title screen paints (skipped on software mode)
  useEffect(() => {
    if (entered || effectivePerfMode || typeof window === 'undefined') return;
    let cancelled = false;
    let idleId = 0;
    let timerId = 0;
    const warm = () => {
      if (!cancelled) void loadPackOpeningStage();
    };
    const raf1 = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (cancelled) return;
        if (typeof window.requestIdleCallback === 'function') {
          idleId = window.requestIdleCallback(warm, { timeout: 1500 });
        } else {
          timerId = window.setTimeout(warm, 350);
        }
      });
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf1);
      if (idleId && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
      }
      if (timerId) window.clearTimeout(timerId);
    };
  }, [entered, effectivePerfMode]);

  // Persist expedition board & auto-rotate expired mission sets while idle
  useEffect(() => {
    saveExpeditionState(expeditionState);
  }, [expeditionState]);

  useEffect(() => {
    if (expeditionState.activeExpedition) return;
    const now = Date.now();
    const totalCompleted = Math.max(expeditionState.completedCount, state.expeditionsCompleted ?? 0);
    const ownedIds = new Set(state.cards.map((c) => c.cardId));
    if (now >= expeditionState.expiresAt) {
      const nextBoard = generateMissionBoard(expeditionState.missionIds, now, Math.random, {
        completedCount: totalCompleted,
        ownedCardIds: ownedIds,
      });
      setExpeditionState((prev) => ({
        ...prev,
        missionIds: nextBoard.missionIds,
        expiresAt: nextBoard.expiresAt,
      }));
      return;
    }
    const timeoutId = window.setTimeout(() => {
      setExpeditionState((prev) => {
        if (prev.activeExpedition) return prev;
        const nextBoard = generateMissionBoard(prev.missionIds, Date.now(), Math.random, {
          completedCount: Math.max(prev.completedCount, state.expeditionsCompleted ?? 0),
          ownedCardIds: new Set(state.cards.map((c) => c.cardId)),
        });
        return {
          ...prev,
          missionIds: nextBoard.missionIds,
          expiresAt: nextBoard.expiresAt,
        };
      });
    }, Math.max(500, expeditionState.expiresAt - now));
    return () => clearTimeout(timeoutId);
  }, [
    expeditionState.activeExpedition,
    expeditionState.expiresAt,
    expeditionState.missionIds,
    expeditionState.completedCount,
    state.expeditionsCompleted,
    state.cards,
  ]);

  // Monitor active expedition completion globally (even in background tabs / unfocused windows)
  useEffect(() => {
    const active = expeditionState.activeExpedition;
    const key = getExpeditionLifecycleKey(active);

    if (!active || !key) {
      setIsExpeditionReady(false);
      setDocumentAppIcon(false);
      return;
    }

    const markReadyAndNotify = () => {
      setIsExpeditionReady(true);
      setDocumentAppIcon(true);
      if (notifiedExpeditionKeyRef.current !== key) {
        notifiedExpeditionKeyRef.current = key;
        soundEngine.playExpeditionComplete();
        const missionTitle = EXPEDITION_MISSION_MAP[active.missionId]?.title;
        showToast(
          missionTitle
            ? `Expedición completada (${missionTitle}): lista para cobrar`
            : 'Expedición completada: lista para cobrar'
        );
      }
    };

    if (Date.now() >= active.endsAt) {
      setIsExpeditionReady(true);
      setDocumentAppIcon(true);
      if (notifiedExpeditionKeyRef.current !== key) {
        notifiedExpeditionKeyRef.current = key;
        soundEngine.playExpeditionComplete();
      }
      return;
    }

    setIsExpeditionReady(false);
    setDocumentAppIcon(false);
    return scheduleBackgroundDeadline(active.endsAt, markReadyAndNotify);
  }, [expeditionState.activeExpedition, showToast]);

  // Title Enter/Space keyboard shortcut (disabled while inspecting a card on title screen)
  useEffect(() => {
    if (entered || inspectingCard || wildcardOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        soundEngine.unlock();
        setEntered(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [entered, inspectingCard, wildcardOpen]);

  // Persist collector state locally
  const commitState = useCallback(
    (updater: (prev: CollectorState) => CollectorState) => {
      setState((prev) => {
        const rawDraft = updater(prev);
        const draft: CollectorState =
          rawDraft.packsOpened >= 5 &&
          rawDraft.coins < 50 &&
          !rawDraft.menuFunStats?.everBrokeAfterPacks
            ? {
                ...rawDraft,
                menuFunStats: {
                  ...(rawDraft.menuFunStats ?? {}),
                  everBrokeAfterPacks: true,
                },
              }
            : rawDraft;
        const bookEval = evaluateBookCompletionRewards(
          BOOK_SERIES,
          draft.cards,
          draft.albumSlots,
          draft.claimedBookRewards
        );

        const withBookRewards: CollectorState =
          bookEval.newlyClaimedKeys.length > 0
            ? {
                ...draft,
                coins: draft.coins + bookEval.totalCoins,
                claimedBookRewards: [...draft.claimedBookRewards, ...bookEval.newlyClaimedKeys],
              }
            : draft;

        const newlyUnlocked = evaluateNewAchievements(withBookRewards);
        const withAchievements: CollectorState =
          newlyUnlocked.length > 0
            ? {
                ...withBookRewards,
                unlockedAchievements: [...withBookRewards.unlockedAchievements, ...newlyUnlocked],
              }
            : withBookRewards;

        const milestoneEval = evaluateMilestoneProdigiousCards(withAchievements);
        let next: CollectorState = withAchievements;
        if (milestoneEval.grantedCardIds.length > 0) {
          const withMilestone: CollectorState = {
            ...withAchievements,
            cards: [...withAchievements.cards, ...milestoneEval.mintedInstances],
            grantedMilestoneCards: [
              ...(withAchievements.grantedMilestoneCards ?? []),
              ...milestoneEval.grantedCardIds,
            ],
          };
          const extraAchievements = evaluateNewAchievements(withMilestone);
          next =
            extraAchievements.length > 0
              ? {
                  ...withMilestone,
                  unlockedAchievements: [
                    ...withMilestone.unlockedAchievements,
                    ...extraAchievements,
                  ],
                }
              : withMilestone;
        }

        return next;
      });
    },
    []
  );

  const skipInitialPersistRef = useRef(true);
  useEffect(() => {
    if (skipInitialPersistRef.current) {
      skipInitialPersistRef.current = false;
      return;
    }
    scheduleLocalStateSave(state);
  }, [state]);

  const openSectionHelp = useCallback(
    (section: HelpSectionId) => {
      soundEngine.playUiSwitch('tab');
      setActiveHelpSection(section);
      commitState((prev) => ({
        ...prev,
        menuFunStats: {
          ...(prev.menuFunStats ?? {}),
          helpOpenedCount: (prev.menuFunStats?.helpOpenedCount ?? 0) + 1,
        },
      }));
    },
    [commitState]
  );

  // Trigger audio/toast side effects cleanly outside React state updaters (held while pack is opening)
  useEffect(() => {
    if (isPackOpening) return;
    const prevKeys = new Set(prevClaimedBookRef.current);
    const current = state.claimedBookRewards;
    prevClaimedBookRef.current = current;

    if (skipNextBookToastRef.current) {
      skipNextBookToastRef.current = false;
      return;
    }

    const addedKeys = current.filter((k) => !prevKeys.has(k));
    if (addedKeys.length === 0) return;

    let totalCoins = 0;
    const seriesTitles: string[] = [];
    const categoryTitles: string[] = [];

    for (const key of addedKeys) {
      if (key.startsWith('series:')) {
        const seriesId = key.slice('series:'.length);
        totalCoins += BOOK_SERIES_REWARDS[seriesId] ?? 0;
        const spec = BOOK_SERIES.find((s) => s.id === seriesId);
        if (spec) seriesTitles.push(spec.title);
      } else if (key.startsWith('cat:')) {
        const categoryId = key.slice('cat:'.length);
        totalCoins += BOOK_CATEGORY_REWARDS[categoryId] ?? 0;
        for (const spec of BOOK_SERIES) {
          const cat = spec.categories.find((c) => c.id === categoryId);
          if (cat) {
            categoryTitles.push(cat.title);
            break;
          }
        }
      }
    }

    soundEngine.playRarityChime(seriesTitles.length > 0 ? 'Mítica' : 'Ultra Rara');
    if (seriesTitles.length > 0) {
      showToast(`¡Serie completada (${seriesTitles[0]})! +${totalCoins} monedas`);
      void socialPublishHitRef.current?.(
        'set_complete',
        `Completó la serie ${seriesTitles[0]} (+${totalCoins} monedas)`
      );
    } else if (categoryTitles.length > 0) {
      showToast(`¡Sección completada (${categoryTitles.join(', ')})! +${totalCoins} monedas`);
    }
  }, [state.claimedBookRewards, showToast, isPackOpening]);

  // Catch-up check once per mount/reset or when completed expeditions increase
  // (commitState already runs these checks on every regular state transition)
  const lastCatchUpEpochRef = useRef(-1);
  const lastCatchUpExpRef = useRef(-1);
  useEffect(() => {
    const expCompleted = expeditionState.completedCount;
    if (
      lastCatchUpEpochRef.current === resetEpoch &&
      lastCatchUpExpRef.current === expCompleted
    ) {
      return;
    }
    lastCatchUpEpochRef.current = resetEpoch;
    lastCatchUpExpRef.current = expCompleted;

    const check = evaluateBookCompletionRewards(
      BOOK_SERIES,
      state.cards,
      state.albumSlots,
      state.claimedBookRewards
    );
    const needsExpeditionSync = expCompleted > (state.expeditionsCompleted ?? 0);
    const milestoneCheck = evaluateMilestoneProdigiousCards(state);
    const missingAchCheck = evaluateNewAchievements(state);
    if (
      check.newlyClaimedKeys.length > 0 ||
      needsExpeditionSync ||
      milestoneCheck.grantedCardIds.length > 0 ||
      missingAchCheck.length > 0
    ) {
      commitState((prev) =>
        needsExpeditionSync
          ? {
              ...prev,
              expeditionsCompleted: Math.max(prev.expeditionsCompleted ?? 0, expCompleted),
            }
          : prev
      );
    }
  }, [resetEpoch, expeditionState.completedCount, state, commitState]);

  // Toast when an achievement-milestone Prodigious card (e.g. Frontier 2029) is unlocked
  useEffect(() => {
    if (isPackOpening) return;
    const prevSet = new Set(prevGrantedMilestoneRef.current);
    const current = state.grantedMilestoneCards ?? [];
    prevGrantedMilestoneRef.current = current;

    const added = current.filter((id) => !prevSet.has(id));
    if (added.length === 0) return;

    const titles = added.map((id) => CARD_MAP[id]?.title ?? id).join(', ');
    soundEngine.playRarityChime('Mítica');
    showToast(`¡50 logros alcanzados! Lenticular Prodigiosa desbloqueada: ${titles}`);
  }, [state.grantedMilestoneCards, isPackOpening, showToast]);

  // Achievement unlock notification toast (held until entered studio and pack is completely opened)
  useEffect(() => {
    if (!entered || isPackOpening) return;
    const prevSet = new Set(prevUnlockedAchRef.current);
    const current = state.unlockedAchievements;
    prevUnlockedAchRef.current = current;

    if (skipNextAchToastRef.current) {
      skipNextAchToastRef.current = false;
      return;
    }

    const newlyUnlockedIds = current.filter((id) => !prevSet.has(id));
    if (newlyUnlockedIds.length === 0) return;

    const defs = newlyUnlockedIds
      .map((id) => ACHIEVEMENTS.find((a) => a.id === id))
      .filter((a): a is (typeof ACHIEVEMENTS)[number] => Boolean(a));
    if (defs.length === 0) return;

    const totalReward = defs.reduce((sum, a) => sum + a.rewardCoins, 0);
    soundEngine.playRarityChime('Rara');
    clearTimeout(achToastTimerRef.current);
    setAchievementToast({
      id: defs[0].id,
      title: defs[0].title,
      rewardCoins: totalReward,
      extraCount: Math.max(0, defs.length - 1),
    });
    achToastTimerRef.current = window.setTimeout(() => {
      setAchievementToast(null);
    }, 5200);
  }, [entered, state.unlockedAchievements, isPackOpening]);

  useEffect(() => {
    return () => clearTimeout(achToastTimerRef.current);
  }, []);

  // Countdown tick for active 3-minute Pirate Token Golden Event
  useEffect(() => {
    if (goldenEventEndsAt === null) return;
    const now = Date.now();
    setGoldenNowMs(now);
    if (now >= goldenEventEndsAt) {
      goldenEventEndsAtRef.current = null;
      goldenEventExtensionsRef.current = 0;
      setGoldenEventEndsAt(null);
      setGoldenEventExtensions(0);
      saveGoldenEventEndsAt(null);
      saveGoldenEventExtensions(0);
      setGoldenAnnouncementOpen(false);
      return;
    }
    const intervalId = window.setInterval(() => {
      const current = Date.now();
      setGoldenNowMs(current);
      if (current >= goldenEventEndsAt) {
        clearInterval(intervalId);
        goldenEventEndsAtRef.current = null;
        goldenEventExtensionsRef.current = 0;
        setGoldenEventEndsAt(null);
        setGoldenEventExtensions(0);
        saveGoldenEventEndsAt(null);
        saveGoldenEventExtensions(0);
        setGoldenAnnouncementOpen(false);
      }
    }, 250);
    return () => clearInterval(intervalId);
  }, [goldenEventEndsAt]);

  // Queue secret Golden Rush whenever tokensFound reaches the scheduled threshold (only when not already active)
  useEffect(() => {
    const currentTokens = state.tokensFound ?? 0;
    const prevTokens = prevTokensFoundRef.current;
    const prevTarget = prevGoldenNextTokensRef.current;
    prevTokensFoundRef.current = currentTokens;
    prevGoldenNextTokensRef.current = getNextGoldenEventTokenTarget(currentTokens, {
      savedNextTokens: state.goldenEventNextTokens,
      hasGoldenFinishCard: state.cards.some((c) => c.finishId === 'oro-macizo'),
    });

    if (skipNextTokenEventRef.current) {
      skipNextTokenEventRef.current = false;
      return;
    }

    const activeNow =
      goldenEventEndsAtRef.current !== null && goldenEventEndsAtRef.current > Date.now();

    if (
      !activeNow &&
      currentTokens > prevTokens &&
      shouldTriggerGoldenEvent(prevTokens, currentTokens - prevTokens, prevTarget)
    ) {
      setPendingGoldenTrigger(true);
    }
  }, [state.tokensFound, state.goldenEventNextTokens, state.cards]);

  const extendActiveGoldenEventIfPossible = useCallback((): GoldenEventExtensionResult | null => {
    const res = computeGoldenEventTokenExtension({
      endsAt: goldenEventEndsAtRef.current,
      extensionsUsed: goldenEventExtensionsRef.current,
      nowMs: Date.now(),
    });
    if (!res.extended && !res.capReached) return null;
    if (res.extended) {
      goldenEventEndsAtRef.current = res.nextEndsAt;
      goldenEventExtensionsRef.current = res.nextExtensionsUsed;
      setGoldenNowMs(Date.now());
      setGoldenEventEndsAt(res.nextEndsAt);
      setGoldenEventExtensions(res.nextExtensionsUsed);
      saveGoldenEventEndsAt(res.nextEndsAt);
      saveGoldenEventExtensions(res.nextExtensionsUsed);
    }
    return res;
  }, []);

  const activateGoldenEvent = useCallback(() => {
    const now = Date.now();
    const endsAt = now + GOLDEN_EVENT_DURATION_MS;
    goldenEventEndsAtRef.current = endsAt;
    goldenEventExtensionsRef.current = 0;
    setPendingGoldenTrigger(false);
    setGoldenNowMs(now);
    setGoldenEventEndsAt(endsAt);
    setGoldenEventExtensions(0);
    saveGoldenEventEndsAt(endsAt);
    saveGoldenEventExtensions(0);
    setGoldenAnnouncementOpen(true);
    soundEngine.playPirateTokenFanfare();
    soundEngine.playRarityChime('Mítica');
  }, []);

  // Launch Golden Rush + Giant Announcement cleanly once pack/token modal finishes
  useEffect(() => {
    if (
      !pendingGoldenTrigger ||
      !entered ||
      isPackOpening ||
      isTokenCelebrating ||
      isJimboOpen
    ) {
      return;
    }
    activateGoldenEvent();
  }, [pendingGoldenTrigger, entered, isPackOpening, isTokenCelebrating, isJimboOpen, activateGoldenEvent]);

  // Countdown tick for Santa's Gift 3-minute festive event
  useEffect(() => {
    if (santaEventEndsAt === null) return;
    const now = Date.now();
    setSantaNowMs(now);
    if (now >= santaEventEndsAt) {
      setSantaEventEndsAt(null);
      saveSantaEventEndsAt(null);
      setSantaAnnouncementOpen(false);
      return;
    }
    const intervalId = window.setInterval(() => {
      const current = Date.now();
      setSantaNowMs(current);
      if (current >= santaEventEndsAt) {
        clearInterval(intervalId);
        setSantaEventEndsAt(null);
        saveSantaEventEndsAt(null);
        setSantaAnnouncementOpen(false);
      }
    }, 250);
    return () => clearInterval(intervalId);
  }, [santaEventEndsAt]);

  const activateSantaEvent = useCallback(() => {
    const now = Date.now();
    const endsAt = now + SANTA_EVENT_DURATION_MS;
    setPendingSantaTrigger(false);
    setSantaNowMs(now);
    setSantaEventEndsAt(endsAt);
    saveSantaEventEndsAt(endsAt);
    setSantaAnnouncementOpen(true);
    soundEngine.playPirateTokenFanfare();
    soundEngine.playRarityChime('Mítica');
  }, []);

  const triggerChristmasTokenReveal = useCallback(() => {
    setIsTokenCelebrating(true);
    setManualChristmasTokenReveal({
      id: `xtok_code_${Date.now().toString(36)}`,
      tokenKind: 'christmas',
      name: 'Christmas Shop Access [ T O K E N ]',
      refundCoins: 0,
      imageUrl: CHRISTMAS_TOKEN_IMAGE_URL,
    });
    soundEngine.playPirateTokenFanfare();
    soundEngine.playRarityChime('Mítica');
  }, []);

  const handleCloseManualChristmasTokenReveal = useCallback(() => {
    setManualChristmasTokenReveal(null);
    setIsTokenCelebrating(false);
    activateSantaEvent();
  }, [activateSantaEvent]);

  const handleActivatePablerichiGift = useCallback(() => {
    const existing = state.cards.find((c) => c.cardId === PABLERICHI_GIFT_CARD_ID);
    const targetCard: OwnedCardInstance = existing ?? {
      ...createCardInstance(PABLERICHI_GIFT_CARD_ID, 'lenticular'),
      instanceId: 'c_pablerichi_umbra_0001',
      serial: 1,
    };
    if (!existing) {
      setState((prev) =>
        prev.cards.some((c) => c.cardId === PABLERICHI_GIFT_CARD_ID)
          ? prev
          : { ...prev, cards: [targetCard, ...prev.cards] }
      );
    }
    soundEngine.playRarityChime('Mítica');
    setInspectingCard(targetCard);
  }, [state.cards]);

  const handleActivatePaolitaGift = useCallback(() => {
    const existing = state.cards.find((c) => c.cardId === PAOLITA_GIFT_CARD_ID);
    const targetCard: OwnedCardInstance = existing ?? {
      ...createCardInstance(PAOLITA_GIFT_CARD_ID, 'terciopelo-vampirico'),
      instanceId: 'c_paolita_draculaura_0001',
      serial: 1,
    };
    if (!existing) {
      setState((prev) =>
        prev.cards.some((c) => c.cardId === PAOLITA_GIFT_CARD_ID)
          ? prev
          : { ...prev, cards: [targetCard, ...prev.cards] }
      );
    }
    soundEngine.playRarityChime('Mítica');
    setInspectingCard(targetCard);
  }, [state.cards]);

  const handleClaimChristmasDayGift = useCallback(() => {
    const year = new Date().getFullYear();
    const existing = state.cards.find((c) => c.cardId === CHRISTMAS_2026_GIFT_CARD_ID);
    if (!existing) {
      const minted: OwnedCardInstance = {
        ...createCardInstance(CHRISTMAS_2026_GIFT_CARD_ID, 'navidena'),
        instanceId: `c_miku_teto_navidad_${year}`,
        serial: 25,
      };
      commitState((prev) =>
        prev.cards.some((c) => c.cardId === CHRISTMAS_2026_GIFT_CARD_ID)
          ? prev
          : { ...prev, cards: [minted, ...prev.cards] }
      );
    }
    setChristmasDayGiftClaimedYear(year);
    saveChristmasDayGiftClaimedYear(year);
    soundEngine.playChristmasDayGiftFanfare();
    showToast('¡Feliz Navidad! Recibiste a Hatsune Miku y Kasane Teto (Festivo (Especial)).');
  }, [commitState, showToast, state.cards]);

  const handleInspectChristmasDayGift = useCallback(() => {
    const targetCard: OwnedCardInstance = ownedChristmasDayCard ?? {
      ...createCardInstance(CHRISTMAS_2026_GIFT_CARD_ID, 'navidena'),
      instanceId: `preview-${CHRISTMAS_2026_GIFT_CARD_ID}`,
      serial: 25,
    };
    setChristmasDayGiftModalOpen(false);
    setChristmasDayGiftDismissed(true);
    setWildcardOpen(false);
    setInspectingCard(targetCard);
  }, [ownedChristmasDayCard]);

  const handleGrantDevCards = useCallback(
    (cardId: string, finishId: FinishId, count: number) => {
      const def = CARD_MAP[cardId];
      if (!def || !FINISH_MAP[finishId]) return;
      const safeCount = Math.max(1, Math.min(10, Math.round(count)));
      const minted: OwnedCardInstance[] = [];
      for (let i = 0; i < safeCount; i++) {
        minted.push(createCardInstance(cardId, finishId));
      }
      commitState((prev) => ({
        ...prev,
        cards: [...minted, ...prev.cards],
      }));
      showToast(`Añadida ×${safeCount}: ${def.title} (${FINISH_MAP[finishId].name})`);
    },
    [commitState, showToast]
  );

  // Launch Santa's Gift cleanly once pack/token pullout reveal closes
  useEffect(() => {
    if (
      !pendingSantaTrigger ||
      !entered ||
      isPackOpening ||
      isTokenCelebrating ||
      isJimboOpen
    ) {
      return;
    }
    activateSantaEvent();
  }, [pendingSantaTrigger, entered, isPackOpening, isTokenCelebrating, isJimboOpen, activateSantaEvent]);

  const stats = useMemo(() => computeCollectionStats(state.cards), [state.cards]);
  const currentProfile = useMemo(
    () => ensurePlayerProfile(state.profile, loadTradeDisplayName()),
    [state.profile]
  );
  const headerAvatarCard = useMemo(
    () => resolveAvatarCard(currentProfile, state.cards),
    [currentProfile, state.cards]
  );
  const favoriteInstanceIdSet = useMemo(
    () => new Set(state.favoriteCardInstanceIds ?? []),
    [state.favoriteCardInstanceIds]
  );
  const albumOptimalSummary = useMemo(
    () => getAlbumOptimalSummary(BOOK_SERIES, state.cards, state.albumSlots),
    [state.cards, state.albumSlots]
  );
  const liveDaglatroProfile = useMemo(
    () => loadDaglatroProfile(() => createDefaultDaglatroProfile()),
    // Re-read from storage when opening the Profile modal or resetting
    [saveLoadOpen, resetEpoch, state.daglatroStats]
  );

  const seriesCounts = useMemo(() => {
    const uniqueBySeries = new Map<string, Set<string>>();
    for (const c of state.cards) {
      const def = CARD_MAP[c.cardId];
      if (!def) continue;
      let set = uniqueBySeries.get(def.series);
      if (!set) {
        set = new Set<string>();
        uniqueBySeries.set(def.series, set);
      }
      set.add(c.cardId);
    }
    const out: Record<string, number> = {};
    for (const [series, set] of uniqueBySeries.entries()) {
      out[series] = set.size;
    }
    return out;
  }, [state.cards]);

  const unlockedTitleIds = useMemo(
    () => getUnlockedTitleIds(state, currentProfile, liveDaglatroProfile, seriesCounts),
    [state, currentProfile, liveDaglatroProfile, seriesCounts]
  );

  const publicProfileSnapshot = useMemo(() => {
    const daglatroPlayed = hasPlayedDaglatro(liveDaglatroProfile, state);
    const statEntries = PROFILE_STAT_DEFS.map((def) =>
      buildProfileStatEntry(
        def.key,
        state,
        stats,
        liveDaglatroProfile,
        daglatroPlayed,
        albumOptimalSummary.optimalCardCount
      )
    );
    return buildPublicProfileSnapshot({
      profile: currentProfile,
      cards: state.cards,
      avatarCard: headerAvatarCard,
      favoriteCardInstanceIds: state.favoriteCardInstanceIds ?? [],
      showcaseConfig: ensureShowcaseConfig(state),
      unlockedBadgeIds: getUnlockedBadgeIds(state, currentProfile),
      unlockedTitleIds,
      reactionCounts: myReactionCountsMirror,
      statEntries,
    });
  }, [
    currentProfile,
    state,
    stats,
    liveDaglatroProfile,
    albumOptimalSummary.optimalCardCount,
    headerAvatarCard,
    unlockedTitleIds,
    myReactionCountsMirror,
  ]);

  const social = useSocialPresence({
    enabled: entered,
    playerId: currentProfile.playerId,
    snapshot: publicProfileSnapshot,
    onTradeInviteReceived: (invite) => {
      soundEngine.playTradeConfirmPrompt();
      showToast(`Invitación de intercambio de ${invite.from.username}`);
    },
    onTradeInviteStatus: (ev) => {
      if (ev.status === 'sent') {
        showToast(`Invitación enviada a ${ev.targetName}`);
      } else if (ev.status === 'offline') {
        showToast(`${ev.targetName} está desconectado ahora mismo.`);
      } else if (ev.status === 'accepted') {
        soundEngine.playCardSnap();
        showToast(`${ev.targetName} ha aceptado tu invitación y se está uniendo.`);
      } else if (ev.status === 'declined') {
        showToast(`${ev.targetName} ha rechazado la invitación de intercambio.`);
      }
    },
    onFriendAddedByOther: (notice) => {
      soundEngine.playCardSnap();
      showToast(`${notice.from.username} te ha agregado como amigo.`);
    },
    onChatMessageReceived: (message, isConversationActive) => {
      if (!isConversationActive) {
        soundEngine.playChatPlink();
        const senderName =
          message.senderSummary?.username || message.fromId;
        showToast(
          message.card && !message.text
            ? `${senderName} te mostró una carta en el chat.`
            : `Mensaje de ${senderName}`
        );
      }
    },
    onGuestbookNoteReceived: (note) => {
      soundEngine.playChatPlink();
      showToast(`${note.fromName} firmó tu vitrina: «${note.text.slice(0, 48)}»`);
    },
    onReactionReceived: (fromId, reactions) => {
      if (reactions.length > 0) {
        soundEngine.playChatPlink();
        showToast(`Nueva reacción en tu vitrina de ${fromId}`);
      }
    },
    onFriendGiftReceived: (gift) => {
      soundEngine.playChatPlink();
      showToast(`🎁 ¡${gift.fromName} te envió un sobre diario gratis!`);
    },
    onHitEventReceived: (hit) => {
      showToast(`🔥 ${hit.username}: ${hit.headline}`);
    },
    onCoopInviteReceived: (inv) => {
      soundEngine.playChatPlink();
      showToast(`${inv.fromName} te invitó a la vitrina cooperativa «${inv.boardTitle}».`);
    },
  });

  socialPublishHitRef.current = social.publishHit;

  const cloudSaveVersionKey = useMemo(
    () =>
      `${state.cards.length}:${state.coins}:${state.packsOpened}:${state.unlockedAchievements.length}:${state.claimedBookRewards.length}:${state.fusionsCompleted ?? 0}:${state.tradesCompleted ?? 0}:${currentProfile.username}:${currentProfile.bio}:${currentProfile.profileThemeId ?? ''}:${currentProfile.bannerCardId ?? ''}:${currentProfile.bannerCardFlipX ? 1 : 0}:${currentProfile.profilePanelStyle ?? ''}:${expeditionState.completedCount ?? 0}:${social.friends.length}:${theme}`,
    [
      state.cards.length,
      state.coins,
      state.packsOpened,
      state.unlockedAchievements.length,
      state.claimedBookRewards.length,
      state.fusionsCompleted,
      state.tradesCompleted,
      currentProfile.username,
      currentProfile.bio,
      currentProfile.profileThemeId,
      currentProfile.bannerCardId,
      currentProfile.bannerCardFlipX,
      currentProfile.profilePanelStyle,
      expeditionState.completedCount,
      social.friends.length,
      theme,
    ]
  );

  const cloud = useCloudSync({
    enabled: entered,
    onCaptureSaveData: handleCaptureSaveData,
    onRestoreSaveData: handleRestoreSaveData,
    onSocialIdentityRestored: () => {
      // Reload once after restoring social secret/friends/chats so Nostr identity & cache cleanly match
      window.setTimeout(() => {
        window.location.reload();
      }, 350);
    },
    onToast: showToast,
    saveVersionKey: cloudSaveVersionKey,
  });

  // Mirror received reaction counts into snapshot without cyclic hook dependency
  useEffect(() => {
    const next = social.myReactionCounts;
    setMyReactionCountsMirror((prev) => {
      if (
        prev.heart === next.heart &&
        prev.fire === next.fire &&
        prev.star === next.star &&
        prev.envy === next.envy
      ) {
        return prev;
      }
      return { ...next };
    });
  }, [social.myReactionCounts]);

  // Notify player on game entry if offline guestbook notes or reactions are waiting
  useEffect(() => {
    if (!entered || entryExtrasNotifiedRef.current) return;
    const total = social.unreadGuestbookCount + social.unreadReactionsCount;
    if (total <= 0) return;
    entryExtrasNotifiedRef.current = true;
    soundEngine.playChatPlink();
    const parts: string[] = [];
    if (social.unreadGuestbookCount > 0) {
      parts.push(`${social.unreadGuestbookCount} recado${social.unreadGuestbookCount > 1 ? 's' : ''}`);
    }
    if (social.unreadReactionsCount > 0) {
      parts.push(`${social.unreadReactionsCount} reacción${social.unreadReactionsCount > 1 ? 'es' : ''}`);
    }
    showToast(`En tu vitrina tienes ${parts.join(' y ')} sin leer.`);
  }, [entered, social.unreadGuestbookCount, social.unreadReactionsCount, showToast]);

  // Track active open conversation so unread counters and "plink" sounds behave accurately
  useEffect(() => {
    social.setActiveChatFriendId(chatOpen ? activeChatFriendId : null);
  }, [chatOpen, activeChatFriendId, social.setActiveChatFriendId]);

  const handleOpenChatWithFriend = useCallback((friend?: FriendRecord) => {
    setViewingFriendId(null);
    setSaveLoadOpen(false);
    setChatBubbleHidden(false);
    setChatOpen(true);
    if (friend) {
      setActiveChatFriendId(friend.playerId);
    }
  }, []);

  const handleOpenGiftChatWithFriend = useCallback((friend: FriendRecord) => {
    setViewingFriendId(null);
    setSaveLoadOpen(false);
    setChatBubbleHidden(false);
    setChatOpen(true);
    setActiveChatFriendId(friend.playerId);
    setOpenGiftMenuNonce((n) => n + 1);
  }, []);

  const handleOpenFriendsMenuFromChat = useCallback(() => {
    setChatOpen(false);
    setProfileInitialTab('friends');
    setProfileTabSwitchNonce((n) => n + 1);
    setSaveLoadOpen(true);
  }, []);

  const handleOpenCommunityMenuFromChat = useCallback(() => {
    setChatOpen(false);
    setProfileInitialTab('community');
    setProfileTabSwitchNonce((n) => n + 1);
    setSaveLoadOpen(true);
  }, []);

  const existingFriendIds = useMemo(
    () => new Set(social.friends.map((f) => f.playerId)),
    [social.friends]
  );

  const viewingFriend = useMemo(
    () =>
      viewingFriendId
        ? social.friends.find((f) => f.playerId === viewingFriendId) ??
          (exploredFriendRecord?.playerId === viewingFriendId ? exploredFriendRecord : null)
        : null,
    [viewingFriendId, social.friends, exploredFriendRecord]
  );

  const handleExploreRandom = useCallback(async () => {
    const exclude = [currentProfile.playerId, ...social.friends.map((f) => f.playerId)];
    const found = await social.exploreRandomProfile(exclude);
    if (!found) {
      showToast('No se encontraron vitrinas públicas activas ahora mismo.');
      return;
    }
    soundEngine.playCardSnap();
    setExploredFriendRecord(found);
    setSaveLoadOpen(false);
    setViewingFriendId(found.playerId);
    commitState((prev) => {
      const p = ensurePlayerProfile(prev.profile, loadTradeDisplayName());
      return {
        ...prev,
        profile: { ...p, exploreCount: (p.exploreCount ?? 0) + 1 },
      };
    });
  }, [currentProfile.playerId, social, showToast, commitState]);

  const handlePurchaseTheme = useCallback(
    (themeId: string) => {
      const def = PROFILE_THEME_MAP[themeId];
      if (!def || def.cost <= 0) return;
      commitState((prev) => {
        const p = ensurePlayerProfile(prev.profile, loadTradeDisplayName());
        const owned = p.unlockedThemeIds ?? ['folio-tactical'];
        if (owned.includes(themeId) || prev.coins < def.cost) return prev;
        const completedSeriesIds = getCompletedBookSeriesIds(BOOK_SERIES, prev.cards, prev.albumSlots);
        if (!canPurchaseThemeByBookSeries(def, completedSeriesIds)) {
          showToast(`Completa la serie en el Libro para poder comprar «${def.name}».`);
          return prev;
        }
        soundEngine.playAlbumPlace();
        showToast(`Tema «${def.name}» desbloqueado y equipado.`);
        return {
          ...prev,
          coins: prev.coins - def.cost,
          profile: {
            ...p,
            profileThemeId: themeId,
            unlockedThemeIds: [...owned, themeId],
          },
        };
      });
    },
    [commitState, showToast]
  );

  const handlePurchaseFrame = useCallback(
    (frameId: string) => {
      const def = PROFILE_FRAME_MAP[frameId];
      if (!def || def.cost <= 0) return;
      commitState((prev) => {
        const p = ensurePlayerProfile(prev.profile, loadTradeDisplayName());
        const owned = p.unlockedFrameIds ?? ['tactical'];
        if (owned.includes(frameId) || prev.coins < def.cost) return prev;
        soundEngine.playAlbumPlace();
        showToast(`Marco «${def.name}» desbloqueado y equipado.`);
        return {
          ...prev,
          coins: prev.coins - def.cost,
          profile: {
            ...p,
            profileFrameId: frameId,
            unlockedFrameIds: [...owned, frameId],
          },
        };
      });
    },
    [commitState, showToast]
  );

  const handlePostGuestbookNoteWithCount = useCallback(
    async (targetCode: string, text: string) => {
      const note = await social.postGuestbookNote(targetCode, text);
      if (note) {
        commitState((prev) => {
          const p = ensurePlayerProfile(prev.profile, loadTradeDisplayName());
          return {
            ...prev,
            profile: { ...p, guestbookNotesSent: (p.guestbookNotesSent ?? 0) + 1 },
          };
        });
      }
      return note;
    },
    [social, commitState]
  );

  const handleToggleReactionWithCount = useCallback(
    async (targetCode: string, rxId: ShowcaseReactionId) => {
      const wasActive = (social.sentReactionsByTarget[targetCode] ?? []).includes(rxId);
      const next = await social.toggleReactionOnProfile(targetCode, rxId);
      if (next !== null && !wasActive) {
        social.recordWeeklyProfileReaction();
        commitState((prev) => {
          const p = ensurePlayerProfile(prev.profile, loadTradeDisplayName());
          return {
            ...prev,
            profile: { ...p, reactionsSent: (p.reactionsSent ?? 0) + 1 },
          };
        });
      }
      return next;
    },
    [social, commitState]
  );

  const handleSendFriendGift = useCallback(
    async (targetCode: string, series: string, motif: FriendGiftMotifId, note: string) => {
      if (!canSendGiftToFriendToday(social.giftStreakByFriend, targetCode)) {
        showToast('Ya le enviaste un sobre diario a este amigo hoy. Vuelve mañana.');
        return false;
      }
      const sent = await social.sendFriendGift(targetCode, series, motif, note);
      if (!sent) {
        showToast('No se pudo enviar el sobre. Comprueba la conexión con la red de amigos.');
        return false;
      }
      commitState((prev) => {
        const p = ensurePlayerProfile(prev.profile, loadTradeDisplayName());
        const next = computeNextGiftStreak(p.friendGiftLastSentDate, p.friendGiftStreak);
        return {
          ...prev,
          profile: {
            ...p,
            friendGiftLastSentDate: next.dateKey,
            friendGiftStreak: next.streak,
            friendGiftsSent: (p.friendGiftsSent ?? 0) + 1,
          },
        };
      });
      showToast('¡Sobre diario de amigo enviado!');
      return true;
    },
    [social, commitState, showToast]
  );

  const handleOpenFriendGift = useCallback(
    (gift: FriendGiftPayload) => {
      if (social.openedGiftIds.includes(gift.id)) return;
      const cards = rollFriendPackCards(gift.series);
      social.markFriendGiftOpened(gift, cards);
      commitState((prev) => {
        const p = ensurePlayerProfile(prev.profile, loadTradeDisplayName());
        return {
          ...prev,
          cards: [...prev.cards, ...cards],
          profile: {
            ...p,
            friendGiftsOpened: (p.friendGiftsOpened ?? 0) + 1,
          },
        };
      });
      const bestHit = cards.find((c) => isHitWorthyPull(c.cardId, c.finishId));
      if (bestHit) {
        const def = CARD_MAP[bestHit.cardId];
        const fin = FINISH_MAP[bestHit.finishId];
        if (def) {
          void social.publishHit(
            'pull',
            `Sacó ${def.title} (${fin?.name ?? bestHit.finishId}) de un sobre de ${gift.fromName}`,
            bestHit.cardId,
            bestHit.finishId
          );
        }
      }
      setRevealedFriendGift({ gift, cards });
    },
    [social, commitState]
  );

  const handleClaimFriendshipMission = useCallback(
    (def: FriendshipMissionDef, claimKey: string) => {
      if (social.claimedMissionKeys.includes(claimKey)) return;
      social.markMissionClaimed(claimKey);
      commitState((prev) => {
        const p = ensurePlayerProfile(prev.profile, loadTradeDisplayName());
        const nextThemes = def.reward.themeId
          ? Array.from(new Set([...(p.unlockedThemeIds ?? ['folio-tactical']), def.reward.themeId]))
          : p.unlockedThemeIds;
        const nextFrames = def.reward.frameId
          ? Array.from(new Set([...(p.unlockedFrameIds ?? ['tactical']), def.reward.frameId]))
          : p.unlockedFrameIds;
        const nextTitles = def.reward.titleId
          ? Array.from(new Set([...(p.unlockedTitleIds ?? []), def.reward.titleId]))
          : p.unlockedTitleIds;
        const nextSeals: Partial<Record<FriendshipSealId, number>> = {
          ...(p.friendshipSeals ?? {}),
        };
        if (def.reward.sealRewards) {
          for (const [sealId, qty] of Object.entries(def.reward.sealRewards)) {
            const amount = Math.max(0, Math.floor(qty ?? 0));
            if (amount > 0) {
              const key = sealId as FriendshipSealId;
              nextSeals[key] = (nextSeals[key] ?? 0) + amount;
            }
          }
        }
        return {
          ...prev,
          coins: prev.coins + (def.reward.coins ?? 0),
          profile: {
            ...p,
            unlockedThemeIds: nextThemes,
            unlockedFrameIds: nextFrames,
            unlockedTitleIds: nextTitles,
            friendshipSeals: nextSeals,
          },
        };
      });
      showToast(`¡Misión reclamada! ${def.reward.label}`);
    },
    [social, commitState, showToast]
  );

  const handleStampCardWithSeal = useCallback(
    (instanceId: string, sealId: FriendshipSealId): boolean => {
      const seal = FRIENDSHIP_SEAL_MAP[sealId];
      if (!seal) return false;
      const source = state.cards.find((c) => c.instanceId === instanceId);
      const sourceDef = source ? CARD_MAP[source.cardId] : undefined;
      if (!source || !sourceDef || sourceDef.isPrivateGift || source.finishId === seal.finishId) {
        return false;
      }
      const available = Math.max(0, Math.floor(currentProfile.friendshipSeals?.[sealId] ?? 0));
      if (available <= 0) return false;

      const def = sourceDef;
      const nextFinish = FINISH_MAP[seal.finishId];
      let committed = false;
      commitState((prev) => {
        const p = ensurePlayerProfile(prev.profile, loadTradeDisplayName());
        const currentQty = Math.max(0, Math.floor(p.friendshipSeals?.[sealId] ?? 0));
        const idx = prev.cards.findIndex((c) => c.instanceId === instanceId);
        if (currentQty <= 0 || idx < 0) return prev;
        const target = prev.cards[idx];
        const targetDef = CARD_MAP[target.cardId];
        if (!targetDef || targetDef.isPrivateGift || target.finishId === seal.finishId) return prev;
        const nextCards = [...prev.cards];
        nextCards[idx] = {
          ...target,
          finishId: seal.finishId,
        };
        const nextSeals: Partial<Record<FriendshipSealId, number>> = {
          ...(p.friendshipSeals ?? {}),
          [sealId]: Math.max(0, currentQty - 1),
        };
        committed = true;
        return {
          ...prev,
          cards: nextCards,
          profile: {
            ...p,
            friendshipSeals: nextSeals,
          },
          socialSnapshot: {
            ...(prev.socialSnapshot ?? {}),
            sealsStampedCount: (prev.socialSnapshot?.sealsStampedCount ?? 0) + 1,
          },
        };
      });

      if (!committed) return false;
      if (def) {
        showToast(`¡${def.title} ahora tiene acabado ${nextFinish.name}!`);
        void social.publishHit(
          'pull',
          `Selló a ${def.title} con ${seal.name} (${nextFinish.name})`,
          def.id,
          seal.finishId
        );
      }
      return true;
    },
    [state.cards, currentProfile.friendshipSeals, commitState, showToast, social]
  );

  const handleOpenStampingFromCommunity = useCallback(() => {
    setSaveLoadOpen(false);
    setFusionModeJump((prev) => ({ mode: 'stamping', nonce: prev.nonce + 1 }));
    setActiveNav('fusion');
  }, []);

  const communityBadgeCount = useMemo(() => {
    let myCoopCards = 0;
    for (const b of Object.values(social.coopBoards)) {
      myCoopCards += b.members[currentProfile.playerId]?.cards.length ?? 0;
    }
    const ctx = {
      weekly: social.weeklyMissionCounters,
      friendsCount: social.friends.length,
      coopCardsContributed: myCoopCards,
      giftStreak: currentProfile.friendGiftStreak ?? 0,
      guestbookNotesSent: currentProfile.guestbookNotesSent ?? 0,
      claimedIds: social.claimedMissionKeys,
    };
    const claimable = FRIENDSHIP_MISSIONS.filter((m) => {
      const p = getMissionProgress(m, ctx);
      return p.completed && !p.claimed;
    }).length;
    return social.pendingFriendGifts.length + social.coopInvites.length + claimable;
  }, [
    social.coopBoards,
    social.weeklyMissionCounters,
    social.friends.length,
    social.claimedMissionKeys,
    social.pendingFriendGifts.length,
    social.coopInvites.length,
    currentProfile.playerId,
    currentProfile.friendGiftStreak,
    currentProfile.guestbookNotesSent,
  ]);

  // Continuous & retroactive monotonic sync of persisted Social Hub + Menu Fun stats into CollectorState
  useEffect(() => {
    const myId = currentProfile.playerId;
    let maxStreak = currentProfile.friendGiftStreak ?? 0;
    for (const entry of Object.values(social.giftStreakByFriend)) {
      if (entry && entry.streak > maxStreak) {
        maxStreak = entry.streak;
      }
    }

    let coopCards = 0;
    for (const board of Object.values(social.coopBoards)) {
      coopCards += board.members[myId]?.cards.length ?? 0;
    }

    let profileRxSentCount = 0;
    for (const arr of Object.values(social.sentReactionsByTarget)) {
      profileRxSentCount += Array.isArray(arr) ? arr.length : 0;
    }
    let hitRxSentCount = 0;
    for (const byPlayer of Object.values(social.hitReactionsByHit)) {
      const mine = byPlayer?.[myId];
      if (Array.isArray(mine)) {
        hitRxSentCount += mine.length;
      }
    }

    const desiredSocial: Required<SocialAchievementSnapshot> = {
      friendsCount: Math.max(state.socialSnapshot?.friendsCount ?? 0, social.friends.length),
      friendGiftsSent: Math.max(
        state.socialSnapshot?.friendGiftsSent ?? 0,
        currentProfile.friendGiftsSent ?? 0,
        Object.keys(social.giftStreakByFriend).length
      ),
      friendGiftsOpened: Math.max(
        state.socialSnapshot?.friendGiftsOpened ?? 0,
        currentProfile.friendGiftsOpened ?? 0,
        social.openedGiftIds.length
      ),
      maxGiftStreak: Math.max(state.socialSnapshot?.maxGiftStreak ?? 0, maxStreak),
      guestbookNotesSent: Math.max(
        state.socialSnapshot?.guestbookNotesSent ?? 0,
        currentProfile.guestbookNotesSent ?? 0,
        Object.keys(social.sentGuestbookWeekByTarget).length
      ),
      reactionsSentTotal: Math.max(
        state.socialSnapshot?.reactionsSentTotal ?? 0,
        currentProfile.reactionsSent ?? 0,
        profileRxSentCount + hitRxSentCount
      ),
      exploreCount: Math.max(
        state.socialSnapshot?.exploreCount ?? 0,
        currentProfile.exploreCount ?? 0
      ),
      coopCardsCount: Math.max(state.socialSnapshot?.coopCardsCount ?? 0, coopCards),
      missionsClaimedCount: Math.max(
        state.socialSnapshot?.missionsClaimedCount ?? 0,
        social.claimedMissionKeys.length
      ),
      sealsStampedCount: Math.max(
        state.socialSnapshot?.sealsStampedCount ?? 0,
        state.cards.filter(
          (c) =>
            c.finishId === 'lazo-carmesi' ||
            c.finishId === 'petalo-sakura' ||
            c.finishId === 'constelacion-duo'
        ).length
      ),
    };

    const curS = state.socialSnapshot ?? {};
    const socialChanged =
      (curS.friendsCount ?? 0) < desiredSocial.friendsCount ||
      (curS.friendGiftsSent ?? 0) < desiredSocial.friendGiftsSent ||
      (curS.friendGiftsOpened ?? 0) < desiredSocial.friendGiftsOpened ||
      (curS.maxGiftStreak ?? 0) < desiredSocial.maxGiftStreak ||
      (curS.guestbookNotesSent ?? 0) < desiredSocial.guestbookNotesSent ||
      (curS.reactionsSentTotal ?? 0) < desiredSocial.reactionsSentTotal ||
      (curS.exploreCount ?? 0) < desiredSocial.exploreCount ||
      (curS.coopCardsCount ?? 0) < desiredSocial.coopCardsCount ||
      (curS.missionsClaimedCount ?? 0) < desiredSocial.missionsClaimedCount ||
      (curS.sealsStampedCount ?? 0) < desiredSocial.sealsStampedCount;

    const curFun = state.menuFunStats ?? {};
    const nextHelpOpened = Math.max(curFun.helpOpenedCount ?? 0, seenHelpSections.length);
    const nextTabs = entered
      ? Array.from(new Set([...(curFun.navTabsVisited ?? []), activeNav]))
      : curFun.navTabsVisited ?? [];
    const nextBroke = Boolean(curFun.everBrokeAfterPacks) || (state.packsOpened >= 5 && state.coins < 50);
    const nextMultiPack = Boolean(curFun.multiPackUsed) || state.packsOpened >= 120;

    const funChanged =
      nextHelpOpened > (curFun.helpOpenedCount ?? 0) ||
      nextTabs.length > (curFun.navTabsVisited ?? []).length ||
      nextBroke !== Boolean(curFun.everBrokeAfterPacks) ||
      nextMultiPack !== Boolean(curFun.multiPackUsed);

    if (!socialChanged && !funChanged) {
      if (entered && evaluateNewAchievements(state).length > 0) {
        commitState((prev) => prev);
      }
      return;
    }

    commitState((prev) => {
      const pCur = prev.socialSnapshot ?? {};
      const fCur = prev.menuFunStats ?? {};
      return {
        ...prev,
        socialSnapshot: {
          friendsCount: Math.max(pCur.friendsCount ?? 0, desiredSocial.friendsCount),
          friendGiftsSent: Math.max(pCur.friendGiftsSent ?? 0, desiredSocial.friendGiftsSent),
          friendGiftsOpened: Math.max(pCur.friendGiftsOpened ?? 0, desiredSocial.friendGiftsOpened),
          maxGiftStreak: Math.max(pCur.maxGiftStreak ?? 0, desiredSocial.maxGiftStreak),
          guestbookNotesSent: Math.max(pCur.guestbookNotesSent ?? 0, desiredSocial.guestbookNotesSent),
          reactionsSentTotal: Math.max(pCur.reactionsSentTotal ?? 0, desiredSocial.reactionsSentTotal),
          exploreCount: Math.max(pCur.exploreCount ?? 0, desiredSocial.exploreCount),
          coopCardsCount: Math.max(pCur.coopCardsCount ?? 0, desiredSocial.coopCardsCount),
          missionsClaimedCount: Math.max(pCur.missionsClaimedCount ?? 0, desiredSocial.missionsClaimedCount),
          sealsStampedCount: Math.max(pCur.sealsStampedCount ?? 0, desiredSocial.sealsStampedCount),
        },
        menuFunStats: {
          ...fCur,
          helpOpenedCount: Math.max(fCur.helpOpenedCount ?? 0, nextHelpOpened),
          navTabsVisited: Array.from(new Set([...(fCur.navTabsVisited ?? []), ...nextTabs])),
          everBrokeAfterPacks: Boolean(fCur.everBrokeAfterPacks) || nextBroke,
          multiPackUsed: Boolean(fCur.multiPackUsed) || nextMultiPack,
        },
      };
    });
  }, [
    entered,
    activeNav,
    seenHelpSections.length,
    currentProfile.playerId,
    currentProfile.friendGiftsSent,
    currentProfile.friendGiftsOpened,
    currentProfile.friendGiftStreak,
    currentProfile.guestbookNotesSent,
    currentProfile.reactionsSent,
    currentProfile.exploreCount,
    social.friends.length,
    social.giftStreakByFriend,
    social.openedGiftIds.length,
    social.sentGuestbookWeekByTarget,
    social.sentReactionsByTarget,
    social.hitReactionsByHit,
    social.coopBoards,
    social.claimedMissionKeys.length,
    state,
    commitState,
  ]);

  const rapidNavWindowRef = useRef<RapidNavVisitEntry[]>([]);
  const rapidNavBestRef = useRef(state.menuFunStats?.rapidNavBestCount ?? 0);
  const lastRapidNavEpochRef = useRef(resetEpoch);
  useEffect(() => {
    rapidNavBestRef.current = state.menuFunStats?.rapidNavBestCount ?? 0;
  }, [state.menuFunStats?.rapidNavBestCount]);

  useEffect(() => {
    if (lastRapidNavEpochRef.current !== resetEpoch) {
      lastRapidNavEpochRef.current = resetEpoch;
      rapidNavWindowRef.current = [];
    }
    if (!entered) {
      rapidNavWindowRef.current = [];
      return;
    }
    const { nextHistory, distinctCount } = recordRapidNavVisit(
      rapidNavWindowRef.current,
      activeNav,
      Date.now()
    );
    rapidNavWindowRef.current = nextHistory;
    if (distinctCount <= rapidNavBestRef.current || rapidNavBestRef.current >= 6) return;
    commitState((prev) => {
      const fCur = prev.menuFunStats ?? {};
      const nextBest = Math.min(6, Math.max(fCur.rapidNavBestCount ?? 0, distinctCount));
      if (nextBest <= (fCur.rapidNavBestCount ?? 0)) return prev;
      return {
        ...prev,
        menuFunStats: {
          ...fCur,
          rapidNavBestCount: nextBest,
        },
      };
    });
  }, [entered, activeNav, resetEpoch, commitState]);

  const handleOpenFriendProfile = useCallback(
    (friend: FriendRecord) => {
      setViewingFriendId(friend.playerId);
      social.refreshFriendProfile(friend.playerId);
    },
    [social]
  );

  const handleLaunchInviteTradeWithFriend = useCallback((friend: FriendRecord) => {
    setViewingFriendId(null);
    setSaveLoadOpen(false);
    setActiveNav('trade');
    tradeActionNonceRef.current += 1;
    setPendingTradeInviteTarget({ friend, nonce: tradeActionNonceRef.current });
  }, []);

  const handleInviteFriendToExistingRoom = useCallback(
    (friend: FriendRecord, roomCode: string) => {
      const sent = social.sendTradeInvite(friend.playerId, roomCode);
      if (!sent) {
        showToast('No hay conexión con la red de amigos para enviar la invitación.');
      }
    },
    [social, showToast]
  );

  const handleAcceptIncomingTradeInvite = useCallback(
    (invite: TradeInvitePayload) => {
      social.respondTradeInvite(invite, true);
      setViewingFriendId(null);
      setSaveLoadOpen(false);
      setActiveNav('trade');
      tradeActionNonceRef.current += 1;
      setPendingTradeJoinCode({ code: invite.roomCode, nonce: tradeActionNonceRef.current });
    },
    [social]
  );

  const handleDeclineIncomingTradeInvite = useCallback(
    (invite: TradeInvitePayload) => {
      social.respondTradeInvite(invite, false);
    },
    [social]
  );

  const handleAddFriendBackFromNotice = useCallback(
    (playerId: string, noticeId: string) => {
      social.addFriend(playerId);
      social.dismissFriendNotice(noticeId);
    },
    [social]
  );

  // Ensure every player receives and persists a unique Player ID automatically on first entry
  useEffect(() => {
    if (!state.profile || !state.profile.playerId) {
      const initialized = ensurePlayerProfile(state.profile, loadTradeDisplayName());
      commitState((prev) => ({
        ...prev,
        profile: prev.profile?.playerId ? prev.profile : initialized,
      }));
    }
  }, [state.profile, commitState]);

  const handleUpdateProfile = useCallback(
    (nextProfile: PlayerProfileState) => {
      if (nextProfile.username) {
        saveTradeDisplayName(nextProfile.username);
      }
      commitState((prev) => ({
        ...prev,
        profile: nextProfile,
      }));
    },
    [commitState]
  );

  const handleToggleFavorite = useCallback(
    (instanceId: string) => {
      let added = false;
      commitState((prev) => {
        const current = prev.favoriteCardInstanceIds ?? [];
        const exists = current.includes(instanceId);
        added = !exists;
        return {
          ...prev,
          favoriteCardInstanceIds: exists
            ? current.filter((id) => id !== instanceId)
            : [instanceId, ...current],
        };
      });
      showToast(added ? 'Añadida a tus cartas favoritas' : 'Quitada de tus cartas favoritas');
    },
    [commitState, showToast]
  );

  const ownedPokemonCardCount = useMemo(() => getOwnedPokemonCardCount(state.cards), [state.cards]);
  const arenaUnlocked = useMemo(() => isPokemonArenaUnlocked(state.cards), [state.cards]);
  const isBalatroRevealed = useMemo(() => isBalatroContentUnlocked(state), [state]);
  const balatroPacksOpened = useMemo(() => getBalatroPacksOpenedCount(state), [state]);
  const daglatroUnlocked = useMemo(() => isDaglatroUnlocked(state), [state]);
  const unlockedBalatroJokerIds = useMemo(() => getUnlockedBalatroJokerIds(state), [state]);
  const unlockedUmamusumeCardIds = useMemo(() => getUnlockedUmamusumeCardIds(state), [state]);
  const unlockedWarframeCardIds = useMemo(() => getUnlockedWarframeCardIds(state), [state]);
  const unlockedHonkaiCardIds = useMemo(() => getUnlockedHonkaiCardIds(state), [state]);
  const unlockedFateUbwCardIds = useMemo(() => getUnlockedFateUbwCardIds(state), [state]);
  const isArenaTutorialFullscreen =
    entered &&
    !isPackOpening &&
    activeNav === 'pokemon-arena' &&
    arenaUnlocked &&
    (!state.arenaTutorialCompleted || replayingArenaTutorial);
  const isDaglatroMusicPromptPending =
    entered &&
    !isPackOpening &&
    activeNav === 'daglatro' &&
    daglatroUnlocked &&
    !state.daglatroMusicPromptSeen;
  const isDaglatroTutorialFullscreen =
    entered &&
    !isPackOpening &&
    activeNav === 'daglatro' &&
    daglatroUnlocked &&
    Boolean(state.daglatroMusicPromptSeen) &&
    (!state.daglatroTutorialCompleted || replayingDaglatroTutorial);
  const isTutorialFullscreen = isArenaTutorialFullscreen || isDaglatroTutorialFullscreen;
  const isDaglatroMusicSectionActive =
    entered && !isPackOpening && activeNav === 'daglatro' && daglatroUnlocked;
  const musicPromptTriggeredRef = useRef(false);

  const isPlayerFree = isPlayerFreeForUnlock({
    entered,
    isPackOpening,
    isJimboOpen,
    hasInspectingCard: Boolean(inspectingCard),
    wildcardOpen,
    creditsOpen,
    versionOpen,
    saveLoadOpen: saveLoadOpen || Boolean(viewingFriendId),
    hasActiveHelpSection: activeHelpSection !== null || goldenAnnouncementOpen,
    isTutorialFullscreen,
    isDaglatroMusicPromptPending,
  });
  const pendingFeatureUnlocks = useMemo(
    () => getPendingFeatureUnlocks(state),
    [state]
  );
  const activeFeatureUnlock = isPlayerFree ? pendingFeatureUnlocks[0] ?? null : null;
  const handleAcceptFeatureUnlock = useCallback(
    (featureId: string) => {
      setUnlockDistortionActive(false);
      commitState((prev) => markFeatureUnlockSeen(prev, featureId));
    },
    [commitState]
  );

  useEffect(() => {
    daglatroMusic.setMasterMuted(muted);
  }, [muted]);

  useEffect(() => {
    return soundEngine.subscribeAudioMixer((prefs) => {
      setMixerPrefs(prefs);
      daglatroMusic.setMasterMusicVolume(prefs.musicVolume);
    });
  }, []);

  useEffect(() => {
    daglatroMusic.setInDaglatro(isDaglatroMusicSectionActive);
  }, [isDaglatroMusicSectionActive]);

  useEffect(() => {
    return daglatroMusic.subscribe((snap) => {
      if (snap.enabled && state.daglatroMusicPromptSeen && !state.daglatroMusicEnabled) {
        commitState((prev) =>
          prev.daglatroMusicEnabled ? prev : { ...prev, daglatroMusicEnabled: true }
        );
      }
    });
  }, [state.daglatroMusicPromptSeen, state.daglatroMusicEnabled, commitState]);

  useEffect(() => {
    if (!isDaglatroMusicPromptPending) {
      if (musicPromptTriggeredRef.current && !state.daglatroMusicPromptSeen) {
        musicPromptTriggeredRef.current = false;
        closeJimbo();
      }
      return;
    }
    if (isJimboOpen || musicPromptTriggeredRef.current) return;
    musicPromptTriggeredRef.current = true;
    summonJimbo(DAGLATRO_MUSIC_PROMPT_SCRIPT, {
      onChoice: (choiceId) => {
        const enableMusic = choiceId === 'yes';
        if (enableMusic) {
          daglatroMusic.enableAndPlay();
        } else {
          daglatroMusic.setEnabled(false);
        }
        commitState((prev) => ({
          ...prev,
          daglatroMusicPromptSeen: true,
          daglatroMusicEnabled: enableMusic,
        }));
      },
      onDismiss: () => {
        daglatroMusic.setEnabled(false);
        commitState((prev) => ({
          ...prev,
          daglatroMusicPromptSeen: true,
          daglatroMusicEnabled: false,
        }));
      },
    });
  }, [
    isDaglatroMusicPromptPending,
    isJimboOpen,
    state.daglatroMusicPromptSeen,
    summonJimbo,
    closeJimbo,
    commitState,
  ]);
  const unclaimedAchievementIds = useMemo(() => getUnclaimedAchievements(state), [state]);
  const ownedCardIds = useMemo(() => new Set(state.cards.map((c) => c.cardId)), [state.cards]);
  const ownedFinishIds = useMemo(() => new Set(state.cards.map((c) => c.finishId)), [state.cards]);
  const ownedInstanceIds = useMemo(() => new Set(state.cards.map((c) => c.instanceId)), [state.cards]);
  const deployedCardIds = useMemo(
    () => new Set(expeditionState.activeExpedition?.cardInstanceIds ?? []),
    [expeditionState.activeExpedition]
  );
  const lockedInstanceIds = useMemo(() => {
    const pinned = getPinnedInstanceIds(state);
    deployedCardIds.forEach((id) => pinned.add(id));
    return pinned;
  }, [state, deployedCardIds]);

  const marketLockedKeySet = useMemo(
    () => new Set(state.marketLockedKeys ?? []),
    [state.marketLockedKeys]
  );

  const sellableDuplicateIds = useMemo(
    () => getSellableDuplicateInstanceIds(state.cards, lockedInstanceIds, marketLockedKeySet),
    [state.cards, lockedInstanceIds, marketLockedKeySet]
  );
  const readyFusionIds = useMemo(
    () => getReadyFusionEligibleInstanceIds(state.cards, lockedInstanceIds),
    [state.cards, lockedInstanceIds]
  );

  const hasMarketAlert = useMemo(
    () => activeNav !== 'market' && hasUnseenAlertIds(sellableDuplicateIds, seenAlerts.marketIds),
    [activeNav, sellableDuplicateIds, seenAlerts.marketIds]
  );
  const hasFusionAlert = useMemo(
    () => activeNav !== 'fusion' && hasUnseenAlertIds(readyFusionIds, seenAlerts.fusionIds),
    [activeNav, readyFusionIds, seenAlerts.fusionIds]
  );

  useEffect(() => {
    setSeenAlerts((prev) => {
      const nextMarketIds =
        activeNav === 'market'
          ? acknowledgeAlertIds(prev.marketIds, sellableDuplicateIds, ownedInstanceIds)
          : pruneSeenAlertIds(prev.marketIds, ownedInstanceIds);
      const nextFusionIds =
        activeNav === 'fusion'
          ? acknowledgeAlertIds(prev.fusionIds, readyFusionIds, ownedInstanceIds)
          : pruneSeenAlertIds(prev.fusionIds, ownedInstanceIds);

      if (
        nextMarketIds.length === prev.marketIds.length &&
        nextFusionIds.length === prev.fusionIds.length &&
        nextMarketIds.every((id, idx) => id === prev.marketIds[idx]) &&
        nextFusionIds.every((id, idx) => id === prev.fusionIds[idx])
      ) {
        return prev;
      }
      const next: SeenAlertsState = { marketIds: nextMarketIds, fusionIds: nextFusionIds };
      saveSeenAlerts(next);
      return next;
    });
  }, [activeNav, sellableDuplicateIds, readyFusionIds, ownedInstanceIds]);

  useEffect(() => {
    if (activeNav === 'daglatro' && !daglatroUnlocked) {
      setActiveNav('packs');
    }
  }, [activeNav, daglatroUnlocked]);

  const handleSelectNav = useCallback(
    (nav: NavSection) => {
      if (nav === 'pokemon-arena' && !arenaUnlocked) {
        soundEngine.playUiSwitch('toggle');
        showToast(
          `Arena PKM bloqueada: necesitas al menos ${ARENA_UNLOCK_POKEMON_CARD_COUNT} cartas Pokémon (${ownedPokemonCardCount}/${ARENA_UNLOCK_POKEMON_CARD_COUNT}). Abre Sobres Pokémon.`
        );
        return;
      }
      if (nav === 'daglatro' && !daglatroUnlocked) {
        soundEngine.playUiSwitch('toggle');
        showToast(
          !isBalatroRevealed
            ? 'Modo ??? bloqueado: descubre primero el contenido secreto abriendo sobres.'
            : `Modo ??? bloqueado: abre al menos ${DAGLATRO_UNLOCK_BALATRO_PACK_COUNT} Sobre de Balatro en Sobres (${balatroPacksOpened}/${DAGLATRO_UNLOCK_BALATRO_PACK_COUNT}).`
        );
        return;
      }
      if (nav === 'market' || nav === 'fusion') {
        setSeenAlerts((prev) => {
          const next: SeenAlertsState = {
            marketIds:
              nav === 'market'
                ? acknowledgeAlertIds(prev.marketIds, sellableDuplicateIds, ownedInstanceIds)
                : prev.marketIds,
            fusionIds:
              nav === 'fusion'
                ? acknowledgeAlertIds(prev.fusionIds, readyFusionIds, ownedInstanceIds)
                : prev.fusionIds,
          };
          saveSeenAlerts(next);
          return next;
        });
      }
      setActiveNav(nav);
    },
    [
      arenaUnlocked,
      ownedPokemonCardCount,
      daglatroUnlocked,
      isBalatroRevealed,
      balatroPacksOpened,
      showToast,
      sellableDuplicateIds,
      readyFusionIds,
      ownedInstanceIds,
    ]
  );

  const displayedCoins = Math.max(0, state.coins - pendingHiddenRefund);
  const [coinSpendPop, setCoinSpendPop] = useState<{ key: number; amount: number } | null>(null);
  const prevDisplayedCoinsRef = useRef<number>(displayedCoins);
  const coinSpendSeqRef = useRef(0);
  const coinSpendTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (coinSpendTimerRef.current !== null) {
        window.clearTimeout(coinSpendTimerRef.current);
        coinSpendTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const prev = prevDisplayedCoinsRef.current;
    prevDisplayedCoinsRef.current = displayedCoins;
    if (displayedCoins < prev) {
      const delta = displayedCoins - prev;
      const seq = ++coinSpendSeqRef.current;
      soundEngine.playDaglatroMoneySpend();
      setCoinSpendPop({ key: seq, amount: delta });
      if (coinSpendTimerRef.current !== null) {
        window.clearTimeout(coinSpendTimerRef.current);
      }
      coinSpendTimerRef.current = window.setTimeout(() => {
        coinSpendTimerRef.current = null;
        setCoinSpendPop((cur) => (cur?.key === seq ? null : cur));
      }, 1150);
    }
  }, [displayedCoins]);

  const finalizePendingToken = useCallback(() => {
    if (pendingHiddenRefund <= 0) return;
    setPendingHiddenRefund(0);
    commitState((prev) => recordPirateTokenFound(prev));
    const ext = extendActiveGoldenEventIfPossible();
    if (ext?.extended) {
      showToast(
        `¡Fiebre del Oro extendida +30 s por otro TOKEN (${ext.nextExtensionsUsed}/${GOLDEN_EVENT_MAX_EXTENSIONS})!`
      );
    }
  }, [pendingHiddenRefund, commitState, extendActiveGoldenEventIfPossible, showToast]);

  useEffect(() => {
    if (activeNav !== 'packs' && pendingHiddenRefund > 0) {
      finalizePendingToken();
    }
  }, [activeNav, pendingHiddenRefund, finalizePendingToken]);

  // Preload lazy section and modal chunks quickly after entry so tab/button clicks never stall.
  useEffect(() => {
    if (!entered) return;
    const loaders = [
      loadCollectionHub,
      loadAlbumAndShowcase,
      loadDuplicateMarket,
      loadFusionForge,
      loadExpeditionCenter,
      loadPokemonArenaCenter,
      loadDaglatroCenter,
      loadTradeCenter,
      loadCardInspectorModal,
      loadSectionHelpModal,
      loadChristmasEventModal,
    ];
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      for (const load of loaders) {
        void load().catch(() => {});
      }
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [entered]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    commitState((prev) => ({
      ...prev,
      menuFunStats: {
        ...(prev.menuFunStats ?? {}),
        muteToggleCount: (prev.menuFunStats?.muteToggleCount ?? 0) + 1,
      },
    }));
  };

  const handleToggleChristmasMusic = () => {
    soundEngine.playUiSwitch('toggle');
    const next = !christmasMusicEnabled;
    if (next && muted) {
      setMuted(false);
      soundEngine.setMuted(false);
    }
    setChristmasMusicEnabled(next);
    soundEngine.setChristmasMusicEnabled(next);
  };

  const handleSetChristmasRadioActive = useCallback((nextActive: boolean) => {
    setChristmasMusicEnabled(nextActive);
    soundEngine.setChristmasMusicEnabled(nextActive);
  }, []);

  const handleUnmuteMasterIfNeeded = useCallback(() => {
    if (muted) {
      setMuted(false);
      soundEngine.setMuted(false);
    }
  }, [muted]);

  const handleMusicVolumeChange = useCallback((nextVolume: number) => {
    soundEngine.setMusicVolume(nextVolume);
  }, []);

  const handleSfxVolumeChange = useCallback((nextVolume: number) => {
    soundEngine.setSfxVolume(nextVolume);
  }, []);

  const handleToggleTheme = () => {
    soundEngine.playUiSwitch('toggle');
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
    commitState((prev) => ({
      ...prev,
      menuFunStats: {
        ...(prev.menuFunStats ?? {}),
        themeToggleCount: (prev.menuFunStats?.themeToggleCount ?? 0) + 1,
      },
    }));
  };

  const handleLogoBoop = useCallback(() => {
    soundEngine.playUiSwitch('tab');
    commitState((prev) => ({
      ...prev,
      menuFunStats: {
        ...(prev.menuFunStats ?? {}),
        logoBoopCount: (prev.menuFunStats?.logoBoopCount ?? 0) + 1,
      },
    }));
  }, [commitState]);

  const handleVersionOlderRead = useCallback(() => {
    commitState((prev) => {
      if (prev.menuFunStats?.versionHistoryRead) return prev;
      return {
        ...prev,
        menuFunStats: {
          ...(prev.menuFunStats ?? {}),
          versionHistoryRead: true,
        },
      };
    });
  }, [commitState]);

  const handleVersionBackdropInspected = useCallback(() => {
    commitState((prev) => {
      if (prev.menuFunStats?.versionBackdropViewed) return prev;
      return {
        ...prev,
        menuFunStats: {
          ...(prev.menuFunStats ?? {}),
          versionBackdropViewed: true,
        },
      };
    });
  }, [commitState]);

  const handleOpenCredits = useCallback(() => {
    soundEngine.playUiSwitch('tab');
    setCreditsOpen(true);
    commitState((prev) => ({
      ...prev,
      menuFunStats: {
        ...(prev.menuFunStats ?? {}),
        creditsReadCount: (prev.menuFunStats?.creditsReadCount ?? 0) + 1,
      },
    }));
  }, [commitState]);

  const handleTogglePerformanceMode = () => {
    soundEngine.playUiSwitch('toggle');
    if (!hwAccelStatus.accelerated) {
      showToast('Modo rendimiento activo automáticamente sin aceleración por hardware');
      return;
    }
    const next = !manualPerfMode;
    setManualPerformanceModeEnabled(next);
    showToast(
      next
        ? 'Modo rendimiento activado (sin texturas HD y gráficos optimizados)'
        : 'Modo rendimiento desactivado'
    );
  };

  const handlePackOpened = (
    pack: PackSpec,
    rolledCards: OwnedCardInstance[],
    tokenDrop: PackTokenDrop | null,
    costPaid = pack.cost,
    packCount = 1,
    totalRefundOverride?: number
  ) => {
    const safeCount = Math.max(1, Math.floor(packCount));
    const refundTotal =
      typeof totalRefundOverride === 'number'
        ? totalRefundOverride
        : tokenDrop
        ? tokenDrop.refundCoins
        : 0;
    setIsPackOpening(safeCount === 1);
    setPendingHiddenRefund(safeCount === 1 ? refundTotal : 0);
    const netCoinDelta = -costPaid + refundTotal;
    const pulledBalatroIds = rolledCards
      .map((c) => c.cardId)
      .filter((id) => CARD_MAP[id]?.series === 'Balatro');
    commitState((prev) => ({
      ...prev,
      coins: Math.max(0, prev.coins + netCoinDelta),
      packsOpened: prev.packsOpened + safeCount,
      packsOpenedByType: incrementPacksOpenedByType(prev.packsOpenedByType, pack.id, safeCount),
      cards: [...prev.cards, ...rolledCards],
      unlockedBalatroJokerIds:
        pulledBalatroIds.length > 0
          ? Array.from(new Set([...(prev.unlockedBalatroJokerIds ?? []), ...pulledBalatroIds])).sort()
          : prev.unlockedBalatroJokerIds,
      menuFunStats:
        safeCount > 1 && !prev.menuFunStats?.multiPackUsed
          ? { ...(prev.menuFunStats ?? {}), multiPackUsed: true }
          : prev.menuFunStats,
    }));
    const bestHit = rolledCards
      .filter((c) => isHitWorthyPull(c.cardId, c.finishId))
      .sort((a, b) => (FINISH_MAP[b.finishId]?.order ?? 0) - (FINISH_MAP[a.finishId]?.order ?? 0))[0];
    if (bestHit) {
      const def = CARD_MAP[bestHit.cardId];
      const fin = FINISH_MAP[bestHit.finishId];
      if (def) {
        void socialPublishHitRef.current?.(
          'pull',
          `Ha sacado ${def.title} (${fin?.name ?? bestHit.finishId})`,
          bestHit.cardId,
          bestHit.finishId
        );
      }
    }
  };

  const handleJimboEncountered = useCallback(() => {
    commitState((prev) => ({
      ...prev,
      balatroUnlocked: true,
    }));
    if (!isJimboOpen) {
      const ensureUnlocked = () => {
        commitState((prev) =>
          prev.balatroUnlocked ? prev : { ...prev, balatroUnlocked: true }
        );
      };
      summonJimbo(BALATRO_PACK_EVENT_SCRIPT, {
        onComplete: ensureUnlocked,
        onDismiss: ensureUnlocked,
      });
    }
  }, [isJimboOpen, summonJimbo, commitState]);

  const handleTriggerBalatroIntro = useCallback(() => {
    if (state.jimboBalatroIntroSeen || isJimboOpen) return;
    commitState((prev) => ({
      ...prev,
      jimboBalatroIntroSeen: true,
    }));
    summonJimbo(BALATRO_INTRO_SCRIPT, {
      onComplete: () => {
        commitState((prev) =>
          prev.jimboBalatroIntroSeen ? prev : { ...prev, jimboBalatroIntroSeen: true }
        );
      },
      onDismiss: () => {
        commitState((prev) =>
          prev.jimboBalatroIntroSeen ? prev : { ...prev, jimboBalatroIntroSeen: true }
        );
      },
    });
  }, [state.jimboBalatroIntroSeen, isJimboOpen, commitState, summonJimbo]);

  const handleTokenRevealed = useCallback(
    (token: PackTokenDrop) => {
      soundEngine.playRarityChime('Mítica');
      setPendingHiddenRefund(0);
      if (token.tokenKind === 'christmas') {
        setPendingSantaTrigger(true);
        showToast(
          `Christmas Shop Access [ T O K E N ]: +${token.refundCoins} monedas devueltas · ¡Regalo de Papá Noel listo!`
        );
        return;
      }
      commitState((prev) => recordPirateTokenFound(prev));
      const ext = extendActiveGoldenEventIfPossible();
      if (ext?.extended) {
        showToast(
          `Pirate Token: +${token.refundCoins} M. · ¡Fiebre del Oro +30 s (${ext.nextExtensionsUsed}/${GOLDEN_EVENT_MAX_EXTENSIONS})!`
        );
      } else if (ext?.capReached) {
        showToast(
          `Pirate Token: +${token.refundCoins} M. · Límite de extensiones (${GOLDEN_EVENT_MAX_EXTENSIONS}/${GOLDEN_EVENT_MAX_EXTENSIONS})`
        );
      } else {
        showToast(`Pirate Shop Access [ T O K E N ]: +${token.refundCoins} monedas devueltas`);
      }
    },
    [commitState, extendActiveGoldenEventIfPossible, showToast]
  );

  const handleWildcardFinishTested = useCallback(
    (fid: FinishId) => {
      commitState((prev) => {
        const tested = prev.wildcardFinishesTested ?? [];
        if (prev.inspectedWildcard && tested.includes(fid)) return prev;
        return {
          ...prev,
          inspectedWildcard: true,
          wildcardFinishesTested: tested.includes(fid) ? tested : [...tested, fid],
        };
      });
    },
    [commitState]
  );

  const handleDeepInspect = useCallback(() => {
    commitState((prev) => {
      if (prev.deepInspectUsed) return prev;
      return {
        ...prev,
        deepInspectUsed: true,
      };
    });
  }, [commitState]);

  const handleLightFlickerMaster = useCallback(() => {
    commitState((prev) => {
      if (prev.inspectorLightFlickered) return prev;
      return {
        ...prev,
        inspectorLightFlickered: true,
      };
    });
  }, [commitState]);

  const handleForensicMode = useCallback(() => {
    commitState((prev) => {
      if (prev.forensicModeUsed) return prev;
      return {
        ...prev,
        forensicModeUsed: true,
      };
    });
  }, [commitState]);

  const handleFlipFidgetMaster = useCallback(() => {
    commitState((prev) => {
      if (prev.inspectorFlipFidgetUsed) return prev;
      return {
        ...prev,
        inspectorFlipFidgetUsed: true,
      };
    });
  }, [commitState]);

  const handleClaimDaily = () => {
    const status = getDailyRewardStatus(state.lastDailyClaim, state.dailyStreak);
    if (!status.canClaim) return;
    const bonusPackType =
      status.nextStreak % 7 === 0
        ? 'aegis'
        : status.nextStreak % 7 === 6
        ? 'collector'
        : 'standard';
    const bonusCards = status.reward.bonusPack ? rollPack(bonusPackType) : [];

    soundEngine.playRarityChime(bonusCards.length > 0 ? 'Ultra Rara' : 'Especial');
    const today = getLocalDateKey();
    commitState((prev) => ({
      ...prev,
      coins: prev.coins + status.reward.coins,
      dailyStreak: status.nextStreak,
      lastDailyClaim: today,
      packsOpened: prev.packsOpened + (bonusCards.length > 0 ? 1 : 0),
      packsOpenedByType:
        bonusCards.length > 0
          ? incrementPacksOpenedByType(prev.packsOpenedByType, bonusPackType)
          : prev.packsOpenedByType,
      cards: [...prev.cards, ...bonusCards],
    }));
    showToast(`Recompensa diaria reclamada: ${status.reward.label}`);
  };

  const handleSellDuplicates = (instanceIds: string[], totalCoins: number) => {
    const idSet = new Set(instanceIds);
    soundEngine.playCardSnap();
    commitState((prev) => {
      const nextFavs = (prev.favoriteCardInstanceIds ?? []).filter((id) => !idSet.has(id));
      const nextProfile =
        prev.profile && prev.profile.featuredCardInstanceId && idSet.has(prev.profile.featuredCardInstanceId)
          ? { ...prev.profile, featuredCardInstanceId: null }
          : prev.profile;
      return {
        ...prev,
        coins: prev.coins + totalCoins,
        duplicatesSold: prev.duplicatesSold + instanceIds.length,
        cards: prev.cards.filter((c) => !idSet.has(c.instanceId)),
        favoriteCardInstanceIds: nextFavs,
        profile: nextProfile,
      };
    });
    showToast(`Vendidas ${instanceIds.length} cartas por ${totalCoins} monedas`);
  };

  const handleToggleMarketLock = useCallback(
    (groupKey: string) => {
      soundEngine.playUiSwitch('toggle');
      commitState((prev) => ({
        ...prev,
        marketLockedKeys: toggleMarketLockKey(prev.marketLockedKeys ?? [], groupKey),
      }));
    },
    [commitState]
  );

  const handleClaimAchievement = useCallback(
    (achievementId: string) => {
      const def = ACHIEVEMENTS.find((a) => a.id === achievementId);
      if (!def) return;
      let didClaim = false;
      commitState((prev) => {
        if (prev.claimedAchievements.includes(achievementId)) return prev;
        didClaim = true;
        return {
          ...prev,
          coins: prev.coins + def.rewardCoins,
          claimedAchievements: [...prev.claimedAchievements, achievementId],
        };
      });
      if (didClaim) {
        soundEngine.playRarityChime('Rara');
        showToast(`Logro reclamado: +${def.rewardCoins} monedas`);
      }
    },
    [commitState, showToast]
  );

  const handleFuseCards = (consumedIds: string[], forgedCard: OwnedCardInstance) => {
    const consumedSet = new Set(consumedIds);
    const isProdigiousFusion =
      consumedIds.length >= 25 || Boolean(CARD_MAP[forgedCard.cardId]?.isProdigious);
    commitState((prev) => ({
      ...prev,
      fusionsCompleted: (prev.fusionsCompleted ?? 0) + 1,
      prodigiousFusionsCompleted:
        (prev.prodigiousFusionsCompleted ?? 0) + (isProdigiousFusion ? 1 : 0),
      cards: [...prev.cards.filter((c) => !consumedSet.has(c.instanceId)), forgedCard],
    }));
    const def = CARD_MAP[forgedCard.cardId];
    const finishName = FINISH_MAP[forgedCard.finishId]?.name ?? forgedCard.finishId;
    showToast(`Fusión completada: ${def?.title ?? forgedCard.cardId} (${finishName})`);
  };

  const handleFuseAllCards = (consumedIds: string[], forgedCards: OwnedCardInstance[]) => {
    if (consumedIds.length === 0 || forgedCards.length === 0) return;
    const consumedSet = new Set(consumedIds);
    commitState((prev) => ({
      ...prev,
      fusionsCompleted: (prev.fusionsCompleted ?? 0) + forgedCards.length,
      cards: [...prev.cards.filter((c) => !consumedSet.has(c.instanceId)), ...forgedCards],
    }));
    showToast(
      `Fusión Total completada: ${forgedCards.length} carta(s) óptima(s) forjada(s) (${consumedIds.length} consumidas)`
    );
  };

  const handleClaimMilestoneProdigious = (prodigiousCardId: string): OwnedCardInstance | null => {
    const def = CARD_MAP[prodigiousCardId];
    if (!def || !def.isProdigious || typeof def.prodigiousAchievementTarget !== 'number') {
      return null;
    }
    const existing = state.cards.find((c) => c.cardId === prodigiousCardId);
    if (existing) return existing;

    const minted = createCardInstance(prodigiousCardId, 'lenticular');
    commitState((prev) => {
      const alreadyGranted = new Set(prev.grantedMilestoneCards ?? []);
      if (prev.cards.some((c) => c.cardId === prodigiousCardId)) {
        return prev;
      }
      return {
        ...prev,
        cards: [...prev.cards, minted],
        grantedMilestoneCards: alreadyGranted.has(prodigiousCardId)
          ? prev.grantedMilestoneCards
          : [...(prev.grantedMilestoneCards ?? []), prodigiousCardId],
      };
    });
    soundEngine.playRarityChime('Mítica');
    showToast(`¡Edición Prodigiosa obtenida: ${def.title}!`);
    return minted;
  };

  const handleDeployExpedition = (
    mission: ExpeditionMissionDef,
    cardInstanceIds: string[],
    rewardCoins: number
  ) => {
    const now = Date.now();
    soundEngine.unlock();
    soundEngine.warmupExpeditionAudio();
    soundEngine.playExpeditionDeploy();
    setIsExpeditionReady(false);
    setDocumentAppIcon(false);
    notifiedExpeditionKeyRef.current = null;
    setExpeditionState((prev) => ({
      ...prev,
      activeExpedition: {
        missionId: mission.id,
        cardInstanceIds,
        startedAt: now,
        endsAt: now + mission.durationSec * 1000,
        rewardCoins,
      },
    }));
    showToast(`Escuadrón desplegado en ${mission.title}`);
  };

  const handleClaimExpedition = () => {
    const active = expeditionState.activeExpedition;
    if (!active) return;
    const missionDef = EXPEDITION_MISSION_MAP[active.missionId];
    const rewardCardId = missionDef?.rewardCardId;
    const alreadyOwnsReward = Boolean(
      rewardCardId && state.cards.some((c) => c.cardId === rewardCardId)
    );
    const shouldAwardCard = Boolean(rewardCardId && !alreadyOwnsReward);
    const mintedReward =
      shouldAwardCard && rewardCardId ? createCardInstance(rewardCardId, 'lenticular') : null;
    const reward = active.rewardCoins;
    const nextCompletedCount = Math.max(
      (state.expeditionsCompleted ?? 0) + 1,
      expeditionState.completedCount + 1
    );
    const nextOwnedIds = new Set(state.cards.map((c) => c.cardId));
    if (mintedReward) {
      nextOwnedIds.add(mintedReward.cardId);
    }

    if (mintedReward) {
      soundEngine.playRarityChime('Mítica');
    }
    soundEngine.playExpeditionClaim();
    setIsExpeditionReady(false);
    setDocumentAppIcon(false);
    notifiedExpeditionKeyRef.current = null;
    commitState((prev) => {
      const canAppend =
        mintedReward && !prev.cards.some((c) => c.cardId === mintedReward.cardId);
      return {
        ...prev,
        coins: prev.coins + reward,
        expeditionsCompleted: Math.max((prev.expeditionsCompleted ?? 0) + 1, nextCompletedCount),
        cards: canAppend ? [...prev.cards, mintedReward] : prev.cards,
      };
    });
    setExpeditionState((prev) => {
      const nextBoard = generateMissionBoard(prev.missionIds, Date.now(), Math.random, {
        completedCount: Math.max(prev.completedCount + 1, nextCompletedCount),
        ownedCardIds: nextOwnedIds,
      });
      return {
        missionIds: nextBoard.missionIds,
        expiresAt: nextBoard.expiresAt,
        activeExpedition: null,
        completedCount: prev.completedCount + 1,
      };
    });
    if (mintedReward) {
      const rewardDef = CARD_MAP[mintedReward.cardId];
      showToast(
        `Hallazgo de archivo: ${rewardDef?.title ?? 'Edición Prodigiosa'} (Lenticular 3D) y +${reward} monedas`
      );
      setInspectingCard(mintedReward);
    } else {
      showToast(`Expedición completada: +${reward} monedas recibidas`);
    }
  };

  const handleRotateMissions = () => {
    if (expeditionState.activeExpedition) return;
    const nextBoard = generateMissionBoard(expeditionState.missionIds, Date.now(), Math.random, {
      completedCount: Math.max(expeditionState.completedCount, state.expeditionsCompleted ?? 0),
      ownedCardIds: new Set(state.cards.map((c) => c.cardId)),
    });
    setExpeditionState((prev) => ({
      ...prev,
      missionIds: nextBoard.missionIds,
      expiresAt: nextBoard.expiresAt,
    }));
    showToast('Radar actualizado: nuevas rutas de expedición');
  };

  const handleCompleteTradeSwap = useCallback(
    (givenCards: OwnedCardInstance[], receivedCards: OwnedCardInstance[]) => {
      const removedIds = givenCards.map((c) => c.instanceId);
      const removedSet = new Set(removedIds);

      const existingAfterRemoval = new Set(
        state.cards.filter((c) => !removedSet.has(c.instanceId)).map((c) => c.instanceId)
      );
      const normalizedReceived = receivedCards.map((card, idx) => {
        let nextId = card.instanceId;
        if (!nextId || existingAfterRemoval.has(nextId)) {
          nextId = `tr_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
        }
        existingAfterRemoval.add(nextId);
        return { ...card, instanceId: nextId };
      });

      commitState((prev) => {
        const nextFavs = (prev.favoriteCardInstanceIds ?? []).filter((id) => !removedSet.has(id));
        const nextProfile =
          prev.profile && prev.profile.featuredCardInstanceId && removedSet.has(prev.profile.featuredCardInstanceId)
            ? { ...prev.profile, featuredCardInstanceId: null }
            : prev.profile;
        return {
          ...prev,
          tradesCompleted: prev.tradesCompleted + 1,
          cards: [
            ...prev.cards.filter((c) => !removedSet.has(c.instanceId)),
            ...normalizedReceived,
          ],
          favoriteCardInstanceIds: nextFavs,
          profile: nextProfile,
        };
      });
      social.recordWeeklyTrade();

      showToast(
        `Intercambio 1 a 1 completado: +${normalizedReceived.length} carta(s) recibidas`
      );
    },
    [commitState, showToast, state.cards, social]
  );

  const handleRecordSoloArenaResult = useCallback(
    (params: {
      won: boolean;
      coinsEarned: number;
      cupId?: string;
      towerFloorCleared?: number;
    }) => {
      if (!params.won) return;
      commitState((prev) => {
        const prevCups = prev.arenaClaimedCups ?? [];
        const nextCups =
          params.cupId && !prevCups.includes(params.cupId)
            ? [...prevCups, params.cupId]
            : prevCups;
        const nextTowerRecord =
          typeof params.towerFloorCleared === 'number'
            ? Math.max(prev.arenaTowerRecord ?? 0, params.towerFloorCleared)
            : (prev.arenaTowerRecord ?? 0);
        return {
          ...prev,
          coins: prev.coins + params.coinsEarned,
          arenaWins: (prev.arenaWins ?? 0) + 1,
          arenaTowerRecord: nextTowerRecord,
          arenaClaimedCups: nextCups,
        };
      });
      if (params.coinsEarned > 0) {
        showToast(`Victoria en Arena PKM: +${params.coinsEarned} monedas`);
      }
    },
    [commitState, showToast]
  );

  const handleRecordPvpArenaReward = useCallback(
    (coinsEarned: number, won: boolean) => {
      commitState((prev) => ({
        ...prev,
        coins: prev.coins + coinsEarned,
        arenaWins: won ? (prev.arenaWins ?? 0) + 1 : (prev.arenaWins ?? 0),
      }));
      showToast(
        won
          ? `¡Victoria 1v1 en Arena PKM! +${coinsEarned} monedas`
          : `Duelo 1v1 completado: +${coinsEarned} monedas`
      );
    },
    [commitState, showToast]
  );

  const handleSyncDaglatroRunTransition = useCallback(
    (
      prevRun: DaglatroRunState | null,
      nextRun: DaglatroRunState,
      extras?: { wheelNope?: boolean }
    ) => {
      commitState((prev) => {
        const nextStats = computeDaglatroStatsFromTransition(
          prev.daglatroStats,
          prevRun,
          nextRun,
          extras
        );
        if (nextStats === prev.daglatroStats) return prev;
        return {
          ...prev,
          daglatroStats: nextStats,
        };
      });
    },
    [commitState]
  );

  const openWildcardInspector = useCallback((finishId: FinishId = 'lenticular') => {
    setWildcardFinish(finishId);
    setInspectingCard(null);
    setWildcardOpen(true);
  }, []);

  const handleInspectCardFromHub = useCallback((card: OwnedCardInstance) => {
    setWildcardOpen(false);
    setInspectingCard(card);
  }, []);

  const handleOpenCollectionHelp = useCallback(
    () => openSectionHelp('collection'),
    [openSectionHelp]
  );

  const wildcardInstance = useMemo<OwnedCardInstance | null>(
    () =>
      wildcardOpen
        ? {
            instanceId: 'wildcard',
            cardId: WILDCARD_CARD.id,
            finishId: wildcardFinish,
            serial: FINISH_MAP[wildcardFinish].order,
            pulledAt: new Date().toISOString(),
          }
        : null,
    [wildcardOpen, wildcardFinish]
  );

  const cardInspectorModal =
    wildcardOpen || inspectingCard ? (
      <Suspense
        fallback={
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs">
            <span
              aria-hidden="true"
              className="w-6 h-6 border-2 border-[#FFE600] border-t-transparent rounded-full animate-spin"
            />
          </div>
        }
      >
        <CardInspectorModal
          instance={wildcardInstance ?? inspectingCard}
          isWildcardMode={wildcardOpen}
          ownedCardIds={ownedCardIds}
          ownedFinishIds={ownedFinishIds}
          isFavorite={Boolean(inspectingCard && favoriteInstanceIdSet.has(inspectingCard.instanceId))}
          onToggleFavorite={handleToggleFavorite}
          onChangeWildcardFinish={(fid) => setWildcardFinish(fid)}
          onWildcardFinishTested={handleWildcardFinishTested}
          onDeepInspect={handleDeepInspect}
          onLightFlickerMaster={handleLightFlickerMaster}
          onForensicMode={handleForensicMode}
          onFlipFidgetMaster={handleFlipFidgetMaster}
          onClose={() => {
            setInspectingCard(null);
            setWildcardOpen(false);
          }}
        />
      </Suspense>
    ) : null;

  // TITLE STAGE (Architectural Blueprint Canvas + Diagonal Accent Wedge)
  if (!entered) {
    return (
      <ErrorBoundary>
        <main
          className={`relative min-h-[100dvh] flex flex-col justify-between overflow-hidden safe-area-pb ${
            isChristmasDayNow
              ? 'bg-[#03130F] text-[#F8FAFC]'
              : `tactical-blueprint-bg text-[#111316] dark:text-[#F1F5F9] ${
                  christmasSeasonActive ? 'christmas-season' : ''
                }`
          }`}
        >
          {isChristmasDayNow ? (
            <ChristmasDayTitleBackdrop />
          ) : (
            <>
              {christmasSeasonActive && <ChristmasAmbientFrostLayer />}
              {christmasSeasonActive && <ChristmasWindowCorners />}
            </>
          )}
          {/* Signature Diagonal Wedge on Desktop Right (Transforms to Royal Crimson Velvet & Gold Candy-Stripe on Dec 25) */}
          <div
            aria-hidden="true"
            className={`hidden lg:block absolute inset-y-0 right-0 w-[42%] chamfer-wedge-right pointer-events-none ${
              isChristmasDayNow ? '' : 'bg-[#FFE600]'
            }`}
            style={
              isChristmasDayNow
                ? {
                    background:
                      'linear-gradient(155deg, #9F1239 0%, #BE123C 36%, #7F0A1D 76%, #450A14 100%)',
                    boxShadow: 'inset 8px 0 32px rgba(254,240,138,0.22)',
                  }
                : undefined
            }
          >
            <div className={`absolute inset-0 tactical-hatch ${isChristmasDayNow ? 'opacity-20' : 'opacity-45'}`} />
            {isChristmasDayNow && (
              <>
                {/* Gleaming red-white-gold candy-cane bevel seam along the diagonal wedge edge */}
                <div
                  className="absolute top-0 left-0 bottom-0 w-2 opacity-95"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(135deg, #FDE047 0px, #FDE047 10px, #F8FAFC 10px, #F8FAFC 20px, #059669 20px, #059669 30px, #DC2626 30px, #DC2626 40px)',
                  }}
                />
                {/* Soft golden glow along wedge interior */}
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(circle at 60% 25%, rgba(253,224,71,0.22) 0%, transparent 52%), radial-gradient(circle at 30% 80%, rgba(16,185,129,0.2) 0%, transparent 48%)',
                  }}
                />
                <ChristmasWedgeOrnament />
              </>
            )}
            {!isChristmasDayNow && christmasSeasonActive && (
              <>
                <div className="xmas-title-wedge-seam absolute top-0 left-0 bottom-0 w-1.5 opacity-80" />
                <ChristmasWedgeOrnament />
              </>
            )}
            <span
              className={`absolute right-8 bottom-8 font-display leading-none font-bold tracking-tighter select-none [writing-mode:vertical-rl] ${
                isChristmasDayNow
                  ? 'text-[68px] text-[#FEF08A]/18'
                  : 'text-[84px] text-[#111316]/12'
              }`}
            >
              {isChristmasDayNow ? '25 DIC · NAVIDAD' : 'FOLIO ARCHIVO'}
            </span>
          </div>

          {/* Crisp Top Tactical Registration Strip */}
          <div
            className={`relative z-20 w-full border-b safe-area-pt ${
              isChristmasDayNow
                ? 'border-[#FDE047]/30 bg-[#041712]/80 backdrop-blur-md'
                : 'border-[#CBD2D9] dark:border-[#2D3542] bg-white/85 dark:bg-[#141820]/90'
            }`}
          >
            {isChristmasDayNow ? (
              <div
                aria-hidden="true"
                className="h-[3px] w-full"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(-45deg, #DC2626 0px, #DC2626 14px, #F8FAFC 14px, #F8FAFC 24px, #059669 24px, #059669 38px, #FDE047 38px, #FDE047 48px)',
                }}
              />
            ) : (
              christmasSeasonActive && (
                <div aria-hidden="true" className="xmas-title-bar-accent h-[2px] w-full" />
              )
            )}
            <div className="max-w-6xl mx-auto px-6 sm:px-10 h-11 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 shrink-0" aria-hidden="true">
                <span className={`w-2.5 h-2.5 border ${isChristmasDayNow ? 'border-[#FEF08A] bg-[#DC2626] shadow-[0_0_8px_rgba(220,38,38,0.65)]' : christmasSeasonActive ? 'border-[#111316] bg-[#BE123C]' : 'border-[#111316] bg-[#FFE600]'}`} />
                <span className={`w-2.5 h-2.5 ${isChristmasDayNow ? 'bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.65)]' : christmasSeasonActive ? 'bg-[#059669]' : 'bg-[#111316] dark:bg-[#F1F5F9]'}`} />
                <span className={`w-6 h-[2px] ${isChristmasDayNow ? 'bg-[#FDE047]/65' : 'bg-[#111316]/35 dark:bg-white/35'}`} />
              </div>
              <div className={`flex-1 h-2 tactical-hatch ${isChristmasDayNow ? 'opacity-25' : ''}`} aria-hidden="true" />
              <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                {isChristmasDayNow ? (
                  <XmasRadioHoverButton
                    active={christmasMusicEnabled}
                    onActiveChange={handleSetChristmasRadioActive}
                    muted={muted}
                    mixerPrefs={mixerPrefs}
                    onMusicVolumeChange={handleMusicVolumeChange}
                    onUnmuteMasterIfNeeded={handleUnmuteMasterIfNeeded}
                    placementVariant="title"
                    testId="title-xmas-radio-btn"
                  />
                ) : (
                  <AudioHoverTrigger
                    variant="christmas"
                    muted={muted}
                    mixerPrefs={mixerPrefs}
                    onMusicVolumeChange={handleMusicVolumeChange}
                    onSfxVolumeChange={handleSfxVolumeChange}
                    onUnmuteMasterIfNeeded={handleUnmuteMasterIfNeeded}
                  >
                    <button
                      type="button"
                      onClick={handleToggleChristmasMusic}
                      data-testid="title-christmas-music-btn"
                      aria-pressed={christmasMusicEnabled}
                      title="Reproducir o pausar música navideña con caída de nieve"
                      className={`inline-flex items-center gap-1.5 text-[11px] font-mono-num px-2 py-1 border transition-colors cursor-pointer ${
                        christmasMusicEnabled
                          ? 'border-[#10B981] bg-[#064E3B] text-[#FDE68A] font-semibold'
                          : 'border-[#CBD2D9] dark:border-[#343D4B] bg-white dark:bg-[#1A1F29] text-[#111316] dark:text-[#F1F5F9] hover:border-[#10B981] dark:hover:border-[#6EE7B7]'
                      }`}
                    >
                      <Snowflake
                        className={`w-3.5 h-3.5 shrink-0 ${christmasMusicEnabled ? 'text-[#7DD3FC] animate-spin' : ''}`}
                        style={christmasMusicEnabled ? { animationDuration: '8s' } : undefined}
                        aria-hidden="true"
                      />
                      <span className="hidden sm:inline">Música Navidad</span>
                      <span className="sm:hidden">Navidad</span>
                      <span className="opacity-75">{christmasMusicEnabled ? 'ON' : 'OFF'}</span>
                    </button>
                  </AudioHoverTrigger>
                )}
                <button
                  type="button"
                  onClick={handleTogglePerformanceMode}
                  data-testid="title-perf-mode-btn"
                  aria-pressed={effectivePerfMode}
                  title={
                    !hwAccelStatus.accelerated
                      ? 'Modo rendimiento activo automáticamente (sin aceleración por hardware)'
                      : effectivePerfMode
                        ? 'Desactivar modo rendimiento (habilitar texturas HD y efectos completos)'
                        : 'Activar modo rendimiento (desactivar texturas HD y reducir carga gráfica)'
                  }
                  className={`inline-flex items-center gap-1.5 text-[11px] font-mono-num px-2 py-1 border transition-colors cursor-pointer ${
                    effectivePerfMode
                      ? 'border-[#111316] bg-[#FFE600] text-[#111316] font-semibold'
                      : isChristmasDayNow
                      ? 'border-[#FDE047]/35 bg-[#07261E]/85 text-[#FEF9C3] hover:border-[#FEF08A]'
                      : 'border-[#CBD2D9] dark:border-[#343D4B] bg-white dark:bg-[#1A1F29] text-[#111316] dark:text-[#F1F5F9] hover:border-[#111316] dark:hover:border-[#FFE600]'
                  }`}
                >
                  <Gauge className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">Modo rendimiento</span>
                  <span className="sm:hidden">Rendimiento</span>
                  <span className="opacity-75">
                    {!hwAccelStatus.accelerated ? 'AUTO' : effectivePerfMode ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleTheme}
                  data-testid="theme-toggle-btn"
                  aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                  className={`inline-flex items-center gap-1.5 text-[11px] font-mono-num px-2 py-1 border cursor-pointer ${
                    isChristmasDayNow
                      ? 'border-[#FDE047]/35 bg-[#07261E]/85 text-[#FEF9C3] hover:border-[#FEF08A]'
                      : 'border-[#CBD2D9] dark:border-[#343D4B] bg-white dark:bg-[#1A1F29] text-[#111316] dark:text-[#F1F5F9] hover:border-[#111316] dark:hover:border-[#FFE600]'
                  }`}
                >
                  {theme === 'dark' ? (
                    <Sun className="w-3.5 h-3.5 text-[#FFE600]" aria-hidden="true" />
                  ) : (
                    <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{theme === 'dark' ? 'Claro' : 'Oscuro'}</span>
                </button>
                <span className={`hidden sm:block w-24 h-3 tactical-ruler ${isChristmasDayNow ? 'opacity-35 invert' : ''}`} aria-hidden="true" />
                <DiamondPips filled={5} total={5} tone={isChristmasDayNow ? 'light' : 'dark'} />
              </div>
            </div>
            {isChristmasDayNow ? (
              <div className="absolute -bottom-[25px] inset-x-0 z-20 pointer-events-none">
                <ChristmasDayFairyLights />
              </div>
            ) : (
              christmasSeasonActive && (
                <div className="absolute -bottom-[17px] inset-x-0 z-20 pointer-events-none">
                  <ChristmasGarlandStrip />
                </div>
              )
            )}
          </div>

          {/* Hardware Acceleration Warning Banner on Title Screen */}
          {!hwAccelStatus.accelerated && !hwNoticeDismissed && (
            <div className="relative z-20 w-full max-w-6xl mx-auto px-6 sm:px-10 pt-4">
              <HardwareAccelerationNotice
                reason={hwAccelStatus.reason}
                onDismiss={() => setHwNoticeDismissed(true)}
                className="shadow-sm"
              />
            </div>
          )}

          {/* Hero Split Content */}
          <div className="relative z-10 flex-1 flex items-center justify-center px-6 py-10 md:px-12">
            <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
              <div className="lg:col-span-6 space-y-6">
                {/* Inline SVG Architectural Emblem */}
                <div
                  className="animate-tactical-enter flex items-end gap-2.5 flex-wrap"
                  style={{ '--stagger-i': 0 } as React.CSSProperties}
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => handleLogoBoop()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleLogoBoop();
                      }
                    }}
                    title="Folio"
                    className="relative inline-flex shrink-0 cursor-pointer select-none active:scale-95 transition-transform"
                  >
                    {christmasSeasonActive && (
                      <ChristmasLogoSantaCap className="absolute -top-[13px] -left-[6px] w-[30px] h-[23px] z-10 drop-shadow-[0_2px_2px_rgba(0,0,0,0.22)] -rotate-12" />
                    )}
                    <svg viewBox="0 0 108 44" className="w-[100px] h-10 shrink-0" aria-label="Folio">
                      <rect
                        x="2"
                        y="5"
                        width="22"
                        height="32"
                        fill={isChristmasDayNow ? '#DC2626' : '#FFE600'}
                        stroke={isChristmasDayNow ? '#FEF08A' : '#111316'}
                        strokeWidth="2"
                      />
                      <rect
                        x="9"
                        y="10"
                        width="22"
                        height="32"
                        fill={isChristmasDayNow ? '#059669' : '#FFFFFF'}
                        stroke={isChristmasDayNow ? '#FEF08A' : '#111316'}
                        strokeWidth="2"
                      />
                    <text
                      x="44"
                      y="30"
                      className={isChristmasDayNow ? 'fill-[#FEF9C3]' : 'fill-[#111316] dark:fill-[#F8FAFC]'}
                      fontFamily="Archivo, sans-serif"
                      fontWeight="700"
                      fontSize="26"
                      letterSpacing="-0.03em"
                    >
                      Folio
                    </text>
                  </svg>
                  </div>
                  <span
                    className={`text-xs font-medium leading-none pb-[7px] select-none ${
                      isChristmasDayNow
                        ? 'text-[#FDE68A]/85'
                        : 'text-[#64748B]/70 dark:text-[#94A3B8]/65'
                    }`}
                  >
                    {isChristmasDayNow ? 'hecho por DAG · Edición 25 de Diciembre' : 'hecho por DAG'}
                  </span>
                </div>

                {isChristmasDayNow && (
                  <p
                    className="animate-tactical-enter font-mono-num text-[11px] uppercase tracking-[0.2em] text-[#6EE7B7] font-semibold"
                    style={{ '--stagger-i': 0 } as React.CSSProperties}
                  >
                    ★ Especial de Navidad · Solo por hoy ★
                  </p>
                )}

                <h1
                  className={`animate-tactical-enter font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.06] ${
                    isChristmasDayNow
                      ? 'bg-clip-text text-transparent'
                      : 'text-[#111316] dark:text-[#F8FAFC]'
                  }`}
                  style={
                    {
                      textWrap: 'balance',
                      '--stagger-i': 1,
                      ...(isChristmasDayNow
                        ? {
                            backgroundImage:
                              'linear-gradient(135deg, #FFFFFF 0%, #FEF08A 38%, #FB7185 72%, #6EE7B7 100%)',
                          }
                        : {}),
                    } as React.CSSProperties
                  }
                >
                  {isChristmasDayNow
                    ? '¡Feliz Navidad en Folio!'
                    : 'Coleccionismo táctil en 21 acabados físicos'}
                </h1>

                <p
                  className={`animate-tactical-enter text-base max-w-md leading-relaxed ${
                    isChristmasDayNow
                      ? 'text-[#E2F2EC]'
                      : 'text-[#3F4652] dark:text-[#CBD2D9]'
                  }`}
                  style={{ '--stagger-i': 2 } as React.CSSProperties}
                >
                  {isChristmasDayNow
                    ? 'Hoy el estudio se viste de gala con aurora, luces cálidas y XMAS RADIO en directo. Entra para abrir tu regalo especial de Hatsune Miku y Kasane Teto en acabado Festivo (Especial).'
                    : 'Rasga cada sobre manualmente, desliza carta por carta, examina microsurcos y luz ultravioleta en 360° y realiza intercambios privados por código.'}
                </p>

                <div
                  className="animate-tactical-enter flex flex-wrap items-center gap-3 pt-1"
                  style={{ '--stagger-i': 3 } as React.CSSProperties}
                >
                  {isChristmasDayNow ? (
                    <>
                      <button
                        type="button"
                        data-start="true"
                        onMouseEnter={() => {
                          void loadPackOpeningStage();
                        }}
                        onFocus={() => {
                          void loadPackOpeningStage();
                        }}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          soundEngine.unlock();
                          soundEngine.playChristmasDayGreeting();
                          setEntered(true);
                        }}
                        className="chamfer-btn tactical-sweep inline-flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-[#BE123C] via-[#DC2626] to-[#D97706] text-white font-display text-sm font-extrabold uppercase tracking-wide border-2 border-[#FEF08A] shadow-[0_12px_32px_-8px_rgba(220,38,38,0.7)] hover:brightness-110 transition cursor-pointer"
                      >
                        Entrar al estudio
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.unlock();
                          setEntered(true);
                          setActiveNav('collection');
                          setCollectionTabKey('wildcard');
                        }}
                        className="chamfer-btn inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#06291F]/80 text-[#FEF9C3] font-display text-sm font-bold uppercase tracking-wide border border-[#6EE7B7]/65 hover:border-[#FEF08A] hover:bg-[#0B3D2E]/90 backdrop-blur-sm transition cursor-pointer"
                      >
                        Probar 21 rarezas
                      </button>
                    </>
                  ) : (
                    <>
                      <TacticalButton
                        type="button"
                        variant="primary"
                        data-start="true"
                        onMouseEnter={() => {
                          void loadPackOpeningStage();
                        }}
                        onFocus={() => {
                          void loadPackOpeningStage();
                        }}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          soundEngine.unlock();
                          setEntered(true);
                        }}
                        className="px-6 py-3"
                      >
                        Entrar al estudio
                      </TacticalButton>
                      <TacticalButton
                        type="button"
                        variant="outline"
                        onClick={() => {
                          soundEngine.unlock();
                          setEntered(true);
                          setActiveNav('collection');
                          setCollectionTabKey('wildcard');
                        }}
                        className="px-5 py-3"
                      >
                        Probar 21 rarezas
                      </TacticalButton>
                    </>
                  )}
                </div>

                <div
                  className="animate-tactical-enter pt-2 flex items-center gap-3"
                  style={{ '--stagger-i': 4 } as React.CSSProperties}
                  aria-hidden="true"
                >
                  <span className={`w-2 h-2 border shrink-0 ${isChristmasDayNow ? 'bg-[#EF4444] border-[#FEF08A]' : 'bg-[#FFE600] border-[#111316]'}`} />
                  <span className={`w-8 h-[2px] shrink-0 ${isChristmasDayNow ? 'bg-[#FDE047]/80' : 'bg-[#111316] dark:bg-[#94A3B8]'}`} />
                  <div className={`flex-1 max-w-[160px] h-2 tactical-hatch ${isChristmasDayNow ? 'opacity-25' : ''}`} />
                  <div className={`w-16 h-2.5 tactical-ruler shrink-0 ${isChristmasDayNow ? 'opacity-45' : ''}`} />
                  <DiamondPips filled={isChristmasDayNow ? 5 : 3} total={5} tone={isChristmasDayNow ? 'light' : 'dark'} />
                </div>
              </div>

              {/* Interactive Centerpiece Cards Framed Over Wedge */}
              <div className="lg:col-span-6 relative flex items-center justify-center py-6">
                <div className="relative w-full max-w-[500px]">
                  {isChristmasDayNow && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-6 rounded-2xl blur-2xl opacity-65"
                      style={{
                        background:
                          'radial-gradient(circle at 30% 35%, rgba(254,240,138,0.42) 0%, transparent 55%), radial-gradient(circle at 72% 68%, rgba(16,185,129,0.38) 0%, transparent 55%)',
                      }}
                    />
                  )}
                  {(christmasSeasonActive || isChristmasDayNow) && <ChristmasSnowShelf />}
                  <ChamferPanel
                    variant={isChristmasDayNow ? 'dark' : 'light'}
                    cut="lg"
                    showMarks
                    staggerIndex={2}
                    className="w-full"
                    innerClassName={
                      isChristmasDayNow
                        ? 'p-6 sm:p-8 bg-gradient-to-br from-[#071D17]/95 via-[#0F1724]/95 to-[#280B16]/95 border-2 border-[#FDE047]/65'
                        : 'p-6 sm:p-8 bg-white/95 dark:bg-[#161A22]/95'
                    }
                  >
                  <div
                    className={`pb-3 mb-6 border-b ${
                      isChristmasDayNow
                        ? 'border-[#FDE047]/35'
                        : 'border-[#DCE1E7] dark:border-[#2E3644]'
                    }`}
                  >
                    <TacticalOrnamentStrip
                      tone={isChristmasDayNow ? 'light' : 'dark'}
                      pips={isChristmasDayNow ? 4 : 2}
                      totalPips={4}
                    />
                  </div>
                  <div className="flex items-center justify-center gap-5 sm:gap-7 py-2">
                    {isChristmasDayNow && CARD_MAP[CHRISTMAS_2026_GIFT_CARD_ID] ? (
                      <>
                        <div className="-rotate-3 transition-transform duration-200 hover:rotate-0">
                          <CollectibleCard
                            card={CARD_MAP[CHRISTMAS_2026_GIFT_CARD_ID]}
                            finishId="navidena"
                            serial={25}
                            size="md"
                            enableWebGL={!effectivePerfMode}
                            highResArtwork={!effectivePerfMode}
                            interactiveTilt
                            resolutionScale={1}
                            eager={true}
                            onClick={() => {
                              setWildcardOpen(false);
                              setInspectingCard({
                                instanceId: `title-preview-${CHRISTMAS_2026_GIFT_CARD_ID}`,
                                cardId: CHRISTMAS_2026_GIFT_CARD_ID,
                                finishId: 'navidena',
                                serial: 25,
                                pulledAt: '',
                              });
                            }}
                          />
                        </div>
                        <div className="rotate-3 translate-y-3 transition-transform duration-200 hover:rotate-0">
                          <CollectibleCard
                            card={XENOBLADE_CARDS[1]}
                            finishId="starlight"
                            serial={2}
                            size="md"
                            enableWebGL={false}
                            resolutionScale={1}
                            eager={true}
                            onClick={() => {
                              setWildcardOpen(false);
                              setInspectingCard({
                                instanceId: `title-preview-${XENOBLADE_CARDS[1].id}`,
                                cardId: XENOBLADE_CARDS[1].id,
                                finishId: 'starlight',
                                serial: 2,
                                pulledAt: '',
                              });
                            }}
                          />
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="-rotate-3 transition-transform duration-200 hover:rotate-0">
                          <CollectibleCard
                            card={XENOBLADE_CARDS[0]}
                            finishId="holo"
                            serial={1}
                            size="md"
                            enableWebGL={false}
                            resolutionScale={1}
                            eager={true}
                            onClick={() => {
                              setWildcardOpen(false);
                              setInspectingCard({
                                instanceId: `title-preview-${XENOBLADE_CARDS[0].id}`,
                                cardId: XENOBLADE_CARDS[0].id,
                                finishId: 'holo',
                                serial: 1,
                                pulledAt: '',
                              });
                            }}
                          />
                        </div>
                        <div className="rotate-3 translate-y-3 transition-transform duration-200 hover:rotate-0">
                          <CollectibleCard
                            card={XENOBLADE_CARDS[1]}
                            finishId="starlight"
                            serial={2}
                            size="md"
                            enableWebGL={false}
                            resolutionScale={1}
                            eager={true}
                            onClick={() => {
                              setWildcardOpen(false);
                              setInspectingCard({
                                instanceId: `title-preview-${XENOBLADE_CARDS[1].id}`,
                                cardId: XENOBLADE_CARDS[1].id,
                                finishId: 'starlight',
                                serial: 2,
                                pulledAt: '',
                              });
                            }}
                          />
                        </div>
                      </>
                    )}
                  </div>
                </ChamferPanel>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom-Left Endfield Revision Manifest Stamp */}
          <div className="relative z-20 w-full max-w-6xl mx-auto px-6 sm:px-10 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-1 flex items-end justify-start">
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playUiSwitch('tab');
                if (hasUnseenUpdate) {
                  markCurrentVersionSeen(getCurrentUpdateToken());
                  setHasUnseenUpdate(false);
                }
                setVersionOpen(true);
              }}
              data-testid="title-version-btn"
              title={
                hasUnseenUpdate
                  ? `Nueva actualización disponible (${FOLIO_CURRENT_VERSION})`
                  : `Historial de versiones (${FOLIO_CURRENT_VERSION})`
              }
              className={`endfield-title-rev-btn group chamfer-sm inline-flex items-stretch text-left cursor-pointer border backdrop-blur-md ${
                isChristmasDayNow
                  ? 'bg-[#051B15]/88 text-[#FEF9C3] border-[#FDE047]/45 hover:border-[#FEF08A]'
                  : hasUnseenUpdate
                  ? 'endfield-title-rev-btn--new bg-[#111316]/94 text-[#F8FAFC] border-[#FFE600]/80 hover:border-[#FFE600]'
                  : 'bg-white/82 dark:bg-[#141820]/84 text-[#111316] dark:text-[#F1F5F9] border-[#111316]/20 dark:border-white/15 hover:border-[#111316] dark:hover:border-[#FFE600]'
              }`}
            >
              {/* Crisp Endfield vertical rail */}
              <span
                aria-hidden="true"
                className={`w-[3px] shrink-0 ${
                  hasUnseenUpdate
                    ? 'bg-[#FFE600]'
                    : 'bg-[#111316]/45 dark:bg-[#94A3B8]/55 group-hover:bg-[#FFE600]'
                }`}
              />
              <span className="px-3.5 py-2 flex flex-col justify-center gap-0.5 min-w-[205px] max-w-[280px]">
                <span className="flex items-center justify-between gap-3">
                  <span
                    className={`font-mono-num text-[10px] tracking-[0.14em] uppercase ${
                      hasUnseenUpdate
                        ? 'text-[#FFE600] font-semibold'
                        : 'text-[#64748B] dark:text-[#94A3B8]'
                    }`}
                  >
                    {hasUnseenUpdate ? 'NUEVA REVISIÓN' : 'REGISTRO'}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`font-mono-num text-xs leading-none transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                      hasUnseenUpdate
                        ? 'text-[#FFE600]'
                        : 'text-[#64748B] dark:text-[#94A3B8] group-hover:text-[#111316] dark:group-hover:text-[#FFE600]'
                    }`}
                  >
                    ↗
                  </span>
                </span>
                <span className="flex items-baseline gap-2 min-w-0">
                  <span className="font-mono-num text-xs font-bold tracking-wide shrink-0">
                    {FOLIO_CURRENT_VERSION}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`w-2.5 h-px shrink-0 self-center ${
                      hasUnseenUpdate
                        ? 'bg-[#FFE600]/65'
                        : 'bg-[#94A3B8]/70 dark:bg-white/25'
                    }`}
                  />
                  <span
                    className={`font-display text-[11px] font-medium truncate ${
                      hasUnseenUpdate
                        ? 'text-white/90'
                        : 'text-[#475569] dark:text-[#CBD5E1]'
                    }`}
                  >
                    {FOLIO_CHANGELOG[0].title}
                  </span>
                </span>
              </span>
            </button>
          </div>
          {toastMessage && (
            <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] left-4 sm:left-auto z-40 flex flex-col items-end sm:max-w-sm pointer-events-none [&>*]:pointer-events-auto">
              <div role="status" aria-live="polite" className="animate-tactical-enter">
                <ChamferPanel variant="dark" cut="sm" showMarks innerClassName="px-4 py-2.5 flex items-center gap-2.5">
                  <span className="w-2 h-2 bg-[#FFE600] shrink-0" aria-hidden="true" />
                  <span className="text-xs font-medium text-white">{toastMessage}</span>
                </ChamferPanel>
              </div>
            </div>
          )}
          {cardInspectorModal}
          {versionOpen && (
            <VersionModal
              open={versionOpen}
              onClose={() => setVersionOpen(false)}
              onInspectOlderVersion={handleVersionOlderRead}
              onInspectBackdrop={handleVersionBackdropInspected}
            />
          )}
          {presentationOpen && (
            <Suspense fallback={null}>
              <PresentationDeckModal
                open={presentationOpen}
                onClose={() => setPresentationOpen(false)}
              />
            </Suspense>
          )}
        </main>
      </ErrorBoundary>
    );
  }

  // MAIN WORKSPACE
  return (
    <ErrorBoundary>
      <div
        className={`relative min-h-[100dvh] tactical-blueprint-bg text-[#111316] dark:text-[#F1F5F9] flex flex-col ${
          activeNav === 'daglatro' && !isPackOpening && !isTutorialFullscreen
            ? 'daglatro-active-mode'
            : ''
        } ${
          isSantaEventActive
            ? 'santa-event'
            : isGoldenEventActive
              ? 'golden-event'
              : christmasSeasonActive
                ? 'christmas-season'
                : ''
        }`}
        style={
          unlockDistortionActive
            ? { filter: `url(#${FEATURE_UNLOCK_WAVE_FILTER_ID})` }
            : undefined
        }
      >
        {isSantaEventActive && <SantaEventBackdrop />}
        {!isSantaEventActive && isGoldenEventActive && <GoldenEventBackdrop />}
        {christmasSeasonActive &&
          !isGoldenEventActive &&
          !isPackOpening &&
          !isTutorialFullscreen &&
          activeNav !== 'daglatro' && (
            <>
              <ChristmasAmbientFrostLayer />
              <ChristmasWindowCorners />
            </>
          )}
        {/* Strict 3-Zone Top Bar (hidden while opening a purchased pack or during Profesor DAG full tutorial) */}
        {!isPackOpening && !isTutorialFullscreen && (
        <header className="relative z-20 daglatro-app-header border-b border-[#CBD2D9] dark:border-[#2D3542] bg-white dark:bg-[#141820] safe-area-pt">
          <div className="daglatro-app-header-row max-w-7xl mx-auto px-3 sm:px-8 h-12 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
            {/* Zone 1: Single Wordmark */}
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                setActiveNav('packs');
                handleLogoBoop();
              }}
              className="inline-flex items-center gap-2 font-display text-xl font-bold tracking-tight text-[#111316] dark:text-[#F8FAFC] whitespace-nowrap shrink-0 active:scale-95 transition-transform"
            >
              <span className="relative inline-flex items-center justify-center w-7 h-7 shrink-0">
                {christmasSeasonActive && (
                  <ChristmasLogoSantaCap className="absolute -top-[10px] -left-[8px] w-[24px] h-[19px] z-10 -rotate-[18deg] drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]" />
                )}
                <img
                  src={BASE_APP_ICON_URL}
                  alt=""
                  aria-hidden="true"
                  className="w-7 h-7 object-contain bg-white border border-[#CBD2D9] dark:border-[#2E3644]"
                />
                {isExpeditionReady && (
                  <span
                    aria-hidden="true"
                    data-testid="app-logo-expedition-badge"
                    className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-[#FFE600] border-2 border-[#111316] shadow-sm"
                  />
                )}
              </span>
              <span>Folio</span>
            </a>

            {/* Zone 2: Concise Nav Links */}
            <nav className="hidden md:flex items-center gap-3.5 lg:gap-4 xl:gap-5 text-sm font-medium h-full">
              {(
                [
                  { id: 'packs', label: 'Sobres' },
                  { id: 'collection', label: 'Colección' },
                  { id: 'album', label: 'Libro' },
                  { id: 'market', label: 'Mercado' },
                  { id: 'fusion', label: 'Fusión' },
                  { id: 'expedition', label: 'Expedición' },
                  { id: 'pokemon-arena', label: 'Arena PKM' },
                  { id: 'daglatro', label: 'DAGlatro' },
                  { id: 'trade', label: 'Intercambio' },
                ] as const
              ).map((item) => {
                const isActive = activeNav === item.id;
                const isArenaLocked = item.id === 'pokemon-arena' && !arenaUnlocked;
                const isDaglatroLocked = item.id === 'daglatro' && !daglatroUnlocked;
                const isLocked = isArenaLocked || isDaglatroLocked;
                const displayLabel = isDaglatroLocked ? '???' : item.label;
                const lockTitle = isArenaLocked
                  ? `Bloqueada: reúne ${ARENA_UNLOCK_POKEMON_CARD_COUNT} cartas Pokémon para desbloquear (${ownedPokemonCardCount}/${ARENA_UNLOCK_POKEMON_CARD_COUNT})`
                  : isDaglatroLocked
                    ? !isBalatroRevealed
                      ? 'Bloqueado: ten un encuentro fortuito abriendo sobres para desbloquear este contenido.'
                      : `Bloqueado: abre al menos ${DAGLATRO_UNLOCK_BALATRO_PACK_COUNT} Sobre de Balatro en Sobres (${balatroPacksOpened}/${DAGLATRO_UNLOCK_BALATRO_PACK_COUNT})`
                    : undefined;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-disabled={isLocked}
                    title={lockTitle}
                    onClick={() => {
                      if (isLocked) {
                        handleSelectNav(item.id);
                        return;
                      }
                      soundEngine.playUiSwitch('tab');
                      handleSelectNav(item.id);
                    }}
                    data-testid={`nav-${item.id}`}
                    className={`relative h-full inline-flex items-center gap-1.5 px-1 transition-colors whitespace-nowrap shrink-0 ${
                      isLocked
                        ? 'text-[#94A3B8] dark:text-[#4B5563] opacity-65 cursor-not-allowed'
                        : isActive
                          ? 'text-[#111316] dark:text-[#FFE600] font-semibold cursor-pointer'
                          : 'text-[#525866] dark:text-[#94A3B8] hover:text-[#111316] dark:hover:text-white cursor-pointer'
                    }`}
                  >
                    {isLocked && (
                      <Lock
                        className="w-3.5 h-3.5 text-[#94A3B8] dark:text-[#64748B] shrink-0"
                        aria-hidden="true"
                        data-testid={isDaglatroLocked ? 'nav-daglatro-lock' : 'nav-pokemon-arena-lock'}
                      />
                    )}
                    <span>{displayLabel}</span>
                    {item.id === 'collection' && unclaimedAchievementIds.length > 0 && (
                      <span
                        data-testid="nav-collection-alert"
                        title={`${unclaimedAchievementIds.length} logro(s) pendiente(s) de reclamar`}
                        aria-label={`${unclaimedAchievementIds.length} logros disponibles para reclamar`}
                        className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#FFE600] border border-[#111316] text-[10px] font-mono-num font-bold leading-none text-[#111316] shrink-0"
                      >
                        !
                      </span>
                    )}
                    {item.id === 'market' && hasMarketAlert && (
                      <span
                        data-testid="nav-market-alert"
                        title="Tienes nuevas cartas repetidas vendibles"
                        aria-label="Nuevas cartas repetidas disponibles en Mercado"
                        className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#FFE600] border border-[#111316] text-[10px] font-mono-num font-bold leading-none text-[#111316] shrink-0"
                      >
                        !
                      </span>
                    )}
                    {item.id === 'fusion' && hasFusionAlert && (
                      <span
                        data-testid="nav-fusion-alert"
                        title="Tienes cartas listas para fusionar"
                        aria-label="Nuevas cartas listas para fusionar en Fusión"
                        className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#FFE600] border border-[#111316] text-[10px] font-mono-num font-bold leading-none text-[#111316] shrink-0"
                      >
                        !
                      </span>
                    )}
                    {item.id === 'expedition' && isExpeditionReady ? (
                      <span
                        data-testid="nav-expedition-alert"
                        title="Expedición completada: lista para cobrar"
                        aria-label="Expedición completada lista para cobrar"
                        className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#FFE600] border border-[#111316] text-[10px] font-mono-num font-bold leading-none text-[#111316] shrink-0"
                      >
                        !
                      </span>
                    ) : (
                      item.id === 'expedition' && expeditionState.activeExpedition && (
                        <span
                          aria-hidden="true"
                          className="w-2 h-2 rounded-full bg-[#FFE600] border border-[#111316]"
                        />
                      )
                    )}
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 inset-x-0 h-[3px] bg-[#FFE600] border-t border-[#111316]"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: Credits & Save/Load Actions */}
            <div className="shrink-0 flex items-center gap-1.5 sm:gap-2">
              <TacticalButton
                type="button"
                variant="primary"
                size="sm"
                onClick={handleOpenCredits}
                data-testid="header-credits-btn"
              >
                Créditos
              </TacticalButton>
              {hasUnseenUpdate ? (
                <span className="relative inline-flex shrink-0">
                  <span
                    aria-hidden="true"
                    className="version-gold-aura pointer-events-none absolute -inset-1 chamfer-btn bg-[#FFE600]/45 blur-[6px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUiSwitch('tab');
                      markCurrentVersionSeen(getCurrentUpdateToken());
                      setHasUnseenUpdate(false);
                      setVersionOpen(true);
                    }}
                    data-testid="header-version-btn"
                    title={`Nueva actualización disponible (${FOLIO_CURRENT_VERSION})`}
                    className="version-gold-btn relative chamfer-btn px-3.5 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-display font-bold tracking-[0.06em] inline-flex items-center justify-center whitespace-nowrap cursor-pointer shrink-0"
                  >
                    VERSIÓN
                  </button>
                </span>
              ) : (
                <TacticalButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    soundEngine.playUiSwitch('tab');
                    setVersionOpen(true);
                  }}
                  data-testid="header-version-btn"
                  title={`Historial de versiones (${FOLIO_CURRENT_VERSION})`}
                >
                  VERSIÓN
                </TacticalButton>
              )}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiSwitch('tab');
                  setProfileInitialTab('friends');
                  setSaveLoadOpen(true);
                }}
                data-testid="header-profile-btn"
                title={`Abrir amigos y perfil de ${currentProfile.username} (${currentProfile.playerId})`}
                className="relative group inline-flex items-center gap-2 pl-1 pr-2.5 py-1 chamfer-sm border border-[#111316] dark:border-[#FFE600]/80 bg-[#111316] text-white dark:bg-[#161D29] hover:border-[#FFE600] hover:bg-[#1D2433] hover:shadow-[0_0_12px_rgba(255,230,0,0.22)] transition-all cursor-pointer shrink-0"
              >
                <span className="relative shrink-0">
                  <ProfileAvatarCrop
                    avatar={currentProfile.avatar}
                    card={headerAvatarCard}
                    username={currentProfile.username}
                    sizeClass="w-7 h-7"
                    shape="circle"
                    compact
                    className="border border-[#FFE600]"
                  />
                  {social.status === 'online' && (
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#22C55E] border border-[#111316]"
                    />
                  )}
                </span>
                <span className="font-display text-xs font-bold tracking-wide max-w-[6.5rem] truncate text-[#FFE600]">
                  {currentProfile.username}
                </span>
                {(social.incomingInvites.length > 0 || social.friendNotices.length > 0) && (
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse shrink-0"
                  />
                )}
              </button>
            </div>
          </div>

          {/* Mobile Single-Row Compact Nav (Under 15% Viewport Height) */}
          <nav className="daglatro-app-mobile-nav flex md:hidden items-center gap-1.5 px-2.5 py-1 border-t border-[#DCE1E7] dark:border-[#2D3542] overflow-x-auto no-scrollbar touch-pan-x text-[11.5px] font-medium bg-[#F7F8FA] dark:bg-[#11151D]">
            {(
              [
                { id: 'packs', label: 'Sobres' },
                { id: 'collection', label: 'Colección' },
                { id: 'album', label: 'Libro' },
                { id: 'market', label: 'Mercado' },
                { id: 'fusion', label: 'Fusión' },
                { id: 'expedition', label: 'Expedición' },
                { id: 'pokemon-arena', label: 'Arena PKM' },
                { id: 'daglatro', label: 'DAGlatro' },
                { id: 'trade', label: 'Intercambio' },
              ] as const
            ).map((item) => {
              const isArenaLocked = item.id === 'pokemon-arena' && !arenaUnlocked;
              const isDaglatroLocked = item.id === 'daglatro' && !daglatroUnlocked;
              const isLocked = isArenaLocked || isDaglatroLocked;
              const displayLabel = isDaglatroLocked ? '???' : item.label;
              return (
              <button
                key={item.id}
                type="button"
                aria-disabled={isLocked}
                onClick={(e) => {
                  if (isLocked) {
                    handleSelectNav(item.id);
                    return;
                  }
                  soundEngine.playUiSwitch('tab');
                  handleSelectNav(item.id);
                  e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                }}
                data-testid={`mobile-nav-${item.id}`}
                className={`min-h-[40px] py-1.5 px-3 chamfer-sm inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  isLocked
                    ? 'text-[#94A3B8] dark:text-[#4B5563] opacity-65 cursor-not-allowed'
                    : activeNav === item.id
                      ? 'bg-[#FFE600] text-[#111316] font-semibold'
                      : 'text-[#525866] dark:text-[#94A3B8] active:bg-black/5 dark:active:bg-white/10'
                }`}
              >
                {isLocked && (
                  <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                )}
                <span>{displayLabel}</span>
                {item.id === 'collection' && unclaimedAchievementIds.length > 0 && (
                  <span
                    aria-hidden="true"
                    className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-[#FFE600] border border-[#111316] text-[9px] font-mono-num font-bold leading-none text-[#111316]"
                  >
                    !
                  </span>
                )}
                {item.id === 'market' && hasMarketAlert && (
                  <span
                    data-testid="mobile-nav-market-alert"
                    aria-hidden="true"
                    className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-[#FFE600] border border-[#111316] text-[9px] font-mono-num font-bold leading-none text-[#111316]"
                  >
                    !
                  </span>
                )}
                {item.id === 'fusion' && hasFusionAlert && (
                  <span
                    data-testid="mobile-nav-fusion-alert"
                    aria-hidden="true"
                    className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-[#FFE600] border border-[#111316] text-[9px] font-mono-num font-bold leading-none text-[#111316]"
                  >
                    !
                  </span>
                )}
                {item.id === 'expedition' && isExpeditionReady && (
                  <span
                    data-testid="mobile-nav-expedition-alert"
                    aria-hidden="true"
                    className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-[#FFE600] border border-[#111316] text-[9px] font-mono-num font-bold leading-none text-[#111316]"
                  >
                    !
                  </span>
                )}
              </button>
              );
            })}
          </nav>
          {christmasSeasonActive && !isGoldenEventActive && activeNav !== 'daglatro' && (
            <div className="absolute -bottom-[13px] inset-x-0 z-20 pointer-events-none">
              <ChristmasGarlandStrip compact />
            </div>
          )}
        </header>
        )}

        {/* Sub-Header Dark Graphite Collector Telemetry Ribbon (hidden while opening a purchased pack or during Profesor DAG full tutorial) */}
        {!isPackOpening && !isTutorialFullscreen && (
        <div className="daglatro-telemetry-ribbon border-b border-[#3B414D] dark:border-[#252B36] bg-[#1A1D23] dark:bg-[#0B0E13] text-[#CBD2D9]">
          <div className="max-w-7xl mx-auto px-3 sm:px-8 py-1.5 sm:py-2 flex items-center justify-between gap-3 sm:gap-4 text-[11px] sm:text-xs overflow-x-auto no-scrollbar touch-pan-x whitespace-nowrap">
            <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
              <span className="hidden sm:inline-flex">
                <DiamondPips
                  filled={Math.max(1, Math.round((stats.uniqueFinishes / stats.totalFinishes) * 5))}
                  total={5}
                  tone="light"
                />
              </span>
              <span
                key={coinSpendPop ? `coins_${coinSpendPop.key}` : 'coins_static'}
                className={`relative inline-flex items-center gap-1 rounded-[3px] px-1 -mx-1 ${
                  coinSpendPop
                    ? 'animate-daglatro-money-spend ring-1 ring-[#FFE600] shadow-[0_0_16px_rgba(255,230,0,0.55)]'
                    : ''
                }`}
              >
                {coinSpendPop && (
                  <span
                    key={coinSpendPop.key}
                    data-testid="coin-spend-pop"
                    className="pointer-events-none absolute -top-2 left-1/2 z-30 px-1.5 py-0.5 bg-[#FFE600] text-[#111316] font-mono-num text-[10px] font-black whitespace-nowrap shadow-md animate-daglatro-money-pop"
                  >
                    -{Math.abs(coinSpendPop.amount)}
                  </span>
                )}
                Monedas:{' '}
                <strong
                  className={`font-mono-num transition-colors ${
                    coinSpendPop ? 'text-[#FEF08A]' : 'text-[#FFE600]'
                  }`}
                  data-testid="coin-balance"
                >
                  {displayedCoins}
                </strong>
              </span>
              <span aria-hidden="true" className="text-[#4B5262]">
                /
              </span>
              <span>
                Cartas:{' '}
                <strong className="font-mono-num text-white" data-testid="card-count">
                  {state.cards.length}
                </strong>
              </span>
              <span aria-hidden="true" className="daglatro-landscape-hide text-[#4B5262]">
                /
              </span>
              <span className="daglatro-landscape-hide">
                Acabados:{' '}
                <strong className="font-mono-num text-white">
                  {stats.uniqueFinishes}/{stats.totalFinishes}
                </strong>
              </span>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
              <button
                type="button"
                onClick={handleTogglePerformanceMode}
                data-testid="topbar-perf-mode-btn"
                aria-pressed={effectivePerfMode}
                title={
                  !hwAccelStatus.accelerated
                    ? 'Modo rendimiento activo automáticamente (sin aceleración por hardware)'
                    : effectivePerfMode
                      ? 'Desactivar modo rendimiento (habilitar texturas HD y efectos completos)'
                      : 'Activar modo rendimiento (desactivar texturas HD y reducir carga gráfica)'
                }
                className={`flex items-center gap-1.5 text-xs transition-colors whitespace-nowrap cursor-pointer ${
                  effectivePerfMode
                    ? 'text-[#FFE600] font-semibold'
                    : 'text-[#CBD2D9] hover:text-[#FFE600]'
                }`}
              >
                <Gauge
                  className={`w-3.5 h-3.5 ${effectivePerfMode ? 'text-[#FFE600]' : ''}`}
                  aria-hidden="true"
                />
                <span>
                  Modo rendimiento:{' '}
                  <strong className="font-mono-num">
                    {!hwAccelStatus.accelerated ? 'AUTO' : effectivePerfMode ? 'ON' : 'OFF'}
                  </strong>
                </span>
              </button>
              <span aria-hidden="true" className="text-[#4B5262]">
                /
              </span>
              <button
                type="button"
                onClick={handleToggleTheme}
                data-testid="theme-toggle-btn"
                aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                className="flex items-center gap-1.5 text-xs text-[#CBD2D9] hover:text-[#FFE600] transition-colors whitespace-nowrap cursor-pointer"
              >
                {theme === 'dark' ? (
                  <Sun className="w-3.5 h-3.5 text-[#FFE600]" aria-hidden="true" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-[#FFE600]" aria-hidden="true" />
                )}
                <span>{theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}</span>
              </button>
              <span aria-hidden="true" className="text-[#4B5262]">
                /
              </span>
              {isChristmasDayNow ? (
                <XmasRadioHoverButton
                  active={christmasMusicEnabled}
                  onActiveChange={handleSetChristmasRadioActive}
                  muted={muted}
                  mixerPrefs={mixerPrefs}
                  onMusicVolumeChange={handleMusicVolumeChange}
                  onUnmuteMasterIfNeeded={handleUnmuteMasterIfNeeded}
                  placementVariant="topbar"
                  testId="topbar-xmas-radio-btn"
                />
              ) : (
                <AudioHoverTrigger
                  variant="christmas"
                  muted={muted}
                  mixerPrefs={mixerPrefs}
                  onMusicVolumeChange={handleMusicVolumeChange}
                  onSfxVolumeChange={handleSfxVolumeChange}
                  onUnmuteMasterIfNeeded={handleUnmuteMasterIfNeeded}
                >
                  <button
                    type="button"
                    onClick={handleToggleChristmasMusic}
                    data-testid="christmas-music-toggle-btn"
                    aria-pressed={christmasMusicEnabled}
                    title="Música navideña con copos de nieve"
                    className={`flex items-center gap-1.5 text-xs transition-colors whitespace-nowrap cursor-pointer ${
                      christmasMusicEnabled
                        ? 'text-[#6EE7B7] font-semibold'
                        : 'text-[#CBD2D9] hover:text-[#7DD3FC]'
                    }`}
                  >
                    <Snowflake
                      className={`w-3.5 h-3.5 ${christmasMusicEnabled ? 'text-[#7DD3FC] animate-spin' : ''}`}
                      style={christmasMusicEnabled ? { animationDuration: '8s' } : undefined}
                      aria-hidden="true"
                    />
                    <span>
                      Navidad:{' '}
                      <strong className="font-mono-num">
                        {christmasMusicEnabled ? '♪ ON' : 'OFF'}
                      </strong>
                    </span>
                  </button>
                </AudioHoverTrigger>
              )}
              <span aria-hidden="true" className="text-[#4B5262]">
                /
              </span>
              <AudioHoverTrigger
                variant="asmr"
                muted={muted}
                mixerPrefs={mixerPrefs}
                onMusicVolumeChange={handleMusicVolumeChange}
                onSfxVolumeChange={handleSfxVolumeChange}
                onUnmuteMasterIfNeeded={handleUnmuteMasterIfNeeded}
              >
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={muted ? 'Activar sonido ASMR' : 'Silenciar sonido ASMR'}
                  className="flex items-center gap-1.5 text-xs text-[#CBD2D9] hover:text-[#FFE600] transition-colors whitespace-nowrap cursor-pointer"
                >
                  {muted ? (
                    <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-[#FFE600]" aria-hidden="true" />
                  )}
                  <span>{muted ? 'Silenciado' : 'Audio ASMR'}</span>
                </button>
              </AudioHoverTrigger>
            </div>
          </div>
        </div>
        )}

        {/* Dec 25 & Jan 6 Celebratory Multiplier Banner */}
        {christmasTokenBoostInfo.isBoostDay && !isTutorialFullscreen && !isPackOpening && (
          <ChristmasBoostDayBanner
            boostInfo={christmasTokenBoostInfo}
            onOpenChristmasDayGift={
              isChristmasDayNow ? () => setChristmasDayGiftModalOpen(true) : undefined
            }
            christmasDayGiftClaimed={christmasDayGiftClaimed}
          />
        )}

        {/* Persistent 3-Minute Santa's Gift Countdown & Reminder Banner */}
        {isSantaEventActive && !isTutorialFullscreen && (
          <SantaEventCountdownBanner
            remainingMs={santaRemainingMs}
            compact={isPackOpening}
            showGoToPacks={!isPackOpening && activeNav !== 'packs'}
            onGoToPacks={() => setActiveNav('packs')}
            onOpenDetails={() => setSantaAnnouncementOpen(true)}
          />
        )}

        {/* Persistent 3-Minute Golden Rush Countdown & Reminder Banner */}
        {!isSantaEventActive && isGoldenEventActive && !isTutorialFullscreen && (
          <GoldenEventCountdownBanner
            remainingMs={goldenRemainingMs}
            extensionsUsed={goldenEventExtensions}
            compact={isPackOpening}
            showGoToPacks={!isPackOpening && activeNav !== 'packs'}
            onGoToPacks={() => setActiveNav('packs')}
            onOpenDetails={() => setGoldenAnnouncementOpen(true)}
          />
        )}

        {/* Main Active Content */}
        <main
          key={resetEpoch}
          className={`relative z-[2] flex-1 w-full mx-auto ${
            activeNav === 'daglatro' && !isPackOpening
              ? 'daglatro-app-main max-w-[1640px] px-2 sm:px-3 pt-1.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]'
              : isPackOpening
              ? 'max-w-[1600px] px-2.5 sm:px-6 flex flex-col py-4 sm:py-8 pb-[max(1.5rem,env(safe-area-inset-bottom))]'
              : 'max-w-7xl px-3 sm:px-8 pt-4 sm:pt-8 pb-[max(2rem,env(safe-area-inset-bottom))]'
          }`}
        >
          {!isPackOpening && !hwAccelStatus.accelerated && !hwNoticeDismissed && (
            <HardwareAccelerationNotice
              reason={hwAccelStatus.reason}
              onDismiss={() => setHwNoticeDismissed(true)}
              className={activeNav === 'daglatro' ? 'mb-2' : 'mb-5'}
            />
          )}

          <ErrorBoundary
            compact
            resetKey={activeNav}
            onRecover={() => setActiveNav('packs')}
          >
            <Suspense
              fallback={
                <div className="w-full py-20 flex flex-col items-center justify-center gap-3 text-[#525866] dark:text-[#9AA3AF]">
                  <span
                    aria-hidden="true"
                    className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin"
                  />
                  <span className="text-xs font-mono-num uppercase tracking-[0.08em]">
                    Cargando sección...
                  </span>
                </div>
              }
            >
            {activeNav === 'packs' && (
              <PackOpeningStage
                coins={displayedCoins}
                lastDailyClaim={state.lastDailyClaim}
                dailyStreak={state.dailyStreak}
                packUnlockState={{
                  packsOpened: state.packsOpened,
                  packsOpenedByType: state.packsOpenedByType,
                  balatroUnlocked: state.balatroUnlocked,
                  jimboBaselinePacks: state.jimboBaselinePacks,
                }}
                balatroIntroSeen={Boolean(state.jimboBalatroIntroSeen)}
                isJimboOpen={isJimboOpen}
                isGoldenEventActive={isGoldenEventActive}
                isSantaEventActive={isSantaEventActive}
                onTriggerBalatroIntro={handleTriggerBalatroIntro}
                onJimboEncountered={handleJimboEncountered}
                onClaimDaily={handleClaimDaily}
                onPackOpened={handlePackOpened}
                onOpeningChange={setIsPackOpening}
                onTokenCelebrationChange={setIsTokenCelebrating}
                onTokenRevealed={handleTokenRevealed}
                onOpenHelp={() => openSectionHelp('packs')}
                onOpenChristmasEventModal={() => setChristmasEventModalOpen(true)}
                christmasFocusNonce={christmasFocusNonce}
                onInspectCard={(card) => {
                  setWildcardOpen(false);
                  setInspectingCard(card);
                }}
                onPreviewCatalogCard={(cardId, finishId) => {
                  setWildcardOpen(false);
                  setInspectingCard({
                    instanceId: `preview-${cardId}`,
                    cardId,
                    finishId,
                    serial: 1,
                    pulledAt: new Date().toISOString(),
                  });
                }}
              />
            )}

            {activeNav === 'collection' && (
              <CollectionHub
                key={collectionTabKey}
                state={state}
                initialTab={collectionTabKey}
                onInspectCard={handleInspectCardFromHub}
                onInspectWildcard={openWildcardInspector}
                onClaimAchievement={handleClaimAchievement}
                onOpenHelp={handleOpenCollectionHelp}
              />
            )}

            {activeNav === 'album' && (
              <AlbumAndShowcase
                cards={state.cards}
                albumSlots={state.albumSlots}
                showcaseSlots={state.showcaseSlots}
                showcaseConfig={state.showcaseConfig}
                claimedBookRewards={state.claimedBookRewards}
                initialMode={albumInitialMode}
                balatroUnlocked={isBalatroRevealed}
                onUpdateAlbumSlots={(nextSlots) =>
                  commitState((prev) => ({ ...prev, albumSlots: nextSlots }))
                }
                onUpdateShowcaseSlots={(nextShowcase) =>
                  commitState((prev) => ({ ...prev, showcaseSlots: nextShowcase }))
                }
                onUpdateShowcaseConfig={(nextConfig) =>
                  commitState((prev) => ({
                    ...prev,
                    showcaseConfig: nextConfig,
                    showcaseSlots: syncShowcaseSlotsFromConfig(nextConfig),
                  }))
                }
                onInspectCard={(card) => {
                  setWildcardOpen(false);
                  setInspectingCard(card);
                }}
                onOpenHelp={() => openSectionHelp('album')}
              />
            )}

            {activeNav === 'market' && (
              <DuplicateMarket
                state={state}
                deployedCardIds={deployedCardIds}
                onSellInstances={handleSellDuplicates}
                onToggleLockGroup={handleToggleMarketLock}
                onInspectCard={(card) => {
                  setWildcardOpen(false);
                  setInspectingCard(card);
                }}
                onOpenHelp={() => openSectionHelp('market')}
              />
            )}

            {activeNav === 'fusion' && (
              <FusionForge
                state={state}
                deployedCardIds={deployedCardIds}
                initialMode={fusionModeJump.mode}
                initialModeNonce={fusionModeJump.nonce}
                onFuseCards={handleFuseCards}
                onFuseAllCards={handleFuseAllCards}
                onClaimMilestoneCard={handleClaimMilestoneProdigious}
                onStampCardWithSeal={handleStampCardWithSeal}
                onInspectCard={(card) => {
                  setWildcardOpen(false);
                  setInspectingCard(card);
                }}
                onGoToPacks={() => setActiveNav('packs')}
                onOpenHelp={() => openSectionHelp('fusion')}
              />
            )}

            {activeNav === 'expedition' && (
              <ExpeditionCenter
                state={state}
                board={expeditionState}
                onDeployExpedition={handleDeployExpedition}
                onClaimExpedition={handleClaimExpedition}
                onRotateMissions={handleRotateMissions}
                onInspectCard={(card) => {
                  setWildcardOpen(false);
                  setInspectingCard(card);
                }}
                onOpenHelp={() => openSectionHelp('expedition')}
              />
            )}

            {activeNav === 'pokemon-arena' && (
              isArenaTutorialFullscreen ? (
                <ArenaDagTutorial
                  cards={state.cards}
                  onComplete={() => {
                    commitState((prev) => ({
                      ...prev,
                      arenaTutorialCompleted: true,
                    }));
                    setReplayingArenaTutorial(false);
                    setActiveHelpSection('pokemon-arena');
                  }}
                />
              ) : (
                <PokemonArenaCenter
                  state={state}
                  onRecordSoloBattleResult={handleRecordSoloArenaResult}
                  onRecordPvpMatchReward={handleRecordPvpArenaReward}
                  onInspectCard={(card) => {
                    setWildcardOpen(false);
                    setInspectingCard(card);
                  }}
                  onGoToPacks={() => setActiveNav('packs')}
                  onOpenHelp={() => openSectionHelp('pokemon-arena')}
                  onReplayTutorial={() => {
                    soundEngine.playUiSwitch('tab');
                    setReplayingArenaTutorial(true);
                  }}
                />
              )
            )}

            {activeNav === 'daglatro' && daglatroUnlocked && (
              isDaglatroMusicPromptPending || (!state.daglatroTutorialCompleted && isJimboOpen) ? (
                <div className="min-h-[420px]" aria-hidden="true" />
              ) : isDaglatroTutorialFullscreen ? (
                <DaglatroJimboTutorial
                  onUnmuteMasterIfNeeded={handleUnmuteMasterIfNeeded}
                  onComplete={() => {
                    commitState((prev) => ({
                      ...prev,
                      daglatroTutorialCompleted: true,
                    }));
                    setReplayingDaglatroTutorial(false);
                  }}
                />
              ) : (
                <DaglatroCenter
                  unlockedJokerIds={unlockedBalatroJokerIds}
                  unlockedUmamusumeIds={unlockedUmamusumeCardIds}
                  unlockedWarframeIds={unlockedWarframeCardIds}
                  unlockedHonkaiIds={unlockedHonkaiCardIds}
                  unlockedFateUbwIds={unlockedFateUbwCardIds}
                  onAwardBaseCoins={(amount: number) => {
                    if (amount <= 0) return;
                    commitState((prev) => ({
                      ...prev,
                      coins: prev.coins + amount,
                    }));
                  }}
                  onSyncDaglatroRunTransition={handleSyncDaglatroRunTransition}
                  onOpenHelp={() => openSectionHelp('daglatro')}
                  onUnmuteMasterIfNeeded={handleUnmuteMasterIfNeeded}
                  onReplayTutorial={() => {
                    soundEngine.playUiSwitch('tab');
                    setReplayingDaglatroTutorial(true);
                  }}
                />
              )
            )}

            {activeNav === 'trade' && (
              <TradeCenter
                state={state}
                balatroUnlocked={isBalatroRevealed}
                deployedCardIds={deployedCardIds}
                friends={social.friends}
                pendingInviteTarget={pendingTradeInviteTarget}
                onPendingInviteConsumed={() => setPendingTradeInviteTarget(null)}
                pendingJoinRoomCode={pendingTradeJoinCode}
                onPendingJoinConsumed={() => setPendingTradeJoinCode(null)}
                onInviteFriendToRoom={handleInviteFriendToExistingRoom}
                onCompleteTradeSwap={handleCompleteTradeSwap}
                onInspectCard={(card) => {
                  setWildcardOpen(false);
                  setInspectingCard(card);
                }}
                onOpenHelp={() => openSectionHelp('trade')}
              />
            )}
            </Suspense>
          </ErrorBoundary>
        </main>

        {/* Achievement Unlock Toast + General Tactical Notification Stack (hidden while opening a pack or during tutorial) */}
        {!isPackOpening && !isTutorialFullscreen && (
        <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] left-4 sm:left-auto z-40 flex flex-col items-end gap-2.5 sm:max-w-sm pointer-events-none [&>*]:pointer-events-auto">
          {achievementToast && (
            <div role="status" aria-live="polite" data-testid="achievement-toast" className="animate-tactical-enter w-full">
              <ChamferPanel
                variant="dark"
                cut="sm"
                showMarks
                innerClassName="px-4 py-3 flex items-center justify-between gap-3 border-l-4 border-[#FFE600]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    aria-hidden="true"
                    className="w-7 h-7 rounded-full bg-[#FFE600] border border-[#111316] text-[#111316] font-mono-num font-bold text-sm flex items-center justify-center shrink-0"
                  >
                    !
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-mono-num uppercase tracking-[0.08em] text-[#FFE600]">
                      Logro desbloqueado
                    </p>
                    <p className="text-xs font-semibold text-white truncate">
                      {achievementToast.title}
                      {achievementToast.extraCount > 0 ? ` (+${achievementToast.extraCount})` : ''}
                    </p>
                    <p className="text-[11px] font-mono-num text-[#CBD2D9]">
                      Recompensa lista: +{achievementToast.rewardCoins} monedas
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <TacticalButton
                    type="button"
                    variant="hazard"
                    size="sm"
                    onClick={() => {
                      setActiveNav('collection');
                      setCollectionTabKey('stats');
                      setAchievementToast(null);
                    }}
                  >
                    Ver logros
                  </TacticalButton>
                </div>
              </ChamferPanel>
            </div>
          )}

          {toastMessage && (
            <div role="status" aria-live="polite" className="animate-tactical-enter">
              <ChamferPanel variant="dark" cut="sm" showMarks innerClassName="px-4 py-2.5 flex items-center gap-2.5">
                <span className="w-2 h-2 bg-[#FFE600] shrink-0" aria-hidden="true" />
                <span className="text-xs font-medium text-white">{toastMessage}</span>
              </ChamferPanel>
            </div>
          )}
        </div>
        )}

        {/* 360° Inspector Modal (Regular Card or Wildcard 21-Finish Lab) */}
        {cardInspectorModal}

        {/* Section Interactive Help Modal */}
        {activeHelpSection !== null && (
          <Suspense
            fallback={
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs">
                <span
                  aria-hidden="true"
                  className="w-6 h-6 border-2 border-[#FFE600] border-t-transparent rounded-full animate-spin"
                />
              </div>
            }
          >
            <SectionHelpModal
              section={activeHelpSection}
              balatroUnlocked={isBalatroRevealed}
              onClose={() => setActiveHelpSection(null)}
            />
          </Suspense>
        )}

        {/* Credits Modal */}
        {creditsOpen && (
          <CreditsModal
            open={creditsOpen}
            balatroUnlocked={isBalatroRevealed}
            onClose={() => setCreditsOpen(false)}
          />
        )}

        {/* Version Changelog Modal */}
        {versionOpen && (
          <VersionModal
            open={versionOpen}
            onClose={() => setVersionOpen(false)}
            onInspectOlderVersion={handleVersionOlderRead}
            onInspectBackdrop={handleVersionBackdropInspected}
          />
        )}

        {/* Player Profile Modal (contains Profile dossier, Friends, Badges, Avatar Studio, Settings, and embedded Partida Save/Load) */}
        {saveLoadOpen && (
          <ProfileModal
            open={saveLoadOpen}
            initialTab={profileInitialTab}
            tabSwitchNonce={profileTabSwitchNonce}
            collector={state}
            profile={currentProfile}
            stats={stats}
            optimalCardsCount={albumOptimalSummary.optimalCardCount}
            daglatroProfile={liveDaglatroProfile}
            socialStatus={social.status}
            friends={social.friends}
            recommendedFriends={social.recommendedFriends}
            isAddingFriend={social.isAddingFriend}
            isRefreshingRecommended={social.isRefreshingRecommendations}
            socialError={social.lastError}
            socialSuccess={social.lastSuccess}
            onAddFriend={social.addFriend}
            onDismissRecommendedFriend={social.dismissRecommendedFriend}
            onRefreshRecommendedFriends={social.refreshRecommendations}
            onRemoveFriend={social.removeFriend}
            onOpenFriendProfile={handleOpenFriendProfile}
            onInviteFriendToTrade={handleLaunchInviteTradeWithFriend}
            onOpenChatWithFriend={handleOpenChatWithFriend}
            unreadByFriend={social.unreadByFriend}
            totalUnreadChat={social.totalUnreadChat}
            seriesCounts={seriesCounts}
            myGuestbookNotes={social.myGuestbookNotes}
            myReactionCounts={social.myReactionCounts}
            unreadGuestbookCount={social.unreadGuestbookCount}
            unreadReactionsCount={social.unreadReactionsCount}
            isExploring={social.isExploring}
            onExploreRandom={() => void handleExploreRandom()}
            onDeleteGuestbookNote={social.deleteMyGuestbookNote}
            onMarkExtrasRead={social.markExtrasRead}
            onPurchaseTheme={handlePurchaseTheme}
            onPurchaseFrame={handlePurchaseFrame}
            communityBadgeCount={communityBadgeCount}
            communityHub={{
              pendingFriendGifts: social.pendingFriendGifts,
              giftStreakByFriend: social.giftStreakByFriend,
              hitsFeed: social.hitsFeed,
              hitReactionsByHit: social.hitReactionsByHit,
              coopBoards: social.coopBoards,
              coopInvites: social.coopInvites,
              weeklyMissionCounters: social.weeklyMissionCounters,
              claimedMissionKeys: social.claimedMissionKeys,
              onOpenGiftChatWithFriend: handleOpenGiftChatWithFriend,
              onOpenFriendGift: handleOpenFriendGift,
              onPublishHit: social.publishHit,
              onToggleHitReaction: social.toggleHitReaction,
              onLoadHitReactions: social.loadHitReactions,
              onCreateOrUpdateCoopBoard: social.createOrUpdateCoopBoard,
              onJoinOrRefreshCoopBoard: social.joinOrRefreshCoopBoard,
              onInviteFriendToCoopBoard: social.inviteFriendToCoopBoard,
              onDismissCoopInvite: social.dismissCoopInvite,
              onRemoveCoopBoard: social.removeCoopBoard,
              onClaimMission: handleClaimFriendshipMission,
              onOpenStamping: handleOpenStampingFromCommunity,
            }}
            onClearSocialFeedback={social.clearFeedback}
            onUpdateProfile={handleUpdateProfile}
            onToggleFavorite={handleToggleFavorite}
            onInspectCard={(card) => setInspectingCard(card)}
            onCaptureSaveData={handleCaptureSaveData}
            onRestoreSaveData={handleRestoreSaveData}
            onActivateGoldenEvent={activateGoldenEvent}
            onActivateChristmasTokenEvent={triggerChristmasTokenReveal}
            onActivatePablerichiGift={handleActivatePablerichiGift}
            onActivatePaolitaGift={handleActivatePaolitaGift}
            onGrantDevCards={handleGrantDevCards}
            onResetAllData={handleResetAllData}
            cloud={cloud}
            onOpenShowcase={() => {
              setAlbumInitialMode('showcase');
              setActiveNav('album');
            }}
            onClose={() => setSaveLoadOpen(false)}
          />
        )}

        <CloudSessionModal
          mode={
            cloud.pendingHashAccountKey
              ? 'magic_link'
              : cloud.status === 'conflict'
              ? 'conflict'
              : cloud.status === 'other_active'
              ? 'other_active'
              : cloud.status === 'kicked'
              ? 'kicked'
              : null
          }
          otherSession={cloud.otherSession}
          conflict={cloud.conflict}
          pendingHashAccountKey={cloud.pendingHashAccountKey}
          busy={cloud.status === 'connecting' || cloud.status === 'syncing'}
          onTakeOver={() => void cloud.takeOverSession()}
          onContinueOffline={cloud.continueOffline}
          onUseCloud={() => void cloud.resolveConflictUseCloud()}
          onUseLocal={() => void cloud.resolveConflictUseLocal()}
          onConfirmMagicLink={() => void cloud.confirmPendingHashLogin()}
          onDismissMagicLink={cloud.dismissPendingHashLogin}
        />

        <FriendGiftRevealModal
          gift={revealedFriendGift?.gift ?? null}
          cards={revealedFriendGift?.cards ?? []}
          openedByName={revealedFriendGift?.openedByName ?? null}
          onClose={() => setRevealedFriendGift(null)}
          onInspectCard={(card) => setInspectingCard(card)}
        />

        {/* Friend / Explored Player Public Profile Viewer */}
        {viewingFriend && (
          <FriendProfileModal
            friend={viewingFriend}
            myProfile={currentProfile}
            myOwnedCards={state.cards}
            isFriend={existingFriendIds.has(viewingFriend.playerId)}
            onAddFriend={(code) => {
              social.addFriend(code);
            }}
            sentReactions={social.sentReactionsByTarget[viewingFriend.playerId] ?? []}
            onToggleReaction={handleToggleReactionWithCount}
            onFetchReactions={social.fetchReactionsForProfile}
            onFetchGuestbook={social.fetchGuestbookForProfile}
            onPostGuestbookNote={handlePostGuestbookNoteWithCount}
            sentGuestbookWeekByTarget={social.sentGuestbookWeekByTarget}
            onClose={() => {
              setViewingFriendId(null);
              setExploredFriendRecord(null);
            }}
            onInviteToTrade={handleLaunchInviteTradeWithFriend}
            onOpenChat={handleOpenChatWithFriend}
            unreadCount={social.unreadByFriend[viewingFriend.playerId] ?? 0}
            onRemoveFriend={social.removeFriend}
            onInspectCard={(card) => setInspectingCard(card)}
          />
        )}

        {/* Live Trade Invitation & Friend Notices Toast */}
        <TradeInviteToast
          invites={social.incomingInvites}
          friendNotices={social.friendNotices}
          existingFriendIds={existingFriendIds}
          onAcceptInvite={handleAcceptIncomingTradeInvite}
          onDeclineInvite={handleDeclineIncomingTradeInvite}
          onAddFriendBack={handleAddFriendBackFromNotice}
          onDismissNotice={social.dismissFriendNotice}
        />

        {/* Floating Friends Chat Bubble & Drawer */}
        <FriendsChatWidget
          visible={entered && !isPackOpening && !isTokenCelebrating}
          open={chatOpen}
          bubbleHidden={chatBubbleHidden}
          activeFriendId={activeChatFriendId}
          myPlayerId={currentProfile.playerId}
          socialStatus={social.status}
          friends={social.friends}
          chatByFriend={social.chatByFriend}
          unreadByFriend={social.unreadByFriend}
          totalUnread={social.totalUnreadChat}
          ownedCards={state.cards}
          onToggleOpen={() => {
            setChatBubbleHidden(false);
            setChatOpen((prev) => !prev);
          }}
          onHideBubble={() => {
            setChatOpen(false);
            setChatBubbleHidden(true);
          }}
          onSelectFriend={(fid) => setActiveChatFriendId(fid)}
          onSendMessage={social.sendChatMessage}
          onReactToMessage={social.reactToChatMessage}
          onOpenFriendProfile={handleOpenFriendProfile}
          onInviteFriendToTrade={handleLaunchInviteTradeWithFriend}
          onOpenFriendsMenu={handleOpenFriendsMenuFromChat}
          onOpenCommunityMenu={handleOpenCommunityMenuFromChat}
          giftStreakByFriend={social.giftStreakByFriend}
          onSendFriendGift={handleSendFriendGift}
          openedGiftIds={social.openedGiftIds}
          sentGiftOpenedByGiftId={social.sentGiftOpenedByGiftId}
          onOpenFriendGift={handleOpenFriendGift}
          onViewSentGiftCards={(gift, receipt) =>
            setRevealedFriendGift({
              gift,
              cards: receipt.cards,
              openedByName: receipt.openerName || 'tu amigo',
            })
          }
          openGiftMenuNonce={openGiftMenuNonce}
        />

        {/* Manual Christmas Token Pullout Animation (via "xmastoken" code) */}
        {manualChristmasTokenReveal && (
          <ChristmasTokenGrandReveal
            token={manualChristmasTokenReveal}
            onClose={handleCloseManualChristmasTokenReveal}
          />
        )}

        {/* Santa's Gift 3-Minute Festive Event Announcement Modal */}
        <SantaEventAnnouncementModal
          open={santaAnnouncementOpen && isSantaEventActive}
          remainingMs={santaRemainingMs}
          onGoToPacks={() => {
            setSantaAnnouncementOpen(false);
            setActiveNav('packs');
          }}
          onClose={() => setSantaAnnouncementOpen(false)}
        />

        {/* Giant Pirate Token Secret Golden Event Announcement Modal */}
        <GoldenEventAnnouncementModal
          open={goldenAnnouncementOpen && isGoldenEventActive}
          tokensFound={state.tokensFound ?? 0}
          remainingMs={goldenRemainingMs}
          extensionsUsed={goldenEventExtensions}
          onGoToPacks={() => {
            setGoldenAnnouncementOpen(false);
            setActiveNav('packs');
          }}
          onClose={() => setGoldenAnnouncementOpen(false)}
        />

        {/* Christmas Event Announcement Modal (auto-opens once on first entry; reopens via Christmas banner) */}
        {christmasEventModalOpen && (
          <Suspense
            fallback={
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs">
                <span
                  aria-hidden="true"
                  className="w-6 h-6 border-2 border-[#FFE600] border-t-transparent rounded-full animate-spin"
                />
              </div>
            }
          >
            <ChristmasEventModal
              open={christmasEventModalOpen}
              christmasMusicEnabled={christmasMusicEnabled}
              balatroUnlocked={isBalatroRevealed}
              onToggleChristmasMusic={handleToggleChristmasMusic}
              onGoToChristmasPacks={() => {
                setActiveNav('packs');
                setChristmasFocusNonce((n) => n + 1);
              }}
              onClose={() => setChristmasEventModalOpen(false)}
            />
          </Suspense>
        )}

        {/* December 25 Special Greeting & Gift Card Modal (Hatsune Miku & Kasane Teto · Navideña) */}
        {christmasDayGiftModalOpen && (
          <Suspense
            fallback={
              <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 backdrop-blur-xs">
                <span
                  aria-hidden="true"
                  className="w-6 h-6 border-2 border-[#FFE600] border-t-transparent rounded-full animate-spin"
                />
              </div>
            }
          >
            <ChristmasDayGiftModal
              open={christmasDayGiftModalOpen}
              claimed={christmasDayGiftClaimed}
              serial={ownedChristmasDayCard?.serial ?? 25}
              onClaim={handleClaimChristmasDayGift}
              onInspect={handleInspectChristmasDayGift}
              onClose={() => {
                setChristmasDayGiftModalOpen(false);
                setChristmasDayGiftDismissed(true);
              }}
            />
          </Suspense>
        )}
      </div>

      {/* Realistic Christmas Snowflake Particle Overlay (1 every 5s when music enabled) */}
      <ChristmasSnowOverlay active={christmasMusicEnabled} />

      {/* First-Time Feature Unlock Sequence (triggers when player is free) */}
      <FeatureUnlockOverlay
        key={activeFeatureUnlock?.id ?? 'idle'}
        feature={activeFeatureUnlock}
        onDistortionChange={setUnlockDistortionActive}
        onAccept={handleAcceptFeatureUnlock}
      />
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <JimboProvider>
        <FolioStudioApp />
      </JimboProvider>
    </ErrorBoundary>
  );
}
