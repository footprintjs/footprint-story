/**
 * What stands on a thing goes with it: a phone on books that are carried off, a hat on a head that nods, a cup in a drawer that opens.
 *
 * Its own tracks are planned as though what it is on had stood still since it got there. A ride is how far that has gone since, turned and moved: twelve numbers
 * over all of it, worked out when asked. So its own hops, turns and steps are as they always are, on a deck as on the ground.
 *
 *   {on, node, at, from, until, hold, turned, base, left}
 *
 * `at` is when it is there and `from` when it begins to go along; `until` when it leaves, null when it never does; `hold` where they touch, as it got there; `turned` how the thing
 * under it faced then, which its own turn is told from (act.js says what to turn to). `base` is what a planner has to know of that thing, which has no drawing: {pivot, grow, by}. `left` is
 * where it was as it left, in its own places before and in the scene's after.
 */
import { shortestTurn } from '../geom/angles.js';
import { NOWHERE, alongFrom, inside, placed, pointIn, wayIn } from '../model3d/matrix.js';
import { nodeAt } from '../model3d/nodes.js';
import { undone } from '../model3d/skin/field.js';
import { minJerk } from '../timing/minJerk.js';
import { MOVES_3D, dialAt, placeAt, tiltAt, turnAt } from './tracks.js';

const DEG = Math.PI / 180;

/** A place's turn and where it is, without how big it is: twelve numbers. */
const firm = (m) => { const at = [m[9], m[10], m[11]]; return alongFrom(at, at.map((v, i) => v + m[3 + i]), [m[6], m[7], m[8]]); };
/** What takes a thing that touches `was` at `hold` to where that point of it is `now`. */
export function gone(was, now, hold) {
  const back = undone(was), to = back ? pointIn(now, pointIn(back, hold)) : hold.map((v, i) => v + now[9 + i] - was[9 + i]), turn = inside(firm(now), undone(firm(was))), from = pointIn(turn, hold);
  return [...turn.slice(0, 9), ...to.map((v, i) => turn[9 + i] + v - from[i])];
}
/** A share of a move that keeps its shape: that much of its turn, about its own axis, and of the way a point goes. */
function shareOf(m, k, about) {
  const c = Math.max(-1, Math.min(1, (m[0] + m[4] + m[8] - 1) / 2)), angle = Math.acos(c), axis = [m[5] - m[7], m[6] - m[2], m[1] - m[3]], l = Math.hypot(...axis), to = pointIn(m, about), at = about.map((v, i) => v + (to[i] - v) * k);
  if (l < 1e-9) return [...NOWHERE.slice(0, 9), ...at.map((v, i) => v - about[i])];
  const [x, y, z] = axis.map((v) => v / l), s = Math.sin(angle * k), o = Math.cos(angle * k), u = 1 - o;
  const turn = [o + x * x * u, y * x * u + z * s, z * x * u - y * s, x * y * u - z * s, o + y * y * u, z * y * u + x * s, x * z * u + y * s, y * z * u - x * s, o + z * z * u, 0, 0, 0], from = pointIn(turn, about);
  return [...turn.slice(0, 9), ...at.map((v, i) => v - from[i])];
}

const stood = ({ at, turn }) => placed(at, [0, turn, 0]);
/** What takes a thing's own places from before it left a ride to after: the scene's again. */
const wayOff = ({ left }) => inside(stood(left.to), undone(stood(left.from)));

/** Where a thing touches what it is on at t, as that stood when it got there: its own steps over it are counted. WHY: on a cushion that swells, each place of it goes its own way. */
const touches = (track, { at, hold }, t) => { if (t <= at) return hold; const [now, was] = [t, at].map((x) => placeAt(track, x).ground); return hold.map((v, i) => v + now[i] - was[i]); };

/** What takes a thing along at t, twelve numbers over all of it, or null when it is on nothing that has gone anywhere. `seatOf(ride, t)` is where what it is on is at t, and with no t
 *  as it stood when the thing got there. */
export function carryOf(track, t, seatOf) {
  let by = null;
  /** How far a ride has taken it by a moment: a share of it while it is still on its way there. */
  const goneBy = (ride, when) => { const m = gone(seatOf(ride), seatOf(ride, when), touches(track, ride, when)); return when < ride.at ? shareOf(m, minJerk((when - ride.from) / (ride.at - ride.from)), placeAt(track, when).at) : m; };
  for (const ride of track.rides ?? []) {
    if (t < ride.from || (ride.until !== null && t >= ride.until + MOVES_3D.gather)) continue;
    // as it leaves, what is left of how it was tipped, and of what a planner could not know, is let go of softly
    const m = ride.until === null || t < ride.until ? goneBy(ride, t) : shareOf(inside(goneBy(ride, ride.until), undone(wayOff(ride))), 1 - minJerk((t - ride.until) / MOVES_3D.gather), ride.left.to.at);
    by = by ? inside(m, by) : m;
  }
  return by;
}

/** Where what a ride is on is, as its planner knows it: its own tracks, and the dials that move the part. `still` leaves out how it leans as it goes; `known` is carryIn's. */
export function seatIn(moves, still = false, known = new Map()) {
  return function seatOf({ on, base, at }, t) {
    const calm = still || t === undefined, when = t ?? at, track = moves[on], { at: foot, lean } = placeAt(track, when), turn = turnAt(track, when), c = Math.cos(turn * DEG), s = Math.sin(turn * DEG), [x, z] = calm ? [0, 0] : lean;
    const root = inside(placed(foot, [0, turn, 0]), inside(placed(base.pivot, [tiltAt(track, when) + x * s + z * c, 0, z * s - x * c]), placed(base.pivot.map((v) => -v), [0, 0, 0], base.grow)));
    const state = { time: when, ...Object.fromEntries(Object.keys(track.dials).map((d) => [d, dialAt(track, d, when)])) }, own = base.by.reduce((m, node) => inside(m, nodeAt(node, state).m), root), carry = carryIn(moves, on, when, calm, known);
    return carry ? inside(carry, own) : own;
  };
}
/**
 * What takes a thing along at t, as its planner knows it; `still` as though nothing leant as it went. A body's own acting is not in it: a hat goes with the body here, and with the nod
 * of its head where it is drawn.
 *
 * WHY `known`, what one asking has worked out already: each thing asks what it is on where that was and where it is, and so does that one. Asked anew each time, a pile twice as high
 * would be not twice the work but its square, and sixty plates would never be done.
 */
export function carryIn(moves, name, t, still = false, known = new Map()) {
  if (!moves?.[name]?.rides?.length) return null;
  const key = `${still ? 'still' : 'as it goes'} ${t} ${name}`;
  if (!known.has(key)) known.set(key, carryOf(moves[name], t, seatIn(moves, still, known)));
  return known.get(key);
}

/** How a thing stands in the scene when it is taken along: {at, turn, tilt}, as near as a turn and a tilt can say it. */
export function takenBy(carry, { at, turn, tilt }) {
  const [x, y, z] = wayIn(carry, [Math.sin(turn * DEG), 0, Math.cos(turn * DEG)]), level = Math.hypot(x, z);
  return { at: pointIn(carry, at), turn: level > 1e-6 ? turn + shortestTurn(turn * DEG, Math.atan2(x, z)) / DEG : turn, tilt: tilt - Math.asin(Math.max(-1, Math.min(1, y))) / DEG };
}

/** The ride a thing is on at t; null when it is on none, or on its way to one. */
export const rideAt = (track, t) => track.rides?.filter((r) => r.at <= t && (r.until === null || t < r.until)).at(-1) ?? null;

/** A foot planted before its body left a ride, where it is in the scene again: its place and turn at t, told when its last change began. */
export function offRides(track, began, t, foot) {
  for (const ride of track.rides ?? []) if (ride.until !== null && ride.until > began && ride.until <= t) { const by = wayOff(ride); foot = { ...foot, at: pointIn(by, foot.at), turn: foot.turn + ride.left.to.turn - ride.left.from.turn }; }
  return foot;
}
