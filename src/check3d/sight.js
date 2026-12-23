/**
 * Whether the camera sees a place: it is in the picture, and nothing stands before it. WHY asked: a trunk that ends inside a table is
 * no fault of a picture that begins above the table, and a list of what nobody can see hides what everybody will.
 */
import { distanceFor } from '../shot/camera.js';
import { aim, landing } from '../shot/lens.js';
import { LENSES } from '../shot/views.js';
import { eyeOf } from '../scene3d/pose.js';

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

const DEG = Math.PI / 180, tidy = (v) => Math.round(v * 1e4) / 1e4 + 0;
/** The sides a place is looked for from: as the camera has it, then round it and from above, in degrees past the camera's own. */
const ROUND = [[0, 0], [45, 0], [-45, 0], [0, 30], [90, 0], [-90, 0], [135, 0], [-135, 0], [180, 0], [90, 40], [-90, 40], [180, 40]], HIGHEST = 80;
/** How much of a close view's height the place fills; and how near to straight along a gap it may be looked at from, as a cosine. */
const FILLS = 0.5, ACROSS = 0.6;

/**
 * What can be asked of a place at one moment. `but` says which shapes do not count as standing before it.
 *
 *   sees(points, but, out)      whether the camera sees any of them; `out` is which way a front there faces, for one that shows only from before it
 *   viewOf(place, r, but, out, across)  a camera close to a ball of that radius there, all of it sharp, on a side with nothing before it: the camera's own when it can be; one that looks
 *                               `across` a gap and not along it, when that is given
 */
export function sightOf({ camera, eye }, frame, shapes) {
  const lens = aim({ ...camera, shift: camera.shift ?? [0, 0] }, frame), solid = shapes.filter((s) => !s.clear);
  const isBefore = (from, p, out) => !out || out.reduce((n, v, r) => n + v * (from[r] - p[r]), 0) > 0, isClear = (from, p, but) => !solid.some((s) => !but(s) && hides(s, from, p)), none = () => false;
  return {
    sees: (points, but = none, out = null) => points.some((p) => {
      const { x, y } = landing(lens, p);
      return x !== null && x >= 0 && x <= lens.w && y >= 0 && y <= lens.h && isBefore(eye, p, out) && isClear(eye, p, but);
    }),
    viewOf(place, r, but = none, out = null, across = null) {
      const [x, y, z] = place.map((v, i) => eye[i] - v), own = [Math.atan2(x, z) / DEG, Math.atan2(y, Math.hypot(x, z)) / DEG], focal = LENSES.normal, distance = tidy(distanceFor(r, FILLS, focal));
      const views = ROUND.map(([round, up]) => ({ target: place.map(tidy), azimuth: tidy(own[0] * DEG + round * DEG), elevation: tidy(Math.min(HIGHEST, own[1] + up) * DEG), distance, focal, aperture: 0 }));
      const isAcross = (from) => !across || Math.abs(across.reduce((n, v, i) => n + v * (from[i] - place[i]), 0)) <= distance * ACROSS;
      return views.find((v) => isBefore(eyeOf(v), place, out) && isAcross(eyeOf(v)) && isClear(eyeOf(v), place, but)) ?? views[0];
    },
  };
}
/** Places round the foot of a box, a little above it: its corners, the middles of its edges and its own. */
export const footOf = ([lo, hi], up = 0) => [0, 0.5, 1].flatMap((u) => [0, 0.5, 1].map((v) => [lo[0] + (hi[0] - lo[0]) * u, lo[1] + up, lo[2] + (hi[2] - lo[2]) * v]));
