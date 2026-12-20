import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  filterSeriesOptions,
  formatSeriesSearchValue,
  matchesSeriesFilter,
  parseSeriesSearchQuery,
} from './seriesSearch.ts';

describe('seriesSearch', () => {
  const sample = ['Ace Attorney', 'Ado', 'Balatro', 'Honkai: Star Rail', 'Pokémon', 'Xenoblade'];

  it('detects active Serie: token and opens dropdown draft', () => {
    const empty = parseSeriesSearchQuery('Serie:', sample);
    assert.equal(empty.isTypingSeriesToken, true);
    assert.equal(empty.seriesDraft, '');
    assert.equal(empty.seriesFilter, null);

    const partial = parseSeriesSearchQuery('serie:hon', sample);
    assert.equal(partial.isTypingSeriesToken, true);
    assert.equal(partial.seriesDraft, 'hon');
    assert.deepEqual(filterSeriesOptions(partial.seriesDraft, sample), ['Honkai: Star Rail']);
  });

  it('parses committed quoted and single-word series chips with trailing query', () => {
    const quoted = parseSeriesSearchQuery('Serie:"Honkai: Star Rail" firefly', sample);
    assert.equal(quoted.seriesFilter, 'Honkai: Star Rail');
    assert.equal(quoted.textQuery, 'firefly');
    assert.equal(quoted.isTypingSeriesToken, false);

    const single = parseSeriesSearchQuery('Serie:Ado grito', sample);
    assert.equal(single.seriesFilter, 'Ado');
    assert.equal(single.textQuery, 'grito');
  });

  it('formats series chips and matches accent-insensitively', () => {
    assert.equal(formatSeriesSearchValue('Honkai: Star Rail', 'sam'), 'Serie:"Honkai: Star Rail" sam');
    assert.equal(formatSeriesSearchValue('Xenoblade', ''), 'Serie:Xenoblade ');
    assert.equal(matchesSeriesFilter('Pokémon', 'pokemon'), true);
    assert.equal(matchesSeriesFilter('Xenoblade', 'pokemon'), false);
    assert.equal(matchesSeriesFilter('Balatro', null), true);
  });

  it('commits single-word and multi-word series immediately when selected from dropdown', () => {
    for (const s of sample) {
      const formatted = formatSeriesSearchValue(s, '');
      const parsed = parseSeriesSearchQuery(formatted, sample);
      assert.equal(parsed.seriesFilter, s, `Failed to commit series "${s}" from "${formatted}"`);
      assert.equal(parsed.isTypingSeriesToken, false, `Dropdown stayed open for "${s}"`);
      assert.equal(parsed.textQuery, '');
    }
  });
});
