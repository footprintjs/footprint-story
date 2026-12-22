// A model as data: read with every problem at once, built into plain solids, posed by its dials and its body.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { MODEL_LIMITS, faceScreen, modelProblems, readModel, robotLimbs } from '../model3d.js';
import { buildScene3d, drawScene3d, planScene3d, sceneAt } from '../scene3d.js';
import { inside, pointIn } from '../src/model3d/matrix.js';

const paints = { shell: { colour: '#e4d2bb', metal: 0.3 }, joint: { colour: '#1a202b' }, light: { colour: '#67cbff', glow: 3, lit: { talk: 5 } } };
const box = (size, at = [0, 0, 0], more = {}) => ({ box: size, at, paint: 'shell', ...more });
const near = (a, b, why) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${why ?? ''} ${a} is not ${b}`));
const limbPaints = { shell: 'shell', trim: 'shell', joint: 'joint', inset: 'joint' };
const robot = (more = {}) => {
  const limbs = robotLimbs({ arms: { at: [0.9, 2.4, 0], long: [0.6, 0.6], thick: [0.3, 0.25] }, legs: { at: [0.4, 1, 0], long: [0.5, 0.5], thick: [0.2, 0.25], foot: [0.6, 0.2, 0], size: [0.5, 0.3, 0.7] }, paints: limbPaints });
  return { paints, dials: { open: 1 }, parts: [box([1.6, 1.6, 0.8], [0, 2, 0], { moves: [{ by: 'open', grow: [1, 1, 1] }] }), faceScreen({ at: [0, 2.2, 0.4], size: [1, 0.5], eye: [0.2, 0.2], rim: 'joint', screen: 'joint', paint: 'light' }), ...limbs.parts], body: limbs.body, ...more };
};
const at = (plan, models, t) => drawScene3d(buildScene3d(plan, models), t);
/** Where an object's zero stands in the world. */
const origin = (m) => [m[9], m[10], m[11]];

test('a model gives what a planner needs: its box, where that box stands, its dials; and solids on the nodes they move with', () => {
  const model = readModel({ paints, dials: { lid: 0 }, unit: 0.01, parts: [box([100, 20, 60], [0, 10, -40]), box([100, 4, 60], [0, 22, -40], { moves: [{ by: 'lid', turn: [-90, 0, 0] }] })] });
  near(model.size, [1, 0.24, 0.6]);
  near(model.middle, [0, 0.12, -0.4], 'its middle is where its box is, not where its zero is');
  assert.deepEqual([model.nodes.length, model.solids.map((s) => s.node)], [2, [0, 1]], 'only what a dial moves gets a node');
  assert.ok(Object.isFrozen(model.solids[0].m));
  assert.deepEqual(readModel({ paints, parts: [{ ball: 0.5, paint: 'shell' }, { bar: [[0, 0, 0], [0, 1, 0]], thick: 0.2, paint: 'shell' }, { ring: 1, thick: 0.1, paint: 'shell' }, { turned: [[0, 0], [1, 0], [0, 1]], paint: 'shell' }, { text: 'CPU', size: 0.4, font: 'mono', paint: 'light' }] }).solids.map((s) => s.kind), ['block', 'block', 'turned', 'turned', 'letters']);
});

test('every problem in a model is named at once, where it is written', () => {
  const found = modelProblems({ paints: { ...paints, dull: { colour: 'red' } }, dials: { talk: 1 }, parts: [{ box: [1, 0, 1], paint: 'shell' }, { ball: 1, box: [1, 1, 1], paint: 'shell' }, box([1, 1, 1], [0, 0, 0], { paint: 'gold' }), box([1, 1, 1], [0, 0, 0], { moves: [{ by: 'lid' }] }), { text: 'a', size: 1, font: 'script', paint: 'shell' }, { parts: 'x' }] }).map((p) => `${p.at}: ${p.message}`);
  for (const wanted of [/^paints\.dull\.colour/, /^dials\.talk: is a dial every body has/, /^parts\[0\]\.box\[1\]/, /^parts\[1\]: must be exactly one of .*, not box and ball/, /^parts\[2\]\.paint: "gold"/, /^parts\[3\]\.moves\[0\]\.by: "lid" is not a dial/, /^parts\[4\]\.font: must be plain or mono/, /^parts\[5\]\.parts: must be a list/]) assert.ok(found.some((x) => wanted.test(x)), `${wanted} in\n${found.join('\n')}`);
  assert.match(modelProblems({ paints, parts: [] })[0].message, /has no shape in it/);
  assert.throws(() => readModel(7), /this model has 1 problem/);
});

test('repeats inside repeats are counted before anything is made: empty groups and long pipes too', () => {
  let parts = [box([1, 1, 1])], empty = [];
  for (let i = 0; i < 5; i++) { parts = [{ parts, repeat: { count: MODEL_LIMITS.copies } }]; empty = [{ parts: empty, repeat: { count: MODEL_LIMITS.copies } }]; }
  const pipe = [{ pipe: Array.from({ length: 500 }, (_, i) => [i, 0, 0]), thick: 0.1, paint: 'shell', repeat: { count: 1000 } }], before = process.hrtime.bigint();
  for (const list of [parts, empty, pipe]) assert.match(modelProblems({ paints, parts: list })[0].message, /shapes and groups with their repeats, and 40000 is the most/);
  assert.ok(Number(process.hrtime.bigint() - before) < 2e9, 'refused, not built');
  assert.equal(readModel({ paints, parts: [box([1, 1, 1], [0, 0, 0], { repeat: { count: 5, step: [2, 0, 0] } })] }).size[0], 9);
});

test('a dial moves its part from how it is written to where it says, and no further', () => {
  const models = { case: { paints, dials: { lid: 0 }, parts: [box([2, 1, 1], [0, 0.5, 0]), box([2, 0.1, 1], [0, 1, 0], { name: 'lid', show: 0, moves: [{ by: 'lid', from: 0, to: 2, at: [0, 3, 0], show: 1 }] })] } };
  const plan = planScene3d({ seconds: 3, models, props: [{ name: 'case', model: 'case' }], acts: [{ who: 'case', at: 1, set: { lid: 2 }, seconds: 1 }], shots: [{ at: 0, on: 'case' }] });
  const lid = (t) => { const f = at(plan, models, t), name = Object.keys(f.at).find((n) => n.includes('lid')); return name ? [origin(f.at[name])[1], f.shown[name] ?? 1] : null; };
  assert.equal(lid(0.5)?.[1] ?? 0, 0, 'not there yet');
  near(lid(1.5), [2, 0.5], 'half way');
  near(lid(2.9), [3, 1], 'there');
});

test('a prop given a size is drawn at that size, where the camera framed it, and stays square when it is tipped and turned', () => {
  const models = { chest: { paints, parts: [box([2, 1, 1], [0.5, 0.5, 0])] } }, prop = (more) => ({ name: 'chest', model: 'chest', at: [1, 0, 2], ...more });
  const boxAt = (more) => {
    const plan = planScene3d({ seconds: 1, models, props: [prop(more)], shots: [{ at: 0, on: 'chest', from: 'front' }] }), built = buildScene3d(plan, models), [o] = built.objects, m = drawScene3d(built, 0).at[o.name];
    const { m: own, size } = o.solids[0], out = [-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [-1, 1].map((k) => pointIn(inside(m, own), [i * size[0], j * size[1], k * size[2]].map((v) => v / 2)))));
    return { m, least: [0, 1, 2].map((k) => Math.min(...out.map((p) => p[k]))), most: [0, 1, 2].map((k) => Math.max(...out.map((p) => p[k]))), thing: sceneAt(plan, null, 0, null).things[0] };
  };
  const plain = boxAt({}), big = boxAt({ size: [6, 3, 0.5] });
  near([...plain.least, ...plain.most], [0.5, 0, 1.5, 2.5, 1, 2.5], 'its own size');
  near([...big.least, ...big.most], [-0.5, 0, 1.75, 5.5, 3, 2.25], 'stretched to the size it was given');
  for (const b of [plain, big, boxAt({ size: [6, 3, 0.5], turn: 90 })]) near(b.thing.at, b.least.map((v, k) => (v + b.most[k]) / 2), 'what the camera frames is what is drawn');
  const { m } = boxAt({ size: [6, 3, 0.5], tilt: 40, turn: 25 }), [x, y, z] = [m.slice(0, 3), m.slice(3, 6), m.slice(6, 9)], dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0);
  for (const pair of [[x, y], [y, z], [z, x]]) assert.ok(Math.abs(dot(...pair)) < 1e-3, 'no lean between its sides');
});

test('the camera knows where a tipped thing really is: a prop about any pivot, and a face when its body lies down', () => {
  const block = box([60, 30, 40], [10, 15, 20]), models = { off: { paints, unit: 0.01, parts: [block] }, own: { paints, unit: 0.01, pivot: [0, 0, -30], parts: [block] }, body: { paints, pivot: [0, 1.1, 0.1], parts: [box([1, 2, 0.6], [0, 1, 0]), { ball: 0.3, at: [0, 1.6, 0], paint: 'light' }] } };
  const middleDrawn = (plan, paint) => { const built = buildScene3d(plan, models), o = built.objects.find((x) => x.paint.includes(paint)), m = inside(drawScene3d(built, 1).at[o.name], o.solids[0].m); return [m[9], m[10], m[11]]; };
  const close = (a, b, why) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-3, `${why}: ${a} is not ${b}`));
  for (const model of ['off', 'own']) for (const more of [{}, { size: [1.2, 0.6, 0.2] }, { turn: 70 }]) for (const tilt of [0, 40, 90, -130]) {
    const plan = planScene3d({ seconds: 2, models, props: [{ name: 'it', model, at: [0.3, 0.5, 1], tilt, ...more }], shots: [{ at: 0, on: 'it', from: 'front' }] }), drawn = middleDrawn(plan, 'shell');
    close(sceneAt(plan, plan.moves, 1, ['it']).things[0].at, drawn, `${model} ${JSON.stringify(more)} tipped ${tilt}`);
    close(plan.camera[0].camera.target, drawn, 'and the shot is on it');
  }
  const cast = [{ name: 'bo', model: 'body', height: 1, at: [2, 0, 0], turn: 30, idle: 0, head: { at: 0.8, r: 0.15 } }], lies = planScene3d({ seconds: 2, models, cast, acts: [{ who: 'bo', at: 0, tilt: -90, seconds: 0.5 }], shots: [{ at: 0, on: 'bo.face', from: 'front high' }] });
  close(sceneAt(lies, lies.moves, 1, ['bo.face']).things[0].at, middleDrawn(lies, 'light'), 'a face where the head lies');
});

test('a model flat in a way stays flat in it, whatever size it is given', () => {
  const models = { word: { paints, unit: 0.01, parts: [{ text: 'CPU', size: 20, paint: 'light' }] } }, deep = (more) => {
    const plan = planScene3d({ seconds: 1, models, props: [{ name: 'word', model: 'word', ...more }], shots: [{ at: 0, on: 'word', from: 'front' }] }), [m] = Object.values(at(plan, models, 0).at);
    return [Math.hypot(...m.slice(6, 9)), plan.props[0].size[2]];
  };
  assert.deepEqual(deep({ size: [1, 0.5, 0.05] }), deep({}));
});

test('a plan kept as JSON stays its owner\'s to edit once it is built', () => {
  const plan = JSON.parse(JSON.stringify(planScene3d({ seconds: 1, props: [{ name: 'card', size: [1, 1, 1] }], shots: [{ at: 0, on: 'card' }] })));
  const built = buildScene3d(plan);
  plan.props[0].at = [9, 9, 9];
  assert.notDeepEqual(built.plan.props[0].at, [9, 9, 9]);
});

test('arms and legs reach from their joints: bones keep their length, feet stand on the ground, and a body in the air tucks them', () => {
  const models = { robo: robot() }, plan = planScene3d({ seconds: 4, models, cast: [{ name: 'robo', model: 'robo', idle: 0 }], acts: [{ who: 'robo', at: 0.5, gesture: 'wave' }, { who: 'robo', at: 2.5, to: [3, 0, 0], by: 'leap', high: 2, seconds: 1 }], shots: [{ at: 0, on: 'robo', size: 'wide' }] });
  const built = buildScene3d(plan, models), find = (f, part) => origin(f.at[Object.keys(f.at).find((n) => n.includes(part))]);
  for (let t = 0; t < 4; t += 0.1) {
    const f = drawScene3d(built, t);
    for (const side of ['left', 'right']) {
      const [shoulder, elbow, wrist] = [`arm ${side} upper`, `arm ${side} lower`, `hand ${side}`].map((n) => find(f, n)), [hip, knee, ankle] = [`leg ${side} upper`, `leg ${side} lower`, `foot ${side}`].map((n) => find(f, n)), far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
      for (const [a, b, long] of [[shoulder, elbow, 0.6], [elbow, wrist, 0.6]]) assert.ok(Math.abs(far(a, b) - long) < 1e-4, `the ${side} arm stretches at ${t}: ${far(a, b)}`);
      assert.ok(far(hip, knee) < 0.51 && far(knee, ankle) < 0.51, `the ${side} leg stretches at ${t}`);
      if (t < 2.4) assert.ok(Math.abs(ankle[1] - 0.2) < 1e-4, 'it stands');
    }
  }
  assert.ok(find(drawScene3d(built, 3), 'foot left')[1] > 1, 'off the ground');
});

test('any model: every number drawn is finite, and the same from kept JSON', () => {
  const part = fc.oneof(fc.record({ box: fc.tuple(fc.integer({ min: 1, max: 9 }), fc.integer({ min: 1, max: 9 }), fc.integer({ min: 1, max: 9 })), paint: fc.constant('shell'), at: fc.tuple(fc.integer({ min: -9, max: 9 }), fc.integer({ min: 0, max: 9 }), fc.integer({ min: -9, max: 9 })), turn: fc.tuple(fc.integer({ min: -180, max: 180 }), fc.integer({ min: -180, max: 180 }), fc.constant(0)) }),
    fc.record({ ball: fc.integer({ min: 1, max: 5 }), paint: fc.constant('light'), moves: fc.array(fc.record({ by: fc.constantFrom('a', 'time'), from: fc.constant(0), to: fc.integer({ min: 1, max: 3 }), at: fc.tuple(fc.integer({ min: -5, max: 5 }), fc.integer({ min: -5, max: 5 }), fc.constant(0)) }), { maxLength: 2 }) }));
  fc.assert(fc.property(fc.array(part, { minLength: 1, maxLength: 6 }), fc.integer({ min: 0, max: 20 }), (parts, tenth) => {
    const models = { it: { paints, dials: { a: 0 }, parts: [...parts, { parts, turn: [0, 30, 0], repeat: { count: 3, step: [1, 0, 0], turn: [0, 40, 0] } }] } };
    const plan = planScene3d({ seconds: 2, models, props: [{ name: 'it', model: 'it', turn: 20 }], acts: [{ who: 'it', at: 0.4, set: { a: 1 } }], shots: [{ at: 0, on: 'it' }] });
    const frame = at(plan, models, tenth / 10);
    for (const m of Object.values(frame.at)) assert.ok(m.length === 12 && m.every(Number.isFinite));
    assert.deepEqual(at(JSON.parse(JSON.stringify(plan)), JSON.parse(JSON.stringify(models)), tenth / 10), frame);
  }), { seed: 20261221, numRuns: 40 });
});
