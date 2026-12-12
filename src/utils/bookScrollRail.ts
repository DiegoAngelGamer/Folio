export interface ScrollRailAnchor {
  id: string;
  elementId: string;
  kind: 'series' | 'category';
  seriesId: string;
  label: string;
  docTop: number;
  railPercent: number;
}

export interface ScrollRailState {
  activeId: string;
  activeSeriesId: string;
  diamondPercent: number;
}

/**
 * Computes which series/category anchor is currently active and where the diamond
 * indicator should sit on the vertical Endfield progress rail (0..100%).
 * Interpolates smoothly between consecutive section anchors so the diamond always
 * aligns with the section currently on screen.
 */
export function computeScrollRailState(
  anchors: ScrollRailAnchor[],
  focalDocY: number
): ScrollRailState {
  if (anchors.length === 0) {
    return { activeId: '', activeSeriesId: '', diamondPercent: 0 };
  }
  if (anchors.length === 1) {
    return {
      activeId: anchors[0].id,
      activeSeriesId: anchors[0].seriesId,
      diamondPercent: anchors[0].railPercent,
    };
  }

  const first = anchors[0];
  if (focalDocY <= first.docTop) {
    return {
      activeId: first.id,
      activeSeriesId: first.seriesId,
      diamondPercent: first.railPercent,
    };
  }

  const last = anchors[anchors.length - 1];
  if (focalDocY >= last.docTop) {
    return {
      activeId: last.id,
      activeSeriesId: last.seriesId,
      diamondPercent: last.railPercent,
    };
  }

  for (let i = 0; i < anchors.length - 1; i++) {
    const curr = anchors[i];
    const next = anchors[i + 1];
    if (focalDocY >= curr.docTop && focalDocY < next.docTop) {
      const span = Math.max(1, next.docTop - curr.docTop);
      const t = Math.max(0, Math.min(1, (focalDocY - curr.docTop) / span));
      const diamondPercent = curr.railPercent + (next.railPercent - curr.railPercent) * t;
      return {
        activeId: curr.id,
        activeSeriesId: curr.seriesId,
        diamondPercent,
      };
    }
  }

  return {
    activeId: last.id,
    activeSeriesId: last.seriesId,
    diamondPercent: last.railPercent,
  };
}

/**
 * Computes integer book completion percentage (0..100) from placed and total slot counts.
 */
export function computeBookCompletionPercent(placed: number, total: number): number {
  if (!Number.isFinite(total) || total <= 0) return 0;
  if (!Number.isFinite(placed) || placed <= 0) return 0;
  const clamped = Math.min(placed, total);
  return Math.round((clamped / total) * 100);
}

