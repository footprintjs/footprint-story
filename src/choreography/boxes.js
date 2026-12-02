/**
 * Boxes on the frame and in the world: the few measures every critic shares. A box is [x0, y0, x1, y1].
 *
 *   toWorld(box, view) / toFrame(box, view)   a box through a camera view (frame = world × z + [tx, ty]) and back
 *   coveredShare(box, by)                     how much of `box` (0 to 1) `by` covers — an area cut exactly (src/plane)
 *   overlapDepth(a, b)                        how far two boxes reach into each other: the lesser overlap of the two axes
 *   boxDiff(a, b)                             the most any edge of `a` differs from `b`'s, in the boxes' own units
 *   grow(box, by), shifted(box, side, by)     a box grown on every side; a box moved toward a side (up, right, down, left)
 *   pastSafe(box, safe)                       how far a box reaches past the safe area, and past which edge: {by, edge}
 *
 * WHY the covered share is cut by src/plane/polygon.js and not by a product of overlaps: the plane leaf is the one law
 * behind every share of the picture (the shot door's cut-off is cut by it), so a plate's share over a device can never
 * be measured two ways. A box with no area is covered by nothing.
 */
import { areaOf, clipTo, rectangle } from '../plane/polygon.js';

export const toWorld = ([x0, y0, x1, y1], { z, tx, ty }) => [(x0 - tx) / z, (y0 - ty) / z, (x1 - tx) / z, (y1 - ty) / z];
export const toFrame = ([x0, y0, x1, y1], { z, tx, ty }) => [x0 * z + tx, y0 * z + ty, x1 * z + tx, y1 * z + ty];
export const pointToFrame = ([x, y], { z, tx, ty }) => [x * z + tx, y * z + ty];

export const boxArea = (b) => areaOf(rectangle(...b));

/** How much of `box` (0 to 1) the box `by` covers. */
export function coveredShare(box, by) {
  const whole = boxArea(box);
  if (!(whole > 0) || !(boxArea(by) > 0)) return 0;
  const cut = clipTo(rectangle(...box), rectangle(...by));
  return cut.length < 3 ? 0 : Math.min(1, areaOf(cut) / whole);
}

/** How far two boxes reach into each other (0 when they only touch or are apart): the lesser of the two axes' overlaps. */
export function overlapDepth(a, b) {
  const x = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), y = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  return x > 0 && y > 0 ? Math.min(x, y) : 0;
}

export const boxDiff = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]), Math.abs(a[3] - b[3]));
export const grow = ([x0, y0, x1, y1], by) => [x0 - by, y0 - by, x1 + by, y1 + by];

/** The sides a box may move toward, in the order every planner and fix tries them (clockwise from the top). */
export const SIDES = Object.freeze(['up', 'right', 'down', 'left']);
const STEP = Object.freeze({ up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] });
export const shifted = ([x0, y0, x1, y1], side, by) => { const [dx, dy] = STEP[side]; return [x0 + dx * by, y0 + dy * by, x1 + dx * by, y1 + dy * by]; };

/** How far a box reaches past the safe area's furthest edge: {by (px, 0 when inside), edge ('left' | 'top' | 'right' | 'bottom')}. */
export function pastSafe(box, safe) {
  const past = [['left', safe[0] - box[0]], ['top', safe[1] - box[1]], ['right', box[2] - safe[2]], ['bottom', box[3] - safe[3]]];
  let worst = { by: 0, edge: null };
  for (const [edge, by] of past) if (by > worst.by) worst = { by, edge };
  return worst;
}

/** Whether a box lies inside the safe area (its edges may lie on the area's). */
export const insideSafe = (box, safe) => box[0] >= safe[0] && box[1] >= safe[1] && box[2] <= safe[2] && box[3] <= safe[3];
