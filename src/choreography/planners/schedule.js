/**
 * `schedule` (design §4 R1, §9): one mover at a time. When each go leaves, lands, is still and has settled; when every
 * other change (a label or a piece in or out, a key word, a spot, each step of a change) happens; and the still stretches
 * the plan leaves.
 *
 *   scheduleOf(intent, kit) → { movers, showings, changes, closes, activity, plannedRests, findings }
 *
 * The beats become events in a queue by time, played in order:
 * - a go leaves at the latest of its phrase's start, the last mover's settle, the end of any change under way and the end
 *   of a change its piece is in (a change holds its piece still from "out" to the new label's exit); it travels the rest of
 *   its phrase held between `need` and travelMost (or its own `seconds`), where need is the larger of travelLeast and the
 *   chain's stop-to-stop centre distances over travelSpeed (known before any route is drawn); `still` = arrival + its
 *   slowest piece's spring's settle; `settles` = still + CHOREOGRAPHY.settle;
 * - any other change starts at the latest of its `at` and the settle of any flight it would overlap, and lasts an entrance
 *   (time.js · WHOLE) or an exit (EXIT) — so nothing changes while a piece travels (R1), by construction;
 * - a start pushed past its phrase, or a phrase shorter than need, warns; the later time is kept.
 * A key word leaves at its `until`, but not before it has been read (the reading law); a change strikes the old label only
 * once it has been read, and takes the new one in once it has. Still stretches: up to 0.5 s nothing; a reading hold (a
 * stretch that opens as a text becomes whole) up to that text's reading time, and any other up to 1.0 s, a planned rest;
 * longer, a note (the kit may move something there, which the planner cannot see); any in the opening 6 s, a note.
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { WHOLE, EXIT, settleOf, readingNeed } from './time.js';
import { quoted, together, after, span, need as needText } from '../words.js';
import { finding } from './findings.js';
import { ENTER_SEEN, flightSeen } from './seen.js';
import { homeOf } from './frame.js';

const EPS = 1e-9;
const t2 = (t) => t.toFixed(2);
const phraseText = (at) => (at.end > at.start ? `${t2(at.start)}–${t2(at.end)} s` : `${t2(at.start)} s`);

/** A queue of events by time, then by the order they were made: a binary heap, so a film of many beats stays n log n. */
function queue() {
  const a = [];
  let seq = 0;
  const less = (x, y) => (Math.abs(x.time - y.time) > EPS ? x.time < y.time : x.seq < y.seq);
  return {
    push(e) { e.seq = seq++; a.push(e); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (!less(a[i], a[p])) break; [a[i], a[p]] = [a[p], a[i]]; i = p; } },
    shift() {
      const top = a[0], last = a.pop();
      if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && less(a[l], a[m])) m = l; if (r < a.length && less(a[r], a[m])) m = r; if (m === i) break; [a[i], a[m]] = [a[m], a[i]]; i = m; } }
      return top;
    },
    get size() { return a.length; },
  };
}

export function scheduleOf(intent, kit) {
  const stops = new Map(kit.things.filter((t) => t.role === 'stop').map((t) => [t.id, t]));
  const centre = (id) => { const b = stops.get(id).box; return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
  const routes = new Map(intent.routes.map((r) => [r.id, r])), pieces = new Map(intent.pieces.map((p) => [p.id, p]));
  const labels = new Map(intent.labels.map((l) => [l.id, l])), keywords = new Map(intent.keywords.map((k) => [k.id, k]));
  const movers = [], showings = [], changes = [], closes = [], findings = [], flights = [], activity = [], open = new Map();
  let changesEnd = 0, lastFlight = null, lastChange = null;
  const locks = new Map();   // piece → its open change: a go of it waits until the change is done
  const q = queue(), homeZ = homeOf(intent, kit).home.z;
  const say = (planner, who, level, message, fix) => findings.push(finding(planner, who, level, message, fix));

  /** The earliest start at or after `t` for a change lasting `dur` that overlaps no flight, and the flight that pushed it. */
  // flights come one after another (one mover at a time), so they are in order of both leaves and settles: the first
  // that could overlap is found by halving, and only the ones that do are walked
  function clear(t, dur) {
    let by = null, lo = 0, hi = flights.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (flights[mid].settles <= t + EPS) lo = mid + 1; else hi = mid; }
    for (let i = lo; i < flights.length; i += 1) { const f = flights[i]; if (t + dur <= f.leaves + EPS) break; if (t < f.settles - EPS) { t = f.settles; by = f; } }
    return { start: t, by };
  }
  /** A change placed: it starts clear of every flight; past its phrase a warning names the flight it waited for. */
  function place(time, latest, dur, who, what, beat, seen = dur) {
    const { start, by } = clear(time, dur);
    if (start > latest + EPS && by) say('schedule', who, 'warn', `${quoted(who)} cannot ${what} while its phrase is said: ${together(by.pieces)} ${by.pieces.length > 1 ? 'travel' : 'travels'} until ${after(by.settles)} s (its phrase ${phraseText({ start: time, end: latest })}, beats[${beat}])`, `name a later phrase, or move beats[${by.beat}] earlier`);
    changesEnd = Math.max(changesEnd, start + dur);
    activity.push({ from: start, to: start + seen, what: `${who} ${what}s` });   // what a record sees change (seen.js)
    if (start + dur >= (lastChange?.to ?? -1)) lastChange = { who, to: start + dur };
    return start;
  }

  // a piece shown from the start is a showing from the start: its first hide ends it
  for (const p of intent.pieces) if (!p.hidden) { const s = { kind: 'piece', id: p.id, beat: null, enters: null, whole: 0, leaves: null, gone: null, stop: p.starts, text: null, why: `shown from the start at ${quoted(p.starts)}` }; showings.push(s); open.set(p.id, s); }
  for (const b of intent.beats) {
    const latest = (at) => at.end;
    if (b.verb === 'go') q.push({ time: b.at.start, kind: 'go', beat: b });
    else if (b.verb === 'show' || b.verb === 'hide') b.names.forEach((id, i) => {
      q.push({ time: b.at.start, latest: latest(b.at), kind: b.verb, id, stop: b.verb === 'show' ? b.stops[i] : null, beat: b });
      if (b.until !== null) q.push({ time: b.until, latest: b.untilEnd, kind: 'hide', id, beat: b });
    });
    else if (b.verb === 'keyword') q.push({ time: b.at.start, latest: latest(b.at), kind: 'keyword', id: b.id, beat: b });
    else if (b.verb === 'spot') { q.push({ time: b.at.start, latest: latest(b.at), kind: 'spot-in', beat: b }); q.push({ time: b.until, latest: b.untilEnd, kind: 'spot-out', beat: b }); }
    else if (b.verb === 'change') q.push({ time: b.steps.out.start, latest: b.steps.out.end, kind: 'out', beat: b });
    else closes.push({ thing: b.thing, at: b.at.start, until: b.until, why: b.why, beat: b.index });
  }

  while (q.size) {
    const e = q.shift(), b = e.beat;
    if (e.kind === 'go') {
      const lock = b.pieces.map((id) => locks.get(id)).find(Boolean);
      if (lock) { lock.waiting.push(e); continue; }   // the piece is in a change: the go waits for it to end
      const leaves = Math.max(e.time, lastFlight?.settles ?? 0, changesEnd), by = leaves <= e.time + EPS ? null : (lastFlight && leaves <= lastFlight.settles + EPS ? 'flight' : 'change');
      let dist = 0, from = b.from;
      for (const leg of b.chain) { const r = routes.get(leg.route), to = leg.reverse ? r.from.stop : r.to.stop, [a, c] = [centre(from), centre(to)]; dist += Math.hypot(c[0] - a[0], c[1] - a[1]); from = to; }
      const need = Math.max(CHOREOGRAPHY.travelLeast.value, dist / CHOREOGRAPHY.travelSpeed.value), avail = b.at.end - leaves;
      const id = b.pieces.join(' '), slowest = b.pieces.map((p) => pieces.get(p).role).sort((x, y) => settleOf(y) - settleOf(x))[0];
      let travel;
      if (b.seconds !== null) {
        travel = b.seconds;
        if (travel < need - EPS) say('schedule', id, 'warn', `${quoted(id)} is asked to reach ${quoted(b.to)} in ${span(travel)} s, faster than it may travel (it needs ${needText(need)} s)`, `seconds: ${after(need)} or more, or a stop nearer`);
      } else travel = Math.min(Math.max(avail, need), CHOREOGRAPHY.travelMost.value);
      if (leaves > b.at.end + EPS) {
        const waitedFor = by === 'flight' ? `${together(lastFlight.pieces)} ${lastFlight.pieces.length > 1 ? 'travel' : 'travels'} until ${after(lastFlight.settles)} s` : `${quoted(lastChange.who)} is still changing until ${after(changesEnd)} s`;
        const own = by === 'flight' && lastFlight.pieces.some((p) => b.pieces.includes(p));
        say('schedule', id, 'warn', `${quoted(id)} cannot leave inside its phrase (${phraseText(b.at)}): ${waitedFor}`, by === 'flight' && !own ? `name them in one breath, '(${[...new Set([...lastFlight.pieces, ...b.pieces])].join(' ')})', or a later phrase` : 'name a later phrase');
      } else if (b.seconds === null && avail < need - EPS) {
        const phrase = leaves <= b.at.start + EPS ? `its phrase lasts ${span(avail)} s` : `it leaves at ${t2(leaves)} s and its phrase ends at ${t2(b.at.end)} s`;
        say('schedule', id, 'warn', `${quoted(id)} needs ${needText(need)} s to reach ${quoted(b.to)}; ${phrase}, so it lands ${span(need - avail)} s after it ends`, 'name a longer phrase in at, or a stop nearer');
      }
      const arrives = leaves + travel, still = arrives + settleOf(slowest), settles = still + CHOREOGRAPHY.settle.value;
      const waited = leaves - b.at.start;
      const why = `${waited > EPS ? `waits ${span(waited)} s for ${by === 'flight' ? (lastFlight.pieces.some((p) => b.pieces.includes(p)) ? 'its own landing' : together(lastFlight.pieces)) : `${quoted(lastChange.who)} to finish`}, ` : ''}on its phrase (${phraseText(b.at)}): ${span(travel)} s (at least ${needText(need)} s, at most ${needText(CHOREOGRAPHY.travelMost.value)}); still ${t2(still)} s (${slowest} spring), settled ${after(settles)} s`;
      const mover = { id, pieces: [...b.pieces], beat: b.index, from: b.from, to: b.to, routes: b.chain.map((l) => l.route), reverse: b.chain.map((l) => l.reverse), leaves, arrives, still, settles, travel, need, spring: slowest, why };
      movers.push(mover);
      const flight = { pieces: b.pieces, leaves, still, settles, beat: b.index };
      flights.push(flight);
      lastFlight = flight;
      const [seenFrom, seenTo] = flightSeen(mover, homeZ, dist);
      activity.push({ from: seenFrom, to: seenTo, what: `${id} travels to ${b.to}` });
      continue;
    }
    if (e.kind === 'show' || e.kind === 'keyword') {
      const isPiece = pieces.has(e.id), isKeyword = e.kind === 'keyword';
      if (open.has(e.id)) { say('schedule', e.id, 'note', `${quoted(e.id)} is shown again at ${t2(e.time)} s while it is still shown (beats[${b.index}]): the second show is left out`, `hide it first, or leave beats[${b.index}] out`); continue; }
      const enters = place(e.time, e.latest, WHOLE, e.id, 'enter', b.index, ENTER_SEEN);
      const s = { kind: isKeyword ? 'keyword' : isPiece ? 'piece' : 'label', id: e.id, beat: b.index, enters, whole: enters + WHOLE, leaves: null, gone: null, stop: e.stop ?? null,
        text: isKeyword ? keywords.get(e.id).text : isPiece ? null : labels.get(e.id).text, why: `enters at ${t2(enters)} s${enters > e.time + EPS ? ` (asked ${t2(e.time)} s: it waits for the settle)` : ''}` };
      showings.push(s); open.set(e.id, s);
      if (isKeyword && b.until !== null) q.push({ time: Math.max(b.until, s.whole + readingNeed(s.text)), latest: Infinity, kind: 'hide', id: e.id, beat: b, read: b.until < s.whole + readingNeed(s.text) - EPS });
      continue;
    }
    if (e.kind === 'hide') {
      const s = open.get(e.id);
      if (!s) { say('schedule', e.id, 'note', `${quoted(e.id)} is hidden at ${t2(e.time)} s but is not shown then (beats[${b.index}]): left out`, `leave the hide out`); continue; }
      if (s.kind === 'piece' && locks.has(e.id)) { locks.get(e.id).waiting.push(e); continue; }
      const leaves = place(e.time, e.latest, EXIT, e.id, 'leave', b.index);
      s.leaves = leaves; s.gone = leaves + EXIT; open.delete(e.id);
      s.why += `; leaves at ${t2(leaves)} s${e.read ? ` — held to be read: ${needText(readingNeed(s.text))} s from whole (the reading law), past its until` : ''}`;
      continue;
    }
    if (e.kind === 'spot-in' || e.kind === 'spot-out') {
      if (e.kind === 'spot-in') { const enters = place(e.time, e.latest, WHOLE, `spot on ${b.thing}`, 'enter', b.index, ENTER_SEEN); showings.push(e.spot = { kind: 'spot', id: `spot:${b.index}`, on: b.thing, beat: b.index, enters, whole: enters + WHOLE, leaves: null, gone: null, why: `the veil eases in at ${t2(enters)} s` }); open.set(`spot:${b.index}`, e.spot); }
      else { const s = open.get(`spot:${b.index}`), leaves = place(Math.max(e.time, s.whole), e.latest, EXIT, `spot on ${b.thing}`, 'leave', b.index); s.leaves = leaves; s.gone = leaves + EXIT; open.delete(s.id); s.why += `, out at ${t2(leaves)} s`; }
      continue;
    }
    // a change: out → struck → in, each a change of its own; the piece rests from out until the new label is gone
    const { piece, steps } = b;
    if (e.kind === 'out') {
      const lock = { waiting: [] };
      locks.set(piece, lock);
      const out = place(e.time, e.latest, WHOLE, b.from, 'enter', b.index, ENTER_SEEN), old = { kind: 'label', id: b.from, beat: b.index, enters: out, whole: out + WHOLE, leaves: null, gone: null, text: labels.get(b.from).text, change: true, why: `the old label, out at ${t2(out)} s` };
      showings.push(old); open.set(b.from, old);
      const c = { piece, stop: b.stop, beat: b.index, out, struck: null, in: null, from: b.from, to: b.to, lock };
      changes.push(c);
      q.push({ time: Math.max(steps.struck.start, old.whole + readingNeed(old.text)), latest: steps.struck.end, kind: 'struck', beat: b, change: c, old });
      continue;
    }
    if (e.kind === 'struck') {
      const { change: c, old } = e, need = readingNeed(old.text), asked = steps.struck.end - old.whole;
      if (old.whole + need > steps.struck.end + EPS) say('schedule', old.id, 'warn', `the old label ${quoted(old.text)} reads ${span(Math.max(0, asked))} s whole by the end of its "struck" phrase (needs ${needText(need)})`, `move "struck" ${after(need - asked)} s later`);
      const struck = place(e.time, Infinity, WHOLE + EXIT, old.id, 'strike', b.index);
      c.struck = struck; old.leaves = struck + WHOLE; old.gone = struck + WHOLE + EXIT; old.struck = struck; open.delete(old.id);
      old.why += `; struck at ${t2(struck)} s, read ${span(struck - old.whole)} s whole (needs ${needText(need)}), gone ${t2(old.gone)} s`;
      q.push({ time: Math.max(steps.in.start, old.gone), latest: steps.in.end, kind: 'in', beat: b, change: c });
      continue;
    }
    if (e.kind === 'in') {
      const c = e.change, inn = place(e.time, e.latest, WHOLE, b.to, 'enter', b.index, ENTER_SEEN), text = labels.get(b.to).text, need = readingNeed(text);
      const fresh = { kind: 'label', id: b.to, beat: b.index, enters: inn, whole: inn + WHOLE, leaves: null, gone: null, text, change: true, why: `the new label, in at ${t2(inn)} s` };
      showings.push(fresh);
      c.in = inn;
      const leaves = place(fresh.whole + need, Infinity, EXIT, b.to, 'leave', b.index);
      fresh.leaves = leaves; fresh.gone = leaves + EXIT; fresh.why += `; read ${span(leaves - fresh.whole)} s whole (needs ${needText(need)}), taken in at ${t2(leaves)} s`;
      c.done = fresh.gone;
      locks.delete(piece);
      for (const w of c.lock.waiting) { w.time = Math.max(w.time, c.done); q.push(w); }
      delete c.lock;
    }
  }
  // shown to the end (no leave): the film's end, if given, is where each still showing stops
  const plannedRests = stillStretches(activity, showings, intent.ends, say);
  return { movers, showings, changes, closes, activity, plannedRests, findings };
}

/** The still stretches the plan leaves (see the module's header): planned rests, and notes for the rest. */
function stillStretches(activity, showings, ends, say) {
  const spans = [...activity].sort((a, b) => a.from - b.from), out = [], opening = CHOREOGRAPHY.opening.value;
  const gaps = [];
  let at = 0, prev = null;
  for (const s of spans) {
    if (s.from > at + EPS) gaps.push({ from: at, to: s.from, prev, next: s });
    if (s.to > at) { at = s.to; prev = s; }
  }
  if (ends !== null && ends > at + EPS) gaps.push({ from: at, to: ends, prev, next: null });
  for (const g of gaps) {
    const len = g.to - g.from, mid = Number(((g.from + g.to) / 2).toFixed(4));
    if (g.from < opening - EPS) {
      if (len > CHOREOGRAPHY.settle.value + EPS) say('schedule', 'opening', 'note', `the plan changes nothing from ${t2(g.from)} to ${t2(g.to)} s, inside the opening (no still stretch in the first ${opening} s): judged only if the kit moves something there`, `start a beat by ${after(g.from + CHOREOGRAPHY.settle.value)} s`);
      continue;
    }
    if (len <= CHOREOGRAPHY.unplannedRest.value + EPS) continue;
    const read = showings.filter((s) => s.text && s.enters !== null && Math.abs(s.enters + ENTER_SEEN - g.from) <= 1e-6), need = Math.max(0, ...read.map((s) => readingNeed(s.text)));
    const around = `${g.prev ? `after ${g.prev.what}` : 'from the start'}${g.next ? `, before ${g.next.what}` : ', to the film\'s end'}`;
    if (read.length && len <= Math.max(CHOREOGRAPHY.plannedRest.value, need) + 0.05) {
      out.push({ at: mid, why: `reading ${read.map((s) => quoted(s.text)).join(' and ')} (${span(len)} s)`, ...(Math.max(need, len) > CHOREOGRAPHY.plannedRest.value + EPS ? { most: Math.ceil(Math.max(need, len) * 100 - 1e-9) / 100 } : {}) });
    } else if (len <= CHOREOGRAPHY.plannedRest.value + EPS) out.push({ at: mid, why: `${around} (${span(len)} s)` });
    else say('schedule', `still at ${t2(g.from)} s`, 'note', `the plan leaves the screen still ${span(len)} s from ${t2(g.from)} s (${around}): the rests critic warns unless the kit moves something there`, 'add a beat there, or shorten the pause');
  }
  return out;
}
