/**
 * Moves: how the cast and the props travel, turn, appear and light up. Each is a short list of changes, and a value at t.
 *
 * WHY tracks and not frames: the plan stays small and says what was meant (at 2 s, to here, hopping); any frame is worked
 * out from it. Each change starts from where the thing is at that moment, so one that interrupts another never jumps.
 */
import { minJerk, minJerkAccel } from '../timing/minJerk.js';
import { shortestTurn } from '../geom/angles.js';

/** Seconds and sizes. `pace` is heights a second; a hop is this much of a height long and high. Starting choices, ours. */
export const MOVES_3D = Object.freeze({ pace: 1.1, least: 0.5, turnPace: 160, show: 0.45, glow: 0.35, hopLength: 0.8, hopHeight: 0.22, lean: 2.2, mostLean: 9, squash: 0.14, settle: 0.55, rock: 7 });
const DEG = Math.PI / 180, TAU = Math.PI * 2;
/** A landing: the body goes down as its legs take it, comes a little past where it stands, and rests. */
const settled = (s) => { const M = MOVES_3D; return s >= M.settle ? 1 : 1 - M.squash * Math.sin(Math.PI * Math.min(1, s / (M.settle * 0.45))) * (1 - s / M.settle) + (s > M.settle * 0.45 ? M.squash * 0.2 * Math.sin(Math.PI * (s / M.settle - 0.45) / 0.55) : 0); };
const current = (list, t) => { let now = null; for (const m of list) { if (m.at > t) break; now = m; } return now; };
const share = (m, t) => Math.min(1, (t - m.at) / m.seconds);
const between = (list, start, t) => { const m = current(list, t); return m ? m.from + (m.to - m.from) * minJerk(share(m, t)) : start; };

/** The tracks of everything in the scene, by name: {start, places, turns, shows, glows}. */
export function planMoves({ cast, props, acts }) {
  const out = {};
  for (const thing of [...cast, ...props]) {
    const mine = acts.filter((a) => a.who === thing.name), height = thing.height ?? thing.size[1], M = MOVES_3D;
    // a prop whose first word on the matter is "show it" is not there before; one first told to go is there from the start
    const firstShow = mine.find((a) => a.do === 'show'), start = { at: thing.at, turn: thing.turn, tilt: thing.tilt ?? 0, shown: firstShow?.to === true ? 0 : 1, glow: thing.glow ?? 0, dials: thing.dials ?? {} };
    const track = { start, places: [], turns: [], tilts: [], shows: [], glows: [], dials: Object.fromEntries(Object.keys(start.dials).map((d) => [d, []])) };
    for (const a of mine) {
      if (a.do === 'to') {
        const from = placeAt(track, a.at).ground, far = Math.hypot(...a.to.map((v, i) => v - from[i])), hops = a.by === 'hop' ? Math.max(1, Math.round(far / (height * M.hopLength))) : a.by === 'leap' ? 1 : 0;
        // a hop on the spot goes nowhere and is still a hop
        if (far > 0 || hops) track.places.push({ at: a.at, seconds: a.seconds ?? +Math.max(M.least, hops * 0.42, far / (height * M.pace)).toFixed(3), from, to: a.to, hops, high: a.high ?? height * M.hopHeight * (a.by === 'leap' ? 4 : 1), leap: a.by === 'leap' });
      } else if (a.do === 'turn') {
        const from = turnAt(track, a.at), by = Math.abs(a.to) > 180 ? a.to - from : shortestTurn(from * DEG, a.to * DEG) / DEG;
        track.turns.push({ at: a.at, seconds: a.seconds ?? +Math.max(M.least, Math.abs(by) / M.turnPace).toFixed(3), from, to: from + by });
      } else if (a.do === 'tilt') track.tilts.push({ at: a.at, seconds: a.seconds ?? +Math.max(M.least, Math.abs(a.to - tiltAt(track, a.at)) / M.turnPace).toFixed(3), from: tiltAt(track, a.at), to: a.to });
      else if (a.do === 'set') for (const [dial, to] of Object.entries(a.to)) track.dials[dial].push({ at: a.at, seconds: a.seconds ?? M.show, from: dialAt(track, dial, a.at), to });
      else if (a.do === 'show') track.shows.push({ at: a.at, seconds: a.seconds ?? M.show, from: Math.min(1, shownAt(track, a.at)), to: a.to ? 1 : 0 });
      else if (a.do === 'glow') track.glows.push({ at: a.at, seconds: a.seconds ?? M.glow, from: glowAt(track, a.at), to: a.to });
    }
    out[thing.name] = track;
  }
  return out;
}

/** Where a thing is at t: {at, ground, way, lean: [toward +x, toward +z] in degrees, squash: 1 is its own height, air: 1 off the ground}. `ground` leaves the air out, and `way`
 *  is what a camera follows: no bounce of hops, and a leap's arc taken up and let go softly, so the knock of a landing is the body's and
 *  not the picture's. */
export function placeAt(track, t) {
  const m = current(track.places, t);
  if (!m) return { at: track.start.at, ground: track.start.at, way: track.start.at, lean: [0, 0], squash: 1, air: 0 };
  const u = share(m, t), s = minJerk(u), ground = m.from.map((v, i) => v + (m.to[i] - v) * s);
  if (u >= 1) return { at: m.to, ground: m.to, way: m.to, lean: [0, 0], squash: m.leap ? settled(t - m.at - m.seconds) : 1, air: 0 };
  if (m.leap) {
    // one arc, up before it is across; the body rocks as it flies and gives as it lands
    const up = 4 * u * (1 - u), rock = Math.sin(TAU * u);
    return { at: [ground[0], ground[1] + m.high * up, ground[2]], ground, way: [ground[0], ground[1] + m.high * up * up, ground[2]], lean: [MOVES_3D.rock * rock, MOVES_3D.rock * 0.6 * rock], squash: 1, air: minJerk(Math.min(1, u / 0.12, (1 - u) / 0.1)) };
  }
  if (m.hops) {
    const p = (u * m.hops) % 1, near = Math.min(1, u / 0.08, (1 - u) / 0.08), up = 4 * p * (1 - p);
    return { at: [ground[0], ground[1] + m.high * up, ground[2]], ground, way: ground, lean: [0, 0], squash: 1 + near * MOVES_3D.squash * (0.35 * up - (1 - up) ** 6), air: near * Math.min(1, up * 3) };
  }
  // the top of a body lags what drives its foot: back as it starts, forward as it stops
  const push = -MOVES_3D.lean * minJerkAccel(u) / (m.seconds * m.seconds), held = (v) => Math.max(-MOVES_3D.mostLean, Math.min(MOVES_3D.mostLean, v));
  return { at: ground, ground, way: ground, lean: [held((m.to[0] - m.from[0]) * push), held((m.to[2] - m.from[2]) * push)], squash: 1, air: 0 };
}

/** Which way a thing faces at t, in degrees. */
export const turnAt = (track, t) => between(track.turns, track.start.turn, t);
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
