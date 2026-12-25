import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getCardImageCandidates,
  getCardPreviewCandidates,
  getCardSilhouetteCandidates,
  getProxiedImageSrc,
  getResilientImageCandidates,
  orderCandidatesByHostHealth,
} from './cardCanvasTexture';

test('getCardImageCandidates routes Safebooru URLs through full-resolution CORS proxies on static hosts', () => {
  const safebooruUrl = 'https://safebooru.org/images/3847/c0f19d8c6459c027025f1815c968afa6c7ace654.jpg?4019040';
  const staticCandidates = getCardImageCandidates(safebooruUrl, {
    customProxy: '',
    isExpressHost: false,
  });

  assert.equal(
    staticCandidates[0],
    'https://i0.wp.com/safebooru.org/images/3847/c0f19d8c6459c027025f1815c968afa6c7ace654.jpg?ssl=1'
  );
  assert.ok(staticCandidates.some((c) => c.startsWith('https://i1.wp.com/') && !c.includes('fit=')));
  assert.ok(staticCandidates.some((c) => c.startsWith('https://i2.wp.com/') && !c.includes('fit=')));
  assert.ok(staticCandidates.some((c) => c.startsWith('https://wsrv.nl/?url=') && c.includes('&q=100')));
  assert.equal(
    staticCandidates.some((c) => c.includes('fit=') || c.includes('&w=')),
    false,
    'Safebooru HD CDN proxy URLs must never downscale artwork resolution'
  );
  assert.equal(
    staticCandidates.some((c) => c.startsWith('/api/image-proxy')),
    false,
    'Static hosts like GitHub Pages must never request missing /api/image-proxy'
  );
});

test('getCardPreviewCandidates serves fast w=680 previews outside 360 inspector with full HD fallback', () => {
  const safebooruUrl = 'https://safebooru.org/images/3847/c0f19d8c6459c027025f1815c968afa6c7ace654.jpg?4019040';
  const previewCandidates = getCardPreviewCandidates(safebooruUrl, {
    customProxy: '',
    isExpressHost: false,
  });

  assert.equal(
    previewCandidates[0],
    'https://i0.wp.com/safebooru.org/images/3847/c0f19d8c6459c027025f1815c968afa6c7ace654.jpg?ssl=1&w=680'
  );
  assert.ok(previewCandidates.includes('https://i0.wp.com/safebooru.org/images/3847/c0f19d8c6459c027025f1815c968afa6c7ace654.jpg?ssl=1'));
});

test('getCardSilhouetteCandidates prioritizes lightweight w=480 previews before full artwork', () => {
  const safebooruUrl = 'https://safebooru.org/images/3847/c0f19d8c6459c027025f1815c968afa6c7ace654.jpg?4019040';
  const silCandidates = getCardSilhouetteCandidates(safebooruUrl, {
    customProxy: '',
    isExpressHost: false,
  });

  assert.equal(
    silCandidates[0],
    'https://i0.wp.com/safebooru.org/images/3847/c0f19d8c6459c027025f1815c968afa6c7ace654.jpg?ssl=1&w=480'
  );
  assert.ok(silCandidates.includes('https://i0.wp.com/safebooru.org/images/3847/c0f19d8c6459c027025f1815c968afa6c7ace654.jpg?ssl=1'));
});

test('getCardImageCandidates prioritizes custom CORS worker and appends local proxy only on Express hosts', () => {
  const url = 'https://safebooru.org/images/3211/a5a036566da296a5ab83aa0eed6338bb9109bf7c.jpg';
  const candidates = getCardImageCandidates(url, {
    customProxy: 'https://folio-proxy.example.workers.dev/?url=',
    isExpressHost: true,
  });

  assert.equal(
    candidates[0],
    `https://folio-proxy.example.workers.dev/?url=${encodeURIComponent(url)}`
  );
  assert.equal(candidates[candidates.length - 1], `/api/image-proxy?url=${encodeURIComponent(url)}`);
});

test('getProxiedImageSrc leaves bundled local paths untouched and uses full-quality wsrv.nl for generic external hosts', () => {
  assert.equal(getProxiedImageSrc('/assets/aistudio/image_a3919c6e.png'), '/assets/aistudio/image_a3919c6e.png');

  const external = 'https://example.com/art/card.png';
  const src = getProxiedImageSrc(external, { customProxy: '', isExpressHost: false });
  assert.equal(src, `https://wsrv.nl/?url=${encodeURIComponent(external)}&q=100`);
});

test('media.gametora.com prioritizes fast local proxy on Express hosts and compact WebP on static hosts across HD, previews, and silhouettes', () => {
  const umaUrl = 'https://media.gametora.com/umamusume/supports/full/30122.png';

  const expressHd = getCardImageCandidates(umaUrl, { customProxy: '', isExpressHost: true });
  assert.equal(expressHd[0], `/api/image-proxy?url=${encodeURIComponent(umaUrl)}`);

  const expressPreviews = getCardPreviewCandidates(umaUrl, { customProxy: '', isExpressHost: true });
  assert.equal(expressPreviews[0], `/api/image-proxy?url=${encodeURIComponent(umaUrl)}`);

  const expressSilhouettes = getCardSilhouetteCandidates(umaUrl, { customProxy: '', isExpressHost: true });
  assert.equal(expressSilhouettes[0], `/api/image-proxy?url=${encodeURIComponent(umaUrl)}`);

  const staticHd = getCardImageCandidates(umaUrl, { customProxy: '', isExpressHost: false });
  assert.equal(staticHd[0], `https://wsrv.nl/?url=${encodeURIComponent(umaUrl)}&output=webp&q=95`);

  const staticPreviews = getCardPreviewCandidates(umaUrl, { customProxy: '', isExpressHost: false });
  assert.equal(staticPreviews[0], `https://wsrv.nl/?url=${encodeURIComponent(umaUrl)}&w=680&output=webp&q=85`);

  const staticSilhouettes = getCardSilhouetteCandidates(umaUrl, { customProxy: '', isExpressHost: false });
  assert.equal(staticSilhouettes[0], `https://wsrv.nl/?url=${encodeURIComponent(umaUrl)}&w=480&output=webp&q=75`);
});

test('balatrowiki.org prioritizes local proxy on Express hosts and CDN caches ahead of origin on static hosts', () => {
  const balatroUrl = 'https://balatrowiki.org/images/thumb/Joker.png/142px-Joker.png';

  const expressHd = getCardImageCandidates(balatroUrl, { customProxy: '', isExpressHost: true });
  assert.equal(expressHd[0], `/api/image-proxy?url=${encodeURIComponent(balatroUrl)}`);
  assert.ok(expressHd.includes(balatroUrl));

  const staticHd = getCardImageCandidates(balatroUrl, { customProxy: '', isExpressHost: false });
  assert.equal(staticHd[0], `https://wsrv.nl/?url=${encodeURIComponent(balatroUrl)}&q=100`);
  assert.equal(staticHd[1], 'https://i0.wp.com/balatrowiki.org/images/thumb/Joker.png/142px-Joker.png?ssl=1');
  assert.equal(staticHd[staticHd.length - 1], balatroUrl);
  assert.equal(
    staticHd.some((c) => c.includes('&w=')),
    false,
    'Balatro sprite HD candidates must never force &w= upscaling/downscaling'
  );

  const staticPreviews = getCardPreviewCandidates(balatroUrl, { customProxy: '', isExpressHost: false });
  assert.equal(staticPreviews[0], `https://wsrv.nl/?url=${encodeURIComponent(balatroUrl)}&output=webp&q=95`);
  assert.ok(staticPreviews.includes(balatroUrl));
});

test('getResilientImageCandidates appends raw origin URL as final fallback for external hosts and preserves local paths', () => {
  const local = getResilientImageCandidates('/assets/profesor-dag.png', 'preview');
  assert.deepEqual(local, ['/assets/profesor-dag.png']);

  const wfUrl = 'https://i.redd.it/examplewarframe.jpg';
  const candidates = getResilientImageCandidates(wfUrl, 'preview', {
    customProxy: '',
    isExpressHost: false,
  });
  assert.equal(candidates[0], `https://wsrv.nl/?url=${encodeURIComponent(wfUrl)}&w=680&q=85`);
  assert.equal(candidates[candidates.length - 1], wfUrl);
});

test('orderCandidatesByHostHealth deprioritizes cooling hosts and restores them after cooldown expiry', () => {
  const candidates = [
    'https://i0.wp.com/safebooru.org/images/1/a.jpg?ssl=1&w=680',
    'https://i1.wp.com/safebooru.org/images/1/a.jpg?ssl=1&w=680',
    'https://wsrv.nl/?url=https%3A%2F%2Fsafebooru.org%2Fimages%2F1%2Fa.jpg&w=680',
    '/api/image-proxy?url=https%3A%2F%2Fsafebooru.org%2Fimages%2F1%2Fa.jpg',
  ];
  const now = 100000;
  const health = new Map([
    ['i0.wp.com', { consecutiveFailures: 3, cooldownUntil: now + 15000 }],
    ['__same_origin__', { consecutiveFailures: 4, cooldownUntil: now + 5000 }],
  ]);

  const reordered = orderCandidatesByHostHealth(candidates, health, now);
  assert.deepEqual(reordered, [candidates[1], candidates[2], candidates[0], candidates[3]]);

  const recovered = orderCandidatesByHostHealth(candidates, health, now + 20000);
  assert.deepEqual(recovered, candidates);
  assert.equal(health.size, 0);
});
