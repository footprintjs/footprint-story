/**
 * What is in a scene at a moment, as shapes that know how far a point is from them: the drawing's own solids, where they are drawn.
 *
 *   { id, index, thing, part, named, node, solid, paint, skin, comes, clear, airy, m, box: [[least], [most]], far(x, y, z, way?), sure(x, y, z), uneven, flat }
 *
 * `part` is the name of the part it is in, or its paint's when no part round it is `named`. `flat` is a sheet or letters: they have a
 * front and no inside; `comes` is a part a dial brings out from nothing; `clear` is one seen through, and `airy`
 * one that is so and is not glass: light, mist, a hologram, which nothing holds up and anything may stand in. A skin is the shapes it is melted from,
 * `skin` telling which one. WHY a cloth is left out: it lies on what is
 * under it by its own maths, points and threads, and has no inside either.
 */
import { LIMB } from '../model3d/body.js';
import { inside, pointIn } from '../model3d/matrix.js';
import { distanceTo, ownBlock } from '../model3d/skin/field.js';
import { ownTurned } from '../model3d/skin/round.js';
import { boxOf, isFirm, standing } from '../model3d/skin/skin.js';

/** A part less there than this is on its way in or out, and is not looked at. */
const THERE = 0.5;
/** How thick a sheet or a line of letters is taken to be, against its height. */
const LEAF = 1e-6;

/** Whether a dial brings a node out from nothing, or takes it away: a spark, a tear, a sheet that unrolls. A chest that breathes is there all the time. */
const isBroughtOut = (n) => !n.m && (n.show < 1 || n.moves.some((m) => m.show !== null || m.grow?.some((v, k) => v > n.grow[k] * 2 || v < n.grow[k] / 2)));

/** Each solid of a model by itself, a skin's shapes one by one: [{solid, skin, node, paint, part, named, comes, clear, airy}]. Worked out once a model. */
const TOLD = new WeakMap();
export function solidsOf(model) {
  if (TOLD.has(model)) return TOLD.get(model);
  const partOf = (i, paint) => { for (let k = i; k > 0; k = model.nodes[k].parent) if (model.nodes[k].name) return { part: model.nodes[k].name, named: true }; return { part: paint, named: false }; };
  const comes = (i) => { for (let k = i; k > 0; k = model.nodes[k].parent) if (isBroughtOut(model.nodes[k])) return true; return false; };
  const one = (solid, skin) => ({ solid, skin, node: solid.node, paint: solid.paint, ...partOf(solid.node, solid.paint), comes: comes(solid.node), clear: model.paints[solid.paint].show < 1 || model.paints[solid.paint].glass, airy: model.paints[solid.paint].show < 1 && !model.paints[solid.paint].glass });
  const out = model.solids.flatMap((s, i) => (s.kind === 'cloth' ? [] : s.kind === 'skin' ? s.blocks.map((b) => one(b, i)) : [one(s, null)]));
  TOLD.set(model, out);
  return out;
}

/** A sheet or letters as the thin block they fill. */
function leafOf(solid) {
  const [w, h] = solid.kind === 'letters' ? [solid.text.length * solid.size * 0.6, solid.size] : solid.size;
  return { kind: 'block', size: [w, h, h * LEAF], round: 0 };
}

/** How far out a body's limbs are, 0 folded away … 1: a dial's when it folds them. */
const outOf = ({ body }, dials) => (body?.folds ? dials[body.folds] ?? 1 : 1);

/** The shapes of one model whose nodes are at `places`, [{m, show}], its dials as `dials` says, or its limbs all the way out. Limbs on their way out of a body are a part a dial brings out, as `comes` says. */
export function shapesIn(model, places, thing, dials = {}) {
  const out = [], limbsOut = outOf(model, dials);
  solidsOf(model).forEach(({ solid, ...told }, i) => {
    const place = places[told.node];
    const folding = limbsOut < 1 && LIMB.test(told.part);
    if (place.show < THERE || (folding && limbsOut < THERE)) return;
    const flat = !isFirm(solid), block = flat ? leafOf(solid) : solid, m = inside(place.m, solid.m), there = flat ? distanceTo(ownBlock(block), m) : standing(solid, m);
    if (there) out.push({ ...told, comes: told.comes || folding, id: `${thing}/${i}`, index: i, thing, solid: block, m, flat, box: boxOf(block, m), far: there.far, sure: there.sure, uneven: there.uneven });
  });
  return out;
}

const CUBE = [-1, -0.5, 0, 0.5, 1], AROUND = 12, ALONG = 6;
/** Points on a shape's own surface, before it is placed: a block's corners, edges and sides; an outline's, all the way round. */
function ownPoints(solid) {
  if (solid.kind === 'block') {
    const half = solid.size.map((v) => Math.max(0, v / 2 - solid.round)), out = [];
    for (const x of CUBE) for (const y of CUBE) for (const z of CUBE) {
      if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 1) continue;
      const l = Math.hypot(x, y, z), at = [x, y, z];
      out.push(at.map((v, i) => v * half[i] + solid.round * v / l));
    }
    return out;
  }
  const line = solid.outline, run = [], long = Math.max(...line.flat().map(Math.abs));
  line.forEach((p, i) => {
    const a = line[i - 1], n = a ? Math.min(ALONG, Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / long * ALONG)) : 1;
    for (let k = 1; k <= n; k++) run.push(a ? [a[0] + (p[0] - a[0]) * k / n, a[1] + (p[1] - a[1]) * k / n] : p);
  });
  return run.flatMap(([r, y]) => (r === 0 ? [[0, y, 0]] : Array.from({ length: AROUND }, (_, i) => { const a = Math.PI * 2 * i / AROUND; return [r * Math.cos(a), y, r * Math.sin(a)]; })));
}
const OWN = new WeakMap(), held = (map, key, make) => { if (!map.has(key)) map.set(key, make(key)); return map.get(key); };

const PUT = new WeakMap();
/** Points on a shape's surface, in the scene. */
export const pointsOn = (shape) => held(PUT, shape, () => {
  const way = [0, 0, 0];
  return held(OWN, shape.solid, ownPoints).map((p) => {
    const [x, y, z] = pointIn(shape.m, p), d = shape.far(x, y, z, way);
    return [x - d * way[0], y - d * way[1], z - d * way[2]];
  });
});

const CORE = new WeakMap(), CORE_LOOKS = 24;
/** The point of a solid that is deepest in it. A cup's is in its wall, not in its middle. */
function coreOf(solid) {
  if (solid.kind === 'block') return [0, 0, 0];
  const far = ownTurned(solid), slope = [0, 0, 0], rs = solid.outline.map((p) => p[0]), ys = solid.outline.map((p) => p[1]), most = Math.max(...rs), lo = Math.min(...ys), hi = Math.max(...ys);
  let best = Infinity, at = [0, (lo + hi) / 2, 0];
  for (let i = 0; i <= CORE_LOOKS; i++) for (let k = 0; k <= CORE_LOOKS; k++) { const r = most * i / CORE_LOOKS, y = lo + (hi - lo) * k / CORE_LOOKS, d = far(r, y, 0, slope); if (d < best) { best = d; at = [r, y, 0]; } }
  return at;
}
const THICK = new WeakMap();
/** How thick a shape is at its thickest: a plate's height, a cup's wall. */
export const thickOf = (shape) => held(THICK, shape, () => Math.max(0, -2 * shape.far(...pointIn(shape.m, held(CORE, shape.solid, coreOf)))));

/** Whether what a thing is mostly made of is airy. */
export function isAiry(shapes) { const bulk = ({ box: [a, b] }) => a.reduce((n, v, r) => n * Math.max(1e-9, b[r] - v), 1); return shapes.reduce((x, y) => (bulk(y) > bulk(x) ? y : x)).airy; }

/** The box round several shapes. */
export function boxRound(shapes) {
  const least = [Infinity, Infinity, Infinity], most = [-Infinity, -Infinity, -Infinity];
  for (const { box } of shapes) for (let r = 0; r < 3; r++) { least[r] = Math.min(least[r], box[0][r]); most[r] = Math.max(most[r], box[1][r]); }
  return [least, most];
}
/** How big a box is: neither its longest side nor its shortest, so that a phone is as big as it is wide and not as it is thick. */
export const middleSize = ([a, b]) => a.map((v, r) => b[r] - v).sort((p, q) => p - q)[1];

/** Every two shapes whose boxes come within `margin` of each other, each pair once. Swept along x, so what is far apart is never compared. */
export function* nearPairs(shapes, margin = 0) {
  const row = shapes.map((s) => s).sort((a, b) => a.box[0][0] - b.box[0][0]);
  for (let i = 0; i < row.length; i++) {
    const [lo, hi] = row[i].box;
    for (let k = i + 1; k < row.length && row[k].box[0][0] <= hi[0] + margin; k++) {
      const [a, b] = row[k].box;
      if (a[1] <= hi[1] + margin && b[1] >= lo[1] - margin && a[2] <= hi[2] + margin && b[2] >= lo[2] - margin) yield [row[i], row[k]];
    }
  }
}

