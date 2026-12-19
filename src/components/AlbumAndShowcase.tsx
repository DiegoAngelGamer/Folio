import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, Filter, HelpCircle, Layers, Lock, Spade, Sparkles, X, Zap } from 'lucide-react';
import { BALATRO_BOOK_SERIES, CARD_MAP, NORMAL_BOOK_SERIES, POKEMON_BOOK_SERIES, PRODIGIOUS_CARDS } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { BookSeriesSpec, OwnedCardInstance, ShowcaseBoardConfig } from '../types/cards';
import {
  BOOK_CATEGORY_REWARDS,
  BOOK_SERIES_REWARDS,
  getBookSeriesSummary,
  getBookSlotView,
  getCategoryRewardKey,
  getProdigiousBookSlots,
  getSeriesRewardKey,
  isCategoryAllOptimal,
} from '../utils/bookLogic';
import { ensureShowcaseConfig, syncShowcaseSlotsFromConfig } from '../utils/showcaseLogic';
import { soundEngine } from '../utils/soundEngine';
import { BookScrollRail, getSeriesIcon } from './BookScrollRail';
import { PlasticSleeveSlot } from './PlasticSleeveSlot';
import { ShowcaseStudio } from './ShowcaseStudio';
import { ChamferPanel, RegistrationMarks, TacticalButton, TacticalSectionHeader } from './TacticalUI';

interface AlbumAndShowcaseProps {
  cards: OwnedCardInstance[];
  albumSlots: Record<string, string>;
  showcaseSlots: string[];
  showcaseConfig?: ShowcaseBoardConfig;
  claimedBookRewards: string[];
  initialMode?: 'album' | 'showcase';
  onUpdateAlbumSlots: (nextSlots: Record<string, string>) => void;
  onUpdateShowcaseSlots: (nextShowcase: string[]) => void;
  onUpdateShowcaseConfig?: (nextConfig: ShowcaseBoardConfig) => void;
  onInspectCard: (card: OwnedCardInstance) => void;
  onOpenHelp?: () => void;
  balatroUnlocked?: boolean;
}

export const AlbumAndShowcase = memo(function AlbumAndShowcase({
  cards,
  albumSlots,
  showcaseSlots,
  showcaseConfig,
  claimedBookRewards,
  initialMode = 'album',
  onUpdateAlbumSlots,
  onUpdateShowcaseSlots,
  onUpdateShowcaseConfig,
  onInspectCard,
  onOpenHelp,
  balatroUnlocked = false,
}: AlbumAndShowcaseProps) {
  const [mode, setMode] = useState<'album' | 'showcase'>(initialMode);
  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);
  const [activeBook, setActiveBook] = useState<'normal' | 'pokemon' | 'balatro' | 'prodigious'>('normal');
  const [bookOpeningNonce, setBookOpeningNonce] = useState(0);
  const [openingCoverKind, setOpeningCoverKind] = useState<'normal' | 'pokemon' | 'balatro' | 'prodigious' | null>(null);
  const openingTimerRef = useRef<number>(0);
  const [bookFilter, setBookFilter] = useState<'all' | 'ready'>('all');
  const [filteredSeriesIds, setFilteredSeriesIds] = useState<string[]>([]);
  const [elevatedSlot, setElevatedSlot] = useState<{
    seriesId: string;
    categoryId: string;
    cardId: string;
  } | null>(null);

  useEffect(() => {
    return () => clearTimeout(openingTimerRef.current);
  }, []);

  const handleSelectBook = (targetBook: 'normal' | 'pokemon' | 'balatro' | 'prodigious') => {
    soundEngine.playPageTurn();
    if (targetBook === 'prodigious') {
      soundEngine.playLenticularShimmer();
    } else if (targetBook === 'pokemon' || targetBook === 'balatro') {
      soundEngine.playCardSnap();
    }
    setActiveBook(targetBook);
    setFilteredSeriesIds([]);
    setElevatedSlot(null);
    setBookOpeningNonce((n) => n + 1);
    setOpeningCoverKind(targetBook);
    clearTimeout(openingTimerRef.current);
    openingTimerRef.current = window.setTimeout(() => {
      setOpeningCoverKind(null);
    }, 480);
  };

  const handleSlotElevate = useCallback(
    (seriesId: string, categoryId: string, cardId: string, elevated: boolean) => {
      setElevatedSlot((prev) => {
        if (elevated) {
          if (prev?.cardId === cardId && prev.categoryId === categoryId) return prev;
          return { seriesId, categoryId, cardId };
        }
        if (prev?.cardId === cardId && prev.categoryId === categoryId) {
          return null;
        }
        return prev;
      });
    },
    []
  );

  const claimedRewardSet = useMemo(() => new Set(claimedBookRewards), [claimedBookRewards]);

  const cardById = useMemo(() => {
    const map = new Map<string, OwnedCardInstance>();
    cards.forEach((c) => map.set(c.instanceId, c));
    return map;
  }, [cards]);

  const normalBookStats = useMemo(() => {
    let total = 0;
    let placed = 0;
    let ready = 0;
    let optimal = 0;
    for (const series of NORMAL_BOOK_SERIES) {
      const s = getBookSeriesSummary(series, cards, albumSlots);
      total += s.total;
      placed += s.placed;
      ready += s.ready;
      optimal += s.optimal;
    }
    return { total, placed, ready, optimal };
  }, [cards, albumSlots]);

  const pokemonBookStats = useMemo(() => {
    let total = 0;
    let placed = 0;
    let ready = 0;
    let optimal = 0;
    for (const series of POKEMON_BOOK_SERIES) {
      const s = getBookSeriesSummary(series, cards, albumSlots);
      total += s.total;
      placed += s.placed;
      ready += s.ready;
      optimal += s.optimal;
    }
    return { total, placed, ready, optimal };
  }, [cards, albumSlots]);

  const balatroBookStats = useMemo(() => {
    let total = 0;
    let placed = 0;
    let ready = 0;
    let optimal = 0;
    for (const series of BALATRO_BOOK_SERIES) {
      const s = getBookSeriesSummary(series, cards, albumSlots);
      total += s.total;
      placed += s.placed;
      ready += s.ready;
      optimal += s.optimal;
    }
    return { total, placed, ready, optimal };
  }, [cards, albumSlots]);

  const isBalatroBookUnlocked =
    balatroUnlocked || balatroBookStats.placed > 0 || balatroBookStats.ready > 0;

  const prodigiousSlots = useMemo(
    () => getProdigiousBookSlots(PRODIGIOUS_CARDS, cards, albumSlots),
    [cards, albumSlots]
  );

  const prodigiousBookStats = useMemo(() => {
    const total = prodigiousSlots.length;
    const placed = prodigiousSlots.filter((s) => s.status === 'placed').length;
    const ready = prodigiousSlots.filter((s) => s.status === 'ready').length;
    const optimal = prodigiousSlots.filter((s) => s.isOptimalPlaced).length;
    return { total, placed, ready, optimal };
  }, [prodigiousSlots]);

  const activeBookStats =
    activeBook === 'prodigious'
      ? prodigiousBookStats
      : activeBook === 'pokemon'
      ? pokemonBookStats
      : activeBook === 'balatro'
      ? balatroBookStats
      : normalBookStats;

  const resolvedShowcaseConfig = useMemo(
    () => ensureShowcaseConfig({ showcaseConfig, showcaseSlots, cards }),
    [showcaseConfig, showcaseSlots, cards]
  );

  const handleChangeShowcaseConfig = useCallback(
    (nextConfig: ShowcaseBoardConfig) => {
      if (onUpdateShowcaseConfig) {
        onUpdateShowcaseConfig(nextConfig);
      } else {
        onUpdateShowcaseSlots(syncShowcaseSlotsFromConfig(nextConfig));
      }
    },
    [onUpdateShowcaseConfig, onUpdateShowcaseSlots]
  );

  const handlePlaceInBook = (cardId: string, instanceId: string) => {
    onUpdateAlbumSlots({
      ...albumSlots,
      [cardId]: instanceId,
    });
  };

  const handleRemoveFromBook = (cardId: string) => {
    const next = { ...albumSlots };
    delete next[cardId];
    onUpdateAlbumSlots(next);
  };

  const scrollToSection = useCallback((elementId: string) => {
    const el = document.getElementById(elementId);
    if (el) {
      soundEngine.playPageTurn();
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleGoToSeries = useCallback(
    (seriesId: string) => {
      if (filteredSeriesIds.length > 0 && !filteredSeriesIds.includes(seriesId)) {
        setFilteredSeriesIds([]);
      }
      window.requestAnimationFrame(() => {
        scrollToSection(`series-${seriesId}`);
      });
    },
    [filteredSeriesIds, scrollToSection]
  );

  const handleToggleFilterSeries = useCallback((seriesId: string) => {
    soundEngine.playCardSnap();
    setFilteredSeriesIds((prev) =>
      prev.includes(seriesId) ? prev.filter((id) => id !== seriesId) : [...prev, seriesId]
    );
  }, []);

  const handleClearFilters = useCallback(() => {
    soundEngine.playPageTurn();
    setFilteredSeriesIds([]);
    setBookFilter('all');
  }, []);

  return (
    <section className="space-y-8">
      <TacticalSectionHeader
        title="Libro de Colección y Vitrina"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            {onOpenHelp && (
              <TacticalButton
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenHelp}
                data-testid="help-btn-album"
              >
                <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ayuda</span>
              </TacticalButton>
            )}
            <ChamferPanel variant="slate" cut="sm" innerClassName="p-1 inline-flex gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setMode('album')}
                data-testid="tab-album"
                className={`chamfer-sm px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  mode === 'album'
                    ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316]'
                    : 'text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] dark:hover:text-white hover:bg-white dark:hover:bg-[#272F3D]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Libro de colección</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('showcase')}
                data-testid="tab-showcase"
                className={`chamfer-sm px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  mode === 'showcase'
                    ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316]'
                    : 'text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] dark:hover:text-white hover:bg-white dark:hover:bg-[#272F3D]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Vitrina 3D</span>
              </button>
            </ChamferPanel>
          </div>
        }
      />

      {/* MODE A: CATEGORIZED VERTICAL COLLECTION BOOK */}
      {mode === 'album' && (
        <div className="space-y-10" data-testid="collection-book">
          {/* Book Selector & Readiness Filter Bar */}
          <ChamferPanel
            variant="light"
            cut="md"
            showMarks
            staggerIndex={0}
            innerClassName="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          >
            <div className="flex flex-wrap items-center gap-3.5 text-xs">
              <div>
                <span className="text-[#525866] dark:text-[#9AA3AF]">
                  {activeBook === 'prodigious'
                    ? 'Prodigiosas colocadas: '
                    : activeBook === 'pokemon'
                    ? 'Pokémon colocadas: '
                    : activeBook === 'balatro'
                    ? isBalatroBookUnlocked
                      ? 'Comodines colocados: '
                      : 'Archivo ???: '
                    : 'Colocadas en libro: '}
                </span>
                <strong className="font-mono-num text-[#111316] dark:text-[#F8FAFC]" data-testid="book-placed-count">
                  {activeBook === 'balatro' && !isBalatroBookUnlocked
                    ? '??? / ???'
                    : `${activeBookStats.placed} / ${activeBookStats.total}`}
                </strong>
              </div>
              <span aria-hidden="true" className="text-[#CBD2D9] dark:text-[#343D4B]">/</span>
              <div>
                <span className="text-[#525866] dark:text-[#9AA3AF]">Óptimas: </span>
                <strong
                  className={`font-mono-num ${
                    activeBookStats.optimal > 0 && (activeBook !== 'balatro' || isBalatroBookUnlocked)
                      ? 'text-[#B45309] dark:text-[#FFE600]'
                      : 'text-[#111316] dark:text-[#F8FAFC]'
                  }`}
                  data-testid="book-optimal-count"
                >
                  {activeBook === 'balatro' && !isBalatroBookUnlocked
                    ? '??? / ???'
                    : `${activeBookStats.optimal} / ${activeBookStats.total}`}
                </strong>
              </div>
              <span aria-hidden="true" className="text-[#CBD2D9] dark:text-[#343D4B]">/</span>
              <div>
                <span className="text-[#525866] dark:text-[#9AA3AF]">Pendientes de colocar (!): </span>
                <strong
                  className={`font-mono-num ${
                    activeBookStats.ready > 0 && (activeBook !== 'balatro' || isBalatroBookUnlocked)
                      ? 'text-[#B91C1C] dark:text-[#F87171]'
                      : 'text-[#111316] dark:text-[#F8FAFC]'
                  }`}
                  data-testid="book-ready-count"
                >
                  {activeBook === 'balatro' && !isBalatroBookUnlocked ? '?' : activeBookStats.ready}
                </strong>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
              {/* Interactive Normal / Pokémon / Prodigioso Book Switcher */}
              <div
                className="flex flex-wrap items-center gap-2"
                role="tablist"
                aria-label="Selector de libro de colección"
                data-testid="book-edition-switcher"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeBook === 'normal'}
                  data-testid="book-switch-normal"
                  onClick={() => handleSelectBook('normal')}
                  className={`group relative chamfer-sm px-3.5 py-2 text-left transition-all cursor-pointer flex items-center gap-2.5 border ${
                    activeBook === 'normal'
                      ? 'bg-[#111316] dark:bg-[#FFE600] text-white dark:text-[#111316] border-[#111316] dark:border-[#FFE600] shadow-md'
                      : 'bg-[#EEF1F5] dark:bg-[#1B202A] text-[#111316] dark:text-[#E2E8F0] border-[#CBD2D9] dark:border-[#323A49] hover:border-[#111316] dark:hover:border-[#FFE600]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`w-1.5 h-6 shrink-0 ${
                      activeBook === 'normal'
                        ? 'bg-[#FFE600] dark:bg-[#111316]'
                        : 'bg-[#64748B] dark:bg-[#475569]'
                    }`}
                  />
                  <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <div className="leading-tight">
                    <span className="block font-display text-xs font-bold tracking-tight">
                      Libro Normal
                    </span>
                    <span
                      className={`block font-mono-num text-[10px] ${
                        activeBook === 'normal'
                          ? 'text-[#CBD2D9] dark:text-[#111316]/80'
                          : 'text-[#525866] dark:text-[#94A3B8]'
                      }`}
                    >
                      {normalBookStats.placed}/{normalBookStats.total} · {normalBookStats.optimal} ópt.
                    </span>
                  </div>
                  {normalBookStats.ready > 0 && (
                    <span
                      aria-label={`${normalBookStats.ready} cartas listas en Libro Normal`}
                      className="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#FFE600] text-[#111316] border border-[#111316] font-mono-num text-[10px] font-bold leading-none"
                    >
                      !
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeBook === 'pokemon'}
                  data-testid="book-switch-pokemon"
                  onClick={() => handleSelectBook('pokemon')}
                  className={`group relative chamfer-sm px-3.5 py-2 text-left transition-all cursor-pointer flex items-center gap-2.5 border ${
                    activeBook === 'pokemon'
                      ? 'bg-[#7F1D1D] dark:bg-[#B91C1C] text-white border-[#FFE600] shadow-[0_6px_18px_-4px_rgba(220,38,38,0.45)]'
                      : 'bg-[#EEF1F5] dark:bg-[#1B202A] text-[#111316] dark:text-[#E2E8F0] border-[#CBD2D9] dark:border-[#323A49] hover:border-[#DC2626] dark:hover:border-[#F87171]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-6 shrink-0"
                    style={{
                      background: 'linear-gradient(180deg, #DC2626 0%, #DC2626 48%, #F8FAFC 52%, #FFE600 100%)',
                    }}
                  />
                  <Zap
                    className={`w-4 h-4 shrink-0 ${
                      activeBook === 'pokemon' ? 'text-[#FFE600]' : 'text-[#DC2626] dark:text-[#F87171]'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="leading-tight">
                    <span className="block font-display text-xs font-bold tracking-tight">
                      Libro Pokémon
                    </span>
                    <span
                      className={`block font-mono-num text-[10px] ${
                        activeBook === 'pokemon'
                          ? 'text-[#FEE2E2]'
                          : 'text-[#525866] dark:text-[#94A3B8]'
                      }`}
                    >
                      {pokemonBookStats.placed}/{pokemonBookStats.total} · {pokemonBookStats.optimal} ópt.
                    </span>
                  </div>
                  {pokemonBookStats.ready > 0 && (
                    <span
                      aria-label={`${pokemonBookStats.ready} cartas listas en Libro Pokémon`}
                      className="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#FFE600] text-[#111316] border border-[#111316] font-mono-num text-[10px] font-bold leading-none"
                    >
                      !
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeBook === 'balatro'}
                  data-testid="book-switch-balatro"
                  onClick={() => handleSelectBook('balatro')}
                  className={`group relative chamfer-sm px-3.5 py-2 text-left transition-all cursor-pointer flex items-center gap-2.5 border ${
                    activeBook === 'balatro'
                      ? isBalatroBookUnlocked
                        ? 'bg-[#881337] dark:bg-[#9F1239] text-white border-[#FACC15] shadow-[0_6px_18px_-4px_rgba(225,29,72,0.45)]'
                        : 'bg-[#141821] text-white border-[#475569] shadow-md'
                      : 'bg-[#EEF1F5] dark:bg-[#1B202A] text-[#111316] dark:text-[#E2E8F0] border-[#CBD2D9] dark:border-[#323A49] hover:border-[#BE123C] dark:hover:border-[#FACC15]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-6 shrink-0"
                    style={{
                      background: isBalatroBookUnlocked
                        ? 'linear-gradient(180deg, #9F1239 0%, #DC2626 50%, #FACC15 100%)'
                        : 'linear-gradient(180deg, #475569 0%, #1E293B 100%)',
                    }}
                  />
                  {isBalatroBookUnlocked ? (
                    <Spade
                      className={`w-4 h-4 shrink-0 ${
                        activeBook === 'balatro' ? 'text-[#FACC15]' : 'text-[#9F1239] dark:text-[#FB7185]'
                      }`}
                      aria-hidden="true"
                    />
                  ) : (
                    <Lock
                      className={`w-4 h-4 shrink-0 ${
                        activeBook === 'balatro' ? 'text-[#94A3B8]' : 'text-[#64748B] dark:text-[#94A3B8]'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <div className="leading-tight">
                    <span className="block font-display text-xs font-bold tracking-tight">
                      {isBalatroBookUnlocked ? 'Libro Balatro' : 'Libro ???'}
                    </span>
                    <span
                      className={`block font-mono-num text-[10px] ${
                        activeBook === 'balatro'
                          ? isBalatroBookUnlocked
                            ? 'text-[#FDE68A]'
                            : 'text-[#94A3B8]'
                          : 'text-[#525866] dark:text-[#94A3B8]'
                      }`}
                    >
                      {isBalatroBookUnlocked
                        ? `${balatroBookStats.placed}/${balatroBookStats.total} · ${balatroBookStats.optimal} ópt.`
                        : '??? / ??? · Bloqueado'}
                    </span>
                  </div>
                  {isBalatroBookUnlocked && balatroBookStats.ready > 0 && (
                    <span
                      aria-label={`${balatroBookStats.ready} comodines listos en Libro Balatro`}
                      className="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#FFE600] text-[#111316] border border-[#111316] font-mono-num text-[10px] font-bold leading-none"
                    >
                      !
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeBook === 'prodigious'}
                  data-testid="book-switch-prodigious"
                  onClick={() => handleSelectBook('prodigious')}
                  className={`group relative chamfer-sm px-3.5 py-2 text-left transition-all cursor-pointer flex items-center gap-2.5 border overflow-hidden ${
                    activeBook === 'prodigious'
                      ? 'bg-[#111316] text-white border-[#67E8F9] shadow-[0_6px_20px_-4px_rgba(103,232,249,0.45)]'
                      : 'bg-[#EEF1F5] dark:bg-[#171C26] text-[#111316] dark:text-[#E2E8F0] border-[#CBD2D9] dark:border-[#323A49] hover:border-[#38BDF8]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-6 shrink-0"
                    style={{
                      background:
                        'linear-gradient(180deg, #F472B6 0%, #FACC15 28%, #34D399 56%, #38BDF8 82%, #A78BFA 100%)',
                    }}
                  />
                  <Sparkles
                    className={`w-4 h-4 shrink-0 ${
                      activeBook === 'prodigious' ? 'text-[#67E8F9]' : 'text-[#0284C7] dark:text-[#67E8F9]'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="leading-tight">
                    <span className="block font-display text-xs font-bold tracking-tight">
                      Libro Prodigioso
                    </span>
                    <span
                      className={`block font-mono-num text-[10px] ${
                        activeBook === 'prodigious'
                          ? 'text-[#A5F3FC]'
                          : 'text-[#525866] dark:text-[#94A3B8]'
                      }`}
                    >
                      {prodigiousBookStats.placed}/{prodigiousBookStats.total} lenticulares
                    </span>
                  </div>
                  {prodigiousBookStats.ready > 0 && (
                    <span
                      aria-label={`${prodigiousBookStats.ready} cartas listas en Libro Prodigioso`}
                      className="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#FFE600] text-[#111316] border border-[#111316] font-mono-num text-[10px] font-bold leading-none"
                    >
                      !
                    </span>
                  )}
                </button>
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setBookFilter('all')}
                  className={`chamfer-sm px-3 py-2 whitespace-nowrap cursor-pointer transition-colors ${
                    bookFilter === 'all'
                      ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] font-medium'
                      : 'bg-[#E5E9EE] dark:bg-[#1E242E] text-[#4B5262] dark:text-[#CBD2D9] hover:bg-[#111316] dark:hover:bg-[#2A3241] hover:text-white'
                  }`}
                >
                  Todas
                </button>
                <button
                  type="button"
                  onClick={() => setBookFilter('ready')}
                  data-testid="filter-ready-btn"
                  className={`chamfer-sm px-3 py-2 whitespace-nowrap cursor-pointer transition-colors ${
                    bookFilter === 'ready'
                      ? 'bg-[#B91C1C] text-white font-medium'
                      : 'bg-[#E5E9EE] dark:bg-[#1E242E] text-[#4B5262] dark:text-[#CBD2D9] hover:bg-[#111316] dark:hover:bg-[#2A3241] hover:text-white'
                  }`}
                >
                  Listas ({activeBookStats.ready})
                </button>
              </div>
            </div>
          </ChamferPanel>

          {/* Animated Collection Book Viewport (Book-Opening Swing + Spread Unfold) */}
          <div className="relative">
            {openingCoverKind && (
              <div
                key={`cover-${openingCoverKind}-${bookOpeningNonce}`}
                aria-hidden="true"
                className={`animate-book-cover-swing pointer-events-none absolute inset-x-0 top-0 h-[420px] z-50 chamfer-lg border-2 flex flex-col justify-between p-8 shadow-2xl ${
                  openingCoverKind === 'prodigious'
                    ? 'bg-[#0F131C] border-[#67E8F9] text-white'
                    : openingCoverKind === 'pokemon'
                    ? 'bg-[#261114] border-[#DC2626] text-white'
                    : openingCoverKind === 'balatro'
                    ? 'bg-[#240B14] border-[#FACC15] text-white'
                    : 'bg-[#1A1E26] border-[#FFE600] text-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-num text-xs uppercase tracking-[0.16em] text-[#94A3B8]">
                    {openingCoverKind === 'prodigious'
                      ? 'EDICIÓN LIMITADA · LENTICULAR'
                      : openingCoverKind === 'pokemon'
                      ? `ARCHIVO POKÉMON TCG · ${POKEMON_BOOK_SERIES[0]?.categories.length ?? 11} CATEGORÍAS`
                      : openingCoverKind === 'balatro'
                      ? isBalatroBookUnlocked
                        ? 'ARCHIVO BALATRO · 150 COMODINES'
                        : 'ARCHIVO SELLADO · ???'
                      : 'ARCHIVO GENERAL'}
                  </span>
                  <span
                    className="w-24 h-1.5"
                    style={{
                      background:
                        openingCoverKind === 'prodigious'
                          ? 'linear-gradient(90deg, #F472B6, #FACC15, #34D399, #38BDF8, #A78BFA)'
                          : openingCoverKind === 'pokemon'
                          ? 'linear-gradient(90deg, #DC2626 0%, #DC2626 50%, #FFE600 100%)'
                          : openingCoverKind === 'balatro'
                          ? isBalatroBookUnlocked
                            ? 'linear-gradient(90deg, #881337 0%, #DC2626 50%, #FACC15 100%)'
                            : 'linear-gradient(90deg, #334155 0%, #64748B 100%)'
                          : '#FFE600',
                    }}
                  />
                </div>
                <div className="space-y-2">
                  <p className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                    {openingCoverKind === 'prodigious'
                      ? 'Libro Prodigioso'
                      : openingCoverKind === 'pokemon'
                      ? 'Libro Pokémon TCG'
                      : openingCoverKind === 'balatro'
                      ? isBalatroBookUnlocked
                        ? 'Libro Balatro'
                        : 'Libro ???'
                      : 'Libro de Colección Normal'}
                  </p>
                  <p className="text-sm text-[#CBD2D9]">
                    {openingCoverKind === 'prodigious'
                      ? 'Versiones lenticulares exclusivas · Sin serie ni categoría'
                      : openingCoverKind === 'pokemon'
                      ? 'Ilustraciones oficiales, Pikachus disfrazados y recompensas por subcategoría'
                      : openingCoverKind === 'balatro'
                      ? isBalatroBookUnlocked
                        ? 'Los 150 comodines oficiales por rareza y sus recompensas por sección'
                        : 'Señal oculta · Sigue abriendo sobres para descubrir este archivo.'
                      : 'Series completas, subcategorías y recompensas'}
                  </p>
                </div>
                <div className="h-2 w-40 tactical-hatch opacity-60" />
              </div>
            )}

            <div
              key={`book-spread-${activeBook}-${bookOpeningNonce}`}
              className={bookOpeningNonce > 0 ? 'animate-book-spread-open' : ''}
            >
              {activeBook === 'balatro' && !isBalatroBookUnlocked ? (
                <ChamferPanel
                  variant="dark"
                  cut="lg"
                  showMarks
                  innerClassName="p-8 sm:p-14 text-center space-y-5 relative overflow-hidden"
                >
                  <div
                    data-testid="balatro-book-locked"
                    className="relative z-10 max-w-xl mx-auto space-y-4"
                  >
                    <div className="w-14 h-14 mx-auto chamfer-sm bg-[#1E2430] border border-[#475569] flex items-center justify-center">
                      <Lock className="w-7 h-7 text-[#94A3B8]" aria-hidden="true" />
                    </div>
                    <p className="font-mono-num text-[11px] uppercase tracking-[0.2em] text-[#94A3B8]">
                      ARCHIVO CLASIFICADO · ??? / ???
                    </p>
                    <h3 className="font-display text-2xl sm:text-3xl font-bold text-white">
                      Libro ??? — Acceso bloqueado
                    </h3>
                    <p className="text-sm text-[#CBD2D9] leading-relaxed">
                      Este volumen permanece sellado. Solo se revelará cuando encuentres cierta presencia inesperada mientras abres sobres.
                    </p>
                    <div className="pt-2 flex items-center justify-center gap-2 font-mono-num text-xs text-[#94A3B8]">
                      <span className="px-2.5 py-1 bg-white/5 border border-white/10">??? · Bloqueado</span>
                      <span className="px-2.5 py-1 bg-white/5 border border-white/10">Sin registros</span>
                    </div>
                  </div>
                </ChamferPanel>
              ) : activeBook === 'normal' || activeBook === 'pokemon' || activeBook === 'balatro' ? (() => {
                const targetSeriesList: BookSeriesSpec[] =
                  activeBook === 'balatro'
                    ? BALATRO_BOOK_SERIES
                    : activeBook === 'pokemon'
                    ? POKEMON_BOOK_SERIES
                    : NORMAL_BOOK_SERIES;
                const currentSummaryStats =
                  activeBook === 'balatro'
                    ? balatroBookStats
                    : activeBook === 'pokemon'
                    ? pokemonBookStats
                    : normalBookStats;
                const activeFilteredSeries =
                  filteredSeriesIds.length > 0
                    ? targetSeriesList.filter((s) => filteredSeriesIds.includes(s.id))
                    : [];
                const renderedSeriesList: BookSeriesSpec[] =
                  activeFilteredSeries.length > 0 ? activeFilteredSeries : targetSeriesList;
                const hasAnyActiveFilter =
                  activeFilteredSeries.length > 0 || bookFilter === 'ready';
                return (
                /* Series Chapters (Ordered Vertical Scroll) + Sticky Endfield Right Progress Rail */
                <div
                  className="flex items-start gap-6 relative"
                  data-testid={
                    activeBook === 'balatro'
                      ? 'balatro-book-view'
                      : activeBook === 'pokemon'
                      ? 'pokemon-book-view'
                      : 'normal-book-view'
                  }
                >
                  <div className="flex-1 min-w-0 space-y-14 relative">
                    {renderedSeriesList.map((series) => {
                      const summary = getBookSeriesSummary(series, cards, albumSlots);
                      const pct = summary.total > 0 ? Math.round((summary.placed / summary.total) * 100) : 0;
                      const isSeriesElevated = elevatedSlot?.seriesId === series.id;
                      const seriesRewardCoins = BOOK_SERIES_REWARDS[series.id] ?? 600;
                      const seriesCompleted =
                        (summary.total > 0 && summary.placed === summary.total) ||
                        claimedRewardSet.has(getSeriesRewardKey(series.id));

                      return (
                        <section
                          key={series.id}
                          id={`series-${series.id}`}
                          data-testid={`book-series-${series.id}`}
                          className={`relative space-y-8 scroll-mt-6 ${isSeriesElevated ? 'z-40' : 'z-10'}`}
                        >
                          {/* Series Title Header */}
                          <div className="border-t-2 border-[#111316] dark:border-[#FFE600]/80 pt-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
                            <div className="space-y-2 flex-1">
                              <div className="flex items-center gap-2.5 max-w-xs" aria-hidden="true">
                                <span className="w-2.5 h-2.5 bg-[#FFE600] border border-[#111316] shrink-0" />
                                <div className="flex-1 h-1.5 tactical-hatch" />
                              </div>
                              <div className="flex flex-wrap items-baseline gap-3">
                                <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111316] dark:text-[#F8FAFC]">
                                  {series.title}
                                </h3>
                                <span
                                  data-testid={`series-reward-${series.id}`}
                                  className={`inline-flex items-center gap-1.5 font-mono-num text-xs ${
                                    seriesCompleted ? 'text-[#047857] dark:text-[#34D399] font-semibold' : 'text-[#525866] dark:text-[#9AA3AF]'
                                  }`}
                                >
                                  {seriesCompleted && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                                  <span>
                                    {seriesCompleted
                                      ? `Serie completa · +${seriesRewardCoins} monedas`
                                      : `Recompensa serie: +${seriesRewardCoins} monedas`}
                                  </span>
                                </span>
                              </div>
                            </div>

                            <div className="w-full md:w-72 space-y-1.5 shrink-0">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="text-[#525866] dark:text-[#9AA3AF]">Progreso de serie</span>
                                <span className="font-mono-num font-semibold text-[#111316] dark:text-[#F8FAFC] whitespace-nowrap">
                                  {summary.placed} / {summary.total}
                                  <span className="text-[#B45309] dark:text-[#FFE600] ml-2">
                                    · {summary.optimal}/{summary.total} ópt.
                                  </span>
                                </span>
                              </div>
                              <div className="w-full h-2 bg-[#E2E6EC] dark:bg-[#222834] tactical-hatch border border-[#CBD2D9] dark:border-[#343D4B]">
                                <div
                                  className="h-full bg-[#FFE600] transition-all duration-300"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </div>

                          {/* Categories Within Series */}
                          <div className="space-y-10 relative">
                            {series.categories.map((category, catIdx) => {
                              const slotViews = category.cardIds
                                .map((id) => CARD_MAP[id])
                                .filter((def): def is NonNullable<typeof def> => Boolean(def))
                                .map((def) => getBookSlotView(def, cards, albumSlots));

                              const visibleSlots =
                                bookFilter === 'ready'
                                  ? slotViews.filter((s) => s.status === 'ready')
                                  : slotViews;

                              if (bookFilter === 'ready' && visibleSlots.length === 0) {
                                return null;
                              }

                              const catPlaced = slotViews.filter((s) => s.status === 'placed').length;
                              const catReady = slotViews.filter((s) => s.status === 'ready').length;
                              const catOptimal = slotViews.filter((s) => s.isOptimalPlaced).length;
                              const catAllOptimal = isCategoryAllOptimal(slotViews);
                              const catRewardCoins = BOOK_CATEGORY_REWARDS[category.id] ?? 200;
                              const catCompleted =
                                (slotViews.length > 0 && catPlaced === slotViews.length) ||
                                claimedRewardSet.has(getCategoryRewardKey(category.id));
                              const isCatElevated =
                                elevatedSlot?.seriesId === series.id &&
                                elevatedSlot?.categoryId === category.id;

                              return (
                                <div
                                  key={category.id}
                                  id={`cat-${category.id}`}
                                  data-testid={`book-category-${category.id}`}
                                  className={`relative space-y-4 scroll-mt-6 ${isCatElevated ? 'z-40' : 'z-10'}`}
                                >
                                  {/* Category Header Bar */}
                                  <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[#D5DCE4] dark:border-[#2E3644] pb-2.5">
                                    <div className="flex flex-wrap items-baseline gap-2.5">
                                      <span className="font-mono-num text-xs text-[#71717A] dark:text-[#9AA3AF]">
                                        {String(catIdx + 1).padStart(2, '0')}.
                                      </span>
                                      <h4 className="font-display text-lg font-bold text-[#0B0B0C] dark:text-[#F8FAFC]">
                                        {category.title}
                                      </h4>
                                      <span aria-hidden="true" className="text-[#CBD2D9] dark:text-[#343D4B]">·</span>
                                      <p className="text-xs text-[#52525B] dark:text-[#9AA3AF]">{category.subtitle}</p>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-3 text-xs font-mono-num">
                                      <span
                                        data-testid={`category-reward-${category.id}`}
                                        className={`inline-flex items-center gap-1 ${
                                          catCompleted ? 'text-[#047857] dark:text-[#34D399] font-semibold' : 'text-[#64748B] dark:text-[#9AA3AF]'
                                        }`}
                                      >
                                        {catCompleted && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                                        <span>
                                          {catCompleted
                                            ? `Completa (+${catRewardCoins})`
                                            : `+${catRewardCoins} monedas`}
                                        </span>
                                      </span>
                                      <span aria-hidden="true" className="text-[#CBD2D9] dark:text-[#343D4B]">·</span>
                                      {catReady > 0 && (
                                        <span className="text-[#B91C1C] dark:text-[#F87171] font-semibold">
                                          ! {catReady} por colocar
                                        </span>
                                      )}
                                      <span
                                        data-testid={`category-optimal-${category.id}`}
                                        className={
                                          catAllOptimal
                                            ? 'text-[#B45309] dark:text-[#FFE600] font-bold'
                                            : 'text-[#71717A] dark:text-[#9AA3AF]'
                                        }
                                      >
                                        {catAllOptimal ? '★ ' : ''}
                                        {catOptimal}/{slotViews.length} óptimas
                                      </span>
                                      <span className="text-[#52525B] dark:text-[#CBD2D9] font-semibold">
                                        {catPlaced} / {slotViews.length}
                                      </span>
                                    </div>
                                  </div>

                                  {/* Elevated Open Binder Sheet (Non-clipping so lifted cards & copy menus float freely) */}
                                  <div
                                    data-testid={`binder-page-${category.id}`}
                                    data-all-optimal={catAllOptimal ? 'true' : 'false'}
                                    className="relative overflow-visible px-5 pt-10 pb-7 sm:px-8 sm:pt-12 sm:pb-9 flex gap-5"
                                  >
                                    {/* Elevated Chamfered Binder Sheet Backdrop (pointer-events-none so children overflow freely) */}
                                    <div
                                      aria-hidden="true"
                                      className="pointer-events-none absolute inset-0"
                                      style={{
                                        filter: catAllOptimal
                                          ? 'drop-shadow(0 16px 32px rgba(217, 119, 6, 0.25)) drop-shadow(0 4px 10px rgba(250, 204, 21, 0.16))'
                                          : 'drop-shadow(0 14px 26px rgba(17, 19, 22, 0.13)) drop-shadow(0 3px 6px rgba(17, 19, 22, 0.06))',
                                      }}
                                    >
                                      <div
                                        className={`w-full h-full p-[1px] chamfer-lg ${
                                          catAllOptimal
                                            ? 'bg-gradient-to-br from-[#B45309] via-[#FFE600] to-[#D97706]'
                                            : catCompleted
                                            ? 'bg-[#111316] dark:bg-[#FFE600]'
                                            : 'bg-[#BCC4D0] dark:bg-[#313947]'
                                        }`}
                                      >
                                        <div
                                          className={`relative w-full h-full chamfer-lg overflow-hidden ${
                                            catAllOptimal
                                              ? 'bg-gradient-to-br from-[#FFFBEB] via-[#FEF3C7] to-[#FDE68A]/85 dark:from-[#2B210B] dark:via-[#221A09] dark:to-[#181207]'
                                              : 'bg-gradient-to-b from-[#FFFFFF] via-[#FCFDFF] to-[#F7F9FB] dark:from-[#161B24] dark:via-[#141922] dark:to-[#11151D]'
                                          }`}
                                        >
                                          <RegistrationMarks tone="dark" />
                                          {/* Subtle Top Highlighter Edge */}
                                          <div className="absolute inset-x-0 top-0 h-px bg-white dark:bg-white/10" />
                                          {catAllOptimal ? (
                                            <>
                                              <div className="absolute inset-x-0 top-0 h-[4px] bg-gradient-to-r from-[#B45309] via-[#FFE600] to-[#D97706]" />
                                              <div className="animate-gold-sheet-shimmer absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/60 dark:via-[#FFE600]/18 to-transparent" />
                                            </>
                                          ) : (
                                            catCompleted && (
                                              <div className="absolute inset-x-0 top-0 h-[3px] bg-[#FFE600]" />
                                            )
                                          )}
                                        </div>
                                      </div>
                                    </div>

                                    {/* Subtle Binder Ring Spine */}
                                    <div
                                      className={`relative z-10 hidden lg:flex flex-col justify-around py-8 pr-5 border-r ${
                                        catAllOptimal
                                          ? 'border-[#E6C567] dark:border-[#785B16]'
                                          : 'border-[#DCE2EA] dark:border-[#2B3340]'
                                      }`}
                                      aria-hidden="true"
                                    >
                                      {[0, 1, 2].map((ring) => (
                                        <div
                                          key={ring}
                                          className={`w-5 h-5 chamfer-sm border-2 shadow-inner ${
                                            catAllOptimal
                                              ? 'border-[#B45309] dark:border-[#FFE600]/75 bg-[#FEF3C7] dark:bg-[#191306]'
                                              : 'border-[#6B7482] dark:border-[#4B5565] bg-[#EBEEF1] dark:bg-[#0D1015]'
                                          }`}
                                        />
                                      ))}
                                    </div>

                                    {/* Ordered Pocket Grid */}
                                    <div className="relative z-20 flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-12 justify-items-center overflow-visible">
                                      {visibleSlots.map((slotView) => (
                                        <PlasticSleeveSlot
                                          key={slotView.card.id}
                                          slot={slotView}
                                          onPlaceCard={handlePlaceInBook}
                                          onRemoveCard={handleRemoveFromBook}
                                          onInspectCard={onInspectCard}
                                          onElevateChange={(cardId, isElev) =>
                                            handleSlotElevate(series.id, category.id, cardId, isElev)
                                          }
                                        />
                                      ))}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </section>
                      );
                    })}

                    {bookFilter === 'ready' && currentSummaryStats.ready === 0 && (
                      <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-12 text-center space-y-2">
                        <p className="text-sm font-medium text-[#111316] dark:text-[#F8FAFC]">
                          No tienes cartas pendientes de colocar en este momento.
                        </p>
                        <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">
                          {activeBook === 'balatro'
                            ? 'Abre Sobres Balatro para descubrir los 150 comodines y recibir avisos (!).'
                            : activeBook === 'pokemon'
                            ? 'Abre Sobres Pokémon para descubrir nuevas cartas de Pokémon y recibir avisos (!).'
                            : 'Abre más sobres para descubrir nuevas piezas y recibir avisos con exclamación (!) en su hueco correspondiente.'}
                        </p>
                      </ChamferPanel>
                    )}
                    {hasAnyActiveFilter && (
                      <div
                        data-testid="applied-filters-bar"
                        className="sticky bottom-3 z-30 flex flex-wrap items-center justify-between gap-3 px-4 py-3 chamfer-md border-2 border-[#111316] dark:border-[#FFE600]/80 bg-[#FFFFFF]/95 dark:bg-[#111622]/95 backdrop-blur-md shadow-[0_12px_32px_rgba(0,0,0,0.28)]"
                      >
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span className="inline-flex items-center gap-1.5 font-mono-num text-[10px] font-bold uppercase tracking-[0.14em] text-[#334155] dark:text-[#FFE600] shrink-0">
                            <Filter className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Filtros aplicados</span>
                          </span>
                          {bookFilter === 'ready' && (
                            <button
                              type="button"
                              onClick={() => setBookFilter('all')}
                              className="inline-flex items-center gap-1 px-2 py-1 chamfer-sm border border-[#111316]/25 dark:border-[#FFE600]/50 bg-[#FEFCE8] dark:bg-[#2B230B] text-[#111316] dark:text-[#FFE600] text-[11px] font-semibold hover:opacity-85 cursor-pointer"
                            >
                              <span>Por colocar (!)</span>
                              <X className="w-3 h-3" aria-hidden="true" />
                            </button>
                          )}
                          {activeFilteredSeries.map((s) => {
                            const Icon = getSeriesIcon(s.id);
                            return (
                              <button
                                key={s.id}
                                type="button"
                                data-testid={`applied-filter-chip-${s.id}`}
                                onClick={() => handleToggleFilterSeries(s.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 chamfer-sm border border-[#111316] bg-[#FFE600] text-[#111316] text-[11px] font-bold hover:brightness-95 cursor-pointer"
                              >
                                <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>{s.title.replace(/^Serie\s+/i, '')}</span>
                                <X className="w-3 h-3 shrink-0" aria-hidden="true" />
                              </button>
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          data-testid="clear-all-filters-btn"
                          onClick={handleClearFilters}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 chamfer-sm border border-[#111316] dark:border-[#FFE600] bg-[#111316] text-[#FFE600] dark:bg-[#FFE600] dark:text-[#111316] font-mono-num text-[10px] font-bold uppercase tracking-wider hover:opacity-90 transition-opacity cursor-pointer shrink-0"
                        >
                          <X className="w-3 h-3" aria-hidden="true" />
                          <span>Quitar filtros</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <BookScrollRail
                    seriesList={targetSeriesList}
                    cards={cards}
                    albumSlots={albumSlots}
                    bookFilter={bookFilter}
                    filteredSeriesIds={filteredSeriesIds}
                    onGoToSeries={handleGoToSeries}
                    onToggleFilterSeries={handleToggleFilterSeries}
                    onClearFilters={handleClearFilters}
                    onJumpTo={scrollToSection}
                  />
                </div>
                );
              })() : (
                /* PRODIGIOUS COLLECTION BOOK (No series, no categories, no completion rewards) */
                <div className="space-y-6 relative" data-testid="prodigious-book-view">
                  <div className="border-t-2 border-[#38BDF8]/80 pt-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex items-center gap-2.5 max-w-xs" aria-hidden="true">
                        <span
                          className="w-2.5 h-2.5 shrink-0"
                          style={{
                            background:
                              'linear-gradient(135deg, #F472B6, #FACC15, #34D399, #38BDF8, #A78BFA)',
                          }}
                        />
                        <div className="flex-1 h-1.5 tactical-hatch" />
                      </div>
                      <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111316] dark:text-[#F8FAFC]">
                        Libro Prodigioso
                      </h3>
                      <p className="text-xs text-[#525866] dark:text-[#94A3B8] max-w-2xl">
                        Ediciones lenticulares exclusivas sin serie, categoría ni recompensas de colección. Se consiguen en su formato lenticular, mediante Fusión Prodigiosa (22–50 copias) o por hitos especiales.
                      </p>
                    </div>
                  </div>

                  {(() => {
                    const visibleProdigiousSlots =
                      bookFilter === 'ready'
                        ? prodigiousSlots.filter((s) => s.status === 'ready')
                        : prodigiousSlots;

                    if (bookFilter === 'ready' && visibleProdigiousSlots.length === 0) {
                      return (
                        <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-12 text-center space-y-2">
                          <p className="text-sm font-medium text-[#111316] dark:text-[#F8FAFC]">
                            No tienes ediciones prodigiosas pendientes de colocar.
                          </p>
                          <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">
                            Consíguelas en sobres con acabado Lenticular 3D, en Fusión Prodigiosa o completando sus requisitos de logros.
                          </p>
                        </ChamferPanel>
                      );
                    }

                    const isProdigiousElevated = elevatedSlot?.seriesId === 'prodigious';
                    const isProdigiousAllOptimal = isCategoryAllOptimal(prodigiousSlots);

                    return (
                      <div
                        data-testid="binder-page-prodigious"
                        data-all-optimal={isProdigiousAllOptimal ? 'true' : 'false'}
                        className={`relative overflow-visible px-5 pt-10 pb-7 sm:px-8 sm:pt-12 sm:pb-9 flex gap-5 ${
                          isProdigiousElevated ? 'z-40' : 'z-10'
                        }`}
                      >
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0"
                          style={{
                            filter: isProdigiousAllOptimal
                              ? 'drop-shadow(0 16px 32px rgba(217, 119, 6, 0.25)) drop-shadow(0 3px 12px rgba(56, 189, 248, 0.14))'
                              : 'drop-shadow(0 14px 28px rgba(17, 19, 22, 0.16)) drop-shadow(0 3px 10px rgba(56, 189, 248, 0.12))',
                          }}
                        >
                          <div
                            className="w-full h-full p-[1px] chamfer-lg"
                            style={{
                              background: isProdigiousAllOptimal
                                ? 'linear-gradient(135deg, #B45309, #FFE600, #38BDF8, #D97706)'
                                : 'linear-gradient(135deg, rgba(244,114,182,0.55), rgba(250,204,21,0.45), rgba(52,211,153,0.55), rgba(56,189,248,0.65), rgba(167,139,250,0.55))',
                            }}
                          >
                            <div
                              className={`relative w-full h-full chamfer-lg overflow-hidden ${
                                isProdigiousAllOptimal
                                  ? 'bg-gradient-to-br from-[#FFFBEB] via-[#FEF3C7] to-[#FDE68A]/85 dark:from-[#2B210B] dark:via-[#221A09] dark:to-[#181207]'
                                  : 'bg-gradient-to-b from-[#FFFFFF] via-[#F9FBFF] to-[#F3F7FC] dark:from-[#151A25] dark:via-[#131823] dark:to-[#0F141D]'
                              }`}
                            >
                              <RegistrationMarks tone="dark" />
                              <div
                                className="absolute inset-x-0 top-0 h-[3px] opacity-85"
                                style={{
                                  background: isProdigiousAllOptimal
                                    ? 'linear-gradient(90deg, #B45309, #FFE600, #38BDF8, #D97706)'
                                    : 'linear-gradient(90deg, #F472B6, #FACC15, #34D399, #38BDF8, #A78BFA)',
                                }}
                              />
                              {isProdigiousAllOptimal && (
                                <div className="animate-gold-sheet-shimmer absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/60 dark:via-[#FFE600]/18 to-transparent" />
                              )}
                            </div>
                          </div>
                        </div>

                        <div
                          className="relative z-10 hidden lg:flex flex-col justify-around py-8 pr-5 border-r border-[#DCE2EA] dark:border-[#2B3340]"
                          aria-hidden="true"
                        >
                          {[0, 1, 2].map((ring) => (
                            <div
                              key={ring}
                              className="w-5 h-5 chamfer-sm border-2 border-[#38BDF8]/70 bg-[#EBEEF1] dark:bg-[#0D1015] shadow-inner"
                            />
                          ))}
                        </div>

                        <div className="relative z-20 flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-12 justify-items-center overflow-visible">
                          {visibleProdigiousSlots.map((slotView) => (
                            <PlasticSleeveSlot
                              key={slotView.card.id}
                              slot={slotView}
                              onPlaceCard={handlePlaceInBook}
                              onRemoveCard={handleRemoveFromBook}
                              onInspectCard={onInspectCard}
                              onElevateChange={(cardId, isElev) =>
                                handleSlotElevate('prodigious', 'prodigious', cardId, isElev)
                              }
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODE B: REVAMPED 3D SHOWCASE & CRAFT CORKBOARD STUDIO */}
      {mode === 'showcase' && (
        <ShowcaseStudio
          config={resolvedShowcaseConfig}
          cards={cards}
          onChangeConfig={handleChangeShowcaseConfig}
          onInspectCard={onInspectCard}
        />
      )}
    </section>
  );
});
