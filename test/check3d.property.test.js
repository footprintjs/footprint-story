// The check on where things are, over random scenes: it says the distance there is, wherever the scene stands and however big it is.
import assert from 'node:assert/strict';
import test from 'node:test';
import fc from 'fast-check';
import { buildScene3d, checkScene3d, planScene3d } from '../scene3d.js';
import { prop, scene } from './support/roomScenes.js';
import { RUNS, scenes } from './scene3d-scenes.js';

const all = (intent, asked = { times: [0] }) => checkScene3d(buildScene3d(planScene3d(intent), intent.models ?? {}), asked).findings;
/** What is wrong with where things are: a thing deep in a floor or behind a wall is out of sight besides, and that is asked by itself. */
const check = (intent, asked) => all(intent, asked).filter((x) => x.critic !== 'hidden');
const table = prop('table'), TOP = 0.74;

test('a mug anywhere over a table floats by what is under it, and one in it sinks by what it is in', () => {
  fc.assert(fc.property(fc.integer({ min: -30, max: 25 }), fc.integer({ min: -50, max: 50 }), fc.integer({ min: -25, max: 25 }), fc.integer({ min: 0, max: 359 }), (mm, x, z, turn) => {
    const [found, ...more] = check(scene([table, prop('mug', [x / 100, TOP + mm / 1000, z / 100], { turn })]));
    assert.equal(more.length, 0);
    if (Math.abs(mm) <= 1) return;
    if (mm < 0 && mm > -5) return;   // less than an eye sees
    assert.equal(found?.critic, mm > 0 ? 'floats' : 'sinks', `${mm} mm`);
    assert.ok(Math.abs(found.by - Math.abs(mm) / 1000) < 2e-4, `${found.by} is not ${mm} mm`);
  }), RUNS);
});

test('a crate pushed into a wall, however they are turned, goes in by what it is pushed, and what is said brings it out', () => {
  fc.assert(fc.property(fc.integer({ min: 0, max: 450 }), fc.integer({ min: 0, max: 359 }), fc.integer({ min: -100, max: 100 }), fc.integer({ min: 0, max: 44 }), (mm, turn, along, own) => {
    const t = turn * Math.PI / 180, o = own * Math.PI / 180, half = 0.25 * (Math.cos(o) + Math.sin(o)), off = 0.05 + half - mm / 1000, x = along / 100, at = [x * Math.cos(t) + off * Math.sin(t), 0, off * Math.cos(t) - x * Math.sin(t)];
    const said = (p) => check(scene([prop('floor'), prop('wall', [0, 0, 0], { turn }), prop('crate', p, { turn: (turn + own) % 360 })])), [found, ...more] = said(at);
    assert.equal(more.length, 0);
    if (mm < 15) return assert.equal(found, undefined);
    if (mm < 23) return undefined;   // a thing turned in its box is as big as the box, and how far in it is is an estimate
    assert.deepEqual([found?.critic, found?.thing, found?.on], ['goes-into', 'crate', 'wall'], `${mm} mm`);
    assert.ok(Math.abs(found.by - Math.min(mm / 1000, half * 2 + 0.1 - mm / 1000)) < 2e-3, `${found.by} is not ${mm} mm`);
    const back = found.fix.match(/by \[(.*?)\]/)[1].split(', ').map(Number);
    return assert.deepEqual(said(at.map((v, r) => v + back[r])), [], 'moved as it says, it is out');
  }), RUNS);
});

test('two on one floor pushed into each other from a side are told so, and moved as they are told are clear', () => {
  const wide = { table: [1.4, 0.8], chair: [0.45, 0.45], crate: [0.5, 0.5], bookcase: [0.8, 0.3] }, kinds = Object.keys(wide);
  fc.assert(fc.property(fc.constantFrom(...kinds), fc.constantFrom(...kinds), fc.constantFrom(0, 1), fc.integer({ min: 30, max: 120 }), fc.integer({ min: -100, max: 100 }), fc.integer({ min: 95, max: 105 }), (a, b, along, mm, other, high) => {
    const off = (wide[a][along] + wide[b][along]) / 2 - mm / 1000, at = { [`${a}1`]: [0, 0, 0], [`${b}2`]: along ? [other / 1000, 0, off] : [off, 0, other / 1000] }, sized = b === 'table' ? { size: [1.4, 0.74 * high / 100, 0.8] } : {};
    const said = () => check(scene([prop('floor'), prop(`${a}1`, at[`${a}1`]), prop(`${b}2`, at[`${b}2`], sized)]), { times: [0], metres: 1 });
    let found = said();
    if (a === b && Math.abs(high - 100) < 4) assert.ok(found.length, 'it is told');   // tables further apart in height have next to nothing of their tops in each other
    for (let i = 0; i < 4 && found.length; i++) {
      // the way may be up, which the guide owns up to; but it is a way out
      const { thing, fix } = found[0], aside = fix.match(/^move "(.*?)" .* by \[(.*?)\]/), up = fix.match(/^lift it .* its foot at (.*?) high/);
      assert.ok(aside || up, fix);
      if (aside) at[aside[1]] = aside[2].split(', ').map((v, r) => at[aside[1]][r] + Number(v)); else at[thing][1] = Number(up[1]);
      found = said();
    }
    assert.deepEqual(found.map((f) => f.message), [], 'moved as it says, they are clear');
  }), RUNS);
});

test('a thing at any depth in a floor of any thickness sinks by that depth, and lifted by it stands', () => {
  fc.assert(fc.property(fc.constantFrom('ball', 'mug', 'crate', 'lamp', 'book', 'bird'), fc.constantFrom('floor', 'boards', 'room'), fc.integer({ min: 25, max: 300 }), fc.integer({ min: 0, max: 359 }), (what, floor, mm, turn) => {
    const said = (y) => check(scene([prop(floor), prop(what, [0.4, y, 1], { turn })])).filter((x) => x.critic !== 'flickers'), [found, ...more] = said(-mm / 1000);
    // all of it under the floor is a thing under the floor
    if (mm / 1000 >= { ball: 0.22, mug: 0.1, crate: 0.5, lamp: 0.4, book: 0.034, bird: 0.1 }[what]) return undefined;
    assert.equal(more.length, 0, JSON.stringify([found, ...more].map((x) => x.message)));
    assert.deepEqual([found?.critic, found?.thing, found?.on], ['sinks', what, floor], `${mm} mm: ${found?.message}`);
    assert.ok(Math.abs(found.by - mm / 1000) < 1e-3, `${found.by} is not ${mm} mm`);
    return assert.deepEqual(said(-mm / 1000 + found.by), []);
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

test('a ball in a box is out of sight from a side and in sight from above, whichever way they stand', () => {
  fc.assert(fc.property(fc.integer({ min: 0, max: 359 }), fc.integer({ min: -180, max: 180 }), fc.integer({ min: 0, max: 20 }), fc.integer({ min: 65, max: 85 }), fc.constantFrom(1, 10), (turn, azimuth, low, high, k) => {
    const grown = { size: [0.5 * k, 0.31 * k, 0.4 * k], turn }, seen = (elevation) => all(scene([prop('floor'), prop('box', [0, 0, 0], grown), prop('ball', [0, 0.02 * k, 0], { size: [0.16 * k, 0.16 * k, 0.16 * k] })], { from: { azimuth, elevation } })).filter((x) => x.critic === 'hidden').map((x) => [x.level, x.thing, x.on]);
    assert.deepEqual([seen(low), seen(high)], [[['warn', 'ball', 'box']], []]);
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
