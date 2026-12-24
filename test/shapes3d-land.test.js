// Where one shape comes down on another: worked out by faces, so that a thin rim holds as a thick one does.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { pointIn, placed } from '../src/model3d/matrix.js';
import { readModel } from '../src/model3d/model.js';
import { nodesAt } from '../src/model3d/nodes.js';
import { insetOf, ringOf } from '../src/shapes3d/inset.js';
import { landsBy } from '../src/shapes3d/land.js';
import { shapesIn } from '../src/shapes3d/shapes.js';
import { RUNS } from './scene3d-scenes.js';

const UP = [0, 1, 0], shapeOf = (part, at = [0, 0, 0], turn = [0, 0, 0]) => { const model = readModel({ paints: { p: { colour: '#888888' } }, parts: [{ ...part, paint: 'p' }] }); return shapesIn(model, nodesAt(model.nodes, placed(at, turn), {}), 'it')[0]; };
/** Evenly between the two. WHY not fc.double: it takes numbers as they are stored, so of those from -0.4 to 0.4 nearly all are next to 0, and a test of places tries only the middle. */
const num = (min, max) => fc.integer({ min: 0, max: 1e6 }).map((n) => min + (max - min) * n / 1e6);
/** The lid comes from below all of what it is put on, as rest.js has it. */
const near = (a, b, by, why) => assert.ok(Math.abs(a - b) <= by, `${why}: ${a} is not ${b}`);
const cup = (r, h, wall) => ({ turned: [[0, 0], [r, 0], [r, h], [r - wall, h], [r - wall, wall], [0, wall]] }), lid = (r) => ({ box: [r, 0.01, r] });

test('on the rim of a cup, however thin its wall is and wherever the lid is over it', () => {
  fc.assert(fc.property(num(0.002, 0.3), num(0.01, 0.4), num(0, 360), fc.tuple(...[0, 1].map(() => num(-0.04, 0.04))), (thin, h, turn, [x, z]) => {
    near(landsBy(shapeOf(lid(0.3), [x, -1, z], [0, turn, 0]), shapeOf(cup(0.1, h, Math.min(h / 2, 0.1 * thin))), UP), h + 1.005, 1e-6, `a wall of ${thin}`);
  }), RUNS);
});
test('a cover comes down over a small thing to the table, or on to it when that is higher', () => {
  const dome = { turned: [[0, 0.2], [0.1, 0.2], [0.1, 0], [0.099, 0], [0.099, 0.199], [0, 0.199]] };
  near(landsBy(shapeOf(dome, [0, -1, 0]), shapeOf({ box: [1, 0.04, 1] }), UP), 1.02, 1e-6, 'on the table');
  near(landsBy(shapeOf(dome, [0, -1, 0]), shapeOf({ box: [0.05, 0.4, 0.05] }), UP), 1 + 0.2 - 0.199, 1e-6, 'on a post');
  assert.equal(landsBy(shapeOf(dome, [0, -1, 0]), shapeOf({ box: [0.1, 0.1, 0.1] }, [0.5, 0, 0]), UP), 0, 'past what is not under it');
});
test('what is as wide as the hole goes down into it, and what is as wide as the rim lies on it', () => {
  const pot = shapeOf(cup(0.12, 0.15, 0.003)), round = (r, turn) => shapeOf({ turned: [[0, 0], [r, 0], [r, 0.01], [0, 0.01]] }, [0, -1, 0], [0, turn, 0]);
  // turned a little, the corners of one's faces are between the other's
  for (const turn of [0, 1, 2.8]) { near(landsBy(round(0.117, turn), pot, UP), 1.003, 1e-6, `tea, turned by ${turn}`); near(landsBy(round(0.12, turn), pot, UP), 1.15, 1e-6, 'a lid'); }
});
test('on an edge that crosses its own: a book over a rail that runs askew', () => {
  for (const turn of [0, 7, 20, 45, 70]) near(landsBy(shapeOf({ box: [0.3, 0.03, 0.3] }, [0.06, -1, 0.02]), shapeOf({ box: [1, 0.004, 0.004] }, [0, 0, 0], [0, turn, 0]), UP), 1 + 0.002 + 0.015, 1e-6, `askew by ${turn}`);
});

/** How far apart two boxes are along the axis that parts them most: below 0 when they share something. Written from the rule of parting axes alone. */
function parted(a, b) {
  const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], half = ({ m, solid }) => [0, 1, 2].map((k) => [0, 1, 2].map((r) => m[3 * k + r] * solid.size[k] / 2));
  const [p, q] = [half(a), half(b)], apart = [9, 10, 11].map((i) => a.m[i] - b.m[i]), axes = [...p, ...q, ...p.flatMap((u) => q.map((v) => cross(u, v)))].filter((v) => Math.hypot(...v) > 1e-9);
  return Math.max(...axes.map((v) => { const l = Math.hypot(...v), wide = (h) => h.reduce((n, u) => n + Math.abs(dot(u, v)), 0) / l; return Math.abs(dot(apart, v)) / l - wide(p) - wide(q); }));
}
test('two boxes, tipped and turned as may be, touch when one has come down on the other and share nothing, but for a corner that only grazes', () => {
  const size = fc.tuple(...[0, 1, 2].map(() => num(0.02, 1))), turn = fc.tuple(...[0, 1, 2].map(() => num(-180, 180)));
  fc.assert(fc.property(size, size, turn, turn, fc.tuple(...[0, 1].map(() => num(-0.4, 0.4))), (s, z, a, b, off) => {
    const [x, y] = off.map((v) => v * Math.min(...s, ...z)), under = shapeOf({ box: z }, [0, 0, 0], b), by = landsBy(shapeOf({ box: s }, [x, -4, y], a), under, UP), apart = (share) => parted(shapeOf({ box: s.map((v) => v * share) }, [x, by - 4, y], a), under);
    // what comes down is taken a hair smaller, a 500th: seldom is any of that seen, and never more than half
    assert.ok(apart(1) < 1e-3 * Math.max(...s, ...z), `it hangs over it: ${apart(1)}`); assert.ok(apart(0.99) > -0.03 * Math.min(...s, ...z), `it is in it: ${apart(0.99)}`);
  }), RUNS);
});
test('what is round touches where it is round, and not where a corner of its faces would be', () => {
  fc.assert(fc.property(num(0.02, 0.5), num(0.1, 0.5), num(-0.9, 0.9), num(0, Math.PI * 2), (r, big, share, way) => {
    const off = (r + big) * share, up = landsBy(shapeOf({ ball: r }, [off * Math.cos(way), -4, off * Math.sin(way)]), shapeOf({ ball: big }), UP) - 4;
    near(Math.hypot(off, up), r + big, 2e-4 * (r + big), 'from middle to middle');
  }), RUNS);
});
test('it is told along the way it is asked for, and from where a shape is', () => {
  const by = landsBy(shapeOf({ box: [0.2, 0.2, 0.02] }, [0.3, 0, -2]), shapeOf(cup(0.4, 1, 0.01), [0, 0, 0], [90, 0, 0]), [0, 0, 1]);
  near(by, 2 + 1 + 0.01, 1e-6, 'on to the rim of a cup that lies on its back'); assert.deepEqual(pointIn(placed([0, 0, 0], [90, 0, 0]), [0, 1, 0]).map((v) => Math.round(v)), [0, 0, 1]);
});

/** A cap with its open side down, `deep` inside, `r` its hole, `wall` thick. */
const cap = (r, deep, wall) => ({ turned: [[0, deep], [r, deep], [r, 0], [r + wall, 0], [r + wall, deep + wall], [0, deep + wall]] }), jar = (r, h) => ({ turned: [[0, 0], [r, 0], [r, h], [0, h]] });
test('what fits goes over: a cap as wide as its jar, or a hair wider, however either is turned, and a tube down a post', () => {
  fc.assert(fc.property(num(0.005, 0.5), num(0.3, 3), num(0.1, 0.9), num(0.003, 0.2), fc.constantFrom(0, 1e-5, 5e-4, 1e-3, 3e-3), num(0, 360), num(0, 360), (r, tall, share, wall, room, a, b) => {
    const h = r * tall, deep = h * share, put = landsBy(shapeOf(cap(r * (1 + room), deep, r * wall), [0, -5, 0], [0, a, 0]), shapeOf(jar(r, h), [0, 0, 0], [0, b, 0]), UP) - 5;
    near(put, h - deep, 1e-4 * r, `r ${r}, ${deep} deep on ${h}`);
  }), { ...RUNS, numRuns: RUNS.numRuns * 3 });
  // 3, 4 and 5: a line the search tries first is on the edge of both
  near(landsBy(shapeOf(cap(0.04, 0.04, 0.002)), shapeOf(jar(0.04, 0.08)), UP), 0.04, 1e-6, 'on the edge of both');
  near(landsBy(shapeOf(cap(0.29985, 0.03, 0.06)), shapeOf(jar(0.3, 0.15)), UP), 0.12, 1e-6, 'a hair too small, and a line down the one edge they share');
  for (const turn of [0, 1, 2.8, 13, 50]) {
    near(landsBy(shapeOf(cap(0.04 * 0.9982, 0.03, 0.003), [0, -1, 0], [0, turn, 0]), shapeOf(jar(0.04, 0.1)), UP), 1.07, 1e-6, `too small by less than two thousandths, turned by ${turn}`);
    near(landsBy(shapeOf(jar(0.05 * 1.0018, 0.02), [0, -1, 0], [0, turn, 0]), shapeOf(cup(0.055, 0.1, 0.005)), UP), 1.005, 1e-6, `too wide by as much, turned by ${turn}`);
  }
  const tube = { turned: [[0.04, 0], [0.045, 0], [0.045, 0.1], [0.04, 0.1], [0.04, 0]] };
  assert.equal(landsBy(shapeOf(tube, [0, -1, 0], [0, 13, 0]), shapeOf(jar(0.04, 0.3)), UP), 0, 'nothing of the post is in its way');
  near(landsBy(shapeOf(cap(0.0397, 0.03, 0.002), [0, -1, 0]), shapeOf(jar(0.04, 0.1)), UP), 1.1, 1e-6, 'one too small stands on it');
});
test('what is next to nothing thick stands where it is, and holds what comes down on it: a sheet, a word, a wire and a card, a ball and a rod', () => {
  const from = { sheet: { sheet: [0.2, 0.1], at: [0, 0.05, 0] }, word: { text: 'HI', size: 0.1, at: [0, 0.05, 0] }, wire: { box: [0.0002, 0.4, 0.0002], at: [0, 0.2, 0] }, card: { box: [0.2, 0.1, 0.0004], at: [0, 0.05, 0] },
    // the same wire: drawn a hundred times as thick and shrunk, and turned on a lathe
    shrunk: { box: [0.02, 0.4, 0.02], at: [0, 0.2, 0], grow: [0.01, 1, 0.01] }, rolled: { turned: [[0, 0], [0.0001, 0], [0.0001, 0.4], [0, 0.4]] } };
  const foot = { sheet: [0.1, 0], word: [0.06, 0], wire: [0.0001, 0.0001], card: [0.1, 0.0002], shrunk: [0.0001, 0.0001], rolled: [0.0001, 0.0001] }, tall = { sheet: 0.1, word: 0.1, wire: 0.4, card: 0.1, shrunk: 0.4, rolled: 0.4 }, wires = ['wire', 'shrunk', 'rolled'], within = (v, w) => Math.max(-w, Math.min(w, v));
  const rod = (r) => ({ bar: [[-1, r, 0], [1, r, 0]], thick: 2 * r }), ball = (r) => ({ ball: r, at: [0, r, 0] });
  fc.assert(fc.property(fc.constantFrom(...Object.keys(from)), num(0.03, 0.5), num(-0.4, 0.4), num(-0.4, 0.4), num(-180, 180), (kind, r, x, z, turn) => {
    // it touches the round thing at the point of its own edge that is nearest to the middle, and is as high there as the round thing is
    const a = turn * Math.PI / 180, [along, out] = [[Math.cos(a), -Math.sin(a)], [Math.sin(a), Math.cos(a)]], [u, v] = [along, out].map((w, i) => within(-(x * w[0] + z * w[1]) * r, foot[kind][i]));
    const off = [0, 1].map((i) => [x, z][i] * r + u * along[i] + v * out[i]), high = Math.sqrt(r * r - off[0] ** 2 - off[1] ** 2);
    // where a line cannot find a sheet the ball's faces say it, and they are short of its round by up to a hundredth
    const by = r * (wires.includes(kind) ? 2e-3 : 1e-2);
    near(landsBy(shapeOf(from[kind], [x * r, -2, z * r], [0, turn, 0]), shapeOf(ball(r)), UP), 2 + r + high, by, `${kind} on a ball`);
    near(landsBy(shapeOf(ball(r), [0, -2, 0]), shapeOf(from[kind], [x * r, 0, z * r], [0, turn, 0]), UP), 2 + tall[kind] - r + high, by, `a ball on ${kind}`);
    if (kind !== 'wire') return;
    const wide = Math.sqrt(r * r - (Math.max(0, Math.abs(z * r) - 1e-4 * (Math.abs(along[1]) + Math.abs(out[1])))) ** 2);
    near(landsBy(shapeOf(from.wire, [x * r, -2, z * r], [0, turn, 0]), shapeOf(rod(r)), UP), 2 + r + wide, by, 'a wire on a rod'); near(landsBy(shapeOf(rod(r), [0, -2, 0]), shapeOf(from.wire, [x * r, 0, z * r], [0, turn, 0]), UP), 2.4 - r + wide, by, 'a rod on a wire');
  }), { ...RUNS, numRuns: RUNS.numRuns * 2 });
  // in the middle there is no guessing: to the last digit
  for (const kind of Object.keys(from)) for (const turn of [0, 13, 90]) {
    near(landsBy(shapeOf(from[kind], [0, -2, 0], [0, turn, 0]), shapeOf(ball(0.1)), UP), 2.2, 2e-5, `${kind} on top of a ball`);
    near(landsBy(shapeOf(ball(0.1), [0, -2, 0]), shapeOf(from[kind], [0, 0, 0], [0, turn, 0]), UP), 2 + tall[kind], 2e-5, `a ball on ${kind}`);
  }
});
test('a lid of any wall goes over its box, down to foil', () => {
  for (const wall of [4e-3, 2e-3, 5e-4, 3e-4, 1e-4]) for (const turn of [0, 13, 90]) for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const side = shapeOf({ box: x ? [wall, 0.03, 0.1 + 2 * wall] : [0.1, 0.03, wall], at: [x * (0.1 + wall) / 2, 0.015, z * (0.1 + wall) / 2] }, [0, -1, 0], [0, turn, 0]);
    assert.equal(landsBy(side, shapeOf({ box: [0.1, 0.08, 0.1], at: [0, 0.04, 0] }, [0, 0, 0], [0, turn, 0]), UP), 0, `a wall ${wall} thick, turned by ${turn}`);
  }
});
test('the same from every side: a crate turned half round holds a bell as high as before, on whichever edge it comes to rest', () => {
  fc.assert(fc.property(num(0.05, 0.4), num(0.05, 0.3), num(0.05, 0.4), num(0.05, 0.3), num(0.4, 1.2), num(0.05, 0.4), num(-0.5, 0.5), num(-0.5, 0.5), num(0, 90), (w, h, d, r, narrow, tall, x, z, turn) => {
    const bell = { turned: [[r, 0], [r + 0.002, 0], [r * narrow + 0.002, tall], [0, tall + 0.01], [0, tall], [r * narrow, tall], [r, 0]] }, crate = shapeOf({ box: [w, h, d] });
    const [one, other] = [1, -1].map((s) => landsBy(shapeOf(bell, [x * w * s, -2, z * d * s], [0, turn + (s < 0 ? 180 : 0), 0]), crate, UP));
    near(one, other, 1e-4, 'from the other side');
  }), { ...RUNS, numRuns: RUNS.numRuns * 2 });
  // by hand: the crate's far corner is 0.27116 from the bell's middle, and the bell is that wide 0.14421 up
  for (const s of [1, -1]) near(landsBy(shapeOf({ turned: [[0.3, 0], [0.302, 0], [0.242, 0.3], [0, 0.31], [0, 0.3], [0.24, 0.3], [0.3, 0]] }, [0.1 * s, -1, 0.03 * s]), shapeOf({ box: [0.3, 0.2, 0.15] }), UP), 1.1 - 0.14421, 2e-5, `a bell to side ${s}`);
});
test('a hoop is open in the middle, a ring\'s and one an author worked out with sines', () => {
  const drawn = Array.from({ length: 41 }, (_, i) => [0.07 + 0.006 * Math.cos(Math.PI * i / 20), 0.006 * Math.sin(Math.PI * i / 20)]), post = shapeOf({ box: [0.03, 0.4, 0.03] });
  assert.notDeepEqual(drawn[0], drawn.at(-1), 'a rounding beside where it began');
  for (const hoop of [{ ring: 0.07, thick: 0.012 }, { turned: drawn }]) {
    assert.deepEqual(shapeOf(hoop).solid.outline.at(-1), shapeOf(hoop).solid.outline[0]); assert.ok(shapeOf(hoop).far(0, 0, 0, [0, 0, 0]) > 0.06, 'its middle is outside it');
    assert.equal(landsBy(shapeOf(hoop, [0, -1, 0]), post, UP), 0, 'down past the post'); assert.equal(landsBy(shapeOf({ ball: 0.02 }, [0, -1, 0]), shapeOf(hoop), UP), 0, 'nothing in its hole to be on');
    near(landsBy(shapeOf(hoop, [0, -1, 0]), shapeOf({ ball: 0.1 }), UP), 1 + Math.sqrt(0.106 ** 2 - 0.07 ** 2), 5e-4, 'round a ball');
  }
});
test('an outline a hair smaller: outer walls go in, holes get wider, a thin wall stays one, and a sharp edge is where it was', () => {
  const by = ([r]) => r * 0.01, close = (got, want) => got.forEach((p, i) => p.forEach((v, k) => near(v, want[i][k], 1e-9, `point ${i}`)));
  close(insetOf(ringOf([[0.2, 0], [0.3, 0], [0.3, 1], [0.2, 1], [0.2, 0]]), (p, k) => (k ? 0 : by(p))), [[0.202, 0], [0.297, 0], [0.297, 1], [0.202, 1]]);
  close(insetOf(ringOf([[0.2, 0], [0.201, 0], [0.201, 1], [0.2, 1], [0.2, 0]]), (p, k) => (k ? 0 : by(p))), [[0.2005, 0], [0.2005, 0], [0.2005, 1], [0.2005, 1]]);
  // written the other way round, and with a point twice
  close(insetOf(ringOf([[0.2, 1], [0.3, 1], [0.3, 0], [0.3, 0], [0.2, 0], [0.2, 1]]), (p, k) => (k ? 0.02 : by(p))), [[0.202, 0.98], [0.297, 0.98], [0.297, 0.02], [0.297, 0.02], [0.202, 0.02]]);
  // the lid's wall is thin and its top is not: the whole of a side goes as far as its thinnest place lets it
  close(insetOf(ringOf([[0, 0.5], [0.2, 0.5], [0.2, 0], [0.201, 0], [0.201, 0.6], [0, 0.6]]), (p, k) => (k ? 0 : by(p))), [[0, 0.5], [0.2005, 0.5], [0.2005, 0], [0.2005, 0], [0.2005, 0.6], [0, 0.6]]);
  // two cones, foot to foot: the edge they share has air above it and under it, so it goes in and neither up nor down
  close(insetOf(ringOf([[0, 0], [0.3, 0.5], [0, 1]]), (p, k) => (k ? 0.02 : by(p))), [[0, 0.02], [0.297, 0.5], [0, 0.98]]);
  assert.deepEqual(ringOf([[0.1, 0], [0.1, 1]]), [[0.1, 0], [0.1, 1], [0, 1], [0, 0]], 'closed along the axis'); assert.deepEqual(insetOf([[0.1, 0], [0.1, 0]], by), [[0.1, 0], [0.1, 0]], 'nothing at all');
});
