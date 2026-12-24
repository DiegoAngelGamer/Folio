import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Coins,
  Compass,
  Eye,
  EyeOff,
  Flame,
  Gift,
  Heart,
  Lock,
  Maximize2,
  Minimize2,
  RefreshCw,
  Send,
  Sparkles,
  Spade,
  Users,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { ALL_COLLECTIBLE_CARDS, CARD_MAP } from '../data/catalog';
import { FOLIO_CURRENT_VERSION } from '../data/changelog';
import { FINISHES, PACKS } from '../data/finishes';
import type {
  CardDefinition,
  FinishId,
  OwnedCardInstance,
  PackSpec,
  ShowcaseBoardConfig,
} from '../types/cards';
import type { BookSlotView } from '../utils/bookLogic';
import { renderPackFrontCanvas, subscribePackTextureRefresh } from '../utils/packWrapperTexture';
import { CollectibleCard } from './CollectibleCard';
import { PlasticSleeveSlot } from './PlasticSleeveSlot';
import { ShowcaseDisplay } from './ShowcaseDisplay';

interface PresentationDeckModalProps {
  open: boolean;
  onClose: () => void;
}

interface SlideMeta {
  id: string;
  code: string;
  shortTitle: string;
  pips: number;
}

const SLIDES: SlideMeta[] = [
  { id: 'cover', code: '01 · PORTADA', shortTitle: 'Portada', pips: 1 },
  { id: 'packs', code: '02 · SOBRES', shortTitle: 'Abrir Sobres', pips: 2 },
  { id: 'finishes', code: '03 · ACABADOS', shortTitle: '21 Acabados', pips: 3 },
  { id: 'album', code: '04 · ÁLBUM', shortTitle: 'Libro y Vitrina', pips: 4 },
  { id: 'forge', code: '05 · FORJA', shortTitle: 'Fusión y Ruta', pips: 5 },
  { id: 'minigames', code: '06 · SUBJUEGOS', shortTitle: 'Arena y DAGlatro', pips: 5 },
  { id: 'social', code: '07 · SOCIAL', shortTitle: 'Amigos e Intercambio', pips: 5 },
];

const PACK_MAP: Record<string, PackSpec> = PACKS.reduce((acc, p) => {
  acc[p.id] = p;
  return acc;
}, {} as Record<string, PackSpec>);

function cardOrFallback(id: string): CardDefinition {
  return CARD_MAP[id] ?? ALL_COLLECTIBLE_CARDS[0];
}

function makeDemoInstance(
  instanceId: string,
  cardId: string,
  finishId: FinishId,
  serial: number
): OwnedCardInstance {
  return {
    instanceId,
    cardId,
    finishId,
    serial,
    pulledAt: '2026-12-24T10:00:00.000Z',
  };
}

/** Explicit Endfield light blueprint background immune to <html class="dark"> */
const LIGHT_BLUEPRINT_STYLE: React.CSSProperties = {
  backgroundColor: '#EBEEF1',
  backgroundImage: [
    'linear-gradient(to right, rgba(17, 19, 22, 0.05) 1px, transparent 1px)',
    'linear-gradient(to bottom, rgba(17, 19, 22, 0.05) 1px, transparent 1px)',
    'linear-gradient(to right, rgba(17, 19, 22, 0.095) 1px, transparent 1px)',
    'linear-gradient(to bottom, rgba(17, 19, 22, 0.095) 1px, transparent 1px)',
  ].join(', '),
  backgroundSize: '44px 44px, 44px 44px, 220px 220px, 220px 220px',
};

const LIGHT_HATCH_STYLE: React.CSSProperties = {
  backgroundImage:
    'repeating-linear-gradient(-45deg, rgba(17, 19, 22, 0.11) 0px, rgba(17, 19, 22, 0.11) 2px, transparent 2px, transparent 8px)',
};

const LIGHT_RULER_STYLE: React.CSSProperties = {
  backgroundImage: [
    'repeating-linear-gradient(to right, rgba(17, 19, 22, 0.34) 0px, rgba(17, 19, 22, 0.34) 1px, transparent 1px, transparent 8px)',
    'repeating-linear-gradient(to right, rgba(17, 19, 22, 0.65) 0px, rgba(17, 19, 22, 0.65) 1px, transparent 1px, transparent 40px)',
  ].join(', '),
  backgroundSize: '100% 45%, 100% 100%',
  backgroundPosition: 'bottom left, bottom left',
  backgroundRepeat: 'no-repeat',
};

const DARK_RULER_STYLE: React.CSSProperties = {
  backgroundImage: [
    'repeating-linear-gradient(to right, rgba(255, 255, 255, 0.25) 0px, rgba(255, 255, 255, 0.25) 1px, transparent 1px, transparent 8px)',
    'repeating-linear-gradient(to right, rgba(255, 230, 0, 0.65) 0px, rgba(255, 230, 0, 0.65) 1px, transparent 1px, transparent 40px)',
  ].join(', '),
  backgroundSize: '100% 45%, 100% 100%',
  backgroundPosition: 'bottom left, bottom left',
  backgroundRepeat: 'no-repeat',
};

/** Locked-palette Endfield chamfered panel (never flips dark under <html class="dark">) */
function DeckPanel({
  children,
  variant = 'light',
  cut = 'md',
  showMarks = false,
  className = '',
  innerClassName = '',
}: {
  children: React.ReactNode;
  variant?: 'light' | 'slate' | 'dark' | 'hazard';
  cut?: 'sm' | 'md' | 'lg';
  showMarks?: boolean;
  className?: string;
  innerClassName?: string;
}) {
  const cutCls = cut === 'sm' ? 'chamfer-sm' : cut === 'lg' ? 'chamfer-lg' : 'chamfer-md';
  const outerCls =
    variant === 'dark'
      ? 'bg-[#363D49]'
      : variant === 'hazard'
      ? 'bg-[#111316]'
      : variant === 'slate'
      ? 'bg-[#BDC5CE]'
      : 'bg-[#C4CBD3]';
  const innerCls =
    variant === 'dark'
      ? 'bg-[#131722] text-[#F8FAFC]'
      : variant === 'hazard'
      ? 'bg-[#FFE600] text-[#111316]'
      : variant === 'slate'
      ? 'bg-[#F4F6F8] text-[#111316]'
      : 'bg-[#FFFFFF] text-[#111316]';
  const markStroke = variant === 'dark' ? 'border-[#FFE600]/55' : 'border-[#111316]/35';
  const markCross = variant === 'dark' ? 'text-[#FFE600]/65' : 'text-[#111316]/35';

  return (
    <div className={`p-[1px] ${cutCls} ${outerCls} ${className}`}>
      <div className={`relative w-full h-full ${cutCls} ${innerCls} ${innerClassName}`}>
        {showMarks && (
          <div aria-hidden="true" className="pointer-events-none select-none">
            <span className={`absolute top-2 left-2 w-2.5 h-2.5 border-t border-l ${markStroke}`} />
            <span className={`absolute bottom-2 right-2 w-2.5 h-2.5 border-b border-r ${markStroke}`} />
            <span className={`absolute top-1.5 right-3.5 font-mono-num text-[10px] leading-none ${markCross}`}>
              +
            </span>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

function DeckDiamondPips({
  filled,
  total,
  tone = 'dark',
}: {
  filled: number;
  total: number;
  tone?: 'dark' | 'light';
}) {
  return (
    <span className="inline-flex items-center gap-1.5" aria-hidden="true">
      {Array.from({ length: total }).map((_, i) => {
        const isOn = i < filled;
        return (
          <span
            key={i}
            className={`w-2 h-2 rotate-45 inline-block ${
              isOn
                ? tone === 'light'
                  ? 'bg-[#FFE600]'
                  : 'bg-[#111316]'
                : tone === 'light'
                ? 'border border-white/40'
                : 'border border-[#9AA3AF]'
            }`}
          />
        );
      })}
    </span>
  );
}

function DeckOrnamentStrip({
  tone = 'dark',
  pips = 4,
  totalPips = 5,
  className = '',
}: {
  tone?: 'dark' | 'light';
  pips?: number;
  totalPips?: number;
  className?: string;
}) {
  const isLight = tone === 'light';
  return (
    <div aria-hidden="true" className={`flex items-center gap-3 ${className}`}>
      <span
        className={`w-3 h-3 shrink-0 ${
          isLight ? 'bg-[#FFE600]' : 'bg-[#FFE600] border border-[#111316]'
        }`}
      />
      <span className="flex-1 h-2 min-w-[32px]" style={LIGHT_HATCH_STYLE} />
      <span className="w-16 h-2.5 shrink-0" style={isLight ? DARK_RULER_STYLE : LIGHT_RULER_STYLE} />
      <DeckDiamondPips filled={pips} total={totalPips} tone={tone} />
    </div>
  );
}

function PackFoilThumb({ pack }: { pack: PackSpec }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const src = renderPackFrontCanvas(pack);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
    };
    draw();
    const unsub = subscribePackTextureRefresh(draw);
    return () => unsub();
  }, [pack]);

  return (
    <canvas
      ref={canvasRef}
      width={256}
      height={384}
      aria-label={pack.name}
      className="w-full h-full object-cover"
    />
  );
}

/** Scales CollectibleCard cleanly while reserving exact outer pixel bounds */
function ScaledDeckCard({
  cardId,
  finishId,
  serial = 1,
  scale = 1,
  className = '',
  uvLightActive = false,
  thermalActive = false,
  lightsOffActive = false,
}: {
  cardId: string;
  finishId?: FinishId;
  serial?: number;
  scale?: number;
  className?: string;
  uvLightActive?: boolean;
  thermalActive?: boolean;
  lightsOffActive?: boolean;
}) {
  const card = cardOrFallback(cardId);
  const baseW = 196;
  const baseH = Math.round((baseW * 88) / 63);
  const outerW = Math.round(baseW * scale);
  const outerH = Math.round(baseH * scale);

  return (
    <div
      className={`relative shrink-0 ${className}`}
      style={{ width: outerW, height: outerH }}
    >
      <div
        style={{
          width: baseW,
          height: baseH,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
      >
        <CollectibleCard
          card={card}
          finishId={finishId ?? card.defaultFinishId}
          serial={serial}
          size="md"
          enableWebGL={false}
          interactiveTilt={false}
          highResArtwork
          eager
          resolutionScale={1}
          uvLightActive={uvLightActive}
          thermalActive={thermalActive}
          lightsOffActive={lightsOffActive}
        />
      </div>
    </div>
  );
}

function GameScreenFrame({
  title,
  tag,
  accent = 'yellow',
  children,
  className = '',
}: {
  title: string;
  tag: string;
  accent?: 'yellow' | 'crimson' | 'cyan' | 'emerald';
  children: React.ReactNode;
  className?: string;
}) {
  const barAccent =
    accent === 'crimson'
      ? 'bg-[#DC2626]'
      : accent === 'cyan'
      ? 'bg-[#38BDF8]'
      : accent === 'emerald'
      ? 'bg-[#10B981]'
      : 'bg-[#FFE600]';

  return (
    <div
      className={`relative bg-[#11151E] border border-[#2C3444] shadow-[0_24px_60px_rgba(0,0,0,0.38)] overflow-hidden chamfer-md flex flex-col ${className}`}
    >
      <div className="px-6 py-3.5 bg-[#0B0E14] border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <span className={`w-3 h-3 ${barAccent}`} aria-hidden="true" />
          <span className="font-mono-num text-[14px] font-semibold tracking-[0.16em] uppercase text-[#CBD5E1]">
            {tag}
          </span>
        </div>
        <span className="font-display text-[15px] font-semibold text-white tracking-tight">
          {title}
        </span>
      </div>
      <div className="relative flex-1 min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

export const PresentationDeckModal: React.FC<PresentationDeckModalProps> = ({
  open,
  onClose,
}) => {
  const [slideIndex, setSlideIndex] = useState(0);
  const [hudHidden, setHudHidden] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [viewportSize, setViewportSize] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1920,
    h: typeof window !== 'undefined' ? window.innerHeight : 1080,
  }));
  const [hostDark, setHostDark] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );

  const currentSlide = SLIDES[slideIndex] ?? SLIDES[0];

  const handleClose = useCallback(() => {
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
    onClose();
  }, [onClose]);

  const toggleFullscreen = useCallback(() => {
    if (typeof document === 'undefined') return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
  }, []);

  const goNext = useCallback(() => {
    setSlideIndex((prev) => (prev + 1 < SLIDES.length ? prev + 1 : prev));
  }, []);

  const goPrev = useCallback(() => {
    setSlideIndex((prev) => (prev > 0 ? prev - 1 : prev));
  }, []);

  useEffect(() => {
    if (!open) return;
    setSlideIndex(0);
    setHudHidden(false);
    if (typeof document !== 'undefined') {
      setHostDark(document.documentElement.classList.contains('dark'));
    }
  }, [open]);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const obs = new MutationObserver(() => {
      setHostDark(document.documentElement.classList.contains('dark'));
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, [open]);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;

    const updateSize = () => {
      setViewportSize({ w: window.innerWidth, h: window.innerHeight });
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    updateSize();

    window.addEventListener('resize', updateSize);
    document.addEventListener('fullscreenchange', updateSize);
    return () => {
      window.removeEventListener('resize', updateSize);
      document.removeEventListener('fullscreenchange', updateSize);
    };
  }, [open]);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'Backspace') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'Home') {
        e.preventDefault();
        setSlideIndex(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setSlideIndex(SLIDES.length - 1);
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        setHudHidden((prev) => !prev);
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      } else if (/^[1-9]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < SLIDES.length) {
          e.preventDefault();
          setSlideIndex(idx);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, goNext, goPrev, handleClose, toggleFullscreen]);

  const stageScale = useMemo(() => {
    const scaleX = viewportSize.w / 1920;
    const scaleY = viewportSize.h / 1080;
    return Math.min(scaleX, scaleY);
  }, [viewportSize]);

  // Slide 04 real Binder PlasticSleeveSlot demo items (3 signature states)
  const albumDemoSlots = useMemo<BookSlotView[]>(() => {
    const pyra = cardOrFallback('xb-pyra');
    const saber = cardOrFallback('ubw-saber');
    const acheron = cardOrFallback('hsr-acheron-nihilidad');

    const pyraInst = makeDemoInstance('demo-pyra', pyra.id, 'holo', 4);
    const saberReadyInst = makeDemoInstance('demo-saber-ready', saber.id, 'holo', 92);

    return [
      {
        card: pyra,
        status: 'placed',
        isMaxRarity: false,
        isOptimalPlaced: true,
        displayLabel: pyra.title,
        placedInstance: pyraInst,
        availableCopies: [pyraInst],
      },
      {
        card: saber,
        status: 'ready',
        isMaxRarity: false,
        isOptimalPlaced: false,
        displayLabel: saber.title,
        placedInstance: null,
        availableCopies: [saberReadyInst],
      },
      {
        card: acheron,
        status: 'missing',
        isMaxRarity: true,
        isOptimalPlaced: false,
        displayLabel: '???',
        placedInstance: null,
        availableCopies: [],
      },
    ];
  }, []);

  // Slide 04 real Corkboard ShowcaseDisplay demo config & cards
  const corkDemo = useMemo(() => {
    const kitasan = makeDemoInstance('cork-kitasan', 'uma-kitasan-black', 'starlight', 9);
    const firefly = makeDemoInstance('cork-firefly', 'hsr-firefly', 'cosmos-holo', 5);
    const excalibur = makeDemoInstance('cork-wf', 'wf-excalibur-prime', 'etched', 21);

    const config: ShowcaseBoardConfig = {
      mode: 'corkboard',
      theme: 'cork-oak',
      pedestal: 'brass',
      showPlaque: true,
      plaqueTitle: 'Mi Tablón de Recuerdos',
      plaqueSubtitle: 'Corcho natural, chinchetas, pegatinas y notas',
      lighting: {
        x: 52,
        y: 35,
        intensity: 80,
        color: 'warm',
        lightsOff: false,
      },
      globalTiltX: 2,
      globalTiltY: -4,
      showStrings: true,
      snapToGrid: false,
      items: [
        {
          instanceId: kitasan.instanceId,
          caseStyle: 'onetouch',
          fastener: 'pin-red',
          x: 21,
          y: 50,
          rotate: -6,
          scale: 1.18,
          tiltX: 0,
          tiltY: 0,
          zIndex: 12,
          caption: 'Starlight ★',
        },
        {
          instanceId: firefly.instanceId,
          caseStyle: 'gold-frame',
          fastener: 'washi-yellow',
          x: 50,
          y: 48,
          rotate: 1,
          scale: 1.24,
          tiltX: 0,
          tiltY: 0,
          zIndex: 15,
          caption: 'Favorita',
        },
        {
          instanceId: excalibur.instanceId,
          caseStyle: 'toploader',
          fastener: 'pin-gold',
          x: 79,
          y: 51,
          rotate: 5,
          scale: 1.18,
          tiltX: 0,
          tiltY: 0,
          zIndex: 13,
          caption: 'Fundador',
        },
      ],
      stickers: [
        {
          id: 'stk-note-1',
          stickerId: 'note',
          x: 22,
          y: 83,
          rotate: -5,
          scale: 1.12,
          zIndex: 25,
          color: 'butter',
          text: '¡Por fin salió Mítica!',
        },
        {
          id: 'stk-ef-badge',
          stickerId: 'award-endfield',
          x: 82,
          y: 23,
          rotate: 8,
          scale: 1.16,
          zIndex: 24,
        },
        {
          id: 'stk-crown',
          stickerId: 'crown',
          x: 34,
          y: 23,
          rotate: -8,
          scale: 1.08,
          zIndex: 26,
        },
        {
          id: 'stk-washi',
          stickerId: 'washi-strip-pink',
          x: 79,
          y: 84,
          rotate: -9,
          scale: 1.28,
          zIndex: 24,
        },
        {
          id: 'stk-star',
          stickerId: 'star',
          x: 14,
          y: 24,
          rotate: -12,
          scale: 1.1,
          zIndex: 22,
        },
        {
          id: 'stk-heart',
          stickerId: 'heart',
          x: 65,
          y: 24,
          rotate: 8,
          scale: 1.08,
          zIndex: 23,
        },
      ],
    };

    return {
      cards: [kitasan, firefly, excalibur],
      config,
    };
  }, []);

  if (!open) return null;

  const totalCatalogCards = ALL_COLLECTIBLE_CARDS.length;

  return (
    <div
      className="fixed inset-0 z-[95] bg-[#07090D] flex items-center justify-center overflow-hidden select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Presentación interactiva de Folio"
      data-testid="presentation-deck-modal"
    >
      {/* 1920x1080 Pixel-Exact Endfield Presentation Stage (Forced Light Ink/Blueprint Contrast) */}
      <div
        className="relative shrink-0 overflow-hidden text-[#111316] shadow-[0_0_90px_rgba(0,0,0,0.85)]"
        style={{
          ...LIGHT_BLUEPRINT_STYLE,
          width: 1920,
          height: 1080,
          transform: `scale(${stageScale})`,
          transformOrigin: 'center center',
        }}
      >
        {/* Signature Diagonal Hazard Wedge on Cover Slide & Subtle Frame Accent on Others */}
        {currentSlide.id === 'cover' ? (
          <div
            aria-hidden="true"
            className="absolute inset-y-0 right-0 w-[45%] bg-[#FFE600] chamfer-wedge-right pointer-events-none"
          >
            <div className="absolute inset-0 opacity-45" style={LIGHT_HATCH_STYLE} />
            <span className="absolute right-10 bottom-10 font-display text-[130px] leading-none font-bold tracking-tighter text-[#111316]/12 select-none [writing-mode:vertical-rl]">
              FOLIO ARCHIVO
            </span>
          </div>
        ) : (
          <div
            aria-hidden="true"
            className="absolute top-0 right-0 w-[26%] h-[165px] bg-[#FFE600] chamfer-wedge-right pointer-events-none opacity-30"
          />
        )}

        {/* Top Registration Header */}
        <header className="relative z-20 h-[78px] px-12 border-b border-[#C5CCD4] bg-[#FFFFFF]/92 flex items-center justify-between gap-8">
          <div className="flex items-center gap-5">
            <svg viewBox="0 0 108 44" className="w-[100px] h-10 shrink-0" aria-hidden="true">
              <rect x="2" y="5" width="22" height="32" fill="#FFE600" stroke="#111316" strokeWidth="2" />
              <rect x="9" y="10" width="22" height="32" fill="#FFFFFF" stroke="#111316" strokeWidth="2" />
              <text
                x="44"
                y="30"
                fill="#111316"
                fontFamily="Archivo, sans-serif"
                fontWeight="700"
                fontSize="26"
                letterSpacing="-0.03em"
              >
                Folio
              </text>
            </svg>
            <span className="h-5 w-px bg-[#CBD2D9]" aria-hidden="true" />
            <span className="font-mono-num text-[15px] font-bold tracking-[0.18em] text-[#111316] uppercase">
              {currentSlide.code}
            </span>
          </div>

          <div className="flex-1 h-2.5 max-w-[680px]" style={LIGHT_HATCH_STYLE} aria-hidden="true" />

          <div className="flex items-center gap-5 shrink-0">
            <span className="w-28 h-3" style={LIGHT_RULER_STYLE} aria-hidden="true" />
            <DeckDiamondPips filled={currentSlide.pips} total={5} tone="dark" />
            <span className="px-3.5 py-1 bg-[#111316] text-[#FFE600] font-mono-num text-[14px] font-semibold tracking-wider chamfer-sm">
              {FOLIO_CURRENT_VERSION}
            </span>
          </div>
        </header>

        {/* Main 1920x1080 Content Viewport */}
        <div
          className={`relative z-10 px-12 pt-7 flex flex-col justify-center ${
            hudHidden ? 'h-[1002px] pb-7' : 'h-[930px] pb-5'
          }`}
        >
          {/* SLIDE 01: PORTADA */}
          {currentSlide.id === 'cover' && (
            <div className="grid grid-cols-12 gap-10 items-stretch h-full py-2">
              <div className="col-span-6 flex flex-col justify-between py-2">
                <DeckOrnamentStrip tone="dark" pips={5} totalPips={5} className="max-w-[380px]" />

                {/* Big Brand Name + Eslogan */}
                <div className="space-y-5">
                  <div className="flex items-center gap-6">
                    <svg viewBox="0 0 64 76" className="w-[74px] h-[88px] shrink-0" aria-hidden="true">
                      <rect x="4" y="6" width="38" height="56" fill="#FFE600" stroke="#111316" strokeWidth="3" />
                      <rect x="18" y="16" width="38" height="56" fill="#FFFFFF" stroke="#111316" strokeWidth="3" />
                    </svg>
                    <div>
                      <span className="inline-block px-3 py-1 bg-[#111316] text-[#FFE600] font-mono-num text-[13px] font-bold tracking-[0.18em] uppercase chamfer-sm mb-2">
                        ARCHIVO TÁCTIL DE CARTAS TCG
                      </span>
                      <div className="font-display text-[112px] leading-[0.86] font-black tracking-[-0.04em] text-[#111316]">
                        Folio
                      </div>
                    </div>
                  </div>

                  <h1 className="font-display text-[48px] leading-[1.06] font-bold tracking-tight text-[#111316]">
                    Coleccionismo táctil en{' '}
                    <span className="inline-block bg-[#111316] text-[#FFE600] px-3.5 py-0.5 chamfer-sm">
                      21 acabados
                    </span>{' '}
                    físicos
                  </h1>

                  <p className="text-[22px] leading-[1.45] text-[#2E3440] font-medium max-w-[760px]">
                    Rasga sobres en 3D, inspecciona hologramas con linterna UV o calor táctil, completa tus álbumes y juega en línea con amigos.
                  </p>
                </div>

                {/* 3 Bold Stat Pillars */}
                <div className="grid grid-cols-3 gap-5">
                  {[
                    { value: `${totalCatalogCards}+`, label: 'Cartas coleccionables', sub: '14+ series y eventos' },
                    { value: '21', label: 'Acabados físicos', sub: 'De Mate a Lenticular' },
                    { value: '2 + ∞', label: 'Subjuegos y Red', sub: 'Arena, DAGlatro y Trade' },
                  ].map((stat) => (
                    <DeckPanel
                      key={stat.label}
                      variant="light"
                      cut="md"
                      showMarks
                      innerClassName="px-6 py-5 space-y-1.5"
                    >
                      <div className="font-mono-num text-[44px] leading-none font-bold text-[#111316]">
                        {stat.value}
                      </div>
                      <div className="font-display text-[19px] font-bold text-[#111316]">
                        {stat.label}
                      </div>
                      <div className="text-[14px] font-medium text-[#4B5262]">{stat.sub}</div>
                    </DeckPanel>
                  ))}
                </div>
              </div>

              {/* Right Showcase: Huge Fanned Centerpiece Cards (Pyra Óptima replacing Pneuma) */}
              <div className="col-span-6 flex items-stretch">
                <DeckPanel
                  variant="dark"
                  cut="lg"
                  showMarks
                  className="w-full h-full"
                  innerClassName="p-9 bg-[#121620] flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between border-b border-white/12 pb-4">
                    <DeckOrnamentStrip tone="light" pips={4} totalPips={5} className="max-w-[340px]" />
                    <span className="font-mono-num text-sm font-semibold tracking-[0.16em] text-[#FFE600] uppercase">
                      MUESTRA DESTACADA · TIER MÍTICA
                    </span>
                  </div>

                  <div className="relative flex-1 flex items-center justify-center py-4">
                    <div className="-rotate-6 translate-y-6 -mr-6 shadow-[0_24px_45px_rgba(0,0,0,0.65)]">
                      <ScaledDeckCard cardId="ddlc-yuri" finishId="starlight" serial={7} scale={1.24} />
                    </div>
                    <div className="z-10 -translate-y-4 shadow-[0_32px_65px_rgba(0,0,0,0.85)]">
                      <ScaledDeckCard cardId="prod-ado-vivarium" finishId="lenticular" serial={1} scale={1.44} />
                    </div>
                    <div className="rotate-6 translate-y-6 -ml-6 shadow-[0_24px_45px_rgba(0,0,0,0.65)]">
                      <ScaledDeckCard cardId="xb-pyra" finishId="holo" serial={1} scale={1.24} />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-sm font-mono-num text-[#CBD5E1] pt-4 border-t border-white/12">
                    <span>DOKI DOKI · ADO PRODIGIOSA · PYRA (ACABADO ÓPTIMO)</span>
                    <span className="text-[#FFE600] font-bold">SHADERS 3D EN VIVO</span>
                  </div>
                </DeckPanel>
              </div>
            </div>
          )}

          {/* SLIDE 02: ABRIR SOBRES (Things much bigger, fuller, Honkai Mythic finale) */}
          {currentSlide.id === 'packs' && (
            <div className="grid grid-cols-12 gap-9 items-stretch h-full py-1">
              <div className="col-span-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <DeckOrnamentStrip tone="dark" pips={2} totalPips={5} className="max-w-[280px]" />
                  <h2 className="font-display text-[56px] leading-[1.03] font-bold tracking-tight text-[#111316]">
                    Rasga el sobre y descubre qué toca
                  </h2>
                  <p className="text-[21px] leading-snug text-[#3F4652] font-medium">
                    Elige serie entre más de 14 colecciones, rompe el sello con el ratón y desliza las 5 cartas una a una.
                  </p>
                </div>

                <div className="flex-1 flex flex-col justify-between gap-3.5">
                  {[
                    {
                      num: '01',
                      title: '14+ sobres temáticos y eventos',
                      desc: 'Xenoblade, Honkai: Star Rail, Ado, Fate: UBW, DDLC, Umamusume, Warframe, Pokémon, Balatro y más.',
                    },
                    {
                      num: '02',
                      title: 'Rasgado físico carta a carta',
                      desc: 'Desgarra la cabecera metálica, siente brillar los cantos según la rareza y revela cada pieza al tacto.',
                    },
                    {
                      num: '03',
                      title: 'Clímax garantizado al final',
                      desc: 'Cada tirada se ordena de menor a mayor rareza para reservar el impacto máximo a la última carta.',
                    },
                    {
                      num: '04',
                      title: 'Secretos y pases ocultos',
                      desc: 'Llaves hacia la tienda oculta, fichas doradas de evento y cartas misteriosas de baja probabilidad.',
                    },
                  ].map((step) => (
                    <DeckPanel
                      key={step.num}
                      variant="light"
                      cut="md"
                      showMarks
                      className="flex-1"
                      innerClassName="px-6 py-4 flex gap-4 items-center"
                    >
                      <span className="w-12 h-12 shrink-0 bg-[#111316] text-[#FFE600] font-mono-num text-lg font-bold flex items-center justify-center chamfer-sm">
                        {step.num}
                      </span>
                      <div className="space-y-1">
                        <h3 className="font-display text-[21px] font-bold text-[#111316] leading-tight">
                          {step.title}
                        </h3>
                        <p className="text-[16px] leading-snug text-[#4B5262]">{step.desc}</p>
                      </div>
                    </DeckPanel>
                  ))}
                </div>
              </div>

              {/* Right: Full-Height Big Shop + Honkai Mythic Reveal */}
              <div className="col-span-7 flex flex-col">
                <GameScreenFrame
                  tag="MÓDULO DE SOBRES"
                  title="Tienda de Sobres y Clímax de 5 Cartas"
                  className="flex-1"
                >
                  <div className="h-full p-7 flex flex-col justify-between gap-5 bg-[#0E131C] text-white">
                    {/* Shop Header */}
                    <div className="flex items-center justify-between gap-4 pb-3 border-b border-white/12">
                      <div className="flex items-center gap-3">
                        <span className="px-3.5 py-1.5 bg-[#FFE600] text-[#111316] font-display text-sm font-bold chamfer-sm">
                          TIENDA DE SOBRES
                        </span>
                        <span className="text-[15px] text-[#CBD5E1]">
                          1 carta Rara+ garantizada en sobres de serie
                        </span>
                      </div>
                      <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-[#1B2230] border border-[#FFE600]/45 font-mono-num text-base font-bold text-[#FFE600] chamfer-sm">
                        <Coins className="w-5 h-5" aria-hidden="true" />
                        <span>2,450</span>
                      </div>
                    </div>

                    {/* 5 BIG Real Pack Foil Canvases */}
                    <div className="grid grid-cols-5 gap-5">
                      {(['aegis', 'hsr', 'ado', 'pokemon', 'balatro'] as const).map(
                        (packId) => {
                          const pack = PACK_MAP[packId] ?? PACKS[0];
                          return (
                            <div
                              key={pack.id}
                              className={`bg-[#161C28] border p-3 flex flex-col items-center gap-2.5 chamfer-sm ${
                                packId === 'hsr'
                                  ? 'border-[#FFE600] shadow-[0_0_24px_rgba(255,230,0,0.22)]'
                                  : 'border-white/15'
                              }`}
                            >
                              <div className="w-full aspect-[2/3] overflow-hidden border border-white/20 bg-[#090C12]">
                                <PackFoilThumb pack={pack} />
                              </div>
                              <div className="w-full text-center space-y-0.5">
                                <p className="font-display text-[15px] font-bold text-white truncate">
                                  {pack.name}
                                </p>
                                <p className="font-mono-num text-[14px] font-semibold text-[#FFE600]">
                                  {pack.cost} M
                                </p>
                              </div>
                            </div>
                          );
                        }
                      )}
                    </div>

                    {/* Big Finale Climax Strip with Honkai Mythic Card */}
                    <div className="flex-1 bg-[#090C12] border border-[#FFE600]/35 px-7 py-5 flex items-center justify-between gap-6 chamfer-sm">
                      <div className="space-y-2.5 max-w-[300px]">
                        <span className="inline-block px-3 py-1 bg-[#991B1B] border border-[#FCA5A5]/45 text-[#FFE4E6] font-mono-num text-xs font-bold tracking-[0.14em] uppercase chamfer-sm">
                          ★ CLÍMAX MÍTICA · HONKAI
                        </span>
                        <h4 className="font-display text-[28px] font-bold text-white leading-[1.1]">
                          Acheron (Nihilidad) al final del sobre
                        </h4>
                        <p className="text-[16px] text-[#CBD5E1] leading-snug">
                          La última carta estalla en brillo Starlight y shader carmesí tras deslizar las anteriores.
                        </p>
                      </div>

                      <div className="flex items-center gap-6 pr-2">
                        <div className="opacity-85">
                          <ScaledDeckCard cardId="hsr-march-7th" finishId="matte" serial={1842} scale={0.96} />
                        </div>
                        <div className="opacity-95">
                          <ScaledDeckCard cardId="hsr-castorice" finishId="blacklight-uv" serial={419} scale={1.04} />
                        </div>
                        <div className="ring-2 ring-[#FFE600] shadow-[0_0_36px_rgba(220,38,38,0.5)]">
                          <ScaledDeckCard cardId="hsr-acheron-nihilidad" finishId="starlight" serial={9} scale={1.22} />
                        </div>
                      </div>
                    </div>
                  </div>
                </GameScreenFrame>
              </div>
            </div>
          )}

          {/* SLIDE 03: 21 ACABADOS Y 360° (Huge cards filling the showcase) */}
          {currentSlide.id === 'finishes' && (
            <div className="flex flex-col justify-between h-full py-1 gap-4">
              <div className="flex items-end justify-between gap-8">
                <div className="space-y-2">
                  <DeckOrnamentStrip tone="dark" pips={3} totalPips={5} className="max-w-[280px]" />
                  <h2 className="font-display text-[52px] leading-[1.03] font-bold tracking-tight text-[#111316]">
                    No solo se miran: reaccionan en 360°
                  </h2>
                </div>
                <p className="text-[21px] text-[#3F4652] font-medium max-w-[680px] text-right leading-snug">
                  Cada carta puede salir en <strong className="text-[#111316]">21 acabados físicos</strong>. Usa la linterna UV, calor táctil o inclina la vista 3D.
                </p>
              </div>

              {/* HUGE Inspector 360 Capture */}
              <GameScreenFrame
                tag="INSPECTOR INTERACTIVO 360°"
                title="Laboratorio Óptico · UV, Termocrómico y Lenticular"
                className="flex-1"
              >
                <div className="h-full px-8 py-5 grid grid-cols-3 gap-7 bg-[#0B0E16] text-white">
                  {/* Card 1: UV Blacklight */}
                  <div className="bg-[#121724] border border-[#7C3AED]/55 px-6 py-4 flex flex-col items-center justify-between gap-3 chamfer-sm">
                    <div className="w-full flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-[#7C3AED]/30 border border-[#A78BFA]/55 text-[#EDE9FE] font-mono-num text-sm font-bold chamfer-sm">
                        <Zap className="w-4 h-4" aria-hidden="true" />
                        <span>LUZ NEGRA / UV</span>
                      </span>
                      <span className="font-mono-num text-sm font-semibold text-[#C4B5FD]">ULTRA RARA</span>
                    </div>
                    <div className="flex-1 flex items-center justify-center">
                      <ScaledDeckCard
                        cardId="ddlc-sx4-monika"
                        finishId="blacklight-uv"
                        serial={88}
                        scale={1.52}
                        uvLightActive
                      />
                    </div>
                    <p className="text-[16px] text-[#E2E8F0] leading-snug text-center">
                      La linterna UV destapa runas fluorescentes ocultas.
                    </p>
                  </div>

                  {/* Card 2: Thermochromic */}
                  <div className="bg-[#121724] border border-[#EA580C]/55 px-6 py-4 flex flex-col items-center justify-between gap-3 chamfer-sm">
                    <div className="w-full flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-[#EA580C]/30 border border-[#FB923C]/55 text-[#FFEDD5] font-mono-num text-sm font-bold chamfer-sm">
                        <Flame className="w-4 h-4" aria-hidden="true" />
                        <span>TERMOCRÓMICO</span>
                      </span>
                      <span className="font-mono-num text-sm font-semibold text-[#FDBA74]">ULTRA RARA</span>
                    </div>
                    <div className="flex-1 flex items-center justify-center">
                      <ScaledDeckCard
                        cardId="hsr-acheron"
                        finishId="thermochromic"
                        serial={204}
                        scale={1.52}
                        thermalActive
                      />
                    </div>
                    <p className="text-[16px] text-[#E2E8F0] leading-snug text-center">
                      El calor táctil cambia la tinta y revela mensajes secretos.
                    </p>
                  </div>

                  {/* Card 3: Lenticular 3 Phases */}
                  <div className="bg-[#121724] border border-[#38BDF8]/55 px-6 py-4 flex flex-col items-center justify-between gap-3 chamfer-sm">
                    <div className="w-full flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-[#0EA5E9]/30 border border-[#67E8F9]/55 text-[#E0F2FE] font-mono-num text-sm font-bold chamfer-sm">
                        <Sparkles className="w-4 h-4" aria-hidden="true" />
                        <span>LENTICULAR 3 FASES</span>
                      </span>
                      <span className="font-mono-num text-sm font-bold text-[#FFE600]">MÍTICA · #21</span>
                    </div>
                    <div className="flex-1 flex items-center justify-center">
                      <ScaledDeckCard
                        cardId="prod-ubw-clash"
                        finishId="lenticular"
                        serial={3}
                        scale={1.52}
                      />
                    </div>
                    <p className="text-[16px] text-[#E2E8F0] leading-snug text-center">
                      Inclina izquierda, centro o derecha para cambiar la escena.
                    </p>
                  </div>
                </div>
              </GameScreenFrame>

              {/* Bottom 5-Tier Bar */}
              <div className="grid grid-cols-5 gap-4">
                {[
                  { tier: 'Estándar (1–4)', ex: 'Mate · Satinado · Barniz UV · Lino', color: '#64748B' },
                  { tier: 'Especial (5–9)', ex: 'Relieve · Foil · Galvano · Reverse', color: '#0EA5E9' },
                  { tier: 'Rara (10–12)', ex: 'Holo · Refractor · Cosmos Holo', color: '#DC2626' },
                  { tier: 'Ultra Rara (13–17)', ex: 'Ice · UV · Térmico · Glow · Etched', color: '#7C3AED' },
                  { tier: 'Mítica (18–21)', ex: 'Starlight · Troquel · Ghost · Lenticular', color: '#D97706' },
                ].map((t) => (
                  <DeckPanel
                    key={t.tier}
                    variant="light"
                    cut="sm"
                    innerClassName="px-4 py-3 flex items-center gap-3"
                  >
                    <span
                      className="w-2.5 h-10 shrink-0"
                      style={{ backgroundColor: t.color }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="font-display text-[16px] font-bold text-[#111316] truncate">
                        {t.tier}
                      </div>
                      <div className="text-[13px] font-medium text-[#4B5262] truncate">{t.ex}</div>
                    </div>
                  </DeckPanel>
                ))}
              </div>
              <span className="sr-only">{FINISHES.length} acabados totales</span>
            </div>
          )}

          {/* SLIDE 04: LIBRO CON FUNDAS REALES + VITRINA TABLÓN DE CORCHO REAL */}
          {currentSlide.id === 'album' && (
            <div className="flex flex-col justify-between h-full py-1 gap-4">
              <div className="flex items-end justify-between gap-8">
                <div className="space-y-2">
                  <DeckOrnamentStrip tone="dark" pips={4} totalPips={5} className="max-w-[280px]" />
                  <h2 className="font-display text-[50px] leading-[1.04] font-bold tracking-tight text-[#111316]">
                    Libro de Colección y Tablón Vitrina
                  </h2>
                </div>
                <p className="text-[20px] text-[#3F4652] font-medium max-w-[700px] text-right leading-snug">
                  Guarda cada pieza en su <strong className="text-[#111316]">funda de plástico</strong> y decora tu <strong className="text-[#111316]">tablón de corcho o vitrina 3D</strong> con pegatinas y notas.
                </p>
              </div>

              <div className="grid grid-cols-12 gap-7 flex-1 min-h-0">
                {/* Left: REAL Binder Sheet + REAL PlasticSleeveSlots */}
                <div className="col-span-6 flex flex-col">
                  <GameScreenFrame
                    tag="LIBRO DE COLECCIÓN · FUNDAS REALES"
                    title="4 Libros Temáticos · Acabado Óptimo Dorado ★"
                    className="flex-1"
                  >
                    <div className="h-full p-5 flex flex-col justify-between gap-4 bg-[#141923]">
                      {/* Book Tabs Bar */}
                      <div className="flex items-center justify-between gap-3 shrink-0">
                        <div className="flex items-center gap-2">
                          {[
                            { label: 'Normal', active: true },
                            { label: 'Pokémon', active: false },
                            { label: 'Balatro', active: false },
                            { label: 'Prodigioso', active: false },
                          ].map((tab) => (
                            <span
                              key={tab.label}
                              className={`px-3.5 py-1 text-xs font-bold chamfer-sm ${
                                tab.active
                                  ? 'bg-[#FFE600] text-[#111316]'
                                  : 'bg-[#1F2736] text-[#CBD5E1] border border-white/10'
                              }`}
                            >
                              {tab.label}
                            </span>
                          ))}
                        </div>
                        <span className="font-mono-num text-xs font-bold text-[#FFE600]">
                          ÓPTIMA = BORDE ORO ★
                        </span>
                      </div>

                      {/* Real Open Binder Page with Rings + 3 Large Real PlasticSleeveSlots */}
                      <div
                        className={`flex-1 min-h-0 flex border chamfer-md overflow-hidden shadow-inner ${
                          hostDark
                            ? 'bg-gradient-to-b from-[#181E29] via-[#151A23] to-[#11151D] border-[#313947]'
                            : 'bg-gradient-to-b from-[#FFFFFF] via-[#FCFDFF] to-[#F7F9FB] border-[#BCC4D0]'
                        }`}
                      >
                        {/* Binder Rings Spine */}
                        <div
                          className={`w-12 shrink-0 flex flex-col justify-around items-center py-10 border-r ${
                            hostDark
                              ? 'border-[#2B3340] bg-[#10141C]'
                              : 'border-[#DCE2EA] bg-[#E9EDF3]'
                          }`}
                          aria-hidden="true"
                        >
                          {[0, 1, 2, 3].map((ring) => (
                            <div
                              key={ring}
                              className={`w-6 h-6 chamfer-sm border-2 shadow-inner ${
                                hostDark
                                  ? 'border-[#4B5565] bg-[#0D1015]'
                                  : 'border-[#6B7482] bg-[#CBD2D9]'
                              }`}
                            />
                          ))}
                        </div>

                        {/* Binder Sheet Content */}
                        <div className="flex-1 flex flex-col justify-between p-5 overflow-hidden">
                          <div className="flex-1 flex items-center justify-center">
                            <div
                              className="grid grid-cols-3 gap-6 place-items-center"
                              style={{ transform: 'scale(1.16)', transformOrigin: 'center center' }}
                            >
                              {albumDemoSlots.map((slotView) => (
                                <PlasticSleeveSlot
                                  key={slotView.card.id}
                                  slot={slotView}
                                  onPlaceCard={() => {}}
                                  onRemoveCard={() => {}}
                                  onInspectCard={() => {}}
                                />
                              ))}
                            </div>
                          </div>

                          <div
                            className={`flex items-center justify-between gap-4 px-5 py-3 border chamfer-sm shrink-0 ${
                              hostDark
                                ? 'bg-[#0F131B] border-[#FFE600]/45 text-[#F1F5F9]'
                                : 'bg-[#FFFBEB] border-[#D97706]/45 text-[#111316]'
                            }`}
                          >
                            <div className="space-y-0.5">
                              <div className="font-display text-[15px] font-bold">
                                Coloca cada carta con su acabado óptimo ★
                              </div>
                              <div
                                className={`text-[13px] ${
                                  hostDark ? 'text-[#94A3B8]' : 'text-[#525866]'
                                }`}
                              >
                                Completa la página en oro para ganar recompensas de serie y temas.
                              </div>
                            </div>
                            <span className="font-mono-num text-sm font-bold px-3.5 py-1.5 bg-[#FFE600] text-[#111316] shrink-0 chamfer-sm">
                              +1,250 M
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </GameScreenFrame>
                </div>

                {/* Right: REAL Corkboard ShowcaseDisplay with pushpins, yarn, stickers & note */}
                <div className="col-span-6 flex flex-col">
                  <GameScreenFrame
                    tag="VITRINA · MODO TABLÓN DE CORCHO"
                    title="Chinches, Pegatinas, Cintas Washi y Notas"
                    accent="cyan"
                    className="flex-1"
                  >
                    <div className="h-full p-5 bg-[#0F141E] flex flex-col justify-between gap-4">
                      <div className="flex-1 min-h-0 flex flex-col [&>div]:flex-1 [&>div]:h-full [&>div]:min-h-0">
                        <ShowcaseDisplay
                          config={corkDemo.config}
                          cards={corkDemo.cards}
                          readOnly
                        />
                      </div>

                      <div className="flex items-center justify-between gap-4 bg-[#171F2E] border border-white/15 px-5 py-3 chamfer-sm shrink-0">
                        <span className="text-[15px] font-medium text-[#E2E8F0]">
                          Cambia entre <strong className="text-[#FFE600]">Tablón de Corcho</strong> y <strong className="text-[#38BDF8]">Galería 3D</strong> y compártela con amigos.
                        </span>
                        <span className="font-mono-num text-xs font-bold px-3 py-1 bg-[#FFE600] text-[#111316] shrink-0 chamfer-sm">
                          HASTA 8 CARTAS + 20 PEGATINAS
                        </span>
                      </div>
                    </div>
                  </GameScreenFrame>
                </div>
              </div>
            </div>
          )}

          {/* SLIDE 05: FORJA PRODIGIOSA, MERCADO Y EXPEDICIÓN (Bigger & more concise) */}
          {currentSlide.id === 'forge' && (
            <div className="flex flex-col justify-between h-full py-1 gap-5">
              <div className="flex items-end justify-between gap-8">
                <div className="space-y-2">
                  <DeckOrnamentStrip tone="dark" pips={5} totalPips={5} className="max-w-[280px]" />
                  <h2 className="font-display text-[52px] leading-[1.03] font-bold tracking-tight text-[#111316]">
                    Fusión, Mercado y Expedición
                  </h2>
                </div>
                <p className="text-[22px] text-[#3F4652] font-medium max-w-[660px] text-right leading-snug">
                  Cada carta repetida se recicla en monedas, <strong className="text-[#111316]">Prodigiosas Lenticulares</strong> o recompensas de ruta.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-7 flex-1 min-h-0">
                {/* Module 1: Mercado */}
                <DeckPanel
                  variant="light"
                  cut="md"
                  showMarks
                  className="h-full"
                  innerClassName="p-7 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="px-3.5 py-1.5 bg-[#111316] text-[#FFE600] font-mono-num text-sm font-bold chamfer-sm">
                        01 · MERCADO
                      </span>
                      <RefreshCw className="w-6 h-6 text-[#111316]" aria-hidden="true" />
                    </div>
                    <h3 className="font-display text-[32px] font-bold text-[#111316] leading-[1.08]">
                      Vende duplicados por monedas
                    </h3>
                    <p className="text-[19px] text-[#3F4652] leading-snug font-medium">
                      Vende copias en lote según su acabado y pon candado a las que guardes para intercambiar.
                    </p>
                  </div>

                  <div className="bg-[#121620] border border-[#2D3544] p-6 text-white space-y-3.5 chamfer-sm">
                    <div className="flex items-center justify-between text-sm font-mono-num text-[#94A3B8]">
                      <span>LOTE SELECCIONADO</span>
                      <span className="text-[#FFE600] font-bold text-base">+1,420 MONEDAS</span>
                    </div>
                    {[
                      { name: 'Pyra · Holográfica', qty: '×2', price: '+440 M', locked: false },
                      { name: 'Saber · Cosmos Holo', qty: '×1', price: '+580 M', locked: false },
                      { name: 'Ado · Starlight', qty: '×1', price: 'CANDADO', locked: true },
                    ].map((row) => (
                      <div
                        key={row.name}
                        className="flex items-center justify-between text-[16px] py-2.5 border-t border-white/10"
                      >
                        <span className="font-semibold text-white">{row.name}</span>
                        <span className="font-mono-num text-[#CBD5E1]">{row.qty}</span>
                        <span
                          className={`font-mono-num font-bold inline-flex items-center gap-1 ${
                            row.locked ? 'text-[#38BDF8]' : 'text-[#FFE600]'
                          }`}
                        >
                          {row.locked && <Lock className="w-4 h-4" aria-hidden="true" />}
                          {row.price}
                        </span>
                      </div>
                    ))}
                  </div>
                </DeckPanel>

                {/* Module 2: Forja Prodigiosa */}
                <DeckPanel
                  variant="dark"
                  cut="md"
                  showMarks
                  className="h-full"
                  innerClassName="p-7 bg-[#121621] text-white flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="px-3.5 py-1.5 bg-[#38BDF8] text-[#090D16] font-mono-num text-sm font-bold chamfer-sm">
                        02 · FORJA PRODIGIOSA
                      </span>
                      <Wand2 className="w-6 h-6 text-[#67E8F9]" aria-hidden="true" />
                    </div>
                    <h3 className="font-display text-[32px] font-bold text-white leading-[1.08]">
                      Funde copias en Lenticulares
                    </h3>
                    <p className="text-[19px] text-[#CBD5E1] leading-snug font-medium">
                      Transforma copias repetidas en cartas exclusivas con arte cambiante en 3 fases.
                    </p>
                  </div>

                  <div className="flex-1 flex items-center justify-center gap-4">
                    <div className="-rotate-4">
                      <ScaledDeckCard cardId="prod-hsr-firefly" finishId="lenticular" serial={1} scale={1.24} />
                    </div>
                    <div className="rotate-4">
                      <ScaledDeckCard cardId="prod-neuro-evil-concert" finishId="lenticular" serial={2} scale={1.24} />
                    </div>
                  </div>

                  <div className="text-center font-mono-num text-sm font-bold text-[#67E8F9] pt-2 border-t border-white/12">
                    EXCLUSIVAS DEL LIBRO PRODIGIOSO
                  </div>
                </DeckPanel>

                {/* Module 3: Expediciones */}
                <DeckPanel
                  variant="light"
                  cut="md"
                  showMarks
                  className="h-full"
                  innerClassName="p-7 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="px-3.5 py-1.5 bg-[#065F46] text-[#D1FAE5] font-mono-num text-sm font-bold chamfer-sm">
                        03 · EXPEDICIÓN
                      </span>
                      <Compass className="w-6 h-6 text-[#065F46]" aria-hidden="true" />
                    </div>
                    <h3 className="font-display text-[32px] font-bold text-[#111316] leading-[1.08]">
                      Despliega cartas y explora
                    </h3>
                    <p className="text-[19px] text-[#3F4652] leading-snug font-medium">
                      Manda equipos afines a misiones temporales para ganar monedas y una carta secreta única.
                    </p>
                  </div>

                  <div className="flex-1 bg-[#0D1418] border border-[#10B981]/45 p-5 text-white flex items-center gap-5 chamfer-sm">
                    <ScaledDeckCard
                      cardId="prod-uma-eishin-flash"
                      finishId="lenticular"
                      serial={1}
                      scale={1.2}
                    />
                    <div className="space-y-2.5 min-w-0">
                      <span className="inline-block px-2.5 py-1 bg-[#065F46] text-[#6EE7B7] font-mono-num text-xs font-bold chamfer-sm">
                        COORDENADA OCULTA
                      </span>
                      <p className="font-display text-[22px] font-bold text-white leading-tight">
                        Eishin Flash (PRD-11)
                      </p>
                      <p className="text-[16px] text-[#CBD5E1] leading-snug">
                        Solo obtenible completando rutas de Expedición.
                      </p>
                    </div>
                  </div>
                </DeckPanel>
              </div>
            </div>
          )}

          {/* SLIDE 06: SUBJUEGOS (Much bigger cards & HUD) */}
          {currentSlide.id === 'minigames' && (
            <div className="flex flex-col justify-between h-full py-1 gap-4">
              <div className="flex items-end justify-between gap-8">
                <div className="space-y-2">
                  <DeckOrnamentStrip tone="dark" pips={5} totalPips={5} className="max-w-[280px]" />
                  <h2 className="font-display text-[52px] leading-[1.03] font-bold tracking-tight text-[#111316]">
                    Dos subjuegos completos dentro del archivo
                  </h2>
                </div>
                <p className="text-[21px] text-[#3F4652] font-medium max-w-[660px] text-right leading-snug">
                  Consigue cartas de <strong className="text-[#111316]">Pokémon</strong> o desbloquea a Jimbo de <strong className="text-[#111316]">Balatro</strong> y juega directamente con tu colección.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-8 flex-1 min-h-0">
                {/* Arena Pokémon */}
                <GameScreenFrame
                  tag="SUBJUEGO · ARENA POKÉMON"
                  title="Combates Tácticos TCG por Turnos"
                  accent="crimson"
                  className="h-full"
                >
                  <div className="h-full p-7 bg-gradient-to-br from-[#2B0C10] via-[#171117] to-[#0E131D] text-white flex flex-col justify-between gap-4">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 px-4 py-1.5 bg-[#DC2626] text-white font-mono-num text-sm font-bold chamfer-sm">
                        <Zap className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />
                        <span>169 CARTAS POKÉMON</span>
                      </span>
                      <span className="font-mono-num text-sm font-semibold text-[#FCA5A5]">
                        TIPOS · ENERGÍA · RELEVOS
                      </span>
                    </div>

                    <div className="flex-1 flex items-center justify-center gap-5 py-1">
                      <div className="-rotate-4">
                        <ScaledDeckCard cardId="pk-pika-vangogh" finishId="holo" serial={25} scale={1.18} />
                      </div>
                      <div className="-translate-y-4 z-10 shadow-[0_24px_50px_rgba(220,38,38,0.45)]">
                        <ScaledDeckCard cardId="pk-charizard-151" finishId="starlight" serial={6} scale={1.34} />
                      </div>
                      <div className="rotate-4">
                        <ScaledDeckCard cardId="pk-rayquaza-v" finishId="cosmos-holo" serial={384} scale={1.18} />
                      </div>
                    </div>

                    <div className="bg-black/45 border border-white/15 p-5 flex items-center justify-between gap-5 chamfer-sm">
                      <div className="space-y-1">
                        <h4 className="font-display text-[22px] font-bold text-white">
                          Forma tu equipo de combate
                        </h4>
                        <p className="text-[16px] text-[#CBD5E1]">
                          Pelea con tus propias cartas TCG para ganar monedas extra.
                        </p>
                      </div>
                      <span className="font-mono-num text-sm px-4 py-2 bg-[#FFE600] text-[#111316] font-bold shrink-0 chamfer-sm">
                        PS 280 / 280
                      </span>
                    </div>
                  </div>
                </GameScreenFrame>

                {/* DAGlatro */}
                <GameScreenFrame
                  tag="SUBJUEGO SECRETO · DAGLATRO"
                  title="Póker Roguelike con 150 Comodines"
                  accent="yellow"
                  className="h-full"
                >
                  <div className="h-full p-7 bg-gradient-to-br from-[#2C0919] via-[#170A12] to-[#0D0A11] text-white flex flex-col justify-between gap-4">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 px-4 py-1.5 bg-[#881337] border border-[#FACC15]/75 text-[#FACC15] font-mono-num text-sm font-bold chamfer-sm">
                        <Spade className="w-4 h-4" aria-hidden="true" />
                        <span>150 JOKERS + TIENDA + CEGAS</span>
                      </span>
                      <span className="font-mono-num text-sm font-semibold text-[#FDE68A]">
                        DESBLOQUEO SECRETO
                      </span>
                    </div>

                    <div className="flex-1 flex items-center justify-center gap-5 py-1">
                      <div className="-rotate-4">
                        <ScaledDeckCard cardId="bal-001-joker" finishId="holo" serial={1} scale={1.18} />
                      </div>
                      <div className="-translate-y-4 z-10 shadow-[0_24px_50px_rgba(250,204,21,0.35)]">
                        <ScaledDeckCard cardId="bal-002-greedy-joker" finishId="metallic-foil" serial={2} scale={1.34} />
                      </div>
                      <div className="rotate-4">
                        <ScaledDeckCard cardId="bal-003-lusty-joker" finishId="refractor" serial={3} scale={1.18} />
                      </div>
                    </div>

                    <div className="bg-black/45 border border-[#FACC15]/35 p-5 flex items-center justify-between gap-5 chamfer-sm">
                      <div className="space-y-1">
                        <h4 className="font-display text-[22px] font-bold text-white">
                          Encuentra a Jimbo y juega runs
                        </h4>
                        <p className="text-[16px] text-[#CBD5E1]">
                          Combina manos, compra comodines en la tienda y bate ciegas jefe.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 font-mono-num text-xl font-bold shrink-0">
                        <span className="px-3.5 py-1.5 bg-[#2563EB] text-white chamfer-sm">180</span>
                        <span className="text-[#FACC15]">×</span>
                        <span className="px-3.5 py-1.5 bg-[#DC2626] text-white chamfer-sm">24</span>
                      </div>
                    </div>
                  </div>
                </GameScreenFrame>
              </div>
            </div>
          )}

          {/* SLIDE 07: SOCIAL E INTERCAMBIO EN VIVO (Much bigger UI & real cards) */}
          {currentSlide.id === 'social' && (
            <div className="flex flex-col justify-between h-full py-1 gap-4">
              <div className="flex items-end justify-between gap-8">
                <div className="space-y-2">
                  <DeckOrnamentStrip tone="dark" pips={5} totalPips={5} className="max-w-[280px]" />
                  <h2 className="font-display text-[52px] leading-[1.03] font-bold tracking-tight text-[#111316]">
                    Amigos, sobres diarios e intercambio
                  </h2>
                </div>
                <p className="text-[21px] text-[#3F4652] font-medium max-w-[660px] text-right leading-snug">
                  Conecta por código, descubre amigos de tus amigos, regala sobres diarios y cambia cartas en directo.
                </p>
              </div>

              <div className="grid grid-cols-12 gap-7 flex-1 min-h-0">
                {/* Left: Chat, Emoji Reactions & Real Cards inside Daily Gift */}
                <div className="col-span-6 flex flex-col">
                  <GameScreenFrame
                    tag="CHAT EN VIVO Y SOBRES DIARIOS"
                    title="Reacciones con Emojis + Ver Cartas del Regalo"
                    accent="emerald"
                    className="flex-1"
                  >
                    <div className="h-full p-6 bg-[#10151F] text-white flex flex-col justify-between gap-4">
                      <div className="flex items-center justify-between border-b border-white/12 pb-3">
                        <div className="flex items-center gap-3.5">
                          <span className="w-11 h-11 rounded-full bg-[#FFE600] text-[#111316] font-display font-bold text-lg flex items-center justify-center">
                            K
                          </span>
                          <div>
                            <div className="font-display text-[19px] font-bold">Kuroha · #A8F2</div>
                            <div className="text-sm text-[#34D399] font-medium">● En línea ahora</div>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-2 px-3 py-1 bg-[#1B2332] border border-[#FDBA74]/35 text-sm font-mono-num text-[#FDBA74] chamfer-sm">
                          <Flame className="w-4 h-4" aria-hidden="true" />
                          <span>Racha 7 días</span>
                        </span>
                      </div>

                      {/* Chat Bubble with Heart double-tap reaction */}
                      <div className="self-start max-w-[92%] bg-[#1B2332] border border-white/15 px-5 py-3.5 chamfer-sm space-y-2">
                        <p className="text-[18px] text-white leading-snug">
                          ¡Acabo de abrir el sobre diario que me enviaste! Mira qué cartas me han tocado:
                        </p>
                        <div className="flex items-center gap-2">
                          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#0D111A] border border-[#FB7185]/60 text-sm">
                            <Heart className="w-4 h-4 text-[#FB7185] fill-current" aria-hidden="true" />
                            <span className="font-mono-num font-bold">2</span>
                          </div>
                          <span className="px-2.5 py-1 bg-[#0D111A] border border-white/15 text-sm">
                            🔥 1
                          </span>
                        </div>
                      </div>

                      {/* Opened Daily Pack inside Chat with REAL SCALED CARDS */}
                      <div className="flex-1 bg-[#17202F] border border-[#FFE600]/55 p-4 chamfer-sm flex flex-col justify-between gap-2.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="inline-flex items-center gap-2 text-[#FFE600] font-bold">
                            <Gift className="w-4 h-4" aria-hidden="true" />
                            <span>Sobre diario abierto por Kuroha · 3 cartas</span>
                          </span>
                          <span className="font-mono-num text-xs font-bold text-[#34D399]">VISTO ✓</span>
                        </div>
                        <div className="flex-1 flex items-center justify-center gap-5">
                          <ScaledDeckCard cardId="ddlc-yuri" finishId="holo" serial={18} scale={0.86} />
                          <ScaledDeckCard cardId="ado-single-vivarium" finishId="starlight" serial={4} scale={0.86} />
                          <ScaledDeckCard cardId="ubw-rin" finishId="cosmos-holo" serial={32} scale={0.86} />
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-sm text-[#CBD5E1] pt-2 border-t border-white/10">
                        <span>Doble clic en cualquier mensaje = ❤️ directo</span>
                        <span className="inline-flex items-center gap-1.5 text-[#FFE600] font-semibold">
                          <Send className="w-4 h-4" aria-hidden="true" />
                          <span>P2P en vivo</span>
                        </span>
                      </div>
                    </div>
                  </GameScreenFrame>
                </div>

                {/* Right: Live Trade Table + CTA */}
                <div className="col-span-6 flex flex-col gap-5">
                  <GameScreenFrame
                    tag="MESA DE INTERCAMBIO"
                    title="Salas Privadas por Código + Wishlist"
                    className="flex-1"
                  >
                    <div className="h-full p-6 bg-[#0E131D] text-white flex flex-col justify-between gap-4">
                      <div className="flex items-center justify-between">
                        <span className="font-mono-num text-sm font-bold px-3.5 py-1.5 bg-[#1B2230] border border-[#FFE600]/50 text-[#FFE600] chamfer-sm">
                          SALA #F8K2 · CONECTADA
                        </span>
                        <span className="text-sm text-[#34D399] font-bold">
                          AMBOS LISTOS PARA CONFIRMAR ✓
                        </span>
                      </div>

                      <div className="flex-1 grid grid-cols-[1fr_auto_1fr] items-center gap-5">
                        <div className="h-full bg-[#161D2B] border border-white/15 p-4 flex flex-col items-center justify-center gap-3 chamfer-sm">
                          <span className="font-mono-num text-xs font-bold tracking-wider text-[#CBD5E1]">
                            TÚ OFRECES
                          </span>
                          <ScaledDeckCard cardId="hsr-march-7th" finishId="cosmos-holo" serial={73} scale={1.16} />
                        </div>

                        <div className="w-14 h-14 rounded-full bg-[#FFE600] text-[#111316] flex items-center justify-center text-2xl font-bold shadow-lg">
                          ⇄
                        </div>

                        <div className="h-full bg-[#161D2B] border-2 border-[#FFE600]/70 p-4 flex flex-col items-center justify-center gap-3 chamfer-sm">
                          <span className="font-mono-num text-xs font-bold tracking-wider text-[#FFE600]">
                            RECIBES (WISHLIST!)
                          </span>
                          <ScaledDeckCard cardId="ubw-rin" finishId="starlight" serial={14} scale={1.16} />
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-sm text-[#E2E8F0] pt-2 border-t border-white/12">
                        <span className="inline-flex items-center gap-2 font-medium">
                          <Users className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />
                          <span>Descubre amigos de tus amigos en Recomendados</span>
                        </span>
                        <span className="font-mono-num font-bold text-[#FFE600]">LISTO ✓</span>
                      </div>
                    </div>
                  </GameScreenFrame>

                  <DeckPanel
                    variant="hazard"
                    cut="sm"
                    innerClassName="px-7 py-5 flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="font-display text-[24px] font-bold text-[#111316]">
                        ¿Listo para empezar tu colección?
                      </div>
                      <div className="text-[16px] text-[#111316]/85 font-semibold">
                        Pulsa ESC para volver al título y abrir tu primer sobre gratis.
                      </div>
                    </div>
                    <span className="font-mono-num text-sm font-bold px-4 py-2 bg-[#111316] text-[#FFE600] shrink-0 chamfer-sm">
                      FOLIO · {FOLIO_CURRENT_VERSION}
                    </span>
                  </DeckPanel>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Minimal Footer / Slide Navigator (togglable via H for pure captures) */}
        {!hudHidden && (
          <footer className="relative z-20 h-[72px] px-12 border-t border-[#C5CCD4] bg-[#FFFFFF]/95 flex items-center justify-between gap-6">
            <div className="flex items-center gap-2">
              {SLIDES.map((s, idx) => {
                const isActive = idx === slideIndex;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSlideIndex(idx)}
                    data-testid={`presentation-slide-btn-${idx}`}
                    className={`px-3.5 py-2 font-mono-num text-[13px] font-semibold cursor-pointer border chamfer-sm ${
                      isActive
                        ? 'bg-[#111316] text-[#FFE600] border-[#111316]'
                        : 'bg-[#EEF1F5] text-[#4B5262] border-[#CBD2D9] hover:border-[#111316] hover:text-[#111316]'
                    }`}
                  >
                    {String(idx + 1).padStart(2, '0')} · {s.shortTitle}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={goPrev}
                disabled={slideIndex === 0}
                data-testid="presentation-prev-btn"
                className="px-4 py-2 border border-[#CBD2D9] bg-white text-[#111316] text-xs font-semibold inline-flex items-center gap-1.5 chamfer-sm cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed hover:border-[#111316]"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Anterior</span>
              </button>
              <span className="font-mono-num text-sm font-bold text-[#111316] px-2">
                {String(slideIndex + 1).padStart(2, '0')} / {String(SLIDES.length).padStart(2, '0')}
              </span>
              <button
                type="button"
                onClick={goNext}
                disabled={slideIndex === SLIDES.length - 1}
                data-testid="presentation-next-btn"
                className="px-4 py-2 border border-[#111316] bg-[#FFE600] text-[#111316] text-xs font-semibold inline-flex items-center gap-1.5 chamfer-sm cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed hover:brightness-105"
              >
                <span>Siguiente</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <span className="h-4 w-px bg-[#CBD2D9] mx-1" aria-hidden="true" />

              <button
                type="button"
                onClick={() => setHudHidden(true)}
                data-testid="presentation-hide-hud-btn"
                title="Ocultar barra para capturas limpias (tecla H)"
                className="px-3 py-2 border border-[#CBD2D9] bg-white text-[#4B5262] hover:text-[#111316] hover:border-[#111316] text-xs inline-flex items-center gap-1.5 chamfer-sm cursor-pointer"
              >
                <EyeOff className="w-4 h-4" aria-hidden="true" />
                <span>Ocultar (H)</span>
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                data-testid="presentation-fullscreen-btn"
                title="Pantalla completa (tecla F)"
                className="px-3 py-2 border border-[#CBD2D9] bg-white text-[#4B5262] hover:text-[#111316] hover:border-[#111316] text-xs inline-flex items-center gap-1.5 chamfer-sm cursor-pointer"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Maximize2 className="w-4 h-4" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={handleClose}
                data-testid="presentation-close-btn"
                title="Salir de la presentación (tecla Esc)"
                className="px-3.5 py-2 border border-[#111316] bg-[#111316] text-white hover:text-[#FFE600] text-xs font-semibold inline-flex items-center gap-1.5 chamfer-sm cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                <span>Salir</span>
              </button>
            </div>
          </footer>
        )}
      </div>

      {hudHidden && (
        <button
          type="button"
          onClick={() => setHudHidden(false)}
          aria-label="Mostrar controles de presentación"
          className="fixed bottom-3 right-3 z-[99] w-8 h-8 opacity-0 hover:opacity-80 bg-[#111316] text-[#FFE600] flex items-center justify-center rounded-sm cursor-pointer"
        >
          <Eye className="w-4 h-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};

export default PresentationDeckModal;
