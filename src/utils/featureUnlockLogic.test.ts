import assert from 'node:assert/strict';
import test from 'node:test';
import { BALATRO_CARDS, POKEMON_CARDS } from '../data/catalog';
import {
  loadLocalState,
  normalizeCollectorState,
  saveLocalState,
} from '../services/storageService';
import type { CollectorState } from '../types/cards';
import {
  FEATURE_UNLOCK_REGISTRY,
  getPendingFeatureUnlocks,
  isPlayerFreeForUnlock,
  markFeatureUnlockSeen,
  type FeatureUnlockSpec,
} from './featureUnlockLogic';
import { createCardInstance, createInitialCollectorState } from './gameLogic';

function makeFreeCtx() {
  return {
    entered: true,
    isPackOpening: false,
    isJimboOpen: false,
    hasInspectingCard: false,
    wildcardOpen: false,
    creditsOpen: false,
    saveLoadOpen: false,
    hasActiveHelpSection: false,
    isTutorialFullscreen: false,
    isDaglatroMusicPromptPending: false,
  };
}

test('initial starter state has no pending feature unlocks', () => {
  const initial = createInitialCollectorState();
  assert.deepEqual(getPendingFeatureUnlocks(initial), []);
});

test('unlocking Arena PKM and DAGlatro queues each feature once until marked seen', () => {
  const base = createInitialCollectorState();
  const sixPkm = POKEMON_CARDS.slice(0, 6).map((c) =>
    createCardInstance(c.id, 'matte', () => 0.25)
  );
  const balatroCard = createCardInstance(BALATRO_CARDS[0].id, 'holo', () => 0.4);

  const unlockedBoth: CollectorState = {
    ...base,
    cards: [...base.cards, ...sixPkm, balatroCard],
    balatroUnlocked: true,
    packsOpenedByType: { balatro: 1 },
  };

  const pending = getPendingFeatureUnlocks(unlockedBoth);
  assert.deepEqual(
    pending.map((p) => p.label),
    ['Arena PKM', 'DAGlatro']
  );

  const afterArena = markFeatureUnlockSeen(unlockedBoth, 'pokemon-arena');
  assert.deepEqual(
    getPendingFeatureUnlocks(afterArena).map((p) => p.label),
    ['DAGlatro']
  );

  const afterBoth = markFeatureUnlockSeen(afterArena, 'daglatro');
  assert.deepEqual(getPendingFeatureUnlocks(afterBoth), []);
});

test('pre-update accounts that already unlocked Arena PKM / DAGlatro see each animation once and never again', () => {
  const store = new Map<string, string>();
  const prevLocal = (globalThis as { localStorage?: Storage }).localStorage;

  (globalThis as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (k) => store.get(k) ?? null,
    key: (i) => Array.from(store.keys())[i] ?? null,
    removeItem: (k) => {
      store.delete(k);
    },
    setItem: (k, v) => {
      store.set(k, String(v));
    },
  };

  try {
    const base = createInitialCollectorState();
    const sixPkm = POKEMON_CARDS.slice(0, 6).map((c) =>
      createCardInstance(c.id, 'matte', () => 0.2)
    );
    const balatroCard = createCardInstance(BALATRO_CARDS[0].id, 'holo', () => 0.35);

    // Simulate pre-update localStorage JSON where seenFeatureUnlocks did not exist yet
    const preUpdateRaw: Record<string, unknown> = {
      ...base,
      cards: [...base.cards, ...sixPkm, balatroCard],
      balatroUnlocked: true,
      packsOpenedByType: { balatro: 3 },
      arenaTutorialCompleted: true,
      daglatroTutorialCompleted: true,
    };
    delete preUpdateRaw.seenFeatureUnlocks;
    store.set('folio_collector_state_v1', JSON.stringify(preUpdateRaw));

    const loadedBefore = loadLocalState();
    assert.deepEqual(loadedBefore.seenFeatureUnlocks, []);
    assert.deepEqual(
      getPendingFeatureUnlocks(loadedBefore).map((s) => s.id),
      ['pokemon-arena', 'daglatro']
    );

    // Accept Arena PKM and persist
    const afterFirstAccept = normalizeCollectorState(
      markFeatureUnlockSeen(loadedBefore, 'pokemon-arena')
    );
    saveLocalState(afterFirstAccept);

    const reloadedMid = loadLocalState();
    assert.deepEqual(
      getPendingFeatureUnlocks(reloadedMid).map((s) => s.id),
      ['daglatro']
    );

    // Accept DAGlatro and persist
    const afterSecondAccept = normalizeCollectorState(
      markFeatureUnlockSeen(reloadedMid, 'daglatro')
    );
    saveLocalState(afterSecondAccept);

    // Subsequent loads never show either animation again
    const reloadedFinal = loadLocalState();
    assert.deepEqual(reloadedFinal.seenFeatureUnlocks, ['pokemon-arena', 'daglatro']);
    assert.deepEqual(getPendingFeatureUnlocks(reloadedFinal), []);
  } finally {
    if (prevLocal === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as { localStorage: Storage }).localStorage = prevLocal;
    }
  }
});

test('custom future features integrate cleanly into getPendingFeatureUnlocks', () => {
  const customRegistry: FeatureUnlockSpec[] = [
    ...FEATURE_UNLOCK_REGISTRY,
    {
      id: 'future-mode',
      label: 'Torneo Cósmico',
      isUnlocked: (s) => s.coins >= 1000,
    },
  ];
  const richState: CollectorState = {
    ...createInitialCollectorState(),
    coins: 1500,
  };
  const pending = getPendingFeatureUnlocks(richState, customRegistry);
  assert.deepEqual(
    pending.map((p) => p.id),
    ['future-mode']
  );
});

test('isPlayerFreeForUnlock requires player to be entered and free of overlays/packs', () => {
  assert.equal(isPlayerFreeForUnlock(makeFreeCtx()), true);
  assert.equal(isPlayerFreeForUnlock({ ...makeFreeCtx(), entered: false }), false);
  assert.equal(isPlayerFreeForUnlock({ ...makeFreeCtx(), isPackOpening: true }), false);
  assert.equal(isPlayerFreeForUnlock({ ...makeFreeCtx(), isJimboOpen: true }), false);
  assert.equal(isPlayerFreeForUnlock({ ...makeFreeCtx(), hasInspectingCard: true }), false);
  assert.equal(isPlayerFreeForUnlock({ ...makeFreeCtx(), wildcardOpen: true }), false);
  assert.equal(isPlayerFreeForUnlock({ ...makeFreeCtx(), saveLoadOpen: true }), false);
  assert.equal(isPlayerFreeForUnlock({ ...makeFreeCtx(), hasActiveHelpSection: true }), false);
  assert.equal(isPlayerFreeForUnlock({ ...makeFreeCtx(), isTutorialFullscreen: true }), false);
  assert.equal(
    isPlayerFreeForUnlock({ ...makeFreeCtx(), isDaglatroMusicPromptPending: true }),
    false
  );
});
