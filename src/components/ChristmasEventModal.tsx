import { useEffect } from 'react';
import {
  Check,
  Gift,
  Lock,
  Music,
  PackageOpen,
  Snowflake,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { ChamferPanel, DiamondPips, TacticalButton } from './TacticalUI';

interface ChristmasEventModalProps {
  open: boolean;
  christmasMusicEnabled: boolean;
  balatroUnlocked: boolean;
  onToggleChristmasMusic: () => void;
  onClose: () => void;
  onGoToChristmasPacks?: () => void;
}

export function ChristmasEventModal({
  open,
  christmasMusicEnabled,
  balatroUnlocked,
  onToggleChristmasMusic,
  onClose,
  onGoToChristmasPacks,
}: ChristmasEventModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#040D12]/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="christmas-event-modal-title"
      data-testid="christmas-event-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl my-auto animate-tactical-enter">
        <ChamferPanel
          variant="light"
          cut="lg"
          showMarks
          className="shadow-[0_28px_70px_-18px_rgba(6,78,59,0.65)]"
          innerClassName="overflow-hidden border-2 border-[#10B981]/55 dark:border-[#FACC15]/45"
        >
          {/* Festive Endfield Top Hazard Strip */}
          <div
            aria-hidden="true"
            className="h-2 w-full"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-45deg, #BE123C 0px, #BE123C 12px, #FACC15 12px, #FACC15 24px, #065F46 24px, #065F46 36px, #7DD3FC 36px, #7DD3FC 48px)',
            }}
          />

          {/* Dark Tactical Festive Header */}
          <div className="relative overflow-hidden bg-gradient-to-br from-[#061A15] via-[#0B2230] to-[#2B0C18] text-white px-5 py-5 sm:px-7 sm:py-6 border-b border-[#10B981]/40">
            {/* Subtle Architectural Grid & Drifting Decorative Snowflakes */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-[0.14]"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(250,204,21,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(125,211,252,0.3) 1px, transparent 1px)',
                backgroundSize: '36px 36px',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-[#10B981]/20 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-10 -bottom-14 w-52 h-52 rounded-full bg-[#BE123C]/25 blur-3xl"
            />
            <Snowflake
              aria-hidden="true"
              className="pointer-events-none absolute right-20 top-4 w-7 h-7 text-[#BAE6FD]/20 rotate-12"
            />
            <Snowflake
              aria-hidden="true"
              className="pointer-events-none absolute right-40 bottom-3 w-5 h-5 text-[#FDE68A]/20 -rotate-12"
            />

            <div className="relative z-10 flex items-start justify-between gap-4">
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="chamfer-sm bg-[#FFE600] text-[#111316] px-2.5 py-0.5 font-mono-num text-[11px] font-bold uppercase tracking-[0.12em] inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    Operación Invierno
                  </span>
                  <span className="chamfer-sm bg-[#064E3B] border border-[#34D399]/60 text-[#FDE68A] px-2 py-0.5 font-mono-num text-[11px] font-semibold uppercase tracking-[0.1em]">
                    18 DIC – 6 ENE
                  </span>
                  <span className="chamfer-sm bg-[#7F1D1D]/85 border border-[#FB7185]/60 text-[#FFE4E6] px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase tracking-[0.1em]">
                    Edición Limitada
                  </span>
                </div>

                <h2
                  id="christmas-event-modal-title"
                  className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight"
                >
                  ¡Ha llegado el Evento de Navidad a Folio!
                </h2>

                <p className="text-xs sm:text-sm text-[#DCE7EF] max-w-2xl leading-relaxed">
                  ¡La mesa de sobres se viste de invierno! Durante tiempo limitado llegan{' '}
                  <strong className="text-[#FFE600]">2 sobres navideños especiales</strong>, acabados
                  artesanales y glaciales totalmente nuevos...{' '}
                  <strong className="text-[#7DD3FC]">
                    ¡y dos acabados secretos muy chulos y festivos esperando a ser descubiertos!
                  </strong>
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar anuncio del evento de Navidad"
                data-testid="christmas-modal-x-btn"
                className="w-9 h-9 bg-white/10 hover:bg-[#FFE600] text-white hover:text-[#111316] border border-white/25 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Modal Body */}
          <div className="p-5 sm:p-7 space-y-5 max-h-[68vh] overflow-y-auto tactical-scroll bg-[#F4F7F6] dark:bg-[#0F1419]">
            {/* Prominent Recommended Music Toggle Module */}
            <ChamferPanel
              variant="dark"
              cut="md"
              showMarks
              innerClassName={`relative overflow-hidden p-4 sm:p-5 border-2 transition-colors ${
                christmasMusicEnabled
                  ? 'bg-gradient-to-r from-[#063226] via-[#0A2530] to-[#0D211B] border-[#34D399]'
                  : 'bg-gradient-to-r from-[#0B221C] via-[#131D28] to-[#290F19] border-[#FACC15]/80'
              }`}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#7DD3FC] via-[#FFE600] to-[#FB7185]"
              />
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-12 h-12 chamfer-sm flex items-center justify-center border shrink-0 transition-colors ${
                      christmasMusicEnabled
                        ? 'bg-[#10B981] border-[#FDE68A] text-[#052E16]'
                        : 'bg-[#FFE600] border-[#111316] text-[#111316]'
                    }`}
                  >
                    {christmasMusicEnabled ? (
                      <Snowflake
                        className="w-6 h-6 animate-spin"
                        style={{ animationDuration: '6s' }}
                        aria-hidden="true"
                      />
                    ) : (
                      <Music className="w-6 h-6" aria-hidden="true" />
                    )}
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        data-testid="christmas-music-recommended-badge"
                        className="chamfer-sm bg-[#BE123C] border-2 border-[#FDE047] text-[#FFE600] px-3 py-0.5 font-display text-xs sm:text-sm font-bold uppercase tracking-[0.14em] shadow-[0_0_16px_rgba(250,204,21,0.35)]"
                      >
                        ★ RECOMENDADO
                      </span>
                      <span className="font-mono-num text-[11px] uppercase tracking-[0.1em] text-[#7DD3FC]">
                        Experiencia completa
                      </span>
                    </div>
                    <h3 className="font-display text-base sm:text-lg font-bold text-white leading-snug">
                      Activa la música navideña y la nevada en vivo
                    </h3>
                    <p className="text-xs text-[#CBD2D9] leading-relaxed">
                      ¡Mucho mejor con sonido! Disfruta del tema navideño ambiental acompañado de
                      copos de nieve cayendo suavemente mientras rasgas tus sobres.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onToggleChristmasMusic}
                  data-testid="christmas-modal-music-btn"
                  aria-pressed={christmasMusicEnabled}
                  className={`chamfer-btn shrink-0 px-5 py-3 font-display text-sm font-bold inline-flex items-center justify-center gap-2.5 border-2 transition-all cursor-pointer ${
                    christmasMusicEnabled
                      ? 'bg-[#065F46] hover:bg-[#047857] text-[#FDE68A] border-[#34D399] shadow-[0_0_20px_-4px_rgba(52,211,153,0.55)]'
                      : 'bg-[#FFE600] hover:bg-[#FDE047] text-[#111316] border-[#111316] shadow-[0_0_22px_-4px_rgba(250,204,21,0.65)]'
                  }`}
                >
                  {christmasMusicEnabled ? (
                    <>
                      <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Música activa</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Activar música navideña</span>
                    </>
                  )}
                </button>
              </div>
            </ChamferPanel>

            {/* 3-Column Feature Breakdown (Endfield Help Modal Rhythm) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Card 01: Two Festive Packs */}
              <div className="bg-white dark:bg-[#141A21] border border-[#BBD0C8] dark:border-[#1F3A33] p-4 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-[11px] font-bold px-2 py-0.5 bg-[#064E3B] text-[#FDE68A]">
                      NOVEDAD 01
                    </span>
                    <span className="w-7 h-7 bg-[#06241C] border border-[#10B981]/50 flex items-center justify-center shrink-0">
                      <PackageOpen className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
                    </span>
                  </div>
                  <h3 className="font-display text-sm font-bold text-[#111316] dark:text-[#F8FAFC] leading-snug">
                    2 sobres navideños exclusivos
                  </h3>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                    El <strong className="text-[#065F46] dark:text-[#6EE7B7]">Sobre Navideño</strong>{' '}
                    reúne todas las series principales, y el especial{' '}
                    <strong className="text-[#9F1239] dark:text-[#FDA4AF]">
                      {balatroUnlocked ? 'PKM & Balatro' : 'PKM & ???'}
                    </strong>{' '}
                    junta dos grandes favoritos en una edición carmesí de lujo.
                  </p>
                </div>

                <div className="pt-2.5 border-t border-[#E2ECE8] dark:border-[#23322E]">
                  <div className="grid grid-cols-2 gap-2 text-[10px] font-mono-num">
                    <div className="p-2 bg-[#071D17] border border-[#10B981]/60 text-white space-y-1">
                      <DiamondPips filled={5} total={5} tone="light" />
                      <p className="font-bold text-[#6EE7B7] truncate">Navideño</p>
                      <p className="text-[9px] text-white/70">Catálogo general</p>
                    </div>
                    <div className="p-2 bg-[#2B0A14] border border-[#FACC15]/60 text-white space-y-1">
                      <DiamondPips filled={5} total={5} tone="light" />
                      <p className="font-bold text-[#FDE047] truncate">
                        {balatroUnlocked ? 'PKM & Balatro' : 'PKM & ???'}
                      </p>
                      <p className="text-[9px] text-white/70">Doble especial</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 02: New Visible Winter Finishes */}
              <div className="bg-white dark:bg-[#141A21] border border-[#BFD2DF] dark:border-[#253646] p-4 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-[11px] font-bold px-2 py-0.5 bg-[#0C4A6E] text-[#E0F2FE]">
                      NOVEDAD 02
                    </span>
                    <span className="w-7 h-7 bg-[#082638] border border-[#7DD3FC]/50 flex items-center justify-center shrink-0">
                      <Snowflake className="w-4 h-4 text-[#7DD3FC]" aria-hidden="true" />
                    </span>
                  </div>
                  <h3 className="font-display text-sm font-bold text-[#111316] dark:text-[#F8FAFC] leading-snug">
                    Acabados de invierno recién llegados
                  </h3>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                    ¡Estrena cartas esculpidas en{' '}
                    <strong className="text-[#92400E] dark:text-[#F59E0B]">Tallado en madera</strong>,
                    encapsuladas en hielo{' '}
                    <strong className="text-[#0369A1] dark:text-[#7DD3FC]">Bajo cero</strong>,
                    suave{' '}
                    <strong className="text-[#9D174D] dark:text-[#FBCFE8]">Nevada</strong> pastel y
                    el cristalino <strong className="text-[#0284C7] dark:text-[#BAE6FD]">Cracked Ice</strong>!
                  </p>
                </div>

                <div className="pt-2.5 border-t border-[#E2EBF0] dark:border-[#23313D]">
                  <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono-num">
                    <span className="px-2 py-1 bg-[#45240E] border border-[#F59E0B]/60 text-[#FDE68A] font-semibold truncate">
                      Tallado en madera
                    </span>
                    <span className="px-2 py-1 bg-[#082F49] border border-[#7DD3FC]/60 text-[#BAE6FD] font-semibold truncate">
                      Bajo cero
                    </span>
                    <span className="px-2 py-1 bg-[#311B33] border border-[#FBCFE8]/60 text-[#FCE7F3] font-semibold truncate">
                      Nevada
                    </span>
                    <span className="px-2 py-1 bg-[#0F2436] border border-[#BAE6FD]/60 text-[#E0F2FE] font-semibold truncate">
                      Cracked Ice
                    </span>
                  </div>
                </div>
              </div>

              {/* Card 03: Two Secret Festive Finishes (No Spoilers!) */}
              <div className="bg-white dark:bg-[#141A21] border border-[#E5C5CC] dark:border-[#4A222F] p-4 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-[11px] font-bold px-2 py-0.5 bg-[#9F1239] text-[#FFE600]">
                      SECRETO 03
                    </span>
                    <span className="w-7 h-7 bg-[#2F0D18] border border-[#FB7185]/60 flex items-center justify-center shrink-0">
                      <Gift className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />
                    </span>
                  </div>
                  <h3 className="font-display text-sm font-bold text-[#111316] dark:text-[#F8FAFC] leading-snug">
                    …¡y 2 acabados secretos súper festivos!
                  </h3>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                    No te vamos a arruinar la sorpresa… pero en ambos sobres se esconden{' '}
                    <strong className="text-[#BE123C] dark:text-[#FB7185]">
                      dos acabados míticos secretos muy chulos y festivos
                    </strong>
                    , con efectos animados exclusivos. ¿Te saldrán antes de que acabe el evento?
                  </p>
                </div>

                <div className="pt-2.5 border-t border-[#F0DFE3] dark:border-[#39222A]">
                  <div className="grid grid-cols-2 gap-2 text-[10px] font-mono-num">
                    <div className="p-2 bg-gradient-to-br from-[#3B0D18] via-[#1C0A15] to-[#2B1F06] border border-[#FACC15]/70 text-center space-y-1">
                      <div className="inline-flex items-center gap-1 text-[#FFE600] font-bold text-xs">
                        <span>?</span>
                        <Lock className="w-3 h-3 opacity-80" aria-hidden="true" />
                      </div>
                      <p className="text-[9px] text-[#FDE68A] uppercase tracking-wider">
                        Secreto #1
                      </p>
                    </div>
                    <div className="p-2 bg-gradient-to-br from-[#2B0C18] via-[#121629] to-[#063226] border border-[#FB7185]/70 text-center space-y-1">
                      <div className="inline-flex items-center gap-1 text-[#FB7185] font-bold text-xs">
                        <span>?</span>
                        <Lock className="w-3 h-3 opacity-80" aria-hidden="true" />
                      </div>
                      <p className="text-[9px] text-[#FECDD3] uppercase tracking-wider">
                        Secreto #2
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Callout Strip */}
            <div className="chamfer-sm bg-[#0B1D1B] border border-[#10B981]/50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#D5E6E1]">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rotate-45 bg-[#FFE600] border border-[#111316] shrink-0"
                  aria-hidden="true"
                />
                <span>
                  <strong className="text-[#FDE68A]">¡Solo hasta el 6 de enero!</strong> Haz clic en
                  cualquier carta del collage de los sobres para inspeccionar los nuevos acabados
                  en 360°.
                </span>
              </div>
              <span className="font-mono-num text-[11px] font-bold text-[#7DD3FC] shrink-0">
                6 acabados en cada sobre
              </span>
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#D2DFDA] dark:border-[#23322E]">
              <p className="text-xs text-[#525866] dark:text-[#94A3B8]">
                Puedes volver a abrir este anuncio cuando quieras pulsando en el{' '}
                <strong className="text-[#065F46] dark:text-[#FDE68A]">
                  banner del Evento Navideño
                </strong>
                .
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {onGoToChristmasPacks && (
                  <TacticalButton
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onGoToChristmasPacks();
                      onClose();
                    }}
                    data-testid="christmas-modal-go-packs-btn"
                  >
                    <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ir a sobres navideños</span>
                  </TacticalButton>
                )}
                <TacticalButton
                  type="button"
                  variant="hazard"
                  size="sm"
                  onClick={onClose}
                  data-testid="christmas-modal-close-btn"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>¡A abrir sobres!</span>
                </TacticalButton>
              </div>
            </div>
          </div>
        </ChamferPanel>
      </div>
    </div>
  );
}
