import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { CollectorState, FinishId, OwnedCardInstance } from '../types/cards';
import { migrateAlbumSlots } from '../utils/bookLogic';
import {
  createDefaultDaglatroProfile,
  sanitizeDaglatroRun,
  sanitizeDaglatroStats,
  type DaglatroProfileState,
  type DaglatroRunState,
} from '../utils/daglatroEngine';
import {
  createInitialExpeditionState,
  sanitizeExpeditionBoardState,
  type ExpeditionBoardState,
} from '../utils/expeditionLogic';
import {
  createEmptyMenuFunStats,
  createEmptySocialSnapshot,
  createInitialCollectorState,
  getNextGoldenEventTokenTarget,
} from '../utils/gameLogic';
import {
  isManualPerformanceModeEnabled,
  setManualPerformanceModeEnabled,
} from '../utils/hardwareAcceleration';
import type { FullGameSavePayload } from '../utils/saveCodec';
import { normalizeShowcaseConfig } from '../utils/showcaseLogic';

const LOCAL_STATE_KEY = 'folio_collector_state_v1';
const THEME_MODE_KEY = 'folio_theme_mode_v1';
const EXPEDITION_STATE_KEY = 'folio_expedition_state_v1';
const SEEN_ALERTS_KEY = 'folio_seen_alerts_v1';
const SEEN_HELP_KEY = 'folio_seen_help_v1';
const CHRISTMAS_EVENT_MODAL_SEEN_KEY = 'folio_christmas_event_seen_v1';
const CHRISTMAS_DAY_GIFT_CLAIMED_YEAR_KEY = 'folio_christmas_day_gift_year_v1';
const TRADE_NAME_KEY = 'folio_trade_display_name_v1';
const TRADE_CLIENT_ID_KEY = 'folio_trade_tab_client_id_v1';
const PACK_COOLDOWN_UNTIL_KEY = 'folio_pack_cooldown_until_v1';
const SOCIAL_AUTH_SECRET_KEY = 'folio_social_auth_secret_v1';
const SOCIAL_FRIENDS_CACHE_KEY = 'folio_social_friends_v1';
const SOCIAL_CHAT_KEY = 'folio_social_chat_v1';
const SOCIAL_EXTRAS_KEY = 'folio_social_extras_v1';
const FRIENDSHIP_HUB_KEY = 'folio_friendship_hub_v1';

export type ThemeMode = 'light' | 'dark';

export interface SeenAlertsState {
  marketIds: string[];
  fusionIds: string[];
}

export function loadSeenHelpSections(): string[] {
  try {
    const raw = localStorage.getItem(SEEN_HELP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function saveSeenHelpSections(sections: string[]): void {
  try {
    localStorage.setItem(SEEN_HELP_KEY, JSON.stringify(sections));
  } catch {
    // Ignore storage issues
  }
}

export function loadChristmasEventModalSeen(): boolean {
  try {
    return localStorage.getItem(CHRISTMAS_EVENT_MODAL_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveChristmasEventModalSeen(seen: boolean): void {
  try {
    if (seen) {
      localStorage.setItem(CHRISTMAS_EVENT_MODAL_SEEN_KEY, '1');
    } else {
      localStorage.removeItem(CHRISTMAS_EVENT_MODAL_SEEN_KEY);
    }
  } catch {
    // Ignore storage issues
  }
}

export function loadChristmasDayGiftClaimedYear(): number | null {
  try {
    const raw = localStorage.getItem(CHRISTMAS_DAY_GIFT_CLAIMED_YEAR_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : null;
  } catch {
    return null;
  }
}

export function saveChristmasDayGiftClaimedYear(year: number | null): void {
  try {
    if (year === null || !Number.isFinite(year)) {
      localStorage.removeItem(CHRISTMAS_DAY_GIFT_CLAIMED_YEAR_KEY);
    } else {
      localStorage.setItem(CHRISTMAS_DAY_GIFT_CLAIMED_YEAR_KEY, String(Math.floor(year)));
    }
  } catch {
    // Ignore storage issues
  }
}

export function loadSeenAlerts(): SeenAlertsState {
  try {
    const raw = localStorage.getItem(SEEN_ALERTS_KEY);
    if (!raw) return { marketIds: [], fusionIds: [] };
    const parsed = JSON.parse(raw) as Partial<SeenAlertsState> | null;
    return {
      marketIds: Array.isArray(parsed?.marketIds) ? parsed.marketIds.map(String) : [],
      fusionIds: Array.isArray(parsed?.fusionIds) ? parsed.fusionIds.map(String) : [],
    };
  } catch {
    return { marketIds: [], fusionIds: [] };
  }
}

export function saveSeenAlerts(alerts: SeenAlertsState): void {
  try {
    localStorage.setItem(SEEN_ALERTS_KEY, JSON.stringify(alerts));
  } catch {
    // Ignore storage issues
  }
}

export function getOrCreateTradeClientId(): string {
  try {
    const existing = sessionStorage.getItem(TRADE_CLIENT_ID_KEY);
    if (existing) return existing;
    const next = `cli_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem(TRADE_CLIENT_ID_KEY, next);
    return next;
  } catch {
    return `cli_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
}

export function loadTradeDisplayName(): string {
  try {
    const raw = localStorage.getItem(TRADE_NAME_KEY);
    return raw?.trim() || 'Coleccionista';
  } catch {
    return 'Coleccionista';
  }
}

export function saveTradeDisplayName(name: string): void {
  try {
    localStorage.setItem(TRADE_NAME_KEY, name.trim().slice(0, 32) || 'Coleccionista');
  } catch {
    // Ignore storage issues
  }
}

export function getOrCreateSocialAuthSecret(): string {
  try {
    const existing = localStorage.getItem(SOCIAL_AUTH_SECRET_KEY);
    if (existing && existing.length >= 16) return existing;
    const bytes = new Uint8Array(18);
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    const secret = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(SOCIAL_AUTH_SECRET_KEY, secret);
    return secret;
  } catch {
    return `sec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}`;
  }
}

export function loadCachedSocialFriends<T>(): T[] {
  try {
    const raw = localStorage.getItem(SOCIAL_FRIENDS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function saveCachedSocialFriends<T>(friends: T[]): void {
  try {
    localStorage.setItem(SOCIAL_FRIENDS_CACHE_KEY, JSON.stringify(friends));
  } catch {
    // Ignore storage issues
  }
}

export function loadChatHistory<T>(): Record<string, T[]> {
  try {
    const raw = localStorage.getItem(SOCIAL_CHAT_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, T[]>)
      : {};
  } catch {
    return {};
  }
}

export function saveChatHistory<T>(history: Record<string, T[]>): void {
  try {
    localStorage.setItem(SOCIAL_CHAT_KEY, JSON.stringify(history));
  } catch {
    // Ignore storage issues
  }
}

export function loadSocialExtras<T>(fallback: T): T {
  try {
    const raw = localStorage.getItem(SOCIAL_EXTRAS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? ({ ...fallback, ...parsed } as T)
      : fallback;
  } catch {
    return fallback;
  }
}

export function saveSocialExtras<T>(data: T): void {
  try {
    localStorage.setItem(SOCIAL_EXTRAS_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage issues
  }
}

export function loadFriendshipHub<T>(fallback: T): T {
  try {
    const raw = localStorage.getItem(FRIENDSHIP_HUB_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? ({ ...fallback, ...parsed } as T)
      : fallback;
  } catch {
    return fallback;
  }
}

export function saveFriendshipHub<T>(data: T): void {
  try {
    localStorage.setItem(FRIENDSHIP_HUB_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage issues
  }
}

export function loadThemeMode(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_MODE_KEY);
    return raw === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveThemeMode(mode: ThemeMode): void {
  try {
    localStorage.setItem(THEME_MODE_KEY, mode);
  } catch {
    // Ignore storage issues
  }
}

export function loadExpeditionState<T>(createFallback: () => T): T {
  try {
    const raw = localStorage.getItem(EXPEDITION_STATE_KEY);
    if (!raw) {
      const initial = createFallback();
      saveExpeditionState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<T> | null;
    if (!parsed || typeof parsed !== 'object') {
      const initial = createFallback();
      saveExpeditionState(initial);
      return initial;
    }
    return { ...createFallback(), ...parsed };
  } catch {
    return createFallback();
  }
}

export function saveExpeditionState<T>(expState: T): void {
  try {
    localStorage.setItem(EXPEDITION_STATE_KEY, JSON.stringify(expState));
  } catch {
    // Ignore storage issues
  }
}

function safeNonNegNum(val: unknown, fallback = 0): number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0 ? val : fallback;
}

function sanitizeOwnedCards(rawCards: unknown, fallbackCards: OwnedCardInstance[]): OwnedCardInstance[] {
  if (!Array.isArray(rawCards)) return fallbackCards;
  const out: OwnedCardInstance[] = [];
  for (let i = 0; i < rawCards.length; i++) {
    const raw = rawCards[i] as Partial<OwnedCardInstance> | null | undefined;
    if (!raw || typeof raw !== 'object') continue;
    if (typeof raw.cardId !== 'string') continue;
    const def = CARD_MAP[raw.cardId];
    if (!def) continue;
    if (typeof raw.instanceId !== 'string' || !raw.instanceId) continue;
    const finishId: FinishId =
      typeof raw.finishId === 'string' && raw.finishId in FINISH_MAP
        ? (raw.finishId as FinishId)
        : def.defaultFinishId in FINISH_MAP
          ? def.defaultFinishId
          : 'matte';
    const serial =
      typeof raw.serial === 'number' && Number.isFinite(raw.serial) && raw.serial >= 1
        ? Math.floor(raw.serial)
        : 1;
    const pulledAt = typeof raw.pulledAt === 'string' && raw.pulledAt ? raw.pulledAt : new Date().toISOString();
    out.push({
      instanceId: raw.instanceId,
      cardId: raw.cardId,
      finishId,
      serial,
      pulledAt,
    });
  }
  return out;
}

export function normalizeCollectorState(parsed: Partial<CollectorState>): CollectorState {
  const fallback = createInitialCollectorState();
  const resolvedCards = sanitizeOwnedCards(parsed.cards, fallback.cards);
  const rawSlots =
    parsed.albumSlots && typeof parsed.albumSlots === 'object'
      ? parsed.albumSlots
      : fallback.albumSlots;
  const parsedPacksOpened = safeNonNegNum(parsed.packsOpened, 0);
  const hasOwnedBalatro = resolvedCards.some((c) => CARD_MAP[c.cardId]?.series === 'Balatro');
  const balatroUnlocked =
    typeof parsed.balatroUnlocked === 'boolean'
      ? parsed.balatroUnlocked || hasOwnedBalatro
      : hasOwnedBalatro;
  const jimboBaselinePacks =
    typeof parsed.jimboBaselinePacks === 'number' && Number.isFinite(parsed.jimboBaselinePacks)
      ? Math.max(0, parsed.jimboBaselinePacks)
      : !balatroUnlocked && parsed.balatroUnlocked === undefined && parsedPacksOpened >= 20
      ? parsedPacksOpened
      : null;

  const unlockedBalatroJokerSet = new Set<string>();
  if (Array.isArray(parsed.unlockedBalatroJokerIds)) {
    for (const rawId of parsed.unlockedBalatroJokerIds) {
      const id = String(rawId);
      if (CARD_MAP[id]?.series === 'Balatro') {
        unlockedBalatroJokerSet.add(id);
      }
    }
  }
  for (const c of resolvedCards) {
    if (CARD_MAP[c.cardId]?.series === 'Balatro') {
      unlockedBalatroJokerSet.add(c.cardId);
    }
  }

  const sanitizedPacksByType: CollectorState['packsOpenedByType'] = {};
  if (parsed.packsOpenedByType && typeof parsed.packsOpenedByType === 'object') {
    for (const [k, v] of Object.entries(parsed.packsOpenedByType)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        (sanitizedPacksByType as Record<string, number>)[k] = Math.floor(v);
      }
    }
  }

  const resolvedTokensFound = safeNonNegNum(parsed.tokensFound, 0);
  const resolvedGoldenNextTokens = getNextGoldenEventTokenTarget(resolvedTokensFound, {
    savedNextTokens: parsed.goldenEventNextTokens,
    hasGoldenFinishCard: resolvedCards.some((c) => c.finishId === 'oro-macizo'),
  });

  return {
    ...fallback,
    ...parsed,
    coins: safeNonNegNum(parsed.coins, fallback.coins),
    packsOpened: parsedPacksOpened,
    tradesCompleted: safeNonNegNum(parsed.tradesCompleted, 0),
    duplicatesSold: safeNonNegNum(parsed.duplicatesSold, 0),
    dailyStreak: safeNonNegNum(parsed.dailyStreak, 0),
    lastDailyClaim: typeof parsed.lastDailyClaim === 'string' ? parsed.lastDailyClaim : '',
    cards: resolvedCards,
    albumSlots: migrateAlbumSlots(rawSlots, resolvedCards),
    showcaseSlots: Array.isArray(parsed.showcaseSlots)
      ? parsed.showcaseSlots.filter((s): s is string => typeof s === 'string' && s.length > 0)
      : fallback.showcaseSlots,
    showcaseConfig:
      parsed.showcaseConfig && typeof parsed.showcaseConfig === 'object'
        ? normalizeShowcaseConfig(parsed.showcaseConfig, Array.isArray(parsed.showcaseSlots) ? parsed.showcaseSlots : fallback.showcaseSlots)
        : undefined,
    unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
      ? Array.from(new Set(parsed.unlockedAchievements.map(String)))
      : [],
    claimedAchievements: Array.isArray(parsed.claimedAchievements)
      ? Array.from(new Set(parsed.claimedAchievements.map(String)))
      : [],
    claimedBookRewards: Array.isArray(parsed.claimedBookRewards)
      ? Array.from(new Set(parsed.claimedBookRewards.map(String)))
      : [],
    inspectedWildcard: Boolean(parsed.inspectedWildcard),
    deepInspectUsed: Boolean(parsed.deepInspectUsed),
    tokensFound: resolvedTokensFound,
    goldenEventNextTokens: resolvedGoldenNextTokens,
    wildcardFinishesTested: Array.isArray(parsed.wildcardFinishesTested)
      ? Array.from(
          new Set(
            parsed.wildcardFinishesTested
              .map(String)
              .filter((fid): fid is FinishId => fid in FINISH_MAP)
          )
        )
      : [],
    inspectorLightFlickered: Boolean(parsed.inspectorLightFlickered),
    forensicModeUsed: Boolean(parsed.forensicModeUsed),
    inspectorFlipFidgetUsed: Boolean(parsed.inspectorFlipFidgetUsed),
    expeditionsCompleted: safeNonNegNum(parsed.expeditionsCompleted, 0),
    fusionsCompleted: safeNonNegNum(parsed.fusionsCompleted, 0),
    prodigiousFusionsCompleted: safeNonNegNum(parsed.prodigiousFusionsCompleted, 0),
    grantedMilestoneCards: Array.isArray(parsed.grantedMilestoneCards)
      ? Array.from(new Set(parsed.grantedMilestoneCards.map(String)))
      : [],
    arenaWins: safeNonNegNum(parsed.arenaWins, 0),
    arenaTowerRecord: safeNonNegNum(parsed.arenaTowerRecord, 0),
    arenaClaimedCups: Array.isArray(parsed.arenaClaimedCups)
      ? Array.from(new Set(parsed.arenaClaimedCups.map(String)))
      : [],
    arenaTutorialCompleted: Boolean(parsed.arenaTutorialCompleted),
    daglatroTutorialCompleted: Boolean(parsed.daglatroTutorialCompleted),
    daglatroMusicPromptSeen: Boolean(parsed.daglatroMusicPromptSeen),
    daglatroMusicEnabled: Boolean(parsed.daglatroMusicEnabled),
    jimboBalatroIntroSeen: Boolean(parsed.jimboBalatroIntroSeen),
    balatroUnlocked,
    jimboBaselinePacks,
    unlockedBalatroJokerIds: Array.from(unlockedBalatroJokerSet).sort(),
    packsOpenedByType: sanitizedPacksByType,
    marketLockedKeys: Array.isArray(parsed.marketLockedKeys)
      ? Array.from(new Set(parsed.marketLockedKeys.map(String)))
      : [],
    seenFeatureUnlocks: Array.isArray(parsed.seenFeatureUnlocks)
      ? Array.from(new Set(parsed.seenFeatureUnlocks.map(String).filter(Boolean)))
      : [],
    daglatroStats: sanitizeDaglatroStats(parsed.daglatroStats),
    socialSnapshot:
      parsed.socialSnapshot && typeof parsed.socialSnapshot === 'object'
        ? {
            friendsCount: safeNonNegNum(parsed.socialSnapshot.friendsCount, 0),
            friendGiftsSent: safeNonNegNum(parsed.socialSnapshot.friendGiftsSent, 0),
            friendGiftsOpened: safeNonNegNum(parsed.socialSnapshot.friendGiftsOpened, 0),
            maxGiftStreak: safeNonNegNum(parsed.socialSnapshot.maxGiftStreak, 0),
            guestbookNotesSent: safeNonNegNum(parsed.socialSnapshot.guestbookNotesSent, 0),
            reactionsSentTotal: safeNonNegNum(parsed.socialSnapshot.reactionsSentTotal, 0),
            exploreCount: safeNonNegNum(parsed.socialSnapshot.exploreCount, 0),
            coopCardsCount: safeNonNegNum(parsed.socialSnapshot.coopCardsCount, 0),
            missionsClaimedCount: safeNonNegNum(parsed.socialSnapshot.missionsClaimedCount, 0),
            sealsStampedCount: safeNonNegNum(parsed.socialSnapshot.sealsStampedCount, 0),
          }
        : createEmptySocialSnapshot(),
    menuFunStats:
      parsed.menuFunStats && typeof parsed.menuFunStats === 'object'
        ? {
            themeToggleCount: safeNonNegNum(parsed.menuFunStats.themeToggleCount, 0),
            muteToggleCount: safeNonNegNum(parsed.menuFunStats.muteToggleCount, 0),
            logoBoopCount: safeNonNegNum(parsed.menuFunStats.logoBoopCount, 0),
            versionHistoryRead: Boolean(parsed.menuFunStats.versionHistoryRead),
            versionBackdropViewed: Boolean(parsed.menuFunStats.versionBackdropViewed),
            navTabsVisited: Array.isArray(parsed.menuFunStats.navTabsVisited)
              ? Array.from(new Set(parsed.menuFunStats.navTabsVisited.map(String).filter(Boolean)))
              : [],
            rapidNavBestCount: safeNonNegNum(parsed.menuFunStats.rapidNavBestCount, 0),
            creditsReadCount: safeNonNegNum(parsed.menuFunStats.creditsReadCount, 0),
            helpOpenedCount: safeNonNegNum(parsed.menuFunStats.helpOpenedCount, 0),
            everBrokeAfterPacks: Boolean(parsed.menuFunStats.everBrokeAfterPacks),
            multiPackUsed: Boolean(parsed.menuFunStats.multiPackUsed),
          }
        : createEmptyMenuFunStats(),
  };
}

export function loadLocalState(): CollectorState {
  try {
    const raw = localStorage.getItem(LOCAL_STATE_KEY);
    if (!raw) {
      const initial = createInitialCollectorState();
      saveLocalState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<CollectorState>;
    return normalizeCollectorState(parsed);
  } catch {
    return createInitialCollectorState();
  }
}

let pendingLocalState: CollectorState | null = null;
let localSaveTimer: ReturnType<typeof setTimeout> | null = null;
let localSaveFlushHooksInstalled = false;

export function saveLocalState(state: CollectorState): void {
  if (localSaveTimer !== null) {
    clearTimeout(localSaveTimer);
    localSaveTimer = null;
  }
  pendingLocalState = null;
  try {
    localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues in restricted environments
  }
}

export function flushLocalStateSave(): void {
  if (localSaveTimer !== null) {
    clearTimeout(localSaveTimer);
    localSaveTimer = null;
  }
  if (!pendingLocalState) return;
  const toSave = pendingLocalState;
  pendingLocalState = null;
  try {
    localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(toSave));
  } catch {
    // Ignore storage quota issues in restricted environments
  }
}

function ensureLocalSaveFlushHooks(): void {
  if (localSaveFlushHooksInstalled || typeof window === 'undefined') return;
  localSaveFlushHooksInstalled = true;
  window.addEventListener('pagehide', flushLocalStateSave);
  window.addEventListener('beforeunload', flushLocalStateSave);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        flushLocalStateSave();
      }
    });
  }
}

export function scheduleLocalStateSave(state: CollectorState, delayMs = 180): void {
  ensureLocalSaveFlushHooks();
  pendingLocalState = state;
  if (localSaveTimer !== null) return;
  localSaveTimer = setTimeout(() => {
    flushLocalStateSave();
  }, delayMs);
}

const DAGLATRO_PROFILE_KEY = 'folio_daglatro_profile_v1';
const DAGLATRO_RUN_KEY = 'folio_daglatro_run_v1';
const GOLDEN_EVENT_ENDS_AT_KEY = 'folio_golden_event_ends_v1';
const GOLDEN_EVENT_EXTENSIONS_KEY = 'folio_golden_event_ext_v1';
const SANTA_EVENT_ENDS_AT_KEY = 'folio_santa_event_ends_v1';

export function loadGoldenEventEndsAt(): number | null {
  try {
    const raw = localStorage.getItem(GOLDEN_EVENT_ENDS_AT_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= Date.now()) {
      localStorage.removeItem(GOLDEN_EVENT_ENDS_AT_KEY);
      localStorage.removeItem(GOLDEN_EVENT_EXTENSIONS_KEY);
      return null;
    }
    return Math.floor(parsed);
  } catch {
    return null;
  }
}

export function saveGoldenEventEndsAt(endsAt: number | null): void {
  try {
    if (endsAt === null || !Number.isFinite(endsAt) || endsAt <= Date.now()) {
      localStorage.removeItem(GOLDEN_EVENT_ENDS_AT_KEY);
      localStorage.removeItem(GOLDEN_EVENT_EXTENSIONS_KEY);
      return;
    }
    localStorage.setItem(GOLDEN_EVENT_ENDS_AT_KEY, String(Math.floor(endsAt)));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadGoldenEventExtensions(): number {
  try {
    if (loadGoldenEventEndsAt() === null) return 0;
    const raw = localStorage.getItem(GOLDEN_EVENT_EXTENSIONS_KEY);
    if (!raw) return 0;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    return Math.min(3, Math.floor(parsed));
  } catch {
    return 0;
  }
}

export function saveGoldenEventExtensions(count: number): void {
  try {
    const normalized = Number.isFinite(count) ? Math.max(0, Math.min(3, Math.floor(count))) : 0;
    if (normalized <= 0) {
      localStorage.removeItem(GOLDEN_EVENT_EXTENSIONS_KEY);
      return;
    }
    localStorage.setItem(GOLDEN_EVENT_EXTENSIONS_KEY, String(normalized));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadSantaEventEndsAt(): number | null {
  try {
    const raw = localStorage.getItem(SANTA_EVENT_ENDS_AT_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= Date.now()) {
      localStorage.removeItem(SANTA_EVENT_ENDS_AT_KEY);
      return null;
    }
    return Math.floor(parsed);
  } catch {
    return null;
  }
}

export function saveSantaEventEndsAt(endsAt: number | null): void {
  try {
    if (endsAt === null || !Number.isFinite(endsAt) || endsAt <= Date.now()) {
      localStorage.removeItem(SANTA_EVENT_ENDS_AT_KEY);
      return;
    }
    localStorage.setItem(SANTA_EVENT_ENDS_AT_KEY, String(Math.floor(endsAt)));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadPackCooldownUntil(): number {
  try {
    const raw = localStorage.getItem(PACK_COOLDOWN_UNTIL_KEY);
    if (!raw) return 0;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= Date.now()) {
      localStorage.removeItem(PACK_COOLDOWN_UNTIL_KEY);
      return 0;
    }
    return Math.floor(parsed);
  } catch {
    return 0;
  }
}

export function savePackCooldownUntil(endsAt: number): void {
  try {
    if (!Number.isFinite(endsAt) || endsAt <= Date.now()) {
      localStorage.removeItem(PACK_COOLDOWN_UNTIL_KEY);
      return;
    }
    localStorage.setItem(PACK_COOLDOWN_UNTIL_KEY, String(Math.floor(endsAt)));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadDaglatroProfile<T>(createFallback: () => T): T {
  try {
    const raw = localStorage.getItem(DAGLATRO_PROFILE_KEY);
    if (!raw) return createFallback();
    const parsed = JSON.parse(raw) as Partial<T> | null;
    if (!parsed || typeof parsed !== 'object') return createFallback();
    return { ...createFallback(), ...parsed };
  } catch {
    return createFallback();
  }
}

export function saveDaglatroProfile<T>(profile: T): void {
  try {
    localStorage.setItem(DAGLATRO_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadDaglatroRun<T>(): T | null {
  try {
    const raw = localStorage.getItem(DAGLATRO_RUN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as T | null;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function saveDaglatroRun<T>(run: T | null): void {
  try {
    if (!run) {
      localStorage.removeItem(DAGLATRO_RUN_KEY);
      return;
    }
    localStorage.setItem(DAGLATRO_RUN_KEY, JSON.stringify(run));
  } catch {
    // Ignore storage quota issues
  }
}

export function clearAllLocalData(): void {
  try {
    localStorage.removeItem(LOCAL_STATE_KEY);
    localStorage.removeItem(THEME_MODE_KEY);
    localStorage.removeItem(EXPEDITION_STATE_KEY);
    localStorage.removeItem(SEEN_ALERTS_KEY);
    localStorage.removeItem(SEEN_HELP_KEY);
    localStorage.removeItem(CHRISTMAS_EVENT_MODAL_SEEN_KEY);
    localStorage.removeItem(CHRISTMAS_DAY_GIFT_CLAIMED_YEAR_KEY);
    localStorage.removeItem(TRADE_NAME_KEY);
    localStorage.removeItem(DAGLATRO_PROFILE_KEY);
    localStorage.removeItem(DAGLATRO_RUN_KEY);
    localStorage.removeItem(GOLDEN_EVENT_ENDS_AT_KEY);
    localStorage.removeItem(GOLDEN_EVENT_EXTENSIONS_KEY);
    localStorage.removeItem(SANTA_EVENT_ENDS_AT_KEY);
    localStorage.removeItem(PACK_COOLDOWN_UNTIL_KEY);
    localStorage.removeItem('folio_daglatro_music_v1');
    localStorage.removeItem('folio_performance_mode_v1');
    localStorage.removeItem(SOCIAL_AUTH_SECRET_KEY);
    localStorage.removeItem(SOCIAL_FRIENDS_CACHE_KEY);
    localStorage.removeItem(SOCIAL_CHAT_KEY);
    localStorage.removeItem(SOCIAL_EXTRAS_KEY);
    localStorage.removeItem(FRIENDSHIP_HUB_KEY);
  } catch {
    // Ignore storage issues
  }
  try {
    sessionStorage.removeItem(TRADE_CLIENT_ID_KEY);
  } catch {
    // Ignore storage issues
  }
}

export interface LiveGameStateOverrides {
  collector?: CollectorState;
  expedition?: ExpeditionBoardState;
  seenAlerts?: SeenAlertsState;
  seenHelpSections?: string[];
  themeMode?: ThemeMode;
  performanceMode?: boolean;
}

export function captureAllGameSaveData(
  overrides: LiveGameStateOverrides = {}
): FullGameSavePayload {
  const collector = normalizeCollectorState(overrides.collector ?? loadLocalState());
  const expedition = sanitizeExpeditionBoardState(
    overrides.expedition ?? loadExpeditionState(() => createInitialExpeditionState())
  );
  const daglatroProfile = loadDaglatroProfile<DaglatroProfileState>(() =>
    createDefaultDaglatroProfile()
  );
  const daglatroRun = loadDaglatroRun<DaglatroRunState>();
  const seenAlerts = overrides.seenAlerts ?? loadSeenAlerts();
  const seenHelpSections = overrides.seenHelpSections ?? loadSeenHelpSections();
  const tradeDisplayName = loadTradeDisplayName();
  const themeMode = overrides.themeMode ?? loadThemeMode();
  const performanceMode = overrides.performanceMode ?? isManualPerformanceModeEnabled();

  return {
    collector,
    expedition,
    daglatroProfile,
    daglatroRun,
    seenAlerts,
    seenHelpSections,
    tradeDisplayName,
    themeMode,
    performanceMode,
  };
}

export function restoreAllGameSaveData(payload: FullGameSavePayload): FullGameSavePayload {
  const normalizedCollector = normalizeCollectorState(payload.collector);
  const normalizedExpedition = sanitizeExpeditionBoardState(payload.expedition);
  const defaultProfile = createDefaultDaglatroProfile();
  const normalizedProfile: DaglatroProfileState = {
    discoveredJokerIds: Array.isArray(payload.daglatroProfile?.discoveredJokerIds)
      ? payload.daglatroProfile.discoveredJokerIds.map(String)
      : defaultProfile.discoveredJokerIds,
    runsPlayed:
      typeof payload.daglatroProfile?.runsPlayed === 'number'
        ? payload.daglatroProfile.runsPlayed
        : defaultProfile.runsPlayed,
    runsWon:
      typeof payload.daglatroProfile?.runsWon === 'number'
        ? payload.daglatroProfile.runsWon
        : defaultProfile.runsWon,
    bestScore:
      typeof payload.daglatroProfile?.bestScore === 'number'
        ? payload.daglatroProfile.bestScore
        : defaultProfile.bestScore,
    highestAnte:
      typeof payload.daglatroProfile?.highestAnte === 'number'
        ? payload.daglatroProfile.highestAnte
        : defaultProfile.highestAnte,
  };
  const normalizedRun = payload.daglatroRun ? sanitizeDaglatroRun(payload.daglatroRun) : null;
  const normalizedAlerts: SeenAlertsState = {
    marketIds: Array.isArray(payload.seenAlerts?.marketIds)
      ? payload.seenAlerts.marketIds.map(String)
      : [],
    fusionIds: Array.isArray(payload.seenAlerts?.fusionIds)
      ? payload.seenAlerts.fusionIds.map(String)
      : [],
  };
  const normalizedHelp = Array.isArray(payload.seenHelpSections)
    ? payload.seenHelpSections.map(String)
    : [];
  const normalizedTradeName = (payload.tradeDisplayName || '').trim().slice(0, 32) || 'Coleccionista';
  const normalizedTheme: ThemeMode = payload.themeMode === 'dark' ? 'dark' : 'light';
  const normalizedPerf = Boolean(payload.performanceMode);

  saveLocalState(normalizedCollector);
  saveExpeditionState(normalizedExpedition);
  saveDaglatroProfile(normalizedProfile);
  saveDaglatroRun(normalizedRun);
  saveSeenAlerts(normalizedAlerts);
  saveSeenHelpSections(normalizedHelp);
  saveTradeDisplayName(normalizedTradeName);
  saveThemeMode(normalizedTheme);
  setManualPerformanceModeEnabled(normalizedPerf);

  return {
    collector: normalizedCollector,
    expedition: normalizedExpedition,
    daglatroProfile: normalizedProfile,
    daglatroRun: normalizedRun,
    seenAlerts: normalizedAlerts,
    seenHelpSections: normalizedHelp,
    tradeDisplayName: normalizedTradeName,
    themeMode: normalizedTheme,
    performanceMode: normalizedPerf,
  };
}

const CLOUD_SYNC_META_KEY = 'folio_cloud_sync_meta_v1';
const CLOUD_UNDO_BACKUP_KEY = 'folio_cloud_undo_backup_v1';

export interface StoredCloudSyncMeta {
  accountKey: string;
  deviceLabel: string;
  autoSync: boolean;
  lastSyncedRev: number;
  lastSyncedHash: string;
  lastSyncedAt: number;
  lastKnownLocalHash: string;
}

export function loadCloudSyncMeta(): StoredCloudSyncMeta | null {
  try {
    const raw = localStorage.getItem(CLOUD_SYNC_META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredCloudSyncMeta> | null;
    if (!parsed || typeof parsed.accountKey !== 'string' || !parsed.accountKey) return null;
    return {
      accountKey: parsed.accountKey,
      deviceLabel: typeof parsed.deviceLabel === 'string' && parsed.deviceLabel.trim()
        ? parsed.deviceLabel.trim().slice(0, 40)
        : 'Dispositivo',
      autoSync: parsed.autoSync !== false,
      lastSyncedRev: typeof parsed.lastSyncedRev === 'number' && Number.isFinite(parsed.lastSyncedRev)
        ? Math.max(0, Math.floor(parsed.lastSyncedRev))
        : 0,
      lastSyncedHash: typeof parsed.lastSyncedHash === 'string' ? parsed.lastSyncedHash : '',
      lastSyncedAt: typeof parsed.lastSyncedAt === 'number' && Number.isFinite(parsed.lastSyncedAt)
        ? parsed.lastSyncedAt
        : 0,
      lastKnownLocalHash: typeof parsed.lastKnownLocalHash === 'string' ? parsed.lastKnownLocalHash : '',
    };
  } catch {
    return null;
  }
}

export function saveCloudSyncMeta(meta: StoredCloudSyncMeta | null): void {
  try {
    if (!meta) {
      localStorage.removeItem(CLOUD_SYNC_META_KEY);
    } else {
      localStorage.setItem(CLOUD_SYNC_META_KEY, JSON.stringify(meta));
    }
  } catch {
    // Ignore storage issues
  }
}

export function setSocialAuthSecret(secret: string): void {
  try {
    if (secret && secret.length >= 16) {
      localStorage.setItem(SOCIAL_AUTH_SECRET_KEY, secret);
    }
  } catch {
    // Ignore storage issues
  }
}

export function captureCloudSocialBundle(): {
  socialAuthSecret: string;
  friendsCache: unknown[];
  chatHistory: Record<string, unknown[]>;
  socialExtras: Record<string, unknown> | null;
  friendshipHub: Record<string, unknown> | null;
} {
  return {
    socialAuthSecret: getOrCreateSocialAuthSecret(),
    friendsCache: loadCachedSocialFriends<unknown>(),
    chatHistory: loadChatHistory<unknown>(),
    socialExtras: loadSocialExtras<Record<string, unknown> | null>(null),
    friendshipHub: loadFriendshipHub<Record<string, unknown> | null>(null),
  };
}

export function restoreCloudSocialBundle(bundle: {
  socialAuthSecret: string;
  friendsCache: unknown[];
  chatHistory: Record<string, unknown[]>;
  socialExtras: Record<string, unknown> | null;
  friendshipHub: Record<string, unknown> | null;
}): void {
  if (bundle.socialAuthSecret && bundle.socialAuthSecret.length >= 16) {
    setSocialAuthSecret(bundle.socialAuthSecret);
  }
  saveCachedSocialFriends(Array.isArray(bundle.friendsCache) ? bundle.friendsCache : []);
  saveChatHistory(
    bundle.chatHistory && typeof bundle.chatHistory === 'object' ? bundle.chatHistory : {}
  );
  if (bundle.socialExtras && typeof bundle.socialExtras === 'object') {
    saveSocialExtras(bundle.socialExtras);
  }
  if (bundle.friendshipHub && typeof bundle.friendshipHub === 'object') {
    saveFriendshipHub(bundle.friendshipHub);
  }
}

export interface CloudUndoBackupRecord {
  savedAt: number;
  label: string;
  payload: FullGameSavePayload;
  social: ReturnType<typeof captureCloudSocialBundle>;
}

export function saveCloudUndoBackup(record: CloudUndoBackupRecord | null): void {
  try {
    if (!record) {
      localStorage.removeItem(CLOUD_UNDO_BACKUP_KEY);
      return;
    }
    localStorage.setItem(CLOUD_UNDO_BACKUP_KEY, JSON.stringify(record));
  } catch {
    // Ignore quota issues silently
  }
}

export function loadCloudUndoBackup(): CloudUndoBackupRecord | null {
  try {
    const raw = localStorage.getItem(CLOUD_UNDO_BACKUP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CloudUndoBackupRecord | null;
    if (!parsed || !parsed.payload || !parsed.social) return null;
    return parsed;
  } catch {
    return null;
  }
}



