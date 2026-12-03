/**
 * What a sampled record sees of a change: a record shows something changing for less time than the change lasts — an
 * alpha's last steps under one 8-bit level a sample, a piece's first and last motion under 0.2 px a frame, a camera's
 * first and last creep — and round 1's critics read only what is seen.
 *
 *   SEEN_RATE                     60 a second: the finest rate the plan promises, where each sample's alpha step is
 *                                 smallest, so an alpha's change is seen for the shortest time
 *   enterSeen(amplitude)          seconds after an entrance starts that its drawn alpha (the text spring × amplitude: 1 for
 *                                 a label, 1 − share for a spot's veil) still steps by a level a sample
 *   flightSeen(m, zoom, length)   [from, to]: the part of a flight a record sees moving (its ride on the minimum-jerk law,
 *                                 its run past on its spring), at `zoom` over a way `length` px long
 *
 * WHY: the still stretches the plan promises must hold on the drawn film at 15, 30 and 60 samples a second. Each change
 * is read here as briefly as any of those rates sees it (60 for an alpha; a speed, which the critics read per second, at
 * its own threshold), and the planners keep CHOREOGRAPHY.sampleMargin under each limit for the rest (stills.js).
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { minJerk } from '../../timing/minJerk.js';
import { alphaAt, swing } from './time.js';

export const SEEN_RATE = 60;
const LEVEL = CHOREOGRAPHY.seen.value, STEP = 1 / 240;
/** The speed a record reads as motion, world px a second at zoom 1: 0.2 px a frame at 30 frames a second. */
const SPEED = CHOREOGRAPHY.moving.value * CHOREOGRAPHY.filmRate.value;

/** The last moment from which one sample's step still changes `f` by at least `least`, scanning [0, span]. */
function lastSeen(f, span, least, dt) {
  let last = 0;
  for (let t = 0; t <= span + 1e-9; t += STEP) if (Math.abs(f(t + dt) - f(t)) >= least) last = t + dt;
  return Math.min(span, last);
}

const entrances = new Map();
export function enterSeen(amplitude = 1) {
  if (!entrances.has(amplitude)) entrances.set(amplitude, lastSeen((t) => amplitude * alphaAt(t, { enters: 0, leaves: null }), 2, LEVEL, 1 / SEEN_RATE));
  return entrances.get(amplitude);
}
export const ENTER_SEEN = enterSeen(1);

const memo = new Map();
export function flightSeen(m, zoom, length) {
  const travel = m.arrives - m.leaves, least = SPEED / zoom / SEEN_RATE, key = `${travel}|${length}|${m.spring}|${zoom}`;
  if (!memo.has(key)) {
    const ride = (t) => length * minJerk(t / travel), past = (t) => CHOREOGRAPHY.runPast.value * swing(t, m.spring), dt = 1 / SEEN_RATE;
    // the ride's step grows over its first half and shrinks over its second (minimum jerk is one bell): its first and last
    // seen moments are found by halving, a fixed 40 steps however long the ride; the run past is scanned over its own
    // settle (a role's spring, under CHOREOGRAPHY.springSettleMost), never over a length the caller sets
    const step = (t) => Math.abs(ride(t + dt) - ride(t)) > least;
    const halve = (lo, hi, up) => { for (let k = 0; k < 40; k += 1) { const mid = (lo + hi) / 2; if (step(mid) === up) hi = mid; else lo = mid; } return hi; };
    const top = Math.max(0, travel / 2 - dt / 2), moves = step(top);
    const first = moves ? halve(0, top, true) : travel, rideEnd = moves ? halve(top, travel, false) + dt : 0;
    const pastEnd = lastSeen(past, Math.min(m.still - m.arrives, CHOREOGRAPHY.springSettleMost.value), least, dt);
    memo.set(key, [first, pastEnd > 0 ? travel + pastEnd : Math.min(travel, rideEnd)]);
    if (memo.size > 4096) memo.delete(memo.keys().next().value);
  }
  const [a, b] = memo.get(key);
  return [m.leaves + a, m.leaves + b];
}
