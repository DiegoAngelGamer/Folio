import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  or,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type { CollectorState, OwnedCardInstance, TradeOffer } from '../types/cards';
import { migrateAlbumSlots } from '../utils/bookLogic';
import { createCardInstance, createInitialCollectorState, generateTradeCode } from '../utils/gameLogic';

const LOCAL_STATE_KEY = 'folio_collector_state_v1';
const LOCAL_TRADES_KEY = 'folio_local_trades_v1';
const THEME_MODE_KEY = 'folio_theme_mode_v1';
const EXPEDITION_STATE_KEY = 'folio_expedition_state_v1';

export type ThemeMode = 'light' | 'dark';

export function loadThemeMode(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_MODE_KEY);
    return raw === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveThemeMode(mode: ThemeMode): void {
  try {
    localStorage.setItem(THEME_MODE_KEY, mode);
  } catch {
    // Ignore storage issues
  }
}

export function loadExpeditionState<T>(createFallback: () => T): T {
  try {
    const raw = localStorage.getItem(EXPEDITION_STATE_KEY);
    if (!raw) {
      const initial = createFallback();
      saveExpeditionState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<T> | null;
    if (!parsed || typeof parsed !== 'object') {
      const initial = createFallback();
      saveExpeditionState(initial);
      return initial;
    }
    return { ...createFallback(), ...parsed };
  } catch {
    return createFallback();
  }
}

export function saveExpeditionState<T>(expState: T): void {
  try {
    localStorage.setItem(EXPEDITION_STATE_KEY, JSON.stringify(expState));
  } catch {
    // Ignore storage issues
  }
}

export function loadLocalState(): CollectorState {
  try {
    const raw = localStorage.getItem(LOCAL_STATE_KEY);
    if (!raw) {
      const initial = createInitialCollectorState();
      saveLocalState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<CollectorState>;
    const fallback = createInitialCollectorState();
    const resolvedCards = Array.isArray(parsed.cards) ? parsed.cards : fallback.cards;
    const rawSlots =
      parsed.albumSlots && typeof parsed.albumSlots === 'object'
        ? parsed.albumSlots
        : fallback.albumSlots;
    return {
      ...fallback,
      ...parsed,
      cards: resolvedCards,
      albumSlots: migrateAlbumSlots(rawSlots, resolvedCards),
      showcaseSlots: Array.isArray(parsed.showcaseSlots) ? parsed.showcaseSlots : fallback.showcaseSlots,
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
      claimedAchievements: Array.isArray(parsed.claimedAchievements) ? parsed.claimedAchievements : [],
      claimedBookRewards: Array.isArray(parsed.claimedBookRewards) ? parsed.claimedBookRewards : [],
      deepInspectUsed: Boolean(parsed.deepInspectUsed),
      tokensFound: typeof parsed.tokensFound === 'number' ? parsed.tokensFound : 0,
      wildcardFinishesTested: Array.isArray(parsed.wildcardFinishesTested) ? parsed.wildcardFinishesTested : [],
    };
  } catch {
    return createInitialCollectorState();
  }
}

export function saveLocalState(state: CollectorState): void {
  try {
    localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues in restricted environments
  }
}

function getDemoPartnerTrade(): TradeOffer {
  const card = createCardInstance('xb-mythra', 'starlight', () => 0.44);
  card.serial = 19;
  return {
    code: 'XENO24',
    creatorId: 'demo_partner_alrest',
    creatorName: 'Coleccionista Alrest',
    offeredCard: card,
    desiredNote: 'Acepto cualquier carta de tu colección',
    status: 'open',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isLocalDemo: true,
  };
}

export function loadLocalTrades(): TradeOffer[] {
  try {
    const raw = localStorage.getItem(LOCAL_TRADES_KEY);
    const list: TradeOffer[] = raw ? JSON.parse(raw) : [];
    const hasDemo = list.some((t) => t.code === 'XENO24');
    if (!hasDemo) {
      const seeded = [getDemoPartnerTrade(), ...list];
      localStorage.setItem(LOCAL_TRADES_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return list;
  } catch {
    return [getDemoPartnerTrade()];
  }
}

export function saveLocalTrades(trades: TradeOffer[]): void {
  try {
    localStorage.setItem(LOCAL_TRADES_KEY, JSON.stringify(trades));
  } catch {
    // Ignore
  }
}

export async function syncOrLoadCloudProfile(
  uid: string,
  displayName: string,
  localFallback: CollectorState
): Promise<CollectorState> {
  const userPath = `users/${uid}`;
  const cardsPath = `users/${uid}/cards`;
  try {
    const userRef = doc(db, 'users', uid);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) {
      const batch = writeBatch(db);
      batch.set(userRef, {
        uid,
        displayName: displayName.slice(0, 48) || 'Coleccionista',
        coins: localFallback.coins,
        packsOpened: localFallback.packsOpened,
        tradesCompleted: localFallback.tradesCompleted,
        duplicatesSold: localFallback.duplicatesSold,
        dailyStreak: localFallback.dailyStreak,
        lastDailyClaim: localFallback.lastDailyClaim || '',
        unlockedAchievements: localFallback.unlockedAchievements.slice(0, 64),
        claimedAchievements: localFallback.claimedAchievements.slice(0, 64),
        claimedBookRewards: localFallback.claimedBookRewards.slice(0, 64),
        albumSlots: localFallback.albumSlots,
        showcaseSlots: localFallback.showcaseSlots.slice(0, 6),
        updatedAt: serverTimestamp(),
      });
      for (const c of localFallback.cards.slice(0, 80)) {
        const cardRef = doc(db, 'users', uid, 'cards', c.instanceId);
        batch.set(cardRef, {
          ...c,
          ownerId: uid,
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
      return localFallback;
    }

    const data = userSnap.data();
    const cardsQuery = query(collection(db, 'users', uid, 'cards'), limit(250));
    const cardsSnap = await getDocs(cardsQuery);
    const cloudCards: OwnedCardInstance[] = cardsSnap.docs.map((d) => {
      const cd = d.data();
      return {
        instanceId: String(cd.instanceId),
        cardId: String(cd.cardId),
        finishId: cd.finishId,
        serial: Number(cd.serial),
        pulledAt: String(cd.pulledAt),
      };
    });

    return {
      coins: Number(data.coins ?? 0),
      packsOpened: Number(data.packsOpened ?? 0),
      tradesCompleted: Number(data.tradesCompleted ?? 0),
      duplicatesSold: Number(data.duplicatesSold ?? 0),
      dailyStreak: Number(data.dailyStreak ?? 0),
      lastDailyClaim: String(data.lastDailyClaim ?? ''),
      cards: cloudCards,
      albumSlots: migrateAlbumSlots(data.albumSlots as Record<string, string>, cloudCards),
      showcaseSlots: Array.isArray(data.showcaseSlots) ? data.showcaseSlots : [],
      unlockedAchievements: Array.isArray(data.unlockedAchievements) ? data.unlockedAchievements : [],
      claimedAchievements: Array.isArray(data.claimedAchievements) ? data.claimedAchievements : [],
      claimedBookRewards: Array.isArray(data.claimedBookRewards) ? data.claimedBookRewards : [],
      inspectedWildcard: localFallback.inspectedWildcard ?? false,
      deepInspectUsed: localFallback.deepInspectUsed ?? false,
      tokensFound: localFallback.tokensFound ?? 0,
      wildcardFinishesTested: localFallback.wildcardFinishesTested ?? [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${userPath} | ${cardsPath}`);
  }
}

export async function persistCloudProfileUpdate(uid: string, displayName: string, state: CollectorState): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: displayName.slice(0, 48) || 'Coleccionista',
      coins: state.coins,
      packsOpened: state.packsOpened,
      tradesCompleted: state.tradesCompleted,
      duplicatesSold: state.duplicatesSold,
      dailyStreak: state.dailyStreak,
      lastDailyClaim: state.lastDailyClaim || '',
      unlockedAchievements: state.unlockedAchievements.slice(0, 64),
      claimedAchievements: state.claimedAchievements.slice(0, 64),
      claimedBookRewards: state.claimedBookRewards.slice(0, 64),
      albumSlots: state.albumSlots,
      showcaseSlots: state.showcaseSlots.slice(0, 6),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function persistCloudAddedCards(uid: string, cards: OwnedCardInstance[]): Promise<void> {
  const path = `users/${uid}/cards`;
  try {
    const batch = writeBatch(db);
    for (const c of cards) {
      batch.set(doc(db, 'users', uid, 'cards', c.instanceId), {
        instanceId: c.instanceId,
        ownerId: uid,
        cardId: c.cardId,
        finishId: c.finishId,
        serial: c.serial,
        pulledAt: c.pulledAt,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function persistCloudDeletedCards(uid: string, instanceIds: string[]): Promise<void> {
  const path = `users/${uid}/cards`;
  try {
    if (instanceIds.length === 1) {
      await deleteDoc(doc(db, 'users', uid, 'cards', instanceIds[0]));
      return;
    }
    const batch = writeBatch(db);
    for (const id of instanceIds) {
      batch.delete(doc(db, 'users', uid, 'cards', id));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCloudTrade(
  uid: string,
  creatorName: string,
  offeredCard: OwnedCardInstance,
  desiredNote: string
): Promise<TradeOffer> {
  const code = generateTradeCode();
  const path = `trades/${code}`;
  try {
    const payload = {
      code,
      creatorId: uid,
      creatorName: creatorName.slice(0, 48) || 'Coleccionista',
      offeredCard: {
        instanceId: offeredCard.instanceId,
        cardId: offeredCard.cardId,
        finishId: offeredCard.finishId,
        serial: offeredCard.serial,
        pulledAt: offeredCard.pulledAt,
      },
      desiredNote: desiredNote.slice(0, 80),
      status: 'open' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'trades', code), payload);
    return {
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function lookupCloudTrade(code: string): Promise<TradeOffer | null> {
  const cleanCode = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{6,8}$/.test(cleanCode)) return null;
  const path = `trades/${cleanCode}`;
  try {
    const snap = await getDoc(doc(db, 'trades', cleanCode));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      code: String(d.code),
      creatorId: String(d.creatorId),
      creatorName: String(d.creatorName),
      offeredCard: d.offeredCard,
      desiredNote: d.desiredNote,
      status: d.status,
      responderId: d.responderId,
      responderName: d.responderName,
      responderCard: d.responderCard,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function completeCloudTrade(
  code: string,
  responderId: string,
  responderName: string,
  responderCard: OwnedCardInstance
): Promise<void> {
  const path = `trades/${code}`;
  try {
    await updateDoc(doc(db, 'trades', code), {
      status: 'completed',
      responderId,
      responderName: responderName.slice(0, 48) || 'Coleccionista',
      responderCard: {
        instanceId: responderCard.instanceId,
        cardId: responderCard.cardId,
        finishId: responderCard.finishId,
        serial: responderCard.serial,
        pulledAt: responderCard.pulledAt,
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelCloudTrade(code: string): Promise<void> {
  const path = `trades/${code}`;
  try {
    await updateDoc(doc(db, 'trades', code), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function claimCloudTrade(code: string): Promise<void> {
  const path = `trades/${code}`;
  try {
    await updateDoc(doc(db, 'trades', code), {
      status: 'claimed',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserTrades(
  uid: string,
  onTrades: (trades: TradeOffer[]) => void
): Unsubscribe {
  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    return () => {};
  }
  const path = 'trades';
  const q = query(
    collection(db, 'trades'),
    or(where('creatorId', '==', uid), where('responderId', '==', uid)),
    limit(25)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: TradeOffer[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          code: String(data.code),
          creatorId: String(data.creatorId),
          creatorName: String(data.creatorName),
          offeredCard: data.offeredCard,
          desiredNote: data.desiredNote,
          status: data.status,
          responderId: data.responderId,
          responderName: data.responderName,
          responderCard: data.responderCard,
        };
      });
      onTrades(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}
