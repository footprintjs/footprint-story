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
 * is the least whole-pixel move after which the stop and its badges each show 90 % and the piece lies over no other device,
 * stop, badge, piece, label or legend, inside the safe area — found from the edges (nearest.js). Stops are found through a
 * box index (index.js); at most CHOREOGRAPHY.mostFindings findings are kept whole, the rest counted in one closing entry.
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { defineCritic, keeper, warn, seen, safeOf, namer, PAIR } from './critic.js';
import { coveredShare, boxArea, boxDiff } from '../boxes.js';
import { flightsOf, MOVER_ROLES } from '../flights.js';
import { nearestSide } from '../nearest.js';
import { boxIndex } from '../index.js';
import { workBound } from '../work.js';
import { pct, moment, quoted } from '../words.js';

/** What a resting piece must leave room beside: every drawn thing but routes, parts and the ground. */
const ROOM = Object.freeze(['device', 'stop', 'badge', 'hero', 'piece', 'label', 'keyword', 'legend']);
const SAY = Object.freeze({ up: 'up', right: 'to the right', down: 'down', left: 'to the left' });

export const restBeside = defineCritic({
  name: 'rest-beside',
  limit: CHOREOGRAPHY.restShows.value,
  idle: 'no hero or piece rests while a stop is drawn',
  measure(read, { count }) {
    const work = workBound(count), tick = work.tick;
    let halted = null;
    const { drawn: frames, plan } = read, flights = flightsOf(read), need = CHOREOGRAPHY.restShows.value, safe = safeOf(plan);
    // who is in flight at each frame, laid out once (not every flight searched for every mark of every frame)
    const flying = new Map();
    for (const fl of flights) for (let k = fl.iOpen + 1; k <= fl.iLast; k += 1) for (const id of fl.movers) (flying.get(k) ?? flying.set(k, new Set()).get(k)).add(id);
    const inFlight = (id, k) => flying.get(k)?.has(id) ?? false;
    // the worst of each piece over each stop: a finding (under 90 %) kept apart from a clear one, so clear pairs never
    // crowd a finding out of the list
    const faults = keeper((a, b) => a.value < b.value), clear = keeper((a, b) => a.value < b.value), number = namer(), firstBoxes = new Map(), moved = new Set();
    const scenes = new WeakMap();
    const scene = (f) => {
      if (!scenes.has(f)) {
        const stops = f.marks.filter((m) => m.role === 'stop' && seen(m)), room = f.marks.filter((m) => m.id !== null && ROOM.includes(m.role) && seen(m));
        // each stop's badges, joined once per frame by owner (not searched again for every piece and stop)
        const badgesOf = new Map();
        for (const m of f.marks) if (m.role === 'badge' && m.owner !== null && seen(m)) (badgesOf.get(m.owner) ?? badgesOf.set(m.owner, []).get(m.owner)).push(m);
        scenes.set(f, { stops, badgesOf, stopIndex: boxIndex(stops, (m) => m.box, tick), roomIndex: boxIndex(room, (m) => m.box, tick) });
      }
      return scenes.get(f);
    };
    let judged = 0;
    for (const [k, f] of frames.entries()) {
      // past the work bound, stop before the next frame and say how far it got (work.js)
      if (work.spent()) { halted = work.stopped({ judged: `frames 0 to ${k - 1} of ${frames.length} judged (to ${f.t.toFixed(2)} s)`, unjudged: `the frames from ${f.t.toFixed(2)} s on`, fix: 'check fewer frames at once (sample the record more sparsely), or fewer pieces over stops' }); break; }
      const resting = f.marks.filter((m) => MOVER_ROLES.includes(m.role) && seen(m) && !inFlight(m.id, k));
      if (!resting.length || !f.marks.some((m) => m.role === 'stop' && seen(m))) continue;
      judged += 1;
      const { badgesOf, stopIndex } = scene(f);
      for (const piece of resting) {
        for (const stop of stopIndex.meeting(piece.box)) {
          const badges = badgesOf.get(stop.id) ?? [], key = number(piece.id) * PAIR + number(stop.id);
          const make = () => {
            const stopShows = 1 - coveredShare(stop.box, piece.box), badgeShows = badges.length ? Math.min(...badges.map((b) => 1 - coveredShare(b.box, piece.box))) : null;
            return { who: piece.id, value: Math.min(stopShows, badgeShows ?? 1), basis: { stop: stop.id, stopShows, badge: badges[0]?.id ?? null, badgeShows, at: f.t }, f, piece, stop, badges };
          };
          const entry = make(), list = entry.value < need - 1e-9 ? faults : clear;
          list.offer(key, () => entry);
          // a fix worked out at one frame clears that frame; when the piece or the stop moves, the fix says so
          if (list === faults && faults.isKept(key)) { const was = firstBoxes.get(key); if (!was) firstBoxes.set(key, [piece.box, stop.box]); else if (boxDiff(was[0], piece.box) > 0 || boxDiff(was[1], stop.box) > 0) moved.add(key); }
        }
      }
    }
    if (!judged) return halted ? [halted] : null;
    // the fix is worked out once per kept finding, at the frame where it covers most (nearest.js, from the edges)
    const found = faults.entries().map(({ f, piece, stop, badges, ...entry }) => {
      if (work.spent()) return { ...entry, basis: { ...entry.basis, moves: false, side: null, by: null, unworked: true } };
      const { roomIndex } = scene(f), allowed = (b) => (1 - need + 1e-9) * boxArea(b.box);
      const index = { meeting: (box) => roomIndex.meeting(box).filter((m) => m !== piece && m !== stop && !badges.includes(m) && m.owner !== piece.id).map((m) => m.box) };
      const keep = [stop, ...badges].map((b) => ({ box: b.box, most: allowed(b) }));
      return { ...entry, basis: { ...entry.basis, moves: moved.has(number(piece.id) * PAIR + number(stop.id)), ...(nearestSide(piece.box, { keep, index }, safe, tick) ?? { side: null, by: null }) } };
    });
    const passed = clear.entries().filter((e) => !faults.has(number(e.who) * PAIR + number(e.basis.stop))).map(({ f, piece, stop, badges, ...entry }) => entry);
    const out = [...found, ...faults.closing(), ...passed, ...(clear.more() ? [{ who: null, value: 1, basis: { stop: null, clearUnlisted: clear.more() } }] : []), ...(halted ? [halted] : [])];
    return out.length ? out : [{ who: null, value: 1, basis: { stop: null, frames: judged } }];   // pieces rested, none over a stop
  },
  finding(value, who, basis) {
    if (who === null || !(value < CHOREOGRAPHY.restShows.value - 1e-9)) return null;
    const needs = pct(CHOREOGRAPHY.restShows.value);
    const shows = basis.badgeShows === null ? `the stop shows ${pct(basis.stopShows)} % (needs ${needs} %)` : `the stop shows ${pct(basis.stopShows)} % and its badge ${pct(basis.badgeShows)} % (each needs ${needs} %)`;
    const fix = basis.unworked ? 'rest it beside the stop (the nearest side with room was not worked out: the critic reached its work bound) (rest: "beside")' : basis.side ? `rest it ${basis.by} px ${SAY[basis.side]}, the nearest side with room${basis.moves ? ` where it covers most (${moment(basis.at)} s) — it moves, so check again` : ''} (rest: "beside")` : 'no side has room inside the safe area: rest it at another stop, or make the piece smaller (rest: "beside")';
    return warn(`${quoted(who)} rests on stop ${quoted(basis.stop)}: ${shows}`, fix);
  },
});
