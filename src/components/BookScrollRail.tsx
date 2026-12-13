import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import type { BookSeriesSpec, OwnedCardInstance } from '../types/cards';
import { getBookSlotView } from '../utils/bookLogic';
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
  total: number;
  completed: boolean;
  allOptimal: boolean;
}

interface BookScrollRailProps {
  seriesList: BookSeriesSpec[];
  cards: OwnedCardInstance[];
  albumSlots: Record<string, string>;
  bookFilter: 'all' | 'ready';
  onJumpTo: (elementId: string) => void;
}

export function BookScrollRail({
  seriesList,
  cards,
  albumSlots,
  bookFilter,
  onJumpTo,
}: BookScrollRailProps) {
  const { rows, totalPlaced, totalReady, totalOptimal, totalCards, completionPercent } = useMemo(() => {
    const out: BookRailRow[] = [];
    let grandPlaced = 0;
    let grandReady = 0;
    let grandOptimal = 0;
    let grandTotal = 0;

    for (const series of seriesList) {
      let seriesPlaced = 0;
      let seriesReady = 0;
      let seriesOptimal = 0;
      let seriesTotal = 0;
      const catRows: BookRailRow[] = [];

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
        const total = slotViews.length;
        seriesPlaced += placed;
        seriesReady += ready;
        seriesOptimal += optimal;
        seriesTotal += total;
        grandPlaced += placed;
        grandReady += ready;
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
          total,
          completed: total > 0 && placed === total,
          allOptimal: total > 0 && optimal === total,
        });
      }

      if (bookFilter === 'ready' && catRows.length === 0) {
        continue;
      }

      out.push({
        id: `series:${series.id}`,
        elementId: `series-${series.id}`,
        kind: 'series',
        seriesId: series.id,
        label: series.title.replace(/^Serie\s+/i, ''),
        placed: seriesPlaced,
        ready: seriesReady,
        optimal: seriesOptimal,
        total: seriesTotal,
        completed: seriesTotal > 0 && seriesPlaced === seriesTotal,
        allOptimal: seriesTotal > 0 && seriesOptimal === seriesTotal,
      });
      out.push(...catRows);
    }

    return {
      rows: out,
      totalPlaced: grandPlaced,
      totalReady: grandReady,
      totalOptimal: grandOptimal,
      totalCards: grandTotal,
      completionPercent: computeBookCompletionPercent(grandPlaced, grandTotal),
    };
  }, [seriesList, cards, albumSlots, bookFilter]);

  const [railState, setRailState] = useState<ScrollRailState>({
    activeId: rows[0]?.id ?? '',
    activeSeriesId: rows[0]?.seriesId ?? '',
    diamondPercent: 0,
  });
  const [isDraggingRail, setIsDraggingRail] = useState(false);

  const panelRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const anchorsRef = useRef<ScrollRailAnchor[]>([]);
  const isDraggingRailRef = useRef(false);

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
    setRailState(nextState);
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

  return (
    <aside
      aria-label="Índice vertical de progreso del libro"
      data-testid="book-scroll-rail"
      data-visible="true"
      className="hidden lg:block w-60 xl:w-64 shrink-0 sticky top-5 self-start transition-all duration-300 opacity-100 translate-y-0 pointer-events-auto"
    >
      <div className="relative bg-gradient-to-l from-[#DFE5EC]/92 via-[#EBEEF1]/58 to-transparent dark:from-[#121721]/92 dark:via-[#0D1015]/58 dark:to-transparent py-3 pl-4 pr-2.5 flex flex-col gap-2.5 max-h-[calc(100vh-2.5rem)]">
        {/* Top Completion Readout & Tactile Accent (always visible above scrollable rail) */}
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
                  const anchors = anchorsRef.current.length > 0 ? anchorsRef.current : buildAnchors();
                  const y = computeDocScrollYForRailPercent(anchors, nextPct, window.innerHeight, 0.28);
                  window.scrollTo({ top: y, behavior: 'auto' });
                } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
                  e.preventDefault();
                  const step = e.key === 'PageUp' ? 14 : 5;
                  const nextPct = Math.max(0, railState.diamondPercent - step);
                  const anchors = anchorsRef.current.length > 0 ? anchorsRef.current : buildAnchors();
                  const y = computeDocScrollYForRailPercent(anchors, nextPct, window.innerHeight, 0.28);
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

            <div className="space-y-0.5">
              {rows.map((row, idx) => {
                const isSeries = row.kind === 'series';
                const isExactActive = railState.activeId === row.id;
                const isParentActive = railState.activeSeriesId === row.seriesId;
                const hasReady = row.ready > 0;

                return (
                  <button
                    key={row.id}
                    ref={(el) => {
                      rowRefs.current[row.id] = el;
                    }}
                    type="button"
                    onClick={() => onJumpTo(row.elementId)}
                    data-testid={`rail-jump-${row.elementId}`}
                    data-ready-count={row.ready}
                    className={`group relative w-full text-right flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isSeries
                        ? `${idx > 0 ? 'mt-2 pt-1.5 border-t border-[#111316]/10 dark:border-white/10' : 'pt-0.5'} pb-0.5`
                        : 'pr-2.5 py-0.5'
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
                          : isExactActive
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
                      {hasReady && (
                        <span
                          data-testid={`rail-ready-${row.elementId}`}
                          title={`${row.ready} carta(s) por colocar`}
                          aria-label={`${row.ready} cartas por colocar`}
                          className="inline-flex items-center justify-center min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#FFE600] text-[#111316] border border-[#111316] font-mono-num text-[9px] font-bold leading-none shrink-0"
                        >
                          !
                        </span>
                      )}
                      <span
                        className={`truncate text-right transition-colors ${
                          isSeries
                            ? `font-display text-xs font-bold tracking-tight ${
                                hasReady
                                  ? 'text-[#B91C1C] dark:text-[#FFE600]'
                                  : isExactActive || isParentActive
                                  ? 'text-[#111316] dark:text-[#FFE600]'
                                  : 'text-[#2C313A] dark:text-[#E2E8F0] group-hover:text-[#111316] dark:group-hover:text-[#FFE600]'
                              }`
                            : `text-[11px] leading-tight ${
                                hasReady
                                  ? 'text-[#B91C1C] dark:text-[#FFE600] font-semibold'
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
                    <span
                      aria-hidden="true"
                      className={`absolute -right-4 top-1/2 -translate-y-1/2 h-[1px] transition-colors ${
                        isSeries ? 'w-2.5' : 'w-1.5'
                      } ${
                        isExactActive
                          ? 'bg-[#B45309] dark:bg-[#FFE600]'
                          : hasReady
                          ? 'bg-[#DC2626]/80 dark:bg-[#FFE600]/80'
                          : isParentActive && isSeries
                          ? 'bg-[#D97706]/70 dark:bg-[#FFE600]/65'
                          : 'bg-[#111316]/20 dark:bg-white/20 group-hover:bg-[#D97706]/75 dark:group-hover:bg-[#FFE600]/65'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}

