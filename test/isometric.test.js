// The isometric grid: numbers only. Its picture is checked against a parallel camera built here from first principles
// (an independent oracle), its faces against each other, and its drawing order against the one thing that matters: a
// thing that can cover another is drawn after it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { isometric, readThing, MOST_ISOMETRIC_THINGS } from '../isometric.js';

const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
const samePoint = (p, q) => near(p.x, q.x) && near(p.y, q.y);

/** A parallel camera 45° round and asin(h / w) up, looking at the floor's far corner: the oracle. */
function camera(w, h, [ox, oy]) {
  const el = Math.asin(h / w), scale = w / Math.SQRT2;
  const right = [Math.SQRT1_2, 0, -Math.SQRT1_2], up = [-Math.sin(el) * Math.SQRT1_2, Math.cos(el), -Math.sin(el) * Math.SQRT1_2];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return (col, row, height) => ({ x: ox + scale * dot([col, height, row], right), y: oy - scale * dot([col, height, row], up) });
}

const coord = fc.double({ min: -50, max: 50, noNaN: true });

test('a tile is twice as wide as tall, col runs down-right, row down-left, height up', () => {
  const grid = isometric({ tile: 120, origin: [960, 240] });
  assert.deepEqual(grid.tile, [120, 60]);
  assert.deepEqual(grid.at(0, 0), { x: 960, y: 240 });
  assert.deepEqual(grid.at(1, 0), { x: 1020, y: 270 });
  assert.deepEqual(grid.at(0, 1), { x: 900, y: 270 });
  assert.ok(near(grid.at(0, 0, 1).y, 240 - grid.rise));
  assert.ok(Object.isFrozen(grid));
  assert.deepEqual(isometric().origin, [0, 0]);
  assert.equal(isometric({ rise: 50 }).rise, 50);
  assert.deepEqual(isometric({ tile: [100, 40] }).tile, [100, 40]);
});

test('a tile as wide as √3 times its height is the true isometric: all three edges of a cube are as long as each other', () => {
  const grid = isometric({ tile: [120, 120 / Math.sqrt(3)] }), o = grid.at(0, 0), col = grid.at(1, 0), row = grid.at(0, 1);
  const along = (p) => Math.hypot(p.x - o.x, p.y - o.y);
  assert.ok(near(along(col), grid.rise) && near(along(row), grid.rise));
  const usual = isometric({ tile: 120 });
  assert.ok(usual.rise > Math.hypot(60, 30), 'from lower down, the edge that stands up looks the longest');
});

test('property: the grid is the picture a parallel camera takes from that corner, so a cube looks like a cube', () => {
  fc.assert(fc.property(fc.double({ min: 20, max: 400, noNaN: true }), fc.double({ min: 0.2, max: 0.9, noNaN: true }), coord, coord, coord, coord, coord, (w, flat, ox, oy, col, row, height) => {
    const h = w * flat, grid = isometric({ tile: [w, h], origin: [ox, oy] }), eye = camera(w, h, [ox, oy]);
    const got = grid.at(col, row, height), want = eye(col, row, height);
    assert.ok(Math.abs(got.x - want.x) < 1e-6 && Math.abs(got.y - want.y) < 1e-6, `${JSON.stringify(got)} is not ${JSON.stringify(want)}`);
  }), { numRuns: 300 });
});

test('property: tileAt is the way back from at, on the floor', () => {
  fc.assert(fc.property(coord, coord, (col, row) => {
    const grid = isometric({ tile: 96, origin: [300, -40] }), p = grid.at(col, row), back = grid.tileAt(p.x, p.y);
    assert.ok(Math.abs(back.col - col) < 1e-9 && Math.abs(back.row - row) < 1e-9);
  }), { numRuns: 200 });
});

test('a block: three faces that share their edges, an outline round them, a box that holds them', () => {
  const grid = isometric({ tile: 120, origin: [960, 240] }), b = grid.block({ at: [2, 1], size: [2, 2, 1.5] });
  const [far, east, front, west] = b.top;
  assert.ok(samePoint(far, grid.at(2, 1, 1.5)) && samePoint(east, grid.at(4, 1, 1.5)) && samePoint(front, grid.at(4, 3, 1.5)) && samePoint(west, grid.at(2, 3, 1.5)));
  assert.ok(samePoint(b.left[0], west) && samePoint(b.left[1], front), 'the left face hangs from the top\'s lower-left edge');
  assert.ok(samePoint(b.right[0], front) && samePoint(b.right[1], east), 'the right face hangs from the top\'s lower-right edge');
  assert.ok(samePoint(b.left[2], b.right[3]) && samePoint(b.left[2], grid.at(4, 3, 0)), 'the two sides meet on the near edge, down to the floor');
  assert.equal(b.outline.length, 6);
  assert.ok(samePoint(b.centre, grid.at(3, 2, 1.5)));
  for (const p of [...b.top, ...b.left, ...b.right]) assert.ok(p.x >= b.box.x - 1e-9 && p.x <= b.box.x + b.box.w + 1e-9 && p.y >= b.box.y - 1e-9 && p.y <= b.box.y + b.box.h + 1e-9);
  assert.ok(near(b.box.w, 240) && near(b.box.x, 900));
  const lifted = grid.block({ at: [2, 1, 1], size: [2, 2, 1.5] });
  assert.ok(near(lifted.box.y, b.box.y - grid.rise) && near(lifted.box.h, b.box.h));
  const flat = grid.block({ at: [0, 0], size: [1, 1, 0] });
  assert.ok(samePoint(flat.left[0], flat.left[3]), 'a block of no height is its top');
});

test('property: a cylinder\'s ellipses are where the camera sees its round top and foot', () => {
  fc.assert(fc.property(fc.double({ min: 0.5, max: 6, noNaN: true }), fc.double({ min: 0, max: 5, noNaN: true }), coord, coord, fc.double({ min: 0, max: 6.28, noNaN: true }), (wide, high, col, row, angle) => {
    const grid = isometric({ tile: 120, origin: [0, 0] }), c = grid.cylinder({ at: [col, row], size: [wide, wide, high] });
    const on = (e, height) => {
      const p = grid.at(col + wide / 2 + wide / 2 * Math.cos(angle), row + wide / 2 + wide / 2 * Math.sin(angle), height);
      return ((p.x - e.cx) / e.rx) ** 2 + ((p.y - e.cy) / e.ry) ** 2;
    };
    assert.ok(Math.abs(on(c.top, high) - 1) < 1e-6 && Math.abs(on(c.bottom, 0) - 1) < 1e-6);
    assert.ok(near(c.box.h, c.bottom.cy - c.top.cy + 2 * c.top.ry) && near(c.box.w, 2 * c.top.rx) && samePoint(c.centre, { x: c.top.cx, y: c.top.cy }));
  }), { numRuns: 200 });
});

test('a floor: every tile line once, its four corners, its box', () => {
  const grid = isometric({ tile: 120, origin: [960, 240] }), f = grid.floor({ cols: 3, rows: 2 });
  assert.equal(f.lines.length, 4 + 3);
  assert.deepEqual(f.lines[0], [960, 240, 840, 300]);          // col 0, along the rows
  assert.deepEqual(f.lines[4], [960, 240, 1140, 330]);         // row 0, along the cols
  assert.deepEqual(f.outline, [grid.at(0, 0), grid.at(3, 0), grid.at(3, 2), grid.at(0, 2)]);
  assert.deepEqual(f.box, { x: 840, y: 240, w: 300, h: 150 });
  assert.deepEqual(grid.floor({ cols: 1, rows: 1, at: [2, 2] }).outline[0], grid.at(2, 2));
});

test('a route runs along the floor and turns once', () => {
  const grid = isometric({ tile: 120, origin: [960, 240] });
  assert.deepEqual(grid.route([0, 3], [3, 1]), [grid.at(0, 3), grid.at(3, 3), grid.at(3, 1)]);
  assert.deepEqual(grid.route([0, 3], [3, 1], { first: 'row' }), [grid.at(0, 3), grid.at(0, 1), grid.at(3, 1)]);
  assert.deepEqual(grid.route([0, 3], [4, 3]), [grid.at(0, 3), grid.at(4, 3)]);
  assert.deepEqual(grid.route([2, 0], [2, 5]), [grid.at(2, 0), grid.at(2, 5)]);
  assert.deepEqual(grid.route([0, 3, 1], [3, 1]), [grid.at(0, 3, 1), grid.at(3, 3, 1), grid.at(3, 1, 1)]);
});

test('every refusal says what to give', () => {
  const grid = isometric();
  const refused = (run, message) => assert.throws(run, (e) => { assert.match(e.message, /^isometric: /); assert.match(e.message, message); return true; });
  refused(() => isometric({ tile: 0 }), /a tile is wider than it is tall, both above 0/);
  refused(() => isometric({ tile: [60, 60] }), /a tile is wider than it is tall/);
  refused(() => isometric({ tile: [60] }), /tile is a tile's width in pixels/);
  refused(() => isometric({ tile: 'big' }), /tile is a tile's width/);
  refused(() => isometric({ tile: NaN }), /a tile is wider than it is tall/);
  refused(() => isometric({ origin: [1] }), /origin is \[x, y\]/);
  refused(() => isometric({ origin: [1, Infinity] }), /origin is \[x, y\]/);
  refused(() => isometric({ rise: 0 }), /rise is a unit of height in pixels, above 0 — not 0/);
  refused(() => grid.at(1, 'a'), /at\(col, row, height\?\) takes numbers/);
  refused(() => grid.at(1, 2, 1e9), /takes numbers/);
  refused(() => grid.tileAt(1), /tileAt\(x, y\) takes a place on the frame/);
  refused(() => grid.block(), /a block is \{at: \[col, row, lift\?\], size: \[wide, deep, high\]\}/);
  refused(() => grid.block([1, 2]), /a block is \{at/);
  refused(() => grid.block({ size: [1, 1, 1] }), /a block's at is \[col, row\] on the floor/);
  refused(() => grid.block({ at: [1], size: [1, 1, 1] }), /a block's at is/);
  refused(() => grid.block({ at: [0, 0], size: [1, 1] }), /a block's size is \[wide, deep, high\], in tiles/);
  refused(() => grid.block({ at: [0, 0], size: [0, 1, 1] }), /wide and deep above 0 and high 0 or more/);
  refused(() => grid.block({ at: [0, 0], size: [1, 1, -1] }), /high 0 or more/);
  refused(() => grid.block(Object.create({ at: [0, 0], size: [1, 1, 1] })), /a block's at is/);   // own fields only
  refused(() => grid.cylinder({ at: [0, 0], size: [2, 1, 1] }), /a cylinder is round: give it the same width and depth/);
  refused(() => grid.cylinder({ at: [0, 0] }), /a cylinder's size/);
  refused(() => grid.floor(), /a floor is cols × rows tiles, whole numbers from 1 to 256/);
  refused(() => grid.floor({ cols: 1.5, rows: 2 }), /whole numbers/);
  refused(() => grid.floor({ cols: 257, rows: 2 }), /from 1 to 256/);
  refused(() => grid.floor({ cols: 2, rows: 2, at: [1] }), /a floor's at is \[col, row\]/);
  refused(() => grid.route([0], [1, 1]), /a route's start is \[col, row\]/);
  refused(() => grid.route([0, 0], 'there'), /a route's end is/);
  refused(() => grid.route([0, 0], [1, 1], { first: 'up' }), /along the cols first or the rows first/);
  assert.deepEqual(readThing({ at: [1, 2], size: [1, 1, 1] }), { at: [1, 2, 0], size: [1, 1, 1] });
  // a list with a hole in it is not numbers: a hole reads as nothing, or as whatever a prototype holds
  const hole = (list, i) => { const out = [...list]; delete out[i]; return out; };
  refused(() => isometric({ origin: hole([0, 0], 1) }), /origin is \[x, y\]/);
  refused(() => readThing({ at: hole([1, 1], 1), size: [1, 1, 1] }), /a thing's at is \[col, row\] on the floor/);
  refused(() => readThing({ at: [1, 1], size: hole([1, 1, 1], 1) }), /a thing's size is \[wide, deep, high\], in tiles/);
  refused(() => grid.route(hole([0, 0], 1), [1, 1]), /a route's start is/);
  refused(() => grid.block({ at: [999999, 0], size: [5, 1, 1] }), /a block reaches past 1000000: at \[999999,0,0\] with size \[5,1,1\] — bring it nearer/);
  const given = [1, 2];
  assert.notEqual(readThing({ at: given, size: [1, 1, 1] }).at, given, 'what is read is a new list');
  // a getter is somebody's code: it is never run, and the list is refused
  let ran = 0;
  const trap = Object.defineProperty([0, 0], 1, { get() { ran += 1; return 1; }, enumerable: true });
  refused(() => readThing({ at: trap, size: [1, 1, 1] }), /a thing's at is/);
  assert.equal(ran, 0);
  refused(() => readThing(null), /a thing is \{at/);
});

// ── the drawing order ───────────────────────────────────────────────────────────────────────────────────
// The oracle, worked out apart from the code: `a` covers `b` when some point of a is in front of some point of b on one
// line of sight. Towards the viewer a point keeps its place on the frame: col and row grow alike, and height by
// (tile height / rise) each. So a covers b when the box of differences a − b meets that line ahead of 0.
// Two flat things (no height) meet a line of sight at one point along it, never along a stretch: a strict test would
// say neither covers the other, yet the higher one is drawn over the lower wherever they share the frame. So for two
// flat things the one point along the line counts when it is ahead of 0 and inside both other directions with room on
// each side (found by this very property: three things, two of them flat, that covered each other in a ring the strict
// oracle could not see, so it asked the code for an order the picture does not have).
function covers(a, b, grid) {
  const sight = [1, 1, grid.tile[1] / grid.rise], los = [], his = [];
  for (let i = 0; i < 3; i += 1) { los.push((a.at[i] - (b.at[i] + b.size[i])) / sight[i]); his.push((a.at[i] + a.size[i] - b.at[i]) / sight[i]); }
  if (a.size[2] === 0 && b.size[2] === 0) {
    const t = los[2];   // = his[2]: the one place along the line where the two heights meet
    return t > 1e-12 && [0, 1].every((i) => los[i] < t - 1e-12 && t < his[i] - 1e-12);
  }
  const lo = Math.max(0, ...los), hi = Math.min(...his);
  return lo < hi - 1e-12;
}
const apart = (a, b) => [0, 1, 2].some((i) => a.at[i] + a.size[i] <= b.at[i] || b.at[i] + b.size[i] <= a.at[i]);
/** Does the true picture have a ring: things each covering the next, round to the first? */
function hasRing(things, grid) {
  const state = things.map(() => 0);
  const visit = (i) => {
    state[i] = 1;
    for (let j = 0; j < things.length; j += 1) if (j !== i && covers(things[j], things[i], grid)) { if (state[j] === 1 || (!state[j] && visit(j))) return true; }
    state[i] = 2;
    return false;
  };
  return things.some((_, i) => !state[i] && visit(i));
}
/** Which things are in one ring group: each can be reached from the other along "covers" (worked out by plain reachability, apart from the code's own walk). */
function ringGroups(things, grid) {
  const n = things.length, reach = things.map((a, i) => things.map((b, j) => i !== j && covers(b, a, grid)));   // reach[i][j]: i must be drawn before j
  for (let k = 0; k < n; k += 1) for (let i = 0; i < n; i += 1) for (let j = 0; j < n; j += 1) if (reach[i][k] && reach[k][j]) reach[i][j] = true;
  return (i, j) => reach[i][j] && reach[j][i];
}
/** The law for every picture, ringed or not: a thing is drawn before one it covers only when the two are in one ring group, where no order is right. */
function onlyRingsAreCut(things, out, grid) {
  const together = ringGroups(things, grid);
  out.forEach((later, j) => out.slice(0, j).forEach((earlier) => {
    if (covers(earlier, later, grid)) assert.ok(together(things.indexOf(earlier), things.indexOf(later)), `${JSON.stringify(earlier)} is drawn before ${JSON.stringify(later)}, which it covers, and they are not in one ring`);
  }));
}
const noneBeforeWhatItCovers = (out, grid) => out.forEach((later, j) => out.slice(0, j).forEach((earlier) => assert.ok(!covers(earlier, later, grid), `${JSON.stringify(earlier)} is drawn before ${JSON.stringify(later)}, which it covers`)));
const whole = (thing) => ({ ...thing, at: [thing.at[0], thing.at[1], thing.at[2] ?? 0] });

test('back to front: what covers another is drawn after it', () => {
  const grid = isometric();
  const things = [{ n: 'front', at: [1, 1], size: [1, 1, 1] }, { n: 'back', at: [0, 0], size: [1, 1, 1] }, { n: 'on', at: [0, 0, 1], size: [1, 1, 1] }, { n: 'far', at: [0, 9], size: [1, 1, 1] }];
  const order = grid.backToFront(things).map((t) => t.n);
  for (const [first, then] of [['back', 'front'], ['back', 'on']]) assert.ok(order.indexOf(first) < order.indexOf(then), `${first} before ${then} in ${order}`);
  noneBeforeWhatItCovers(grid.backToFront(things).map(whole), grid);
  assert.deepEqual(grid.backToFront([]), []);
  assert.deepEqual(grid.backToFront([{ box: { at: [1, 1], size: [1, 1, 1] } }, { box: { at: [0, 0], size: [1, 1, 1] } }], (t) => t.box).map((t) => t.box.at), [[0, 0], [1, 1]]);
  assert.deepEqual(grid.backToFront([{ id: 1, at: [5, 0], size: [1, 1, 1] }, { id: 2, at: [0, 5], size: [1, 1, 1] }]).map((t) => t.id), [1, 2], 'they do not meet on the frame: as given');
});

test('back to front: things that never meet on the frame get no rule, so they cannot make a ring the picture does not have', () => {
  // Found in review: ordered by "further along the cols, the rows, or below" for EVERY pair, these four made a ring of
  // rules, and the cut put the first one before a box it covers. The picture itself has a right order.
  const grid = isometric();
  const things = [{ at: [0, 5, 1], size: [3, 1, 3] }, { at: [2, 0, 0], size: [1, 1, 3] }, { at: [0, 0, 2], size: [2, 2, 3] }, { at: [1, 1, 0], size: [4, 5, 1] }];
  assert.equal(hasRing(things, grid), false);
  noneBeforeWhatItCovers(grid.backToFront(things), grid);
  // far apart on the frame: no rule, the order given is kept
  const strangers = [{ id: 'right', at: [9, 0, 0], size: [1, 1, 1] }, { id: 'left', at: [0, 9, 0], size: [1, 1, 1] }, { id: 'high', at: [0, 0, 9], size: [1, 1, 1] }];
  assert.deepEqual(grid.backToFront(strangers).map((t) => t.id), ['right', 'left', 'high']);
});

test('back to front: two rings, one in front of the other: each is cut inside itself, and the one behind is still drawn first', () => {
  // Found in the recheck: a ring was cut wherever the walk first met one, and here that was the ring in FRONT, so its
  // boxes were drawn under the ring behind. A ring group is now cut only when nothing outside it must be drawn before it.
  const grid = isometric();
  const ring = (dx, dy, dz) => [{ at: [0 + dx, 2 + dy, 0 + dz], size: [3, 1, 1] }, { at: [0 + dx, 0 + dy, 1 + dz], size: [1, 3, 1] }, { at: [1 + dx, 0 + dy, 0 + dz], size: [1, 2, 3] }];
  const front = ring(-2, 1, 2), behind = ring(0, 0, 0), things = [...front, ...behind];
  assert.ok(hasRing(front, grid) && hasRing(behind, grid) && covers(front[0], behind[1], grid) && behind.every((b) => front.every((f) => !covers(b, f, grid))));
  const out = grid.backToFront(things);
  onlyRingsAreCut(things, out, grid);
  assert.deepEqual(out.map((t) => things.indexOf(t)), [3, 4, 5, 0, 1, 2], 'the ring behind, then the ring in front');
  onlyRingsAreCut([...behind, ...front], grid.backToFront([...behind, ...front]), grid);
});

test('back to front: a ring that is in the picture is cut at its first given, and what is outside it is still drawn right', () => {
  const grid = isometric();
  // b covers a, c covers b, a covers c: three long boxes laid over each other in turn. No order is right for them.
  const a = { n: 'a', at: [0, 2, 0], size: [3, 1, 1] }, b = { n: 'b', at: [0, 0, 1], size: [1, 3, 1] }, c = { n: 'c', at: [1, 0, 0], size: [1, 2, 3] };
  assert.ok(covers(b, a, grid) && covers(c, b, grid) && covers(a, c, grid) && hasRing([a, b, c], grid));
  assert.deepEqual(grid.backToFront([a, b, c]).map((t) => t.n), ['a', 'b', 'c']);
  assert.deepEqual(grid.backToFront([c, b, a]).map((t) => t.n), ['c', 'a', 'b']);
  // a tall post in front of all three, given first: it waits for the ring, and is not what the ring is cut at
  const post = { n: 'post', at: [3, 3, 0], size: [1, 1, 6] };
  assert.ok(covers(post, a, grid) && [a, b, c].every((t) => !covers(t, post, grid)));
  const out = grid.backToFront([post, a, b, c]).map((t) => t.n);
  assert.equal(out[3], 'post', `the post is drawn last in ${out}`);
  assert.equal(out[0], 'a');
});

test('back to front: refusals', () => {
  const grid = isometric();
  assert.throws(() => grid.backToFront('things'), /backToFront takes a list of things/);
  assert.throws(() => grid.backToFront(Array.from({ length: MOST_ISOMETRIC_THINGS + 1 }, () => ({ at: [0, 0], size: [1, 1, 1] }))), /at most 256 things, not 257/);
  assert.throws(() => grid.backToFront([], 'box'), /takes a function that gives an item's \{at, size\}/);
  assert.throws(() => grid.backToFront([{ at: [0, 0], size: [1, 1, 1] }, {}]), /thing 2's at is/);
  // a list with a hole in it: the hole is a thing that is not there, and is refused as one
  const holed = [{ at: [0, 0], size: [1, 1, 1] }, { at: [1, 1], size: [1, 1, 1] }, { at: [2, 2], size: [1, 1, 1] }];
  delete holed[1];
  assert.throws(() => grid.backToFront(holed), /thing 2 is \{at: \[col, row, lift\?\], size: \[wide, deep, high\]\} — not undefined/);
});

const box = fc.record({ at: fc.tuple(fc.integer({ min: 0, max: 5 }), fc.integer({ min: 0, max: 5 }), fc.integer({ min: 0, max: 3 })), size: fc.tuple(fc.integer({ min: 1, max: 4 }), fc.integer({ min: 1, max: 4 }), fc.integer({ min: 0, max: 3 })) });   // high 0: a flat thing
/** Three long boxes each over the next, at a place: a ring the picture really has. */
const ringAt = fc.tuple(fc.integer({ min: -3, max: 4 }), fc.integer({ min: -3, max: 4 }), fc.integer({ min: 0, max: 4 })).map(([c, r, z]) => [{ at: [c, r + 2, z], size: [3, 1, 1] }, { at: [c, r, z + 1], size: [1, 3, 1] }, { at: [c + 1, r, z], size: [1, 2, 3] }]);
/** Boxes that do not pass through each other: each one kept only when it is apart from those kept before it. */
const keepApart = (list) => list.reduce((kept, t) => (kept.every((o) => apart(o, t)) ? [...kept, { at: [...t.at], size: [...t.size] }] : kept), []);
const scene = fc.array(box, { maxLength: 12 }).map(keepApart);
/** Pictures with rings in them: up to three rings (a ring kept whole or not at all) and some boxes, in a shuffled order. */
const ringed = fc.tuple(fc.array(ringAt, { minLength: 1, maxLength: 3 }), fc.array(box, { maxLength: 5 }), fc.array(fc.nat(), { minLength: 14, maxLength: 14 })).map(([rings, boxes, keys]) => {
  const whole = rings.reduce((kept, ring) => (ring.every((t) => kept.every((o) => apart(o, t))) ? [...kept, ...ring] : kept), []);
  return keepApart([...whole, ...boxes]).map((t, i) => [keys[i % keys.length] + i / 100, t]).sort((a, b) => a[0] - b[0]).map(([, t]) => t);
});
const view = fc.constantFrom(120, [120, 120 / Math.sqrt(3)], [100, 30], [100, 80]);

// Every picture `ringed` makes has a ring by construction: its first ring is kept whole (its three boxes are apart), and
// a ring stays a ring whatever else is in the picture. So each picture is asked to have one, not a count of them.
test('every ring the generator places is a ring in every view, its three boxes apart (all 1,280 places and views)', () => {
  for (let c = -3; c <= 4; c += 1) for (let r = -3; r <= 4; r += 1) for (let z = 0; z <= 4; z += 1) for (const tile of [120, [120, 120 / Math.sqrt(3)], [100, 30], [100, 80]]) {
    const ring = [{ at: [c, r + 2, z], size: [3, 1, 1] }, { at: [c, r, z + 1], size: [1, 3, 1] }, { at: [c + 1, r, z], size: [1, 2, 3] }];
    assert.ok(ring.every((t, i) => ring.every((o, j) => i === j || apart(o, t))), `apart at ${[c, r, z]}`);
    assert.ok(hasRing(ring, isometric({ tile })), `a ring at ${[c, r, z]}, tile ${tile}`);
  }
});

test('property: pictures with rings in them: a thing is drawn before one it covers only inside one ring, never across', () => {
  fc.assert(fc.property(ringed, view, (things, tile) => {
    const grid = isometric({ tile }), out = grid.backToFront(things);
    assert.equal(new Set(out).size, things.length);
    assert.ok(hasRing(things, grid), 'the picture has a ring');
    onlyRingsAreCut(things, out, grid);
  }), { numRuns: 1500 });
});

test('two flat things at different heights and a tall one can cover each other in a ring: the oracle sees it, and the code cuts it', () => {
  const grid = isometric({ tile: [100, 80] });
  const things = [{ at: [3, 1, 1], size: [1, 4, 0] }, { at: [1, 2, 2], size: [3, 2, 0] }, { at: [2, 4, 0], size: [1, 1, 3] }];
  // each covers the next, round to the first: the higher plate over the lower, the tall one over the higher, the lower over the tall one's foot
  assert.ok(covers(things[1], things[0], grid) && covers(things[2], things[1], grid) && covers(things[0], things[2], grid));
  assert.ok(hasRing(things, grid));
  const out = grid.backToFront(things);
  assert.equal(new Set(out).size, 3);
  onlyRingsAreCut(things, out, grid);
});

test('property: boxes of any length, from any height: every thing once, and when the picture has a right order, no thing before one it covers', () => {
  fc.assert(fc.property(scene, view, (things, tile) => {
    const grid = isometric({ tile }), out = grid.backToFront(things);
    assert.equal(out.length, things.length);
    assert.equal(new Set(out).size, things.length);
    if (hasRing(things, grid)) return;
    noneBeforeWhatItCovers(out, grid);
  }), { numRuns: 2000 });
});

// Pinned (seed and size): how many random pictures have a right order to check is a fact about the generator, counted
// on one fixed sample — the same count every run. Counted on a random sample it could fall short with nothing wrong.
// The property above stays unseeded.
test('most random pictures have a right order to check, not a ring (a pinned sample of 2,000)', () => {
  const pictures = fc.sample(fc.tuple(scene, view), { numRuns: 2000, seed: 20261202 }), ringed = pictures.filter(([things, tile]) => hasRing(things, isometric({ tile }))).length;
  assert.ok(2000 - ringed > 1500, `only ${2000 - ringed} of 2000 pictures had a right order to check (${ringed} had a ring)`);
});

test('property: unit cubes on whole tiles come out so no cube is drawn before one it can cover', () => {
  const cube = fc.tuple(fc.integer({ min: 0, max: 5 }), fc.integer({ min: 0, max: 5 }), fc.integer({ min: 0, max: 3 }));
  fc.assert(fc.property(fc.uniqueArray(cube, { maxLength: 40, selector: (c) => c.join(',') }), (cubes) => {
    const grid = isometric(), things = cubes.map((at) => ({ at, size: [1, 1, 1] })), out = grid.backToFront(things);
    assert.equal(out.length, things.length);
    noneBeforeWhatItCovers(out, grid);
  }), { numRuns: 200 });
});

// ── the README's picture and example ────────────────────────────────────────────────────────────────────
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const n = (v) => String(Math.round(v * 10) / 10);
const points = (list) => list.map((p) => `${n(p.x)},${n(p.y)}`).join(' ');

/** The picture in src/isometric/README.md, drawn from the grid's numbers: a floor, three things, a line along the floor. */
function examplePicture() {
  const grid = isometric({ tile: 96, origin: [330, 70] });
  const things = [
    { kind: 'block', name: 'server', at: [3, 1], size: [2, 2, 1.4], faces: ['#dbe8f8', '#b9d0ee', '#a3c0e6'] },
    { kind: 'block', name: 'you', at: [0, 3], size: [2, 2, 0.3], faces: ['#f3ecdf', '#ddd2bf', '#cfc2ab'] },
    { kind: 'cylinder', name: 'data', at: [6, 0], size: [1.6, 1.6, 1.2], faces: ['#e6dcf5', '#c9b8e8', '#c9b8e8'] },
  ];
  const floor = grid.floor({ cols: 8, rows: 5 }), wire = grid.route([2, 4], [4, 3], { first: 'col' });
  const drawn = grid.backToFront(things).map((t) => {
    if (t.kind === 'cylinder') {
      const c = grid.cylinder(t), { top, bottom } = c;
      return `<path d="M${n(top.cx - top.rx)},${n(top.cy)} L${n(bottom.cx - bottom.rx)},${n(bottom.cy)} A${n(bottom.rx)},${n(bottom.ry)} 0 0 0 ${n(bottom.cx + bottom.rx)},${n(bottom.cy)} L${n(top.cx + top.rx)},${n(top.cy)} Z" fill="${t.faces[1]}"/>`
        + `<ellipse cx="${n(top.cx)}" cy="${n(top.cy)}" rx="${n(top.rx)}" ry="${n(top.ry)}" fill="${t.faces[0]}"/><text x="${n(c.centre.x)}" y="${n(c.centre.y + 5)}">${t.name}</text>`;
    }
    const b = grid.block(t);
    return `<polygon points="${points(b.left)}" fill="${t.faces[1]}"/><polygon points="${points(b.right)}" fill="${t.faces[2]}"/><polygon points="${points(b.top)}" fill="${t.faces[0]}"/><text x="${n(b.centre.x)}" y="${n(b.centre.y + 5)}">${t.name}</text>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 400" width="760" height="400" font-family="ui-monospace, monospace" font-size="15" text-anchor="middle" stroke="#1f2430" stroke-width="1.5" stroke-linejoin="round">\n`
    + `<rect width="760" height="400" fill="#faf6ee" stroke="none"/>\n`
    + `<g stroke="#d9cfbd" stroke-width="1">${floor.lines.map(([x1, y1, x2, y2]) => `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}"/>`).join('')}</g>\n`
    + `<polyline points="${points(wire)}" fill="none" stroke-width="3"/>\n`
    + `<g>${drawn.join('</g>\n<g>')}</g>\n`
    + `<text x="${n(grid.at(8.4, 0).x)}" y="${n(grid.at(8.4, 0).y)}">col →</text><text x="${n(grid.at(0, 5.5).x)}" y="${n(grid.at(0, 5.5).y)}">← row</text>\n</svg>\n`;
  return svg.replaceAll('<text ', '<text stroke="none" fill="#1f2430" ');
}

test('the picture in the isometric README is what the grid draws today', () => {
  const file = fileURLToPath(new URL('../src/isometric/example.svg', import.meta.url)), picture = examplePicture();
  if (process.env.WRITE_EXAMPLE) writeFileSync(file, picture);
  assert.equal(readFileSync(file, 'utf8'), picture, 'run WRITE_EXAMPLE=1 node --test test/isometric.test.js to draw it again');
});

test('the README example runs as written', () => {
  const grid = isometric({ tile: 120, origin: [960, 240] });
  assert.deepEqual(grid.at(2, 1), { x: 1020, y: 330 });
  const server = { at: [2, 1], size: [2, 2, 1.5] }, faces = grid.block(server);
  assert.deepEqual(faces.box, { x: 900, y: 219.77296157475698, w: 240, h: 230.22703842524302 });
  assert.deepEqual(grid.backToFront([{ name: 'front', at: [4, 3], size: [1, 1, 1] }, { name: 'server', ...server }]).map((t) => t.name), ['server', 'front']);
});
