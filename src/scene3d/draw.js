/**
 * What a renderer draws: the scene's shapes once, and for each moment only what moved.
 *
 *   buildScene3d(plan, models)  → { frame, look, paints, objects, … }                          once
 *   drawScene3d(built, t)       → { t, camera, eye, at: {object: [12 numbers]}, lit, shown }    each frame
 *
 * An object is every solid of one paint on one node: a renderer makes a mesh of it and never opens it again. WHY the whole
 * of a pose is worked out here: a knee, a blink or a drawer is the same maths whoever draws it, so a renderer is told where
 * things are and never why, and two of them agree.
 */
import { deepFreeze } from '../shot/fields.js';
import { readModel, stretchOf } from '../model3d/model.js';
import { inside, placed } from '../model3d/matrix.js';
import { nodesAt } from '../model3d/nodes.js';
import { limbsAt, sinkOf } from '../model3d/body.js';
import { poseAt } from './pose.js';

const LIMB = /^(arm|leg) (left|right) (upper|lower)$|^(hand|foot) (left|right)$/;
const digits = (v) => Math.round(v * 1e5) / 1e5 + 0;

/** A thing nobody drew yet: a block of its size, so a scene can be seen before it has models. */
const standIn = ([w, h, d], round) => ({ paints: { body: { colour: '#8a94a6', rough: 0.6 } }, parts: [round ? { ball: [w / 2, h / 2, d / 2], at: [0, h / 2, 0], paint: 'body' } : { box: [w, h, d], round: Math.min(w, h, d) * 0.12, at: [0, h / 2, 0], paint: 'body' }] });

/** The scene's shapes: every thing's model built and sorted into objects. `models` are the specs the scene was planned with. */
export function buildScene3d(given, models = {}) {
  if (given?.version !== 1 || !given.camera) throw new TypeError('buildScene3d takes a plan from planScene3d');
  // a plan kept as JSON is the caller's own to edit: what is built holds a copy
  const plan = Object.isFrozen(given) ? given : structuredClone(given);
  const read = new Map(), things = [], paints = {}, objects = [];
  const modelOf = (thing, size) => {
    const key = Object.hasOwn(models, thing.model) ? thing.model : null;
    if (key === null) return readModel(standIn(size, thing.round));
    if (!read.has(key)) read.set(key, readModel(models[key]));
    return read.get(key);
  };
  for (const [kind, list] of [['cast', plan.cast], ['props', plan.props]]) for (const thing of list) {
    const size = thing.size ?? [thing.height * 0.6, thing.height, thing.height * 0.4], model = modelOf(thing, size), byKey = new Map();
    for (const s of model.solids) {
      const paint = `${thing.model}/${s.paint}`, part = model.nodes[s.node].name, key = `${thing.name}/${s.node}${part ? ` ${part}` : ''}/${s.paint}`;
      const own = Object.hasOwn(thing.colours, s.paint) ? { ...model.paints[s.paint], colour: thing.colours[s.paint] } : model.paints[s.paint], name = own === model.paints[s.paint] ? paint : `${thing.name}:${paint}`;
      paints[name] ??= own;
      if (!byKey.has(key)) byKey.set(key, { name: key, thing: thing.name, node: s.node, paint: name, solids: [] });
      const { node, paint: _, ...solid } = s;
      byKey.get(key).solids.push(solid);
    }
    // a body grows as one; a prop given a size is stretched to it, so what is drawn is what the camera framed
    const stretch = kind === 'props' && Object.hasOwn(models, thing.model) ? stretchOf(thing.size, model.size) : [1, 1, 1];
    things.push({ kind, name: thing.name, model, scale: model.unit * (kind === 'cast' ? thing.height / model.size[1] : 1), stretch });
    objects.push(...byKey.values());
  }
  return deepFreeze({ version: 1, seconds: plan.seconds, fps: plan.fps, frame: plan.frame, look: plan.look, plan, things, paints, objects });
}

/** How far a thing leans the way it faces and to its own side, in degrees: `lean` is toward the scene's +x and +z, however it is turned. */
function leaning({ lean: [x, z], turn }) { const c = Math.cos(turn * Math.PI / 180), s = Math.sin(turn * Math.PI / 180); return { ahead: x * s + z * c, aside: x * c - z * s }; }

const looking = (pose) => ({ 'look x': Math.max(-1, Math.min(1, (pose.eyes.yaw + pose.head.yaw * 0.5) / 30)), 'look y': Math.max(-1, Math.min(1, (pose.eyes.pitch + pose.head.pitch * 0.5) / 20)) });

/** One of the cast's nodes: its body placed, its limbs moved, its face's dials turned. */
function castNodes({ model, scale }, pose) {
  const { body, looks, pivot } = model, legs = Boolean(body?.legs), drop = legs ? (pose.squash - 1) * model.size[1] / model.unit : 0, breath = legs ? pose.breath * model.size[1] / model.unit * 0.008 : 0, lean = leaning(pose);
  const ground = placed(pose.at, [0, pose.turn, 0], scale), nod = pose.head.pitch * looks, stand = placed(pose.at, [0, pose.turn + pose.head.yaw * looks, 0], legs ? scale : [scale / Math.sqrt(pose.squash), scale * pose.squash, scale / Math.sqrt(pose.squash)]);
  const held = inside(inside(stand, placed([pivot[0], pivot[1] + drop + breath, pivot[2]], [pose.tilt + lean.ahead - nod, 0, -lean.aside + pose.sway + pose.head.roll * looks])), placed(pivot.map((v) => -v)));
  // a body in the air, or with its legs away, has nothing to reach the ground with
  const out = body?.folds ? pose.dials[body.folds] : 1, sink = (1 - pose.air) * Math.max(0, Math.min(1, out)) * sinkOf(body, { root: held, ground, feet: pose.feet, size: scale }), root = sink ? held.map((v, i) => (i === 10 ? v - sink : v)) : held;
  const state = { ...pose.dials, time: pose.t, shown: 1, talk: pose.mouth.open, lids: pose.lids, smile: Math.max(0, pose.smile), ...looking(pose), 'hand left': pose.arms.left.open, 'hand right': pose.arms.right.open };
  const limbs = body ? limbsAt(body, { root, ground, arms: pose.arms, out, air: pose.air, size: scale, feet: pose.feet }) : null;
  return { nodes: nodesAt(model.nodes, root, state, limbs && ((n) => (n.name && LIMB.test(n.name) && limbs[n.name] ? { m: limbs[n.name] } : null))), state };
}

function propNodes({ model, scale, stretch }, pose, t) {
  // stretched first and tipped after, about the middle it then has: the other way round, a tipped prop would lean out of square
  const pivot = model.pivot.map((v, i) => v * stretch[i]), lean = leaning(pose), tipped = placed(pivot, [pose.tilt + lean.ahead, 0, -lean.aside]);
  const root = inside(placed(pose.at, [0, pose.turn, 0], scale * Math.max(1e-4, pose.scale)), inside(tipped, placed(pivot.map((v) => -v), [0, 0, 0], stretch)));
  const state = { ...pose.dials, time: t, shown: pose.scale > 0.001 ? 1 : 0, glow: pose.glow };
  return { nodes: nodesAt(model.nodes, root, state), state };
}

/** One frame: where every object is, how lit and how much of it is there. `lit` and `shown` hold only what is not as painted. */
export function drawScene3d(built, t) {
  const pose = poseAt(built.plan, t), at = {}, lit = {}, shown = {}, things = new Map();
  for (const thing of built.things) things.set(thing.name, thing.kind === 'cast' ? castNodes(thing, { ...pose.cast[thing.name], t: pose.t }) : propNodes(thing, pose.props[thing.name], pose.t));
  for (const o of built.objects) {
    const { nodes, state } = things.get(o.thing), node = nodes[o.node], paint = built.paints[o.paint];
    if (node.show < 0.004) { shown[o.name] = 0; continue; }
    at[o.name] = node.m.map(digits);
    if (node.show < 1) shown[o.name] = digits(node.show);
    if (paint.lit) lit[o.name] = digits(Math.max(0, paint.glow + Object.entries(paint.lit).reduce((n, [dial, k]) => n + k * (state[dial] ?? 0), 0)));
  }
  return { t: pose.t, camera: pose.camera, eye: pose.eye, at, lit, shown };
}
