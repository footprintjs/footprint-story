/**
 * Feet: where each foot of a body with legs is, step by step. A foot on the ground stays where it was put until it is lifted;
 * the body goes over it and the knees take up the rest (model3d/body.js).
 *
 * Each foot has its own list of changes, read as every track is: the last one begun by t says where it is.
 *   a step   {at, lift, land, from, to, high, off, heel}  the heel comes up at `at`, the foot leaves the ground at `lift` and lands at `land`
 *   a ride   {at, rides, away, twist, roll, higher}       from here on it goes with the body: a hop, a glide, a small turn
 *   a stand  {at, stands, from}                           from here on it stays where it is, whatever the body does
 * Before the first change a foot goes with its body. `from` and `to` are the ground a body would stand on for the foot to be
 * where it is, so a model's own stance is kept however its feet are drawn. `from.up` is how far off the ground it was: a foot
 * whose body was cut short in the air, or that was cut short in a step, comes down as softly as a body does.
 */
import { minJerk } from '../timing/minJerk.js';
import { offRides } from './ride.js';
import { MOVES_3D, current, placeAt, turnAt } from './tracks.js';
import { BOTH_DOWN, WALK, strideFor, timeOf } from './walk.js';

const DEG = Math.PI / 180, OTHER = Object.freeze({ left: 'right', right: 'left' });
const SIDES = Object.freeze(['left', 'right']);
const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);

/** Where a body puts a foot that goes with it: under it, as far off the ground as it is. */
const bodyAt = (track, t) => { const { at, ground } = placeAt(track, t); return { at, turn: turnAt(track, t), up: at[1] - ground[1] }; };
/** How much is left, at t, of how a foot was as a change began: none once it lands. */
const left = (m, t) => 1 - minJerk((t - m.at) / (m.land === undefined ? MOVES_3D.gather : Math.min(MOVES_3D.gather, m.land - m.at)));
/** A foot put down where it was: what was left of its height, let go. */
const lowered = ({ at, up }, k) => ({ at: [at[0], at[1] - up * (1 - k), at[2]], up: up * k });

/** Where a foot is at t: {at, turn, roll, up}, in the places its body has by then: it may have got off what both were on. `roll` is up on its toes above 0 and on its heel below; `up` how far it is off the ground. */
export function footAt(track, feet, side, t) {
  const m = current(feet[side], t);
  if (!m) return { ...bodyAt(track, t), roll: 0 };
  const k = left(m, t);
  if (m.rides) {
    const { at, turn, up } = bodyAt(track, t);
    return { at: at.map((v, i) => v + m.away[i] * k), turn: turn + m.twist * k, roll: m.roll * k, up: up + m.higher * k };
  }
  return offRides(track, m.at, t, plantedAt(m, k, t));
}
/** A foot that is put down, or on its way there, `k` left of how it was. */
function plantedAt(m, k, t) {
  const { from, to } = m;
  if (m.stands) return { ...lowered(from, k), turn: from.turn, roll: from.roll * k };
  if (t < m.lift) return { ...lowered(from, k), turn: from.turn, roll: from.roll + (m.off - from.roll) * minJerk((t - m.at) / (m.lift - m.at)) };
  const u = (t - m.lift) / (m.land - m.lift), s = minJerk(u);
  if (u >= 1) return { at: to.at, turn: to.turn, roll: m.heel * (1 - minJerk((t - m.land) / m.flat)), up: 0 };
  const at = mix(lowered(from, 0).at, to.at, s), up = m.high * 16 * (u * (1 - u)) ** 2 + from.up * k, off = m.lift > m.at ? m.off : from.roll;
  return { at: [at[0], at[1] + up, at[2]], turn: from.turn + (to.turn - from.turn) * s, roll: off * (1 - minJerk(u / 0.6)) + m.heel * minJerk((u - 0.5) / 0.5), up };
}

/** Both feet at t, {left, right}: {at, turn, roll} each; null for a body with no legs, and for a plan kept from before feet were planned. */
export const feetAt = (track, t) => (track.feet ? Object.fromEntries(SIDES.map((side) => { const { at, turn, roll } = footAt(track, track.feet, side, t); return [side, { at, turn, roll }]; })) : null);

/** One walk's steps, those begun before it is over: the lead foot, the other, and so on, the last bringing the feet together. A foot
 *  that is `up` already goes first, from where it is: the other holds the body meanwhile. */
function stepAlong(track, step, m, until, long, up) {
  if (up) m.walk.lead = m.walk.wait ? OTHER[up] : up;
  const { steps: n, lead, wait, step: T } = m.walk, ground = (k) => mix(m.from, m.to, k / n), way = Math.atan2(m.to[0] - m.from[0], m.to[2] - m.from[2]);
  // a foot rolls from heel to toe only as far as it is going forward; a small step hardly rolls at all
  const big = Math.min(1, Math.hypot(m.to[0] - m.from[0], m.to[2] - m.from[2]) / n / (0.7 * long)), rolls = (t) => big * Math.max(0, Math.cos(way - turnAt(track, t) * DEG)), high = WALK.lift * long * (0.55 + 0.45 * big);
  const add = (side, more) => { if (more.at < until) step(side, { flat: BOTH_DOWN * T, heel: 0, high, ...more }); };
  if (wait) add(OTHER[lead], { at: m.at, lift: up ? m.at : m.at + wait * 0.2, land: m.at + wait, off: 12, to: { at: ground(0), turn: turnAt(track, m.at) + m.walk.turned * WALK.open } });
  for (let k = 1; k <= n + 1; k++) {
    const land = timeOf(m, k), first = k === 1, lift = first && up && !wait ? m.at : timeOf(m, k - 1 + BOTH_DOWN);
    add(k % 2 ? lead : OTHER[lead], { at: first ? timeOf(m, 0) : timeOf(m, k - 1.3), lift, land, off: (first ? 0.45 : 1) * WALK.toeOff * rolls(lift), heel: k > n ? 0 : -WALK.heel * rolls(land),
      // it is put down the way the body will face while it stands on it, and at the end the way the body does
      to: { at: ground(Math.min(k, n)), turn: turnAt(track, k < n ? timeOf(m, k + 0.6) : timeOf(m, n + 1)) } });
  }
}

/** A turn on the spot from `from` to `until`: pairs of small steps, the foot on the side it turns to first, or the one that is `up` already. */
function stepRound(track, step, { from, until }, c, up) {
  const start = turnAt(track, from), by = turnAt(track, until) - start, pairs = Math.max(1, Math.ceil(Math.abs(by) / WALK.apart - 1e-9)), slot = (until - from) / (2 * pairs), long = Math.min(slot, strideFor(c.legs, c.height).seconds), lead = up ?? (by > 0 ? 'left' : 'right');
  for (let i = 0; i < 2 * pairs; i++) {
    const at = Math.max(from, from + (i + 0.5) * slot - long / 2), pair = Math.floor(i / 2) + 1;
    step(i % 2 ? OTHER[lead] : lead, { at, lift: at + long * 0.2, land: at + long, flat: long * 0.2, off: 12, heel: 0, high: WALK.lift * 0.6 * c.legs.long, to: { at: placeAt(track, until).at, turn: pair === pairs ? turnAt(track, until) : start + by * pair / pairs } });
  }
}

/** The parts of [from, until] that no span covers. */
const outside = ({ from, until }, spans) => spans.reduce((parts, s) => parts.flatMap((p) => [{ from: p.from, until: Math.min(p.until, s.from) }, { from: Math.max(p.from, s.until), until: p.until }].filter((x) => x.until > x.from)), [{ from, until }]);

/** Each foot's changes, {left, right}, from where the body goes and turns. `c` is the one of the cast whose feet they are. */
export function planFeet(track, c) {
  const feet = { left: [], right: [] }, ends = (list, i) => Math.min(list[i].at + list[i].seconds, list[i + 1]?.at ?? Infinity);
  const step = (side, more) => { feet[side].push({ ...more, from: footAt(track, feet, side, more.at) }); };
  const ride = (t) => { const body = bodyAt(track, t); for (const side of SIDES) { const foot = footAt(track, feet, side, t); feet[side].push({ at: t, rides: true, away: foot.at.map((v, i) => v - body.at[i]), twist: foot.turn - body.turn, roll: foot.roll, higher: foot.up - body.up }); } };
  const travels = track.places.map((m, i) => ({ from: m.at, until: ends(track.places, i), m })), turns = track.turns.flatMap((m, i) => outside({ from: m.at, until: ends(track.turns, i) }, travels));
  /** Both feet made ready to step: put down, but for one that is half way through a step, which is given: it goes on. Of two, the later stays and the other is put down. */
  const ready = (t) => {
    const now = SIDES.map((side) => ({ side, m: current(feet[side], t) })), stepping = now.filter(({ m }) => m?.lift < t && t < m.land).sort((a, b) => a.m.land - b.m.land).at(-1)?.side ?? null;
    for (const { side, m } of now) if (side !== stepping && !(m && t >= m.land)) step(side, { at: t, stands: true });
    return stepping;
  };
  for (const e of [...travels, ...turns].sort((a, b) => a.from - b.from)) {
    if (!e.m?.walk && (e.m || Math.abs(turnAt(track, e.until) - turnAt(track, e.from)) < WALK.twist)) { ride(e.from); continue; }
    const up = ready(e.from);
    if (e.m) stepAlong(track, step, e.m, e.until, c.legs.long, up); else stepRound(track, step, e, c, up);
  }
  return feet;
}
