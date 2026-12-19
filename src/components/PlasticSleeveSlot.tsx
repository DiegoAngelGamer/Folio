import { useEffect, useRef, useState } from 'react';
import { FINISH_MAP } from '../data/finishes';
import type { OwnedCardInstance } from '../types/cards';
import { isOptimalFinishForCard, type BookSlotView } from '../utils/bookLogic';
import {
  getCardSilhouetteCandidates,
  getLoadedCardImageSrc,
  loadCardImage,
} from '../utils/cardCanvasTexture';
import { soundEngine } from '../utils/soundEngine';
import { CardArt } from './CardArt';
import { CollectibleCard } from './CollectibleCard';

interface PlasticSleeveSlotProps {
  slot: BookSlotView;
  onPlaceCard: (cardId: string, instanceId: string) => void;
  onRemoveCard: (cardId: string) => void;
  onInspectCard: (card: OwnedCardInstance) => void;
  onElevateChange?: (cardId: string, elevated: boolean) => void;
}

export function PlasticSleeveSlot({
  slot,
  onPlaceCard,
  onRemoveCard,
  onInspectCard,
  onElevateChange,
}: PlasticSleeveSlotProps) {
  const { card, status, isMaxRarity, displayLabel, placedInstance, availableCopies } = slot;

  const [isHovered, setIsHovered] = useState(false);
  const [justInserted, setJustInserted] = useState(false);
  const [pickingFinish, setPickingFinish] = useState(false);
  const [silhouetteAttempt, setSilhouetteAttempt] = useState(0);
  const [readySilSrc, setReadySilSrc] = useState<string | null>(() =>
    card.imageUrl ? getLoadedCardImageSrc(card.imageUrl) : null
  );
  const [nearViewport, setNearViewport] = useState<boolean>(
    () => typeof IntersectionObserver === 'undefined'
  );
  const insertTimerRef = useRef<number>(0);
  const articleRef = useRef<HTMLElement>(null);
  const onElevateChangeRef = useRef(onElevateChange);
  onElevateChangeRef.current = onElevateChange;
  const prevElevatedRef = useRef(false);

  useEffect(() => {
    if (nearViewport) return;
    const el = articleRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setNearViewport(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNearViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: '220px 0px', threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [nearViewport]);

  useEffect(() => {
    if (!nearViewport || !card.imageUrl || status === 'placed') return;
    const cached = getLoadedCardImageSrc(card.imageUrl);
    if (cached) {
      setReadySilSrc(cached);
      return;
    }
    if (status === 'ready') {
      return loadCardImage(card.imageUrl, (img) => setReadySilSrc(img.src));
    }
    setReadySilSrc(null);
  }, [nearViewport, card.imageUrl, status]);

  const isMaskedSecret = Boolean(card.isSecret && status === 'missing');
  const silhouetteCandidates =
    card.imageUrl && !((isMaxRarity || card.isSecret) && status === 'missing')
      ? getCardSilhouetteCandidates(card.imageUrl)
      : [];
  const silhouetteSrc = readySilSrc ?? silhouetteCandidates[silhouetteAttempt];

  useEffect(() => {
    return () => {
      if (insertTimerRef.current) {
        window.clearTimeout(insertTimerRef.current);
      }
      if (prevElevatedRef.current) {
        prevElevatedRef.current = false;
        onElevateChangeRef.current?.(card.id, false);
      }
    };
  }, [card.id]);

  const triggerAsmrPlacement = (instanceId: string) => {
    setPickingFinish(false);
    setJustInserted(true);
    soundEngine.playSleeveInsert();
    onPlaceCard(card.id, instanceId);

    if (insertTimerRef.current) {
      window.clearTimeout(insertTimerRef.current);
    }
    insertTimerRef.current = window.setTimeout(() => {
      setJustInserted(false);
    }, 560);
  };

  const handleEmptySlotClick = () => {
    if (status !== 'ready' || availableCopies.length === 0) return;
    if (availableCopies.length === 1) {
      triggerAsmrPlacement(availableCopies[0].instanceId);
      return;
    }
    soundEngine.playCardSlide();
    setPickingFinish((prev) => !prev);
  };

  const handlePocketEnterOrMove = () => {
    if (status !== 'placed' || justInserted) return;
    if (!isHovered) {
      setIsHovered(true);
      soundEngine.playSleevePull(true);
    }
  };

  const handlePocketLeave = () => {
    if (status !== 'placed') return;
    if (isHovered) {
      setIsHovered(false);
      soundEngine.playSleevePull(false);
    }
  };

  const signatureFinish = FINISH_MAP[card.defaultFinishId];
  const placedFinish = placedInstance ? FINISH_MAP[placedInstance.finishId] : null;
  const optimalCopy =
    availableCopies.find((c) => isOptimalFinishForCard(c.finishId, card)) ?? null;
  const isPlacedOptimal = Boolean(
    placedInstance && isOptimalFinishForCard(placedInstance.finishId, card)
  );
  const canSelectOptimal = Boolean(
    status === 'placed' && placedInstance && optimalCopy && !isPlacedOptimal
  );
  const isPulledOut = status === 'placed' && isHovered && !justInserted;
  const isMenuOpen = pickingFinish && status === 'ready' && availableCopies.length > 1;
  const isElevated = isPulledOut || isMenuOpen;

  useEffect(() => {
    if (prevElevatedRef.current === isElevated) return;
    prevElevatedRef.current = isElevated;
    onElevateChangeRef.current?.(card.id, isElevated);
  }, [card.id, isElevated]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const handleDocPointerDown = (e: PointerEvent) => {
      if (articleRef.current && !articleRef.current.contains(e.target as Node)) {
        setPickingFinish(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPickingFinish(false);
    };
    document.addEventListener('pointerdown', handleDocPointerDown);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleDocPointerDown);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isMenuOpen]);

  return (
    <article
      ref={articleRef}
      className={`flex flex-col items-center relative ${isElevated ? 'z-50' : 'z-10'}`}
      data-testid={`book-slot-${card.id}`}
      data-slot-status={status}
      data-optimal={isPlacedOptimal ? 'true' : 'false'}
      data-pulled-out={isPulledOut ? 'true' : 'false'}
      data-elevated={isElevated ? 'true' : 'false'}
    >
      {/* Physical Plastic Pocket Housing */}
      <div
        onPointerEnter={handlePocketEnterOrMove}
        onPointerMove={handlePocketEnterOrMove}
        onPointerLeave={handlePocketLeave}
        className="relative w-[196px] pt-3 pb-2 px-2 overflow-visible"
      >
        {/* Crisp Elevated Binder Pocket Sheet Backing + Welded Perimeter Seams */}
        <div
          aria-hidden="true"
          data-testid={`book-sleeve-housing-${card.id}`}
          className={`absolute inset-x-1 top-2.5 bottom-0 border overflow-hidden transition-colors duration-200 ${
            status === 'placed' && isPlacedOptimal
              ? 'bg-gradient-to-b from-[#FFF3C4]/95 via-[#FAF4DF] to-[#F4EFE0] dark:from-[#3A2C0A] dark:via-[#231D0F] dark:to-[#1B170F] border-[#D97706] dark:border-[#FFE600]'
              : status === 'placed'
              ? 'bg-[#EEF1F5] dark:bg-[#222834] border-[#B4BDC9] dark:border-[#3E4756]'
              : status === 'ready'
              ? 'bg-[#F1F3F6] dark:bg-[#242B37] border-[#111316]/45 dark:border-[#FFE600]/65'
              : 'bg-[#F4F6F9] dark:bg-[#1C222D] border-[#D3D9E2] dark:border-[#2F3745]'
          }`}
          style={{
            boxShadow:
              status === 'placed' && isPlacedOptimal
                ? '0 4px 16px rgba(217, 119, 6, 0.24), inset 0 1px 0 rgba(255, 250, 210, 0.85)'
                : '0 2px 6px rgba(17, 19, 22, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.18)',
          }}
        >
          {status === 'placed' && isPlacedOptimal && (
            <div
              data-testid={`book-sleeve-gold-top-${card.id}`}
              className="relative inset-x-0 top-0 h-[15px] overflow-hidden border-b border-[#B45309]/55 dark:border-[#FFE600]/70 bg-gradient-to-r from-[#B45309] via-[#FFE600] via-55% to-[#D97706] flex items-center justify-center"
              style={{
                boxShadow: 'inset 0 1px 0 rgba(255, 252, 224, 0.85), 0 1px 6px rgba(250, 204, 21, 0.35)',
              }}
            >
              <span className="relative z-10 font-mono-num text-[7.5px] font-bold uppercase tracking-[0.22em] text-[#451A03] select-none leading-none">
                ★ ÓPTIMA
              </span>
              <span
                aria-hidden="true"
                className="animate-gold-pocket-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/80 to-transparent"
              />
            </div>
          )}
        </div>

        {/* Heat-Welded Vertical Side & Bottom Pocket Seams */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-3 bottom-1 left-2 w-px border-l border-dashed border-[#0B0B0C]/14"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-3 bottom-1 right-2 w-px border-r border-dashed border-[#0B0B0C]/14"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1 left-2 right-2 h-px border-b border-dashed border-[#0B0B0C]/14"
        />

        {/* Card Area (aspect 63:88) */}
        <div className="relative w-[180px] mx-auto aspect-[63/88] overflow-visible">
          {status === 'placed' && placedInstance ? (
            <div
              className={`relative w-full h-full transition-transform duration-200 ease-out will-change-transform ${
                justInserted
                  ? 'animate-sleeve-insert z-15'
                  : isPulledOut
                  ? 'z-30'
                  : 'z-10'
              }`}
              style={
                !justInserted
                  ? {
                      transform: isPulledOut
                        ? 'translate3d(0, -66px, 38px) scale3d(1.12, 1.12, 1)'
                        : 'translate3d(0, 8px, 0) scale3d(0.955, 0.955, 1)',
                    }
                  : undefined
              }
            >
              <div className="w-full h-full flex items-center justify-center">
                <div className="origin-center scale-[0.918]">
                  <CollectibleCard
                    card={card}
                    finishId={placedInstance.finishId}
                    serial={placedInstance.serial}
                    pulledAt={placedInstance.pulledAt}
                    size="md"
                    interactiveTilt={isPulledOut}
                    onClick={() => onInspectCard(placedInstance)}
                  />
                </div>
              </div>
            </div>
          ) : (
            /* Empty Pocket Grey Silhouette (Ready with ! or Missing) */
            <button
              type="button"
              onClick={handleEmptySlotClick}
              disabled={status !== 'ready'}
              data-testid={`book-slot-action-${card.id}`}
              aria-label={
                status === 'ready'
                  ? `Colocar ${card.title} en su bolsillo de plástico`
                  : isMaskedSecret
                  ? 'Carta secreta (???) aún no descubierta'
                  : `${displayLabel} (${card.setNumber}) aún no obtenida`
              }
              className={`relative z-10 w-full h-full overflow-hidden border transition-all duration-200 flex flex-col items-center justify-center ${
                status === 'ready'
                  ? 'border-[#0B0B0C]/50 dark:border-[#FFE600]/60 bg-[#DCDCE2] dark:bg-[#232934] hover:bg-[#D2D2DA] dark:hover:bg-[#2B3341] cursor-pointer group'
                  : 'border-[#C8C8D0] dark:border-[#2F3745] bg-[#DFDFE5] dark:bg-[#191E28] cursor-default'
              }`}
            >
              {/* Very Grey, Muted, Barely-Distinguishable Card Silhouette */}
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none select-none overflow-hidden"
              >
                {nearViewport && card.imageUrl && silhouetteSrc ? (
                  <img
                    referrerPolicy="no-referrer"
                    src={silhouetteSrc}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    onError={() => setSilhouetteAttempt((prev) => prev + 1)}
                    draggable={false}
                    style={{
                      objectPosition: card.imagePosition ?? '50% 50%',
                      transformOrigin: card.imagePosition ?? '50% 50%',
                      transform: card.imageScale && card.imageScale > 1 ? `scale(${card.imageScale})` : undefined,
                    }}
                    className={`w-full h-full object-cover grayscale ${
                      isMaxRarity && status === 'missing'
                        ? 'brightness-[0.22] contrast-[0.6] blur-[2.5px] opacity-[0.22]'
                        : 'brightness-[0.42] contrast-[0.8] blur-[1.4px] opacity-[0.34]'
                    }`}
                  />
                ) : card.imageUrl ? (
                  <div
                    className="w-full h-full opacity-25"
                    style={{
                      background:
                        'radial-gradient(circle at 50% 38%, rgba(255,255,255,0.22) 0%, rgba(161,161,170,0.08) 45%, rgba(24,24,27,0.2) 100%)',
                    }}
                  />
                ) : (
                  <div
                    className={`w-full h-full grayscale ${
                      isMaxRarity && status === 'missing'
                        ? 'opacity-[0.22] blur-[1.8px] contrast-50'
                        : 'opacity-[0.30] blur-[0.8px] contrast-75'
                    }`}
                  >
                    <CardArt card={card} finishId={card.defaultFinishId} />
                  </div>
                )}
              </div>

              {/* Grey Wash & Silhouette Card Footer Band */}
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none bg-gradient-to-b from-[#D4D4DC]/45 via-transparent to-[#B4B4BE]/55"
              />
              {!card.visualOnly && (
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-11 bg-[#9E9EA8]/40 border-t border-[#71717A]/20 pointer-events-none"
                />
              )}
              <div
                aria-hidden="true"
                className="absolute inset-2 border border-[#71717A]/25 pointer-events-none"
              />

              {/* Centered Minimal Prompt / Max-Rarity Mask */}
              <div className="relative z-10 px-3 text-center space-y-1.5">
                {status === 'ready' ? (
                  <span className="chamfer-btn inline-block px-3 py-1 bg-[#111316] text-[#FFE600] text-[11px] font-medium tracking-tight group-hover:bg-[#FFE600] group-hover:text-[#111316] transition-colors">
                    Colocar carta
                  </span>
                ) : (
                  <span className="chamfer-sm inline-block px-2 py-0.5 bg-[#E4E7EC]/90 dark:bg-[#262D3B]/90 font-mono-num text-[11px] text-[#525866] dark:text-[#CBD2D9] tracking-widest">
                    {isMaxRarity ? '???' : card.setNumber}
                  </span>
                )}
              </div>

              {/* Crisp Chamfered Exclamation Marker (!) When Owned & Unplaced */}
              {status === 'ready' && (
                <div
                  data-testid={`book-exclamation-${card.id}`}
                  aria-label="Carta disponible para colocar"
                  className="chamfer-sm absolute top-2 right-2 z-20 w-7 h-7 bg-[#FFE600] border border-[#111316] text-[#111316] font-display font-bold text-sm flex items-center justify-center"
                >
                  !
                </div>
              )}
            </button>
          )}

          {/* Front Clear Vinyl Plastic Film Overlay (Covers pocket cavity below top open slit) */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-[-4px] top-[8px] bottom-[-4px] border-x border-b overflow-hidden transition-opacity duration-200 ${
              isPulledOut ? 'z-20 opacity-55' : 'z-20 opacity-100'
            }`}
            style={{
              borderColor:
                status === 'placed' && isPlacedOptimal
                  ? 'rgba(245, 196, 67, 0.72)'
                  : 'rgba(255, 255, 255, 0.68)',
              borderTop:
                status === 'placed' && isPlacedOptimal
                  ? '2px solid rgba(255, 230, 88, 0.98)'
                  : '2px solid rgba(255, 255, 255, 0.92)',
              boxShadow:
                status === 'placed' && isPlacedOptimal
                  ? '0 -1px 6px rgba(250, 204, 21, 0.42), inset 0 3px 8px rgba(255, 228, 102, 0.34), inset 0 -10px 18px rgba(180, 83, 9, 0.06)'
                  : '0 -1px 0 rgba(11, 11, 12, 0.16), inset 0 1px 5px rgba(255, 255, 255, 0.42), inset 0 -10px 18px rgba(11, 11, 12, 0.05)',
              background:
                status === 'placed' && isPlacedOptimal
                  ? 'linear-gradient(180deg, rgba(255, 226, 98, 0.32) 0px, rgba(255, 226, 98, 0.12) 14px, transparent 32px), linear-gradient(128deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.05) 34%, transparent 56%, rgba(255,255,255,0.16) 86%, rgba(255,255,255,0.30) 100%)'
                  : 'linear-gradient(128deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.05) 34%, transparent 56%, rgba(255,255,255,0.16) 86%, rgba(255,255,255,0.30) 100%)',
            }}
          >
            {status === 'placed' && isPlacedOptimal && (
              <div
                aria-hidden="true"
                className="animate-gold-pocket-shimmer absolute inset-x-0 top-0 h-[12px] w-1/2 bg-gradient-to-r from-transparent via-[#FFFDE4]/75 to-transparent"
              />
            )}
          </div>
        </div>

        {/* Multi-Copy Finish Selector Popover (When user owns >1 finish of this card) */}
        {isMenuOpen && (
          <div
            data-testid={`book-copy-picker-${card.id}`}
            className="chamfer-sm absolute left-0 right-0 top-full mt-2 z-50 border border-[#111316] dark:border-[#FFE600] bg-white dark:bg-[#161A22] p-3 space-y-2 shadow-[0_18px_36px_-8px_rgba(11,11,12,0.34)]"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#DCE1E7] dark:border-[#2E3644] pb-1.5">
              <span className="text-[11px] font-semibold text-[#111316] dark:text-[#F8FAFC]">
                Elegir copia ({availableCopies.length})
              </span>
              <button
                type="button"
                onClick={() => setPickingFinish(false)}
                className="text-[10px] text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] dark:hover:text-white cursor-pointer"
              >
                Cerrar
              </button>
            </div>
            <div className="space-y-1 max-h-36 overflow-y-auto">
              {availableCopies.map((copy) => {
                const isOptimalChoice = isOptimalFinishForCard(copy.finishId, card);
                return (
                  <button
                    key={copy.instanceId}
                    type="button"
                    onClick={() => triggerAsmrPlacement(copy.instanceId)}
                    className={`chamfer-sm w-full text-left px-2 py-1.5 text-[11px] border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      isOptimalChoice
                        ? 'border-[#111316] dark:border-[#FFE600] bg-[#FFE600]/25 hover:bg-[#FFE600]/45'
                        : 'border-[#CBD2D9] dark:border-[#2E3644] hover:border-[#111316] dark:hover:border-[#FFE600] hover:bg-[#FFE600]/20'
                    }`}
                  >
                    <span className="font-medium text-[#111316] dark:text-[#F8FAFC] truncate">
                      {FINISH_MAP[copy.finishId].name}
                      {isOptimalChoice ? ' · ★ Óptima' : ''}
                    </span>
                    <span className="font-mono-num text-[10px] text-[#525866] dark:text-[#9AA3AF] shrink-0">
                      #{String(copy.serial).padStart(4, '0')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Caption Plate Beneath Pocket */}
      <div className="w-[196px] pt-2.5 px-1 text-center space-y-0.5">
        <div className="flex items-center justify-center gap-1.5 text-[10.5px] font-mono-num text-[#71717A] dark:text-[#9AA3AF] whitespace-nowrap">
          <span className="shrink-0">{isMaskedSecret ? '???' : card.setNumber}</span>
          <span aria-hidden="true" className="shrink-0">·</span>
          <span className="truncate">
            {status === 'placed' && placedFinish
              ? `${placedFinish.name}${isPlacedOptimal ? ' · ★ Óptima' : ''}`
              : isMaskedSecret
              ? 'Secreto'
              : isMaxRarity && status === 'missing'
              ? 'Rareza máxima'
              : signatureFinish.tier}
          </span>
        </div>

        <h4 className="font-display text-sm font-semibold text-[#0B0B0C] dark:text-[#F8FAFC] truncate">
          {displayLabel}
        </h4>

        {status === 'ready' && (
          <p className="text-[11px] font-medium text-[#B91C1C] dark:text-[#F87171]">
            ! Lista en tu colección ({availableCopies.length})
          </p>
        )}

        {status === 'placed' && placedInstance && (
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 pt-0.5 text-[11px]">
            <span className="font-mono-num text-[#71717A] dark:text-[#9AA3AF] whitespace-nowrap">
              #{String(placedInstance.serial).padStart(4, '0')}
            </span>
            <span aria-hidden="true" className="text-[#D4D4D8] dark:text-[#3E4756]">·</span>
            <button
              type="button"
              onClick={() => onInspectCard(placedInstance)}
              className="text-[#0B0B0C] dark:text-[#F1F5F9] underline underline-offset-4 hover:text-[#52525B] dark:hover:text-[#FFE600] whitespace-nowrap cursor-pointer"
            >
              360°
            </button>
            <span aria-hidden="true" className="text-[#D4D4D8] dark:text-[#3E4756]">·</span>
            <button
              type="button"
              onClick={() => {
                setIsHovered(false);
                soundEngine.playSleevePull(true);
                onRemoveCard(card.id);
              }}
              aria-label={`Retirar ${card.title} de su bolsillo`}
              className="text-[#71717A] dark:text-[#9AA3AF] hover:text-[#0B0B0C] dark:hover:text-white whitespace-nowrap cursor-pointer"
            >
              Retirar
            </button>
            {canSelectOptimal && optimalCopy && (
              <button
                type="button"
                data-testid={`book-select-optimal-${card.id}`}
                onClick={() => triggerAsmrPlacement(optimalCopy.instanceId)}
                aria-label={`Seleccionar rareza óptima (${signatureFinish.name}) para ${card.title}`}
                className="chamfer-sm px-2 py-0.5 bg-[#FFE600] hover:bg-[#FACC15] text-[#111316] font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                Seleccionar óptima
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
