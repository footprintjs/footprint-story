/**
 * The scene as the camera knows it at a moment: the cast as balls, their faces as smaller ones, a prop as a card or a ball.
 *
 * WHY so plain: the camera needs how big a thing is and where, not its mesh, so a scene is planned and checked with no
 * renderer at all. A box prop is its front, w by h, whose back is fine to see; `round: true` makes it a ball. So does a shot
 * on it alone when it lies flat: framed by a front that is hardly there, the camera would stand inside it.
 */
import { pointIn, placed } from '../model3d/matrix.js';
import { carryIn, takenBy } from './ride.js';
import { placeAt, shownAt, tiltAt, turnAt } from './tracks.js';

/** What is lower than this share of its width and of its depth lies flat: a rug, a closed book. Ours. */
const LIES = 0.25;
const DEG = Math.PI / 180, FACE = '.face', HIDDEN = 0.02;
/** A cast member's face, by name; whose face a name is; and a thing's own name, a face's being its body's. */
export const faceName = (name) => `${name}${FACE}`;
export const isFace = (name) => name.endsWith(FACE);
export const bodyOf = (name) => (isFace(name) ? name.slice(0, -FACE.length) : name);
/** Whether a thing is on screen at t. */
export const isThere = (track, t) => shownAt(track, t) >= HIDDEN;
/** For how many seconds it is, from one moment to another: only a change of its own can bring it or take it, so it is asked once between each two. */
export function thereFor(track, from, to) {
  const turns = [from, ...track.shows.flatMap((m) => [m.at, m.at + m.seconds]).filter((t) => t > from && t < to).sort((a, b) => a - b), to];
  return turns.slice(1).reduce((n, t, i) => (isThere(track, (turns[i] + t) / 2) ? n + t - turns[i] : n), 0);
}

/** How a thing stands in the scene at t: {at, turn, tilt}, in degrees; as the scene begins when there are no moves yet. What is taken along by what it is on has `own` too, how it
 *  stands in its own tracks, and `carry`, what takes it from there (ride.js). */
export function standsAt(thing, moves, t) {
  const track = moves?.[thing.name];
  if (!track) return thing;
  const own = { at: placeAt(track, t).at, turn: turnAt(track, t), tilt: tiltAt(track, t) }, carry = carryIn(moves, thing.name, t);
  return carry ? { ...takenBy(carry, own), own, carry } : own;
}
/** Where a point of a thing's own space is in the scene: tipped about its pivot, turned, put where it stands and taken along, as it is drawn (draw.js). */
function pointOn({ pivot }, stands, point) {
  const { at, turn, tilt } = stands.own ?? stands, p = pointIn(placed(at, [0, turn, 0]), tilt ? pointIn(placed(pivot, [tilt, 0, 0]), point.map((v, i) => v - pivot[i])) : point);
  return stands.carry ? pointIn(stands.carry, p) : p;
}
/** Where the middle of a thing is, however it stands; and the middle of a head. */
export const middleOf = (thing, stands) => pointOn(thing, stands, thing.middle ?? [0, thing.height / 2, 0]);
export const headOf = (c, stands) => pointOn(c, stands, [0, c.height * c.head.at, 0]);

/** Where what a camera follows is, its hops left out so that the picture does not hop: a thing on the ground, or a face, which goes where its body tips it. */
export function wayOf({ cast, moves }, name, t) {
  const body = bodyOf(name), { way } = placeAt(moves[body], t), carry = carryIn(moves, body, t);
  if (!isFace(name)) return carry ? pointIn(carry, way) : way;
  const c = cast.find((x) => x.name === body), stands = standsAt(c, moves, t);
  return headOf(c, { ...stands, own: { ...(stands.own ?? stands), at: way } });
}

/** The one prop a shot is on, when it is on nothing else and the prop lies flat; else null. */
export const flatOf = ({ props }, on) => (on.length === 1 && props.some((p) => p.name === on[0] && p.size[1] < LIES * Math.min(p.size[0], p.size[2])) ? on[0] : null);

const front = (deg) => [Math.sin(deg * DEG), 0, Math.cos(deg * DEG)];
const smaller = ([w, h, d]) => Math.max(w, h, d) / 2;

/** Whether a prop stands round a point: a board in its case, a chip in its board, everyone in the room. */
function holds(p, middle, turn, point) {
  const [x, y, z] = point.map((v, i) => v - middle[i]), c = Math.cos(turn * DEG), s = Math.sin(turn * DEG);
  return Math.abs(x * c - z * s) <= p.size[0] / 2 && Math.abs(y) <= p.size[1] / 2 && Math.abs(x * s + z * c) <= p.size[2] / 2;
}

/** The shot door's scene at t. `named` is what a shot names (all of it when null): a face stands inside its body, so a shot on
 *  the face is read without the body round it, and any other without the face; one that names both gets both. A thing not on screen yet blocks nothing.
 *  Nor does a prop the subject stands in: its box is what is known of it, and what holds a thing is open where the thing is.
 *  `on` is what the shot looks at, when it names more than that: its focus. */
export function sceneAt({ cast, props }, moves, t, named, on = named ?? []) {
  const things = [], flat = flatOf({ props }, on);
  for (const c of cast) {
    const stands = standsAt(c, moves, t), face = faceName(c.name), all = named === null, faced = all || named.includes(face);
    if (all || !faced || named.includes(c.name)) things.push({ name: c.name, at: middleOf(c, stands), r: c.height / 2 });
    if (faced) things.push({ name: face, at: headOf(c, stands), r: c.height * c.head.r });
  }
  for (const p of props) {
    const stands = standsAt(p, moves, t), { turn } = stands, middle = middleOf(p, stands);
    if (named !== null && !named.includes(p.name) && ((moves && !isThere(moves[p.name], t)) || things.some((x) => named.includes(x.name) && holds(p, middle, turn, x.at)))) continue;
    things.push(p.round || p.name === flat ? { name: p.name, at: middle, r: smaller(p.size) } : { name: p.name, at: middle, size: [p.size[0], p.size[1]], normal: front(turn), back: true });
  }
  return { up: 'y', things };
}
