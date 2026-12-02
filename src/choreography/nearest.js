/**
 * The nearest clear side: how far a box must move, toward which side, to be clear — the fix a critic offers when a
 * label lies over a device or a resting piece covers its stop.
 *
 *   nearestSide(box, clear, safe)   → {side: 'up' | 'right' | 'down' | 'left', by: whole px} | null
 *
 * Each side is tried in the fixed order of boxes.js · SIDES (up, right, down, left), a whole pixel at a time, out to the
 * frame's width: the first place where `clear(moved box)` holds and the moved box lies inside the safe area. The side
 * with the least move wins; on a tie, the earlier side. null when no side clears within the frame. WHY whole pixels
 * and a fixed order: a fix is a number an author types, and the same record must always get the same fix (rule 6).
 */
import { CHOREOGRAPHY } from './numbers.js';
import { SIDES, shifted, insideSafe } from './boxes.js';

const beyond = Object.freeze({ up: (b, s) => b[1] < s[1], right: (b, s) => b[2] > s[2], down: (b, s) => b[3] > s[3], left: (b, s) => b[0] < s[0] });

export function nearestSide(box, clear, safe) {
  const most = CHOREOGRAPHY.frame.value[0];
  let best = null;
  for (const side of SIDES) {
    for (let by = 1; by <= most && (!best || by < best.by); by += 1) {
      const moved = shifted(box, side, by);
      if (beyond[side](moved, safe)) break;   // past the safe area on the side it moves toward: further only goes further out
      if (insideSafe(moved, safe) && clear(moved)) { best = { side, by }; break; }
    }
  }
  return best;
}
