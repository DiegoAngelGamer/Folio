import { useEffect } from 'react';
import { Clock, Coins, Crown, Sparkles, Tag, X } from 'lucide-react';
import {
  formatGoldenCountdown,
  GOLDEN_EVENT_DURATION_MS,
  GOLDEN_EVENT_EXTENSION_MS,
  GOLDEN_EVENT_MAX_EXTENSIONS,
  GOLDEN_EVENT_PACK_COST,
  PIRATE_TOKEN_IMAGE_URL,
} from '../utils/gameLogic';

const GOLDEN_MOTES = [
  { left: '6%', top: '82%', size: 6, dur: '6.4s', delay: '0s', dx: '14px', alpha: 0.55 },
  { left: '12%', top: '48%', size: 4, dur: '7.8s', delay: '1.1s', dx: '-12px', alpha: 0.45 },
  { left: '18%', top: '76%', size: 7, dur: '8.2s', delay: '0.4s', dx: '18px', alpha: 0.5 },
  { left: '24%', top: '34%', size: 5, dur: '6.9s', delay: '2.2s', dx: '-10px', alpha: 0.42 },
  { left: '31%', top: '88%', size: 6, dur: '7.4s', delay: '0.8s', dx: '12px', alpha: 0.55 },
  { left: '39%', top: '62%', size: 4, dur: '8.6s', delay: '1.9s', dx: '-16px', alpha: 0.4 },
  { left: '46%', top: '79%', size: 5, dur: '6.7s', delay: '0.2s', dx: '10px', alpha: 0.48 },
  { left: '54%', top: '44%', size: 6, dur: '7.5s', delay: '2.7s', dx: '-14px', alpha: 0.5 },
  { left: '61%', top: '86%', size: 7, dur: '8.1s', delay: '1.4s', dx: '16px', alpha: 0.56 },
  { left: '68%', top: '54%', size: 4, dur: '6.5s', delay: '0.6s', dx: '-12px', alpha: 0.44 },
  { left: '74%', top: '74%', size: 6, dur: '7.9s', delay: '2.4s', dx: '12px', alpha: 0.52 },
  { left: '81%', top: '38%', size: 5, dur: '6.8s', delay: '1.2s', dx: '-14px', alpha: 0.45 },
  { left: '88%', top: '84%', size: 7, dur: '8.4s', delay: '0.3s', dx: '-10px', alpha: 0.55 },
  { left: '94%', top: '58%', size: 5, dur: '7.1s', delay: '2.0s', dx: '12px', alpha: 0.46 },
];

export function GoldenEventBackdrop() {
  return (
    <div
      aria-hidden="true"
      data-testid="golden-event-backdrop"
      className="pointer-events-none fixed inset-0 z-[1] overflow-hidden"
    >
      {/* Warm luxury ambient gold glow */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 10%, rgba(217, 155, 38, 0.11) 0%, rgba(180, 122, 20, 0.04) 44%, transparent 74%)',
        }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-40"
        style={{
          background:
            'linear-gradient(to top, rgba(180, 122, 20, 0.10) 0%, rgba(217, 155, 38, 0.03) 55%, transparent 100%)',
        }}
      />

      {/* Subtle floating golden particles */}
      {GOLDEN_MOTES.map((m, idx) => (
        <span
          key={idx}
          className="animate-golden-mote absolute rounded-[1px]"
          style={
            {
              left: m.left,
              top: m.top,
              width: `${m.size}px`,
              height: `${m.size}px`,
              background:
                idx % 2 === 0
                  ? 'linear-gradient(135deg, #F5D061 0%, #D99B26 60%, #925B08 100%)'
                  : 'linear-gradient(135deg, #EAB308 0%, #B45309 100%)',
              boxShadow: '0 0 6px rgba(217, 155, 38, 0.45)',
              '--mote-dur': m.dur,
              '--mote-delay': m.delay,
              '--mote-dx': m.dx,
              '--mote-alpha': m.alpha * 0.72,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

interface GoldenEventCountdownBannerProps {
  remainingMs: number;
  extensionsUsed?: number;
  compact?: boolean;
  showGoToPacks?: boolean;
  onGoToPacks?: () => void;
  onOpenDetails: () => void;
}

export function GoldenEventCountdownBanner({
  remainingMs,
  extensionsUsed = 0,
  compact = false,
  showGoToPacks = false,
  onGoToPacks,
  onOpenDetails,
}: GoldenEventCountdownBannerProps) {
  const safeExtensions = Math.max(0, Math.min(GOLDEN_EVENT_MAX_EXTENSIONS, Math.floor(extensionsUsed)));
  const totalDurationMs = GOLDEN_EVENT_DURATION_MS + safeExtensions * GOLDEN_EVENT_EXTENSION_MS;
  const formatted = formatGoldenCountdown(remainingMs);
  const pct = Math.max(0, Math.min(100, (remainingMs / totalDurationMs) * 100));

  return (
    <div
      role="region"
      aria-label="Evento Fiebre del Oro Pirata activo"
      data-testid="golden-event-countdown-banner"
      className="relative z-30 border-b-2 border-[#CA8A04] bg-gradient-to-r from-[#1A1204] via-[#2B1D06] to-[#1A1204] text-[#FEF3C7] golden-banner-gleam"
    >
      <div
        className={`max-w-7xl mx-auto px-4 sm:px-8 flex flex-wrap items-center justify-between gap-3 ${
          compact ? 'py-2' : 'py-2.5'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 chamfer-sm bg-gradient-to-br from-[#F5D061] via-[#D99B26] to-[#854D0E] border border-[#FDE047]/65 flex items-center justify-center shrink-0 shadow-[0_0_10px_rgba(217,155,38,0.4)]">
            <Crown className="w-4 h-4 text-[#3B1702]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-[0.08em] text-[#F5D061]">
                Fiebre del Oro Pirata
              </span>
              <span className="chamfer-sm bg-[#EAB308]/16 border border-[#EAB308]/50 px-2 py-0.5 font-mono-num text-[10.5px] font-bold text-[#FDE68A]">
                Sobres a {GOLDEN_EVENT_PACK_COST} M.
              </span>
              <span className="chamfer-sm bg-[#EAB308]/16 border border-[#EAB308]/50 px-2 py-0.5 font-mono-num text-[10.5px] font-bold text-[#FDE68A]">
                100% Acabado «Oro Macizo»
              </span>
            </div>
            {!compact && (
              <p className="text-[11px] text-[#FDE68A]/80 truncate hidden sm:block">
                Evento secreto activo: todos los sobres cuestan {GOLDEN_EVENT_PACK_COST} monedas y garantizan el baño exclusivo Oro Macizo.
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 ml-auto shrink-0">
          {safeExtensions > 0 && (
            <span
              data-testid="golden-event-extensions-badge"
              className="chamfer-sm bg-[#EAB308]/20 border border-[#FDE047]/65 px-2 py-1 font-mono-num text-[10.5px] font-bold text-[#FDE047] whitespace-nowrap"
              title={`Duración extendida +${safeExtensions * 30} s por encontrar otro token (${safeExtensions}/${GOLDEN_EVENT_MAX_EXTENSIONS})`}
            >
              +{safeExtensions * 30}s ({safeExtensions}/{GOLDEN_EVENT_MAX_EXTENSIONS})
            </span>
          )}
          <div className="flex items-center gap-2 chamfer-sm bg-[#120B02] border border-[#CA8A04]/80 px-3 py-1 shadow-inner">
            <Clock className="w-3.5 h-3.5 text-[#EAB308]" aria-hidden="true" />
            <span
              data-testid="golden-event-timer"
              className="font-mono-num text-sm sm:text-base font-extrabold tracking-wider text-[#F5D061]"
            >
              {formatted}
            </span>
          </div>

          {showGoToPacks && onGoToPacks && (
            <button
              type="button"
              onClick={onGoToPacks}
              data-testid="golden-banner-go-packs-btn"
              className="chamfer-sm px-3 py-1.5 bg-gradient-to-b from-[#F5D061] via-[#EAB308] to-[#CA8A04] text-[#3B1702] font-display text-xs font-extrabold tracking-tight border border-[#FDE68A]/75 hover:brightness-105 cursor-pointer whitespace-nowrap"
            >
              Ir a Sobres
            </button>
          )}

          <button
            type="button"
            onClick={onOpenDetails}
            data-testid="golden-banner-details-btn"
            className="chamfer-sm px-2.5 py-1.5 bg-[#2A1C05] hover:bg-[#3E2A08] text-[#FDE68A] border border-[#CA8A04]/60 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors"
          >
            Ver aviso
          </button>
        </div>
      </div>

      {/* Smooth golden duration progress bar */}
      <div className="h-[3px] w-full bg-[#120B02]">
        <div
          className="h-full bg-gradient-to-r from-[#92400E] via-[#D99B26] to-[#F5D061] transition-[width] duration-300 ease-linear"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

interface GoldenEventAnnouncementModalProps {
  open: boolean;
  tokensFound: number;
  remainingMs: number;
  extensionsUsed?: number;
  onGoToPacks: () => void;
  onClose: () => void;
}

export function GoldenEventAnnouncementModal({
  open,
  tokensFound,
  remainingMs,
  extensionsUsed = 0,
  onGoToPacks,
  onClose,
}: GoldenEventAnnouncementModalProps) {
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
  const hasTokenThreshold = tokensFound >= 5;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="golden-event-modal-title"
      data-testid="golden-event-announcement-modal"
      className="fixed inset-0 z-[85] flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      style={{
        background:
          'radial-gradient(circle at 50% 45%, rgba(92, 56, 5, 0.90) 0%, rgba(24, 15, 3, 0.96) 52%, rgba(8, 7, 5, 0.98) 100%)',
      }}
    >
      {/* Animated Sunburst Halo */}
      <div
        aria-hidden="true"
        className="animate-pirate-sunburst pointer-events-none fixed left-1/2 top-1/2 w-[140vmax] h-[140vmax] opacity-20"
        style={{
          background:
            'repeating-conic-gradient(from 0deg, rgba(217, 155, 38, 0.36) 0deg 8deg, transparent 8deg 26deg)',
        }}
      />

      <div className="animate-pirate-gold-burst relative z-10 w-full max-w-2xl p-[2px] chamfer-lg bg-gradient-to-br from-[#F5D061] via-[#D99B26] to-[#78350F] shadow-[0_24px_60px_rgba(180,122,20,0.34)]">
        <div className="chamfer-lg bg-gradient-to-b from-[#231705] via-[#171004] to-[#100B03] text-[#FEF3C7] p-6 sm:p-8 space-y-5 relative overflow-hidden">
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar aviso de Fiebre del Oro"
            className="absolute top-4 right-4 w-8 h-8 chamfer-sm bg-[#2D1F08] border border-[#CA8A04]/55 text-[#F5D061] hover:bg-[#EAB308] hover:text-[#1F1403] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>

          {/* Header Crest */}
          <div className="flex flex-col items-center text-center gap-3 pt-1">
            <div className="inline-flex items-center gap-2 chamfer-sm bg-[#EAB308]/14 border border-[#CA8A04]/70 px-3 py-1 text-[11px] font-mono-num font-bold uppercase tracking-[0.18em] text-[#F5D061]">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {hasTokenThreshold
                  ? `Evento Secreto Activado · ${tokensFound}.º Token Pirata`
                  : 'Evento Secreto Activado · Fiebre del Oro'}
              </span>
            </div>

            <div className="flex items-center justify-center gap-4">
              <img
                src={PIRATE_TOKEN_IMAGE_URL}
                alt="Pirate Shop Access Token"
                referrerPolicy="no-referrer"
                className="w-16 h-16 sm:w-20 sm:h-20 object-contain drop-shadow-[0_8px_18px_rgba(217,155,38,0.5)] shrink-0"
              />
              <div className="text-left">
                <h2
                  id="golden-event-modal-title"
                  className="font-display text-2xl sm:text-4xl font-extrabold uppercase tracking-tight leading-none bg-clip-text text-transparent"
                  style={{
                    backgroundImage:
                      'linear-gradient(180deg, #FDE68A 0%, #EAB308 50%, #B45309 90%, #F5D061 100%)',
                  }}
                >
                  ¡FIEBRE DEL ORO PIRATA!
                </h2>
                <p className="text-xs sm:text-sm text-[#FDE68A]/90 mt-1.5 leading-snug">
                  {hasTokenThreshold ? (
                    <>
                      Has acumulado <strong>{tokensFound}</strong> Pirate Shop Access Tokens y desatado el tesoro dorado durante <strong>3 minutos</strong>.
                    </>
                  ) : (
                    <>
                      Has desatado el tesoro dorado pirata durante <strong>3 minutos</strong>.
                    </>
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* Crystal-clear 3 Rules Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="chamfer-sm bg-[#241806] border border-[#CA8A04]/55 p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 text-[#F5D061]">
                <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="font-display text-xs font-bold uppercase tracking-wide">
                  3:00 Minutos
                </span>
              </div>
              <p className="text-xs text-[#FEF3C7]/85 leading-relaxed">
                Toda la interfaz se tiñe de oro durante <strong>180 segundos</strong>. Si encuentras otro token activo, suma <strong>+30 s</strong> (máx. <strong>{GOLDEN_EVENT_MAX_EXTENSIONS}</strong> veces).
              </p>
            </div>

            <div className="chamfer-sm bg-[#241806] border border-[#CA8A04]/55 p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 text-[#F5D061]">
                <Tag className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="font-display text-xs font-bold uppercase tracking-wide">
                  Sobres a 100 M.
                </span>
              </div>
              <p className="text-xs text-[#FEF3C7]/85 leading-relaxed">
                Todos los sobres de la tienda bajan temporalmente a <strong>{GOLDEN_EVENT_PACK_COST} monedas</strong>, sin importar su precio normal.
              </p>
            </div>

            <div className="chamfer-sm bg-[#241806] border border-[#CA8A04]/55 p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 text-[#F5D061]">
                <Crown className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="font-display text-xs font-bold uppercase tracking-wide">
                  Acabado «Oro Macizo»
                </span>
              </div>
              <p className="text-xs text-[#FEF3C7]/85 leading-relaxed">
                <strong>100%</strong> de las cartas obtenidas en sobres durante el evento salen con el acabado exclusivo <strong>Oro Macizo</strong>.
              </p>
            </div>
          </div>

          {/* Live Timer & Actions */}
          <div className="chamfer-sm bg-[#120C03] border border-[#CA8A04]/65 px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Coins className="w-5 h-5 text-[#EAB308]" aria-hidden="true" />
              <div className="text-xs">
                <p className="text-[#FDE68A]/80 uppercase font-mono-num tracking-wider text-[10px]">
                  Tiempo restante del evento
                </p>
                <p className="font-mono-num text-xl font-extrabold text-[#F5D061]">
                  {formatted}
                  {extensionsUsed > 0 && (
                    <span className="ml-2 text-xs font-bold text-[#FDE047]">
                      (+{extensionsUsed * 30} s · {extensionsUsed}/{GOLDEN_EVENT_MAX_EXTENSIONS})
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onGoToPacks}
                data-testid="golden-modal-go-packs-btn"
                className="chamfer-btn tactical-sweep px-6 py-2.5 bg-gradient-to-b from-[#F5D061] via-[#EAB308] to-[#CA8A04] text-[#3B1702] font-display font-extrabold text-sm tracking-tight border border-[#FDE68A]/80 shadow-[0_8px_22px_rgba(180,122,20,0.38)] hover:brightness-105 cursor-pointer whitespace-nowrap"
              >
                ¡Ir a abrir sobres a 100 M.!
              </button>
              <button
                type="button"
                onClick={onClose}
                data-testid="golden-modal-close-btn"
                className="chamfer-btn px-4 py-2.5 bg-[#2A1D06] hover:bg-[#3A280A] text-[#FEF3C7] border border-[#CA8A04]/50 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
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
