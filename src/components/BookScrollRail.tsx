import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  ArrowUp,
  BookOpen,
  Check,
  ChevronRight,
  Compass,
  Filter,
  Gamepad2,
  Heart,
  Layers,
  Mic2,
  Orbit,
  PanelRightOpen,
  Radio,
  Scale,
  Shield,
  Sigma,
  Swords,
  Trophy,
  Tv,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import type { BookSeriesSpec, OwnedCardInstance } from '../types/cards';
import { getBookSlotView, hasOptimalReplacementAvailable } from '../utils/bookLogic';
import {
  computeBookCompletionPercent,
  computeDocScrollYForRailPercent,
  computePanelScrollTopForRailPercent,
  computeRailPercentFromTrackPointer,
  computeScrollRailState,
  type ScrollRailAnchor,
  type ScrollRailState,
} from '../utils/bookScrollRail';

interface BookRailRow {
  id: string;
  elementId: string;
  kind: 'series' | 'category';
  seriesId: string;
  label: string;
  placed: number;
  ready: number;
  optimal: number;
  optimalReplace: number;
  total: number;
  completed: boolean;
  allOptimal: boolean;
}

interface QuickNavSeriesItem {
  id: string;
  title: string;
  placed: number;
  ready: number;
  optimalReplace: number;
  total: number;
  completed: boolean;
  allOptimal: boolean;
  Icon: LucideIcon;
}

interface BookScrollRailProps {
  seriesList: BookSeriesSpec[];
  cards: OwnedCardInstance[];
  albumSlots: Record<string, string>;
  bookFilter: 'all' | 'ready';
  filteredSeriesIds: string[];
  onGoToSeries: (seriesId: string) => void;
  onToggleFilterSeries: (seriesId: string) => void;
  onClearFilters: () => void;
  onJumpTo: (elementId: string) => void;
}

export function getSeriesIcon(seriesId: string): LucideIcon {
  switch (seriesId) {
    case 'xenoblade-2':
    case 'xenoblade-3':
    case 'fate-ubw':
    case 'jigokuraku':
      return Swords;
    case 'ddlc':
      return Heart;
    case 'ace-attorney':
      return Scale;
    case 'honkai-star-rail':
      return Orbit;
    case 'ado':
      return Mic2;
    case 'umamusume':
      return Trophy;
    case 'bioshock':
      return Anchor;
    case 'warframe':
      return Shield;
    case 'matematicas':
      return Sigma;
    case 'pokemon':
      return Zap;
    case 'balatro':
      return Gamepad2;
    case 'vtubers':
      return Tv;
    case 'archivo-base':
      return Layers;
    case 'especial':
      return Radio;
    default:
      return BookOpen;
  }
}

interface CategoryStatusMarkersProps {
  ready: number;
  optimalReplace: number;
  inverted?: boolean;
  testIdPrefix?: string;
}

function CategoryStatusMarkers({
  ready,
  optimalReplace,
  inverted = false,
  testIdPrefix,
}: CategoryStatusMarkersProps) {
  if (ready === 0 && optimalReplace === 0) return null;

  return (
    <span className="inline-flex items-center gap-0.5 shrink-0">
      {ready > 0 && (
        <span
          data-testid={testIdPrefix ? `${testIdPrefix}-ready` : undefined}
          title={`${ready} carta(s) por colocar`}
          aria-label={`${ready} cartas por colocar`}
          className={`inline-flex items-center justify-center min-w-[14px] h-[14px] px-0.5 rounded-full font-mono-num text-[9px] font-bold leading-none border ${
            inverted
              ? 'bg-[#111316] text-[#FFE600] border-[#111316]'
              : 'bg-[#FFE600] text-[#111316] border-[#111316]'
          }`}
        >
          !
        </span>
      )}
      {optimalReplace > 0 && (
        <span
          data-testid={testIdPrefix ? `${testIdPrefix}-opt-replace` : undefined}
          title={`${optimalReplace} óptima(s) por reemplazar`}
          aria-label={`${optimalReplace} óptimas por reemplazar`}
          className={`inline-flex items-center justify-center min-w-[14px] h-[14px] px-0.5 rounded-full font-mono-num text-[9px] font-bold leading-none border ${
            inverted
              ? 'bg-[#0284C7] text-white border-[#111316]'
              : 'bg-[#38BDF8] text-[#082F49] border-[#0369A1]'
          }`}
        >
          <ArrowUp className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
        </span>
      )}
    </span>
  );
}

interface QuickNavControlsProps {
  seriesItems: QuickNavSeriesItem[];
  filteredSeriesIds: string[];
  activeSeriesId?: string;
  onGoToSeries: (seriesId: string) => void;
  onToggleFilterSeries: (seriesId: string) => void;
  onClearFilters: () => void;
  compact?: boolean;
  onAfterNavigate?: () => void;
}

function QuickNavControls({
  seriesItems,
  filteredSeriesIds,
  activeSeriesId,
  onGoToSeries,
  onToggleFilterSeries,
  onClearFilters,
  compact = false,
  onAfterNavigate,
}: QuickNavControlsProps) {
  const [openMenu, setOpenMenu] = useState<'goto' | 'filter' | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  const filteredSet = useMemo(() => new Set(filteredSeriesIds), [filteredSeriesIds]);
  const hasFilter = filteredSeriesIds.length > 0;

  return (
    <div ref={containerRef} className="relative flex items-center gap-1.5 w-full">
      {/* Bright glowing "Ir a" button with compass */}
      <button
        type="button"
        data-testid={compact ? 'mobile-book-goto-btn' : 'book-goto-btn'}
        aria-expanded={openMenu === 'goto'}
        aria-haspopup="menu"
        onClick={() => setOpenMenu((prev) => (prev === 'goto' ? null : 'goto'))}
        className={`flex-1 inline-flex items-center justify-center gap-1.5 chamfer-sm px-2.5 py-2 font-display text-xs font-bold tracking-wide transition-all cursor-pointer border border-[#111316] bg-[#FFE600] text-[#111316] ${
          openMenu === 'goto'
            ? 'shadow-[0_0_24px_rgba(255,230,0,0.95)] ring-2 ring-[#FFE600]/60'
            : 'shadow-[0_0_16px_rgba(255,230,0,0.55)] hover:shadow-[0_0_24px_rgba(255,230,0,0.85)] hover:brightness-105'
        }`}
      >
        <Compass
          className={`w-3.5 h-3.5 shrink-0 ${openMenu === 'goto' ? 'rotate-45' : ''} transition-transform`}
          aria-hidden="true"
        />
        <span className="truncate">Ir a</span>
      </button>

      {/* "Filtrar solo" button with filter icon (opens multi-select dropdown of top-level categories) */}
      <button
        type="button"
        data-testid={compact ? 'mobile-book-filter-only-btn' : 'book-filter-only-btn'}
        aria-expanded={openMenu === 'filter'}
        aria-haspopup="menu"
        onClick={() => setOpenMenu((prev) => (prev === 'filter' ? null : 'filter'))}
        className={`flex-1 inline-flex items-center justify-center gap-1.5 chamfer-sm px-2.5 py-2 font-display text-xs font-semibold tracking-wide transition-all cursor-pointer border ${
          hasFilter || openMenu === 'filter'
            ? 'bg-[#111316] text-[#FFE600] border-[#FFE600] shadow-[0_0_12px_rgba(255,230,0,0.28)] dark:bg-[#FFE600]/18 dark:text-[#FFE600] dark:border-[#FFE600]'
            : 'bg-white/95 text-[#111316] border-[#BCC4D0] hover:border-[#111316] hover:bg-white dark:bg-[#1A212E] dark:text-[#E2E8F0] dark:border-[#333F52] dark:hover:border-[#FFE600]/70'
        }`}
      >
        <Filter className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">Filtrar solo</span>
        {hasFilter && (
          <span className="inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-[#FFE600] text-[#111316] font-mono-num text-[9px] font-bold leading-none shrink-0">
            {filteredSeriesIds.length}
          </span>
        )}
      </button>

      {/* 3-Column Dropdown for "Ir a" (ONLY top-level categories, NO subcategories) */}
      {openMenu === 'goto' && (
        <div
          role="menu"
          data-testid={compact ? 'mobile-book-goto-dropdown' : 'book-goto-dropdown'}
          className="absolute top-[calc(100%+0.5rem)] right-0 z-50 w-[min(36rem,calc(100vw-1.5rem))] max-h-[min(70vh,28rem)] overflow-y-auto chamfer-md border border-[#111316] dark:border-[#FFE600]/60 bg-[#F8FAFC]/98 dark:bg-[#0F141D]/98 backdrop-blur-md shadow-[0_18px_48px_rgba(0,0,0,0.35)] p-3"
        >
          <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-[#111316]/12 dark:border-white/10">
            <div className="flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
              <span className="font-mono-num text-[10px] font-bold uppercase tracking-[0.14em] text-[#334155] dark:text-[#CBD5E1]">
                Ir a categoría · {seriesItems.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOpenMenu(null)}
              aria-label="Cerrar menú Ir a"
              className="p-1 text-[#64748B] hover:text-[#111316] dark:text-[#94A3B8] dark:hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {seriesItems.map((series) => {
              const Icon = series.Icon;
              const isActive = activeSeriesId === series.id;
              return (
                <button
                  key={series.id}
                  type="button"
                  role="menuitem"
                  data-testid={`goto-series-${series.id}`}
                  onClick={() => {
                    onGoToSeries(series.id);
                    setOpenMenu(null);
                    onAfterNavigate?.();
                  }}
                  className={`group text-left flex items-center gap-1.5 sm:gap-2 px-1.5 sm:px-2.5 py-2 chamfer-sm border transition-all cursor-pointer min-w-0 ${
                    isActive
                      ? 'bg-[#FFE600] text-[#111316] border-[#111316] shadow-[0_0_12px_rgba(255,230,0,0.4)]'
                      : 'bg-white dark:bg-[#161D29] text-[#1E293B] dark:text-[#E2E8F0] border-[#DCE2EA] dark:border-[#283244] hover:border-[#111316] dark:hover:border-[#FFE600]/70 hover:bg-[#FEFCE8] dark:hover:bg-[#1E2636]'
                  }`}
                >
                  <span
                    className={`w-5 h-5 sm:w-6 sm:h-6 shrink-0 chamfer-sm flex items-center justify-center border ${
                      isActive
                        ? 'bg-[#111316] text-[#FFE600] border-[#111316]'
                        : series.allOptimal
                        ? 'bg-[#FEF3C7] text-[#B45309] border-[#F59E0B]/50 dark:bg-[#3A2B08] dark:text-[#FFE600]'
                        : series.completed
                        ? 'bg-[#ECFDF5] text-[#047857] border-[#34D399]/50 dark:bg-[#0B2E22] dark:text-[#34D399]'
                        : 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1] dark:bg-[#0F141D] dark:text-[#94A3B8] dark:border-[#334155] group-hover:text-[#111316] dark:group-hover:text-[#FFE600]'
                    }`}
                  >
                    <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] sm:text-[11px] font-bold leading-tight truncate">
                      {series.title}
                    </div>
                    <div
                      className={`font-mono-num text-[8px] sm:text-[9px] leading-tight flex items-center justify-between gap-1 mt-0.5 ${
                        isActive ? 'text-[#111316]/85' : 'text-[#64748B] dark:text-[#94A3B8]'
                      }`}
                    >
                      <span className="font-semibold">
                        {series.placed}/{series.total}
                      </span>
                      <CategoryStatusMarkers
                        ready={series.ready}
                        optimalReplace={series.optimalReplace}
                        inverted={isActive}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 pt-2 border-t border-[#111316]/10 dark:border-white/10 flex flex-wrap items-center gap-3 font-mono-num text-[9px] text-[#64748B] dark:text-[#94A3B8]">
            <span className="inline-flex items-center gap-1">
              <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-[#FFE600] text-[#111316] border border-[#111316] font-bold text-[8px] leading-none">
                !
              </span>
              <span>Carta por poner</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-[#38BDF8] text-[#082F49] border border-[#0369A1]">
                <ArrowUp className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
              </span>
              <span>Óptima por reemplazar</span>
            </span>
          </div>
        </div>
      )}

      {/* 3-Column Multi-Select Dropdown for "Filtrar solo" */}
      {openMenu === 'filter' && (
        <div
          role="menu"
          data-testid={compact ? 'mobile-book-filter-dropdown' : 'book-filter-dropdown'}
          className="absolute top-[calc(100%+0.5rem)] right-0 z-50 w-[min(36rem,calc(100vw-1.5rem))] max-h-[min(70vh,28rem)] overflow-y-auto chamfer-md border border-[#111316] dark:border-[#FFE600]/60 bg-[#F8FAFC]/98 dark:bg-[#0F141D]/98 backdrop-blur-md shadow-[0_18px_48px_rgba(0,0,0,0.35)] p-3"
        >
          <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-[#111316]/12 dark:border-white/10">
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
              <span className="font-mono-num text-[10px] font-bold uppercase tracking-[0.14em] text-[#334155] dark:text-[#CBD5E1]">
                Filtrar categorías {hasFilter ? `(${filteredSeriesIds.length} selec.)` : ''}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {hasFilter && (
                <button
                  type="button"
                  data-testid="filter-dropdown-clear-btn"
                  onClick={onClearFilters}
                  className="px-2 py-0.5 chamfer-sm text-[10px] font-mono-num font-bold border border-[#111316]/25 dark:border-white/20 text-[#334155] dark:text-[#E2E8F0] hover:bg-[#111316] hover:text-white dark:hover:bg-[#FFE600] dark:hover:text-[#111316] transition-colors cursor-pointer"
                >
                  Limpiar
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpenMenu(null)}
                aria-label="Cerrar menú Filtrar solo"
                className="p-1 text-[#64748B] hover:text-[#111316] dark:text-[#94A3B8] dark:hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {seriesItems.map((series) => {
              const Icon = series.Icon;
              const isSelected = filteredSet.has(series.id);
              return (
                <button
                  key={series.id}
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={isSelected}
                  data-testid={`filter-series-${series.id}`}
                  onClick={() => onToggleFilterSeries(series.id)}
                  className={`group text-left flex items-center gap-1.5 sm:gap-2 px-1.5 sm:px-2.5 py-2 chamfer-sm border transition-all cursor-pointer min-w-0 ${
                    isSelected
                      ? 'bg-[#FFE600] text-[#111316] border-[#111316] shadow-[0_0_12px_rgba(255,230,0,0.4)]'
                      : 'bg-white dark:bg-[#161D29] text-[#1E293B] dark:text-[#E2E8F0] border-[#DCE2EA] dark:border-[#283244] hover:border-[#111316] dark:hover:border-[#FFE600]/70 hover:bg-[#FEFCE8] dark:hover:bg-[#1E2636]'
                  }`}
                >
                  <span
                    className={`w-5 h-5 sm:w-6 sm:h-6 shrink-0 chamfer-sm flex items-center justify-center border ${
                      isSelected
                        ? 'bg-[#111316] text-[#FFE600] border-[#111316]'
                        : 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1] dark:bg-[#0F141D] dark:text-[#94A3B8] dark:border-[#334155] group-hover:text-[#111316] dark:group-hover:text-[#FFE600]'
                    }`}
                  >
                    {isSelected ? (
                      <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5 stroke-[3]" aria-hidden="true" />
                    ) : (
                      <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] sm:text-[11px] font-bold leading-tight truncate">
                      {series.title}
                    </div>
                    <div
                      className={`font-mono-num text-[8px] sm:text-[9px] leading-tight flex items-center justify-between gap-1 mt-0.5 ${
                        isSelected ? 'text-[#111316]/85' : 'text-[#64748B] dark:text-[#94A3B8]'
                      }`}
                    >
                      <span className="font-semibold">
                        {series.placed}/{series.total}
                      </span>
                      <CategoryStatusMarkers
                        ready={series.ready}
                        optimalReplace={series.optimalReplace}
                        inverted={isSelected}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 pt-2 border-t border-[#111316]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3 font-mono-num text-[9px] text-[#64748B] dark:text-[#94A3B8]">
              <span className="inline-flex items-center gap-1">
                <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-[#FFE600] text-[#111316] border border-[#111316] font-bold text-[8px] leading-none">
                  !
                </span>
                <span>Por poner</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-[#38BDF8] text-[#082F49] border border-[#0369A1]">
                  <ArrowUp className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
                </span>
                <span>Óptima</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                onAfterNavigate?.();
              }}
              className="px-2.5 py-1 chamfer-sm bg-[#111316] text-[#FFE600] dark:bg-[#FFE600] dark:text-[#111316] font-mono-num text-[10px] font-bold uppercase tracking-wider hover:opacity-90 cursor-pointer"
            >
              Listo
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function BookScrollRail({
  seriesList,
  cards,
  albumSlots,
  bookFilter,
  filteredSeriesIds,
  onGoToSeries,
  onToggleFilterSeries,
  onClearFilters,
  onJumpTo,
}: BookScrollRailProps) {
  const {
    rows,
    seriesItems,
    totalPlaced,
    totalReady,
    totalOptimalReplace,
    totalOptimal,
    totalCards,
    completionPercent,
  } = useMemo(() => {
    const out: BookRailRow[] = [];
    const navSeries: QuickNavSeriesItem[] = [];
    let grandPlaced = 0;
    let grandReady = 0;
    let grandOptimalReplace = 0;
    let grandOptimal = 0;
    let grandTotal = 0;

    for (const series of seriesList) {
      let seriesPlaced = 0;
      let seriesReady = 0;
      let seriesOptimalReplace = 0;
      let seriesOptimal = 0;
      let seriesTotal = 0;
      const catRows: BookRailRow[] = [];
      const cleanSeriesTitle = series.title.replace(/^Serie\s+/i, '');

      for (const category of series.categories) {
        const slotViews = category.cardIds
          .map((id) => CARD_MAP[id])
          .filter((def): def is NonNullable<typeof def> => Boolean(def))
          .map((def) => getBookSlotView(def, cards, albumSlots));

        const visibleSlots =
          bookFilter === 'ready'
            ? slotViews.filter((s) => s.status === 'ready')
            : slotViews;

        const placed = slotViews.filter((s) => s.status === 'placed').length;
        const ready = slotViews.filter((s) => s.status === 'ready').length;
        const optimal = slotViews.filter((s) => s.isOptimalPlaced).length;
        const optimalReplace = slotViews.filter((s) => hasOptimalReplacementAvailable(s)).length;
        const total = slotViews.length;
        seriesPlaced += placed;
        seriesReady += ready;
        seriesOptimalReplace += optimalReplace;
        seriesOptimal += optimal;
        seriesTotal += total;
        grandPlaced += placed;
        grandReady += ready;
        grandOptimalReplace += optimalReplace;
        grandOptimal += optimal;
        grandTotal += total;

        if (bookFilter === 'ready' && visibleSlots.length === 0) {
          continue;
        }

        catRows.push({
          id: `cat:${category.id}`,
          elementId: `cat-${category.id}`,
          kind: 'category',
          seriesId: series.id,
          label: category.title,
          placed,
          ready,
          optimal,
          optimalReplace,
          total,
          completed: total > 0 && placed === total,
          allOptimal: total > 0 && optimal === total,
        });
      }

      navSeries.push({
        id: series.id,
        title: cleanSeriesTitle,
        placed: seriesPlaced,
        ready: seriesReady,
        optimalReplace: seriesOptimalReplace,
        total: seriesTotal,
        completed: seriesTotal > 0 && seriesPlaced === seriesTotal,
        allOptimal: seriesTotal > 0 && seriesOptimal === seriesTotal,
        Icon: getSeriesIcon(series.id),
      });

      if (bookFilter === 'ready' && catRows.length === 0) {
        continue;
      }

      out.push({
        id: `series:${series.id}`,
        elementId: `series-${series.id}`,
        kind: 'series',
        seriesId: series.id,
        label: cleanSeriesTitle,
        placed: seriesPlaced,
        ready: seriesReady,
        optimal: seriesOptimal,
        optimalReplace: seriesOptimalReplace,
        total: seriesTotal,
        completed: seriesTotal > 0 && seriesPlaced === seriesTotal,
        allOptimal: seriesTotal > 0 && seriesOptimal === seriesTotal,
      });
      out.push(...catRows);
    }

    return {
      rows: out,
      seriesItems: navSeries,
      totalPlaced: grandPlaced,
      totalReady: grandReady,
      totalOptimalReplace: grandOptimalReplace,
      totalOptimal: grandOptimal,
      totalCards: grandTotal,
      completionPercent: computeBookCompletionPercent(grandPlaced, grandTotal),
    };
  }, [seriesList, cards, albumSlots, bookFilter]);

  const filteredSet = useMemo(() => new Set(filteredSeriesIds), [filteredSeriesIds]);

  const [railState, setRailState] = useState<ScrollRailState>({
    activeId: rows[0]?.id ?? '',
    activeSeriesId: rows[0]?.seriesId ?? '',
    diamondPercent: 0,
  });
  const [isDraggingRail, setIsDraggingRail] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const panelRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const anchorsRef = useRef<ScrollRailAnchor[]>([]);
  const isDraggingRailRef = useRef(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const buildAnchors = useCallback((): ScrollRailAnchor[] => {
    const scrollY = window.scrollY;
    const trackEl = trackRef.current;
    const trackHeight = trackEl?.clientHeight ?? 0;

    const anchors: ScrollRailAnchor[] = [];
    rows.forEach((row, idx) => {
      const domTarget = document.getElementById(row.elementId);
      if (!domTarget) return;
      const docTop = domTarget.getBoundingClientRect().top + scrollY;

      let railPercent = rows.length > 1 ? (idx / (rows.length - 1)) * 100 : 0;
      const btnEl = rowRefs.current[row.id];
      if (btnEl && trackHeight > 0) {
        const centerY = btnEl.offsetTop + btnEl.offsetHeight / 2;
        railPercent = Math.max(0, Math.min(100, (centerY / trackHeight) * 100));
      }

      anchors.push({
        id: row.id,
        elementId: row.elementId,
        kind: row.kind,
        seriesId: row.seriesId,
        label: row.label,
        docTop,
        railPercent,
      });
    });

    anchorsRef.current = anchors;
    return anchors;
  }, [rows]);

  const syncPanelScroll = useCallback((diamondPercent: number) => {
    const panelEl = panelRef.current;
    if (!panelEl) return;
    const nextScrollTop = computePanelScrollTopForRailPercent(
      diamondPercent,
      panelEl.scrollHeight,
      panelEl.clientHeight
    );
    if (Math.abs(panelEl.scrollTop - nextScrollTop) > 0.5) {
      panelEl.scrollTop = nextScrollTop;
    }
  }, []);

  const updateScrollProgress = useCallback(() => {
    if (isDraggingRailRef.current || rows.length === 0) return;
    const anchors = buildAnchors();
    if (anchors.length === 0) return;

    const focalDocY = window.scrollY + window.innerHeight * 0.28;
    const nextState = computeScrollRailState(anchors, focalDocY);
    setRailState((prev) =>
      prev.activeId === nextState.activeId &&
      prev.activeSeriesId === nextState.activeSeriesId &&
      Math.abs(prev.diamondPercent - nextState.diamondPercent) < 0.05
        ? prev
        : nextState
    );
    syncPanelScroll(nextState.diamondPercent);
  }, [rows.length, buildAnchors, syncPanelScroll]);

  useEffect(() => {
    let rafId = 0;
    const onScrollOrResize = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        updateScrollProgress();
      });
    };

    updateScrollProgress();
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [updateScrollProgress]);

  const scrubToClientY = useCallback(
    (clientY: number) => {
      const panelEl = panelRef.current;
      const trackEl = trackRef.current;
      if (!panelEl || !trackEl) return;

      const panelRect = panelEl.getBoundingClientRect();
      const trackRect = trackEl.getBoundingClientRect();
      const hasPanelOverflow = panelEl.scrollHeight > panelEl.clientHeight + 2;
      const visibleTop = (hasPanelOverflow ? panelRect.top : trackRect.top) + 8;
      const visibleBottom = (hasPanelOverflow ? panelRect.bottom : trackRect.bottom) - 8;

      const targetPercent = computeRailPercentFromTrackPointer(clientY, visibleTop, visibleBottom);
      const anchors = anchorsRef.current.length > 0 ? anchorsRef.current : buildAnchors();
      if (anchors.length === 0) return;

      const targetScrollY = computeDocScrollYForRailPercent(
        anchors,
        targetPercent,
        window.innerHeight,
        0.28
      );

      syncPanelScroll(targetPercent);
      const focalDocY = targetScrollY + window.innerHeight * 0.28;
      const nextState = computeScrollRailState(anchors, focalDocY);
      setRailState({
        ...nextState,
        diamondPercent: targetPercent,
      });

      window.scrollTo({ top: targetScrollY, behavior: 'auto' });
    },
    [buildAnchors, syncPanelScroll]
  );

  const handleRailPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    isDraggingRailRef.current = true;
    setIsDraggingRail(true);
    scrubToClientY(e.clientY);
  };

  const handleRailPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRailRef.current) return;
    e.preventDefault();
    scrubToClientY(e.clientY);
  };

  const endRailDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRailRef.current) return;
    isDraggingRailRef.current = false;
    setIsDraggingRail(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    updateScrollProgress();
  };

  if (rows.length === 0) return null;

  const handleRowClick = (row: BookRailRow, closeMobile = false) => {
    if (filteredSet.size > 0 && !filteredSet.has(row.seriesId)) {
      onGoToSeries(row.seriesId);
    } else {
      onJumpTo(row.elementId);
    }
    if (closeMobile) {
      setMobileOpen(false);
    }
  };

  const completionHeader = (
    <div className="shrink-0 space-y-1.5 border-b border-[#111316]/12 dark:border-white/10 pb-2.5 pr-1">
      <div className="flex items-center justify-end gap-2">
        <div className="flex-1 h-1 tactical-hatch opacity-60" aria-hidden="true" />
        <span className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#525866] dark:text-[#94A3B8]">
          Compleción
        </span>
        <span
          className="w-2 h-2 bg-[#FFE600] border border-[#111316] shrink-0"
          aria-hidden="true"
        />
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <div className="font-mono-num text-[10px] text-[#64748B] dark:text-[#94A3B8] leading-tight">
          <div>{totalPlaced}/{totalCards} cartas</div>
          <div className="text-[#B45309] dark:text-[#FFE600] font-semibold">
            {totalOptimal}/{totalCards} óptimas
          </div>
          {totalReady > 0 && (
            <div
              data-testid="rail-total-ready"
              className="text-[#B91C1C] dark:text-[#FFE600] font-bold flex items-center gap-1 mt-0.5"
            >
              <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-[#FFE600] text-[#111316] border border-[#111316] text-[9px] leading-none">
                !
              </span>
              <span>{totalReady} listas</span>
            </div>
          )}
          {totalOptimalReplace > 0 && (
            <div
              data-testid="rail-total-opt-replace"
              className="text-[#0369A1] dark:text-[#38BDF8] font-bold flex items-center gap-1 mt-0.5"
            >
              <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-[#38BDF8] text-[#082F49] border border-[#0369A1]">
                <ArrowUp className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
              </span>
              <span>{totalOptimalReplace} óptimas por reemplazar</span>
            </div>
          )}
        </div>
        <span
          data-testid="book-rail-completion"
          className="font-mono-num text-base font-bold tracking-tight text-[#111316] dark:text-[#FFE600]"
        >
          {completionPercent}%
        </span>
      </div>

      <div
        aria-hidden="true"
        className="w-full h-[3px] bg-[#111316]/10 dark:bg-white/10 overflow-hidden"
      >
        <div
          className="h-full bg-[#111316] dark:bg-[#FFE600] transition-[width] duration-300"
          style={{ width: `${completionPercent}%` }}
        />
      </div>
    </div>
  );

  const renderRows = (closeMobile: boolean) => (
    <div className="space-y-0.5">
      {rows.map((row, idx) => {
        const isSeries = row.kind === 'series';
        const isExactActive = railState.activeId === row.id;
        const isParentActive = railState.activeSeriesId === row.seriesId;
        const isFilteredMatch = filteredSet.has(row.seriesId);
        const hasReady = row.ready > 0;
        const hasOptReplace = row.optimalReplace > 0;

        return (
          <button
            key={row.id}
            ref={
              closeMobile
                ? undefined
                : (el) => {
                    rowRefs.current[row.id] = el;
                  }
            }
            type="button"
            onClick={() => handleRowClick(row, closeMobile)}
            data-testid={
              closeMobile ? `mobile-rail-jump-${row.elementId}` : `rail-jump-${row.elementId}`
            }
            data-ready-count={row.ready}
            data-opt-replace-count={row.optimalReplace}
            className={`group relative w-full text-right flex items-center justify-between gap-2 transition-colors cursor-pointer ${
              isSeries
                ? `${idx > 0 ? 'mt-2 pt-1.5 border-t border-[#111316]/10 dark:border-white/10' : 'pt-0.5'} pb-0.5`
                : 'pr-2.5 py-0.5'
            } ${
              isSeries && isFilteredMatch
                ? 'bg-[#FFE600]/22 dark:bg-[#FFE600]/16 pl-1.5 chamfer-sm'
                : ''
            }`}
          >
            <span
              className={`font-mono-num shrink-0 inline-flex items-center gap-0.5 ${
                isSeries ? 'text-[10px]' : 'text-[9px]'
              } ${
                row.allOptimal
                  ? 'text-[#B45309] dark:text-[#FFE600] font-bold'
                  : row.completed
                  ? 'text-[#047857] dark:text-[#34D399] font-semibold'
                  : hasReady
                  ? 'text-[#B91C1C] dark:text-[#FFE600] font-bold'
                  : hasOptReplace
                  ? 'text-[#0369A1] dark:text-[#38BDF8] font-bold'
                  : isExactActive || isFilteredMatch
                  ? 'text-[#111316] dark:text-[#FFE600] font-semibold'
                  : 'text-[#64748B] dark:text-[#788396]'
              }`}
            >
              {row.completed && <Check className="w-2.5 h-2.5" aria-hidden="true" />}
              <span>
                {row.placed}/{row.total}
              </span>
            </span>

            <span className="flex-1 min-w-0 flex items-center justify-end gap-1">
              <CategoryStatusMarkers
                ready={row.ready}
                optimalReplace={row.optimalReplace}
                testIdPrefix={closeMobile ? undefined : `rail-${row.elementId}`}
              />
              <span
                className={`truncate text-right transition-colors ${
                  isSeries
                    ? `font-display text-xs font-bold tracking-tight ${
                        hasReady
                          ? 'text-[#B91C1C] dark:text-[#FFE600]'
                          : hasOptReplace
                          ? 'text-[#0369A1] dark:text-[#38BDF8]'
                          : isExactActive || isParentActive || isFilteredMatch
                          ? 'text-[#111316] dark:text-[#FFE600]'
                          : 'text-[#2C313A] dark:text-[#E2E8F0] group-hover:text-[#111316] dark:group-hover:text-[#FFE600]'
                      }`
                    : `text-[11px] leading-tight ${
                        hasReady
                          ? 'text-[#B91C1C] dark:text-[#FFE600] font-semibold'
                          : hasOptReplace
                          ? 'text-[#0369A1] dark:text-[#38BDF8] font-semibold'
                          : isExactActive
                          ? 'text-[#111316] dark:text-white font-semibold'
                          : 'text-[#5A6270] dark:text-[#94A3B8] group-hover:text-[#111316] dark:group-hover:text-white'
                      }`
                }`}
              >
                {row.label}
              </span>
            </span>

            {/* Connector tick linking right edge of row to the rightmost vertical rail */}
            {!closeMobile && (
              <span
                aria-hidden="true"
                className={`absolute -right-4 top-1/2 -translate-y-1/2 h-[1px] transition-colors ${
                  isSeries ? 'w-2.5' : 'w-1.5'
                } ${
                  isExactActive || (isSeries && isFilteredMatch)
                    ? 'bg-[#B45309] dark:bg-[#FFE600]'
                    : hasReady
                    ? 'bg-[#DC2626]/80 dark:bg-[#FFE600]/80'
                    : hasOptReplace
                    ? 'bg-[#0284C7]/85 dark:bg-[#38BDF8]/85'
                    : isParentActive && isSeries
                    ? 'bg-[#D97706]/70 dark:bg-[#FFE600]/65'
                    : 'bg-[#111316]/20 dark:bg-white/20 group-hover:bg-[#D97706]/75 dark:group-hover:bg-[#FFE600]/65'
                }`}
              />
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Right Rail + Top "Ir a" & "Filtrar solo" Controls */}
      <aside
        aria-label="Índice vertical de progreso del libro"
        data-testid="book-scroll-rail"
        data-visible="true"
        className="hidden lg:block w-60 xl:w-64 shrink-0 sticky top-5 self-start transition-all duration-300 opacity-100 translate-y-0 pointer-events-auto z-30"
      >
        <div className="mb-2">
          <QuickNavControls
            seriesItems={seriesItems}
            filteredSeriesIds={filteredSeriesIds}
            activeSeriesId={railState.activeSeriesId}
            onGoToSeries={onGoToSeries}
            onToggleFilterSeries={onToggleFilterSeries}
            onClearFilters={onClearFilters}
          />
        </div>

        <div className="relative bg-gradient-to-l from-[#DFE5EC]/92 via-[#EBEEF1]/58 to-transparent dark:from-[#121721]/92 dark:via-[#0D1015]/58 dark:to-transparent py-3 pl-4 pr-2.5 flex flex-col gap-2.5 max-h-[calc(100vh-5.5rem)]">
          {completionHeader}

          {/* Scrollable Hierarchical Series/Subseries + Interactive Diamond Scrollbar */}
          <div
            ref={panelRef}
            data-testid="book-rail-scroll-panel"
            className="flex-1 min-h-0 overflow-y-auto no-scrollbar"
          >
            <div ref={trackRef} className="relative pr-6 py-2">
              {/* Interactive Rightmost Scrollbar Hit Area & Sliding Yellow Diamond */}
              <div
                role="slider"
                tabIndex={0}
                aria-orientation="vertical"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(railState.diamondPercent)}
                aria-label="Barra de desplazamiento del libro"
                data-testid="book-rail-scrollbar"
                onPointerDown={handleRailPointerDown}
                onPointerMove={handleRailPointerMove}
                onPointerUp={endRailDrag}
                onPointerCancel={endRailDrag}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown' || e.key === 'PageDown') {
                    e.preventDefault();
                    const step = e.key === 'PageDown' ? 14 : 5;
                    const nextPct = Math.min(100, railState.diamondPercent + step);
                    const anchors =
                      anchorsRef.current.length > 0 ? anchorsRef.current : buildAnchors();
                    const y = computeDocScrollYForRailPercent(
                      anchors,
                      nextPct,
                      window.innerHeight,
                      0.28
                    );
                    window.scrollTo({ top: y, behavior: 'auto' });
                  } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
                    e.preventDefault();
                    const step = e.key === 'PageUp' ? 14 : 5;
                    const nextPct = Math.max(0, railState.diamondPercent - step);
                    const anchors =
                      anchorsRef.current.length > 0 ? anchorsRef.current : buildAnchors();
                    const y = computeDocScrollYForRailPercent(
                      anchors,
                      nextPct,
                      window.innerHeight,
                      0.28
                    );
                    window.scrollTo({ top: y, behavior: 'auto' });
                  }
                }}
                className="group/rail absolute right-0 top-0 bottom-0 w-6 touch-none select-none cursor-pointer z-30"
              >
                <div className="absolute inset-x-0 top-2 bottom-2">
                  {/* Background vertical spine (rightmost) */}
                  <div
                    aria-hidden="true"
                    className="absolute right-[5px] inset-y-0 w-[2px] bg-[#111316]/18 dark:bg-white/18 group-hover/rail:w-[3px] transition-all"
                  />
                  {/* Active progress line */}
                  <div
                    aria-hidden="true"
                    className={`absolute right-[5px] top-0 w-[2px] bg-gradient-to-b from-[#B45309] to-[#EAB308] dark:from-[#FFE600] dark:to-[#FFE600] ${
                      isDraggingRail ? 'transition-none' : 'transition-[height] duration-75 ease-out'
                    }`}
                    style={{
                      height: `${railState.diamondPercent}%`,
                    }}
                  />
                  {/* Draggable Sliding Endfield Yellow Diamond Marker */}
                  <span
                    aria-hidden="true"
                    data-testid="book-rail-diamond"
                    className={`absolute right-[6px] w-3 h-3 translate-x-1/2 -translate-y-1/2 rotate-45 bg-[#FFE600] border border-[#111316] shadow-[0_0_9px_rgba(255,230,0,0.85)] z-20 ${
                      isDraggingRail
                        ? 'scale-125 cursor-grabbing transition-none shadow-[0_0_14px_rgba(255,230,0,1)]'
                        : 'cursor-grab group-hover/rail:scale-125 transition-[top,transform] duration-75 ease-out'
                    }`}
                    style={{ top: `${railState.diamondPercent}%` }}
                  />
                </div>
              </div>

              {renderRows(false)}
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Floating Right-Edge Handle to slide out the Collection Sidebar */}
      <button
        type="button"
        data-testid="mobile-book-rail-toggle"
        aria-expanded={mobileOpen}
        aria-controls="mobile-book-drawer"
        onClick={() => setMobileOpen(true)}
        className="lg:hidden fixed right-0 top-1/2 -translate-y-1/2 z-40 inline-flex flex-col items-center gap-1.5 py-3 px-1.5 rounded-l-md bg-[#111316]/95 text-[#FFE600] border border-r-0 border-[#FFE600]/75 shadow-[-6px_0_24px_rgba(0,0,0,0.38)] backdrop-blur-sm cursor-pointer active:scale-95 transition-transform"
      >
        <PanelRightOpen className="w-4 h-4" aria-hidden="true" />
        <span
          className="font-mono-num text-[9px] font-bold uppercase tracking-[0.16em]"
          style={{ writingMode: 'vertical-rl' }}
        >
          Índice
        </span>
        {totalReady > 0 && (
          <span className="inline-flex items-center justify-center min-w-[16px] h-[16px] px-0.5 rounded-full bg-[#FFE600] text-[#111316] font-mono-num text-[9px] font-bold leading-none">
            !
          </span>
        )}
        {totalOptimalReplace > 0 && (
          <span className="inline-flex items-center justify-center min-w-[16px] h-[16px] px-0.5 rounded-full bg-[#38BDF8] text-[#082F49] border border-[#0369A1]">
            <ArrowUp className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
          </span>
        )}
      </button>

      {/* Mobile Right-Side Collapsible Drawer Backdrop */}
      <div
        aria-hidden={!mobileOpen}
        onClick={() => setMobileOpen(false)}
        className={`lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] transition-opacity duration-250 ${
          mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Mobile Right-Side Collapsible Collection Sidebar Drawer */}
      <aside
        id="mobile-book-drawer"
        aria-label="Índice desplegable de colección"
        data-testid="mobile-book-drawer"
        aria-hidden={!mobileOpen}
        className={`lg:hidden fixed inset-y-0 right-0 z-50 w-[min(19.5rem,86vw)] bg-[#EEF2F6] dark:bg-[#0F141D] border-l-2 border-[#111316] dark:border-[#FFE600]/70 shadow-[-16px_0_48px_rgba(0,0,0,0.45)] flex flex-col transition-transform duration-300 ease-out ${
          mobileOpen ? 'translate-x-0 pointer-events-auto' : 'translate-x-full pointer-events-none'
        }`}
      >
        {/* Drawer Header */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-3.5 py-3 border-b border-[#111316]/15 dark:border-white/10 bg-white/75 dark:bg-[#141B27]">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 bg-[#FFE600] border border-[#111316]" aria-hidden="true" />
            <span className="font-display text-sm font-bold text-[#111316] dark:text-white">
              Índice de colección
            </span>
          </div>
          <button
            type="button"
            data-testid="mobile-book-drawer-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Cerrar índice de colección"
            className="inline-flex items-center gap-1 px-2 py-1 chamfer-sm border border-[#CBD5E1] dark:border-[#334155] text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] hover:bg-[#111316] hover:text-white dark:hover:bg-[#FFE600] dark:hover:text-[#111316] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Drawer Top "Ir a" & "Filtrar solo" Controls */}
        <div className="shrink-0 px-3.5 pt-3 pb-2 border-b border-[#111316]/10 dark:border-white/10">
          <QuickNavControls
            seriesItems={seriesItems}
            filteredSeriesIds={filteredSeriesIds}
            activeSeriesId={railState.activeSeriesId}
            onGoToSeries={onGoToSeries}
            onToggleFilterSeries={onToggleFilterSeries}
            onClearFilters={onClearFilters}
            compact
            onAfterNavigate={() => setMobileOpen(false)}
          />
        </div>

        {/* Drawer Completion + Scrollable Index */}
        <div className="flex-1 min-h-0 flex flex-col px-3.5 py-3 gap-2.5">
          {completionHeader}
          <div className="flex-1 min-h-0 overflow-y-auto pr-1">{renderRows(true)}</div>
        </div>
      </aside>
    </>
  );
}
