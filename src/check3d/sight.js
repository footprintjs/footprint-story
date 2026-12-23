/**
 * Whether the camera sees a place: it is in the picture, and nothing stands before it. WHY asked: a trunk that ends inside a table is
 * no fault of a picture that begins above the table, and a list of what nobody can see hides what everybody will.
 */
import { aim, landing } from '../shot/lens.js';

const MARCH = 80;

/** Where a straight way from `eye` to `p` is in a box: [from, to] as shares of it, or null. */
function crossing(eye, p, [lo, hi]) {
  let from = 0, to = 1;
  for (let r = 0; r < 3; r++) {
    const d = p[r] - eye[r];
    if (Math.abs(d) < 1e-12) { if (eye[r] < lo[r] || eye[r] > hi[r]) return null; continue; }
    const [a, b] = [(lo[r] - eye[r]) / d, (hi[r] - eye[r]) / d];
    from = Math.max(from, Math.min(a, b)); to = Math.min(to, Math.max(a, b));
    if (from > to) return null;
  }
  return [from, to];
}
/** Whether a shape stands between the eye and a point. */
function hides(shape, eye, p) {
  const part = crossing(eye, p, shape.box);
  if (!part) return false;
  const long = Math.hypot(...p.map((v, r) => v - eye[r])), close = long * 1e-5;
  let gone = part[0] * long;
  for (let i = 0; i < MARCH && gone <= part[1] * long; i++) {
    const u = gone / long, d = shape.sure(eye[0] + (p[0] - eye[0]) * u, eye[1] + (p[1] - eye[1]) * u, eye[2] + (p[2] - eye[2]) * u);
    if (d <= close) return gone < long - close * 2;
    gone += d;
  }
  return false;
}

/** A question to ask of a place at one moment: `seen(points, but, out)`, whether the camera sees any of them past everything but the shapes
 *  `but` says yes to; `out` is which way a front there faces, for one that shows only from before it. */
export function sightOf({ camera, eye }, frame, shapes) {
  const lens = aim({ ...camera, shift: camera.shift ?? [0, 0] }, frame), solid = shapes.filter((s) => !s.clear);
  return (points, but = () => false, out = null) => points.some((p) => {
    const { x, y } = landing(lens, p);
    if (x === null || x < 0 || x > lens.w || y < 0 || y > lens.h) return false;
    if (out && out.reduce((n, v, r) => n + v * (eye[r] - p[r]), 0) <= 0) return false;
    return !solid.some((s) => !but(s) && hides(s, eye, p));
  });
}
/** Places round the foot of a box, a little above it: its corners, the middles of its edges and its own. */
export const footOf = ([lo, hi], up = 0) => [0, 0.5, 1].flatMap((u) => [0, 0.5, 1].map((v) => [lo[0] + (hi[0] - lo[0]) * u, lo[1] + up, lo[2] + (hi[2] - lo[2]) * v]));
