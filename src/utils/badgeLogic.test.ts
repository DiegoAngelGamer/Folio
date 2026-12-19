import assert from 'node:assert/strict';
import test from 'node:test';
import { ACHIEVEMENTS } from '../data/catalog';
import type { CollectorState } from '../types/cards';
import {
  getEquippedBadges,
  getUnlockedBadgeIds,
  isSecretDevBadgeCode,
  MAX_EQUIPPED_BADGES,
  PROFILE_BADGES,
} from './badgeLogic';
import { createDefaultPlayerProfile, ensurePlayerProfile } from './profileLogic';

function makeEmptyCollector(): CollectorState {
  return {
    coins: 100,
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
    profile: createDefaultPlayerProfile(),
  };
}

test('all non-secret badges reference valid ACHIEVEMENTS IDs', () => {
  const validIds = new Set(ACHIEVEMENTS.map((a) => a.id));
  const badgeIds = new Set<string>();
  for (const badge of PROFILE_BADGES) {
    assert.equal(badgeIds.has(badge.id), false, `Duplicate badge id: ${badge.id}`);
    badgeIds.add(badge.id);
    if (!badge.isDeveloperSecret) {
      assert.ok(badge.achievementId, `Badge ${badge.id} must link to an achievementId`);
      assert.ok(
        validIds.has(badge.achievementId),
        `Badge ${badge.id} references unknown achievement ${badge.achievementId}`
      );
    }
  }
});

test('secret developer badge stays locked unless unlocked via secret code', () => {
  assert.equal(isSecretDevBadgeCode('dagdev-folio'), true);
  assert.equal(isSecretDevBadgeCode('  DAGDEV-FOLIO  '), true);
  assert.equal(isSecretDevBadgeCode('wrong-code'), false);

  const collector = makeEmptyCollector();
  const lockedSet = getUnlockedBadgeIds(collector, collector.profile);
  assert.equal(lockedSet.has('badge-developer'), false);

  const devProfile = {
    ...collector.profile!,
    developerBadgeUnlocked: true,
    equippedBadgeIds: ['badge-developer'],
  };
  const unlockedSet = getUnlockedBadgeIds(collector, devProfile);
  assert.equal(unlockedSet.has('badge-developer'), true);
  const equipped = getEquippedBadges(devProfile, unlockedSet);
  assert.equal(equipped.length, 1);
  assert.equal(equipped[0].id, 'badge-developer');
});

test('getEquippedBadges deduplicates, ignores locked badges, preserves order, and caps at 5', () => {
  const collector = makeEmptyCollector();
  collector.unlockedAchievements = [
    'ach-absolute-cinema',
    'ach-mythic-3',
    'ach-finishes-21',
    'ach-xenoblade-all',
    'ach-ddlc-all',
    'ach-aa-all',
  ];
  const unlocked = getUnlockedBadgeIds(collector, collector.profile);
  const profile = {
    ...collector.profile!,
    equippedBadgeIds: [
      'badge-developer', // locked — must be ignored
      'badge-ddlc-all',
      'badge-mythic-3',
      'badge-ddlc-all', // duplicate — ignored
      'badge-absolute-cinema',
      'badge-finishes-21',
      'badge-xenoblade-all',
      'badge-aa-all', // exceeds MAX_EQUIPPED_BADGES
    ],
  };

  const equipped = getEquippedBadges(profile, unlocked);
  assert.equal(equipped.length, MAX_EQUIPPED_BADGES);
  assert.deepEqual(
    equipped.map((b) => b.id),
    [
      'badge-ddlc-all',
      'badge-mythic-3',
      'badge-absolute-cinema',
      'badge-finishes-21',
      'badge-xenoblade-all',
    ]
  );
});

test('ensurePlayerProfile preserves equippedBadgeIds, developerBadgeUnlocked, and showBadges', () => {
  const raw = {
    ...createDefaultPlayerProfile('Diego'),
    developerBadgeUnlocked: true,
    equippedBadgeIds: ['badge-developer', 'badge-mythic-3'],
    visibility: {
      ...createDefaultPlayerProfile('Diego').visibility,
      showBadges: false,
    },
  };
  const clean = ensurePlayerProfile(raw);
  assert.equal(clean.developerBadgeUnlocked, true);
  assert.deepEqual(clean.equippedBadgeIds, ['badge-developer', 'badge-mythic-3']);
  assert.equal(clean.visibility.showBadges, false);
});
