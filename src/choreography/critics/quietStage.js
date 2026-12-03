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
 * is still a change (one after the mover's last moving sample is a finding only when it comes earlier than the settle by
 * more than the sample interval, slack.js, 0.44.0); the changes of one window are found once, whatever number of flights share it. Unowned marks have
 * no name to follow: they are paired in the order drawn, and one more or fewer is one entering or leaving — so one
 * entering ahead of others reads as each of them changing (it says too much, never too little). At most
 * CHOREOGRAPHY.mostFindings changes are kept whole; the rest are counted in one closing entry. A camera move is no change (marks.js · boxMoved). Two movers that travel at once are
 * each found changing in the other's flight, unless the plan groups them. The reactions a flight honoured are kept in
 * its entry, with their reasons, so the record says why a change was allowed (case 3).
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { defineCritic, keeper, warn, note, namer, PAIR } from './critic.js';
import { workBound } from '../work.js';
import { flightsOf } from '../flights.js';
import { indexOf, ownsUp, changeOf } from '../marks.js';
import { moment, after, span, boxText, quoted, together } from '../words.js';
import { slackOf, past } from '../slack.js';

const BASE = Object.freeze({ enters: 'enter', leaves: 'leave', changes: 'change', moves: 'move' });

/**
 * Every change inside one window of frames — from the opening sample to the settle — found once and shared by every
 * flight with that window (a thousand pieces moving at once are a thousand flights over one window). Named marks and
 * unowned ones are kept apart (no name can stand for an unowned mark): {named: [{id, k, at, change, box, before}],
 * unowned: [{u, at, change, box}]}, each the first sample it differs from the opening one.
 */
function windowChanges(frames, iOpen, settled) {
  const open = frames[iOpen], o = indexOf(open), named = new Map(), unowned = new Map();
  for (let k = iOpen + 1; k < frames.length && frames[k].t < settled - 1e-9; k += 1) {
    const f = frames[k], ix = indexOf(f);
    for (const id of new Set([...o.byId.keys(), ...ix.byId.keys()])) {
      if (named.has(id)) continue;
      const before = o.byId.get(id), now = ix.byId.get(id), change = changeOf(before, open.view, now, f.view);
      if (change) named.set(id, { id, k, at: f.t, change, box: (now ?? before).box, before: Boolean(before) });
    }
    for (let u = 0; u < Math.max(o.unowned.length, ix.unowned.length); u += 1) {
      if (unowned.has(u)) continue;
      const change = changeOf(o.unowned[u], open.view, ix.unowned[u], f.view);
      if (change) unowned.set(u, { u, k, at: f.t, change, box: (ix.unowned[u] ?? o.unowned[u]).box });
    }
  }
  return { named: [...named.values()], unowned: [...unowned.values()] };
}

export const quietStage = defineCritic({
  name: 'quiet-stage',
  limit: 0,
  idle: 'one frame shows no motion: the record needs two frames or more',
  measure({ drawn: frames, plan }, { count }) {
    if (frames.length < 2) return null;
    const flights = [], windows = new Map(), number = namer(), work = workBound(count), all = flightsOf({ drawn: frames, plan });
    let halted = null;
    // a change kept whole up to CHOREOGRAPHY.mostFindings, the rest counted (a key per flight and mark; unowned negative)
    const changes = keeper(() => false);
    for (const [n, flight] of all.entries()) {
      // each flight against each change in its window is a pair: past the work bound, stop and say how far it got
      if (work.spent()) { halted = work.stopped({ judged: `${n} of ${all.length} flights judged`, unjudged: `the flights from ${moment(flight.open)} s on`, fix: 'check fewer frames at once, or a record with fewer pieces moving together' }); break; }
      const key = `${flight.iOpen}:${flight.settled}`;
      if (!windows.has(key)) windows.set(key, windowChanges(frames, flight.iOpen, flight.settled));
      const { named, unowned } = windows.get(key), movers = new Set(flight.movers), open = frames[flight.iOpen];
      const reactions = new Map((plan.reactions ?? []).filter((r) => movers.has(r.of)).map((r) => [r.mark, r]));
      const times = { movers: flight.movers, open: flight.open, last: flight.last, settled: flight.settled }, honoured = [];
      let undeclared = 0;
      // a change after the mover's last moving sample is read against its settle from samples: within one sample interval
      // of the settle it is not known to be early (slack.js), so it is no finding
      const early = (c) => !(c.at > flight.last + 1e-9) || past(flight.settled - c.at, slackOf(frames, c.k, flight.iLast));
      const offer = (key2, c, who) => { if (!early(c)) return; undeclared += 1; changes.offer(key2, () => ({ who, value: flight.settled - c.at, basis: { ...times, change: c.change, at: c.at, after: c.at > flight.last + 1e-9, box: [...c.box] } })); };
      for (const c of named) {
        work.tick();
        if (ownsUp(frames[c.k], c.id, movers) || (c.before && ownsUp(open, c.id, movers))) continue;   // a mover's own marks and parts
        if (reactions.has(c.id)) { honoured.push(reactions.get(c.id)); continue; }
        offer(n * PAIR + number(c.id), c, c.id);
      }
      for (const c of unowned) work.tick(), offer(-(n * CHOREOGRAPHY.mostMarks.value + c.u) - 1, c, null);
      // a record that ends before the mover settles has not shown the whole window: said, never passed in silence
      // and one that starts while the mover is already moving has not shown the window's opening: what changed before its
      // first frame is not seen either
      const cut = flight.settled > frames.at(-1).t + 1e-9 ? frames.at(-1).t : null, cutStart = flight.iOpen === 0 ? frames[0].t : null;
      flights.push({ who: flight.movers.join(' '), value: 0, basis: { ...times, change: null, changes: undeclared, reactions: honoured.map((r) => ({ mark: r.mark, because: r.because })), cut, cutStart, stillMoving: flight.iLast === frames.length - 1 } });
    }
    // per flight its summary, then the changes kept (in the order found) and how many more
    const out = [...flights, ...changes.entries(), ...changes.closing(), ...(halted ? [halted] : [])];
    // nothing travels: the stage is quiet, and the record says it looked
    return out.length ? out : [{ who: null, value: 0, basis: { change: null, flights: 0 } }];
  },
  finding(value, who, basis) {
    if (basis.change === null && (basis.cut ?? null) !== null || basis.change === null && (basis.cutStart ?? null) !== null) {
      // times compared with each other are said at one precision: a hundredth
      const movers = together(basis.movers), one = basis.movers.length === 1, said = [], fix = [];
      if (basis.cutStart !== null) { said.push(`the record starts at ${basis.cutStart.toFixed(2)} s with ${movers} already ${one ? 'travelling' : 'travelling together'}: a change before its start is not seen`); fix.push(`starts before ${movers} ${one ? 'leaves' : 'leave'}`); }
      if (basis.cut !== null) {
        // still moving at the record's last frame: its settle is not seen either, only its earliest
        const settles = basis.stillMoving ? `${after(basis.settled)} s at the earliest: it is still moving at the record's end` : `${after(basis.settled)} s`;
        said.push(`the record ends at ${basis.cut.toFixed(2)} s, before ${movers} ${one ? 'settles' : 'settle'} (${settles}): a change after its end is not seen`);
        fix.push(basis.stillMoving ? `runs until ${movers} ${one ? 'has' : 'have'} settled` : `runs to ${after(basis.settled)} s or later`);
      }
      return note(said.join('; '), `check a record that ${fix.join(' and ')}`);
    }
    if (basis.change === null || !(value > 0)) return null;
    const movers = together(basis.movers), may = after(basis.settled), travel = basis.movers.length > 1 ? 'travel' : 'travels';
    const fix = `start it at ${may} s or later, or declare it a reaction of ${movers} with a reason`;
    if (who === null) return warn(`something drawn outside any mark ${basis.change === 'moves' ? 'moves' : basis.change} at ${boxText(basis.box)}`, 'draw it inside owned(…) so the check can name it');
    if (basis.after) return warn(`${quoted(who)} ${basis.change} ${span(basis.at - basis.last)} s after ${movers} ${basis.movers.length > 1 ? 'stop' : 'stops'}; it may ${BASE[basis.change]} at ${may} s`, fix);
    return warn(`${quoted(who)} ${basis.change} while ${movers} ${travel} (${moment(basis.open)}–${moment(basis.last)} s, settled ${may} s)`, fix);
  },
});
