// Arms that start from a part of the body: they go where that part takes them, and hang as they did.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { readModel, robotLimbs } from '../model3d.js';
import { buildScene3d, drawScene3d, planScene3d } from '../scene3d.js';
import { armAt, shouldersAt } from '../src/model3d/body.js';

const RUNS = { seed: Number(process.env.FC_SEED ?? 20261223), numRuns: Number(process.env.FC_RUNS ?? 60) };
const near = (a, b, by = 1e-6) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= by, `${a} is not ${b}`));
const limbs = (on) => robotLimbs({ arms: { at: [2, 10, 0], long: [3, 3], thick: [1, 1], ...(on ? { on } : {}) }, legs: { at: [1, 5, 0], long: [2.5, 2.5], thick: [1, 1], foot: [1, 0.5, 0], size: [1, 1, 2] }, paints: { shell: 'skin', trim: 'skin', joint: 'skin', inset: 'skin' } });
/** A trunk that bends at its waist and may shrug, one or both of its shoulders named, and a head. */
const body = (on, { two = false, more = [] } = {}) => { const { parts, body: own } = limbs(on); return { paints: { skin: { colour: '#b9764f' } }, dials: { bow: 0, up: 0, gone: 0 }, body: { ...own, neck: [0, 11, 0] }, parts: [...parts,
  { name: 'trunk', at: [0, 5, 0], moves: [{ by: 'bow', turn: [90, 0, 0] }], parts: [{ box: [4, 6, 2], at: [0, 3, 0], paint: 'skin' },
    ...(two ? [1, -1].map((s) => ({ name: `shoulder ${s > 0 ? 'left' : 'right'}`, at: [s * 2, 5, 0], moves: [{ by: 'up', at: [s * 2, 6, 0] }], parts: [{ ball: 0.6, paint: 'skin' }] })) : []), { name: 'head', parts: [{ ball: 1, paint: 'skin' }] }] }, ...more] }; };
const at = (model, state) => shouldersAt(model.body, model.nodes, { ...model.dials, ...state });
const refused = (spec) => { try { readModel(spec); return ''; } catch (e) { return e.message; } };

test('with its dials at rest a body\'s arms start where it says, whatever they are on', () => {
  const plain = readModel(body(null)); assert.equal(at(plain, {}), null);
  for (const model of [readModel(body('trunk')), readModel(body('shoulder', { two: true }))]) { const { left, right } = at(model, {}); near(left, [2, 10, 0]); near(right, [-2, 10, 0]); }
});

test('a back that bows takes both shoulders with it, and a shrug lifts each on its own part', () => {
  near(at(readModel(body('trunk')), { bow: 1 }).left, [2, 5, 5]); near(at(readModel(body('trunk')), { bow: 1 }).right, [-2, 5, 5]);
  const two = readModel(body('shoulder', { two: true }));
  near(at(two, { up: 1 }).left, [2, 11, 0]); near(at(two, { up: 1 }).right, [-2, 11, 0]); near(at(two, { up: 1, bow: 1 }).left, [2, 5, 6]);
  const yoke = readModel(body('shoulder', { two: true, more: [{ name: 'shoulder', at: [0, 10, 0], parts: [{ ball: 1, paint: 'skin' }] }] })); near(at(yoke, { up: 1 }).left, [2, 11, 0]); near(at(yoke, { up: 1 }).right, [-2, 11, 0]);   // a side of its own before one they share
});

test('the arms still hang: only where they start is taken along', () => {
  const pose = { raise: 0, out: 6, bend: 10 }, arm = { at: [2, 10, 0], long: [3, 3] }, here = armAt(arm, 'right', pose), there = armAt(arm, 'right', pose, [1, 2, 3]);
  near(here.shoulder, [-2, 10, 0]); near(there.shoulder, [1, 2, 3]);
  for (const k of ['elbow', 'wrist', 'tip']) near(there[k].map((v, i) => v - there.shoulder[i]), here[k].map((v, i) => v - here.shoulder[i]));
  near(there.front, here.front); near(there.palm, here.palm);
});

test('in a scene the arms are drawn from the shoulders, and one with nothing said of it is drawn as before', () => {
  const places = (on, set) => { const models = { ana: body(on) }, plan = planScene3d({ seconds: 2, models, cast: [{ name: 'ana', model: 'ana', set }], shots: [{ at: 0, on: 'ana' }] }), built = buildScene3d(plan, models), drawn = drawScene3d(built, 0);
    return Object.fromEntries(built.objects.map((o) => [o.node, drawn.at[o.name].slice(9)])); };
  const [plain, held] = [places(null, { bow: 1 }), places('trunk', { bow: 1 })], same = places('trunk', { bow: 0 }), was = places(null, { bow: 0 });
  assert.deepEqual(Object.keys(same), Object.keys(was)); for (const k of Object.keys(was)) near(same[k], was[k], 1e-4);
  const moved = Object.keys(held).filter((k) => held[k].some((v, i) => Math.abs(v - plain[k][i]) > 0.5));
  assert.ok(moved.length >= 4, `${moved.length} pieces went with the back`);
});

test('what the arms cannot start from is told in words', () => {
  assert.match(refused(body('chest')), /arms\.on "chest" is not a part of this model, and neither is "chest left"/);
  assert.match(refused(body('trunk', { more: [{ name: 'trunk', parts: [{ ball: 1, paint: 'skin' }] }] })), /"trunk" is the name of 2 parts/);
  for (const name of ['head', 'arm left upper', 'foot left']) assert.match(refused(body(name)), /in the head or in a limb/);
  assert.match(refused(body('bud', { more: [{ name: 'bud', grow: 0, moves: [{ by: 'gone', grow: 1 }], parts: [{ ball: 1, paint: 'skin' }] }] })), /next to nothing with its dials at rest/);
  assert.match(refused(body(3)), /arms\.on/);
});

test('any bow and any shrug: both shoulders stay as far from the waist as the part they are on, and mirror each other', () => {
  const two = readModel(body('shoulder', { two: true })), share = fc.integer({ min: 0, max: 100 }).map((v) => v / 100);
  fc.assert(fc.property(share, share, (bow, up) => {
    const { left, right } = at(two, { bow, up }); near(left, [-right[0], right[1], right[2]]);
    assert.ok(Math.abs(Math.hypot(left[1] - 5, left[2]) - (5 + up)) < 1e-6);
  }), RUNS);
});
