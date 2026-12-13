import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyHardwareAcceleration,
  detectHardwareAcceleration,
  isHardwareAccelerationDisabled,
  isManualPerformanceModeEnabled,
  isPerformanceModeActive,
  isSoftwareRendererName,
  resolveEffectivePerformanceMode,
  setManualPerformanceModeEnabled,
  subscribePerformanceMode,
} from './hardwareAcceleration';

test('isSoftwareRendererName recognizes software rasterizers across Windows, macOS, Linux, and Chromium', () => {
  const softwareNames = [
    'Google SwiftShader',
    'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
    'llvmpipe (LLVM 15.0.7, 256 bits)',
    'softpipe',
    'Mesa Offscreen',
    'Microsoft Basic Render Driver',
    'GDI Generic',
    'Apple Software Renderer',
  ];
  for (const name of softwareNames) {
    assert.equal(isSoftwareRendererName(name), true, `Expected software match for: ${name}`);
  }

  const hardwareNames = [
    'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'ANGLE (AMD, Radeon RX 7800 XT, OpenGL 4.6)',
    'Apple M3 Pro',
    'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0)',
    '',
  ];
  for (const name of hardwareNames) {
    assert.equal(isSoftwareRendererName(name), false, `Expected hardware match for: ${name}`);
  }
});

test('classifyHardwareAcceleration detects disabled WebGL, caveat software fallback, software renderer, and hardware GPU', () => {
  const noGl = classifyHardwareAcceleration({
    hasAnyWebGl: false,
    hasFastWebGl: false,
  });
  assert.equal(noGl.accelerated, false);
  assert.equal(noGl.isSoftwareMode, true);
  assert.equal(noGl.reason, 'no-webgl');

  const swRenderer = classifyHardwareAcceleration({
    hasAnyWebGl: true,
    hasFastWebGl: true,
    renderer: 'ANGLE (Google, SwiftShader)',
  });
  assert.equal(swRenderer.accelerated, false);
  assert.equal(swRenderer.isSoftwareMode, true);
  assert.equal(swRenderer.reason, 'software-renderer');

  const perfCaveat = classifyHardwareAcceleration({
    hasAnyWebGl: true,
    hasFastWebGl: false,
    renderer: 'Masked Renderer',
  });
  assert.equal(perfCaveat.accelerated, false);
  assert.equal(perfCaveat.isSoftwareMode, true);
  assert.equal(perfCaveat.reason, 'performance-caveat');

  const hwGpu = classifyHardwareAcceleration({
    hasAnyWebGl: true,
    hasFastWebGl: true,
    renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070)',
  });
  assert.equal(hwGpu.accelerated, true);
  assert.equal(hwGpu.isSoftwareMode, false);
  assert.equal(hwGpu.reason, 'accelerated');
});

test('detectHardwareAcceleration degrades gracefully outside browser DOM (Node/SSR)', () => {
  const status = detectHardwareAcceleration();
  assert.equal(status.accelerated, true);
  assert.equal(status.isSoftwareMode, false);
  assert.equal(isHardwareAccelerationDisabled(), false);
});

test('resolveEffectivePerformanceMode enables performance mode when manual toggle is on or hardware acceleration is off', () => {
  assert.equal(resolveEffectivePerformanceMode(false, { accelerated: true }), false);
  assert.equal(resolveEffectivePerformanceMode(true, { accelerated: true }), true);
  assert.equal(resolveEffectivePerformanceMode(false, { accelerated: false }), true);
  assert.equal(resolveEffectivePerformanceMode(true, { accelerated: false }), true);
});

test('manual performance mode toggle updates active state and notifies subscribers', () => {
  const initial = isManualPerformanceModeEnabled();
  let notifications = 0;
  const unsubscribe = subscribePerformanceMode(() => {
    notifications += 1;
  });

  try {
    setManualPerformanceModeEnabled(true);
    assert.equal(isManualPerformanceModeEnabled(), true);
    assert.equal(isPerformanceModeActive(), true);
    assert.equal(notifications, 1);

    setManualPerformanceModeEnabled(false);
    assert.equal(isManualPerformanceModeEnabled(), false);
    assert.equal(isPerformanceModeActive(), false);
    assert.equal(notifications, 2);
  } finally {
    unsubscribe();
    setManualPerformanceModeEnabled(initial);
  }
});
