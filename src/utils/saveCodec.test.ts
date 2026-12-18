import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACHIEVEMENTS,
  ALL_COLLECTIBLE_CARDS,
  BALATRO_CARDS,
  WILDCARD_CARD,
} from '../data/catalog';
import { FINISHES, PACKS } from '../data/finishes';
import {
  ALL_JOKER_SPECS,
  BOOSTER_PACK_SPECS,
  VOUCHERS,
} from '../data/daglatroCatalog';
import {
  captureAllGameSaveData,
  normalizeCollectorState,
  restoreAllGameSaveData,
} from '../services/storageService';
import type { CollectorState, OwnedCardInstance } from '../types/cards';
import {
  createDefaultDaglatroProfile,
  createNewRun,
  playHand,
  sanitizeDaglatroRun,
  selectBlindToPlay,
  type DaglatroRunState,
} from './daglatroEngine';
import { createInitialExpeditionState, type ExpeditionBoardState } from './expeditionLogic';
import { getPendingFeatureUnlocks, markFeatureUnlockSeen } from './featureUnlockLogic';
import {
  createInitialCollectorState,
  isBalatroContentUnlocked,
  isDaglatroUnlocked,
} from './gameLogic';
import { ARENA_CUPS, isPokemonArenaUnlocked } from './pokemonArenaLogic';
import {
  createMaxUnlockedSavePayload,
  decodeEncryptedSave,
  deserializeSavePayloadBinary,
  encodeEncryptedSave,
  inspectEncryptedSaveHeader,
  SaveCodecError,
  serializeSavePayloadBinary,
  serializeSavePayloadBinaryV1,
  type FullGameSavePayload,
} from './saveCodec';

function buildMinimalSavePayload(): FullGameSavePayload {
  const collector = createInitialCollectorState();
  const expedition = createInitialExpeditionState();
  const daglatroProfile = createDefaultDaglatroProfile();
  return {
    collector,
    expedition,
    daglatroProfile,
    daglatroRun: null,
    seenAlerts: { marketIds: [], fusionIds: [] },
    seenHelpSections: [],
    tradeDisplayName: 'Coleccionista',
    themeMode: 'light',
    performanceMode: false,
  };
}

function buildHeavyEndgameSavePayload(): FullGameSavePayload {
  const baseTime = Date.UTC(2026, 5, 10, 14, 30, 0);
  const cards: OwnedCardInstance[] = [];
  for (let i = 0; i < 220; i++) {
    const def = ALL_COLLECTIBLE_CARDS[i % ALL_COLLECTIBLE_CARDS.length];
    const finish = FINISHES[i % FINISHES.length];
    const tsOffset = i * 425;
    cards.push({
      instanceId: `c_${(baseTime + tsOffset).toString(36)}_${String(i).padStart(4, '0')}`,
      cardId: i === 219 ? WILDCARD_CARD.id : def.id,
      finishId: finish.id,
      serial: (i * 37) % 9999 + 1,
      pulledAt:
        i === 5
          ? 'custom-legacy-date'
          : new Date(baseTime + tsOffset).toISOString(),
    });
  }

  const albumSlots: Record<string, string> = {};
  for (let i = 0; i < 60; i++) {
    albumSlots[cards[i].cardId] = cards[i].instanceId;
  }
  albumSlots['custom-orphan-slot'] = 'orphan-inst-id';

  const showcaseSlots = [
    `${cards[0].instanceId}:toploader`,
    `${cards[1].instanceId}:onetouch`,
    `${cards[2].instanceId}:toploader`,
    `${cards[3].instanceId}:onetouch`,
    `${cards[4].instanceId}:toploader`,
    'custom-showcase-id:onetouch',
  ];

  const collector: CollectorState = {
    coins: 48250,
    packsOpened: 134,
    packsOpenedByType: Object.fromEntries(
      PACKS.map((p, idx) => [p.id, idx * 3 + 2])
    ),
    tradesCompleted: 19,
    duplicatesSold: 312,
    dailyStreak: 14,
    lastDailyClaim: '2026-06-10',
    cards,
    albumSlots,
    showcaseSlots,
    unlockedAchievements: ACHIEVEMENTS.slice(0, 28).map((a) => a.id),
    claimedAchievements: ACHIEVEMENTS.slice(0, 22).map((a) => a.id),
    claimedBookRewards: ['cat:xb2-aegis', 'series:xenoblade-2', 'cat:bal-common-1'],
    inspectedWildcard: true,
    deepInspectUsed: true,
    tokensFound: 27,
    wildcardFinishesTested: FINISHES.slice(0, 12).map((f) => f.id),
    inspectorLightFlickered: true,
    forensicModeUsed: true,
    inspectorFlipFidgetUsed: false,
    expeditionsCompleted: 17,
    fusionsCompleted: 9,
    prodigiousFusionsCompleted: 2,
    grantedMilestoneCards: ['prod-frontier-2029'],
    arenaWins: 11,
    arenaTowerRecord: 8,
    arenaClaimedCups: ['copa-kanto-151', 'copa-eeveelution'],
    arenaTutorialCompleted: true,
    daglatroTutorialCompleted: true,
    daglatroMusicPromptSeen: true,
    daglatroMusicEnabled: true,
    jimboBalatroIntroSeen: true,
    balatroUnlocked: true,
    jimboBaselinePacks: 18,
    unlockedBalatroJokerIds: BALATRO_CARDS.slice(0, 45).map((b) => b.id),
    marketLockedKeys: [
      `${cards[10].cardId}::${cards[10].finishId}`,
      `${cards[11].cardId}::${cards[11].finishId}`,
      'custom-key::weird-finish',
    ],
    daglatroStats: {
      runsWon: 3,
      folioWins: 1,
      highestAnte: 10,
      bestHandScore: 1_250_000,
      bossesDefeated: 12,
      planetsUsed: 15,
      tarotsUsed: 22,
      glassBroken: 5,
      blindsSkipped: 11,
      maxMoney: 140,
      wheelNopes: 4,
      royalFlushPlayed: 1,
      secretHandsPlayed: 1,
      noDiscardBossWins: 2,
      thinDeckWins: 1,
      crossoverJokerWins: 1,
      fullHouseMadWins: 1,
      highCardWins: 0,
      flushWins: 1,
      pairWins: 0,
    },
  };

  const expedition: ExpeditionBoardState = {
    missionIds: ['free-perimeter', 'req-xb2', 'req-ddlc'],
    expiresAt: baseTime + 720_000,
    activeExpedition: {
      missionId: 'req-xb2',
      cardInstanceIds: [cards[12].instanceId, cards[13].instanceId, cards[14].instanceId],
      startedAt: baseTime,
      endsAt: baseTime + 300_000,
      rewardCoins: 505,
    },
    completedCount: 17,
  };

  // Build an authentic active DAGlatro run with jokers, editions, consumables, scoring events, shop
  const unlockedJokerIds = BALATRO_CARDS.slice(0, 50).map((b) => b.id);
  let run: DaglatroRunState = selectBlindToPlay(createNewRun(() => 0.25), () => 0.25);
  run.jokers = [
    {
      instanceId: 'jk_1',
      jokerId: 'bal-001-joker',
      edition: 'polychrome',
      bonusChips: 50,
      bonusMult: 4,
      xMult: 1.5,
      sellBonus: 2,
      counter: 3,
      roundsLeft: null,
      handsLeft: null,
      targetSuit: 'Hearts',
      targetRank: 14,
      targetHand: 'Flush',
      disabledForHand: false,
      faceDown: false,
      midasTriggeredThisRound: false,
    },
    {
      instanceId: 'jk_2',
      jokerId: 'bal-150-perkeo',
      edition: 'negative',
      bonusChips: 0,
      bonusMult: 0,
      xMult: 1,
      sellBonus: 5,
      counter: 0,
      roundsLeft: 2,
      handsLeft: 4,
      targetSuit: 'Spades',
      targetRank: 13,
      targetHand: 'Pair',
      disabledForHand: false,
      faceDown: false,
      midasTriggeredThisRound: true,
    },
  ];
  run.consumables = [
    { instanceId: 'con_1', kind: 'planet', planetId: 'jupiter', sellBonus: 1, negativeCopy: true },
    { instanceId: 'con_2', kind: 'tarot', tarotId: 'the-wheel-of-fortune', sellBonus: 0 },
    { instanceId: 'con_3', kind: 'spectral', spectralId: 'aura', sellBonus: 0 },
  ];
  run.vouchers = ['overstock', 'crystal-ball', 'magic-trick'];
  run.activeVoucherId = 'overstock-plus';
  run.ectoplasmUses = 1;
  run.bossRerollsUsedThisAnte = 1;
  run.glassDestroyedCount = 2;
  run.hand[0] = { ...run.hand[0], edition: 'foil', extraChips: 30, enhancement: 'glass', seal: 'red' };
  run.hand[1] = { ...run.hand[1], edition: 'holographic', faceDown: true, enhancement: 'steel', seal: 'blue' };
  run.deck[0] = { ...run.deck[0], enhancement: 'gold', seal: 'purple' };
  run.deck[1] = { ...run.deck[1], enhancement: 'stone', seal: 'gold' };
  run = playHand(run, [run.hand[0].id, run.hand[1].id], () => 0.5).run;
  run.shopOffers = [
    { offerId: 'off_1', kind: 'joker', jokerId: 'bal-002-greedy-joker', edition: 'foil', cost: 7, sold: false },
    { offerId: 'off_2', kind: 'planet', planetId: 'earth', cost: 3, sold: true },
    { offerId: 'off_3', kind: 'tarot', tarotId: 'the-fool', cost: 3, sold: false },
    {
      offerId: 'off_4',
      kind: 'playing_card',
      card: { id: 'c_shop_1', suit: 'Hearts', rank: 14, extraChips: 0, edition: 'polychrome', enhancement: 'lucky', seal: 'gold' },
      cost: 6,
      sold: false,
    },
  ];
  run.openedBooster = {
    packId: 'spectral-normal',
    picksRemaining: 1,
    options: [
      { optionId: 'opt_1', kind: 'joker', jokerId: 'bal-004-wrathful-joker', edition: 'holographic' },
      { optionId: 'opt_2', kind: 'tarot', tarotId: 'the-hermit' },
      { optionId: 'opt_3', kind: 'spectral', spectralId: 'deja-vu' },
      {
        optionId: 'opt_4',
        kind: 'playing_card',
        card: { id: 'c_std_1', suit: 'Clubs', rank: 13, extraChips: 0, enhancement: 'wild', seal: 'red' },
      },
    ],
    packHand: [run.deck[0], run.deck[1]],
  };
  run.cashOut = {
    blindName: 'Small Blind',
    blindReward: 3,
    remainingHands: 3,
    handsBonus: 3,
    interestEarned: 4,
    interestCap: 5,
    jokerPayouts: [{ name: 'Golden Joker', amount: 4 }],
    totalEarned: 14,
    baseCoinsEarned: 400,
    baseCoinsCredited: false,
  };
  run.lastConsumableUsed = { kind: 'tarot', id: 'the-wheel-of-fortune' };
  run.planetsUsedCount = 2;
  run.uniquePlanetsUsed = ['jupiter', 'saturn'];

  return {
    collector,
    expedition,
    daglatroProfile: {
      discoveredJokerIds: unlockedJokerIds.slice(0, 20),
      runsPlayed: 9,
      runsWon: 3,
      bestScore: 245_600,
      highestAnte: 8,
    },
    daglatroRun: run,
    seenAlerts: {
      marketIds: [cards[0].instanceId, cards[5].instanceId],
      fusionIds: [cards[1].instanceId],
    },
    seenHelpSections: ['packs', 'collection', 'album', 'daglatro'],
    tradeDisplayName: 'Águila Real · Ñ',
    themeMode: 'dark',
    performanceMode: true,
  };
}

test('minimal save compresses to tiny compact lines and round-trips losslessly', async () => {
  const original = buildMinimalSavePayload();
  const binary = serializeSavePayloadBinary(original);
  const direct = deserializeSavePayloadBinary(binary);
  assert.deepEqual(direct, original);

  const encoded = await encodeEncryptedSave(original);
  assert.ok(encoded.code.startsWith('FOLIO1:'));
  assert.equal(encoded.requiresPassphrase, false);
  assert.ok(encoded.lineCount <= 6, `Expected <= 6 lines for minimal save, got ${encoded.lineCount}`);

  const decoded = await decodeEncryptedSave(encoded.code);
  assert.deepEqual(decoded, original);
});

test('massive endgame save (220 cards + full active DAGlatro run) round-trips 100% losslessly with high compression', async () => {
  const original = buildHeavyEndgameSavePayload();
  const rawJsonBytes = new TextEncoder().encode(JSON.stringify(original)).byteLength;

  const encoded = await encodeEncryptedSave(original);
  assert.ok(
    encoded.compressedBytes < rawJsonBytes * 0.25,
    `Expected >75% compression over JSON (${rawJsonBytes} B -> ${encoded.compressedBytes} B)`
  );

  // Also test copy-paste resilience with arbitrary whitespace/spaces
  const noisy = encoded.code
    .split('\n')
    .map((line, idx) => (idx % 2 === 0 ? `  ${line}  ` : line))
    .join('\r\n\n');

  const decoded = await decodeEncryptedSave(noisy);
  assert.deepEqual(decoded, original);
});

test('encryption uses fresh salt & IV per export and supports custom passphrase protection', async () => {
  const payload = buildMinimalSavePayload();

  const a = await encodeEncryptedSave(payload);
  const b = await encodeEncryptedSave(payload);
  assert.notEqual(a.code, b.code, 'Same save must encrypt to distinct ciphertexts each time');

  const protectedSave = await encodeEncryptedSave(payload, 'mi-clave-secreta-2026');
  assert.equal(protectedSave.requiresPassphrase, true);

  const header = inspectEncryptedSaveHeader(protectedSave.code);
  assert.equal(header.requiresPassphrase, true);

  await assert.rejects(
    () => decodeEncryptedSave(protectedSave.code, ''),
    (err: unknown) => err instanceof SaveCodecError && err.code === 'PASSPHRASE_REQUIRED'
  );

  await assert.rejects(
    () => decodeEncryptedSave(protectedSave.code, 'clave-incorrecta'),
    (err: unknown) => err instanceof SaveCodecError && err.code === 'INVALID_KEY_OR_CORRUPT'
  );

  const unlocked = await decodeEncryptedSave(protectedSave.code, 'mi-clave-secreta-2026');
  assert.deepEqual(unlocked, payload);
});

test('AES-GCM authentication rejects tampered, truncated, or malformed save codes', async () => {
  const payload = buildMinimalSavePayload();
  const encoded = await encodeEncryptedSave(payload);

  // Flip one character near the end (ciphertext / GCM tag)
  const chars = encoded.code.replace(/\s+/g, '').split('');
  const targetIdx = chars.length - 4;
  chars[targetIdx] = chars[targetIdx] === 'A' ? 'B' : 'A';
  const tampered = chars.join('');

  await assert.rejects(
    () => decodeEncryptedSave(tampered),
    (err: unknown) => err instanceof SaveCodecError && err.code === 'INVALID_KEY_OR_CORRUPT'
  );

  await assert.rejects(
    () => decodeEncryptedSave('NOT_A_FOLIO_CODE'),
    (err: unknown) => err instanceof SaveCodecError && err.code === 'INVALID_FORMAT'
  );

  await assert.rejects(
    () => decodeEncryptedSave('FOLIO1:short'),
    (err: unknown) => err instanceof SaveCodecError && err.code === 'INVALID_FORMAT'
  );
});

test('restoreAllGameSaveData and captureAllGameSaveData preserve every localStorage domain cleanly', async () => {
  const store = new Map<string, string>();
  const sess = new Map<string, string>();

  const prevLocal = (globalThis as { localStorage?: Storage }).localStorage;
  const prevSess = (globalThis as { sessionStorage?: Storage }).sessionStorage;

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
  (globalThis as { sessionStorage: Storage }).sessionStorage = {
    get length() {
      return sess.size;
    },
    clear: () => sess.clear(),
    getItem: (k) => sess.get(k) ?? null,
    key: (i) => Array.from(sess.keys())[i] ?? null,
    removeItem: (k) => {
      sess.delete(k);
    },
    setItem: (k, v) => {
      sess.set(k, String(v));
    },
  };

  try {
    const heavy = buildHeavyEndgameSavePayload();
    const restoredHeavy = restoreAllGameSaveData(heavy);
    const capturedHeavy = captureAllGameSaveData();
    assert.deepEqual(capturedHeavy, restoredHeavy);
    assert.equal(capturedHeavy.collector.cards.length, heavy.collector.cards.length);
    assert.equal(
      capturedHeavy.collector.albumSlots[heavy.collector.cards[0].cardId],
      heavy.collector.cards[0].instanceId
    );
    assert.deepEqual(capturedHeavy.expedition, heavy.expedition);
    assert.deepEqual(capturedHeavy.daglatroProfile, heavy.daglatroProfile);
    assert.deepEqual(capturedHeavy.daglatroRun, heavy.daglatroRun);
    assert.deepEqual(capturedHeavy.seenAlerts, heavy.seenAlerts);
    assert.deepEqual(capturedHeavy.seenHelpSections, heavy.seenHelpSections);
    assert.equal(capturedHeavy.tradeDisplayName, heavy.tradeDisplayName);
    assert.equal(capturedHeavy.themeMode, 'dark');
    assert.equal(capturedHeavy.performanceMode, true);
    assert.ok(store.has('folio_daglatro_run_v1'));

    // Restoring a save with daglatroRun === null clears existing run key
    const minimal = buildMinimalSavePayload();
    restoreAllGameSaveData(minimal);
    assert.equal(store.has('folio_daglatro_run_v1'), false);
    const capturedMin = captureAllGameSaveData();
    assert.equal(capturedMin.daglatroRun, null);
    assert.equal(capturedMin.themeMode, 'light');
    assert.equal(capturedMin.performanceMode, false);
  } finally {
    if (prevLocal === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as { localStorage: Storage }).localStorage = prevLocal;
    }
    if (prevSess === undefined) {
      delete (globalThis as { sessionStorage?: Storage }).sessionStorage;
    } else {
      (globalThis as { sessionStorage: Storage }).sessionStorage = prevSess;
    }
  }
});

test('Folio mode DAGlatro runs with Umamusume/Warframe Jokers, Ablaze edition, and Skip Tags round-trip losslessly', async () => {
  const base = buildHeavyEndgameSavePayload();
  const folioRun = createNewRun(() => 0.35, 'folio');
  folioRun.phase = 'blind_select';
  folioRun.ante = 3;
  folioRun.anteTags = {
    small: { tagId: 'orbital', orbitalHandName: 'Flush' },
    big: { tagId: 'investment' },
  };
  folioRun.pendingTags = [
    { uid: 'tg_1', tagId: 'double' },
    { uid: 'tg_2', tagId: 'negative' },
  ];
  folioRun.queuedFreePackIds = ['arcana-mega'];
  folioRun.boosterReturnPhase = 'blind_select';
  folioRun.extraVoucherIds = ['overstock-plus'];
  folioRun.juggleHandSizeBonus = 3;
  folioRun.blindsSkippedCount = 2;
  folioRun.totalDiscardsUnused = 7;
  folioRun.jokers = [
    {
      ...base.daglatroRun!.jokers[0],
      instanceId: 'jk_uma_1',
      jokerId: 'uma-eishin-flash',
      edition: 'polychrome',
      xMult: 1.45,
    },
    {
      ...base.daglatroRun!.jokers[0],
      instanceId: 'jk_wf_1',
      jokerId: 'wf-ember-prime',
      edition: 'ablaze',
      xMult: 1,
    },
  ];
  folioRun.deck[0] = { ...folioRun.deck[0], edition: 'ablaze' };
  folioRun.shopPacks = [
    { slotId: 'sp_0', packId: 'warframe-mega', cost: 9, opened: false },
    { slotId: 'sp_1', packId: 'umamusume-mega', cost: 9, opened: true },
  ];
  folioRun.openedBooster = {
    packId: 'warframe-mega',
    picksRemaining: 2,
    options: [
      { optionId: 'opt_wf_1', kind: 'joker', jokerId: 'wf-excalibur-umbra', edition: 'foil' },
      { optionId: 'opt_wf_2', kind: 'joker', jokerId: 'wf-uriel', edition: 'ablaze' },
    ],
  };

  const payload: FullGameSavePayload = {
    ...base,
    daglatroRun: folioRun,
  };

  const encoded = await encodeEncryptedSave(payload);
  const decoded = await decodeEncryptedSave(encoded.code);
  assert.deepEqual(decoded.daglatroRun, folioRun);
  assert.equal(decoded.daglatroRun?.mode, 'folio');
  assert.equal(decoded.daglatroRun?.phase, 'blind_select');
  assert.equal(decoded.daglatroRun?.jokers[1].jokerId, 'wf-ember-prime');
  assert.equal(decoded.daglatroRun?.jokers[1].edition, 'ablaze');
  assert.equal(decoded.daglatroRun?.shopPacks[0].packId, 'warframe-mega');
  assert.deepEqual(decoded.daglatroRun?.pendingTags, folioRun.pendingTags);
  assert.deepEqual(decoded.daglatroRun?.extraVoucherIds, ['overstock-plus']);
});

test('backward compatibility: legacy V1 encrypted saves and V1 binaries decode accurately', async () => {
  const original = buildHeavyEndgameSavePayload();
  // Legacy V1 only had LEGACY_V1_ARENA_CUP_IDS; verify V1 encrypted save decodes cleanly
  const v1Encoded = await encodeEncryptedSave(original, '', 1);
  const header = inspectEncryptedSaveHeader(v1Encoded.code);
  assert.equal(header.version, 1);

  const decodedFromV1 = await decodeEncryptedSave(v1Encoded.code);
  assert.equal(decodedFromV1.collector.coins, original.collector.coins);
  assert.equal(decodedFromV1.collector.cards.length, original.collector.cards.length);
  assert.deepEqual(decodedFromV1.daglatroRun, original.daglatroRun);

  // Even raw V1 binary with trailing extra bytes from an update does not break
  const v1Bin = serializeSavePayloadBinaryV1(original);
  const withTrailing = new Uint8Array(v1Bin.length + 5);
  withTrailing.set(v1Bin, 0);
  withTrailing.set([99, 1, 2, 3, 4], v1Bin.length);
  const decodedWithTrailing = deserializeSavePayloadBinary(withTrailing);
  assert.equal(decodedWithTrailing.collector.coins, original.collector.coins);
});

test('forward/update resilience: unknown TLV sections, extra fields, and removed card/finish/joker IDs survive cleanly', async () => {
  const base = buildHeavyEndgameSavePayload();
  // Inject future/removed IDs and custom future fields
  const modded: FullGameSavePayload = {
    ...base,
    collector: {
      ...base.collector,
      seenFeatureUnlocks: ['pokemon-arena', 'future-feature-xyz'],
      cards: [
        ...base.collector.cards,
        {
          instanceId: 'removed_card_inst',
          cardId: 'card-from-removed-expansion',
          finishId: 'matte',
          serial: 1,
          pulledAt: new Date().toISOString(),
        },
        {
          instanceId: 'future_finish_inst',
          cardId: 'gen-monolito',
          finishId: 'hyper-omega-foil-v99' as unknown as CollectorState['cards'][number]['finishId'],
          serial: 2,
          pulledAt: new Date().toISOString(),
        },
      ],
    },
    daglatroRun: {
      ...base.daglatroRun!,
      jokers: [
        ...base.daglatroRun!.jokers,
        {
          ...base.daglatroRun!.jokers[0],
          instanceId: 'jk_removed',
          jokerId: 'future-or-removed-joker-999',
        },
      ],
    },
  };

  // Append an unknown future TLV section (id=99) to the V2 binary stream
  const v2Bin = serializeSavePayloadBinary(modded);
  const extended = new Uint8Array(v2Bin.length + 7);
  extended.set(v2Bin, 0);
  extended[v2Bin.length] = 99; // unknown TLV section id
  extended[v2Bin.length + 1] = 5; // payload length 5 bytes
  extended.set([10, 20, 30, 40, 50], v2Bin.length + 2);

  const decoded = deserializeSavePayloadBinary(extended);
  assert.deepEqual(decoded.collector.seenFeatureUnlocks, ['pokemon-arena', 'future-feature-xyz']);

  // Normalization & sanitization clean up invalid cards/finishes/jokers safely so UI never crashes
  const normalizedCollector = normalizeCollectorState(decoded.collector);
  assert.equal(
    normalizedCollector.cards.some((c) => c.cardId === 'card-from-removed-expansion'),
    false
  );
  const repairedCard = normalizedCollector.cards.find((c) => c.instanceId === 'future_finish_inst');
  assert.ok(repairedCard);
  assert.equal(repairedCard.finishId, 'matte');

  const sanitizedRun = sanitizeDaglatroRun(decoded.daglatroRun);
  assert.ok(sanitizedRun);
  assert.equal(
    sanitizedRun.jokers.some((j) => j.jokerId === 'future-or-removed-joker-999'),
    false
  );
  assert.equal(sanitizedRun.jokers.length, base.daglatroRun!.jokers.length);
});

test('createMaxUnlockedSavePayload (ecatamente) unlocks all cards, finishes, cups, achievements, Arena PKM and DAGlatro', async () => {
  const maxPayload = createMaxUnlockedSavePayload();
  const normalized = normalizeCollectorState(maxPayload.collector);

  // Every collectible card + wildcard is owned
  const ownedIds = new Set(normalized.cards.map((c) => c.cardId));
  for (const def of [...ALL_COLLECTIBLE_CARDS, WILDCARD_CARD]) {
    assert.ok(ownedIds.has(def.id), `Missing card ${def.id} in max unlock payload`);
  }

  // Every finish is owned & tested
  const ownedFinishes = new Set(normalized.cards.map((c) => c.finishId));
  assert.equal(ownedFinishes.size, FINISHES.length);
  assert.equal(normalized.wildcardFinishesTested?.length, FINISHES.length);

  // Every achievement, cup, Balatro joker, and DAGlatro joker is unlocked
  assert.equal(normalized.unlockedAchievements.length, ACHIEVEMENTS.length);
  assert.equal(normalized.claimedAchievements.length, ACHIEVEMENTS.length);
  assert.equal(normalized.arenaClaimedCups?.length, ARENA_CUPS.length);
  assert.equal(normalized.unlockedBalatroJokerIds?.length, BALATRO_CARDS.length);
  assert.equal(maxPayload.daglatroProfile.discoveredJokerIds.length, ALL_JOKER_SPECS.length);
  assert.equal(isBalatroContentUnlocked(normalized), true);
  assert.equal(isPokemonArenaUnlocked(normalized.cards), true);
  assert.equal(isDaglatroUnlocked(normalized), true);

  // Must also round-trip losslessly through V2 encryption
  assert.ok(BOOSTER_PACK_SPECS.length > 0 && VOUCHERS.length > 0);
  const encoded = await encodeEncryptedSave(maxPayload);
  const decoded = await decodeEncryptedSave(encoded.code);
  assert.equal(decoded.collector.cards.length, maxPayload.collector.cards.length);
  assert.equal(decoded.collector.coins, 999_999);
});

test('pre-update V1 save with Arena PKM and DAGlatro already unlocked triggers each unlock animation once, then persists in V2', async () => {
  const preUpdatePayload = buildHeavyEndgameSavePayload();
  delete preUpdatePayload.collector.seenFeatureUnlocks;

  // Legacy V1 save does not carry seenFeatureUnlocks
  const v1Save = await encodeEncryptedSave(preUpdatePayload, '', 1);
  const decodedV1 = await decodeEncryptedSave(v1Save.code);
  const normalizedV1 = normalizeCollectorState(decodedV1.collector);
  assert.equal(isPokemonArenaUnlocked(normalizedV1.cards), true);
  assert.equal(isDaglatroUnlocked(normalizedV1), true);
  assert.deepEqual(
    getPendingFeatureUnlocks(normalizedV1).map((s) => s.id),
    ['pokemon-arena', 'daglatro']
  );

  // After user accepts both animations, V2 export/import remembers them forever
  let seenState = markFeatureUnlockSeen(normalizedV1, 'pokemon-arena');
  seenState = markFeatureUnlockSeen(seenState, 'daglatro');
  const v2Save = await encodeEncryptedSave({
    ...decodedV1,
    collector: seenState,
  });
  const decodedV2 = await decodeEncryptedSave(v2Save.code);
  const normalizedV2 = normalizeCollectorState(decodedV2.collector);
  assert.deepEqual(getPendingFeatureUnlocks(normalizedV2), []);
});

test('Oro Macizo cards and DAGlatro secret hands & planets (Planet X, Ceres, Eris) round-trip losslessly', async () => {
  const base = buildHeavyEndgameSavePayload();
  const goldCard: OwnedCardInstance = {
    instanceId: 'gold_inst_1',
    cardId: 'xb-pyra',
    finishId: 'oro-macizo',
    serial: 777,
    pulledAt: new Date(Date.UTC(2026, 11, 16, 12, 0, 0)).toISOString(),
  };

  const secretRun = structuredClone(base.daglatroRun!);
  secretRun.handLevels['Five of a Kind'].timesPlayed = 2;
  secretRun.handLevels['Five of a Kind'].level = 3;
  secretRun.handLevels['Flush House'].timesPlayed = 1;
  secretRun.handLevels['Flush House'].level = 2;
  secretRun.handLevels['Flush Five'].timesPlayed = 3;
  secretRun.handLevels['Flush Five'].level = 4;
  secretRun.consumables = [
    { instanceId: 'c_px', kind: 'planet', planetId: 'planet-x', sellBonus: 0 },
    { instanceId: 'c_cer', kind: 'planet', planetId: 'ceres', sellBonus: 0 },
    { instanceId: 'c_eri', kind: 'planet', planetId: 'eris', sellBonus: 0 },
  ];
  secretRun.shopOffers = [
    { offerId: 'off_eri', kind: 'planet', planetId: 'eris', cost: 3, sold: false },
  ];

  const payload: FullGameSavePayload = {
    ...base,
    collector: {
      ...base.collector,
      cards: [...base.collector.cards, goldCard],
    },
    daglatroRun: secretRun,
  };

  const encoded = await encodeEncryptedSave(payload);
  const decoded = await decodeEncryptedSave(encoded.code);
  const normalizedCollector = normalizeCollectorState(decoded.collector);
  const restoredGold = normalizedCollector.cards.find((c) => c.instanceId === 'gold_inst_1');
  assert.ok(restoredGold);
  assert.equal(restoredGold.finishId, 'oro-macizo');

  assert.equal(decoded.daglatroRun?.handLevels['Five of a Kind'].level, 3);
  assert.equal(decoded.daglatroRun?.handLevels['Flush House'].timesPlayed, 1);
  assert.equal(decoded.daglatroRun?.handLevels['Flush Five'].level, 4);
  assert.deepEqual(
    decoded.daglatroRun?.consumables.map((c) => (c.kind === 'planet' ? c.planetId : null)),
    ['planet-x', 'ceres', 'eris']
  );
  assert.equal(
    decoded.daglatroRun?.shopOffers[0].kind === 'planet'
      ? decoded.daglatroRun.shopOffers[0].planetId
      : null,
    'eris'
  );
});

test('Christmas event editions (bajo-cero, nevada, navidena, fuegos-artificiales, tallado-madera) and event pack counts round-trip losslessly', async () => {
  const base = buildHeavyEndgameSavePayload();
  const winterCards: OwnedCardInstance[] = [
    {
      instanceId: 'xmas_1',
      cardId: 'xb-pneuma',
      finishId: 'bajo-cero',
      serial: 101,
      pulledAt: new Date(Date.UTC(2026, 11, 20, 10, 0, 0)).toISOString(),
    },
    {
      instanceId: 'xmas_2',
      cardId: 'hsr-castorice',
      finishId: 'nevada',
      serial: 202,
      pulledAt: new Date(Date.UTC(2026, 11, 24, 18, 30, 0)).toISOString(),
    },
    {
      instanceId: 'xmas_3',
      cardId: 'pk-charizard-151',
      finishId: 'navidena',
      serial: 7,
      pulledAt: new Date(Date.UTC(2026, 11, 25, 9, 15, 0)).toISOString(),
    },
    {
      instanceId: 'xmas_4',
      cardId: 'hsr-firefly',
      finishId: 'fuegos-artificiales',
      serial: 3,
      pulledAt: new Date(Date.UTC(2026, 11, 31, 23, 50, 0)).toISOString(),
    },
    {
      instanceId: 'xmas_5',
      cardId: 'xc3-noah',
      finishId: 'tallado-madera',
      serial: 55,
      pulledAt: new Date(Date.UTC(2026, 11, 22, 14, 10, 0)).toISOString(),
    },
  ];

  const payload: FullGameSavePayload = {
    ...base,
    collector: {
      ...base.collector,
      packsOpenedByType: {
        ...base.collector.packsOpenedByType,
        navideno: 14,
        'navideno-poke-balatro': 6,
      },
      cards: [...base.collector.cards, ...winterCards],
    },
  };

  const encoded = await encodeEncryptedSave(payload);
  const decoded = await decodeEncryptedSave(encoded.code);
  const restored = normalizeCollectorState(decoded.collector);

  assert.equal(restored.packsOpenedByType?.navideno, 14);
  assert.equal(restored.packsOpenedByType?.['navideno-poke-balatro'], 6);
  assert.equal(restored.cards.find((c) => c.instanceId === 'xmas_1')?.finishId, 'bajo-cero');
  assert.equal(restored.cards.find((c) => c.instanceId === 'xmas_2')?.finishId, 'nevada');
  assert.equal(restored.cards.find((c) => c.instanceId === 'xmas_3')?.finishId, 'navidena');
  assert.equal(
    restored.cards.find((c) => c.instanceId === 'xmas_4')?.finishId,
    'fuegos-artificiales'
  );
  assert.equal(
    restored.cards.find((c) => c.instanceId === 'xmas_5')?.finishId,
    'tallado-madera'
  );
});

