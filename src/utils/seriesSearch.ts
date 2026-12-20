import { CARD_MAP } from '../data/catalog';

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export const ALL_SEARCH_SERIES: readonly string[] = (() => {
  const seen = new Map<string, string>();
  for (const def of Object.values(CARD_MAP)) {
    const s = def.series?.trim();
    if (!s || s === 'Comodín') continue;
    const key = normalize(s);
    if (!seen.has(key)) seen.set(key, s);
  }
  return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, 'es'));
})();

export function normalizeSeriesSearchText(value: string): string {
  return normalize(value);
}

export interface ParsedSeriesSearch {
  /** Selected/active series name filter (null if none) */
  seriesFilter: string | null;
  /** Remaining free-text search query outside the Serie: token */
  textQuery: string;
  /** True while the user is actively typing after `Serie:` (e.g. `Serie:` or `Serie:poke`) */
  isTypingSeriesToken: boolean;
  /** Partial text typed after `Serie:` when dropdown should filter */
  seriesDraft: string;
}

/**
 * Parses a card search string supporting `Serie:Nombre` or `Serie:"Nombre Largo"`.
 * Recognized series chips are persisted in the raw string using `Serie:"Nombre" `
 * (or `Serie:Nombre ` when single-word) so parent state remains a plain string.
 */
export function parseSeriesSearchQuery(
  raw: string,
  availableSeries: readonly string[] = ALL_SEARCH_SERIES
): ParsedSeriesSearch {
  if (!raw) {
    return {
      seriesFilter: null,
      textQuery: '',
      isTypingSeriesToken: false,
      seriesDraft: '',
    };
  }

  // 1. Committed quoted chip: Serie:"Honkai: Star Rail" ...
  const quotedMatch = raw.match(/(?:^|\s)serie:"([^"]+)"(?:\s|$)/i);
  if (quotedMatch) {
    const rawName = quotedMatch[1].trim();
    const canonical =
      availableSeries.find((s) => normalize(s) === normalize(rawName)) ?? rawName;
    const rest = raw.replace(quotedMatch[0], ' ').replace(/\s+/g, ' ').trim();
    return {
      seriesFilter: canonical || null,
      textQuery: rest,
      isTypingSeriesToken: false,
      seriesDraft: '',
    };
  }

  // 2. Active `Serie:` token at end or standalone (opens dropdown)
  const tokenMatch = raw.match(/(?:^|\s)(serie:([^\n]*))$/i);
  if (tokenMatch) {
    const afterColon = tokenMatch[2] ?? '';
    const trimmedAfter = afterColon.trim();
    const beforeToken = raw.slice(0, raw.length - tokenMatch[0].length).trim();

    // Check if user selected or typed an exact series name (with optional trailing space / query)
    const trimmedStartAfter = afterColon.trimStart();
    const normAfter = normalize(trimmedStartAfter);
    const exactSeries = availableSeries.find((s) => {
      const n = normalize(s);
      return normAfter === n || normAfter.startsWith(`${n} `);
    });
    if (exactSeries) {
      const tail = trimmedStartAfter.slice(exactSeries.length).trim();
      const combinedText = [beforeToken, tail].filter(Boolean).join(' ').trim();
      return {
        seriesFilter: exactSeries,
        textQuery: combinedText,
        isTypingSeriesToken: false,
        seriesDraft: '',
      };
    }

    return {
      seriesFilter: null,
      textQuery: beforeToken,
      isTypingSeriesToken: true,
      seriesDraft: trimmedStartAfter,
    };
  }

  // 3. Inline single-word `Serie:Ado foo`
  const inlineMatch = raw.match(/(?:^|\s)serie:([^\s"]+)(?:\s|$)/i);
  if (inlineMatch) {
    const candidate = inlineMatch[1].trim();
    const canonical =
      availableSeries.find((s) => normalize(s) === normalize(candidate)) ??
      availableSeries.find((s) => normalize(s).startsWith(normalize(candidate))) ??
      candidate;
    const rest = raw.replace(inlineMatch[0], ' ').replace(/\s+/g, ' ').trim();
    return {
      seriesFilter: canonical || null,
      textQuery: rest,
      isTypingSeriesToken: false,
      seriesDraft: '',
    };
  }

  return {
    seriesFilter: null,
    textQuery: raw.trim(),
    isTypingSeriesToken: false,
    seriesDraft: '',
  };
}

export function formatSeriesSearchValue(series: string | null, textQuery: string): string {
  const cleanText = textQuery.replace(/^\s+/, '');
  if (!series) return cleanText;
  const chip = /\s|:/.test(series) ? `Serie:"${series}"` : `Serie:${series}`;
  return cleanText ? `${chip} ${cleanText}` : `${chip} `;
}

export function matchesSeriesFilter(
  cardSeries: string | undefined | null,
  seriesFilter: string | null
): boolean {
  if (!seriesFilter) return true;
  if (!cardSeries) return false;
  const nCard = normalize(cardSeries);
  const nFilter = normalize(seriesFilter);
  return nCard === nFilter || nCard.includes(nFilter);
}

export function filterSeriesOptions(
  draft: string,
  availableSeries: readonly string[] = ALL_SEARCH_SERIES
): string[] {
  const q = normalize(draft.trim());
  if (!q) return [...availableSeries];
  return availableSeries.filter((s) => normalize(s).includes(q));
}
