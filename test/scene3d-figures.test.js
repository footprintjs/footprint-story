// A model with a body, used as a thing and not as somebody: it stands as that body does when nothing is asked of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { person } from '../kits3d.js';
import { robotLimbs } from '../model3d.js';
import { buildScene3d, drawScene3d, planScene3d } from '../scene3d.js';
import { drawnOf, nodesOf, stillOf } from '../src/scene3d/stand.js';
import { RUNS } from './scene3d-scenes.js';

/** A robot in separate parts, its hip 0.92 high. */
function robot(more = {}) {
  const paints = { shell: { colour: '#e4d2bb' }, joint: { colour: '#1a202b' } }, each = 0.84 * 1.04 / 2, limbs = robotLimbs({ arms: { at: [0.25, 1.38, 0], long: [0.3, 0.28], thick: [0.1, 0.1] }, paints: { shell: 'shell', trim: 'shell', joint: 'joint', inset: 'joint' } });
  const leg = (side) => [...['upper', 'lower'].map((which) => ({ name: `leg ${side} ${which}`, parts: [{ bar: [[0, 0, 0], [0, each, 0]], thick: 0.1, paint: 'shell' }] })), { name: `foot ${side}`, parts: [{ box: [0.1, 0.08, 0.24], at: [0, -0.04, 0.05], paint: 'joint' }] }];
  return { paints, parts: [{ box: [0.5, 0.83, 0.3], at: [0, 1.33, 0], paint: 'shell' }, ...limbs.parts, ...leg('left'), ...leg('right')], body: { ...limbs.body, legs: { at: [0.1, 0.92, 0], long: [each, each], foot: [0.1, 0.08, 0] }, ...more } };
}
/** The same one with a back that bends: its arms start from a chest that the dial `back` tips. */
function bends() {
  const { parts, body, ...own } = robot();
  return { ...own, dials: { back: 0 }, parts: [...parts, { name: 'chest', at: [0, 0.92, 0], parts: [{ box: [0.4, 0.5, 0.28], at: [0, 0.4, 0], paint: 'shell' }], moves: [{ by: 'back', from: 0, to: 1, turn: [40, 0, 0] }] }], body: { ...body, arms: { ...body.arms, on: 'chest' } } };
}
const models = { ana: person(), robo: robot(), bends: bends(), folded: { ...robot({ folds: 'out' }), dials: { out: 0.4 } }, plain: { paints: { p: { colour: '#888888' }, eye: { colour: '#111111' } }, parts: [{ box: [1, 1, 1], at: [0, 0.5, 0], paint: 'p' }, { ball: 0.1, at: [0, 0.5, 0.5], grow: [1, 1, 1], moves: [{ by: 'lids', from: 1, to: 0, grow: [1, 0.05, 1] }], paint: 'eye' }] } };
const LIMB = /^(arm|leg) (left|right) (upper|lower)$|^(hand|foot) (left|right)$/;
const scene = (props, more = {}) => planScene3d({ seconds: 2, models, props, shots: [{ at: 0, on: props[0].name }], ...more });
/** The parts of a thing and of somebody, standing at one place, nothing asked of either. */
function both(model, { at = [0, 0, 0], turn = 0, set = {} } = {}) {
  const thing = scene([{ name: 'x', model, at, turn }]).props[0], prop = drawnOf('props', thing, models), tall = prop.model.size[1];
  const cast = drawnOf('cast', { name: 'x', model, height: tall }, models), still = (d) => nodesOf(d, stillOf(d, { at, turn, tilt: 0, dials: { ...d.model.dials, ...set } }), 0).nodes;
  return { names: prop.model.nodes.map((n) => n.name), thing: still(prop), somebody: still(cast) };
}
const near = (a, b, why) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6, `${why}: ${v} is not ${b[i]}`));

test('used as a thing, a figure stands as it does when nothing is asked of it: every part, wherever it is and whichever way it faces', () => {
  fc.assert(fc.property(fc.constantFrom('ana', 'robo', 'bends', 'folded'), fc.tuple(...Array(3).fill(fc.integer({ min: -500, max: 500 }).map((v) => v / 100))), fc.integer({ min: -360, max: 360 }), (model, at, turn) => {
    const { names, thing, somebody } = both(model, { at, turn });
    assert.equal(new Set(names.filter((n) => LIMB.test(n ?? ''))).size, 12, 'its arms, hands, legs and feet are there');
    thing.forEach((n, i) => { near(n.m, somebody[i].m, names[i] ?? `part ${i}`); assert.equal(n.show, somebody[i].show, names[i]); });
  }), RUNS);
});

test('its limbs are not in a heap: feet on the floor, hands at its sides, and it is drawn so', () => {
  const plan = scene([{ name: 'figure', model: 'robo', at: [2, 0, 1] }]), drawn = drawScene3d(buildScene3d(plan, models), 1).at, of = (part) => Object.entries(drawn).find(([k]) => k.split('/')[1]?.endsWith(` ${part}`))?.[1];
  const tall = plan.props[0].size[1];
  for (const side of ['left', 'right']) {
    assert.ok(Math.abs(of(`foot ${side}`)[10] - 0.08) < 1e-6, `the ${side} ankle is ${of(`foot ${side}`)[10]} high`);
    const hand = of(`hand ${side}`), out = (side === 'left' ? 1 : -1) * (hand[9] - 2);
    assert.ok(hand[10] > tall * 0.3 && hand[10] < tall * 0.6, `the ${side} hand hangs at ${hand[10]}, of ${tall}`);
    assert.ok(out > tall * 0.08, `the ${side} hand is at its own side, ${out} from the middle`);
  }
});

test('its arms start where the part they are on has gone, as somebody\'s do', () => {
  const { names, thing, somebody } = both('bends', { set: { back: 0.7 } }), arm = names.indexOf('arm left upper'), up = both('bends').thing[arm].m.slice(9), over = thing[arm].m.slice(9);
  thing.forEach((n, i) => near(n.m, somebody[i].m, names[i] ?? `part ${i}`));
  assert.ok(over[2] > up[2] + 0.1, `a back tipped ahead takes the shoulder from ${up[2]} to ${over[2]}`);
  assert.ok(over[1] < up[1], `and lower than ${up[1]}: ${over[1]}`);
});

test('stretched to a size of its own, a figure takes its limbs along', () => {
  const { size } = scene([{ name: 'x', model: 'ana', at: [0, 0, 0] }]).props[0], wide = size.map((v, i) => v * [2, 1, 1][i]);
  const at = (own) => { const d = drawnOf('props', scene([{ name: 'x', model: 'ana', at: [0, 0, 0], ...own }]).props[0], models); return nodesOf(d, stillOf(d, { at: [0, 0, 0], turn: 0, tilt: 0, dials: d.model.dials }), 0).nodes; };
  const plain = at({}), stretched = at({ size: wide });
  plain.forEach((n, i) => near(stretched[i].m.slice(9), [n.m[9] * 2, n.m[10], n.m[11]], `part ${i}`));
});

test('a thing with eyes has them open, with a body and without', () => {
  const shown = (model) => { const d = drawnOf('props', scene([{ name: 'x', model, at: [0, 0, 0] }]).props[0], models), { state } = nodesOf(d, stillOf(d, { at: [0, 0, 0], turn: 0, tilt: 0, dials: d.model.dials }), 0); return state.lids; };
  assert.equal(shown('ana'), 1);
  assert.equal(shown('plain'), 1);
  const d = drawnOf('props', scene([{ name: 'x', model: 'plain', at: [0, 0, 0] }]).props[0], models), eye = nodesOf(d, stillOf(d, { at: [0, 0, 0], turn: 0, tilt: 0, dials: {} }), 0).nodes[1];
  assert.ok(Math.abs(eye.m[4] - eye.m[0]) < 1e-9, 'the eye is as high as it is wide');
});
