/**
 * The check on what is in a scene, before anything is drawn: choose → look ⟲ look | say.
 *
 * WHY a list of steps and not a function: `checkScene3d` runs it here, and footprint-story/scene3dflow runs the same steps as a
 * chart whose record says what was seen at each moment (scene3d/steps.js has the reason in full). A step gets the state's keys it
 * `reads` and the built scene beside them, and gives the keys it `writes`.
 */
import { deepFreeze } from '../shot/fields.js';
import { everyOf, momentsOf } from './moments.js';
import { gathered, seenAt, memoOf } from './look.js';
import { sayAll } from './say.js';

const step = (name, about, reads, writes, run) => Object.freeze({ name, about, reads: Object.freeze(reads), writes: Object.freeze(writes), run });
const MOST_ASKED = 1000, KEYS = ['times', 'most', 'metres'];

/** What was asked, checked: {times, most, metres}. */
function askedFrom(asked, seconds) {
  if (asked === undefined || asked === null) return {};
  if (![Object.prototype, null].includes(Object.getPrototypeOf(Object(asked)))) throw new TypeError('checkScene3d takes {times, most, metres}, or nothing, beside the built scene');
  for (const k of Object.keys(asked)) if (!KEYS.includes(k)) throw new TypeError(`checkScene3d takes ${KEYS.join(', ')} — not ${JSON.stringify(k)}`);
  const { times, most, metres } = asked;
  if (times !== undefined && !(Array.isArray(times) && times.length > 0 && times.length <= MOST_ASKED && times.every((t) => Number.isFinite(t) && t >= 0 && t <= seconds))) throw new TypeError(`checkScene3d: times must be a list of 1 to ${MOST_ASKED} moments, each from 0 to the scene's ${seconds} seconds`);
  if (most !== undefined && !(Number.isInteger(most) && most >= 1 && most <= MOST_ASKED)) throw new TypeError(`checkScene3d: most must be a whole number of looks from 1 to ${MOST_ASKED}`);
  if (metres !== undefined && metres !== null && !(Number.isFinite(metres) && metres > 0)) throw new TypeError('checkScene3d: metres must be how many metres a unit of the scene is, above 0');
  return { times, most, metres };
}

export const CHECK3D_STEPS = Object.freeze([
  step('choose', 'The moments to look at: as it begins and ends, as each thing comes to rest, and often enough between', ['asked'], ['times', 'every', 'metres', 'found', 'left'],
    ({ asked }, built) => {
      const { seconds } = built.plan, { times, most, metres = null } = askedFrom(asked, seconds);
      const chosen = times ? { times: [...new Set(times)].sort((a, b) => a - b), every: everyOf(times, seconds) } : momentsOf(built.plan, { most });
      return { ...chosen, metres, found: [], left: chosen.times.length };
    }),
  step('look', 'Everything where it is at the next moment: what floats, what sinks in or goes through, which fronts lie in one plane, which parts touch nothing', ['times', 'found', 'left'], ['at', 'found', 'left'],
    ({ times, found, left }, built, memo) => { const at = times[times.length - left]; return { at, found: gathered(found, at, seenAt(built, at, memo)), left: left - 1 }; }),
  step('say', 'Each fault once, in words: how far, when, and what to do', ['found', 'metres', 'times', 'every'], ['report'],
    ({ found, metres, times, every }) => ({ report: { findings: sayAll(found, times, metres), looked: times, every } })),
]);

/** A scene that was built, or a TypeError that says what to give. */
export function builtFrom(built) {
  if (built?.version !== 1 || !built.things || !built.plan) throw new TypeError('checkScene3d takes a scene from buildScene3d');
  return built;
}

/** What is wrong with where things are in a built scene (buildScene3d): {findings, looked, every}, frozen. `looked` are the moments, `every` the longest stretch between two. */
export function checkScene3d(given, asked = undefined) {
  const built = builtFrom(given);
  const [choose, look, say] = CHECK3D_STEPS, memo = memoOf(), state = { asked }, run = (s) => Object.assign(state, s.run(state, built, memo));
  run(choose);
  while (state.left > 0) run(look);
  run(say);
  return deepFreeze(structuredClone(state.report));
}
