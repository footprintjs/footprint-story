/**
 * A route's way as numbers: points [[x, y], …] joined by straight stretches.
 *
 *   wayLength(points)           the length along the way
 *   bendsOf(points)             how many times it turns: two stretches in a row turn when the cosine between them is at
 *                               most CHOREOGRAPHY.straight (a stretch of no length is skipped)
 *   backtrack(points)           how far the way runs back on itself along x or y, the more of the two: half of (the way
 *                               travelled along the axis − how far it got), 0 for a way that only goes forward
 *   timesCrossed(a, b)          how many times two ways cross: stretches that pass through each other, strictly — a shared
 *                               end or a touch is no crossing
 *   lengthInside(points, box)   how far a way runs strictly inside a box (each stretch clipped: src/plane/slab.js)
 *
 * WHY backtrack by axis: on a flat picture a route that overshoots its port and comes back reads as a fold whether it
 * turns square or not; along each axis a way that only goes forward travels exactly as far as it gets, so the excess is
 * the fold. The isometric grid's hairpins (src/isometric/hairpins.js) count in tiles, so they are not reused here.
 */
import { CHOREOGRAPHY } from './numbers.js';
import { slabClip } from '../plane/slab.js';

export const wayLength = (points) => points.slice(1).reduce((sum, q, k) => sum + Math.hypot(q[0] - points[k][0], q[1] - points[k][1]), 0);

export function bendsOf(points) {
  const runs = [];
  for (let k = 1; k < points.length; k += 1) {
    const dx = points[k][0] - points[k - 1][0], dy = points[k][1] - points[k - 1][1], len = Math.hypot(dx, dy);
    if (len > 1e-9) runs.push([dx / len, dy / len]);
  }
  let bends = 0;
  for (let k = 1; k < runs.length; k += 1) if (runs[k][0] * runs[k - 1][0] + runs[k][1] * runs[k - 1][1] <= CHOREOGRAPHY.straight.value) bends += 1;
  return bends;
}

export function backtrack(points) {
  let most = 0;
  for (const axis of [0, 1]) {
    let travel = 0;
    for (let k = 1; k < points.length; k += 1) travel += Math.abs(points[k][axis] - points[k - 1][axis]);
    most = Math.max(most, (travel - Math.abs(points.at(-1)[axis] - points[0][axis])) / 2);
  }
  return most;
}

/** Which side of the line a→b the point c lies on: the sign of the cross product (0 on the line). */
const sideOf = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));

export function timesCrossed(a, b) {
  let n = 0;
  for (let i = 1; i < a.length; i += 1) for (let j = 1; j < b.length; j += 1) {
    const p = a[i - 1], q = a[i], r = b[j - 1], s = b[j];
    if (sideOf(p, q, r) * sideOf(p, q, s) < 0 && sideOf(r, s, p) * sideOf(r, s, q) < 0) n += 1;
  }
  return n;
}

export function lengthInside(points, [x0, y0, x1, y1]) {
  let inside = 0;
  for (let k = 1; k < points.length; k += 1) {
    const [px, py] = points[k - 1], [qx, qy] = points[k], cut = slabClip(px, py, qx, qy, x0, y0, x1, y1);
    if (cut) inside += (cut[1] - cut[0]) * Math.hypot(qx - px, qy - py);
  }
  return inside;
}
