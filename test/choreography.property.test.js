// The choreography critics' properties (docs/design/2026-12-choreography.md §5, round 1): a record with no change
// passes the quiet stage and a part following its owner — judged, not "not run" — for random records of every role.
// Seeded, so a failure names a run that repeats; FC_RUNS=20000 npm test runs a deep sweep.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { checkChoreography } from '../choreography.js';
import { recordArb } from './choreographyArbitrary.js';

const RUNS = Number(process.env.FC_RUNS) || 300;
const SEED = 20261202;

test('a record with no change passes quiet-stage and stray-after-hide, judged and not "not run"; owner-alpha passes when every part is drawn at most at its owner\'s alpha', () => {
  fc.assert(fc.property(recordArb({ still: true }), (drawn) => {
    const r = checkChoreography({ drawn });
    // a pass is no warning; a note says what could not be judged (an owner drawn in no frame) and is no fault
    const of = (critic) => r.findings.filter((f) => f.critic === critic && f.level === 'warn');
    assert.deepEqual(of('quiet-stage'), []);
    assert.deepEqual(r.measures['quiet-stage'], [{ who: null, value: 0, basis: { change: null, flights: 0 } }], 'nothing travels, and the record says it looked');
    assert.deepEqual(of('stray-after-hide'), []);
    const owned = drawn[0].marks.some((m) => m.owner !== null && drawn[0].marks.some((o) => o.id === m.owner));
    assert.equal(r.notRun.some((n) => n.critic === 'stray-after-hide'), !drawn[0].marks.some((m) => m.owner !== null), 'judged — or noted — whenever a mark has an owner');
    if (owned) assert.deepEqual(r.measures['stray-after-hide'].filter((m) => !m.basis.unseen).map((m) => m.basis.hides), [0]);
    for (const f of r.findings.filter((x) => x.critic === 'stray-after-hide')) assert.match(f.message, /is drawn in no frame, so when it hides is not seen$/);
    // owner-alpha compares a part with its owner in one frame: with every part at most at its owner's alpha, nothing
    // (each part's alpha the least along its chain of owners: a part of a part follows both)
    const byId = new Map(drawn[0].marks.map((m) => [m.id, m])), held = new Map();
    const alphaOf = (m, seen = new Set()) => {
      if (held.has(m.id)) return held.get(m.id);
      const owner = m.owner !== null && !seen.has(m.owner) ? byId.get(m.owner) : undefined, a = owner ? Math.min(m.alpha, alphaOf(owner, new Set([...seen, m.id]))) : m.alpha;
      held.set(m.id, a);
      return a;
    };
    const follows = drawn.map((f) => ({ ...f, marks: f.marks.map((m) => ({ ...m, alpha: alphaOf(m) })) }));
    assert.deepEqual(checkChoreography({ drawn: follows }).findings.filter((f) => f.critic === 'owner-alpha' && f.level === 'warn'), []);
  }), { numRuns: RUNS, seed: SEED });
});

test('a record whose only change is one hero\'s flight passes quiet-stage at every sample rate, and adding a change to anything else in that flight is found', () => {
  fc.assert(fc.property(fc.constantFrom(15, 20, 30, 50, 60), fc.integer({ min: 20, max: 400 }), fc.integer({ min: 0, max: 30 }), (rate, by, at) => {
    const frames = Array.from({ length: 3 * rate + 1 }, (_, k) => {
      const t = 10 + k / rate, x = t <= 11 ? 0 : t >= 12 ? by : by * (t - 11);
      return { t, view: { z: 1, tx: 0, ty: 0 }, marks: [{ id: 'hero', owner: null, role: 'hero', box: [100 + x, 400, 240 + x, 500], alpha: 1, kind: 'path', sig: 'h' },
        { id: 'd1', owner: null, role: 'device', box: [900, 100, 1000, 200], alpha: 1, kind: 'path', sig: t >= 11 + at / 31 && t < 11.5 + at / 31 ? 'lit' : 'dark' }] };
    });
    const sigOnly = frames.map((f) => ({ ...f, marks: [f.marks[0], { ...f.marks[1], sig: 'dark' }] }));
    assert.deepEqual(checkChoreography({ drawn: sigOnly }).findings.filter((f) => f.critic === 'quiet-stage'), []);
    assert.deepEqual(checkChoreography({ drawn: frames }).findings.filter((f) => f.critic === 'quiet-stage').map((f) => f.who), ['d1']);
  }), { numRuns: Math.ceil(RUNS / 3), seed: SEED });
});
