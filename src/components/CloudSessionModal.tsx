import React from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Cloud,
  CloudOff,
  Laptop,
  RefreshCw,
  ShieldAlert,
  Smartphone,
} from 'lucide-react';
import type { CloudConflictState } from '../hooks/useCloudSync';
import {
  formatExactDateEs,
  formatRelativeTimeEs,
  type CloudSaveSummary,
  type CloudSessionLockResolved,
} from '../utils/cloudSyncLogic';

interface CloudSessionModalProps {
  mode: 'other_active' | 'kicked' | 'conflict' | 'magic_link' | null;
  otherSession: CloudSessionLockResolved | null;
  conflict: CloudConflictState | null;
  pendingHashAccountKey?: string | null;
  busy?: boolean;
  onTakeOver: () => void;
  onContinueOffline: () => void;
  onUseCloud: () => void;
  onUseLocal: () => void;
  onConfirmMagicLink?: () => void;
  onDismissMagicLink?: () => void;
}

function isMobileLabel(label: string): boolean {
  return /iphone|ipad|android|móvil|movil|phone|tablet/i.test(label);
}

function DeltaPill({ diff }: { diff: number }) {
  if (diff === 0) return null;
  const positive = diff > 0;
  return (
    <span
      className={`ml-1.5 inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono-num font-bold ${
        positive
          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
          : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/40'
      }`}
    >
      {positive ? `+${diff}` : diff}
    </span>
  );
}

function SummaryCard({
  title,
  badge,
  accentClass,
  summary,
  compareTo,
  icon,
}: {
  title: string;
  badge: string;
  accentClass: string;
  summary: CloudSaveSummary;
  compareTo: CloudSaveSummary;
  icon: React.ReactNode;
}) {
  return (
    <div className={`border-2 ${accentClass} bg-white dark:bg-[#171C26] p-4 flex flex-col gap-3`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {icon}
          <div className="min-w-0">
            <h4 className="font-display text-sm font-bold leading-tight truncate">{title}</h4>
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
              {summary.deviceLabel} · {formatExactDateEs(summary.updatedAt)}
            </p>
          </div>
        </div>
        <span className="shrink-0 px-2 py-0.5 text-[10px] font-mono-num font-bold uppercase tracking-wider bg-[#F1F5F9] dark:bg-[#0F131B] border border-[#CBD5E1] dark:border-[#334155]">
          {badge}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-xs">
        <div className="px-2.5 py-1.5 bg-[#F4F6F8] dark:bg-[#10141C] border border-[#E2E8F0] dark:border-[#262E3D]">
          <span className="text-[#64748B] dark:text-[#94A3B8] block text-[10px]">Cartas totales</span>
          <strong className="font-mono-num">
            {summary.cardCount}
            <DeltaPill diff={summary.cardCount - compareTo.cardCount} />
          </strong>
        </div>
        <div className="px-2.5 py-1.5 bg-[#F4F6F8] dark:bg-[#10141C] border border-[#E2E8F0] dark:border-[#262E3D]">
          <span className="text-[#64748B] dark:text-[#94A3B8] block text-[10px]">Únicas</span>
          <strong className="font-mono-num">
            {summary.uniqueCardCount}
            <DeltaPill diff={summary.uniqueCardCount - compareTo.uniqueCardCount} />
          </strong>
        </div>
        <div className="px-2.5 py-1.5 bg-[#F4F6F8] dark:bg-[#10141C] border border-[#E2E8F0] dark:border-[#262E3D]">
          <span className="text-[#64748B] dark:text-[#94A3B8] block text-[10px]">Monedas</span>
          <strong className="font-mono-num">
            {summary.coins}
            <DeltaPill diff={summary.coins - compareTo.coins} />
          </strong>
        </div>
        <div className="px-2.5 py-1.5 bg-[#F4F6F8] dark:bg-[#10141C] border border-[#E2E8F0] dark:border-[#262E3D]">
          <span className="text-[#64748B] dark:text-[#94A3B8] block text-[10px]">Sobres abiertos</span>
          <strong className="font-mono-num">
            {summary.packsOpened}
            <DeltaPill diff={summary.packsOpened - compareTo.packsOpened} />
          </strong>
        </div>
        <div className="px-2.5 py-1.5 bg-[#F4F6F8] dark:bg-[#10141C] border border-[#E2E8F0] dark:border-[#262E3D]">
          <span className="text-[#64748B] dark:text-[#94A3B8] block text-[10px]">Logros</span>
          <strong className="font-mono-num">
            {summary.achievementsUnlocked}
            <DeltaPill diff={summary.achievementsUnlocked - compareTo.achievementsUnlocked} />
          </strong>
        </div>
        <div className="px-2.5 py-1.5 bg-[#F4F6F8] dark:bg-[#10141C] border border-[#E2E8F0] dark:border-[#262E3D]">
          <span className="text-[#64748B] dark:text-[#94A3B8] block text-[10px]">Amigos / Perfil</span>
          <strong className="font-mono-num truncate block">
            {summary.friendsCount} · {summary.tradeDisplayName}
          </strong>
        </div>
      </div>

      {summary.hasActiveDaglatroRun && (
        <p className="text-[11px] font-mono-num text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1">
          Partida DAGlatro activa · Ante {summary.daglatroRunAnte ?? 1}
        </p>
      )}
    </div>
  );
}

export const CloudSessionModal: React.FC<CloudSessionModalProps> = ({
  mode,
  otherSession,
  conflict,
  pendingHashAccountKey,
  busy = false,
  onTakeOver,
  onContinueOffline,
  onUseCloud,
  onUseLocal,
  onConfirmMagicLink,
  onDismissMagicLink,
}) => {
  if (!mode) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid={`cloud-session-modal-${mode}`}
      className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl bg-[#FAFAFC] dark:bg-[#11151E] text-[#111316] dark:text-[#F1F5F9] border-2 border-[#111316] dark:border-[#FFE600] shadow-2xl overflow-hidden">
        {mode === 'magic_link' && (
          <div className="p-6 space-y-5">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 bg-[#FFE600] text-[#111316] border-2 border-[#111316] flex items-center justify-center shrink-0">
                <Cloud className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[11px] font-mono-num uppercase tracking-[0.12em] text-[#64748B] dark:text-[#94A3B8]">
                  Enlace de inicio de sesión
                </p>
                <h3 className="font-display text-xl font-bold mt-0.5">
                  ¿Conectar esta cuenta en este dispositivo?
                </h3>
                <p className="text-sm text-[#525866] dark:text-[#CBD5E1] mt-1">
                  Se detectó la clave de cuenta <strong className="font-mono-num">{pendingHashAccountKey}</strong>.
                  Antes de reemplazar nada, podrás revisar si hay diferencias entre la copia en la nube y la local.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#E2E8F0] dark:border-[#262E3D]">
              <button
                type="button"
                onClick={onDismissMagicLink}
                className="px-4 py-2 text-xs sm:text-sm font-semibold border border-[#CBD5E1] dark:border-[#334155] hover:bg-[#F1F5F9] dark:hover:bg-[#1E2532] cursor-pointer transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                data-testid="cloud-magic-confirm-btn"
                onClick={onConfirmMagicLink}
                disabled={busy}
                className="px-5 py-2 text-xs sm:text-sm font-bold bg-[#FFE600] text-[#111316] border-2 border-[#111316] hover:brightness-105 cursor-pointer transition-all disabled:opacity-60 inline-flex items-center gap-2"
              >
                <Cloud className="w-4 h-4" aria-hidden="true" />
                <span>Conectar cuenta</span>
              </button>
            </div>
          </div>
        )}

        {(mode === 'other_active' || mode === 'kicked') && (
          <div className="p-6 space-y-5">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 bg-amber-500/20 text-amber-600 dark:text-amber-300 border-2 border-amber-500 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[11px] font-mono-num uppercase tracking-[0.12em] text-amber-700 dark:text-amber-300">
                  Protección contra doble sesión
                </p>
                <h3 className="font-display text-xl font-bold mt-0.5">
                  {mode === 'kicked'
                    ? 'Sesión trasladada a otro dispositivo'
                    : 'Esta cuenta ya está abierta en otro dispositivo'}
                </h3>
                <p className="text-sm text-[#525866] dark:text-[#CBD5E1] mt-1.5">
                  {mode === 'kicked'
                    ? `Ahora mismo estás jugando desde `
                    : `Hay una sesión activa en `}
                  <strong className="inline-flex items-center gap-1 text-[#111316] dark:text-white">
                    {isMobileLabel(otherSession?.deviceLabel || '') ? (
                      <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Laptop className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    {otherSession?.deviceLabel || 'Otro dispositivo'}
                  </strong>
                  {otherSession?.updatedAt
                    ? ` (actividad ${formatRelativeTimeEs(otherSession.updatedAt)}). `
                    : '. '}
                  Para evitar que tus cartas o monedas se sobrescriban por avanzar en dos sitios a la vez, la sincronización aquí está pausada.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-[#E2E8F0] dark:border-[#262E3D]">
              <button
                type="button"
                data-testid="cloud-session-offline-btn"
                onClick={onContinueOffline}
                className="px-4 py-2 text-xs sm:text-sm font-semibold border border-[#CBD5E1] dark:border-[#334155] hover:bg-[#F1F5F9] dark:hover:bg-[#1E2532] cursor-pointer transition-colors inline-flex items-center gap-2"
              >
                <CloudOff className="w-4 h-4" aria-hidden="true" />
                <span>Dejar desconectado aquí</span>
              </button>
              <button
                type="button"
                data-testid="cloud-session-takeover-btn"
                onClick={onTakeOver}
                disabled={busy}
                className="px-5 py-2 text-xs sm:text-sm font-bold bg-[#FFE600] text-[#111316] border-2 border-[#111316] hover:brightness-105 cursor-pointer transition-all disabled:opacity-60 inline-flex items-center gap-2"
              >
                <ArrowRightLeft className="w-4 h-4" aria-hidden="true" />
                <span>{mode === 'kicked' ? 'Recuperar control aquí' : 'Tomar el control aquí'}</span>
              </button>
            </div>
          </div>
        )}

        {mode === 'conflict' && conflict && (
          <div className="p-5 sm:p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 bg-[#FFE600] text-[#111316] border-2 border-[#111316] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[11px] font-mono-num uppercase tracking-[0.12em] text-[#B45309] dark:text-[#FFE600]">
                  Conflicto de progreso detectado
                </p>
                <h3 className="font-display text-xl font-bold mt-0.5">
                  Elige qué copia conservar
                </h3>
                <p className="text-xs sm:text-sm text-[#525866] dark:text-[#CBD5E1] mt-1">
                  La copia en la nube y la de este dispositivo tienen datos distintos. Antes de sobrescribir guardaremos un respaldo rápido en este navegador por si cambias de idea.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <SummaryCard
                title="Copia en la nube"
                badge={`Rev #${conflict.remoteMeta.rev}`}
                accentClass="border-sky-500/80"
                summary={conflict.remoteMeta.summary}
                compareTo={conflict.localSummary}
                icon={<Cloud className="w-4 h-4 text-sky-500 shrink-0" aria-hidden="true" />}
              />
              <SummaryCard
                title="Este dispositivo"
                badge="Local"
                accentClass="border-[#FFE600]"
                summary={conflict.localSummary}
                compareTo={conflict.remoteMeta.summary}
                icon={<Laptop className="w-4 h-4 text-[#B45309] dark:text-[#FFE600] shrink-0" aria-hidden="true" />}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#E2E8F0] dark:border-[#262E3D]">
              <button
                type="button"
                data-testid="cloud-conflict-use-cloud-btn"
                onClick={onUseCloud}
                disabled={busy}
                className="px-4 py-3 text-xs sm:text-sm font-bold bg-sky-600 hover:bg-sky-500 text-white border-2 border-[#111316] cursor-pointer transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span>Usar copia de la nube</span>
              </button>
              <button
                type="button"
                data-testid="cloud-conflict-use-local-btn"
                onClick={onUseLocal}
                disabled={busy}
                className="px-4 py-3 text-xs sm:text-sm font-bold bg-[#FFE600] hover:brightness-105 text-[#111316] border-2 border-[#111316] cursor-pointer transition-all disabled:opacity-60 inline-flex items-center justify-center gap-2"
              >
                <Laptop className="w-4 h-4" aria-hidden="true" />
                <span>Usar copia local</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
