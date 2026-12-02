// Chains of owners are walked in time linear in the number of marks (src/choreography/owners.js): a drawn record is a
// kit's input, and a long or hostile chain must not stall a check. Counted in look-ups, never timed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { findRing, ownedBy } from '../src/choreography/owners.js';
import { readDrawn, checkChoreography, CHOREOGRAPHY } from '../choreography.js';
import { mark } from './choreographyFrames.js';

/** n marks in one chain: m0 ← m1 ← … (each owned by the one before), or, with `ring`, the first owned by the last. */
const chain = (n, ring = false) => new Map(Array.from({ length: n }, (_, i) => [`m${i}`, i === 0 ? (ring ? `m${n - 1}` : null) : `m${i - 1}`]));

test('a single owner chain of 20,000 marks is read with at most one owner look-up a mark, whatever order its marks come in', () => {
  for (const order of ['root first', 'leaf first']) {
    const owners = chain(20000), keyed = order === 'root first' ? owners : new Map([...owners].reverse());
    let lookups = 0;
    assert.equal(findRing(keyed, () => { lookups += 1; }), null);
    assert.ok(lookups <= 20000, `${order}: ${lookups} look-ups for 20,000 marks`);
  }
  // and which of them reach a mover: each mark settled once
  const byId = new Map([...chain(20000)].map(([id, owner]) => [id, { owner }])), movers = new Set(['m0']);
  assert.equal(ownedBy(byId, movers).size, 20000);
  assert.equal(ownedBy(byId, new Set(['nobody'])).size, 1);
});

test('rings of 2 and of 5,000 marks are found and named; a chain into a ring is found from its tail', () => {
  assert.deepEqual(findRing(chain(2, true)), ['m0', 'm1']);
  let lookups = 0;
  const big = findRing(chain(5000, true), () => { lookups += 1; });
  assert.equal(big.length, 5000);
  assert.ok(lookups <= 5000, `${lookups} look-ups`);
  const tail = new Map([['t0', 'm0'], ...chain(3, true)]);
  assert.deepEqual(findRing(tail).sort(), ['m0', 'm1', 'm2']);
});

test('readDrawn refuses a ring of 2 and the longest ring a frame can hold, naming the frame and its marks; a frame-long chain reads', () => {
  const frame = (owners) => [{ t: 0, view: { z: 1, tx: 0, ty: 0 }, marks: [...owners].map(([id, owner]) => mark(id, 'part', [0, 0, 1, 1], { owner })) }];
  assert.throws(() => readDrawn(frame(chain(2, true))), { message: 'choreography: frame 0: "m0" → "m1" → "m0" own each other in a ring — a mark\'s owners are a chain that ends (owned(…) calls nest)' });
  const most = CHOREOGRAPHY.mostMarks.value;
  assert.throws(() => readDrawn(frame(chain(most, true))), (e) => e.message.startsWith(`choreography: frame 0: "m0" → "m${most - 1}" → "m${most - 2}" → `) && e.message.includes(`… (${most} marks) own each other in a ring`));
  const long = frame(chain(most));
  assert.equal(readDrawn(long)[0].marks.length, most);
  // the critics that follow owners stay with it: a hero at the root of a frame-long chain travels, every part with it
  const moved = (t, dx) => ({ t, view: { z: 1, tx: 0, ty: 0 }, marks: long[0].marks.map((m, i) => ({ ...m, role: i ? 'part' : 'hero', box: [dx, 0, dx + 1, 1] })) });
  const r = checkChoreography({ drawn: [moved(0, 0), moved(0.05, 0), moved(0.1, 30), moved(0.2, 60), moved(0.5, 60)] });
  assert.deepEqual(r.findings.filter((f) => f.critic === 'quiet-stage'), []);
  assert.equal(r.measures['quiet-stage'][0].basis.changes, 0);
});
