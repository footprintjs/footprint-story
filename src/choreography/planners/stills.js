/**
 * The still stretches a plan leaves (design §4 R9, §9): what the rests critic will measure on the drawn film, read from
 * what a record sees change — the schedule's flights and changes (seen.js) and the camera's pushes (pushSeen) together.
 *
 *   pushSeen(push, home, close, safe)   [[from, to], [from, to]]: the parts of a push in and back a record sees moving
 *   stillsOf({schedule, pushes, framings, safe, ends}) → {plannedRests, findings}
 *
 * Up to 0.5 s nothing; a reading hold (a stretch that opens as a text's entrance stops being seen) up to that text's
 * reading time, its `most` that hold's length (the reading time, plus the entrance's last steps too faint to see), and any
 * other up to 1.0 s, a planned rest; longer, a note (the kit may move something there, which the planner cannot see); any
 * in the opening 6 s, a note. A camera move is motion here, as it is to the rests critic.
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { ENTER_SEEN } from './seen.js';
import { readingNeed } from './time.js';
import { minJerk } from '../../timing/minJerk.js';
import { between } from './views.js';
import { finding } from './findings.js';
import { quoted, after, span } from '../words.js';

const EPS = 1e-9;
const t2 = (t) => t.toFixed(2);

/** The part of a move from view a to view b over [t0, t0 + seconds] a record at the film rate sees moving: the frame's
 *  corners (the furthest any mark can sit from the safe centre) stepping more than CHOREOGRAPHY.moving a frame. */
function seenMove(a, b, t0, seconds, safe) {
  const rate = CHOREOGRAPHY.filmRate.value, least = CHOREOGRAPHY.moving.value, corners = [[0, 0], [1600, 0], [1600, 900], [0, 900]];
  const worldCorners = corners.map(([x, y]) => [(x - a.tx) / a.z, (y - a.ty) / a.z]).concat(corners.map(([x, y]) => [(x - b.tx) / b.z, (y - b.ty) / b.z]));
  const at = (t) => between(a, b, minJerk((t - t0) / seconds), safe);
  const step = (t) => { const [u, v] = [at(t), at(t + 1 / rate)]; return worldCorners.some(([x, y]) => Math.hypot((x * v.z + v.tx) - (x * u.z + u.tx), (y * v.z + v.ty) - (y * u.z + u.ty)) > least); };
  // minimum-jerk progress is one bell: the first and last moving moments are found by halving, 40 steps whatever the length
  const halve = (lo, hi, up) => { for (let k = 0; k < 40; k += 1) { const mid = (lo + hi) / 2; if (step(mid) === up) hi = mid; else lo = mid; } return hi; };
  const top = t0 + Math.max(0, seconds / 2 - 1 / (2 * rate));
  if (!step(top)) return null;
  return [halve(t0, top, true), Math.min(t0 + seconds, halve(top, t0 + seconds, false) + 1 / rate)];
}

export function pushSeen(push, home, close, safe) {
  const inn = seenMove(home, close, push.at, push.inSeconds, safe);
  const from = push.until < push.at + push.inSeconds ? between(home, close, minJerk((push.until - push.at) / push.inSeconds), safe) : close;
  return [inn, seenMove(from, home, push.until, push.backSeconds, safe)].filter(Boolean);
}

export function stillsOf({ schedule, pushes, framings, safe, ends }) {
  const findings = [], say = (planner, who, level, message, fix) => findings.push(finding(planner, who, level, message, fix));
  const camera = pushes.flatMap((p) => pushSeen(p, framings.home, framings[p.framing], safe).map(([from, to]) => ({ from, to, what: `the camera's push (${p.framing})` })));
  const plannedRests = stillStretches([...schedule.activity, ...camera], schedule.showings, ends, say);
  return { plannedRests, findings, activity: [...schedule.activity, ...camera] };
}

/** The still stretches the plan leaves (see the module's header): planned rests, and notes for the rest. */
export function stillStretches(activity, showings, ends, say) {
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
      // a stretch that runs out of the opening may be sampled as starting after it (the first sample past 6 s): it is
      // classed as any other stretch too, so the rests critic finds it planned or noted either way
      if (g.to < opening + EPS) continue;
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
