// Moods on a model's own dials: how they are read, the order a change goes through a body in, and what a scene does with them.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { readModel, MODEL_LIMITS } from '../model3d.js';
import { buildScene3d, drawScene3d, planScene3d, poseAt, SCENE3D_LIMITS } from '../scene3d.js';
import { MOOD_LIMITS } from '../src/model3d/moods.js';
import { setsOf } from '../src/scene3d/feel.js';

const RUNS = { seed: Number(process.env.FC_SEED ?? 20261223), numRuns: Number(process.env.FC_RUNS ?? 60) };
const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
/** A head on a trunk, its brows, its nod and its back turned by moods: eyes first, the back last. */
const face = (moods = MOODS) => ({
  paints: { skin: { colour: '#b9764f' } }, dials: { brow: 0, nod: 0, back: 0.1 },
  parts: [{ box: [1, 1, 1], at: [0, 0.5, 0], paint: 'skin', moves: [{ by: 'back', turn: [20, 0, 0] }] }, { ball: 0.4, at: [0, 1.4, 0], paint: 'skin', moves: [{ by: 'nod', at: [0, 1.4, 0.3] }, { by: 'brow', at: [0, 1.5, 0] }] }],
  ...(moods ? { moods } : {}),
});
const MOODS = { order: [{ dials: ['brow'], after: 0, seconds: 0.2 }, { dials: ['nod'], after: 0.3, seconds: 0.5 }, { dials: ['back'], after: 0.6, seconds: 1 }],
  of: { sad: { set: { brow: 1, nod: 0.8, back: 1 }, pace: 2 }, glad: { set: { brow: 0.5, nod: -0.4 } }, shaken: { set: { brow: 1 }, beats: [{ after: 1, seconds: 0.1, set: { nod: 0.5 } }, { after: 1.2, seconds: 0.1, set: { nod: 0.2 } }] } } };
const scene = (acts, more = {}) => planScene3d({ seconds: 12, models: { face: face(more.moods ?? MOODS) }, cast: [{ name: 'ana', model: 'face', ...more.cast }], acts: acts.map((a) => ({ who: 'ana', ...a })), shots: [{ at: 0, on: 'ana' }] });
const dials = (plan, t) => poseAt(plan, t).cast.ana.dials;
const told = (acts, more) => { try { scene(acts, more); return ''; } catch (e) { return e.message; } };
const refused = (moods) => { try { readModel(face(moods)); return ''; } catch (e) { return e.message; } };

test('a mood goes through the body in its order, at its own pace, and ends with every dial where it has it', () => {
  const plan = scene([{ at: 1, mood: 'sad' }]);
  assert.deepEqual(plan.moves.ana.dials.brow.map(({ at, seconds, to }) => [at, seconds, to]), [[1, 0.4, 1]]);
  assert.deepEqual(plan.moves.ana.dials.nod.map(({ at, seconds, to }) => [at, seconds, to]), [[1.6, 1, 0.8]]);
  assert.deepEqual(plan.moves.ana.dials.back.map(({ at, seconds, to }) => [at, seconds, to]), [[2.2, 2, 1]]);
  assert.deepEqual(dials(plan, 1), { brow: 0, nod: 0, back: 0.1 }, 'nothing before it');
  const soon = dials(plan, 1.5);
  assert.equal(soon.brow, 1); assert.equal(soon.nod, 0); assert.equal(soon.back, 0.1);
  assert.deepEqual(dials(plan, 5), { brow: 1, nod: 0.8, back: 1 });
});

test('the next mood takes back what it does not turn, and calm takes back everything', () => {
  const plan = scene([{ at: 1, mood: 'sad' }, { at: 5, mood: 'glad' }, { at: 8, mood: 'calm' }]);
  assert.deepEqual(dials(plan, 7.9), { brow: 0.5, nod: -0.4, back: 0.1 });
  assert.deepEqual(dials(plan, 11), { brow: 0, nod: 0, back: 0.1 });
});

test('a mood cut short never does what it had not come to yet', () => {
  const plan = scene([{ at: 1, mood: 'sad' }, { at: 2, mood: 'glad' }]);
  assert.deepEqual(plan.moves.ana.dials.back, [], 'the back had not begun to bend');
  assert.deepEqual(dials(plan, 6), { brow: 0.5, nod: -0.4, back: 0.1 });
});

test('`much` is how much of it is shown, and `seconds` how long all of it takes', () => {
  assert.deepEqual(dials(scene([{ at: 1, mood: 'sad', much: 0.5 }]), 9), { brow: 0.5, nod: 0.4, back: 0.55 });
  assert.deepEqual(dials(scene([{ at: 1, mood: 'sad', much: 0 }]), 9), { brow: 0, nod: 0, back: 0.1 });
  const quick = scene([{ at: 1, mood: 'sad', seconds: 0.8 }]).moves.ana.dials;
  near(quick.back[0].at + quick.back[0].seconds, 1.8); near(quick.brow[0].seconds, 0.1);
});

test('beats come after the rest of a mood, and end where they say', () => {
  const plan = scene([{ at: 1, mood: 'shaken' }]);
  assert.deepEqual(plan.moves.ana.dials.nod.map(({ at, to }) => [at, to]), [[2, 0.5], [2.2, 0.2]]);
  assert.deepEqual(dials(plan, 4), { brow: 1, nod: 0.2, back: 0.1 });
});

test('what is set by hand at the same moment stays, and a mood that has a dial where it is leaves it alone', () => {
  assert.equal(dials(scene([{ at: 1, mood: 'sad' }, { at: 1, set: { brow: 0.25 } }]), 9).brow, 0.25);
  assert.equal(dials(scene([{ at: 1, set: { back: 0.7 } }, { at: 2, mood: 'glad' }]), 9).back, 0.7, 'glad says nothing of the back');
});

test('a scene starts its dials where its cast has them, and a mood that ends goes back there', () => {
  const plan = scene([{ at: 1, mood: 'sad' }, { at: 5, mood: 'calm' }], { cast: { set: { nod: -0.2 } } });
  assert.equal(dials(plan, 0).nod, -0.2); near(dials(plan, 11).nod, -0.2);
});

test('the face\'s own four numbers stay calm for a model with moods, and are as before for one without', () => {
  const smiles = (models, mood) => poseAt(planScene3d({ seconds: 6, ...models, cast: [{ name: 'ana', ...(models.models ? { model: 'face' } : {}) }], acts: [{ who: 'ana', at: 0, mood }], shots: [{ at: 0, on: 'ana' }] }), 5).cast.ana.smile;
  assert.equal(smiles({ models: { face: face({ of: { happy: { set: { brow: 1 } } } }) } }, 'happy'), smiles({}, 'calm'));
  assert.ok(smiles({}, 'happy') > 0.5); assert.ok(smiles({ models: { face: face(null) } }, 'happy') > 0.5);
});

test('the picture follows: the head goes down in a sad one, and is where it was once calm', () => {
  const plan = scene([{ at: 1, mood: 'sad' }, { at: 5, mood: 'calm' }]), built = buildScene3d(plan, { face: face() }), ball = built.objects.at(-1).name;
  const z = (t) => drawScene3d(built, t).at[ball].at(-1);
  assert.ok(z(4.5) > z(0) + 0.2, `${z(4.5)} against ${z(0)}`); near(z(11), z(0), 1e-3);
});

test('what cannot be is told in words', () => {
  assert.match(told([{ at: 1, mood: 'happy' }]), /mood must be 'calm' or 'sad' or 'glad' or 'shaken'/, 'its own moods are the ones it has');
  assert.match(told([{ at: 1, mood: 'sad', much: 1.4 }]), /much.*at most 1/s);
  assert.match(told([{ at: 1, set: { nod: 1 }, much: 0.4 }]), /much.*belongs to a `mood`/s);
  const plain = () => planScene3d({ seconds: 6, cast: [{ name: 'ana' }], acts: [{ who: 'ana', at: 0, mood: 'happy', much: 0.5 }], shots: [{ at: 0, on: 'ana' }] });
  assert.throws(plain, /much.*moods of its own, and "ana"'s has none/s);
  assert.match(refused({ of: { sad: { set: { brows: 1 } } } }), /moods\.of\.sad\.set\.brows is not a dial of this model \(brow, nod, back\)/);
  assert.match(refused({ order: [{ dials: ['brow'] }, { dials: ['brow'] }], of: {} }), /in two groups/);
  assert.match(refused({ order: [{ dials: ['smile'] }], of: {} }), /must be a dial of this model/);
  assert.match(refused({ of: [] }), /moods by name/); assert.match(refused({ of: { sad: { set: 3 } } }), /dials by name/); assert.match(refused({ order: 3, of: {} }), /must be a list/);
  assert.match(refused({ of: { sad: { set: {}, pace: 0 } } }), /pace/); assert.match(refused({ of: { sad: { set: {}, beats: [{ after: -1, seconds: 1, set: {} }] } } }), /after/);
  assert.match(refused({ of: { sad: null } }), /sad/); assert.match(refused({ of: {}, order: [null] }), /order\[0\]/); assert.match(refused(3), /moods/);
  assert.match(refused({ of: Object.fromEntries(Array.from({ length: MOOD_LIMITS.moods + 1 }, (_, i) => [`m${i}`, { set: {} }])) }), /is the most/);
});

test('a few words cannot come to more turns of a dial than a scene can hold', () => {
  const many = Object.fromEntries(Array.from({ length: MODEL_LIMITS.dials }, (_, i) => [`d${i}`, 0])), all = (v) => Object.fromEntries(Object.keys(many).map((d) => [d, v]));
  const wild = (beats) => ({ ...face(null), dials: many, parts: [{ box: [1, 1, 1], paint: 'skin' }], moods: { of: { wild: { set: all(1), beats: Array.from({ length: beats }, (_, i) => ({ after: i / 10, seconds: 0.1, set: all(i % 2) })) } } } });
  assert.throws(() => readModel(wild(8)), /turns 576 dials in all.*512 is the most/);
  const film = (acts) => planScene3d({ seconds: 600, models: { face: wild(7) }, cast: [{ name: 'ana', model: 'face' }], acts: Array.from({ length: acts }, (_, i) => ({ who: 'ana', at: i, mood: i % 2 ? 'wild' : 'calm' })), shots: [{ at: 0, on: 'ana' }] });
  assert.ok(film(60)); assert.throws(() => film(100), new RegExp(`turn 28800 dials in all, and ${SCENE3D_LIMITS.turns} is the most`));
});

const felt = fc.record({ gap: fc.integer({ min: 0, max: 40 }).map((v) => v / 10), to: fc.constantFrom('sad', 'glad', 'shaken', 'calm'), much: fc.option(fc.integer({ min: 0, max: 10 }).map((v) => v / 10), { nil: undefined }), seconds: fc.option(fc.integer({ min: 1, max: 60 }).map((v) => v / 10), { nil: undefined }) });
test('any moods, one after another: in order of time, none past the next, and the last one left to itself has every dial where it says', () => {
  const { moods } = readModel(face()), rest = { brow: 0, nod: 0, back: 0.1 };
  fc.assert(fc.property(fc.array(felt, { minLength: 1, maxLength: 8 }), (list) => {
    let at = 0; const acts = list.map(({ gap, ...m }) => ({ who: 'ana', do: 'mood', at: at += gap, ...m })), sets = setsOf(acts, moods, rest);
    for (let i = 1; i < sets.length; i++) assert.ok(sets[i].at >= sets[i - 1].at);
    for (const s of sets) { assert.ok(s.seconds > 0 && Object.values(s.to).every(Number.isFinite)); assert.ok(s.at >= acts[0].at); }
    const last = acts.at(-1), much = last.much ?? 1, wanted = { ...rest, ...moods.of[last.to].set }, now = sets.reduce((d, s) => ({ ...d, ...s.to }), rest);
    for (const b of moods.of[last.to].beats) Object.assign(wanted, b.set);
    for (const d of Object.keys(rest)) near(now[d], rest[d] + (wanted[d] - rest[d]) * much);
  }), RUNS);
});

test('any moods in a scene: a dial never jumps, and never goes past where its moods take it', () => {
  fc.assert(fc.property(fc.array(felt, { minLength: 1, maxLength: 5 }), (list) => {
    let at = 0; const acts = list.map(({ gap, to, ...m }) => ({ at: +(at += gap).toFixed(2), mood: to, ...Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined)) })).filter((a) => a.at < 11.9);
    const plan = scene(acts);
    let before = dials(plan, 0);
    for (let t = 0; t <= 12; t += 0.005) {
      const now = dials(plan, t);
      for (const [d, v] of Object.entries(now)) { assert.ok(v >= -0.4001 && v <= 1.0001, `${d} is ${v}`); if (acts.every((a) => (a.seconds ?? 9) >= 2)) assert.ok(Math.abs(v - before[d]) < 0.2, `${d} jumped at ${t}`); }
      before = now;
    }
  }), { ...RUNS, numRuns: Math.min(RUNS.numRuns, 25) });
});
