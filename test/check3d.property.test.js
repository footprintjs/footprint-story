// The check on where things are, over random scenes: it says the distance there is, wherever the scene stands and however big it is.
import assert from 'node:assert/strict';
import test from 'node:test';
import fc from 'fast-check';
import { buildScene3d, checkScene3d, planScene3d } from '../scene3d.js';
import { prop, scene } from './support/roomScenes.js';
import { RUNS, scenes } from './scene3d-scenes.js';

const check = (intent, asked = { times: [0] }) => checkScene3d(buildScene3d(planScene3d(intent), intent.models ?? {}), asked).findings;
const table = prop('table'), TOP = 0.74;

test('a mug anywhere over a table floats by what is under it, and one in it sinks by what it is in', () => {
  fc.assert(fc.property(fc.integer({ min: -30, max: 25 }), fc.integer({ min: -50, max: 50 }), fc.integer({ min: -25, max: 25 }), fc.integer({ min: 0, max: 359 }), (mm, x, z, turn) => {
    const [found, ...more] = check(scene([table, prop('mug', [x / 100, TOP + mm / 1000, z / 100], { turn })]));
    assert.equal(more.length, 0);
    if (Math.abs(mm) <= 1) return;
    if (mm < 0 && mm > -4) return;   // less than an eye sees
    assert.equal(found?.critic, mm > 0 ? 'floats' : 'sinks', `${mm} mm`);
    assert.ok(Math.abs(found.by - Math.abs(mm) / 1000) < 2e-4, `${found.by} is not ${mm} mm`);
  }), RUNS);
});

test('a scene moved, turned round or grown has the same faults', () => {
  fc.assert(fc.property(fc.integer({ min: -40, max: 40 }), fc.integer({ min: -40, max: 40 }), fc.constantFrom(1, 10, 100), fc.integer({ min: 2, max: 24 }), (x, z, k, mm) => {
    const at = (p) => [(p[0] + x / 10) * k, p[1] * k, (p[2] + z / 10) * k], size = (s) => ({ size: s.map((v) => v * k) });
    const grown = scene([prop('table', at([0, 0, 0]), size([1.4, 0.74, 0.8])), prop('mug', at([0.1, TOP + mm / 1000, 0]), size([0.12, 0.1, 0.08])), prop('ball', at([0.3, TOP, 0.1]), size([0.22, 0.22, 0.22]))]);
    const found = check(grown);
    assert.deepEqual(found.map((f) => [f.critic, f.thing, f.on]), [['floats', 'mug', 'table']]);
    assert.ok(Math.abs(found[0].by / k - mm / 1000) < 3e-4);
  }), RUNS);
});

test('the order things are written in changes nothing', () => {
  const props = [prop('floor'), table, prop('mug', [0.2, TOP - 0.02, 0]), prop('book1', [-0.3, TOP + 0.015, 0]), prop('book2', [-0.3, TOP + 0.049, 0], { turn: 15 }), prop('ball', [2, 0, 1])];
  const told = (list) => check(scene(list, { on: 'mug' })).map((f) => f.message).sort(), first = told(props);
  assert.equal(first.length, 2);
  fc.assert(fc.property(fc.shuffledSubarray(props, { minLength: props.length }), (list) => assert.deepEqual(told(list), first)), RUNS);
});

test('any scene can be checked, and the same one says the same', () => {
  fc.assert(fc.property(scenes, (intent) => {
    const b = buildScene3d(planScene3d(intent), {}), a = checkScene3d(b, { most: 8, metres: 1 });
    for (const f of a.findings) assert.ok(f.message.length > 0 && f.fix.length > 0 && Number.isFinite(f.by) && f.by >= 0 && !/NaN|undefined|Infinity/.test(f.message + f.fix), JSON.stringify(f));
    assert.deepEqual(checkScene3d(b, { most: 8, metres: 1 }), a);
  }), { ...RUNS, numRuns: Math.min(RUNS.numRuns, 25) });
});
