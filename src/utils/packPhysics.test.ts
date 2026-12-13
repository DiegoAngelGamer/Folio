import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCardSwipePhysics,
  computePackTearingPhase,
  computeTearKinematics,
  getPackBurstProfile,
  isPackOpeningFocusStage,
} from './packPhysics';

test('computeTearKinematics scales light leak and snaps on full drag or fast flick', () => {
  const early = computeTearKinematics({
    deltaX: 12,
    stripWidth: 240,
    velocityX: 0.1,
    prevProgress: 0,
    isHeavyPull: false,
  });
  assert.equal(early.lightLeakIntensity, 0);
  assert.equal(early.shouldSnapOpen, false);

  const midHeavy = computeTearKinematics({
    deltaX: 115,
    stripWidth: 240,
    velocityX: 0.15,
    prevProgress: 30,
    isHeavyPull: true,
  });
  assert.ok(midHeavy.lightLeakIntensity > 0.35);
  assert.ok(midHeavy.tremorIntensity > 0.25);
  assert.equal(midHeavy.shouldSnapOpen, false);

  const fastFlick = computeTearKinematics({
    deltaX: 135,
    stripWidth: 240,
    velocityX: 0.9,
    prevProgress: 45,
    isHeavyPull: true,
  });
  assert.equal(fastFlick.shouldSnapOpen, true);
  assert.equal(fastFlick.direction, 1);

  const rightToLeftMid = computeTearKinematics({
    deltaX: -120,
    stripWidth: 240,
    velocityX: -0.18,
    prevProgress: 20,
    isHeavyPull: false,
  });
  assert.equal(rightToLeftMid.direction, -1);
  assert.ok(rightToLeftMid.progress > 45);
  assert.ok(rightToLeftMid.lightLeakIntensity > 0.45);
  assert.equal(rightToLeftMid.shouldSnapOpen, false);

  const rightToLeftFlick = computeTearKinematics({
    deltaX: -140,
    stripWidth: 240,
    velocityX: -0.88,
    prevProgress: 50,
    isHeavyPull: true,
    tearDirection: -1,
  });
  assert.equal(rightToLeftFlick.direction, -1);
  assert.equal(rightToLeftFlick.shouldSnapOpen, true);
});

test('computeCardSwipePhysics handles spring return vs threshold and velocity commits', () => {
  const gentle = computeCardSwipePhysics(30, 0.08, 88);
  assert.equal(gentle.shouldCommit, false);
  assert.ok(gentle.rotateDeg > 0 && gentle.rotateDeg < 5);
  assert.ok(gentle.nextCardProgress > 0 && gentle.nextCardProgress < 0.7);

  const farRight = computeCardSwipePhysics(102, 0.12, 88);
  assert.equal(farRight.shouldCommit, true);
  assert.equal(farRight.commitDirection, 1);
  assert.equal(farRight.nextCardProgress, 1);

  const fastLeft = computeCardSwipePhysics(-45, -0.75, 88);
  assert.equal(fastLeft.shouldCommit, true);
  assert.equal(fastLeft.commitDirection, -1);
});

test('getPackBurstProfile escalates spectacle from Estándar to Mítica', () => {
  const standard = getPackBurstProfile('Estándar');
  const rare = getPackBurstProfile('Rara');
  const mythic = getPackBurstProfile('Mítica');

  assert.ok(mythic.particleCount > rare.particleCount);
  assert.ok(rare.particleCount > standard.particleCount);
  assert.ok(mythic.hitstopMs > rare.hitstopMs);
  assert.equal(standard.hitstopMs, 0);
});

test('computePackTearingPhase enforces hitstop then completes cap launch and card rise', () => {
  const mythic = getPackBurstProfile('Mítica');
  const duringHitstop = computePackTearingPhase(40, mythic);
  assert.equal(duringHitstop.hitstopActive, true);
  assert.equal(duringHitstop.capFlyT, 0);
  assert.equal(duringHitstop.isComplete, false);

  const midBurst = computePackTearingPhase(mythic.hitstopMs + 360, mythic);
  assert.equal(midBurst.hitstopActive, false);
  assert.ok(midBurst.capFlyT > 0.6);
  assert.ok(midBurst.wrapperDropT > 0.3);

  const end = computePackTearingPhase(mythic.hitstopMs + 820, mythic);
  assert.equal(end.isComplete, true);
  assert.equal(end.capFlyT, 1);
});

test('isPackOpeningFocusStage hides outer UI from purchase until full summary reveal', () => {
  assert.equal(isPackOpeningFocusStage('select'), false);
  assert.equal(isPackOpeningFocusStage('ready'), true);
  assert.equal(isPackOpeningFocusStage('tearing'), true);
  assert.equal(isPackOpeningFocusStage('stack'), true);
  assert.equal(isPackOpeningFocusStage('summary'), false);
});
