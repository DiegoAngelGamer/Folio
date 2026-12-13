import { AlertTriangle, X } from 'lucide-react';
import type { HardwareAccelerationReason } from '../utils/hardwareAcceleration';

interface HardwareAccelerationNoticeProps {
  reason: HardwareAccelerationReason;
  onDismiss: () => void;
  className?: string;
}

export function HardwareAccelerationNotice({
  reason,
  onDismiss,
  className = '',
}: HardwareAccelerationNoticeProps) {
  const detailText =
    reason === 'no-webgl'
      ? 'Tu navegador no tiene WebGL acelerado disponible. Se han desactivado las texturas HD y se usa el modo ligero para mantener la fluidez.'
      : 'La aceleración por hardware está desactivada en tu navegador. Se han omitido las versiones HD y se ha activado el modo optimizado para evitar lentitud.';

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="hw-accel-warning"
      className={`border border-[#D97706]/55 dark:border-[#FFE600]/45 bg-[#FFFBEB] dark:bg-[#1E1A11] text-[#111316] dark:text-[#FEF3C7] px-3.5 py-2.5 flex items-start justify-between gap-3 ${className}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <span
          aria-hidden="true"
          className="mt-0.5 w-5 h-5 bg-[#FFE600] border border-[#111316] text-[#111316] flex items-center justify-center shrink-0"
        >
          <AlertTriangle className="w-3.5 h-3.5" />
        </span>
        <div className="min-w-0 text-xs leading-snug">
          <p className="font-display font-semibold text-[#111316] dark:text-[#FFE600]">
            Aceleración por hardware desactivada
          </p>
          <p className="text-[#4B5563] dark:text-[#FDE68A]/85 mt-0.5">{detailText}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Cerrar aviso de rendimiento"
        data-testid="dismiss-hw-accel-warning"
        className="p-1 text-[#525866] dark:text-[#FDE68A]/80 hover:text-[#111316] dark:hover:text-white transition-colors shrink-0 cursor-pointer"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}
