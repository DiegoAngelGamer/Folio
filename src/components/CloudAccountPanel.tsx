import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Cloud,
  CloudOff,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  LogOut,
  QrCode,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Upload,
} from 'lucide-react';
import type { CloudSyncController, CloudSyncStatus } from '../hooks/useCloudSync';
import {
  buildAccountMagicLink,
  formatAccountKeyInput,
  formatExactDateEs,
  formatRelativeTimeEs,
  isValidAccountKey,
  maskAccountKey,
} from '../utils/cloudSyncLogic';
import { soundEngine } from '../utils/soundEngine';

interface CloudAccountPanelProps {
  cloud: CloudSyncController;
}

function getStatusMeta(status: CloudSyncStatus): { label: string; className: string } {
  switch (status) {
    case 'synced':
      return {
        label: 'Sincronizada',
        className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40',
      };
    case 'syncing':
    case 'connecting':
      return {
        label: status === 'connecting' ? 'Conectando…' : 'Guardando…',
        className: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/40',
      };
    case 'other_active':
    case 'kicked':
      return {
        label: 'Abierta en otro equipo',
        className: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40',
      };
    case 'conflict':
      return {
        label: 'Conflicto de progreso',
        className: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40',
      };
    case 'offline':
      return {
        label: 'Modo sin conexión',
        className: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/40',
      };
    case 'error':
      return {
        label: 'Error de sync',
        className: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40',
      };
    default:
      return {
        label: 'Sin vincular',
        className: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-400/30',
      };
  }
}

export const CloudAccountPanel: React.FC<CloudAccountPanelProps> = ({ cloud }) => {
  const [loginInput, setLoginInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [labelDraft, setLabelDraft] = useState(cloud.deviceLabel);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setLabelDraft(cloud.deviceLabel);
  }, [cloud.deviceLabel]);

  const magicLink = useMemo(() => {
    if (!cloud.accountKey || typeof window === 'undefined') return '';
    return buildAccountMagicLink(cloud.accountKey, window.location.href);
  }, [cloud.accountKey]);

  useEffect(() => {
    if (!showQr || !magicLink) return;
    let cancelled = false;
    void QRCode.toDataURL(magicLink, {
      margin: 2,
      width: 200,
      color: { dark: '#111316', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [showQr, magicLink]);

  const handleCopy = async (text: string, which: 'key' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      soundEngine.playCardSnap();
      if (which === 'key') {
        setCopiedKey(true);
        window.setTimeout(() => setCopiedKey(false), 1800);
      } else {
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 1800);
      }
    } catch {
      // Fallback ignored
    }
  };

  const statusMeta = getStatusMeta(cloud.status);
  const isBusy = busy || cloud.status === 'connecting' || cloud.status === 'syncing';

  if (!cloud.accountKey) {
    return (
      <div className="space-y-4">
        <div className="border border-[#DCE1E7] dark:border-[#2A3241] bg-white dark:bg-[#181D27] p-4 space-y-2">
          <div className="flex items-center gap-2 text-[#B45309] dark:text-[#FFE600]">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="text-[11px] font-mono-num uppercase tracking-[0.1em] font-bold">
              Sin correo · Cifrado extremo a extremo · Sesión única
            </span>
          </div>
          <h3 className="font-display text-base sm:text-lg font-bold">
            Lleva tu cuenta a cualquier dispositivo con una sola clave
          </h3>
          <p className="text-xs sm:text-sm text-[#525866] dark:text-[#CBD5E1] leading-relaxed">
            Crea una clave privada tipo <strong className="font-mono-num">FOLIO-XXXX-…</strong> o escanea el QR desde tu móvil. Se sincronizan tus cartas, monedas, logros, expediciones, DAGlatro, tu clave de amigo, lista de amigos y perfil. Si la cuenta está abierta en dos sitios a la vez, se pausa el otro automáticamente para no pisar tus datos.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="border-2 border-[#111316] dark:border-[#FFE600]/80 bg-white dark:bg-[#181D27] p-4 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-mono-num uppercase tracking-wider text-[#B45309] dark:text-[#FFE600]">
                <Cloud className="w-4 h-4" aria-hidden="true" />
                <span>Nuevo vínculo</span>
              </div>
              <h4 className="font-display text-sm font-bold">Crear clave de cuenta</h4>
              <p className="text-xs text-[#525866] dark:text-[#94A3B8]">
                Genera una clave única en este dispositivo y sube una copia cifrada de tu partida y perfil.
              </p>
            </div>
            <button
              type="button"
              data-testid="cloud-create-account-btn"
              disabled={isBusy}
              onClick={() => {
                setBusy(true);
                soundEngine.playUiSwitch('select');
                void cloud.createCloudAccount().finally(() => setBusy(false));
              }}
              className="w-full px-4 py-2.5 text-xs sm:text-sm font-bold bg-[#FFE600] text-[#111316] border-2 border-[#111316] hover:brightness-105 cursor-pointer transition-all disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              <KeyRound className="w-4 h-4" aria-hidden="true" />
              <span>{isBusy ? 'Creando…' : 'Activar cuenta en la nube'}</span>
            </button>
          </div>

          <div className="border border-[#DCE1E7] dark:border-[#2A3241] bg-white dark:bg-[#181D27] p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-mono-num uppercase tracking-wider text-sky-600 dark:text-sky-400">
                <Smartphone className="w-4 h-4" aria-hidden="true" />
                <span>Ya tengo una clave</span>
              </div>
              <h4 className="font-display text-sm font-bold">Iniciar sesión en este dispositivo</h4>
              <input
                type="text"
                data-testid="cloud-login-key-input"
                value={loginInput}
                onChange={(e) => setLoginInput(formatAccountKeyInput(e.target.value))}
                placeholder="FOLIO-XXXX-XXXX-XXXX-XXXX-XXXX"
                className="w-full px-3 py-2 text-xs font-mono-num uppercase bg-[#F4F6F8] dark:bg-[#0F131B] border border-[#CBD5E1] dark:border-[#334155] focus:outline-none focus:border-[#FFE600]"
              />
            </div>
            <button
              type="button"
              data-testid="cloud-login-submit-btn"
              disabled={isBusy || !isValidAccountKey(loginInput)}
              onClick={() => {
                setBusy(true);
                soundEngine.playUiSwitch('select');
                void cloud.loginWithAccountKey(loginInput).finally(() => setBusy(false));
              }}
              className="w-full px-4 py-2.5 text-xs sm:text-sm font-bold bg-[#111316] dark:bg-sky-600 text-white border-2 border-[#111316] hover:opacity-95 cursor-pointer transition-all disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              <Cloud className="w-4 h-4" aria-hidden="true" />
              <span>{isBusy ? 'Conectando…' : 'Conectar cuenta'}</span>
            </button>
          </div>
        </div>

        {cloud.errorMessage && (
          <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/30 px-3 py-2">
            {cloud.errorMessage}
          </p>
        )}

        {cloud.undoBackup && (
          <div className="border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span>
              Respaldo previo disponible ({formatExactDateEs(cloud.undoBackup.savedAt)}).
            </span>
            <button
              type="button"
              onClick={cloud.restoreUndoBackup}
              className="px-2.5 py-1 font-bold bg-amber-500 text-[#111316] border border-[#111316] cursor-pointer inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Restaurar respaldo</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Status Banner */}
      <div className="border border-[#DCE1E7] dark:border-[#2A3241] bg-white dark:bg-[#181D27] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {cloud.status === 'offline' ? (
              <CloudOff className="w-4 h-4 text-slate-500" aria-hidden="true" />
            ) : (
              <Cloud className="w-4 h-4 text-emerald-500" aria-hidden="true" />
            )}
            <span className="font-display text-sm font-bold">Cuenta en la nube vinculada</span>
          </div>
          <span className={`px-2 py-0.5 text-[10px] font-mono-num font-bold uppercase tracking-wider border ${statusMeta.className}`}>
            {statusMeta.label}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#525866] dark:text-[#94A3B8] font-mono-num">
          <span>Revisión: #{cloud.lastSyncedRev}</span>
          <span>
            Última copia: {cloud.lastSyncedAt ? formatRelativeTimeEs(cloud.lastSyncedAt) : 'pendiente'}
          </span>
          <span>Servidores: {cloud.connectedRelays}</span>
        </div>

        {cloud.errorMessage && (
          <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/30 px-3 py-2">
            {cloud.errorMessage}
          </p>
        )}

        {/* Key Display & Actions */}
        <div className="p-3 bg-[#F4F6F8] dark:bg-[#0F131B] border border-[#DCE1E7] dark:border-[#262E3D] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono-num uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
              Tu clave privada de acceso (guárdala)
            </span>
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              className="text-[11px] font-semibold text-[#525866] dark:text-[#CBD5E1] hover:text-[#111316] dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showKey ? 'Ocultar' : 'Mostrar'}</span>
            </button>
          </div>
          <div className="font-mono-num text-xs sm:text-sm font-bold tracking-wider break-all select-all">
            {showKey ? cloud.accountKey : maskAccountKey(cloud.accountKey)}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="cloud-copy-key-btn"
              onClick={() => void handleCopy(cloud.accountKey!, 'key')}
              className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-[#1A202C] border border-[#CBD5E1] dark:border-[#334155] hover:border-[#FFE600] cursor-pointer inline-flex items-center gap-1.5"
            >
              {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey ? 'Clave copiada' : 'Copiar clave'}</span>
            </button>
            <button
              type="button"
              data-testid="cloud-copy-link-btn"
              onClick={() => void handleCopy(magicLink, 'link')}
              className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-[#1A202C] border border-[#CBD5E1] dark:border-[#334155] hover:border-[#FFE600] cursor-pointer inline-flex items-center gap-1.5"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Link2 className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Enlace copiado' : 'Copiar enlace rápido'}</span>
            </button>
            <button
              type="button"
              data-testid="cloud-toggle-qr-btn"
              onClick={() => setShowQr((v) => !v)}
              className="px-3 py-1.5 text-xs font-semibold bg-[#FFE600] text-[#111316] border border-[#111316] hover:brightness-105 cursor-pointer inline-flex items-center gap-1.5"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>{showQr ? 'Ocultar QR' : 'Abrir en móvil (QR)'}</span>
            </button>
          </div>

          {showQr && qrDataUrl && (
            <div className="pt-2 flex flex-col sm:flex-row items-center gap-4 border-t border-[#E2E8F0] dark:border-[#262E3D]">
              <img
                src={qrDataUrl}
                alt="Código QR para iniciar sesión en otro dispositivo"
                className="w-36 h-36 bg-white p-1.5 border border-[#111316]"
              />
              <p className="text-xs text-[#525866] dark:text-[#CBD5E1] leading-relaxed">
                Escanea este código con la cámara de tu móvil o tablet para iniciar sesión sin escribir la clave. No compartas este QR ni el enlace con nadie: quien lo tenga puede acceder a tu cuenta.
              </p>
            </div>
          )}
        </div>

        {/* Device label & Auto-sync */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="space-y-1">
            <label className="block text-[10px] font-mono-num uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
              Nombre de este dispositivo
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={labelDraft}
                maxLength={40}
                onChange={(e) => setLabelDraft(e.target.value)}
                onBlur={() => cloud.setDeviceLabel(labelDraft)}
                className="flex-1 px-2.5 py-1.5 text-xs bg-[#F4F6F8] dark:bg-[#0F131B] border border-[#CBD5E1] dark:border-[#334155] focus:outline-none focus:border-[#FFE600]"
              />
              <button
                type="button"
                onClick={() => cloud.setDeviceLabel(labelDraft)}
                className="px-2.5 py-1.5 text-xs font-semibold border border-[#CBD5E1] dark:border-[#334155] hover:border-[#FFE600] cursor-pointer"
              >
                Guardar
              </button>
            </div>
          </div>

          <div className="flex items-end">
            <label className="w-full flex items-center justify-between gap-2 px-3 py-1.5 bg-[#F4F6F8] dark:bg-[#0F131B] border border-[#CBD5E1] dark:border-[#334155] cursor-pointer">
              <span className="text-xs font-semibold">Auto-guardar en la nube</span>
              <input
                type="checkbox"
                checked={cloud.autoSync}
                onChange={(e) => cloud.setAutoSync(e.target.checked)}
                className="w-4 h-4 accent-[#FFE600] cursor-pointer"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Sync Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          data-testid="cloud-sync-now-btn"
          disabled={isBusy}
          onClick={() => void cloud.syncNow()}
          className="px-3 py-2.5 text-xs font-bold bg-[#FFE600] text-[#111316] border-2 border-[#111316] hover:brightness-105 cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
          <span>Sincronizar ahora</span>
        </button>
        <button
          type="button"
          disabled={isBusy}
          onClick={() => void cloud.forcePushLocal()}
          className="px-3 py-2.5 text-xs font-semibold bg-white dark:bg-[#181D27] border border-[#CBD5E1] dark:border-[#334155] hover:border-[#FFE600] cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Subir copia local</span>
        </button>
        <button
          type="button"
          disabled={isBusy}
          onClick={() => void cloud.forcePullCloud()}
          className="px-3 py-2.5 text-xs font-semibold bg-white dark:bg-[#181D27] border border-[#CBD5E1] dark:border-[#334155] hover:border-[#FFE600] cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Traer de la nube</span>
        </button>
      </div>

      {cloud.undoBackup && (
        <div className="border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span>
            Respaldo previo guardado ({formatExactDateEs(cloud.undoBackup.savedAt)}).
          </span>
          <button
            type="button"
            onClick={cloud.restoreUndoBackup}
            className="px-2.5 py-1 font-bold bg-amber-500 text-[#111316] border border-[#111316] cursor-pointer inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Deshacer último reemplazo</span>
          </button>
        </div>
      )}

      <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#262E3D] flex justify-end">
        <button
          type="button"
          data-testid="cloud-logout-btn"
          onClick={() => void cloud.logout()}
          className="px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 border border-rose-500/40 hover:bg-rose-500/10 cursor-pointer inline-flex items-center gap-1.5"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Cerrar sesión en la nube (mantener datos locales)</span>
        </button>
      </div>
    </div>
  );
};
