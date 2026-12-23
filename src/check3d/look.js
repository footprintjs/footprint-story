/** One look at a scene: every shape where it is at a moment, and what is wrong there, as facts and numbers. The words are say.js's. */
import { placesAt } from '../scene3d/draw.js';
import { boxRound, middleSize, shapesIn } from './shapes.js';
import { whatIsIn } from './through.js';
import { SLIP, inTheAir } from './held.js';
import { flickering } from './flicker.js';
import { looseParts } from './loose.js';
import { footOf, sightOf } from './sight.js';

const JUST_BEFORE = 0.05, STILL = 0.002;

/** Every thing's shapes at t: {pose, things: Map of name → shapes}, those that are there. */
function thereAt(built, t) {
  const { pose, things } = placesAt(built, t), out = new Map();
  for (const thing of built.things) { const shapes = shapesIn(thing.model, things.get(thing.name).nodes, thing.name, things.get(thing.name).state); if (shapes.length) out.set(thing.name, shapes); }
  return { pose, things: out };
}

/** Whether a thing is on its way at t: not where it was a moment before. */
function isMoving(built, name, box, t) {
  if (t < JUST_BEFORE) return false;
  const was = thereAt(built, t - JUST_BEFORE).things.get(name);
  return !was || boxRound(was).some((corner, i) => corner.some((v, r) => Math.abs(v - box[i][r]) > STILL * middleSize(box)));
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

/** What a look keeps from one to the next: which things were looked over already for parts that hang loose, as they are when they are first there. */
export const memoOf = () => ({ loose: new Set() });

/** The middle of the foot of a box, `up` above it. */
const underOf = ([lo, hi], up = 0) => [(lo[0] + hi[0]) / 2, lo[1] + up, (lo[2] + hi[2]) / 2];

/** What is wrong at t: [{critic, key, worst, much, seen, view}], `key` telling one fault from another at two moments, `much` how bad it is, `seen` whether the camera sees it,
 *  `view` a camera close to it (sight.js). */
export function seenAt(built, t, memo = memoOf()) {
  const { pose, things } = thereAt(built, t), shapes = [...things.values()].flat(), models = new Map(built.things.map((x) => [x.name, x.model])), { sees, viewOf } = sightOf(pose, built.plan.frame, shapes), round = (name) => boxRound(things.get(name));
  const out = [], add = (critic, key, worst, much, seen, view) => out.push({ critic, key: [critic, ...key].join('\u0000'), worst, much, seen, view }), isOf = (...names) => (s) => names.includes(s.thing), among = (ids) => (s) => ids.includes(s.id);
  const { sinks, into, touching } = whatIsIn(shapes, things, models);
  for (const { at, ...x } of sinks) add('sinks', [x.thing, x.on], x, x.by, sees(footOf(round(x.thing), x.by), isOf(x.thing)), viewOf(at, Math.max(x.by * 2, middleSize(round(x.thing)) * 0.4), isOf(x.thing, x.on)));
  for (const { shapes: both, ...x } of into) {
    // the place is inside both, and inside what each is one surface or one part with: what stands before those is what hides it
    const but = (s) => both.some((o) => s.thing === o.thing && (s.part === o.part || (s.skin !== null && s.skin === o.skin)));
    add('goes-into', [x.thing, x.part, x.other, x.otherPart].sort(), x, x.deep, sees([x.at], but), viewOf(x.at, Math.max(x.deep * 2, Math.min(...both.map((o) => middleSize(o.box)))), but));
  }
  for (const x of inTheAir(things, touching)) {
    const { air } = pose.cast[x.name] ?? { air: 0 }, box = round(x.name), near = x.fall <= x.high * SLIP;
    if (air > 0 || isMoving(built, x.name, box, t)) continue;
    const beside = !near && x.next, name = beside ? x.next.name : x.name, much = beside ? x.next.gap : x.fall;
    add('floats', [name, near ? 'near' : beside ? 'beside' : 'far'], { ...x, near }, much, sees(footOf(box), isOf(x.name)), viewOf(underOf(round(name), beside ? middleSize(round(name)) / 2 : 0), middleSize(round(name)) * 0.7 + Math.min(much, middleSize(round(name))), isOf(name)));
  }
  // stripes and a gap are only what a picture shows of them: where no one sees them they are not faults
  for (const { middle, out: way, wide, shapes: both, ...x } of flickering(shapes, alikeIn(built), (places, front) => sees(places, undefined, front))) {
    add('flickers', [x.thing, x.part, x.paint, x.other, x.otherPart, x.otherPaint].sort(), { ...x, step: middleSize(round(x.thing)) * 0.002 }, 0, true, viewOf(middle, wide, (s) => both.includes(s), way));
  }
  for (const [name, own] of things) for (const { round: box, ids, ...x } of memo.loose.has(name) ? [] : looseParts(own)) {
    const half = (box[1][1] - box[0][1]) / 2;
    if (sees(footOf(box, half), among(ids))) add('comes-loose', [x.thing, x.part, x.otherPart], x, x.gap, true, viewOf(underOf(box, half), x.size + x.gap, among(ids)));
  }
  for (const name of things.keys()) memo.loose.add(name);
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
