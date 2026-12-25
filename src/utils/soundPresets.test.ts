import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_FINISHES } from '../data/finishes';
import {
  BALATRO_CHIP_PITCH_MAX,
  BALATRO_SCORING_PITCH_BASE,
  BALATRO_SCORING_PITCH_MAX,
  RARITY_CHIME_PROFILES,
  SNAP_IMPACT_PROFILES,
  SURFACE_BRUSH_PROFILES,
  UI_SWITCH_PROFILES,
  clampPan,
  clampUnit,
  computeBalatroChipPitch,
  computeBalatroScoringPitch,
  computeHumanizedMultiplier,
  generatePinkNoiseSamples,
  getDaglatroScoringStepAudio,
} from './soundPresets';

test('SURFACE_BRUSH_PROFILES defines bounded acoustic profiles for all card finishes', () => {
  assert.equal(Object.keys(SURFACE_BRUSH_PROFILES).length, ALL_FINISHES.length);
  for (const finish of ALL_FINISHES) {
    const profile = SURFACE_BRUSH_PROFILES[finish.id as keyof typeof SURFACE_BRUSH_PROFILES];
    assert.ok(profile, `missing brush profile for ${finish.id}`);
    assert.ok(profile.minIntervalMs >= 80 && profile.minIntervalMs <= 200);
    assert.ok(profile.centerHz >= 1000 && profile.centerHz <= 6500);
    assert.ok(profile.gain > 0 && profile.gain <= 0.06);
    assert.ok(profile.durationSec >= 0.025 && profile.durationSec <= 0.06);
  }
  assert.ok(SURFACE_BRUSH_PROFILES.lenticular.ridgeTickHz! > 2000);
  assert.equal(SURFACE_BRUSH_PROFILES.linen.usePinkNoise, true);
});

test('RARITY_CHIME_PROFILES and SNAP_IMPACT_PROFILES escalate cleanly across rarity tiers', () => {
  assert.equal(RARITY_CHIME_PROFILES['Estándar'].notesHz.length, 0);
  assert.ok(RARITY_CHIME_PROFILES['Mítica'].notesHz.length > RARITY_CHIME_PROFILES['Especial'].notesHz.length);
  assert.ok(RARITY_CHIME_PROFILES['Mítica'].subBloomHz! > 0);
  assert.ok(SNAP_IMPACT_PROFILES['Mítica'].bodyGain > SNAP_IMPACT_PROFILES['Estándar'].bodyGain);
  assert.ok(SNAP_IMPACT_PROFILES['Mítica'].bodyEndHz < SNAP_IMPACT_PROFILES['Estándar'].bodyEndHz);
});

test('UI_SWITCH_PROFILES keeps mechanical switches snappy and non-fatiguing', () => {
  for (const [kind, p] of Object.entries(UI_SWITCH_PROFILES)) {
    assert.ok(p.durationSec <= 0.06, `${kind} duration too long`);
    assert.ok(p.clickGain > 0 && p.clickGain <= 0.08, `${kind} click gain out of bounds`);
    assert.ok(p.pingGain > 0 && p.pingGain <= 0.06, `${kind} ping gain out of bounds`);
  }
});

test('humanization, clamping, and pink noise generator remain bounded and stable', () => {
  assert.equal(clampUnit(-2), 0);
  assert.equal(clampUnit(3), 1);
  assert.equal(clampPan(-2), -0.85);
  assert.equal(clampPan(2), 0.85);

  const low = computeHumanizedMultiplier(0, 0.05);
  const high = computeHumanizedMultiplier(1, 0.05);
  assert.ok(Math.abs(low - 0.95) < 1e-6);
  assert.ok(Math.abs(high - 1.05) < 1e-6);

  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const pink = generatePinkNoiseSamples(1024, rng);
  assert.equal(pink.length, 1024);
  for (let i = 0; i < pink.length; i++) {
    assert.ok(pink[i] >= -1 && pink[i] <= 1);
  }
});

test('computeBalatroScoringPitch starts deeper than 1.0 and climbs monotonically with consecutive hits', () => {
  const first = computeBalatroScoringPitch(0);
  assert.equal(first, BALATRO_SCORING_PITCH_BASE);
  assert.ok(first < 1.0);

  let prev = first;
  for (let streak = 1; streak <= 12; streak++) {
    const next = computeBalatroScoringPitch(streak);
    assert.ok(next > prev, `pitch at streak ${streak} (${next}) must exceed previous (${prev})`);
    prev = next;
  }

  assert.equal(computeBalatroScoringPitch(-5), BALATRO_SCORING_PITCH_BASE);
  assert.equal(computeBalatroScoringPitch(Number.NaN), BALATRO_SCORING_PITCH_BASE);
  assert.equal(computeBalatroScoringPitch(80), BALATRO_SCORING_PITCH_MAX);
});

test('computeBalatroChipPitch dampens per-step escalation when total chip triggers are high', () => {
  assert.equal(computeBalatroChipPitch(0, 1), BALATRO_SCORING_PITCH_BASE);
  const sparseAtStep6 = computeBalatroChipPitch(6, 7);
  const denseAtStep6 = computeBalatroChipPitch(6, 22);
  assert.ok(denseAtStep6 > BALATRO_SCORING_PITCH_BASE);
  assert.ok(denseAtStep6 < sparseAtStep6, `expected dense (${denseAtStep6}) < sparse (${sparseAtStep6})`);
  assert.equal(computeBalatroChipPitch(120, 8), BALATRO_CHIP_PITCH_MAX);
  assert.ok(computeBalatroChipPitch(120, 120) < BALATRO_CHIP_PITCH_MAX);
});

test('getDaglatroScoringStepAudio tracks Chip and Mult pitch streaks independently', () => {
  const events = [
    { targetType: 'hand', tone: 'chips' },
    { targetType: 'card', tone: 'chips' },
    { targetType: 'card', tone: 'chips' },
    { targetType: 'joker', tone: 'money' },
    { targetType: 'joker', tone: 'mult' },
    { targetType: 'joker', tone: 'chips' },
    { targetType: 'joker', tone: 'xmult' },
  ] as const;

  assert.deepEqual(getDaglatroScoringStepAudio(events, 0), {
    kind: 'none',
    isXMult: false,
    streakIndex: 0,
    channelTotal: 0,
  });
  assert.deepEqual(getDaglatroScoringStepAudio(events, 1), {
    kind: 'chips',
    isXMult: false,
    streakIndex: 0,
    channelTotal: 3,
  });
  assert.deepEqual(getDaglatroScoringStepAudio(events, 2), {
    kind: 'chips',
    isXMult: false,
    streakIndex: 1,
    channelTotal: 3,
  });
  assert.deepEqual(getDaglatroScoringStepAudio(events, 3), {
    kind: 'money',
    isXMult: false,
    streakIndex: 0,
    channelTotal: 0,
  });
  // Mult channel starts at streak 0 independently of prior Chip triggers
  assert.deepEqual(getDaglatroScoringStepAudio(events, 4), {
    kind: 'mult',
    isXMult: false,
    streakIndex: 0,
    channelTotal: 2,
  });
  // Chip channel continues at streak 2 (only counting prior chip triggers)
  assert.deepEqual(getDaglatroScoringStepAudio(events, 5), {
    kind: 'chips',
    isXMult: false,
    streakIndex: 2,
    channelTotal: 3,
  });
  // Mult channel continues at streak 1
  assert.deepEqual(getDaglatroScoringStepAudio(events, 6), {
    kind: 'mult',
    isXMult: true,
    streakIndex: 1,
    channelTotal: 2,
  });
});


