/**
 * Walking's own numbers: how far a leg steps at a speed, and how long each foot is down. Two doors walk by them: a body's
 * footsteps in the side plane (src/body/steps.js) and a 3D scene's (src/scene3d/walk.js).
 *
 * WHY a shared leaf: a law of how bodies move is one law, and two copies drift apart. This file imports nothing, so a scene
 * that walks someone across a room never loads the rigs, nor the other way round.
 *
 * L is the hip's height and g the gravity of the caller's own units. The Froude number Fr = v² / (g L) says how fast a speed
 * is for that leg, so a child and a giant walk alike at the same one.
 */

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

/** A stride, two steps, for a hip this high at this Froude number. */
export const strideOf = (leg, froude) => STRIDE_FACTOR * leg * froude ** STRIDE_POWER;
