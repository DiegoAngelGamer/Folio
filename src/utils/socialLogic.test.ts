import assert from 'node:assert/strict';
import test from 'node:test';
import { createDefaultPlayerProfile } from './profileLogic';
import { createDefaultShowcaseConfig } from './showcaseLogic';
import {
  buildPublicProfileSnapshot,
  formatLastSeenLabel,
  isInviteExpired,
  isValidFriendCode,
  normalizeFriendCode,
  sanitizePublicProfileSnapshot,
  sortFriendsByPresence,
  updateFriendPresenceInList,
  upsertFriendRecord,
  type FriendRecord,
} from './socialLogic';

test('normalizeFriendCode cleans spaces, lowercase and missing hyphens', () => {
  assert.equal(normalizeFriendCode('fl-abcd-ef23'), 'FL-ABCD-EF23');
  assert.equal(normalizeFriendCode('fl abcdef23'), 'FL-ABCD-EF23');
  assert.equal(normalizeFriendCode('abcd-ef23'), 'FL-ABCD-EF23');
  assert.equal(normalizeFriendCode('FL-01IO-AAAA'), ''); // invalid alphabet chars 0,1,I,O
  assert.equal(normalizeFriendCode('short'), '');
  assert.equal(isValidFriendCode('FL-ABCD-EF23'), true);
  assert.equal(isValidFriendCode('FL-0000-0000'), false);
});

test('buildPublicProfileSnapshot respects every visibility toggle and DAGlatro masking', () => {
  const profile = createDefaultPlayerProfile('Nia');
  profile.playerId = 'FL-AAAA-BBBB';
  profile.bio = 'Coleccionista secreta';
  profile.featuredCardInstanceId = 'inst-1';
  profile.equippedBadgeIds = ['badge-a', 'badge-locked', 'badge-b'];
  profile.visibility.showBio = false;
  profile.visibility.showFeaturedCard = false;
  profile.visibility.showFavorites = true;
  profile.visibility.showShowcase = true;
  profile.visibility.showBadges = true;
  profile.visibility.visibleStats.uniqueCards = true;
  profile.visibility.visibleStats.coins = false;
  profile.visibility.visibleStats.daglatroRunsWon = true;

  const card1 = {
    instanceId: 'inst-1',
    cardId: 'card-a',
    finishId: 'holo' as const,
    serial: 4,
    pulledAt: '2026-01-01T00:00:00.000Z',
  };
  const card2 = {
    instanceId: 'inst-2',
    cardId: 'card-b',
    finishId: 'starlight' as const,
    serial: 9,
    pulledAt: '2026-01-02T00:00:00.000Z',
  };

  const showcaseConfig = createDefaultShowcaseConfig([]);
  showcaseConfig.items = [
    {
      instanceId: 'inst-2',
      caseStyle: 'onetouch',
      fastener: 'pin-gold',
      x: 50,
      y: 50,
      rotate: 0,
      scale: 1,
      tiltX: 0,
      tiltY: 0,
      zIndex: 1,
    },
  ];

  const snap = buildPublicProfileSnapshot({
    profile,
    cards: [card1, card2],
    avatarCard: card1,
    favoriteCardInstanceIds: ['inst-2', 'missing'],
    showcaseConfig,
    unlockedBadgeIds: new Set(['badge-a', 'badge-b']),
    statEntries: [
      { key: 'uniqueCards', label: 'Cartas únicas', value: '42', masked: false },
      { key: 'coins', label: 'Monedas', value: '9999', masked: false },
      { key: 'daglatroRunsWon', label: '???', value: '???', masked: true },
    ],
    now: 123456,
  });

  assert.equal(snap.playerId, 'FL-AAAA-BBBB');
  assert.equal(snap.bio, '');
  assert.equal(snap.showBio, false);
  assert.equal(snap.featuredCard, null);
  assert.deepEqual(snap.equippedBadgeIds, ['badge-a', 'badge-b']);
  assert.equal(snap.favoriteCards.length, 1);
  assert.equal(snap.favoriteCards[0].instanceId, 'inst-2');
  assert.equal(snap.showcase?.cards.length, 1);
  assert.equal(snap.showcase?.cards[0].instanceId, 'inst-2');
  assert.deepEqual(snap.stats, [
    { key: 'uniqueCards', label: 'Cartas únicas', value: '42', masked: false },
    { key: 'daglatroRunsWon', label: '???', value: '???', masked: true },
  ]);
});

test('sanitizePublicProfileSnapshot rejects invalid player IDs and strips untrusted fields', () => {
  assert.equal(sanitizePublicProfileSnapshot({ playerId: 'BAD' }), null);
  const cleaned = sanitizePublicProfileSnapshot({
    playerId: 'fl-wxyz-2345',
    username: '  Pyra  ',
    showBio: true,
    bio: 'Hola\u0007 mundo',
    showBadges: false,
    equippedBadgeIds: ['badge-developer'],
    showFeaturedCard: true,
    featuredCard: {
      instanceId: 'bad id with spaces',
      cardId: 'card-x',
      finishId: 'holo',
      serial: 1,
    },
    stats: [
      { key: 'notAValidStat', label: 'x', value: '1', masked: false },
      { key: 'uniqueCards', label: 'Cartas únicas', value: '12', masked: false },
    ],
  });
  assert.ok(cleaned);
  assert.equal(cleaned.playerId, 'FL-WXYZ-2345');
  assert.equal(cleaned.username, 'Pyra');
  assert.equal(cleaned.bio, 'Hola mundo');
  assert.deepEqual(cleaned.equippedBadgeIds, []);
  assert.equal(cleaned.featuredCard, null);
  assert.equal(cleaned.stats.length, 1);
});

test('presence sorting, upsert, and last seen labels work cleanly', () => {
  const makeFriend = (id: string, name: string, online: boolean, lastSeenAt: number): FriendRecord => ({
    playerId: id,
    online,
    lastSeenAt,
    addedAt: 100,
    profile: {
      playerId: id,
      username: name,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: lastSeenAt,
      avatar: null,
      showBadges: true,
      equippedBadgeIds: [],
      showBio: false,
      bio: '',
      showFeaturedCard: false,
      featuredCard: null,
      showFavorites: false,
      favoriteCards: [],
      showShowcase: false,
      showcase: null,
      stats: [],
    },
  });

  let list: FriendRecord[] = [];
  list = upsertFriendRecord(list, makeFriend('FL-AAAA-2222', 'Zelda', false, 5000));
  list = upsertFriendRecord(list, makeFriend('FL-BBBB-3333', 'Mio', true, 2000));
  list = upsertFriendRecord(list, makeFriend('FL-CCCC-4444', 'Ado', false, 9000));
  assert.deepEqual(
    sortFriendsByPresence(list).map((f) => f.playerId),
    ['FL-BBBB-3333', 'FL-CCCC-4444', 'FL-AAAA-2222']
  );

  list = updateFriendPresenceInList(list, 'FL-AAAA-2222', true, 10000);
  assert.deepEqual(
    list.map((f) => f.playerId),
    ['FL-BBBB-3333', 'FL-AAAA-2222', 'FL-CCCC-4444']
  );

  assert.equal(formatLastSeenLabel(true, 0, 10000), 'En línea');
  assert.equal(formatLastSeenLabel(false, 10_000, 10_000 + 5 * 60_000), 'Desconectado · hace 5 min');
  assert.equal(
    isInviteExpired(
      {
        inviteId: 'inv-1',
        roomCode: 'ABC123',
        from: { playerId: 'FL-AAAA-2222', username: 'Zelda', avatar: null, equippedBadgeIds: [], showBadges: true },
        createdAt: 1000,
        expiresAt: 2000,
      },
      2500
    ),
    true
  );
});
