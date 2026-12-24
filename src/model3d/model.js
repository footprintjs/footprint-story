/**
 * A model as data, read and built once: `readModel(spec)` gives what a planner needs to know of it and what a renderer draws.
 *
 *   { unit, size, middle, dials, paints, nodes, solids, body, pivot, looks }
 *
 * `size` and `middle` are the box it fills and where that box's middle is from the model's own zero, in the scene's units.
 *
 * The spec: {parts, paints, dials?, unit?, body?, pivot?, looks?}. `unit` is how many of the scene's units one of the model's
 * is, so a drawing made in centimetres stands in a scene of metres. `dials` are numbers by name, each with where it rests: what
 * opens, folds, lights or slides, turned by a scene's `set` acts. `looks` is how much of a look the whole body turns with, for
 * a body that is its own head.
 */
import { deepFreeze, orRefuse, pointOf, readAll } from '../shot/fields.js';
import { MODEL_LIMITS, SIGNALS, paintsFrom, partsFrom, wordOf } from './parts.js';
import { boundsOf, buildParts, shapesOf } from './build.js';
import { NOWHERE, pointIn } from './matrix.js';
import { moodsFrom } from './moods.js';
import { broughtOut, nodesAt, placeOf } from './nodes.js';
import { undone } from './skin/field.js';

const SPEC = ['parts', 'paints', 'dials', 'unit', 'body', 'pivot', 'looks', 'moods'], BODY = ['arms', 'legs', 'folds', 'neck', 'face'], FACE = ['at', 'r', 'on'], ARMS = ['at', 'long', 'rest', 'on'], LEGS = ['at', 'long', 'foot', 'toes'], REST = ['raise', 'out', 'bend', 'twist'];
const above = { least: 0, above: true };
/** The size a model is said to have in a way it has none, as letters have no depth: above 0, so it can be divided by. */
const FLAT = 1e-6;

function dialsFrom(f, raw, at) {
  if (raw === undefined) return {};
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return f.say(at, 'must be numbers by name, such as {open: 0}') ?? {};
  const entries = Object.entries(raw), out = {};
  if (entries.length > MODEL_LIMITS.dials) f.say(at, `has ${entries.length}, and ${MODEL_LIMITS.dials} is the most`);
  for (const [key, v] of entries.slice(0, MODEL_LIMITS.dials)) {
    const name = wordOf(f, key, `${at}.${key.slice(0, 48)}`);
    if (name && SIGNALS.includes(name)) f.say(`${at}.${name}`, 'is a dial every body has already: choose another name');
    else if (name) out[name] = f.number(v, `${at}.${name}`, { least: -1000, most: 1000 });
  }
  return out;
}

function bodyFrom(f, raw, at, dials) {
  if (raw === undefined) return null;
  const own = f.object(raw, at, BODY);
  if (!own) return null;
  const arms = own.arms === undefined ? null : f.object(own.arms, `${at}.arms`, ARMS), legs = own.legs === undefined ? null : f.object(own.legs, `${at}.legs`, LEGS), long = (v, here) => f.numbers(v, here, 2, above, 'two lengths [upper, lower], above 0'), face = own.face === undefined ? null : f.object(own.face, `${at}.face`, FACE), out = { arms: null, legs: null, folds: null, face: face && { at: f.number(face.at, `${at}.face.at`, above), r: f.number(face.r, `${at}.face.r`, above), on: face.on === undefined ? null : wordOf(f, face.on, `${at}.face.on`) }, neck: own.neck === undefined ? null : pointOf(f, own.neck, `${at}.neck`) };
  if (arms) {
    const rest = arms.rest === undefined ? {} : f.object(arms.rest, `${at}.arms.rest`, REST) ?? {};
    out.arms = { on: arms.on === undefined ? null : wordOf(f, arms.on, `${at}.arms.on`), at: pointOf(f, arms.at, `${at}.arms.at`), long: long(arms.long, `${at}.arms.long`), rest: Object.fromEntries(REST.filter((k) => rest[k] !== undefined).map((k) => [k, f.number(rest[k], `${at}.arms.rest.${k}`, { least: -180, most: 180 })])) };
  }
  if (legs) out.legs = { at: pointOf(f, legs.at, `${at}.legs.at`), long: long(legs.long, `${at}.legs.long`), foot: pointOf(f, legs.foot, `${at}.legs.foot`), toes: legs.toes === undefined ? 8 : f.number(legs.toes, `${at}.legs.toes`, { least: -90, most: 90 }) };
  if (own.folds !== undefined) { out.folds = wordOf(f, own.folds, `${at}.folds`); if (out.folds && !Object.hasOwn(dials, out.folds)) f.say(`${at}.folds`, `"${out.folds}" is not one of the model's dials`); }
  return out;
}

/** The sole a foot rolls on, from the left foot as it is drawn: how far it goes under the ankle, before it and behind it. */
function soleOf(nodes, solids, ankle) {
  const foot = nodes.findIndex((n) => n.name === 'foot left'), inFoot = (i) => i === foot || (i > 0 && inFoot(nodes[i].parent)), own = foot < 0 ? [] : shapesOf(solids).filter((s) => inFoot(s.node));
  if (!own.length) return { down: ankle, toe: 0, heel: 0 };
  // measured from the ankle, which is the foot's own zero: a limb is put where the body says, wherever it was written
  const [lo, hi] = boundsOf({ nodes: nodes.map((n, i) => (i === foot ? { parent: -1, m: NOWHERE } : n)), solids: own });
  return { down: Math.max(0, -lo[1]), toe: Math.max(0, hi[2]), heel: Math.max(0, -lo[2]) };
}

/**
 * The parts named 'head' put on a neck: each is told where the neck is in what it is in, `neck: {from, back}`, that thing's place
 * in the model and what undoes it. One drawn from the neck's own zero says no `at` of its own: it, and where its dials take it,
 * are then counted from there. One that says where it is, is there. A head inside a head goes with it, as any part would.
 */
function putOnNeck(nodes, neck, dials) {
  const places = nodesAt(broughtOut(nodes, dials), NOWHERE, dials), inHead = (i) => i > 0 && (nodes[i].name === 'head' || inHead(nodes[i].parent));
  for (const n of nodes) {
    if (n.name !== 'head' || inHead(n.parent)) continue;
    const from = places[n.parent].m, back = undone(from), own = pointIn(back ?? NOWHERE, neck), up = (at) => at.map((v, i) => v + own[i]);
    n.neck = back ? { from, back } : { from: NOWHERE, back: NOWHERE };
    if (n.at.every((v) => v === 0)) { n.at = up(n.at); n.moves = n.moves.map((m) => (m.at ? { ...m, at: up(m.at) } : m)); }
  }
}

const LIMBS = /^(arm|leg|hand|foot) (left|right)/;
const named = (nodes, name) => nodes.flatMap((n, i) => (n.name === name ? [i] : []));
/** Whether a part is, or is in, one whose name `say` knows. */
const isIn = (nodes, i, say) => { for (let k = i; k >= 0; k = nodes[k].parent) if (say(nodes[k].name ?? '')) return true; return false; };
/** A point of the model, with its dials at rest, as a place on one of its parts: {node, at}, `at` in that part's own space, so it goes from there as the part does. */
function onPart(f, nodes, node, point, dials, here) {
  const back = undone(placeOf(nodes, node, dials));
  return back ? { node, at: pointIn(back, point) } : f.say(here, `"${nodes[node].name}" is next to nothing with its dials at rest: name one that is there`);
}

/** Where a face is on the part it is `on`. Several parts may be named 'head', a skin's and the eyes', and all of them turn on the one neck: the first tells where. */
function faceOn(f, nodes, { on, at }, dials, here) {
  const found = named(nodes, on);
  if (!found.length || (found.length > 1 && on !== 'head')) return f.say(here, found.length ? `"${on}" is the name of ${found.length} parts: give the one the face goes with a name of its own` : `"${on}" is not a part of this model`);
  if (isIn(nodes, found[0], (name) => LIMBS.test(name))) return f.say(here, `"${on}" is in a limb, and a face goes with the head or the body`);
  return onPart(f, nodes, found[0], [0, at, 0], dials, here);
}
/**
 * Where a face is drawn, whichever way its head is turned: {node, at, to}, the middle of the head and the point as far before it as it is big, both in the own space of the part the face goes
 * with. That is what it is `on`, or else the head on the neck. Null when it is neither, or when the part is next to nothing with its dials at rest.
 */
function faceAhead(nodes, { face, neck }, dials) {
  const node = face.on ? face.on.node : neck ? nodes.findIndex((n) => n.neck) : -1, back = node < 0 ? null : undone(placeOf(nodes, node, dials));
  return back && { node, at: pointIn(back, [0, face.at, 0]), to: pointIn(back, [0, face.at, face.r]) };
}

/**
 * Where each arm starts on what it is `on`: {left: {node, at}, right}, `at` in that part's own space, so that it starts where the body says with the dials at rest.
 * `on: 'chest'` is the part of that name, for both; 'shoulder' may be two, 'shoulder left' and 'shoulder right'.
 */
function onParts(f, nodes, { on, at }, dials, here) {
  const out = {};
  for (const [side, s] of [['left', 1], ['right', -1]]) {
    const own = named(nodes, `${on} ${side}`), found = own.length ? own : named(nodes, on);
    if (found.length !== 1) return f.say(here, found.length ? `"${on}" is the name of ${found.length} parts: give the one the arms start from a name of its own` : `"${on}" is not a part of this model, and neither is "${on} ${side}"`);
    if (isIn(nodes, found[0], (name) => LIMBS.test(name) || name === 'head')) return f.say(here, `"${on}" is in the head or in a limb, and the arms start from the body`);
    out[side] = onPart(f, nodes, found[0], [at[0] * s, at[1], at[2]], dials, here);
    if (!out[side]) return null;
  }
  return out;
}

/** A model read into `f`; null when it has a problem. */
export function modelFrom(raw, f, at = '') {
  const own = f.object(raw, at, SPEC), here = (key) => (at ? `${at}.${key}` : key);
  if (!own) return null;
  const before = f.problems.length, dials = dialsFrom(f, own.dials, here('dials')), known = (name) => Object.hasOwn(dials, name) || SIGNALS.includes(name);
  const paints = paintsFrom(f, own.paints, here('paints'), known), parts = partsFrom(f, own.parts, here('parts'), { paints, dials: known });
  const unit = own.unit === undefined ? 1 : f.number(own.unit, here('unit'), above), body = bodyFrom(f, own.body, here('body'), dials);
  const looks = own.looks === undefined ? 0 : f.number(own.looks, here('looks'), { least: 0, most: 1 }), pivot = own.pivot === undefined ? null : pointOf(f, own.pivot, here('pivot'));
  const moods = moodsFrom(f, own.moods, here('moods'), dials);
  if (f.problems.length > before) return null;
  const { nodes, solids } = buildParts(parts, f);
  if (f.problems.length > before) return null;
  if (!solids.length) return f.say(here('parts'), 'has no shape in it');
  if (body?.neck) { if (!nodes.some((n) => n.name === 'head')) return f.say(`${here('body')}.neck`, "turns a part named 'head', and the model has none"); putOnNeck(nodes, body.neck, dials); }
  if (body?.arms?.on) { body.arms.on = onParts(f, nodes, body.arms, dials, `${here('body')}.arms.on`); if (!body.arms.on) return null; }
  if (body?.face?.on) { body.face.on = faceOn(f, nodes, body.face, dials, `${here('body')}.face.on`); if (!body.face.on) return null; }
  if (body?.face) body.face.ahead = faceAhead(nodes, body, dials);
  if (body?.legs) body.legs.sole = soleOf(nodes, solids, body.legs.foot[1]);
  // the limbs are drawn at their joints' own zero, so they say nothing of the size: a body on legs stands from the ground up
  const limb = new Set(nodes.flatMap((n, i) => (n.name && LIMBS.test(n.name) ? [i] : []))), inLimb = (i) => i > 0 && (limb.has(i) || inLimb(nodes[i].parent));
  const [lo, hi] = boundsOf({ nodes, solids: body ? shapesOf(solids).filter((s) => !inLimb(s.node)) : solids }), bottom = body?.legs ? 0 : lo[1];
  return { unit, dials, paints, nodes, solids, body, looks, moods, size: [hi[0] - lo[0], hi[1] - bottom, hi[2] - lo[2]].map((v) => Math.max(FLAT, v * unit)), middle: [(lo[0] + hi[0]) / 2, (bottom + hi[1]) / 2, (lo[2] + hi[2]) / 2].map((v) => v * unit), pivot: pivot ?? [0, (bottom + hi[1]) / 2, 0] };
}

/** How much a model of its own size, [w, h, d], is stretched each way to be another. A way it is flat in stays flat. */
export const stretchOf = (wanted, own) => wanted.map((v, i) => (own[i] > FLAT ? v / own[i] : 1));

/** A model read and built: frozen plain data. Throws, listing every problem at once. */
export const readModel = (spec) => deepFreeze(orRefuse(readAll((f) => modelFrom(spec, f)), 'model'));
/** Every problem in a model, [{at, message}]; [] when it can be read. Never throws on what it is given. */
export const modelProblems = (spec) => readAll((f) => modelFrom(spec, f)).problems;
