// What only step by step can tell: a cloth, a part that swings, and reading either at any moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { clothOf, eased, mayMeet, stepped } from '../src/soft/cloth.js';
import { deepestOn, roomFor } from '../src/soft/meets.js';
import { swung, turnedTo } from '../src/soft/swing.js';
import { replayed } from '../src/soft/replay.js';
import { distanceTo, ownBlock } from '../src/model3d/skin/field.js';
import { NOWHERE, placed, pointIn, wayIn } from '../src/model3d/matrix.js';

const RUNS = { seed: Number(process.env.FC_SEED ?? 20261222), numRuns: Number(process.env.FC_RUNS ?? 40) }, DT = 1 / 60;
const near = (a, b, by, why) => assert.ok(Math.abs(a - b) <= by, `${why ?? ''} ${a} is not ${b}`);
const usual = { weight: 9.8, wind: [0, 0, 0], airy: 1, bends: 1, calm: 0.5, keepsOut: () => [], floor: -Infinity, thick: 0.01, rub: 0.3 };
/** A cloth hung for a while: its points, and how it got there. */
function hung(cut, steps, more = {}, each = () => {}, tall = 1) {
  const cloth = clothOf(cut), top = cut.size[1] / 2, state = { x: Float64Array.from(cloth.flat.flatMap(([x, y, z]) => [x, top + (y - top) * tall, z])), v: new Float64Array(cloth.n * 3) }, pins = (dx = 0) => [...cloth.held].flatMap((p) => cloth.flat[p].map((v, r) => v + (r === 0 ? dx : 0)));
  for (let k = 0; k < steps; k++) { stepped(cloth, state, DT, { ...usual, held: pins(), heldBefore: pins(), ...(typeof more === 'function' ? more(k, pins) : more) }); each(state, k); }
  return { cloth, ...state };
}
/** The most a thread is longer than it was cut. */
const stretch = ({ cloth: { links, cuts }, x }) => Math.max(...Array.from(links.cut, (cut, l) => { const a = links.a[l] * 3, b = links.b[l] * 3, long = Math.hypot(...cuts[cut]); return cut < 2 ? Math.hypot(x[a] - x[b], x[a + 1] - x[b + 1], x[a + 2] - x[b + 2]) / long - 1 : 0; }));
const TOP = Array.from({ length: 7 }, (_, i) => i), cut = { size: [0.6, 1], across: 7, down: 11, held: TOP };

test('a cloth held along its top hangs straight, hardly longer than it was cut, and comes to rest', () => {
  const cloth = hung(cut, 240);
  assert.ok(stretch(cloth) < 0.02, `stretched by ${stretch(cloth)}`);
  assert.ok(Math.max(...cloth.v.map(Math.abs)) < 0.02, 'it is still');
  for (const p of TOP) cloth.cloth.flat[p].forEach((v, r) => near(cloth.x[p * 3 + r], v, 1e-12, 'held'));
  near(cloth.x[(cloth.cloth.n - 1) * 3 + 1], -0.5, 0.02, 'its foot');
});

test('a wind lifts it, and a stronger one more', () => {
  const foot = (speed) => { const { cloth, x } = hung(cut, 240, { wind: [0, 0, speed], airy: 2 }); return x[(cloth.n - 4) * 3 + 2]; };
  assert.ok(Math.abs(foot(0)) < 1e-6 && foot(2) > 0.05 && foot(5) > foot(2) * 1.5, `${foot(0)} ${foot(2)} ${foot(5)}`);
});

test('a cloth nobody holds falls on what is under it and stays out of it, then lies on the floor', () => {
  const far = distanceTo(ownBlock({ size: [2, 2, 2], round: 1 }), placed([0, -0.6, 0], [0, 0, 0], 0.4)).far, shape = { far, thick: 0, went: NOWHERE }, flat = { size: [1.4, 1.4], across: 15, down: 15, held: [] };
  const cloth = clothOf(flat), x = Float64Array.from(cloth.flat.flatMap(([a, b]) => [a, 0, -b])), state = { x, v: new Float64Array(x.length) };
  let deepest = 0;
  for (let k = 0; k < 180; k++) { stepped(cloth, state, DT, { ...usual, held: [], heldBefore: [], keepsOut: () => [shape], floor: -1 }); for (let p = 0; p < cloth.n; p++) deepest = Math.min(deepest, far(...x.slice(p * 3, p * 3 + 3))); }
  assert.ok(deepest > -1e-4, `${deepest} inside the ball`);
  assert.ok(x[(7 * 15 + 7) * 3 + 1] > -0.21, 'its middle lies on the ball');
  assert.ok(Math.min(...x.filter((_, i) => i % 3 === 1)) >= -1 + usual.thick - 1e-9, 'nothing is under the floor');
});

test('it goes with what it lies on, and slides off what is steep: how much it is held is a share of how hard it is pressed', () => {
  const run = (rub, tilt, speed) => {
    const flat = { size: [0.3, 0.3], across: 5, down: 5, held: [] }, cloth = clothOf(flat), m = (t) => placed([speed * t, 0, 0], [0, 0, tilt]);
    const x = Float64Array.from(cloth.flat.flatMap(([a, b]) => wayIn(m(0), [a, 0.51, -b]))), state = { x, v: new Float64Array(x.length) };
    for (let k = 0; k < 60; k++) { const keepsOut = (u, was) => { const far = distanceTo(ownBlock({ size: [40, 1, 40], round: 0 }), m((k + u) * DT)).far; return [{ far, thick: 0, went: placed([speed * (u - was) * DT, 0, 0]) }]; }; stepped(cloth, state, DT, { ...usual, airy: 0, held: [], heldBefore: [], keepsOut, rub }); }
    return x[12 * 3];
  };
  near(run(0.5, 0, 1), 1, 0.12, 'carried along'); assert.ok(run(0, 0, 1) < 0.1, 'nothing holds it: it stays where it was');
  assert.ok(run(0.9, 20, 0) > -0.35, 'held on a slope'); assert.ok(run(0.05, 20, 0) < run(0.9, 20, 0) - 0.5, 'and off it when it is slippery');
});

test('property: whatever pulls it about, a cloth stays finite and near its cut length', () => {
  fc.assert(fc.property(fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: -8, max: 8, noNaN: true }), fc.integer({ min: 1, max: 12 }), (limp, wind, jerk) => {
    const cloth = hung(cut, 90, (k, pins) => { const at = (n) => Math.sin(n / 60 * jerk) * 0.4; return { held: pins(at(k + 1)), heldBefore: pins(at(k)), wind: [wind, 0, wind / 2], bends: limp * 2 }; });
    assert.ok(cloth.x.every(Number.isFinite)); assert.ok(stretch(cloth) < 0.2, `stretched by ${stretch(cloth)}`);
  }), { ...RUNS, numRuns: Math.min(RUNS.numRuns, 20) });
});

test('a loose end keeps its length, comes late, swings past, and settles where it hangs', () => {
  const run = (way, steps) => { const state = { x: [0, -1, 0], v: [0, 0, 0] }, seen = []; for (let k = 0; k < steps; k++) { swung(state, DT, { from: [0, 0, 0], to: [Math.sin(0.8), -Math.cos(0.8), 0], long: 1, ...way }); near(Math.hypot(...state.x), 1, 1e-9, 'its length'); seen.push(Math.atan2(state.x[0], -state.x[1])); } return seen; };
  const lively = run({ swings: 2, calm: 0.1, sags: 0 }, 600), steady = run({ swings: 2, calm: 1, sags: 0 }, 600), heavy = run({ swings: 2, calm: 0.5, sags: 0.3 }, 600);
  assert.ok(lively[3] < 0.3, 'late'); assert.ok(Math.max(...lively) > 0.95, 'past it'); near(lively.at(-1), 0.8, 1e-3, 'there in the end');
  assert.ok(Math.max(...steady) < 0.81, 'a calm one does not swing past'); assert.ok(heavy.at(-1) < 0.75, 'its weight pulls it down');
});

test('a place is turned the shortest way, about its own zero, and not at all when it need not be', () => {
  fc.assert(fc.property(...[0, 1].map(() => fc.tuple(...[0, 1, 2].map(() => fc.double({ min: -1, max: 1, noNaN: true }))).filter((v) => Math.hypot(...v) > 0.1)), (a, b) => {
    const m = placed([1, 2, 3], [10, 20, 30], 2), out = turnedTo(m, a, b), unit = (v) => v.map((c) => c / Math.hypot(...v)), [ua, ub] = [unit(a), unit(b)], c = ua.reduce((n, v, i) => n + v * ub[i], 0);
    assert.deepEqual(out.slice(9), m.slice(9));
    [0, 3, 6].forEach((i) => near(Math.hypot(...out.slice(i, i + 3)), 2, 1e-9, 'its size'));
    if (c > -0.999) { const R = turnedTo(NOWHERE, a, b); wayIn(R, ua).forEach((v, i) => near(v, ub[i], 1.5e-6)); }   // it leaves alone what is nearer than sqrt(2e-12)
  }), RUNS);
  assert.equal(turnedTo(NOWHERE, [0, 1, 0], [0, 2, 0]), NOWHERE); assert.equal(turnedTo(NOWHERE, [0, 1, 0], [0, -1, 0]), NOWHERE);
});

test('a moment is the same however it is come to, and a long run keeps few states', () => {
  let steps = 0, kept = 0;
  const made = (more = {}) => replayed({ begin: () => ({ n: 0, sum: 1 }), step: (s, k) => { steps++; s.n = k; s.sum = (s.sum * 1.0001 + Math.sin(k)) % 97; }, copy: (s) => { kept++; return { ...s }; }, every: 10, most: 8, near: 4, ...more });
  const straight = made({ every: 1e9, most: 9, near: 1 }), truth = Array.from({ length: 1001 }, (_, k) => straight(k)[0].sum), read = made();
  steps = 0; assert.equal(read(1000)[0].sum, truth[1000]); assert.equal(steps, 1000);
  fc.assert(fc.property(fc.integer({ min: 0, max: 999 }), fc.boolean(), (k, between) => {
    const [a, b, u] = read(k + (between ? 0.25 : 0));
    assert.deepEqual([a.n, a.sum, b?.sum ?? null, u], [k, truth[k], between ? truth[k + 1] : null, between ? 0.25 : 0]);
  }), RUNS);
  read(1000); steps = 0; read(120); assert.ok(steps <= 160 + 1, `${steps} steps to go back: it starts again from what it kept`);
  assert.deepEqual(read(-3)[0].n, 0);
});

test('a long fine cloth is no longer than it was cut, held by one row or by two corners, and as long as its thing stretches it', () => {
  const long = { size: [0.6, 2], across: 13, down: 41 }, foot = ({ cloth, x }, p = cloth.n - 7) => Math.hypot(...[0, 1, 2].map((r) => x[p * 3 + r] - x[r + 18]));
  const usual = hung({ ...long, held: Array.from({ length: 13 }, (_, i) => i) }, 120, { airy: 0 }); near(foot(usual), 2, 0.01, 'its foot');
  const twice = hung({ ...long, held: Array.from({ length: 13 }, (_, i) => i) }, 120, { airy: 0, spread: [1, 0, 4] }, undefined, 1.8); near(foot(twice), 4, 0.05, 'twice as long');
  const { cloth: { ties, held }, x } = hung({ ...long, held: [0, 12] }, 120, { wind: [1, 0, 3] });
  for (let p = 0; p < 13 * 41; p++) { const q = ties.to[p]; assert.ok(held.includes(q)); assert.ok(Math.hypot(...[0, 1, 2].map((r) => x[p * 3 + r] - x[q * 3 + r])) <= Math.hypot(ties.way[p * 2], ties.way[p * 2 + 1]) * 1.02 + 1e-9, 'no farther from where it is held than it was cut'); }
  assert.deepEqual([...clothOf({ ...long, held: [] }).ties.to].filter((q) => q !== -1), [], 'and one nobody holds is tied to nothing');
});

test('what lies in something as it begins is put out of it and gets no speed from that, and what is pushed goes along', () => {
  const run = (speed, steps = 1) => {
    const cloth = clothOf({ size: [0.3, 0.3], across: 5, down: 5, held: [] }), x = Float64Array.from(cloth.flat.flatMap(([a, b]) => [a, 0.4, -b])), state = { x, v: new Float64Array(x.length) }, m = (t) => placed([0, speed * t, 0]);
    for (let k = 0; k < steps; k++) stepped(cloth, state, DT, { ...usual, airy: 0, weight: 0, held: [], heldBefore: [], keepsOut: (u, was) => { const { far } = distanceTo(ownBlock({ size: [4, 1, 4], round: 0 }), m((k + u) * DT)); return [{ far, thick: 0, went: placed([0, speed * (u - was) * DT, 0]) }]; } });
    return [state.x[37], state.v[37]];
  };
  const [y, v] = run(0); near(y, 0.51, 1e-9, 'out'); near(v, 0, 1e-9, 'and still'); near(run(1, 6)[1], 1, 1e-6, 'as fast as what pushes it');
});

test('a cloth whose threads take new lengths is as long as they are, stays off the floor, and is not thrown', () => {
  const cloth = clothOf({ size: [1, 1], across: 8, down: 8, held: Array.from({ length: 8 }, (_, i) => i) }), held = [...cloth.held].flatMap((p) => [cloth.flat[p][0] * 0.5, 0.6, 0]);
  // squashed to half its width and half its height, though its threads are whole down: it has to fold, and the floor is in the way
  const x = Float64Array.from(cloth.flat.flatMap(([a, b], i) => [a * 0.5, 0.35 + b * 0.5, 0.01 * Math.sin(i)])), was = x.slice(), spread = [0.25, 0, 1];
  eased(cloth, { x }, 1 / 60, { held, bends: 1, keepsOut: () => [], floor: 0, thick: 0.01, spread });
  assert.deepEqual([...x.slice(0, 24)], held, 'what is held stays'); let low = Infinity, far = 0, long = 0;
  for (let i = 0; i < x.length; i += 3) { low = Math.min(low, x[i + 1]); far = Math.max(far, Math.hypot(x[i] - was[i], x[i + 1] - was[i + 1], x[i + 2] - was[i + 2])); if (i >= 24) long = Math.max(long, Math.abs(Math.hypot(x[i] - x[i - 24], x[i + 1] - x[i - 23], x[i + 2] - x[i - 22]) * 7 - 1)); }
  assert.ok(low > 0.0099, `through the floor: ${low}`); assert.ok(far < 0.6, `it went ${far}`); assert.ok(long < 0.25, `threads ${long} off their length`);
});

test('a part with no length has no way to be turned to', () => {
  assert.equal(turnedTo(NOWHERE, [0, 0, 0], [0, 1, 0]), NOWHERE); assert.equal(turnedTo(NOWHERE, [0, 1, 0], [0, 0, 0]), NOWHERE);
});

test('the deepest place on a face is found, by things thicker and thinner than the face', () => {
  let seed = RUNS.seed, near = 0, missed = 0; const off = [], want = 0.02, any = (a, b) => { seed = (seed * 1103515245 + 12345) % 2 ** 31; return a + (b - a) * seed / 2 ** 31; }, turn = () => [any(-170, 170), any(-170, 170), any(-170, 170)], spot = () => [any(-0.25, 0.25), any(-0.25, 0.25), any(-0.25, 0.25)];
  for (let n = 0; n < 8000; n++) {
    const size = [any(0.01, 0.4), any(0.01, 0.4), any(0.01, 1)], { far } = distanceTo(ownBlock({ size, round: any(0, 0.5) * Math.min(...size) }), placed([0, 0, 0], turn())), m = placed(spot(), turn()), room = roomFor(4), c = room.corners;
    [[-0.05, -0.05], [0.05, -0.05], [0.05, 0.05], [-0.05, 0.05]].forEach(([a, b], k) => pointIn(m, [a, b, 0]).forEach((v, r) => { c[k * 3 + r] = v + any(-0.015, 0.015); }));
    const found = deepestOn(far, room, want); let least = Infinity;
    for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) { const u = i / 10, v = j / 10, s = [(1 - u) * v, u * v, u * (1 - v), (1 - u) * (1 - v)]; least = Math.min(least, far(...[0, 1, 2].map((r) => s.reduce((sum, k, q) => sum + k * c[q * 3 + r], 0)))); }
    if (least >= want) continue;
    near++; if (found >= want || (least < 0 && found > 0)) missed++; else if (least > 0) off.push(found - least);
  }
  off.sort((a, b) => a - b); assert.ok(near > 2000); assert.ok(missed < near * 0.01, `${missed} of ${near} missed`); assert.ok(off[Math.floor(off.length * 0.98)] < 0.003, `${off[Math.floor(off.length * 0.98)]} above the deepest`);
});

test('a face may meet what is between its points, and one that is wholly to a side of it may not', () => {
  const cloth = clothOf({ size: [1, 1], across: 5, down: 5, held: [] }), x = Float64Array.from(cloth.flat.flat()), thin = mayMeet(cloth, x, [0.1, 0.1, -0.01], [0.12, 0.12, 0.01]);
  assert.equal(thin.faces.length, 1); assert.deepEqual([...thin.near].sort((a, b) => a - b), Array.from({ length: 4 }, (_, k) => cloth.faces[thin.faces[0] + k]).sort((a, b) => a - b));
  assert.equal(mayMeet(cloth, x, [0.6, -1, -1], [2, 1, 1]), null); assert.equal(mayMeet(cloth, x, [-1, -1, 0.1], [1, 1, 1]), null); assert.equal(mayMeet(cloth, x, [-1, -1, -1], [1, 1, 1]).faces.length, 16);
});

test('a thin rail and a pole hold up a cloth that has no point on them', () => {
  const run = (shape, z) => {
    const cloth = clothOf({ size: [0.6, 0.9], across: 13, down: 19, held: [] }), x = Float64Array.from(cloth.flat.flatMap(([a, b]) => [a + 0.02, 0.03, -b + z])), state = { x, v: new Float64Array(x.length) };
    for (let k = 0; k < 180; k++) stepped(cloth, state, DT, { ...usual, held: [], heldBefore: [], keepsOut: () => [{ far: shape.far, thick: 0, went: NOWHERE }], floor: -1 });
    return Math.max(...x.filter((_, i) => i % 3 === 1));
  };
  const rail = distanceTo(ownBlock({ size: [2, 0.012, 0.012], round: 0.006 }), NOWHERE), pole = distanceTo(ownBlock({ size: [0.03, 1, 0.03], round: 0.015 }), placed([0, -0.5, 0]));
  for (const z of [0, 0.012, 0.025]) for (const [name, shape] of Object.entries({ rail, pole })) near(run(shape, z), 0.02, 0.02, `how high it is on the ${name}, laid ${z} aside,`);
});
