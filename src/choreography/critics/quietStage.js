/**
 * R1 · `quiet-stage`: one mover at a time. From a mover's first moving frame until it has settled, no other mark
 * changes — box, alpha or sig — but its own marks and parts, the camera, and the reactions the plan declares.
 *
 *   measure → per flight one entry {who: the mover, value: 0, basis: {movers, open, last, settled, changes, reactions}}
 *             and per mark that changes inside it one {who: the mark (null: unowned), value: seconds before it may,
 *             basis: {movers, open, last, settled, change, at, after, box}}
 *   finding → "\"b1\" changes while \"hero\" travels (10.0–11.0 s, settled 11.15 s)" · fix "start it at 11.15 s or later,
 *             or declare it a reaction of \"hero\" with a reason"; after the last moving frame: "\"L\" enters 0.05 s after
 *             \"hero\" stops; it may enter at 11.15 s"; unowned: "something drawn outside any mark changes at [x0, y0, x1, y1]"
 *
 * Each mark is compared with itself at the flight's opening sample, so a slow fade that never steps far in one frame
 * is still a change. Unowned marks have no name to follow: they are paired in the order drawn, and one more or fewer
 * is one entering or leaving. A camera move is no change (marks.js · boxMoved). Two movers that travel at once are
 * each found changing in the other's flight, unless the plan groups them. The reactions a flight honoured are kept in
 * its entry, with their reasons, so the record says why a change was allowed (case 3).
 */
import { defineCritic, warn } from './critic.js';
import { flightsOf } from '../flights.js';
import { indexOf, ownsUp, changeOf } from '../marks.js';
import { moment, after, span, boxText, quoted, together } from '../words.js';

const BASE = Object.freeze({ enters: 'enter', leaves: 'leave', changes: 'change', moves: 'move' });

/** The undeclared changes inside one flight, and the reactions it honoured. */
function judgeFlight(frames, plan, flight) {
  const movers = new Set(flight.movers), reactions = (plan.reactions ?? []).filter((r) => movers.has(r.of));
  const allowed = new Set(reactions.map((r) => r.mark)), open = frames[flight.iOpen], o = indexOf(open);
  const found = new Map(), honoured = new Map();
  for (let k = flight.iOpen + 1; k < frames.length && frames[k].t < flight.settled - 1e-9; k += 1) {
    const f = frames[k], ix = indexOf(f);
    for (const id of new Set([...o.byId.keys(), ...ix.byId.keys()])) {
      if (found.has(id) || honoured.has(id)) continue;
      const before = o.byId.get(id), now = ix.byId.get(id);
      if (ownsUp(f, id, movers) || (before && ownsUp(open, id, movers))) continue;   // a mover's own marks and parts
      const change = changeOf(before, open.view, now, f.view);
      if (!change) continue;
      if (allowed.has(id)) { honoured.set(id, reactions.find((r) => r.mark === id)); continue; }
      found.set(id, { who: id, at: f.t, change, box: (now ?? before).box });
    }
    for (let u = 0; u < Math.max(o.unowned.length, ix.unowned.length); u += 1) {
      const key = `#unowned-${u}`;
      if (found.has(key)) continue;
      const change = changeOf(o.unowned[u], open.view, ix.unowned[u], f.view);
      if (change) found.set(key, { who: null, at: f.t, change, box: (ix.unowned[u] ?? o.unowned[u]).box });
    }
  }
  return { changes: [...found.values()], honoured: [...honoured.values()] };
}

export const quietStage = defineCritic({
  name: 'quiet-stage',
  limit: 0,
  idle: 'one frame shows no motion: the record needs two frames or more',
  measure({ drawn: frames, plan }) {
    if (frames.length < 2) return null;
    const out = [];
    for (const flight of flightsOf({ drawn: frames, plan })) {
      const { changes, honoured } = judgeFlight(frames, plan, flight), times = { movers: flight.movers, open: flight.open, last: flight.last, settled: flight.settled };
      out.push({ who: flight.movers.join(' '), value: 0, basis: { ...times, change: null, changes: changes.length, reactions: honoured.map((r) => ({ mark: r.mark, because: r.because })) } });
      for (const c of changes) out.push({ who: c.who, value: flight.settled - c.at, basis: { ...times, change: c.change, at: c.at, after: c.at > flight.last + 1e-9, box: [...c.box] } });
    }
    // nothing travels: the stage is quiet, and the record says it looked
    return out.length ? out : [{ who: null, value: 0, basis: { change: null, flights: 0 } }];
  },
  finding(value, who, basis) {
    if (basis.change === null || !(value > 0)) return null;
    const movers = together(basis.movers), may = after(basis.settled), travel = basis.movers.length > 1 ? 'travel' : 'travels';
    const fix = `start it at ${may} s or later, or declare it a reaction of ${movers} with a reason`;
    if (who === null) return warn(`something drawn outside any mark ${basis.change === 'moves' ? 'moves' : basis.change} at ${boxText(basis.box)}`, 'draw it inside owned(…) so the check can name it');
    if (basis.after) return warn(`${quoted(who)} ${basis.change} ${span(basis.at - basis.last)} s after ${movers} ${basis.movers.length > 1 ? 'stop' : 'stops'}; it may ${BASE[basis.change]} at ${may} s`, fix);
    return warn(`${quoted(who)} ${basis.change} while ${movers} ${travel} (${moment(basis.open)}–${moment(basis.last)} s, settled ${may} s)`, fix);
  },
});
