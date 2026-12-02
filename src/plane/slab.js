/**
 * The part of a straight stretch strictly inside an axis-aligned box: the stretch clipped to the box's slab along x and
 * along y in turn (Liang–Barsky); what is left of it, if anything, is inside both. No checks here: callers read their
 * numbers first.
 *
 *   slabClip(px, py, qx, qy, x0, y0, x1, y1)   → [t0, t1] (shares of the way from p to q, 0 ≤ t0 < t1 ≤ 1) | null
 *
 * "Strictly": a stretch along an edge or through a corner only is outside (a stretch running level with a side counts
 * only when it lies more than 1e-9 inside it), and what is left must be longer than 1e-9 of the stretch.
 *
 * WHY a shared leaf (0.42.0): the isometric door asks whether a way runs through a box of words
 * (src/isometric/under.js · crossesBox) and the choreography door how far a route runs under a device's drawn box
 * (src/choreography/critics/routeShape.js). One clip, so the two can never disagree on what "inside" is. Moved out of
 * crossesBox unchanged, arithmetic and tolerances alike (its property test against StoryDeck 0.27.0's copy still holds).
 */
export function slabClip(px, py, qx, qy, x0, y0, x1, y1) {
  let t0 = 0, t1 = 1;
  for (const [delta, lo, hi, from] of [[qx - px, x0, x1, px], [qy - py, y0, y1, py]]) {
    if (Math.abs(delta) < 1e-12) { if (!(from > lo + 1e-9 && from < hi - 1e-9)) return null; continue; }
    let a = (lo - from) / delta, b = (hi - from) / delta;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    if (t1 - t0 <= 1e-9) return null;
  }
  return [t0, t1];
}
