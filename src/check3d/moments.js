/**
 * The moments a scene is looked at: as it begins and ends, as each thing comes to rest, and between those often enough that a hand
 * on its way through a chest is caught.
 */

/** Seconds between two looks, and the most looks a scene is given. Starting choices, ours. */
export const EVERY = 0.5, MOST_LOOKS = 60;
const TINY = 1e-3, tidy = (t) => Math.round(t * 1e3) / 1e3;

/** When something changes: every travel, turn, tilt, dial and gesture as it ends, the soonest first, each once. */
function endsIn({ moves, faces, seconds }) {
  const ends = Object.values(moves).flatMap((track) => [track.places, track.turns, track.tilts, track.shows, ...Object.values(track.dials)].flat().map((m) => m.at + m.seconds));
  for (const face of Object.values(faces)) for (const g of face.gestures ?? []) ends.push(g.at + (g.seconds ?? 0) / 2);
  return [...new Set(ends.filter((t) => t > 0 && t < seconds).map(tidy))].sort((a, b) => a - b);
}

/** The moments: {times, every}, `every` being the longest any stretch of the scene goes without a look. Of more ends than there are looks, those that are evenly spread. */
export function momentsOf(plan, { most = MOST_LOOKS } = {}) {
  const last = Math.max(0, plan.seconds - TINY), ends = endsIn(plan), room = Math.max(0, most - 2), kept = ends.length <= room ? ends : Array.from({ length: room }, (_, i) => ends[Math.floor(i * ends.length / room)]);
  const times = [...new Set([0, ...kept, ...(most > 1 ? [tidy(last)] : [])])].sort((a, b) => a - b);
  while (times.length < most) {
    let at = 0, wide = 0;
    for (let i = 1; i < times.length; i++) if (times[i] - times[i - 1] > wide) { wide = times[i] - times[i - 1]; at = i; }
    if (wide <= EVERY) break;
    times.splice(at, 0, tidy((times[at - 1] + times[at]) / 2));
  }
  return { times, every: everyOf(times, plan.seconds) };
}
/** The longest stretch between two looks. */
export const everyOf = (times, seconds) => tidy([0, ...times, seconds].sort((a, b) => a - b).reduce((n, t, i, all) => (i ? Math.max(n, t - all[i - 1]) : 0), 0));
