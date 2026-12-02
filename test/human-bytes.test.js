// Non-body plans are 0.39.0's: forty intent lists of every thing's family drawn from a fixed seed (plans, wraps,
// durations, samples at 60 a second, findings — or the refusal's words) and one reach, against pins made by 0.39.0's own
// code (62c19f5), before bodies came to the human door (0.40.0). Shapes, integers and words exact; every other number in
// its pinned cell of a 1e-6 grid, by a rule with no rounding edge (test/human-bytes.fixture.mjs), since sin, cos and
// sqrt differ in their last digits between platforms and V8 versions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { values, singleValue, differs, pinOf, STEP } from './human-bytes.fixture.mjs';

const pinned = JSON.parse(readFileSync(new URL('./human-bytes-0.39.0.fixture.json', import.meta.url), 'utf8'));

test('non-body intent lists plan, sample and check as 0.39.0 did: shapes, integers and words exact, every number within the pin\'s grid', () => {
  assert.equal(pinned.version, '0.39.0'); assert.equal(pinned.step, STEP);
  const got = values();
  assert.equal(got.length, pinned.lists.length);
  got.forEach((v, i) => assert.equal(differs(v, pinned.lists[i]), null, `list ${i}`));
  assert.equal(differs(singleValue(), pinned.single), null, 'the single reach');
});

test('the pin has no rounding edge: a drift under a quarter step keeps every cell; a change of a step is found', () => {
  const value = singleValue(), pin = pinOf(value), copy = JSON.parse(JSON.stringify(value));
  const nudge = (by) => { let done = false; return JSON.parse(JSON.stringify(copy), (k, v) => (!done && typeof v === 'number' && !Number.isInteger(v) ? ((done = true), v + by) : v)); };
  assert.equal(differs(copy, pin), null);
  for (const by of [2e-7, -2e-7, 1e-12]) assert.equal(differs(nudge(by), pin), null, `${by}`);
  for (const by of [2e-6, -1.5e-6]) assert.match(differs(nudge(by), pin), /moved past a quarter/);
});
