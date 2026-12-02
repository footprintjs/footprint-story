/**
 * A route's way as numbers: points [[x, y], …] joined by straight stretches.
 *
 *   wayLength(points)           the length along the way
 *   bendsOf(points)             how many bends it has — not how many corner points: the turns are summed along runs of
 *                               them (a straight stretch longer than CHOREOGRAPHY.bendGap ends a run), a run is cut where
 *                               the turning changes hand, and each piece turning CHOREOGRAPHY.bendTurn or more in all is a
 *                               bend; a run that weaves both ways in turns too small to count, yet turns that much in all
 *                               (the sum of their sizes), is one bend. So one rounded corner drawn as an arc of any number
 *                               of stretches is one bend, an S is two, and ten small turns are counted by their sum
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
  const stretches = [];
  for (let k = 1; k < points.length; k += 1) {
    const dx = points[k][0] - points[k - 1][0], dy = points[k][1] - points[k - 1][1], len = Math.hypot(dx, dy);
    if (len > 1e-9) stretches.push({ u: [dx / len, dy / len], len });
  }
  const least = CHOREOGRAPHY.bendTurn.value * Math.PI / 180, gap = CHOREOGRAPHY.bendGap.value;
  let bends = 0, piece = 0, runAbs = 0, runBends = 0;
  const endPiece = () => { if (Math.abs(piece) >= least - 1e-12) { bends += 1; runBends += 1; } piece = 0; };
  const endRun = () => { endPiece(); if (!runBends && runAbs >= least - 1e-12) bends += 1; runAbs = 0; runBends = 0; };
  for (let k = 1; k < stretches.length; k += 1) {
    if (stretches[k - 1].len > gap && k > 1) endRun();   // a long straight between: the turns before and after are apart
    const [a, b] = [stretches[k - 1].u, stretches[k].u], turn = Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]);
    if (Math.abs(turn) < 1e-12) continue;
    if (piece !== 0 && Math.sign(turn) !== Math.sign(piece)) endPiece();   // the turning changes hand: an S is two
    piece += turn; runAbs += Math.abs(turn);
  }
  endRun();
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
