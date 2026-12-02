// Non-body plans are byte for byte 0.39.0's: forty intent lists of every thing's family drawn from a fixed seed (plans,
// wraps, durations, samples at 60 a second, findings — or the refusal's words) and one reach, each digested (FNV-1a)
// against the digests taken at 0.39.0, before bodies came to the human door (0.40.0).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { digests, single } from './human-bytes.fixture.mjs';

const pinned = JSON.parse(readFileSync(new URL('./human-bytes-0.39.0.fixture.json', import.meta.url), 'utf8'));

test('non-body intent lists plan, sample and check byte for byte as 0.39.0 did', () => {
  assert.equal(pinned.version, '0.39.0');
  assert.deepEqual(digests(), pinned.lists);
  assert.equal(single(), pinned.single);
});
