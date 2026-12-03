/**
 * A route's way as numbers: points [[x, y], …] joined by straight stretches.
 *
 *   wayLength(points)                 the length along the way
 *   turningOf(points)                 {bends, weave}: how many bends it has, and how much of its turning cancels out
 *   bendsOf(points)                   turningOf(points).bends
 *   backtrack(points)                 how far the way runs back against its own heading, from its start to its end
 *   segmentIndex(points, tick?)       its stretches in a box index (index.js), for the two below
 *   timesCrossed(a, bIndex, tick?)    how many times way `a` crosses the way indexed in `bIndex`: stretches that pass
 *                                     through each other, strictly — a shared end or a touch is no crossing
 *   lengthInside(points, box, index?, tick?)   how far a way runs strictly inside a box (src/plane/slab.js)
 *   shapeOf(points)                   {bends, weave, detour, fold, length, straight}: a way's shape, as route-shape measures it
 *   SHAPE_FAULTS                      the one rule each of those is judged by: {bends, weave, detour, fold} → (value) → over?
 *                                     — route-shape's findings and the route planner both ask it (0.44.0, one law)
 *
 * **Bends are counted by turning, not by corner points** — one rule, so a corner drawn round, a corner drawn square and a
 * straight line drawn by hand each read as what they are:
 *   1. A *curve* is a run of turns all the same way. A turn of no size is skipped; the run ends where the turning changes
 *      hand, or at a stretch longer than CHOREOGRAPHY.bendGap that has a *corner* (a single turn of at least
 *      CHOREOGRAPHY.cornerTurn) at either end. So a rounded corner of any radius and any number of stretches is one curve;
 *      two square corners are two curves when apart, one curve of twice the turn when near.
 *   2. A curve turning less than CHOREOGRAPHY.bendTurn in all is no bend; otherwise it is max(1, round(its turn ÷ 90°))
 *      bends — a 90° corner one, a U (180°) two, square or round, near or apart.
 *   3. A curve too small to be a bend but at least CHOREOGRAPHY.wiggleTurn adds its turn to `weave`: turning that cancels
 *      out (a way that zig-zags). Smaller curves are a line's own jitter and add nothing — summing them would count noise.
 * A straight line drawn with its heading jittering up to ±1° has curves of at most 2° (a run of one-way turns sums to the
 * heading's change, which ±1° bounds), so no bend and no weave; ten 7° turns back and forth weave 70°.
 *
 * **What a bare list of points cannot tell:** a round corner of radius 400 drawn in 4 stretches (156 px apart, 22.5° each)
 * and four separate 22.5° turns 156 px apart are the same points. Rule 1 reads them as one curve, so two gentle turns the
 * same way far apart (neither a corner) count as one bend of their summed turn — the reading that keeps every rounded
 * corner one bend, as the design asks; a square corner is never merged across a long stretch.
 *
 * **Backtrack** measures each stretch against the heading from the way's start to its end: a way that only goes forward
 * never runs against it, however it jitters sideways (a per-axis measure would count the jitter); CHOREOGRAPHY.foldMost
 * is the least that reads as a fold.
 */
import { CHOREOGRAPHY } from './numbers.js';
import { slabClip } from '../plane/slab.js';
import { boxIndex } from './index.js';

export const wayLength = (points) => points.slice(1).reduce((sum, q, k) => sum + Math.hypot(q[0] - points[k][0], q[1] - points[k][1]), 0);

const DEG = Math.PI / 180;

export function turningOf(points) {
  const stretches = [];
  for (let k = 1; k < points.length; k += 1) {
    const dx = points[k][0] - points[k - 1][0], dy = points[k][1] - points[k - 1][1], len = Math.hypot(dx, dy);
    if (len > 1e-9) stretches.push({ u: [dx / len, dy / len], len });
  }
  // the turn at each corner point, with the stretch before it
  const turns = [];
  for (let k = 1; k < stretches.length; k += 1) {
    const [a, b] = [stretches[k - 1].u, stretches[k].u];
    turns.push({ turn: Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]), before: stretches[k - 1].len });
  }
  const corner = CHOREOGRAPHY.cornerTurn.value * DEG, least = CHOREOGRAPHY.bendTurn.value * DEG, wiggle = CHOREOGRAPHY.wiggleTurn.value * DEG, gap = CHOREOGRAPHY.bendGap.value;
  let bends = 0, weave = 0, curve = 0, lastTurn = 0;
  const close = () => {
    const size = Math.abs(curve);
    if (size >= least - 1e-12) bends += Math.max(1, Math.round(size / (90 * DEG) + 1e-9));
    else if (size >= wiggle - 1e-12) weave += size;
    curve = 0;
  };
  for (const { turn, before } of turns) {
    if (Math.abs(turn) < 1e-12) continue;
    const apart = before > gap && (Math.abs(turn) >= corner || Math.abs(lastTurn) >= corner);
    if (curve !== 0 && (Math.sign(turn) !== Math.sign(curve) || apart)) close();
    curve += turn; lastTurn = turn;
  }
  close();
  return { bends, weave: weave / DEG };
}

export const bendsOf = (points) => turningOf(points).bends;

export function backtrack(points) {
  const hx = points.at(-1)[0] - points[0][0], hy = points.at(-1)[1] - points[0][1], h = Math.hypot(hx, hy);
  if (!(h > 0)) return 0;
  let back = 0;
  for (let k = 1; k < points.length; k += 1) {
    const along = ((points[k][0] - points[k - 1][0]) * hx + (points[k][1] - points[k - 1][1]) * hy) / h;
    if (along < 0) back -= along;
  }
  return back;
}

/** A stretch's box, grown by a hair so a level or upright stretch (a box of no height or width) can still meet one. */
const HAIR = 0.5;
const stretchBox = (p, q) => [Math.min(p[0], q[0]) - HAIR, Math.min(p[1], q[1]) - HAIR, Math.max(p[0], q[0]) + HAIR, Math.max(p[1], q[1]) + HAIR];

export function segmentIndex(points, tick = undefined) {
  return boxIndex(points.slice(1).map((q, k) => k), (k) => stretchBox(points[k], points[k + 1]), tick);
}

/** Which side of the line a→b the point c lies on: the sign of the cross product (0 on the line). */
const sideOf = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));

export function timesCrossed(a, b, bIndex, tick = undefined) {
  let n = 0;
  for (let i = 1; i < a.length; i += 1) {
    const p = a[i - 1], q = a[i];
    for (const j of bIndex.meeting(stretchBox(p, q))) {
      if (tick) tick();
      const r = b[j], s = b[j + 1];
      if (sideOf(p, q, r) * sideOf(p, q, s) < 0 && sideOf(r, s, p) * sideOf(r, s, q) < 0) n += 1;
    }
  }
  return n;
}

export function lengthInside(points, [x0, y0, x1, y1], index = undefined, tick = undefined) {
  let inside = 0;
  const ks = index ? index.meeting([x0, y0, x1, y1]) : points.slice(1).map((_, k) => k);
  for (const k of ks) {
    if (tick) tick();
    const [px, py] = points[k], [qx, qy] = points[k + 1], cut = slabClip(px, py, qx, qy, x0, y0, x1, y1);
    if (cut) inside += (cut[1] - cut[0]) * Math.hypot(qx - px, qy - py);
  }
  return inside;
}

const EPS = 1e-9;
/** A way's shape, as route-shape measures it: bends and weave by turning, the detour, the fold against its heading. */
export function shapeOf(points) {
  const length = wayLength(points), straight = Math.hypot(points.at(-1)[0] - points[0][0], points.at(-1)[1] - points[0][1]), { bends, weave } = turningOf(points);
  return { bends, weave, detour: straight > 0 ? length / straight : Infinity, fold: backtrack(points), length, straight };
}

/** Whether a measure of a way's shape is a fault: the one rule route-shape's findings and the route planner both read. */
export const SHAPE_FAULTS = Object.freeze({
  bends: (v) => v > CHOREOGRAPHY.bends.value,
  weave: (v) => v >= CHOREOGRAPHY.weaveMost.value - EPS,
  detour: (v) => v > CHOREOGRAPHY.detour.value + EPS,
  fold: (v) => v > CHOREOGRAPHY.foldMost.value + EPS,
});
