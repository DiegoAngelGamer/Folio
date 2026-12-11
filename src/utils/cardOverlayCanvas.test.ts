import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  OVERLAY_H,
  OVERLAY_W,
  formatPulledDateLabel,
  formatSerialLabel,
} from './cardOverlayCanvas.ts';

describe('cardOverlayCanvas helpers', () => {
  it('uses 4x HiDPI overlay dimensions preserving 63:88 card aspect', () => {
    const ratio = OVERLAY_W / OVERLAY_H;
    const targetRatio = 63 / 88;
    assert.ok(Math.abs(ratio - targetRatio) < 0.002);
    assert.ok(OVERLAY_W >= 1024);
  });

  it('formats 4-digit serials consistently', () => {
    assert.equal(formatSerialLabel(1), '#0001');
    assert.equal(formatSerialLabel(42), '#0042');
    assert.equal(formatSerialLabel(1234), '#1234');
  });

  it('formats pulledAt dates and defaults cleanly when missing', () => {
    assert.equal(formatPulledDateLabel(undefined), 'Archivo');
    const formatted = formatPulledDateLabel('2026-05-10T12:00:00.000Z');
    assert.ok(formatted.length >= 4);
  });
});
