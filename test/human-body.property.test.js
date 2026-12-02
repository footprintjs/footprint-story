// Properties of a body's moves (round 1C of docs/design/2026-11-bodies.md): a sample is the same alone or in a track at
// any rate (purity, §3); world angles never jump across ±π between samples (continuity, §3); a target in reach is met;
// and the reach-range critic's walk is a place the reach is in range from. FC_RUNS=5000 npm test runs a deep sweep.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { planIntents, sampleMove, sampleTrack, checkMove } from '../human.js';
import { humanRig } from '../body.js';

const RUNS = Number(process.env.FC_RUNS) || 300;
const ana = humanRig({ name: 'ana', height: 350 }), bo = humanRig({ name: 'bo', height: 280, facing: -1 });
const bodies = [ana, bo];
const crane = { name: 'crane', parts: [{ name: 'base', parent: null, length: 0, mass: 1 }, { name: 'upper', parent: 'base', length: 60, mass: 1, rest: Math.PI / 2 }, { name: 'lower', parent: 'upper', length: 50, mass: 1 }],
  chains: [{ name: 'arm-n', parts: ['upper', 'lower'], solver: 'two-bone', bend: 'back' }] };

const xy = fc.tuple(fc.integer({ min: 0, max: 900 }), fc.integer({ min: 0, max: 700 }));
const wrapArb = fc.option(fc.array(fc.oneof(
  fc.record({ wrapper: fc.constant('anticipate'), share: fc.double({ min: 0.05, max: 0.5, noNaN: true }) }),
  fc.record({ wrapper: fc.constant('follow-through') }),
  fc.record({ wrapper: fc.constant('overshoot'), by: fc.integer({ min: 0, max: 30 }) }),
  fc.record({ wrapper: fc.constant('hold'), at: fc.constant(0), seconds: fc.double({ min: 0.05, max: 0.3, noNaN: true }) })), { maxLength: 2 }), { nil: undefined });
const bodyIntent = fc.tuple(fc.constantFrom('ana', 'bo'), fc.oneof(
  fc.record({ do: fc.constant('reach'), to: xy, hand: fc.constantFrom('near', 'far') }),
  fc.record({ do: fc.constant('point'), toward: xy, hand: fc.constantFrom('near', 'far') })), wrapArb)
  .map(([body, intent, wrap]) => ({ ...intent, body, from: [450, 600], ...(wrap ? { wrap } : {}) }));

test('a sample is the same sampled alone or in a track, at any rate', () => {
  fc.assert(fc.property(bodyIntent, fc.integer({ min: 1, max: 1000 }), (intent, rate) => {
    const m = planIntents([intent], { bodies }).moves[0];
    fc.pre(m.plan.seconds * rate < 4000);
    const track = sampleTrack(m, { rate });
    // in any order: the last first, then every third, then the rest
    const order = [track.samples.length - 1, ...track.samples.keys()].filter((k, i, all) => all.indexOf(k) === i).sort((a, b) => (a % 3) - (b % 3));
    for (const k of order) assert.deepStrictEqual(track.samples[k], { ...sampleMove(m, track.samples[k].t), t: track.samples[k].t });
  }), { numRuns: Math.ceil(RUNS / 3) });
});

test('world angles never jump across ±π between samples — a free joint by its turns, a limited one by its window; a jump that is a real pose (a joint held at one end of its window, then the other) is a joint-limit warning', () => {
  fc.assert(fc.property(bodyIntent, (intent) => {
    const m = planIntents([intent], { bodies }).moves[0], s = sampleTrack(m, { rate: 240 }).samples;
    let jumped = false;
    for (let k = 1; k < s.length; k += 1) jumped ||= s[k].angles.some((a, i) => Math.abs(a - s[k - 1].angles[i]) >= Math.PI);
    if (jumped) assert.ok(checkMove(m).findings.some((f) => f.critic === 'joint-limit' && f.level === 'warn'), 'a jump is said');
  }), { numRuns: Math.ceil(RUNS / 3) });
  // a rig with free joints, reaching anywhere round its root: never a jump. (A path straight through the root itself —
  // within 20 px of it — swings the limb round in an instant: a real motion, not a number's wrap, so it is left out.)
  fc.assert(fc.property(fc.tuple(fc.integer({ min: -110, max: 110 }), fc.integer({ min: 280, max: 500 })), (to) => {
    const [ax, ay] = [0, 500 - 390], [bx, by] = [to[0], to[1] - 390], len = Math.hypot(bx - ax, by - ay);
    fc.pre(len > 1 && Math.abs(ax * by - ay * bx) / len > 20 && Math.hypot(bx, by) > 20);
    const m = planIntents([{ do: 'reach', body: 'crane', from: [0, 500], to }], { bodies: [crane] }).moves[0], s = sampleTrack(m, { rate: 240 }).samples;
    for (let k = 1; k < s.length; k += 1) s[k].angles.forEach((a, i) => assert.ok(Math.abs(a - s[k - 1].angles[i]) < Math.PI, `part ${i} at ${s[k].t}`));
  }), { numRuns: Math.ceil(RUNS / 3) });
});

test('a target in reach in front of the shoulder is met: no reach-range finding, the miss under 1e-9 of the arm', () => {
  fc.assert(fc.property(fc.double({ min: -1, max: 1.4, noNaN: true }), fc.double({ min: 0.55, max: 0.9, noNaN: true }), fc.constantFrom('near', 'far'), (angle, share, hand) => {
    const R = (0.186 + 0.146) * 350, sx = 400, sy = 600 - 0.818 * 350, to = [sx + Math.cos(angle) * share * R, sy + Math.sin(angle) * share * R];
    const r = planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to, hand }], { bodies });
    assert.ok(r['duration-0'].miss <= 1e-9 * R, `${r['duration-0'].miss}`);
    assert.ok(!r.findings.some((f) => f.critic === 'reach-range'));
  }), { numRuns: Math.ceil(RUNS / 3) });
});

test('the walk reach-range names is a place the same reach is in range from', () => {
  fc.assert(fc.property(fc.integer({ min: 600, max: 1400 }), fc.integer({ min: 230, max: 400 }), fc.boolean(), (dx, y, left) => {
    const to = [left ? 400 - dx + 400 : dx, y].map(Math.round), r = planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to }], { bodies });
    const f = r.findings.find((x) => x.critic === 'reach-range');
    fc.pre(f !== undefined);   // a place the spine's lean brings in reach is not out of it
    const walk = f.fix.match(/^walk closer first: \{do: 'walk', body: 'ana', to: \[(-?\d+), 600\]\}( \(past it, so it is in front\))?, or reach nearer/);
    assert.ok(walk, f.fix);
    const there = planIntents([{ do: 'reach', body: 'ana', from: [Number(walk[1]), 600], to }], { bodies });
    assert.ok(!there.findings.some((x) => x.critic === 'reach-range'), JSON.stringify(there.findings));
  }), { numRuns: Math.ceil(RUNS / 3) });
});
