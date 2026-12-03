/**
 * R9 · `rests`: motion measured. Where nothing on the screen changes, the film rests; a rest the plan lists
 * (`plannedRests: [{at, why, most?}]`) lasts at most its own `most` (0.44.0), else 1.0 s, any other at most 0.5 s, and the
 * opening 6 s hold no still stretch at all. A stretch's length is read from samples, so it is a finding only when it is over
 * its limit by more than the sample interval at its ends (slack.js).
 *
 *   measure → one entry per still stretch: {who: null, value: its seconds, basis: {from, to, planned: why | null,
 *             opening, limit}}; one clear entry when the screen never stands still
 *   finding → "still 1.07 s at 101.2 s, not a planned rest (unplanned: at most 0.5 s; planned: 1.0 s)" · fix "shorten
 *             the hold before it by 0.6 s, or start the fade sooner"; "still 0.6 s in the opening (at 2.0 s; the first
 *             6 s keep moving)"
 *
 * The screen changes between two samples when any mark enters, leaves, or changes its alpha or sig, or its box on the
 * frame moves faster than 0.2 px a frame (marks.js · stepMost) — a camera move is motion here. A still stretch runs from a sample to the last sample
 * after it that nothing changed in; its seconds are the time between the two. In the opening a stillness counts once it
 * outlasts the settle gap (0.15 s): a pause shorter than a mover's own settle is part of the motion. A planned rest is
 * a still stretch that holds its `at`. A stretch that runs off an end of the record is judged as far as it is seen: past
 * its limit already, a warning; short of it, a note — it may run on past the record.
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { defineCritic, warn, note } from './critic.js';
import { indexOf, stepMost } from '../marks.js';
import { boxDiff } from '../boxes.js';
import { moment, span, up } from '../words.js';
import { slackOf, past } from '../slack.js';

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
      const limit = inOpening ? CHOREOGRAPHY.settle.value : rest ? rest.most ?? CHOREOGRAPHY.plannedRest.value : CHOREOGRAPHY.unplannedRest.value;
      const cut = k === 0 && end === frames.length - 1 ? 'both' : k === 0 ? 'start' : end === frames.length - 1 ? 'end' : null;
      out.push({ who: null, value: to - from, basis: { from, to, planned: rest?.why ?? null, opening: inOpening, limit, cut, slack: slackOf(frames, k, end) } });
      k = end;
    }
    return out.length ? out : [{ who: null, value: 0, basis: { from: null, to: null, planned: null, opening: false, limit: CHOREOGRAPHY.unplannedRest.value } }];
  },
  finding(value, who, basis) {
    if (!past(value - basis.limit, basis.slack ?? 0)) {
      // a stillness the record cuts short of its limit may run on past it: said, never passed in silence
      if (!basis.cut) return null;
      const where = { start: 'the record starts on', end: 'the record ends on', both: 'the whole record is' }[basis.cut];
      return note(`${where} a still screen (${span(value)} s from ${moment(basis.from)} s): how long it rests is not known (at most ${span(basis.limit)} s)`, `check a record that ${basis.cut === 'end' ? 'runs past the stillness' : basis.cut === 'start' ? 'starts before the stillness' : 'starts before the stillness and runs past it'}`);
    }
    const planned = CHOREOGRAPHY.plannedRest.value.toFixed(1), unplanned = CHOREOGRAPHY.unplannedRest.value.toFixed(1), over = up(value - basis.limit, 1);
    if (basis.opening) return warn(`still ${span(value)} s in the opening (at ${moment(basis.from)} s; the first ${CHOREOGRAPHY.opening.value} s keep moving)`, `start the next change sooner, or move the rest past ${CHOREOGRAPHY.opening.value} s`);
    if (basis.planned !== null) return warn(`the planned rest at ${moment(basis.from)} s (${basis.planned}) is still ${span(value)} s (planned: at most ${basis.limit === CHOREOGRAPHY.plannedRest.value ? planned : span(basis.limit)} s)`, `shorten it by ${over} s`);
    return warn(`still ${span(value)} s at ${moment(basis.from)} s, not a planned rest (unplanned: at most ${unplanned} s; planned: ${planned} s)`, `shorten the hold before it by ${over} s, or start the fade sooner`);
  },
});
