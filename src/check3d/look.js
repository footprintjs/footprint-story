/** One look at a scene: every shape where it is at a moment, and what is wrong there, as facts and numbers. The words are say.js's. */
import { placesAt } from '../scene3d/draw.js';
import { boxRound, middleSize, pointsOn, shapesIn } from '../shapes3d/shapes.js';
import { boxesApart } from '../shapes3d/meet.js';
import { whatIsIn } from './through.js';
import { SLIP, inTheAir, laidOn } from './held.js';
import { flickering } from './flicker.js';
import { looseParts } from './loose.js';
import { footOf, sightOf } from './sight.js';
import { outOfSight } from './hidden.js';

const JUST_BEFORE = 0.05, STILL = 0.002;
/** Of the places where two things are in each other, how many are looked at for one the camera sees. */
const PLACES = 8;
/** How far from there a thing is still seen to go in, against how big it is. */
const NEAR = 0.5;
const UP = [0, 1, 0];

/** Every thing's shapes at t: {pose, things: Map of name → shapes}, those that are there. */
function thereAt(built, t) {
  const { pose, things } = placesAt(built, t), out = new Map();
  for (const thing of built.things) { const shapes = shapesIn(thing.model, things.get(thing.name).nodes, thing.name, things.get(thing.name).state); if (shapes.length) out.set(thing.name, shapes); }
  return { pose, things: out };
}

/** Whether a thing is on its way at t: no part of it is where it was a moment before. WHY no part: a windmill's sails are never still, and the mill is. */
function isMoving(built, name, things, t) {
  if (t < JUST_BEFORE) return false;
  const before = new Map(thereAt(built, t - JUST_BEFORE).things.get(name)?.map((s) => [s.id, s.box])), shapes = things.get(name), least = STILL * middleSize(boxRound(shapes));
  return shapes.every((s) => !before.has(s.id) || s.box.some((corner, i) => corner.some((v, r) => Math.abs(v - before.get(s.id)[i][r]) > least)));
}

/** Whether two shapes' paints look the same: stripes of one colour in itself are not seen. */
const ALIKE = 0.05;
function alikeIn(built) {
  const paintOf = (s) => { const thing = built.plan.cast.find((x) => x.name === s.thing) ?? built.plan.props.find((x) => x.name === s.thing), own = `${s.thing}:${thing.model}/${s.paint}`; return built.paints[Object.hasOwn(built.paints, own) ? own : `${thing.model}/${s.paint}`]; };
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return (a, b) => {
    const [p, q] = [paintOf(a), paintOf(b)];
    if (!p || !q || p === q) return p === q;
    return !p.picture && !q.picture && Math.abs(p.glow - q.glow) < ALIKE && Math.abs(p.metal - q.metal) < 0.3 && rgb(p.colour).every((v, r) => Math.abs(v - rgb(q.colour)[r]) < ALIKE);
  };
}

/** What a look keeps from one to the next: the parts of each thing that hang loose, as it is when it is first there. */
export const memoOf = () => ({ loose: new Map() });

/** The middle of the foot of a box, `up` above it. */
const underOf = ([lo, hi], up = 0) => [(lo[0] + hi[0]) / 2, lo[1] + up, (lo[2] + hi[2]) / 2];

/** Points on some shapes' skin near where they come out of the one they are in, on either side of it as `way` goes through it: the nearest there are, and all within reach.
 *  WHY each side by itself: a leg through a thin floor comes out nearest under it, and it is over it that it is seen. */
function comingOut(shapes, { shapes: [own, other], by, way }) {
  const [lo, hi] = other.box, isPast = (p) => way.reduce((n, v, r) => n + v * (p[r] - (lo[r] + hi[r]) / 2), 0) > 0;
  const out = shapes.filter((s) => boxesApart(s.box, other.box) <= Math.max(by, middleSize(own.box))).flatMap((s) => pointsOn(s).map((p) => [p, other.far(...p)])).filter(([, d]) => d > 0);
  return [true, false].flatMap((side) => {
    const there = out.filter(([p]) => isPast(p) === side), reach = Math.max(by, middleSize(own.box) * NEAR, there.reduce((n, [, d]) => Math.min(n, d), Infinity) * 1.01);
    return there.filter(([, d]) => d <= reach).map(([p]) => p);
  });
}

/** What is wrong at t: [{critic, key, worst, much, seen, view}], `key` telling one fault from another at two moments, `much` how bad it is, `seen` whether the camera sees it,
 *  `view` a camera close to it (sight.js). */
export function seenAt(built, t, memo = memoOf()) {
  const { pose, things } = thereAt(built, t), shapes = [...things.values()].flat(), models = new Map(built.things.map((x) => [x.name, x.model])), sight = sightOf(pose, built.plan.frame, shapes), { sees, viewOf } = sight, round = (name) => boxRound(things.get(name));
  const out = [], add = (critic, key, worst, much, seen, view) => out.push({ critic, key: [critic, ...key].join('\u0000'), worst, much, seen, view }), isOf = (...names) => (s) => names.includes(s.thing), among = (ids) => (s) => ids.includes(s.id);
  const { sinks, into, touching } = whatIsIn(shapes, things, models);
  for (const { at, shapes: both, ...x } of sinks) {
    const shows = comingOut(things.get(x.thing), { shapes: both, by: x.by, way: UP });
    add('sinks', [x.thing, x.on], x, x.by, sees(shows), viewOf(at, Math.max(x.by * 2, middleSize(round(x.thing)) * 0.4), { but: isOf(x.thing, x.on), shows }));
  }
  for (const places of into) {
    // a place in both of two parts is inside what each is one surface or one part with: what stands before those is what hides it
    const but = ({ shapes: both }) => (s) => both.some((o) => s.thing === o.thing && (s.part === o.part || (s.skin !== null && s.skin === o.skin)));
    const showsOf = (p) => (p.way ? comingOut(p.shapes.slice(0, 1), p) : []), isSeen = (p) => (p.way ? sees(showsOf(p)) : sees([p.at], but(p))), inSight = places.slice(0, PLACES).find(isSeen), worst = inSight ?? places[0], { shapes: both, ...x } = worst;
    add('goes-into', x.thing === x.other ? [x.thing, ...[x.part, x.otherPart].sort()] : [x.thing, x.other].sort(), x, x.by, inSight !== undefined, viewOf(x.at, Math.max(x.by, Math.min(...both.map((o) => middleSize(o.box)))), { but: but(worst), shows: showsOf(worst) }));
  }
  for (const x of inTheAir(things, new Set([...touching, ...laidOn(built.plan.moves, things, t)]))) {
    const box = round(x.name), near = x.fall <= x.high * SLIP;
    if (isMoving(built, x.name, things, t)) continue;
    if (!near && x.next) { const { name, by, gap, at, way } = x.next, own = middleSize(round(name)); add('floats', [name, 'beside'], { ...x, near }, gap, sees([at], isOf(name, by)), viewOf(at, own * 0.7 + gap, { but: isOf(name, by), across: way })); continue; }
    add('floats', [x.name, near ? 'near' : 'far'], { ...x, near }, x.fall, sees(footOf(box), isOf(x.name)), viewOf(underOf(box), middleSize(box) * 0.7 + Math.min(x.fall, middleSize(box)), { but: isOf(x.name) }));
  }
  // stripes and a gap are only what a picture shows of them: where no one sees them they are not faults
  for (const { middle, out: way, wide, shapes: both, ...x } of flickering(shapes, alikeIn(built), (places, front) => sees(places, undefined, front))) {
    add('flickers', [x.thing, x.part, x.paint, x.other, x.otherPart, x.otherPaint].sort(), { ...x, step: middleSize(round(x.thing)) * 0.002 }, 0, true, viewOf(middle, wide, { but: (s) => both.includes(s), out: way }));
  }
  for (const [name, own] of things) {
    if (!memo.loose.has(name)) memo.loose.set(name, looseParts(own));
    for (const { ids, ...x } of memo.loose.get(name)) {
      const piece = own.filter(among(ids));
      if (!piece.length) continue;
      const box = boxRound(piece), half = (box[1][1] - box[0][1]) / 2;
      if (sees(footOf(box, half), among(ids))) add('comes-loose', [x.thing, x.part, x.otherPart], x, x.gap, true, viewOf(underOf(box, half), x.size + x.gap, { but: among(ids) }));
    }
  }
  for (const { at, r, ...x } of outOfSight(built.plan, t, things, sight)) add('hidden', [x.shot], x, x.share, true, viewOf(at, r, { but: isOf(...x.names) }));
  return out;
}

/** What one more look found, added to what the looks before it did: each fault once, from when to when it was so, how many looks saw it, and the look where it
 *  was worst, of those the camera sees when it sees any. WHY so and not a list of looks: a scene has many looks and few faults. */
export function gathered(found, t, facts) {
  const by = new Map(found.map((x) => [x.key, x]));
  for (const x of facts) {
    const was = by.get(x.key), worse = !was || (x.seen !== was.seen ? x.seen : x.much > was.much);
    by.set(x.key, { ...(worse ? { ...x, at: t } : was), from: was?.from ?? t, to: t, times: (was?.times ?? 0) + 1 });
  }
  return [...by.values()];
}
