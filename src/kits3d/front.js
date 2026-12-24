/**
 * How far forward a skin is at a place, felt for on the surface that is drawn: a brow, a lip or a tear laid on a face then lies on it, and goes with it when a dial swells a cheek below.
 * WHY the skin itself is made and bent, and its shapes are not just melted anew for each dial: a skin is made once and stretched from then on (model3d/skin), and between a mouth and a chin that
 * drops, those two are not the same.
 */
import { NOWHERE } from '../model3d/matrix.js';
import { readModel } from '../model3d/model.js';
import { broughtOut, nodesAt } from '../model3d/nodes.js';
import { bentBy, goneOf, madeAt, skinOf } from '../model3d/skin/skin.js';

/** A surface's four-cornered faces as triangles, by the squares they are over, seen from the front. */
function squaresOf(points, faces, step) {
  const squares = new Map(), corner = (i) => [points[i * 3], points[i * 3 + 1], points[i * 3 + 2]];
  for (let f = 0; f < faces.length; f += 4) for (const [i1, i2, i3] of [[0, 1, 2], [0, 2, 3]]) {
    const [a, b, c] = [corner(faces[f + i1]), corner(faces[f + i2]), corner(faces[f + i3])], over = [0, 1].map((k) => [Math.min(a[k], b[k], c[k]), Math.max(a[k], b[k], c[k])].map((v) => Math.floor(v / step)));
    for (let i = over[0][0]; i <= over[0][1]; i++) for (let j = over[1][0]; j <= over[1][1]; j++) { const key = `${i} ${j}`; if (!squares.has(key)) squares.set(key, []); squares.get(key).push([a, b, c]); }
  }
  return squares;
}
/** How far forward a triangle is at (x, y), or null when it is not over it. */
function depthAt([a, b, c], x, y) {
  const all = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  if (Math.abs(all) < 1e-12) return null;
  const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / all, v = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / all;
  return u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9 ? null : a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]);
}

/**
 * `front(x, y, dial?)` for a model that is one skin: the z where one coming from the front meets it, with that dial all the way and every other at rest; 0 where there is nothing. `spec` is
 * {paints, dials, parts: [the skin]}.
 */
export function frontOf(spec) {
  const { nodes, solids: [skin], dials, paints } = readModel(spec), made = nodesAt(broughtOut(nodes, dials), NOWHERE, dials).map((n) => n.m), surface = skinOf(skin, made, paints), back = madeAt(surface.bones, made), bent = new Map(), step = 1;
  const seen = (dial) => {
    if (!bent.has(dial)) bent.set(dial, squaresOf(bentBy(surface, goneOf(surface.bones, back, nodesAt(nodes, NOWHERE, { ...dials, ...(dial ? { [dial]: 1 } : {}) }).map((n) => n.m))), surface.faces, step));
    return bent.get(dial);
  };
  return (x, y, dial = '') => Math.max(0, ...(seen(dial).get(`${Math.floor(x / step)} ${Math.floor(y / step)}`) ?? []).map((t) => depthAt(t, x, y) ?? 0));
}
