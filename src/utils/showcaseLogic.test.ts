import assert from 'node:assert/strict';
import test from 'node:test';
import type { CollectorState, OwnedCardInstance } from '../types/cards';
import { evaluateNewAchievements } from './gameLogic';
import { createDefaultPlayerProfile } from './profileLogic';
import {
  autoArrangeCorkboardItems,
  clampShowcaseCardItem,
  clampShowcaseStickerItem,
  createDefaultShowcaseConfig,
  ensureShowcaseConfig,
  MAX_SHOWCASE_CARDS,
  MAX_SHOWCASE_STICKERS,
  normalizeShowcaseConfig,
  snapCoord,
  syncShowcaseSlotsFromConfig,
} from './showcaseLogic';

function makeCard(instanceId: string, cardId = 'xbc2-pyra'): OwnedCardInstance {
  return {
    instanceId,
    cardId,
    finishId: 'holo',
    serial: 1,
    pulledAt: '2026-01-01T00:00:00.000Z',
  };
}

function makeBaseState(cards: OwnedCardInstance[]): CollectorState {
  return {
    coins: 500,
    packsOpened: 0,
    tradesCompleted: 0,
    duplicatesSold: 0,
    dailyStreak: 0,
    lastDailyClaim: '',
    cards,
    albumSlots: {},
    showcaseSlots: [],
    unlockedAchievements: [],
    claimedAchievements: [],
    claimedBookRewards: [],
    inspectedWildcard: false,
    profile: createDefaultPlayerProfile(),
  };
}

test('createDefaultShowcaseConfig migrates legacy showcaseSlots cleanly', () => {
  const cfg = createDefaultShowcaseConfig(['c1:onetouch', 'c2:toploader', 'c1:toploader']);
  assert.equal(cfg.mode, 'gallery');
  assert.equal(cfg.theme, 'obsidian-vault');
  assert.equal(cfg.items.length, 2);
  assert.equal(cfg.items[0].instanceId, 'c1');
  assert.equal(cfg.items[0].caseStyle, 'onetouch');
  assert.equal(cfg.items[1].instanceId, 'c2');
  assert.equal(cfg.items[1].caseStyle, 'toploader');
});

test('clampShowcaseCardItem & clampShowcaseStickerItem enforce safe bounds', () => {
  const card = clampShowcaseCardItem({
    instanceId: 'abc',
    x: -50,
    y: 250,
    rotate: 99,
    scale: 5,
    tiltX: -80,
    tiltY: 80,
    zIndex: 500,
    caption: 'x'.repeat(100),
  });
  assert.equal(card.x, 8);
  assert.equal(card.y, 88);
  assert.equal(card.rotate, 25);
  assert.equal(card.scale, 1.4);
  assert.equal(card.tiltX, -24);
  assert.equal(card.tiltY, 24);
  assert.equal(card.zIndex, 99);
  assert.equal((card.caption ?? '').length, 32);

  const stk = clampShowcaseStickerItem({
    id: 's1',
    stickerId: 'unknown-sticker',
    x: 120,
    y: -10,
    rotate: -240,
    scale: 0.1,
    zIndex: 0,
  });
  assert.equal(stk.stickerId, 'star');
  assert.equal(stk.x, 96);
  assert.equal(stk.y, 5);
  assert.equal(stk.rotate, -180);
  assert.equal(stk.scale, 0.4);
  assert.equal(stk.zIndex, 1);
});

test('normalizeShowcaseConfig caps cards and stickers and preserves sync', () => {
  const rawItems = Array.from({ length: 12 }, (_, i) => ({
    instanceId: `inst-${i}`,
    caseStyle: i % 2 === 0 ? ('gold-frame' as const) : ('toploader' as const),
    fastener: 'pin-red' as const,
    x: 50,
    y: 50,
    rotate: 0,
    scale: 1,
    tiltX: 0,
    tiltY: 0,
    zIndex: i + 1,
  }));
  const rawStickers = Array.from({ length: 30 }, (_, i) => ({
    id: `stk-${i}`,
    stickerId: 'star',
    x: 50,
    y: 50,
    rotate: 0,
    scale: 1,
    zIndex: 20 + i,
  }));

  const normalized = normalizeShowcaseConfig({
    mode: 'corkboard',
    theme: 'cork-oak',
    items: rawItems,
    stickers: rawStickers,
  });
  assert.equal(normalized.items.length, MAX_SHOWCASE_CARDS);
  assert.equal(normalized.stickers.length, MAX_SHOWCASE_STICKERS);

  const synced = syncShowcaseSlotsFromConfig(normalized);
  assert.equal(synced.length, MAX_SHOWCASE_CARDS);
  assert.equal(synced[0], 'inst-0:onetouch');
  assert.equal(synced[1], 'inst-1:toploader');
});

test('ensureShowcaseConfig filters deleted cards out of showcase', () => {
  const cards = [makeCard('alive')];
  const cfg = ensureShowcaseConfig({
    cards,
    showcaseSlots: ['alive:onetouch', 'ghost:toploader'],
  });
  assert.equal(cfg.items.length, 1);
  assert.equal(cfg.items[0].instanceId, 'alive');
});

test('autoArrangeCorkboardItems and snapCoord produce clean layout values', () => {
  const items = [0, 1, 2].map((i) => clampShowcaseCardItem({ instanceId: `c-${i}` }, i));
  const arranged = autoArrangeCorkboardItems(items);
  assert.equal(arranged.length, 3);
  assert.notEqual(arranged[0].x, arranged[2].x);
  assert.equal(snapCoord(23.4, true), 25);
  assert.equal(snapCoord(23.46, false), 23.5);
});

test('profile and showcase achievements unlock when conditions are met', () => {
  const cards = [makeCard('c1'), makeCard('c2'), makeCard('c3'), makeCard('c4')];
  const state = makeBaseState(cards);

  // Default state should not unlock any of the 6 new customization achievements
  const initialUnlocked = evaluateNewAchievements(state);
  assert.equal(initialUnlocked.includes('ach-profile-username'), false);
  assert.equal(initialUnlocked.includes('ach-profile-bio'), false);
  assert.equal(initialUnlocked.includes('ach-profile-avatar'), false);
  assert.equal(initialUnlocked.includes('ach-showcase-first-decor'), false);
  assert.equal(initialUnlocked.includes('ach-showcase-stickers'), false);
  assert.equal(initialUnlocked.includes('ach-showcase-master'), false);

  // Customize username, bio, avatar, and corkboard showcase with 4 cards + 3 stickers
  const customized: CollectorState = {
    ...state,
    profile: {
      ...state.profile!,
      username: 'Noctis',
      bio: 'Coleccionando hologramas favoritos.',
      avatar: {
        instanceId: 'c1',
        cardId: 'xbc2-pyra',
        finishId: 'holo',
        tiltX: 0,
        tiltY: 0,
        rotateZ: 0,
        zoom: 1.2,
        panX: 0,
        panY: 0,
      },
    },
    showcaseConfig: normalizeShowcaseConfig({
      mode: 'corkboard',
      theme: 'cork-oak',
      items: cards.map((c, idx) => ({
        instanceId: c.instanceId,
        caseStyle: 'gold-frame',
        fastener: 'pin-red',
        x: 20 + idx * 18,
        y: 50,
        rotate: 2,
        scale: 1,
        tiltX: 0,
        tiltY: 0,
        zIndex: idx + 1,
      })),
      stickers: [0, 1, 2].map((i) => ({
        id: `stk-${i}`,
        stickerId: i === 0 ? 'note' : 'star',
        x: 15 + i * 25,
        y: 25,
        rotate: 0,
        scale: 1,
        zIndex: 20 + i,
        text: i === 0 ? 'Top!' : undefined,
      })),
    }),
  };

  const unlocked = evaluateNewAchievements(customized);
  assert.equal(unlocked.includes('ach-profile-username'), true);
  assert.equal(unlocked.includes('ach-profile-bio'), true);
  assert.equal(unlocked.includes('ach-profile-avatar'), true);
  assert.equal(unlocked.includes('ach-showcase-first-decor'), true);
  assert.equal(unlocked.includes('ach-showcase-stickers'), true);
  assert.equal(unlocked.includes('ach-showcase-master'), true);
});
