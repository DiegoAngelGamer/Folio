import { memo, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Compass,
  Crown,
  Flame,
  Flower2,
  Gem,
  Heart,
  Music,
  Shield,
  Sparkles,
  Star,
  Trophy,
  Zap,
} from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import type {
  OwnedCardInstance,
  ShowcaseBoardConfig,
  ShowcaseCardItem,
  ShowcaseCaseStyle,
  ShowcaseFastenerStyle,
  ShowcaseStickerItem,
} from '../types/cards';
import {
  SHOWCASE_LIGHT_COLOR_MAP,
  SHOWCASE_NOTE_COLORS,
  SHOWCASE_PEDESTAL_MAP,
  SHOWCASE_STICKER_MAP,
  SHOWCASE_THEME_MAP,
} from '../utils/showcaseLogic';
import { CollectibleCard } from './CollectibleCard';
import { RegistrationMarks } from './TacticalUI';

export function renderStickerIcon(stickerId: string, className = 'w-5 h-5') {
  switch (stickerId) {
    case 'star':
      return <Star className={className} fill="currentColor" aria-hidden="true" />;
    case 'crown':
      return <Crown className={className} fill="currentColor" aria-hidden="true" />;
    case 'heart':
      return <Heart className={className} fill="currentColor" aria-hidden="true" />;
    case 'sparkle':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'zap':
      return <Zap className={className} fill="currentColor" aria-hidden="true" />;
    case 'flame':
      return <Flame className={className} fill="currentColor" aria-hidden="true" />;
    case 'gem':
      return <Gem className={className} aria-hidden="true" />;
    case 'trophy':
      return <Trophy className={className} aria-hidden="true" />;
    case 'music':
      return <Music className={className} aria-hidden="true" />;
    case 'camera':
      return <Camera className={className} aria-hidden="true" />;
    case 'flower':
      return <Flower2 className={className} aria-hidden="true" />;
    case 'shield':
      return <Shield className={className} aria-hidden="true" />;
    case 'compass':
      return <Compass className={className} aria-hidden="true" />;
    default:
      return <Star className={className} fill="currentColor" aria-hidden="true" />;
  }
}

export function ShowcaseStickerVisual({
  stickerId,
  text,
  color = 'butter',
  compact = false,
}: {
  stickerId: string;
  text?: string;
  color?: ShowcaseStickerItem['color'];
  compact?: boolean;
}) {
  if (stickerId === 'note') {
    const palette = SHOWCASE_NOTE_COLORS[color ?? 'butter'];
    return (
      <div
        className={`relative select-none shadow-[0_6px_14px_rgba(0,0,0,0.28)] border ${
          compact ? 'w-20 min-h-[58px] p-1.5 text-[9px]' : 'w-28 sm:w-32 min-h-[78px] p-2.5 text-[11px]'
        } leading-snug font-medium rounded-[2px]`}
        style={{
          backgroundColor: palette.bg,
          color: palette.text,
          borderColor: palette.border,
        }}
      >
        <div
          aria-hidden="true"
          className="absolute -top-2 left-1/2 -translate-x-1/2 w-10 h-3 rounded-[1px] opacity-85"
          style={{
            backgroundColor: palette.tape,
            boxShadow: '0 1px 2px rgba(0,0,0,0.12)',
          }}
        />
        <p className="break-words whitespace-pre-wrap pt-0.5 text-center">
          {(text ?? '').trim() || 'Nota'}
        </p>
      </div>
    );
  }

  const def = SHOWCASE_STICKER_MAP[stickerId];
  if (!def) return null;

  if (def.category === 'cinta') {
    return (
      <div
        aria-label={def.label}
        className={`${compact ? 'w-16 h-4' : 'w-24 sm:w-28 h-5'} opacity-90 shadow-md`}
        style={{
          background: def.bg,
          clipPath: 'polygon(3% 0%, 97% 2%, 100% 25%, 97% 50%, 100% 75%, 96% 100%, 4% 98%, 0% 75%, 3% 50%, 0% 25%)',
        }}
      />
    );
  }

  if (def.badgeText) {
    return (
      <div
        className={`inline-flex items-center justify-center font-display font-black tracking-widest uppercase select-none rounded-md shadow-[0_5px_12px_rgba(0,0,0,0.32)] ${
          compact ? 'px-2 py-0.5 text-[9px] border-2' : 'px-3 py-1 text-[11px] sm:text-xs border-[3px]'
        }`}
        style={{
          background: def.bg,
          color: def.fg,
          borderColor: def.border,
        }}
      >
        {def.badgeText}
      </div>
    );
  }

  return (
    <div
      title={def.label}
      className={`inline-flex items-center justify-center rounded-full select-none shadow-[0_6px_14px_rgba(0,0,0,0.32)] ${
        compact ? 'w-8 h-8 border-2' : 'w-11 h-11 sm:w-12 sm:h-12 border-[3px]'
      }`}
      style={{
        background: def.bg,
        color: def.fg,
        borderColor: def.border,
      }}
    >
      {renderStickerIcon(def.id, compact ? 'w-4 h-4' : 'w-5 h-5 sm:w-6 sm:h-6')}
    </div>
  );
}

function CardFastenerOverlay({ fastener }: { fastener: ShowcaseFastenerStyle }) {
  if (fastener === 'none') return null;

  if (fastener.startsWith('pin-')) {
    const colorMap: Record<string, { main: string; rim: string; glow: string }> = {
      'pin-red': { main: '#EF4444', rim: '#991B1B', glow: '#FCA5A5' },
      'pin-gold': { main: '#EAB308', rim: '#854D0E', glow: '#FEF08A' },
      'pin-yellow': { main: '#FFE600', rim: '#A16207', glow: '#FEF9C3' },
      'pin-silver': { main: '#E2E8F0', rim: '#64748B', glow: '#FFFFFF' },
    };
    const pal = colorMap[fastener] ?? colorMap['pin-red'];
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 z-30"
      >
        <div
          className="w-4 h-4 rounded-full shadow-[0_3px_5px_rgba(0,0,0,0.45)] border"
          style={{
            background: `radial-gradient(circle at 35% 30%, ${pal.glow}, ${pal.main} 55%, ${pal.rim})`,
            borderColor: pal.rim,
          }}
        />
      </div>
    );
  }

  if (fastener.startsWith('washi-')) {
    const styleMap: Record<string, string> = {
      'washi-yellow': 'repeating-linear-gradient(45deg, rgba(253,224,71,0.86), rgba(253,224,71,0.86) 5px, rgba(250,204,21,0.86) 5px, rgba(250,204,21,0.86) 10px)',
      'washi-pink': 'repeating-linear-gradient(-45deg, rgba(251,207,232,0.86), rgba(251,207,232,0.86) 5px, rgba(244,114,182,0.78) 5px, rgba(244,114,182,0.78) 10px)',
      'washi-mint': 'repeating-linear-gradient(90deg, rgba(167,243,208,0.86), rgba(167,243,208,0.86) 6px, rgba(110,231,183,0.82) 6px, rgba(110,231,183,0.82) 12px)',
      'washi-grid': 'linear-gradient(rgba(59,130,246,0.35) 1px, transparent 1px), linear-gradient(90deg, rgba(59,130,246,0.35) 1px, transparent 1px), rgba(219,234,254,0.88)',
    };
    const isGrid = fastener === 'washi-grid';
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 w-14 h-4 z-30 -rotate-2 shadow-sm"
        style={{
          background: styleMap[fastener] ?? styleMap['washi-yellow'],
          backgroundSize: isGrid ? '6px 6px' : undefined,
          clipPath: 'polygon(4% 0%, 96% 2%, 100% 28%, 96% 52%, 100% 78%, 95% 100%, 5% 98%, 0% 74%, 4% 48%, 0% 24%)',
        }}
      />
    );
  }

  if (fastener === 'clip-brass') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center"
      >
        <div className="w-4 h-2.5 border-2 border-[#FDE68A] rounded-t-full -mb-0.5" />
        <div className="w-8 h-3 bg-gradient-to-b from-[#F59E0B] to-[#92400E] border border-[#FEF3C7]/70 rounded-[2px] shadow-md" />
      </div>
    );
  }

  if (fastener === 'corners-black') {
    return (
      <>
        <div aria-hidden="true" className="pointer-events-none absolute top-0 left-0 z-30 w-4 h-4 bg-[#111316]" style={{ clipPath: 'polygon(0 0, 100% 0, 0 100%)' }} />
        <div aria-hidden="true" className="pointer-events-none absolute top-0 right-0 z-30 w-4 h-4 bg-[#111316]" style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%)' }} />
        <div aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 z-30 w-4 h-4 bg-[#111316]" style={{ clipPath: 'polygon(0 0, 0 100%, 100% 100%)' }} />
        <div aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 z-30 w-4 h-4 bg-[#111316]" style={{ clipPath: 'polygon(100% 0, 0 100%, 100% 100%)' }} />
      </>
    );
  }

  return null;
}

function getCaseFrameClass(caseStyle: ShowcaseCaseStyle): string {
  switch (caseStyle) {
    case 'onetouch':
      return 'p-1.5 sm:p-2 bg-white/12 border-2 border-white/35 shadow-[0_14px_28px_rgba(0,0,0,0.42)] rounded-[3px]';
    case 'toploader':
      return 'p-1.5 bg-sky-200/12 border border-sky-200/50 shadow-[0_10px_22px_rgba(0,0,0,0.34)] rounded-[2px]';
    case 'gold-frame':
      return 'p-2 sm:p-2.5 bg-gradient-to-br from-[#FDE68A]/30 via-[#B45309]/25 to-[#78350F]/35 border-[3px] border-[#D4A442] ring-1 ring-[#FEF3C7]/60 shadow-[0_16px_30px_rgba(0,0,0,0.5)]';
    case 'acrylic-float':
      return 'p-2.5 bg-white/10 backdrop-blur-[2px] border border-white/45 shadow-[0_20px_36px_rgba(0,0,0,0.45)]';
    case 'bare':
    default:
      return 'p-0 shadow-[0_12px_24px_rgba(0,0,0,0.38)]';
  }
}

export type ShowcaseSelection =
  | { kind: 'card'; id: string }
  | { kind: 'sticker'; id: string }
  | null;

interface ShowcaseDisplayProps {
  config: ShowcaseBoardConfig;
  cards: OwnedCardInstance[];
  readOnly?: boolean;
  compact?: boolean;
  selected?: ShowcaseSelection;
  onSelect?: (sel: ShowcaseSelection) => void;
  onMoveCard?: (instanceId: string, x: number, y: number) => void;
  onMoveSticker?: (stickerId: string, x: number, y: number) => void;
  onTransformSticker?: (stickerId: string, patch: Partial<ShowcaseStickerItem>) => void;
  onInspectCard?: (card: OwnedCardInstance) => void;
  onExternalDropCard?: (instanceId: string, x: number, y: number) => void;
}

export const ShowcaseDisplay = memo(function ShowcaseDisplay({
  config,
  cards,
  readOnly = false,
  compact = false,
  selected = null,
  onSelect,
  onMoveCard,
  onMoveSticker,
  onTransformSticker,
  onInspectCard,
  onExternalDropCard,
}: ShowcaseDisplayProps) {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    kind: 'card' | 'sticker';
    mode: 'move' | 'rotate' | 'resize';
    id: string;
    pointerId: number;
    moved: boolean;
    startClientX: number;
    startClientY: number;
    centerClientX: number;
    centerClientY: number;
    baseAngle: number;
    baseRotate: number;
    baseDist: number;
    baseScale: number;
  } | null>(null);
  const [activeHud, setActiveHud] = useState<{ id: string; label: string } | null>(null);

  const theme = SHOWCASE_THEME_MAP[config.theme];
  const lightColor = SHOWCASE_LIGHT_COLOR_MAP[config.lighting.color];
  const pedestal = SHOWCASE_PEDESTAL_MAP[config.pedestal];

  const cardById = useMemo(() => {
    const map = new Map<string, OwnedCardInstance>();
    cards.forEach((c) => map.set(c.instanceId, c));
    return map;
  }, [cards]);

  const resolvedItems = useMemo(() => {
    return config.items
      .map((item) => {
        const instance = cardById.get(item.instanceId);
        if (!instance || !CARD_MAP[instance.cardId]) return null;
        return { item, instance, def: CARD_MAP[instance.cardId] };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  }, [config.items, cardById]);

  const sortedCorkItems = useMemo(
    () => [...resolvedItems].sort((a, b) => a.item.zIndex - b.item.zIndex),
    [resolvedItems]
  );

  const sortedStickers = useMemo(
    () => [...config.stickers].sort((a, b) => a.zIndex - b.zIndex),
    [config.stickers]
  );

  const toBoardPercent = (clientX: number, clientY: number) => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 50, y: 50 };
    const x = ((clientX - rect.left) / rect.width) * 100;
    const y = ((clientY - rect.top) / rect.height) * 100;
    return { x, y };
  };

  const handlePointerDownItem = (
    e: React.PointerEvent,
    kind: 'card' | 'sticker',
    id: string
  ) => {
    if (readOnly) return;
    if (kind === 'card' && config.mode !== 'corkboard') {
      onSelect?.({ kind, id });
      return;
    }
    e.stopPropagation();
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      kind,
      mode: 'move',
      id,
      pointerId: e.pointerId,
      moved: false,
      startClientX: e.clientX,
      startClientY: e.clientY,
      centerClientX: 0,
      centerClientY: 0,
      baseAngle: 0,
      baseRotate: 0,
      baseDist: 1,
      baseScale: 1,
    };
    onSelect?.({ kind, id });
  };

  const getStickerCenterClient = (stk: ShowcaseStickerItem) => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return { cx: 0, cy: 0 };
    return {
      cx: rect.left + (stk.x / 100) * rect.width,
      cy: rect.top + (stk.y / 100) * rect.height,
    };
  };

  const beginStickerTransform = (
    e: React.PointerEvent,
    stk: ShowcaseStickerItem,
    mode: 'rotate' | 'resize'
  ) => {
    if (readOnly) return;
    e.stopPropagation();
    e.preventDefault();
    const { cx, cy } = getStickerCenterClient(stk);
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const startAngle = (Math.atan2(dy, dx) * 180) / Math.PI;
    const startDist = Math.max(12, Math.hypot(dx, dy));

    const captureTarget = e.currentTarget as HTMLElement;
    captureTarget.setPointerCapture?.(e.pointerId);

    dragRef.current = {
      kind: 'sticker',
      mode,
      id: stk.id,
      pointerId: e.pointerId,
      moved: true,
      startClientX: e.clientX,
      startClientY: e.clientY,
      centerClientX: cx,
      centerClientY: cy,
      baseAngle: startAngle,
      baseRotate: stk.rotate,
      baseDist: startDist,
      baseScale: stk.scale,
    };
    onSelect?.({ kind: 'sticker', id: stk.id });
    setActiveHud({
      id: stk.id,
      label: mode === 'rotate' ? `${Math.round(stk.rotate)}°` : `${Math.round(stk.scale * 100)}%`,
    });
  };

  const handlePointerMoveItem = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || readOnly) return;

    if (drag.kind === 'sticker' && drag.mode === 'rotate') {
      const angle = (Math.atan2(e.clientY - drag.centerClientY, e.clientX - drag.centerClientX) * 180) / Math.PI;
      let nextRot = drag.baseRotate + (angle - drag.baseAngle);
      while (nextRot > 180) nextRot -= 360;
      while (nextRot < -180) nextRot += 360;
      nextRot = Math.round(nextRot);
      onTransformSticker?.(drag.id, { rotate: nextRot });
      setActiveHud({ id: drag.id, label: `${nextRot}°` });
      return;
    }

    if (drag.kind === 'sticker' && drag.mode === 'resize') {
      const dist = Math.max(10, Math.hypot(e.clientX - drag.centerClientX, e.clientY - drag.centerClientY));
      const nextScale = Math.max(0.4, Math.min(2.4, Math.round((drag.baseScale * (dist / drag.baseDist)) * 100) / 100));
      onTransformSticker?.(drag.id, { scale: nextScale });
      setActiveHud({ id: drag.id, label: `${Math.round(nextScale * 100)}%` });
      return;
    }

    const dx = Math.abs(e.clientX - drag.startClientX);
    const dy = Math.abs(e.clientY - drag.startClientY);
    if (dx > 3 || dy > 3) drag.moved = true;
    const { x, y } = toBoardPercent(e.clientX, e.clientY);
    if (drag.kind === 'card') {
      onMoveCard?.(drag.id, x, y);
    } else {
      onMoveSticker?.(drag.id, x, y);
    }
  };

  const handlePointerUpItem = (e: React.PointerEvent, instance?: OwnedCardInstance) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const wasClick = !drag.moved;
    dragRef.current = null;
    setActiveHud(null);
    if (wasClick && instance && readOnly) {
      onInspectCard?.(instance);
    }
  };

  const handleBoardDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (readOnly || !onExternalDropCard) return;
    e.preventDefault();
    const instanceId = e.dataTransfer.getData('text/folio-card');
    if (!instanceId) return;
    const { x, y } = toBoardPercent(e.clientX, e.clientY);
    onExternalDropCard(instanceId, x, y);
  };

  const alpha = config.lighting.lightsOff
    ? config.lighting.color === 'uv'
      ? 0.28
      : 0.08
    : (config.lighting.intensity / 100) * 0.42;

  const spotlightGradient = `radial-gradient(ellipse 68% 60% at ${config.lighting.x}% ${config.lighting.y}%, rgba(${lightColor.rgba}, ${alpha.toFixed(
    3
  )}) 0%, transparent 72%)`;

  const showLightOverlay = !config.lighting.lightsOff || config.lighting.color === 'uv';

  const cardSizeClass = compact
    ? config.mode === 'corkboard'
      ? 'w-[74px] sm:w-[96px]'
      : 'w-full max-w-[122px]'
    : config.mode === 'corkboard'
    ? 'w-[100px] sm:w-[134px] md:w-[148px]'
    : 'w-full max-w-[180px]';

  return (
    <div
      ref={boardRef}
      data-testid="showcase-shelf"
      data-tutorial-target="showcase-canvas"
      onClick={() => {
        if (!readOnly) onSelect?.(null);
      }}
      onDragOver={(e) => {
        if (!readOnly && onExternalDropCard) e.preventDefault();
      }}
      onDrop={handleBoardDrop}
      className={`relative overflow-hidden chamfer-lg select-none transition-colors duration-300 ${theme.frameClass} ${
        config.mode === 'corkboard'
          ? compact
            ? 'min-h-[300px] sm:min-h-[360px]'
            : 'min-h-[440px] sm:min-h-[540px]'
          : compact
          ? 'p-4 sm:p-6'
          : 'p-6 sm:p-10'
      }`}
      style={{
        backgroundColor: config.lighting.lightsOff ? '#07090D' : theme.surfaceBg,
        backgroundImage: config.lighting.lightsOff ? undefined : theme.surfaceTexture,
        backgroundSize: config.lighting.lightsOff ? undefined : theme.surfaceSize,
      }}
    >
      {/* Dynamic directional spotlight overlay */}
      {showLightOverlay && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-300"
          style={{ backgroundImage: spotlightGradient }}
        />
      )}

      {/* Subtle registration marks on Endfield / Blueprint themes */}
      {(config.theme === 'endfield-slate' || config.theme === 'blueprint-draft') && (
        <RegistrationMarks tone="light" />
      )}

      {/* Snap-to-grid hint overlay when editing in corkboard mode */}
      {!readOnly && config.mode === 'corkboard' && config.snapToGrid && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.4) 1px, transparent 1px)',
            backgroundSize: '5% 5%',
          }}
        />
      )}

      {/* Engraved Museum / Board Plaque */}
      {config.showPlaque && (config.plaqueTitle.trim() || config.plaqueSubtitle.trim()) && (
        <div
          className={`relative z-20 flex justify-center ${
            config.mode === 'corkboard' ? 'pt-3 sm:pt-4 px-4 pointer-events-none' : 'mb-6'
          }`}
        >
          <div
            className={`inline-flex flex-col items-center px-4 sm:px-6 py-1.5 sm:py-2 border shadow-md chamfer-sm backdrop-blur-sm ${theme.plaqueBg} ${theme.plaqueBorder} ${theme.plaqueText}`}
          >
            {config.plaqueTitle.trim() && (
              <span className="font-display text-xs sm:text-sm font-bold tracking-wider uppercase text-center">
                {config.plaqueTitle}
              </span>
            )}
            {config.plaqueSubtitle.trim() && (
              <span className="text-[10px] sm:text-[11px] opacity-80 text-center">
                {config.plaqueSubtitle}
              </span>
            )}
          </div>
        </div>
      )}

      {/* MODE 1: GALLERY 3D SHELF */}
      {config.mode === 'gallery' && (
        <div className="relative z-10">
          {resolvedItems.length === 0 ? (
            <div
              className={`py-14 text-center text-xs sm:text-sm border border-dashed chamfer-sm ${
                theme.isDark || config.lighting.lightsOff
                  ? 'text-white/65 border-white/20'
                  : 'text-[#4B3621]/75 border-[#4B3621]/25'
              }`}
            >
              {readOnly
                ? 'Esta vitrina aún está vacía.'
                : 'Abre la Cajita de Manualidades para colocar tus cartas y pegatinas aquí.'}
            </div>
          ) : (
            <div
              className={`grid gap-x-5 gap-y-8 sm:gap-y-10 place-items-center ${
                compact
                  ? resolvedItems.length <= 2
                    ? 'grid-cols-2'
                    : resolvedItems.length <= 3
                    ? 'grid-cols-3'
                    : 'grid-cols-2 sm:grid-cols-4'
                  : resolvedItems.length === 1
                  ? 'grid-cols-1'
                  : resolvedItems.length === 2
                  ? 'grid-cols-1 sm:grid-cols-2'
                  : resolvedItems.length <= 4
                  ? 'grid-cols-2 lg:grid-cols-4'
                  : 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
              }`}
            >
              {resolvedItems.map(({ item, instance, def }) => {
                const isSelected = !readOnly && selected?.kind === 'card' && selected.id === item.instanceId;
                const combinedTiltX = Math.max(-28, Math.min(28, config.globalTiltX + item.tiltX));
                const combinedTiltY = Math.max(
                  -28,
                  Math.min(
                    28,
                    config.globalTiltY + item.tiltY + (config.lighting.x - 50) * 0.14
                  )
                );

                return (
                  <div
                    key={item.instanceId}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (readOnly) {
                        onInspectCard?.(instance);
                      } else {
                        onSelect?.({ kind: 'card', id: item.instanceId });
                      }
                    }}
                    className={`group relative flex flex-col items-center cursor-pointer transition-transform duration-200 ${
                      isSelected ? 'scale-[1.03]' : ''
                    } ${cardSizeClass}`}
                    style={{
                      transform: `scale(${item.scale}) rotate(${item.rotate}deg)`,
                    }}
                  >
                    {/* Protective Case Shell */}
                    <div
                      className={`relative w-full transition-all duration-200 ${getCaseFrameClass(
                        item.caseStyle
                      )} ${
                        isSelected
                          ? 'ring-2 ring-[#FFE600] ring-offset-2 ring-offset-transparent'
                          : readOnly
                          ? 'group-hover:-translate-y-1'
                          : ''
                      }`}
                    >
                      <CardFastenerOverlay fastener={item.fastener} />

                      {/* Hardware Rivet for One-Touch */}
                      {item.caseStyle === 'onetouch' && (
                        <div
                          aria-hidden="true"
                          className="mx-auto mb-1 w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-gradient-to-br from-[#FDE68A] to-[#B45309] border border-white/60 shadow-sm"
                        />
                      )}
                      {item.caseStyle === 'toploader' && (
                        <div
                          aria-hidden="true"
                          className="mx-auto mb-1 w-12 h-0.5 bg-sky-100/50 rounded-full"
                        />
                      )}
                      {item.caseStyle === 'acrylic-float' && (
                        <>
                          <span aria-hidden="true" className="absolute top-1 left-1 w-1.5 h-1.5 rounded-full bg-white/75 shadow" />
                          <span aria-hidden="true" className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-white/75 shadow" />
                          <span aria-hidden="true" className="absolute bottom-1 left-1 w-1.5 h-1.5 rounded-full bg-white/75 shadow" />
                          <span aria-hidden="true" className="absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full bg-white/75 shadow" />
                        </>
                      )}

                      <CollectibleCard
                        card={def}
                        finishId={instance.finishId}
                        serial={instance.serial}
                        pulledAt={instance.pulledAt}
                        size={compact ? 'sm' : 'md'}
                        fluidSize
                        interactiveTilt={false}
                        lightsOffActive={config.lighting.lightsOff}
                        externalTilt={{ x: combinedTiltX, y: combinedTiltY }}
                      />
                    </div>

                    {/* Individual Stand Pedestal */}
                    <div
                      className={`mt-0.5 w-[88%] h-2.5 sm:h-3 border shadow-md rounded-b-[2px] ${pedestal.barClass}`}
                    />
                    {item.caption?.trim() ? (
                      <span
                        className={`mt-1.5 px-2 py-0.5 text-[10px] font-medium chamfer-sm truncate max-w-full ${
                          theme.isDark || config.lighting.lightsOff
                            ? 'bg-black/55 text-white/90 border border-white/15'
                            : 'bg-white/85 text-[#1E293B] border border-black/10'
                        }`}
                      >
                        {item.caption}
                      </span>
                    ) : compact ? (
                      <span
                        className={`mt-1 text-[10px] font-display font-semibold truncate max-w-full ${
                          theme.isDark || config.lighting.lightsOff
                            ? 'text-white/85'
                            : 'text-[#2C241B]'
                        }`}
                      >
                        {def.title}
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}

          {/* Continuous architectural shelf ledge */}
          {resolvedItems.length > 0 && (
            <div
              aria-hidden="true"
              className={`mt-5 h-3.5 w-full border-t border-b rounded-[2px] shadow-[0_8px_18px_rgba(0,0,0,0.45)] ${pedestal.shelfClass}`}
            />
          )}
        </div>
      )}

      {/* MODE 2: FREEFORM CORKBOARD / BULLET BOARD */}
      {config.mode === 'corkboard' && (
        <>
          {/* Optional investigation / craft yarn string lines */}
          {config.showStrings && sortedCorkItems.length >= 2 && (
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-10 w-full h-full"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              {sortedCorkItems.slice(0, -1).map((curr, idx) => {
                const next = sortedCorkItems[idx + 1];
                const midX = (curr.item.x + next.item.x) / 2;
                const midY = (curr.item.y + next.item.y) / 2 + 4;
                return (
                  <path
                    key={`${curr.item.instanceId}-${next.item.instanceId}`}
                    d={`M ${curr.item.x} ${Math.max(4, curr.item.y - 12)} Q ${midX} ${midY} ${next.item.x} ${Math.max(4, next.item.y - 12)}`}
                    fill="none"
                    stroke={config.theme === 'blueprint-draft' ? '#7DD3FC' : '#DC2626'}
                    strokeWidth="0.45"
                    strokeOpacity="0.82"
                    strokeDasharray="1.4 0.8"
                  />
                );
              })}
            </svg>
          )}

          {resolvedItems.length === 0 && sortedStickers.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none">
              <div
                className={`px-5 py-4 border border-dashed chamfer-sm text-center text-xs sm:text-sm max-w-sm ${
                  theme.isDark || config.lighting.lightsOff
                    ? 'text-white/75 border-white/25 bg-black/25'
                    : 'text-[#3F2612]/85 border-[#3F2612]/30 bg-white/40'
                }`}
              >
                {readOnly
                  ? 'Este tablón aún no tiene cartas ni recuerdos.'
                  : 'Abre la Cajita de Manualidades para arrastrar o añadir cartas, chinchetas, pegatinas y notas.'}
              </div>
            </div>
          )}

          {/* Freeform Pinned Cards */}
          {sortedCorkItems.map(({ item, instance, def }) => {
            const isSelected = !readOnly && selected?.kind === 'card' && selected.id === item.instanceId;
            const combinedTiltX = Math.max(-28, Math.min(28, config.globalTiltX + item.tiltX));
            const combinedTiltY = Math.max(
              -28,
              Math.min(
                28,
                config.globalTiltY + item.tiltY + (config.lighting.x - 50) * 0.12
              )
            );
            return (
              <div
                key={item.instanceId}
                onPointerDown={(e) => handlePointerDownItem(e, 'card', item.instanceId)}
                onPointerMove={handlePointerMoveItem}
                onPointerUp={(e) => handlePointerUpItem(e, instance)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (readOnly) onInspectCard?.(instance);
                }}
                style={{
                  left: `${item.x}%`,
                  top: `${item.y}%`,
                  zIndex: isSelected ? 60 : item.zIndex,
                  transform: `translate(-50%, -50%) rotate(${item.rotate}deg) scale(${item.scale})`,
                  touchAction: readOnly ? 'auto' : 'none',
                }}
                className={`absolute ${cardSizeClass} ${
                  readOnly ? 'cursor-pointer hover:z-50' : 'cursor-grab active:cursor-grabbing'
                }`}
              >
                <div
                  className={`relative w-full transition-shadow ${getCaseFrameClass(item.caseStyle)} ${
                    isSelected
                      ? 'ring-2 ring-[#FFE600] ring-offset-2 ring-offset-transparent shadow-[0_18px_36px_rgba(0,0,0,0.55)]'
                      : ''
                  }`}
                >
                  <CardFastenerOverlay fastener={item.fastener} />
                  {item.caseStyle === 'onetouch' && (
                    <div
                      aria-hidden="true"
                      className="mx-auto mb-1 w-2.5 h-2.5 rounded-full bg-gradient-to-br from-[#FDE68A] to-[#B45309] border border-white/60"
                    />
                  )}
                  <CollectibleCard
                    card={def}
                    finishId={instance.finishId}
                    serial={instance.serial}
                    pulledAt={instance.pulledAt}
                    size={compact ? 'sm' : 'md'}
                    fluidSize
                    interactiveTilt={false}
                    lightsOffActive={config.lighting.lightsOff}
                    externalTilt={{ x: combinedTiltX, y: combinedTiltY }}
                  />
                </div>
                {item.caption?.trim() && (
                  <div className="mt-1 flex justify-center">
                    <span className="px-2 py-0.5 text-[9px] sm:text-[10px] font-semibold bg-[#FFFBEB] text-[#3F2612] border border-[#D4A442]/60 shadow-sm truncate max-w-full">
                      {item.caption}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </>
      )}

      {/* Freeform Stickers & Sticky Notes (rendered in BOTH modes!) */}
      {sortedStickers.map((stk) => {
        const isSelected = !readOnly && selected?.kind === 'sticker' && selected.id === stk.id;
        const showHud = activeHud && activeHud.id === stk.id;
        return (
          <div
            key={stk.id}
            onContextMenu={(e) => {
              if (!readOnly) e.preventDefault();
            }}
            onPointerDown={(e) => {
              if (readOnly) return;
              if (e.button === 2) {
                beginStickerTransform(e, stk, 'rotate');
                return;
              }
              if (e.button !== 0 && e.pointerType === 'mouse') return;
              e.stopPropagation();
              const target = e.currentTarget as HTMLElement;
              target.setPointerCapture?.(e.pointerId);
              dragRef.current = {
                kind: 'sticker',
                mode: 'move',
                id: stk.id,
                pointerId: e.pointerId,
                moved: false,
                startClientX: e.clientX,
                startClientY: e.clientY,
                centerClientX: 0,
                centerClientY: 0,
                baseAngle: 0,
                baseRotate: 0,
                baseDist: 1,
                baseScale: 1,
              };
              onSelect?.({ kind: 'sticker', id: stk.id });
            }}
            onPointerMove={handlePointerMoveItem}
            onPointerUp={(e) => handlePointerUpItem(e)}
            onPointerCancel={(e) => handlePointerUpItem(e)}
            onClick={(e) => e.stopPropagation()}
            title={readOnly ? undefined : 'Arrastra para mover · Clic derecho + arrastrar para girar'}
            style={{
              left: `${stk.x}%`,
              top: `${stk.y}%`,
              zIndex: isSelected ? 70 : stk.zIndex,
              transform: `translate(-50%, -50%) rotate(${stk.rotate}deg) scale(${stk.scale})`,
              touchAction: readOnly ? 'auto' : 'none',
            }}
            className={`absolute ${
              readOnly ? 'pointer-events-none' : 'cursor-grab active:cursor-grabbing'
            }`}
          >
            <ShowcaseStickerVisual
              stickerId={stk.stickerId}
              text={stk.text}
              color={stk.color}
              compact={compact}
            />

            {/* Classic transform bounding box with 4 corner resize handles & top rotate knob */}
            {isSelected && (
              <div className="pointer-events-none absolute -inset-2 border-2 border-dashed border-[#FFE600] rounded-sm shadow-[0_0_0_1px_rgba(17,19,22,0.7)]">
                {/* Top stem + rotate handle */}
                <div
                  aria-hidden="true"
                  className="absolute -top-5 left-1/2 -translate-x-1/2 w-[2px] h-5 bg-[#FFE600]"
                />
                <button
                  type="button"
                  aria-label="Girar pegatina"
                  title="Arrastra para girar (o mantén clic derecho sobre la pegatina)"
                  onPointerDown={(e) => beginStickerTransform(e, stk, 'rotate')}
                  onPointerMove={handlePointerMoveItem}
                  onPointerUp={(e) => handlePointerUpItem(e)}
                  onPointerCancel={(e) => handlePointerUpItem(e)}
                  onClick={(e) => e.stopPropagation()}
                  className="pointer-events-auto absolute -top-7 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-[#FFE600] border-2 border-[#111316] shadow-md cursor-grab active:cursor-grabbing hover:scale-125 transition-transform"
                  style={{ transform: `translateX(-50%) scale(${Math.max(0.55, Math.min(1.4, 1 / stk.scale))})` }}
                />

                {/* 4 Corner Resize Handles */}
                {[
                  { id: 'nw', pos: '-top-1.5 -left-1.5 cursor-nwse-resize' },
                  { id: 'ne', pos: '-top-1.5 -right-1.5 cursor-nesw-resize' },
                  { id: 'sw', pos: '-bottom-1.5 -left-1.5 cursor-nesw-resize' },
                  { id: 'se', pos: '-bottom-1.5 -right-1.5 cursor-nwse-resize' },
                ].map((corner) => (
                  <button
                    key={corner.id}
                    type="button"
                    aria-label="Cambiar tamaño de pegatina"
                    title="Arrastra para agrandar o encoger"
                    onPointerDown={(e) => beginStickerTransform(e, stk, 'resize')}
                    onPointerMove={handlePointerMoveItem}
                    onPointerUp={(e) => handlePointerUpItem(e)}
                    onPointerCancel={(e) => handlePointerUpItem(e)}
                    onClick={(e) => e.stopPropagation()}
                    className={`pointer-events-auto absolute ${corner.pos} w-3.5 h-3.5 bg-white border-2 border-[#111316] rounded-[2px] shadow-md hover:bg-[#FFE600] hover:scale-125 transition-transform`}
                    style={{ transform: `scale(${Math.max(0.55, Math.min(1.4, 1 / stk.scale))})` }}
                  />
                ))}

                {showHud && (
                  <div
                    className="absolute -bottom-7 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-sm bg-[#111316] text-[#FFE600] border border-[#FFE600]/80 font-mono-num text-[10px] font-bold whitespace-nowrap shadow-lg"
                    style={{ transform: `translateX(-50%) rotate(${-stk.rotate}deg) scale(${Math.max(0.55, Math.min(1.4, 1 / stk.scale))})` }}
                  >
                    {activeHud.label}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
});
