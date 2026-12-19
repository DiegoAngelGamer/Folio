import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHRISTMAS_BGM_BASE_VOLUME,
  SFX_MASTER_BASE_GAIN,
  clampAudioLevel,
  computeDropdownCoords,
  computeScaledGain,
  formatVolumePercent,
  sanitizeAudioMixerPrefs,
} from './audioMixer';

test('clampAudioLevel clamps invalid and out-of-range values cleanly', () => {
  assert.equal(clampAudioLevel(-0.5), 0);
  assert.equal(clampAudioLevel(1.4), 1);
  assert.equal(clampAudioLevel(0.456), 0.46);
  assert.equal(clampAudioLevel(Number.NaN, 0.8), 0.8);
  assert.equal(clampAudioLevel('bad', 0.5), 0.5);
});

test('sanitizeAudioMixerPrefs defaults to full relative scale when unset or corrupt', () => {
  assert.deepEqual(sanitizeAudioMixerPrefs(null), { musicVolume: 1, sfxVolume: 1 });
  assert.deepEqual(sanitizeAudioMixerPrefs({ musicVolume: 0.35, sfxVolume: 2 }), {
    musicVolume: 0.35,
    sfxVolume: 1,
  });
});

test('computeScaledGain scales Christmas BGM and SFX base levels accurately', () => {
  assert.equal(computeScaledGain(CHRISTMAS_BGM_BASE_VOLUME, 0), 0);
  assert.equal(computeScaledGain(CHRISTMAS_BGM_BASE_VOLUME, 0.5), 0.18);
  assert.equal(computeScaledGain(CHRISTMAS_BGM_BASE_VOLUME, 1), 0.36);
  assert.equal(computeScaledGain(SFX_MASTER_BASE_GAIN, 0.25), 0.22);
});

test('formatVolumePercent displays rounded percentage labels', () => {
  assert.equal(formatVolumePercent(0), '0%');
  assert.equal(formatVolumePercent(0.5), '50%');
  assert.equal(formatVolumePercent(0.734), '73%');
  assert.equal(formatVolumePercent(1), '100%');
});

test('computeDropdownCoords aligns right-edge below trigger and clamps inside viewport', () => {
  const desktop = computeDropdownCoords(
    { left: 1200, top: 60, right: 1320, bottom: 84, width: 120, height: 24 },
    236,
    132,
    1440,
    900
  );
  assert.equal(desktop.placement, 'below');
  assert.equal(desktop.left, 1084);
  assert.equal(desktop.top, 92);

  // Near left edge on narrow mobile screen -> clamps to margin
  const leftClamp = computeDropdownCoords(
    { left: 12, top: 60, right: 110, bottom: 84, width: 98, height: 24 },
    236,
    132,
    390,
    844
  );
  assert.equal(leftClamp.left, 10);
  assert.equal(leftClamp.placement, 'below');

  // Near bottom of viewport -> flips above
  const flipAbove = computeDropdownCoords(
    { left: 200, top: 760, right: 360, bottom: 790, width: 160, height: 30 },
    236,
    132,
    400,
    820
  );
  assert.equal(flipAbove.placement, 'above');
  assert.equal(flipAbove.top, 620);
});
