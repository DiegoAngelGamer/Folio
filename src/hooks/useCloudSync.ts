import { useCallback, useEffect, useRef, useState } from 'react';
import { CloudSyncClient } from '../services/cloudSyncClient';
import {
  captureCloudSocialBundle,
  loadCloudSyncMeta,
  loadCloudUndoBackup,
  restoreCloudSocialBundle,
  saveCloudSyncMeta,
  saveCloudUndoBackup,
  type CloudUndoBackupRecord,
  type StoredCloudSyncMeta,
} from '../services/storageService';
import {
  buildCloudSaveSummary,
  computeLocalContentHash,
  createClientSessionId,
  deriveCloudKeys,
  detectDefaultDeviceLabel,
  encodeCloudVault,
  evaluateSessionLock,
  evaluateSyncDecision,
  extractAccountKeyFromHash,
  generateAccountKey,
  normalizeAccountKey,
  SESSION_HEARTBEAT_MS,
  type CloudSaveSummary,
  type CloudSessionLockResolved,
  type CloudVaultMetaResolved,
} from '../utils/cloudSyncLogic';
import type { FullGameSavePayload } from '../utils/saveCodec';

export type CloudSyncStatus =
  | 'unlinked'
  | 'connecting'
  | 'synced'
  | 'syncing'
  | 'offline'
  | 'other_active'
  | 'kicked'
  | 'conflict'
  | 'error';

export interface CloudConflictState {
  remoteMeta: CloudVaultMetaResolved;
  localSummary: CloudSaveSummary;
  localHash: string;
}

export interface UseCloudSyncOptions {
  enabled: boolean;
  onCaptureSaveData: () => FullGameSavePayload;
  onRestoreSaveData: (payload: FullGameSavePayload) => void;
  onSocialIdentityRestored?: () => void;
  onToast?: (msg: string) => void;
  saveVersionKey: string;
}

export interface CloudSyncController {
  status: CloudSyncStatus;
  accountKey: string | null;
  deviceLabel: string;
  autoSync: boolean;
  lastSyncedRev: number;
  lastSyncedAt: number;
  errorMessage: string;
  connectedRelays: number;
  otherSession: CloudSessionLockResolved | null;
  conflict: CloudConflictState | null;
  undoBackup: CloudUndoBackupRecord | null;
  pendingHashAccountKey: string | null;
  createCloudAccount: () => Promise<boolean>;
  loginWithAccountKey: (rawKey: string) => Promise<boolean>;
  confirmPendingHashLogin: () => Promise<boolean>;
  dismissPendingHashLogin: () => void;
  takeOverSession: () => Promise<void>;
  continueOffline: () => void;
  reconnectCloud: () => Promise<void>;
  resolveConflictUseCloud: () => Promise<void>;
  resolveConflictUseLocal: () => Promise<void>;
  syncNow: () => Promise<void>;
  forcePushLocal: () => Promise<void>;
  forcePullCloud: () => Promise<void>;
  restoreUndoBackup: () => void;
  clearUndoBackup: () => void;
  setDeviceLabel: (label: string) => void;
  setAutoSync: (enabled: boolean) => void;
  logout: (options?: { wipeLocal?: boolean }) => Promise<void>;
  onResetAllDataCallback?: () => void;
}

export function useCloudSync(options: UseCloudSyncOptions): CloudSyncController {
  const {
    enabled,
    onCaptureSaveData,
    onRestoreSaveData,
    onSocialIdentityRestored,
    onToast,
    saveVersionKey,
  } = options;

  const [meta, setMeta] = useState<StoredCloudSyncMeta | null>(() => loadCloudSyncMeta());
  const [status, setStatus] = useState<CloudSyncStatus>(() =>
    loadCloudSyncMeta() ? 'connecting' : 'unlinked'
  );
  const [errorMessage, setErrorMessage] = useState('');
  const [connectedRelays, setConnectedRelays] = useState(0);
  const [otherSession, setOtherSession] = useState<CloudSessionLockResolved | null>(null);
  const [conflict, setConflict] = useState<CloudConflictState | null>(null);
  const [undoBackup, setUndoBackup] = useState<CloudUndoBackupRecord | null>(() =>
    loadCloudUndoBackup()
  );
  const [pendingHashAccountKey, setPendingHashAccountKey] = useState<string | null>(null);

  const sessionIdRef = useRef<string>(createClientSessionId());
  const lockSeqRef = useRef<number>(1);
  const clientRef = useRef<CloudSyncClient | null>(null);
  const metaRef = useRef<StoredCloudSyncMeta | null>(meta);
  metaRef.current = meta;
  const statusRef = useRef<CloudSyncStatus>(status);
  statusRef.current = status;
  const captureRef = useRef(onCaptureSaveData);
  captureRef.current = onCaptureSaveData;
  const restoreRef = useRef(onRestoreSaveData);
  restoreRef.current = onRestoreSaveData;
  const socialRestoreRef = useRef(onSocialIdentityRestored);
  socialRestoreRef.current = onSocialIdentityRestored;
  const toastRef = useRef(onToast);
  toastRef.current = onToast;
  const pushInFlightRef = useRef(false);
  const autoSaveTimerRef = useRef<number>(0);
  const heartbeatTimerRef = useRef<number>(0);
  const initialConnectDoneRef = useRef(false);
  const suppressAutoSaveUntilRef = useRef(0);
  const lastRemoteMetaRef = useRef<CloudVaultMetaResolved | null>(null);

  const persistMeta = useCallback((next: StoredCloudSyncMeta | null) => {
    metaRef.current = next;
    setMeta(next);
    saveCloudSyncMeta(next);
  }, []);

  const stopHeartbeat = useCallback(() => {
    if (heartbeatTimerRef.current) {
      window.clearInterval(heartbeatTimerRef.current);
      heartbeatTimerRef.current = 0;
    }
  }, []);

  const destroyClient = useCallback(() => {
    stopHeartbeat();
    if (clientRef.current) {
      clientRef.current.dispose();
      clientRef.current = null;
    }
    setConnectedRelays(0);
  }, [stopHeartbeat]);

  const startHeartbeat = useCallback(() => {
    stopHeartbeat();
    heartbeatTimerRef.current = window.setInterval(() => {
      const m = metaRef.current;
      const client = clientRef.current;
      if (!m || !client) return;
      if (statusRef.current !== 'synced' && statusRef.current !== 'syncing') return;
      client.ensureConnected();
      void client.publishLock({
        sessionId: sessionIdRef.current,
        deviceLabel: m.deviceLabel,
        seq: lockSeqRef.current,
        online: true,
        signalType: 'session_heartbeat',
      });
    }, SESSION_HEARTBEAT_MS);
  }, [stopHeartbeat]);

  const createClient = useCallback(() => {
    destroyClient();
    const client = new CloudSyncClient({
      onRelayConnectedChange: (count) => {
        setConnectedRelays(count);
      },
      onRemoteLockSignal: (lock, signalType) => {
        if (signalType === 'release') {
          setOtherSession((prev) => (prev?.sessionId === lock.sessionId ? null : prev));
          return;
        }
        const currentStatus = statusRef.current;
        if (signalType === 'takeover') {
          if (lock.seq >= lockSeqRef.current) {
            lockSeqRef.current = lock.seq + 1;
            stopHeartbeat();
            setOtherSession(lock);
            setStatus('kicked');
            toastRef.current?.(`Sesión trasladada a ${lock.deviceLabel}. Guardado pausado aquí.`);
          }
          return;
        }
        if (currentStatus === 'synced' || currentStatus === 'syncing') {
          // Another active tab/device appeared while we hold the lock
          if (lock.seq > lockSeqRef.current) {
            lockSeqRef.current = lock.seq + 1;
            stopHeartbeat();
            setOtherSession(lock);
            setStatus('kicked');
            toastRef.current?.(`Otra sesión (${lock.deviceLabel}) tomó el control de la cuenta.`);
          }
        } else if (currentStatus === 'other_active') {
          setOtherSession(lock);
        }
      },
      onRemoteCloudUpdated: (ev) => {
        if (ev.rev > (metaRef.current?.lastSyncedRev ?? 0)) {
          lastRemoteMetaRef.current = lastRemoteMetaRef.current
            ? { ...lastRemoteMetaRef.current, rev: ev.rev, contentHash: ev.contentHash }
            : null;
        }
      },
    });
    clientRef.current = client;
    return client;
  }, [destroyClient, stopHeartbeat]);

  const buildLocalSummaryAndHash = useCallback(async () => {
    const payload = captureRef.current();
    const social = captureCloudSocialBundle();
    const hash = await computeLocalContentHash(payload, social);
    const m = metaRef.current;
    const summary = buildCloudSaveSummary(payload, social, {
      updatedAt: Date.now(),
      deviceLabel: m?.deviceLabel || detectDefaultDeviceLabel(),
      revision: m?.lastSyncedRev || 0,
    });
    return { payload, social, hash, summary };
  }, []);

  const uploadLocalSnapshot = useCallback(
    async (baseRev: number, nextRev: number, silent = false): Promise<boolean> => {
      const m = metaRef.current;
      const client = clientRef.current;
      if (!m || !client) return false;
      if (pushInFlightRef.current) return false;
      pushInFlightRef.current = true;
      if (!silent) {
        setStatus('syncing');
        setErrorMessage('');
      }
      try {
        const keys = await deriveCloudKeys(m.accountKey);
        const { payload, social } = await buildLocalSummaryAndHash();
        const updatedAt = Date.now();
        const encoded = await encodeCloudVault(
          payload,
          social,
          { deviceLabel: m.deviceLabel, revision: nextRev, updatedAt },
          keys.aesKey
        );
        await client.uploadVault({
          encoded,
          baseRev,
          nextRev,
          sessionId: sessionIdRef.current,
          updatedAt,
        });
        persistMeta({
          ...m,
          lastSyncedRev: nextRev,
          lastSyncedHash: encoded.contentHash,
          lastSyncedAt: updatedAt,
          lastKnownLocalHash: encoded.contentHash,
        });
        setConflict(null);
        setStatus('synced');
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Error al subir datos a la nube.';
        setErrorMessage(msg);
        if (!silent) setStatus('error');
        return false;
      } finally {
        pushInFlightRef.current = false;
      }
    },
    [buildLocalSummaryAndHash, persistMeta]
  );

  const downloadAndApplyRemote = useCallback(
    async (remoteMeta: CloudVaultMetaResolved, saveBackup = true): Promise<boolean> => {
      const m = metaRef.current;
      const client = clientRef.current;
      if (!m || !client) return false;
      setStatus('syncing');
      setErrorMessage('');
      try {
        if (saveBackup) {
          const prevPayload = captureRef.current();
          const prevSocial = captureCloudSocialBundle();
          const backup: CloudUndoBackupRecord = {
            savedAt: Date.now(),
            label: m.deviceLabel,
            payload: prevPayload,
            social: prevSocial,
          };
          saveCloudUndoBackup(backup);
          setUndoBackup(backup);
        }
        const decoded = await client.downloadVault(remoteMeta);
        suppressAutoSaveUntilRef.current = Date.now() + 4_000;
        restoreCloudSocialBundle(decoded.social);
        restoreRef.current(decoded.payload);
        socialRestoreRef.current?.();

        persistMeta({
          ...m,
          lastSyncedRev: remoteMeta.rev,
          lastSyncedHash: decoded.contentHash,
          lastSyncedAt: Date.now(),
          lastKnownLocalHash: decoded.contentHash,
        });
        setConflict(null);
        setStatus('synced');
        toastRef.current?.(`Progreso cargado desde ${remoteMeta.deviceLabel}.`);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'No se pudo descargar la copia de la nube.';
        setErrorMessage(msg);
        setStatus('error');
        return false;
      }
    },
    [persistMeta]
  );

  const evaluateAndCompleteConnection = useCallback(
    async (accountKey: string, opts?: { forceTakeover?: boolean; isNewAccount?: boolean }) => {
      const currentMeta = metaRef.current;
      const deviceLabel = currentMeta?.deviceLabel || detectDefaultDeviceLabel();
      const baseMeta: StoredCloudSyncMeta = currentMeta && currentMeta.accountKey === accountKey
        ? currentMeta
        : {
            accountKey,
            deviceLabel,
            autoSync: true,
            lastSyncedRev: 0,
            lastSyncedHash: '',
            lastSyncedAt: 0,
            lastKnownLocalHash: '',
          };
      persistMeta(baseMeta);
      setStatus('connecting');
      setErrorMessage('');

      const client = createClient();
      const connected = await client.connect(accountKey, sessionIdRef.current);
      if (connected === 0) {
        setStatus('offline');
        setErrorMessage('Sin conexión con los servidores de sincronización. Tus cambios siguen seguros localmente.');
        return false;
      }

      if (opts?.isNewAccount) {
        lockSeqRef.current = 1;
        await client.publishLock({
          sessionId: sessionIdRef.current,
          deviceLabel: baseMeta.deviceLabel,
          seq: lockSeqRef.current,
          online: true,
          signalType: 'session_hello',
        });
        startHeartbeat();
        const ok = await uploadLocalSnapshot(0, 1, false);
        if (ok) {
          toastRef.current?.('Cuenta en la nube creada y sincronizada.');
        }
        return ok;
      }

      const { meta: remoteMeta, lock: remoteLock } = await client.fetchRemoteState();
      lastRemoteMetaRef.current = remoteMeta;

      const lockState = evaluateSessionLock(remoteLock, sessionIdRef.current, Date.now());
      if (lockState === 'other_active' && remoteLock && !opts?.forceTakeover) {
        setOtherSession(remoteLock);
        setStatus('other_active');
        return false;
      }

      lockSeqRef.current = Math.max(lockSeqRef.current, (remoteLock?.seq ?? 0) + 1);
      await client.publishLock({
        sessionId: sessionIdRef.current,
        deviceLabel: baseMeta.deviceLabel,
        seq: lockSeqRef.current,
        online: true,
        signalType: opts?.forceTakeover ? 'session_takeover' : 'session_hello',
      });
      setOtherSession(null);
      startHeartbeat();

      const { hash: localHash, summary: localSummary } = await buildLocalSummaryAndHash();
      const decision = evaluateSyncDecision({
        localBaseRev: baseMeta.lastSyncedRev,
        localContentHash: localHash,
        localLastSyncedHash: baseMeta.lastSyncedHash,
        remoteMeta,
      });

      if (decision === 'no_remote') {
        return await uploadLocalSnapshot(0, 1, false);
      }

      if (decision === 'in_sync' && remoteMeta) {
        persistMeta({
          ...baseMeta,
          lastSyncedRev: remoteMeta.rev,
          lastSyncedHash: remoteMeta.contentHash,
          lastSyncedAt: Date.now(),
          lastKnownLocalHash: localHash,
        });
        setStatus('synced');
        setConflict(null);
        return true;
      }

      if (decision === 'local_newer' && remoteMeta) {
        return await uploadLocalSnapshot(remoteMeta.rev, remoteMeta.rev + 1, false);
      }

      if (decision === 'remote_newer' && remoteMeta) {
        return await downloadAndApplyRemote(remoteMeta, true);
      }

      if (decision === 'conflict' && remoteMeta) {
        setConflict({ remoteMeta, localSummary, localHash });
        setStatus('conflict');
        return false;
      }

      setStatus('synced');
      return true;
    },
    [
      buildLocalSummaryAndHash,
      createClient,
      downloadAndApplyRemote,
      persistMeta,
      startHeartbeat,
      uploadLocalSnapshot,
    ]
  );

  // Detect magic login link hash (#cuenta=FOLIO-...) once on launch
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const keyFromHash = extractAccountKeyFromHash(window.location.hash);
    if (!keyFromHash) return;
    // Strip secret from URL immediately so it never lingers in browser history/screenshots
    try {
      const cleanUrl = `${window.location.pathname}${window.location.search}`;
      window.history.replaceState(null, '', cleanUrl);
    } catch {
      // ignore
    }
    setPendingHashAccountKey(keyFromHash);
  }, []);

  // Auto-connect linked account on launch
  useEffect(() => {
    if (!enabled) return;
    if (initialConnectDoneRef.current) return;
    initialConnectDoneRef.current = true;
    const stored = loadCloudSyncMeta();
    if (!stored) {
      setStatus('unlinked');
      return;
    }
    void evaluateAndCompleteConnection(stored.accountKey);
  }, [enabled, evaluateAndCompleteConnection]);

  // Release lock cleanly on pagehide / flush local save if dirty
  useEffect(() => {
    const onPageHide = () => {
      const m = metaRef.current;
      const client = clientRef.current;
      if (!m || !client) return;
      if (statusRef.current === 'synced' || statusRef.current === 'syncing') {
        void client.publishLock({
          sessionId: sessionIdRef.current,
          deviceLabel: m.deviceLabel,
          seq: lockSeqRef.current,
          online: false,
          signalType: 'session_release',
        });
      }
    };
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      destroyClient();
    };
  }, [destroyClient]);

  // Debounced auto-save whenever gameplay state changes while synced
  useEffect(() => {
    const m = metaRef.current;
    if (!enabled || !m || !m.autoSync) return;
    if (status !== 'synced') return;
    if (Date.now() < suppressAutoSaveUntilRef.current) return;

    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = window.setTimeout(() => {
      const cur = metaRef.current;
      if (!cur || !cur.autoSync || statusRef.current !== 'synced') return;
      void (async () => {
        const { hash } = await buildLocalSummaryAndHash();
        if (hash === cur.lastSyncedHash) return;
        const nextRev = (cur.lastSyncedRev || 0) + 1;
        await uploadLocalSnapshot(cur.lastSyncedRev || 0, nextRev, true);
      })();
    }, 5_000);

    return () => {
      if (autoSaveTimerRef.current) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = 0;
      }
    };
  }, [enabled, saveVersionKey, status, buildLocalSummaryAndHash, uploadLocalSnapshot]);

  const createCloudAccount = useCallback(async (): Promise<boolean> => {
    const key = generateAccountKey();
    return await evaluateAndCompleteConnection(key, { isNewAccount: true });
  }, [evaluateAndCompleteConnection]);

  const loginWithAccountKey = useCallback(
    async (rawKey: string): Promise<boolean> => {
      const norm = normalizeAccountKey(rawKey);
      if (!norm) {
        setErrorMessage('Formato inválido. Debe ser FOLIO-XXXX-XXXX-XXXX-XXXX-XXXX.');
        return false;
      }
      setErrorMessage('');
      return await evaluateAndCompleteConnection(norm);
    },
    [evaluateAndCompleteConnection]
  );

  const confirmPendingHashLogin = useCallback(async (): Promise<boolean> => {
    const key = pendingHashAccountKey;
    setPendingHashAccountKey(null);
    if (!key) return false;
    return await evaluateAndCompleteConnection(key);
  }, [pendingHashAccountKey, evaluateAndCompleteConnection]);

  const dismissPendingHashLogin = useCallback(() => {
    setPendingHashAccountKey(null);
  }, []);

  const takeOverSession = useCallback(async () => {
    const m = metaRef.current;
    if (!m) return;
    await evaluateAndCompleteConnection(m.accountKey, { forceTakeover: true });
  }, [evaluateAndCompleteConnection]);

  const continueOffline = useCallback(() => {
    stopHeartbeat();
    setConflict(null);
    setOtherSession(null);
    setStatus('offline');
    toastRef.current?.('Modo sin conexión activo. Tu sesión remota no ha sido tocada.');
  }, [stopHeartbeat]);

  const reconnectCloud = useCallback(async () => {
    const m = metaRef.current;
    if (!m) return;
    await evaluateAndCompleteConnection(m.accountKey);
  }, [evaluateAndCompleteConnection]);

  const resolveConflictUseCloud = useCallback(async () => {
    const c = conflict;
    if (!c) return;
    await downloadAndApplyRemote(c.remoteMeta, true);
  }, [conflict, downloadAndApplyRemote]);

  const resolveConflictUseLocal = useCallback(async () => {
    const c = conflict;
    if (!c) return;
    const nextRev = c.remoteMeta.rev + 1;
    const ok = await uploadLocalSnapshot(c.remoteMeta.rev, nextRev, false);
    if (ok) {
      toastRef.current?.('Tu copia local ahora es la versión principal en la nube.');
    }
  }, [conflict, uploadLocalSnapshot]);

  const syncNow = useCallback(async () => {
    const m = metaRef.current;
    if (!m) return;
    await evaluateAndCompleteConnection(m.accountKey);
  }, [evaluateAndCompleteConnection]);

  const forcePushLocal = useCallback(async () => {
    const m = metaRef.current;
    const client = clientRef.current;
    if (!m || !client) return;
    const { meta: remote } = await client.fetchRemoteState();
    const baseRev = remote?.rev ?? m.lastSyncedRev ?? 0;
    const ok = await uploadLocalSnapshot(baseRev, baseRev + 1, false);
    if (ok) toastRef.current?.('Copia local subida a la nube.');
  }, [uploadLocalSnapshot]);

  const forcePullCloud = useCallback(async () => {
    const client = clientRef.current;
    if (!client) return;
    const { meta: remote } = await client.fetchRemoteState();
    if (!remote) {
      toastRef.current?.('No hay ninguna copia en la nube todavía.');
      return;
    }
    await downloadAndApplyRemote(remote, true);
  }, [downloadAndApplyRemote]);

  const restoreUndoBackup = useCallback(() => {
    const b = undoBackup ?? loadCloudUndoBackup();
    if (!b) return;
    suppressAutoSaveUntilRef.current = Date.now() + 4_000;
    restoreCloudSocialBundle(b.social);
    restoreRef.current(b.payload);
    socialRestoreRef.current?.();
    saveCloudUndoBackup(null);
    setUndoBackup(null);
    toastRef.current?.('Respaldo local previo restaurado.');
  }, [undoBackup]);

  const clearUndoBackup = useCallback(() => {
    saveCloudUndoBackup(null);
    setUndoBackup(null);
  }, []);

  const setDeviceLabel = useCallback(
    (label: string) => {
      const m = metaRef.current;
      if (!m) return;
      const clean = label.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 40) || detectDefaultDeviceLabel();
      persistMeta({ ...m, deviceLabel: clean });
    },
    [persistMeta]
  );

  const setAutoSync = useCallback(
    (next: boolean) => {
      const m = metaRef.current;
      if (!m) return;
      persistMeta({ ...m, autoSync: next });
    },
    [persistMeta]
  );

  const logout = useCallback(
    async (_opts?: { wipeLocal?: boolean }) => {
      const m = metaRef.current;
      const client = clientRef.current;
      if (m && client && (statusRef.current === 'synced' || statusRef.current === 'syncing')) {
        try {
          await client.publishLock({
            sessionId: sessionIdRef.current,
            deviceLabel: m.deviceLabel,
            seq: lockSeqRef.current,
            online: false,
            signalType: 'session_release',
          });
        } catch {
          // ignore
        }
      }
      destroyClient();
      persistMeta(null);
      setConflict(null);
      setOtherSession(null);
      setErrorMessage('');
      setStatus('unlinked');
      toastRef.current?.('Sesión en la nube desconectada en este dispositivo.');
    },
    [destroyClient, persistMeta]
  );

  return {
    status,
    accountKey: meta?.accountKey ?? null,
    deviceLabel: meta?.deviceLabel ?? detectDefaultDeviceLabel(),
    autoSync: meta?.autoSync ?? true,
    lastSyncedRev: meta?.lastSyncedRev ?? 0,
    lastSyncedAt: meta?.lastSyncedAt ?? 0,
    errorMessage,
    connectedRelays,
    otherSession,
    conflict,
    undoBackup,
    pendingHashAccountKey,
    createCloudAccount,
    loginWithAccountKey,
    confirmPendingHashLogin,
    dismissPendingHashLogin,
    takeOverSession,
    continueOffline,
    reconnectCloud,
    resolveConflictUseCloud,
    resolveConflictUseLocal,
    syncNow,
    forcePushLocal,
    forcePullCloud,
    restoreUndoBackup,
    clearUndoBackup,
    setDeviceLabel,
    setAutoSync,
    logout,
  };
}
