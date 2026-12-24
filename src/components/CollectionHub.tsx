import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUpDown, Award, Check, Compass, Filter, Grid, HelpCircle, Layers, Search, Sparkles, Star, X } from 'lucide-react';
import { ACHIEVEMENTS, ALL_COLLECTIBLE_CARDS, CARD_MAP, WILDCARD_CARD } from '../data/catalog';
import { FINISHES, FINISH_MAP, LIMITED_FINISHES, PACKS } from '../data/finishes';
import type { CollectorState, FinishId, OwnedCardInstance, RarityTier } from '../types/cards';
import {
  COLLECTION_RARITY_ORDER,
  COLLECTION_SERIES_OPTIONS,
  computeCollectionFilterCounts,
  getSortedFinishOptions,
  isEventFinish,
  matchesCollectionMultiFilters,
  sortCollectionCards,
  type CollectionSeriesFilterId,
  type CollectionSortMode,
} from '../utils/collectionFilters';
import {
  computeCollectionStats,
  getAchievementCategory,
  getAchievementProgress,
  getUnclaimedAchievements,
  isChristmasEventActive,
  isDaglatroUnlocked,
  type AchievementCategory,
} from '../utils/gameLogic';
import { matchesSeriesFilter, parseSeriesSearchQuery } from '../utils/seriesSearch';
import { getSeriesIcon } from './BookScrollRail';
import { CardSearchInput } from './CardSearchInput';
import { CollectibleCard } from './CollectibleCard';
import { ChamferPanel, DiamondPips, TacticalButton, TacticalOrnamentStrip, TacticalSectionHeader } from './TacticalUI';

interface CollectionHubProps {
  state: CollectorState;
  initialTab?: 'cards' | 'wildcard' | 'stats';
  onInspectCard: (card: OwnedCardInstance) => void;
  onInspectWildcard: (finishId: FinishId) => void;
  onClaimAchievement: (achievementId: string) => void;
  onOpenHelp?: () => void;
}

type CollectionFilterMenu = 'series' | 'rarity' | 'finish' | null;

const RARITY_ACCENT_COLOR: Record<RarityTier, string> = {
  Mítica: '#EAB308',
  'Ultra Rara': '#A855F7',
  Rara: '#0EA5E9',
  Especial: '#F59E0B',
  Estándar: '#94A3B8',
};

const INITIAL_VISIBLE_CARDS = 48;

const ACHIEVEMENT_CATEGORIES: Array<{ id: 'todas' | AchievementCategory; label: string }> = [
  { id: 'todas', label: 'Todas' },
  { id: 'sobres', label: 'Sobres' },
  { id: 'coleccion', label: 'Colección' },
  { id: 'acabados', label: 'Acabados y 360°' },
  { id: 'archivo', label: 'Álbum y Economía' },
  { id: 'social', label: 'Social' },
  { id: 'modos', label: 'Subjuegos' },
  { id: 'humor', label: 'Humor y Secretos' },
];

type AchievementStatusFilter = 'todos' | 'reclamar' | 'pendientes' | 'reclamados';

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const PACK_NAME_MAP: Record<string, string> = PACKS.reduce((acc, pack) => {
  acc[pack.id] = pack.name;
  return acc;
}, {} as Record<string, string>);

interface CollectionCardTileProps {
  card: OwnedCardInstance;
  onInspect: (card: OwnedCardInstance) => void;
}

const CollectionCardTile = memo(function CollectionCardTile({
  card,
  onInspect,
}: CollectionCardTileProps) {
  const def = CARD_MAP[card.cardId];
  const handleClick = useCallback(() => onInspect(card), [onInspect, card]);
  if (!def) return null;
  const finish = FINISH_MAP[card.finishId];
  return (
    <div className="flex flex-col items-center gap-2">
      <CollectibleCard
        card={def}
        finishId={card.finishId}
        serial={card.serial}
        pulledAt={card.pulledAt}
        size="md"
        onClick={handleClick}
      />
      <div className="text-center">
        <p className="text-xs font-medium text-[#111316] dark:text-[#F1F5F9]">{def.title}</p>
        <p className="text-[11px] text-[#525866] dark:text-[#9AA3AF]">
          {finish?.name ?? card.finishId}
          <span aria-hidden="true"> · </span>
          <span className="font-mono-num">#{String(card.serial).padStart(4, '0')}</span>
        </p>
      </div>
    </div>
  );
});

export const CollectionHub = memo(function CollectionHub({
  state,
  initialTab = 'cards',
  onInspectCard,
  onInspectWildcard,
  onClaimAchievement,
  onOpenHelp,
}: CollectionHubProps) {
  const [tab, setTab] = useState<'cards' | 'wildcard' | 'stats'>(initialTab);
  const [sortMode, setSortMode] = useState<CollectionSortMode>('recent');
  const [selectedSeries, setSelectedSeries] = useState<CollectionSeriesFilterId[]>([]);
  const [selectedRarities, setSelectedRarities] = useState<RarityTier[]>([]);
  const [selectedFinishes, setSelectedFinishes] = useState<FinishId[]>([]);
  const [hideEventFinishes, setHideEventFinishes] = useState(false);
  const [openFilterMenu, setOpenFilterMenu] = useState<CollectionFilterMenu>(null);
  const filterBarRef = useRef<HTMLDivElement>(null);
  const [cardSearch, setCardSearch] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(INITIAL_VISIBLE_CARDS);
  const [achCategory, setAchCategory] = useState<'todas' | AchievementCategory>('todas');
  const [achStatus, setAchStatus] = useState<AchievementStatusFilter>('todos');
  const achievementsSectionRef = useRef<HTMLDivElement>(null);

  const handleScrollToAchievements = useCallback(() => {
    achievementsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  useEffect(() => {
    if (!openFilterMenu) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (!filterBarRef.current?.contains(e.target as Node)) {
        setOpenFilterMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenFilterMenu(null);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openFilterMenu]);

  useEffect(() => {
    setVisibleLimit(INITIAL_VISIBLE_CARDS);
  }, [sortMode, selectedSeries, selectedRarities, selectedFinishes, hideEventFinishes, cardSearch]);

  const toggleSeriesFilter = useCallback((seriesId: CollectionSeriesFilterId) => {
    setSelectedSeries((prev) =>
      prev.includes(seriesId) ? prev.filter((id) => id !== seriesId) : [...prev, seriesId]
    );
  }, []);

  const toggleRarityFilter = useCallback((rarity: RarityTier) => {
    setSelectedRarities((prev) =>
      prev.includes(rarity) ? prev.filter((r) => r !== rarity) : [...prev, rarity]
    );
  }, []);

  const toggleFinishFilter = useCallback((finishId: FinishId) => {
    setSelectedFinishes((prev) =>
      prev.includes(finishId) ? prev.filter((id) => id !== finishId) : [...prev, finishId]
    );
  }, []);

  const handleToggleHideEventFinishes = useCallback((checked: boolean) => {
    setHideEventFinishes(checked);
    if (checked) {
      setSelectedFinishes((prev) => prev.filter((id) => !isEventFinish(id)));
    }
  }, []);

  const handleClearCollectionFilters = useCallback(() => {
    setSelectedSeries([]);
    setSelectedRarities([]);
    setSelectedFinishes([]);
    setHideEventFinishes(false);
  }, []);

  const hasAnyCollectionFilter =
    selectedSeries.length > 0 ||
    selectedRarities.length > 0 ||
    selectedFinishes.length > 0 ||
    hideEventFinishes;

  const stats = useMemo(() => computeCollectionStats(state.cards), [state.cards]);
  const isBalatroUnlocked = useMemo(
    () =>
      Boolean(
        state.balatroUnlocked ||
          stats.balatroCount > 0 ||
          state.unlockedAchievements.includes('ach-balatro-jimbo')
      ),
    [state.balatroUnlocked, stats.balatroCount, state.unlockedAchievements]
  );
  const isDaglatroAchUnlocked = useMemo(() => isDaglatroUnlocked(state), [state]);

  const sortedCards = useMemo(
    () => sortCollectionCards(state.cards, sortMode),
    [state.cards, sortMode]
  );

  const filterCounts = useMemo(
    () => computeCollectionFilterCounts(state.cards, hideEventFinishes),
    [state.cards, hideEventFinishes]
  );

  const visibleSeriesOptions = useMemo(
    () => COLLECTION_SERIES_OPTIONS.filter((s) => s.id !== 'Balatro' || isBalatroUnlocked),
    [isBalatroUnlocked]
  );

  const finishOptions = useMemo(
    () => getSortedFinishOptions(hideEventFinishes),
    [hideEventFinishes]
  );

  const parsedCardSearch = useMemo(() => parseSeriesSearchQuery(cardSearch), [cardSearch]);
  const normalizedSearch = useMemo(
    () => normalizeSearchText(parsedCardSearch.textQuery),
    [parsedCardSearch.textQuery]
  );

  const filteredCards = useMemo(() => {
    let result = sortedCards.filter((c) =>
      matchesCollectionMultiFilters(c, {
        seriesIds: selectedSeries,
        rarities: selectedRarities,
        finishIds: selectedFinishes,
        hideEventFinishes,
      })
    );

    if (parsedCardSearch.seriesFilter) {
      result = result.filter((c) =>
        matchesSeriesFilter(CARD_MAP[c.cardId]?.series, parsedCardSearch.seriesFilter)
      );
    }

    if (normalizedSearch) {
      result = result.filter((c) => {
        const def = CARD_MAP[c.cardId];
        if (!def) return false;
        const fin = FINISH_MAP[c.finishId];
        const artistText = (def.artists ?? []).map((a) => a.name).join(' ');
        const haystack = normalizeSearchText(
          `${def.title} ${def.subtitle} ${def.series} ${def.setNumber} ${def.id} ${fin?.name ?? ''} ${fin?.tier ?? ''} ${artistText} #${String(c.serial).padStart(4, '0')} ${c.serial}`
        );
        return haystack.includes(normalizedSearch);
      });
    }

    return result;
  }, [
    sortedCards,
    selectedSeries,
    selectedRarities,
    selectedFinishes,
    hideEventFinishes,
    normalizedSearch,
    parsedCardSearch.seriesFilter,
  ]);

  const visibleCards = useMemo(
    () => filteredCards.slice(0, visibleLimit),
    [filteredCards, visibleLimit]
  );

  const ownedFinishSet = useMemo(() => new Set(state.cards.map((c) => c.finishId)), [state.cards]);
  const unclaimedAchievementIds = useMemo(() => getUnclaimedAchievements(state), [state]);
  const unclaimedAchievementSet = useMemo(
    () => new Set(unclaimedAchievementIds),
    [unclaimedAchievementIds]
  );
  const unclaimedRewardCoins = useMemo(
    () =>
      ACHIEVEMENTS.reduce(
        (sum, ach) => (unclaimedAchievementSet.has(ach.id) ? sum + ach.rewardCoins : sum),
        0
      ),
    [unclaimedAchievementSet]
  );

  const extraStats = useMemo(() => {
    const ownedUniqueIds = new Set(state.cards.map((c) => c.cardId));
    const countsByCard = new Map<string, number>();
    const countsByFinish = new Map<FinishId, number>();

    for (const item of state.cards) {
      if (CARD_MAP[item.cardId]?.isPrivateGift) continue;
      countsByCard.set(item.cardId, (countsByCard.get(item.cardId) ?? 0) + 1);
      countsByFinish.set(item.finishId, (countsByFinish.get(item.finishId) ?? 0) + 1);
    }

    let mostDuplicatedCard: { cardId: string; count: number } | null = null;
    for (const [cardId, count] of countsByCard.entries()) {
      if (!mostDuplicatedCard || count > mostDuplicatedCard.count) {
        mostDuplicatedCard = { cardId, count };
      }
    }

    const totalCatalogBySeries = new Map<string, number>();
    let totalProdigiousCatalog = 0;
    for (const card of ALL_COLLECTIBLE_CARDS) {
      if (card.isSecret && !ownedUniqueIds.has(card.id)) continue;
      if (card.isProdigious) {
        totalProdigiousCatalog += 1;
      } else {
        totalCatalogBySeries.set(
          card.series,
          (totalCatalogBySeries.get(card.series) ?? 0) + 1
        );
      }
    }

    const seriesProgress = [
      { label: 'Xenoblade', owned: stats.xenobladeCount, total: totalCatalogBySeries.get('Xenoblade') ?? 0 },
      { label: 'DDLC', owned: stats.ddlcCount, total: totalCatalogBySeries.get('DDLC') ?? 0 },
      { label: 'Ace Attorney', owned: stats.aceAttorneyCount, total: totalCatalogBySeries.get('Ace Attorney') ?? 0 },
      { label: 'Honkai: Star Rail', owned: stats.hsrCount, total: totalCatalogBySeries.get('Honkai: Star Rail') ?? 0 },
      { label: 'Ado', owned: stats.adoCount, total: totalCatalogBySeries.get('Ado') ?? 0 },
      { label: 'Umamusume', owned: stats.umamusumeCount, total: totalCatalogBySeries.get('Umamusume') ?? 0 },
      { label: 'BioShock', owned: stats.bioshockCount, total: totalCatalogBySeries.get('BioShock') ?? 0 },
      { label: 'Warframe', owned: stats.warframeCount, total: totalCatalogBySeries.get('Warframe') ?? 0 },
      { label: 'Matemáticas', owned: stats.matematicasCount, total: totalCatalogBySeries.get('Matemáticas') ?? 0 },
      { label: 'VTubers', owned: stats.vtubersCount, total: totalCatalogBySeries.get('VTubers') ?? 0 },
      { label: 'Fate: UBW', owned: stats.fateUbwCount, total: totalCatalogBySeries.get('Fate: UBW') ?? 0 },
      { label: "Hell's Paradise", owned: stats.jigokurakuCount, total: totalCatalogBySeries.get("Hell's Paradise") ?? 0 },
      { label: 'Pokémon', owned: stats.pokemonCount, total: stats.totalPokemonCatalogCards },
      ...(isBalatroUnlocked
        ? [{ label: 'Balatro', owned: stats.balatroCount, total: stats.totalBalatroCatalogCards }]
        : []),
      { label: 'Libro Prodigioso', owned: stats.prodigiousCount, total: totalProdigiousCatalog },
    ].filter((s) => s.total > 0);

    const topFinishes = Array.from(countsByFinish.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([finishId, count]) => ({
        finishId,
        name: FINISH_MAP[finishId]?.name ?? finishId,
        tier: FINISH_MAP[finishId]?.tier ?? 'Estándar',
        count,
      }));

    const packBreakdown = Object.entries(state.packsOpenedByType ?? {})
      .filter(([, count]) => typeof count === 'number' && count > 0)
      .map(([packId, count]) => ({
        packId,
        name: PACK_NAME_MAP[packId] ?? packId,
        count: count as number,
      }))
      .sort((a, b) => b.count - a.count);

    const duplicatesCount = Math.max(
      0,
      stats.totalCopies - stats.uniqueCards - stats.pokemonCount - stats.balatroCount
    );
    const completionPct =
      stats.totalCatalogCards > 0
        ? Math.min(100, Math.round((stats.uniqueCards / stats.totalCatalogCards) * 1000) / 10)
        : 0;
    const albumFilledCount = Object.values(state.albumSlots).filter(Boolean).length;

    return {
      mostDuplicatedCard,
      seriesProgress,
      topFinishes,
      packBreakdown,
      duplicatesCount,
      completionPct,
      albumFilledCount,
      avgValuePerCard:
        stats.totalCopies > 0 ? Math.round((stats.estimatedValue / stats.totalCopies) * 10) / 10 : 0,
    };
  }, [state.cards, state.packsOpenedByType, state.albumSlots, stats, isBalatroUnlocked]);

  const enrichedAchievements = useMemo(() => {
    const rank = (achId: string) => {
      if (unclaimedAchievementSet.has(achId)) return 0;
      if (state.claimedAchievements.includes(achId)) return 2;
      const isUnlocked = state.unlockedAchievements.includes(achId);
      const isHiddenMystery =
        (achId.startsWith('ach-balatro-') && !isBalatroUnlocked && !isUnlocked) ||
        (achId.startsWith('ach-daglatro-') && !isDaglatroAchUnlocked && !isUnlocked);
      if (isHiddenMystery) return 3;
      return 1;
    };

    return [...ACHIEVEMENTS]
      .sort((a, b) => rank(a.id) - rank(b.id))
      .map((ach) => {
        const progress = Math.min(ach.target, getAchievementProgress(state, ach.metric));
        const isUnlocked = state.unlockedAchievements.includes(ach.id) || progress >= ach.target;
        const isClaimed = state.claimedAchievements.includes(ach.id);
        const canClaim = isUnlocked && !isClaimed;
        const isHiddenBalatroAch =
          ach.id.startsWith('ach-balatro-') && !isBalatroUnlocked && !isUnlocked;
        const isHiddenDaglatroAch =
          ach.id.startsWith('ach-daglatro-') && !isDaglatroAchUnlocked && !isUnlocked;
        const isHiddenAch = isHiddenBalatroAch || isHiddenDaglatroAch;
        const category = getAchievementCategory(ach);
        return {
          ach,
          progress,
          isUnlocked,
          isClaimed,
          canClaim,
          isHiddenAch,
          category,
        };
      });
  }, [
    state,
    unclaimedAchievementSet,
    isBalatroUnlocked,
    isDaglatroAchUnlocked,
  ]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { todas: enrichedAchievements.length };
    for (const item of enrichedAchievements) {
      counts[item.category] = (counts[item.category] ?? 0) + 1;
    }
    return counts;
  }, [enrichedAchievements]);

  const filteredAchievements = useMemo(() => {
    return enrichedAchievements.filter((item) => {
      if (achCategory !== 'todas' && item.category !== achCategory) return false;
      if (achStatus === 'reclamar') return item.canClaim;
      if (achStatus === 'pendientes') return !item.isUnlocked && !item.isClaimed;
      if (achStatus === 'reclamados') return item.isClaimed;
      return true;
    });
  }, [enrichedAchievements, achCategory, achStatus]);

  return (
    <section className="space-y-6">
      <TacticalSectionHeader
        title="Colección y Archivo"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            {onOpenHelp && (
              <TacticalButton
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenHelp}
                data-testid="help-btn-collection"
              >
                <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ayuda</span>
              </TacticalButton>
            )}
            <ChamferPanel variant="slate" cut="sm" className="w-full sm:w-auto" innerClassName="p-1 flex sm:inline-flex items-center gap-1 overflow-x-auto no-scrollbar touch-pan-x">
              <button
                type="button"
                onClick={() => setTab('cards')}
                data-testid="subtab-cards"
                className={`chamfer-sm min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  tab === 'cards'
                    ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316]'
                    : 'text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] dark:hover:text-white hover:bg-white dark:hover:bg-[#272F3D]'
                }`}
              >
                <Grid className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Mis cartas ({state.cards.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('wildcard')}
                data-testid="subtab-wildcard"
                className={`chamfer-sm min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  tab === 'wildcard'
                    ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316]'
                    : 'text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] dark:hover:text-white hover:bg-white dark:hover:bg-[#272F3D]'
                }`}
              >
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Comodín</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('stats')}
                data-testid="subtab-stats"
                className={`chamfer-sm min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  tab === 'stats'
                    ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316]'
                    : 'text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] dark:hover:text-white hover:bg-white dark:hover:bg-[#272F3D]'
                }`}
              >
                <Award className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Estadísticas y Logros</span>
                {unclaimedAchievementIds.length > 0 && (
                  <span
                    data-testid="subtab-stats-alert"
                    title={`${unclaimedAchievementIds.length} logro(s) pendiente(s) por reclamar`}
                    aria-label={`${unclaimedAchievementIds.length} logros pendientes`}
                    className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#FFE600] text-[#111316] border border-[#111316] font-mono-num text-[10px] font-bold leading-none shrink-0"
                  >
                    !
                  </span>
                )}
              </button>
            </ChamferPanel>
          </div>
        }
      />

      {/* TAB 1: OWNED CARDS */}
      {tab === 'cards' && (
        <div className="space-y-5">
          {/* Search Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <CardSearchInput
              value={cardSearch}
              onChange={setCardSearch}
              variant="collection"
              placeholder="Buscar por nombre, código, artista, acabado, #serie o Serie:..."
              ariaLabel="Buscar cartas en la colección"
              testId="collection-search-input"
              className="flex-1"
            />
            <span
              className="font-mono-num text-xs text-[#525866] dark:text-[#9AA3AF] whitespace-nowrap shrink-0"
              data-testid="collection-search-count"
            >
              {filteredCards.length} / {state.cards.length} cartas
            </span>
          </div>

          {/* Book-style multi-tab filter bar (Serie / Rareza / Acabado + Hide Event Finishes) */}
          <div ref={filterBarRef} className="relative space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {/* Serie tab */}
              <button
                type="button"
                data-testid="collection-filter-tab-series"
                aria-expanded={openFilterMenu === 'series'}
                aria-haspopup="menu"
                onClick={() => setOpenFilterMenu((prev) => (prev === 'series' ? null : 'series'))}
                className={`inline-flex items-center gap-1.5 chamfer-sm px-3 py-2 font-display text-xs font-semibold tracking-wide transition-all cursor-pointer border ${
                  selectedSeries.length > 0 || openFilterMenu === 'series'
                    ? 'bg-[#111316] text-[#FFE600] border-[#FFE600] shadow-[0_0_12px_rgba(255,230,0,0.28)] dark:bg-[#FFE600]/18 dark:text-[#FFE600] dark:border-[#FFE600]'
                    : 'bg-white/95 text-[#111316] border-[#BCC4D0] hover:border-[#111316] hover:bg-white dark:bg-[#1A212E] dark:text-[#E2E8F0] dark:border-[#333F52] dark:hover:border-[#FFE600]/70'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Serie</span>
                {selectedSeries.length > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-[#FFE600] text-[#111316] font-mono-num text-[9px] font-bold leading-none">
                    {selectedSeries.length}
                  </span>
                )}
              </button>

              {/* Rareza tab */}
              <button
                type="button"
                data-testid="collection-filter-tab-rarity"
                aria-expanded={openFilterMenu === 'rarity'}
                aria-haspopup="menu"
                onClick={() => setOpenFilterMenu((prev) => (prev === 'rarity' ? null : 'rarity'))}
                className={`inline-flex items-center gap-1.5 chamfer-sm px-3 py-2 font-display text-xs font-semibold tracking-wide transition-all cursor-pointer border ${
                  selectedRarities.length > 0 || openFilterMenu === 'rarity'
                    ? 'bg-[#111316] text-[#FFE600] border-[#FFE600] shadow-[0_0_12px_rgba(255,230,0,0.28)] dark:bg-[#FFE600]/18 dark:text-[#FFE600] dark:border-[#FFE600]'
                    : 'bg-white/95 text-[#111316] border-[#BCC4D0] hover:border-[#111316] hover:bg-white dark:bg-[#1A212E] dark:text-[#E2E8F0] dark:border-[#333F52] dark:hover:border-[#FFE600]/70'
                }`}
              >
                <Star className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Rareza</span>
                {selectedRarities.length > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-[#FFE600] text-[#111316] font-mono-num text-[9px] font-bold leading-none">
                    {selectedRarities.length}
                  </span>
                )}
              </button>

              {/* Acabado tab */}
              <button
                type="button"
                data-testid="collection-filter-tab-finish"
                aria-expanded={openFilterMenu === 'finish'}
                aria-haspopup="menu"
                onClick={() => setOpenFilterMenu((prev) => (prev === 'finish' ? null : 'finish'))}
                className={`inline-flex items-center gap-1.5 chamfer-sm px-3 py-2 font-display text-xs font-semibold tracking-wide transition-all cursor-pointer border ${
                  selectedFinishes.length > 0 || openFilterMenu === 'finish'
                    ? 'bg-[#111316] text-[#FFE600] border-[#FFE600] shadow-[0_0_12px_rgba(255,230,0,0.28)] dark:bg-[#FFE600]/18 dark:text-[#FFE600] dark:border-[#FFE600]'
                    : 'bg-white/95 text-[#111316] border-[#BCC4D0] hover:border-[#111316] hover:bg-white dark:bg-[#1A212E] dark:text-[#E2E8F0] dark:border-[#333F52] dark:hover:border-[#FFE600]/70'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Acabado</span>
                {selectedFinishes.length > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-[#FFE600] text-[#111316] font-mono-num text-[9px] font-bold leading-none">
                    {selectedFinishes.length}
                  </span>
                )}
              </button>

              {/* Sort selector (default: Reciente) */}
              <div
                className="inline-flex items-center gap-0.5 p-0.5 chamfer-sm border border-[#BCC4D0] dark:border-[#333F52] bg-white/95 dark:bg-[#1A212E]"
                role="group"
                aria-label="Ordenar colección"
                data-testid="collection-sort-group"
              >
                <span className="pl-2 pr-1 text-[#64748B] dark:text-[#94A3B8] inline-flex items-center gap-1 text-[10px] font-mono-num uppercase font-bold">
                  <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  <span className="hidden sm:inline">Orden</span>
                </span>
                {(
                  [
                    { id: 'recent', label: 'Reciente' },
                    { id: 'series', label: 'Serie' },
                    { id: 'rarity', label: 'Rareza' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`collection-sort-${opt.id}`}
                    aria-pressed={sortMode === opt.id}
                    onClick={() => setSortMode(opt.id)}
                    className={`chamfer-sm px-2.5 py-1.5 font-display text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      sortMode === opt.id
                        ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316]'
                        : 'text-[#4B5262] dark:text-[#CBD2D9] hover:text-[#111316] dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Hide event finishes checkbox */}
              <label
                data-testid="collection-hide-event-finishes-label"
                className={`ml-auto inline-flex items-center gap-2 chamfer-sm px-3 py-2 text-xs font-medium cursor-pointer border select-none transition-colors ${
                  hideEventFinishes
                    ? 'bg-[#111316] text-[#FFE600] border-[#FFE600] dark:bg-[#FFE600]/18 dark:text-[#FFE600] dark:border-[#FFE600]'
                    : 'bg-white/95 text-[#334155] border-[#BCC4D0] hover:border-[#111316] dark:bg-[#1A212E] dark:text-[#CBD5E1] dark:border-[#333F52] dark:hover:border-[#FFE600]/70'
                }`}
              >
                <input
                  type="checkbox"
                  checked={hideEventFinishes}
                  onChange={(e) => handleToggleHideEventFinishes(e.target.checked)}
                  data-testid="collection-hide-event-finishes-checkbox"
                  className="w-3.5 h-3.5 accent-[#FFE600] cursor-pointer"
                />
                <span>No mostrar acabados de evento</span>
              </label>
            </div>

            {/* Multi-column Dropdown: SERIE */}
            {openFilterMenu === 'series' && (
              <div
                role="menu"
                data-testid="collection-filter-dropdown-series"
                className="relative sm:absolute sm:top-[2.75rem] left-0 z-40 w-full sm:w-[min(38rem,calc(100vw-2rem))] max-h-[min(70vh,28rem)] overflow-y-auto chamfer-md border border-[#111316] dark:border-[#FFE600]/60 bg-[#F8FAFC]/98 dark:bg-[#0F141D]/98 backdrop-blur-md shadow-[0_18px_48px_rgba(0,0,0,0.35)] p-3"
              >
                <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-[#111316]/12 dark:border-white/10">
                  <div className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
                    <span className="font-mono-num text-[10px] font-bold uppercase tracking-[0.14em] text-[#334155] dark:text-[#CBD5E1]">
                      Filtrar series {selectedSeries.length > 0 ? `(${selectedSeries.length} selec.)` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {selectedSeries.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedSeries([])}
                        className="px-2 py-0.5 chamfer-sm text-[10px] font-mono-num font-bold border border-[#111316]/25 dark:border-white/20 text-[#334155] dark:text-[#E2E8F0] hover:bg-[#111316] hover:text-white dark:hover:bg-[#FFE600] dark:hover:text-[#111316] transition-colors cursor-pointer"
                      >
                        Limpiar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setOpenFilterMenu(null)}
                      aria-label="Cerrar menú Serie"
                      className="p-1 text-[#64748B] hover:text-[#111316] dark:text-[#94A3B8] dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {visibleSeriesOptions.map((opt) => {
                    const Icon = opt.id === 'Prodigioso' ? Sparkles : getSeriesIcon(opt.iconSeriesId);
                    const isSelected = selectedSeries.includes(opt.id);
                    const count = filterCounts.bySeries[opt.id] ?? 0;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={isSelected}
                        data-testid={`collection-series-opt-${opt.id}`}
                        onClick={() => toggleSeriesFilter(opt.id)}
                        className={`group text-left flex items-center gap-2 px-2.5 py-2 chamfer-sm border transition-all cursor-pointer min-w-0 ${
                          isSelected
                            ? 'bg-[#FFE600] text-[#111316] border-[#111316] shadow-[0_0_12px_rgba(255,230,0,0.4)]'
                            : 'bg-white dark:bg-[#161D29] text-[#1E293B] dark:text-[#E2E8F0] border-[#DCE2EA] dark:border-[#283244] hover:border-[#111316] dark:hover:border-[#FFE600]/70 hover:bg-[#FEFCE8] dark:hover:bg-[#1E2636]'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 shrink-0 chamfer-sm flex items-center justify-center border ${
                            isSelected
                              ? 'bg-[#111316] text-[#FFE600] border-[#111316]'
                              : 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1] dark:bg-[#0F141D] dark:text-[#94A3B8] dark:border-[#334155] group-hover:text-[#111316] dark:group-hover:text-[#FFE600]'
                          }`}
                        >
                          {isSelected ? (
                            <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
                          ) : (
                            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-bold leading-tight truncate">{opt.label}</div>
                          <div
                            className={`font-mono-num text-[9px] leading-tight mt-0.5 ${
                              isSelected ? 'text-[#111316]/80' : 'text-[#64748B] dark:text-[#94A3B8]'
                            }`}
                          >
                            {count} carta{count === 1 ? '' : 's'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Multi-column Dropdown: RAREZA */}
            {openFilterMenu === 'rarity' && (
              <div
                role="menu"
                data-testid="collection-filter-dropdown-rarity"
                className="relative sm:absolute sm:top-[2.75rem] left-0 z-40 w-full sm:w-[min(32rem,calc(100vw-2rem))] max-h-[min(70vh,28rem)] overflow-y-auto chamfer-md border border-[#111316] dark:border-[#FFE600]/60 bg-[#F8FAFC]/98 dark:bg-[#0F141D]/98 backdrop-blur-md shadow-[0_18px_48px_rgba(0,0,0,0.35)] p-3"
              >
                <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-[#111316]/12 dark:border-white/10">
                  <div className="flex items-center gap-1.5">
                    <Star className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
                    <span className="font-mono-num text-[10px] font-bold uppercase tracking-[0.14em] text-[#334155] dark:text-[#CBD5E1]">
                      Filtrar rarezas {selectedRarities.length > 0 ? `(${selectedRarities.length} selec.)` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {selectedRarities.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedRarities([])}
                        className="px-2 py-0.5 chamfer-sm text-[10px] font-mono-num font-bold border border-[#111316]/25 dark:border-white/20 text-[#334155] dark:text-[#E2E8F0] hover:bg-[#111316] hover:text-white dark:hover:bg-[#FFE600] dark:hover:text-[#111316] transition-colors cursor-pointer"
                      >
                        Limpiar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setOpenFilterMenu(null)}
                      aria-label="Cerrar menú Rareza"
                      className="p-1 text-[#64748B] hover:text-[#111316] dark:text-[#94A3B8] dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {COLLECTION_RARITY_ORDER.map((rarity) => {
                    const isSelected = selectedRarities.includes(rarity);
                    const count = filterCounts.byRarity[rarity] ?? 0;
                    const dotColor = RARITY_ACCENT_COLOR[rarity];
                    return (
                      <button
                        key={rarity}
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={isSelected}
                        data-testid={`collection-rarity-opt-${rarity}`}
                        onClick={() => toggleRarityFilter(rarity)}
                        className={`group text-left flex items-center gap-2 px-2.5 py-2 chamfer-sm border transition-all cursor-pointer min-w-0 ${
                          isSelected
                            ? 'bg-[#FFE600] text-[#111316] border-[#111316] shadow-[0_0_12px_rgba(255,230,0,0.4)]'
                            : 'bg-white dark:bg-[#161D29] text-[#1E293B] dark:text-[#E2E8F0] border-[#DCE2EA] dark:border-[#283244] hover:border-[#111316] dark:hover:border-[#FFE600]/70 hover:bg-[#FEFCE8] dark:hover:bg-[#1E2636]'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 shrink-0 chamfer-sm flex items-center justify-center border ${
                            isSelected
                              ? 'bg-[#111316] text-[#FFE600] border-[#111316]'
                              : 'bg-[#F1F5F9] border-[#CBD5E1] dark:bg-[#0F141D] dark:border-[#334155]'
                          }`}
                        >
                          {isSelected ? (
                            <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
                          ) : (
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: dotColor }}
                              aria-hidden="true"
                            />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-bold leading-tight truncate">{rarity}</div>
                          <div
                            className={`font-mono-num text-[9px] leading-tight mt-0.5 ${
                              isSelected ? 'text-[#111316]/80' : 'text-[#64748B] dark:text-[#94A3B8]'
                            }`}
                          >
                            {count} carta{count === 1 ? '' : 's'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Multi-column Dropdown: ACABADO (Lenticular ALWAYS FIRST) */}
            {openFilterMenu === 'finish' && (
              <div
                role="menu"
                data-testid="collection-filter-dropdown-finish"
                className="relative sm:absolute sm:top-[2.75rem] left-0 z-40 w-full sm:w-[min(42rem,calc(100vw-2rem))] max-h-[min(70vh,28rem)] overflow-y-auto chamfer-md border border-[#111316] dark:border-[#FFE600]/60 bg-[#F8FAFC]/98 dark:bg-[#0F141D]/98 backdrop-blur-md shadow-[0_18px_48px_rgba(0,0,0,0.35)] p-3"
              >
                <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-[#111316]/12 dark:border-white/10">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
                    <span className="font-mono-num text-[10px] font-bold uppercase tracking-[0.14em] text-[#334155] dark:text-[#CBD5E1]">
                      Filtrar acabados {selectedFinishes.length > 0 ? `(${selectedFinishes.length} selec.)` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {selectedFinishes.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedFinishes([])}
                        className="px-2 py-0.5 chamfer-sm text-[10px] font-mono-num font-bold border border-[#111316]/25 dark:border-white/20 text-[#334155] dark:text-[#E2E8F0] hover:bg-[#111316] hover:text-white dark:hover:bg-[#FFE600] dark:hover:text-[#111316] transition-colors cursor-pointer"
                      >
                        Limpiar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setOpenFilterMenu(null)}
                      aria-label="Cerrar menú Acabado"
                      className="p-1 text-[#64748B] hover:text-[#111316] dark:text-[#94A3B8] dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {finishOptions.map((fin) => {
                    const isSelected = selectedFinishes.includes(fin.id);
                    const count = filterCounts.byFinish[fin.id] ?? 0;
                    const isEvent = isEventFinish(fin.id);
                    return (
                      <button
                        key={fin.id}
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={isSelected}
                        data-testid={`collection-finish-opt-${fin.id}`}
                        onClick={() => toggleFinishFilter(fin.id)}
                        className={`group text-left flex items-center gap-2 px-2.5 py-2 chamfer-sm border transition-all cursor-pointer min-w-0 ${
                          isSelected
                            ? 'bg-[#FFE600] text-[#111316] border-[#111316] shadow-[0_0_12px_rgba(255,230,0,0.4)]'
                            : 'bg-white dark:bg-[#161D29] text-[#1E293B] dark:text-[#E2E8F0] border-[#DCE2EA] dark:border-[#283244] hover:border-[#111316] dark:hover:border-[#FFE600]/70 hover:bg-[#FEFCE8] dark:hover:bg-[#1E2636]'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 shrink-0 chamfer-sm flex items-center justify-center border ${
                            isSelected
                              ? 'bg-[#111316] text-[#FFE600] border-[#111316]'
                              : 'bg-[#F1F5F9] border-[#CBD5E1] dark:bg-[#0F141D] dark:border-[#334155]'
                          }`}
                        >
                          {isSelected ? (
                            <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
                          ) : (
                            <span
                              className="w-3 h-3 rounded-full border border-black/15"
                              style={{ backgroundColor: fin.edgeColor }}
                              aria-hidden="true"
                            />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-bold leading-tight truncate">{fin.name}</div>
                          <div
                            className={`font-mono-num text-[9px] leading-tight mt-0.5 truncate ${
                              isSelected ? 'text-[#111316]/80' : 'text-[#64748B] dark:text-[#94A3B8]'
                            }`}
                          >
                            {fin.tier}
                            {isEvent ? ' · Evento' : ''} · {count}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Applied filters chip bar (mirrors Book's applied-filters-bar) */}
            {hasAnyCollectionFilter && (
              <div
                data-testid="collection-applied-filters-bar"
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 chamfer-sm border border-[#111316]/25 dark:border-[#FFE600]/55 bg-[#FFFFFF]/95 dark:bg-[#111622]/95"
              >
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="inline-flex items-center gap-1 font-mono-num text-[10px] font-bold uppercase tracking-[0.12em] text-[#334155] dark:text-[#FFE600] shrink-0 mr-0.5">
                    <Filter className="w-3 h-3" aria-hidden="true" />
                    <span>Filtros</span>
                  </span>
                  {hideEventFinishes && (
                    <button
                      type="button"
                      onClick={() => setHideEventFinishes(false)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 chamfer-sm border border-[#111316]/30 dark:border-[#FFE600]/50 bg-[#FEFCE8] dark:bg-[#2B230B] text-[#111316] dark:text-[#FFE600] text-[11px] font-semibold cursor-pointer hover:opacity-85"
                    >
                      <span>Sin eventos</span>
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  )}
                  {selectedSeries.map((sid) => (
                    <button
                      key={`s-${sid}`}
                      type="button"
                      onClick={() => toggleSeriesFilter(sid)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 chamfer-sm border border-[#111316] bg-[#FFE600] text-[#111316] text-[11px] font-bold cursor-pointer hover:brightness-95"
                    >
                      <span>{sid}</span>
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  ))}
                  {selectedRarities.map((rarity) => (
                    <button
                      key={`r-${rarity}`}
                      type="button"
                      onClick={() => toggleRarityFilter(rarity)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 chamfer-sm border border-[#111316] bg-[#FFE600] text-[#111316] text-[11px] font-bold cursor-pointer hover:brightness-95"
                    >
                      <span>{rarity}</span>
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  ))}
                  {selectedFinishes.map((fid) => (
                    <button
                      key={`f-${fid}`}
                      type="button"
                      onClick={() => toggleFinishFilter(fid)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 chamfer-sm border border-[#111316] bg-[#FFE600] text-[#111316] text-[11px] font-bold cursor-pointer hover:brightness-95"
                    >
                      <span>{FINISH_MAP[fid]?.name ?? fid}</span>
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  data-testid="collection-clear-filters-btn"
                  onClick={handleClearCollectionFilters}
                  className="inline-flex items-center gap-1 px-2.5 py-1 chamfer-sm border border-[#111316] dark:border-[#FFE600] bg-[#111316] text-[#FFE600] dark:bg-[#FFE600] dark:text-[#111316] font-mono-num text-[10px] font-bold uppercase tracking-wider hover:opacity-90 cursor-pointer shrink-0"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                  <span>Quitar filtros</span>
                </button>
              </div>
            )}
          </div>

          {filteredCards.length === 0 ? (
            <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-12 text-center text-sm text-[#525866] dark:text-[#9AA3AF]">
              {normalizedSearch
                ? `No se encontraron cartas que coincidan con "${cardSearch.trim()}".`
                : 'No tienes cartas en esta categoría todavía. Abre más sobres para completar el archivo.'}
            </ChamferPanel>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-6">
                {visibleCards.map((card) => (
                  <CollectionCardTile
                    key={card.instanceId}
                    card={card}
                    onInspect={onInspectCard}
                  />
                ))}
              </div>

              {filteredCards.length > visibleCards.length && (
                <div className="flex justify-center pt-2">
                  <TacticalButton
                    type="button"
                    variant="outline"
                    onClick={() => setVisibleLimit((prev) => prev + INITIAL_VISIBLE_CARDS)}
                    data-testid="collection-load-more"
                  >
                    Mostrar más cartas ({filteredCards.length - visibleCards.length} restantes)
                  </TacticalButton>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: WILDCARD INSPECTOR OF ALL 21 FINISHES */}
      {tab === 'wildcard' && (
        <div className="space-y-6" data-testid="wildcard-gallery">
          <ChamferPanel
            variant="light"
            cut="md"
            staggerIndex={0}
            innerClassName="px-5 py-3.5 flex items-center justify-between gap-4"
          >
            <TacticalOrnamentStrip tone="dark" pips={5} totalPips={5} className="flex-1" />
            <TacticalButton
              type="button"
              variant="hazard"
              size="sm"
              onClick={() => onInspectWildcard('lenticular')}
              data-testid="open-wildcard-360"
              className="shrink-0"
            >
              Abrir inspector universal
            </TacticalButton>
          </ChamferPanel>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FINISHES.map((finish, idx) => {
              const discovered = ownedFinishSet.has(finish.id);
              const pips = Math.max(1, Math.ceil((finish.order / 21) * 5));
              return (
                <ChamferPanel
                  key={finish.id}
                  variant="light"
                  cut="md"
                  showMarks
                  staggerIndex={Math.min(idx, 10)}
                  innerClassName="p-5 flex gap-4 items-center"
                >
                  <CollectibleCard
                    card={WILDCARD_CARD}
                    finishId={finish.id}
                    serial={finish.order}
                    size="sm"
                    onClick={() => onInspectWildcard(finish.id)}
                  />
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#525866] dark:text-[#9AA3AF]">
                      <div>
                        <span className="font-mono-num text-[#111316] dark:text-[#FFE600] font-semibold">
                          {String(finish.order).padStart(2, '0')}/21
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{finish.tier}</span>
                      </div>
                      <DiamondPips filled={pips} total={5} tone="dark" />
                    </div>
                    <h4 className="font-display text-base font-semibold text-[#111316] dark:text-[#F8FAFC] truncate">
                      {finish.name}
                    </h4>
                    <p className="text-xs text-[#525866] dark:text-[#9AA3AF] leading-relaxed line-clamp-3">
                      {finish.description}
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <span
                        className={`text-[10.5px] font-mono-num px-1.5 py-0.5 ${
                          discovered
                            ? 'bg-[#FFE600] text-[#111316] font-semibold'
                            : 'bg-[#F4F6F8] dark:bg-[#222834] text-[#525866] dark:text-[#9AA3AF]'
                        }`}
                      >
                        {discovered ? 'OBTENIDO' : 'SIN DESCUBRIR'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onInspectWildcard(finish.id)}
                        className="text-xs font-medium text-[#111316] dark:text-[#E2E8F0] underline underline-offset-4 hover:text-[#525866] dark:hover:text-[#FFE600] cursor-pointer"
                      >
                        Inspeccionar
                      </button>
                    </div>
                  </div>
                </ChamferPanel>
              );
            })}
          </div>

          {/* LIMITED EDITIONS SECTION */}
          {(() => {
            const christmasActive = isChristmasEventActive();
            const unlockedLimitedCount = LIMITED_FINISHES.filter((f) =>
              ownedFinishSet.has(f.id)
            ).length;
            return (
              <div className="space-y-4 pt-2" data-testid="limited-editions-section">
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`w-2 h-2 shrink-0 ${
                      christmasActive ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                    }`}
                    aria-hidden="true"
                  />
                  <h3 className="font-display text-lg font-semibold text-[#111316] dark:text-[#F8FAFC]">
                    Ediciones Limitadas
                  </h3>
                  <span className="font-mono-num text-xs text-[#525866] dark:text-[#9AA3AF]">
                    {unlockedLimitedCount}/{LIMITED_FINISHES.length} descubiertas
                  </span>
                  {christmasActive && (
                    <span className="chamfer-sm px-2 py-0.5 text-[10px] font-mono-num font-semibold uppercase tracking-[0.08em] bg-[#064E3B] text-[#FDE68A] border border-[#10B981]/50">
                      Evento Navideño · 18 dic – 6 ene
                    </span>
                  )}
                  <div className="flex-1 h-1.5 tactical-hatch" aria-hidden="true" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-6">
                  {LIMITED_FINISHES.map((finish, idx) => {
                    const discovered = ownedFinishSet.has(finish.id);
                    const lockedHint =
                      finish.limitedEvent === 'pirate'
                        ? 'Conseguida en un evento pirata secreto.'
                        : 'Exclusiva del Evento Navideño (18 dic – 6 ene).';
                    const pips = discovered
                      ? finish.id === 'navidena' ||
                        finish.id === 'fuegos-artificiales' ||
                        finish.id === 'oro-macizo'
                        ? 5
                        : finish.id === 'tallado-madera'
                        ? 3
                        : 4
                      : 0;
                    const eventBadgeLabel =
                      finish.limitedEvent === 'pirate' ? 'EVENTO PIRATA' : 'NAVIDAD';

                    return (
                      <ChamferPanel
                        key={finish.id}
                        variant={discovered ? 'dark' : 'light'}
                        cut="md"
                        showMarks
                        staggerIndex={Math.min(idx, 10)}
                        innerClassName="p-5 flex gap-4 items-center"
                      >
                        <CollectibleCard
                          card={WILDCARD_CARD}
                          finishId={finish.id}
                          serial={finish.order}
                          size="sm"
                          lockedMystery={!discovered}
                          onClick={() => onInspectWildcard(finish.id)}
                        />
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#525866] dark:text-[#9AA3AF]">
                            <div className="truncate">
                              <span
                                className={`font-mono-num font-semibold ${
                                  discovered
                                    ? 'text-[#FFE600]'
                                    : 'text-[#111316] dark:text-[#94A3B8]'
                                }`}
                              >
                                {discovered ? eventBadgeLabel : 'LIM · ??'}
                              </span>
                              <span aria-hidden="true"> · </span>
                              <span className={discovered ? 'text-[#E2E8F0]' : ''}>
                                {discovered ? finish.tier : '???'}
                              </span>
                            </div>
                            <DiamondPips
                              filled={pips}
                              total={5}
                              tone={discovered ? 'light' : 'dark'}
                            />
                          </div>
                          <h4
                            className={`font-display text-base font-semibold truncate ${
                              discovered
                                ? 'text-white'
                                : 'text-[#111316] dark:text-[#F8FAFC]'
                            }`}
                          >
                            {discovered ? finish.name : '???'}
                          </h4>
                          <p
                            className={`text-xs leading-relaxed line-clamp-3 ${
                              discovered
                                ? 'text-[#CBD2D9]'
                                : 'text-[#525866] dark:text-[#9AA3AF]'
                            }`}
                          >
                            {discovered ? finish.description : lockedHint}
                          </p>
                          <div className="flex items-center justify-between pt-1">
                            <span
                              className={`text-[10.5px] font-mono-num px-1.5 py-0.5 ${
                                discovered
                                  ? 'bg-[#FFE600] text-[#111316] font-semibold'
                                  : 'bg-[#111316] text-white/85 dark:bg-[#050608] dark:text-[#E2E8F0] border border-white/15'
                              }`}
                            >
                              {discovered ? 'OBTENIDO' : 'BLOQUEADA'}
                            </span>
                            <button
                              type="button"
                              onClick={() => onInspectWildcard(finish.id)}
                              className={`text-xs font-medium underline underline-offset-4 cursor-pointer ${
                                discovered
                                  ? 'text-[#FFE600] hover:text-white'
                                  : 'text-[#111316] dark:text-[#E2E8F0] hover:text-[#525866] dark:hover:text-[#FFE600]'
                              }`}
                            >
                              Inspeccionar
                            </button>
                          </div>
                        </div>
                      </ChamferPanel>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* TAB 3: COLLECTION STATS & ACHIEVEMENTS */}
      {tab === 'stats' && (
        <div className="space-y-8" data-testid="stats-and-achievements">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="font-mono-num text-[#525866] dark:text-[#9AA3AF]">
                Logros: {state.claimedAchievements.length}/{ACHIEVEMENTS.length} completados
              </span>
              {unclaimedAchievementIds.length > 0 && (
                <span className="font-mono-num font-semibold text-[#111316] dark:text-[#FFE600]">
                  · {unclaimedAchievementIds.length} por reclamar
                </span>
              )}
            </div>
            {unclaimedAchievementIds.length > 0 ? (
              <div className="relative inline-flex w-full sm:w-auto shrink-0">
                <span
                  aria-hidden="true"
                  className="achievements-jump-halo pointer-events-none absolute -inset-1.5 chamfer-md bg-gradient-to-r from-[#FFE600] via-[#FACC15] to-[#F59E0B] blur-md"
                />
                <button
                  type="button"
                  onClick={handleScrollToAchievements}
                  data-testid="jump-to-achievements-btn"
                  className="achievements-jump-glow-btn chamfer-md relative w-full sm:w-auto min-h-[54px] sm:min-h-[58px] px-5 sm:px-7 py-3 border-2 border-[#111316] dark:border-[#FEF08A] font-display text-sm sm:text-base font-bold tracking-tight inline-flex items-center justify-center gap-3 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111316] dark:focus-visible:outline-[#FFE600]"
                >
                  <ArrowDown className="w-5 h-5 stroke-[2.5] achievements-jump-arrow shrink-0 relative z-10" aria-hidden="true" />
                  <span className="relative z-10">Bajar a Logros</span>
                  <span
                    data-testid="jump-to-achievements-alert"
                    title={`${unclaimedAchievementIds.length} logro(s) pendiente(s) por reclamar`}
                    aria-label={`${unclaimedAchievementIds.length} logros pendientes por reclamar`}
                    className="relative z-10 chamfer-sm inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#111316] text-[#FFE600] font-mono-num text-xs font-bold leading-none shrink-0"
                  >
                    <span>{unclaimedAchievementIds.length} por reclamar</span>
                    {unclaimedRewardCoins > 0 && (
                      <span className="hidden sm:inline text-[#FEF08A]">
                        · +{unclaimedRewardCoins.toLocaleString('es-ES')} m.
                      </span>
                    )}
                  </span>
                </button>
              </div>
            ) : (
              <TacticalButton
                type="button"
                variant="outline"
                size="sm"
                onClick={handleScrollToAchievements}
                data-testid="jump-to-achievements-btn"
                className="group self-start sm:self-auto"
              >
                <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Bajar a Logros</span>
              </TacticalButton>
            )}
          </div>

          {/* Dark Graphite Tabular KPI Strip */}
          <ChamferPanel variant="dark" cut="md" showMarks staggerIndex={0}>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#3B414D]">
              <div className="p-5 space-y-1">
                <p className="text-[11px] font-mono-num uppercase tracking-[0.12em] text-[#9AA3AF]">
                  Cartas únicas
                </p>
                <p className="font-mono-num text-2xl font-bold text-[#FFE600]">
                  {stats.uniqueCards} / {stats.totalCatalogCards}
                </p>
                <p className="text-[11px] font-mono-num text-[#CBD2D9]">
                  {extraStats.completionPct}% completado
                </p>
              </div>
              <div className="p-5 space-y-1" data-testid="stats-pokemon-cards">
                <p className="text-[11px] font-mono-num uppercase tracking-[0.12em] text-[#9AA3AF]">
                  Cartas de Pokémon
                </p>
                <p className="font-mono-num text-2xl font-bold text-[#FFE600]">
                  {stats.pokemonCount} / {stats.totalPokemonCatalogCards}
                </p>
                <p className="text-[11px] font-mono-num text-[#CBD2D9]">
                  {stats.pokemonPikachuCount} Pikachus disfrazados
                </p>
              </div>
              <div className="p-5 space-y-1" data-testid="stats-balatro-cards">
                <p className="text-[11px] font-mono-num uppercase tracking-[0.12em] text-[#9AA3AF]">
                  {isBalatroUnlocked ? 'Comodines Balatro' : 'Archivo ???'}
                </p>
                <p className="font-mono-num text-2xl font-bold text-[#FFE600]">
                  {isBalatroUnlocked
                    ? `${stats.balatroCount} / ${stats.totalBalatroCatalogCards}`
                    : '??? / ???'}
                </p>
                <p className="text-[11px] font-mono-num text-[#CBD2D9]">
                  {isBalatroUnlocked ? `${stats.balatroLegendaryCount} legendarios` : 'Por descubrir'}
                </p>
              </div>
              <div className="p-5 space-y-1">
                <p className="text-[11px] font-mono-num uppercase tracking-[0.12em] text-[#9AA3AF]">
                  Acabados descubiertos
                </p>
                <p className="font-mono-num text-2xl font-bold text-white">
                  {stats.uniqueFinishes} / {stats.totalFinishes}
                </p>
                <p className="text-[11px] font-mono-num text-[#CBD2D9]">
                  {stats.favoriteFinishes} predilectos
                </p>
              </div>
              <div className="p-5 space-y-1">
                <p className="text-[11px] font-mono-num uppercase tracking-[0.12em] text-[#9AA3AF]">
                  Valor de archivo
                </p>
                <p className="font-mono-num text-2xl font-bold text-[#FFE600]">
                  {stats.estimatedValue} m.
                </p>
                <p className="text-[11px] font-mono-num text-[#CBD2D9]">
                  ~{extraStats.avgValuePerCard} m./carta
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 border-t border-[#3B414D] divide-y sm:divide-y-0 sm:divide-x divide-[#3B414D]">
              <div className="p-4 space-y-1">
                <p className="text-[10.5px] font-mono-num uppercase tracking-[0.1em] text-[#9AA3AF]">Copias totales</p>
                <p className="font-mono-num text-lg font-semibold text-white">{stats.totalCopies}</p>
              </div>
              <div className="p-4 space-y-1">
                <p className="text-[10.5px] font-mono-num uppercase tracking-[0.1em] text-[#9AA3AF]">Duplicadas</p>
                <p className="font-mono-num text-lg font-semibold text-white">{extraStats.duplicatesCount}</p>
              </div>
              <div className="p-4 space-y-1">
                <p className="text-[10.5px] font-mono-num uppercase tracking-[0.1em] text-[#9AA3AF]">Sobres abiertos</p>
                <p className="font-mono-num text-lg font-semibold text-white">{state.packsOpened}</p>
              </div>
              <div className="p-4 space-y-1">
                <p className="text-[10.5px] font-mono-num uppercase tracking-[0.1em] text-[#9AA3AF]">Monedas actuales</p>
                <p className="font-mono-num text-lg font-semibold text-[#FFE600]">{state.coins}</p>
              </div>
              <div className="p-4 space-y-1">
                <p className="text-[10.5px] font-mono-num uppercase tracking-[0.1em] text-[#9AA3AF]">Racha diaria</p>
                <p className="font-mono-num text-lg font-semibold text-white">{state.dailyStreak} días</p>
              </div>
            </div>
          </ChamferPanel>

          {/* Series Completion Grid */}
          <ChamferPanel variant="light" cut="md" showMarks staggerIndex={1} innerClassName="p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-lg font-semibold text-[#111316] dark:text-[#F8FAFC]">
                Progreso por serie
              </h3>
              <span className="font-mono-num text-xs text-[#525866] dark:text-[#9AA3AF]">
                {extraStats.seriesProgress.length} colecciones
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {extraStats.seriesProgress.map((s) => {
                const pct = s.total > 0 ? Math.min(100, Math.round((s.owned / s.total) * 100)) : 0;
                const done = s.owned >= s.total && s.total > 0;
                return (
                  <ChamferPanel key={s.label} variant="slate" cut="sm" innerClassName="p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#111316] dark:text-[#F1F5F9] truncate">{s.label}</span>
                      <span className="font-mono-num text-[#525866] dark:text-[#CBD2D9] shrink-0">
                        {s.owned}/{s.total} · {pct}%
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#E2E6EC] dark:bg-[#252B37] border border-[#CBD2D9] dark:border-[#343D4B]">
                      <div
                        className={`h-full transition-all duration-300 ${
                          done ? 'bg-[#FFE600]' : 'bg-[#111316] dark:bg-[#67E8F9]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </ChamferPanel>
                );
              })}
            </div>
          </ChamferPanel>

          {/* Rarity Distribution + Top Finishes */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-6 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <h3 className="font-display text-lg font-semibold text-[#111316] dark:text-[#F8FAFC]">
                  Desglose por rareza
                </h3>
                <DiamondPips filled={5} total={5} tone="dark" />
              </div>
              <div className="space-y-3">
                {Object.entries(stats.tierCounts).map(([tier, count]) => {
                  const pct = stats.totalCopies > 0 ? Math.round((count / stats.totalCopies) * 100) : 0;
                  return (
                    <div key={tier} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#111316] dark:text-[#F1F5F9]">{tier}</span>
                        <span className="font-mono-num text-[#525866] dark:text-[#9AA3AF]">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 bg-[#E2E6EC] dark:bg-[#252B37] border border-[#CBD2D9] dark:border-[#343D4B]">
                        <div
                          className={`h-full ${
                            tier === 'Mítica' ? 'bg-[#FFE600]' : 'bg-[#111316] dark:bg-[#94A3B8]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </ChamferPanel>

            <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-6 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <h3 className="font-display text-lg font-semibold text-[#111316] dark:text-[#F8FAFC]">
                  Acabados más frecuentes
                </h3>
                <span className="font-mono-num text-xs text-[#525866] dark:text-[#9AA3AF]">Top 6</span>
              </div>
              {extraStats.topFinishes.length === 0 ? (
                <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">Todavía no hay cartas en tu archivo.</p>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {extraStats.topFinishes.map((f) => (
                    <ChamferPanel key={f.finishId} variant="slate" cut="sm" innerClassName="p-3 space-y-0.5">
                      <p className="text-xs font-medium text-[#111316] dark:text-[#F1F5F9] truncate">{f.name}</p>
                      <p className="font-mono-num text-[11px] text-[#525866] dark:text-[#9AA3AF]">
                        {f.tier} · <span className="text-[#111316] dark:text-[#FFE600] font-semibold">{f.count}</span>
                      </p>
                    </ChamferPanel>
                  ))}
                </div>
              )}
            </ChamferPanel>
          </div>

          {/* Archive, Economy, Packs & Game Modes */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-6 space-y-4">
              <h3 className="font-display text-lg font-semibold text-[#111316] dark:text-[#F8FAFC]">
                Actividad y economía
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <ChamferPanel variant="slate" cut="sm" innerClassName="p-3 space-y-0.5">
                  <p className="text-[#525866] dark:text-[#9AA3AF]">En álbum</p>
                  <p className="font-mono-num text-base font-semibold text-[#111316] dark:text-[#F8FAFC]">
                    {extraStats.albumFilledCount}
                  </p>
                </ChamferPanel>
                <ChamferPanel variant="slate" cut="sm" innerClassName="p-3 space-y-0.5">
                  <p className="text-[#525866] dark:text-[#9AA3AF]">En vitrina</p>
                  <p className="font-mono-num text-base font-semibold text-[#111316] dark:text-[#F8FAFC]">
                    {state.showcaseSlots.length} / 8
                  </p>
                </ChamferPanel>
                <ChamferPanel variant="slate" cut="sm" innerClassName="p-3 space-y-0.5">
                  <p className="text-[#525866] dark:text-[#9AA3AF]">Vendidas</p>
                  <p className="font-mono-num text-base font-semibold text-[#111316] dark:text-[#F8FAFC]">
                    {state.duplicatesSold}
                  </p>
                </ChamferPanel>
                <ChamferPanel variant="slate" cut="sm" innerClassName="p-3 space-y-0.5">
                  <p className="text-[#525866] dark:text-[#9AA3AF]">Intercambios</p>
                  <p className="font-mono-num text-base font-semibold text-[#111316] dark:text-[#F8FAFC]">
                    {state.tradesCompleted}
                  </p>
                </ChamferPanel>
                <ChamferPanel variant="slate" cut="sm" innerClassName="p-3 space-y-0.5">
                  <p className="text-[#525866] dark:text-[#9AA3AF]">Fusiones</p>
                  <p className="font-mono-num text-base font-semibold text-[#111316] dark:text-[#F8FAFC]">
                    {state.fusionsCompleted ?? 0}
                  </p>
                </ChamferPanel>
                <ChamferPanel variant="slate" cut="sm" innerClassName="p-3 space-y-0.5">
                  <p className="text-[#525866] dark:text-[#9AA3AF]">Expediciones</p>
                  <p className="font-mono-num text-base font-semibold text-[#111316] dark:text-[#F8FAFC]">
                    {state.expeditionsCompleted ?? 0}
                  </p>
                </ChamferPanel>
                <ChamferPanel variant="slate" cut="sm" innerClassName="p-3 space-y-0.5">
                  <p className="text-[#525866] dark:text-[#9AA3AF]">Tokens hallados</p>
                  <p className="font-mono-num text-base font-semibold text-[#111316] dark:text-[#F8FAFC]">
                    {state.tokensFound ?? 0}
                  </p>
                </ChamferPanel>
                <ChamferPanel variant="slate" cut="sm" innerClassName="p-3 space-y-0.5">
                  <p className="text-[#525866] dark:text-[#9AA3AF]">Fusión Prodigiosa</p>
                  <p className="font-mono-num text-base font-semibold text-[#111316] dark:text-[#F8FAFC]">
                    {state.prodigiousFusionsCompleted ?? 0}
                  </p>
                </ChamferPanel>
                <ChamferPanel variant="slate" cut="sm" innerClassName="p-3 space-y-0.5">
                  <p className="text-[#525866] dark:text-[#9AA3AF]">Carta más repetida</p>
                  <p className="font-mono-num text-xs font-semibold text-[#111316] dark:text-[#FFE600] truncate">
                    {extraStats.mostDuplicatedCard
                      ? `${CARD_MAP[extraStats.mostDuplicatedCard.cardId]?.title ?? extraStats.mostDuplicatedCard.cardId} (×${extraStats.mostDuplicatedCard.count})`
                      : '—'}
                  </p>
                </ChamferPanel>
              </div>
            </ChamferPanel>

            <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-6 space-y-4">
              <h3 className="font-display text-lg font-semibold text-[#111316] dark:text-[#F8FAFC]">
                Sobres abiertos por tipo
              </h3>
              {extraStats.packBreakdown.length === 0 ? (
                <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">Aún no se ha registrado historial detallado de sobres.</p>
              ) : (
                <div className="space-y-2.5">
                  {extraStats.packBreakdown.map((p) => {
                    const max = extraStats.packBreakdown[0]?.count || 1;
                    const pct = Math.max(4, Math.round((p.count / max) * 100));
                    return (
                      <div key={p.packId} className="space-y-1">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="text-[#111316] dark:text-[#F1F5F9] truncate">{p.name}</span>
                          <span className="font-mono-num text-[#525866] dark:text-[#CBD2D9] shrink-0">{p.count}</span>
                        </div>
                        <div className="w-full h-1.5 bg-[#E2E6EC] dark:bg-[#252B37]">
                          <div className="h-full bg-[#111316] dark:bg-[#FFE600]" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </ChamferPanel>
          </div>

          {/* Arena & DAGlatro Stats */}
          <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-6 space-y-4">
            <h3 className="font-display text-lg font-semibold text-[#111316] dark:text-[#F8FAFC]">
              Modos de juego (Arena PKM{isDaglatroAchUnlocked ? ' y DAGlatro' : ''})
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-xs">
              <ChamferPanel variant="slate" cut="sm" innerClassName="p-3 space-y-0.5">
                <p className="text-[#525866] dark:text-[#9AA3AF]">Arena victorias</p>
                <p className="font-mono-num text-base font-semibold text-[#111316] dark:text-[#F8FAFC]">
                  {state.arenaWins ?? 0}
                </p>
              </ChamferPanel>
              <ChamferPanel variant="slate" cut="sm" innerClassName="p-3 space-y-0.5">
                <p className="text-[#525866] dark:text-[#9AA3AF]">Torre récord</p>
                <p className="font-mono-num text-base font-semibold text-[#111316] dark:text-[#F8FAFC]">
                  Piso {state.arenaTowerRecord ?? 0}
                </p>
              </ChamferPanel>
              <ChamferPanel variant="slate" cut="sm" innerClassName="p-3 space-y-0.5">
                <p className="text-[#525866] dark:text-[#9AA3AF]">Copas ganadas</p>
                <p className="font-mono-num text-base font-semibold text-[#111316] dark:text-[#F8FAFC]">
                  {(state.arenaClaimedCups ?? []).length}
                </p>
              </ChamferPanel>
              {isDaglatroAchUnlocked && (
                <>
                  <ChamferPanel variant="slate" cut="sm" innerClassName="p-3 space-y-0.5">
                    <p className="text-[#525866] dark:text-[#9AA3AF]">DAGlatro victorias</p>
                    <p className="font-mono-num text-base font-semibold text-[#111316] dark:text-[#FFE600]">
                      {state.daglatroStats?.runsWon ?? 0}
                    </p>
                  </ChamferPanel>
                  <ChamferPanel variant="slate" cut="sm" innerClassName="p-3 space-y-0.5">
                    <p className="text-[#525866] dark:text-[#9AA3AF]">Ante máximo</p>
                    <p className="font-mono-num text-base font-semibold text-[#111316] dark:text-[#F8FAFC]">
                      Ante {state.daglatroStats?.highestAnte ?? 0}
                    </p>
                  </ChamferPanel>
                  <ChamferPanel variant="slate" cut="sm" innerClassName="p-3 space-y-0.5">
                    <p className="text-[#525866] dark:text-[#9AA3AF]">Mejor mano</p>
                    <p className="font-mono-num text-base font-semibold text-[#111316] dark:text-[#F8FAFC]">
                      {(state.daglatroStats?.bestHandScore ?? 0).toLocaleString('es-ES')}
                    </p>
                  </ChamferPanel>
                  <ChamferPanel variant="slate" cut="sm" innerClassName="p-3 space-y-0.5">
                    <p className="text-[#525866] dark:text-[#9AA3AF]">Jefes derrotados</p>
                    <p className="font-mono-num text-base font-semibold text-[#111316] dark:text-[#F8FAFC]">
                      {state.daglatroStats?.bossesDefeated ?? 0}
                    </p>
                  </ChamferPanel>
                  <ChamferPanel variant="slate" cut="sm" innerClassName="p-3 space-y-0.5">
                    <p className="text-[#525866] dark:text-[#9AA3AF]">Planetas / Tarots</p>
                    <p className="font-mono-num text-base font-semibold text-[#111316] dark:text-[#F8FAFC]">
                      {state.daglatroStats?.planetsUsed ?? 0} / {state.daglatroStats?.tarotsUsed ?? 0}
                    </p>
                  </ChamferPanel>
                  <ChamferPanel variant="slate" cut="sm" innerClassName="p-3 space-y-0.5">
                    <p className="text-[#525866] dark:text-[#9AA3AF]">Blinds saltadas</p>
                    <p className="font-mono-num text-base font-semibold text-[#111316] dark:text-[#F8FAFC]">
                      {state.daglatroStats?.blindsSkipped ?? 0}
                    </p>
                  </ChamferPanel>
                  <ChamferPanel variant="slate" cut="sm" innerClassName="p-3 space-y-0.5">
                    <p className="text-[#525866] dark:text-[#9AA3AF]">Máx. dinero</p>
                    <p className="font-mono-num text-base font-semibold text-[#111316] dark:text-[#F8FAFC]">
                      ${state.daglatroStats?.maxMoney ?? 0}
                    </p>
                  </ChamferPanel>
                  <ChamferPanel variant="slate" cut="sm" innerClassName="p-3 space-y-0.5">
                    <p className="text-[#525866] dark:text-[#9AA3AF]">Wheel Nope!</p>
                    <p className="font-mono-num text-base font-semibold text-[#111316] dark:text-[#F8FAFC]">
                      {state.daglatroStats?.wheelNopes ?? 0}
                    </p>
                  </ChamferPanel>
                  <ChamferPanel variant="slate" cut="sm" innerClassName="p-3 space-y-0.5">
                    <p className="text-[#525866] dark:text-[#9AA3AF]">Victorias Folio</p>
                    <p className="font-mono-num text-base font-semibold text-[#111316] dark:text-[#F8FAFC]">
                      {state.daglatroStats?.folioWins ?? 0}
                    </p>
                  </ChamferPanel>
                </>
              )}
            </div>
          </ChamferPanel>

          {/* Unlockable Achievements */}
          <div ref={achievementsSectionRef} id="logros-desbloqueables" className="space-y-4 scroll-mt-24">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="font-display text-lg font-semibold text-[#111316] dark:text-[#F8FAFC]">
                Logros desbloqueables
              </h3>
              <span className="font-mono-num text-xs text-[#525866] dark:text-[#9AA3AF]">
                {state.claimedAchievements.length}/{ACHIEVEMENTS.length} completados
              </span>
              {unclaimedAchievementIds.length > 0 && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111316] dark:text-[#FFE600]">
                  <span
                    aria-hidden="true"
                    className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#FFE600] text-[#111316] border border-[#111316] font-mono-num text-[10px] font-bold leading-none"
                  >
                    !
                  </span>
                  <span>{unclaimedAchievementIds.length} por reclamar</span>
                </span>
              )}
              <div className="flex-1 h-1.5 tactical-hatch" aria-hidden="true" />
            </div>

            {/* Category & Status Filters */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5" data-testid="achievement-category-filters">
                {ACHIEVEMENT_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setAchCategory(cat.id)}
                    data-testid={`ach-cat-${cat.id}`}
                    className={`chamfer-sm px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      achCategory === cat.id
                        ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316]'
                        : 'bg-[#E5E9EE] dark:bg-[#1E242E] text-[#4B5262] dark:text-[#CBD2D9] hover:bg-[#111316] dark:hover:bg-[#2A3241] hover:text-white'
                    }`}
                  >
                    {cat.label} ({categoryCounts[cat.id] ?? 0})
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {(
                  [
                    { id: 'todos', label: 'Todos los estados' },
                    { id: 'reclamar', label: `Por reclamar (${unclaimedAchievementIds.length})` },
                    { id: 'pendientes', label: 'Pendientes' },
                    { id: 'reclamados', label: `Reclamados (${state.claimedAchievements.length})` },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setAchStatus(st.id)}
                    className={`chamfer-sm px-2.5 py-1 text-[11px] font-mono-num whitespace-nowrap cursor-pointer border transition-colors ${
                      achStatus === st.id
                        ? 'border-[#111316] dark:border-[#FFE600] bg-[#111316] dark:bg-[#FFE600]/15 text-white dark:text-[#FFE600]'
                        : 'border-[#CBD2D9] dark:border-[#343D4B] text-[#525866] dark:text-[#9AA3AF] hover:border-[#111316] dark:hover:border-[#CBD2D9]'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredAchievements.length === 0 ? (
              <ChamferPanel variant="light" cut="sm" innerClassName="p-8 text-center text-sm text-[#525866] dark:text-[#9AA3AF]">
                No hay logros en esta categoría con el estado seleccionado.
              </ChamferPanel>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredAchievements.map(({ ach, progress, isUnlocked, isClaimed, canClaim, isHiddenAch }) => {
                  const pct = isHiddenAch ? 0 : Math.round((progress / ach.target) * 100);

                  return (
                    <ChamferPanel
                      key={ach.id}
                      variant={canClaim ? 'slate' : 'light'}
                      cut="sm"
                      innerClassName="p-5 flex items-center justify-between gap-4"
                    >
                      <div className="space-y-2 flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {canClaim && (
                              <span
                                data-testid={`ach-alert-${ach.id}`}
                                aria-label="Logro listo para reclamar"
                                className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#FFE600] text-[#111316] border border-[#111316] font-mono-num text-[10px] font-bold leading-none shrink-0"
                              >
                                !
                              </span>
                            )}
                            <h4 className="font-display text-sm font-semibold text-[#111316] dark:text-[#F8FAFC] truncate">
                              {isHiddenAch ? '???' : ach.title}
                            </h4>
                          </div>
                          <span className="font-mono-num text-xs text-[#525866] dark:text-[#9AA3AF] shrink-0">
                            {isHiddenAch ? '?/???' : `${progress}/${ach.target}`}
                          </span>
                        </div>
                        <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">
                          {isHiddenAch
                            ? 'Logro oculto. Sigue explorando y abriendo sobres para descubrir su origen.'
                            : ach.id === 'ach-triple-baka' && isUnlocked
                            ? 'Descubriste la aparición secreta de Tung Tung Tung Sahur Tsundere.'
                            : ach.description}
                        </p>
                        <div className="w-full h-2 bg-[#E2E6EC] dark:bg-[#252B37] tactical-hatch border border-[#CBD2D9] dark:border-[#343D4B]">
                          <div
                            className={`h-full transition-all duration-300 ${
                              isUnlocked ? 'bg-[#FFE600]' : 'bg-[#111316] dark:bg-[#94A3B8]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      {isClaimed ? (
                        <span className="text-xs font-mono-num text-[#111316] dark:text-[#E2E8F0] bg-[#F4F6F8] dark:bg-[#222834] border border-[#CBD2D9] dark:border-[#343D4B] px-2.5 py-1.5 flex items-center gap-1 whitespace-nowrap shrink-0">
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Reclamado</span>
                        </span>
                      ) : (
                        <TacticalButton
                          type="button"
                          variant={isUnlocked ? 'hazard' : 'outline'}
                          size="sm"
                          disabled={!isUnlocked}
                          onClick={() => onClaimAchievement(ach.id)}
                          className="shrink-0"
                        >
                          +{ach.rewardCoins} monedas
                        </TacticalButton>
                      )}
                    </ChamferPanel>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
});
