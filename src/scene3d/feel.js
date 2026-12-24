/**
 * What a body feels, as turns of its model's own dials: one `mood` act becomes a `set` for each part of the body, each at its own time (model3d/moods.js says which and in what order).
 *
 * WHY `set` acts: the tracks, the drawing and a scene's own `set`s then need know nothing of moods, and a mood can be cut short, or a dial of it turned by hand, as any other.
 */

import { turnsOf } from '../model3d/moods.js';

/** The shortest a change may take, in seconds: less is no time at all to the maths. */
export const LEAST_SECONDS = 1e-3;
/** The moods one of the cast shows on its model's own dials; null when its model has none, and it has the nine of every face. */
export const moodsOf = (models, c) => (c && Object.hasOwn(models, c.model) ? models[c.model].moods : null);
/** How many turns of a dial a body's acts come to. */
export const turnsIn = (acts, moods) => acts.reduce((n, a) => n + (a.do === 'mood' && Object.hasOwn(moods.of, a.to) ? turnsOf(moods, moods.of[a.to]) : 0), 0);

/** How long all of a mood's change takes, from its first dial to its last, at its own pace. */
const lasts = ({ order }, { pace }) => Math.max(0, ...order.map((g) => (g.after + g.seconds) * pace));

/** Where one mood takes the dials and when, [{after, seconds, dial, to}] in order of time, `much` of the way from where each rests. */
function goesTo(moods, { name, much, seconds }, rest) {
  const mood = moods.of[name], pace = mood.pace * (seconds === undefined ? 1 : seconds / (lasts(moods, mood) || 1)), toward = (dial, v) => rest[dial] + (v - rest[dial]) * much;
  const all = [...moods.order.flatMap((g) => g.dials.map((dial) => ({ after: g.after * pace, seconds: Math.max(LEAST_SECONDS, g.seconds * pace), dial, to: toward(dial, mood.set[dial] ?? rest[dial]) }))),
    ...mood.beats.flatMap((b) => Object.entries(b.set).map(([dial, v]) => ({ after: b.after * pace, seconds: Math.max(LEAST_SECONDS, b.seconds * pace), dial, to: toward(dial, v) })))];
  return all.sort((a, b) => a.after - b.after);
}

/**
 * The `set` acts that a body's `mood` acts come to, in order of time: [{who, at, do: 'set', to: {dial: v}, seconds}]. `rest` is where its dials are as the scene begins. A mood takes back what
 * the one before it turned and it does not; what that one had not come to yet it never does; and a dial that is where the mood has it is left alone, so what was `set` by hand stays.
 */
export function setsOf(acts, moods, rest) {
  const felt = acts.filter((a) => a.do === 'mood'), now = { ...rest }, out = [];
  felt.forEach((a, i) => {
    const until = felt[i + 1]?.at ?? Infinity;
    for (const { after, seconds, dial, to } of goesTo(moods, { name: a.to, much: a.much ?? 1, seconds: a.seconds }, rest)) {
      if (a.at + after >= until || now[dial] === to) continue;
      now[dial] = to;
      out.push({ who: a.who, at: +(a.at + after).toFixed(4), do: 'set', to: { [dial]: to }, seconds });
    }
  });
  return out;
}
