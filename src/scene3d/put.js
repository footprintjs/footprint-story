/**
 * Putting things where words say: which numbers a place in words (spot.js) comes to at a moment, and what goes along with what from then on.
 *
 * WHY it asks for tracks: "on the books" when a phone gets there is where the books are by then, so the books' own moves are planned first; and what those stand on before them. Things
 * told from each other in a ring have no first one, and are refused.
 */
import { undone } from '../model3d/skin/field.js';
import { LIMB } from '../model3d/body.js';
import { nearOf } from './spot.js';
import { restOf } from './rest.js';
import { carryIn, takenBy } from './ride.js';
import { drawnOf } from './stand.js';
import { dialAt, placeAt, tiltAt, turnAt } from './tracks.js';

const named = (name) => JSON.stringify(name);

/** The dials of a thing at t. */
export const dialsAt = (track, t) => Object.fromEntries(Object.keys(track.dials).map((d) => [d, dialAt(track, d, t)]));

/** The node that moves a part: the part's own, or the nearest it is in that anything turns. WHY: what stands on two parts of a table that never part stands on one thing. */
function moverOf({ nodes, body }, i) {
  const rests = (n) => (n.m || !n.moves.length) && !n.loose && !n.neck && !(body && n.name && LIMB.test(n.name));
  while (nodes[i].parent >= 0 && rests(nodes[i])) i = nodes[i].parent;
  return i;
}
/** What a planner has to know of a thing to say where one of its nodes is: what it tips about, how big it is, and the nodes that one is in. */
function baseOf({ model, scale, stretch }, i) {
  const by = [];
  for (let k = i; k >= 0; k = model.nodes[k].parent) by.unshift(model.nodes[k]);
  return { pivot: model.pivot.map((v, r) => v * scale * stretch[r]), grow: stretch.map((v) => v * scale), by };
}

/**
 * A scene's places in words, for its planner. `tracks` are those planned so far, by name, and `plan(name)` plans one more: false when that one waits for the one that asks.
 *
 *   put(who, spot, t, stands) → {at, turn, tilt, turned, tipped, ride, on, part, side}, or null when it cannot be, which is said
 *
 * `ride` is {on, node, hold, turned, base} for what it stands on, null on the ground; `stands` as rest.js takes it. `keeps` is told who stands on what, for what comes beside them.
 */
export function placesIn({ cast, props }, models, tracks, plan, say) {
  const read = new Map(), drawn = new Map(), stood = new Map(), kinds = new Map([...cast.map((c) => [c.name, ['cast', c]]), ...props.map((p) => [p.name, ['props', p]])]);
  const drawnAs = (name) => { if (!drawn.has(name)) drawn.set(name, drawnOf(...kinds.get(name), models, read)); return drawn.get(name); };
  const list = (name) => { if (!stood.has(name)) stood.set(name, []); return stood.get(name); };
  /** A thing keeps to a place from t on; `on` null for nothing: it has left, or stands on the ground. */
  const keeps = (name, t, { on, part = null, side = null }) => { stood.set(name, [...list(name).filter((x) => x.at < t), { at: t, on, part, side }]); };
  /** A thing at t, standing still, taken along by what it is on. */
  const seenAt = (name, t) => {
    const track = tracks[name], own = { at: placeAt(track, t).at, turn: turnAt(track, t), tilt: tiltAt(track, t), dials: dialsAt(track, t) }, carry = carryIn(tracks, name, t, true);
    return { name, thing: drawnAs(name), own, carry, ...(carry ? takenBy(carry, own) : { at: own.at, turn: own.turn }) };
  };
  const put = (who, spot, t, stands) => {
    const near = nearOf(spot), key = `${spot.told}.${spot.on === undefined ? 'beside' : 'on'}`;
    if (!plan(near)) return say(key, `goes round in a ring: where ${named(near)} is waits for where ${named(who)} is`);
    const base = seenAt(near, t);
    if (spot.beside !== undefined) {
      const under = list(near).filter((x) => x.at <= t).at(-1) ?? { on: null };
      if (under.on !== null && under.side !== 'top') return say(key, `is ${named(near)}, which is on the ${under.side} of ${named(under.on)}: there is nothing beside it to stand on. Say {on: ${named(under.on)}, side: '${under.side}', off: […]}`);
      base.under = under.on === null ? null : { ...seenAt(under.on, t), part: under.part };
    }
    const rest = restOf(drawnAs(who), stands, base, spot, t);
    if (rest.why) return say(spot.told, rest.why);
    const { at, turn, tilt, hold, turned = 0, tipped = 0 } = rest, seat = rest.node === null ? null : spot.beside === undefined ? base : base.under;
    if (!seat) return { at, turn, tilt, turned, tipped, ride: null, on: null, part: null, side: null };
    const node = moverOf(seat.thing.model, rest.node);
    return { at, turn, tilt, turned, tipped, ride: { on: seat.name, node, hold, turned, base: baseOf(seat.thing, node) }, on: seat.name, part: spot.beside === undefined ? spot.part : base.under.part, side: spot.beside === undefined ? spot.side : 'top' };
  };
  return { put, keeps };
}

/** A place in the scene as a thing's own tracks say it, while it is taken along by `carry`. */
export const ownPlace = (carry, place) => { const back = carry && undone(carry); return back ? takenBy(back, place) : place; };
