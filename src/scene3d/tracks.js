/**
 * A thing's tracks read at a moment: where it is, which way it faces, how far it is tipped, how lit, how much of it is there.
 *
 * Moves are planned in moves.js and steps in feet.js; every other file asks here, so "where is it at t" has one answer.
 */
import { minJerk, minJerkAccel } from '../timing/minJerk.js';
import { WALK, strideAt } from './walk.js';

/** Seconds and sizes. `pace` is heights a second; a hop is this much of a height long and high; `gather` how long a body takes to come out of a travel that was cut short. Starting choices, ours. */
export const MOVES_3D = Object.freeze({ pace: 1.1, least: 0.5, turnPace: 160, show: 0.45, glow: 0.35, hopLength: 0.8, hopHeight: 0.22, lean: 2.2, mostLean: 9, squash: 0.14, settle: 0.55, rock: 7, gather: 0.22 });
const DEG = Math.PI / 180, TAU = Math.PI * 2;
/** A landing: the body goes down as its legs take it, comes a little past where it stands, and rests. */
const settled = (s) => { const M = MOVES_3D; return s >= M.settle ? 1 : 1 - M.squash * Math.sin(Math.PI * Math.min(1, s / (M.settle * 0.45))) * (1 - s / M.settle) + (s > M.settle * 0.45 ? M.squash * 0.2 * Math.sin(Math.PI * (s / M.settle - 0.45) / 0.55) : 0); };
/** Which change has begun last by t: its place in the list, -1 before the first. A long walk is hundreds of them, so they are halved, not counted. */
const indexAt = (list, t) => { let lo = 0, hi = list.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (list[mid].at <= t) lo = mid + 1; else hi = mid; } return lo - 1; };
/** That change; null before the first. */
export const current = (list, t) => list[indexAt(list, t)] ?? null;
/** How much is left, at t, of what a thing was doing as a change began. */
const left = (m, t) => 1 - minJerk((t - m.at) / MOVES_3D.gather);
const share = (m, t) => Math.min(1, (t - m.at) / m.seconds);
const readAt = (m, start, t) => (m ? m.from + (m.to - m.from) * minJerk(share(m, t)) : start);
const between = (list, start, t) => readAt(current(list, t), start, t);
/** Something that leans or points along the floor, turned by so many degrees. */
export const turnedBy = ([x, z], by) => { const c = Math.cos(by * DEG), s = Math.sin(by * DEG); return [x * c + z * s, z * c - x * s]; };

/** A body part way through a walk: over its feet at an even pace, lowest as each foot lands, leaning the way it goes as it sets off. */
function steppingAt(m, t) {
  const { x, along, pace, push } = strideAt(m, t), way = m.to.map((v, i) => v - m.from[i]), flat = Math.hypot(way[0], way[2]), ground = m.from.map((v, i) => v + way[i] * along), lean = pace * WALK.lean + push * WALK.push;
  return { at: ground, ground, way: ground, lean: [lean * way[0] / flat, lean * way[2] / flat], squash: 1 - m.walk.dip * pace * (1 + Math.cos(TAU * x)) / 2, air: 0 };
}

/** One travel at t, with nothing before it. `rock` is a leap's own lean, toward the body's side and the way it faces. */
function travelAt(m, t) {
  const u = share(m, t), s = minJerk(u), ground = m.from.map((v, i) => v + (m.to[i] - v) * s);
  if (u >= 1) return { at: m.to, ground: m.to, way: m.to, lean: [0, 0], squash: m.leap ? settled(t - m.at - m.seconds) : 1, air: 0 };
  if (m.leap) {
    // one arc, up before it is across; the body rocks as it flies and gives as it lands
    const up = 4 * u * (1 - u), rock = Math.sin(TAU * u);
    return { at: [ground[0], ground[1] + m.high * up, ground[2]], ground, way: [ground[0], ground[1] + m.high * up * up, ground[2]], lean: [0, 0], rock: [MOVES_3D.rock * rock, MOVES_3D.rock * 0.6 * rock], squash: 1, air: minJerk(Math.min(1, u / 0.12, (1 - u) / 0.1)) };
  }
  if (m.hops) {
    const p = (u * m.hops) % 1, near = Math.min(1, u / 0.08, (1 - u) / 0.08), up = 4 * p * (1 - p);
    return { at: [ground[0], ground[1] + m.high * up, ground[2]], ground, way: ground, lean: [0, 0], squash: 1 + near * MOVES_3D.squash * (0.35 * up - (1 - up) ** 6), air: near * Math.min(1, up * 3) };
  }
  if (m.walk) return steppingAt(m, t);
  // the top of a body lags what drives its foot: back as it starts, forward as it stops
  const push = -MOVES_3D.lean * minJerkAccel(u) / (m.seconds * m.seconds), held = (v) => Math.max(-MOVES_3D.mostLean, Math.min(MOVES_3D.mostLean, v));
  return { at: ground, ground, way: ground, lean: [held((m.to[0] - m.from[0]) * push), held((m.to[2] - m.from[2]) * push)], squash: 1, air: 0 };
}

const higher = (p, by) => [p[0], p[1] + by, p[2]];
/** A travel at t with its whole lean told in the places it goes by, `faces` the way the thing faces in them. */
function leaningAt(m, t, faces) {
  const { rock, ...now } = travelAt(m, t);
  return rock ? { ...now, lean: turnedBy(rock, faces) } : now;
}

/** Where a thing is at t: {at, ground, way, lean: [toward +x, toward +z] in degrees, squash: 1 is its own height, air: 1 off the ground}. `ground` leaves the air out, and `way`
 *  is what a camera follows: no bounce of hops, and a leap's arc taken up and let go softly, so the knock of a landing is the body's and
 *  not the picture's. A travel cut short lets go of its height, its lean and its bend softly, whatever comes next; its lean turned with its places, by the travel's `turned`, where the
 *  thing has just got off what it was on. */
export function placeAt(track, t, i = indexAt(track.places, t), faces = turnAt(track, t)) {
  if (i < 0) return { at: track.start.at, ground: track.start.at, way: track.start.at, lean: [0, 0], squash: 1, air: 0 };
  const m = track.places[i], now = leaningAt(m, t, faces), k = i ? left(m, t) : 0;
  if (!k) return now;
  const was = placeAt(track, m.at, i - 1, turnTill(track, m.at)), leant = turnedBy(was.lean, m.turned ?? 0), up = (p) => (p[1] - was.ground[1]) * k;
  return { at: higher(now.at, up(was.at)), ground: now.ground, way: higher(now.way, up(was.way)), lean: now.lean.map((v, j) => v + leant[j] * k), squash: now.squash + (was.squash - 1) * k, air: Math.max(now.air, was.air * k) };
}

/** Which way a thing faces at t, in degrees. */
export const turnAt = (track, t) => between(track.turns, track.start.turn, t);
/** Which way it faced up to t, in the places it went by till then: another way when it has just got off what it was on, and as turnAt has it when it has not. */
const turnTill = (track, t) => { let i = indexAt(track.turns, t); while (i >= 0 && track.turns[i].at >= t) i--; return readAt(track.turns[i], track.start.turn, t); };
/** What one walk adds to its body's arms and its weight at t. */
function swingOf(m, t, faces) {
  const { x, pace } = strideAt(m, t), side = m.walk.lead === 'left' ? 1 : -1, ahead = Math.max(0, Math.cos(Math.atan2(m.to[0] - m.from[0], m.to[2] - m.from[2]) - faces * DEG));
  const arm = (s) => { const raise = s * m.walk.swing * Math.cos(Math.PI * x) * pace * ahead; return { raise, bend: pace * WALK.elbow + Math.max(0, raise) * 0.6 }; }, lead = arm(1), other = arm(-1);
  return { sway: side * WALK.sway * pace * Math.sin(Math.PI * x), left: side > 0 ? lead : other, right: side > 0 ? other : lead };
}
/** What walking adds to a body's arms and its weight at t, in degrees: {sway, left: {raise, bend}, right}; null when it is not walking. Each arm goes with the other leg. */
export function swingAt(track, t, i = indexAt(track.places, t), faces = turnAt(track, t)) {
  if (i < 0) return null;
  const m = track.places[i], now = m.walk && t < m.at + m.seconds ? swingOf(m, t, faces) : null, k = i ? left(m, t) : 0, was = k ? swingAt(track, m.at, i - 1, turnTill(track, m.at)) : null;
  if (!was) return now;
  const add = (a, b) => ({ raise: (a?.raise ?? 0) + b.raise * k, bend: (a?.bend ?? 0) + b.bend * k });
  return { sway: (now?.sway ?? 0) + was.sway * k, left: add(now?.left, was.left), right: add(now?.right, was.right) };
}
/** How far a thing is tipped about its middle at t, in degrees: forward is up from 0, onto its back below. */
export const tiltAt = (track, t) => between(track.tilts, track.start.tilt, t);
/** Where one of a thing's dials is at t. */
export const dialAt = (track, dial, t) => between(track.dials[dial], track.start.dials[dial], t);
/** How lit a prop is at t, 0 … 1. */
export const glowAt = (track, t) => between(track.glows, track.start.glow, t);
/** How much of its size a prop has at t: 0 not there, 1 whole; a little past 1 as it arrives, so it lands and does not just grow. */
export function shownAt(track, t) {
  const m = current(track.shows, t);
  if (!m) return track.start.shown;
  const u = share(m, t);
  if (u >= 1) return m.to;
  if (m.to < m.from) return m.from * (1 - minJerk(u));
  const k = u - 1, pop = 1 + 2.4 * k * k * k + 1.4 * k * k;   // Penner's back-out, its overshoot about 5%
  return m.from + (m.to - m.from) * pop;
}
