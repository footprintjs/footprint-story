// A skin by itself: shapes melted into one closed surface, what carries each point of it, and how it bends.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { distanceTo, fieldOf, melted, mostStretch, outAt, ownBlock, undone } from '../src/model3d/skin/field.js';
import { netOf } from '../src/model3d/skin/net.js';
import { sharesOf } from '../src/model3d/skin/bind.js';
import { BONES, MOST_POINTS, PAINTS, bentBy, boxOf, goneOf, isFirm, madeAt, skinOf, standing } from '../src/model3d/skin/skin.js';
import { NOWHERE, inside, placed, pointIn } from '../src/model3d/matrix.js';

const RUNS = { seed: Number(process.env.FC_SEED ?? 20261222), numRuns: Number(process.env.FC_RUNS ?? 40) };
const near = (a, b, by, why) => assert.ok(Math.abs(a - b) <= by, `${why ?? ''} ${a} is not ${b}`);
const ball = (at, r = 1, more = {}) => ({ kind: 'block', node: 0, paint: 'a', size: [2, 2, 2], round: 1, m: placed(at, [0, 0, 0], r), ...more });
const paints = { a: { fur: null }, b: { fur: null }, furry: { fur: { long: 0.5 } } };
/** A shape's distance where it stands, by its solid: null when it is flattened to nothing. */
const block = (size, round = 0) => ({ kind: 'block', size, round }), unit = block([2, 2, 2], 1), stood = (solid, m = NOWHERE) => standing(solid, m), far = (solid, m) => stood(solid, m).far;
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
  for (const solid of [block([1, 1, 1]), { kind: 'turned', outline: [[1, 0], [1, 1]] }]) assert.equal(stood(solid, placed([0, 0, 0], [0, 0, 0], [1, 0, 1])), null);
  assert.deepEqual(['letters', 'sheet', 'cloth'].map((kind) => isFirm({ kind })), [false, false, false]);
  for (const size of [1e-7, 1e-3, 1e5]) inside(undone(placed([size, 0, 0], [10, 20, 30], size)), placed([size, 0, 0], [10, 20, 30], size)).forEach((v, i) => near(v, NOWHERE[i], 1e-9, `however small it is: ${size}`));
  near(stood(unit, placed([0, 0, 0], [0, 0, 0], [1, 1e-5, 1])).far(0, 1, 0), 1, 1e-3, 'nor is one that is only very thin');
});

test('a distance is 0 on the shape, below it inside, and as far as it is outside', () => {
  const big = far(unit, placed([1, 0, 0], [0, 0, 0], 2)), box = far(block([2, 4, 6]), NOWHERE);
  near(big(3, 0, 0), 0, 1e-9); near(big(6, 0, 0), 3, 1e-9); near(big(1, 0, 0), -2, 1e-9);
  near(box(3, 0, 0), 2, 1e-9); near(box(0, 0, 0), -1, 1e-9); near(box(1, 2, 3), 0, 1e-9); near(box(2, 3, 3), Math.SQRT2, 1e-9);
  assert.deepEqual(outAt(big, 9, 0, 0).map((v) => Math.round(v)), [1, 0, 0]);
});

test('an outline spun round has a distance too: a can, a hoop with nothing in its middle, one stood elsewhere', () => {
  const spun = (outline, m) => far({ kind: 'turned', outline }, m), can = spun([[0, 0], [2, 0], [2, 3], [0, 3]]), hoop = spun([[3, 0], [4, 0], [4, 1], [3, 1], [3, 0]]), cup = spun([[2, 0], [2, 3]], placed([10, 0, 0], [0, 0, 0], 2));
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
    const shapes = balls.map(({ at, r }) => ({ ...stood(unit, placed(at, [0, 0, 0], r)), melt })), field = fieldOf(shapes), step = 0.13;
    const lo = [0, 1, 2].map((a) => Math.min(...balls.map((b) => b.at[a] - b.r))), hi = [0, 1, 2].map((a) => Math.max(...balls.map((b) => b.at[a] + b.r))), net = netOf(shapes, lo, hi, step, { reach: () => 0, most: 1e6 });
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
  const at = [[0, 0, 0], [0.1, 0, 0], [0, 0.1, 0], [0, 0, 0.1], [0.1, 0.1, 0], [0, 0.1, 0.1]], shapes = at.map((p, i) => ({ ...stood(unit, placed(p)), melt: 0.1, i })), net = netOf(shapes, [-1, -1, -1], [1.1, 1.1, 1.1], 0.2, { reach: () => 1, most: 1e6 });
  const { of, share } = sharesOf(net.points, net.faces, net.nears, (s) => s.i, { groups: at.length, wide: 1, most: 4 });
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
  const at = placed([0, 0, 1.05], [0, 0, 0], 0.2), eye = far(unit, at), made = (others) => skinOf({ blocks: [ball([0, 0, 0], 1, { paint: 'furry' })], melt: null, fine: 40, comb: [0, -1, 0] }, [NOWHERE], paints, others), { points, fur } = made([]), by = made([{ far: eye, box: boxOf(unit, at) }]);
  for (let p = 0; p < points.length / 3; p++) {
    const out = trio(points, p), lay = trio(fur.lay, p);
    near(fur.long[p], 0.5, 1e-6); near(Math.hypot(...lay), 1, 3e-3, 'a direction'); near(lay.reduce((n, v, i) => n + v * out[i], 0), 0, 0.03, 'along the skin');
    if (Math.abs(out[1]) < 0.9) assert.ok(lay[1] < 0, 'combed down');
    assert.ok(by.fur.long[p] <= Math.max(0, eye(...trio(by.points, p))) * 0.5 + 1e-3, 'it would grow over the eye');
  }
  assert.ok(Math.min(...by.fur.long) < 0.02 && Math.max(...by.fur.long) === 0.5);
});

/** Shapes for a net, as skinOf hands them over: what melts most first. */
const laid = (list) => list.map(([solid, m, melt = 0]) => ({ ...stood(solid, m), melt, box: boxOf(solid, m) })).sort((a, b) => b.melt - a.melt);
const roomOf = (shapes) => [0, 1].map((k) => [0, 1, 2].map((a) => Math[k ? 'max' : 'min'](...shapes.map((s) => s.box[k][a]))));
const num = (min, max) => fc.double({ min, max, noNaN: true }), three = (min, max) => fc.tuple(num(min, max), num(min, max), num(min, max));
const anyShape = fc.record({ solid: fc.constantFrom(unit, block([1, 2, 0.5]), block([1, 2, 0.5], 0.2), { kind: 'turned', outline: [[0, 0], [0.6, 0], [0.2, 0.5], [0.5, 1]] }), at: three(-1, 1), turn: three(-180, 180), grow: three(0.1, 0.8), melt: fc.constantFrom(0, 0.02, 0.2, 1) }).map(({ solid, at, turn, grow, melt }) => [solid, placed(at, turn, grow), melt]);
const skinned = (blocks, more = {}) => skinOf({ blocks, melt: null, fine: 60, comb: [0, -1, 0], ...more }, [NOWHERE], paints);

test('what is squeezed or stretched is as thick as it is drawn, and its nearest side is the one that is near', () => {
  const can = { kind: 'turned', outline: [[0, -1], [1, -1], [1, 1], [0, 1]] }, wide = far(can, placed([0, 0, 0], [0, 0, 0], [3, 1, 1])), plate = far(can, placed([0, 0, 0], [0, 0, 0], [1, 0.05, 1]));
  near(wide(3, 0, 0), 0, 1e-9); near(wide(3.05, 0, 0), 0.05, 1e-3); near(wide(0, 1.5, 0), 0.5, 1e-9); for (const [p, out] of [[[0.2, 0.9, 0], [0, 1, 0]], [[0, 0, 0.9], [0, 0, 1]], [[0, 1, 0], [0, 1, 0]], [[1, 0, 0], [1, 0, 0]], [[0, -1.2, 0], [0, -1, 0]]]) outAt(far(can), ...p).forEach((v, i) => near(v, out[i], 1e-9, `out of a can at ${p}`)); near(plate(0, 0.15, 0), 0.1, 1e-9); near(plate(0.7, 0.04, 0), -0.01, 1e-9, 'its top and not its rim');
  for (const solid of [block([2, 2, 2]), block([2, 2, 2], 0.1)]) { const flat = far(solid, placed([0, 0, 0], [0, 0, 0], [1, 0.05, 1])); near(flat(0.8, 0.04, 0.1), -0.01, 1e-9); assert.deepEqual(outAt(flat, 0.8, 0.04, 0.1), [0, 1, 0]); }
});

test('property: an outline of any length is measured as if every side of it were looked at', () => {
  const slow = (line, r, y) => {
    let least = Infinity, within = false;
    for (let i = 1; i < line.length; i++) { const [[ar, ay], [br, by]] = [line[i - 1], line[i]], [dr, dy] = [br - ar, by - ay], l = dr * dr + dy * dy, u = l ? Math.max(0, Math.min(1, ((r - ar) * dr + (y - ay) * dy) / l)) : 0; if (ar || br) least = Math.min(least, Math.hypot(r - ar - dr * u, y - ay - dy * u)); if ((ay > y) !== (by > y) && r < ar + (y - ay) / dy * dr) within = !within; }
    return within ? -least : least;
  };
  const drawn = fc.array(fc.tuple(fc.oneof(fc.constant(0), num(0, 2)), num(-1, 2)), { minLength: 2, maxLength: 60 }).filter((line) => line.some(([r]) => r > 0.01)), hoop = fc.tuple(fc.integer({ min: 9, max: 60 }), num(0, 7), num(0.2, 0.9)).map(([n, from, thick]) => Array.from({ length: n + 1 }, (_, i) => [1.5 + thick * Math.cos(from + (i % n) / n * 2 * Math.PI), 0.5 + thick * Math.sin(from + (i % n) / n * 2 * Math.PI)]));
  fc.assert(fc.property(fc.oneof(drawn, hoop), fc.array(three(-3, 3), { minLength: 30, maxLength: 30 }), (outline, points) => {
    const line = [...outline]; if (line[0].some((v, i) => v !== line.at(-1)[i])) line.push([0, line.at(-1)[1]], [0, line[0][1]], line[0]);
    const own = far({ kind: 'turned', outline }); for (const [x, y, z] of points) near(own(x, y, z), slow(line, Math.hypot(x, z), y), 1e-9);
  }), RUNS);
});

test('property: which way is out is the slope of the distance, however many shapes it is melted from', () => {
  fc.assert(fc.property(fc.array(anyShape, { minLength: 1, maxLength: 5 }), three(-1.5, 1.5), (list, p) => {
    const field = fieldOf(laid(list)), e = 1e-6, felt = [0, 1, 2].map((a) => { const [up, down] = [1, -1].map((s) => field(...p.map((v, i) => v + (i === a ? s * e : 0)))); return (up - down) / (2 * e); }), long = Math.hypot(...felt);
    // where two sides are as near as each other there is no one way out, and a stretched shape is steeper in one place than another
    fc.pre(Math.abs(long - 1) < 0.05); const out = outAt(field, ...p); near(Math.hypot(...out), 1, 1e-9); assert.ok(out.reduce((n, v, i) => n + v * felt[i], 0) / long > 0.9, `${out} and ${felt}`);
  }), { ...RUNS, numRuns: Math.min(RUNS.numRuns * 3, 200) });
});

test('property: the most a place stretches anything is the most, and what is left out of a net was not in it', () => {
  fc.assert(fc.property(three(-180, 180), three(0.05, 3), three(-1, 1).filter((v) => Math.hypot(...v) > 0.1), three(0.2, 2), (turn, grow, way, over) => {
    const m = inside(placed([0, 0, 0], [30, 50, 0], over), placed([1, 2, 3], turn, grow)), p = pointIn(m, way).map((v, i) => v - m[9 + i]), most = mostStretch(m);
    assert.ok(Math.hypot(...p) <= most * Math.hypot(...way) * (1 + 1e-9)); assert.ok(Math.hypot(...m.slice(0, 3)) <= most * (1 + 1e-9)); near(mostStretch(placed([0, 0, 0], turn, grow)), Math.max(...grow), 1e-6);
  }), RUNS);
  fc.assert(fc.property(fc.array(anyShape, { minLength: 1, maxLength: 7 }), (list) => {
    const shapes = laid(list), [lo, hi] = roomOf(shapes), step = Math.max(...hi.map((v, a) => v - lo[a])) / 18, blind = shapes.map((s) => ({ ...s, sure: (...p) => Math.max(-1e-9, Math.min(1e-9, s.sure(...p))), uneven: 1e12 }));
    const [a, b] = [shapes, blind].map((some) => netOf(some, lo, hi, step, { reach: () => 0 })), told = (net) => Array.from({ length: net.points.length / 3 }, (_, i) => trio(net.points, i).map((v) => v.toFixed(6)).join()).sort();
    assert.equal(a.faces.length, b.faces.length); assert.deepEqual(told(a), told(b)); assert.equal(openEdges(a.faces), 0, 'and it is closed');
  }), { ...RUNS, numRuns: Math.min(RUNS.numRuns, 25) });
});

test('a thin ear is whole, and shapes that swell past their own box as they melt are not cut open', () => {
  const flat = (thick, off) => [ball([0, 10 + off, 0], [10, thick, 10]), ball([0, 5, 0], 2)], ear = (s) => ball([14 * s, 34, 0], [8, 9, 0.8]);
  for (const blocks of [flat(0.3, 0), flat(0.5, 0.11), flat(1, 0.23), [ball([0, 30, 0], 10), ear(1), ear(-1), ball([0, 12, 0], [8, 11, 7])]]) assert.equal(openEdges(skinned(blocks, { fine: 110 }).faces), 0);
  const swollen = skinned([ball([0, 12, 0], 10), ball([0, 12.2, 0], 10)], { melt: 6 });
  assert.equal(openEdges(swollen.faces), 0); assert.ok(Math.max(...swollen.points.filter((_, i) => i % 3 === 0)) > 11.4, 'it is as big as the two of them melted');
});

test('many shapes that melt far are found in a few looks, and not a box and a size at a time', () => {
  const asked = (melt) => { let n = 0; const shapes = Array.from({ length: 12 }, (_, i) => { const m = placed([i * 0.05, i * 0.07, 0], [i * 7, i * 11, 0], [3, 1, 0.5]), s = distanceTo(own, m); return { ...s, melt, far: (...p) => { n++; return s.far(...p); } }; }); const net = netOf(shapes, [-4, -4, -4], [4, 4, 4], 8 / 60, { most: 6000 }); assert.equal(openEdges(net.faces), 0); assert.ok(net.nears.length > 3000 && net.nears.length <= 6000, `${net.nears.length} points`); return n / net.nears.length; }, own = ownBlock({ size: [2, 2, 2], round: 1 });
  const usual = asked(0.3); for (const melt of [3, 30, 300]) { const far = asked(melt); assert.ok(far < usual * 3, `${far} looks a point, ${usual} when they hardly melt`); }
});

test('a skin is the same at any size, and as fine as it may be: one with too many points is cut coarser', () => {
  const at = (size) => skinned([ball([0, size, 0], size), ball([0, 2.2 * size, 0], 0.6 * size)]), one = at(1);
  for (const size of [1e-5, 0.02, 3000]) { const other = at(size); assert.deepEqual(other.faces, one.faces); other.points.forEach((v, i) => near(v / size, one.points[i], 1e-5)); }
  const fine = skinned([ball([0, 0, 0])], { fine: 240 }).points.length / 3; assert.ok(fine > MOST_POINTS * 0.4 && fine <= MOST_POINTS, `${fine} points`);
});

test('a shape\'s own melt is its own wherever it is written, and shapes with no thickness make no skin', () => {
  const palm = ball([0, 3, 0], 3), finger = { ...ball([2.6, 7.5, 0], [0.7, 3, 0.7]), melt: 0 }, line = { kind: 'turned', outline: [[0, 0], [0, 1]], node: 0, paint: 'a', m: NOWHERE };
  near(volume(skinned([palm, finger], { melt: 3 })), volume(skinned([finger, palm], { melt: 3 })), 1e-6);
  assert.ok(volume(skinned([palm, { ...finger, melt: null }], { melt: 3 })) > volume(skinned([palm, finger], { melt: 3 })) * 1.01, 'and melting more is more');
  assert.equal(skinned([ball([0, 0, 0], 0)]), null); assert.equal(skinned([line]), null); assert.equal(skinned([line, line]), null); assert.equal(skinned([palm, line, line]).faces.length, skinned([palm]).faces.length); assert.equal(skinned([{ ...palm, m: placed([0, 0, 0], [0, 0, 0], [1, 0, 1]) }]), null);
});
