import test from 'node:test';
import assert from 'node:assert/strict';
import { CARD_MAP } from '../data/catalog';
import {
  FOLIO_CHANGELOG,
  FOLIO_CURRENT_VERSION,
  VERSION_BACKDROP_LEGACY_URL,
  VERSION_BACKDROP_V25_URL,
  VERSION_BACKDROP_V262_URL,
  VERSION_BACKDROP_V27_URL,
  VERSION_BACKDROP_V271_URL,
  getCurrentUpdateToken,
  hasUnseenVersionUpdate,
} from '../data/changelog';

test('FOLIO_CHANGELOG references valid collectible cards, unique versions, and era-specific backdrops', () => {
  assert.ok(FOLIO_CHANGELOG.length >= 1);
  assert.equal(FOLIO_CURRENT_VERSION, FOLIO_CHANGELOG[0].version);
  assert.equal(FOLIO_CURRENT_VERSION, 'v2.7.1');
  assert.notEqual(VERSION_BACKDROP_V25_URL, VERSION_BACKDROP_LEGACY_URL);
  assert.notEqual(VERSION_BACKDROP_V262_URL, VERSION_BACKDROP_V25_URL);
  assert.notEqual(VERSION_BACKDROP_V27_URL, VERSION_BACKDROP_V262_URL);
  assert.notEqual(VERSION_BACKDROP_V27_URL, VERSION_BACKDROP_V25_URL);
  assert.notEqual(VERSION_BACKDROP_V271_URL, VERSION_BACKDROP_V27_URL);

  const versions = new Set<string>();
  for (const entry of FOLIO_CHANGELOG) {
    assert.ok(!versions.has(entry.version), `duplicate version ${entry.version}`);
    versions.add(entry.version);
    assert.ok(entry.title.trim().length > 0);
    assert.ok(entry.summary.trim().length > 0);
    assert.ok(entry.changes.length >= 1);
    assert.ok(entry.featuredCardIds.length >= 1);
    assert.ok(entry.backdropUrl.startsWith('https://'));
    if (entry.version.startsWith('v2.4')) {
      assert.equal(entry.backdropUrl, VERSION_BACKDROP_LEGACY_URL);
    } else if (entry.version === 'v2.7.1') {
      assert.equal(entry.backdropUrl, VERSION_BACKDROP_V271_URL);
    } else if (entry.version === 'v2.7.0') {
      assert.equal(entry.backdropUrl, VERSION_BACKDROP_V27_URL);
    } else if (entry.version === 'v2.6.2') {
      assert.equal(entry.backdropUrl, VERSION_BACKDROP_V262_URL);
    } else {
      assert.equal(entry.backdropUrl, VERSION_BACKDROP_V25_URL);
    }
    for (const cardId of entry.featuredCardIds) {
      assert.ok(CARD_MAP[cardId], `missing featured card ${cardId} in ${entry.version}`);
    }
  }
});

test('hasUnseenVersionUpdate reacts to both version bumps and new catalog cards', () => {
  const base = getCurrentUpdateToken('v2.6.0', 643);
  assert.equal(hasUnseenVersionUpdate(null, base), true);
  assert.equal(hasUnseenVersionUpdate(base, base), false);
  assert.equal(hasUnseenVersionUpdate(base, getCurrentUpdateToken('v2.6.1', 643)), true);
  assert.equal(hasUnseenVersionUpdate(base, getCurrentUpdateToken('v2.6.0', 644)), true);
});
