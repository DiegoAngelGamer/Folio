import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, Gift, HelpCircle, Info, RotateCw, Scissors, Sparkles, X } from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { FINISHES, FINISH_MAP, PACKS } from '../data/finishes';
import type {
  FinishId,
  OwnedCardInstance,
  PackSpec,
  PackStackItem,
  PackTokenDrop,
  PackTypeId,
} from '../types/cards';
import { loadCardImage } from '../utils/cardCanvasTexture';
import { getDailyRewardStatus, rollPackOutcome } from '../utils/gameLogic';
import {
  clamp01,
  computeCardSwipePhysics,
  computePackTearingPhase,
  computeTearKinematics,
  getPackBurstProfile,
  isPackOpeningFocusStage,
  type PackBurstPhase,
  type PackRitualStage,
} from '../utils/packPhysics';
import { renderPackFrontCanvas } from '../utils/packWrapperTexture';
import { haptics } from '../utils/haptics';
import { soundEngine } from '../utils/soundEngine';
import { CollectibleCard } from './CollectibleCard';
import { Pack3DWrapperCanvas } from './Pack3DWrapperCanvas';
import {
  ChamferPanel,
  DiamondPips,
  RegistrationMarks,
  TacticalButton,
} from './TacticalUI';

interface PackOpeningStageProps {
  coins: number;
  lastDailyClaim: string;
  dailyStreak: number;
  onClaimDaily: () => void;
  onPackOpened: (pack: PackSpec, cards: OwnedCardInstance[], tokenDrop: PackTokenDrop | null) => void;
  onOpeningChange?: (isOpening: boolean) => void;
  onTokenRevealed?: (token: PackTokenDrop) => void;
  onInspectCard: (card: OwnedCardInstance) => void;
  onPreviewCatalogCard?: (cardId: string, finishId: FinishId) => void;
  onOpenHelp?: () => void;
}

interface ExitingCardFlight {
  item: PackStackItem;
  direction: -1 | 1;
  active: boolean;
}

function PirateCoinSvg({
  variant = 0,
  className = 'w-10 h-10',
}: {
  variant?: number;
  className?: string;
}) {
  const uid = React.useId();
  const gradId = `pirateCoinGrad-${uid}`;
  const innerId = `pirateCoinInner-${uid}`;
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <defs>
        <radialGradient id={gradId} cx="32%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FFFDE4" />
          <stop offset="28%" stopColor="#FFE600" />
          <stop offset="68%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </radialGradient>
        <linearGradient id={innerId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#78350F" />
          <stop offset="50%" stopColor="#B45309" />
          <stop offset="100%" stopColor="#451A03" />
        </linearGradient>
      </defs>
      {/* Milled coin outer rim */}
      <circle cx="32" cy="32" r="30" fill={`url(#${gradId})`} stroke="#78350F" strokeWidth="2" />
      <circle
        cx="32"
        cy="32"
        r="25"
        fill="none"
        stroke="#FEF3C7"
        strokeWidth="1.5"
        strokeDasharray="3 2.5"
        opacity="0.85"
      />
      <circle cx="32" cy="32" r="21" fill={`url(#${innerId})`} opacity="0.22" />

      {variant % 3 === 0 ? (
        /* Embossed Pirate Skull & Crossed Sabers Doubloon */
        <g fill="#FFFBEB" stroke="#78350F" strokeWidth="1.2" strokeLinejoin="round">
          <path d="M18 44 L46 20 M21 20 L43 44" stroke="#FEF08A" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="32" cy="28" r="9.5" fill="#FFFBEB" />
          <rect x="27" y="34" width="10" height="6" rx="1.5" fill="#FFFBEB" />
          <circle cx="28.5" cy="27.5" r="2" fill="#78350F" stroke="none" />
          <circle cx="35.5" cy="27.5" r="2" fill="#78350F" stroke="none" />
          <path d="M30 37 v3 M32 37 v3 M34 37 v3" stroke="#78350F" strokeWidth="1.2" />
        </g>
      ) : variant % 3 === 1 ? (
        /* Embossed Pirate Crowned Compass Star */
        <g>
          <polygon
            points="32,12 36,26 50,32 36,38 32,52 28,38 14,32 28,26"
            fill="#FFFBEB"
            stroke="#78350F"
            strokeWidth="1.4"
          />
          <circle cx="32" cy="32" r="5" fill="#F59E0B" stroke="#78350F" strokeWidth="1.4" />
        </g>
      ) : (
        /* Embossed Royal Dubloon "F" Emblem */
        <g>
          <path
            d="M20 20 L25 14 L32 19 L39 14 L44 20 Z"
            fill="#FEF08A"
            stroke="#78350F"
            strokeWidth="1.2"
          />
          <path
            d="M25 24 H40 V29 H30.5 V32.5 H38 V37.5 H30.5 V46 H25 Z"
            fill="#FFFBEB"
            stroke="#78350F"
            strokeWidth="1.3"
          />
        </g>
      )}
    </svg>
  );
}

const BURST_COIN_SPECS = Array.from({ length: 22 }, (_, i) => {
  const angle = (i / 22) * Math.PI * 2 + (i % 2) * 0.18;
  const dist = 190 + (i % 4) * 75;
  return {
    id: i,
    tx: Math.round(Math.cos(angle) * dist),
    ty: Math.round(Math.sin(angle) * dist * 0.72 - 45),
    rot: (i % 2 === 0 ? 1 : -1) * (280 + (i % 5) * 90),
    dur: 1.7 + (i % 4) * 0.28,
    delay: (i % 6) * 0.14,
    size: 28 + (i % 4) * 9,
  };
});

const RAIN_COIN_SPECS = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  leftPct: ((i * 37 + 7) % 94) + 3,
  drift: ((i % 5) - 2) * 26,
  rot: (i % 2 === 0 ? 1 : -1) * (260 + (i % 4) * 85),
  dur: 2.3 + (i % 5) * 0.38,
  delay: (i % 7) * 0.22,
  size: 26 + (i % 4) * 8,
}));

const GLINT_SPECS = [
  { top: '16%', left: '18%', dur: 1.5, delay: 0.1, size: 22 },
  { top: '22%', left: '80%', dur: 1.8, delay: 0.35, size: 26 },
  { top: '38%', left: '12%', dur: 1.6, delay: 0.5, size: 18 },
  { top: '42%', left: '88%', dur: 2.0, delay: 0.2, size: 24 },
  { top: '66%', left: '20%', dur: 1.7, delay: 0.45, size: 20 },
  { top: '70%', left: '82%', dur: 1.9, delay: 0.15, size: 24 },
  { top: '14%', left: '52%', dur: 1.4, delay: 0.6, size: 18 },
  { top: '82%', left: '48%', dur: 2.1, delay: 0.3, size: 20 },
];

function PirateTokenGrandReveal({
  token,
  onClose,
}: {
  token: PackTokenDrop;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pirate-token-grand-title"
      data-testid="pirate-token-grand-reveal"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden px-4 py-6"
      style={{
        background:
          'radial-gradient(circle at 50% 48%, rgba(120, 68, 6, 0.94) 0%, rgba(36, 22, 5, 0.96) 48%, rgba(9, 10, 14, 0.98) 100%)',
      }}
    >
      {/* Layer 1: Dual rotating 24k golden sunburst god-rays */}
      <div
        aria-hidden="true"
        className="animate-pirate-sunburst pointer-events-none absolute left-1/2 top-1/2 w-[155vmax] h-[155vmax] opacity-45"
        style={{
          background:
            'repeating-conic-gradient(from 0deg, rgba(255, 230, 0, 0.42) 0deg 8deg, transparent 8deg 24deg)',
        }}
      />
      <div
        aria-hidden="true"
        className="animate-pirate-sunburst-reverse pointer-events-none absolute left-1/2 top-1/2 w-[140vmax] h-[140vmax] opacity-35"
        style={{
          background:
            'repeating-conic-gradient(from 12deg, rgba(245, 158, 11, 0.45) 0deg 5deg, transparent 5deg 30deg)',
        }}
      />

      {/* Layer 2: Triple expanding golden shockwaves */}
      <div
        aria-hidden="true"
        className="animate-pirate-ring pointer-events-none absolute left-1/2 top-1/2 w-[260px] h-[260px] rounded-full border-4 border-[#FFE600]"
      />
      <div
        aria-hidden="true"
        className="animate-pirate-ring pointer-events-none absolute left-1/2 top-1/2 w-[260px] h-[260px] rounded-full border-2 border-[#FEF08A]"
        style={{ animationDelay: '0.45s' }}
      />
      <div
        aria-hidden="true"
        className="animate-pirate-ring pointer-events-none absolute left-1/2 top-1/2 w-[260px] h-[260px] rounded-full border-2 border-[#F59E0B]"
        style={{ animationDelay: '0.9s' }}
      />

      {/* Layer 3: Cascading Pirate Doubloon Rain across full viewport */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {RAIN_COIN_SPECS.map((c) => (
          <div
            key={`rain-${c.id}`}
            className="animate-pirate-coin-rain absolute top-0 will-change-transform"
            style={
              {
                left: `${c.leftPct}%`,
                width: `${c.size}px`,
                height: `${c.size}px`,
                '--drift': `${c.drift}px`,
                '--rot': `${c.rot}deg`,
                '--dur': `${c.dur}s`,
                '--delay': `${c.delay}s`,
              } as React.CSSProperties
            }
          >
            <PirateCoinSvg variant={c.id} className="w-full h-full drop-shadow-[0_6px_12px_rgba(245,158,11,0.55)]" />
          </div>
        ))}
      </div>

      {/* Layer 4: Radial Gold Coin Fountain erupting from center */}
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2">
        {BURST_COIN_SPECS.map((c) => (
          <div
            key={`burst-${c.id}`}
            className="animate-pirate-coin-burst absolute -translate-x-1/2 -translate-y-1/2 will-change-transform"
            style={
              {
                width: `${c.size}px`,
                height: `${c.size}px`,
                '--tx': `${c.tx}px`,
                '--ty': `${c.ty}px`,
                '--rot': `${c.rot}deg`,
                '--dur': `${c.dur}s`,
                '--delay': `${c.delay}s`,
              } as React.CSSProperties
            }
          >
            <PirateCoinSvg variant={c.id + 1} className="w-full h-full drop-shadow-[0_8px_16px_rgba(255,230,0,0.65)]" />
          </div>
        ))}
      </div>

      {/* Layer 5: Crisp diamond golden star glints */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {GLINT_SPECS.map((g, idx) => (
          <svg
            key={`glint-${idx}`}
            viewBox="0 0 24 24"
            className="animate-pirate-glint absolute text-[#FFFDE4] drop-shadow-[0_0_12px_rgba(255,230,0,0.95)]"
            style={
              {
                top: g.top,
                left: g.left,
                width: `${g.size}px`,
                height: `${g.size}px`,
                '--dur': `${g.dur}s`,
                '--delay': `${g.delay}s`,
              } as React.CSSProperties
            }
          >
            <path fill="currentColor" d="M12 0 L14.8 9.2 L24 12 L14.8 14.8 L12 24 L9.2 14.8 L0 12 L9.2 9.2 Z" />
          </svg>
        ))}
      </div>

      {/* Layer 6: Central Gilded Showcase & Monumental Headline */}
      <div className="animate-pirate-gold-burst relative z-10 w-full max-w-4xl flex flex-col items-center text-center gap-6">
        {/* Gilded Ornamental Top Divider */}
        <div className="flex items-center justify-center gap-3 w-full max-w-lg" aria-hidden="true">
          <span className="h-[2px] flex-1 bg-gradient-to-r from-transparent via-[#FFE600] to-[#FFFBEB]" />
          <PirateCoinSvg variant={0} className="w-8 h-8 drop-shadow-[0_0_12px_rgba(255,230,0,0.85)]" />
          <PirateCoinSvg variant={2} className="w-10 h-10 drop-shadow-[0_0_16px_rgba(255,230,0,0.95)]" />
          <PirateCoinSvg variant={1} className="w-8 h-8 drop-shadow-[0_0_12px_rgba(255,230,0,0.85)]" />
          <span className="h-[2px] flex-1 bg-gradient-to-l from-transparent via-[#FFE600] to-[#FFFBEB]" />
        </div>

        {/* Monumental Pompous Gold Headline */}
        <div className="relative px-4 py-2 overflow-hidden">
          <div
            aria-hidden="true"
            className="animate-pirate-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#FFFBEB]/45 to-transparent"
          />
          <h2
            id="pirate-token-grand-title"
            className="font-display font-extrabold uppercase tracking-[0.06em] leading-[1.02] text-balance drop-shadow-[0_6px_24px_rgba(0,0,0,0.9)]"
          >
            <span className="block text-xl sm:text-3xl md:text-4xl tracking-[0.22em] text-[#FEF3C7] mb-2">
              HAS ENCONTRADO
            </span>
            <span
              className="block text-3xl sm:text-5xl md:text-6xl bg-clip-text text-transparent"
              style={{
                backgroundImage:
                  'linear-gradient(180deg, #FFFDF0 0%, #FFE600 42%, #F59E0B 78%, #FFF3B0 100%)',
                WebkitTextStroke: '1px rgba(120, 53, 15, 0.65)',
              }}
            >
              ACCESO A LA TIENDA PIRATA
            </span>
          </h2>
        </div>

        {/* Central Levitating Golden Token Crest */}
        <div className="relative flex items-center justify-center my-1">
          <div
            aria-hidden="true"
            className="absolute w-56 h-56 sm:w-64 sm:h-64 rounded-full blur-2xl opacity-75"
            style={{
              background:
                'radial-gradient(circle, rgba(255,230,0,0.9) 0%, rgba(245,158,11,0.55) 45%, transparent 75%)',
            }}
          />
          <div
            aria-hidden="true"
            className="animate-pirate-sunburst absolute w-56 h-56 sm:w-64 sm:h-64 rounded-full border-2 border-dashed border-[#FFE600]/65"
          />
          <div className="animate-pirate-crest-float relative z-10 w-44 h-44 sm:w-52 sm:h-52 flex items-center justify-center">
            <img
              src={token.imageUrl}
              alt={token.name}
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-full h-full object-contain drop-shadow-[0_18px_38px_rgba(255,215,0,0.75)]"
            />
          </div>
        </div>

        {/* Gilded Loot Summary & Action */}
        <div className="chamfer-md border-2 border-[#FFE600] bg-gradient-to-b from-[#2A1B06]/95 to-[#120D04]/95 px-6 py-4 sm:px-9 sm:py-5 shadow-[0_20px_50px_rgba(245,158,11,0.45)] space-y-3 max-w-xl w-full">
          <p className="font-mono-num text-sm sm:text-base font-bold tracking-[0.2em] text-[#FFE600]">
            PIRATE SHOP ACCESS · [ T O K E N ]
          </p>
          <p className="text-sm sm:text-base text-[#FEF3C7]">
            Botín dorado recuperado:{' '}
            <strong className="font-mono-num text-[#FFE600] text-lg sm:text-xl">
              +{token.refundCoins} monedas devueltas
            </strong>
          </p>
          <div className="pt-1 flex justify-center">
            <button
              type="button"
              onClick={onClose}
              data-testid="pirate-token-collect-btn"
              className="chamfer-btn tactical-sweep px-8 py-3 bg-gradient-to-b from-[#FFF176] via-[#FFE600] to-[#F59E0B] text-[#1D1202] font-display font-extrabold text-sm sm:text-base tracking-wide border border-[#FFFBEB] shadow-[0_10px_28px_rgba(255,230,0,0.45)] hover:brightness-105 cursor-pointer whitespace-nowrap"
            >
              ¡Recoger botín dorado!
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function PirateTokenCard({ token, compact = false }: { token: PackTokenDrop; compact?: boolean }) {
  return (
    <div
      data-testid={compact ? 'summary-pirate-token' : 'stack-pirate-token'}
      className={`relative select-none overflow-hidden rounded-[6px] border-2 border-[#FFE600] bg-gradient-to-br from-[#342207] via-[#171208] to-[#3B2606] flex flex-col items-center justify-between text-center shadow-[0_20px_48px_rgba(245,158,11,0.48)] ${
        compact ? 'w-[176px] p-3' : 'w-[260px] p-4'
      } aspect-[63/88]`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 42%, rgba(255,230,0,0.34), transparent 65%), linear-gradient(125deg, transparent 22%, rgba(255,248,180,0.35) 48%, transparent 74%)',
        }}
      />
      <div className="relative z-10 w-full flex items-center justify-between text-[10px] font-mono-num uppercase tracking-[0.14em] text-[#FFE600] font-bold">
        <span>TIENDA PIRATA</span>
        <span>TOKEN</span>
      </div>

      {!compact && (
        <div className="relative z-10 w-full bg-gradient-to-r from-transparent via-[#FFE600]/20 to-transparent border-y border-[#FFE600]/45 py-1 px-1">
          <p className="text-[9.5px] font-display font-extrabold uppercase tracking-[0.12em] text-[#FFFBEB] leading-tight">
            HAS ENCONTRADO
          </p>
          <p className="text-[11px] font-display font-extrabold uppercase tracking-[0.06em] text-[#FFE600] leading-tight">
            ACCESO A LA TIENDA PIRATA
          </p>
        </div>
      )}

      <div className="relative z-10 flex-1 flex items-center justify-center w-full">
        <div className="relative flex items-center justify-center">
          <div
            aria-hidden="true"
            className={`absolute rounded-full bg-[#FFE600]/30 blur-xl ${
              compact ? 'w-20 h-20' : 'w-32 h-32'
            }`}
          />
          <img
            src={token.imageUrl}
            alt={token.name}
            referrerPolicy="no-referrer"
            draggable={false}
            className={`relative object-contain drop-shadow-[0_12px_26px_rgba(255,215,0,0.65)] ${
              compact ? 'w-24 h-24' : 'w-32 h-32'
            }`}
          />
        </div>
      </div>

      <div className="relative z-10 w-full space-y-1 border-t border-[#FFE600]/40 pt-2">
        <p className={`font-display font-bold tracking-tight text-white leading-tight ${compact ? 'text-xs' : 'text-sm'}`}>
          Pirate Shop Access
        </p>
        <p className={`font-mono-num font-bold tracking-[0.18em] text-[#FFE600] ${compact ? 'text-[10px]' : 'text-xs'}`}>
          [ T O K E N ]
        </p>
        <p className={`font-mono-num text-[#FEF08A] font-semibold ${compact ? 'text-[10px]' : 'text-[11px]'}`}>
          +{token.refundCoins} monedas devueltas
        </p>
      </div>
    </div>
  );
}

const PACK_FEATURED_IDS: Record<PackTypeId, string[]> = {
  standard: ['xb-pyra', 'ddlc-monika', 'aa-phoenix', 'uma-special-week', 'xc3-mio', 'aa-maya'],
  collector: ['xb-pneuma', 'ddlc-monika-e', 'aa-edgeworth', 'xc3-noah', 'ddlc-yuri-e', 'aa-godot'],
  aegis: ['xb-pyra', 'xb-mythra', 'xc3-rex-fr', 'xb-pneuma', 'xc3-mio', 'xb-jin'],
  ddlc: ['ddlc-club', 'ddlc-sx4-monika', 'ddlc-sx4-sayori', 'ddlc-monika-e', 'ddlc-yuri-e', 'ddlc-sx4-yuri'],
  'ace-attorney': ['aa-phoenix', 'aa-edgeworth', 'aa-ryunosuke', 'aa-godot', 'aa-sholmes', 'aa-maya'],
  hsr: ['hsr-acheron-nihilidad', 'hsr-firefly-e', 'hsr-kafka', 'hsr-acheron', 'hsr-phainon', 'hsr-castorice'],
  ado: ['ado-grito-cobalto', 'ado-jaula-foco', 'ado-concierto-estelar', 'ado-comandante-rosa', 'ado-lirio-rosa', 'ado-patient-a'],
  umamusume: ['uma-eishin-flash', 'uma-mihono-bourbon', 'uma-mejiro-ramonu', 'uma-orfevre', 'uma-kitasan-black', 'uma-progenitors-guides'],
  pokemon: ['pk-charizard-151', 'pk-umbreon-vmax', 'pk-pika-mario', 'pk-rayquaza-v', 'pk-clodsire-pocket', 'pk-groudon-paradox'],
};

const TIER_ORDER = ['Estándar', 'Especial', 'Rara', 'Ultra Rara', 'Mítica'] as const;

function computePackTierOdds(minOrder: number, rarityBoost: number): Record<string, number> {
  const pool = FINISHES.filter((f) => f.order >= minOrder);
  const weights = pool.map((f) => {
    if (f.id === 'lenticular') {
      return f.weight * (1 + Math.max(0, rarityBoost - 1) * 0.2);
    }
    const boostFactor = f.order >= 9 ? Math.pow(rarityBoost, (f.order - 8) * 0.14) : 1;
    return f.weight * boostFactor;
  });
  const total = weights.reduce((s, w) => s + w, 0) || 1;
  const byTier: Record<string, number> = {
    Estándar: 0,
    Especial: 0,
    Rara: 0,
    'Ultra Rara': 0,
    Mítica: 0,
  };
  pool.forEach((f, idx) => {
    byTier[f.tier] = (byTier[f.tier] ?? 0) + (weights[idx] / total) * 100;
  });
  return byTier;
}

function PackMiniFoilCanvas({ pack }: { pack: PackSpec }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const src = renderPackFrontCanvas(pack);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
  }, [pack]);

  return (
    <canvas
      ref={canvasRef}
      width={256}
      height={384}
      aria-label={`Diseño metálico del ${pack.name}`}
      className="w-full h-full object-cover"
    />
  );
}

const INITIAL_BURST_PHASE: PackBurstPhase = {
  hitstopActive: false,
  slitFlashT: 0,
  capFlyT: 0,
  wrapperDropT: 0,
  cardsRiseT: 0,
  isComplete: false,
};

export function PackOpeningStage({
  coins,
  lastDailyClaim,
  dailyStreak,
  onClaimDaily,
  onPackOpened,
  onOpeningChange,
  onTokenRevealed,
  onInspectCard,
  onPreviewCatalogCard,
  onOpenHelp,
}: PackOpeningStageProps) {
  const [selectedPackId, setSelectedPackId] = useState<PackTypeId>('standard');
  const [packCategoryFilter, setPackCategoryFilter] = useState<'all' | 'base' | 'series'>('all');
  const [bannerTilt, setBannerTilt] = useState<{ rx: number; ry: number; lx: number } | null>(null);
  const [selectPanelMode, setSelectPanelMode] = useState<'none' | 'preview' | 'details'>('none');

  const [stage, setStage] = useState<PackRitualStage>('select');
  const isPackOpening = isPackOpeningFocusStage(stage);
  const [packFlipped, setPackFlipped] = useState(false);
  const [packTilt, setPackTilt] = useState({ x: 0, y: 0 });
  const [packDragRotY, setPackDragRotY] = useState(0);
  const [tearProgress, setTearProgress] = useState(0); // 0..100
  const [tearDirection, setTearDirection] = useState<1 | -1>(1);
  const [tremorIntensity, setTremorIntensity] = useState(0);
  const [burstPhase, setBurstPhase] = useState<PackBurstPhase>(INITIAL_BURST_PHASE);

  const [pendingItems, setPendingItems] = useState<PackStackItem[]>([]);
  const [stackIndex, setStackIndex] = useState(0);
  const [cardDragX, setCardDragX] = useState(0);
  const [exitingFlight, setExitingFlight] = useState<ExitingCardFlight | null>(null);
  const [revealPulseKey, setRevealPulseKey] = useState(0);
  const [celebratingToken, setCelebratingToken] = useState<PackTokenDrop | null>(null);
  const tokenAnnouncedRef = useRef(false);

  const tearDraggingRef = useRef<{
    active: boolean;
    startX: number;
    lastX: number;
    lastTime: number;
    lastCrinkleX: number;
    velocityX: number;
    direction: (1 | -1) | null;
  }>({
    active: false,
    startX: 0,
    lastX: 0,
    lastTime: 0,
    lastCrinkleX: 0,
    velocityX: 0,
    direction: null,
  });

  const bodyOrbitRef = useRef<{ active: boolean; startX: number }>({
    active: false,
    startX: 0,
  });

  const cardDragRef = useRef<{
    active: boolean;
    startX: number;
    lastX: number;
    lastTime: number;
    velocityX: number;
  }>({
    active: false,
    startX: 0,
    lastX: 0,
    lastTime: 0,
    velocityX: 0,
  });

  const humPlayedRef = useRef(false);
  const tearSpringRafRef = useRef<number>(0);
  const burstRafRef = useRef<number>(0);
  const exitTimeoutRef = useRef<number>(0);

  const selectedPack = PACKS.find((p) => p.id === selectedPackId) ?? PACKS[0];
  const dailyStatus = useMemo(
    () => getDailyRewardStatus(lastDailyClaim, dailyStreak),
    [lastDailyClaim, dailyStreak]
  );

  const pendingCards = useMemo(
    () =>
      pendingItems
        .filter((it): it is { kind: 'card'; card: OwnedCardInstance } => it.kind === 'card')
        .map((it) => it.card),
    [pendingItems]
  );

  const pendingToken = useMemo(
    () =>
      pendingItems.find((it): it is { kind: 'token'; token: PackTokenDrop } => it.kind === 'token')
        ?.token ?? null,
    [pendingItems]
  );

  // Highest rarity card in current pack drives light leak, tremor, and burst scale
  const topCardInPack = pendingCards[pendingCards.length - 1];
  const topFinish = topCardInPack ? FINISH_MAP[topCardInPack.finishId] : FINISH_MAP.matte;
  const isHeavyPull = topFinish.order >= 13;
  const burstProfile = useMemo(() => getPackBurstProfile(topFinish.tier), [topFinish.tier]);

  // Sync pack-opening focus mode with parent shell and reset on unmount
  useEffect(() => {
    onOpeningChange?.(isPackOpening);
  }, [isPackOpening, onOpeningChange]);

  useEffect(() => {
    return () => {
      onOpeningChange?.(false);
    };
  }, [onOpeningChange]);

  // Cleanup active RAFs/timers on unmount
  useEffect(() => {
    return () => {
      cancelAnimationFrame(tearSpringRafRef.current);
      cancelAnimationFrame(burstRafRef.current);
      clearTimeout(exitTimeoutRef.current);
    };
  }, []);

  const beginPackRitual = (pack: PackSpec) => {
    if (coins < pack.cost) return;
    cancelAnimationFrame(tearSpringRafRef.current);
    cancelAnimationFrame(burstRafRef.current);
    clearTimeout(exitTimeoutRef.current);

    const outcome = rollPackOutcome(pack.id);
    outcome.cards.forEach((inst) => {
      const def = CARD_MAP[inst.cardId];
      if (def?.imageUrl) {
        loadCardImage(def.imageUrl, () => {}, undefined, 'preview');
      }
    });
    if (outcome.tokenDrop && typeof Image !== 'undefined') {
      const img = new Image();
      img.src = outcome.tokenDrop.imageUrl;
    }

    setSelectedPackId(pack.id);
    setPendingItems(outcome.stackItems);
    tokenAnnouncedRef.current = false;
    setCelebratingToken(null);
    setTearProgress(0);
    setTearDirection(1);
    setTremorIntensity(0);
    setPackFlipped(false);
    setPackDragRotY(0);
    setBurstPhase(INITIAL_BURST_PHASE);
    setStackIndex(0);
    setCardDragX(0);
    setExitingFlight(null);
    setRevealPulseKey(0);
    humPlayedRef.current = false;
    onOpeningChange?.(true);
    setStage('ready');
    onPackOpened(pack, outcome.cards, outcome.tokenDrop);
  };

  const completeTear = useCallback(() => {
    if (stage !== 'ready') return;
    cancelAnimationFrame(tearSpringRafRef.current);
    tearDraggingRef.current.active = false;
    soundEngine.playFoilTear();
    setTearProgress(100);
    setTremorIntensity(0);
    setStage('tearing');

    const startTime = performance.now();
    let snapSoundPlayed = false;
    let riseSoundPlayed = false;

    const stepBurst = (now: number) => {
      const elapsed = now - startTime;
      const phase = computePackTearingPhase(elapsed, burstProfile);
      setBurstPhase(phase);

      if (!phase.hitstopActive && !snapSoundPlayed) {
        snapSoundPlayed = true;
        soundEngine.playSnapImpact(topFinish.tier);
      }
      if (phase.cardsRiseT > 0.08 && !riseSoundPlayed) {
        riseSoundPlayed = true;
        soundEngine.playCardsRise();
      }

      if (phase.isComplete) {
        setStage('stack');
        setRevealPulseKey((k) => k + 1);
        const firstItem = pendingItems[0];
        if (firstItem) {
          soundEngine.playCardSnap();
          if (firstItem.kind === 'token') {
            soundEngine.playRarityChime('Ultra Rara');
          } else {
            soundEngine.playRarityChime(FINISH_MAP[firstItem.card.finishId].tier);
            if (firstItem.card.finishId === 'lenticular') {
              soundEngine.playLenticularShimmer();
            }
          }
        }
        return;
      }
      burstRafRef.current = requestAnimationFrame(stepBurst);
    };

    burstRafRef.current = requestAnimationFrame(stepBurst);
  }, [stage, burstProfile, topFinish.tier, pendingItems]);

  // Smooth spring return if user releases tear strip before snap threshold
  const springBackTear = (startPct: number) => {
    cancelAnimationFrame(tearSpringRafRef.current);
    let current = startPct;
    const step = () => {
      current *= 0.8;
      if (current < 0.8) {
        setTearProgress(0);
        setTearDirection(1);
        setTremorIntensity(0);
        return;
      }
      setTearProgress(current);
      setTremorIntensity((t) => t * 0.78);
      tearSpringRafRef.current = requestAnimationFrame(step);
    };
    tearSpringRafRef.current = requestAnimationFrame(step);
  };

  const handlePackHoverMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    setPackTilt({
      x: -ny * 20,
      y: nx * 24,
    });
    if (bodyOrbitRef.current.active) {
      const dx = e.clientX - bodyOrbitRef.current.startX;
      setPackDragRotY(Math.max(-145, Math.min(145, dx * 0.65)));
    }
  };

  const handleBodyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stage !== 'ready') return;
    bodyOrbitRef.current = { active: true, startX: e.clientX };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleBodyPointerUp = () => {
    if (!bodyOrbitRef.current.active) return;
    bodyOrbitRef.current.active = false;
    if (Math.abs(packDragRotY) > 105) {
      setPackFlipped((f) => !f);
      haptics.flip();
      soundEngine.playUiSwitch('flip');
    }
    setPackDragRotY(0);
  };

  const handleTearDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stage !== 'ready') return;
    e.stopPropagation();
    cancelAnimationFrame(tearSpringRafRef.current);
    e.currentTarget.setPointerCapture(e.pointerId);
    const now = performance.now();
    tearDraggingRef.current = {
      active: true,
      startX: e.clientX,
      lastX: e.clientX,
      lastTime: now,
      lastCrinkleX: e.clientX,
      velocityX: 0,
      direction: null,
    };
    soundEngine.playFoilCrinkle(0.65);
  };

  const handleTearMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!tearDraggingRef.current.active || stage !== 'ready') return;
    e.stopPropagation();
    const now = performance.now();
    const dt = Math.max(8, now - tearDraggingRef.current.lastTime);
    const vel = (e.clientX - tearDraggingRef.current.lastX) / dt;
    tearDraggingRef.current.lastX = e.clientX;
    tearDraggingRef.current.lastTime = now;
    tearDraggingRef.current.velocityX = vel;

    const stripWidth = Math.max(160, e.currentTarget.getBoundingClientRect().width - 28);
    const rawDeltaX = e.clientX - tearDraggingRef.current.startX;

    if (tearDraggingRef.current.direction === null && Math.abs(rawDeltaX) >= 4) {
      const lockedDir: 1 | -1 = rawDeltaX < 0 ? -1 : 1;
      tearDraggingRef.current.direction = lockedDir;
      setTearDirection(lockedDir);
    } else if (
      tearDraggingRef.current.direction !== null &&
      rawDeltaX * tearDraggingRef.current.direction < -8 &&
      tearProgress < 10
    ) {
      const flippedDir: 1 | -1 = rawDeltaX < 0 ? -1 : 1;
      tearDraggingRef.current.direction = flippedDir;
      setTearDirection(flippedDir);
    }

    const kin = computeTearKinematics({
      deltaX: rawDeltaX,
      stripWidth,
      velocityX: vel,
      prevProgress: tearProgress,
      isHeavyPull,
      tearDirection: tearDraggingRef.current.direction ?? undefined,
    });

    setTearProgress(kin.progress);
    setTremorIntensity(kin.tremorIntensity);

    if (Math.abs(e.clientX - tearDraggingRef.current.lastCrinkleX) > 16) {
      tearDraggingRef.current.lastCrinkleX = e.clientX;
      haptics.cardTearTick();
      soundEngine.playFoilCrinkle(kin.progress / 100);
    }

    if (kin.progress >= 26 && !humPlayedRef.current) {
      humPlayedRef.current = true;
      soundEngine.playLightHum(isHeavyPull);
    }

    if (kin.shouldSnapOpen) {
      completeTear();
    }
  };

  const handleTearUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!tearDraggingRef.current.active || stage !== 'ready') return;
    e.stopPropagation();
    tearDraggingRef.current.active = false;
    const dir = tearDraggingRef.current.direction ?? tearDirection;
    const directionalVel = tearDraggingRef.current.velocityX * dir;
    if (tearProgress >= 66 || (tearProgress >= 48 && directionalVel > 0.45)) {
      completeTear();
    } else {
      springBackTear(tearProgress);
    }
  };

  const advanceStackCard = useCallback(
    (direction: -1 | 1 = 1, velocityNorm = 0.65) => {
      if (stage !== 'stack') return;
      const current = pendingItems[stackIndex];
      if (!current) return;

      clearTimeout(exitTimeoutRef.current);
      setExitingFlight({ item: current, direction, active: false });
      requestAnimationFrame(() => {
        setExitingFlight((prev) => (prev ? { ...prev, active: true } : null));
      });
      exitTimeoutRef.current = window.setTimeout(() => {
        setExitingFlight(null);
      }, 240);

      haptics.cardFling();
      soundEngine.playCardFling(velocityNorm, direction);
      setCardDragX(0);

      if (stackIndex + 1 >= pendingItems.length) {
        soundEngine.playRarityChime(topFinish.tier);
        onOpeningChange?.(false);
        setStage('summary');
      } else {
        const nextItem = pendingItems[stackIndex + 1];
        setStackIndex((i) => i + 1);
        setRevealPulseKey((k) => k + 1);
        soundEngine.playCardSnap();
        if (nextItem) {
          if (nextItem.kind === 'token') {
            soundEngine.playRarityChime('Mítica');
          } else {
            soundEngine.playRarityChime(FINISH_MAP[nextItem.card.finishId].tier);
            if (nextItem.card.finishId === 'lenticular') {
              soundEngine.playLenticularShimmer();
            }
          }
        }
      }
    },
    [stage, pendingItems, stackIndex, topFinish.tier, onOpeningChange]
  );

  const revealRemainingCards = () => {
    if (stage !== 'stack') return;
    if (pendingToken && !tokenAnnouncedRef.current) {
      tokenAnnouncedRef.current = true;
      soundEngine.playPirateTokenFanfare();
      setCelebratingToken(pendingToken);
      onTokenRevealed?.(pendingToken);
    }
    soundEngine.playCardsRise();
    soundEngine.playRarityChime(topFinish.tier);
    setCardDragX(0);
    setExitingFlight(null);
    onOpeningChange?.(false);
    setStage('summary');
  };

  // Keyboard shortcuts during ready & stack rituals
  useEffect(() => {
    if ((stage !== 'ready' && stage !== 'stack') || celebratingToken) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'BUTTON')) {
        return;
      }
      if (stage === 'ready' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        completeTear();
      } else if (stage === 'stack' && (e.key === 'ArrowRight' || e.key === ' ')) {
        e.preventDefault();
        advanceStackCard(1, 0.75);
      } else if (stage === 'stack' && e.key === 'ArrowLeft') {
        e.preventDefault();
        advanceStackCard(-1, 0.75);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, celebratingToken, completeTear, advanceStackCard]);

  const handleTopCardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const now = performance.now();
    cardDragRef.current = {
      active: true,
      startX: e.clientX,
      lastX: e.clientX,
      lastTime: now,
      velocityX: 0,
    };
  };

  const handleTopCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cardDragRef.current.active) return;
    const now = performance.now();
    const dt = Math.max(8, now - cardDragRef.current.lastTime);
    cardDragRef.current.velocityX = (e.clientX - cardDragRef.current.lastX) / dt;
    cardDragRef.current.lastX = e.clientX;
    cardDragRef.current.lastTime = now;
    setCardDragX(e.clientX - cardDragRef.current.startX);
  };

  const handleTopCardPointerUp = () => {
    if (!cardDragRef.current.active) return;
    cardDragRef.current.active = false;
    const swipe = computeCardSwipePhysics(cardDragX, cardDragRef.current.velocityX, 88);
    if (swipe.shouldCommit) {
      advanceStackCard(
        swipe.commitDirection,
        Math.max(0.55, Math.abs(cardDragRef.current.velocityX) * 1.15)
      );
    } else {
      setCardDragX(0);
    }
  };

  const currentTopItem = pendingItems[stackIndex] ?? null;
  const currentTopCard = currentTopItem?.kind === 'card' ? currentTopItem.card : null;
  const currentTopFinish = currentTopCard ? FINISH_MAP[currentTopCard.finishId] : null;
  const swipePhysics = computeCardSwipePhysics(cardDragX, 0, 88);
  const upcomingStack = pendingItems.slice(stackIndex + 1, stackIndex + 4);
  const revealedItems = stage === 'summary' ? pendingItems : pendingItems.slice(0, stackIndex);

  useEffect(() => {
    if (stage === 'stack' && currentTopItem?.kind === 'token' && !tokenAnnouncedRef.current) {
      tokenAnnouncedRef.current = true;
      soundEngine.playPirateTokenFanfare();
      setCelebratingToken(currentTopItem.token);
      onTokenRevealed?.(currentTopItem.token);
    }
  }, [stage, currentTopItem, onTokenRevealed]);

  const bestSummaryCard = useMemo(() => {
    if (pendingCards.length === 0) return null;
    return pendingCards.reduce((best, c) =>
      FINISH_MAP[c.finishId].order > FINISH_MAP[best.finishId].order ? c : best
    );
  }, [pendingCards]);

  const totalPackValue = useMemo(
    () => pendingCards.reduce((sum, c) => sum + FINISH_MAP[c.finishId].sellValue, 0),
    [pendingCards]
  );

  const stageTremorActive =
    (stage === 'ready' && tremorIntensity > 0.35 && isHeavyPull) ||
    (stage === 'tearing' && burstPhase.hitstopActive && isHeavyPull);

  const spotlightOpacity =
    stage === 'tearing' ? burstProfile.spotlightDim * (1 - burstPhase.wrapperDropT * 0.45) : 0;

  const selectedPackTierPips =
    selectedPack.id === 'aegis'
      ? 5
      : selectedPack.id === 'ddlc' ||
        selectedPack.id === 'ace-attorney' ||
        selectedPack.id === 'hsr' ||
        selectedPack.id === 'ado' ||
        selectedPack.id === 'umamusume' ||
        selectedPack.id === 'pokemon'
      ? 4
      : selectedPack.id === 'collector'
      ? 3
      : 2;

  const selectedFeaturedCards = useMemo(() => {
    const ids = PACK_FEATURED_IDS[selectedPack.id] ?? PACK_FEATURED_IDS.standard;
    return ids.map((id) => CARD_MAP[id]).filter((c): c is NonNullable<typeof c> => Boolean(c));
  }, [selectedPack.id]);

  const preloadPackFeaturedPreviews = useCallback((packId: PackTypeId) => {
    const ids = PACK_FEATURED_IDS[packId] ?? [];
    ids.forEach((id) => {
      const url = CARD_MAP[id]?.imageUrl;
      if (url) {
        loadCardImage(url, () => {}, undefined, 'preview');
      }
    });
  }, []);

  useEffect(() => {
    preloadPackFeaturedPreviews(selectedPack.id);
  }, [selectedPack.id, preloadPackFeaturedPreviews]);

  useEffect(() => {
    preloadPackFeaturedPreviews('umamusume');
  }, [preloadPackFeaturedPreviews]);

  const guaranteedMinFinish = useMemo(
    () => FINISHES.find((f) => f.order >= selectedPack.guaranteedMinOrder) ?? FINISHES[0],
    [selectedPack.guaranteedMinOrder]
  );

  const baseOddsByTier = useMemo(
    () => computePackTierOdds(1, selectedPack.rarityBoost),
    [selectedPack.rarityBoost]
  );

  const guaranteedOddsByTier = useMemo(
    () => computePackTierOdds(selectedPack.guaranteedMinOrder, selectedPack.rarityBoost),
    [selectedPack.guaranteedMinOrder, selectedPack.rarityBoost]
  );

  const selectedPackAffordable = coins >= selectedPack.cost;

  return (
    <section className={isPackOpening ? 'space-y-6 my-auto w-full' : 'space-y-6'}>
      {/* Daily Streak & Reward Bar (hidden while pack opening ritual is active) */}
      {!isPackOpening && (
        <ChamferPanel
          variant="light"
          cut="md"
          showMarks
          innerClassName="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="w-7 h-7 bg-[#FFE600] border border-[#111316] flex items-center justify-center shrink-0">
              <Gift className="w-4 h-4 text-[#111316]" aria-hidden="true" />
            </span>
            <div className="text-sm">
              <span className="font-semibold text-[#111316] dark:text-[#F8FAFC]">Recompensa diaria</span>
              <span aria-hidden="true" className="text-[#9AA3AF]"> · </span>
              <span className="text-[#525866] dark:text-[#9AA3AF]">
                Racha de <span className="font-mono-num font-semibold text-[#111316] dark:text-[#FFE600]">{dailyStreak}</span> días
              </span>
              <span aria-hidden="true" className="text-[#9AA3AF]"> · </span>
              <span className="text-[#525866] dark:text-[#CBD2D9]">{dailyStatus.reward.label}</span>
            </div>
            <div className="hidden md:flex items-center pl-1">
              <DiamondPips
                filled={Math.max(1, dailyStreak % 7 || (dailyStreak > 0 ? 7 : 0))}
                total={7}
                tone="dark"
              />
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <TacticalButton
              type="button"
              variant={dailyStatus.canClaim ? 'hazard' : 'outline'}
              size="sm"
              onClick={onClaimDaily}
              disabled={!dailyStatus.canClaim}
              data-testid="claim-daily-btn"
              className="shrink-0"
            >
              {dailyStatus.canClaim ? 'Reclamar hoy' : 'Reclamada hoy'}
            </TacticalButton>
            {onOpenHelp && (
              <TacticalButton
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenHelp}
                data-testid="help-btn-packs"
              >
                <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ayuda</span>
              </TacticalButton>
            )}
          </div>
        </ChamferPanel>
      )}

      {/* STAGE 1: ENDFIELD HEADHUNTING BANNER PACK SELECTION */}
      {stage === 'select' && (() => {
        const basePacks = PACKS.filter((p) => p.id === 'standard' || p.id === 'collector');
        const seriesPacks = PACKS.filter((p) => p.id !== 'standard' && p.id !== 'collector');
        const visibleGroups = (
          packCategoryFilter === 'base'
            ? [{ id: 'base', code: '01', title: 'Colección Base', packs: basePacks }]
            : packCategoryFilter === 'series'
            ? [{ id: 'series', code: '02', title: 'Series Especiales', packs: seriesPacks }]
            : [
                { id: 'base', code: '01', title: 'Colección Base', packs: basePacks },
                { id: 'series', code: '02', title: 'Series Especiales', packs: seriesPacks },
              ]
        );
        const visiblePackCount = visibleGroups.reduce((acc, g) => acc + g.packs.length, 0);

        return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* LEFT DOCK: BOUNDED AESTHETIC PACK SELECTOR WITH INTERNAL SCROLL */}
            <div className="lg:col-span-4 xl:col-span-3 flex flex-col">
              <ChamferPanel
                variant="light"
                cut="md"
                showMarks
                className="lg:h-[540px]"
                innerClassName="h-full flex flex-col overflow-hidden"
              >
                {/* Dock Header & Category Tabs */}
                <div className="px-3.5 pt-3.5 pb-2.5 border-b border-[#DCE1E7] dark:border-[#2E3644] bg-[#F7F8FA] dark:bg-[#11151D] shrink-0 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2 h-2 bg-[#FFE600] border border-[#111316] shrink-0" aria-hidden="true" />
                      <h3 className="font-display text-sm font-bold tracking-tight text-[#111316] dark:text-[#F8FAFC] truncate">
                        Catálogo de sobres
                      </h3>
                    </div>
                    <span className="font-mono-num text-[11px] font-semibold text-[#525866] dark:text-[#9AA3AF] shrink-0">
                      {visiblePackCount}/{PACKS.length}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1 p-0.5 bg-[#E6EAF0] dark:bg-[#1A202B] chamfer-sm">
                    {(
                      [
                        { id: 'all', label: 'Todos' },
                        { id: 'base', label: 'Base' },
                        { id: 'series', label: 'Series' },
                      ] as const
                    ).map((tab) => {
                      const active = packCategoryFilter === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            soundEngine.playUiSwitch('tab');
                            setPackCategoryFilter(tab.id);
                          }}
                          data-testid={`pack-filter-${tab.id}`}
                          className={`chamfer-sm py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] font-semibold'
                              : 'text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] dark:hover:text-white'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Scrollable Pack List (Horizontal strip on mobile, Internal scroll dock on desktop) */}
                <div
                  role="tablist"
                  aria-label="Selección de sobre"
                  data-testid="pack-selector-dock"
                  className="flex-1 min-h-0 flex lg:flex-col gap-2.5 lg:gap-3.5 overflow-x-auto lg:overflow-x-hidden lg:overflow-y-auto tactical-scroll px-3 py-3"
                >
                  {visibleGroups.map((group) => (
                    <div key={group.id} className="flex lg:flex-col gap-2 shrink-0 lg:shrink">
                      <div className="hidden lg:flex items-center justify-between gap-2 px-0.5">
                        <span className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.12em] text-[#64748B] dark:text-[#94A3B8]">
                          {group.code}. {group.title}
                        </span>
                        <span className="flex-1 h-px bg-[#DCE1E7] dark:bg-[#2A3241]" aria-hidden="true" />
                        <span className="font-mono-num text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                          {group.packs.length}
                        </span>
                      </div>

                      <div className="flex lg:flex-col gap-2">
                        {group.packs.map((pack) => {
                          const isSelected = pack.id === selectedPack.id;
                          const tierPips =
                            pack.id === 'aegis'
                              ? 5
                              : pack.id === 'ddlc' ||
                                pack.id === 'ace-attorney' ||
                                pack.id === 'hsr' ||
                                pack.id === 'ado' ||
                                pack.id === 'umamusume' ||
                                pack.id === 'pokemon'
                              ? 4
                              : pack.id === 'collector'
                              ? 3
                              : 2;

                          return (
                            <button
                              key={pack.id}
                              type="button"
                              role="tab"
                              aria-selected={isSelected}
                              data-testid={`select-pack-${pack.id}`}
                              onMouseEnter={() => preloadPackFeaturedPreviews(pack.id)}
                              onFocus={() => preloadPackFeaturedPreviews(pack.id)}
                              onClick={() => {
                                soundEngine.playUiSwitch('select');
                                setSelectedPackId(pack.id);
                                setSelectPanelMode('none');
                              }}
                              className={`group relative text-left min-w-[205px] lg:min-w-0 w-full p-[1px] chamfer-sm transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-[#FFE600] shadow-[0_6px_16px_-6px_rgba(234,179,8,0.45)]'
                                  : 'bg-[#CBD2D9] dark:bg-[#2E3643] hover:bg-[#111316] dark:hover:bg-[#FFE600]'
                              }`}
                            >
                              <div
                                className={`chamfer-sm px-2.5 py-2 flex items-center gap-2.5 transition-colors ${
                                  isSelected
                                    ? 'bg-[#171A21] text-white'
                                    : 'bg-[#FFFFFF] dark:bg-[#161A22] text-[#111316] dark:text-[#F1F5F9] group-hover:bg-[#1E222B] group-hover:text-white'
                                }`}
                              >
                                <div
                                  className="relative w-8 h-11 chamfer-sm overflow-hidden border border-white/20 shrink-0"
                                  style={{ backgroundColor: pack.foilColor }}
                                >
                                  <div
                                    aria-hidden="true"
                                    className="absolute inset-0 opacity-35"
                                    style={{
                                      backgroundImage: `linear-gradient(125deg, transparent 20%, rgba(255,255,255,0.5) 48%, transparent 76%)`,
                                    }}
                                  />
                                  <div
                                    className="absolute inset-x-0 bottom-0 h-1"
                                    style={{ backgroundColor: isSelected ? '#FFE600' : pack.accentHex }}
                                  />
                                </div>

                                <div className="flex-1 min-w-0 space-y-0.5">
                                  <div className="flex items-center justify-between gap-1.5">
                                    <DiamondPips filled={tierPips} total={5} tone={isSelected ? 'light' : 'dark'} />
                                    <span
                                      className={`font-mono-num text-[11px] font-semibold ${
                                        isSelected ? 'text-[#FFE600]' : 'text-[#525866] dark:text-[#9AA3AF] group-hover:text-[#FFE600]'
                                      }`}
                                    >
                                      {pack.cost} M.
                                    </span>
                                  </div>
                                  <p className="font-display text-[13px] font-bold tracking-tight truncate">
                                    {pack.name}
                                  </p>
                                  <p
                                    className={`text-[10.5px] font-mono-num truncate ${
                                      isSelected ? 'text-[#CBD2D9]' : 'text-[#525866] dark:text-[#9AA3AF] group-hover:text-[#CBD2D9]'
                                    }`}
                                  >
                                    {pack.cardCount} cartas · ×{pack.rarityBoost.toFixed(1)}
                                  </p>
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Compact Dock Footer */}
                <div className="hidden lg:flex items-center justify-between gap-2 px-3.5 py-2 border-t border-[#DCE1E7] dark:border-[#2E3644] bg-[#F7F8FA] dark:bg-[#11151D] text-[10.5px] font-mono-num text-[#64748B] dark:text-[#94A3B8] shrink-0">
                  <span className="truncate">Seleccionado: {selectedPack.name}</span>
                  <span className="text-[#111316] dark:text-[#FFE600] font-semibold shrink-0">
                    {selectedPack.cost} M.
                  </span>
                </div>
              </ChamferPanel>
            </div>

            {/* RIGHT STAGE: ENDFIELD ARCHITECTURAL SHOWCASE BANNER */}
            <div className="lg:col-span-8 xl:col-span-9">
              <ChamferPanel
                variant="dark"
                cut="lg"
                showMarks
                innerClassName="relative overflow-hidden bg-[#14171D] text-white min-h-[540px] flex flex-col justify-between"
              >
                {/* Signature Endfield Diagonal Hazard-Yellow Wedge + Tactical Hatch */}
                <div
                  aria-hidden="true"
                  className="hidden md:block absolute inset-y-0 right-0 w-[44%] bg-[#FFE600] chamfer-wedge-right pointer-events-none"
                >
                  <div className="absolute inset-0 tactical-hatch opacity-45" />
                </div>

                {/* Subtle Blueprint Grid Overlay on Dark Surface */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none opacity-25"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
                    backgroundSize: '44px 44px',
                  }}
                />

                {/* Top Showcase Body */}
                <div className="relative z-10 p-5 sm:p-7 grid grid-cols-1 xl:grid-cols-12 gap-6 items-center flex-1">
                  {/* Left Column: Bracketed Title, Guarantee, Controls, & Compact Foil Pack Module */}
                  <div className="xl:col-span-5 space-y-5">
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-1.5" aria-hidden="true">
                        <span className="w-8 h-1 bg-[#22D3EE]" />
                        <span className="w-8 h-1 bg-[#EC4899]" />
                        <span className="w-10 h-1 bg-[#FFE600]" />
                      </div>

                      <div className="inline-flex items-stretch gap-2.5 max-w-full">
                        <span aria-hidden="true" className="w-2.5 border-y-2 border-l-2 border-white/60 shrink-0" />
                        <div className="py-0.5 min-w-0">
                          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white leading-none truncate">
                            {selectedPack.name}
                          </h2>
                        </div>
                        <span aria-hidden="true" className="w-2.5 border-y-2 border-r-2 border-white/60 shrink-0" />
                      </div>

                      <p className="text-sm text-[#DCE1E7] leading-relaxed">
                        {selectedPack.subtitle}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <DiamondPips filled={selectedPackTierPips} total={5} tone="light" />
                        <span className="text-xs text-[#CBD2D9]">
                          Mínimo garantizado:{' '}
                          <strong className="text-[#FFE600] font-semibold">
                            {guaranteedMinFinish.name} ({guaranteedMinFinish.tier})
                          </strong>
                        </span>
                      </div>
                    </div>

                    {/* Preview & Details Toggle Row */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid="pack-preview-toggle"
                        onClick={() => {
                          soundEngine.playUiSwitch('tab');
                          setSelectPanelMode((m) => (m === 'preview' ? 'none' : 'preview'));
                        }}
                        className={`chamfer-btn px-3.5 py-2 text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer border transition-colors ${
                          selectPanelMode === 'preview'
                            ? 'bg-[#FFE600] text-[#111316] border-[#FFE600]'
                            : 'bg-[#1E232B] text-white border-white/20 hover:border-[#FFE600]'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Vista previa de cartas</span>
                      </button>

                      <button
                        type="button"
                        data-testid="pack-details-toggle"
                        onClick={() => {
                          soundEngine.playUiSwitch('tab');
                          setSelectPanelMode((m) => (m === 'details' ? 'none' : 'details'));
                        }}
                        className={`chamfer-btn px-3.5 py-2 text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer border transition-colors ${
                          selectPanelMode === 'details'
                            ? 'bg-[#FFE600] text-[#111316] border-[#FFE600]'
                            : 'bg-[#1E232B] text-white border-white/20 hover:border-[#FFE600]'
                        }`}
                      >
                        <Info className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Probabilidades</span>
                      </button>
                    </div>

                    {/* Compact Tilting Miniature Foil Pack + Pack Spec Card */}
                    <div className="chamfer-sm bg-[#1B1F27]/95 border border-[#FFE600]/40 p-3.5 flex items-center gap-4">
                      <div
                        onPointerMove={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const px = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
                          const py = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
                          setBannerTilt({
                            rx: -((py - 50) / 50) * 11,
                            ry: ((px - 50) / 50) * 14,
                            lx: px,
                          });
                        }}
                        onPointerLeave={() => setBannerTilt(null)}
                        className="card-perspective w-[84px] aspect-[2/3] shrink-0"
                      >
                        <div
                          className="relative w-full h-full chamfer-sm border border-white/25 shadow-[0_10px_24px_rgba(0,0,0,0.55)] overflow-hidden transition-transform duration-200 ease-out"
                          style={{
                            transform: bannerTilt
                              ? `rotateX(${bannerTilt.rx}deg) rotateY(${bannerTilt.ry}deg) scale3d(1.04,1.04,1)`
                              : 'rotateX(0deg) rotateY(0deg)',
                          }}
                        >
                          <PackMiniFoilCanvas pack={selectedPack} />
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 pointer-events-none opacity-45"
                            style={{
                              backgroundImage: `linear-gradient(${
                                115 + ((bannerTilt?.lx ?? 50) - 50) * 0.9
                              }deg, transparent 22%, rgba(255,255,255,0.48) ${bannerTilt?.lx ?? 50}%, transparent 78%)`,
                            }}
                          />
                        </div>
                      </div>

                      <div className="min-w-0 space-y-1.5 text-xs">
                        <p className="font-display text-sm font-bold text-white truncate">
                          Especificaciones del sobre
                        </p>
                        <p className="text-[#CBD2D9]">
                          <strong className="font-mono-num text-[#FFE600]">{selectedPack.cardCount}</strong> cartas coleccionables
                        </p>
                        <p className="text-[#CBD2D9]">
                          Multiplicador de rareza:{' '}
                          <strong className="font-mono-num text-white">
                            ×{selectedPack.rarityBoost.toFixed(1)}
                          </strong>
                        </p>
                        <p className="text-[#9AA3AF]">
                          Haz clic en cualquier carta del collage para inspeccionar sus acabados en 360°.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Layered Tilted Collage of Obtainable Cards */}
                  <div className="xl:col-span-7 flex flex-col items-center justify-center">
                    <div className="w-full">
                      {/* Desktop / Tablet Freeform Tilted Collage */}
                      <div className="relative hidden md:block w-full h-[410px]">
                        {(
                          [
                            {
                              idx: 0,
                              pos: 'left-[3%] top-[3%] z-10 -rotate-[10deg]',
                              width: 'w-[120px]',
                            },
                            {
                              idx: 1,
                              pos: 'left-[36%] top-[1%] z-20 rotate-[6deg]',
                              width: 'w-[124px]',
                            },
                            {
                              idx: 2,
                              pos: 'right-[4%] top-[4%] z-10 rotate-[11deg]',
                              width: 'w-[120px]',
                            },
                            {
                              idx: 3,
                              pos: 'left-[15%] bottom-[4%] z-30 -rotate-[5deg]',
                              width: 'w-[130px]',
                            },
                            {
                              idx: 4,
                              pos: 'right-[15%] bottom-[3%] z-30 rotate-[4deg]',
                              width: 'w-[130px]',
                            },
                          ] as const
                        ).map((slot) => {
                          const card = selectedFeaturedCards[slot.idx];
                          if (!card) return null;
                          const favFinish = FINISH_MAP[card.defaultFinishId];
                          const pips = Math.max(1, Math.ceil((favFinish.order / 21) * 5));
                          return (
                            <div
                              key={card.id}
                              className={`group absolute ${slot.pos} ${slot.width} transition-all duration-300 ease-out hover:rotate-0 hover:scale-110 hover:z-40`}
                            >
                              <div className="shadow-[0_16px_34px_rgba(0,0,0,0.62)] rounded-[4px]">
                                <CollectibleCard
                                  card={card}
                                  finishId={card.defaultFinishId}
                                  serial={slot.idx + 1}
                                  fluidSize
                                  eager={true}
                                  enableWebGL={false}
                                  onClick={() => onPreviewCatalogCard?.(card.id, card.defaultFinishId)}
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() => onPreviewCatalogCard?.(card.id, card.defaultFinishId)}
                                className="mt-1.5 w-full chamfer-sm bg-[#111316]/95 border border-white/25 px-2 py-1 text-left cursor-pointer group-hover:border-[#FFE600] transition-colors shadow-lg"
                              >
                                <p className="text-[11px] font-semibold text-white truncate">
                                  {card.title}
                                </p>
                                <div className="flex items-center justify-between gap-1 pt-0.5">
                                  <DiamondPips filled={pips} total={5} tone="light" />
                                  <span className="text-[9.5px] font-mono-num text-[#FFE600] truncate">
                                    {favFinish.tier}
                                  </span>
                                </div>
                              </button>
                            </div>
                          );
                        })}
                      </div>

                      {/* Mobile Compact Tilted Collage Grid */}
                      <div className="grid md:hidden grid-cols-2 sm:grid-cols-3 gap-4 py-2">
                        {selectedFeaturedCards.slice(0, 5).map((card, idx) => {
                          const favFinish = FINISH_MAP[card.defaultFinishId];
                          const pips = Math.max(1, Math.ceil((favFinish.order / 21) * 5));
                          const tiltClass =
                            idx % 2 === 0 ? '-rotate-2 hover:rotate-0' : 'rotate-2 hover:rotate-0';
                          return (
                            <div
                              key={card.id}
                              className={`flex flex-col items-center gap-1.5 transition-transform duration-200 ${tiltClass}`}
                            >
                              <div className="w-full max-w-[126px] shadow-[0_12px_24px_rgba(0,0,0,0.5)]">
                                <CollectibleCard
                                  card={card}
                                  finishId={card.defaultFinishId}
                                  serial={idx + 1}
                                  fluidSize
                                  eager={true}
                                  enableWebGL={false}
                                  onClick={() => onPreviewCatalogCard?.(card.id, card.defaultFinishId)}
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() => onPreviewCatalogCard?.(card.id, card.defaultFinishId)}
                                className="w-full max-w-[126px] chamfer-sm bg-[#111316]/95 border border-white/20 px-2 py-1 text-left cursor-pointer hover:border-[#FFE600]"
                              >
                                <p className="text-[11px] font-semibold text-white truncate">
                                  {card.title}
                                </p>
                                <div className="flex items-center justify-between gap-1 pt-0.5">
                                  <DiamondPips filled={pips} total={5} tone="light" />
                                  <span className="text-[9.5px] font-mono-num text-[#FFE600] truncate">
                                    {favFinish.tier}
                                  </span>
                                </div>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Expandable Inline Drawer: Featured Card Preview OR Drop-Rate Details */}
                {selectPanelMode !== 'none' && (
                  <div className="relative z-10 mx-5 sm:mx-7 mb-4 chamfer-md bg-[#111316]/95 border border-white/20 p-4 sm:p-5 space-y-4 animate-tactical-enter">
                    <div className="flex items-center justify-between gap-3 border-b border-white/15 pb-2.5">
                      <h3 className="font-display text-sm font-bold text-[#FFE600]">
                        {selectPanelMode === 'preview'
                          ? `Cartas destacadas · ${selectedPack.name}`
                          : `Probabilidades por rareza · ${selectedPack.name}`}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setSelectPanelMode('none')}
                        aria-label="Cerrar panel"
                        className="w-7 h-7 inline-flex items-center justify-center bg-[#1E232B] text-white hover:bg-[#FFE600] hover:text-[#111316] transition-colors cursor-pointer"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    {selectPanelMode === 'preview' ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                        {selectedFeaturedCards.map((card, i) => {
                          const fav = FINISH_MAP[card.defaultFinishId];
                          return (
                            <button
                              key={card.id}
                              type="button"
                              onClick={() => onPreviewCatalogCard?.(card.id, card.defaultFinishId)}
                              className="text-left group flex flex-col gap-1.5 cursor-pointer"
                            >
                              <div className="w-full">
                                <CollectibleCard
                                  card={card}
                                  finishId={card.defaultFinishId}
                                  serial={i + 1}
                                  fluidSize
                                  eager={true}
                                  enableWebGL={false}
                                />
                              </div>
                              <p className="text-xs font-semibold text-white group-hover:text-[#FFE600] truncate">
                                {card.title}
                              </p>
                              <p className="text-[10.5px] font-mono-num text-[#CBD2D9] truncate">
                                {fav.name}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div className="space-y-2">
                          <p className="font-semibold text-white">Cartas 1–4 (Probabilidad base)</p>
                          <div className="space-y-1.5">
                            {TIER_ORDER.map((tier) => (
                              <div key={tier} className="flex items-center justify-between gap-2 text-[#CBD2D9]">
                                <span>{tier}</span>
                                <span className="font-mono-num font-semibold text-white">
                                  {(baseOddsByTier[tier] ?? 0).toFixed(1)}%
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                        <div className="space-y-2">
                          <p className="font-semibold text-[#FFE600]">
                            Carta 5 (Mínimo garantizado: {guaranteedMinFinish.tier})
                          </p>
                          <div className="space-y-1.5">
                            {TIER_ORDER.map((tier) => (
                              <div key={tier} className="flex items-center justify-between gap-2 text-[#CBD2D9]">
                                <span>{tier}</span>
                                <span className="font-mono-num font-semibold text-[#FFE600]">
                                  {(guaranteedOddsByTier[tier] ?? 0).toFixed(1)}%
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Bottom Action Bar */}
                <div className="relative z-10 border-t border-white/15 bg-[#101318]/95 px-5 sm:px-7 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#CBD2D9]">
                    <DiamondPips filled={selectedPackTierPips} total={5} tone="light" />
                    <span>
                      Contenido: <strong className="text-white font-mono-num">{selectedPack.cardCount} cartas</strong>
                    </span>
                    <span aria-hidden="true" className="text-white/30">/</span>
                    <span>
                      Saldo actual: <strong className="text-[#FFE600] font-mono-num">{coins} monedas</strong>
                    </span>
                  </div>

                  <TacticalButton
                    type="button"
                    variant={selectedPackAffordable ? 'hazard' : 'outline'}
                    disabled={!selectedPackAffordable}
                    onClick={() => beginPackRitual(selectedPack)}
                    data-testid={`buy-pack-${selectedPack.id}`}
                    className="sm:min-w-[230px]"
                  >
                    {selectedPackAffordable
                      ? `Preparar sobre (${selectedPack.cost})`
                      : `Saldo insuficiente (${selectedPack.cost})`}
                  </TacticalButton>
                </div>
              </ChamferPanel>
            </div>
          </div>
        </div>
        );
      })()}

      {/* STAGE 2 & 2.5: 3D WEBGL FOIL WRAPPER + INTERACTIVE TEAR + UNCLIPPED VOLUMETRIC GLOW */}
      {(stage === 'ready' || stage === 'tearing') && (() => {
        const tearGlowFactor = clamp01((tearProgress - 10) / 80);
        const burstGlowFactor =
          stage === 'tearing' ? Math.sin(clamp01(burstPhase.slitFlashT) * Math.PI) : 0;
        const stageGlowIntensity = Math.min(
          1,
          tearGlowFactor * 0.58 + burstGlowFactor * Math.min(1.25, burstProfile.lightRayScale)
        );
        const stageGlowScale = 0.72 + tearGlowFactor * 0.35 + burstGlowFactor * 0.65;

        return (
          <div
            data-testid="pack-tear-stage"
            className={`relative p-6 md:p-10 flex flex-col items-center justify-between min-h-[590px] gap-6 ${
              stageTremorActive ? 'animate-pack-tremor' : ''
            }`}
          >
            {/* Architectural chamfered backdrop kept strictly behind z-10 so bloom & 3D burst overflow freely */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 p-[1px] chamfer-lg bg-[#C4CBD3] dark:bg-[#2F3744]"
            >
              <div className="relative w-full h-full chamfer-lg bg-[#FFFFFF] dark:bg-[#161A22] overflow-hidden">
                <RegistrationMarks tone="dark" />
                <div
                  className="absolute inset-0 bg-[#111316] transition-opacity duration-200"
                  style={{ opacity: spotlightOpacity }}
                />
              </div>
            </div>

            {/* Unclipped Ambient Stage Bloom radiating outside the panel border */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-[27%] z-10 w-[min(780px,96vw)] h-[min(780px,96vw)] rounded-full will-change-transform transition-opacity duration-100"
              style={{
                opacity: stageGlowIntensity,
                transform: `translate(-50%, -50%) scale(${stageGlowScale})`,
                background: `radial-gradient(circle, rgba(255,255,255,0.68) 0%, ${topFinish.lightLeakColor}66 24%, ${topFinish.lightLeakColor}28 48%, transparent 72%)`,
              }}
            />

            <div className="w-full flex flex-wrap items-center justify-between gap-4 relative z-20 border-b border-[#DCE1E7] dark:border-[#2E3644] pb-3">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <span className="w-2.5 h-2.5 bg-[#FFE600] border border-[#111316] shrink-0" aria-hidden="true" />
                <strong
                  className={`text-sm font-display font-semibold truncate ${
                    spotlightOpacity > 0.2 ? 'text-white' : 'text-[#111316] dark:text-[#F8FAFC]'
                  }`}
                >
                  {selectedPack.name}
                </strong>
                <div className="hidden sm:block flex-1 max-w-xs h-1.5 tactical-hatch" aria-hidden="true" />
                <DiamondPips filled={3} total={5} tone={spotlightOpacity > 0.2 ? 'light' : 'dark'} />
              </div>
              <TacticalButton
                type="button"
                variant="outline"
                size="sm"
                disabled={stage === 'tearing'}
                onClick={() => {
                  soundEngine.playUiSwitch('flip');
                  setPackFlipped((f) => !f);
                }}
                data-testid="flip-pack-btn"
              >
                <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{packFlipped ? 'Ver frontal' : 'Girar sobre'}</span>
              </TacticalButton>
            </div>

            {/* 3D WebGL Booster Pack Stage with oversized unclipped bleed canvas */}
            <div
              onPointerMove={handlePackHoverMove}
              onPointerLeave={() => {
                setPackTilt({ x: 0, y: 0 });
                handleBodyPointerUp();
              }}
              onPointerDown={handleBodyPointerDown}
              onPointerUp={handleBodyPointerUp}
              onPointerCancel={handleBodyPointerUp}
              className="relative w-full max-w-[540px] h-[380px] sm:h-[470px] z-30 touch-none card-touch-guard cursor-grab active:cursor-grabbing select-none"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[172%] w-[min(920px,calc(100vw-8px))]"
              >
                <Pack3DWrapperCanvas
                  pack={selectedPack}
                  lightLeakColor={topFinish.lightLeakColor}
                  topCardEdgeColor={topFinish.edgeColor}
                  rarityTier={topFinish.tier}
                  tearProgress={tearProgress}
                  tearDirection={tearDirection}
                  targetTiltX={packTilt.x}
                  targetTiltY={packTilt.y + packDragRotY}
                  flipped={packFlipped}
                  isTearingBurst={stage === 'tearing'}
                  slitFlashT={burstPhase.slitFlashT}
                  capFlyT={burstPhase.capFlyT}
                  wrapperDropT={burstPhase.wrapperDropT}
                  cardsRiseT={burstPhase.cardsRiseT}
                  hitstopActive={burstPhase.hitstopActive}
                  tremorIntensity={tremorIntensity}
                />
              </div>

              {/* Clean Transparent Interactive Tear Hitbox aligned over 3D perforation seam (bidirectional) */}
              {stage === 'ready' && !packFlipped && (
                <div
                  onPointerDown={handleTearDown}
                  onPointerMove={handleTearMove}
                  onPointerUp={handleTearUp}
                  onPointerCancel={handleTearUp}
                  data-testid="pack-tear-strip"
                  role="slider"
                  aria-label="Rasgar sobre por el borde superior (desliza desde la izquierda o la derecha)"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(tearProgress)}
                  className="absolute top-[11%] left-1/2 -translate-x-1/2 w-[268px] h-[78px] z-40 cursor-ew-resize touch-none"
                />
              )}
            </div>

            {/* Tear Progress Bar + Accessible Action */}
            <div className="w-full max-w-xs flex flex-col items-center gap-3 relative z-40">
              <div className="w-full flex items-center justify-between gap-3">
                <div className="flex-1 h-2 tactical-ruler opacity-65" aria-hidden="true" />
                <span className="font-mono-num text-[11px] font-semibold text-[#111316] dark:text-[#F8FAFC]">
                  {Math.round(tearProgress)}%
                </span>
              </div>
              <div className="w-full h-2 bg-[#E2E6EC] dark:bg-[#222834] tactical-hatch overflow-hidden border border-[#CBD2D9] dark:border-[#343D4B]">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${tearProgress}%`,
                    marginLeft: tearDirection === -1 ? 'auto' : undefined,
                    backgroundColor: tearProgress > 18 ? topFinish.lightLeakColor : '#FFE600',
                  }}
                />
              </div>

              <TacticalButton
                type="button"
                variant="hazard"
                disabled={stage === 'tearing'}
                onClick={completeTear}
                data-testid="tear-pack-btn"
              >
                <Scissors className="w-4 h-4" aria-hidden="true" />
                <span>{stage === 'tearing' ? 'Abriendo sobre...' : 'Rasgar sobre ahora'}</span>
              </TacticalButton>
            </div>
          </div>
        );
      })()}

      {/* STAGE 3: LAYERED DECK STACK + KINETIC SWIPE + RARITY REVEAL CREST */}
      {stage === 'stack' && currentTopItem && (
        <ChamferPanel
          variant="light"
          cut="lg"
          showMarks
          data-testid="pack-stack-stage"
          innerClassName="p-6 md:p-10 flex flex-col items-center gap-8 min-h-[590px] relative overflow-hidden"
        >
          <div className="w-full flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE1E7] dark:border-[#2E3644] pb-4">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <DiamondPips filled={stackIndex + 1} total={pendingItems.length} tone="dark" />
              <span className="font-mono-num text-xs font-semibold text-[#111316] dark:text-[#F8FAFC]">
                {stackIndex + 1} / {pendingItems.length}
              </span>
              <div className="hidden sm:block flex-1 max-w-xs h-1.5 tactical-hatch" aria-hidden="true" />
            </div>
            <div className="flex items-center gap-2">
              {stackIndex + 1 < pendingItems.length && (
                <TacticalButton type="button" variant="outline" size="sm" onClick={revealRemainingCards}>
                  Revelar restantes
                </TacticalButton>
              )}
              <TacticalButton
                type="button"
                variant="primary"
                size="sm"
                onClick={() => advanceStackCard(1, 0.75)}
                data-testid="next-card-btn"
              >
                {stackIndex + 1 === pendingItems.length ? 'Finalizar apertura' : 'Deslizar siguiente'}
              </TacticalButton>
            </div>
          </div>

          <div className="relative h-[400px] w-full flex items-center justify-center">
            {/* Architectural Shockwave Ring + Lenticular Prismatic Chamber Aura */}
            {(currentTopItem.kind === 'token' || (currentTopFinish && currentTopFinish.order >= 9)) && (
              <div
                key={`shock-${revealPulseKey}`}
                aria-hidden="true"
                className="animate-card-shockwave absolute left-1/2 top-1/2 w-[300px] h-[410px] border-2 pointer-events-none z-0"
                style={{
                  borderColor:
                    currentTopItem.kind === 'token'
                      ? '#F59E0B'
                      : currentTopFinish?.lightLeakColor ?? '#FFE600',
                }}
              />
            )}

            {currentTopItem.kind === 'card' && currentTopItem.card.finishId === 'lenticular' && (
              <div key={`lent-aura-${revealPulseKey}`} aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
                <div
                  className="animate-lenticular-prism-ring absolute left-1/2 top-1/2 w-[320px] h-[430px] border-2"
                  style={{
                    borderImage: 'linear-gradient(135deg, #67E8F9, #FDE047, #EC4899) 1',
                  }}
                />
                <div
                  className="animate-lenticular-ray absolute left-1/2 top-1/2 w-[420px] h-[420px] rounded-full opacity-35 blur-[1px]"
                  style={{
                    background:
                      'conic-gradient(from 0deg, transparent 0deg, rgba(103,232,249,0.45) 24deg, transparent 58deg, rgba(253,224,71,0.42) 115deg, transparent 152deg, rgba(236,72,153,0.48) 215deg, transparent 255deg, rgba(103,232,249,0.42) 320deg, transparent 360deg)',
                  }}
                />
                {[
                  { left: 'calc(50% - 154px)', top: '18%', color: '#67E8F9', dur: '2.1s', delay: '0s' },
                  { left: 'calc(50% + 148px)', top: '22%', color: '#EC4899', dur: '2.5s', delay: '0.35s' },
                  { left: 'calc(50% - 166px)', top: '62%', color: '#FDE047', dur: '2.3s', delay: '0.6s' },
                  { left: 'calc(50% + 162px)', top: '68%', color: '#67E8F9', dur: '1.9s', delay: '0.2s' },
                  { left: 'calc(50% - 90px)', top: '6%', color: '#F472B6', dur: '2.4s', delay: '0.45s' },
                  { left: 'calc(50% + 92px)', top: '88%', color: '#FDE047', dur: '2.2s', delay: '0.15s' },
                ].map((mote, idx) => (
                  <span
                    key={idx}
                    className="animate-lenticular-mote absolute w-2.5 h-2.5 rotate-45"
                    style={
                      {
                        left: mote.left,
                        top: mote.top,
                        backgroundColor: mote.color,
                        boxShadow: `0 0 12px ${mote.color}`,
                        '--dur': mote.dur,
                        '--delay': mote.delay,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
            )}

            {/* Physical Underlying Stack Layers */}
            {upcomingStack
              .slice()
              .reverse()
              .map((item, revIdx) => {
                const depth = upcomingStack.length - revIdx;
                const isNext = depth === 1;
                const isNextLenticular = isNext && item.kind === 'card' && item.card.finishId === 'lenticular';
                const peekShift = isNext ? swipePhysics.nextCardProgress : 0;
                const edgeColor =
                  item.kind === 'token' ? '#F59E0B' : FINISH_MAP[item.card.finishId].edgeColor;
                const tierLabel =
                  item.kind === 'token'
                    ? 'TOKEN'
                    : isNextLenticular
                    ? 'LENTICULAR'
                    : FINISH_MAP[item.card.finishId].tier;
                const baseOffsetX = depth * 7 - peekShift * 7;
                const baseOffsetY = depth * 5 - peekShift * 5;
                const baseScale = 1 - depth * 0.025 + peekShift * 0.025;
                const itemKey = item.kind === 'token' ? item.token.id : item.card.instanceId;

                return (
                  <div
                    key={itemKey}
                    aria-hidden="true"
                    className="absolute transition-transform duration-150 ease-out"
                    style={{
                      zIndex: 10 - depth,
                      transform: `translate3d(${baseOffsetX}px, ${baseOffsetY}px, 0) scale(${baseScale})`,
                    }}
                  >
                    <div
                      className="w-[260px] aspect-[63/88] rounded-[4px] border-2 bg-[#141416] flex items-center justify-end pr-2"
                      style={{
                        borderColor: isNext ? edgeColor : '#27272A',
                        boxShadow: isNextLenticular
                          ? '6px 0 22px -2px rgba(103, 232, 249, 0.72), 2px 0 14px rgba(236, 72, 153, 0.65)'
                          : isNext
                          ? `4px 0 18px -4px ${edgeColor}`
                          : 'none',
                      }}
                    >
                      {isNext && (
                        <span
                          className="font-mono-num text-[10px] tracking-widest uppercase [writing-mode:vertical-rl]"
                          style={{ color: isNextLenticular ? '#67E8F9' : edgeColor }}
                        >
                          {tierLabel}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

            {/* Active Top Item in Stack */}
            <div
              key={`top-${currentTopItem.kind === 'token' ? currentTopItem.token.id : currentTopItem.card.instanceId}-${revealPulseKey}`}
              onPointerDown={handleTopCardPointerDown}
              onPointerMove={handleTopCardPointerMove}
              onPointerUp={handleTopCardPointerUp}
              onPointerCancel={handleTopCardPointerUp}
              className="relative z-20 touch-none cursor-grab active:cursor-grabbing"
              style={{
                transform: `translate3d(${swipePhysics.translateX}px, ${swipePhysics.translateY}px, 0) rotate(${swipePhysics.rotateDeg}deg) scale(${swipePhysics.scale})`,
                transition: cardDragRef.current.active ? 'none' : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              <div className="animate-card-snap-enter">
                {currentTopItem.kind === 'token' ? (
                  <PirateTokenCard token={currentTopItem.token} />
                ) : (
                  <CollectibleCard
                    card={CARD_MAP[currentTopItem.card.cardId]}
                    finishId={currentTopItem.card.finishId}
                    serial={currentTopItem.card.serial}
                    pulledAt={currentTopItem.card.pulledAt}
                    size="lg"
                    enableWebGL={true}
                    eager={true}
                    onClick={() => {
                      if (Math.abs(cardDragX) < 10) {
                        onInspectCard(currentTopItem.card);
                      }
                    }}
                  />
                )}
              </div>
            </div>

            {/* Kinetic Outgoing Card/Token Fling Layer */}
            {exitingFlight && (
              <div
                aria-hidden="true"
                className="absolute z-30 pointer-events-none"
                style={{
                  transform: exitingFlight.active
                    ? `translate3d(${exitingFlight.direction * 340}px, -26px, 0) rotate(${
                        exitingFlight.direction * 20
                      }deg) scale(0.92)`
                    : 'translate3d(0, 0, 0) rotate(0deg) scale(1)',
                  opacity: exitingFlight.active ? 0 : 1,
                  transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1), opacity 210ms ease-out',
                }}
              >
                {exitingFlight.item.kind === 'token' ? (
                  <PirateTokenCard token={exitingFlight.item.token} />
                ) : (
                  <CollectibleCard
                    card={CARD_MAP[exitingFlight.item.card.cardId]}
                    finishId={exitingFlight.item.card.finishId}
                    serial={exitingFlight.item.card.serial}
                    pulledAt={exitingFlight.item.card.pulledAt}
                    size="lg"
                    enableWebGL={false}
                    eager={true}
                  />
                )}
              </div>
            )}
          </div>

          {currentTopItem.kind === 'token' ? (
            <div className="text-center space-y-1">
              <p className="font-display text-lg font-semibold text-[#111316] dark:text-[#F8FAFC]">
                {currentTopItem.token.name}
              </p>
              <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">
                Sorpresa oculta
                <span aria-hidden="true"> · </span>
                <span className="font-mono-num font-semibold text-[#B45309] dark:text-[#FFE600]">
                  Te devuelve +{currentTopItem.token.refundCoins} monedas del sobre
                </span>
              </p>
            </div>
          ) : (
            currentTopCard &&
            currentTopFinish && (
              <div className="text-center space-y-1">
                <p className="font-display text-lg font-semibold text-[#111316] dark:text-[#F8FAFC]">
                  {CARD_MAP[currentTopCard.cardId].title}
                </p>
                <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">
                  {currentTopFinish.name}
                  <span aria-hidden="true"> · </span>
                  {currentTopFinish.tier}
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono-num text-[#111316] dark:text-[#F8FAFC]">{currentTopFinish.sellValue} monedas</span>
                </p>
                <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
                  {currentTopCard.finishId === 'lenticular' && (
                    <p
                      className="inline-block chamfer-sm px-2.5 py-0.5 text-[11px] font-mono-num font-semibold uppercase tracking-[0.08em] text-[#111316]"
                      style={{
                        background: 'linear-gradient(90deg, #67E8F9 0%, #F8FAFC 45%, #FDE047 75%, #F472B6 100%)',
                      }}
                    >
                      ◆ Óptica Lenticular 3D
                    </p>
                  )}
                  {currentTopCard.finishId === CARD_MAP[currentTopCard.cardId]?.defaultFinishId && (
                    <p
                      data-testid="stack-favorite-rarity"
                      className="inline-block chamfer-sm bg-[#FFE600] border border-[#111316]/30 px-2.5 py-0.5 text-[11px] font-mono-num font-semibold uppercase tracking-[0.08em] text-[#111316]"
                    >
                      ★ Rareza predilecta
                    </p>
                  )}
                </div>
              </div>
            )
          )}
        </ChamferPanel>
      )}

      {/* STAGE 4: GRAND SUMMARY GALLERY BENCH */}
      {(stage === 'summary' || (stage === 'stack' && revealedItems.length > 0)) && (
        <ChamferPanel
          variant="light"
          cut="md"
          showMarks
          data-testid="pack-summary-bench"
          innerClassName="p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE1E7] dark:border-[#2E3644] pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 bg-[#FFE600] border border-[#111316] flex items-center justify-center">
                  <Sparkles className="w-3.5 h-3.5 text-[#111316]" aria-hidden="true" />
                </span>
                <h3 className="font-display text-lg font-semibold text-[#111316] dark:text-[#F8FAFC]">
                  {stage === 'summary' ? 'Sobre completado' : 'Cartas reveladas'}
                </h3>
              </div>
              {stage === 'summary' && bestSummaryCard && (
                <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">
                  Mejor hallazgo: <span className="font-medium text-[#111316] dark:text-[#F8FAFC]">{CARD_MAP[bestSummaryCard.cardId].title}</span>{' '}
                  ({FINISH_MAP[bestSummaryCard.finishId].name})
                  <span aria-hidden="true"> · </span>
                  Valor total del sobre:{' '}
                  <span className="font-mono-num font-medium text-[#111316] dark:text-[#F8FAFC]">{totalPackValue} monedas</span>
                  {pendingToken && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono-num font-semibold text-[#B45309] dark:text-[#FFE600]">
                        Reembolso TOKEN: +{pendingToken.refundCoins} monedas
                      </span>
                    </>
                  )}
                </p>
              )}
            </div>
            {stage === 'summary' && (
              <TacticalButton
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setStage('select')}
                data-testid="back-to-packs-btn"
              >
                Abrir otro sobre
              </TacticalButton>
            )}
          </div>

          <div className="flex flex-wrap justify-center md:justify-start gap-5">
            {revealedItems.map((item, idx) => {
              if (item.kind === 'token') {
                return (
                  <div
                    key={item.token.id}
                    style={{ animationDelay: stage === 'summary' ? `${idx * 55}ms` : '0ms' }}
                    className={stage === 'summary' ? 'animate-bench-card-in' : ''}
                  >
                    <ChamferPanel
                      variant="slate"
                      cut="sm"
                      innerClassName="p-2.5 space-y-2 text-center ring-1 ring-[#F59E0B] ring-inset"
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono-num uppercase tracking-[0.12em] bg-[#111316] text-[#FFE600] px-2 py-0.5">
                        <span>REEMBOLSO</span>
                        <span>+{item.token.refundCoins} M.</span>
                      </div>
                      <PirateTokenCard token={item.token} compact />
                      <p className="text-xs font-medium text-[#111316] dark:text-[#F8FAFC]">Pirate Shop Access</p>
                      <p className="text-[11px] font-mono-num text-[#B45309] dark:text-[#FFE600]">[ T O K E N ]</p>
                    </ChamferPanel>
                  </div>
                );
              }

              const card = item.card;
              const isBest = stage === 'summary' && bestSummaryCard?.instanceId === card.instanceId;
              const isFavoriteRarity = card.finishId === CARD_MAP[card.cardId]?.defaultFinishId;
              return (
                <div
                  key={card.instanceId}
                  style={{ animationDelay: stage === 'summary' ? `${idx * 55}ms` : '0ms' }}
                  className={stage === 'summary' ? 'animate-bench-card-in' : ''}
                >
                  <ChamferPanel
                    variant={isBest ? 'slate' : 'light'}
                    cut="sm"
                    innerClassName={`p-2.5 space-y-2 text-center ${isBest ? 'ring-1 ring-[#111316] dark:ring-[#FFE600] ring-inset' : ''}`}
                  >
                    {isBest && (
                      <div className="flex items-center justify-between text-[10px] font-mono-num uppercase tracking-[0.12em] bg-[#FFE600] text-[#111316] px-2 py-0.5">
                        <span>DESTACADA</span>
                        <DiamondPips filled={3} total={3} tone="dark" />
                      </div>
                    )}
                    <CollectibleCard
                      card={CARD_MAP[card.cardId]}
                      finishId={card.finishId}
                      serial={card.serial}
                      pulledAt={card.pulledAt}
                      size="sm"
                      eager={true}
                      onClick={() => onInspectCard(card)}
                    />
                    <p className="text-xs font-medium text-[#111316] dark:text-[#F8FAFC]">{CARD_MAP[card.cardId].title}</p>
                    <p className="text-[11px] text-[#525866] dark:text-[#9AA3AF]">{FINISH_MAP[card.finishId].name}</p>
                    {isFavoriteRarity && (
                      <p
                        data-testid={`summary-favorite-rarity-${card.instanceId}`}
                        className="chamfer-sm bg-[#FFE600] text-[#111316] text-[10px] font-mono-num font-semibold uppercase tracking-[0.08em] px-2 py-0.5"
                      >
                        ★ Rareza predilecta
                      </p>
                    )}
                  </ChamferPanel>
                </div>
              );
            })}
          </div>
        </ChamferPanel>
      )}
      {celebratingToken && (
        <PirateTokenGrandReveal
          token={celebratingToken}
          onClose={() => setCelebratingToken(null)}
        />
      )}
    </section>
  );
}
