import { useEffect } from 'react';
import { Clock, Crown, Gift, Snowflake, Sparkles, Tag, X } from 'lucide-react';
import type { PackTokenDrop } from '../types/cards';
import {
  CHRISTMAS_TOKEN_IMAGE_URL,
  type ChristmasTokenBoostInfo,
  formatGoldenCountdown,
  SANTA_EVENT_DURATION_MS,
  SANTA_EVENT_PACK_COST,
} from '../utils/gameLogic';

const SANTA_MOTES = [
  { left: '5%', top: '84%', size: 7, dur: '6.8s', delay: '0s', dx: '14px', alpha: 0.6, kind: 'snow' },
  { left: '11%', top: '46%', size: 5, dur: '7.9s', delay: '0.9s', dx: '-12px', alpha: 0.5, kind: 'gold' },
  { left: '17%', top: '72%', size: 6, dur: '8.3s', delay: '0.3s', dx: '16px', alpha: 0.52, kind: 'ruby' },
  { left: '23%', top: '30%', size: 6, dur: '7.1s', delay: '1.8s', dx: '-10px', alpha: 0.48, kind: 'snow' },
  { left: '30%', top: '86%', size: 5, dur: '7.5s', delay: '0.6s', dx: '14px', alpha: 0.56, kind: 'emerald' },
  { left: '38%', top: '60%', size: 6, dur: '8.4s', delay: '1.5s', dx: '-14px', alpha: 0.5, kind: 'gold' },
  { left: '46%', top: '78%', size: 5, dur: '6.6s', delay: '0.2s', dx: '12px', alpha: 0.55, kind: 'snow' },
  { left: '54%', top: '42%', size: 7, dur: '7.7s', delay: '2.3s', dx: '-16px', alpha: 0.52, kind: 'ruby' },
  { left: '62%', top: '85%', size: 6, dur: '8.0s', delay: '1.1s', dx: '18px', alpha: 0.58, kind: 'gold' },
  { left: '69%', top: '52%', size: 5, dur: '6.9s', delay: '0.5s', dx: '-12px', alpha: 0.48, kind: 'emerald' },
  { left: '76%', top: '75%', size: 7, dur: '7.8s', delay: '2.0s', dx: '14px', alpha: 0.54, kind: 'snow' },
  { left: '83%', top: '36%', size: 5, dur: '6.7s', delay: '1.2s', dx: '-14px', alpha: 0.52, kind: 'gold' },
  { left: '90%', top: '82%', size: 6, dur: '8.5s', delay: '0.4s', dx: '-10px', alpha: 0.56, kind: 'ruby' },
  { left: '95%', top: '56%', size: 6, dur: '7.2s', delay: '1.9s', dx: '12px', alpha: 0.5, kind: 'snow' },
] as const;

const REVEAL_FLAKE_SPECS = Array.from({ length: 22 }, (_, i) => ({
  id: i,
  leftPct: (i * 4.7 + 2) % 98,
  size: 10 + (i % 4) * 5,
  drift: ((i % 2 === 0 ? 1 : -1) * (24 + (i % 5) * 14)),
  rot: (i % 2 === 0 ? 1 : -1) * (160 + (i % 4) * 60),
  dur: 2.8 + (i % 5) * 0.45,
  delay: (i * 0.14) % 1.9,
  color: i % 3 === 0 ? '#FEF08A' : i % 3 === 1 ? '#FFFFFF' : '#FDA4AF',
}));

const REVEAL_SPARK_BURST = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2;
  const dist = 165 + (i % 3) * 70;
  return {
    id: i,
    tx: Math.round(Math.cos(angle) * dist),
    ty: Math.round(Math.sin(angle) * dist),
    size: 16 + (i % 3) * 6,
    rot: (i % 2 === 0 ? 1 : -1) * 180,
    dur: 1.9 + (i % 4) * 0.35,
    delay: (i % 5) * 0.12,
    hue: i % 3 === 0 ? '#FDE047' : i % 3 === 1 ? '#FB7185' : '#34D399',
  };
});

const REVEAL_GLINTS = [
  { top: '12%', left: '14%', size: 22, dur: '1.9s', delay: '0.1s' },
  { top: '18%', left: '84%', size: 26, dur: '2.2s', delay: '0.4s' },
  { top: '76%', left: '16%', size: 20, dur: '2.1s', delay: '0.7s' },
  { top: '80%', left: '86%', size: 24, dur: '1.8s', delay: '0.2s' },
  { top: '44%', left: '8%', size: 18, dur: '2.4s', delay: '0.5s' },
  { top: '48%', left: '92%', size: 18, dur: '2.0s', delay: '0.8s' },
];

export function ChristmasBoostDayBanner({
  boostInfo,
  onOpenChristmasDayGift,
  christmasDayGiftClaimed,
}: {
  boostInfo: ChristmasTokenBoostInfo;
  onOpenChristmasDayGift?: () => void;
  christmasDayGiftClaimed?: boolean;
}) {
  if (!boostInfo.active || !boostInfo.isBoostDay || !boostInfo.label) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="christmas-boost-day-banner"
      className="relative z-30 border-b-2 border-[#F59E0B] bg-gradient-to-r from-[#450A0A] via-[#0B3B2E] to-[#450A0A] text-[#FEF9C3]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-center">
        <div className="inline-flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#FDE047] shrink-0" aria-hidden="true" />
          <span className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-[0.08em] text-[#FEF08A]">
            {boostInfo.label}
          </span>
          <Sparkles className="w-4 h-4 text-[#FDE047] shrink-0" aria-hidden="true" />
        </div>
        <span className="chamfer-sm bg-[#F59E0B]/22 border border-[#FDE047]/70 px-2.5 py-0.5 font-mono-num text-[11px] font-extrabold text-[#FEF08A]">
          ×{boostInfo.multiplier} PROBABILIDAD
        </span>
        <span className="text-[11px] sm:text-xs text-[#DCFCE7]/92">
          Hoy se celebra en el estudio: probabilidad multiplicada por <strong>×{boostInfo.multiplier}</strong> de encontrar el secreto <strong>Christmas Shop Token</strong> en sobres.
        </span>
        {onOpenChristmasDayGift && (
          <button
            type="button"
            onClick={onOpenChristmasDayGift}
            data-testid="christmas-day-banner-btn"
            className="chamfer-sm inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#FFE600] hover:bg-[#FEF08A] text-[#111316] border border-[#111316] font-display text-[11px] font-extrabold uppercase tracking-[0.06em] transition cursor-pointer"
          >
            <Gift className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{christmasDayGiftClaimed ? 'Ver carta navideña' : 'Abrir regalo de Navidad'}</span>
          </button>
        )}
      </div>
    </div>
  );
}

export function ChristmasTokenGrandReveal({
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
      aria-labelledby="christmas-token-grand-title"
      data-testid="christmas-token-grand-reveal"
      className="fixed inset-0 z-[90] flex items-center justify-center overflow-hidden px-4 py-6"
      style={{
        background:
          'radial-gradient(circle at 50% 46%, rgba(153, 27, 27, 0.94) 0%, rgba(6, 56, 40, 0.96) 52%, rgba(8, 12, 16, 0.98) 100%)',
      }}
    >
      {/* Layer 1: Dual rotating crimson/emerald/gold festive sunbursts */}
      <div
        aria-hidden="true"
        className="animate-pirate-sunburst pointer-events-none absolute left-1/2 top-1/2 w-[155vmax] h-[155vmax] opacity-40"
        style={{
          background:
            'repeating-conic-gradient(from 0deg, rgba(254, 240, 138, 0.36) 0deg 8deg, transparent 8deg 24deg)',
        }}
      />
      <div
        aria-hidden="true"
        className="animate-pirate-sunburst-reverse pointer-events-none absolute left-1/2 top-1/2 w-[140vmax] h-[140vmax] opacity-30"
        style={{
          background:
            'repeating-conic-gradient(from 12deg, rgba(225, 29, 72, 0.42) 0deg 6deg, rgba(16, 185, 129, 0.28) 6deg 12deg, transparent 12deg 30deg)',
        }}
      />

      {/* Layer 2: Triple expanding frosted-gold shockwaves */}
      <div
        aria-hidden="true"
        className="animate-pirate-ring pointer-events-none absolute left-1/2 top-1/2 w-[260px] h-[260px] rounded-full border-4 border-[#FDE047]"
      />
      <div
        aria-hidden="true"
        className="animate-pirate-ring pointer-events-none absolute left-1/2 top-1/2 w-[260px] h-[260px] rounded-full border-2 border-[#FFFFFF]/90"
        style={{ animationDelay: '0.45s' }}
      />
      <div
        aria-hidden="true"
        className="animate-pirate-ring pointer-events-none absolute left-1/2 top-1/2 w-[260px] h-[260px] rounded-full border-2 border-[#FB7185]"
        style={{ animationDelay: '0.9s' }}
      />

      {/* Layer 3: Cascading festive snowflakes & golden stars */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {REVEAL_FLAKE_SPECS.map((f) => (
          <div
            key={`xmas-flake-${f.id}`}
            className="animate-pirate-coin-rain absolute top-0 will-change-transform"
            style={
              {
                left: `${f.leftPct}%`,
                width: `${f.size}px`,
                height: `${f.size}px`,
                color: f.color,
                '--drift': `${f.drift}px`,
                '--rot': `${f.rot}deg`,
                '--dur': `${f.dur}s`,
                '--delay': `${f.delay}s`,
              } as React.CSSProperties
            }
          >
            <Snowflake className="w-full h-full drop-shadow-[0_0_8px_rgba(255,255,255,0.65)]" />
          </div>
        ))}
      </div>

      {/* Layer 4: Radial festive spark burst erupting from token */}
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2">
        {REVEAL_SPARK_BURST.map((s) => (
          <div
            key={`xmas-burst-${s.id}`}
            className="animate-pirate-coin-burst absolute -translate-x-1/2 -translate-y-1/2 will-change-transform"
            style={
              {
                width: `${s.size}px`,
                height: `${s.size}px`,
                color: s.hue,
                '--tx': `${s.tx}px`,
                '--ty': `${s.ty}px`,
                '--rot': `${s.rot}deg`,
                '--dur': `${s.dur}s`,
                '--delay': `${s.delay}s`,
              } as React.CSSProperties
            }
          >
            <Sparkles className="w-full h-full drop-shadow-[0_0_12px_rgba(254,240,138,0.8)]" />
          </div>
        ))}
      </div>

      {/* Layer 5: Crisp diamond glints */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {REVEAL_GLINTS.map((g, idx) => (
          <svg
            key={`xmas-glint-${idx}`}
            viewBox="0 0 24 24"
            className="animate-pirate-glint absolute text-[#FEF9C3] drop-shadow-[0_0_12px_rgba(254,240,138,0.95)]"
            style={
              {
                top: g.top,
                left: g.left,
                width: `${g.size}px`,
                height: `${g.size}px`,
                '--dur': g.dur,
                '--delay': g.delay,
              } as React.CSSProperties
            }
          >
            <path
              fill="currentColor"
              d="M12 0L14.8 9.2L24 12L14.8 14.8L12 24L9.2 14.8L0 12L9.2 9.2Z"
            />
          </svg>
        ))}
      </div>

      {/* Main Focal Reveal */}
      <div className="animate-pirate-gold-burst relative z-10 flex flex-col items-center text-center max-w-xl w-full gap-4">
        <div className="inline-flex items-center gap-2 chamfer-sm bg-[#450A0A]/80 border border-[#FDE047]/80 px-3.5 py-1 text-[11px] font-mono-num font-bold uppercase tracking-[0.22em] text-[#FEF08A] shadow-[0_0_24px_rgba(245,158,11,0.35)]">
          <Gift className="w-3.5 h-3.5" aria-hidden="true" />
          <span>¡Hallazgo Secreto Navideño!</span>
        </div>

        {/* Hero Token Medallion */}
        <div className="relative flex items-center justify-center my-1">
          <div
            aria-hidden="true"
            className="absolute inset-0 scale-125 rounded-full opacity-65 blur-2xl"
            style={{
              background:
                'radial-gradient(circle, rgba(254,240,138,0.8) 0%, rgba(225,29,72,0.45) 45%, transparent 72%)',
            }}
          />
          <img
            src={token.imageUrl || CHRISTMAS_TOKEN_IMAGE_URL}
            alt="Christmas Shop Access Token"
            referrerPolicy="no-referrer"
            className="animate-pirate-token-hero relative w-44 h-44 sm:w-56 sm:h-56 object-contain drop-shadow-[0_18px_40px_rgba(254,240,138,0.6)]"
          />
        </div>

        <div className="space-y-1.5">
          <p className="font-mono-num text-[11px] uppercase tracking-[0.24em] text-[#A7F3D0] font-bold">
            Regalo de Papá Noel para todo el mundo
          </p>
          <h2
            id="christmas-token-grand-title"
            className="font-display text-3xl sm:text-5xl font-extrabold uppercase tracking-tight leading-[0.98] bg-clip-text text-transparent"
            style={{
              backgroundImage:
                'linear-gradient(180deg, #FFFFFF 0%, #FEF08A 35%, #F59E0B 72%, #FB7185 100%)',
            }}
          >
            Christmas Shop Token
          </h2>
          <p className="text-xs sm:text-sm text-[#FEF9C3]/92 max-w-md mx-auto leading-relaxed pt-1">
            ¡Se activa una fiesta de <strong>3 minutos</strong>! Todos los sobres del juego costarán <strong>{SANTA_EVENT_PACK_COST} monedas</strong> y saldrán en acabados navideños raros, <strong>Oro Macizo</strong> o acabados raros del archivo.
          </p>
        </div>

        {token.refundCoins > 0 && (
          <div className="chamfer-sm bg-[#052E24]/90 border border-[#34D399]/70 px-4 py-1.5 text-xs font-mono-num font-bold text-[#A7F3D0]">
            Reembolso instantáneo del sobre: +{token.refundCoins} monedas
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          data-testid="christmas-token-reveal-close-btn"
          className="chamfer-btn tactical-sweep mt-2 px-8 py-3 bg-gradient-to-b from-[#FEF08A] via-[#F59E0B] to-[#D97706] text-[#3B0A0A] font-display font-extrabold text-sm sm:text-base uppercase tracking-wide border-2 border-[#FFFBEB] shadow-[0_12px_32px_rgba(245,158,11,0.5)] hover:brightness-105 cursor-pointer"
        >
          ¡Abrir Regalo de Papá Noel!
        </button>
      </div>
    </div>
  );
}

export function SantaEventBackdrop() {
  return (
    <div
      aria-hidden="true"
      data-testid="santa-event-backdrop"
      className="pointer-events-none fixed inset-0 z-[1] overflow-hidden"
    >
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 12% 10%, rgba(225, 29, 72, 0.14) 0%, transparent 45%), radial-gradient(ellipse at 88% 12%, rgba(16, 185, 129, 0.14) 0%, transparent 45%), radial-gradient(ellipse at 50% 95%, rgba(245, 158, 11, 0.12) 0%, transparent 56%)',
        }}
      />

      {SANTA_MOTES.map((m, idx) => (
        <span
          key={idx}
          className="animate-golden-mote absolute rounded-full"
          style={
            {
              left: m.left,
              top: m.top,
              width: `${m.size}px`,
              height: `${m.size}px`,
              background:
                m.kind === 'snow'
                  ? 'radial-gradient(circle, #FFFFFF 0%, #E0F2FE 100%)'
                  : m.kind === 'gold'
                  ? 'linear-gradient(135deg, #FEF08A 0%, #F59E0B 100%)'
                  : m.kind === 'ruby'
                  ? 'linear-gradient(135deg, #FDA4AF 0%, #E11D48 100%)'
                  : 'linear-gradient(135deg, #6EE7B7 0%, #059669 100%)',
              boxShadow:
                m.kind === 'snow'
                  ? '0 0 8px rgba(255,255,255,0.65)'
                  : m.kind === 'gold'
                  ? '0 0 8px rgba(245,158,11,0.55)'
                  : m.kind === 'ruby'
                  ? '0 0 8px rgba(225,29,72,0.5)'
                  : '0 0 8px rgba(16,185,129,0.5)',
              '--mote-dur': m.dur,
              '--mote-delay': m.delay,
              '--mote-dx': m.dx,
              '--mote-alpha': m.alpha,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

interface SantaEventCountdownBannerProps {
  remainingMs: number;
  compact?: boolean;
  showGoToPacks?: boolean;
  onGoToPacks?: () => void;
  onOpenDetails: () => void;
}

export function SantaEventCountdownBanner({
  remainingMs,
  compact = false,
  showGoToPacks = false,
  onGoToPacks,
  onOpenDetails,
}: SantaEventCountdownBannerProps) {
  const formatted = formatGoldenCountdown(remainingMs);
  const pct = Math.max(0, Math.min(100, (remainingMs / SANTA_EVENT_DURATION_MS) * 100));

  return (
    <div
      role="region"
      aria-label="Evento Regalo de Papá Noel activo"
      data-testid="santa-event-countdown-banner"
      className="relative z-30 border-b-2 border-[#FDE047] bg-gradient-to-r from-[#5A0E1C] via-[#0B3B2E] to-[#5A0E1C] text-[#FFFBEB] santa-banner-gleam"
    >
      <div
        className={`max-w-7xl mx-auto px-4 sm:px-8 flex flex-wrap items-center justify-between gap-3 ${
          compact ? 'py-2' : 'py-2.5'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={CHRISTMAS_TOKEN_IMAGE_URL}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-9 h-9 object-contain drop-shadow-[0_0_10px_rgba(254,240,138,0.65)] shrink-0"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-[0.08em] text-[#FEF08A]">
                Regalo de Papá Noel
              </span>
              <span className="chamfer-sm bg-[#10B981]/25 border border-[#6EE7B7]/65 px-2 py-0.5 font-mono-num text-[10.5px] font-bold text-[#ECFDF5]">
                Sobres a {SANTA_EVENT_PACK_COST} M.
              </span>
              <span className="chamfer-sm bg-[#E11D48]/30 border border-[#FDA4AF]/65 px-2 py-0.5 font-mono-num text-[10.5px] font-bold text-[#FFE4E6]">
                Navidad rara · Oro Macizo · Raros
              </span>
            </div>
            {!compact && (
              <p className="text-[11px] text-[#FEF9C3]/88 truncate hidden sm:block">
                Evento secreto navideño activo: ¡todos los sobres cuestan {SANTA_EVENT_PACK_COST} monedas y traen acabados navideños raros, Oro Macizo o acabados raros del juego!
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 ml-auto shrink-0">
          <div className="flex items-center gap-2 chamfer-sm bg-[#1A080C] border border-[#FDE047]/80 px-3 py-1 shadow-inner">
            <Clock className="w-3.5 h-3.5 text-[#FDE047]" aria-hidden="true" />
            <span
              data-testid="santa-event-timer"
              className="font-mono-num text-sm sm:text-base font-extrabold tracking-wider text-[#FEF08A]"
            >
              {formatted}
            </span>
          </div>

          {showGoToPacks && onGoToPacks && (
            <button
              type="button"
              onClick={onGoToPacks}
              data-testid="santa-banner-go-packs-btn"
              className="chamfer-sm px-3 py-1.5 bg-gradient-to-b from-[#FEF08A] via-[#F59E0B] to-[#D97706] text-[#3B0A0A] font-display text-xs font-extrabold tracking-tight border border-[#FFFBEB]/80 hover:brightness-105 cursor-pointer whitespace-nowrap"
            >
              Ir a Sobres
            </button>
          )}

          <button
            type="button"
            onClick={onOpenDetails}
            data-testid="santa-banner-details-btn"
            className="chamfer-sm px-2.5 py-1.5 bg-[#064E3B] hover:bg-[#047857] text-[#FEF9C3] border border-[#FDE047]/65 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors"
          >
            Ver aviso
          </button>
        </div>
      </div>

      <div className="h-[3px] w-full bg-[#1F070A]">
        <div
          className="h-full bg-gradient-to-r from-[#E11D48] via-[#FEF08A] to-[#10B981] transition-[width] duration-300 ease-linear"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

interface SantaEventAnnouncementModalProps {
  open: boolean;
  remainingMs: number;
  onGoToPacks: () => void;
  onClose: () => void;
}

export function SantaEventAnnouncementModal({
  open,
  remainingMs,
  onGoToPacks,
  onClose,
}: SantaEventAnnouncementModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const formatted = formatGoldenCountdown(remainingMs);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="santa-event-modal-title"
      data-testid="santa-event-announcement-modal"
      className="fixed inset-0 z-[85] flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      style={{
        background:
          'radial-gradient(circle at 50% 42%, rgba(153, 27, 27, 0.88) 0%, rgba(6, 56, 40, 0.94) 56%, rgba(8, 10, 14, 0.98) 100%)',
      }}
    >
      <div
        aria-hidden="true"
        className="animate-pirate-sunburst pointer-events-none fixed left-1/2 top-1/2 w-[140vmax] h-[140vmax] opacity-20"
        style={{
          background:
            'repeating-conic-gradient(from 0deg, rgba(254, 240, 138, 0.34) 0deg 8deg, transparent 8deg 26deg)',
        }}
      />

      <div className="animate-pirate-gold-burst relative z-10 w-full max-w-2xl p-[2px] chamfer-lg bg-gradient-to-br from-[#FEF08A] via-[#E11D48] to-[#10B981] shadow-[0_24px_60px_rgba(225,29,72,0.34)]">
        <div className="chamfer-lg bg-gradient-to-b from-[#2E0A12] via-[#0B2E24] to-[#081A15] text-[#FFFBEB] p-6 sm:p-8 space-y-5 relative overflow-hidden">
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar aviso del Regalo de Papá Noel"
            className="absolute top-4 right-4 w-8 h-8 chamfer-sm bg-[#450A0A] border border-[#FDE047]/65 text-[#FEF08A] hover:bg-[#FEF08A] hover:text-[#450A0A] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="flex flex-col items-center text-center gap-3 pt-1">
            <div className="inline-flex items-center gap-2 chamfer-sm bg-[#10B981]/20 border border-[#FDE047]/70 px-3 py-1 text-[11px] font-mono-num font-bold uppercase tracking-[0.18em] text-[#FEF08A]">
              <Gift className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Christmas Shop Token Activado</span>
            </div>

            <div className="flex items-center justify-center gap-4">
              <img
                src={CHRISTMAS_TOKEN_IMAGE_URL}
                alt="Christmas Shop Access Token"
                referrerPolicy="no-referrer"
                className="w-16 h-16 sm:w-20 sm:h-20 object-contain drop-shadow-[0_8px_18px_rgba(254,240,138,0.55)] shrink-0"
              />
              <div className="text-left">
                <h2
                  id="santa-event-modal-title"
                  className="font-display text-2xl sm:text-4xl font-extrabold uppercase tracking-tight leading-none bg-clip-text text-transparent"
                  style={{
                    backgroundImage:
                      'linear-gradient(180deg, #FFFFFF 0%, #FEF08A 42%, #F59E0B 78%, #FB7185 100%)',
                  }}
                >
                  ¡REGALO DE PAPÁ NOEL!
                </h2>
                <p className="text-xs sm:text-sm text-[#FEF9C3]/92 mt-1.5 leading-snug">
                  Un regalo para todo el mundo: durante <strong>3 minutos</strong>, la tienda entera se viste de Navidad y todos los sobres cuestan <strong>{SANTA_EVENT_PACK_COST} monedas</strong>.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="chamfer-sm bg-[#142F27]/90 border border-[#FDE047]/50 p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 text-[#FEF08A]">
                <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="font-display text-xs font-bold uppercase tracking-wide">
                  3:00 Minutos
                </span>
              </div>
              <p className="text-xs text-[#ECFDF5]/88 leading-relaxed">
                Toda la interfaz brilla con ambiente navideño festivo durante <strong>180 segundos</strong> sin interrupciones.
              </p>
            </div>

            <div className="chamfer-sm bg-[#3A0C16]/90 border border-[#FDA4AF]/55 p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 text-[#FEF08A]">
                <Tag className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="font-display text-xs font-bold uppercase tracking-wide">
                  Sobres a {SANTA_EVENT_PACK_COST} M.
                </span>
              </div>
              <p className="text-xs text-[#FFE4E6]/90 leading-relaxed">
                Todos los sobres de la tienda bajan a <strong>{SANTA_EVENT_PACK_COST} monedas</strong> durante el evento, incluidos los sobres especiales.
              </p>
            </div>

            <div className="chamfer-sm bg-[#142F27]/90 border border-[#6EE7B7]/55 p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 text-[#FEF08A]">
                <Crown className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="font-display text-xs font-bold uppercase tracking-wide">
                  Acabados Épicos
                </span>
              </div>
              <p className="text-xs text-[#ECFDF5]/88 leading-relaxed">
                Salen en <strong>acabados navideños raros</strong>, en <strong>Oro Macizo</strong> o en los <strong>acabados más raros</strong> del juego.
              </p>
            </div>
          </div>

          <div className="chamfer-sm bg-[#0E1E19] border border-[#FDE047]/65 px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Snowflake className="w-5 h-5 text-[#FDE047]" aria-hidden="true" />
              <div className="text-xs">
                <p className="text-[#A7F3D0]/85 uppercase font-mono-num tracking-wider text-[10px]">
                  Tiempo restante del regalo
                </p>
                <p className="font-mono-num text-xl font-extrabold text-[#FEF08A]">
                  {formatted}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onGoToPacks}
                data-testid="santa-modal-go-packs-btn"
                className="chamfer-btn tactical-sweep px-6 py-2.5 bg-gradient-to-b from-[#FEF08A] via-[#F59E0B] to-[#D97706] text-[#3B0A0A] font-display font-extrabold text-sm tracking-tight border border-[#FFFBEB]/80 shadow-[0_8px_22px_rgba(245,158,11,0.4)] hover:brightness-105 cursor-pointer whitespace-nowrap"
              >
                ¡Abrir sobres a {SANTA_EVENT_PACK_COST} M.!
              </button>
              <button
                type="button"
                onClick={onClose}
                data-testid="santa-modal-close-btn"
                className="chamfer-btn px-4 py-2.5 bg-[#064E3B] hover:bg-[#047857] text-[#FFFBEB] border border-[#FDE047]/55 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
