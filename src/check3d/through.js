/**
 * What goes into what: one thing into another, and one part of a thing into a part of its own that it was apart from as it was made and as it stands.
 *
 * WHY only those of its own: a drawing is made of shapes put into each other, an arm in its sleeve and a wick in its candle, and that
 * is no fault. A hand that was beside a chest as it was drawn, and is in it now, is.
 */
import { asMade, asStands } from '../scene3d/draw.js';
import { boxRound, isAiry, middleSize, nearPairs, shapesIn, thickOf } from './shapes.js';
import { boxesApart, liftOf, overlapOf } from './meet.js';

/** How far in is a fault. `sinks`: a thing into what it stands on, against how big it is (or half its own height, for a rug). `part`: of the
 *  thinner of two shapes, for any other two, and `brush` of how big the smaller is or how thick the thicker. `apart`: how far apart two parts of one thing were, against
 *  how big the smaller is, to be no neighbours. `low`: how near its foot a thing has to be in another to be standing on it, and `up` the most it is lifted out by. Ours. */
export const INTO = Object.freeze({ sinks: 0.03, half: 0.5, part: 0.5, brush: 0.15, low: 0.25, up: 0.6, apart: 0.5 });

/** Whether two shapes of a model were well apart as it is made, and with them the parts they are in when both have a name. WHY apart, and not only out of each other: an
 *  eyelid beside its eye, a tooth behind its lip and a forearm at its elbow are drawn to go into each other. Nor are those that are in each other as its body stands with its arms
 *  hanging: a round body's arms lie half in its sides, however it was made. Asked once a pair. */
const MADE = new WeakMap();
function wereApart(model, a, b) {
  if (!MADE.has(model)) { const all = (places) => (places ? shapesIn(model, places.map((m) => ({ m, show: 1 })), '') : []); MADE.set(model, { made: all(asMade(model)), stands: all(asStands(model)), pairs: new Map() }); }
  const { made, stands, pairs } = MADE.get(model), key = [a.index, b.index].sort((x, y) => x - y).join(), parts = a.named && b.named ? [a.part, b.part].sort().join('\u0000') : key;
  if (!pairs.has(parts)) {
    const like = (shapes, s) => shapes.filter((x) => (a.named && b.named ? x.named && x.part === s.part : x.index === s.index)), [own, other] = [like(made, a), like(made, b)];
    const isIn = (x, y) => { const hit = overlapOf(x, y); return hit !== null && isDeep(x, y, hit.deep); };
    pairs.set(parts, own.length > 0 && other.length > 0 && own.every((x) => other.every((y) => boxesApart(x.box, y.box) >= INTO.apart * Math.min(middleSize(a.box), middleSize(b.box)))) && !like(stands, a).some((x) => like(stands, b).some((y) => isIn(x, y))));
  }
  return pairs.get(parts);
}
/** Whether what two shapes share is a fault: half of the thinner one, and no thin plate that a big one only brushes. */
const isDeep = (a, b, deep) => deep >= INTO.part * Math.min(thickOf(a), thickOf(b)) && deep >= INTO.brush * Math.min(middleSize(a.box), middleSize(b.box), Math.max(thickOf(a), thickOf(b)));

/** Whether `a` stands on `b` where they meet: it is in it near its own foot, and out of it when lifted a little. Gives how far, or null. */
function sunkBy(met, shapes, round) {
  const [lo, hi] = round, high = hi[1] - lo[1];
  if (met.every((x) => x.at[1] - x.deep / 2 > lo[1] + high * INTO.low)) return null;
  const up = Math.max(...met.map((x) => liftOf(shapes(x)[0], shapes(x)[1])));
  return up <= high * INTO.up || (up <= high && high <= middleSize(round) * INTO.low) ? up : null;
}

/** Every fault of the kind at one moment: {sinks: [{thing, on, by, high, foot, at}], into: [{thing, part, other, otherPart, deep, at}], touching: Set}. */
export function whatIsIn(shapes, things, models) {
  const met = new Map(), own = new Map(), sinks = [], into = [];
  const light = new Set([...things].filter(([, own]) => isAiry(own)).map(([name]) => name));
  for (const [a, b] of nearPairs(shapes)) {
    if (a.flat || b.flat || a.comes || b.comes || a.airy || b.airy) continue;
    if (a.thing === b.thing && (a.node === b.node || a.part === b.part || !wereApart(models.get(a.thing), a, b))) continue;
    if (a.thing !== b.thing && (light.has(a.thing) || light.has(b.thing))) continue;
    const hit = overlapOf(a, b);
    if (!hit) continue;
    if (a.thing !== b.thing) { const key = pairKey(a.thing, b.thing); if (!met.has(key)) met.set(key, []); met.get(key).push({ a, b, ...hit }); continue; }
    if (!isDeep(a, b, hit.deep)) continue;
    const key = [a.thing, ...[a.part, b.part].sort()].join('\u0000'), was = own.get(key);
    if (!was || was.deep < hit.deep) own.set(key, told(a, b, hit));
  }
  for (const list of met.values()) {
    const { a, b } = list[0], names = [a.thing, b.thing].sort(), boxes = names.map((n) => boxRound(things.get(n))), of = (n) => (x) => (x.a.thing === n ? [x.a, x.b] : [x.b, x.a]);
    // the one that stands on the other is the one with less to go to be out of it
    const [first, second] = names.map((n, i) => ({ thing: n, on: names[1 - i], by: sunkBy(list, of(n), boxes[i]), round: boxes[i] })), up = [first, second].filter((x) => x.by !== null).sort((x, y) => x.by - y.by)[0];
    if (up) {
      const high = up.round[1][1] - up.round[0][1];
      if (up.by > Math.min(INTO.sinks * middleSize(up.round), INTO.half * high)) sinks.push({ thing: up.thing, on: up.on, by: up.by, high, foot: up.round[0][1], at: list.reduce((x, y) => (y.deep > x.deep ? y : x)).at });
      continue;
    }
    const deep = list.filter((x) => isDeep(x.a, x.b, x.deep));
    if (deep.length) { const worst = deep.reduce((x, y) => (y.deep > x.deep ? y : x)); into.push(told(worst.a, worst.b, worst, middleSize(boxRound(things.get(worst.a.thing))) <= middleSize(boxRound(things.get(worst.b.thing))))); }
  }
  return { sinks, into: [...into, ...own.values()], touching: new Set(met.keys()) };
}
/** One shape in another as a fact, the one `first` says is smaller before the other: it is what goes in. */
function told(a, b, { deep, at }, first = middleSize(a.box) <= middleSize(b.box)) {
  const [x, y] = first ? [a, b] : [b, a];
  return { thing: x.thing, part: x.part, named: x.named, other: y.thing, otherPart: y.part, otherNamed: y.named, deep, at, shapes: [x, y] };
}
const pairKey = (a, b) => (a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`);
