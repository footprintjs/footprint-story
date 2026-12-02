/**
 * R3 · `rest-beside`: a piece at rest stands beside its stop, not on it — the stop and its badge each stay at least 90 %
 * visible (CHOREOGRAPHY.restShows).
 *
 *   measure → one entry per resting piece and stop it overlaps, at the frame where it covers most:
 *             {who: the piece, value: the stop's or its badge's least visible share, basis: {stop, stopShows, badge,
 *              badgeShows, at, side, by}}
 *   finding → "\"hero\" rests on stop \"stop-4\": the stop shows 62 % and its badge 40 % (each needs 90 %)" · fix "rest it
 *             84 px to the right, the nearest side with room (rest: \"beside\")"
 *
 * A piece (role hero or piece) rests at every frame outside its flights (flights.js); a stop's badges are the `badge`
 * marks it owns. A piece passing over a stop in flight is a moment of occlusion, not a rest. The nearest side with room
 * moves the piece a whole pixel at a time until the stop and its badges each show 90 % and the piece lies over no other
 * device, stop, badge, piece, label or legend, inside the safe area (nearest.js).
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { defineCritic, warn, seen, safeOf } from './critic.js';
import { coveredShare } from '../boxes.js';
import { flightsOf, MOVER_ROLES } from '../flights.js';
import { nearestSide } from '../nearest.js';
import { pct, quoted } from '../words.js';

/** What a resting piece must leave room beside: every drawn thing but routes, parts and the ground. */
const ROOM = Object.freeze(['device', 'stop', 'badge', 'hero', 'piece', 'label', 'keyword', 'legend']);
const SAY = Object.freeze({ up: 'up', right: 'to the right', down: 'down', left: 'to the left' });

export const restBeside = defineCritic({
  name: 'rest-beside',
  limit: CHOREOGRAPHY.restShows.value,
  idle: 'no hero or piece rests while a stop is drawn',
  measure(read) {
    const { drawn: frames, plan } = read, flights = flightsOf(read), need = CHOREOGRAPHY.restShows.value;
    // who is in flight at each frame, laid out once (not every flight searched for every mark of every frame)
    const flying = new Map();
    for (const fl of flights) for (let k = fl.iOpen + 1; k <= fl.iLast; k += 1) for (const id of fl.movers) (flying.get(k) ?? flying.set(k, new Set()).get(k)).add(id);
    const inFlight = (id, k) => flying.get(k)?.has(id) ?? false;
    const worst = new Map();
    let judged = 0;
    for (const [k, f] of frames.entries()) {
      const stops = f.marks.filter((m) => m.role === 'stop' && seen(m)), resting = f.marks.filter((m) => MOVER_ROLES.includes(m.role) && seen(m) && !inFlight(m.id, k));
      if (stops.length && resting.length) judged += 1;
      // each stop's badges, joined once per frame by owner (not searched again for every piece and stop)
      const badgesOf = new Map();
      if (resting.length) for (const m of f.marks) if (m.role === 'badge' && m.owner !== null && seen(m)) (badgesOf.get(m.owner) ?? badgesOf.set(m.owner, []).get(m.owner)).push(m);
      for (const piece of resting) {
        for (const stop of stops) {
          const stopShows = 1 - coveredShare(stop.box, piece.box);
          if (stopShows >= 1) continue;
          const badges = badgesOf.get(stop.id) ?? [];
          const badgeShows = badges.length ? Math.min(...badges.map((b) => 1 - coveredShare(b.box, piece.box))) : null;
          const value = Math.min(stopShows, badgeShows ?? 1), key = `${piece.id}\u0000${stop.id}`;
          if (!worst.has(key) || value < worst.get(key).entry.value) worst.set(key, { entry: { who: piece.id, value, basis: { stop: stop.id, stopShows, badge: badges[0]?.id ?? null, badgeShows, at: f.t } }, f, piece, stop, badges });
        }
      }
    }
    if (!judged) return null;
    if (!worst.size) return [{ who: null, value: 1, basis: { stop: null, frames: judged } }];   // pieces rested, none over a stop
    // the fix is worked out once per finding, at the frame where it covers most
    return [...worst.values()].map(({ entry, f, piece, stop, badges }) => {
      if (entry.value >= need - 1e-9) return entry;
      const others = f.marks.filter((m) => m.id !== null && ROOM.includes(m.role) && seen(m) && m !== piece && m !== stop && !badges.includes(m) && m.owner !== piece.id);
      const clear = (box) => 1 - coveredShare(stop.box, box) >= need - 1e-9 && badges.every((b) => 1 - coveredShare(b.box, box) >= need - 1e-9) && others.every((o) => coveredShare(box, o.box) === 0);
      return { ...entry, basis: { ...entry.basis, ...(nearestSide(piece.box, clear, safeOf(plan)) ?? { side: null, by: null }) } };
    });
  },
  finding(value, who, basis) {
    if (who === null || !(value < CHOREOGRAPHY.restShows.value - 1e-9)) return null;
    const needs = pct(CHOREOGRAPHY.restShows.value);
    const shows = basis.badgeShows === null ? `the stop shows ${pct(basis.stopShows)} % (needs ${needs} %)` : `the stop shows ${pct(basis.stopShows)} % and its badge ${pct(basis.badgeShows)} % (each needs ${needs} %)`;
    const fix = basis.side ? `rest it ${basis.by} px ${SAY[basis.side]}, the nearest side with room (rest: "beside")` : 'no side has room inside the safe area: rest it at another stop, or make the piece smaller (rest: "beside")';
    return warn(`${quoted(who)} rests on stop ${quoted(basis.stop)}: ${shows}`, fix);
  },
});
