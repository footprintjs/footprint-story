/**
 * A skin: shapes melted into one surface that bends with the nodes they are on.
 *
 *   { kind: 'skin', points: [x, y, z …], faces: [a, b, c, d …], bones: [node …], carried: {of, share}, paints: [name …],
 *     painted: {of, share}, fur: null | {long: [n …], lay: [x, y, z …]} }
 *
 * It is made once, with the body standing as `places` say, in the model's own space. From then on a frame says how far each of
 * its bones has gone from there, and a point goes the way its bones went, each by its share (`bentBy`).
 */
import { NOWHERE, inside } from '../matrix.js';
import { distanceTo, fieldOf, outAt, undone } from './field.js';
import { distanceToTurned } from './round.js';
import { netOf } from './net.js';
import { sharesOf } from './bind.js';

export const BONES = 4, PAINTS = 3;
const round = (v) => Math.round(v * 1e4) / 1e4 + 0;

/** Any solid's distance (field.js), or null for one that has none: letters, a sheet, a cloth. */
export const farOf = (solid, m) => (solid.kind === 'block' ? distanceTo(solid, m) : solid.kind === 'turned' ? distanceToTurned(solid, m) : null);

/** The box round a solid in the skin's space. */
function boxOf(solid, m) {
  if (solid.kind === 'turned') { const r = Math.max(...solid.outline.map((p) => p[0])), ys = solid.outline.map((p) => p[1]), lo = Math.min(...ys), hi = Math.max(...ys); return boxOf({ kind: 'block', size: [r * 2, hi - lo, r * 2] }, inside(m, [...NOWHERE.slice(0, 10), (lo + hi) / 2, 0])); }
  const { size } = solid;
  const half = [0, 1, 2].map((r) => Math.abs(m[r]) * size[0] / 2 + Math.abs(m[3 + r]) * size[1] / 2 + Math.abs(m[6 + r]) * size[2] / 2);
  return [half.map((v, r) => m[9 + r] - v), half.map((v, r) => m[9 + r] + v)];
}

/** How far a shape melts into the rest when nobody says: a share of the skin's longest side. */
const MELTS = 0.06;

/** Fur at each point of a skin: how long, and which way it lies along the surface. WHY it is shorter near what is not skin: an
 *  eye or a collar would else be grown over. */
function furOn(field, points, { painted, paints, comb, step, others }) {
  const longs = paints.map((p) => p.fur?.long ?? 0), long = [], lay = [];
  if (!longs.some(Boolean)) return null;
  for (let p = 0; p < points.length; p += 3) {
    const [x, y, z] = [points[p], points[p + 1], points[p + 2]], out = outAt(field, x, y, z, step * 0.5), up = comb.reduce((n, c, a) => n + c * out[a], 0), way = comb.map((c, a) => c - up * out[a]), l = Math.hypot(...way);
    let grows = 0, clear = Infinity;
    for (let k = 0; k < PAINTS; k++) grows += longs[painted.of[p / 3 * PAINTS + k]] * painted.share[p / 3 * PAINTS + k];
    for (const far of others) clear = Math.min(clear, far(x, y, z));
    long.push(round(Math.min(grows, Math.max(0, clear) * 0.7)));
    lay.push(...(l > 1e-6 ? way.map((c) => Math.round(c / l * 1e3) / 1e3 + 0) : [0, 0, 1]));
  }
  return { long, lay };
}

/** `blocks` are the shapes, each {node, paint, m, melt, …}; `places` where each node is as the skin is made; `fine` how many cells
 *  its longest side has; `paints` the model's; `others` the distances of what stands on the skin or in it and is not skin. */
export function skinOf({ blocks: solids, melt: asked, fine, comb }, places, paintsBy, others = []) {
  const found = [], lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const s of solids) {
    const m = inside(places[s.node], s.m), far = farOf(s, m);
    if (!far) continue;
    found.push({ far, node: s.node, paint: s.paint, melt: s.melt });
    boxOf(s, m).forEach((corner, k) => corner.forEach((v, a) => { if (k ? v > hi[a] : v < lo[a]) (k ? hi : lo)[a] = v; }));
  }
  const long = Math.max(...hi.map((v, a) => v - lo[a])), step = long / fine, melt = asked ?? long * MELTS, shapes = found.map((s) => ({ ...s, melt: s.melt ?? melt })), field = fieldOf(shapes), { points, faces } = netOf(field, lo, hi, step);
  const bones = [...new Set(shapes.map((s) => s.node))], paints = [...new Set(shapes.map((s) => s.paint))];
  const carried = sharesOf(points, faces, shapes, shapes.map((s) => bones.indexOf(s.node)), { wide: Math.max(melt, step * 2), most: BONES });
  const painted = sharesOf(points, faces, shapes, shapes.map((s) => paints.indexOf(s.paint)), { wide: Math.max(melt * 0.45, step), most: PAINTS, evened: 1 });
  return { kind: 'skin', points: points.map(round), faces, bones, carried, paints, painted, fur: furOn(field, points, { painted, paints: paints.map((p) => paintsBy[p]), comb, step, others }) };
}

/** How far each bone has gone since the skin was made: twelve numbers a bone, one after another. */
export const goneOf = (bones, made, now) => bones.flatMap((b, i) => inside(now[b], made[i]));
export const madeAt = (bones, places) => bones.map((b) => undone(places[b]));

/** Where a skin's points are, [x, y, z …], its bones gone as `gone` says. */
export function bentBy({ points, carried }, gone) {
  const out = new Float64Array(points.length);
  for (let p = 0; p < points.length / 3; p++) {
    const x = points[p * 3], y = points[p * 3 + 1], z = points[p * 3 + 2];
    for (let k = 0; k < BONES; k++) {
      const w = carried.share[p * BONES + k], b = carried.of[p * BONES + k] * 12;
      if (!w) continue;
      for (let r = 0; r < 3; r++) out[p * 3 + r] += w * (gone[b + r] * x + gone[b + 3 + r] * y + gone[b + 6 + r] * z + gone[b + 9 + r]);
    }
  }
  return out;
}
