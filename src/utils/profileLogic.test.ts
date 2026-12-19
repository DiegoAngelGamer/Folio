import assert from 'node:assert/strict';
import test from 'node:test';
import { createDefaultDaglatroProfile } from './daglatroEngine';
import { computeCollectionStats, createInitialCollectorState } from './gameLogic';
import {
  buildProfileStatEntry,
  clampAvatarConfig,
  createDefaultPlayerProfile,
  DAGLATRO_STAT_KEYS,
  ensurePlayerProfile,
  generateUniquePlayerId,
  hasPlayedDaglatro,
  resolveAvatarCard,
} from './profileLogic';

test('generateUniquePlayerId creates FL-XXXX-XXXX identifiers', () => {
  let seed = 1337;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const id1 = generateUniquePlayerId(rng);
  const id2 = generateUniquePlayerId(rng);
  assert.match(id1, /^FL-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.match(id2, /^FL-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.notEqual(id1, id2);
});

test('createDefaultPlayerProfile enables 3D showcase by default and ensurePlayerProfile preserves existing ID', () => {
  const initial = createDefaultPlayerProfile('AdoFan');
  assert.equal(initial.username, 'AdoFan');
  assert.equal(initial.visibility.showShowcase, true);
  assert.equal(initial.visibility.showFavorites, true);
  assert.equal(initial.visibility.showFeaturedCard, true);
  assert.equal(initial.visibility.showBio, true);

  const normalized = ensurePlayerProfile(initial, 'Other');
  assert.equal(normalized.playerId, initial.playerId);
  assert.equal(normalized.username, 'AdoFan');

  const migrated = ensurePlayerProfile(undefined, 'LegacyName');
  assert.equal(migrated.username, 'LegacyName');
  assert.match(migrated.playerId, /^FL-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
});

test('clampAvatarConfig clamps pan, zoom, tilt, and rotateZ safely', () => {
  const clamped = clampAvatarConfig({
    instanceId: 'i1',
    cardId: 'c1',
    finishId: 'holo',
    tiltX: 99,
    tiltY: -99,
    rotateZ: 45,
    zoom: 9,
    panX: -120,
    panY: 120,
  });
  assert.equal(clamped.tiltX, 28);
  assert.equal(clamped.tiltY, -28);
  assert.equal(clamped.rotateZ, 20);
  assert.equal(clamped.zoom, 2.8);
  assert.equal(clamped.panX, -50);
  assert.equal(clamped.panY, 50);
});

test('resolveAvatarCard prefers instanceId then cardId fallback', () => {
  const st = createInitialCollectorState();
  const c0 = st.cards[0];
  const profile = createDefaultPlayerProfile('Tester');
  profile.avatar = {
    instanceId: c0.instanceId,
    cardId: c0.cardId,
    finishId: c0.finishId,
    tiltX: 0,
    tiltY: 0,
    rotateZ: 0,
    zoom: 1.4,
    panX: 0,
    panY: 0,
  };
  assert.equal(resolveAvatarCard(profile, st.cards)?.instanceId, c0.instanceId);

  profile.avatar.instanceId = 'missing-id';
  assert.equal(resolveAvatarCard(profile, st.cards)?.cardId, c0.cardId);

  profile.avatar.cardId = 'nonexistent-card';
  assert.equal(resolveAvatarCard(profile, st.cards), null);
});

test('DAGlatro stats are strictly masked as ??? for players who have not played DAGlatro', () => {
  const collector = createInitialCollectorState();
  const stats = computeCollectionStats(collector.cards);
  const emptyDaglatro = createDefaultDaglatroProfile();

  assert.equal(hasPlayedDaglatro(emptyDaglatro, collector), false);
  for (const key of DAGLATRO_STAT_KEYS) {
    const entry = buildProfileStatEntry(key, collector, stats, emptyDaglatro, false, 0);
    assert.equal(entry.masked, true);
    assert.equal(entry.label, '???');
    assert.equal(entry.value, '???');
  }

  const playedDaglatro = {
    ...emptyDaglatro,
    runsPlayed: 5,
    runsWon: 2,
    bestScore: 42500,
    highestAnte: 9,
  };
  assert.equal(hasPlayedDaglatro(playedDaglatro, collector), true);
  const runsEntry = buildProfileStatEntry(
    'daglatroRunsPlayed',
    collector,
    stats,
    playedDaglatro,
    true,
    0
  );
  assert.equal(runsEntry.masked, false);
  assert.equal(runsEntry.value, '5');
});
