import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import type { BookSeriesSpec, OwnedCardInstance } from '../types/cards';
import { getBookSlotView } from '../utils/bookLogic';
import {
  computeBookCompletionPercent,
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
  const { rows, totalPlaced, totalOptimal, totalCards, completionPercent } = useMemo(() => {
    const out: BookRailRow[] = [];
    let grandPlaced = 0;
    let grandOptimal = 0;
    let grandTotal = 0;

    for (const series of seriesList) {
      let seriesPlaced = 0;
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
        const optimal = slotViews.filter((s) => s.isOptimalPlaced).length;
        const total = slotViews.length;
        seriesPlaced += placed;
        seriesOptimal += optimal;
        seriesTotal += total;
        grandPlaced += placed;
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
      totalOptimal: grandOptimal,
      totalCards: grandTotal,
      completionPercent: computeBookCompletionPercent(grandPlaced, grandTotal),
    };
  }, [seriesList, cards, albumSlots, bookFilter]);

  const [visible, setVisible] = useState(false);
  const [railState, setRailState] = useState<ScrollRailState>({
    activeId: rows[0]?.id ?? '',
    activeSeriesId: rows[0]?.seriesId ?? '',
    diamondPercent: 0,
  });

  const trackRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const updateScrollProgress = useCallback(() => {
    const scrollY = window.scrollY;
    setVisible(scrollY > 90);

    if (rows.length === 0) return;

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

    if (anchors.length === 0) return;
    const focalDocY = scrollY + window.innerHeight * 0.28;
    setRailState(computeScrollRailState(anchors, focalDocY));
  }, [rows]);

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

  if (rows.length === 0) return null;

  return (
    <aside
      aria-label="Índice vertical de progreso del libro"
      data-testid="book-scroll-rail"
      data-visible={visible ? 'true' : 'false'}
      className={`hidden lg:block w-56 xl:w-60 shrink-0 sticky top-5 self-start transition-all duration-300 ${
        visible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-3 pointer-events-none'
      }`}
    >
      <div className="relative bg-gradient-to-l from-[#DFE5EC]/88 via-[#EBEEF1]/48 to-transparent dark:from-[#121721]/90 dark:via-[#0D1015]/50 dark:to-transparent py-3 pl-5 pr-2.5 space-y-3 max-h-[calc(100vh-2.5rem)] overflow-y-auto no-scrollbar">
        {/* Top Completion Readout & Tactile Accent */}
        <div className="space-y-1.5 border-b border-[#111316]/12 dark:border-white/10 pb-2.5 pr-1">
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

        {/* Hierarchical Series/Subseries + Rightmost Vertical Track & Sliding Diamond */}
        <div ref={trackRef} className="relative pr-5">
          {/* Background vertical spine (rightmost) */}
          <div
            aria-hidden="true"
            className="absolute right-[5px] top-1.5 bottom-1.5 w-[2px] bg-[#111316]/15 dark:bg-white/15"
          />
          {/* Active progress line */}
          <div
            aria-hidden="true"
            className="absolute right-[5px] top-1.5 w-[2px] bg-gradient-to-b from-[#B45309] to-[#EAB308] dark:from-[#FFE600] dark:to-[#FFE600] transition-[height] duration-75 ease-out"
            style={{
              height: `calc(${railState.diamondPercent}% - 6px)`,
              maxHeight: 'calc(100% - 12px)',
            }}
          />
          {/* Sliding Endfield Diamond Marker (rightmost) */}
          <span
            aria-hidden="true"
            data-testid="book-rail-diamond"
            className="absolute right-[6px] w-2.5 h-2.5 translate-x-1/2 -translate-y-1/2 rotate-45 bg-[#FFE600] border border-[#111316] shadow-[0_0_8px_rgba(255,230,0,0.8)] transition-[top] duration-75 ease-out pointer-events-none z-20"
            style={{ top: `${railState.diamondPercent}%` }}
          />

          <div className="space-y-0.5">
            {rows.map((row, idx) => {
              const isSeries = row.kind === 'series';
              const isExactActive = railState.activeId === row.id;
              const isParentActive = railState.activeSeriesId === row.seriesId;

              return (
                <button
                  key={row.id}
                  ref={(el) => {
                    rowRefs.current[row.id] = el;
                  }}
                  type="button"
                  onClick={() => onJumpTo(row.elementId)}
                  data-testid={`rail-jump-${row.elementId}`}
                  className={`group relative w-full text-right flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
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

                  <span
                    className={`flex-1 truncate text-right transition-colors ${
                      isSeries
                        ? `font-display text-xs font-bold tracking-tight ${
                            isExactActive || isParentActive
                              ? 'text-[#111316] dark:text-[#FFE600]'
                              : 'text-[#2C313A] dark:text-[#E2E8F0] group-hover:text-[#111316] dark:group-hover:text-[#FFE600]'
                          }`
                        : `text-[11px] leading-tight ${
                            isExactActive
                              ? 'text-[#111316] dark:text-white font-semibold'
                              : 'text-[#5A6270] dark:text-[#94A3B8] group-hover:text-[#111316] dark:group-hover:text-white'
                          }`
                    }`}
                  >
                    {row.label}
                  </span>

                  {/* Connector tick linking right edge of row to the rightmost vertical rail */}
                  <span
                    aria-hidden="true"
                    className={`absolute -right-3.5 top-1/2 -translate-y-1/2 h-[1px] transition-colors ${
                      isSeries ? 'w-2.5' : 'w-1.5'
                    } ${
                      isExactActive
                        ? 'bg-[#B45309] dark:bg-[#FFE600]'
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
    </aside>
  );
}
