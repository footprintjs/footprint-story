/**
 * A camera's pace: how fast a picture may change, and the seconds a move needs to stay under it — the numbers and the one
 * sum the shot door's planner and the choreography door's push both time a camera by.
 *
 *   CAMERA_PACE     { comfort: 45 °/s, slide: 1 frame height/s, zoom: 2× a second, planShare: 0.9, leastSeconds: 0.5 }
 *   PACE_LIMITS     each measure's limit a second in its own units: turn (degrees), slide (frame heights), zoom (ln of a factor)
 *   paceNeeds(pace) the seconds each measure needs, for a move whose most change per unit of progress is `pace`
 *                   ({turn, slide, zoom}): its minimum-jerk peak (rate × 15/8 ÷ seconds) held at planShare of its limit
 *
 * WHY a leaf: the shot door flies a 3-D camera between shots (src/shot/movePace.js · timingFor) and the choreography door
 * pushes a flat view in to a close and back (src/choreography/planners/frame.js); both must call "too fast" the same, so
 * the numbers and the sum live once, here, beside the minimum-jerk law they are measured by. Moved out of
 * src/shot/moveRules.js and src/shot/movePace.js in 0.44.0 with their values unchanged. Every number is ours: a starting
 * choice to be judged by eye on real films, not a measurement.
 */
import { MIN_JERK_PEAK } from './minJerk.js';

export const CAMERA_PACE = Object.freeze({
  /** The fastest the look may turn, in degrees a second; the `turn-speed` critic's limit. */
  comfort: 45,
  /** The fastest the target may slide across the picture, in frame heights a second; part of `travel-speed`. */
  slide: 1,
  /** The most the subject may grow or shrink in a second, as a factor (a zoom or a dolly); part of `travel-speed`. */
  zoom: 2,
  /** The share of each limit a planned move's fastest moment is held to, so a check sampled at any rate stays under it. */
  planShare: 0.9,
  /** The shortest move, in seconds: even a move that barely moves takes a beat. */
  leastSeconds: 0.5,
});

export const PACE_LIMITS = Object.freeze({ turn: CAMERA_PACE.comfort, slide: CAMERA_PACE.slide, zoom: Math.log(CAMERA_PACE.zoom) });

/** The seconds each measure needs (see the module's header): {turn, slide, zoom}. */
export function paceNeeds(pace) {
  return Object.fromEntries(Object.entries(PACE_LIMITS).map(([k, limit]) => [k, (pace[k] * MIN_JERK_PEAK) / (limit * CAMERA_PACE.planShare)]));
}
