/**
 * What a body's critics and its fixes measure, one copy for both (so a fix is judged by the very numbers the critic reads).
 *
 *   supportOf(rig, pose)        the span the centre of mass must stay over: each planted foot from its heel (HEEL_SHARE of
 *                               the foot behind the ankle) to its toe, shrunk by BALANCE_MARGIN of the foot at each end
 *   overSupport(x, span)        how far x lies outside the span (px; under 0: inside by that much)
 *   worst(samples, key)         {value, at, i}: the largest of a sample number over a track
 *
 * WHY a heel: a rig's foot runs from the ankle to the toe, and a person stands with the centre of mass over the ankle —
 * on the very end of that part. The heel reaches about a quarter of the foot behind the ankle (ours: the share of the
 * foot behind the ankle joint in a standing adult); without it every standing body would read as falling backward.
 */
import { placeParts } from '../../body/pose.js';

export const HEEL_SHARE = 0.25;
/** The margin inside the feet (§4: 5% of the foot's length, ours). */
export const BALANCE_MARGIN = 0.05;

export function supportOf(rig, pose) {
  if (!rig.feet.length) return null;
  const placed = placeParts(rig, pose), xs = [];
  let length = 0;
  for (const f of rig.feet) {
    const q = placed[rig.parts.findIndex((p) => p.name === f)], len = Math.hypot(q.end[0] - q.start[0], q.end[1] - q.start[1]);
    const dx = (q.end[0] - q.start[0]) / (len || 1);
    xs.push(q.start[0] - dx * HEEL_SHARE * len, q.end[0]);
    length = Math.max(length, len);
  }
  const m = BALANCE_MARGIN * length;
  return [Math.min(...xs) + m, Math.max(...xs) - m];
}

export const overSupport = (x, span) => Math.max(span[0] - x, x - span[1]);

export function worst(samples, key) {
  let value = -Infinity, at = 0, i = -1;
  samples.forEach((s, k) => { if (s[key] > value) { value = s[key]; at = s.t; i = k; } });
  return { value, at, i };
}
