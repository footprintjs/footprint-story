// Where one shape comes down on another: worked out by faces, so that a thin rim holds as a thick one does.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { pointIn, placed } from '../src/model3d/matrix.js';
import { readModel } from '../src/model3d/model.js';
import { nodesAt } from '../src/model3d/nodes.js';
import { landsBy } from '../src/shapes3d/land.js';
import { shapesIn } from '../src/shapes3d/shapes.js';
import { RUNS } from './scene3d-scenes.js';

const UP = [0, 1, 0], shapeOf = (part, at = [0, 0, 0], turn = [0, 0, 0]) => { const model = readModel({ paints: { p: { colour: '#888888' } }, parts: [{ ...part, paint: 'p' }] }); return shapesIn(model, nodesAt(model.nodes, placed(at, turn), {}), 'it')[0]; };
/** The lid comes from below all of what it is put on, as rest.js has it. */
const near = (a, b, by, why) => assert.ok(Math.abs(a - b) <= by, `${why}: ${a} is not ${b}`);
const cup = (r, h, wall) => ({ turned: [[0, 0], [r, 0], [r, h], [r - wall, h], [r - wall, wall], [0, wall]] }), lid = (r) => ({ box: [r, 0.01, r] });

test('on the rim of a cup, however thin its wall is and wherever the lid is over it', () => {
  fc.assert(fc.property(fc.double({ min: 0.002, max: 0.3, noNaN: true }), fc.double({ min: 0.01, max: 0.4, noNaN: true }), fc.double({ min: 0, max: 360, noNaN: true }), fc.tuple(...[0, 1].map(() => fc.double({ min: -0.04, max: 0.04, noNaN: true }))), (thin, h, turn, [x, z]) => {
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
  const size = fc.tuple(...[0, 1, 2].map(() => fc.double({ min: 0.02, max: 1, noNaN: true }))), turn = fc.tuple(...[0, 1, 2].map(() => fc.double({ min: -180, max: 180, noNaN: true })));
  fc.assert(fc.property(size, size, turn, turn, fc.tuple(...[0, 1].map(() => fc.double({ min: -0.4, max: 0.4, noNaN: true }))), (s, z, a, b, off) => {
    const [x, y] = off.map((v) => v * Math.min(...s, ...z)), under = shapeOf({ box: z }, [0, 0, 0], b), by = landsBy(shapeOf({ box: s }, [x, -4, y], a), under, UP), apart = (share) => parted(shapeOf({ box: s.map((v) => v * share) }, [x, by - 4, y], a), under);
    assert.ok(apart(1) < 1e-4 * Math.max(...s, ...z), `it hangs over it: ${apart(1)}`); assert.ok(apart(0.99) > -0.03 * Math.min(...s, ...z), `it is in it: ${apart(0.99)}`);
  }), RUNS);
});
test('what is round touches where it is round, and not where a corner of its faces would be', () => {
  fc.assert(fc.property(fc.double({ min: 0.02, max: 0.5, noNaN: true }), fc.double({ min: 0.1, max: 0.5, noNaN: true }), fc.double({ min: -0.9, max: 0.9, noNaN: true }), fc.double({ min: 0, max: Math.PI * 2, noNaN: true }), (r, big, share, way) => {
    const off = (r + big) * share, up = landsBy(shapeOf({ ball: r }, [off * Math.cos(way), -4, off * Math.sin(way)]), shapeOf({ ball: big }), UP) - 4;
    near(Math.hypot(off, up), r + big, 2e-4 * (r + big), 'from middle to middle');
  }), RUNS);
});
test('it is told along the way it is asked for, and from where a shape is', () => {
  const by = landsBy(shapeOf({ box: [0.2, 0.2, 0.02] }, [0.3, 0, -2]), shapeOf(cup(0.4, 1, 0.01), [0, 0, 0], [90, 0, 0]), [0, 0, 1]);
  near(by, 2 + 1 + 0.01, 1e-6, 'on to the rim of a cup that lies on its back'); assert.deepEqual(pointIn(placed([0, 0, 0], [90, 0, 0]), [0, 1, 0]).map((v) => Math.round(v)), [0, 0, 1]);
});
