import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeBookCompletionPercent,
  computeDocScrollYForRailPercent,
  computePanelScrollTopForRailPercent,
  computeRailPercentFromTrackPointer,
  computeScrollRailState,
  type ScrollRailAnchor,
} from './bookScrollRail';

const SAMPLE_ANCHORS: ScrollRailAnchor[] = [
  { id: 'series:xb2', elementId: 'series-xenoblade-2', kind: 'series', seriesId: 'xenoblade-2', label: 'Xenoblade 2', docTop: 200, railPercent: 0 },
  { id: 'cat:aegis', elementId: 'cat-xb2-aegis', kind: 'category', seriesId: 'xenoblade-2', label: 'La Égida', docTop: 400, railPercent: 33.3 },
  { id: 'cat:rex', elementId: 'cat-xb2-rex-party', kind: 'category', seriesId: 'xenoblade-2', label: 'Equipo de Rex', docTop: 800, railPercent: 66.6 },
  { id: 'series:ddlc', elementId: 'series-ddlc', kind: 'series', seriesId: 'ddlc', label: 'DDLC', docTop: 1200, railPercent: 100 },
];

describe('bookScrollRail pure interpolation', () => {
  it('clamps to first anchor above top and last anchor past bottom', () => {
    const topState = computeScrollRailState(SAMPLE_ANCHORS, 50);
    assert.equal(topState.activeId, 'series:xb2');
    assert.equal(topState.diamondPercent, 0);

    const endState = computeScrollRailState(SAMPLE_ANCHORS, 1500);
    assert.equal(endState.activeId, 'series:ddlc');
    assert.equal(endState.diamondPercent, 100);
  });

  it('tracks active category and interpolates diamond position smoothly between anchors', () => {
    const mid = computeScrollRailState(SAMPLE_ANCHORS, 600);
    assert.equal(mid.activeId, 'cat:aegis');
    assert.equal(mid.activeSeriesId, 'xenoblade-2');
    assert.ok(Math.abs(mid.diamondPercent - 49.95) < 0.1);
  });

  it('computes clamped overall book completion percentages cleanly', () => {
    assert.equal(computeBookCompletionPercent(0, 0), 0);
    assert.equal(computeBookCompletionPercent(0, 100), 0);
    assert.equal(computeBookCompletionPercent(25, 100), 25);
    assert.equal(computeBookCompletionPercent(1, 3), 33);
    assert.equal(computeBookCompletionPercent(120, 100), 100);
  });

  it('maps track pointer positions and scrubs document scrollY as an exact inverse of computeScrollRailState', () => {
    assert.equal(computeRailPercentFromTrackPointer(100, 100, 500), 0);
    assert.equal(computeRailPercentFromTrackPointer(300, 100, 500), 50);
    assert.equal(computeRailPercentFromTrackPointer(700, 100, 500), 100);

    const viewportH = 1000;
    const targetPct = 49.95;
    const scrollY = computeDocScrollYForRailPercent(SAMPLE_ANCHORS, targetPct, viewportH, 0.28);
    // focalDocY = scrollY + 280 should yield ~600 and activeId cat:aegis
    const roundTrip = computeScrollRailState(SAMPLE_ANCHORS, scrollY + viewportH * 0.28);
    assert.equal(roundTrip.activeId, 'cat:aegis');
    assert.ok(Math.abs(roundTrip.diamondPercent - targetPct) < 0.15);
  });

  it('auto-scrolls sidebar panel proportionally so lower categories become visible as diamond descends', () => {
    assert.equal(computePanelScrollTopForRailPercent(50, 600, 700), 0);
    assert.equal(computePanelScrollTopForRailPercent(0, 1200, 700), 0);
    assert.equal(computePanelScrollTopForRailPercent(50, 1200, 700), 250);
    assert.equal(computePanelScrollTopForRailPercent(100, 1200, 700), 500);
  });
});
