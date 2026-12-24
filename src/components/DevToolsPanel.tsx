import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Check,
  Database,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ServerOff,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
} from 'lucide-react';
import { ALL_COLLECTIBLE_CARDS, CARD_MAP, PRIVATE_GIFT_CARDS, WILDCARD_CARD } from '../data/catalog';
import { ALL_FINISHES, FINISH_MAP, FINISHES, SECRET_FINISHES } from '../data/finishes';
import type { CardDefinition, FinishId, FinishSpec } from '../types/cards';
import { soundEngine } from '../utils/soundEngine';
import { ChamferPanel } from './TacticalUI';

type DevScope = 'delete' | 'selector';
type DevKeySource = 'env' | 'claimed' | 'unset';

interface ScopeStatus {
  configured: boolean;
  source: DevKeySource;
}

interface ServerStoreStats {
  accountCount: number;
  onlineCount: number;
  storeBytes: number;
  maxProfiles: number;
}

interface ServerAccountRow {
  playerId: string;
  username: string;
  lastSeenAt: number;
  online: boolean;
  friendCount: number;
  approxBytes: number;
}

interface DevToolsPanelProps {
  onGrantDevCards: (cardId: string, finishId: FinishId, count: number) => void;
}

const SELECTABLE_CARDS: CardDefinition[] = [
  ...ALL_COLLECTIBLE_CARDS,
  WILDCARD_CARD,
  ...PRIVATE_GIFT_CARDS,
];

const TIER_ORDER: FinishSpec['tier'][] = ['Estándar', 'Especial', 'Rara', 'Ultra Rara', 'Mítica'];

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatRelativeTime(timestamp: number): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return '—';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'hace instantes';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `hace ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `hace ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `hace ${diffDays} d`;
  return new Date(timestamp).toLocaleDateString('es-ES');
}

function getExpiryLabel(expiresAt: number | null): string {
  if (!expiresAt) return '';
  const mins = Math.max(0, Math.ceil((expiresAt - Date.now()) / 60000));
  return `${mins} min`;
}

function apiUrl(path: string): string {
  return `/api/dev${path}`;
}

export function DevToolsPanel({ onGrantDevCards }: DevToolsPanelProps) {
  // Server status
  const [statusLoading, setStatusLoading] = useState(true);
  const [serverReachable, setServerReachable] = useState(false);
  const [deleteStatus, setDeleteStatus] = useState<ScopeStatus>({ configured: false, source: 'unset' });
  const [selectorStatus, setSelectorStatus] = useState<ScopeStatus>({ configured: false, source: 'unset' });
  const [stats, setStats] = useState<ServerStoreStats | null>(null);

  // Tokens are kept strictly in React memory — NEVER localStorage / sessionStorage
  const [deleteToken, setDeleteToken] = useState<string | null>(null);
  const [deleteExpiresAt, setDeleteExpiresAt] = useState<number | null>(null);
  const [selectorToken, setSelectorToken] = useState<string | null>(null);
  const [selectorExpiresAt, setSelectorExpiresAt] = useState<number | null>(null);
  const tokensRef = useRef<{ delete: string | null; selector: string | null }>({
    delete: null,
    selector: null,
  });

  useEffect(() => {
    tokensRef.current.delete = deleteToken;
  }, [deleteToken]);

  useEffect(() => {
    tokensRef.current.selector = selectorToken;
  }, [selectorToken]);

  // Revoke in-memory tokens on unmount so closing the modal locks both tools cleanly
  useEffect(() => {
    return () => {
      const tokens = [tokensRef.current.delete, tokensRef.current.selector].filter(
        (t): t is string => Boolean(t)
      );
      for (const token of tokens) {
        void fetch(apiUrl('/lock'), {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          keepalive: true,
        }).catch(() => {});
      }
    };
  }, []);

  // Delete accounts section state
  const [deleteKeyInput, setDeleteKeyInput] = useState('');
  const [deleteKeyConfirm, setDeleteKeyConfirm] = useState('');
  const [deleteAuthBusy, setDeleteAuthBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [deleteSuccess, setDeleteSuccess] = useState('');
  const [accounts, setAccounts] = useState<ServerAccountRow[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [accountQuery, setAccountQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Card selector section state
  const [selectorKeyInput, setSelectorKeyInput] = useState('');
  const [selectorKeyConfirm, setSelectorKeyConfirm] = useState('');
  const [selectorAuthBusy, setSelectorAuthBusy] = useState(false);
  const [selectorError, setSelectorError] = useState('');
  const [selectorSuccess, setSelectorSuccess] = useState('');
  const [cardQuery, setCardQuery] = useState('');
  const [seriesFilter, setSeriesFilter] = useState<string>('ALL');
  const [selectedCardId, setSelectedCardId] = useState<string>(SELECTABLE_CARDS[0]?.id ?? '');
  const [selectedFinishId, setSelectedFinishId] = useState<FinishId>('holo');
  const [grantCount, setGrantCount] = useState<number>(1);
  const [grantBusy, setGrantBusy] = useState(false);

  const loadStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const res = await fetch(apiUrl('/status'), { cache: 'no-store' });
      if (!res.ok) throw new Error('status_failed');
      const data = await res.json();
      if (!data || data.ok !== true) throw new Error('status_invalid');
      setServerReachable(true);
      setDeleteStatus(data.delete);
      setSelectorStatus(data.selector);
      if (data.stats) setStats(data.stats);
    } catch {
      setServerReachable(false);
      setDeleteToken(null);
      setDeleteExpiresAt(null);
      setSelectorToken(null);
      setSelectorExpiresAt(null);
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const fetchAccounts = useCallback(async (token: string) => {
    setAccountsLoading(true);
    setDeleteError('');
    try {
      const res = await fetch(apiUrl('/accounts'), {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const data = await res.json().catch(() => null);
      if (res.status === 401 || res.status === 403) {
        setDeleteToken(null);
        setDeleteExpiresAt(null);
        setAccounts([]);
        setDeleteError(data?.error || 'La sesión ha caducado. Introduce la clave de nuevo.');
        return;
      }
      if (!res.ok || !data?.ok) {
        setDeleteError(data?.error || 'No se pudo obtener la lista de cuentas.');
        return;
      }
      setAccounts(Array.isArray(data.accounts) ? data.accounts : []);
      if (data.stats) setStats(data.stats);
    } catch {
      setDeleteError('No se pudo conectar con el servidor.');
    } finally {
      setAccountsLoading(false);
    }
  }, []);

  const handleLock = useCallback(async (scope: DevScope) => {
    const token = scope === 'delete' ? deleteToken : selectorToken;
    if (token) {
      void fetch(apiUrl('/lock'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    if (scope === 'delete') {
      setDeleteToken(null);
      setDeleteExpiresAt(null);
      setAccounts([]);
      setConfirmDeleteId(null);
      setDeleteSuccess('');
      setDeleteError('');
    } else {
      setSelectorToken(null);
      setSelectorExpiresAt(null);
      setSelectorSuccess('');
      setSelectorError('');
    }
    soundEngine.playUiSwitch('tab');
  }, [deleteToken, selectorToken]);

  const handleAuthSubmit = useCallback(
    async (scope: DevScope, mode: 'setup' | 'unlock', e: FormEvent) => {
      e.preventDefault();
      const rawKey = scope === 'delete' ? deleteKeyInput : selectorKeyInput;
      const confirmKey = scope === 'delete' ? deleteKeyConfirm : selectorKeyConfirm;
      const setErr = scope === 'delete' ? setDeleteError : setSelectorError;
      const setOk = scope === 'delete' ? setDeleteSuccess : setSelectorSuccess;
      const setBusy = scope === 'delete' ? setDeleteAuthBusy : setSelectorAuthBusy;

      setErr('');
      setOk('');

      const trimmed = rawKey.trim();
      if (mode === 'setup') {
        if (trimmed.length < 8) {
          setErr('La clave debe tener al menos 8 caracteres.');
          return;
        }
        if (trimmed !== confirmKey.trim()) {
          setErr('Las dos claves no coinciden.');
          return;
        }
      } else if (!trimmed) {
        setErr('Introduce la clave secreta.');
        return;
      }

      setBusy(true);
      try {
        const res = await fetch(apiUrl(mode === 'setup' ? '/setup' : '/unlock'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ scope, key: trimmed }),
          cache: 'no-store',
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.ok || typeof data.token !== 'string') {
          setErr(data?.error || 'Clave rechazada por el servidor.');
          return;
        }

        soundEngine.playUiSwitch('select');
        if (scope === 'delete') {
          setDeleteToken(data.token);
          setDeleteExpiresAt(typeof data.expiresAt === 'number' ? data.expiresAt : null);
          setDeleteStatus({ configured: true, source: data.source || 'env' });
          setDeleteKeyInput('');
          setDeleteKeyConfirm('');
          setOk(
            mode === 'setup'
              ? 'Clave guardada en el servidor y sesión desbloqueada.'
              : 'Acceso concedido.'
          );
          void fetchAccounts(data.token);
        } else {
          setSelectorToken(data.token);
          setSelectorExpiresAt(typeof data.expiresAt === 'number' ? data.expiresAt : null);
          setSelectorStatus({ configured: true, source: data.source || 'env' });
          setSelectorKeyInput('');
          setSelectorKeyConfirm('');
          setOk(
            mode === 'setup'
              ? 'Clave guardada en el servidor y selector desbloqueado.'
              : 'Selector desbloqueado.'
          );
        }
      } catch {
        setErr('No se pudo verificar la clave en el servidor.');
      } finally {
        setBusy(false);
      }
    },
    [
      deleteKeyInput,
      deleteKeyConfirm,
      selectorKeyInput,
      selectorKeyConfirm,
      fetchAccounts,
    ]
  );

  const handleDeleteAccount = useCallback(
    async (playerId: string) => {
      if (!deleteToken) return;
      setDeletingId(playerId);
      setDeleteError('');
      setDeleteSuccess('');
      try {
        const res = await fetch(apiUrl(`/accounts/${encodeURIComponent(playerId)}`), {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${deleteToken}` },
          cache: 'no-store',
        });
        const data = await res.json().catch(() => null);
        if (res.status === 401 || res.status === 403) {
          setDeleteToken(null);
          setDeleteExpiresAt(null);
          setAccounts([]);
          setDeleteError(data?.error || 'La sesión ha caducado.');
          return;
        }
        if (!res.ok || !data?.ok) {
          setDeleteError(data?.error || 'No se pudo borrar la cuenta.');
          return;
        }
        soundEngine.playUiSwitch('tab');
        setConfirmDeleteId(null);
        setAccounts((prev) => prev.filter((a) => a.playerId !== playerId));
        if (data.stats) setStats(data.stats);
        setDeleteSuccess(
          `Cuenta ${playerId} eliminada (${data.removedFriendLinks ?? 0} vínculo(s) limpiado(s)).`
        );
      } catch {
        setDeleteError('Error de conexión al intentar borrar la cuenta.');
      } finally {
        setDeletingId(null);
      }
    },
    [deleteToken]
  );

  const handleAuthorizeAndGrant = useCallback(async () => {
    if (!selectorToken) return;
    const card = CARD_MAP[selectedCardId];
    if (!card || !FINISH_MAP[selectedFinishId]) return;

    setGrantBusy(true);
    setSelectorError('');
    setSelectorSuccess('');
    try {
      const res = await fetch(apiUrl('/selector/authorize-grant'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${selectorToken}`,
        },
        body: JSON.stringify({
          cardId: selectedCardId,
          finishId: selectedFinishId,
          count: grantCount,
        }),
        cache: 'no-store',
      });
      const data = await res.json().catch(() => null);
      if (res.status === 401 || res.status === 403) {
        setSelectorToken(null);
        setSelectorExpiresAt(null);
        setSelectorError(data?.error || 'La sesión del selector ha caducado.');
        return;
      }
      if (!res.ok || !data?.ok || !data?.grant) {
        setSelectorError(data?.error || 'El servidor rechazó la solicitud.');
        return;
      }

      const { cardId, finishId, count } = data.grant as {
        cardId: string;
        finishId: FinishId;
        count: number;
      };
      onGrantDevCards(cardId, finishId, count);
      const finishName = FINISH_MAP[finishId]?.name ?? finishId;
      soundEngine.playRarityChime(FINISH_MAP[finishId]?.tier ?? 'Rara');
      setSelectorSuccess(`Añadida ×${count}: ${CARD_MAP[cardId]?.title ?? cardId} (${finishName}).`);
    } catch {
      setSelectorError('No se pudo validar la autorización con el servidor.');
    } finally {
      setGrantBusy(false);
    }
  }, [selectorToken, selectedCardId, selectedFinishId, grantCount, onGrantDevCards]);

  const seriesOptions = useMemo(() => {
    const set = new Set<string>();
    for (const c of SELECTABLE_CARDS) {
      set.add(c.series);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, []);

  const filteredCards = useMemo(() => {
    const q = cardQuery.trim().toLowerCase();
    return SELECTABLE_CARDS.filter((c) => {
      if (seriesFilter !== 'ALL' && c.series !== seriesFilter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.setNumber.toLowerCase().includes(q) ||
        c.series.toLowerCase().includes(q) ||
        (c.bookCategory ? c.bookCategory.toLowerCase().includes(q) : false)
      );
    }).slice(0, 90);
  }, [cardQuery, seriesFilter]);

  const filteredAccounts = useMemo(() => {
    const q = accountQuery.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter(
      (a) =>
        a.playerId.toLowerCase().includes(q) ||
        a.username.toLowerCase().includes(q)
    );
  }, [accounts, accountQuery]);

  const selectedCard = CARD_MAP[selectedCardId] ?? null;
  const selectedFinish = ALL_FINISHES.find((f) => f.id === selectedFinishId) ?? FINISHES[0];

  return (
    <div className="p-4 sm:p-6 space-y-5" data-testid="dev-tools-panel">
      {/* Header banner */}
      <ChamferPanel variant="dark" cut="md" innerClassName="p-4 sm:p-5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 chamfer-sm bg-[#FFE600] text-[#111316] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold tracking-tight text-white">
                Panel de desarrollador
              </h3>
              <p className="text-xs text-[#94A3B8]">
                Las claves se comprueban únicamente en el servidor; ninguna credencial existe en el código del juego.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadStatus()}
            disabled={statusLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 chamfer-sm bg-white/10 hover:bg-white/20 text-white border border-white/20 font-mono-num text-xs font-bold cursor-pointer transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${statusLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Actualizar estado</span>
          </button>
        </div>

        {stats && (
          <div className="pt-2 grid grid-cols-3 gap-2 text-center">
            <div className="p-2 chamfer-sm bg-white/5 border border-white/10">
              <div className="text-[10px] font-mono-num uppercase text-[#94A3B8]">Cuentas</div>
              <div className="text-sm font-mono-num font-bold text-white">
                {stats.accountCount} / {stats.maxProfiles}
              </div>
            </div>
            <div className="p-2 chamfer-sm bg-white/5 border border-white/10">
              <div className="text-[10px] font-mono-num uppercase text-[#94A3B8]">Conectadas</div>
              <div className="text-sm font-mono-num font-bold text-[#4ADE80]">{stats.onlineCount}</div>
            </div>
            <div className="p-2 chamfer-sm bg-white/5 border border-white/10">
              <div className="text-[10px] font-mono-num uppercase text-[#94A3B8]">Almacén</div>
              <div className="text-sm font-mono-num font-bold text-[#FFE600]">
                {formatBytes(stats.storeBytes)}
              </div>
            </div>
          </div>
        )}
      </ChamferPanel>

      {/* Server unreachable fallback (fails closed) */}
      {!statusLoading && !serverReachable && (
        <ChamferPanel variant="light" cut="md" innerClassName="p-5 flex items-start gap-3">
          <ServerOff className="w-5 h-5 text-[#EF4444] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <h4 className="font-display text-sm font-bold text-[#111316] dark:text-white">
              Servidor de verificación no disponible
            </h4>
            <p className="text-xs text-[#525866] dark:text-[#94A3B8]">
              Ambas herramientas permanecen bloqueadas por seguridad cuando el servidor no responde. No existe verificación local en el cliente.
            </p>
          </div>
        </ChamferPanel>
      )}

      {/* SECTION 1: ONLINE ACCOUNT CLEANUP */}
      {serverReachable && (
        <ChamferPanel variant="light" cut="md" innerClassName="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 chamfer-sm bg-[#EF4444]/15 text-[#DC2626] dark:text-[#F87171] border border-[#EF4444]/30 flex items-center justify-center shrink-0 mt-0.5">
                <Database className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h4 className="font-display text-sm sm:text-base font-bold text-[#111316] dark:text-white">
                  Limpieza de cuentas del servidor online
                </h4>
                <p className="text-xs text-[#525866] dark:text-[#94A3B8]">
                  Elimina perfiles y libera espacio del almacén local del servidor WebSocket de Folio. Los perfiles sociales activos, el chat y la nube viven en relays Nostr descentralizados (no en este servidor).
                </p>
              </div>
            </div>
            {deleteToken && (
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-mono-num text-[#15803D] dark:text-[#4ADE80] inline-flex items-center gap-1">
                  <Unlock className="w-3 h-3" aria-hidden="true" />
                  {getExpiryLabel(deleteExpiresAt)}
                </span>
                <button
                  type="button"
                  onClick={() => void handleLock('delete')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 chamfer-sm border border-[#CBD5E1] dark:border-[#334155] text-xs font-mono-num font-bold hover:bg-[#EF4444] hover:text-white hover:border-[#EF4444] cursor-pointer transition-colors"
                >
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  <span>Bloquear</span>
                </button>
              </div>
            )}
          </div>

          {!deleteToken ? (
            <form
              onSubmit={(e) =>
                void handleAuthSubmit('delete', deleteStatus.source === 'unset' ? 'setup' : 'unlock', e)
              }
              className="p-3.5 chamfer-sm bg-[#F1F5F9] dark:bg-[#0D111A] border border-[#CBD5E1] dark:border-[#242C3A] space-y-3"
              autoComplete="off"
            >
              <div className="flex items-center gap-2 text-xs font-display font-bold text-[#111316] dark:text-white">
                <KeyRound className="w-3.5 h-3.5 text-[#D97706] dark:text-[#FFE600]" aria-hidden="true" />
                <span>
                  {deleteStatus.source === 'unset'
                    ? 'Configuración inicial: define la clave maestra de borrado'
                    : 'Introduce la clave secreta de borrado del servidor'}
                </span>
              </div>
              {deleteStatus.source === 'unset' && (
                <p className="text-[11px] text-[#525866] dark:text-[#94A3B8]">
                  Aún no hay clave configurada en el servidor. Al guardarla aquí se almacena únicamente como hash seguro y queda bloqueada para siempre (también puedes definir <code className="font-mono-num">FOLIO_DEV_DELETE_KEY</code> en Settings → Secrets).
                </p>
              )}
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="password"
                  value={deleteKeyInput}
                  onChange={(e) => setDeleteKeyInput(e.target.value)}
                  placeholder={deleteStatus.source === 'unset' ? 'Nueva clave (mín. 8 caracteres)' : 'Clave de servidor'}
                  autoComplete="off"
                  data-testid="dev-delete-key-input"
                  className="flex-1 px-3 py-2 chamfer-sm bg-white dark:bg-[#161C28] border border-[#CBD5E1] dark:border-[#334155] text-sm text-[#111316] dark:text-white placeholder:text-[#94A3B8] focus:outline-none focus:border-[#FFE600]"
                />
                {deleteStatus.source === 'unset' && (
                  <input
                    type="password"
                    value={deleteKeyConfirm}
                    onChange={(e) => setDeleteKeyConfirm(e.target.value)}
                    placeholder="Repite la clave"
                    autoComplete="off"
                    className="flex-1 px-3 py-2 chamfer-sm bg-white dark:bg-[#161C28] border border-[#CBD5E1] dark:border-[#334155] text-sm text-[#111316] dark:text-white placeholder:text-[#94A3B8] focus:outline-none focus:border-[#FFE600]"
                  />
                )}
                <button
                  type="submit"
                  disabled={deleteAuthBusy}
                  data-testid="dev-delete-unlock-btn"
                  className="px-4 py-2 chamfer-sm bg-[#111316] dark:bg-[#FFE600] text-white dark:text-[#111316] font-display text-xs font-bold tracking-wide cursor-pointer hover:opacity-90 disabled:opacity-50 shrink-0"
                >
                  {deleteAuthBusy
                    ? 'Verificando...'
                    : deleteStatus.source === 'unset'
                    ? 'Guardar y abrir'
                    : 'Desbloquear'}
                </button>
              </div>
              {deleteError && <p className="text-xs font-medium text-[#DC2626] dark:text-[#F87171]">{deleteError}</p>}
            </form>
          ) : (
            <div className="space-y-3">
              {deleteError && <p className="text-xs font-medium text-[#DC2626] dark:text-[#F87171]">{deleteError}</p>}
              {deleteSuccess && (
                <p className="text-xs font-medium text-[#15803D] dark:text-[#4ADE80] inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{deleteSuccess}</span>
                </p>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" aria-hidden="true" />
                  <input
                    type="text"
                    value={accountQuery}
                    onChange={(e) => setAccountQuery(e.target.value)}
                    placeholder="Filtrar por clave FL-... o nombre"
                    className="w-full pl-8 pr-3 py-1.5 chamfer-sm bg-white dark:bg-[#0D111A] border border-[#CBD5E1] dark:border-[#334155] text-xs text-[#111316] dark:text-white placeholder:text-[#94A3B8] focus:outline-none focus:border-[#FFE600]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void fetchAccounts(deleteToken)}
                  disabled={accountsLoading}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 chamfer-sm border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#161C28] text-xs font-mono-num font-bold cursor-pointer hover:border-[#FFE600] disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${accountsLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>Recargar lista</span>
                </button>
              </div>

              <div className="max-h-72 overflow-y-auto border border-[#CBD5E1] dark:border-[#242C3A] chamfer-sm divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
                {filteredAccounts.length === 0 ? (
                  <div className="p-4 text-center text-xs text-[#64748B] dark:text-[#94A3B8] space-y-1">
                    <p>
                      {accountsLoading
                        ? 'Cargando cuentas...'
                        : accountQuery.trim()
                        ? 'No hay cuentas guardadas que coincidan.'
                        : '0 cuentas en el almacén local del servidor.'}
                    </p>
                    {!accountsLoading && !accountQuery.trim() && (
                      <p className="text-[11px] opacity-85">
                        Los perfiles, amigos, chat y respaldos actuales se guardan en relays Nostr públicos descentralizados, por lo que no ocupan espacio aquí ni pueden borrarse desde este servidor.
                      </p>
                    )}
                  </div>
                ) : (
                  filteredAccounts.map((acc) => {
                    const isConfirming = confirmDeleteId === acc.playerId;
                    const isBusy = deletingId === acc.playerId;
                    return (
                      <div
                        key={acc.playerId}
                        className="p-2.5 sm:px-3.5 flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#111622] hover:bg-[#F8FAFC] dark:hover:bg-[#161E2E]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                acc.online ? 'bg-[#22C55E]' : 'bg-[#94A3B8]'
                              }`}
                              aria-hidden="true"
                            />
                            <span className="font-display text-xs sm:text-sm font-bold text-[#111316] dark:text-white truncate">
                              {acc.username}
                            </span>
                            <span className="font-mono-num text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                              {acc.playerId}
                            </span>
                          </div>
                          <div className="pl-4 text-[11px] font-mono-num text-[#64748B] dark:text-[#94A3B8] flex flex-wrap gap-x-3 gap-y-0.5">
                            <span>{acc.online ? 'En línea' : `Visto ${formatRelativeTime(acc.lastSeenAt)}`}</span>
                            <span>{acc.friendCount} amigo(s)</span>
                            <span>{formatBytes(acc.approxBytes)}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isConfirming ? (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDeleteAccount(acc.playerId)}
                                className="px-2.5 py-1 chamfer-sm bg-[#DC2626] text-white font-mono-num text-[11px] font-bold cursor-pointer hover:bg-[#B91C1C] disabled:opacity-50"
                              >
                                {isBusy ? 'Borrando...' : 'Confirmar borrado'}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 chamfer-sm border border-[#CBD5E1] dark:border-[#334155] text-[11px] font-mono-num cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(acc.playerId)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 chamfer-sm border border-[#FCA5A5] dark:border-[#7F1D1D] text-[#DC2626] dark:text-[#F87171] hover:bg-[#DC2626] hover:text-white text-[11px] font-mono-num font-bold cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                              <span>Borrar</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </ChamferPanel>
      )}

      {/* SECTION 2: CARD & RARITY SELECTOR */}
      {serverReachable && (
        <ChamferPanel variant="light" cut="md" innerClassName="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 chamfer-sm bg-[#FFE600]/20 text-[#B45309] dark:text-[#FFE600] border border-[#FFE600]/50 flex items-center justify-center shrink-0 mt-0.5">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h4 className="font-display text-sm sm:text-base font-bold text-[#111316] dark:text-white">
                  Selector de cartas y rarezas
                </h4>
                <p className="text-xs text-[#525866] dark:text-[#94A3B8]">
                  Añade cualquier carta del catálogo con el acabado o rareza que elijas. Protegido por su propia clave en servidor.
                </p>
              </div>
            </div>
            {selectorToken && (
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-mono-num text-[#15803D] dark:text-[#4ADE80] inline-flex items-center gap-1">
                  <Unlock className="w-3 h-3" aria-hidden="true" />
                  {getExpiryLabel(selectorExpiresAt)}
                </span>
                <button
                  type="button"
                  onClick={() => void handleLock('selector')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 chamfer-sm border border-[#CBD5E1] dark:border-[#334155] text-xs font-mono-num font-bold hover:bg-[#111316] hover:text-white cursor-pointer transition-colors"
                >
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  <span>Bloquear</span>
                </button>
              </div>
            )}
          </div>

          {!selectorToken ? (
            <form
              onSubmit={(e) =>
                void handleAuthSubmit(
                  'selector',
                  selectorStatus.source === 'unset' ? 'setup' : 'unlock',
                  e
                )
              }
              className="p-3.5 chamfer-sm bg-[#F1F5F9] dark:bg-[#0D111A] border border-[#CBD5E1] dark:border-[#242C3A] space-y-3"
              autoComplete="off"
            >
              <div className="flex items-center gap-2 text-xs font-display font-bold text-[#111316] dark:text-white">
                <KeyRound className="w-3.5 h-3.5 text-[#D97706] dark:text-[#FFE600]" aria-hidden="true" />
                <span>
                  {selectorStatus.source === 'unset'
                    ? 'Configuración inicial: define la clave secreta del selector'
                    : 'Introduce la clave secreta del selector de cartas'}
                </span>
              </div>
              {selectorStatus.source === 'unset' && (
                <p className="text-[11px] text-[#525866] dark:text-[#94A3B8]">
                  Se almacena como hash seguro en el servidor y no se incluye en el juego (también puedes definir <code className="font-mono-num">FOLIO_DEV_SELECTOR_KEY</code> en Settings → Secrets).
                </p>
              )}
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="password"
                  value={selectorKeyInput}
                  onChange={(e) => setSelectorKeyInput(e.target.value)}
                  placeholder={
                    selectorStatus.source === 'unset' ? 'Nueva clave (mín. 8 caracteres)' : 'Clave del selector'
                  }
                  autoComplete="off"
                  data-testid="dev-selector-key-input"
                  className="flex-1 px-3 py-2 chamfer-sm bg-white dark:bg-[#161C28] border border-[#CBD5E1] dark:border-[#334155] text-sm text-[#111316] dark:text-white placeholder:text-[#94A3B8] focus:outline-none focus:border-[#FFE600]"
                />
                {selectorStatus.source === 'unset' && (
                  <input
                    type="password"
                    value={selectorKeyConfirm}
                    onChange={(e) => setSelectorKeyConfirm(e.target.value)}
                    placeholder="Repite la clave"
                    autoComplete="off"
                    className="flex-1 px-3 py-2 chamfer-sm bg-white dark:bg-[#161C28] border border-[#CBD5E1] dark:border-[#334155] text-sm text-[#111316] dark:text-white placeholder:text-[#94A3B8] focus:outline-none focus:border-[#FFE600]"
                  />
                )}
                <button
                  type="submit"
                  disabled={selectorAuthBusy}
                  data-testid="dev-selector-unlock-btn"
                  className="px-4 py-2 chamfer-sm bg-[#111316] dark:bg-[#FFE600] text-white dark:text-[#111316] font-display text-xs font-bold tracking-wide cursor-pointer hover:opacity-90 disabled:opacity-50 shrink-0"
                >
                  {selectorAuthBusy
                    ? 'Verificando...'
                    : selectorStatus.source === 'unset'
                    ? 'Guardar y abrir'
                    : 'Desbloquear'}
                </button>
              </div>
              {selectorError && (
                <p className="text-xs font-medium text-[#DC2626] dark:text-[#F87171]">{selectorError}</p>
              )}
            </form>
          ) : (
            <div className="space-y-4">
              {selectorError && (
                <p className="text-xs font-medium text-[#DC2626] dark:text-[#F87171]">{selectorError}</p>
              )}
              {selectorSuccess && (
                <p className="text-xs font-medium text-[#15803D] dark:text-[#4ADE80] inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{selectorSuccess}</span>
                </p>
              )}

              {/* Search & series filter */}
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" aria-hidden="true" />
                  <input
                    type="text"
                    value={cardQuery}
                    onChange={(e) => setCardQuery(e.target.value)}
                    placeholder="Buscar carta por nombre, ID, serie o código..."
                    className="w-full pl-8 pr-3 py-2 chamfer-sm bg-white dark:bg-[#0D111A] border border-[#CBD5E1] dark:border-[#334155] text-xs text-[#111316] dark:text-white placeholder:text-[#94A3B8] focus:outline-none focus:border-[#FFE600]"
                  />
                </div>
                <select
                  value={seriesFilter}
                  onChange={(e) => setSeriesFilter(e.target.value)}
                  className="px-3 py-2 chamfer-sm bg-white dark:bg-[#0D111A] border border-[#CBD5E1] dark:border-[#334155] text-xs font-medium text-[#111316] dark:text-white focus:outline-none focus:border-[#FFE600]"
                >
                  <option value="ALL">Todas las series</option>
                  {seriesOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {/* Card selection grid */}
              <div className="max-h-72 overflow-y-auto p-2 border border-[#CBD5E1] dark:border-[#242C3A] chamfer-sm bg-[#F8FAFC] dark:bg-[#0B0F17] grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2">
                {filteredCards.length === 0 ? (
                  <div className="col-span-full p-6 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Ninguna carta coincide con el filtro.
                  </div>
                ) : (
                  filteredCards.map((card) => {
                    const isSelected = card.id === selectedCardId;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => {
                          setSelectedCardId(card.id);
                          setSelectorSuccess('');
                          soundEngine.playUiSwitch('tab');
                        }}
                        className={`p-1.5 chamfer-sm border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#111316] bg-[#FFE600] text-[#111316]'
                            : 'border-[#DCE2EA] dark:border-[#242C3A] bg-white dark:bg-[#141A26] hover:border-[#FFE600]'
                        }`}
                      >
                        <div className="aspect-[2.5/3.5] overflow-hidden rounded-[2px] bg-[#0D1017]">
                          {card.imageUrl ? (
                            <img
                              src={card.imageUrl}
                              alt={card.title}
                              loading="lazy"
                              className="w-full h-full object-cover"
                              style={{ objectPosition: card.imagePosition ?? '50% 25%' }}
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[10px] font-mono-num text-[#94A3B8] p-1 text-center">
                              {card.setNumber}
                            </div>
                          )}
                        </div>
                        <div className="mt-1 text-[10px] font-display font-bold truncate">
                          {card.title}
                        </div>
                        <div className={`text-[9px] font-mono-num truncate ${isSelected ? 'text-[#111316]/80' : 'text-[#64748B] dark:text-[#94A3B8]'}`}>
                          {card.setNumber}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Selected card + finish + grant controls */}
              <div className="p-3.5 chamfer-sm bg-[#F1F5F9] dark:bg-[#0D111A] border border-[#CBD5E1] dark:border-[#242C3A] flex flex-col md:flex-row md:items-end gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {selectedCard?.imageUrl && (
                    <img
                      src={selectedCard.imageUrl}
                      alt={selectedCard.title}
                      className="w-12 h-16 object-cover rounded-[2px] border border-[#CBD5E1] dark:border-[#334155] shrink-0"
                      style={{ objectPosition: selectedCard.imagePosition ?? '50% 25%' }}
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono-num uppercase text-[#64748B] dark:text-[#94A3B8]">
                      Carta seleccionada
                    </div>
                    <div className="font-display text-sm font-bold text-[#111316] dark:text-white truncate">
                      {selectedCard?.title ?? '—'}
                    </div>
                    <div className="text-[11px] font-mono-num text-[#64748B] dark:text-[#94A3B8] truncate">
                      {selectedCard?.series} · {selectedCard?.setNumber}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-end gap-2">
                  <div>
                    <label className="block text-[10px] font-mono-num uppercase text-[#64748B] dark:text-[#94A3B8] mb-1">
                      Acabado / Rareza
                    </label>
                    <select
                      value={selectedFinishId}
                      onChange={(e) => setSelectedFinishId(e.target.value as FinishId)}
                      data-testid="dev-finish-select"
                      className="px-3 py-2 chamfer-sm bg-white dark:bg-[#161C28] border border-[#CBD5E1] dark:border-[#334155] text-xs font-medium text-[#111316] dark:text-white focus:outline-none focus:border-[#FFE600]"
                    >
                      {TIER_ORDER.map((tier) => (
                        <optgroup key={tier} label={tier}>
                          {FINISHES.filter((f) => f.tier === tier).map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.name} ({f.tier})
                            </option>
                          ))}
                        </optgroup>
                      ))}
                      <optgroup label="Secretas / Evento">
                        {SECRET_FINISHES.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name} ({f.tier})
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono-num uppercase text-[#64748B] dark:text-[#94A3B8] mb-1">
                      Cantidad
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={grantCount}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        setGrantCount(Number.isFinite(n) ? Math.max(1, Math.min(10, Math.round(n))) : 1);
                      }}
                      className="w-16 px-2.5 py-2 chamfer-sm bg-white dark:bg-[#161C28] border border-[#CBD5E1] dark:border-[#334155] text-xs font-mono-num font-bold text-[#111316] dark:text-white focus:outline-none focus:border-[#FFE600]"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={grantBusy || !selectedCard}
                    onClick={() => void handleAuthorizeAndGrant()}
                    data-testid="dev-grant-card-btn"
                    className="inline-flex items-center gap-1.5 px-4 py-2 chamfer-sm bg-[#FFE600] hover:brightness-105 text-[#111316] border border-[#111316] font-display text-xs font-bold tracking-wide cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{grantBusy ? 'Validando...' : `Añadir (${selectedFinish.tier})`}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </ChamferPanel>
      )}
    </div>
  );
}
