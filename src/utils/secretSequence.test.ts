import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceSecretKeyBuffer } from './secretSequence';

function feedKeys(keys: string[]): boolean {
  let buf = '';
  for (const key of keys) {
    const res = advanceSecretKeyBuffer(buf, key);
    buf = res.nextBuffer;
    if (res.matched) return true;
  }
  return false;
}

test('advanceSecretKeyBuffer matches contiguous and spaced "a i g i s" sequences case-insensitively', () => {
  assert.equal(feedKeys(['a', 'i', 'g', 'i', 's']), true);
  assert.equal(feedKeys(['A', ' ', 'i', ' ', 'G', ' ', 'I', ' ', 's']), true);
  assert.equal(feedKeys(['x', 'y', 'a', 'i', 'g', 'i', 's']), true);
  assert.equal(feedKeys(['a', 'i', 'g', '1', 'i', 's']), false);
  assert.equal(feedKeys(['a', 'i', 'g', 's']), false);
});
