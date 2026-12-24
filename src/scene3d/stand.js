/**
 * How a thing stands: where every part of its model is, given its pose. The planner asks it to rest one thing on another, and the drawing to draw them: one maths, so what is
 * planned to touch is drawn touching.
 */
import { NOWHERE, inside, placed, pointIn } from '../model3d/matrix.js';
import { gestureAt } from '../face/gestures.js';
import { limbsAt, rigOf, shouldersAt, sinkOf } from '../model3d/body.js';
import { readModel, stretchOf } from '../model3d/model.js';
import { nodesAt } from '../model3d/nodes.js';
import { undone } from '../model3d/skin/field.js';

/** A thing as it is drawn: {kind, name, model, scale, stretch}. `kind` is 'cast' or 'props', `models` the specs of the scene, `read` those read already. */
export function drawnOf(kind, thing, models, read = new Map()) {
  const own = Object.hasOwn(models, thing.model), key = thing.model, size = thing.size ?? [thing.height * 0.6, thing.height, thing.height * 0.4];
  if (own && !read.has(key)) read.set(key, readModel(models[key]));
  const model = own ? read.get(key) : readModel(standIn(size, thing.round));
  // a body grows as one; a prop given a size is stretched to it, so what is drawn is what the camera framed
  return { kind, name: thing.name, model, scale: model.unit * (kind === 'cast' ? thing.height / model.size[1] : 1), stretch: kind === 'props' && own ? stretchOf(thing.size, model.size) : [1, 1, 1] };
}

/** A thing nobody drew yet: a block of its size, so a scene can be seen before it has models. */
const standIn = ([w, h, d], round) => ({ paints: { body: { colour: '#8a94a6', rough: 0.6 } }, parts: [round ? { ball: [w / 2, h / 2, d / 2], at: [0, h / 2, 0], paint: 'body' } : { box: [w, h, d], round: Math.min(w, h, d) * 0.12, at: [0, h / 2, 0], paint: 'body' }] });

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
  const limbs = body ? limbsAt(body, { root, ground, arms: pose.arms, out, air: pose.air, size: scale, feet: pose.feet, head: turned, shoulders: shouldersAt(body, model.nodes, state) }) : null;
  return { nodes: nodesAt(model.nodes, root, state, limbs && rigOf(limbs), swung), state };
}

/** How big a prop is drawn: never nothing, or it could not be turned. */
export const sizeOf = (scale, pose) => scale * Math.max(1e-4, pose.scale);
/** How a figure stands that is a thing and not somebody, in its model's own space: {rig, hands}, as one of the cast does when nothing is asked of it. WHY: a limb is only where a
 *  body puts it (model3d/body.js), so one that no body placed would lie in a heap with the others. */
function figureOf({ body, nodes }, state) {
  const arms = gestureAt([], 0, body.arms?.rest), hands = { 'hand left': arms.left.open, 'hand right': arms.right.open };
  return { hands, rig: rigOf(limbsAt(body, { root: NOWHERE, ground: NOWHERE, arms, out: body.folds ? state[body.folds] : 1, shoulders: shouldersAt(body, nodes, { ...state, ...hands }) })) };
}
function propNodes({ model, scale, stretch }, pose, t, swung = null) {
  // stretched first and tipped after, about the middle it then has: the other way round, a tipped prop would lean out of square
  const pivot = model.pivot.map((v, i) => v * stretch[i]), lean = leaning(pose), tipped = placed(pivot, [pose.tilt + lean.ahead, 0, -lean.aside]);
  const root = inside(placed(pose.at, [0, pose.turn, 0], sizeOf(scale, pose)), inside(tipped, placed(pivot.map((v) => -v), [0, 0, 0], stretch)));
  // what has eyes has them open: nobody shuts a thing's
  const state = { ...pose.dials, time: t, lids: 1, shown: pose.scale > 0.001 ? 1 : 0, glow: pose.glow }, figure = model.body && figureOf(model, state);
  if (!figure) return { nodes: nodesAt(model.nodes, root, state, null, swung), state };
  const own = { ...state, ...figure.hands }, rig = (n) => { const put = figure.rig(n); return put?.m ? { m: inside(root, put.m) } : put; };
  return { nodes: nodesAt(model.nodes, root, own, rig, swung), state: own };
}

/** A node taken along by what it is on: `by` takes all of it from where it would be to where it is. */
const taken = (by, node) => ({ ...node, m: inside(by, node.m), hole: node.hole && { ...node.hole, at: pointIn(by, node.hole.at) } });
/** Every node of a thing whose pose at t is `own` (pose.js), and its dials with what every body has: {nodes: [{m, show, hole}], state}. `swung` turns its loose parts, and `carry` is what takes it
 *  along when it is on another (ride.js), null when it is not. */
export function nodesOf(thing, own, t, swung = null, carry = null) {
  const back = carry && swung && undone(carry), loose = back ? (i, would) => inside(back, swung(i, inside(carry, would))) : swung;
  const { nodes, state } = thing.kind === 'cast' ? castNodes(thing, { ...own, t }, loose) : propNodes(thing, own, t, loose);
  return { nodes: carry ? nodes.map((n) => taken(carry, n)) : nodes, state };
}

const FORWARD = Object.freeze({ yaw: 0, pitch: 0, roll: 0 });
/** A thing standing still at a place, nothing of its own acting: the pose nodesOf takes. What rests on a body rests on it as it stands so, and goes with it from there. */
export function stillOf({ kind, model }, { at, turn, tilt, dials }) {
  const same = { at, turn, tilt, lean: [0, 0], dials };
  if (kind === 'props') return { ...same, scale: 1, glow: 0 };
  return { ...same, ground: at, air: 0, sway: 0, squash: 1, breath: 0, head: FORWARD, eyes: FORWARD, lids: 1, smile: 0, mouth: { open: 0 }, arms: gestureAt([], 0, model.body?.arms?.rest), feet: null };
}
