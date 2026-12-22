/**
 * Moods: a face's feeling as four numbers, and how it changes.
 *   smile  the mouth's corners  −1 down … 1 up       brow   the brows       −1 low … 1 high
 *   frown  the inner brows drawn together, 0 … 1     lids   how open the eyes rest, 1 is usual
 *
 * WHY numbers: a robot's screen, a drawn face and a 3D mesh each show a smile their own way; what they share is how much.
 */
import { minJerk } from '../timing/minJerk.js';

const mood = (smile, brow, frown, lids) => Object.freeze({ smile, brow, frown, lids });
export const MOODS = Object.freeze({
  calm: mood(0.12, 0, 0, 1),
  happy: mood(0.8, 0.25, 0, 0.88),
  proud: mood(0.55, 0.1, 0, 0.78),
  curious: mood(0.2, 0.55, 0, 1.08),
  surprised: mood(0, 1, 0, 1.2),
  thinking: mood(-0.05, 0.15, 0.45, 0.82),
  worried: mood(-0.4, 0.4, 0.8, 1),
  sad: mood(-0.7, -0.1, 0.55, 0.72),
  determined: mood(0.1, -0.55, 0.6, 0.86),
});
/** How long a face takes to change its mood, in seconds. */
export const MOOD_SECONDS = 0.35;

const unknown = (name) => { throw new TypeError(`"${String(name).slice(0, 40)}" is not a mood (${Object.keys(MOODS).join(', ')})`); };

/** The mood at t from keys [{at, mood}] in time order: each eases in from whatever the face was showing. Calm before the first. */
export function moodNumbersAt(keys, t) {
  let now = MOODS.calm;
  for (const k of keys) {
    if (t <= k.at) break;
    const to = Object.hasOwn(MOODS, k.mood) ? MOODS[k.mood] : unknown(k.mood), u = minJerk((t - k.at) / MOOD_SECONDS), from = now;
    now = { smile: from.smile + (to.smile - from.smile) * u, brow: from.brow + (to.brow - from.brow) * u, frown: from.frown + (to.frown - from.frown) * u, lids: from.lids + (to.lids - from.lids) * u };
  }
  return now;
}
