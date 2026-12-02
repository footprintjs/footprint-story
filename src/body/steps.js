/**
 * Footsteps from a path: the gait numbers from the leg, and when each foot is down (docs/design/2026-11-bodies.md §4).
 *
 *   gaitOf(rig, {pace?, speed?})    → {pace, legLength, froude, speed, stride, step, cadence, perMinute, stepSeconds}
 *   planSteps(rig, path, gait?)     → {gait, facing, floor, from, to, distance, steps, step, stepSeconds, seconds,
 *                                      lead, standing, footsteps}
 *
 * FROM THE LEG TO THE STEP. L is the hip height (the leg's two parts and the rig's foot height); g the package's gravity.
 *   speed     v = √(Fr · g · L), the Froude number Fr from `pace` (stroll 0.1, walk 0.2, brisk 0.35), or Fr = v² / (g L)
 *             from a `speed` given; past Fr 0.5 a body runs, so a walk asked past it is refused, naming the fastest walk
 *   stride    λ = 2.3 · L · Fr^0.3 (Alexander 1976)
 *   step      λ / 2, then evened: n = ⌈distance / step⌉ steps of distance / n, so the last lands on the path's end
 *   cadence   v / step (the nominal step): steps a second, kept when the steps are evened (so a walk evened to shorter
 *             steps goes a little slower, never faster than its pace)
 *   contact   stance 60%, swing 40% of a cycle (two steps); both feet down for 10% of the cycle at the start and the end
 *             of each stance (Perry & Burnfield)
 *
 * THE FOOTSTEPS, in time (T = one step's seconds). Standing, both feet are down under the path's start. The lead foot (the
 * rig's first foot) lifts at 0.2 T and lands a step on at T; each foot then lands a step past the other, T apart, and is
 * down for 1.2 T (0.6 of a cycle): it lifts 0.2 T after the other foot lands. The last footstep lands on the path's end at
 * n T, and the other foot comes to it at (n + 1) T: the feet together again, the body still at (n + 1.2) T.
 *   standing   [{foot, place, down: [0, lift]}]  the two feet where the body stood
 *   footsteps  [{foot, place, down: [land, lift]}]  n + 1 of them, feet alternating: the first a step from standing
 *              (half a stride), the last bringing the feet together on the path's end
 *
 * The plane is the side plane (§1): a walk goes along its floor, every point of the path on the start's floor (stairs and
 * slopes come later), each point no nearer the start than the one before along the way the body faces (a turn round
 * flips facing, a rig's own field: a later round) — or, with `back: true`, along the way behind it: steps backward, the
 * body still facing its way, as a corrective step back is taken (the walk's gait numbers kept, ours: the corrective step is the shortest walk that
 works, at most two steps). Pure: the same rig, path and gait give the same plan, bit for bit.
 */
import { finite, readList, readPoint, readRecord, refuse, shown, stored } from './read.js';
import { infoOf, rigOf } from './rig.js';

/** The package's gravity, px/s² (1.75 m at 350 px: 200 px a metre, 9.8 m/s²) — the human door's (physics/step.js). */
export const GRAVITY = 1960;
/** The Froude number each pace word means (ours): 0.2 gives about 1.35 m/s at a 0.93 m leg, near measured preferred
 *  speeds; all under the walk–run change. */
export const PACE_FROUDE = Object.freeze({ stroll: 0.1, walk: 0.2, brisk: 0.35 });
/** Past this Froude number a body runs (Alexander 1984): a walk asked past it is refused. */
export const WALK_RUN_FROUDE = 0.5;
/** The stride from the leg (Alexander 1976): λ = STRIDE_FACTOR · L · Fr^STRIDE_POWER. */
export const STRIDE_FACTOR = 2.3;
export const STRIDE_POWER = 0.3;
/** A cycle's stance share, and each double support's share of the cycle (Perry & Burnfield): 0.6 and 0.1, so the
 *  swing is 0.4 and each foot lifts 0.1 of a cycle — 0.2 of a step — after the other lands. */
export const STANCE_SHARE = 0.6;
export const DOUBLE_SHARE = 0.1;
/** The bounds (§10): a walk at most 512 footsteps; a path at most 1024 points and 1e5 px. */
export const MOST_STEPS = 512;
export const MOST_PATH_POINTS = 1024;
export const MOST_PATH_LENGTH = 1e5;
/** How near a point must lie to the start's floor (px): the side plane walks on one floor. */
const ON_FLOOR = 1e-6;
/** A walk shorter than this (px) goes nowhere: refused (ours, under a pixel cannot be seen). */
export const LEAST_WALK = 1e-3;

const GAIT_KEYS = ['pace', 'speed', 'back'];

/** The rig's legs, one a foot in the rig's order: the two-bone chain that ends where the foot starts. Refused: a rig that
 *  has not exactly two feet, or a foot with no two-bone leg above it. (Internal to src/body; the walk model reads it.) */
export function legsOf(rig) {
  const r = rigOf(rig), { index } = infoOf(r);
  if (r.feet.length !== 2) refuse(`rig "${r.name}" walks on two feet, and it has ${r.feet.length} (feet: [${r.feet.map((f) => `"${f}"`).join(', ')}]) — a gait on four feet comes later`);
  return Object.freeze(r.feet.map((foot) => {
    const f = index.get(foot), parent = r.parts[f].parent;
    const chain = r.chains.find((c) => c.solver === 'two-bone' && c.parts[1] === parent);
    if (!chain) refuse(`rig "${r.name}"'s foot "${foot}" hangs from "${parent}", which ends no two-bone chain: give the leg a chain {name, parts: [thigh, "${parent}"], solver: 'two-bone', bend: 'front'}`);
    const parts = chain.parts.map((n) => index.get(n));
    return Object.freeze({ foot: f, footName: foot, chain: chain.name, parts: Object.freeze(parts), length: parts.reduce((s, i) => s + r.parts[i].length, 0) });
  }));
}

/** The hip height: the shorter leg's two parts and the rig's foot height. */
export const legLengthOf = (rig) => { const r = rigOf(rig); return Math.min(...legsOf(r).map((l) => l.length)) + r.footHeight; };

/**
 * The gait numbers from the leg (the table above): {pace (the word, or null when a speed was given), legLength, froude,
 * speed (px/s), stride (px), step (px, nominal), cadence (steps a second), perMinute, stepSeconds}. Refused: both a
 * pace and a speed, a pace that is not a word of PACE_FROUDE, a speed that is not above 0, a walk past Fr 0.5.
 */
export function gaitOf(rig, gait = {}) {
  const r = rigOf(rig);
  readRecord(gait ?? {}, GAIT_KEYS, 'a walk\'s gait');
  const back = stored(gait ?? {}, 'back', "a walk's back");
  if (back !== undefined && typeof back !== 'boolean') refuse(`a walk's back is true (steps backward, the body still facing its way) or false — not ${shown(back)}`);
  const pace = stored(gait ?? {}, 'pace', "a walk's pace"), speed = stored(gait ?? {}, 'speed', "a walk's speed");
  if (pace !== undefined && speed !== undefined) refuse(`a walk gives pace or speed, not both — pace: ${shown(pace)}, speed: ${shown(speed)}`);
  const L = legLengthOf(r), fastest = Math.sqrt(WALK_RUN_FROUDE * GRAVITY * L);
  let froude;
  if (speed !== undefined) {
    if (!(finite(speed) && speed > 0)) refuse(`a walk's speed is px a second, a number above 0 — not ${shown(speed)}`);
    froude = (speed * speed) / (GRAVITY * L);
    if (froude > WALK_RUN_FROUDE) refuse(`a walk's speed ${round(speed)} px/s is a run for rig "${r.name}" (Froude ${round(froude)} past ${WALK_RUN_FROUDE}, the walk–run change): the fastest walk is speed: ${Math.floor(fastest)}, or pace: 'brisk'`);
  } else {
    const word = pace ?? 'walk';
    if (typeof word !== 'string' || !Object.hasOwn(PACE_FROUDE, word)) refuse(`a walk's pace is ${Object.keys(PACE_FROUDE).map((p) => `'${p}'`).join(', ')} — not ${shown(word)}`);
    froude = PACE_FROUDE[word];
  }
  const v = speed ?? Math.sqrt(froude * GRAVITY * L), stride = STRIDE_FACTOR * L * froude ** STRIDE_POWER, step = stride / 2, cadence = v / step;
  return Object.freeze({ pace: speed === undefined ? pace ?? 'walk' : null, legLength: L, froude, speed: v, stride, step, cadence, perMinute: cadence * 60, stepSeconds: 1 / cadence });
}

const round = (n) => Math.round(n * 100) / 100;

/** The path read: 2 to MOST_PATH_POINTS floor points, on the start's floor, never back along the way it goes: the way
 *  the body faces, or straight behind it for a walk stepping back (`back`). */
function readPath(r, path, back) {
  const points = readList(path, "a walk's path (the floor point it stands on, then the places it walks through)", { least: 2, most: MOST_PATH_POINTS }).map((p, i) => readPoint(p, `a walk's path[${i}]`));
  const [x0, y0] = points[0], f = back ? -r.facing : r.facing;
  let length = 0;
  for (let i = 1; i < points.length; i += 1) {
    const [x, y] = points[i], along = f * (x - points[i - 1][0]);
    if (Math.abs(y - y0) > ON_FLOOR) refuse(`a walk's path[${i}] is [${x}, ${y}], off the floor it stands on (y ${y0}): in the side plane a walk stays on its floor — give [${x}, ${y0}] (stairs and slopes come later)`);
    if (along < 0 && back) refuse(`a walk's path[${i}] lies in front of rig "${r.name}", and it steps back: every place behind the one before`);
    if (along < 0) refuse(`a walk's path[${i}] lies behind rig "${r.name}" (it faces ${f === 1 ? '+x' : '−x'}): turning round flips facing, the rig's own — a turn step comes in a later round; walk ${f === 1 ? 'right' : 'left'}, or hand in the rig facing ${-f}`);
    length += along;
  }
  if (!(length <= MOST_PATH_LENGTH)) refuse(`a walk's path is ${Math.round(length)} px long — at most ${MOST_PATH_LENGTH}: split it into walks`);
  if (!(length >= LEAST_WALK)) refuse(`a walk's path ends where rig "${r.name}" stands ([${x0}, ${y0}]): give a place to walk to`);
  return { x0, y0, length, to: points[points.length - 1] };
}

/** The footsteps from a path and a gait: the gait numbers, the standing contacts, the footsteps (see the head of the file). Frozen. */
export function planSteps(rig, path, gait = {}) {
  const r = rigOf(rig), legs = legsOf(r), g = gaitOf(r, gait), back = stored(gait ?? {}, 'back', "a walk's back") === true, { x0, y0, length } = readPath(r, path, back);
  const n = Math.max(1, Math.ceil(length / g.step - 1e-9));
  if (n + 1 > MOST_STEPS) refuse(`a walk of ${Math.round(length)} px is ${n + 1} footsteps at a step of ${round(g.step)} px — at most ${MOST_STEPS}: split it into walks`);
  const s = length / n, T = g.stepSeconds, f = back ? -r.facing : r.facing, lift = 2 * DOUBLE_SHARE * T, stance = 2 * STANCE_SHARE * T;
  const seconds = (n + 1) * T + lift;
  const place = (k) => Object.freeze([x0 + f * (k === n ? length : k * s), y0]);
  const lead = 0, other = 1, footOf = (k) => (k % 2 === 1 ? lead : other);
  const contact = (foot, at, down) => Object.freeze({ foot: legs[foot].footName, place: at, down: Object.freeze(down) });
  const standing = Object.freeze([contact(lead, place(0), [0, lift]), contact(other, place(0), [0, T + lift])]);
  const footsteps = [];
  for (let k = 1; k <= n; k += 1) footsteps.push(contact(footOf(k), place(k), [k * T, k === n ? seconds : k * T + stance]));
  footsteps.push(contact(footOf(n) === lead ? other : lead, place(n), [(n + 1) * T, seconds]));
  return Object.freeze({ gait: g, facing: r.facing, travel: back ? -1 : 1, floor: y0, from: Object.freeze([x0, y0]), to: place(n), distance: length, steps: n, step: s, stepSeconds: T, seconds,
    lead: legs[lead].footName, standing, footsteps: Object.freeze(footsteps) });
}
