/**
 * Views for the planners: a camera {z, tx, ty} with frame = world × z + [tx, ty] (round 1's reading).
 *
 *   fitView(boxes, safe, most)   the view about the safe area's centre that holds every world box inside the safe area: the
 *                                zoom rounded down to a hundredth, at most `most`, its offsets to a hundredth, checked as
 *                                printed and stepped down a hundredth while a box is outside (round 1's home-frame fix)
 *   roomOf(view, safe)           the safe area in the world under a view: where the planners place what home must hold
 *   union(boxes)                 the box round them all
 */
import { toWorld, toFrame } from '../boxes.js';

const r2 = (v) => Number(v.toFixed(2));
export const union = (boxes) => boxes.reduce((u, b) => [Math.min(u[0], b[0]), Math.min(u[1], b[1]), Math.max(u[2], b[2]), Math.max(u[3], b[3])], [Infinity, Infinity, -Infinity, -Infinity]);

export function fitView(boxes, safe, most) {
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
