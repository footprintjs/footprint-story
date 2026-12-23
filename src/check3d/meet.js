/**
 * How two shapes meet: how far apart they are, how far one goes into the other, how far one falls before it lies on the other.
 *
 * Both only say how far a point is from them (shapes.js), so a ball, a box and a turned cup are all one case. WHY searched for and
 * not worked out: a stretched ball against a turned outline has no formula, and what is asked is a fault an eye would see.
 */
import { pointsOn } from './shapes.js';

const STEPS = 12, HALVINGS = 9, GRID = 5, FALLS = 60;

/** How far two boxes are from each other, 0 where they meet. */
export const boxesApart = ([a, b], [c, d]) => Math.hypot(...a.map((v, r) => Math.max(0, c[r] - b[r], v - d[r])));

/** The least of `list` by what `of` gives each: [its value, it]. */
function leastOf(list, of) { let best = Infinity, at = null; for (const p of list) { const d = of(p); if (d < best) { best = d; at = p; } } return [best, at]; }

/** From a point, onto one shape's surface and then the other's, by turns: the two points nearest each other, when they are apart. */
function homeIn(a, b, start) {
  const way = [0, 0, 0];
  let p = start, d = Infinity;
  for (let i = 0; i < STEPS; i++) {
    const [near, other] = i % 2 ? [a, b] : [b, a], e = near.far(p[0], p[1], p[2], way);
    p = [p[0] - e * way[0], p[1] - e * way[1], p[2] - e * way[2]];
    d = Math.min(d, other.far(p[0], p[1], p[2]));
    if (d <= 0) return 0;
  }
  return d;
}

/** How far apart two shapes are, 0 when they touch or go into each other. */
export function gapOf(a, b) {
  const [da, pa] = leastOf(pointsOn(a), (p) => b.far(p[0], p[1], p[2])), [db, pb] = leastOf(pointsOn(b), (p) => a.far(p[0], p[1], p[2]));
  if (da <= 0 || db <= 0) return 0;
  return Math.min(da, db, homeIn(a, b, da < db ? pa : pb));
}

/** Where two shapes go into each other, how thick what they share is, and where: {deep, at}; null when they do not. */
export function overlapOf(a, b) {
  const lo = a.box[0].map((v, r) => Math.max(v, b.box[0][r])), hi = a.box[1].map((v, r) => Math.min(v, b.box[1][r]));
  if (lo.some((v, r) => v >= hi[r])) return null;
  const both = ([x, y, z]) => Math.max(a.far(x, y, z), b.far(x, y, z)), within = (p) => p.every((v, r) => v >= lo[r] && v <= hi[r]), grid = [];
  for (let i = 0; i < GRID; i++) for (let k = 0; k < GRID; k++) for (let n = 0; n < GRID; n++) grid.push([i, k, n].map((v, r) => lo[r] + (hi[r] - lo[r]) * (v + 0.5) / GRID));
  let best = null;
  for (const starts of [grid, pointsOn(a).filter(within), pointsOn(b).filter(within)]) {
    let [d, at] = leastOf(starts, both), step = hi.map((v, r) => (v - lo[r]) / GRID / 2);
    if (!at) continue;
    for (let i = 0; i < HALVINGS; i++) {
      const round = [];
      for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) round.push([at[0] + x * step[0], at[1] + y * step[1], at[2] + z * step[2]]);
      const [e, to] = leastOf(round, both);
      if (e < d) { d = e; at = to; } else step = step.map((v) => v / 2);
    }
    if (d < 0 && (!best || -2 * d > best.deep)) best = { deep: -2 * d, at };
  }
  return best;
}

const over = (p, [lo, hi]) => p[0] >= lo[0] && p[0] <= hi[0] && p[2] >= lo[2] && p[2] <= hi[2];
/** How far a point goes straight up (`way` 1) or down (-1) before it is on `shape`; Infinity when it goes past it, or has gone `most`. */
function untilOn(shape, [x, y, z], way, most) {
  const end = way < 0 ? y - shape.box[0][1] : shape.box[1][1] - y, close = Math.max(1e-9, Math.min(most, end) * 1e-3);
  let gone = Math.max(0, way < 0 ? y - shape.box[1][1] : shape.box[0][1] - y);
  for (let i = 0; i < FALLS && gone <= end && gone < most; i++) {
    const d = shape.sure(x, y + way * gone, z);
    if (d <= close) return gone;
    gone += d;
  }
  return Infinity;
}
/** How far `a` falls before it lies on `b`, if that is less than `most`; else `most`. */
export function fallOf(a, b, most) {
  if (a.box[0][1] - b.box[1][1] >= most || a.box[1][1] < b.box[0][1] || a.box[0][0] > b.box[1][0] || a.box[1][0] < b.box[0][0] || a.box[0][2] > b.box[1][2] || a.box[1][2] < b.box[0][2]) return most;
  let least = most;
  for (const p of pointsOn(a)) if (over(p, b.box)) least = Math.min(least, untilOn(b, p, -1, least));
  for (const p of pointsOn(b)) if (over(p, a.box)) least = Math.min(least, untilOn(a, p, 1, least));
  return least;
}

/** How far straight up `a` must go to come out of `b`: from each point of either that is in the other, to where it is out again. */
export function liftOf(a, b) {
  const out = (shape, [x, y, z], way) => {
    let gone = 0;
    for (let i = 0; i < FALLS; i++) { const d = -shape.sure(x, y + way * gone, z); if (d <= 1e-9) return gone; gone += d; }
    return gone;
  };
  let most = 0;
  for (const p of pointsOn(a)) if (b.far(p[0], p[1], p[2]) < 0) most = Math.max(most, out(b, p, 1));
  for (const p of pointsOn(b)) if (a.far(p[0], p[1], p[2]) < 0) most = Math.max(most, out(a, p, -1));
  return most;
}
