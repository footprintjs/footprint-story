/**
 * The scene as the camera knows it at a moment: the cast as balls, their faces as smaller ones, a prop as a card or a ball.
 *
 * WHY so plain: the camera needs how big a thing is and where, not its mesh, so a scene is planned and checked with no
 * renderer at all. A box prop is its front, w by h, whose back is fine to see; `round: true` makes it a ball.
 */
import { placeAt, shownAt, turnAt } from './moves.js';

const DEG = Math.PI / 180, FACE = '.face', HIDDEN = 0.02;
/** A cast member's face, by name. */
export const faceName = (name) => `${name}${FACE}`;

/** Where the middle of a head is, for a body standing at `at`. */
export const headAt = (c, at) => [at[0], at[1] + c.height * c.head.at, at[2]];
/** The middle of a prop standing at `at`. */
export const middleOf = (p, at) => [at[0], at[1] + p.size[1] / 2, at[2]];

const front = (deg) => [Math.sin(deg * DEG), 0, Math.cos(deg * DEG)];
const smaller = ([w, h, d]) => Math.max(w, h, d) / 2;

/** The shot door's scene at t. `named` is what a shot names (all of it when null): a face stands inside its body, so a shot on
 *  the face is read without the body round it, and any other without the face. A thing not on screen yet blocks nothing. */
export function sceneAt({ cast, props }, moves, t, named) {
  const things = [];
  for (const c of cast) {
    const at = moves ? placeAt(moves[c.name], t).at : c.at, face = faceName(c.name), wanted = named === null || named.includes(face);
    if (named === null || !wanted) things.push({ name: c.name, at: [at[0], at[1] + c.height / 2, at[2]], r: c.height / 2 });
    if (wanted) things.push({ name: face, at: headAt(c, at), r: c.height * c.head.r });
  }
  for (const p of props) {
    const at = moves ? placeAt(moves[p.name], t).at : p.at, middle = middleOf(p, at);
    if (moves && named !== null && !named.includes(p.name) && shownAt(moves[p.name], t) < HIDDEN) continue;
    things.push(p.round ? { name: p.name, at: middle, r: smaller(p.size) } : { name: p.name, at: middle, size: [p.size[0], p.size[1]], normal: front(moves ? turnAt(moves[p.name], t) : p.turn), back: true });
  }
  return { up: 'y', things };
}
