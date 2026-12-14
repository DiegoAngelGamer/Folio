import { CARD_MAP } from '../data/catalog';
import type { CollectorState } from '../types/cards';
import { migrateAlbumSlots } from '../utils/bookLogic';
import {
  createDefaultDaglatroProfile,
  type DaglatroProfileState,
  type DaglatroRunState,
} from '../utils/daglatroEngine';
import {
  createInitialExpeditionState,
  sanitizeExpeditionBoardState,
  type ExpeditionBoardState,
} from '../utils/expeditionLogic';
import { createInitialCollectorState } from '../utils/gameLogic';
import {
  isManualPerformanceModeEnabled,
  setManualPerformanceModeEnabled,
} from '../utils/hardwareAcceleration';
import type { FullGameSavePayload } from '../utils/saveCodec';

const LOCAL_STATE_KEY = 'folio_collector_state_v1';
const THEME_MODE_KEY = 'folio_theme_mode_v1';
const EXPEDITION_STATE_KEY = 'folio_expedition_state_v1';
const SEEN_ALERTS_KEY = 'folio_seen_alerts_v1';
const SEEN_HELP_KEY = 'folio_seen_help_v1';
const TRADE_NAME_KEY = 'folio_trade_display_name_v1';
const TRADE_CLIENT_ID_KEY = 'folio_trade_tab_client_id_v1';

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

export function normalizeCollectorState(parsed: Partial<CollectorState>): CollectorState {
  const fallback = createInitialCollectorState();
  const resolvedCards = Array.isArray(parsed.cards) ? parsed.cards : fallback.cards;
  const rawSlots =
    parsed.albumSlots && typeof parsed.albumSlots === 'object'
      ? parsed.albumSlots
      : fallback.albumSlots;
  const parsedPacksOpened =
    typeof parsed.packsOpened === 'number' && Number.isFinite(parsed.packsOpened)
      ? Math.max(0, parsed.packsOpened)
      : 0;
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

  return {
    ...fallback,
    ...parsed,
    cards: resolvedCards,
    albumSlots: migrateAlbumSlots(rawSlots, resolvedCards),
    showcaseSlots: Array.isArray(parsed.showcaseSlots) ? parsed.showcaseSlots : fallback.showcaseSlots,
    unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
    claimedAchievements: Array.isArray(parsed.claimedAchievements) ? parsed.claimedAchievements : [],
    claimedBookRewards: Array.isArray(parsed.claimedBookRewards) ? parsed.claimedBookRewards : [],
    deepInspectUsed: Boolean(parsed.deepInspectUsed),
    tokensFound: typeof parsed.tokensFound === 'number' ? parsed.tokensFound : 0,
    wildcardFinishesTested: Array.isArray(parsed.wildcardFinishesTested) ? parsed.wildcardFinishesTested : [],
    inspectorLightFlickered: Boolean(parsed.inspectorLightFlickered),
    forensicModeUsed: Boolean(parsed.forensicModeUsed),
    inspectorFlipFidgetUsed: Boolean(parsed.inspectorFlipFidgetUsed),
    expeditionsCompleted:
      typeof parsed.expeditionsCompleted === 'number' ? parsed.expeditionsCompleted : 0,
    fusionsCompleted: typeof parsed.fusionsCompleted === 'number' ? parsed.fusionsCompleted : 0,
    prodigiousFusionsCompleted:
      typeof parsed.prodigiousFusionsCompleted === 'number' ? parsed.prodigiousFusionsCompleted : 0,
    grantedMilestoneCards: Array.isArray(parsed.grantedMilestoneCards)
      ? parsed.grantedMilestoneCards.map(String)
      : [],
    arenaWins: typeof parsed.arenaWins === 'number' ? parsed.arenaWins : 0,
    arenaTowerRecord: typeof parsed.arenaTowerRecord === 'number' ? parsed.arenaTowerRecord : 0,
    arenaClaimedCups: Array.isArray(parsed.arenaClaimedCups)
      ? parsed.arenaClaimedCups.map(String)
      : [],
    arenaTutorialCompleted: Boolean(parsed.arenaTutorialCompleted),
    daglatroTutorialCompleted: Boolean(parsed.daglatroTutorialCompleted),
    daglatroMusicPromptSeen: Boolean(parsed.daglatroMusicPromptSeen),
    daglatroMusicEnabled: Boolean(parsed.daglatroMusicEnabled),
    jimboBalatroIntroSeen: Boolean(parsed.jimboBalatroIntroSeen),
    balatroUnlocked,
    jimboBaselinePacks,
    unlockedBalatroJokerIds: Array.from(unlockedBalatroJokerSet).sort(),
    packsOpenedByType:
      parsed.packsOpenedByType && typeof parsed.packsOpenedByType === 'object'
        ? parsed.packsOpenedByType
        : {},
    marketLockedKeys: Array.isArray(parsed.marketLockedKeys)
      ? Array.from(new Set(parsed.marketLockedKeys.map(String)))
      : [],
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

export function saveLocalState(state: CollectorState): void {
  try {
    localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues in restricted environments
  }
}

const DAGLATRO_PROFILE_KEY = 'folio_daglatro_profile_v1';
const DAGLATRO_RUN_KEY = 'folio_daglatro_run_v1';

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
    localStorage.removeItem(TRADE_NAME_KEY);
    localStorage.removeItem(DAGLATRO_PROFILE_KEY);
    localStorage.removeItem(DAGLATRO_RUN_KEY);
    localStorage.removeItem('folio_daglatro_music_v1');
    localStorage.removeItem('folio_performance_mode_v1');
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
  const normalizedRun = payload.daglatroRun ?? null;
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


