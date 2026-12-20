import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import {
  ALL_SEARCH_SERIES,
  filterSeriesOptions,
  formatSeriesSearchValue,
  parseSeriesSearchQuery,
} from '../utils/seriesSearch';

export type CardSearchVariant =
  | 'default'
  | 'collection'
  | 'compact'
  | 'wood'
  | 'dark'
  | 'rose'
  | 'credits';

interface CardSearchInputProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  testId?: string;
  variant?: CardSearchVariant;
  seriesList?: readonly string[];
  inputRef?: React.RefObject<HTMLInputElement | null>;
  autoFocus?: boolean;
  className?: string;
  /** Optional override for clearing button */
  onClear?: () => void;
  /** Allow hiding dropdown hint */
  showSeriesHint?: boolean;
}

const VARIANT_STYLES: Record<
  CardSearchVariant,
  { wrapper: string; icon: string; input: string; dropdown: string; itemHover: string }
> = {
  default: {
    wrapper:
      'chamfer-sm bg-white dark:bg-[#151B27] border border-[#CBD5E1] dark:border-[#2E384A] focus-within:border-[#111316] dark:focus-within:border-[#FFE600] px-2.5 py-1.5',
    icon: 'w-3.5 h-3.5 text-[#64748B]',
    input:
      'text-xs text-[#111316] dark:text-[#F1F5F9] placeholder:text-[#6B7280] dark:placeholder:text-[#94A3B8]',
    dropdown:
      'bg-white dark:bg-[#111622] border-[#111316] dark:border-[#FFE600]/80 text-[#111316] dark:text-[#F1F5F9]',
    itemHover: 'hover:bg-[#FEF08A]/45 dark:hover:bg-[#FFE600]/15',
  },
  collection: {
    wrapper:
      'chamfer-sm bg-white dark:bg-[#14171D] border border-[#CBD2D9] dark:border-[#343D4B] focus-within:border-[#111316] dark:focus-within:border-[#FFE600] px-3 py-2',
    icon: 'w-4 h-4 text-[#6B7280]',
    input: 'text-sm text-[#111316] dark:text-[#F1F5F9] placeholder:text-[#6B7280]',
    dropdown:
      'bg-white dark:bg-[#111622] border-[#111316] dark:border-[#FFE600]/80 text-[#111316] dark:text-[#F1F5F9]',
    itemHover: 'hover:bg-[#FEF08A]/45 dark:hover:bg-[#FFE600]/15',
  },
  compact: {
    wrapper:
      'chamfer-sm bg-[#F1F5F9] dark:bg-[#1B2436] border border-[#CBD5E1] dark:border-[#334155] focus-within:border-[#111316] dark:focus-within:border-[#FFE600] px-2.5 py-1.5',
    icon: 'w-3.5 h-3.5 text-[#64748B]',
    input: 'text-xs text-[#111316] dark:text-[#F1F5F9] placeholder:text-[#6B7280]',
    dropdown:
      'bg-white dark:bg-[#111622] border-[#111316] dark:border-[#FFE600]/80 text-[#111316] dark:text-[#F1F5F9]',
    itemHover: 'hover:bg-[#FEF08A]/45 dark:hover:bg-[#FFE600]/15',
  },
  wood: {
    wrapper:
      'chamfer-sm border border-[#B89870] dark:border-[#4A3B2C] focus-within:border-[#111316] dark:focus-within:border-[#FFE600] bg-white/92 dark:bg-[#141210] px-3 py-1.5',
    icon: 'w-3.5 h-3.5 text-[#78593A] dark:text-[#C8942E]',
    input: 'text-xs text-[#2C1A0C] dark:text-[#F8FAFC] placeholder:text-[#78593A]/70',
    dropdown:
      'bg-[#FFFBF2] dark:bg-[#1C1611] border-[#8D5B32] dark:border-[#FFE600]/80 text-[#2C1A0C] dark:text-[#F8FAFC]',
    itemHover: 'hover:bg-[#FFE600]/25 dark:hover:bg-[#FFE600]/15',
  },
  dark: {
    wrapper:
      'chamfer-sm bg-[#0F1217] border border-[#2A2F3A] focus-within:border-[#FFE600] px-2.5 py-2',
    icon: 'w-3.5 h-3.5 text-[#9AA3AF]',
    input: 'text-xs text-white placeholder:text-[#6B7280]',
    dropdown: 'bg-[#131823] border-[#FFE600]/80 text-white',
    itemHover: 'hover:bg-[#FFE600]/18',
  },
  rose: {
    wrapper:
      'chamfer-sm bg-white dark:bg-[#0D1017] border border-[#CBD5E1] dark:border-[#334155] focus-within:border-[#F43F5E] px-2.5 py-2',
    icon: 'w-3.5 h-3.5 text-[#F43F5E]',
    input: 'text-xs text-[#111316] dark:text-[#F1F5F9] placeholder:text-[#6B7280]',
    dropdown:
      'bg-white dark:bg-[#151824] border-[#F43F5E]/80 text-[#111316] dark:text-[#F1F5F9]',
    itemHover: 'hover:bg-[#FFE600]/20',
  },
  credits: {
    wrapper:
      'bg-[#F7F8FA] dark:bg-[#0D1016] border border-[#CBD2D9] dark:border-[#2D3542] focus-within:border-[#111316] dark:focus-within:border-[#FFE600] px-3 py-2',
    icon: 'w-3.5 h-3.5 text-[#7A8494]',
    input: 'text-xs text-[#111316] dark:text-[#F1F5F9] placeholder:text-[#7A8494]',
    dropdown:
      'bg-white dark:bg-[#12161E] border-[#111316] dark:border-[#FFE600]/80 text-[#111316] dark:text-[#F1F5F9]',
    itemHover: 'hover:bg-[#FEF08A]/45 dark:hover:bg-[#FFE600]/15',
  },
};

export function CardSearchInput({
  value,
  onChange,
  placeholder = 'Buscar carta o escribe Serie:...',
  ariaLabel,
  testId,
  variant = 'default',
  seriesList = ALL_SEARCH_SERIES,
  inputRef,
  autoFocus = false,
  className = '',
  onClear,
  showSeriesHint = true,
}: CardSearchInputProps) {
  const internalRef = useRef<HTMLInputElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const ref = inputRef ?? internalRef;

  const [focused, setFocused] = useState(false);
  const [manualDropdownOpen, setManualDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const parsed = useMemo(
    () => parseSeriesSearchQuery(value, seriesList),
    [value, seriesList]
  );

  // When a series chip is committed, the input displays only the free-text tail
  const displayInputValue = parsed.seriesFilter ? parsed.textQuery : value;

  const dropdownOpen =
    focused && (parsed.isTypingSeriesToken || manualDropdownOpen);

  const options = useMemo(() => {
    const query = parsed.isTypingSeriesToken ? parsed.seriesDraft : '';
    return filterSeriesOptions(query, seriesList);
  }, [parsed.isTypingSeriesToken, parsed.seriesDraft, seriesList]);

  useEffect(() => {
    setActiveIndex(0);
  }, [parsed.seriesDraft, dropdownOpen]);

  useEffect(() => {
    if (!dropdownOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setFocused(false);
        setManualDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [dropdownOpen]);

  const commitSeries = (seriesName: string) => {
    const nextVal = formatSeriesSearchValue(seriesName, parsed.textQuery);
    onChange(nextVal);
    setManualDropdownOpen(false);
    window.setTimeout(() => ref.current?.focus(), 0);
  };

  const clearSeriesChip = () => {
    onChange(parsed.textQuery);
    setManualDropdownOpen(false);
    window.setTimeout(() => ref.current?.focus(), 0);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextRaw = e.target.value;
    if (parsed.seriesFilter) {
      // Allow typing another `Serie:` to replace the chip
      if (/^serie:/i.test(nextRaw.trimStart())) {
        onChange(nextRaw);
        return;
      }
      onChange(formatSeriesSearchValue(parsed.seriesFilter, nextRaw));
    } else {
      onChange(nextRaw);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && parsed.seriesFilter && !parsed.textQuery) {
      e.preventDefault();
      clearSeriesChip();
      return;
    }

    if (dropdownOpen && options.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((idx) => (idx + 1) % options.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((idx) => (idx - 1 + options.length) % options.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
        commitSeries(options[Math.min(activeIndex, options.length - 1)]);
        return;
      }
    }

    if (e.key === 'Escape' && dropdownOpen) {
      e.preventDefault();
      setManualDropdownOpen(false);
      if (parsed.isTypingSeriesToken) {
        onChange(parsed.textQuery);
      }
    }
  };

  const styles = VARIANT_STYLES[variant];
  const hasAnything = Boolean(parsed.seriesFilter || displayInputValue);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <div className={`flex items-center gap-1.5 transition-colors ${styles.wrapper}`}>
        <Search className={`${styles.icon} shrink-0`} aria-hidden="true" />

        {parsed.seriesFilter && (
          <span
            data-testid="search-series-chip"
            className="inline-flex items-center gap-1 px-2 py-0.5 chamfer-sm bg-[#FFE600] text-[#111316] border border-[#111316] font-mono-num text-[10px] font-extrabold whitespace-nowrap shrink-0 shadow-[0_1px_0_rgba(17,19,22,0.35)]"
          >
            <span className="opacity-70">Serie:</span>
            <span>{parsed.seriesFilter}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                clearSeriesChip();
              }}
              aria-label={`Quitar filtro Serie: ${parsed.seriesFilter}`}
              className="ml-0.5 -mr-0.5 hover:bg-black/15 rounded-[2px] p-0.5 cursor-pointer leading-none"
            >
              <X className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
            </button>
          </span>
        )}

        <input
          ref={ref}
          type="text"
          autoFocus={autoFocus}
          value={displayInputValue}
          onChange={handleInputChange}
          onFocus={() => setFocused(true)}
          onKeyDown={handleKeyDown}
          placeholder={
            parsed.seriesFilter
              ? 'Filtrar dentro de esta serie...'
              : placeholder
          }
          aria-label={ariaLabel}
          data-testid={testId}
          className={`w-full min-w-[60px] bg-transparent focus:outline-none ${styles.input}`}
        />

        {showSeriesHint && !parsed.seriesFilter && !parsed.isTypingSeriesToken && (
          <button
            type="button"
            tabIndex={-1}
            title="Filtrar por serie (también puedes escribir Serie:)"
            onMouseDown={(e) => {
              e.preventDefault();
              setFocused(true);
              setManualDropdownOpen((v) => !v);
              ref.current?.focus();
            }}
            className="hidden sm:inline-flex items-center px-1.5 py-0.5 chamfer-sm bg-[#FFE600]/20 hover:bg-[#FFE600] text-[#78350F] dark:text-[#FFE600] hover:text-[#111316] border border-[#FFE600]/55 font-mono-num text-[9.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            Serie:
          </button>
        )}

        {hasAnything && (
          <button
            type="button"
            onClick={() => {
              if (onClear) {
                onClear();
              } else {
                onChange('');
              }
              setManualDropdownOpen(false);
              ref.current?.focus();
            }}
            aria-label="Limpiar búsqueda"
            className="p-0.5 text-[#64748B] hover:text-[#111316] dark:hover:text-[#FFE600] cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {dropdownOpen && (
        <div
          role="listbox"
          aria-label="Elegir serie para filtrar"
          data-testid="search-series-dropdown"
          className={`absolute left-0 right-0 top-[calc(100%+4px)] z-[85] max-h-56 overflow-y-auto tactical-scroll chamfer-sm border-2 shadow-[0_14px_34px_rgba(0,0,0,0.45)] p-1 ${styles.dropdown}`}
        >
          <div className="px-2 py-1 text-[9.5px] font-mono-num uppercase tracking-wider opacity-65 flex items-center justify-between">
            <span>Filtrar por serie</span>
            <span>Enter / clic</span>
          </div>
          {options.length === 0 ? (
            <div className="px-2.5 py-3 text-xs opacity-70 text-center">
              Sin coincidencias para «{parsed.seriesDraft}»
            </div>
          ) : (
            options.map((series, idx) => (
              <button
                key={series}
                type="button"
                role="option"
                aria-selected={idx === activeIndex}
                data-testid={`search-series-option-${series}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  commitSeries(series);
                }}
                onMouseEnter={() => setActiveIndex(idx)}
                className={`w-full text-left px-2.5 py-1.5 chamfer-sm text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  idx === activeIndex
                    ? 'bg-[#FFE600] text-[#111316]'
                    : styles.itemHover
                }`}
              >
                <span className="truncate">{series}</span>
                <span className="font-mono-num text-[9.5px] opacity-65 shrink-0">
                  Serie:
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
