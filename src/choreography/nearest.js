/**
 * The nearest clear side: how far a box must move, toward which side, to be clear — the fix a critic offers when a
 * label lies over a device or a resting piece covers its stop.
 *
 *   nearestSide(box, { keep, index }, safe, count?)   → {side: 'up' | 'right' | 'down' | 'left', by: whole px} | null
 *     keep    [{box, most}]: boxes the moved box may overlap by at most `most` px² (a stop: a tenth of its area)
 *     index   {meeting(box) → boxes}: the boxes it must not overlap at all that meet a box (index.js · boxIndex)
 *
 * Found from the edges, not by trying every pixel: moving toward a side, the moved box overlaps a box by more than
 * `most` exactly on one open range of distances — the range whose ends put an edge of the one just past an edge of the
 * other (with `most` ÷ the overlap across the move: for a box on its own, 0). So each side is the smallest whole pixel,
 * from 1 out to the frame's width and inside the safe area, that no such range covers: the ranges sorted, then swept
 * once. The side with the least move wins; on a tie, the earlier of boxes.js · SIDES (up, right, down, left). null when
 * no side clears. WHY whole pixels and a fixed order: a fix is a number an author types, and the same record must always
 * get the same fix (rule 6). Each side costs log n plus the boxes in the stretch it could sweep, out to its furthest move
 * (`count`: once per box compared).
 */
import { CHOREOGRAPHY } from './numbers.js';
import { SIDES } from './boxes.js';

const AXIS = Object.freeze({ up: [1, -1], down: [1, 1], left: [0, -1], right: [0, 1] });
const EPS = 1e-9;

/** The least whole move toward `side`, or null. */
function along(box, side, keep, index, safe, count) {
  const [axis, sign] = AXIS[side], cross = 1 - axis, p0 = box[axis], p1 = box[axis + 2];
  if (box[cross] < safe[cross] - EPS || box[cross + 2] > safe[cross + 2] + EPS) return null;   // out of the safe area across the move: no move along it helps
  // the moves that keep it inside the safe area along the move, as a range of `by`
  const [rangeLo, rangeHi] = sign > 0 ? [safe[axis] - p0, safe[axis + 2] - p1] : [p1 - safe[axis + 2], p0 - safe[axis]];
  const lo = Math.max(1, Math.ceil(rangeLo - EPS)), hi = Math.min(CHOREOGRAPHY.frame.value[0], Math.floor(rangeHi + EPS));
  if (lo > hi) return null;
  // only what lies in its way can stop it: the boxes meeting the stretch it could sweep, out to its furthest move
  const swept = [...box];
  if (sign > 0) swept[axis + 2] = p1 + hi; else swept[axis] = p0 - hi;
  const ranges = [];
  for (const { box: b, most } of [...keep, ...index.meeting(swept).map((b) => ({ box: b, most: 0 }))]) {
    if (count) count();
    const across = Math.min(box[cross + 2], b[cross + 2]) - Math.max(box[cross], b[cross]);
    if (!(across > 0)) continue;
    const allow = most / across;
    if (!(allow < p1 - p0 && allow < b[axis + 2] - b[axis])) continue;   // it can never overlap by more than allowed
    // overlap > allow exactly while the moved [p0 + d, p1 + d] has p1 + d > b0 + allow and p0 + d < b1 − allow
    const dFrom = b[axis] - p1 + allow, dTo = b[axis + 2] - p0 - allow;
    ranges.push(sign > 0 ? [dFrom, dTo] : [-dTo, -dFrom]);
  }
  ranges.sort((a, b) => a[0] - b[0]);
  let by = lo;
  for (const [from, to] of ranges) {
    if (from + EPS >= by) break;                          // every later range starts later still: `by` is clear
    if (by < to - EPS) by = Math.ceil(to - EPS);          // inside this open range: past its far end
  }
  return by <= hi ? by : null;
}

export function nearestSide(box, { keep = [], index }, safe, count = undefined) {
  let best = null;
  for (const side of SIDES) {
    const by = along(box, side, keep, index, safe, count);
    if (by !== null && (!best || by < best.by)) best = { side, by };
  }
  return best;
}
