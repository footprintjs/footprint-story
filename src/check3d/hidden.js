/**
 * What a shot is on, and the camera cannot see: a wall stands before all of it.
 *
 * WHY here, when the planner's own check tells what hides what (scene3d/check.js): that one takes every thing as a box, and what stands in a room is inside the
 * room's box, so a camera outside the walls has nothing before it. Here the walls are where they are. What the planner told of a shot is not told again.
 */
import { boxRound, pointsOn } from '../shapes3d/shapes.js';
import { someOf } from './sight.js';

/** How much of what is in the picture has to be covered, and how many places on each thing are looked for. Ours. */
const COVERED = 0.95, PLACES = 60;
const bodyOf = (name) => name.replace(/\.face$/, ''), middle = ([lo, hi]) => lo.map((v, r) => (v + hi[r]) / 2);

/** The shot that is held at t, when next to nothing is seen of anything it is on: [{shot, names, by, share, from, until, at, r}], `by` what hides the most of it, `until` null for the last shot. */
export function outOfSight(plan, t, things, { isPictured, hiderOf }) {
  const shot = plan.camera.findLastIndex((s) => s.at <= t), s = plan.camera[shot];
  if (!s || t < s.landed || plan.findings.some((f) => f.critic === 'blocked' && f.shot === shot)) return [];
  const names = [...new Set(s.on.map(bodyOf))].filter((n) => things.has(n)), by = new Map();
  let looked = 0;
  for (const name of names) {
    for (const p of someOf(things.get(name).flatMap(pointsOn), PLACES)) {
      if (!isPictured(p)) continue;
      looked++;
      const hider = hiderOf(p, (x) => names.includes(x.thing));
      if (hider) by.set(hider.thing, (by.get(hider.thing) ?? 0) + 1);
    }
  }
  const covered = [...by.values()].reduce((n, v) => n + v, 0);
  if (!looked || covered < looked * COVERED) return [];
  const box = boxRound(names.flatMap((n) => things.get(n)));
  return [{ shot, names, by: [...by].reduce((x, y) => (y[1] > x[1] ? y : x))[0], share: covered / looked, from: s.landed, until: shot + 1 < plan.camera.length ? s.until : null, at: middle(box), r: Math.hypot(...box[1].map((v, r) => v - box[0][r])) / 2 }];
}
