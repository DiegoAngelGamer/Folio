import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';
import { TacticalButton } from './TacticalUI';

export interface ShowcaseTutorialStep {
  target: string;
  title: string;
  body: string;
  tip?: string;
}

const STEPS: ShowcaseTutorialStep[] = [
  {
    target: 'showcase-mode-switch',
    title: 'Dos formas de exponer',
    body: 'Alterna cuando quieras entre la Vitrina 3D de Museo (repisas con pedestal y placa grabada) y el Tablón de Corcho (coloca cartas donde tú quieras con chinchetas, cinta washi e hilos).',
  },
  {
    target: 'showcase-craft-box',
    title: 'Tu Cajita de Manualidades',
    body: 'Pulsa este botón para abrir la cajita con tus tres bandejas: Cartas de tu colección (en 3 tamaños y baja resolución para ir fluido), Pegatinas y Notas adhesivas, y Estilo y Luz.',
    tip: 'Puedes hacer clic en una carta o arrastrarla directamente sobre el lienzo.',
  },
  {
    target: 'showcase-canvas',
    title: 'Tu lienzo personal',
    body: 'Aquí ves cómo queda tu exposición en tiempo real. Arrastra cartas (en modo Tablón) o pegatinas para colocarlas exactamente donde te guste y cambia su inclinación 3D.',
  },
  {
    target: 'showcase-canvas',
    title: 'Gira y agranda pegatinas',
    body: 'Al seleccionar una pegatina aparece un marquito con agarradores en las esquinas para agrandarla o encogerla. Para girarla libremente, mantén clic derecho y arrastra (o usa la bolita amarilla superior).',
    tip: 'También puedes añadir notas adhesivas pastel con tu propio texto.',
  },
  {
    target: 'showcase-preview-btn',
    title: 'Vista previa y Perfil',
    body: 'Pulsa Vista previa para admirar tu obra sin controles. Tu vitrina o tablón se muestra automáticamente igual dentro de tu Perfil de jugador.',
  },
];

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface ShowcaseTutorialOverlayProps {
  open: boolean;
  onClose: () => void;
}

export function ShowcaseTutorialOverlay({ open, onClose }: ShowcaseTutorialOverlayProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<Rect | null>(null);

  useEffect(() => {
    if (open) setStepIndex(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setStepIndex((i) => Math.min(STEPS.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setStepIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const step = STEPS[stepIndex];
    const measure = () => {
      const el = document.querySelector<HTMLElement>(`[data-tutorial-target="${step.target}"]`);
      if (!el) {
        setTargetRect(null);
        return;
      }
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      const r = el.getBoundingClientRect();
      const pad = 8;
      setTargetRect({
        top: Math.max(6, r.top - pad),
        left: Math.max(6, r.left - pad),
        width: Math.min(window.innerWidth - 12, r.width + pad * 2),
        height: Math.min(window.innerHeight - 12, r.height + pad * 2),
      });
    };
    measure();
    const timer = window.setTimeout(measure, 240);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, stepIndex]);

  if (!open) return null;

  const step = STEPS[stepIndex];
  const isLast = stepIndex === STEPS.length - 1;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 768;

  const cardWidth = Math.min(360, vw - 24);
  const placeBelow = targetRect ? targetRect.top + targetRect.height + 220 < vh : false;
  const cardTop = targetRect
    ? placeBelow
      ? Math.min(vh - 220, targetRect.top + targetRect.height + 34)
      : Math.max(16, targetRect.top - 220)
    : Math.max(24, vh / 2 - 110);
  const cardLeft = targetRect
    ? Math.max(12, Math.min(vw - cardWidth - 12, targetRect.left + targetRect.width / 2 - cardWidth / 2))
    : Math.max(12, vw / 2 - cardWidth / 2);

  // Curved SVG arrow coordinates between card and highlighted element frame
  const arrowStartX = cardLeft + cardWidth / 2;
  const arrowStartY = placeBelow ? cardTop : cardTop + 195;
  const arrowEndX = targetRect
    ? Math.max(targetRect.left + 16, Math.min(targetRect.left + targetRect.width - 16, arrowStartX))
    : vw / 2;
  const arrowEndY = targetRect
    ? placeBelow
      ? targetRect.top + targetRect.height + 4
      : targetRect.top - 4
    : vh / 2;
  const ctrlX = (arrowStartX + arrowEndX) / 2 + (arrowEndX > arrowStartX ? -24 : 24);
  const ctrlY = (arrowStartY + arrowEndY) / 2;

  const showArrow = Boolean(targetRect && Math.hypot(arrowEndX - arrowStartX, arrowEndY - arrowStartY) > 16);

  return (
    <div
      className="fixed inset-0 z-[120] pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Tutorial de Vitrina 3D"
    >
      {/* Dimmed backdrop */}
      {!targetRect && (
        <div
          className="absolute inset-0 bg-[#090B10]/80 backdrop-blur-[2px]"
          onClick={onClose}
        />
      )}

      {/* Spotlight glowing frame with box-shadow cutout */}
      {targetRect && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-md border-[3px] border-[#FFE600] transition-all duration-300"
          style={{
            top: targetRect.top,
            left: targetRect.left,
            width: targetRect.width,
            height: targetRect.height,
            boxShadow:
              '0 0 0 9999px rgba(9, 11, 16, 0.76), 0 0 24px rgba(255, 230, 0, 0.55), inset 0 0 12px rgba(255, 230, 0, 0.25)',
          }}
        >
          {/* Corner tactical brackets */}
          <span className="absolute -top-1.5 -left-1.5 w-3.5 h-3.5 border-t-[3px] border-l-[3px] border-white" />
          <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 border-t-[3px] border-r-[3px] border-white" />
          <span className="absolute -bottom-1.5 -left-1.5 w-3.5 h-3.5 border-b-[3px] border-l-[3px] border-white" />
          <span className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 border-b-[3px] border-r-[3px] border-white" />
        </div>
      )}

      {/* Animated SVG Arrow pointing to highlighted control */}
      {showArrow && (
        <svg
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 w-full h-full z-[121]"
        >
          <defs>
            <marker
              id="showcase-tut-arrow"
              markerWidth="10"
              markerHeight="10"
              refX="6"
              refY="5"
              orient="auto"
            >
              <path d="M 0 1 L 8 5 L 0 9 z" fill="#FFE600" />
            </marker>
          </defs>
          <path
            d={`M ${arrowStartX} ${arrowStartY} Q ${ctrlX} ${ctrlY} ${arrowEndX} ${arrowEndY}`}
            fill="none"
            stroke="#FFE600"
            strokeWidth="3"
            strokeDasharray="6 4"
            strokeLinecap="round"
            markerEnd="url(#showcase-tut-arrow)"
            style={{ filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.75))' }}
          />
        </svg>
      )}

      {/* Floating Instruction Card */}
      <div
        className="fixed z-[122] chamfer-lg border-2 border-[#FFE600] bg-[#11151D]/98 text-[#F8FAFC] p-4 sm:p-5 shadow-[0_20px_50px_rgba(0,0,0,0.65)] space-y-3 transition-all duration-300"
        style={{
          top: cardTop,
          left: cardLeft,
          width: cardWidth,
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 chamfer-sm bg-[#FFE600] text-[#111316] flex items-center justify-center shrink-0">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <span className="font-mono-num text-[10px] font-bold uppercase tracking-widest text-[#FFE600]">
                Paso {stepIndex + 1} / {STEPS.length}
              </span>
              <h3 className="font-display text-sm sm:text-base font-bold leading-tight truncate">
                {step.title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar tutorial"
            className="text-white/60 hover:text-[#FFE600] cursor-pointer p-0.5"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p className="text-xs leading-relaxed text-[#E2E8F0]">{step.body}</p>

        {step.tip && (
          <p className="text-[11px] leading-snug text-[#FDE68A] bg-[#FFE600]/10 border border-[#FFE600]/35 px-2.5 py-1.5 chamfer-sm">
            {step.tip}
          </p>
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1">
            {STEPS.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Ir al paso ${idx + 1}`}
                onClick={() => setStepIndex(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === stepIndex ? 'w-5 bg-[#FFE600]' : 'w-1.5 bg-white/30 hover:bg-white/55'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {stepIndex > 0 ? (
              <TacticalButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Atrás</span>
              </TacticalButton>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="text-[11px] text-white/65 hover:text-white px-2 py-1 cursor-pointer"
              >
                Saltar
              </button>
            )}
            <TacticalButton
              type="button"
              variant="hazard"
              size="sm"
              onClick={() => {
                if (isLast) {
                  onClose();
                } else {
                  setStepIndex((i) => Math.min(STEPS.length - 1, i + 1));
                }
              }}
            >
              <span>{isLast ? '¡Listo!' : 'Siguiente'}</span>
              {!isLast && <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />}
            </TacticalButton>
          </div>
        </div>
      </div>
    </div>
  );
}
