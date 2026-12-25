import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Cloud,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CloudSyncController } from '../hooks/useCloudSync';
import { CloudAccountPanel } from './CloudAccountPanel';
import {
  createMaxUnlockedSavePayload,
  decodeEncryptedSave,
  encodeEncryptedSave,
  inspectEncryptedSaveHeader,
  SaveCodecError,
  summarizeSavePayload,
  type EncodedSaveResult,
  type FullGameSavePayload,
} from '../utils/saveCodec';
import { CHRISTMAS_TOKEN_IMAGE_URL } from '../utils/gameLogic';
import { isSecretDevBadgeCode } from '../utils/badgeLogic';
import { isSecretPablerichiCode, isSecretPaolitaCode } from '../utils/gameLogic';
import { soundEngine } from '../utils/soundEngine';
import { TacticalButton } from './TacticalUI';

interface SaveLoadModalProps {
  open: boolean;
  embedded?: boolean;
  onCaptureSaveData: () => FullGameSavePayload;
  onRestoreSaveData: (payload: FullGameSavePayload) => void;
  onActivateGoldenEvent?: () => void;
  onActivateChristmasTokenEvent?: () => void;
  onActivateDevBadge?: () => void;
  onActivatePablerichiGift?: () => void;
  onActivatePaolitaGift?: () => void;
  onResetAllData: () => void;
  cloud?: CloudSyncController;
  onClose: () => void;
}

type ModalTab = 'cloud' | 'save' | 'load';

export const SaveLoadModal: React.FC<SaveLoadModalProps> = ({
  open,
  embedded = false,
  onCaptureSaveData,
  onRestoreSaveData,
  onActivateGoldenEvent,
  onActivateChristmasTokenEvent,
  onActivateDevBadge,
  onActivatePablerichiGift,
  onActivatePaolitaGift,
  onResetAllData,
  cloud,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>(cloud ? 'cloud' : 'save');
  const [confirmStep, setConfirmStep] = useState<0 | 1 | 2 | 3>(0);

  // Export state
  const [exportPassphrase, setExportPassphrase] = useState('');
  const [showExportPass, setShowExportPass] = useState(false);
  const [exportResult, setExportResult] = useState<EncodedSaveResult | null>(null);
  const [isEncoding, setIsEncoding] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [exportError, setExportError] = useState('');

  // Import state
  const [importText, setImportText] = useState('');
  const [importPassphrase, setImportPassphrase] = useState('');
  const [showImportPass, setShowImportPass] = useState(false);
  const [isDecoding, setIsDecoding] = useState(false);
  const [decodedPreview, setDecodedPreview] = useState<FullGameSavePayload | null>(null);
  const [goldenCodeVerified, setGoldenCodeVerified] = useState(false);
  const [xmasTokenCodeVerified, setXmasTokenCodeVerified] = useState(false);
  const [devBadgeCodeVerified, setDevBadgeCodeVerified] = useState(false);
  const [pablerichiCodeVerified, setPablerichiCodeVerified] = useState(false);
  const [paolitaCodeVerified, setPaolitaCodeVerified] = useState(false);
  const [importError, setImportError] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const copyTimerRef = useRef<number>(0);

  const liveSnapshot = useMemo(() => {
    if (!open) return null;
    return onCaptureSaveData();
  }, [open, onCaptureSaveData]);

  const liveSummary = useMemo(() => {
    return liveSnapshot ? summarizeSavePayload(liveSnapshot) : null;
  }, [liveSnapshot]);

  const liveJsonByteEstimate = useMemo(() => {
    if (!liveSnapshot) return 0;
    try {
      return new TextEncoder().encode(JSON.stringify(liveSnapshot)).byteLength;
    } catch {
      return 0;
    }
  }, [liveSnapshot]);

  const inspectedImportHeader = useMemo(() => {
    if (!importText.trim()) return null;
    try {
      return inspectEncryptedSaveHeader(importText);
    } catch {
      return null;
    }
  }, [importText]);

  const decodedSummary = useMemo(() => {
    return decodedPreview ? summarizeSavePayload(decodedPreview) : null;
  }, [decodedPreview]);

  useEffect(() => {
    if (!open) {
      setConfirmStep(0);
      setExportResult(null);
      setExportPassphrase('');
      setExportError('');
      setCopiedCode(false);
      setImportText('');
      setImportPassphrase('');
      setDecodedPreview(null);
      setGoldenCodeVerified(false);
      setPablerichiCodeVerified(false);
      setPaolitaCodeVerified(false);
      setImportError('');
      return;
    }

    soundEngine.preloadTradeSounds();

    // Auto-generate immediate default encrypted save code when opening
    let cancelled = false;
    const snap = onCaptureSaveData();
    setIsEncoding(true);
    void encodeEncryptedSave(snap, '')
      .then((res) => {
        if (!cancelled) {
          setExportResult(res);
          setExportError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setExportError(err instanceof Error ? err.message : 'No se pudo generar el código.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsEncoding(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, onCaptureSaveData]);

  useEffect(() => {
    if (!open || embedded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmStep > 0) {
          setConfirmStep(0);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, confirmStep, onClose]);

  useEffect(() => {
    return () => {
      window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  if (!open) return null;

  const handleGenerateCode = async () => {
    setExportError('');
    setCopiedCode(false);
    setIsEncoding(true);
    try {
      const snapshot = onCaptureSaveData();
      const res = await encodeEncryptedSave(snapshot, exportPassphrase);
      setExportResult(res);
      soundEngine.playUiSwitch('confirm');
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Error al cifrar la partida.');
    } finally {
      setIsEncoding(false);
    }
  };

  const handleCopyCode = async () => {
    if (!exportResult) return;
    try {
      await navigator.clipboard.writeText(exportResult.code);
      setCopiedCode(true);
      soundEngine.playUiSwitch('select');
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedCode(false), 2400);
    } catch {
      setExportError('No se pudo acceder al portapapeles. Selecciona el cuadro y copia manualmente.');
    }
  };

  const handleDownloadTxt = () => {
    if (!exportResult) return;
    const dateStamp = new Date().toISOString().slice(0, 10);
    const blob = new Blob([`${exportResult.code}\n`], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `folio-save-${dateStamp}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    soundEngine.playUiSwitch('select');
  };

  const isSecretAllUnlockCode = (raw: string) => raw.trim().toLowerCase() === 'ecatamente';
  const isSecretGoldenEventCode = (raw: string) => raw.trim().toLowerCase() === 'token';
  const isSecretChristmasTokenCode = (raw: string) => raw.trim().toLowerCase() === 'xmastoken';

  const handleVerifyImport = async () => {
    setImportError('');
    setDecodedPreview(null);
    setGoldenCodeVerified(false);
    setXmasTokenCodeVerified(false);
    setDevBadgeCodeVerified(false);
    setPablerichiCodeVerified(false);
    setPaolitaCodeVerified(false);
    if (!importText.trim()) {
      setImportError('Pega un código de partida o carga un archivo primero.');
      return;
    }
    if (isSecretPaolitaCode(importText)) {
      setPaolitaCodeVerified(true);
      soundEngine.playUiSwitch('confirm');
      return;
    }
    if (isSecretPablerichiCode(importText)) {
      setPablerichiCodeVerified(true);
      soundEngine.playUiSwitch('confirm');
      return;
    }
    if (isSecretDevBadgeCode(importText)) {
      setDevBadgeCodeVerified(true);
      soundEngine.playUiSwitch('confirm');
      return;
    }
    if (isSecretChristmasTokenCode(importText)) {
      setXmasTokenCodeVerified(true);
      soundEngine.playUiSwitch('confirm');
      return;
    }
    if (isSecretGoldenEventCode(importText)) {
      setGoldenCodeVerified(true);
      soundEngine.playUiSwitch('confirm');
      return;
    }
    if (isSecretAllUnlockCode(importText)) {
      const payload = createMaxUnlockedSavePayload(liveSnapshot ?? undefined);
      setDecodedPreview(payload);
      soundEngine.playUiSwitch('confirm');
      return;
    }
    setIsDecoding(true);
    try {
      const payload = await decodeEncryptedSave(importText, importPassphrase);
      setDecodedPreview(payload);
      soundEngine.playUiSwitch('confirm');
    } catch (err) {
      if (err instanceof SaveCodecError) {
        setImportError(err.message);
      } else {
        setImportError('No se pudo descifrar el código de partida.');
      }
    } finally {
      setIsDecoding(false);
    }
  };

  const handleRestoreConfirmed = async () => {
    if (paolitaCodeVerified || isSecretPaolitaCode(importText)) {
      soundEngine.playTradeCompleted();
      onActivatePaolitaGift?.();
      setPaolitaCodeVerified(false);
      setImportText('');
      onClose();
      return;
    }
    if (pablerichiCodeVerified || isSecretPablerichiCode(importText)) {
      soundEngine.playTradeCompleted();
      onActivatePablerichiGift?.();
      setPablerichiCodeVerified(false);
      setImportText('');
      onClose();
      return;
    }
    if (devBadgeCodeVerified || isSecretDevBadgeCode(importText)) {
      soundEngine.playTradeCompleted();
      onActivateDevBadge?.();
      setDevBadgeCodeVerified(false);
      setImportText('');
      return;
    }
    if (xmasTokenCodeVerified || isSecretChristmasTokenCode(importText)) {
      onActivateChristmasTokenEvent?.();
      onClose();
      return;
    }
    if (goldenCodeVerified || isSecretGoldenEventCode(importText)) {
      onActivateGoldenEvent?.();
      onClose();
      return;
    }
    if (decodedPreview) {
      soundEngine.playTradeCompleted();
      onRestoreSaveData(decodedPreview);
      onClose();
      return;
    }
    if (isSecretAllUnlockCode(importText)) {
      const payload = createMaxUnlockedSavePayload(liveSnapshot ?? undefined);
      soundEngine.playTradeCompleted();
      onRestoreSaveData(payload);
      onClose();
      return;
    }
    // Allow 1-click verify + restore if code is valid and not yet previewed
    setImportError('');
    setIsDecoding(true);
    try {
      const payload = await decodeEncryptedSave(importText, importPassphrase);
      soundEngine.playTradeCompleted();
      onRestoreSaveData(payload);
      onClose();
    } catch (err) {
      if (err instanceof SaveCodecError) {
        setImportError(err.message);
      } else {
        setImportError('No se pudo descifrar el código de partida.');
      }
    } finally {
      setIsDecoding(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setImportText(text.trim());
      setDecodedPreview(null);
      setGoldenCodeVerified(false);
      setImportError('');
      soundEngine.playUiSwitch('select');
    };
    reader.readAsText(file);
  };

  const compressionPercent =
    exportResult && liveJsonByteEstimate > 0
      ? Math.max(0, Math.round((1 - exportResult.compressedBytes / liveJsonByteEstimate) * 100))
      : 0;

  const innerContent = (
    <>
    <div
      className={
        embedded
          ? 'w-full bg-[#FAFAFC] dark:bg-[#131720] text-[#111316] dark:text-[#F1F5F9] flex flex-col overflow-hidden'
          : 'w-full max-w-3xl max-h-[90vh] bg-[#FAFAFC] dark:bg-[#131720] text-[#111316] dark:text-[#F1F5F9] border-2 border-[#111316] dark:border-[#333C4D] shadow-2xl flex flex-col overflow-hidden'
      }
      onClick={(e) => e.stopPropagation()}
    >
        {/* Header */}
        {!embedded && (
          <header className="px-5 py-4 border-b border-[#DCE1E7] dark:border-[#262E3D] bg-[#F1F3F6] dark:bg-[#0D1017] flex items-center justify-between gap-4 shrink-0">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
                <p className="text-[11px] font-mono-num uppercase tracking-[0.12em] text-[#525866] dark:text-[#94A3B8]">
                  Archivo Cifrado · Sin Pérdidas · AES-256-GCM
                </p>
              </div>
              <h2
                id="save-load-modal-title"
                className="font-display text-xl sm:text-2xl font-bold tracking-tight mt-0.5"
              >
                Guardar y Cargar Partida
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar gestor de partida"
              data-testid="save-load-close-btn"
              className="w-9 h-9 border border-[#111316] dark:border-[#333C4D] bg-white dark:bg-[#1A202C] hover:bg-[#FFE600] hover:text-[#111316] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </header>
        )}

        {/* Sub-nav Tabs */}
        <div className="px-5 pt-3 border-b border-[#DCE1E7] dark:border-[#262E3D] bg-[#F7F8FA] dark:bg-[#11151D] flex items-center gap-2 overflow-x-auto shrink-0">
          {cloud && (
            <button
              type="button"
              data-testid="cloud-tab-btn"
              onClick={() => {
                soundEngine.playUiSwitch('tab');
                setActiveTab('cloud');
              }}
              className={`px-4 py-2 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap ${
                activeTab === 'cloud'
                  ? 'border-[#FFE600] text-[#111316] dark:text-white bg-white dark:bg-[#1A202C]'
                  : 'border-transparent text-[#525866] dark:text-[#94A3B8] hover:text-[#111316] dark:hover:text-white'
              }`}
            >
              <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cuenta en la nube</span>
            </button>
          )}
          <button
            type="button"
            data-testid="save-tab-btn"
            onClick={() => {
              soundEngine.playUiSwitch('tab');
              setActiveTab('save');
            }}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer inline-flex items-center gap-2 ${
              activeTab === 'save'
                ? 'border-[#FFE600] text-[#111316] dark:text-white bg-white dark:bg-[#1A202C]'
                : 'border-transparent text-[#525866] dark:text-[#94A3B8] hover:text-[#111316] dark:hover:text-white'
            }`}
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Guardar partida</span>
          </button>

          <button
            type="button"
            data-testid="load-tab-btn"
            onClick={() => {
              soundEngine.playUiSwitch('tab');
              setActiveTab('load');
            }}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer inline-flex items-center gap-2 ${
              activeTab === 'load'
                ? 'border-[#FFE600] text-[#111316] dark:text-white bg-white dark:bg-[#1A202C]'
                : 'border-transparent text-[#525866] dark:text-[#94A3B8] hover:text-[#111316] dark:hover:text-white'
            }`}
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cargar partida</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {activeTab === 'cloud' && cloud ? (
            <CloudAccountPanel cloud={cloud} />
          ) : activeTab === 'save' ? (
            <div className="space-y-4">
              {liveSummary && (
                <div className="border border-[#DCE1E7] dark:border-[#2A3241] bg-white dark:bg-[#181D27] p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-mono-num uppercase tracking-[0.08em] text-[#525866] dark:text-[#94A3B8]">
                      Contenido completo incluido en la copia
                    </span>
                    <span className="text-[11px] font-mono-num text-[#B45309] dark:text-[#FFE600] font-semibold">
                      100% de los datos locales
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                    <div className="px-2.5 py-1.5 bg-[#F4F6F8] dark:bg-[#10141C] border border-[#DCE1E7] dark:border-[#262E3D]">
                      <span className="text-[#525866] dark:text-[#94A3B8]">Cartas: </span>
                      <strong className="font-mono-num">{liveSummary.cardCount}</strong>
                    </div>
                    <div className="px-2.5 py-1.5 bg-[#F4F6F8] dark:bg-[#10141C] border border-[#DCE1E7] dark:border-[#262E3D]">
                      <span className="text-[#525866] dark:text-[#94A3B8]">Monedas: </span>
                      <strong className="font-mono-num">{liveSummary.coins}</strong>
                    </div>
                    <div className="px-2.5 py-1.5 bg-[#F4F6F8] dark:bg-[#10141C] border border-[#DCE1E7] dark:border-[#262E3D]">
                      <span className="text-[#525866] dark:text-[#94A3B8]">Sobres / Logros: </span>
                      <strong className="font-mono-num">
                        {liveSummary.packsOpened} / {liveSummary.achievementsUnlocked}
                      </strong>
                    </div>
                    <div className="px-2.5 py-1.5 bg-[#F4F6F8] dark:bg-[#10141C] border border-[#DCE1E7] dark:border-[#262E3D]">
                      <span className="text-[#525866] dark:text-[#94A3B8]">Expediciones: </span>
                      <strong className="font-mono-num">{liveSummary.expeditionsCompleted}</strong>
                    </div>
                    <div className="px-2.5 py-1.5 bg-[#F4F6F8] dark:bg-[#10141C] border border-[#DCE1E7] dark:border-[#262E3D]">
                      <span className="text-[#525866] dark:text-[#94A3B8]">DAGlatro: </span>
                      <strong className="font-mono-num">
                        {liveSummary.daglatroRunsPlayed} part.
                        {liveSummary.hasActiveDaglatroRun && liveSummary.daglatroRunAnte
                          ? ` · Ante ${liveSummary.daglatroRunAnte}`
                          : ''}
                      </strong>
                    </div>
                    <div className="px-2.5 py-1.5 bg-[#F4F6F8] dark:bg-[#10141C] border border-[#DCE1E7] dark:border-[#262E3D]">
                      <span className="text-[#525866] dark:text-[#94A3B8]">Perfil: </span>
                      <strong className="font-mono-num truncate">{liveSummary.tradeDisplayName}</strong>
                    </div>
                  </div>
                </div>
              )}

              {/* Optional Encryption Passphrase */}
              <div className="border border-[#DCE1E7] dark:border-[#2A3241] bg-white dark:bg-[#181D27] p-4 space-y-2.5">
                <label
                  htmlFor="save-export-passphrase"
                  className="flex items-center gap-2 text-xs font-semibold"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#525866] dark:text-[#94A3B8]" aria-hidden="true" />
                  <span>Contraseña adicional (opcional)</span>
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <input
                      id="save-export-passphrase"
                      type={showExportPass ? 'text' : 'password'}
                      value={exportPassphrase}
                      onChange={(e) => setExportPassphrase(e.target.value)}
                      placeholder="Déjalo vacío para cifrado rápido automático o añade clave..."
                      data-testid="save-export-passphrase"
                      className="w-full pl-3 pr-9 py-2 text-xs bg-[#F7F8FA] dark:bg-[#0D1017] border border-[#111316]/30 dark:border-[#333C4D] focus:outline-none focus:border-[#111316] dark:focus:border-[#FFE600]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowExportPass((v) => !v)}
                      aria-label={showExportPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#525866] hover:text-[#111316] dark:text-[#94A3B8] dark:hover:text-white cursor-pointer"
                    >
                      {showExportPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <TacticalButton
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={isEncoding}
                    onClick={handleGenerateCode}
                    data-testid="save-generate-btn"
                  >
                    {isEncoding ? 'Cifrando...' : 'Generar código'}
                  </TacticalButton>
                </div>
                <p className="text-[11px] text-[#525866] dark:text-[#94A3B8]">
                  Toda partida se comprime en formato binario columnar y se cifra con AES-256-GCM; si añades contraseña, nadie podrá abrir el código sin ella.
                </p>
              </div>

              {exportError && (
                <p className="text-xs font-medium text-[#DC2626] dark:text-[#F87171]" role="alert">
                  {exportError}
                </p>
              )}

              {/* Compact Output Box */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono-num uppercase tracking-wider text-[#525866] dark:text-[#94A3B8]">
                    Código cifrado compacto
                  </span>
                  {exportResult && (
                    <span className="font-mono-num text-[11px] text-[#525866] dark:text-[#CBD2D9]">
                      <strong className="text-[#111316] dark:text-[#FFE600]">
                        {exportResult.lineCount} {exportResult.lineCount === 1 ? 'línea' : 'líneas'}
                      </strong>{' '}
                      · {exportResult.charCount} chars · {exportResult.compressedBytes} B comp.
                      {compressionPercent > 0 ? ` (-${compressionPercent}% vs JSON)` : ''}
                      {exportResult.requiresPassphrase ? ' · Con contraseña' : ''}
                    </span>
                  )}
                </div>

                <textarea
                  readOnly
                  rows={5}
                  value={exportResult?.code ?? ''}
                  onFocus={(e) => e.currentTarget.select()}
                  data-testid="save-export-output"
                  aria-label="Código cifrado de partida"
                  className="w-full p-3 font-mono-num text-[11px] leading-relaxed bg-[#0E1117] text-[#E2E8F0] border border-[#111316] dark:border-[#333C4D] resize-y focus:outline-none focus:border-[#FFE600]"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <TacticalButton
                    type="button"
                    variant="hazard"
                    size="sm"
                    disabled={!exportResult}
                    onClick={handleCopyCode}
                    data-testid="save-copy-btn"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedCode ? 'Código copiado' : 'Copiar código'}
                    </span>
                  </TacticalButton>

                  <TacticalButton
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!exportResult}
                    onClick={handleDownloadTxt}
                    data-testid="save-download-btn"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5" />
                      Descargar .txt
                    </span>
                  </TacticalButton>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="save-import-input"
                    className="text-xs font-mono-num uppercase tracking-wider text-[#525866] dark:text-[#94A3B8]"
                  >
                    Pega tu código FOLIO1: o importa un .txt
                  </label>
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".txt,.folio,text/plain"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 text-xs font-semibold border border-[#111316] dark:border-[#333C4D] bg-white dark:bg-[#1A202C] hover:bg-[#FFE600] hover:text-[#111316] transition-colors cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Abrir archivo .txt</span>
                    </button>
                  </div>
                </div>

                <textarea
                  id="save-import-input"
                  rows={5}
                  value={importText}
                  onChange={(e) => {
                    setImportText(e.target.value);
                    setDecodedPreview(null);
                    setGoldenCodeVerified(false);
                    setImportError('');
                  }}
                  placeholder="FOLIO1:..."
                  data-testid="save-import-input"
                  className="w-full p-3 font-mono-num text-[11px] leading-relaxed bg-white dark:bg-[#0D1017] text-[#111316] dark:text-[#E2E8F0] border border-[#111316]/35 dark:border-[#333C4D] resize-y focus:outline-none focus:border-[#111316] dark:focus:border-[#FFE600]"
                />
              </div>

              {(inspectedImportHeader?.requiresPassphrase || importPassphrase.length > 0) && (
                <div className="border border-[#D97706]/50 bg-[#FEF3C7]/40 dark:bg-[#2A200E] p-3.5 space-y-2">
                  <label
                    htmlFor="save-import-passphrase"
                    className="flex items-center gap-2 text-xs font-semibold text-[#92400E] dark:text-[#FCD34D]"
                  >
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Este archivo requiere contraseña para descifrarse</span>
                  </label>
                  <div className="relative">
                    <input
                      id="save-import-passphrase"
                      type={showImportPass ? 'text' : 'password'}
                      value={importPassphrase}
                      onChange={(e) => {
                        setImportPassphrase(e.target.value);
                        setDecodedPreview(null);
                        setImportError('');
                      }}
                      placeholder="Introduce la contraseña de esta partida..."
                      data-testid="save-import-passphrase"
                      className="w-full pl-3 pr-9 py-2 text-xs bg-white dark:bg-[#0D1017] border border-[#92400E]/40 dark:border-[#4B5563] focus:outline-none focus:border-[#111316] dark:focus:border-[#FFE600]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowImportPass((v) => !v)}
                      aria-label={showImportPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#525866] hover:text-[#111316] dark:text-[#94A3B8] dark:hover:text-white cursor-pointer"
                    >
                      {showImportPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              )}

              {importError && (
                <p
                  className="text-xs font-medium text-[#DC2626] dark:text-[#F87171] border border-[#DC2626]/40 bg-[#FEF2F2] dark:bg-[#241214] px-3 py-2"
                  role="alert"
                  data-testid="save-import-error"
                >
                  {importError}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <TacticalButton
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isDecoding || !importText.trim()}
                  onClick={handleVerifyImport}
                  data-testid="save-verify-btn"
                >
                  {isDecoding ? 'Descifrando...' : 'Verificar contenido'}
                </TacticalButton>

                <TacticalButton
                  type="button"
                  variant="hazard"
                  size="sm"
                  disabled={isDecoding || !importText.trim()}
                  onClick={handleRestoreConfirmed}
                  data-testid="save-restore-btn"
                >
                  {paolitaCodeVerified || pablerichiCodeVerified
                    ? 'Reclamar reliquia exclusiva'
                    : devBadgeCodeVerified
                      ? 'Activar insignia DEV'
                      : xmasTokenCodeVerified
                        ? 'Activar Christmas Token'
                        : goldenCodeVerified
                          ? 'Activar Fiebre del Oro'
                          : decodedPreview
                            ? 'Confirmar y restaurar partida'
                            : 'Cargar partida'}
                </TacticalButton>
              </div>

              {paolitaCodeVerified && (
                <div
                  className="border border-[#FF4FA3] bg-gradient-to-r from-[#12061A] via-[#2B0C2B] to-[#12061A] text-[#FFF1F7] p-4 space-y-1.5"
                  data-testid="save-paolita-code-preview"
                >
                  <p className="text-xs font-mono-num font-bold text-[#FF7EC3] uppercase tracking-wider">
                    RELIQUIA VERIFICADA · EXCLUSIVA DE PAOLITA
                  </p>
                  <p className="text-xs text-[#FCE7F3]/90">
                    Pulsa &quot;Reclamar reliquia exclusiva&quot; para recibir tu carta única de Draculaura (#0001) en su acabado irrepetible Terciopelo Vampírico. No aparece en ningún filtro, sobre ni vitrina: es solo para ti, con muchísimo cariño.
                  </p>
                </div>
              )}

              {pablerichiCodeVerified && (
                <div
                  className="border border-[#F59E0B] bg-gradient-to-r from-[#0A0B0F] via-[#1C160A] to-[#0A0B0F] text-[#FEFCE8] p-4 space-y-1.5"
                  data-testid="save-pablerichi-code-preview"
                >
                  <p className="text-xs font-mono-num font-bold text-[#FBBF24] uppercase tracking-wider">
                    RELIQUIA VERIFICADA · EXCLUSIVA DE PABLERICHI
                  </p>
                  <p className="text-xs text-[#FEF3C7]/90">
                    Pulsa &quot;Reclamar reliquia exclusiva&quot; para recibir tu carta lenticular única de Excalibur Umbra (#0001). No pertenece a ninguna serie ni cuenta para el álbum, logros o sobres: es solo tuya para lucirla en tu vitrina.
                  </p>
                </div>
              )}

              {devBadgeCodeVerified && (
                <div
                  className="border border-[#FFE600] bg-[#11151D] text-[#FFE600] p-4 space-y-1"
                  data-testid="save-devbadge-code-preview"
                >
                  <p className="text-xs font-mono-num font-bold uppercase tracking-wider">
                    CÓDIGO VERIFICADO · INSIGNIA DE DESARROLLADOR
                  </p>
                  <p className="text-xs text-[#E2E8F0]">
                    Pulsa &quot;Activar insignia DEV&quot; para añadirla a tu perfil y equiparla junto a tu nombre.
                  </p>
                </div>
              )}

              {xmasTokenCodeVerified && (
                <div
                  className="border border-[#FDE047]/75 bg-gradient-to-r from-[#3B0A12] via-[#0B3B2E] to-[#3B0A12] text-[#FFFBEB] p-4 flex items-center gap-3.5"
                  data-testid="save-xmastoken-code-preview"
                >
                  <img
                    src={CHRISTMAS_TOKEN_IMAGE_URL}
                    alt="Christmas Shop Access Token"
                    className="w-12 h-12 object-contain shrink-0 drop-shadow-[0_0_10px_rgba(254,240,138,0.65)]"
                  />
                  <div className="space-y-1">
                    <p className="text-xs font-mono-num font-bold text-[#FEF08A] uppercase tracking-wider">
                      CÓDIGO SECRETO RECONOCIDO · CHRISTMAS SHOP TOKEN
                    </p>
                    <p className="text-xs text-[#ECFDF5]/90">
                      Al pulsar &quot;Activar Christmas Token&quot; verás la animación del token y comenzarán 3 minutos festivos con todos los sobres a 100 M. y acabados navideños raros, Oro Macizo o raros del juego.
                    </p>
                  </div>
                </div>
              )}

              {goldenCodeVerified && (
                <div
                  className="border border-[#CA8A04]/70 bg-[#241806] text-[#FEF3C7] p-4 space-y-1.5"
                  data-testid="save-token-code-preview"
                >
                  <p className="text-xs font-mono-num font-bold text-[#F5D061] uppercase tracking-wider">
                    CÓDIGO SECRETO RECONOCIDO · FIEBRE DEL ORO PIRATA
                  </p>
                  <p className="text-xs text-[#FDE68A]/90">
                    Al pulsar &quot;Activar Fiebre del Oro&quot; se iniciarán 3 minutos dorados con sobres a 100 M. y acabado Oro Macizo garantizado sin borrar tu partida actual.
                  </p>
                </div>
              )}

              {decodedSummary && (
                <div
                  className="border border-[#16A34A]/50 bg-[#F0FDF4] dark:bg-[#0F2418] p-4 space-y-2"
                  data-testid="save-import-preview"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-mono-num font-bold text-[#15803D] dark:text-[#4ADE80]">
                    <span>CÓDIGO VERIFICADO · LISTO PARA RESTAURAR</span>
                    <span>{decodedSummary.tradeDisplayName}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                    <div>
                      Cartas: <strong className="font-mono-num">{decodedSummary.cardCount}</strong>
                    </div>
                    <div>
                      Monedas: <strong className="font-mono-num">{decodedSummary.coins}</strong>
                    </div>
                    <div>
                      Sobres: <strong className="font-mono-num">{decodedSummary.packsOpened}</strong>
                    </div>
                    <div>
                      Logros: <strong className="font-mono-num">{decodedSummary.achievementsUnlocked}</strong>
                    </div>
                    <div>
                      Expediciones: <strong className="font-mono-num">{decodedSummary.expeditionsCompleted}</strong>
                    </div>
                    <div>
                      DAGlatro:{' '}
                      <strong className="font-mono-num">
                        {decodedSummary.daglatroRunsPlayed} part.
                        {decodedSummary.hasActiveDaglatroRun && decodedSummary.daglatroRunAnte
                          ? ` (Ante ${decodedSummary.daglatroRunAnte} activa)`
                          : ''}
                      </strong>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#166534] dark:text-[#86EFAC]">
                    Al pulsar &quot;Confirmar y restaurar partida&quot; se reemplazará tu partida actual por estos datos.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Danger Zone (Moved from CreditsModal) */}
          <section
            aria-label="Zona de peligro: borrar todos los datos"
            className="border border-[#DC2626]/55 bg-[#FEF2F2] dark:bg-[#241214] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-mono-num font-bold uppercase tracking-wider text-[#B91C1C] dark:text-[#FCA5A5]">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Reiniciar aplicación</span>
              </div>
              <p className="text-xs text-[#7F1D1D] dark:text-[#FECACA]/85">
                Elimina cartas, monedas, álbumes, logros, expediciones y todo tu progreso guardado de DAGlatro.
              </p>
            </div>
            <button
              type="button"
              data-testid="save-modal-reset-all-btn"
              onClick={() => {
                soundEngine.playTradeConfirmPrompt();
                setConfirmStep(1);
              }}
              className="px-4 py-2.5 bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Borrar todos los datos</span>
            </button>
          </section>
        </div>
      </div>

      {/* 3-Step Confirmation Windows */}
      {confirmStep > 0 && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4"
          role="alertdialog"
          aria-modal="true"
          data-testid={`reset-confirm-step-${confirmStep}`}
          onClick={() => setConfirmStep(0)}
        >
          <div
            className={`w-full max-w-md bg-[#161215] text-white p-6 border-2 shadow-2xl space-y-4 ${
              confirmStep === 3
                ? 'border-[#EF4444] shadow-[0_0_40px_rgba(239,68,68,0.4)]'
                : confirmStep === 2
                  ? 'border-[#DC2626]'
                  : 'border-[#B91C1C]'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-3">
              <div className="flex items-center gap-2 text-[#F87171]">
                <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span className="font-mono-num text-xs font-bold uppercase tracking-wider">
                  Confirmación {confirmStep}/3
                </span>
              </div>
              <button
                type="button"
                onClick={() => setConfirmStep(0)}
                aria-label="Cancelar borrado"
                className="w-7 h-7 flex items-center justify-center border border-white/20 text-white/70 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <h3 className="font-display text-xl sm:text-2xl font-bold text-[#FCA5A5]">
                {confirmStep === 1 && '¿Seguro que quieres?'}
                {confirmStep === 2 && '¿SEGURO que quieres?'}
                {confirmStep === 3 && '¿SEGURO QUE QUIERES?'}
              </h3>
              <p className="text-sm text-white/80 leading-relaxed">
                {confirmStep === 1 &&
                  'Vas a borrar todos los datos guardados en Folio, incluyendo tus cartas, álbumes, logros y avances en DAGlatro.'}
                {confirmStep === 2 &&
                  'Todos tus sobres abiertos, fusiones, monedas y Comodines descubiertos desaparecerán para siempre. No habrá marcha atrás.'}
                {confirmStep === 3 &&
                  'Último aviso: al confirmar se eliminará absolutamente todo tu progreso de forma irreversible.'}
              </p>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
              <button
                type="button"
                data-testid="reset-confirm-cancel"
                onClick={() => setConfirmStep(0)}
                className="px-4 py-2 border border-white/25 bg-white/5 hover:bg-white/15 text-xs sm:text-sm font-medium text-white cursor-pointer transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                data-testid="reset-confirm-proceed"
                onClick={() => {
                  if (confirmStep === 1) {
                    soundEngine.playTradeConfirmPrompt();
                    setConfirmStep(2);
                  } else if (confirmStep === 2) {
                    soundEngine.playTradeConfirmPrompt();
                    setConfirmStep(3);
                  } else {
                    soundEngine.playTradeCompleted();
                    setConfirmStep(0);
                    onResetAllData();
                  }
                }}
                className={`px-4 py-2 text-xs sm:text-sm font-bold text-white cursor-pointer transition-colors ${
                  confirmStep === 3
                    ? 'bg-[#EF4444] hover:bg-[#DC2626]'
                    : 'bg-[#DC2626] hover:bg-[#B91C1C]'
                }`}
              >
                {confirmStep === 1 && 'Sí, continuar'}
                {confirmStep === 2 && 'SEGURO, continuar'}
                {confirmStep === 3 && 'ACEPTAR Y BORRAR TODO'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  if (embedded) {
    return innerContent;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-load-modal-title"
      data-testid="save-load-modal"
      onClick={onClose}
    >
      {innerContent}
    </div>
  );
};
