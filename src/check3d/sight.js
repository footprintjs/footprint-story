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
/** The sides a place is looked for from: as the camera has it, then round it and from above, in degrees past the camera's own; and at last from ABOVE, however low the camera is. */
const ROUND = [[0, 0], [45, 0], [-45, 0], [0, 30], [90, 0], [-90, 0], [135, 0], [-135, 0], [180, 0], [90, 40], [-90, 40], [180, 40]], ABOVE = 35, HIGHEST = 80;
/** How much of a close view the place fills, of its height or, in a tall picture, of its width; and how near to straight along a gap it may be looked at from, as a cosine. */
const FILLS = 0.5, ACROSS = 0.6;
/** Where in the ball a close view shows it is asked whether something stands before it, in its radius: right and up as the view has them. WHY not its middle alone: a box
 *  that covers all but the middle leaves nothing to see. */
const LOOKED = [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]];
/** What is worse in a close view, counted in places covered: that nothing shows of the fault itself, and that the camera stands in something, or under the ground. */
const UNSHOWN = LOOKED.length, WITHIN = 100;
/** How many of the places that show a fault are looked for, from one side. */
const MOST_SHOWN = 12;

/** Some of a list, evenly spread over it. */
export const someOf = (list, most) => (list.length <= most ? list : Array.from({ length: most }, (_, i) => list[Math.floor(i * list.length / most)]));

/**
 * What can be asked of a place at one moment. `but` says which shapes do not count as standing before it.
 *
 *   isPictured(p)               whether it is in the picture, whatever stands before it
 *   hiderOf(p, but)             the shape that stands between the camera and it, or undefined
 *   sees(points, but, out)      whether the camera sees any of them; `out` is which way a front there faces, for one that shows only from before it
 *   viewOf(place, r, {but, out, across, shows})  a camera close to a ball of that radius there, all of it sharp, on a side with nothing before it: the camera's own when it can be,
 *                               else the one with the least before it. It looks `across` a gap and not along it, and sees some of `shows`, when they are given
 */
export function sightOf({ camera, eye }, frame, shapes) {
  const lens = aim({ ...camera, shift: camera.shift ?? [0, 0] }, frame), solid = shapes.filter((s) => !s.clear), none = () => false;
  const isBefore = (from, p, out) => !out || out.reduce((n, v, r) => n + v * (from[r] - p[r]), 0) > 0, hider = (from, p, but) => solid.find((s) => !but(s) && hides(s, from, p)), isClear = (from, p, but) => !hider(from, p, but);
  const isPictured = (p) => { const { x, y } = landing(lens, p); return x !== null && x >= 0 && x <= lens.w && y >= 0 && y <= lens.h; };
  return {
    isPictured,
    hiderOf: (p, but = none) => hider(eye, p, but),
    sees: (points, but = none, out = null) => points.some((p) => isPictured(p) && isBefore(eye, p, out) && isClear(eye, p, but)),
    viewOf(place, r, { but = none, out = null, across = null, shows = [] } = {}) {
      const [x, y, z] = place.map((v, i) => eye[i] - v), own = [Math.atan2(x, z) / DEG, Math.atan2(y, Math.hypot(x, z)) / DEG], focal = LENSES.normal, distance = tidy(distanceFor(r, FILLS * Math.min(1, frame[0] / frame[1]), focal));
      const views = [...ROUND, ...[0, 90, -90, 180].map((round) => [round, ABOVE - own[1]])].map(([round, up]) => ({ target: place.map(tidy), azimuth: tidy(own[0] * DEG + round * DEG), elevation: tidy(Math.min(HIGHEST, own[1] + up) * DEG), distance, focal, aperture: 0 }));
      const isAcross = (from) => !across || Math.abs(across.reduce((n, v, i) => n + v * (from[i] - place[i]), 0)) <= distance * ACROSS, shown = someOf(shows, MOST_SHOWN);
      // how much is wrong with a view: nothing, when it shows the place and what is the matter there
      const wrongOf = (v) => {
        const from = eyeOf(v), [ca, sa, ce, se] = [Math.cos(v.azimuth), Math.sin(v.azimuth), Math.cos(v.elevation), Math.sin(v.elevation)], right = [ca, 0, -sa], up = [-se * sa, ce, -se * ca];
        if (!isBefore(from, place, out) || !isAcross(from)) return Infinity;
        const covered = LOOKED.filter(([a, b]) => !isClear(from, place.map((c, i) => c + (right[i] * a + up[i] * b) * r), but)).length;
        return covered + (shown.length && !shown.some((p) => isClear(from, p, none)) ? UNSHOWN : 0) + (solid.some((s) => s.sure(...from) <= 0) || (from[1] < 0 && place[1] >= 0) ? WITHIN : 0);
      };
      let best = views[0], least = Infinity;
      for (const v of views) { const wrong = wrongOf(v); if (wrong < least) { best = v; least = wrong; } if (least === 0) break; }
      return best;
    },
  };
}
/** Places round the foot of a box, a little above it: its corners, the middles of its edges and its own. */
export const footOf = ([lo, hi], up = 0) => [0, 0.5, 1].flatMap((u) => [0, 0.5, 1].map((v) => [lo[0] + (hi[0] - lo[0]) * u, lo[1] + up, lo[2] + (hi[2] - lo[2]) * v]));
