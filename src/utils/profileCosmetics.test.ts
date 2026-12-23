import assert from 'node:assert/strict';
import test from 'node:test';
import type { CollectorState, OwnedCardInstance } from '../types/cards';
import { BOOK_SERIES, CARD_MAP } from '../data/catalog';
import { getBookSeriesProgressMap, getCompletedBookSeriesIds, getOptimalBookCardIds } from './bookLogic';
import {
  canPurchaseThemeByBookSeries,
  clampProfileLighting,
  getUnlockedTitleIds,
  isFrameUnlocked,
  isThemeUnlocked,
  PROFILE_FRAMES,
  PROFILE_THEMES,
  PROFILE_TITLES,
} from './profileCosmetics';
import {
  appendGuestbookNote,
  buildOwnedCardSummary,
  compareCollections,
  computeWishlistMatches,
  getGuestbookWeekKey,
  hasSignedInWeek,
  MAX_GUESTBOOK_NOTES,
  MAX_WISHLIST_ITEMS,
  sanitizeGuestbookNote,
  sanitizeReactionCounts,
  sanitizeWishlist,
  type GuestbookNote,
} from './profileSocialExtras';
import { createDefaultPlayerProfile, ensurePlayerProfile } from './profileLogic';

function makeCard(instanceId: string, cardId: string, finishId: OwnedCardInstance['finishId'] = 'matte'): OwnedCardInstance {
  return {
    instanceId,
    cardId,
    finishId,
    serial: 1,
    pulledAt: '2026-01-01T00:00:00.000Z',
  };
}

function makeCollector(overrides: Partial<CollectorState> = {}): CollectorState {
  return {
    coins: 0,
    packsOpened: 0,
    tradesCompleted: 0,
    duplicatesSold: 0,
    dailyStreak: 0,
    lastDailyClaim: '',
    cards: [],
    albumSlots: {},
    showcaseSlots: [],
    unlockedAchievements: [],
    claimedAchievements: [],
    claimedBookRewards: [],
    inspectedWildcard: false,
    ...overrides,
  };
}

test('ensurePlayerProfile defaults discoverableInExplore to false and sets defaults', () => {
  const fresh = createDefaultPlayerProfile('Tester');
  assert.equal(fresh.visibility.discoverableInExplore, false);
  assert.equal(fresh.visibility.showFriendCode, false);
  assert.equal(fresh.visibility.showWishlist, true);
  assert.equal(fresh.visibility.showInFriendsOfFriends, true);
  assert.equal(fresh.equippedTitleId, 'title-pionero');
  assert.equal(fresh.profileThemeId, 'folio-tactical');
  assert.equal(fresh.profileFrameId, 'tactical');

  const restored = ensurePlayerProfile({ username: 'OldUser' } as Partial<typeof fresh> as typeof fresh, 'Fallback');
  assert.equal(restored.visibility.discoverableInExplore, false);
  assert.equal(restored.visibility.showFriendCode, false);
  assert.equal(restored.visibility.showWishlist, true);
  assert.equal(restored.visibility.showInFriendsOfFriends, true);
  assert.deepEqual(restored.wishlist, []);
});

test('all paid themes and frames respect 1000..22000 coin bounds', () => {
  assert.equal(PROFILE_THEMES[0].cost, 0);
  assert.equal(PROFILE_FRAMES[0].cost, 0);

  for (const theme of PROFILE_THEMES) {
    if (theme.cost > 0) {
      assert.ok(theme.cost >= 1000, `Theme ${theme.id} cost too low: ${theme.cost}`);
      assert.ok(theme.cost <= 22000, `Theme ${theme.id} cost too high: ${theme.cost}`);
    }
  }
  for (const frame of PROFILE_FRAMES) {
    if (frame.cost > 0) {
      assert.ok(frame.cost >= 1000, `Frame ${frame.id} cost too low: ${frame.cost}`);
      assert.ok(frame.cost <= 22000, `Frame ${frame.id} cost too high: ${frame.cost}`);
    }
  }

  assert.equal(isThemeUnlocked(PROFILE_THEMES[0], [], []), true);
  assert.equal(isThemeUnlocked(PROFILE_THEMES[1], [], []), false);
  assert.equal(isThemeUnlocked(PROFILE_THEMES[1], [PROFILE_THEMES[1].id], []), true);
  assert.equal(isFrameUnlocked(PROFILE_FRAMES[0], []), true);
  assert.equal(isFrameUnlocked(PROFILE_FRAMES[1], []), false);
  assert.equal(isFrameUnlocked(PROFILE_FRAMES[1], [PROFILE_FRAMES[1].id]), true);
});

test('getUnlockedTitleIds unlocks Pionero, Lenticular, Generoso, Explorador, Cronista, and series titles', () => {
  assert.ok(PROFILE_TITLES.length >= 25);

  const baseProfile = createDefaultPlayerProfile('A');
  const baseUnlocked = getUnlockedTitleIds(makeCollector(), baseProfile);
  assert.ok(baseUnlocked.has('title-pionero'));
  assert.ok(!baseUnlocked.has('title-cazador-lenticulares'));
  assert.ok(!baseUnlocked.has('title-generoso'));

  const progressedCollector = makeCollector({
    tradesCompleted: 2,
    packsOpened: 30,
    cards: [makeCard('i1', 'c1', 'lenticular')],
  });
  const progressedProfile = {
    ...baseProfile,
    exploreCount: 1,
    guestbookNotesSent: 1,
  };
  const unlocked = getUnlockedTitleIds(progressedCollector, progressedProfile, null, {
    Xenoblade: 12,
    'Pokémon': 21,
  });

  assert.ok(unlocked.has('title-cazador-lenticulares'));
  assert.ok(unlocked.has('title-generoso'));
  assert.ok(unlocked.has('title-abridor'));
  assert.ok(unlocked.has('title-explorador'));
  assert.ok(unlocked.has('title-cronista'));
  assert.ok(unlocked.has('title-egida'));
  assert.ok(unlocked.has('title-maestro-pokemon'));
});

test('clampProfileLighting sanitizes invalid color and clamps intensity', () => {
  const clamped = clampProfileLighting({ color: 'invalid', intensity: 250, vignette: 1 });
  assert.equal(clamped.color, 'neutral');
  assert.equal(clamped.intensity, 100);
  assert.equal(clamped.vignette, true);
});

test('guestbook validation and list cap work safely', () => {
  assert.equal(sanitizeGuestbookNote({ id: 'n1', fromId: 'bad', text: 'hola' }), null);
  const valid = sanitizeGuestbookNote({
    id: 'gb-1',
    fromId: 'FL-ABCD-EFGH',
    fromName: 'Luna\u0007',
    text: '¡Tremenda Lenticular!',
    createdAt: 1000,
  });
  assert.ok(valid);
  assert.equal(valid.fromName, 'Luna');

  const week1 = Date.parse('2026-12-08T12:00:00Z');
  const week2 = Date.parse('2026-12-15T12:00:00Z');
  assert.notEqual(getGuestbookWeekKey(week1), getGuestbookWeekKey(week2));

  // Enforce 1 signature per sender per week (keeps the earlier note)
  let weeklyList: GuestbookNote[] = [];
  weeklyList = appendGuestbookNote(weeklyList, {
    id: 'gb-w1-a',
    fromId: 'FL-ABCD-EFGH',
    fromName: 'Luna',
    text: 'Primera firma de la semana',
    createdAt: week1,
  });
  weeklyList = appendGuestbookNote(weeklyList, {
    id: 'gb-w1-b',
    fromId: 'FL-ABCD-EFGH',
    fromName: 'Luna',
    text: 'Segunda firma misma semana',
    createdAt: week1 + 3600_000,
  });
  assert.equal(weeklyList.length, 1);
  assert.equal(weeklyList[0].id, 'gb-w1-a');
  assert.equal(hasSignedInWeek(weeklyList, 'FL-ABCD-EFGH', getGuestbookWeekKey(week1)), true);
  assert.equal(hasSignedInWeek(weeklyList, 'FL-ABCD-EFGH', getGuestbookWeekKey(week2)), false);

  weeklyList = appendGuestbookNote(weeklyList, {
    id: 'gb-w2-a',
    fromId: 'FL-ABCD-EFGH',
    fromName: 'Luna',
    text: 'Firma semana siguiente',
    createdAt: week2,
  });
  assert.equal(weeklyList.length, 2);

  // List cap across distinct weeks
  let list: GuestbookNote[] = [];
  for (let i = 0; i < MAX_GUESTBOOK_NOTES + 5; i += 1) {
    list = appendGuestbookNote(list, {
      id: `gb-${i}`,
      fromId: 'FL-ABCD-EFGH',
      fromName: 'Luna',
      text: `nota ${i}`,
      createdAt: week1 + i * 7 * 86_400_000,
    });
  }
  assert.equal(list.length, MAX_GUESTBOOK_NOTES);
  // Deduplicates by id
  const deduped = appendGuestbookNote(list, list[0]);
  assert.equal(deduped.length, MAX_GUESTBOOK_NOTES);
});

test('reactions counts, wishlist cap, matching, and collection comparator', () => {
  const counts = sanitizeReactionCounts({ heart: 5.8, fire: -2, star: 'x', envy: 3 });
  assert.deepEqual(counts, { heart: 5, fire: 0, star: 0, envy: 3 });

  const wl = sanitizeWishlist([
    { cardId: 'a' },
    { cardId: 'a' },
    { cardId: 'b' },
    { cardId: 'c' },
    { cardId: 'd' },
    { cardId: 'e' },
    { cardId: 'f' },
  ]);
  assert.equal(wl.length, MAX_WISHLIST_ITEMS);

  const mySummary = buildOwnedCardSummary([
    makeCard('1', 'c1'),
    makeCard('2', 'c1'),
    makeCard('3', 'c2'),
  ]);
  assert.deepEqual(mySummary.ownedCardIds, ['c1', 'c2']);
  assert.deepEqual(mySummary.duplicateCardIds, ['c1']);

  const matches = computeWishlistMatches(
    [{ cardId: 'c3' }, { cardId: 'c4' }],
    ['c2', 'c3', 'c4'],
    ['c3'],
    [{ cardId: 'c1' }, { cardId: 'c2' }],
    mySummary.ownedCardIds,
    mySummary.duplicateCardIds
  );
  assert.deepEqual(matches.friendHasDuplicatesOfMine, ['c3']);
  assert.deepEqual(matches.friendOwnsOfMine, ['c4']);
  assert.deepEqual(matches.iHaveDuplicatesOfTheirs, ['c1']);
  assert.deepEqual(matches.iOwnOfTheirs, ['c2']);

  const comp = compareCollections(['c1', 'c2', 'c3'], ['c2', 'c3', 'c4', 'c5']);
  assert.deepEqual(comp.commonIds, ['c2', 'c3']);
  assert.deepEqual(comp.friendOnlyIds, ['c4', 'c5']);
  assert.deepEqual(comp.meOnlyIds, ['c1']);
  assert.equal(comp.similarityPct, 40);
});

test('series themes require completed Book series and banner picker requires optimal Book cards', () => {
  const validSeriesIds = new Set<string>(BOOK_SERIES.map((s) => s.id));
  for (const theme of PROFILE_THEMES) {
    if (theme.category === 'serie') {
      assert.ok(
        theme.requiredBookSeriesIds && theme.requiredBookSeriesIds.length > 0,
        `Series theme ${theme.id} missing requiredBookSeriesIds`
      );
      for (const reqId of theme.requiredBookSeriesIds) {
        assert.ok(validSeriesIds.has(reqId), `Theme ${theme.id} references unknown series ${reqId}`);
      }
      assert.equal(canPurchaseThemeByBookSeries(theme, new Set()), false);
      assert.equal(canPurchaseThemeByBookSeries(theme, new Set(theme.requiredBookSeriesIds)), true);
    } else {
      assert.equal(canPurchaseThemeByBookSeries(theme, new Set()), true);
    }
  }

  // Pick a real card from BOOK_SERIES whose defaultFinishId is NOT 'matte' (or test both default & wrong finish)
  const sampleCard = Object.values(CARD_MAP).find(
    (c) => !c.isProdigious && c.series !== 'Comodín' && c.defaultFinishId !== 'matte'
  );
  assert.ok(sampleCard);

  const nonOptimal = makeCard('inst-non-opt', sampleCard.id, 'matte');
  const optimal = makeCard('inst-opt', sampleCard.id, sampleCard.defaultFinishId);

  assert.equal(getOptimalBookCardIds([nonOptimal], { [sampleCard.id]: nonOptimal.instanceId }).has(sampleCard.id), false);
  assert.equal(getOptimalBookCardIds([optimal], { [sampleCard.id]: optimal.instanceId }).has(sampleCard.id), true);
  assert.equal(getOptimalBookCardIds([optimal], {}).has(sampleCard.id), false);

  const progress = getBookSeriesProgressMap(BOOK_SERIES, [], {});
  assert.equal(Object.keys(progress).length, BOOK_SERIES.length);
  assert.equal(getCompletedBookSeriesIds(BOOK_SERIES, [], {}).size, 0);
});
