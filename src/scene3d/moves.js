/**
 * Moves: how the cast and the props travel, turn, appear and light up. Each is a short list of changes; tracks.js reads them at a t.
 *
 * WHY tracks and not frames: the plan stays small and says what was meant (at 2 s, to here, hopping); any frame is worked
 * out from it. Each change starts from where the thing is at that moment, so one that interrupts another never jumps.
 */
import { shortestTurn } from '../geom/angles.js';
import { planFeet } from './feet.js';
import { MOVES_3D as M, current, dialAt, glowAt, placeAt, shownAt, tiltAt, turnAt } from './tracks.js';
import { WALK, walkFor } from './walk.js';

const DEG = Math.PI / 180, flatOf = (a, b) => Math.hypot(b[0] - a[0], b[2] - a[2]);
const timed = (a, least) => a.seconds ?? +Math.max(M.least, least).toFixed(3);

/** One turn: the short way round, unless what was asked is more than half a turn. */
function turnTo(track, at, to, seconds) {
  const from = turnAt(track, at), by = Math.abs(to) > 180 ? to - from : shortestTurn(from * DEG, to * DEG) / DEG;
  track.turns.push({ at, seconds: seconds ?? timed({}, Math.abs(by) / M.turnPace), from, to: from + by });
}

/** The turn back after a walk: the short way, however far round it was told to stand. */
const turnBack = (track, at, to) => turnTo(track, at, shortestTurn(0, to * DEG) / DEG);

/** A walk: its steps, and the body turned the way it goes and back again after. `said` are the turns its author wrote: one as it
 *  sets off says which way it faces all the way. Gives what to turn back to and when: `home`, what a walk just before it had yet to turn
 *  back to, or how it was last told to face (not how far a turn it cuts had come). Null when there is nothing to turn back from. */
function walk(track, a, thing, said, home) {
  const from = placeAt(track, a.at).ground, facing = turnAt(track, a.at), far = flatOf(from, a.to), own = said.some((x) => x.at === a.at);
  const round = own ? 0 : shortestTurn(facing * DEG, Math.atan2(a.to[0] - from[0], a.to[2] - from[2])) / DEG, { seconds, facing: turning, ...steps } = walkFor({ far, round, legs: thing.legs, height: thing.height, seconds: a.seconds ?? null });
  track.places.push({ at: a.at, seconds, from, to: a.to, hops: 0, high: 0, leap: false, walk: steps });
  const to = home?.to ?? current(track.turns, a.at)?.to ?? track.start.turn;
  if (steps.turned) track.turns.push({ at: a.at, seconds: turning, from: facing, to: facing + round });
  // one step is not turned for: a body still turned from the walk before turns back as it takes it
  else if (home && Math.abs(round) > 1e-9) { turnBack(track, a.at, to); return null; }
  return steps.turned || home ? { at: a.at + seconds, to } : null;
}

function travel(track, a, height) {
  const from = placeAt(track, a.at).ground, far = Math.hypot(...a.to.map((v, i) => v - from[i])), hops = a.by === 'hop' ? Math.max(1, Math.round(far / (height * M.hopLength))) : a.by === 'leap' ? 1 : 0;
  // a hop on the spot goes nowhere and is still a hop
  if (far > 0 || hops) track.places.push({ at: a.at, seconds: timed(a, Math.max(hops * 0.42, far / (height * M.pace))), from, to: a.to, hops, high: a.high ?? height * M.hopHeight * (a.by === 'leap' ? 4 : 1), leap: a.by === 'leap' });
}

function trackOf(thing, mine) {
  const height = thing.height ?? thing.size[1], said = mine.filter((a) => a.do === 'turn');
  // a prop whose first word on the matter is "show it" is not there before; one first told to go is there from the start
  const firstShow = mine.find((a) => a.do === 'show'), start = { at: thing.at, turn: thing.turn, tilt: thing.tilt ?? 0, shown: firstShow?.to === true ? 0 : 1, glow: thing.glow ?? 0, dials: thing.dials ?? {} };
  const track = { start, places: [], turns: [], tilts: [], shows: [], glows: [], dials: Object.fromEntries(Object.keys(start.dials).map((d) => [d, []])), feet: null };
  // the turn back after a walk waits here: another turn or walk just after the walk is done instead of it, not after it
  let back = null;
  const comeBack = (until) => { if (back && back.at + WALK.rests <= until) { turnBack(track, back.at, back.to); back = null; } };
  for (const a of mine) {
    comeBack(a.at);
    if (a.do === 'to' && a.by === 'walk' && flatOf(placeAt(track, a.at).ground, a.to) > thing.height * WALK.least) back = walk(track, a, thing, said, back);
    else if (a.do === 'to') travel(track, a, height);
    else if (a.do === 'turn') { back = null; turnTo(track, a.at, a.to, a.seconds); }
    else if (a.do === 'tilt') track.tilts.push({ at: a.at, seconds: timed(a, Math.abs(a.to - tiltAt(track, a.at)) / M.turnPace), from: tiltAt(track, a.at), to: a.to });
    else if (a.do === 'set') for (const [dial, to] of Object.entries(a.to)) track.dials[dial].push({ at: a.at, seconds: a.seconds ?? M.show, from: dialAt(track, dial, a.at), to });
    else if (a.do === 'show') track.shows.push({ at: a.at, seconds: a.seconds ?? M.show, from: Math.min(1, shownAt(track, a.at)), to: a.to ? 1 : 0 });
    else if (a.do === 'glow') track.glows.push({ at: a.at, seconds: a.seconds ?? M.glow, from: glowAt(track, a.at), to: a.to });
  }
  comeBack(Infinity);
  if (thing.legs) track.feet = planFeet(track, thing);
  return track;
}

/** The tracks of everything in the scene, by name: {start, places, turns, tilts, shows, glows, dials, feet}. */
export const planMoves = ({ cast, props, acts }) => Object.fromEntries([...cast, ...props].map((thing) => [thing.name, trackOf(thing, acts.filter((a) => a.who === thing.name))]));
