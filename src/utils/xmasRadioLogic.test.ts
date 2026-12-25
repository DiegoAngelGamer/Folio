import test from 'node:test';
import assert from 'node:assert/strict';
import {
  distanceToRect,
  formatTrackTime,
  getNextTrackIndex,
  getPrevTrackIndex,
  getRandomTrackIndex,
  isPointerFarFromRects,
  XMAS_RADIO_PLAYLIST,
} from './xmasRadioLogic';
import { CARD_MAP } from '../data/catalog';
import { CHRISTMAS_2026_GIFT_CARD_ID } from './gameLogic';
import { FINISH_SHADER_INDEX, THEME_SHADER_INDEX } from './shaderMath';

test('XMAS_RADIO_PLAYLIST preserves bottom-to-top screenshot order and adds Last Christmas plus classics', () => {
  assert.equal(XMAS_RADIO_PLAYLIST.length, 14);
  assert.deepEqual(
    XMAS_RADIO_PLAYLIST.slice(0, 6).map((t) => `${t.title} — ${t.artist}`),
    [
      "It's the Most Wonderful Time of the Year — Andy Williams",
      "It's Beginning to Look a Lot Like Christmas — Michael Bublé",
      "Rockin' Around The Christmas Tree — Brenda Lee",
      'Let It Snow! Let It Snow! Let It Snow! — Dean Martin',
      'Santa Claus Is Coming To Town — Frank Sinatra',
      'Jingle Bell Rock — Bobby Helms',
    ]
  );
  assert.ok(
    XMAS_RADIO_PLAYLIST.some((t) => t.title === 'Last Christmas' && t.artist === 'Wham!')
  );
  for (const track of XMAS_RADIO_PLAYLIST) {
    assert.ok(track.videoId.length >= 10, `Missing videoId for ${track.title}`);
  }
});

test('next, prev, and random wrap cleanly across all tracks without repeating current in random mode', () => {
  const last = XMAS_RADIO_PLAYLIST.length - 1;
  assert.equal(getNextTrackIndex(0), 1);
  assert.equal(getNextTrackIndex(last), 0);
  assert.equal(getPrevTrackIndex(0), last);
  assert.equal(getPrevTrackIndex(3), 2);

  assert.equal(getRandomTrackIndex(0, 1, () => 0.9), 0);
  for (const sample of [0, 0.25, 0.5, 0.75, 0.999]) {
    const picked = getRandomTrackIndex(6, XMAS_RADIO_PLAYLIST.length, () => sample);
    assert.ok(picked >= 0 && picked < XMAS_RADIO_PLAYLIST.length);
    assert.notEqual(picked, 6);
  }
});

test('formatTrackTime formats mm:ss cleanly and clamps invalid values', () => {
  assert.equal(formatTrackTime(-5), '0:00');
  assert.equal(formatTrackTime(NaN), '0:00');
  assert.equal(formatTrackTime(0), '0:00');
  assert.equal(formatTrackTime(65.8), '1:05');
  assert.equal(formatTrackTime(182), '3:02');
});

test('isPointerFarFromRects keeps popover open until cursor moves well outside threshold', () => {
  const trigger = { left: 100, top: 20, right: 220, bottom: 50 };
  const popover = { left: 80, top: 58, right: 396, bottom: 420 };

  assert.equal(distanceToRect(150, 35, trigger), 0);
  assert.equal(isPointerFarFromRects(150, 35, [trigger, popover], 96), false);
  // Slightly outside popover edge (40px away): must stay open
  assert.equal(isPointerFarFromRects(436, 200, [trigger, popover], 96), false);
  // Exactly on margin (96px away): still stays open
  assert.equal(isPointerFarFromRects(492, 200, [trigger, popover], 96), false);
  // Clearly far away (120px away): closes
  assert.equal(isPointerFarFromRects(516, 200, [trigger, popover], 96), true);
  // Null rects safely close
  assert.equal(isPointerFarFromRects(150, 35, [null, undefined], 96), true);
});

test('Miku & Teto Dec 25 card keeps finish navidena with special festivo-especial shader theme', () => {
  const card = CARD_MAP[CHRISTMAS_2026_GIFT_CARD_ID];
  assert.ok(card);
  assert.equal(card.defaultFinishId, 'navidena');
  assert.equal(card.customShaderTheme, 'festivo-especial');
  assert.equal(FINISH_SHADER_INDEX[card.defaultFinishId], 24);
  assert.equal(THEME_SHADER_INDEX['festivo-especial'], 13);
});
