import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Image as ImageIcon, X } from 'lucide-react';
import { ALL_COLLECTIBLE_CARDS, CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import {
  FOLIO_CHANGELOG,
  type VersionBackdropTone,
  type VersionEntry,
} from '../data/changelog';
import { CollectibleCard } from './CollectibleCard';
import { ResilientImage } from './ResilientImage';
import { TacticalOrnamentStrip } from './TacticalUI';

const BACKDROP_GRADIENTS: Record<
  VersionBackdropTone,
  { outer: string; panel: string; glow: string }
> = {
  sapphire: {
    outer:
      'radial-gradient(ellipse 78% 72% at 62% 40%, rgba(56, 189, 248, 0.24) 0%, rgba(17, 24, 39, 0.42) 48%, rgba(8, 10, 15, 0.88) 100%), linear-gradient(128deg, rgba(8, 10, 16, 0.86) 0%, rgba(16, 21, 34, 0.54) 44%, rgba(255, 230, 0, 0.14) 100%)',
    panel:
      'linear-gradient(112deg, rgba(10, 14, 22, 0.92) 0%, rgba(12, 17, 27, 0.78) 55%, rgba(14, 20, 32, 0.52) 100%), linear-gradient(180deg, rgba(9, 12, 18, 0.55) 0%, rgba(10, 14, 22, 0.24) 45%, rgba(8, 10, 16, 0.88) 100%)',
    glow:
      'radial-gradient(circle at 86% 18%, rgba(255, 230, 0, 0.16) 0%, transparent 44%), radial-gradient(circle at 12% 92%, rgba(56, 189, 248, 0.2) 0%, transparent 48%)',
  },
  crimson: {
    outer:
      'radial-gradient(ellipse 78% 72% at 62% 42%, rgba(234, 88, 12, 0.28) 0%, rgba(24, 10, 12, 0.48) 50%, rgba(9, 7, 10, 0.9) 100%), linear-gradient(128deg, rgba(14, 8, 10, 0.88) 0%, rgba(28, 12, 12, 0.56) 46%, rgba(245, 158, 11, 0.18) 100%)',
    panel:
      'linear-gradient(112deg, rgba(16, 9, 10, 0.92) 0%, rgba(24, 11, 12, 0.78) 55%, rgba(30, 14, 12, 0.5) 100%), linear-gradient(180deg, rgba(14, 8, 9, 0.58) 0%, rgba(18, 10, 10, 0.24) 45%, rgba(10, 6, 8, 0.9) 100%)',
    glow:
      'radial-gradient(circle at 86% 18%, rgba(251, 146, 60, 0.22) 0%, transparent 46%), radial-gradient(circle at 12% 92%, rgba(220, 38, 38, 0.2) 0%, transparent 50%)',
  },
  aurora: {
    outer:
      'radial-gradient(ellipse 78% 72% at 62% 40%, rgba(167, 139, 250, 0.24) 0%, rgba(15, 20, 34, 0.45) 48%, rgba(8, 10, 16, 0.89) 100%), linear-gradient(128deg, rgba(8, 10, 16, 0.86) 0%, rgba(18, 22, 38, 0.54) 45%, rgba(56, 189, 248, 0.16) 100%)',
    panel:
      'linear-gradient(112deg, rgba(10, 13, 22, 0.92) 0%, rgba(14, 18, 30, 0.78) 55%, rgba(16, 22, 36, 0.52) 100%), linear-gradient(180deg, rgba(9, 12, 19, 0.56) 0%, rgba(12, 16, 26, 0.24) 45%, rgba(8, 10, 16, 0.88) 100%)',
    glow:
      'radial-gradient(circle at 86% 18%, rgba(255, 230, 0, 0.16) 0%, transparent 44%), radial-gradient(circle at 14% 90%, rgba(167, 139, 250, 0.22) 0%, transparent 48%)',
  },
};

interface VersionModalProps {
  open: boolean;
  onClose: () => void;
  onInspectOlderVersion?: () => void;
  onInspectBackdrop?: () => void;
}

export const VersionModal: React.FC<VersionModalProps> = ({
  open,
  onClose,
  onInspectOlderVersion,
  onInspectBackdrop,
}) => {
  const [activeVersion, setActiveVersion] = useState<string>(FOLIO_CHANGELOG[0].version);
  const [featuredIndex, setFeaturedIndex] = useState<number>(0);
  const [inspectingBackdrop, setInspectingBackdrop] = useState<boolean>(false);
  const changelogScrollRef = useRef<HTMLDivElement>(null);
  const modalBodyScrollRef = useRef<HTMLDivElement>(null);

  const selectedEntry: VersionEntry = useMemo(
    () => FOLIO_CHANGELOG.find((entry) => entry.version === activeVersion) ?? FOLIO_CHANGELOG[0],
    [activeVersion]
  );

  const uniqueBackdrops = useMemo(
    () => Array.from(new Set(FOLIO_CHANGELOG.map((entry) => entry.backdropUrl))),
    []
  );

  const activeGradient = BACKDROP_GRADIENTS[selectedEntry.backdropTone];

  const featuredCards = useMemo(
    () =>
      selectedEntry.featuredCardIds
        .map((id) => CARD_MAP[id])
        .filter((card): card is NonNullable<typeof card> => Boolean(card)),
    [selectedEntry]
  );

  const safeFeaturedIndex = featuredIndex < featuredCards.length ? featuredIndex : 0;
  const activeCard = featuredCards[safeFeaturedIndex] ?? featuredCards[0] ?? null;
  const activeFinish = activeCard ? FINISH_MAP[activeCard.defaultFinishId] : null;

  useEffect(() => {
    setFeaturedIndex(0);
    if (changelogScrollRef.current) {
      changelogScrollRef.current.scrollTop = 0;
    }
    if (modalBodyScrollRef.current) {
      modalBodyScrollRef.current.scrollTop = 0;
    }
  }, [activeVersion]);

  useEffect(() => {
    if (!open) {
      setInspectingBackdrop(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (inspectingBackdrop) {
          setInspectingBackdrop(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, inspectingBackdrop, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="version-modal-title"
      onClick={() => {
        if (inspectingBackdrop) {
          setInspectingBackdrop(false);
        } else {
          onClose();
        }
      }}
      data-testid="version-modal"
    >
      {/* Full-viewport atmospheric art backdrop with smooth crossfade between eras */}
      <div
        aria-hidden={!inspectingBackdrop}
        className="pointer-events-none fixed inset-0 overflow-hidden bg-[#090B10]"
      >
        {uniqueBackdrops.map((url) => {
          const isActive = url === selectedEntry.backdropUrl;
          return (
            <div
              key={url}
              className={`version-backdrop-layer absolute inset-0 transition-all duration-500 ${
                isActive
                  ? inspectingBackdrop
                    ? 'opacity-35 scale-105 blur-[18px]'
                    : 'opacity-60 scale-100 blur-[2px]'
                  : 'opacity-0 scale-105 blur-[10px]'
              }`}
            >
              <ResilientImage
                src={url}
                quality="preview"
                loading="eager"
                alt=""
                className="version-backdrop-drift w-full h-full object-cover object-center saturate-[1.18] contrast-[1.06]"
              />
            </div>
          );
        })}

        {/* Full uncropped artwork layer when inspecting backdrop */}
        {inspectingBackdrop && (
          <div
            className="absolute inset-0 z-10 flex items-center justify-center p-3 sm:p-8"
            data-testid="version-backdrop-inspect-view"
          >
            <ResilientImage
              src={selectedEntry.backdropUrl}
              quality="hd"
              loading="eager"
              alt={`Fondo de ${selectedEntry.version}`}
              className="max-w-full max-h-full w-auto h-auto object-contain shadow-[0_24px_80px_rgba(0,0,0,0.85)] border border-white/15"
            />
          </div>
        )}

        {/* Multi-stop diagonal color gradient + deep vignette */}
        <div
          className={`absolute inset-0 transition-opacity duration-500 ${
            inspectingBackdrop ? 'opacity-15' : 'opacity-100'
          }`}
          style={{ background: activeGradient.outer }}
        />
        <div
          className={`version-backdrop-scanlines absolute inset-0 transition-opacity duration-500 ${
            inspectingBackdrop ? 'opacity-0' : 'opacity-70'
          }`}
        />
        <div
          className={`version-backdrop-sheen absolute inset-y-0 left-0 w-[42%] transition-opacity duration-500 ${
            inspectingBackdrop ? 'opacity-0' : 'opacity-100'
          }`}
        />
        {!inspectingBackdrop && (
          <div
            key={`outer-wipe-${selectedEntry.backdropUrl}`}
            className="version-backdrop-wipe absolute inset-y-0 left-0 w-[44%]"
          />
        )}
      </div>

      {/* Floating Exit Controls while Inspecting Backdrop */}
      {inspectingBackdrop && (
        <div
          className="fixed bottom-5 inset-x-0 z-30 flex items-center justify-center px-4 pointer-events-none"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="pointer-events-auto inline-flex flex-wrap items-center gap-2 sm:gap-3 px-4 py-2.5 bg-[#0D1119]/90 backdrop-blur-md border border-white/25 text-white shadow-[0_18px_50px_rgba(0,0,0,0.7)] chamfer-sm">
            <span className="font-mono-num text-xs text-[#FFE600] font-semibold">
              {selectedEntry.version}
            </span>
            <span className="text-xs text-[#CBD5E1] hidden sm:inline">
              {selectedEntry.title}
            </span>
            <button
              type="button"
              onClick={() => setInspectingBackdrop(false)}
              data-testid="version-backdrop-back-btn"
              className="px-3 py-1.5 text-xs font-medium bg-[#FFE600] text-[#111316] hover:brightness-110 transition-all cursor-pointer inline-flex items-center gap-1.5 chamfer-sm"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Volver a notas</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar registro de versión"
              className="w-8 h-8 inline-flex items-center justify-center border border-white/25 text-[#CBD5E1] hover:border-[#FFE600] hover:text-[#FFE600] transition-colors cursor-pointer chamfer-sm"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <div
        className={`relative z-10 w-full max-w-5xl h-[90dvh] max-h-[90dvh] lg:h-[min(86dvh,760px)] flex flex-col bg-[#F7F8FA]/95 dark:bg-[#10141D]/92 backdrop-blur-md text-[#111316] dark:text-[#F1F5F9] border border-white/25 dark:border-[#FFE600]/30 shadow-[0_32px_90px_rgba(0,0,0,0.68)] overflow-hidden chamfer-md transition-all duration-300 ${
          inspectingBackdrop ? 'opacity-0 pointer-events-none scale-[0.97]' : 'opacity-100 scale-100'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Minimal Endfield Header */}
        <div className="px-5 sm:px-7 py-4 border-b border-[#CBD2D9]/80 dark:border-white/10 flex items-center justify-between gap-4 shrink-0 bg-white/90 dark:bg-[#0D1119]/85 backdrop-blur-sm">
          <div className="min-w-0 space-y-1">
            <TacticalOrnamentStrip tone="dark" pips={3} totalPips={5} />
            <div className="flex items-baseline gap-3 min-w-0">
              <h2
                id="version-modal-title"
                className="font-display text-xl sm:text-2xl font-bold tracking-tight"
              >
                Versión
              </h2>
              <span className="font-mono-num text-xs text-[#525866] dark:text-[#94A3B8] whitespace-nowrap">
                {selectedEntry.version} · {selectedEntry.date}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setInspectingBackdrop(true);
                onInspectBackdrop?.();
              }}
              data-testid="version-view-backdrop-btn"
              className="h-9 px-3 inline-flex items-center justify-center gap-1.5 border border-[#CBD2D9] dark:border-white/20 text-xs font-medium text-[#525866] dark:text-[#CBD2D9] hover:border-[#111316] dark:hover:border-[#FFE600] hover:text-[#111316] dark:hover:text-[#FFE600] transition-colors cursor-pointer whitespace-nowrap chamfer-sm"
            >
              <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ver fondo</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar registro de versión"
              data-testid="version-close-btn"
              className="w-9 h-9 inline-flex items-center justify-center border border-[#CBD2D9] dark:border-white/20 text-[#525866] dark:text-[#CBD2D9] hover:border-[#111316] dark:hover:border-[#FFE600] hover:text-[#111316] dark:hover:text-[#FFE600] transition-colors cursor-pointer shrink-0 chamfer-sm"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Two-Column Endfield Layout */}
        <div
          ref={modalBodyScrollRef}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain tactical-scroll lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)]"
        >
          {/* Left Column: Minimalist Editorial Changelog over stationary crossfading artwork gradient */}
          <div className="relative lg:col-span-7 lg:h-full lg:min-h-0 border-b lg:border-b-0 lg:border-r border-[#CBD2D9]/80 dark:border-white/10 overflow-hidden bg-[#0E131D]">
            {/* Blended crossfading artworks inside the editorial panel */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              {uniqueBackdrops.map((url) => {
                const isActive = url === selectedEntry.backdropUrl;
                return (
                  <div
                    key={url}
                    data-testid={isActive ? 'version-active-backdrop' : undefined}
                    data-backdrop-url={url}
                    className={`version-backdrop-layer absolute inset-0 ${
                      isActive
                        ? 'opacity-52 scale-100 blur-0'
                        : 'opacity-0 scale-108 blur-[6px]'
                    }`}
                  >
                    <ResilientImage
                      src={url}
                      quality="preview"
                      loading="eager"
                      alt=""
                      className="version-backdrop-drift w-full h-full object-cover object-center saturate-[1.15]"
                    />
                  </div>
                );
              })}
              <div
                className="absolute inset-0 transition-opacity duration-700"
                style={{ background: activeGradient.panel }}
              />
              <div
                className="absolute inset-0 transition-opacity duration-700"
                style={{ background: activeGradient.glow }}
              />
              <div className="version-backdrop-sheen absolute inset-y-0 left-0 w-[48%]" />
              <div
                key={`panel-wipe-${selectedEntry.backdropUrl}`}
                className="version-backdrop-wipe absolute inset-y-0 left-0 w-[52%]"
              />
            </div>

            <div
              ref={changelogScrollRef}
              data-testid="version-changelog-scroll"
              className="relative z-10 flex flex-col justify-between px-5 sm:px-8 py-6 sm:py-7 lg:h-full lg:overflow-y-auto lg:overscroll-contain tactical-scroll"
            >
              <div className="space-y-6 text-[#F8FAFC]">
              {/* Interactive Version Switcher */}
              <div
                className="flex items-center gap-5 border-b border-white/18 overflow-x-auto no-scrollbar"
                role="tablist"
                aria-label="Historial de versiones"
              >
                {FOLIO_CHANGELOG.map((entry, entryIdx) => {
                  const isCurrent = entry.version === selectedEntry.version;
                  return (
                    <button
                      key={entry.version}
                      type="button"
                      role="tab"
                      aria-selected={isCurrent}
                      onClick={() => {
                        setActiveVersion(entry.version);
                        if (entryIdx > 0) {
                          onInspectOlderVersion?.();
                        }
                      }}
                      data-testid={`version-tab-${entry.version}`}
                      className={`relative pb-2.5 font-mono-num text-xs tracking-wide transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isCurrent
                          ? 'text-[#FFE600] font-semibold'
                          : 'text-[#CBD5E1]/80 hover:text-white'
                      }`}
                    >
                      {entry.shortLabel}
                      {isCurrent && (
                        <span
                          aria-hidden="true"
                          className="absolute bottom-0 inset-x-0 h-[2px] bg-[#FFE600] shadow-[0_0_8px_rgba(255,230,0,0.65)]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Headline & Summary */}
              <div className="space-y-2.5">
                <h3
                  className="font-display text-2xl sm:text-3xl font-bold tracking-tight leading-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]"
                  style={{ textWrap: 'balance' }}
                >
                  {selectedEntry.title}
                </h3>
                <p className="text-sm sm:text-[15px] leading-relaxed text-[#E2E8F0]/90 max-w-[54ch]">
                  {selectedEntry.summary}
                </p>
              </div>

              {/* Minimalist Hairline Change List */}
              <ol className="divide-y divide-white/14 border-y border-white/14">
                {selectedEntry.changes.map((item, idx) => (
                  <li
                    key={`${selectedEntry.version}-${idx}`}
                    className="py-3.5 grid grid-cols-1 sm:grid-cols-[2.25rem_5.75rem_1fr] gap-1 sm:gap-3 items-baseline"
                  >
                    <span className="font-mono-num text-[11px] text-[#FFE600]/80 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-[11px] font-medium tracking-wide text-[#CBD5E1]">
                      {item.category}
                    </span>
                    <p className="text-sm leading-relaxed text-white/95">
                      {item.text}
                    </p>
                  </li>
                ))}
              </ol>
            </div>

            {/* Quiet Archive Footer */}
            <div className="pt-6 shrink-0 flex items-center justify-between gap-4 text-xs text-[#CBD5E1]/80">
              <span className="font-mono-num tabular-nums">
                {ALL_COLLECTIBLE_CARDS.length} cartas en archivo
              </span>
              <span>{selectedEntry.version} · {selectedEntry.date}</span>
            </div>
            </div>
          </div>

          {/* Right Column: Crisp White Technical Grid Card Pedestal */}
          <div className="lg:col-span-5 lg:h-full lg:min-h-0 endfield-white-grid relative flex flex-col items-center justify-center px-6 py-8 sm:py-10 min-h-[380px] overflow-hidden select-none">
            {/* Subtle Endfield Corner Registration Marks */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-4 left-4 w-4 h-4 border-t border-l border-[#111316]/35"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-4 right-4 w-4 h-4 border-t border-r border-[#111316]/35"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-4 left-4 w-4 h-4 border-b border-l border-[#111316]/35"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-4 right-4 w-4 h-4 border-b border-r border-[#111316]/35"
            />

            {activeCard && (
              <div className="relative flex flex-col items-center gap-6 w-full">
                {/* Floating Card + Grounded Black Contact Shadow */}
                <div className="relative flex flex-col items-center">
                  <div className="relative z-10 transition-transform duration-200 hover:-translate-y-1">
                    <CollectibleCard
                      key={`${activeCard.id}-${selectedEntry.version}`}
                      card={activeCard}
                      finishId={activeCard.defaultFinishId}
                      size="md"
                      enableWebGL
                      highResArtwork
                      eager
                      interactiveTilt
                    />
                  </div>
                  {/* Grounded black shadow at the card base */}
                  <div
                    aria-hidden="true"
                    data-testid="version-card-shadow"
                    className="w-[186px] h-[24px] -mt-1.5 rounded-full pointer-events-none"
                    style={{
                      background:
                        'radial-gradient(ellipse at center, rgba(10, 12, 16, 0.72) 0%, rgba(10, 12, 16, 0.34) 48%, rgba(10, 12, 16, 0) 76%)',
                      filter: 'blur(3.5px)',
                    }}
                  />
                </div>

                {/* Clean Card Caption & Switcher */}
                <div className="text-center space-y-2.5 max-w-[260px]">
                  <div className="space-y-0.5">
                    <div className="font-display text-sm font-bold tracking-tight text-[#111316]">
                      {activeCard.title}
                    </div>
                    <div className="text-xs text-[#525866]">
                      {activeCard.series}
                      {activeFinish ? ` · ${activeFinish.name}` : ''}
                    </div>
                  </div>

                  {featuredCards.length > 1 && (
                    <div className="flex items-center justify-center gap-1.5 pt-0.5">
                      {featuredCards.map((card, idx) => {
                        const isSelected = idx === safeFeaturedIndex;
                        return (
                          <button
                            key={card.id}
                            type="button"
                            onClick={() => setFeaturedIndex(idx)}
                            data-testid={`version-featured-${card.id}`}
                            className={`px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap border ${
                              isSelected
                                ? 'bg-[#111316] text-[#FFE600] border-[#111316]'
                                : 'bg-white/85 text-[#475569] border-[#CBD2D9] hover:border-[#111316] hover:text-[#111316]'
                            }`}
                          >
                            {card.title}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
