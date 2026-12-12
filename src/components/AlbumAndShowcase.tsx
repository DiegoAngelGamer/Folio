import { useCallback, useMemo, useState } from 'react';
import { BookOpen, Check, Layers, Sun } from 'lucide-react';
import { ALL_COLLECTIBLE_CARDS, BOOK_SERIES, CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { OwnedCardInstance, ShowcaseCaseType } from '../types/cards';
import {
  BOOK_CATEGORY_REWARDS,
  BOOK_SERIES_REWARDS,
  getBookSeriesSummary,
  getBookSlotView,
  getCategoryRewardKey,
  getSeriesRewardKey,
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
}

export function AlbumAndShowcase({
  cards,
  albumSlots,
  showcaseSlots,
  claimedBookRewards,
  onUpdateAlbumSlots,
  onUpdateShowcaseSlots,
  onInspectCard,
}: AlbumAndShowcaseProps) {
  const [mode, setMode] = useState<'album' | 'showcase'>('album');
  const [bookFilter, setBookFilter] = useState<'all' | 'ready'>('all');
  const [addingToShowcase, setAddingToShowcase] = useState(false);
  const [selectedCaseType, setSelectedCaseType] = useState<ShowcaseCaseType>('onetouch');
  const [shelfLightX, setShelfLightX] = useState(50);
  const [lightsOff, setLightsOff] = useState(false);
  const [elevatedSlot, setElevatedSlot] = useState<{
    seriesId: string;
    categoryId: string;
    cardId: string;
  } | null>(null);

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

  const totalBookStats = useMemo(() => {
    let placed = 0;
    let ready = 0;
    for (const series of BOOK_SERIES) {
      const s = getBookSeriesSummary(series, cards, albumSlots);
      placed += s.placed;
      ready += s.ready;
    }
    return {
      total: ALL_COLLECTIBLE_CARDS.length,
      placed,
      ready,
    };
  }, [cards, albumSlots]);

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
        }
      />

      {/* MODE A: CATEGORIZED VERTICAL COLLECTION BOOK */}
      {mode === 'album' && (
        <div className="space-y-10" data-testid="collection-book">
          {/* Index & Series Jump Strip */}
          <ChamferPanel
            variant="light"
            cut="md"
            showMarks
            staggerIndex={0}
            innerClassName="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          >
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div>
                <span className="text-[#525866] dark:text-[#9AA3AF]">Colocadas en libro: </span>
                <strong className="font-mono-num text-[#111316] dark:text-[#F8FAFC]" data-testid="book-placed-count">
                  {totalBookStats.placed} / {totalBookStats.total}
                </strong>
              </div>
              <span aria-hidden="true" className="text-[#CBD2D9] dark:text-[#343D4B]">/</span>
              <div>
                <span className="text-[#525866] dark:text-[#9AA3AF]">Pendientes de colocar (!): </span>
                <strong
                  className={`font-mono-num ${
                    totalBookStats.ready > 0 ? 'text-[#B91C1C] dark:text-[#F87171]' : 'text-[#111316] dark:text-[#F8FAFC]'
                  }`}
                  data-testid="book-ready-count"
                >
                  {totalBookStats.ready}
                </strong>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs mr-2">
                <button
                  type="button"
                  onClick={() => setBookFilter('all')}
                  className={`chamfer-sm px-3 py-1.5 whitespace-nowrap cursor-pointer transition-colors ${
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
                  className={`chamfer-sm px-3 py-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    bookFilter === 'ready'
                      ? 'bg-[#B91C1C] text-white font-medium'
                      : 'bg-[#E5E9EE] dark:bg-[#1E242E] text-[#4B5262] dark:text-[#CBD2D9] hover:bg-[#111316] dark:hover:bg-[#2A3241] hover:text-white'
                  }`}
                >
                  Listas ({totalBookStats.ready})
                </button>
              </div>

              <button
                type="button"
                onClick={() => scrollToSection('series-xenoblade-2')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#E5E9EE] dark:bg-[#222834] hover:bg-[#FFE600] text-[#111316] dark:text-[#F1F5F9] hover:text-[#111316] font-medium whitespace-nowrap cursor-pointer transition-colors"
              >
                Xenoblade 2
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('cat-xb2-aegis')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#EDF0F4] dark:bg-[#1B202A] hover:bg-[#FFE600] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] whitespace-nowrap cursor-pointer transition-colors"
              >
                La Égida
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('cat-xb2-rex-party')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#EDF0F4] dark:bg-[#1B202A] hover:bg-[#FFE600] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] whitespace-nowrap cursor-pointer transition-colors"
              >
                Equipo de Rex
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('cat-xb2-poppi')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#EDF0F4] dark:bg-[#1B202A] hover:bg-[#FFE600] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] whitespace-nowrap cursor-pointer transition-colors"
              >
                Versiones de Poppi
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('series-xenoblade-3')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#E5E9EE] dark:bg-[#222834] hover:bg-[#FFE600] text-[#111316] dark:text-[#F1F5F9] hover:text-[#111316] font-medium whitespace-nowrap cursor-pointer transition-colors"
              >
                Xenoblade 3
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('cat-xc3-ouroboros')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#EDF0F4] dark:bg-[#1B202A] hover:bg-[#FFE600] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] whitespace-nowrap cursor-pointer transition-colors"
              >
                Ouroboros
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('series-ddlc')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#E5E9EE] dark:bg-[#222834] hover:bg-[#FFE600] text-[#111316] dark:text-[#F1F5F9] hover:text-[#111316] font-medium whitespace-nowrap cursor-pointer transition-colors"
              >
                DDLC
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('cat-ddlc-sx4cide')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#EDF0F4] dark:bg-[#1B202A] hover:bg-[#FFE600] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] whitespace-nowrap cursor-pointer transition-colors"
              >
                Arte de sx4cide
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('series-ace-attorney')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#E5E9EE] dark:bg-[#222834] hover:bg-[#FFE600] text-[#111316] dark:text-[#F1F5F9] hover:text-[#111316] font-medium whitespace-nowrap cursor-pointer transition-colors"
              >
                Ace Attorney
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('cat-aa-agency')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#EDF0F4] dark:bg-[#1B202A] hover:bg-[#FFE600] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] whitespace-nowrap cursor-pointer transition-colors"
              >
                Agencia Wright
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('cat-aa-prosecutors')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#EDF0F4] dark:bg-[#1B202A] hover:bg-[#FFE600] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] whitespace-nowrap cursor-pointer transition-colors"
              >
                Fiscalía
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('cat-aa-chronicles')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#EDF0F4] dark:bg-[#1B202A] hover:bg-[#FFE600] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] whitespace-nowrap cursor-pointer transition-colors"
              >
                Grandes Crónicas
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('series-honkai-star-rail')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#E5E9EE] dark:bg-[#222834] hover:bg-[#FFE600] text-[#111316] dark:text-[#F1F5F9] hover:text-[#111316] font-medium whitespace-nowrap cursor-pointer transition-colors"
              >
                Honkai: Star Rail
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('cat-hsr-astral-stellaron')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#EDF0F4] dark:bg-[#1B202A] hover:bg-[#FFE600] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] whitespace-nowrap cursor-pointer transition-colors"
              >
                Expreso y Cazadores
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('cat-hsr-penacony')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#EDF0F4] dark:bg-[#1B202A] hover:bg-[#FFE600] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] whitespace-nowrap cursor-pointer transition-colors"
              >
                Colonipenal
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('cat-hsr-amphoreus')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#EDF0F4] dark:bg-[#1B202A] hover:bg-[#FFE600] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] whitespace-nowrap cursor-pointer transition-colors"
              >
                Amphoreus
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('cat-hsr-aven-art')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#EDF0F4] dark:bg-[#1B202A] hover:bg-[#FFE600] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] whitespace-nowrap cursor-pointer transition-colors"
              >
                Arte de Aven (도미회)
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('cat-hsr-azuriel-art')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#EDF0F4] dark:bg-[#1B202A] hover:bg-[#FFE600] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] whitespace-nowrap cursor-pointer transition-colors"
              >
                Arte de azuriel
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('series-ado')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#1E3A8A] hover:bg-[#FFE600] text-white hover:text-[#111316] font-medium whitespace-nowrap cursor-pointer transition-colors"
              >
                Ado
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('cat-ado-escenario')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#EDF0F4] dark:bg-[#1B202A] hover:bg-[#FFE600] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] whitespace-nowrap cursor-pointer transition-colors"
              >
                Escenario y Voz
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('cat-ado-retratos')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#EDF0F4] dark:bg-[#1B202A] hover:bg-[#FFE600] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] whitespace-nowrap cursor-pointer transition-colors"
              >
                Rosas Azules
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('cat-ado-visiones')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#EDF0F4] dark:bg-[#1B202A] hover:bg-[#FFE600] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] whitespace-nowrap cursor-pointer transition-colors"
              >
                Ecos y Paciente A
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('series-umamusume')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#14532D] hover:bg-[#FFE600] text-white hover:text-[#111316] font-medium whitespace-nowrap cursor-pointer transition-colors"
              >
                Umamusume
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('cat-uma-spica')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#EDF0F4] dark:bg-[#1B202A] hover:bg-[#FFE600] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] whitespace-nowrap cursor-pointer transition-colors"
              >
                Equipo Spica
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('cat-uma-estrellas')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#EDF0F4] dark:bg-[#1B202A] hover:bg-[#FFE600] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] whitespace-nowrap cursor-pointer transition-colors"
              >
                Pista Clásica
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('cat-uma-leyendas')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#EDF0F4] dark:bg-[#1B202A] hover:bg-[#FFE600] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] whitespace-nowrap cursor-pointer transition-colors"
              >
                Leyendas de Tracen
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('cat-uma-rivales')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#EDF0F4] dark:bg-[#1B202A] hover:bg-[#FFE600] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] whitespace-nowrap cursor-pointer transition-colors"
              >
                Rivales
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('cat-uma-corona')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#EDF0F4] dark:bg-[#1B202A] hover:bg-[#FFE600] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] whitespace-nowrap cursor-pointer transition-colors"
              >
                Corona Suprema
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('cat-uma-favoritas')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#EDF0F4] dark:bg-[#1B202A] hover:bg-[#FFE600] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] whitespace-nowrap cursor-pointer transition-colors"
              >
                Favoritas
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('series-archivo-base')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#E5E9EE] dark:bg-[#222834] hover:bg-[#FFE600] text-[#111316] dark:text-[#F1F5F9] hover:text-[#111316] font-medium whitespace-nowrap cursor-pointer transition-colors"
              >
                Archivo Base
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('series-especial')}
                className="chamfer-sm px-3 py-1.5 text-xs bg-[#111316] dark:bg-[#FFE600] hover:bg-[#FFE600] dark:hover:bg-white text-[#FFE600] dark:text-[#111316] hover:text-[#111316] font-medium whitespace-nowrap cursor-pointer transition-colors"
              >
                Especial
              </button>
            </div>
          </ChamferPanel>

          {/* Series Chapters (Ordered Vertical Scroll) + Sticky Endfield Right Progress Rail */}
          <div className="flex items-start gap-6 relative">
            <div className="flex-1 min-w-0 space-y-14 relative">
            {BOOK_SERIES.map((series) => {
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

                    <div className="w-full md:w-64 space-y-1.5 shrink-0">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#525866] dark:text-[#9AA3AF]">Progreso de serie</span>
                        <span className="font-mono-num font-semibold text-[#111316] dark:text-[#F8FAFC]">
                          {summary.placed} / {summary.total}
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
                              <span className="text-[#52525B] dark:text-[#CBD2D9] font-semibold">
                                {catPlaced} / {slotViews.length}
                              </span>
                            </div>
                          </div>

                          {/* Elevated Open Binder Sheet (Non-clipping so lifted cards & copy menus float freely) */}
                          <div
                            data-testid={`binder-page-${category.id}`}
                            className="relative overflow-visible px-5 pt-10 pb-7 sm:px-8 sm:pt-12 sm:pb-9 flex gap-5"
                          >
                            {/* Elevated Chamfered Binder Sheet Backdrop (pointer-events-none so children overflow freely) */}
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0"
                              style={{
                                filter:
                                  'drop-shadow(0 14px 26px rgba(17, 19, 22, 0.13)) drop-shadow(0 3px 6px rgba(17, 19, 22, 0.06))',
                              }}
                            >
                              <div
                                className={`w-full h-full p-[1px] chamfer-lg ${
                                  catCompleted ? 'bg-[#111316] dark:bg-[#FFE600]' : 'bg-[#BCC4D0] dark:bg-[#313947]'
                                }`}
                              >
                                <div className="relative w-full h-full chamfer-lg bg-gradient-to-b from-[#FFFFFF] via-[#FCFDFF] to-[#F7F9FB] dark:from-[#161B24] dark:via-[#141922] dark:to-[#11151D]">
                                  <RegistrationMarks tone="dark" />
                                  {/* Subtle Top Highlighter Edge */}
                                  <div className="absolute inset-x-0 top-0 h-px bg-white dark:bg-white/10" />
                                  {catCompleted && (
                                    <div className="absolute inset-x-0 top-0 h-[3px] bg-[#FFE600]" />
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Subtle Binder Ring Spine */}
                            <div
                              className="relative z-10 hidden lg:flex flex-col justify-around py-8 pr-5 border-r border-[#DCE2EA] dark:border-[#2B3340]"
                              aria-hidden="true"
                            >
                              {[0, 1, 2].map((ring) => (
                                <div
                                  key={ring}
                                  className="w-5 h-5 chamfer-sm border-2 border-[#6B7482] dark:border-[#4B5565] bg-[#EBEEF1] dark:bg-[#0D1015] shadow-inner"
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

            {bookFilter === 'ready' && totalBookStats.ready === 0 && (
              <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-12 text-center space-y-2">
                <p className="text-sm font-medium text-[#111316] dark:text-[#F8FAFC]">
                  No tienes cartas pendientes de colocar en este momento.
                </p>
                <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">
                  Abre más sobres para descubrir nuevas piezas y recibir avisos con exclamación (!) en su hueco correspondiente.
                </p>
              </ChamferPanel>
            )}
            </div>

            <BookScrollRail
              seriesList={BOOK_SERIES}
              cards={cards}
              albumSlots={albumSlots}
              bookFilter={bookFilter}
              onJumpTo={scrollToSection}
            />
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
              {availableForShowcase.length === 0 ? (
                <p className="text-sm text-[#525866] dark:text-[#9AA3AF]">No hay más cartas disponibles fuera de la vitrina.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                  {availableForShowcase.map((item) => {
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
}
