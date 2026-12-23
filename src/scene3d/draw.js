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
import { readModel, stretchOf } from '../model3d/model.js';
import { NOWHERE, inside, placed } from '../model3d/matrix.js';
import { broughtOut, nodesAt } from '../model3d/nodes.js';
import { limbsAsMade, limbsAt, rigOf, sinkOf } from '../model3d/body.js';
import { SOFT_LIMITS } from '../model3d/softParts.js';
import { boxOf, goneOf, isFirm, madeAt, skinOf, standing } from '../model3d/skin/skin.js';
import { eyeOf, poseAt } from './pose.js';
import { softOf } from './softly.js';

const digits = (v) => Math.round(v * 1e5) / 1e5 + 0, fine = (v) => Math.round(v * 1e7) / 1e7 + 0;

/** A thing nobody drew yet: a block of its size, so a scene can be seen before it has models. */
const standIn = ([w, h, d], round) => ({ paints: { body: { colour: '#8a94a6', rough: 0.6 } }, parts: [round ? { ball: [w / 2, h / 2, d / 2], at: [0, h / 2, 0], paint: 'body' } : { box: [w, h, d], round: Math.min(w, h, d) * 0.12, at: [0, h / 2, 0], paint: 'body' }] });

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
  const modelOf = (thing, size) => {
    const key = Object.hasOwn(models, thing.model) ? thing.model : null;
    if (key === null) return readModel(standIn(size, thing.round));
    if (!read.has(key)) read.set(key, readModel(models[key]));
    return read.get(key);
  };
  for (const [kind, list] of [['cast', plan.cast], ['props', plan.props]]) for (const thing of list) {
    const size = thing.size ?? [thing.height * 0.6, thing.height, thing.height * 0.4], model = modelOf(thing, size), byKey = new Map();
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
    // a body grows as one; a prop given a size is stretched to it, so what is drawn is what the camera framed
    const stretch = kind === 'props' && Object.hasOwn(models, thing.model) ? stretchOf(thing.size, model.size) : [1, 1, 1];
    things.push({ kind, name: thing.name, model, scale: model.unit * (kind === 'cast' ? thing.height / model.size[1] : 1), stretch });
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

/** How far a thing leans the way it faces and to its own side, in degrees: `lean` is toward the scene's +x and +z, however it is turned. */
function leaning({ lean: [x, z], turn }) { const c = Math.cos(turn * Math.PI / 180), s = Math.sin(turn * Math.PI / 180); return { ahead: x * s + z * c, aside: x * c - z * s }; }

const looking = (pose) => ({ 'look x': Math.max(-1, Math.min(1, (pose.eyes.yaw + pose.head.yaw * 0.5) / 30)), 'look y': Math.max(-1, Math.min(1, (pose.eyes.pitch + pose.head.pitch * 0.5) / 20)) });

/** One of the cast's nodes: its body placed, its limbs moved, its face's dials turned. */
function castNodes({ model, scale }, pose, swung = null) {
  const { body, looks, pivot } = model, legs = Boolean(body?.legs), drop = legs ? (pose.squash - 1) * model.size[1] / model.unit : 0, breath = legs ? pose.breath * model.size[1] / model.unit * 0.008 : 0, lean = leaning(pose);
  const ground = placed(pose.at, [0, pose.turn, 0], scale), nod = pose.head.pitch * looks, stand = placed(pose.at, [0, pose.turn + pose.head.yaw * looks, 0], legs ? scale : [scale / Math.sqrt(pose.squash), scale * pose.squash, scale / Math.sqrt(pose.squash)]);
  const held = inside(inside(stand, placed([pivot[0], pivot[1] + drop + breath, pivot[2]], [pose.tilt + lean.ahead - nod, 0, -lean.aside + pose.sway + pose.head.roll * looks])), placed(pivot.map((v) => -v)));
  // a body in the air, or with its legs away, has nothing to reach the ground with
  const out = body?.folds ? pose.dials[body.folds] : 1, sink = (1 - pose.air) * Math.max(0, Math.min(1, out)) * sinkOf(body, { root: held, ground, feet: pose.feet, size: scale }), root = sink ? held.map((v, i) => (i === 10 ? v - sink : v)) : held;
  const state = { ...pose.dials, time: pose.t, shown: 1, talk: pose.mouth.open, lids: pose.lids, smile: Math.max(0, pose.smile), ...looking(pose), 'hand left': pose.arms.left.open, 'hand right': pose.arms.right.open };
  const turned = [-pose.head.pitch, pose.head.yaw, pose.head.roll].map((v) => v * (1 - looks));
  const limbs = body ? limbsAt(body, { root, ground, arms: pose.arms, out, air: pose.air, size: scale, feet: pose.feet, head: turned }) : null;
  return { nodes: nodesAt(model.nodes, root, state, limbs && rigOf(limbs), swung), state };
}

/** How big a prop is drawn: never nothing, or it could not be turned. */
const sizeOf = (scale, pose) => scale * Math.max(1e-4, pose.scale);
function propNodes({ model, scale, stretch }, pose, t, swung = null) {
  // stretched first and tipped after, about the middle it then has: the other way round, a tipped prop would lean out of square
  const pivot = model.pivot.map((v, i) => v * stretch[i]), lean = leaning(pose), tipped = placed(pivot, [pose.tilt + lean.ahead, 0, -lean.aside]);
  const root = inside(placed(pose.at, [0, pose.turn, 0], sizeOf(scale, pose)), inside(tipped, placed(pivot.map((v) => -v), [0, 0, 0], stretch)));
  const state = { ...pose.dials, time: t, shown: pose.scale > 0.001 ? 1 : 0, glow: pose.glow };
  return { nodes: nodesAt(model.nodes, root, state, null, swung), state };
}

const nodesOf = (thing, pose, swung = null) => (thing.kind === 'cast' ? castNodes(thing, { ...pose.cast[thing.name], t: pose.t }, swung) : propNodes(thing, pose.props[thing.name], pose.t, swung));
/** A thing's dials as the scene begins. WHY not as its model rests: a scene may begin with shut what rests open. */
const beginsAs = (thing, plan) => poseAt(plan, 0)[thing.kind][thing.name].dials;
/** A thing at t as softly.js asks for it. While it settles, before the film begins, a prop that is not there yet stands as it will;
 *  with `least`, each part of it that begins at less than that share of the most its dials make it is at its most (nodes.js · broughtOut). */
function standsAt(whole, plan, t, settling, least) {
  const thing = least ? { ...whole, model: { ...whole.model, nodes: broughtOut(whole.model.nodes, beginsAs(whole, plan), least) } } : whole;
  const pose = poseAt(plan, t), cast = thing.kind === 'cast', was = pose[thing.kind][thing.name], own = settling && !cast && was.scale <= 0.001 ? { ...was, scale: 1 } : was;
  return { root: { at: own.at, by: cast ? thing.scale : sizeOf(thing.scale, own) }, places: (swung) => nodesOf(thing, { ...pose, [thing.kind]: { ...pose[thing.kind], [thing.name]: own } }, swung).nodes.map((n) => n.m) };
}
/** What is loose in each built scene, worked out as far as it has been asked for. Beside the scene and not in it: a built scene is frozen. */
const SOFT = new WeakMap();
function softIn(built) {
  if (!SOFT.has(built)) SOFT.set(built, new Map(built.things.map((thing) => [thing.name, softOf({ ...thing, begins: beginsAs(thing, built.plan) }, (...at) => standsAt(thing, built.plan, ...at))])));
  return SOFT.get(built);
}

/** How bright a paint is with its dials as they are. */
const litBy = (paint, state) => Math.max(0, paint.glow + Object.entries(paint.lit ?? {}).reduce((n, [dial, k]) => n + k * (state[dial] ?? 0), 0));
/** How far under its step a dial may be and have come to it. WHY: a pose's numbers are rounded to 1e-4 (pose.js), so the frame at 2/24 s says 0.0833. */
const NEARLY = 5.001e-5;
/** The picture a paint has come to: time goes round and round them, any other dial stops at the last. */
function pictureAt({ of, by, rate }, state) { const i = Math.floor(((state[by] ?? 0) + NEARLY) * rate), n = of.length; return of[by === 'time' ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i))]; }

/** Where every node of every thing is at t: {pose, things: Map of name → {nodes, state, cloths, model}}. */
export function placesAt(built, t) {
  const pose = poseAt(built.plan, t), soft = softIn(built), things = new Map();
  for (const thing of built.things) { const own = soft.get(thing.name)?.(pose.t); things.set(thing.name, { ...nodesOf(thing, pose, own?.swung), cloths: own?.cloths, model: thing.model }); }
  return { pose, things };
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
  return { t: pose.t, camera: other ?? pose.camera, eye: other ? eyeOf(other).map(digits) : pose.eye, at, lit, shown, holes, pictured };
}
