/**
 * How a thing goes from one place to another: a glide, some hops, a leap or a walk, and how long that takes when nobody says.
 *
 * WHY apart from the tracks: where "on the tray" is when a cup gets there depends on how long it is on its way, so the way is asked for before any of it is written down.
 */
import { shortestTurn } from '../geom/angles.js';
import { MOVES_3D as M } from './tracks.js';
import { WALK, walkFor } from './walk.js';

const DEG = Math.PI / 180, flatOf = (a, b) => Math.hypot(b[0] - a[0], b[2] - a[2]);
/** The seconds asked for, or enough. */
export const timed = (a, least) => a.seconds ?? +Math.max(M.least, least).toFixed(3);
/** The longest a thing takes to be put somewhere, and what one hop of it takes, in seconds. Ours. */
const MOST = 3, HOP = 0.42;
/** Whether it goes on its feet: less than a hair of its height is not worth a step. */
const isWalk = ({ by }, thing, from, to) => by === 'walk' && flatOf(from, to) > thing.height * WALK.least;

/**
 * The travel an act asks for, as a track keeps it (tracks.js): {travel, round, turning}, or null when it goes nowhere. `facing` is how it faces as it sets off, and `sideways` that its author said which way it
 * faces all the way. Of a walk, `round` is how far its body turns to face the way it goes and `turning` the seconds that takes; both null for any other.
 *
 * `isPut` is that it goes where words say, or gets off what it was put on: then it is as fast as its longest side is long, and there in `MOST` seconds. WHY not by its height, as what goes to
 * a point in numbers is: a phone lying flat is a centimetre high, and would creep; and a cup is small, and would be half a minute on its way to the shelf.
 */
export function goingBy(a, thing, { from, to, facing, sideways, isPut = false }) {
  if (isWalk(a, thing, from, to)) {
    const round = sideways ? 0 : shortestTurn(facing * DEG, Math.atan2(to[0] - from[0], to[2] - from[2])) / DEG;
    const { seconds, facing: turning, ...steps } = walkFor({ far: flatOf(from, to), round, legs: thing.legs, height: thing.height, seconds: a.seconds ?? null });
    return { travel: { at: a.at, seconds, from, to, hops: 0, high: 0, leap: false, walk: steps }, round, turning };
  }
  const long = thing.height ?? (isPut ? Math.max(...thing.size) : thing.size[1]), most = isPut ? MOST : Infinity, far = Math.hypot(...to.map((v, i) => v - from[i]));
  const hops = a.by === 'hop' ? Math.max(1, Math.min(Math.round(far / (long * M.hopLength)), isPut ? Math.floor((a.seconds ?? most) / HOP) : Infinity)) : a.by === 'leap' ? 1 : 0;
  // a hop on the spot goes nowhere and is still a hop
  if (!(far > 0 || hops)) return null;
  return { travel: { at: a.at, seconds: timed(a, Math.min(most, Math.max(hops * HOP, far / (long * M.pace)))), from, to, hops, high: a.high ?? long * M.hopHeight * (a.by === 'leap' ? 4 : 1), leap: a.by === 'leap' }, round: null, turning: null };
}
