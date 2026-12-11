import test from 'node:test';
import assert from 'node:assert/strict';
import { getCardImageCandidates, getProxiedImageSrc } from './cardCanvasTexture';

test('getCardImageCandidates routes Safebooru URLs through CORS-enabled proxies on static hosts', () => {
  const safebooruUrl = 'https://safebooru.org/images/3847/c0f19d8c6459c027025f1815c968afa6c7ace654.jpg?4019040';
  const staticCandidates = getCardImageCandidates(safebooruUrl, {
    customProxy: '',
    isExpressHost: false,
  });

  assert.equal(
    staticCandidates[0],
    'https://i0.wp.com/safebooru.org/images/3847/c0f19d8c6459c027025f1815c968afa6c7ace654.jpg?ssl=1&fit=1400,2000'
  );
  assert.ok(staticCandidates.some((c) => c.startsWith('https://i1.wp.com/')));
  assert.ok(staticCandidates.some((c) => c.startsWith('https://wsrv.nl/?url=')));
  assert.equal(
    staticCandidates.some((c) => c.startsWith('/api/image-proxy')),
    false,
    'Static hosts like GitHub Pages must never request missing /api/image-proxy'
  );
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

test('getProxiedImageSrc leaves bundled local paths untouched and uses wsrv.nl for generic external hosts', () => {
  assert.equal(getProxiedImageSrc('/assets/cards/rex.png'), '/assets/cards/rex.png');

  const external = 'https://example.com/art/card.png';
  const src = getProxiedImageSrc(external, { customProxy: '', isExpressHost: false });
  assert.equal(src, `https://wsrv.nl/?url=${encodeURIComponent(external)}&w=1400&we`);
});
