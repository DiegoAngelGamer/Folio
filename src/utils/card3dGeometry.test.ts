import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BLEED_FACTOR,
  CAMERA_FOV_DEG,
  CARD_ASPECT,
  CARD_BACK_FRAGMENT_SHADER,
  CARD_CAMERA_Z,
  CARD_EDGE_FRAGMENT_SHADER,
  CARD_EDGE_VERTEX_SHADER,
  CARD_WORLD_H,
  CARD_WORLD_W,
  buildCardSlabGeometry,
  buildDieCutAcetateGeometry,
  computeBackMaskUv,
  computeCardCameraDistance,
  computeStageCameraDistance,
} from './card3dGeometry.ts';
import {
  CARD_FRAGMENT_SHADER,
  getCardFragmentShaderForFinish,
  getCardShaderVariantKey,
} from './cardShaderProgram.ts';

describe('card3dGeometry', () => {
  it('computes perspective camera distance so resting card spans 1 / BLEED_FACTOR of canvas', () => {
    const dist = computeCardCameraDistance(CAMERA_FOV_DEG, CARD_WORLD_H, BLEED_FACTOR);
    assert.ok(Math.abs(dist - CARD_CAMERA_Z) < 1e-6);
    const halfFov = (CAMERA_FOV_DEG * Math.PI) / 360;
    const visibleHeightAtOrigin = 2 * dist * Math.tan(halfFov);
    assert.ok(Math.abs(visibleHeightAtOrigin - CARD_WORLD_H * BLEED_FACTOR) < 1e-5);
    assert.ok(Math.abs(CARD_WORLD_W / CARD_WORLD_H - CARD_ASPECT) < 1e-6);

    const stageDist = computeStageCameraDistance(440, 363);
    const stageVisibleH = 2 * stageDist * Math.tan(halfFov);
    assert.ok(Math.abs(CARD_WORLD_H / stageVisibleH - 363 / 440) < 1e-5);
  });

  it('keeps standard card slab centered with 3 distinct material groups (front, back, rim)', () => {
    const geom = buildCardSlabGeometry(false);
    assert.equal(geom.groups.length, 3);
    assert.equal(geom.groups[0].materialIndex, 0);
    assert.equal(geom.groups[1].materialIndex, 1);
    assert.equal(geom.groups[2].materialIndex, 2);

    const pos = geom.getAttribute('position');
    const uv = geom.getAttribute('uv');
    assert.ok(pos.count > 24);

    // Check front face bounds & UVs remain inside [0..1]
    const g0 = geom.groups[0];
    for (let i = g0.start; i < g0.start + g0.count; i++) {
      assert.ok(pos.getZ(i) > 0, 'front vertices must lie on +Z side');
      assert.ok(uv.getX(i) >= 0 && uv.getX(i) <= 1);
      assert.ok(uv.getY(i) >= 0 && uv.getY(i) <= 1);
    }

    // Check back face bounds lie on -Z side
    const g1 = geom.groups[1];
    for (let i = g1.start; i < g1.start + g1.count; i++) {
      assert.ok(pos.getZ(i) < 0, 'back vertices must lie on -Z side');
    }
  });

  it('builds pierced die-cut chamfer geometry with extra interior cut walls and recessed optical acetate', () => {
    const stdGeom = buildCardSlabGeometry(false);
    const geom = buildCardSlabGeometry(true);
    assert.equal(geom.groups.length, 3);
    assert.ok(geom.groups[2].count > stdGeom.groups[2].count, 'pierced windows add beveled interior cut walls');
    assert.ok(geom.boundingSphere);
    // Card corner radius is ~1.23, well inside frustum height 3.30
    assert.ok(geom.boundingSphere.radius < 1.35);
    assert.ok(CARD_CAMERA_Z - geom.boundingSphere.radius > 3.2);

    const acetate = buildDieCutAcetateGeometry();
    const aPos = acetate.getAttribute('position');
    const aUv = acetate.getAttribute('uv');
    assert.ok(aPos.count >= 12);
    for (let i = 0; i < aPos.count; i++) {
      assert.equal(aPos.getZ(i), 0, 'acetate window sits strictly inside core z=0 plane');
      assert.ok(aUv.getX(i) >= 0 && aUv.getX(i) <= 1);
      assert.ok(aUv.getY(i) >= 0 && aUv.getY(i) <= 1);
    }
  });

  it('mirrors back-face UV horizontally into front art space for shape-adaptive silhouettes', () => {
    const [uLeft, vLeft] = computeBackMaskUv([0.1, 0.25], [1, 1, 0, 0]);
    assert.ok(Math.abs(uLeft - 0.9) < 1e-6);
    assert.ok(Math.abs(vLeft - 0.25) < 1e-6);

    const [uSub, vSub] = computeBackMaskUv([0.2, 0.5], [0.5, 0.8, 0.25, 0.1]);
    // frontU = 0.8 -> 0.8 * 0.5 + 0.25 = 0.65; v = 0.5 * 0.8 + 0.1 = 0.5
    assert.ok(Math.abs(uSub - 0.65) < 1e-6);
    assert.ok(Math.abs(vSub - 0.5) < 1e-6);
  });

  it('includes uHasAlphaMask silhouette discard hooks in front, back, and edge shaders', () => {
    assert.match(CARD_FRAGMENT_SHADER, /uniform float uHasAlphaMask/);
    assert.match(CARD_FRAGMENT_SHADER, /discard;/);
    assert.match(CARD_BACK_FRAGMENT_SHADER, /uniform float uHasAlphaMask/);
    assert.match(CARD_BACK_FRAGMENT_SHADER, /vec2 frontUv = vec2\(1\.0 - vUv\.x, vUv\.y\);/);
    assert.match(CARD_BACK_FRAGMENT_SHADER, /discard;/);
    assert.match(CARD_EDGE_VERTEX_SHADER, /varying vec2 vCardUv;/);
    assert.match(CARD_EDGE_FRAGMENT_SHADER, /uniform float uHasAlphaMask/);
    assert.match(CARD_EDGE_FRAGMENT_SHADER, /discard;/);
  });

  it('keeps uFinishMode == 26 GLSL identifiers valid and scoped (noise2 & woodAspectEdge)', () => {
    const mode26Idx = CARD_FRAGMENT_SHADER.indexOf('else if (uFinishMode == 26)');
    assert.ok(mode26Idx >= 0);
    const mode26Block = CARD_FRAGMENT_SHADER.slice(mode26Idx, mode26Idx + 2400);
    assert.doesNotMatch(mode26Block, /\bvalueNoise\s*\(/);
    assert.doesNotMatch(mode26Block, /\baspectEdge\b/);
    assert.match(mode26Block, /\bnoise2\s*\(/);
    assert.match(mode26Block, /float\s+woodAspectEdge\s*=/);
  });

  it('specializes CARD_FRAGMENT_SHADER cleanly per finish mode with huge size reduction and zero cross-branch leakage', () => {
    for (let fm = 0; fm <= 31; fm++) {
      const specialized = getCardFragmentShaderForFinish(fm, 0);
      assert.ok(
        specialized.length < CARD_FRAGMENT_SHADER.length * 0.25,
        `finish mode ${fm} should be at least 4x smaller than monolithic shader (got ${specialized.length}/${CARD_FRAGMENT_SHADER.length})`
      );
      const opens = (specialized.match(/\{/g) || []).length;
      const closes = (specialized.match(/\}/g) || []).length;
      assert.equal(opens, closes, `finish mode ${fm} must have balanced braces`);
      assert.match(specialized, /void main\(\) \{/);
      assert.match(specialized, /gl_FragColor\s*=/);
      assert.match(specialized, /#include <colorspace_fragment>/);
      assert.match(specialized, /uniform float uHasAlphaMask/);
      assert.match(specialized, /discard;/);
      assert.doesNotMatch(
        specialized,
        /else if\s*\(\s*uFinishMode\s*==/,
        `finish mode ${fm} must not retain other else-if finish branches`
      );
    }

    assert.equal(getCardShaderVariantKey(20, 12), '20:12');
    assert.equal(getCardShaderVariantKey(20, 0), '20');
    assert.equal(getCardShaderVariantKey(19, 8), '19:nih');
    assert.equal(getCardShaderVariantKey(19, 0), '19');

    const imperial = getCardFragmentShaderForFinish(20, 12);
    const stdLenticular = getCardFragmentShaderForFinish(20, 0);
    assert.match(imperial, /uSecretMap/);
    assert.match(stdLenticular, /uHasPhaseMaps/);
    assert.match(getCardFragmentShaderForFinish(26, 0), /float\s+woodAspectEdge\s*=/);
    const vamp = getCardFragmentShaderForFinish(31, 0);
    assert.match(vamp, /uHasPhaseMaps/);
    assert.match(vamp, /TERCIOPELO/i);
    const nih = getCardFragmentShaderForFinish(19, 8);
    assert.match(nih, /nihilityPrismAngle/);
    assert.match(nih, /bloodSweep/);
  });
});
