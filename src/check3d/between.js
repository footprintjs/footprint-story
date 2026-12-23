/**
 * Two separate things that are in each other: which of them sinks into the other and has to be lifted, or which goes into the other from a side, and how far it is to be clear.
 *
 * WHY by the way out: a crate a hair into a wall and a crate an inch into the floor are in what they are in alike; what tells them apart is that one is out
 * with a push and the other with a lift. The shortest way out says which it is, and how far it is says how bad.
 */
import { boxRound, middleSize, thickOf } from './shapes.js';
import { wayIn } from '../model3d/matrix.js';
import { pastBy, wayOut } from './out.js';

/** `sinks`: how far in is a fault, against how big the thing is, and `half` its height or its width that way when it is a thin one. `sliver`: what two shapes share is no fault when it is less than
 *  this of the way out, nor half of the thinner one: a cup's tea in its wall. Of two on the same ground, `over`: a lift this much of the way from that ground to the top of the other is no lift out of
 *  it but over it, unless the other is `low`, against how high the thing is, or a `plate`, no thicker than that against how wide it is. `small`: how many times bigger the other has to be for the small one to be what is in it, whichever is higher. Ours. */
export const BETWEEN = Object.freeze({ sinks: 0.03, half: 0.5, sliver: 0.25, low: 0.25, plate: 0.25, over: 0.5, small: 3 });
/** How near two heights are to be one, as a share of the lower thing's; when two ways are one; and how much of a shape's skin is left out, of what is allowed and of how thick it is (out.js). */
const LEVEL = 0.05, SAME_WAY = 0.999, SHAVE = 0.1, THIN = 8;
const UP = [0, 1, 0], DOWN = [0, -1, 0], highOf = ([lo, hi]) => hi[1] - lo[1], back = (way) => way.map((v) => -v + 0);
const wideOf = ([lo, hi], way) => way.reduce((n, v, r) => n + Math.abs(v) * (hi[r] - lo[r]), 0);
/** How far a thing may be in another that way and no one would see it. */
const allowed = (box, way) => Math.min(BETWEEN.sinks * middleSize(box), BETWEEN.half * wideOf(box, way));

/** The level ways worth trying: along the scene's own, along the sides of the two shapes, and out of the surfaces nearest to where they meet. */
function sideways({ a, b, at }) {
  const ways = [], add = ([x, , z]) => { const l = Math.hypot(x, z); if (l < 1e-6) return; const way = [x / l, 0, z / l]; for (const w of [way, back(way)]) if (!ways.some((o) => o[0] * w[0] + o[2] * w[2] > SAME_WAY)) ways.push(w); };
  for (const s of [a, b]) { const out = [0, 0, 0]; s.far(...at, out); if (Math.abs(out[1]) < 0.9) add(out); }
  for (const s of [a, b]) for (const axis of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) { const w = wayIn(s.m, axis), l = Math.hypot(...w); if (Math.abs(w[1]) < 0.5 * l) add(w); }
  add([1, 0, 0]); add([0, 0, 1]);
  return ways;
}

/** Whether what two shapes share is next to nothing: a small part of the shortest way out, and no more than half of the thinner one. */
function isSliver({ a, b, deep, at }, shave) {
  if (deep >= BETWEEN.half * Math.min(thickOf(a), thickOf(b))) return false;
  return [UP, DOWN, ...sideways({ a, b, at })].every((way) => deep < BETWEEN.sliver * pastBy(a, b, way, shave, at));
}

/** Whether the first of two things is the one that is in the other: a much smaller one is; else the one with less to go to be out on top. */
function isInOther([size, other], lift) { if (Math.max(size, other) > BETWEEN.small * Math.min(size, other)) return size < other; const own = lift(0, Infinity); return own <= lift(1, own); }

/** What two things' shapes that meet, [{a, b, deep, at}], say of the two: {sinks: a fact or null, into: the places where one goes into the other, the worst first}. `things` are every
 *  thing's shapes by name. It is asked of each shape of the other by itself: a room has a floor to sink into and a wall to go into. */
export function between(list, things) {
  const names = [list[0].a.thing, list[0].b.thing].sort(), boxes = names.map((n) => boxRound(things.get(n))), limit = BETWEEN.sinks * Math.min(...boxes.map(middleSize)), shaves = new Map();
  const shaveOf = (a, b) => { const key = `${a.id} ${b.id}`; if (!shaves.has(key)) shaves.set(key, Math.min(limit * SHAVE, Math.min(thickOf(a), thickOf(b)) / THIN)); return shaves.get(key); };
  const seenBy = (name) => { const by = new Map(); for (const x of list) { const [a, b] = x.a.thing === name ? [x.a, x.b] : [x.b, x.a]; if (!by.has(b)) by.set(b, []); by.get(b).push({ ...x, a, b }); } return [...by]; };
  const restOf = (name, met) => things.get(name).filter((s) => !met.some((x) => x.a === s));
  const first = isInOther(boxes.map(middleSize), (i, most) => seenBy(names[i]).reduce((far, [b, met]) => (far >= most ? far : Math.max(far, wayOut(met, [], b, UP, shaveOf, most))), 0)) ? 0 : 1, [name, on] = [names[first], names[1 - first]], [box, other] = [boxes[first], boxes[1 - first]];
  const high = highOf(box), near = LEVEL * Math.min(high, highOf(other)), isLevel = Math.abs(box[0][1] - other[0][1]) <= near, isPlate = (round) => highOf(round) <= BETWEEN.plate * middleSize(round);
  // of two that stand on one ground none is lifted over the other: they are beside each other, unless that is low or flat, or it is an apple in the bottom of its bowl; the ground of a room is a floor, though the room is as high as its walls
  const stands = (b, far) => !isLevel || far < BETWEEN.over * (b.box[1][1] - box[0][1]) || highOf(other) <= BETWEEN.low * high || isPlate(other) || (isPlate(b.box) && b.box[0][1] <= other[0][1] + near);
  // what goes in is said to be the smaller of the two
  const isSmaller = middleSize(box) <= middleSize(other), into = [];
  let sinks = null;
  for (const [b, met] of seenBy(name)) {
    // from under what is over it, a lamp in its ceiling, it goes down again; but never through the ground: a crate too high for its table stays, and the table is lifted
    const rest = restOf(name, met), isOver = b.box[0][1] > (box[0][1] + box[1][1]) / 2, down = isOver ? wayOut(met, rest, b, DOWN, shaveOf) : Infinity, room = box[0][1] + allowed(box, DOWN), isRaised = isOver && down > room && box[0][1] >= -near && b.box[0][1] > near, isUnder = isRaised || down <= room, straight = isUnder ? DOWN : UP;
    if (met.every((x) => pastBy(x.a, b, straight, shaveOf(x.a, b), x.at) <= allowed(box, straight))) continue;
    const firm = met.filter((x) => !isSliver(x, shaveOf(x.a, b)));
    if (!firm.length) continue;
    const worst = firm.reduce((x, y) => (y.deep > x.deep ? y : x)), far = wayOut(firm, rest, b, straight, shaveOf);
    let out = { by: Infinity, way: null };
    for (const way of sideways(worst)) { const by = wayOut(firm, rest, b, way, shaveOf, out.by); if (by > 0 && by < out.by) out = { by, way }; }
    if (far <= out.by && !isUnder && stands(b, far)) { if (far > Math.max(allowed(box, UP), sinks?.by ?? 0)) sinks = { thing: name, on, by: far, high, foot: box[0][1], beside: isLevel && worst.a.box[0][1] > box[0][1] + near, at: worst.at, shapes: [worst.a, b] }; continue; }
    if (far <= out.by && isUnder) out = { by: far, way: DOWN };
    if (out.way && out.by > allowed(isSmaller ? box : other, out.way)) into.push(...firm.map((x) => ({ ...x, by: out.by, way: isSmaller ? out.way : back(out.way), first: isSmaller, raise: isRaised && isSmaller && out.way === DOWN ? on : null })));
  }
  return { sinks, into: into.sort((x, y) => y.by - x.by || y.deep - x.deep) };
}
