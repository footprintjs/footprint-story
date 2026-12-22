/**
 * Walking: how many steps a distance takes on a body's own legs, and how the body goes over them.
 *
 * WHY from the leg: a small robot and a tall one both look right when each steps as far as its legs do, so nobody has to
 * write a speed. The law is the one people walk by (src/timing/gait.js), with the body's own height as its measure: a
 * robot as high as a cup walks as a person would who was that high in its world.
 *
 * Time is counted in steps, x: 0 it sets off, 1 the first foot lands, … n the last lands where it was going, n + 1 the other
 * foot comes to it and the body is still. A body that must turn far to face the way it goes first opens the foot on that side, a small
 * step on the spot: a foot left pointing the old way could not reach as the body leaves it.
 */
import { DOUBLE_SHARE, PACE_FROUDE, WALK_RUN_FROUDE, strideOf } from '../timing/gait.js';

/** `gravity` is in heights a second squared (9.8 m/s² for someone 1.75 m tall); `quick` the shortest step in seconds, `least` the
 *  shortest walk in heights. `lift` is how high a foot goes as a share of the leg, `toeOff` and `heel` how far it rolls, `lean`, `push`,
 *  `sway`, `elbow` and `mostSwing` the body's, all in degrees. `round` is how many steps the body takes to face the way it goes, more past 120 degrees, `pivot` how far
 *  it may turn without opening a foot first, `open` how much of the turn that foot takes, `apart` how much of a turn one pair of steps takes, `twist` a turn feet need not step
 *  for, `rests` how long it stands before it turns back. Starting choices, ours. */
export const WALK = Object.freeze({ gravity: 5.6, quick: 0.12, least: 0.02, steps: 512, lift: 0.15, toeOff: 38, heel: 16, lean: 2, push: 3, sway: 1.6, elbow: 9, mostSwing: 30, round: 1.3, pivot: 40, open: 0.65, apart: 70, twist: 12, rests: 0.6 });
/** How much of a step both feet are down for, after one lands. */
export const BOTH_DOWN = 2 * DOUBLE_SHARE;
const DEG = Math.PI / 180;

/** The seconds a step takes, and how far it goes, at a pace word's speed. */
export function strideFor(legs, height, froude = PACE_FROUDE.walk) {
  const far = strideOf(legs.hip, froude) / 2;
  return { far, seconds: far / Math.sqrt(froude * WALK.gravity * height * legs.hip) };
}
/** How fast a walk is for its legs: past WALK_RUN_FROUDE it is a run. */
export const froudeOf = (far, { steps, step }, legs, height) => (far / steps / step) ** 2 / (WALK.gravity * height * legs.hip);
export const isRun = (froude) => froude > WALK_RUN_FROUDE * 1.0001;

/** The fewest steps that cover `far` in the seconds given, no step longer than one is at that speed; `opening` is the part of a step it takes to open a foot first. */
function stepsIn(far, seconds, opening, legs, height) {
  const most = Math.max(1, Math.min(WALK.steps, Math.floor(seconds / WALK.quick - 1 - opening)));
  const fits = (n) => far / n <= strideOf(legs.hip, froudeOf(far, { steps: n, step: seconds / (n + 1 + opening) }, legs, height)) / 2 + 1e-9;
  let few = 1, many = most;
  while (few < many) { const n = (few + many) >> 1; if (fits(n)) many = n; else few = n + 1; }
  return few;
}

/** How far the body comes down as each foot lands, so that both feet reach the ground, as a share of the height. */
function dipOf(step, legs, height) {
  // legs drawn too short for their body reach as far as they do when it just stands (model3d/body.js says the same)
  const high = legs.hip - legs.ankle, apart = step / 2 + legs.apart, long = Math.max(legs.long, Math.hypot(high, legs.apart)), need = high - Math.sqrt(Math.max(0, long ** 2 - apart ** 2));
  return Math.min(high * 0.3, Math.max(0, need) + high * 0.02) / height;
}

/**
 * A walk of `far`, the body to turn `round` degrees to face the way it goes: {seconds, facing, steps, step, wait, lead, turned, dip, swing}. `facing` is the seconds the turn takes, `turned` its degrees, 0 for none; `step` is the
 * seconds of one step, `wait` those of opening a foot, `lead` the foot that goes first (the one on the side it turns to, or the other when that one was opened), `swing` the arms' degrees. One step is taken without turning.
 */
export function walkFor({ far, round, legs, height, seconds }) {
  const usual = strideFor(legs, height), count = (opening) => (seconds === null ? Math.max(1, Math.min(WALK.steps, Math.ceil(far / usual.far - 1e-9))) : stepsIn(far, seconds, opening, legs, height));
  const turned = Math.abs(round) > 1e-9 && count(0) > 1 ? round : 0, big = Math.abs(turned), opening = big > WALK.pivot ? 0.5 + big / 360 : 0, steps = count(opening);
  const whole = seconds ?? +(usual.seconds * (steps + 1 + opening)).toFixed(3), step = whole / (steps + 1 + opening), each = far / steps;
  return { seconds: whole, facing: (opening + WALK.round * Math.max(1, big / 120)) * step, steps, step, wait: opening * step, lead: (round < 0) === (opening === 0) ? 'right' : 'left', turned, dip: dipOf(each, legs, height), swing: Math.min(WALK.mostSwing, 1.15 * Math.asin(Math.min(1, each / 2 / legs.hip)) / DEG) };
}

/** When a walk is `x` steps in. */
export const timeOf = (m, x) => m.at + m.walk.wait + x * m.walk.step;

/** Where a walk is at t: `x` steps in, `along` its way 0 … 1, at a `pace` of 0 … 1 of its own, `push` 1 as it sets off and -1 as it stops.
 *  The body keeps half a step behind the foot that has landed, so it is between its feet when both are down. */
export function strideAt(m, t) {
  const n = m.walk.steps, x = Math.max(0, Math.min(n + 1, (t - timeOf(m, 0)) / m.walk.step)), off = n + 1 - x;
  // the pace comes up over the first step and goes down over the last, each covering half a step's way
  const way = (u) => u * u * u * (1 - u / 2), pace = (u) => u * u * (3 - 2 * u), push = (u) => 4 * u * (1 - u);
  if (x < 1) return { x, along: way(x) / n, pace: pace(x), push: push(x) };
  return off < 1 ? { x, along: 1 - way(off) / n, pace: pace(off), push: -push(off) } : { x, along: (x - 0.5) / n, pace: 1, push: 0 };
}
