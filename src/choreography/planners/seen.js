/**
 * What a sampled record sees of a change: when a drawn record at the film rate (CHOREOGRAPHY.filmRate, 30 a second) shows
 * something changing, which is shorter than the change itself — an alpha's last steps under one 8-bit level a frame, a
 * piece's first and last motion under 0.2 px a frame, are drawn but not seen as change by round 1's critics.
 *
 *   ENTER_SEEN            seconds after an entrance starts that its alpha still steps by a level or more a frame
 *   flightSeen(m, zoom, length)   [from, to]: the part of a flight a record sees moving (its ride on the minimum-jerk law,
 *                         its run past on its spring), at `zoom` (world px → frame px) over a way `length` px long
 *
 * WHY: the still stretches the schedule plans must be the ones a critic measures, or a planned rest the plan lists as 1.0 s
 * reads 1.1 s on the drawn film. Read at the film rate (the finest the critics are tuned to) and at home's zoom (the
 * least the plan shows: a close only makes motion faster on the frame) — so a stretch the schedule counts is never shorter
 * than the one a critic measures by more than one sample interval, which the critics forgive (../slack.js).
 */
import { CHOREOGRAPHY, SPRING_ROLES } from '../numbers.js';
import { minJerk } from '../../timing/minJerk.js';
import { alphaAt } from './time.js';

const RATE = CHOREOGRAPHY.filmRate.value, LEVEL = CHOREOGRAPHY.seen.value, STEP = 1 / 240;

/** The last moment from which a step of one frame still changes `f` by at least `least`, scanning [0, span]. */
function lastSeen(f, span, least) {
  let last = 0;
  for (let t = 0; t <= span + 1e-9; t += STEP) if (Math.abs(f(t + 1 / RATE) - f(t)) >= least) last = t + 1 / RATE;
  return Math.min(span, last);
}

export const ENTER_SEEN = lastSeen((t) => alphaAt(t, { enters: 0, leaves: null }), 2, LEVEL);

/** A damped swing peaking at 1 (sampler.js · swing, the landing's run past). */
function swing(tau, role) {
  const { zeta, hz } = SPRING_ROLES[role], w = 2 * Math.PI * hz;
  if (!(zeta < 1) || tau <= 0) return 0;
  const wd = w * Math.sqrt(1 - zeta * zeta), peak = Math.atan(wd / (zeta * w)) / wd, f = (x) => Math.exp(-zeta * w * x) * Math.sin(wd * x);
  return f(tau) / f(peak);
}

const memo = new Map();
export function flightSeen(m, zoom, length) {
  const travel = m.arrives - m.leaves, least = CHOREOGRAPHY.moving.value / zoom, key = `${travel}|${length}|${m.spring}|${zoom}`;
  if (!memo.has(key)) {
    const ride = (t) => length * minJerk(t / travel), past = (t) => CHOREOGRAPHY.runPast.value * swing(t, m.spring);
    // the ride's step a frame grows over its first half and shrinks over its second (minimum jerk is one bell): its first
    // and last seen moments are found by halving, a fixed 40 steps however long the ride; the run past is scanned over
    // its own settle (a role's spring, under a second), never over a length the caller sets
    const step = (t) => Math.abs(ride(t + 1 / RATE) - ride(t)) > least;
    const halve = (lo, hi, up) => { for (let k = 0; k < 40; k += 1) { const mid = (lo + hi) / 2; if (step(mid) === up) hi = mid; else lo = mid; } return hi; };
    const top = Math.max(0, travel / 2 - 1 / (2 * RATE)), moves = step(top);
    const first = moves ? halve(0, top, true) : travel, rideEnd = moves ? halve(top, travel, false) + 1 / RATE : 0;
    const pastEnd = lastSeen(past, Math.min(m.still - m.arrives, 2), least + 1e-12);
    memo.set(key, [first, pastEnd > 0 ? travel + pastEnd : Math.min(travel, rideEnd)]);
    if (memo.size > 4096) memo.delete(memo.keys().next().value);
  }
  const [a, b] = memo.get(key);
  return [m.leaves + a, m.leaves + b];
}

export { swing };
