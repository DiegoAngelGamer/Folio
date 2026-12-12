import test from 'node:test';
import assert from 'node:assert/strict';
import { FINISHES } from '../data/finishes';
import {
  computeLenticularPhaseWeights,
  computePointerOptics,
  createThermalFieldState,
  dampValue,
  FINISH_SHADER_INDEX,
  injectThermalSample,
  isHighEnergyFinish,
  sampleCosineIridescence,
  stepThermalField,
  THEME_SHADER_INDEX,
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

  for (const ch of [...pyraRgb, ...mythraRgb, ...malasRgb]) {
    assert.ok(ch >= 0 && ch <= 255);
  }
  assert.ok(pyraRgb[0] > pyraRgb[2], 'Ruby fire should favor red over blue');
  assert.ok(mythraRgb[0] > 170 && mythraRgb[1] > 160, 'Solar light should be bright gold/white');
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

test('isHighEnergyFinish identifies foil and optical finishes', () => {
  assert.equal(isHighEnergyFinish('matte'), false);
  assert.equal(isHighEnergyFinish('holo'), true);
  assert.equal(isHighEnergyFinish('starlight'), true);
  assert.equal(isHighEnergyFinish('lenticular'), true);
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
