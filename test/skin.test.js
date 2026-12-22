// A skin by itself: shapes melted into one closed surface, what carries each point of it, and how it bends.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { distanceTo, fieldOf, melted, outAt, undone } from '../src/model3d/skin/field.js';
import { distanceToTurned } from '../src/model3d/skin/round.js';
import { netOf } from '../src/model3d/skin/net.js';
import { sharesOf } from '../src/model3d/skin/bind.js';
import { BONES, PAINTS, bentBy, goneOf, madeAt, skinOf } from '../src/model3d/skin/skin.js';
import { NOWHERE, inside, placed, pointIn } from '../src/model3d/matrix.js';

const RUNS = { seed: Number(process.env.FC_SEED ?? 20261222), numRuns: Number(process.env.FC_RUNS ?? 40) };
const near = (a, b, by, why) => assert.ok(Math.abs(a - b) <= by, `${why ?? ''} ${a} is not ${b}`);
const ball = (at, r = 1, more = {}) => ({ kind: 'block', node: 0, paint: 'a', size: [2, 2, 2], round: 1, m: placed(at, [0, 0, 0], r), ...more });
const paints = { a: { fur: null }, b: { fur: null }, furry: { fur: { long: 0.5 } } };
const trio = (points, i) => [points[i * 3], points[i * 3 + 1], points[i * 3 + 2]];
/** How many times each edge is used, each way: a closed surface uses each once there and once back. */
function openEdges(faces) {
  const ways = new Map();
  for (let f = 0; f < faces.length; f += 4) for (let i = 0; i < 4; i++) { const a = faces[f + i], b = faces[f + (i + 1) % 4]; if (a !== b) ways.set(`${a} ${b}`, (ways.get(`${a} ${b}`) ?? 0) + 1); }
  return [...ways].filter(([way, n]) => ways.get(way.split(' ').reverse().join(' ')) !== n).length;
}
const volume = ({ points, faces }) => { let v = 0; for (let f = 0; f < faces.length; f += 4) for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]]) { const [a, b, c] = [i, j, k].map((n) => trio(points, faces[f + n])); v += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); } return v / 6; };

test('a place is undone, and one flattened to nothing cannot be', () => {
  const m = placed([3, -2, 5], [20, 130, -40], [2, 0.5, 1.5]);
  inside(undone(m), m).forEach((v, i) => near(v, NOWHERE[i], 1e-9));
  assert.equal(undone(placed([0, 0, 0], [0, 0, 0], [1, 0, 1])), null);
  assert.equal(distanceTo({ size: [1, 1, 1], round: 0 }, placed([0, 0, 0], [0, 0, 0], [1, 0, 1])), null);
  assert.equal(distanceToTurned({ outline: [[1, 0], [1, 1]] }, placed([0, 0, 0], [0, 0, 0], [1, 0, 1])), null);
});

test('a distance is 0 on the shape, below it inside, and as far as it is outside', () => {
  const unit = distanceTo({ size: [2, 2, 2], round: 1 }, placed([1, 0, 0], [0, 0, 0], 2)), box = distanceTo({ size: [2, 4, 6], round: 0 }, NOWHERE);
  near(unit(3, 0, 0), 0, 1e-9); near(unit(6, 0, 0), 3, 1e-9); near(unit(1, 0, 0), -2, 1e-9);
  near(box(3, 0, 0), 2, 1e-9); near(box(0, 0, 0), -1, 1e-9); near(box(1, 2, 3), 0, 1e-9); near(box(2, 3, 3), Math.SQRT2, 1e-9);
  assert.deepEqual(outAt(unit, 9, 0, 0, 1e-3).map((v) => Math.round(v)), [1, 0, 0]);
});

test('an outline spun round has a distance too: a can, a hoop with nothing in its middle, one stood elsewhere', () => {
  const can = distanceToTurned({ outline: [[0, 0], [2, 0], [2, 3], [0, 3]] }, NOWHERE), hoop = distanceToTurned({ outline: [[3, 0], [4, 0], [4, 1], [3, 1], [3, 0]] }, NOWHERE), cup = distanceToTurned({ outline: [[2, 0], [2, 3]] }, placed([10, 0, 0], [0, 0, 0], 2));
  near(can(0, 1.5, 0), -1.5, 1e-9); near(can(5, 1, 0), 3, 1e-9); near(can(0, 5, 0), 2, 1e-9);
  near(hoop(0, 0.5, 0), 3, 1e-9); near(hoop(3.5, 0.5, 0), -0.5, 1e-9);
  near(cup(16, 3, 0), 2, 1e-9); assert.ok(cup(10, 3, 0) < 0, 'what is between an outline and the axis is inside');
});

test('two shapes run into each other only where they are within the melt', () => {
  assert.equal(melted(1, 5, 2), 1); assert.equal(melted(1, 5, 0), 1); near(melted(1, 1, 2), 0.5, 1e-12);
  fc.assert(fc.property(fc.double({ min: -5, max: 5, noNaN: true }), fc.double({ min: -5, max: 5, noNaN: true }), fc.double({ min: 0.01, max: 4, noNaN: true }), (a, b, melt) => {
    const d = melted(a, b, melt);
    assert.ok(d <= Math.min(a, b) + 1e-12 && d >= Math.min(a, b) - melt / 4 - 1e-12);
    near(d, melted(b, a, melt), 1e-12);
  }), RUNS);
});

test('property: a net round any few balls is closed, its faces look out, and it lies on the surface', () => {
  const some = fc.array(fc.record({ at: fc.tuple(...[0, 1, 2].map(() => fc.double({ min: -1.5, max: 1.5, noNaN: true }))), r: fc.double({ min: 0.4, max: 1.2, noNaN: true }) }), { minLength: 1, maxLength: 4 });
  fc.assert(fc.property(some, fc.double({ min: 0.05, max: 0.8, noNaN: true }), (balls, melt) => {
    const shapes = balls.map(({ at, r }) => ({ far: distanceTo({ size: [2, 2, 2], round: 1 }, placed(at, [0, 0, 0], r)), melt })), field = fieldOf(shapes), step = 0.13;
    const lo = [0, 1, 2].map((a) => Math.min(...balls.map((b) => b.at[a] - b.r))), hi = [0, 1, 2].map((a) => Math.max(...balls.map((b) => b.at[a] + b.r))), net = netOf(field, lo, hi, step);
    assert.equal(openEdges(net.faces), 0, 'an open edge');
    assert.ok(volume(net) >= Math.max(...balls.map((b) => 4 / 3 * Math.PI * b.r ** 3)) * 0.95, 'as much inside it as its largest ball');
    const off = Array.from({ length: net.points.length / 3 }, (_, i) => Math.abs(field(...trio(net.points, i)))).sort((a, b) => a - b);
    assert.ok(off[Math.floor(off.length * 0.98)] < step * 0.2, `off the surface by ${off.at(-1)}`);
  }), { ...RUNS, numRuns: Math.min(RUNS.numRuns, 25) });
});

test('each point is shared among a few bones, the nearest most, and the shares are whole', () => {
  const blocks = [ball([0, 0, 0]), ball([0, 1.5, 0], 1, { node: 1, paint: 'b' }), ball([0, 3, 0], 1, { node: 2 })], places = [NOWHERE, NOWHERE, NOWHERE];
  const skin = skinOf({ blocks, melt: 0.4, fine: 40, comb: [0, -1, 0] }, places, paints), count = skin.points.length / 3;
  assert.deepEqual([skin.bones, skin.paints, skin.fur], [[0, 1, 2], ['a', 'b'], null]);
  assert.equal(skin.carried.of.length, count * BONES); assert.equal(skin.painted.of.length, count * PAINTS);
  for (let p = 0; p < count; p++) {
    const share = skin.carried.share.slice(p * BONES, p * BONES + BONES), of = skin.carried.of.slice(p * BONES, p * BONES + BONES), y = skin.points[p * 3 + 1];
    near(share.reduce((a, b) => a + b), 1, 3e-4, 'shares'); assert.ok(share.every((s, k) => s >= 0 && (k === 0 || s <= share[k - 1])));
    if (y < -0.5) assert.ok(of[0] === 0 && share[0] > 0.98, 'the far end is one bone\'s');
    if (y > 1.4 && y < 1.6) assert.equal(of[0], 1);
  }
});

test('more bones than a point may have: the least are left out, and the rest still make one', () => {
  const at = [[0, 0, 0], [0.1, 0, 0], [0, 0.1, 0], [0, 0, 0.1], [0.1, 0.1, 0], [0, 0.1, 0.1]], shapes = at.map((p) => ({ far: distanceTo({ size: [2, 2, 2], round: 1 }, placed(p)) })), net = netOf(fieldOf(shapes.map((s) => ({ ...s, melt: 0.1 }))), [-1, -1, -1], [1.1, 1.1, 1.1], 0.2);
  const { of, share } = sharesOf(net.points, net.faces, shapes, at.map((_, i) => i), { wide: 1, most: 4 });
  assert.equal(of.length, net.points.length / 3 * 4);
  for (let p = 0; p < of.length; p += 4) { assert.equal(new Set(of.slice(p, p + 4)).size, 4); near(share.slice(p, p + 4).reduce((a, b) => a + b), 1, 3e-4); }
});

test('a skin bends as its bones go: not at all when none has, whole when all have, and an end with its own', () => {
  const blocks = [ball([0, 0, 0]), ball([0, 1.5, 0], 1, { node: 1 }), ball([0, 3, 0], 1, { node: 1 })], places = [NOWHERE, placed([0, 1, 0])].map((m) => [...m]), own = [blocks[0], ...blocks.slice(1).map((b) => ({ ...b, m: inside(undone(places[1]), b.m) }))];
  const skin = skinOf({ blocks: own, melt: 0.4, fine: 30, comb: [0, -1, 0] }, places, paints), made = madeAt(skin.bones, places), all = placed([4, 5, 6], [30, 60, 90], 2);
  bentBy(skin, goneOf(skin.bones, made, places)).forEach((v, i) => near(v, skin.points[i], 2e-3));
  const moved = bentBy(skin, goneOf(skin.bones, made, places.map((m) => inside(all, m)))), turned = bentBy(skin, goneOf(skin.bones, made, [places[0], inside(places[1], placed([0, 0, 0], [0, 0, 90]))]));
  for (let p = 0; p < skin.points.length / 3; p++) {
    const was = trio(skin.points, p);
    pointIn(all, was).forEach((v, r) => near(trio(moved, p)[r], v, 5e-3, 'all of it'));
    if (was[1] < -0.6) was.forEach((v, r) => near(trio(turned, p)[r], v, 0.03, 'what the other bone holds'));
    if (was[1] > 3.6) assert.ok(trio(turned, p)[0] < -2, 'what the turned bone holds goes round');
  }
});

test('fur is as long as its paint says, lies along the skin the way it is combed, and is short by what is not skin', () => {
  const eye = distanceTo({ size: [2, 2, 2], round: 1 }, placed([0, 0, 1.05], [0, 0, 0], 0.2)), made = (others) => skinOf({ blocks: [ball([0, 0, 0], 1, { paint: 'furry' })], melt: null, fine: 40, comb: [0, -1, 0] }, [NOWHERE], paints, others), { points, fur } = made([]), by = made([eye]);
  for (let p = 0; p < points.length / 3; p++) {
    const out = trio(points, p), lay = trio(fur.lay, p);
    near(fur.long[p], 0.5, 1e-6); near(Math.hypot(...lay), 1, 3e-3, 'a direction'); near(lay.reduce((n, v, i) => n + v * out[i], 0), 0, 0.03, 'along the skin');
    if (Math.abs(out[1]) < 0.9) assert.ok(lay[1] < 0, 'combed down');
    assert.ok(by.fur.long[p] <= Math.max(0, eye(...trio(by.points, p))) * 0.5 + 1e-3, 'it would grow over the eye');
  }
  assert.ok(Math.min(...by.fur.long) < 0.02 && Math.max(...by.fur.long) === 0.5);
});
