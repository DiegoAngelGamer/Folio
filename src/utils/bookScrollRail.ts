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

/**
 * Maps a pointer Y coordinate inside the visible rail track bounds to a 0..100% rail position.
 */
export function computeRailPercentFromTrackPointer(
  clientY: number,
  visibleTrackTop: number,
  visibleTrackBottom: number
): number {
  const span = Math.max(1, visibleTrackBottom - visibleTrackTop);
  const ratio = Math.max(0, Math.min(1, (clientY - visibleTrackTop) / span));
  return ratio * 100;
}

/**
 * Inverse of computeScrollRailState: converts a 0..100% rail scrub position into the exact
 * document window.scrollY needed to bring the matching series/category anchor into view.
 */
export function computeDocScrollYForRailPercent(
  anchors: ScrollRailAnchor[],
  targetPercent: number,
  viewportHeight: number,
  focalRatio = 0.28
): number {
  if (anchors.length === 0) return 0;
  const focalOffset = Math.max(0, viewportHeight) * focalRatio;
  const clampedPct = Math.max(0, Math.min(100, targetPercent));

  if (anchors.length === 1) {
    return Math.max(0, anchors[0].docTop - focalOffset);
  }

  const first = anchors[0];
  if (clampedPct <= first.railPercent) {
    const firstScrollY = Math.max(0, first.docTop - focalOffset);
    if (first.railPercent <= 0.001) return firstScrollY;
    const t = Math.max(0, Math.min(1, clampedPct / first.railPercent));
    return firstScrollY * t;
  }

  const last = anchors[anchors.length - 1];
  if (clampedPct >= last.railPercent) {
    return Math.max(0, last.docTop - focalOffset);
  }

  for (let i = 0; i < anchors.length - 1; i++) {
    const curr = anchors[i];
    const next = anchors[i + 1];
    if (clampedPct >= curr.railPercent && clampedPct <= next.railPercent) {
      const span = Math.max(0.0001, next.railPercent - curr.railPercent);
      const t = Math.max(0, Math.min(1, (clampedPct - curr.railPercent) / span));
      const focalDocY = curr.docTop + (next.docTop - curr.docTop) * t;
      return Math.max(0, focalDocY - focalOffset);
    }
  }

  return Math.max(0, last.docTop - focalOffset);
}

/**
 * Computes the sidebar scroll container's scrollTop so hidden lower categories smoothly
 * enter the sidebar viewport as the yellow diamond descends from 0% to 100%.
 */
export function computePanelScrollTopForRailPercent(
  diamondPercent: number,
  panelScrollHeight: number,
  panelClientHeight: number
): number {
  const maxScroll = Math.max(0, panelScrollHeight - panelClientHeight);
  if (maxScroll <= 0) return 0;
  const clamped = Math.max(0, Math.min(100, diamondPercent));
  return (clamped / 100) * maxScroll;
}


