// A body's reaches and points are 0.40.0's unless the corrective step applies (round 2, docs/design/2026-11-bodies.md
// §11.3): eight lists — in reach, out of reach, straight down, a shoulder at its limit, the far hand, a lean past the
// heels that no step keeps over the feet, a chain of three with wrappers, a body facing −1 — against pins made by
// 0.40.0's own code (dcd9ae4), each move without the `strategy` 0.41.0 adds beside its plan. The pin is the human-bytes
// one: shapes, integers and words exact, every other number in its cell of a 1e-6 grid (portable: CI is Linux).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { differs, STEP } from './human-bytes.fixture.mjs';
import { planIntents } from '../human.js';
import { humanRig } from '../body.js';

const pinned = JSON.parse(readFileSync(new URL('./human-body-0.40.0.fixture.json', import.meta.url), 'utf8'));
const bodies = [humanRig({ name: 'ana', height: 350 }), humanRig({ name: 'lea', height: 300, facing: -1 })];

test('0.40.0\'s body plans stay as they were where no corrective step applies: every move\'s plan, reason and checks', () => {
  assert.equal(pinned.version, '0.40.0'); assert.equal(pinned.step, STEP); assert.equal(pinned.lists.length, 8);
  for (const [i, { list, pin }] of pinned.lists.entries()) {
    const r = planIntents(list, { bodies });
    assert.ok(r.plans.every((m) => m.strategy.strategy === 'as-written'), `list ${i}: as written`);
    assert.equal(differs(r.plans.map(({ strategy, ...m }) => m), pin), null, `list ${i}: ${JSON.stringify(list)}`);
  }
});

test('the one 0.40.0 plan that changes: a reach past the heels a step back keeps over the feet (to [260, 320] from [400, 600])', () => {
  const r = planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to: [260, 320] }], { bodies });
  assert.equal(r.plans[0].strategy.strategy, 'corrective-step');
  assert.equal(r.plans[0].plan.kind, 'corrective-step');
});
