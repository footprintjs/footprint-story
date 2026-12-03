/**
 * Views for the planners: a camera {z, tx, ty} with frame = world × z + [tx, ty] (round 1's reading).
 *
 *   fitView(boxes, safe, most, inset)  the view about the safe area's centre that holds every world box `inset` frame px
 *                                inside the safe area (CHOREOGRAPHY.homeInset for home): the
 *                                zoom rounded down to a hundredth, at most `most`, its offsets to a hundredth, checked as
 *                                printed and stepped down a hundredth while a box is outside (round 1's home-frame fix)
 *   roomOf(view, safe)           the safe area in the world under a view: where the planners place what home must hold
 *   union(boxes)                 the box round them all
 *   between(a, b, s, safe)       the view s of the way from a to b (0 ≤ s ≤ 1): the zoom by equal ratios, the world point at
 *                                the safe area's centre in a line — the one law a push is drawn and judged by
 */
import { toWorld, toFrame } from '../boxes.js';

const r2 = (v) => Number(v.toFixed(2));
export const union = (boxes) => boxes.reduce((u, b) => [Math.min(u[0], b[0]), Math.min(u[1], b[1]), Math.max(u[2], b[2]), Math.max(u[3], b[3])], [Infinity, Infinity, -Infinity, -Infinity]);

export function fitView(boxes, safeArea, most, inset = 0) {
  const safe = [safeArea[0] + inset, safeArea[1] + inset, safeArea[2] - inset, safeArea[3] - inset];   // held this far inside
  const sc = [(safe[0] + safe[2]) / 2, (safe[1] + safe[3]) / 2];
  if (!boxes.length) return { z: 1, tx: r2(sc[0] - 800), ty: r2(sc[1] - 450) };
  const u = union(boxes), c = [(u[0] + u[2]) / 2, (u[1] + u[3]) / 2], w = u[2] - u[0], h = u[3] - u[1];
  const fit = Math.min(w > 0 ? (safe[2] - safe[0]) / w : Infinity, h > 0 ? (safe[3] - safe[1]) / h : Infinity, most);
  for (let z = Math.floor(fit * 100 + 1e-9) / 100; z >= 0.01 - 1e-12; z = r2(z - 0.01)) {
    const view = { z, tx: r2(sc[0] - c[0] * z), ty: r2(sc[1] - c[1] * z) };
    if (boxes.every((b) => { const f = toFrame(b, view); return f[0] >= safe[0] - 1e-6 && f[1] >= safe[1] - 1e-6 && f[2] <= safe[2] + 1e-6 && f[3] <= safe[3] + 1e-6; })) return view;
  }
  return { z: 0.01, tx: r2(sc[0] - c[0] * 0.01), ty: r2(sc[1] - c[1] * 0.01) };
}

export const roomOf = (view, safe) => toWorld(safe, view);

/** The view s of the way from view a to view b (see the module's header). */
export function between(a, b, s, safe) {
  const sc = [(safe[0] + safe[2]) / 2, (safe[1] + safe[3]) / 2], at = (v) => [(sc[0] - v.tx) / v.z, (sc[1] - v.ty) / v.z];
  const z = a.z * (b.z / a.z) ** s, [ca, cb] = [at(a), at(b)], c = [ca[0] + (cb[0] - ca[0]) * s, ca[1] + (cb[1] - ca[1]) * s];
  return { z, tx: sc[0] - c[0] * z, ty: sc[1] - c[1] * z };
}
