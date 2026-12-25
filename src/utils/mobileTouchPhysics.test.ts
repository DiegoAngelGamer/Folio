import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRubberBandTiltX,
  clampCameraPan,
  clampZoom,
  computeBoundedTiltParallax,
  computeNextPinchZoom,
  computePinchDistance,
  computeWheelZoomStep,
  detectMobileViewport,
  evaluateSwipeDismiss,
  getLenticularPhaseDetent,
  isDoubleTap,
  mapDeviceOrientationToTilt,
  MAX_INSPECTOR_ZOOM,
  MIN_INSPECTOR_ZOOM,
  resolveCardRenderBudget,
  stepOrbitSpring,
} from './mobileTouchPhysics';

test('clampZoom bounds zoom within [0.8, 6.0], wheel scales cleanly, and pan stays clamped', () => {
  assert.equal(MAX_INSPECTOR_ZOOM, 6.0);
  assert.equal(clampZoom(0.2), MIN_INSPECTOR_ZOOM);
  assert.equal(clampZoom(9.5), MAX_INSPECTOR_ZOOM);
  assert.equal(clampZoom(4.75), 4.75);
  assert.equal(clampZoom(Number.NaN), 1);

  assert.ok(computeWheelZoomStep(2.0, -240) > 2.0);
  assert.ok(computeWheelZoomStep(4.5, 240) < 4.5);

  const p1 = clampCameraPan(0.4, -0.5, 2.0);
  assert.equal(p1.x, 0.4);
  assert.equal(p1.y, -0.5);

  const pMax = clampCameraPan(99, -99, 6.0);
  assert.ok(pMax.x > 1.0 && pMax.x <= 1.25);
  assert.ok(pMax.y < -1.0 && pMax.y >= -1.5);
});

test('applyRubberBandTiltX applies progressive soft resistance past +-35 degrees', () => {
  assert.equal(applyRubberBandTiltX(20), 20);
  const stretched = applyRubberBandTiltX(55);
  assert.ok(stretched > 35 && stretched < 55);
  const negStretched = applyRubberBandTiltX(-60);
  assert.ok(negStretched < -35 && negStretched > -60);
});

test('stepOrbitSpring performs 360 horizontal inertia glide and elastically springs stretched rotX back inside bounds', () => {
  let state = { rotX: 46, rotY: 10, velX: 0, velY: 360 };
  for (let i = 0; i < 60; i++) {
    const res = stepOrbitSpring(state, 1 / 60, { isDragging: false });
    state = res.state;
  }
  assert.ok(state.rotY > 50, 'rotY should glide forward via angular momentum');
  assert.ok(Math.abs(state.rotX) <= 35.2, `stretched rotX should spring back to <= 35, got ${state.rotX}`);
});

test('mapDeviceOrientationToTilt maps relative posture angles smoothly and handles 360 wraparound', () => {
  const neutral = mapDeviceOrientationToTilt(45, 0, { baselineBeta: 45, baselineGamma: 0 });
  assert.ok(neutral);
  assert.equal(neutral.rotX, 0);
  assert.equal(neutral.rotY, 0);
  assert.equal(neutral.pointerX, 50);
  assert.equal(neutral.pointerY, 50);

  const tiltedRight = mapDeviceOrientationToTilt(30, 18, { baselineBeta: 45, baselineGamma: 0 });
  assert.ok(tiltedRight);
  assert.ok(tiltedRight.rotY > 10);
  assert.ok(tiltedRight.rotX > 5);
  assert.ok(tiltedRight.pointerX > 65);

  const wrap = mapDeviceOrientationToTilt(45, -175, { baselineBeta: 45, baselineGamma: 175 });
  assert.ok(wrap);
  assert.ok(wrap.rotY > 0);

  assert.equal(mapDeviceOrientationToTilt(null, 10, { baselineBeta: 45, baselineGamma: 0 }), null);
});

test('pinch-to-zoom, swipe-to-dismiss, double-tap, and lenticular phase detents compute accurately', () => {
  const d1 = computePinchDistance({ x: 100, y: 100 }, { x: 200, y: 100 });
  assert.equal(d1, 100);
  assert.equal(computeNextPinchZoom(1.0, d1, 200), 2.0);
  assert.equal(computeNextPinchZoom(1.0, d1, 20), MIN_INSPECTOR_ZOOM);

  assert.equal(evaluateSwipeDismiss(45, 80).shouldDismiss, false);
  assert.equal(evaluateSwipeDismiss(125, 0).shouldDismiss, true);
  assert.equal(evaluateSwipeDismiss(50, 760).shouldDismiss, true);

  const firstTap = { timeMs: 1000, x: 150, y: 200 };
  assert.equal(isDoubleTap(firstTap, 1180, 158, 206), true);
  assert.equal(isDoubleTap(firstTap, 1450, 158, 206), false);
  assert.equal(isDoubleTap(firstTap, 1180, 250, 206), false);

  assert.equal(getLenticularPhaseDetent(-22, 0.2), -1);
  assert.equal(getLenticularPhaseDetent(0, 0.5), 0);
  assert.equal(getLenticularPhaseDetent(22, 0.8), 1);
});

test('resolveCardRenderBudget keeps mobile preview lightweight until fullscreen inspection while desktop gets HD directly', () => {
  assert.equal(detectMobileViewport(390), true);
  assert.equal(detectMobileViewport(1023), true);
  assert.equal(detectMobileViewport(1024), false);

  const mobileGrid = resolveCardRenderBudget({
    isMobile: true,
    highResRequested: false,
    isFullscreen: false,
  });
  assert.equal(mobileGrid.imageQuality, 'preview');
  assert.equal(mobileGrid.maxTextureDim, 720);
  assert.equal(mobileGrid.maxDpr, 1.25);

  const mobileSheet360 = resolveCardRenderBudget({
    isMobile: true,
    highResRequested: true,
    isFullscreen: false,
  });
  assert.equal(mobileSheet360.imageQuality, 'preview');
  assert.equal(mobileSheet360.maxTextureDim, 720);
  assert.equal(mobileSheet360.maxDpr, 1.25);

  const mobileFullscreen = resolveCardRenderBudget({
    isMobile: true,
    highResRequested: true,
    isFullscreen: true,
  });
  assert.equal(mobileFullscreen.imageQuality, 'hd');
  assert.equal(mobileFullscreen.maxTextureDim, 2560);
  assert.equal(mobileFullscreen.maxDpr, 2.0);

  const desktopSheet = resolveCardRenderBudget({
    isMobile: false,
    highResRequested: true,
    isFullscreen: false,
  });
  assert.equal(desktopSheet.imageQuality, 'hd');
  assert.equal(desktopSheet.maxDpr, 2.0);

  const softwareDesktopInspector = resolveCardRenderBudget({
    isMobile: false,
    highResRequested: true,
    isFullscreen: true,
    isSoftwareGl: true,
  });
  assert.equal(softwareDesktopInspector.imageQuality, 'preview');
  assert.equal(softwareDesktopInspector.maxTextureDim, 800);
  assert.equal(softwareDesktopInspector.maxDpr, 0.75);

  const softwareDesktopGrid = resolveCardRenderBudget({
    isMobile: false,
    highResRequested: true,
    isFullscreen: false,
    isSoftwareGl: true,
  });
  assert.equal(softwareDesktopGrid.imageQuality, 'preview');
  assert.equal(softwareDesktopGrid.maxTextureDim, 680);
  assert.equal(softwareDesktopGrid.maxDpr, 0.75);

  const softwareMobileFullscreen = resolveCardRenderBudget({
    isMobile: true,
    highResRequested: true,
    isFullscreen: true,
    isSoftwareGl: true,
  });
  assert.equal(softwareMobileFullscreen.imageQuality, 'preview');
  assert.equal(softwareMobileFullscreen.maxTextureDim, 512);
  assert.equal(softwareMobileFullscreen.maxDpr, 0.75);
});

test('computeBoundedTiltParallax stays strictly bounded and 360-periodic even after many spins', () => {
  assert.equal(computeBoundedTiltParallax(0, 20), 0);
  assert.ok(Math.abs(computeBoundedTiltParallax(90, 20) - 20) < 1e-9);
  assert.ok(Math.abs(computeBoundedTiltParallax(-90, 20) + 20) < 1e-9);
  assert.ok(Math.abs(computeBoundedTiltParallax(180, 20)) < 1e-9);
  assert.ok(Math.abs(computeBoundedTiltParallax(36000, 20)) < 1e-9);
  assert.ok(Math.abs(computeBoundedTiltParallax(36090, 20) - 20) < 1e-9);
  assert.equal(computeBoundedTiltParallax(Number.NaN, 20), 0);
  assert.equal(computeBoundedTiltParallax(90, 0), 0);
});
