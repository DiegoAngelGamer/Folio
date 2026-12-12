import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BLEED_FACTOR,
  CAMERA_FOV_DEG,
  CARD_ASPECT,
  CARD_CAMERA_Z,
  CARD_WORLD_H,
  CARD_WORLD_W,
  buildCardSlabGeometry,
  buildDieCutAcetateGeometry,
  computeCardCameraDistance,
  computeStageCameraDistance,
} from './card3dGeometry.ts';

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
});
