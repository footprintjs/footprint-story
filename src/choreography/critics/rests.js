/**
 * R9 · `rests`: motion measured. Where nothing on the screen changes, the film rests; a rest the plan lists
 * (`plannedRests: [{at, why, reads?}]`) lasts at most 1.0 s — one that `reads` a text, what the reading law gives it
 * (reading.js · readingHoldMost, 0.44.0) — any other at most 0.5 s, and the opening 6 s hold no still stretch of 0.5 s or
 * more (CHOREOGRAPHY.openingStill, 0.44.0: the trial's detector's own threshold). A still read from samples is never
 * longer than the real one, so the read value is judged as it is (no slack: a slack let a real overrun through).
 *
 *   measure → one entry per still stretch: {who: null, value: its seconds, basis: {from, to, planned: why | null,
 *             opening, limit}}; one clear entry when the screen never stands still
 *   finding → "still 1.07 s at 101.2 s, not a planned rest (unplanned: at most 0.5 s; planned: 1.0 s)" · fix "shorten
 *             the hold before it by 0.6 s, or start the fade sooner"; "still 0.6 s in the opening (at 2.0 s; the first
 *             6 s keep moving)"
 *
 * The screen changes between two samples when any mark enters, leaves, or changes its alpha or sig, or its box on the
 * frame moves faster than 0.2 px a frame (marks.js · stepMost) — a camera move is motion here. A still stretch runs from a sample to the last sample
 * after it that nothing changed in; its seconds are the time between the two. A planned rest is
 * a still stretch that holds its `at`. A stretch that runs off an end of the record is judged as far as it is seen: past
 * its limit already, a warning; short of it, a note — it may run on past the record.
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { defineCritic, warn, note } from './critic.js';
import { indexOf, stepMost } from '../marks.js';
import { boxDiff } from '../boxes.js';
import { moment, span, up } from '../words.js';
import { readingHoldMost } from '../reading.js';

/** Whether anything on the screen changed between two samples (in frame px: a camera move counts). */
function changed(a, b) {
  const ia = indexOf(a), ib = indexOf(b), level = CHOREOGRAPHY.seen.value, most = stepMost(b.t - a.t);
  const differs = (x, y) => !x || !y || x.sig !== y.sig || Math.abs(x.alpha - y.alpha) >= level || boxDiff(x.box, y.box) > most;
  if (ia.byId.size !== ib.byId.size || ia.unowned.length !== ib.unowned.length) return true;
  for (const [id, m] of ia.byId) if (differs(m, ib.byId.get(id))) return true;
  return ia.unowned.some((m, u) => differs(m, ib.unowned[u]));
}

export const rests = defineCritic({
  name: 'rests',
  limit: CHOREOGRAPHY.unplannedRest.value,
  idle: 'one frame shows no motion: the record needs two frames or more',
  measure({ drawn: frames, plan }) {
    if (frames.length < 2) return null;
    const out = [], planned = plan.plannedRests ?? [], opening = CHOREOGRAPHY.opening.value;
    for (let k = 0; k + 1 < frames.length;) {
      let end = k;
      while (end + 1 < frames.length && !changed(frames[end], frames[end + 1])) end += 1;
      if (end === k) { k += 1; continue; }
      const from = frames[k].t, to = frames[end].t, rest = planned.find((r) => r.at >= from - 1e-9 && r.at <= to + 1e-9);
      const inOpening = from < opening - 1e-9;
      const limit = inOpening ? CHOREOGRAPHY.openingStill.value : rest ? (rest.reads !== undefined ? readingHoldMost(rest.reads) : CHOREOGRAPHY.plannedRest.value) : CHOREOGRAPHY.unplannedRest.value;
      const cut = k === 0 && end === frames.length - 1 ? 'both' : k === 0 ? 'start' : end === frames.length - 1 ? 'end' : null;
      out.push({ who: null, value: to - from, basis: { from, to, planned: rest?.why ?? null, opening: inOpening, limit, cut } });
      k = end;
    }
    return out.length ? out : [{ who: null, value: 0, basis: { from: null, to: null, planned: null, opening: false, limit: CHOREOGRAPHY.unplannedRest.value } }];
  },
  finding(value, who, basis) {
    if (!(value > basis.limit + 1e-9)) {
      // a stillness the record cuts short of its limit may run on past it: said, never passed in silence
      if (!basis.cut) return null;
      const where = { start: 'the record starts on', end: 'the record ends on', both: 'the whole record is' }[basis.cut];
      return note(`${where} a still screen (${span(value)} s from ${moment(basis.from)} s): how long it rests is not known (at most ${span(basis.limit)} s)`, `check a record that ${basis.cut === 'end' ? 'runs past the stillness' : basis.cut === 'start' ? 'starts before the stillness' : 'starts before the stillness and runs past it'}`);
    }
    const planned = CHOREOGRAPHY.plannedRest.value.toFixed(1), unplanned = CHOREOGRAPHY.unplannedRest.value.toFixed(1), over = up(value - basis.limit, 1);
    if (basis.opening) return warn(`still ${span(value)} s in the opening (at ${moment(basis.from)} s; the first ${CHOREOGRAPHY.opening.value} s hold no still stretch of ${span(CHOREOGRAPHY.openingStill.value)} s or more)`, `start the next change sooner, or move the rest past ${CHOREOGRAPHY.opening.value} s`);
    if (basis.planned !== null) return warn(`the planned rest at ${moment(basis.from)} s (${basis.planned}) is still ${span(value)} s (planned: at most ${basis.limit === CHOREOGRAPHY.plannedRest.value ? planned : span(basis.limit)} s)`, `shorten it by ${over} s`);
    return warn(`still ${span(value)} s at ${moment(basis.from)} s, not a planned rest (unplanned: at most ${unplanned} s; planned: ${planned} s)`, `shorten the hold before it by ${over} s, or start the fade sooner`);
  },
});
