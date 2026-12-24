/**
 * How far one shape has to go, a given way, until all of another is behind it: where a thing comes down on what is under it.
 *
 * Two shapes with flat faces first touch where a corner of one is on a face of the other or where two edges cross, and nowhere else. So every corner and every crossing is looked at (facets.js) and
 * the one that asks for most is where they meet, however thin the rim there. From that place out.js goes on to where round sides meet, which faces are only near.
 *
 * WHY not out.js alone, as the check does: it looks along lines a few to a side, and a glass's rim is between them. A check may miss that one; a book put on the glass may not go through it.
 */
import { GRAZE, facetsOf } from './facets.js';
import { climbOf, linesOf } from './out.js';

/** How many of a shape's edges or faces share a square of the floor they are looked up by, and the most squares to a side. */
const SHARE = 4, MOST_SQUARES = 32;
const byTop = (a, b) => b.top - a.top, byFoot = (a, b) => a.foot - b.foot;

/** A shape's corners, edges and faces as seen along the way, each {p: [[aside, across, along] …], foot, top, lo, hi}. What comes down is a hair smaller than it is, seen so, and as high. */
function seenAlong(shape, axes, comesDown) {
  const { points, less, edges, faces } = facetsOf(shape), aside = comesDown ? less : points, at = [], along = (w, p, i) => w[0] * p[i] + w[1] * p[i + 1] + w[2] * p[i + 2];
  for (let i = 0; i < points.length; i += 3) at.push([along(axes[0], aside, i), along(axes[1], aside, i), along(axes[2], points, i)]);
  const some = (list, n) => Array.from({ length: list.length / n }, (_, i) => {
    const p = list.slice(i * n, i * n + n).map((k) => at[k]), [ss, ts, hs] = [0, 1, 2].map((k) => p.map((q) => q[k]));
    return { p, foot: Math.min(...hs), top: Math.max(...hs), lo: [Math.min(...ss), Math.min(...ts)], hi: [Math.max(...ss), Math.max(...ts)] };
  });
  return [some(at.map((_, i) => i), 1), some(edges, 2), some(faces, 3)];
}
/** Pieces by the squares they are over: {top, over(piece)}, `over` the lists of those that may be over the same place, each from the highest top. */
function squared(list) {
  list.sort(byTop);
  const n = Math.max(1, Math.min(MOST_SQUARES, Math.ceil(Math.sqrt(list.length / SHARE)))), lo = [0, 1].map((k) => Math.min(...list.map((x) => x.lo[k]))), wide = [0, 1].map((k) => (Math.max(...list.map((x) => x.hi[k])) - lo[k]) / n || 1), squares = Array.from({ length: n * n }, () => []);
  const over = (x) => {
    // from the square its least is in to the one its most is in, a hair more each way: what lies on the last edge of them all is in the last one
    const [[a, b], [c, d]] = [0, 1].map((k) => [x.lo[k] - wide[k] * 1e-9, x.hi[k] + wide[k] * 1e-9].map((v) => Math.floor((v - lo[k]) / wide[k]))), out = [];
    for (let i = Math.max(0, a); i <= Math.min(n - 1, b); i++) for (let k = Math.max(0, c); k <= Math.min(n - 1, d); k++) out.push(squares[i * n + k]);
    return out;
  };
  for (const x of list) for (const square of over(x)) square.push(x);
  return { top: list[0]?.top ?? -Infinity, over };
}
/** The same shape is come down on by many, and comes down on many. */
const SEEN = [new WeakMap(), new WeakMap()];
function seen(shape, axes, comesDown) {
  const of = SEEN[comesDown ? 0 : 1], key = axes[2].join(), was = of.get(shape);
  if (was?.key === key) return was.lists;
  const lists = seenAlong(shape, axes, comesDown).map((list) => (comesDown ? list.sort(byFoot) : squared(list)));
  of.set(shape, { key, lists });
  return lists;
}

/** How far along a face is at a place, or null when it is not over it. */
function faceAt([a, b, c], s, t) {
  const all = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  if (Math.abs(all) < 1e-18) return null;
  const u = ((s - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (t - a[1])) / all, v = ((b[0] - a[0]) * (t - a[1]) - (s - a[0]) * (b[1] - a[1])) / all;
  return u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9 ? null : a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]);
}
/** Where two edges cross as seen along the way: [aside, across, how much further along the second is there], or null. */
function crossing([a, b], [c, d]) {
  const p = [b[0] - a[0], b[1] - a[1]], q = [d[0] - c[0], d[1] - c[1]], all = p[0] * q[1] - p[1] * q[0];
  if (Math.abs(all) < 1e-18) return null;
  const u = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / all, v = ((c[0] - a[0]) * p[1] - (c[1] - a[1]) * p[0]) / all;
  return u < 0 || u > 1 || v < 0 || v > 1 ? null : [a[0] + p[0] * u, a[1] + p[1] * u, c[2] + (d[2] - c[2]) * v - a[2] - (b[2] - a[2]) * u];
}

/** Where two shapes first touch as `a` comes back along `way` onto `b`, by their faces, if that is further than `least`: {by, line}; null when it is not. */
function facesMeet(a, b, way, least) {
  const axes = [...linesOf(way), way], [corners, edges, faces] = seen(a, axes, true), [corners2, edges2, faces2] = seen(b, axes, false);
  let by = least, line = null;
  const told = (d, s, t) => { if (d > by) { by = d; line = [s, t]; } };
  /** Every pair that could ask for more than is known. What could not comes after it, on both sides. */
  const each = (low, high, look) => {
    for (const x of low) {
      if (high.top - x.foot <= by) return;
      for (const square of high.over(x)) for (const y of square) { if (y.top - x.foot <= by) break; if (x.lo[0] <= y.hi[0] && x.hi[0] >= y.lo[0] && x.lo[1] <= y.hi[1] && x.hi[1] >= y.lo[1]) look(x.p, y.p); }
    }
  };
  each(corners, faces2, ([[s, t, h]], p) => { const at = faceAt(p, s, t); if (at !== null) told(at - h, s, t); });
  each(faces, corners2, (p, [[s, t, h]]) => { const at = faceAt(p, s, t); if (at !== null) told(h - at, s, t); });
  each(edges, edges2, (p, q) => { const at = crossing(p, q); if (at) told(at[2], at[0], at[1]); });
  return line && { by, line };
}

/** How thick a shape is where it is thinnest, from outside to outside: a sheet next to nothing. */
const thinOf = ({ solid, m }) => Math.min(...solidSize(solid).map((v, k) => v * Math.hypot(m[3 * k], m[3 * k + 1], m[3 * k + 2])));
const solidSize = ({ kind, size, outline }) => { if (kind === 'block') return size; const [rs, ys] = [0, 1].map((k) => outline.map((p) => p[k])), wide = 2 * Math.max(...rs.map(Math.abs)); return [wide, Math.max(...ys) - Math.min(...ys), wide]; };
/**
 * How far aside a line is moved to see whether two shapes hold there (out.js); 0 when it is not asked. WHY never as far as the thinner of them is thick: a sheet, a word or a wire stands on its edge,
 * and a hair aside of that there is nothing of it. A skin, whose sides run into each other, is taken at its word; so is a part with more skin over it, which comes to the same in half the time.
 */
const asideOf = (a, b, hair) => (a.own || b.own || b.over ? 0 : Math.min(hair, thinOf(a) / 4, thinOf(b) / 4));

/** How far `a` has to go along `way`, a unit vector straight up or level, to have all of `b` behind it, if that is more than `least`; else no more than that. */
export function landsBy(a, b, way, least = 0) {
  const hair = GRAZE * Math.max(...a.box[0].map((v, r) => a.box[1][r] - v)), climb = climbOf(a, b, way, 0, asideOf(a, b, hair));
  if (!climb) return 0;
  // the search is quick and often right: what it finds says how much is left to look at
  const found = Math.max(0, climb.from(climb.tried)), met = facesMeet(a, b, way, b.over ? least : Math.max(least, found));
  if (!met) return found;
  // from there the shapes themselves say it to the last digit, unless their line there goes past a rim; a part with more skin over it is not touched at its own faces
  const round = climb.from([met.line]);
  return Math.max(found, b.over || round > met.by - hair ? round : met.by);
}
