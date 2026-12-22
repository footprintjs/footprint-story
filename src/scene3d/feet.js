/**
 * Feet: where each foot of a body with legs is, step by step. A foot on the ground stays where it was put until it is lifted;
 * the body goes over it and the knees take up the rest (model3d/body.js).
 *
 * Each foot has its own list of changes, read as every track is: the last one begun by t says where it is.
 *   a step   {at, lift, land, from, to, high, off, heel}  the heel comes up at `at`, the foot leaves the ground at `lift` and lands at `land`
 *   a ride   {at, rides, away, twist, roll}               from here on it goes with the body: a hop, a glide, a small turn
 *   a stand  {at, stands, from}                           from here on it stays where it is, whatever the body does
 * Before the first change a foot goes with its body. `from` and `to` are the ground a body would stand on for the foot to be
 * where it is, so a model's own stance is kept however its feet are drawn.
 */
import { minJerk } from '../timing/minJerk.js';
import { MOVES_3D, current, placeAt, turnAt } from './tracks.js';
import { BOTH_DOWN, WALK, strideFor, timeOf } from './walk.js';

const DEG = Math.PI / 180, OTHER = Object.freeze({ left: 'right', right: 'left' });
const SIDES = Object.freeze(['left', 'right']);
const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);

/** Where a foot is at t: {at, turn, roll}. `roll` is up on its toes above 0 and on its heel below. */
export function footAt(track, feet, side, t) {
  const m = current(feet[side], t), body = () => ({ at: placeAt(track, t).at, turn: turnAt(track, t) });
  if (!m) return { ...body(), roll: 0 };
  if (m.rides) {
    const { at, turn } = body(), left = 1 - minJerk((t - m.at) / MOVES_3D.gather);
    return { at: at.map((v, i) => v + m.away[i] * left), turn: turn + m.twist * left, roll: m.roll * left };
  }
  const { from, to } = m;
  if (m.stands) return { ...from, roll: from.roll * (1 - minJerk((t - m.at) / MOVES_3D.gather)) };
  if (t < m.lift) return { at: from.at, turn: from.turn, roll: from.roll + (m.off - from.roll) * minJerk((t - m.at) / (m.lift - m.at)) };
  const u = (t - m.lift) / (m.land - m.lift), s = minJerk(u), up = 16 * (u * (1 - u)) ** 2;
  if (u >= 1) return { at: to.at, turn: to.turn, roll: m.heel * (1 - minJerk((t - m.land) / m.flat)) };
  const at = mix(from.at, to.at, s);
  return { at: [at[0], at[1] + m.high * up, at[2]], turn: from.turn + (to.turn - from.turn) * s, roll: m.off * (1 - minJerk(u / 0.6)) + m.heel * minJerk((u - 0.5) / 0.5) };
}

/** Both feet at t, {left, right}; null for a body with no legs, and for a plan kept from before feet were planned. */
export const feetAt = (track, t) => (track.feet ? { left: footAt(track, track.feet, 'left', t), right: footAt(track, track.feet, 'right', t) } : null);

/** One walk's steps, those begun before it is over: the lead foot, the other, and so on, the last bringing the feet together. */
function stepAlong(track, step, m, until, long) {
  const { steps: n, lead, wait, step: T } = m.walk, ground = (k) => mix(m.from, m.to, k / n), way = Math.atan2(m.to[0] - m.from[0], m.to[2] - m.from[2]);
  // a foot rolls from heel to toe only as far as it is going forward; a small step hardly rolls at all
  const big = Math.min(1, Math.hypot(m.to[0] - m.from[0], m.to[2] - m.from[2]) / n / (0.7 * long)), rolls = (t) => big * Math.max(0, Math.cos(way - turnAt(track, t) * DEG)), high = WALK.lift * long * (0.55 + 0.45 * big);
  const add = (side, more) => { if (more.at < until) step(side, { flat: BOTH_DOWN * T, heel: 0, high, ...more }); };
  if (wait) add(OTHER[lead], { at: m.at, lift: m.at + wait * 0.2, land: m.at + wait, off: 12, to: { at: ground(0), turn: turnAt(track, m.at) + m.walk.turned * WALK.open } });
  for (let k = 1; k <= n + 1; k++) {
    const land = timeOf(m, k), lift = timeOf(m, k - 1 + BOTH_DOWN), first = k === 1;
    add(k % 2 ? lead : OTHER[lead], { at: first ? timeOf(m, 0) : timeOf(m, k - 1.3), lift, land, off: (first ? 0.45 : 1) * WALK.toeOff * rolls(lift), heel: k > n ? 0 : -WALK.heel * rolls(land),
      // it is put down the way the body will face while it stands on it, and at the end the way the body does
      to: { at: ground(Math.min(k, n)), turn: turnAt(track, k < n ? timeOf(m, k + 0.6) : timeOf(m, n + 1)) } });
  }
}

/** A turn on the spot from `from` to `until`: pairs of small steps, the foot on the side it turns to first. */
function stepRound(track, step, { from, until }, c) {
  const start = turnAt(track, from), by = turnAt(track, until) - start, pairs = Math.max(1, Math.ceil(Math.abs(by) / WALK.apart - 1e-9)), slot = (until - from) / (2 * pairs), long = Math.min(slot, strideFor(c.legs, c.height).seconds), lead = by > 0 ? 'left' : 'right';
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
  const step = (side, more) => { const { at, turn, roll } = footAt(track, feet, side, more.at); feet[side].push({ ...more, from: { at, turn, roll } }); };
  const ride = (t) => { const body = { at: placeAt(track, t).at, turn: turnAt(track, t) }; for (const side of SIDES) { const foot = footAt(track, feet, side, t); feet[side].push({ at: t, rides: true, away: foot.at.map((v, i) => v - body.at[i]), twist: foot.turn - body.turn, roll: foot.roll }); } };
  const travels = track.places.map((m, i) => ({ from: m.at, until: ends(track.places, i), m })), turns = track.turns.flatMap((m, i) => outside({ from: m.at, until: ends(track.turns, i) }, travels));
  // feet that went with the body are put down before the first of them steps; one already in a step finishes it
  const stand = (t) => { for (const side of SIDES) if ((current(feet[side], t) ?? { rides: true }).rides) step(side, { at: t, stands: true }); };
  for (const e of [...travels, ...turns].sort((a, b) => a.from - b.from)) {
    if (!e.m?.walk && (e.m || Math.abs(turnAt(track, e.until) - turnAt(track, e.from)) < WALK.twist)) { ride(e.from); continue; }
    stand(e.from);
    if (e.m) stepAlong(track, step, e.m, e.until, c.legs.long); else stepRound(track, step, e, c);
  }
  return feet;
}
