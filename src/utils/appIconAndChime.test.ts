import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BASE_APP_ICON_URL,
  drawBadgedAppIconToCanvas,
  getExpeditionLifecycleKey,
  isExpeditionReadyToClaim,
  resetAppIconCacheForTests,
  setDocumentAppIcon,
} from './appIconManager';
import { createExpeditionCompleteWavBytes } from './expeditionChimeWav';
import { createInitialExpeditionState, type ExpeditionBoardState } from './expeditionLogic';

test('expedition readiness and lifecycle key track active vs finished expeditions accurately', () => {
  const idleBoard = createInitialExpeditionState(10_000, () => 0.25);
  assert.equal(isExpeditionReadyToClaim(idleBoard, 10_000), false);
  assert.equal(getExpeditionLifecycleKey(idleBoard.activeExpedition), null);

  const runningBoard: ExpeditionBoardState = {
    ...idleBoard,
    activeExpedition: {
      missionId: 'free-perimeter',
      cardInstanceIds: ['c1', 'c2', 'c3'],
      startedAt: 10_000,
      endsAt: 130_000,
      rewardCoins: 185,
    },
  };

  assert.equal(isExpeditionReadyToClaim(runningBoard, 129_999), false);
  assert.equal(isExpeditionReadyToClaim(runningBoard, 130_000), true);
  assert.equal(isExpeditionReadyToClaim(runningBoard, 195_000), true);
  assert.equal(
    getExpeditionLifecycleKey(runningBoard.activeExpedition),
    'free-perimeter:10000:130000'
  );
});

test('createExpeditionCompleteWavBytes synthesizes a valid, non-clipping stereo 44.1kHz PCM chime with smooth tail', () => {
  const wav = createExpeditionCompleteWavBytes();
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);

  const ascii = (offset: number, len: number) =>
    String.fromCharCode(...wav.slice(offset, offset + len));

  assert.equal(ascii(0, 4), 'RIFF');
  assert.equal(ascii(8, 4), 'WAVE');
  assert.equal(ascii(12, 4), 'fmt ');
  assert.equal(view.getUint16(20, true), 1); // PCM
  assert.equal(view.getUint16(22, true), 2); // Stereo
  assert.equal(view.getUint32(24, true), 44100);
  assert.equal(view.getUint16(34, true), 16);
  assert.equal(ascii(36, 4), 'data');

  const dataBytes = view.getUint32(40, true);
  assert.equal(wav.byteLength, 44 + dataBytes);
  assert.ok(dataBytes > 44100 * 4 * 2, 'Chime should last over 2 seconds');

  // Inspect PCM samples: verify genuine pleasant audible energy and smooth fade-out tail
  let peak = 0;
  let sumSq = 0;
  const sampleCount = dataBytes / 2;
  for (let i = 0; i < sampleCount; i++) {
    const s = Math.abs(view.getInt16(44 + i * 2, true) / 32768);
    if (s > peak) peak = s;
    sumSq += s * s;
  }
  const rms = Math.sqrt(sumSq / sampleCount);
  assert.ok(peak > 0.15 && peak <= 1.0, `Unexpected peak amplitude: ${peak}`);
  assert.ok(rms > 0.02, `Unexpectedly quiet RMS: ${rms}`);

  const lastSampleL = Math.abs(view.getInt16(wav.byteLength - 4, true));
  const lastSampleR = Math.abs(view.getInt16(wav.byteLength - 2, true));
  assert.ok(lastSampleL <= 2 && lastSampleR <= 2, 'Tail must fade cleanly to silence');
});

test('drawBadgedAppIconToCanvas renders prominent top-right yellow circle and setDocumentAppIcon toggles favicon cleanly', async () => {
  resetAppIconCacheForTests();

  // Verify drawBadgedAppIconToCanvas draws a yellow (#FFE600) top-right circle
  const arcs: Array<{ x: number; y: number; r: number; fill: string }> = [];
  let currentFill = '';
  let lastArc = { x: 0, y: 0, r: 0 };
  const mockCtx = {
    clearRect() {},
    drawImage() {},
    fillRect() {},
    strokeRect() {},
    beginPath() {},
    arc(x: number, y: number, r: number) {
      lastArc = { x, y, r };
    },
    fill() {
      arcs.push({ ...lastArc, fill: currentFill });
    },
    set fillStyle(val: string) {
      currentFill = val;
    },
    get fillStyle() {
      return currentFill;
    },
    strokeStyle: '',
    lineWidth: 1,
  } as unknown as CanvasRenderingContext2D;

  drawBadgedAppIconToCanvas(mockCtx, null, 128);
  const yellowCircle = arcs.find((a) => a.fill === '#FFE600');
  assert.ok(yellowCircle, 'Expected prominent yellow circle fill (#FFE600)');
  assert.ok(yellowCircle.x > 64 && yellowCircle.y < 64, 'Badge circle must sit top-right');
  assert.ok(yellowCircle.r >= 20, 'Badge circle must be prominent at favicon sizes');

  // Verify DOM favicon updates between base logo and badged logo
  const links = new Map<string, { rel: string; type: string; href: string; getAttribute: (n: string) => string }>();
  const makeLink = (rel: string) => {
    const item = {
      rel,
      type: 'image/png',
      href: BASE_APP_ICON_URL,
      getAttribute(name: string) {
        return name === 'href' ? this.href : '';
      },
    };
    links.set(rel, item);
    return item;
  };
  makeLink('icon');
  makeLink('shortcut icon');

  const prevDoc = (globalThis as { document?: Document }).document;
  (globalThis as { document: Document }).document = {
    head: {
      querySelector(sel: string) {
        const m = /rel="([^"]+)"/.exec(sel);
        return m ? (links.get(m[1]) ?? null) : null;
      },
      appendChild(el: { rel: string }) {
        links.set(el.rel, el as ReturnType<typeof makeLink>);
        return el;
      },
    },
    createElement(tag: string) {
      if (tag === 'canvas') {
        return {
          width: 128,
          height: 128,
          getContext: () => mockCtx,
          toDataURL: () => 'data:image/png;base64,BADGED_ICON_TEST',
        };
      }
      return makeLink('icon');
    },
  } as unknown as Document;

  try {
    setDocumentAppIcon(false);
    assert.equal(links.get('icon')?.href, BASE_APP_ICON_URL);
    assert.equal(links.get('shortcut icon')?.href, BASE_APP_ICON_URL);

    setDocumentAppIcon(true);
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(links.get('icon')?.href, 'data:image/png;base64,BADGED_ICON_TEST');
    assert.equal(links.get('shortcut icon')?.href, 'data:image/png;base64,BADGED_ICON_TEST');

    setDocumentAppIcon(false);
    assert.equal(links.get('icon')?.href, BASE_APP_ICON_URL);
  } finally {
    resetAppIconCacheForTests();
    if (prevDoc === undefined) {
      delete (globalThis as { document?: Document }).document;
    } else {
      (globalThis as { document: Document }).document = prevDoc;
    }
  }
});
