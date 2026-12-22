/**
 * The scene as the camera knows it at a moment: the cast as balls, their faces as smaller ones, a prop as a card or a ball.
 *
 * WHY so plain: the camera needs how big a thing is and where, not its mesh, so a scene is planned and checked with no
 * renderer at all. A box prop is its front, w by h, whose back is fine to see; `round: true` makes it a ball.
 */
import { pointIn, placed } from '../model3d/matrix.js';
import { placeAt, shownAt, tiltAt, turnAt } from './tracks.js';

const DEG = Math.PI / 180, FACE = '.face', HIDDEN = 0.02;
/** A cast member's face, by name; whose face a name is; and a thing's own name, a face's being its body's. */
export const faceName = (name) => `${name}${FACE}`;
export const isFace = (name) => name.endsWith(FACE);
export const bodyOf = (name) => (isFace(name) ? name.slice(0, -FACE.length) : name);
/** Whether a thing is on screen at t, and whether it ever is from one moment to another: only a change of its own can bring it or take it. */
export const isThere = (track, t) => shownAt(track, t) >= HIDDEN;
export const isEverThere = (track, from, to) => [from, to, ...track.shows.flatMap((m) => [m.at, m.at + m.seconds])].some((t) => t >= from && t <= to && isThere(track, t));

/** How a thing stands at t: {at, turn, tilt}, in degrees; as the scene begins when there are no moves yet. */
export const standsAt = (thing, moves, t) => { const track = moves?.[thing.name]; return track ? { at: placeAt(track, t).at, turn: turnAt(track, t), tilt: tiltAt(track, t) } : thing; };
/** Where a point of a thing's own space is in the scene: tipped about its pivot, turned, and put where it stands, as it is drawn (draw.js). */
const pointOn = ({ pivot }, { at, turn, tilt }, point) => pointIn(placed(at, [0, turn, 0]), tilt ? pointIn(placed(pivot, [tilt, 0, 0]), point.map((v, i) => v - pivot[i])) : point);
/** Where the middle of a thing is, however it stands; and the middle of a head. */
export const middleOf = (thing, stands) => pointOn(thing, stands, thing.middle ?? [0, thing.height / 2, 0]);
export const headOf = (c, stands) => pointOn(c, stands, [0, c.height * c.head.at, 0]);

const front = (deg) => [Math.sin(deg * DEG), 0, Math.cos(deg * DEG)];
const smaller = ([w, h, d]) => Math.max(w, h, d) / 2;

/** Whether a prop stands round a point: a board in its case, a chip in its board, everyone in the room. */
function holds(p, middle, turn, point) {
  const [x, y, z] = point.map((v, i) => v - middle[i]), c = Math.cos(turn * DEG), s = Math.sin(turn * DEG);
  return Math.abs(x * c - z * s) <= p.size[0] / 2 && Math.abs(y) <= p.size[1] / 2 && Math.abs(x * s + z * c) <= p.size[2] / 2;
}

/** The shot door's scene at t. `named` is what a shot names (all of it when null): a face stands inside its body, so a shot on
 *  the face is read without the body round it, and any other without the face; one that names both gets both. A thing not on screen yet blocks nothing.
 *  Nor does a prop the subject stands in: its box is what is known of it, and what holds a thing is open where the thing is. */
export function sceneAt({ cast, props }, moves, t, named) {
  const things = [];
  for (const c of cast) {
    const stands = standsAt(c, moves, t), face = faceName(c.name), all = named === null, faced = all || named.includes(face);
    if (all || !faced || named.includes(c.name)) things.push({ name: c.name, at: middleOf(c, stands), r: c.height / 2 });
    if (faced) things.push({ name: face, at: headOf(c, stands), r: c.height * c.head.r });
  }
  for (const p of props) {
    const stands = standsAt(p, moves, t), { turn } = stands, middle = middleOf(p, stands);
    if (named !== null && !named.includes(p.name) && ((moves && !isThere(moves[p.name], t)) || things.some((x) => named.includes(x.name) && holds(p, middle, turn, x.at)))) continue;
    things.push(p.round ? { name: p.name, at: middle, r: smaller(p.size) } : { name: p.name, at: middle, size: [p.size[0], p.size[1]], normal: front(turn), back: true });
  }
  return { up: 'y', things };
}
