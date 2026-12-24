/**
 * A body on arms and legs: where each limb's pieces are, from the acting's numbers and the ground it stands on.
 *
 * A model says where its limbs start and how long they are; the pieces are parts named for what they are ('arm left upper',
 * 'arm left lower', 'hand left', 'leg left upper', 'leg left lower', 'foot left', and the same on the right), each drawn from
 * its own joint at [0, 0, 0] along +y to the next. This moves them. Its left is the viewer's right when it faces the viewer.
 * A body with a `neck` has a part named 'head' that turns there, drawn from the neck's own zero unless it says where it is; its dials move it as they do any part.
 *
 * WHY the feet are not part of the body: a body that breathes, dips as it lands or leans keeps its feet where they stand, and
 * the knees take it up. A body that walks says where each foot is. In the air there is no ground, so the feet hang from the body.
 */
import { NOWHERE, alongFrom, inside, placed, pointIn, wayIn } from './matrix.js';
import { placeOf } from './nodes.js';

const DEG = Math.PI / 180, SIDES = Object.freeze({ left: 1, right: -1 });
const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const plus = (...list) => [0, 1, 2].map((i) => list.reduce((n, [k, v]) => n + k * v[i], 0));

/** Where each arm starts, {left, right}, for a body whose arms are `on` a part: that part took them along as its dials, and those of what it is in, moved it. Null for one whose arms start where it
 *  says. WHY the place and not the turning: a back that leans takes its shoulders with it, and the arms still hang down. */
export const shouldersAt = (body, nodes, state) => (body?.arms?.on ? Object.fromEntries(Object.entries(body.arms.on).map(([side, { node, at }]) => [side, pointIn(placeOf(nodes, node, state), at)])) : null);

/** An arm's two pieces in the body's own space: {elbow, wrist, front} from its angles. `twist` 0 bends the elbow forward, 90 out and up. It starts at `from`, or where the body says. */
export function armAt({ at, long }, side, { raise, out, bend, twist = 0 }, from = null) {
  const s = SIDES[side], sin = (d) => Math.sin(d * DEG), cos = (d) => Math.cos(d * DEG);
  const hang = [0, -cos(raise), sin(raise)], ahead = [0, sin(raise), cos(raise)], aside = [s, 0, 0];
  const upper = plus([cos(out), hang], [sin(out), aside]), away = plus([-sin(out), hang], [cos(out), aside]);
  const flex = plus([cos(twist), ahead], [sin(twist), away]), third = plus([-sin(twist), ahead], [cos(twist), away]);
  const lower = plus([cos(bend), upper], [sin(bend), flex]), shoulder = from ?? [at[0] * s, at[1], at[2]];
  const elbow = plus([1, shoulder], [long[0], upper]), wrist = plus([1, elbow], [long[1], lower]);
  return { shoulder, elbow, wrist, tip: plus([1, wrist], [1, lower]), front: ahead, palm: plus([-cos(twist) * sin(bend), upper], [cos(twist) * cos(bend), flex], [-sin(twist), third]) };
}

/** Where a knee goes between a hip and an ankle, bending towards `front`; a leg that cannot reach is straight. */
export function kneeAt(hip, ankle, [a, b], front) {
  const way = ankle.map((v, i) => v - hip[i]), d = Math.hypot(...way);
  if (d < 1e-9) return [...hip];
  const u = way.map((v) => v / d), along = Math.max(0, Math.min(d, (a * a - b * b + d * d) / (2 * d))), off = d >= a + b ? 0 : Math.sqrt(Math.max(0, a * a - along * along));
  const dot = front.reduce((n, v, i) => n + v * u[i], 0), w = front.map((v, i) => v - dot * u[i]), l = Math.hypot(...w) || 1;
  return hip.map((v, i) => v + u[i] * along + w[i] / l * off);
}

/** A foot rolled up on its toes (`roll` above 0) or back on its heel, about the edge of its sole that stays on the ground: its place in its own standing space. */
function rolled(stands, { down, toe, heel }, roll) {
  const edge = [0, -down, roll > 0 ? toe : -heel];
  return inside(stands, inside(placed(edge, [roll, 0, 0]), placed(edge.map((v) => -v))));
}

/** Where a leg starts in the body's own space, and where its foot stands: {hipIn, stands, roll, ankle}. `roll` is null for a foot that lies flat. */
function standing({ at, foot, long, toes = 8, sole }, side, ground, feet, size) {
  const s = SIDES[side], own = feet?.[side], stands = own ? placed(own.at, [0, own.turn, 0], size) : ground, ankleIn = [foot[0] * s, foot[1], foot[2] + s * 0.02 * long[0]];
  const roll = own?.roll ? rolled(placed(ankleIn, [0, s * toes, 0]), sole, own.roll) : null;
  return { hipIn: [at[0] * s, at[1], at[2]], stands, roll, ankle: pointIn(stands, roll ? roll.slice(9) : ankleIn) };
}

/** How far a body must come down for its legs to reach feet that are not under it, in the scene's units: 0 when they are. WHY: a
 *  wide body that turns on planted feet, or a long step, would else stretch a leg. */
export function sinkOf(body, { root, ground, feet, size }) {
  if (!body?.legs || !feet) return 0;
  const long = (body.legs.long[0] + body.legs.long[1]) * size;
  return Math.max(...['left', 'right'].map((side) => {
    const { hipIn, ankle } = standing(body.legs, side, ground, feet, size), under = standing(body.legs, side, ground, null, size).ankle, hip = pointIn(root, hipIn), off = Math.hypot(ankle[0] - hip[0], ankle[2] - hip[2]);
    // a leg drawn too short for its body reaches as far as it does when that body just stands
    const reach = Math.max(long, Math.hypot(...hip.map((v, i) => v - under[i])));
    return Math.min(long / 2, Math.max(0, hip[1] - ankle[1] - Math.sqrt(Math.max(0, reach ** 2 - off ** 2))));
  }));
}

/**
 * The places of every limb piece in the scene, by the piece's name: {m}. `root` is the body's place, `ground` where it stands
 * (its foot and the way it faces, nothing else), `out` how far its limbs are out (0 folded away … 1), `air` 0 on the ground … 1 off it.
 * `feet` says where each foot stands by itself, {left: {at, turn, roll}, right}, as `ground` says it for both; null when both stand under the body.
 * `shoulders` says where each arm starts (shouldersAt); null when both start where the body says.
 * `head` is how a head on a neck is turned, in degrees; what is given for it is that turn about the neck, in the model's own space.
 */
export function limbsAt(body, { root, ground, arms, out = 1, air = 0, size = 1, feet = null, head = [0, 0, 0], shoulders = null }) {
  const places = body.neck ? { head: inside(placed(body.neck, head), placed(body.neck.map((v) => -v))) } : {}, front = wayIn(root, [0, 0, 1]), k = Math.max(1e-4, out);
  for (const side of ['left', 'right']) {
    const s = SIDES[side];
    if (body.arms) {
      const a = armAt(body.arms, side, arms[side], shoulders?.[side]), fold = (p) => pointIn(root, mix(a.shoulder, p, k)), S = fold(a.shoulder), E = fold(a.elbow), W = fold(a.wrist);
      places[`arm ${side} upper`] = alongFrom(S, E, wayIn(root, a.front), [k * size, k * size, k * size]);
      places[`arm ${side} lower`] = alongFrom(E, W, wayIn(root, a.palm), [k * size, k * size, k * size]);
      places[`hand ${side}`] = alongFrom(W, fold(a.tip), wayIn(root, a.palm), [k * size, k * size, k * size]);
    }
    if (body.legs) {
      const { long, toes = 8 } = body.legs, { hipIn, stands, roll, ankle: stand } = standing(body.legs, side, ground, feet, size), hip = pointIn(root, hipIn), reach = (long[0] + long[1]) * size;
      const hang = pointIn(root, [hipIn[0] + s * 0.12 * long[0], hipIn[1] - (long[0] + long[1]) * 0.9, hipIn[2] + long[0] * (0.28 + 0.12 * s)]);
      const ankle = mix(hip, mix(stand, hang, air), k), way = Math.hypot(...ankle.map((v, i) => v - hip[i])), knee = kneeAt(hip, ankle, long.map((v) => v * size * Math.max(k, way / reach)), front);
      const thigh = Math.hypot(...knee.map((v, i) => v - hip[i])) / (long[0] * size), shin = Math.hypot(...ankle.map((v, i) => v - knee[i])) / (long[1] * size);
      places[`leg ${side} upper`] = alongFrom(hip, knee, front, [k * size, thigh * size, k * size]);
      places[`leg ${side} lower`] = alongFrom(knee, ankle, front, [k * size, shin * size, k * size]);
      // on the ground a foot lies as the ground does; in the air it hangs, toes down
      const flat = inside([...stands.slice(0, 9), ...ankle], roll ? [...roll.slice(0, 9).map((v) => v * k), 0, 0, 0] : placed([0, 0, 0], [0, s * toes, 0], k)), loose = inside([...root.slice(0, 9), ...ankle], placed([0, 0, 0], [32, s * toes, 0], k));
      places[`foot ${side}`] = air <= 0 ? flat : air >= 1 ? loose : inside([...mix(flat.slice(0, 9), loose.slice(0, 9), air), ...ankle], [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);
    }
  }
  return places;
}

export const LIMB = /^(arm|leg) (left|right) (upper|lower)$|^(hand|foot) (left|right)$/;
/** The rig `nodesAt` takes, for a body whose limbs are at `limbs` (limbsAt): the nodes the body moves, by their names. A limb is only
 *  where the body puts it; a head on the neck (model.js · putOnNeck) stays in what it is in, turned about where the neck is in that. */
export const rigOf = (limbs) => (n) => (n.neck ? { turn: inside(n.neck.back, inside(limbs.head, n.neck.from)) } : n.name && LIMB.test(n.name) && limbs[n.name] ? { m: limbs[n.name] } : null);
/** How a body stands while its skin is made, in degrees: arms well out and legs apart, or they would melt into its sides and into each other. */
const MADE = Object.freeze({ arm: Object.freeze({ raise: 0, out: 42, bend: 6 }), leg: 16 });
/** Where a foot stands with its leg swung out by that much, straight as it is. */
function madeFoot({ at, foot }, side) {
  const s = SIDES[side], a = MADE.leg * DEG, across = (foot[0] - at[0]) * s, down = foot[1] - at[1];
  return { at: [across * Math.cos(a) - down * Math.sin(a) * s - across, across * Math.sin(a) * s + down * Math.cos(a) - down, 0], turn: 0, roll: 0 };
}
export const limbsAsMade = (body) => limbsAt(body, { root: NOWHERE, ground: NOWHERE, arms: { left: MADE.arm, right: MADE.arm }, feet: body.legs && { left: madeFoot(body.legs, 'left'), right: madeFoot(body.legs, 'right') } });
