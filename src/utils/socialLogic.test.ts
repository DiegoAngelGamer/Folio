import assert from 'node:assert/strict';
import test from 'node:test';
import { createDefaultPlayerProfile } from './profileLogic';
import { createDefaultShowcaseConfig } from './showcaseLogic';
import { ALL_PACKS } from '../data/finishes';
import {
  buildPackCatalogGroups,
  getPackCatalogCategory,
  PACK_CATALOG_GROUPS,
} from './packCatalog';
import {
  appendChatMessage,
  applyChatMessageReaction,
  buildPublicProfileSnapshot,
  deriveFriendOfFriendCandidates,
  formatLastSeenLabel,
  formatMutualFriendsNote,
  groupMessageReactions,
  isFriendOfFriendDiscoveryEnabled,
  isInviteExpired,
  isRecommendedSummaryIncomplete,
  isValidFriendCode,
  MAX_CHAT_HISTORY_PER_FRIEND,
  MAX_CHAT_TEXT_LEN,
  mergeRecommendedFriends,
  normalizeFriendCode,
  sanitizeChatHistoryMap,
  sanitizeChatMessage,
  sanitizeChatReactionEvent,
  sanitizeFriendCircleRecord,
  sanitizePublicProfileSnapshot,
  sanitizeRecommendedFriend,
  sortFriendsByPresence,
  updateFriendPresenceInList,
  upsertFriendRecord,
  upsertRecommendedFriend,
  type ChatMessagePayload,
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

test('sanitizeChatMessage validates text, control chars, self-send, and admire-only card snapshots', () => {
  // Rejects empty text without card
  assert.equal(
    sanitizeChatMessage({ id: 'm1', fromId: 'FL-AAAA-2222', toId: 'FL-BBBB-3333', text: '   ' }),
    null
  );
  // Rejects self-send
  assert.equal(
    sanitizeChatMessage({ id: 'm2', fromId: 'FL-AAAA-2222', toId: 'FL-AAAA-2222', text: 'hi' }),
    null
  );
  // Strips control chars and caps length
  const longClean = sanitizeChatMessage({
    id: 'msg_1',
    fromId: 'fl aaa2 2222'.replace('aaa2', 'aaaa'),
    toId: 'FL-BBBB-3333',
    text: `Hola\u0000\u0007 ${'x'.repeat(MAX_CHAT_TEXT_LEN + 50)}`,
    createdAt: 1000,
  });
  assert.ok(longClean);
  assert.equal(longClean.text.length, MAX_CHAT_TEXT_LEN);
  assert.equal(longClean.text.includes('\u0000'), false);

  // Accepts card-only message for admiring
  const cardOnly = sanitizeChatMessage({
    id: 'msg_card',
    fromId: 'FL-AAAA-2222',
    toId: 'FL-BBBB-3333',
    text: '',
    card: {
      instanceId: 'inst_123',
      cardId: 'base-001',
      finishId: 'holo',
      serial: 42,
      pulledAt: '2026-01-01T00:00:00.000Z',
    },
    createdAt: 2000,
  });
  assert.ok(cardOnly);
  assert.equal(cardOnly.card?.serial, 42);
  assert.equal(cardOnly.text, '');

  const giftOnly = sanitizeChatMessage({
    id: 'cg_fg_1',
    fromId: 'FL-AAAA-2222',
    toId: 'FL-BBBB-3333',
    text: '',
    card: null,
    gift: {
      id: 'fg_1',
      fromId: 'FL-AAAA-2222',
      fromName: 'Diego',
      toId: 'FL-BBBB-3333',
      series: 'Pokémon',
      motif: 'corazones',
      note: '¡Suerte!',
      dateKey: '2026-12-20',
      createdAt: 3000,
    },
    createdAt: 3000,
  });
  assert.ok(giftOnly);
  assert.equal(giftOnly.gift?.motif, 'corazones');
  assert.equal(giftOnly.gift?.series, 'Pokémon');
  assert.equal(giftOnly.gift?.note, '¡Suerte!');
});

test('appendChatMessage deduplicates and caps history per friend', () => {
  let history: Record<string, ChatMessagePayload[]> = {};
  for (let i = 0; i < MAX_CHAT_HISTORY_PER_FRIEND + 15; i++) {
    history = appendChatMessage(history, 'FL-BBBB-3333', {
      id: `msg_${i}`,
      fromId: 'FL-AAAA-2222',
      toId: 'FL-BBBB-3333',
      text: `msg ${i}`,
      card: null,
      createdAt: 1000 + i,
    });
  }
  assert.equal(history['FL-BBBB-3333'].length, MAX_CHAT_HISTORY_PER_FRIEND);
  assert.equal(history['FL-BBBB-3333'][0].id, 'msg_15');

  // Dedup check
  const dup = appendChatMessage(history, 'FL-BBBB-3333', {
    id: 'msg_20',
    fromId: 'FL-AAAA-2222',
    toId: 'FL-BBBB-3333',
    text: 'duplicate',
    card: null,
    createdAt: 999999,
  });
  assert.equal(dup, history);

  const sanitizedMap = sanitizeChatHistoryMap({
    'fl-bbbb-3333': [...history['FL-BBBB-3333'], { bad: true }],
    invalid: [{ id: 'x', fromId: 'FL-AAAA-2222', toId: 'FL-BBBB-3333', text: 'no' }],
  });
  assert.deepEqual(Object.keys(sanitizedMap), ['FL-BBBB-3333']);
  assert.equal(sanitizedMap['FL-BBBB-3333'].length, MAX_CHAT_HISTORY_PER_FRIEND);
});

test('packCatalog categorizes every pack into non-empty groups and moves VTubers out of Base', () => {
  assert.notEqual(getPackCatalogCategory('vtubers'), 'base');
  assert.equal(getPackCatalogCategory('vtubers'), 'creators');
  assert.equal(getPackCatalogCategory('standard'), 'base');
  assert.equal(getPackCatalogCategory('collector'), 'base');
  assert.equal(getPackCatalogCategory('navideno'), 'event');
  assert.equal(getPackCatalogCategory('pokemon'), 'cards');
  assert.equal(getPackCatalogCategory('balatro'), 'cards');
  assert.equal(getPackCatalogCategory('aegis'), 'games');
  assert.equal(getPackCatalogCategory('ddlc'), 'novels');

  const allGroups = buildPackCatalogGroups(ALL_PACKS, 'all');
  assert.equal(allGroups.length, PACK_CATALOG_GROUPS.length);
  for (const g of allGroups) {
    assert.ok(g.packs.length > 0, `Category ${g.id} should not be empty`);
  }
  const totalInGroups = allGroups.reduce((acc, g) => acc + g.packs.length, 0);
  assert.equal(totalInGroups, ALL_PACKS.length);

  const baseGroups = buildPackCatalogGroups(ALL_PACKS, 'base');
  const baseIds = baseGroups.flatMap((g) => g.packs.map((p) => p.id));
  assert.equal(baseIds.includes('vtubers'), false);
});

test('profilePanelStyle defaults to theme and recommendedFriends merges cleanly', () => {
  const fresh = createDefaultPlayerProfile('Rex');
  assert.equal(fresh.profilePanelStyle, 'theme');

  const cleanedDefault = sanitizePublicProfileSnapshot({ playerId: 'FL-AAAA-BBBB', username: 'Rex' });
  assert.equal(cleanedDefault?.profilePanelStyle, 'theme');

  const cleanedClassic = sanitizePublicProfileSnapshot({
    playerId: 'FL-AAAA-BBBB',
    username: 'Rex',
    profilePanelStyle: 'classic',
  });
  assert.equal(cleanedClassic?.profilePanelStyle, 'classic');

  const added = sanitizeRecommendedFriend(
    {
      summary: {
        playerId: 'FL-CCCC-DDDD',
        username: 'Mythra',
        avatar: null,
        equippedBadgeIds: [],
        showBadges: false,
      },
      source: 'added_you',
      createdAt: 1000,
    },
    'FL-AAAA-BBBB'
  );
  assert.ok(added);
  assert.equal(sanitizeRecommendedFriend({ summary: { playerId: 'FL-AAAA-BBBB', username: 'Me' } }, 'FL-AAAA-BBBB'), null);

  const guestSame = sanitizeRecommendedFriend(
    {
      summary: {
        playerId: 'FL-CCCC-DDDD',
        username: 'Mythra',
        avatar: null,
        equippedBadgeIds: [],
        showBadges: false,
      },
      source: 'guestbook',
      createdAt: 2000,
      note: '¡Buena vitrina!',
    },
    'FL-AAAA-BBBB'
  );
  const guestOther = sanitizeRecommendedFriend(
    {
      summary: {
        playerId: 'FL-EEEE-FFFF',
        username: 'Mio',
        avatar: null,
        equippedBadgeIds: [],
        showBadges: false,
      },
      source: 'guestbook',
      createdAt: 3000,
      note: 'Hola!',
    },
    'FL-AAAA-BBBB'
  );
  const friendAlready = sanitizeRecommendedFriend(
    {
      summary: {
        playerId: 'FL-GGGG-HHHH',
        username: 'Noah',
        avatar: null,
        equippedBadgeIds: [],
        showBadges: false,
      },
      source: 'added_you',
      createdAt: 4000,
    },
    'FL-AAAA-BBBB'
  );
  assert.ok(guestSame && guestOther && friendAlready);

  const stored = upsertRecommendedFriend(upsertRecommendedFriend([], added), friendAlready);
  const merged = mergeRecommendedFriends(
    stored,
    [guestSame, guestOther],
    new Set(['FL-GGGG-HHHH']),
    new Set(),
    'FL-AAAA-BBBB'
  );
  assert.equal(merged.length, 2);
  // 'added_you' always ranks ahead of 'guestbook' even if older, and is not downgraded by a guestbook note
  assert.equal(merged[0].playerId, 'FL-CCCC-DDDD');
  assert.equal(merged[0].source, 'added_you');
  assert.equal(merged[1].playerId, 'FL-EEEE-FFFF');

  // Dismissed players are excluded
  const afterDismiss = mergeRecommendedFriends(
    stored,
    [guestSame, guestOther],
    new Set(['FL-GGGG-HHHH']),
    new Set(['FL-CCCC-DDDD']),
    'FL-AAAA-BBBB'
  );
  assert.deepEqual(afterDismiss.map((r) => r.playerId), ['FL-EEEE-FFFF']);
});

test('recommendedFriends supports gift, chat, coop, reaction sources, preserves rich summaries, and hydrates missing profiles', () => {
  const ownId = 'FL-AAAA-BBBB';
  const validAvatar = {
    card: {
      instanceId: 'inst-1',
      cardId: 'card-a',
      finishId: 'holo' as const,
      serial: 4,
      pulledAt: '2026-01-01T00:00:00.000Z',
    },
    config: {
      instanceId: 'inst-1',
      cardId: 'card-a',
      finishId: 'holo' as const,
      tiltX: 0,
      tiltY: 0,
      rotateZ: 0,
      zoom: 1.4,
      panX: 0,
      panY: 0,
    },
  };
  const richGift = sanitizeRecommendedFriend(
    {
      summary: {
        playerId: 'FL-2222-3333',
        username: 'Rin',
        avatar: validAvatar,
        equippedBadgeIds: ['b1'],
        equippedTitleId: 't1',
        showBadges: true,
      },
      source: 'gift',
      createdAt: 1000,
      note: 'Te envió un sobre de regalo',
    },
    ownId
  );
  const newerSkeletonGuestbook = sanitizeRecommendedFriend(
    {
      summary: {
        playerId: 'FL-2222-3333',
        username: 'Coleccionista',
        avatar: null,
        equippedBadgeIds: [],
        showBadges: false,
      },
      source: 'guestbook',
      createdAt: 5000,
      note: 'Gran colección',
    },
    ownId
  );
  const chatCandidate = sanitizeRecommendedFriend(
    {
      summary: {
        playerId: 'FL-4444-5555',
        username: 'Saber',
        avatar: null,
        equippedBadgeIds: [],
        showBadges: false,
      },
      source: 'chat',
      createdAt: 2000,
      note: '¿Hacemos intercambio?',
    },
    ownId
  );
  const coopCandidate = sanitizeRecommendedFriend(
    {
      summary: {
        playerId: 'FL-6666-7777',
        username: 'Lancer',
        avatar: null,
        equippedBadgeIds: [],
        showBadges: false,
      },
      source: 'coop',
      createdAt: 2500,
    },
    ownId
  );
  const reactionCandidate = sanitizeRecommendedFriend(
    {
      summary: {
        playerId: 'FL-8888-9999',
        username: 'Coleccionista',
        avatar: null,
        equippedBadgeIds: [],
        showBadges: false,
      },
      source: 'reaction',
      createdAt: 9000,
      note: 'Reaccionó a tu vitrina',
    },
    ownId
  );

  assert.ok(richGift && newerSkeletonGuestbook && chatCandidate && coopCandidate && reactionCandidate);
  assert.equal(isRecommendedSummaryIncomplete(richGift.summary), false);
  assert.equal(isRecommendedSummaryIncomplete(reactionCandidate.summary), true);

  const hydratedMap = {
    'FL-8888-9999': {
      playerId: 'FL-8888-9999',
      username: 'Illya',
      avatar: validAvatar,
      equippedBadgeIds: ['b2'],
      equippedTitleId: null,
      showBadges: true,
    },
  };

  const merged = mergeRecommendedFriends(
    [richGift],
    [reactionCandidate, coopCandidate, chatCandidate, newerSkeletonGuestbook],
    new Set(),
    new Set(),
    ownId,
    hydratedMap
  );

  // Priority order: gift > chat > coop > reaction
  assert.deepEqual(
    merged.map((m) => [m.playerId, m.source]),
    [
      ['FL-2222-3333', 'gift'],
      ['FL-4444-5555', 'chat'],
      ['FL-6666-7777', 'coop'],
      ['FL-8888-9999', 'reaction'],
    ]
  );

  // Rich summary must NEVER be overwritten by a newer bare skeleton summary
  assert.equal(merged[0].summary.username, 'Rin');
  assert.ok(merged[0].summary.avatar);
  assert.equal(merged[0].summary.equippedTitleId, 't1');

  // Hydrated summary enriches incomplete reaction entry
  assert.equal(merged[3].summary.username, 'Illya');
  assert.ok(merged[3].summary.avatar);
});

test('friends-of-friends discovery defaults to enabled, aggregates mutual friends, and respects opt-out', () => {
  const ownId = 'FL-AAAA-BBBB';
  const fresh = createDefaultPlayerProfile('Me');
  assert.equal(fresh.visibility.showInFriendsOfFriends, true);

  assert.equal(isFriendOfFriendDiscoveryEnabled(undefined), true);
  assert.equal(isFriendOfFriendDiscoveryEnabled({}), true);
  assert.equal(isFriendOfFriendDiscoveryEnabled({ showInFriendsOfFriends: true }), true);
  assert.equal(isFriendOfFriendDiscoveryEnabled({ showInFriendsOfFriends: false }), false);

  const defaultSnap = sanitizePublicProfileSnapshot({ playerId: 'FL-CCCC-DDDD', username: 'Ana' });
  assert.equal(defaultSnap?.showInFriendsOfFriends, true);
  const optedOutSnap = sanitizePublicProfileSnapshot({
    playerId: 'FL-EEEE-FFFF',
    username: 'PrivateUser',
    showInFriendsOfFriends: false,
  });
  assert.equal(optedOutSnap?.showInFriendsOfFriends, false);

  const circleA = sanitizeFriendCircleRecord({
    playerId: 'fl-2222-2222',
    friendIds: [
      ownId, // self must be excluded
      'FL-3333-3333', // existing friend must be excluded
      'FL-4444-4444', // shared mutual candidate
      'FL-4444-4444', // duplicate in same circle
      'FL-5555-5555', // single mutual candidate
      'FL-6666-6666', // opted-out candidate
      'FL-7777-7777', // dismissed candidate
      'FL-8888-8888', // unhydrated candidate
      'invalid-code',
    ],
    updatedAt: 5000,
  });
  const circleB = sanitizeFriendCircleRecord({
    playerId: 'FL-3333-3333',
    friendIds: ['FL-4444-4444', 'FL-2222-2222'],
    updatedAt: 7000,
  });
  assert.ok(circleA && circleB);

  const myFriends = [
    { playerId: 'FL-2222-2222', username: 'Ana' },
    { playerId: 'FL-3333-3333', username: 'Luis' },
  ];
  const circlesByFriendId = {
    'FL-2222-2222': circleA,
    'FL-3333-3333': circleB,
  };
  const hydratedProfiles = {
    'FL-4444-4444': {
      summary: {
        playerId: 'FL-4444-4444',
        username: 'Marta',
        avatar: null,
        equippedBadgeIds: [],
        equippedTitleId: null,
        showBadges: false,
      },
      showInFriendsOfFriends: true,
    },
    'FL-5555-5555': {
      summary: {
        playerId: 'FL-5555-5555',
        username: 'Carlos',
        avatar: null,
        equippedBadgeIds: [],
        equippedTitleId: null,
        showBadges: false,
      },
      showInFriendsOfFriends: true,
    },
    'FL-6666-6666': {
      summary: {
        playerId: 'FL-6666-6666',
        username: 'Oculto',
        avatar: null,
        equippedBadgeIds: [],
        equippedTitleId: null,
        showBadges: false,
      },
      showInFriendsOfFriends: false,
    },
  };

  // Without requireHydratedProfile, unhydrated candidate appears for lookup discovery,
  // while opted-out, self, existing friends, and dismissed IDs are excluded
  const rawList = deriveFriendOfFriendCandidates({
    ownPlayerId: ownId,
    myFriends,
    circlesByFriendId,
    dismissedIds: new Set(['FL-7777-7777']),
    hydratedProfiles,
    requireHydratedProfile: false,
  });
  assert.deepEqual(
    rawList.map((c) => c.playerId),
    ['FL-4444-4444', 'FL-5555-5555', 'FL-8888-8888']
  );

  // With requireHydratedProfile=true, only verified opted-in candidates appear
  const verified = deriveFriendOfFriendCandidates({
    ownPlayerId: ownId,
    myFriends,
    circlesByFriendId,
    dismissedIds: new Set(['FL-7777-7777']),
    hydratedProfiles,
    requireHydratedProfile: true,
  });
  assert.deepEqual(
    verified.map((c) => [c.playerId, c.summary.username, c.mutualFriendNames]),
    [
      ['FL-4444-4444', 'Marta', ['Ana', 'Luis']],
      ['FL-5555-5555', 'Carlos', ['Ana']],
    ]
  );
  assert.equal(verified[0].note, 'Amigo de Ana y Luis');
  assert.equal(verified[1].note, 'Amigo de Ana');
  assert.equal(formatMutualFriendsNote(['Ana', 'Luis', 'Sofía']), 'Amigo de Ana, Luis y 1 más');

  // Higher-priority direct sources rank above friend_of_friend and keep mutual metadata
  const directReaction = sanitizeRecommendedFriend(
    {
      summary: {
        playerId: 'FL-5555-5555',
        username: 'Carlos',
        avatar: null,
        equippedBadgeIds: [],
        equippedTitleId: null,
        showBadges: false,
      },
      source: 'reaction',
      createdAt: 1000,
      note: 'Reaccionó a tu vitrina',
    },
    ownId
  );
  assert.ok(directReaction);
  const merged = mergeRecommendedFriends(
    [],
    [...verified, directReaction],
    new Set(['FL-2222-2222', 'FL-3333-3333']),
    new Set(),
    ownId
  );
  assert.deepEqual(
    merged.map((m) => [m.playerId, m.source]),
    [
      ['FL-5555-5555', 'reaction'],
      ['FL-4444-4444', 'friend_of_friend'],
    ]
  );
  assert.deepEqual(merged[0].mutualFriendIds, ['FL-2222-2222']);
});

test('chat message emoji reactions validate, replace, toggle off, persist, and group cleanly', () => {
  const me = 'FL-AAAA-BBBB';
  const friend = 'FL-CCCC-DDDD';

  // Rejects invalid emoji and self-reaction event
  assert.equal(
    sanitizeChatReactionEvent({
      messageId: 'msg_1',
      targetCode: friend,
      fromId: me,
      emoji: 'NOT_AN_EMOJI',
      updatedAt: 1000,
    }),
    null
  );
  assert.equal(
    sanitizeChatReactionEvent({
      messageId: 'msg_1',
      targetCode: me,
      fromId: me,
      emoji: '❤️',
      updatedAt: 1000,
    }),
    null
  );
  // Accepts removal event (emoji: '')
  const removeEvt = sanitizeChatReactionEvent({
    messageId: 'msg_1',
    targetCode: friend,
    fromId: me,
    emoji: '',
    updatedAt: 2000,
  });
  assert.ok(removeEvt);
  assert.equal(removeEvt.emoji, '');

  let history: Record<string, ChatMessagePayload[]> = appendChatMessage({}, friend, {
    id: 'msg_1',
    fromId: friend,
    toId: me,
    text: '¡Qué buena carta!',
    card: null,
    createdAt: 1000,
  });

  // Add heart reaction from me
  history = applyChatMessageReaction(history, friend, 'msg_1', me, '❤️');
  assert.deepEqual(history[friend][0].reactions, { [me]: '❤️' });

  // Add same heart reaction from friend -> grouped count 2, mine true
  history = applyChatMessageReaction(history, friend, 'msg_1', friend, '❤️');
  assert.deepEqual(groupMessageReactions(history[friend][0].reactions, me), [
    { emoji: '❤️', count: 2, mine: true },
  ]);

  // Replace my reaction with fire -> two distinct groups
  history = applyChatMessageReaction(history, friend, 'msg_1', me, '🔥');
  assert.deepEqual(groupMessageReactions(history[friend][0].reactions, me), [
    { emoji: '🔥', count: 1, mine: true },
    { emoji: '❤️', count: 1, mine: false },
  ]);

  // Persistence round-trip preserves sanitized reactions and strips invalid ones
  const persisted = sanitizeChatHistoryMap({
    [friend]: [
      {
        ...history[friend][0],
        reactions: { ...history[friend][0].reactions, 'FL-EEEE-FFFF': 'INVALID' },
      },
    ],
  });
  assert.deepEqual(persisted[friend][0].reactions, { [me]: '🔥', [friend]: '❤️' });

  // Remove both reactions -> reactions field omitted
  history = applyChatMessageReaction(history, friend, 'msg_1', me, '');
  history = applyChatMessageReaction(history, friend, 'msg_1', friend, '');
  assert.equal(history[friend][0].reactions, undefined);
});

test('appendChatMessage preserves causal order under clock drift and breaks same-ms ties deterministically', () => {
  const me = 'FL-AAAA-BBBB';
  const friend = 'FL-CCCC-DDDD';

  let history: Record<string, ChatMessagePayload[]> = {};
  // First message arrives at t=10_000
  history = appendChatMessage(
    history,
    friend,
    { id: 'm1', fromId: me, toId: friend, text: 'primero', card: null, createdAt: 10_000 },
    { preserveCausalOrder: true, nowMs: 10_000 }
  );
  // Friend reply arrives live, but friend's clock is 60s behind (t=-50_000 relative)
  history = appendChatMessage(
    history,
    friend,
    { id: 'm2', fromId: friend, toId: me, text: 'segundo', card: null, createdAt: 5_000 },
    { preserveCausalOrder: true, nowMs: 10_500 }
  );
  // Another message arrives live while previous message timestamp is slightly in the future
  history = appendChatMessage(
    history,
    friend,
    { id: 'm3', fromId: me, toId: friend, text: 'tercero', card: null, createdAt: 10_400 },
    { preserveCausalOrder: true, nowMs: 10_400 }
  );
  assert.deepEqual(
    history[friend].map((m) => m.id),
    ['m1', 'm2', 'm3']
  );
  assert.ok(history[friend][0].createdAt < history[friend][1].createdAt);
  assert.ok(history[friend][1].createdAt < history[friend][2].createdAt);

  // sanitizeChatHistoryMap sorts deterministically by createdAt then id
  const sanitized = sanitizeChatHistoryMap({
    [friend]: [
      { id: 'z_msg', fromId: me, toId: friend, text: 'b', card: null, createdAt: 5000 },
      { id: 'a_msg', fromId: friend, toId: me, text: 'a', card: null, createdAt: 5000 },
      { id: 'early', fromId: me, toId: friend, text: '0', card: null, createdAt: 1000 },
    ],
  });
  assert.deepEqual(
    sanitized[friend].map((m) => m.id),
    ['early', 'a_msg', 'z_msg']
  );
});
