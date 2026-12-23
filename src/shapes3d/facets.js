/**
 * A shape as flat faces: {points, edges: [a, b …], faces: [a, b, c …]}, in the scene, numbers in rows of three, two and three.
 *
 * What has flat sides is exactly so; what is round has its corners on the round, so all of it is in the shape. WHY it is wanted beside shapes that know how far a point is from them: a glass's rim
 * is a millimetre of a hand's width, and a search from place to place goes past it, while an edge is there to be read.
 */
import { pointIn } from '../model3d/matrix.js';

/** How many flat sides a round is cut into, all the way about; and how many steps a rounded edge has, on a block and on a ball. */
const AROUND = 64, EDGE = 2, BALL = 4, IS_BALL = 0.98;

/** A net of rows by columns as edges and faces, its last column joined to its first when it goes `about`. */
function netted(rows, columns, about, base, { edges, faces }) {
  const at = (i, k) => base + i * columns + (k % columns);
  for (let i = 0; i < rows; i++) for (let k = 0; k < columns; k++) {
    const next = about || k + 1 < columns;
    if (next) edges.push(at(i, k), at(i, k + 1));
    if (i + 1 < rows) edges.push(at(i, k), at(i + 1, k));
    if (next && i + 1 < rows) faces.push(at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i, k), at(i + 1, k + 1), at(i + 1, k));
  }
}
/** A block: six sides, each a net that goes round its edges. */
function ofBlock({ size, round }) {
  const half = size.map((v) => v / 2), n = round <= 0 ? 0 : round >= Math.min(...half) * IS_BALL ? BALL : EDGE, out = { points: [], edges: [], faces: [] };
  const steps = n ? [-1, 1].flatMap((s) => Array.from({ length: n + 1 }, (_, i) => [s, Math.tan((s < 0 ? i / n - 1 : i / n) * Math.PI / 4)])) : [[-1, 0], [1, 0]];
  for (const axis of [0, 1, 2]) for (const side of [-1, 1]) {
    const u = (axis + 1) % 3, v = (axis + 2) % 3, base = out.points.length / 3;
    for (const [su, pu] of steps) for (const [sv, pv] of steps) {
      const way = [0, 0, 0], sign = [0, 0, 0];
      way[axis] = side; way[u] = pu; way[v] = pv; sign[axis] = side; sign[u] = su; sign[v] = sv;
      const l = Math.hypot(...way);
      out.points.push(...sign.map((s, r) => s * Math.max(0, half[r] - round) + round * way[r] / l));
    }
    netted(steps.length, steps.length, false, base, out);
  }
  return out;
}
/** An outline, turned. */
function ofTurned({ outline }) {
  const out = { points: [], edges: [], faces: [] };
  for (const [r, y] of outline) for (let k = 0; k < AROUND; k++) { const a = Math.PI * 2 * k / AROUND; out.points.push(r * Math.sin(a), y, r * Math.cos(a)); }
  netted(outline.length, AROUND, true, 0, out);
  return out;
}

const OWN = new WeakMap();
const ownFacets = (solid) => { if (!OWN.has(solid)) OWN.set(solid, solid.kind === 'block' ? ofBlock(solid) : ofTurned(solid)); return OWN.get(solid); };

/** The faces of a shape where it is; of a skin, those of the shapes it is melted from, which are all in it. */
export function facetsOf(shape) {
  const out = { points: [], edges: [], faces: [] };
  for (const { solid, m } of shape.own ?? [shape]) {
    const own = ownFacets(solid), base = out.points.length / 3;
    for (let i = 0; i < own.points.length; i += 3) out.points.push(...pointIn(m, [own.points[i], own.points[i + 1], own.points[i + 2]]));
    for (const i of own.edges) out.edges.push(base + i);
    for (const i of own.faces) out.faces.push(base + i);
  }
  return out;
}
