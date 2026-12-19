import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, HelpCircle, Layers, Lock, Search, Spade, Sparkles, Sun, X, Zap } from 'lucide-react';
import { BALATRO_BOOK_SERIES, CARD_MAP, NORMAL_BOOK_SERIES, POKEMON_BOOK_SERIES, PRODIGIOUS_CARDS } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { BookSeriesSpec, OwnedCardInstance, ShowcaseCaseType } from '../types/cards';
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
import { soundEngine } from '../utils/soundEngine';
import { BookScrollRail } from './BookScrollRail';
import { CollectibleCard } from './CollectibleCard';
import { PlasticSleeveSlot } from './PlasticSleeveSlot';
import { ChamferPanel, RegistrationMarks, TacticalButton, TacticalOrnamentStrip, TacticalSectionHeader } from './TacticalUI';

interface AlbumAndShowcaseProps {
  cards: OwnedCardInstance[];
  albumSlots: Record<string, string>;
  showcaseSlots: string[];
  claimedBookRewards: string[];
  onUpdateAlbumSlots: (nextSlots: Record<string, string>) => void;
  onUpdateShowcaseSlots: (nextShowcase: string[]) => void;
  onInspectCard: (card: OwnedCardInstance) => void;
  onOpenHelp?: () => void;
  balatroUnlocked?: boolean;
}

export const AlbumAndShowcase = memo(function AlbumAndShowcase({
  cards,
  albumSlots,
  showcaseSlots,
  claimedBookRewards,
  onUpdateAlbumSlots,
  onUpdateShowcaseSlots,
  onInspectCard,
  onOpenHelp,
  balatroUnlocked = false,
}: AlbumAndShowcaseProps) {
  const [mode, setMode] = useState<'album' | 'showcase'>('album');
  const [activeBook, setActiveBook] = useState<'normal' | 'pokemon' | 'balatro' | 'prodigious'>('normal');
  const [bookOpeningNonce, setBookOpeningNonce] = useState(0);
  const [openingCoverKind, setOpeningCoverKind] = useState<'normal' | 'pokemon' | 'balatro' | 'prodigious' | null>(null);
  const openingTimerRef = useRef<number>(0);
  const [bookFilter, setBookFilter] = useState<'all' | 'ready'>('all');
  const [addingToShowcase, setAddingToShowcase] = useState(false);
  const [showcaseSearch, setShowcaseSearch] = useState('');
  const [selectedCaseType, setSelectedCaseType] = useState<ShowcaseCaseType>('onetouch');
  const [shelfLightX, setShelfLightX] = useState(50);
  const [lightsOff, setLightsOff] = useState(false);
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

  const showcaseEntries = useMemo(
    () =>
      showcaseSlots
        .filter((entry): entry is string => typeof entry === 'string' && entry.includes(':'))
        .map((entry) => {
          const [instanceId, caseType] = entry.split(':');
          const instance = cardById.get(instanceId);
          if (!instance) return null;
          return {
            instance,
            caseType: (caseType === 'toploader' ? 'toploader' : 'onetouch') as ShowcaseCaseType,
          };
        })
        .filter((x): x is { instance: OwnedCardInstance; caseType: ShowcaseCaseType } => x !== null),
    [showcaseSlots, cardById]
  );

  const showcaseIds = useMemo(
    () => new Set(showcaseEntries.map((e) => e.instance.instanceId)),
    [showcaseEntries]
  );

  const availableForShowcase = useMemo(
    () =>
      cards
        .filter((c) => !showcaseIds.has(c.instanceId))
        .sort((a, b) => FINISH_MAP[b.finishId].order - FINISH_MAP[a.finishId].order),
    [cards, showcaseIds]
  );

  const filteredAvailableForShowcase = useMemo(() => {
    const q = showcaseSearch.trim().toLowerCase();
    if (!q) return availableForShowcase;
    return availableForShowcase.filter((item) => {
      const def = CARD_MAP[item.cardId];
      if (!def) return false;
      const finishName = FINISH_MAP[item.finishId]?.name ?? '';
      const serialStr = `#${String(item.serial).padStart(4, '0')}`;
      return (
        def.title.toLowerCase().includes(q) ||
        def.id.toLowerCase().includes(q) ||
        def.setNumber.toLowerCase().includes(q) ||
        def.series.toLowerCase().includes(q) ||
        (def.bookCategory ?? '').toLowerCase().includes(q) ||
        (def.artists?.some((a) => a.name.toLowerCase().includes(q)) ?? false) ||
        finishName.toLowerCase().includes(q) ||
        serialStr.includes(q)
      );
    });
  }, [availableForShowcase, showcaseSearch]);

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

  const scrollToSection = (elementId: string) => {
    const el = document.getElementById(elementId);
    if (el) {
      soundEngine.playPageTurn();
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const addShowcaseCard = (instanceId: string) => {
    if (showcaseEntries.length >= 6) return;
    soundEngine.playAlbumPlace();
    onUpdateShowcaseSlots([...showcaseSlots, `${instanceId}:${selectedCaseType}`]);
    setAddingToShowcase(false);
  };

  const removeShowcaseCard = (instanceId: string) => {
    soundEngine.playCardSlide();
    onUpdateShowcaseSlots(showcaseSlots.filter((e) => !e.startsWith(`${instanceId}:`)));
  };

  const toggleCaseType = (instanceId: string) => {
    soundEngine.playCardSnap();
    onUpdateShowcaseSlots(
      showcaseSlots.map((entry) => {
        const [id, ct] = entry.split(':');
        if (id !== instanceId) return entry;
        return `${id}:${ct === 'onetouch' ? 'toploader' : 'onetouch'}`;
      })
    );
  };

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
                    {targetSeriesList.map((series) => {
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
                  </div>

                  <BookScrollRail
                    seriesList={targetSeriesList}
                    cards={cards}
                    albumSlots={albumSlots}
                    bookFilter={bookFilter}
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

      {/* MODE B: 3D SHOWCASE SHELF */}
      {mode === 'showcase' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-xs text-[#525866] dark:text-[#9AA3AF]">
                <span>Foco ambiental</span>
                <input
                  type="range"
                  min={10}
                  max={90}
                  value={shelfLightX}
                  onChange={(e) => setShelfLightX(Number(e.target.value))}
                  className="w-28 accent-[#111316] dark:accent-[#FFE600]"
                />
              </label>
              <TacticalButton
                type="button"
                variant={lightsOff ? 'hazard' : 'outline'}
                size="sm"
                onClick={() => setLightsOff((v) => !v)}
              >
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lightsOff ? 'Encender sala' : 'Apagar la luz'}</span>
              </TacticalButton>
            </div>

            <TacticalButton
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setAddingToShowcase((v) => !v)}
              disabled={showcaseEntries.length >= 6}
              data-testid="add-showcase-btn"
            >
              {showcaseEntries.length >= 6 ? 'Vitrina completa (6/6)' : 'Añadir pieza a vitrina'}
            </TacticalButton>
          </div>

          {addingToShowcase && (
            <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE1E7] dark:border-[#2E3644] pb-3">
                <h3 className="font-display text-base font-semibold text-[#111316] dark:text-[#F8FAFC]">
                  Elegir carta y carcasa protectora
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedCaseType('onetouch')}
                    className={`chamfer-sm px-3 py-1 text-xs border cursor-pointer transition-colors ${
                      selectedCaseType === 'onetouch'
                        ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] border-[#111316] dark:border-[#FFE600]'
                        : 'bg-white dark:bg-[#1D222C] text-[#525866] dark:text-[#CBD2D9] border-[#CBD2D9] dark:border-[#343D4B]'
                    }`}
                  >
                    Carcasa magnética (One-Touch)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedCaseType('toploader')}
                    className={`chamfer-sm px-3 py-1 text-xs border cursor-pointer transition-colors ${
                      selectedCaseType === 'toploader'
                        ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] border-[#111316] dark:border-[#FFE600]'
                        : 'bg-white dark:bg-[#1D222C] text-[#525866] dark:text-[#CBD2D9] border-[#CBD2D9] dark:border-[#343D4B]'
                    }`}
                  >
                    Funda rígida (Toploader)
                  </button>
                </div>
              </div>
              {availableForShowcase.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="chamfer-sm flex items-center gap-2 border border-[#CBD2D9] dark:border-[#343D4B] bg-[#F7F8FA] dark:bg-[#11151C] px-3 py-2 flex-1 min-w-[220px] max-w-md focus-within:border-[#111316] dark:focus-within:border-[#FFE600] transition-colors">
                    <Search className="w-3.5 h-3.5 text-[#6B7280] shrink-0" aria-hidden="true" />
                    <input
                      type="text"
                      value={showcaseSearch}
                      onChange={(e) => setShowcaseSearch(e.target.value)}
                      placeholder="Buscar por nombre, serie, código, artista, acabado o #serie..."
                      aria-label="Buscar cartas para la vitrina 3D"
                      data-testid="showcase-search-input"
                      className="w-full bg-transparent text-sm text-[#111316] dark:text-[#F1F5F9] placeholder:text-[#6B7280] focus:outline-none"
                    />
                    {showcaseSearch && (
                      <button
                        type="button"
                        onClick={() => setShowcaseSearch('')}
                        aria-label="Limpiar búsqueda"
                        className="text-[#6B7280] hover:text-[#111316] dark:hover:text-[#FFE600] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <span className="font-mono-num text-[11px] text-[#525866] dark:text-[#9AA3AF]">
                    {filteredAvailableForShowcase.length} / {availableForShowcase.length} disponibles
                  </span>
                </div>
              )}
              {availableForShowcase.length === 0 ? (
                <p className="text-sm text-[#525866] dark:text-[#9AA3AF]">No hay más cartas disponibles fuera de la vitrina.</p>
              ) : filteredAvailableForShowcase.length === 0 ? (
                <p className="text-sm text-[#525866] dark:text-[#9AA3AF]">
                  No hay cartas que coincidan con &ldquo;{showcaseSearch.trim()}&rdquo;.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 max-h-[340px] overflow-y-auto tactical-scroll pr-1">
                  {filteredAvailableForShowcase.map((item) => {
                    const def = CARD_MAP[item.cardId];
                    if (!def) return null;
                    return (
                      <button
                        key={item.instanceId}
                        type="button"
                        onClick={() => addShowcaseCard(item.instanceId)}
                        className="chamfer-sm border border-[#CBD2D9] dark:border-[#343D4B] bg-white dark:bg-[#1D222C] p-2.5 text-left hover:border-[#111316] dark:hover:border-[#FFE600] hover:bg-[#F7F8FA] dark:hover:bg-[#252C38] cursor-pointer transition-colors"
                      >
                        <p className="text-xs font-medium text-[#111316] dark:text-[#F8FAFC] truncate">{def.title}</p>
                        <p className="text-[11px] text-[#525866] dark:text-[#9AA3AF] truncate">{FINISH_MAP[item.finishId].name}</p>
                        <p className="font-mono-num text-[10px] text-[#7C8491] dark:text-[#9AA3AF]">
                          #{String(item.serial).padStart(4, '0')}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </ChamferPanel>
          )}

          {/* Architectural Display Desk */}
          <div
            className={`chamfer-lg border border-[#3B414D] p-6 sm:p-10 transition-colors duration-300 relative overflow-hidden ${
              lightsOff ? 'bg-[#090A0D]' : 'bg-[#1A1D23]'
            }`}
            style={{
              backgroundImage: lightsOff
                ? 'none'
                : `radial-gradient(ellipse at ${shelfLightX}% 15%, rgba(255,255,255,0.12) 0%, transparent 62%)`,
            }}
            data-testid="showcase-shelf"
          >
            <RegistrationMarks tone="light" />
            <div className="pb-6 border-b border-white/10 mb-8 flex items-center gap-4">
              <TacticalOrnamentStrip tone="light" pips={showcaseEntries.length} totalPips={6} className="flex-1" />
              <span className="font-mono-num text-[11px] text-[#FFE600] shrink-0">
                {showcaseEntries.length}/6
              </span>
            </div>
            {showcaseEntries.length === 0 ? (
              <div className="py-16 text-center text-white/65 text-sm">
                Tu vitrina está vacía. Añade cartas para exponerlas en fundas rígidas o carcasas magnéticas.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10 place-items-center">
                {showcaseEntries.map(({ instance, caseType }) => {
                  const def = CARD_MAP[instance.cardId];
                  if (!def) return null;
                  const isOneTouch = caseType === 'onetouch';
                  return (
                    <div key={instance.instanceId} className="flex flex-col items-center">
                      {/* Protective Case Shell */}
                      <div
                        className={`relative p-2.5 transition-transform duration-200 ${
                          isOneTouch
                            ? 'bg-white/10 border-2 border-white/30 shadow-2xl'
                            : 'bg-white/5 border border-sky-200/40 shadow-xl'
                        }`}
                      >
                        {/* Magnetic Brass/Steel Rivet on One-Touch */}
                        {isOneTouch ? (
                          <div
                            aria-hidden="true"
                            className="mx-auto mb-1.5 w-3.5 h-3.5 rounded-full bg-gradient-to-br from-[#FDE68A] to-[#B45309] border border-white/50"
                          />
                        ) : (
                          <div
                            aria-hidden="true"
                            className="mx-auto mb-1.5 w-16 h-1 bg-sky-100/40"
                          />
                        )}

                        <CollectibleCard
                          card={def}
                          finishId={instance.finishId}
                          serial={instance.serial}
                          pulledAt={instance.pulledAt}
                          size="md"
                          lightsOffActive={lightsOff}
                          externalTilt={{ x: 6, y: (shelfLightX - 50) * 0.2 }}
                          onClick={() => onInspectCard(instance)}
                        />
                      </div>

                      {/* Acrylic / Brass Display Stand Pedestal */}
                      <div className="w-40 h-3 bg-gradient-to-b from-[#3F3F46] to-[#18181B] border-x border-b border-white/20" />
                      <div className="mt-2.5 flex items-center gap-3 text-[11px] text-white/75">
                        <button
                          type="button"
                          onClick={() => toggleCaseType(instance.instanceId)}
                          className="underline underline-offset-4 hover:text-white"
                        >
                          {isOneTouch ? 'One-Touch' : 'Toploader'}
                        </button>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => removeShowcaseCard(instance.instanceId)}
                          className="text-white/55 hover:text-white"
                        >
                          Retirar
                        </button>
                      </div>
                    </div>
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
