/**
 * The still stretches a plan leaves (design §4 R9, §9): what the rests critic will measure on the drawn film, read from
 * what a record sees change — the schedule's flights and changes (seen.js) and the camera's pushes (pushSeen) together.
 *
 *   pushSeen(push, home, close, safe)   [[from, to], [from, to]]: the parts of a push in and back a record sees moving
 *   stillsOf({schedule, pushes, framings, safe, ends}) → {plannedRests, findings}
 *
 * Every stretch is kept CHOREOGRAPHY.sampleMargin under the limit it is judged by: up to 0.5 s nothing; a reading hold
 * (a stretch that opens as a text's entrance stops being seen) up to what the reading law allows while that text is read
 * (reading.js · readingHoldMost), a planned rest that names it (`reads`); any other up to 1.0 s, a planned rest; longer,
 * a note (the kit may move something there, which the planner cannot see). In the opening 6 s a stretch of
 * CHOREOGRAPHY.openingStill (0.5 s) or more is a note. A camera move is motion here, as it is to the rests critic: it is
 * seen while any drawn point of the kit (the corners of its things, the ends of its routes — their hull, since a view's
 * step is affine in the point) moves 0.2 px a frame or more.
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { ENTER_SEEN, SEEN_RATE } from './seen.js';
import { readingHoldMost } from '../reading.js';
import { minJerk } from '../../timing/minJerk.js';
import { between } from './views.js';
import { finding } from './findings.js';
import { quoted, after, span } from '../words.js';

const EPS = 1e-9;
const t2 = (t) => t.toFixed(2);

/** The hull of a set of points (Andrew's monotone chain): the max of an affine step over them is at one of these. */
function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo.at(-2), lo.at(-1), q) <= 0) lo.pop(); lo.push(q); }
  for (const q of [...p].reverse()) { while (up.length >= 2 && cross(up.at(-2), up.at(-1), q) <= 0) up.pop(); up.push(q); }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
}

/** The part of a move from view a to view b over [t0, t0 + seconds] a record sees moving: a drawn point (`points`, the
 *  hull of the kit's) stepping more than 0.2 px a frame, read at SEEN_RATE. */
function seenMove(a, b, t0, seconds, safe, points) {
  const dt = 1 / SEEN_RATE, least = CHOREOGRAPHY.moving.value * CHOREOGRAPHY.filmRate.value * dt;
  const at = (t) => between(a, b, minJerk((t - t0) / seconds), safe);
  const step = (t) => { const [u, v] = [at(t), at(t + dt)]; return points.some(([x, y]) => Math.hypot((x * v.z + v.tx) - (x * u.z + u.tx), (y * v.z + v.ty) - (y * u.z + u.ty)) > least); };
  // minimum-jerk progress is one bell: the first and last moving moments are found by halving, 40 steps whatever the length
  const halve = (lo, hi, up) => { for (let k = 0; k < 40; k += 1) { const mid = (lo + hi) / 2; if (step(mid) === up) hi = mid; else lo = mid; } return hi; };
  const top = t0 + Math.max(0, seconds / 2 - dt / 2);
  if (!step(top)) return null;
  return [halve(t0, top, true), Math.min(t0 + seconds, halve(top, t0 + seconds, false) + dt)];
}

export function pushSeen(push, home, close, safe, points) {
  const inn = seenMove(home, close, push.at, push.inSeconds, safe, points);
  const from = push.until < push.at + push.inSeconds ? between(home, close, minJerk((push.until - push.at) / push.inSeconds), safe) : close;
  return [inn, seenMove(from, home, push.until, push.backSeconds, safe, points)].filter(Boolean);
}

export function stillsOf({ schedule, pushes, framings, safe, ends, kit, routes = [] }) {
  const findings = [], say = (planner, who, level, message, fix) => findings.push(finding(planner, who, level, message, fix));
  const points = hull([...kit.things.flatMap((t) => [[t.box[0], t.box[1]], [t.box[2], t.box[1]], [t.box[2], t.box[3]], [t.box[0], t.box[3]]]), ...routes.flatMap((r) => [r.points[0], r.points.at(-1)])]);
  const camera = pushes.flatMap((p) => pushSeen(p, framings.home, framings[p.framing], safe, points).map(([from, to]) => ({ from, to, what: `the camera's push (${p.framing})` })));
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
  const margin = CHOREOGRAPHY.sampleMargin.value;
  for (const g of gaps) {
    const len = g.to - g.from, mid = Number(((g.from + g.to) / 2).toFixed(4)), seen = len + margin;   // what a record may read
    if (g.from < opening - EPS) {
      if (seen >= CHOREOGRAPHY.openingStill.value - EPS) say('schedule', 'opening', 'note', `the plan changes nothing from ${t2(g.from)} to ${t2(g.to)} s, inside the opening (no still stretch of ${span(CHOREOGRAPHY.openingStill.value)} s or more in the first ${opening} s): judged only if the kit moves something there`, `start a beat by ${after(g.from + CHOREOGRAPHY.openingStill.value - margin)} s`);
      // a stretch that runs out of the opening may be sampled as starting after it (the first sample past 6 s): it is
      // classed as any other stretch too, so the rests critic finds it planned or noted either way
      if (g.to < opening + EPS) continue;
    }
    if (seen <= CHOREOGRAPHY.unplannedRest.value + EPS) continue;
    const read = showings.filter((s) => s.text && s.enters !== null && Math.abs(s.enters + ENTER_SEEN - g.from) <= 1e-6);
    const around = `${g.prev ? `after ${g.prev.what}` : 'from the start'}${g.next ? `, before ${g.next.what}` : ', to the film\'s end'}`;
    // a reading hold names what is read: the critic computes its limit from the reading law (reading.js), never from us
    const reading = read.length ? read.reduce((a, b) => (readingHoldMost(b.text) > readingHoldMost(a.text) ? b : a)) : null;
    if (seen <= CHOREOGRAPHY.plannedRest.value + EPS) out.push({ at: mid, why: `${reading ? `reading ${quoted(reading.text)}` : around} (${span(len)} s)`, ...(reading ? { reads: reading.text } : {}) });
    else if (reading && seen <= readingHoldMost(reading.text) + EPS) out.push({ at: mid, why: `reading ${quoted(reading.text)} (${span(len)} s)`, reads: reading.text });
    else say('schedule', `still at ${t2(g.from)} s`, 'note', `the plan leaves the screen still ${span(len)} s from ${t2(g.from)} s (${around}): the rests critic warns unless the kit moves something there`, 'add a beat there, or shorten the pause');
  }
  return out;
}
