/**
 * What a body feels, as turns of its model's own dials: one `mood` act becomes a `set` for each part of the body, each at its own time (model3d/moods.js says which and in what order).
 *
 * WHY `set` acts: the tracks, the drawing and a scene's own `set`s then need know nothing of moods, and a mood can be cut short, or a dial of it turned by hand, as any other.
 *
 * Whose a dial is: the one's who turned it last, a mood's or a hand's (a scene's own `set`).
 *   - A mood takes every dial it names, whoever has it.
 *   - Of the dials it does not name it takes back only what a mood has, so a lid that was opened by hand stays open.
 *   - A dial set by hand while a mood is still coming is the hand's from then on, whatever of that mood is still to come.
 */

import { turnsOf } from '../model3d/moods.js';

/** The moods one of the cast shows on its model's own dials; null when its model has none, and it has the nine of every face. */
export const moodsOf = (models, c) => (c && Object.hasOwn(models, c.model) ? models[c.model].moods : null);
/** How many turns of a dial a body's acts come to. */
export const turnsIn = (acts, moods) => acts.reduce((n, a) => n + (a.do === 'mood' && Object.hasOwn(moods.of, a.to) ? turnsOf(moods, moods.of[a.to]) : 0), 0);

/** How long all of a mood's change takes, from its first dial to its last, at its own pace. */
const lasts = ({ order }, { pace }) => Math.max(...order.map((g) => (g.after + g.seconds) * pace));

/** Where one mood takes the dials and when, [{after, seconds, dial, to, named}] in order of time, `much` of the way from where each rests; `named` when the mood says something of that dial. */
function goesTo(moods, { to: name, much = 1, seconds }, rest) {
  const mood = moods.of[name], pace = mood.pace * (seconds === undefined ? 1 : seconds / lasts(moods, mood)), named = new Set([mood.set, ...mood.beats.map((b) => b.set)].flatMap(Object.keys));
  const turn = ({ after, seconds: takes }, dial, v) => ({ after: after * pace, seconds: takes * pace, dial, to: rest[dial] + (v - rest[dial]) * much, named: named.has(dial) });
  return [...moods.order.flatMap((g) => g.dials.map((dial) => turn(g, dial, mood.set[dial] ?? rest[dial]))), ...mood.beats.flatMap((b) => Object.entries(b.set).map(([dial, v]) => turn(b, dial, v)))].sort((a, b) => a.after - b.after);
}

/**
 * The `set` acts that a body's `mood` acts come to, in order of time: [{who, at, do: 'set', to: {dial: v}, seconds}]. `acts` are all of its acts in that order, `rest` is where its dials are as
 * the scene begins. What a mood had not come to yet when the next began it never does, and a dial that already goes where the mood has it is left to go there.
 */
export function setsOf(acts, moods, rest) {
  const felt = acts.filter((a) => a.do === 'mood'), hand = acts.filter((a) => a.do === 'set'), out = [];
  const goes = { ...rest }, owned = new Set();                                       // where each dial goes, and those a mood has
  const byHand = (from, until) => hand.filter((a) => a.at >= from && a.at < until), took = (sets) => sets.forEach((a) => Object.entries(a.to).forEach(([dial, v]) => { goes[dial] = v; owned.delete(dial); }));
  took(byHand(-Infinity, felt[0]?.at));
  felt.forEach((a, i) => {
    const until = felt[i + 1]?.at ?? Infinity, mine = byHand(a.at, until);
    for (const { after, seconds, dial, to, named } of goesTo(moods, a, rest)) {
      const at = a.at + after;
      if (at >= until || !(named || owned.has(dial)) || mine.some((h) => h.at <= at && Object.hasOwn(h.to, dial))) continue;
      owned.add(dial);
      if (goes[dial] === to) continue;
      goes[dial] = to;
      out.push({ who: a.who, at, do: 'set', to: { [dial]: to }, seconds });
    }
    took(mine);
  });
  return out;
}
