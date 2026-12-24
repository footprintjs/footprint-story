/**
 * What a renderer draws: the scene's shapes once, and for each moment only what moved.
 *
 *   buildScene3d(plan, models)      → { frame, look, paints, objects, pictures, … }                                  once
 *   drawScene3d(built, t, camera?)  → { t, camera, eye, at: {object: [12 numbers]}, lit, shown, holes, pictured }    each frame
 *
 * A skin is one object, its `at` twelve numbers for each of its bones: how far that has gone since the skin was made. A cloth
 * is one too, its `at` where each of its points is, [x, y, z …], in the scene.
 *
 * An object is every solid of one paint on one node: a renderer makes a mesh of it and never opens it again. WHY the whole
 * of a pose is worked out here: a knee, a blink or a drawer is the same maths whoever draws it, so a renderer is told where
 * things are and never why, and two of them agree.
 */
import { readCamera } from '../shot/camera.js';
import { deepFreeze } from '../shot/fields.js';
import { gestureAt } from '../face/gestures.js';
import { NOWHERE, inside } from '../model3d/matrix.js';
import { broughtOut, nodesAt } from '../model3d/nodes.js';
import { limbsAsMade, limbsAt, rigOf } from '../model3d/body.js';
import { SOFT_LIMITS } from '../model3d/softParts.js';
import { boxOf, goneOf, isFirm, madeAt, skinOf, standing } from '../model3d/skin/skin.js';
import { eyeOf, poseAt } from './pose.js';
import { carryOf } from './ride.js';
import { focusedAt } from './sharp.js';
import { softOf } from './softly.js';
import { drawnOf, nodesOf, sizeOf, stillOf } from './stand.js';

const digits = (v) => Math.round(v * 1e5) / 1e5 + 0, fine = (v) => Math.round(v * 1e7) / 1e7 + 0;

/** The hole written on a node or above it: a part has one at the most. */
function holeOver(nodes, i) { for (let k = i; k >= 0; k = nodes[k].parent) if (nodes[k].hole) return nodes[k].hole; return null; }
/** What an object says of the hole in it, if it has one: {hole: {edge}}, its rim's paint. */
function openIn({ nodes }, i, painted) { const hole = holeOver(nodes, i); return hole ? { hole: { edge: hole.edge === null ? null : painted(hole.edge) } } : {}; }

/** The scene's shapes: every thing's model built and sorted into objects. `models` are the specs the scene was planned with. */
export function buildScene3d(given, models = {}) {
  if (given?.version !== 1 || !given.camera) throw new TypeError('buildScene3d takes a plan from planScene3d');
  // a plan kept as JSON is the caller's own to edit: what is built holds a copy
  const plan = Object.isFrozen(given) ? given : structuredClone(given);
  const read = new Map(), things = [], paints = {}, objects = [], pictures = new Set();
  for (const [kind, list] of [['cast', plan.cast], ['props', plan.props]]) for (const thing of list) {
    const drawn = drawnOf(kind, thing, models, read), { model } = drawn, byKey = new Map();
    /** The scene's own name of one of the model's paints, as this thing has it. */
    const painted = (paint) => {
      const own = Object.hasOwn(thing.colours, paint), name = `${own ? `${thing.name}:` : ''}${thing.model}/${paint}`;
      if (!Object.hasOwn(paints, name)) {
        paints[name] = own ? { ...model.paints[paint], colour: thing.colours[paint] } : model.paints[paint];
        for (const picture of paints[name].picture?.of ?? []) pictures.add(picture);
      }
      return name;
    };
    for (const s of model.solids) {
      if (s.kind === 'skin' || s.kind === 'cloth') { const own = softObject(thing, model, s, painted); if (own) objects.push(own); continue; }
      const part = model.nodes[s.node].name, key = `${thing.name}/${s.node}${part ? ` ${part}` : ''}/${s.paint}`;
      if (!byKey.has(key)) byKey.set(key, { name: key, thing: thing.name, node: s.node, paint: painted(s.paint), solids: [], ...openIn(model, s.node, painted) });
      const { node, paint: _, ...solid } = s;
      byKey.get(key).solids.push(solid);
    }
    things.push(drawn);
    objects.push(...byKey.values());
  }
  const tall = Math.max(0, ...plan.cast.map((c) => c.height));
  for (const thing of things) Object.assign(thing, { tall, wind: plan.look.wind });
  return deepFreeze({ version: 1, seconds: plan.seconds, fps: plan.fps, frame: plan.frame, look: plan.look, plan, things, paints, objects, pictures: [...pictures].sort() });
}

/** A model's nodes as its skins are made: its dials at rest, what they bring out there already, a body's arms out from its sides. */
const madeWith = (model, limbs) => nodesAt(broughtOut(model.nodes, model.dials), NOWHERE, model.dials, limbs && rigOf(limbs)).map((n) => n.m);
export const asMade = (model) => madeWith(model, model.body && limbsAsMade(model.body));
/** The same with its body standing as it does when nothing is asked of it, its arms hanging; null for a model with no body, which has no other way to stand. */
export const asStands = (model) => (model.body ? madeWith(model, limbsAt(model.body, { root: NOWHERE, ground: NOWHERE, arms: gestureAt([], 0, model.body.arms?.rest) })) : null);

/** The skins made last, by all they are made from. WHY kept: one takes a second or two, and a film builds its scene to check it, to draw it, and again after each edit. */
const MADE = new Map(), MOST_MADE = SOFT_LIMITS.skins + 4;
function skinMade(model, solid, places) {
  const beside = model.solids.filter(isFirm), key = JSON.stringify([solid, places, beside, [...new Set(solid.blocks.map((b) => b.paint))].map((p) => [p, model.paints[p].fur])]);
  const besideIt = (s) => { const m = inside(places[s.node], s.m), there = standing(s, m); return there ? [{ far: there.far, box: boxOf(s, m) }] : []; };
  const skin = MADE.has(key) ? MADE.get(key) : deepFreeze(skinOf(solid, places, model.paints, beside.flatMap(besideIt)));
  MADE.delete(key); MADE.set(key, skin);   // the last used is the last to go
  if (MADE.size > MOST_MADE) MADE.delete(MADE.keys().next().value);
  return skin;
}

/** A skin or a cloth as an object of its own, or null for a skin none of whose shapes has any thickness. A skin's surface is made here, once. */
function softObject(thing, model, solid, painted) {
  const name = `${thing.name}/${solid.node}/${solid.kind} ${model.solids.indexOf(solid)}`, same = { name, thing: thing.name, node: solid.node, ...openIn(model, solid.node, painted) };
  if (solid.kind === 'cloth') { const { node: _n, paint, m: _m, held: _h, limp: _l, airy: _a, ...cloth } = solid; return { ...same, solid: model.solids.indexOf(solid), paint: painted(paint), solids: [cloth] }; }
  const places = asMade(model), made = skinMade(model, solid, places);
  if (!made) return null;
  const { bones, ...skin } = made, paints = skin.paints.map(painted);
  return { ...same, bones, made: madeAt(bones, places), paint: paints[0], solids: [{ ...skin, paints }] };
}

/** A thing's dials as the scene begins. WHY not as its model rests: a scene may begin with shut what rests open. */
const beginsAs = (thing, plan) => poseAt(plan, 0)[thing.kind][thing.name].dials;
/** A thing's pose in its own tracks: what it is on goes along under it (ride.js). */
const ownOf = (pose, { kind, name }) => pose[kind][name].own ?? pose[kind][name];

/**
 * What takes each thing along that is on another, as that is drawn: a hat goes with the nod of the head it is on, and not only with its body. `nodesIn(name, t)` gives the nodes of a thing at a
 * moment, itself taken along by what it is on; how that stood when another got to it, nothing of its own acting, is worked out once.
 */
function carriesOf(plan, things) {
  const byName = new Map(things.map((thing) => [thing.name, thing])), known = new Map();
  const keep = (key, make) => { if (!known.has(key)) known.set(key, make()); return known.get(key); };
  // a pile is asked for at one moment, thing by thing: one pose of the scene does for them all
  let last = { t: null, pose: null };
  const posedAt = (t) => { if (last.t !== t) last = { t, pose: poseAt(plan, t) }; return last.pose; };
  const nodesOnly = (name, t, still, carry) => { const thing = byName.get(name), own = ownOf(posedAt(t), thing); return nodesOf(thing, still ? stillOf(thing, own) : own, t, null, carry).nodes; };
  const stillNodes = (name, t) => nodesOnly(name, t, true, carryOf(plan.moves[name], t, (ride, when) => stoodAt(ride, when ?? ride.at)));
  const stoodAt = ({ on, node }, t) => keep(`${on} ${node} still ${t}`, () => stillNodes(on, t)[node].m);
  const carryAt = (name, t, nodesIn) => carryOf(plan.moves[name], t, (ride, when) => (when === undefined ? stoodAt(ride, ride.at) : when === t ? nodesIn(ride.on, t)[ride.node].m : keep(`${ride.on} ${ride.node} ${when}`, () => nodesOnItsOwn(ride.on, when)[ride.node].m)));
  const nodesOnItsOwn = (name, t) => nodesOnly(name, t, false, carryAt(name, t, nodesOnItsOwn));
  return { carryAt, nodesOnItsOwn };
}
/** Beside the scene and not in it: a built scene is frozen. */
const CARRIES = new WeakMap(), SOFT = new WeakMap(), keptIn = (kept, built, make) => { if (!kept.has(built)) kept.set(built, make()); return kept.get(built); };
const carriesIn = (built) => keptIn(CARRIES, built, () => carriesOf(built.plan, built.things));

/** A thing at t as softly.js asks for it. While it settles, before the film begins, a prop that is not there yet stands as it will;
 *  with `least`, each part of it that begins at less than that share of the most its dials make it is at its most (nodes.js · broughtOut). */
function standsAt(whole, built, t, settling, least) {
  const { plan } = built, thing = least ? { ...whole, model: { ...whole.model, nodes: broughtOut(whole.model.nodes, beginsAs(whole, plan), least) } } : whole;
  const pose = poseAt(plan, t), cast = thing.kind === 'cast', was = ownOf(pose, thing), own = settling && !cast && was.scale <= 0.001 ? { ...was, scale: 1 } : was, { carryAt, nodesOnItsOwn } = carriesIn(built), carry = carryAt(thing.name, t, nodesOnItsOwn);
  return { root: { at: pose[thing.kind][thing.name].at, by: cast ? thing.scale : sizeOf(thing.scale, own) }, places: (swung) => nodesOf(thing, own, pose.t, swung, carry).nodes.map((n) => n.m) };
}
/** What is loose in each built scene, worked out as far as it has been asked for. */
const softIn = (built) => keptIn(SOFT, built, () => new Map(built.things.map((thing) => [thing.name, softOf({ ...thing, begins: beginsAs(thing, built.plan) }, (...at) => standsAt(thing, built, ...at))])));

/** How bright a paint is with its dials as they are. */
const litBy = (paint, state) => Math.max(0, paint.glow + Object.entries(paint.lit ?? {}).reduce((n, [dial, k]) => n + k * (state[dial] ?? 0), 0));
/** How far under its step a dial may be and have come to it. WHY: a pose's numbers are rounded to 1e-4 (pose.js), so the frame at 2/24 s says 0.0833. */
const NEARLY = 5.001e-5;
/** The picture a paint has come to: time goes round and round them, any other dial stops at the last. */
function pictureAt({ of, by, rate }, state) { const i = Math.floor(((state[by] ?? 0) + NEARLY) * rate), n = of.length; return of[by === 'time' ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i))]; }

/** Where every node of every thing is at t: {pose, things: Map of name → {nodes, state, cloths, model}}. */
export function placesAt(built, t) {
  const pose = poseAt(built.plan, t), soft = softIn(built), { carryAt } = carriesIn(built), byName = new Map(built.things.map((thing) => [thing.name, thing])), found = new Map();
  /** One thing, what it is on first. Carried as at t itself, as its tracks are read, and not at the pose's t, which is rounded: as it gets off, a hair either way is another place. */
  const placesOf = (name) => {
    if (!found.has(name)) { const thing = byName.get(name), own = soft.get(name)?.(pose.t); found.set(name, { ...nodesOf(thing, ownOf(pose, thing), pose.t, own?.swung, carryAt(name, t, (on) => placesOf(on).nodes)), cloths: own?.cloths, model: thing.model }); }
    return found.get(name);
  };
  return { pose, things: new Map(built.things.map(({ name }) => [name, placesOf(name)])) };
}

/**
 * One frame: where every object is, how lit and how much of it is there. `lit` and `shown` hold only what is not as painted;
 * `holes` the ball of nothing in an object, {at, r, wide, glow} in the scene's space, its rim `wide` and as bright as `glow`;
 * `pictured` the name of the picture each picture paint shows. `camera` looks at it in place of the scene's own, and nothing else
 * changes: who looks at the camera still looks at the scene's.
 */
export function drawScene3d(built, t, camera = undefined) {
  const other = camera === undefined ? null : readCamera(camera);
  const at = {}, lit = {}, shown = {}, holes = {}, pictured = {}, { pose, things } = placesAt(built, t);
  for (const o of built.objects) {
    const { nodes, state, cloths, model } = things.get(o.thing), node = nodes[o.node], paint = built.paints[o.paint];
    if (node.show < 0.004) { shown[o.name] = 0; continue; }
    at[o.name] = o.bones ? goneOf(o.bones, o.made, nodes.map((n) => n.m)).map(fine) : o.solid === undefined ? node.m.map(digits) : Array.from(cloths.get(model.solids[o.solid]), digits);
    if (node.show < 1) shown[o.name] = digits(node.show);
    if (paint.lit) lit[o.name] = digits(litBy(paint, state));
    if (paint.picture) pictured[o.name] = pictureAt(paint.picture, state);
    if (node.hole) holes[o.name] = { at: node.hole.at.map(digits), r: digits(node.hole.r), wide: digits(node.hole.wide), glow: o.hole.edge === null ? 0 : digits(litBy(built.paints[o.hole.edge], state)) };
  }
  return { t: pose.t, camera: other ?? focusedAt(built, pose, t, (name) => things.get(name).nodes), eye: other ? eyeOf(other).map(digits) : pose.eye, at, lit, shown, holes, pictured };
}
