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
import { distanceTo, outAt, ownBlock, undone } from './field.js';
import { ownTurned } from './round.js';
import { netOf } from './net.js';
import { REACHES, sharesOf } from './bind.js';

export const BONES = 4, PAINTS = 3;
/** The most points a skin has. One that would have more, because it is large for its thickness, is cut coarser than its `fine` says. */
export const MOST_POINTS = 60000;

/** Whether a solid has an inside: letters, a sheet and a cloth have none. */
export const isFirm = (solid) => solid.kind === 'block' || solid.kind === 'turned';
/** A firm solid's distance where it stands (field.js · distanceTo), or null when it has no thickness at all. WHY its stretch goes
 *  into its own sizes, as far as they can say it: in a box made flat by its place the nearest side is another. */
export function standing(solid, m) {
  const [x, y, z] = [0, 3, 6].map((i) => Math.hypot(m[i], m[i + 1], m[i + 2])), across = Math.sqrt(x * z);
  if (!(across > 0 && y > 0) || (solid.kind === 'turned' && solid.outline.every(([r]) => r === 0))) return null;
  const shrunk = (a, b, c) => m.map((v, i) => (i < 3 ? v / a : i < 6 ? v / b : i < 9 ? v / c : v));
  if (solid.kind === 'turned') return distanceTo(ownTurned({ outline: solid.outline.map(([r, h]) => [r * across, h * y]) }), shrunk(across, y, across));
  return solid.round ? distanceTo(ownBlock(solid, [x, y, z]), m) : distanceTo(ownBlock({ size: [solid.size[0] * x, solid.size[1] * y, solid.size[2] * z], round: 0 }), shrunk(x, y, z));
}

/** The box round a solid in the space `m`. */
export function boxOf(solid, m) {
  if (solid.kind === 'turned') { const r = Math.max(...solid.outline.map((p) => p[0])), ys = solid.outline.map((p) => p[1]), lo = Math.min(...ys), hi = Math.max(...ys); return boxOf({ kind: 'block', size: [r * 2, hi - lo, r * 2] }, inside(m, [...NOWHERE.slice(0, 10), (lo + hi) / 2, 0])); }
  const { size } = solid;
  const half = [0, 1, 2].map((r) => Math.abs(m[r]) * size[0] / 2 + Math.abs(m[3 + r]) * size[1] / 2 + Math.abs(m[6 + r]) * size[2] / 2);
  return [half.map((v, r) => m[9 + r] - v), half.map((v, r) => m[9 + r] + v)];
}
/** How far two boxes are from each other, or 0 where they meet. */
const apart = ([a, b], [c, d]) => Math.hypot(...a.map((v, r) => Math.max(0, c[r] - b[r], v - d[r])));

/** How far a shape melts into the rest when nobody says: a share of the skin's longest side. More than that side is no more. */
const MELTS = 0.06;
/** How far one shape of a skin melts into the rest: what it says, or what the skin does, or a share of the skin's longest side; never more than that side. */
export const meltOf = (own, asked, long) => Math.min(long, own ?? asked ?? long * MELTS);

/** Fur at each point of a skin: how long, and which way it lies along the surface. WHY it is shorter near what is not skin: an
 *  eye or a collar would else be grown over. */
function furOn({ points, fields }, { painted, paints, comb, others, round }) {
  const longs = paints.map((p) => p.fur?.long ?? 0), most = Math.max(...longs), long = [], lay = [];
  if (!most) return null;
  // the points of one cube of the net come one after another, and have the same field (net.js): what is not skin is found for all of them at once
  for (let from = 0, to; from < fields.length; from = to) {
    for (to = from + 1; to < fields.length && fields[to] === fields[from];) to++;
    const own = Array.from({ length: to - from }, (_, i) => points.slice((from + i) * 3, (from + i) * 3 + 3)), box = [Math.min, Math.max].map((m) => [0, 1, 2].map((r) => m(...own.map((p) => p[r])))), by = others.filter((o) => apart(o.box, box) < most * 2);
    own.forEach(([x, y, z], i) => {
      const at = (from + i) * PAINTS, out = outAt(fields[from], x, y, z), up = comb.reduce((n, c, a) => n + c * out[a], 0), way = comb.map((c, a) => c - up * out[a]), l = Math.hypot(...way);
      let grows = 0;
      for (let k = 0; k < PAINTS; k++) grows += longs[painted.of[at + k]] * painted.share[at + k];
      for (const { far } of by) grows = Math.min(grows, Math.max(0, far(x, y, z)) * 0.5);
      long.push(round(grows));
      lay.push(...(l > 1e-6 ? way.map((c) => Math.round(c / l * 1e3) / 1e3 + 0) : [0, 0, 1]));
    });
  }
  return { long, lay };
}

/** Rounding for a skin of that size: to a millionth of it. WHY by its size: a model may be written in metres or in microns. */
function roundFor(long) { const k = 10 ** (6 - Math.ceil(Math.log10(long))); return (v) => Math.round(v * k) / k + 0; }

/**
 * `blocks` are the shapes, each {node, paint, m, melt, …}; `places` where each node is as the skin is made; `fine` how many cells
 * its longest side has; `paints` the model's; `others` what stands on the skin or in it and is not skin, [{far, box}]. Null when
 * none of its shapes has any thickness. WHY what melts least is put on last: a shape's own `melt` is then its own, wherever in
 * the list it is written.
 */
export function skinOf({ blocks: solids, melt: asked, fine, comb }, places, paintsBy, others = []) {
  const found = [], lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const s of solids) {
    const m = inside(places[s.node], s.m), there = undone(places[s.node]) && standing(s, m);
    if (!there) continue;
    found.push({ ...there, node: s.node, paint: s.paint, melt: s.melt });
    boxOf(s, m).forEach((corner, k) => corner.forEach((v, a) => { if (k ? v > hi[a] : v < lo[a]) (k ? hi : lo)[a] = v; }));
  }
  if (!found.length) return null;
  const long = Math.max(...hi.map((v, a) => v - lo[a])), melt = meltOf(null, asked, long), shapes = found.map((s) => ({ ...s, melt: meltOf(s.melt, asked, long) })), round = roundFor(long);
  const bones = [...new Set(shapes.map((s) => s.node))], paints = [...new Set(shapes.map((s) => s.paint))], bone = new Map(bones.map((b, i) => [b, i])), paint = new Map(paints.map((p, i) => [p, i]));
  const wide = (step) => Math.max(Math.min(long, melt), step * 2), net = netOf([...shapes].sort((a, b) => b.melt - a.melt), lo, hi, long / fine, { reach: (step) => wide(step) * REACHES, most: MOST_POINTS }), { points, faces, nears, step } = net;
  if (!points.length) return null;
  const carried = sharesOf(points, faces, nears, (s) => bone.get(s.node), { groups: bones.length, wide: wide(step), most: BONES });
  const painted = sharesOf(points, faces, nears, (s) => paint.get(s.paint), { groups: paints.length, wide: Math.max(Math.min(long, melt) * 0.45, step), most: PAINTS, evened: 1 });
  return { kind: 'skin', points: points.map(round), faces, bones, carried, paints, painted, fur: furOn(net, { painted, paints: paints.map((p) => paintsBy[p]), comb, others, round }) };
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
