import { useEffect, useState } from 'react';
import { Check, Eye, Gift, Music, Snowflake, Sparkles, X } from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { CHRISTMAS_2026_GIFT_CARD_ID } from '../utils/gameLogic';
import { soundEngine } from '../utils/soundEngine';
import { CollectibleCard } from './CollectibleCard';
import { ChamferPanel, TacticalButton } from './TacticalUI';

interface ChristmasDayGiftModalProps {
  open: boolean;
  claimed: boolean;
  serial?: number;
  onClaim: () => void;
  onInspect: () => void;
  onClose: () => void;
}

const MODAL_SNOWFLAKES = [
  { left: '6%', top: '12%', size: 16, rot: 14, color: 'text-[#E0F2FE]/35' },
  { left: '16%', top: '82%', size: 14, rot: -18, color: 'text-[#FDE68A]/35' },
  { left: '38%', top: '8%', size: 12, rot: 25, color: 'text-[#FECDD3]/30' },
  { left: '64%', top: '88%', size: 15, rot: -12, color: 'text-[#BAE6FD]/30' },
  { left: '84%', top: '14%', size: 18, rot: 20, color: 'text-[#FDE047]/30' },
  { left: '92%', top: '76%', size: 13, rot: -26, color: 'text-[#A7F3D0]/35' },
] as const;

const CLAIM_BURST_STARS = Array.from({ length: 12 }, (_, i) => {
  const angle = (i / 12) * Math.PI * 2;
  const dist = 120 + (i % 3) * 42;
  return {
    id: i,
    tx: Math.round(Math.cos(angle) * dist),
    ty: Math.round(Math.sin(angle) * dist),
    size: 14 + (i % 3) * 5,
    rot: (i % 2 === 0 ? 1 : -1) * 160,
    dur: 1.5 + (i % 3) * 0.25,
    delay: (i % 4) * 0.06,
    color: i % 3 === 0 ? '#FFE600' : i % 3 === 1 ? '#FDA4AF' : '#6EE7B7',
  };
});

export function ChristmasDayGiftModal({
  open,
  claimed,
  serial = 1,
  onClaim,
  onInspect,
  onClose,
}: ChristmasDayGiftModalProps) {
  const [burstKey, setBurstKey] = useState(0);
  const giftCard = CARD_MAP[CHRISTMAS_2026_GIFT_CARD_ID];

  useEffect(() => {
    if (!open) return;
    soundEngine.playChristmasDayGreeting();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open || !giftCard) return null;

  const handleClaimClick = () => {
    if (claimed) {
      onInspect();
      return;
    }
    setBurstKey((k) => k + 1);
    onClaim();
  };

  const handleReplaySound = () => {
    if (claimed) {
      soundEngine.playChristmasDayGiftFanfare();
    } else {
      soundEngine.playChristmasDayGreeting();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 overflow-y-auto bg-[#040D10]/85 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="christmas-day-gift-title"
      data-testid="christmas-day-gift-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Ambient celebratory crimson/emerald/gold radial wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 28% 30%, rgba(225,29,72,0.2) 0%, transparent 45%), radial-gradient(circle at 75% 24%, rgba(16,185,129,0.2) 0%, transparent 46%), radial-gradient(circle at 50% 80%, rgba(245,158,11,0.16) 0%, transparent 52%)',
        }}
      />

      <div className="relative w-full max-w-4xl my-auto animate-tactical-enter">
        <ChamferPanel
          variant="dark"
          cut="lg"
          showMarks
          className="shadow-[0_32px_90px_-16px_rgba(190,18,60,0.55)]"
          innerClassName="relative overflow-hidden border-2 border-[#FDE047]/65 bg-gradient-to-br from-[#071B16] via-[#0D1E28] to-[#2B0C18] text-white"
        >
          {/* Festive Top Ribbon Strip */}
          <div
            aria-hidden="true"
            className="h-2 w-full"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-45deg, #BE123C 0px, #BE123C 14px, #FDE047 14px, #FDE047 26px, #059669 26px, #059669 40px, #7DD3FC 40px, #7DD3FC 52px)',
            }}
          />

          {/* Subtle architectural blueprint lines & floating snowflakes */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.12]"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(254,240,138,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(125,211,252,0.28) 1px, transparent 1px)',
              backgroundSize: '40px 40px',
            }}
          />
          {MODAL_SNOWFLAKES.map((flake, idx) => (
            <Snowflake
              key={idx}
              aria-hidden="true"
              className={`pointer-events-none absolute ${flake.color}`}
              style={{
                left: flake.left,
                top: flake.top,
                width: `${flake.size}px`,
                height: `${flake.size}px`,
                transform: `rotate(${flake.rot}deg)`,
              }}
            />
          ))}

          {/* Header Controls */}
          <button
            type="button"
            onClick={handleReplaySound}
            aria-label="Reproducir efecto de sonido navideño"
            title="Reproducir sonido navideño"
            data-testid="christmas-day-sound-btn"
            className="absolute right-14 top-4 z-20 w-9 h-9 bg-white/10 hover:bg-[#FFE600] text-[#FEF08A] hover:text-[#111316] border border-[#FDE047]/45 flex items-center justify-center transition-colors cursor-pointer"
          >
            <Music className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar saludo de Navidad"
            data-testid="christmas-day-close-x-btn"
            className="absolute right-3.5 top-4 z-20 w-9 h-9 bg-white/10 hover:bg-[#BE123C] text-white border border-white/25 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>

          {/* Main Content Grid */}
          <div className="relative z-10 grid grid-cols-1 md:grid-cols-[auto_1fr] gap-6 md:gap-8 p-6 sm:p-8 pt-7 sm:pt-8 items-center">
            {/* Left Showcase: Live Miku & Teto Card in Navideña Finish */}
            <div className="relative flex flex-col items-center justify-center mx-auto">
              {/* Warm pulsing festive halo behind the card */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-[-18px] rounded-full blur-2xl opacity-70"
                style={{
                  background:
                    'radial-gradient(circle, rgba(254,240,138,0.5) 0%, rgba(225,29,72,0.34) 48%, rgba(16,185,129,0.22) 72%, transparent 86%)',
                }}
              />

              {/* Celebratory spark burst on claim */}
              {burstKey > 0 && (
                <div
                  key={burstKey}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-1/2 z-30"
                >
                  {CLAIM_BURST_STARS.map((star) => (
                    <div
                      key={star.id}
                      className="animate-pirate-coin-burst absolute -translate-x-1/2 -translate-y-1/2 will-change-transform"
                      style={
                        {
                          width: `${star.size}px`,
                          height: `${star.size}px`,
                          color: star.color,
                          '--tx': `${star.tx}px`,
                          '--ty': `${star.ty}px`,
                          '--rot': `${star.rot}deg`,
                          '--dur': `${star.dur}s`,
                          '--delay': `${star.delay}s`,
                        } as React.CSSProperties
                      }
                    >
                      <Sparkles className="w-full h-full drop-shadow-[0_0_10px_rgba(254,240,138,0.85)]" />
                    </div>
                  ))}
                </div>
              )}

              <div className="relative z-10 pt-2">
                <CollectibleCard
                  card={giftCard}
                  finishId="navidena"
                  serial={serial}
                  size="lg"
                  enableWebGL
                  highResArtwork
                  eager
                  interactiveTilt
                  onClick={claimed ? onInspect : undefined}
                />
              </div>

              <span className="mt-3 font-mono-num text-[11px] uppercase tracking-[0.14em] text-[#FDE68A]/90">
                Pasa el cursor para inclinar · {giftCard.setNumber}
              </span>
            </div>

            {/* Right Column: Heartfelt Greeting & Claim Action */}
            <div className="flex flex-col gap-4 text-left min-w-0 pr-0 sm:pr-6">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-[#FDE047] font-mono-num text-[11px] font-bold uppercase tracking-[0.18em]">
                  <Gift className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>25 de Diciembre · Regalo de Navidad</span>
                </div>

                <h2
                  id="christmas-day-gift-title"
                  className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight leading-[1.04] bg-clip-text text-transparent"
                  style={{
                    backgroundImage:
                      'linear-gradient(180deg, #FFFFFF 0%, #FEF08A 45%, #F59E0B 82%, #FB7185 100%)',
                  }}
                >
                  ¡Feliz Navidad en Folio!
                </h2>

                <p className="text-sm sm:text-[15px] text-[#E6F1F5] leading-relaxed">
                  Gracias por pasar este <strong className="text-[#FFE600]">25 de diciembre</strong>{' '}
                  abriendo sobres y compartiendo un ratito en Folio. Para celebrarlo contigo, aquí
                  tienes una carta <strong className="text-[#FDA4AF]">Especial</strong> de{' '}
                  <strong className="text-[#6EE7B7]">Hatsune Miku y Kasane Teto</strong> en su
                  acabado óptimo <strong className="text-[#FDE047]">Festivo (Especial)</strong>.
                </p>
              </div>

              {/* Clean Quote Callout */}
              {giftCard.quote && (
                <blockquote className="border-l-2 border-[#FDE047] bg-white/[0.06] px-4 py-3 text-xs sm:text-sm text-[#FEF9C3]/95 italic leading-relaxed">
                  <p>{giftCard.quote.text}</p>
                  <footer className="mt-1 not-italic font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#7DD3FC]">
                    — {giftCard.quote.attribution}
                  </footer>
                </blockquote>
              )}

              {/* Minimal Card Spec Strip */}
              <div className="grid grid-cols-3 gap-px bg-[#FDE047]/25 border border-[#FDE047]/35">
                <div className="bg-[#081A17]/90 px-3 py-2.5">
                  <p className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#94A3B8]">
                    Categoría
                  </p>
                  <p className="font-display text-xs sm:text-sm font-bold text-[#FFE600] mt-0.5">
                    Especial
                  </p>
                </div>
                <div className="bg-[#081A17]/90 px-3 py-2.5">
                  <p className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#94A3B8]">
                    Óptima
                  </p>
                  <p className="font-display text-xs sm:text-sm font-bold text-[#6EE7B7] mt-0.5">
                    Festivo (Especial)
                  </p>
                </div>
                <div className="bg-[#081A17]/90 px-3 py-2.5">
                  <p className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#94A3B8]">
                    Edición
                  </p>
                  <p className="font-mono-num text-xs sm:text-sm font-bold text-[#7DD3FC] mt-0.5">
                    {giftCard.setNumber}
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {!claimed ? (
                  <button
                    type="button"
                    onClick={handleClaimClick}
                    data-testid="christmas-day-claim-btn"
                    className="chamfer-btn tactical-sweep inline-flex items-center justify-center gap-2.5 px-6 py-3.5 bg-gradient-to-r from-[#BE123C] via-[#E11D48] to-[#D97706] text-white font-display text-sm sm:text-base font-extrabold uppercase tracking-wide border-2 border-[#FEF08A] shadow-[0_10px_30px_-6px_rgba(225,29,72,0.65)] hover:brightness-110 transition cursor-pointer"
                  >
                    <Gift className="w-4 h-4 shrink-0 text-[#FFE600]" aria-hidden="true" />
                    <span>¡Reclamar carta de Navidad!</span>
                  </button>
                ) : (
                  <>
                    <div
                      data-testid="christmas-day-claimed-notice"
                      className="inline-flex items-center gap-2 chamfer-sm bg-[#064E3B]/90 border border-[#34D399]/75 px-3.5 py-2 text-xs font-semibold text-[#A7F3D0]"
                    >
                      <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Guardada en tu colección · Serie Especial</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 w-full">
                      <TacticalButton
                        type="button"
                        variant="hazard"
                        size="sm"
                        onClick={onInspect}
                        data-testid="christmas-day-inspect-btn"
                      >
                        <Eye className="w-4 h-4" aria-hidden="true" />
                        <span>Inspeccionar en 360°</span>
                      </TacticalButton>
                      <TacticalButton
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={onClose}
                        data-testid="christmas-day-done-btn"
                      >
                        <Sparkles className="w-4 h-4" aria-hidden="true" />
                        <span>Seguir en Folio</span>
                      </TacticalButton>
                    </div>
                  </>
                )}

                {!claimed && (
                  <button
                    type="button"
                    onClick={onClose}
                    data-testid="christmas-day-later-btn"
                    className="text-xs font-medium text-[#CBD5E1] hover:text-[#FFE600] underline underline-offset-4 transition-colors cursor-pointer px-2 py-1"
                  >
                    Ver más tarde
                  </button>
                )}
              </div>

              <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                Puedes volver a abrir este saludo navideño cuando quieras desde el banner del{' '}
                <strong className="text-[#FDE68A]">25 de diciembre</strong>. ¡Que disfrutes unas
                felices fiestas!
              </p>
            </div>
          </div>
        </ChamferPanel>
      </div>
    </div>
  );
}
