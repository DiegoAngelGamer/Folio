import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getCardImageCandidates,
  getCardPreviewCandidates,
  getCardSilhouetteCandidates,
  getProxiedImageSrc,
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
