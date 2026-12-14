import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceTrackPosition,
  BALATRO_MAIN_THEME_URL,
  BALATRO_THEME_LOOP_SPEC,
  buildSeamlessLoopChannelData,
  computeEffectiveMusicGain,
  computeSeamlessLoopBufferParams,
  resolveAudioProxyUrl,
  sanitizeMusicPrefs,
  wrapTrackPosition,
} from './daglatroMusicLogic';

test('computeSeamlessLoopBufferParams aligns 48 bars of 7/4 @ 108 BPM after trimming MP3 silence', () => {
  const sr = 48000;
  const totalFrames = Math.round(227.304 * sr);
  const params = computeSeamlessLoopBufferParams(sr, totalFrames, BALATRO_THEME_LOOP_SPEC);

  assert.equal(params.trimStartSample, Math.round(0.0585 * sr));
  assert.ok(params.loopStartSample > 0);
  assert.ok(params.loopEndSample === params.trimmedLength);
  assert.equal(params.crossfadeSamples, Math.round(0.035 * sr));

  const loopSpanSec = params.loopEndSec - params.loopStartSec;
  const expected48BarsSec = 48 * (7 * (60 / 108)); // 186.666667s
  assert.ok(Math.abs(loopSpanSec - expected48BarsSec) < 0.002, `loopSpan=${loopSpanSec}`);
});

test('buildSeamlessLoopChannelData trims silence and applies equal-power pre-seam blend smoothly', () => {
  const sr = 1000;
  // Create 20s fake audio buffer with Bar S at 5.0s and Bar E+1 at 15.0s
  const spec = {
    bpm: 108,
    beatsPerBar: 7,
    playbackRate: 0.7 / 0.72,
    introTrimSec: 0.1,
    loopStartSec: 5.1,
    loopEndSec: 15.1,
    crossfadeSec: 0.05,
    fadeInMs: 850,
    fadeOutMs: 650,
  };
  const total = 16000;
  const chL = new Float32Array(total);
  // Fill silence in 0..100, +1.0 in main body, +0.2 right before loopStart (4.9..5.1)
  for (let i = 100; i < total; i++) chL[i] = 1.0;
  for (let i = 5050; i < 5100; i++) chL[i] = 0.0;

  const result = buildSeamlessLoopChannelData([chL], sr, spec);
  assert.equal(result.channels.length, 1);
  assert.equal(result.params.trimmedLength, 15000);
  assert.equal(result.params.loopStartSample, 5000);
  assert.equal(result.params.loopEndSample, 15000);
  assert.equal(result.params.crossfadeSamples, 50);

  const out = result.channels[0];
  // Sample 0 gets de-clicked to 0
  assert.equal(out[0], 0);
  // Tail end approaches pre-loopStart value (0.0) right at loopEndSample - 1!
  assert.ok(out[14999] < 0.05, `Expected smooth fade into loopStart, got ${out[14999]}`);
  // Mid-crossfade retains smooth cosine weight
  assert.ok(out[14974] > 0.6 && out[14974] < 0.8);
  // Zero NaNs
  for (let i = 0; i < out.length; i++) {
    assert.ok(Number.isFinite(out[i]));
  }
});

test('wrapTrackPosition wraps eternal loops cleanly back into [loopStart, loopEnd)', () => {
  const loopStart = 38.8924;
  const loopEnd = 225.559;
  const span = loopEnd - loopStart;

  assert.equal(wrapTrackPosition(-5, loopStart, loopEnd), 0);
  assert.equal(wrapTrackPosition(12.5, loopStart, loopEnd), 12.5);
  assert.ok(Math.abs(wrapTrackPosition(loopEnd, loopStart, loopEnd) - loopStart) < 1e-6);
  assert.ok(Math.abs(wrapTrackPosition(loopEnd + 15.25, loopStart, loopEnd) - (loopStart + 15.25)) < 1e-6);
  assert.ok(
    Math.abs(wrapTrackPosition(loopEnd + span * 3 + 42.1, loopStart, loopEnd) - (loopStart + 42.1)) < 1e-6
  );
  assert.ok(Math.abs(BALATRO_THEME_LOOP_SPEC.playbackRate - 35 / 36) < 1e-12);
  const advanced = advanceTrackPosition(10, 72, BALATRO_THEME_LOOP_SPEC.playbackRate, loopStart, loopEnd);
  assert.ok(Math.abs(advanced - 80) < 1e-6);
});

test('computeEffectiveMusicGain respects enablement, active section, music mute, master mute, and volume curve', () => {
  assert.equal(
    computeEffectiveMusicGain({ volume: 0.8, musicMuted: false, masterMuted: false, inDaglatro: true, enabled: false }),
    0
  );
  assert.equal(
    computeEffectiveMusicGain({ volume: 0.8, musicMuted: false, masterMuted: false, inDaglatro: false, enabled: true }),
    0
  );
  assert.equal(
    computeEffectiveMusicGain({ volume: 0.8, musicMuted: true, masterMuted: false, inDaglatro: true, enabled: true }),
    0
  );
  assert.equal(
    computeEffectiveMusicGain({ volume: 0.8, musicMuted: false, masterMuted: true, inDaglatro: true, enabled: true }),
    0
  );
  const activeGain = computeEffectiveMusicGain({
    volume: 1,
    musicMuted: false,
    masterMuted: false,
    inDaglatro: true,
    enabled: true,
  });
  assert.ok(activeGain > 0.5 && activeGain <= 0.85);
});

test('sanitizeMusicPrefs and resolveAudioProxyUrl normalize malformed inputs safely', () => {
  const clean = sanitizeMusicPrefs({ enabled: 1, muted: false, volume: 2.5, lastOffsetSec: -10 });
  assert.equal(clean.enabled, true);
  assert.equal(clean.muted, false);
  assert.equal(clean.volume, 1);
  assert.equal(clean.lastOffsetSec, 0);

  const proxy = resolveAudioProxyUrl();
  assert.ok(proxy.startsWith('/api/audio-proxy?url='));
  assert.ok(proxy.includes(encodeURIComponent(BALATRO_MAIN_THEME_URL)));
});
