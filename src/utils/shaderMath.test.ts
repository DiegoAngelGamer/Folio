import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_FINISHES, FINISHES } from '../data/finishes';
import {
  computeLenticularChromaticDispersion,
  computeLenticularPhaseWeights,
  computeLenticularSweep,
  computeLenticularThreePhaseWeights,
  computePointerOptics,
  computeThermalSecretReveal,
  createThermalFieldState,
  dampValue,
  FINISH_SHADER_INDEX,
  injectThermalSample,
  isHighEnergyFinish,
  sampleCosineIridescence,
  stepThermalField,
  THEME_SHADER_INDEX,
  wrapAngleDeg,
} from './shaderMath';

test('FINISH_SHADER_INDEX covers all 21 finishes uniquely from 0 to 20', () => {
  const indices = FINISHES.map((f) => FINISH_SHADER_INDEX[f.id]);
  assert.equal(indices.length, 21);
  assert.equal(new Set(indices).size, 21);
  assert.equal(Math.min(...indices), 0);
  assert.equal(Math.max(...indices), 20);
  assert.equal(THEME_SHADER_INDEX['ruby-fire'], 1);
  assert.equal(THEME_SHADER_INDEX['solar-light'], 2);
  assert.equal(THEME_SHADER_INDEX['emerald-aether'], 5);
  assert.equal(THEME_SHADER_INDEX['aegis-crimson'], 6);
  assert.equal(THEME_SHADER_INDEX['dual-aegis'], 7);
  assert.equal(THEME_SHADER_INDEX['nihility-crimson'], 8);
  assert.equal(THEME_SHADER_INDEX['nihility-fire'], 9);
  assert.equal(FINISH_SHADER_INDEX['terciopelo-vampirico'], 31);
});

test('computePointerOptics maps center and corners deterministically', () => {
  const center = computePointerOptics(0.5, 0.5);
  assert.equal(center.rotX, 0);
  assert.equal(center.rotY, 0);
  assert.equal(center.fromCenter, 0);
  assert.equal(center.bgX, 50);
  assert.equal(center.bgY, 50);

  const corner = computePointerOptics(1, 0, 15);
  assert.equal(corner.rotY, 15);
  assert.equal(corner.rotX, 15);
  assert.ok(Math.abs(corner.fromCenter - 1) < 1e-6);
});

test('dampValue smoothly approaches target without overshooting', () => {
  const next = dampValue(0, 10, 12, 0.016);
  assert.ok(next > 0 && next < 10);
  assert.equal(dampValue(5, 10, 12, 0), 5);
});

test('sampleCosineIridescence returns bounded sRGB channels with thematic warmth', () => {
  const pyraRgb = sampleCosineIridescence(0.05, 'ruby-fire');
  const mythraRgb = sampleCosineIridescence(0.05, 'solar-light');
  const malasRgb = sampleCosineIridescence(0.1, 'void-violet');
  const nihilityBlack = sampleCosineIridescence(0.02, 'nihility-crimson');
  const nihilityBlood = sampleCosineIridescence(0.32, 'nihility-crimson');
  const nihilityWhite = sampleCosineIridescence(0.68, 'nihility-crimson');
  const nihilityFire = sampleCosineIridescence(0.32, 'nihility-fire');

  for (const ch of [...pyraRgb, ...mythraRgb, ...malasRgb, ...nihilityBlack, ...nihilityBlood, ...nihilityWhite, ...nihilityFire]) {
    assert.ok(ch >= 0 && ch <= 255);
  }
  assert.ok(pyraRgb[0] > pyraRgb[2], 'Ruby fire should favor red over blue');
  assert.ok(mythraRgb[0] > 170 && mythraRgb[1] > 160, 'Solar light should be bright gold/white');
  assert.ok(nihilityBlack[0] < 30 && nihilityBlack[1] < 30 && nihilityBlack[2] < 30, 'Nihility dark phase should be near obsidian black');
  assert.ok(nihilityBlood[0] > 180 && nihilityBlood[1] < 40 && nihilityBlood[2] < 40, 'Nihility crimson phase should be blood-red');
  assert.ok(nihilityWhite[0] > 235 && nihilityWhite[1] > 235 && nihilityWhite[2] > 235, 'Nihility highlight phase should be stark white');
  assert.ok(nihilityFire[0] > nihilityFire[2], 'Nihility fire blend should carry intense red/ember dominance');

  // Verify emerald-aether keeps jewel green character across full phase cycle without neon Color Dodge blowout
  let emeraldGreenPeak = 0;
  let emeraldGreenSum = 0;
  const steps = 20;
  for (let i = 0; i < steps; i++) {
    const rgb = sampleCosineIridescence(i / steps, 'emerald-aether');
    for (const ch of rgb) {
      assert.ok(ch >= 0 && ch <= 255);
    }
    assert.ok(rgb[1] > rgb[0], 'Emerald aether should stay greener than red');
    emeraldGreenPeak = Math.max(emeraldGreenPeak, rgb[1]);
    emeraldGreenSum += rgb[1];
  }
  assert.ok(emeraldGreenPeak <= 170, `Emerald peak green (${emeraldGreenPeak}) must stay bounded to avoid Color Dodge blowout`);
  assert.ok(emeraldGreenSum / steps <= 120, 'Emerald average green must remain calm and readable');
});

test('computeLenticularPhaseWeights transitions smoothly between 3 states', () => {
  const center = computeLenticularPhaseWeights(0);
  assert.deepEqual(center, [0, 1, 0]);

  const left = computeLenticularPhaseWeights(-18);
  assert.deepEqual(left, [1, 0, 0]);

  const right = computeLenticularPhaseWeights(18);
  assert.deepEqual(right, [0, 0, 1]);

  const mid = computeLenticularPhaseWeights(9);
  assert.ok(Math.abs(mid[1] - 0.5) < 1e-6 && Math.abs(mid[2] - 0.5) < 1e-6);
});

test('lenticular perspective-sweep optics wrap 360 orbits and peak dispersion on transitions', () => {
  assert.equal(wrapAngleDeg(360), 0);
  assert.equal(wrapAngleDeg(-360), 0);
  assert.ok(Math.abs(computeLenticularSweep(360, 0.5, 0.5)) < 1e-6);

  // Perspective wave shifts phase slightly across horizontal edges of the card
  const leftEdge = computeLenticularSweep(0, 0.05, 0.5);
  const rightEdge = computeLenticularSweep(0, 0.95, 0.5);
  assert.ok(leftEdge < 0 && rightEdge > 0);

  // Chromatic dispersion spikes at brisk flip curtain (~ +-0.35) and drops at center (0)
  const centerDisp = computeLenticularChromaticDispersion(0);
  const frontDisp = computeLenticularChromaticDispersion(0.35);
  assert.ok(frontDisp > 0.95 && centerDisp === 0);

  // 3-phase optical weights sum cleanly to 1.0 and snap briskly past +-0.48
  for (const s of [-1.2, -0.48, -0.35, 0, 0.35, 0.48, 1.2]) {
    const [wL, wC, wR] = computeLenticularThreePhaseWeights(s);
    assert.ok(Math.abs(wL + wC + wR - 1) < 1e-6);
  }
  assert.equal(computeLenticularThreePhaseWeights(-0.5)[0], 1);
  assert.equal(computeLenticularThreePhaseWeights(0)[1], 1);
  assert.equal(computeLenticularThreePhaseWeights(0.5)[2], 1);
});

test('isHighEnergyFinish identifies foil and optical finishes', () => {
  assert.equal(isHighEnergyFinish('matte'), false);
  assert.equal(isHighEnergyFinish('holo'), true);
  assert.equal(isHighEnergyFinish('starlight'), true);
  assert.equal(isHighEnergyFinish('lenticular'), true);
  assert.equal(FINISH_SHADER_INDEX['oro-macizo'], 21);
  assert.equal(isHighEnergyFinish('oro-macizo'), true);
});

test('thermal field builds multi-node stroke trails and cools down smoothly to rest', () => {
  let field = createThermalFieldState();
  field = injectThermalSample(field, 0.25, 0.25, 0.016);
  assert.ok(field.nodes[0].heat > 0.35);
  assert.equal(field.nodes[1].heat, 0);

  // Moving beyond threshold pushes previous node into trailing buffer
  field = injectThermalSample(field, 0.55, 0.45, 0.016);
  assert.ok(field.nodes[0].heat > 0.4);
  assert.ok(field.nodes[1].heat > 0.3);
  assert.ok(Math.abs(field.nodes[1].x - 0.25) < 1e-6);

  // Cooling after pointer leaves reduces heat monotonically and ages diffusion radius
  const afterHalfSec = stepThermalField(field, 0.08, false);
  assert.ok(afterHalfSec.hasActiveHeat);
  assert.ok(afterHalfSec.maxHeat < field.nodes[0].heat);
  assert.ok(afterHalfSec.state.nodes[0].age > 0);

  let cooling = afterHalfSec.state;
  for (let i = 0; i < 150; i++) {
    cooling = stepThermalField(cooling, 0.08, false).state;
  }
  assert.equal(stepThermalField(cooling, 0.08, false).hasActiveHeat, false);
  assert.equal(cooling.nodes[0].heat, 0);
});

test('computeThermalSecretReveal activates monotonically from local heat threshold', () => {
  assert.equal(computeThermalSecretReveal(0), 0);
  assert.equal(computeThermalSecretReveal(0.14), 0);
  const mid = computeThermalSecretReveal(0.31);
  assert.ok(mid > 0.45 && mid < 0.55);
  assert.equal(computeThermalSecretReveal(0.48), 1);
  assert.equal(computeThermalSecretReveal(1.0), 1);
});

test('Limited Editions map uniquely in FINISH_SHADER_INDEX (21..30) and qualify as high-energy finishes', () => {
  const allIndices = ALL_FINISHES.map((f) => FINISH_SHADER_INDEX[f.id]);
  assert.equal(allIndices.length, 31);
  assert.equal(new Set(allIndices).size, 31);
  assert.equal(FINISH_SHADER_INDEX['oro-macizo'], 21);
  assert.equal(FINISH_SHADER_INDEX['bajo-cero'], 22);
  assert.equal(FINISH_SHADER_INDEX['nevada'], 23);
  assert.equal(FINISH_SHADER_INDEX['navidena'], 24);
  assert.equal(FINISH_SHADER_INDEX['fuegos-artificiales'], 25);
  assert.equal(FINISH_SHADER_INDEX['tallado-madera'], 26);
  assert.equal(FINISH_SHADER_INDEX.corazones, 27);
  assert.equal(FINISH_SHADER_INDEX['lazo-carmesi'], 28);
  assert.equal(FINISH_SHADER_INDEX['petalo-sakura'], 29);
  assert.equal(FINISH_SHADER_INDEX['constelacion-duo'], 30);
  assert.equal(isHighEnergyFinish('oro-macizo'), true);
  assert.equal(isHighEnergyFinish('bajo-cero'), true);
  assert.equal(isHighEnergyFinish('nevada'), true);
  assert.equal(isHighEnergyFinish('navidena'), true);
  assert.equal(isHighEnergyFinish('fuegos-artificiales'), true);
  assert.equal(isHighEnergyFinish('tallado-madera'), true);
  assert.equal(isHighEnergyFinish('corazones'), true);
  assert.equal(isHighEnergyFinish('lazo-carmesi'), true);
  assert.equal(isHighEnergyFinish('petalo-sakura'), true);
  assert.equal(isHighEnergyFinish('constelacion-duo'), true);
});
