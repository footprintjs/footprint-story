/**
 * The check on the walks, before anything is drawn: can those legs do it in the time, are they out, is it left time to arrive.
 * Each finding says who, when, and the fix.
 */
import { secs } from './mend.js';
import { dialAt } from './tracks.js';
import { WALK, froudeOf, isRun, timeOf, walkFor } from './walk.js';

const far = (m) => Math.hypot(m.to[0] - m.from[0], m.to[2] - m.from[2]);

/** Are the legs folded away at any time of a walk that goes on until `until`: as the first foot lands, or as a turn of their dial on the way ends. */
const foldedOn = (track, dial, m, until) => [timeOf(m, 1), ...track.dials[dial].map((d) => d.at + d.seconds)].some((t) => t >= timeOf(m, 1) && t < until && dialAt(track, dial, t) < 0.5);

/** What is wrong with one walk of one body. `next` is when its next travel begins, Infinity when it has none; `end` is the scene's. */
function faultsOf(m, c, track, next, end) {
  const out = [], say = (critic, level, message, fix) => out.push({ critic, level, message: `"${c.name}" ${message}`, fix });
  if (isRun(froudeOf(far(m), m.walk, c.legs, c.height))) {
    const usual = walkFor({ far: far(m), round: m.walk.turned, legs: c.legs, height: c.height, seconds: null });
    say('faster-than-a-walk', 'warn', `goes ${+far(m).toFixed(2)} in ${secs(m.seconds)}, faster than its legs walk`, usual.steps < WALK.steps ? `give it about ${secs(usual.seconds)}, start it nearer, or say by: 'hop'` : 'bring the two places nearer, or cut to it already there');
  }
  if (c.legs.folds && foldedOn(track, c.legs.folds, m, Math.min(next, m.at + m.seconds))) say('legs-away', 'warn', 'walks with its legs folded away', `have ${c.legs.folds} at 1 from before it goes until it is there`);
  const until = Math.min(next, end);
  if (m.at + m.seconds > until + 1e-6) say('still-walking', 'note', `is still walking at ${secs(until)}, when ${next < end ? 'it is sent somewhere else' : 'the scene ends'}: it gets there at ${secs(m.at + m.seconds)}`, 'nothing, if that is what you want; otherwise start it sooner, or nearer');
  return out.map((x) => ({ ...x, on: c.name, at: +m.at.toFixed(3) }));
}

/** Every finding on the scene's walks: [{critic, level, on, at, message, fix}]. */
export function checkWalks({ cast, acts, seconds }, moves) {
  return cast.flatMap((c) => {
    const track = moves[c.name], { places } = track, walks = acts.filter((a) => a.who === c.name && a.do === 'to' && a.by === 'walk');
    const still = walks.filter((a) => !places.some((m) => m.at === a.at && m.walk)).map((a) => {
      const way = places.find((m) => m.at === a.at), small = way && far(way) > 0;
      return { critic: 'goes-nowhere', level: 'note', on: c.name, at: a.at, message: `"${c.name}" is told to walk ${small ? 'less than a step can be, and glides' : way ? 'straight up or down, and glides' : 'to where it already stands'}`, fix: way ? "say how it goes: by: 'hop' or 'glide'" : 'name another place, or leave the act out' };
    });
    return [...places.flatMap((m, i) => (m.walk ? faultsOf(m, c, track, places[i + 1]?.at ?? Infinity, seconds) : [])), ...still];
  });
}
