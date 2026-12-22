import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAccountMagicLink,
  computeLocalContentHash,
  decodeCloudVault,
  deriveCloudKeys,
  encodeCloudVault,
  evaluateSessionLock,
  evaluateSyncDecision,
  extractAccountKeyFromHash,
  formatAccountKeyInput,
  generateAccountKey,
  isValidAccountKey,
  maskAccountKey,
  normalizeAccountKey,
  reassembleChunks,
  SESSION_LEASE_TTL_MS,
  splitIntoChunks,
  type CloudSocialBundle,
  type CloudVaultMetaResolved,
} from './cloudSyncLogic';
import { createInitialCollectorState, createCardInstance } from './gameLogic';
import { createInitialExpeditionState } from './expeditionLogic';
import { createDefaultDaglatroProfile } from './daglatroEngine';
import type { FullGameSavePayload } from './saveCodec';

function makeSamplePayload(coins = 1234, packsOpened = 7): FullGameSavePayload {
  const collector = createInitialCollectorState();
  collector.coins = coins;
  collector.packsOpened = packsOpened;
  collector.cards = [
    createCardInstance('xb-pyra', 'holo', () => 0.25),
    createCardInstance('ubw-saber', 'starlight', () => 0.5),
  ];
  return {
    collector,
    expedition: createInitialExpeditionState(),
    daglatroProfile: createDefaultDaglatroProfile(),
    daglatroRun: null,
    seenAlerts: { marketIds: ['m1'], fusionIds: [] },
    seenHelpSections: ['packs'],
    tradeDisplayName: 'Archivista',
    themeMode: 'dark',
    performanceMode: false,
  };
}

function makeSampleSocial(secret = '0123456789abcdef0123456789abcdef'): CloudSocialBundle {
  return {
    socialAuthSecret: secret,
    friendsCache: [{ playerId: 'FL-ABCD-1234', username: 'Rin' }],
    chatHistory: { 'FL-ABCD-1234': [{ id: 'msg1', text: 'Hola' }] },
    socialExtras: { wishlistCardIds: ['ubw-saber'] },
    friendshipHub: { giftStreak: 3 },
  };
}

test('account key generation, formatting, masking, and magic link hash round-trip', () => {
  const key = generateAccountKey();
  assert.equal(isValidAccountKey(key), true);
  assert.match(key, /^FOLIO-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}(-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}){4}$/);

  const rawNoHyphens = key.replace(/-/g, '').toLowerCase();
  assert.equal(normalizeAccountKey(rawNoHyphens), key);
  assert.equal(formatAccountKeyInput(rawNoHyphens), key);
  assert.equal(isValidAccountKey('FOLIO-SHORT'), false);

  const masked = maskAccountKey(key);
  assert.ok(masked.includes('••••'));
  assert.notEqual(masked, key);

  const link = buildAccountMagicLink(key, 'https://example.com/folio/?foo=bar#old');
  assert.ok(link.includes('#cuenta='));
  assert.ok(!link.includes('?foo=bar'));
  const hash = new URL(link).hash;
  assert.equal(extractAccountKeyFromHash(hash), key);
  assert.equal(extractAccountKeyFromHash('#other=123'), null);
});

test('deterministic key derivation and encrypted chunked vault round-trip', async () => {
  const keyA = generateAccountKey();
  const keyB = generateAccountKey();
  const derivedA1 = await deriveCloudKeys(keyA);
  const derivedA2 = await deriveCloudKeys(keyA);
  const derivedB = await deriveCloudKeys(keyB);

  assert.equal(derivedA1.nostrPubkey, derivedA2.nostrPubkey);
  assert.notEqual(derivedA1.nostrPubkey, derivedB.nostrPubkey);
  assert.equal(derivedA1.signalTopic, derivedA2.signalTopic);

  const payload = makeSamplePayload(2500, 12);
  const social = makeSampleSocial();
  const encoded = await encodeCloudVault(
    payload,
    social,
    { deviceLabel: 'Chrome · Windows', revision: 3, updatedAt: 1_700_000_000_000 },
    derivedA1.aesKey
  );

  assert.ok(encoded.chunks.length >= 1);
  const chunkMap = new Map<number, string>();
  encoded.chunks.forEach((c, idx) => chunkMap.set(idx, c));

  const decoded = await decodeCloudVault(
    chunkMap,
    encoded.chunks.length,
    encoded.totalChars,
    derivedA2.aesKey
  );
  assert.equal(decoded.payload.collector.coins, 2500);
  assert.equal(decoded.payload.collector.cards.length, 2);
  assert.equal(decoded.social.socialAuthSecret, social.socialAuthSecret);
  assert.equal(decoded.social.friendsCache.length, 1);
  assert.equal(decoded.summary.uniqueCardCount, 2);
  assert.equal(decoded.summary.deviceLabel, 'Chrome · Windows');
  assert.equal(decoded.contentHash, encoded.contentHash);

  // Wrong key must reject decryption
  await assert.rejects(() =>
    decodeCloudVault(chunkMap, encoded.chunks.length, encoded.totalChars, derivedB.aesKey)
  );

  // Missing chunk must fail cleanly
  const chunks = splitIntoChunks('abcdefghij', 4);
  assert.deepEqual(chunks, ['abcd', 'efgh', 'ij']);
  assert.equal(reassembleChunks(new Map([[0, 'abcd'], [2, 'ij']]), 3, 10), null);
});

test('session lock lease evaluation and conflict resolution rules', async () => {
  const now = 1_700_000_000_000;
  assert.equal(evaluateSessionLock(null, 'ses_a', now), 'free');
  assert.equal(
    evaluateSessionLock(
      { seq: 1, sessionId: 'ses_a', online: true, updatedAt: now, expiresAt: now + SESSION_LEASE_TTL_MS, deviceLabel: 'PC' },
      'ses_a',
      now
    ),
    'mine'
  );
  assert.equal(
    evaluateSessionLock(
      { seq: 2, sessionId: 'ses_b', online: true, updatedAt: now, expiresAt: now + SESSION_LEASE_TTL_MS, deviceLabel: 'Móvil' },
      'ses_a',
      now
    ),
    'other_active'
  );
  // Expired lease or offline release is free
  assert.equal(
    evaluateSessionLock(
      { seq: 2, sessionId: 'ses_b', online: true, updatedAt: now - 60_000, expiresAt: now - 1_000, deviceLabel: 'Móvil' },
      'ses_a',
      now
    ),
    'free'
  );
  assert.equal(
    evaluateSessionLock(
      { seq: 2, sessionId: 'ses_b', online: false, updatedAt: now, expiresAt: now + SESSION_LEASE_TTL_MS, deviceLabel: 'Móvil' },
      'ses_a',
      now
    ),
    'free'
  );

  const hash1 = await computeLocalContentHash(makeSamplePayload(100, 1), makeSampleSocial());
  const hash2 = await computeLocalContentHash(makeSamplePayload(900, 5), makeSampleSocial());
  const remoteMeta: CloudVaultMetaResolved = {
    rev: 5,
    baseRev: 4,
    updatedAt: now,
    contentHash: hash2,
    sessionId: 'ses_b',
    chunkCount: 1,
    totalChars: 100,
    deviceLabel: 'Móvil',
    summary: {
      coins: 900,
      cardCount: 2,
      uniqueCardCount: 2,
      packsOpened: 5,
      achievementsUnlocked: 0,
      expeditionsCompleted: 0,
      daglatroRunsPlayed: 0,
      daglatroBestScore: 0,
      hasActiveDaglatroRun: false,
      daglatroRunAnte: null,
      balatroUnlocked: false,
      tradeDisplayName: 'Archivista',
      friendsCount: 1,
      updatedAt: now,
      deviceLabel: 'Móvil',
      revision: 5,
    },
  };

  assert.equal(
    evaluateSyncDecision({ localBaseRev: 0, localContentHash: hash1, localLastSyncedHash: '', remoteMeta: null }),
    'no_remote'
  );
  assert.equal(
    evaluateSyncDecision({ localBaseRev: 5, localContentHash: hash2, localLastSyncedHash: hash2, remoteMeta }),
    'in_sync'
  );
  assert.equal(
    evaluateSyncDecision({ localBaseRev: 0, localContentHash: hash1, localLastSyncedHash: '', remoteMeta }),
    'conflict'
  );
  assert.equal(
    evaluateSyncDecision({ localBaseRev: 5, localContentHash: hash1, localLastSyncedHash: hash2, remoteMeta }),
    'local_newer'
  );
  assert.equal(
    evaluateSyncDecision({ localBaseRev: 4, localContentHash: hash1, localLastSyncedHash: hash1, remoteMeta }),
    'remote_newer'
  );
  assert.equal(
    evaluateSyncDecision({ localBaseRev: 4, localContentHash: hash1, localLastSyncedHash: 'other_hash', remoteMeta }),
    'conflict'
  );
});
